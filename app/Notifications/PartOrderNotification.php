<?php
namespace App\Notifications;
use App\Models\PartOrder;
use App\Notifications\Channels\WebPushChannel;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PartOrderNotification extends Notification {
    public function __construct(private PartOrder $order, private string $event, private array $lowParts = []) {}
    public function via(object $notifiable): array {
        // New-order alerts to staff also go out as web push (safe no-op
        // until VAPID keys + HTTPS are configured), like new bookings.
        return $this->event === 'new_order' && ($notifiable->role ?? 'customer') !== 'customer'
            ? ['database', 'mail', WebPushChannel::class]
            : ['database', 'mail'];
    }
    private function title(): string {
        return match ($this->event) {
            'new_order' => 'New parts order received',
            'placed' => 'Parts order placed',
            'confirmed' => 'Parts order confirmed',
            'packed' => 'Parts order packed',
            'ready_for_pickup' => 'Parts ready for pickup',
            'out_for_delivery' => 'Parts out for delivery',
            'delivered' => 'Parts order delivered',
            'cancelled' => 'Parts order cancelled',
            'low_stock' => 'Low stock after parts order',
            default => 'Parts order update',
        };
    }
    private function itemsLine(): string {
        $this->order->loadMissing('items');
        return $this->order->items->map(fn($i) => "{$i->name_snapshot} × {$i->qty}")->implode(', ');
    }
    public function toMail(object $notifiable): MailMessage {
        $o = $this->order;
        $mail = (new MailMessage)->subject($this->title() . ' · ' . $o->order_code)
            ->line($this->title() . " ({$o->order_code}) — " . $this->itemsLine() . '.')
            ->line('Total: ₹' . number_format((float) $o->total, 2) . ' incl. GST ₹' . number_format((float) $o->gst_total, 2)
                . ($o->fulfillment === 'delivery' ? ' + delivery ₹' . number_format((float) $o->delivery_charge, 2) : ' · store pickup') . '.');
        if ($this->event === 'low_stock') $mail->line('Now at/below low-stock threshold: ' . implode(', ', $this->lowParts) . '.');
        return $mail;
    }
    public function toWebPush(object $notifiable): array {
        $o = $this->order;
        $prefix = ($notifiable->role ?? '') === 'superadmin' ? '/admin' : '/panel';
        return [
            'title' => 'New parts order · ' . $o->order_code,
            'body' => $o->customer_name . ' ordered ' . $this->itemsLine() . ' · ₹' . number_format((float) $o->total)
                . ' · ' . ($o->fulfillment === 'delivery' ? 'delivery' : 'pickup') . ' at ' . ($o->store?->name ?? 'store') . '.',
            'url' => $prefix . '/part-orders/' . $o->id,
            'tag' => 'rideflow-part-order-' . $o->id,
            'part_order_id' => $o->id, 'order_code' => $o->order_code,
        ];
    }
    public function toArray(object $notifiable): array {
        $o = $this->order;
        return ['event' => $this->event, 'title' => $this->title(), 'part_order_id' => $o->id,
            'order_code' => $o->order_code, 'customer' => $o->customer_name,
            'store' => $o->store?->name, 'city' => $o->store?->city,
            'status' => $o->status, 'total' => (float) $o->total,
            'low_parts' => $this->lowParts];
    }
}
