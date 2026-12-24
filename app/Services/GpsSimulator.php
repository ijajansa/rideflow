<?php
namespace App\Services;

use App\Models\Bike;

/**
 * Demo GPS simulator — generates realistic movement around Pune / Bengaluru /
 * Hyderabad store centres until a real provider is connected. Every point is
 * stored with source=simulator and the UI labels it as simulation.
 */
class GpsSimulator {
    public function __construct(private GpsService $gps) {}

    /** Advance every fitted bike by one tick. Returns points written. */
    public function tick(): int {
        $written = 0;
        $bikes = Bike::whereNotNull('gps_device_id')->where('status', '!=', 'inactive')
            ->with(['store', 'latestGpsLocation'])->get();
        foreach ($bikes as $bike) {
            if ($this->tickBike($bike)) $written++;
        }
        return $written;
    }

    public function tickBike(Bike $bike): bool {
        $centre = GpsService::storeCentre($bike->store);
        if (!$centre) return false;
        $last = $bike->latestGpsLocation;
        $lat = $last ? (float) $last->latitude : $centre[0] + $this->jitter($bike->id, 0.004);
        $lng = $last ? (float) $last->longitude : $centre[1] + $this->jitter($bike->id * 7, 0.004);

        if ($bike->status === 'on_trip' && !$bike->is_immobilised) {
            // Ride in a slowly-turning heading; bounce back toward the store
            // when drifting beyond ~18 km so demo bikes stay in the city.
            $distKm = GpsService::distanceKm($centre[0], $centre[1], $lat, $lng);
            $heading = deg2rad(($bike->id * 47 + now()->minute * 3) % 360);
            if ($distKm > 18) {
                $heading = atan2($centre[1] - $lng, $centre[0] - $lat);
            }
            $speed = 28 + (($bike->id * 13 + now()->minute) % 30); // 28–57 km/h city riding
            $stepKm = $speed / 60; // one minute of travel per tick
            $lat += ($stepKm / 111.32) * cos($heading);
            $lng += ($stepKm / (111.32 * cos(deg2rad($lat)))) * sin($heading);
            $ignition = true;
        } else {
            $speed = 0;
            $ignition = false;
        }

        $this->gps->ingest($bike, [
            'latitude' => round($lat, 7), 'longitude' => round($lng, 7),
            'speed_kmh' => $speed, 'ignition' => $ignition,
            'battery_percent' => 55 + (($bike->id * 9) % 45),
            'source' => 'simulator', 'recorded_at' => now(),
        ]);
        return true;
    }

    private function jitter(int $seed, float $range): float {
        return ((($seed * 2654435761) % 1000) / 1000 - 0.5) * 2 * $range;
    }
}
