<?php
namespace Tests\Feature;

use App\Models\PartOrder;
use App\Models\PartStockMovement;
use App\Models\SparePart;
use App\Models\Store;
use App\Models\User;
use App\Services\EarningsService;
use App\Services\PartsShopService;
use App\Services\ReportsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RideFlowPhase11Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email', 'superadmin@rideflow.test')->first(); }
    private function vendorA(): User { return User::where('email', 'vendor@deccanrides.test')->first(); } // Pune
    private function vendorB(): User { return User::where('email', 'vendor@southwheel.test')->first(); } // Bengaluru + Hyderabad
    private function customer(): User { return User::where('email', 'customer@rideflow.test')->first(); }
    private function customer2(): User { return User::where('email', 'priya@rideflow.test')->first(); }
    private function pune(): Store { return Store::where('city', 'Pune')->first(); }
    private function blr(): Store { return Store::where('city', 'Bengaluru')->first(); }
    private function part(Store $store, string $sku): SparePart {
        return SparePart::where('store_id', $store->id)->where('sku', $sku)->firstOrFail();
    }
    private function checkout(User $user, array $items, array $extra = []) {
        return $this->actingAs($user)->post('/parts/checkout', array_merge([
            'items' => $items, 'fulfillment' => 'pickup', 'payment_method' => 'pay_at_store',
        ], $extra));
    }

    public function test_seeded_shop_orders_reconcile_and_seeder_idempotent(): void {
        $this->assertSame(6, PartOrder::count());
        foreach (PartOrder::with('items')->get() as $o) {
            $this->assertEqualsWithDelta((float) $o->items->sum(fn($i) => (float) $i->line_subtotal), (float) $o->subtotal, 0.01, $o->order_code);
            $this->assertEqualsWithDelta((float) $o->items->sum(fn($i) => (float) $i->line_gst), (float) $o->gst_total, 0.01, $o->order_code);
            $this->assertEqualsWithDelta((float) $o->subtotal + (float) $o->gst_total + (float) $o->delivery_charge, (float) $o->total, 0.01, $o->order_code);
            $this->assertSame(PartsShopService::deliveryCharge($o->fulfillment, (float) $o->subtotal + (float) $o->gst_total), (float) $o->delivery_charge, $o->order_code);
        }
        // Ledger still balances for every part after shop sales/returns.
        foreach (SparePart::all() as $part) {
            $this->assertSame($part->stock_qty,
                (int) PartStockMovement::where('spare_part_id', $part->id)->sum('qty_change'),
                "ledger balance for {$part->sku}@{$part->store_id}");
            $this->assertNotEmpty($part->image_url, "seed image for {$part->sku}");
        }
        $before = [PartOrder::count(), SparePart::sum('stock_qty'), PartStockMovement::count(),
            PartOrder::sum('total')];
        $this->seed();
        $this->assertSame($before, [PartOrder::count(), SparePart::sum('stock_qty'),
            PartStockMovement::count(), PartOrder::sum('total')]);
        // Demo orders newest first for the customer.
        $codes = PartOrder::where('customer_id', $this->customer()->id)->newestFirst()->pluck('order_code')->all();
        $this->assertSame(['RFPO90001', 'RFPO90003', 'RFPO90005'], $codes);
    }

    public function test_shop_browse_filters_search_sort_and_detail(): void {
        $this->get('/parts')->assertOk()->assertInertia(fn(Assert $p) => $p
            ->component('public/parts-shop')->has('parts.data')->has('brands')->has('cities'));
        // Only live in-stock parts: hide one + zero another, they disappear.
        $air = $this->part($this->pune(), 'AIR-FLT-002');
        $air->update(['is_active' => false]);
        $this->get('/parts?q=Air+Filter')->assertInertia(fn(Assert $p) => $p
            ->where('parts.total', fn($t) => $t >= 0)
            ->where('parts.data', fn($rows) => collect($rows)->every(fn($r) => $r['id'] !== $air->id)));
        $this->get("/parts/{$air->id}")->assertNotFound();
        // Filters: category + city + brand + vehicle + price, price sort.
        $this->get('/parts?category=brakes&city=Pune')->assertInertia(fn(Assert $p) => $p
            ->where('parts.data', fn($rows) => collect($rows)->every(
                fn($r) => $r['category'] === 'brakes' && $r['store']['city'] === 'Pune')));
        $this->get('/parts?brand=Bosch&vehicle=Activa')->assertInertia(fn(Assert $p) => $p
            ->where('parts.data', fn($rows) => collect($rows)->every(
                fn($r) => $r['brand'] === 'Bosch' && str_contains($r['compatible_vehicles'] ?? '', 'Activa'))));
        $this->get('/parts?sort=price_low')->assertInertia(fn(Assert $p) => $p
            ->where('parts.data', function ($rows) {
                $prices = collect($rows)->pluck('selling_price')->all();
                $sorted = $prices; sort($sorted);
                return $prices === $sorted;
            }));
        $oil = $this->part($this->pune(), 'OIL-10W30-1L');
        $this->get("/parts/{$oil->id}")->assertOk()->assertInertia(fn(Assert $p) => $p
            ->component('public/part-detail')->where('part.sku', 'OIL-10W30-1L')->has('related'));
        $this->get('/parts/cart')->assertOk();
        $this->get('/parts/checkout')->assertOk(); // guest sees login-at-checkout
    }

    public function test_guest_cart_validate_and_login_at_checkout(): void {
        $oil = $this->part($this->pune(), 'OIL-10W30-1L');
        $this->postJson('/parts/cart/validate', ['items' => [['spare_part_id' => $oil->id, 'qty' => 2]]])
            ->assertOk()->assertJsonPath('lines.0.available', true)
            ->assertJsonPath('lines.0.enough_stock', true)
            ->assertJsonPath('lines.0.part.sku', 'OIL-10W30-1L');
        // Guest cannot place the order; login page keeps the intended checkout.
        $this->post('/parts/checkout', ['items' => [['spare_part_id' => $oil->id, 'qty' => 1]],
            'fulfillment' => 'pickup', 'payment_method' => 'test'])->assertRedirect('/login');
        $this->post('/login?intended=%2Fparts%2Fcheckout',
            ['email' => 'customer@rideflow.test', 'password' => 'password'])
            ->assertRedirect('/parts/checkout');
        $this->get('/parts/checkout')->assertInertia(fn(Assert $p) => $p->has('customer.name'));
    }

    public function test_checkout_math_gst_delivery_free_threshold_and_stock_reserved(): void {
        $pune = $this->pune();
        $spark = $this->part($pune, 'SPK-PLG-003'); // 199 + 18% GST
        $before = $spark->stock_qty;
        // 2 x 199 = 398 ex-GST, GST 71.64, items 469.64 < 999 -> delivery 79.
        $this->checkout($this->customer(), [['spare_part_id' => $spark->id, 'qty' => 2]], [
            'fulfillment' => 'delivery', 'payment_method' => 'test',
            'delivery_address' => 'Flat 4B, Baner Road', 'delivery_city' => 'Pune', 'delivery_pincode' => '411045',
        ])->assertRedirect();
        $order = PartOrder::latest('id')->first();
        $this->assertSame('placed', $order->status);
        $this->assertEquals(398.00, (float) $order->subtotal);
        $this->assertEquals(71.64, (float) $order->gst_total);
        $this->assertEquals(79.00, (float) $order->delivery_charge);
        $this->assertEquals(548.64, (float) $order->total);
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame($before - 2, $spark->fresh()->stock_qty);
        $this->assertDatabaseHas('part_stock_movements', ['spare_part_id' => $spark->id,
            'type' => 'shop_sale', 'reference' => $order->order_code, 'qty_change' => -2]);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $this->vendorA()->id]);
        // Battery 1499 + 28% = 1918.72 >= 999 -> free delivery.
        $battery = $this->part($pune, 'BAT-12V-5AH');
        $this->checkout($this->customer(), [['spare_part_id' => $battery->id, 'qty' => 1]], [
            'fulfillment' => 'delivery', 'delivery_address' => 'Baner', 'delivery_city' => 'Pune',
            'delivery_pincode' => '411045',
        ])->assertRedirect();
        $big = PartOrder::latest('id')->first();
        $this->assertEquals(0.0, (float) $big->delivery_charge);
        $this->assertEquals(1918.72, (float) $big->total);
        // Pickup is always free; pay-at-store stays pending.
        $this->checkout($this->customer(), [['spare_part_id' => $spark->id, 'qty' => 1]])->assertRedirect();
        $pickup = PartOrder::latest('id')->first();
        $this->assertEquals(0.0, (float) $pickup->delivery_charge);
        $this->assertSame('pending', $pickup->payment_status);
        // Mixed-store cart and unconfigured Razorpay are refused.
        $blrPart = $this->part($this->blr(), 'OIL-FLT-008');
        $this->checkout($this->customer(), [
            ['spare_part_id' => $spark->id, 'qty' => 1], ['spare_part_id' => $blrPart->id, 'qty' => 1],
        ])->assertSessionHasErrors('items');
        $this->checkout($this->customer(), [['spare_part_id' => $spark->id, 'qty' => 1]],
            ['payment_method' => 'razorpay'])->assertSessionHasErrors('payment_method');
    }

    public function test_oversell_prevention_last_unit(): void {
        $part = $this->part($this->pune(), 'TYR-90-12');
        $part->update(['stock_qty' => 1]);
        // First customer reserves the last tyre.
        $this->checkout($this->customer(), [['spare_part_id' => $part->id, 'qty' => 1]])->assertRedirect();
        $this->assertSame(0, $part->fresh()->stock_qty);
        // Second customer (stale cart) is refused; stock never goes negative.
        $this->checkout($this->customer2(), [['spare_part_id' => $part->id, 'qty' => 1]])
            ->assertSessionHasErrors('qty');
        $this->assertSame(0, $part->fresh()->stock_qty);
        // Asking for more than stock in one order also rolls back fully.
        $oil = $this->part($this->pune(), 'OIL-10W30-1L');
        $ordersBefore = PartOrder::count();
        $this->checkout($this->customer(), [['spare_part_id' => $oil->id, 'qty' => $oil->stock_qty + 5]])
            ->assertSessionHasErrors('qty');
        $this->assertSame($ordersBefore, PartOrder::count());
    }

    public function test_order_lifecycle_cancel_restock_and_customer_own_orders(): void {
        $pune = $this->pune();
        $oil = $this->part($pune, 'OIL-10W30-1L');
        $before = $oil->stock_qty;
        $this->checkout($this->customer(), [['spare_part_id' => $oil->id, 'qty' => 2]],
            ['payment_method' => 'test'])->assertRedirect();
        $order = PartOrder::latest('id')->first();
        // Other customer cannot see/cancel it.
        $this->actingAs($this->customer2())->get("/my/part-orders/{$order->id}")->assertNotFound();
        $this->actingAs($this->customer2())->post("/my/part-orders/{$order->id}/cancel")->assertNotFound();
        $this->actingAs($this->customer())->get('/my/part-orders')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('customer/part-orders')
                ->where('orders.data.0.order_code', $order->order_code)); // newest first
        // Cancel before packed: restock + refund.
        $this->actingAs($this->customer())->post("/my/part-orders/{$order->id}/cancel",
            ['reason' => 'Changed my mind'])->assertRedirect();
        $order->refresh();
        $this->assertSame('cancelled', $order->status);
        $this->assertSame('refunded', $order->payment_status);
        $this->assertSame($before, $oil->fresh()->stock_qty);
        $this->assertDatabaseHas('part_stock_movements', ['reference' => $order->order_code, 'type' => 'shop_return']);

        // Full pickup lifecycle via backend; cancel after packed is refused.
        $this->checkout($this->customer(), [['spare_part_id' => $oil->id, 'qty' => 1]])->assertRedirect();
        $o2 = PartOrder::latest('id')->first();
        $vendor = $this->vendorA();
        foreach (['confirmed', 'packed'] as $step) {
            $this->actingAs($vendor)->post("/panel/part-orders/{$o2->id}/transition", ['status' => $step])->assertRedirect();
        }
        $this->actingAs($this->customer())->post("/my/part-orders/{$o2->id}/cancel")
            ->assertSessionHasErrors('status');
        // Wrong hand-off for pickup (out_for_delivery) is refused.
        $this->actingAs($vendor)->post("/panel/part-orders/{$o2->id}/transition",
            ['status' => 'out_for_delivery'])->assertSessionHasErrors('status');
        $this->actingAs($vendor)->post("/panel/part-orders/{$o2->id}/transition", ['status' => 'ready_for_pickup'])->assertRedirect();
        $this->actingAs($vendor)->post("/panel/part-orders/{$o2->id}/transition", ['status' => 'delivered'])->assertRedirect();
        $o2->refresh();
        $this->assertSame('delivered', $o2->status);
        $this->assertSame('paid', $o2->payment_status); // pay-at-store collected
        $this->assertNotNull($o2->delivered_at);
        $this->assertSame(['placed','confirmed','packed','ready_for_pickup','delivered'],
            $o2->events()->pluck('status')->all());
        // Reorder returns live lines; invoice is printable by owner only.
        $this->actingAs($this->customer())->postJson("/my/part-orders/{$o2->id}/reorder")
            ->assertOk()->assertJsonPath('lines.0.part.sku', 'OIL-10W30-1L');
        $this->actingAs($this->customer())->get("/part-orders/{$o2->id}/invoice")->assertOk();
        $this->actingAs($this->customer2())->get("/part-orders/{$o2->id}/invoice")->assertNotFound();
    }

    public function test_backend_tenant_isolation_and_superadmin_parity(): void {
        $puneOrder = PartOrder::where('order_code', 'RFPO90001')->first(); // Pune / vendorA
        $blrOrder = PartOrder::where('order_code', 'RFPO90002')->first();  // Bengaluru / vendorB
        $this->actingAs($this->vendorB())->get("/panel/part-orders/{$puneOrder->id}")->assertNotFound();
        $this->actingAs($this->vendorB())->post("/panel/part-orders/{$puneOrder->id}/transition",
            ['status' => 'confirmed'])->assertNotFound();
        $this->actingAs($this->vendorA())->get('/panel/part-orders')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('panel/parts/orders')
                ->where('orders.data', fn($rows) => collect($rows)->every(
                    fn($r) => $r['store_id'] === $this->pune()->id)));
        $this->actingAs($this->vendorB())->get("/panel/part-orders/{$blrOrder->id}")->assertOk();
        // Superadmin sees and acts across stores.
        $this->actingAs($this->admin())->get('/admin/part-orders')->assertOk();
        $this->actingAs($this->admin())->post("/admin/part-orders/{$puneOrder->id}/transition",
            ['status' => 'confirmed'])->assertRedirect();
        $this->assertSame('confirmed', $puneOrder->fresh()->status);
        // Dashboard poll carries new part orders, tenant-scoped.
        $since = now()->subHours(2)->toIso8601String();
        $this->actingAs($this->vendorA())->getJson('/panel/new-bookings?since=' . urlencode($since))
            ->assertOk()->assertJsonPath('part_orders.0.order_code', 'RFPO90001');
        $this->actingAs($this->vendorB())->getJson('/panel/new-bookings?since=' . urlencode($since))
            ->assertOk()->assertJsonPath('part_orders', []);
    }

    public function test_earnings_and_reports_include_parts_shop(): void {
        $deccan = \App\Models\Vendor::where('slug', 'deccan-rides')->first();
        $s = app(EarningsService::class)->summary($deccan->id);
        // Pune earning orders: RFPO90003 packed (449) + RFPO90005 delivered (1499).
        $this->assertEquals(1948.00, $s['parts_shop_income']);
        $this->assertSame(2, $s['parts_shop_orders']);
        $this->assertEquals(round($s['rental_income'] + $s['driver_income'] + $s['delivery_income']
            + $s['extra_hours_income'] + $s['extra_km_income'] + $s['damage_deductions']
            - $s['early_return_refunds'] + $s['parts_shop_income'], 2), $s['gross']);
        $hub = app(ReportsService::class)->hub(null, now()->subDays(29)->startOfDay(), now()->endOfDay());
        $this->assertGreaterThan(0, $hub['totals']['parts_shop_income']);
        $this->assertEqualsWithDelta($hub['totals']['revenue'] + $hub['totals']['parts_shop_income'],
            $hub['totals']['total_revenue'], 0.01);
        $this->assertNotEmpty($hub['top_parts']);
        $this->assertNotEmpty($hub['parts_shop_by_status']);
        [$name, $csv] = app(ReportsService::class)->exportCsv('summary', null, now()->subDays(29)->startOfDay(), now()->endOfDay());
        $this->assertStringContainsString('Parts shop', $csv);
    }

    public function test_vendor_part_photo_upload_and_shop_visibility(): void {
        Storage::fake('public');
        $part = $this->part($this->pune(), 'AIR-FLT-002');
        $payload = ['store_id' => $this->pune()->id, 'name' => $part->name, 'sku' => $part->sku,
            'brand' => $part->brand, 'category' => $part->category,
            'compatible_vehicles' => $part->compatible_vehicles,
            'purchase_price' => $part->purchase_price, 'selling_price' => $part->selling_price,
            'gst_percent' => $part->gst_percent, 'low_stock_threshold' => $part->low_stock_threshold,
            'unit' => $part->unit, 'is_active' => true, 'description' => 'New photo desc',
            'image' => UploadedFile::fake()->image('filter.jpg', 400, 300)];
        $this->actingAs($this->vendorA())->post("/panel/spare-parts/{$part->id}", $payload)
            ->assertRedirect('/panel/spare-parts');
        $part->refresh();
        $this->assertStringStartsWith('parts/', $part->image_path);
        Storage::disk('public')->assertExists($part->image_path);
        $this->assertSame('/storage/' . $part->image_path, $part->image_url);
        $this->assertSame('New photo desc', $part->description);
        // Cross-tenant vendor cannot edit it.
        $this->actingAs($this->vendorB())->post("/panel/spare-parts/{$part->id}", $payload)->assertNotFound();
    }

    public function test_header_pages_render_for_guest_and_customer(): void {
        foreach (['/', '/parts', '/parts/cart', '/parts/checkout', '/buy', '/book-service'] as $url) {
            $this->get($url)->assertOk();
        }
        $this->actingAs($this->customer())->get('/my/part-orders')->assertOk();
        $this->actingAs($this->admin())->get('/admin/part-orders')->assertOk();
        $this->actingAs($this->vendorA())->get('/panel/part-orders')->assertOk();
    }
}
