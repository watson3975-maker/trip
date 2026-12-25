// Today: tries the thinking of td.js for many hours, days and kinds of weather. Run: node tools/td-test.mjs
import vm from "vm"; import fs from "fs";
const dir = decodeURIComponent(new URL("..", import.meta.url).pathname), c = { window: {}, console }; vm.createContext(c);
for (const f of ["ct-data.js", "ct.js", "td.js"]) vm.runInContext(fs.readFileSync(dir + f, "utf8"), c);
const { TD, CT, CTD } = c.window; let bad = 0, n = 0; const no = (...a) => { bad++; if (bad < 20) console.log("BAD", ...a); };
const wx = k => { const z = {}; for (const a of ["city", "blouberg", "false", "point", "wine"]) { z[a] = {}; for (let d = 20; d < 45; d++) { const iso = new Date(Date.UTC(2026, 11, d)).toISOString().slice(0, 10); z[a][iso] = Array.from({ length: 24 }, (_, h) => k === "wind" ? [23, 48, 70, 2] : k === "rain" ? [19, 15, 22, 80] : k === "hot" ? [35, 12, 18, 0] : [24, 14, 20, 0]); } } return { at: 1, z, sun: {} }; };
// the sun, against published times (minutes may differ by 3)
for (const [iso, la, lo, off, r, s] of [["2026-12-25", -33.92, 18.42, 120, "05:35", "19:59"], ["2027-01-20", 47.37, 8.54, 60, "08:06", "17:09"], ["2027-01-30", -8.66, 115.2, 480, "06:18", "18:46"]]) {
  const t = TD.sunTimes(iso, la, lo, off); n++; if (Math.abs(t[0] - TD.hm(r)) > 4 || Math.abs(t[1] - TD.hm(s)) > 4) no("sun", iso, TD.T(t[0]), TD.T(t[1])); }
for (let a = -90; a <= 90; a += 1) for (const cl of [0, .5, 1]) for (const w of [0, 1]) TD.sky(a, cl, w).forEach(x => x.forEach(v => { n++; if (!(v >= 0 && v <= 255)) no("colour", a, cl, w, x); }));
let empty = 0, all = 0; const seen = {};
for (const k of ["calm", "wind", "rain", "hot", null]) for (let d = 25; d < 35; d++) for (let m = 420; m <= 1275; m += 35) {
  const date = new Date(Date.UTC(2026, 11, d)).toISOString().slice(0, 10), o = { date, m, sun: [335, 1200], wx: k ? wx(k) : null, limit: d === 31 ? { at: 1020 } : null }, l = TD.fits(CT, CTD, o), t = TD.three(l, o); all++;
  if (t.length < 3) empty++;
  for (const x of t) { n++; seen[x.id] = (seen[x.id] || 0) + 1; const h = CT.hours(x.p, date);
    if (!h || !h.some(q => x.v.s >= q[0] && x.v.e <= q[1] + 1)) no("closed", date, TD.T(m), x.id, TD.T(x.v.s));
    if (x.p.day && x.v.e > 1200) no("dark", x.id, TD.T(x.v.e)); if (x.p.noride || x.p.id === "table" || x.p.on) no("never", x.id);
    if (k === "wind" && x.p.wmax && x.p.wmax < 48 && !x.p.shelter) no("wind", x.id); if (k === "rain" && x.p.out && !x.p.in) no("rain", x.id);
    if (o.limit && x.back > o.limit.at) no("limit", x.id); if (x.leave < m) no("too soon", x.id, TD.T(m), TD.T(x.leave));
    const w = TD.why(CT, x, o); if (!w[1] || w[1].length > 34) no("why", x.id, w[1]); }
  if (new Set(t.map(x => x.id)).size !== t.length) no("twice", t.map(x => x.id)); if (t.filter(x => x.sunset).length > 1) no("two sunsets"); }
// the second forecast service: hourly for two days, then every six hours
{ const t0 = Date.UTC(2026, 11, 26, 10), ts = []; for (let h = 0; h < 200; h += h < 56 ? 1 : 6) ts.push({ time: new Date(t0 + h * 36e5).toISOString(), data: { instant: { details: { air_temperature: 20 + 5 * Math.sin((h + 1) / 24 * 6.283), wind_speed: 6, wind_from_direction: 170, cloud_area_fraction: 30 } }, [h < 56 ? "next_1_hours" : "next_6_hours"]: { summary: { symbol_code: h > 30 && h < 40 ? "rain" : "fair_day" }, details: { precipitation_amount: h > 30 && h < 40 ? 2 : 0 } } } });
  const w = TD.fromMet({ properties: { timeseries: ts } }, 120, -33.92, 18.42), D = Object.keys(w.days); n++; if (D[0] !== "2026-12-26" || D.length < 8) no("met days", D);
  for (const d of D) { if (w.days[d].length !== 24 || w.days[d].some(x => !x || x[0] == null || Math.round(x[2]) !== 22)) no("met hours", d); if (!w.d[d] || w.d[d][1] < w.d[d][2]) no("met day", d, w.d[d]); }
  const x = TD.words(w, "2026-12-26", 780, [335, 1200]); if (!x || !x.h) no("met words"); if (TD.calm(w, "2026-12-27").wet == null) no("met rain", TD.calm(w, "2026-12-27")); }
// the words, for made-up hours of every kind
const W = f => { const o = { days: {}, d: {} }; for (let d = 24; d < 30; d++) { const iso = "2026-12-" + d; o.days[iso] = Array.from({ length: 24 }, (_, h) => f(h, d)); o.d[iso] = [f(14, d)[6], f(14, d)[0], f(4, d)[0], 0, 335, 1200, 20]; } return o; };
const K = { calm: () => [24, 24, 12, 18, 160, 0, 0, 10, 5], windy: h => [24, 23, h > 11 ? 44 : 14, h > 11 ? 66 : 20, 160, 0, 1, 20, 5], rain: h => [18, 17, 16, 24, 300, h > 14 ? 80 : 5, h > 14 ? 61 : 2, 80, 2], hot: h => [h > 10 && h < 17 ? 36 : 25, h > 10 && h < 17 ? 37 : 25, 10, 14, 160, 0, 0, 0, 9], snow: () => [0, -4, 12, 20, 0, 80, 73, 100, 0], storm: () => [22, 22, 40, 70, 0, 90, 95, 100, 0], cold: () => [3, 0, 8, 12, 0, 10, 3, 90, 1], fog: () => [9, 8, 4, 6, 0, 5, 45, 100, 1] };
const said = new Set(); for (const k in K) { const w = W(K[k]); for (let m = 0; m < 1440; m += 20) { const x = TD.words(w, "2026-12-26", m, [335, 1200]); n++; if (!x || !x.h || !x.s) no("words", k, TD.T(m), x && x.h, x && x.s); else { said.add(k + ": " + x.h + " / " + x.s.replace(/\d\d:\d\d/, "HH:MM")); if (x.h.length > 34 || x.s.length > 48) no("long words", x.h, x.s); } } }
if (process.argv[2] === "-v") { console.log([...said].join("\n")); console.log(Object.entries(seen).sort((a, b) => b[1] - a[1]).map(x => x.join(":")).join(" ")); }
console.log(bad ? "Today: " + bad + " problems" : "Today: " + n + " checks fine, " + Object.keys(seen).length + " places shown, " + empty + " of " + all + " moments with fewer than three"); process.exit(bad ? 1 : 0);
