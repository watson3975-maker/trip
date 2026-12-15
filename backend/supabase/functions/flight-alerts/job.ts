// One round of the flight-alerts job, written against a small Store so it can be tested without Supabase.
// For each flight that is due: get its status (the shared 4 minute cache first), work out what changed,
// save that (before sending, so nothing is ever sent twice), log it for the banner on Today, and push it
// to the iPhones of the profiles watching that flight.

import { snap, diff, nextIn, merge, PACE, MIN, type Pace, type Snap, type Told, type Alert } from "./logic.ts";
import type { Push, Sent } from "./apns.ts";

export type Track = { trip_hash: string; no: string; date: string; snap: Snap | null; told: Told | null };
export type Device = { token: string; profile: string; sandbox: boolean | null };

export interface Store {
  due(limit: number): Promise<Track[]>;
  watchers(t: Track): Promise<string[]>;                         // profiles watching this flight
  cached(k: string): Promise<{ at: number; body: string } | null>; // flight_cache, shared with flight-status
  saveCache(k: string, body: string): Promise<void>;
  take(): Promise<string>;                                        // 'ok', or which daily/monthly cap is full
  saveTrack(t: Track, patch: { snap?: Snap | null; told?: Told | null; next_at: number; done: boolean; checked: boolean }): Promise<void>;
  log(t: Track, alerts: Alert[]): Promise<void>;
  devices(trip_hash: string, profiles: string[]): Promise<Device[]>;
  deviceSent(token: string, sandbox: boolean | null): Promise<void>;
  deviceGone(token: string): Promise<void>;
}
export type Deps = {
  store: Store;
  lookup: (no: string, date: string) => Promise<{ status: number; text: string }>;
  push: ((token: string, p: Push, sandbox: boolean | null) => Promise<Sent>) | null; // null: no APNs key yet, log only
  now?: () => number;
  pace?: Pace;
  perRun?: number;
};
export type Report = { looked: number; fromCache: number; alerts: number; pushed: number; failed: number; capped: string | null; errors: string[] };

const KEEP_MS = 4 * MIN;

export async function runOnce(d: Deps): Promise<Report> {
  const now = d.now ? d.now() : Date.now(), pace = d.pace ?? PACE;
  const rep: Report = { looked: 0, fromCache: 0, alerts: 0, pushed: 0, failed: 0, capped: null, errors: [] };
  const due = await d.store.due(d.perRun ?? 15);
  for (const t of due) {
    try {
      const who = await d.store.watchers(t);
      if (!who.length) { await d.store.saveTrack(t, { next_at: now, done: true, checked: false }); continue; }

      // status: the cache the phones also fill, else one lookup within the cap
      const k = `${t.no}|${t.date}`;
      let body: string | null = null;
      const hit = await d.store.cached(k);
      if (hit && now - hit.at < KEEP_MS) { body = hit.body; rep.fromCache++; }
      else {
        const took = rep.capped ? rep.capped : await d.store.take();
        if (took !== "ok") { rep.capped = took; await d.store.saveTrack(t, { next_at: now + 30 * MIN, done: false, checked: false }); continue; }
        const r = await d.lookup(t.no, t.date);
        rep.looked++;
        if (r.status === 204) body = "[]";
        else if (r.status >= 200 && r.status < 300) { body = r.text; await d.store.saveCache(k, body); }
        else { rep.errors.push(`${k}: flight service ${r.status}`); await d.store.saveTrack(t, { next_at: now + 10 * MIN, done: false, checked: true }); continue; }
      }
      let answer: unknown = []; try { answer = JSON.parse(body); } catch { /* treat as no data */ }
      const cur = snap(answer);
      if (!cur) {
        const wait = nextIn(null, t.date, now, pace);
        await d.store.saveTrack(t, { next_at: now + (wait ?? 0), done: wait === null, checked: true });
        continue;
      }
      const { alerts, told } = diff(t.no, t.told, cur, now);
      const wait = nextIn(cur, t.date, now, pace);
      await d.store.saveTrack(t, { snap: cur, told, next_at: now + (wait ?? 0), done: wait === null, checked: true });
      if (!alerts.length) continue;
      rep.alerts += alerts.length;
      await d.store.log(t, alerts);

      const one = merge(t.no, alerts)!;
      if (!d.push) continue;
      const msg: Push = { title: one.title, body: one.body, data: { no: t.no, date: t.date, kind: one.kind }, thread: k, collapse: `${k}|${one.kind}` };
      for (const dev of await d.store.devices(t.trip_hash, who)) {
        const s = await d.push(dev.token, msg, dev.sandbox);
        if (s.ok) { rep.pushed++; if (s.sandbox !== dev.sandbox) await d.store.deviceSent(dev.token, s.sandbox); }
        else { rep.failed++; rep.errors.push(`push ${dev.token.slice(0, 6)}: ${s.status} ${s.reason}`); if (s.gone) await d.store.deviceGone(dev.token); }
      }
    } catch (e) {
      rep.errors.push(`${t.no}|${t.date}: ${String(e).slice(0, 160)}`);
    }
  }
  return rep;
}
