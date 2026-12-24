<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class CustomerDocument extends Model {
    public const TYPES = ['aadhaar','driving_licence'];
    protected $fillable = ['user_id','type','number','file_path','status','rejection_reason','verified_by','verified_at'];
    protected $appends = ['masked_number','has_file'];
    protected function casts(): array { return ['verified_at'=>'datetime']; }
    public function user() { return $this->belongsTo(User::class); }
    public function getMaskedNumberAttribute(): ?string {
        if (!$this->number) return null;
        $clean = preg_replace('/\s+/', '', $this->number);
        return strlen($clean) > 4 ? str_repeat('•', max(0, strlen($clean)-4)).substr($clean, -4) : $clean;
    }
    public function getHasFileAttribute(): bool { return (bool) $this->file_path; }
    protected $hidden = ['file_path'];
}
