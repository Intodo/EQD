// LQ Calculator – offline support.
// Online, every file comes fresh from the network, so a new version shows up
// at once. Offline, the copy saved on the last visit is used.
const CACHE_NAME = 'lq-calculator-v2.0.0';
const FILES = [
    './',
    './index.html',
    './styles.css',
    './script.js',
    './manifest.json',
    './favicon.ico',
    './icons/icon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './fonts/barlow-semi-condensed-400.woff2',
    './fonts/barlow-semi-condensed-500.woff2',
    './fonts/barlow-semi-condensed-600.woff2',
    './fonts/stix-two-text-italic-latin.woff2',
    './fonts/stix-two-text-italic-greek.woff2'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(names => Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

    event.respondWith(
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request, { ignoreSearch: true })
                .then(saved => saved || (request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
});
