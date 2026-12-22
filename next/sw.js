// Offline helper for the preview at /next/ only. It answers before the main app's helper because its scope is
// narrower, so the preview always gets its newest files (network first, the saved copy when there is no signal)
// and the live app's own saved copy is never touched. Attached files are served from _blob/<id>, as in the app.
const V = 'n4';
const CACHE = 'eoytrip-next-' + V;
const FILES = 'eoytrip-files';
const PICS = 'eoytrip-pics';
const PIC_HOST = /(^|\.)upload\.wikimedia\.org$/;
const KEEP = ['./', 'index.html', 'app.js?v=' + V, 'shell.js?v=' + V, 'calm.css?v=' + V, '../wrapped.js', '../d3.min.js', '../topojson-client.min.js',
  '../countries-50m.json', '../config.json', '../vault.bin', '../vault-sam.bin', '../icon-180.png'];
function saveAll() {
  return caches.open(CACHE).then((c) => Promise.all(KEEP.map((p) => fetch(new Request(p, { cache: 'no-cache' }))
    .then((r) => (r.ok ? c.put(p, r).then(() => true) : false)).catch(() => false)))).then((oks) => oks.every(Boolean));
}
self.addEventListener('install', (e) => { e.waitUntil(saveAll().catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('eoytrip-next-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  const port = e.ports && e.ports[0];
  if (!e.data || !port) return;
  if (e.data.t === 'save') e.waitUntil(saveAll().then((ok) => port.postMessage({ ok, cache: CACHE })).catch(() => port.postMessage({ ok: false, cache: CACHE })));
  else if (e.data.t === 'version') port.postMessage({ cache: CACHE });
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && PIC_HOST.test(u.hostname)) {
    e.respondWith(caches.open(PICS).then((c) => c.match(u.href).then((m) => m || fetch(e.request).then((r) => {
      if (r.ok || r.type === 'opaque') c.put(u.href, r.clone()).catch(() => {});
      return r;
    }))).catch(() => fetch(e.request)));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/_blob/')) {
    e.respondWith(caches.open(FILES).then((c) => c.match(u.href)).then((m) => m || new Response('Not found', { status: 404 })));
    return;
  }
  // network first, so a new preview version shows at once; the saved copy keeps it working without signal
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok && r.type === 'basic' && !/\/sw\.js$/.test(u.pathname)) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {}); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((m) => m || Response.error())));
});
