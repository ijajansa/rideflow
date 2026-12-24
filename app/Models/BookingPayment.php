<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class BookingPayment extends Model {
    protected $fillable = ['booking_id','amount','method','status','reference','payload'];
    protected function casts(): array { return ['amount'=>'decimal:2','payload'=>'array']; }
    public function booking() { return $this->belongsTo(Booking::class); }
}
