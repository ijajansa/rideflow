<?php
namespace Tests\Feature;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\DeliveryTask;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorPayout;
use App\Services\EarningsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RideFlowPhase4Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email','superadmin@rideflow.test')->first(); }
    private function vendorA(): User { return User::where('email','vendor@deccanrides.test')->first(); }
    private function vendorB(): User { return User::where('email','vendor@southwheel.test')->first(); }
    private function staff(): User { return User::where('email','delivery@pune.rideflow.test')->first(); }

    public function test_superadmin_can_do_everything_vendor_can_across_all_stores(): void {
        $admin = $this->admin();
        $storeB = Store::where('city','Bengaluru')->first();
        $cat = \App\Models\BikeCategory::first();
        // Bike CRUD in another vendor's store
        $this->actingAs($admin)->post('/admin/bikes', ['store_id'=>$storeB->id,'category_id'=>$cat->id,
            'name'=>'Admin Added Bike','registration_number'=>'KA05ADMIN1','fuel'=>'petrol','transmission'=>'manual',
            'odometer'=>10,'status'=>'available'])->assertRedirect('/admin/bikes');
        $bike = Bike::where('registration_number','KA05ADMIN1')->firstOrFail();
        $this->actingAs($admin)->get('/admin/bikes/'.$bike->id)->assertOk();
        $this->actingAs($admin)->get('/admin/bikes/'.$bike->id.'/edit')->assertOk();
        $this->actingAs($admin)->put('/admin/bikes/'.$bike->id, ['store_id'=>$storeB->id,'category_id'=>$cat->id,
            'name'=>'Admin Edited Bike','registration_number'=>'KA05ADMIN1','fuel'=>'petrol','transmission'=>'manual',
            'odometer'=>20,'status'=>'maintenance'])->assertRedirect('/admin/bikes');
        $this->assertSame('maintenance', $bike->fresh()->status);
        // Store edit (vendor action) + walk-in + deliveries + earnings + trips pages
        $this->actingAs($admin)->put('/admin/stores/'.$storeB->id, ['vendor_id'=>$storeB->vendor_id,'name'=>$storeB->name,
            'city'=>'Bengaluru','delivery_charge'=>399,'is_active'=>true])->assertRedirect('/admin/stores');
        foreach (['/admin','/admin/bookings','/admin/bookings/create','/admin/deliveries','/admin/earnings','/admin/trips','/admin/bikes','/admin/bikes/create'] as $url) {
            $this->actingAs($admin)->get($url)->assertOk();
        }
        // Verify + confirm another vendor's pending booking (RFDEMO003 SouthWheel)
        $pending = Booking::where('booking_code','RFDEMO003')->firstOrFail();
        foreach ($pending->customer->documents as $doc) {
            $this->actingAs($admin)->post("/admin/bookings/{$pending->id}/documents/{$doc->id}/verify");
        }
        $this->actingAs($admin)->post("/admin/bookings/{$pending->id}/confirm");
        $this->assertSame('confirmed', $pending->fresh()->status);
        // Delete bike parity
        $this->actingAs($admin)->delete('/admin/bikes/'.$bike->id)->assertRedirect('/admin/bikes');
        $this->assertDatabaseMissing('bikes', ['id'=>$bike->id]);
    }

    public function test_vendor_remains_tenant_isolated_for_earnings_and_deliveries(): void {
        $a = $this->vendorA();
        $taskB = DeliveryTask::whereHas('store', fn($q)=>$q->where('city','Bengaluru'))->firstOrFail();
        $this->actingAs($a)->post('/panel/deliveries/'.$taskB->id, ['status'=>'out_for_delivery'])->assertNotFound();
        // Earnings page only own vendor; CSV contains no SouthWheel rows
        $csv = $this->actingAs($a)->get('/panel/earnings/export?period=all')->assertOk()->getContent();
        $this->assertStringContainsString('Deccan Rides', $csv);
        $this->assertStringNotContainsString('SouthWheel', $csv);
        $this->actingAs($a)->post('/admin/earnings/payouts', ['vendor_id'=>1,'amount'=>1,'method'=>'bank','paid_at'=>today()->toDateString()])->assertForbidden();
        // Delivery staff: queue only
        $this->actingAs($this->staff())->get('/panel/deliveries')->assertOk();
        $this->actingAs($this->staff())->get('/panel/bikes')->assertForbidden();
        $this->actingAs($this->staff())->get('/panel/earnings')->assertForbidden();
    }

    public function test_commission_math_and_payout_balance(): void {
        $svc = app(EarningsService::class);
        $deccan = Vendor::where('slug','deccan-rides')->first();
        $south = Vendor::where('slug','southwheel-rentals')->first();
        $this->assertEquals(12, $deccan->effectiveCommissionPercent());
        $this->assertEquals(10, $south->effectiveCommissionPercent()); // global
        $s = $svc->summary($deccan->id);
        $this->assertEquals(round($s['gross'] * 0.12, 2), $s['commission']);
        $this->assertEquals(round($s['gross'] - $s['commission'], 2), $s['vendor_net']);
        // Phase 8: gross also includes driver charge + extra-km income.
        // Phase 11: gross also includes online parts-shop income (ex-GST).
        $this->assertEquals(round($s['rental_income'] + $s['driver_income'] + $s['delivery_income'] + $s['extra_hours_income']
            + $s['extra_km_income'] + $s['damage_deductions'] - $s['early_return_refunds'] + $s['parts_shop_income'], 2), $s['gross']);
        $pending = $svc->pendingPayout($deccan);
        $this->assertEquals(4000, $pending['payouts_paid']);
        $this->assertEquals(round($pending['all_time_net'] - 4000, 2), $pending['pending_balance']);
        $this->assertGreaterThan(0, $pending['pending_balance']);
        // Record payout reduces balance; overpaying is rejected
        $this->actingAs($this->admin())->post('/admin/earnings/payouts',
            ['vendor_id'=>$deccan->id,'amount'=>1000,'method'=>'upi','reference'=>'UTR-TEST-1','paid_at'=>today()->toDateString()])
            ->assertSessionHas('success');
        $this->assertEquals(round($pending['pending_balance'] - 1000, 2), $svc->pendingPayout($deccan)['pending_balance']);
        $this->actingAs($this->admin())->post('/admin/earnings/payouts',
            ['vendor_id'=>$deccan->id,'amount'=>99999999,'method'=>'bank','paid_at'=>today()->toDateString()])
            ->assertSessionHas('error');
        // Per-vendor commission override + back to global
        $this->actingAs($this->admin())->post('/admin/vendors/'.$south->id.'/commission', ['commission_percent'=>15]);
        $this->assertEquals(15, $south->fresh()->effectiveCommissionPercent());
        $this->actingAs($this->admin())->post('/admin/vendors/'.$south->id.'/commission', ['commission_percent'=>null]);
        $this->assertEquals(10, $south->fresh()->effectiveCommissionPercent());
    }

    public function test_delivery_status_flow_and_customer_tracking_data(): void {
        $booking = Booking::where('booking_code','RFDEL002')->firstOrFail(); // Bengaluru delivery scheduled
        $task = DeliveryTask::where('booking_id',$booking->id)->where('kind','delivery')->firstOrFail();
        $this->assertSame('scheduled', $task->status);
        $this->assertNotNull($task->map_url);
        // Wrong completion kind rejected
        $this->actingAs($this->vendorB())->post('/panel/deliveries/'.$task->id, ['status'=>'collected'])->assertStatus(422);
        $this->actingAs($this->vendorB())->post('/panel/deliveries/'.$task->id, ['status'=>'out_for_delivery']);
        $this->assertSame('out_for_delivery', $task->fresh()->status);
        $this->actingAs($this->vendorB())->post('/panel/deliveries/'.$task->id, ['status'=>'delivered','charge_collected'=>true]);
        $task = $task->fresh();
        $this->assertSame('delivered', $task->status);
        $this->assertNotNull($task->completed_at);
        $this->assertTrue($task->charge_collected);
        // Return pickup exists and customer sees tracking on frontend detail
        $this->assertDatabaseHas('delivery_tasks', ['booking_id'=>$booking->id,'kind'=>'return_pickup']);
        $customer = User::where('email','priya@rideflow.test')->first();
        $this->actingAs($customer)->get('/my/bookings/'.$booking->id)->assertOk()
            ->assertInertia(fn($page)=>$page->where('booking.delivery_tasks.0.status','delivered'));
    }

    public function test_walk_in_phone_search_and_immediate_confirm_with_verified_docs(): void {
        // Phone search finds demo customer
        $this->actingAs($this->vendorA())->get('/panel/bookings/create?phone=9000033333')->assertOk()
            ->assertInertia(fn($page)=>$page->where('matches.0.documents_verified', true));
        // Walk-in for verified customer confirms instantly (vendor)
        $bike = Bike::where('registration_number','MH12RF1001')->first();
        $customer = User::where('email','customer@rideflow.test')->first();
        $this->actingAs($this->vendorA())->post('/panel/bookings', [
            'bike_id'=>$bike->id,'customer_id'=>$customer->id,
            'starts_at'=>now()->addDays(20)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at'=>now()->addDays(21)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type'=>'pickup','payment_method'=>'upi','verify_documents'=>true,
        ])->assertSessionHas('success');
        $b = Booking::where('source','walk_in')->latest('id')->first();
        $this->assertSame('confirmed', $b->status);
        $this->assertSame('paid', $b->payment_status);
        // New walk-in with counter-verified documents also confirms; without, stays pending
        $bike2 = Bike::where('registration_number','MH12RF1003')->first();
        $this->actingAs($this->vendorA())->post('/panel/bookings', [
            'bike_id'=>$bike2->id,'customer_name'=>'Counter New','customer_phone'=>'+91 90000 77777',
            'aadhaar_number'=>'1111 2222 3333','licence_number'=>'MH12 20260077777',
            'starts_at'=>now()->addDays(22)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at'=>now()->addDays(23)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type'=>'pickup','payment_method'=>'cash','verify_documents'=>true,
        ]);
        $b2 = Booking::where('source','walk_in')->latest('id')->first();
        $this->assertSame('confirmed', $b2->status);
        $this->assertTrue($b2->customer->hasVerifiedDocuments());
        // Superadmin walk-in in another vendor's store
        $bike3 = Bike::where('registration_number','KA05RF2001')->first();
        $this->actingAs($this->admin())->post('/admin/bookings', [
            'bike_id'=>$bike3->id,'customer_id'=>$customer->id,
            'starts_at'=>now()->addDays(25)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at'=>now()->addDays(26)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type'=>'pickup','payment_method'=>'cash',
        ]);
        $this->assertSame('confirmed', Booking::where('source','walk_in')->latest('id')->first()->status);
    }

    public function test_admin_panel_is_full_width_and_ops_dashboard(): void {
        $layout = file_get_contents(resource_path('js/layouts/panel-layout.tsx'));
        $this->assertStringContainsString('w-full px-4 py-6', $layout);
        $this->assertStringNotContainsString('max-w-[1280px]', $layout);
        $this->actingAs($this->vendorA())->get('/panel')->assertOk()
            ->assertInertia(fn($page)=>$page->has('ops.today_pickups')->has('ops.pending_verifications'));
        $this->actingAs($this->admin())->get('/admin')->assertOk()
            ->assertInertia(fn($page)=>$page->has('ops.today_deliveries'));
        $this->actingAs($this->vendorA())->get('/panel/earnings?period=all')->assertOk()
            ->assertInertia(fn($page)=>$page->where('isAdmin', false)->has('summary.gross')->has('byStore')->has('payout.pending_balance'));
        $this->actingAs($this->admin())->get('/admin/earnings?period=all')->assertOk()
            ->assertInertia(fn($page)=>$page->where('isAdmin', true)->has('vendors.0.summary.gross'));
    }

    public function test_seeder_idempotent_phase4(): void {
        $counts = [DeliveryTask::count(), VendorPayout::count(), Booking::count()];
        $this->seed();
        $this->assertSame($counts, [DeliveryTask::count(), VendorPayout::count(), Booking::count()]);
    }
}
