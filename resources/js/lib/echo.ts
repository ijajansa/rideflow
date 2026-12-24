import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

export interface ReverbConfig { key?: string | null; host?: string | null; port?: number; scheme?: string }

let echo: Echo<'reverb'> | null = null;

/**
 * Phase 10: Laravel Echo over Reverb. Returns null when no key is
 * configured (shared hosting) — the chat UI then uses polling fallback.
 */
export function getEcho(cfg?: ReverbConfig): Echo<'reverb'> | null {
    if (echo) return echo;
    const key = cfg?.key || import.meta.env.VITE_REVERB_APP_KEY;
    if (!key) return null;
    const scheme = cfg?.scheme || import.meta.env.VITE_REVERB_SCHEME || 'http';
    (window as any).Pusher = Pusher;
    echo = new Echo({
        broadcaster: 'reverb',
        key,
        wsHost: cfg?.host || import.meta.env.VITE_REVERB_HOST || window.location.hostname,
        wsPort: cfg?.port || Number(import.meta.env.VITE_REVERB_PORT || 8080),
        wssPort: cfg?.port || Number(import.meta.env.VITE_REVERB_PORT || 8080),
        forceTLS: scheme === 'https',
        enabledTransports: ['ws', 'wss'],
        authEndpoint: '/broadcasting/auth',
        auth: { headers: { 'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '' } },
    });
    return echo;
}
