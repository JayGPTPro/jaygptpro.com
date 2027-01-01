// node --test. Zoom, the database and the site are all stand-ins. Nothing here leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, inPakistan, makeConfig, makeLimiter, makeZoom } from './core.mjs';

const SITE = 'https://jaygptpro.com', later = new Date(Date.now() + 864e5).toISOString(), past = new Date(Date.now() - 864e5).toISOString();
const CONFIG = { minutes: 60, sessions: [{ start: later, zoomId: '111' }, { start: later, zoomId: '222' }, { start: past, zoomId: '333' }, { start: later, zoomId: '' }] };
const json = (status, body) => new Response(JSON.stringify(body), { status });

function setup(over = {}) {
  const rows = [], calls = [], logs = [];
  const deps = {
    config: async () => CONFIG,
    register: async (id, who) => { calls.push([id, who]); return { registrantId: 'r1', joinUrl: 'https://us06web.zoom.us/w/1?tk=x' }; },
    store: { find: async (id, email) => rows.some((r) => r.zoom_meeting_id === id && r.email === email), save: async (r) => { rows.push(r); } },
    originOk: (o) => o === SITE, log: (l) => logs.push(l), ...over };
  const post = async (body, headers = {}) => {
    const r = await handle(new Request('https://x.test/webinar-register', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), deps);
    return { status: r.status, body: await r.json(), headers: r.headers };
  };
  return { rows, calls, logs, post, deps };
}
const good = { zoomId: '222', firstName: ' Dana ', email: 'Dana@Example.com', website: '', utm: { source: 'whatsapp', evil: 'x', campaign: 'c'.repeat(300) } };

test('registers for the chosen date and records the source', async () => {
  const s = setup(), r = await s.post(good);
  assert.equal(r.status, 200); assert.equal(r.body.ok, true); assert.match(r.body.joinUrl, /zoom\.us/);
  assert.deepEqual(s.calls, [['222', { email: 'dana@example.com', firstName: 'Dana' }]]);
  assert.equal(s.rows[0].utm.source, 'whatsapp'); assert.equal(s.rows[0].utm.campaign.length, 100); assert.equal('evil' in s.rows[0].utm, false);
});
test('keeps the first link beside the latest one', async () => {
  const s = setup(); await s.post({ ...good, utm: { source: 'newsletter', first_source: 'kevin_king', first_content: 'email_1' } });
  assert.deepEqual(s.rows[0].utm, { source: 'newsletter', first_source: 'kevin_king', first_content: 'email_1' });
});
test('same person twice: no second Zoom call and no join link', async () => {
  const s = setup(); await s.post(good); const r = await s.post(good);
  assert.deepEqual(r.body, { ok: true, already: true }); assert.equal(s.calls.length, 1);
  assert.equal((await s.post({ ...good, zoomId: '111' })).body.joinUrl !== undefined, true);
});
test('refuses bad input before Zoom is called', async () => {
  const s = setup();
  for (const [change, status] of [[{ firstName: '' }, 422], [{ firstName: 'win www.x.com' }, 422], [{ email: 'nope' }, 422], [{ email: 'a@b.com,c@d.com' }, 422],
    [{ zoomId: '999' }, 409], [{ zoomId: '333' }, 409], [{ zoomId: '' }, 409], [{ zoomId: { $ne: 1 } }, 409]])
    assert.equal((await s.post({ ...good, ...change })).status, status, JSON.stringify(change));
  assert.equal((await s.post('{')).status, 400); assert.equal((await s.post('null')).status, 422);
  assert.equal((await s.post({ ...good, x: 'y'.repeat(9000) })).status, 413);
  assert.equal(s.calls.length, 0);
});
test('a filled trap field looks fine and does nothing', async () => {
  const s = setup(); assert.deepEqual((await s.post({ ...good, website: 'x' })).body, { ok: true }); assert.equal(s.calls.length, 0);
});
test('another site, or the deploy probe with no origin, gets 401', async () => {
  const s = setup(); const r = await s.post(good, { origin: 'https://evil.test' });
  assert.equal(r.status, 401); assert.equal(r.headers.get('access-control-allow-origin'), null);
  const p = await handle(new Request('https://x.test/', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }), s.deps); assert.equal(p.status, 401);
});
test('no sign-ups from Pakistan, by connection or by device time zone', async () => {
  const s = setup();
  for (const [change, headers] of [[{}, { 'x-forwarded-for': '39.32.0.9, 10.0.0.1' }], [{ tz: 'Asia/Karachi' }, { 'x-forwarded-for': '8.8.8.8' }]]) {
    const r = await s.post({ ...good, ...change }, headers);
    assert.equal(r.status, 403); assert.deepEqual(r.body, { error: 'region' });
  }
  assert.equal(s.calls.length + s.rows.length, 0);
  assert.equal((await s.post({ ...good, tz: 'Asia/Kolkata' }, { 'x-forwarded-for': '8.8.8.8' })).status, 200);
  assert.equal((await s.post({ ...good, zoomId: '111', tz: 7 })).status, 200);
});
test('address check: edges of ranges, IPv6, and odd input', () => {
  for (const ip of ['14.1.104.0', '14.1.107.255', '::ffff:14.1.104.7', '2001:dd8:1c::1', '2001:0dd8:001c:ffff:1:2:3:4', '39.32.0.9:443']) assert.equal(inPakistan(ip), true, ip);
  for (const ip of ['14.1.103.255', '14.1.108.0', '2001:dd8:1d::1', '::1', '', 'unknown', '999.1.1.1', '1:2:3', '8.8.8.8', '1::2::3']) assert.equal(inPakistan(ip), false, ip);
});
test('visitor limit', async () => {
  const s = setup({ allow: makeLimiter(2) }); await s.post(good); await s.post(good); assert.equal((await s.post(good)).status, 429);
});
test('database down: the person is still registered', async () => {
  const no = async () => { throw new Error('db'); }; const s = setup({ store: { find: no, save: no } });
  assert.equal((await s.post(good)).body.ok, true); assert.equal(s.calls.length, 1);
});
test('never says registered when Zoom fails, and logs no personal details', async () => {
  const s = setup({ register: async () => { throw new Error('zoom 500 code ?'); } }), r = await s.post(good);
  assert.equal(r.status, 500); assert.equal(r.body.ok, undefined); assert.equal(s.rows.length, 0); assert.doesNotMatch(s.logs.join(), /dana/i);
});

function fakeZoom(answers) {
  const seen = []; let tokens = 0;
  const fn = async (url, o) => { if (String(url).includes('/oauth/token')) { tokens++; return json(200, { access_token: `t${tokens}`, expires_in: 3599 }); }
    seen.push({ url, auth: o.headers.Authorization, body: JSON.parse(o.body) }); return answers.shift(); };
  return { fn, seen, tokens: () => tokens };
}
const keys = { accountId: 'a', clientId: 'b', clientSecret: 'c' }, who = { email: 'd@e.com', firstName: 'Dana' };
test('Zoom call: right address, token reused, renewed once after a 401', async () => {
  const ok = () => json(201, { registrant_id: 'r', join_url: 'https://zoom.us/w/1' });
  const z = fakeZoom([ok(), json(401, {}), ok()]), reg = makeZoom(keys, z.fn);
  await reg('222', who); await reg('222', who);
  assert.equal(z.seen[0].url, 'https://api.zoom.us/v2/meetings/222/registrants'); assert.equal(z.seen[0].body.first_name, 'Dana');
  assert.equal(z.tokens(), 2); assert.equal(z.seen[2].auth, 'Bearer t2');
});
test('Zoom errors become clear answers', async () => {
  const cases = [[json(400, { code: 3043 }), 'full'], [json(429, { message: 'You have exceeded the daily rate limit (3) of Add meeting registrant API requests for the registrant' }), 'already'], [json(429, { message: 'per-second limit' }), 'busy'], [json(404, { code: 3001 }), undefined]];
  for (const [res, code] of cases) await assert.rejects(makeZoom(keys, fakeZoom([res]).fn)('1', who), (e) => e.code === code);
});
test('config: a failed refresh keeps the last good dates', async () => {
  let up = true; const c = makeConfig('u', async () => up ? json(200, CONFIG) : json(500, {}), 0);
  await c(1); up = false; assert.equal((await c(9e9)).sessions.length, 4);
});
test('ordinary form, for browsers that block the request: same checks, back to the page with the outcome only', async () => {
  const s = setup(), send = async (change = {}, headers = {}) => {
    const r = await handle(new Request('https://x.test/webinar-register', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded', ...headers },
      body: new URLSearchParams({ ...good, utm: JSON.stringify(good.utm), ...change }).toString() }), s.deps);
    return [r.status, r.headers.get('location')];
  };
  assert.deepEqual(await send(), [303, `${SITE}/webinar/#registered`]);
  assert.equal(s.rows[0].email, 'dana@example.com'); assert.equal(s.rows[0].utm.source, 'whatsapp');
  assert.deepEqual(await send(), [303, `${SITE}/webinar/#already`]);
  assert.deepEqual(await send({ zoomId: '111' }), [303, `${SITE}/webinar/#registered`]);
  assert.deepEqual(await send({ tz: 'Asia/Karachi' }), [303, `${SITE}/webinar/#error-region`]);
  assert.deepEqual(await send({ email: 'x' }), [303, `${SITE}/webinar/#error-bad_email`]);
  assert.deepEqual(await send({ utm: '{' }), [303, `${SITE}/webinar/#error-bad_json`]);
  assert.deepEqual(await send({}, { origin: 'https://evil.test' }), [303, `${SITE}/webinar/#error-wrong_origin`]);
  assert.equal(s.calls.length, 2);
});
