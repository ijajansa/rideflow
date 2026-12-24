<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Vendor extends Model {
    protected $fillable = ['name','slug','email','phone','status','notes','commission_percent'];
    protected function casts(): array { return ['commission_percent'=>'decimal:2']; }
    public function payouts() { return $this->hasMany(VendorPayout::class)->latest('paid_at'); }
    public function bookings() { return $this->hasMany(Booking::class); }
    /** Per-vendor commission % if set, else platform global. */
    public function effectiveCommissionPercent(): float {
        if ($this->commission_percent !== null) return (float) $this->commission_percent;
        return (float) (PlatformSetting::allSettings()['commission_percent'] ?? 10);
    }
    public function stores() { return $this->hasMany(Store::class); }
    public function users() { return $this->hasMany(User::class); }
    public function owner() { return $this->hasOne(User::class)->where('role','vendor'); }
    public function bikes() { return $this->hasManyThrough(Bike::class, Store::class); }
}
