<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class GpsCommand extends Model {
    protected $fillable = ['bike_id','requested_by','command','reason','status','provider','provider_response','speed_at_command'];
    protected function casts(): array { return ['speed_at_command'=>'float']; }
    public function bike() { return $this->belongsTo(Bike::class); }
    public function requester() { return $this->belongsTo(User::class, 'requested_by'); }
}
