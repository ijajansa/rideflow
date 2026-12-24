<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class GpsAlert extends Model {
    public const TYPES = ['geofence','overspeed','offline','overdue'];
    protected $fillable = ['bike_id','store_id','booking_id','type','message','latitude','longitude','acknowledged_at','acknowledged_by'];
    protected $appends = ['map_url'];
    protected function casts(): array {
        return ['latitude'=>'float','longitude'=>'float','acknowledged_at'=>'datetime'];
    }
    public function bike() { return $this->belongsTo(Bike::class); }
    public function store() { return $this->belongsTo(Store::class); }
    public function booking() { return $this->belongsTo(Booking::class); }
    public function acknowledger() { return $this->belongsTo(User::class, 'acknowledged_by'); }
    public function getMapUrlAttribute(): ?string {
        return $this->latitude !== null ? 'https://www.google.com/maps?q='.$this->latitude.','.$this->longitude : null;
    }
}
