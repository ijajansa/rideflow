<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class SparePart extends Model {
    public const CATEGORIES = ['engine','brakes','electrical','tyres','body','filters','oils','other'];
    protected $fillable = ['store_id','name','sku','brand','category','compatible_vehicles','purchase_price','selling_price','gst_percent','stock_qty','low_stock_threshold','unit','is_active','image_path','description'];
    protected $appends = ['is_low_stock','stock_value','image_url','price_incl_gst'];
    protected function casts(): array { return ['is_active'=>'boolean','purchase_price'=>'decimal:2','selling_price'=>'decimal:2','gst_percent'=>'decimal:2']; }
    public function store() { return $this->belongsTo(Store::class); }
    public function movements() { return $this->hasMany(PartStockMovement::class)->latest(); }
    public function getIsLowStockAttribute(): bool { return $this->stock_qty <= $this->low_stock_threshold; }
    public function getStockValueAttribute(): float { return round($this->stock_qty * (float) $this->purchase_price, 2); }
    public function getImageUrlAttribute(): ?string { return self::imageUrlFor($this->image_path); }
    /** Seed images are public asset paths; vendor uploads live on the public disk. */
    public static function imageUrlFor(?string $path): ?string {
        if (!$path) return null;
        return str_starts_with($path, '/') || str_starts_with($path, 'http') ? $path : '/storage/'.$path;
    }
    public function getPriceInclGstAttribute(): float {
        return round((float) $this->selling_price * (1 + (float) $this->gst_percent / 100), 2);
    }
    public function scopeLowStock($q) { return $q->whereColumn('stock_qty', '<=', 'low_stock_threshold'); }
}
