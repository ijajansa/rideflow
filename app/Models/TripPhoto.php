<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class TripPhoto extends Model {
    public const ANGLES = ['front','back','left','right'];
    protected $fillable = ['booking_id','phase','angle','file_path','uploaded_by'];
    protected $appends = ['url'];
    public function booking() { return $this->belongsTo(Booking::class); }
    public function getUrlAttribute(): string { return '/trip-photos/'.$this->id; }
}
