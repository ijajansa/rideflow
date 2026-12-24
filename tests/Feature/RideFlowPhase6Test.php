<?php
namespace Tests\Feature;
use App\Models\AuditLog;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\PushSubscription;
use App\Models\User;
use App\Services\ReportsService;
use App\Services\WebPushService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RideFlowPhase6Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email','superadmin@rideflow.test')->first(); }
    private function vendorA(): User { return User::where('email','vendor@deccanrides.test')->first(); }
    private function vendorB(): User { return User::where('email','vendor@southwheel.test')->first(); }
    private function customer(): User { return User::where('email','customer@rideflow.test')->first(); }
    private function bike(string $reg = 'MH12RF1001'): Bike { return Bike::where('registration_number',$reg)->firstOrFail(); }
    private function payload(array $over = []): array {
        return array_merge(['starts_at' => now()->addDays(20)->setTime(10,0)->format('Y-m-d H:i'),
            'ends_at' => now()->addDays(22)->setTime(10,0)->format('Y-m-d H:i'),
            'delivery_type' => 'pickup', 'payment_method' => 'test'], $over);
    }

    public function test_bookings_newest_first_customer_and_backend(): void {
        // Seeded created_at is staggered: RFWALK002 is the newest booking.
        $this->actingAs($this->admin())->get('/admin/bookings')
            ->assertInertia(fn (Assert $p) => $p->component('panel/bookings/index')
                ->where('bookings.data.0.booking_code', 'RFWALK002')
                ->where('bookings.data.1.booking_code', 'RFDEL002'));
        $this->actingAs($this->vendorA())->get('/panel/bookings')
            ->assertInertia(fn (Assert $p) => $p->where('bookings.data.0.booking_code', 'RFWALK002'));
        // Customer upcoming tab: newest created first (RFWALK002, then RFDEL001)
        $this->actingAs($this->customer())->get('/my/bookings?tab=upcoming')
            ->assertInertia(fn (Assert $p) => $p->component('customer/bookings')
                ->where('bookings.data.0.booking_code', 'RFWALK002')
                ->where('bookings.data.1.booking_code', 'RFDEL001'));
        // Trips + delivery queue descending too
        $this->actingAs($this->admin())->get('/admin/trips?filter=all')
            ->assertInertia(function (Assert $p) {
                $codes = collect($p->toArray()['props']['trips']['data'])->pluck('created_at')->all();
                $sorted = $codes; rsort($sorted);
                $this->assertSame($sorted, $codes);
            });
        $this->actingAs($this->admin())->get('/admin/deliveries?scope=all')
            ->assertInertia(function (Assert $p) {
                $times = collect($p->toArray()['props']['tasks']['data'])->pluck('scheduled_at')->all();
                $sorted = $times; rsort($sorted);
                $this->assertSame($sorted, $times);
            });
    }

    public function test_double_booking_prevented_sequential_double_submit_and_overlap(): void {
        $bike = $this->bike();
        // First submit succeeds
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload())
            ->assertRedirect()->assertSessionHas('booking_success');
        $this->assertSame(1, Booking::where('bike_id', $bike->id)
            ->where('starts_at', now()->addDays(20)->setTime(10,0))->count());
        // Exact double-submit (same customer, same window) is refused with a clear message
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload())
            ->assertSessionHasErrors(['starts_at' => 'Sorry — this bike was just booked for part of that window by another rider. Please pick different dates or another bike.']);
        // Overlapping booking by another customer also refused; still exactly one booking
        $priya = User::where('email','priya@rideflow.test')->first();
        $this->actingAs($priya)->post('/bikes/'.$bike->id.'/book',
            $this->payload(['starts_at' => now()->addDays(21)->setTime(9,0)->format('Y-m-d H:i'),
                            'ends_at' => now()->addDays(23)->setTime(9,0)->format('Y-m-d H:i')]))
            ->assertSessionHasErrors('starts_at');
        $this->assertSame(1, Booking::where('bike_id', $bike->id)->whereIn('status', Booking::BLOCKING)
            ->where('starts_at', '<', now()->addDays(23))->where('ends_at', '>', now()->addDays(20))->count());
        // A non-overlapping window after the buffer still books fine
        $this->actingAs($priya)->post('/bikes/'.$bike->id.'/book',
            $this->payload(['starts_at' => now()->addDays(22)->setTime(12,0)->format('Y-m-d H:i'),
                            'ends_at' => now()->addDays(23)->setTime(12,0)->format('Y-m-d H:i')]))
            ->assertRedirect()->assertSessionHas('booking_success');
    }

    public function test_success_popup_flash_payload(): void {
        $bike = $this->bike('MH12RF1003');
        $response = $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload());
        $booking = Booking::latest('id')->first();
        $response->assertRedirect('/my/bookings/'.$booking->id)
            ->assertSessionHas('booking_success', fn ($v) =>
                $v['booking_id'] === $booking->id
                && $v['booking_code'] === $booking->booking_code
                && $v['status'] === 'pending'
                && $v['documents_verified'] === true
                && $v['bike'] === $bike->name);
        // The booking page receives it as the bookingSuccess shared prop
        $this->actingAs($this->customer())->get('/my/bookings/'.$booking->id)
            ->assertInertia(fn (Assert $p) => $p->component('customer/booking-detail')
                ->where('bookingSuccess.booking_code', $booking->booking_code));
    }

    public function test_new_booking_notifies_superadmin_vendor_and_customer(): void {
        $bike = $this->bike('MH12RF1003'); // Pune / Deccan Rides
        $before = fn (User $u) => $u->notifications()->count();
        [$a0, $v0, $c0, $b0] = [$before($this->admin()), $before($this->vendorA()), $before($this->customer()), $before($this->vendorB())];
        $this->actingAs($this->customer())->post('/bikes/'.$bike->id.'/book', $this->payload());
        $booking = Booking::latest('id')->first();
        $this->assertSame($a0 + 1, $before($this->admin()->fresh()), 'superadmin gets new-booking notification');
        $this->assertSame($v0 + 1, $before($this->vendorA()->fresh()), 'owning vendor gets new-booking notification');
        $this->assertSame($c0 + 1, $before($this->customer()->fresh()), 'customer gets pending notification');
        $this->assertSame($b0, $before($this->vendorB()->fresh()), 'other vendor is NOT notified');
        $staffNote = $this->admin()->notifications()->latest()->first();
        $this->assertSame('new_booking', $staffNote->data['event']);
        $this->assertSame($booking->booking_code, $staffNote->data['booking_code']);
        // Audit log recorded the creation
        $this->assertTrue(AuditLog::where('action', 'booking.created')->where('booking_id', $booking->id)->exists());
    }

    public function test_dashboard_new_bookings_polling_since_and_tenant_scope(): void {
        // Baseline call: no bookings, just server_time
        $baseline = $this->actingAs($this->vendorA())->getJson('/panel/new-bookings')->assertOk()
            ->assertJson(['bookings' => []])->json('server_time');
        $this->assertNotEmpty($baseline);
        // Customer books a Pune bike after the baseline
        $since = now()->subMinute()->toIso8601String();
        $this->actingAs($this->customer())->post('/bikes/'.$this->bike('MH12RF1003')->id.'/book', $this->payload());
        $booking = Booking::latest('id')->first();
        // Owning vendor + superadmin see it; other vendor does not
        $this->actingAs($this->vendorA())->getJson('/panel/new-bookings?since='.urlencode($since))
            ->assertOk()->assertJsonPath('bookings.0.booking_code', $booking->booking_code)
            ->assertJsonPath('bookings.0.customer', 'Demo Customer')
            ->assertJsonPath('bookings.0.url', '/panel/bookings/'.$booking->id);
        $this->actingAs($this->admin())->getJson('/admin/new-bookings?since='.urlencode($since))
            ->assertOk()->assertJsonPath('bookings.0.url', '/admin/bookings/'.$booking->id);
        $this->actingAs($this->vendorB())->getJson('/panel/new-bookings?since='.urlencode($since))
            ->assertOk()->assertJson(['bookings' => []]);
        // Nothing new since a future timestamp; customers cannot poll
        $this->actingAs($this->vendorA())->getJson('/panel/new-bookings?since='.urlencode(now()->addHour()->toIso8601String()))
            ->assertOk()->assertJson(['bookings' => []]);
        $this->actingAs($this->customer())->getJson('/panel/new-bookings')->assertForbidden();
    }

    public function test_web_push_subscription_and_vapid_delivery_structure(): void {
        [$public, $private] = WebPushService::generateKeys();
        config(['services.webpush.public_key' => $public, 'services.webpush.private_key' => $private,
                'services.webpush.subject' => 'mailto:support@rideflow.test']);
        // A real subscriber key pair (as a browser would generate)
        [$subPublic] = WebPushService::generateKeys();
        $this->actingAs($this->vendorA())->postJson('/push/subscriptions', [
            'endpoint' => 'https://push.example.test/send/abc123',
            'keys' => ['p256dh' => $subPublic, 'auth' => WebPushService::b64url(random_bytes(16))],
        ])->assertOk()->assertJson(['ok' => true]);
        $this->assertSame(1, PushSubscription::where('user_id', $this->vendorA()->id)->count());
        // Customers cannot subscribe for staff alerts
        $this->actingAs($this->customer())->postJson('/push/subscriptions', [
            'endpoint' => 'https://push.example.test/send/xyz',
            'keys' => ['p256dh' => $subPublic, 'auth' => WebPushService::b64url(random_bytes(16))],
        ])->assertForbidden();

        Http::fake(['push.example.test/*' => Http::sequence()->push('', 201)->push('', 410)]);
        $sent = app(WebPushService::class)->sendToUser($this->vendorA(), [
            'title' => 'New booking · RFTEST', 'body' => 'Demo Customer booked Honda Shine',
            'url' => '/panel/bookings/1', 'tag' => 'rideflow-booking-1',
        ]);
        $this->assertSame(1, $sent);
        Http::assertSent(function ($request) use ($public) {
            $auth = $request->header('Authorization')[0] ?? '';
            // VAPID header carries a 3-part ES256 JWT + the public key
            $jwt = preg_match('/vapid t=([\w\-]+\.[\w\-]+\.[\w\-]+), k=(.+)/', $auth, $m) ? $m[1] : null;
            return $jwt && $m[2] === $public
                && ($request->header('Content-Encoding')[0] ?? '') === 'aes128gcm'
                && strlen($request->body()) > 100; // salt+rs+keyid+ephemeral key+ciphertext+tag
        });
        // Gone subscription (410, second response in the sequence) is cleaned up
        app(WebPushService::class)->sendToUser($this->vendorA(), ['title' => 'x']);
        $this->assertSame(0, PushSubscription::where('user_id', $this->vendorA()->id)->count());
        // Without keys the service is a safe no-op
        config(['services.webpush.public_key' => null, 'services.webpush.private_key' => null]);
        $this->assertFalse(app(WebPushService::class)->configured());
        $this->assertSame(0, app(WebPushService::class)->sendToUser($this->vendorA(), ['title' => 'x']));
    }

    public function test_reports_math_and_tenant_isolation(): void {
        $svc = app(ReportsService::class);
        $from = now()->subDays(29)->startOfDay(); $to = now()->endOfDay();
        $platform = $svc->hub(null, $from, $to);
        $deccanIds = $this->vendorA()->manageableStoreIds();
        $deccan = $svc->hub($deccanIds, $from, $to);
        $south = $svc->hub($this->vendorB()->manageableStoreIds(), $from, $to);

        // Platform = sum of both vendors (bookings + revenue reconcile)
        $this->assertSame($platform['totals']['bookings'],
            $deccan['totals']['bookings'] + $south['totals']['bookings']);
        $this->assertEqualsWithDelta($platform['totals']['revenue'],
            $deccan['totals']['revenue'] + $south['totals']['revenue'], 0.01);
        // Trend sums to the same revenue; 30 daily points
        $this->assertCount(30, $platform['revenue_trend']);
        $this->assertEqualsWithDelta($platform['totals']['revenue'],
            collect($platform['revenue_trend'])->sum('revenue'), 0.01);
        // By-status/source/store/category counts all sum to total bookings
        foreach (['by_status','by_source','by_store','by_category'] as $key) {
            $this->assertSame($platform['totals']['bookings'],
                collect($platform[$key])->sum('bookings'), $key);
        }
        // Vendor report only contains own stores; utilisation only own bikes
        $this->assertTrue(collect($deccan['by_store'])->every(fn ($r) => str_contains($r['label'], 'Deccan')));
        $this->assertTrue(collect($deccan['utilisation'])->every(fn ($u) => $u['city'] === 'Pune'));
        $this->assertTrue(collect($deccan['utilisation'])->every(fn ($u) => $u['utilisation_percent'] <= 100));
        // Rahul's pending booking (unverified docs, created 26h ago) is in doc-aging;
        // Priya's pending booking has verified docs so it is not counted here.
        $this->assertGreaterThanOrEqual(1, $platform['totals']['pending_verification']);
        $this->assertGreaterThanOrEqual(1, $platform['doc_aging']['1_to_3_days']);
        // GPS summary reconciles with seeded alerts in range
        $this->assertSame($platform['totals']['gps_alerts'],
            collect($platform['gps_by_type'])->sum('total'));
        // Pages + CSV export, manager blocked
        $this->actingAs($this->admin())->get('/admin/reports')
            ->assertInertia(fn (Assert $p) => $p->component('panel/reports/index')->where('isAdmin', true));
        $this->actingAs($this->vendorA())->get('/panel/reports')->assertOk();
        $manager = User::where('email','manager@pune.rideflow.test')->first();
        $this->actingAs($manager)->get('/panel/reports')->assertForbidden();
        $csv = $this->actingAs($this->vendorA())->get('/panel/reports/export?type=bookings')->assertOk()
            ->assertHeader('Content-Type', 'text/csv; charset=UTF-8')->getContent();
        $this->assertStringContainsString('RFWALK002', $csv);
        $this->assertStringNotContainsString('RFDEL002', $csv); // Bengaluru booking not in Deccan export
    }

    public function test_audit_log_key_actions(): void {
        // Verify + confirm Rahul's pending booking as vendor
        $booking = Booking::where('booking_code', 'RFDEMO010')->first();
        foreach ($booking->customer->documents as $doc) {
            $this->actingAs($this->vendorA())
                ->post("/panel/bookings/{$booking->id}/documents/{$doc->id}/verify")->assertRedirect();
        }
        $this->actingAs($this->vendorA())->post("/panel/bookings/{$booking->id}/confirm")->assertRedirect();
        $this->assertSame(2, AuditLog::where('action', 'document.verified')->where('booking_id', $booking->id)->count());
        $this->assertTrue(AuditLog::where('action', 'booking.confirmed')->where('booking_id', $booking->id)
            ->where('user_id', $this->vendorA()->id)->exists());
        // Settlement approval
        $returned = Booking::where('booking_code', 'RFDEMO007')->first();
        $this->actingAs($this->vendorB())->post("/panel/bookings/{$returned->id}/settlement/approve",
            ['method' => 'upi'])->assertRedirect();
        $this->assertTrue(AuditLog::where('action', 'settlement.approved')->where('booking_id', $returned->id)->exists());
        // Immobilise (parked bike) + payout
        $jawa = $this->bike('TS09RF3003');
        $this->actingAs($this->vendorB())->post("/panel/gps/bikes/{$jawa->id}/command",
            ['command' => 'enable', 'reason' => 'Workshop work finished', 'confirm' => true])->assertRedirect();
        $this->assertTrue(AuditLog::where('action', 'bike.enable')->where('subject_id', $jawa->id)->exists());
        $vendor = \App\Models\Vendor::where('slug', 'deccan-rides')->first();
        $this->actingAs($this->admin())->post('/admin/earnings/payouts', [
            'vendor_id' => $vendor->id, 'amount' => 100, 'method' => 'upi',
            'paid_at' => today()->toDateString()])->assertRedirect();
        $this->assertTrue(AuditLog::where('action', 'payout.recorded')->where('vendor_id', $vendor->id)->exists());
    }

    public function test_remove_demo_dry_run_and_force_guards(): void {
        $demoCount = User::whereIn('email', \App\Console\Commands\RemoveDemoCommand::DEMO_EMAILS)->count();
        $this->assertGreaterThan(0, $demoCount);
        // Dry-run deletes nothing
        $this->artisan('rideflow:remove-demo')->assertExitCode(0)
            ->expectsOutputToContain('DRY-RUN');
        $this->assertSame($demoCount, User::whereIn('email', \App\Console\Commands\RemoveDemoCommand::DEMO_EMAILS)->count());
        $this->assertTrue(Booking::where('booking_code', 'RFDEMO001')->exists());
        // --force without a real superadmin refuses
        $this->artisan('rideflow:remove-demo', ['--force' => true])->assertExitCode(1);
        $this->assertTrue(Booking::where('booking_code', 'RFDEMO001')->exists());
        // With a real superadmin, --force removes demo data but keeps categories/settings
        User::create(['name' => 'Real Owner', 'email' => 'owner@real.example', 'role' => 'superadmin',
            'status' => 'active', 'password' => bcrypt('a-strong-password')]);
        $this->artisan('rideflow:remove-demo', ['--force' => true])->assertExitCode(0);
        $this->assertSame(0, User::whereIn('email', \App\Console\Commands\RemoveDemoCommand::DEMO_EMAILS)->count());
        $this->assertSame(0, Booking::count());
        $this->assertSame(0, Bike::count());
        $this->assertGreaterThan(0, \App\Models\BikeCategory::count(), 'categories/pricing kept');
        $this->assertTrue(User::where('email', 'owner@real.example')->exists());
        $this->assertTrue(AuditLog::where('action', 'demo.removed')->exists());
    }

    public function test_sitemap_robots_and_city_landing_pages(): void {
        $sitemap = $this->get('/sitemap.xml')->assertOk()
            ->assertHeader('Content-Type', 'application/xml')->getContent();
        $this->assertStringContainsString('/bike-rental/pune', $sitemap);
        $this->assertStringContainsString('/bike-rental/bengaluru', $sitemap);
        $this->assertStringContainsString('/bike-rental/hyderabad', $sitemap);
        $this->assertStringContainsString('/bikes/'.$this->bike()->id, $sitemap);
        $robots = $this->get('/robots.txt')->assertOk()->getContent();
        $this->assertStringContainsString('Disallow: /admin', $robots);
        $this->assertStringContainsString('Sitemap:', $robots);
        foreach (['pune' => 'Pune', 'bengaluru' => 'Bengaluru', 'hyderabad' => 'Hyderabad'] as $slug => $city) {
            $this->get('/bike-rental/'.$slug)
                ->assertInertia(fn (Assert $p) => $p->component('public/city')
                    ->where('city', $city)->has('faqs', 5)->has('bikes.data'));
        }
        $this->get('/bike-rental/atlantis')->assertNotFound();
        // City page only lists that city's bikes
        $this->get('/bike-rental/pune')->assertInertia(function (Assert $p) {
            $cities = collect($p->toArray()['props']['bikes']['data'])->pluck('store.city')->unique()->all();
            $this->assertSame(['Pune'], $cities);
        });
    }

    public function test_security_headers_error_pages_and_pwa_assets(): void {
        $this->get('/')->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $this->get('/no-such-page')->assertNotFound()
            ->assertInertia(fn (Assert $p) => $p->component('errors/error')->where('status', 404));
        $this->actingAs($this->customer())->get('/admin')->assertForbidden();
        $this->assertFileExists(public_path('manifest.webmanifest'));
        $this->assertFileExists(public_path('sw.js'));
        $manifest = json_decode(file_get_contents(public_path('manifest.webmanifest')), true);
        $this->assertSame('RideFlow Rentals', $manifest['name']);
        $this->assertNotEmpty($manifest['icons']);
        $this->assertStringContainsString('addEventListener(\'push\'', file_get_contents(public_path('sw.js')));
    }

    public function test_health_and_backup_commands(): void {
        $this->artisan('rideflow:health')->assertExitCode(0)
            ->expectsOutputToContain('Health check passed');
        $dir = storage_path('app/backups-test');
        $this->artisan('rideflow:backup', ['--path' => $dir])->assertExitCode(0);
        $files = glob($dir.'/rideflow-*');
        $this->assertNotEmpty($files, 'backup file written');
        foreach ($files as $f) unlink($f);
        @rmdir($dir);
        $this->artisan('rideflow:vapid-keys')->assertExitCode(0)
            ->expectsOutputToContain('VAPID_PUBLIC_KEY=');
    }

    public function test_seeder_idempotent_phase6(): void {
        $bookings = Booking::count();
        $audit = AuditLog::count();
        $this->seed();
        $this->assertSame($bookings, Booking::count());
        $this->assertSame($audit, AuditLog::count());
        // Newest-first seed order survives re-seed
        $this->assertSame('RFWALK002', Booking::newestFirst()->first()->booking_code);
    }
}
