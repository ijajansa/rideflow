<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

/** One browser web-push subscription (endpoint + keys) per device/browser. */
class PushSubscription extends Model {
    protected $fillable = ['user_id','endpoint','endpoint_hash','p256dh','auth','user_agent','last_used_at'];
    protected $hidden = ['endpoint','p256dh','auth','endpoint_hash'];
    protected function casts(): array { return ['last_used_at' => 'datetime']; }
    public function user() { return $this->belongsTo(User::class); }
    public static function hashEndpoint(string $endpoint): string { return hash('sha256', $endpoint); }
}
