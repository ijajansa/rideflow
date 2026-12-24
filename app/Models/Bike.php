<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Bike extends Model {
    public const STATUSES = ['available','on_trip','maintenance','inactive'];
    protected $fillable = ['store_id','category_id','name','model','registration_number','year','fuel','transmission','cc','image_path','odometer','insurance_expiry','puc_expiry','rc_expiry','status','gps_device_id','description','is_immobilised','immobilised_at'];
    protected $appends = ['image_url','compliance'];
    protected function casts(): array { return ['insurance_expiry'=>'date:Y-m-d','puc_expiry'=>'date:Y-m-d','rc_expiry'=>'date:Y-m-d','is_immobilised'=>'boolean','immobilised_at'=>'datetime']; }
    public function bookings() { return $this->hasMany(Booking::class); }
    public function gpsLocations() { return $this->hasMany(GpsLocation::class)->latest('recorded_at'); }
    public function latestGpsLocation() { return $this->hasOne(GpsLocation::class)->latestOfMany('recorded_at'); }
    public function gpsCommands() { return $this->hasMany(GpsCommand::class)->latest(); }
    public function gpsAlerts() { return $this->hasMany(GpsAlert::class)->latest(); }
    /** Active (on-trip) booking for this bike, if any. */
    public function activeBooking() { return $this->hasOne(Booking::class)->where('status','on_trip')->latestOfMany('id'); }
    /** PUC / Insurance / RC icon status: valid | expiring (<=30d) | expired | unknown */
    public function getComplianceAttribute(): array {
        $mk = function ($date) {
            if (!$date) return ['status'=>'unknown','expiry'=>null];
            $d = \Illuminate\Support\Carbon::parse($date);
            return ['status'=> $d->isPast() ? 'expired' : ($d->lte(now()->addDays(30)) ? 'expiring' : 'valid'),
                    'expiry'=> $d->toDateString()];
        };
        return ['puc'=>$mk($this->puc_expiry),'insurance'=>$mk($this->insurance_expiry),'rc'=>$mk($this->rc_expiry)];
    }
    public function store() { return $this->belongsTo(Store::class); }
    public function category() { return $this->belongsTo(BikeCategory::class, 'category_id'); }
    public function getImageUrlAttribute(): string {
        if (!$this->image_path) return '/images/bikes/default.svg';
        return str_starts_with($this->image_path, '/') || str_starts_with($this->image_path, 'http') ? $this->image_path : '/storage/'.$this->image_path;
    }
    public function scopePubliclyVisible($q) {
        return $q->where('status','!=','inactive')->whereHas('store', fn($s)=>$s->where('is_active', true))
                 ->whereHas('category', fn($c)=>$c->where('is_active', true));
    }
}
