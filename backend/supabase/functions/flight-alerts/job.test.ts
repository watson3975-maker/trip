// Run: node --test backend/supabase/functions/flight-alerts/*.test.ts   (Node 22.18+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { runOnce, type Store, type Track, type Device } from "./job.ts";
import { importP8, providerToken, send, payload } from "./apns.ts";
import { MIN, HOUR } from "./logic.ts";

const DEP = Date.parse("2026-12-20T04:45:00Z");
function answer(o: { gate?: string; rev?: string; status?: string } = {}) {
  return JSON.stringify([{ status: o.status ?? "Expected", departure: {
    airport: { iata: "ICN", countryCode: "KR" }, scheduledTime: { utc: "2026-12-20 04:45Z", local: "2026-12-20 13:45+09:00" },
    ...(o.rev ? { revisedTime: { utc: `2026-12-20 ${o.rev}Z`, local: "2026-12-20 14:30+09:00" } } : {}), terminal: "2", gate: o.gate ?? "" },
    arrival: { airport: { iata: "KIX", countryCode: "JP" } } }]);
}

function fake(tracks: Track[], devices: Device[], watchers = ["main"]) {
  const s = { tracks, devices, cache: new Map<string, { at: number; body: string }>(), logged: [] as string[], taken: 0, cap: 100, saved: [] as unknown[], gone: [] as string[] };
  const store: Store = {
    async due(limit) { return s.tracks.slice(0, limit); },
    async watchers() { return watchers; },
    async cached(k) { return s.cache.get(k) ?? null; },
    async saveCache(k, body) { s.cache.set(k, { at: now, body }); },
    async take() { return s.taken++ < s.cap ? "ok" : "day"; },
    async saveTrack(t, p) { s.saved.push({ no: t.no, ...p }); if (p.snap !== undefined) t.snap = p.snap; if (p.told !== undefined) t.told = p.told; },
    async log(_t, a) { s.logged.push(...a.map((x) => x.kind)); },
    async devices(_h, profiles) { return s.devices.filter((d) => profiles.includes(d.profile)); },
    async deviceSent(token, sb) { const d = s.devices.find((x) => x.token === token); if (d) d.sandbox = sb; },
    async deviceGone(token) { s.gone.push(token); s.devices = s.devices.filter((d) => d.token !== token); },
  };
  return { s, store };
}
let now = DEP - 5 * HOUR;

test("a delay is looked up once, logged, pushed once; the next round is quiet", async () => {
  const t: Track = { trip_hash: "h", no: "KE123", date: "2026-12-20", snap: null, told: null };
  const { s, store } = fake([t], [{ token: "aa", profile: "main", sandbox: null }, { token: "bb", profile: "sam", sandbox: false }]);
  let body = answer({ rev: "05:30" }), lookups = 0;
  const pushes: string[] = [];
  const deps = { store, now: () => now, lookup: async () => { lookups++; return { status: 200, text: body }; },
    push: async (tok: string, p: { title: string }) => { pushes.push(tok + ":" + p.title); return { ok: true, sandbox: false, gone: false, status: 200, reason: "" }; } };
  let rep = await runOnce(deps);
  assert.equal(rep.looked, 1); assert.equal(rep.alerts, 1); assert.equal(rep.pushed, 1);
  assert.deepEqual(pushes, ["aa:KE123 delayed 45 min"], "only the watching profile's phone");
  assert.equal(s.devices[0].sandbox, false, "the environment that worked is remembered");
  const saved = s.saved.at(-1) as { next_at: number; done: boolean };
  assert.equal(saved.next_at, now + 10 * MIN); assert.equal(saved.done, false);

  rep = await runOnce(deps); // within 4 minutes: from the shared cache, nothing new
  assert.equal(rep.fromCache, 1); assert.equal(lookups, 1); assert.equal(rep.alerts, 0); assert.equal(pushes.length, 1);

  now += 10 * MIN; body = answer({ rev: "05:30", gate: "B12" }); // first gate: quiet
  rep = await runOnce(deps); assert.equal(rep.alerts, 0);
  now += 10 * MIN; body = answer({ rev: "05:30", gate: "C3" }); // gate change
  rep = await runOnce(deps);
  assert.equal(pushes.at(-1), "aa:KE123: gate change to C3");
  assert.deepEqual(s.logged, ["time", "gate"]);
});

test("no APNs key yet: alerts are still logged for the banner", async () => {
  now = DEP - 5 * HOUR;
  const t: Track = { trip_hash: "h", no: "KE123", date: "2026-12-20", snap: null, told: null };
  const { s, store } = fake([t], [{ token: "aa", profile: "main", sandbox: null }]);
  const rep = await runOnce({ store, now: () => now, lookup: async () => ({ status: 200, text: answer({ status: "Canceled" }) }), push: null });
  assert.deepEqual(s.logged, ["cancel"]); assert.equal(rep.pushed, 0);
  assert.equal((s.saved.at(-1) as { done: boolean }).done, true, "a cancelled flight is not looked at again");
});

test("dead tokens are dropped, the daily cap holds, nobody watching ends the track", async () => {
  now = DEP - 5 * HOUR;
  const a: Track = { trip_hash: "h", no: "KE1", date: "2026-12-20", snap: null, told: null };
  const b: Track = { trip_hash: "h", no: "KE2", date: "2026-12-20", snap: null, told: null };
  const { s, store } = fake([a, b], [{ token: "dead", profile: "main", sandbox: null }]);
  s.cap = 1;
  const rep = await runOnce({ store, now: () => now, lookup: async () => ({ status: 200, text: answer({ status: "Canceled" }) }),
    push: async () => ({ ok: false, sandbox: null, gone: true, status: 410, reason: "Unregistered" }) });
  assert.deepEqual(s.gone, ["dead"]);
  assert.equal(rep.capped, "day"); assert.equal(rep.looked, 1);
  assert.equal((s.saved.at(-1) as { next_at: number }).next_at, now + 30 * MIN);

  const c: Track = { trip_hash: "h", no: "KE3", date: "2026-12-20", snap: null, told: null };
  const f = fake([c], [], []);
  await runOnce({ store: f.store, now: () => now, lookup: async () => { throw new Error("should not look"); }, push: null });
  assert.equal((f.s.saved[0] as { done: boolean }).done, true);
});

test("a failed lookup is retried in 10 minutes, not counted as news", async () => {
  now = DEP - 5 * HOUR;
  const t: Track = { trip_hash: "h", no: "KE9", date: "2026-12-20", snap: null, told: null };
  const { s, store } = fake([t], []);
  const rep = await runOnce({ store, now: () => now, lookup: async () => ({ status: 500, text: "" }), push: null });
  assert.equal(rep.errors.length, 1); assert.deepEqual(s.logged, []);
  assert.equal((s.saved[0] as { next_at: number }).next_at, now + 10 * MIN);
});

// APNs: the provider token must verify with the key's public half
async function p8() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
  const b64 = btoa(String.fromCharCode(...der)).replace(/(.{64})/g, "$1\n");
  return { pem: `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----\n`, pub: kp.publicKey };
}
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

test("APNs provider token is a valid ES256 JWT", async () => {
  const { pem, pub } = await p8();
  for (const text of [pem, pem.replace(/\n/g, "\\n")]) { // as pasted, or with \n written out
    const jwt = await providerToken(await importP8(text), "ABC123DEFG", "TEAM123456", 1797300000);
    const [h, c, sig] = jwt.split(".");
    assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64(h))), { alg: "ES256", kid: "ABC123DEFG" });
    assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64(c))), { iss: "TEAM123456", iat: 1797300000 });
    assert.equal(unb64(sig).length, 64);
    assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unb64(sig), new TextEncoder().encode(`${h}.${c}`)));
  }
});

test("APNs send: headers, payload, sandbox fallback on BadDeviceToken", async () => {
  const { pem } = await p8();
  const cfg = { key: pem, keyId: "K", teamId: "T", topic: "com.contracapital.eoytrip" };
  const calls: { url: string; h: Record<string, string>; b: any }[] = [];
  const fetcher = (async (url: string, init: any) => {
    calls.push({ url, h: init.headers, b: JSON.parse(init.body) });
    return url.includes("sandbox") ? new Response(null, { status: 200 }) : new Response(JSON.stringify({ reason: "BadDeviceToken" }), { status: 400 });
  }) as typeof fetch;
  const r = await send(cfg, "abcd", { title: "T", body: "B", data: { no: "KE1", date: "2026-12-20" }, collapse: "KE1|2026-12-20|gate" }, null, fetcher);
  assert.equal(r.ok, true); assert.equal(r.sandbox, true);
  assert.equal(calls[0].url, "https://api.push.apple.com/3/device/abcd");
  assert.equal(calls[1].url, "https://api.sandbox.push.apple.com/3/device/abcd");
  assert.equal(calls[0].h["apns-topic"], "com.contracapital.eoytrip");
  assert.equal(calls[0].h["apns-push-type"], "alert");
  assert.match(calls[0].h.authorization, /^bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  assert.deepEqual(calls[0].b, payload({ title: "T", body: "B", data: { no: "KE1", date: "2026-12-20" } }));
  assert.deepEqual(calls[0].b.trip, { no: "KE1", date: "2026-12-20" });

  const gone = await send(cfg, "abcd", { title: "T", body: "B" }, false, (async () => new Response(JSON.stringify({ reason: "Unregistered" }), { status: 410 })) as typeof fetch);
  assert.equal(gone.gone, true);
  const both = await send(cfg, "abcd", { title: "T", body: "B" }, null, (async () => new Response(JSON.stringify({ reason: "BadDeviceToken" }), { status: 400 })) as typeof fetch);
  assert.equal(both.gone, true);
  const key = await send(cfg, "abcd", { title: "T", body: "B" }, null, (async () => new Response(JSON.stringify({ reason: "InvalidProviderToken" }), { status: 403 })) as typeof fetch);
  assert.equal(key.ok, false); assert.equal(key.gone, false, "a key problem never deletes a phone");
});
