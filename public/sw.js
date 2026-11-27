/* PrintReady service worker — lets visited tools work offline.
 * - Pages (HTML): network first, cached copy when offline.
 * - /_next/static: cache first (file names are content-hashed, so never stale).
 * - Other same-origin GETs: stale-while-revalidate.
 * No user file ever passes through here: tools process files in memory, not via fetch. */
const VERSION = 'pr-v1';

/** Store a copy of a good response. The clone must happen synchronously, before the page reads the body. */
function stash(req, res) {
  if (!res.ok || res.type === 'opaque') return;
  const copy = res.clone();
  caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
}
const PRECACHE = ['/es', '/en', '/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          stash(req, res);
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match(url.pathname.startsWith('/en') ? '/en' : '/es')) || Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            stash(req, res);
            return res;
          }),
      ),
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          stash(req, res);
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || net;
    }),
  );
});
