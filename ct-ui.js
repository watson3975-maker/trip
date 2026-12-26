/* Cape Town planner, the screens (Dec 25 2026). Bob: "build it in the app not by days ... but by type of" activity, pictures and
   descriptions for everything, "choose different things and the app" puts them in a day, says if it makes sense, and shows better
   alternatives with the reason. Places: ct-data.js. Thinking: ct.js. This file only draws and saves.
   What you pick is saved on the phone first and shared with the other phone through Supabase (trip_days). */
window.CTUI = function (A) {
  "use strict";
  var h = A.h, S = A.S, CT = window.CT, D = window.CTD, IC = A.ICONS, V = 1;
  var I = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    mountain: '<path d="M2.5 19.5 9 7l4 7 2.5-4 6 9.5z"/>', waves: '<path d="M2.5 8c2 0 2.5 1.5 4.7 1.5S9.7 8 12 8s2.5 1.5 4.8 1.500S19.5 8 21.5 8M2.5 13c2 0 2.5 1.5 4.7 1.500S9.7 13 12 13s2.5 1.5 4.8 1.500S19.5 13 21.5 13M2.5 18c2 0 2.5 1.5 4.7 1.500S9.7 18 12 18s2.5 1.5 4.8 1.500S19.5 18 21.5 18"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-13 13M5 19c2-5 5-8 9-10"/>',
    landmark: '<path d="M3.5 9.5 12 4l8.5 5.500zM5.5 9.500V18M10 9.500V18M14 9.500V18M18.5 9.500V18M3.5 20h17"/>', bolt: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>',
    wine: '<path d="M7.5 3.500h9c.5 5-1 9-4.5 9s-5-4-4.5-9zM12 12.500V20M8.5 20.500h7"/>', bag: '<path d="M5 8h14l1 12.500H4zM8.5 8V7a3.5 3.5 0 0 1 7 0v1"/>',
    coffee: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.500h1.500a2.5 2.5 0 0 1 0 5H16M8 3.500v2M12 3.500v2"/>', fork: '<path d="M7 3.500v7M4.5 3.500V8a2.5 2.5 0 0 0 5 0V3.500M7 10.500v10M17 3.500c-2.5 1-3.5 4-3.5 7H17zM17 3.500v17"/>',
    moon: '<path d="M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500z"/>', music: '<path d="M9 18V5.500l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.500M17 20V4M13.5 7.5 17 4l3.5 3.5"/>', swap: '<path d="M4 8.500h14M14.5 5 18 8.5 14.5 12M20 15.500H6M9.5 12 6 15.5 9.5 19"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6-2.5-3 1-5 4 1.5 2 2.5 2.5 1M12 15l3 2 1 4M10.5 8 7.5 10l-.5 3"/>',
    car: '<path d="M4 16.500V12l2-5.500h12L20 12v4.500zM4 12h16M6.5 16.500V19M17.5 16.500V19"/>', wind: '<path d="M3 9h11a2.7 2.7 0 1 0-2.7-2.700M3 13h15a2.7 2.7 0 1 1-2.7 2.700M3 17h7a2 2 0 1 1-2 2"/>',
    down: '<path d="M5 9l7 7 7-7"/>', grip: '<path d="M5 9.500h14M5 14.500h14"/>', home: '<path d="M4 11.5 12 4.500l8 7M6.5 10v9.500h11V10"/>', star: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.500L4 9.7 9.6 9z"/>', tag: '<path d="M4 4h7.500L20 12.5 12.5 20 4 11.500z"/><circle cx="8.5" cy="8.5" r="1.3"/>'
  };
  for (var ik in I) IC["ct" + ik] = I[ik];
  function ic(n, c) { return A.ic(I[n] ? "ct" + n : n, c); }
  var T = CT.T, dur = CT.dur, P = CT.P;
  var WX3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /* ---------- what is saved ---------- */
  var DB = A.lsGet("wt-ct", null) || {}; DB.days = DB.days || {}; DB.cfg = DB.cfg || {}; DB.dirty = DB.dirty || {};
  var ST = S.ct = S.ct || { type: "all", to: null }; // to: the day "Add a place" was tapped on, otherwise the app finds the day
  function save() { A.lsSet("wt-ct", DB); }
  function now() { return A.nowDate(); }
  function isoNow() { return A.toIso(A.today()); }
  function nowMin() { var n = now(); return n.getHours() * 60 + n.getMinutes(); }
  function stay() {
    var s = A.segments().filter(function (x) { return x.code === "CPT"; });
    return s.length ? { from: s[0].from, to: s[s.length - 1].to, ch: s[0].ch } : null;
  }
  function daysAll() { var s = stay(), out = [], d; if (!s) return out; for (d = s.from; d <= s.to && out.length < 40; d = A.toIso(A.addDays(A.pd(d), 1))) out.push(d); return out; }
  var DY = { at: 0 };
  function days() { // asked for hundreds of times while a page is drawn, so the answer is kept for half a second
    if (Date.now() - DY.at < 500 && DY.t === isoNow()) return DY.l;
    var t = isoNow(), l = daysAll(), f = l.filter(function (x) { return x >= t; }); DY = { at: Date.now(), t: t, l: f.length ? f : l }; return DY.l;
  }
  function active() { var s = stay(); return !!s && isoNow() <= s.to; }
  function curDay() {
    var l = days(); if (!l.length) return null;
    var t = isoNow();
    // late in the evening the next day is the one to plan, unless today already has something
    if (l[0] === t && nowMin() >= 19 * 60 && !has(t) && l[1]) return l[1];
    return l[0];
  }
  function rec(iso) { return DB.days[iso] || { picks: [] }; }
  function has(iso) { return (rec(iso).picks || []).length; }

  /* ---------- the facts of a day the brain needs ---------- */
  var WX = A.lsGet("wt-ctwx", null);
  function sunOf(iso) { var s = WX && WX.sun && WX.sun[iso]; return s || [335, 1200]; }
  function limitOf(iso) {
    var b = DB.cfg.busy && DB.cfg.busy[iso], l = b && b[0] ? { at: b[0], why: b[1] || "your evening plan", busy: true } : null, s = stay();
    var fl = s && iso === s.to ? A.movesOn(iso).filter(function (m) { return m.kind === "flight"; })[0] : null;
    if (fl) { var t = A.depTime(fl); if (/^\d\d:\d\d$/.test(t)) { var at = CT.hm(t) - 150; if (!l || at < l.at) l = { at: at, why: "your flight at " + t }; } }
    return l;
  }
  function soon() { return Math.min(1290, Math.ceil((nowMin() + 40) / 15) * 15); }
  function ctx(iso) {
    var c = DB.cfg, x = { date: iso, start: (c.starts && c.starts[iso]) || 540, sun: sunOf(iso), wx: WX && Date.now() - WX.at < 36 * 3600e3 ? WX : null };
    if (iso === isoNow() && !has(iso)) x.start = Math.max(x.start, soon()); // an empty today starts from now
    if (c.base && c.base.length === 2) x.base = { at: c.base };
    var l = limitOf(iso); if (l) x.limit = l;
    return x;
  }
  var RC = {};
  function res(iso) {
    var k = iso + JSON.stringify(rec(iso)) + JSON.stringify(DB.cfg) + (WX ? WX.at : 0); var c = RC[iso];
    if (c && c.k === k) return c;
    var r = CT.build(rec(iso), ctx(iso)); return (RC[iso] = { k: k, r: r, R: CT.rate(r) });
  }
  function locked(iso) { if (iso !== isoNow()) return 0; var m = nowMin(); return res(iso).r.stops.filter(function (v) { return v.s <= m; }).length; }

  /* ---------- changes, always with a way back ---------- */
  function touch(iso, d) { d.at = Math.max(Date.now(), ((DB.days[iso] || {}).at || 0) + 1); DB.days[iso] = d; DB.dirty[iso] = d.at; V++; }
  function settle(iso, d, keep) {
    // the best order is worked out once and kept, so the day doesn't move by itself later. Your own order stays yours
    if (!d.picks.length) { d.order = null; d.man = 0; return; }
    if (keep) return;
    d.man = 0; d.order = null; var c = { picks: d.picks, start: d.start, end: d.end, pins: d.pins, drive: d.drive };
    d.order = CT.build(c, ctx(iso)).order;
  }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function change(l, msg) { // l: [[iso, fn(day) -> keepOrder]]
    var old = l.map(function (x) { return [x[0], DB.days[x[0]] ? copy(DB.days[x[0]]) : { picks: [] }]; });
    l.forEach(function (x) { var d = copy(rec(x[0])); d.picks = d.picks || []; var keep = x[1](d); settle(x[0], d, keep); touch(x[0], d); });
    save(); push(); redraw();
    function back() { old.forEach(function (o) { touch(o[0], copy(o[1])); }); save(); push(); redraw(); }
    if (msg) A.toast(msg, back); return back;
  }
  function dayWord(iso) { var t = isoNow(); return iso === t ? "today" : iso === A.toIso(A.addDays(A.today(), 1)) ? "tomorrow" : CT.dName(iso); }
  function dayShort(iso) { return WX3[A.pd(iso).getDay()] + " " + A.pd(iso).getDate(); }
  function late(d) { var x = soon(); if (x > 540) d.start = x; }
  /* a day as people say it: Today, Tomorrow, Sun 27 Dec */
  function dayN(iso) { var w = dayWord(iso); return w === "today" ? "Today" : w === "tomorrow" ? "Tomorrow" : WX3[A.pd(iso).getDay()] + " " + A.fds(iso); }
  function dayP(iso) { var w = dayWord(iso); return w === "today" || w === "tomorrow" ? w : CT.dName(iso) + " " + A.fds(iso); } // in the middle of a sentence
  function dayL(iso) { var w = dayWord(iso); return w === "today" ? "Today" : w === "tomorrow" ? "Tomorrow" : CT.dName(iso) + " " + A.fds(iso); }
  function r15(m) { return Math.min(1290, Math.ceil(m / 15) * 15); }
  function put1(d, id, iso) { // one place more on a day. Today only what is still ahead can move
    if (d.picks.indexOf(id) >= 0) return true;
    var k = locked(iso); if (iso === isoNow() && !k) { if (!d.picks.length) { d.start = 0; late(d); } else if ((d.start || 540) < nowMin()) d.start = r15(nowMin()); }
    if (k || d.man) { d.order = CT.insert(d.order || d.picks, id, d, ctx(iso), k); d.picks.push(id); return true; }
    d.picks.push(id); return false;
  }
  function out1(d, id, iso) { d.picks = d.picks.filter(function (x) { return x !== id; }); if (d.pins) delete d.pins[id]; if (d.order) d.order = d.order.filter(function (x) { return x !== id; }); return !!(d.man || locked(iso)); }
  function add(id, iso, msg) { buzz(); return change([[iso, function (d) { return put1(d, id, iso); }]], msg); }
  function drop(id, iso, msg) { buzz(); return change([[iso, function (d) { return out1(d, id, iso); }]], msg); }
  function moveTo(id, from, to, msg) { buzz(); return change([[from, function (d) { return out1(d, id, from); }], [to, function (d) { return put1(d, id, to); }]], msg); }
  function buzz() { if (navigator.vibrate) try { navigator.vibrate(6); } catch (e) { /* ignore */ } }
  function dayOf(id) { return days().filter(function (iso) { return (rec(iso).picks || []).indexOf(id) >= 0; }); }
  /* the best day for a place, out of all the days that are left. It takes a few thousandths of a second, so plus can answer at once */
  function when(id) {
    var t = isoNow(), l = days().map(function (x) {
      var d = copy(rec(x)), k = locked(x), c = ctx(x); d.picks = (d.picks || []).filter(function (y) { return y !== id; }); if (d.order) d.order = d.order.filter(function (y) { return y !== id; });
      if (x === t && !k) { d.start = Math.max(d.picks.length ? d.start || 540 : 540, d.picks.length ? r15(nowMin()) : soon()); }
      return { date: x, day: d, ctx: c, from: d.picks.length ? k : 0 };
    });
    return CT.when(id, l);
  }

  /* ---------- both phones ---------- */
  var pT = null, pBusy = false, lastPull = 0;
  function push() { clearTimeout(pT); pT = setTimeout(pushNow, 900); }
  function pushNow() {
    var c = A.supaCfg(), l = Object.keys(DB.dirty); if (!c || !l.length || pBusy || navigator.onLine === false) return;
    pBusy = true;
    l.reduce(function (pr, iso) {
      return pr.then(function () {
        var at = DB.dirty[iso], d = iso === "cfg" ? DB.cfg : DB.days[iso]; if (!d) { delete DB.dirty[iso]; return; }
        var o = copy(d); delete o.at;
        return A.supaRpc(c, "trip_days_push", { p_key: c.key, p_day: iso, p_data: o, p_at: at }).then(function (r) { if (DB.dirty[iso] === at) delete DB.dirty[iso]; if (+r > at) lastPull = 0; });
      });
    }, Promise.resolve()).then(function () { pBusy = false; save(); }, function () { pBusy = false; clearTimeout(pT); pT = setTimeout(pushNow, 45000); });
  }
  function pull(c) {
    c = c || A.supaCfg(); if (!c || Date.now() - lastPull < 40000 || navigator.onLine === false) return;
    lastPull = Date.now();
    A.supaRpc(c, "trip_days_pull", { p_key: c.key }).then(function (rows) {
      var ch = false;
      (rows || []).forEach(function (r) {
        if (!r || !r.data || typeof r.data !== "object") return;
        var at = +r.at || 0;
        if (r.day === "cfg") { if (at > (DB.cfg.at || 0)) { DB.cfg = r.data; DB.cfg.at = at; delete DB.dirty.cfg; ch = true; } return; }
        if (!/^\d{4}-\d\d-\d\d$/.test(r.day)) return;
        var me = DB.days[r.day]; if (me && (me.at || 0) >= at) return;
        var d = r.data; d.picks = (Array.isArray(d.picks) ? d.picks : []).filter(function (x) { return P[x]; }); if (d.order) d.order = d.order.filter(function (x) { return P[x]; }); d.at = at;
        DB.days[r.day] = d; delete DB.dirty[r.day]; ch = true;
      });
      if (Object.keys(DB.dirty).length) push();
      if (ch) { V++; save(); redraw(2); }
    }, function () { lastPull = Date.now() - 20000; });
  }
  function weather() {
    if (!active() || WX && Date.now() - WX.at < 2 * 3600e3 || weather.b || Date.now() - (weather.t || 0) < 40000) return;
    weather.b = true; weather.t = Date.now(); // asked even when the phone says it is offline: that flag can be wrong, and a try costs nothing
    var Z = [["city", -33.93, 18.42], ["blouberg", -33.80, 18.46], ["false", -34.12, 18.46], ["point", -34.30, 18.42], ["wine", -33.93, 18.86]];
    fetch("https://api.open-meteo.com/v1/forecast?latitude=" + Z.map(function (z) { return z[1]; }).join(",") + "&longitude=" + Z.map(function (z) { return z[2]; }).join(",") +
      "&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation_probability&daily=sunrise,sunset&timezone=Africa%2FJohannesburg&forecast_days=12", { credentials: "omit" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var o = { at: Date.now(), z: {}, sun: {} };
      (Array.isArray(j) ? j : [j]).forEach(function (q, i) {
        var g = o.z[Z[i][0]] = {}, H = q.hourly;
        H.time.forEach(function (t, n) { var d = t.slice(0, 10), hr = +t.slice(11, 13); (g[d] = g[d] || [])[hr] = [Math.round(H.temperature_2m[n]), Math.round(H.wind_speed_10m[n]), Math.round(H.wind_gusts_10m[n]), H.precipitation_probability[n] || 0]; });
        if (!i) q.daily.time.forEach(function (d, n) { o.sun[d] = [CT.hm(q.daily.sunrise[n].slice(11, 16)), CT.hm(q.daily.sunset[n].slice(11, 16))]; });
      });
      WX = o; V++; A.lsSet("wt-ctwx", o); redraw(true);
    }).catch(function () { /* the check works without a forecast too */ }).then(function () { weather.b = false; });
  }
  function dayWx(iso) {
    var g = WX && WX.z && WX.z.city && WX.z.city[iso]; if (!g) return null;
    function mx(a, b, k) { var m = 0; for (var i = a; i < b; i++) if (g[i]) m = Math.max(m, g[i][k]); return m; }
    return { t: mx(9, 19, 0), m: mx(8, 12, 1), a: mx(12, 19, 1), r: mx(9, 21, 3) };
  }

  /* ---------- pictures ----------
     A few at a time, asked again when the picture server is busy, faded in once they are there. Every place's 500 px picture is
     saved on the phone; a big picture starts with that one and gets sharper when there is signal. A picture that is on screen
     keeps its element when the page is drawn again, so nothing flashes when you add a place. */
  var Q = [], NQ = 0, IO = null, KEPT = {}, LOST = [];
  function pump() { while (NQ < 5 && Q.length) { var im = Q.shift(); if (im._ok) continue; if (!im.isConnected) { watch(im); continue; } NQ++; load(im, 0); } }
  function done(im) { NQ--; pump(); return im; }
  function load(im, n) {
    im.onload = function () {
      im._ok = 1; im.classList.add("on"); im.onload = im.onerror = null; done(im); if (im._then) im._then();
      if (im._hi) { var b = new Image(); b.onload = function () { im.src = b.src; }; b.src = im._hi; }
    };
    im.onerror = function () {
      im.removeAttribute("src");
      if (n < 5 && navigator.onLine !== false && im.isConnected) { setTimeout(function () { load(im, n + 1); }, 500 * (n + 1) + Math.random() * 700); return; }
      LOST.push(im); done(im);
    };
    im.src = im._u;
  }
  function again() { LOST.splice(0).forEach(watch); }
  window.addEventListener("online", function () { setTimeout(again, 1500); });
  setInterval(function () { if (LOST.length && !document.hidden && navigator.onLine !== false) again(); }, 25000);
  function watch(im) {
    if (!IO && window.IntersectionObserver) IO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { IO.unobserve(e.target); Q.push(e.target); } }); pump(); }, { rootMargin: "500px 600px" });
    if (IO) IO.observe(im); else setTimeout(function () { Q.push(im); pump(); }, 0);
  }
  function near(box) { // a row that slides: its pictures are ready before you slide to them
    Array.prototype.forEach.call(box.querySelectorAll(".ct-img"), function (im) { if (im._ok || im.onload || !im._u || Q.indexOf(im) >= 0) return; if (IO) IO.unobserve(im); Q.push(im); }); pump();
  }
  function pic(p, slot, cls) { // slot: where on the page, so the same place can show twice
    var k = slot + ":" + p.id; if (KEPT[k]) return KEPT[k];
    var im = h("img", { class: "ct-img", alt: "", decoding: "async", draggable: "false" }); im._u = CT.pic(p, 500); if (cls === "ct-wide" || slot === "big") im._hi = CT.pic(p, 960);
    watch(im);
    return (KEPT[k] = h("span", { class: "ct-ph" + (cls ? " " + cls : ""), style: "--k:" + CT.types[p.t].c }, ic(CT.types[p.t].ic), im));
  }
  /* all pictures stay on the phone, slowly in the background, so the planner works without signal */
  var SV = A.lsGet("wt-ctpic", null) || { v: 0, ok: {} }, svB = false;
  function savePics() {
    if (svB || !active() || document.hidden || navigator.onLine === false || !navigator.serviceWorker || !navigator.serviceWorker.controller) return;
    var l = D.places.filter(function (p) { return !SV.ok[p.id]; }); if (!l.length) return;
    svB = true; var fails = 0;
    (function next(i) {
      if (i >= l.length || document.hidden || fails > 6) { svB = false; A.lsSet("wt-ctpic", SV); return; }
      A.picFetch(CT.pic(l[i], 500)).then(function (ok) { if (ok) SV.ok[l[i].id] = 1; else fails++; if (i % 12 === 11) A.lsSet("wt-ctpic", SV); setTimeout(function () { next(i + 1); }, ok ? 260 : 4000); });
    })(0);
  }

  /* ---------- small parts ---------- */
  function tint(t) { return "--k:" + CT.types[t].c; }
  function meta(p) { return dur(p.m) + " · " + p.c.split(", ")[0]; }
  function anim(el, from, ms, ease) { if (CALM || !el.animate) return null; return el.animate([from, { opacity: 1, transform: "none" }], { duration: ms, easing: ease || SPRING, fill: "backwards" }); }
  var CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches), SPRING = "cubic-bezier(.3,1.22,.42,1)", EASE = "cubic-bezier(.32,.72,0,1)", SOFT = "cubic-bezier(.3,1.1,.4,1)";
  /* The page is made once and then only changed where something changed: a card that you add keeps its picture, its place and
     its scroll, and only its button, the day at the top and the bar at the bottom move. (2.53 drew the whole page again.) */
  var CARD = {}, ON = { v: -1, m: {} };
  function onDays() { // which place is on which day, from today on
    if (ON.v === V && ON.t === isoNow()) return ON.m; var m = {}, t = isoNow(); daysAll().forEach(function (iso) { (rec(iso).picks || []).forEach(function (id) { var o = m[id] = m[id] || { on: null, was: null }; if (iso >= t) o.on = o.on || iso; else o.was = iso; }); }); ON = { v: V, t: t, m: m }; return m;
  }
  /* something to know before you choose: only on certain days, or closed all the time you are here */
  function flag(p) {
    if (ST.to && !CT.hours(p, ST.to)) return { k: "bad", t: "Closed " + (ST.to === isoNow() ? "today" : "that day") };
    var l = days(), n = l.filter(function (x) { return CT.hours(p, x); }); if (!n.length) return { k: "bad", t: p.on ? "Already over" : "Closed while you are here" };
    return p.on || n.length < 3 && l.length > 4 ? { k: "warn", t: "Only " + CT.list(n.map(function (x) { return x === isoNow() ? "today" : WX3[A.pd(x).getDay()] + " " + A.pd(x).getDate(); })) } : null;
  }
  function card(p, slot) {
    var key = slot + p.id, el = CARD[key]; if (el) return el;
    var add1 = h("button", { type: "button", class: "ct-add", onclick: function (e) { e.stopPropagation(); plus(p.id, el); } }, ic("plus"), ic("check"));
    var m = h("p", { class: "ct-m" });
    el = A.clickable(h("article", { class: "ct-card" + (slot === "big" ? " big" : ""), style: tint(p.t), "data-id": p.id }, h("div", { class: "ct-cp" }, pic(p, slot), add1), h("h3", null, p.n), h("p", { class: "ct-l" }, p.l), m), function () { open(p.id); });
    el._up = function (m1) {
      var o = m1[p.id] || {}, f = o.on ? null : flag(p), k = (o.on || "") + (o.was || "") + (f ? f.t : "");
      if (el._k === k) return; el._k = k;
      add1.classList.toggle("on", !!o.on); add1.setAttribute("aria-pressed", String(!!o.on)); add1.setAttribute("aria-label", o.on ? "Take " + p.n + " off " + dayN(o.on) : "Add " + p.n + " to your days"); add1.hidden = !!f && f.k === "bad";
      el.classList.toggle("shut", !!f && f.k === "bad"); m.replaceChildren();
      A.put(m, o.on ? [h("b", { class: "ok" }, dayN(o.on)), " · " + dur(p.m)] : f ? [h("b", { class: f.k }, f.t), " · " + dur(p.m)] : o.was ? ["You were here on " + WX3[A.pd(o.was).getDay()] + " · " + dur(p.m)] : [meta(p)]);
    };
    return (CARD[key] = el);
  }
  /* plus: the place goes to the day it fits best, and the bar at the bottom says which one and why. Plus again takes it off */
  function plus(id, el) {
    var on = onDays()[id], p = P[id];
    if (on && on.on) { var was = on.on, bk = drop(id, was); say({ k: "off", id: id, t: "Taken off " + dayWord(was), s: p.n, undo: bk }); return; }
    var l = when(id), b = l[0], u;
    if (ST.to && days().indexOf(ST.to) >= 0) { b = l.filter(function (x) { return x.date === ST.to; })[0]; }
    if (b.k === "closed") { say({ k: "no", id: id, t: p.n, s: ST.to ? "Closed " + (ST.to === isoNow() ? "today" : "on " + dayL(ST.to)) : "Closed on all your days here" }); buzz(); return; }
    u = add(id, b.date); if (el) fly(el); tell(id, b, u);
  }
  function tell(id, b, u, moved) { say({ k: "on", id: id, iso: b.date, v: b.v, t: (moved ? "Moved to " : "Added to ") + dayP(b.date), s: timeOf(id, b) + b.why, undo: u, moved: moved }); }
  function timeOf(id, b) { var v = res(b.date).r.stops.filter(function (x) { return x.id === id; })[0]; return v ? T(v.s) + ". " : ""; }
  function arrange(box, els) { // only when the order really changed
    var c = box.children; if (c.length === els.length && els.every(function (e, i) { return c[i] === e; })) return false;
    box.replaceChildren.apply(box, els); return true;
  }
  /* the picture you add flies down to the bar with your day */
  function fly(el) {
    var t = G.tray, im = el.querySelector(".ct-img.on"); if (CALM || !im || !im.animate || !t) return;
    var a = im.getBoundingClientRect(), z = (t.querySelector(".ct-ths") || t.querySelector(".ct-ph") || t).getBoundingClientRect(); if (a.bottom < 0 || !a.width || !z.width) return;
    var g = h("img", { class: "ct-fly", alt: "", src: im.currentSrc || im.src, style: "left:" + a.left + "px;top:" + a.top + "px;width:" + a.width + "px;height:" + a.height + "px" }), s = 38 / a.height;
    document.body.appendChild(g);
    var w = g.animate([{ transform: "none", opacity: .95, borderRadius: "24px" }, { transform: "translate3d(" + (z.left + 19 - a.left - a.width / 2) + "px," + (z.top + 19 - a.top - a.height / 2) + "px,0) scale(" + s.toFixed(3) + ")", opacity: .2, borderRadius: "80px" }], { duration: 460, easing: "cubic-bezier(.4,.1,.2,1)" });
    w.onfinish = w.oncancel = function () { g.remove(); };
  }

  /* ---------- the first page: what do you feel like? Every place by type ---------- */
  var FEEL = [["all", "Everything", null], ["free", "Free", function (p) { return p.lv === 0; }], ["calm", "Out of the wind", function (p) { return p.shelter || p.in; }], ["in", "Indoors", function (p) { return p.in; }],
    ["short", "Under 90 minutes", function (p) { return p.m <= 90; }], ["easy", "Good value", function (p) { return p.lv <= 1; }]];
  var F = null;
  /* a glass bar you can press and slide (2.56, Dec 25 2026, Bob: "make the top bar liquid glass press and slide").
     Tap: the colour glides under the word. Swipe quickly: the row scrolls. Press the coloured part, or hold any other word for a moment:
     the colour turns into a clear drop of glass that follows your finger, the row moves along when you come near an edge, and the word you let go on is chosen.
     The drop lies between the bar's glass and its words. It only moves with transform, and sizes are read once per touch. */
  function slideBar(cls, label, opts, pick) {
    var ln = h("i", { class: "ct-lens", "aria-hidden": "true" }), dg = h("i"), drop = h("i", { class: "ct-drop", "aria-hidden": "true" }, dg), btns = opts.map(function (t) {
      return h("button", { type: "button", class: "ct-ty", "data-v": t[0], style: t[3] ? "--k:" + t[3] : null, onclick: function () { pick(t[0]); } }, t[2] ? ic(t[2]) : null, h("span", null, t[1]));
    });
    var row = h("div", { class: "ct-tys", role: "group", "aria-label": label }, ln, btns), el = h("div", { class: "ct-bar " + cls, "data-noswipe": "" }, drop, row), val = null, at = null, g = null, raf = 0, rolled = 0, eat = 0;
    function press(v) { btns.forEach(function (b) { var y = String(b.getAttribute("data-v") === v); if (b.getAttribute("aria-pressed") !== y) b.setAttribute("aria-pressed", y); }); }
    function btn(v) { return btns.filter(function (b) { return b.getAttribute("data-v") === v; })[0]; }
    function tint(e, b) { e.style.setProperty("--k", b.style.getPropertyValue("--k") || "var(--ink)"); }
    function lensAt(l, w, b) { ln.style.width = w + "px"; ln.style.transform = "translate3d(" + l.toFixed(1) + "px,0,0)"; tint(ln, b); }
    function settle() { // the colour glides under the chosen word, and the row brings that word to the middle
      var b = btn(val); if (!b || !b.offsetWidth || at === val) return; var first = at == null; at = val;
      if (first) ln.style.transition = "none"; lensAt(b.offsetLeft, b.offsetWidth, b); if (first) { void ln.offsetWidth; ln.style.transition = ""; ends(); }
      var to = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2)); if (first || CALM) row.scrollLeft = to; else row.scrollTo({ left: to, behavior: "smooth" }); return to;
    }
    el._up = function (v) { if (g && g.up) return; val = v; press(v); requestAnimationFrame(settle); };

    function over(x) { var l = g.m, i = 0; while (i < l.length - 1 && x > l[i].l + l[i].w) i++; return l[i]; } // the word under a point of the row
    function hot(t) { if (g.t === t) return; if (g.t) { g.t.b.classList.remove("hot"); if (navigator.vibrate) navigator.vibrate(3); } g.t = t; t.b.classList.add("hot"); tint(drop, t.b); dg.style.width = t.w + "px"; }
    function glass(x, st) { var w = g.t.w / 2 + 5; g.c = Math.max(w, Math.min(g.cw - w, x)); drop.style.transform = "translate3d(" + g.c.toFixed(1) + "px,0,0)"; if (g.st !== st) { g.st = st; dg.style.setProperty("--st", st); } }
    function frame(now) {
      raf = 0; if (!g || !g.up) return; var x = g.x - g.left, v = g.x - g.px, dt = Math.min(34, now - (g.at || now)), e = 58, p = x < e ? (x - e) / e : x > g.cw - e ? (x - g.cw + e) / e : 0; g.px = g.x; g.at = now; g.v = g.v * .6 + v * .4;
      p = Math.max(-1, Math.min(1, p)); var s = p ? Math.max(0, Math.min(g.max, g.s + p * Math.abs(p) * dt * .62)) : g.s, go = s !== g.s; if (go) row.scrollLeft = g.s = s;
      hot(over(Math.max(12, Math.min(g.cw - 12, x)) + g.s)); glass(x, A.stretchOf(g.v)); if (go || Math.abs(g.v) > .2) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    function lift() { // the colour becomes clear glass under the finger
      if (!g || g.up) return; g.up = true; var r = el.getBoundingClientRect(); g.left = r.left; g.cw = row.clientWidth; g.s = row.scrollLeft; g.max = row.scrollWidth - g.cw; g.px = g.x; g.v = 0;
      g.m = btns.map(function (b) { return { b: b, l: b.offsetLeft, w: b.offsetWidth }; }); row.scrollTo({ left: g.s, behavior: "auto" });
      el.classList.add("still"); hot(over(g.x - g.left + g.s)); glass(g.t.l + g.t.w / 2 - g.s, "1"); void dg.offsetWidth; el.classList.remove("still"); el.classList.add("up"); buzz();
    }
    function down(x, y, b) {
      if (g || !b || Date.now() - rolled < 140) return; // a touch that only stops the rolling row chooses nothing
      g = { x: x, y: y, x0: x, y0: y }; g.wait = setTimeout(lift, b.getAttribute("data-v") === val ? 70 : 190);
    }
    function move(x, y) { // true: the drop follows, so nothing may scroll
      if (!g) return false; var dx = Math.abs(x - g.x0), dy = Math.abs(y - g.y0); g.x = x; g.y = y;
      if (!g.up) { if (dx > 7 || dy > 7) { clearTimeout(g.wait); g = null; } return false; }
      if (!g.moved) { if (dy > 3 && dy > dx * 1.2) { up(true); return false; } if (dx < 4) return true; g.moved = true; el.classList.add("slide"); }
      wake(); return true;
    }
    function up(no) { // the glass turns back into colour and settles on the word you let go on
      if (!g) return false; var d = g; g = null; clearTimeout(d.wait); if (raf) { cancelAnimationFrame(raf); raf = 0; } if (!d.up) return false;
      var v = no ? val : d.t.b.getAttribute("data-v"), was = val; d.t.b.classList.remove("hot"); val = v; press(v); at = "";
      ln.style.transition = "none"; lensAt(d.c + row.scrollLeft - d.t.w / 2, d.t.w, d.t.b); void ln.offsetWidth; ln.style.transition = ""; el.classList.remove("up", "slide");
      var to = settle(), b = btn(v); dg.style.width = b.offsetWidth + "px"; dg.style.setProperty("--st", "1"); drop.style.transform = "translate3d(" + (b.offsetLeft + b.offsetWidth / 2 - (to || 0)).toFixed(1) + "px,0,0)";
      eat = Date.now(); if (v !== was) requestAnimationFrame(function () { requestAnimationFrame(function () { pick(v); }); }); return true;
    }
    function word(e) { return e.target.closest ? e.target.closest(".ct-ty") : null; }
    function ends() { var x = row.scrollLeft, k = (x < 6 ? "a" : "") + (x > row.scrollWidth - row.clientWidth - 6 ? "z" : ""); if (el._k !== k) { el._k = k; row.style.setProperty("--ma", x < 6 ? "0px" : "12px"); row.style.setProperty("--mz", /z/.test(k) ? "0px" : "26px"); } } // no soft edge where the row ends
    row.addEventListener("scroll", function () { ends(); if (g && g.up) return; rolled = Date.now(); if (g) { clearTimeout(g.wait); g = null; } }, { passive: true });
    el.addEventListener("touchstart", function (e) { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY, word(e)); else up(true); }, { passive: true });
    el.addEventListener("touchmove", function (e) { if (move(e.touches[0].clientX, e.touches[0].clientY)) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); } }, { passive: false });
    el.addEventListener("touchend", function (e) { if (up() && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener("touchcancel", function () { up(true); }, { passive: true });
    el.addEventListener("pointerdown", function (e) { // the same with a mouse
      if (e.pointerType !== "mouse" || e.button) return; down(e.clientX, e.clientY, word(e));
      function mv(q) { move(q.clientX, q.clientY); } function end() { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", end); up(); } document.addEventListener("pointermove", mv); document.addEventListener("pointerup", end);
    });
    el.addEventListener("click", function (e) { if (Date.now() - eat < 350) { e.preventDefault(); e.stopPropagation(); } }, true); el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    return el;
  }
  function typeBar() { return slideBar("ct-types", "Type", [["all", "All", "grid", null]].concat(D.types.map(function (t) { return [t[0], t[1].split(" and ")[0], t[2], t[3]]; })), setType); }
  function feelBar() { return slideBar("ct-feel", "Filter", FEEL.map(function (f) { return [f[0], f[1]]; }), setFeel); }
  function setType(id) {
    if (ST.type === id) { toTop(true); return; }
    var l = ["all"].concat(D.types.map(function (t) { return t[0]; })), dir = l.indexOf(id) > l.indexOf(ST.type) ? 1 : -1;
    ST.type = id; if (id !== "all" && !listOf(id).length) ST.feel = "all"; MSG = null; buzz(); same();
    anim(F.out, { opacity: .2, transform: "translate3d(" + dir * 30 + "px,0,0)" }, 340, EASE);
  }
  function setFeel(v) { if ((ST.feel || "all") === v) return; ST.feel = v; same(); anim(F.out, { opacity: .3, transform: "none" }, 260, "ease"); }
  /* a short list keeps empty room under it, so the two rows can stay at the top. The page rests where its last places are still in view */
  function lowest() { if (!onPage()) return Infinity; var y = window.scrollY, o = F.out.getBoundingClientRect(); return Math.max(pinY() + 3, F.out.firstChild.getBoundingClientRect().bottom + y + document.body.offsetHeight - (o.bottom + y) - window.innerHeight); }
  /* another type or filter shows at the height you are at, with the two rows as they are (2.64, Dec 26 2026, Bob: "i want it to stay at the
     scrolled down level i was at"). Only a tap on the type that is already open goes up to where the places start */
  function same() { A.stay(draw, { end: lowest }); F.sy = window.scrollY; F.go = 0; if (MSG) MSG.y = null; }
  function pinY() { return F.out.getBoundingClientRect().top + window.scrollY - F.panel.offsetHeight - 16 - (G.th || topH()) - 4; } // the top bar as measured once: while a list changes it can be out of place
  function toTop(soft) { var y = Math.max(0, pinY()); if (window.scrollY > y) window.scrollTo({ top: y, behavior: soft && !CALM ? "smooth" : "auto" }); slim(false); }
  function slim(on) { if (F.thin !== on) { F.thin = on; F.panel.classList.toggle("slim", on); } }
  function topH() { var t = A.$("#top"); return t ? Math.max(0, t.getBoundingClientRect().bottom) : 0; }
  /* scrolling down folds the filters away, so only the types stay. A little scroll up brings them back */
  function onScroll() {
    if (!F || !F.panel.isConnected) return; var y = window.scrollY, p = y - pinY(), d = y - (F.sy || 0); F.sy = y;
    var pin = p > -4; if (pin !== F.pin) { F.pin = pin; F.panel.classList.toggle("pin", pin); }
    if (!d) return; // the page stands where another type or page put it: the rows stay as they are until you scroll
    F.go = d > 0 === F.go > 0 ? (F.go || 0) + d : d;
    if (MSG && Math.abs(y - (MSG.y == null ? (MSG.y = y) : MSG.y)) > 260) { MSG = null; tray(); } // you moved on
    if (p < 30) slim(false); else if (F.go > 20) slim(true); else if (F.go < -30) slim(false);
  }
  function listOf(t) {
    var f = FEEL.filter(function (x) { return x[0] === (ST.feel || "all"); })[0][2];
    return D.places.filter(function (p) { return p.t === t && (!f || f(p)); }).map(function (p, i) { var q = flag(p); return [q && q.k === "bad" ? 1 : 0, i, p]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  /* a ready made day, fitted to a date (closed places swapped, cut to the time there is). Worked out once per day and forecast */
  var TC = {};
  function themeDay(t, iso) {
    var c = ctx(iso), k = t[0] + iso, sig = [c.start, c.limit && c.limit.at, c.base && c.base.at, WX && c.wx ? WX.at : 0].join();
    if (TC[k] && TC[k].sig === sig) return TC[k];
    var ids = CT.tidy(t[4], c), r = CT.build({ picks: ids }, c); return (TC[k] = { sig: sig, ids: ids, r: r, R: CT.rate(r) });
  }
  /* the ready made days of the other dates are worked out ahead, one at a time while nothing happens, so changing the day is instant */
  var WARM = 0;
  function warm() {
    if (WARM) return; WARM = 1; var q = [];
    days().slice(0, 10).forEach(function (iso) { (ctx(iso).start >= 900 ? D.eves.concat(D.themes) : D.themes).forEach(function (t) { q.push([t, iso]); }); });
    later(function next() { var x = q.shift(); if (!x || S.view !== "plan" || document.hidden) { WARM = 0; return; } themeDay(x[0], x[1]); later(next); });
  }
  function themeOf(id) { return D.themes.concat(D.eves).filter(function (x) { return x[0] === id; })[0]; }
  function openTheme(id, iso) { S.sheet = { t: "ct", th: id, day: iso }; A.showSheet(); }
  /* which ready made days suit a date: late in the day the short evenings come first, and what doesn't work any more stays out */
  function themesFor(iso) {
    var late1 = ctx(iso).start >= 900;
    return (late1 ? D.eves.concat(D.themes) : D.themes).map(function (t, i) { var x = themeDay(t, iso); return { t: t, x: x, i: i, v: { bad: 0, warn: 1, ok: 2, good: 3 }[x.R.v] }; })
      .filter(function (o) { return !late1 || o.v > 1 && o.x.r.stops.length > (o.t[5] ? 0 : 1); }).sort(function (a, b) { return b.v - a.v || a.i - b.i; });
  }
  /* a big picture with its words on a pane of glass. The glass holds a blurred copy of the same picture, drawn once, so it costs nothing while you scroll */
  var HC = {};
  function heroCard(o, iso, slot) {
    var t = o.t, R = o.x.R, p = P[t[3]], c = HC[slot + t[0]];
    if (!c) {
      c = HC[slot + t[0]] = A.clickable(h("article", { class: "ct-hc", style: tint(p.t) }, pic(p, slot, "ct-wide"), h("div", { class: "ct-gl" }, copyOf(p, slot), h("div", { class: "ct-gt" }, h("h3", null, t[1]), h("p", { class: "ct-l" }), h("p", { class: "ct-m" })))), function () { openTheme(t[0], c._iso); });
    }
    c._iso = iso; var st = o.x.r.stops, w = dayWord(iso), l = !t[5] ? t[2] : st.length === 1 ? st[0].p.l : CT.list(st.map(function (v) { return v.p.n; })), m = R.v === "bad" ? "Not good " + (w === "today" || w === "tomorrow" ? w : "on " + w) : slot === "hero" ? "Good for " + (w === "today" || w === "tomorrow" ? w : dayN(iso)) : R.v === "good" ? "Fits well" : "Fits, with one catch", n = A.plural(o.x.r.stops.length, "stop", "stops") + (slot === "hero" ? "" : ", back " + T(o.x.r.back)), k = l + m + n;
    if (c._k !== k) { c._k = k; c.querySelector(".ct-l").textContent = l; var q = c.querySelector(".ct-m"); q.replaceChildren(); A.put(q, [h("i", { class: "ct-dot " + R.v }), h("b", null, m), h("span", null, n)]); }
    return c;
  }
  /* on the first page a ready made day names the first free day it is good for */
  function freeDays() {
    var l = days().filter(function (x) { return !has(x); }); if (!l.length) l = days();
    return D.themes.map(function (t, i) {
      var b = null; for (var j = 0; j < l.length; j++) { var x = themeDay(t, l[(i + j) % l.length]), v = { bad: 0, warn: 1, ok: 2, good: 3 }[x.R.v], day = l[(i + j) % l.length]; if (day === isoNow() && ctx(day).start >= 720) continue; if (!b || v > b.v) b = { t: t, x: x, v: v, iso: day }; if (v === 3) break; }
      return b;
    }).filter(function (b) { return b && b.v > 1; });
  }
  function copyOf(p, slot) { // the same picture once more, out of focus, as soon as the sharp one is there
    var g = h("img", { class: "ct-blur", alt: "", "aria-hidden": "true", decoding: "async" }), im = KEPT[slot + ":" + p.id].querySelector("img");
    im._then = function () { g.src = im.src; g.classList.add("on"); }; if (im._ok) im._then(); return g;
  }
  function daysRail(l, iso, slot, cls) { return h("div", { class: "ct-pager" + (cls || "") }, l.map(function (o) { return heroCard(o, iso || o.iso, slot); })); }
  function findEl() {
    if (F) return F;
    F = { bar: typeBar(), feel: feelBar(), out: h("div", { class: "ct-out" }), all: h("div", { class: "ct-in" }), one: h("div", { class: "ct-in ct-one" }), S: {}, n: 3, q: [] };
    F.panel = h("div", { class: "ct-panel" }, h("i", { class: "ct-pane-g", "aria-hidden": "true" }), F.bar, F.feel);
    F.rail = h("section", { class: "ct-sec", hidden: true }); F.rl = { el: F.rail };
    D.types.forEach(function (t, i) {
      var x = F.S[t[0]] = { n: h("button", { type: "button", class: "ct-all", onclick: function () { setType(t[0]); } }), rail: h("div", { class: "ct-rail" }) };
      x.el = h("section", { class: "ct-sec", hidden: true }, h("div", { class: "ct-sh" }, h("h2", null, t[1]), x.n), x.rail); F.all.appendChild(x.el); if (i === 2) F.all.appendChild(F.rail);
    });
    if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._near = e.isIntersecting || e.boundingClientRect.top < 0; }); }, { rootMargin: "500px 0px" }); D.types.forEach(function (t) { io.observe(F.S[t[0]].el); }); }
    F.empty = h("p", { class: "ct-none", hidden: true }, "Nothing here with this filter."); F.all.appendChild(F.empty);
    F.all.appendChild(h("p", { class: "gf" }, "Hours checked on " + D.checked + ". Prices are rounded and can change."));
    F.oneH = h("h2"); F.oneN = h("span", { class: "ct-n" }); F.big = h("div", { class: "ct-big" }); F.none = h("p", { class: "ct-none" }, "Nothing here with this filter.");
    A.put(F.one, [h("div", { class: "ct-sh" }, F.oneH, F.oneN), F.big, F.none]);
    return F;
  }
  function fillSec(t, m) { var x = F.S[t[0]], l = listOf(t[0]); hold(x, false); x.el.hidden = !l.length; x.n.textContent = "All " + l.length; arrange(x.rail, l.map(function (p) { var e = card(p, "card"); e._up(m); return e; })); }
  function later(fn) { if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 400 }); else setTimeout(fn, 24); }
  /* the rows you see are drawn at once, the others follow one by one while nothing else happens, so no tap waits for them.
     y: the height you stand at. The rows above it only take their room first (their heights are kept from last time), so nothing moves when they follow */
  var ROOM = !!(window.CSS && CSS.supports && CSS.supports("content-visibility", "hidden"));
  function rowKey() { return [ST.feel || "", ST.to || "", V, isoNow(), window.innerWidth].join("|"); }
  function rows() { return D.types.map(function (t) { return F.S[t[0]]; }).concat(F.rl); }
  function sizes() { // before the rows go off the screen: how high is each?
    if (!F || !F.all.isConnected) return; F.y0 = F.all.getBoundingClientRect().top + window.scrollY; var k = F.key; // what they were drawn for
    rows().forEach(function (x) { if (!x.el.hidden && !x.hold) { x.hh = x.el.getBoundingClientRect().height; x.hk = k; } });
  }
  function hold(x, on) { if (!!x.hold === on) return; x.hold = on; x.el.style.contentVisibility = on ? "hidden" : ""; x.el.style.containIntrinsicHeight = on ? x.hh + "px" : ""; }
  function lay(y) {
    var k = rowKey(), at = F.y0 || 0, m = onDays(), q = [];
    function above(x) { return ROOM && x.hk === k && at + x.hh < y; }
    D.types.forEach(function (t, i) {
      var x = F.S[t[0]]; if (i >= 3 && at > y + window.innerHeight) { x.el.hidden = true; return; } F.n = i + 1; x.el._near = true;
      if (above(x)) { x.el.hidden = false; hold(x, true); q.unshift(t); } else { hold(x, false); fillSec(t, m); }
      if (!x.el.hidden) at += (x.hk === k ? x.hh : 335) + 18;
      if (i === 2) { railRoom(); if (!F.rail.hidden) { if (above(F.rl)) { hold(F.rl, true); q.unshift(null); } else hold(F.rl, false); at += 357; } }
    });
    return q;
  }
  function bites() {
    later(readyRail); if (F.busy) return; F.busy = true;
    later(function more() {
      if (F.q[0] === null) { F.q.shift(); hold(F.rl, false); later(more); return; }
      var t = F.q.shift() || D.types[F.n]; if (!t || ST.type !== "all" && F.out.firstChild !== F.all) { F.busy = false; return; }
      if (t === D.types[F.n]) F.n++; fillSec(t, onDays()); later(more);
    });
  }
  /* whole days, ready made: they come after the first rows, for when you don't want to choose yourself */
  function readyRail() {
    if (!onPage()) return; var off = (ST.feel || "all") !== "all" || !!ST.to, k = off ? "" : V + "|" + isoNow() + (WX ? WX.at : 0); if (F.rk === k) return; F.rk = k;
    if (off) { F.rail.hidden = true; return; }
    var l = freeDays(); F.rail.hidden = F.noRail = !l.length; if (!l.length) return;
    var x = daysRail(l, null, "hero", " low"), old = F.rail.querySelector(".ct-pager"); if (old && arrange(old, Array.prototype.slice.call(x.children)) === false) return; if (old) return;
    F.rail.replaceChildren(); A.put(F.rail, [h("div", { class: "ct-sh" }, h("h2", null, "Or a whole day, ready made")), x]);
  }
  /* their row takes its place at once, and the days come into it: nothing below it moves later */
  function railRoom() {
    F.rail.hidden = (ST.feel || "all") !== "all" || !!ST.to || !!F.noRail;
    if (!F.rail.firstChild) A.put(F.rail, [h("div", { class: "ct-sh" }, h("h2", null, "Or a whole day, ready made")), daysRail([], null, "hero", " low")]);
  }
  /* all the rows down to the height you stand at, so the page is long enough for it. The ones further down still follow one by one */
  function reach(y) {
    if (!F || ST.type !== "all" || F.out.firstChild !== F.all || !F.all.isConnected) return; var m = onDays(), l = D.types.length;
    for (var miss; F.n < l && (miss = y + window.innerHeight + 60 - window.scrollY - F.all.getBoundingClientRect().bottom) > 0;) for (var k = Math.ceil(miss / 340); k > 0 && F.n < l; k--) fillSec(D.types[F.n++], m);
  }
  function explore() {
    findEl(); var m = onDays();
    F.bar._up(ST.type); F.feel._up(ST.feel || "all");
    if (ST.type === "all") {
      if (F.out.firstChild !== F.all) { F.q = lay(window.scrollY); F.out.replaceChildren(F.all); }
      else {
        F.q = []; var k1 = rowKey(); D.types.forEach(function (t, i) { var x = F.S[t[0]]; if (i < F.n) { if (x.hold ? x.hk !== k1 : x.el._near !== false) fillSec(t, m); else F.q.push(t); } }); if (F.rl.hold) F.q.unshift(null); railRoom();
        if (F.all.isConnected) for (var j = 0; j < F.q.length; j++) { var t1 = F.q[j]; if (!t1 || F.S[t1[0]].hold) continue; if (F.S[t1[0]].el.getBoundingClientRect().top > window.innerHeight + 60) break; fillSec(t1, m); F.q.splice(j--, 1); } // a filter can bring rows up from far below
      }
      F.key = rowKey(); if (F.all.isConnected) reach(window.scrollY); bites();
      F.empty.hidden = D.types.some(function (t) { return listOf(t[0]).length; });
    } else {
      if (F.out.firstChild !== F.one) { sizes(); F.out.replaceChildren(F.one); }
      var k = listOf(ST.type), ty = CT.types[ST.type]; F.oneH.textContent = ty.n; F.oneN.textContent = String(k.length); F.none.hidden = !!k.length;
      arrange(F.big, k.map(function (p) { var e = card(p, "big"); e._up(m); return e; }));
    }
  }
  /* the bar at the bottom. Usually it is the way to your days. After plus it says for a few seconds where the place went and why, and one tap changes that */
  var MSG = null, mT = null;
  function say(o) { clearTimeout(mT); MSG = o; if (!onPage()) return; tray(); mT = setTimeout(function () { if (MSG === o) { MSG = null; tray(); } }, o.k === "on" ? 9000 : 5000); }
  function onPage() { return !!(G.el && G.el.isConnected); }
  function counts() { var n = 0, d = 0, ids = []; days().forEach(function (x) { var k = has(x); if (k) { n += k; d++; ids = ids.concat(rec(x).picks); } }); return { n: n, d: d, ids: ids }; }
  function sayBtn(t, i, fn) { return h("button", { type: "button", class: "ct-sb1", onclick: function (e) { e.stopPropagation(); fn(); } }, ic(i), t); }
  function tray() {
    var t = G.tray; if (!t) return; var c = counts(), m = MSG, k = m ? "m" + m.k + m.id + m.t + m.s : ST.to ? "to" + ST.to + has(ST.to) : c.n ? "c" + c.n + "/" + c.d + c.ids.slice(-3).join() : "hint"; if (t._k === k) return;
    var kids, cls, fn, was = t._k, h0 = t.offsetHeight; t._k = k;
    if (m && m.k === "on") {
      cls = "say"; fn = function () { dayOpen(m.iso); };
      kids = [h("div", { class: "ct-sr" }, pic(P[m.id], "say", "tr"), h("div", { class: "ct-tt" }, h("b", null, m.v === "good" ? null : h("i", { class: "ct-dot " + (m.v === "no" ? "bad" : "warn") }), m.t), h("small", null, m.s)), ic("right")),
        h("div", { class: "ct-sq" }, sayBtn("Undo", "undo", function () { MSG = null; m.undo(); tray(); }), sayBtn("Other day", "calendar", function () { S.sheet = { t: "ct", id: m.id, mv: m.iso, day: m.iso }; A.showSheet(); }))];
    } else if (m) { cls = "row"; kids = [pic(P[m.id], "say", "tr"), h("div", { class: "ct-tt" }, h("b", null, m.t), h("small", null, m.s)), m.undo ? sayBtn("Undo", "undo", function () { MSG = null; m.undo(); tray(); }) : null]; }
    else if (ST.to) { cls = "row"; fn = function () { dayOpen(ST.to, true); }; kids = [h("span", { class: "ct-ti" }, ic("calendar")), h("div", { class: "ct-tt" }, h("b", null, "Adding to " + dayP(ST.to)), h("small", null, has(ST.to) ? A.plural(has(ST.to), "place", "places") + ", tap to see the day" : "Tap plus on a place")), ic("right")]; }
    else if (c.n) { cls = "row"; fn = function () { A.go("days"); }; kids = [h("span", { class: "ct-ths" }, c.ids.slice(-3).map(function (id) { return pic(P[id], "tray", "tr"); })), h("div", { class: "ct-tt" }, h("b", null, "My days"), h("small", null, A.plural(c.n, "place", "places") + " on " + A.plural(c.d, "day", "days"))), ic("right")]; }
    else { cls = "row hint"; kids = [h("span", { class: "ct-ti" }, ic("plus")), h("div", { class: "ct-tt" }, h("b", null, "Tap plus on a place"), h("small", null, "It goes on the day it fits best"))]; }
    var box = h("div", { class: "ct-tb " + cls }, kids); t._fn = fn || null; t.classList.toggle("tap", !!fn); t.setAttribute("aria-label", fn ? "" : "Message"); if (!fn) t.removeAttribute("role"); else t.setAttribute("role", "button"); t.replaceChildren(box);
    if (!was || CALM || !t.animate || !t.isConnected) return; var h1 = t.offsetHeight;
    if (Math.abs(h1 - h0) > 2) t.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 460, easing: SOFT });
    anim(box, { opacity: 0, transform: "translate3d(0,8px,0)" }, 300, EASE);
  }

  /* ---------- one place ---------- */
  function open(id, iso) { S.sheet = { t: "ct", id: id, day: iso || null }; A.showSheet(); }
  function fact(icn, a, b) { return b ? h("div", { class: "ct-f" }, ic(icn), h("span", null, h("small", null, a), h("b", null, b))) : null; }
  function mapsUrl(p) { return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent((p.gn || p.n) + ", Cape Town") + (p.g ? "&destination_place_id=" + encodeURIComponent(p.g) : "") + "&travelmode=driving"; }
  function hoursLine(p, iso) { var t = CT.hoursText(p, iso); return !t ? "Closed" : /^06:00 to 2\d:\d\d$/.test(t) && !p.x ? "Open all day" : t; }
  function placeSheet() {
    var q = S.sheet, p = P[q.id], iso = q.day; if (!p) return []; if (!iso) iso = (onDays()[p.id] || {}).on || ST.to || when(p.id)[0].date;
    var ty = CT.types[p.t], b = p.b.split("-");
    var shots = h("div", { class: "ct-hero" }, pic(p, "wide", "ct-wide"));
    var cap = h("p", { class: "ct-cred" }, p.p[4] === "x" ? "Example picture, not from here. " : p.p[4] === "n" ? "Picture from close by. " : "", CT.credit(p));
    var out = [shots, cap, h("div", { class: "ct-hd", style: tint(p.t) }, h("p", { class: "k" }, ic(ty.ic), ty.n + " · " + D.areas[p.a]), h("h2", null, p.n), h("p", { class: "ln" }, p.l + "."))];
    SH = { id: p.id, day: q.day, box: h("section", { class: "ct-blk ct-when" }), all: false }; sheetUp(); out.push(SH.box);
    out.push(h("p", { class: "ct-d1" }, p.d));
    out.push(h("div", { class: "ct-fs" }, fact("clock", "Time there", dur(p.m)), fact("tag", "Cost", p.c), fact("star", "Best time to start", b[0] === b[1] ? b[0] : b[0] + " to " + b[1]), fact("calendar", "Open " + (iso === isoNow() ? "today" : CT.dName(iso)), hoursLine(p, iso)), p.gn && p.g && p.gn.indexOf(p.n) < 0 ? fact("pin", "In Uber, search for", p.gn) : null));
    out.push(h("div", { class: "ct-tip" }, h("h3", null, "Good to know"), h("p", null, p.tip), p.bk ? h("p", null, h("b", null, p.bk + ".")) : null, typeof p.crime === "string" ? h("p", null, p.crime) : null));
    if (p.st) out.push(h("section", { class: "ct-blk" }, h("h3", null, "Streets to look at"), h("ul", { class: "ct-st" }, p.st.map(function (s) {
      return h("li", null, h("a", { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s[0] + ", " + D.areas[p.a] + ", Cape Town"), target: "_blank", rel: "noopener" }, h("b", null, s[0]), h("span", null, s[1]), ic("pin")));
    }))));
    if (p.bg) out.push(h("p", { class: "ct-bg" }, h("b", null, "Background: "), p.bg));
    out.push(h("a", { class: "gu-btn gu-dir", href: mapsUrl(p), target: "_blank", rel: "noopener" }, ic("route"), "Directions in Google Maps"));
    if (p.u) out.push(h("a", { class: "gu-btn alt", href: p.u, target: "_blank", rel: "noopener" }, ic("out"), p.bk ? "Website and booking" : "Website"));
    var nb = D.places.filter(function (x) { return x.id !== p.id && CT.hours(x, iso); }).map(function (x) { return [CT.leg(p, x, 720), x]; }).filter(function (x) { return x[0].min <= 15; }).sort(function (a, b) { return (a[1].t === p.t) - (b[1].t === p.t) || a[0].min - b[0].min || (a[1].id < b[1].id ? -1 : 1); }).slice(0, 8);
    if (nb.length) out.push(h("section", { class: "ct-blk" }, h("h3", null, "Close by"), h("div", { class: "ct-rail sm" }, nb.map(function (x) {
      return A.clickable(h("article", { class: "ct-card sm", style: tint(x[1].t) }, h("div", { class: "ct-cp" }, pic(x[1], "near")), h("h3", null, x[1].n), h("p", { class: "ct-m" }, h("span", null, x[0].min < 1 ? "Right here" : x[0].min + " min " + (x[0].mode === "walk" ? "on foot" : "by car")))), function () { S.sheet = { t: "ct", id: x[1].id, day: q.day || (onDays()[p.id] || {}).on || null }; A.drawSheet(); A.$("#sheet").scrollTop = 0; });
    }))));
    if (p.p[4]) moreShots(p, shots, cap);
    return page(out);
  }
  function page(l) { A.guCss(); return [A.put(h("div", { class: "ct-pg" }), l.filter(Boolean))]; }
  /* in the open place: the day it fits best, or the day it is on. "Other day" shows them all, each with its time and the reason */
  var SH = null;
  function sheetUp() {
    if (!SH) return; var q = SH, p = P[q.id], on = (onDays()[p.id] || {}).on, l = !on || q.all ? when(p.id) : [], want = ST.to || q.day, b = l.filter(function (x) { return x.date === want && (ST.to || x.v !== "no"); })[0] || l[0], // opened from a day, it offers that day
       shut = !on && b && b.k === "closed", kids = [], box = q.box;
    function other() { return h("button", { type: "button", class: "ct-wb", "aria-expanded": String(q.all), onclick: function () { q.all = !q.all; sheetUp(); if (q.all) anim(box.querySelector(".ct-dl"), { opacity: 0, transform: "translate3d(0,-8px,0)" }, 300, EASE); } }, ic("calendar"), "Other day"); }
    if (on) {
      var x = res(on), v = x.r.stops.filter(function (y) { return y.id === p.id; })[0], w = x.R.issues.filter(function (y) { return y.lv !== "info" && y.ids.indexOf(p.id) >= 0; })[0];
      kids = [h("div", { class: "ct-w1" }, h("i", { class: "ct-wc" }, ic("check")), h("div", null, h("b", null, dayL(on)), h("small", null, v ? T(v.s) + " to " + T(v.e) + (w ? ". " + (SHORT[w.k] || w.t) : "") : "It doesn't fit on this day"))),
        h("div", { class: "ct-w2" }, other(), h("button", { type: "button", class: "ct-wb", onclick: function () { drop(p.id, on); } }, ic("x"), "Take it off"))];
    } else if (shut && !ST.to) kids = [h("p", { class: "ct-w0" }, ic("alert"), "Closed on all your days here")];
    else kids = [h("button", { type: "button", class: "gu-btn", disabled: shut || null, onclick: function () { add(p.id, b.date); } }, ic("plus"), shut ? "Closed " + (ST.to === isoNow() ? "today" : "on " + dayL(ST.to)) : "Add to " + dayP(b.date)),
      shut ? null : h("p", { class: "ct-ww" }, b.t + ". " + b.why + "."), h("div", { class: "ct-w2" }, other())];
    if (q.all) kids.push(dayRows(l, on, function (o) { q.all = false; if (on) moveTo(p.id, on, o.date); else add(p.id, o.date); }));
    box.replaceChildren(); A.put(box, kids.filter(Boolean));
  }
  /* all days, in order, each with its time and the reason. The best one says so */
  function dayRows(l, cur, fn) {
    var best = l[0] && l[0].v !== "no" ? l[0].date : null;
    return h("div", { class: "ct-dl", role: "group", "aria-label": "Days" }, l.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (o) {
      var on = o.date === cur; return h("button", { type: "button", class: "ct-dr" + (on ? " on" : "") + (o.k === "closed" ? " shut" : ""), disabled: o.k === "closed" && !on || null, "aria-pressed": String(on), onclick: function () { if (!on) fn(o); } },
        h("i", { class: "ct-dot " + { good: "good", ok: "warn", no: "bad" }[o.v] }), h("span", null, h("b", null, dayL(o.date), o.date === best ? h("em", null, "Best") : null), h("small", null, on ? "It is on this day now" : rowWhy(o))), on ? ic("check") : h("time", null, o.v === "no" ? "" : o.t));
    }));
  }
  function rowWhy(o) { // what sets this day apart: a problem, what is close by, or that it is still free
    if (o.v !== "good" || o.n == null) return o.why; if (o.near) return o.near; var w = weatherWord(o.date);
    var l = (rec(o.date).picks || []).filter(function (x) { return x !== S.sheet.id; }); return o.n ? "Fits with " + (l.length === 1 ? P[l[0]].n : "your " + l.length + " places there") : "Free day" + (w ? ", " + w : "");
  }
  /* "Other day" on the message after plus */
  function moveSheet() {
    var id = S.sheet.id, p = P[id], from = S.sheet.mv; SH = null;
    return page([h("div", { class: "ct-mh", style: tint(p.t) }, pic(p, "mv", "th"), h("div", null, h("h2", null, "When do you want to go?"), h("p", null, p.n))),
      dayRows(when(id), from, function (o) { A.closeSheet(); var u = moveTo(id, from, o.date); tell(id, o, u, true); }),
      h("button", { type: "button", class: "ct-clear", onclick: function () { A.closeSheet(); var u = drop(id, from); say({ k: "off", id: id, t: "Taken off " + dayWord(from), s: p.n, undo: u }); } }, "Take it off")]);
  }
  /* restaurants and shops without a free picture of their own: Google's pictures of the place when there is signal, with the name of who took them */
  function moreShots(p, box, cap) {
    if (!p.g || navigator.onLine === false || !A.placeShots) return;
    A.placeShots(p.g).then(function (l) {
      if (!l || !l.length || !box.isConnected) return;
      box.classList.add("many");
      l.forEach(function (x) { var im = h("img", { class: "ct-img on", alt: "", decoding: "async", src: x.src }), s = h("span", { class: "ct-ph ct-wide" }, im); im.onerror = function () { s.remove(); }; box.insertBefore(s, box.lastChild); });
      box.scrollLeft = 0;
      cap.textContent = "Pictures of the place from Google Maps by " + l.map(function (x) { return x.by; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(", ") + ". " + (p.p[4] === "x" ? "Last one: example picture. " : "Last one: close by. ") + CT.credit(p);
    }, function () { /* the free picture is enough */ });
  }

  /* ---------- a ready made day, before you take it ---------- */
  function themeSheet() {
    var iso = S.sheet.day, t = themeOf(S.sheet.th); if (!t) return []; SH = null;
    var x = themeDay(t, iso), ids = x.ids, r = x.r, R = x.R, n = has(iso);
    return page([h("div", { class: "ct-hero" }, pic(P[t[3]], "wide", "ct-wide")), h("div", { class: "ct-hd", style: tint(P[t[3]].t) }, h("p", { class: "k" }, "Ready made " + (t[5] ? "evening" : "day") + " for " + dayP(iso)), h("h2", null, t[1]), h("p", { class: "ln" }, t[2] + ".")),
      verdict(r, R, true),
      h("ol", { class: "ct-mini" }, r.stops.map(function (v) { return A.clickable(h("li", { style: tint(v.p.t) }, h("time", null, T(v.s)), pic(v.p, "mini", "th"), h("span", null, h("b", null, v.p.n), h("small", null, v.p.l)), ic("right", "gochev")), function () { S.sheet = { t: "ct", id: v.id, day: iso }; A.drawSheet(); A.$("#sheet").scrollTop = 0; }); })),
      h("button", { type: "button", class: "gu-btn", onclick: function () { A.closeSheet(); change([[iso, function (d) { d.picks = ids.slice(); d.pins = {}; if (iso === isoNow() && !d.start) late(d); return false; }]], "Done: " + t[1]); if (S.view === "day" && G.iso === iso) window.scrollTo(0, 0); else dayOpen(iso); } }, ic("check"), (n ? "Replace my " : "Use it for ") + (n ? CT.dName(iso) : dayP(iso))),
      S.sheet.all ? dayRows(days().map(function (y, i) { var z = themeDay(t, y), g = { good: "good", ok: "ok", warn: "ok", bad: "no" }[z.R.v], hot = z.R.issues.filter(function (e) { return e.lv !== "info"; })[0]; return { date: y, v: g, t: T(z.r.back), why: (has(y) ? "You have " + A.plural(has(y), "place", "places") + " there. " : "") + (hot ? hot.t : g === "good" ? "Works well" : "Fits"), c: { good: 0, ok: 200, no: 900 }[g] + (has(y) ? 150 : 0) + i }; }).sort(function (a, b) { return a.c - b.c; }), iso, function (o) { S.sheet = { t: "ct", th: t[0], day: o.date }; A.drawSheet(); A.$("#sheet").scrollTop = 0; })
        : h("div", { class: "ct-w2" }, h("button", { type: "button", class: "ct-wb", onclick: function () { S.sheet.all = 1; A.drawSheet(); } }, ic("calendar"), "Other day")),
      h("p", { class: "gf" }, n ? "Your " + A.plural(n, "place", "places") + " on that day would go. You can undo it." : "You can change every place afterwards.")]);
  }

  /* ---------- My day ---------- */
  function verdict(r, R, small) {
    var dr = CT.drives(r);
    return h("section", { class: "ct-ver " + R.v + (small ? " sm" : "") }, h("p", { class: "ct-vt" }, h("i", { class: "ct-dot " + R.v }), h("b", null, R.t)), ribbon(r),
      r.stops.length ? h("div", { class: "ct-vs" }, h("span", null, h("small", null, "Leave"), h("b", null, T(r.leave))), h("span", null, h("small", null, "In cars"), h("b", null, dur(dr))), h("span", null, h("small", null, "Back"), h("b", null, T(r.back)))) : null,
      small ? null : h("button", { type: "button", class: "ct-more", hidden: true, onclick: function () { var e = document.querySelector(".ct-ideas"); if (e) window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" }); } }, ic("spark"), h("span"), ic("down")));
  }
  /* the whole day in one look: every place as wide as the time you spend there, in the colour of its type, with the drives as gaps */
  function ribbon(r) {
    if (!r.stops.length) return null;
    var lo = Math.floor(r.leave / 60) * 60, hi = Math.max(lo + 240, Math.ceil(r.back / 60) * 60), W = hi - lo, sun = sunOf(r.date || G.iso)[1], step = W > 600 ? 180 : W > 360 ? 120 : 60, t = [];
    function x(m) { return ((m - lo) / W * 100).toFixed(2) + "%"; }
    for (var m = Math.ceil(lo / step) * step; m <= hi; m += step) if (m - lo > W * .02 && hi - m > W * .02) t.push(m);
    return h("div", { class: "ct-rib", "aria-hidden": "true" }, h("div", { class: "ct-rt" }, h("i", { class: "way", style: "left:" + x(r.leave) + ";right:" + (100 - parseFloat(x(r.back))).toFixed(2) + "%" }), r.stops.map(function (v) { var w = (v.e - v.s) / W; return h("span", { style: tint(v.p.t) + ";left:" + x(v.s) + ";width:" + (w * 100).toFixed(2) + "%" }, w > .06 ? ic(CT.types[v.p.t].ic) : null); }), sun > lo && sun < hi ? h("i", { class: "sun", style: "left:" + x(sun) }) : null),
      h("div", { class: "ct-rl" }, t.map(function (m) { return h("small", { style: "left:" + x(m) }, T(m)); })));
  }
  function wxLine(iso) {
    var w = dayWx(iso), s = sunOf(iso);
    return h("p", { class: "ct-wx" }, ic(w && w.a > 35 ? "wind" : "sun"), w ? w.t + "°, wind " + (Math.abs(w.a - w.m) < 6 ? "about " + w.a + " km/h" : w.m + " km/h in the morning and " + w.a + " after noon") + (w.r >= 40 ? ", rain " + w.r + "%" : "") + ", sunset " + T(s[1]) : "Sunset around " + T(s[1]) + ". The forecast loads with signal.");
  }
  /* a warning in two or three words, on the place it is about */
  var SHORT = { late: "Gets there too late", latepin: "Late for your fixed time", noslot: "Misses the last start", wind: "Too windy then", heat: "Hot at that time", rain: "Rain likely", dark: "Gets dark", far: "Far from the rest", two: "Two of the same meal", same: "Much like another stop", sunset: "Misses the sunset", nosunset: "Misses the sunset", mktb: "Right after breakfast", noride: "No Uber back", wine: "After wine", short: "Not much time", crime: "Not safe at that hour", end: "Back too late", limit: "Back too late" };
  function legRow(l, home) {
    if (!home && l.min < 1) return h("p", { class: "ct-leg" }, ic("walk"), "Right next to it");
    return h("p", { class: "ct-leg" }, ic(l.mode === "walk" ? "walk" : "car"), dur(l.min) + " " + (l.mode === "walk" ? "on foot" : "by Uber") + (home ? " back" : "") + (l.chap ? ", over Chapman's Peak" : ""));
  }
  function stopRow(v, i, iso, R) {
    var p = v.p, bad = R.issues.filter(function (x) { return x.ids.indexOf(p.id) >= 0 && x.lv !== "info"; })[0], pin = rec(iso).pins && rec(iso).pins[p.id] != null;
    var grip = h("button", { type: "button", class: "ct-grip", "aria-label": "Move " + p.n + ", hold and drag" }, ic("grip"));
    var body = h("div", { class: "ct-sb" }, A.clickable(h("div", { class: "ct-sm" }, pic(p, "stop", "th"), h("div", null, h("p", { class: "ct-t" }, T(v.s) + " to " + T(v.e), pin ? h("span", { class: "ct-pin" }, "fixed") : null), h("h3", null, p.n), h("p", { class: "ct-l" }, bad ? h("b", { class: bad.lv }, SHORT[bad.k] || bad.t) : p.l))), function () { open(p.id, iso); }), grip);
    return h("li", { class: "ct-s", "data-id": p.id, style: tint(p.t) }, v.wait >= 30 ? h("p", { class: "ct-free" }, dur(v.wait) + " free") : null, i ? legRow(v.leg) : h("p", { class: "ct-leg" }, ic("home"), "Leave at " + T(v.leave) + ", " + dur(v.leg.min) + " " + (v.leg.mode === "walk" ? "on foot" : "by Uber")),
      h("div", { class: "ct-sw" }, h("span", { class: "ct-del", "aria-hidden": "true" }, "Remove"), body));
  }
  var LV = { bad: "alert", warn: "alert", info: "info" };
  function issueRow(x, iso) {
    var gone = x.k === "closed" && x.ids.length === 1 ? x.ids[0] : null;
    return h("li", { class: "ct-is " + x.lv }, ic(LV[x.lv]), h("div", null, h("b", null, x.t), h("p", null, x.d)), gone ? h("button", { type: "button", class: "ct-rm", onclick: function () { drop(gone, iso, "Removed: " + P[gone].n); } }, "Remove") : null);
  }
  function stepper(label, val, minus, plus) {
    return h("div", { class: "ct-stp" }, h("span", null, label), h("div", null, h("button", { type: "button", "aria-label": label + " earlier", onclick: minus }, ic("minus")), h("b", null, val), h("button", { type: "button", "aria-label": label + " later", onclick: plus }, ic("plus"))));
  }
  function toggle(label, sub, on, fn) { return h("button", { type: "button", class: "ct-tg", role: "switch", "aria-checked": String(!!on), onclick: fn }, h("span", null, h("b", null, label), sub ? h("small", null, sub) : null), h("i", { class: on ? "on" : "" })); }
  function setCfg(fn) { var c = copy(DB.cfg); fn(c); c.at = Math.max(Date.now(), (DB.cfg.at || 0) + 1); DB.cfg = c; DB.dirty.cfg = c.at; V++; save(); push(); }
  function settings(iso) {
    var d = rec(iso), c = ctx(iso), st = d.start || c.start, end = d.end || 1380, lim = c.limit;
    function shift(k, by, cur, lo, hi) { return function () { var v = Math.max(lo, Math.min(hi, cur + by)); if (v === cur) return; change([[iso, function (x) { x[k] = v; return !!x.man || locked(iso) > 0; }]]); }; }
    function lshift(by) { return function () { var v = Math.max(600, Math.min(1410, lim.at + by)); setCfg(function (x) { x.busy = x.busy || {}; x.busy[iso] = [v, lim.why]; }); change([[iso, function (x) { return !!x.man; }]]); }; }
    return h("section", { class: "ct-set" },
      stepper("First stop at", T(st), shift("start", -30, st, 360, 1290), shift("start", 30, st, 360, 1290)),
      lim && lim.busy ? stepper("Back before " + lim.why, T(lim.at), lshift(-30), lshift(30)) : lim ? h("div", { class: "ct-stp" }, h("span", null, "Back for " + lim.why), h("b", null, T(lim.at))) : stepper("Home by", T(end), shift("end", -30, end, 900, 1439), shift("end", 30, end, 900, 1439)),
      toggle("A friend drives", "Then far places without Uber are fine", d.drive, function () { change([[iso, function (x) { x.drive = x.drive ? 0 : 1; return !!x.man || locked(iso) > 0; }]]); }));
  }
  function mapBox(iso) { // drawing a map is heavy, so it starts when you come near it
    var b = h("div", { class: "ct-mapb" }), fill = function () { var c = b.isConnected && A.mapCard(iso); if (c) b.replaceChildren(c); };
    if (!window.IntersectionObserver) { setTimeout(fill, 900); return b; }
    setTimeout(function () { var o = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); later(fill); } }, { rootMargin: "260px 0px" }); o.observe(b); }, 450); return b;
  }
  function myDay(iso) {
    var out = [], d = rec(iso), n = has(iso), lim = limitOf(iso);
    if (!n) {
      var l = themesFor(iso);
      out.push(h("section", { class: "ct-empty" }, h("h2", null, "Nothing planned yet"), h("p", null, "Pick places one by one, or start with a ready made day and change what you like." + (lim ? " Be back by " + T(lim.at) + " for " + lim.why + "." : "")),
        h("button", { type: "button", class: "ct-go", onclick: function () { addTo(iso); } }, ic("plus"), "Choose places")));
      if (l.length) out.push(h("section", { class: "ct-sec" }, h("div", { class: "ct-sh" }, h("h2", null, "Ready made days")), daysRail(l, iso, "hday")));
      out.push(settings(iso));
      return out;
    }
    var x = res(iso), r = x.r, R = x.R;
    out.push(verdict(r, R));
    var hot = R.issues.filter(function (q) { return q.lv !== "info"; }), info = R.issues.filter(function (q) { return q.lv === "info"; });
    if (hot.length) out.push(h("section", { class: "ct-chk" }, h("h2", null, "Does it make sense?"), h("ul", null, hot.slice(0, hot.length > 4 ? 3 : 4).map(function (q) { return issueRow(q, iso); })),
      hot.length > 4 ? h("div", { class: "ct-rest" }, A.czFold("And " + (hot.length - 3) + " more", "ct-hot", h("ul", { class: "ct-inf" }, hot.slice(3).map(function (q) { return issueRow(q, iso); })))) : null));
    var ol = h("ol", { class: "ct-tl", "data-noswipe": "" }, r.stops.map(function (v, i) { return stopRow(v, i, iso, R); }));
    if (r.stops.length) {
      out.push(h("section", { class: "ct-plan" }, h("div", { class: "ct-sh" }, h("h2", null, "Your day"), d.man ? h("button", { type: "button", class: "ct-all", onclick: function () { change([[iso, function () { return false; }]], "Done: Best order"); } }, "Best order") : null), ol, r.home ? legRow(r.home, true) : null,
        h("button", { type: "button", class: "ct-more2", onclick: function () { addTo(iso); } }, ic("plus"), "Add a place"), h("p", { class: "gf" }, "Hold the two lines to move a place. Swipe it left to remove it."))); drag(ol, iso);
    }
    var box = h("section", { class: "ct-ideas", "data-anchor": "ct-ideas" }); out.push(box); fillIdeas(box, iso, hot.length);
    if (r.stops.length && A.mapCard) out.push(mapBox(iso));
    out.push(h("section", { class: "ct-wxc" }, wxLine(iso)));
    if (info.length) out.push(A.czFold("Good to know (" + info.length + ")", "ct-info", h("ul", { class: "ct-inf" }, info.map(function (q) { return issueRow(q, iso); }))));
    out.push(settings(iso));
    out.push(h("button", { type: "button", class: "ct-clear", onclick: function () { change([[iso, function (q) { q.picks = []; q.pins = {}; q.start = 0; q.end = 0; return false; }]], "Removed: Everything on " + CT.dName(iso)); } }, "Clear this day"));
    return out;
  }
  /* My day is written again when it changes, but every place glides from where it was to where it goes */
  function dayUp(iso, fresh) {
    var el = G.day || (G.day = h("div", { class: "ct-dayin" })), was = G.from || {}, open1 = {}; G.from = null;
    if (!fresh && el.isConnected) {
      Array.prototype.forEach.call(el.querySelectorAll(".ct-s"), function (x) { var id = x.getAttribute("data-id"); if (was[id] == null) was[id] = x.getBoundingClientRect().top; });
      Array.prototype.forEach.call(el.querySelectorAll("details[open]"), function (x) { open1[x.getAttribute("data-anchor")] = 1; });
    }
    var kids = A.put(document.createDocumentFragment(), myDay(iso)); el.replaceChildren(kids);
    Array.prototype.forEach.call(el.querySelectorAll("details"), function (x) { if (open1[x.getAttribute("data-anchor")]) x.open = true; });
    if (O.pane.firstChild !== el) O.pane.replaceChildren(el);
    if (fresh || CALM) return;
    var l = Array.prototype.map.call(el.querySelectorAll(".ct-s"), function (x) { return [x, x.getAttribute("data-id"), x.getBoundingClientRect().top]; });
    l.forEach(function (q) { if (was[q[1]] == null) anim(q[0], { opacity: 0, transform: "scale(.94)" }, 420); else if (Math.abs(was[q[1]] - q[2]) > 1) anim(q[0], { opacity: 1, transform: "translate3d(0," + (was[q[1]] - q[2]).toFixed(1) + "px,0)" }, 460, EASE); });
  }
  /* looking for better ideas tries hundreds of days. A helper outside the page does it, so the screen never waits; without the helper it runs here */
  var HW = null, HN = 0, HQ = {};
  function think(d, x, o) {
    if (HW === null) try {
      var u = Array.prototype.map.call(document.scripts, function (k) { return k.src; }).filter(function (k) { return /\/ct(-data)?\.js(\?|$)/.test(k); }); if (u.length !== 2) throw 0;
      HW = new Worker(URL.createObjectURL(new Blob(["self.window=self;importScripts(" + JSON.stringify(u).slice(1, -1) + ");onmessage=function(e){var m=e.data,r={id:m.id};try{r.l=CT.ideas(m.d,m.x,m.o)}catch(q){r.e=1}postMessage(r)}"], { type: "text/javascript" })));
      HW.onmessage = function (e) { var q = HQ[e.data.id]; delete HQ[e.data.id]; if (q) { clearTimeout(q.t); if (e.data.e) q.no(); else q.ok(e.data.l); } };
      HW.onerror = function (e) { if (e.preventDefault) e.preventDefault(); HW = false; Object.keys(HQ).forEach(function (k) { HQ[k].no(); }); HQ = {}; };
    } catch (e) { HW = false; }
    return new Promise(function (ok) {
      function here() { setTimeout(function () { var l = []; try { l = CT.ideas(d, x, o); } catch (e) { if (window.console) console.error(e); } ok(l); }, 420); } // after the page has settled
      if (!HW) { here(); return; }
      var id = ++HN; HQ[id] = { ok: ok, no: here, t: setTimeout(function () { if (HQ[id]) { delete HQ[id]; here(); } }, 9000) };
      try { HW.postMessage({ id: id, d: d, x: x, o: o }); } catch (e) { clearTimeout(HQ[id].t); delete HQ[id]; here(); }
    });
  }
  var IDC = {};
  function fillIdeas(box, iso, hot) {
    var k = res(iso).k + V;
    function show(l) {
      var m = document.querySelector("#view .ct-more"); if (m) { m.hidden = !l.length; m.children[1].textContent = A.plural(l.length, "better idea", "better ideas"); }
      box.replaceChildren(); if (!l.length) { if (!hot && res(iso).R.v === "good") A.put(box, [h("p", { class: "ct-fine" }, ic("check"), "I found nothing better for this day.")]); return; }
      A.put(box, [h("h2", null, "Better ideas"), h("div", { class: "ct-idl" }, l.map(function (x, n) {
        var p = P[x.to] || P[x.from];
        return h("article", { class: "ct-id", style: p ? tint(p.t) : null, onclick: p ? function (e) { if (!e.target.closest("button")) open(p.id, iso); } : null }, p ? pic(p, "idea" + n, "th") : h("span", { class: "ct-ico" }, ic(x.ic)),
          h("div", null, h("h3", null, x.t), h("p", null, x.why)), h("button", { type: "button", class: "ct-use", onclick: function () { apply(x, iso); } }, x.k === "swap" ? "Swap" : x.k === "meal" || x.k === "fill" ? "Add" : x.k === "move" ? "Move" : x.k === "drop" ? "Leave out" : "Use it"));
      }))]);
    }
    if (IDC[iso] && IDC[iso].k === k) { show(IDC[iso].l); return; }
    box.appendChild(h("p", { class: "ct-fine wait" }, "Looking for something better…"));
    ideasOf(iso).then(function (l) { if (l && box.isConnected) { show(l); anim(box, { opacity: 0, transform: "translate3d(0,10px,0)" }, 320, EASE); } });
  }
  function ideasOf(iso) { // the better ideas for a day, or null when the day changed while it was thinking
    var t = isoNow(), k = res(iso).k + V; if (IDC[iso] && IDC[iso].k === k) return Promise.resolve(IDC[iso].l);
    return think(rec(iso), ctx(iso), { days: days().filter(function (x) { return x !== iso && x > t; }).slice(0, 9).map(function (x) { return { date: x, day: rec(x), ctx: ctx(x) }; }) }).then(function (l) {
      if (k !== res(iso).k + V) return null;
      // what is already behind you today stays as it is
      var m = iso === t ? nowMin() : -1; if (m >= 0) { var done = {}; res(iso).r.stops.forEach(function (v) { if (v.s <= m) done[v.id] = 1; }); l = l.filter(function (x) { return x.k !== "start" && !(x.from && done[x.from]) && !(x.k === "order" && locked(iso)); }); }
      IDC[iso] = { k: k, l: l }; return l;
    });
  }
  function apply(x, iso) {
    buzz(); var k = locked(iso), l = [[iso, function (d) {
      if (x.day.picks) d.picks = x.day.picks.slice(); if (x.day.start) d.start = x.day.start;
      if (!k) return false;
      // during the day only what is still ahead changes
      var o = (d.order || []).filter(function (id) { return d.picks.indexOf(id) >= 0; }); d.picks.forEach(function (id) { if (o.indexOf(id) < 0) o = CT.insert(o, id, d, ctx(iso), Math.min(k, o.length)); }); d.order = o; return true;
    }]];
    if (x.other) l.push([x.other.date, function (d) { d.picks = x.other.picks.slice(); return false; }]);
    change(l, "Done: " + x.t);
  }

  /* hold the grip and drag to change the order; swipe a place left to remove it */
  function drag(ol, iso) {
    var M = null;
    ol.addEventListener("pointerdown", function (e) {
      var g = e.target.closest && e.target.closest(".ct-grip"); if (!g || e.button) return; e.preventDefault();
      var li = g.closest(".ct-s"), all = Array.prototype.slice.call(ol.children), i = all.indexOf(li);
      M = { id: e.pointerId, li: li, all: all, i: i, to: i, y: e.clientY, sy: window.scrollY, box: all.map(function (x) { return { t: x.offsetTop, h: x.offsetHeight }; }) };
      try { g.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } li.classList.add("lift"); ol.classList.add("sorting"); buzz();
    });
    ol.addEventListener("pointermove", function (e) {
      if (!M || e.pointerId !== M.id) return;
      var dy = e.clientY - M.y + window.scrollY - M.sy, b = M.box[M.i], mid = b.t + b.h / 2 + dy, to = 0;
      M.li.style.transform = "translate3d(0," + dy.toFixed(0) + "px,0)";
      for (var j = 0; j < M.box.length; j++) if (j !== M.i && mid > M.box[j].t + M.box[j].h / 2) to++;
      if (to !== M.to) { M.to = to; if (navigator.vibrate) navigator.vibrate(3); }
      M.all.forEach(function (x, j) { if (j === M.i) return; var s = j > M.i && j <= M.to ? -b.h : j < M.i && j >= M.to ? b.h : 0; x.style.transform = s ? "translate3d(0," + s + "px,0)" : ""; });
      var H = window.innerHeight; if (e.clientY > H - 130) window.scrollBy(0, 7); else if (e.clientY < 110) window.scrollBy(0, -7);
    });
    function end(e) {
      if (!M || e.pointerId !== M.id) return; var g = M, at = {}; M = null;
      g.all.forEach(function (x) { at[x.getAttribute("data-id")] = x.getBoundingClientRect().top; }); // where the finger left it: it settles from there
      ol.classList.remove("sorting"); g.li.classList.remove("lift"); g.all.forEach(function (x) { x.style.transform = ""; });
      if (e.type === "pointercancel" || g.to === g.i) { var y = at[g.li.getAttribute("data-id")] - g.li.getBoundingClientRect().top; if (Math.abs(y) > 2) anim(g.li, { opacity: 1, transform: "translate3d(0," + y.toFixed(1) + "px,0)" }, 360, EASE); return; }
      G.from = at;
      change([[iso, function (d) { var o = g.all.map(function (x) { return x.getAttribute("data-id"); }), x = o.splice(g.i, 1)[0]; o.splice(g.to, 0, x); d.order = o; d.man = 1; return true; }]], "Done: New order");
    }
    ol.addEventListener("pointerup", end); ol.addEventListener("pointercancel", end);
    var W = null;
    ol.addEventListener("touchstart", function (e) { W = null; if (M || e.touches.length !== 1 || e.target.closest(".ct-grip")) return; var b = e.target.closest(".ct-sb"); if (b) W = { b: b, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, l: null }; }, { passive: true });
    ol.addEventListener("touchmove", function (e) {
      if (!W) return; var dx = e.touches[0].clientX - W.x, dy = e.touches[0].clientY - W.y;
      if (W.l === null) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; W.l = dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.3; }
      if (!W.l) return; if (e.cancelable) e.preventDefault();
      W.dx = Math.min(0, dx); W.b.style.transition = "none"; W.b.style.transform = "translate3d(" + W.dx.toFixed(0) + "px,0,0)"; W.b.parentNode.classList.add("open"); W.b.parentNode.classList.toggle("arm", W.dx < -96);
    }, { passive: false });
    function out() {
      if (!W) return; var w = W; W = null; if (!w.l) return; var go = w.dx < -96, li = w.b.closest(".ct-s");
      w.b.style.transition = "transform .3s cubic-bezier(.32,.72,0,1)"; w.b.style.transform = go ? "translate3d(-110%,0,0)" : "";
      var eat = function (e) { e.stopPropagation(); e.preventDefault(); }; w.b.addEventListener("click", eat, true); setTimeout(function () { w.b.removeEventListener("click", eat, true); }, 350);
      if (go) setTimeout(function () { var id = li.getAttribute("data-id"); drop(id, iso, "Removed: " + P[id].n); }, 200); else { w.b.parentNode.classList.remove("arm"); setTimeout(function () { w.b.parentNode.classList.remove("open"); }, 320); }
    }
    ol.addEventListener("touchend", out, { passive: true }); ol.addEventListener("touchcancel", out, { passive: true });
  }

  /* ---------- the pages (2.61, Dec 25 2026). Bob: "get rid of the days at the top", the two rows "at the top", "make it flow nicer", "its a bit confusing atm".
     Plan  = what do you feel like: the types, the filters, the places. No day to choose first.
     My days = every day until you leave in one list. Day = one of them, with its plan, its check and better ideas ---------- */
  var G = { iso: null }, M = {}, O = {};
  // rows keep the place you had scrolled them to, also when you come back from another page
  function keepX(el) { el.addEventListener("scroll", function (e) { if (e.target.isConnected && e.target !== el) e.target._x = e.target.scrollLeft; }, { capture: true, passive: true }); }
  function backX(el) { Array.prototype.forEach.call(el.querySelectorAll(".ct-tys, .ct-pager, .ct-rail"), function (x) { if (x._x) x.scrollLeft = x._x; }); }
  function weatherWord(iso) { var w = dayWx(iso); return w ? w.t + "°, " + (w.r >= 40 ? "rain " + w.r + "%" : w.a >= 36 ? "very windy" : w.a >= 26 ? "windy" : "light wind") : ""; }
  function dayOpen(iso) { S.planDay = iso; A.go("day"); }
  function addTo(iso) { ST.to = iso; ST.keep = 1; S.planDay = null; A.go("plan"); }
  function backTo(b) { var s = b.querySelector("span:last-child"), t = A.backName(); if (s.textContent !== t) s.textContent = t; }

  /* Plan: the places */
  function make() {
    G.head = A.large("What do you feel like?", " ", [h("button", { type: "button", class: "nb cz-whole", "aria-label": "My days", onclick: function () { A.go("days"); } }, ic("calendar"))]); G.sub = G.head.querySelector("p"); findEl();
    G.tray = h("div", { class: "ct-tray", tabindex: "0", onclick: function () { if (G.tray._fn) G.tray._fn(); }, onkeydown: function (e) { if (e.target === G.tray && G.tray._fn && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); G.tray._fn(); } } });
    // the two rows stand right under the top bar, whatever the phone's notch needs
    function top() { G.th = topH(); document.documentElement.style.setProperty("--toph", G.th.toFixed(0) + "px"); }
    requestAnimationFrame(top); setTimeout(top, 1500); window.addEventListener("resize", top, { passive: true }); window.addEventListener("scroll", onScroll, { passive: true });
    G.el = h("div", { class: "ct-page ct-choose" }, G.head, F.panel, F.out, G.tray); keepX(G.el);
  }
  function draw() {
    var sig = [V, ST.type, ST.feel || "", ST.to || "", WX ? WX.at : 0, isoNow()].join("|"); if (G.sig === sig) return; G.sig = sig;
    var t = ST.to ? "For " + dayP(ST.to) : D.places.length + " places in Cape Town"; if (G.sub.textContent !== t) G.sub.textContent = t;
    explore(); tray(); A.tag();
  }
  function came() { // coming to the page: only "Add a place" on a day keeps that day in mind
    if (ST.keep) ST.keep = 0; else ST.to = null; MSG = null;
  }
  function view() {
    weather(); pull(); setTimeout(savePics, 4000); if (!G.el) make();
    var fresh = !G.el.isConnected; if (fresh) { came(); if (ST.type === "all" && F.out.firstChild === F.all) F.q = lay(S.restoreY || 0); requestAnimationFrame(function () { backX(G.el); onScroll(); }); }
    draw(); if (fresh) { bites(); F.bar._up(ST.type); F.feel._up(ST.feel || "all"); } setTimeout(warm, 1800); return [G.el];
  }
  function again1() { // back on the same page. It draws the rows down to your height first (reach), the others follow
    if (!G.el) return; came(); if (ST.type === "all" && F.out.firstChild === F.all) { F.q = lay(S.restoreY || 0); bites(); } draw(); }
  /* the page was just opened at a height: the rows at the top are folded or open from the first picture on. first: never opened before */
  function stood(first) {
    if (!onPage()) return; backX(G.el); var y = window.scrollY, p = y - pinY(), thin = p >= 30 && (first || !!F.thin); F.sy = y; F.go = 0; F.pin = p > -4; F.panel.classList.toggle("pin", F.pin);
    if (!!F.thin !== thin) { F.panel.classList.add("still"); slim(thin); void F.panel.offsetWidth; F.panel.classList.remove("still"); }
  }

  /* My days */
  function dayCard(iso) {
    var n = has(iso), x = n ? res(iso) : null, l = limitOf(iso), id = x && IDC[iso] && IDC[iso].k === x.k + V ? IDC[iso].l.length : 0, ww = weatherWord(iso), k = [n && x.k, id, ww, l ? l.at + l.why : "", dayL(iso)].join("|"), c = M.c[iso];
    if (c && c.k === k) return c; var why = l ? "back by " + T(l.at) + " for " + l.why : "", el;
    if (!n) el = A.clickable(h("div", { class: "ct-dz" }, h("div", null, h("b", null, dayL(iso)), h("small", null, [ww, why].filter(Boolean).join(", ") || "Nothing planned yet")), ic("plus")), function () { dayOpen(iso); });
    else {
      var st = x.r.stops, m = st.length > 4 ? 4 : st.length, R = x.R;
      el = A.clickable(h("article", { class: "ct-dc" }, h("div", { class: "ct-dh1" }, h("h2", null, dayL(iso)), h("span", null, ww)),
        h("div", { class: "ct-film" }, st.slice(0, m).map(function (v, i) { return h("figure", null, pic(v.p, "f" + iso, "fm"), i === m - 1 && st.length > m ? h("i", null, "+" + (st.length - m)) : null, h("figcaption", null, T(v.s))); })),
        h("p", { class: "ct-dn" }, st.length ? CT.list(st.map(function (v) { return v.p.n; })) : A.plural(n, "place", "places") + ", but nothing fits"),
        h("p", { class: "ct-df" }, h("i", { class: "ct-dot " + R.v }), h("b", null, R.t), st.length ? h("span", null, "back " + T(x.r.back)) : null),
        id ? h("p", { class: "ct-di" }, ic("spark"), A.plural(id, "better idea", "better ideas")) : null), function () { dayOpen(iso); });
    }
    return (M.c[iso] = { k: k, el: el, n: n });
  }
  function daysDraw(soft) {
    var c = counts(), t = c.n ? A.plural(c.n, "place", "places") + " on " + A.plural(c.d, "day", "days") : "Nothing picked yet", out = [], open0 = null; if (M.sub.textContent !== t) M.sub.textContent = t;
    days().forEach(function (iso) { var k = dayCard(iso); if (k.n) { open0 = null; out.push(k.el); } else { if (!open0) out.push(open0 = h("div", { class: "ct-dzs" })); open0.appendChild(k.el); } });
    M.list.replaceChildren.apply(M.list, out);
    if (!soft) { M.rest.replaceChildren(); A.put(M.rest, A.rest()); }
  }
  function daysView() {
    weather(); pull();
    if (!M.el) {
      M.c = {}; M.back = A.back(""); M.head = A.large("My days", " ", [A.wholeBtn()]); M.sub = M.head.querySelector("p"); M.list = h("div", { class: "ct-dlist" }); M.rest = h("div", { class: "ct-restd" });
      M.el = h("div", { class: "ct-page" }, M.back, M.head, M.list, M.rest);
    }
    backTo(M.back); daysDraw(); A.tag();
    // better ideas for each planned day, one after the other, in the helper outside the page
    setTimeout(function () { var q = days().filter(has); (function next() { var iso = q.shift(); if (!iso || !M.el.isConnected) return; ideasOf(iso).then(function (l) { if (l && l.length && M.el.isConnected) daysDraw(true); if (HW) next(); }); })(); }, 500);
    return [M.el];
  }

  /* one day */
  function dayDraw(iso, dir) {
    var day = O.iso !== iso, sig = [iso, V, WX ? WX.at : 0, isoNow(), iso === isoNow() ? Math.floor(nowMin() / 5) : 0].join("|"); A.idx(iso); if (O.sig === sig) return;
    G.iso = O.iso = iso; O.sig = sig; var l = days(), i = l.indexOf(iso), w = dayWx(iso), t = dayWord(iso);
    O.h.textContent = t === "today" ? "Today" : t === "tomorrow" ? "Tomorrow" : CT.dName(iso); O.sub.textContent = [A.fds(iso), w ? weatherWord(iso) : "sunset " + T(sunOf(iso)[1])].join(" · ");
    O.prev.disabled = i <= 0; O.next.disabled = i >= l.length - 1; dayUp(iso, day);
    if (day && dir && O.el.isConnected) { anim(O.pane, { opacity: 0, transform: "translate3d(" + dir * 34 + "px,0,0)" }, 360, EASE); anim(O.head.firstChild, { opacity: 0, transform: "translate3d(" + dir * 16 + "px,0,0)" }, 360, EASE); }
    A.tag();
  }
  function step(n) { return h("button", { type: "button", class: "nb cz-whole", "aria-label": n > 0 ? "Next day" : "Day before", onclick: function () { var l = days(), x = l[l.indexOf(O.iso) + n]; if (x) { S.planDay = x; buzz(); A.stay(function () { dayDraw(x, n); }, { bar: true }); } } }, ic(n > 0 ? "right" : "left")); }
  function dayView(iso) {
    weather(); pull();
    if (!O.el) {
      O.back = A.back(""); O.prev = step(-1); O.next = step(1); O.head = A.large(" ", " ", [O.prev, O.next]); O.h = O.head.querySelector("h1"); O.sub = O.head.querySelector("p"); O.pane = h("div", { class: "ct-pane" });
      O.el = h("div", { class: "ct-page" }, O.back, O.head, O.pane); keepX(O.el);
    }
    backTo(O.back); S.planDay = iso; if (!O.el.isConnected) O.iso = null; dayDraw(iso); return [O.el];
  }
  function covers(iso) { return active() && days().indexOf(iso) >= 0; }
  function at(x) { return !!(x.el && x.el.isConnected); }
  function redraw(soft) {
    if (soft && document.querySelector(".ct-tl.sorting")) return; var v = S.view, ok = true;
    if (v === "plan" && at(G)) draw(); else if (v === "days" && at(M)) daysDraw(); else if (v === "day" && at(O)) dayDraw(O.iso); else ok = false;
    if (ok) { if (SH && S.sheet && S.sheet.t === "ct" && S.sheet.id === SH.id && SH.box.isConnected) sheetUp(); return; }
    if (["today", "plan", "days", "day"].indexOf(v) < 0) { if (SH && S.sheet && S.sheet.t === "ct" && S.sheet.id === SH.id && SH.box.isConnected) sheetUp(); return; }
    if (soft) A.quietPaint(); else A.paint(true);
  }

  /* the days you built show in Plan and Today like every other day */
  var TY = { breakfast: "food", lunch: "food", dinner: "food", night: "night" };
  function planDays() {
    var s = stay(); if (!s) return [];
    return daysAll().filter(has).map(function (iso) {
      var r = res(iso).r, a = []; r.stops.forEach(function (v) { var n = D.areas[v.p.a]; if (!CT.FOOD[v.p.t] && a.indexOf(n) < 0) a.push(n); });
      if (!a.length) r.stops.forEach(function (v) { var n = D.areas[v.p.a]; if (a.indexOf(n) < 0) a.push(n); });
      return { date: iso, city: "Cape Town", ch: s.ch, ct: true, title: CT.list(a.slice(0, 3)) || "Cape Town", sub: "Built by the planner. " + res(iso).R.t + ".", ids: r.stops.map(function (v) { return v.id; }),
        stops: r.stops.map(function (v, i) { return [T(v.s), v.p.n, (i ? (v.leg.min < 1 ? "Right next to it. " : v.leg.min + " min " + (v.leg.mode === "walk" ? "on foot. " : "by Uber. ")) : "") + v.p.l + ".", TY[v.p.t] || "sight"]; }) };
    }).filter(function (d) { return d.stops.length; });
  }
  setInterval(function () { if (!document.hidden && (S.view === "plan" || S.view === "days" || S.view === "day" || Object.keys(DB.dirty).length)) { pull(); weather(); if (Object.keys(DB.dirty).length) pushNow(); } }, 45000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && active()) { setTimeout(function () { pull(); weather(); savePics(); }, 1500); } });
  setTimeout(function () { if (active()) { weather(); savePics(); } }, 12000);

  return {
    view: view, daysView: daysView, dayView: dayView, sheet: function () { return S.sheet.th ? themeSheet() : S.sheet.mv ? moveSheet() : placeSheet(); }, active: active, planDays: planDays, open: open, pull: pull,
    covers: covers, days: function () { return active() ? days() : []; }, now: function () { var s = stay(); return s && isoNow() >= s.from && isoNow() <= s.to ? curDay() : null; }, first: curDay,
    on: function () { return at(O); }, again: again1, left: sizes, reach: reach, stood: stood, end: lowest, pane: function () { return O.pane; }, choosing: function () { return !!ST.keep; },
    tag: function () { return S.view === "day" ? (O.iso ? WX3[A.pd(O.iso).getDay()] + " " + A.fds(O.iso) : "") : S.view === "days" ? "My days" : "Cape Town"; },
    sig: function (v) { return v === "plan" ? ST.type + (ST.feel || "") + (ST.to || "") : ""; },
    go: function (iso, dir) { S.planDay = iso; dayDraw(iso, dir); },
    /* what Today (td.js) borrows. put: adds to exactly that day, always says so, with a way back. show: opens the page of that day */
    kit: { ctx: ctx, res: res, rec: rec, has: has, limitOf: limitOf, days: function () { return active() ? days() : []; }, pic: pic, near: near, copyOf: copyOf, open: open, mapsUrl: mapsUrl, page: page,
      put: function (id, iso) { add(id, iso, "Done: " + P[id].n + " is on " + dayP(iso)); }, drop: function (id, iso) { drop(id, iso, "Removed: " + P[id].n); }, show: dayOpen, wx: function () { return WX; } },
    stamp: function () { return V + "|" + (WX ? WX.at : 0); },
    media: function (d, i) { var p = P[d.ids[i]]; return p ? { pics: [{ src: CT.pic(p, 960), by: p.p[2] }], from: "Wikimedia Commons", inf: null } : { pics: [] }; },
    points: function (d) { var pts = []; d.ids.forEach(function (id, i) { if (P[id]) pts.push({ i: i, g: null, pos: { lat: P[id].at[0], lng: P[id].at[1] } }); }); return pts; },
    guide: function (d) { return { stops: d.ids.map(function (id, i) { var p = P[id]; return { i: i, place: (p.gn || p.n) + ", Cape Town", wiki: "", line: p.l, about: p.d, there: (p.st || []).map(function (s) { return s[0] + ": " + s[1]; }), tips: [p.tip].filter(Boolean) }; }) }; },
    dir: function (d, i) { var p = P[d.ids[i]]; return p ? mapsUrl(p) : ""; },
    place: function (d, i) { return P[d.ids[i]]; },
    saved: function () { var n = Object.keys(SV.ok).length; return active() ? { ok: n >= D.places.length - 2, t: "Cape Town planner: " + n + " of " + D.places.length + " pictures saved" } : null; }
  };
};
