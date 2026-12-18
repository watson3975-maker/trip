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
// With an OPENROUTER_API_KEY secret the questions go to OpenRouter instead (Dec 17 2026), which takes the same request
// format and answers in the same shape, so the app doesn't change. Remove that secret to go back to Claude.
//
// Secrets (Supabase > Edge Functions > Secrets): TRIP_KEY, and OPENROUTER_API_KEY or ANTHROPIC_API_KEY.
// Optional, with OpenRouter: AI_MODEL (default openai/gpt-6-luna), AI_EFFORT (default high).
// Optional limits: AI_PER_MINUTE (default 20), AI_PER_DAY (default 400), AI_PER_MONTH (default 0 = none).
// Deploy with JWT verification off: supabase functions deploy ai-proxy --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const enc = new TextEncoder();
// the three the app lets each phone choose between
const MODELS = new Set(["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"]);
const WEB_TOOLS = new Set(["web_search_20250305"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-trip-ts, x-trip-sig, x-trip-enc, x-trip-hold",
  "Access-Control-Max-Age": "86400",
};

// Who answers: OpenRouter when its key is set, otherwise Claude directly.
const viaRouter = () => !!env("OPENROUTER_API_KEY");
const upUrl = () => viaRouter() ? "https://openrouter.ai/api/v1/messages" : "https://api.anthropic.com/v1/messages";
const upName = () => viaRouter() ? "OpenRouter" : "Claude";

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

// gzip in, at most 12 MB out
async function unpack(req: Request) {
  if (!req.body) return "";
  const r = req.body.pipeThrough(new DecompressionStream("gzip")).getReader(), parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > 12_000_000) { await r.cancel(); throw new Error("too big"); }
    parts.push(value);
  }
  const all = new Uint8Array(n); let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return new TextDecoder().decode(all);
}

const num = (k: string, d: number) => { const n = parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  if (!(await onTrip(req))) return fail(401, "trip_auth", "This phone couldn't show it is on the trip.");
  if (!viaRouter() && !env("ANTHROPIC_API_KEY")) return fail(503, "no_server_key", "The trip's AI key isn't set up on the server yet.");

  // The guide's questions carry the whole trip, so the phone packs them with gzip (x-trip-enc: gzip, Dec 14 2026:
  // long questions were failing on the phone's mobile connection while short ones got through).
  const packed = (req.headers.get("x-trip-enc") ?? "") === "gzip";
  let raw: string;
  try { raw = packed ? await unpack(req) : await req.text(); } catch (e) { return fail(400, "bad_request", "The request couldn't be unpacked (" + String(e).slice(0, 80) + ")."); }
  if (raw.length > 12_000_000) return fail(413, "too_big", "That is too much to send at once.");
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return fail(400, "bad_request", "The request wasn't JSON."); }
  // A phone reports a failed question here, so its cause shows in the logs: numbers and short codes only, no text.
  if (b.diag && typeof b.diag === "object") {
    const d = b.diag as Record<string, unknown>, out: Record<string, unknown> = {};
    for (const k of ["ms", "bytes", "sent", "attempt", "v"]) if (typeof d[k] === "number") out[k] = Math.round(d[k] as number);
    for (const k of ["err", "name", "mode", "net", "app"]) if (typeof d[k] === "string") out[k] = (d[k] as string).replace(/[^\w .:()/-]/g, "").slice(0, 60);
    console.warn("phone_ai_failed", JSON.stringify(out));
    return new Response(null, { status: 204, headers: CORS });
  }
  console.log("ai_in", JSON.stringify({ bytes: raw.length, packed, stream: b.stream === true, web: Array.isArray(b.tools) }));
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
  const headers: Record<string, string> = { "content-type": "application/json", "anthropic-version": "2023-06-01" };
  const cfg = (b.output_config ?? {}) as Record<string, unknown>;
  if (viaRouter()) {
    headers.authorization = "Bearer " + env("OPENROUTER_API_KEY");
    // Live talk (the interpreter, tidying dictated words) has to be quick, so it keeps the app's low effort.
    const quick = typeof b.system === "string" && (Number(b.max_tokens) || 0) <= 1200;
    // The words for a whole day or stay (long, text only, asked of the app's small model): the pictures wait for these, so quick too.
    const words = cfg.format !== undefined && b.model === "claude-haiku-5-5" && (Number(b.max_tokens) || 0) >= 2500 && !JSON.stringify(b.messages).includes('"type":"image"');
    body.model = env("AI_MODEL") || "openai/gpt-6-luna";
    body.output_config = { ...cfg, effort: quick || words ? "low" : env("AI_EFFORT") || "high" };
    // thinking counts towards the answer length here, so leave room for it on top of what the app asked for
    body.max_tokens = Number(body.max_tokens) + (quick ? 2000 : 16000);
    body.provider = { data_collection: "deny", sort: "throughput" }; // only companies that don't keep or train on the trip's details, fastest first
    delete body.fallbacks;
    if (body.tools) body.tools = [{ type: "openrouter:web_search", parameters: { engine: "exa", max_uses: 3, max_results: 5 } }];
  } else {
    headers["x-api-key"] = env("ANTHROPIC_API_KEY");
    if (body.fallbacks !== undefined) headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  }

  // "Hold" answers (x-trip-hold: 1, for a question that isn't streamed): the reply starts at once and a space goes
  // out every 8 seconds while Claude works, so a phone never gives up on a quiet connection during a long web search.
  // JSON allows spaces in front, so the app reads it as usual. Claude's status rides inside as "status" on an error.
  // Answers in a fixed shape (guides, menus, receipts) are held too: the app reads their errors the same way.
  if (body.stream !== true && ((req.headers.get("x-trip-hold") ?? "") === "1" || (viaRouter() && cfg.format !== undefined))) {
    const t0 = Date.now();
    return new Response(new ReadableStream({
      async start(c) {
        const tick = setInterval(() => { try { c.enqueue(enc.encode(" ")); } catch { /* closed */ } }, 8000);
        c.enqueue(enc.encode(" "));
        let out: string;
        try {
          const up = await fetch(upUrl(), { method: "POST", headers, body: JSON.stringify(body), signal: req.signal });
          const t = await up.text();
          if (up.ok) out = t;
          else {
            let er: unknown = null; try { er = JSON.parse(t).error; } catch { /* not json */ }
            if (up.status === 401 || up.status === 403) er = { type: "server_key", message: upName() + " refused the trip's key on the server." };
            out = JSON.stringify({ type: "error", status: up.status, error: er ?? { type: "upstream", message: upName() + " answered " + up.status + "." } });
          }
          console.log("ai_up", JSON.stringify({ status: up.status, via: upName(), hold: true, ms: Date.now() - t0 }));
        } catch (e) {
          out = JSON.stringify({ type: "error", status: 502, error: { type: "upstream", message: "The trip server couldn't reach " + upName() + " (" + String(e).slice(0, 120) + ")." } });
          console.error("ai_up_failed", String(e).slice(0, 160));
        }
        clearInterval(tick);
        try { c.enqueue(enc.encode(out)); c.close(); } catch { /* the phone left */ }
      },
    }), { status: 200, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  let up: Response;
  try {
    up = await fetch(upUrl(), { method: "POST", headers, body: JSON.stringify(body), signal: req.signal });
  } catch (e) {
    return fail(502, "upstream", "The trip server couldn't reach " + upName() + " (" + String(e).slice(0, 120) + ").");
  }
  if (up.status === 401 || up.status === 403) {
    const t = await up.text();
    let m = ""; try { m = JSON.parse(t).error.message; } catch { /* not json */ }
    return fail(502, "server_key", upName() + " refused the trip's key on the server" + (m ? ": " + m : "."));
  }
  console.log("ai_up", JSON.stringify({ status: up.status, via: upName(), stream: body.stream === true }));
  return new Response(up.body, {
    status: up.status,
    headers: { ...CORS, "Content-Type": up.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" },
  });
});
