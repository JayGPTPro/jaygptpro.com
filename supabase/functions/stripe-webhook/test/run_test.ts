// Runs the REAL stripe-webhook handler against a stubbed database.
// Scenarios cover the launch-day cases the audit flagged.
import { DB, LOG } from "./stub_supabase.ts";

// Match production: both secrets ARE set in the deployed environment.
Deno.env.set('EDGE_SHARED_SECRET', 'test-form-secret');
Deno.env.set('STRIPE_SECRET_KEY', 'sk_test_stub');
Deno.env.set('RESEND_API_KEY', 're_test_stub');
Deno.env.set('SUPABASE_URL', 'https://stub.supabase.co');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'stub-service-key');

let handler: (r: Request) => Promise<Response>;
// capture the handler instead of starting a server
(Deno as any).serve = (h: any) => { handler = h; return { finished: Promise.resolve() } as any; };

// welcome function call: succeed unless the test says otherwise.
// stripeLineItems: what the Stripe line-items lookup returns ([] simulates a missing key
// or a failed call, which is the blind spot the guard has to survive).
export const sendState = { ok: true, addonOk: true, calls: [] as any[], stripeLineItems: ['prod_UxhJATVn8CEfCT'], mails: [] as any[], mailOk: true };
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input);
  if (url.includes('/functions/v1/christmas-films')) {   // a read (the bonus lookup), not a send
    return new Response(JSON.stringify((sendState as any).filmsReply || { error: 'order not found' }), { status: (sendState as any).filmsReply ? 200 : 404 });
  }
  if (url.includes('/functions/v1/')) {
    sendState.calls.push({ url, body: init?.body ? JSON.parse(init.body) : {} });
    const okForThis = url.includes('donna-addon') ? sendState.addonOk : sendState.ok;
    return new Response(JSON.stringify({ ok: okForThis }), { status: okForThis ? 200 : 502 });
  }
  if (url.includes('api.resend.com')) {
    const m = JSON.parse(init?.body || '{}');
    sendState.mails.push(m);
    const failThis = !!(sendState as any).mailFailTo && String(m.to).includes((sendState as any).mailFailTo);
    return new Response(JSON.stringify({ id: 'mail_stub' }), { status: sendState.mailOk && !failThis ? 200 : 500 });
  }
  if (url.includes('api.stripe.com/v1/subscription')) {   // the payment plan's end (bf11 payments=N)
    const st = (sendState as any).plan || ((sendState as any).plan = { calls: [] as any[], schedule: null as any, fail: false });
    const body = init?.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : null;
    st.calls.push({ url, method: init?.method || 'GET', body });
    if (st.fail) return new Response(JSON.stringify({ error: { message: 'stub refused' } }), { status: 400 });
    if (/\/v1\/subscriptions\//.test(url)) return new Response(JSON.stringify({ id: 'sub_plan', schedule: st.schedule ? st.schedule.id : null }), { status: 200 });
    if (/\/v1\/subscription_schedules$/.test(url)) {
      st.schedule = { id: 'sub_sched_plan', end_behavior: 'release', phases: [{ start_date: 1795651200, end_date: 1798243200, items: [{ price: 'price_5x100' }] }] };
      return new Response(JSON.stringify(st.schedule), { status: 200 });
    }
    if (/\/v1\/subscription_schedules\//.test(url)) {
      if (body) { st.schedule.end_behavior = body.end_behavior; st.schedule.phases[0].end_date = Number(body['phases[0][end_date]']); }
      return new Response(JSON.stringify(st.schedule), { status: 200 });
    }
  }
  if (url.includes('api.stripe.com')) {
    return new Response(JSON.stringify({ data: sendState.stripeLineItems.map(p => ({ price: { product: p } })) }), { status: 200 });
  }
  return realFetch(input, init);
}) as any;

await import("./index.ts");
// Wonka is evergreen from 12.10.2026: every Wonka purchase joins the coming Monday's
// cohort, computed by the same cohort-calendar.js the webhook imports.
await import("../../../../wonka-bootcamp/cohort-calendar.js");   // also when testing an older index.ts
// The webhook bundles a COPY of the calendar (the Supabase bundler will not fetch it by
// URL). The copy and the site file must be byte for byte the same.
{
  const site = await Deno.readTextFile(new URL("../../../../wonka-bootcamp/cohort-calendar.js", import.meta.url));
  const copy = await Deno.readTextFile(new URL("../cohort-calendar.js", import.meta.url));
  if (site !== copy) { console.error("cohort-calendar.js beside the webhook differs from wonka-bootcamp/. Copy it over."); Deno.exit(1); }
}
const WC = (globalThis as any).WonkaCalendar;
const WONKA_NOW: string = WC.cohortId(WC.nextCohortStart(new Date()));

const GOLDEN = 'prod_UxhJATVn8CEfCT';
const PLINK_GOLDEN = 'plink_1U1vCERqcDuiISNTjqJvj1P5';
// Round 2: its own product, and two links into it.
const GOLDEN_R2 = 'prod_VB9jlkEBHv4Ddh';
const PLINK_R2 = 'plink_1UAnQfRqcDuiISNTLrxgGeIg';        // $997, WONKA300 takes it to $697
const PLINK_R2_FLAT = 'plink_1UAnSIRqcDuiISNT7A1vPRac';   // $697 flat, no coupon
// Round 2's $497 flat link, 8.9. VAULT500 is a fixed-USD coupon, so Adaptive Pricing
// cannot apply it for a buyer offered a local currency: they see $997 and a generic
// error. This link bakes $497 into the price instead, which converts cleanly. It is
// NOT in the rounds row (both plink columns are taken by $997 and $697), so code is
// its only route and test 13 is what proves it.
const PLINK_R2_FLAT_497 = 'plink_1UDNMERqcDuiISNTF5stng8V';
// Round 1's $497 flat link. It took the rounds row's discounted column on 1.9,
// which the Private Tour used to hold: round 1 is off the sales page and this is
// the link Jay hands out now, so it is the one that needs the primary route.
const PLINK_FLAT_R1 = 'plink_1U8laoRqcDuiISNT1xwjgIAy';

function reset() {
  DB.allowed_emails = []; DB.stripe_customers = []; DB.bina_registrations = [];
  DB.rounds = [
    { id: 'wonka_r1', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: PLINK_GOLDEN, stripe_plink_discounted: PLINK_FLAT_R1, stripe_product_id: GOLDEN, start_date: '2026-09-01' },
    { id: 'wonka_r2', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: PLINK_R2, stripe_plink_discounted: PLINK_R2_FLAT, stripe_product_id: GOLDEN_R2, start_date: '2026-09-22' },
    { id: 'round1', welcome_email_fn_slug: null, start_date: '2026-04-01' },
  ];
  LOG.length = 0; sendState.calls = []; sendState.ok = true; sendState.addonOk = true; sendState.mails = []; sendState.mailOk = true; (sendState as any).mailFailTo = ''; (sendState as any).plan = null;
  sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT'];
}

const session = (email: string, amount = 69700) => ({
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_test_1', payment_intent: 'pi_test_1', amount_total: amount, currency: 'usd',
    customer_email: email, customer_details: { name: 'Test Buyer', email, phone: null, address: { country: 'US' } },
    customer: 'cus_test', payment_link: PLINK_GOLDEN } },
});

const post = (body: any) => handler(new Request('https://x/y', { method: 'POST', body: JSON.stringify(body) }));

let pass = 0, fail = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${detail}`); }
}

// ---------------------------------------------------------------
console.log('\n1. Brand new buyer');
reset();
let res = await post(session('new@buyer.com'));
let row = DB.allowed_emails.find(r => r.email === 'new@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check("round = the current cohort", row?.round === WONKA_NOW, JSON.stringify(row));
check('welcome sent once', sendState.calls.length === 1 && sendState.calls[0].url.includes('send-welcome-wonka'));

// ---------------------------------------------------------------
console.log('\n2. RETURNING Donna customer buys Wonka  <-- the launch-day case');
reset();
DB.allowed_emails.push({ email: 'donna@alum.com', round: 'round1', addon_donna: false,
  welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old_donna' });
res = await post(session('donna@alum.com'));
row = DB.allowed_emails.find(r => r.email === 'donna@alum.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('moved to the current cohort (portal would otherwise refuse them)', row?.round === WONKA_NOW, JSON.stringify(row));
check('Donna access preserved via addon_donna', row?.addon_donna === true, JSON.stringify(row));
check('welcome email actually sent', sendState.calls.length === 1, JSON.stringify(sendState.calls));
check('welcome timestamp re-stamped', !!row?.welcome_email_sent_at);

// ---------------------------------------------------------------
console.log('\n3. Stripe retries the SAME event (must not double-send)');
reset();
await post(session('retry@buyer.com'));
const afterFirst = sendState.calls.length;
await post(session('retry@buyer.com'));
check('first delivery sent one welcome', afterFirst === 1);
check('replay sent no second welcome', sendState.calls.length === 1, `calls=${sendState.calls.length}`);
check('still exactly one row', DB.allowed_emails.filter(r => r.email === 'retry@buyer.com').length === 1);

// ---------------------------------------------------------------
console.log('\n4. Welcome send fails -> claim released and Stripe told to retry');
reset();
sendState.ok = false;
res = await post(session('fails@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'fails@buyer.com');
check('http 500 so Stripe retries', res.status === 500, `got ${res.status}`);
check('claim released for the retry', (row?.welcome_email_sent_at ?? null) === null, JSON.stringify(row));
sendState.ok = true;
res = await post(session('fails@buyer.com'));
check('retry now delivers the welcome', sendState.calls.length === 2, `calls=${sendState.calls.length}`);
check('retry returns 200', res.status === 200, `got ${res.status}`);

// ---------------------------------------------------------------
console.log('\n5a. Wonka plink swapped in Stripe, rounds row stale (product still identifies it)');
reset();
DB.rounds = [{ id: 'wonka_r1', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: null, stripe_plink_discounted: null, stripe_product_id: null, start_date: '2026-09-01' }];
let orphan: any = session('orphan@buyer.com');
orphan.data.object.payment_link = 'plink_brand_new_xyz';
res = await post(orphan);
row = DB.allowed_emails.find(r => r.email === 'orphan@buyer.com');
// the product fallback should RESCUE this, so resolving to wonka_r1 is the good outcome;
// refusing is the acceptable one. Landing in a Donna cohort is the failure.
check('rescued by the product route, or refused', row?.round === WONKA_NOW || res.status === 500, `status=${res.status} row=${JSON.stringify(row)}`);
check('never written into a wk_ Donna cohort', !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

console.log('\n5b. Same, but the Stripe line-items call also fails (plink route must carry it)');
reset();
DB.rounds = [{ id: 'wonka_r1', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: null, stripe_plink_discounted: null, stripe_product_id: null, start_date: '2026-09-01' }];
sendState.stripeLineItems = []; // simulates a missing key or a 5xx from Stripe
orphan = session('orphan2@buyer.com'); // arrives on the KNOWN Golden Ticket plink
res = await post(orphan);
row = DB.allowed_emails.find(r => r.email === 'orphan2@buyer.com');
// Used to assert a 500 here, because nothing could resolve a purchase whose rounds
// row had lost its plinks and whose product Stripe would not return. Every Wonka
// plink now lives in FALLBACK_PLINK_TO_ROUND, so this resolves outright and the
// buyer is in immediately rather than waiting on a Stripe retry. Strictly better.
check('rescued by the plink map, not refused', res.status === 200 && row?.round === WONKA_NOW, `status=${res.status} row=${JSON.stringify(row)}`);
check('never written into a wk_ Donna cohort', !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

console.log('\n5c. A real Donna evergreen buyer must still work (no regression)');
reset();
const donna: any = session('evergreen@buyer.com', 9700);
donna.data.object.payment_link = 'plink_1TevFWRqcDuiISNTHnwIfuLq'; // known evergreen plink
res = await post(donna);
row = DB.allowed_emails.find(r => r.email === 'evergreen@buyer.com');
check('still lands in a wk_ cohort', String(row?.round || '').startsWith('wk_'), JSON.stringify(row));
check('http 200', res.status === 200, `got ${res.status}`);

// ---------------------------------------------------------------
console.log('\n6. A returning buyer with round=unknown gets no free Donna access');
reset();
DB.allowed_emails.push({ email: 'unk@buyer.com', round: 'unknown', addon_donna: false, welcome_email_sent_at: null, stripe_payment_id: null });
await post(session('unk@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'unk@buyer.com');
check('round = the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('addon_donna stays false', row?.addon_donna !== true, JSON.stringify(row));


// ---------------------------------------------------------------
// THE PRIVATE TOUR, $2,999. Jay asked for this to be proven without a real
// purchase (11.8). Its plink is parked in stripe_plink_discounted, which is the
// column a discount link would normally own, so it is worth testing every route
// in on its own rather than assuming the Golden Ticket cases cover it.
const PRIVATE = 'prod_UxhOUOpgTAGC7q';
const PLINK_PRIVATE = 'plink_1TxmiPRqcDuiISNTKsKrn7Lz';
const tourSession = (email: string) => {
  const s: any = session(email, 299900);
  s.data.object.payment_link = PLINK_PRIVATE;
  return s;
};

console.log('\n7a. Private Tour, brand new buyer');
reset();
sendState.stripeLineItems = [PRIVATE];
res = await post(tourSession('tour@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'tour@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('round = the current cohort (via the discounted column)', row?.round === WONKA_NOW, JSON.stringify(row));
check('marked paid', row?.customer_type === 'paid' || row?.stripe_payment_id, JSON.stringify(row));
check('Wonka welcome sent, not a Donna one', sendState.calls.length === 1 && sendState.calls[0].url.includes('send-welcome-wonka'), JSON.stringify(sendState.calls));
check('payment recorded at $2,999', DB.stripe_customers.some(c => c.email === 'tour@buyer.com' && c.amount_paid === 299900 && c.round === WONKA_NOW), JSON.stringify(DB.stripe_customers));
check('not labelled TEST (that would revoke access)', !DB.stripe_customers.some(c => c.email === 'tour@buyer.com' && String(c.coupon_used).toUpperCase() === 'TEST'));
check('access not revoked', (row?.access_revoked_at ?? null) === null, JSON.stringify(row));

console.log('\n7b. Private Tour when the Stripe line-items call fails (plink must carry it)');
reset();
sendState.stripeLineItems = [];
res = await post(tourSession('tour2@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'tour2@buyer.com');
check('still resolves to the current cohort', row?.round === WONKA_NOW, `status=${res.status} row=${JSON.stringify(row)}`);
check('never dropped into a Donna wk_ cohort', !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

console.log('\n7c. Private Tour bought by a RETURNING Donna member');
reset();
sendState.stripeLineItems = [PRIVATE];
DB.allowed_emails.push({ email: 'tour3@alum.com', round: 'round1', addon_donna: false,
  welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old_donna' });
res = await post(tourSession('tour3@alum.com'));
row = DB.allowed_emails.find(r => r.email === 'tour3@alum.com');
check('moved to the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('keeps Donna via addon_donna', row?.addon_donna === true, JSON.stringify(row));
check('welcome actually sent', sendState.calls.length === 1, JSON.stringify(sendState.calls));

console.log('\n7d. Private Tour with the rounds row stale (product route must rescue)');
reset();
sendState.stripeLineItems = [PRIVATE];
DB.rounds = [{ id: 'wonka_r1', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: null, stripe_plink_discounted: null, stripe_product_id: null, start_date: '2026-09-01' }];
res = await post(tourSession('tour4@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'tour4@buyer.com');
check('rescued by FALLBACK_PRODUCT_TO_ROUND', row?.round === WONKA_NOW, `status=${res.status} row=${JSON.stringify(row)}`);
check('never dropped into a Donna wk_ cohort', !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));


console.log('\n7e. Private Tour PLUS the $250 Donna cross-sell (both checkouts offer it)');
reset();
sendState.stripeLineItems = [PRIVATE, 'prod_UxhPy8Tfpeiwv6'];
const bundle: any = tourSession('tour5@buyer.com');
bundle.data.object.amount_total = 324900;             // 2999 + 250
res = await post(bundle);
row = DB.allowed_emails.find(r => r.email === 'tour5@buyer.com');
check('still round = the current cohort, the add-on never decides the round', row?.round === WONKA_NOW, JSON.stringify(row));
check('Donna add-on granted', row?.addon_donna === true, JSON.stringify(row));
check('Wonka welcome, not a Donna one', sendState.calls.some(c => c.url.includes('send-welcome-wonka')) && !sendState.calls.some(c => c.url.includes('send-welcome-english')), JSON.stringify(sendState.calls.map(c => c.url)));
// this buyer DID pay for the cross-sell, so the second email is correct, not a leak
check('and the add-on email they paid for', sendState.calls.some(c => c.url.includes('donna-addon')), JSON.stringify(sendState.calls.map(c => c.url)));


// ---------------------------------------------------------------
// ALIAS BUYERS. Two real customers paid $497 on launch day and were refused at
// the gate (11.8): their paying address is an alias row whose primary_email points
// at another row, and BOTH portals follow that pointer. The money upgraded the
// alias; the gate kept reading a Donna round on the target.
console.log('\n8a. Buyer whose paying address is an alias for another row');
reset();
DB.allowed_emails.push({ email: 'alias@buyer.com', round: 'round2', addon_donna: false,
  primary_email: 'primary@buyer.com', welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old' });
DB.allowed_emails.push({ email: 'primary@buyer.com', round: 'wk_2026_06_29', addon_donna: false,
  welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old2' });
res = await post(session('alias@buyer.com'));
const aliasRow = DB.allowed_emails.find(r => r.email === 'alias@buyer.com');
const primaryRow = DB.allowed_emails.find(r => r.email === 'primary@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('the row the GATE reads is on the current cohort', primaryRow?.round === WONKA_NOW, JSON.stringify(primaryRow));
check('its Donna access is preserved', primaryRow?.addon_donna === true, JSON.stringify(primaryRow));
check('the alias row is upgraded too', aliasRow?.round === WONKA_NOW, JSON.stringify(aliasRow));
check('alias still points at the primary', aliasRow?.primary_email === 'primary@buyer.com', JSON.stringify(aliasRow));
check('welcome sent once', sendState.calls.length === 1, JSON.stringify(sendState.calls));

// EXPECTATION CHANGED with the cluster invariant, deliberately. It used to demand a
// 500 here, because back then the TARGET row decided access and a missing target
// meant the buyer was lost. Now the buyer's OWN row is made valid, and the portal
// falls back to it when the pointer leads nowhere, so a dangling pointer costs the
// customer nothing. Keeping the old 500 would make Stripe retry forever and light up
// the dashboard for somebody who is already inside.
console.log('\n8b. A dangling alias must not block the buyer');
reset();
DB.allowed_emails.push({ email: 'orphanalias@buyer.com', round: 'round2', addon_donna: false,
  primary_email: 'nobody@nowhere.com', welcome_email_sent_at: null, stripe_payment_id: null });
res = await post(session('orphanalias@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'orphanalias@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('their own row is valid, which is all the gate reads', row?.round === WONKA_NOW, JSON.stringify(row));
check('Donna access preserved', row?.addon_donna === true, JSON.stringify(row));
check('welcome sent', sendState.calls.length === 1, JSON.stringify(sendState.calls));

console.log('\n8c. A normal buyer with no alias is untouched');
reset();
res = await post(session('plain@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'plain@buyer.com');
check('round = the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('no stray addon_donna', row?.addon_donna !== true, JSON.stringify(row));


// ---------------------------------------------------------------
// THE CLUSTER INVARIANT. RLS ("Users can check their own email") means a portal
// reads exactly ONE row: the signed-in address. So every address a human can sign
// in with must be independently valid. Upgrading only the row that paid is what
// locked two real customers out on launch night.
console.log('\n9a. Buyer paid on the TARGET; the alias they sign in with must work too');
reset();
DB.allowed_emails.push({ email: 'payer@buyer.com', round: 'round2', addon_donna: false,
  welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old' });
DB.allowed_emails.push({ email: 'signin@gmail.com', round: 'round2', addon_donna: false,
  primary_email: 'payer@buyer.com', welcome_email_sent_at: null, stripe_payment_id: null });
res = await post(session('payer@buyer.com'));
let payerRow = DB.allowed_emails.find(r => r.email === 'payer@buyer.com');
let signinRow = DB.allowed_emails.find(r => r.email === 'signin@gmail.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('the row that paid is on the current cohort', payerRow?.round === WONKA_NOW, JSON.stringify(payerRow));
check('the row they SIGN IN with is on the current cohort', signinRow?.round === WONKA_NOW, JSON.stringify(signinRow));
check('the linked row keeps its Donna access', signinRow?.addon_donna === true, JSON.stringify(signinRow));
check('the linked row keeps its pointer', signinRow?.primary_email === 'payer@buyer.com', JSON.stringify(signinRow));
check('no welcome claim stolen from the linked row', (signinRow?.welcome_email_sent_at ?? null) === null, JSON.stringify(signinRow));

console.log('\n9b. Two aliases on one human: BOTH must open the door');
reset();
DB.allowed_emails.push({ email: 'hub@buyer.com', round: 'round1', addon_donna: false, welcome_email_sent_at: 'x', stripe_payment_id: 'pi_old' });
DB.allowed_emails.push({ email: 'a1@gmail.com', round: 'round1', addon_donna: false, primary_email: 'hub@buyer.com', welcome_email_sent_at: null });
DB.allowed_emails.push({ email: 'a2@gmail.com', round: 'round1', addon_donna: false, primary_email: 'hub@buyer.com', welcome_email_sent_at: null });
res = await post(session('a1@gmail.com'));
for (const e of ['hub@buyer.com', 'a1@gmail.com', 'a2@gmail.com']) {
  const r = DB.allowed_emails.find(x => x.email === e);
  check(`${e} enters`, r?.round === WONKA_NOW, JSON.stringify(r));
  check(`${e} keeps Donna`, r?.addon_donna === true, JSON.stringify(r));
}

console.log('\n9b2. An alias parked on \'unknown\' still keeps the human\'s Donna access');
// Izzy Benoliel, 24.8.2026. He bought Donna in April on an Outlook address and had
// his Gmail linked so he could sign in. The Gmail row sat on 'unknown'. When he
// bought Wonka, the cluster repair moved that row to wonka_r1 and dropped Donna,
// because it asked whether THIS ROW had a Donna round and 'unknown' is excluded on
// purpose. But the entitlement belongs to the human, not the row, and 'unknown' is
// what an unrepaired row looks like. He lost Donna on the only address he can sign
// in with, on the day he paid us again.
reset();
DB.allowed_emails.push({ email: 'payer2@buyer.com', round: 'round1', addon_donna: false,
  welcome_email_sent_at: 'x', stripe_payment_id: 'pi_old' });
DB.allowed_emails.push({ email: 'signin2@gmail.com', round: 'unknown', addon_donna: false,
  primary_email: 'payer2@buyer.com', welcome_email_sent_at: null });
res = await post(session('payer2@buyer.com'));
let unknownAlias = DB.allowed_emails.find(r => r.email === 'signin2@gmail.com');
check('the alias enters Wonka', unknownAlias?.round === WONKA_NOW, JSON.stringify(unknownAlias));
check('and keeps the Donna the paying row has', unknownAlias?.addon_donna === true, JSON.stringify(unknownAlias));

console.log('\n9b3. Donna is NOT invented for a cluster that never bought it');
reset();
DB.allowed_emails.push({ email: 'nodonna@buyer.com', round: 'unknown', addon_donna: false,
  welcome_email_sent_at: 'x', stripe_payment_id: 'pi_old' });
DB.allowed_emails.push({ email: 'nodonna2@gmail.com', round: 'unknown', addon_donna: false,
  primary_email: 'nodonna@buyer.com', welcome_email_sent_at: null });
res = await post(session('nodonna@buyer.com'));
for (const e of ['nodonna@buyer.com', 'nodonna2@gmail.com']) {
  const r = DB.allowed_emails.find(x => x.email === e);
  check(`${e} enters Wonka`, r?.round === WONKA_NOW, JSON.stringify(r));
  check(`${e} gets no free Donna`, r?.addon_donna !== true, JSON.stringify(r));
}

console.log('\n9c. A brand new buyer who happens to be somebody\'s alias target');
reset();
DB.allowed_emails.push({ email: 'ghost@gmail.com', round: 'round2', addon_donna: false, primary_email: 'fresh@buyer.com', welcome_email_sent_at: null });
res = await post(session('fresh@buyer.com'));
check('the new buyer is in', DB.allowed_emails.find(r => r.email === 'fresh@buyer.com')?.round === WONKA_NOW);
check('and so is the row pointing at them', DB.allowed_emails.find(r => r.email === 'ghost@gmail.com')?.round === WONKA_NOW);

console.log('\n9d. A lone buyer with no links is untouched by any of this');
reset();
res = await post(session('lonely@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'lonely@buyer.com');
check('round = the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('no stray Donna access', row?.addon_donna !== true, JSON.stringify(row));
check('exactly one row written', DB.allowed_emails.length === 1, JSON.stringify(DB.allowed_emails));


// ---------------------------------------------------------------
// THE MONEY PATHS. Everything below was found by the 12.8 audit sweep.
const evergreenSession = (email: string, amount = 9700) => ({
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_ever_1', payment_intent: 'pi_ever_1', amount_total: amount, currency: 'usd',
    payment_status: 'paid', customer_email: email,
    customer_details: { name: 'Repeat Buyer', email, phone: null, address: { country: 'US' } },
    customer: 'cus_ever', payment_link: 'plink_1TevFWRqcDuiISNTHnwIfuLq' } },
});

console.log('\n10a. A repeat customer buying a DONNA product gets a welcome and the right round');
reset();
DB.allowed_emails.push({ email: 'alum@buyer.com', round: 'round1', addon_donna: false,
  welcome_email_sent_at: '2026-04-02T00:00:00Z', stripe_payment_id: 'pi_old' });
res = await post(evergreenSession('alum@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'alum@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('moved onto the cohort they just bought', String(row?.round || '').startsWith('wk_'), JSON.stringify(row));
check('welcome actually sent', sendState.calls.length === 1, JSON.stringify(sendState.calls));

console.log('\n10b. A WONKA ticket holder buying Donna keeps the bootcamp');
reset();
DB.allowed_emails.push({ email: 'wonkabuyer@x.com', round: 'wonka_r1', addon_donna: false,
  welcome_email_sent_at: '2026-08-11T00:00:00Z', stripe_payment_id: 'pi_wonka' });
res = await post(evergreenSession('wonkabuyer@x.com'));
row = DB.allowed_emails.find(r => r.email === 'wonkabuyer@x.com');
check('still holds wonka_r1', row?.round === 'wonka_r1', JSON.stringify(row));
check('gains Donna via addon_donna', row?.addon_donna === true, JSON.stringify(row));
check('welcome sent for the new purchase', sendState.calls.length === 1, JSON.stringify(sendState.calls));

console.log('\n10c. An unpaid checkout session grants nothing');
reset();
let unpaid: any = session('pending@buyer.com');
unpaid.data.object.payment_status = 'unpaid';
res = await post(unpaid);
check('http 200 but skipped', res.status === 200, `got ${res.status}`);
check('no access row written', !DB.allowed_emails.find(r => r.email === 'pending@buyer.com'), JSON.stringify(DB.allowed_emails));
check('no welcome sent', sendState.calls.length === 0);

console.log('\n10d. A thin payment_intent event must not blank the good row');
reset();
await post(session('thin@buyer.com'));
const before = DB.stripe_customers.find(r => r.id === 'pi_test_1');
res = await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_test_1', amount: 69700, currency: 'usd', customer: 'cus_test' } } });
const after = DB.stripe_customers.find(r => r.id === 'pi_test_1');
check('email survives', after?.email === 'thin@buyer.com', JSON.stringify(after));
check('round survives', after?.round === WONKA_NOW, JSON.stringify(after));

console.log('\n10e. Refunding Wonka revokes Wonka even when an old Donna payment exists');
reset();
DB.allowed_emails.push({ email: 'two@buyer.com', round: 'wonka_r1', addon_donna: true, welcome_email_sent_at: 'x', stripe_payment_id: 'pi_w' });
DB.stripe_customers.push({ id: 'pi_donna_old', email: 'two@buyer.com', amount_paid: 9700, refunded: false, coupon_used: 'FULL_PRICE', round: 'wk_2026_06_01' });
DB.stripe_customers.push({ id: 'pi_w', email: 'two@buyer.com', amount_paid: 69700, refunded: false, coupon_used: 'FULL_PRICE', round: 'wonka_r1' });
res = await post({ type: 'charge.refunded', data: { object: { id: 'ch_w', payment_intent: 'pi_w', amount: 69700, amount_refunded: 69700, refunded: true, currency: 'usd', created: 1786000000, billing_details: { email: 'two@buyer.com' }, refunds: { data: [{ created: 1786000000, reason: 'requested_by_customer' }] } } } });
row = DB.allowed_emails.find(r => r.email === 'two@buyer.com');
check('access revoked despite the live Donna payment', !!row?.access_revoked_at, JSON.stringify(row));

console.log('\n10f. Partial refunds accumulate instead of double counting');
reset();
DB.stripe_customers.push({ id: 'pi_p', email: 'part@buyer.com', amount_paid: 69700, refunded: false, refund_amount: 0, coupon_used: 'FULL_PRICE', round: 'wonka_r1' });
DB.allowed_emails.push({ email: 'part@buyer.com', round: 'wonka_r1', addon_donna: false, welcome_email_sent_at: 'x' });
const partial = (amt: number) => ({ type: 'refund.created', data: { object: { id: 'rf', payment_intent: 'pi_p', amount: amt, status: 'succeeded', created: 1786000000, reason: null } } });
await post(partial(23234)); await post(partial(23233));
let pay = DB.stripe_customers.find(r => r.id === 'pi_p');
check('two partials accumulate', pay?.refund_amount === 46467, JSON.stringify(pay));
check('not marked fully refunded yet', pay?.refunded === false, JSON.stringify(pay));
check('access still intact', !DB.allowed_emails.find(r => r.email === 'part@buyer.com')?.access_revoked_at);
await post(partial(23233));
pay = DB.stripe_customers.find(r => r.id === 'pi_p');
check('the third partial completes the refund', pay?.refunded === true, JSON.stringify(pay));
check('and now access goes', !!DB.allowed_emails.find(r => r.email === 'part@buyer.com')?.access_revoked_at);

console.log('\n10g. A chargeback pulls access when the funds are actually withdrawn');
reset();
DB.stripe_customers.push({ id: 'pi_cb', email: 'cb@buyer.com', amount_paid: 69700, refunded: false, coupon_used: 'FULL_PRICE', round: 'wonka_r1' });
DB.allowed_emails.push({ email: 'cb@buyer.com', round: 'wonka_r1', addon_donna: false, welcome_email_sent_at: 'x' });
await post({ type: 'charge.dispute.created', data: { object: { charge: 'pi_cb', payment_intent: 'pi_cb', status: 'needs_response', amount: 69700 } } });
check('an opened dispute alone does not revoke', !DB.allowed_emails.find(r => r.email === 'cb@buyer.com')?.access_revoked_at);
await post({ type: 'charge.dispute.funds_withdrawn', data: { object: { charge: 'pi_cb', payment_intent: 'pi_cb', status: 'lost', amount: 69700 } } });
check('losing the dispute revokes', !!DB.allowed_emails.find(r => r.email === 'cb@buyer.com')?.access_revoked_at);
await post({ type: 'charge.dispute.funds_reinstated', data: { object: { charge: 'pi_cb', payment_intent: 'pi_cb', status: 'won', amount: 69700 } } });
check('winning it back restores access', !DB.allowed_emails.find(r => r.email === 'cb@buyer.com')?.access_revoked_at);

console.log('\n10h. A refund never lands on the wrong payment');
reset();
DB.stripe_customers.push({ id: 'pi_first', email: 'multi@buyer.com', amount_paid: 9700, refunded: false, coupon_used: 'FULL_PRICE', round: 'round1', stripe_customer_id: 'cus_same' });
DB.stripe_customers.push({ id: 'pi_second', email: 'multi@buyer.com', amount_paid: 69700, refunded: false, coupon_used: 'FULL_PRICE', round: 'wonka_r1', stripe_customer_id: 'cus_same' });
DB.allowed_emails.push({ email: 'multi@buyer.com', round: 'wonka_r1', addon_donna: true, welcome_email_sent_at: 'x' });
await post({ type: 'charge.refunded', data: { object: { id: 'ch_2', payment_intent: 'pi_second', amount: 69700, amount_refunded: 69700, refunded: true, currency: 'usd', created: 1786000000, customer: 'cus_same', billing_details: { email: 'multi@buyer.com' }, refunds: { data: [{ created: 1786000000, reason: null }] } } } });
check('the refunded payment is the one flagged', DB.stripe_customers.find(r => r.id === 'pi_second')?.refunded === true);
check('the older payment is untouched', DB.stripe_customers.find(r => r.id === 'pi_first')?.refunded === false);

console.log('\n10i. A manual revocation is not undone by a later webhook');
reset();
DB.allowed_emails.push({ email: 'banned@buyer.com', round: 'round1', addon_donna: false, welcome_email_sent_at: 'x',
  access_revoked_at: '2026-05-01T00:00:00Z', access_revoked_reason: 'Chargeback abuse, revoked by Jay' });
DB.stripe_customers.push({ id: 'pi_b', email: 'banned@buyer.com', amount_paid: 9700, refunded: false, coupon_used: 'FULL_PRICE', round: 'round1' });
await post({ type: 'refund.created', data: { object: { id: 'rf2', payment_intent: 'pi_b', amount: 1, status: 'succeeded', created: 1786000000 } } });
row = DB.allowed_emails.find(r => r.email === 'banned@buyer.com');
check('hand-written revocation survives', !!row?.access_revoked_at, JSON.stringify(row));
check('and keeps its reason', String(row?.access_revoked_reason || '').includes('Jay'), JSON.stringify(row));


console.log('\n10j. A delayed payment grants access only when it clears');
reset();
let pend: any = session('slow@buyer.com');
pend.data.object.payment_status = 'unpaid';
await post(pend);
check('nothing granted while unpaid', !DB.allowed_emails.find(r => r.email === 'slow@buyer.com'));
let cleared: any = session('slow@buyer.com');
cleared.type = 'checkout.session.async_payment_succeeded';
cleared.data.object.payment_status = 'paid';
res = await post(cleared);
row = DB.allowed_emails.find(r => r.email === 'slow@buyer.com');
check('granted once it clears', row?.round === WONKA_NOW, JSON.stringify(row));
check('and the welcome goes out', sendState.calls.length === 1, JSON.stringify(sendState.calls));

console.log('\n10k. A failed delayed payment grants nothing and says so');
reset();
res = await post({ type: 'checkout.session.async_payment_failed', data: { object: { id: 'cs_failed' } } });
check('http 200', res.status === 200, `got ${res.status}`);
check('no row', DB.allowed_emails.length === 0, JSON.stringify(DB.allowed_emails));


// ---------------------------------------------------------------
// THE $250 CROSS-SELL. Its email must reach exactly the people who paid for it.
const ADDON = 'prod_UxhPy8Tfpeiwv6';
console.log('\n11a. A buyer who took the add-on gets BOTH emails');
reset();
sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT', ADDON];
const withAddon: any = session('addon@buyer.com', 74700);
res = await post(withAddon);
row = DB.allowed_emails.find(r => r.email === 'addon@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('addon_donna granted', row?.addon_donna === true, JSON.stringify(row));
check('the Wonka welcome went', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));
check('the add-on welcome went too', sendState.calls.some(c => c.url.includes('donna-addon')), JSON.stringify(sendState.calls.map(c => c.url)));
check('and it carries the session id, so the callee can verify it', sendState.calls.find(c => c.url.includes('donna-addon'))?.body?.sessionId === 'cs_test_1', JSON.stringify(sendState.calls));

console.log('\n11b. A plain Golden Ticket buyer gets NOTHING about the Challenge');
reset();
sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT'];
await post(session('plain2@buyer.com'));
check('no add-on email', !sendState.calls.some(c => c.url.includes('donna-addon')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n11c. A returning Donna member who buys Wonka gets addon_donna but NOT the email');
reset();
sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT'];
DB.allowed_emails.push({ email: 'returning@buyer.com', round: 'round1', addon_donna: false, welcome_email_sent_at: 'x', stripe_payment_id: 'pi_old' });
await post(session('returning@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'returning@buyer.com');
check('addon_donna set to preserve their Donna access', row?.addon_donna === true, JSON.stringify(row));
check('but no add-on email, they never paid the $250', !sendState.calls.some(c => c.url.includes('donna-addon')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n11d. A failed add-on send makes Stripe retry');
reset();
sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT', ADDON];
sendState.addonOk = false;
res = await post(session('addonfail@buyer.com', 74700));
check('http 500', res.status === 500, `got ${res.status}`);
sendState.addonOk = true;
res = await post(session('addonfail@buyer.com', 74700));
check('the retry delivers it', sendState.calls.filter(c => c.url.includes('donna-addon')).length === 2, JSON.stringify(sendState.calls.map(c => c.url)));
check('and does not send a second Wonka welcome', sendState.calls.filter(c => c.url.includes('send-welcome-wonka')).length === 1, JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n12. A Checkout Session created through the API carries NO payment_link');
// The Golden Ticket link runs Stripe Adaptive Pricing, and a USD amount-off coupon
// cannot be expressed in the buyer's local currency, so WONKA200 fails to apply for
// anyone outside the US who is offered their own currency. The workaround is a
// one-off session built through the API with adaptive pricing off. Those sessions
// have no payment_link at all, so the round has to resolve from the PRODUCT.
reset();
sendState.stripeLineItems = [GOLDEN];
const noLink = session('nolink@buyer.com', 49700);
delete (noLink.data.object as any).payment_link;
res = await post(noLink);
row = DB.allowed_emails.find(r => r.email === 'nolink@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('lands on the current cohort from the product alone', row?.round === WONKA_NOW, JSON.stringify(row));
check('gets the Wonka welcome, not a Donna one', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));
check('and no Donna welcome', !sendState.calls.some(c => c.url.includes('send-welcome-donna') && !c.url.includes('addon')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n13. Every Wonka link resolves with BOTH lookups blind');
// The hard case: no product from Stripe AND no rounds row. Before 1.9 the only
// thing standing here was WONKA_PLINKS, which could refuse but not resolve, so the
// buyer waited on a retry. Every Wonka plink is now in FALLBACK_PLINK_TO_ROUND, in
// code, because which round a fixed link sells is a fixed fact and does not belong
// in a table with two columns and three links competing for them.
const ALL_WONKA_LINKS: Array<[string, string]> = [
  [PLINK_GOLDEN,   WONKA_NOW],
  [PLINK_FLAT_R1,  WONKA_NOW],
  ['plink_1TxmiPRqcDuiISNTKsKrn7Lz', WONKA_NOW],   // Private Tour
  [PLINK_R2,       WONKA_NOW],
  [PLINK_R2_FLAT,  WONKA_NOW],
  [PLINK_R2_FLAT_497, WONKA_NOW],
  ['plink_1U6RqpRqcDuiISNTB4MR4CO6', WONKA_NOW],   // 3-payment plan
];
for (const [plink, want] of ALL_WONKA_LINKS) {
  reset();
  sendState.stripeLineItems = [];                    // Stripe line-items blind
  // The rounds ROWS stay: that is the realistic failure (a missing Stripe key or a
  // 5xx), and the row is also where the welcome slug lives, so removing it would be
  // testing a second, different fault at the same time.
  const addr = `dark${plink.slice(-6).toLowerCase()}@buyer.com`;
  const ev = session(addr, 49700);
  (ev.data.object as any).payment_link = plink;
  res = await post(ev);
  row = DB.allowed_emails.find(r => r.email === addr);
  check(`${plink.slice(-8)} -> ${want}`, row?.round === want, `status=${res.status} ${JSON.stringify(row)}`);
  check(`${plink.slice(-8)} never a Donna cohort`, !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));
  check(`${plink.slice(-8)} Wonka welcome`, sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));
}

console.log('\n14. ROUND 2. A second cohort must not land in the first one');
// Round 1 finishes on 17 September; round 2 starts on the 22nd. A round 2 buyer
// filed as wonka_r1 would walk into a cohort that ended before their first day,
// with every door already open and no round of their own. That is why round 2 has
// its own product: the product map is the primary route and it is keyed on it.
reset();
sendState.stripeLineItems = [GOLDEN_R2];
const r2 = session('r2buyer@buyer.com', 69700);
(r2.data.object as any).payment_link = PLINK_R2;
res = await post(r2);
row = DB.allowed_emails.find(r => r.email === 'r2buyer@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('lands on the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('gets the Wonka welcome', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n14b. The flat $697 round 2 link resolves the same way');
reset();
sendState.stripeLineItems = [GOLDEN_R2];
const r2f = session('r2flat@buyer.com', 69700);
(r2f.data.object as any).payment_link = PLINK_R2_FLAT;
res = await post(r2f);
row = DB.allowed_emails.find(r => r.email === 'r2flat@buyer.com');
check('lands on the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));

console.log('\n14b2. The flat $497 round 2 link (Vault fallback) resolves the same way');
// The link a Vault member gets when VAULT500 cannot convert to their currency. They
// pay $497 for the same round 2 product, so they must land exactly where a $997 buyer
// with the coupon lands. The amount differs by $500 and nothing keys on the amount.
reset();
sendState.stripeLineItems = [GOLDEN_R2];
const r2f497 = session('r2vault@buyer.com', 49700);
(r2f497.data.object as any).payment_link = PLINK_R2_FLAT_497;
res = await post(r2f497);
row = DB.allowed_emails.find(r => r.email === 'r2vault@buyer.com');
check('lands on the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('not wonka_r1 on the $497 amount', row?.round !== 'wonka_r1', JSON.stringify(row));
check('gets the Wonka welcome', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n14c. Blind product lookup: round 2 still resolves, from the rounds table');
// Same blind condition as test 13: the Stripe line-items call returns [] so there is
// no product to key on. Round 2 survives it where the flat $497 round 1 link cannot,
// and the difference is data, not code: the wonka_r2 row lists BOTH of its plinks,
// while round 1's row has no free column for its flat link (discounted holds the
// Private Tour). So this must NOT refuse. It must land them on wonka_r2 anyway.
reset();
sendState.stripeLineItems = [];
const r2blind = session('r2blind@buyer.com', 69700);
(r2blind.data.object as any).payment_link = PLINK_R2;
res = await post(r2blind);
row = DB.allowed_emails.find(r => r.email === 'r2blind@buyer.com');
check('http 200, no retry needed', res.status === 200, `got ${res.status}`);
check('lands on the current cohort from the plink alone', row?.round === WONKA_NOW, JSON.stringify(row));
check('never a Donna cohort', String(row?.round || '').startsWith('wonka'), JSON.stringify(row));
check('and the Wonka welcome, not a Donna one', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n14c2. Rounds row gone as well: the round still resolves, the welcome degrades');
// Deleting the row is a different fault from a blind Stripe call: the row is also
// where welcome_email_fn_slug lives. The plink map still names the round correctly,
// which is the part that matters, and the customer is never swept into a Donna
// cohort. The welcome falls back to the generic sender, which is a visible, fixable
// degradation rather than a wrong cohort nobody notices.
reset();
sendState.stripeLineItems = [];
DB.rounds = DB.rounds.filter((r: any) => r.id !== 'wonka_r2');
const r2dark = session('r2dark@buyer.com', 69700);
(r2dark.data.object as any).payment_link = PLINK_R2;
res = await post(r2dark);
row = DB.allowed_emails.find(r => r.email === 'r2dark@buyer.com');
check('the round still resolves to the current cohort', row?.round === WONKA_NOW || res.status === 500, `status=${res.status} ${JSON.stringify(row)}`);
check('never a Donna cohort', !String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

console.log('\n14d. A round 1 buyer is untouched by any of this');
reset();
sendState.stripeLineItems = [GOLDEN];
res = await post(session('stillr1@buyer.com'));
row = DB.allowed_emails.find(r => r.email === 'stillr1@buyer.com');
check('still the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));

console.log('\n15. The $497 flat link always joins the CURRENT round, whenever it is bought');
// Jay hands this link out one to one now that round 1 is off the page, and asked
// that a buyer land in the running round no matter which day they pay. Nothing in
// the resolver is date-driven for it: it resolves from the rounds row (and from the
// product as a backstop), so a purchase tomorrow or next week lands identically.
reset();
sendState.stripeLineItems = [GOLDEN];
const flatToday = session('flat.today@buyer.com', 49700);
(flatToday.data.object as any).payment_link = PLINK_FLAT_R1;
res = await post(flatToday);
row = DB.allowed_emails.find(r => r.email === 'flat.today@buyer.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('lands on the current cohort', row?.round === WONKA_NOW, JSON.stringify(row));
check('Wonka welcome, not Donna', sendState.calls.some(c => c.url.includes('send-welcome-wonka')), JSON.stringify(sendState.calls.map(c => c.url)));

console.log('\n15b. And with the product lookup blind, it now resolves instead of refusing');
// This is what moving it into the rounds row bought: before, a blind product call
// forced a 500 and made the buyer wait for a Stripe retry (old test 13).
reset();
sendState.stripeLineItems = [];
const flatBlind = session('flat.blind@buyer.com', 49700);
(flatBlind.data.object as any).payment_link = PLINK_FLAT_R1;
res = await post(flatBlind);
row = DB.allowed_emails.find(r => r.email === 'flat.blind@buyer.com');
check('http 200, no retry needed', res.status === 200, `got ${res.status}`);
check('lands on the current cohort from the rounds row alone', row?.round === WONKA_NOW, JSON.stringify(row));

// ---------------------------------------------------------------
// EVERGREEN (12.10.2026). Every Wonka purchase joins the coming Monday's cohort, decided
// by WHEN THE BUYER PAID (event.created), not when this handler happens to run.
const paidAt = (email: string, created: number, plink = PLINK_FLAT_R1) => {
  const s: any = session(email, 49700);
  s.created = created; s.data.object.payment_link = plink;
  return s;
};

console.log('\n16a. Paid Sunday 23:59 New York: that Monday, even when processed later');
reset();
res = await post(paidAt('sunday.night@buyer.com', 1792382370));
row = DB.allowed_emails.find(r => r.email === 'sunday.night@buyer.com');
check('joins wonka_wk_2026_10_19', row?.round === 'wonka_wk_2026_10_19', JSON.stringify(row));
check('the welcome names that cohort', sendState.calls.some(c => c.url.includes('send-welcome-wonka') && c.body.round === 'wonka_wk_2026_10_19'), JSON.stringify(sendState.calls));
const made: any = DB.rounds.find((r: any) => r.id === 'wonka_wk_2026_10_19');
check('the cohort row is written with its slug and dates', made?.welcome_email_fn_slug === 'send-welcome-wonka'
  && made?.start_date === '2026-10-19' && made?.end_date === '2026-11-04' && !made?.stripe_plink_full_price, JSON.stringify(made));

console.log('\n16b. Paid Monday 00:00 New York: the Monday after');
reset();
res = await post(paidAt('monday.morning@buyer.com', 1792382430));
row = DB.allowed_emails.find(r => r.email === 'monday.morning@buyer.com');
check('joins wonka_wk_2026_10_26', row?.round === 'wonka_wk_2026_10_26', JSON.stringify(row));

console.log('\n16c. The cohort row cannot be written: 500, so Stripe retries, and no Donna welcome');
reset();
(DB as any).failUpsertOn = 'rounds';
res = await post(paidAt('rowfail@buyer.com', 1792382370));
(DB as any).failUpsertOn = null;
check('http 500', res.status === 500, `got ${res.status}`);
check('no welcome of any kind went out', sendState.calls.length === 0, JSON.stringify(sendState.calls));

console.log('\n16d. A weekly row typed in by hand without the slug still gets the WONKA welcome');
reset();
DB.rounds.push({ id: 'wonka_wk_2026_10_19', start_date: '2026-10-19' });
res = await post(paidAt('handrow@buyer.com', 1792382370));
check('Wonka welcome, never the Donna legacy one', sendState.calls.length === 1 && sendState.calls[0].url.includes('send-welcome-wonka'), JSON.stringify(sendState.calls));

console.log('\n16e. Memorial Day takes the Monday: start_date is the Tuesday, the id keeps the Monday');
reset();
res = await post(paidAt('holiday@buyer.com', 1811433600));
const hol: any = DB.rounds.find((r: any) => r.id === 'wonka_wk_2027_05_31');
check('row exists with start_date 2027-06-01', hol?.start_date === '2027-06-01', JSON.stringify(hol));

console.log('\n16f. The Donna evergreen link with a paid time is still Donna');
reset();
sendState.stripeLineItems = ['prod_UdyoNBZgnpQwan'];
res = await post(paidAt('donna.weekly@buyer.com', 1792382370, 'plink_1TevFWRqcDuiISNTHnwIfuLq'));
row = DB.allowed_emails.find(r => r.email === 'donna.weekly@buyer.com');
check('lands in a Donna wk_ cohort', String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

// ---------------------------------------------------------------
// 17. The Christmas video (15.11.2026) is not a course. Before this guard an unrecognised
// product fell through to ensureEvergreenRound, so a $99 video buyer would have been given
// a Donna cohort, Donna access and the Donna welcome.
const XMAS_VIDEO = 'prod_VdK0ykqQR23ctI', XMAS_SKILL = 'prod_VdK0WmRf7Cgnvy';
const XMAS_PLINK = 'plink_1Uc3M6RqcDuiISNTLgj5rk6I', XMAS_PLINK_SKILL = 'plink_1Uc3M8RqcDuiISNTvS1hMBWB';
const xmas = (email: string, plink: string, amount = 9900) => {
  const s: any = session(email, amount); s.data.object.payment_link = plink; s.data.object.id = 'cs_xmas_1'; s.data.object.payment_intent = 'pi_xmas_1'; return s;
};
const untouched = (email: string) => !DB.allowed_emails.some((r: any) => r.email === email) && DB.stripe_customers.length === 0 && sendState.calls.length === 0;

console.log('\n17a. Christmas video bought through its payment link: no access, no welcome, no row');
reset();
sendState.stripeLineItems = [XMAS_VIDEO];
res = await post(xmas('xmas@seller.com', XMAS_PLINK));
check('http 200', res.status === 200, `got ${res.status}`);
check('nothing granted, nothing sent, nothing stored', untouched('xmas@seller.com'), JSON.stringify({ a: DB.allowed_emails, c: DB.stripe_customers, s: sendState.calls }));

console.log('\n17b. The Skill, through a payment link the code has never seen: the product alone is enough');
reset();
sendState.stripeLineItems = [XMAS_SKILL];
res = await post(xmas('skill@seller.com', 'plink_made_later_by_hand', 29900));
check('http 200', res.status === 200, `got ${res.status}`);
check('nothing granted, nothing sent, nothing stored', untouched('skill@seller.com'), JSON.stringify({ a: DB.allowed_emails, c: DB.stripe_customers, s: sendState.calls }));

console.log('\n17c. Line-items lookup fails: the payment link alone is enough');
reset();
sendState.stripeLineItems = [];
res = await post(xmas('blind@seller.com', XMAS_PLINK_SKILL, 29900));
check('http 200', res.status === 200, `got ${res.status}`);
check('nothing granted, nothing sent, nothing stored', untouched('blind@seller.com'), JSON.stringify({ a: DB.allowed_emails, c: DB.stripe_customers, s: sendState.calls }));

console.log('\n17d. The payment_intent.succeeded of the same purchase is skipped by its metadata');
reset();
res = await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_xmas_1', amount: 9900, currency: 'usd', customer: 'cus_x', receipt_email: 'xmas@seller.com', metadata: { project: 'christmas_video' } } } });
check('http 200', res.status === 200, `got ${res.status}`);
check('no stripe_customers row', DB.stripe_customers.length === 0, JSON.stringify(DB.stripe_customers));

console.log('\n17f. Refund of a Christmas video must not revoke a course the same person holds another way');
reset();
DB.allowed_emails.push({ email: 'cardcom@student.com', round: 'bina_r1', access_revoked_at: null, access_revoked_reason: null });
res = await post({ type: 'charge.refunded', data: { object: { id: 'ch_xmas_1', payment_intent: 'pi_xmas_1', amount: 9900, amount_refunded: 9900, refunded: true, currency: 'usd', created: 1794700000,
  billing_details: { email: 'cardcom@student.com', name: 'Student' }, refunds: { data: [{ created: 1794700000, reason: 'requested_by_customer' }] }, metadata: { project: 'christmas_video' } } } });
row = DB.allowed_emails.find(r => r.email === 'cardcom@student.com');
check('http 200', res.status === 200, `got ${res.status}`);
check('course access NOT revoked', !row?.access_revoked_at, JSON.stringify(row));
check('no stripe_customers row', DB.stripe_customers.length === 0, JSON.stringify(DB.stripe_customers));

console.log('\n17g. A video order: the buyer gets the cards link, Jay gets the order with the same link');
reset();
sendState.stripeLineItems = [XMAS_VIDEO];
res = await post(xmas('order@seller.com', XMAS_PLINK, 19800));
check('http 200', res.status === 200, `got ${res.status}`);
check('two mails: the buyer first, then Jay', sendState.mails.length === 2 && String(sendState.mails[0]?.to).includes('order@seller.com') && String(sendState.mails[1]?.to).includes('info@jaygptpro.com'), JSON.stringify(sendState.mails.map((m: any) => m.to)));
{
  const buyer = JSON.stringify(sendState.mails[0] || {}), jay = JSON.stringify(sendState.mails[1] || {});
  check('buyer mail carries the cards link for this session', buyer.includes('christmas-video/thanks/?p=video&amp;s=cs_xmas_1'), buyer.slice(0, 600));
  check('buyer mail never uses session_id= (that would count a second purchase)', !buyer.includes('session_id='), buyer.slice(0, 600));
  check('Jay mail carries the cards link and that the buyer has it', jay.includes('s=cs_xmas_1') && jay.includes('Cards link mailed to buyer') && jay.includes('Yes'), jay.slice(0, 900));
  check('Jay mail carries the buyer and the amount', jay.includes('order@seller.com') && jay.includes('198.00'), jay.slice(0, 400));
}
check('still no course access', !DB.allowed_emails.some((r: any) => r.email === 'order@seller.com'));

console.log('\n17g3. A video order in the bonus window: buyer and Jay both see the free bonus video');
reset();
sendState.stripeLineItems = [XMAS_VIDEO];
(sendState as any).filmsReply = { qty: 3, paid: 2, bonus: true };
res = await post(xmas('bonus@seller.com', XMAS_PLINK, 19800));
{
  const buyer = JSON.stringify(sendState.mails[0] || {}), jay = JSON.stringify(sendState.mails[1] || {});
  check('http 200', res.status === 200, `got ${res.status}`);
  check('buyer mail: 3 videos, one free bonus, the cards link', buyer.includes('FREE bonus video') && buyer.includes('Fill in your 3 videos') && buyer.includes('thanks/?p=pack&amp;s=cs_xmas_1'), buyer.slice(0, 900));
  check('buyer subject says the bonus', String(sendState.mails[0]?.subject).includes('1 free bonus'), String(sendState.mails[0]?.subject));
  check('Jay mail: YES, 3 to make, 2 paid + 1 bonus', jay.includes('Free bonus video') && jay.includes('3 videos to make in all (2 paid + 1 bonus)'), jay.slice(0, 1200));
  check('Jay subject says the bonus', String(sendState.mails[1]?.subject).includes('1 FREE bonus'), String(sendState.mails[1]?.subject));
}
(sendState as any).filmsReply = null;
reset();
sendState.stripeLineItems = [XMAS_VIDEO];
(sendState as any).filmsReply = { qty: 2, paid: 2, bonus: false };
res = await post(xmas('late@seller.com', XMAS_PLINK, 19800));
{
  const buyer = JSON.stringify(sendState.mails[0] || {}), jay = JSON.stringify(sendState.mails[1] || {});
  check('after the window: no bonus line for the buyer, "No" for Jay', !buyer.includes('FREE bonus') && jay.includes('Free bonus video') && jay.includes('>No<'), jay.slice(0, 1200));
}
(sendState as any).filmsReply = null;

console.log('\n17g2. The Skill (the Perfect Gift Kit, 18.11): the buyer gets the kit page at once, Jay gets the sale, and nobody is asked for video cards');
reset();
sendState.stripeLineItems = [XMAS_SKILL];
res = await post(xmas('skill@seller.com', 'plink_made_later_by_hand', 29900));
check('http 200', res.status === 200, `got ${res.status}`);
check('two mails: buyer first, then Jay', sendState.mails.length === 2 && String(sendState.mails[0]?.to).includes('skill@seller.com') && String(sendState.mails[1]?.to).includes('info@jaygptpro.com'), JSON.stringify(sendState.mails.map((m: any) => m.to)));
{
  const buyer = JSON.stringify(sendState.mails[0] || {}), jay = JSON.stringify(sendState.mails[1] || {});
  check('buyer mail opens the kit page for this session', buyer.includes('christmas-video/kit/?s=cs_xmas_1') && (Date.now() < Date.UTC(2026, 10, 22, 15, 20) ? buyer.includes('at 1 PM New York time') && buyer.includes('opens Sunday, November 22, 1 PM ET') : buyer.includes('Your Perfect Gift Kit is ready')), buyer.slice(0, 600));
  check('buyer mail never asks for video cards', !buyer.includes('thanks/?p=') && !buyer.toLowerCase().includes('fill in'), buyer.slice(0, 600));
  check('Jay mail carries the kit page and that the buyer has it', jay.includes('kit/?s=cs_xmas_1') && jay.includes('Kit link mailed to buyer') && jay.includes('Yes'), jay.slice(0, 900));
  check('Jay mail no longer promises a delivery time for the Skill', !jay.includes('48 hours') && !jay.includes('business days'), jay.slice(0, 900));
}
reset();
sendState.stripeLineItems = [];
res = await post(xmas('blind@seller.com', XMAS_PLINK_SKILL, 29900));
check('line items lookup failed, Skill link: the buyer still gets the kit, and Jay hears of it', sendState.mails.length === 2 && String(sendState.mails[0]?.to).includes('blind@seller.com') && String(sendState.mails[1]?.to).includes('info@jaygptpro.com'), JSON.stringify(sendState.mails.map((m: any) => m.to)));

console.log('\n17g3. A video order whose line items lookup failed: the video link alone still mails the buyer');
reset();
sendState.stripeLineItems = [];
res = await post(xmas('blindvideo@seller.com', XMAS_PLINK));
check('two mails, buyer and Jay', sendState.mails.length === 2 && String(sendState.mails[0]?.to).includes('blindvideo@seller.com'), JSON.stringify(sendState.mails.map((m: any) => m.to)));

console.log('\n17g4. An order we cannot identify (unknown link, lookup failed): Jay is told to check, the buyer is not mailed');
reset();
sendState.stripeLineItems = [];
{
  const s: any = xmas('mystery@seller.com', 'plink_unknown'); s.data.object.metadata = { project: 'christmas_video' };
  res = await post(s);
}
check('one mail, to Jay, saying to check', sendState.mails.length === 1 && JSON.stringify(sendState.mails[0]).includes('Could not tell what was bought'), JSON.stringify(sendState.mails).slice(0, 500));

console.log('\n17h. The mail cannot be sent: 500, so Stripe retries and the order is not lost');
reset();
sendState.stripeLineItems = [XMAS_VIDEO];
sendState.mailOk = false;
res = await post(xmas('lost@seller.com', XMAS_PLINK));
check('http 500', res.status === 500, `got ${res.status}`);
sendState.mailOk = true;

console.log('\n17i. The payment_intent event of the same purchase sends no second mail');
reset();
res = await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_xmas_1', amount: 9900, currency: 'usd', metadata: { project: 'christmas_video' } } } });
check('no mail', sendState.mails.length === 0, JSON.stringify(sendState.mails));

console.log('\n17e. Control: any OTHER unrecognised product still lands in the Donna weekly cohort');
reset();
sendState.stripeLineItems = ['prod_something_else'];
res = await post(xmas('other@buyer.com', 'plink_unknown'));
row = DB.allowed_emails.find(r => r.email === 'other@buyer.com');
check('lands in a Donna wk_ cohort, as before', String(row?.round || '').startsWith('wk_'), JSON.stringify(row));

// ---------------------------------------------------------------
// Black Friday 1+1 (bf11-checkout): one session for a whole cart, decided by its metadata.
const bf = (email: string, items: string, free: string, amount: number, courses: string) => {
  const s: any = session(email, amount);
  s.data.object.id = 'cs_bf_1'; s.data.object.payment_intent = 'pi_bf_1'; delete s.data.object.payment_link;
  s.data.object.metadata = { project: 'bf11', items, free, courses };
  return s;
};
const toJay = () => sendState.mails.filter((m: any) => String(m.to).includes('info@jaygptpro.com'));
const toBuyer = (e: string) => sendState.mails.filter((m: any) => String(m.to).includes(e));

console.log('\nBF1. Wonka + Donna (Donna free): delivered by hand, so no access, no welcome; Jay gets the to-dos, the buyer the 24-hour line');
reset();
sendState.stripeLineItems = ['prod_UxhJATVn8CEfCT', 'prod_UxhPy8Tfpeiwv6'];   // even real course products: the metadata decides
res = await post(bf('bf1@buyer.com', 'wonka,donna', 'donna', 49700, 'donna,wonka'));
check('http 200', res.status === 200, `got ${res.status}`);
check('no access row, no payment row', !DB.allowed_emails.length && !DB.stripe_customers.length, JSON.stringify([DB.allowed_emails, DB.stripe_customers]));
check('no welcome of any kind', sendState.calls.length === 0, JSON.stringify(sendState.calls.map(c => c.url)));
check('Jay first, naming the free item and the enrolment to do', String(sendState.mails[0]?.to).includes('info@jaygptpro.com') && JSON.stringify(sendState.mails[0]).includes('Donna Challenge (FREE, 1+1)') && JSON.stringify(sendState.mails[0]).includes('Enrol them in the Wonka Bootcamp'), JSON.stringify(sendState.mails[0]).slice(0, 300));
check('buyer: one mail, the 24-hour promise, no links', toBuyer('bf1@buyer.com').length === 1 && JSON.stringify(toBuyer('bf1@buyer.com')[0]).includes('Within 24 hours') && !JSON.stringify(toBuyer('bf1@buyer.com')[0]).includes('href'), JSON.stringify(toBuyer('bf1@buyer.com')));

console.log('\nBF2. Vault + call: no access row, no Calendly anywhere');
reset();
res = await post(bf('bf2@buyer.com', 'vault,call', 'call', 100000, 'none'));
check('http 200', res.status === 200, `got ${res.status}`);
check('no allowed_emails row (not dropped into a Donna cohort)', !DB.allowed_emails.some(r => r.email === 'bf2@buyer.com'), JSON.stringify(DB.allowed_emails));
check('no Calendly, the Vault to-do for Jay', !JSON.stringify(sendState.mails).includes('calendly') && JSON.stringify(toJay()).includes('add a year'), JSON.stringify(sendState.mails).slice(0, 400));

console.log('\nBF3. Skill + film + Wonka: the Christmas route does not take it; the buyer gets the kit link right away, Jay the film link');
reset();
sendState.stripeLineItems = ['prod_VdK0WmRf7Cgnvy', 'prod_VdK0ykqQR23ctI', 'prod_UxhJATVn8CEfCT'];
res = await post(bf('bf3@buyer.com', 'wonka,gift,xmas', 'gift', 59600, 'wonka'));
check('no Christmas mails, no access', !JSON.stringify(sendState.mails).includes('New Christmas order') && !DB.allowed_emails.length, JSON.stringify(sendState.mails.map((m: any) => m.subject)));
check('buyer: the kit link now, the 24-hour line for the rest, no film link', JSON.stringify(toBuyer('bf3@buyer.com')).includes('christmas-video/kit/?s=cs_bf_1') && JSON.stringify(toBuyer('bf3@buyer.com')).includes('for the rest') && !JSON.stringify(toBuyer('bf3@buyer.com')).includes('p=video'), JSON.stringify(toBuyer('bf3@buyer.com')).slice(0, 500));
check('Jay: the film link to send, and nothing to send for the kit', JSON.stringify(toJay()).includes('thanks/?p=video&amp;s=cs_bf_1') && JSON.stringify(toJay()).includes('Nothing to send: the kit opened'), JSON.stringify(toJay()).slice(0, 500));

console.log('\nBF3b. The Skill alone: the kit link, no 24-hour promise');
reset();
res = await post(bf('bf3b@buyer.com', 'gift', '', 19900, 'none'));
check('http 200', res.status === 200, `got ${res.status}`);
check('buyer: kit link, no 24 hours', JSON.stringify(toBuyer('bf3b@buyer.com')).includes('christmas-video/kit/?s=cs_bf_1') && !JSON.stringify(toBuyer('bf3b@buyer.com')).includes('24 hours'), JSON.stringify(toBuyer('bf3b@buyer.com')).slice(0, 500));
check('Jay: told it was delivered automatically', JSON.stringify(toJay()).includes('delivered automatically'), JSON.stringify(toJay()).slice(0, 300));

console.log('\nBF4. Stripe replays the event after Jay was mailed: still no access, ever');
reset();
await post(bf('bf4@buyer.com', 'donna', '', 29700, 'donna'));
await post(bf('bf4@buyer.com', 'donna', '', 29700, 'donna'));
check('no access row after two deliveries', !DB.allowed_emails.length && sendState.calls.length === 0, JSON.stringify(DB.allowed_emails));

console.log('\nBF5. The PaymentIntent event of a Black Friday payment does nothing');
reset();
res = await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_bf_1', amount: 49700, currency: 'usd', metadata: { project: 'bf11', items: 'wonka,donna', courses: 'donna,wonka' } } } });
check('no row, no mail', DB.stripe_customers.length === 0 && DB.allowed_emails.length === 0 && sendState.mails.length === 0, JSON.stringify(DB.stripe_customers));

console.log('\nBF6. A Black Friday refund (even with Donna in it) never revokes a course held another way');
reset();
DB.allowed_emails.push({ email: 'bf6@student.com', round: 'round1', welcome_email_sent_at: '2026-04-02T00:00:00Z' });
res = await post({ type: 'charge.refunded', data: { object: { id: 'ch_bf', payment_intent: 'pi_bf_6', amount: 99700, amount_refunded: 99700, refunded: true, currency: 'usd', created: 1794700000,
  billing_details: { email: 'bf6@student.com', name: 'Student' }, refunds: { data: [{ created: 1794700000, reason: 'requested_by_customer' }] }, metadata: { project: 'bf11', items: 'donna,vault', courses: 'donna' } } } });
row = DB.allowed_emails.find(r => r.email === 'bf6@student.com');
check('access kept', !row?.access_revoked_at, JSON.stringify(row));

console.log('\nBF7. All mail fails: 500, and the retry sends the mails');
reset();
sendState.mailOk = false;
res = await post(bf('bf7@buyer.com', 'wonka', '', 49700, 'wonka'));
check('http 500', res.status === 500, `got ${res.status}`);
const welcomesBefore = sendState.calls.length;
sendState.mailOk = true; sendState.mails = [];
res = await post(bf('bf7@buyer.com', 'wonka', '', 49700, 'wonka'));
check('retry 200', res.status === 200, `got ${res.status}`);
check('no welcome at all', sendState.calls.length === 0 && welcomesBefore === 0, `before ${welcomesBefore}, after ${sendState.calls.length}`);
check('order mails go out on the retry', toJay().length === 1, JSON.stringify(sendState.mails.map((m: any) => m.to)));

console.log('\nBF8. Only the buyer mail fails: 200 (no retry, no second mail to Jay), and Jay is told to send the steps');
reset();
(sendState as any).mailFailTo = 'bf8@buyer.com';
res = await post(bf('bf8@buyer.com', 'vault,call', 'call', 100000, 'none'));
check('http 200', res.status === 200, `got ${res.status}`);
check('order mail + a note to Jay', toJay().length === 2 && JSON.stringify(toJay()[1]).includes('did not get their Black Friday confirmation'), JSON.stringify(sendState.mails.map((m: any) => m.subject)));

console.log('\nBF8b. The buyer mail fails on an order with the Skill: Jay gets the kit link to send');
reset();
(sendState as any).mailFailTo = 'bf8b@buyer.com';
res = await post(bf('bf8b@buyer.com', 'gift', '', 19900, 'none'));
check('Jay is handed the kit link', JSON.stringify(toJay()).includes('send it to them') && JSON.stringify(toJay()).includes('christmas-video/kit/?s=cs_bf_1'), JSON.stringify(toJay()).slice(0, 600));

console.log('\nBF9. Jay mail fails: the buyer is not mailed on that try');
reset();
(sendState as any).mailFailTo = 'info@jaygptpro.com';
res = await post(bf('bf9@buyer.com', 'vault,call', 'call', 100000, 'none'));
check('http 500', res.status === 500, `got ${res.status}`);
check('no buyer mail yet', toBuyer('bf9@buyer.com').length === 0, JSON.stringify(sendState.mails.map((m: any) => m.to)));

console.log('\nBF10. Five payments of $100 (a Payment Link): the plan ends itself after 5, mails say so, nothing granted');
const plan = (email: string) => {
  const s: any = bf(email, 'wonka,donna', 'donna', 10000, 'donna,wonka');
  s.data.object.mode = 'subscription'; s.data.object.payment_intent = null; s.data.object.subscription = 'sub_plan';
  s.data.object.payment_link = 'plink_yair'; s.data.object.metadata.payments = '5';
  return s;
};
reset();
res = await post(plan('yair@buyer.com'));
const P = (sendState as any).plan;
check('http 200', res.status === 200, `got ${res.status}`);
check('no access, no welcome', !DB.allowed_emails.length && sendState.calls.length === 0, JSON.stringify(DB.allowed_emails));
check('schedule made from the subscription', P?.calls.some((c: any) => c.url.endsWith('/v1/subscription_schedules') && c.body?.from_subscription === 'sub_plan'), JSON.stringify(P?.calls));
const upd = P?.calls.find((c: any) => /subscription_schedules\/sub_sched_plan$/.test(c.url) && c.body);
// 1795651200 = 2026-11-26 00:00 UTC; five months on is 2027-04-26 00:00 UTC.
check('ends 5 months after it started, cancels, no proration', upd?.body?.end_behavior === 'cancel' && upd?.body?.['phases[0][end_date]'] === String(Date.UTC(2027, 3, 26) / 1000) && upd?.body?.['phases[0][proration_behavior]'] === 'none' && upd?.body?.['phases[0][items][0][price]'] === 'price_5x100', JSON.stringify(upd));
check('Jay: payment 1 of 5 and the end date', JSON.stringify(toJay()[0]).includes('payment 1 of 5') && JSON.stringify(toJay()[0]).includes('cancels on 2027-04-26'), JSON.stringify(toJay()[0]).slice(0, 500));
check('buyer: told the other 4 stop by themselves', JSON.stringify(toBuyer('yair@buyer.com')).includes('payment 1 of 5') && JSON.stringify(toBuyer('yair@buyer.com')).includes('stop by themselves'), JSON.stringify(toBuyer('yair@buyer.com')).slice(0, 400));

console.log('\nBF11. Stripe retries the plan event: the schedule is not touched twice');
const callsBefore = P.calls.filter((c: any) => c.body).length;
await post(plan('yair@buyer.com'));
check('no second create or update', P.calls.filter((c: any) => c.body).length === callsBefore, JSON.stringify(P.calls.slice(-3)));

console.log('\nBF12. Stripe refuses the schedule: still 200, and Jay is told to end it by hand');
reset();
(sendState as any).plan = { calls: [], schedule: null, fail: true };
res = await post(plan('yair2@buyer.com'));
check('http 200 (the order is known, no retry loop)', res.status === 200, `got ${res.status}`);
check('Jay mail says NOT SET', JSON.stringify(toJay()[0]).includes('NOT SET'), JSON.stringify(toJay()[0]).slice(0, 400));

console.log('\nBF13. The monthly invoices (payment_intent.succeeded, no metadata) grant nothing and mail nobody');
reset();
res = await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_month2', amount: 10000, currency: 'usd', receipt_email: 'yair@buyer.com', metadata: {} } } });
check('no access row, no welcome, no mail', !DB.allowed_emails.length && sendState.calls.length === 0 && sendState.mails.length === 0, JSON.stringify([DB.allowed_emails, sendState.mails]));

console.log('\nBF14. Paid in shekels: the mails show the dollar amount, never shekels called USD');
reset();
{
  const s: any = plan('ils@buyer.com');
  s.data.object.currency = 'ils'; s.data.object.amount_total = 34510;
  s.data.object.currency_conversion = { amount_total: 10000, source_currency: 'usd', fx_rate: '3.451' };
  res = await post(s);
}
check('Jay and buyer see 100.00 USD, nowhere 345.10', JSON.stringify(sendState.mails).includes('100.00 USD') && !JSON.stringify(sendState.mails).includes('345.10'), JSON.stringify(sendState.mails.map((m: any) => m.subject)));

// ---------------------------------------------------------------
// AI Team Challenge (jaycademy.com/duet): its own table, never a Donna or Wonka row.
{
const teamSession = (email: string, group = '1') => {
  const s: any = session(email, 39700);
  s.data.object.payment_link = 'plink_team'; s.data.object.metadata = { project: 'ai_team_challenge', group };
  return s;
};
const teamReset = () => { reset(); DB.ai_team_enrollments = []; sendState.stripeLineItems = ['prod_team']; };

console.log('\nTeam 1. New buyer, Group 1');
teamReset();
res = await post(teamSession('team@buyer.com'));
check('http 200', res.status === 200, `got ${res.status}`);
check('saved as Group 1', DB.ai_team_enrollments[0]?.group_no === 1 && DB.ai_team_enrollments[0]?.email === 'team@buyer.com');
check('no Donna row, no Donna or Wonka welcome', DB.allowed_emails.length === 0 && sendState.calls.length === 0);
const teamMails = () => sendState.mails.filter((m: any) => m.to[0] === 'team@buyer.com');
check('one mail to the buyer, one to Jay', teamMails().length === 1 && sendState.mails.length === 2);
check('the mail has the Group 1 dates and the JayCademy name', teamMails()[0]?.html.includes('January 28 at 2 PM ET (9 PM in Israel)') && teamMails()[0]?.from.includes('JayCademy') && !teamMails()[0]?.html.includes('Claude Code Challenge'));

console.log('\nTeam 2. Stripe sends it again, and the PaymentIntent event arrives');
await post(teamSession('team@buyer.com'));
await post({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_test_1', amount: 39700, currency: 'usd', metadata: { project: 'ai_team_challenge', group: '1' } } } });
check('still one row and one mail', DB.ai_team_enrollments.length === 1 && teamMails().length === 1 && DB.stripe_customers.length === 0);

console.log('\nTeam 3. Returning Donna and Wonka students keep exactly what they had');
teamReset();
DB.allowed_emails.push({ email: 'd@x.com', round: 'round5', addon_donna: false }, { email: 'w@x.com', round: 'wonka_r2', addon_donna: false });
const before = JSON.stringify(DB.allowed_emails);
await post(teamSession('d@x.com', '2'));
{ const s = teamSession('w@x.com', '2'); s.data.object.payment_intent = 'pi_2'; await post(s); }
check('their rows did not change', JSON.stringify(DB.allowed_emails) === before);
check('both are in Group 2', DB.ai_team_enrollments.length === 2 && DB.ai_team_enrollments.every((r: any) => r.group_no === 2));

console.log('\nTeam 4. The mail fails, then Stripe retries');
teamReset(); sendState.mailOk = false;
res = await post(teamSession('team@buyer.com'));
check('http 500 and the claim is released', res.status === 500 && DB.ai_team_enrollments[0]?.welcome_sent_at === null);
sendState.mailOk = true; sendState.mails = [];
res = await post(teamSession('team@buyer.com'));
check('the retry sends it', res.status === 200 && teamMails().length === 1);

console.log('\nTeam 5. Refund');
DB.allowed_emails.push({ email: 'team@buyer.com', round: 'round5', access_revoked_at: null });
await post({ type: 'charge.refunded', data: { object: { id: 'ch_1', payment_intent: 'pi_test_1', refunded: true, amount: 39700, amount_refunded: 39700, metadata: { project: 'ai_team_challenge' }, billing_details: { email: 'team@buyer.com' } } } });
check('marked refunded, the Donna row is untouched', !!DB.ai_team_enrollments[0]?.refunded_at && DB.allowed_emails[0].access_revoked_at === null);

console.log('\nTeam 7. A buyer who pays in shekels (Adaptive Pricing)');
teamReset();
{ const s = teamSession('team@buyer.com'); s.data.object.currency = 'ils'; s.data.object.amount_total = 137000; s.data.object.currency_conversion = { amount_total: 39700, source_currency: 'usd' }; await post(s); }
check('enrolled and mailed like everyone else, Jay sees 397.00 USD', DB.ai_team_enrollments.length === 1 && DB.ai_team_enrollments[0].amount_paid === 39700 && DB.ai_team_enrollments[0].currency === 'usd' && teamMails().length === 1 && JSON.stringify(sendState.mails).includes('397.00 USD'));

console.log('\nTeam 5b. Partial refund, refund before the row, chargeback');
teamReset();
const teamRefund = (refunded: boolean) => ({ type: 'charge.refunded', data: { object: { id: 'ch_1', payment_intent: 'pi_test_1', refunded, amount: 39700, amount_refunded: refunded ? 39700 : 5000, metadata: { project: 'ai_team_challenge' } } } });
const teamDispute = (type: string, status: string) => ({ type: `charge.dispute.${type}`, data: { object: { charge: 'ch_1', payment_intent: 'pi_test_1', status, amount: 39700 } } });
res = await post(teamRefund(true));
check('a refund with no purchase yet asks Stripe to try again', res.status === 500);
await post(teamSession('team@buyer.com')); await post(teamRefund(false));
check('a partial refund keeps the seat', !DB.ai_team_enrollments[0].refunded_at);
await post(teamRefund(true)); await post(teamRefund(false));
check('an old partial refund does not reopen a refunded seat', !!DB.ai_team_enrollments[0].refunded_at);
teamReset(); await post(teamSession('team@buyer.com')); await post(teamDispute('created', 'needs_response'));
check('an open dispute changes nothing', !DB.ai_team_enrollments[0].refunded_at);
await post(teamDispute('funds_withdrawn', 'lost'));
check('a lost chargeback closes the seat', !!DB.ai_team_enrollments[0].refunded_at);
await post(teamDispute('funds_reinstated', 'won'));
check('a won one opens it again', !DB.ai_team_enrollments[0].refunded_at);

console.log('\nTeam 8. Which channel sold it');
teamReset();
{ const s = teamSession('team@buyer.com'); s.data.object.metadata.source = 'kevin'; s.data.object.client_reference_id = 'kevin_g1'; await post(s); }
{ const s = teamSession('ref@buyer.com', '2'); s.data.object.payment_intent = 'pi_2'; s.data.object.client_reference_id = 'whatsapp_g2_jan-9'; await post(s); }
{ const s = teamSession('odd@buyer.com'); s.data.object.payment_intent = 'pi_3'; s.data.object.client_reference_id = '<b>x</b>'; await post(s); }
check('link metadata, page reference, and junk becomes unknown', JSON.stringify(DB.ai_team_enrollments.map((r: any) => r.source)) === '["kevin","whatsapp",null]');
check('the whole page reference is kept', DB.ai_team_enrollments[0].checkout_ref === 'kevin_g1' && DB.ai_team_enrollments[1].checkout_ref === 'whatsapp_g2_jan-9' && DB.ai_team_enrollments[1].group_no === 2);
check('Jay sees the channel', sendState.mails.some((m: any) => m.to[0] === 'info@jaygptpro.com' && m.html.includes('Came from: kevin')));
check('the buyer gets the portal, the group and Jay on WhatsApp', ['https://jaycademy.com/portal/', 'chat.whatsapp.com/Kw459iL73jV4zSTSxd18tS', 'wa.me/972535576816'].every(x => teamMails()[0].html.includes(x)));

console.log('\nTeam 9. A Group 1 link bought around the moment Day 1 opens');
teamReset();
{ const s = teamSession('team@buyer.com'); s.created = Date.parse('2027-01-19T13:59:00Z') / 1000; await post(s); }
{ const s = teamSession('late@buyer.com'); s.data.object.payment_intent = 'pi_2'; s.created = Date.parse('2027-01-19T14:00:00Z') / 1000; await post(s); }
check('a minute before is Group 1, on the hour is Group 2', JSON.stringify(DB.ai_team_enrollments.map((r: any) => r.group_no)) === '[1,2]');
check('the late buyer gets the Group 2 dates', sendState.mails.some((m: any) => m.to[0] === 'late@buyer.com' && m.html.includes('February 11')));

console.log('\nTeam 10. A free test purchase has no PaymentIntent');
teamReset();
{ const s = teamSession('team@buyer.com'); s.data.object.payment_intent = null; s.data.object.amount_total = 0; s.data.object.payment_status = 'no_payment_required'; s.data.object.id = 'cs_free'; await post(s); await post(s); }
check('enrolled once under the session id, one mail', DB.ai_team_enrollments.length === 1 && DB.ai_team_enrollments[0].payment_id === 'cs_free' && teamMails().length === 1);

console.log('\nTeam 6. The table cannot be written, or the money has not arrived');
teamReset(); (DB as any).failUpsertOn = 'ai_team_enrollments';
res = await post(teamSession('team@buyer.com'));
check('http 500, no mail', res.status === 500 && sendState.mails.length === 0);
(DB as any).failUpsertOn = '';
{ const s = teamSession('team@buyer.com'); s.data.object.payment_status = 'unpaid'; await post(s); }
check('unpaid: nothing saved', DB.ai_team_enrollments.length === 0);
}

console.log(`\n${fail === 0 ? 'ALL GREEN' : 'FAILURES'}: ${pass} passed, ${fail} failed\n`);
if (fail) Deno.exit(1);
