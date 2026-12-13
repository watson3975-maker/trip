// Keeps the trip app working offline and opening fast. The page, config and locked trip data open from this
// phone's copy straight away; a few seconds later all of them are fetched again together, so the next opening
// is current. Update checks (no-store) always ask the network and never change the saved copy on their own.
// Files you attach in the app live in their own cache and are served from _blob/<id>.
const CACHE = 'eoytrip-c3dc7caa74-25871da390af';
const FILES = 'eoytrip-files';
const SHELL = ['./', 'index.html', 'shell.js?v=c3dc7caa74', 'app.js?v=c3dc7caa74', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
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
// Puts back any part of the app that is missing from the saved copy, for example after an update or after iOS
// cleared some of it. Each piece comes fresh from the network; what can't be fetched now is tried next time.
function ensureShell() {
  return caches.open(CACHE).then((c) => Promise.all(SHELL.map((p) => c.match(p, { ignoreVary: true }).then((m) => {
    if (m) return true;
    return fetch(new Request(p, { cache: 'no-cache' })).then((r) => { if (!r.ok) return false; return c.put(p, r).then(() => true); }).catch(() => false);
  })))).then((oks) => oks.every(Boolean));
}
// The page asks for these: 'save' saves every part of the app and fresh trip data now; 'version' tells which one this is.
self.addEventListener('message', (e) => {
  const port = e.ports && e.ports[0];
  if (!e.data || !port) return;
  if (e.data.t === 'save') {
    lastRefresh = 0;
    e.waitUntil(Promise.all([refreshGroup(), ensureShell()]).then((r) => port.postMessage({ ok: r[1], cache: CACHE })).catch(() => port.postMessage({ ok: false, cache: CACHE })));
  } else if (e.data.t === 'version') port.postMessage({ cache: CACHE });
});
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
  if (!fresh) {
    // anything of the app's own that wasn't saved yet is saved the first time it loads, so it opens offline later
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((m) => m || fetch(e.request).then((r) => {
      if (r.ok && r.type === 'basic' && e.request.cache !== 'no-store' && !/\/sw\.js$/.test(u.pathname)) {
        const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {});
      }
      return r;
    })));
    return;
  }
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
  e.waitUntil(new Promise((r) => setTimeout(r, 4000)).then(() => Promise.all([refreshGroup(), ensureShell()])));
});
