<?php
namespace Tests\Feature;
use App\Models\Bike;
use App\Models\BikeCategory;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RideFlowPhase1Test extends TestCase {
    use RefreshDatabase;
    private User $admin; private User $vendorA; private User $vendorB; private User $manager;
    private Store $storeA; private Store $storeB; private BikeCategory $cat; private Bike $bikeA; private Bike $bikeB;

    protected function setUp(): void {
        parent::setUp();
        $pw = Hash::make('password');
        $this->admin = User::create(['name'=>'Admin','email'=>'admin@test','role'=>'superadmin','password'=>$pw]);
        $va = Vendor::create(['name'=>'Vendor A','slug'=>'vendor-a','status'=>'active']);
        $vb = Vendor::create(['name'=>'Vendor B','slug'=>'vendor-b','status'=>'active']);
        $this->vendorA = User::create(['name'=>'A','email'=>'a@test','role'=>'vendor','vendor_id'=>$va->id,'password'=>$pw]);
        $this->vendorB = User::create(['name'=>'B','email'=>'b@test','role'=>'vendor','vendor_id'=>$vb->id,'password'=>$pw]);
        $this->storeA = Store::create(['vendor_id'=>$va->id,'name'=>'A Pune','city'=>'Pune','delivery_charge'=>299,'is_active'=>true]);
        $this->storeB = Store::create(['vendor_id'=>$vb->id,'name'=>'B Bengaluru','city'=>'Bengaluru','delivery_charge'=>349,'is_active'=>true]);
        $this->manager = User::create(['name'=>'Mgr','email'=>'mgr@test','role'=>'store_manager','vendor_id'=>$va->id,'store_id'=>$this->storeA->id,'password'=>$pw]);
        $this->cat = BikeCategory::create(['name'=>'Scooter','slug'=>'scooter','hourly_price'=>99,'daily_price'=>799,'weekly_price'=>3999,'deposit_amount'=>3000,'is_active'=>true]);
        $mk = fn($store,$reg,$status='available') => Bike::create(['store_id'=>$store->id,'category_id'=>$this->cat->id,'name'=>'Bike '.$reg,'registration_number'=>$reg,'fuel'=>'petrol','transmission'=>'automatic','status'=>$status]);
        $this->bikeA = $mk($this->storeA,'MH12AA0001');
        $this->bikeB = $mk($this->storeB,'KA05BB0002');
    }

    public function test_public_listing_shows_only_active_bikes_from_active_stores(): void {
        Bike::create(['store_id'=>$this->storeA->id,'category_id'=>$this->cat->id,'name'=>'Hidden Inactive','registration_number'=>'MH12AA0009','status'=>'inactive']);
        $closed = Store::create(['vendor_id'=>$this->storeA->vendor_id,'name'=>'Closed','city'=>'Pune','is_active'=>false]);
        Bike::create(['store_id'=>$closed->id,'category_id'=>$this->cat->id,'name'=>'Hidden Closed Store','registration_number'=>'MH12AA0010','status'=>'available']);
        $res = $this->get('/');
        $res->assertOk();
        $names = collect($res->viewData('page')['props']['bikes']['data'])->pluck('name');
        $this->assertTrue($names->contains('Bike MH12AA0001'));
        $this->assertFalse($names->contains('Hidden Inactive'));
        $this->assertFalse($names->contains('Hidden Closed Store'));
        $this->get('/bikes/'.$this->bikeA->id)->assertOk();
        $hidden = Bike::where('registration_number','MH12AA0009')->first();
        $this->get('/bikes/'.$hidden->id)->assertNotFound();
    }

    public function test_public_filters_and_pagination_shape(): void {
        for ($i=0;$i<14;$i++) Bike::create(['store_id'=>$this->storeA->id,'category_id'=>$this->cat->id,'name'=>'Fleet '.$i,'registration_number'=>'MH12FL'.str_pad($i,4,'0',STR_PAD_LEFT),'status'=>'available']);
        $res = $this->get('/?city=Pune');
        $bikes = $res->viewData('page')['props']['bikes'];
        $this->assertSame(12, $bikes['per_page']);
        $this->assertSame(15, $bikes['total']); // 14 fleet + bikeA, Bengaluru excluded
        $this->assertCount(12, $bikes['data']);
        $this->assertArrayHasKey('links', $bikes);
        $res2 = $this->get('/?city=Pune&page=2');
        $this->assertCount(3, $res2->viewData('page')['props']['bikes']['data']);
    }

    public function test_vendor_cannot_see_or_edit_other_vendors_bike(): void {
        $this->actingAs($this->vendorA)->get('/panel/bikes/'.$this->bikeB->id)->assertNotFound();
        $this->actingAs($this->vendorA)->get('/panel/bikes/'.$this->bikeB->id.'/edit')->assertNotFound();
        $this->actingAs($this->vendorA)->put('/panel/bikes/'.$this->bikeB->id, ['store_id'=>$this->storeA->id,'category_id'=>$this->cat->id,'name'=>'Stolen','registration_number'=>'KA05BB0002','fuel'=>'petrol','transmission'=>'manual','odometer'=>1,'status'=>'available'])->assertNotFound();
        $this->assertSame('Bike KA05BB0002', $this->bikeB->fresh()->name);
        $list = $this->actingAs($this->vendorA)->get('/panel/bikes');
        $ids = collect($list->viewData('page')['props']['bikes']['data'])->pluck('id');
        $this->assertTrue($ids->contains($this->bikeA->id));
        $this->assertFalse($ids->contains($this->bikeB->id));
    }

    public function test_vendor_cannot_create_bike_in_other_vendors_store(): void {
        $this->actingAs($this->vendorA)->post('/panel/bikes', ['store_id'=>$this->storeB->id,'category_id'=>$this->cat->id,'name'=>'Sneaky','registration_number'=>'MH12XX0001','fuel'=>'petrol','transmission'=>'manual','odometer'=>0,'status'=>'available'])
            ->assertSessionHasErrors('store_id');
        $this->assertDatabaseMissing('bikes', ['registration_number'=>'MH12XX0001']);
    }

    public function test_vendor_cannot_edit_other_store_or_change_assignment(): void {
        $this->actingAs($this->vendorA)->put('/panel/stores/'.$this->storeB->id, ['name'=>'Hijack','city'=>'Pune','delivery_charge'=>1])->assertNotFound();
        $this->actingAs($this->vendorA)->put('/panel/stores/'.$this->storeA->id, ['name'=>'A Pune Renamed','city'=>'Pune','delivery_charge'=>199,'vendor_id'=>$this->storeB->vendor_id])->assertRedirect('/panel/stores');
        $this->assertSame($this->storeA->vendor_id, $this->storeA->fresh()->vendor_id);
        $this->assertSame('A Pune Renamed', $this->storeA->fresh()->name);
    }

    public function test_only_superadmin_can_manage_category_pricing(): void {
        $payload = ['name'=>'Sports','hourly_price'=>1,'daily_price'=>1,'weekly_price'=>1,'deposit_amount'=>0];
        $this->actingAs($this->vendorA)->post('/admin/categories', $payload)->assertForbidden();
        $this->actingAs($this->vendorA)->put('/admin/categories/'.$this->cat->id, [...$payload,'name'=>'Scooter'])->assertForbidden();
        $this->actingAs($this->manager)->post('/admin/categories', $payload)->assertForbidden();
        $this->assertSame('99.00', $this->cat->fresh()->hourly_price);
        // Vendor can still READ pricing.
        $this->actingAs($this->vendorA)->get('/panel/categories')->assertOk();
        // Superadmin can.
        $this->actingAs($this->admin)->post('/admin/categories', ['name'=>'Sports','hourly_price'=>299,'daily_price'=>2499,'weekly_price'=>11999,'deposit_amount'=>10000])->assertRedirect();
        $this->assertDatabaseHas('bike_categories', ['name'=>'Sports','hourly_price'=>299]);
    }

    public function test_superadmin_creates_vendor_with_owner_login(): void {
        $res = $this->actingAs($this->admin)->post('/admin/vendors', ['name'=>'New Rides','status'=>'active','owner_name'=>'Nina','owner_email'=>'nina@newrides.test']);
        $res->assertRedirect();
        $owner = User::where('email','nina@newrides.test')->first();
        $this->assertNotNull($owner);
        $this->assertSame('vendor', $owner->role);
        $this->assertNotNull($owner->vendor_id);
        $this->assertStringContainsString('temporary password:', session('success'));
    }

    public function test_unique_registration_number_enforced(): void {
        $this->actingAs($this->vendorA)->post('/panel/bikes', ['store_id'=>$this->storeA->id,'category_id'=>$this->cat->id,'name'=>'Dupe','registration_number'=>'MH12AA0001','fuel'=>'petrol','transmission'=>'manual','odometer'=>0,'status'=>'available'])
            ->assertSessionHasErrors('registration_number');
    }

    public function test_store_manager_scoped_to_assigned_store(): void {
        $this->actingAs($this->manager)->get('/panel/bikes/'.$this->bikeA->id)->assertOk();
        $this->actingAs($this->manager)->get('/panel/bikes/'.$this->bikeB->id)->assertNotFound();
        $this->actingAs($this->manager)->get('/panel')->assertOk();
        // Manager cannot edit store info (vendor-only).
        $this->actingAs($this->manager)->put('/panel/stores/'.$this->storeA->id, ['name'=>'X','city'=>'Pune','delivery_charge'=>1])->assertNotFound();
    }

    public function test_role_redirects_and_customer_shell(): void {
        $this->post('/login', ['email'=>'admin@test','password'=>'password'])->assertRedirect('/admin');
        $this->post('/logout');
        $this->post('/login', ['email'=>'a@test','password'=>'password'])->assertRedirect('/panel');
        $this->post('/logout');
        $this->post('/register', ['name'=>'Cust','email'=>'cust@test','password'=>'password123','password_confirmation'=>'password123'])->assertRedirect('/my/bookings');
        $this->get('/my')->assertRedirect('/my/bookings');
        $this->get('/admin')->assertForbidden();
        $this->get('/panel')->assertForbidden();
    }

    public function test_bike_detail_quote_uses_best_price(): void {
        $res = $this->get('/bikes/'.$this->bikeA->id.'?hours=25');
        $quote = $res->viewData('page')['props']['quote'];
        $this->assertSame(898.0, $quote['rent']);
        $this->assertSame('1 day + 1 hour', $quote['breakdown']);
    }

    public function test_seeder_is_idempotent(): void {
        $this->seed();
        $bikes = Bike::count(); $users = User::count();
        $this->seed();
        $this->assertSame($bikes, Bike::count());
        $this->assertSame($users, User::count());
        $this->assertDatabaseHas('users', ['email'=>'superadmin@rideflow.test','role'=>'superadmin']);
    }
}
