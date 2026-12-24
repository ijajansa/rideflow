<?php
namespace App\Notifications;
use App\Models\Booking;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use App\Notifications\Channels\WebPushChannel;

class BookingNotification extends Notification {
    public function __construct(private Booking $booking, private string $event) {}
    public function via(object $notifiable): array {
        // New-booking alerts to superadmin/vendor/manager also go out as web
        // push (true VAPID push when keys + HTTPS are configured; the channel
        // is a safe no-op until then). In-app + email always fire.
        return $this->event === 'new_booking' && ($notifiable->role ?? 'customer') !== 'customer'
            ? ['database', 'mail', WebPushChannel::class]
            : ['database', 'mail'];
    }
    private function title(): string {
        return match($this->event) {
            'new_booking' => 'New booking received', 'confirmed' => 'Booking confirmed', 'pending' => 'Booking received — awaiting store confirmation',
            'rejected' => 'Booking could not be confirmed', 'cancelled' => 'Booking cancelled',
            'reminder' => 'Pickup reminder', 'trip_started' => 'Trip started — ride safe',
            'trip_ended' => 'Bike returned — condition check pending',
            'settlement' => 'Deposit settlement done',
            'extension_requested' => 'Extension requested',
            'extension_approved' => 'Extension approved',
            'extension_rejected' => 'Extension could not be approved',
            'overdue' => 'Trip overdue — please return the bike',
            'documents_verified' => 'Documents verified',
            'document_rejected' => 'Document needs re-upload',
            default => 'Booking update',
        };
    }
    public function toMail(object $notifiable): MailMessage {
        $b = $this->booking;
        return (new MailMessage)->subject($this->title().' · '.$b->booking_code)
            ->line($this->title().' for '.$b->bike->name.' ('.$b->booking_code.').')
            ->line('Pickup: '.$b->starts_at->format('d M Y, h:i A').' · Return: '.$b->ends_at->format('d M Y, h:i A'))
            ->line($b->delivery_type === 'delivery' ? 'Delivery to your location.' : 'Self pickup from '.$b->store->name.', '.$b->store->city.'.')
            ->line('Total: ₹'.number_format((float) $b->total_amount).' (incl. refundable deposit ₹'.number_format((float) $b->deposit_amount).')');
    }
    public function toWebPush(object $notifiable): array {
        $b = $this->booking;
        $prefix = ($notifiable->role ?? '') === 'superadmin' ? '/admin' : '/panel';
        return [
            'title' => 'New booking · '.$b->booking_code,
            'body' => $b->customer->name.' booked '.$b->bike->name.' · pickup '.$b->starts_at->format('d M, h:i A')
                .' · '.$b->store->name.', '.$b->store->city.' — verify documents, then confirm.',
            'url' => $prefix.'/bookings/'.$b->id,
            'tag' => 'rideflow-booking-'.$b->id,
            'booking_id' => $b->id, 'booking_code' => $b->booking_code,
        ];
    }
    public function toArray(object $notifiable): array {
        $b = $this->booking;
        return ['event' => $this->event, 'title' => $this->title(), 'booking_id' => $b->id,
            'booking_code' => $b->booking_code, 'bike' => $b->bike->name,
            'customer' => $b->customer?->name, 'store' => $b->store?->name, 'city' => $b->store?->city,
            'starts_at' => $b->starts_at->toIso8601String(), 'ends_at' => $b->ends_at->toIso8601String()];
    }
}
