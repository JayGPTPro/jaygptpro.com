// The evergreen weekly cohorts (wonka_wk_YYYY_MM_DD, from 12.10.2026) share one
// template, EMAILS.weekly, built by build_edge.py from round 1's copy with its four
// date phrases turned into tokens. This fills them from the cohort's own ten days,
// which index.ts takes from cohort-calendar.js. Pure, so it is tested on its own.

import type { WonkaEmail } from "./emails.ts";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "2026-10-12" -> "Monday, October 12", the same shape build_edge.py's long() prints. */
export function longDate(iso: string): string {
  const p = parts(iso);
  return `${DAYS[p.dow]}, ${MONTHS[p.m - 1]} ${p.d}`;
}

export function weekdayName(iso: string): string {
  return DAYS[parts(iso).dow];
}

/** The template with this cohort's dates in it. `days` is the cohort's ten dates. */
export function fillWeekly(e: WonkaEmail, days: string[]): WonkaEmail {
  if (days.length !== 10) throw new Error(`weekly cohort needs 10 days, got ${days.length}`);
  const fill = (s: string) => s
    .replaceAll("@@DAY1_LONG@@", longDate(days[0]))
    .replaceAll("@@DAY1_WEEKDAY@@", weekdayName(days[0]))
    .replaceAll("@@DAY5_LONG@@", longDate(days[4]))
    .replaceAll("@@DAY8_LONG@@", longDate(days[7]));
  const out = { id: e.id, subject: fill(e.subject), html: fill(e.html) };
  if (/@@[A-Z0-9_]+@@/.test(out.subject + out.html)) throw new Error(`${e.id}: unfilled token`);
  return out;
}

/** The support email goes at 09:00 New York the day before day 1, but a weekly cohort
 *  keeps taking buyers until Sunday 23:59. Who should still get it on this run: inside
 *  the window from that send until day 1 opens, anyone whose welcome is at least
 *  `delayMs` old. The guard table, not this filter, keeps it to one copy per person. */
export function lateSupportReady<T>(people: T[], readyAt: (p: T) => number, nowMs: number,
                                    supportAt: number, dayOneOpens: number, delayMs: number): T[] {
  if (nowMs < supportAt || nowMs >= dayOneOpens) return [];
  return people.filter((p) => {
    const t = readyAt(p);
    return Number.isFinite(t) && t < dayOneOpens && (nowMs - t) >= delayMs;
  });
}
