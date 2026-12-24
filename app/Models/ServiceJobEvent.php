<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class ServiceJobEvent extends Model {
    protected $fillable = ['service_job_id','status','note','created_by'];
    public function job() { return $this->belongsTo(ServiceJob::class, 'service_job_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
