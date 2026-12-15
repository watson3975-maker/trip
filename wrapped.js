/* Trip Wrapped (2.21): the trip as a full-screen story to tap or swipe through, like Instagram stories, and a keepsake
   to share at the end. Everything comes from what is already on this phone: the opened trip, the changes made in the
   app, the shared expenses and the pictures it has saved. Nothing is sent anywhere and no AI is asked; Share makes a
   picture on the phone and hands it to the phone's own share sheet.
   Tools has a tile for it at any time. Until the trip's last day it shows the trip so far; from the last day on, Today
   has a card for the whole trip. app.js hands over the parts of the trip it needs with TW.init(), and only reads. */
(function () {
  "use strict";
  var A = null, TW = window.TW = { ready: false };
  var FAVK = "wt-fav", EARTH = 40075, MOON = 384400;
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var CH_COL = { korea: "#5A7BE0", japan: "#E0584D", sa: "#3D9A68", europe: "#8C6BD8", bali: "#E3963A", vietnam: "#2E9FA6", air: "#8E8E93", home: "#8E8E93" };
  /* airports the trip map doesn't name, so a flight there still counts its distance */
  var AIRPORTS = { HND: [139.78, 35.55], DXB: [55.36, 25.25], SIN: [103.99, 1.36], HKG: [113.92, 22.31], BKK: [100.75, 13.69], KUL: [101.71, 2.75],
    LHR: [-0.45, 51.47], LGW: [-0.19, 51.15], FRA: [8.57, 50.03], MUC: [11.79, 48.35], CDG: [2.55, 49.01], AMS: [4.76, 52.31], FCO: [12.25, 41.8],
    MXP: [8.72, 45.63], LIN: [9.28, 45.45], GVA: [6.11, 46.24], IST: [28.81, 41.26], MEL: [144.84, -37.67], BNE: [153.12, -27.38], PER: [115.97, -31.94],
    PUS: [128.94, 35.18], CJU: [126.49, 33.51], FUK: [130.45, 33.59], CTS: [141.69, 42.78], OKA: [127.65, 26.2], NGO: [136.81, 34.86], ITM: [135.44, 34.79],
    DUR: [31.12, -29.61], PLZ: [25.62, -33.98], MQP: [31.1, -25.38], DAD: [108.2, 16.04], PQC: [103.99, 10.17], CXR: [109.22, 11.99] };
  /* each card's two colours, from the trip's own country colours */
  var THEME = { open: ["#5A7BE0", "#E0584D"], globe: ["#2E9FA6", "#5A7BE0"], km: ["#5A7BE0", "#2E9FA6"], places: ["#E0584D", "#E3963A"],
    days: ["#3D9A68", "#2E9FA6"], money: ["#8C6BD8", "#5A7BE0"], pics: ["#E3963A", "#E0584D"], close: ["#E3963A", "#8C6BD8"] };

  TW.init = function (api) {
    A = api;
    A.ICONS.gift = '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M12 8.5v12M12 8.5c-1.2-3.4-5.5-4.6-5.5-1.8 0 1.4 2 1.8 5.5 1.8zM12 8.5c1.2-3.4 5.5-4.6 5.5-1.8 0 1.4-2 1.8-5.5 1.8z"/>';
    A.ICONS.heart = '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>';
    TW.ready = true;
  };
  var CALM = function () { return !!(A && A.CALM) || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); };
  function nf(n) { return Math.round(n).toLocaleString("en-AU"); }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
  function andJoin(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v === null ? d : v; } catch (e) { return d; } }

  /* ---------- favourite stops: a heart on any stop in the plan, kept on this phone ---------- */
  function favKey(d, i) { return d.date + "|" + A.str(d.stops[i][1]).trim().toLowerCase(); }
  TW.favButton = function (d, i) {
    var k = favKey(d, i), on = !!lsGet(FAVK, {})[k];
    var b = A.h("button", { type: "button", class: "gu-btn alt tw-fav", "aria-pressed": String(on) }, A.ic("heart"), A.h("span", null, on ? "A favourite" : "Mark as a favourite"));
    b.addEventListener("click", function () {
      var all = lsGet(FAVK, {});
      on = !all[k];
      if (on) all[k] = { date: d.date, i: i, name: A.str(d.stops[i][1]), city: A.str(d.city), ch: d.ch || "" }; else delete all[k];
      try { localStorage.setItem(FAVK, JSON.stringify(all)); } catch (e) { /* storage full or blocked */ }
      b.setAttribute("aria-pressed", String(on)); b.lastChild.textContent = on ? "A favourite" : "Mark as a favourite";
      A.toast(on ? "Saved as a favourite for Trip Wrapped" : "No longer a favourite");
    });
    return b;
  };

  /* ---------- the facts ---------- */
  function when() {
    var P = A.phaseNow(), full = P.day >= P.N, before = P.day < 0;
    return { P: P, full: full, before: before, cut: full || before ? "9999-12-31" : P.iso, label: full ? "" : before ? "Coming up" : "So far" };
  }
  function at(code) { var p = A.PLACES[code]; return p ? p.slice(0, 2) : AIRPORTS[code] || null; }
  function nameOf(code) { var p = A.PLACES[code]; return p ? p[2] : code; }
  function durH(s) {
    s = A.str(s); var m = /(\d+)\s*h(?:\D*(\d+)\s*m)?/i.exec(s);
    if (m) return +m[1] + (+m[2] || 0) / 60;
    m = /(\d+)\s*m/i.exec(s); return m ? +m[1] / 60 : 0;
  }
  function flights(cut) {
    var out = [];
    A.items().forEach(function (it) {
      if (it.kind !== "flight" || it.skip) return;
      (it.legs || []).forEach(function (l, j) {
        out.push({ from: A.str(l.from), to: A.str(l.to), fromName: l.fromName || nameOf(l.from), toName: l.toName || nameOf(l.to), no: A.str(l.no),
          date: l.date || it.date, dep: A.str(l.dep), dur: A.str(l.dur), carrier: A.str(it.carrier), ch: it.ch, o: j });
      });
    });
    // the trip map also draws flights that sit inside another booking (the Europe loop): count those too
    A.LEGS.forEach(function (lg, n) {
      if (lg.mode !== "flight") return;
      var it = A.item(lg.id); if (!it || it.kind === "flight" || it.skip) return;
      for (var j = 0; j + 1 < lg.pts.length; j++) out.push({ from: lg.pts[j], to: lg.pts[j + 1], fromName: nameOf(lg.pts[j]), toName: nameOf(lg.pts[j + 1]), no: "", date: it.date, dep: "", dur: "", carrier: "", ch: lg.ch, o: n });
    });
    out.sort(function (a, b) { return (a.date + (a.dep || "99") + a.o).localeCompare(b.date + (b.dep || "99") + b.o); });
    return out.filter(function (f) { return f.date <= cut; }).map(function (f) {
      var a = at(f.from), b = at(f.to);
      f.a = a; f.b = b; f.km = a && b ? A.kmBetween(a[1], a[0], b[1], b[0]) : 0;
      f.h = durH(f.dur) || (f.km ? f.km / 800 + 0.5 : 0); f.est = !durH(f.dur);
      return f;
    });
  }
  function segsUpTo(W) {
    var t = A.toIso(A.today());
    return A.segments().filter(function (s) { return s.ch !== "air" && s.from <= W.cut; }).map(function (s) {
      var o = {}; for (var k in s) o[k] = s[k];
      if (!W.full && !W.before && s.to > t) o.n = Math.max(0, A.gap(A.pd(s.from), A.pd(t)));
      return o;
    });
  }
  function facts() {
    var W = when(), T = A.T, F = flights(W.cut), km = 0, hrs = 0, est = false, longest = null;
    F.forEach(function (f) { km += f.km; hrs += f.h; est = est || f.est; if (!longest || f.km > longest.km) longest = f; });
    var segs = segsUpTo(W), chs = uniq(segs.map(function (s) { return s.ch; }));
    var countries = uniq([].concat.apply([], chs.map(function (id) { var c = A.chapter(id); return c ? (c.countries && c.countries.length ? c.countries : [c.name]) : []; })));
    var cities = uniq(segs.map(function (s) { return s.code === "EUR" ? "Zurich" : A.str(s.label); })
      .concat((A.EXTRA_STOPS || []).filter(function (e) { return e[1] !== "air" && /night/i.test(e[2]) && chs.indexOf(e[1]) >= 0 && A.PLACES[e[0]]; }).map(function (e) { return A.PLACES[e[0]][2]; })));
    var nights = segs.reduce(function (a, s) { return a + s.n; }, 0);
    var chNights = chs.map(function (id) { var c = A.chapter(id); return { id: id, name: c ? c.short || c.name : id, n: segs.filter(function (s) { return s.ch === id; }).reduce(function (a, s) { return a + s.n; }, 0) }; }).filter(function (c) { return c.n > 0; });
    var stays = segs.filter(function (s) { return s.n > 0; }).slice().sort(function (a, b) { return b.n - a.n || a.from.localeCompare(b.from); }).slice(0, 3).map(function (s) {
      var it = s.item ? A.item(s.item) : null;
      return { name: it ? A.str(it.title) : A.str(s.label), where: A.str(s.label), n: s.n, ch: s.ch, when: A.span(s.from, s.to) };
    });
    // days and stops of the plan
    var days = A.planDays().filter(function (d) { return d.date <= W.cut; }), nStops = 0, busy = null;
    days.forEach(function (d) {
      var k = d.stops.filter(function (s, i) { return A.isPlace(d, i, null); }).length;
      nStops += k;
      if (!busy || k > busy.k) busy = { d: d, k: k };
    });
    var fav = lsGet(FAVK, {}), favs = Object.keys(fav).map(function (k) { return fav[k]; }).filter(function (f) { return f.date <= W.cut; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var dayN = W.before ? 0 : W.full ? W.P.N + 1 : W.P.day + 1;
    return { W: W, T: T, title: A.str(T.name) || "Our trip", flights: F, km: km, hrs: hrs, est: est, longest: longest, countries: countries, cities: cities, nights: nights,
      chNights: chNights, stays: stays, chs: chs, days: days, nStops: nStops, busy: busy && busy.k ? busy : null, favs: favs, dayN: dayN, money: money(), pics: picsNow(days) };
  }
  /* shared expenses, each currency on its own like the Split tab; A$ only where the entry itself saved a rate */
  function money() {
    var ex = A.spAll().filter(function (e) { return e.kind === "exp" && !e.open && A.num(e.orig, 0) > 0; });
    var by = {}, cats = {}, allConv = ex.length > 0, aud = 0, paid = {}, paidN = {};
    function conv(e) { var a = A.num(e.aud, 0); if (a > 0 && (e.cur || "AUD") !== "AUD") return a; if (!e.cur || e.cur === "AUD") return A.num(e.orig, 0); var r = A.num(e.rate, 0); return r > 0 ? A.num(e.orig, 0) / r : null; }
    ex.forEach(function (e) {
      var c = e.cur || "AUD", a = A.num(e.orig, 0), x = by[c] || (by[c] = { cur: c, total: 0, n: 0, cats: {}, paid: {} }), v = conv(e), cat = e.cat || "Other";
      x.total += a; x.n++; x.cats[cat] = (x.cats[cat] || 0) + a; x.paid[e.paidBy] = (x.paid[e.paidBy] || 0) + a;
      paidN[e.paidBy] = (paidN[e.paidBy] || 0) + 1;
      if (v === null) allConv = false; else { aud += v; paid[e.paidBy] = (paid[e.paidBy] || 0) + v; }
      var ct = cats[cat] || (cats[cat] = { cat: cat, n: 0, aud: 0, by: {} }); ct.n++; ct.aud += v || 0; ct.by[c] = (ct.by[c] || 0) + a;
    });
    var curs = Object.keys(by).map(function (c) { return by[c]; }).sort(function (a, b) { return b.n - a.n || b.total - a.total; });
    var top = Object.keys(cats).map(function (k) { return cats[k]; }).sort(function (a, b) { return allConv ? b.aud - a.aud : b.n - a.n; }).slice(0, 3);
    var big = null;
    ex.forEach(function (e) {
      var v = conv(e), sc = allConv ? v : A.num(e.orig, 0) / by[e.cur || "AUD"].total;
      if (!big || sc > big.sc) big = { e: e, sc: sc, aud: v };
    });
    var who = null, me = A.MEID, ot = A.OTID;
    if (ex.length) {
      if (allConv) { var pm = paid[me] || 0, po = paid[ot] || 0; who = { id: pm >= po ? me : ot, pct: Math.round(100 * Math.max(pm, po) / Math.max(1, pm + po)), by: "value" }; }
      else { var nm = paidN[me] || 0, no = paidN[ot] || 0; who = { id: nm >= no ? me : ot, n: Math.max(nm, no), of: nm + no, by: "count" }; }
    }
    return { n: ex.length, curs: curs, top: top, big: big, who: who, allConv: allConv, aud: aud, bal: A.balWords(A.spBals()), own: A.spends().length };
  }
  function whoName(id) { return id === A.MEID ? A.ME : A.OTHER; }

  /* ---------- pictures: only what this phone has saved (pictures of stops it has opened, photos you attached, receipts) ---------- */
  function picsNow(days) {
    var stopPics = [], mine = [];
    days.forEach(function (d) {
      var G = A.guGet("wt-pg", A.stopsKey(d));
      d.stops.forEach(function (s, i) {
        if (!A.isPlace(d, i, null)) return;
        var src = "", M = A.stopMedia.peek ? A.stopMedia.peek(d, i) : null;
        if (M && M.from === "Wikipedia" && M.pics && M.pics[0]) src = M.pics[0].src;
        var inf = !src && G ? A.infoAt(G, i) : null;
        if (inf && inf.wiki) { var m = A.guGet("wt-wk", "m:" + inf.wiki), sm = A.guGet("wt-wk", "s:" + inf.wiki); src = (m && m[0]) || (sm && sm.img) || ""; }
        if (src) stopPics.push({ src: src, cap: A.str(s[1]), ch: d.ch });
      });
    });
    A.items().forEach(function (it) {
      (it.files || []).forEach(function (f) { if (/^image\//.test(A.str(f.type))) mine.push({ src: "_blob/" + f.id, cap: A.str(it.title), ch: it.ch, mine: true }); });
    });
    var rc = A.spAll().filter(function (e) { return e.rcpt; }).slice(0, 6).map(function (e) { return { rcpt: e.rcpt, cap: A.str(e.what), mine: true }; });
    // take turns: a stop, one of yours, a stop, so the collage mixes both
    var out = [], i = 0, j = 0, all = mine.concat(rc);
    while (out.length < 12 && (i < stopPics.length || j < all.length)) {
      if (i < stopPics.length) out.push(stopPics[i++]);
      if (j < all.length && out.length < 12) out.push(all[j++]);
    }
    return out;
  }
  function picSrc(p) {
    if (!p.rcpt) return Promise.resolve(p.src);
    return A.rcGetLocal(p.rcpt).then(function (d) { return d || ""; }, function () { return ""; });
  }

  /* ---------- the cards ---------- */
  function h() { return A.h.apply(null, arguments); }
  function inn(el, d) { el.classList.add("tw-in"); el.style.setProperty("--d", d + "ms"); return el; }
  /* a number that counts up when its card comes in */
  function num(n, fmt) { var s = h("b", { class: "tw-num" }, (fmt || nf)(n)); s._to = n; s._fmt = fmt || nf; return s; }
  function stat(n, label, d, fmt) { return inn(h("div", { class: "tw-stat" }, num(n, fmt), h("span", null, label)), d); }
  function kicker(t, d) { return inn(h("p", { class: "tw-k" }, t), d || 0); }
  function letters(t) {
    var i = 0;
    return h("h1", { class: "tw-title", "aria-label": t }, t.split(" ").map(function (w) {
      return h("span", { class: "tw-w", "aria-hidden": "true" }, w.split("").map(function (c) { return h("i", { style: "--i:" + (i++) }, c); }));
    }));
  }
  function datesText(F) {
    var T = F.T, a = A.pd(T.start), b = A.pd(T.end), MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return a.getDate() + " " + MO[a.getMonth()] + (a.getFullYear() !== b.getFullYear() ? " " + a.getFullYear() : "") + " to " + b.getDate() + " " + MO[b.getMonth()] + " " + b.getFullYear();
  }
  function cards(F) {
    var out = [];
    // 1. opening
    out.push({ k: "open", ms: 5200, el: [
      kicker(F.W.full ? "Our trip, wrapped" : F.W.before ? "The trip ahead" : "The story so far", 0),
      letters(F.title),
      inn(h("p", { class: "tw-sub" }, datesText(F)), 700),
      inn(h("p", { class: "tw-who" }, andJoin([A.ME, A.OTHER])), 900),
      inn(h("div", { class: "tw-stats" }, stat(F.W.before ? F.T && A.totalNights() : F.dayN, F.W.before ? "nights ahead" : F.W.full ? "days on the road" : "days so far", 1100),
        stat(F.countries.length, F.countries.length === 1 ? "country" : "countries", 1250)), 1100)] });
    // 2. globe
    if (F.flights.length) out.push({ k: "globe", ms: globeMs(F), el: [
      kicker(F.flights.length === 1 ? "One flight" : F.flights.length + " flights, in order", 0),
      h("div", { class: "tw-globe" }, h("canvas", { class: "tw-gc", "aria-label": "The route on a globe" })),
      h("p", { class: "tw-leg", "aria-live": "off" }, h("b"), h("span"))] });
    // 3. distance
    if (F.flights.length) {
      var lp = F.longest, laps = F.km / EARTH, moon = 100 * F.km / MOON;
      out.push({ k: "km", ms: 7000, el: [
        kicker("In the air", 0),
        inn(h("div", { class: "tw-hero" }, num(F.km), h("span", null, F.W.before ? "kilometres to fly" : "kilometres flown")), 150),
        inn(h("div", { class: "tw-stats" }, stat(F.flights.length, F.flights.length === 1 ? "flight" : "flights", 450), stat(F.hrs, "hours in the air", 550)), 450),
        lp && lp.km ? inn(h("div", { class: "tw-line" }, h("small", null, "Longest flight"), h("b", null, lp.from + " to " + lp.to), h("span", null, nf(lp.km) + " km" + (lp.dur ? ", " + lp.dur : "") + (lp.carrier ? ", " + lp.carrier : ""))), 800) : null,
        inn(h("p", { class: "tw-fun" }, laps >= 1 ? laps.toFixed(1).replace(/\.0$/, "") + " times around the earth" : Math.round(laps * 100) + "% of the way around the earth",
          h("span", null, (moon >= 10 ? Math.round(moon) : moon.toFixed(1)) + "% of the way to the moon")), 1100)] });
    }
    // 4. places
    var NN = F.chNights.reduce(function (a, c) { return a + c.n; }, 0) || 1;
    out.push({ k: "places", ms: 7500, el: [
      kicker("Where we slept", 0),
      inn(h("div", { class: "tw-stats three" }, stat(F.countries.length, F.countries.length === 1 ? "country" : "countries", 150), stat(F.cities.length, F.cities.length === 1 ? "city" : "cities", 250), stat(F.nights, F.nights === 1 ? "night" : "nights", 350)), 150),
      inn(h("div", { class: "tw-bar", "aria-hidden": "true" }, F.chNights.map(function (c, i) { return h("i", { "data-ch": c.id, style: "flex:" + c.n + ";--i:" + i }, barName(c, c.n / NN * 330)); })), 550),
      inn(h("p", { class: "tw-small" }, andJoin(F.countries)), 650),
      F.stays.length ? inn(h("div", { class: "tw-list" }, h("small", null, "Most nights"), F.stays.map(function (s) {
        return h("div", { class: "tw-row", "data-ch": s.ch }, h("i"), h("span", null, h("b", null, s.name), h("em", null, s.where + ", " + s.when)), h("strong", null, A.plural(s.n, "night", "nights")));
      })), 850) : null] });
    // 5. days
    if (F.days.length) {
      var b = F.busy;
      out.push({ k: "days", ms: 7500, el: [
        kicker("Day by day", 0),
        inn(h("div", { class: "tw-stats" }, stat(F.nStops, F.W.before ? "stops planned" : "stops visited", 150), stat(F.days.length, F.days.length === 1 ? "planned day" : "planned days", 250)), 150),
        b ? inn(h("div", { class: "tw-line", "data-ch": b.d.ch }, h("small", null, "Busiest day"), h("b", null, A.fd(b.d.date) + ", " + b.d.city), h("span", null, b.k + " stops: " + b.d.stops.filter(function (s, i) { return A.isPlace(b.d, i, null); }).slice(0, 4).map(function (s) { return s[1]; }).join(", ") + (b.k > 4 ? " and more" : ""))), 500) : null,
        F.favs.length ? inn(h("div", { class: "tw-list" }, h("small", null, F.favs.length === 1 ? "Our favourite" : "Our favourites"), F.favs.slice(0, 4).map(function (f) {
          return h("div", { class: "tw-row", "data-ch": f.ch || "trip" }, A.ic("heart", "tw-hrt"), h("span", null, h("b", null, f.name), h("em", null, f.city + ", " + A.fds(f.date))));
        })), 850) : inn(h("p", { class: "tw-small" }, "Tip: tap the heart on a stop to keep it here as a favourite."), 850)] });
    }
    // 6. money
    var M = F.money;
    if (M.n) out.push({ k: "money", ms: 8500, el: [
      kicker("Shared spending", 0),
      inn(h("div", { class: "tw-curs" }, M.curs.slice(0, 4).map(function (c, i) {
        var ks = Object.keys(c.cats).sort(function (a, b) { return c.cats[b] - c.cats[a]; });
        return inn(h("div", { class: "tw-cur" }, h("b", { class: "tw-amt" }, num(c.total, function (n) { return A.spAmt(Math.round(n), c.cur); })), h("span", null, A.plural(c.n, "expense", "expenses")),
          h("div", { class: "tw-cats", "aria-hidden": "true" }, ks.map(function (k, j) { return h("i", { class: "c" + Math.min(j, 4), style: "flex:" + c.cats[k] }); }))), 150 + i * 120);
      })), 150),
      M.allConv && M.curs.length > 1 ? inn(h("p", { class: "tw-small" }, "About A$" + nf(M.aud) + " in all, at the rates saved with each expense"), 600) : null,
      M.top.length ? inn(h("div", { class: "tw-tops" }, h("small", null, "Top categories"), M.top.map(function (t, i) {
        return h("span", { class: "c" + i }, h("b", null, t.cat), M.allConv ? " about A$" + nf(t.aud) : " " + A.plural(t.n, "expense", "expenses"));
      })), 750) : null,
      M.big ? inn(h("div", { class: "tw-line" }, h("small", null, "Biggest single expense"), h("b", null, A.str(M.big.e.what) || "An expense"), h("span", null, A.spAmt(M.big.e.orig, M.big.e.cur || "AUD") +
        (M.big.aud && (M.big.e.cur || "AUD") !== "AUD" ? " (about A$" + nf(M.big.aud) + ")" : "") + ", paid by " + whoName(M.big.e.paidBy) + (M.big.e.date ? ", " + A.fds(M.big.e.date) : ""))), 950) : null,
      M.who ? inn(h("p", { class: "tw-fun" }, M.who.by === "value" ? whoName(M.who.id) + " paid " + M.who.pct + "% of it" : whoName(M.who.id) + " picked up " + M.who.n + " of " + M.who.of + " bills",
        h("span", null, M.bal ? M.bal + " right now." : "All square right now.")), 1150) : null] });
    // 7. pictures
    out.push({ k: "pics", ms: 8000, el: [kicker("Pictures", 0), picGrid(F)] });
    // 8. closing
    out.push({ k: "close", ms: 0, el: [
      kicker(F.title, 0),
      letters(F.W.full ? "See you on the next one" : F.W.before ? "See you out there" : "More to come"),
      inn(h("p", { class: "tw-sub" }, F.W.full ? nf(F.km) + " km, " + A.plural(F.countries.length, "country", "countries") + " and " + A.plural(F.nights, "night", "nights") + " away." : F.W.before ? "Have a wonderful trip." : "Day " + F.dayN + " of " + (F.W.P.N + 1) + ". The rest of the story is still ahead."), 900),
      inn(h("div", { class: "tw-acts" },
        h("button", { type: "button", class: "tw-btn main", "data-act": "share" }, A.ic("share"), "Share this card"),
        h("button", { type: "button", class: "tw-btn", "data-act": "all" }, A.ic("list"), "Share all as one picture"),
        h("button", { type: "button", class: "tw-btn", "data-act": "again" }, A.ic("refresh"), "Watch again")), 1200)] });
    return out;
  }
  /* a region's name on the nights bar when it fits, else its short code */
  var CODE = { korea: "KR", japan: "JP", sa: "ZA", europe: "EU", bali: "ID", vietnam: "VN" };
  function barName(c, px) { return px > c.name.length * 7.6 + 18 ? c.name : px > 30 ? CODE[c.id] || "" : ""; }
  function picGrid(F) {
    var P = F.pics;
    if (!P.length) {
      // no saved pictures yet: the places themselves, as a collage of names in their country colours
      return h("div", { class: "tw-names" }, F.cities.slice(0, 14).map(function (c, i) {
        var seg = A.segments().filter(function (s) { return s.label === c; })[0], ch = seg ? seg.ch : F.chs[i % Math.max(1, F.chs.length)] || "trip";
        return inn(h("span", { "data-ch": ch, style: "--r:" + ((i * 37) % 9 - 4) + "deg" }, c), 120 + i * 70);
      }));
    }
    return h("div", { class: "tw-pics n" + Math.min(P.length, 9) }, P.slice(0, 9).map(function (p, i) {
      var img = h("img", { alt: p.cap, decoding: "async" });
      img.addEventListener("error", function () { fig.classList.add("bad"); });
      picSrc(p).then(function (s) { if (s) img.src = s; else fig.classList.add("bad"); });
      var fig = inn(h("figure", { class: "tw-pic", "data-ch": p.ch || "trip", style: "--r:" + ((i * 53) % 7 - 3) + "deg" }, img, h("figcaption", null, p.cap)), 120 + i * 90);
      return fig;
    }));
  }

  /* ---------- the globe: the route drawn flight by flight while the globe turns ---------- */
  function globeMs(F) { return Math.round(Math.min(15000, Math.max(6500, F.flights.length * 1100 + 2600))); }
  var GW = null;
  function globeWorld() {
    if (GW) return Promise.resolve(GW);
    return A.mapLoad().then(function (w) {
      var lo = { countries: w.lo.countries.map(rewind), borders: w.lo.borders }, vis = {};
      lo.countries.forEach(function (f) { var ch = A.VISITED[f.id]; if (ch && ch !== "home") (vis[ch] = vis[ch] || []).push(f); });
      GW = { land: { type: "FeatureCollection", features: lo.countries }, borders: lo.borders, vis: vis, grat: d3.geoGraticule10() };
      return GW;
    });
  }
  /* the lighter world copy thins a few tiny islands down to slivers that d3 reads as inside out, so on a globe they would
     cover the whole sphere: those slivers are left out */
  function rewind(f) {
    var g = f.geometry; if (!g || g.type !== "Polygon" && g.type !== "MultiPolygon") return f;
    var ok = function (poly) { return d3.geoArea({ type: "Polygon", coordinates: poly }) <= 2 * Math.PI; };
    if (g.type === "Polygon") return ok(g.coordinates) ? f : { type: "Feature", id: f.id, properties: f.properties, geometry: { type: "MultiPolygon", coordinates: [] } };
    var keep = g.coordinates.filter(ok);
    return keep.length === g.coordinates.length ? f : { type: "Feature", id: f.id, properties: f.properties, geometry: { type: "MultiPolygon", coordinates: keep } };
  }
  function arc(f, t) {
    var ip = d3.geoInterpolate(f.a, f.b), n = Math.max(2, Math.ceil(48 * t)), pts = [];
    for (var i = 0; i <= n; i++) pts.push(ip(t * i / n));
    return pts;
  }
  /* one frame: legs[0..k-1] whole, leg k up to t, the globe facing rot */
  function globeFrame(ctx, W, H, G, F, rot, upto, opt) {
    opt = opt || {};
    var R = Math.min(W, H) * (opt.r || 0.43), cx = W / 2, cy = opt.cy || H / 2, s = opt.s || 1;
    var proj = d3.geoOrthographic().scale(R).translate([cx, cy]).rotate(rot).clipAngle(90).precision(0.6), path = d3.geoPath(proj, ctx);
    if (!opt.keep) ctx.clearRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.12);
    glow.addColorStop(0, "rgba(120,170,255,.22)"); glow.addColorStop(1, "rgba(120,170,255,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, 7); ctx.fill();
    var sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    sea.addColorStop(0, "#1B4170"); sea.addColorStop(1, "#071322");
    ctx.fillStyle = sea; ctx.beginPath(); path({ type: "Sphere" }); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.lineWidth = s; ctx.beginPath(); path(G.grat); ctx.stroke();
    ctx.fillStyle = "rgba(214,228,245,.24)"; ctx.beginPath(); path(G.land); ctx.fill();
    Object.keys(G.vis).forEach(function (ch) {
      if (opt.chs && opt.chs.indexOf(ch) < 0) return; // so far: only the countries we have been to
      ctx.fillStyle = CH_COL[ch] || "#8E8E93"; ctx.globalAlpha = 0.85; ctx.beginPath(); path({ type: "FeatureCollection", features: G.vis[ch] }); ctx.fill(); });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 0.6 * s; ctx.beginPath(); path(G.borders); ctx.stroke();
    var front = [-rot[0], -rot[1]], head = null, k = Math.floor(upto), t = upto - k;
    function seen(p) { return d3.geoDistance(p, front) < Math.PI / 2 - 0.02; }
    var lines = [];
    for (var i = 0; i < F.length && i <= k; i++) {
      var f = F[i]; if (!f.a || !f.b) continue;
      var part = i < k ? 1 : t; if (part <= 0) continue;
      var pts = arc(f, part); lines.push(pts); if (i === k || (i === F.length - 1 && part === 1)) head = pts[pts.length - 1];
    }
    if (lines.length) {
      var ml = { type: "MultiLineString", coordinates: lines };
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255,214,120,.28)"; ctx.lineWidth = 7 * s; ctx.beginPath(); path(ml); ctx.stroke();
      ctx.strokeStyle = "#FFE3A3"; ctx.lineWidth = 2.4 * s; ctx.beginPath(); path(ml); ctx.stroke();
    }
    var dots = {};
    for (var j = 0; j < F.length && j <= k; j++) { if (F[j].a) dots[F[j].from] = F[j].a; if (F[j].b && (j < k || t >= 0.999)) dots[F[j].to] = F[j].b; }
    ctx.fillStyle = "#fff";
    Object.keys(dots).forEach(function (c) { var p = dots[c]; if (!seen(p)) return; var xy = proj(p); ctx.beginPath(); ctx.arc(xy[0], xy[1], 3.2 * s, 0, 7); ctx.fill(); });
    if (head && seen(head) && !opt.noHead) {
      var hx = proj(head);
      ctx.fillStyle = "rgba(255,227,163,.35)"; ctx.beginPath(); ctx.arc(hx[0], hx[1], 11 * s, 0, 7); ctx.fill();
      ctx.fillStyle = "#FFE3A3"; ctx.beginPath(); ctx.arc(hx[0], hx[1], 5 * s, 0, 7); ctx.fill();
    }
    // a soft light from the top left, so it reads as a ball
    var sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.05, cx, cy, R * 1.02);
    sh.addColorStop(0, "rgba(255,255,255,.07)"); sh.addColorStop(0.55, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.4)");
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  }
  /* the way to turn the globe so most of the route's places face you (for still pictures) */
  function bestRot(F) {
    var pts = []; F.forEach(function (f) { if (f.a) pts.push(f.a); if (f.b) pts.push(f.b); });
    if (!pts.length) return [-120, -10];
    var best = null;
    for (var lon = -180; lon < 180; lon += 10) {
      var n = 0, c = [lon, 10]; pts.forEach(function (p) { if (d3.geoDistance(p, c) < Math.PI / 2 - 0.15) n++; });
      if (!best || n > best.n) best = { n: n, lon: lon };
    }
    var vis = pts.filter(function (p) { return d3.geoDistance(p, [best.lon, 10]) < Math.PI / 2 - 0.15; });
    var lat = vis.reduce(function (a, p) { return a + p[1]; }, 0) / Math.max(1, vis.length);
    return [-best.lon, -Math.max(-35, Math.min(35, lat * 0.6))];
  }
  function globeRun(card, F, ms) {
    var cv = card.querySelector(".tw-gc"), box = cv.parentNode, leg = card.querySelector(".tw-leg"), alive = true, raf = 0;
    var Fl = F.flights.filter(function (f) { return f.a && f.b; });
    var stop = function () { alive = false; cancelAnimationFrame(raf); };
    globeWorld().then(function (G) {
      if (!alive) return;
      var W = box.clientWidth, H = box.clientHeight; cv.width = W * DPR; cv.height = H * DPR;
      var ctx = cv.getContext("2d"); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      box.classList.add("on");
      if (CALM() || !Fl.length) { globeFrame(ctx, W, H, G, Fl, bestRot(Fl), Fl.length, { noHead: true, chs: F.chs }); label(Fl.length - 1, 1); return; }
      var draw = Math.max(4000, ms - 2600), center = Fl[0].a.slice(), t0 = 0, last = -1;
      function label(i, t) {
        if (i === last || !leg) return; last = i;
        var f = Fl[Math.max(0, i)]; if (!f) return;
        leg.firstChild.textContent = f.from + " to " + f.to; leg.lastChild.textContent = f.fromName + " to " + f.toName + (f.date ? ", " + A.fds(f.date) : "");
        leg.classList.remove("pop"); void leg.offsetWidth; leg.classList.add("pop");
      }
      function frame(now) {
        if (!alive) return;
        if (!t0) t0 = now;
        if (card._paused) { t0 += 16; raf = requestAnimationFrame(frame); return; }
        var p = Math.min(1, (now - t0) / draw), e = p * Fl.length, k = Math.min(Fl.length - 1, Math.floor(e)), t = p >= 1 ? 1 : e - k;
        var f = Fl[k], ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        // the globe turns to keep the plane in view, looking a little ahead along the flight
        var target = d3.geoInterpolate(f.a, f.b)(Math.min(1, ease * 0.6 + 0.4));
        center = d3.geoInterpolate(center, target)(0.09);
        globeFrame(ctx, W, H, G, Fl, [-center[0], -center[1] * 0.7], k + ease, { chs: F.chs });
        label(k, ease);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    }, function () { box.classList.add("on", "fail"); });
    return stop;
  }

  /* ---------- the story itself ---------- */
  var ST = null;
  TW.open = function (startAt) {
    if (!A || ST) return;
    var F = facts(), C = cards(F);
    var bars = h("div", { class: "tw-bars", "aria-hidden": "true" }, C.map(function () { return h("i", null, h("i")); }));
    var deck = h("div", { class: "tw-deck" });
    var secs = C.map(function (c, i) {
      var s = h("section", { class: "tw-card k-" + c.k, "aria-roledescription": "card", "aria-label": (i + 1) + " of " + C.length, style: "--a:" + THEME[c.k][0] + ";--b:" + THEME[c.k][1] }, h("div", { class: "tw-body" }, c.el));
      deck.appendChild(s); return s;
    });
    var shareB = h("button", { type: "button", class: "tw-share", "data-act": "share", "aria-label": "Share this card" }, A.ic("share"), h("span", null, "Share"));
    var top = h("div", { class: "tw-top" }, h("span", { class: "tw-brand" }, A.ic("gift"), F.W.label ? "Trip Wrapped · " + F.W.label : "Trip Wrapped"),
      h("button", { type: "button", class: "tw-x", "data-act": "close", "aria-label": "Close" }, A.ic("x")));
    var stage = h("div", { class: "tw-stage" }, deck, bars, top, shareB);
    var dlg = h("dialog", { class: "tw", "aria-label": "Trip Wrapped" }, stage);
    if (CALM()) dlg.classList.add("calm");
    ST = { F: F, C: C, secs: secs, i: -1, dlg: dlg, stage: stage, bars: bars, t: 0, last: 0, paused: false, stopFx: null, raf: 0 };
    dlg._close = close;
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") go(ST.i + 1); else if (e.key === "ArrowLeft") go(ST.i - 1);
      else if (e.key === " " && !(e.target.closest && e.target.closest("button"))) { e.preventDefault(); ST.paused = !ST.paused; }
    });
    stage.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-act]"); if (!b) return;
      var a = b.getAttribute("data-act");
      if (a === "close") close(); else if (a === "share") shareCard(ST.i); else if (a === "all") shareAll(); else if (a === "again") go(0);
    });
    gestures(stage);
    stage.setAttribute("tabindex", "-1");
    document.body.appendChild(dlg); dlg.showModal(); stage.focus({ preventScroll: true });
    document.addEventListener("visibilitychange", onVis);
    if (!CALM()) globeWorld().catch(function () {}); // d3 and the world map load while the first card plays
    go(Math.max(0, Math.min(C.length - 1, startAt || 0)));
    ST.raf = requestAnimationFrame(tick);
  };
  function onVis() { if (ST && document.visibilityState !== "visible") ST.paused = true; else if (ST) ST.paused = false; }
  function go(i) {
    if (!ST) return;
    if (i < 0) i = 0;
    if (i >= ST.C.length) { close(); return; }
    var prev = ST.secs[ST.i], next = ST.secs[i], fwd = i >= ST.i;
    if (ST.stopFx) { ST.stopFx(); ST.stopFx = null; }
    if (prev && prev !== next) { prev.classList.remove("on", "back"); prev.classList.add(fwd ? "gone" : "gone-r"); setTimeout(function () { prev.classList.remove("gone", "gone-r"); }, 450); }
    ST.i = i; ST.t = 0; ST.last = 0;
    next.classList.remove("on"); void next.offsetWidth; next.classList.add("on");
    next.setAttribute("aria-current", "true"); if (prev && prev !== next) prev.removeAttribute("aria-current");
    ST.dlg.setAttribute("data-k", ST.C[i].k);
    Array.prototype.forEach.call(ST.bars.children, function (b, j) { b.firstChild.style.transform = "scaleX(" + (j < i ? 1 : 0) + ")"; });
    countUp(next);
    if (ST.C[i].k === "globe") { next._paused = false; ST.stopFx = globeRun(next, ST.F, ST.C[i].ms); }
  }
  function tick(now) {
    if (!ST) return;
    var dt = ST.last ? Math.min(100, now - ST.last) : 0; ST.last = now;
    var c = ST.C[ST.i], sec = ST.secs[ST.i], held = ST.paused || ST.hold;
    if (sec) sec._paused = held;
    if (c && c.ms && !held) {
      ST.t += dt;
      var p = Math.min(1, ST.t / c.ms);
      ST.bars.children[ST.i].firstChild.style.transform = "scaleX(" + p.toFixed(4) + ")";
      if (p >= 1) go(ST.i + 1);
    } else if (c && !c.ms) ST.bars.children[ST.i].firstChild.style.transform = "scaleX(1)";
    ST.raf = requestAnimationFrame(tick);
  }
  function countUp(sec) {
    var els = sec.querySelectorAll(".tw-num");
    Array.prototype.forEach.call(els, function (el) {
      if (CALM() || !(el._to > 0)) { el.textContent = el._fmt(el._to || 0); return; }
      var t0 = 0, dur = 1100, delay = 250;
      el.textContent = el._fmt(0);
      function f(now) {
        if (!t0) t0 = now;
        var p = Math.max(0, Math.min(1, (now - t0 - delay) / dur)), e = 1 - Math.pow(1 - p, 3);
        el.textContent = el._fmt(el._to * e);
        if (p < 1 && sec.classList.contains("on")) requestAnimationFrame(f); else el.textContent = el._fmt(el._to);
      }
      requestAnimationFrame(f);
    });
  }
  function close() {
    if (!ST) return;
    var s = ST; ST = null;
    if (s.stopFx) s.stopFx();
    cancelAnimationFrame(s.raf);
    document.removeEventListener("visibilitychange", onVis);
    if (!CALM()) {
      s.stage.style.transition = "transform .26s cubic-bezier(.4, 0, 1, 1), opacity .26s ease";
      s.stage.style.transform = "translateY(" + Math.round(window.innerHeight * 0.5) + "px) scale(.94)"; s.stage.style.opacity = "0";
    }
    setTimeout(function () { if (s.dlg.open) s.dlg.close(); s.dlg.remove(); }, CALM() ? 0 : 260);
  }
  TW.close = close;
  /* tap the left side to go back, anywhere else for the next card; hold to pause; swipe sideways to move, swipe down to close */
  function gestures(stage) {
    var g = null;
    stage.addEventListener("pointerdown", function (e) {
      if (!ST || (e.target.closest && e.target.closest("button, a"))) return;
      g = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, dx: 0, dy: 0, mode: "" };
      ST.hold = true;
    });
    stage.addEventListener("pointermove", function (e) {
      if (!g || e.pointerId !== g.id) return;
      g.dx = e.clientX - g.x; g.dy = e.clientY - g.y;
      if (!g.mode && Math.abs(g.dy) > 12 && g.dy > Math.abs(g.dx)) g.mode = "down";
      else if (!g.mode && Math.abs(g.dx) > 12) g.mode = "side";
      if (g.mode === "down") { var y = Math.max(0, g.dy); stage.style.transform = "translateY(" + y + "px) scale(" + (1 - Math.min(0.08, y / 3000)) + ")"; stage.style.opacity = String(1 - Math.min(0.5, y / 900)); }
    });
    function end(e) {
      if (!g || !ST) { g = null; return; }
      var G0 = g; g = null; ST.hold = false;
      if (G0.mode === "down") {
        if (G0.dy > 110) { close(); return; }
        stage.classList.add("snap"); stage.style.transform = ""; stage.style.opacity = "";
        setTimeout(function () { stage.classList.remove("snap"); }, 260);
        return;
      }
      if (G0.mode === "side") { if (G0.dx < -40) go(ST.i + 1); else if (G0.dx > 40) go(ST.i - 1); return; }
      if (e.type === "pointercancel" || Date.now() - G0.t > 350) return; // a long press only paused
      var r = stage.getBoundingClientRect();
      if (G0.x - r.left < r.width * 0.3) go(ST.i - 1); else go(ST.i + 1);
    }
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  /* ---------- Today: a card from the trip's last day on ---------- */
  TW.todayCard = function () {
    var W = when(); if (!W.full) return null;
    var F = { km: 0, n: 0 };
    try { flights(W.cut).forEach(function (f) { F.km += f.km; F.n++; }); } catch (e) { /* the card still opens the story */ }
    var el = h("section", { class: "tw-tc", "data-anchor": "wrapped" },
      h("span", { class: "tw-tc-k" }, A.ic("gift"), "Trip Wrapped"),
      h("h2", null, W.P.day > W.P.N ? "Our trip, wrapped" : "The last day. Here's the trip"),
      h("p", null, A.plural(W.P.N + 1, "day", "days") + (F.km ? ", " + nf(F.km) + " km flown" : "") + ". Tap to watch it again as a story."),
      h("span", { class: "tw-tc-go" }, A.ic("playi"), "Play"));
    el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
    el.addEventListener("click", function () { TW.open(); });
    el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); TW.open(); } });
    return el;
  };

  /* ---------- Share: each card drawn again as a picture (1080 x 1920) on the phone ---------- */
  var CW = 1080, CH = 1920, FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", Helvetica, Arial, sans-serif';
  function font(c, size, w) { c.font = (w || 600) + " " + size + "px " + FONT; }
  function wrap(c, text, x, y, maxW, lh, max) {
    var words = String(text).split(" "), line = "", n = 0;
    for (var i = 0; i < words.length; i++) {
      var tst = line ? line + " " + words[i] : words[i];
      if (c.measureText(tst).width > maxW && line) {
        if (max && n === max - 1) { while (c.measureText(line + "…").width > maxW && line.length) line = line.slice(0, -1); c.fillText(line + "…", x, y); return y + lh; }
        c.fillText(line, x, y); y += lh; n++; line = words[i];
      } else line = tst;
    }
    if (line) { c.fillText(line, x, y); y += lh; }
    return y;
  }
  function fit(c, text, maxW, size, w) { font(c, size, w); while (c.measureText(text).width > maxW && size > 30) { size -= 4; font(c, size, w); } return size; }
  function rr(c, x, y, w, hh, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r); c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function bg(c, k) {
    var th = THEME[k];
    c.fillStyle = "#0B1220"; c.fillRect(0, 0, CW, CH);
    [[th[0], 0.15, 0.12, 1.0], [th[1], 0.95, 0.85, 0.9]].forEach(function (g) {
      var r = c.createRadialGradient(CW * g[1], CH * g[2], 0, CW * g[1], CH * g[2], CH * 0.62 * g[3]);
      r.addColorStop(0, g[0]); r.addColorStop(1, "rgba(11,18,32,0)");
      c.globalAlpha = 0.75; c.fillStyle = r; c.fillRect(0, 0, CW, CH); c.globalAlpha = 1;
    });
  }
  function frameText(c, F) {
    c.fillStyle = "rgba(255,255,255,.75)"; font(c, 34, 700); c.textAlign = "left";
    c.fillText(("Trip Wrapped" + (F.W.label ? " · " + F.W.label : "")).toUpperCase(), 80, 130);
    c.fillStyle = "rgba(255,255,255,.6)"; font(c, 32, 500);
    c.fillText(F.title + ", " + datesText(F), 80, CH - 90);
  }
  function kick(c, t, y) { c.fillStyle = "rgba(255,255,255,.72)"; font(c, 40, 600); c.fillText(t, 80, y); return y + 70; }
  function big(c, v, label, x, y, size) {
    c.fillStyle = "#fff"; font(c, size || 150, 800); c.fillText(v, x, y);
    c.fillStyle = "rgba(255,255,255,.75)"; font(c, 40, 500); c.fillText(label, x, y + 62);
  }
  function lineBox(c, small, b, sub, y, ch) {
    c.fillStyle = "rgba(255,255,255,.10)"; rr(c, 70, y, CW - 140, 230, 40); c.fill();
    if (ch) { c.fillStyle = CH_COL[ch] || "#fff"; rr(c, 70, y, 12, 230, 6); c.fill(); }
    c.fillStyle = "rgba(255,255,255,.65)"; font(c, 32, 600); c.fillText(small.toUpperCase(), 110, y + 62);
    c.fillStyle = "#fff"; font(c, 50, 700); wrap(c, b, 110, y + 128, CW - 220, 56, 1);
    c.fillStyle = "rgba(255,255,255,.78)"; font(c, 36, 500); wrap(c, sub, 110, y + 186, CW - 220, 44, 1);
    return y + 270;
  }
  function loadImg(src) {
    return new Promise(function (res) {
      if (!src) { res(null); return; }
      var im = new Image();
      if (!/^(data:|_blob\/|blob:)/.test(src) && new URL(src, location.href).origin !== location.origin) im.crossOrigin = "anonymous";
      im.onload = function () { res(im); }; im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  function cover(c, im, x, y, w, hh) {
    var r = Math.max(w / im.naturalWidth, hh / im.naturalHeight), sw = w / r, sh = hh / r;
    c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, hh);
  }
  function drawCard(k, F) {
    var cv = document.createElement("canvas"); cv.width = CW; cv.height = CH;
    var c = cv.getContext("2d"), M = F.money, y;
    bg(c, k); c.textAlign = "left"; c.textBaseline = "alphabetic";
    var done = Promise.resolve();
    if (k === "open") {
      y = 620; c.fillStyle = "#fff"; fit(c, F.title, CW - 160, 150, 800); y = wrap(c, F.title, 80, y, CW - 160, 160, 3);
      c.fillStyle = "rgba(255,255,255,.85)"; font(c, 50, 600); c.fillText(datesText(F), 80, y + 30);
      c.fillStyle = "rgba(255,255,255,.7)"; font(c, 46, 500); c.fillText(andJoin([A.ME, A.OTHER]), 80, y + 100);
      big(c, nf(F.W.before ? A.totalNights() : F.dayN), F.W.before ? "nights ahead" : F.W.full ? "days on the road" : "days so far", 80, 1450, 140);
      big(c, nf(F.countries.length), F.countries.length === 1 ? "country" : "countries", 580, 1450, 140);
    } else if (k === "globe") {
      kick(c, F.flights.length + " flights, in order", 260);
      done = globeWorld().then(function (G) {
        var Fl = F.flights.filter(function (f) { return f.a && f.b; });
        c.save(); c.translate(0, 300);
        globeFrame(c, CW, 1100, G, Fl, bestRot(Fl), Fl.length, { noHead: true, s: 2.2, r: 0.42, keep: true, chs: F.chs });
        c.restore();
        c.fillStyle = "#fff"; font(c, 44, 700);
        wrap(c, uniq(Fl.map(function (f) { return f.from; }).concat(Fl.length ? [Fl[Fl.length - 1].to] : [])).join("  ·  "), 80, 1520, CW - 160, 60, 4);
      }, function () {});
    } else if (k === "km") {
      kick(c, "In the air", 260);
      big(c, nf(F.km), F.W.before ? "kilometres to fly" : "kilometres flown", 80, 520, fit(c, nf(F.km), CW - 160, 190, 800));
      big(c, nf(F.flights.length), F.flights.length === 1 ? "flight" : "flights", 80, 820, 110);
      big(c, nf(F.hrs), "hours in the air", 560, 820, 110);
      y = 1000;
      if (F.longest && F.longest.km) y = lineBox(c, "Longest flight", F.longest.from + " to " + F.longest.to, nf(F.longest.km) + " km" + (F.longest.dur ? ", " + F.longest.dur : ""), y);
      var laps = F.km / EARTH, moon = 100 * F.km / MOON;
      c.fillStyle = "#fff"; font(c, 62, 800); y = wrap(c, laps >= 1 ? laps.toFixed(1).replace(/\.0$/, "") + " times around the earth" : Math.round(laps * 100) + "% of the way around the earth", 80, y + 70, CW - 160, 72);
      c.fillStyle = "rgba(255,255,255,.8)"; font(c, 46, 500); c.fillText((moon >= 10 ? Math.round(moon) : moon.toFixed(1)) + "% of the way to the moon", 80, y + 10);
    } else if (k === "places") {
      kick(c, "Where we slept", 260);
      big(c, nf(F.countries.length), F.countries.length === 1 ? "country" : "countries", 80, 480, 130);
      big(c, nf(F.cities.length), F.cities.length === 1 ? "city" : "cities", 420, 480, 130);
      big(c, nf(F.nights), F.nights === 1 ? "night" : "nights", 740, 480, 130);
      var NN = F.chNights.reduce(function (a, x) { return a + x.n; }, 0) || 1, x0 = 80;
      F.chNights.forEach(function (x) { var w = (CW - 160) * x.n / NN; c.fillStyle = CH_COL[x.id] || "#888"; c.fillRect(x0, 640, Math.max(2, w - 6), 70); font(c, 30, 700); var bn = c.measureText(x.name).width + 30 < w ? x.name : w > 70 ? CODE[x.id] || "" : ""; if (bn) { c.fillStyle = "#fff"; c.fillText(bn, x0 + 14, 686); } x0 += w; });
      c.fillStyle = "rgba(255,255,255,.8)"; font(c, 38, 500); y = wrap(c, andJoin(F.countries), 80, 790, CW - 160, 48, 2);
      y += 40;
      c.fillStyle = "rgba(255,255,255,.65)"; font(c, 32, 600); c.fillText("MOST NIGHTS", 80, y); y += 30;
      F.stays.forEach(function (s) {
        c.fillStyle = "rgba(255,255,255,.10)"; rr(c, 70, y, CW - 140, 170, 36); c.fill();
        c.fillStyle = CH_COL[s.ch] || "#fff"; c.beginPath(); c.arc(120, y + 85, 16, 0, 7); c.fill();
        c.fillStyle = "#fff"; font(c, 44, 700); wrap(c, s.name, 160, y + 75, CW - 480, 50, 1);
        c.fillStyle = "rgba(255,255,255,.7)"; font(c, 32, 500); wrap(c, s.where + ", " + s.when, 160, y + 125, CW - 480, 40, 1);
        c.fillStyle = "#fff"; font(c, 44, 800); c.textAlign = "right"; c.fillText(A.plural(s.n, "night", "nights"), CW - 110, y + 100); c.textAlign = "left";
        y += 190;
      });
    } else if (k === "days") {
      kick(c, "Day by day", 260);
      big(c, nf(F.nStops), F.W.before ? "stops planned" : "stops visited", 80, 500, 150);
      big(c, nf(F.days.length), F.days.length === 1 ? "planned day" : "planned days", 580, 500, 150);
      y = 680;
      if (F.busy) y = lineBox(c, "Busiest day", A.fd(F.busy.d.date) + ", " + F.busy.d.city, F.busy.k + " stops: " + F.busy.d.stops.filter(function (s, i) { return A.isPlace(F.busy.d, i, null); }).map(function (s) { return s[1]; }).join(", "), y, F.busy.d.ch);
      if (F.favs.length) {
        c.fillStyle = "rgba(255,255,255,.65)"; font(c, 32, 600); c.fillText(F.favs.length === 1 ? "OUR FAVOURITE" : "OUR FAVOURITES", 80, y + 40); y += 80;
        F.favs.slice(0, 5).forEach(function (f) {
          c.fillStyle = "#FF6B81"; font(c, 50, 700); c.fillText("♥", 80, y + 40);
          c.fillStyle = "#fff"; font(c, 46, 700); wrap(c, f.name, 150, y + 40, CW - 230, 50, 1);
          c.fillStyle = "rgba(255,255,255,.7)"; font(c, 32, 500); c.fillText(f.city + ", " + A.fds(f.date), 150, y + 88);
          y += 140;
        });
      }
    } else if (k === "money") {
      kick(c, "Shared spending", 260); y = 380;
      M.curs.slice(0, 4).forEach(function (cu) {
        var ks = Object.keys(cu.cats).sort(function (a, b) { return cu.cats[b] - cu.cats[a]; }), x0 = 80, cols = ["#fff", "rgba(255,255,255,.7)", "rgba(255,255,255,.5)", "rgba(255,255,255,.35)", "rgba(255,255,255,.22)"];
        c.fillStyle = "#fff"; fit(c, A.spAmt(Math.round(cu.total), cu.cur), CW - 460, 90, 800); c.fillText(A.spAmt(Math.round(cu.total), cu.cur), 80, y + 80);
        c.fillStyle = "rgba(255,255,255,.7)"; font(c, 34, 500); c.textAlign = "right"; c.fillText(A.plural(cu.n, "expense", "expenses"), CW - 80, y + 76); c.textAlign = "left";
        ks.forEach(function (kk, j) { var w = (CW - 160) * cu.cats[kk] / cu.total; c.fillStyle = cols[Math.min(j, 4)]; c.fillRect(x0, y + 108, Math.max(2, w - 4), 14); x0 += w; });
        y += 170;
      });
      if (M.top.length) {
        c.fillStyle = "rgba(255,255,255,.65)"; font(c, 32, 600); c.fillText("TOP CATEGORIES", 80, y + 30);
        c.fillStyle = "#fff"; font(c, 42, 600);
        wrap(c, M.top.map(function (t) { return t.cat + (M.allConv ? " A$" + nf(t.aud) : " (" + t.n + ")"); }).join(",  "), 80, y + 90, CW - 160, 52, 2); y += 160;
      }
      if (M.big) y = lineBox(c, "Biggest single expense", A.str(M.big.e.what) || "An expense", A.spAmt(M.big.e.orig, M.big.e.cur || "AUD") + ", paid by " + whoName(M.big.e.paidBy), y + 10);
      if (M.who) {
        c.fillStyle = "#fff"; font(c, 54, 800); y = wrap(c, M.who.by === "value" ? whoName(M.who.id) + " paid " + M.who.pct + "% of it" : whoName(M.who.id) + " picked up " + M.who.n + " of " + M.who.of + " bills", 80, y + 50, CW - 160, 62, 2);
        c.fillStyle = "rgba(255,255,255,.78)"; font(c, 38, 500); wrap(c, M.bal ? M.bal + " right now." : "All square right now.", 80, y + 10, CW - 160, 48, 3);
      }
    } else if (k === "pics") {
      kick(c, "Pictures", 260);
      var P = F.pics.slice(0, 9);
      if (!P.length) {
        y = 420;
        F.cities.slice(0, 12).forEach(function (n, i) { var seg = A.segments().filter(function (s) { return s.label === n; })[0]; c.fillStyle = CH_COL[seg ? seg.ch : F.chs[i % Math.max(1, F.chs.length)]] || "#fff"; font(c, 84, 800); c.fillText(n, 80 + (i % 2) * 60, y); y += 108; });
      } else {
        done = Promise.all(P.map(function (p) { return picSrc(p).then(loadImg); })).then(function (ims) {
          var ok = ims.map(function (im, i) { return im ? { im: im, p: P[i] } : null; }).filter(Boolean);
          var n = ok.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols), gw = CW - 160, gh = 1360, gap = 24;
          var w = (gw - gap * (cols - 1)) / cols, hh = Math.min(w * 1.3, (gh - gap * (rows - 1)) / Math.max(1, rows));
          ok.forEach(function (o, i) {
            var x = 80 + (i % cols) * (w + gap), yy = 340 + Math.floor(i / cols) * (hh + gap);
            c.save(); rr(c, x, yy, w, hh, 28); c.clip();
            try { cover(c, o.im, x, yy, w, hh); } catch (e) { /* a picture that can't be drawn is left out */ }
            var gr = c.createLinearGradient(0, yy + hh - 120, 0, yy + hh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.6)"); c.fillStyle = gr; c.fillRect(x, yy + hh - 120, w, 120);
            c.fillStyle = "#fff"; font(c, cols === 3 ? 26 : 32, 600); wrap(c, o.p.cap, x + 20, yy + hh - 24, w - 40, 30, 1);
            c.restore();
          });
          if (!n) { c.fillStyle = "rgba(255,255,255,.7)"; font(c, 44, 500); wrap(c, "The pictures stay in the app.", 80, 600, CW - 160, 56); }
        });
      }
    } else {
      y = 760; c.fillStyle = "#fff"; font(c, 130, 800);
      y = wrap(c, F.W.full ? "See you on the next one" : F.W.before ? "See you out there" : "More to come", 80, y, CW - 160, 140, 4);
      c.fillStyle = "rgba(255,255,255,.8)"; font(c, 46, 500);
      wrap(c, nf(F.km) + " km, " + A.plural(F.countries.length, "country", "countries") + " and " + A.plural(F.nights, "night", "nights") + " away.", 80, y + 40, CW - 160, 58);
    }
    return done.then(function () { frameText(c, F); return cv; });
  }
  function toFile(cv, name) {
    return new Promise(function (res, rej) {
      try { cv.toBlob(function (b) { if (b) res(new File([b], name, { type: "image/png" })); else rej(new Error("blob")); }, "image/png"); } catch (e) { rej(e); }
    });
  }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trip"; }
  function busy(on) { if (ST) ST.dlg.toggleAttribute("data-busy", on); }
  function shareCard(i) {
    if (!ST) return;
    var F = ST.F, k = ST.C[i].k; ST.paused = true; busy(true);
    drawCard(k, F).then(function (cv) { return toFile(cv, slug(F.title) + "-wrapped-" + (i + 1) + ".png"); })
      .then(function (f) { return A.shareFile(f); })
      .catch(function () { A.toast("That picture couldn't be made on this phone."); })
      .then(function () { busy(false); if (ST) ST.paused = false; });
  }
  /* every card in one tall picture, two across */
  function shareAll() {
    if (!ST) return;
    var F = ST.F, ks = ST.C.map(function (c) { return c.k; }); ST.paused = true; busy(true);
    A.toast("Making one picture of the whole story…");
    ks.reduce(function (p, k) { return p.then(function (out) { return drawCard(k, F).then(function (cv) { out.push(cv); return out; }); }); }, Promise.resolve([])).then(function (cvs) {
      var w = 540, hh = 960, gap = 24, pad = 40, head = 150, rows = Math.ceil(cvs.length / 2);
      var all = document.createElement("canvas"); all.width = pad * 2 + w * 2 + gap; all.height = head + pad + rows * hh + (rows - 1) * gap + pad;
      var c = all.getContext("2d");
      c.fillStyle = "#0B1220"; c.fillRect(0, 0, all.width, all.height);
      c.fillStyle = "#fff"; font(c, 56, 800); c.fillText(F.title, pad, 100);
      c.fillStyle = "rgba(255,255,255,.65)"; font(c, 30, 500); c.textAlign = "right"; c.fillText("Trip Wrapped" + (F.W.label ? " · " + F.W.label : ""), all.width - pad, 96); c.textAlign = "left";
      cvs.forEach(function (cv, i) {
        var x = pad + (i % 2) * (w + gap), y = head + pad + Math.floor(i / 2) * (hh + gap);
        c.save(); rr(c, x, y, w, hh, 30); c.clip(); c.drawImage(cv, x, y, w, hh); c.restore();
      });
      return toFile(all, slug(F.title) + "-wrapped.png");
    }).then(function (f) { return A.shareFile(f); })
      .catch(function () { A.toast("That picture couldn't be made on this phone."); })
      .then(function () { busy(false); if (ST) ST.paused = false; });
  }
  TW._drawCard = function (k) { return drawCard(k, facts()); }; // for checking the share pictures
  TW._facts = function () { return facts(); };
})();
