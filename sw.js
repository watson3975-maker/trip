// Keeps the trip app working offline. The locked trip data is fetched fresh when online.
// Files you attach in the app live in their own cache and are served from _blob/<id>.
<<<<<<< HEAD
const CACHE = 'eoytrip-9cb460a39a-5a011b1f28d5';
const FILES = 'eoytrip-files';
const SHELL = ['./', 'index.html', 'shell.js?v=9cb460a39a', 'app.js?v=9cb460a39a', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
=======
const CACHE = 'eoytrip-99b123ae17-1eb9538a8e85';
const FILES = 'eoytrip-files';
const SHELL = ['./', 'index.html', 'shell.js?v=99b123ae17', 'app.js?v=99b123ae17', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
>>>>>>> origin/main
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
