<?php
namespace App\Services;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Notifications\BookingNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BookingService {
    public function __construct(private PricingService $pricing) {}

    public function settings(): array { return PlatformSetting::allSettings(); }

    /** Billed days for driver charge / included km: ceil(hours/24), minimum 1. */
    public static function billedDays(int $hours): int { return max(1, (int) ceil($hours / 24)); }

    /**
     * Validate window + return quote breakup incl. delivery, driver & deposit.
     * Phase 8: with-driver charge (per billed day) and the included-km limit
     * come from the vehicle's rental terms (vehicle override ?? category).
     */
    public function quote(Bike $bike, Carbon $start, Carbon $end, string $deliveryType, string $driverOption = 'self_drive'): array {
        $s = $this->settings();
        $maxDays = max(1, (int) $s['max_booking_days']);
        if ($end->lte($start)) throw ValidationException::withMessages(['ends_at' => 'End date/time must be after the start.']);
        $hours = (int) ceil($start->diffInMinutes($end) / 60);
        if ($hours > $maxDays * 24) throw ValidationException::withMessages(['ends_at' => "Maximum booking is {$maxDays} days (1 month)."]);
        $q = $this->pricing->quote($bike->category, $hours);
        $delivery = $deliveryType === 'delivery' ? (float) $bike->store->delivery_charge : 0.0;
        $terms = $bike->rental_terms;
        $days = self::billedDays($hours);
        if ($driverOption === 'with_driver' && !$terms['driver_available']) {
            throw ValidationException::withMessages(['driver_option' => 'A driver is not available for this vehicle — please choose self-drive.']);
        }
        $driverCharge = $driverOption === 'with_driver' ? round($days * $terms['driver_charge_per_day'], 2) : 0.0;
        return [...$q, 'delivery_charge' => round($delivery, 2),
            'driver_option' => $driverOption, 'driver_charge' => $driverCharge,
            'driver_charge_per_day' => $terms['driver_charge_per_day'], 'driver_available' => $terms['driver_available'],
            'billed_days' => $days,
            'km_per_day' => $terms['km_per_day'], 'extra_km_charge' => $terms['extra_km_charge'],
            'included_km' => $terms['km_per_day'] !== null ? $days * (int) $terms['km_per_day'] : null,
            'total' => round($q['rent'] + $q['deposit'] + $delivery + $driverCharge, 2)];
    }

    public function isAvailable(Bike $bike, Carbon $start, Carbon $end, ?int $ignoreBookingId = null): bool {
        if (in_array($bike->status, ['maintenance','inactive'], true)) return false;
        $buffer = max(0, (int) ($this->settings()['booking_buffer_minutes'] ?? 60));
        return !Booking::where('bike_id', $bike->id)->whereIn('status', Booking::BLOCKING)
            ->when($ignoreBookingId, fn($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('starts_at', '<', $end->copy()->addMinutes($buffer))
            ->where('ends_at', '>', $start->copy()->subMinutes($buffer))
            ->exists();
    }

    public function blockedRanges(Bike $bike): array {
        return Booking::where('bike_id', $bike->id)->whereIn('status', Booking::BLOCKING)
            ->where('ends_at', '>', now())->orderBy('starts_at')->limit(60)
            ->get(['starts_at','ends_at'])
            ->map(fn($b) => ['starts_at' => $b->starts_at->toIso8601String(), 'ends_at' => $b->ends_at->toIso8601String()])
            ->all();
    }

    /**
     * Create a booking. $data: starts_at, ends_at, delivery_type, delivery_address,
     * delivery_pincode, payment_method (test|pay_at_store|razorpay|cash|card|upi), notes, source.
     */
    public function create(User $customer, Bike $bike, array $data, ?User $createdBy = null): Booking {
        $start = Carbon::parse($data['starts_at']); $end = Carbon::parse($data['ends_at']);
        $source = $data['source'] ?? 'online';
        if ($start->lt(now()->subMinutes(15))) throw ValidationException::withMessages(['starts_at' => 'Start date/time cannot be in the past.']);
        $quote = $this->quote($bike, $start, $end, $data['delivery_type'] ?? 'pickup', $data['driver_option'] ?? 'self_drive');

        return DB::transaction(function () use ($customer, $bike, $data, $start, $end, $quote, $source, $createdBy) {
            // Lock bike row so two checkouts cannot race the same window.
            Bike::where('id', $bike->id)->lockForUpdate()->first();
            if (!$this->isAvailable($bike, $start, $end)) {
                throw ValidationException::withMessages(['starts_at' => $bike->vehicle_type === 'car'
                    ? 'Sorry — this car was just booked for part of that window by another customer. Please pick different dates or another car.'
                    : 'Sorry — this bike was just booked for part of that window by another rider. Please pick different dates or another bike.']);
            }
            $method = $data['payment_method'] ?? 'pay_at_store';
            $paidNow = in_array($method, ['test','cash','card','upi'], true);
            $booking = Booking::create([
                'booking_code' => 'RF'.now()->format('ymd').Str::upper(Str::random(5)),
                'customer_id' => $customer->id, 'bike_id' => $bike->id,
                'store_id' => $bike->store_id, 'vendor_id' => $bike->store->vendor_id,
                'source' => $source,
                'status' => 'pending', // Confirmation is manual: vendor/superadmin, after document verification.
                'starts_at' => $start, 'ends_at' => $end, 'duration_hours' => $quote['duration_hours'],
                'price_breakdown' => $quote['breakdown'],
                'rent_amount' => $quote['rent'], 'deposit_amount' => $quote['deposit'],
                'vehicle_type' => $bike->vehicle_type ?? 'bike',
                'driver_option' => $quote['driver_option'], 'driver_charge' => $quote['driver_charge'],
                'km_per_day' => $quote['km_per_day'], 'extra_km_charge' => $quote['extra_km_charge'],
                'included_km' => $quote['included_km'],
                'delivery_type' => $data['delivery_type'] ?? 'pickup',
                'delivery_charge' => $quote['delivery_charge'],
                'delivery_address' => $data['delivery_address'] ?? null,
                'delivery_pincode' => $data['delivery_pincode'] ?? null,
                'total_amount' => $quote['total'],
                'amount_paid' => $paidNow ? $quote['total'] : 0,
                'payment_status' => $paidNow ? 'paid' : 'pay_at_store',
                'payment_method' => $method,
                'payment_reference' => $paidNow ? strtoupper($method).'-'.Str::upper(Str::random(8)) : null,
                'notes' => $data['notes'] ?? null,
                'created_by' => $createdBy?->id ?? $customer->id,
            ]);
            if ($paidNow) {
                $booking->payments()->create(['amount' => $quote['total'], 'method' => $method,
                    'status' => 'paid', 'reference' => $booking->payment_reference,
                    'payload' => ['simulator' => $method === 'test']]);
            }
            \App\Models\DeliveryTask::syncForBooking($booking);
            \App\Models\AuditLog::record('booking.created',
                'Booking '.$booking->booking_code.' created ('.$source.') for '.$customer->name.' — '.$bike->name.', pending verification.',
                $createdBy ?? $customer, $booking, 'booking', $booking->id,
                ['source' => $source, 'total' => (float) $booking->total_amount]);
            $this->notify($booking, 'pending');
            return $booking->fresh(['bike.category','store','customer']);
        });
    }

    public function cancel(Booking $booking, ?User $by = null): Booking {
        if (!in_array($booking->status, ['pending','confirmed'], true)) {
            throw ValidationException::withMessages(['booking' => 'Only upcoming bookings can be cancelled.']);
        }
        $s = $this->settings();
        $freeHours = max(0, (int) ($s['cancel_free_hours'] ?? 24));
        $percent = max(0, min(100, (float) ($s['cancel_charge_percent'] ?? 20)));
        $hoursToStart = now()->diffInMinutes($booking->starts_at, false) / 60;
        $charge = $hoursToStart >= $freeHours ? 0.0 : round(((float) $booking->rent_amount + (float) $booking->driver_charge) * $percent / 100, 2);
        $refund = max(0, round((float) $booking->amount_paid - $charge, 2));
        \App\Models\DeliveryTask::where('booking_id',$booking->id)->whereIn('status',['scheduled','out_for_delivery'])->update(['status'=>'cancelled']);
        $booking->update(['status' => 'cancelled', 'cancelled_at' => now(),
            'cancellation_charge' => $charge, 'refund_amount' => $refund,
            'payment_status' => (float) $booking->amount_paid > 0 ? ($refund > 0 ? 'refunded' : 'partially_refunded') : $booking->payment_status]);
        if ($refund > 0) $booking->payments()->create(['amount' => -$refund, 'method' => $booking->payment_method ?? 'test',
            'status' => 'refunded', 'reference' => 'REF-'.Str::upper(Str::random(8))]);
        $this->notify($booking->fresh(), 'cancelled');
        return $booking->fresh();
    }

    /**
     * Notify customer + vendor owner + store manager. A NEW booking
     * ('pending') also notifies every superadmin, and staff recipients get
     * the 'new_booking' event (in-app + email + web push when VAPID is set).
     */
    public function notify(Booking $booking, string $event): void {
        $booking->loadMissing(['bike','store','customer']);
        $vendorOwner = User::where('vendor_id', $booking->vendor_id)->where('role', 'vendor')->first();
        $manager = User::where('store_id', $booking->store_id)->where('role', 'store_manager')->first();
        $staff = collect([$vendorOwner, $manager])->filter();
        if ($event === 'pending') {
            $staff = $staff->merge(User::where('role', 'superadmin')->get());
        }
        try { $booking->customer->notify(new BookingNotification($booking, $event)); } catch (\Throwable) {}
        foreach ($staff->unique('id') as $u) {
            if ($u->id === $booking->customer_id) continue;
            try {
                $u->notify(new BookingNotification($booking, $event === 'pending' ? 'new_booking' : $event));
            } catch (\Throwable) { /* mail/push failures never block booking */ }
        }
    }
}
