// Run: node --test backend/supabase/functions/flight-alerts/logic.test.ts   (Node 22.18+; or deno test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { snap, diff, nextIn, merge, dur, HOUR, MIN, type Snap, type Told } from "./logic.ts";

const DEP = Date.parse("2026-12-20T04:45:00Z"); // 13:45 in Seoul
function S(o: Partial<Snap> = {}): Snap {
  return { status: "Expected", sched: DEP, dep: DEP, schedLocal: "13:45", depLocal: "13:45", gate: "", term: "2", from: "ICN", to: "KIX", intl: true, ...o };
}
const kinds = (r: { alerts: { kind: string }[] }) => r.alerts.map((a) => a.kind);
const FAR = DEP - 20 * HOUR; // a time well before any nudge

test("snap reads an AeroDataBox answer", () => {
  const s = snap([{
    status: "Delayed",
    departure: { airport: { iata: "ICN", countryCode: "KR" }, scheduledTime: { utc: "2026-12-20 04:45Z", local: "2026-12-20 13:45+09:00" },
      revisedTime: { utc: "2026-12-20 05:30Z", local: "2026-12-20 14:30+09:00" }, terminal: "2", gate: "251" },
    arrival: { airport: { iata: "KIX", countryCode: "JP" } },
  }])!;
  assert.equal(s.sched, DEP);
  assert.equal(s.dep, DEP + 45 * MIN);
  assert.equal(s.schedLocal, "13:45");
  assert.equal(s.depLocal, "14:30");
  assert.equal(s.gate, "251");
  assert.equal(s.intl, true);
  assert.equal(snap([]), null);
  assert.equal(snap(null), null);
  assert.equal(snap([{ departure: { airport: { countryCode: "JP" } }, arrival: { airport: { countryCode: "JP" } } }])!.intl, false);
  assert.equal(snap([{ departure: {}, arrival: {} }])!.intl, null);
});

test("first look: gate and terminal are taken silently, nothing fires far out", () => {
  const r = diff("KE123", null, S({ gate: "A3" }), FAR);
  assert.deepEqual(r.alerts, []);
  assert.equal(r.told.gate, "A3");
  assert.equal(r.told.dep, DEP);
});

test("first look at an already delayed flight tells the delay", () => {
  const r = diff("KE123", null, S({ dep: DEP + 45 * MIN, depLocal: "14:30" }), FAR);
  assert.deepEqual(kinds(r), ["time"]);
  assert.equal(r.alerts[0].title, "KE123 delayed 45 min");
  assert.match(r.alerts[0].body, /now leaves at 14:30 instead of 13:45/);
});

test("gate change fires once, never twice", () => {
  const t0 = diff("KE123", null, S({ gate: "A3" }), FAR).told;
  const r1 = diff("KE123", t0, S({ gate: "B12" }), FAR);
  assert.deepEqual(kinds(r1), ["gate"]);
  assert.equal(r1.alerts[0].title, "KE123: gate change to B12");
  assert.match(r1.alerts[0].body, /was A3/);
  const r2 = diff("KE123", r1.told, S({ gate: "B12" }), FAR + 10 * MIN);
  assert.deepEqual(r2.alerts, []);
});

test("a gate that disappears from the feed and comes back is not news", () => {
  const t0 = diff("KE123", null, S({ gate: "A3" }), FAR).told;
  const r1 = diff("KE123", t0, S({ gate: "" }), FAR);
  assert.deepEqual(r1.alerts, []);
  assert.deepEqual(diff("KE123", r1.told, S({ gate: "A3" }), FAR).alerts, []);
});

test("terminal change", () => {
  const t0 = diff("KE123", null, S({ term: "1" }), FAR).told;
  const r = diff("KE123", t0, S({ term: "2" }), FAR);
  assert.deepEqual(kinds(r), ["term"]);
  assert.match(r.alerts[0].body, /Terminal 2 \(was Terminal 1\)/);
  const g = diff("KE123", diff("KE123", null, S({ term: "I" }), FAR).told, S({ term: "D" }), FAR);
  assert.match(g.alerts[0].body, /Domestic \(was International\)/);
});

test("delays: small wobbles are quiet, real moves fire once each, back on time is told", () => {
  let t = diff("KE123", null, S(), FAR).told;
  let r = diff("KE123", t, S({ dep: DEP + 5 * MIN, depLocal: "13:50" }), FAR);
  assert.deepEqual(r.alerts, []); t = r.told;
  r = diff("KE123", t, S({ dep: DEP + 40 * MIN, depLocal: "14:25" }), FAR);
  assert.deepEqual(kinds(r), ["time"]); assert.equal(r.alerts[0].title, "KE123 delayed 40 min"); t = r.told;
  r = diff("KE123", t, S({ dep: DEP + 45 * MIN, depLocal: "14:30" }), FAR);
  assert.deepEqual(r.alerts, [], "5 more minutes is not news"); t = r.told;
  r = diff("KE123", t, S({ dep: DEP + 90 * MIN, depLocal: "15:15" }), FAR);
  assert.equal(r.alerts[0].title, "KE123 delayed 1 h 30");
  assert.match(r.alerts[0].body, /instead of 14:25\. First planned for 13:45/); t = r.told;
  r = diff("KE123", t, S(), FAR);
  assert.equal(r.alerts[0].title, "KE123 is back on time");
  r = diff("KE123", diff("KE123", null, S(), FAR).told, S({ dep: DEP - 20 * MIN, depLocal: "13:25" }), FAR);
  assert.equal(r.alerts[0].title, "KE123 leaves 20 min earlier");
});

test("cancellation fires once and nothing else with it", () => {
  const t0 = diff("KE123", null, S({ gate: "A3" }), FAR).told;
  const r = diff("KE123", t0, S({ status: "Canceled", gate: "B1", dep: DEP + HOUR }), FAR);
  assert.deepEqual(kinds(r), ["cancel"]);
  assert.equal(r.alerts[0].title, "KE123 is cancelled");
  assert.deepEqual(diff("KE123", r.told, S({ status: "Canceled" }), FAR + MIN).alerts, []);
});

test("leave for the airport: 3 h before international, 2 h before domestic, once", () => {
  let r = diff("KE123", null, S(), DEP - 3 * HOUR - 10 * MIN);
  assert.deepEqual(r.alerts, []);
  r = diff("KE123", r.told, S(), DEP - 3 * HOUR - 2 * MIN);
  assert.deepEqual(kinds(r), ["leave"]);
  assert.match(r.alerts[0].body, /leaves from ICN at 13:45\. About 3 h to go, Terminal 2\./);
  assert.deepEqual(diff("KE123", r.told, S(), DEP - 2 * HOUR).alerts, []);
  const d = diff("GK201", null, S({ intl: false }), DEP - 2 * HOUR);
  assert.deepEqual(kinds(d), ["leave"]); assert.match(d.alerts[0].body, /About 2 h to go/);
  assert.deepEqual(diff("GK201", null, S({ intl: false }), DEP - 2 * HOUR - 20 * MIN).alerts, []);
});

test("leave nudge follows a delay", () => {
  const late = S({ dep: DEP + 2 * HOUR, depLocal: "15:45" });
  const t = diff("KE123", null, late, FAR).told; // the delay is told far out
  assert.deepEqual(diff("KE123", t, late, DEP - 3 * HOUR).alerts, [], "not yet: the flight now leaves 2 h later");
  const r = diff("KE123", t, late, DEP - HOUR);
  assert.deepEqual(kinds(r), ["leave"]);
  assert.match(r.alerts[0].body, /at 15:45 \(delayed 2 h\)/);
});

test("too late for the nudge: marked done, not sent", () => {
  const r = diff("KE123", null, S(), DEP - HOUR);
  assert.ok(!kinds(r).includes("leave"));
  assert.equal(r.told.leave, true);
});

test("boarding in ~40 min with the gate, then a gate that arrives later", () => {
  let t = diff("KE123", null, S(), DEP - 2 * HOUR).told; // leave is past by now: marked, not sent
  let r = diff("KE123", t, S({ gate: "251" }), DEP - 80 * MIN);
  assert.deepEqual(kinds(r), ["board"]);
  assert.equal(r.alerts[0].title, "KE123: Boarding in ~40 min, gate 251");
  assert.deepEqual(diff("KE123", r.told, S({ gate: "251" }), DEP - 70 * MIN).alerts, []);
  // no gate yet when boarding is near
  t = diff("KE123", null, S(), DEP - 2 * HOUR).told;
  r = diff("KE123", t, S(), DEP - 80 * MIN);
  assert.match(r.alerts[0].body, /gate isn't on the screens yet/);
  r = diff("KE123", r.told, S({ gate: "251" }), DEP - 70 * MIN);
  assert.deepEqual(kinds(r), ["gate"]); assert.equal(r.alerts[0].title, "KE123: gate 251");
});

test("after departure, nothing more", () => {
  const t = diff("KE123", null, S({ gate: "A3" }), FAR).told;
  assert.deepEqual(diff("KE123", t, S({ status: "Departed", gate: "B9" }), DEP + 5 * MIN).alerts, []);
});

test("nextIn paces the lookups", () => {
  assert.equal(nextIn(S(), "2026-12-20", DEP - 3 * HOUR), 19 * MIN);
  assert.equal(nextIn(S(), "2026-12-20", DEP - 30 * HOUR), 6 * HOUR - MIN);
  assert.equal(nextIn(S(), "2026-12-20", DEP - 26 * HOUR), 2 * HOUR - MIN);
  assert.equal(nextIn(S(), "2026-12-20", DEP - 5 * 24 * HOUR), 3 * 24 * HOUR);
  assert.equal(nextIn(S({ status: "Departed" }), "2026-12-20", DEP), null);
  assert.equal(nextIn(S({ status: "Canceled" }), "2026-12-20", FAR), null);
  assert.equal(nextIn(null, "2026-12-20", Date.parse("2026-12-20T02:00:00Z")), 2 * HOUR - MIN);
  assert.equal(nextIn(null, "2026-12-18", Date.parse("2026-12-20T02:00:00Z")), null);
  assert.equal(nextIn(S(), "2026-12-20", DEP - 3 * HOUR, { nearMin: 15, farHours: 6 }), 14 * MIN);
});

test("merge makes one push from several alerts", () => {
  assert.equal(merge("KE1", []), null);
  const m = merge("KE1", [{ kind: "gate", title: "G", body: "g." }, { kind: "time", title: "T", body: "t." }])!;
  assert.equal(m.kind, "time"); assert.equal(m.title, "T (+1 more)"); assert.equal(m.body, "t. g.");
});

test("dur", () => { assert.equal(dur(45 * MIN), "45 min"); assert.equal(dur(65 * MIN), "1 h 05"); assert.equal(dur(-2 * HOUR), "2 h"); });

export type _ = Told;
