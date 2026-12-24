<?php
namespace App\Services;
use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * True Web Push (RFC 8030 + RFC 8291 aes128gcm payload encryption + VAPID
 * RFC 8292 ES256 JWT), implemented with OpenSSL — no extra package needed.
 *
 * Live delivery needs: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT
 * in .env (generate with `php artisan rideflow:vapid-keys`) and HTTPS in
 * production (browsers only allow push subscriptions on secure origins).
 * Without keys this service is a safe no-op; in-app + email notifications
 * and the dashboard booking popup keep working regardless.
 */
class WebPushService {
    public function configured(): bool {
        return (bool) (config('services.webpush.public_key') && config('services.webpush.private_key'));
    }
    public function publicKey(): ?string { return config('services.webpush.public_key') ?: null; }

    /** Generate a fresh VAPID key pair (base64url). Returns [public, private]. */
    public static function generateKeys(): array {
        $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        $details = openssl_pkey_get_details($key);
        $x = str_pad($details['ec']['x'], 32, "\0", STR_PAD_LEFT);
        $y = str_pad($details['ec']['y'], 32, "\0", STR_PAD_LEFT);
        $d = str_pad($details['ec']['d'], 32, "\0", STR_PAD_LEFT);
        return [self::b64url("\x04".$x.$y), self::b64url($d)];
    }

    /**
     * Send a push payload to every subscription of a user.
     * Returns the number of endpoints that accepted it (2xx).
     */
    public function sendToUser(User $user, array $payload): int {
        if (!$this->configured()) return 0;
        $sent = 0;
        foreach ($user->pushSubscriptions()->get() as $sub) {
            try {
                if ($this->send($sub, $payload)) $sent++;
            } catch (\Throwable $e) {
                Log::warning('Web push failed', ['user_id' => $user->id, 'error' => $e->getMessage()]);
            }
        }
        return $sent;
    }

    public function send(PushSubscription $sub, array $payload): bool {
        if (!$this->configured()) return false;
        $body = $this->encrypt($sub, json_encode($payload));
        $origin = parse_url($sub->endpoint, PHP_URL_SCHEME).'://'.parse_url($sub->endpoint, PHP_URL_HOST)
            .(parse_url($sub->endpoint, PHP_URL_PORT) ? ':'.parse_url($sub->endpoint, PHP_URL_PORT) : '');
        $res = Http::timeout(10)->withHeaders([
            'Authorization' => 'vapid t='.$this->vapidJwt($origin).', k='.$this->publicKey(),
            'Content-Encoding' => 'aes128gcm',
            'Content-Type' => 'application/octet-stream',
            'TTL' => '86400',
            'Urgency' => 'high',
        ])->withBody($body, 'application/octet-stream')->post($sub->endpoint);
        if (in_array($res->status(), [404, 410], true)) {
            $sub->delete(); // subscription gone — stop trying
            return false;
        }
        if ($res->successful()) $sub->update(['last_used_at' => now()]);
        return $res->successful();
    }

    /** VAPID JWT (ES256): aud = push-service origin, exp = +12h, sub = contact. */
    public function vapidJwt(string $audience): string {
        $header = self::b64url(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $claims = self::b64url(json_encode([
            'aud' => $audience,
            'exp' => now()->addHours(12)->timestamp,
            'sub' => config('services.webpush.subject') ?: 'mailto:'.config('mail.from.address', 'hello@example.com'),
        ]));
        $signingInput = $header.'.'.$claims;
        $priv = $this->privateKeyPem(self::b64urlDecode(config('services.webpush.private_key')),
            self::b64urlDecode(config('services.webpush.public_key')));
        openssl_sign($signingInput, $der, $priv, OPENSSL_ALGO_SHA256);
        return $signingInput.'.'.self::b64url(self::derToRaw($der));
    }

    /** RFC 8291 aes128gcm encryption of the payload for one subscription. */
    public function encrypt(PushSubscription $sub, string $plaintext): string {
        $uaPublic = self::b64urlDecode($sub->p256dh);   // 65-byte uncompressed point
        $authSecret = self::b64urlDecode($sub->auth);   // 16 bytes
        $eph = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        $d = openssl_pkey_get_details($eph);
        $ephPublic = "\x04".str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT).str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT);
        $shared = openssl_pkey_derive($this->publicKeyPem($uaPublic), $eph, 32);

        $prk = hash_hmac('sha256', $shared, $authSecret, true);
        $ikm = self::hkdfExpand($prk, "WebPush: info\x00".$uaPublic.$ephPublic, 32);
        $salt = random_bytes(16);
        $prk2 = hash_hmac('sha256', $ikm, $salt, true);
        $cek = self::hkdfExpand($prk2, "Content-Encoding: aes128gcm\x00", 16);
        $nonce = self::hkdfExpand($prk2, "Content-Encoding: nonce\x00", 12);

        $tag = '';
        $cipher = openssl_encrypt($plaintext."\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag, '', 16);
        // aes128gcm header: salt(16) + record size(4, BE) + key id length(1) + ephemeral public key
        return $salt.pack('N', 4096).chr(strlen($ephPublic)).$ephPublic.$cipher.$tag;
    }

    private static function hkdfExpand(string $prk, string $info, int $length): string {
        $out = ''; $block = ''; $i = 1;
        while (strlen($out) < $length) {
            $block = hash_hmac('sha256', $block.$info.chr($i++), $prk, true);
            $out .= $block;
        }
        return substr($out, 0, $length);
    }

    private function publicKeyPem(string $uncompressedPoint): string {
        // SubjectPublicKeyInfo prefix for id-ecPublicKey + prime256v1
        $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').$uncompressedPoint;
        return "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END PUBLIC KEY-----\n";
    }

    private function privateKeyPem(string $rawPrivate, string $uncompressedPublic): string {
        // SEC1 ECPrivateKey: SEQUENCE { 1, OCTET STRING priv, [0] OID prime256v1, [1] BIT STRING pub }
        $der = "\x30\x77\x02\x01\x01\x04\x20".$rawPrivate
            ."\xa0\x0a\x06\x08\x2a\x86\x48\xce\x3d\x03\x01\x07"
            ."\xa1\x44\x03\x42\x00".$uncompressedPublic;
        return "-----BEGIN EC PRIVATE KEY-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END EC PRIVATE KEY-----\n";
    }

    /** ECDSA DER signature -> raw r||s (64 bytes) for JWS. */
    private static function derToRaw(string $der): string {
        $offset = 2; // SEQUENCE + length (short form for P-256 signatures)
        if (ord($der[1]) & 0x80) $offset = 2 + (ord($der[1]) & 0x7f);
        $readInt = function () use ($der, &$offset) {
            $len = ord($der[$offset + 1]);
            $value = substr($der, $offset + 2, $len);
            $offset += 2 + $len;
            return str_pad(ltrim($value, "\0"), 32, "\0", STR_PAD_LEFT);
        };
        return $readInt().$readInt(); // r INTEGER, then s INTEGER
    }

    public static function b64url(string $bin): string {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }
    public static function b64urlDecode(string $s): string {
        return base64_decode(strtr($s, '-_', '+/').str_repeat('=', (4 - strlen($s) % 4) % 4));
    }
}
