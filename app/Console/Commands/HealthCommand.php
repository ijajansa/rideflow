<?php
namespace App\Console\Commands;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Go-live health check: DB/cache/storage/config + launch warnings. Exit 1 on hard failures. */
class HealthCommand extends Command {
    protected $signature = 'rideflow:health';
    protected $description = 'Check database, cache, storage and launch configuration';

    public function handle(): int {
        $fail = 0;
        $check = function (string $label, bool $ok, string $detail = '', bool $warnOnly = false) use (&$fail) {
            $this->line(($ok ? '  [OK]   ' : ($warnOnly ? '  [WARN] ' : '  [FAIL] ')).$label.($detail ? ' — '.$detail : ''));
            if (!$ok && !$warnOnly) $fail++;
        };
        $this->info('RideFlow health check ('.config('app.env').')');

        try { DB::connection()->getPdo(); $check('Database connection', true, config('database.default')); }
        catch (\Throwable $e) { $check('Database connection', false, $e->getMessage()); }
        $check('Migrations applied (bookings table)', Schema::hasTable('bookings'));
        $check('Audit log table', Schema::hasTable('audit_logs'));
        $check('Push subscriptions table', Schema::hasTable('push_subscriptions'));
        try { Cache::put('rideflow-health', '1', 10); $check('Cache read/write', Cache::get('rideflow-health') === '1'); }
        catch (\Throwable $e) { $check('Cache read/write', false, $e->getMessage()); }
        $check('Storage writable', is_writable(storage_path('app')) && is_writable(storage_path('logs')));
        $check('APP_KEY set', (bool) config('app.key'));
        $check('APP_DEBUG off in production', !config('app.debug') || !app()->environment('production'),
            config('app.debug') ? 'APP_DEBUG=true' : '', app()->environment('production'));
        $check('HTTPS APP_URL in production', str_starts_with((string) config('app.url'), 'https://') || !app()->environment('production'),
            (string) config('app.url'), true);
        $check('Mail configured (not log driver)', config('mail.default') !== 'log',
            'MAIL_MAILER='.config('mail.default'), true);
        $check('Razorpay keys', (bool) config('services.razorpay.key'), 'online payments disabled until set', true);
        $check('VAPID web-push keys', (bool) (config('services.webpush.public_key') && config('services.webpush.private_key')),
            'run php artisan rideflow:vapid-keys; push also needs HTTPS', true);
        $gpsSim = (PlatformSetting::allSettings()['gps_simulator_mode'] ?? '1') === '1';
        $check('GPS real provider (simulator off)', !$gpsSim, $gpsSim ? 'simulator mode ON — demo movement only' : '', true);
        $demoLeft = User::whereIn('email', RemoveDemoCommand::DEMO_EMAILS)->count();
        $check('Demo accounts removed', $demoLeft === 0, $demoLeft ? $demoLeft.' demo user(s) still present — run rideflow:remove-demo' : '', true);
        $realAdmin = User::where('role', 'superadmin')->whereNotIn('email', RemoveDemoCommand::DEMO_EMAILS)->exists();
        $check('Real superadmin exists', $realAdmin, $realAdmin ? '' : 'only the demo superadmin exists', true);
        $this->line('  Scheduler: ensure cron runs `php artisan schedule:run` every minute (reminders/overdue/GPS alerts).');
        $this->line('  Queue: QUEUE_CONNECTION='.config('queue.default').' — run a worker (or database queue + cron) in production.');

        if ($fail > 0) { $this->error("Health check FAILED ({$fail} hard failure(s))."); return self::FAILURE; }
        $this->info('Health check passed (warnings above are launch to-dos, see docs/DEPLOYMENT.md).');
        return self::SUCCESS;
    }
}
