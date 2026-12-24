<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class BikeCategory extends Model {
    protected $fillable = ['name','slug','description','hourly_price','daily_price','weekly_price','deposit_amount','is_active','sort_order'];
    protected function casts(): array { return ['is_active'=>'boolean','hourly_price'=>'decimal:2','daily_price'=>'decimal:2','weekly_price'=>'decimal:2','deposit_amount'=>'decimal:2']; }
    public function bikes() { return $this->hasMany(Bike::class, 'category_id'); }
}
