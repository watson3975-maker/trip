// Keeps the trip app working offline and opening fast. The page, config and locked trip data open from this
// phone's copy straight away; a few seconds later all of them are fetched again together, so the next opening
// is current. Update checks (no-store) always ask the network and never change the saved copy on their own.
// Files you attach in the app live in their own cache and are served from _blob/<id>.
const CACHE = 'eoytrip-3a189af168-25871da390af';
const FILES = 'eoytrip-files';
// Wikipedia pictures of the trip's stops and places, kept so they show without signal (newest 2500)
const PICS = 'eoytrip-pics';
const PIC_HOST = /^(upload|thumb)\.wikimedia\.org$/;
// photos of receipts, saved by the Money tab: never cleared by an update
const KEEP = 'wt-receipts';
let trimAt = 0;
function trimPics(c) {
  if (Date.now() - trimAt < 60000) return;
  trimAt = Date.now();
  c.keys().then((ks) => Promise.all(ks.slice(0, Math.max(0, ks.length - 2500)).map((k) => c.delete(k)))).catch(() => {});
}
const SHELL = ['./', 'index.html', 'shell.js?v=3a189af168', 'app.js?v=3a189af168', 'wrapped.js?v=3a189af168', 'map.js?v=3a189af168', 'ct-data.js?v=3a189af168', 'ct.js?v=3a189af168', 'ct-ui.js?v=3a189af168', 'td.js?v=3a189af168', 'map-lib.js', 'd3.min.js', 'topojson-client.min.js', 'countries-50m.json',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'config.json', 'vault.bin', 'vault-sam.bin'];
const GROUP = ['./', 'index.html', 'config.json', 'vault.bin', 'vault-sam.bin'];
const V = CACHE.split('-')[1];
let refreshing = null, lastRefresh = 0;
// Right after an update goes live, GitHub's servers can hand out old and new files mixed for a few minutes. A page and
// a config only go into the saved copy together when they belong to the same version, and never an older release
// over a newer one (config.json's rel). Otherwise the saved copy stays as it is and the next try brings them.
const relOf = (c) => +(c && c.rel) || 0;
function sameSet(rs, older) {
  const get = (p) => { const x = rs.find((y) => y[0] === p); return x ? x[1].clone() : null; };
  const cf = get('config.json'), pages = ['./', 'index.html'].map(get).filter(Boolean);
  if (!cf) return Promise.resolve(true);
  return Promise.all([cf.json(), ...pages.map((r) => r.text())]).then(([c, ...txt]) =>
    txt.every((t) => t.includes('shell.js?v=' + c.v)) && (!older || relOf(c) >= relOf(older)) ? c : null);
}
function refreshGroup() {
  if (refreshing || Date.now() - lastRefresh < 20000) return refreshing || Promise.resolve();
  lastRefresh = Date.now();
  // all or nothing: the config and the trip files must always match each other
  refreshing = Promise.all(GROUP.map((p) => fetch(new Request(p, { cache: 'no-cache' })).then((r) => { if (!r.ok) throw new Error('refresh'); return [p, r]; })))
    .then((rs) => caches.open(CACHE).then((c) => c.match('config.json', { ignoreSearch: true, ignoreVary: true })
      .then((m) => (m ? m.json().catch(() => null) : null)).then((older) => sameSet(rs, older)).then((ok) => {
        if (!ok) throw new Error('mixed');
        return Promise.all(rs.map((x) => c.put(x[0], x[1])));
      })))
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
// This helper only installs with the page and config of its own version; a mixed set fails the install, and the
// app asks again a little later.
self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all(SHELL.map((u) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(u); return [u, r]; })))
    .then((rs) => sameSet(rs, null).then((c) => { if (!c || c.v !== V) throw new Error('mixed'); return rs; }))
    .then((rs) => caches.open(CACHE).then((c) => Promise.all(rs.map((x) => c.put(x[0], x[1])))))
    .then(() => self.skipWaiting())
    .catch((err) => caches.delete(CACHE).then(() => { throw err; })));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FILES && k !== PICS && k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && PIC_HOST.test(u.hostname)) {
    // a saved picture shows at once, signal or not; a new one is saved the first time it loads
    // (asked for openly, so a wrong answer is never saved as a picture; older copies saved blind only serve <img>)
    const get = () => fetch(u.href, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(e.request));
    e.respondWith(caches.open(PICS).then((c) => c.match(u.href).then((m) => (m && (m.type !== 'opaque' || e.request.mode === 'no-cors') ? m : get().then((r) => {
      if (r.ok) { const cp = r.clone(); c.put(u.href, cp).then(() => trimPics(c)).catch(() => {}); }
      return r;
    })))).catch(() => fetch(e.request)));
    return;
  }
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
