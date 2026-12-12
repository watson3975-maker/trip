// Keeps the trip app working offline and opening fast. The page, config and locked trip data open from this
// phone's copy straight away; a few seconds later all of them are fetched again together, so the next opening
// is current. Update checks (no-store) always ask the network and never change the saved copy on their own.
// Files you attach in the app live in their own cache and are served from _blob/<id>.
const CACHE = 'eoytrip-bf8071f463-25871da390af';
const FILES = 'eoytrip-files';
const SHELL = ['./', 'index.html', 'shell.js?v=bf8071f463', 'app.js?v=bf8071f463', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
  'manifest.webmanifest', 'boot.jpg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'config.json', 'vault.bin', 'vault-sam.bin'];
const GROUP = ['./', 'index.html', 'config.json', 'vault.bin', 'vault-sam.bin'];
let refreshing = null, lastRefresh = 0;
function refreshGroup() {
  if (refreshing || Date.now() - lastRefresh < 20000) return refreshing || Promise.resolve();
  lastRefresh = Date.now();
  // all or nothing: the config and the trip files must always match each other
  refreshing = Promise.all(GROUP.map((p) => fetch(new Request(p, { cache: 'no-cache' })).then((r) => { if (!r.ok) throw new Error('refresh'); return [p, r]; })))
    .then((rs) => caches.open(CACHE).then((c) => Promise.all(rs.map((x) => c.put(x[0], x[1])))))
    .catch(() => {}).then(() => { refreshing = null; });
  return refreshing;
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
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
  if (!fresh) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request))); return; }
  const net = () => fetch(e.request, { cache: 'no-cache' });
  if (e.request.cache === 'no-store' || e.request.cache === 'reload') {
    e.respondWith(net().catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((m) => {
    if (m) return m;
    return net().then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; });
  }));
  // refresh the saved copy once the opening is over, off the critical path
  e.waitUntil(new Promise((r) => setTimeout(r, 4000)).then(refreshGroup));
});
