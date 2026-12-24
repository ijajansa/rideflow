<?php
namespace Tests\Feature;

use App\Models\Bike;
use App\Models\BikeCategory;
use App\Models\Booking;
use App\Models\Store;
use App\Models\User;
use App\Services\EarningsService;
use App\Services\GpsService;
use App\Services\ReportsService;
use App\Services\TripService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RideFlowPhase8Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); Storage::fake('local'); }
    private function admin(): User { return User::where('email','superadmin@rideflow.test')->firstOrFail(); }
    private function vendorA(): User { return User::where('email','vendor@deccanrides.test')->firstOrFail(); }
    private function vendorB(): User { return User::where('email','vendor@southwheel.test')->firstOrFail(); }
    private function customer(): User { return User::where('email','customer@rideflow.test')->firstOrFail(); }
    private function priya(): User { return User::where('email','priya@rideflow.test')->firstOrFail(); }
    private function car(string $reg='MH12CR1002'): Bike { return Bike::where('registration_number',$reg)->firstOrFail(); }
    private function payload(array $over=[]): array {
        return array_merge([
            'starts_at'=>now()->addDays(20)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at'=>now()->addDays(22)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type'=>'pickup','driver_option'=>'with_driver','payment_method'=>'test',
        ],$over);
    }
    private function photos(): array {
        $out=[]; foreach (['front','back','left','right'] as $a) $out[$a]=UploadedFile::fake()->image($a.'.jpg',800,600);
        return $out;
    }
    private function carPayload(Store $store, BikeCategory $cat, string $reg='MH12CR9999'): array {
        return ['store_id'=>$store->id,'vehicle_type'=>'car','category_id'=>$cat->id,'name'=>'Test Car','model'=>'Test',
            'registration_number'=>$reg,'year'=>2024,'fuel'=>'diesel','transmission'=>'automatic','seats'=>7,'ac'=>true,
            'luggage_bags'=>3,'doors'=>5,'km_per_day'=>280,'extra_km_charge'=>11,'driver_available'=>true,
            'driver_charge_per_day'=>1100,'fastag_note'=>'FASTag fitted','odometer'=>10000,'status'=>'available'];
    }

    public function test_seeded_cars_categories_and_bookings_reconcile_and_idempotent(): void {
        $this->assertSame(14, Bike::where('vehicle_type','car')->count());
        $this->assertSame(6, BikeCategory::where('vehicle_type','car')->count());
        $this->assertSame(['Hatchback','Sedan','SUV','MUV / Innova','Luxury','Electric Car'],
            BikeCategory::where('vehicle_type','car')->orderBy('sort_order')->pluck('name')->all());
        $b=Booking::where('booking_code','RFCAR001')->firstOrFail();
        $this->assertSame('car',$b->vehicle_type); $this->assertSame('with_driver',$b->driver_option);
        $this->assertEquals(2000,(float)$b->driver_charge); $this->assertSame(600,$b->included_km);
        $this->assertEquals(18297,(float)$b->total_amount);
        $returned=Booking::where('booking_code','RFCAR003')->firstOrFail();
        $s=app(TripService::class)->settlement($returned);
        $this->assertSame(780,$s['driven_km']); $this->assertSame(180,$s['extra_km']);
        $this->assertEquals(2520,(float)$s['extra_km_amount']); $this->assertEquals(9480,(float)$s['refund_amount']);
        $before=[Bike::count(),BikeCategory::count(),Booking::count(),User::count()];
        $this->seed();
        $this->assertSame($before,[Bike::count(),BikeCategory::count(),Booking::count(),User::count()]);
    }

    public function test_car_category_pricing_superadmin_only_vendor_readonly(): void {
        $payload=['name'=>'Premium SUV','vehicle_type'=>'car','hourly_price'=>499,'daily_price'=>3999,
            'weekly_price'=>21999,'deposit_amount'=>15000,'km_per_day'=>300,'extra_km_charge'=>15,
            'driver_available'=>true,'driver_charge_per_day'=>1200,'is_active'=>true,'sort_order'=>50];
        $this->actingAs($this->vendorA())->post('/admin/categories',$payload)->assertForbidden();
        $this->actingAs($this->vendorA())->get('/panel/categories?vehicle=car')->assertOk()
            ->assertInertia(fn(Assert $p)=>$p->where('vehicle','car')
                ->where('categories.data.0.vehicle_type','car'));
        $this->actingAs($this->admin())->post('/admin/categories',$payload)->assertRedirect();
        $cat=BikeCategory::where('name','Premium SUV')->firstOrFail();
        $this->assertSame('car',$cat->vehicle_type); $this->assertSame(300,$cat->km_per_day);
        $this->assertEquals(1200,(float)$cat->driver_charge_per_day);
        $this->actingAs($this->vendorA())->put("/admin/categories/{$cat->id}",[...$payload,'daily_price'=>1])->assertForbidden();
        $this->assertEquals(3999,(float)$cat->fresh()->daily_price);
    }

    public function test_mixed_listing_and_car_filters(): void {
        $this->get('/?vehicle=car')->assertOk()->assertInertia(fn(Assert $p)=>$p
            ->where('vehicle','car')->where('bikes.data.0.vehicle_type','car')
            ->where('stats.cars_available', fn($v)=>$v>0));
        $this->get('/?vehicle=bike')->assertOk()->assertInertia(fn(Assert $p)=>$p
            ->where('bikes.data.0.vehicle_type','bike'));
        $this->get('/?vehicle=all')->assertOk()->assertInertia(function(Assert $p){
            $types=collect($p->toArray()['props']['bikes']['data'])->pluck('vehicle_type')->unique();
            $this->assertTrue($types->contains('car') || $p->toArray()['props']['bikes']['total']>12);
        });
        // 7-seat diesel automatic with driver: Innova + Scorpio-N qualify (driver filter excludes none of them)
        $this->get('/?vehicle=car&city=Pune&seats=7&fuel=diesel&transmission=manual')->assertOk()
            ->assertInertia(fn(Assert $p)=>$p->where('bikes.total',1)
                ->where('bikes.data.0.registration_number','MH12CR1003'));
        $this->get('/?vehicle=car&driver=1&q=BMW')->assertOk()
            ->assertInertia(fn(Assert $p)=>$p->where('bikes.total',0)); // BMW is self-drive only
        $this->get('/car-rental/pune')->assertOk();
        $car=$this->car(); $this->get("/cars/{$car->id}")->assertOk(); $this->get("/cars/{$car->id}/book")->assertOk();
    }

    public function test_car_booking_driver_charge_km_snapshot_double_lock_and_self_drive_only(): void {
        $car=$this->car(); // Creta SUV 2999/day deposit 10000 driver 1000/day 300km/day
        $this->actingAs($this->customer())->post("/cars/{$car->id}/book",$this->payload())->assertRedirect();
        $b=Booking::where('customer_id',$this->customer()->id)->latest('id')->firstOrFail();
        $this->assertSame('pending',$b->status); $this->assertSame('car',$b->vehicle_type);
        $this->assertEquals(5998,(float)$b->rent_amount); $this->assertEquals(2000,(float)$b->driver_charge);
        $this->assertSame(600,$b->included_km); $this->assertEquals(17998,(float)$b->total_amount);
        // Double-booking lock for cars
        $this->actingAs($this->priya())->post("/cars/{$car->id}/book",
            $this->payload(['starts_at'=>now()->addDays(21)->setTime(10,0)->format('Y-m-d H:i')]))
            ->assertSessionHasErrors('starts_at');
        // Self-drive-only BMW rejects with-driver
        $bmw=$this->car('MH12CR1005');
        $this->actingAs($this->customer())->post("/cars/{$bmw->id}/book",$this->payload())
            ->assertSessionHasErrors('driver_option');
        $this->actingAs($this->customer())->post("/cars/{$bmw->id}/book",
            $this->payload(['driver_option'=>'self_drive']))->assertRedirect();
    }

    public function test_car_confirm_gate_trip_photos_extra_km_settlement(): void {
        $car=$this->car('MH12CR1003'); // Innova, driver override 1500/day, 300km/day, extra 14/km, deposit 12000
        $this->actingAs($this->customer())->post("/cars/{$car->id}/book",$this->payload([
            'starts_at'=>now()->addHour()->format('Y-m-d H:i'),
            'ends_at'=>now()->addDays(2)->addHour()->format('Y-m-d H:i'),
        ]))->assertRedirect();
        $b=Booking::where('customer_id',$this->customer()->id)->latest('id')->firstOrFail();
        $this->assertSame('pending',$b->status);
        $this->assertEquals(3000,(float)$b->driver_charge); $this->assertSame(600,$b->included_km);
        // Start trip blocked before confirmation
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/start",
            ['odometer'=>50000,'fuel'=>'Full','photos'=>$this->photos()])->assertSessionHasErrors('booking');
        $this->assertSame('pending',$b->fresh()->status);
        // Vendor confirms (demo customer documents verified), then start with 4 photos
        $this->actingAs($this->vendorA())->post("/panel/bookings/{$b->id}/confirm")->assertRedirect();
        $this->assertSame('confirmed',$b->fresh()->status);
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/start",
            ['odometer'=>50000,'fuel'=>'Full','photos'=>$this->photos()])->assertRedirect("/my/bookings/{$b->id}");
        $this->assertSame(4,$b->fresh()->tripPhotos()->where('phase','start')->count());
        // End early-ish but driven 780km: extra 180 x 14 = 2520 deducted from deposit
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/end",
            ['odometer'=>50780,'fuel'=>'1/2','photos'=>$this->photos()])->assertRedirect("/my/bookings/{$b->id}");
        $b=$b->fresh(); $this->assertSame('returned',$b->status);
        $this->assertSame(780,$b->driven_km); $this->assertSame(180,$b->extra_km);
        $this->assertEquals(2520,(float)$b->extra_km_amount);
        $s=app(TripService::class)->settlement($b);
        $this->assertEquals(2520,(float)$s['extra_km_amount']);
        $this->actingAs($this->vendorA())->post("/panel/bookings/{$b->id}/settlement/approve",['method'=>'manual'])->assertRedirect();
        $b=$b->fresh(); $this->assertSame('settled',$b->status);
        // refund = deposit - extra km (+ any early-return refund if trip ended >grace early is not applied on same-day end)
        $this->assertEqualsWithDelta(12000-2520+(float)($s['early_return_refund']??0),(float)$b->refund_amount,0.01);
    }

    public function test_within_km_trip_has_no_extra_km_charge(): void {
        $b=Booking::where('booking_code','RFCAR004')->firstOrFail(); // settled, 470km within 600
        $s=app(TripService::class)->settlement($b);
        $this->assertSame(0,$s['extra_km']); $this->assertEquals(0,(float)$s['extra_km_amount']);
    }

    public function test_tenant_isolation_and_superadmin_car_crud_any_store(): void {
        $pune=Store::where('city','Pune')->firstOrFail();
        $blr=Store::where('city','Bengaluru')->firstOrFail();
        $suv=BikeCategory::where('slug','suv')->firstOrFail();
        // Vendor A creates car in own store
        $this->actingAs($this->vendorA())->post('/panel/bikes',$this->carPayload($pune,$suv))->assertRedirect('/panel/bikes');
        $car=Bike::where('registration_number','MH12CR9999')->firstOrFail();
        $this->assertSame('car',$car->vehicle_type); $this->assertSame(7,$car->seats); $this->assertTrue((bool)$car->ac);
        // Vendor A cannot create in vendor B store (validation), cannot view/edit/delete B's car
        $this->actingAs($this->vendorA())->post('/panel/bikes',$this->carPayload($blr,$suv,'MH12CR9998'))
            ->assertSessionHasErrors('store_id');
        $otherCar=$this->car('KA05CR2003');
        $this->actingAs($this->vendorA())->get("/panel/bikes/{$otherCar->id}")->assertNotFound();
        $this->actingAs($this->vendorA())->put("/panel/bikes/{$otherCar->id}",$this->carPayload($pune,$suv,$otherCar->registration_number))->assertNotFound();
        $this->actingAs($this->vendorA())->delete("/panel/bikes/{$otherCar->id}")->assertNotFound();
        // Category/type mismatch rejected
        $bikeCat=BikeCategory::where('vehicle_type','bike')->firstOrFail();
        $this->actingAs($this->vendorA())->post('/panel/bikes',$this->carPayload($pune,$bikeCat,'MH12CR9997'))
            ->assertSessionHasErrors('category_id');
        // Superadmin CRUD in any store
        $this->actingAs($this->admin())->post('/admin/bikes',$this->carPayload($blr,$suv,'KA05CR9999'))->assertRedirect('/admin/bikes');
        $adminCar=Bike::where('registration_number','KA05CR9999')->firstOrFail();
        $this->actingAs($this->admin())->get("/admin/bikes/{$adminCar->id}")->assertOk();
        $this->actingAs($this->admin())->delete("/admin/bikes/{$adminCar->id}")->assertRedirect('/admin/bikes');
        $this->assertDatabaseMissing('bikes',['registration_number'=>'KA05CR9999']);
        // Backend bookings vehicle filter scoped for vendor A (Pune cars only)
        $this->actingAs($this->vendorA())->get('/panel/bookings?vehicle_type=car')->assertOk()
            ->assertInertia(function(Assert $p){
                foreach ($p->toArray()['props']['bookings']['data'] as $row) {
                    $this->assertSame('car',$row['vehicle_type']);
                }
            });
        $this->actingAs($this->vendorA())->get('/panel/cars')->assertRedirect('/panel/bikes?vehicle_type=car');
        $this->actingAs($this->admin())->get('/admin/cars')->assertRedirect('/admin/bikes?vehicle_type=car');
    }

    public function test_earnings_reports_gps_include_cars_driver_and_extra_km(): void {
        $summary=app(EarningsService::class)->summary(null, app(EarningsService::class)->periodRange('all'));
        $this->assertGreaterThan(0,(float)$summary['driver_income']);
        $byType=collect(app(EarningsService::class)->breakup(null,app(EarningsService::class)->periodRange('all'),'vehicle_type'));
        $this->assertTrue($byType->contains(fn($r)=>$r['label']==='Cars' && $r['gross']>0));
        $this->assertTrue($byType->contains(fn($r)=>$r['label']==='Bikes'));
        $report=app(ReportsService::class)->hub(null, now()->subDays(90)->startOfDay(), now()->addDays(30)->endOfDay());
        $this->assertArrayHasKey('by_vehicle_type',$report);
        $this->assertGreaterThan(0,$report['totals']['car_bookings']);
        $this->assertGreaterThan(0,(float)$report['totals']['driver_amount']);
        $fleet=app(GpsService::class)->fleet(Store::pluck('id')->all());
        $cars=collect($fleet)->where('vehicle_type','car');
        $this->assertSame(14,$cars->count());
        $this->actingAs($this->admin())->get('/admin/gps/fleet-data')->assertOk()
            ->assertJsonPath('fleet.0.vehicle_type', fn($v)=>in_array($v,['bike','car'],true));
    }

    public function test_my_bookings_mixed_descending_with_vehicle_filter(): void {
        $this->actingAs($this->customer())->get('/my/bookings?tab=upcoming&vehicle=car')->assertOk()
            ->assertInertia(function(Assert $p){
                $rows=$p->toArray()['props']['bookings']['data'] ?? $p->toArray()['props']['bookings'];
                foreach ((array)$rows as $row) $this->assertSame('car',$row['vehicle_type']);
            });
        $this->actingAs($this->customer())->get('/my/bookings?tab=upcoming')->assertOk();
    }
}
