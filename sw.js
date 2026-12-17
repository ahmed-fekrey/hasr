const CACHE = 'hasr-20261217224154';
const ASSETS = [
    './',
    './index.html',
    './app.js?v=20261217224154',
    './app.css?v=20261217224154',
    './manifest.json',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => cache.addAll(ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    /* pages: always try the network first so a deploy is never stuck behind the cache */
    if (request.mode === 'navigate') {
        event.respondWith(
            (async () => {
                const cache = await caches.open(CACHE);
                try {
                    const fresh = await fetch(request);
                    if (fresh && fresh.ok) cache.put('./index.html', fresh.clone());
                    return fresh;
                } catch (err) {
                    const hit = (await cache.match('./index.html')) || (await cache.match('./'));
                    if (hit) return hit;
                    throw err;
                }
            })()
        );
        return;
    }

    /* catalog.json: network first so a new list reaches people, cache as the offline copy */
    if (new URL(request.url).pathname.replace(/\?.*$/, '').endsWith('/catalog.json') || new URL(request.url).pathname.replace(/\?.*$/, '').endsWith('/finishing.json')) {
        event.respondWith(
            (async () => {
                const cache = await caches.open(CACHE);
                try {
                    const fresh = await fetch(request);
                    if (fresh && fresh.ok) cache.put(request, fresh.clone());
                    return fresh;
                } catch (err) {
                    const hit = await cache.match(request);
                    if (hit) return hit;
                    throw err;
                }
            })()
        );
        return;
    }

    /* assets are versioned by the build stamp in the page, so cache-first is safe */
    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE);
            const hit = await cache.match(request);
            if (hit) return hit;
            const response = await fetch(request);
            if (response && response.ok && new URL(request.url).origin === self.location.origin) {
                cache.put(request, response.clone());
            }
            return response;
        })()
    );
});
