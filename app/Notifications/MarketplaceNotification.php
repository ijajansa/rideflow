<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use App\Notifications\Channels\WebPushChannel;

/** Buy/sell marketplace alerts: in-app + email + web push (no-op until VAPID/HTTPS). */
class MarketplaceNotification extends Notification {
    public function __construct(private string $event, private string $title, private string $body, private string $url = '/buy') {}
    public function via(object $notifiable): array {
        return ['database', 'mail', WebPushChannel::class];
    }
    public function toMail(object $notifiable): MailMessage {
        return (new MailMessage)->subject($this->title . ' · RideFlow Marketplace')
            ->line($this->body)->action('Open RideFlow', url($this->url));
    }
    public function toWebPush(object $notifiable): array {
        return ['title' => $this->title, 'body' => $this->body, 'url' => $this->url,
            'tag' => 'rideflow-marketplace-' . $this->event];
    }
    public function toArray(object $notifiable): array {
        return ['event' => $this->event, 'title' => $this->title, 'body' => $this->body, 'url' => $this->url];
    }
}
