<?php
namespace App\Services;
use App\Models\AuditLog;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\CustomerDocument;
use App\Models\GpsAlert;
use Illuminate\Support\Carbon;

/**
 * Phase 6 reports hub. Scope: $storeIds = null means platform-wide
 * (superadmin); an array restricts every figure to those stores (vendor /
 * manager). Date range filters bookings by trip start (starts_at), the
 * same recognition date as EarningsService. Revenue = earning statuses
 * (confirmed or later), gross = rent + driver + delivery + extra hours
 * + extra km + damage
 * - early-return refund; deposit is never income.
 */
class ReportsService {
    public function __construct(private EarningsService $earnings) {}

    private function scoped(?array $storeIds, Carbon $from, Carbon $to) {
        return Booking::query()
            ->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
            ->whereBetween('starts_at', [$from, $to]);
    }
    private static function gross(Booking $b): float {
        return round((float)$b->rent_amount + (float)$b->driver_charge + (float)$b->delivery_charge
            + (float)$b->extra_hours_amount + (float)$b->extra_km_amount
            + (float)$b->damage_amount - (float)$b->early_return_refund, 2);
    }

    public function hub(?array $storeIds, Carbon $from, Carbon $to): array {
        $all = $this->scoped($storeIds, $from, $to)
            ->with(['bike:id,name,registration_number,category_id,vehicle_type','bike.category:id,name',
                    'store:id,name,city','customer:id,name,phone,email'])->get();
        $earning = $all->whereIn('status', EarningsService::EARNING_STATUSES);

        $by = function ($rows, callable $keyLabel) {
            $groups = [];
            foreach ($rows as $b) {
                [$key, $label] = $keyLabel($b);
                $groups[$key] ??= ['label' => $label, 'bookings' => 0, 'gross' => 0.0];
                $groups[$key]['bookings']++;
                // Gross counts earning bookings only, so every breakup
                // reconciles with the revenue total (pending/cancelled = ₹0).
                if (in_array($b->status, EarningsService::EARNING_STATUSES, true)) {
                    $groups[$key]['gross'] = round($groups[$key]['gross'] + self::gross($b), 2);
                }
            }
            return collect($groups)->sortByDesc('bookings')->values()->all();
        };

        // Revenue trend: one point per day (zero-filled), earning bookings only.
        $trend = [];
        $days = max(1, (int) $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) + 1);
        $perDay = $earning->groupBy(fn($b) => $b->starts_at->toDateString());
        for ($i = 0; $i < $days; $i++) {
            $date = $from->copy()->startOfDay()->addDays($i);
            $rows = $perDay->get($date->toDateString(), collect());
            $trend[] = ['date' => $date->toDateString(), 'label' => $date->format('d M'),
                'bookings' => $rows->count(),
                'revenue' => round($rows->sum(fn($b) => self::gross($b)), 2)];
        }

        // Utilisation per bike: booked hours (earning) / hours in range.
        $rangeHours = max(1, $from->diffInHours($to));
        $bikes = Bike::query()->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
            ->with(['store:id,name,city','category:id,name'])->get();
        $utilisation = $bikes->map(function (Bike $bike) use ($earning, $rangeHours) {
            $rows = $earning->where('bike_id', $bike->id);
            $hours = (int) $rows->sum('duration_hours');
            return ['bike_id' => $bike->id, 'bike' => $bike->name, 'vehicle_type' => $bike->vehicle_type ?? 'bike', 'registration' => $bike->registration_number,
                'store' => $bike->store?->name, 'city' => $bike->store?->city, 'category' => $bike->category?->name,
                'status' => $bike->status, 'bookings' => $rows->count(), 'booked_hours' => $hours,
                'utilisation_percent' => round(min(100, $hours / $rangeHours * 100), 1),
                'revenue' => round($rows->sum(fn($b) => self::gross($b)), 2)];
        })->sortByDesc('utilisation_percent')->values()->all();

        $topBikes = collect($utilisation)->sortByDesc('revenue')->take(8)->values()->all();
        $topCustomers = $earning->groupBy('customer_id')->map(fn($rows) => [
            'label' => $rows->first()->customer?->name ?? 'Customer',
            'phone' => $rows->first()->customer?->phone,
            'bookings' => $rows->count(),
            'gross' => round($rows->sum(fn($b) => self::gross($b)), 2),
        ])->sortByDesc('gross')->take(8)->values()->all();

        $cancelled = $all->where('status', 'cancelled');
        $total = $all->count();

        // Document verification pending + aging (pending bookings whose
        // customer does not yet have both documents verified).
        $pending = Booking::query()->where('status', 'pending')
            ->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
            ->with(['customer:id,name,phone','bike:id,name','store:id,name,city'])->latest('created_at')->get()
            ->filter(fn($b) => !$b->customer->hasVerifiedDocuments())->values();
        $aging = ['under_1_day' => 0, '1_to_3_days' => 0, '3_to_7_days' => 0, 'over_7_days' => 0];
        foreach ($pending as $b) {
            $age = $b->created_at->diffInHours(now());
            $aging[$age < 24 ? 'under_1_day' : ($age < 72 ? '1_to_3_days' : ($age < 168 ? '3_to_7_days' : 'over_7_days'))]++;
        }

        // Phase 11 parts shop (same store scope + range, by order date).
        $shop = PartsShopService::income($storeIds, $from, $to);
        $shopByStatus = \App\Models\PartOrder::query()
            ->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
            ->whereBetween('created_at', [$from, $to])
            ->selectRaw('status, COUNT(*) as orders, SUM(total) as gmv')
            ->groupBy('status')->get()
            ->map(fn($r) => ['label' => ucwords(str_replace('_', ' ', $r->status)),
                'orders' => (int) $r->orders, 'gmv' => round((float) $r->gmv, 2)])->all();
        $topParts = \App\Models\PartOrderItem::query()
            ->join('part_orders', 'part_orders.id', '=', 'part_order_items.part_order_id')
            ->when($storeIds !== null, fn($q) => $q->whereIn('part_orders.store_id', $storeIds))
            ->whereIn('part_orders.status', \App\Models\PartOrder::EARNING_STATUSES)
            ->whereBetween('part_orders.created_at', [$from, $to])
            ->selectRaw('name_snapshot as label, SUM(qty) as qty, SUM(line_total) as gmv')
            ->groupBy('name_snapshot')->orderByDesc('gmv')->limit(8)->get()
            ->map(fn($r) => ['label' => $r->label, 'qty' => (int) $r->qty, 'gmv' => round((float) $r->gmv, 2)])->all();

        $gps = GpsAlert::query()->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
            ->whereBetween('created_at', [$from, $to])->get();

        return [
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'days' => $days],
            'totals' => [
                'bookings' => $total,
                'earning_bookings' => $earning->count(),
                'revenue' => round($earning->sum(fn($b) => self::gross($b)), 2),
                'rent' => round((float) $earning->sum('rent_amount'), 2),
                'driver_amount' => round((float) $earning->sum('driver_charge'), 2),
                'delivery' => round((float) $earning->sum('delivery_charge'), 2),
                'extra_km_amount' => round((float) $earning->sum('extra_km_amount'), 2),
                'extra_km' => (int) $earning->sum('extra_km'),
                'car_bookings' => $earning->where('vehicle_type', 'car')->count(),
                'bike_bookings' => $earning->where('vehicle_type', '!=', 'car')->count(),
                'extra_hours_amount' => round((float) $earning->sum('extra_hours_amount'), 2),
                'extra_hours' => (int) $earning->sum('extra_hours'),
                'damage_amount' => round((float) $earning->sum('damage_amount'), 2),
                'deposit_refunds' => round((float) $earning->whereIn('status', ['settled','completed'])->sum('refund_amount'), 2),
                'cancellations' => $cancelled->count(),
                'cancellation_rate_percent' => $total ? round($cancelled->count() / $total * 100, 1) : 0,
                'cancellation_charges' => round((float) $cancelled->sum('cancellation_charge'), 2),
                'cancellation_refunds' => round((float) $cancelled->sum('refund_amount'), 2),
                'pending_verification' => $pending->count(),
                'parts_shop_orders' => $shop['orders'],
                'parts_shop_income' => $shop['income'],
                'parts_shop_gst' => $shop['gst_collected'],
                'parts_shop_gmv' => $shop['gmv'],
                'total_revenue' => round($earning->sum(fn($b) => self::gross($b)) + $shop['income'], 2),
                'gps_alerts' => $gps->count(),
                'gps_alerts_open' => $gps->whereNull('acknowledged_at')->count(),
            ],
            'by_status' => $by($all, fn($b) => [$b->status, ucwords(str_replace('_', ' ', $b->status))]),
            'by_source' => $by($all, fn($b) => [$b->source, $b->source === 'walk_in' ? 'Walk-in' : 'Online']),
            'by_store' => $by($all, fn($b) => [$b->store_id, ($b->store?->name ?? 'Store').' · '.($b->store?->city ?? '')]),
            'by_category' => $by($all, fn($b) => [$b->bike?->category_id ?? 0, $b->bike?->category?->name ?? 'Category']),
            'by_vehicle_type' => $by($all, fn($b) => [$b->vehicle_type ?? 'bike', ($b->vehicle_type ?? 'bike') === 'car' ? 'Cars' : 'Bikes']),
            'parts_shop_by_status' => $shopByStatus,
            'top_parts' => $topParts,
            'revenue_trend' => $trend,
            'utilisation' => array_slice($utilisation, 0, 15),
            'top_bikes' => $topBikes,
            'top_customers' => $topCustomers,
            'doc_aging' => $aging,
            'doc_pending' => $pending->take(10)->map(fn($b) => [
                'booking_id' => $b->id, 'booking_code' => $b->booking_code,
                'customer' => $b->customer?->name, 'phone' => $b->customer?->phone,
                'bike' => $b->bike?->name, 'store' => $b->store?->name,
                'created_at' => $b->created_at->toIso8601String(),
                'age_hours' => (int) $b->created_at->diffInHours(now()),
                'documents' => CustomerDocument::where('user_id', $b->customer_id)
                    ->get(['type','status'])->map(fn($d) => ['type' => $d->type, 'status' => $d->status])->all(),
            ])->all(),
            'gps_by_type' => collect(GpsAlert::TYPES)->map(fn($t) => [
                'type' => $t, 'total' => $gps->where('type', $t)->count(),
                'open' => $gps->where('type', $t)->whereNull('acknowledged_at')->count(),
            ])->all(),
            'recent_audit' => AuditLog::query()
                ->when($storeIds !== null, fn($q) => $q->whereIn('store_id', $storeIds))
                ->with('user:id,name,role')->latest('id')->limit(12)->get()
                ->map(fn($a) => ['id' => $a->id, 'action' => $a->action, 'description' => $a->description,
                    'actor' => $a->user?->name, 'actor_role' => $a->user?->role,
                    'booking_id' => $a->booking_id, 'created_at' => $a->created_at->toIso8601String()])->all(),
        ];
    }

    /** CSV rows for an export type. Returns [filename, csv-string]. */
    public function exportCsv(string $type, ?array $storeIds, Carbon $from, Carbon $to): array {
        $hub = $this->hub($storeIds, $from, $to);
        $csv = function (array $header, array $rows) {
            $out = implode(',', $header)."\n";
            foreach ($rows as $row) {
                $out .= implode(',', array_map(fn($c) => '"'.str_replace('"', '""', (string) $c).'"', $row))."\n";
            }
            return $out;
        };
        return match ($type) {
            'revenue' => ['rideflow-revenue-trend.csv', $csv(['Date','Bookings','Revenue (INR)'],
                array_map(fn($r) => [$r['date'], $r['bookings'], $r['revenue']], $hub['revenue_trend']))],
            'utilisation' => ['rideflow-bike-utilisation.csv', $csv(['Bike','Registration','Store','City','Category','Bookings','Booked hours','Utilisation %','Revenue (INR)'],
                array_map(fn($r) => [$r['bike'], $r['registration'], $r['store'], $r['city'], $r['category'], $r['bookings'], $r['booked_hours'], $r['utilisation_percent'], $r['revenue']], $hub['utilisation']))],
            'summary' => ['rideflow-reports-summary.csv', $csv(['Section','Label','Bookings','Gross (INR)'],
                array_merge(
                    collect(['by_status' => 'By status', 'by_source' => 'By source', 'by_store' => 'By store', 'by_category' => 'By category', 'by_vehicle_type' => 'By vehicle type'])
                        ->flatMap(fn($label, $key) => array_map(fn($r) => [$label, $r['label'], $r['bookings'], $r['gross']], $hub[$key]))->all(),
                    array_map(fn($r) => ['Parts shop by status', $r['label'], $r['orders'], $r['gmv']], $hub['parts_shop_by_status']),
                    [['Parts shop', 'Income ex-GST + delivery', $hub['totals']['parts_shop_orders'], $hub['totals']['parts_shop_income']]]
                ))],
            default => ['rideflow-bookings-report.csv', $csv(
                ['Booking','Customer','Vehicle','Vehicle type','Driver','Store','Source','Status','Start','End','Rent','Driver charge','Delivery','Extra hours','Extra km','Damage','Gross','Created'],
                $this->scoped($storeIds, $from, $to)->with(['customer:id,name','bike:id,name,vehicle_type','store:id,name'])
                    ->latest('created_at')->latest('id')->get()
                    ->map(fn($b) => [$b->booking_code, $b->customer?->name, $b->bike?->name, $b->vehicle_type ?? 'bike',
                        $b->driver_option ?? 'self_drive', $b->store?->name, $b->source,
                        $b->status, $b->starts_at->format('Y-m-d H:i'), $b->ends_at->format('Y-m-d H:i'),
                        $b->rent_amount, $b->driver_charge, $b->delivery_charge, $b->extra_hours_amount,
                        $b->extra_km_amount, $b->damage_amount,
                        self::gross($b), $b->created_at->format('Y-m-d H:i')])->all())],
        };
    }
}
