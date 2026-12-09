/* World Tour (EOY trip app). Trip facts live in data.js. Changes made in the app are stored in the
   artifact database: edits/<id> (status, ref, seats, note, amounts, files, done, settled)
   and added/<auto id> (spending and extra tasks). */
(function () {
  "use strict";
  var T = window.TRIP;
  /* Profile: Philipp's copy has none. Sam's copy (T.profile) covers only his part of the trip and ends in South Africa. */
  var PR = T.profile || null, ME = PR ? PR.me : "Philipp", OTHER = PR ? PR.other : "Sam", ENDS = PR ? PR.endText : null;
  var DAY = 86400000;
  var NAV = [["today", "Today", "sun"], ["trip", "Trip", "route"], ["wallet", "Wallet", "wallet"], ["tasks", "Tasks", "check2"], ["money", "Money", "coins"]];
  var VIEWS = ["today", "trip", "wallet", "tasks", "money", "info", "packing", "plan"];
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var STATUS = { paid: "Paid", payhotel: "Pay at hotel", tobook: "To book", maybe: "Maybe", decide: "To decide", free: "Free stay" };
  var KIND = { flight: "Flight", train: "Train", stay: "Stay", car: "Car", other: "Admin", cost: "Cost" };
  var KIND_IC = { flight: "plane", train: "train", stay: "bed", car: "car", other: "doc", cost: "doc" };
  var FILE_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", pdf: "application/pdf" };
  var CATS = ["Food", "Transport", "Activities", "Shopping", "Other"];
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    route: '<circle cx="6" cy="18.5" r="2.2"/><circle cx="18" cy="5.5" r="2.2"/><path d="M8.2 18.5H15a3.3 3.3 0 0 0 0-6.6H9a3.3 3.3 0 0 1 0-6.6h6.8"/>',
    ticket: '<path d="M4 6.5h16v3.2a2.3 2.3 0 0 0 0 4.6v3.2H4v-3.2a2.3 2.3 0 0 0 0-4.6z"/><path d="M14.5 6.5v11" stroke-dasharray="1.6 2.2"/>',
    coins: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
    check2: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8 12.3 2.8 2.8L16.5 9"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/>',
    plane: '<path class="f" d="M21 15.6v-1.8l-7.6-4.7V3.9a1.4 1.4 0 0 0-2.8 0v5.2L3 13.8v1.8l7.6-2.4v5.1l-2 1.5V21l3.4-1 3.4 1v-1.2l-2-1.5v-5.1z"/>',
    train: '<rect x="6" y="3" width="12" height="13.5" rx="3"/><path d="M6 10.5h12M9.5 13.5h.01M14.5 13.5h.01M9 19.5 7.5 21.5M15 19.5l1.5 2"/>',
    car: '<path d="M5 15.5V11l1.8-4.5h10.4L19 11v4.5"/><rect x="3.5" y="11" width="17" height="5.5" rx="1.5"/><path d="M7 16.5v2M17 16.5v2"/>',
    bed: '<path d="M3 18.5V6.5M3 14h18v4.5M21 14v-1.5A3.5 3.5 0 0 0 17.5 9H10v5"/><circle cx="6.5" cy="11" r="1.6"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 15.5h5"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.3 3 7.8 7 9.5 4-1.7 7-5.2 7-9.5V6z"/><path d="m9.2 12 2 2 3.6-3.8"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.3a10 10 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.01"/>',
    bag: '<rect x="5" y="7" width="14" height="13" rx="2.5"/><path d="M9 7V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5V7"/>',
    passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10.5" r="3"/><path d="M9 16.5h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3z"/>',
    minus: '<path d="M5 12h14"/>',
    locate: '<path class="f" d="M20.5 3.5 3.8 10.4c-.6.3-.6 1.2.1 1.4l6.4 1.9 1.9 6.4c.2.7 1.1.7 1.4.1z"/>',
    playi: '<path class="f" d="M8 5.5v13c0 .8.9 1.3 1.6.8l10-6.5c.6-.4.6-1.2 0-1.6l-10-6.5C8.9 4.2 8 4.7 8 5.5z"/>',
    pause: '<rect class="f" x="6.5" y="5" width="4" height="14" rx="1.2"/><rect class="f" x="13.5" y="5" width="4" height="14" rx="1.2"/>',
    chev: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    pin: '<path d="M12 21s-6.5-5.4-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.6-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    clip: '<path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.1-8.1a3.3 3.3 0 0 1 4.7 4.7l-8.1 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',
    check: '<path d="M5 12.5 9.5 17 19 7.5"/>', wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M16 12.5h2M3 9.5h18"/>',
    spark: '<path class="f" d="M11 2.5c.4 3.8 2.7 6.1 6.5 6.5-3.8.4-6.1 2.7-6.5 6.5-.4-3.8-2.7-6.1-6.5-6.5 3.8-.4 6.1-2.7 6.5-6.5z"/><path class="f" d="M18 13.5c.25 2.1 1.4 3.25 3.5 3.5-2.1.25-3.25 1.4-3.5 3.5-.25-2.1-1.4-3.25-3.5-3.5 2.1-.25 3.25-1.4 3.5-3.5z"/>',
    send: '<path d="M12 19V5M6 11l6-6 6 6"/>', stop: '<rect class="f" x="7" y="7" width="10" height="10" rx="2"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    refresh: '<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9M19.5 4v5h-5M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15M4.5 20v-5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    speaker: '<path class="f" d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path class="f" d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
  };

  var S = { view: "today", tripMode: "list", filter: "all", query: "", edits: {}, added: {}, db: null, assets: null, live: false,
            sheet: null, showDone: false, dirty: false, sheetDirty: false, armed: null, viewer: null, pickFor: null };
  try { var ui = JSON.parse(localStorage.getItem("eoy-ui") || "{}"); if (ui.tripMode === "cal" || ui.tripMode === "list") S.tripMode = ui.tripMode; } catch (e) { /* storage blocked */ }
  function remember() { try { localStorage.setItem("eoy-ui", JSON.stringify({ tripMode: S.tripMode })); } catch (e) { /* ignore */ } }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function put(el, list) {
    for (var j = 0; j < list.length; j++) {
      var c = list[j];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) put(el, c);
      else el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked" || k === "disabled" || k === "hidden") el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    return put(el, Array.prototype.slice.call(arguments, 2));
  }
  function ic(name, cls) {
    var s = document.createElement("span");
    s.className = "ic" + (cls ? " " + cls : "");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<svg viewBox="0 0 24 24">' + ICONS[name] + "</svg>";
    return s;
  }
  function nowDate() { return window.__NOW ? new Date(window.__NOW) : new Date(); }
  function today() { var n = nowDate(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function pd(iso) { var p = String(iso).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function toIso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function gap(a, b) { return Math.round((b - a) / DAY); }
  function fd(iso) { var d = pd(iso); return WD[d.getDay()] + " " + d.getDate() + " " + MO[d.getMonth()]; }
  function fds(iso) { var d = pd(iso); return d.getDate() + " " + MO[d.getMonth()]; }
  function span(a, b) { var x = pd(a), y = pd(b); return x.getMonth() === y.getMonth() ? x.getDate() + " to " + fds(b) : fds(a) + " to " + fds(b); }
  function money(n) { return "A$" + Math.round(n).toLocaleString("en-AU"); }
  function range(lo, hi) { return hi > lo ? money(lo) + " to " + money(hi) : money(lo); }
  function num(v, d) { var n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; }
  function str(v) { return v === null || v === undefined ? "" : String(v); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function clock(tz) { try { return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).format(nowDate()); } catch (e) { return ""; } }
  function chip(status) { return h("span", { class: "chip s-" + status }, STATUS[status] || status); }
  function more(href, label) { return h("a", { class: "more", href: href }, label, ic("right")); }
  function cardHead(title, right, count) { return h("div", { class: "card-h" }, h("h2", null, title, count !== undefined ? h("span", { class: "count" }, String(count)) : null), right || null); }
  function clickable(el, fn) {
    el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
    el.addEventListener("click", fn);
    el.addEventListener("keydown", function (e) { if (e.target === el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fn(e); } });
    return el;
  }
  var toastTimer;
  /* toast: a small dark glass pill above the tab bar. With undo it shows a tick, the action, an Undo button and
     a thin line that runs out while the undo is still possible. Tap the pill (not Undo) to dismiss it. */
  var UNDO_MS = 3200, TOAST_MS = 2400;
  function toastHide() {
    var t = $("#toast"); clearTimeout(toastTimer);
    if (!t.hasChildNodes()) return;
    t.classList.add("out");
    toastTimer = setTimeout(function () { t.classList.remove("out", "undo"); t.replaceChildren(); }, 220);
  }
  function toast(msg, undo) {
    var t = $("#toast"), ms = undo ? UNDO_MS : TOAST_MS, parts = String(msg).match(/^(Done): (.+)$/);
    clearTimeout(toastTimer); t.classList.remove("out");
    var body = parts ? h("span", { class: "tst-m" }, h("b", null, parts[1]), h("span", null, parts[2])) : h("span", { class: "tst-m" }, h("span", null, msg));
    var kids = [undo ? h("i", { class: "tst-ic", "aria-hidden": "true" }, ic("check")) : null, body];
    if (undo) {
      kids.push(h("button", { type: "button", class: "tst-undo", onclick: function (e) { e.stopPropagation(); toastHide(); undo(); } }, ic("undo"), "Undo"));
      kids.push(h("i", { class: "tst-bar", "aria-hidden": "true", style: "animation-duration:" + ms + "ms" }));
    }
    t.replaceChildren(); put(t, kids.filter(Boolean));
    t.classList.toggle("undo", !!undo);
    t.classList.remove("pop"); void t.offsetWidth; t.classList.add("pop");
    if (!t._tap) { t._tap = true; t.addEventListener("click", function () { toastHide(); }); }
    toastTimer = setTimeout(toastHide, ms);
  }
  function copy(text) {
    try { navigator.clipboard.writeText(text).then(function () { toast("Copied " + text); }, function () { toast("Copy is blocked here. Hold the text to copy it."); }); }
    catch (e) { toast("Copy is blocked here. Hold the text to copy it."); }
  }

  /* ---------- data with saved edits on top ---------- */
  function eff(it) {
    var e = S.edits[it.id], o = {}, k;
    for (k in it) o[k] = it[k];
    o.files = [];
    if (!e) return o;
    ["status", "ref", "seats", "note", "low", "high"].forEach(function (key) { if (e[key] !== undefined && e[key] !== null) o[key] = e[key]; });
    if (it.low !== undefined) { o.low = num(o.low, it.low); o.high = Math.max(o.low, num(o.high, o.low)); }
    if (!STATUS[o.status]) o.status = it.status;
    if (Array.isArray(e.files)) o.files = e.files.filter(function (f) { return f && typeof f.id === "string"; });
    return o;
  }
  function items() { return T.items.map(eff); }
  function item(id) { for (var i = 0; i < T.items.length; i++) if (T.items[i].id === id) return eff(T.items[i]); return null; }
  function chapter(id) { for (var i = 0; i < T.chapters.length; i++) if (T.chapters[i].id === id) return T.chapters[i]; return null; }
  function needsAction(it) { return !it.skip && (it.status === "tobook" || it.status === "maybe" || it.status === "decide"); }
  function addedOf(kind) {
    var out = [];
    for (var id in S.added) { var d = S.added[id]; if (d && d.kind === kind) { var o = { id: id }; for (var k in d) o[k] = d[k]; out.push(o); } }
    return out;
  }
  function spends() { return addedOf("spend").sort(function (a, b) { return str(b.date).localeCompare(str(a.date)) || (num(b.at, 0) - num(a.at, 0)); }); }
  function totals() {
    var paid = 0, lo = 0, hi = 0, spentAll = 0, spentBudget = 0, bLo = 0, bHi = 0;
    spends().forEach(function (s) { var a = num(s.amount, 0); spentAll += a; if (s.cat !== "Shopping") spentBudget += a; });
    spAll().forEach(function (e) { var a = myShare(e); spentAll += a; if (e.cat !== "Shopping") spentBudget += a; });
    items().forEach(function (it) {
      if (it.low === undefined) return;
      if (it.status === "paid") paid += it.low;
      else if (it.cat === "Daily spending") { bLo += it.low; bHi += it.high; }
      else { lo += it.low; hi += it.high; }
    });
    lo += Math.max(0, bLo - spentBudget); hi += Math.max(0, bHi - spentBudget);
    return { paid: paid + spentAll, booked: paid, lo: lo, hi: hi, spentAll: spentAll, spentBudget: spentBudget, bLo: bLo, bHi: bHi };
  }
  function todos() {
    var base = T.todos.map(function (t) {
      var o = {}; for (var k in t) o[k] = t[k];
      var e = S.edits[t.id]; o.done = e && typeof e.done === "boolean" ? e.done : !!t.done; return o;
    });
    var mine = addedOf("todo").map(function (d) { return { id: d.id, text: str(d.text), due: str(d.due), who: ME, note: str(d.note), item: d.item || undefined, done: !!d.done, added: true }; });
    return base.concat(mine).sort(function (a, b) { return (a.due || "9999").localeCompare(b.due || "9999"); });
  }
  function ledger() {
    return T.ledger.map(function (l) { var o = {}; for (var k in l) o[k] = l[k]; var e = S.edits[l.id]; if (e && typeof e.settled === "boolean") o.settled = e.settled; return o; });
  }
  function samOwes() { var b = spBalance(); return PR ? -b : b; }
  function oweText(lead) { var o = samOwes(); if (!o) return ""; return o > 0 ? (PR ? "You owe " + (lead ? OTHER + " " : "") : (lead ? "Sam owes " : "Owes ")) + money(o) : (PR ? OTHER + " owes you " : "You owe " + OTHER + " ") + money(-o); }
  function segments() {
    var d = pd(T.start), out = [];
    T.nights.forEach(function (s) { var o = {}; for (var k in s) o[k] = s[k]; o.from = toIso(d); d = addDays(d, s.n); o.to = toIso(d); out.push(o); });
    return out;
  }
  function stops() { return segments().filter(function (s) { return s.ch !== "air"; }); }
  function totalNights() { return T.nights.reduce(function (a, s) { return a + s.n; }, 0); }
  function whereOn(iso) { var segs = segments(); for (var i = 0; i < segs.length; i++) if (iso >= segs[i].from && iso < segs[i].to) return segs[i]; return null; }
  function nightOf(itemId) { var segs = segments(); for (var i = 0; i < segs.length; i++) if (segs[i].item === itemId && segs[i].ch !== "air") return segs[i]; return null; }
  function depTime(it) { var t = it.kind === "flight" ? str(it.legs[0].dep) : str(it.time).replace("about ", ""); return /^\d/.test(t) ? t : "99:99"; }
  function movesOn(iso) {
    return items().filter(function (it) {
      if (it.kind === "flight") return it.date === iso || it.legs.some(function (l) { return l.date === iso; });
      return (it.kind === "train" || it.kind === "car") && it.date === iso;
    }).sort(function (a, b) { return depTime(a).localeCompare(depTime(b)); });
  }
  function movesFrom(iso) {
    return items().filter(function (it) { return (it.kind === "flight" || it.kind === "train") && it.date >= iso; })
      .sort(function (a, b) { return (a.date + depTime(a)).localeCompare(b.date + depTime(b)); });
  }
  function phaseNow() {
    var now = today(), day = gap(pd(T.start), now), N = totalNights();
    return { now: now, iso: toIso(now), day: day, N: N, phase: day < 0 ? "before" : day <= N ? "during" : "after" };
  }
  function activeChapter() {
    var p = phaseNow(), seg = p.phase === "during" ? whereOn(p.iso) : null;
    if (seg && seg.ch !== "air") return chapter(seg.ch);
    if (p.phase === "during") { var next = stops().filter(function (s) { return s.from > p.iso; })[0]; if (next) return chapter(next.ch); }
    return T.chapters[0];
  }
  function whenOf(it) {
    if (it.end && (it.kind === "stay" || it.kind === "car" || it.kind === "other")) return span(it.date, it.end);
    return fd(it.date);
  }
  function seatMissing(s) { return !str(s) || /not picked/i.test(str(s)); }
  function shortSeats(s) { if (seatMissing(s)) return ""; return str(s).replace(/\s*\([^)]*\)/g, "").replace(/,? (exit row|extra legroom)/i, ""); }
  function shortBags(s) { return str(s).split(",")[0].replace(" checked", "").replace("hard limit", "").trim(); }
  function flightNos(it) { return (it.legs || []).map(function (l) { return l.no; }).filter(Boolean).join(" + "); }

  /* ticket readiness: what a paid booking still lacks before travel day */
  function readiness(it) {
    if (it.status !== "paid") return null;
    if (it.kind === "flight") return { ref: !!it.ref, seat: !seatMissing(it.seats), file: it.files.length > 0 };
    if (it.kind === "stay" && it.map) return { ref: !!it.ref, file: it.files.length > 0 };
    return null;
  }
  function gaps(it) { var r = readiness(it); if (!r) return []; return Object.keys(r).filter(function (k) { return !r[k]; }); }
  function readyPills(it) {
    var r = readiness(it); if (!r) return null;
    var names = { ref: "Ref", seat: "Seat", file: "Ticket" };
    return h("span", { class: "ready", "aria-label": "Ticket check" }, Object.keys(r).map(function (k) {
      return h("i", { class: r[k] ? null : "no", title: r[k] ? names[k] + " added" : names[k] + " missing" }, (r[k] ? "✓ " : "") + names[k]);
    }));
  }
  function unfinished() {
    var iso = toIso(today());
    return items().filter(function (it) { return it.date >= iso && gaps(it).length; })
      .sort(function (a, b) { return (a.date + depTime(a)).localeCompare(b.date + depTime(b)); });
  }

  /* ---------- saving ---------- */
  var chains = {};
  function queue(key, fn) {
    var p = (chains[key] || Promise.resolve()).then(fn);
    chains[key] = p.catch(function () {});
    return p.then(function () { return true; }, function (err) { toast(saveError(err)); return false; });
  }
  function saveError(err) {
    var c = err && err.code;
    if (c === "quota_exceeded") return "Storage is full. Remove some files or entries first.";
    if (c === "revoked" || c === "not_granted") return "Saving is switched off in this view.";
    return "That did not save. Check the connection and try again.";
  }
  function canSave() { if (S.db) return true; toast("Changes can't be saved in this view."); return false; }
  function saveEdit(id, patch) {
    if (!canSave()) return Promise.resolve(false);
    var next = {}, cur = S.edits[id] || {}, k;
    for (k in cur) next[k] = cur[k];
    for (k in patch) next[k] = patch[k];
    if (Array.isArray(next.files)) next.files = next.files.slice();
    S.edits[id] = next;
    paint();
    return queue("edits/" + id, function () { return S.db.doc("edits/" + id).set(next); });
  }
  function addEntry(data) { if (!canSave()) return Promise.resolve(false); return queue("added", function () { return S.db.collection("added").add(data); }); }
  function patchEntry(id, patch) {
    if (!canSave()) return Promise.resolve(false);
    if (S.added[id]) { var o = {}; for (var k in S.added[id]) o[k] = S.added[id][k]; for (k in patch) o[k] = patch[k]; S.added[id] = o; paint(); }
    return queue("added/" + id, function () { return S.db.doc("added/" + id).update(patch); });
  }
  function dropEntry(id) { if (!canSave()) return Promise.resolve(false); return queue("added/" + id, function () { return S.db.doc("added/" + id).delete(); }); }
  function setTask(t, v) {
    var p = t.added ? patchEntry(t.id, { done: v }) : saveEdit(t.id, { done: v });
    p.then(function (ok) { if (ok && v) toast("Done: " + t.text, function () { setTask(t, false); }); });
  }
  function setStatus(it, st) {
    var before = it.status;
    if (before === st) return;
    saveEdit(it.id, { status: st }).then(function (ok) { if (ok) toast(it.title + ": " + STATUS[st], function () { saveEdit(it.id, { status: before }); }); });
  }

  function connect() {
    if (!window.claude || typeof window.claude.use !== "function") { setSync("off", "Preview only, changes are not saved"); return; }
    var timer = setTimeout(function () { if (!S.live) setSync("off", "Can't reach saved changes yet"); }, 10000);
    window.claude.use("db").then(function (db) {
      if (!db) { clearTimeout(timer); setSync("off", "Read only"); return; }
      S.db = db;
      ["edits", "added"].forEach(function (name) {
        db.collection(name).onSnapshot(function (snap) {
          var o = {};
          snap.docs.forEach(function (d) { o[d.id] = d.data() || {}; });
          S[name] = o;
          if (!snap.metadata.fromCache) { clearTimeout(timer); S.live = true; setSync("live", "All changes saved"); }
          paint();
        }, function () { clearTimeout(timer); S.db = null; setSync("off", "Saving stopped"); });
      });
      return window.claude.use("assets").then(function (a) { S.assets = a || null; if (S.sheet) drawSheet(); });
    }).catch(function () { clearTimeout(timer); setSync("off", "Read only"); });
  }

  /* ---------- files ---------- */
  function typeOfFile(f) {
    var ok = Object.keys(FILE_TYPES).map(function (k) { return FILE_TYPES[k]; });
    if (ok.indexOf(f.type) >= 0) return f.type;
    return FILE_TYPES[(f.name.split(".").pop() || "").toLowerCase()] || "";
  }
  function uploadFiles(id, list) {
    if (!S.assets || !S.db) { toast("Files can't be saved on this device."); return; }
    var files = Array.prototype.slice.call(list), i = 0;
    (function next() {
      if (i >= files.length) return;
      var f = files[i++], type = typeOfFile(f);
      if (!type) { toast(f.name + ": use a PDF, JPG or PNG."); return next(); }
      if (f.size > 20 * 1024 * 1024) { toast(f.name + " is over 20 MB."); return next(); }
      toast("Uploading " + f.name);
      S.assets.upload(f, { type: type }).then(function (r) {
        var cur = (S.edits[id] && S.edits[id].files) || [];
        return saveEdit(id, { files: cur.concat([{ id: r.id, name: f.name.slice(0, 120), type: r.contentType, size: r.sizeBytes, at: toIso(today()) }]) })
          .then(function (ok) { if (ok) toast("Saved " + f.name + " to " + (item(id) || {}).title); });
      }, function (err) {
        var c = err && err.code;
        toast(c === "too_large" ? f.name + " is too large." : c === "unsupported_type" ? f.name + ": that file type is not supported." :
              c === "quota_or_state" ? "File storage is full." : "Upload failed. Try again.");
      }).then(next);
    })();
  }
  function pickFile(id) {
    if (!S.assets || !S.db) { openItem(id); toast("Files can't be saved on this device."); return; }
    S.pickFor = id; $("#gpick").click();
  }
  /* Ticket screen: opens in front of everything (a modal dialog, above the booking sheet).
     For each traveller: a clean pass with the facts you show at check in, real check in and
     manage buttons, then the original ticket as sharp page images whose links can be tapped. */
  function docLabel(f) { return str(f.name).replace(/\.(pdf|png|jpe?g)$/i, "").replace(/[-_]+/g, " "); }
  function openTicket(it, focusFile) {
    var tk = (T.tickets && T.tickets[it.id]) || {}, files = (it.files || []).slice(), byId = {};
    files.forEach(function (f) { byId[f.id] = f; });
    var pax = (tk.pax || []).map(function (p) { return { name: p.name, seat: p.seat, ticket: p.ticket, ref: p.ref, eticket: p.eticket, qr: byId[p.qr] ? p.qr : null, qrTitle: p.qrTitle, qrNote: p.qrNote, files: [p.file].concat(tk.shared || []).filter(function (id) { return byId[id]; }) }; });
    var used = {}; pax.forEach(function (p) { if (p.qr) used[p.qr] = 1; p.files.forEach(function (id) { used[id] = 1; }); });
    var extra = files.filter(function (f) { return !used[f.id]; }).map(function (f) { return f.id; });
    if (!pax.length) pax = [{ name: "", files: extra }]; else if (extra.length) pax.forEach(function (p) { p.files = p.files.concat(extra); });
    var cur = 0; if (focusFile) pax.forEach(function (p, i) { if ((p.qr === focusFile || p.files.indexOf(focusFile) >= 0) && !cur) cur = i; });
    var urls = [], body = h("div", { class: "dv-body" }), tabs = null;
    var dlg = h("dialog", { class: "docview", "aria-label": it.title, "data-ch": it.ch });
    function close() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); dlg.close(); dlg.remove(); }
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
    function ext(href, label, icon, cls) { return h("a", { class: "tk-btn" + (cls ? " " + cls : ""), href: href, target: "_blank", rel: "noopener" }, ic(icon || "out"), h("span", null, label)); }
    function fact(label, value, copyable) {
      var v = str(value); if (!v) return null;
      return h(copyable ? "button" : "div", copyable ? { type: "button", class: "tk-f cp", onclick: function () { copy(v); } } : { class: "tk-f" }, h("span", null, label), h("b", null, v));
    }
    function passCard(p) {
      var ref = p.ref || it.ref, first = str(p.name).split(" ")[0];
      var facts = h("div", { class: "tk-facts" }, fact(it.kind === "stay" ? "Guest" : "Passenger", p.name || (PR ? PR.full : "Philipp Klopfer")), fact(it.kind === "stay" ? "Room" : "Seat", it.kind === "stay" ? it.room : (p.seat || "Pick at check in")), fact(it.kind === "stay" ? "Confirmation" : "Booking ref", ref, true), fact("Ticket number", p.ticket, true), tk.confirm ? fact("Booking.com no.", tk.confirm, true) : null);
      if (it.kind === "flight") return it.legs.map(function (l, i) {
        return h("div", { class: "tk-pass" },
          h("div", { class: "tk-top" }, h("span", null, it.carrier), h("b", null, l.no), h("span", null, fd(l.date || it.date))),
          h("div", { class: "tk-route" },
            h("div", null, h("b", null, l.from), h("span", null, l.fromName), h("em", null, l.dep || "")),
            h("div", { class: "tk-mid" }, ic("plane"), h("span", null, l.dur || "")),
            h("div", { class: "r" }, h("b", null, l.to), h("span", null, l.toName), h("em", null, (l.arr || "") + (l.plus ? " +1" : "")))),
          h("div", { class: "tk-cut" }), i === 0 ? facts : facts.cloneNode(true));
      });
      if (it.kind === "train") return [h("div", { class: "tk-pass" },
        h("div", { class: "tk-top" }, h("span", null, it.carrier), h("b", null, it.fare || ""), h("span", null, fd(it.date))),
        h("div", { class: "tk-route" },
          h("div", null, h("b", { class: "sm" }, it.from), h("em", null, str(it.time).split(" to ")[0])),
          h("div", { class: "tk-mid" }, ic("train"), h("span", null, it.dur || "")),
          h("div", { class: "r" }, h("b", { class: "sm" }, it.to), h("em", null, str(it.time).split(" to ")[1] || ""))),
        h("div", { class: "tk-cut" }), facts)];
      return [h("div", { class: "tk-pass" },
        h("div", { class: "tk-top" }, h("span", null, it.place || ""), h("b", null, plural(gap(pd(it.date), pd(it.end)), "night", "nights")), h("span", null, "")),
        h("div", { class: "tk-hotel" }, h("b", null, it.title), h("span", null, "Check in " + fd(it.date) + "  ·  Check out " + fd(it.end))),
        h("div", { class: "tk-cut" }), facts)];
    }
    function docBlock(fid) {
      var f = byId[fid]; if (!f) return null;
      var url = "_blob/" + f.id, type = str(f.type) || "application/pdf", pages = h("div", { class: "tk-pages" }, h("p", { class: "dv-msg" }, "Opening the ticket…"));
      var share = h("button", { type: "button", class: "tk-share", disabled: true }, ic("out"), /^image\//.test(type) ? "Share or save" : "Share or save PDF");
      fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (blob) {
        var file = new File([blob], str(f.name) || "ticket.pdf", { type: type }), obj = URL.createObjectURL(file); urls.push(obj);
        share.disabled = false;
        share.onclick = function () {
          if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: file.name }).catch(function () {});
          else { var a = h("a", { href: obj, download: file.name }); document.body.appendChild(a); a.click(); a.remove(); }
        };
        if (/^image\//.test(type)) { pages.replaceChildren(h("div", { class: "tk-page" }, h("img", { src: url, alt: docLabel(f) }))); return; }
        return fetch(url + "/meta").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (m) {
          if (!m || !m.n) { pages.replaceChildren(h("iframe", { src: obj, title: docLabel(f) })); return; }
          var kids = [];
          for (var k = 1; k <= m.n; k++) {
            var pg = h("div", { class: "tk-page" }, h("img", { src: url + "/p" + k, alt: docLabel(f) + ", page " + k, loading: k > 1 ? "lazy" : null }));
            ((m.links || [])[k - 1] || []).forEach(function (L) {
              pg.appendChild(h("a", { class: "tk-hot", href: L[4], target: "_blank", rel: "noopener", "aria-label": "Open link", style: "left:" + (L[0] * 100) + "%;top:" + (L[1] * 100) + "%;width:" + (L[2] * 100) + "%;height:" + (L[3] * 100) + "%" }));
            });
            kids.push(pg);
          }
          pages.replaceChildren.apply(pages, kids);
        });
      }).catch(function () { pages.replaceChildren(h("p", { class: "dv-msg" }, "This ticket is still loading. Open the app once with signal, then try again.")); });
      return h("section", { class: "tk-doc" }, h("div", { class: "tk-dh" }, h("b", null, docLabel(f)), share), pages);
    }
    function show(i) {
      cur = i; var p = pax[i];
      if (tabs) Array.prototype.forEach.call(tabs.children, function (b, j) { b.setAttribute("aria-pressed", String(j === i)); });
      var acts = [];
      if (tk.checkin) acts.push(ext(tk.checkin, tk.checkinLabel || "Check in online", "check", "pri"));
      if (p.eticket) acts.push(ext(p.eticket, "View e-ticket on " + it.carrier, "ticket", tk.checkin ? "" : "pri"));
      if (tk.manage && tk.manage !== tk.checkin) acts.push(ext(tk.manage, it.kind === "stay" ? "Open booking on Booking.com" : "Manage booking", "out"));
      if (tk.tel) acts.push(ext("tel:" + tk.tel, "Call the hotel", "out"));
      if (it.map) acts.push(ext("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(it.map), "Directions", "pin"));
      var qrBlock = p.qr ? h("section", { class: "tk-qr" }, h("h3", { class: "tk-h" }, p.qrTitle || "QR code", h("span", null, "Works offline")), p.qrNote ? h("p", { class: "tk-tip" }, p.qrNote) : null, docBlock(p.qr)) : null;
      body.replaceChildren.apply(body, [].concat(passCard(p), qrBlock, tk.tip ? h("p", { class: "tk-tip" }, tk.tip) : null, acts.length ? h("div", { class: "tk-acts" }, acts) : null,
        p.files.length ? h("h3", { class: "tk-h" }, it.kind === "stay" ? "Original confirmation" : p.files.length > 1 ? "Original tickets" : "Original ticket", h("span", null, "Links inside are tappable")) : null,
        p.files.map(docBlock)).filter(Boolean));
      body.scrollTop = 0;
    }
    if (pax.length > 1) tabs = h("div", { class: "dv-tabs", role: "group", "aria-label": "Traveller" }, pax.map(function (p, j) {
      return h("button", { type: "button", "aria-pressed": String(j === cur), onclick: function () { show(j); } }, str(p.name).split(" ")[0] || "Ticket " + (j + 1));
    }));
    put(dlg, [h("div", { class: "dv-h" }, h("button", { type: "button", class: "dv-done", onclick: close }, "Done"), h("b", null, it.title), h("span", { class: "dv-sp" })), tabs, body].filter(Boolean));
    document.body.appendChild(dlg); dlg.showModal(); show(cur);
  }
  function removeFile(id, fid) {
    var cur = (S.edits[id] && S.edits[id].files) || [];
    saveEdit(id, { files: cur.filter(function (f) { return f.id !== fid; }) }).then(function (ok) { if (ok && S.assets) S.assets.delete(fid).catch(function () {}); });
  }
  function twoTap(key, label, fn, cls) {
    return h("button", { class: "link" + (cls ? " " + cls : ""), type: "button", onclick: function (e) {
      e.stopPropagation();
      if (S.armed === key) { S.armed = null; fn(); }
      else { S.armed = key; paint(true); setTimeout(function () { if (S.armed === key) { S.armed = null; paint(true); } }, 4000); }
    } }, S.armed === key ? "Tap again to remove" : label);
  }

  /* ---------- small building blocks ---------- */
  function tag(status) { return h("span", { class: "tag s-" + status }, STATUS[status] || status); }
  function chev() { return ic("right", "chev"); }
  function tile(icon, ch, big) { return h("span", { class: "tile" + (big ? " big" : ""), "data-ch": ch || "trip" }, ic(icon)); }
  function cell(o) {
    var kids = [o.lead || h("span"), h("span", null, h("span", { class: "tt" }, o.title), o.sub ? h("span", { class: "st" + (o.clamp ? " clamp" : "") }, o.sub) : null), o.trail === undefined ? (o.onclick || o.href ? chev() : h("span")) : o.trail];
    var cls = "cell" + (o.lead ? (o.check ? " has-check" : " has-lead") : "") + (o.cls ? " " + o.cls : "");
    var a = { class: cls, "data-ch": o.ch || null, "data-anchor": o.anchor || null };
    if (o.href) { a.href = o.href; return h("a", a, kids); }
    if (o.onclick) { a.type = "button"; a.onclick = o.onclick; return h("button", a, kids); }
    return h("div", a, kids);
  }
  function group(title, right, body, anchor, foot, ch) {
    return h("section", { class: "group", "data-anchor": anchor || null, "data-ch": ch || null },
      title || right ? h("div", { class: "gh" }, h("h2", null, ch ? h("i", { class: "dot" }) : null, title || ""), right || null) : null,
      body, foot ? h("p", { class: "gf" }, foot) : null);
  }
  function list(kids) { return h("div", { class: "list" }, kids); }
  function rlink(label, href, fn) { return fn ? h("button", { class: "r", type: "button", onclick: fn }, label) : h("a", { class: "r", href: href }, label); }
  function large(title, sub, acts) { return h("header", { class: "lt" }, h("div", null, h("h1", null, title), sub ? h("p", null, sub) : null), acts ? h("div", { class: "acts" }, acts) : null); }
  function legRoute(it) {
    var a = it.legs[0], b = it.legs[it.legs.length - 1], nos = flightNos(it);
    var mid = it.legs.length > 1 ? (it.legs.length - 1) + " stop, " + it.legs.slice(0, -1).map(function (l) { return l.toName; }).join(", ") : a.dur || "";
    return h("div", { class: "route" },
      h("div", { class: "p" }, h("b", null, a.from), h("span", null, a.dep || "Time open")),
      h("div", { class: "m" }, h("span", null, nos), h("span", { class: "ln" }, ic("plane")), h("span", null, mid)),
      h("div", { class: "p r" }, h("b", null, b.to), h("span", null, (b.arr || "Time open") + (b.plus || b.date && b.date !== it.date ? " +1" : ""))));
  }
  function missingText(it) {
    var g = gaps(it), names = { ref: "booking ref", seat: "seat", file: "ticket" };
    if (!g.length) return "";
    var w = g.map(function (k) { return names[k]; });
    return "Missing " + (w.length > 1 ? w.slice(0, -1).join(", ") + " and " + w[w.length - 1] : w[0]);
  }
  function pf(k, v) { return h("div", null, h("span", { class: "k" }, k), h("span", { class: "v" + (v ? "" : " none") }, v || "None yet")); }
  function pass(it) {
    var head = h("div", { class: "ph" }, h("span", { class: "co" }, tile(KIND_IC[it.kind], it.ch), it.carrier && it.carrier !== "Not chosen yet" ? it.carrier : KIND[it.kind]),
      h("span", { class: "d" }, whenOf(it)));
    var body, foot;
    if (it.kind === "flight") {
      body = legRoute(it);
      foot = [pf("Seat", shortSeats(it.seats)), pf("Bags", shortBags(it.bags)), pf("Ref", it.ref)];
    } else if (it.kind === "train") {
      body = h("div", null, h("p", { class: "pt" }, it.from + " to " + it.to), h("p", { class: "pm" }, [it.time, it.dur].filter(Boolean).join(", ")));
      foot = [pf("Fare", it.fare || "At the station"), pf("Seat", shortSeats(it.seats)), pf("Ref", it.ref)];
    } else if (it.kind === "stay") {
      body = h("div", null, h("p", { class: "pt" }, it.title), h("p", { class: "pm" }, [it.place, it.room].filter(Boolean).join(", ")));
      foot = [pf("Check in", fd(it.date)), pf("Nights", String(gap(pd(it.date), pd(it.end)))), pf("Ref", it.status === "free" ? "Not needed" : it.ref)];
    } else {
      body = h("div", null, h("p", { class: "pt" }, it.title), it.price ? h("p", { class: "pm" }, it.price) : null);
      foot = [pf("My share", it.low !== undefined ? range(it.low, it.high) : "Free"), pf("Who", it.who === "both" ? "Both of us" : "Just me"), pf("Ref", it.ref)];
    }
    var extra = needsAction(it) ? h("p", { class: "pmiss" }, STATUS[it.status]) : missingText(it) ? h("p", { class: "pmiss" }, missingText(it)) : null;
    return h("button", { class: "pass", type: "button", "data-ch": it.ch, "aria-label": it.title, onclick: function () { openItem(it.id); } }, head, body, h("i", { class: "perf", "aria-hidden": "true" }), h("div", { class: "pf" }, foot), extra);
  }
  function todoCell(t, prefix) {
    var now = toIso(today()), late = !t.done && t.due && t.due < now, cid = (prefix || "cb-") + t.id;
    var it = t.item ? item(t.item) : null;
    var sub = [late ? h("span", { class: "late" }, (prefix === "td-" ? "" : "Late, ") + fd(t.due)) : t.due ? fd(t.due) : null, t.who && t.who !== ME ? (t.who === "Both" ? "both of us" : t.who) : null]
      .filter(Boolean).reduce(function (a, x, i) { if (i) a.push(", "); a.push(x); return a; }, []);
    var noteOn = prefix === "full" && t.note;
    return h("div", { class: "cell has-check" + (t.done ? " done" : "") + (it ? " tap" : "") },
      h("input", { type: "checkbox", class: "ck", id: cid, checked: t.done, "aria-label": t.text, onchange: function (e) { var v = e.target.checked, row = e.target.closest(".cell"); if (row) row.classList.toggle("ticking", v); setTimeout(function () { setTask(t, v); }, v ? 320 : 0); } }),
      h("span", { onclick: it ? function () { openItem(it.id); } : null, style: it ? "cursor:pointer" : null },
        h("span", { class: "tt" }, t.text),
        sub.length || noteOn || t.added ? h("span", { class: "st" + (noteOn ? " clamp" : "") }, sub, noteOn ? (sub.length ? ". " : "") + t.note : null) : null),
      h("span", { class: "tr" }, t.added ? twoTap("todo-" + t.id, "Delete", function () { dropEntry(t.id); }, "danger") : null, it ? h("button", { type: "button", class: "chev", "aria-label": "Open " + it.title, onclick: function () { openItem(it.id); } }, ic("right")) : null));
  }
  function newRow(prefix) {
    var tid = prefix + "-text", did = prefix + "-due";
    return h("form", { class: "newrow", onsubmit: function (e) {
      e.preventDefault();
      var tx = $("#" + tid), du = $("#" + did), text = tx.value.trim();
      if (!text) { tx.focus(); return; }
      addEntry({ kind: "todo", text: text.slice(0, 200), due: du.value || "", done: false, at: Date.now() }).then(function (ok) { if (ok) toast("Task added"); });
      tx.value = ""; du.value = "";
    } },
      h("span", { class: "plus" }, ic("plus")),
      h("input", { type: "text", id: tid, placeholder: "New task", maxlength: "200", "aria-label": "New task", enterkeyhint: "done" }),
      h("input", { type: "date", id: did, "aria-label": "Do by" }));
  }
  function moneyBar(t) {
    var all = t.paid + t.hi || 1;
    return h("div", { class: "mbar", role: "img", "aria-label": "Paid " + money(t.paid) + ", still to pay " + range(t.lo, t.hi) },
      h("i", { class: "p", style: "flex:" + t.paid / all }), h("i", { class: "l", style: "flex:" + t.lo / all }), t.hi > t.lo ? h("i", { class: "h", style: "flex:" + (t.hi - t.lo) / all }) : null);
  }
  function chapterNights(id) { return segments().filter(function (s) { return s.ch === id; }).reduce(function (a, s) { return a + s.n; }, 0); }

  /* ---------- Today ---------- */
  function viewToday() {
    var P = phaseNow(), seg = P.phase === "during" ? whereOn(P.iso) : null, left = [], right = [], sub;
    var next = movesFrom(P.iso)[0];
    if (P.phase === "before") sub = plural(-P.day, "day", "days") + " until " + stops()[0].label + ", " + fd(T.start);
    else if (P.phase === "during") sub = "Day " + (P.day + 1) + " of " + (P.N + 1) + ", " + fd(P.iso);
    else sub = ENDS || "Welcome home";
    var dl = nowDate().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
    var allT = todos(), doneN = allT.filter(function (t) { return t.done; }).length, pct = Math.round(doneN / (allT.length || 1) * 100);
    var heroCh = P.phase === "before" ? T.chapters[0].id : P.phase === "during" ? ((seg && seg.ch !== "air" ? seg.ch : (activeChapter() || {}).id) || "air") : "home";
    var bigN = P.phase === "before" ? -P.day : P.phase === "during" ? Math.max(0, P.N - P.day) : 0;
    var bigU = P.phase === "before" ? (-P.day === 1 ? "day to go" : "days to go") : P.phase === "during" ? "days left" : "days";
    var place = P.phase === "before" ? stops()[0].label : P.phase === "during" ? (seg ? (seg.ch === "air" ? "In the air" : seg.label) : (ENDS || "Going home")) : (ENDS || "Home");
    var kicker = P.phase === "before" ? "Next stop" : P.phase === "during" ? "Day " + (P.day + 1) + " of " + (P.N + 1) : "Trip done";
    var NN = T.chapters.reduce(function (a, c) { return a + chapterNights(c.id); }, 0) || 1;
    var strip = h("div", { class: "jstrip", role: "img", "aria-label": "Trip progress" },
      T.chapters.map(function (c) { return h("i", { "data-ch": c.id, style: "flex:" + chapterNights(c.id) }); }),
      P.phase !== "before" ? h("b", { style: "left:" + Math.min(100, Math.max(0, (P.day / (P.N || 1)) * 100)) + "%" }) : null);
    var stats = h("div", { class: "hstats" },
      h("a", { href: "#tasks" }, h("b", null, String(allT.length - doneN)), h("span", null, "tasks open")),
      h("a", { href: "#tasks" }, h("b", null, String(urgentCount())), h("span", null, "due this week")),
      h("a", { href: "#trip" }, h("b", null, String(NN)), h("span", null, "nights")));
    var out = [h("header", { class: "hero", "data-ch": heroCh },
      h("div", { class: "hero-top" }, h("span", { class: "hdate" }, dl), h("span", { class: "hpct" }, pct + "% ready")),
      h("a", { class: "hero-main", href: "#trip" },
        h("span", { class: "hk" }, kicker),
        h("span", { class: "hplace" }, place),
        h("span", { class: "hcount" }, h("b", null, String(bigN)), h("span", null, bigU + (P.phase === "before" ? ", " + fds(T.start) : P.phase === "during" ? (PR ? ", until " : ", home ") + fds(T.end) : "")))),
      strip,
      h("div", { class: "jlabels" }, T.chapters.map(function (c) { var n = chapterNights(c.id); return h("span", { style: "flex:" + n }, n / NN > .1 ? c.short : ({ korea: "KR", japan: "JP", sa: "ZA", europe: "EU", bali: "ID", vietnam: "VN" })[c.id] || ""); })),
      stats)];

    if (P.phase === "during") {
      var stayIt = seg && seg.ch !== "air" ? item(seg.item) : null, ch = activeChapter();
      out.push(h("section", { class: "now", "data-anchor": "now", "data-ch": seg && seg.ch !== "air" ? seg.ch : null },
        h("p", { class: "k" }, seg && seg.tz ? clock(seg.tz) + " here, " + clock("Australia/Sydney") + " in Sydney" : fd(P.iso)),
        h("p", { class: "city" }, seg ? (seg.ch === "air" ? "In the air" : seg.label) : (ENDS || "Going home")),
        h("p", { class: "s" }, stayIt ? stayIt.title + ", night " + (gap(pd(seg.from), P.now) + 1) + " of " + seg.n : seg ? "Overnight flight tonight." : (PR ? "Last day of the trip together." : "Flying home to Sydney.")),
        ch ? h("div", { class: "sos" }, h("a", { href: "tel:" + ch.sos[0] }, "Police " + ch.sos[0]), h("a", { href: "tel:" + ch.sos[1] }, "Ambulance " + ch.sos[1]), h("a", { href: "#info" }, "More")) : null));
    }

    var pf = planFeature(P.iso || toIso(today())); if (pf) out.push(pf);

    var all = todos(), open = all.filter(function (t) { return !t.done; }), soon = toIso(addDays(P.now, 14));
    var focus = open.filter(function (t) { return t.due && t.due <= soon; });
    if (focus.length < 5) focus = open.slice(0, 5);
    var shown = focus.slice(0, 8), nowIso = toIso(today()), wkIso = toIso(addDays(today(), 7)), rows = [], lastBand = null;
    shown.forEach(function (t) {
      var band = t.due && t.due < nowIso ? "late" : t.due && t.due <= wkIso ? "week" : "later";
      if (band !== lastBand) {
        var n = shown.filter(function (x) { return (x.due && x.due < nowIso ? "late" : x.due && x.due <= wkIso ? "week" : "later") === band; }).length;
        rows.push(h("div", { class: "lsub" + (band === "late" ? " late" : "") }, h("span", null, band === "late" ? "Overdue" : band === "week" ? "This week" : "Coming up"), h("span", { class: "n" }, String(n))));
        lastBand = band;
      }
      rows.push(todoCell(t, "td-"));
    });
    left.push(group("To do", rlink(open.length > shown.length ? "All " + open.length : "Tasks", "#tasks"),
      list([rows, newRow("qa")]), "todo",
      (all.length - open.length) + " of " + all.length + " done" + (focus.length > shown.length ? ". " + plural(focus.length - shown.length, "more task", "more tasks") + " due in the next two weeks." : ".")));

    var gl = unfinished();
    if (gl.length) left.push(group("Tickets", null, list(cell({ lead: tile("ticket", "trip"), title: plural(gl.length, "booking needs", "bookings need") + " details", sub: "Booking refs, seats or ticket files. Next: " + gl[0].title + ".", onclick: function () { S.filter = "gaps"; S.query = ""; location.hash = "wallet"; } })), "tickets"));

    if (next) right.push(group("Up next", rlink("Wallet", "#wallet"), pass(next), "next"));
    right.push(group("Destinations", rlink("Map", null, function () { go("trip/map"); }), h("div", { class: "dests" }, T.chapters.map(function (c) {
      var cur = P.phase === "during" && P.iso >= c.from && P.iso < c.to, past = P.iso >= c.to;
      return h("button", { class: "dest" + (cur ? " cur" : "") + (past ? " past" : ""), type: "button", "data-ch": c.id, onclick: function () { M.focus = c.id; M.lastTr = null; go("trip/map"); } },
        h("span", { class: "dn2" }, plural(chapterNights(c.id), "night", "nights")),
        h("span", { class: "dt2" }, c.name),
        h("span", { class: "dd2" }, cur ? "You are here" : span(c.from, c.to)));
    })), "trip"));
    var t = totals();
    right.push(group("Cost", rlink("Money", "#money"), list(cell({ lead: tile("coins", "trip"), title: money(t.paid + t.lo) + (t.hi > t.lo ? " to " + money(t.paid + t.hi) : ""), sub: money(t.paid) + " paid" + (samOwes() ? ", " + oweText(true).replace(/^You /, "you ") : ""), href: "#money" })), "cost"));

    out.push(h("div", { class: "cols" }, h("div", { class: "col" }, left), h("div", { class: "col" }, right)));
    return out;
  }

  /* ---------- Trip ---------- */
  function viewTrip() {
    var ctl = h("div", { class: "seg", role: "group", "aria-label": "View", style: "min-width:300px" },
      [["list", "Itinerary"], ["cal", "Calendar"], ["map", "Map"]].map(function (m) {
        return h("button", { type: "button", "aria-pressed": String(S.tripMode === m[0]), onclick: function () { S.tripMode = m[0]; remember(); paint(true); } }, m[1]);
      }));
    return [large("Trip", totalNights() + " nights, " + fd(T.start) + " to " + fd(T.end), ctl)].concat(S.tripMode === "cal" ? calendar() : S.tripMode === "map" ? [viewMap()] : itinerary());
  }
  function itinerary() {
    var rank = { stay: 2, car: 3, other: 4 }, out = [];
    var pf = T.plan ? planFeature(toIso(today())) : null; if (pf) out.push(pf);
    var all = items().filter(function (it) { return it.kind !== "cost"; })
      .sort(function (a, b) { return a.date.localeCompare(b.date) || (rank[a.kind] || 1) - (rank[b.kind] || 1) || depTime(a).localeCompare(depTime(b)); });
    T.chapters.concat([{ id: "trip", name: "Whole trip" }]).forEach(function (c) {
      var l = all.filter(function (it) { return it.ch === c.id; });
      if (!l.length) return;
      out.push(group(c.name, h("span", { class: "r" }, c.from ? span(c.from, c.to) : "Admin"), list(l.map(function (it) {
        if (it.kind === "stay") {
          var sg = nightOf(it.id), n = gap(pd(it.date), pd(it.end));
          return cell({ lead: tile("bed", it.ch), title: sg ? sg.label : it.place, sub: it.title, trail: h("span", { class: "tr" }, plural(n, "night", "nights"), chev()), onclick: function () { openItem(it.id); } });
        }
        var s = it.kind === "flight" ? fd(it.date) + ", " + (it.legs[0].dep || "time open") + (it.legs[0].no ? ", " + flightNos(it) : "")
          : it.kind === "train" ? fd(it.date) + (/^\d/.test(str(it.time)) ? ", " + it.time : "")
          : it.end ? span(it.date, it.end) : fd(it.date);
        return cell({ lead: tile(KIND_IC[it.kind], it.ch), title: it.title, sub: s, trail: needsAction(it) ? h("span", { class: "tr" }, tag(it.status), chev()) : undefined, onclick: function () { openItem(it.id); } });
      })), c.id, null, c.id === "trip" ? null : c.id));
    });
    return out;
  }
  function calendar() {
    var P = phaseNow(), months = [[2026, 11], [2027, 0], [2027, 1]];
    var out = h("div", { class: "months", "data-anchor": "calendar" });
    months.forEach(function (m) {
      var first = new Date(m[0], m[1], 1), lastDay = new Date(m[0], m[1] + 1, 0).getDate();
      var lead = (first.getDay() + 6) % 7, cells = [];
      for (var i = 0; i < lead; i++) cells.push(null);
      for (var dnum = 1; dnum <= lastDay; dnum++) cells.push(new Date(m[0], m[1], dnum));
      while (cells.length % 7) cells.push(null);
      var weeks = [];
      for (var w = 0; w < cells.length; w += 7) {
        var wk = cells.slice(w, w + 7);
        if (!wk.some(function (d) { return d && toIso(d) >= T.start && toIso(d) <= T.end; })) continue;
        weeks.push(h("div", { class: "wk" }, wk.map(function (d) {
          if (!d) return h("span");
          var iso = toIso(d), inTrip = iso >= T.start && iso <= T.end;
          if (!inTrip) return h("span", { class: "day out" }, h("span", { class: "dn" }, String(d.getDate())), h("i", { class: "dt" }));
          var seg = whereOn(iso), moving = movesOn(iso).some(function (it) { return it.kind !== "car"; });
          return h("button", { class: "day" + (iso === P.iso ? " today" : "") + (moving ? " mv" : ""), "data-ch": seg ? seg.ch : "home", "aria-label": fd(iso) + ", " + (seg ? seg.label : "Home") + (moving ? ", travel day" : ""), onclick: function () { openDay(iso); } },
            h("span", { class: "dn" }, String(d.getDate())), h("i", { class: "dt" + (seg && seg.ch === "air" ? " air" : "") }));
        })));
      }
      out.appendChild(h("section", { class: "month" }, h("h3", null, MONTH[m[1]] + " " + m[0]),
        h("div", { class: "wk head", "aria-hidden": "true" }, ["M", "T", "W", "T", "F", "S", "S"].map(function (x) { return h("span", null, x); })), weeks));
    });
    return [out, h("p", { class: "calkey" }, T.chapters.map(function (c) { return h("span", { "data-ch": c.id }, c.name); }), h("span", { "data-ch": "air" }, "Overnight flight"), h("span", { style: "--c:transparent" }, "Bold dates are travel days"))];
  }

  /* ---------- Wallet ---------- */
  var WFILTERS = [["all", "All"], ["flight", "Flights"], ["stay", "Stays"], ["move", "Trains and cars"], ["other", "Admin"], ["action", "To book"], ["gaps", "Missing info"]];
  function walletMatch(it) {
    if (it.kind === "cost" || it.skip) return false;
    if (S.filter === "action" && !needsAction(it)) return false;
    if (S.filter === "gaps" && !gaps(it).length) return false;
    if (S.filter === "move" && it.kind !== "train" && it.kind !== "car") return false;
    if (["flight", "stay", "other"].indexOf(S.filter) >= 0 && it.kind !== S.filter) return false;
    var q = S.query.trim().toLowerCase();
    if (!q) return true;
    var hay = [it.title, it.carrier, it.ref, it.place, it.seats, it.note, it.price, (chapter(it.ch) || {}).name, (it.legs || []).map(function (l) { return [l.no, l.from, l.to, l.fromName, l.toName].join(" "); }).join(" ")].join(" ").toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function drawPasses() { var box = $("#passes"); if (box) fillPasses(box); }
  function fillPasses(box) {
    var iso = toIso(today());
    var l = items().filter(walletMatch).sort(function (a, b) { return (a.date + depTime(a)).localeCompare(b.date + depTime(b)); });
    var up = l.filter(function (it) { return (it.end || it.date) >= iso; }), past = l.filter(function (it) { return (it.end || it.date) < iso; });
    box.replaceChildren();
    if (!l.length) { box.appendChild(h("p", { class: "gf" }, "Nothing matches. Try a flight number, a booking ref or a city.")); return; }
    if (up.length) box.appendChild(h("div", { class: "passes two" }, up.map(pass)));
    if (past.length) box.appendChild(h("details", { class: "dis group" }, h("summary", { class: "gh" }, h("h2", null, "Past"), h("span", { class: "r" }, String(past.length))), h("div", { class: "passes two" }, past.map(pass))));
  }
  function viewWallet() {
    var all = items().filter(function (it) { return it.kind !== "cost" && !it.skip; });
    var counts = { all: all.length, flight: 0, stay: 0, move: 0, other: 0, action: 0, gaps: 0 };
    all.forEach(function (it) { if (it.kind === "train" || it.kind === "car") counts.move++; else counts[it.kind]++; if (needsAction(it)) counts.action++; if (gaps(it).length) counts.gaps++; });
    var box = h("div", { id: "passes", style: "display:grid;gap:24px" });
    fillPasses(box);
    return [large("Wallet", plural(all.length, "booking", "bookings")),
      h("div", { style: "display:grid;gap:12px" },
        h("label", { class: "search" }, ic("search"), h("input", { type: "search", id: "wallet-q", value: S.query, placeholder: "Search", "aria-label": "Search bookings", oninput: function (e) { S.query = e.target.value; drawPasses(); } })),
        h("div", { class: "chips", role: "group", "aria-label": "Filter" }, WFILTERS.filter(function (f) { return counts[f[0]]; }).map(function (f) {
          return h("button", { type: "button", "aria-pressed": String(S.filter === f[0]), onclick: function () { S.filter = f[0]; paint(true); } }, f[1], h("small", null, String(counts[f[0]])));
        }))), box];
  }

  /* ---------- Tasks ---------- */
  function viewTasks() {
    var all = todos(), now = today(), n = toIso(now), wk = toIso(addDays(now, 7)), mo = toIso(addDays(now, 31));
    var done = all.filter(function (t) { return t.done; }), open = all.filter(function (t) { return !t.done; });
    var groups = [
      ["Late", open.filter(function (t) { return t.due && t.due < n; }), "late"],
      ["This week", open.filter(function (t) { return t.due >= n && t.due <= wk; }), "this-week"],
      ["Next four weeks", open.filter(function (t) { return t.due > wk && t.due <= mo; }), "next-four-weeks"],
      ["Later", open.filter(function (t) { return !t.due || t.due > mo; }), "later"]
    ];
    var out = [large("Tasks", done.length + " of " + all.length + " done", [T.packing ? h("a", { class: "btn sm soft", href: "#packing" }, ic("bag"), "Packing") : null, h("button", { class: "btn sm soft", type: "button", onclick: openNewTask }, ic("plus"), "New")]),
      h("div", { class: "progress" }, h("i", { style: "width:" + (done.length / (all.length || 1) * 100) + "%" }))];
    var cols = [[], []];
    groups.forEach(function (g, i) {
      if (!g[1].length) return;
      cols[i < 2 ? 0 : 1].push(group(g[0], h("span", { class: "r" + (i === 0 ? " late" : "") }, String(g[1].length)),
        list(g[1].map(function (t) { return todoCell(t, "full"); })), g[2]));
    });
    cols[0].push(group("Quick add", null, list(newRow("nt")), "add", "Add a date to see it in the right week. Use New for a note or a booking link."));
    if (done.length) cols[1].push(h("details", { class: "dis group", open: S.showDone || null, ontoggle: function (e) { S.showDone = e.target.open; } },
      h("summary", { class: "gh" }, h("h2", null, "Completed"), h("span", { class: "r" }, String(done.length), " ", chev())),
      list(done.map(function (t) { return todoCell(t, "dn-"); }))));
    out.push(h("div", { class: "cols" }, h("div", { class: "col" }, cols[0]), h("div", { class: "col" }, cols[1])));
    return out;
  }

  /* ---------- Packing (Philipp's profile only: T.packing) ---------- */
  var PK_TAG = { wear: "Wear it", cabin: "Backpack", bag: "Suitcase", buy: "Buy there", do: "To do" };
  function packItems() {
    var out = [];
    ((T.packing || {}).groups || []).forEach(function (g) { g.items.forEach(function (x) { var e = S.edits[x[0]]; out.push({ id: x[0], text: x[1], note: x[2], tag: x[3] || "bag", grp: g.id, done: !!(e && e.done) }); }); });
    return out;
  }
  function packCell(x) {
    var cid = "pk-cb-" + x.id;
    return h("div", { class: "cell has-check pk" + (x.done ? " done" : "") },
      h("input", { type: "checkbox", class: "ck", id: cid, checked: x.done, "aria-label": x.text, onchange: function (e) { saveEdit(x.id, { done: e.target.checked }); } }),
      h("label", { for: cid },
        h("span", { class: "tt" }, x.text),
        x.note ? h("span", { class: "st" }, x.note) : null),
      h("span", { class: "tr" }, h("span", { class: "pk-tag t-" + x.tag }, PK_TAG[x.tag] || x.tag)));
  }
  function viewPacking() {
    var P = T.packing;
    if (!P) return [large("Packing", "Not in this profile")];
    var all = packItems(), done = all.filter(function (x) { return x.done; }).length;
    var by = {}; all.forEach(function (x) { (by[x.grp] = by[x.grp] || []).push(x); });
    var out = [large("Packing", done + " of " + all.length + " ticked, one 20 kg suitcase", [h("a", { class: "btn sm soft", href: "#tasks" }, ic("check2"), "Tasks")]),
      h("div", { class: "progress" }, h("i", { style: "width:" + (done / (all.length || 1) * 100) + "%" }))];
    var mode = S.packMode === "bag" ? "bag" : "type";
    var seg = h("div", { class: "pk-seg", role: "group", "aria-label": "Sort the list" }, [["type", "By type"], ["bag", "By bag"]].map(function (m) {
      return h("button", { type: "button", "aria-pressed": String(mode === m[0]), onclick: function () { S.packMode = m[0]; paint(true); } }, m[1]);
    }));
    out.push(seg);
    var cols = [[], []];
    if (mode === "bag") {
      var BAGS = [["wear", "Wear on flying days", "Coat, boots, jumper, jeans: 2 to 3 kg the scales never see"], ["cabin", "Backpack", "7 kg or less in total on Peach and VietJet. Everything valuable lives here"],
        ["bag", "Suitcase", "20 kg or less on Peach, Airlink, VietJet and Jetstar. Nothing valuable"], ["buy", "Buy on the way", "Heavy or cheap things to get there, not carry from home"], ["do", "Jobs", "Before you leave and along the way"]];
      BAGS.forEach(function (b, i) {
        var l = all.filter(function (x) { return x.tag === b[0]; }), n = l.filter(function (x) { return x.done; }).length;
        if (l.length) cols[i < 2 ? 0 : 1].push(group(b[1], h("span", { class: "r" }, n + " of " + l.length), list(l.map(packCell)), "bag-" + b[0], b[2]));
      });
      out.push(h("div", { class: "cols" }, h("div", { class: "col" }, cols[0]), h("div", { class: "col" }, cols[1])));
      return out;
    }
    cols[0].push(group("The plan", null, h("div", { class: "list pk-plan" }, h("ol", null, P.plan.map(function (t) { return h("li", null, t); }))), "plan"));
    P.groups.forEach(function (g, i) {
      var list_ = by[g.id] || [], n = list_.filter(function (x) { return x.done; }).length;
      cols[i < 7 ? 0 : 1].push(group(g.title, h("span", { class: "r" }, n + " of " + list_.length), list(list_.map(packCell)), g.id, g.sub || null));
    });
    cols[1].push(h("details", { class: "dis group", "data-anchor": "pk-cabin" }, h("summary", { class: "gh" }, h("h2", null, "Cabin bag limits, flight by flight"), h("span", { class: "r" }, chev())),
      h("div", { class: "dis-b" }, h("div", { class: "rows" }, P.cabin.map(function (r) { return h("div", null, h("span", null, r[0]), h("span", { class: "rv" }, r[1]), h("span", { class: "rs" }, r[2])); })))));
    cols[1].push(h("details", { class: "dis group", "data-anchor": "pk-weather" }, h("summary", { class: "gh" }, h("h2", null, "Weather along the way"), h("span", { class: "r" }, chev())),
      h("div", { class: "dis-b" }, h("div", { class: "rows" }, P.weather.map(function (r) { return h("div", null, h("span", null, r[0]), h("span", { class: "rv" }), h("span", { class: "rs" }, r[1])); })))));
    out.push(h("div", { class: "cols" }, h("div", { class: "col" }, cols[0]), h("div", { class: "col" }, cols[1])));
    return out;
  }

  /* ---------- Day by day plan (Seoul and Japan) ---------- */
  var PLAN_TAG = { booked: "Booked", food: "Food", sight: "See", travel: "Getting there", night: "Night", optional: "Optional", todo: "To book" };
  function planCss() {
    if (document.getElementById("plan-css")) return;
    var st = document.createElement("style"); st.id = "plan-css";
    st.textContent = [
      ".pl-chips{display:flex;gap:8px;margin:2px 0 12px;flex-wrap:wrap}",
      ".pl-chips button{border:0;border-radius:999px;padding:7px 14px;font:600 14px/1 inherit;font-family:inherit;background:var(--fill);color:var(--ink);cursor:pointer}",
      ".pl-chips button[aria-pressed=true]{background:var(--forest,var(--accent));color:#fff}",
      ".pl-strip{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 12px;margin:0 -2px;scroll-snap-type:x proximity;scrollbar-width:none}",
      ".pl-strip::-webkit-scrollbar{display:none}",
      ".pl-d{flex:0 0 auto;scroll-snap-align:start;width:58px;border:0;border-radius:16px;padding:9px 0 8px;background:var(--card);color:var(--ink);display:grid;gap:3px;justify-items:center;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.05);font-family:inherit}",
      ".pl-d .w{font-size:11px;font-weight:600;color:var(--sec);text-transform:uppercase;letter-spacing:.04em}",
      ".pl-d .n{font:700 21px/1 var(--serif,inherit)}",
      ".pl-d .c{font-size:10px;color:var(--sec)}",
      ".pl-d.today .w{color:var(--accent)}",
      ".pl-d[aria-pressed=true]{background:var(--forest,var(--accent));color:#fff}",
      ".pl-d[aria-pressed=true] .w,.pl-d[aria-pressed=true] .c{color:rgba(255,255,255,.75)}",
      ".pl-head{border-radius:22px;padding:18px 18px 16px;color:#fff;margin-bottom:12px;background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,var(--lime,#9BE7B8) 28%,transparent),transparent 60%),linear-gradient(160deg,var(--forest2,#17603F),var(--forest,#0E3B27) 75%)}",
      ".pl-head .k{margin:0;font-size:13px;font-weight:600;opacity:.75;letter-spacing:.02em}",
      ".pl-head h2{margin:4px 0 2px;font:700 26px/1.15 var(--serif,inherit);letter-spacing:-.02em}",
      ".pl-head p{margin:0;font-size:14px;opacity:.8}",
      ".pl-nav{display:flex;gap:8px;margin-top:12px}",
      ".pl-nav button{border:0;border-radius:999px;padding:6px 12px;background:rgba(255,255,255,.16);color:#fff;font:600 13px/1 inherit;font-family:inherit;cursor:pointer}",
      ".pl-nav button:disabled{opacity:.35}",
      ".pl-tl{list-style:none;margin:0;padding:6px 16px;background:var(--card);border-radius:20px}",
      ".pl-s{display:grid;grid-template-columns:50px 14px 1fr;gap:0 10px;padding:11px 0;position:relative}",
      ".pl-s+.pl-s{border-top:1px solid var(--sep)}",
      ".pl-s .t{font:600 14px/1.3 inherit;font-variant-numeric:tabular-nums;color:var(--ink2,var(--ink))}",
      ".pl-s .dot{width:10px;height:10px;border-radius:50%;margin-top:4px;background:var(--k,var(--ter));box-shadow:0 0 0 3px color-mix(in srgb,var(--k,var(--ter)) 22%,transparent)}",
      ".pl-s .b{min-width:0}",
      ".pl-s .tt{font-weight:600;font-size:15.5px;line-height:1.3}",
      ".pl-s .nt{margin-top:2px;font-size:13.5px;line-height:1.4;color:var(--sec)}",
      ".pl-s .pill{display:inline-block;margin-top:6px;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;color:var(--k);background:color-mix(in srgb,var(--k) 14%,transparent)}",
      ".pl-s.opt .tt{color:var(--sec)}",
      ".pl-box{background:color-mix(in srgb,var(--lime,#C9F27A) 22%,var(--card));border-radius:18px;padding:12px 16px;margin-top:10px}",
      ".pl-box h3{margin:0 0 4px;font-size:14px}",
      ".pl-box ul{margin:0;padding-left:18px;font-size:13.5px;line-height:1.45;color:var(--ink2,var(--ink))}",
      ".pl-warn{background:color-mix(in srgb,var(--orange,#FF9500) 16%,var(--card));border-radius:18px;padding:12px 16px;margin-bottom:10px;font-size:14px}",
      ".pl-notes ul{margin:0;padding:12px 16px 12px 32px;font-size:14px;line-height:1.5}",
      ".pl-today .tl{display:grid;gap:6px;padding:12px 16px}",
      ".pl-today .tl div{display:grid;grid-template-columns:48px 1fr;gap:10px;font-size:14.5px}",
      ".pl-today .tl b{font-variant-numeric:tabular-nums;color:var(--accent)}"
    ].join("\n");
    document.head.appendChild(st);
  }
  var PLAN_K = { booked: "var(--accent,#0F8A55)", food: "var(--orange,#FF9500)", sight: "#2F7FD8", travel: "#7A8B83", night: "#8E5BD8", optional: "var(--ter)", todo: "var(--red,#FF3B30)" };
  function planDays() { return (T.plan && T.plan.days) || []; }
  function planDay(iso) { return planDays().filter(function (d) { return d.date === iso; })[0] || null; }
  function planPick() {
    var days = planDays(); if (!days.length) return null;
    if (S.planDay && planDay(S.planDay)) return planDay(S.planDay);
    var t = toIso(today());
    return planDay(t) || (t < days[0].date ? days[0] : days[days.length - 1]);
  }
  function planStop(s) {
    var k = PLAN_K[s[3]] || "var(--ter)";
    return h("li", { class: "pl-s" + (s[3] === "optional" ? " opt" : ""), style: "--k:" + k },
      h("span", { class: "t" }, s[0] || ""), h("i", { class: "dot" }),
      h("div", { class: "b" }, h("div", { class: "tt" }, s[1]), s[2] ? h("div", { class: "nt" }, s[2]) : null,
        PLAN_TAG[s[3]] ? h("span", { class: "pill" }, PLAN_TAG[s[3]]) : null));
  }
  function viewPlan() {
    planCss();
    var days = planDays();
    if (!days.length) return [large("Day by day", "No plan in this profile yet")];
    var d = planPick(), idx = days.indexOf(d), city = d.city, cities = [];
    days.forEach(function (x) { if (cities.indexOf(x.city) < 0) cities.push(x.city); });
    var tIso = toIso(today());
    function pick(iso) { S.planDay = iso; paint(true); var v = $("#view"); if (v && v.scrollIntoView) window.scrollTo({ top: 0, behavior: "smooth" }); }
    var chips = h("div", { class: "pl-chips", role: "group", "aria-label": "City" }, cities.map(function (c) {
      return h("button", { type: "button", "aria-pressed": String(c === city), onclick: function () { if (c !== city) pick(days.filter(function (x) { return x.city === c; })[0].date); } }, c);
    }));
    var strip = h("div", { class: "pl-strip", role: "group", "aria-label": "Day" }, days.map(function (x) {
      var dt = pd(x.date);
      return h("button", { type: "button", class: "pl-d" + (x.date === tIso ? " today" : ""), "data-date": x.date, "aria-pressed": String(x === d), onclick: function () { pick(x.date); } },
        h("span", { class: "w" }, x.date === tIso ? "Today" : WD[dt.getDay()]), h("span", { class: "n" }, String(dt.getDate())), h("span", { class: "c" }, x.city));
    }));
    var head = h("header", { class: "pl-head", "data-anchor": "day" },
      h("p", { class: "k" }, fd(d.date) + " · " + d.city + " · Day " + (idx + 1) + " of " + days.length),
      h("h2", null, d.title), d.sub ? h("p", null, d.sub) : null,
      h("div", { class: "pl-nav" },
        h("button", { type: "button", disabled: idx === 0, onclick: function () { pick(days[idx - 1].date); } }, "‹ " + (idx > 0 ? fds(days[idx - 1].date) : "")),
        h("button", { type: "button", disabled: idx === days.length - 1, onclick: function () { pick(days[idx + 1].date); } }, (idx < days.length - 1 ? fds(days[idx + 1].date) : "") + " ›")));
    var left = [head];
    if (d.warn) left.push(h("div", { class: "pl-warn" }, d.warn));
    left.push(h("ol", { class: "pl-tl", "data-anchor": "timeline" }, d.stops.map(planStop)));
    var right = [];
    (d.boxes || []).forEach(function (b) { right.push(h("div", { class: "pl-box" }, h("h3", null, b.t), h("ul", null, b.l.map(function (x) { return h("li", null, x); })))); });
    var nb = (T.plan.notes || []).filter(function (n) { return n.t === city || (city !== "Seoul" && n.t === "Japan"); })[0];
    if (nb) right.push(h("details", { class: "dis group pl-notes", "data-anchor": "notes", style: "margin-top:12px" }, h("summary", { class: "gh" }, h("h2", null, nb.t + " tips"), h("span", { class: "r" }, chev())),
      h("ul", null, nb.l.map(function (x) { return h("li", null, x); }))));
    var todoN = days.reduce(function (a, x) { return a + x.stops.filter(function (s) { return s[3] === "todo"; }).length; }, 0);
    var out = [large("Day by day", days.length + " days, " + fds(days[0].date) + " to " + fds(days[days.length - 1].date) + (todoN ? ", " + plural(todoN, "thing", "things") + " still to book" : ""),
      [h("a", { class: "btn sm soft", href: "#trip" }, ic("route"), "Trip")]), chips, strip,
      h("div", { class: "cols" }, h("div", { class: "col" }, left), h("div", { class: "col" }, right.length ? right : [h("p", { class: "gf" }, T.plan.by || "")]))];
    setTimeout(function () { var b = document.querySelector('.pl-d[aria-pressed="true"]'); if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "center" }); }, 0);
    return out;
  }
  /* Day by day, up front: today's (or the first) planned day with its next stops and a strip of the days ahead. */
  function planFeature(iso) {
    var days = planDays(); if (!days.length) return null;
    planCss();
    var d = planDay(iso), cur = d || (iso < days[0].date ? days[0] : days.filter(function (x) { return x.date > iso; })[0]);
    if (!cur) return null;
    var stops = cur.stops;
    if (d) { var nowT = clock(chapter(d.ch) ? chapter(d.ch).tz : "Asia/Tokyo"); stops = d.stops.filter(function (s) { return !s[0] || s[0] >= nowT; }); if (!stops.length) stops = d.stops.slice(-2); }
    function open(x) { S.planDay = x; go("plan"); }
    var ahead = days.filter(function (x) { return x.date >= cur.date; }).slice(0, 12);
    return h("section", { class: "pfeat", "data-anchor": "plan", "data-ch": cur.ch },
      h("button", { class: "pf-top", type: "button", onclick: function () { open(cur.date); } },
        h("span", { class: "pf-k" }, ic("route"), d ? "Today in " + cur.city : (iso < days[0].date ? "Day by day starts " : "Next planned day, ") + fd(cur.date)),
        h("span", { class: "pf-t" }, cur.title),
        h("span", { class: "pf-tl" }, stops.slice(0, 4).map(function (s) { return h("span", null, h("b", null, s[0] || "·"), h("span", null, s[1])); })),
        h("span", { class: "pf-go" }, d ? "Open today's plan" : "Open the day", ic("right"))),
      h("div", { class: "pl-strip pf-strip", role: "group", "aria-label": "Days" }, ahead.map(function (x) {
        var dt = pd(x.date);
        return h("button", { type: "button", class: "pl-d" + (x.date === iso ? " today" : ""), "aria-pressed": String(x === cur), onclick: function () { open(x.date); } },
          h("span", { class: "w" }, x.date === iso ? "Today" : WD[dt.getDay()]), h("span", { class: "n" }, String(dt.getDate())), h("span", { class: "c" }, x.city));
      }), h("a", { class: "pl-d pf-all", href: "#plan" }, h("span", { class: "w" }, "All"), h("span", { class: "n" }, String(days.length)), h("span", { class: "c" }, "days"))));
  }

  /* ---------- Money ---------- */
  function rateOf(cur) { var r = T.rates.list.filter(function (x) { return x[0] === cur; })[0]; return r ? r[1] : 1; }
  function curOptions(sel) { return T.rates.list.map(function (r) { return h("option", { value: r[0], selected: r[0] === sel }, r[0]); }); }
  function viewMoney() {
    var t = totals(), all = items();
    var total = h("section", { class: "total", "data-anchor": "total" },
      h("p", { class: "k" }, "Whole trip, my share"),
      h("p", { class: "v" }, money(t.paid + t.lo), t.hi > t.lo ? h("small", null, "to " + money(t.paid + t.hi)) : null),
      moneyBar(t),
      h("p", { class: "legend" }, h("span", { style: "--k:var(--blue)" }, money(t.paid) + " paid"), h("span", { style: "--k:var(--orange)" }, range(t.lo, t.hi) + " to pay"), t.spentAll ? h("span", { style: "--k:var(--ter)" }, money(t.spentAll) + " spent on the road") : null));

    function amountCell(it) {
      return cell({ title: it.title, sub: it.kind === "cost" ? it.price : whenOf(it), trail: h("span", { class: "tr" }, range(it.low, it.high), chev()), onclick: function () { openItem(it.id); } });
    }
    var due = all.filter(function (it) { return it.low !== undefined && it.status !== "paid" && it.high > 0 && it.cat !== "Daily spending"; });
    var daysB = all.filter(function (it) { return it.cat === "Daily spending"; });
    var dueLo = due.reduce(function (s, it) { return s + it.low; }, 0), dueHi = due.reduce(function (s, it) { return s + it.high; }, 0);
    var paid = all.filter(function (it) { return it.low !== undefined && it.status === "paid"; });

    var byC = {}, order = [];
    all.forEach(function (it) { if (it.low === undefined) return; if (!byC[it.ch]) { byC[it.ch] = { lo: 0, hi: 0 }; order.push(it.ch); } byC[it.ch].lo += it.low; byC[it.ch].hi += it.status === "paid" ? it.low : it.high; });
    var maxc = Math.max.apply(null, order.map(function (k) { return byC[k].hi; }).concat([1]));
    var countries = list(order.filter(function (k) { return byC[k].hi > 0; }).map(function (k) {
      var c = chapter(k);
      return h("div", { class: "cell has-lead", "data-ch": k }, tile(c ? "pin" : "doc", k),
        h("span", null, h("span", { class: "tt" }, c ? c.name : "Whole trip"), h("i", { class: "cbar", style: "width:" + Math.max(4, byC[k].hi / maxc * 100) + "%" })),
        h("span", { class: "tr" }, range(byC[k].lo, byC[k].hi)));
    }));

    var ac = activeChapter(), P = phaseNow(), cur = P.phase === "during" && ac ? ac.cur : "VND";
    var res = h("span", { class: "tr", style: "color:var(--ink);font-weight:600" }, "A$0"), rateNote = h("span", { class: "st" }, "");
    function conv() {
      var a = num($("#cv-amt") && $("#cv-amt").value, 0), c = $("#cv-cur") ? $("#cv-cur").value : cur, r = rateOf(c);
      res.textContent = !a ? "A$0" : c === "AUD" ? money(a) : "A$" + (a / r).toLocaleString("en-AU", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
      rateNote.textContent = c === "AUD" ? "" : "A$1 is about " + r.toLocaleString("en-AU") + " " + c + ", rates of " + T.rates.date;
    }
    var converter = list([
      h("div", { class: "inrow" }, h("label", { for: "cv-amt" }, "Amount"), h("input", { type: "number", id: "cv-amt", inputmode: "decimal", min: "0", step: "any", placeholder: "0", oninput: conv })),
      h("div", { class: "inrow", style: "box-shadow:inset 0 .5px 0 var(--sep)" }, h("label", { for: "cv-cur" }, "Currency"), h("select", { id: "cv-cur", onchange: conv }, curOptions(cur))),
      h("div", { class: "cell", style: "box-shadow:inset 0 .5px 0 var(--sep)" }, h("span"), h("span", null, h("span", { class: "tt" }, "In Australian dollars"), rateNote), res)]);
    setTimeout(conv, 0);

    var log = spends(), daily = { low: t.bLo, high: t.bHi };
    var spend = list([log.slice(0, 30).map(function (s) {
      return cell({ title: str(s.what), sub: [s.date ? fd(s.date) : "", str(s.cat), s.cur && s.cur !== "AUD" && s.orig ? Number(s.orig).toLocaleString("en-AU") + " " + s.cur : ""].filter(Boolean).join(", "),
        trail: h("span", { class: "tr" }, money(num(s.amount, 0)), twoTap("spend-" + s.id, "Delete", function () { dropEntry(s.id); }, "danger")) });
    }), cell({ cls: "blue", title: "Log spending", onclick: openSpend, trail: h("span") })]);

    var shared = spAll().reduce(function (a, e) { return a + myShare(e); }, 0);
    var left = [splitCard(), splitGroup(6), total,
      group("Still to book", h("span", { class: "r" }, range(dueLo, dueHi)), list(due.map(amountCell)), "due"),
      group("Daily budget", h("span", { class: "r" }, range(t.bLo, t.bHi)), list(daysB.map(function (it) {
        return cell({ lead: tile("coins", it.ch), title: it.title, sub: it.price, trail: h("span", { class: "tr" }, range(it.low, it.high), chev()), onclick: function () { openItem(it.id); } });
      })), "budget", "Food, local transport, activities and extras, researched from local prices. A sensible target is about " + money((t.bLo + t.bHi) / 2) + ". Tap a stop for prices."),
      group("Spending", null, spend, "log", "Budget for food, transport and activities " + range(daily.low, daily.high) + ", " + range(Math.max(0, daily.low - t.spentBudget), Math.max(0, daily.high - t.spentBudget)) + " left. " + (shared ? "Includes " + money(shared) + ", your half of shared expenses. " : "") + "Shopping is not counted against it.")];
    var right = [group("Converter", null, converter, "converter"),
      group("By country", null, countries, "country"),
      oldLedger(),
      h("details", { class: "dis group", "data-anchor": "paid" }, h("summary", { class: "gh" }, h("h2", null, "Paid"), h("span", { class: "r" }, money(t.booked), " ", chev())), list(paid.map(amountCell)))];
    return [large("Money", "Every amount is my share in A$", [h("button", { class: "btn sm soft", type: "button", onclick: function () { openSplit(); } }, ic("plus"), "Shared"), h("button", { class: "btn sm soft", type: "button", onclick: openSpend }, ic("plus"), "Spending")]),
      h("div", { class: "cols" }, h("div", { class: "col" }, left), h("div", { class: "col" }, right))];
  }

  /* ---------- Split: shared expenses between the two of us, synced to a private GitHub file ----------
     Every entry: { kind: "exp" | "pay", what, date, cur, orig, aud, paidBy: "phil" | "sam", shares: { phil, sam } (A$ each one owes
     for it), mode, cat, by, at, del }. A payment is the payer covering the receiver's whole share, so one formula gives the balance:
     what Sam owes Phil = sum of shares.sam where Phil paid, minus shares.phil where Sam paid.
     Entries merge by id, newest `at` wins, deletes are kept as del:true so they reach the other phone. */
  var MEID = PR ? "sam" : "phil", OTID = PR ? "phil" : "sam";
  var SPK = "wt-split:" + MEID;
  var SP = { entries: {}, dirty: {}, sha: null, etag: null, last: 0, status: "idle", msg: "", busy: false, timer: null, fails: 0 };
  try { var spSaved = JSON.parse(localStorage.getItem(SPK) || "null"); if (spSaved) { SP.entries = spSaved.entries || {}; SP.dirty = spSaved.dirty || {}; SP.sha = spSaved.sha || null; SP.etag = spSaved.etag || null; SP.last = spSaved.last || 0; } } catch (e) { /* storage blocked */ }
  function spSave() { try { localStorage.setItem(SPK, JSON.stringify({ entries: SP.entries, dirty: SP.dirty, sha: SP.sha, etag: SP.etag, last: SP.last })); } catch (e) { /* ignore */ } }
  function r2(n) { return Math.round(n * 100) / 100; }
  function nameOf(id) { return id === MEID ? "You" : OTHER; }
  function syncCfg() {
    var o = {}; try { o = JSON.parse(localStorage.getItem("wt-sync") || "{}") || {}; } catch (e) { o = {}; }
    var b = T.sync || {};
    return { repo: o.repo || b.repo || "watson3975-maker/trip-expenses", path: b.path || "split.json", token: o.token || b.token || "" };
  }
  /* The open items of the old ledger become the first entries, the same on both phones. */
  function seedEntries() {
    var out = {};
    (T.ledger || []).forEach(function (l) {
      if (l.settled) return;
      var a = Math.abs(l.aud || 0), sam = (l.aud || 0) < 0;
      var w = l.text.replace(/^Sam paid /, "").replace(/ for both$/, "");
      out["seed-" + l.id] = { kind: "exp", what: w.charAt(0).toUpperCase() + w.slice(1), note: l.detail, date: "2026-12-01", cur: "AUD", orig: r2(a * 2), aud: r2(a * 2),
        paidBy: sam || !l.aud ? "sam" : "phil", shares: { phil: a, sam: a }, mode: "half", cat: "Activities", by: "phil", at: 1, pre: true, open: !l.aud };
    });
    return out;
  }
  function spAll() {
    var seeds = seedEntries(), out = [], id;
    for (id in seeds) if (!SP.entries[id]) out.push(spWith(id, seeds[id]));
    for (id in SP.entries) out.push(spWith(id, SP.entries[id]));
    return out.filter(function (e) { return !e.del; }).sort(function (a, b) { return str(b.date).localeCompare(str(a.date)) || (num(b.made, 0) - num(a.made, 0)) || (b.at - a.at); });
  }
  function spWith(id, e) { var o = { id: id }; for (var k in e) o[k] = e[k]; return o; }
  function spGet(id) { var e = SP.entries[id] || seedEntries()[id]; return e ? spWith(id, e) : null; }
  /* Positive: OTHER owes me. */
  function spBalance() {
    var s = 0;
    spAll().forEach(function (e) {
      var sh = e.shares || {};
      if (e.paidBy === MEID) s += num(sh[OTID], 0); else s -= num(sh[MEID], 0);
    });
    return r2(s);
  }
  function myShare(e) { return e.kind === "exp" && !e.pre ? num((e.shares || {})[MEID], 0) : 0; }
  function spPut(id, data) {
    var prev = SP.entries[id] || seedEntries()[id] || {}, o = {}, k;
    for (k in prev) o[k] = prev[k];
    for (k in data) o[k] = data[k];
    o.at = Date.now(); o.by = o.by || MEID; o.ed = MEID;
    if (!o.made) o.made = o.at;
    SP.entries[id] = o; SP.dirty[id] = o.at; spSave(); paint(); spSync(true);
  }
  function spNewId() { return MEID + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* GitHub file sync. GET with If-None-Match is cheap when nothing changed; PUT needs the file's sha, and on a clash
     we fetch again, merge and retry. */
  function b64e(s) { return btoa(unescape(encodeURIComponent(s))); }
  function b64d(s) { return decodeURIComponent(escape(atob(String(s).replace(/\s/g, "")))); }
  function spUrl(c) { return "https://api.github.com/repos/" + c.repo + "/contents/" + c.path.split("/").map(encodeURIComponent).join("/"); }
  function spHeaders(c, extra) { var hd = { Authorization: "Bearer " + c.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }; for (var k in extra || {}) hd[k] = extra[k]; return hd; }
  function spMerge(remote) {
    var changed = false;
    for (var id in remote) {
      var r = remote[id], l = SP.entries[id];
      if (!r || typeof r !== "object") continue;
      if (!l || num(r.at, 0) > num(l.at, 0)) { SP.entries[id] = r; changed = true; if (SP.dirty[id] && num(r.at, 0) >= SP.dirty[id]) delete SP.dirty[id]; }
      else if (l && num(r.at, 0) === num(l.at, 0) && SP.dirty[id]) delete SP.dirty[id];
    }
    return changed;
  }
  function spStatus(st, msg) { var ch = SP.status !== st || SP.msg !== msg; SP.status = st; SP.msg = msg || ""; if (ch && (S.view === "money" || S.view === "today")) paint(); }
  function spPull(c, fresh) {
    var hd = fresh || !SP.etag ? {} : { "If-None-Match": SP.etag };
    return fetch(spUrl(c), { headers: spHeaders(c, hd), cache: "no-store" }).then(function (r) {
      if (r.status === 304) return false;
      if (r.status === 404) { SP.sha = null; SP.etag = null; return "missing"; }
      if (r.status === 401 || r.status === 403) throw { auth: true, status: r.status };
      if (!r.ok) throw { status: r.status };
      SP.etag = r.headers.get("ETag") || null;
      return r.json().then(function (j) {
        SP.sha = j.sha;
        var doc = {}; try { doc = JSON.parse(b64d(j.content || "")) || {}; } catch (e) { doc = {}; }
        return spMerge(doc.entries || {});
      });
    });
  }
  function spPush(c, tries) {
    var ids = Object.keys(SP.dirty);
    if (!ids.length) return Promise.resolve();
    var sent = {}; ids.forEach(function (id) { sent[id] = SP.dirty[id]; });
    var keys = Object.keys(SP.entries).sort(), ent = {};
    keys.forEach(function (k) { ent[k] = SP.entries[k]; });
    var first = SP.entries[ids[0]] || {}, who = MEID === "phil" ? (PR ? PR.me : "Phil") : "Sam";
    var msg = who + ": " + (first.del ? "removed " : "") + str(first.what || (first.kind === "pay" ? "Settled up" : "expense")).slice(0, 60) + (first.aud ? " A$" + first.aud : "") + (ids.length > 1 ? " and " + (ids.length - 1) + " more" : "");
    var body = { message: msg, content: b64e(JSON.stringify({ v: 1, note: "World Tour shared expenses. Written by the app, newest 'at' wins per entry.", entries: ent }, null, 1)) };
    if (SP.sha) body.sha = SP.sha;
    return fetch(spUrl(c), { method: "PUT", headers: spHeaders(c, { "Content-Type": "application/json" }), body: JSON.stringify(body) }).then(function (r) {
      if (r.status === 409 || r.status === 422) {
        if (tries >= 3) throw { status: r.status };
        return spPull(c, true).then(function () { return spPush(c, tries + 1); });
      }
      if (r.status === 401 || r.status === 403 || r.status === 404) throw { auth: true, status: r.status };
      if (!r.ok) throw { status: r.status };
      return r.json().then(function (j) {
        SP.sha = j.content && j.content.sha; SP.etag = null;
        ids.forEach(function (id) { if (SP.dirty[id] === sent[id]) delete SP.dirty[id]; });
      });
    });
  }
  function spSync(soon) {
    var c = syncCfg();
    clearTimeout(SP.timer);
    if (!c.token) { spStatus("local", "Only on this phone. Add the sync key in Info, About this app."); return; }
    if (SP.busy) { SP.again = true; return; }
    if (soon === "later") { SP.timer = setTimeout(spSync, Math.min(120000, 15000 * Math.pow(2, SP.fails))); return; }
    if (typeof navigator !== "undefined" && navigator.onLine === false) { spStatus("offline", "Offline"); SP.timer = setTimeout(spSync, 20000); return; }
    SP.busy = true; SP.again = false;
    spPull(c).then(function (ch) {
      if (ch === true) paint();
      return spPush(c, 0);
    }).then(function () {
      SP.fails = 0; SP.last = Date.now(); spSave(); SP.status = "ok"; SP.msg = ""; if (S.view === "money" || S.view === "today" || S.view === "info") paint();
    }, function (err) {
      SP.fails = Math.min(SP.fails + 1, 3); spSave();
      spStatus(err && err.auth ? "auth" : "offline", err && err.auth ? "The sync key was refused (" + err.status + "). Check it in Info, About this app." : "Can't reach the sync right now");
    }).then(function () {
      SP.busy = false;
      if (SP.again) spSync(); else if (!document.hidden) spSync("later");
    });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) spSync(); });
  window.addEventListener("online", function () { spSync(); });
  function spAgo() {
    if (!SP.last) return "";
    var m = Math.round((Date.now() - SP.last) / 60000);
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.round(m / 60) + " h ago";
  }
  function spLine() {
    var n = Object.keys(SP.dirty).length;
    if (SP.status === "local") return "Only on this phone";
    if (SP.status === "auth") return "Sync key refused";
    if (n) return plural(n, "change", "changes") + " waiting to sync";
    if (SP.status === "offline") return "Offline" + (SP.last ? ", synced " + spAgo() : "");
    return SP.last ? "Synced with " + OTHER + " " + spAgo() : "Syncing";
  }

  /* ---------- Split UI ---------- */
  var CAT_IC = { Food: "coins", Transport: "train", Activities: "ticket", Shopping: "bag", Stay: "bed", Other: "doc" };
  function owedLine(b) { return !b ? "All square" : b > 0 ? OTHER + " owes you" : "You owe " + OTHER; }
  function splitCard(compact) {
    var b = spBalance(), st = SP.status;
    return h("section", { class: "splitc" + (compact ? " sm" : ""), "data-anchor": "sam" },
      h("div", { class: "sp-top" }, h("span", { class: "k" }, "Split with " + OTHER),
        h("button", { class: "sp-sync s-" + (Object.keys(SP.dirty).length && st === "ok" ? "busy" : st), type: "button", onclick: function () { if (SP.status === "local" || SP.status === "auth") go("info/about"); else { spSync(); toast("Syncing"); } } }, h("i"), spLine())),
      h("p", { class: "sp-who" }, owedLine(b)),
      h("p", { class: "sp-v" }, "A$" + Math.floor(Math.abs(b) + 1e-9).toLocaleString("en-AU"), h("small", null, "." + ("0" + Math.round(Math.abs(b) * 100) % 100).slice(-2))),
      h("div", { class: "sp-acts" },
        h("button", { class: "btn sm", type: "button", onclick: function () { openSplit(); } }, ic("plus"), "Add expense"),
        h("button", { class: "btn sm ghost", type: "button", disabled: !b || null, onclick: openSettle }, "Settle up")));
  }
  function spCell(e) {
    var sh = e.shares || {}, mine = e.paidBy === MEID, amt = mine ? num(sh[OTID], 0) : num(sh[MEID], 0);
    var orig = e.cur && e.cur !== "AUD" ? Number(e.orig).toLocaleString("en-AU") + " " + e.cur : money(e.aud);
    var sub = e.kind === "pay" ? (mine ? "You paid " + OTHER : OTHER + " paid you") + ", " + fd(e.date)
      : e.open ? (mine ? "You" : OTHER) + " paid. Add the price" : (mine ? "You" : OTHER) + " paid " + orig + (e.date ? ", " + fds(e.date) : "");
    var trail = e.kind === "pay" ? h("span", { class: "tr sp-amt" }, money(e.aud))
      : e.open ? h("span", { class: "tr" }, h("span", { class: "tag s-tobook" }, "Add price"), chev())
      : !amt ? h("span", { class: "tr sp-amt n" }, "Not involved")
      : h("span", { class: "tr sp-amt " + (mine ? "plus" : "minus") }, h("small", null, mine ? "you lent" : "you owe"), r2(amt).toLocaleString("en-AU", { style: "currency", currency: "AUD", currencyDisplay: "narrowSymbol" }).replace("$", "A$"));
    return cell({ lead: tile(e.kind === "pay" ? "check" : CAT_IC[e.cat] || "coins", "trip"), title: str(e.what) || (e.kind === "pay" ? "Settled up" : "Expense"), sub: sub, trail: trail, onclick: function () { e.kind === "pay" ? openSettle(e.id) : openSplit(e.id); } });
  }
  function splitGroup(limit) {
    var all = spAll(), shown = limit && !S.spAll ? all.slice(0, limit) : all;
    var kids = shown.map(spCell);
    if (all.length > shown.length) kids.push(cell({ cls: "blue", title: "Show all " + all.length, onclick: function () { S.spAll = true; paint(true); }, trail: h("span") }));
    if (!all.length) kids.push(h("p", { class: "gf", style: "padding:14px 16px" }, "Nothing shared yet. Paid for dinner? Add it and the app keeps the score."));
    return group("Shared expenses", h("span", { class: "r" }, plural(all.length, "entry", "entries")), list(kids), "split");
  }
  function oldLedger() {
    var done = (T.ledger || []).filter(function (l) { return l.settled; });
    if (!done.length) return null;
    return h("details", { class: "dis group", "data-anchor": "ledger" }, h("summary", { class: "gh" }, h("h2", null, "Settled before the trip"), h("span", { class: "r" }, plural(done.length, "item", "items"), " ", chev())),
      list(done.map(function (l) { return cell({ title: l.text, sub: l.detail, clamp: true, trail: h("span", { class: "tr" }, l.aud ? money(Math.abs(l.aud)) : "", " ", h("span", { class: "tag s-paid" }, "Settled")) }); })));
  }
  function openSplit(id) { S.sheet = { t: "split", id: id || null, paidBy: null, mode: null }; showSheet(); if (!id) autoFocus("#xs-amt"); }
  function openSettle(id) { S.sheet = { t: "settle", id: typeof id === "string" ? id : null }; showSheet(); }
  function segBtns(label, opts, cur, fn) {
    return h("div", { class: "seg", role: "group", "aria-label": label }, opts.map(function (o) {
      return h("button", { type: "button", "aria-pressed": String(cur === o[0]), onclick: function () { fn(o[0]); } }, o[1]);
    }));
  }
  function splitSheet() {
    var sh = S.sheet, e = sh.id ? spGet(sh.id) : null;
    var ac = activeChapter(), P = phaseNow(), cur0 = e ? e.cur : P.phase === "during" && ac ? ac.cur : "AUD";
    if (!sh.paidBy) sh.paidBy = e ? e.paidBy : MEID;
    if (!sh.mode) sh.mode = e ? e.mode || "half" : "half";
    var payer = sh.paidBy, other = payer === MEID ? OTID : MEID;
    var out = h("span", { class: "val" }, ""), shareOut = h("p", { class: "sp-res" }, "");
    function vals() {
      var a = num($("#xs-amt").value, 0), c = $("#xs-cur").value, rate = rateOf(c), aud = r2(a / rate), s = {};
      if (sh.mode === "full") { s[payer] = 0; s[other] = aud; }
      else if (sh.mode === "exact") { var mineO = Math.min(a, num($("#xs-mine") && $("#xs-mine").value, 0)), m = r2(mineO / rate); s[MEID] = m; s[OTID] = r2(aud - m); }
      else { s.phil = r2(aud / 2); s.sam = r2(aud - s.phil); }
      return { a: a, c: c, aud: aud, s: s };
    }
    function upd() {
      var v = vals();
      out.textContent = v.a && v.c !== "AUD" ? "About " + money(v.aud) : "";
      var owe = payer === MEID ? v.s[OTID] : v.s[MEID];
      shareOut.textContent = !v.a ? "" : !owe ? "Nobody owes anything for this." : (payer === MEID ? OTHER + " owes you " : "You owe " + OTHER + " ") + "A$" + owe.toFixed(2) + ".";
    }
    function rerender() { var keep = {}; ["xs-amt", "xs-cur", "xs-what", "xs-cat", "xs-date", "xs-mine"].forEach(function (k) { var el = $("#" + k); if (el) keep[k] = el.value; }); sh.keep = keep; drawSheet(); }
    var k = sh.keep || {};
    var mineVal = k["xs-mine"] !== undefined ? k["xs-mine"] : e && e.mode === "exact" ? String(r2(num((e.shares || {})[MEID], 0) * rateOf(e.cur))) : "";
    var form = h("form", { style: "display:grid;gap:20px", onsubmit: function (ev) {
      ev.preventDefault();
      var v = vals(), what = $("#xs-what").value.trim();
      if (!what || v.a <= 0) { toast("Add what it was and the amount."); return; }
      spPut(sh.id || spNewId(), { kind: "exp", what: what.slice(0, 120), date: $("#xs-date").value || toIso(today()), cur: v.c, orig: v.a, aud: v.aud, paidBy: payer, shares: v.s, mode: sh.mode, cat: $("#xs-cat").value, open: false, del: false });
      toast(sh.id ? "Saved" : "Added " + money(v.aud)); closeSheet();
    } },
      list([
        h("div", { class: "frow" }, h("label", { for: "xs-amt" }, "Amount"), h("input", { type: "number", id: "xs-amt", min: "0", step: "any", inputmode: "decimal", required: true, placeholder: "0", value: k["xs-amt"] !== undefined ? k["xs-amt"] : e && e.orig ? String(e.orig) : "", oninput: upd })),
        h("div", { class: "frow" }, h("label", { for: "xs-cur" }, "Currency"), h("select", { id: "xs-cur", onchange: upd, style: "border:0;background:none;font-size:17px;text-align:right;color:var(--blue)" }, curOptions(k["xs-cur"] || cur0))),
        h("div", { class: "frow" }, h("span", { class: "lb" }, "In A$"), out),
        h("div", { class: "frow" }, h("label", { for: "xs-what" }, "What"), h("input", { type: "text", id: "xs-what", placeholder: "Dinner in Hongdae", maxlength: "120", required: true, value: k["xs-what"] !== undefined ? k["xs-what"] : e ? str(e.what) : "" })),
        h("div", { class: "frow" }, h("label", { for: "xs-cat" }, "Type"), h("select", { id: "xs-cat", style: "border:0;background:none;font-size:17px;text-align:right;color:var(--blue)" }, CATS.map(function (c) { return h("option", { value: c, selected: c === (k["xs-cat"] || (e ? e.cat : "Food")) }, c); }))),
        h("div", { class: "frow" }, h("label", { for: "xs-date" }, "Date"), h("input", { type: "date", id: "xs-date", value: k["xs-date"] || (e ? e.date : toIso(today())) }))]),
      h("div", { class: "sp-q" }, h("p", { class: "lb2" }, "Who paid"), segBtns("Who paid", [[MEID, "You"], [OTID, OTHER]], payer, function (v) { sh.paidBy = v; rerender(); })),
      h("div", { class: "sp-q" }, h("p", { class: "lb2" }, "Split"), segBtns("Split", [["half", "Half each"], ["full", other === MEID ? "All yours" : "All " + OTHER + "'s"], ["exact", "Exact"]], sh.mode, function (v) { sh.mode = v; rerender(); }),
        sh.mode === "exact" ? list(h("div", { class: "frow" }, h("label", { for: "xs-mine" }, "Your part"), h("input", { type: "number", id: "xs-mine", min: "0", step: "any", inputmode: "decimal", placeholder: "In the same currency", value: mineVal, oninput: upd }))) : null,
        h("p", { class: "gf", style: "margin:0" }, sh.mode === "full" ? (payer === MEID ? "You paid for " + OTHER + " only." : OTHER + " paid for you only.") : sh.mode === "exact" ? "Type your part. " + OTHER + " gets the rest." : "Split 50/50.")),
      shareOut,
      h("button", { class: "btn", type: "submit" }, e ? "Save" : "Add expense"),
      e ? h("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:12px" },
        h("p", { class: "gf", style: "margin:0" }, e.pre ? "From the old ledger." : "Added by " + (e.by === MEID ? "you" : OTHER) + (e.made ? ", " + new Date(e.made).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")),
        twoTap("xs-del", "Delete", function () { spPut(e.id, { del: true }); toast("Deleted", function () { spPut(e.id, { del: false }); }); closeSheet(); }, "danger")) : null);
    setTimeout(upd, 0);
    return [shead("coins", "trip", e ? "Shared expense" : "Add a shared expense", "Saved in A$ at the stored rate, synced with " + OTHER), form];
  }
  function settleSheet() {
    var sh = S.sheet, e = sh.id ? spGet(sh.id) : null, b = spBalance();
    if (!sh.from) sh.from = e ? e.paidBy : b < 0 ? MEID : OTID;
    var from = sh.from, to = from === MEID ? OTID : MEID;
    var amt0 = e ? e.aud : Math.abs(b);
    var form = h("form", { style: "display:grid;gap:20px", onsubmit: function (ev) {
      ev.preventDefault();
      var a = r2(num($("#st-amt").value, 0));
      if (a <= 0) { toast("Add the amount."); return; }
      var s = {}; s[from] = 0; s[to] = a;
      spPut(sh.id || spNewId(), { kind: "pay", what: $("#st-what").value.trim().slice(0, 120) || (from === MEID ? "You paid " + OTHER : OTHER + " paid you"), date: $("#st-date").value || toIso(today()), cur: "AUD", orig: a, aud: a, paidBy: from, shares: s, mode: "full", cat: "Other", del: false });
      toast("Settled " + money(a)); closeSheet();
    } },
      h("div", { class: "sp-q" }, h("p", { class: "lb2" }, "Who paid whom"), segBtns("Who paid", [[MEID, "You paid " + OTHER], [OTID, OTHER + " paid you"]], from, function (v) { sh.from = v; drawSheet(); })),
      list([
        h("div", { class: "frow" }, h("label", { for: "st-amt" }, "Amount in A$"), h("input", { type: "number", id: "st-amt", min: "0", step: "0.01", inputmode: "decimal", required: true, value: amt0 ? String(r2(amt0)) : "" })),
        h("div", { class: "frow" }, h("label", { for: "st-what" }, "Note"), h("input", { type: "text", id: "st-what", placeholder: "Wise transfer", maxlength: "120", value: e ? str(e.what) : "" })),
        h("div", { class: "frow" }, h("label", { for: "st-date" }, "Date"), h("input", { type: "date", id: "st-date", value: e ? e.date : toIso(today()) }))]),
      h("p", { class: "gf", style: "margin:0" }, !b ? "You're all square." : owedLine(b) + " " + money(Math.abs(b)) + " right now."),
      h("button", { class: "btn", type: "submit" }, e ? "Save" : "Record payment"),
      e ? h("div", { style: "text-align:right" }, twoTap("st-del", "Delete", function () { spPut(e.id, { del: true }); closeSheet(); }, "danger")) : null);
    return [shead("check", "trip", "Settle up", "Log money sent between you, so the balance goes back to zero"), form];
  }
  function syncSettings() {
    var c = syncCfg(), own = {}; try { own = JSON.parse(localStorage.getItem("wt-sync") || "{}") || {}; } catch (e) { own = {}; }
    var inp = h("input", { type: "password", id: "sync-key", placeholder: c.token ? "Key saved" : "github_pat_...", autocomplete: "off", style: "width:100%;padding:10px 12px;border-radius:12px;border:0;background:var(--fill);font:inherit;color:var(--ink)" });
    return h("div", { class: "sync-set", style: "display:grid;gap:8px;margin-top:12px" },
      h("p", { class: "sec-t", style: "margin:0;font-weight:600" }, "Shared expenses sync"),
      h("p", { style: "margin:0" }, spLine() + ". " + (c.token ? (own.token ? "Using the key saved on this phone." : "The key came with the app.") : "Paste the sync key so " + OTHER + "'s phone and yours share one list.")),
      inp,
      h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" },
        h("button", { class: "btn sm", type: "button", onclick: function () { var v = inp.value.trim(); if (!v) { toast("Paste the key first."); return; } own.token = v; try { localStorage.setItem("wt-sync", JSON.stringify(own)); } catch (e) { /* ignore */ } SP.etag = null; toast("Saved. Syncing"); spSync(); } }, "Save key"),
        own.token ? h("button", { class: "btn sm soft", type: "button", onclick: function () { delete own.token; try { localStorage.setItem("wt-sync", JSON.stringify(own)); } catch (e) { /* ignore */ } toast("Removed"); spSync(); paint(true); } }, "Remove") : null,
        h("button", { class: "btn sm soft", type: "button", onclick: function () { SP.etag = null; spSync(); toast("Syncing"); } }, "Sync now")));
  }

  /* ---------- Info ---------- */
  function dis(icon, ch, title, sub, body, anchor, open) {
    return h("details", { class: "dis", "data-anchor": anchor, open: open || null },
      h("summary", { class: "cell has-lead" }, tile(icon, ch), h("span", null, h("span", { class: "tt" }, title), sub ? h("span", { class: "st" }, sub) : null), chev()),
      h("div", { class: "dis-b" }, body));
  }
  function rows(l) { return h("div", { class: "rows" }, l.map(function (r) { return h("div", null, h("span", null, r[0]), h("span", { class: "rv" }, r[1]), r[2] ? h("span", { class: "rs" }, r[2]) : null); })); }
  function contactCell(c) { return cell({ lead: tile("phone", "trip"), title: c.value, sub: c.label, href: "tel:" + c.tel, trail: h("span") }); }
  function viewInfo() {
    var I = T.info, ins = I.insurance, ac = activeChapter(), P = phaseNow(), here = P.phase === "during" && ac ? ac.countries : [];
    var emer = h("div", { class: "dis-b", style: "padding-top:12px" },
      h("div", null, h("div", { class: "em h" }, h("span", null, "Country"), h("span", null, "Police"), h("span", null, "Ambulance")),
        I.emergency.map(function (r) {
          return h("div", { class: "em" + (here.indexOf(r[0]) >= 0 ? " here" : "") }, h("span", null, r[0]),
            h("a", { href: "tel:" + r[1].split(/[ ,]/)[0] }, r[1]), h("a", { href: "tel:" + r[2].split(/[ ,]/)[0] }, r[2]));
        })));
    var bags = items().filter(function (it) { return it.kind === "flight" && it.bags; }).map(function (it) { return [it.title, shortBags(it.bags), fd(it.date) + ", " + it.carrier + ", " + it.bags]; });
    var zones = [["Sydney", "Australia/Sydney"], ["Seoul", "Asia/Seoul"], ["Japan", "Asia/Tokyo"], ["Doha", "Asia/Qatar"], ["South Africa", "Africa/Johannesburg"], ["Zurich, Stuttgart, Milan", "Europe/Zurich"], ["London", "Europe/London"], ["Bali", "Asia/Makassar"], ["Vietnam", "Asia/Ho_Chi_Minh"]];
    if (PR && PR.zones) zones = PR.zones;
    var insWarn = items().some(function (it) { return it.id === "o-insext" && it.status !== "paid" && !it.skip; });
    var insGroup = !ins ? null : group("Insurance", null, list([
        dis("shield", "trip", "ReadySet Premium", ins.policy + (insWarn ? ", needs extending" : ""), [insWarn ? h("p", { class: "note warn" }, "Ends 8 Feb and does not list Vietnam. Extend to 15 Feb and add Vietnam before 8 Feb.") : null,
          rows([["Dates", ins.dates], ["Excess", ins.excess]]), h("p", null, ins.medical), rows(ins.contacts.map(function (c) { return [c.label, h("a", { href: "tel:" + c.tel, class: "link" }, c.value), c.extra]; })),
          h("button", { class: "link", type: "button", onclick: function () { openItem("o-insurance"); } }, "Policy files and notes")], "insurance", insWarn),
        dis("alert", "trip", "If something is stolen", "Six steps, in order", h("ol", null, ins.theft.map(function (s) { return h("li", null, h("span", null, s)); })), "theft"),
        dis("doc", "trip", "What the policy pays", "Limits and exclusions", [rows(ins.limits), h("p", { class: "sec-t" }, "Not covered"), h("ul", { class: "b" }, ins.notCovered.map(function (s) { return h("li", null, s); }))], "limits")]), "insurance-g");
    var bagWords = items().filter(function (it) { return it.kind === "flight" && /^20 kg/.test(it.bags || ""); }).map(function (it) { return it.carrier; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    return [large("Info", ins ? "Safety, insurance and entry rules" : "Safety and entry rules"),
      group("Emergency", null, list([emer, contactCell(I.consular), ins ? contactCell(ins.contacts[0]) : null].filter(Boolean)), "emergency", PR && PR.sosNote ? PR.sosNote : "In South Africa, 112 from a mobile reaches all services. In Europe, 112 works everywhere. Vietnam fire is 114."),
      insGroup,
      group("Travel", null, list([
        dis("bag", "trip", "Bag limits", PR ? "20 kg for " + bagWords.join(" and ") : "20 kg for Peach, Airlink, VietJet and Jetstar", rows(bags), "bags"),
        dis("passport", "trip", "Passports and entry", "Which passport where", h("div", { class: "rows" }, I.passports.map(function (r) {
          return h("div", null, h("span", null, r[0]), h("span", { class: "rv" }), h("span", { class: "rs" }, ME + ": " + r[1] + (r[2] ? ". " + OTHER + ": " + r[2] + "." : "")));
        })), "passports"),
        dis("clock", "trip", "Time zones", "Live clocks", h("div", { class: "rows" }, zones.map(function (z) { return h("div", null, h("span", null, z[0]), h("span", { class: "rv", "data-tz": z[1] }, clock(z[1]))); })), "zones"),
        dis("globe", "trip", "Money and local tips", "Currency and good to know", rows(I.tips), "tips"),
        dis("info", "trip", "About this app", "Updated " + fd(T.updated), [h("p", null, "Tap a booking to change its status, add a ref, seats, notes or the ticket. Changes save on this phone when you leave a field, and work offline."), h("p", null, "Search with ⌘K. The + button logs spending, adds a task or attaches a ticket."), h("p", { class: "sec-t" }, T.endNote), syncSettings(), window.TRIPAPP ? window.TRIPAPP.aboutButtons(h) : null], "about")]), "travel")].filter(Boolean);
  }

  /* ---------- sheets ---------- */
  /* On a phone, focusing a field while the sheet slides up makes iOS scroll the page under the keyboard and the sheet's
     top goes off screen. So only focus straight away with a real keyboard; on touch the person taps the field. */
  var TOUCH = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  function autoFocus(sel) { if (TOUCH) return; setTimeout(function () { var a = $(sel); if (a) a.focus(); }, 80); }
  /* Keep the open sheet inside the part of the screen the keyboard leaves free, so every field can be scrolled to. */
  function fitSheet() {
    var d = $("#sheet"), vv = window.visualViewport;
    if (!d || !vv) return;
    var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    if (!d.open || kb < 80) { d.style.maxHeight = ""; d.style.marginBottom = ""; return; }
    d.style.maxHeight = Math.max(200, vv.height - 10) + "px"; d.style.marginBottom = kb + "px";
  }
  if (window.visualViewport) { window.visualViewport.addEventListener("resize", fitSheet); window.visualViewport.addEventListener("scroll", fitSheet); }
  function showSheet() { closeMenu(); var d = $("#sheet"); drawSheet(); if (!d.open) d.showModal(); d.scrollTop = 0; }
  function openItem(id) { if (!item(id)) return; S.sheet = { t: "item", id: id }; S.viewer = null; showSheet(); }
  function openDay(iso) { S.sheet = { t: "day", iso: iso }; showSheet(); }
  function openSpend() { S.sheet = { t: "spend" }; showSheet(); autoFocus("#sp-amt"); }
  function openNewTask() { S.sheet = { t: "task" }; showSheet(); autoFocus("#tk-text"); }
  function openAttach() { S.sheet = { t: "attach" }; showSheet(); }
  function closeSheet() { S.sheet = null; var d = $("#sheet"); if (d.open) d.close(); }
  function sbar() { return h("div", { class: "sbar" }, h("span", { class: "grab", "aria-hidden": "true" }), h("div", { class: "row" }, h("button", { class: "done", type: "button", onclick: closeSheet }, "Done"))); }
  function shead(icon, ch, title, sub) { return h("div", { class: "shead" }, tile(icon, ch, true), h("div", null, h("h2", null, title), sub ? h("p", null, sub) : null)); }
  function drawSheet() {
    if (!S.sheet) return;
    var d = $("#sheet"), t = S.sheet.t;
    var kids = t === "day" ? daySheet(S.sheet.iso) : t === "spend" ? spendSheet() : t === "task" ? taskSheet() : t === "attach" ? attachSheet() : t === "split" ? splitSheet() : t === "settle" ? settleSheet() : itemSheet(item(S.sheet.id));
    d.replaceChildren(put(h("div", { class: "sheet" }), [sbar()].concat(kids)));
  }
  function frow(label, value) { return h("div", { class: "frow" }, h("span", { class: "lb" }, label), h("span", { class: "val" }, value)); }
  function itemSheet(it) {
    var c = chapter(it.ch), kids = [shead(KIND_IC[it.kind], it.ch, it.title, [KIND[it.kind], c ? c.name : "Whole trip", it.who === "both" ? "both of us" : "just me"].join(", "))];
    kids.push(h("div", { class: "seg", role: "group", "aria-label": "Status" }, Object.keys(STATUS).map(function (k) {
      return h("button", { type: "button", "aria-pressed": String(it.status === k), disabled: !S.db || null, onclick: function () { setStatus(it, k); } }, k === "payhotel" ? "At hotel" : k === "decide" ? "Decide" : k === "free" ? "Free" : STATUS[k]);
    })));
    if (it.kind === "flight") kids.push(h("div", { style: "display:grid;gap:8px" }, it.legs.map(function (l) {
      return h("div", { class: "legcard", "data-ch": it.ch }, h("span", { class: "when" }, fd(l.date || it.date) + (l.no ? ", " + l.no : "") + (l.plus ? ", lands the next day" : "")),
        h("div", { class: "route" }, h("div", { class: "p" }, h("b", null, l.from), h("span", null, (l.dep || "Time open") + ", " + l.fromName)),
          h("div", { class: "m" }, h("span", { class: "ln" }, ic("plane")), h("span", null, l.dur || "")),
          h("div", { class: "p r" }, h("b", null, l.to), h("span", null, (l.arr || "Time open") + (l.plus ? " +1" : "") + ", " + l.toName))));
    })));
    if (it.kind !== "cost" && it.files && it.files.length) kids.push(h("button", { type: "button", class: "showticket", onclick: function () { openTicket(it); } }, ic("ticket"), it.files.length > 1 ? "Show tickets" : "Show ticket", h("span", { class: "n" }, it.files.length > 1 ? String(it.files.length) : "")));
    var acts = [];
    if (it.ref) acts.push(cell({ cls: "blue", title: "Copy booking ref", trail: h("span", { class: "tr" }, it.ref), onclick: function () { copy(it.ref); } }));
    if (it.map) acts.push(cell({ cls: "blue", title: "Open in Maps", href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(it.map), trail: h("span") }));
    if (it.site) acts.push(cell({ cls: "blue", title: it.status === "paid" || it.status === "payhotel" ? "Manage booking" : "Book now", href: it.site, trail: h("span") }));
    if (acts.length) { var al = list(acts); Array.prototype.forEach.call(al.querySelectorAll("a"), function (a) { a.target = "_blank"; a.rel = "noopener"; }); kids.push(al); }

    var info = [];
    if (it.kind !== "cost") info.push(frow("When", whenOf(it) + (it.kind === "stay" ? ", " + plural(gap(pd(it.date), pd(it.end)), "night", "nights") : "")));
    if (it.kind === "stay") { if (it.place) info.push(frow("Where", it.place)); if (it.room) info.push(frow("Room", it.room)); }
    if (it.kind === "train") { info.push(frow("Route", it.from + " to " + it.to)); if (it.time) info.push(frow("Time", [it.time, it.dur].filter(Boolean).join(", "))); }
    if (it.kind !== "stay" && it.carrier) info.push(frow(it.kind === "flight" ? "Airline" : "With", it.carrier));
    if (it.fare) info.push(frow("Fare", it.fare));
    if (it.bags) info.push(frow("Bags", it.bags));
    if (it.price) info.push(frow("Price", it.price));
    if (it.sam) info.push(frow("Sam's share", "About " + money(it.sam)));
    kids.push(group("Details", null, list(info)));

    var moves = it.kind === "flight" || it.kind === "train", hasMoney = it.low !== undefined;
    function saveField(key, raw, el) {
      var v;
      if (key === "low" || key === "high") {
        v = raw === "" ? (key === "high" ? it.low : NaN) : num(raw, NaN);
        if (!isFinite(v)) { toast("Amounts must be numbers in A$."); return; }
      } else v = String(raw).trim().slice(0, key === "note" ? 1200 : 120);
      if (String(v) === String(it[key] === undefined ? "" : it[key])) return;
      var patch = {}; patch[key] = v;
      if (key === "low" && num(it.high, 0) < v) patch.high = v;
      saveEdit(it.id, patch).then(function (ok) { if (ok) { var s = $("#saved-note"); if (s) { s.textContent = "Saved"; setTimeout(function () { s.textContent = ""; }, 1600); } } });
    }
    function inp(key, label, val, attrs) {
      var a = { id: "ed-" + key, value: str(val), disabled: !S.db || null, onchange: function (e) { saveField(key, e.target.value, e.target); } };
      for (var k in attrs) a[k] = attrs[k];
      return h("div", { class: "frow" }, h("label", { for: a.id }, label), h("input", a));
    }
    var edits = [];
    if (it.kind !== "cost") edits.push(inp("ref", "Booking ref", it.ref, { type: "text", autocapitalize: "characters", maxlength: "80", placeholder: "Add" }));
    if (moves) edits.push(inp("seats", "Seats", seatMissing(it.seats) ? "" : it.seats, { type: "text", maxlength: "120", placeholder: "Not picked yet" }));
    if (hasMoney) edits.push(inp("low", "My share", String(it.low), { type: "number", min: "0", step: "0.01", inputmode: "decimal" }));
    if (hasMoney) edits.push(inp("high", "Up to", it.high > it.low ? String(it.high) : "", { type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "If unsure" }));
    var hasMine = S.edits[it.id] && ["status", "ref", "seats", "note", "low", "high"].some(function (k) { return S.edits[it.id][k] !== undefined; });
    kids.push(group("My details", h("span", { class: "r saved", id: "saved-note", "aria-live": "polite" }), list(edits), "edit", S.db ? "Changes save when you leave a field. Amounts in A$." : "Editing works when the app is open in Claude."));
    kids.push(group("Notes", null, list(h("div", { class: "frow ta" }, h("textarea", { id: "ed-note", maxlength: "1200", "aria-label": "Notes", placeholder: "Add a note", disabled: !S.db || null, onchange: function (e) { saveField("note", e.target.value, e.target); } }, str(it.note))))));

    var rel = todos().filter(function (t) { return t.item === it.id && !t.done; });
    if (rel.length) kids.push(group("To do", null, list(rel.map(function (t) { return todoCell(t, "sh-"); }))));

    if (it.kind !== "cost") {
      var rowsF = [];
      it.files.forEach(function (f) {
        var isImg = /^image\//.test(str(f.type)), url = "_blob/" + f.id;
        rowsF.push(h("div", { class: "cell has-lead file" }, h("span", { class: "thumb" }, isImg ? h("img", { src: url, alt: "", loading: "lazy" }) : "PDF"),
          h("span", null, isImg ? h("button", { type: "button", class: "tt", onclick: function () { S.viewer = S.viewer === f.id ? null : f.id; drawSheet(); } }, str(f.name)) : h("button", { type: "button", class: "tt", onclick: function () { openTicket(it, f.id); } }, str(f.name)),
            h("span", { class: "st" }, Math.max(1, Math.round(num(f.size, 0) / 1024)) + " KB" + (f.at ? ", added " + fds(f.at) : ""))),
          h("span", { class: "tr" }, twoTap("file-" + f.id, "Delete", function () { removeFile(it.id, f.id); }, "danger"))));
        if (S.viewer === f.id) rowsF.push(h("div", { class: "viewer" }, h("img", { src: url, alt: str(f.name) })));
      });
      var drop = cell({ cls: "blue drop", lead: h("span", { class: "tile", style: "background:var(--blue)" }, ic("clip")), title: it.files.length ? "Add another file" : "Add the ticket", sub: S.assets ? "PDF, JPG or PNG, or drop a file here" : "Files can't be saved on this device", trail: h("span"), onclick: function () { pickFile(it.id); } });
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("over"); });
      drop.addEventListener("dragleave", function () { drop.classList.remove("over"); });
      drop.addEventListener("drop", function (e) { e.preventDefault(); drop.classList.remove("over"); if (e.dataTransfer && e.dataTransfer.files.length) uploadFiles(it.id, e.dataTransfer.files); });
      rowsF.push(drop);
      kids.push(group("Tickets and files", null, list(rowsF)));
    }
    if (hasMine) kids.push(h("p", { class: "gf", style: "text-align:center" }, twoTap("reset-" + it.id, "Undo all my changes to this booking", function () {
      var keep = {}; ["files", "done", "settled"].forEach(function (k) { if (S.edits[it.id][k] !== undefined) keep[k] = S.edits[it.id][k]; });
      S.edits[it.id] = keep; paint();
      queue("edits/" + it.id, function () { return S.db.doc("edits/" + it.id).set(keep); }).then(function (ok) { if (ok) toast("Back to the original details"); });
    }, "danger")));
    return kids;
  }
  function daySheet(iso) {
    var P = phaseNow(), seg = whereOn(iso), prevSeg = whereOn(toIso(addDays(pd(iso), -1))), dayNo = gap(pd(T.start), pd(iso)) + 1;
    var kids = [shead("cal", seg ? seg.ch : "home", fd(iso), "Day " + dayNo + " of " + (P.N + 1))];
    function place(label, s) {
      var stay = s && s.ch !== "air" ? item(s.item) : null;
      var v = s ? (s.ch === "air" ? "On the plane" : s.label + (stay ? ", " + stay.title : "")) : (iso === T.end ? (ENDS || "Sydney, home") : "Sydney");
      return stay ? cell({ title: label, trail: h("span", { class: "tr" }, v, chev()), onclick: function () { openItem(stay.id); } }) : cell({ title: label, trail: h("span", { class: "tr" }, v) });
    }
    kids.push(list([iso > T.start ? place("Wake up in", prevSeg) : cell({ title: "Wake up in", trail: h("span", { class: "tr" }, "Sydney") }), place("Sleep in", seg)]));
    var mv = movesOn(iso);
    kids.push(group("Moving today", null, mv.length ? list(mv.map(function (it) {
      return cell({ lead: tile(KIND_IC[it.kind], it.ch), title: it.title, sub: it.kind === "flight" ? [it.legs[0].dep, flightNos(it)].filter(Boolean).join(", ") : [it.time, it.carrier].filter(Boolean).join(", "), onclick: function () { openItem(it.id); } });
    })) : h("p", { class: "gf" }, "No travel planned.")));
    var due = todos().filter(function (t) { return t.due === iso; });
    if (due.length) kids.push(group("Due today", null, list(due.map(function (t) { return todoCell(t, "sh-"); }))));
    var prev = toIso(addDays(pd(iso), -1)), next = toIso(addDays(pd(iso), 1));
    kids.push(h("div", { class: "daynav" },
      h("button", { class: "btn soft sm", type: "button", disabled: prev < T.start, onclick: function () { openDay(prev); } }, ic("left"), fds(prev)),
      h("button", { class: "btn soft sm", type: "button", disabled: next > T.end, onclick: function () { openDay(next); } }, fds(next), ic("right"))));
    return kids;
  }
  function spendSheet() {
    var ac = activeChapter(), P = phaseNow(), cur = P.phase === "during" && ac ? ac.cur : "AUD", out = h("span", { class: "val" }, "");
    function upd() {
      var a = num($("#sp-amt").value, 0), c = $("#sp-cur").value;
      out.textContent = a && c !== "AUD" ? "About " + money(a / rateOf(c)) : "";
    }
    var form = h("form", { style: "display:grid;gap:24px", onsubmit: function (e) {
      e.preventDefault();
      var a = num($("#sp-amt").value, -1), c = $("#sp-cur").value, what = $("#sp-what").value.trim();
      if (!what || a <= 0) { toast("Add what it was and the amount."); return; }
      var aud = Math.round(a / rateOf(c) * 100) / 100;
      addEntry({ kind: "spend", date: $("#sp-date").value || toIso(today()), what: what.slice(0, 120), amount: aud, orig: a, cur: c, cat: $("#sp-cat").value, at: Date.now() })
        .then(function (ok) { if (ok) { toast("Logged " + money(aud)); closeSheet(); } });
    } },
      list([
        h("div", { class: "frow" }, h("label", { for: "sp-amt" }, "Amount"), h("input", { type: "number", id: "sp-amt", min: "0", step: "any", inputmode: "decimal", required: true, placeholder: "0", oninput: upd })),
        h("div", { class: "frow" }, h("label", { for: "sp-cur" }, "Currency"), h("select", { id: "sp-cur", onchange: upd, style: "border:0;background:none;font-size:17px;text-align:right;color:var(--blue)" }, curOptions(cur))),
        h("div", { class: "frow" }, h("span", { class: "lb" }, "In A$"), out),
        h("div", { class: "frow" }, h("label", { for: "sp-what" }, "What"), h("input", { type: "text", id: "sp-what", placeholder: "Dinner in Hongdae", maxlength: "120", required: true })),
        h("div", { class: "frow" }, h("label", { for: "sp-cat" }, "Type"), h("select", { id: "sp-cat", style: "border:0;background:none;font-size:17px;text-align:right;color:var(--blue)" }, CATS.map(function (c) { return h("option", { value: c }, c); }))),
        h("div", { class: "frow" }, h("label", { for: "sp-date" }, "Date"), h("input", { type: "date", id: "sp-date", value: toIso(today()) }))]),
      h("button", { class: "btn", type: "submit", disabled: !S.db }, "Log it"),
      !S.db ? h("p", { class: "gf" }, "Saving works when the app is open in Claude.") : null);
    return [shead("coins", "trip", "Log spending", "Saved in A$ at the stored rate"), form];
  }
  function taskSheet() {
    var opts = [h("option", { value: "" }, "None")].concat(items().filter(function (it) { return it.kind !== "cost"; }).map(function (it) { return h("option", { value: it.id }, fds(it.date) + ", " + it.title); }));
    var form = h("form", { style: "display:grid;gap:24px", onsubmit: function (e) {
      e.preventDefault();
      var text = $("#tk-text").value.trim();
      if (!text) { toast("Type the task first."); return; }
      var d = { kind: "todo", text: text.slice(0, 200), due: $("#tk-due").value || "", note: $("#tk-note").value.trim().slice(0, 600), done: false, at: Date.now() };
      if ($("#tk-item").value) d.item = $("#tk-item").value;
      addEntry(d).then(function (ok) { if (ok) { toast("Task added"); closeSheet(); } });
    } },
      list([
        h("div", { class: "frow" }, h("label", { for: "tk-text" }, "Task"), h("input", { type: "text", id: "tk-text", maxlength: "200", placeholder: "Buy plug adapters", required: true })),
        h("div", { class: "frow" }, h("label", { for: "tk-due" }, "Do by"), h("input", { type: "date", id: "tk-due" })),
        h("div", { class: "frow" }, h("label", { for: "tk-item" }, "Booking"), h("select", { id: "tk-item", style: "border:0;background:none;font-size:17px;text-align:right;color:var(--blue);max-width:100%" }, opts)),
        h("div", { class: "frow" }, h("label", { for: "tk-note" }, "Note"), h("input", { type: "text", id: "tk-note", maxlength: "600", placeholder: "Optional" }))]),
      h("button", { class: "btn", type: "submit", disabled: !S.db }, "Add task"));
    return [shead("check2", "trip", "New task"), form];
  }
  function attachSheet() {
    var iso = toIso(today());
    var l = items().filter(function (it) { return it.kind !== "cost" && it.status !== "free" && (it.end || it.date) >= iso; })
      .sort(function (a, b) { return (a.files.length ? 1 : 0) - (b.files.length ? 1 : 0) || (a.date + depTime(a)).localeCompare(b.date + depTime(b)); });
    return [shead("clip", "trip", "Attach a ticket", "Pick the booking, then the file"),
      list(l.map(function (it) {
        return cell({ lead: tile(KIND_IC[it.kind], it.ch), title: it.title, sub: fd(it.date) + (it.files.length ? ", " + plural(it.files.length, "file", "files") : ", no file yet"),
          onclick: function () { S.sheet = { t: "item", id: it.id }; drawSheet(); pickFile(it.id); } });
      }))];
  }

  /* ---------- add menu ---------- */
  function closeMenu() { var m = $("#menu"); if (m) m.hidden = true; }
  var closeFab = closeMenu;
  function openMenu(btn) {
    var m = $("#menu"); m.replaceChildren(
      h("button", { type: "button", role: "menuitem", onclick: function () { closeMenu(); openNewTask(); } }, "New task", ic("check2")),
      h("button", { type: "button", role: "menuitem", onclick: function () { closeMenu(); openSpend(); } }, "Log spending", ic("coins")),
      h("button", { type: "button", role: "menuitem", onclick: function () { closeMenu(); openAttach(); } }, "Attach a ticket", ic("clip")),
      window.TRIPAPP && window.TRIPAPP.update ? h("button", { type: "button", role: "menuitem", onclick: function (e) { window.TRIPAPP.update(e.currentTarget); } }, "Update app", ic("refresh")) : null,
      window.TRIPAPP && window.TRIPAPP.lock ? h("button", { type: "button", role: "menuitem", onclick: function () { closeMenu(); window.TRIPAPP.lock(); } }, "Switch profile", ic("left")) : null,
      window.TRIPAPP && window.TRIPAPP.logout ? h("button", { type: "button", role: "menuitem", onclick: function () { closeMenu(); window.TRIPAPP.logout(); } }, "Log out", ic("out")) : null);
    m.hidden = false;
    var r = btn.getBoundingClientRect(), w = m.offsetWidth, hh = m.offsetHeight;
    var left = Math.min(window.innerWidth - w - 10, Math.max(10, r.right - w)), top = r.bottom + 6;
    if (top + hh > window.innerHeight - 10) top = r.top - hh - 6;
    m.style.left = left + "px"; m.style.top = top + "px";
    setTimeout(function () { var f = m.querySelector("button"); if (f) f.focus(); }, 20);
  }

  /* ---------- search palette ---------- */
  var PAL = { sel: 0, results: [] };
  var INFO_SECTIONS = [["emergency", "Emergency numbers", "phone"], ["insurance", "Travel insurance", "shield"], ["theft", "If something is stolen", "alert"], ["limits", "What the policy pays", "doc"], ["bags", "Bag limits", "bag"], ["passports", "Passports and entry", "passport"], ["zones", "Time zones", "clock"], ["tips", "Money and local tips", "globe"]];
  function palResults(q) {
    q = q.trim().toLowerCase();
    var out = [];
    function hit() { var hay = Array.prototype.join.call(arguments, " ").toLowerCase(); return !q || q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); }
    var actions = [["New task", "check2", openNewTask], ["Shared expense", "plus", function () { openSplit(); }], ["Log spending", "coins", openSpend], ["Attach a ticket", "clip", openAttach], ["Calendar", "cal", function () { S.tripMode = "cal"; remember(); if (S.view === "trip") paint(true); else location.hash = "trip"; }]];
    actions.push(["Ask the trip guide", "spark", guideOpen]);
    var m = /(\d{1,2})\s*(dec|jan|feb)/.exec(q) || /(dec|jan|feb)\w*\s*(\d{1,2})/.exec(q);
    if (m) {
      var digitsFirst = /\d/.test(m[1]), dnum = +(digitsFirst ? m[1] : m[2]), mon = digitsFirst ? m[2] : m[1];
      var iso = (mon === "dec" ? "2026-12-" : mon === "jan" ? "2027-01-" : "2027-02-") + ("0" + dnum).slice(-2);
      if (iso >= T.start && iso <= T.end) {
        var sg = whereOn(iso);
        out.push({ grp: "Day", title: fd(iso), sub: sg ? (sg.ch === "air" ? "On the plane" : "Sleeping in " + sg.label) : "Home", icon: "cal", ch: sg ? sg.ch : null, run: function () { openDay(iso); } });
        movesOn(iso).forEach(function (it) { out.push({ grp: "Day", title: it.title, sub: [it.carrier, flightNos(it), it.ref].filter(Boolean).join(", "), icon: KIND_IC[it.kind], ch: it.ch, run: function () { openItem(it.id); } }); });
        return out;
      }
    }
    if (!q) {
      var iso2 = toIso(today());
      return actions.map(function (a) { return { grp: "Actions", title: a[0], icon: a[1], run: a[2] }; }).concat(
        items().filter(function (it) { return (it.kind === "flight" || it.kind === "train") && it.date >= iso2; }).sort(function (a, b) { return (a.date + depTime(a)).localeCompare(b.date + depTime(b)); }).slice(0, 5)
          .map(function (it) { return { grp: "Coming up", title: it.title, sub: [fd(it.date), it.carrier, flightNos(it)].filter(Boolean).join(", "), icon: KIND_IC[it.kind], ch: it.ch, run: function () { openItem(it.id); } }; }));
    }
    items().forEach(function (it) {
      if (it.kind === "cost") return;
      if (hit(it.title, it.carrier, it.ref, it.place, flightNos(it), (it.legs || []).map(function (l) { return l.from + " " + l.to + " " + l.fromName + " " + l.toName; }).join(" "), (chapter(it.ch) || {}).name, KIND[it.kind]))
        out.push({ grp: "Bookings", title: it.title, sub: [fd(it.date), it.carrier !== "Not chosen yet" ? it.carrier : "", flightNos(it), it.ref].filter(Boolean).join(", "), icon: KIND_IC[it.kind], ch: it.ch, hint: needsAction(it) ? STATUS[it.status] : "", run: function () { openItem(it.id); } });
    });
    todos().forEach(function (t) { if (!t.done && hit(t.text, t.note)) out.push({ grp: "Tasks", title: t.text, sub: t.due ? "Due " + fd(t.due) : "No date", icon: "check2", run: function () { if (t.item) openItem(t.item); else location.hash = "tasks"; } }); });
    if (T.packing) packItems().forEach(function (x) { if (hit(x.text, x.note, "packing pack")) out.push({ grp: "Packing", title: x.text, sub: (x.done ? "Ticked. " : "") + (PK_TAG[x.tag] || ""), icon: "bag", run: function () { go("packing/" + x.grp); } }); });
    INFO_SECTIONS.forEach(function (s) { if (hit(s[1], "info")) out.push({ grp: "Info", title: s[1], icon: s[2], run: function () { go("info/" + s[0]); } }); });
    return actions.filter(function (a) { return hit(a[0]); }).map(function (a) { return { grp: "Actions", title: a[0], icon: a[1], run: a[2] }; }).concat(out).slice(0, 40);
  }
  function drawPal() {
    var box = $("#pal-list"); if (!box) return;
    box.replaceChildren();
    var last = "";
    if (!PAL.results.length) { box.appendChild(h("p", { class: "gf", style: "padding:14px" }, "Nothing found. Try a city, a flight number, a ref or a date like 3 Feb.")); return; }
    PAL.results.forEach(function (r, i) {
      if (r.grp !== last) { box.appendChild(h("p", { class: "pal-grp" }, r.grp)); last = r.grp; }
      box.appendChild(h("button", { class: "pal-item", type: "button", role: "option", "aria-selected": String(i === PAL.sel), id: "pal-" + i,
        onmouseenter: function () { PAL.sel = i; markPal(); }, onclick: function () { runPal(i); } },
        tile(r.icon || "right", r.ch || "trip"), h("span", null, h("b", null, r.title), r.sub ? h("span", { class: "s" }, r.sub) : null), h("span", { class: "hint" }, r.hint || "")));
    });
  }
  function markPal() { Array.prototype.forEach.call(document.querySelectorAll(".pal-item"), function (el, i) { el.setAttribute("aria-selected", String(i === PAL.sel)); if (i === PAL.sel) el.scrollIntoView({ block: "nearest" }); }); }
  function runPal(i) { var r = PAL.results[i]; if (!r) return; closePal(); r.run(); }
  function openPal() {
    closeMenu();
    var d = $("#pal");
    d.replaceChildren(
      h("div", { class: "pal-in" }, ic("search"), h("input", { id: "pal-q", type: "text", placeholder: "Search bookings, refs, tasks, dates", "aria-label": "Search", autocomplete: "off",
        oninput: function (e) { PAL.results = palResults(e.target.value); PAL.sel = 0; drawPal(); },
        onkeydown: function (e) {
          if (e.key === "ArrowDown") { e.preventDefault(); PAL.sel = Math.min(PAL.results.length - 1, PAL.sel + 1); markPal(); }
          else if (e.key === "ArrowUp") { e.preventDefault(); PAL.sel = Math.max(0, PAL.sel - 1); markPal(); }
          else if (e.key === "Enter") { e.preventDefault(); runPal(PAL.sel); }
        } }), h("button", { class: "link", type: "button", onclick: closePal }, "Cancel")),
      h("div", { class: "pal-list", id: "pal-list", role: "listbox" }));
    PAL.results = palResults(""); PAL.sel = 0; drawPal();
    if (!d.open) d.showModal();
    setTimeout(function () { $("#pal-q").focus(); }, 30);
  }
  function closePal() { var d = $("#pal"); if (d.open) d.close(); }

  /* ---------- interactive map ---------- */
  var PLACES = {
    SYD: [151.18, -33.94, "Sydney"], ICN: [126.44, 37.46, "Incheon"], SEL: [126.92, 37.556, "Seoul"], GMP: [126.79, 37.56, "Gimpo"],
    KIX: [135.23, 34.43, "Kansai"], OSA: [135.50, 34.67, "Osaka"], KYO: [135.77, 35.01, "Kyoto"], TYO: [139.71, 35.65, "Tokyo"], NRT: [140.39, 35.77, "Narita"],
    DOH: [51.61, 25.27, "Doha"], CPT: [18.42, -33.92, "Cape Town"], GRJ: [22.46, -33.96, "George"], HDS: [31.05, -24.37, "Hoedspruit"], SAF: [31.40, -24.38, "Ngala"],
    JNB: [28.24, -26.14, "Johannesburg"], ZRH: [8.54, 47.37, "Zurich"], STR: [9.18, 48.78, "Stuttgart"], LON: [-0.13, 51.51, "London"], MIL: [9.19, 45.46, "Milan"],
    AUH: [54.65, 24.43, "Abu Dhabi"], DPS: [115.20, -8.66, "Bali"], HAN: [105.85, 21.03, "Hanoi"], SGN: [106.70, 10.78, "Saigon"]
  };
  /* one entry per line drawn on the map: points in order, the booking it belongs to, and how we travel */
  var LEGS = [
    { id: "f-syd-icn", pts: ["SYD", "ICN"], mode: "flight", ch: "korea" },
    { id: "f-gmp-kix", pts: ["GMP", "KIX"], mode: "flight", ch: "japan" },
    { id: "t-kix-namba", pts: ["KIX", "OSA"], mode: "train", ch: "japan" },
    { id: "t-osa-kyo", pts: ["OSA", "KYO"], mode: "train", ch: "japan" },
    { id: "t-shinkansen", pts: ["KYO", "TYO"], mode: "train", ch: "japan" },
    { id: "t-skyliner", pts: ["TYO", "NRT"], mode: "train", ch: "japan" },
    { id: "f-nrt-cpt", pts: ["NRT", "DOH", "CPT"], mode: "flight", ch: "sa" },
    { id: "f-cpt-grj", pts: ["CPT", "GRJ"], mode: "flight", ch: "sa" },
    { id: "f-grj-hds", pts: ["GRJ", "HDS"], mode: "flight", ch: "sa" },
    { id: "f-hds-jnb", pts: ["HDS", "JNB"], mode: "flight", ch: "sa" },
    { id: "f-jnb-zrh", pts: ["JNB", "ZRH"], mode: "flight", ch: "europe" },
    { id: "t-europe", pts: ["ZRH", "STR"], mode: "train", ch: "europe" },
    { id: "t-europe", pts: ["STR", "LON"], mode: "flight", ch: "europe" },
    { id: "t-europe", pts: ["LON", "MIL"], mode: "flight", ch: "europe" },
    { id: "t-europe", pts: ["MIL", "ZRH"], mode: "train", ch: "europe" },
    { id: "f-zrh-dps", pts: ["ZRH", "AUH", "DPS"], mode: "flight", ch: "bali" },
    { id: "f-dps-han", pts: ["DPS", "HAN"], mode: "flight", ch: "vietnam" },
    { id: "f-han-sgn", pts: ["HAN", "SGN"], mode: "flight", ch: "vietnam" },
    { id: "f-sgn-syd", pts: ["SGN", "SYD"], mode: "flight", ch: "vietnam" }
  ];
  var EXTRA_STOPS = [["STR", "europe", "2 nights with Oma"], ["LON", "europe", "1 night"], ["MIL", "europe", "1 night"], ["DOH", "air", "Change planes"], ["AUH", "air", "Change planes"], ["JNB", "sa", "Change to SWISS"]];
  if (PR) {
    LEGS = LEGS.filter(function (l) { return T.items.some(function (it) { return it.id === l.id; }); });
    if (PR.extraStops) EXTRA_STOPS = PR.extraStops;
  }
  var VISITED = { "410": "korea", "392": "japan", "710": "sa", "756": "europe", "276": "europe", "826": "europe", "380": "europe", "360": "bali", "704": "vietnam", "036": "home" };
  if (PR) Object.keys(VISITED).forEach(function (k) { if (VISITED[k] !== "home" && !chapter(VISITED[k])) delete VISITED[k]; });
  var M = { world: null, loading: null, t: null, playing: false, raf: 0, sel: null, zoom: null, proj: null, tr: null, focus: "all" };

  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function mapLoad() {
    if (M.world) return Promise.resolve(M.world);
    if (!M.loading) M.loading = (window.d3 ? Promise.resolve() : loadScript("d3.min.js"))
      .then(function () { return window.topojson ? null : loadScript("topojson-client.min.js"); })
      .then(function () { return fetch("countries-50m.json"); })
      .then(function (r) { if (!r.ok) throw new Error("map data"); return r.json(); })
      .then(function (topo) {
        M.world = { countries: topojson.feature(topo, topo.objects.countries).features, borders: topojson.mesh(topo, topo.objects.countries, function (a, b) { return a !== b; }) };
        return M.world;
      });
    return M.loading;
  }
  function stopList() {
    var out = [{ code: "SYD", ch: "home", label: "Sydney", sub: PR ? "Leave " + fd(T.start) : "Home. Leave " + fd(T.start) + ", back " + fd(T.end), n: 0, home: true }];
    segments().forEach(function (s) { if (s.ch !== "air") out.push({ code: s.code === "EUR" ? "ZRH" : s.code, ch: s.ch, label: s.code === "EUR" ? "Zurich" : s.label, sub: span(s.from, s.to) + ", " + plural(s.n, "night", "nights"), n: s.n, item: s.item, seg: s }); });
    EXTRA_STOPS.forEach(function (e) { out.push({ code: e[0], ch: e[1], label: PLACES[e[0]][2], sub: e[2], n: 0, minor: true }); });
    return out;
  }
  /* where we are at time t (days from the start): stays hold still, travel follows the great circle */
  function keyframes() {
    var keys = [{ t: 0, c: "SYD" }], d = 0;
    segments().forEach(function (s) {
      if (s.ch !== "air") { keys.push({ t: d + 0.6, c: s.code === "EUR" ? "ZRH" : s.code }); keys.push({ t: d + s.n, c: s.code === "EUR" ? "ZRH" : s.code }); }
      d += s.n;
    });
    if (!PR) keys.push({ t: d, c: "SYD" });
    return keys;
  }
  function posAt(t) {
    var k = keyframes();
    for (var i = 1; i < k.length; i++) {
      if (t <= k[i].t) {
        var a = k[i - 1], b = k[i], f = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
        if (a.c === b.c) return PLACES[a.c].slice(0, 2);
        return d3.geoInterpolate(PLACES[a.c].slice(0, 2), PLACES[b.c].slice(0, 2))(Math.max(0, Math.min(1, f)));
      }
    }
    return PLACES[k[k.length - 1].c].slice(0, 2);
  }
  function mapToday() { var P = phaseNow(); return Math.max(0, Math.min(P.N, P.day + 0.6)); }

  function viewMap() {
    if (M.t === null) M.t = mapToday();
    var chs = [["all", "Whole trip"]].concat(T.chapters.map(function (c) { return [c.id, c.short]; }));
    var box = h("div", { class: "mapbox", id: "mapbox" },
      h("div", { class: "maploading", id: "maploading" }, "Loading the map"),
      h("div", { class: "mapctl" },
        h("button", { type: "button", "aria-label": "Zoom in", onclick: function () { mapZoomBy(1.6); } }, ic("plus")),
        h("button", { type: "button", "aria-label": "Zoom out", onclick: function () { mapZoomBy(1 / 1.6); } }, ic("minus")),
        h("button", { type: "button", "aria-label": "Show where we are", onclick: function () { mapFocusYou(); } }, ic("locate"))),
      h("div", { class: "maplegend", "aria-hidden": "true" }, h("span", { class: "lg-f" }, "Flight"), h("span", { class: "lg-t" }, "Train"), h("span", { class: "lg-b" }, "To book")));
    var scrub = h("div", { class: "scrub" },
      h("button", { class: "play", type: "button", id: "map-play", "aria-label": "Play the trip", onclick: togglePlay }, ic(M.playing ? "pause" : "playi")),
      h("div", { class: "scrub-m" },
        h("div", { class: "scrub-l" }, h("b", { id: "scrub-day" }), h("span", { id: "scrub-where" })),
        h("input", { type: "range", id: "map-range", min: "0", max: String(totalNights()), step: "0.01", value: String(M.t), "aria-label": "Day of the trip",
          oninput: function (e) { stopPlay(); M.t = +e.target.value; mapPlaceYou(); } })));
    var chips = h("div", { class: "chips", role: "group", "aria-label": "Zoom to" }, chs.map(function (c) {
      return h("button", { type: "button", "aria-pressed": String(M.focus === c[0]), "data-ch": c[0], onclick: function () { M.focus = c[0]; M.lastTr = null; Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-ch") === c[0])); }); mapFit(c[0], true); } }, c[1]);
    }));
    var card = h("div", { class: "mapcard", id: "mapcard" });
    setTimeout(mapMount, 0);
    return h("section", { class: "mapwrap", "data-anchor": "map" }, chips, h("div", { class: "mapstage" }, box, card), scrub);
  }
  function mapMount() {
    var box = $("#mapbox"); if (!box) return;
    mapLoad().then(function (w) { if ($("#mapbox") === box) mapDraw(box, w); }, function () {
      var l = $("#maploading"); if (l) l.textContent = "The map could not load. Check the connection and open Trip again.";
    });
  }
  function mapDraw(box, w) {
    var W = box.clientWidth, H = box.clientHeight;
    var proj = d3.geoNaturalEarth1().rotate([-75, 0]);
    var pts = { type: "MultiPoint", coordinates: Object.keys(PLACES).map(function (k) { return PLACES[k].slice(0, 2); }) };
    proj.fitExtent([[24, 24], [W - 24, H - 24]], pts);
    M.proj = proj;
    var path = d3.geoPath(proj);
    var svg = d3.select(box).insert("svg", ":first-child").attr("class", "mapsvg").attr("width", W).attr("height", H).attr("role", "img").attr("aria-label", "World map of the trip");
    var gz = svg.append("g");
    gz.append("path").attr("class", "m-sea").attr("d", path({ type: "Sphere" }));
    gz.append("path").attr("class", "m-grat").attr("d", path(d3.geoGraticule10()));
    gz.append("g").selectAll("path").data(w.countries).join("path")
      .attr("class", function (d) { return "m-land" + (VISITED[d.id] ? " v" : ""); })
      .attr("data-ch", function (d) { return VISITED[d.id] || null; })
      .attr("d", path);
    gz.append("path").attr("class", "m-border").attr("d", path(w.borders));
    var routes = gz.append("g");
    LEGS.forEach(function (lg, i) {
      var it = item(lg.id), line = { type: "LineString", coordinates: lg.pts.map(function (c) { return PLACES[c].slice(0, 2); }) };
      var cls = "m-route " + lg.mode + (it && needsAction(it) ? " tobook" : "");
      routes.append("path").attr("class", "m-hit").attr("d", path(line)).on("click", function (e) { e.stopPropagation(); mapSelect({ leg: i }); });
      routes.append("path").attr("class", cls).attr("data-ch", lg.ch).attr("data-leg", i).attr("d", path(line)).style("pointer-events", "none");
    });
    var over = svg.append("g").attr("class", "m-over");
    M.over = over;
    var stops = stopList();
    M.stops = stops;
    var mk = over.selectAll("g.m-stop").data(stops).join("g").attr("class", function (d) { return "m-stop" + (d.minor ? " minor" : "") + (d.home ? " home" : ""); })
      .attr("data-ch", function (d) { return d.ch; }).attr("tabindex", function (d) { return d.minor ? null : 0; }).attr("role", "button")
      .attr("aria-label", function (d) { return d.label + ", " + d.sub; })
      .on("click", function (e, d) { e.stopPropagation(); mapSelect({ stop: stops.indexOf(d) }); })
      .on("keydown", function (e, d) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mapSelect({ stop: stops.indexOf(d) }); } });
    mk.append("circle").attr("class", "dot").attr("r", function (d) { return d.minor ? 3.5 : d.home ? 7 : 5.5 + Math.sqrt(d.n) * 1.5; });
    mk.filter(function (d) { return d.n > 1; }).append("text").attr("class", "nn").attr("dy", "0.35em").text(function (d) { return d.n; });
    mk.append("text").attr("class", "lab").attr("dy", "0.35em").text(function (d) { return d.label; });
    var you = over.append("g").attr("class", "m-you");
    you.append("circle").attr("class", "halo").attr("r", 16);
    you.append("circle").attr("class", "core").attr("r", 7);
    M.you = you;
    M.zoom = d3.zoom().scaleExtent([1, 60]).translateExtent([[-W, -H], [2 * W, 2 * H]]).on("zoom", function (e) {
      M.tr = e.transform; M.lastTr = e.transform; M.lastW = W; gz.attr("transform", e.transform); mapPlace();
    });
    svg.call(M.zoom).on("dblclick.zoom", null).on("click", function () { mapSelect(null); });
    M.tr = d3.zoomIdentity; M.svg = svg; M.W = W; M.H = H;
    var l = $("#maploading"); if (l) l.remove();
    if (M.lastTr && M.lastW === W) svg.call(M.zoom.transform, M.lastTr); else mapFit(M.focus, false);
    mapPlaceYou();
    if (M.sel) mapSelect(M.sel); else mapCardDefault();
    var ro = new ResizeObserver(function () { if (Math.abs(box.clientWidth - M.W) > 40) { svg.remove(); mapDraw(box, w); ro.disconnect(); } });
    ro.observe(box);
  }
  function mapXY(c) { var p = M.proj(c); return M.tr.apply(p); }
  function mapPlace() {
    if (!M.over) return;
    var k = M.tr.k, boxes = [];
    var order = M.stops.map(function (d, i) { return i; }).sort(function (a, b) { var A = M.stops[a], B = M.stops[b]; return (B.home ? 99 : B.minor ? -1 : B.n) - (A.home ? 99 : A.minor ? -1 : A.n); });
    var show = {};
    order.forEach(function (i) {
      var d = M.stops[i], p = mapXY(PLACES[d.code].slice(0, 2));
      d._p = p;
      if (d.minor && k < 3.2) { show[i] = "hide"; return; }
      var w = d.label.length * 7.4 + 6, r = d.minor ? 4 : 9;
      var opts = [["r", p[0] + r + 4, p[1] - 9], ["l", p[0] - r - 4 - w, p[1] - 9], ["b", p[0] - w / 2, p[1] + r + 2], ["t", p[0] - w / 2, p[1] - r - 20]];
      for (var j = 0; j < opts.length; j++) {
        var b = [opts[j][1], opts[j][2], opts[j][1] + w, opts[j][2] + 18];
        if (b[0] < 4 || b[2] > M.W - 4 || b[1] < 4 || b[3] > M.H - 4) continue;
        if (!boxes.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; })) { boxes.push(b); show[i] = opts[j][0]; return; }
      }
      show[i] = "none";
    });
    M.over.selectAll("g.m-stop").each(function (d, i) {
      var g = d3.select(this), s = show[i];
      g.attr("transform", "translate(" + d._p[0] + "," + d._p[1] + ")").style("display", s === "hide" ? "none" : null);
      var r = d.minor ? 4 : 9, t = g.select("text.lab");
      t.style("display", s === "none" ? "none" : null)
        .attr("text-anchor", s === "l" ? "end" : s === "r" ? "start" : "middle")
        .attr("x", s === "r" ? r + 5 : s === "l" ? -r - 5 : 0)
        .attr("y", s === "b" ? r + 11 : s === "t" ? -r - 11 : 0);
    });
    mapPlaceYou(true);
  }
  function whereAt(t) {
    var day = Math.min(totalNights(), Math.floor(t)), iso = toIso(addDays(pd(T.start), day)), seg = whereOn(iso);
    var moving = LEGS.length && keyframes().some(function (k, i, a) { return i && a[i - 1].c !== k.c && t > a[i - 1].t && t < k.t; });
    if (t < 0.6) return { iso: T.start, day: 0, text: "Leaving Sydney for Seoul" };
    if (t > totalNights() - 0.05) return { iso: T.end, day: totalNights(), text: ENDS || "Home in Sydney" };
    return { iso: iso, day: day, text: moving ? "Travelling" : seg ? (seg.ch === "air" ? "On the plane" : seg.label + (item(seg.item) ? ", " + item(seg.item).title : "")) : day >= totalNights() ? (ENDS || "Home in Sydney") : "Sydney" };
  }
  function mapPlaceYou(onlyPos) {
    if (!M.you) return;
    var p = mapXY(posAt(M.t));
    M.you.attr("transform", "translate(" + p[0] + "," + p[1] + ")");
    if (onlyPos) return;
    var w = whereAt(M.t), r = $("#map-range");
    if (r && +r.value !== M.t) r.value = String(M.t);
    var d1 = $("#scrub-day"), d2 = $("#scrub-where");
    if (d1) d1.textContent = "Day " + (w.day + 1) + ", " + fd(w.iso);
    if (d2) d2.textContent = w.text;
  }
  function mapFit(id, animate) {
    if (!M.svg) return;
    var codes;
    if (id === "all") codes = Object.keys(PLACES);
    else codes = M.stops.filter(function (s) { return s.ch === id; }).map(function (s) { return s.code; }).concat(LEGS.filter(function (l) { return l.ch === id; }).reduce(function (a, l) { return a.concat(l.pts); }, []).filter(function (c) { return c !== "DOH" && c !== "AUH" && c !== "SYD" && c !== "ZRH" || id === "europe"; }));
    if (id === "korea") codes = ["SEL", "ICN", "GMP"];
    if (id === "vietnam") codes = ["HAN", "SGN"];
    if (id === "bali") codes = ["DPS"];
    var xy = codes.map(function (c) { return M.proj(PLACES[c].slice(0, 2)); });
    var x0 = d3.min(xy, function (p) { return p[0]; }), x1 = d3.max(xy, function (p) { return p[0]; }), y0 = d3.min(xy, function (p) { return p[1]; }), y1 = d3.max(xy, function (p) { return p[1]; });
    var pad = id === "all" ? 0 : 60, dx = Math.max(x1 - x0, id === "all" ? 1 : 40), dy = Math.max(y1 - y0, id === "all" ? 1 : 40);
    var k = id === "all" ? 1 : Math.min(40, 0.8 / Math.max((dx + pad) / M.W, (dy + pad) / M.H));
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var t = id === "all" ? d3.zoomIdentity : d3.zoomIdentity.translate(M.W / 2, M.H / 2).scale(k).translate(-cx, -cy);
    (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? M.svg.transition().duration(750) : M.svg).call(M.zoom.transform, t);
  }
  function mapZoomBy(f) { if (M.svg) M.svg.transition().duration(300).call(M.zoom.scaleBy, f); }
  function mapFocusYou() {
    if (!M.svg) return;
    M.t = mapToday(); mapPlaceYou();
    var p = M.proj(posAt(M.t)), k = Math.max(M.tr.k, 5);
    M.svg.transition().duration(700).call(M.zoom.transform, d3.zoomIdentity.translate(M.W / 2, M.H / 2).scale(k).translate(-p[0], -p[1]));
  }
  function stopPlay() { if (!M.playing) return; M.playing = false; cancelAnimationFrame(M.raf); var b = $("#map-play"); if (b) b.replaceChildren(ic("playi")); }
  function togglePlay() {
    if (M.playing) { stopPlay(); return; }
    var N = totalNights();
    if (M.t >= N - 0.05) M.t = 0;
    M.playing = true; var b = $("#map-play"); if (b) b.replaceChildren(ic("pause"));
    var last = performance.now(), speed = N / 26;
    (function step(now) {
      if (!M.playing) return;
      M.t = Math.min(N, M.t + (now - last) / 1000 * speed); last = now;
      if (!$("#map-range")) { M.playing = false; return; }
      mapPlaceYou();
      if (M.t >= N) { stopPlay(); return; }
      M.raf = requestAnimationFrame(step);
    })(last);
  }
  function mapCardDefault() {
    var c = $("#mapcard"); if (!c) return;
    var legs = LEGS.filter(function (l) { return l.mode === "flight"; }).length;
    c.replaceChildren(h("div", { class: "mc-h" }, h("span", null, h("b", null, "Our route"), h("span", { class: "st" }, totalNights() + " nights, " + T.chapters.length + " regions, " + legs + " flights"))),
      h("div", { class: "mc-stops" }, M.stops.filter(function (s) { return !s.minor && !s.home; }).map(function (s) {
        return h("button", { type: "button", "data-ch": s.ch, onclick: function () { mapSelect({ stop: M.stops.indexOf(s) }); } }, h("i"), h("span", null, s.label), h("small", null, plural(s.n, "night", "nights")));
      })),
      h("p", { class: "gf", style: "padding:0" }, "Tap a city or a route line. Drag the slider or press play to travel through the trip."));
  }
  function mapSelect(sel) {
    M.sel = sel;
    if (!M.over) return;
    M.over.selectAll("g.m-stop").classed("on", function (d, i) { return !!(sel && sel.stop === i); });
    d3.selectAll(".m-route").classed("on", function () { return !!(sel && sel.leg !== undefined && LEGS[sel.leg] && this.getAttribute("data-leg") === String(sel.leg)); })
      .classed("dim", function () { return !!(sel && sel.leg !== undefined && this.getAttribute("data-leg") !== String(sel.leg)); });
    var c = $("#mapcard"); if (!c) return;
    if (!sel) { mapCardDefault(); return; }
    if (sel.stop !== undefined) {
      var s = M.stops[sel.stop], it = s.item ? item(s.item) : null;
      var mv = s.seg ? items().filter(function (x) { return (x.kind === "flight" || x.kind === "train") && (x.date === s.seg.from || x.date === s.seg.to) && x.ch !== "trip"; }) : [];
      c.replaceChildren(); put(c, [
        h("div", { class: "mc-h", "data-ch": s.ch }, tile(s.home ? "pin" : s.minor ? "plane" : "bed", s.ch, true), h("span", null, h("b", null, s.label), h("span", { class: "st" }, s.sub)), h("button", { class: "nb", type: "button", "aria-label": "Close", onclick: function () { mapSelect(null); } }, ic("x"))),
        it ? list([cell({ title: it.title, sub: [it.room, it.status === "free" ? "Free stay" : it.ref ? "Ref " + it.ref : ""].filter(Boolean).join(", "), onclick: function () { openItem(it.id); } })]) : null,
        mv.length ? list(mv.map(function (x) { return cell({ lead: tile(KIND_IC[x.kind], x.ch), title: x.title, sub: fd(x.date) + (x.kind === "flight" && x.legs[0].dep ? ", " + x.legs[0].dep : ""), onclick: function () { openItem(x.id); } }); })) : null,
        s.seg ? h("button", { class: "btn soft sm", type: "button", onclick: function () { stopPlay(); M.t = gap(pd(T.start), pd(s.seg.from)) + 0.6; mapPlaceYou(); } }, ic("locate"), "Jump to " + fds(s.seg.from)) : null]);
      return;
    }
    var lg = LEGS[sel.leg], x = item(lg.id);
    if (!x) return;
    var title = lg.id === "t-europe" ? PLACES[lg.pts[0]][2] + " to " + PLACES[lg.pts[lg.pts.length - 1]][2] : x.title;
    c.replaceChildren(); put(c, [
      h("div", { class: "mc-h", "data-ch": lg.ch }, tile(lg.mode === "flight" ? "plane" : "train", lg.ch, true), h("span", null, h("b", null, title), h("span", { class: "st" }, [whenOf(x), x.carrier !== "Not chosen yet" ? x.carrier : ""].filter(Boolean).join(", "))), h("button", { class: "nb", type: "button", "aria-label": "Close", onclick: function () { mapSelect(null); } }, ic("x"))),
      x.kind === "flight" ? h("div", { class: "legcard" }, legRoute(x)) : null,
      list([needsAction(x) ? cell({ title: STATUS[x.status], sub: x.price, trail: h("span", { class: "tr warn" }, range(x.low, x.high)) }) : cell({ title: x.ref ? "Ref " + x.ref : "No ref yet", sub: [shortSeats(x.seats) ? "Seat " + shortSeats(x.seats) : "", x.kind === "flight" && x.bags ? shortBags(x.bags) + " checked" : ""].filter(Boolean).join(", ") }),
        cell({ cls: "blue", title: "Open booking", onclick: function () { openItem(x.id); } })])]);
  }

  /* ---------- trip guide (asks Claude with the trip data) ---------- */
  var G = { sample: null, open: false, busy: false, ctl: null, turns: [], off: "" };
  var pendingAnchor = null;
  var APP_MAP = [
    "today: home screen. Anchors: now (where we are, only during the trip), todo (the to do list), tickets (paid bookings missing ref, seat or ticket file), next (next departure), trip (countries and dates), cost",
    "tasks: all tasks by due date. Anchors: late, this-week, next-four-weeks, later, add",
    "trip: itinerary by country. Anchors: korea, japan, sa, europe, bali, vietnam, trip (whole trip admin), calendar (day by day calendar)",
    "wallet: every booking as a pass. Anchors (filters): all, flight, stay, move (trains and cars), other (admin), action (still to book), gaps (missing ref, seat or ticket)",
    "money: costs. Anchors: total, due (still to book), budget (daily spending budget per stop), log (spending log), converter (currency converter), country (cost by country), sam (what Sam owes), paid",
    "plan: day by day plan for Seoul and Japan, 11 to 23 Dec (Sam's plan). Anchors: day, timeline, notes",
    "packing: Philipp's packing list (only in his profile). Anchors: plan, now, docs, wear, clothes, cold, warm, wash, meds, tech, fly, pack, shop, safe (keeping the suitcase safe)",
    "info: Anchors: emergency, insurance, theft (if something is stolen), limits (what the policy pays), bags, passports, zones (time zones), tips (money and local tips), about"
  ];
  try { var saved = JSON.parse(localStorage.getItem("eoy-guide") || "[]"); if (Array.isArray(saved)) G.turns = saved.slice(-12); } catch (e) { /* storage blocked */ }
  function keepTurns() { try { localStorage.setItem("eoy-guide", JSON.stringify(G.turns.slice(-12))); } catch (e) { /* ignore */ } }

  function tripContext() {
    var P = phaseNow(), seg = P.phase === "during" ? whereOn(P.iso) : null, t = totals();
    function slim(it) {
      var o = { id: it.id, kind: it.kind, title: it.title, country: (chapter(it.ch) || { name: "Whole trip" }).name, date: it.date, status: STATUS[it.status], who: it.who === "both" ? "Philipp and Sam" : "Philipp only" };
      ["end", "carrier", "place", "room", "from", "to", "time", "dur", "fare", "bags", "seats", "ref", "price", "note"].forEach(function (k) { if (it[k]) o[k] = it[k]; });
      if (it.legs) o.legs = it.legs.map(function (l) { return [l.no, l.fromName + " (" + l.from + ") " + (l.dep || "time open"), "to " + l.toName + " (" + l.to + ") " + (l.arr || "time open") + (l.plus ? " next day" : ""), l.date ? "on " + l.date : "", l.dur].filter(Boolean).join(", "); });
      if (it.low !== undefined) o.myShareAUD = it.high > it.low ? it.low + " to " + it.high : it.low;
      if (it.sam) o.samShareAUD = it.sam;
      if (it.files.length) o.files = it.files.map(function (f) { return f.name; });
      var g = gaps(it); if (g.length) o.missing = g;
      return o;
    }
    return JSON.stringify({
      today: { date: P.iso, weekday: WD[P.now.getDay()], phase: P.phase,
        dayOfTrip: P.phase === "during" ? P.day + 1 : null, sleepingTonight: seg ? (seg.ch === "air" ? "on a plane" : seg.label) : null },
      trip: { start: T.start, end: T.end, endNote: T.endNote, totalNights: P.N },
      nights: segments().map(function (s) { return { place: s.ch === "air" ? "Overnight flight" : s.label, from: s.from, to: s.to, nights: s.n, stayItem: s.item }; }),
      bookings: items().map(slim),
      tasks: todos().map(function (x) { return { id: x.id, text: x.text, due: x.due, done: x.done, who: x.who, note: x.note || undefined, booking: x.item }; }),
      packing: T.packing ? { plan: T.packing.plan, cabinLimits: T.packing.cabin, items: packItems().map(function (x) { return [x.grp, x.text, x.note, PK_TAG[x.tag], x.done ? "ticked" : "not yet"].join(" | "); }) } : undefined,
      money: { paidAUD: Math.round(t.paid), stillToPayAUD: Math.round(t.lo) + (t.hi > t.lo ? " to " + Math.round(t.hi) : ""), wholeTripAUD: Math.round(t.paid + t.lo) + (t.hi > t.lo ? " to " + Math.round(t.paid + t.hi) : ""),
        spentOnTripAUD: Math.round(t.spentAll), samOwesAUD: samOwes(), ratesPerAUD: T.rates, recentSpending: spends().slice(0, 15).map(function (s) { return [s.date, s.what, s.cat, "A$" + s.amount].join(", "); }) },
      sam: { balanceAUD: spBalance(), meaning: owedLine(spBalance()), shared: spAll().slice(0, 40).map(function (e) { return { what: e.what, date: e.date, kind: e.kind, paidBy: nameOf(e.paidBy), totalAUD: e.aud, myShareAUD: num((e.shares || {})[MEID], 0) }; }), settledBeforeTrip: (T.ledger || []).filter(function (l) { return l.settled; }).map(function (l) { return l.text; }) },
      info: T.info
    });
  }
  function guidePrompt() {
    var P = phaseNow();
    return [
      PR && PR.guide ? PR.guide : "You are the trip guide inside our travel app \"World Tour\". The app belongs to Philipp (he goes by Bob). His friend Sam travels with him from Sydney until the Ngala safari, then stays in South Africa. Europe, Bali and Vietnam are Philipp alone. Answer Philipp's questions about the trip.",
      "Today is " + fd(P.iso) + " " + P.now.getFullYear() + ". The current time is given at the end.",
      "",
      "How to answer:",
      "1. Be quick. Lead with the answer in one to three short sentences. Use up to five short bullets only for lists. No headings, no tables.",
      "2. Use only the TRIP DATA for facts about our trip. Never invent times, prices, refs or bookings. If the data does not have it, say so in one sentence and say Claude can add it.",
      "3. For general travel questions the data cannot answer (weather, food, customs), give one or two lines of general advice and say it is general.",
      "4. Simple everyday English. Say \"we\" and \"our\" for shared plans. Money in A$, add the local currency when it helps. Dates like Sun 3 Jan, times in 24 hour local time.",
      "5. Never use dashes (em dashes, en dashes or hyphens) as punctuation. Bold at most one key fact with **double asterisks**.",
      "6. Say in a few words where this lives in the app, for example: It is in Wallet.",
      "7. Finish with one to three jump links, together on the last line, in exactly this form: [[target|Label]]",
      "   Targets: item:<booking id> opens that booking. day:<YYYY-MM-DD> opens that day. <screen>/<anchor> opens a screen section from the APP MAP, for example money/sam or info/theft or wallet/gaps. Use only ids, dates and anchors that exist. Labels are one to four words.",
      "",
      "APP MAP:",
      APP_MAP.join("\n"),
      "",
      "TRIP DATA (JSON):",
      tripContext()
    ].join("\n");
  }
  function suggestions() {
    var P = phaseNow();
    if (P.phase === "during") return ["What's on today?", "Where do I sleep tomorrow?", "When is my next flight?", "My phone was stolen. What now?", "How much have I spent?", "What's still to book?"];
    return ["What should I book next?", "Which tickets are still missing?", "Which flights have a 20 kg limit?", "Where am I on 5 Feb?", "Which passport for Vietnam?", "How much is the whole trip?"];
  }
  function parseTarget(t) {
    var m = /^(item|day):(.+)$/.exec(t);
    if (m) return { type: m[1], id: m[2] };
    var p = t.split("/"); return { type: "view", view: p[0], anchor: p[1] || "" };
  }
  function targetValid(t) {
    var g = parseTarget(t);
    if (g.type === "item") return !!item(g.id);
    if (g.type === "day") return /^\d{4}-\d{2}-\d{2}$/.test(g.id) && g.id >= T.start && g.id <= T.end;
    return VIEWS.indexOf(g.view) >= 0;
  }
  function isNarrow() { return window.matchMedia("(max-width: 759px)").matches; }
  function go(target) {
    var g = parseTarget(target);
    if (isNarrow() && G.open) guideClose();
    if (g.type === "item") { openItem(g.id); return; }
    if (g.type === "day") { openDay(g.id); return; }
    if (g.view === "trip") { S.tripMode = g.anchor === "calendar" ? "cal" : g.anchor === "map" ? "map" : "list"; remember(); }
    if (g.view === "wallet") { S.query = ""; S.filter = WFILTERS.some(function (f) { return f[0] === g.anchor; }) ? g.anchor : "all"; }
    if (S.sheet) closeSheet();
    if (S.view !== g.view) { pendingAnchor = g.anchor || null; location.hash = g.view; }
    else { route(); if (g.anchor) setTimeout(function () { flashAnchor(g.anchor); }, 30); }
  }
  function flashAnchor(a) {
    if (S.view === "wallet" || !a) { var w = $("#passes"); if (w && S.view === "wallet") w.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    var el = $('[data-anchor="' + a + '"]');
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    var fold = el.querySelector("details.fold"); if (fold) fold.open = true;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    setTimeout(function () { el.classList.remove("flash"); }, 2200);
  }
  function splitAnswer(text, streaming) {
    var links = [], seen = {};
    var body = text.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, function (m, t, l) {
      t = t.trim(); if (targetValid(t) && !seen[t]) { seen[t] = 1; links.push({ t: t, l: l.trim() }); } return "";
    });
    if (streaming) body = body.replace(/\[\[[^\]]*$/, "");
    return { body: body.replace(/[ \t]+$/gm, "").trim(), links: links };
  }
  function inline(el, s) {
    s.split(/(\*\*[^*]+\*\*)/).forEach(function (part) {
      if (/^\*\*[^*]+\*\*$/.test(part)) el.appendChild(h("strong", null, part.slice(2, -2)));
      else if (part) el.appendChild(document.createTextNode(part));
    });
    return el;
  }
  function renderAnswer(box, text, streaming) {
    var a = splitAnswer(text, streaming), out = [], list = null;
    a.body.split("\n").forEach(function (line) {
      var t = line.trim();
      if (/^[-*•] /.test(t)) { if (!list) { list = h("ul", { class: "g-ul" }); out.push(list); } list.appendChild(inline(h("li"), t.slice(2))); return; }
      list = null;
      if (t) out.push(inline(h("p"), t));
    });
    if (a.links.length && !streaming) out.push(h("div", { class: "jumps" }, a.links.map(function (k) {
      var g = parseTarget(k.t), icon = g.type === "item" ? KIND_IC[(item(g.id) || {}).kind] || "ticket" : g.type === "day" ? "cal" : "right";
      return h("button", { class: "jump", type: "button", onclick: function () { go(k.t); } }, ic(icon), k.l);
    })));
    box.replaceChildren(); put(box, out);
  }
  function guideErr(code) {
    if (code === "not_granted") return "The guide needs permission to use Claude. Close and reopen the app, then allow it when asked.";
    if (code === "sampling_disabled" || code === "not_declared" || code === "capability_disabled" || code === "capability_removed") return "The guide is not available in this view.";
    if (code === "rate_limited") return "Too many questions at once, or your Claude usage limit is reached. Try again in a little while.";
    if (code === "session_expired") return "Please sign in to Claude again.";
    if (code === "no_key") return "The guide needs your Claude API key. Add it in Info, About this app, AI guide.";
    if (code === "bad_key") return "That API key did not work. Check it in Info, About this app, AI guide.";
    if (code === "offline") return "No internet right now. The guide needs a connection.";
    if (code === "no_credit") return "Your Claude API account is out of credit. Top it up at platform.claude.com.";
    if (code === "refused") return "I can't help with that one. Try asking it another way.";
    if (code === "prompt_too_large") return "That chat got too long. Start a new chat with the refresh button.";
    return "I couldn't answer just now. Try again.";
  }
  function drawLog() {
    var log = $("#g-log"); if (!log) return;
    log.replaceChildren();
    var dk = $("#g-dock"); if (dk) dk.classList.toggle("empty", !G.turns.length);
    if (!G.turns.length) {
      var P = phaseNow(), nm = P.phase === "during" ? "Where to next?" : "Hi " + (PR ? PR.hi : "Phil") + ".";
      var SICON = ["ticket", "doc", "bag", "cal", "passport", "coins"];
      log.appendChild(h("div", { class: "g-empty" },
        h("span", { class: "g-orb", "aria-hidden": "true" }, ic("spark")),
        h("p", { class: "g-hello" }, nm),
        h("p", { class: "g-sub" }, "Ask me anything about the trip. I know every booking, ticket, task and cost, and I'll take you to the right screen."),
        h("div", { class: "g-sugg" }, suggestions().map(function (q, i) { return h("button", { type: "button", onclick: function () { ask(q); } }, ic(SICON[i % SICON.length]), h("span", null, q)); }))));
      return;
    }
    G.turns.forEach(function (t, i) {
      if (t.role === "user") log.appendChild(h("div", { class: "msg me" + (t.voice ? " voice" : "") }, t.voice ? ic("mic") : null, t.content));
      else if (t.hand) log.appendChild(handCard(t));
      else {
        var b = h("div", { class: "msg ai" + (t.error ? " err" : "") }), body = h("div", { class: "ai-body" });
        renderAnswer(body, t.content, false); b.appendChild(body);
        if (!t.error) b.appendChild(h("div", { class: "ai-acts" },
          h("button", { type: "button", class: "ai-act", "aria-label": "Copy", onclick: function (e) { copy(splitAnswer(t.content).body.replace(/\*\*/g, "")); var x = e.currentTarget; x.classList.add("ok"); setTimeout(function () { x.classList.remove("ok"); }, 1200); } }, ic("copy")),
          window.speechSynthesis ? h("button", { type: "button", class: "ai-act" + (G.speaking === i ? " on" : ""), "aria-label": "Read aloud", onclick: function () { G.speaking === i ? speakStop() : speak(t.content, i); } }, ic(G.speaking === i ? "stop" : "speaker")) : null));
        log.appendChild(b);
      }
    });
    log.scrollTop = log.scrollHeight;
  }
  function setBusy(on) {
    G.busy = on;
    var btn = $("#g-send"); if (btn) { btn.replaceChildren(ic(on ? "stop" : "send")); btn.setAttribute("aria-label", on ? "Stop" : "Send"); btn.classList.toggle("stop", on); }
    var dock = $("#g-dock"); if (dock) dock.classList.toggle("busy", on);
  }

  /* ---------- voice: speak a question (dictation) and hear answers (speech) ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function plainForSpeech(text) {
    return splitAnswer(text).body.replace(/\*\*/g, "").replace(/^[-*•] /gm, "").replace(/A\$/g, "A$ ").replace(/\bJPY\b/g, "yen").replace(/(\d{1,2}):(\d{2})/g, "$1 $2").replace(/\n+/g, ". ");
  }
  function speak(text, idx) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(plainForSpeech(text)), vs = speechSynthesis.getVoices();
    var v = vs.filter(function (x) { return /en-AU/i.test(x.lang); })[0] || vs.filter(function (x) { return /^en/i.test(x.lang) && /premium|enhanced|siri/i.test(x.name); })[0] || vs.filter(function (x) { return /^en/i.test(x.lang); })[0];
    if (v) u.voice = v; u.lang = (v && v.lang) || "en-AU"; u.rate = 1.04;
    u.onend = u.onerror = function () { if (G.speaking === idx) { G.speaking = null; drawLog(); } };
    G.speaking = idx; speechSynthesis.speak(u); drawLog();
  }
  function speakStop() { if (window.speechSynthesis) speechSynthesis.cancel(); G.speaking = null; drawLog(); }
  function micSet(on, finishing, sending) {
    G.listening = on;
    var dock = $("#g-dock"), mic = $("#g-mic"), wave = $("#g-wave"), lab = $("#g-lab"), input = $("#g-in");
    if (dock) { dock.classList.toggle("listening", on); dock.classList.toggle("finishing", !!finishing); }
    if (mic) { mic.classList.toggle("on", on); mic.replaceChildren(ic(on ? "stop" : "mic")); mic.setAttribute("aria-label", on ? "Stop listening" : "Ask by voice"); }
    if (wave) wave.hidden = !on;
    if (lab) { lab.hidden = !on; lab.textContent = finishing ? (sending ? "Finishing, then sending…" : "Finishing…") : "Listening…"; }
    if (input) { input.readOnly = on; input.placeholder = on ? "Start talking…" : "Ask about the trip…"; grow(input); if (input.value) input.scrollTop = input.scrollHeight; }
  }
  /* Dictation. iPhone's speech recognition is unreliable: stop() often never fires onend (above all in the
     home-screen app), results repeat, and nothing stops it on silence. So the app keeps its own state:
     stopping ends listening at once and sends what is in the box, without waiting for the recogniser,
     and a silence timer stops it by itself. Text updates are batched to one per frame so taps stay free. */
  var MIC_SILENCE = 2600, MIC_NOTHING = 9000, MIC_MAX = 90000, MIC_TAIL = 900, MIC_TAIL_MAX = 3000;
  function micTimers(clear) {
    clearTimeout(G.recQuiet); clearTimeout(G.recCap); G.recQuiet = G.recCap = null;
    if (clear || G.recFinishing) return;
    G.recQuiet = setTimeout(function () { if (G.recHeard && G.recText.trim()) micStop(true); else micFinish(false); }, G.recHeard ? MIC_SILENCE : MIC_NOTHING);
    G.recCap = setTimeout(function () { micStop(true); }, Math.max(1000, MIC_MAX - (Date.now() - G.recT0)));
  }
  function micJoin(results) {
    // iPhone often repeats earlier words in later results: take a result that starts with what we have as a replacement.
    var acc = "";
    for (var i = 0; i < results.length; i++) {
      var t = String(results[i][0] && results[i][0].transcript || "").trim();
      if (!t) continue;
      var a = acc.toLowerCase(), b = t.toLowerCase();
      if (!acc || b.indexOf(a) === 0) acc = t.length >= acc.length ? t : acc;
      else if (a.slice(-b.length) === b) continue;
      else acc += " " + t;
    }
    return acc;
  }
  function micShow(input) {
    var v = G.recBase + G.recText;
    if (input.value !== v) { input.value = v; grow(input); input.scrollTop = input.scrollHeight; }
  }
  function micStart() {
    var input = $("#g-in");
    if (!SR) { toast("Voice isn't available here. Use the mic on your keyboard instead."); if (input) input.focus(); return; }
    if (G.busy || G.listening) return;
    speakStop();
    if (input) input.blur();
    var rec;
    try { rec = new SR(); } catch (err) { toast("Voice could not start. Try again."); return; }
    G.rec = rec; G.recBase = input.value ? input.value.trim() + " " : ""; G.recText = ""; G.recHeard = false; G.recT0 = Date.now(); G.recRaf = 0; G.recFinishing = false;
    rec.lang = "en-AU"; rec.interimResults = true; rec.continuous = true;
    rec.onresult = function (e) {
      if (G.rec !== rec) return;
      var t = micJoin(e.results);
      if (t && t !== G.recText) {
        G.recText = t; G.recHeard = true;
        if (G.recFinishing) micTail(); else micTimers();
      }
      if (!G.recRaf) G.recRaf = requestAnimationFrame(function () { G.recRaf = 0; if (G.rec === rec) micShow(input); });
    };
    rec.onerror = function (e) {
      if (G.rec !== rec) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { toast("Allow the microphone for this app in Settings to ask by voice."); micFinish(false); }
      else if (e.error === "no-speech" || e.error === "aborted") micFinish(G.recFinishing ? G.recSendAfter : !!G.recText.trim());
      else { toast("Voice stopped. Try again."); micFinish(false); }
    };
    rec.onend = function () { if (G.rec === rec) micFinish(G.recFinishing ? G.recSendAfter : true); };
    try { rec.start(); } catch (err) { G.rec = null; toast("Voice could not start. Try again."); return; }
    micSet(true); micTimers();
    if (navigator.vibrate) navigator.vibrate(8);
  }
  // While finishing, wait until the words stop changing (or the recogniser ends), with a hard limit.
  function micTail() {
    clearTimeout(G.recTail);
    var left = MIC_TAIL_MAX - (Date.now() - G.recStopT);
    G.recTail = setTimeout(function () { micFinish(G.recSendAfter); }, Math.max(0, Math.min(MIC_TAIL, left)));
  }
  // send: stop listening, but let the last words come through first. A second tap sends at once.
  function micStop(send) {
    send = send !== false;
    if (!G.rec && !G.listening) return;
    if (!G.rec) { micFinish(send); return; }
    if (G.recFinishing) { if (send) { G.recSendAfter = true; micFinish(true); } return; }
    G.recFinishing = true; G.recSendAfter = send; G.recStopT = Date.now(); micTimers(true);
    micSet(true, true, send);
    try { G.rec.stop(); } catch (e) { micFinish(send); return; }
    micTail();
  }
  function micFinish(send) {
    var rec = G.rec, input = $("#g-in");
    if (!rec && !G.listening) return;
    G.rec = null; G.recFinishing = false; micTimers(true); clearTimeout(G.recTail);
    if (G.recRaf) { cancelAnimationFrame(G.recRaf); G.recRaf = 0; }
    if (rec) {
      rec.onresult = rec.onerror = rec.onend = null;
      setTimeout(function () { try { rec.abort(); } catch (e) { /* ignore */ } }, 300);
    }
    if (input && G.recText) micShow(input);
    micSet(false);
    var q = input ? input.value.trim() : "";
    if (send !== false && q) { G.voiceAsk = !!G.recText; ask(q); }
    G.recText = "";
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden && G.listening) micFinish(false); });

  function guideOpen() {
    closeFab(); closePal();
    G.open = true; $("#guide").hidden = false; document.body.classList.add("g-on"); guideKey();
    var c = $("#g-ctx"); if (c) c.textContent = items().length + " bookings, " + todos().length + " tasks, all costs";
    drawLog(); var i = $("#g-in"); if (i && !isNarrow()) setTimeout(function () { i.focus(); }, 60);
  }
  function guideKey() {
    if (window.claude && typeof window.claude.use === "function") window.claude.use("haskey").then(function (k) { G.hasKey = !!k; }).catch(function () { G.hasKey = false; });
  }
  function guideClose() { micStop(false); speakStop(); G.open = false; $("#guide").hidden = true; document.body.classList.remove("g-on"); }
  function guideInit() {
    G.autoRead = localStorage.getItem("eoy-read") !== "0";
    var input = h("textarea", { id: "g-in", rows: "1", placeholder: "Ask about the trip…", "aria-label": "Ask the trip guide", maxlength: "1000",
      oninput: function (e) { grow(e.target); },
      onkeydown: function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(e.target.value); } } });
    var readBtn = h("button", { class: "g-hb" + (G.autoRead ? " on" : ""), type: "button", "aria-label": "Read voice answers aloud", title: "Read answers aloud after a voice question",
      onclick: function (e) { G.autoRead = !G.autoRead; try { localStorage.setItem("eoy-read", G.autoRead ? "1" : "0"); } catch (x) { /* ignore */ } e.currentTarget.classList.toggle("on", G.autoRead); e.currentTarget.replaceChildren(ic(G.autoRead ? "speaker" : "mute")); if (!G.autoRead) speakStop(); toast(G.autoRead ? "Answers to voice questions are read aloud." : "Answers stay silent."); } }, ic(G.autoRead ? "speaker" : "mute"));
    var chips = h("div", { class: "g-chips" }, suggestions().map(function (q) { return h("button", { type: "button", onclick: function () { ask(q); } }, q); }));
    var panel = h("section", { id: "guide", class: "guide", role: "dialog", "aria-label": "Trip guide", hidden: true },
      h("header", { class: "g-h" },
        h("span", { class: "g-av", "aria-hidden": "true" }, ic("spark")),
        h("span", { class: "g-tt" }, h("b", null, "Trip guide"), h("span", { class: "g-ctx" }, h("i"), h("span", { id: "g-ctx" }, "Knows the whole trip"))),
        readBtn,
        h("button", { class: "g-hb", type: "button", "aria-label": "New chat", title: "New chat", onclick: function () { if (G.busy && G.ctl) G.ctl.abort(); speakStop(); G.turns = []; keepTurns(); drawLog(); } }, ic("refresh")),
        h("button", { class: "g-hb", type: "button", "aria-label": "Close", onclick: guideClose }, ic("x"))),
      h("div", { id: "g-log", class: "g-log", "aria-live": "polite" }),
      h("div", { id: "g-dock", class: "g-dock" }, chips,
        h("form", { class: "g-f", onsubmit: function (e) { e.preventDefault(); if (G.busy) { if (G.ctl) G.ctl.abort(); } else if (G.listening) micStop(true); else ask(input.value); } },
          h("button", { id: "g-mic", class: "g-mic", type: "button", "aria-label": "Ask by voice", onclick: function () { G.listening ? micStop(false) : micStart(); } }, ic("mic")),
          h("span", { id: "g-wave", class: "g-wave", hidden: true, "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"), h("i")),
          h("span", { id: "g-lab", class: "g-lab", hidden: true, "aria-live": "polite" }),
          input, h("button", { id: "g-send", class: "g-send", type: "submit", "aria-label": "Send" }, ic("send"))),
        h("p", { class: "g-foot" }, "Tap the mic and speak, then tap send. It also sends by itself after a pause.")));
    document.body.appendChild(panel);
    Array.prototype.forEach.call(document.querySelectorAll(".ask-btn"), function (b) { b.hidden = false; });
    if (!window.claude || typeof window.claude.use !== "function") return;
    window.claude.use("sample").then(function (s) { if (s) G.sample = s; }).catch(function () {});
    guideKey();
  }
  /* ---------- no API key: hand the question to the Claude app with the trip details it needs ---------- */
  var HAND_URL_MAX = 3200; // characters of text in the link (it grows about 1.5x when encoded); the full version goes to the clipboard
  function handLines() {
    var P = phaseNow(), out = {};
    out.nights = segments().map(function (s) { return (s.ch === "air" ? "Overnight flight" : s.label) + ": " + fd(s.from) + " to " + fd(s.to) + " (" + s.n + " night" + (s.n === 1 ? "" : "s") + ")"; });
    out.bookings = items().map(function (it) {
      var c = (chapter(it.ch) || { name: "" }).name, bits = [it.date ? fd(it.date) + (it.end && it.end !== it.date ? " to " + fd(it.end) : "") : "date open", it.title];
      if (c) bits.push(c);
      ["carrier", "place", "from", "to", "time", "dur", "bags", "seats", "ref"].forEach(function (k) { if (it[k]) bits.push(k + " " + it[k]); });
      if (it.legs) bits.push(it.legs.map(function (l) { return [l.no, l.from + " " + (l.dep || "") + " to " + l.to + " " + (l.arr || "") + (l.plus ? " +1" : ""), l.date ? fd(l.date) : ""].filter(Boolean).join(" "); }).join("; "));
      bits.push(STATUS[it.status] || it.status);
      if (it.who !== "both") bits.push("Philipp only");
      var g = gaps(it); if (g.length) bits.push("missing " + g.join(", "));
      if (it.note) bits.push("note: " + String(it.note).replace(/\s+/g, " ").slice(0, 160));
      return { date: it.date || "9999", text: bits.join(" | "), soon: it.date && it.date >= P.iso };
    });
    out.tasks = todos().filter(function (x) { return !x.done; }).map(function (x) { return (x.due ? "due " + fd(x.due) + ": " : "") + x.text; });
    return out;
  }
  function handText(q, max) {
    var P = phaseNow(), L = handLines(), seg = P.phase === "during" ? whereOn(P.iso) : null;
    var head = [
      q,
      "",
      "(Context from my travel app. I'm Philipp, I go by Bob. My friend Sam travels with me from Sydney until the Ngala safari, then stays in South Africa. Europe, Bali and Vietnam are me alone. Today is " + fd(P.iso) + " " + P.now.getFullYear() + (seg ? ", I'm in " + (seg.ch === "air" ? "the air" : seg.label) : "") + ". Trip: " + fd(T.start) + " to " + fd(T.end) + ". Answer briefly from these details and say if something isn't in them. Money in A$.)",
      "",
      "WHERE I SLEEP", L.nights.join("\n")
    ].join("\n");
    // Bookings that match words in the question come first, then upcoming ones, then the rest.
    var words = q.toLowerCase().match(/[a-z0-9]{3,}/g) || [], stop = { the: 1, and: 1, for: 1, what: 1, when: 1, where: 1, which: 1, how: 1, are: 1, can: 1, get: 1, from: 1, with: 1, this: 1, that: 1, have: 1, does: 1, our: 1, any: 1, there: 1, about: 1, just: 1, need: 1, yeah: 1, one: 1, best: 1 };
    words = words.filter(function (w) { return !stop[w]; });
    var bk = L.bookings.map(function (b, i) { var t = b.text.toLowerCase(), s = 0; words.forEach(function (w) { if (t.indexOf(w) >= 0) s += 3; }); return { b: b, i: i, s: s + (b.soon ? 1 : 0) }; });
    bk.sort(function (a, b) { return b.s - a.s || (a.b.date < b.b.date ? -1 : a.b.date > b.b.date ? 1 : a.i - b.i); });
    var body = head + "\n\nBOOKINGS", left = (max || Infinity) - body.length - 300, used = [];
    bk.forEach(function (x) { if (x.b.text.length + 1 <= left) { used.push(x); left -= x.b.text.length + 1; } });
    used.sort(function (a, b) { return a.b.date < b.b.date ? -1 : a.b.date > b.b.date ? 1 : a.i - b.i; });
    body += "\n" + used.map(function (x) { return x.b.text; }).join("\n");
    var tasks = [];
    L.tasks.forEach(function (t) { if (t.length + 1 <= left) { tasks.push(t); left -= t.length + 1; } });
    if (tasks.length) body += "\n\nOPEN TASKS\n" + tasks.join("\n");
    if (used.length < bk.length) body += "\n\n(" + (bk.length - used.length) + " more bookings left out to keep this short.)";
    return body;
  }
  function handoff(q) {
    var full = handText(q), short = full.length <= HAND_URL_MAX ? full : handText(q, HAND_URL_MAX);
    return { url: "https://claude.ai/new?q=" + encodeURIComponent(short), full: full, cut: short !== full };
  }
  function handCopy(text) {
    try { return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }
  function handCard(t) {
    var hd = handoff(t.q);
    return h("div", { class: "msg ai hand" },
      h("div", { class: "ai-body" },
        h("p", null, "Ask Claude this in the Claude app. I've added your trip details to the question."),
        h("div", { class: "hand-btns" },
          h("a", { class: "hand-go", href: hd.url, target: "_blank", rel: "noopener", onclick: function () { handCopy(hd.full); } }, ic("spark"), "Ask in Claude"),
          h("button", { type: "button", class: "hand-copy", onclick: function (e) { var x = e.currentTarget; handCopy(hd.full).then(function (ok) { toast(ok ? "Copied the question with all trip details. Paste it into Claude." : "Copy is blocked here."); if (ok) { x.classList.add("ok"); setTimeout(function () { x.classList.remove("ok"); }, 1500); } }); } }, ic("copy"), "Copy")),
        h("p", { class: "hand-note" }, hd.cut ? "The link carries the most relevant trip details. Tapping it also copies all of them, so you can paste the full version if Claude needs more." : "Tapping it also copies the question, in case Claude opens without it.")));
  }
  function ask(q) {
    q = String(q || "").trim();
    if (!q || G.busy) return;
    var input = $("#g-in"); if (input) { input.value = ""; grow(input); }
    var byVoice = !!G.voiceAsk; G.voiceAsk = false;
    G.turns.push({ role: "user", content: q.slice(0, 1000), voice: byVoice || undefined });
    if (!G.sample || !G.hasKey) {
      G.turns.push({ role: "assistant", hand: true, q: q.slice(0, 1000), content: "" });
      keepTurns(); drawLog(); return;
    }
    drawLog();
    var log = $("#g-log"), inner = h("div", { class: "ai-body" }, h("span", { class: "dots", "aria-label": "Thinking" }, h("i"), h("i"), h("i"))), bubble = h("div", { class: "msg ai" }, inner);
    log.appendChild(bubble); log.scrollTop = log.scrollHeight;
    setBusy(true);
    G.ctl = new AbortController();
    var hist = G.turns.filter(function (t) { return !t.error && !t.hand; }).slice(-10);
    while (hist.length && hist[0].role !== "user") hist.shift();
    var convo = [{ role: "user", content: guidePrompt() }, { role: "assistant", content: "Ready. I will answer from the trip data, briefly, and end with jump links." }].concat(hist.map(function (t) { return { role: t.role, content: t.content }; }));
    G.sample(convo, { modelTier: "quick", cache: false, signal: G.ctl.signal,
      onText: function (u) { renderAnswer(inner, u.text, true); log.scrollTop = log.scrollHeight; }
    }).then(function (r) {
      G.turns.push({ role: "assistant", content: r.text + (r.truncated ? "\n\n(Cut short. Ask for less at a time.)" : "") });
    }, function (e) {
      var code = e && e.code;
      if (code === "cancelled") { if (e.text) G.turns.push({ role: "assistant", content: e.text + " (stopped)" }); }
      else {
        if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].indexOf(code) >= 0) { G.off = guideErr(code); G.sample = null; }
        G.turns.push({ role: "assistant", content: (e && e.text && code !== "refused" ? e.text + "\n\n" : "") + guideErr(code), error: true });
      }
    }).then(function () { setBusy(false); keepTurns(); drawLog(); var last = G.turns[G.turns.length - 1]; if (byVoice && G.autoRead && last && last.role === "assistant" && !last.error) speak(last.content, G.turns.length - 1); var i = $("#g-in"); if (i && !isNarrow()) i.focus(); });
  }
  function grow(t) { var max = G.listening ? Math.round(window.innerHeight * .34) : 120; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, max) + "px"; }
  /* ---------- paint and routing ---------- */
  var VIEWFN = { today: viewToday, trip: viewTrip, wallet: viewWallet, tasks: viewTasks, money: viewMoney, info: viewInfo, packing: viewPacking, plan: viewPlan };
  function typing(a) { return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox" && a.type !== "file"; }
  function paint(force) {
    var view = $("#view"), a = document.activeElement;
    if (!force && typing(a) && view.contains(a)) S.dirty = true;
    else {
      S.dirty = false;
      var open = Array.prototype.map.call(view.querySelectorAll("details.dis[open]"), function (d) { return d.getAttribute("data-anchor"); });
      var same = view.getAttribute("data-view") === S.view;
      view.replaceChildren();
      view.setAttribute("data-view", S.view); document.body.setAttribute("data-view", S.view);
      put(view, VIEWFN[S.view]());
      if (same) Array.prototype.forEach.call(view.querySelectorAll("details.dis"), function (d) { if (open.indexOf(d.getAttribute("data-anchor")) >= 0) d.open = true; });
    }
    if (S.sheet) { if (typing(a) && $("#sheet").contains(a)) S.sheetDirty = true; else { S.sheetDirty = false; drawSheet(); } }
    drawNav();
  }
  /* Liquid glass tab bar: a glass lens sits on the current tab. Press and slide along the bar,
     the lens lifts and follows your finger, and letting go opens the tab under it. */
  function tabLinks(tabs) { return Array.prototype.filter.call(tabs.children, function (c) { return c.tagName === "A"; }); }
  function lensTo(tabs, a, x) {
    var lens = tabs.querySelector(".lens"); if (!lens) return;
    if (!a) { lens.style.opacity = "0"; return; }
    var w = a.offsetWidth, left = x == null ? a.offsetLeft : Math.max(4, Math.min(x - w / 2, tabs.clientWidth - w - 4));
    if (lens._w !== w) { lens._w = w; lens.style.width = w + "px"; }
    lens.style.opacity = "1"; lens.style.transform = "translate3d(" + left.toFixed(1) + "px,0,0)";
  }
  function placeLens(tabs) {
    var cur = tabLinks(tabs).filter(function (a) { return a.getAttribute("aria-current") === "page"; })[0];
    if (!tabs.dataset.placed && cur) { tabs.classList.add("still"); lensTo(tabs, cur); void tabs.offsetWidth; tabs.classList.remove("still"); tabs.dataset.placed = "1"; return; }
    lensTo(tabs, cur);
  }
  function glassTabs(tabs, lens) {
    var drag = null, eat = false, raf = 0;
    // tab positions are measured once per touch, so following the finger never forces a layout
    function measure() {
      var r0 = tabs.getBoundingClientRect();
      return { left: r0.left, list: tabLinks(tabs).map(function (a) { return { a: a, mid: a.offsetLeft + a.offsetWidth / 2 }; }) };
    }
    function nearest(m, x) {
      var best = null, bd = 1e9;
      m.list.forEach(function (t) { var d = Math.abs(t.mid - x); if (d < bd) { bd = d; best = t.a; } });
      return best;
    }
    function hot(a) { tabLinks(tabs).forEach(function (b) { if (b.classList.contains("hot") !== (b === a)) b.classList.toggle("hot", b === a); }); }
    function go(a) {
      var to = a.getAttribute("href");
      if (location.hash === to) { placeLens(tabs); return; }
      // let the lens start gliding on the GPU first, then draw the new page
      requestAnimationFrame(function () { requestAnimationFrame(function () { location.hash = to; }); });
    }
    tabs.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || window.innerWidth >= 960) return;
      var m = measure(), a = nearest(m, e.clientX - m.left);
      drag = { id: e.pointerId, x0: e.clientX, moved: false, a: a, m: m, x: e.clientX };
      try { tabs.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      tabs.classList.add("press"); hot(a); lensTo(tabs, a);
    });
    tabs.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX;
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < 6) return;
      if (!drag.moved) { drag.moved = true; tabs.classList.add("drag"); }
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; if (!drag) return;
        var x = drag.x - drag.m.left;
        drag.a = nearest(drag.m, x); hot(drag.a); lensTo(tabs, drag.a, x);
      });
    });
    function end(e, cancel) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null; if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (d.moved) d.a = nearest(d.m, e.clientX - d.m.left);
      tabs.classList.remove("press", "drag"); hot(null);
      if (cancel) { placeLens(tabs); return; }
      eat = true; setTimeout(function () { eat = false; }, 400);
      if (d.a) { lensTo(tabs, d.a); go(d.a); }
    }
    tabs.addEventListener("pointerup", function (e) { end(e, false); });
    tabs.addEventListener("pointercancel", function (e) { end(e, true); });
    // the pointer handler has already opened the tab, so skip the link's own click
    tabs.addEventListener("click", function (e) { if (eat && e.detail) { e.preventDefault(); eat = false; } }, true);
    window.addEventListener("resize", function () { tabs.classList.add("still"); placeLens(tabs); void tabs.offsetWidth; tabs.classList.remove("still"); });
  }
  function urgentCount() { var wk = toIso(addDays(today(), 7)); return todos().filter(function (t) { return !t.done && t.due && t.due <= wk; }).length; }
  function drawNav() {
    var u = urgentCount();
    var links = function () {
      return NAV.map(function (x) {
        return h("a", { href: "#" + x[0], "aria-current": x[0] === S.view ? "page" : null }, ic(x[2]), h("span", null, x[1]), x[0] === "tasks" && u ? h("span", { class: "badge", "aria-label": u + " due this week" }, String(u)) : null);
      });
    };
    var tabs = $("#tabs"), lens = tabs.querySelector(".lens");
    if (!lens) { lens = h("i", { class: "lens", "aria-hidden": "true" }); tabs.appendChild(lens); glassTabs(tabs, lens); }
    // update the tab bar in place: rebuilding it on every redraw restarts the glass lens and costs a layout
    var as = tabLinks(tabs);
    if (as.length !== NAV.length) { as.forEach(function (c) { c.remove(); }); put(tabs, links()); }
    else as.forEach(function (a, i) {
      var x = NAV[i], cur = x[0] === S.view, b = a.querySelector(".badge"), want = x[0] === "tasks" && u ? String(u) : "";
      if (cur !== (a.getAttribute("aria-current") === "page")) { if (cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
      if (want && (!b || b.textContent !== want)) { if (b) b.remove(); put(a, [h("span", { class: "badge", "aria-label": u + " due this week" }, want)]); }
      else if (!want && b) b.remove();
    });
    if (!tabs.classList.contains("press")) placeLens(tabs);
    var nav = $("#side-nav"); if (nav) { nav.replaceChildren(); put(nav, links()); if (T.packing) put(nav, [h("a", { href: "#packing", "aria-current": S.view === "packing" ? "page" : null }, ic("bag"), h("span", null, "Packing"))]); if (T.plan) put(nav, [h("a", { href: "#plan", "aria-current": S.view === "plan" ? "page" : null }, ic("route"), h("span", null, "Day by day"))]); }
    var info = $("#side-info"); if (info) { if (S.view === "info") info.setAttribute("aria-current", "page"); else info.removeAttribute("aria-current"); }
  }
  function route() {
    var v = (location.hash || "").replace("#", "");
    var nv = VIEWS.indexOf(v) >= 0 ? v : "today", changed = nv !== S.view && $("#view").hasChildNodes();
    S.view = nv;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // no view transition here: snapshotting the whole page made every tab switch stutter on iPhone. A light fade instead.
    paint(true);
    if (changed) {
      window.scrollTo(0, 0);
      var view = $("#view");
      if (!calm) { view.classList.remove("enter"); void view.offsetWidth; view.classList.add("enter"); }
    }
  }
  function setSync(state, text) { Array.prototype.forEach.call(document.querySelectorAll(".sync"), function (el) { el.dataset.state = state; el.title = text; }); var t = $("#sync-text"); if (t) t.textContent = text; }
  function shellInit() {
    var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    put($("#side"), [
      h("a", { class: "app", href: "#today", style: "background:none;color:inherit" }, h("i", null, ic("globe")), "World Tour"),
      h("div", { id: "side-nav", style: "display:grid;gap:2px" }),
      h("div", { class: "gap" }),
      h("button", { class: "si", type: "button", onclick: openPal }, ic("search"), "Search", h("kbd", null, mac ? "⌘K" : "Ctrl K")),
      h("button", { class: "si", type: "button", onclick: openNewTask }, ic("check2"), "New task"),
      h("button", { class: "si", type: "button", onclick: openSpend }, ic("coins"), "Log spending"),
      h("button", { class: "si", type: "button", onclick: openAttach }, ic("clip"), "Attach a ticket"),
      window.TRIPAPP && window.TRIPAPP.update ? h("button", { class: "si", type: "button", onclick: function (e) { window.TRIPAPP.update(e.currentTarget.querySelector("span")); } }, ic("refresh"), h("span", null, "Update app")) : null,
      window.TRIPAPP && window.TRIPAPP.lock ? h("button", { class: "si", type: "button", onclick: function () { window.TRIPAPP.lock(); } }, ic("left"), "Switch profile") : null,
      window.TRIPAPP && window.TRIPAPP.logout ? h("button", { class: "si", type: "button", onclick: function () { window.TRIPAPP.logout(); } }, ic("out"), "Log out") : null,
      h("button", { class: "si ask-btn", type: "button", onclick: function () { G.open ? guideClose() : guideOpen(); } }, ic("spark"), "Ask the guide"),
      h("a", { id: "side-info", href: "#info" }, ic("shield"), "Info and emergency"),
      h("div", { class: "foot" }, h("span", { class: "sync", "data-state": "wait" }), h("span", { id: "sync-text" }, "Connecting"))]);
    put($("#top"), [
      h("span", { class: "app-n" }, "World Tour"),
      h("button", { class: "nb ask-btn", type: "button", "aria-label": "Ask the trip guide", onclick: function () { G.open ? guideClose() : guideOpen(); } }, ic("spark")),
      h("button", { class: "nb", type: "button", "aria-label": "Search", onclick: openPal }, ic("search")),
      h("a", { class: "nb", href: "#info", "aria-label": "Info and emergency numbers" }, ic("shield"), h("span", { class: "sync", "data-state": "wait" })),
      h("button", { class: "nb add", type: "button", "aria-label": "New", onclick: function (e) { openMenu(e.currentTarget); } }, ic("plus"))]);
    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); $("#pal").open ? closePal() : openPal(); return; }
      if (e.key === "/" && !typing(document.activeElement) && !$("#sheet").open && !$("#pal").open && !G.open) { e.preventDefault(); openPal(); }
      if (e.key === "Escape") { closeMenu(); if (G.open && !$("#sheet").open && !$("#pal").open) guideClose(); }
    });
    document.addEventListener("click", function (e) { var m = $("#menu"); if (!m.hidden && !m.contains(e.target) && !e.target.closest(".add, .si")) closeMenu(); });
    var scrolled = false; window.addEventListener("scroll", function () { var on = window.scrollY > 30; if (on !== scrolled) { scrolled = on; document.body.classList.toggle("scrolled", on); } }, { passive: true });
  }
  function start(saved) {
    if (saved && saved.filter) S.filter = saved.filter;
    shellInit();
    var gp = h("input", { type: "file", id: "gpick", hidden: true, multiple: true, accept: "image/png,image/jpeg,image/webp,image/gif,application/pdf",
      onchange: function (e) { if (S.pickFor) uploadFiles(S.pickFor, e.target.files); e.target.value = ""; } });
    document.body.appendChild(gp);
    window.addEventListener("hashchange", function () { route(); window.scrollTo(0, 0); if (pendingAnchor) { var a = pendingAnchor; pendingAnchor = null; setTimeout(function () { flashAnchor(a); }, 30); } });
    $("#view").addEventListener("focusout", function () { setTimeout(function () { if (S.dirty && !typing(document.activeElement)) paint(); }, 0); });
    $("#sheet").addEventListener("focusout", function () { setTimeout(function () { if (S.sheetDirty && !typing(document.activeElement)) { S.sheetDirty = false; drawSheet(); } }, 0); });
    $("#sheet").addEventListener("close", function () { S.sheet = null; fitSheet(); });
    $("#sheet").addEventListener("focusin", function (e) {
      var el = e.target; if (!el || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || !TOUCH) return;
      setTimeout(function () { fitSheet(); if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" }); }, 350);
    });
    $("#sheet").addEventListener("click", function (e) { if (e.target === e.currentTarget) closeSheet(); });
    $("#pal").addEventListener("click", function (e) { if (e.target === e.currentTarget) closePal(); });
    setInterval(function () { Array.prototype.forEach.call(document.querySelectorAll("[data-tz]"), function (el) { el.textContent = clock(el.getAttribute("data-tz")); }); }, 15000);
    route();
    connect();
    setTimeout(spSync, 300);
    guideInit();
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return { filter: S.filter }; });
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
