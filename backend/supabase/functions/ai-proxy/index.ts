// Supabase Edge Function: ai-proxy
//
// The app's built-in Claude (the sparkle guide, taxi cards, receipt scan) calls this instead of
// api.anthropic.com, so nobody has to paste a Claude key into their phone. This function adds the
// ANTHROPIC_API_KEY secret and passes the request on, streaming the answer straight back.
//
// Only the trip's phones can use it: each request carries a signature made from the trip key that
// every phone works out from its own encrypted trip file, checked here against the TRIP_KEY secret.
// Use is also capped per minute and per day (table proxy_use, see supabase/proxy.sql).
//
// Secrets (Supabase > Edge Functions > Secrets): ANTHROPIC_API_KEY, TRIP_KEY.
// Optional limits: AI_PER_MINUTE (default 20), AI_PER_DAY (default 400), AI_PER_MONTH (default 0 = none).
// Deploy with JWT verification off: supabase functions deploy ai-proxy --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const enc = new TextEncoder();
const MODELS = new Set(["claude-opus-5-5"]);
const WEB_TOOLS = new Set(["web_search_20250305"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-trip-ts, x-trip-sig",
  "Access-Control-Max-Age": "86400",
};

function fail(status: number, type: string, message: string) {
  return new Response(JSON.stringify({ type: "error", error: { type, message } }), {
    status, headers: { ...CORS, "Content-Type": "application/json" },
  });
}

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

// The phone signs "eoytrip-proxy|<unix seconds>|ai" with the trip key; good for 5 minutes either way.
async function onTrip(req: Request) {
  const ts = req.headers.get("x-trip-ts") ?? "", sig = req.headers.get("x-trip-sig") ?? "", key = env("TRIP_KEY");
  if (!key || !/^\d{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  return same(sig, await hmacHex(key, `eoytrip-proxy|${ts}|ai`));
}

const num = (k: string, d: number) => { const n = parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  if (!(await onTrip(req))) return fail(401, "trip_auth", "This phone couldn't show it is on the trip.");
  if (!env("ANTHROPIC_API_KEY")) return fail(503, "no_server_key", "The trip's Claude key isn't set up on the server yet.");

  const raw = await req.text();
  if (raw.length > 12_000_000) return fail(413, "too_big", "That is too much to send at once.");
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return fail(400, "bad_request", "The request wasn't JSON."); }
  if (!MODELS.has(String(b.model)) || !Array.isArray(b.messages)) return fail(400, "bad_request", "Unexpected request.");

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: took, error } = await db.rpc("proxy_take", {
    p_kind: "ai", p_min: num("AI_PER_MINUTE", 20), p_day: num("AI_PER_DAY", 400), p_month: num("AI_PER_MONTH", 0),
  });
  if (error) { console.error("proxy_take", error.message); return fail(500, "server", "The trip server couldn't count this request."); }
  if (took !== "ok") return fail(429, "rate_limited", took === "minute" ? "Lots of questions this minute. Wait a moment, then try again." : took === "day" ? "The trip has used today's Claude questions. Try again tomorrow." : "The trip has used this month's Claude questions.");

  // Only the parts the app uses go on, with a ceiling on the answer length.
  const body: Record<string, unknown> = { model: b.model, max_tokens: Math.min(Number(b.max_tokens) || 1000, 8000), messages: b.messages };
  for (const k of ["system", "stream", "output_config", "fallbacks"]) if (b[k] !== undefined) body[k] = b[k];
  // Web search (Dec 14 2026, Bob: the guide should look things up so answers are up to date). Only Claude's own
  // web search tool is let through, at most 3 searches per question; any other tool is refused.
  if (b.tools !== undefined) {
    const t = Array.isArray(b.tools) && b.tools.length === 1 ? b.tools[0] as Record<string, unknown> : null;
    if (!t || !WEB_TOOLS.has(String(t.type)) || t.name !== "web_search") return fail(400, "bad_request", "Only web search is allowed.");
    const ws: Record<string, unknown> = { type: t.type, name: "web_search", max_uses: Math.max(1, Math.min(Number(t.max_uses) || 3, 3)) };
    const loc = t.user_location as Record<string, unknown> | undefined;
    if (loc && typeof loc === "object") {
      const ul: Record<string, string> = { type: "approximate" };
      for (const k of ["city", "region", "country", "timezone"]) if (typeof loc[k] === "string" && (loc[k] as string).length <= 64) ul[k] = loc[k] as string;
      if (Object.keys(ul).length > 1) ws.user_location = ul;
    }
    body.tools = [ws];
  }
  const headers: Record<string, string> = { "content-type": "application/json", "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" };
  if (body.fallbacks !== undefined) headers["anthropic-beta"] = "server-side-fallback-2026-07-01";

  let up: Response;
  try {
    up = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers, body: JSON.stringify(body), signal: req.signal });
  } catch (e) {
    return fail(502, "upstream", "The trip server couldn't reach Claude (" + String(e).slice(0, 120) + ").");
  }
  if (up.status === 401 || up.status === 403) {
    const t = await up.text();
    let m = ""; try { m = JSON.parse(t).error.message; } catch { /* not json */ }
    return fail(502, "server_key", "Claude refused the trip's key on the server" + (m ? ": " + m : "."));
  }
  return new Response(up.body, {
    status: up.status,
    headers: { ...CORS, "Content-Type": up.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" },
  });
});
