<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartOrderEvent extends Model {
    protected $fillable = ['part_order_id','status','note','created_by'];
    public function order() { return $this->belongsTo(PartOrder::class, 'part_order_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
