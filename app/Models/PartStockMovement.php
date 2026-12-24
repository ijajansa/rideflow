<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartStockMovement extends Model {
    protected $fillable = ['spare_part_id','store_id','type','qty_change','qty_after','unit_cost','supplier','invoice_no','reason','reference','created_by'];
    protected function casts(): array { return ['unit_cost'=>'decimal:2']; }
    public function part() { return $this->belongsTo(SparePart::class, 'spare_part_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
