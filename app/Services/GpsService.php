<?php
namespace App\Services;

use App\Models\Bike;
use App\Models\Booking;
use App\Models\GpsAlert;
use App\Models\GpsCommand;
use App\Models\GpsLocation;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Notifications\GpsAlertNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

/**
 * GPS provider integration layer (phase 5).
 *
 * A real provider connects two ways:
 *  1. Inbound — it POSTs location updates to /webhooks/gps, signed with
 *     HMAC-SHA256 over the raw body using the webhook secret configured in
 *     Platform Settings (header: X-RideFlow-Signature).
 *  2. Outbound — RideFlow POSTs immobilise/enable commands to
 *     {gps_api_base_url}/commands with a Bearer API key.
 *
 * Until a provider is connected, simulator mode generates clearly-labelled
 * demo movement so the fleet map and controls can be evaluated end to end.
 */
class GpsService {
    public function config(): array {
        $s = PlatformSetting::allSettings();
        return [
            'provider_name' => $s['gps_provider_name'] ?? '',
            'api_base_url' => rtrim($s['gps_api_base_url'] ?? '', '/'),
            'simulator_mode' => ($s['gps_simulator_mode'] ?? '1') === '1',
            'overspeed_kmh' => (float) ($s['gps_overspeed_kmh'] ?? 80),
            'offline_minutes' => (int) ($s['gps_offline_minutes'] ?? 60),
            'customer_location_visible' => ($s['gps_customer_location_visible'] ?? '1') === '1',
            'has_api_key' => PlatformSetting::hasSecret('gps_api_key_encrypted'),
            'has_webhook_secret' => PlatformSetting::hasSecret('gps_webhook_secret_encrypted'),
        ];
    }

    public function isSimulated(): bool {
        $c = $this->config();
        return $c['simulator_mode'] || $c['api_base_url'] === '' || !$c['has_api_key'];
    }

    public static function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float {
        $earth = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
        return $earth * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    /** Store centre: configured coordinates, else a known city centre fallback. */
    public static function storeCentre($store): ?array {
        if ($store && $store->latitude !== null && $store->longitude !== null) {
            return [(float) $store->latitude, (float) $store->longitude];
        }
        return match(strtolower(trim($store?->city ?? ''))) {
            'pune' => [18.5362, 73.8939],          // Koregaon Park
            'bengaluru', 'bangalore' => [12.9784, 77.6408], // Indiranagar
            'hyderabad' => [17.4504, 78.3808],     // Hitech City
            'mumbai' => [19.0760, 72.8777],
            'delhi', 'new delhi' => [28.6139, 77.2090],
            'chennai' => [13.0827, 80.2707],
            default => null,
        };
    }

    /**
     * Record one location update and run alert checks (overspeed, geofence).
     * $data: latitude, longitude, speed_kmh, ignition, battery_percent, recorded_at, source
     */
    public function ingest(Bike $bike, array $data): GpsLocation {
        $active = Booking::where('bike_id', $bike->id)->where('status', 'on_trip')->latest('id')->first();
        $loc = GpsLocation::create([
            'bike_id' => $bike->id,
            'booking_id' => $active?->id,
            'device_id' => $bike->gps_device_id,
            'latitude' => $data['latitude'],
            'longitude' => $data['longitude'],
            'speed_kmh' => $data['speed_kmh'] ?? 0,
            'ignition' => (bool) ($data['ignition'] ?? false),
            'battery_percent' => $data['battery_percent'] ?? null,
            'source' => $data['source'] ?? 'provider',
            'recorded_at' => $data['recorded_at'] ?? now(),
        ]);
        $this->checkAlerts($bike, $loc, $active);
        return $loc;
    }

    private function checkAlerts(Bike $bike, GpsLocation $loc, ?Booking $active): void {
        $cfg = $this->config();
        if ((float) $loc->speed_kmh > $cfg['overspeed_kmh']) {
            $this->raiseAlert($bike, 'overspeed', $loc, $active,
                "{$bike->name} ({$bike->registration_number}) is doing ".round((float) $loc->speed_kmh)." km/h — above the ".round($cfg['overspeed_kmh'])." km/h limit.",
                dedupeHours: 1);
        }
        $store = $bike->store;
        $centre = static::storeCentre($store);
        if ($centre && $store) {
            $dist = static::distanceKm($centre[0], $centre[1], (float) $loc->latitude, (float) $loc->longitude);
            $radius = (int) ($store->geofence_radius_km ?: 25);
            if ($dist > $radius) {
                $this->raiseAlert($bike, 'geofence', $loc, $active,
                    "{$bike->name} ({$bike->registration_number}) is ".round($dist, 1)." km from {$store->name} — outside its {$radius} km geofence.",
                    dedupeHours: 6);
            }
        }
    }

    /** Create an alert (deduped per bike+type) and notify vendor owner + superadmins. */
    public function raiseAlert(Bike $bike, string $type, ?GpsLocation $loc, ?Booking $booking, string $message, int $dedupeHours = 6): ?GpsAlert {
        $recent = GpsAlert::where('bike_id', $bike->id)->where('type', $type)
            ->where('created_at', '>=', now()->subHours($dedupeHours))->exists();
        if ($recent) return null;
        $alert = GpsAlert::create([
            'bike_id' => $bike->id, 'store_id' => $bike->store_id, 'booking_id' => $booking?->id,
            'type' => $type, 'message' => $message,
            'latitude' => $loc?->latitude, 'longitude' => $loc?->longitude,
        ]);
        $alert->load('bike');
        $recipients = User::where('role', 'superadmin')
            ->orWhere(fn($q) => $q->where('role', 'vendor')->where('vendor_id', $bike->store?->vendor_id))
            ->get();
        if ($recipients->isNotEmpty()) {
            Notification::send($recipients, new GpsAlertNotification($alert));
        }
        return $alert;
    }

    /** Offline + overdue sweep (scheduled / artisan rideflow:gps-alerts). */
    public function sweepAlerts(): array {
        $cfg = $this->config();
        $created = ['offline' => 0, 'overdue' => 0];
        $bikes = Bike::whereNotNull('gps_device_id')->where('status', '!=', 'inactive')
            ->with(['store', 'latestGpsLocation'])->get();
        foreach ($bikes as $bike) {
            $last = $bike->latestGpsLocation;
            if (!$last || $last->recorded_at->lt(now()->subMinutes($cfg['offline_minutes']))) {
                $when = $last ? 'last seen '.$last->recorded_at->diffForHumans() : 'no location received yet';
                if ($this->raiseAlert($bike, 'offline', $last, null,
                    "{$bike->name} ({$bike->registration_number}) GPS device {$bike->gps_device_id} is offline — {$when}.",
                    dedupeHours: 12)) $created['offline']++;
            }
        }
        $overdue = Booking::where('status', 'on_trip')->where('ends_at', '<', now())
            ->with(['bike.store', 'bike.latestGpsLocation', 'customer:id,name'])->get();
        foreach ($overdue as $booking) {
            $bike = $booking->bike;
            $loc = $bike->latestGpsLocation;
            $where = $loc ? ' Last known location attached.' : ' No GPS location available.';
            if ($this->raiseAlert($bike, 'overdue', $loc, $booking,
                "Overdue trip {$booking->booking_code}: {$bike->name} ({$bike->registration_number}) with {$booking->customer?->name} was due back ".$booking->ends_at->diffForHumans().".".$where,
                dedupeHours: 24)) $created['overdue']++;
        }
        return $created;
    }

    /**
     * Immobilise / enable a bike. Safety guard: immobilise is refused while
     * the bike is moving (latest speed > 0). Every attempt is audit-logged.
     * Returns [GpsCommand, ?string $error].
     */
    public function sendCommand(Bike $bike, string $command, string $reason, User $actor): array {
        $latest = $bike->latestGpsLocation()->first();
        $speed = $latest ? (float) $latest->speed_kmh : null;
        $cfg = $this->config();
        $providerLabel = $this->isSimulated()
            ? 'Simulator (demo — no real provider connected)'
            : ($cfg['provider_name'] ?: 'GPS provider');

        if ($command === 'immobilise' && $speed !== null && $speed > 0) {
            $cmd = GpsCommand::create([
                'bike_id' => $bike->id, 'requested_by' => $actor->id, 'command' => $command,
                'reason' => $reason, 'status' => 'blocked', 'provider' => $providerLabel,
                'provider_response' => "Refused by safety guard: bike is moving at ".round($speed)." km/h. Immobilise is only allowed when stationary.",
                'speed_at_command' => $speed,
            ]);
            \App\Models\AuditLog::record('bike.immobilise',
                'Immobilise BLOCKED for '.$bike->name.' ('.$bike->registration_number.') — moving at '.round($speed).' km/h. Reason: '.$reason,
                $actor, null, 'bike', $bike->id,
                ['store_id' => $bike->store_id, 'vendor_id' => $bike->store?->vendor_id, 'status' => 'blocked', 'speed' => $speed, 'command_id' => $cmd->id]);
            return [$cmd, "Cannot immobilise while the bike is moving (currently ".round($speed)." km/h). Wait until it is stationary."];
        }

        if ($this->isSimulated()) {
            $status = 'success';
            $response = 'Simulated device acknowledged the '.($command === 'immobilise' ? 'engine cut-off' : 'engine enable').' command. Connect a real GPS provider in Platform Settings to control physical bikes.';
        } else {
            try {
                $res = Http::withToken(PlatformSetting::secret('gps_api_key_encrypted') ?? '')
                    ->timeout(10)->acceptJson()
                    ->post($cfg['api_base_url'].'/commands', [
                        'device_id' => $bike->gps_device_id,
                        'command' => $command === 'immobilise' ? 'immobilise' : 'enable',
                        'reason' => $reason,
                        'requested_by' => $actor->email,
                    ]);
                $status = $res->successful() ? 'success' : 'failed';
                $response = 'Provider HTTP '.$res->status().': '.mb_substr($res->body(), 0, 500);
            } catch (\Throwable $e) {
                $status = 'failed';
                $response = 'Provider unreachable: '.$e->getMessage();
            }
        }

        $cmd = GpsCommand::create([
            'bike_id' => $bike->id, 'requested_by' => $actor->id, 'command' => $command,
            'reason' => $reason, 'status' => $status, 'provider' => $providerLabel,
            'provider_response' => $response, 'speed_at_command' => $speed,
        ]);

        \App\Models\AuditLog::record($command === 'immobilise' ? 'bike.immobilise' : 'bike.enable',
            ucfirst($command).' '.($status === 'success' ? 'succeeded' : 'FAILED').' for '.$bike->name.' ('.$bike->registration_number.') by '.$actor->name.'. Reason: '.$reason,
            $actor, null, 'bike', $bike->id,
            ['store_id' => $bike->store_id, 'vendor_id' => $bike->store?->vendor_id, 'status' => $status, 'command_id' => $cmd->id]);
        if ($status === 'success') {
            $bike->update([
                'is_immobilised' => $command === 'immobilise',
                'immobilised_at' => $command === 'immobilise' ? now() : null,
            ]);
        }
        return [$cmd, $status === 'success' ? null : 'Provider did not accept the command — see command log.'];
    }

    /** Fleet snapshot for the map (scoped to the given store ids). */
    public function fleet(array $storeIds): array {
        $cfg = $this->config();
        $bikes = Bike::whereIn('store_id', $storeIds)
            ->with(['store:id,name,city,vendor_id,latitude,longitude,geofence_radius_km',
                    'category:id,name', 'latestGpsLocation', 'activeBooking',
                    'activeBooking.customer:id,name,phone'])
            ->orderBy('name')->get();
        return $bikes->map(function (Bike $b) use ($cfg) {
            $loc = $b->latestGpsLocation;
            $booking = $b->activeBooking;
            $overdue = $booking && $booking->ends_at->isPast();
            $offline = $b->gps_device_id && (!$loc || $loc->recorded_at->lt(now()->subMinutes($cfg['offline_minutes'])));
            $state = !$b->gps_device_id ? 'no_device'
                : ($overdue ? 'overdue' : ($offline ? 'offline' : ($b->status === 'on_trip' ? 'on_trip' : $b->status)));
            return [
                'id' => $b->id, 'name' => $b->name, 'registration_number' => $b->registration_number,
                'status' => $b->status, 'state' => $state, 'category' => $b->category?->name, 'vehicle_type' => $b->vehicle_type ?? 'bike',
                'image_url' => $b->image_url, 'gps_device_id' => $b->gps_device_id,
                'is_immobilised' => (bool) $b->is_immobilised,
                'store' => $b->store ? ['id' => $b->store->id, 'name' => $b->store->name, 'city' => $b->store->city,
                    'latitude' => $b->store->latitude, 'longitude' => $b->store->longitude,
                    'geofence_radius_km' => $b->store->geofence_radius_km] : null,
                'location' => $loc ? [
                    'latitude' => (float) $loc->latitude, 'longitude' => (float) $loc->longitude,
                    'speed_kmh' => (float) $loc->speed_kmh, 'ignition' => (bool) $loc->ignition,
                    'battery_percent' => $loc->battery_percent, 'source' => $loc->source,
                    'recorded_at' => $loc->recorded_at->toIso8601String(),
                    'last_seen' => $loc->recorded_at->diffForHumans(),
                    'map_url' => $loc->map_url,
                ] : null,
                'booking' => $booking ? ['id' => $booking->id, 'booking_code' => $booking->booking_code,
                    'customer' => $booking->customer?->name, 'ends_at' => $booking->ends_at->toIso8601String(),
                    'is_overdue' => (bool) $overdue] : null,
            ];
        })->all();
    }
}
