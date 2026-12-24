<?php
namespace Tests\Feature;

use App\Events\DealUpdated;
use App\Events\MessageSent;
use App\Events\MessagesRead;
use App\Events\OfferUpdated;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\SaleListing;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Phase 10: Reverb socket chat + polling fallback + responsive header. */
class RideFlowPhase10Test extends TestCase {
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); $this->seed(); }
    private function customer(): User { return User::where('email', 'customer@rideflow.test')->firstOrFail(); }
    private function priya(): User { return User::where('email', 'priya@rideflow.test')->firstOrFail(); }
    private function sellerPune(): User { return User::where('email', 'seller.pune@rideflow.test')->firstOrFail(); }
    private function conversation(): Conversation {
        return Conversation::where('buyer_id', $this->customer()->id)
            ->where('seller_id', $this->sellerPune()->id)->firstOrFail();
    }

    public function test_channel_auth_only_participants(): void {
        $conv = $this->conversation();
        // Private + presence channel callbacks are registered in routes/channels.php.
        $channels = file_get_contents(base_path('routes/channels.php'));
        $this->assertStringContainsString("Broadcast::channel('conversation.{conversationId}'", $channels);
        $this->assertStringContainsString("Broadcast::channel('presence-conversation.{conversationId}'", $channels);
        $this->assertStringContainsString('involves($user->id)', $channels);
        // Behavioural check through the broadcasting auth endpoint shape:
        // participants pass the involves() gate, outsiders do not.
        $this->assertTrue($conv->involves($this->customer()->id));
        $this->assertTrue($conv->involves($this->sellerPune()->id));
        $this->assertFalse($conv->involves($this->priya()->id));
        // Outsider cannot open the chat or poll it either.
        $this->actingAs($this->priya())->get('/my/chats/' . $conv->id)->assertNotFound();
        $this->actingAs($this->priya())->getJson('/my/chats/' . $conv->id . '/messages')->assertNotFound();
    }

    public function test_message_broadcast_dispatched_and_json_response(): void {
        Notification::fake();
        Event::fake([MessageSent::class]);
        $conv = $this->conversation();
        $this->actingAs($this->customer())
            ->postJson('/my/chats/' . $conv->id . '/messages', ['body' => 'Is the Classic still available?'])
            ->assertOk()->assertJsonPath('message.body', 'Is the Classic still available?')
            ->assertJsonPath('message.sender_id', $this->customer()->id);
        Event::assertDispatched(MessageSent::class, function (MessageSent $e) use ($conv) {
            $channels = array_map(fn ($c) => $c->name, $e->broadcastOn());
            return $e->broadcastAs() === 'message.sent'
                && in_array('private-conversation.' . $conv->id, $channels, true)
                && in_array('private-user.' . $this->sellerPune()->id, $channels, true)
                && $e->broadcastWith()['message']['body'] === 'Is the Classic still available?';
        });
    }

    public function test_offer_and_deal_events_broadcast(): void {
        Notification::fake();
        Event::fake([OfferUpdated::class, DealUpdated::class, MessageSent::class]);
        $listing = SaleListing::live()->where('seller_id', $this->sellerPune()->id)
            ->whereDoesntHave('offers', fn ($q) => $q->where('buyer_id', $this->priya()->id))->firstOrFail();
        $this->actingAs($this->priya())->post('/buy/' . $listing->id . '/offers', ['amount' => 90000])
            ->assertRedirect();
        Event::assertDispatched(OfferUpdated::class);
        $offer = $listing->offers()->where('buyer_id', $this->priya()->id)->firstOrFail();
        $this->actingAs($this->sellerPune())->post('/my/offers/' . $offer->id . '/accept')->assertRedirect();
        Event::assertDispatched(DealUpdated::class, fn (DealUpdated $e) => $e->broadcastAs() === 'deal.updated'
            && $e->broadcastWith()['deal']['status'] === 'accepted');
    }

    public function test_polling_fallback_and_read_receipts(): void {
        Notification::fake();
        Event::fake([MessageSent::class, MessagesRead::class]);
        $conv = $this->conversation();
        $this->actingAs($this->sellerPune())
            ->postJson('/my/chats/' . $conv->id . '/messages', ['body' => 'Yes, available this weekend'])
            ->assertOk();
        $lastBefore = Message::where('conversation_id', $conv->id)
            ->where('body', '!=', 'Yes, available this weekend')->max('id') ?? 0;
        // Buyer polls after the previous id and gets only the new message;
        // polling also marks it read and broadcasts the receipt.
        $this->actingAs($this->customer())
            ->getJson('/my/chats/' . $conv->id . '/messages?after_id=' . $lastBefore)
            ->assertOk()->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.body', 'Yes, available this weekend')
            ->assertJsonStructure(['chat_state' => ['offer', 'deal'], 'unread_chat_count']);
        $this->assertNotNull(Message::where('body', 'Yes, available this weekend')->firstOrFail()->read_at);
        Event::assertDispatched(MessagesRead::class);
    }

    public function test_attachment_validation_and_upload(): void {
        Notification::fake();
        Storage::fake('public');
        $conv = $this->conversation();
        // Bad type rejected.
        $this->actingAs($this->customer())->postJson('/my/chats/' . $conv->id . '/messages', [
            'attachment' => UploadedFile::fake()->create('evil.exe', 10, 'application/x-msdownload'),
        ])->assertUnprocessable()->assertJsonValidationErrors('attachment');
        // Oversize rejected (>5 MB).
        $this->actingAs($this->customer())->postJson('/my/chats/' . $conv->id . '/messages', [
            'attachment' => UploadedFile::fake()->image('big.jpg')->size(6000),
        ])->assertUnprocessable()->assertJsonValidationErrors('attachment');
        // Empty message rejected.
        $this->actingAs($this->customer())->postJson('/my/chats/' . $conv->id . '/messages', [])
            ->assertUnprocessable();
        // Image attachment with caption works and is stored.
        $this->actingAs($this->customer())->postJson('/my/chats/' . $conv->id . '/messages', [
            'body' => 'My current bike for exchange reference',
            'attachment' => UploadedFile::fake()->image('bike.jpg', 800, 600),
        ])->assertOk()->assertJsonPath('message.attachment_name', 'bike.jpg');
        $message = Message::where('attachment_name', 'bike.jpg')->firstOrFail();
        Storage::disk('public')->assertExists($message->attachment_path);
        $this->assertStringContainsString('chat-attachments', $message->payload()['attachment_url']);
    }

    public function test_block_prevents_chat_and_header_badges(): void {
        Notification::fake();
        $conv = $this->conversation();
        UserBlock::create(['blocker_id' => $this->sellerPune()->id, 'blocked_id' => $this->customer()->id]);
        $this->actingAs($this->customer())
            ->postJson('/my/chats/' . $conv->id . '/messages', ['body' => 'hello?'])
            ->assertForbidden();
        // Header shared props carry unread counts for badges.
        $this->actingAs($this->sellerPune())->get('/my/chats')->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('customer/conversations')
                ->has('unreadChatCount')->has('unreadNotificationCount'));
        // Conversation page carries chat state + public reverb config (no secret).
        $this->actingAs($this->customer())->get('/my/chats/' . $conv->id)->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('customer/conversation')
                ->has('chat_state.offer')->has('chat_state.deal')->where('blocked', true)
                ->has('reverb.key')->missing('reverb.secret'));
    }

    public function test_responsive_header_markup(): void {
        $header = file_get_contents(resource_path('js/layouts/public-layout.tsx'));
        // Primary nav collapses below xl; hamburger menu holds all links.
        $this->assertStringContainsString('hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex', $header);
        $this->assertStringContainsString('xl:hidden', $header);
        $this->assertStringContainsString('aria-expanded={menuOpen}', $header);
        $this->assertStringContainsString('grid grid-cols-2 gap-1.5 py-3', $header);
        foreach (['Rent a bike', 'Rent a car', 'Book a service', 'Buy / Sell', 'Sell your vehicle',
            'My bookings', 'My services', 'My listings', 'My offers', 'My deals', 'Chats', 'Documents', 'Profile'] as $label) {
            $this->assertStringContainsString($label, $header, "menu missing: $label");
        }
        // No fixed-width header children that can overflow small screens.
        $this->assertStringContainsString('flex min-w-0 items-center gap-2', $header);
        $this->assertStringContainsString('shrink-0', $header);
        // Chat UI: live/reconnecting indicator, typing, quick replies, offer-in-chat.
        $chat = file_get_contents(resource_path('js/pages/customer/conversation.tsx'));
        foreach (['Reconnecting', 'typing', 'Is this still available?', 'Make offer', 'Accept counter',
            'presence-conversation', 'listenForWhisper', 'after_id='] as $needle) {
            $this->assertStringContainsString($needle, $chat, "chat UI missing: $needle");
        }
    }
}
