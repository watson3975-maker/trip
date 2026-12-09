// Keeps the trip app working offline. The locked trip data is fetched fresh when online.
// Files you attach in the app live in their own cache and are served from _blob/<id>.
const CACHE = 'eoytrip-47c6af3801-aec229d09d98';
const FILES = 'eoytrip-files';
const SHELL = ['./', 'index.html', 'shell.js?v=47c6af3801', 'app.js?v=47c6af3801', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'config.json', 'vault.bin', 'vault-sam.bin'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FILES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/_blob/')) {
    e.respondWith(caches.open(FILES).then((c) => c.match(u.href)).then((m) => m || new Response('Not found', { status: 404 })));
    return;
  }
  const fresh = /\/(config\.json|vault(-sam)?\.bin|index\.html)?$/.test(u.pathname);
  if (fresh) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else {
    e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request)));
  }
});
