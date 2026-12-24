<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartSaleItem extends Model {
    protected $fillable = ['part_sale_id','spare_part_id','name_snapshot','sku_snapshot','qty','unit_price','gst_percent','line_subtotal','line_gst','line_total'];
    protected function casts(): array { return ['unit_price'=>'decimal:2','gst_percent'=>'decimal:2','line_subtotal'=>'decimal:2','line_gst'=>'decimal:2','line_total'=>'decimal:2']; }
    public function sale() { return $this->belongsTo(PartSale::class, 'part_sale_id'); }
    public function part() { return $this->belongsTo(SparePart::class, 'spare_part_id'); }
}
