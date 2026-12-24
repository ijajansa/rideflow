<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleDeal extends Model {
    protected $guarded = ['id'];
    protected function casts(): array {
        return ['final_price' => 'float', 'token_amount' => 'float', 'meeting_at' => 'datetime',
            'buyer_confirmed_at' => 'datetime', 'seller_confirmed_at' => 'datetime', 'completed_at' => 'datetime'];
    }
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
    public function offer() { return $this->belongsTo(SaleOffer::class, 'sale_offer_id'); }
    public function buyer() { return $this->belongsTo(User::class, 'buyer_id'); }
    public function seller() { return $this->belongsTo(User::class, 'seller_id'); }
    public function reviews() { return $this->hasMany(SaleReview::class); }
}
