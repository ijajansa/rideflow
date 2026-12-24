<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class VendorPayout extends Model {
    protected $fillable = ['vendor_id','amount','method','reference','notes','paid_at','created_by'];
    protected function casts(): array { return ['amount'=>'decimal:2','paid_at'=>'date:Y-m-d']; }
    public function vendor() { return $this->belongsTo(Vendor::class); }
    public function creator() { return $this->belongsTo(User::class,'created_by'); }
}
