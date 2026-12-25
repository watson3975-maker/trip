// The screen check: walks through the whole app like a person does (every tab, every button that opens something), scrolls each
// screen at phone size and looks for parts on top of each other, cut off text and so on (see audit.js). Ends with an error when it finds any.
//   node tools/screens/run.mjs            the check before a release (about a minute), pictures in /tmp/screens
//   node tools/screens/run.mjs --all      more phone sizes, days and both looks (a few minutes)
//   node tools/screens/run.mjs --only=plan,wallet --job=dark
import fs from 'fs'; import { stage } from './stage.mjs'; import * as png from './png.mjs';
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1], ALL = process.argv.includes('--all'), OUT = arg('out') || '/tmp/screens', ONLY = (arg('only') || '').split(',').filter(Boolean), JOB = arg('job'), DEEP = process.argv.includes('--deep') || ALL;
fs.mkdirSync(OUT, { recursive: true });
const SKIP = /^(Done|Close|Back|Today|Tools|Cancel|Undo)$|Switch profile|Delete|Remove|Clear|Directions|Call |^Save$|Newest version|Get the newest|Play|Read a photo|Take|Choose photo|Photo/i;
const FAIL = ['cut', 'side', 'overlap', 'bars', 'tight', 'image', 'words', 'faint', 'error'];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 34) || 'x';

/* the text's contrast, measured in the picture: works on photos and gradients too */
function faint(im, t) {
  const L = []; for (let y = Math.round(t.y); y < Math.min(im.h, t.b); y++) for (let x = Math.round(t.x); x < Math.min(im.w, t.r); x++) { const i = (y * im.w + x) * 3, f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; L.push(.2126 * f(im.d[i]) + .7152 * f(im.d[i + 1]) + .0722 * f(im.d[i + 2])); }
  if (L.length < 40) return 99; L.sort((a, b) => a - b); return (L[Math.floor(L.length * .995)] + .05) / (L[Math.floor(L.length * .005)] + .05);
}
class Walk {
  constructor(s, job) { this.s = s; this.job = job; this.found = []; this.pics = []; this.n = 0; this.seen = {}; this.did = {}; }
  add(where, list) { for (const f of list) { const k = f.kind + f.el + f.msg.replace(/\d+/g, '#'); if (this.seen[k]) { this.seen[k].more++; continue; } this.seen[k] = f; f.more = 0; f.where = where; this.found.push(f); } }
  async look(name, keep = true) { // a second look when something seems off: pages fade in and maps arrive late
    let r = await this.see(name, keep); if (r.list.some(f => FAIL.includes(f.kind)) && keep) { await this.s.wait(650); r = await this.see(name, keep); }
    if (keep) { fs.writeFileSync(`${OUT}/${r.pic}.png`, png.encode(r.im)); this.pics.push([r.pic, name, r.im]); } this.n++; this.add(r.pic, r.list);
  }
  async see(name, keep) {
    const { s } = this, a = await s.run(() => __X.audit()), im = await s.shot(), pic = `${this.job}-${String(this.n + 1).padStart(3, '0')}-${slug(name)}`;
    const [tt, r] = await s.run(() => { const t = document.querySelector('#tabs'), b = t && t.getBoundingClientRect(), on = !document.querySelector('dialog[open], #guide:not([hidden])') && b && b.height; return on ? [b.top, b.bottom] : [1e5, 0]; }), list = a.out;
    const low = a.texts.filter(t => keep && !this.keys && t.b < tt - 34).map(t => [t, faint(im, t)]).filter(x => x[1] < 1.75 && x[0].b - x[0].y > 7);
    // nothing but plain background may show between the tab bar and the edge of the screen
    
    if (r && r < s.h - 6) { let lo = 255, hi = 0; for (let y = Math.ceil(r) + 14; y < s.h - 1; y++) for (let x = 20; x < s.w - 20; x += 2) { const i = (y * s.w + x) * 3, v = im.d[i] * .3 + im.d[i + 1] * .59 + im.d[i + 2] * .11; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo > 40) list.push({ kind: 'bars', el: 'nav#tabs', at: '', msg: 'something shows below the tab bar' }); }
    for (const [t, k] of low) list.push({ kind: 'faint', el: t.el, at: t.at, msg: `"${t.s}" contrast ${k.toFixed(1)}` });
    return { pic, list, im };
  }
  async roll(name, max = 9) { // top to bottom in steps a bit shorter than the screen, plus the very end
    const { s } = this; const end = await s.run(() => __X.scroll(0)); await s.wait(260); await this.look(name); const step = Math.round(s.h * .62); let y = 0, k = 0;
    while (y < end - 4 && k++ < max) { y = k === max ? end : Math.min(end, y + step); await s.run(y => __X.scroll(y), y); await s.wait(230); await this.look(name + ' ' + Math.round(y / Math.max(1, end) * 100)); }
    // a fast swipe back up: whatever sticks must be right while the page moves too
    if (end > 300) { await s.run(e => { __X.scroll(e); return new Promise(r => { let i = 0; const t = setInterval(() => { __X.scroll(Math.max(0, e - ++i * 90)); if (i > 5) { clearInterval(t); r(); } }, 16); }); }, end); await this.look(name + ' moving', false); }
  }
  async home(hash) { const { s } = this; for (let i = 0; i < 5; i++) { const w = await s.run(() => { const d = document.querySelectorAll('dialog[open]'), l = d[d.length - 1]; if (l) { const b = l.querySelector('.done, .x-btn, [aria-label="Close"], [aria-label^="Close"]'); if (b) b.click(); if (l.open && l._tries) l.close(); l._tries = 1; } const g = document.querySelector('#guide:not([hidden]) .x-btn'); if (!l && g) g.click(); return d.length + (g ? 1 : 0); }); if (!w) break; await s.wait(320); } await s.run(h => { if (location.hash !== h) location.hash = h; }, hash); await s.wait(260); }
  async tree(name, hash, prep, depth = 1) { // press everything that opens something, look, come back
    const { s } = this; let list = (await s.run(() => __X.openers())).filter(o => !SKIP.test(o.t) && !/tab|seg|calday/.test(o.c)); if (!DEEP) { const c = {}; list = list.filter(o => o.tag === 'SUMMARY' || (c[o.tag + o.c] = (c[o.tag + o.c] || 0) + 1) <= (o.c === 'tg-b' ? 9 : o.tag === 'LI' ? 1 : 2)); if (!depth) list = list.filter(o => { const k = o.tag + o.c + (o.c ? '' : o.t); return !this.did[k] && (this.did[k] = 1); }); }
    for (const o of list) {
      const a = await s.run(() => ({ ...__X.where(), h: document.body.scrollHeight, m: document.querySelector('#view').innerHTML.length })); if (!await s.run(k => __X.press(k), o.k)) continue; await s.wait(480);
      const b = await s.run(() => ({ ...__X.where(), h: document.body.scrollHeight, m: document.querySelector('#view').innerHTML.length })), title = `${name} ${o.t || o.c}`;
      if (o.tag === 'SUMMARY') { await s.run(k => { const t = [...document.querySelectorAll('summary')].find(e => e.parentElement.open && (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50) === k); if (t) t.scrollIntoView({ block: 'start' }); scrollBy(0, -130); }, o.t); await s.wait(250); await this.look(title); continue; }
      if (b.n > a.n || b.hash !== a.hash || b.dlg !== a.dlg) { await this.roll(title, 4); if (depth > 0 && b.n > a.n) await this.tree(title, hash, null, 0); await this.home(hash); if (prep) await prep(); }
      else if (Math.abs(b.m - a.m) > 40) { await this.look(title); if (depth > 0) { await s.run(k => __X.press(k), o.k); await s.wait(200); } }
    }
  }
}
const seg = t => async s => { await s.run(t => { const b = [...document.querySelectorAll('#view .gseg button, #view .cz-chips button')].find(e => e.textContent.trim().startsWith(t)); if (b) b.click(); }, t); await s.wait(500); };
const SCREENS = { today: ['#today'], plan: ['#plan'], days: ['#days'], day: ['#day'], calendar: ['#whole', seg('Calendar')], map: ['#whole', seg('Map')], wallet: ['#wallet', seg('Upcoming')], past: ['#wallet', seg('Past')], needwallet: ['#wallet', seg('Needs')], shared: ['#money', seg('Split')], budget: ['#money', seg('My budget')], tools: ['#info'], settings: ['#settings'], todo: ['#tasks', seg('To do')], packing: ['#tasks', seg('Packing')], needs: ['#needs'] };
async function job(name, n, opt, ids, how = {}) {
  if (how.keys) return keys(name, n, opt);
  const s = await stage({ n, ...opt }), w = new Walk(s, name), t0 = Date.now();
  try {
    if (how.offline) { await s.load(); await s.wait(1500); s.st.off = true; } await s.load(how.now);
    for (const id of ids) { const [hash, prep] = SCREENS[id], open = async () => { await w.home(hash); if (prep) await prep(s); }; await open(); await w.roll(id); if (how.press !== false) { await s.run(() => __X.scroll(0)); await w.tree(id, hash, prep && (() => prep(s))); } }
  } catch (e) { w.found.push({ kind: 'error', el: 'check', at: '', msg: String(e && e.stack || e).slice(0, 400), where: name, more: 0 }); }
  return finish(s, w, name, t0);
}
/* the same with the keyboard open: search, the guide and the forms must end above it and keep the field in view */
const FORMS = [['#money', '#view button', 'Add expense', '#sheet input[type=text], #sheet input:not([type])', 'expense'], ['#money', '#view button', 'Settle up', '#sheet input[type=number], #sheet input[inputmode=decimal]', 'settle'],
  ['#tasks', '#view button', '^New$', '#sheet input', 'task'], ['#today', '#top button', 'search', '#pal input', 'search'], ['#today', '#top button', 'guide|claude|ask', '#guide textarea', 'guide']];
async function keys(name, n, opt) {
  const s = await stage({ n, ...opt }), w = new Walk(s, name), t0 = Date.now(), top = s.h - (s.h < 700 ? 260 : 336); await s.load();
  w.keys = true; const bad = (at, msg) => w.found.push({ kind: 'bars', el: 'keyboard', at, msg, where: name, more: 0 });
  try {
    for (const [hash, sel, re, field, title] of FORMS) {
      await s.load(undefined, hash); const ok = await s.run((sel, re) => { const r = new RegExp(re, 'i'), e = [...document.querySelectorAll(sel)].filter(x => x.offsetWidth).find(x => r.test(x.textContent.trim()) || r.test(x.getAttribute('aria-label') || '')); if (e) e.click(); return !!e; }, sel, re); await s.wait(800);
      const f = ok && await s.run(sel => { const e = [...document.querySelectorAll(sel)].find(x => x.offsetWidth); if (e) e.focus(); return !!e; }, field); if (!f) { bad(title, ok ? 'the field is missing' : 'the button that opens it is missing'); continue; }
      await s.keyboard(s.h - top); await s.wait(600); await w.look(title + ' keyboard');
      const r = await s.run(() => { const b = document.activeElement.getBoundingClientRect(), d = [...document.querySelectorAll('dialog[open]')].pop(); return [b.top, b.bottom, d ? d.getBoundingClientRect().bottom : 0]; });
      if (r[0] < 40 || r[1] > top) bad(title, `the field is at ${Math.round(r[0])} to ${Math.round(r[1])}, the keyboard starts at ${top}`); if (r[2] > top + 1) bad(title, `the card ends at ${Math.round(r[2])}, the keyboard starts at ${top}`);
    }
  } catch (e) { w.found.push({ kind: 'error', el: 'check', at: '', msg: String(e && e.stack || e).slice(0, 400), where: name, more: 0 }); }
  return finish(s, w, name, t0);
}
async function finish(s, w, name, t0) {
  await s.close(); for (let i = 0; i < w.pics.length; i += 14) fs.writeFileSync(`${OUT}/sheet-${name}-${String(i / 14 + 1).padStart(2, '0')}.png`, png.encode(png.sheet(w.pics.slice(i, i + 14).map(p => p[2]), 7))); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ found: w.found, pics: w.pics.map(p => [p[0], p[1]]) }, null, 1));
  console.log(`${name}: ${w.pics.length} pictures, ${w.found.filter(f => FAIL.includes(f.kind)).length} problems, ${Math.round((Date.now() - t0) / 1000)} s`); return w.found.map(f => ({ job: name, ...f }));
}
const M = { p: 'main' }, D = { p: 'sam', dark: true }, every = Object.keys(SCREENS), pick = l => l.filter(x => !ONLY.length || ONLY.includes(x));
let jobs = [['keys', M, ['today'], { keys: true }], ['a', M, ['today']], ['e', M, ['needs', 'todo']], ['b', M, ['plan', 'days', 'day', 'calendar', 'map', 'packing']], ['c', M, ['wallet', 'past', 'needwallet', 'tools']], ['d', M, ['shared', 'budget', 'settings']], ['dark', D, every, { press: false }]];
if (ALL) jobs = jobs.concat([['smallkeys', { ...D, w: 375, h: 667 }, ['today'], { keys: true }], ['darkpress', D, every], ['small', { ...M, w: 375, h: 667 }, every, { press: false }], ['big', { ...M, w: 440, h: 956 }, every, { press: false }], ['offline', M, every, { press: false, offline: true }], ['flightday', { ...M, day: 12, time: '11:20' }, ['today', 'plan', 'needs', 'wallet'], { press: false }], ['landed', { ...M, day: 13, time: '14:20', off: '+02:00', tz: 'Africa/Johannesburg' }, every, { press: false }], ['before', { ...M, day: -5 }, every, { press: false }], ['early', { ...M, day: 11, time: '06:10' }, ['today', 'plan'], { press: false }], ['night', { ...D, day: 11, time: '23:20' }, ['today', 'plan'], { press: false }], ['shortday', { ...M, day: 9 }, ['today', 'plan'], { press: false }]]);
jobs = jobs.filter(j => !JOB || JOB.split(',').includes(j[0])).map(j => [j[0], j[1], pick(j[2]), j[3]]).filter(j => j[2].length);
const res = [], q = jobs.map((j, i) => [j[0], i + 1, j[1], j[2], j[3]]); await Promise.all([...Array(Number(arg('at') || 6))].map(async () => { while (q.length) res.push(...await job(...q.shift())); }));
const bad = res.filter(f => FAIL.includes(f.kind)); for (const f of bad) console.log(`${f.kind.toUpperCase().padEnd(8)} ${f.where}  ${f.el} in ${f.at}: ${f.msg}${f.more ? ` (+${f.more})` : ''}`);
console.log(bad.length ? `\n${bad.length} problems. Pictures: ${OUT}` : `\nScreen check ok. Look at the pictures yourself too: ${OUT}/sheet-*.png`); process.exit(bad.length ? 1 : 0);
