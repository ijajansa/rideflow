<?php
namespace App\Http\Controllers;

use App\Models\Bike;
use App\Models\Booking;
use App\Models\GpsAlert;
use App\Models\GpsCommand;
use App\Models\GpsLocation;
use App\Models\PlatformSetting;
use App\Services\GpsService;
use App\Services\GpsSimulator;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Phase 5 — GPS fleet map, bike tracking, on/off control, alerts, webhook. */
class GpsController extends Controller {
    private function base(Request $r): string {
        return str_starts_with($r->path(), 'admin') ? '/admin' : '/panel';
    }
    private function scopedBike(Request $r, Bike $bike): Bike {
        abort_unless(in_array($bike->store_id, $r->user()->manageableStoreIds(), true), 404);
        return $bike;
    }
    private function canControl(Request $r, Bike $bike): bool {
        $u = $r->user();
        return $u->role === 'superadmin'
            || ($u->role === 'vendor' && $bike->store && $bike->store->vendor_id === $u->vendor_id);
    }

    // ---- Fleet map ----
    public function fleet(Request $r, GpsService $gps) {
        $storeIds = $r->user()->manageableStoreIds();
        return Inertia::render('panel/gps/fleet', [
            'base' => $this->base($r),
            'fleet' => $gps->fleet($storeIds),
            'simulated' => $gps->isSimulated(),
            'config' => collect($gps->config())->only(['provider_name','simulator_mode','overspeed_kmh','offline_minutes','customer_location_visible'])->all(),
            'alerts' => GpsAlert::whereIn('store_id', $storeIds)->whereNull('acknowledged_at')
                ->with('bike:id,name,registration_number')->latest()->limit(8)->get(),
            'canSimulate' => in_array($r->user()->role, ['superadmin','vendor'], true),
            'city' => $r->query('city'),
        ]);
    }
    public function fleetData(Request $r, GpsService $gps) {
        return response()->json(['fleet' => $gps->fleet($r->user()->manageableStoreIds()),
            'simulated' => $gps->isSimulated(), 'generated_at' => now()->toIso8601String()]);
    }

    // ---- Bike GPS detail + control ----
    public function bike(Request $r, Bike $bike, GpsService $gps) {
        $bike = $this->scopedBike($r, $bike)->load(['store.vendor:id,name', 'category:id,name', 'latestGpsLocation']);
        $trips = Booking::where('bike_id', $bike->id)
            ->whereIn('status', ['on_trip','returned','settled','completed'])
            ->with('customer:id,name')->withCount('gpsLocations')
            ->latest('starts_at')->limit(8)->get()
            ->map(fn($b) => ['id'=>$b->id,'booking_code'=>$b->booking_code,'status'=>$b->status,
                'customer'=>$b->customer?->name,'starts_at'=>$b->starts_at->toIso8601String(),
                'ends_at'=>$b->ends_at->toIso8601String(),'points'=>$b->gps_locations_count,
                'is_overdue'=>$b->is_overdue]);
        $selected = $r->query('booking')
            ? Booking::where('bike_id', $bike->id)->find($r->query('booking'))
            : Booking::where('bike_id', $bike->id)->where('status', 'on_trip')->latest('id')->first();
        $route = $selected
            ? GpsLocation::where('booking_id', $selected->id)->orderBy('recorded_at')->limit(300)->get()
            : collect();
        $trail = GpsLocation::where('bike_id', $bike->id)->latest('recorded_at')->limit(60)->get()->reverse()->values();
        return Inertia::render('panel/gps/bike', [
            'base' => $this->base($r),
            'bike' => $bike,
            'latest' => $bike->latestGpsLocation,
            'trail' => $trail,
            'trips' => $trips,
            'selectedBooking' => $selected ? ['id'=>$selected->id,'booking_code'=>$selected->booking_code,'status'=>$selected->status] : null,
            'route' => $route,
            'commands' => GpsCommand::where('bike_id', $bike->id)->with('requester:id,name,role')
                ->latest()->paginate(10)->withQueryString(),
            'alerts' => GpsAlert::where('bike_id', $bike->id)->latest()->limit(8)->get(),
            'canControl' => $this->canControl($r, $bike),
            'simulated' => $gps->isSimulated(),
            'config' => collect($gps->config())->only(['provider_name','overspeed_kmh','offline_minutes'])->all(),
        ]);
    }

    public function command(Request $r, Bike $bike, GpsService $gps) {
        $bike = $this->scopedBike($r, $bike)->load('store');
        abort_unless($this->canControl($r, $bike), 403, 'Only the superadmin or the owning vendor can switch a bike on/off.');
        $data = $r->validate([
            'command' => 'required|in:immobilise,enable',
            'reason' => 'required|string|min:3|max:500',
            'confirm' => 'accepted',
        ], ['confirm.accepted' => 'Please tick the confirmation box before sending the command.']);
        abort_unless($bike->gps_device_id, 422, 'No GPS device is fitted to this bike.');
        [, $error] = $gps->sendCommand($bike, $data['command'], $data['reason'], $r->user());
        if ($error) return back()->with('error', $error);
        return back()->with('success', $data['command'] === 'immobilise'
            ? "{$bike->name} immobilised — engine cut-off sent to device {$bike->gps_device_id}."
            : "{$bike->name} enabled — bike can be started again.");
    }

    // ---- Alerts ----
    public function alerts(Request $r) {
        $storeIds = $r->user()->manageableStoreIds();
        $alerts = GpsAlert::whereIn('store_id', $storeIds)
            ->when($r->query('filter') === 'open', fn($q) => $q->whereNull('acknowledged_at'))
            ->when($r->filled('type'), fn($q) => $q->where('type', $r->query('type')))
            ->with(['bike:id,name,registration_number,store_id', 'store:id,name,city', 'acknowledger:id,name'])
            ->latest()->paginate(15)->withQueryString();
        return Inertia::render('panel/gps/alerts', [
            'base' => $this->base($r), 'alerts' => $alerts,
            'filters' => $r->only(['filter','type']),
            'openCount' => GpsAlert::whereIn('store_id', $storeIds)->whereNull('acknowledged_at')->count(),
        ]);
    }
    public function acknowledge(Request $r, GpsAlert $alert) {
        abort_unless(in_array($alert->store_id, $r->user()->manageableStoreIds(), true), 404);
        $alert->update(['acknowledged_at' => now(), 'acknowledged_by' => $r->user()->id]);
        return back()->with('success', 'Alert acknowledged.');
    }

    /** Manual simulator tick from the fleet screen (demo mode). */
    public function simulate(Request $r, GpsSimulator $simulator) {
        abort_unless(in_array($r->user()->role, ['superadmin','vendor'], true), 403);
        $n = $simulator->tick();
        return back()->with('success', "Simulator tick: {$n} bike location(s) updated (demo data).");
    }

    // ---- Customer: own bike location during an active trip ----
    public function customerLocation(Request $r, Booking $booking, GpsService $gps) {
        abort_unless($booking->customer_id === $r->user()->id, 404);
        $visible = $gps->config()['customer_location_visible'];
        if (!$visible || $booking->status !== 'on_trip') {
            return response()->json(['visible' => false, 'location' => null, 'trail' => []]);
        }
        $bike = $booking->bike;
        $latest = $bike?->latestGpsLocation()->first();
        $trail = GpsLocation::where('booking_id', $booking->id)->orderBy('recorded_at')
            ->limit(200)->get(['latitude','longitude','speed_kmh','recorded_at']);
        return response()->json([
            'visible' => true,
            'simulated' => $gps->isSimulated(),
            'location' => $latest ? [
                'latitude' => (float) $latest->latitude, 'longitude' => (float) $latest->longitude,
                'speed_kmh' => (float) $latest->speed_kmh, 'ignition' => (bool) $latest->ignition,
                'recorded_at' => $latest->recorded_at->toIso8601String(),
                'last_seen' => $latest->recorded_at->diffForHumans(),
                'map_url' => $latest->map_url,
            ] : null,
            'trail' => $trail,
        ]);
    }

    /**
     * Provider webhook: location updates signed with HMAC-SHA256 over the raw
     * body (header X-RideFlow-Signature) using the configured webhook secret.
     * Payload: {device_id, latitude, longitude, speed_kmh, ignition,
     *           battery_percent, timestamp} — or {locations: [ ... ]}.
     */
    public function webhook(Request $r, GpsService $gps) {
        $secret = PlatformSetting::secret('gps_webhook_secret_encrypted');
        $signature = (string) $r->header('X-RideFlow-Signature', '');
        if (!$secret || !hash_equals(hash_hmac('sha256', $r->getContent(), $secret), $signature)) {
            return response()->json(['ok' => false, 'error' => 'Invalid signature'], 401);
        }
        $items = $r->input('locations') ?: [$r->all()];
        $accepted = 0; $unknown = [];
        foreach ($items as $item) {
            if (!is_array($item)) continue;
            $deviceId = $item['device_id'] ?? $item['deviceId'] ?? null;
            $lat = $item['latitude'] ?? $item['lat'] ?? null;
            $lng = $item['longitude'] ?? $item['lng'] ?? $item['lon'] ?? null;
            if (!$deviceId || !is_numeric($lat) || !is_numeric($lng)
                || abs((float) $lat) > 90 || abs((float) $lng) > 180) {
                $unknown[] = $deviceId;
                continue;
            }
            $bike = Bike::where('gps_device_id', $deviceId)->with('store')->first();
            if (!$bike) { $unknown[] = $deviceId; continue; }
            $recordedAt = isset($item['timestamp']) ? \Illuminate\Support\Carbon::parse($item['timestamp']) : now();
            $gps->ingest($bike, [
                'latitude' => (float) $lat, 'longitude' => (float) $lng,
                'speed_kmh' => (float) ($item['speed_kmh'] ?? $item['speed'] ?? 0),
                'ignition' => filter_var($item['ignition'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'battery_percent' => isset($item['battery_percent']) ? (int) $item['battery_percent'] : (isset($item['battery']) ? (int) $item['battery'] : null),
                'source' => 'provider', 'recorded_at' => $recordedAt,
            ]);
            $accepted++;
        }
        return response()->json(['ok' => true, 'accepted' => $accepted, 'unknown_devices' => $unknown]);
    }
}
