<?php
namespace App\Services;

use App\Models\PartOrder;
use App\Models\PartOrderEvent;
use App\Models\SparePart;
use App\Models\Store;
use App\Models\User;
use App\Notifications\PartOrderNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Phase 11 customer spare-parts shop core.
 *
 * One order = one store (pickup/delivery from that store). Stock is
 * reserved by deducting it inside the checkout transaction with row locks
 * (WorkshopService::moveStock), so two customers can never oversell the
 * last unit. Cancellation before packing restocks through the same ledger.
 * Money: ex-GST unit price + GST % per line; delivery ₹79, free when the
 * items total (incl. GST) reaches ₹999; pickup is free.
 */
class PartsShopService {
    public const DELIVERY_CHARGE = 79.0;
    public const FREE_DELIVERY_ABOVE = 999.0;

    public function __construct(private WorkshopService $workshop) {}

    public static function deliveryCharge(string $fulfillment, float $itemsTotalInclGst): float {
        if ($fulfillment !== 'delivery') return 0.0;
        return $itemsTotalInclGst >= self::FREE_DELIVERY_ABOVE ? 0.0 : self::DELIVERY_CHARGE;
    }

    public static function nextOrderCode(): string {
        return 'RFPO' . str_pad((string) ((PartOrder::max('id') ?? 0) + 1), 5, '0', STR_PAD_LEFT);
    }

    /**
     * Place an order from cart lines [['spare_part_id'=>, 'qty'=>], ...].
     * All parts must be live (active, in stock, active store) and from the
     * same store. Throws ValidationException with a customer-safe message
     * when stock runs out between cart and checkout.
     */
    public function placeOrder(User $customer, array $lines, array $data): PartOrder {
        // Merge duplicate lines so the stock guard sees the true total.
        $merged = [];
        foreach ($lines as $line) {
            $id = (int) $line['spare_part_id'];
            $merged[$id] = ($merged[$id] ?? 0) + (int) $line['qty'];
        }
        ksort($merged); // stable lock order across concurrent checkouts

        $order = DB::transaction(function () use ($customer, $merged, $data) {
            $parts = SparePart::whereIn('id', array_keys($merged))
                ->with('store')->lockForUpdate()->get()->keyBy('id');
            if ($parts->count() !== count($merged)) {
                throw ValidationException::withMessages(['items' => 'One part in your cart is no longer available. Please review your cart.']);
            }
            $storeIds = $parts->pluck('store_id')->unique();
            if ($storeIds->count() !== 1) {
                throw ValidationException::withMessages(['items' => 'Your cart has parts from more than one store. Please order from one store at a time.']);
            }
            $store = $parts->first()->store;
            if (!$store || !$store->is_active) {
                throw ValidationException::withMessages(['items' => 'This store is not accepting parts orders right now.']);
            }
            foreach ($parts as $part) {
                if (!$part->is_active) {
                    throw ValidationException::withMessages(['items' => "{$part->name} is no longer sold online. Please remove it from your cart."]);
                }
            }

            $order = PartOrder::create([
                'order_code' => self::nextOrderCode(),
                'store_id' => $store->id, 'customer_id' => $customer->id,
                'customer_name' => $data['customer_name'] ?? $customer->name,
                'customer_phone' => $data['customer_phone'] ?? $customer->phone,
                'customer_email' => $customer->email,
                'fulfillment' => $data['fulfillment'],
                'delivery_address' => $data['delivery_address'] ?? null,
                'delivery_city' => $data['delivery_city'] ?? null,
                'delivery_pincode' => $data['delivery_pincode'] ?? null,
                'payment_method' => $data['payment_method'],
                'payment_status' => $data['payment_method'] === 'test' ? 'paid' : 'pending',
                'payment_reference' => $data['payment_method'] === 'test' ? 'TEST-' . strtoupper(bin2hex(random_bytes(4))) : null,
                'status' => 'placed', 'notes' => $data['notes'] ?? null,
            ]);

            $subtotal = 0; $gst = 0;
            foreach ($merged as $partId => $qty) {
                $part = $parts[$partId];
                $math = WorkshopService::lineMath($qty, (float) $part->selling_price, (float) $part->gst_percent);
                // Atomic reserve: locked row + negative-stock guard. If the
                // last unit was just sold, this throws and rolls back all.
                $this->workshop->moveStock($part, -$qty, 'shop_sale', [
                    'reference' => $order->order_code, 'created_by' => $customer->id,
                    'reason' => "Online parts order {$order->order_code} by {$customer->name}",
                ]);
                $order->items()->create([
                    'spare_part_id' => $part->id, 'name_snapshot' => $part->name,
                    'sku_snapshot' => $part->sku, 'brand_snapshot' => $part->brand,
                    'image_snapshot' => $part->image_path, 'qty' => $qty,
                    'unit_price' => (float) $part->selling_price,
                    'gst_percent' => (float) $part->gst_percent, ...$math,
                ]);
                $subtotal += $math['line_subtotal']; $gst += $math['line_gst'];
            }
            $itemsTotal = round($subtotal + $gst, 2);
            $delivery = self::deliveryCharge($data['fulfillment'], $itemsTotal);
            $order->update([
                'subtotal' => round($subtotal, 2), 'gst_total' => round($gst, 2),
                'delivery_charge' => $delivery, 'total' => round($itemsTotal + $delivery, 2),
                'stock_deducted' => true,
            ]);
            $this->event($order, 'placed',
                $data['fulfillment'] === 'delivery'
                    ? 'Order placed — store will confirm and pack for delivery.'
                    : 'Order placed — store will confirm and keep it ready for pickup.',
                $customer->id);
            return $order->fresh(['items', 'store', 'customer']);
        });

        $this->notify($order, 'new_order');
        $this->lowStockAlerts($order);
        return $order;
    }

    /** Move an order through its lifecycle; cancel restocks, deliver settles pay-at-store. */
    public function transition(PartOrder $order, string $to, ?int $actorId = null, ?string $note = null): PartOrder {
        if (!in_array($to, $order->next_statuses, true)) {
            throw ValidationException::withMessages(['status' =>
                $to === 'cancelled'
                    ? 'This order can no longer be cancelled — it is already packed. Please contact the store.'
                    : "Order cannot move from " . str_replace('_', ' ', $order->status) . " to " . str_replace('_', ' ', $to) . "."]);
        }
        $order = DB::transaction(function () use ($order, $to, $actorId, $note) {
            $locked = PartOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();
            if (!in_array($to, $locked->next_statuses, true)) {
                throw ValidationException::withMessages(['status' => 'This order was just updated — please refresh.']);
            }
            $patch = ['status' => $to];
            if ($to === 'cancelled') {
                $patch['cancelled_at'] = now();
                $patch['cancel_reason'] = $note;
                if ($locked->payment_status === 'paid') $patch['payment_status'] = 'refunded';
                if ($locked->stock_deducted) {
                    foreach ($locked->items()->get() as $item) {
                        $part = $item->spare_part_id ? SparePart::find($item->spare_part_id) : null;
                        if ($part) $this->workshop->moveStock($part, $item->qty, 'shop_return', [
                            'reference' => $locked->order_code, 'created_by' => $actorId,
                            'reason' => "Parts order {$locked->order_code} cancelled — back to stock",
                        ]);
                    }
                    $patch['stock_deducted'] = false;
                }
            }
            if ($to === 'delivered') {
                $patch['delivered_at'] = now();
                if ($locked->payment_status === 'pending') $patch['payment_status'] = 'paid'; // collected at hand-off
            }
            $locked->update($patch);
            $this->event($locked, $to, $note ?: self::defaultNote($locked, $to), $actorId);
            return $locked->fresh(['items', 'store', 'customer']);
        });
        $this->notify($order, $to);
        return $order;
    }

    private static function defaultNote(PartOrder $order, string $to): string {
        return match ($to) {
            'confirmed' => 'Store confirmed your order.',
            'packed' => 'Parts packed and checked.',
            'ready_for_pickup' => 'Ready for pickup at ' . ($order->store?->name ?? 'the store') . '.',
            'out_for_delivery' => 'Out for delivery to your address.',
            'delivered' => $order->fulfillment === 'delivery' ? 'Delivered. Thank you!' : 'Picked up from store. Thank you!',
            'cancelled' => 'Order cancelled — stock released' . ($order->payment_status === 'refunded' ? ', payment refunded.' : '.'),
            default => ucwords(str_replace('_', ' ', $to)),
        };
    }

    public function event(PartOrder $order, string $status, ?string $note = null, ?int $actorId = null): PartOrderEvent {
        return PartOrderEvent::create([
            'part_order_id' => $order->id, 'status' => $status, 'note' => $note, 'created_by' => $actorId,
        ]);
    }

    /** In-app + email (+ web push to staff on new order). Never blocks the order. */
    public function notify(PartOrder $order, string $event): void {
        $order->loadMissing(['store', 'customer', 'items']);
        try { $order->customer?->notify(new PartOrderNotification($order, $event)); } catch (\Throwable) {}
        if ($event !== 'new_order' && $event !== 'cancelled') return;
        $store = $order->store;
        $staff = User::where(fn($q) => $q->where('role', 'superadmin')
            ->orWhere(fn($w) => $w->where('role', 'vendor')->where('vendor_id', $store?->vendor_id))
            ->orWhere(fn($w) => $w->where('role', 'store_manager')->where('store_id', $order->store_id)))->get();
        foreach ($staff->unique('id') as $u) {
            if ($u->id === $order->customer_id) continue;
            try { $u->notify(new PartOrderNotification($order, $event)); } catch (\Throwable) {}
        }
    }

    /** Tell store staff when an order pushes a part to/below its threshold. */
    private function lowStockAlerts(PartOrder $order): void {
        $low = SparePart::whereIn('id', $order->items->pluck('spare_part_id')->filter())
            ->where('is_active', true)->lowStock()->get();
        if ($low->isEmpty()) return;
        $store = $order->store;
        $staff = User::where(fn($q) => $q->where('role', 'superadmin')
            ->orWhere(fn($w) => $w->where('role', 'vendor')->where('vendor_id', $store?->vendor_id))
            ->orWhere(fn($w) => $w->where('role', 'store_manager')->where('store_id', $order->store_id)))->get();
        foreach ($staff->unique('id') as $u) {
            try { $u->notify(new PartOrderNotification($order, 'low_stock', $low->pluck('name')->all())); } catch (\Throwable) {}
        }
    }

    /** Shop income (ex-GST items + delivery) for a store scope + range. */
    public static function income(?array $storeIds, $from = null, $to = null): array {
        $q = PartOrder::whereIn('status', PartOrder::EARNING_STATUSES)
            ->when($storeIds !== null, fn($w) => $w->whereIn('store_id', $storeIds))
            ->when($from, fn($w) => $w->whereBetween('created_at', [$from, $to]));
        return [
            'orders' => (clone $q)->count(),
            'income' => round((float) (clone $q)->sum('subtotal') + (float) (clone $q)->sum('delivery_charge'), 2),
            'gst_collected' => round((float) (clone $q)->sum('gst_total'), 2),
            'gmv' => round((float) (clone $q)->sum('total'), 2),
        ];
    }
}
