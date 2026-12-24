<?php
namespace App\Notifications\Channels;
use App\Services\WebPushService;
use Illuminate\Notifications\Notification;

/** Laravel notification channel that delivers via Web Push (VAPID). No-op until keys are configured. */
class WebPushChannel {
    public function send(object $notifiable, Notification $notification): void {
        if (!method_exists($notification, 'toWebPush')) return;
        try {
            app(WebPushService::class)->sendToUser($notifiable, $notification->toWebPush($notifiable));
        } catch (\Throwable) { /* push must never break booking flow */ }
    }
}
