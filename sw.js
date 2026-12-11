const CACHE = 'hasr-20261211222825';
const ASSETS = [
    './',
    './index.html',
    './app.js',
    './app.css',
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
    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE);
            const hit = await cache.match(request, { ignoreSearch: true });
            if (hit) return hit;
            try {
                const response = await fetch(request);
                if (response && response.ok && new URL(request.url).origin === self.location.origin) {
                    cache.put(request, response.clone());
                }
                return response;
            } catch (err) {
                if (request.mode === 'navigate') {
                    const shell = await cache.match('./index.html');
                    if (shell) return shell;
                }
                throw err;
            }
        })()
    );
});
