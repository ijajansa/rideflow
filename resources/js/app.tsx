import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
declare global { const route: typeof routeFn; }
const appName = import.meta.env.VITE_APP_NAME || 'RideFlow Rentals';
createInertiaApp({
    title: (title) => `${title} · ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) { createRoot(el).render(<App {...props} />); },
    progress: { color: '#2E86FF' },
});

// PWA: register the minimal service worker (static-asset cache + web push).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => { /* PWA is progressive enhancement */ });
    });
}
