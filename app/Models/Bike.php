<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Bike extends Model {
    public const STATUSES = ['available','on_trip','maintenance','inactive'];
    /** Phase 8: this table is the unified vehicle table — bikes and cars. */
    public const VEHICLE_TYPES = ['bike','car'];
    public const FUELS = ['petrol','diesel','cng','electric'];
    protected $fillable = ['store_id','category_id','vehicle_type','name','model','registration_number','year','fuel','transmission','cc','seats','ac','luggage_bags','doors','km_per_day','extra_km_charge','driver_available','driver_charge_per_day','fastag_note','image_path','odometer','insurance_expiry','puc_expiry','rc_expiry','status','gps_device_id','description','is_immobilised','immobilised_at'];
    protected $appends = ['image_url','compliance','rental_terms'];
    protected function casts(): array { return ['insurance_expiry'=>'date:Y-m-d','puc_expiry'=>'date:Y-m-d','rc_expiry'=>'date:Y-m-d','is_immobilised'=>'boolean','immobilised_at'=>'datetime','ac'=>'boolean','driver_available'=>'boolean','extra_km_charge'=>'decimal:2','driver_charge_per_day'=>'decimal:2']; }
    public function getIsCarAttribute(): bool { return $this->vehicle_type === 'car'; }
    /**
     * Effective rental terms: per-vehicle override wins, else the category
     * (superadmin-set) term. km_per_day null = unlimited km.
     */
    public function getRentalTermsAttribute(): array {
        // No lazy query in lists: terms resolve when category is eager-loaded (cards/detail/checkout).
        $c = $this->relationLoaded('category') ? $this->category : null;
        return [
            'km_per_day' => $this->km_per_day ?? $c?->km_per_day,
            'extra_km_charge' => (float) ($this->extra_km_charge ?? $c?->extra_km_charge ?? 0),
            'driver_available' => $this->driver_available ?? (bool) ($c?->driver_available ?? false),
            'driver_charge_per_day' => (float) ($this->driver_charge_per_day ?? $c?->driver_charge_per_day ?? 0),
        ];
    }
    public function scopeOfType($q, ?string $type) {
        return in_array($type, self::VEHICLE_TYPES, true) ? $q->where('bikes.vehicle_type', $type) : $q;
    }
    public function bookings() { return $this->hasMany(Booking::class); }
    public function serviceJobs() { return $this->hasMany(ServiceJob::class)->latest(); }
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
        if (!$this->image_path) return $this->vehicle_type === 'car' ? '/images/cars/default.jpg' : '/images/bikes/default.svg';
        return str_starts_with($this->image_path, '/') || str_starts_with($this->image_path, 'http') ? $this->image_path : '/storage/'.$this->image_path;
    }
    public function scopePubliclyVisible($q) {
        return $q->where('status','!=','inactive')->whereHas('store', fn($s)=>$s->where('is_active', true))
                 ->whereHas('category', fn($c)=>$c->where('is_active', true));
    }
}
