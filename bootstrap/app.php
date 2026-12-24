<?php
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', commands: __DIR__.'/../routes/console.php', channels: __DIR__.'/../routes/channels.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias(['role' => \App\Http\Middleware\EnsureRole::class, 'not_delivery_staff' => \App\Http\Middleware\BlockDeliveryStaff::class]);
        $middleware->web(append: [HandleInertiaRequests::class, AddLinkHeadersForPreloadedAssets::class, SecurityHeaders::class]);
        // Provider webhooks authenticate by HMAC signature, not session CSRF.
        $middleware->validateCsrfTokens(except: ['webhooks/*']);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Friendly branded error pages (403/404/419/500/503) for browser
        // requests. API/JSON and validation errors keep Laravel defaults;
        // the debug page still shows locally for 500s when APP_DEBUG=true.
        $exceptions->render(function (Throwable $e, Request $request) {
            if ($request->expectsJson() || $request->is('webhooks/*')) return null;
            $status = $e instanceof HttpExceptionInterface ? $e->getStatusCode() : 500;
            if (!in_array($status, [403, 404, 419, 500, 503], true)) return null;
            if ($status === 500 && config('app.debug')) return null;
            try {
                return Inertia::render('errors/error', ['status' => $status])
                    ->toResponse($request)->setStatusCode($status);
            } catch (Throwable) {
                return null; // never let the error page itself error
            }
        });
    })
    ->create();
