<?php
namespace App\Services;
use App\Models\Booking;
use App\Models\BookingExtension;
use App\Models\DamageItem;
use App\Models\PlatformSetting;
use App\Models\TripPhoto;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Trip lifecycle: start (4 photos) -> on_trip -> end (4 photos) -> returned
 * -> condition check / damage -> settlement (deposit - extra hours - damage)
 * -> settled -> completed. Extensions re-price the added period at best mix.
 */
class TripService {
    public function __construct(private PricingService $pricing, private BookingService $bookings) {}

    public function settings(): array { return PlatformSetting::allSettings(); }

    /** Extra-hours math: late minutes beyond the grace period, rounded up to whole hours. */
    public function extraHours(Booking $booking, Carbon $returnedAt): array {
        $s = $this->settings();
        $grace = max(0, (int) ($s['extra_hour_grace_minutes'] ?? 30));
        $rate = (float) $booking->bike->category->hourly_price;
        $lateMinutes = max(0, (int) $booking->ends_at->diffInMinutes($returnedAt, false));
        $billable = max(0, $lateMinutes - $grace);
        $hours = $billable > 0 ? (int) ceil($billable / 60) : 0;
        $earlyMinutes = max(0, (int) $returnedAt->diffInMinutes($booking->ends_at, false));
        $earlyPercent = max(0, min(100, (float) ($s['early_return_refund_percent'] ?? 0)));
        $earlyRefund = $earlyMinutes > 0 && $earlyPercent > 0
            ? round(min((float) $booking->rent_amount, floor($earlyMinutes / 60) * $rate) * $earlyPercent / 100, 2) : 0.0;
        return ['late_minutes' => $lateMinutes, 'grace_minutes' => $grace, 'extra_hours' => $hours,
            'hourly_rate' => $rate, 'extra_amount' => round($hours * $rate, 2),
            'early_minutes' => $earlyMinutes, 'early_refund' => $earlyRefund];
    }

    /**
     * Phase 8 extra-km math from the odometer readings.
     * included_km = billed days x km/day (snapshotted at booking; derived
     * here for pre-phase-8 bookings). Null limit = unlimited, never charged.
     */
    public function kmSettlement(Booking $booking, ?int $endOdometer = null): array {
        $end = $endOdometer ?? $booking->end_odometer;
        $driven = ($end !== null && $booking->start_odometer !== null)
            ? max(0, (int) $end - (int) $booking->start_odometer) : null;
        $included = $booking->included_km;
        if ($included === null && $booking->km_per_day !== null) {
            $included = BookingService::billedDays((int) $booking->duration_hours) * (int) $booking->km_per_day;
        }
        $extraKm = ($driven !== null && $included !== null) ? max(0, $driven - (int) $included) : 0;
        return ['driven_km' => $driven, 'included_km' => $included !== null ? (int) $included : null,
            'km_per_day' => $booking->km_per_day !== null ? (int) $booking->km_per_day : null,
            'extra_km' => $extraKm, 'extra_km_charge' => (float) $booking->extra_km_charge,
            'extra_km_amount' => round($extraKm * (float) $booking->extra_km_charge, 2)];
    }

    /** Settlement breakup: refund = deposit - extra hours - extra km - damage + early refund. */
    public function settlement(Booking $booking): array {
        $damage = round((float) $booking->damageItems()->sum('amount'), 2);
        $deposit = (float) $booking->deposit_amount;
        $extra = (float) $booking->extra_hours_amount;
        $early = (float) $booking->early_return_refund;
        $km = $this->kmSettlement($booking);
        $net = round($deposit - $extra - $km['extra_km_amount'] - $damage + $early, 2);
        return ['deposit' => $deposit, 'extra_hours' => (int) $booking->extra_hours,
            'extra_hours_amount' => $extra, 'damage_amount' => $damage,
            'driven_km' => $km['driven_km'], 'included_km' => $km['included_km'],
            'km_per_day' => $km['km_per_day'], 'extra_km' => $km['extra_km'],
            'extra_km_charge' => $km['extra_km_charge'], 'extra_km_amount' => $km['extra_km_amount'],
            'driver_option' => $booking->driver_option ?? 'self_drive',
            'driver_charge' => (float) $booking->driver_charge,
            'accident_flag' => (bool) $booking->accident_flag || $booking->damageItems()->where('is_accident', true)->exists(),
            'early_return_refund' => $early,
            'refund_amount' => max(0, $net), 'extra_payable' => max(0, -$net)];
    }

    private function storePhotos(Booking $booking, string $phase, array $files, ?User $by): void {
        foreach (TripPhoto::ANGLES as $angle) {
            $file = $files[$angle] ?? null;
            if (!$file instanceof UploadedFile) {
                throw ValidationException::withMessages(["photos.$angle" => "The {$angle} photo is required."]);
            }
            $path = $file->store("trip-photos/{$booking->id}/{$phase}", 'local');
            $existing = TripPhoto::where('booking_id', $booking->id)->where('phase', $phase)->where('angle', $angle)->first();
            if ($existing?->file_path) Storage::disk('local')->delete($existing->file_path);
            TripPhoto::updateOrCreate(
                ['booking_id' => $booking->id, 'phase' => $phase, 'angle' => $angle],
                ['file_path' => $path, 'uploaded_by' => $by?->id]);
        }
    }

    public function startTrip(Booking $booking, array $data, array $files, ?User $by): Booking {
        if ($booking->status !== 'confirmed') {
            throw ValidationException::withMessages(['booking' => 'Only a confirmed booking can start its trip.']);
        }
        return DB::transaction(function () use ($booking, $data, $files, $by) {
            $this->storePhotos($booking, 'start', $files, $by);
            $booking->update(['status' => 'on_trip', 'trip_started_at' => now(),
                'start_odometer' => $data['odometer'], 'start_fuel' => $data['fuel'] ?? null,
                'trip_start_notes' => $data['notes'] ?? null]);
            $booking->bike()->update(['status' => 'on_trip', 'odometer' => $data['odometer']]);
            $this->bookings->notify($booking->fresh(), 'trip_started');
            return $booking->fresh();
        });
    }

    public function endTrip(Booking $booking, array $data, array $files, ?User $by): Booking {
        if ($booking->status !== 'on_trip') {
            throw ValidationException::withMessages(['booking' => 'Only an active trip can be ended.']);
        }
        if ((int) $data['odometer'] < (int) ($booking->start_odometer ?? 0)) {
            throw ValidationException::withMessages(['odometer' => 'Return odometer cannot be less than the start odometer ('.number_format((int) $booking->start_odometer).' km).']);
        }
        return DB::transaction(function () use ($booking, $data, $files, $by) {
            $this->storePhotos($booking, 'end', $files, $by);
            $returnedAt = now();
            $calc = $this->extraHours($booking->load('bike.category'), $returnedAt);
            $km = $this->kmSettlement($booking, (int) $data['odometer']);
            $booking->update(['status' => 'returned', 'trip_ended_at' => $returnedAt,
                'end_odometer' => $data['odometer'], 'end_fuel' => $data['fuel'] ?? null,
                'trip_end_notes' => $data['notes'] ?? null,
                'driven_km' => $km['driven_km'], 'extra_km' => $km['extra_km'],
                'extra_km_amount' => $km['extra_km_amount'],
                'extra_hours' => $calc['extra_hours'], 'extra_hours_amount' => $calc['extra_amount'],
                'early_return_minutes' => $calc['early_minutes'], 'early_return_refund' => $calc['early_refund']]);
            $booking->bike()->update(['status' => 'available', 'odometer' => $data['odometer']]);
            $this->bookings->notify($booking->fresh(), 'trip_ended');
            return $booking->fresh();
        });
    }

    public function addDamage(Booking $booking, array $data, ?User $by): DamageItem {
        if (!in_array($booking->status, ['returned'], true)) {
            throw ValidationException::withMessages(['booking' => 'Damage can be recorded after the vehicle is returned, before settlement.']);
        }
        $item = $booking->damageItems()->create([...$data, 'created_by' => $by?->id]);
        $this->syncDamage($booking);
        return $item;
    }

    public function removeDamage(Booking $booking, DamageItem $item): void {
        if ($booking->status !== 'returned') {
            throw ValidationException::withMessages(['booking' => 'Damage items are locked after settlement.']);
        }
        $item->delete();
        $this->syncDamage($booking);
    }

    private function syncDamage(Booking $booking): void {
        $booking->update(['damage_amount' => $booking->damageItems()->sum('amount'),
            'accident_flag' => $booking->damageItems()->where('is_accident', true)->exists()]);
    }

    /** Approve settlement: refund from deposit, or collect extra payable. Method: manual|test|cash|card|upi|razorpay_refund */
    public function approveSettlement(Booking $booking, string $method, ?User $by): Booking {
        if ($booking->status !== 'returned') {
            throw ValidationException::withMessages(['booking' => 'Only a returned trip awaiting condition check can be settled.']);
        }
        return DB::transaction(function () use ($booking, $method, $by) {
            $s = $this->settlement($booking);
            $reference = strtoupper($method).'-'.Str::upper(Str::random(8));
            if ($s['refund_amount'] > 0) {
                $booking->payments()->create(['amount' => -$s['refund_amount'], 'method' => $method,
                    'status' => 'refunded', 'reference' => $reference,
                    'payload' => ['settlement' => $s, 'razorpay_refund_ready' => $method === 'razorpay_refund']]);
            }
            if ($s['extra_payable'] > 0) {
                $booking->payments()->create(['amount' => $s['extra_payable'], 'method' => $method,
                    'status' => 'paid', 'reference' => $reference, 'payload' => ['settlement' => $s]]);
            }
            $booking->update(['status' => 'settled', 'settled_at' => now(),
                'driven_km' => $s['driven_km'], 'extra_km' => $s['extra_km'],
                'extra_km_amount' => $s['extra_km_amount'],
                'damage_amount' => $s['damage_amount'], 'accident_flag' => $s['accident_flag'],
                'refund_amount' => $s['refund_amount'], 'extra_payable_amount' => $s['extra_payable'],
                'settlement_method' => $method, 'settlement_reference' => $reference,
                'amount_paid' => round((float) $booking->amount_paid - $s['refund_amount'] + $s['extra_payable'], 2),
                'payment_status' => $s['refund_amount'] > 0 ? 'partially_refunded' : 'paid']);
            \App\Models\AuditLog::record('settlement.approved',
                'Settlement approved for '.$booking->booking_code.' via '.$method.': refund ₹'.number_format($s['refund_amount'],2)
                .($s['extra_payable'] > 0 ? ', extra payable ₹'.number_format($s['extra_payable'],2) : '').'.',
                $by, $booking->fresh(), 'booking', $booking->id,
                ['method' => $method, 'refund' => $s['refund_amount'], 'extra_payable' => $s['extra_payable'],
                 'damage' => $s['damage_amount'], 'extra_hours_amount' => $s['extra_hours_amount'], 'extra_km' => $s['extra_km'], 'extra_km_amount' => $s['extra_km_amount']]);
            $this->bookings->notify($booking->fresh(), 'settlement');
            return $booking->fresh();
        });
    }

    public function complete(Booking $booking): Booking {
        if ($booking->status !== 'settled') {
            throw ValidationException::withMessages(['booking' => 'Settle the deposit before completing the booking.']);
        }
        $booking->update(['status' => 'completed']);
        return $booking->fresh();
    }

    // ---- Extension ----
    public function extensionQuote(Booking $booking, Carbon $newEnd): array {
        if (!in_array($booking->status, ['confirmed','on_trip'], true)) {
            throw ValidationException::withMessages(['new_ends_at' => 'Only confirmed or active trips can be extended.']);
        }
        if ($newEnd->lte($booking->ends_at)) {
            throw ValidationException::withMessages(['new_ends_at' => 'New return time must be after the current return time.']);
        }
        $maxDays = max(1, (int) ($this->settings()['max_booking_days'] ?? 30));
        if ($booking->starts_at->diffInMinutes($newEnd) > $maxDays * 24 * 60) {
            throw ValidationException::withMessages(['new_ends_at' => "Total booking cannot exceed {$maxDays} days (1 month)."]);
        }
        $hours = (int) ceil($booking->ends_at->diffInMinutes($newEnd) / 60);
        $q = $this->pricing->quote($booking->bike->category, $hours);
        $conflict = !$this->bookings->isAvailable($booking->bike, $booking->ends_at->copy(), $newEnd, $booking->id)
            && $booking->bike->status !== 'on_trip';
        // Bike on trip is unavailable by status; check window conflicts directly instead.
        if ($booking->bike->status === 'on_trip') {
            $buffer = max(0, (int) ($this->settings()['booking_buffer_minutes'] ?? 60));
            $conflict = Booking::where('bike_id', $booking->bike_id)->where('id', '!=', $booking->id)
                ->whereIn('status', Booking::BLOCKING)
                ->where('starts_at', '<', $newEnd->copy()->addMinutes($buffer))
                ->where('ends_at', '>', $booking->ends_at->copy()->subMinutes($buffer))->exists();
        }
        // With-driver bookings pay driver charge for the extra billed days too,
        // and the included-km allowance grows by km/day x extra billed days.
        $oldDays = BookingService::billedDays((int) $booking->duration_hours);
        $newHours = (int) ceil($booking->starts_at->diffInMinutes($newEnd) / 60);
        $extraDays = max(0, BookingService::billedDays($newHours) - $oldDays);
        $driverPerDay = $booking->driver_option === 'with_driver'
            ? (float) $booking->bike->rental_terms['driver_charge_per_day'] : 0.0;
        $driverAmount = round($extraDays * $driverPerDay, 2);
        return ['hours' => $hours, 'amount' => round($q['rent'] + $driverAmount, 2),
            'rent_amount' => $q['rent'], 'driver_amount' => $driverAmount, 'extra_days' => $extraDays,
            'breakdown' => $q['breakdown'].($driverAmount > 0 ? ' + driver '.$extraDays.' day'.($extraDays > 1 ? 's' : '') : ''),
            'conflict' => $conflict];
    }

    public function requestExtension(Booking $booking, Carbon $newEnd, ?string $reason, ?User $by): BookingExtension {
        $q = $this->extensionQuote($booking, $newEnd);
        if ($booking->extensions()->where('status', 'pending')->exists()) {
            throw ValidationException::withMessages(['new_ends_at' => 'An extension request is already pending for this booking.']);
        }
        $ext = $booking->extensions()->create(['requested_by' => $by?->id,
            'old_ends_at' => $booking->ends_at, 'new_ends_at' => $newEnd, 'reason' => $reason,
            'status' => 'pending', 'amount' => $q['amount'], 'price_breakdown' => $q['breakdown'],
            'payment_status' => 'due']);
        $this->bookings->notify($booking->fresh(), 'extension_requested');
        return $ext;
    }

    public function approveExtension(BookingExtension $ext, string $paymentMethod, ?User $by): BookingExtension {
        $booking = $ext->booking;
        if ($ext->status !== 'pending') {
            throw ValidationException::withMessages(['extension' => 'This extension request was already decided.']);
        }
        $q = $this->extensionQuote($booking->load('bike.category'), $ext->new_ends_at);
        if ($q['conflict']) {
            throw ValidationException::withMessages(['extension' => 'The vehicle is booked by the next customer in that window — extension cannot be approved.']);
        }
        return DB::transaction(function () use ($ext, $booking, $q, $paymentMethod, $by) {
            $paid = in_array($paymentMethod, ['test','cash','card','upi'], true);
            $ext->update(['status' => 'approved', 'amount' => $q['amount'], 'price_breakdown' => $q['breakdown'],
                'payment_status' => $paid ? 'paid' : 'due', 'payment_method' => $paymentMethod,
                'decided_by' => $by?->id, 'decided_at' => now()]);
            $newDuration = (int) ceil($booking->starts_at->diffInMinutes($ext->new_ends_at) / 60);
            $booking->update(['ends_at' => $ext->new_ends_at, 'overdue_alerted_at' => null,
                'duration_hours' => $newDuration,
                'driver_charge' => round((float) $booking->driver_charge + ($q['driver_amount'] ?? 0), 2),
                'included_km' => $booking->km_per_day !== null
                    ? BookingService::billedDays($newDuration) * (int) $booking->km_per_day : $booking->included_km,
                'rent_amount' => round((float) $booking->rent_amount + ($q['rent_amount'] ?? $q['amount']), 2),
                'total_amount' => round((float) $booking->total_amount + $q['amount'], 2),
                'amount_paid' => round((float) $booking->amount_paid + ($paid ? $q['amount'] : 0), 2),
                'price_breakdown' => trim(($booking->price_breakdown ?? '').' + ext '.$q['breakdown'], ' +')]);
            if ($paid && $q['amount'] > 0) {
                $booking->payments()->create(['amount' => $q['amount'], 'method' => $paymentMethod,
                    'status' => 'paid', 'reference' => 'EXT-'.Str::upper(Str::random(8))]);
            }
            $this->bookings->notify($booking->fresh(), 'extension_approved');
            return $ext->fresh();
        });
    }

    public function rejectExtension(BookingExtension $ext, ?User $by): BookingExtension {
        if ($ext->status !== 'pending') {
            throw ValidationException::withMessages(['extension' => 'This extension request was already decided.']);
        }
        $ext->update(['status' => 'rejected', 'decided_by' => $by?->id, 'decided_at' => now()]);
        $this->bookings->notify($ext->booking->fresh(), 'extension_rejected');
        return $ext->fresh();
    }

    /** Admin/vendor extends directly (creates + approves in one step). */
    public function extendDirectly(Booking $booking, Carbon $newEnd, ?string $reason, string $paymentMethod, ?User $by): BookingExtension {
        $ext = $this->requestExtension($booking, $newEnd, $reason ?: 'Extended by store', $by);
        return $this->approveExtension($ext, $paymentMethod, $by);
    }
}
