// The backend rules. The local preview and the Supabase function both run this file.
import { FORM_VERSION, QUESTIONS, validateAnswers } from './schema.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT_NAME = 'Your Personal 2027 AI Strategy Session';
const EVENT_TYPE = '57ad7b67-6418-48a3-8fe1-8874bd3bb365';
const MAX_BODY = 256 * 1024;
const TOLERANCE_S = 180;

class HttpError extends Error {
  /** @param {number} status @param {string} code */
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

/** @param {Request} req @returns {Promise<Uint8Array>} */
async function rawBody(req) {
  if (Number(req.headers.get('content-length')) > MAX_BODY) throw new HttpError(413, 'too_large');
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length > MAX_BODY) throw new HttpError(413, 'too_large');
  return buf;
}
/** @param {Uint8Array} buf @returns {any} */
const parse = (buf) => { try { return JSON.parse(new TextDecoder().decode(buf)); } catch { throw new HttpError(400, 'bad_json'); } };

/** @param {string | null} header @param {Uint8Array} body @param {string} key */
export async function verifySignature(header, body, key, nowS = Date.now() / 1000) {
  const parts = Object.fromEntries(String(header || '').split(',').map((p) => p.trim().split('=')));
  if (!key || !/^\d+$/.test(parts.t || '') || !/^[0-9a-f]{64}$/i.test(parts.v1 || '')) return false;
  if (Math.abs(nowS - Number(parts.t)) > TOLERANCE_S) return false;
  const enc = new TextEncoder(), head = enc.encode(`${parts.t}.`);
  const signed = new Uint8Array(head.length + body.length);
  signed.set(head); signed.set(body, head.length);
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', k, Uint8Array.from(parts.v1.match(/../g), (/** @type {string} */ x) => parseInt(x, 16)), signed);
}

/** Keeps a short count per visitor in memory. Addresses are never stored or logged. */
export function makeLimiter(max = 30, windowMs = 10 * 60 * 1000) {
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

/** The same booking always gets the same key, so two messages about it can never make two rows. @param {string} uri */
async function keyFor(uri) {
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uri)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** One entry per email, for the team page. Someone who sent the form twice and booked once has booked.
 * The newest answer to each question is in `answers`, different older ones are in `earlier`.
 * @param {any[]} rows newest first */
export function people(rows) {
  /** @type {Map<string, any>} */
  const byEmail = new Map();
  for (const r of rows) {
    const key = r.answers.email || r.id;
    const p = byEmail.get(key) || { answers: {}, earlier: {}, status: 'none', meeting_at: null, submitted_at: null };
    byEmail.set(key, p);
    for (const q of QUESTIONS) {
      const v = r.answers[q.id];
      if (!v || p.answers[q.id] === v) continue;
      if (!p.answers[q.id]) p.answers[q.id] = v;
      else if (!p.earlier[q.id]?.includes(v)) (p.earlier[q.id] ||= []).push(v);
    }
    if (r.source === 'form') p.submitted_at ||= r.submitted_at;
    if (r.booking_status === 'booked') {
      // Two live bookings: show the later one.
      if (r.meeting_at && !(Date.parse(p.meeting_at) > Date.parse(r.meeting_at))) p.meeting_at = r.meeting_at;
      p.status = 'booked';
    } else if (r.booking_status === 'canceled' && p.status === 'none') p.status = 'canceled';
  }
  return [...byEmail.values()];
}

/**
 * @param {Request} req
 * @param {{ store: any, webhookKey?: string, originOk: (origin: string | null) => boolean, isTeam: (token: string) => Promise<boolean>, allow?: (who: string) => boolean, log?: (line: string) => void }} deps
 * @returns {Promise<Response>}
 */
export async function handle(req, { store, webhookKey = '', originOk, isTeam, allow = () => true, log = console.log }) {
  const route = new URL(req.url).pathname.replace(/\/+$/, '').split('/').pop();
  const origin = req.headers.get('origin');
  /** @type {Record<string, string>} */
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && originOk(origin)) {
    Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, authorization' });
  }
  const send = (/** @type {number} */ status, /** @type {unknown} */ body) => {
    log(`${new Date().toISOString()} ${req.method} ${String(route).slice(0, 40)} ${status}`);
    return new Response(JSON.stringify(body), { status, headers });
  };

  try {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed');

    if (route === 'calendly-webhook') {
      if (!webhookKey) throw new HttpError(503, 'webhook_not_configured');
      const body = await rawBody(req);
      if (!await verifySignature(req.headers.get('calendly-webhook-signature'), body, webhookKey)) throw new HttpError(401, 'bad_signature');
      const { event, payload } = parse(body) || {};
      const kind = event === 'invitee.created' ? 'scheduled' : event === 'invitee.canceled' ? 'canceled' : null;
      const inviteeUri = payload?.uri;
      if (!kind || typeof inviteeUri !== 'string') return send(200, { matched: false });

      // Calendly sends every booking Jay gets, for every kind of meeting. First: do we already know this one?
      const tag = payload.tracking?.utm_content;
      let submissionId = (UUID.test(tag || '') && await store.exists(tag)) ? tag
        : await store.findByInvitee(inviteeUri) || (payload.old_invitee ? await store.findByInvitee(payload.old_invitee) : null);
      // Booked this session without going through the page: keep it as a row of its own. people() joins it to the same email.
      const meeting = payload.scheduled_event || {};
      if (!submissionId && (String(meeting.event_type || '').endsWith(`/${EVENT_TYPE}`) || meeting.name === EVENT_NAME)) {
        const { answers } = validateAnswers({ full_name: payload.name, email: payload.email });
        submissionId = await store.save(await keyFor(inviteeUri), FORM_VERSION, answers, 'calendly');
      }
      if (!submissionId) return send(200, { matched: false });
      await store.addBookingEvent({ kind, inviteeUri, submissionId, startsAt: meeting.start_time ?? null });
      return send(200, { matched: true });
    }

    // Everything below is called by our own pages only.
    if (!originOk(origin)) throw new HttpError(401, 'wrong_origin');
    if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new HttpError(415, 'json_only');
    if (!allow((req.headers.get('x-forwarded-for') || '').split(',')[0].trim())) throw new HttpError(429, 'slow_down');

    if (route === 'team') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
      if (!token || !await isTeam(token)) throw new HttpError(403, 'not_on_the_team');
      return send(200, { people: people(await store.list()) });
    }
    if (route === 'submissions') {
      const data = parse(await rawBody(req));
      const r = validateAnswers(data?.answers);
      if (!UUID.test(data?.requestKey || '') || !r.ok) throw new HttpError(422, 'invalid');
      return send(200, { id: await store.save(data.requestKey, FORM_VERSION, r.answers, 'form') });
    }
    throw new HttpError(404, 'not_found');
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.code });
    log(`error ${e instanceof Error ? e.message.slice(0, 80) : 'unknown'}`);
    return send(500, { error: 'server_error' });
  }
}
