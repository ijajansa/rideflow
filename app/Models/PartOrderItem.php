<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartOrderItem extends Model {
    protected $fillable = ['part_order_id','spare_part_id','name_snapshot','sku_snapshot','brand_snapshot',
        'image_snapshot','qty','unit_price','gst_percent','line_subtotal','line_gst','line_total'];
    protected $appends = ['image_url'];
    protected function casts(): array {
        return ['unit_price'=>'decimal:2','gst_percent'=>'decimal:2','line_subtotal'=>'decimal:2',
            'line_gst'=>'decimal:2','line_total'=>'decimal:2'];
    }
    public function order() { return $this->belongsTo(PartOrder::class, 'part_order_id'); }
    public function part() { return $this->belongsTo(SparePart::class, 'spare_part_id'); }
    public function getImageUrlAttribute(): ?string { return SparePart::imageUrlFor($this->image_snapshot); }
}
