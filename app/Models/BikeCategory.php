<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
/** Unified rental category (bike + car). Pricing/terms are superadmin-only. */
class BikeCategory extends Model {
    protected $fillable = ['name','slug','vehicle_type','description','hourly_price','daily_price','weekly_price','deposit_amount','km_per_day','extra_km_charge','driver_available','driver_charge_per_day','is_active','sort_order'];
    protected function casts(): array { return ['is_active'=>'boolean','driver_available'=>'boolean','hourly_price'=>'decimal:2','daily_price'=>'decimal:2','weekly_price'=>'decimal:2','deposit_amount'=>'decimal:2','extra_km_charge'=>'decimal:2','driver_charge_per_day'=>'decimal:2']; }
    public function bikes() { return $this->hasMany(Bike::class, 'category_id'); }
    public function scopeOfType($q, ?string $type) {
        return in_array($type, Bike::VEHICLE_TYPES, true) ? $q->where('vehicle_type', $type) : $q;
    }
}
