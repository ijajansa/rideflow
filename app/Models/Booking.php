<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Booking extends Model {
    public const STATUSES = ['pending','confirmed','on_trip','returned','settled','completed','rejected','cancelled'];
    public const BLOCKING = ['pending','confirmed','on_trip'];
    protected $fillable = ['booking_code','customer_id','bike_id','store_id','vendor_id','source','status',
        'starts_at','ends_at','duration_hours','price_breakdown','rent_amount','deposit_amount',
        'delivery_type','delivery_charge','delivery_address','delivery_pincode','total_amount','amount_paid',
        'payment_status','payment_method','payment_reference','notes','cancelled_at','cancellation_charge',
        'refund_amount','reminder_sent_at','created_by','trip_started_at','trip_ended_at','start_odometer','end_odometer',
        'start_fuel','end_fuel','trip_start_notes','trip_end_notes','extra_hours','extra_hours_amount','damage_amount',
        'accident_flag','early_return_minutes','early_return_refund','extra_payable_amount','settled_at',
        'settlement_method','settlement_reference','overdue_alerted_at','vehicle_type','driver_option','driver_charge','km_per_day','extra_km_charge','included_km','driven_km','extra_km','extra_km_amount'];
    protected function casts(): array {
        return ['starts_at'=>'datetime','ends_at'=>'datetime','cancelled_at'=>'datetime','reminder_sent_at'=>'datetime',
            'trip_started_at'=>'datetime','trip_ended_at'=>'datetime','settled_at'=>'datetime','overdue_alerted_at'=>'datetime','accident_flag'=>'boolean',
            'extra_hours_amount'=>'decimal:2','damage_amount'=>'decimal:2','early_return_refund'=>'decimal:2','extra_payable_amount'=>'decimal:2',
            'rent_amount'=>'decimal:2','deposit_amount'=>'decimal:2','delivery_charge'=>'decimal:2','driver_charge'=>'decimal:2','extra_km_charge'=>'decimal:2','extra_km_amount'=>'decimal:2',
            'total_amount'=>'decimal:2','amount_paid'=>'decimal:2','cancellation_charge'=>'decimal:2','refund_amount'=>'decimal:2'];
    }
    public function customer() { return $this->belongsTo(User::class, 'customer_id'); }
    public function bike() { return $this->belongsTo(Bike::class); }
    public function store() { return $this->belongsTo(Store::class); }
    public function vendor() { return $this->belongsTo(Vendor::class); }
    public function payments() { return $this->hasMany(BookingPayment::class); }
    public function tripPhotos() { return $this->hasMany(TripPhoto::class); }
    public function damageItems() { return $this->hasMany(DamageItem::class); }
    public function extensions() { return $this->hasMany(BookingExtension::class)->latest(); }
    public function gpsLocations() { return $this->hasMany(GpsLocation::class)->orderBy('recorded_at'); }
    public function deliveryTasks() { return $this->hasMany(DeliveryTask::class)->orderBy('scheduled_at'); }
    public function getIsOverdueAttribute(): bool { return $this->status === 'on_trip' && $this->ends_at->isPast(); }
    protected $appends = ['is_overdue'];
    /** Newest first — the default order for every booking list (customer + backend). */
    public function scopeNewestFirst($q) { return $q->orderByDesc('created_at')->orderByDesc('id'); }
    public function getIsUpcomingAttribute(): bool { return in_array($this->status, self::BLOCKING) && $this->ends_at->isFuture(); }
}
