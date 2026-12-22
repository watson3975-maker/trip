/* Saved street maps (2.38, Dec 22 2026). Bob: "Ich möchte alle Maps immer für die kommenden 2 Tage in der App
   heruntergeladen haben ... wenn ich keine Daten habe, dass ich trotzdem alles genauestens sehen kann."
   A street map that lives on the phone: vector tiles from OpenFreeMap (OpenStreetMap data), drawn by MapLibre (map-lib.js).
   Google's terms don't allow saving its map or putting its places on another map, so everything here comes from OpenStreetMap.
   OpenFreeMap's terms (openfreemap.org/tos, 19 Dec 2026) allow offline downloads that a person starts, each at most
   3,000 tiles and 50 MB, at most 4 requests at a time. So saving always starts with a tap, and save() keeps to those limits.
   Nothing personal is in this file: which places to save comes from the trip on the phone. */
(function () {
  "use strict";
  var TJ = "https://tiles.openfreemap.org/planet", DBN = "eoytrip-map", CAP = 46e6, MAXT = 2900, PAR = 4, AIRCAP = 4e6;
  var LIB = new URL("map-lib.js", (document.currentScript && document.currentScript.src) || location.href).href;
  var LS = "wt-maps", TPL = "wt-maptpl";
  var CITY_R = { 5: 1, 6: 100, 7: 120, 8: 100, 9: 80, 10: 55, 11: 42, 12: 30, 13: 22, 14: 22 };
  var AIR_R = { 5: 1, 6: 40, 7: 50, 8: 50, 9: 40, 10: 28, 11: 18, 12: 12, 13: 8, 14: 5 };
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }

  /* ---------- the phone's own store: tiles (t), and per place what was saved plus the names on the map (m) ---------- */
  var dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise(function (res, rej) {
        var r = indexedDB.open(DBN, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore("t"); r.result.createObjectStore("m"); };
        r.onsuccess = function () { var d = r.result; d.onclose = d.onversionchange = function () { dbp = null; try { d.close(); } catch (e) { /* closed */ } }; res(d); };
        r.onerror = function () { rej(r.error); };
      });
      dbp.catch(function () { dbp = null; });
    }
    return dbp;
  }
  /* iOS can drop the connection while the app sleeps, so a failed step opens it again and tries once more */
  function run(store, mode, fn, again) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(store, mode), out = fn(t.objectStore(store));
        t.oncomplete = function () { res(out && "result" in out ? out.result : undefined); };
        t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error("aborted")); };
      });
    }).catch(function (e) { if (again || (e && e.name === "QuotaExceededError")) throw e; dbp = null; return run(store, mode, fn, true); });
  }
  function gz(buf) {
    if (typeof CompressionStream !== "function" || !buf.byteLength) return Promise.resolve(buf);
    return new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer().catch(function () { return buf; });
  }
  function ungz(buf) {
    var u = new Uint8Array(buf); if (u.length < 3 || u[0] !== 0x1f || u[1] !== 0x8b) return Promise.resolve(buf);
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }

  /* ---------- which tiles cover a place ---------- */
  function km(a, b, c, d) {
    var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
  }
  function tx(lng, z) { return (lng + 180) / 360 * Math.pow(2, z); }
  function ty(lat, z) { var s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * Math.pow(2, z); }
  function tLat(y, z) { var n = Math.PI - 2 * Math.PI * y / Math.pow(2, z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); }
  function tLng(x, z) { return x / Math.pow(2, z) * 360 - 180; }
  function around(lat, lng, z, r) {
    var n = Math.pow(2, z), dLat = r / 111.2, dLng = r / (111.2 * Math.cos(lat * Math.PI / 180)), out = [];
    var x0 = Math.floor(tx(lng - dLng, z)), x1 = Math.floor(tx(lng + dLng, z)), y0 = Math.max(0, Math.floor(ty(lat + dLat, z))), y1 = Math.min(n - 1, Math.floor(ty(lat - dLat, z)));
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
      /* distance from the place to the nearest point of the tile */
      var la = Math.min(Math.max(lat, tLat(y + 1, z)), tLat(y, z)), lo = Math.min(Math.max(lng, tLng(x, z)), tLng(x + 1, z)), d = km(lat, lng, la, lo);
      if (d <= r) out.push({ k: z + "/" + ((x % n + n) % n) + "/" + y, z: z, d: d });
    }
    return out;
  }
  /* most useful first: the overview, the streets close by, then further and further out until the size limit */
  function tileList(p) {
    var R = p.kind === "air" ? AIR_R : CITY_R, seen = {}, out = [];
    function add(l) { l.forEach(function (t) { if (!seen[t.k]) { seen[t.k] = 1; out.push(t); } }); }
    for (var z = 0; z <= 12; z++) add(around(p.lat, p.lng, z, R[z] || 0.1));
    var far = around(p.lat, p.lng, 13, R[13]).concat(around(p.lat, p.lng, 14, R[14]));
    (p.near || []).forEach(function (q) { if (km(p.lat, p.lng, q.lat, q.lng) < 45) far = far.concat(around(q.lat, q.lng, 14, 1.2).concat(around(q.lat, q.lng, 13, 1.2)).map(function (t) { t.d = 0; return t; })); });
    far.sort(function (a, b) { return a.d - b.d || a.z - b.z; });
    add(far);
    return out;
  }

  /* ---------- OpenFreeMap: where the current tiles are ---------- */
  var tplP = null;
  function template(force) {
    var c = lsGet(TPL, null);
    if (!force && c && Date.now() - c.at < 12 * 3600e3) return Promise.resolve(c.u);
    if (!tplP) {
      tplP = fetch(TJ, { credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error("tilejson " + r.status); return r.json(); }).then(function (j) {
        var u = j.tiles && j.tiles[0]; if (!/^https:\/\/tiles\.openfreemap\.org\//.test(u || "")) throw new Error("tilejson");
        lsSet(TPL, { u: u, at: Date.now() }); return u;
      });
      tplP.then(function () { tplP = null; }, function () { tplP = null; });
    }
    return tplP.catch(function (e) { if (c) return c.u; throw e; });
  }
  function urlOf(u, k) { var a = k.split("/"); return u.replace("{z}", a[0]).replace("{x}", a[1]).replace("{y}", a[2]); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fetchTile(u, k, n) {
    n = n || 0;
    return fetch(urlOf(u, k), { credentials: "omit" }).then(function (r) {
      if (r.status === 204 || r.status === 404) return new ArrayBuffer(0);
      if (r.status === 429 || r.status === 503) { var s = +(r.headers.get("retry-after") || 0); throw { again: true, ms: Math.min(60, s || 5) * 1000 }; }
      if (!r.ok) throw { again: true, ms: 1500 };
      return r.arrayBuffer();
    }).catch(function (e) {
      if (n >= 4) throw { code: "net" };
      return wait(e && e.ms ? e.ms : [800, 2500, 6000, 10000][n]).then(function () { return fetchTile(u, k, n + 1); });
    });
  }

  /* ---------- the names on a tile (places, sights, food, stations, streets), so a stop can be found without signal ---------- */
  function mid(geom) { var l = geom[0] || [], p = l[Math.floor(l.length / 2)] || l[0]; return p; }
  function namesOf(buf, k) {
    var a = k.split("/"), z = +a[0], x = +a[1], y = +a[2], out = [], seen = {};
    if (!window.TripMVT || !buf.byteLength) return out;
    try {
      var vt = window.TripMVT(buf);
      ["poi", "place", "aerodrome_label", "mountain_peak", "park", "water_name", "transportation_name"].forEach(function (ln) {
        var L = vt.layers[ln]; if (!L) return;
        for (var i = 0; i < L.length; i++) {
          var f = L.feature(i), q = f.properties, nm = [];
          [q["name:en"], q.name_en, q["name:latin"], q.name_int, q.name].forEach(function (s) { if (s && nm.indexOf(s) < 0 && nm.length < 3) nm.push(String(s).slice(0, 90)); });
          if (!nm.length) continue;
          var c = ln === "transportation_name" ? "street" : ln === "poi" ? q.class || "poi" : ln === "place" ? "place" : ln, id = c + "|" + nm[0];
          if (ln !== "poi" && seen[id]) continue; seen[id] = 1;
          var g = mid(f.loadGeometry()); if (!g) continue;
          if (g.x < 0 || g.y < 0 || g.x >= L.extent || g.y >= L.extent) { if (ln !== "transportation_name") continue; }
          out.push([nm, c, +tLng(x + g.x / L.extent, z).toFixed(5), +tLat(y + g.y / L.extent, z).toFixed(5), q.subclass || ""]);
        }
      });
    } catch (e) { /* a tile without names still draws */ }
    return out;
  }

  /* ---------- saving: always started by a tap ---------- */
  var ST = lsGet(LS, {}) || {}, JOB = null, subs = [], IDX = null;
  function tell() { subs.forEach(function (f) { try { f(JOB); } catch (e) { console.error(e); } }); }
  function putAll(tiles, names) {
    return run("t", "readwrite", function (s) { tiles.forEach(function (t) { s.put(t[1], t[0]); }); }).then(function () {
      if (names.length) return run("m", "readwrite", function (s) { names.forEach(function (n) { s.put(n[1], "n/" + n[0]); }); });
    });
  }
  /* places: [{code, name, lat, lng, kind: "city" | "air", near: [{lat, lng}]}]. One download: at most 46 MB and 2,900 tiles
     in all, 4 requests at a time. Tiles already on the phone are not fetched again. */
  function save(places) {
    if (JOB && JOB.on) return JOB.p;
    var J = JOB = { on: true, places: places.map(function (p) { return p.name; }), pct: 0, bytes: 0, tiles: 0, err: null };
    var lists = places.map(tileList);
    var sum = places.reduce(function (a, p) { return a + weight(p); }, 0), base = 0;
    tell();
    J.p = Promise.all([lib(), template(true), run("t", "readonly", function (s) { return s.getAllKeys(); })]).then(function (r) {
      var u = r[1], have = {}; (r[2] || []).forEach(function (k) { have[k] = 1; });
      var chain = Promise.resolve();
      places.forEach(function (p, pi) {
        chain = chain.then(function () {
          var rest = places.slice(pi), airs = rest.filter(function (q) { return q.kind === "air"; }).length, cities = rest.length - airs;
          var left = CAP - J.bytes, cap = p.kind === "air" ? Math.min(AIRCAP, left) : (left - AIRCAP * airs) / Math.max(1, cities);
          var from = base, part = weight(p) / sum; base += part;
          return savePlace(p, lists[pi], u, have, cap, J, function (f) { J.pct = Math.min(1, from + part * Math.min(1, f)); tell(); });
        });
      });
      return chain;
    }).then(function () { J.on = false; J.pct = 1; IDX = null; tell(); return J; }, function (e) {
      J.on = false; IDX = null;
      J.err = e && e.name === "QuotaExceededError" ? "full" : navigator.onLine ? "net" : "offline"; tell(); return J;
    });
    return J.p;
  }
  function weight(p) { return p.kind === "air" ? 0.2 : 1; }
  function savePlace(p, list, u, have, cap, J, step) {
    var i = 0, used = 0, got = [], stop = false, tiles = [], names = [], flushP = Promise.resolve();
    function flush() {
      var t = tiles, n = names; tiles = []; names = []; if (!t.length) return flushP;
      flushP = flushP.then(function () { return putAll(t, n); }).then(function () { t.forEach(function (x) { have[x[0]] = 1; got.push(x[0]); }); }); return flushP;
    }
    function worker() {
      if (stop || i >= list.length || used >= cap || J.tiles >= MAXT) return Promise.resolve();
      var t = list[i++];
      if (have[t.k]) { got.push(t.k); return Promise.resolve().then(worker); }
      J.tiles++;
      return fetchTile(u, t.k).then(function (raw) {
        if (t.z === 14) { var nm = namesOf(raw, t.k); if (nm.length) names.push([t.k, nm]); }
        return gz(raw);
      }).then(function (b) {
        used += b.byteLength; J.bytes += b.byteLength; tiles.push([t.k, b]);
        step(Math.max(used / cap, i / list.length));
        return tiles.length >= 24 ? flush() : null;
      }).then(worker, function (e) { stop = true; throw e; });
    }
    var ws = []; for (var w = 0; w < PAR; w++) ws.push(worker());
    function note(ok) {
      return flush().then(function () {
        var all = got.filter(function (k, a) { return got.indexOf(k) === a; }), z14 = list.filter(function (t) { return t.z === 14 && have[t.k]; });
        var rec = { code: p.code, name: p.name, lat: p.lat, lng: p.lng, kind: p.kind, at: Date.now(), n: all.length, bytes: used, r: z14.length ? Math.round(z14[z14.length - 1].d) : 0, ok: ok };
        var full = {}; for (var x in rec) full[x] = rec[x]; full.keys = all;
        return run("m", "readwrite", function (s) { s.put(full, "p/" + p.code); }).then(function () { ST[p.code] = rec; lsSet(LS, ST); step(1); });
      });
    }
    return Promise.all(ws).then(function () { return note(true); }, function (e) { return wait(50).then(function () { return note(false); }).then(function () { throw e; }); });
  }
  /* does the phone still hold everything it saved? iOS can clear storage when it runs short, then the app asks to save again */
  function verify() {
    return Promise.all([run("m", "readonly", function (s) { return s.getAll(IDBKeyRange.bound("p/", "p/\uffff")); }), run("t", "readonly", function (s) { return s.getAllKeys(); })]).then(function (r) {
      var have = {}, now = {}; (r[1] || []).forEach(function (k) { have[k] = 1; });
      (r[0] || []).forEach(function (p) {
        var miss = p.keys.filter(function (k) { return !have[k]; }).length, o = {}; for (var x in p) if (x !== "keys") o[x] = p[x];
        o.ok = p.ok && !miss; now[p.code] = o;
      });
      var was = JSON.stringify(ST); ST = now; lsSet(LS, ST); if (was !== JSON.stringify(ST)) tell(); return ST;
    });
  }
  /* maps of places left behind go, so they don't pile up on the phone */
  function tidy(keep) {
    return run("m", "readonly", function (s) { return s.getAll(IDBKeyRange.bound("p/", "p/\uffff")); }).then(function (l) {
      var old = (l || []).filter(function (p) { return keep.indexOf(p.code) < 0 && Date.now() - p.at > 3 * 864e5; }); if (!old.length) return 0;
      var used = {}, gone = {};
      l.forEach(function (p) { if (old.indexOf(p) < 0) p.keys.forEach(function (k) { used[k] = 1; }); });
      old.forEach(function (p) { p.keys.forEach(function (k) { if (!used[k]) gone[k] = 1; }); });
      return run("t", "readwrite", function (s) { Object.keys(gone).forEach(function (k) { s.delete(k); }); }).then(function () {
        return run("m", "readwrite", function (s) { Object.keys(gone).forEach(function (k) { s.delete("n/" + k); }); old.forEach(function (p) { s.delete("p/" + p.code); delete ST[p.code]; }); });
      }).then(function () { lsSet(LS, ST); IDX = null; return old.length; });
    });
  }

  /* ---------- finding a stop on the saved map by its name ---------- */
  function norm(s) { return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’`]/g, "").replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, " ").trim(); }
  var WEAK = /^(the|a|an|of|at|in|and|to|de|la|cafe|coffee|restaurant|bar|hotel|shop|store|market|street|st|road|rd|dori|station|temple|shrine|museum|park|beach|garden|gardens|house|center|centre|tower|building|walk|bistro|diner|ramen|sushi|izakaya|yakiniku|tonkatsu|soba|udon|bakery|brewery|grill|kitchen|international|airport|terminal|area|city|town|tour|main|new|old|north|south|east|west)$/;
  function toks(s) { return norm(s).split(" ").filter(Boolean); }
  function wt(t) { return WEAK.test(t) ? t.length * 0.35 : t.length; }
  function score(q, n) {
    var a = q.join(""), b = n.join(""); if (!a || !b) return 0;
    if (a === b) return 1;
    var tot = 0, hit = 0, nt = 0, nh = 0, strong = q.filter(function (t) { return !WEAK.test(t); });
    if (strong.length && a.indexOf(b) < 0 && b.indexOf(a) < 0 && !strong.some(function (t) { return n.indexOf(t) >= 0; })) return 0;
    if (strong.length && n.every(function (t) { return WEAK.test(t); })) return 0;
    q.forEach(function (t) { tot += wt(t); if (n.indexOf(t) >= 0) hit += wt(t); });
    n.forEach(function (t) { nt += wt(t); if (q.indexOf(t) >= 0) nh += wt(t); });
    var s = Math.min(hit / (tot || 1), nh / (nt || 1)), m = Math.max(hit / (tot || 1), nh / (nt || 1));
    s = hit ? 0.75 * s + 0.25 * m : 0;
    if (Math.min(a.length, b.length) >= 6 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) s = Math.max(s, 0.45 + 0.5 * Math.min(a.length, b.length) / Math.max(a.length, b.length));
    return s;
  }
  function names() {
    if (!IDX) {
      IDX = run("m", "readonly", function (s) { return s.getAll(IDBKeyRange.bound("n/", "n/\uffff")); }).then(function (l) {
        var out = []; (l || []).forEach(function (t) { t.forEach(function (x) { x[0].forEach(function (nm) { var k = toks(nm); if (k.length) out.push({ n: x[0][0], k: k, j: k.join(""), c: x[1], lng: x[2], lat: x[3] }); }); }); });
        var by = new Map(), add = function (k, i) { var a = by.get(k); if (a) a.push(i); else by.set(k, [i]); };
        out.forEach(function (x, i) { add("=" + x.j, i); x.k.forEach(function (t, a) { if (x.k.indexOf(t) === a) add(t, i); }); });
        return { l: out, by: by };
      });
      IDX.catch(function () { IDX = null; });
    }
    return IDX;
  }
  /* o: {names: [...], drop: "Tokyo", near: {lat, lng}, max: km, kind: "food" | "sight" ...}. The best match, or null when nothing fits well */
  function find(o) {
    /* the city's name in a search ("Fuglen Tokyo") is dropped, unless it is what tells the place apart ("Tokyo Tower") */
    var drop = toks(o.drop), qs = [];
    (o.names || []).forEach(function (s) { var t = toks(s), u = t.filter(function (x) { return drop.indexOf(x) < 0; }); if (u.length < t.length && u.some(function (x) { return !WEAK.test(x); })) qs.push(u); if (t.length) qs.push(t); });
    if (!qs.length) return Promise.resolve(null);
    return names().then(function (N) {
      var best = null, seen = new Set();
      qs.forEach(function (q) {
        var strong = q.filter(function (t) { return !WEAK.test(t); });
        (strong.length ? strong : q).concat("=" + q.join("")).forEach(function (t) { (N.by.get(t) || []).forEach(function (i) { seen.add(i); }); });
      });
      seen.forEach(function (i) {
        var x = N.l[i], d = o.near ? km(o.near.lat, o.near.lng, x.lat, x.lng) : 0; if (o.max && d > o.max) return;
        var s = 0; for (var j = 0; j < qs.length; j++) { var v = score(qs[j], x.k) - j * 0.03; if (v > s) s = v; }
        if (x.c === "street" || x.c === "place" || x.c === "water_name") { if (o.kind === "food" || s < 0.8) return; s -= 0.04; }
        if (/^(bus|parking|bicycle_parking|bicycle_rental|car|atm|toilets|fuel|entrance|gate|post|waste_basket)$/.test(x.c)) s -= 0.3;
        else if (/^(attraction|museum|mountain_peak|park|garden|beach|castle|zoo|aquarium|railway|aerodrome_label|art_gallery)$/.test(x.c)) s += 0.04;
        if (o.kind === "food" && /^(restaurant|cafe|fast_food|bar|beer|bakery|ice_cream|food_court|lodging)$/.test(x.c)) s += 0.05;
        if (s < 0.62) return;
        var r = s - Math.min(d, 40) * 0.004;
        if (!best || r > best.r) best = { r: r, s: s, lat: x.lat, lng: x.lng, name: x.n, c: x.c };
      });
      return best;
    });
  }

  /* ---------- drawing ---------- */
  var libP = null;
  function lib() {
    if (window.maplibregl && window.TripMVT) return Promise.resolve(window.maplibregl);
    if (!libP) {
      libP = new Promise(function (res, rej) {
        var s = document.createElement("script"); s.src = LIB; s.onload = function () { window.maplibregl ? res(window.maplibregl) : rej(new Error("map-lib")); }; s.onerror = function () { s.remove(); rej(new Error("map-lib")); };
        document.head.appendChild(s);
      }).then(function (M) {
        M.addProtocol("trip", function (q) { return tile(q.url.replace("trip://", "")).then(function (b) { return { data: b }; }); });
        css(); return M;
      });
      libP.catch(function () { libP = null; });
    }
    return libP;
  }
  /* a tile from the phone, or from the network when it isn't saved and there is signal */
  function tile(k) {
    return run("t", "readonly", function (s) { return s.get(k); }).catch(function () { return null; }).then(function (b) {
      if (b) return b.byteLength ? ungz(b) : new ArrayBuffer(0);
      if (!navigator.onLine) throw new Error("not saved");
      return template().then(function (u) { return fetch(urlOf(u, k), { credentials: "omit" }); }).then(function (r) {
        if (r.status === 204 || r.status === 404) return new ArrayBuffer(0);
        if (!r.ok) throw new Error("tile " + r.status);
        return r.arrayBuffer();
      });
    });
  }
  function css() {
    if (document.getElementById("tm-css")) return;
    var st = document.createElement("style"); st.id = "tm-css";
    st.textContent = [
      ".maplibregl-map{position:relative;overflow:hidden;-webkit-tap-highlight-color:rgba(0,0,0,0);font:12px/20px -apple-system,system-ui,sans-serif}",
      ".maplibregl-canvas{position:absolute;left:0;top:0;outline:none}",
      ".maplibregl-canvas-container.maplibregl-interactive{cursor:grab;user-select:none;-webkit-user-select:none}",
      ".maplibregl-canvas-container.maplibregl-touch-zoom-rotate,.maplibregl-canvas-container.maplibregl-touch-zoom-rotate .maplibregl-canvas,.maplibregl-canvas-container.maplibregl-touch-drag-pan.maplibregl-touch-zoom-rotate,.maplibregl-canvas-container.maplibregl-touch-drag-pan.maplibregl-touch-zoom-rotate .maplibregl-canvas{touch-action:none}",
      ".maplibregl-marker{position:absolute;top:0;left:0;will-change:transform}",
      ".maplibregl-control-container{display:none}",
      ".tm-pin{width:0;height:0}.tm-pin:has(.dm-pin.on){z-index:6}.tm-pin:has(.dm-me){z-index:5}",
      ".tm-by{position:absolute;left:8px;z-index:2;margin:0;padding:2px 7px;border-radius:7px;font:500 10px/1.5 -apple-system,system-ui,sans-serif;color:#4a5560;background:rgba(255,255,255,.72)}",
      ".tm-by a{color:inherit;text-decoration:none}",
      "@media (prefers-color-scheme:dark){.tm-by{color:#aab6c2;background:rgba(18,25,34,.7)}}"
    ].join("\n");
    document.head.appendChild(st);
  }
  var LIGHT = { land: "#f3f1ec", park: "#d9e8d2", wood: "#d3e4cb", sand: "#f3ead2", water: "#c3daee", build: "#e6e2da", buildLine: "#dad5cb", urban: "#efece6", special: "#ece6e2", aero: "#e3e4ea",
    road: "#ffffff", roadCase: "#dcd7cd", main: "#fdf3dc", mainCase: "#e2d0a3", big: "#f8dfa6", bigCase: "#d9bd77", path: "#cdbfa8", rail: "#b9bec6", border: "#b4a9bd",
    text: "#3f4a55", soft: "#67727d", halo: "#ffffff", water2: "#5b86ad", green: "#4d7a4c", food: "#c0632a", sight: "#2b6cb8", stat: "#4b57a8", shop: "#7b6c98", bed: "#8a5a74" };
  var DARK = { land: "#1a222c", park: "#1e3328", wood: "#1c3026", sand: "#2c2b24", water: "#0e1a26", build: "#242e3a", buildLine: "#2e3947", urban: "#1c2530", special: "#232a35", aero: "#262e3b",
    road: "#364352", roadCase: "#141b24", main: "#46505c", mainCase: "#141b24", big: "#5d5a4a", bigCase: "#141b24", path: "#4a5462", rail: "#4b5766", border: "#5a5468",
    text: "#d5dde6", soft: "#9ba8b5", halo: "#141b24", water2: "#6f9bc4", green: "#86b98a", food: "#e79a68", sight: "#7fb2ea", stat: "#a3acf0", shop: "#b8a9d8", bed: "#d49ab4" };
  function style(dark, local) {
    var C = dark ? DARK : LIGHT, F = ["-apple-system", "system-ui", "Helvetica Neue", "sans-serif"], FM = ["Map Semibold"].concat(F), FB = ["Map Bold"].concat(F);
    var en = ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"]];
    /* in Japan and Korea a place without an English name keeps its local one, as on the signs */
    var nm = local ? ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ["get", "name"]] : en;
    var two = local ? ["case", ["all", ["has", "name:nonlatin"], ["has", "name:latin"]], ["concat", nm, "\n", ["get", "name:nonlatin"]], nm] : nm;
    function w() { var a = ["interpolate", ["exponential", 1.6], ["zoom"]]; for (var i = 0; i < arguments.length; i++) a.push(arguments[i]); return a; }
    function l(id, type, src, o) { var x = { id: id, type: type, source: "s", "source-layer": src }; for (var k in o) x[k] = o[k]; return x; }
    var MAJ = ["motorway", "trunk"], MID = ["primary", "secondary"], LOW = ["tertiary", "minor", "service", "busway", "bus_guideway", "raceway"];
    function cls(a) { return ["all", ["match", ["get", "class"], a, true, false], ["!=", ["geometry-type"], "Polygon"]]; }
    function road(id, a, color, wd, min) { return l(id, "line", "transportation", { minzoom: min || 0, filter: cls(a), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": wd } }); }
    function lab(id, src, o) {
      return l(id, "symbol", src, { minzoom: o.min || 0, maxzoom: o.max || 24, filter: o.filter || ["has", "name"], layout: Object.assign({ "text-field": o.two ? two : nm, "text-font": o.font || F, "text-size": o.size || 12, "text-max-width": 8, "text-padding": 4 }, o.layout || {}),
        paint: { "text-color": o.color || C.text, "text-halo-color": C.halo, "text-halo-width": 1.4, "text-halo-blur": 0.3 } });
    }
    var FOOD = ["restaurant", "cafe", "fast_food", "bar", "beer", "bakery", "ice_cream"], SEE = ["attraction", "museum", "castle", "monument", "place_of_worship", "art_gallery", "theatre", "zoo", "aquarium", "stadium", "viewpoint", "information", "cinema", "park", "garden", "beach", "harbor"], ST2 = ["railway"], SHOP = ["shop", "grocery", "clothing_store", "alcohol_shop", "gift", "music", "department_store", "mall"], BED = ["lodging"];
    var pc = ["match", ["get", "class"], FOOD, C.food, SEE, C.sight, SHOP, C.shop, BED, C.bed, C.soft];
    return { version: 8, name: "Trip", sources: { s: { type: "vector", tiles: ["trip://{z}/{x}/{y}"], minzoom: 0, maxzoom: 14 } },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": C.land } },
        l("urban", "fill", "landuse", { filter: ["match", ["get", "class"], ["residential", "suburb", "neighbourhood"], true, false], paint: { "fill-color": C.urban } }),
        l("special", "fill", "landuse", { filter: ["match", ["get", "class"], ["school", "university", "college", "hospital", "industrial", "commercial", "retail", "railway"], true, false], paint: { "fill-color": C.special, "fill-opacity": 0.7 } }),
        l("cover", "fill", "landcover", { paint: { "fill-color": ["match", ["get", "class"], ["wood", "forest"], C.wood, ["sand", "beach"], C.sand, ["ice", "rock"], C.special, C.park], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 11, 0.85] } }),
        l("park", "fill", "park", { minzoom: 8, paint: { "fill-color": C.park, "fill-opacity": 0.55 } }),
        l("green", "fill", "landuse", { filter: ["match", ["get", "class"], ["cemetery", "pitch", "zoo", "theme_park", "playground", "garden"], true, false], paint: { "fill-color": C.park, "fill-opacity": 0.7 } }),
        l("river", "line", "waterway", { minzoom: 8, paint: { "line-color": C.water, "line-width": w(8, 0.5, 14, 2, 18, 10) } }),
        l("water", "fill", "water", { filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": C.water } }),
        l("aero", "fill", "aeroway", { filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": C.aero } }),
        l("runway", "line", "aeroway", { filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": C.road, "line-width": w(10, 1, 14, ["match", ["get", "class"], "runway", 12, 4], 17, ["match", ["get", "class"], "runway", 70, 20]) } }),
        l("build", "fill", "building", { minzoom: 13, paint: { "fill-color": C.build, "fill-outline-color": C.buildLine, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 1] } }),
        l("pier", "line", "transportation", { filter: cls(["pier"]), paint: { "line-color": C.land, "line-width": w(13, 1, 18, 10) } }),
        l("path", "line", "transportation", { minzoom: 14, filter: cls(["path", "track"]), layout: { "line-cap": "round" }, paint: { "line-color": C.path, "line-width": w(14, 0.8, 18, 3.5), "line-dasharray": [2, 1.6] } }),
        road("low-c", LOW, C.roadCase, w(12, 0.6, 14, ["match", ["get", "class"], "service", 1, "tertiary", 4.6, 2.8], 16, ["match", ["get", "class"], "service", 4, "tertiary", 12, 9], 19, ["match", ["get", "class"], "service", 14, "tertiary", 44, 36]), 12),
        road("mid-c", MID, C.mainCase, w(9, 0.8, 12, 2.8, 14, 6.4, 16, 15, 19, 54), 9),
        road("big-c", MAJ, C.bigCase, w(6, 0.8, 10, 2.4, 13, 5.5, 16, 17, 19, 60), 6),
        road("low", LOW, C.road, w(12, 0.3, 14, ["match", ["get", "class"], "service", 0.6, "tertiary", 3.4, 1.8], 16, ["match", ["get", "class"], "service", 3, "tertiary", 10, 7.4], 19, ["match", ["get", "class"], "service", 12, "tertiary", 41, 33]), 12),
        road("mid", MID, C.main, w(9, 0.5, 12, 1.8, 14, 5, 16, 13, 19, 51), 9),
        road("big", MAJ, C.big, w(6, 0.5, 10, 1.6, 13, 4.2, 16, 15, 19, 57), 6),
        l("rail", "line", "transportation", { minzoom: 9, filter: cls(["rail"]), paint: { "line-color": C.rail, "line-width": w(9, 0.5, 13, 1.1, 18, 4) } }),
        l("rail-d", "line", "transportation", { minzoom: 14, filter: cls(["rail"]), paint: { "line-color": C.land, "line-width": w(14, 0.5, 18, 2.4), "line-dasharray": [4, 4] } }),
        l("transit", "line", "transportation", { minzoom: 12, filter: cls(["transit"]), paint: { "line-color": C.rail, "line-width": w(12, 0.8, 18, 3), "line-dasharray": [3, 1.5], "line-opacity": 0.75 } }),
        l("border", "line", "boundary", { filter: ["all", ["<=", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], paint: { "line-color": C.border, "line-width": ["match", ["get", "admin_level"], 2, 1.3, 0.7], "line-dasharray": [4, 2] } }),
        lab("n-water", "water_name", { min: 4, color: C.water2, size: 12, font: ["Map Italic"].concat(F), filter: ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false] }),
        lab("n-river", "waterway", { min: 13, color: C.water2, size: 11, layout: { "symbol-placement": "line", "symbol-spacing": 350 } }),
        lab("n-road", "transportation_name", { min: 13, color: C.soft, size: ["interpolate", ["linear"], ["zoom"], 13, 10.5, 17, 13], filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false], layout: { "symbol-placement": "line", "symbol-spacing": 280 } }),
        lab("n-street", "transportation_name", { min: 15, color: C.soft, size: ["interpolate", ["linear"], ["zoom"], 15, 10.5, 18, 13], filter: ["match", ["get", "class"], ["tertiary", "minor", "service", "path", "track"], true, false], layout: { "symbol-placement": "line", "symbol-spacing": 240 } }),
        l("poi-dot", "circle", "poi", { minzoom: 15.5, filter: ["all", ["has", "name"], ["match", ["get", "class"], FOOD.concat(SEE, SHOP, BED, ["bank", "pharmacy", "hospital", "police", "post", "toilets", "fuel", "town_hall", "swimming", "sports_centre", "golf", "campsite", "spa"]), true, false], ["<=", ["get", "rank"], ["step", ["zoom"], 12, 16.5, 60, 17.3, 5000]]], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 15.5, 2.2, 18, 4], "circle-color": pc, "circle-stroke-color": C.halo, "circle-stroke-width": 1.2 } }),
        lab("n-poi", "poi", { min: 15.5, size: ["interpolate", ["linear"], ["zoom"], 15.5, 10.5, 18, 12.5], filter: ["all", ["has", "name"], ["match", ["get", "class"], FOOD.concat(SEE, SHOP, BED, ["bank", "pharmacy", "hospital", "police", "post", "town_hall", "swimming", "sports_centre", "golf", "campsite", "spa"]), true, false], ["<=", ["get", "rank"], ["step", ["zoom"], 12, 16.5, 60, 17.3, 5000]]], layout: { "text-variable-anchor": ["top", "left", "right", "bottom"], "text-radial-offset": 0.7, "text-justify": "auto", "symbol-sort-key": ["get", "rank"], "text-optional": true }, color: pc }),
        lab("n-park", "poi", { min: 13, max: 15.5, size: 11, color: C.sight, filter: ["all", ["has", "name"], ["match", ["get", "class"], ["attraction", "museum", "castle", "park", "garden", "zoo", "aquarium", "stadium"], true, false], ["<=", ["get", "rank"], ["step", ["zoom"], 3, 14, 8, 15, 20]]], layout: { "symbol-sort-key": ["get", "rank"] } }),
        lab("n-peak", "mountain_peak", { min: 11, size: 11, color: C.green, filter: ["all", ["has", "name"], ["<=", ["get", "rank"], 3]] }),
        l("st-dot", "circle", "poi", { minzoom: 13, filter: ["all", ["match", ["get", "class"], ST2, true, false], ["match", ["get", "subclass"], ["station", "halt", "tram_stop", "subway"], true, false]], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 2.4, 17, 5], "circle-color": C.stat, "circle-stroke-color": C.halo, "circle-stroke-width": 1.5 } }),
        lab("n-station", "poi", { two: true, min: 13, font: FM, color: C.stat, size: ["interpolate", ["linear"], ["zoom"], 13, 10.5, 17, 13], filter: ["all", ["has", "name"], ["match", ["get", "class"], ST2, true, false], ["match", ["get", "subclass"], ["station", "halt", "subway"], true, false]], layout: { "text-anchor": "top", "text-offset": [0, 0.6], "symbol-sort-key": ["get", "rank"] } }),
        lab("n-aero", "aerodrome_label", { min: 9, font: FM, color: C.stat, size: 12, filter: ["has", "iata"] }),
        lab("n-hood", "place", { min: 12, max: 16.5, font: FM, color: C.soft, size: 12, filter: ["match", ["get", "class"], ["suburb", "quarter", "neighbourhood", "island", "islet"], true, false], layout: { "symbol-sort-key": ["get", "rank"] } }),
        lab("n-town", "place", { min: 8, max: 15, font: FM, size: ["interpolate", ["linear"], ["zoom"], 8, 11, 13, 14], filter: ["match", ["get", "class"], ["town", "village"], true, false], layout: { "symbol-sort-key": ["get", "rank"] } }),
        lab("n-city", "place", { two: true, min: 4, max: 13.5, font: FB, size: ["interpolate", ["linear"], ["zoom"], 4, 12, 11, 19], filter: ["==", ["get", "class"], "city"], layout: { "symbol-sort-key": ["get", "rank"] } }),
        lab("n-country", "place", { max: 7, font: FB, size: 13, filter: ["==", ["get", "class"], "country"] })
      ] };
  }
  function credit(bottom) {
    var p = document.createElement("p"); p.className = "tm-by"; if (bottom === "top") { p.style.top = "6px"; p.style.bottom = "auto"; } else p.style.bottom = bottom || "8px";
    p.innerHTML = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Data from OpenStreetMap</a>';
    return p;
  }
  var EMPTY = { type: "FeatureCollection", features: [] };
  /* o: {center, zoom, bounds: [[w, s], [e, n]], pad, dark, local, still, creditAt}. Resolves to a small handle around the map */
  function view(el, o) {
    return lib().then(function (M) {
      var map = new M.Map({ container: el, style: style(o.dark, o.local), center: o.center || [0, 0], zoom: o.zoom || 12, bounds: o.bounds || undefined, fitBoundsOptions: { padding: o.pad || 40, maxZoom: 15.5 },
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, minZoom: 2, maxZoom: 19, interactive: !o.still, fadeDuration: o.still ? 0 : 160,
        localIdeographFontFamily: "-apple-system, 'Hiragino Sans', sans-serif", canvasContextAttributes: { preserveDrawingBuffer: !!o.still, antialias: false }, refreshExpiredTiles: false, renderWorldCopies: false });
      if (!o.still) { map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); el.appendChild(credit(o.creditAt)); }
      map.on("error", function (e) { var m = e && e.error && e.error.message; if (!/not saved|tile \d|Failed to fetch|Load failed|NetworkError/i.test(m || "")) console.warn("map", m); });
      var ready = new Promise(function (res) { map.once("style.load", res); }), marks = [], me = null;
      var H = {
        map: map,
        route: function (pts, color) {
          return ready.then(function () {
            var fs = []; for (var j = 0; j + 1 < pts.length; j++) if (pts[j].lat !== pts[j + 1].lat || pts[j].lng !== pts[j + 1].lng) fs.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[pts[j].lng, pts[j].lat], [pts[j + 1].lng, pts[j + 1].lat]] } });
            var data = { type: "FeatureCollection", features: fs };
            if (map.getSource("rt")) { map.getSource("rt").setData(data); return; }
            if (!map.hasImage("arw")) map.addImage("arw", arrow(color), { pixelRatio: 2 });
            map.addSource("rt", { type: "geojson", data: data });
            map.addLayer({ id: "rt", type: "line", source: "rt", layout: { "line-cap": "round" }, paint: { "line-color": color, "line-width": o.still ? 2.5 : 3.5, "line-opacity": 0.85 } });
            map.addLayer({ id: "rt-a", type: "symbol", source: "rt", layout: { "symbol-placement": "line-center", "icon-image": "arw", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": o.still ? 0.8 : 1 } });
          });
        },
        pin: function (pos, node) {
          var w = document.createElement("div"); w.className = "tm-pin"; w.appendChild(node);
          var m = new M.Marker({ element: w, anchor: "center" }).setLngLat([pos.lng, pos.lat]).addTo(map); marks.push(m); return m;
        },
        clear: function () { marks.forEach(function (m) { m.remove(); }); marks = []; if (map.getSource("rt")) map.getSource("rt").setData(EMPTY); },
        me: function (pos, acc, node) {
          if (!me) me = new M.Marker({ element: (function () { var w = document.createElement("div"); w.className = "tm-pin"; w.appendChild(node); return w; })(), anchor: "center" }).setLngLat([pos.lng, pos.lat]).addTo(map); else me.setLngLat([pos.lng, pos.lat]);
          ready.then(function () {
            var c = []; for (var a = 0; a <= 48; a++) { var t = a / 48 * 2 * Math.PI, r = Math.min(acc || 0, 1500) / 1000; c.push([pos.lng + r / (111.32 * Math.cos(pos.lat * Math.PI / 180)) * Math.cos(t), pos.lat + r / 110.57 * Math.sin(t)]); }
            var data = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [c] } };
            if (map.getSource("acc")) map.getSource("acc").setData(data);
            else { map.addSource("acc", { type: "geojson", data: data }); map.addLayer({ id: "acc", type: "fill", source: "acc", paint: { "fill-color": "#1A73E8", "fill-opacity": 0.14 } }); }
          });
        },
        fit: function (pts, pad, still) {
          if (!pts.length) return;
          var b = new M.LngLatBounds(); pts.forEach(function (p) { b.extend([p.lng, p.lat]); });
          map.fitBounds(b, { padding: pad || 40, maxZoom: 15.5, duration: still ? 0 : 500 });
        },
        go: function (pos, z) { map.easeTo({ center: [pos.lng, pos.lat], zoom: Math.max(map.getZoom(), z || 0), duration: 450 }); },
        idle: function (ms) { return new Promise(function (res) { var t = setTimeout(res, ms || 8000); map.once("idle", function () { clearTimeout(t); res(); }); }); },
        remove: function () { try { map.remove(); } catch (e) { /* gone */ } }
      };
      return H;
    });
  }
  function arrow(color) {
    var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d");
    g.fillStyle = color; g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineJoin = "round"; g.beginPath(); g.moveTo(7, 6); g.lineTo(27, 16); g.lineTo(7, 26); g.closePath(); g.stroke(); g.fill();
    return g.getImageData(0, 0, 32, 32);
  }
  /* a still picture of the map for a card: {src, at(pos) -> {x, y} in %}. The live map is thrown away again */
  function still(o) {
    var box = document.createElement("div"); box.style.cssText = "position:fixed;left:-3000px;top:0;width:" + o.w + "px;height:" + o.h + "px;pointer-events:none"; document.body.appendChild(box);
    var oo = {}; for (var k in o) oo[k] = o[k]; oo.still = true;
    return view(box, oo).then(function (H) {
      return (o.route && o.route.length > 1 ? H.route(o.route, "#2F7FD8") : Promise.resolve()).then(function () { return H.idle(9000); }).then(function () {
        var src = H.map.getCanvas().toDataURL("image/jpeg", 0.86), spots = (o.spots || []).map(function (p) { var q = H.map.project([p.lng, p.lat]); return { x: q.x / o.w * 100, y: q.y / o.h * 100 }; });
        H.remove(); box.remove(); return { src: src, spots: spots };
      });
    }).catch(function (e) { box.remove(); throw e; });
  }

  window.TM = { save: save, verify: verify, tidy: tidy, find: find, view: view, still: still, lib: lib, km: km, tileList: tileList,
    state: function () { return ST; }, job: function () { return JOB; }, saved: function (code) { return !!(ST[code] && ST[code].ok); },
    on: function (f) { subs.push(f); }, credit: credit, _score: function (a, b) { return score(toks(a), toks(b)); }, _style: style, _names: namesOf };
})();
