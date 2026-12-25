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
  var ST = S.ct = S.ct || { mode: "find", type: "all", day: null };
  function save() { A.lsSet("wt-ct", DB); }
  function now() { return A.nowDate(); }
  function isoNow() { return A.toIso(A.today()); }
  function nowMin() { var n = now(); return n.getHours() * 60 + n.getMinutes(); }
  function stay() {
    var s = A.segments().filter(function (x) { return x.code === "CPT"; });
    return s.length ? { from: s[0].from, to: s[s.length - 1].to, ch: s[0].ch } : null;
  }
  function daysAll() { var s = stay(), out = [], d; if (!s) return out; for (d = s.from; d <= s.to && out.length < 40; d = A.toIso(A.addDays(A.pd(d), 1))) out.push(d); return out; }
  function days() { var t = isoNow(), l = daysAll(), f = l.filter(function (x) { return x >= t; }); return f.length ? f : l; }
  function active() { var s = stay(); return !!s && isoNow() <= s.to; }
  function curDay() {
    var l = days(); if (!l.length) return null;
    if (ST.day && l.indexOf(ST.day) >= 0) return ST.day;
    var t = isoNow();
    // late in the day the next day is the one to plan, unless today already has something
    if (l[0] === t && nowMin() > 15 * 60 && !has(t) && l[1]) return l[1];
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
    if (msg) A.toast(msg, function () { old.forEach(function (o) { touch(o[0], copy(o[1])); }); save(); push(); redraw(); });
  }
  function dayWord(iso) { var t = isoNow(); return iso === t ? "today" : iso === A.toIso(A.addDays(A.today(), 1)) ? "tomorrow" : CT.dName(iso); }
  function dayShort(iso) { return WX3[A.pd(iso).getDay()] + " " + A.pd(iso).getDate(); }
  function late(d) { var x = soon(); if (x > 540) d.start = x; }
  function add(id, iso) {
    iso = iso || curDay(); var p = P[id], k = locked(iso);
    buzz();
    change([[iso, function (d) {
      if (d.picks.indexOf(id) >= 0) return true;
      if (!d.picks.length && iso === isoNow() && !d.start) late(d);
      if (k || d.man) { d.order = CT.insert(d.order || d.picks, id, d, ctx(iso), k); d.picks.push(id); return true; }
      d.picks.push(id); return false;
    }]], S.sheet || ST.mode === "find" ? null : "Done: " + p.n + " is on " + dayWord(iso));
  }
  function drop(id, iso) {
    buzz();
    change([[iso, function (d) { d.picks = d.picks.filter(function (x) { return x !== id; }); if (d.pins) delete d.pins[id]; if (d.order) d.order = d.order.filter(function (x) { return x !== id; }); return !!(d.man || locked(iso)); }]], S.sheet || ST.mode === "find" ? null : "Removed: " + P[id].n);
  }
  function buzz() { if (navigator.vibrate) try { navigator.vibrate(6); } catch (e) { /* ignore */ } }
  function dayOf(id) { return days().filter(function (iso) { return (rec(iso).picks || []).indexOf(id) >= 0; }); }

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
      if (ch) { V++; save(); redraw(true); }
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
      im._ok = 1; im.classList.add("on"); im.onload = im.onerror = null; done(im);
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
  function flag(p, iso) {
    if (!iso) return null;
    if (!CT.hours(p, iso)) return { k: "bad", t: p.on ? "Only " + CT.list(p.on.map(A.fds)) : "Closed " + (iso === isoNow() ? "today" : CT.dName(iso)) };
    if (p.wmax) { var b = p.b.split("-").map(CT.hm), x = CT.wxSpan(ctx(iso), p, b[0], b[0] + p.m); if (x && x.w > p.wmax) return { k: "warn", t: "Too windy " + (iso === isoNow() ? "today" : CT.dName(iso)) }; }
    return null;
  }
  function plusBtn(p, iso) {
    var on = (rec(iso).picks || []).indexOf(p.id) >= 0;
    return h("button", { type: "button", class: "ct-add" + (on ? " on" : ""), "aria-pressed": String(on), "aria-label": on ? "Remove " + p.n + " from " + CT.dName(iso) : "Add " + p.n + " to " + CT.dName(iso),
      onclick: function (e) { e.stopPropagation(); if (on) drop(p.id, iso); else add(p.id, iso); } }, ic(on ? "check" : "plus"));
  }
  function card(p, iso, big) {
    var f = flag(p, iso), other = !f && dayOf(p.id).filter(function (x) { return x !== iso; })[0];
    return A.clickable(h("article", { class: "ct-card" + (big ? " big" : "") + (f && f.k === "bad" ? " shut" : ""), style: tint(p.t), "data-id": p.id },
      h("div", { class: "ct-cp" }, pic(p, big ? "big" : "card"), plusBtn(p, iso)),
      h("h3", null, p.n), h("p", { class: "ct-l" }, p.l),
      h("p", { class: "ct-m" }, f ? [h("b", { class: f.k }, f.t), " · " + dur(p.m)] : other ? [h("b", { class: "ok" }, "On " + dayShort(other)), " · " + dur(p.m)] : meta(p))), function () { open(p.id); });
  }
  function strip(iso) {
    var l = days(), el = h("div", { class: "ct-days", role: "group", "aria-label": "Day" }, l.map(function (x) {
      var n = has(x), R = n ? res(x).R : null, dt = A.pd(x);
      return h("button", { type: "button", class: "ct-d" + (x === iso ? " on" : ""), "aria-pressed": String(x === iso), "aria-label": CT.dName(x) + " " + CT.dLong(x) + ", " + (n ? A.plural(n, "place", "places") : "nothing yet"), onclick: function () { ST.day = x; repaint(); } },
        h("span", { class: "w" }, x === isoNow() ? "Today" : WX3[dt.getDay()]), h("span", { class: "n" }, String(dt.getDate())), h("span", { class: "c" + (R ? " " + R.v : "") }, n ? String(n) : ""));
    }));
    setTimeout(function () { var b = el.querySelector(".on"); if (b) el.scrollLeft = Math.max(0, b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2); }, 0);
    return el;
  }
  var seg = null;
  function modeBar() {
    var n = has(curDay());
    if (!seg) seg = A.gseg("Planner", [["find", "Explore", "ctgrid"], ["day", "My day", "ctcalendar"]], ST.mode, function (v) { ST.mode = v; ST.y = 0; repaint(); window.scrollTo(0, 0); });
    else if (seg.value !== ST.mode) seg.set(ST.mode, true);
    requestAnimationFrame(function () { seg.place(); });
    return h("div", { class: "gseg-bar cz-seg" }, seg.el);
  }

  /* ---------- Explore: every place by type ---------- */
  var FEEL = [["all", "Everything", null], ["free", "Free", function (p) { return p.lv === 0; }], ["calm", "Out of the wind", function (p) { return p.shelter || p.in; }], ["in", "Indoors", function (p) { return p.in; }],
    ["short", "Under 90 minutes", function (p) { return p.m <= 90; }], ["easy", "Good value", function (p) { return p.lv <= 1; }]];
  function typeChips() {
    function b(id, n, icn, c) { return h("button", { type: "button", class: "ct-ty", style: c ? "--k:" + c : null, "aria-pressed": String(ST.type === id), onclick: function () { ST.type = id; repaint(); } }, h("i", null, ic(icn)), h("span", null, n)); }
    var el = h("div", { class: "ct-tys", role: "group", "aria-label": "Type" }, b("all", "All", "grid"), D.types.map(function (t) { return b(t[0], t[1].split(" and ")[0].replace("Drinks", "Drinks").replace("Markets", "Markets"), t[2], t[3]); }));
    setTimeout(function () { var x = el.querySelector('[aria-pressed="true"]'); if (x) el.scrollLeft = Math.max(0, x.offsetLeft - (el.clientWidth - x.offsetWidth) / 2); }, 0);
    return el;
  }
  function feelBar() {
    return h("div", { class: "ct-feel", role: "group", "aria-label": "Filter" }, FEEL.map(function (f) {
      return h("button", { type: "button", "aria-pressed": String((ST.feel || "all") === f[0]), onclick: function () { ST.feel = f[0]; repaint(); } }, f[1]);
    }));
  }
  function listOf(t, iso) {
    var f = FEEL.filter(function (x) { return x[0] === (ST.feel || "all"); })[0][2];
    var l = D.places.filter(function (p) { return p.t === t && (!f || f(p)); });
    return l.map(function (p, i) { return [CT.hours(p, iso) ? 0 : 1, i, p]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  /* a ready made day, fitted to a date (closed places swapped, cut to the time there is). Worked out once per day and forecast */
  var TC = {};
  function themeDay(t, iso) {
    var c = ctx(iso), k = t[0] + iso, sig = [c.start, c.limit && c.limit.at, c.base && c.base.at, WX && c.wx ? WX.at : 0].join();
    if (TC[k] && TC[k].sig === sig) return TC[k];
    var ids = CT.tidy(t[4], c), r = CT.build({ picks: ids }, c); return (TC[k] = { sig: sig, ids: ids, r: r, R: CT.rate(r) });
  }
  function themeCard(t, iso) {
    var x = themeDay(t, iso), R = x.R, p = P[t[3]];
    return { v: { bad: 0, warn: 1, ok: 2, good: 3 }[R.v], el: A.clickable(h("article", { class: "ct-card ct-th", style: tint(p.t) }, h("div", { class: "ct-cp" }, pic(p, "theme")), h("h3", null, t[1]), h("p", { class: "ct-l" }, t[2]),
      h("p", { class: "ct-m" }, h("b", { class: R.v === "good" ? "ok" : R.v === "bad" ? "bad" : "warn" }, R.v === "good" ? "Fits " + CT.dName(iso) + " well" : R.v === "bad" ? "Not good on " + CT.dName(iso) : "Fits, with one catch"))), function () { S.sheet = { t: "ct", th: t[0], day: iso }; A.showSheet(); }) };
  }
  function themeRail(iso) {
    var l = D.themes.map(function (t, i) { var x = themeCard(t, iso); x.i = i; return x; }).sort(function (a, b) { return b.v - a.v || a.i - b.i; });
    return h("section", { class: "ct-sec" }, h("div", { class: "ct-sh" }, h("h2", null, "Ready made days")), h("div", { class: "ct-rail" }, l.map(function (x) { return x.el; })));
  }
  function explore(iso) {
    var out = [strip(iso), typeChips()];
    if (ST.type !== "all" || ST.feel && ST.feel !== "all") out.push(feelBar());
    if (ST.type !== "all") {
      var l = listOf(ST.type, iso), ty = CT.types[ST.type];
      out.push(h("section", { class: "ct-sec" }, h("div", { class: "ct-sh" }, h("h2", null, ty.n), h("span", { class: "ct-n" }, String(l.length))), l.length ? h("div", { class: "ct-big" }, l.map(function (p) { return card(p, iso, true); })) : h("p", { class: "ct-none" }, "Nothing here with this filter.")));
    } else {
      var order = D.types.slice(), hr = iso === isoNow() ? nowMin() : 0;
      out.push(themeRail(iso));
      order.forEach(function (t) {
        var l = listOf(t[0], iso); if (!l.length) return;
        out.push(h("section", { class: "ct-sec" }, h("div", { class: "ct-sh" }, h("h2", null, t[1]), h("button", { type: "button", class: "ct-all", onclick: function () { ST.type = t[0]; repaint(); window.scrollTo(0, 0); } }, "All " + l.length)),
          h("div", { class: "ct-rail" }, l.map(function (p) { return card(p, iso); }))));
      });
      out.push(h("p", { class: "gf" }, "Hours checked on " + D.checked + ". Prices are rounded and can change."));
    }
    out.push(tray(iso));
    return out;
  }
  /* what you have picked so far, always one tap away */
  function tray(iso) {
    var n = has(iso); if (!n) return null;
    var x = res(iso);
    return h("button", { type: "button", class: "ct-tray", onclick: function () { ST.mode = "day"; repaint(); window.scrollTo(0, 0); } }, h("i", { class: "ct-dot " + x.R.v }),
      h("span", null, h("b", null, (iso === isoNow() ? "Today" : CT.dName(iso)) + ", " + A.plural(n, "place", "places")), h("small", null, x.R.t)), ic("right"));
  }

  /* ---------- one place ---------- */
  function open(id, iso) { S.sheet = { t: "ct", id: id, day: iso || curDay() }; A.showSheet(); }
  function fact(icn, a, b) { return b ? h("div", { class: "ct-f" }, ic(icn), h("span", null, h("small", null, a), h("b", null, b))) : null; }
  function mapsUrl(p) { return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent((p.gn || p.n) + ", Cape Town") + (p.g ? "&destination_place_id=" + encodeURIComponent(p.g) : "") + "&travelmode=driving"; }
  function hoursLine(p, iso) { var t = CT.hoursText(p, iso); return !t ? "Closed" : /^06:00 to 2\d:\d\d$/.test(t) && !p.x ? "Open all day" : t; }
  var FIT = { good: "ok", ok: "warn", no: "bad" };
  function placeSheet() {
    var q = S.sheet, p = P[q.id], iso = q.day; if (!p) return [];
    var ty = CT.types[p.t], on = (rec(iso).picks || []).indexOf(p.id) >= 0, v = on ? res(iso).r.stops.filter(function (x) { return x.id === p.id; })[0] : null, b = p.b.split("-");
    var shots = h("div", { class: "ct-hero" }, pic(p, "wide", "ct-wide"));
    var cap = h("p", { class: "ct-cred" }, p.p[4] === "x" ? "Example picture, not from here. " : p.p[4] === "n" ? "Picture from close by. " : "", CT.credit(p));
    var out = [shots, cap, h("div", { class: "ct-hd", style: tint(p.t) }, h("p", { class: "k" }, ic(ty.ic), ty.n + " · " + D.areas[p.a]), h("h2", null, p.n), h("p", { class: "ln" }, p.l + "."))];
    // which day: each day says when it would fit, or why not
    var row = h("div", { class: "ct-fit" }, days().map(function (x) {
      var here = (rec(x).picks || []).indexOf(p.id) >= 0;
      return h("button", { type: "button", class: "ct-fd" + (here ? " on" : ""), "data-d": x, "aria-pressed": String(here), onclick: function () { q.day = x; ST.day = x; if (here) drop(p.id, x); else add(p.id, x); } },
        h("b", null, x === isoNow() ? "Today" : dayShort(x)), h("small", null, here ? "Added" : "\u00a0"));
    }));
    out.push(h("section", { class: "ct-blk" }, h("h3", null, on && v ? CT.dName(iso) + ", " + T(v.s) + " to " + T(v.e) : "Tap a day to add it"), row));
    setTimeout(function () { fillFit(row, p); }, 60);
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
      return A.clickable(h("article", { class: "ct-card sm", style: tint(x[1].t) }, h("div", { class: "ct-cp" }, pic(x[1], "near")), h("h3", null, x[1].n), h("p", { class: "ct-m" }, h("span", null, x[0].min < 1 ? "Right here" : x[0].min + " min " + (x[0].mode === "walk" ? "on foot" : "by car")))), function () { S.sheet = { t: "ct", id: x[1].id, day: iso }; A.drawSheet(); A.$("#sheet").scrollTop = 0; });
    }))));
    if (p.p[4]) moreShots(p, shots, cap);
    return page(out);
  }
  function page(l) { A.guCss(); return [A.put(h("div", { class: "ct-pg" }), l.filter(Boolean))]; }
  /* when a place would fit on a day; today only what is still ahead can move */
  function fitOn(p, x) {
    var d = rec(x), k = locked(x);
    if (!k) return CT.fit(p.id, { picks: d.picks || [], start: d.start, end: d.end, pins: d.pins, drive: d.drive }, ctx(x));
    if (!CT.hours(p, x)) return { v: "no", t: "Closed" };
    var o = CT.insert(d.order || d.picks, p.id, d, ctx(x), k), r = CT.build({ picks: o, order: o, start: d.start, end: d.end, pins: d.pins, drive: d.drive }, ctx(x)), v = r.stops.filter(function (q) { return q.id === p.id; })[0];
    if (!v) return { v: "no", t: "Closed" };
    var i = CT.rate(r).issues.filter(function (q) { return q.lv !== "info" && q.ids.indexOf(p.id) >= 0; })[0];
    return i ? { v: i.lv === "bad" ? "no" : "ok", t: SHORT[i.k] || "Tight" } : { v: "good", t: T(v.s) };
  }
  function fillFit(row, p) {
    var l = Array.prototype.slice.call(row.children);
    (function next(i) {
      if (i >= l.length || !row.isConnected) return;
      var b = l[i], x = b.getAttribute("data-d");
      if (!b.classList.contains("on")) { var f = fitOn(p, x); b.classList.add(FIT[f.v]); b.lastChild.textContent = f.t; }
      setTimeout(function () { next(i + 1); }, 0);
    })(0);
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
    var iso = S.sheet.day, t = D.themes.filter(function (x) { return x[0] === S.sheet.th; })[0]; if (!t) return [];
    var x = themeDay(t, iso), ids = x.ids, r = x.r, R = x.R, n = has(iso);
    return page([h("div", { class: "ct-hero" }, pic(P[t[3]], "wide", "ct-wide")), h("div", { class: "ct-hd", style: tint(P[t[3]].t) }, h("p", { class: "k" }, "Ready made day for " + CT.dName(iso)), h("h2", null, t[1]), h("p", { class: "ln" }, t[2] + ".")),
      verdict(r, R, true),
      h("ol", { class: "ct-mini" }, r.stops.map(function (v) { return A.clickable(h("li", { style: tint(v.p.t) }, h("time", null, T(v.s)), pic(v.p, "mini", "th"), h("span", null, h("b", null, v.p.n), h("small", null, v.p.l)), ic("right", "gochev")), function () { S.sheet = { t: "ct", id: v.id, day: iso }; A.drawSheet(); A.$("#sheet").scrollTop = 0; }); })),
      h("button", { type: "button", class: "gu-btn", onclick: function () { A.closeSheet(); ST.mode = "day"; ST.day = iso; change([[iso, function (d) { d.picks = ids.slice(); d.pins = {}; if (iso === isoNow() && !d.start) late(d); return false; }]], "Done: " + t[1] + " is on " + dayWord(iso)); window.scrollTo(0, 0); } }, ic("check"), (n ? "Replace my " : "Use it for ") + CT.dName(iso)),
      h("p", { class: "gf" }, n ? "Your " + A.plural(n, "place", "places") + " on that day would go. You can undo it." : "You can change every place afterwards.")]);
  }

  /* ---------- My day ---------- */
  function verdict(r, R, small) {
    var dr = CT.drives(r);
    return h("section", { class: "ct-ver " + R.v + (small ? " sm" : "") }, h("p", { class: "ct-vt" }, h("i", { class: "ct-dot " + R.v }), h("b", null, R.t)),
      r.stops.length ? h("div", { class: "ct-vs" }, h("span", null, h("small", null, "Leave"), h("b", null, T(r.leave))), h("span", null, h("small", null, "In cars"), h("b", null, dur(dr))), h("span", null, h("small", null, "Back"), h("b", null, T(r.back)))) : null,
      small ? null : h("button", { type: "button", class: "ct-more", hidden: true, onclick: function () { var e = document.querySelector(".ct-ideas"); if (e) window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" }); } }, ic("spark"), h("span"), ic("down")));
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
    return h("li", { class: "ct-is " + x.lv }, ic(LV[x.lv]), h("div", null, h("b", null, x.t), h("p", null, x.d)), gone ? h("button", { type: "button", class: "ct-rm", onclick: function () { drop(gone, iso); } }, "Remove") : null);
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
  function myDay(iso) {
    var out = [strip(iso)], d = rec(iso), n = has(iso), lim = limitOf(iso);
    if (!n) {
      out.push(h("section", { class: "ct-empty" }, h("h2", null, CT.dName(iso) + ", " + CT.dLong(iso)), h("p", null, "Nothing picked yet." + (lim ? " You should be back by " + T(lim.at) + " for " + lim.why + "." : "")), wxLine(iso),
        h("button", { type: "button", class: "gu-btn", onclick: function () { ST.mode = "find"; repaint(); window.scrollTo(0, 0); } }, ic("grid"), "Choose places")));
      out.push(themeRail(iso)); out.push(settings(iso));
      return out;
    }
    var x = res(iso), r = x.r, R = x.R;
    out.push(h("div", { class: "ct-dh" }, h("h2", null, CT.dName(iso) + ", " + CT.dLong(iso)), wxLine(iso)));
    out.push(verdict(r, R));
    var hot = R.issues.filter(function (q) { return q.lv !== "info"; }), info = R.issues.filter(function (q) { return q.lv === "info"; });
    if (hot.length) out.push(h("section", { class: "ct-chk" }, h("h2", null, "Does it make sense?"), h("ul", null, hot.slice(0, hot.length > 4 ? 3 : 4).map(function (q) { return issueRow(q, iso); })),
      hot.length > 4 ? h("div", { class: "ct-rest" }, A.czFold("And " + (hot.length - 3) + " more", "ct-hot", h("ul", { class: "ct-inf" }, hot.slice(3).map(function (q) { return issueRow(q, iso); })))) : null));
    var ol = h("ol", { class: "ct-tl" }, r.stops.map(function (v, i) { return stopRow(v, i, iso, R); }));
    if (r.stops.length) { out.push(h("section", { class: "ct-plan" }, h("div", { class: "ct-sh" }, h("h2", null, "Your day"), d.man ? h("button", { type: "button", class: "ct-all", onclick: function () { change([[iso, function () { return false; }]], "Done: Best order"); } }, "Best order") : null), ol, r.home ? legRow(r.home, true) : null,
      h("p", { class: "gf" }, "Hold the two lines to move a place. Swipe it left to remove it."))); drag(ol, iso); }
    var box = h("section", { class: "ct-ideas", "data-anchor": "ct-ideas" }); out.push(box); fillIdeas(box, iso, hot.length);
    if (info.length) out.push(A.czFold("Good to know (" + info.length + ")", "ct-info", h("ul", { class: "ct-inf" }, info.map(function (q) { return issueRow(q, iso); }))));
    out.push(settings(iso));
    out.push(h("button", { type: "button", class: "ct-clear", onclick: function () { change([[iso, function (q) { q.picks = []; q.pins = {}; q.start = 0; q.end = 0; return false; }]], "Removed: Everything on " + CT.dName(iso)); } }, "Clear this day"));
    return out;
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
    setTimeout(function () {
      var t = isoNow(), l = [];
      try {
        l = CT.ideas(rec(iso), ctx(iso), { days: days().filter(function (x) { return x !== iso && x > t; }).slice(0, 9).map(function (x) { return { date: x, day: rec(x), ctx: ctx(x) }; }) });
        // what is already behind you today stays as it is
        var m = iso === t ? nowMin() : -1; if (m >= 0) { var done = {}; res(iso).r.stops.forEach(function (v) { if (v.s <= m) done[v.id] = 1; }); l = l.filter(function (x) { return x.k !== "start" && !(x.from && done[x.from]) && !(x.k === "order" && locked(iso)); }); }
      } catch (e) { if (window.console) console.error(e); }
      IDC[iso] = { k: k, l: l }; if (box.isConnected) show(l);
    }, 30);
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
    var G = null;
    ol.addEventListener("pointerdown", function (e) {
      var g = e.target.closest && e.target.closest(".ct-grip"); if (!g || e.button) return; e.preventDefault();
      var li = g.closest(".ct-s"), all = Array.prototype.slice.call(ol.children), i = all.indexOf(li);
      G = { id: e.pointerId, li: li, all: all, i: i, to: i, y: e.clientY, sy: window.scrollY, box: all.map(function (x) { return { t: x.offsetTop, h: x.offsetHeight }; }) };
      try { g.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } li.classList.add("lift"); ol.classList.add("sorting"); buzz();
    });
    ol.addEventListener("pointermove", function (e) {
      if (!G || e.pointerId !== G.id) return;
      var dy = e.clientY - G.y + window.scrollY - G.sy, b = G.box[G.i], mid = b.t + b.h / 2 + dy, to = 0;
      G.li.style.transform = "translate3d(0," + dy.toFixed(0) + "px,0)";
      for (var j = 0; j < G.box.length; j++) if (j !== G.i && mid > G.box[j].t + G.box[j].h / 2) to++;
      if (to !== G.to) { G.to = to; if (navigator.vibrate) navigator.vibrate(3); }
      G.all.forEach(function (x, j) { if (j === G.i) return; var s = j > G.i && j <= G.to ? -b.h : j < G.i && j >= G.to ? b.h : 0; x.style.transform = s ? "translate3d(0," + s + "px,0)" : ""; });
      var H = window.innerHeight; if (e.clientY > H - 130) window.scrollBy(0, 7); else if (e.clientY < 110) window.scrollBy(0, -7);
    });
    function end(e) {
      if (!G || e.pointerId !== G.id) return; var g = G; G = null; ol.classList.remove("sorting"); g.li.classList.remove("lift");
      g.all.forEach(function (x) { x.style.transform = ""; });
      if (e.type === "pointercancel" || g.to === g.i) return;
      change([[iso, function (d) { var o = g.all.map(function (x) { return x.getAttribute("data-id"); }), x = o.splice(g.i, 1)[0]; o.splice(g.to, 0, x); d.order = o; d.man = 1; return true; }]], "Done: New order");
    }
    ol.addEventListener("pointerup", end); ol.addEventListener("pointercancel", end);
    var W = null;
    ol.addEventListener("touchstart", function (e) { W = null; if (G || e.touches.length !== 1 || e.target.closest(".ct-grip")) return; var b = e.target.closest(".ct-sb"); if (b) W = { b: b, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, l: null }; }, { passive: true });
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
      if (go) setTimeout(function () { drop(li.getAttribute("data-id"), iso); }, 200); else { w.b.parentNode.classList.remove("arm"); setTimeout(function () { w.b.parentNode.classList.remove("open"); }, 320); }
    }
    ol.addEventListener("touchend", out, { passive: true }); ol.addEventListener("touchcancel", out, { passive: true });
  }

  /* ---------- the page ---------- */
  function view() {
    var iso = curDay(), out = [A.czBack("Plan"), A.large("Cape Town", ST.mode === "day" ? "The app puts your places in the best order" : "Pick what you feel like, by type"), modeBar()];
    weather(); pull(); setTimeout(savePics, 4000);
    if (!iso) return out.concat([h("p", { class: "ct-none" }, "Cape Town is not in this trip.")]);
    ST.day = iso;
    return out.concat(ST.mode === "day" ? myDay(iso) : explore(iso)).filter(Boolean);
  }
  var railX = {};
  function repaint() { // the page is drawn again at the same height, and every row stays where you had scrolled it
    var y = window.scrollY, v = A.$("#view"); if (S.view !== "capetown") { A.paint(true); return; }
    var rs = Array.prototype.map.call(v.querySelectorAll(".ct-rail"), function (r) { return r.scrollLeft; });
    A.paint(true);
    Array.prototype.forEach.call(v.querySelectorAll(".ct-rail"), function (r, i) { if (rs[i]) r.scrollLeft = rs[i]; });
    window.scrollTo(0, y);
  }
  function redraw(soft) {
    if (soft && (S.view !== "capetown" && S.view !== "today" && S.view !== "plan" || document.querySelector(".ct-tl.sorting"))) return;
    if (S.view === "capetown") {
      var d = A.$("#sheet"), sc = d ? d.scrollTop : 0, fr = d && d.querySelector(".ct-fit"), fx = fr ? fr.scrollLeft : 0; repaint();
      if (S.sheet && d) { d.scrollTop = sc; fr = d.querySelector(".ct-fit"); if (fr) fr.scrollLeft = fx; }
    } else A.quietPaint();
  }

  /* ---------- the way in: Today and Plan ---------- */
  function entry(where, date) {
    if (!active()) return null;
    var l = days(), iso = date && l.indexOf(date) >= 0 ? date : curDay(), n = has(iso), p = P[["signal", "clifton4", "kirstenbosch", "bokaap", "kalkbay", "chapmans", "penguins", "muizenberg"][A.pd(isoNow()).getDate() % 8]];
    weather();
    return A.clickable(h("section", { class: "ct-ent", "data-anchor": "capetown" }, pic(p, "ent", "ent"), h("div", null, h("h2", null, "Cape Town planner"), h("p", null, n && where === "plan" ? "Change this day, or see better ideas" : D.places.length + " places by type. You pick, the app builds the day.")), ic("right")),
      function () { ST.day = iso; ST.mode = n ? "day" : "find"; A.go("capetown"); });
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
  setInterval(function () { if (!document.hidden && (S.view === "capetown" || Object.keys(DB.dirty).length)) { pull(); weather(); if (Object.keys(DB.dirty).length) pushNow(); } }, 45000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && active()) { setTimeout(function () { pull(); weather(); savePics(); }, 1500); } });
  setTimeout(function () { if (active()) { weather(); savePics(); } }, 12000);

  return {
    view: view, sheet: function () { return S.sheet.th ? themeSheet() : placeSheet(); }, entry: entry, active: active, planDays: planDays, open: open, pull: pull,
    stamp: function () { return V + "|" + (WX ? WX.at : 0); },
    media: function (d, i) { var p = P[d.ids[i]]; return p ? { pics: [{ src: CT.pic(p, 960), by: p.p[2] }], from: "Wikimedia Commons", inf: null } : { pics: [] }; },
    points: function (d) { var pts = []; d.ids.forEach(function (id, i) { if (P[id]) pts.push({ i: i, g: null, pos: { lat: P[id].at[0], lng: P[id].at[1] } }); }); return pts; },
    guide: function (d) { return { stops: d.ids.map(function (id, i) { var p = P[id]; return { i: i, place: (p.gn || p.n) + ", Cape Town", wiki: "", line: p.l, about: p.d, there: (p.st || []).map(function (s) { return s[0] + ": " + s[1]; }), tips: [p.tip].filter(Boolean) }; }) }; },
    dir: function (d, i) { var p = P[d.ids[i]]; return p ? mapsUrl(p) : ""; },
    place: function (d, i) { return P[d.ids[i]]; },
    saved: function () { var n = Object.keys(SV.ok).length; return active() ? { ok: n >= D.places.length - 2, t: "Cape Town planner: " + n + " of " + D.places.length + " pictures saved" } : null; }
  };
};
