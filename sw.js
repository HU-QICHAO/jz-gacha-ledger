const CACHE_PREFIX = 'jz-ledger-';
const CACHE_NAME = `${CACHE_PREFIX}v48`;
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
  './card_ui/fac_qun.webp',
  './card_ui/fac_ribbon.webp',
  './card_ui/fac_shu.webp',
  './card_ui/fac_wei.webp',
  './card_ui/fac_wu.webp',
  './card_ui/frame_orange.webp',
  './card_ui/ico_bk.webp',
  './card_ui/ico_wp.webp',
  './card_ui/season_ex.webp',
  './card_ui/season_s2.webp',
  './card_ui/season_s3.webp',
  './card_ui/slot_bk_bg.webp',
  './card_ui/slot_wp_bg.webp',
  './card_ui/slot_wp_bg_act.webp',
  './card_ui/sock_bk_base.webp',
  './card_ui/sock_s1.webp',
  './card_ui/sock_s2.webp',
  './card_ui/sock_s3.webp',
  './card_ui/sock_s4.webp',
  './card_ui/sock_s5.webp',
  './card_ui/sock_wp_base.webp',
  './card_ui/star_off.webp',
  './card_ui/star_on.webp',
  './card_ui/syx_a.webp',
  './card_ui/syx_b.webp',
  './card_ui/syx_c.webp',
  './card_ui/syx_s.webp',
  './card_ui/soldier_dun.webp',
  './card_ui/soldier_dun_a.webp',
  './card_ui/soldier_dun_b.webp',
  './card_ui/soldier_dun_c.webp',
  './card_ui/soldier_dun_s.webp',
  './card_ui/soldier_gong.webp',
  './card_ui/soldier_gong_a.webp',
  './card_ui/soldier_gong_b.webp',
  './card_ui/soldier_gong_c.webp',
  './card_ui/soldier_gong_s.webp',
  './card_ui/soldier_qi.webp',
  './card_ui/soldier_qi_a.webp',
  './card_ui/soldier_qi_b.webp',
  './card_ui/soldier_qi_c.webp',
  './card_ui/soldier_qi_s.webp',
  './card_ui/tag_pill_bg.webp',
  './card_ui/wp_lock.webp',
  './card_ui/skill_lv_bg.webp',
  './card_ui/attr_box.webp',
  './card_ui/book_frame.webp',
  './card_ui/wupo_bar_bg.webp',
  './card_ui/wupo_bar_lit.webp',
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
