/* 부릉면허 service worker — scope /games/license/ only (guide §11, §15).
 * Caches ONLY the app shell (index.html, hashed JS/CSS, icons, manifest) under a cache name that includes the
 * ContentPack version and build id. Never caches /api/ (grading, answers, guest data) or the official bank media
 * (re-distribution rights unverified). Learning and 평가 need the server, so offline shows the shell + a notice. */
const CACHE = '__CACHE_NAME__';
const SHELL = __SHELL_LIST__;
const SCOPE = new URL(self.registration.scope).pathname; // "/games/license/"

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // drop every older shell (different ContentPack version or build); never touch other apps' caches
      await Promise.all(keys.filter((k) => k.startsWith('bureung-shell-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // network only: never cached
  if (!url.pathname.startsWith(SCOPE)) return;
  if (url.pathname.startsWith(SCOPE + 'media/')) return; // official bank images: not cached offline
  if (req.mode === 'navigate') {
    // network first so a new deploy is seen at once; offline → cached shell
    event.respondWith(fetch(req).catch(async () => (await caches.match(SCOPE + 'index.html', { cacheName: CACHE })) || Response.error()));
    return;
  }
  if (url.pathname.startsWith(SCOPE + 'assets/') || SHELL.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(req, { cacheName: CACHE });
        if (hit) return hit;
        const res = await fetch(req);
        // hashed static chunks fetched later (e.g. Phaser) join the same versioned shell cache
        if (res.ok && url.pathname.startsWith(SCOPE + 'assets/')) (await caches.open(CACHE)).put(req, res.clone());
        return res;
      })(),
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage({ type: 'version', cache: CACHE });
});
