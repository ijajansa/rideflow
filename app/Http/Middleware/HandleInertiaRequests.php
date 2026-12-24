<?php
namespace App\Http\Middleware;
use App\Models\BikeCategory;
use App\Models\PlatformSetting;
use App\Http\Controllers\MarketplaceController;
use App\Models\Store;
use Illuminate\Support\Facades\Schema;
use Illuminate\Http\Request;
use Inertia\Middleware;
class HandleInertiaRequests extends Middleware {
    protected $rootView = 'app';
    public function version(Request $request): ?string { return parent::version($request); }
    public function share(Request $request): array {
        $user = $request->user();
        return array_merge(parent::share($request), [
            'name' => 'RideFlow Rentals',
            'settings' => PlatformSetting::publicSettings(), // secrets never leave the server
            'auth' => ['user' => $user ? array_merge($user->only(['id','name','email','phone','role','vendor_id','store_id','status']),
                ['vendor_name' => $user->vendor?->name, 'store_name' => $user->store?->name]) : null],
            'nav' => Schema::hasTable('stores') ? [
                'cities' => Store::where('is_active', true)->distinct()->orderBy('city')->pluck('city'),
                'categories' => Schema::hasTable('bike_categories')
                    ? BikeCategory::where('is_active', true)->orderBy('sort_order')->get(['id','name','vehicle_type']) : [],
            ] : ['cities' => [], 'categories' => []],
            'flash' => ['success' => fn () => $request->session()->get('success'), 'error' => fn () => $request->session()->get('error')],
            // Success-popup payload after a customer books (one-shot flash).
            'bookingSuccess' => fn () => $request->session()->get('booking_success'),
            'partOrderSuccess' => fn () => $request->session()->get('part_order_success'),
            // Public VAPID key for web-push subscription (private key never leaves the server).
            'vapidPublicKey' => config('services.webpush.public_key') ?: null,
            // Header badges (phase 10): unread chats + notifications.
            'unreadChatCount' => $user && Schema::hasTable('messages')
                ? MarketplaceController::unreadChatCount($user->id) : 0,
            'unreadNotificationCount' => $user ? $user->unreadNotifications()->count() : 0,
        ]);
    }
}
