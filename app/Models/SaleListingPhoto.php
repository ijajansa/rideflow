<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
class SaleListingPhoto extends Model {
    protected $guarded = ['id'];
    protected $appends = ['url'];
    public function listing() { return $this->belongsTo(SaleListing::class, 'sale_listing_id'); }
    public function getUrlAttribute(): string {
        // Seed/demo photos are public asset paths; uploads live on public disk.
        return str_starts_with($this->path, 'images/') ? asset($this->path) : Storage::disk('public')->url($this->path);
    }
}
