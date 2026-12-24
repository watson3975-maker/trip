// Supabase Edge Function: flight-status
//
// Live gates, delays and bag belts for the app's flight cards, from AeroDataBox through RapidAPI,
// with the RAPIDAPI_KEY secret kept here so nobody pastes a key into their phone. Answers are
// kept for 10 minutes (table flight_cache), so both phones looking at the same flight cost one lookup, and flights
// more than two days off are not looked up at all: the free plan has 400 units a month, 2 a lookup.
//
// Only the trip's phones can use it: each request is signed with the trip key (checked against the
// TRIP_KEY secret), and lookups are capped (table proxy_use, see supabase/proxy.sql).
//
// Secrets (Supabase > Edge Functions > Secrets): RAPIDAPI_KEY (AeroDataBox on RapidAPI), TRIP_KEY.
// AERODATABOX_KEY (the older api.market key) is used only while RAPIDAPI_KEY is not set.
// Optional limits: FLIGHT_PER_MINUTE (default 10), FLIGHT_PER_DAY (default 20), FLIGHT_PER_MONTH (default 0 = none).
// Deploy with JWT verification off: supabase functions deploy flight-status --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const enc = new TextEncoder();
const KEEP_MS = 10 * 60_000;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-trip-ts, x-trip-sig",
  "Access-Control-Max-Age": "86400",
};

function json(status: number, body: unknown, extra: Record<string, string> = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}
const fail = (status: number, type: string, message: string) => json(status, { error: { type, message } });

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function hmacHex(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The phone signs "eoytrip-proxy|<unix seconds>|flight" with the trip key; good for 5 minutes either way.
async function onTrip(req: Request) {
  const ts = req.headers.get("x-trip-ts") ?? "", sig = req.headers.get("x-trip-sig") ?? "", key = env("TRIP_KEY");
  if (!key || !/^\d{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  return same(sig, await hmacHex(key, `eoytrip-proxy|${ts}|flight`));
}

const num = (k: string, d: number) => { const n = parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  if (!(await onTrip(req))) return fail(401, "trip_auth", "This phone couldn't show it is on the trip.");

  let b: { no?: unknown; date?: unknown; fresh?: unknown };
  try { b = await req.json(); } catch { return fail(400, "bad_request", "The request wasn't JSON."); }
  const no = String(b.no ?? "").toUpperCase(), date = String(b.date ?? "");
  if (!/^[A-Z0-9]{2}\d{1,4}$/.test(no) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, "bad_request", "Unexpected flight number or date.");
  const k = `${no}|${date}`;

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: hit } = await db.from("flight_cache").select("at, status, body").eq("k", k).maybeSingle();
  const age = hit ? Date.now() - new Date(hit.at).getTime() : Infinity;
  if (hit && age < (b.fresh ? 2 * 60_000 : KEEP_MS)) return json(hit.status, hit.body, { "X-Cache": "hit" });

  // too early for gates and delays: say "no live data yet" without spending a lookup
  if (Date.parse(date + "T00:00:00Z") - Date.now() > 48 * 3600_000) return json(200, "[]", { "X-Cache": "early" });

  const rapid = env("RAPIDAPI_KEY").trim(), api = rapid || env("AERODATABOX_KEY").trim();
  if (!api) return fail(503, "no_flight_key", "Live flight status isn't switched on yet: the RAPIDAPI_KEY secret is missing.");
  const base = rapid ? "https://aerodatabox.p.rapidapi.com" : "https://prod.api.market/api/v1/aedbx/aerodatabox";
  const auth: Record<string, string> = rapid ? { "x-rapidapi-key": rapid, "x-rapidapi-host": "aerodatabox.p.rapidapi.com" } : { "x-api-market-key": api };

  const { data: took, error } = await db.rpc("proxy_take", {
    p_kind: "flight", p_min: num("FLIGHT_PER_MINUTE", 10), p_day: num("FLIGHT_PER_DAY", 20), p_month: num("FLIGHT_PER_MONTH", 0),
  });
  if (error) { console.error("proxy_take", error.message); return fail(500, "server", "The trip server couldn't count this lookup."); }
  if (took !== "ok") {
    if (hit) return json(hit.status, hit.body, { "X-Cache": "stale" });
    return fail(429, "rate_limited", took === "minute" ? "Lots of lookups this minute. Try again shortly." : took === "day" ? "The trip has used today's flight lookups." : "The trip has used this month's flight lookups.");
  }

  const ask = () => fetch(`${base}/flights/number/${encodeURIComponent(no)}/${date}?dateLocalRole=Departure`, { headers: { ...auth, Accept: "application/json" } });
  let up: Response;
  try {
    up = await ask();
    if (up.status === 429) { await up.body?.cancel(); await new Promise((r) => setTimeout(r, 1500)); up = await ask(); } // the free plan takes one request a second
  } catch (e) {
    if (hit) return json(hit.status, hit.body, { "X-Cache": "stale" });
    return fail(502, "upstream", "The trip server couldn't reach the flight service (" + String(e).slice(0, 120) + ").");
  }
  const text = up.status === 204 ? "[]" : await up.text();
  // keep the service's own reason in the logs when it refuses a lookup (never the key)
  if (!up.ok) console.error("flight_up", rapid ? "rapidapi" : "api.market", k, up.status, text.split(api).join("<key>").replace(/\s+/g, " ").slice(0, 400));
  if (up.status === 401 || up.status === 403) return fail(502, "server_key", "The flight service refused the key on the server.");
  if (up.status === 429) return hit ? json(hit.status, hit.body, { "X-Cache": "stale" }) : fail(429, "limit", "The flight service's monthly lookups are used up.");
  const status = up.status === 204 ? 200 : up.status;
  if (up.ok) await db.from("flight_cache").upsert({ k, at: new Date().toISOString(), status, body: text });
  return json(status, up.ok ? text : { error: { type: "upstream", message: `Flight service answered ${up.status}.` } });
});
