<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Store extends Model {
    protected $fillable = ['vendor_id','name','city','address','phone','email','delivery_charge','is_active','latitude','longitude','geofence_radius_km'];
    protected function casts(): array { return ['is_active'=>'boolean','delivery_charge'=>'decimal:2','latitude'=>'float','longitude'=>'float','geofence_radius_km'=>'integer']; }
    public function vendor() { return $this->belongsTo(Vendor::class); }
    public function spareParts() { return $this->hasMany(SparePart::class); }
    public function partOrders() { return $this->hasMany(PartOrder::class); }
    public function bikes() { return $this->hasMany(Bike::class); }
    public function managers() { return $this->hasMany(User::class)->where('role','store_manager'); }
}
