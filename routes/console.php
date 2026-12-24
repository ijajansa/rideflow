<?php
use App\Models\Booking;
use App\Services\BookingService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('rideflow:booking-reminders', function (BookingService $svc) {
    $due = Booking::where('status', 'confirmed')->whereNull('reminder_sent_at')
        ->whereBetween('starts_at', [now(), now()->addDay()])->get();
    foreach ($due as $booking) {
        $svc->notify($booking, 'reminder');
        $booking->update(['reminder_sent_at' => now()]);
    }
    $this->info("Sent {$due->count()} pickup reminder(s).");
})->purpose('Send pickup reminders for bookings starting within 24 hours');

Schedule::command('rideflow:booking-reminders')->hourly();

Artisan::command('rideflow:overdue-alerts', function (BookingService $svc) {
    $overdue = Booking::where('status', 'on_trip')->where('ends_at', '<', now())
        ->where(fn($q) => $q->whereNull('overdue_alerted_at')->orWhere('overdue_alerted_at', '<', now()->subDay()))
        ->get();
    foreach ($overdue as $booking) {
        $svc->notify($booking, 'overdue');
        $booking->update(['overdue_alerted_at' => now()]);
    }
    $this->info("Sent {$overdue->count()} overdue alert(s).");
})->purpose('Alert customer + store about overdue active trips (once per day per trip)');

Schedule::command('rideflow:overdue-alerts')->hourly();

Artisan::command('rideflow:gps-simulate', function (\App\Services\GpsSimulator $simulator) {
    $n = $simulator->tick();
    $this->info("GPS simulator tick: {$n} bike location(s) updated (demo data, source=simulator).");
})->purpose('Generate one tick of simulated GPS movement (demo mode until a real provider is connected)');

Artisan::command('rideflow:gps-alerts', function (\App\Services\GpsService $gps) {
    $created = $gps->sweepAlerts();
    $this->info("GPS alert sweep: {$created['offline']} offline, {$created['overdue']} overdue alert(s) created.");
})->purpose('Raise GPS offline-device and overdue-trip alerts (with location)');

Schedule::command('rideflow:gps-alerts')->everyFifteenMinutes();

// Daily database backup (storage/app/backups) — copy off-server regularly.
Schedule::command('rideflow:backup')->dailyAt('02:30');

Artisan::command('rideflow:expire-marketplace', function (\App\Services\MarketplaceService $market) {
    $counts = $market->expireStale();
    $this->info("Marketplace expiry: {$counts['listings']} listing(s), {$counts['offers']} offer(s) expired.");
})->purpose('Expire buy/sell listings and stale offers past their expiry');

Schedule::command('rideflow:expire-marketplace')->dailyAt('03:15');
