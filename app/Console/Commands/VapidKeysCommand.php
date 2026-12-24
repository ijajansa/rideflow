<?php
namespace App\Console\Commands;
use App\Services\WebPushService;
use Illuminate\Console\Command;

/** Generate VAPID keys for web push. Prints .env lines; never writes .env itself. */
class VapidKeysCommand extends Command {
    protected $signature = 'rideflow:vapid-keys';
    protected $description = 'Generate VAPID key pair for web-push notifications (prints .env lines)';

    public function handle(): int {
        [$public, $private] = WebPushService::generateKeys();
        $this->info('Add these to .env (keep the private key secret; rotating keys invalidates existing subscriptions):');
        $this->line('VAPID_PUBLIC_KEY='.$public);
        $this->line('VAPID_PRIVATE_KEY='.$private);
        $this->line('VAPID_SUBJECT=mailto:'.(config('mail.from.address') ?: 'support@example.com'));
        $this->warn('Web push also requires HTTPS in production — browsers refuse subscriptions on plain HTTP (localhost excepted).');
        return self::SUCCESS;
    }
}
