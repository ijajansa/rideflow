<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class BookingExtension extends Model {
    protected $fillable = ['booking_id','requested_by','old_ends_at','new_ends_at','reason','status',
        'amount','price_breakdown','payment_status','payment_method','decided_by','decided_at'];
    protected function casts(): array {
        return ['old_ends_at'=>'datetime','new_ends_at'=>'datetime','decided_at'=>'datetime','amount'=>'decimal:2'];
    }
    public function booking() { return $this->belongsTo(Booking::class); }
    public function requester() { return $this->belongsTo(User::class, 'requested_by'); }
}
