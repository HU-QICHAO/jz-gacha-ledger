const CACHE_PREFIX = 'jz-ledger-';
const CACHE_NAME = `${CACHE_PREFIX}v13`;
const NET_TIMEOUT_MS = 4500;
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './hero_codex.json',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(request, ms) {
  if (typeof AbortController === 'undefined') {
    return fetch(request, { cache: 'no-store' });
  }
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  return fetch(request, { cache: 'no-store', signal: ctrl.signal }).finally(() => clearTimeout(tid));
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;
  // Network-First with timeout so weak networks fall back to cache quickly
  event.respondWith(
    fetchWithTimeout(event.request, NET_TIMEOUT_MS)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          event.waitUntil(
            caches.open(CACHE_NAME)
              .then((c) => c.put(event.request, copy))
              .catch(() => {})
          );
          return resp;
        }
        return caches.open(CACHE_NAME).then((c) => c.match(event.request)).then((cached) => cached || resp);
      })
      .catch(() =>
        caches.open(CACHE_NAME)
          .then((c) => c.match(event.request))
          .then((cached) => cached || caches.match(event.request))
          .then((cached) => {
            if (cached) return cached;
            if (event.request.mode === 'navigate') {
              return caches.open(CACHE_NAME).then((c) => c.match('./index.html'));
            }
            return new Response('', { status: 504, statusText: 'Offline' });
          })
      )
  );
});
