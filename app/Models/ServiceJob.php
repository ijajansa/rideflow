<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class ServiceJob extends Model {
    public const STATUSES = ['booked','received','inspection','approved','in_progress','quality_check','ready','delivered','cancelled'];
    public const OPEN = ['booked','received','inspection','approved','in_progress','quality_check','ready'];
    /** Allowed forward transitions (estimate approval itself moves inspection -> approved). */
    public const TRANSITIONS = [
        'booked' => ['received','cancelled'],
        'received' => ['inspection','cancelled'],
        'inspection' => ['cancelled'],
        'approved' => ['in_progress','cancelled'],
        'in_progress' => ['quality_check','cancelled'],
        'quality_check' => ['ready','in_progress'],
        'ready' => ['delivered'],
        'delivered' => [],
        'cancelled' => [],
    ];
    protected $fillable = ['job_code','store_id','customer_id','customer_name','customer_phone','source','vehicle_type',
        'vehicle_registration','vehicle_model','bike_id','package_id','issue_description','scheduled_at','pickup_drop',
        'pickup_address','status','mechanic_id','mechanic_name','odometer_in','estimate_status','estimate_approved_at',
        'estimate_approved_by','needs_reapproval','labour_total','parts_total','gst_total','grand_total','amount_paid',
        'payment_method','payment_status','next_service_km','next_service_date','delivered_at','cancelled_at','notes','created_by'];
    protected $appends = ['balance_due','is_open'];
    protected function casts(): array {
        return ['scheduled_at'=>'datetime','estimate_approved_at'=>'datetime','delivered_at'=>'datetime','cancelled_at'=>'datetime',
            'next_service_date'=>'date:Y-m-d','needs_reapproval'=>'boolean',
            'labour_total'=>'decimal:2','parts_total'=>'decimal:2','gst_total'=>'decimal:2','grand_total'=>'decimal:2','amount_paid'=>'decimal:2'];
    }
    public function store() { return $this->belongsTo(Store::class); }
    public function customer() { return $this->belongsTo(User::class, 'customer_id'); }
    public function bike() { return $this->belongsTo(Bike::class); }
    public function package() { return $this->belongsTo(ServicePackage::class, 'package_id'); }
    public function mechanic() { return $this->belongsTo(User::class, 'mechanic_id'); }
    public function items() { return $this->hasMany(ServiceJobItem::class)->orderBy('id'); }
    public function events() { return $this->hasMany(ServiceJobEvent::class)->orderBy('id'); }
    public function getBalanceDueAttribute(): float { return round(max(0, (float) $this->grand_total - (float) $this->amount_paid), 2); }
    public function getIsOpenAttribute(): bool { return in_array($this->status, self::OPEN, true); }
}
