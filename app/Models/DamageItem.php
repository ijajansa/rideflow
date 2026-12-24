<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class DamageItem extends Model {
    protected $fillable = ['booking_id','angle','description','amount','is_accident','created_by'];
    protected function casts(): array { return ['amount'=>'decimal:2','is_accident'=>'boolean']; }
    public function booking() { return $this->belongsTo(Booking::class); }
}
