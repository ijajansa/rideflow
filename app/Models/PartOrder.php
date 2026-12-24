<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class PartOrder extends Model {
    public const STATUSES = ['placed','confirmed','packed','ready_for_pickup','out_for_delivery','delivered','cancelled'];
    /** Statuses whose ex-GST value counts as shop income in earnings/reports. */
    public const EARNING_STATUSES = ['confirmed','packed','ready_for_pickup','out_for_delivery','delivered'];
    public const TRANSITIONS = [
        'placed' => ['confirmed','cancelled'],
        'confirmed' => ['packed','cancelled'],
        'packed' => ['ready_for_pickup','out_for_delivery'],
        'ready_for_pickup' => ['delivered'],
        'out_for_delivery' => ['delivered'],
        'delivered' => [], 'cancelled' => [],
    ];
    protected $fillable = ['order_code','store_id','customer_id','customer_name','customer_phone','customer_email',
        'fulfillment','delivery_address','delivery_city','delivery_pincode','subtotal','gst_total','delivery_charge',
        'total','payment_method','payment_status','payment_reference','status','stock_deducted','notes',
        'cancel_reason','delivered_at','cancelled_at'];
    protected $appends = ['can_cancel','next_statuses'];
    protected function casts(): array {
        return ['subtotal'=>'decimal:2','gst_total'=>'decimal:2','delivery_charge'=>'decimal:2','total'=>'decimal:2',
            'stock_deducted'=>'boolean','delivered_at'=>'datetime','cancelled_at'=>'datetime'];
    }
    public function store() { return $this->belongsTo(Store::class); }
    public function customer() { return $this->belongsTo(User::class, 'customer_id'); }
    public function items() { return $this->hasMany(PartOrderItem::class); }
    public function events() { return $this->hasMany(PartOrderEvent::class)->orderBy('id'); }
    /** Cancel policy: free cancellation until the order is packed. */
    public function getCanCancelAttribute(): bool { return in_array($this->status, ['placed','confirmed'], true); }
    public function getNextStatusesAttribute(): array {
        $next = self::TRANSITIONS[$this->status] ?? [];
        // Fulfillment decides the packed -> hand-off step.
        if ($this->status === 'packed') {
            $next = [$this->fulfillment === 'delivery' ? 'out_for_delivery' : 'ready_for_pickup'];
        }
        return $next;
    }
    public function scopeNewestFirst($q) { return $q->orderByDesc('created_at')->orderByDesc('id'); }
}
