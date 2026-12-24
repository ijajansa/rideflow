<?php
namespace App\Http\Controllers;
use App\Models\Booking;
use App\Models\BookingExtension;
use App\Models\DamageItem;
use App\Models\TripPhoto;
use App\Services\TripService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/** Trip start/end, condition check, settlement, extension — customer frontend + backend panel. */
class TripController extends Controller {
    private function customerBooking(Request $r, Booking $booking): Booking {
        abort_unless($booking->customer_id === $r->user()->id, 404);
        return $booking;
    }
    private function panelBooking(Request $r, Booking $booking): Booking {
        abort_unless($r->user()->role === 'superadmin'
            || in_array($booking->store_id, $r->user()->manageableStoreIds(), true), 404);
        return $booking;
    }
    private function captureProps(Booking $booking, string $phase, string $audience, bool $isAdmin = false): array {
        $booking->load(['bike.category','store','customer:id,name,phone,email']);
        return ['booking' => $booking, 'phase' => $phase, 'audience' => $audience, 'isAdmin' => $isAdmin,
            'photos' => $booking->tripPhotos()->orderBy('angle')->get()];
    }
    private function validateCapture(Request $r): array {
        return $r->validate([
            'odometer' => 'required|integer|min:0|max:2000000',
            'fuel' => 'nullable|string|max:30',
            'notes' => 'nullable|string|max:1000',
            'photos' => 'required|array',
            'photos.front' => 'required|image|max:8192',
            'photos.back' => 'required|image|max:8192',
            'photos.left' => 'required|image|max:8192',
            'photos.right' => 'required|image|max:8192',
        ], [
            'photos.front.required' => 'Front photo is required.',
            'photos.back.required' => 'Back photo is required.',
            'photos.left.required' => 'Left-side photo is required.',
            'photos.right.required' => 'Right-side photo is required.',
        ]);
    }

    // ---- Customer frontend ----
    public function customerStartForm(Request $r, Booking $booking) {
        $booking = $this->customerBooking($r, $booking);
        abort_unless($booking->status === 'confirmed', 422);
        return Inertia::render('trip/capture', $this->captureProps($booking, 'start', 'customer'));
    }
    public function customerStart(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->customerBooking($r, $booking);
        $data = $this->validateCapture($r);
        $svc->startTrip($booking, $data, $r->file('photos'), $r->user());
        return redirect('/my/bookings/'.$booking->id)->with('success', 'Trip started — ride safe! Return by '.$booking->fresh()->ends_at->format('d M, h:i A').'.');
    }
    public function customerEndForm(Request $r, Booking $booking) {
        $booking = $this->customerBooking($r, $booking);
        abort_unless($booking->status === 'on_trip', 422);
        return Inertia::render('trip/capture', $this->captureProps($booking, 'end', 'customer'));
    }
    public function customerEnd(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->customerBooking($r, $booking);
        $data = $this->validateCapture($r);
        $b = $svc->endTrip($booking, $data, $r->file('photos'), $r->user());
        return redirect('/my/bookings/'.$booking->id)->with('success',
            'Bike returned. The store will check the condition and settle your deposit.'
            .($b->extra_hours > 0 ? " Extra {$b->extra_hours} hour(s) will be adjusted from the deposit." : ''));
    }
    public function customerRequestExtension(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->customerBooking($r, $booking);
        $data = $r->validate(['new_ends_at' => 'required|date', 'reason' => 'nullable|string|max:500']);
        $ext = $svc->requestExtension($booking->load('bike.category'), Carbon::parse($data['new_ends_at']), $data['reason'] ?? null, $r->user());
        return back()->with('success', 'Extension requested till '.$ext->new_ends_at->format('d M, h:i A').' (₹'.number_format((float) $ext->amount).'). The store will confirm shortly.');
    }

    // ---- Backend panel (superadmin + vendor/manager) ----
    private function prefix(Request $r): string { return $r->user()->role === 'superadmin' ? '/admin' : '/panel'; }

    public function tripsIndex(Request $r, TripService $svc) {
        $base = Booking::query()->when($r->user()->role !== 'superadmin',
            fn($q) => $q->whereIn('store_id', $r->user()->manageableStoreIds()));
        $filter = $r->query('filter', 'active');
        $trips = (clone $base)->with(['bike:id,name,registration_number,category_id,vehicle_type','bike.category:id,name,hourly_price','store:id,name,city','customer:id,name,phone'])
            ->when($filter === 'active', fn($q) => $q->where('status', 'on_trip'))
            ->when($filter === 'overdue', fn($q) => $q->where('status', 'on_trip')->where('ends_at', '<', now()))
            ->when($filter === 'returned', fn($q) => $q->where('status', 'returned'))
            ->when($filter === 'settled', fn($q) => $q->whereIn('status', ['settled','completed']))
            ->when($filter === 'all', fn($q) => $q->whereIn('status', ['on_trip','returned','settled','completed']))
            ->newestFirst() // newest booking first in every trip list
            ->paginate(12)->withQueryString();
        // Accruing extra-hours preview for active/overdue trips.
        $trips->getCollection()->transform(function ($b) use ($svc) {
            $b->overdue_preview = $b->status === 'on_trip' ? $svc->extraHours($b, now()) : null;
            return $b;
        });
        return Inertia::render('panel/trips/index', [
            'trips' => $trips, 'filter' => $filter, 'isAdmin' => $r->user()->role === 'superadmin',
            'stats' => [
                'active' => (clone $base)->where('status', 'on_trip')->count(),
                'overdue' => (clone $base)->where('status', 'on_trip')->where('ends_at', '<', now())->count(),
                'returned' => (clone $base)->where('status', 'returned')->count(),
                'settled' => (clone $base)->whereIn('status', ['settled','completed'])->count(),
                'pending_extensions' => BookingExtension::where('status', 'pending')
                    ->whereHas('booking', fn($q) => $q->when($r->user()->role !== 'superadmin',
                        fn($w) => $w->whereIn('store_id', $r->user()->manageableStoreIds())))->count(),
            ],
        ]);
    }

    public function panelStartForm(Request $r, Booking $booking) {
        $booking = $this->panelBooking($r, $booking);
        abort_unless($booking->status === 'confirmed', 422);
        return Inertia::render('trip/capture', $this->captureProps($booking, 'start', 'panel', $r->user()->role === 'superadmin'));
    }
    public function panelStart(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $data = $this->validateCapture($r);
        $svc->startTrip($booking, $data, $r->file('photos'), $r->user());
        return redirect($this->prefix($r).'/bookings/'.$booking->id)->with('success', 'Trip started for '.$booking->booking_code.'.');
    }
    public function panelEndForm(Request $r, Booking $booking) {
        $booking = $this->panelBooking($r, $booking);
        abort_unless($booking->status === 'on_trip', 422);
        return Inertia::render('trip/capture', $this->captureProps($booking, 'end', 'panel', $r->user()->role === 'superadmin'));
    }
    public function panelEnd(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $data = $this->validateCapture($r);
        $svc->endTrip($booking, $data, $r->file('photos'), $r->user());
        return redirect($this->prefix($r).'/bookings/'.$booking->id)->with('success', 'Vehicle returned — now do the condition check and settlement.');
    }

    public function addDamage(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $data = $r->validate(['description' => 'required|string|max:255',
            'amount' => 'required|numeric|min:0|max:1000000',
            'angle' => 'nullable|in:front,back,left,right', 'is_accident' => 'boolean']);
        $svc->addDamage($booking, $data, $r->user());
        return back()->with('success', 'Damage item added.');
    }
    public function removeDamage(Request $r, Booking $booking, DamageItem $damage, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        abort_unless($damage->booking_id === $booking->id, 404);
        $svc->removeDamage($booking, $damage);
        return back()->with('success', 'Damage item removed.');
    }
    public function approveSettlement(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $data = $r->validate(['method' => 'required|in:manual,test,cash,card,upi,razorpay_refund']);
        $b = $svc->approveSettlement($booking->load('damageItems'), $data['method'], $r->user());
        return back()->with('success', (float) $b->extra_payable_amount > 0
            ? 'Settled. Customer pays extra ₹'.number_format((float) $b->extra_payable_amount).' beyond the deposit.'
            : 'Settled. Refund ₹'.number_format((float) $b->refund_amount).' to the customer.');
    }
    public function complete(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $svc->complete($booking);
        return back()->with('success', 'Booking completed.');
    }
    public function approveExtension(Request $r, Booking $booking, BookingExtension $extension, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        abort_unless($extension->booking_id === $booking->id, 404);
        $data = $r->validate(['payment_method' => 'required|in:test,cash,card,upi,pay_at_store']);
        $ext = $svc->approveExtension($extension->load('booking.bike.category'), $data['payment_method'], $r->user());
        return back()->with('success', 'Extension approved till '.$ext->new_ends_at->format('d M, h:i A').' · ₹'.number_format((float) $ext->amount).($ext->payment_status === 'due' ? ' due at store.' : ' paid.'));
    }
    public function rejectExtension(Request $r, Booking $booking, BookingExtension $extension, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        abort_unless($extension->booking_id === $booking->id, 404);
        $svc->rejectExtension($extension, $r->user());
        return back()->with('success', 'Extension request rejected.');
    }
    public function extendDirectly(Request $r, Booking $booking, TripService $svc) {
        $booking = $this->panelBooking($r, $booking);
        $data = $r->validate(['new_ends_at' => 'required|date', 'reason' => 'nullable|string|max:500',
            'payment_method' => 'required|in:test,cash,card,upi,pay_at_store']);
        $ext = $svc->extendDirectly($booking->load('bike.category'), Carbon::parse($data['new_ends_at']),
            $data['reason'] ?? null, $data['payment_method'], $r->user());
        return back()->with('success', 'Booking extended till '.$ext->new_ends_at->format('d M, h:i A').' · ₹'.number_format((float) $ext->amount).'.');
    }

    /** Authorised trip-photo viewing (customer owner / owning store / superadmin). */
    public function photo(Request $r, TripPhoto $photo) {
        $u = $r->user();
        $booking = $photo->booking;
        $allowed = $booking->customer_id === $u->id || $u->role === 'superadmin'
            || in_array($booking->store_id, $u->manageableStoreIds(), true);
        abort_unless($allowed && Storage::disk('local')->exists($photo->file_path), 404);
        return Storage::disk('local')->response($photo->file_path);
    }

    /** Settlement receipt (printable) for customer + panel. */
    public function settlementReceipt(Request $r, Booking $booking, TripService $svc) {
        $u = $r->user();
        $allowed = $booking->customer_id === $u->id || $u->role === 'superadmin'
            || in_array($booking->store_id, $u->manageableStoreIds(), true);
        abort_unless($allowed, 404);
        $booking->load(['bike.category','store','customer:id,name,phone,email','damageItems','payments','tripPhotos','extensions']);
        return Inertia::render('customer/settlement-receipt', [
            'booking' => $booking, 'settlement' => $svc->settlement($booking)]);
    }
}
