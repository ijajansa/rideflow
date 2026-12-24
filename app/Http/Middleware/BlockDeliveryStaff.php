<?php
namespace App\Http\Middleware;
use Closure;
use Illuminate\Http\Request;
/** Delivery staff get a simple delivery queue only — no fleet/bookings/earnings. */
class BlockDeliveryStaff {
    public function handle(Request $request, Closure $next) {
        abort_if($request->user()?->role === 'delivery_staff', 403);
        return $next($request);
    }
}
