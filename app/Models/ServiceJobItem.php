<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class ServiceJobItem extends Model {
    protected $fillable = ['service_job_id','kind','spare_part_id','description','sku_snapshot','qty','unit_price',
        'gst_percent','line_subtotal','line_gst','line_total','is_additional','stock_deducted'];
    protected function casts(): array {
        return ['unit_price'=>'decimal:2','gst_percent'=>'decimal:2','line_subtotal'=>'decimal:2','line_gst'=>'decimal:2',
            'line_total'=>'decimal:2','is_additional'=>'boolean','stock_deducted'=>'boolean'];
    }
    public function job() { return $this->belongsTo(ServiceJob::class, 'service_job_id'); }
    public function part() { return $this->belongsTo(SparePart::class, 'spare_part_id'); }
}
