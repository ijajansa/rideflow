<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SparePart extends Model {
    public const CATEGORIES = ['engine','brakes','electrical','tyres','body','filters','oils','other'];
    protected $fillable = ['store_id','name','sku','brand','category','compatible_vehicles','purchase_price','selling_price','gst_percent','stock_qty','low_stock_threshold','unit','is_active'];
    protected $appends = ['is_low_stock','stock_value'];
    protected function casts(): array { return ['is_active'=>'boolean','purchase_price'=>'decimal:2','selling_price'=>'decimal:2','gst_percent'=>'decimal:2']; }
    public function store() { return $this->belongsTo(Store::class); }
    public function movements() { return $this->hasMany(PartStockMovement::class)->latest(); }
    public function getIsLowStockAttribute(): bool { return $this->stock_qty <= $this->low_stock_threshold; }
    public function getStockValueAttribute(): float { return round($this->stock_qty * (float) $this->purchase_price, 2); }
    public function scopeLowStock($q) { return $q->whereColumn('stock_qty', '<=', 'low_stock_threshold'); }
}
