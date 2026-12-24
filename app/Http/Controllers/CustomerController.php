<?php
namespace App\Http\Controllers;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\CustomerDocument;
use App\Services\BookingService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/** Customer experience lives entirely on the frontend — no sidebar panel. */
class CustomerController extends Controller {
    private function bookingProps(Booking $b): array {
        $b->loadMissing(['bike.category','bike.store','store','payments','tripPhotos','damageItems','extensions.requester:id,name','deliveryTasks']);
        if ($b->delivery_type === 'delivery') { \App\Models\DeliveryTask::syncForBooking($b); $b->load('deliveryTasks'); }
        $svc = app(\App\Services\TripService::class);
        return ['booking' => $b, 'settlement' => $svc->settlement($b),
            'overduePreview' => $b->status === 'on_trip' ? $svc->extraHours($b, now()) : null];
    }

    // ---- Booking flow ----
    public function checkout(Request $r, Bike $bike, BookingService $svc) {
        abort_unless($bike->status !== 'inactive' && $bike->store->is_active && $bike->category->is_active, 404);
        $bike->load(['store.vendor:id,name','category']);
        $start = $r->query('starts_at') ? Carbon::parse($r->query('starts_at')) : now()->addDay()->setTime(10, 0);
        $end = $r->query('ends_at') ? Carbon::parse($r->query('ends_at')) : $start->copy()->addDay();
        $delivery = $r->query('delivery_type') === 'delivery' ? 'delivery' : 'pickup';
        $driverOption = $r->query('driver_option') === 'with_driver' ? 'with_driver' : 'self_drive';
        $quote = null; $quoteError = null; $available = null;
        try { $quote = $svc->quote($bike, $start, $end, $delivery, $driverOption); $available = $svc->isAvailable($bike, $start, $end); }
        catch (ValidationException $e) { $quoteError = collect($e->errors())->flatten()->first(); }
        $user = $r->user();
        return Inertia::render('public/checkout', [
            'bike' => $bike, 'quote' => $quote, 'quoteError' => $quoteError, 'available' => $available,
            'blocked' => $svc->blockedRanges($bike),
            'initial' => ['starts_at' => $start->format('Y-m-d\TH:i'), 'ends_at' => $end->format('Y-m-d\TH:i'), 'delivery_type' => $delivery, 'driver_option' => $driverOption],
            'documents' => $user ? $user->documents()->get() : [],
            'hasDocuments' => $user ? $user->hasRequiredDocuments() : false,
            'razorpay' => ['configured' => (bool) config('services.razorpay.key'), 'key' => config('services.razorpay.key')],
        ]);
    }

    public function storeBooking(Request $r, Bike $bike, BookingService $svc) {
        $user = $r->user();
        abort_unless($user->role === 'customer', 403);
        $data = $r->validate([
            'starts_at' => 'required|date', 'ends_at' => 'required|date|after:starts_at',
            'delivery_type' => 'required|in:pickup,delivery',
            'driver_option' => 'nullable|in:self_drive,with_driver',
            'delivery_address' => 'required_if:delivery_type,delivery|nullable|string|max:500',
            'delivery_pincode' => 'required_if:delivery_type,delivery|nullable|string|max:12',
            'payment_method' => 'required|in:test,pay_at_store,razorpay',
            'notes' => 'nullable|string|max:500',
        ]);
        if (!$user->hasRequiredDocuments()) {
            return redirect('/my/documents?intended='.urlencode(($bike->vehicle_type === 'car' ? '/cars/' : '/bikes/').$bike->id.'/book'))
                ->with('error', 'Please upload your Aadhaar card and driving licence before completing the booking.');
        }
        if ($data['payment_method'] === 'razorpay' && !config('services.razorpay.key')) {
            throw ValidationException::withMessages(['payment_method' => 'Online gateway is not configured yet — use test payment or pay at store.']);
        }
        $booking = $svc->create($user, $bike->load(['store','category']), $data, $user);
        // Success popup payload (flash) — modal on the booking page with the
        // booking code + pending-verification next steps.
        return redirect('/my/bookings/'.$booking->id)
            ->with('booking_success', [
                'booking_id' => $booking->id, 'booking_code' => $booking->booking_code,
                'bike' => $booking->bike->name, 'vehicle_type' => $booking->vehicle_type,
                'driver_option' => $booking->driver_option, 'driver_charge' => (float) $booking->driver_charge,
                'included_km' => $booking->included_km,
                'store' => $booking->store->name, 'city' => $booking->store->city,
                'starts_at' => $booking->starts_at->toIso8601String(), 'ends_at' => $booking->ends_at->toIso8601String(),
                'delivery_type' => $booking->delivery_type, 'total' => (float) $booking->total_amount,
                'status' => $booking->status,
                'documents_verified' => $user->hasVerifiedDocuments(),
            ])
            ->with('success', 'Booking '.$booking->booking_code.' received — pending document verification, then store confirmation.');
    }

    /** Razorpay webhook: signature-verified, marks booking paid (still pending vendor/superadmin confirmation after document verification). */
    public function razorpayWebhook(Request $r, BookingService $svc) {
        $secret = config('services.razorpay.webhook_secret');
        $signature = $r->header('X-Razorpay-Signature', '');
        if (!$secret || !hash_equals(hash_hmac('sha256', $r->getContent(), $secret), $signature)) {
            return response()->json(['ok' => false], 400);
        }
        $entity = $r->input('payload.payment.entity', []);
        $booking = Booking::where('booking_code', $entity['notes']['booking_code'] ?? '')->first();
        if ($booking && ($r->input('event') === 'payment.captured')) {
            $booking->update(['payment_status' => 'paid', 'payment_method' => 'razorpay',
                'amount_paid' => $booking->total_amount, 'payment_reference' => $entity['id'] ?? null]);
            $booking->payments()->create(['amount' => $booking->total_amount, 'method' => 'razorpay',
                'status' => 'paid', 'reference' => $entity['id'] ?? null, 'payload' => $entity]);
            $svc->notify($booking->fresh(), 'pending');
        }
        return response()->json(['ok' => true]);
    }

    // ---- My bookings (frontend) ----
    public function myBookings(Request $r) {
        $tab = $r->query('tab', 'upcoming');
        $vehicle = in_array($r->query('vehicle'), ['bike','car'], true) ? $r->query('vehicle') : 'all';
        $bookings = Booking::where('customer_id', $r->user()->id)->with(['bike.category','store:id,name,city'])
            ->when($vehicle !== 'all', fn($q) => $q->where('vehicle_type', $vehicle))
            ->when($tab === 'upcoming', fn($q) => $q->where(fn($w) => $w->where('status','on_trip')->orWhere(fn($x) => $x->whereIn('status',['pending','confirmed'])->where('ends_at','>',now()))))
            ->when($tab === 'past', fn($q) => $q->where(fn($w) => $w->whereIn('status', ['returned','settled','completed'])
                ->orWhere(fn($x) => $x->whereIn('status', ['pending','confirmed'])->where('ends_at', '<=', now()))))
            ->when($tab === 'cancelled', fn($q) => $q->whereIn('status', ['cancelled','rejected']))
            ->newestFirst() // newest booking first, every tab
            ->paginate(10)->withQueryString();
        return Inertia::render('customer/bookings', ['bookings' => $bookings, 'tab' => $tab, 'vehicle' => $vehicle,
            'counts' => [
                'upcoming' => Booking::where('customer_id', $r->user()->id)->where(fn($w) => $w->where('status','on_trip')->orWhere(fn($x) => $x->whereIn('status',['pending','confirmed'])->where('ends_at','>',now())))->count(),
                'past' => Booking::where('customer_id', $r->user()->id)->where(fn($w) => $w->whereIn('status',['returned','settled','completed'])->orWhere(fn($x)=>$x->whereIn('status',['pending','confirmed'])->where('ends_at','<=',now())))->count(),
                'cancelled' => Booking::where('customer_id', $r->user()->id)->whereIn('status', ['cancelled','rejected'])->count(),
            ]]);
    }
    public function myBooking(Request $r, Booking $booking) {
        abort_unless($booking->customer_id === $r->user()->id, 404);
        return Inertia::render('customer/booking-detail', $this->bookingProps($booking) + [
            'documents' => $r->user()->documents()->get(),
            'hasDocuments' => $r->user()->hasRequiredDocuments(), 'documentsVerified' => $r->user()->hasVerifiedDocuments(),
        ]);
    }
    public function cancelBooking(Request $r, Booking $booking, BookingService $svc) {
        abort_unless($booking->customer_id === $r->user()->id, 404);
        $svc->cancel($booking, $r->user());
        return back()->with('success', 'Booking cancelled. Refund (if any) will be processed to your payment method.');
    }
    public function receipt(Request $r, Booking $booking) {
        $u = $r->user();
        $allowed = $booking->customer_id === $u->id || $u->role === 'superadmin'
            || in_array($booking->store_id, $u->manageableStoreIds(), true);
        abort_unless($allowed, 404);
        return Inertia::render('customer/receipt', $this->bookingProps($booking));
    }

    // ---- Profile + documents (frontend) ----
    public function profile(Request $r) {
        return Inertia::render('customer/profile', ['documents' => $r->user()->documents()->get(),
            'hasDocuments' => $r->user()->hasRequiredDocuments()]);
    }
    public function updateProfile(Request $r) {
        $data = $r->validate(['name' => 'required|string|max:120', 'phone' => 'nullable|string|max:30',
            'address' => 'nullable|string|max:500', 'city' => 'nullable|string|max:80', 'pincode' => 'nullable|string|max:12']);
        $r->user()->update($data);
        return back()->with('success', 'Profile updated.');
    }
    public function documents(Request $r) {
        return Inertia::render('customer/documents', ['documents' => $r->user()->documents()->get(),
            'hasDocuments' => $r->user()->hasRequiredDocuments(), 'documentsVerified' => $r->user()->hasVerifiedDocuments(),
            'intended' => $r->query('intended')]);
    }
    public function storeDocument(Request $r) {
        $data = $r->validate(['type' => 'required|in:aadhaar,driving_licence',
            'number' => 'nullable|string|max:40', 'file' => 'required|file|mimes:jpg,jpeg,png,webp,pdf|max:5120']);
        $path = $r->file('file')->store('customer-documents/'.$r->user()->id, 'local');
        $existing = CustomerDocument::where('user_id', $r->user()->id)->where('type', $data['type'])->first();
        if ($existing?->file_path) Storage::disk('local')->delete($existing->file_path);
        CustomerDocument::updateOrCreate(['user_id' => $r->user()->id, 'type' => $data['type']],
            ['number' => $data['number'] ?? $existing?->number, 'file_path' => $path,
             'status' => 'uploaded', 'rejection_reason' => null, 'verified_by' => null, 'verified_at' => null]);
        $intended = $r->input('intended');
        if ($intended && str_starts_with($intended, '/') && $r->user()->hasRequiredDocuments()) {
            return redirect($intended)->with('success', 'Documents saved — you can complete your booking now.');
        }
        return back()->with('success', 'Document uploaded.');
    }
    public function downloadDocument(Request $r, CustomerDocument $document) {
        $u = $r->user();
        $allowed = $document->user_id === $u->id || $u->role === 'superadmin'
            || Booking::where('customer_id', $document->user_id)
                ->whereIn('store_id', $u->manageableStoreIds())->exists();
        abort_unless($allowed && $document->file_path, 404);
        return Storage::disk('local')->download($document->file_path);
    }
    public function notifications(Request $r) {
        return Inertia::render('customer/notifications', [
            'notifications' => $r->user()->notifications()->latest()->paginate(15)->withQueryString()]);
    }
    public function markNotificationsRead(Request $r) {
        $r->user()->unreadNotifications->markAsRead();
        return back();
    }
}
