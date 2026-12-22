// Opens the real app in WebKit (the engine family of the iPhone's web view) at phone size, with a made-up trip.
// Nothing leaves this computer: every host but localhost is answered here with made-up data.
// Needs: apt install webkit2gtk-driver xvfb openssl
import http from 'http'; import https from 'https'; import net from 'net'; import fs from 'fs'; import os from 'os'; import path from 'path'; import zlib from 'zlib';
import { spawn, execFileSync } from 'child_process'; import { webcrypto as W } from 'crypto'; import { fileURLToPath } from 'url';
import * as data from './data.mjs'; import * as png from './png.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = process.env.REPO || path.resolve(HERE, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const SAFE = { top: 62, bottom: 34 }; // iPhone with the Dynamic Island

/* ---------- WebKit through WebDriver ---------- */
async function webkit(port, proxy, dark, tz, w, h) {
  const disp = ':' + (port % 1000 + 90), env = { ...process.env, DISPLAY: disp, LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', NO_PROXY: '*', http_proxy: '', https_proxy: '', HTTP_PROXY: '', HTTPS_PROXY: '', GTK_THEME: dark ? 'Adwaita:dark' : 'Adwaita', TZ: tz };
  const x = spawn('Xvfb', [disp, '-screen', '0', '1100x1300x24'], { stdio: 'ignore' }); await sleep(500);
  const d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' }); await sleep(500);
  const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined, headers: { 'content-type': 'application/json' } }), j = await r.json(); if (j.value && j.value.error) throw new Error(j.value.error + ' ' + String(j.value.message).slice(0, 300)); return j.value; };
  const bin = ['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', '/usr/lib/aarch64-linux-gnu/webkit2gtk-4.1/MiniBrowser'].find(f => fs.existsSync(f));
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: { acceptInsecureCerts: true, 'webkitgtk:browserOptions': { binary: bin, args: ['--automation', '--proxy=http://127.0.0.1:' + proxy, '--ignore-host=localhost', '--ignore-tls-errors'] } } } }), S = '/session/' + s.sessionId;
  await call('POST', S + '/timeouts', { script: 60000, pageLoad: 30000 }); await call('POST', S + '/window/rect', { width: Math.max(700, w + 60), height: h + 330 });
  return {
    goto: u => call('POST', S + '/url', { url: u }),
    run: (f, ...a) => call('POST', S + '/execute/async', { script: `const cb=arguments[arguments.length-1];Promise.resolve((${f})(...Array.prototype.slice.call(arguments,0,-1))).then(cb,e=>cb({ERR:String(e&&e.stack||e)}))`, args: a }),
    shot: async () => Buffer.from(await call('GET', S + '/screenshot'), 'base64'),
    close: async () => { try { await call('DELETE', S); } catch { /* gone */ } d.kill(); x.kill(); }
  };
}

/* ---------- made-up answers for every other host ---------- */
const fake = (sc, name, i = 0) => { // an answer that fits the asked for JSON shape
  if (!sc) return 'x'; if (sc.enum) return sc.enum[i % sc.enum.length]; const t = Array.isArray(sc.type) ? sc.type[0] : sc.type;
  if (sc.anyOf) return fake(sc.anyOf[0], name, i);
  if (t === 'object') { const o = {}; for (const k in sc.properties || {}) o[k] = fake(sc.properties[k], k, i); return o; }
  if (t === 'array') return [0, 1, 2].map(j => fake(sc.items, name, j)); if (t === 'integer' || t === 'number') return i + 1; if (t === 'boolean') return true;
  return /label|title|name|short/i.test(name) ? ['Weather', 'What to wear on a cold and windy day', 'Money'][i % 3] : ['A short line.', 'A longer sentence with enough words to go over more than one line on a small phone, so wrapping shows.', 'One more thing worth knowing before we go.'][i % 3]; };
function answers(st, trip, rows) {
  const png = fs.readFileSync(path.join(REPO, 'icon-512.png')), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const J = (o, status = 200) => ({ status, type: 'application/json', body: JSON.stringify(o) });
  return (host, url, method, buf) => {
    const u = new URL(url, 'https://' + host), p = u.pathname; let r;
    if (st.off) return null; if (method === 'OPTIONS') return { status: 200, headers: H };
    if (/supabase/.test(host)) {
      const fn = p.split('/').pop();
      if (fn === 'ai-proxy') {
        let b = buf; try { b = zlib.gunzipSync(b); } catch { /* plain */ } let q = {}; try { q = JSON.parse(b.toString()); } catch { /* empty */ } const body = q.body || q, text = JSON.stringify(q), sc = body.output_config && body.output_config.format && body.output_config.format.schema;
        if (body.diag) r = J({ ok: true });
        else if (sc) { let o;
          if (sc.properties && sc.properties.stops) { const day = trip.plan.days.slice().sort((a, b) => b.stops.filter(s => text.includes(s[1])).length - a.stops.filter(s => text.includes(s[1])).length)[0], one = sc.properties.stops.items;
            o = { stops: day.stops.map((s, i) => { const w = Object.keys(data.WIKI).find(k => s[1].includes(k)) || ''; return { ...fake(one, 'stop', i), i, place: s[3] === 'todo' || s[3] === 'booked' ? '' : (w || s[1].replace(/^(Breakfast|Lunch|Dinner) at /, '')) + ', ' + day.city, wiki: w }; }) }; } else o = fake(sc, '');
          r = J({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(o) }] }); }
        else { const say = 'Yes, two places are close.\n\n1. **Paper Lantern Diner**: opens at 8:00, five minutes on foot.\n2. **Corner Bakery**: cheaper, but no seats.\n\nThe first one fits our plan better, because the temple is around the corner. [More](https://example.com/a/very/long/address/that/does/not/break/by/itself)\n\n- Bring cash\n- Go before 9:30';
          r = body.stream ? { status: 200, type: 'text/event-stream', body: [{ type: 'message_start', message: {} }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: say } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }, { type: 'message_stop' }].map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') } : J({ stop_reason: 'end_turn', content: [{ type: 'text', text: say }] }); }
      } else if (fn === 'flight-status') { let q = {}; try { q = JSON.parse(buf.toString()); } catch { /* empty */ } const first = /TP18|TG210/.test(q.no || '');
        r = J(first ? [{ status: 'Expected', departure: { airport: { iata: 'NRT' }, terminal: '2', gate: '61', checkInDesk: 'K14-K22', scheduledTime: { local: q.date + ' 17:10+09:00', utc: q.date + ' 08:10Z' }, revisedTime: { local: q.date + ' 18:20+09:00', utc: q.date + ' 09:20Z' } }, arrival: { airport: { iata: 'DOH' }, terminal: '1', scheduledTime: { local: q.date + ' 23:05+03:00', utc: q.date + ' 20:05Z' } } }] : []);
      } else r = rows[fn] ? J(rows[fn]) : J(/pull$/.test(fn) ? [] : { ok: true });
    } else if (/wikimedia\.org$/.test(host)) r = { status: 200, type: 'image/png', body: png };
    else if (/wikipedia\.org$/.test(host)) { const t = decodeURIComponent((p.match(/\/(?:summary|media-list)\/(.+)$/) || [])[1] || '').replace(/_/g, ' '), c = data.WIKI[t];
      if (/summary/.test(p)) r = c ? J({ type: 'standard', title: t, extract: 'Extract of ' + t + '. '.repeat(3), content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/X' } }, coordinates: { lat: c[0], lon: c[1] }, thumbnail: { source: 'https://upload.wikimedia.org/a.png', width: 320, height: 240 }, originalimage: { source: 'https://upload.wikimedia.org/b.png', width: 1200, height: 900 } }) : J({}, 404);
      else if (/media-list/.test(p)) r = J({ items: [0, 1, 2, 3].map(i => ({ type: 'image', title: 'File:P' + i + '.jpg', leadImage: !i, showInGallery: true, srcset: [{ src: '//upload.wikimedia.org/p' + i + '.jpg', scale: '1x' }] })) }); else r = J({ query: { pages: {} } }); }
    else if (host === 'tiles.openfreemap.org') r = p === '/planet' ? J({ tiles: ['https://tiles.openfreemap.org/planet/v1/{z}/{x}/{y}.pbf'] }) : { status: 200, type: 'application/x-protobuf', body: Buffer.alloc(0) };
    else if (/open-meteo/.test(host)) { const d = [...Array(7)].map((_, i) => i); r = J({ current: { temperature_2m: 9.4, weather_code: 3, apparent_temperature: 7 }, daily: { time: d.map(i => new Date(st.now + i * 864e5).toISOString().slice(0, 10)), temperature_2m_max: d.map(i => 11 + i), temperature_2m_min: d.map(i => i - 2), weather_code: d.map(i => [0, 3, 61, 71, 95, 1, 2][i]), precipitation_probability_max: d.map(i => i * 15) } }); }
    else r = /google/.test(host) ? { status: 403, type: 'text/plain', body: '' } : J([]);
    st.asked[host + p.slice(0, 40)] = (st.asked[host + p.slice(0, 40)] || 0) + 1; return { ...r, headers: H };
  };
}

/* ---------- the app's encrypted trip files, made fresh for the made-up trip ---------- */
async function vaults(dir, trips) {
  const cfg0 = JSON.parse(fs.readFileSync(REPO + '/config.json')), cfg = { iter: 1000, n: cfg0.n, rel: cfg0.rel, v: cfg0.v, profiles: {} }, over = {}, raws = {}, b64 = b => Buffer.from(b).toString('base64');
  for (const p of ['main', 'sam']) {
    const salt = W.getRandomValues(new Uint8Array(16)), raw = W.getRandomValues(new Uint8Array(32)), k = await W.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
    const enc = async (name, b) => { const iv = W.getRandomValues(new Uint8Array(12)); fs.writeFileSync(dir + '/' + name, Buffer.concat([iv, Buffer.from(await W.subtle.encrypt({ name: 'AES-GCM', iv }, k, b))])); over['/' + name] = dir + '/' + name; };
    const page = fs.readFileSync(REPO + '/boot.jpg'); await enc('page-' + p + '.bin', page);
    const files = { ['a1'.repeat(16)]: { type: 'application/pdf', b64: b64('%PDF-1.4\n%%EOF'), pages: ['page-' + p + '.bin', 'page-' + p + '.bin'] }, ['b2'.repeat(16)]: { type: 'image/png', b64: b64(fs.readFileSync(REPO + '/icon-512.png')) } };
    const docs = {}; for (const id in data.DOCS) docs['edits/' + id] = { at: '2031-01-01T00:00:00Z', data: { files: data.DOCS[id].map(f => ({ id: f[0], name: f[1], type: f[2], size: 207001, at: '2031-01-01' })) } };
    const file = p === 'main' ? 'vault.bin' : 'vault-sam.bin'; await enc(file, zlib.gzipSync(JSON.stringify({ files, docs, built: 'x', dataJs: 'window.TRIP=' + JSON.stringify(trips[p]) + ';' })));
    if (p === 'main') { cfg.salt = b64(salt); cfg.build = 'm'; } else cfg.profiles.sam = { salt: b64(salt), build: 's', vault: file }; raws[p] = [...raw];
  }
  fs.writeFileSync(dir + '/config.json', JSON.stringify(cfg)); over['/config.json'] = dir + '/config.json'; return { over, raws };
}
function serve(port, over) {
  return new Promise(r => { const s = http.createServer((q, a) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/trip/, ''); if (p.endsWith('/')) p += 'index.html';
    fs.readFile(over[p] || path.join(REPO, p), (e, b) => { if (e) { a.writeHead(404); a.end(); return; } if (/\.(html|js)$/.test(p)) b = Buffer.from(b.toString().replace(/\(hover: ?none\) and \(pointer: ?coarse\)|\(pointer: ?coarse\)/g, '(min-width: 1px)').replace(/\(hover: ?hover\) and \(pointer: ?fine\)/g, '(max-width: 1px)') /* a finger, not a mouse */.replace(/env\(safe-area-inset-top(, ?0px)?\)/g, SAFE.top + 'px').replace(/env\(safe-area-inset-bottom(, ?0px)?\)/g, SAFE.bottom + 'px')); a.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'text/plain', 'cache-control': 'no-cache' }); a.end(b); }); }).listen(port, () => r(s)); });
}

/* n: a number of its own for each stage that runs at the same time. now: the phone's clock. priv: a folder with real rows for a private run, never in the repo */
export async function stage({ n = 0, p = 'main', dark = false, w = 402, h = 874, base = process.env.SCREEN_BASE || '2026-12-08', day = 11, time = '12:34', tz = 'Asia/Tokyo', off = '+09:00', priv = process.env.SCREEN_PRIVATE } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-')), port = 8700 + n, mp = 8800 + n, sp = 8900 + n;
  const opt = { base }, trips = { main: data.trip(opt), sam: data.trip({ ...opt, sam: true }) }, rows = data.rows(opt);
  if (priv) for (const f of fs.readdirSync(priv)) if (/^rows-.+\.json$/.test(f)) rows[f.slice(5, -5)] = JSON.parse(fs.readFileSync(path.join(priv, f)));
  const iso = new Date(Date.parse(base + 'T00:00:00Z') + day * 864e5).toISOString().slice(0, 10), now0 = `${iso}T${time}:00${off}`, st = { off: false, asked: {}, now: Date.parse(now0) };
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=stage', '-keyout', dir + '/k.pem', '-out', dir + '/c.pem'], { stdio: 'ignore' });
  const say = answers(st, trips[p], rows);
  const sec = https.createServer({ key: fs.readFileSync(dir + '/k.pem'), cert: fs.readFileSync(dir + '/c.pem') }, (q, a) => { const b = []; q.on('data', x => b.push(x)); q.on('end', () => { let r; try { r = say(q.headers.host, q.url, q.method, Buffer.concat(b)); } catch (e) { r = { status: 500, body: String(e) }; } if (!r) return q.socket.destroy(); a.writeHead(r.status, { 'content-type': r.type || 'text/plain', ...r.headers }); a.end(r.body); }); }).listen(sp);
  const px = http.createServer((q, a) => { a.writeHead(404); a.end(); }).on('connect', (q, c, hd) => { const o = net.connect(sp, '127.0.0.1', () => { c.write('HTTP/1.1 200 OK\r\n\r\n'); o.write(hd); o.pipe(c); c.pipe(o); }); o.on('error', () => c.destroy()); c.on('error', () => o.destroy()); }).listen(mp);
  const { over, raws } = await vaults(dir, trips); fs.writeFileSync(dir + '/frame.html', `<!doctype html><title>stage</title><style>body{margin:0;background:#888}iframe{border:0;display:block;width:${w}px;height:${h}px;background:#fff}</style><iframe></iframe>`); over['/frame.html'] = dir + '/frame.html';
  const srv = await serve(port, over), k = await webkit(4600 + n, mp, dark, tz, w, h); await k.goto(`http://localhost:${port}/trip/frame.html`);
  await k.run(`async(raw,p)=>{const k=await crypto.subtle.importKey('raw',new Uint8Array(raw),{name:'AES-GCM'},false,['decrypt']);await new Promise((res,rej)=>{const r=indexedDB.open('eoytrip',1);r.onupgradeneeded=()=>{r.result.createObjectStore('keys');r.result.createObjectStore('docs')};r.onsuccess=()=>{const t=r.result.transaction('keys','readwrite');t.objectStore('keys').put(k,'k:'+p);t.objectStore('keys').put(p,'last');t.oncomplete=()=>{r.result.close();res()}};r.onerror=rej})}`, raws[p], p);
  const audit = fs.readFileSync(path.join(HERE, 'audit.js'), 'utf8');
  const o = { st, iso, w, h, wait: sleep, asked: st.asked,
    load: async (now = now0, hash = '') => {
      await k.run(`(now,u)=>new Promise(r=>{const f=document.querySelector('iframe');f.src='about:blank';setTimeout(()=>{f.onload=()=>r();const g=setInterval(()=>{try{const w=f.contentWindow;if(w.location.href!=='about:blank'){w.__NOW=now;if(!w.__E){const D0=w.Date.now.bind(w.Date),skew=Date.parse(now)-D0();w.Date.now=()=>D0()+skew;w.__E=[];w.addEventListener('error',e=>w.__E.push(String(e.message)));w.addEventListener('unhandledrejection',e=>w.__E.push('promise '+String(e.reason&&e.reason.message||e.reason)));w.open=()=>null;
        const V=new EventTarget();Object.assign(V,{width:${w},height:${h},offsetTop:0,offsetLeft:0,pageTop:0,pageLeft:0,scale:1});Object.defineProperty(w,'visualViewport',{value:V,configurable:true});clearInterval(g)}}}catch(e){}},1);f.src=u},60)})`, now, `http://localhost:${port}/trip/${hash}`);
      for (let i = 0; i < 80; i++) { if (await o.run(() => { const v = document.querySelector('#view'), b = document.querySelector('#boot'); return !!(v && v.childElementCount && (!b || b.hidden)); })) break; await sleep(150); }
      await k.run(`c=>{const w=document.querySelector('iframe').contentWindow;w.eval(c)}`, audit); await sleep(700);
    },
    run: async (f, ...a) => { const r = await k.run(`(...a)=>{const w=document.querySelector('iframe').contentWindow;return w.eval('('+a[0]+')')(...a.slice(1))}`, String(f), ...a); if (r && r.ERR) throw new Error(r.ERR); return r; },
    keyboard: px => o.run((k, H) => { const v = window.visualViewport; v.height = H - k; v.dispatchEvent(new Event('resize')); }, px, h),
    shot: async file => { const im = png.crop(png.decode(await k.shot()), w, h); if (file) fs.writeFileSync(file, png.encode(im)); return im; },
    close: async () => { await k.close(); srv.close(); px.close(); sec.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
  return o;
}
