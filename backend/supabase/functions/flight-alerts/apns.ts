// Apple push (APNs) with a token key (.p8): a short ES256 token signed here, then one HTTP/2 POST per phone.
// No library: WebCrypto signs, fetch sends (Deno's fetch speaks HTTP/2 to Apple).

export type ApnsCfg = { key: string; keyId: string; teamId: string; topic: string; preferSandbox?: boolean };
export type Push = { title: string; body: string; data?: Record<string, unknown>; collapse?: string; thread?: string };
export type Sent = { ok: boolean; sandbox: boolean | null; gone: boolean; status: number; reason: string };

const enc = new TextEncoder();
const b64url = (b: Uint8Array | string) => {
  const bytes = typeof b === "string" ? enc.encode(b) : b;
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** The .p8 file's text (with or without the BEGIN/END lines, newlines may be written as \n) -> a signing key. */
export async function importP8(p8: string): Promise<CryptoKey> {
  const b64 = p8.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

/** The provider token Apple asks for: {alg: ES256, kid} . {iss: team, iat} signed with the .p8 key. */
export async function providerToken(key: CryptoKey, keyId: string, teamId: string, nowSec = Math.floor(Date.now() / 1000)) {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: nowSec }));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${claims}`)));
  return `${head}.${claims}.${b64url(sig)}`; // WebCrypto gives r||s, which is what JWS wants
}

/** Apple wants the token refreshed at most every 20 minutes and at least every hour: keep one for 40. */
let held: { jwt: string; at: number; kid: string } | null = null;
async function bearer(cfg: ApnsCfg) {
  if (held && held.kid === cfg.keyId && Date.now() - held.at < 40 * 60_000) return held.jwt;
  const jwt = await providerToken(await importP8(cfg.key), cfg.keyId, cfg.teamId);
  held = { jwt, at: Date.now(), kid: cfg.keyId };
  return jwt;
}

export function payload(p: Push) {
  return { aps: { alert: { title: p.title, body: p.body }, sound: "default", ...(p.thread ? { "thread-id": p.thread } : {}) }, ...(p.data ? { trip: p.data } : {}) };
}

/**
 * Sends one push. `sandbox`: true for a phone running an Xcode debug build, false for TestFlight and the
 * App Store, null when not known yet (production first then, unless preferSandbox). When Apple says the token
 * isn't one of its (BadDeviceToken), the other environment is tried. The answer says which one worked, to
 * remember for next time; `gone` means the token is dead (app deleted, or unknown to both).
 */
export async function send(cfg: ApnsCfg, token: string, p: Push, sandbox: boolean | null, fetcher: typeof fetch = fetch): Promise<Sent> {
  const first = sandbox ?? !!cfg.preferSandbox, order = [first, !first]; // the other one too, in case the app moved between Xcode and TestFlight
  const jwt = await bearer(cfg);
  let last: Sent = { ok: false, sandbox, gone: false, status: 0, reason: "not sent" };
  for (const sb of order) {
    const host = sb ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
    let r: Response;
    try {
      r = await fetcher(`${host}/3/device/${token}`, {
        method: "POST",
        headers: {
          authorization: `bearer ${jwt}`, "apns-topic": cfg.topic, "apns-push-type": "alert", "apns-priority": "10",
          "apns-expiration": String(Math.floor(Date.now() / 1000) + 3 * 3600), // an alert older than 3 hours is no use
          ...(p.collapse ? { "apns-collapse-id": p.collapse.slice(0, 64) } : {}),
          "content-type": "application/json",
        },
        body: JSON.stringify(payload(p)),
      });
    } catch (e) {
      last = { ok: false, sandbox, gone: false, status: 0, reason: String(e).slice(0, 120) };
      continue;
    }
    if (r.status === 200) return { ok: true, sandbox: sb, gone: false, status: 200, reason: "" };
    let reason = ""; try { reason = String((await r.json()).reason || ""); } catch { /* no body */ }
    last = { ok: false, sandbox: sb, gone: r.status === 410 || reason === "Unregistered", status: r.status, reason };
    if (last.gone) return last;
    if (!(r.status === 400 && reason === "BadDeviceToken")) return last; // only the wrong environment is worth a second try
  }
  // a token neither environment knows is dead
  if (last.status === 400 && last.reason === "BadDeviceToken") last.gone = true;
  return last;
}
