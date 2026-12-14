// Supabase Edge Function: maps-key
//
// Hands the trip's phones the Google Maps key for the Japan day maps, so nobody pastes a key into
// their phone and the key never sits in the public repo. It is a browser key, locked in Google Cloud
// to the app's website (https://watson3975-maker.github.io/*) and to the Maps JavaScript API and
// Places API (New), so it only works inside the app.
//
// Only the trip's phones can ask: each request is signed with the trip key (checked against the
// TRIP_KEY secret), and asks are capped (table proxy_use, see supabase/proxy.sql).
//
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_MAPS_KEY, TRIP_KEY.
// Optional limits: MAPS_PER_MINUTE (default 30), MAPS_PER_DAY (default 300), MAPS_PER_MONTH (default 0 = none).
// Deploy with JWT verification off: supabase functions deploy maps-key --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const enc = new TextEncoder();
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-trip-ts, x-trip-sig",
  "Access-Control-Max-Age": "86400",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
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

// The phone signs "eoytrip-proxy|<unix seconds>|maps" with the trip key; good for 5 minutes either way.
async function onTrip(req: Request) {
  const ts = req.headers.get("x-trip-ts") ?? "", sig = req.headers.get("x-trip-sig") ?? "", key = env("TRIP_KEY");
  if (!key || !/^\d{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  return same(sig, await hmacHex(key, `eoytrip-proxy|${ts}|maps`));
}

const num = (k: string, d: number) => { const n = parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  if (!(await onTrip(req))) {
    // Why the phone was turned away, for the function's logs only: yes/no facts and the clock gap, never a key.
    const ts = Number(req.headers.get("x-trip-ts") ?? "0"), tk = env("TRIP_KEY"), gk = env("GOOGLE_MAPS_KEY");
    console.warn("trip_auth", JSON.stringify({
      tripKeySet: !!tk, tripKeyLooksLikeGoogleKey: tk.startsWith("AIza"), mapsKeySet: !!gk, mapsKeyLooksLikeGoogleKey: gk.startsWith("AIza"),
      clockGapSeconds: ts ? Math.round(Date.now() / 1000 - ts) : null, signatureShapeOk: /^[0-9a-f]{64}$/.test(req.headers.get("x-trip-sig") ?? ""),
      otherMapsNames: Object.keys(Deno.env.toObject()).filter((k) => /map|google/i.test(k) && k !== "GOOGLE_MAPS_KEY"),
    }));
    return fail(401, "trip_auth", "This phone couldn't show it is on the trip.");
  }

  // A phone telling the server why its Google map failed: logged here so the reason can be read without a screenshot.
  let body: { report?: unknown } = {};
  try { body = await req.json(); } catch { /* empty body */ }
  if (body && body.report) {
    console.warn("maps_report", JSON.stringify(body.report).replace(/AIza[0-9A-Za-z_\-]{10,}/g, "AIza…").slice(0, 1200));
    return new Response(null, { status: 204, headers: CORS });
  }

  const key = env("GOOGLE_MAPS_KEY");
  if (!key) console.warn("no_maps_key", JSON.stringify({ otherMapsNames: Object.keys(Deno.env.toObject()).filter((k) => /map|google/i.test(k)) }));
  if (!key) return fail(503, "no_maps_key", "The day maps aren't switched on yet: the GOOGLE_MAPS_KEY secret is missing.");

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: took, error } = await db.rpc("proxy_take", {
    p_kind: "maps", p_min: num("MAPS_PER_MINUTE", 30), p_day: num("MAPS_PER_DAY", 300), p_month: num("MAPS_PER_MONTH", 0),
  });
  if (error) { console.error("proxy_take", error.message); return fail(500, "server", "The trip server couldn't count this ask."); }
  if (took !== "ok") return fail(429, "rate_limited", took === "minute" ? "Lots of map asks this minute. Try again shortly." : "The trip has used today's map asks.");

  console.log("maps_key_ok");
  return json(200, { key });
});
