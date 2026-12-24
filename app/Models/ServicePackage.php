<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class ServicePackage extends Model {
    protected $fillable = ['store_id','name','description','price','duration_minutes','vehicle_type','is_active','sort_order'];
    protected $appends = ['is_platform'];
    protected function casts(): array { return ['is_active'=>'boolean','price'=>'decimal:2']; }
    public function store() { return $this->belongsTo(Store::class); }
    public function getIsPlatformAttribute(): bool { return $this->store_id === null; }
    /** Platform packages + the given store's own packages. */
    public function scopeForStore($q, ?int $storeId) {
        return $q->where(fn($w) => $w->whereNull('store_id')->orWhere('store_id', $storeId));
    }
}
