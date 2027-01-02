// The AI Team Challenge portal's server. Its jobs:
//   code     a buyer types the email they paid with and gets a sign-in code
//   content  a signed-in student gets their group's lessons: open days in full, later days as a title and a preview
//   file     one of the open days' practice files
//   spots    places left in each group, for the sales page (no sign-in)
// and, behind the shared secret, the cron's job:
//   daily    the "Day N is open" mails, and a note to Jay when a buyer never got the welcome mail
// Access comes only from ai_team_enrollments, never from Stripe, so a second Stripe account
// can feed the same list later.
import { openings, type Schedule, zonedTime } from './schedule.ts';
import { b, btn, code, esc, h, link, p, page, signature } from './mail.ts';

export type Enrollment = { email: string; name: string | null; group_no: number | null; created_at: string; welcome_sent_at: string | null };
export type Sale = { created_at: string; source: string | null; checkout_ref: string | null; group_no: number | null; amount_paid: number; currency: string; refunded_at: string | null };
export type CodeState = { code_sent_at: string | null; codes_from: string | null; codes: number };
export type Mail = { to: string; subject: string; html: string };
export type Deps = {
  now: () => number;
  secret: string;
  portalUrl: string;
  staff: string[];
  notifyTo: string;
  activeEnrollments: (email?: string) => Promise<Enrollment[]>;   // refunded ones left out
  sales: () => Promise<Sale[]>;                                    // every purchase, without who bought
  content: (keys: string[]) => Promise<Record<string, any>>;
  codeState: (email: string) => Promise<CodeState | null>;
  claimCode: (email: string, next: CodeState, notSince: string) => Promise<boolean>;   // false: one went out a moment ago
  later: (work: Promise<unknown>) => void;                        // finish it after the answer went out
  releaseCode: (email: string) => Promise<void>;
  makeCode: (email: string) => Promise<string>;
  userEmail: (token: string) => Promise<string>;                  // '' when the token is not valid
  touchLogin: (email: string) => Promise<void>;
  armed: () => Promise<boolean>;
  claimMail: (id: string, to: string) => Promise<boolean>;        // false: already sent
  releaseMail: (id: string, to: string) => Promise<void>;
  send: (m: Mail) => Promise<boolean>;
};

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-form-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const cleanEmail = (v: unknown) => { const e = String(v ?? '').trim().toLowerCase(); return e.length < 255 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(e) ? e : ''; };
const CODE_EVERY_MS = 45_000, CODE_WINDOW_MS = 6 * 3600_000, CODES_PER_WINDOW = 10;

const SPOTS = 50, TELL = 10;   // people per group, and from how many places left the sales page says the number

const WHY = `You're getting this because you joined the AI Team Challenge.`;

export function codeMail(to: string, digits: string): Mail {
  return { to, subject: `${digits} is your portal code`, html: page('It works for one hour.',
    p(`Here's your code for the AI Team Challenge portal:`) + code(digits)
    + p('It works for one hour. If you asked for more than one, use the newest.')
    + p(`Didn't ask for a code? You can ignore this email.`), 'Someone asked to sign in to the portal with this email address.') };
}

export function dayMail(e: Enrollment, n: number, day: any, portalUrl: string, tokens: (s: string) => string): Mail {
  const first = String(e.name || '').trim().split(' ')[0], live = day.key === 'team', url = `${portalUrl}#/day/${n}`;
  return { to: e.email, subject: `Day ${n} is open. ${day.title}`, html: page(tokens(day.glance.outcome),
    p(`Hi${first ? ' ' + esc(first) : ''},`) + h(`Day ${n} is open: ${esc(day.title)}`) + p(esc(tokens(day.glance.outcome)))
    + p(`${b('What you need:')} ${esc(tokens(day.glance.bring))}`)
    + (live ? p('Today we also meet live. The details come in a separate email, and there will be a recording.') : '')
    + btn(url, `Open Day ${n}`)
    + p(`Stuck on a step? Ask Jay AI first. Still stuck? ${link('https://wa.me/972535576816', 'Write to me on WhatsApp')}.`) + signature, WHY) };
}

/** What a student may see of a day that has not opened: enough for the menu and the preview card. */
export function preview(d: any) {
  return { key: d.key, title: d.title, short: d.short, group: d.group, outcome: d.outcome, locked: true,
    glance: { outcome: d.glance?.outcome, bring: d.glance?.bring, role: d.glance?.role },
    path: (d.path || []).map((s: any) => ({ id: s.id, title: s.title, ...(s.optional ? { optional: true } : {}) })) };
}

export function createHandler(d: Deps) {
  async function access(email: string): Promise<{ staff: boolean; group: number | null } | null> {
    if (d.staff.includes(email)) return { staff: true, group: 1 };
    const rows = await d.activeEnrollments(email);
    if (!rows.length) return null;
    const groups = rows.map((r) => r.group_no).filter((g): g is number => !!g);
    return { staff: false, group: groups.length ? Math.min(...groups) : null };
  }

  async function sendCode(body: any) {
    const email = cleanEmail(body.email);
    if (!email) return json({ error: 'bad_email' }, 400);
    // The answer and its speed are the same for a buyer and for a stranger, so nobody can test who bought.
    d.later(mailCode(email).catch((e) => console.error('ai-team-portal: code failed', e)));
    return json({ ok: true });
  }
  async function mailCode(email: string) {
    if (!(await access(email))) return;
    // A cap, so a stranger cannot fill a buyer's inbox by typing their address again and again.
    const now = d.now(), was = await d.codeState(email), same = !!was?.codes_from && now - Date.parse(was.codes_from) < CODE_WINDOW_MS;
    if (same && was!.codes >= CODES_PER_WINDOW) { console.warn('ai-team-portal: too many codes for one address'); return; }
    const next = { code_sent_at: new Date(now).toISOString(), codes_from: same ? was!.codes_from : new Date(now).toISOString(), codes: same ? was!.codes + 1 : 1 };
    if (!(await d.claimCode(email, next, new Date(now - CODE_EVERY_MS).toISOString()))) return;
    let sent = false;
    try { sent = await d.send(codeMail(email, await d.makeCode(email))); } catch (e) { console.error('ai-team-portal: code failed', e); }
    if (!sent) await d.releaseCode(email);   // the next try goes out at once
  }

  async function student(req: Request) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const email = token ? cleanEmail(await d.userEmail(token)) : '';
    if (!email) return { fail: json({ error: 'sign_in' }, 401) };
    const a = await access(email);
    if (!a) return { fail: json({ error: 'not_enrolled', email }, 403) };
    if (!a.group) return { fail: json({ error: 'no_group', email }, 409) };
    return { email, staff: a.staff, group: a.group };
  }

  async function load(group: number, staff: boolean) {
    const { schedule, base } = await d.content(['schedule', 'base']);
    if (!schedule || !base) throw new Error('schedule or base is missing from ai_team_content');
    const opens = openings(schedule as Schedule, group), order: string[] = base.dayOrder;
    const isOpen = (key: string) => staff || !(key in opens) || d.now() >= opens[key];
    return { schedule: schedule as Schedule, base, opens, order, isOpen };
  }

  async function content(req: Request) {
    const s = await student(req);
    if (s.fail) return s.fail;
    const { schedule, base, opens, order, isOpen } = await load(s.group!, s.staff!);
    const stored = await d.content(order.map((k) => `day:${k}`));
    const missing = order.filter((k) => !stored[`day:${k}`]);
    if (missing.length) throw new Error(`days missing from ai_team_content: ${missing.join(', ')}`);
    await d.touchLogin(s.email!);
    return json({
      email: s.email, staff: s.staff, group: s.group, serverNow: d.now(), opens, schedule: schedule.groups[String(s.group)],
      content: { ...base, days: order.map((k) => isOpen(k) ? stored[`day:${k}`] : preview(stored[`day:${k}`])),
        practiceFiles: base.practiceFiles.filter((f: any) => (s.staff || !f.staff) && isOpen(f.day)) },
    });
  }

  async function file(req: Request, body: any) {
    const s = await student(req);
    if (s.fail) return s.fail;
    const { base, isOpen } = await load(s.group!, s.staff!);
    const f = base.practiceFiles.find((x: any) => x.file === body.name);
    if (!f || (f.staff && !s.staff) || !isOpen(f.day)) return json({ error: 'no_file' }, 404);
    const key = `file:${f.file}`, stored = await d.content([key]);
    return stored[key] ? json({ name: f.file, text: stored[key].text }) : json({ error: 'no_file' }, 404);
  }

  /** For Jay's sales page: which link sold what. Staff only, and never a name or an address. */
  async function sales(req: Request) {
    const s = await student(req);
    if (s.fail) return s.fail;
    if (!s.staff) return json({ error: 'not_staff' }, 403);
    return json({ sales: (await d.sales()).filter((r) => r.source !== 'test').map((r) => ({
      at: r.created_at, source: r.source, ref: r.checkout_ref, group: r.group_no, amount: r.amount_paid, currency: r.currency, refunded: !!r.refunded_at })) });
  }

  /** For the sales page, without sign-in: places left per group. null while more than TELL are left. */
  let counted: { at: number; left: (number | null)[] } | null = null;
  async function spots() {
    if (!counted || d.now() - counted.at >= 30_000) {
      const { schedule } = await d.content(['schedule']);
      if (!schedule) throw new Error('schedule is missing from ai_team_content');
      const sold = (await d.sales()).filter((r) => !r.refunded_at && r.source !== 'test');
      counted = { at: d.now(), left: Object.keys((schedule as Schedule).groups).map((g) => {
        const left = Math.max(0, SPOTS - sold.filter((r) => r.group_no === Number(g)).length);
        return left > TELL ? null : left;
      }) };
    }
    return json({ left: counted.left });
  }

  async function daily() {
    const now = d.now(), armed = await d.armed(), report: any[] = [];
    const { schedule, base } = await d.content(['schedule', 'base']);
    if (!schedule || !base) throw new Error('schedule or base is missing from ai_team_content');
    const order: string[] = base.dayOrder, all = await d.activeEnrollments();
    const tokens = (s: string) => String(s ?? '').replace(/\{d:(\w+)\}/g, (m, k) => order.includes(k) ? String(order.indexOf(k)) : m);
    async function once(id: string, m: Mail, always = false) {
      if (!armed && !always) return 'not_armed';
      if (!(await d.claimMail(id, m.to))) return 'already';
      if (await d.send(m)) return 'sent';
      await d.releaseMail(id, m.to);   // the next run tries again
      return 'failed';
    }
    for (const [group, g] of Object.entries((schedule as Schedule).groups)) {
      for (const [key, date] of Object.entries(g.days)) {
        const opens = zonedTime(date, schedule.openHour, schedule.timeZone), due = zonedTime(date, Math.max(schedule.emailHour, schedule.openHour), schedule.timeZone);
        // Six hours: long enough to recover from an outage, too short to mail about yesterday.
        if (now < due || now > due + 6 * 3600_000) continue;
        const day = (await d.content([`day:${key}`]))[`day:${key}`];
        if (!day) throw new Error(`day:${key} is missing from ai_team_content`);
        const people = new Map(all.filter((e) => e.group_no === Number(group) && e.email && Date.parse(e.created_at) < opens).map((e) => [e.email, e]));
        const count: Record<string, number> = {};
        for (const e of people.values()) { const r = await once(`g${group}-${key}`, dayMail(e, order.indexOf(key), day, d.portalUrl, tokens)); count[r] = (count[r] || 0) + 1; }
        report.push({ group, day: key, people: people.size, ...count });
      }
    }
    // Stripe retries a failed welcome for days. If one is still missing after an hour, Jay should know.
    const stuck = all.filter((e) => !e.welcome_sent_at && now - Date.parse(e.created_at) > 3600_000);
    for (const e of stuck) {
      report.push({ welcome_missing: e.email, note: await once(`welcome-missing:${e.email}`, { to: d.notifyTo, subject: `AI Team Challenge: ${e.email} paid and did not get the welcome email`, html: page('Send them the portal link yourself.', p(`${esc(e.name)} (${esc(e.email)}) paid on ${esc(e.created_at.slice(0, 10))}, and the welcome email did not go out.`) + p('They can already sign in with that address:') + btn(d.portalUrl, 'The portal'), 'A note to Jay from the portal.') }, true) });   // to Jay, so the students' switch does not matter
    }
    return json({ ok: true, armed, report });
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const body = await req.json().catch(() => ({})) || {};
    try {
      if (body.action === 'code') return await sendCode(body);
      if (body.action === 'content') return await content(req);
      if (body.action === 'file') return await file(req, body);
      if (body.action === 'spots') return await spots();
      if (body.action === 'sales') return await sales(req);
      if (body.action === 'daily' && d.secret && req.headers.get('x-form-secret') === d.secret) return await daily();
      return json({ error: 'sign_in' }, 401);
    } catch (e) {
      console.error('ai-team-portal:', e);
      return json({ error: 'server' }, 500);
    }
  };
}
