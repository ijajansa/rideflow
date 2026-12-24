<?php
namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\PlatformSetting;
use App\Models\SaleDeal;
use App\Models\SaleFavourite;
use App\Models\SaleListing;
use App\Models\SaleOffer;
use App\Models\SaleReport;
use App\Models\SaleReview;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RideFlowPhase9Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function admin(): User { return User::where('email', 'superadmin@rideflow.test')->firstOrFail(); }
    private function vendor(): User { return User::where('email', 'vendor@deccanrides.test')->firstOrFail(); }
    private function customer(): User { return User::where('email', 'customer@rideflow.test')->firstOrFail(); }
    private function priya(): User { return User::where('email', 'priya@rideflow.test')->firstOrFail(); }
    private function sellerPune(): User { return User::where('email', 'seller.pune@rideflow.test')->firstOrFail(); }
    private function classic(): SaleListing {
        return SaleListing::where('brand', 'Royal Enfield')->where('model', 'Classic 350')->firstOrFail();
    }
    private function listingPayload(array $over = []): array {
        return array_merge([
            'vehicle_type' => 'bike', 'brand' => 'KTM', 'model' => 'Duke 200', 'variant' => 'ABS',
            'year' => 2022, 'km_driven' => 15000, 'fuel' => 'petrol', 'transmission' => 'manual',
            'owners_count' => 1, 'registration_city' => 'Pune', 'registration_state' => 'Maharashtra',
            'insurance_valid_until' => now()->addMonths(6)->toDateString(),
            'expected_price' => 145000, 'negotiable' => true,
            'description' => 'Mint condition, serviced on time.',
            'city' => 'Pune', 'area' => 'Baner', 'contact_preference' => 'both',
            'submit_action' => 'publish',
        ], $over);
    }

    public function test_seeded_marketplace_reconciles_and_idempotent(): void {
        $this->assertSame(12, SaleListing::count());
        $this->assertSame(7, SaleListing::where('vehicle_type', 'bike')->count());
        $this->assertSame(5, SaleListing::where('vehicle_type', 'car')->count());
        $this->assertSame(9, SaleListing::live()->count());
        $this->assertSame(1, SaleListing::where('status', 'pending_approval')->count());
        $this->assertSame(1, SaleListing::where('status', 'sold')->count());
        $deal = SaleDeal::firstOrFail();
        $this->assertSame('completed', $deal->status);
        $this->assertSame(132000.0, (float) $deal->final_price);
        $this->assertSame(2, SaleReview::where('sale_deal_id', $deal->id)->count());
        $this->assertSame(3, SaleFavourite::count());
        $this->assertGreaterThanOrEqual(3, SaleOffer::count());
        $this->seed(); // idempotent re-seed
        $this->assertSame(12, SaleListing::count());
        $this->assertSame(1, SaleDeal::count());
        $this->assertSame(3, SaleFavourite::count());
    }

    public function test_public_browsing_filters_and_phone_masking(): void {
        $this->get('/buy?vehicle=bike')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('public/marketplace')
                ->where('stats.live_bikes', 5)->where('stats.live_cars', 4));
        $this->get('/buy?vehicle=car&city=Pune&max_price=1400000')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->where('listings.total', 1));
        $classic = $this->classic();
        $this->get('/buy/' . $classic->id)->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('public/listing')
                ->where('listing.seller.phone', null)
                ->where('listing.seller.phone_masked', '+91 ••••• 55555')
                ->where('canOffer', false));
        // Buyer with an offer sees the real phone.
        $this->actingAs($this->customer())->get('/buy/' . $classic->id)->assertOk()
            ->assertInertia(fn(Assert $p) => $p->where('listing.seller.phone', '+91 98220 55555'));
        // Pending listing hidden from public.
        $pending = SaleListing::where('status', 'pending_approval')->firstOrFail();
        $this->get('/buy/' . $pending->id)->assertNotFound();
    }

    public function test_listing_lifecycle_moderation_and_auto_approve(): void {
        // Default: publish -> pending approval; superadmin approves -> live.
        $this->actingAs($this->priya())->post('/sell', $this->listingPayload())->assertRedirect('/my/listings');
        $listing = SaleListing::where('brand', 'KTM')->firstOrFail();
        $this->assertSame('pending_approval', $listing->status);
        $this->actingAs($this->vendor())->post('/admin/marketplace/listings/' . $listing->id . '/approve')->assertForbidden();
        $this->actingAs($this->admin())->post('/admin/marketplace/listings/' . $listing->id . '/approve')->assertRedirect();
        $this->assertSame('live', $listing->fresh()->status);
        $this->assertNotNull($listing->fresh()->expires_at);
        // Reject with reason.
        $this->actingAs($this->priya())->post('/sell', $this->listingPayload(['model' => 'Duke 390']))
            ->assertRedirect('/my/listings');
        $second = SaleListing::where('model', 'Duke 390')->firstOrFail();
        $this->actingAs($this->admin())
            ->post('/admin/marketplace/listings/' . $second->id . '/reject', ['reason' => 'Photos unclear'])
            ->assertRedirect();
        $this->assertSame('rejected', $second->fresh()->status);
        $this->assertSame('Photos unclear', $second->fresh()->rejection_reason);
        // Auto-approve setting: publish goes straight live.
        PlatformSetting::putMany(['marketplace_auto_approve' => '1']);
        $this->actingAs($this->priya())->post('/sell', $this->listingPayload(['model' => 'RC 200']))
            ->assertRedirect('/my/listings');
        $this->assertSame('live', SaleListing::where('model', 'RC 200')->firstOrFail()->status);
        // Draft stays draft; spam blocked.
        $this->actingAs($this->priya())->post('/sell', $this->listingPayload(['model' => 'Draft Bike', 'submit_action' => 'draft']))
            ->assertRedirect('/my/listings');
        $this->assertSame('draft', SaleListing::where('model', 'Draft Bike')->firstOrFail()->status);
        $this->actingAs($this->priya())->post('/sell', $this->listingPayload([
            'model' => 'Spam Bike', 'description' => 'Call me whatsapp me 9822012345']))
            ->assertSessionHasErrors('description');
    }

    public function test_offer_counter_accept_deal_and_sold_sync(): void {
        Notification::fake();
        $creta = SaleListing::where('model', 'Creta')->firstOrFail();
        // Priya already has pending offer on Creta; duplicate open negotiation blocked.
        $this->actingAs($this->priya())->post('/buy/' . $creta->id . '/offers', ['amount' => 1230000])
            ->assertSessionHasErrors('amount');
        // Seller counters, buyer accepts counter -> deal at counter price.
        $offer = SaleOffer::where('sale_listing_id', $creta->id)->where('buyer_id', $this->priya()->id)->firstOrFail();
        $this->actingAs($this->sellerPune())->post('/my/offers/' . $offer->id . '/counter',
            ['amount' => 1260000, 'message' => 'Best price'])->assertRedirect();
        $this->assertSame('countered', $offer->fresh()->status);
        $this->actingAs($this->priya())->post('/my/offers/' . $offer->id . '/accept-counter')
            ->assertRedirect();
        $deal = SaleDeal::where('sale_offer_id', $offer->id)->firstOrFail();
        $this->assertSame(1260000.0, (float) $deal->final_price);
        $this->assertSame('accepted', $deal->status);
        // Meeting + token + both confirm -> completed + listing sold.
        $this->actingAs($this->priya())->post('/my/deals/' . $deal->id . '/meeting',
            ['meeting_at' => now()->addDay()->format('Y-m-d H:i'), 'meeting_location' => 'Aundh, Pune'])->assertRedirect();
        $this->actingAs($this->priya())->post('/my/deals/' . $deal->id . '/token', ['token_amount' => 25000])->assertRedirect();
        $this->actingAs($this->priya())->post('/my/deals/' . $deal->id . '/confirm-complete')->assertRedirect();
        $this->assertSame('token_recorded', $deal->fresh()->status);
        $this->actingAs($this->sellerPune())->post('/my/deals/' . $deal->id . '/confirm-complete')->assertRedirect();
        $this->assertSame('completed', $deal->fresh()->status);
        $this->assertSame('sold', $creta->fresh()->status);
        // Review after completion.
        $this->actingAs($this->priya())->post('/my/deals/' . $deal->id . '/review',
            ['rating' => 5, 'comment' => 'Great seller'])->assertRedirect();
        $this->assertDatabaseHas('sale_reviews', ['sale_deal_id' => $deal->id, 'rating' => 5]);
        // No offers on sold listing.
        $this->actingAs($this->customer())->post('/buy/' . $creta->id . '/offers', ['amount' => 1200000])
            ->assertSessionHasErrors('amount');
    }

    public function test_seller_accepts_offer_and_other_offers_close(): void {
        $classic = $this->classic();
        // Another buyer offers too.
        $this->actingAs($this->priya())->post('/buy/' . $classic->id . '/offers', ['amount' => 155000])
            ->assertRedirect('/my/offers?tab=sent');
        $priyaOffer = SaleOffer::where('sale_listing_id', $classic->id)->where('buyer_id', $this->priya()->id)->firstOrFail();
        $this->actingAs($this->sellerPune())->post('/my/offers/' . $priyaOffer->id . '/accept')->assertRedirect();
        $deal = SaleDeal::where('sale_offer_id', $priyaOffer->id)->firstOrFail();
        $this->assertSame(155000.0, (float) $deal->final_price);
        $customerOffer = SaleOffer::where('sale_listing_id', $classic->id)->where('buyer_id', $this->customer()->id)->firstOrFail();
        $this->assertSame('rejected', $customerOffer->fresh()->status);
        // Cancel deal -> listing live again.
        $this->actingAs($this->priya())->post('/my/deals/' . $deal->id . '/cancel', ['reason' => 'Changed mind'])->assertRedirect();
        $this->assertSame('cancelled', $deal->fresh()->status);
        $this->assertSame('live', $classic->fresh()->status);
    }

    public function test_favourites_report_block_chat_and_isolation(): void {
        $classic = $this->classic();
        $this->actingAs($this->customer())->post('/buy/' . $classic->id . '/favourite')->assertRedirect();
        $this->assertDatabaseHas('sale_favourites', ['user_id' => $this->customer()->id, 'sale_listing_id' => $classic->id]);
        $this->actingAs($this->customer())->post('/buy/' . $classic->id . '/favourite')->assertRedirect();
        $this->assertDatabaseMissing('sale_favourites', ['user_id' => $this->customer()->id, 'sale_listing_id' => $classic->id]);
        // Report.
        $this->actingAs($this->priya())->post('/buy/' . $classic->id . '/report',
            ['reason' => 'spam', 'details' => 'Looks fake'])->assertRedirect();
        $this->assertSame(1, SaleReport::where('sale_listing_id', $classic->id)->count());
        // Chat: start, send, polling page loads, other user cannot see.
        $this->actingAs($this->priya())->post('/buy/' . $classic->id . '/chat')->assertRedirect();
        $conv = Conversation::where('sale_listing_id', $classic->id)->where('buyer_id', $this->priya()->id)->firstOrFail();
        $this->actingAs($this->priya())->post('/my/chats/' . $conv->id . '/messages', ['body' => 'Is it available?'])->assertRedirect();
        $this->assertSame(1, Message::where('conversation_id', $conv->id)->count());
        $this->actingAs($this->customer())->get('/my/chats/' . $conv->id)->assertNotFound();
        // Seller isolation: cannot edit/accept others' listings/offers.
        $this->actingAs($this->priya())->get('/my/listings/' . $classic->id . '/edit')->assertNotFound();
        $offer = SaleOffer::where('sale_listing_id', $classic->id)->firstOrFail();
        $this->actingAs($this->priya())->post('/my/offers/' . $offer->id . '/accept')->assertNotFound();
        // Block: seller blocks customer -> customer cannot offer/chat on seller listings.
        $customerConv = Conversation::where('sale_listing_id', $classic->id)->where('buyer_id', $this->customer()->id)->firstOrFail();
        $this->actingAs($this->sellerPune())->post('/my/chats/' . $customerConv->id . '/block')->assertRedirect('/my/chats');
        $this->assertTrue(UserBlock::existsBetween($this->sellerPune()->id, $this->customer()->id));
        $activa = SaleListing::where('model', 'Activa 6G')->firstOrFail();
        $this->actingAs($this->customer())->post('/buy/' . $activa->id . '/offers', ['amount' => 60000])->assertForbidden();
    }

    public function test_expiry_renew_mark_sold_and_backend_moderation(): void {
        $city = SaleListing::where('model', 'City')->firstOrFail();
        $this->assertSame('expired', $city->status);
        $this->actingAs($this->sellerPune())->post('/my/listings/' . $city->id . '/renew')->assertRedirect();
        // Renew of expired goes through publish -> pending (auto-approve off).
        $this->assertSame('pending_approval', $city->fresh()->status);
        $this->actingAs($this->admin())->post('/admin/marketplace/listings/' . $city->id . '/approve')->assertRedirect();
        $this->assertSame('live', $city->fresh()->status);
        // Featured + fee recording.
        $this->actingAs($this->admin())->post('/admin/marketplace/listings/' . $city->id . '/feature')->assertRedirect();
        $this->assertTrue((bool) $city->fresh()->featured);
        $this->assertSame('due', $city->fresh()->featured_fee_status);
        $this->actingAs($this->admin())->post('/admin/marketplace/listings/' . $city->id . '/fee', ['type' => 'featured'])->assertRedirect();
        $this->assertSame('paid', $city->fresh()->featured_fee_status);
        // Mark sold closes open offers.
        $activa = SaleListing::where('model', 'Activa 6G')->firstOrFail();
        $this->actingAs($this->priya())->post('/buy/' . $activa->id . '/offers', ['amount' => 62000])->assertRedirect();
        $this->actingAs($this->sellerPune())->post('/my/listings/' . $activa->id . '/mark-sold')->assertRedirect();
        $this->assertSame('sold', $activa->fresh()->status);
        $this->assertSame('rejected', SaleOffer::where('sale_listing_id', $activa->id)->firstOrFail()->status);
        // Expiry command.
        $swift = SaleListing::where('model', 'Swift')->firstOrFail();
        $swift->update(['expires_at' => now()->subHour()]);
        $this->artisan('rideflow:expire-marketplace')->assertExitCode(0);
        $this->assertSame('expired', $swift->fresh()->status);
        // Backend page + vendor scope.
        $this->actingAs($this->admin())->get('/admin/marketplace')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('panel/marketplace')->where('isSuperadmin', true));
        $this->actingAs($this->vendor())->get('/panel/marketplace')->assertOk()
            ->assertInertia(fn(Assert $p) => $p->component('panel/marketplace')->where('isSuperadmin', false));
    }
}
