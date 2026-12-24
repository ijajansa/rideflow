<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
class User extends Authenticatable {
    use HasFactory, Notifiable;
    protected $fillable = ['name','email','phone','address','city','pincode','role','vendor_id','store_id','status','password'];
    protected $hidden = ['password','remember_token'];
    protected function casts(): array { return ['email_verified_at'=>'datetime','password'=>'hashed']; }
    public function documents() { return $this->hasMany(CustomerDocument::class); }
    public function pushSubscriptions() { return $this->hasMany(PushSubscription::class); }
    public function bookings() { return $this->hasMany(Booking::class, 'customer_id'); }
    public function hasRequiredDocuments(): bool {
        $types = $this->documents()->whereNotNull('file_path')->pluck('type')->all();
        return in_array('aadhaar', $types, true) && in_array('driving_licence', $types, true);
    }
    /** Both Aadhaar + licence verified by superadmin / store vendor. Required before a booking can be confirmed. */
    public function hasVerifiedDocuments(): bool {
        $types = $this->documents()->where('status', 'verified')->pluck('type')->all();
        return in_array('aadhaar', $types, true) && in_array('driving_licence', $types, true);
    }
    public function vendor() { return $this->belongsTo(Vendor::class); }
    public function store() { return $this->belongsTo(Store::class); }
    public function isSuperadmin(): bool { return $this->role === 'superadmin'; }
    /** Store ids this user may manage (vendor: all own stores; manager: assigned store). */
    public function manageableStoreIds(): array {
        // Superadmin can do everything a vendor can, across every store.
        if ($this->role === 'superadmin') return Store::pluck('id')->all();
        if ($this->role === 'vendor' && $this->vendor_id) return Store::where('vendor_id', $this->vendor_id)->pluck('id')->all();
        if (in_array($this->role, ['store_manager','delivery_staff'], true) && $this->store_id) return [$this->store_id];
        return [];
    }
    public function homePath(): string {
        return match($this->role) { 'superadmin'=>'/admin', 'vendor','store_manager'=>'/panel','delivery_staff'=>'/panel/deliveries', 'mechanic'=>'/', default=>'/my/bookings' };
    }
}
