<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleOffer extends Model {
    protected $guarded = ['id'];
    protected function casts(): array {
        return ['amount' => 'float', 'counter_amount' => 'float', 'expires_at' => 'datetime', 'responded_at' => 'datetime'];
    }
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
    public function buyer() { return $this->belongsTo(User::class, 'buyer_id'); }
    public function events() { return $this->hasMany(SaleOfferEvent::class)->orderBy('id'); }
    public function deal() { return $this->hasOne(SaleDeal::class); }
    public function isOpen(): bool {
        return in_array($this->status, ['pending', 'countered'], true)
            && (!$this->expires_at || $this->expires_at->isFuture());
    }
}
