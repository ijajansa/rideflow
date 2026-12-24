<?php
namespace App\Http\Middleware;
use Closure;
use Illuminate\Http\Request;

/** Baseline security headers on every web response (launch hardening). */
class SecurityHeaders {
    public function handle(Request $request, Closure $next) {
        $response = $next($request);
        $headers = [
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'SAMEORIGIN',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => 'camera=(self), geolocation=(self), microphone=(), payment=(self)',
            'Cross-Origin-Opener-Policy' => 'same-origin',
            // Conservative CSP that cannot break Inertia/Ziggy inline boot data:
            // lock down framing, base URI, objects and form targets.
            'Content-Security-Policy' => "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
        ];
        if ($request->isSecure()) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
        }
        foreach ($headers as $k => $v) $response->headers->set($k, $v);
        return $response;
    }
}
