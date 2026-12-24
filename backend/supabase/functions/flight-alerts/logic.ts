// Flight alerts: the pure part, with no network and no database, so it can be tested on its own
// (node --test backend/supabase/functions/flight-alerts/logic.test.ts).
//
// snap()  turns one AeroDataBox answer into the few facts we watch.
// diff()  compares those facts with what travellers were last told and returns the alerts to send,
//         plus the new "told" state. An alert fires once: the same gate, time or nudge is never sent twice.
// nextIn() says when to look at a flight again, so the flight service is asked only as often as it matters.

export type Snap = {
  status: string;      // AeroDataBox status, like "Expected", "Boarding", "Delayed", "Canceled", "Departed"
  sched: number;       // scheduled departure, ms since 1970 (UTC), 0 when unknown
  dep: number;         // best known departure (revised, predicted, runway, else scheduled), ms UTC
  schedLocal: string;  // "13:45", local time at the airport
  depLocal: string;    // "14:30"
  gate: string;
  term: string;
  from: string;        // IATA code, like "ICN"
  to: string;
  intl: boolean | null; // true when the two airports are in different countries; null when unknown
};

export type Told = {
  gate?: string;
  term?: string;
  dep?: number;        // the departure time travellers last heard (starts at the scheduled time)
  depLocal?: string;
  cancel?: boolean;
  board?: boolean;     // "boarding in ~40 min" sent
  leave?: boolean;     // "leave for the airport" sent
};

export type Kind = "gate" | "term" | "time" | "cancel" | "board" | "leave";
export type Alert = { kind: Kind; title: string; body: string };

export const MIN = 60_000;
export const HOUR = 60 * MIN;
const BOARD_BEFORE = 40 * MIN;  // boarding usually starts about 40 minutes before departure
const TIME_STEP = 10 * MIN;     // a new departure time is news once it moves 10 minutes or more

const s = (v: unknown) => (v == null ? "" : String(v)).trim();

// "2026-12-20 13:45+09:00" or "2026-12-20T13:45" -> "13:45"
function hm(local: unknown): string {
  const m = /[ T](\d{2}:\d{2})/.exec(s(local));
  return m ? m[1] : "";
}
// "2026-12-20 04:45Z" -> ms
function utc(u: unknown): number {
  const t = s(u);
  if (!t) return 0;
  const d = Date.parse(t.replace(" ", "T").replace(/Z?$/, "Z"));
  return Number.isFinite(d) ? d : 0;
}
type Mov = Record<string, any> | undefined;
function best(x: Mov) { return x && (x.revisedTime || x.predictedTime || x.runwayTime || x.scheduledTime); }

/** One AeroDataBox answer (an array of flights) -> the facts we watch, or null when it has no departure. */
export function snap(answer: unknown): Snap | null {
  const list = Array.isArray(answer) ? answer : [];
  const f = list.find((x) => x && x.departure) as Record<string, any> | undefined;
  if (!f) return null;
  const d = f.departure as Mov, a = f.arrival as Mov;
  const sc = d?.scheduledTime, b = best(d);
  const ca = s(d?.airport?.countryCode).toUpperCase(), cb = s(a?.airport?.countryCode).toUpperCase();
  return {
    status: s(f.status),
    sched: utc(sc?.utc),
    dep: utc(b?.utc) || utc(sc?.utc),
    schedLocal: hm(sc?.local),
    depLocal: hm(b?.local) || hm(sc?.local),
    gate: s(d?.gate),
    term: s(d?.terminal),
    from: s(d?.airport?.iata),
    to: s(a?.airport?.iata),
    intl: ca && cb ? ca !== cb : null,
  };
}

export const isCancelled = (st: string) => /cancel/i.test(st);
export const isGone = (st: string) => /depart|en ?route|approach|arrived|landed|diverted/i.test(st);

/** "45 min", "1 h 05", "2 h" */
export function dur(ms: number): string {
  const m = Math.round(Math.abs(ms) / MIN), h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`) : `${m} min`;
}
// Gimpo and others call their terminals I and D
function termName(t: string) { return /^i$/i.test(t) ? "International" : /^d$/i.test(t) ? "Domestic" : /^[A-Z0-9]{1,3}$/i.test(t) ? "Terminal " + t : t; }

/**
 * What changed since travellers were last told, as alerts, and the new told state.
 * `no` is the flight number as shown ("KE123"). `told` is null the first time a flight is seen: then the
 * gate and terminal are taken as they are (nothing to compare with), but a delay or a cancellation is news.
 */
export function diff(no: string, told0: Told | null, cur: Snap, now: number): { alerts: Alert[]; told: Told } {
  const told: Told = told0
    ? { ...told0 }
    : { gate: cur.gate || undefined, term: cur.term || undefined, dep: cur.sched || cur.dep || undefined, depLocal: cur.schedLocal || cur.depLocal || undefined };
  const out: Alert[] = [];
  const at = cur.from ? ` from ${cur.from}` : "";

  if (isCancelled(cur.status)) {
    if (!told.cancel) {
      told.cancel = true;
      out.push({ kind: "cancel", title: `${no} is cancelled`, body: `The airline has cancelled ${no}${at}${cur.depLocal ? ` (${cur.depLocal})` : ""}. Open the booking for the airline's contacts and rebooking.` });
    }
    return { alerts: out, told };
  }
  if (told.cancel) told.cancel = false; // back on, rare: the next change is told as usual

  const gone = isGone(cur.status) || (cur.dep > 0 && now > cur.dep + 15 * MIN);
  if (gone) return { alerts: out, told }; // once it has left, gates and times are no longer news

  // terminal
  if (cur.term && told.term && cur.term !== told.term) {
    out.push({ kind: "term", title: `${no}: terminal change`, body: `${no} now leaves from ${termName(cur.term)} (was ${termName(told.term)}).` });
  }
  if (cur.term) told.term = cur.term;

  // gate: a change always; a first gate only when the boarding alert already went out without one
  if (cur.gate && cur.gate !== told.gate && (told.gate || told.board)) {
    out.push(told.gate
      ? { kind: "gate", title: `${no}: gate change to ${cur.gate}`, body: `${no}${at} now boards at gate ${cur.gate} (was ${told.gate}).` }
      : { kind: "gate", title: `${no}: gate ${cur.gate}`, body: `${no}${at} boards at gate ${cur.gate}.` });
  }
  if (cur.gate) told.gate = cur.gate;

  // departure time
  if (cur.dep && told.dep && Math.abs(cur.dep - told.dep) >= TIME_STEP) {
    const late = cur.sched ? cur.dep - cur.sched : cur.dep - told.dep;
    const was = told.depLocal || cur.schedLocal;
    const now_ = cur.depLocal ? ` now leaves at ${cur.depLocal}` : "";
    let title: string, body: string;
    if (late >= 5 * MIN) {
      title = `${no} delayed ${dur(late)}`;
      body = `${no}${at}${now_}${was ? ` instead of ${was}` : ""}.` + (told.dep !== cur.sched && cur.schedLocal && was !== cur.schedLocal ? ` First planned for ${cur.schedLocal}.` : "");
    } else if (late <= -5 * MIN) {
      title = `${no} leaves ${dur(late)} earlier`;
      body = `${no}${at}${now_}${was ? ` instead of ${was}` : ""}.`;
    } else {
      title = `${no} is back on time`;
      body = `${no}${at}${now_ || " leaves as planned"}${was ? ` (was ${was})` : ""}.`;
    }
    out.push({ kind: "time", title, body });
    told.dep = cur.dep;
    told.depLocal = cur.depLocal || told.depLocal;
  }

  const dep = cur.dep || told.dep || 0;
  if (dep) {
    // leave for the airport: 3 h before an international flight, 2 h before a domestic one (international when unknown)
    const lead = cur.intl === false ? 2 * HOUR : 3 * HOUR;
    if (!told.leave && now >= dep - lead - 5 * MIN) {
      told.leave = true;
      if (now < dep - 75 * MIN) { // later than that they are surely on their way: mark it done without a nudge
        const late = cur.sched && cur.dep - cur.sched >= 5 * MIN ? ` (delayed ${dur(cur.dep - cur.sched)})` : "";
        out.push({ kind: "leave", title: "Leave for the airport soon", body: `${no} leaves${at} at ${cur.depLocal || "--:--"}${late}. ` +
          `About ${dur(Math.round((dep - now) / (15 * MIN)) * 15 * MIN)} to go${cur.term ? `, ${termName(cur.term)}` : ""}.` });
      }
    }
    // boarding in about 40 minutes
    const boardAt = dep - BOARD_BEFORE;
    if (!told.board && now >= boardAt - 45 * MIN) {
      told.board = true;
      if (now < dep - 10 * MIN) {
        const m = Math.max(0, Math.round((boardAt - now) / (5 * MIN)) * 5);
        const when = m >= 5 ? `Boarding in ~${m} min` : "Boarding about now";
        out.push({ kind: "board", title: `${no}: ${when}${cur.gate ? `, gate ${cur.gate}` : ""}`,
          body: `${when} for ${no}${at}, leaving ${cur.depLocal || ""}. ` + (cur.gate ? `Gate ${cur.gate}${cur.term ? `, ${termName(cur.term)}` : ""}.` : "The gate isn't on the screens yet; you'll get it here when it is.") });
      }
    }
  }
  return { alerts: out, told };
}

export type Pace = { nearMin: number; farHours: number };
export const PACE: Pace = { nearMin: 20, farHours: 12 };

/**
 * How long to wait before looking at this flight again, or null to stop watching it.
 * Sized for the free RapidAPI plan (400 units a month, 2 a lookup): about 20 lookups a flight.
 * Last 3 h before departure: every 20 minutes. 3 to 8 h: every hour. 8 to 24 h: every 4 hours.
 * A day or two out: every 12 hours. Further out: not until two days before. Done once it has left.
 * No wait runs past the start of the next, closer step, and each is a minute short so it meets the 10 minute cron.
 */
export function nextIn(cur: Snap | null, dateIso: string, now: number, pace: Pace = PACE): number | null {
  if (cur && (isCancelled(cur.status) || isGone(cur.status))) return null;
  // without an answer yet, use noon on the flight's date as a rough departure
  const dep = cur?.dep || Date.parse(dateIso + "T12:00:00Z");
  if (!Number.isFinite(dep)) return null;
  const until = dep - now, near = 3 * HOUR + 5 * MIN; // the "leave for the airport" alert is due 3 h 05 before
  if (until < -HOUR) return null;                    // long gone
  const step = (w: number, edge: number) => Math.max(9 * MIN, Math.min(w, until - edge) - MIN);
  if (until <= near) return pace.nearMin * MIN - MIN;
  if (until <= 8 * HOUR) return step(HOUR, near);
  if (until <= 24 * HOUR) return step(4 * HOUR, 8 * HOUR);
  if (until <= 48 * HOUR) return step(pace.farHours * HOUR, 24 * HOUR);
  return until - 48 * HOUR;
}

/** Several alerts for one flight in one round go out as one push, so a phone buzzes once. */
export function merge(no: string, list: Alert[]): Alert | null {
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const pri: Kind[] = ["cancel", "time", "gate", "term", "board", "leave"];
  const sorted = [...list].sort((a, b) => pri.indexOf(a.kind) - pri.indexOf(b.kind));
  return { kind: sorted[0].kind, title: sorted[0].title + (sorted.length > 1 ? ` (+${sorted.length - 1} more)` : ""), body: sorted.map((a) => a.body).join(" ") };
}
