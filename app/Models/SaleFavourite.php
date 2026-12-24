<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SaleFavourite extends Model {
    protected $guarded = ['id'];
    public function user() { return $this->belongsTo(User::class); }
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
}
