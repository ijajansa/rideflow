<?php
namespace App\Events;
use App\Models\SaleOffer;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
class OfferUpdated implements ShouldBroadcast {
    use Dispatchable, InteractsWithSockets, SerializesModels;
    public function __construct(public SaleOffer $offer, public ?int $conversationId = null) {}
    public function broadcastOn(): array {
        $channels = [new PrivateChannel('user.' . $this->offer->buyer_id),
            new PrivateChannel('user.' . $this->offer->listing->seller_id)];
        if ($this->conversationId) $channels[] = new PrivateChannel('conversation.' . $this->conversationId);
        return $channels;
    }
    public function broadcastAs(): string { return 'offer.updated'; }
    public function broadcastWith(): array {
        return ['offer' => ['id' => $this->offer->id, 'status' => $this->offer->status,
            'amount' => (float) $this->offer->amount,
            'counter_amount' => $this->offer->counter_amount ? (float) $this->offer->counter_amount : null,
            'listing_id' => $this->offer->sale_listing_id]];
    }
}
