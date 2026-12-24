<?php
namespace App\Http\Controllers;

use App\Events\DealUpdated;
use App\Events\MessagesRead;
use App\Models\AuditLog;
use App\Models\Conversation;
use App\Models\PlatformSetting;
use App\Models\SaleDeal;
use App\Models\SaleFavourite;
use App\Models\SaleListing;
use App\Models\SaleOffer;
use App\Models\SaleReport;
use App\Models\SaleReview;
use App\Models\User;
use App\Models\UserBlock;
use App\Services\MarketplaceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Phase 9 buy/sell marketplace (OLX-style): public browsing, sell listings,
 * offers/counters, deal closing, favourites, reports, Reverb socket chat
 * with polling fallback. Frontend account pages only.
 */
class MarketplaceController extends Controller {
    public function __construct(private MarketplaceService $market) {}

    private function card(SaleListing $l, ?User $viewer): array {
        $data = $l->toArray();
        $data['seller'] = $l->seller ? ['id' => $l->seller->id, 'name' => $l->seller->name, 'city' => $l->seller->city] : null;
        $data['is_favourite'] = $viewer
            ? SaleFavourite::where('user_id', $viewer->id)->where('sale_listing_id', $l->id)->exists() : false;
        return $data;
    }

    // ---------- Public browsing ----------
    public function index(Request $r) {
        $vehicle = in_array($r->vehicle, ['bike', 'car'], true) ? $r->vehicle : 'bike';
        $listings = SaleListing::live()->where('vehicle_type', $vehicle)
            ->with(['photos', 'seller:id,name,city'])
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('brand', 'like', '%' . $r->q . '%')->orWhere('model', 'like', '%' . $r->q . '%')
                ->orWhere('variant', 'like', '%' . $r->q . '%')->orWhere('city', 'like', '%' . $r->q . '%')))
            ->when($r->filled('city'), fn($q) => $q->where('city', $r->city))
            ->when($r->filled('brand'), fn($q) => $q->where('brand', $r->brand))
            ->when($r->filled('min_price'), fn($q) => $q->where('expected_price', '>=', (float) $r->min_price))
            ->when($r->filled('max_price'), fn($q) => $q->where('expected_price', '<=', (float) $r->max_price))
            ->when($r->filled('year_min'), fn($q) => $q->where('year', '>=', (int) $r->year_min))
            ->when($r->filled('km_max'), fn($q) => $q->where('km_driven', '<=', (int) $r->km_max))
            ->when($r->filled('fuel'), fn($q) => $q->where('fuel', $r->fuel))
            ->when($r->filled('owners'), fn($q) => $q->where('owners_count', '<=', (int) $r->owners))
            ->orderByDesc('featured')
            ->when($r->sort === 'price_low', fn($q) => $q->orderBy('expected_price'))
            ->when($r->sort === 'price_high', fn($q) => $q->orderByDesc('expected_price'))
            ->when(!in_array($r->sort, ['price_low', 'price_high'], true), fn($q) => $q->latest())
            ->paginate(12)->withQueryString();
        $listings->getCollection()->transform(fn($l) => $this->card($l, $r->user()));
        return Inertia::render('public/marketplace', [
            'listings' => $listings,
            'filters' => array_merge(['vehicle' => $vehicle], $r->only(['q', 'city', 'brand', 'min_price', 'max_price', 'year_min', 'km_max', 'fuel', 'owners', 'sort'])),
            'cities' => SaleListing::live()->distinct()->orderBy('city')->pluck('city'),
            'brands' => SaleListing::live()->where('vehicle_type', $vehicle)->distinct()->orderBy('brand')->pluck('brand'),
            'stats' => [
                'live_bikes' => SaleListing::live()->where('vehicle_type', 'bike')->count(),
                'live_cars' => SaleListing::live()->where('vehicle_type', 'car')->count(),
                'sold' => SaleListing::where('status', 'sold')->count(),
            ],
        ]);
    }

    public function show(Request $r, SaleListing $listing) {
        $viewer = $r->user();
        abort_unless($listing->isLive() || $listing->status === 'sold'
            || ($viewer && ($viewer->id === $listing->seller_id || $viewer->role === 'superadmin')), 404);
        if ($listing->isLive() && (!$viewer || $viewer->id !== $listing->seller_id)) {
            $listing->increment('views_count');
        }
        $listing->load(['photos', 'seller']);
        $myOffer = null; $canOffer = false;
        if ($viewer && $viewer->id !== $listing->seller_id) {
            $myOffer = SaleOffer::where('sale_listing_id', $listing->id)->where('buyer_id', $viewer->id)
                ->with(['events.actor:id,name'])->latest()->first();
            $canOffer = $listing->isLive() && !($myOffer && $myOffer->isOpen())
                && !UserBlock::existsBetween($viewer->id, $listing->seller_id);
        }
        // Phone revealed only after offer/chat/deal between viewer and seller.
        $revealed = $viewer && ($viewer->id === $listing->seller_id || $viewer->role === 'superadmin'
            || SaleOffer::where('sale_listing_id', $listing->id)->where('buyer_id', $viewer->id)->exists()
            || Conversation::where('sale_listing_id', $listing->id)->where('buyer_id', $viewer->id)->exists());
        $data = $listing->toArray();
        $data['seller'] = ['id' => $listing->seller->id, 'name' => $listing->seller->name,
            'city' => $listing->seller->city, 'joined' => $listing->seller->created_at?->format('M Y'),
            'phone_masked' => SaleListing::maskPhone($listing->seller->phone),
            'phone' => $revealed ? $listing->seller->phone : null,
            'rating' => round((float) SaleReview::where('reviewee_id', $listing->seller_id)->avg('rating'), 1) ?: null,
            'reviews_count' => SaleReview::where('reviewee_id', $listing->seller_id)->count()];
        $data['is_favourite'] = $viewer
            ? SaleFavourite::where('user_id', $viewer->id)->where('sale_listing_id', $listing->id)->exists() : false;
        $data['offers_count'] = $listing->offers()->count();
        $similar = SaleListing::live()->where('vehicle_type', $listing->vehicle_type)
            ->where('id', '!=', $listing->id)->with(['photos', 'seller:id,name,city'])
            ->orderByDesc('featured')->latest()->limit(4)->get()
            ->map(fn($l) => $this->card($l, $viewer));
        return Inertia::render('public/listing', [
            'listing' => $data, 'similar' => $similar,
            'myOffer' => $myOffer ? $this->offerData($myOffer) : null,
            'canOffer' => $canOffer,
            'isOwner' => $viewer && $viewer->id === $listing->seller_id,
        ]);
    }

    public function toggleFavourite(Request $r, SaleListing $listing) {
        $fav = SaleFavourite::where('user_id', $r->user()->id)->where('sale_listing_id', $listing->id)->first();
        if ($fav) { $fav->delete(); return back()->with('success', 'Removed from favourites.'); }
        SaleFavourite::create(['user_id' => $r->user()->id, 'sale_listing_id' => $listing->id]);
        return back()->with('success', 'Saved to favourites ❤️');
    }

    public function report(Request $r, SaleListing $listing) {
        $data = $r->validate(['reason' => 'required|in:spam,fake_listing,misleading,wrong_price,already_sold,abusive,other',
            'details' => 'nullable|string|max:500']);
        abort_if($listing->seller_id === $r->user()->id, 422, 'You cannot report your own listing.');
        SaleReport::create(['sale_listing_id' => $listing->id, 'reporter_id' => $r->user()->id] + $data);
        AuditLog::record('listing_reported', 'Listing reported: ' . $listing->title . ' (' . $data['reason'] . ')',
            $r->user(), null, 'sale_listing', $listing->id);
        return back()->with('success', 'Thanks — our team will review this listing.');
    }

    // ---------- Sell ----------
    private function listingRules(): array {
        return [
            'vehicle_type' => 'required|in:bike,car', 'brand' => 'required|string|max:80',
            'model' => 'required|string|max:120', 'variant' => 'nullable|string|max:120',
            'year' => 'required|integer|min:1990|max:' . (now()->year + 1),
            'km_driven' => 'required|integer|min:0|max:2000000',
            'fuel' => 'required|in:petrol,diesel,cng,electric',
            'transmission' => 'required|in:manual,automatic,na',
            'owners_count' => 'required|integer|min:1|max:10',
            'registration_city' => 'nullable|string|max:80', 'registration_state' => 'nullable|string|max:80',
            'insurance_valid_until' => 'nullable|date',
            'expected_price' => 'required|numeric|min:1000|max:100000000',
            'negotiable' => 'boolean', 'description' => 'nullable|string|max:3000',
            'city' => 'required|string|max:80', 'area' => 'nullable|string|max:120',
            'contact_preference' => 'required|in:chat,phone,both',
            'submit_action' => 'nullable|in:draft,publish',
            'photos' => 'nullable|array|max:8', 'photos.*' => 'image|max:5120',
        ];
    }

    public function sellForm(Request $r) {
        return Inertia::render('customer/sell', [
            'listing' => null,
            'defaults' => ['vehicle_type' => in_array($r->vehicle, ['bike', 'car'], true) ? $r->vehicle : 'bike',
                'city' => $r->user()->city],
            'autoApprove' => $this->market->settings()['auto_approve'],
        ]);
    }

    public function storeListing(Request $r) {
        $data = $r->validate($this->listingRules());
        $this->market->assertNotSpam($data['description'] ?? null);
        $action = $data['submit_action'] ?? 'publish';
        unset($data['submit_action'], $data['photos']);
        $cfg = $this->market->settings();
        $listing = SaleListing::create($data + [
            'seller_id' => $r->user()->id, 'status' => 'draft',
            'listing_fee_amount' => $cfg['listing_fee'],
            'listing_fee_status' => $cfg['listing_fee'] > 0 ? 'due' : 'free',
        ]);
        $this->storePhotos($r, $listing);
        if ($action === 'publish') $this->market->publish($listing, $r->user());
        return redirect('/my/listings')->with('success', $action === 'draft'
            ? 'Draft saved. Publish it from My Listings when ready.'
            : ($listing->fresh()->status === 'live' ? 'Your listing is live 🎉' : 'Listing submitted — it goes live after a quick approval.'));
    }

    private function storePhotos(Request $r, SaleListing $listing): void {
        foreach ($r->file('photos', []) as $i => $file) {
            $path = $file->store('sale-listings/' . $listing->id, 'public');
            $listing->photos()->create(['path' => $path, 'sort_order' => $listing->photos()->count()]);
        }
    }

    public function myListings(Request $r) {
        $listings = SaleListing::where('seller_id', $r->user()->id)->with('photos')
            ->withCount(['offers', 'favourites'])->latest()->paginate(12)->withQueryString();
        return Inertia::render('customer/my-listings', [
            'listings' => $listings,
            'stats' => [
                'live' => SaleListing::where('seller_id', $r->user()->id)->where('status', 'live')->count(),
                'pending' => SaleListing::where('seller_id', $r->user()->id)->where('status', 'pending_approval')->count(),
                'sold' => SaleListing::where('seller_id', $r->user()->id)->where('status', 'sold')->count(),
                'total_offers' => SaleOffer::whereHas('listing', fn($q) => $q->where('seller_id', $r->user()->id))->count(),
            ],
        ]);
    }

    private function ownListing(Request $r, SaleListing $listing): SaleListing {
        abort_unless($listing->seller_id === $r->user()->id || $r->user()->role === 'superadmin', 404);
        return $listing;
    }

    public function editListing(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        $listing->load('photos');
        return Inertia::render('customer/sell', ['listing' => $listing,
            'defaults' => ['vehicle_type' => $listing->vehicle_type],
            'autoApprove' => $this->market->settings()['auto_approve']]);
    }

    public function updateListing(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        abort_if($listing->status === 'sold', 422, 'Sold listings cannot be edited.');
        $data = $r->validate($this->listingRules());
        $this->market->assertNotSpam($data['description'] ?? null);
        $action = $data['submit_action'] ?? null;
        unset($data['submit_action'], $data['photos']);
        $listing->update($data);
        $this->storePhotos($r, $listing);
        if ($action === 'publish' && in_array($listing->status, ['draft', 'rejected', 'expired'], true)) {
            $this->market->publish($listing, $r->user());
        }
        return redirect('/my/listings')->with('success', 'Listing updated.');
    }

    public function submitListing(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        abort_unless(in_array($listing->status, ['draft', 'rejected', 'expired'], true), 422, 'This listing cannot be submitted now.');
        $this->market->publish($listing, $r->user());
        return back()->with('success', $listing->fresh()->status === 'live' ? 'Your listing is live 🎉' : 'Submitted for approval.');
    }

    public function renewListing(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        abort_unless(in_array($listing->status, ['live', 'expired'], true), 422, 'Only live or expired listings can be renewed.');
        if ($listing->status === 'expired') {
            $this->market->publish($listing, $r->user());
        } else {
            $listing->update(['expires_at' => now()->addDays($this->market->settings()['listing_days'])]);
        }
        return back()->with('success', 'Listing renewed.');
    }

    public function markSold(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        abort_unless(in_array($listing->status, ['live', 'pending_approval'], true), 422, 'This listing is not active.');
        $listing->update(['status' => 'sold', 'sold_at' => now()]);
        SaleOffer::where('sale_listing_id', $listing->id)->whereIn('status', ['pending', 'countered'])
            ->update(['status' => 'rejected', 'responded_at' => now()]);
        return back()->with('success', 'Marked as sold. Congratulations 🎉');
    }

    public function destroyListing(Request $r, SaleListing $listing) {
        $this->ownListing($r, $listing);
        abort_unless(in_array($listing->status, ['draft', 'rejected', 'expired'], true), 422, 'Only draft/rejected/expired listings can be deleted.');
        $listing->delete();
        return back()->with('success', 'Listing deleted.');
    }

    // ---------- Offers ----------
    private function offerData(SaleOffer $offer): array {
        $offer->loadMissing(['listing.photos', 'buyer:id,name', 'events.actor:id,name']);
        $data = $offer->toArray();
        $data['seller'] = ['id' => $offer->listing->seller_id,
            'name' => User::where('id', $offer->listing->seller_id)->value('name')];
        $data['deal_id'] = $offer->deal?->id;
        $data['conversation_id'] = Conversation::where('sale_listing_id', $offer->sale_listing_id)
            ->where('buyer_id', $offer->buyer_id)->value('id');
        $data['events'] = $offer->events->map(fn($e) => [
            'id' => $e->id, 'type' => $e->type, 'amount' => $e->amount, 'message' => $e->message,
            'actor_name' => $e->actor?->name, 'created_at' => $e->created_at->toIso8601String(),
        ])->all();
        return $data;
    }

    public function makeOffer(Request $r, SaleListing $listing) {
        $data = $r->validate(['amount' => 'required|numeric|min:100|max:100000000',
            'message' => 'nullable|string|max:500']);
        abort_if($listing->seller_id === $r->user()->id, 422, 'You cannot offer on your own listing.');
        abort_if(UserBlock::existsBetween($r->user()->id, $listing->seller_id), 403, 'You cannot interact with this seller.');
        $offer = $this->market->makeOffer($listing, $r->user(), (float) $data['amount'], $data['message'] ?? null);
        return redirect('/my/offers?tab=sent')->with('success',
            'Offer sent — ₹' . number_format($offer->amount) . '. The seller has been notified.');
    }

    public function myOffers(Request $r) {
        $sent = SaleOffer::where('buyer_id', $r->user()->id)
            ->with(['listing.photos', 'buyer:id,name', 'events.actor:id,name'])->latest()->limit(50)->get()
            ->map(fn($o) => $this->offerData($o));
        $received = SaleOffer::whereHas('listing', fn($q) => $q->where('seller_id', $r->user()->id))
            ->with(['listing.photos', 'buyer:id,name', 'events.actor:id,name'])->latest()->limit(50)->get()
            ->map(fn($o) => $this->offerData($o));
        return Inertia::render('customer/my-offers', ['sent' => $sent, 'received' => $received,
            'tab' => $r->tab === 'received' ? 'received' : 'sent']);
    }

    private function sellerOffer(Request $r, SaleOffer $offer): SaleOffer {
        abort_unless($offer->listing->seller_id === $r->user()->id || $r->user()->role === 'superadmin', 404);
        return $offer;
    }
    private function buyerOffer(Request $r, SaleOffer $offer): SaleOffer {
        abort_unless($offer->buyer_id === $r->user()->id, 404);
        return $offer;
    }

    public function acceptOffer(Request $r, SaleOffer $offer) {
        $this->sellerOffer($r, $offer);
        $deal = $this->market->acceptOffer($offer, $r->user());
        return redirect('/my/deals/' . $deal->id)->with('success', 'Offer accepted — deal created 🎉 Confirm meeting and token to close.');
    }
    public function rejectOffer(Request $r, SaleOffer $offer) {
        $this->sellerOffer($r, $offer);
        abort_unless($offer->isOpen(), 422, 'This negotiation is closed.');
        $data = $r->validate(['message' => 'nullable|string|max:500']);
        $this->market->rejectOffer($offer, $r->user(), $data['message'] ?? null);
        return back()->with('success', 'Offer declined.');
    }
    public function counterOffer(Request $r, SaleOffer $offer) {
        $this->sellerOffer($r, $offer);
        abort_unless($offer->isOpen(), 422, 'This negotiation is closed.');
        $data = $r->validate(['amount' => 'required|numeric|min:100|max:100000000',
            'message' => 'nullable|string|max:500']);
        $this->market->counterOffer($offer, $r->user(), (float) $data['amount'], $data['message'] ?? null);
        return back()->with('success', 'Counter offer sent.');
    }
    public function acceptCounter(Request $r, SaleOffer $offer) {
        $this->buyerOffer($r, $offer);
        abort_unless($offer->status === 'countered' && $offer->counter_amount, 422, 'No counter offer to accept.');
        $deal = $this->market->acceptOffer($offer, $r->user(), true);
        return redirect('/my/deals/' . $deal->id)->with('success', 'Counter accepted — deal created 🎉');
    }
    public function withdrawOffer(Request $r, SaleOffer $offer) {
        $this->buyerOffer($r, $offer);
        abort_unless($offer->isOpen(), 422, 'This negotiation is closed.');
        $this->market->withdrawOffer($offer, $r->user());
        return back()->with('success', 'Offer withdrawn.');
    }

    // ---------- Deals ----------
    private function dealData(SaleDeal $deal, User $viewer): array {
        $deal->loadMissing(['listing.photos', 'buyer', 'seller', 'offer', 'reviews.reviewer:id,name']);
        $data = $deal->toArray();
        $data['is_buyer'] = $deal->buyer_id === $viewer->id;
        $data['my_review'] = $deal->reviews->firstWhere('reviewer_id', $viewer->id);
        $data['other_review'] = $deal->reviews->firstWhere('reviewer_id', '!=', $viewer->id);
        return $data;
    }

    public function myDeals(Request $r) {
        $deals = SaleDeal::where(fn($q) => $q->where('buyer_id', $r->user()->id)->orWhere('seller_id', $r->user()->id))
            ->with(['listing.photos', 'buyer:id,name', 'seller:id,name'])->latest()->limit(50)->get()
            ->map(fn($d) => $this->dealData($d, $r->user()));
        return Inertia::render('customer/my-deals', ['deals' => $deals]);
    }

    private function ownDeal(Request $r, SaleDeal $deal): SaleDeal {
        abort_unless(in_array($r->user()->id, [$deal->buyer_id, $deal->seller_id], true)
            || $r->user()->role === 'superadmin', 404);
        return $deal;
    }

    public function showDeal(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        return Inertia::render('customer/deal', ['deal' => $this->dealData($deal, $r->user())]);
    }

    public function dealMeeting(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        abort_unless(in_array($deal->status, ['accepted', 'meeting_confirmed'], true), 422, 'Meeting cannot be changed now.');
        $data = $r->validate(['meeting_at' => 'required|date|after:now',
            'meeting_location' => 'required|string|max:200']);
        $deal->update($data + ['status' => 'meeting_confirmed']);
        $other = $r->user()->id === $deal->buyer_id ? $deal->seller : $deal->buyer;
        $this->market->notify($other, 'deal_meeting', 'Meeting confirmed',
            $deal->listing->title . ' · ' . $deal->meeting_at->format('d M, h:i A') . ' · ' . $deal->meeting_location,
            '/my/deals/' . $deal->id);
        try { DealUpdated::dispatch($deal->fresh()); } catch (\Throwable) {}
        return back()->with('success', 'Meeting confirmed. Meet in a public place and verify RC/papers before paying.');
    }

    public function dealToken(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        abort_unless(in_array($deal->status, ['accepted', 'meeting_confirmed', 'token_recorded'], true), 422, 'Token cannot be recorded now.');
        $data = $r->validate(['token_amount' => 'required|numeric|min:1|max:' . $deal->final_price]);
        $deal->update(['token_amount' => $data['token_amount'], 'status' => 'token_recorded']);
        $other = $r->user()->id === $deal->buyer_id ? $deal->seller : $deal->buyer;
        $this->market->notify($other, 'deal_token', 'Token amount recorded',
            '₹' . number_format($data['token_amount']) . ' token for ' . $deal->listing->title . '.', '/my/deals/' . $deal->id);
        try { DealUpdated::dispatch($deal->fresh()); } catch (\Throwable) {}
        return back()->with('success', 'Token recorded.');
    }

    public function dealConfirmComplete(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        abort_if(in_array($deal->status, ['completed', 'cancelled'], true), 422, 'This deal is closed.');
        if ($r->user()->id === $deal->buyer_id) $deal->update(['buyer_confirmed_at' => now()]);
        elseif ($r->user()->id === $deal->seller_id) $deal->update(['seller_confirmed_at' => now()]);
        else abort(403);
        $this->market->completeDealIfBothConfirmed($deal->fresh(), $r->user());
        return back()->with('success', $deal->fresh()->status === 'completed'
            ? 'Deal completed 🎉 Listing marked sold.'
            : 'Your confirmation is saved — waiting for the other side to confirm.');
    }

    public function dealCancel(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        abort_if(in_array($deal->status, ['completed', 'cancelled'], true), 422, 'This deal is closed.');
        $data = $r->validate(['reason' => 'nullable|string|max:300']);
        $deal->update(['status' => 'cancelled', 'cancel_reason' => $data['reason'] ?? null]);
        // Vehicle goes back on the market if it was not sold elsewhere.
        if ($deal->listing->status !== 'sold') {
            $deal->listing->update(['status' => 'live',
                'expires_at' => now()->addDays($this->market->settings()['listing_days'])]);
        }
        $other = $r->user()->id === $deal->buyer_id ? $deal->seller : $deal->buyer;
        $this->market->notify($other, 'deal_cancelled', 'Deal cancelled',
            $deal->listing->title . ' deal was cancelled.', '/my/deals/' . $deal->id);
        AuditLog::record('deal_cancelled', 'Deal cancelled: ' . $deal->listing->title, $r->user(), null, 'sale_deal', $deal->id);
        try { DealUpdated::dispatch($deal->fresh()); } catch (\Throwable) {}
        return back()->with('success', 'Deal cancelled — listing is live again.');
    }

    public function dealReview(Request $r, SaleDeal $deal) {
        $this->ownDeal($r, $deal);
        abort_unless($deal->status === 'completed', 422, 'Reviews open after the deal completes.');
        abort_if($r->user()->role === 'superadmin' && !in_array($r->user()->id, [$deal->buyer_id, $deal->seller_id], true), 403);
        $data = $r->validate(['rating' => 'required|integer|min:1|max:5', 'comment' => 'nullable|string|max:500']);
        $revieweeId = $r->user()->id === $deal->buyer_id ? $deal->seller_id : $deal->buyer_id;
        SaleReview::updateOrCreate(['sale_deal_id' => $deal->id, 'reviewer_id' => $r->user()->id],
            ['reviewee_id' => $revieweeId] + $data);
        return back()->with('success', 'Thanks for your review ⭐');
    }

    // ---------- Chat (phase 10: Reverb sockets + polling fallback) ----------
    public function startChat(Request $r, SaleListing $listing) {
        abort_if($listing->seller_id === $r->user()->id, 422, 'This is your own listing.');
        abort_if(UserBlock::existsBetween($r->user()->id, $listing->seller_id), 403, 'You cannot chat with this seller.');
        $conversation = $this->market->ensureConversation($listing, $r->user());
        return redirect('/my/chats/' . $conversation->id);
    }

    public function conversations(Request $r) {
        $conversations = Conversation::where(fn($q) => $q->where('buyer_id', $r->user()->id)
                ->orWhere('seller_id', $r->user()->id))
            ->with(['listing.photos', 'buyer:id,name', 'seller:id,name', 'lastMessage'])
            ->orderByDesc('last_message_at')->orderByDesc('id')->limit(50)->get()
            ->map(function (Conversation $c) use ($r) {
                $other = $c->buyer_id === $r->user()->id ? $c->seller : $c->buyer;
                return ['id' => $c->id, 'listing' => $c->listing->toArray(),
                    'other_user' => ['id' => $other->id, 'name' => $other->name],
                    'last_message' => $c->lastMessage?->attachment_path ? '📷 Photo' : $c->lastMessage?->body,
                    'last_message_at' => $c->last_message_at,
                    'unread_count' => $c->messages()->where('sender_id', '!=', $r->user()->id)
                        ->whereNull('read_at')->count()];
            });
        return Inertia::render('customer/conversations', ['conversations' => $conversations]);
    }

    private function ownConversation(Request $r, Conversation $conversation): Conversation {
        abort_unless($conversation->involves($r->user()->id) || $r->user()->role === 'superadmin', 404);
        return $conversation;
    }

    /** Active offer + deal for this conversation, for in-chat actions/banner. */
    private function chatState(Conversation $conversation): array {
        $offer = SaleOffer::where('sale_listing_id', $conversation->sale_listing_id)
            ->where('buyer_id', $conversation->buyer_id)->latest()->first();
        $deal = $offer ? SaleDeal::where('sale_offer_id', $offer->id)->first() : null;
        return [
            'offer' => $offer ? ['id' => $offer->id, 'status' => $offer->status,
                'amount' => (float) $offer->amount,
                'counter_amount' => $offer->counter_amount ? (float) $offer->counter_amount : null,
                'is_open' => $offer->isOpen()] : null,
            'deal' => $deal ? ['id' => $deal->id, 'status' => $deal->status,
                'final_price' => (float) $deal->final_price] : null,
        ];
    }

    public function showConversation(Request $r, Conversation $conversation) {
        $this->ownConversation($r, $conversation);
        $conversation->load(['listing.photos', 'buyer', 'seller']);
        $updated = $conversation->messages()->where('sender_id', '!=', $r->user()->id)
            ->whereNull('read_at')->update(['read_at' => now()]);
        if ($updated) { try { MessagesRead::dispatch($conversation->id, $r->user()->id); } catch (\Throwable) {} }
        $other = $conversation->buyer_id === $r->user()->id ? $conversation->seller : $conversation->buyer;
        return Inertia::render('customer/conversation', [
            'conversation' => ['id' => $conversation->id, 'listing' => $conversation->listing->toArray(),
                'buyer_id' => $conversation->buyer_id, 'seller_id' => $conversation->seller_id,
                'other_user' => ['id' => $other->id, 'name' => $other->name,
                    'phone_masked' => SaleListing::maskPhone($other->phone), 'phone' => $other->phone]],
            'messages' => $conversation->messages()->get()->map->payload(),
            'me_id' => $r->user()->id,
            'chat_state' => $this->chatState($conversation),
            'blocked' => UserBlock::existsBetween($r->user()->id, $other->id),
            // Public Reverb client config (app key is public by design; secret never leaves server).
            'reverb' => ['key' => config('broadcasting.connections.reverb.key'),
                'host' => env('VITE_REVERB_HOST', env('REVERB_HOST')),
                'port' => (int) env('VITE_REVERB_PORT', env('REVERB_PORT', 8080)),
                'scheme' => env('VITE_REVERB_SCHEME', env('REVERB_SCHEME', 'http'))],
        ]);
    }

    /** Polling fallback: messages after an id + fresh offer/deal state. */
    public function pollMessages(Request $r, Conversation $conversation) {
        $this->ownConversation($r, $conversation);
        $after = max(0, (int) $r->query('after_id', 0));
        $messages = $conversation->messages()->where('id', '>', $after)->get()->map->payload();
        $updated = $conversation->messages()->where('sender_id', '!=', $r->user()->id)
            ->whereNull('read_at')->update(['read_at' => now()]);
        if ($updated) { try { MessagesRead::dispatch($conversation->id, $r->user()->id); } catch (\Throwable) {} }
        return response()->json(['messages' => $messages,
            'chat_state' => $this->chatState($conversation),
            'unread_chat_count' => self::unreadChatCount($r->user()->id)]);
    }

    public static function unreadChatCount(int $userId): int {
        return \App\Models\Message::whereHas('conversation',
                fn($q) => $q->where('buyer_id', $userId)->orWhere('seller_id', $userId))
            ->where('sender_id', '!=', $userId)->whereNotNull('sender_id')
            ->whereNull('read_at')->count();
    }

    public function markRead(Request $r, Conversation $conversation) {
        $this->ownConversation($r, $conversation);
        $updated = $conversation->messages()->where('sender_id', '!=', $r->user()->id)
            ->whereNull('read_at')->update(['read_at' => now()]);
        if ($updated) { try { MessagesRead::dispatch($conversation->id, $r->user()->id); } catch (\Throwable) {} }
        return response()->json(['ok' => true, 'unread_chat_count' => self::unreadChatCount($r->user()->id)]);
    }

    public function sendMessage(Request $r, Conversation $conversation) {
        $this->ownConversation($r, $conversation);
        $otherId = $conversation->buyer_id === $r->user()->id ? $conversation->seller_id : $conversation->buyer_id;
        abort_if(UserBlock::existsBetween($r->user()->id, $otherId), 403, 'Messaging is blocked between you two.');
        $data = $r->validate([
            'body' => 'nullable|string|max:1000|required_without:attachment',
            'attachment' => 'nullable|file|max:5120|mimes:jpg,jpeg,png,webp,gif,pdf',
        ]);
        if (!empty($data['body'])) $this->market->assertNotSpam($data['body'], 'body');
        $message = $this->market->postMessage($conversation, $r->user(), 'text', $data['body'] ?? null);
        if ($r->hasFile('attachment')) {
            $file = $r->file('attachment');
            $message->update([
                'attachment_path' => $file->store('chat-attachments/' . $conversation->id, 'public'),
                'attachment_name' => $file->getClientOriginalName(),
                'attachment_mime' => $file->getClientMimeType(),
                'attachment_size' => $file->getSize(),
            ]);
            // Re-broadcast with the attachment URL included.
            try { \App\Events\MessageSent::dispatch($message->fresh()->load('conversation')); } catch (\Throwable) {}
        }
        $other = User::find($otherId);
        $this->market->notify($other, 'chat_message', 'New message from ' . $r->user()->name,
            mb_substr($data['body'] ?? '📷 Sent a photo', 0, 120), '/my/chats/' . $conversation->id);
        if ($r->expectsJson()) return response()->json(['message' => $message->fresh()->payload()]);
        return back();
    }

    public function blockUser(Request $r, Conversation $conversation) {
        $this->ownConversation($r, $conversation);
        $otherId = $conversation->buyer_id === $r->user()->id ? $conversation->seller_id : $conversation->buyer_id;
        UserBlock::firstOrCreate(['blocker_id' => $r->user()->id, 'blocked_id' => $otherId]);
        AuditLog::record('user_blocked', 'User blocked in marketplace chat', $r->user(), null, 'user', $otherId);
        return redirect('/my/chats')->with('success', 'User blocked. They can no longer offer or chat with you.');
    }
}
