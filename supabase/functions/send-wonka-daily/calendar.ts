// The per-round calendar. ONE copy of the ten dates per round, mirroring the
// portal's CONFIG.ROUNDS in jaygptpro.com/wonka-bootcamp/index.html. If a date
// moves there it moves here in the same commit; the two are the same schedule.
//
// Why a table and not arithmetic: Wonka's ten days are not consecutive, and the
// SHAPE differs per round. Round 1 ran 4+3+3 (Tue-Fri, Tue-Thu, Tue-Thu); round 2
// runs 3+3+4 (Tue-Thu, Tue-Thu, Mon-Thu). So "the break email goes out after day 4"
// is a round 1 fact, not a rule. Each round says where its breaks fall.
//
// Email ids are stable across rounds EXCEPT the break email, whose id carries the
// day it follows (07-after-day-4 in round 1, 07-after-day-3 in round 2). The guard
// table wonka_email_recipients is keyed (round, email_id, recipient), and round 1
// already holds 80 rows under 07-after-day-4, so round 1's ids must never change.

export type RoundCal = {
  /** Ten dates, New York calendar, day 1 first. */
  days: string[];
  /** Day numbers after which the cohort has a break of one or more days. */
  breaksAfter: number[];
  /** The bonus pack goes out the same day and hour as the Vault follow-up instead of
   *  the day after. Round 1 only; see BONUS_ID. */
  bonusWithVault?: boolean;
  /** Days BEFORE day 1 that the support email goes out. Defaults to 1.
   *  Round 2 uses 2: its day 1 is Tuesday 22.9, so the default would have put the
   *  support email on Monday 21.9, which is Yom Kippur. Jay moved it to the Sunday. */
  supportLead?: number;
};

export const ROUNDS: Record<string, RoundCal> = {
  wonka_r1: {
    days: ["2026-09-01", "2026-09-02", "2026-09-03", "2026-09-04",
           "2026-09-08", "2026-09-09", "2026-09-10",
           "2026-09-15", "2026-09-16", "2026-09-17"],
    breaksAfter: [4, 7],
    bonusWithVault: true,    // the pack shipped 22.9, the day the Vault email was due
  },
  wonka_r2: {
    days: ["2026-09-22", "2026-09-23", "2026-09-24",
           "2026-09-29", "2026-09-30", "2026-10-01",
           "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08"],
    breaksAfter: [3, 6],
    supportLead: 2,          // Sunday 20.9, because Monday 21.9 is Yom Kippur
  },
};

/** EVERGREEN, from 12.10.2026 (Jay, 5.10): a cohort starts every Monday, id
 *  wonka_wk_YYYY_MM_DD. They are NOT in ROUNDS: their ten dates come from
 *  jaygptpro.com/wonka-bootcamp/cohort-calendar.js, the file the portal opens days
 *  from, and index.ts reads the live cohorts from the rounds table. The shape is
 *  always round 1's: days 1-4 Mon-Thu, 5-7 Mon-Wed, 8-10 Mon-Wed, so the breaks
 *  fall after day 4 and day 7 and round 1's copy needs only its dates re-worded. */
export const WEEKLY_BREAKS = [4, 7];
export function weeklyCal(days: string[]): RoundCal {
  return { days, breaksAfter: WEEKLY_BREAKS };
}

/** 'no-donna' means only people with no addon_donna anywhere in their cluster.
 *
 *  NOTHING USES IT as of 19.9.2026. The Vault email carried it, on the reasoning that
 *  a Donna owner had already been offered the Vault in that portal behind the same
 *  film. The film is no longer the same: /vault-bootcamp-offer/ now runs the rebuilt
 *  Wonka cut while Donna's portal still runs the original, and the portal banner
 *  dropped the same exclusion on 18.9 for the same reason. The type and the predicate
 *  stay because the filter itself still works and is tested; put it back on an email
 *  by adding `only: 'no-donna'` to that email's Due. */
export type Audience = 'no-donna';
export type Due = { date: string; hour: number; id: string; only?: Audience };

export const DAY_HOUR = 9;      // every day email, 09:00 New York, when the door opens
export const BREAK_HOUR = 17;   // the break email, the evening the break starts
/** The Vault email waits at least this many days after the last day... */
export const FOLLOW_UP_MIN_DAYS = 2;
/** ...and then lands on the next TUESDAY. 0 = Sunday, so 2 = Tuesday.
 *
 *  "Two days after the last day" was the original rule and it put this email on a
 *  SATURDAY in both rounds, because both of them end on a Thursday. That is not a
 *  round 1 accident to patch on the date; it is the rule being wrong, so the rule
 *  changed. Rolling to a weekday also happens to clear Monday 21.9, Yom Kippur. */
export const FOLLOW_UP_WEEKDAY = 2;

/** The bonus pack email. Every round gets it (Jay, 22.9.2026: "from now on every round
 *  is part of the series"), the day AFTER the Vault follow-up, at 09:00 New York, so the
 *  two after-bootcamp emails land day after day. Round 1 is the exception: its Vault
 *  email was already dated 22.9 when the pack shipped that same morning, and Jay chose
 *  to send both that day, at the same hour: he posts about it at 16:00 Israel, 09:00
 *  New York, and both emails must be in the inbox then. The dispatcher sends every
 *  email due in an hour, one batch after the other (index.ts, 22.9.2026). */
export const BONUS_ID = "15-bonus";

/** The id of the email sent the evening a break starts. */
export function breakEmailId(afterDay: number): string {
  return `07-after-day-${afterDay}`;
}

/** The id of the day-N email. Two-digit prefix keeps the ids sortable. */
export function dayEmailId(day: number): string {
  const prefix = day <= 4 ? day + 2 : day + 3;   // 03..06 then 08..13, the break email is 07
  return `${String(prefix).padStart(2, "0")}-day-${day}`;
}

function shiftDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** The first `weekday` on or after `dateStr`. Weekday 0 = Sunday. */
function rollToWeekday(dateStr: string, weekday: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const delta = (weekday - t.getUTCDay() + 7) % 7;
  return shiftDate(dateStr, delta);
}

/** Every dated send for a round: the support email the day before day 1, the ten
 *  day emails at 09:00, and ONE break email at 17:00 after the first break only.
 *  (Round 1 handled its second break with a line inside the day-7 email, and the
 *  build moves that line to the right day for other rounds.) */
export function scheduleFor(round: string, cal: RoundCal | undefined = ROUNDS[round]): Due[] {
  if (!cal) return [];
  if (cal.days.length !== 10) throw new Error(`${round}: expected 10 days, got ${cal.days.length}`);
  const out: Due[] = [];
  out.push({ date: shiftDate(cal.days[0], -(cal.supportLead ?? 1)), hour: DAY_HOUR, id: "02-support" });
  cal.days.forEach((date, i) => out.push({ date, hour: DAY_HOUR, id: dayEmailId(i + 1) }));
  const firstBreak = cal.breaksAfter[0];
  if (firstBreak) out.push({ date: cal.days[firstBreak - 1], hour: BREAK_HOUR, id: breakEmailId(firstBreak) });
  // The Vault follow-up (14-vault) used to go out on vaultDate. Since 28.12.2026
  // no round schedules it, per Jay. The date stays because the bonus is set by it.
  const earliest = shiftDate(cal.days[9], FOLLOW_UP_MIN_DAYS);
  const vaultDate = rollToWeekday(earliest, FOLLOW_UP_WEEKDAY);
  // The bonus pack: the day after vaultDate, or on it in round 1.
  if (cal.bonusWithVault) out.push({ date: vaultDate, hour: DAY_HOUR, id: BONUS_ID });
  else out.push({ date: shiftDate(vaultDate, 1), hour: DAY_HOUR, id: BONUS_ID });
  return out;
}

/** Which round's day-N date is `dateStr`; used by the build to word the copy. */
export function dayOn(round: string, dateStr: string): number {
  const i = (ROUNDS[round]?.days || []).indexOf(dateStr);
  return i < 0 ? 0 : i + 1;
}
