<?php
namespace App\Notifications;
use App\Models\GpsAlert;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** GPS alert (geofence / overspeed / offline / overdue) to vendor + superadmin. */
class GpsAlertNotification extends Notification {
    public function __construct(private GpsAlert $alert) {}
    public function via(object $notifiable): array { return ['database', 'mail']; }
    private function title(): string {
        return match($this->alert->type) {
            'geofence' => 'GPS alert — bike left the store geofence',
            'overspeed' => 'GPS alert — overspeeding',
            'offline' => 'GPS alert — device offline',
            'overdue' => 'GPS alert — overdue trip location',
            default => 'GPS alert',
        };
    }
    public function toMail(object $notifiable): MailMessage {
        $a = $this->alert;
        $mail = (new MailMessage)->subject($this->title().' · '.$a->bike->name)
            ->line($a->message);
        if ($a->map_url) $mail->line('Last known location: '.$a->map_url);
        return $mail;
    }
    public function toArray(object $notifiable): array {
        $a = $this->alert;
        return ['event' => 'gps_'.$a->type, 'title' => $this->title(), 'message' => $a->message,
            'bike_id' => $a->bike_id, 'bike' => $a->bike->name, 'booking_id' => $a->booking_id,
            'map_url' => $a->map_url];
    }
}
