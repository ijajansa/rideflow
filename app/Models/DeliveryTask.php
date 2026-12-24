<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class DeliveryTask extends Model {
    public const KINDS = ['delivery','return_pickup'];
    public const STATUSES = ['scheduled','out_for_delivery','delivered','collected','cancelled'];
    protected $fillable = ['booking_id','vendor_id','store_id','kind','status','assigned_to','assigned_name',
        'scheduled_at','completed_at','address','pincode','charge','charge_collected','notes'];
    protected $appends = ['map_url','status_label'];
    protected function casts(): array { return ['scheduled_at'=>'datetime','completed_at'=>'datetime','charge'=>'decimal:2','charge_collected'=>'boolean']; }
    public function booking() { return $this->belongsTo(Booking::class); }
    public function store() { return $this->belongsTo(Store::class); }
    public function vendor() { return $this->belongsTo(Vendor::class); }
    public function assignee() { return $this->belongsTo(User::class,'assigned_to'); }
    public function getMapUrlAttribute(): ?string {
        $q = trim(($this->address ?? '').' '.($this->pincode ?? ''));
        return $q ? 'https://www.google.com/maps/search/?api=1&query='.urlencode($q) : null;
    }
    public function getStatusLabelAttribute(): string {
        return match($this->status) {
            'scheduled' => $this->kind === 'delivery' ? 'Delivery scheduled' : 'Return pickup scheduled',
            'out_for_delivery' => $this->kind === 'delivery' ? 'Out for delivery' : 'Staff on the way to collect',
            'delivered' => 'Delivered', 'collected' => 'Collected', 'cancelled' => 'Cancelled',
            default => ucfirst(str_replace('_',' ',$this->status)),
        };
    }
    /** Create/sync delivery + return-pickup tasks for a delivery booking. */
    public static function syncForBooking(Booking $b): void {
        if ($b->delivery_type !== 'delivery' || in_array($b->status,['cancelled','rejected'],true)) return;
        foreach ([['delivery',$b->starts_at,(float)$b->delivery_charge],['return_pickup',$b->ends_at,0.0]] as [$kind,$at,$charge]) {
            static::firstOrCreate(['booking_id'=>$b->id,'kind'=>$kind], [
                'vendor_id'=>$b->vendor_id,'store_id'=>$b->store_id,'status'=>'scheduled',
                'scheduled_at'=>$at,'address'=>$b->delivery_address,'pincode'=>$b->delivery_pincode,'charge'=>$charge,
                'charge_collected'=> $kind==='delivery' && in_array($b->payment_status,['paid','partially_refunded'],true),
            ]);
        }
    }
}
