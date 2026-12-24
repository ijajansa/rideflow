<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartSale extends Model {
    protected $fillable = ['store_id','sale_code','customer_id','customer_name','customer_phone','subtotal','gst_total','total','payment_method','payment_status','sold_by'];
    protected function casts(): array { return ['subtotal'=>'decimal:2','gst_total'=>'decimal:2','total'=>'decimal:2']; }
    public function store() { return $this->belongsTo(Store::class); }
    public function items() { return $this->hasMany(PartSaleItem::class); }
    public function seller() { return $this->belongsTo(User::class, 'sold_by'); }
}
