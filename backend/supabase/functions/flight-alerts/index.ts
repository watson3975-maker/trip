// Supabase Edge Function: flight-alerts (2.19, Dec 2026)
//
// Run every 10 minutes by pg_cron (supabase/flight_alerts_cron.sql). Looks at each watched flight when it is due
// (every 20 min in the last 3 h, then every 1, 4 and 12 h further out, not at all before two days), and pushes an alert to the
// iPhone app when the gate or terminal changes, the departure time moves or the flight is cancelled, ~40 min before
// boarding, and when it is time to leave for the airport (3 h before international flights, 2 h before domestic).
// Every alert is also logged (flight_alert_log), so the app shows it as a banner on Today even without pushes.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   ALERTS_CRON_SECRET  random text; pg_cron sends it in x-alerts-secret (store the same text in Vault)
//   RAPIDAPI_KEY        the RapidAPI key for AeroDataBox (free Basic plan), shared with flight-status
//   AERODATABOX_KEY     the older api.market key, used only while RAPIDAPI_KEY is not set
//   APNS_KEY            the whole text of the AuthKey_XXXXXXXXXX.p8 file from developer.apple.com
//   APNS_KEY_ID         its 10 character key id
//   APNS_TEAM_ID        the 10 character Apple team id
// Optional: APNS_TOPIC (default com.contracapital.eoytrip), APNS_SANDBOX=1 (try the sandbox first: Xcode debug builds),
//   WATCH_PER_DAY (lookups a day, default 300), WATCH_PER_MONTH (default 0 = none), WATCH_NEAR_MIN (default 20),
//   WATCH_FAR_HOURS (default 12).
// Deploy with JWT verification off (it checks ALERTS_CRON_SECRET itself):
//   supabase functions deploy flight-alerts --no-verify-jwt
// Test push to every phone with alerts on: POST {"test": true} with the x-alerts-secret header.

import { createClient } from "npm:@supabase/supabase-js@2";
import { runOnce, type Store, type Track } from "./job.ts";
import { send, type ApnsCfg } from "./apns.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const num = (k: string, d: number) => { const n = parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

function same(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function apnsCfg(): ApnsCfg | null {
  const key = env("APNS_KEY"), keyId = env("APNS_KEY_ID"), teamId = env("APNS_TEAM_ID");
  if (!key || !keyId || !teamId) return null;
  return { key, keyId, teamId, topic: env("APNS_TOPIC") || "com.contracapital.eoytrip", preferSandbox: env("APNS_SANDBOX") === "1" };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST." });
  if (!same(req.headers.get("x-alerts-secret") ?? "", env("ALERTS_CRON_SECRET"))) return json(401, { error: "Wrong or missing x-alerts-secret." });
  let b: { test?: unknown } = {};
  try { b = await req.json(); } catch { /* an empty body is fine */ }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const apns = apnsCfg();

  if (b.test) {
    if (!apns) return json(503, { error: "APNS_KEY, APNS_KEY_ID and APNS_TEAM_ID aren't all set." });
    const { data: devs } = await db.from("push_devices").select("token, profile, sandbox").eq("alerts_on", true);
    const out = [];
    for (const d of devs ?? []) {
      const s = await send(apns, d.token, { title: "Flight alerts are on", body: "This is a test from the trip's server. Real alerts come when a flight changes." }, d.sandbox);
      if (s.ok && s.sandbox !== d.sandbox) await db.from("push_devices").update({ sandbox: s.sandbox }).eq("token", d.token);
      out.push({ profile: d.profile, token: d.token.slice(0, 6) + "…", ok: s.ok, status: s.status, reason: s.reason, sandbox: s.sandbox });
    }
    return json(200, { sent: out });
  }

  await db.from("flight_alert_job").upsert({ id: 1, ran_at: new Date().toISOString(), note: apns ? "push" : "no APNs key: banner only" });
  const rapid = env("RAPIDAPI_KEY").trim(), api = rapid || env("AERODATABOX_KEY").trim();
  if (!api) return json(503, { error: "RAPIDAPI_KEY is missing." });
  const base = rapid ? "https://aerodatabox.p.rapidapi.com" : "https://prod.api.market/api/v1/aedbx/aerodatabox";
  const auth: Record<string, string> = rapid ? { "x-rapidapi-key": rapid, "x-rapidapi-host": "aerodatabox.p.rapidapi.com" } : { "x-api-market-key": api };

  const store: Store = {
    async due(limit) {
      const { data, error } = await db.from("flight_track").select("trip_hash, no, date, snap, told")
        .eq("done", false).lte("next_at", new Date().toISOString()).order("next_at").limit(limit);
      if (error) throw new Error("flight_track: " + error.message);
      return (data ?? []) as Track[];
    },
    async watchers(t) {
      const { data } = await db.from("flight_watch").select("profile").eq("trip_hash", t.trip_hash).eq("no", t.no).eq("date", t.date);
      return [...new Set((data ?? []).map((r) => r.profile as string))];
    },
    async cached(k) {
      const { data } = await db.from("flight_cache").select("at, status, body").eq("k", k).maybeSingle();
      return data && data.status === 200 ? { at: new Date(data.at).getTime(), body: data.body } : null;
    },
    async saveCache(k, body) { await db.from("flight_cache").upsert({ k, at: new Date().toISOString(), status: 200, body }); },
    async take() {
      const { data, error } = await db.rpc("proxy_take", { p_kind: "watch", p_min: 0, p_day: num("WATCH_PER_DAY", 300), p_month: num("WATCH_PER_MONTH", 0) });
      if (error) throw new Error("proxy_take: " + error.message);
      return String(data);
    },
    async saveTrack(t, p) {
      const row: Record<string, unknown> = { next_at: new Date(p.next_at).toISOString(), done: p.done };
      if (p.checked) row.checked_at = new Date().toISOString();
      if (p.snap !== undefined) row.snap = p.snap;
      if (p.told !== undefined) row.told = p.told;
      const { error } = await db.from("flight_track").update(row).eq("trip_hash", t.trip_hash).eq("no", t.no).eq("date", t.date);
      if (error) throw new Error("save flight_track: " + error.message);
    },
    async log(t, alerts) {
      await db.from("flight_alert_log").insert(alerts.map((a) => ({ trip_hash: t.trip_hash, no: t.no, date: t.date, kind: a.kind, title: a.title, body: a.body })));
    },
    async devices(h, profiles) {
      const { data } = await db.from("push_devices").select("token, profile, sandbox").eq("trip_hash", h).eq("alerts_on", true).in("profile", profiles);
      return data ?? [];
    },
    async deviceSent(token, sandbox) { await db.from("push_devices").update({ sandbox }).eq("token", token); },
    async deviceGone(token) { await db.from("push_devices").delete().eq("token", token); },
  };

  let last = 0; // the free plan takes one request a second
  const rep = await runOnce({
    store,
    lookup: async (no, date) => {
      const gap = last + 1300 - Date.now();
      if (gap > 0) await new Promise((r) => setTimeout(r, gap));
      last = Date.now();
      const r = await fetch(`${base}/flights/number/${encodeURIComponent(no)}/${date}?dateLocalRole=Departure`, { headers: { ...auth, Accept: "application/json" } });
      const text = r.status === 204 ? "[]" : await r.text();
      // which service answered, and its own reason when it refuses a lookup (never the key)
      console.log("flight_up", rapid ? "rapidapi" : "api.market", `${no}|${date}`, r.status, "units left", r.headers.get("x-ratelimit-api-units-remaining") ?? "?",
        r.ok ? "" : text.split(api).join("<key>").replace(/\s+/g, " ").slice(0, 400));
      return { status: r.status, text };
    },
    push: apns ? (token, p, sandbox) => send(apns, token, p, sandbox) : null,
    pace: { nearMin: num("WATCH_NEAR_MIN", 20) || 20, farHours: num("WATCH_FAR_HOURS", 12) || 12 },
  });
  if (rep.errors.length) console.error("flight-alerts", JSON.stringify(rep.errors.slice(0, 10)));
  return json(200, rep);
});
