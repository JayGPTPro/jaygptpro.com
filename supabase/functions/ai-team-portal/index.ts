import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type CodeState, createHandler, type Enrollment, type Sale } from "./handler.ts";

const url = Deno.env.get('SUPABASE_URL')!, resendKey = Deno.env.get('RESEND_API_KEY') || '';
const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const must = <T>(r: { data: T; error: unknown }): T => { if (r.error) throw r.error; return r.data; };

Deno.serve(createHandler({
  now: () => Date.now(),
  secret: Deno.env.get('EDGE_SHARED_SECRET') || '',
  portalUrl: 'https://jaycademy.com/portal/',
  staff: ['info@jaygptpro.com'],
  notifyTo: 'info@jaygptpro.com',

  async activeEnrollments(email) {
    let q = db.from('ai_team_enrollments').select('email, name, group_no, created_at, welcome_sent_at').is('refunded_at', null);
    if (email) q = q.eq('email', email);
    return must(await q.order('created_at').limit(5000)) as Enrollment[];
  },
  async sales() {
    return must(await db.from('ai_team_enrollments').select('created_at, source, checkout_ref, group_no, amount_paid, currency, refunded_at').order('created_at', { ascending: false }).limit(5000)) as Sale[];
  },
  async content(keys) {
    const rows = must(await db.from('ai_team_content').select('key, body').in('key', keys)) as { key: string; body: any }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.body]));
  },
  async codeState(email) { return must(await db.from('ai_team_logins').select('code_sent_at, codes_from, codes').eq('email', email).maybeSingle()) as CodeState | null; },
  async claimCode(email, next, notSince) {
    must(await db.from('ai_team_logins').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true }));
    const rows = must(await db.from('ai_team_logins').update(next).eq('email', email)
      .or(`code_sent_at.is.null,code_sent_at.lt.${notSince}`).select('email')) as unknown[];
    return rows.length > 0;
  },
  // deno-lint-ignore no-explicit-any
  later(work) { (globalThis as any).EdgeRuntime.waitUntil(work); },
  async releaseCode(email) { must(await db.from('ai_team_logins').update({ code_sent_at: null }).eq('email', email)); },
  async makeCode(email) {
    // The person proves the address by typing the code, so the account itself can start confirmed.
    const made = await db.auth.admin.createUser({ email, email_confirm: true });
    if (made.error && made.error.code !== 'email_exists') throw made.error;
    const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
    if (error) throw error;
    return data.properties.email_otp;
  },
  async userEmail(token) { const { data, error } = await db.auth.getUser(token); if (error && (!error.status || error.status >= 500 || error.status === 429)) throw error; /* our problem, not theirs: keep them signed in */ return error ? '' : data.user?.email || ''; },
  async touchLogin(email) {
    const { error } = await db.from('ai_team_logins').upsert({ email, last_seen_at: new Date().toISOString() }, { onConflict: 'email' });
    if (error) console.error('ai-team-portal: last_seen_at', error);   // never a reason to keep a student out
  },
  async armed() { return (must(await db.from('settings').select('value').eq('key', 'ai_team_emails_armed').maybeSingle()) as any)?.value?.armed === true; },
  async claimMail(id, to) {
    const { error } = await db.from('ai_team_email_log').insert({ email_id: id, recipient: to });
    if (error && error.code !== '23505') throw error;
    return !error;
  },
  async releaseMail(id, to) { must(await db.from('ai_team_email_log').delete().eq('email_id', id).eq('recipient', to)); },
  async send(m) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: 'Jay Margaliot, JayCademy <info@jaygptpro.com>', to: [m.to], reply_to: 'info@jaygptpro.com', subject: m.subject, html: m.html }),
      });
      if (!res.ok) console.error('ai-team-portal: mail failed', res.status, await res.text());
      return res.ok;
    } catch (e) { console.error('ai-team-portal: mail error', e); return false; }
  },
}));
