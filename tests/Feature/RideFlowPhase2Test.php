<?php
namespace Tests\Feature;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\CustomerDocument;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RideFlowPhase2Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function customer(): User { return User::where('email','customer@rideflow.test')->first(); }
    private function bike(string $reg = 'MH12RF1001'): Bike { return Bike::where('registration_number',$reg)->first(); }
    private function payload(array $over = []): array {
        return array_merge(['starts_at' => now()->addDays(20)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at' => now()->addDays(22)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type' => 'pickup', 'payment_method' => 'test'], $over);
    }

    public function test_guest_can_view_checkout_but_must_login_to_book(): void {
        $bike = $this->bike();
        $this->get('/bikes/'.$bike->id.'/book')->assertOk();
        $this->post('/bikes/'.$bike->id.'/book', $this->payload())->assertRedirect('/login');
        // login returns to checkout via intended
        $this->post('/login?intended='.urlencode('/bikes/'.$bike->id.'/book'),
            ['email' => 'customer@rideflow.test', 'password' => 'password'])
            ->assertRedirect('/bikes/'.$bike->id.'/book');
    }

    public function test_booking_quote_delivery_deposit_and_confirmation(): void {
        $bike = $this->bike(); // Scooter: 799/day, deposit 3000, Pune delivery 299
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book',
            $this->payload(['delivery_type' => 'delivery', 'delivery_address' => 'Baner, Pune', 'delivery_pincode' => '411045']))
            ->assertRedirect();
        $b = Booking::where('customer_id', $this->customer()->id)->latest('id')->first();
        $this->assertSame('pending', $b->status); // manual vendor/superadmin confirmation after document verification
        $this->assertSame('paid', $b->payment_status);
        $this->assertEquals(1598, (float) $b->rent_amount); // 2 days
        $this->assertEquals(3000, (float) $b->deposit_amount);
        $this->assertEquals(299, (float) $b->delivery_charge);
        $this->assertEquals(4897, (float) $b->total_amount);
        $this->assertDatabaseHas('booking_payments', ['booking_id' => $b->id, 'method' => 'test']);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $this->customer()->id]);
    }

    public function test_overlap_and_buffer_prevented(): void {
        $bike = $this->bike();
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload())->assertRedirect();
        $other = User::where('email','priya@rideflow.test')->first();
        // Overlapping window rejected
        $this->actingAs($other)->post('/bikes/'.$bike->id.'/book',
            $this->payload(['starts_at' => now()->addDays(21)->setTime(10,0)->format('Y-m-d H:i')]))
            ->assertSessionHasErrors('starts_at');
        // Within 60-min buffer after return also rejected
        $this->actingAs($other)->post('/bikes/'.$bike->id.'/book', $this->payload([
            'starts_at' => now()->addDays(22)->setTime(10,30)->format('Y-m-d H:i'),
            'ends_at' => now()->addDays(23)->setTime(10,30)->format('Y-m-d H:i')]))
            ->assertSessionHasErrors('starts_at');
    }

    public function test_max_thirty_days_enforced(): void {
        $bike = $this->bike();
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book',
            $this->payload(['ends_at' => now()->addDays(51)->setTime(10,0)->format('Y-m-d H:i')]))
            ->assertSessionHasErrors('ends_at');
    }

    public function test_documents_required_before_booking(): void {
        $new = User::create(['name' => 'New Rider', 'email' => 'new@rideflow.test', 'role' => 'customer',
            'status' => 'active', 'password' => bcrypt('password')]);
        $bike = $this->bike();
        $this->actingAs($new)->post('/bikes/'.$bike->id.'/book', $this->payload())
            ->assertRedirect('/my/documents?intended='.urlencode('/bikes/'.$bike->id.'/book'));
        Storage::fake('local');
        foreach (['aadhaar','driving_licence'] as $type) {
            $this->actingAs($new)->post('/my/documents', ['type' => $type, 'number' => '123456789012',
                'file' => UploadedFile::fake()->image($type.'.jpg')])->assertRedirect();
        }
        $this->assertTrue($new->fresh()->hasRequiredDocuments());
        $this->actingAs($new)->post('/bikes/'.$bike->id.'/book', $this->payload())->assertRedirect();
        $this->assertDatabaseHas('bookings', ['customer_id' => $new->id, 'status' => 'pending']);
    }

    public function test_cancel_policy_free_and_late_charge(): void {
        $bike = $this->bike();
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload());
        $b = Booking::where('customer_id', $this->customer()->id)->latest('id')->first();
        $this->actingAs($this->customer())->post('/my/bookings/'.$b->id.'/cancel')->assertRedirect();
        $b->refresh();
        $this->assertSame('cancelled', $b->status);
        $this->assertEquals(0, (float) $b->cancellation_charge); // >24h before pickup = free
        $this->assertEquals((float) $b->amount_paid, (float) $b->refund_amount);

        // Late cancel: starts in 5 hours, 20% of rent charged
        $bike2 = $this->bike('MH12RF1002');
        $this->actingAs($this->customer())->post('/bikes/'.$bike2->id.'/book', $this->payload([
            'starts_at' => now()->addHours(5)->format('Y-m-d H:i'),
            'ends_at' => now()->addHours(29)->format('Y-m-d H:i')]));
        $late = Booking::where('customer_id', $this->customer()->id)->latest('id')->first();
        $this->actingAs($this->customer())->post('/my/bookings/'.$late->id.'/cancel');
        $late->refresh();
        $this->assertEquals(round((float) $late->rent_amount * 0.2, 2), (float) $late->cancellation_charge);
        $this->assertEquals(round((float) $late->amount_paid - (float) $late->cancellation_charge, 2), (float) $late->refund_amount);
    }

    public function test_customer_sees_only_own_bookings_and_no_panel(): void {
        $mine = Booking::where('booking_code','RFDEMO001')->first();
        $theirs = Booking::where('booking_code','RFDEMO003')->first();
        $this->actingAs($this->customer())->get('/my/bookings/'.$mine->id)->assertOk();
        $this->actingAs($this->customer())->get('/my/bookings/'.$theirs->id)->assertNotFound();
        $this->actingAs($this->customer())->get('/panel')->assertForbidden();
        $this->actingAs($this->customer())->get('/my')->assertRedirect('/my/bookings');
        $this->actingAs($this->customer())->get('/my/bookings')->assertOk();
        $this->actingAs($this->customer())->get('/my/documents')->assertOk();
        $this->actingAs($this->customer())->get('/my/profile')->assertOk();
    }

    public function test_vendor_bookings_isolation_and_confirm_flow(): void {
        $pending = Booking::where('booking_code','RFDEMO003')->first(); // SouthWheel bike
        $deccan = User::where('email','vendor@deccanrides.test')->first();
        $south = User::where('email','vendor@southwheel.test')->first();
        $this->actingAs($deccan)->get('/panel/bookings/'.$pending->id)->assertNotFound();
        $this->actingAs($south)->get('/panel/bookings/'.$pending->id)->assertOk();
        $this->actingAs($south)->post('/panel/bookings/'.$pending->id.'/confirm')->assertRedirect();
        $this->assertSame('confirmed', $pending->fresh()->status);
        $admin = User::where('email','superadmin@rideflow.test')->first();
        $this->actingAs($admin)->get('/admin/bookings')->assertOk();
    }

    public function test_walk_in_booking_creates_customer_and_documents(): void {
        $vendor = User::where('email','vendor@deccanrides.test')->first();
        $bike = $this->bike('MH12RF1003');
        $this->actingAs($vendor)->post('/panel/bookings', [
            'bike_id' => $bike->id, 'customer_name' => 'Walk In Rider', 'customer_phone' => '+91 90000 99999',
            'aadhaar_number' => '1111 2222 3333', 'licence_number' => 'MH12 20249999999',
            'starts_at' => now()->addDays(15)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at' => now()->addDays(16)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type' => 'pickup', 'payment_method' => 'cash',
        ])->assertRedirect();
        $b = Booking::where('source','walk_in')->latest('id')->first();
        $this->assertSame('confirmed', $b->status); // phase 4: documents captured+verified at counter -> immediate confirm
        $this->assertSame('Walk In Rider', $b->customer->name);
        $this->assertSame(2, CustomerDocument::where('user_id', $b->customer_id)->count());
    }

    public function test_compliance_icons_and_han_blue_theme_present(): void {
        $bike = $this->bike();
        $this->assertArrayHasKey('puc', $bike->compliance);
        $this->assertArrayHasKey('insurance', $bike->compliance);
        $this->assertArrayHasKey('rc', $bike->compliance);
        $css = file_get_contents(resource_path('css/app.css'));
        $this->assertStringContainsString('#0047ab', $css);
        $this->assertStringContainsString('rf-han-gradient', $css);
        $this->get('/')->assertOk();
        $this->get('/bikes/'.$bike->id)->assertOk();
        $this->get('/bikes/'.$bike->id.'/book')->assertOk();
    }

    public function test_reminder_command_sends_once(): void {
        $this->artisan('rideflow:booking-reminders')->assertSuccessful();
        $count = Booking::whereNotNull('reminder_sent_at')->count();
        $this->assertGreaterThan(0, $count);
        $this->artisan('rideflow:booking-reminders')->assertSuccessful();
        $this->assertSame($count, Booking::whereNotNull('reminder_sent_at')->count());
    }

    public function test_seeder_idempotent_phase2(): void {
        $bookings = Booking::count(); $docs = CustomerDocument::count();
        $this->seed();
        $this->assertSame($bookings, Booking::count());
        $this->assertSame($docs, CustomerDocument::count());
    }
}
