<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class SaleListing extends Model {
    protected $guarded = ['id'];
    protected $appends = ['title', 'photo_url'];
    protected function casts(): array {
        return ['negotiable' => 'boolean', 'featured' => 'boolean', 'year' => 'int', 'km_driven' => 'int',
            'owners_count' => 'int', 'views_count' => 'int', 'expected_price' => 'float',
            'listing_fee_amount' => 'float', 'featured_fee_amount' => 'float',
            'insurance_valid_until' => 'date:Y-m-d', 'published_at' => 'datetime',
            'expires_at' => 'datetime', 'sold_at' => 'datetime'];
    }
    public function seller() { return $this->belongsTo(User::class, 'seller_id'); }
    public function photos() { return $this->hasMany(SaleListingPhoto::class)->orderBy('sort_order')->orderBy('id'); }
    public function offers() { return $this->hasMany(SaleOffer::class); }
    public function favourites() { return $this->hasMany(SaleFavourite::class); }
    public function reports() { return $this->hasMany(SaleReport::class); }
    public function deal() { return $this->hasOne(SaleDeal::class); }
    public function getTitleAttribute(): string {
        return trim($this->year . ' ' . $this->brand . ' ' . $this->model . ' ' . ($this->variant ?? ''));
    }
    public function getPhotoUrlAttribute(): ?string {
        $photo = $this->relationLoaded('photos') ? $this->photos->first() : $this->photos()->first();
        return $photo?->url;
    }
    public function isLive(): bool {
        return $this->status === 'live' && (!$this->expires_at || $this->expires_at->isFuture());
    }
    public function scopeLive($q) {
        return $q->where('status', 'live')->where(fn($w) => $w->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }
    /** Masked seller phone: +91 ••••• 43210 style, revealed only after offer/chat/deal. */
    public static function maskPhone(?string $phone): ?string {
        if (!$phone) return null;
        $digits = preg_replace('/\D/', '', $phone);
        if (strlen($digits) < 5) return '•••••';
        return '+91 ••••• ' . substr($digits, -5);
    }
}
