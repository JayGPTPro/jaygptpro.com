// The form's backend rules. The local preview and the Supabase function both run this file.
import { FORM_VERSION, validateAnswers } from './schema.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CALENDLY_URI = /^https:\/\/api\.calendly\.com\/[\w\-./]{1,300}$/;
const MAX_BODY = 64 * 1024;
const TOLERANCE_S = 180;
// Pages opened before 2026-12-26 don't ask for an email. Until this moment they can still send what they have.
const OLD_PAGES_UNTIL = Date.parse('2026-12-28T00:00:00Z');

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
export function makeLimiter(max = 20, windowMs = 10 * 60 * 1000) {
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

/**
 * @param {Request} req
 * @param {{ store: any, webhookKey?: string, originOk: (origin: string | null) => boolean, allow?: (who: string) => boolean, log?: (line: string) => void, now?: () => number }} deps
 * @returns {Promise<Response>}
 */
export async function handle(req, { store, webhookKey = '', originOk, allow = () => true, log = console.log, now = Date.now }) {
  const route = new URL(req.url).pathname.replace(/\/+$/, '').split('/').pop();
  const origin = req.headers.get('origin');
  /** @type {Record<string, string>} */
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && originOk(origin)) {
    Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' });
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
      // Match on our opaque ID. A rescheduled booking can also be matched through the one it replaced.
      const tag = payload.tracking?.utm_content;
      const submissionId = (UUID.test(tag || '') && await store.exists(tag)) ? tag
        : await store.findByInvitee(inviteeUri) || (payload.old_invitee ? await store.findByInvitee(payload.old_invitee) : null);
      if (!submissionId) return send(200, { matched: false });
      const eventUri = payload.scheduled_event?.uri ?? (typeof payload.event === 'string' ? payload.event : null);
      return send(200, { matched: await store.addBookingEvent({ source: 'webhook', kind, inviteeUri, eventUri, submissionId }) });
    }

    // Everything below is called by our own page only.
    if (!originOk(origin)) throw new HttpError(401, 'wrong_origin');
    if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new HttpError(415, 'json_only');
    if (!allow((req.headers.get('x-forwarded-for') || '').split(',')[0].trim())) throw new HttpError(429, 'slow_down');
    const data = parse(await rawBody(req));

    if (route === 'submissions') {
      if (!UUID.test(data?.requestKey || '')) throw new HttpError(422, 'invalid');
      const oldPage = !data.formVersion && now() < OLD_PAGES_UNTIL;
      const r = validateAnswers(data.answers, { oldPage });
      if (r.ineligible) throw new HttpError(422, 'not_eligible');
      if (!r.ok) throw new HttpError(422, 'invalid');
      return send(200, { id: await store.save(data.requestKey, oldPage ? '2026-12-23.2' : FORM_VERSION, r.answers) });
    }
    if (route === 'booking-report') {
      const { submissionId, inviteeUri, eventUri } = data || {};
      if (!UUID.test(submissionId || '') || !CALENDLY_URI.test(inviteeUri || '') || !CALENDLY_URI.test(eventUri || '')) throw new HttpError(422, 'invalid');
      if (!await store.addBookingEvent({ source: 'browser', kind: 'scheduled', inviteeUri, eventUri, submissionId })) throw new HttpError(404, 'not_found');
      return send(200, { ok: true });
    }
    throw new HttpError(404, 'not_found');
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.code });
    return send(500, { error: 'server_error' });
  }
}
