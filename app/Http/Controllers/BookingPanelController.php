<?php
namespace App\Http\Controllers;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\CustomerDocument;
use App\Models\Store;
use App\Models\User;
use App\Services\BookingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Backend bookings for superadmin (all) and vendor/manager (own stores). */
class BookingPanelController extends Controller {
    private function scoped(Request $r, Booking $booking): Booking {
        abort_unless($r->user()->role === 'superadmin'
            || in_array($booking->store_id, $r->user()->manageableStoreIds(), true), 404);
        return $booking;
    }
    private function baseQuery(Request $r) {
        return Booking::query()
            ->when($r->user()->role !== 'superadmin', fn($q) => $q->whereIn('store_id', $r->user()->manageableStoreIds()));
    }

    public function index(Request $r) {
        $bookings = $this->baseQuery($r)->with(['bike:id,name,registration_number,vehicle_type,image_path','store:id,name,city','customer:id,name,email,phone'])
            ->when(in_array($r->query('vehicle_type'), ['bike','car'], true), fn($q) => $q->where('vehicle_type', $r->vehicle_type))
            ->when($r->filled('status'), fn($q) => $q->where('status', $r->status))
            ->when($r->filled('source'), fn($q) => $q->where('source', $r->source))
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('from'), fn($q) => $q->whereDate('starts_at', '>=', $r->from))
            ->when($r->filled('to'), fn($q) => $q->whereDate('starts_at', '<=', $r->to))
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w->where('booking_code', 'like', '%'.$r->q.'%')
                ->orWhereHas('customer', fn($c) => $c->where('name', 'like', '%'.$r->q.'%')->orWhere('phone', 'like', '%'.$r->q.'%'))
                ->orWhereHas('bike', fn($b) => $b->where('name', 'like', '%'.$r->q.'%'))))
            ->newestFirst()->paginate(12)->withQueryString(); // newest booking first
        $storeIds = $r->user()->role === 'superadmin' ? Store::pluck('id')->all() : $r->user()->manageableStoreIds();
        return Inertia::render('panel/bookings/index', [
            'bookings' => $bookings, 'filters' => $r->only(['q','status','source','store_id','from','to','vehicle_type']),
            'stores' => Store::whereIn('id', $storeIds)->orderBy('name')->get(['id','name','city']),
            'stats' => [
                'pending' => $this->baseQuery($r)->where('status','pending')->count(),
                'upcoming' => $this->baseQuery($r)->whereIn('status', Booking::BLOCKING)->where('ends_at','>',now())->count(),
                'today_pickups' => $this->baseQuery($r)->whereIn('status', Booking::BLOCKING)->whereDate('starts_at', today())->count(),
                'revenue' => (float) $this->baseQuery($r)->whereIn('payment_status',['paid','partially_refunded'])->sum('amount_paid'),
                'on_trip' => $this->baseQuery($r)->where('status','on_trip')->count(),
                'overdue' => $this->baseQuery($r)->where('status','on_trip')->where('ends_at','<',now())->count(),
                'awaiting_check' => $this->baseQuery($r)->where('status','returned')->count(),
            ],
            'isAdmin' => $r->user()->role === 'superadmin',
        ]);
    }

    public function show(Request $r, Booking $booking) {
        $booking = $this->scoped($r, $booking)->load(['bike.category','store','customer.documents','payments','vendor:id,name','tripPhotos','damageItems','extensions.requester:id,name','deliveryTasks.assignee:id,name']);
        $svc = app(\App\Services\TripService::class);
        return Inertia::render('panel/bookings/show', ['booking' => $booking, 'isAdmin' => $r->user()->role === 'superadmin',
            'settlement' => $svc->settlement($booking),
            'overduePreview' => $booking->status === 'on_trip' ? $svc->extraHours($booking, now()) : null,
            'documentsVerified' => $booking->customer->hasVerifiedDocuments(),
            'canVerifyConfirm' => in_array($r->user()->role, ['superadmin','vendor'], true)]);
    }

    /** Confirmation is manual, vendor or superadmin only, and only after documents are verified. */
    public function confirm(Request $r, Booking $booking, BookingService $svc) {
        abort_unless(in_array($r->user()->role, ['superadmin','vendor'], true), 403);
        $booking = $this->scoped($r, $booking);
        abort_unless($booking->status === 'pending', 422);
        if (!$booking->customer->hasVerifiedDocuments()) {
            return back()->with('error', 'Cannot confirm yet — verify the customer\'s Aadhaar card and driving licence first.');
        }
        $booking->update(['status' => 'confirmed']);
        \App\Models\AuditLog::record('booking.confirmed', 'Booking '.$booking->booking_code.' confirmed by '.$r->user()->name.'.', $r->user(), $booking);
        $svc->notify($booking->fresh(), 'confirmed');
        return back()->with('success', 'Booking confirmed. The customer can now start the trip at pickup.');
    }
    public function verifyDocument(Request $r, Booking $booking, CustomerDocument $document, BookingService $svc) {
        abort_unless(in_array($r->user()->role, ['superadmin','vendor'], true), 403);
        $booking = $this->scoped($r, $booking);
        abort_unless($document->user_id === $booking->customer_id, 404);
        $document->update(['status' => 'verified', 'rejection_reason' => null,
            'verified_by' => $r->user()->id, 'verified_at' => now()]);
        \App\Models\AuditLog::record('document.verified', ucfirst(str_replace('_',' ',$document->type)).' verified for '.$booking->customer->name.' (booking '.$booking->booking_code.') by '.$r->user()->name.'.', $r->user(), $booking, 'document', $document->id, ['type' => $document->type]);
        if ($booking->customer->hasVerifiedDocuments()) $svc->notify($booking->fresh(), 'documents_verified');
        return back()->with('success', ($document->type === 'aadhaar' ? 'Aadhaar card' : 'Driving licence').' verified.');
    }
    public function rejectDocument(Request $r, Booking $booking, CustomerDocument $document, BookingService $svc) {
        abort_unless(in_array($r->user()->role, ['superadmin','vendor'], true), 403);
        $booking = $this->scoped($r, $booking);
        abort_unless($document->user_id === $booking->customer_id, 404);
        $data = $r->validate(['reason' => 'required|string|max:255']);
        $document->update(['status' => 'rejected', 'rejection_reason' => $data['reason'],
            'verified_by' => $r->user()->id, 'verified_at' => null]);
        \App\Models\AuditLog::record('document.rejected', ucfirst(str_replace('_',' ',$document->type)).' rejected for '.$booking->customer->name.' (booking '.$booking->booking_code.'): '.$data['reason'], $r->user(), $booking, 'document', $document->id, ['type' => $document->type, 'reason' => $data['reason']]);
        $svc->notify($booking->fresh(), 'document_rejected');
        return back()->with('success', 'Document rejected — the customer has been asked to re-upload.');
    }
    public function reject(Request $r, Booking $booking, BookingService $svc) {
        $booking = $this->scoped($r, $booking);
        abort_unless($booking->status === 'pending', 422);
        $booking->update(['status' => 'rejected']);
        $svc->notify($booking->fresh(), 'rejected');
        return back()->with('success', 'Booking rejected.');
    }
    public function cancel(Request $r, Booking $booking, BookingService $svc) {
        $svc->cancel($this->scoped($r, $booking), $r->user());
        return back()->with('success', 'Booking cancelled.');
    }

    /** Walk-in counter: phone search, quick register, today's queue. */
    public function createWalkIn(Request $r) {
        $storeIds = $r->user()->manageableStoreIds();
        $phone = preg_replace('/\D/','', (string) $r->query('phone',''));
        $matches = $phone !== '' ? User::where('role','customer')
            ->where(fn($q)=>$q->whereRaw("REPLACE(REPLACE(phone,' ',''),'+','') LIKE ?", ['%'.$phone.'%'])
                ->orWhere('name','like','%'.$r->query('phone').'%'))
            ->with('documents')->orderBy('name')->limit(10)->get()
            ->map(fn($u)=>['id'=>$u->id,'name'=>$u->name,'email'=>$u->email,'phone'=>$u->phone,
                'documents_verified'=>$u->hasVerifiedDocuments(),
                'documents'=>$u->documents->map(fn($d)=>['type'=>$d->type,'status'=>$d->status])->values()]) : collect();
        $queue = Booking::whereIn('store_id',$storeIds)->where('source','walk_in')->whereDate('starts_at',today())
            ->with(['bike:id,name,registration_number,vehicle_type','store:id,name,city','customer:id,name,phone'])
            ->newestFirst()->limit(20)->get();
        return Inertia::render('panel/bookings/walk-in', [
            'bikes' => Bike::whereIn('store_id', $storeIds)->where('status','!=','inactive')
                ->with(['store:id,name,city,delivery_charge','category'])->orderBy('name')->get(),
            'customers' => User::where('role','customer')->orderBy('name')->limit(200)->get(['id','name','email','phone']),
            'matches' => $matches, 'phoneQuery' => $r->query('phone',''), 'queue' => $queue,
            'isAdmin' => $r->user()->role === 'superadmin',
        ]);
    }
    public function storeWalkIn(Request $r, BookingService $svc) {
        $storeIds = $r->user()->manageableStoreIds();
        $data = $r->validate([
            'bike_id' => ['required', Rule::exists('bikes','id')->where(fn($q) => $q->whereIn('store_id', $storeIds))],
            'customer_id' => 'nullable|exists:users,id',
            'customer_name' => 'required_without:customer_id|nullable|string|max:120',
            'customer_phone' => 'required_without:customer_id|nullable|string|max:30',
            'customer_email' => 'nullable|email|max:150',
            'aadhaar_number' => 'nullable|string|max:40', 'licence_number' => 'nullable|string|max:40',
            'starts_at' => 'required|date', 'ends_at' => 'required|date|after:starts_at',
            'delivery_type' => 'required|in:pickup,delivery',
            'driver_option' => 'nullable|in:self_drive,with_driver',
            'delivery_address' => 'required_if:delivery_type,delivery|nullable|string|max:500',
            'delivery_pincode' => 'nullable|string|max:12',
            'payment_method' => 'required|in:cash,card,upi,pay_at_store',
            'notes' => 'nullable|string|max:500', 'verify_documents' => 'nullable|boolean',
        ]);
        $customer = !empty($data['customer_id'])
            ? User::where('role','customer')->findOrFail($data['customer_id'])
            : User::firstOrCreate(
                ['email' => ($data['customer_email'] ?? null) ?: 'walkin.'.preg_replace('/\D/','',$data['customer_phone']).'@rideflow.local'],
                ['name' => $data['customer_name'], 'phone' => $data['customer_phone'], 'role' => 'customer',
                 'status' => 'active', 'password' => Hash::make(Str::password(12, symbols: false))]);
        // Counter document capture: numbers entered at the counter are staff-verified
        // (vendor/superadmin/manager physically saw the documents). verify_documents
        // can also mark an existing customer's uploaded documents verified.
        $counterVerify = in_array($r->user()->role, ['superadmin','vendor','store_manager'], true);
        foreach (['aadhaar' => $data['aadhaar_number'] ?? null, 'driving_licence' => $data['licence_number'] ?? null] as $type => $number) {
            if ($number) CustomerDocument::updateOrCreate(['user_id' => $customer->id, 'type' => $type],
                ['number' => $number, 'status' => $counterVerify ? 'verified' : 'uploaded',
                 'verified_by' => $counterVerify ? $r->user()->id : null,
                 'verified_at' => $counterVerify ? now() : null, 'rejection_reason' => null]);
        }
        if (!empty($data['verify_documents']) && $counterVerify) {
            CustomerDocument::where('user_id',$customer->id)->whereIn('type',CustomerDocument::TYPES)
                ->update(['status'=>'verified','verified_by'=>$r->user()->id,'verified_at'=>now(),'rejection_reason'=>null]);
        }
        $bike = Bike::with(['store','category'])->findOrFail($data['bike_id']);
        $booking = $svc->create($customer, $bike, [...$data, 'source' => 'walk_in'], $r->user());
        $prefix = $r->user()->role === 'superadmin' ? '/admin' : '/panel';
        // Immediate confirm at the counter when documents are verified and the
        // actor may confirm (vendor/superadmin). Managers leave it pending.
        if (in_array($r->user()->role, ['superadmin','vendor'], true) && $customer->fresh()->hasVerifiedDocuments()) {
            $booking->update(['status' => 'confirmed']);
            $svc->notify($booking->fresh(), 'confirmed');
            return redirect($prefix.'/bookings/'.$booking->id)->with('success',
                'Walk-in booking confirmed: '.$booking->booking_code.' — documents verified, receipt ready to print.');
        }
        return redirect($prefix.'/bookings/'.$booking->id)->with('success', 'Walk-in booking created (pending): '.$booking->booking_code.' — verify documents, then confirm.');
    }
}
