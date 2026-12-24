<?php
namespace Tests\Feature;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\GpsAlert;
use App\Models\GpsCommand;
use App\Models\GpsLocation;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\GpsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RideFlowPhase5Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email','superadmin@rideflow.test')->first(); }
    private function vendorA(): User { return User::where('email','vendor@deccanrides.test')->first(); }
    private function vendorB(): User { return User::where('email','vendor@southwheel.test')->first(); }
    private function manager(): User { return User::where('email','manager@pune.rideflow.test')->first(); }
    private function customer(): User { return User::where('email','customer@rideflow.test')->first(); }
    private function bike(string $reg): Bike { return Bike::where('registration_number',$reg)->firstOrFail(); }

    public function test_webhook_requires_valid_signature_and_ingests_location(): void {
        PlatformSetting::putSecret('gps_webhook_secret_encrypted', 'test-webhook-secret');
        $bike = $this->bike('MH12RF1001');
        $payload = ['device_id'=>$bike->gps_device_id,'latitude'=>18.5400,'longitude'=>73.9000,
            'speed_kmh'=>36,'ignition'=>true,'battery_percent'=>88,'timestamp'=>now()->toIso8601String()];
        $body = json_encode($payload);
        // No signature / wrong signature -> 401, nothing stored
        $this->call('POST','/webhooks/gps',[],[],[],['CONTENT_TYPE'=>'application/json'],$body)->assertStatus(401);
        $this->call('POST','/webhooks/gps',[],[],[],['CONTENT_TYPE'=>'application/json',
            'HTTP_X_RIDEFLOW_SIGNATURE'=>hash_hmac('sha256',$body,'wrong-secret')],$body)->assertStatus(401);
        $this->assertSame(0, GpsLocation::where('bike_id',$bike->id)->where('source','provider')->count());
        // Correct signature -> ingested
        $this->call('POST','/webhooks/gps',[],[],[],['CONTENT_TYPE'=>'application/json',
            'HTTP_X_RIDEFLOW_SIGNATURE'=>hash_hmac('sha256',$body,'test-webhook-secret')],$body)
            ->assertOk()->assertJson(['ok'=>true,'accepted'=>1]);
        $loc = GpsLocation::where('bike_id',$bike->id)->where('source','provider')->firstOrFail();
        $this->assertSame(36.0, (float)$loc->speed_kmh);
        $this->assertTrue($loc->ignition);
        $this->assertSame(88, $loc->battery_percent);
        // Unknown device is reported, not stored
        $payload2 = ['device_id'=>'GPS-UNKNOWN','latitude'=>18.5,'longitude'=>73.9];
        $body2 = json_encode($payload2);
        $this->call('POST','/webhooks/gps',[],[],[],['CONTENT_TYPE'=>'application/json',
            'HTTP_X_RIDEFLOW_SIGNATURE'=>hash_hmac('sha256',$body2,'test-webhook-secret')],$body2)
            ->assertOk()->assertJson(['accepted'=>0,'unknown_devices'=>['GPS-UNKNOWN']]);
    }

    public function test_provider_secrets_are_encrypted_and_never_shared(): void {
        $this->actingAs($this->admin())->put('/admin/settings', [
            'site_name'=>'RideFlow Rentals','support_email'=>'support@rideflow.example','support_phone'=>'+91 90000 00000',
            'max_booking_days'=>30,'currency'=>'INR','cancel_free_hours'=>24,'cancel_charge_percent'=>20,
            'booking_buffer_minutes'=>60,'extra_hour_grace_minutes'=>30,'early_return_refund_percent'=>0,
            'commission_percent'=>10,'gps_provider_name'=>'AcmeTrack','gps_api_base_url'=>'https://api.acmetrack.example/v1',
            'gps_simulator_mode'=>'0','gps_overspeed_kmh'=>80,'gps_offline_minutes'=>60,'gps_customer_location_visible'=>'1',
            'gps_api_key'=>'super-secret-api-key','gps_webhook_secret'=>'super-secret-webhook',
        ])->assertRedirect();
        // Stored encrypted, decryptable server-side only
        $raw = PlatformSetting::where('key','gps_api_key_encrypted')->value('value');
        $this->assertNotSame('super-secret-api-key', $raw);
        $this->assertSame('super-secret-api-key', PlatformSetting::secret('gps_api_key_encrypted'));
        $this->assertArrayNotHasKey('gps_api_key_encrypted', PlatformSetting::publicSettings());
        // Guest homepage payload must not contain the secrets
        $html = $this->get('/')->assertOk()->getContent();
        $this->assertStringNotContainsString('super-secret-api-key', $html);
        $this->assertStringNotContainsString('super-secret-webhook', $html);
        // Blank fields on re-save keep the saved secrets
        $this->actingAs($this->admin())->put('/admin/settings', [
            'site_name'=>'RideFlow Rentals','support_email'=>'support@rideflow.example','max_booking_days'=>30,
            'currency'=>'INR','cancel_free_hours'=>24,'cancel_charge_percent'=>20,'booking_buffer_minutes'=>60,
            'extra_hour_grace_minutes'=>30,'early_return_refund_percent'=>0,'commission_percent'=>10,
            'gps_api_key'=>'','gps_webhook_secret'=>'',
        ]);
        $this->assertSame('super-secret-api-key', PlatformSetting::secret('gps_api_key_encrypted'));
    }

    public function test_fleet_map_and_bike_gps_are_tenant_isolated(): void {
        $a = $this->vendorA();
        $bikeB = $this->bike('KA05RF2003'); // SouthWheel Bengaluru
        $this->actingAs($a)->get('/panel/gps')->assertOk();
        $fleet = $this->actingAs($a)->getJson('/panel/gps/fleet-data')->assertOk()->json('fleet');
        $regs = collect($fleet)->pluck('registration_number');
        $this->assertTrue($regs->contains('MH12RF1001'));
        $this->assertFalse($regs->contains('KA05RF2003'));
        $this->actingAs($a)->get('/panel/gps/bikes/'.$bikeB->id)->assertNotFound();
        $this->actingAs($a)->post('/panel/gps/bikes/'.$bikeB->id.'/command',
            ['command'=>'immobilise','reason'=>'Not my bike','confirm'=>true])->assertNotFound();
        // Superadmin sees every store
        $all = $this->actingAs($this->admin())->getJson('/admin/gps/fleet-data')->assertOk()->json('fleet');
        $this->assertCount(Bike::count(), $all);
        $this->actingAs($this->admin())->get('/admin/gps/bikes/'.$bikeB->id)->assertOk();
        // Manager can view own store but delivery staff cannot open GPS at all
        $this->actingAs($this->manager())->get('/panel/gps')->assertOk();
        $staff = User::where('email','delivery@pune.rideflow.test')->first();
        $this->actingAs($staff)->get('/panel/gps')->assertForbidden();
    }

    public function test_immobilise_blocked_while_moving_and_audit_logged(): void {
        $shine = $this->bike('MH12RF1004'); // on trip, latest seeded speed 42 km/h
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$shine->id.'/command',
            ['command'=>'immobilise','reason'=>'Overdue risk','confirm'=>true])
            ->assertRedirect()->assertSessionHas('error');
        $this->assertFalse($shine->fresh()->is_immobilised);
        $cmd = GpsCommand::where('bike_id',$shine->id)->latest('id')->firstOrFail();
        $this->assertSame('blocked', $cmd->status);
        $this->assertSame($this->vendorA()->id, $cmd->requested_by);
        $this->assertSame(42.0, (float)$cmd->speed_at_command);
        $this->assertStringContainsString('moving', $cmd->provider_response);
    }

    public function test_immobilise_and_enable_parked_bike_with_reason_and_confirmation(): void {
        $bike = $this->bike('MH12RF1001'); // parked at store, speed 0
        // Reason + confirmation are mandatory
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'immobilise','reason'=>'','confirm'=>true])->assertSessionHasErrors('reason');
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'immobilise','reason'=>'Theft suspected'])->assertSessionHasErrors('confirm');
        $this->assertFalse($bike->fresh()->is_immobilised);
        // Manager is view-only
        $this->actingAs($this->manager())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'immobilise','reason'=>'Manager attempt','confirm'=>true])->assertForbidden();
        // Owning vendor can immobilise, then enable; both audit-logged
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'immobilise','reason'=>'Theft suspected near store','confirm'=>true])
            ->assertRedirect()->assertSessionHas('success');
        $this->assertTrue($bike->fresh()->is_immobilised);
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'enable','reason'=>'Bike recovered','confirm'=>true])->assertSessionHas('success');
        $this->assertFalse($bike->fresh()->is_immobilised);
        $log = GpsCommand::where('bike_id',$bike->id)->orderBy('id')->get();
        $this->assertCount(2, $log);
        $this->assertSame(['immobilise','enable'], $log->pluck('command')->all());
        $this->assertSame(['success','success'], $log->pluck('status')->all());
        // Superadmin can control any vendor's bike
        $bikeB = $this->bike('KA05RF2001'); // overdue, parked speed 0
        $this->actingAs($this->admin())->post('/admin/gps/bikes/'.$bikeB->id.'/command',
            ['command'=>'immobilise','reason'=>'Overdue recovery','confirm'=>true])->assertSessionHas('success');
        $this->assertTrue($bikeB->fresh()->is_immobilised);
    }

    public function test_provider_command_dispatch_uses_configured_api(): void {
        PlatformSetting::putMany(['gps_provider_name'=>'AcmeTrack',
            'gps_api_base_url'=>'https://api.acmetrack.example/v1','gps_simulator_mode'=>'0']);
        PlatformSetting::putSecret('gps_api_key_encrypted', 'provider-key');
        Http::fake(['api.acmetrack.example/*' => Http::response(['status'=>'queued'], 200)]);
        $bike = $this->bike('MH12RF1001');
        $this->actingAs($this->vendorA())->post('/panel/gps/bikes/'.$bike->id.'/command',
            ['command'=>'immobilise','reason'=>'Provider dispatch test','confirm'=>true])->assertSessionHas('success');
        Http::assertSent(fn($req) => $req->url() === 'https://api.acmetrack.example/v1/commands'
            && $req['device_id'] === $bike->gps_device_id
            && $req['command'] === 'immobilise'
            && $req->hasHeader('Authorization', 'Bearer provider-key'));
        $cmd = GpsCommand::where('bike_id',$bike->id)->latest('id')->firstOrFail();
        $this->assertSame('AcmeTrack', $cmd->provider);
        $this->assertSame('success', $cmd->status);
        $this->assertTrue($bike->fresh()->is_immobilised);
    }

    public function test_geofence_and_overspeed_alerts_created_on_ingest(): void {
        $gps = app(GpsService::class);
        $bike = $this->bike('MH12RF1005'); // KTM Duke, Pune store, 25 km geofence
        $before = GpsAlert::where('bike_id',$bike->id)->count();
        // ~40 km north of Koregaon Park at 95 km/h -> both alerts
        $gps->ingest($bike->load('store'), ['latitude'=>18.9000,'longitude'=>73.8939,
            'speed_kmh'=>95,'ignition'=>true,'source'=>'provider','recorded_at'=>now()]);
        $types = GpsAlert::where('bike_id',$bike->id)->pluck('type');
        $this->assertContains('overspeed', $types);
        $this->assertContains('geofence', $types);
        // Vendor + superadmin notified in-app
        $this->assertTrue($this->vendorA()->notifications()->where('type', \App\Notifications\GpsAlertNotification::class)->exists());
        $this->assertTrue($this->admin()->notifications()->where('type', \App\Notifications\GpsAlertNotification::class)->exists());
        // Dedupe: a second identical ingest does not spam new alerts
        $gps->ingest($bike, ['latitude'=>18.9100,'longitude'=>73.8939,'speed_kmh'=>96,
            'ignition'=>true,'source'=>'provider','recorded_at'=>now()]);
        $this->assertSame($before + 2, GpsAlert::where('bike_id',$bike->id)->count());
        // Alert list is tenant scoped; acknowledge works for owner only
        $alert = GpsAlert::where('bike_id',$bike->id)->where('type','geofence')->firstOrFail();
        $this->actingAs($this->vendorB())->post('/panel/gps/alerts/'.$alert->id.'/acknowledge')->assertNotFound();
        $this->actingAs($this->vendorA())->post('/panel/gps/alerts/'.$alert->id.'/acknowledge')->assertRedirect();
        $this->assertNotNull($alert->fresh()->acknowledged_at);
    }

    public function test_offline_and_overdue_sweep(): void {
        $gps = app(GpsService::class);
        // Seeded: Ola + Jawa offline >60 min, Access trip overdue.
        GpsAlert::query()->delete();
        $created = $gps->sweepAlerts();
        $this->assertGreaterThanOrEqual(2, $created['offline']);
        $this->assertSame(1, $created['overdue']);
        $overdue = GpsAlert::where('type','overdue')->firstOrFail();
        $this->assertSame('KA05RF2001', $overdue->bike->registration_number);
        $this->assertNotNull($overdue->map_url);
        // Second sweep is deduped
        $again = $gps->sweepAlerts();
        $this->assertSame(0, $again['offline'] + $again['overdue']);
    }

    public function test_simulator_tick_moves_on_trip_bikes_and_labels_source(): void {
        $shine = $this->bike('MH12RF1004');
        $before = GpsLocation::where('bike_id',$shine->id)->count();
        $this->artisan('rideflow:gps-simulate')->assertSuccessful();
        $latest = GpsLocation::where('bike_id',$shine->id)->latest('id')->firstOrFail();
        $this->assertSame($before + 1, GpsLocation::where('bike_id',$shine->id)->count());
        $this->assertSame('simulator', $latest->source);
        $this->assertGreaterThan(0, (float)$latest->speed_kmh);
        $this->assertTrue($latest->ignition);
        // Parked bike stays parked
        $parked = GpsLocation::where('bike_id',$this->bike('MH12RF1001')->id)->latest('id')->firstOrFail();
        $this->assertSame(0.0, (float)$parked->speed_kmh);
        $this->assertFalse($parked->ignition);
        // Fleet payload is flagged simulated until a provider is connected
        $this->actingAs($this->admin())->getJson('/admin/gps/fleet-data')->assertJson(['simulated'=>true]);
    }

    public function test_customer_sees_only_own_bike_location_during_trip(): void {
        $booking = Booking::where('booking_code','RFDEMO006')->firstOrFail(); // Demo Customer, on trip
        $res = $this->actingAs($this->customer())->getJson('/my/bookings/'.$booking->id.'/location')
            ->assertOk()->assertJson(['visible'=>true]);
        $this->assertNotNull($res->json('location.latitude'));
        $this->assertNotEmpty($res->json('trail'));
        // Another customer gets 404
        $priya = User::where('email','priya@rideflow.test')->first();
        $this->actingAs($priya)->getJson('/my/bookings/'.$booking->id.'/location')->assertNotFound();
        // Superadmin toggle off hides it
        PlatformSetting::putMany(['gps_customer_location_visible'=>'0']);
        $this->actingAs($this->customer())->getJson('/my/bookings/'.$booking->id.'/location')
            ->assertOk()->assertJson(['visible'=>false,'location'=>null]);
        // Not on trip -> hidden even when toggle on
        PlatformSetting::putMany(['gps_customer_location_visible'=>'1']);
        $confirmed = Booking::where('booking_code','RFDEMO001')->firstOrFail();
        $this->actingAs($this->customer())->getJson('/my/bookings/'.$confirmed->id.'/location')
            ->assertOk()->assertJson(['visible'=>false]);
    }

    public function test_seeded_gps_demo_state_reconciles(): void {
        $this->assertSame(31, Bike::whereNotNull('gps_device_id')->count()); // 17 bikes + 14 cars (phase 8)
        $this->assertNull($this->bike('TS09RF3005')->gps_device_id); // inactive, no device
        $fleet = collect(app(GpsService::class)->fleet(\App\Models\Store::pluck('id')->all()));
        $this->assertSame(1, $fleet->where('state','overdue')->count());
        $this->assertSame(2, $fleet->where('state','on_trip')->count());
        $this->assertSame(2, $fleet->where('state','offline')->count());
        $this->assertSame(1, $fleet->where('state','no_device')->count());
        $this->assertTrue($this->bike('TS09RF3003')->is_immobilised);
        // Route history is attached to the active trip booking
        $active = Booking::where('booking_code','RFDEMO006')->firstOrFail();
        $this->assertSame(9, GpsLocation::where('booking_id',$active->id)->count());
        // Re-seed stays idempotent for commands/alerts
        $cmds = GpsCommand::count(); $alerts = GpsAlert::count();
        $this->seed();
        $this->assertSame($cmds, GpsCommand::count());
        $this->assertSame($alerts, GpsAlert::count());
    }
}
