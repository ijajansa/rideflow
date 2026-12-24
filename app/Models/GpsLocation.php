<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class GpsLocation extends Model {
    protected $fillable = ['bike_id','booking_id','device_id','latitude','longitude','speed_kmh','ignition','battery_percent','source','recorded_at'];
    protected $appends = ['map_url'];
    protected function casts(): array {
        return ['latitude'=>'float','longitude'=>'float','speed_kmh'=>'float','ignition'=>'boolean','recorded_at'=>'datetime'];
    }
    public function bike() { return $this->belongsTo(Bike::class); }
    public function booking() { return $this->belongsTo(Booking::class); }
    public function getMapUrlAttribute(): string {
        return 'https://www.google.com/maps?q='.$this->latitude.','.$this->longitude;
    }
}
