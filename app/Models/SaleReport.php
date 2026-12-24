<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleReport extends Model {
    protected $guarded = ['id'];
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
    public function reporter() { return $this->belongsTo(User::class, 'reporter_id'); }
}
