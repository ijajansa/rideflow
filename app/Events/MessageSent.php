<?php
namespace App\Events;
use App\Models\Message;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
/** Phase 10: a chat message was posted — pushed live to both participants. */
class MessageSent implements ShouldBroadcast {
    use Dispatchable, InteractsWithSockets, SerializesModels;
    public function __construct(public Message $message) {}
    public function broadcastOn(): array {
        return [new PrivateChannel('conversation.' . $this->message->conversation_id),
            new PrivateChannel('user.' . $this->recipientId())];
    }
    private function recipientId(): ?int {
        $c = $this->message->conversation;
        if (!$c) return null;
        return $this->message->sender_id === $c->buyer_id ? $c->seller_id : $c->buyer_id;
    }
    public function broadcastAs(): string { return 'message.sent'; }
    public function broadcastWith(): array { return ['message' => $this->message->payload()]; }
}
