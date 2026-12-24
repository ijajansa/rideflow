<?php
namespace App\Services;
use App\Models\Booking;
use App\Models\Vendor;
use Illuminate\Support\Carbon;

/**
 * Earnings recognition: bookings confirmed or beyond (pending/cancelled/rejected
 * excluded), dated by trip start. Gross = rent + driver + delivery + extra hours
 * + extra km + damage - early-return refund + online parts-shop income
 * (phase 11: ex-GST items + delivery on confirmed-or-later part orders,
 * dated by order date; GST collected is never income). Deposit refunds are
 * reported (refunds_paid) but are not an expense — the deposit was never
 * income. Commission on gross.
 */
class EarningsService {
    public const EARNING_STATUSES = ['confirmed','on_trip','returned','settled','completed'];

    public function periodRange(string $period, ?string $from = null, ?string $to = null): array {
        return match($period) {
            'today' => [today()->startOfDay(), today()->endOfDay()],
            'week' => [now()->startOfWeek(), now()->endOfWeek()],
            'month' => [now()->startOfMonth(), now()->endOfMonth()],
            'custom' => [$from ? Carbon::parse($from)->startOfDay() : now()->startOfMonth(),
                         $to ? Carbon::parse($to)->endOfDay() : now()->endOfDay()],
            default => [null, null], // all
        };
    }

    private function query(?int $vendorId, ?array $range, ?array $storeIds = null) {
        return Booking::query()->whereIn('status', self::EARNING_STATUSES)
            ->when($vendorId, fn($q)=>$q->where('vendor_id',$vendorId))
            ->when($storeIds !== null, fn($q)=>$q->whereIn('store_id',$storeIds))
            ->when($range && $range[0], fn($q)=>$q->whereBetween('starts_at', $range));
    }

    public function summary(?int $vendorId, ?array $range = null, ?array $storeIds = null, ?float $commissionPercent = null): array {
        $q = $this->query($vendorId, $range, $storeIds);
        $rent = (float)(clone $q)->sum('rent_amount');
        $driver = (float)(clone $q)->sum('driver_charge');
        $delivery = (float)(clone $q)->sum('delivery_charge');
        $extra = (float)(clone $q)->sum('extra_hours_amount');
        $extraKm = (float)(clone $q)->sum('extra_km_amount');
        $damage = (float)(clone $q)->sum('damage_amount');
        $early = (float)(clone $q)->sum('early_return_refund');
        // Parts shop scope follows the same vendor/store filter as bookings.
        $shopStoreIds = $storeIds;
        if ($shopStoreIds === null && $vendorId) {
            $shopStoreIds = \App\Models\Store::where('vendor_id', $vendorId)->pluck('id')->all();
        }
        $shop = PartsShopService::income($shopStoreIds, $range[0] ?? null, $range[1] ?? null);
        $gross = round($rent + $driver + $delivery + $extra + $extraKm + $damage - $early + $shop['income'], 2);
        $pct = $commissionPercent ?? ($vendorId ? (Vendor::find($vendorId)?->effectiveCommissionPercent() ?? 10) : null);
        $commission = $pct === null ? null : round($gross * $pct / 100, 2);
        return [
            'bookings' => (clone $q)->count(),
            'rental_income' => round($rent,2), 'driver_income' => round($driver,2),
            'delivery_income' => round($delivery,2),
            'extra_hours_income' => round($extra,2), 'extra_km_income' => round($extraKm,2),
            'damage_deductions' => round($damage,2),
            'parts_shop_income' => $shop['income'], 'parts_shop_orders' => $shop['orders'],
            'parts_shop_gst' => $shop['gst_collected'],
            'early_return_refunds' => round($early,2),
            'refunds_paid' => round((float)(clone $q)->whereIn('status',['settled','completed'])->sum('refund_amount'),2),
            'gross' => $gross, 'commission_percent' => $pct, 'commission' => $commission,
            'vendor_net' => $commission === null ? null : round($gross - $commission, 2),
        ];
    }

    /** All-time vendor net minus payouts recorded = pending payout balance. */
    public function pendingPayout(Vendor $vendor): array {
        $all = $this->summary($vendor->id);
        $paid = round((float) $vendor->payouts()->sum('amount'), 2);
        return ['all_time_gross'=>$all['gross'],'all_time_commission'=>$all['commission'],
            'all_time_net'=>$all['vendor_net'],'payouts_paid'=>$paid,
            'pending_balance'=>round($all['vendor_net'] - $paid, 2)];
    }

    public function breakup(?int $vendorId, ?array $range, string $by): array {
        $rows = $this->query($vendorId, $range)
            ->with(['store:id,name,city','bike:id,name,registration_number,category_id','bike.category:id,name'])
            ->get();
        $groups = [];
        foreach ($rows as $b) {
            [$key,$label] = match($by) {
                'store' => [$b->store_id, ($b->store?->name ?? 'Store').' · '.($b->store?->city ?? '')],
                'bike' => [$b->bike_id, ($b->bike?->name ?? 'Vehicle').' · '.($b->bike?->registration_number ?? '')],
                'vehicle_type' => [$b->vehicle_type ?? 'bike', ($b->vehicle_type ?? 'bike') === 'car' ? 'Cars' : 'Bikes'],
                default => [$b->bike?->category_id ?? 0, $b->bike?->category?->name ?? 'Category'],
            };
            $gross = (float)$b->rent_amount + (float)$b->driver_charge + (float)$b->delivery_charge
                   + (float)$b->extra_hours_amount + (float)$b->extra_km_amount
                   + (float)$b->damage_amount - (float)$b->early_return_refund;
            $groups[$key] ??= ['label'=>$label,'bookings'=>0,'gross'=>0.0];
            $groups[$key]['bookings']++; $groups[$key]['gross'] = round($groups[$key]['gross'] + $gross, 2);
        }
        return collect($groups)->sortByDesc('gross')->values()->all();
    }
}
