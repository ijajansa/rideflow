<?php
namespace App\Events;
use App\Models\SaleDeal;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
class DealUpdated implements ShouldBroadcast {
    use Dispatchable, InteractsWithSockets, SerializesModels;
    public function __construct(public SaleDeal $deal, public ?int $conversationId = null) {}
    public function broadcastOn(): array {
        $channels = [new PrivateChannel('user.' . $this->deal->buyer_id),
            new PrivateChannel('user.' . $this->deal->seller_id)];
        if ($this->conversationId) $channels[] = new PrivateChannel('conversation.' . $this->conversationId);
        return $channels;
    }
    public function broadcastAs(): string { return 'deal.updated'; }
    public function broadcastWith(): array {
        return ['deal' => ['id' => $this->deal->id, 'status' => $this->deal->status,
            'final_price' => (float) $this->deal->final_price, 'listing_id' => $this->deal->sale_listing_id]];
    }
}
