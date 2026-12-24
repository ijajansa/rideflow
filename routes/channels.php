<?php
use App\Models\Conversation;
use Illuminate\Support\Facades\Broadcast;
/** Phase 10 Reverb channels: only the buyer/seller participants may join. */
Broadcast::channel('conversation.{conversationId}', function ($user, int $conversationId) {
    $conversation = Conversation::find($conversationId);
    return $conversation && $conversation->involves($user->id);
});
Broadcast::channel('presence-conversation.{conversationId}', function ($user, int $conversationId) {
    $conversation = Conversation::find($conversationId);
    if (!$conversation || !$conversation->involves($user->id)) return false;
    return ['id' => $user->id, 'name' => $user->name];
});
Broadcast::channel('user.{userId}', fn ($user, int $userId) => $user->id === $userId);
