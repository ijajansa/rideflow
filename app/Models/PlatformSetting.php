<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Schema;
class PlatformSetting extends Model {
    protected $fillable = ['key','value'];

    /** Keys whose values are secrets: stored encrypted, never shared to the frontend. */
    public const SECRET_KEYS = ['gps_api_key_encrypted', 'gps_webhook_secret_encrypted'];

    public static function defaults(): array {
        return ['site_name'=>'RideFlow Rentals','support_email'=>'support@rideflow.example','support_phone'=>'+91 90000 00000','max_booking_days'=>'30','currency'=>'INR','cancel_free_hours'=>'24','cancel_charge_percent'=>'20','booking_buffer_minutes'=>'60','extra_hour_grace_minutes'=>'30','early_return_refund_percent'=>'0','commission_percent'=>'10',
            // Phase 5 GPS (provider secrets live in SECRET_KEYS, encrypted at rest)
            'gps_provider_name'=>'', 'gps_api_base_url'=>'', 'gps_simulator_mode'=>'1',
            'gps_overspeed_kmh'=>'80', 'gps_offline_minutes'=>'60',
            'gps_customer_location_visible'=>'1',
            // Phase 9 buy/sell marketplace
            'marketplace_auto_approve'=>'0', 'marketplace_listing_days'=>'30',
            'marketplace_listing_fee'=>'0', 'marketplace_featured_fee'=>'499',
            'marketplace_commission_percent'=>'0', 'marketplace_offer_expiry_days'=>'3'];
    }
    public static function allSettings(): array {
        $saved = Schema::hasTable('platform_settings') ? static::pluck('value','key')->all() : [];
        return array_merge(static::defaults(), array_filter($saved, fn($v)=>$v!==null && $v!==''));
    }
    /** Settings safe to expose to every visitor (no secrets, ever). */
    public static function publicSettings(): array {
        return collect(static::allSettings())->except(static::SECRET_KEYS)->all();
    }
    public static function putMany(array $values): void {
        foreach ($values as $k=>$v) static::updateOrCreate(['key'=>$k], ['value'=>(string)$v]);
    }
    /** Store a secret encrypted; blank value clears it. */
    public static function putSecret(string $key, ?string $plain): void {
        if ($plain === null || $plain === '') {
            static::where('key', $key)->delete();
            return;
        }
        static::updateOrCreate(['key'=>$key], ['value'=>Crypt::encryptString($plain)]);
    }
    public static function secret(string $key): ?string {
        $row = Schema::hasTable('platform_settings') ? static::where('key', $key)->value('value') : null;
        if (!$row) return null;
        try { return Crypt::decryptString($row); } catch (\Throwable) { return null; }
    }
    public static function hasSecret(string $key): bool {
        return Schema::hasTable('platform_settings') && static::where('key', $key)->whereNotNull('value')->exists();
    }
}
