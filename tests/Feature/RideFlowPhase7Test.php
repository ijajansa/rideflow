<?php
namespace Tests\Feature;

use App\Models\Bike;
use App\Models\PartSale;
use App\Models\PartStockMovement;
use App\Models\ServiceJob;
use App\Models\ServicePackage;
use App\Models\SparePart;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RideFlowPhase7Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email', 'superadmin@rideflow.test')->first(); }
    private function vendorA(): User { return User::where('email', 'vendor@deccanrides.test')->first(); } // Pune
    private function vendorB(): User { return User::where('email', 'vendor@southwheel.test')->first(); } // Bengaluru + Hyderabad
    private function customer(): User { return User::where('email', 'customer@rideflow.test')->first(); }
    private function pune(): Store { return Store::where('city', 'Pune')->first(); }
    private function blr(): Store { return Store::where('city', 'Bengaluru')->first(); }
    private function part(Store $store, string $sku): SparePart {
        return SparePart::where('store_id', $store->id)->where('sku', $sku)->firstOrFail();
    }
    private function job(string $code): ServiceJob { return ServiceJob::where('job_code', $code)->firstOrFail(); }

    public function test_seeded_workshop_data_reconciles(): void {
        $this->assertSame(25, SparePart::count());
        $this->assertSame(10, ServiceJob::count());
        $this->assertSame(3, PartSale::count());
        $this->assertSame(6, ServicePackage::count());
        $this->assertSame(3, User::where('role', 'mechanic')->count());
        // Every job bill = labour + parts + GST, from its lines.
        foreach (ServiceJob::with('items')->get() as $job) {
            $this->assertEqualsWithDelta((float) $job->items->sum(fn($i) => (float) $i->line_total),
                (float) $job->grand_total, 0.01, $job->job_code);
            $this->assertEqualsWithDelta((float) $job->labour_total + (float) $job->parts_total + (float) $job->gst_total,
                (float) $job->grand_total, 0.01, $job->job_code);
        }
        foreach (PartSale::with('items')->get() as $sale) {
            $this->assertEqualsWithDelta((float) $sale->items->sum(fn($i) => (float) $i->line_total),
                (float) $sale->total, 0.01, $sale->sale_code);
        }
        // Stock = opening purchase + all ledger movements, for every part.
        foreach (SparePart::all() as $part) {
            $this->assertSame($part->stock_qty,
                (int) PartStockMovement::where('spare_part_id', $part->id)->sum('qty_change'),
                "ledger balance for {$part->sku}@{$part->store_id}");
        }
        // Rental bike with an open job is in maintenance.
        $this->assertSame('maintenance', Bike::where('registration_number', 'MH12RF1007')->value('status'));
    }

    public function test_seeder_is_idempotent_for_workshop(): void {
        $before = [SparePart::count(), ServiceJob::count(), PartSale::count(),
            SparePart::sum('stock_qty'), PartStockMovement::count()];
        $this->seed();
        $after = [SparePart::count(), ServiceJob::count(), PartSale::count(),
            SparePart::sum('stock_qty'), PartStockMovement::count()];
        $this->assertSame($before, $after);
    }

    public function test_part_crud_sku_unique_per_store_and_stock_in_adjust_ledger(): void {
        $pune = $this->pune(); $blr = $this->blr();
        $payload = ['store_id' => $pune->id, 'name' => 'Test Widget', 'sku' => 'TST-001', 'brand' => 'Acme',
            'category' => 'other', 'compatible_vehicles' => 'Activa', 'purchase_price' => 100,
            'selling_price' => 199, 'gst_percent' => 18, 'opening_stock' => 10,
            'low_stock_threshold' => 3, 'unit' => 'pc', 'is_active' => true];
        $this->actingAs($this->vendorA())->post('/panel/spare-parts', $payload)->assertRedirect('/panel/spare-parts');
        $part = $this->part($pune, 'TST-001');
        $this->assertSame(10, $part->stock_qty);
        // Same SKU in the same store is refused; in another store it is fine.
        $this->actingAs($this->vendorA())->post('/panel/spare-parts', $payload)->assertSessionHasErrors('sku');
        $this->actingAs($this->vendorB())->post('/panel/spare-parts', [...$payload, 'store_id' => $blr->id])
            ->assertRedirect('/panel/spare-parts');
        // Stock-in purchase with supplier/invoice, then a reasoned adjustment.
        $this->actingAs($this->vendorA())->post("/panel/spare-parts/{$part->id}/stock-in",
            ['qty' => 5, 'unit_cost' => 95, 'supplier' => 'Acme Distributors', 'invoice_no' => 'INV-77'])
            ->assertRedirect();
        $this->assertSame(15, $part->fresh()->stock_qty);
        $this->assertEquals(95, (float) $part->fresh()->purchase_price);
        $this->actingAs($this->vendorA())->post("/panel/spare-parts/{$part->id}/adjust",
            ['qty_change' => -2, 'reason' => 'Damaged in storage'])->assertRedirect();
        $this->assertSame(13, $part->fresh()->stock_qty);
        // Adjustment below zero is refused and stock is untouched.
        $this->actingAs($this->vendorA())->post("/panel/spare-parts/{$part->id}/adjust",
            ['qty_change' => -99, 'reason' => 'Too much'])->assertSessionHasErrors('qty');
        $this->assertSame(13, $part->fresh()->stock_qty);
        // Ledger shows opening + purchase + adjustment, newest first.
        $this->actingAs($this->vendorA())->get("/panel/spare-parts?ledger={$part->id}")
            ->assertInertia(fn(Assert $p) => $p->component('panel/parts/index')
                ->where('movements.total', 3)
                ->where('movements.data.0.type', 'adjustment')
                ->where('movements.data.0.qty_after', 13)
                ->where('movements.data.1.invoice_no', 'INV-77'));
    }

    public function test_counter_sale_deducts_stock_gst_math_and_negative_guard(): void {
        $pune = $this->pune();
        $oil = $this->part($pune, 'OIL-10W30-1L');   // ₹449 + 18%
        $pads = $this->part($pune, 'BRK-PAD-001');   // ₹499 + 18%
        [$oilBefore, $padsBefore] = [$oil->stock_qty, $pads->stock_qty];
        $this->actingAs($this->vendorA())->post('/panel/part-sales', [
            'store_id' => $pune->id, 'customer_name' => 'Counter Buyer', 'customer_phone' => '+91 90000 11111',
            'payment_method' => 'upi',
            'items' => [['spare_part_id' => $oil->id, 'qty' => 2], ['spare_part_id' => $pads->id, 'qty' => 1]],
        ])->assertRedirect();
        $sale = PartSale::latest('id')->first();
        // subtotal 2*449 + 499 = 1397; GST 18% = 251.46; total 1648.46
        $this->assertEquals(1397.00, (float) $sale->subtotal);
        $this->assertEquals(251.46, (float) $sale->gst_total);
        $this->assertEquals(1648.46, (float) $sale->total);
        $this->assertSame($oilBefore - 2, $oil->fresh()->stock_qty);
        $this->assertSame($padsBefore - 1, $pads->fresh()->stock_qty);
        $this->assertTrue(PartStockMovement::where('reference', $sale->sale_code)->where('type', 'sale')->exists());
        // Invoice renders with the sale.
        $this->actingAs($this->vendorA())->get("/panel/part-sales/{$sale->id}/invoice")
            ->assertInertia(fn(Assert $p) => $p->component('servicing/invoice')->where('sale.sale_code', $sale->sale_code));
        // Overselling is refused atomically — no sale, no stock change.
        $countBefore = PartSale::count();
        $this->actingAs($this->vendorA())->post('/panel/part-sales', [
            'store_id' => $pune->id, 'customer_name' => 'Greedy', 'payment_method' => 'cash',
            'items' => [['spare_part_id' => $pads->id, 'qty' => $padsBefore + 50]],
        ])->assertSessionHasErrors('qty');
        $this->assertSame($countBefore, PartSale::count());
        $this->assertSame($padsBefore - 1, $pads->fresh()->stock_qty);
    }

    public function test_low_stock_list(): void {
        $this->actingAs($this->admin())->get('/admin/spare-parts?low_stock=1')
            ->assertInertia(function (Assert $p) {
                $rows = $p->toArray()['props']['parts']['data'];
                $this->assertNotEmpty($rows);
                foreach ($rows as $row) $this->assertTrue($row['is_low_stock'], $row['sku']);
                $skus = collect($rows)->pluck('sku')->all();
                $this->assertContains('CHN-SPR-400', $skus); // Pune chain spray 3/5
            });
        // Vendor sees only own low-stock parts.
        $this->actingAs($this->vendorB())->get('/panel/spare-parts?low_stock=1')
            ->assertInertia(function (Assert $p) {
                foreach ($p->toArray()['props']['parts']['data'] as $row) {
                    $this->assertContains($row['store']['city'], ['Bengaluru', 'Hyderabad']);
                }
            });
    }

    public function test_customer_books_service_and_sees_only_own_jobs_descending(): void {
        $pune = $this->pune();
        $package = ServicePackage::where('name', 'General Service — Bike')->first();
        $this->get('/book-service')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('customer/book-service'));
        $this->actingAs($this->customer())->post('/book-service', [
            'store_id' => $pune->id, 'vehicle_type' => 'car', 'vehicle_registration' => 'mh12 zz 9999',
            'vehicle_model' => 'Maruti Swift', 'package_id' => null,
            'issue_description' => 'AC not cooling', 'scheduled_at' => now()->addDays(2)->setTime(10, 0)->format('Y-m-d H:i'),
            'pickup_drop' => 'pickup', 'pickup_address' => 'Baner, Pune',
        ])->assertRedirect();
        $job = ServiceJob::latest('id')->first();
        $this->assertSame('MH12ZZ9999', $job->vehicle_registration);
        $this->assertSame('booked', $job->status);
        $this->assertSame('online', $job->source);
        // Package booking adds the package labour line.
        $this->actingAs($this->customer())->post('/book-service', [
            'store_id' => $pune->id, 'vehicle_type' => 'bike', 'vehicle_registration' => 'MH12AB1234',
            'vehicle_model' => 'Honda Activa 6G', 'package_id' => $package->id,
            'scheduled_at' => now()->addDays(3)->setTime(10, 0)->format('Y-m-d H:i'), 'pickup_drop' => 'none',
        ])->assertRedirect();
        $pkgJob = ServiceJob::latest('id')->first();
        $this->assertEquals(999.00, (float) $pkgJob->labour_total);
        $this->assertEquals(1178.82, (float) $pkgJob->grand_total); // 999 + 18% GST
        // My services: newest first, only own jobs.
        $this->actingAs($this->customer())->get('/my/services')
            ->assertInertia(function (Assert $p) use ($pkgJob) {
                $rows = $p->toArray()['props']['jobs']['data'];
                $this->assertSame($pkgJob->job_code, $rows[0]['job_code']);
                $times = collect($rows)->pluck('created_at')->all();
                $sorted = $times; rsort($sorted);
                $this->assertSame($sorted, $times);
            });
        // Another customer cannot open or approve this job.
        $priya = User::where('email', 'priya@rideflow.test')->first();
        $this->actingAs($priya)->get("/my/services/{$pkgJob->id}")->assertNotFound();
        $this->actingAs($priya)->post("/my/services/{$pkgJob->id}/approve-estimate")->assertNotFound();
        $this->actingAs($priya)->get("/my/services/{$pkgJob->id}/invoice")->assertNotFound();
    }

    public function test_job_lifecycle_and_estimate_approval_gate(): void {
        $job = $this->job('RFJOB90001'); // booked, customer, package line
        $vendor = $this->vendorA();
        // Cannot skip steps.
        $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => 'in_progress'])
            ->assertSessionHasErrors('status');
        $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => 'received'])->assertRedirect();
        $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => 'inspection'])->assertRedirect();
        // Work cannot start before approval: no direct path, and approved
        // status is only reachable through estimate approval.
        $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => 'approved'])
            ->assertSessionHasErrors('status');
        $this->assertSame('inspection', $job->fresh()->status);
        // Customer approves from the frontend.
        $this->actingAs($this->customer())->post("/my/services/{$job->id}/approve-estimate")->assertRedirect();
        $job->refresh();
        $this->assertSame('approved', $job->status);
        $this->assertSame('approved', $job->estimate_status);
        $this->assertSame('customer', $job->estimate_approved_by);
        foreach (['in_progress', 'quality_check', 'ready', 'delivered'] as $step) {
            $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => $step])->assertRedirect();
            $this->assertSame($step, $job->fresh()->status);
        }
        $this->assertNotNull($job->fresh()->delivered_at);
        // Terminal: no further moves.
        $this->actingAs($vendor)->post("/panel/job-cards/{$job->id}/transition", ['status' => 'in_progress'])
            ->assertSessionHasErrors('status');
    }

    public function test_part_use_deducts_stock_bill_snapshot_and_reapproval(): void {
        $job = $this->job('RFJOB90002'); // inspection, estimate pending, brake pads already reserved
        $pune = $this->pune();
        $oil = $this->part($pune, 'OIL-10W30-1L');
        $before = $oil->stock_qty;
        // Add a part at a custom bill rate — snapshot kept even if price changes later.
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/items", [
            'kind' => 'part', 'spare_part_id' => $oil->id, 'qty' => 1, 'unit_price' => 399,
        ])->assertRedirect();
        $this->assertSame($before - 1, $oil->fresh()->stock_qty);
        $line = $job->items()->where('spare_part_id', $oil->id)->first();
        $this->assertEquals(399.00, (float) $line->unit_price);
        $this->assertTrue((bool) $line->stock_deducted);
        // Bill math: labour 400 + parts 499+399=898, GST 18% of 1298 = 233.64, total 1531.64
        $job->refresh();
        $this->assertEquals(400.00, (float) $job->labour_total);
        $this->assertEquals(898.00, (float) $job->parts_total);
        $this->assertEquals(233.64, (float) $job->gst_total);
        $this->assertEquals(1531.64, (float) $job->grand_total);
        // Removing the line returns the part to stock.
        $this->actingAs($this->vendorA())->delete("/panel/job-cards/{$job->id}/items/{$line->id}")->assertRedirect();
        $this->assertSame($before, $oil->fresh()->stock_qty);
        // Negative guard on job part use.
        $spray = $this->part($pune, 'CHN-SPR-400');
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/items", [
            'kind' => 'part', 'spare_part_id' => $spray->id, 'qty' => $spray->stock_qty + 10,
        ])->assertSessionHasErrors('qty');
        // Counter approval, start work, then additional work forces re-approval.
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/approve-estimate")->assertRedirect();
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => 'in_progress'])->assertRedirect();
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/items", [
            'kind' => 'labour', 'description' => 'Extra: disc skimming', 'qty' => 1, 'unit_price' => 600,
        ])->assertRedirect();
        $job->refresh();
        $this->assertTrue((bool) $job->needs_reapproval);
        // Cannot move ahead until re-approved.
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => 'quality_check'])
            ->assertSessionHasErrors('status');
        $this->actingAs($this->customer())->post("/my/services/{$job->id}/approve-estimate")->assertRedirect();
        $this->assertFalse((bool) $job->fresh()->needs_reapproval);
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => 'quality_check'])
            ->assertRedirect();
    }

    public function test_estimate_rejection_and_revision(): void {
        $job = $this->job('RFJOB90002');
        $this->actingAs($this->customer())->post("/my/services/{$job->id}/reject-estimate")->assertRedirect();
        $this->assertSame('rejected', $job->fresh()->estimate_status);
        // Revising the estimate (adding a line) reopens it for approval.
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/items", [
            'kind' => 'labour', 'description' => 'Revised: pads only, no disc work', 'qty' => 1, 'unit_price' => -0,
        ]);
        $this->assertSame('pending', $job->fresh()->estimate_status);
    }

    public function test_cancel_returns_reserved_parts(): void {
        $job = $this->job('RFJOB90002'); // brake pads reserved (Pune stock 5)
        $pads = $this->part($this->pune(), 'BRK-PAD-001');
        $before = $pads->stock_qty;
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => 'cancelled'])
            ->assertRedirect();
        $this->assertSame($before + 1, $pads->fresh()->stock_qty);
        $this->assertFalse((bool) $job->items()->where('kind', 'part')->first()->stock_deducted);
    }

    public function test_rental_bike_send_to_service_and_back_to_available(): void {
        $bike = Bike::where('registration_number', 'MH12RF1001')->first(); // available, Pune
        $this->actingAs($this->vendorA())->post("/panel/bikes/{$bike->id}/send-to-service",
            ['issue_description' => 'Chain noise — check and lube'])->assertRedirect();
        $job = ServiceJob::where('bike_id', $bike->id)->firstOrFail();
        $this->assertSame('rental', $job->source);
        $this->assertSame('maintenance', $bike->fresh()->status);
        // Second send while open redirects to the same job, no duplicate.
        $this->actingAs($this->vendorA())->post("/panel/bikes/{$bike->id}/send-to-service", [])
            ->assertRedirect("/panel/job-cards/{$job->id}");
        $this->assertSame(1, ServiceJob::where('bike_id', $bike->id)->count());
        // Walk it through; delivery returns the bike to available.
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/items",
            ['kind' => 'labour', 'description' => 'Chain service labour', 'qty' => 1, 'unit_price' => 350])->assertRedirect();
        foreach (['inspection'] as $step) {
            $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => $step])->assertRedirect();
        }
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/approve-estimate")->assertRedirect();
        foreach (['in_progress', 'quality_check', 'ready'] as $step) {
            $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => $step])->assertRedirect();
            $this->assertSame('maintenance', $bike->fresh()->status);
        }
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$job->id}/transition", ['status' => 'delivered'])->assertRedirect();
        $this->assertSame('available', $bike->fresh()->status);
        // Service cost shows on the bike page.
        $this->actingAs($this->vendorA())->get("/panel/bikes/{$bike->id}")
            ->assertInertia(fn(Assert $p) => $p->where('serviceCostTotal', 413)); // 350 + 18% GST
    }

    public function test_tenant_isolation_parts_jobs_sales_packages(): void {
        $blrJob = $this->job('RFJOB90006');           // Bengaluru (vendor B)
        $blrPart = $this->part($this->blr(), 'BRK-PAD-001');
        $blrSale = PartSale::where('sale_code', 'RFPS90002')->first();
        $vendorA = $this->vendorA();
        $this->actingAs($vendorA)->get("/panel/job-cards/{$blrJob->id}")->assertNotFound();
        $this->actingAs($vendorA)->post("/panel/job-cards/{$blrJob->id}/transition", ['status' => 'inspection'])->assertNotFound();
        $this->actingAs($vendorA)->post("/panel/spare-parts/{$blrPart->id}/stock-in",
            ['qty' => 1, 'unit_cost' => 10])->assertNotFound();
        $this->actingAs($vendorA)->get("/panel/part-sales/{$blrSale->id}/invoice")->assertNotFound();
        // Lists are scoped too.
        $this->actingAs($vendorA)->get('/panel/job-cards')
            ->assertInertia(function (Assert $p) {
                foreach ($p->toArray()['props']['jobs']['data'] as $row) {
                    $this->assertSame('Pune', $row['store']['city']);
                }
            });
        // Vendor cannot create a platform package or edit one; superadmin can do both.
        $platform = ServicePackage::whereNull('store_id')->first();
        $this->actingAs($vendorA)->put("/panel/servicing/packages/{$platform->id}", [
            'name' => 'Hacked', 'price' => 1, 'duration_minutes' => 30, 'vehicle_type' => 'bike',
        ])->assertNotFound();
        $this->actingAs($this->admin())->get('/admin/job-cards')->assertOk();
        $this->actingAs($this->admin())->get("/admin/job-cards/{$blrJob->id}")->assertOk();
        $this->actingAs($this->admin())->get('/admin/spare-parts')->assertOk();
        $this->actingAs($this->admin())->get('/admin/servicing')->assertOk();
        // Walk-in job in another vendor's store is refused by validation.
        $this->actingAs($vendorA)->post('/panel/job-cards', [
            'store_id' => $this->blr()->id, 'customer_name' => 'X', 'vehicle_type' => 'bike',
            'vehicle_registration' => 'KA05XX0001',
        ])->assertSessionHasErrors('store_id');
    }

    public function test_walk_in_job_payment_and_next_service_due_list(): void {
        $pune = $this->pune();
        $mechanic = User::where('email', 'mechanic@pune.rideflow.test')->first();
        $this->actingAs($this->vendorA())->post('/panel/job-cards', [
            'store_id' => $pune->id, 'customer_name' => 'Walk In', 'customer_phone' => '+91 98220 00000',
            'vehicle_type' => 'bike', 'vehicle_registration' => 'MH12WK0001', 'vehicle_model' => 'TVS Jupiter',
            'issue_description' => 'Self start not working', 'mechanic_id' => $mechanic->id, 'status' => 'received',
        ])->assertRedirect();
        $job = ServiceJob::latest('id')->first();
        $this->assertSame('walk_in', $job->source);
        $this->assertSame('received', $job->status);
        $this->assertSame('Sandeep Mechanic', $job->mechanic_name ?? $mechanic->name);
        // Payment + reminder on a delivered job, then it appears in the due list.
        $delivered = $this->job('RFJOB90003'); // ready, unpaid
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$delivered->id}/transition", ['status' => 'delivered'])->assertRedirect();
        $this->actingAs($this->vendorA())->post("/panel/job-cards/{$delivered->id}/payment", [
            'amount_paid' => $delivered->fresh()->grand_total, 'payment_method' => 'upi',
            'next_service_km' => 26000, 'next_service_date' => now()->addDays(10)->toDateString(),
        ])->assertRedirect();
        $delivered->refresh();
        $this->assertSame('paid', $delivered->payment_status);
        $this->assertSame(0.0, $delivered->balance_due);
        $this->actingAs($this->vendorA())->get('/panel/servicing')
            ->assertInertia(function (Assert $p) use ($delivered) {
                $codes = collect($p->toArray()['props']['dueList'])->pluck('job_code')->all();
                $this->assertContains($delivered->job_code, $codes);
                $this->assertContains('RFJOB90004', $codes); // seeded reminder due in 24 days
            });
        // Dashboards carry workshop widgets.
        $this->actingAs($this->vendorA())->get('/panel')
            ->assertInertia(fn(Assert $p) => $p->has('workshop.today_jobs')->has('workshop.low_stock_parts')
                ->has('workshop.service_revenue_month'));
        $this->actingAs($this->admin())->get('/admin')
            ->assertInertia(fn(Assert $p) => $p->where('workshop.ready_for_delivery', 0)
                ->where('workshop.low_stock_parts', 4));
    }
}
