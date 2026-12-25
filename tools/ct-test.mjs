// Checks the Cape Town planner's thinking (ct.js) on made-up days: node tools/ct-test.mjs. No browser needed, about 5 seconds.
import fs from "fs"; import vm from "vm";
const dir = decodeURIComponent(new URL("..", import.meta.url).pathname), w = { console }; w.window = w; vm.createContext(w);
for (const f of ["ct-data.js", "ct.js"]) vm.runInContext(fs.readFileSync(dir + f, "utf8"), w, { filename: f });
const { CT, CTD } = w, P = CT.P, base = { at: [-33.93, 18.42] }, C = (date, o = {}) => ({ date, base, start: 540, ...o });
let bad = 0; const ok = (n, x, more) => { if (!x) { bad++; console.log("FAIL " + n + (more ? ": " + more : "")); } };
const day = (picks, c, o = {}) => { const r = CT.build({ picks, ...o }, c), R = CT.rate(r); return { r, R, ids: r.stops.map(s => s.id), at: id => (r.stops.find(s => s.id === id) || {}).s, has: k => R.issues.some(x => x.k === k) }; };
// the data
ok("116 places", CTD.places.length === 116, CTD.places.length); ok("every type has places", CTD.types.every(t => CTD.places.some(p => p.t === t[0])));
for (const p of CTD.places) { ok("texts of " + p.id, p.n && p.l && p.d && p.tip && p.c && p.m > 0); ok("picture of " + p.id, p.p && p.p[2] && p.p[3]); ok("area of " + p.id, CTD.areas[p.a]); ok("dash in " + p.id, !/[–—]| - /.test([p.n, p.l, p.d, p.tip, p.c, p.bg].join(" "))); }
// the order
let d = day(["signal", "zeitz", "jarryds", "bokaap", "unamas", "districtsix"], C("2026-12-28"));
ok("breakfast first", d.ids[0] === "jarryds", d.ids); ok("sunset place late", d.at("signal") > 18 * 60, d.at("signal")); ok("times go up", d.r.stops.every((s, i, a) => !i || s.s >= a[i - 1].e)); ok("a good city day", d.R.bad === 0, JSON.stringify(d.R.issues));
ok("same picks, same day", JSON.stringify(day(["districtsix", "unamas", "bokaap", "jarryds", "zeitz", "signal"], C("2026-12-28")).ids) === JSON.stringify(d.ids));
d = day(["lions", "muizenberg", "signal"], C("2026-12-28")); ok("a hard walk early", d.ids[0] === "lions", d.ids);
// the check
d = day(["zeitz", "bokaap"], C("2026-12-25")); ok("closed on Christmas", d.has("closed") && !d.ids.includes("zeitz"));
d = day(["blouberg", "capepoint", "stellenbosch"], C("2026-12-28")); ok("too far apart", d.has("far") || d.has("long"), JSON.stringify(d.R.issues.map(x => x.k)));
d = day(["groot", "surf"], C("2026-12-28"), { order: ["groot", "surf"], man: 1 }); ok("sport after wine", d.has("wine"));
d = day(["kirstenbosch", "glen", "signal", "unamas"], C("2026-12-29", { limit: { at: 1020, why: "a plan" } })); ok("back too late", d.has("limit"));
const wx = { z: { city: { "2026-12-28": Array(24).fill([24, 52, 80, 0]) } } }; d = day(["table", "zeitz"], C("2026-12-28", { wx })); ok("wind on the mountain", d.R.issues.some(x => x.k === "wind"), JSON.stringify(d.R.issues));
// better ideas: each one has a reason, and doing it never makes the day worse
for (const [date, picks] of [["2026-12-28", ["norval", "muizenberg", "lions", "signal"]], ["2026-12-27", ["slavelodge", "bokaap", "penguins", "willoughby"]], ["2026-12-29", ["groot", "surf", "blouberg", "unamas"]]]) {
  const c = C(date), t = Date.now(), I = CT.ideas({ picks }, c, { days: [] }), was = CT.rate(CT.build({ picks }, c)); ok("ideas for " + date, I.length > 0);
  for (const x of I) { ok("reason of " + x.t, x.why && x.why.length > 12); if (x.day && x.day.picks) { const now = CT.rate(CT.build({ ...x.day }, c)); ok("not worse: " + x.t, now.bad <= was.bad); } } ok("quick enough", Date.now() - t < 4000, Date.now() - t);
}
{ const l = CT.ideas({ picks: ["lions", "biesmiellah", "signal"] }, C("2026-12-25"), { days: ["2027-01-01"].map(d => ({ date: d, day: { picks: [] }, ctx: C(d) })) }).filter(x => x.k === "move"); ok("a move to the same weekday a week later names the date", l.every(x => /Friday 1 January/.test(x.t)), l.map(x => x.t).join()); }
// plus finds the day by itself: closed days never win, the day with something close by does, and there is always a reason in a few words
{ const D10 = [...Array(9)].map((_, i) => new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10)), L = (have = {}) => D10.map(d => ({ date: d, day: { picks: have[d] || [] }, ctx: C(d), from: 0 }));
  for (const p of CTD.places) { const l = CT.when(p.id, L()), b = l[0]; ok("a day for " + p.id, l.length === 9 && b.why && b.why.length < 80 && !/undefined|NaN/.test(l.map(x => x.why + x.t).join())); if (b.k !== "closed") ok("open on its best day: " + p.id, CT.hours(p, b.date) && b.v !== "no", b.date + " " + b.why); }
  const h = { "2026-12-28": ["lions", "zeitz"], "2026-12-29": ["muizenberg", "kalkbay"] }; ok("St James next to Muizenberg", CT.when("stjames", L(h))[0].date === "2026-12-29", JSON.stringify(CT.when("stjames", L(h))[0])); ok("Bo-Kaap with the city day", CT.when("bokaap", L(h))[0].date === "2026-12-28", JSON.stringify(CT.when("bokaap", L(h))[0]));
  const w = { z: { city: { "2026-12-26": Array(24).fill([24, 55, 85, 0]) } } }; ok("not on the windy day", CT.when("table", [{ date: "2026-12-26", day: { picks: [] }, ctx: C("2026-12-26", { wx: w }), from: 0 }, { date: "2026-12-28", day: { picks: [] }, ctx: C("2026-12-28", { wx: w }), from: 0 }])[0].date === "2026-12-28");
  const full = CT.when("silo", L({ "2026-12-26": ["zeitz", "bokaap", "districtsix", "slavelodge", "gallery", "signal"] }))[0]; ok("a full day is left alone", full.date !== "2026-12-26", JSON.stringify(full)); }
for (const t of CTD.eves) for (const start of [945, 1050]) for (const date of ["2026-12-26", "2026-12-28", "2027-01-02"]) { const c = { ...C(date), start }, r = CT.build({ picks: CT.tidy(t[4], c) }, c); ok("ready made evening " + t[1] + " on " + date, CT.rate(r).bad === 0 && r.stops.length > 1, r.stops.map(v => v.id).join()); }
for (const t of CTD.themes) for (const date of ["2026-12-26", "2026-12-28", "2027-01-02"]) { const c = C(date), R = CT.rate(CT.build({ picks: CT.tidy(t[4], c) }, c)); ok("ready made day " + t[1] + " on " + date, R.bad === 0, JSON.stringify(R.issues.filter(x => x.lv === "bad"))); }
console.log(bad ? bad + " planner checks FAILED" : "Planner check ok: " + CTD.places.length + " places, " + CTD.themes.length + " ready made days, " + CTD.eves.length + " evenings"); process.exit(bad ? 1 : 0);
