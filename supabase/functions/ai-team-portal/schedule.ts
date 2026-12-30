// When each lesson opens. The dates, the hour and the time zone live in the content table
// (key "schedule"), so moving a day or the opening hour needs no deploy.
export type Group = { label: string; days: Record<string, string>; supportEnds: string };
export type Schedule = { openHour: number; emailHour: number; timeZone: string; groups: Record<string, Group> };

/** The instant at which a calendar date reaches `hour` o'clock in `timeZone`. */
export function zonedTime(date: string, hour: number, timeZone: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wanted = Date.UTC(y, m - 1, d, hour);
  const offset = (ms: number) => {
    const p: Record<string, string> = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms))) p[x.type] = x.value;
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
  };
  // Twice, so a date next to a clock change lands on the right side of it.
  return wanted - offset(wanted - offset(wanted));
}

/** Day key -> opening instant. A day that is not in the group's calendar (Day 0) is open from the start. */
export function openings(s: Schedule, group: number): Record<string, number> {
  const g = s.groups[String(group)];
  return Object.fromEntries(Object.entries(g?.days || {}).map(([k, date]) => [k, zonedTime(date, s.openHour, s.timeZone)]));
}
