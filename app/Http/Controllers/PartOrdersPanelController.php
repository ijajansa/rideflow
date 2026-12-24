<?php
namespace App\Http\Controllers;

use App\Models\PartOrder;
use App\Models\SparePart;
use App\Models\Store;
use App\Services\PartsShopService;
use App\Services\WorkshopService;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Phase 11 backend parts orders: confirm/pack/dispatch/deliver, tenant-scoped. */
class PartOrdersPanelController extends Controller {
    private function prefix(Request $r): string { return $r->user()->role === 'superadmin' ? '/admin' : '/panel'; }
    private function storeIds(Request $r): array { return $r->user()->manageableStoreIds(); }
    private function scoped(Request $r, PartOrder $order): PartOrder {
        abort_unless(in_array($order->store_id, $this->storeIds($r), true), 404);
        return $order;
    }

    public function index(Request $r) {
        $ids = $this->storeIds($r);
        $orders = PartOrder::whereIn('store_id', $ids)
            ->with(['store:id,name,city', 'customer:id,name,phone', 'items'])
            ->when($r->filled('status'), fn($q) => $q->where('status', $r->status))
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('fulfillment'), fn($q) => $q->where('fulfillment', $r->fulfillment))
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('order_code', 'like', '%' . $r->q . '%')
                ->orWhere('customer_name', 'like', '%' . $r->q . '%')
                ->orWhere('customer_phone', 'like', '%' . $r->q . '%')))
            ->newestFirst()->paginate(10)->withQueryString();
        $month = PartsShopService::income($ids, now()->startOfMonth(), now()->endOfMonth());
        return Inertia::render('panel/parts/orders', [
            'orders' => $orders,
            'filters' => $r->only(['q','status','store_id','fulfillment']),
            'stores' => Store::whereIn('id', $ids)->orderBy('name')->get(['id','name','city']),
            'stats' => WorkshopService::stats($ids),
            'shop' => [
                'placed' => PartOrder::whereIn('store_id', $ids)->where('status', 'placed')->count(),
                'to_pack' => PartOrder::whereIn('store_id', $ids)->where('status', 'confirmed')->count(),
                'in_transit' => PartOrder::whereIn('store_id', $ids)->whereIn('status', ['packed','ready_for_pickup','out_for_delivery'])->count(),
                'month_orders' => $month['orders'], 'month_income' => $month['income'], 'month_gmv' => $month['gmv'],
                'low_stock' => SparePart::whereIn('store_id', $ids)->where('is_active', true)->lowStock()->count(),
            ],
        ]);
    }

    public function show(Request $r, PartOrder $order) {
        $order = $this->scoped($r, $order);
        $order->load(['store:id,name,city,address,phone', 'customer:id,name,email,phone', 'items', 'events.creator:id,name']);
        return Inertia::render('panel/parts/order-detail', ['order' => $order, 'base' => $this->prefix($r)]);
    }

    public function transition(Request $r, PartOrder $order, PartsShopService $svc) {
        $order = $this->scoped($r, $order);
        $data = $r->validate([
            'status' => 'required|in:' . implode(',', PartOrder::STATUSES),
            'note' => 'nullable|string|max:300',
        ]);
        $svc->transition($order, $data['status'], $r->user()->id, $data['note'] ?? null);
        return back()->with('success', 'Order ' . $order->order_code . ' → ' . str_replace('_', ' ', $data['status']) . '.');
    }
}
