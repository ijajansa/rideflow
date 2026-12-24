<?php
namespace App\Services;

use App\Events\DealUpdated;
use App\Events\MessageSent;
use App\Events\OfferUpdated;
use App\Models\AuditLog;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\PlatformSetting;
use App\Models\SaleDeal;
use App\Models\SaleListing;
use App\Models\SaleOffer;
use App\Models\User;
use App\Notifications\MarketplaceNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Phase 9 buy/sell marketplace business rules: listing publication +
 * moderation, offers/counters, deal closing, chat-ready conversations.
 * Phase 10: chat/offer/deal updates broadcast live over Laravel Reverb
 * (private conversation channels); polling fallback keeps chat working
 * on shared hosting where a websocket server cannot run.
 */
class MarketplaceService {
    public function settings(): array {
        $s = PlatformSetting::allSettings();
        return [
            'auto_approve' => ($s['marketplace_auto_approve'] ?? '0') === '1',
            'listing_days' => max(1, (int) ($s['marketplace_listing_days'] ?? 30)),
            'listing_fee' => (float) ($s['marketplace_listing_fee'] ?? 0),
            'featured_fee' => (float) ($s['marketplace_featured_fee'] ?? 499),
            'commission_percent' => (float) ($s['marketplace_commission_percent'] ?? 0),
            'offer_expiry_days' => max(1, (int) ($s['marketplace_offer_expiry_days'] ?? 3)),
        ];
    }

    /** Basic spam guard: links, phone numbers in text, banned phrases. */
    public function assertNotSpam(?string $text, string $field = 'description'): void {
        if (!$text) return;
        $lower = mb_strtolower($text);
        foreach (['http://', 'https://', 'www.', 'whatsapp me', 'telegram', 'crypto', 'lottery', 'free money'] as $bad) {
            if (str_contains($lower, $bad)) {
                throw ValidationException::withMessages([$field => 'Please remove links or contact details — buyers reach you safely through RideFlow chat and offers.']);
            }
        }
        if (preg_match('/(\+?\d[\s-]?){10,}/', $text)) {
            throw ValidationException::withMessages([$field => 'Please do not put a phone number here — your number is shared safely after an offer or chat.']);
        }
    }

    /** draft -> pending_approval (or live when auto-approve / superadmin). */
    public function publish(SaleListing $listing, User $actor): SaleListing {
        $cfg = $this->settings();
        if ($cfg['auto_approve'] || $actor->role === 'superadmin') {
            $listing->update(['status' => 'live', 'rejection_reason' => null,
                'published_at' => now(), 'expires_at' => now()->addDays($cfg['listing_days'])]);
        } else {
            $listing->update(['status' => 'pending_approval', 'rejection_reason' => null]);
            foreach (User::where('role', 'superadmin')->get() as $admin) {
                $this->notify($admin, 'listing_pending', 'Listing awaiting approval',
                    $listing->title . ' · ₹' . number_format($listing->expected_price) . ' · ' . $listing->city, '/admin/marketplace?status=pending_approval');
            }
        }
        AuditLog::record('listing_published', 'Listing ' . $listing->title . ' submitted (' . $listing->status . ')',
            $actor, null, 'sale_listing', $listing->id);
        return $listing->fresh();
    }

    public function approve(SaleListing $listing, User $actor): void {
        $cfg = $this->settings();
        $listing->update(['status' => 'live', 'rejection_reason' => null,
            'published_at' => now(), 'expires_at' => now()->addDays($cfg['listing_days'])]);
        $this->notify($listing->seller, 'listing_approved', 'Your listing is live',
            $listing->title . ' is now visible to buyers in ' . $listing->city . '.', '/buy/' . $listing->id);
        AuditLog::record('listing_approved', 'Listing approved: ' . $listing->title, $actor, null, 'sale_listing', $listing->id);
    }

    public function reject(SaleListing $listing, User $actor, string $reason): void {
        $listing->update(['status' => 'rejected', 'rejection_reason' => $reason]);
        $this->notify($listing->seller, 'listing_rejected', 'Listing needs changes',
            $listing->title . ': ' . $reason, '/my/listings');
        AuditLog::record('listing_rejected', 'Listing rejected: ' . $listing->title . ' — ' . $reason, $actor, null, 'sale_listing', $listing->id);
    }

    public function ensureConversation(SaleListing $listing, User $buyer): Conversation {
        return Conversation::firstOrCreate(
            ['sale_listing_id' => $listing->id, 'buyer_id' => $buyer->id],
            ['seller_id' => $listing->seller_id]);
    }

    public function postMessage(Conversation $conversation, ?User $sender, string $type, ?string $body, ?float $amount = null, ?int $offerId = null): Message {
        $message = Message::create(['conversation_id' => $conversation->id, 'sender_id' => $sender?->id,
            'type' => $type, 'body' => $body, 'amount' => $amount, 'sale_offer_id' => $offerId]);
        $conversation->update(['last_message_at' => now()]);
        // Phase 10: live push over Reverb (queued broadcast; polling fallback
        // in the chat UI covers socket downtime, so failures never lose mail).
        try { MessageSent::dispatch($message->load('conversation')); } catch (\Throwable) {}
        return $message;
    }

    public function makeOffer(SaleListing $listing, User $buyer, float $amount, ?string $message): SaleOffer {
        $this->assertNotSpam($message, 'message');
        return DB::transaction(function () use ($listing, $buyer, $amount, $message) {
            $locked = SaleListing::lockForUpdate()->findOrFail($listing->id);
            if (!$locked->isLive()) {
                throw ValidationException::withMessages(['amount' => 'This vehicle is no longer available for offers.']);
            }
            $existing = SaleOffer::where('sale_listing_id', $locked->id)->where('buyer_id', $buyer->id)
                ->whereIn('status', ['pending', 'countered'])->lockForUpdate()->first();
            if ($existing && $existing->isOpen()) {
                throw ValidationException::withMessages(['amount' => 'You already have an open negotiation on this vehicle — continue it from My Offers.']);
            }
            if ($existing) $existing->update(['status' => 'expired']);
            $offer = SaleOffer::create(['sale_listing_id' => $locked->id, 'buyer_id' => $buyer->id,
                'amount' => $amount, 'message' => $message, 'status' => 'pending',
                'expires_at' => now()->addDays($this->settings()['offer_expiry_days'])]);
            $offer->events()->create(['actor_id' => $buyer->id, 'type' => 'offer', 'amount' => $amount, 'message' => $message]);
            $conversation = $this->ensureConversation($locked, $buyer);
            $this->postMessage($conversation, $buyer, 'offer',
                'Offered ₹' . number_format($amount) . ($message ? ' — ' . $message : ''), $amount, $offer->id);
            $this->notify($locked->seller, 'offer_received', 'New offer received',
                $buyer->name . ' offered ₹' . number_format($amount) . ' for ' . $locked->title . '.', '/my/offers?tab=received');
            try { OfferUpdated::dispatch($offer, $conversation->id); } catch (\Throwable) {}
            AuditLog::record('offer_made', 'Offer ₹' . number_format($amount) . ' on ' . $locked->title, $buyer, null, 'sale_offer', $offer->id);
            return $offer;
        });
    }

    public function counterOffer(SaleOffer $offer, User $seller, float $amount, ?string $message): void {
        $this->assertNotSpam($message, 'message');
        $offer->update(['status' => 'countered', 'counter_amount' => $amount, 'counter_message' => $message,
            'responded_at' => now(), 'expires_at' => now()->addDays($this->settings()['offer_expiry_days'])]);
        $offer->events()->create(['actor_id' => $seller->id, 'type' => 'counter', 'amount' => $amount, 'message' => $message]);
        $conversation = $this->ensureConversation($offer->listing, $offer->buyer);
        $this->postMessage($conversation, $seller, 'offer',
            'Counter offer ₹' . number_format($amount) . ($message ? ' — ' . $message : ''), $amount, $offer->id);
        $this->notify($offer->buyer, 'offer_countered', 'Seller sent a counter offer',
            '₹' . number_format($amount) . ' for ' . $offer->listing->title . '.', '/my/offers?tab=sent');
        try { OfferUpdated::dispatch($offer->fresh(), $conversation->id); } catch (\Throwable) {}
    }

    public function rejectOffer(SaleOffer $offer, User $seller, ?string $message = null): void {
        $offer->update(['status' => 'rejected', 'responded_at' => now()]);
        $offer->events()->create(['actor_id' => $seller->id, 'type' => 'reject', 'message' => $message]);
        $this->notify($offer->buyer, 'offer_rejected', 'Offer declined',
            'Your offer for ' . $offer->listing->title . ' was declined. You can make a new offer.', '/buy/' . $offer->sale_listing_id);
        $conv = Conversation::where('sale_listing_id', $offer->sale_listing_id)->where('buyer_id', $offer->buyer_id)->first();
        try { OfferUpdated::dispatch($offer->fresh(), $conv?->id); } catch (\Throwable) {}
    }

    public function withdrawOffer(SaleOffer $offer, User $buyer): void {
        $offer->update(['status' => 'withdrawn', 'responded_at' => now()]);
        $offer->events()->create(['actor_id' => $buyer->id, 'type' => 'withdraw']);
        $this->notify($offer->listing->seller, 'offer_withdrawn', 'Offer withdrawn',
            $buyer->name . ' withdrew their offer on ' . $offer->listing->title . '.', '/my/offers?tab=received');
        $conv = Conversation::where('sale_listing_id', $offer->sale_listing_id)->where('buyer_id', $offer->buyer_id)->first();
        try { OfferUpdated::dispatch($offer->fresh(), $conv?->id); } catch (\Throwable) {}
    }

    /** Accept (seller accepts offer, or buyer accepts counter) -> deal + listing reserved/sold flow. */
    public function acceptOffer(SaleOffer $offer, User $actor, bool $acceptCounter = false): SaleDeal {
        return DB::transaction(function () use ($offer, $actor, $acceptCounter) {
            $lockedOffer = SaleOffer::lockForUpdate()->findOrFail($offer->id);
            $listing = SaleListing::lockForUpdate()->findOrFail($lockedOffer->sale_listing_id);
            if (!$lockedOffer->isOpen()) {
                throw ValidationException::withMessages(['offer' => 'This negotiation is no longer open.']);
            }
            if ($listing->status === 'sold') {
                throw ValidationException::withMessages(['offer' => 'This vehicle is already sold.']);
            }
            $finalPrice = $acceptCounter ? (float) $lockedOffer->counter_amount : (float) $lockedOffer->amount;
            $lockedOffer->update(['status' => 'accepted', 'responded_at' => now()]);
            $lockedOffer->events()->create(['actor_id' => $actor->id, 'type' => 'accept', 'amount' => $finalPrice]);
            // Other open negotiations close politely.
            SaleOffer::where('sale_listing_id', $listing->id)->where('id', '!=', $lockedOffer->id)
                ->whereIn('status', ['pending', 'countered'])->get()
                ->each(function (SaleOffer $other) use ($listing) {
                    $other->update(['status' => 'rejected', 'responded_at' => now()]);
                    $other->events()->create(['type' => 'reject', 'message' => 'Seller accepted another offer.']);
                    $this->notify($other->buyer, 'offer_rejected', 'Vehicle deal closed with another buyer',
                        $listing->title . ' is no longer available.', '/buy?vehicle=' . $listing->vehicle_type);
                });
            $deal = SaleDeal::create(['sale_listing_id' => $listing->id, 'sale_offer_id' => $lockedOffer->id,
                'buyer_id' => $lockedOffer->buyer_id, 'seller_id' => $listing->seller_id,
                'final_price' => $finalPrice, 'status' => 'accepted']);
            $lockedOffer->events()->create(['actor_id' => $actor->id, 'type' => 'deal', 'amount' => $finalPrice,
                'message' => 'Deal created at ₹' . number_format($finalPrice)]);
            $conversation = $this->ensureConversation($listing, $lockedOffer->buyer);
            $this->postMessage($conversation, null, 'system',
                'Deal agreed at ₹' . number_format($finalPrice) . '. Confirm a meeting place and token in My Deals to close safely.', $finalPrice, $lockedOffer->id);
            $other = $actor->id === $listing->seller_id ? $lockedOffer->buyer : $listing->seller;
            $this->notify($other, 'deal_created', 'Deal agreed 🎉',
                $listing->title . ' at ₹' . number_format($finalPrice) . '. Open My Deals to confirm meeting and token.', '/my/deals/' . $deal->id);
            try { DealUpdated::dispatch($deal, $conversation->id); OfferUpdated::dispatch($lockedOffer->fresh(), $conversation->id); } catch (\Throwable) {}
            AuditLog::record('deal_created', 'Deal ₹' . number_format($finalPrice) . ' for ' . $listing->title, $actor, null, 'sale_deal', $deal->id);
            return $deal;
        });
    }

    public function completeDealIfBothConfirmed(SaleDeal $deal, User $actor): void {
        if (!$deal->buyer_confirmed_at || !$deal->seller_confirmed_at) return;
        DB::transaction(function () use ($deal, $actor) {
            $deal->update(['status' => 'completed', 'completed_at' => now()]);
            $deal->listing->update(['status' => 'sold', 'sold_at' => now()]);
            $conversation = $this->ensureConversation($deal->listing, $deal->buyer);
            $this->postMessage($conversation, null, 'system',
                'Deal completed at ₹' . number_format($deal->final_price) . '. Congratulations both! Please rate each other in My Deals.', $deal->final_price, $deal->sale_offer_id);
            foreach ([$deal->buyer, $deal->seller] as $party) {
                $this->notify($party, 'deal_completed', 'Deal completed 🎉',
                    $deal->listing->title . ' sold at ₹' . number_format($deal->final_price) . '. Rate your experience.', '/my/deals/' . $deal->id);
            }
            try { DealUpdated::dispatch($deal->fresh(), $conversation->id); } catch (\Throwable) {}
            AuditLog::record('deal_completed', 'Deal completed: ' . $deal->listing->title, $actor, null, 'sale_deal', $deal->id);
        });
    }

    public function notify(?User $user, string $event, string $title, string $body, string $url): void {
        if (!$user) return;
        try { $user->notify(new MarketplaceNotification($event, $title, $body, $url)); } catch (\Throwable) {}
    }

    /** Expire live listings past expiry + stale open offers. Returns counts. */
    public function expireStale(): array {
        $listings = SaleListing::where('status', 'live')->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())->update(['status' => 'expired']);
        $offers = SaleOffer::whereIn('status', ['pending', 'countered'])->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())->update(['status' => 'expired']);
        return ['listings' => $listings, 'offers' => $offers];
    }
}
