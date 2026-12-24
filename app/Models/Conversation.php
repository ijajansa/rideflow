<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Conversation extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['last_message_at' => 'datetime']; }
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
    public function buyer() { return $this->belongsTo(User::class, 'buyer_id'); }
    public function seller() { return $this->belongsTo(User::class, 'seller_id'); }
    public function messages() { return $this->hasMany(Message::class)->orderBy('id'); }
    public function lastMessage() { return $this->hasOne(Message::class)->latestOfMany(); }
    public function involves(int $userId): bool { return $this->buyer_id === $userId || $this->seller_id === $userId; }
}
