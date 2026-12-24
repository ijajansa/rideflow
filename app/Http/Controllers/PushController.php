<?php
namespace App\Http\Controllers;
use App\Models\Booking;
use App\Models\PartOrder;
use App\Models\PushSubscription;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Web-push subscription management + the dashboard "new booking" polling
 * endpoint that drives the popup card + sound for superadmin/vendor.
 */
class PushController extends Controller {
    public function subscribe(Request $r) {
        abort_unless(in_array($r->user()->role, ['superadmin', 'vendor', 'store_manager'], true), 403);
        $data = $r->validate([
            'endpoint' => 'required|url|max:1000',
            'keys.p256dh' => 'required|string|max:255',
            'keys.auth' => 'required|string|max:255',
        ]);
        PushSubscription::updateOrCreate(
            ['endpoint_hash' => PushSubscription::hashEndpoint($data['endpoint'])],
            ['user_id' => $r->user()->id, 'endpoint' => $data['endpoint'],
             'p256dh' => $data['keys']['p256dh'], 'auth' => $data['keys']['auth'],
             'user_agent' => mb_substr((string) $r->userAgent(), 0, 255), 'last_used_at' => now()]);
        return response()->json(['ok' => true]);
    }

    public function unsubscribe(Request $r) {
        $data = $r->validate(['endpoint' => 'required|url|max:1000']);
        PushSubscription::where('user_id', $r->user()->id)
            ->where('endpoint_hash', PushSubscription::hashEndpoint($data['endpoint']))->delete();
        return response()->json(['ok' => true]);
    }

    /**
     * Bookings created after ?since= (ISO timestamp), tenant-scoped.
     * No `since` = baseline call: returns server_time and no bookings, so
     * opening the dashboard never pops up old bookings.
     */
    public function newBookings(Request $r) {
        abort_unless(in_array($r->user()->role, ['superadmin', 'vendor', 'store_manager'], true), 403);
        $serverTime = now();
        if (!$r->filled('since')) {
            return response()->json(['server_time' => $serverTime->toIso8601String(), 'bookings' => [], 'part_orders' => []]);
        }
        try { $since = Carbon::parse($r->query('since')); }
        catch (\Throwable) { return response()->json(['server_time' => $serverTime->toIso8601String(), 'bookings' => [], 'part_orders' => []], 422); }
        $prefix = $r->user()->role === 'superadmin' ? '/admin' : '/panel';
        $bookings = Booking::query()
            ->when($r->user()->role !== 'superadmin',
                fn($q) => $q->whereIn('store_id', $r->user()->manageableStoreIds()))
            ->where('created_at', '>', $since)
            ->where('created_by', '!=', $r->user()->id) // don't pop up your own walk-in
            ->with(['customer:id,name,phone', 'bike:id,name,registration_number', 'store:id,name,city'])
            ->newestFirst()->limit(10)->get()->reverse()->values()
            ->map(fn($b) => [
                'id' => $b->id, 'booking_code' => $b->booking_code, 'source' => $b->source,
                'customer' => $b->customer?->name, 'phone' => $b->customer?->phone,
                'bike' => $b->bike?->name, 'registration' => $b->bike?->registration_number,
                'store' => $b->store?->name, 'city' => $b->store?->city,
                'starts_at' => $b->starts_at->toIso8601String(), 'ends_at' => $b->ends_at->toIso8601String(),
                'delivery_type' => $b->delivery_type, 'total' => (float) $b->total_amount,
                'created_at' => $b->created_at->toIso8601String(),
                'url' => $prefix.'/bookings/'.$b->id,
            ]);
        // Phase 11: new online parts orders pop up on the dashboard too.
        $partOrders = PartOrder::query()
            ->when($r->user()->role !== 'superadmin',
                fn($q) => $q->whereIn('store_id', $r->user()->manageableStoreIds()))
            ->where('created_at', '>', $since)
            ->where('customer_id', '!=', $r->user()->id)
            ->with(['store:id,name,city', 'items'])
            ->newestFirst()->limit(10)->get()->reverse()->values()
            ->map(fn($o) => [
                'id' => $o->id, 'order_code' => $o->order_code,
                'customer' => $o->customer_name, 'phone' => $o->customer_phone,
                'items' => $o->items->map(fn($i) => $i->name_snapshot . ' × ' . $i->qty)->implode(', '),
                'store' => $o->store?->name, 'city' => $o->store?->city,
                'fulfillment' => $o->fulfillment, 'total' => (float) $o->total,
                'created_at' => $o->created_at->toIso8601String(),
                'url' => $prefix.'/part-orders/'.$o->id,
            ]);
        return response()->json(['server_time' => $serverTime->toIso8601String(), 'bookings' => $bookings, 'part_orders' => $partOrders]);
    }
}
