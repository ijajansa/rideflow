<?php
namespace Tests\Feature;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\TripService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RideFlowPhase3Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); Storage::fake('local'); }
    private function customer(): User { return User::where('email','customer@rideflow.test')->first(); }
    private function vendor(): User { return User::where('email','vendor@deccanrides.test')->first(); }
    private function booking(string $code): Booking { return Booking::where('booking_code',$code)->firstOrFail(); }
    private function photos(array $only = ['front','back','left','right']): array {
        $out = [];
        foreach ($only as $angle) $out[$angle] = UploadedFile::fake()->image($angle.'.jpg', 800, 600);
        return $out;
    }
    private function confirmedBooking(): Booking {
        // RFDEMO001: Activa scooter, confirmed, starts in 2 days. Move pickup to now-ish.
        $b = $this->booking('RFDEMO001');
        $b->update(['starts_at' => now()->subHour(), 'ends_at' => now()->addDay()]);
        return $b->fresh();
    }

    public function test_trip_start_requires_all_four_photos_and_sets_bike_on_trip(): void {
        $b = $this->confirmedBooking();
        // Missing right photo -> validation error, still confirmed
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/start",
            ['odometer' => 8420, 'fuel' => 'Full', 'photos' => $this->photos(['front','back','left'])])
            ->assertSessionHasErrors('photos.right');
        $this->assertSame('confirmed', $b->fresh()->status);
        // All four -> on_trip, photos stored, bike on_trip
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/start",
            ['odometer' => 8420, 'fuel' => 'Full', 'notes' => 'Helmet given', 'photos' => $this->photos()])
            ->assertRedirect("/my/bookings/{$b->id}");
        $b = $b->fresh();
        $this->assertSame('on_trip', $b->status);
        $this->assertNotNull($b->trip_started_at);
        $this->assertSame(8420, $b->start_odometer);
        $this->assertSame(4, $b->tripPhotos()->where('phase','start')->count());
        $this->assertSame('on_trip', $b->bike->fresh()->status);
        // Cannot start twice
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/start",
            ['odometer' => 8420, 'photos' => $this->photos()])->assertSessionHasErrors('booking');
    }

    public function test_extra_hours_math_with_grace(): void {
        PlatformSetting::putMany(['extra_hour_grace_minutes' => '30']);
        $b = $this->booking('RFDEMO006')->load('bike.category'); // Commuter hourly 129
        $svc = app(TripService::class);
        // 20 min late: within grace -> 0
        $this->assertSame(0, $svc->extraHours($b, $b->ends_at->copy()->addMinutes(20))['extra_hours']);
        // 2h10 late: billable 100 min -> 2 hours x 129 = 258
        $calc = $svc->extraHours($b, $b->ends_at->copy()->addMinutes(130));
        $this->assertSame(2, $calc['extra_hours']);
        $this->assertEquals(258, $calc['extra_amount']);
        // 31 min late: billable 1 min -> 1 hour
        $this->assertSame(1, $svc->extraHours($b, $b->ends_at->copy()->addMinutes(31))['extra_hours']);
    }

    public function test_trip_end_odometer_validation_and_returned_status(): void {
        $b = $this->booking('RFDEMO006'); // on_trip, start odometer 12450
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/end",
            ['odometer' => 12000, 'fuel' => '1/2', 'photos' => $this->photos()])
            ->assertSessionHasErrors('odometer');
        $this->assertSame('on_trip', $b->fresh()->status);
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/trip/end",
            ['odometer' => 12610, 'fuel' => '1/2', 'photos' => $this->photos()])
            ->assertRedirect("/my/bookings/{$b->id}");
        $b = $b->fresh();
        $this->assertSame('returned', $b->status);
        $this->assertSame(4, $b->tripPhotos()->where('phase','end')->count());
        $this->assertSame('available', $b->bike->fresh()->status);
        $this->assertSame(12610, $b->bike->fresh()->odometer);
    }

    public function test_settlement_refund_after_extra_hours_and_damage(): void {
        // RFDEMO007 returned: deposit 10000, extra 897, damage 750 -> refund 8353
        $b = $this->booking('RFDEMO007');
        $vendorB = User::where('email','vendor@southwheel.test')->first();
        $this->actingAs($vendorB)->post("/panel/bookings/{$b->id}/damage",
            ['description' => 'Bent lever', 'amount' => 0, 'angle' => 'left'])->assertRedirect();
        $this->actingAs($vendorB)->post("/panel/bookings/{$b->id}/settlement/approve", ['method' => 'manual'])
            ->assertRedirect();
        $b = $b->fresh();
        $this->assertSame('settled', $b->status);
        $this->assertEquals(8353, (float) $b->refund_amount);
        $this->assertEquals(0, (float) $b->extra_payable_amount);
        $this->assertDatabaseHas('booking_payments', ['booking_id' => $b->id, 'status' => 'refunded']);
        // Complete lifecycle
        $this->actingAs($vendorB)->post("/panel/bookings/{$b->id}/complete")->assertRedirect();
        $this->assertSame('completed', $b->fresh()->status);
    }

    public function test_settlement_extra_payable_when_damage_exceeds_deposit(): void {
        $b = $this->booking('RFDEMO007'); // deposit 10000
        $vendorB = User::where('email','vendor@southwheel.test')->first();
        $this->actingAs($vendorB)->post("/panel/bookings/{$b->id}/damage",
            ['description' => 'Accident — front fork bent', 'amount' => 15000, 'angle' => 'front', 'is_accident' => true])
            ->assertRedirect();
        $this->actingAs($vendorB)->post("/panel/bookings/{$b->id}/settlement/approve", ['method' => 'cash'])
            ->assertRedirect();
        $b = $b->fresh();
        // 10000 - 897 extra - (750+15000) damage = -6647 -> extra payable
        $this->assertEquals(0, (float) $b->refund_amount);
        $this->assertEquals(6647, (float) $b->extra_payable_amount);
        $this->assertTrue((bool) $b->accident_flag);
        $this->assertDatabaseHas('booking_payments', ['booking_id' => $b->id, 'status' => 'paid', 'method' => 'cash']);
    }

    public function test_extension_request_approve_reprices_and_conflict_blocks(): void {
        $b = $this->booking('RFDEMO006'); // on_trip commuter, pending extension seeded (+1 day, 999)
        $ext = $b->extensions()->where('status','pending')->firstOrFail();
        // Customer cannot stack another pending request
        $this->actingAs($this->customer())->post("/my/bookings/{$b->id}/extension",
            ['new_ends_at' => $b->ends_at->copy()->addDays(2)->format('Y-m-d H:i')])
            ->assertSessionHasErrors('new_ends_at');
        $oldEnd = $b->ends_at->copy(); $oldRent = (float) $b->rent_amount;
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/extensions/{$ext->id}/approve",
            ['payment_method' => 'cash'])->assertRedirect();
        $b = $b->fresh();
        $this->assertEquals($oldEnd->addDay()->timestamp, $b->ends_at->timestamp);
        $this->assertEquals($oldRent + 999, (float) $b->rent_amount);
        $this->assertSame('paid', $ext->fresh()->payment_status);
        $this->assertDatabaseHas('booking_payments', ['booking_id' => $b->id, 'method' => 'cash']);

        // Conflict: next booking on same bike blocks a long extension
        $next = Booking::create(['booking_code' => 'RFTESTNEXT', 'customer_id' => $this->customer()->id,
            'bike_id' => $b->bike_id, 'store_id' => $b->store_id, 'vendor_id' => $b->vendor_id,
            'status' => 'confirmed', 'starts_at' => $b->ends_at->copy()->addHours(3),
            'ends_at' => $b->ends_at->copy()->addDays(1), 'duration_hours' => 21,
            'rent_amount' => 999, 'deposit_amount' => 4000, 'total_amount' => 4999, 'amount_paid' => 4999,
            'payment_status' => 'paid']);
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/extend",
            ['new_ends_at' => $b->ends_at->copy()->addDay()->format('Y-m-d H:i'), 'payment_method' => 'cash'])
            ->assertSessionHasErrors('extension');
    }

    public function test_extension_reject_and_direct_extend_by_vendor(): void {
        $b = $this->booking('RFDEMO006');
        $ext = $b->extensions()->where('status','pending')->firstOrFail();
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/extensions/{$ext->id}/reject")->assertRedirect();
        $this->assertSame('rejected', $ext->fresh()->status);
        // Direct extend by 5 hours: best mix 5h x 129 = 645 (cheaper than a day 999)
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/extend",
            ['new_ends_at' => $b->ends_at->copy()->addHours(5)->format('Y-m-d H:i'),
             'reason' => 'Customer called', 'payment_method' => 'pay_at_store'])->assertRedirect();
        $approved = $b->extensions()->where('status','approved')->firstOrFail();
        $this->assertEquals(645, (float) $approved->amount);
        $this->assertSame('due', $approved->payment_status);
    }

    public function test_isolation_customer_and_tenant(): void {
        $b = $this->booking('RFDEMO006'); // customer's active trip, Deccan vendor
        $priya = User::where('email','priya@rideflow.test')->first();
        $this->actingAs($priya)->get("/my/bookings/{$b->id}/trip/end")->assertNotFound();
        $this->actingAs($priya)->post("/my/bookings/{$b->id}/extension",
            ['new_ends_at' => now()->addDays(3)->format('Y-m-d H:i')])->assertNotFound();
        // Other vendor cannot settle / view trips of Deccan
        $vendorB = User::where('email','vendor@southwheel.test')->first();
        $returned = $this->booking('RFDEMO007');
        $this->actingAs($this->vendor())->post("/panel/bookings/{$returned->id}/settlement/approve",
            ['method' => 'manual'])->assertNotFound();
        $this->actingAs($vendorB)->get('/panel/trips')->assertOk();
        // Trip photo authorisation
        $photo = $b->tripPhotos()->first();
        Storage::disk('local')->put($photo->file_path, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
        $this->actingAs($priya)->get("/trip-photos/{$photo->id}")->assertNotFound();
        $this->actingAs($this->customer())->get("/trip-photos/{$photo->id}")->assertOk();
    }

    public function test_overdue_listing_and_alert_command(): void {
        $overdue = $this->booking('RFDEMO009');
        $this->assertTrue($overdue->is_overdue);
        $vendorB = User::where('email','vendor@southwheel.test')->first();
        $this->actingAs($vendorB)->get('/panel/trips?filter=overdue')->assertOk();
        $this->artisan('rideflow:overdue-alerts')->assertSuccessful();
        $this->assertNotNull($overdue->fresh()->overdue_alerted_at);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $overdue->customer_id]);
        // Second run same day: no duplicate alert timestamp change
        $first = $overdue->fresh()->overdue_alerted_at;
        $this->artisan('rideflow:overdue-alerts')->assertSuccessful();
        $this->assertEquals($first->timestamp, $overdue->fresh()->overdue_alerted_at->timestamp);
    }

    public function test_seeded_lifecycle_examples_and_idempotency(): void {
        $this->assertSame('on_trip', $this->booking('RFDEMO006')->status);
        $this->assertSame('returned', $this->booking('RFDEMO007')->status);
        $this->assertSame('settled', $this->booking('RFDEMO008')->status);
        $this->assertEquals(7500, (float) $this->booking('RFDEMO008')->refund_amount);
        $counts = [Booking::count(), \App\Models\TripPhoto::count(), \App\Models\DamageItem::count()];
        $this->seed();
        $this->assertSame($counts, [Booking::count(), \App\Models\TripPhoto::count(), \App\Models\DamageItem::count()]);
    }

    public function test_panel_start_and_end_trip_by_manager(): void {
        $b = $this->confirmedBooking();
        $manager = User::where('email','manager@pune.rideflow.test')->first();
        $this->actingAs($manager)->get("/panel/bookings/{$b->id}/trip/start")->assertOk();
        $this->actingAs($manager)->post("/panel/bookings/{$b->id}/trip/start",
            ['odometer' => 8420, 'fuel' => 'Full', 'photos' => $this->photos()])
            ->assertRedirect("/panel/bookings/{$b->id}");
        $this->actingAs($manager)->post("/panel/bookings/{$b->id}/trip/end",
            ['odometer' => 8500, 'fuel' => '3/4', 'photos' => $this->photos()])
            ->assertRedirect("/panel/bookings/{$b->id}");
        $this->assertSame('returned', $b->fresh()->status);
        $this->assertSame(0, (int) $b->fresh()->extra_hours); // returned early
    }
    public function test_booking_stays_pending_and_confirm_blocked_until_documents_verified(): void {
        $rahul = User::where('email','rahul@rideflow.test')->firstOrFail();
        $b = $this->booking('RFDEMO010'); // pending, documents uploaded (unverified), paid by test
        $this->assertSame('pending', $b->status);
        $this->assertSame('paid', $b->payment_status);
        // Start trip hidden/blocked before confirmation
        $this->actingAs($rahul)->get("/my/bookings/{$b->id}/trip/start")->assertStatus(422);
        $this->actingAs($rahul)->post("/my/bookings/{$b->id}/trip/start",
            ['odometer' => 3110, 'photos' => $this->photos()])->assertSessionHasErrors('booking');
        // Vendor confirm blocked while documents unverified
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/confirm")
            ->assertSessionHas('error');
        $this->assertSame('pending', $b->fresh()->status);
        // Store manager cannot verify or confirm (vendor/superadmin only)
        $manager = User::where('email','manager@pune.rideflow.test')->first();
        $doc = $rahul->documents()->where('type','aadhaar')->first();
        $this->actingAs($manager)->post("/panel/bookings/{$b->id}/documents/{$doc->id}/verify")->assertForbidden();
        $this->actingAs($manager)->post("/panel/bookings/{$b->id}/confirm")->assertForbidden();
        // Vendor verifies both, then confirms; start trip now available
        foreach ($rahul->documents as $d) {
            $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/documents/{$d->id}/verify")->assertRedirect();
        }
        $this->assertTrue($rahul->fresh()->hasVerifiedDocuments());
        $this->actingAs($this->vendor())->post("/panel/bookings/{$b->id}/confirm")->assertRedirect();
        $this->assertSame('confirmed', $b->fresh()->status);
        $this->actingAs($rahul)->get("/my/bookings/{$b->id}/trip/start")->assertOk();
    }

    public function test_superadmin_can_verify_and_confirm_and_reject_with_reason(): void {
        $rahul = User::where('email','rahul@rideflow.test')->firstOrFail();
        $b = $this->booking('RFDEMO010');
        $admin = User::where('email','superadmin@rideflow.test')->first();
        $licence = $rahul->documents()->where('type','driving_licence')->first();
        // Reject with reason -> customer sees reason, can re-upload (status back to uploaded)
        $this->actingAs($admin)->post("/admin/bookings/{$b->id}/documents/{$licence->id}/reject",
            ['reason' => 'Photo blurry, licence number not readable'])->assertRedirect();
        $licence = $licence->fresh();
        $this->assertSame('rejected', $licence->status);
        $this->assertSame('Photo blurry, licence number not readable', $licence->rejection_reason);
        $this->actingAs($rahul)->post('/my/documents', ['type' => 'driving_licence', 'number' => 'MH12 20250055555',
            'file' => UploadedFile::fake()->image('licence.jpg')])->assertRedirect();
        $this->assertSame('uploaded', $licence->fresh()->status);
        $this->assertNull($licence->fresh()->rejection_reason);
        // Superadmin verifies both + confirms
        foreach ($rahul->documents()->get() as $d) {
            $this->actingAs($admin)->post("/admin/bookings/{$b->id}/documents/{$d->id}/verify")->assertRedirect();
        }
        $this->actingAs($admin)->post("/admin/bookings/{$b->id}/confirm")->assertRedirect();
        $this->assertSame('confirmed', $b->fresh()->status);
    }

    public function test_document_verification_tenant_isolation(): void {
        $b = $this->booking('RFDEMO010'); // Deccan store
        $rahul = User::where('email','rahul@rideflow.test')->firstOrFail();
        $doc = $rahul->documents()->first();
        $otherVendor = User::where('email','vendor@southwheel.test')->first();
        $this->actingAs($otherVendor)->post("/panel/bookings/{$b->id}/documents/{$doc->id}/verify")->assertNotFound();
        $this->actingAs($otherVendor)->post("/panel/bookings/{$b->id}/confirm")->assertNotFound();
        $this->assertSame('uploaded', $doc->fresh()->status);
    }
}
