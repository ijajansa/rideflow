<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Message extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['amount' => 'float', 'read_at' => 'datetime']; }
    public function conversation() { return $this->belongsTo(Conversation::class); }
    public function sender() { return $this->belongsTo(User::class, 'sender_id'); }
    public function offer() { return $this->belongsTo(SaleOffer::class, 'sale_offer_id'); }
}
