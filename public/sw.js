/* RideFlow service worker — minimal PWA shell + web-push display.
 * Strategy: network-first for pages/API (never serve stale bookings),
 * cache-first only for static assets (images/icons/fonts/build files).
 * Push events show the new-booking notification; clicking opens the booking.
 */
const CACHE = 'rideflow-static-v1';
const STATIC = ['/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
    const isStatic = /\.(?:png|jpe?g|svg|webp|ico|woff2?|css|js)$/.test(url.pathname)
        || url.pathname.startsWith('/build/') || url.pathname.startsWith('/images/');
    if (!isStatic) return; // pages + JSON: straight to network, always fresh
    event.respondWith(
        caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
            if (res.ok) {
                const copy = res.clone();
                caches.open(CACHE).then((c) => c.put(event.request, copy));
            }
            return res;
        }))
    );
});

self.addEventListener('push', (event) => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : '' }; }
    const title = data.title || 'RideFlow Rentals';
    event.waitUntil(self.registration.showNotification(title, {
        body: data.body || 'You have a new update.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: data.tag || 'rideflow',
        data: { url: data.url || '/' },
        vibrate: [120, 60, 120],
    }));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = (event.notification.data && event.notification.data.url) || '/';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
            for (const client of list) {
                if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
                    client.navigate(target);
                    return client.focus();
                }
            }
            return clients.openWindow(target);
        })
    );
});
