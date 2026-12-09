/* SpeakQuest service worker: caches only the app shell, bundled content and local static files. */
const PRECACHE = __PRECACHE__;
const CACHE = 'speakquest-__VERSION__';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  // no skipWaiting here: a new version waits until the learner presses "업데이트" (never mid-mission)
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('speakquest-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') return; // never cache API
  const key = req.mode === 'navigate' ? '/index.html' : url.pathname;
  event.respondWith(
    caches.match(key, { cacheName: CACHE }).then((hit) => hit || fetch(req)),
  );
});
