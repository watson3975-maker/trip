/* Today (Dec 25 2026). Bob: "Come up with better more informative stuff for the today page, since the plan stuff is already
   on the page 2" and "Make it look nicer though". Today says what is worth doing right now, Plan stays the place to choose.
   Part 1, TD: the thinking (sun, sky colours, words about the weather, three places that fit right now). No screen and no network,
   so tools/td-test.mjs can try it for every hour of every day. Part 2, TDUI: the page.
   Nothing private belongs in this file: no place to sleep, no dates of the trip, no picks. */
(function (root) {
  "use strict";
  var RAD = Math.PI / 180;
  function z(n) { return ("0" + n).slice(-2); }
  function T(m) { m = Math.round(m); return z(Math.floor(m / 60) % 24) + ":" + z(((m % 60) + 60) % 60); }
  function hm(s) { var a = String(s).split(":"); return +a[0] * 60 + +a[1]; }
  function dayAdd(iso, n) { return new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
  function wd(iso) { return new Date(iso + "T12:00:00Z").getUTCDay(); }
  var DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  /* ---------- the sun: how high it stands (degrees) at a minute of the local day. off: minutes ahead of UTC ---------- */
  function sunAlt(iso, m, lat, lon, off) {
    var y = Date.parse(iso + "T00:00:00Z"), n = (y - Date.UTC(+iso.slice(0, 4), 0, 1)) / 864e5 + (m - off) / 1440;
    var g = 2 * Math.PI / 365 * (n - .5);
    var eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    var d = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    var ha = ((m + eq + 4 * lon - off) / 4 - 180) * RAD, la = lat * RAD;
    return Math.asin(Math.sin(la) * Math.sin(d) + Math.cos(la) * Math.cos(d) * Math.cos(ha)) / RAD;
  }
  function sunTimes(iso, lat, lon, off) { // [rise, set, highest]
    var up = null, down = null, top = -90, p = sunAlt(iso, 0, lat, lon, off);
    for (var m = 2; m <= 1440; m += 2) { var a = sunAlt(iso, m, lat, lon, off); if (p < -.833 && a >= -.833 && up == null) up = m; if (p >= -.833 && a < -.833) down = m; if (a > top) top = a; p = a; }
    return [up == null ? 360 : up, down == null ? 1080 : down, top];
  }
  function moonAge(ms) { var d = (ms / 864e5 - 10962.76) % 29.530588; return (d < 0 ? d + 29.530588 : d) / 29.530588; } // 0 new, .5 full

  /* ---------- the colours of the sky, the land and the sea for a height of the sun ---------- */
  var KEYS = [
    [50, "1C5FB4", "3B88D8", "A9D3EF", "86AEC8", "426C82", "5EA5D0", "1C5A94"],
    [20, "2265B6", "4990D8", "BCDAEB", "8DADC4", "43677E", "65A4CC", "1F5A90"],
    [9, "2B65AD", "6A9FD0", "F1DBB8", "9AA5B7", "465F79", "8FB0C4", "235688"],
    [4, "31599B", "8D9FBF", "FBC88D", "A48F9F", "434D6D", "D9AF94", "2B4D7E"],
    [.5, "324F8E", "98829E", "FB9F69", "8C6D86", "353B5D", "DD9579", "293E6E"],
    [-4, "253A78", "685487", "E87F63", "5A4B72", "242A4A", "A6697A", "1E2C5B"],
    [-9, "15234E", "353971", "87597E", "2D2F5B", "141A37", "484373", "111A3F"],
    [-14, "0A1433", "17224E", "32386B", "1C2447", "0C1228", "1E2954", "0A1030"],
    [-20, "060B1E", "0E1735", "1C2851", "151D3B", "080D1F", "141D41", "060B21"]
  ].map(function (k) { return [k[0]].concat(k.slice(1).map(function (c) { return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4), 16)]; })); });
  function mix(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  function css(c, a) { return a == null ? "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")" : "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + a + ")"; }
  function grey(c, f, dim) { var l = (c[0] * .3 + c[1] * .55 + c[2] * .15) * dim; return mix(c, [l * .93, l * 1.0, l * 1.09], f); }
  function sky(alt, cover, wet) { // cover 0 to 1, wet 0 to 1
    var i = 0, a, b, f, out; while (i < KEYS.length - 2 && alt < KEYS[i + 1][0]) i++;
    a = KEYS[i]; b = KEYS[i + 1]; f = Math.max(0, Math.min(1, (a[0] - alt) / (a[0] - b[0])));
    out = a.slice(1).map(function (c, n) { return mix(c, b[n + 1], f); });
    var g = Math.min(1, Math.pow(cover || 0, 1.6) * .82 + (wet || 0) * .2), dim = 1 - (wet || 0) * .16 - (cover || 0) * .03;
    return out.map(function (c, n) { return grey(c, n < 3 ? g : g * .7, n < 3 ? dim : dim * .97); });
  }

  /* ---------- the forecast ----------
     w.days[iso] = 24 hours of [temperature, feels like, wind, gusts, direction, chance of rain, code, cloud, uv]
     w.d[iso] = [code, max, min, chance of rain, sunrise, sunset, strongest wind] */
  function at(w, iso, m) {
    var d = w && w.days && w.days[iso]; if (!d) return null;
    var h = Math.max(0, Math.min(23.999, m / 60)), i = Math.floor(h), f = h - i, a = d[i], b = d[i + 1] || (w.days[dayAdd(iso, 1)] || [])[0] || a; if (!a) return null;
    function n(k) { return a[k] == null ? null : b[k] == null ? a[k] : a[k] + (b[k] - a[k]) * f; }
    var x = Math.sin(a[4] * RAD) * (1 - f) + Math.sin((b[4] || 0) * RAD) * f, y = Math.cos(a[4] * RAD) * (1 - f) + Math.cos((b[4] || 0) * RAD) * f;
    return { t: n(0), app: n(1) == null ? n(0) : n(1), w: n(2), g: n(3), dir: a[4] == null ? null : (Math.atan2(x, y) / RAD + 360) % 360, r: n(5) || 0, code: a[6], cl: (n(7) || 0) / 100, uv: n(8) || 0 };
  }
  /* the second forecast service (MET Norway) in the same shape. off: minutes ahead of UTC at the place */
  function fromMet(j, off, lat, lon) {
    var L = j.properties.timeseries, H = {}, o = { days: {}, d: {}, src: "MET Norway" }, i, k, iso, h;
    function code(s) { return !s ? null : /thunder/.test(s) ? 95 : /snow/.test(s) ? (/showers/.test(s) ? 85 : 73) : /sleet/.test(s) ? 67 : /rainshowers/.test(s) ? 80 : /heavyrain/.test(s) ? 65 : /lightrain/.test(s) ? 61 : /rain/.test(s) ? 63 : /^fog/.test(s) ? 45 : /^cloudy/.test(s) ? 3 : /^partly/.test(s) ? 2 : /^fair/.test(s) ? 1 : 0; }
    L.forEach(function (t) {
      var v = t.data.instant.details, n = t.data.next_1_hours || t.data.next_6_hours || {}, six = !t.data.next_1_hours, mm = (n.details || {}).precipitation_amount || 0, w = v.wind_speed * 3.6, T0 = v.air_temperature, app = T0 <= 10 && w > 5 ? 13.12 + .6215 * T0 - 11.37 * Math.pow(w, .16) + .3965 * T0 * Math.pow(w, .16) : T0;
      H[Math.round(Date.parse(t.time) / 36e5)] = [T0, app, w, null, v.wind_from_direction || 0, mm >= (six ? 3 : .8) ? 80 : mm >= (six ? .8 : .2) ? 60 : mm > 0 ? 35 : 5, code((n.summary || {}).symbol_code), v.cloud_area_fraction, null];
    });
    k = Object.keys(H).map(Number).sort(function (a, b) { return a - b; }); if (!k.length) return null;
    for (i = 0; i < k.length - 1; i++) for (h = k[i] + 1; h < k[i + 1]; h++) { var a = H[k[i]], b = H[k[i + 1]], f = (h - k[i]) / (k[i + 1] - k[i]); H[h] = a.map(function (x, q) { return x == null || b[q] == null ? x : q === 6 ? x : q === 4 ? x : x + (b[q] - x) * f; }); }
    Object.keys(H).forEach(function (q) { var m = +q * 60 + off, d = new Date(m * 6e4).toISOString(), y = d.slice(0, 10), x = H[q]; if (x[6] == null) x[6] = 2; (o.days[y] = o.days[y] || [])[+d.slice(11, 13)] = x.map(function (v) { return v == null ? null : Math.round(v * 10) / 10; }); });
    Object.keys(o.days).forEach(function (y) {
      var l = o.days[y], g = 0, first = null; for (i = 0; i < 24; i++) if (l[i]) { g++; if (!first) first = l[i]; } if (g < 5) { delete o.days[y]; return; } // the hours that are over stand like the first one that is known
      for (i = 0; i < 24; i++) l[i] = l[i] || l[i - 1] || first;
      var ts = l.map(function (x) { return x[0]; }), wet = l.slice(8, 21).filter(function (x) { return x[6] >= 51; }), s = sunTimes(y, lat, lon, off);
      o.d[y] = [wet.length > 2 ? wet[0][6] : l[14][6] >= 51 ? 3 : l[14][6], Math.max.apply(null, ts), Math.min.apply(null, ts), Math.max.apply(null, l.map(function (x) { return x[5]; })), s[0], s[1], Math.max.apply(null, l.map(function (x) { return x[2]; }))];
    });
    return o;
  }
  function kind(x) {
    var wetC = x.code >= 51;
    if (x.code >= 95) return "storm";
    if ((x.code >= 71 && x.code <= 77) || x.code === 85 || x.code === 86) return "snow";
    if ((wetC && x.r >= 45) || x.r >= 72) return "wet";
    if (x.w >= 50 || x.g >= 78) return "gale";
    if (x.w >= 34 || x.g >= 62) return "windy";
    if (x.app >= 33) return "hot";
    if (x.app <= 4) return "cold";
    if (x.code === 45 || x.code === 48) return "fog";
    if (x.w >= 22) return "fresh";
    return "fine";
  }
  var BAD = { storm: 5, wet: 4, gale: 4, snow: 3, windy: 3, hot: 2, cold: 1, fog: 1, fresh: .4, fine: 0 };
  function part(m, s) { return m < s[0] - 40 ? "night" : m < 720 ? "morning" : m < 1020 ? "afternoon" : m < s[1] + 40 ? "evening" : "night"; }
  var DIRN = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  function dirName(d) { return DIRN[Math.round(d / 45) % 8]; }
  var LATER = { storm: "Thunderstorms from ", wet: "Rain likely from ", gale: "Very windy from ", windy: "Gets windy from ", hot: "Hot from ", snow: "Snow from ", cold: "Cold from ", fog: "Foggy from " };
  var BETTER = { storm: "Calms down from ", wet: "Drier from ", gale: "Less wind from ", windy: "Calmer from ", hot: "Cooler from ", snow: "The snow stops around ", fog: "Clears up from " };
  function dayWords(w, iso) { // one day ahead in a few words
    var c = calm(w, iso), d = w.d[iso]; if (!d) return "";
    var t = Math.round(d[1]) + "°";
    if (!c) return t;
    if (c.wet != null) return t + (c.snow ? ", snow likely" : ", rain likely") + (c.wet > 660 ? " from " + T(c.wet) : "");
    if (c.wind != null) return t + ", windy" + (c.wind > 600 ? " from " + T(c.wind) : "");
    return t + (c.max >= 22 ? ", some wind" : ", light wind");
  }
  function calm(w, iso) { // the daytime of a day: when the wind or the rain starts, how strong it gets
    var d = w.days[iso]; if (!d) return null; var o = { wind: null, wet: null, max: 0, gust: 0, top: -99, sum: 0, n: 0, uv: 0, uvEnd: null, cl: 0 };
    for (var h = 8; h < 21; h++) { var x = d[h]; if (!x) continue; o.n++; o.sum += x[2]; o.cl += x[7] || 0; o.max = Math.max(o.max, x[2]); o.gust = Math.max(o.gust, x[3]); o.top = Math.max(o.top, x[1] == null ? x[0] : x[1]);
      if (o.wind == null && x[2] >= 34) o.wind = h * 60; if (o.wet == null && ((x[6] >= 51 && x[5] >= 45) || x[5] >= 72)) { o.wet = h * 60; o.snow = x[6] >= 71 && x[6] <= 77 || x[6] === 85 || x[6] === 86; } if ((x[8] || 0) > o.uv) o.uv = x[8]; if ((x[8] || 0) >= 6) o.uvEnd = (h + 1) * 60; }
    o.avg = o.n ? o.sum / o.n : 0; o.cl = o.n ? o.cl / o.n : 0; return o.n > 6 ? o : null;
  }
  function words(w, iso, m, s) { // one clear line: is now a good time to go out, and what changes
    var x = at(w, iso, m); if (!x) return null;
    var k = kind(x), p = part(m, s), night = p === "night", H, S = "", i, y, tw = dayAdd(iso, 1);
    if (k === "fine") H = night ? (x.app >= 15 ? "A calm, mild night" : "A calm, clear night") : x.app >= 17 && x.app <= 30 && x.r < 30 ? (x.cl < .7 ? "A great " : "A mild ") + p + " to be outside" : x.app < 11 ? "Cool but dry, wrap up warm" : "A good time to go out";
    else if (k === "fresh") H = night ? "A bit of wind tonight" : "Some wind, still good to go out";
    else H = { storm: "Thunderstorms, stay inside", snow: "Snow is falling", wet: x.code >= 51 ? "Rain, better indoors" : "Rain is likely now", gale: "Very windy, stay out of it", windy: night ? "A windy night" : "Windy out there", hot: "Hot, look for shade", cold: "Cold out there, wrap up", fog: "Foggy out there" }[k];
    if (k === "fine" && night && x.cl > .7 && x.app < 15) H = "A calm night";
    var end = Math.min(1439, m < s[1] ? Math.max(s[1] + 120, m + 240) : m + 180);
    for (i = Math.floor(m / 60) * 60 + 60; i <= end && i < 1440; i += 60) { // the first real change ahead
      y = kind(at(w, iso, i)); if (y === k) continue;
      if (BAD[y] >= BAD[k] + 1 && LATER[y]) { S = LATER[y] + T(i) + "."; break; }
      if (BAD[k] >= 2 && BAD[y] <= 1 && BETTER[k]) { S = BETTER[k] + T(i) + "."; break; }
    }
    if (!S) {
      if (m > s[1] - 20 || night && m > 720) { var dw = dayWords(w, tw); S = dw ? "Tomorrow " + dw + "." : ""; }
      else if (night) S = "The sun is up at " + T(s[0]) + ".";
      else if (m > s[1] - 150 && BAD[k] < 2) S = x.cl < .55 ? "The sunset should be clear." : "Clouds may hide the sunset.";
      else S = BAD[k] < 2 ? "It stays like this until sunset." : k === "windy" || k === "gale" ? "The wind stays until late." : "It stays like this today.";
    }
    return { h: H, s: S, k: k, x: x };
  }
  var SHORT = { storm: "Thunderstorms", wet: "Rain likely", gale: "Very windy", windy: "Windy", hot: "Hot", snow: "Snow", cold: "Cold", fog: "Foggy", fresh: "Some wind", fine: "Calm" };
  function shortWords(x) { var k = kind(x); return k === "fine" ? (x.app >= 26 ? "Warm and calm" : x.app >= 15 ? "Mild and calm" : "Cool and calm") : SHORT[k]; }

  /* ---------- three places that fit right now ----------
     Tries every place of the planner as the only stop, starting in a few minutes from where you are, and leaves out
     whatever would be closed, dark, too windy, too far or in need of a booking days ahead. */
  var AHEADBK = /ahead|online|lesson|guide|tour|class|often full|morning|check the date/i;
  function grp(CT, p) { return CT.FOOD[p.t] || (p.t === "markets" && p.meal) ? "food" : p.t === "night" || p.t === "wine" ? "drink" : p.in ? "in" : "out"; }
  function rnd(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; } return (h % 1000) / 1000; }
  function fits(CT, D, o) { // o: {date, m, sun, wx, base, limit, plan: tomorrow, skip: {id:1}}
    var out = [], hol = CT.HOL[o.date.slice(5)], base = o.base || { at: D.pts.city }; if (!base.a) base = { at: base.at, a: CT.nearArea(base.at) };
    D.places.forEach(function (p) {
      if (p.on || p.noride || p.lv > 3 || p.id === "table" || (o.skip && o.skip[p.id])) return;
      if (p.bk && AHEADBK.test(p.bk) && !(CT.FOOD[p.t] && p.lv < 3)) return;
      var l = CT.leg(base, p, o.m), start = o.m + (o.plan ? 0 : 10 + l.min); if (l.min > 70 && start > 630) return; if (l.min > 45 && start > 840) return;
      if (p.m > 200 && start > 600) return;
      var c = { date: o.date, start: start, sun: o.sun, wx: o.wx, base: base }; if (o.limit) c.limit = o.limit;
      var r = CT.build({ picks: [p.id], start: start }, c), v = r.stops[0]; if (!v || r.shut.length) return;
      if (v.f.some(function (f) { return f !== "nosunset" || p.set; })) return;
      var sunset = !!p.set && v.e >= o.sun[1] - 30 && v.s <= o.sun[1] - 5 && v.s >= o.sun[1] - 125, wait = v.s - start;
      if (wait > (sunset ? 100 : 45)) return;
      if (o.limit && r.back > o.limit.at) return;
      if (r.back > 1425) return;
      if (p.crime && (v.e > o.sun[1] - 100 || v.s < o.sun[0] + 45)) return;
      if (p.lonely && v.e > 1080) return;
      if (p.t === "breakfast" && v.s > 660) return; if (p.t === "lunch" && (v.s < 675 || v.s > 890)) return; if (p.t === "dinner" && (v.s < 1035 || v.s > 1270)) return; if (p.t === "night" && v.s < 990) return;
      if (p.t === "wine" && v.s < 640) return;
      if (hol && p.quietSun) return; if (wd(o.date) === 0 && p.quietSun) return;
      if (p.t === "beaches" && v.x && (v.x.t < 21 || v.s > o.sun[1] - 60 && !sunset)) return;
      if (p.t === "areas" && v.s > o.sun[1] - 20 && !/^(waterfront|bree|kloof)$/.test(p.id)) return;
      if (p.t === "nature" && v.s > o.sun[1] - 75) return;
      var x = v.x, g = grp(CT, p), rough = x && (x.w >= 34 || x.r >= 50 || x.t >= 33), sc = v.c + l.min * .95 + p.lv * 5 + (p.bk ? 9 : 0) + (p.p[4] === "x" ? g === "food" ? 12 : 26 : p.p[4] ? 6 : 0) + (p.nohrs ? 22 : 0) + rnd(p.id + o.date + Math.floor(o.m / 120)) * (g === "food" ? 44 : 32);
      if (sunset) sc -= 46; if (g === "in") sc += rough ? -26 : 20; if (rough && p.shelter) sc -= 18; if (p.t === "beaches" && x && x.w < 24 && x.t >= 24) sc -= 14; if (p.id === "timeout" || p.id === "mojo") sc += 14;
      out.push({ id: p.id, p: p, v: v, l: l, g: g, sc: sc, sunset: sunset, leave: v.s - l.min, rough: !!rough, back: r.back, wait: wait });
    });
    return out.sort(function (a, b) { return a.sc - b.sc; });
  }
  function three(l, o) { // one good reason to go out, one for the appetite, one that is different again
    var out = [], hungry = o.m > 990 || o.m < 600 || (o.m > 660 && o.m < 850);
    function take(f) { var i, c; for (i = 0; i < l.length; i++) { c = l[i]; if (out.some(function (q) { return q.id === c.id || q.sunset && c.sunset; }) || !f(c)) continue; out.push(c); return true; } return false; }
    function fresh(c) { return !out.some(function (q) { return q.p.t === c.p.t; }); }
    function other(c) { return fresh(c) && !out.some(function (q) { return q.g === c.g && c.g !== "out" || q.p.a === c.p.a && q.p.k === c.p.k; }); }
    take(function (c) { return c.g !== "food" && c.p.p[4] !== "x"; }) || take(function (c) { return c.p.p[4] !== "x"; }) || take(function () { return true; });
    if (hungry) take(function (c) { return c.g === "food" && fresh(c); }) || take(function (c) { return c.g === "drink" && fresh(c); });
    while (out.length < 3 && (take(other) || take(fresh) || take(function () { return true; }))) { /* next */ }
    return out;
  }
  function why(CT, c, o) { // [icon, the reason to go now]
    var p = c.p, v = c.v, x = v.x, w = CT.hours(p, o.date), close = w ? w[w.length - 1][1] : 1440;
    w && w.forEach(function (q) { if (v.s >= q[0] && v.s < q[1]) close = q[1]; });
    if (c.sunset) return ["sun", (o.m >= c.leave - 5 ? "Leave now for the sunset" : "Leave by " + T(c.leave) + " for the sunset")];
    if (c.g === "food") return ["fork", v.role === "b" ? "Good for breakfast" : v.role === "l" ? "Good for lunch" : v.role === "d" ? "Good for dinner" : "Open until " + (close >= 1425 ? "late" : T(close))];
    if (c.rough && p.in) return ["home", x && x.r >= 50 ? "Out of the rain" : x && x.w >= 34 ? "Out of the wind" : "Out of the heat"];
    if (c.rough && p.shelter) return ["leaf", x && x.w >= 34 ? "Out of the wind" : "Shade and trees"];
    if (p.t === "beaches" && x && x.w < 24) return ["waves", Math.round(x.t) + "° and light wind"];
    if (close < 1425 && close - v.s < 170) return ["clock", "Open until " + T(close)];
    if (p.t === "hikes" && v.s < 600) return ["mountain", "Before the heat"];
    if (p.t === "night") return ["moon", close >= 1425 ? "Open until late" : "Open until " + T(close)];
    if (p.shelter && x && x.w >= 24) return ["leaf", "Out of the wind"];
    if (c.l.mode === "walk") return ["walk", "You can walk there"];
    if (p.out && x && x.w < 22 && x.r < 25) return ["sun", "Good weather for it"];
    return ["clock", close >= 1425 ? "Open until late" : "Open until " + T(close)];
  }

  root.TD = { fromMet: fromMet, T: T, hm: hm, dayAdd: dayAdd, wd: wd, DAYN: DAYN, sunAlt: sunAlt, sunTimes: sunTimes, moonAge: moonAge, sky: sky, mix: mix, css: css, at: at, kind: kind, words: words, shortWords: shortWords, dayWords: dayWords, calm: calm, dirName: dirName, part: part, fits: fits, three: three, why: why, grp: grp, rnd: rnd, BAD: BAD };
  if (typeof module !== "undefined") module.exports = root.TD;
})(typeof window !== "undefined" ? window : globalThis);

/* =====================================================================
   Part 2: the page
   ===================================================================== */
(function () {
  "use strict";
  /* ---------- what is on in Cape Town. Every line read at the organiser's own page on 25 Dec 2026 ----------
     [on: [[day, from, to, what]], price, picture as in ct-data.js (file, folder, author, licence, kind, width, ratio); kind x: an example, n: from close by] */
  var EV = [
    { id: "goldfish", t: "night", n: "Goldfish Outdoor", at: "Green Point Cricket Club", l: "Sunset dance music on the lawns, with Table Mountain behind the stage", on: [["2026-12-26", "15:00", "22:00"]], c: "From about R600",
      d: "Two musicians from Cape Town who play sax, flute and bass live over house beats. They are at their best outdoors when the sun goes down, and this is their home crowd. All ages can come.", tip: "Bring a blanket and sunscreen, the first hours are in full sun. Uber pick-up gets slow after 21:30, so walk a block away from the gate.",
      u: "https://musicpeople.howler.co.za/events/goldfish-outdoor-all-ages-26-december-2026-cape-town-b2ad", q: "Green Point Cricket Club, Vlei Road, Cape Town", p: ["Goldfish band.jpg", "c6", "warrenski", "CC BY-SA 2.0", "", 1690, 1.5] },
    { id: "takestage", t: "culture", n: "Take the Stage: Leonie Le Roux", at: "V&A Waterfront Amphitheatre", l: "Free live music by the harbour", on: [["2026-12-26", "18:00", "19:00"]], c: "Free",
      d: "An hour of live songs in the open amphitheatre by the water. Sit on the steps, watch the seals and the boats, then stay for dinner around the corner.", tip: "No ticket needed. Come 15 minutes early for a place in the shade.",
      u: "https://www.waterfront.co.za/events/take-the-stage-presents-leonie-le-roux/", ul: "About the show", q: "V&A Waterfront Amphitheatre, Cape Town", p: ["Cape Town (ZA), Waterfront, Clock Tower -- 2024 -- 3036.jpg", "ea", "Dietmar Rabich", "CC BY-SA 4.0", "n", 6720, 1.5] },
    { id: "galileo", t: "culture", n: "Open air cinema", at: "Kirstenbosch Garden, Gate 2", l: "A film under the stars below the mountain", on: [["2026-12-26", "20:30", "22:15", "Elf"], ["2026-12-28", "20:30", "22:30", "E.T."], ["2026-12-29", "20:30", "22:10", "500 Days of Summer"], ["2027-01-01", "20:30", "22:20", "Enchanted"], ["2027-01-02", "20:30", "22:50", "Project Hail Mary"]], c: "From R155",
      d: "The Galileo puts a big screen on the lawn of the botanical garden. You bring a picnic, find a spot on the grass and the film starts when it is dark.", tip: "Doors open at 18:00, on Saturdays at 17:00. Bring a warm layer, the lawn gets cold. 30 December is sold out.",
      u: "https://www.webtickets.co.za/v2/event.aspx?itemid=1600185548", q: "Kirstenbosch National Botanical Garden, Cape Town", p: ["Villemanoche-FR-89-cinéma plein air 2018-a5.jpg", "da", "François Goglins", "CC BY-SA 4.0", "x", 4032, 1.33] },
    { id: "ozcf", place: "ozcf", t: "markets", n: "Oranjezicht City Farm Market", at: "Granger Bay, Waterfront", l: "Breakfast, oysters and fruit by the sea", on: [["2026-12-26", "08:00", "14:30"], ["2026-12-27", "08:30", "14:30"], ["2026-12-30", "16:00", "21:30", "Night market"], ["2027-01-02", "08:00", "14:30"], ["2027-01-03", "08:30", "14:30"]], c: "Free to walk in" },
    { id: "lira", t: "culture", n: "Lira at Kirstenbosch", at: "Kirstenbosch Garden", l: "Afro soul on the lawn at sunset, with a picnic", on: [["2026-12-27", "17:15", "19:00"]], c: "R260 to R370",
      d: "One of the great voices of South Africa sings at the summer sunset concerts. You sit on the grass with your picnic and the mountain turns gold behind the stage.", tip: "Gates open at 16:00 and the best spots go first. No alcohol is sold inside, but the picnic is yours to bring.",
      u: "https://www.webtickets.co.za/v2/event.aspx?itemid=1604842640", q: "Kirstenbosch National Botanical Garden, Cape Town", p: ["Kirstenbosch Concert Fans.jpg", "46", "EGilham", "CC BY-SA 4.0", "", 6000, 1.5] },
    { id: "els", t: "night", n: "Everybody Loves Sundays", at: "Colorbox Studios, Paarden Eiland", l: "Deep house and afro house from lunch until late", on: [["2026-12-27", "13:00", "22:00"]], c: "From R149",
      d: "A Sunday day party in an old industrial hall: deep and afro house, food stands and a crowd that dresses up for it.", tip: "It is an industrial area, so take an Uber to the door and wait inside for the one back.",
      u: "https://www.quicket.co.za/events/398479-everybody-loves-sundays-cpt-27-december/", q: "Colorbox Studios, 3 Industry Street, Paarden Eiland, Cape Town", p: ["Put your hands in the air (Unsplash).jpg", "60", "Arkady Lifshits", "CC0", "x", 6000, 1.5] },
    { id: "micasa", t: "night", n: "Mi Casa, Liquideep and Oskido", at: "Cabo Beach Club, Waterfront", l: "South African house stars on the sand", on: [["2026-12-27", "16:00", "26:00"]], c: "About R550", age: "No under 18s",
      d: "Three big names of South African house on one evening, on the beach club next to the harbour. Live sax and singing, not only a DJ.", tip: "Bring your ID. The music goes until 02:00, the best hours are after sunset.",
      u: "https://ag.howler.co.za/events/liquideep-mi-casa-oskido-27-december-2026-dda9/", q: "Cabo Beach Club, V&A Waterfront, Cape Town", p: ["Beach-Please-2022-crowd-stage-lights-night-performance.jpg", "85", "PinkBeachPlanet", "CC BY-SA 4.0", "x", 6016, 1.5] },
    { id: "block", t: "night", n: "The Block Party", at: "9 Albertus Street, District Six", l: "Dancehall, soca, jerk food and rum in the street", on: [["2026-12-29", "14:00", "24:00"]], c: "From R200",
      d: "A Caribbean street party in the middle of town: bashment, dancehall and soca, with jerk chicken and rum punch. Easy to drop in for a few hours.", tip: "Go in the afternoon, when it is relaxed. Take an Uber both ways after dark.",
      u: "https://www.quicket.co.za/events/405806-the-block-party-cape-town/", q: "9 Albertus Street, District Six, Cape Town", p: ["Silhouettes against pale stage smoke (Unsplash).jpg", "8c", "Daniel Ebersole", "CC0", "x", 1544, 1.51] },
    { id: "piano", t: "night", n: "Piano People", at: "Cabo Beach Club, Waterfront", l: "Amapiano, the sound of South Africa, on the beach", on: [["2026-12-30", "16:00", "26:00"]], c: "Check the price", age: "No under 18s",
      d: "Amapiano is slow, deep house with rolling basslines, born in the townships around Johannesburg. This is one of its biggest parties, right on the sand.", tip: "Ticket prices went up more than once, so check the page before you plan it. Bring your ID.",
      u: "https://pianopeople.howler.co.za/events/piano-people-cape-town-2026-105f", q: "Cabo Beach Club, V&A Waterfront, Cape Town", p: ["Dance party at night, DJ, Gili Trawangan (island), Indonesia.jpg", "e0", "Vyacheslav Argenberg", "CC BY 4.0", "x", 4032, 1.5] },
    { id: "groovy", t: "night", n: "Sexy Groovy Love", at: "Grand Africa Café and Beach", l: "New Year's Day house party with your feet in the sand", on: [["2027-01-01", "14:00", "26:00"]], c: "Price on the page",
      d: "An easy way to start the year: house music on the private beach by the harbour, long lunch tables and a sunset over the water.", tip: "The page did not show a price yet. Come for the afternoon if you had a long night.",
      u: "https://www.waterfront.co.za/events/sexy-groovy-love-new-years-day-2027/", ul: "About the party", q: "Grand Africa Café & Beach, Granger Bay, Cape Town", p: ["Night beach party by DJ Martin Landers, Twilight, Popovka Beach, Crimea.jpg", "7b", "Vyacheslav Argenberg", "CC BY 4.0", "x", 6000, 1.5] },
    { id: "wav", t: "night", n: "WAV Festival", at: "Green Point Track", l: "R&B in the open air with Ty Dolla $ign and Kwn", on: [["2027-01-02", "12:00", "23:00"]], c: "From R849", age: "18 and over",
      d: "A full day of R&B next to the stadium, with Ty Dolla $ign from Los Angeles and Kwn from London on the main stage.", tip: "The big names play in the evening. Bring your ID.",
      u: "https://wavglobal.howler.co.za/wavct", q: "Green Point Track, Cape Town", p: ["TyDolla, Wiz and Chevy of TaylorGang.jpg", "8e", "Carl Pocket", "CC BY-SA 2.0", "", 4402, 1.57] },
    { id: "oliver", t: "culture", n: "Oliver!", at: "Artscape Opera House", l: "The big musical of the summer", on: [["2026-12-29", "19:30", "22:10"], ["2026-12-30", "19:30", "22:10"], ["2027-01-01", "19:30", "22:10"], ["2027-01-02", "19:30", "22:10"]], c: "R220 to R620",
      d: "The London classic about the boy who asks for more, with a full cast and orchestra. It plays until 17 January.", tip: "Most evenings start at 19:30, but check the time of your day on the page.",
      u: "https://www.artscape.co.za/event/oliver-cpt/", ul: "Dates and tickets", q: "Artscape Theatre Centre, Cape Town", p: ["Kirstenbosch Gardens Concert Stage-58.jpg", "59", "Lantus", "CC BY-SA 3.0", "x", 3520, 3.55], hide: 1 },
    { id: "simphiwe", t: "culture", n: "Simphiwe Dana at Kirstenbosch", at: "Kirstenbosch Garden", l: "The last sunset concert of the holidays", on: [["2027-01-03", "17:15", "19:00"]], c: "R260 to R370",
      d: "Simphiwe Dana and Selaelo Selota share the evening at the summer sunset concerts.", tip: "Gates open at 16:00. Bring a picnic and a warm layer.",
      u: "https://www.webtickets.co.za/", q: "Kirstenbosch National Botanical Garden, Cape Town", p: ["Kirstenbosch Concert Fans.jpg", "46", "EGilham", "CC BY-SA 4.0", "", 6000, 1.5] }
  ];
  /* public holidays where the app travels: [name, what it changes] */
  var HOLS = {
    ZA: { "12-25": "Christmas Day", "12-26": "Day of Goodwill", "01-01": "New Year's Day" }, CH: { "12-25": "Christmas Day", "12-26": "St Stephen's Day", "01-01": "New Year's Day", "01-02": "Berchtold's Day" },
    IT: { "12-25": "Christmas Day", "12-26": "St Stephen's Day", "01-01": "New Year's Day", "01-06": "Epiphany" }, DE: { "12-25": "Christmas Day", "12-26": "Second Christmas Day", "01-01": "New Year's Day", "01-06": "Epiphany" },
    GB: { "12-25": "Christmas Day", "12-26": "Boxing Day", "01-01": "New Year's Day" }, ID: { "12-25": "Christmas Day", "01-01": "New Year's Day" }, VN: { "01-01": "New Year's Day" }
  };
  var LAND_OF = { CPT: "ZA", GRJ: "ZA", HDS: "ZA", SAF: "ZA", JNB: "ZA", ZRH: "CH", MIL: "IT", STR: "DE", LON: "GB", DPS: "ID", HAN: "VN", SGN: "VN" };

  /* ---------- the land you see: one drawing for each kind of place. 400 wide, the ground at 100 ---------- */
  function towers(l, y) { return l.map(function (b) { return "M" + b[0] + " " + (y || 100) + "V" + b[2] + "h" + b[1] + "V" + (y || 100) + "z"; }).join(""); }
  function palm(x, y, k) { // a palm that leans a little
    var s = k || 1; function q(a, b) { return (x + a * s).toFixed(1) + " " + (y + b * s).toFixed(1); }
    var t = [x + 5 * s, y - 34 * s], f = [[-15, -5, -20, 5], [-11, -12, -21, -8], [-3, -15, -8, -18], [6, -14, 13, -16], [13, -9, 22, -3], [12, -2, 17, 9], [-8, 1, -12, 12]];
    return "M" + q(-1.2, 0) + "C" + q(0, -12) + " " + q(1.5, -24) + " " + q(4.2, -34) + "l" + (1.8 * s) + " .2C" + q(4, -24) + " " + q(2.6, -12) + " " + q(1.6, 0) + "z" +
      f.map(function (a) { return "M" + t[0].toFixed(1) + " " + t[1].toFixed(1) + "q" + (a[0] * s * .6).toFixed(1) + " " + ((a[1] - 3) * s * .8).toFixed(1) + " " + (a[2] * s * .8).toFixed(1) + " " + (a[3] * s * .8).toFixed(1) + "q" + (-a[2] * s * .3).toFixed(1) + " " + (-Math.abs(a[3]) * s * .25 - 3 * s).toFixed(1) + " " + (-a[2] * s * .8).toFixed(1) + " " + (-a[3] * s * .8).toFixed(1) + "z"; }).join("");
  }
  function acacia(x, y, k) { var s = k || 1; function n(v) { return (v * s).toFixed(1); } return "M" + x + " " + y + "l" + n(1.2) + " " + n(-15) + "l" + n(-9) + " " + n(-7) + "h" + n(3) + "l" + n(7) + " " + n(4) + "l" + n(1) + " " + n(-5) + "h" + n(2) + "l" + n(.6) + " " + n(5) + "l" + n(8) + " " + n(-4.500) + "h" + n(3) + "l" + n(-10) + " " + n(8) + "l" + n(-1) + " " + n(14.500) + "z" + "M" + (x - 21 * s).toFixed(1) + " " + (y - 21 * s).toFixed(1) + "q" + n(4) + " " + n(-7) + " " + n(14) + " " + n(-8) + "q" + n(11) + " " + n(-5) + " " + n(20) + " " + n(.5) + "q" + n(9) + " " + n(1.500) + " " + n(12) + " " + n(7.500) + "q" + n(-22) + " " + n(-3) + " " + n(-46) + " 0z"; }
  var LAND = {
    cape: { back: "M0 100V84C16 79 30 82 46 77 60 73 72 79 88 82L120 88 300 90C330 88 352 85 372 86 384 86 392 88 400 90V100z",
      front: "M0 100V94C14 92 24 87 34 79 42 72 50 66 57 57 63 50 68 46 74 40L80 33 86 28.500 91 27 96 31 101 38 107 46 113 52 119 53 124 49 128 41 132 32 137 26.500 147 24.500 158 25.500 171 23.800 185 24.600 196 23.900 201 27.200 205 24.400 219 23.600 233 24.700 246 24 254 25.500 259 31 262 39 267 50 274 61 283 71 291 77 299 75 306 68.500 312 58.500 317 50 321 45.500 325 44.500 329 47.500 334 55.500 340 64 348 70.500C358 73 366 72.500 374 76.500 384 82 392 90 400 95V100z",
      cut: "M147 28C146 36 143 43 139 50M158 28C158 37 156 44 153 53M171 27C171 36 171 45 169 55M186 28C186 38 187 46 187 56M201 29C202 39 204 47 206 57M219 27C220 37 223 46 226 55M234 28C236 37 240 45 244 53M246 28C249 36 253 43 258 51M86 31C84 40 80 48 74 56M93 31C95 40 97 47 97 56M322 48C320 55 317 61 313 68M327 49C328 56 330 62 334 68",
      cloth: "M126 30C140 14 160 19 178 14 200 9 222 17 240 15 252 14 262 21 264 30 262 42 257 47 252 42 247 36 240 41 232 38 220 34 210 42 200 37 190 32 180 41 168 37 156 33 146 42 138 38 132 36 124 37 126 30z", south: 1, sea: 1, k: .68, lights: [[8, 392, 92, 99, 84]] },
    ridge: { back: "M0 100V62L18 50 31 57 47 40 62 53 78 44 92 57 111 38 126 50 139 34 154 47 170 39 186 54 205 42 221 55 240 45 258 58 279 47 296 60 318 52 339 65 361 58 380 68 400 63V100z", front: "M0 100V84C30 74 58 80 84 85 118 91 146 80 182 82 220 84 246 91 282 86 318 80 350 78 400 88V100z", sea: 1, south: 1, lights: [[20, 380, 86, 98, 26]] },
    bush: { back: "M0 100V84C50 79 96 82 150 80 214 78 268 83 330 79 360 77 384 80 400 79V100z", front: "M0 100V93C60 90 120 94 190 91 260 88 330 93 400 90V100z" + acacia(74, 94, 1.5) + acacia(312, 92, 1.05) + acacia(352, 93, .6) + acacia(196, 92, .5) + acacia(20, 95, .55), sea: 0, south: 1, lights: [] },
    alps: { back: "M0 100V58L16 49 30 55 47 36 58 44 74 27 88 40 101 33 118 49 136 38 151 46 169 24 184 35 199 29 217 46 236 37 252 48 270 31 286 42 303 35 322 50 344 41 362 52 381 45 400 55V100z", snow: "M47 36L39 46 46 43 50 47 58 44zM74 27L62 39 70 37 76 43 82 37 88 40zM169 24L157 38 165 35 171 43 177 35 184 35zM199 29L189 40 197 38 203 43 209 38zM270 31L259 42 267 40 273 47 279 40 286 42zM303 35L294 44 302 42 308 47 313 43zM101 33L93 42 101 40 107 45zM236 37L229 45 236 43 242 47z", k: .62,
      front: "M0 100V82C26 74 60 78 90 82L112 85" + "L116 85V79h5v-3h4v3h5v5L150 83V62l1.500-4.500q.3-4 3.500-6 3.200 2 3.500 6l1.500 4.500V82h5V62l1.500-4.500q.3-4 3.500-6 3.200 2 3.500 6l1.500 4.500V83L198 84V80l5-4 5 4v3L226 83V66l3.500-15L233 66v17L262 84c40-6 92-10 138-3V100z", sea: 1, lights: [[96, 290, 86, 97, 46]] },
    city: { back: towers([[0, 22, 74], [20, 16, 66], [38, 22, 78], [62, 14, 60], [78, 24, 72], [104, 12, 54], [118, 20, 70], [142, 26, 76], [170, 12, 48], [184, 18, 64], [206, 24, 74], [232, 14, 58], [248, 22, 70], [272, 12, 50], [288, 24, 72], [314, 16, 62], [332, 22, 76], [356, 14, 60], [372, 28, 72]]), front: towers([[0, 30, 86], [28, 20, 80], [50, 32, 88], [86, 22, 82], [112, 34, 90], [150, 24, 84], [178, 32, 88], [214, 20, 80], [238, 36, 90], [278, 24, 83], [306, 34, 88], [344, 22, 81], [368, 32, 88]]) + "M171 60l4-16 4 16zM274 56l3-12 3 12z", sea: 0, lights: [[4, 396, 60, 98, 80]] },
    isle: { back: "M0 100V88C40 84 72 80 104 68 128 59 146 47 162 36L170 32 178 34 186 31 196 39C212 52 232 64 262 73 306 84 352 84 400 88V100z", front: "M0 100V92C22 88 48 90 70 95L330 96C352 91 378 89 400 91V100z" + palm(26, 94, 1.55) + palm(50, 95, 1.05) + palm(356, 93, 1.3) + palm(384, 94, 1.75) + "M300 97V84h-5l7-4V74h-4l6-3.500V65h-3l4.500-3V57l1-4 1 4v5l4.500 3h-3v5.500L315 74h-4v6l7 4h-5V97z", sea: 1, south: 1, lights: [[70, 330, 90, 98, 26]] },
    karst: { back: "M0 100V70C6 52 14 46 24 48 34 50 36 66 44 74 50 58 58 42 70 42 82 42 86 60 92 78L112 84C116 62 124 50 134 52 144 54 146 72 152 82L206 86C210 60 218 38 232 38 246 38 250 62 256 80 262 66 268 58 278 60 288 62 290 76 296 84L336 86C340 66 348 54 360 54 374 54 378 72 384 80 390 74 396 72 400 72V100z", front: "M0 100V88C10 82 18 84 28 92L148 96C152 78 160 66 172 66 184 66 190 80 196 95L300 96C304 84 312 76 322 77 334 78 338 88 344 95L400 94V100z", sea: 1, lights: [[30, 150, 93, 99, 10], [200, 300, 94, 99, 8]] },
    gulf: { back: towers([[120, 9, 50], [134, 12, 62], [152, 8, 44], [166, 14, 66], [186, 10, 38], [202, 12, 58], [220, 9, 48], [236, 14, 64], [256, 10, 54], [272, 14, 70]]) + "M186 38l5-14 5 14zM220 48l4.500-10 4.500 10z", front: "M0 100V88C60 78 104 92 160 90 220 87 270 94 320 86 352 81 380 84 400 88V100z", sea: 0, lights: [[118, 288, 52, 88, 40]] },
    bridge: { back: towers([[230, 10, 56], [243, 14, 48], [260, 9, 40], [272, 16, 58], [291, 11, 46], [305, 14, 60], [322, 10, 52], [336, 18, 68], [358, 14, 62]]), front: "M0 100V90C20 87 34 88 44 88V74h7v13H60C84 58 116 48 142 48 168 48 200 58 224 87H233V74h7v14L268 91C270 78 280 70 290 69 290 78 288 86 284 91H288C292 78 302 70 312 70 311 80 308 87 304 91H309C314 82 322 76 331 77 329 84 326 88 322 92L400 93V100zM68 87H216C194 62 168 53 142 53 116 53 90 62 68 87z", sea: 1, south: 1, lights: [[226, 376, 50, 90, 40]] }
  };
  var SCENE = { CPT: "cape", GRJ: "ridge", HDS: "bush", SAF: "bush", JNB: "city", ZRH: "alps", STR: "ridge", LON: "city", MIL: "city", AUH: "gulf", DOH: "gulf", DPS: "isle", HAN: "karst", SGN: "city", SYD: "bridge", SEL: "city", ICN: "city", OSA: "city", KYO: "ridge", TYO: "city" };

  window.TDUI = function (A) {
    var h = A.h, S = A.S, TD = window.TD, CT = window.CT, D = window.CTD, IC = A.ICONS, T = TD.T;
    var CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches), SPRING = "cubic-bezier(.3,1.22,.42,1)";
    var NS = "http://www.w3.org/2000/svg", WX3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var I = { tdarrow: '<path d="M12 20V4.500M5.500 11 12 4.500 18.500 11"/>', tddrop: '<path d="M12 3.500c3.500 4.200 6 7.300 6 10.500a6 6 0 0 1-12 0c0-3.200 2.500-6.300 6-10.500z"/>', tdmix: '<path d="M3.500 7h3.200c4 0 5.300 10 9.300 10h4M17 13.500l3.500 3.500-3.500 3.500M3.500 17h3.200c1.400 0 2.500-1.200 3.400-2.800M13 9.800C13.900 8.200 15 7 16 7h4.500M17 3.500 20.500 7 17 10.500"/>', tdparty: '<path d="M4 20.500 8.500 8l7.500 7.500zM14 4.500c1 1.500.5 3-.5 4M19.500 10c-1.500-1-3-.5-4 .5M18 4.500l-1.500 2M20.500 15h-2"/>', tdset: '<path d="M3 18.500h18M6.500 18.500a5.500 5.500 0 0 1 11 0M12 4v5M9.500 7 12 9.500 14.500 7M4.500 11.500l1.500 1.300M19.500 11.500 18 12.800"/>', tdrise: '<path d="M3 18.500h18M6.500 18.500a5.500 5.500 0 0 1 11 0M12 9.500v-5M9.500 7 12 4.500 14.500 7M4.500 11.500l1.500 1.300M19.500 11.500 18 12.800"/>' };
    Object.keys(I).forEach(function (k) { IC[k] = I[k]; });
    function ic(n, c) { return A.ic(IC[n] ? n : "ct" + n, c); }
    function kit() { var c = A.ctu(); return c && c.kit; }
    function svg(html, cls, box) { var s = document.createElementNS(NS, "svg"); s.setAttribute("class", cls || ""); if (box) s.setAttribute("viewBox", box); s.setAttribute("aria-hidden", "true"); s.innerHTML = html; return s; }
    function isoNow() { return A.toIso(A.today()); }

    /* ---------- the clock of the place you are in ---------- */
    var FM = {};
    function local(tz) {
      var n = A.nowDate(); if (!tz) return { iso: isoNow(), m: n.getHours() * 60 + n.getMinutes(), off: -n.getTimezoneOffset() };
      try {
        var f = FM[tz] || (FM[tz] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })), o = {};
        f.formatToParts(n).forEach(function (x) { o[x.type] = x.value; });
        var u = Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute);
        return { iso: o.year + "-" + o.month + "-" + o.day, m: +o.hour * 60 + +o.minute, off: Math.round((u - n.getTime()) / 60000 / 15) * 15 };
      } catch (e) { return local(null); }
    }

    /* ---------- the forecast hour by hour, one small file for each city, kept for when there is no signal ---------- */
    var W = A.lsGet("wt-sky", null) || {}, BUSY = {}, TRY = {};
    var SEED = null;
    function wx(code) { // until the first answer is there, Cape Town starts with what the planner already saved on this phone
      if (W[code]) return W[code]; if (code !== "CPT") return null; var K = kit(), c = K && K.wx && K.wx(); if (!c || !c.z || !c.z.city || Date.now() - c.at > 48 * 36e5) return null;
      if (SEED && SEED.at === c.at) return SEED; SEED = { at: c.at, days: {}, d: {}, src: "Open-Meteo" };
      Object.keys(c.z.city).forEach(function (y) { var l = c.z.city[y]; if (!l || l.length < 24 || !l[12]) return; var t = l.map(function (x) { return x[0]; }), r = Math.max.apply(null, l.map(function (x) { return x[3]; })), s = c.sun[y] || TD.sunTimes(y, -33.92, 18.42, 120);
        SEED.days[y] = l.map(function (x) { return [x[0], x[0], x[1], x[2], null, x[3], x[3] >= 60 ? 61 : x[3] >= 30 ? 3 : 1, x[3] >= 30 ? 80 : 20, null]; }); SEED.d[y] = [r >= 60 ? 61 : r >= 30 ? 3 : 1, Math.max.apply(null, t), Math.min.apply(null, t), r, s[0], s[1], Math.max.apply(null, l.map(function (x) { return x[1]; }))]; });
      return SEED;
    }
    var FAILED = {};
    function keep(code, o) { delete FAILED[code]; W[code] = o; Object.keys(W).forEach(function (c) { if (Date.now() - W[c].at > 20 * 864e5) delete W[c]; }); A.lsSet("wt-sky", W); if (SK && SK.code === code) SK.fill(true); A.quietPaint(); }
    var ZONE = { CPT: "Africa/Johannesburg", GRJ: "Africa/Johannesburg", HDS: "Africa/Johannesburg", SAF: "Africa/Johannesburg", JNB: "Africa/Johannesburg", ZRH: "Europe/Zurich", STR: "Europe/Berlin", MIL: "Europe/Rome", LON: "Europe/London", AUH: "Asia/Dubai", DOH: "Asia/Qatar", DPS: "Asia/Makassar", HAN: "Asia/Ho_Chi_Minh", SGN: "Asia/Ho_Chi_Minh", SYD: "Australia/Sydney", SEL: "Asia/Seoul", ICN: "Asia/Seoul", OSA: "Asia/Tokyo", KYO: "Asia/Tokyo", TYO: "Asia/Tokyo" };
    function tzOff(code) { return local(ZONE[code] || null).off; }
    function fresh(codes) {
      codes.forEach(function (code) {
        var p = A.places[code], w = W[code]; if (!p || BUSY[code] || w && Date.now() - w.at < 55 * 60e3 || Date.now() - (TRY[code] || 0) < 5 * 60e3) return;
        BUSY[code] = 1; TRY[code] = Date.now();
        fetch("https://api.open-meteo.com/v1/forecast?latitude=" + p[1] + "&longitude=" + p[0] + "&hourly=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation_probability,weather_code,cloud_cover,uv_index" +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,wind_speed_10m_max&timezone=auto&forecast_days=9", { credentials: "omit" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
          var H = j.hourly, L = j.daily, o = { at: Date.now(), days: {}, d: {} }, K = ["temperature_2m", "apparent_temperature", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "precipitation_probability", "weather_code", "cloud_cover", "uv_index"];
          H.time.forEach(function (t, n) { var d = t.slice(0, 10); (o.days[d] = o.days[d] || [])[+t.slice(11, 13)] = K.map(function (k) { var v = H[k] && H[k][n]; return v == null ? null : Math.round(v * 10) / 10; }); });
          L.time.forEach(function (d, n) { o.d[d] = [L.weather_code[n], L.temperature_2m_max[n], L.temperature_2m_min[n], (L.precipitation_probability_max || [])[n], TD.hm(L.sunrise[n].slice(11, 16)), TD.hm(L.sunset[n].slice(11, 16)), (L.wind_speed_10m_max || [])[n]]; });
          Object.keys(o.days).forEach(function (d) { if (o.days[d].length < 24 || o.days[d][12] == null || o.days[d][12][0] == null) delete o.days[d]; });
          o.src = "Open-Meteo"; keep(code, o);
        }).catch(function () { // the first service is busy or has had enough questions for the day: ask the second one
          var ow = W[code]; if (ow && Date.now() - ow.at < 3 * 36e5) return null;
          return fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + p[1].toFixed(2) + "&lon=" + p[0].toFixed(2), { credentials: "omit" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { var o = TD.fromMet(j, tzOff(code), p[1], p[0]); if (!o) throw 0; o.at = Date.now(); keep(code, o); });
        }).catch(function () { /* what is saved stays */ FAILED[code] = 1; if (SK && SK.code === code) SK.fill(true); }).then(function () { BUSY[code] = 0; });
      });
    }

    /* =====================================================================
       The sky: the real sun over the place you are in, the wind, and what the day still brings.
       Press and slide over it to look at another hour; it comes back to now by itself.
       ===================================================================== */
    var SK = null, SKN = 0;
    function streak(i) { // a line of wind, some of them with a curl at the end
      var P = ["M2 14C26 7 48 20 74 13S122 8 158 13", "M2 13C34 20 58 7 92 12 116 15 138 14 148 7 156 0 151-8 143-6 137-4 137 3 143 3", "M2 12C20 9 40 15 62 11S98 9 118 12", "M2 15C34 9 60 21 96 14S140 9 188 14"], w = [160, 160, 120, 190][i % 4], id = "tdw" + (++SKN);
      var s = svg('<defs><linearGradient id="' + id + '"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".34" stop-color="#fff" stop-opacity=".62"/><stop offset="' + (i % 4 === 1 ? 1 : .85) + '" stop-color="#fff" stop-opacity="' + (i % 4 === 1 ? .95 : .6) + '"/><stop offset="1" stop-color="#fff" stop-opacity="' + (i % 4 === 1 ? .8 : 0) + '"/></linearGradient></defs><path d="' + P[i % 4] + '" fill="none" stroke="url(#' + id + ')" stroke-width="1.6" stroke-linecap="round"/>', "td-wl", "0 -10 " + w + " 40");
      s.style.width = w + "px"; return s;
    }
    function cloud(i) {
      var id = "tdc" + (++SKN), E = [[[70, 44, 42, 17], [104, 34, 34, 22], [138, 44, 40, 16], [92, 26, 20, 14]], [[60, 40, 36, 14], [96, 32, 40, 18], [140, 40, 34, 13], [122, 24, 18, 11]], [[76, 42, 50, 13], [122, 36, 36, 16], [98, 28, 22, 12], [156, 44, 26, 9]]][i % 3];
      return svg('<defs><filter id="' + id + '" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="6.500"/></filter><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient></defs><g filter="url(#' + id + ')" fill="url(#' + id + 'g)">' + E.map(function (e) { return '<ellipse cx="' + e[0] + '" cy="' + e[1] + '" rx="' + e[2] + '" ry="' + e[3] + '"/>'; }).join("") + "</g>", "td-cl c" + i, "0 0 200 80");
    }
    function moonSvg(lat) {
      var p = TD.moonAge(A.nowDate().getTime()), r = 13, k = Math.cos(2 * Math.PI * p), wax = p < .5, flip = (lat < 0) === wax ? -1 : 1;
      return svg('<circle r="13.500" fill="rgba(255,255,255,.1)"/><g transform="scale(' + flip + ',1)"><path d="M0 -' + r + "A" + r + " " + r + " 0 0 1 0 " + r + "A" + Math.max(.01, Math.abs(k) * r).toFixed(2) + " " + r + " 0 0 " + (k > 0 ? 0 : 1) + " 0 -" + r + 'z" fill="#FBF6E6"/></g><circle cx="-4" cy="-3" r="2.600" fill="#c9c3b2" opacity=".3"/><circle cx="4.500" cy="3.500" r="3.300" fill="#c9c3b2" opacity=".24"/><circle cx="1" cy="-7" r="1.700" fill="#c9c3b2" opacity=".24"/>', "td-moon", "-15 -15 30 30");
    }
    function stars() { var o = "", i; for (i = 0; i < 62; i++) { var a = TD.rnd("sx" + i), b = TD.rnd("sy" + i * 7), c = TD.rnd("sz" + i * 3); o += '<circle cx="' + (a * 400).toFixed(1) + '" cy="' + (b * b * 210 + 4).toFixed(1) + '" r="' + (.45 + c * .75).toFixed(2) + '" opacity="' + (.35 + c * .6).toFixed(2) + '"/>'; } return svg(o, "td-stars", "0 0 400 230"); }
    function lights(l) { var o = "", n = 0; (l || []).forEach(function (q, j) { for (var i = 0; i < q[4]; i++) { var a = TD.rnd("lx" + j + i), b = TD.rnd("ly" + j + i * 5), c = TD.rnd("lz" + i + j * 11); o += '<circle cx="' + (q[0] + a * (q[1] - q[0])).toFixed(1) + '" cy="' + (q[2] + Math.sqrt(b) * (q[3] - q[2])).toFixed(1) + '" r="' + (.55 + c * .5).toFixed(2) + '" fill="' + (c > .7 ? "#FFE9C4" : c > .3 ? "#FFC978" : "#FFAE5E") + '" opacity="' + (.45 + c * .5).toFixed(2) + '"/>'; n++; } }); return o; }

    var GH = 372, GR = 232, SG = 220, TOP = 153; // the height of the card, where the ground is, where the sun touches the land, where the highest sun stands
    function Sky(code) {
      var p = A.places[code], L = LAND[SCENE[code] || "ridge"], self = { code: code }, id = "td" + (++SKN), e = {}, V = { m: null, key: "" }, M = { w: 370, a: 300, b: 1440 }, anim = [], raf = 0, held = false, info = null, loc = null, sun = null, tz = null;
      function mk(cls, kid) { return h("div", { class: cls }, kid || null); }
      e.bg = mk("td-bg"); e.stars = stars(); e.glow = mk("td-glow"); e.warm = mk("td-glow w"); e.sun = mk("td-sun"); e.moon = moonSvg(p[1]);
      e.arc = svg('<defs><clipPath id="' + id + 'a"><rect x="0" y="0" width="0" height="400"/></clipPath></defs><path class="b"/><path class="d" clip-path="url(#' + id + 'a)"/>', "td-arc");
      e.clouds = mk("td-clouds", [cloud(0), cloud(1), cloud(2), cloud(0)]);
      var bot = 100 + GH - GR, LS = L.k || .8;
      e.land = svg('<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient><linearGradient id="' + id + 'l"><stop offset="0"/><stop offset=".5"/><stop offset="1"/></linearGradient><linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient>' +
        (L.cloth ? '<filter id="' + id + 'f" x="-10%" y="-30%" width="120%" height="170%"><feGaussianBlur stdDeviation="2.200"/></filter>' : "") + '</defs><g transform="translate(0 ' + (100 - 100 * LS).toFixed(1) + ') scale(1 ' + LS + ')"><path class="lb" d="' + L.back + '"/>' + (L.snow ? '<path class="sn" d="' + L.snow + '" fill="#fff"/>' : "") + '<path class="lf" d="' + L.front + '"/><path d="' + L.front + '" fill="url(#' + id + 'l)"/>' +
        (L.cut ? '<path class="ct" d="' + L.cut + '" fill="none" stroke-linecap="round"/>' : "") + '<path d="' + L.front + '" fill="url(#' + id + 'h)"/>' + (L.cloth ? '<path class="cz" d="' + L.cloth + '" fill="#fff" filter="url(#' + id + 'f)" opacity="0"/>' : "") +
        '</g><rect x="-2" y="99.500" width="404" height="' + (bot - 98) + '" fill="url(#' + id + 's)"/><rect x="-2" y="99.300" width="404" height="1" fill="#fff" opacity=".28"/><g class="li" opacity="0">' + lights(L.lights) + "</g>", "td-land", "0 0 400 " + bot);
      e.land.setAttribute("preserveAspectRatio", "none");
      e.glit = mk("td-glit"); e.winds = mk("td-winds", CALM ? [] : [0, 1, 2, 3, 2, 0, 1].map(streak)); e.rain = mk("td-rain");
      e.temp = h("b", { class: "td-t" }, ""); e.head = h("h2", { class: "td-h" }, ""); e.sub = h("p", { class: "td-s" }, ""); e.plc = h("p", { class: "td-pl" }, "");
      e.side = mk("td-side"); e.line = mk("td-line"); e.dot = mk("td-dot");
      e.wn = h("b", null, ""); e.wd = h("span", { class: "td-wd" }, ic("tdarrow")); e.wg = h("span", { class: "td-wg" }, ""); e.curve = svg("", "td-curve");
      e.pane = h("div", { class: "td-pane" }, h("div", { class: "td-ph" }, ic("wind"), h("span", null, "Wind"), e.wd, e.wn, e.wg), e.curve);
      self.el = h("section", { class: "td-sky", "data-noswipe": "", "data-anchor": "weather", "data-scene": SCENE[code] || "ridge" }, e.bg, mk("td-dim"), e.stars, e.glow, e.warm, e.arc, e.sun, e.moon, e.clouds, e.land, e.glit, e.winds, e.rain, h("div", { class: "td-tx" }, e.plc, e.temp, e.head, e.sub), e.side, e.line, e.pane, e.dot);
      var q = { b: e.arc.querySelector(".b"), d: e.arc.querySelector(".d"), clip: e.arc.querySelector("rect"), lb: e.land.querySelector(".lb"), lf: e.land.querySelector(".lf"), ct: e.land.querySelector(".ct"), cz: e.land.querySelector(".cz"), li: e.land.querySelector(".li"), sn: e.land.querySelector(".sn"),
        s: e.land.querySelectorAll("#" + id + "s stop"), l: e.land.querySelectorAll("#" + id + "l stop"), hz: e.land.querySelectorAll("#" + id + "h stop") };

      function X(m) { return 20 + (m - M.a) / (M.b - M.a) * (M.w - 40); }
      function Mn(x) { return Math.max(M.a, Math.min(M.b - 5, M.a + (x - 20) / (M.w - 40) * (M.b - M.a))); }
      function alt(m) { return TD.sunAlt(loc.iso, m, p[1], p[0], loc.off); }
      function Y(a) { var hi = Math.max(34, (SG - TOP) * Math.min(1, Math.pow(sun[2] / 72, .36))); return a >= 0 ? SG - hi * Math.pow(Math.min(1, a / sun[2]), .62) : SG + Math.min(80, -a * 6); }
      var WM = 32; function WY(w) { return 50 - Math.min(1, w / WM) * 42; }
      var HX = [];
      function shape() { // the lines that belong to one day and one width
        var m, d = "", c = "", w = wx(code), day = w && w.days[loc.iso], x;
        for (m = Math.max(M.a, sun[0] - 30); m <= Math.min(M.b, sun[1] + 30); m += 10) d += (d ? "L" : "M") + X(m).toFixed(1) + " " + Y(alt(m)).toFixed(1);
        e.arc.setAttribute("viewBox", "0 0 " + M.w + " " + GH); q.b.setAttribute("d", d); q.d.setAttribute("d", d);
        var g = id + "w", t = "", P = [];
        if (day) {
          var sm = day.map(function (h, i) { var a = day[i - 1] || h, b = day[i + 1] || h; return (a[2] + 2 * h[2] + b[2]) / 4; }); WM = 32; sm.forEach(function (v) { WM = Math.max(WM, v * 1.14); }); self.sm = function (k) { var i = Math.max(0, Math.min(22, Math.floor(k / 60))), f = Math.min(1, k / 60 - i); return sm[i] + (sm[i + 1] - sm[i]) * f; }; self.cu = function (k) { var i = Math.max(0, Math.min(22, Math.floor(k / 60))), f = Math.min(1, k / 60 - i); return sm[i] + (sm[i + 1] - sm[i]) * f * f * (3 - 2 * f); };
          for (m = M.a; m <= M.b; m += 60) { P.push([X(m), WY(self.sm(m))]); }
          c = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1); for (m = 1; m < P.length; m++) { var a = P[m - 1], b = P[m], mx = (a[0] + b[0]) / 2; c += "C" + mx.toFixed(1) + " " + a[1].toFixed(1) + " " + mx.toFixed(1) + " " + b[1].toFixed(1) + " " + b[0].toFixed(1) + " " + b[1].toFixed(1); }
        }
        HX = []; for (m = Math.ceil(M.a / 180) * 180; m < M.b - 30; m += 180) if (X(m) > 33) HX.push(m);
        t = HX.map(function (k) { return '<text x="' + X(k).toFixed(1) + '" y="70" data-m="' + k + '">' + T(k) + "</text>"; }).join("");
        e.curve.setAttribute("viewBox", "0 0 " + M.w + " 78");
        e.curve.innerHTML = '<defs><linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + WY(56).toFixed(1) + '" y2="' + WY(18).toFixed(1) + '"><stop offset="0" stop-color="#FF8D6B"/><stop offset=".45" stop-color="#FFC876"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff"/></linearGradient><linearGradient id="' + g + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
          (c ? '<path d="' + c + "L" + X(M.b).toFixed(1) + " 54L" + X(M.a).toFixed(1) + ' 54z" fill="url(#' + g + 'f)"/><path d="' + c + '" class="wa" stroke="url(#' + g + ')"/>' : '<text class="no" x="' + M.w / 2 + '" y="38">' + (navigator.onLine === false ? "No forecast without signal yet" : FAILED[code] ? "No forecast right now" : "The forecast is on its way") + "</text>") + t;
        self.tx = Array.prototype.slice.call(e.curve.querySelectorAll("text[data-m]"));
      }
      function text(n, v) { if (n._v !== v) { n._v = v; n.textContent = v; } }
      function rate(w) { // the lines of wind and the clouds move as fast as it blows
        var r = Math.max(.25, Math.min(2.6, w / 20)); if (V.r && Math.abs(V.r - r) < .12) return; V.r = r;
        anim.forEach(function (a) { try { a.a.updatePlaybackRate(a.c ? .35 + r * .5 : r); } catch (x) { /* older phone */ } });
      }
      function paint(m) { // everything for one minute of the day
        V.m = m; var w = wx(code), a = alt(m), x = TD.at(w, loc.iso, m), cl = x ? x.cl : .12, wet = x ? Math.max(0, Math.min(1, x.code >= 51 ? (x.r - 20) / 60 : 0)) : 0;
        var c = TD.sky(a, cl, wet), key = Math.round(a * 4) + "|" + Math.round(cl * 20) + "|" + Math.round(wet * 10);
        if (key !== V.key) {
          V.key = key;
          e.bg.style.background = "linear-gradient(180deg," + TD.css(c[0]) + " 0," + TD.css(TD.mix(c[0], c[1], .6)) + " 24%," + TD.css(c[1]) + " 40%," + TD.css(c[2]) + " 62%)";
          q.lb.setAttribute("fill", TD.css(TD.mix(c[3], c[2], .28))); q.lf.setAttribute("fill", TD.css(c[4]));
          var land = L.sea ? null : [TD.mix(c[4], a > 0 ? [168, 142, 92] : [20, 22, 40], a > 0 ? .56 : .3), TD.mix(c[4], [16, 22, 34], .42)];
          q.s[0].setAttribute("stop-color", TD.css(land ? land[0] : c[5])); q.s[1].setAttribute("stop-color", TD.css(land ? land[1] : c[6]));
          q.hz[0].setAttribute("stop-color", TD.css(c[2])); q.hz[1].setAttribute("stop-color", TD.css(c[2]));
          if (q.ct) { q.ct.setAttribute("stroke", TD.css(TD.mix(c[4], [8, 14, 28], .5))); }
          var low = Math.max(0, 1 - Math.max(0, a) / 26), up = Math.max(0, Math.min(1, (a + 3) / 5)), dark = Math.max(0, Math.min(1, (-a - 1) / 9)), clr = 1 - cl * .82;
          var lit = TD.mix([255, 255, 255], [255, 176, 108], low), left = m < 720, li = (.12 + low * .34) * up * clr;
          [li, li * .25, 0].forEach(function (o, i) { var s = q.l[left ? i : 2 - i]; s.setAttribute("stop-color", TD.css(lit)); s.setAttribute("stop-opacity", o.toFixed(3)); });
          e.stars.style.opacity = (Math.max(0, Math.min(1, (-a - 5) / 9)) * (1 - cl * .9)).toFixed(3);
          q.li.style.opacity = Math.max(0, Math.min(1, (-a + 1) / 7)).toFixed(3); if (q.sn) q.sn.style.opacity = (.24 + .6 * up).toFixed(2);
          e.glow.style.opacity = (up * clr * (.95 - low * .4)).toFixed(3); e.warm.style.opacity = (Math.max(0, Math.min(1, (a + 9) / 9)) * low * (1 - cl * .6)).toFixed(3);
          e.sun.style.opacity = (Math.max(0, Math.min(1, (a + 4) / 3)) * (1 - Math.max(0, cl - .5) * 1.5)).toFixed(3); e.sun.style.setProperty("--w", low.toFixed(2));
          e.arc.style.opacity = Math.max(.0, Math.min(1, (a + 7) / 8)).toFixed(2); e.moon.style.opacity = (dark * (1 - cl * .55)).toFixed(3); e.glit.style.opacity = (L.sea ? (a > -2 ? (.2 + low * .7) * up * clr : dark * .34 * clr) : 0).toFixed(3); e.glit.classList.toggle("w", low > .55 && a > -3);
          e.clouds.style.opacity = (Math.max(0, Math.min(1, (cl - .08) * 1.5)) * (1 - cl * .5) * (1 - wet * .35)).toFixed(3); e.clouds.style.setProperty("--cb", (a > 6 ? 1 : Math.max(.3, .3 + (a + 12) / 18 * .7)).toFixed(2)); e.clouds.style.setProperty("--cw", (low * up * .55).toFixed(2));
          e.rain.style.opacity = wet.toFixed(2); e.rain.classList.toggle("sn", !!(x && x.code >= 71 && x.code <= 77 || x && (x.code === 85 || x.code === 86)));
        }
        var px = X(m), ma = a >= -1.5 ? a : -a, y = Y(a), my = Y(Math.min(sun[2], ma) * .92), sy = Math.max(TOP - 4, y);
        e.sun.style.transform = e.glow.style.transform = e.warm.style.transform = "translate3d(" + px.toFixed(1) + "px," + sy.toFixed(1) + "px,0)"; e.moon.style.transform = "translate3d(" + px.toFixed(1) + "px," + my.toFixed(1) + "px,0)"; e.glit.style.transform = "translate3d(" + px.toFixed(1) + "px,0,0)";
        q.clip.setAttribute("width", px.toFixed(1));
        if (x) {
          var wy = WY(self.cu(m)) + GH - 86; e.dot.style.transform = "translate3d(" + px.toFixed(1) + "px," + wy.toFixed(1) + "px,0)"; 
          var y1 = a > -1 ? sy + 20 : my + 20; e.line.style.transform = "translate3d(" + px.toFixed(1) + "px," + y1.toFixed(1) + "px,0) scaleY(" + Math.max(0, wy - 6 - y1).toFixed(1) + ")";
          
          text(e.temp, Math.round(x.t) + "°"); text(e.wn, Math.round(x.w) + " km/h"); text(e.wg, x.g ? "gusts " + Math.round(x.g) : ""); e.wd.hidden = x.dir == null; e.wd.style.transform = "rotate(" + Math.round(x.dir + 180) + "deg)";
          e.winds.style.opacity = Math.max(.12, Math.min(.95, (x.w - 4) / 34)).toFixed(2); rate(x.w);
          if (q.cz) q.cz.style.opacity = (Math.max(0, Math.min(1, (x.w - 24) / 14)) * (x.dir > 95 && x.dir < 190 ? 1 : 0) * (a > -5 ? .92 : .3)).toFixed(2);
        }
        if (!x) { text(e.temp, T(m)); e.winds.style.opacity = ".3"; } e.dot.hidden = e.line.hidden = !x; e.pane.classList.toggle("no", !x);
        self.tx.forEach(function (t) { var k = +t.getAttribute("data-m"); t.style.opacity = Math.abs(X(k) - px) < (held ? 26 : 35) ? 0 : 1; });
        if (held) { if (x) { text(e.head, T(Math.round(m / 5) * 5)); text(e.sub, TD.shortWords(x) + ", feels like " + Math.round(x.app) + "°" + (x.r >= 15 ? ", rain " + Math.round(x.r / 5) * 5 + "%" : "")); } }
        else { text(e.head, info ? info.h : loc.m < sun[0] || loc.m > sun[1] ? "A quiet night" : sun[1] - loc.m < 90 ? "Almost sunset" : "Daylight until " + T(sun[1])); text(e.sub, info ? info.s : loc.m < sun[0] || loc.m > sun[1] ? "The sun is up at " + T(loc.m < sun[0] ? sun[0] : tomorrowRise()) + "." : ""); }
        if (!held) nowTag(px);
      }
      function nowTag(px) { if (!self.nt) { self.nt = h("span", { class: "td-nt" }, "Now"); e.pane.appendChild(self.nt); } self.nt.style.transform = "translate3d(" + (Math.max(30, Math.min(M.w - 30, px)) - 8).toFixed(1) + "px,0,0)"; self.nt.hidden = !wx(code) || !wx(code).days[loc.iso]; }
      function side() {
        var m = loc.m, rise = m < sun[0], set = m < sun[1], at = rise ? sun[0] : set ? sun[1] : tomorrowRise(), left = at - m + (rise || set ? 0 : 1440), k = (rise || !set) ? "r" : "s", hh = Math.floor(left / 60), mm = left % 60, key = k + at + "|" + left;
        if (self.sk === key) return; self.sk = key; e.side.replaceChildren(); A.put(e.side, [h("small", null, ic(k === "r" ? "tdrise" : "tdset"), k === "r" ? "Sunrise" : "Sunset"), h("b", null, T(at)), h("span", null, "in " + (hh ? hh + " h" + (mm ? " " + mm + " min" : "") : mm + " min"))]);
      }
      function tomorrowRise() { return TD.sunTimes(TD.dayAdd(loc.iso, 1), p[1], p[0], loc.off)[0]; }
      function run() { // wind and clouds in motion: only transform and opacity, so it stays smooth and costs little battery
        if (CALM || self.ran || !self.el.animate) return; self.ran = true; var sg;
        Array.prototype.forEach.call(e.winds.children, function (s, i) {
          var y = [96, 128, 158, 186, 206, 60, 226][i], du = [7.4, 9.6, 8.2, 10.8, 7.8, 11.6, 9][i] * 1000; s.style.top = y + "px"; s.style.left = "0";
          var a = s.animate([{ transform: "translate3d(-140px,0,0)", opacity: 0 }, { transform: "translate3d(20px,-3px,0)", opacity: .95, offset: .3 }, { transform: "translate3d(170px,2px,0)", opacity: .95, offset: .66 }, { transform: "translate3d(330px,-2px,0)", opacity: 0 }], { duration: du, iterations: Infinity, delay: -du * TD.rnd("d" + i), easing: "linear" }); anim.push({ a: a });
        });
        Array.prototype.forEach.call(e.clouds.children, function (s, i) { var du = [120, 160, 140, 190][i] * 1000; s.style.left = "0"; anim.push({ c: 1, a: s.animate([{ transform: "translate3d(-240px,0,0)" }, { transform: "translate3d(460px,0,0)" }], { duration: du, iterations: Infinity, delay: -du * [.42, .7, .12, .86][i], easing: "linear" }) }); });
        if (window.IntersectionObserver) new IntersectionObserver(function (l) { var on = l[l.length - 1].isIntersecting; self.el.classList.toggle("off", !on); anim.forEach(function (a) { if (on) a.a.play(); else a.a.pause(); }); }, { rootMargin: "60px" }).observe(self.el);
        V.r = 0;
      }
      function measure() { var w = Math.round(self.el.clientWidth); if (!w) return false; if (w !== M.w || !self.up) { M.w = w; return true; } return false; }
      self.fill = function (hard) { // new numbers, another day or another minute
        loc = local(tz); var ss = TD.sunTimes(loc.iso, p[1], p[0], loc.off), w = wx(code), dd = w && w.d[loc.iso]; if (dd && dd[4] && dd[5]) { ss[0] = dd[4]; ss[1] = dd[5]; } sun = ss;
        M.a = loc.m < 290 ? 0 : Math.max(180, Math.min(300, Math.floor((sun[0] - 30) / 60) * 60)); info = w ? TD.words(w, loc.iso, loc.m, sun) : null;
        var k = [loc.iso, M.w, M.a, w ? w.at : 0].join(); if (measure() || hard || self.k !== k) { self.up = 1; self.k = [loc.iso, M.w, M.a, w ? w.at : 0].join(); shape(); V.key = ""; }
        if (!held && !raf) paint(loc.m); side(); run(); return self;
      };
      self.set = function (o) { tz = o.tz; text(e.plc, o.label ? o.label + ", " + A.clock(o.tz) : ""); e.plc.hidden = !o.label; self.fill(); return self; };
      /* press and slide */
      var P0 = null, goal = 0, hold = 0;
      function step() { raf = 0; if (!held) return; var d = goal - V.m; if (Math.abs(d) < .4) { if (V.m !== goal) paint(goal); return; } paint(V.m + d * .34); raf = requestAnimationFrame(step); }
      function start(ev) { if (held || !wx(code) || !wx(code).days[loc.iso]) return; held = true; clearTimeout(back.t); cancelAnimationFrame(back.r || 0); back.r = 0; self.el.classList.add("held"); try { self.el.setPointerCapture(P0.id); } catch (x) { /* gone */ } if (navigator.vibrate) try { navigator.vibrate(5); } catch (x) { /* ignore */ } to(ev || P0); }
      function to(ev) { goal = Mn(ev.clientX - self.el.getBoundingClientRect().left); if (!raf) raf = requestAnimationFrame(step); }
      function back() { // glide back to now
        var a = V.m, b = loc.m, t0 = 0; held = false; cancelAnimationFrame(raf); raf = 0; self.el.classList.remove("held"); if (CALM) { paint(b); return; }
        back.r = requestAnimationFrame(function f(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 620), z = 1 - Math.pow(1 - k, 3.4); paint(a + (b - a) * z); back.r = k < 1 && !held ? requestAnimationFrame(f) : 0; });
      }
      function end(wait) { clearTimeout(hold); P0 = null; if (held) { clearTimeout(back.t); back.t = setTimeout(back, wait || 0); } }
      self.el.addEventListener("pointerdown", function (ev) { if (ev.button) return; P0 = { x: ev.clientX, y: ev.clientY, clientX: ev.clientX, id: ev.pointerId }; clearTimeout(hold); hold = setTimeout(function () { if (P0) start(); }, 240); });
      self.el.addEventListener("pointermove", function (ev) { if (!P0) return; P0.clientX = ev.clientX; if (held) { to(ev); return; } var dx = Math.abs(ev.clientX - P0.x), dy = Math.abs(ev.clientY - P0.y); if (dx > 6 && dx > dy) start(ev); else if (dy > 8) { clearTimeout(hold); P0 = null; } });
      self.el.addEventListener("pointerup", function (ev) { var tap = P0 && !held; if (tap) { start(ev); end(1500); } else end(260); });
      self.el.addEventListener("pointercancel", function () { end(0); });
      self.tick = function () { var l = local(tz); if (l.iso !== loc.iso || l.m !== loc.m) self.fill(); };
      self.at = function () { return { loc: loc, sun: sun, w: wx(code), info: info }; };
      return self;
    }
    function skyEl(o) { // {code, tz, label}. The card is kept, so nothing starts again when the page is drawn again
      if (!A.places[o.code]) return null;
      if (!SK || SK.code !== o.code) SK = Sky(o.code);
      SK.set(o); requestAnimationFrame(function () { if (SK && SK.el.isConnected) SK.fill(); }); fresh([o.code]); return SK.el;
    }
    var RS = 0; window.addEventListener("resize", function () { clearTimeout(RS); RS = setTimeout(function () { if (SK && SK.el.isConnected) SK.fill(); }, 120); });

    /* ---------- a picture with a pane of glass on its lower part. The glass is the same picture out of focus, so it costs nothing while you scroll ---------- */
    function shot(p, slot, cls, kids, fn, over, low) {
      var K = kit(), im = K.pic(p, slot, cls || ""), el = h("article", { class: "td-c", style: "--k:" + CT.types[p.t].c }, im, over || null, h("div", { class: "td-low" }, low || null, h("div", { class: "td-g" }, K.copyOf(p, slot), h("div", { class: "td-gt" }, kids))));
      return A.clickable(el, fn);
    }

    /* ---------- the next stop of your day ---------- */
    function next(o) {
      var K = kit(); if (!K || !K.has(o.iso)) return null;
      var r = K.res(o.iso).r, st = r.stops, m = o.m; if (!st.length) return null;
      var cur = null, nx = null; st.forEach(function (v) { if (v.s <= m && m < v.e) cur = v; if (!nx && v.s > m) nx = v; });
      if (!cur && !nx) return h("section", { class: "td-done" }, ic("check"), h("div", null, h("b", null, "That was your plan for today"), h("small", null, A.plural(st.length, "stop", "stops") + ", " + CT.list(st.slice(0, 3).map(function (v) { return v.p.n; })))));
      var v = cur && nx && cur.e - m > 20 ? cur : nx || cur, now = v === cur, leave = v.s - (v.leg ? v.leg.min : 0), ride = v.leg && v.leg.min ? v.leg.min + " min " + (v.leg.mode === "walk" ? "on foot" : "by Uber") : "", inM = v.s - m;
      var k = now ? "Now, until " + T(v.e) : "Next, " + T(v.s), line = now ? (nx && nx !== v ? "Then " + nx.p.n + " at " + T(nx.s) : "The last stop of your day") : leave <= m ? "Time to leave, " + (ride || "it is right here") : "Leave at " + T(leave) + (ride ? ", " + ride : "");
      var tag = now ? null : h("span", { class: "td-chip" }, ic("clock"), inM >= 60 ? "in " + Math.floor(inM / 60) + " h" + (inM % 60 ? " " + inM % 60 + " min" : "") : "in " + inM + " min");
      var card = shot(v.p, "tnext", "ct-wide", [h("p", { class: "td-k" }, k), h("h3", null, v.p.n), h("p", { class: "td-l" }, line)], function () { K.open(v.id, o.iso); }, tag); card.classList.add("nx");
      card.querySelector(".td-gt").appendChild(h("a", { class: "td-go", href: K.mapsUrl(v.p), target: "_blank", rel: "noopener", "aria-label": "Directions to " + v.p.n, onclick: function (e) { e.stopPropagation(); } }, ic("route")));
      var bar = h("button", { type: "button", class: "td-day", onclick: function () { K.show(o.iso); } }, h("span", { class: "td-dots" }, st.map(function (x) { return h("i", { class: x === v ? "on" : x.e <= m ? "past" : null }, K.pic(x.p, "tdot")); })), h("span", { class: "td-dt" }, h("b", null, A.plural(st.length, "stop", "stops") + " today"), h("small", null, "Back around " + T(r.back))), ic("right"));
      return h("section", { class: "td-next", "data-anchor": "now" }, card, bar);
    }

    /* ---------- good right now ---------- */
    var PK = { key: "", ids: [], seen: {} };
    function pickCtx(o) {
      var K = kit(), iso = o.iso, plan = false, m = o.m, end = K.limitOf(iso), sun = K.ctx(iso).sun;
      if (m > 1275 || end && m > end.at - 75) { plan = true; iso = TD.dayAdd(iso, 1); if (K.days().indexOf(iso) < 0) return null; m = Math.max(510, K.ctx(iso).start || 0); }
      else if (m < 420) m = Math.max(450, m);
      var c = K.ctx(iso), x = { date: iso, m: m, sun: c.sun || sun, wx: c.wx || own(), base: c.base, limit: K.limitOf(iso), plan: plan || o.m < 420, tomorrow: plan, skip: {} };
      if (!plan && K.has(iso)) { var st = K.res(iso).r.stops, last = null; st.forEach(function (v) { if (v.s <= m) last = v; }); if (last) x.base = { at: last.p.at, a: last.p.a }; }
      K.days().forEach(function (d) { (K.rec(d).picks || []).forEach(function (id) { x.skip[id] = 1; }); });
      return x;
    }
    function own() { var w = wx("CPT"), z = {}; if (!w) return null; Object.keys(w.days).forEach(function (y) { z[y] = w.days[y].map(function (x) { return [x[0], x[2], x[3] || x[2] * 1.4, x[5]]; }); }); return { at: w.at, z: { city: z }, sun: {} }; }
    function goodNow(o, swap) {
      var K = kit(); if (!K || !D) return null; var x = pickCtx(o); if (!x) return null;
      var key = x.date + "|" + Math.floor(x.m / 60) + "|" + (x.wx ? x.wx.at : 0), keep = {};
      if (PK.key !== key || swap) {
        if (PK.key !== key) PK.seen = {}; else PK.ids.forEach(function (id) { PK.seen[id] = 1; });
        Object.keys(PK.seen).forEach(function (id) { x.skip[id] = 1; });
        var l = TD.three(TD.fits(CT, D, x), x); if (l.length < 3 && swap) { PK.seen = {}; x.skip = {}; K.days().forEach(function (d) { (K.rec(d).picks || []).forEach(function (id) { x.skip[id] = 1; }); }); l = TD.three(TD.fits(CT, D, x), x); }
        PK = { key: key, ids: l.map(function (c) { return c.id; }), l: l, x: x, seen: PK.seen };
      }
      if (PK.l.length < 2) return null; x = PK.x;
      var title = x.tomorrow ? "Good tomorrow morning" : o.m < 420 ? "Good this morning" : "Good right now", box = h("div", { class: "td-three" + (PK.l.length === 2 ? " two" : "") });
      A.put(box, PK.l.map(function (c, i) {
        var p = c.p, w = TD.why(CT, c, x), on = (K.rec(x.date).picks || []).indexOf(p.id) >= 0, dark = c.v.s > x.sun[1] + 10 || c.v.e > x.sun[1] + 40, ride = c.l.mode === "walk" && (!dark || c.l.min < 6) ? c.l.min + " min walk" : (c.l.mode === "walk" ? "5" : c.l.min) + " min Uber";
        var b = h("button", { type: "button", class: "ct-add td-add" + (on ? " on" : ""), "aria-pressed": String(on), "aria-label": (on ? "Remove " : "Add ") + p.n + (on ? " from " : " to ") + (x.tomorrow ? "tomorrow" : "today"), onclick: function (e) {
          e.stopPropagation(); var off = b.classList.contains("on"), y = b.getBoundingClientRect().top; b.classList.toggle("on", !off);
          setTimeout(function () { if (off) K.drop(p.id, x.date); else K.put(p.id, x.date); var nb = document.querySelector('.td-three [data-id="' + p.id + '"] .td-add'); if (nb) { var d = nb.getBoundingClientRect().top - y; if (Math.abs(d) > 2) window.scrollBy(0, d); } }, CALM ? 0 : 330); // the page keeps its place when your day appears above
        } }, ic("plus"), ic("check"));
        var cost = p.c.split(", ")[0].replace(/^About /, "about "), small = i > 0;
        var el = shot(p, small ? "tsm" : "tbig", small ? "" : "ct-wide", [h("h3", null, p.n), small ? null : h("p", { class: "td-l" }, p.l), h("p", { class: "td-m" }, h("span", null, ride), small ? null : h("span", null, cost.length > 26 ? cost.slice(0, 24) + "…" : cost))], function () { K.open(p.id, x.date); }, [h("span", { class: "td-chip" }, ic(w[0]), w[1]), small ? null : b], small ? b : null);
        el.classList.add(small ? "sm" : "big"); el.setAttribute("data-id", p.id); return el;
      }));
      var more = h("button", { type: "button", class: "td-more", onclick: function () {
        var old = document.querySelector(".td-now"), n = goodNow(o, true); if (!old || !n) return; old.replaceWith(n);
        if (!CALM) Array.prototype.forEach.call(n.querySelectorAll(".td-c"), function (c, i) { c.animate([{ opacity: 0, transform: "translate3d(0,18px,0) scale(.965)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: i * 55, easing: SPRING, fill: "backwards" }); });
      } }, ic("tdmix"), "Others");
      return h("section", { class: "td-now", "data-anchor": "goodnow" }, h("div", { class: "td-sh" }, h("h2", null, title), more), box);
    }

    /* ---------- what is on ---------- */
    function evs(o) {
      var K = kit(), l = []; if (!K) return l;
      EV.forEach(function (e) {
        if (e.hide) return; var p = e.place ? CT.P[e.place] : null;
        for (var i = 0; i < e.on.length; i++) {
          var d = e.on[i], end = TD.hm(d[2]); if (d[0] < o.iso || d[0] === o.iso && end - 30 < o.m || K.days().indexOf(d[0]) < 0) continue;
          var lim = K.limitOf(d[0]); if (lim && (d[0] === "2026-12-31" || Math.min(end, TD.hm(d[1]) + 120) + 40 > lim.at)) continue;
          l.push({ e: e, d: d, i: i, p: p, k: d[0] + d[1] }); if (!e.place) break;
          if (l.filter(function (x) { return x.e === e; }).length > 1) break;
        }
      });
      return l.sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    }
    function when(iso, o) { return iso === o.iso ? "Today" : iso === TD.dayAdd(o.iso, 1) ? "Tomorrow" : WX3[TD.wd(iso)] + " " + +iso.slice(8); }
    function pseudo(e) { return e._p || (e._p = { id: "ev-" + e.id, t: e.t, p: e.p, n: e.n }); }
    function whatsOn(o) {
      var l = evs(o); if (!l.length) return null; saveEv(l);
      return h("section", { class: "td-on", "data-anchor": "whatson" }, h("div", { class: "td-sh" }, h("h2", null, "What's on"), h("span", { class: "td-n" }, "Until you leave")),
        h("div", { class: "td-rail", "data-noswipe": "" }, l.map(function (x) {
          var e = x.e, p = x.p || pseudo(e);
          var c = shot(p, "tev" + (x.p ? x.i : ""), "", [h("h3", null, e.n), h("p", { class: "td-m" }, h("span", null, x.d[3] || e.at))], function () { if (x.p) kit().open(e.place, x.d[0]); else { S.sheet = { t: "td", ev: e.id, i: x.i }; A.showSheet(); } }, h("span", { class: "td-date" + (x.d[0] === o.iso ? " t" : "") }, h("b", null, when(x.d[0], o)), h("i", null, x.d[1])));
          c.classList.add("ev"); return c;
        })));
    }
    var evT = 0;
    function saveEv(l) { // the pictures of what is on stay on the phone too
      if (evT || navigator.onLine === false || !navigator.serviceWorker || !navigator.serviceWorker.controller) return; evT = 1; var i = 0;
      setTimeout(function go() { var x = l[i++]; if (!x) return; if (x.p) { go(); return; } A.picFetch(CT.pic(pseudo(x.e), 500)).then(function () { setTimeout(go, 400); }); }, 9000);
    }
    function sheet() {
      var e = EV.filter(function (x) { return x.id === S.sheet.ev; })[0], K = kit(), o = S.tdNow || local(null); if (!e || !K) return [];
      var p = pseudo(e), up = e.on.filter(function (d) { return d[0] > o.iso || d[0] === o.iso && TD.hm(d[2]) - 30 > o.m; });
      function tm(d) { var t = TD.hm(d[2]); return d[1] + " to " + (t > 1440 ? T(t) + " at night" : t === 1440 ? "midnight" : d[2]); }
      function fact(i, a, b) { return b ? h("div", { class: "ct-f" }, ic(i), h("span", null, h("small", null, a), h("b", null, b))) : null; }
      return K.page([h("div", { class: "ct-hero" }, K.pic(p, "wide", "ct-wide")), h("p", { class: "ct-cred" }, e.p[4] === "x" ? "Example picture, not from this event. " : e.p[4] === "n" ? "Picture from close by. " : "", CT.credit(p)),
        h("div", { class: "ct-hd", style: "--k:" + CT.types[e.t].c }, h("p", { class: "k" }, ic("calendar"), when((up[0] || e.on[0])[0], o) + ", " + tm(up[0] || e.on[0])), h("h2", null, e.n), h("p", { class: "ln" }, e.l + ".")),
        up.length > 1 ? h("section", { class: "ct-blk" }, h("h3", null, "Dates"), h("div", { class: "td-dates" }, up.map(function (d) { return h("div", null, h("b", null, when(d[0], o)), h("span", null, d[3] || e.n), h("i", null, d[1])); }))) : null,
        h("p", { class: "ct-d1" }, e.d), h("div", { class: "ct-fs" }, fact("pin", "Where", e.at), fact("tag", "Price", e.c), e.age ? fact("info", "Age", e.age) : null),
        h("div", { class: "ct-tip" }, h("h3", null, "Good to know"), h("p", null, e.tip)),
        h("a", { class: "gu-btn gu-dir", href: e.u, target: "_blank", rel: "noopener" }, ic("ticket"), e.ul || "Tickets"),
        h("a", { class: "gu-btn alt", href: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(e.q) + "&travelmode=driving", target: "_blank", rel: "noopener" }, ic("route"), "Directions in Google Maps"),
        h("p", { class: "ct-cred" }, "Checked on 25 December. Times and prices can change, so look at the page before you go.")]);
    }

    /* ---------- the next days: the weather with the wind, which decides most days in Cape Town ---------- */
    function glyph(code, r) {
      var sun = '<g class="g-s"><circle cx="12" cy="12" r="4.700"/><path d="M12 3.200v1.900M12 18.900v1.900M3.200 12h1.900M18.900 12h1.900M5.800 5.800l1.300 1.300M16.900 16.900l1.300 1.300M18.200 5.800l-1.300 1.300M7.100 16.900l-1.300 1.300"/></g>', cl = function (t) { return '<path class="g-c" transform="' + (t || "") + '" d="M7.200 18.500h9.600a3.900 3.900 0 0 0 .5-7.770A5.600 5.600 0 0 0 6.600 11.300 3.650 3.650 0 0 0 7.200 18.500z"/>'; };
      if (code >= 95) return cl("translate(0 -3)") + '<path class="g-b" d="M12.800 14.500 9.800 18.600h2.400l-.8 3.600 3.300-4.400h-2.500l1-3.300z"/>';
      if (code >= 71 && code <= 77 || code === 85 || code === 86) return cl("translate(0 -3.500)") + '<g class="g-n"><circle cx="8.500" cy="18.700" r="1.100"/><circle cx="12.300" cy="20.800" r="1.100"/><circle cx="15.800" cy="18.500" r="1.100"/></g>';
      if (code >= 51 && (r == null || r >= 35)) return cl("translate(0 -3.500)") + '<path class="g-r" d="M8.800 17.500l-1 2.600M12.500 17.500l-1.200 3.300M16.200 17.500l-1 2.600"/>';
      if (code === 3 || code === 45 || code === 48 || code >= 51) return cl("translate(0 -1.500)");
      if (code === 2) return '<g transform="translate(4.200 -3.200) scale(.82)">' + sun + "</g>" + cl("translate(-1.500 1)");
      return sun;
    }
    function days(o) { // o.next: [[iso, code]] the places of the next days
      var l = o.next.filter(function (x) { var w = wx(x[1]); return w && w.d[x[0]]; }).slice(0, 6); if (l.length < 2) return null; var last = o.code, K = kit();
      var src = wx(o.code); return h("div", null, h("div", { class: "td-days" }, l.map(function (x) {
        var w = wx(x[1]), d = w.d[x[0]], c = TD.calm(w, x[0]), mx = c ? c.max : d[6] || 0, city = x[1] !== last ? A.places[x[1]][2] : "", go = K && K.days().indexOf(x[0]) >= 0; last = x[1];
        return h(go ? "button" : "div", { type: go ? "button" : null, class: "td-dy" + (mx >= 34 ? " wi" : ""), "aria-label": TD.DAYN[TD.wd(x[0])] + ", " + Math.round(d[1]) + " degrees, wind up to " + Math.round(mx), onclick: go ? function () { K.show(x[0]); } : null },
          h("b", null, WX3[TD.wd(x[0])]), h("small", { class: "ci" }, city), svg(glyph(d[0], d[3]), "td-gl", "0 0 24 24"), h("span", { class: "hi" }, Math.round(d[1]) + "°"), h("span", { class: "lo" }, Math.round(d[2]) + "°"), h("span", { class: "wn" }, ic("wind"), String(Math.round(mx))));
      })), src ? h("p", { class: "td-src" }, "Wind in km/h. Forecast from " + (src.src || "Open-Meteo") + ", " + ago(src.at)) : null);
    }

    function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 2 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + (m < 2160 ? " day ago" : " days ago"); }

    /* ---------- good to know ---------- */
    function know(o) {
      var out = [], w = wx(o.code), cpt = o.code === "CPT", land = HOLS[LAND_OF[o.code]] || {}, i, d, c, best = null, K = kit();
      function add(rank, icon, col, t, s, fn) { out.push({ r: rank, i: icon, c: col, t: t, s: s, fn: fn }); }
      function dn(iso) { return iso === o.iso ? "today" : iso === TD.dayAdd(o.iso, 1) ? "tomorrow" : "on " + TD.DAYN[TD.wd(iso)]; }
      function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
      function plan(iso) { return K && K.days().indexOf(iso) >= 0 ? function () { K.show(iso); } : null; }
      for (i = 0; i < 3; i++) { d = TD.dayAdd(o.iso, i); if (land[d.slice(5)]) { add(i ? 20 : 10, "calendar", "#D9603B", cap(dn(d)) + (i < 2 ? " is a public holiday" : ", public holiday"), land[d.slice(5)] + ". Some shops and museums stay shut or close early.", i ? plan(d) : null); break; } }
      var skip = {};
      for (i = o.m > 1080 ? 1 : 0; i < 5; i++) {
        d = TD.dayAdd(o.iso, i); if (o.last && d > o.last || !w) break; c = TD.calm(w, d); if (!c) continue;
        if (i && !skip.wind && c.wind != null && c.max >= 38) { skip.wind = 1; add(24 + i, "wind", "#2F7DB8", "Strong wind " + dn(d), "Up to " + Math.round(c.max) + " km/h" + (c.wind > 600 ? " from " + T(c.wind) : "") + (cpt ? ". Think of gardens, wine farms or museums." : "."), plan(d)); }
        if (i && !skip.wet && c.wet != null) { skip.wet = 1; add(26 + i, "tddrop", "#3A86C8", (c.snow ? "Snow " : "Rain ") + dn(d), "Likely " + (c.wet > 600 ? "from " + T(c.wet) : "from the morning on") + ". A good day for something indoors.", plan(d)); }
        if (!skip.hot && c.top >= 33) { skip.hot = 1; add(28 + i, "sun", "#E0762C", "Hot " + dn(d) + ", " + Math.round(c.top) + "°", "Do anything hard before 10:00 and drink a lot.", i ? plan(d) : null); }
        if (i && c.wind == null && c.wet == null && c.max < 28 && c.top >= 20 && c.cl < 65 && (!best || c.max < best.c.max - 4)) best = { d: d, c: c };
      }
      if (best && cpt) add(30, "waves", "#2A9A8A", "Calmest day: " + (best.d === TD.dayAdd(o.iso, 1) ? "tomorrow" : TD.DAYN[TD.wd(best.d)]), "Never more than " + Math.round(best.c.max) + " km/h of wind. The day for a beach, a boat or a kayak.", plan(best.d));
      c = w && TD.calm(w, o.iso); if (c && c.uv >= 8 && o.m > 480 && o.m < (c.uvEnd || 0) - 45) add(12, "sun", "#E8A020", "Strong sun until " + T(c.uvEnd), "UV " + Math.round(c.uv) + " at its highest. You burn in about 15 minutes without cream.");
      if (cpt && o.iso >= "2026-12-28" && o.iso <= "2027-01-02") add(22, "music", "#8A5CC0", "Street parade on 2 January not sure yet", "The city had not approved the Kaapse Klopse parade by 24 December. Check before you go.");
      if (cpt && o.iso <= "2027-02-28") add(60, "tddrop", "#3A86C8", "Cape Town is saving water", "Level 1 since 1 December: short showers, please.");
      (o.extra || []).forEach(function (x) { add(x[0], x[1], x[2], x[3], x[4], x[5]); });
      out.sort(function (a, b) { return a.r - b.r; }); out = out.slice(0, 5);
      var dd = days(o); if (!out.length && !dd) return null;
      return h("section", { class: "td-know", "data-anchor": "goodtoknow" }, h("div", { class: "td-sh" }, h("h2", null, "Good to know")), dd, out.length ? h("div", { class: "td-kl" }, out.map(function (x) {
        return h(x.fn ? "button" : "div", { type: x.fn ? "button" : null, class: "td-kr", style: "--k:" + x.c, onclick: x.fn || null }, h("span", { class: "td-ki" }, ic(x.i)), h("span", { class: "td-kt" }, h("b", null, x.t), h("small", null, x.s)), x.fn ? ic("right") : null);
      })) : null);
    }

    /* ---------- needs you, to do, packing: one quiet row ---------- */
    function pills(l) { return h("div", { class: "td-pills" }, l.filter(Boolean).map(function (x) { return h("button", { type: "button", class: "td-pill" + (x.warn ? " warn" : ""), "aria-label": x.label, onclick: x.fn }, ic(x.ic), h("b", null, String(x.n)), h("span", null, x.t)); })); }

    /* the page follows the clock: the sky every few seconds, the ideas when the hour changes */
    var HK = "";
    setInterval(function () {
      if (document.hidden || S.view !== "today" || !SK || !SK.el.isConnected) return; SK.tick(); fresh([SK.code]);
      var n = S.tdNow; if (!n) return; var l = local(n.tz), k = l.iso + Math.floor(l.m / 15); if (HK && HK !== k) A.quietPaint(); HK = k;
    }, 10000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && SK && SK.el.isConnected) { SK.tick(); fresh([SK.code]); } });

    return { local: local, sky: skyEl, next: next, now: goodNow, on: whatsOn, know: know, pills: pills, sheet: sheet, fresh: fresh, wx: wx, events: EV };
  };
})();
