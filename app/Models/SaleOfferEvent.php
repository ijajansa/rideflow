<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleOfferEvent extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['amount' => 'float']; }
    public function offer() { return $this->belongsTo(SaleOffer::class, 'sale_offer_id'); }
    public function actor() { return $this->belongsTo(User::class, 'actor_id'); }
}
