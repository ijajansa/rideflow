<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
class Message extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['amount' => 'float', 'read_at' => 'datetime']; }
    public function conversation() { return $this->belongsTo(Conversation::class); }
    public function sender() { return $this->belongsTo(User::class, 'sender_id'); }
    public function offer() { return $this->belongsTo(SaleOffer::class, 'sale_offer_id'); }
    public function attachmentUrl(): ?string {
        return $this->attachment_path ? Storage::disk('public')->url($this->attachment_path) : null;
    }
    /** Wire payload shared by Inertia, polling JSON and Reverb broadcasts. */
    public function payload(): array {
        return ['id' => $this->id, 'conversation_id' => $this->conversation_id,
            'sender_id' => $this->sender_id, 'type' => $this->type, 'body' => $this->body,
            'amount' => $this->amount ? (float) $this->amount : null,
            'sale_offer_id' => $this->sale_offer_id,
            'attachment_url' => $this->attachmentUrl(),
            'attachment_name' => $this->attachment_name,
            'attachment_mime' => $this->attachment_mime,
            'read_at' => $this->read_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String()];
    }
}
