<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

/** Append-only audit trail for key actions (verify/confirm/settlement/immobilise/payout/booking created). */
class AuditLog extends Model {
    protected $fillable = ['user_id','action','subject_type','subject_id','booking_id','store_id','vendor_id','description','meta','ip_address'];
    protected function casts(): array { return ['meta' => 'array']; }
    public function user() { return $this->belongsTo(User::class); }
    public function booking() { return $this->belongsTo(Booking::class); }
    public function store() { return $this->belongsTo(Store::class); }
    public function vendor() { return $this->belongsTo(Vendor::class); }

    /** Record an action. Never throws — auditing must not break the business flow. */
    public static function record(string $action, string $description, ?User $actor = null,
        ?Booking $booking = null, ?string $subjectType = null, ?int $subjectId = null, array $meta = []): ?self {
        try {
            return static::create([
                'user_id' => $actor?->id ?? auth()->id(),
                'action' => $action,
                'subject_type' => $subjectType ?? ($booking ? 'booking' : null),
                'subject_id' => $subjectId ?? $booking?->id,
                'booking_id' => $booking?->id,
                'store_id' => $booking?->store_id ?? ($meta['store_id'] ?? null),
                'vendor_id' => $booking?->vendor_id ?? ($meta['vendor_id'] ?? null),
                'description' => mb_substr($description, 0, 500),
                'meta' => $meta ?: null,
                'ip_address' => request()?->ip(),
            ]);
        } catch (\Throwable) {
            return null;
        }
    }
}
