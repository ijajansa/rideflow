<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleReview extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['rating' => 'int']; }
    public function deal() { return $this->belongsTo(SaleDeal::class, 'sale_deal_id'); }
    public function reviewer() { return $this->belongsTo(User::class, 'reviewer_id'); }
    public function reviewee() { return $this->belongsTo(User::class, 'reviewee_id'); }
}
