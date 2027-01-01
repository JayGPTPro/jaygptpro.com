// Webinar registration: checks what the page sent, registers the person in Zoom, then keeps a record.
// Plain JavaScript with everything passed in, so the tests and the Supabase function run the same file.
import { PK4, PK6 } from './pk.mjs';

const MAX_BODY = 8 * 1024;
const EMAIL = /^[^\s@"<>(),;:\\]+@[^\s@"<>(),;:\\]+\.[^\s@"<>(),;:\\]{2,}$/;
// Jay's rule for every webinar: no sign-ups from Pakistan. Zoom's own block can't see visitors of our form.
// The visitor's address is checked against pk.mjs. The device's time zone also catches some VPNs.
const BLOCKED_ZONES = new Set(['Asia/Karachi']);
// The latest tagged link, then the first one this browser ever came through.
const UTM = ['source', 'medium', 'campaign', 'content', 'term', 'first_source', 'first_medium', 'first_campaign', 'first_content', 'first_at'];

/** An address as a number, or null. @param {string} ip @returns {{ v: 4 | 6, n: bigint } | null} */
function parseIp(ip) {
  const v4 = ip.toLowerCase().replace(/^::ffff:(?=\d+\.)/, '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::\d+)?$/);
  if (v4) {
    const parts = v4.slice(1).map(Number);
    return parts.some((p) => p > 255) ? null : { v: 4, n: parts.reduce((n, p) => n * 256n + BigInt(p), 0n) };
  }
  const halves = ip.replace(/^\[|\].*$/g, '').split('::');
  if (halves.length > 2 || !ip.includes(':')) return null;
  const [head, tail] = [halves[0], halves[1] ?? ''].map((h) => (h ? h.split(':') : []));
  const gap = 8 - head.length - tail.length;
  if (halves.length === 1 ? gap !== 0 : gap < 1) return null;
  const all = [...head, ...Array(gap).fill('0'), ...tail];
  if (!all.every((p) => /^[0-9a-f]{1,4}$/i.test(p))) return null;
  return { v: 6, n: all.reduce((n, p) => n * 65536n + BigInt(`0x${p}`), 0n) };
}
const RANGES = [...PK4, ...PK6].map((c) => {
  const [net, bits] = c.split('/'), a = /** @type {{ v: 4 | 6, n: bigint }} */ (parseIp(net));
  const shift = BigInt((a.v === 4 ? 32 : 128) - Number(bits));
  return { v: a.v, shift, n: a.n >> shift };
});
/** @param {string} ip */
export function inPakistan(ip) {
  const a = parseIp(ip.trim());
  return a !== null && RANGES.some((r) => r.v === a.v && a.n >> r.shift === r.n);
}

class HttpError extends Error {
  /** @param {number} status @param {string} code */
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

/** A short count per visitor, in memory only. Addresses are never stored or logged. */
export function makeLimiter(max = 10, windowMs = 10 * 60 * 1000) {
  /** @type {Map<string, number[]>} */
  const seen = new Map();
  return (/** @type {string} */ who, now = Date.now()) => {
    const hits = (seen.get(who) || []).filter((t) => now - t < windowMs);
    if (hits.length >= max) return false;
    if (seen.size > 5000) seen.clear();
    seen.set(who, [...hits, now]);
    return true;
  };
}

/** Reads the page's own webinar.json, so dates are kept in one place. Remembered for a minute.
 * @param {string} url @param {typeof fetch} fetchFn */
export function makeConfig(url, fetchFn = fetch, ttlMs = 60_000) {
  /** @type {any} */ let last = null;
  let at = 0;
  return async (now = Date.now()) => {
    if (last && now - at < ttlMs) return last;
    try {
      const r = await fetchFn(url, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error(`config ${r.status}`);
      last = await r.json(); at = now;
    } catch (e) { if (!last) throw e; }
    return last;
  };
}

/** Zoom, through a Server-to-Server OAuth app.
 * @param {{ accountId: string, clientId: string, clientSecret: string }} keys @param {typeof fetch} fetchFn */
export function makeZoom({ accountId, clientId, clientSecret }, fetchFn = fetch) {
  let token = '', until = 0;
  async function getToken(fresh = false) {
    if (!fresh && token && Date.now() < until) return token;
    const r = await fetchFn('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'account_credentials', account_id: accountId }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`zoom token ${r.status}`);
    const j = await r.json();
    token = j.access_token; until = Date.now() + (Number(j.expires_in) - 60) * 1000;
    return token;
  }
  /** @param {string} meetingId @param {{ email: string, firstName: string }} who
   * @returns {Promise<{ registrantId: string, joinUrl: string | null }>} */
  return async function register(meetingId, who) {
    const call = async (/** @type {string} */ t) => await fetchFn(`https://api.zoom.us/v2/meetings/${meetingId}/registrants`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: who.email, first_name: who.firstName, language: 'en-US' }),
      signal: AbortSignal.timeout(8000),
    });
    let r = await call(await getToken());
    if (r.status === 401) r = await call(await getToken(true));
    const j = await r.json().catch(() => ({}));
    if (r.status === 201 && j.registrant_id) return { registrantId: j.registrant_id, joinUrl: j.join_url || null };
    // Zoom takes the same person three times a day at most, so this one is already on the list.
    if (r.status === 429 && /registrant/i.test(j.message || '')) throw new HttpError(409, 'already');
    if (r.status === 429) throw new HttpError(503, 'busy');
    if (j.code === 3043) throw new HttpError(409, 'full');
    throw new Error(`zoom ${r.status} code ${j.code ?? '?'}`);
  };
}

/**
 * @param {Request} req
 * @param {{ config: () => Promise<any>, register: (id: string, who: { email: string, firstName: string }) => Promise<{ registrantId: string, joinUrl: string | null }>,
 *   store: { find: (id: string, email: string) => Promise<boolean>, save: (row: Record<string, unknown>) => Promise<void> },
 *   originOk: (origin: string | null) => boolean, allow?: (who: string) => boolean, log?: (line: string) => void, page?: string }} deps
 * @returns {Promise<Response>}
 */
export async function handle(req, { config, register, store, originOk, allow = () => true, log = console.log, page = 'https://jaygptpro.com/webinar/' }) {
  const origin = req.headers.get('origin');
  /** @type {Record<string, string>} */
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && originOk(origin)) {
    Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' });
  }
  // Some browsers' blockers stop the page's background request. The page then sends an ordinary form, which arrives here
  // as a page visit, so the answer is a way back to the page. Its address carries the outcome only, nothing personal.
  const isForm = req.method === 'POST' && /^application\/x-www-form-urlencoded\b/.test(req.headers.get('content-type') || '');
  const send = (/** @type {number} */ status, /** @type {any} */ body) => isForm
    ? new Response(null, { status: 303, headers: { Location: `${page}#${body.ok ? (body.already ? 'already' : 'registered') : `error-${body.error}`}`, 'Cache-Control': 'no-store' } })
    : new Response(JSON.stringify(body), { status, headers });
  try {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed');
    if (!originOk(origin)) throw new HttpError(401, 'wrong_origin');
    if (!isForm && !/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new HttpError(415, 'json_only');
    if (!allow((req.headers.get('x-forwarded-for') || '').split(',')[0].trim())) throw new HttpError(429, 'slow_down');

    const raw = await req.text();
    if (raw.length > MAX_BODY) throw new HttpError(413, 'too_large');
    /** @type {any} */ let data;
    try { data = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw); if (isForm) data.utm = JSON.parse(data.utm || '{}'); } catch { throw new HttpError(400, 'bad_json'); }
    const str = (/** @type {unknown} */ v) => (typeof v === 'string' ? v.trim() : '');

    const ips = (req.headers.get('x-forwarded-for') || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!ips.length || !parseIp(ips[0])) log('visitor address missing');
    if (ips.some(inPakistan) || BLOCKED_ZONES.has(str(data?.tz))) throw new HttpError(403, 'region');

    // People never see this field. A bot that fills it gets a normal looking answer and nothing happens.
    if (str(data?.website)) return send(200, { ok: true });

    const firstName = str(data?.firstName), email = str(data?.email).toLowerCase(), zoomId = str(data?.zoomId);
    // A link in the name would turn Zoom's confirmation email into spam.
    if (!firstName || firstName.length > 64 || /[<>]|https?:|www\.|\/\//i.test(firstName)) throw new HttpError(422, 'bad_name');
    if (email.length > 128 || !EMAIL.test(email)) throw new HttpError(422, 'bad_email');

    const { sessions, minutes } = await config();
    const session = zoomId && sessions.find((/** @type {any} */ s) => s.zoomId === zoomId);
    if (!session || +new Date(session.start) + minutes * 60_000 < Date.now()) throw new HttpError(409, 'closed');

    // The record is a convenience. If the database is down, people can still register.
    const known = await store.find(zoomId, email).catch(() => { log('store find failed'); return false; });
    if (known) return send(200, { ok: true, already: true });

    let zoom;
    try { zoom = await register(zoomId, { email, firstName }); }
    catch (e) {
      if (e instanceof HttpError && e.code === 'already') return send(200, { ok: true, already: true });
      throw e;
    }
    /** @type {Record<string, string>} */
    const utm = {};
    for (const k of UTM) { const v = str(data?.utm?.[k]).slice(0, 100); if (v) utm[k] = v; }
    await store.save({ zoom_meeting_id: zoomId, session_start: session.start, first_name: firstName, email, zoom_registrant_id: zoom.registrantId, utm })
      .catch(() => log('store save failed'));
    if (isForm) log('registered by form');
    return send(200, { ok: true, joinUrl: zoom.joinUrl });
  } catch (e) {
    if (e instanceof HttpError) { log(`refused ${e.code}`); return send(e.status, { error: e.code }); }
    log(`error ${e instanceof Error ? e.message : 'unknown'}`); // never includes a name, an email or a key
    return send(500, { error: 'server_error' });
  }
}
