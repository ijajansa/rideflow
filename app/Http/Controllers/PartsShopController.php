<?php
namespace App\Http\Controllers;

use App\Models\PartOrder;
use App\Models\SparePart;
use App\Models\Store;
use App\Services\PartsShopService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Phase 11 customer spare-parts shop (frontend, no customer panel):
 * browse live in-stock parts, guest cart, login at checkout, my orders.
 */
class PartsShopController extends Controller {
    /** Live shop parts: active part, in stock, active store. */
    private function liveQuery() {
        return SparePart::query()->where('spare_parts.is_active', true)->where('stock_qty', '>', 0)
            ->whereHas('store', fn($q) => $q->where('is_active', true))
            ->with('store:id,name,city,address,phone,delivery_charge');
    }
    private function partProps(SparePart $p): array {
        return [
            'id' => $p->id, 'store_id' => $p->store_id, 'name' => $p->name, 'sku' => $p->sku,
            'brand' => $p->brand, 'category' => $p->category,
            'compatible_vehicles' => $p->compatible_vehicles, 'description' => $p->description,
            'selling_price' => (float) $p->selling_price, 'gst_percent' => (float) $p->gst_percent,
            'price_incl_gst' => $p->price_incl_gst, 'stock_qty' => $p->stock_qty,
            'low_stock_threshold' => $p->low_stock_threshold, 'is_low_stock' => $p->is_low_stock,
            'unit' => $p->unit, 'image_url' => $p->image_url,
            'store' => $p->store ? ['id' => $p->store->id, 'name' => $p->store->name, 'city' => $p->store->city,
                'address' => $p->store->address, 'phone' => $p->store->phone] : null,
        ];
    }

    public function index(Request $r) {
        $sort = in_array($r->query('sort'), ['newest','price_low','price_high','name'], true) ? $r->query('sort') : 'newest';
        $parts = $this->liveQuery()
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('spare_parts.name', 'like', '%' . $r->q . '%')
                ->orWhere('sku', 'like', '%' . $r->q . '%')
                ->orWhere('brand', 'like', '%' . $r->q . '%')
                ->orWhere('compatible_vehicles', 'like', '%' . $r->q . '%')))
            ->when($r->filled('category'), fn($q) => $q->where('category', $r->category))
            ->when($r->filled('brand'), fn($q) => $q->where('brand', $r->brand))
            ->when($r->filled('vehicle'), fn($q) => $q->where('compatible_vehicles', 'like', '%' . $r->vehicle . '%'))
            ->when($r->filled('city'), fn($q) => $q->whereHas('store', fn($s) => $s->where('city', $r->city)))
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('max_price'), fn($q) => $q->where('selling_price', '<=', (float) $r->max_price))
            ->when($sort === 'price_low', fn($q) => $q->orderBy('selling_price')->orderByDesc('spare_parts.id'))
            ->when($sort === 'price_high', fn($q) => $q->orderByDesc('selling_price')->orderByDesc('spare_parts.id'))
            ->when($sort === 'name', fn($q) => $q->orderBy('spare_parts.name'))
            ->when($sort === 'newest', fn($q) => $q->orderByDesc('spare_parts.created_at')->orderByDesc('spare_parts.id'))
            ->paginate(12)->withQueryString()
            ->through(fn($p) => $this->partProps($p));

        $live = $this->liveQuery();
        return Inertia::render('public/parts-shop', [
            'parts' => $parts,
            'filters' => $r->only(['q','category','brand','vehicle','city','store_id','max_price']) + ['sort' => $sort],
            'categories' => SparePart::CATEGORIES,
            'brands' => (clone $live)->whereNotNull('brand')->distinct()->orderBy('brand')->pluck('brand'),
            'cities' => Store::where('is_active', true)->whereHas('spareParts', fn($q) => $q->where('is_active', true)->where('stock_qty', '>', 0))
                ->distinct()->orderBy('city')->pluck('city'),
            'stores' => Store::where('is_active', true)->orderBy('city')->orderBy('name')->get(['id','name','city']),
            'delivery' => ['charge' => PartsShopService::DELIVERY_CHARGE, 'free_above' => PartsShopService::FREE_DELIVERY_ABOVE],
        ]);
    }

    public function show(Request $r, SparePart $part) {
        abort_unless($part->is_active && $part->store?->is_active, 404);
        $part->load('store:id,name,city,address,phone,delivery_charge');
        $related = $this->liveQuery()->where('spare_parts.id', '!=', $part->id)
            ->where(fn($q) => $q->where('category', $part->category)->orWhere('store_id', $part->store_id))
            ->orderByDesc('spare_parts.id')->limit(4)->get()
            ->map(fn($p) => $this->partProps($p));
        return Inertia::render('public/part-detail', [
            'part' => $this->partProps($part), 'related' => $related,
            'delivery' => ['charge' => PartsShopService::DELIVERY_CHARGE, 'free_above' => PartsShopService::FREE_DELIVERY_ABOVE],
        ]);
    }

    /** Live cart check (guest-friendly): fresh price/stock for cart lines. */
    public function validateCart(Request $r) {
        $data = $r->validate([
            'items' => 'required|array|min:1|max:50',
            'items.*.spare_part_id' => 'required|integer',
            'items.*.qty' => 'required|integer|min:1|max:999',
        ]);
        $parts = $this->liveQuery()->whereIn('spare_parts.id', collect($data['items'])->pluck('spare_part_id'))
            ->get()->keyBy('id');
        $lines = collect($data['items'])->map(function ($line) use ($parts) {
            $part = $parts->get((int) $line['spare_part_id']);
            return [
                'spare_part_id' => (int) $line['spare_part_id'], 'qty' => (int) $line['qty'],
                'available' => (bool) $part,
                'enough_stock' => $part ? $part->stock_qty >= $line['qty'] : false,
                'part' => $part ? $this->partProps($part) : null,
            ];
        })->values();
        return response()->json(['lines' => $lines]);
    }

    public function cart(Request $r) {
        return Inertia::render('public/parts-cart', [
            'delivery' => ['charge' => PartsShopService::DELIVERY_CHARGE, 'free_above' => PartsShopService::FREE_DELIVERY_ABOVE],
        ]);
    }

    /** Checkout page is public to view; login is required to place the order. */
    public function checkout(Request $r) {
        $user = $r->user();
        return Inertia::render('public/parts-checkout', [
            'customer' => $user && $user->role === 'customer' ? [
                'name' => $user->name, 'phone' => $user->phone, 'email' => $user->email,
                'address' => $user->address, 'city' => $user->city, 'pincode' => $user->pincode,
            ] : null,
            'delivery' => ['charge' => PartsShopService::DELIVERY_CHARGE, 'free_above' => PartsShopService::FREE_DELIVERY_ABOVE],
            'razorpay' => ['configured' => (bool) config('services.razorpay.key'), 'key' => config('services.razorpay.key')],
        ]);
    }

    public function storeOrder(Request $r, PartsShopService $svc) {
        $user = $r->user();
        abort_unless($user->role === 'customer', 403);
        $data = $r->validate([
            'items' => 'required|array|min:1|max:50',
            'items.*.spare_part_id' => 'required|integer|exists:spare_parts,id',
            'items.*.qty' => 'required|integer|min:1|max:999',
            'fulfillment' => 'required|in:pickup,delivery',
            'customer_name' => 'nullable|string|max:120',
            'customer_phone' => 'nullable|string|max:30',
            'delivery_address' => 'required_if:fulfillment,delivery|nullable|string|max:500',
            'delivery_city' => 'required_if:fulfillment,delivery|nullable|string|max:80',
            'delivery_pincode' => 'required_if:fulfillment,delivery|nullable|string|max:12',
            'payment_method' => 'required|in:test,pay_at_store,razorpay',
            'notes' => 'nullable|string|max:500',
        ]);
        if ($data['payment_method'] === 'razorpay' && !config('services.razorpay.key')) {
            throw ValidationException::withMessages(['payment_method' => 'Online gateway is not configured yet — use test payment or pay at store.']);
        }
        $order = $svc->placeOrder($user, $data['items'], $data);
        return redirect('/my/part-orders/' . $order->id)
            ->with('part_order_success', [
                'order_id' => $order->id, 'order_code' => $order->order_code,
                'store' => $order->store->name, 'city' => $order->store->city,
                'fulfillment' => $order->fulfillment, 'total' => (float) $order->total,
                'payment_method' => $order->payment_method, 'payment_status' => $order->payment_status,
                'items_count' => $order->items->sum('qty'),
            ])
            ->with('success', 'Parts order ' . $order->order_code . ' placed — the store will confirm it shortly.');
    }

    // ---- My orders (frontend, newest first) ----
    public function myOrders(Request $r) {
        $status = in_array($r->query('status'), PartOrder::STATUSES, true) ? $r->query('status') : 'all';
        $orders = PartOrder::where('customer_id', $r->user()->id)
            ->with(['store:id,name,city', 'items'])
            ->when($status !== 'all', fn($q) => $q->where('status', $status))
            ->newestFirst()->paginate(10)->withQueryString();
        return Inertia::render('customer/part-orders', [
            'orders' => $orders, 'status' => $status,
            'counts' => PartOrder::where('customer_id', $r->user()->id)
                ->selectRaw('status, COUNT(*) as c')->groupBy('status')->pluck('c', 'status'),
        ]);
    }

    public function myOrder(Request $r, PartOrder $order) {
        abort_unless($order->customer_id === $r->user()->id, 404);
        $order->load(['store:id,name,city,address,phone', 'items', 'events.creator:id,name']);
        return Inertia::render('customer/part-order-detail', ['order' => $order]);
    }

    public function cancelOrder(Request $r, PartOrder $order, PartsShopService $svc) {
        abort_unless($order->customer_id === $r->user()->id, 404);
        $data = $r->validate(['reason' => 'nullable|string|max:300']);
        $svc->transition($order, 'cancelled', $r->user()->id,
            $data['reason'] ?? 'Cancelled by customer before packing — stock released.');
        return back()->with('success', 'Order ' . $order->order_code . ' cancelled — stock released'
            . ($order->fresh()->payment_status === 'refunded' ? ' and payment refunded.' : '.'));
    }

    /** Reorder: returns live lines for the cart (skips sold-out/inactive). */
    public function reorder(Request $r, PartOrder $order) {
        abort_unless($order->customer_id === $r->user()->id, 404);
        $order->load('items');
        $live = $this->liveQuery()->whereIn('spare_parts.id', $order->items->pluck('spare_part_id')->filter())
            ->get()->keyBy('id');
        $lines = []; $skipped = [];
        foreach ($order->items as $item) {
            $part = $item->spare_part_id ? $live->get($item->spare_part_id) : null;
            if (!$part) { $skipped[] = $item->name_snapshot; continue; }
            $lines[] = ['part' => $this->partProps($part), 'qty' => min($item->qty, $part->stock_qty)];
        }
        return response()->json(['lines' => $lines, 'skipped' => $skipped]);
    }

    public function invoice(Request $r, PartOrder $order) {
        $user = $r->user();
        $allowed = $order->customer_id === $user->id
            || in_array($order->store_id, $user->manageableStoreIds(), true);
        abort_unless($allowed, 404);
        $order->load(['store:id,name,city,address,phone', 'items', 'customer:id,name,email,phone']);
        $layout = $order->customer_id === $user->id ? 'public' : 'panel';
        return Inertia::render('servicing/part-order-invoice', ['order' => $order, 'layout' => $layout]);
    }
}
