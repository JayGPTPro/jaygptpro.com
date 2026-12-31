// Two Stripe accounts, one webhook. The signature decides which account an event came from.
import { DB } from "./stub_supabase.ts";
for (const [k, v] of Object.entries({ EDGE_SHARED_SECRET: 'f', STRIPE_SECRET_KEY: 'sk_old', RESEND_API_KEY: 're', SUPABASE_URL: 'https://stub.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'k', STRIPE_WEBHOOK_SECRET: 'OLD', STRIPE_WEBHOOK_SECRET_JAYCADEMY: 'NEW' })) Deno.env.set(k, v);
let handler: any;
(Deno as any).serve = (h: any) => { handler = h; return {} as any; };
let mails: any[] = [], welcomes: string[] = [], stripeCalls = 0, mailOk = true, stripeKeys: string[] = [];
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input);
  if (url.includes('api.resend.com')) { mails.push(JSON.parse(init.body)); return new Response('{}', { status: mailOk ? 200 : 500 }); }
  if (url.includes('api.stripe.com')) { stripeCalls++; stripeKeys.push(String(init?.headers?.Authorization)); return new Response(JSON.stringify({ data: [{ price: { product: 'prod_UxhJATVn8CEfCT' } }] })); }
  if (url.includes('/functions/v1/')) welcomes.push(url);
  return new Response('{"ok":true}');
}) as any;
await import("./index.ts");
let pass = 0, fail = 0;
const check = (n: string, c: boolean, d: unknown = '') => { c ? pass++ : fail++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${n}`, c ? '' : d); };
const reset = () => {
  DB.allowed_emails = [{ email: 'b@x.com', round: 'round5', addon_donna: false, access_revoked_at: null }]; DB.stripe_customers = []; DB.bina_registrations = []; DB.ai_team_enrollments = [];
  DB.rounds = [{ id: 'wonka_r1', welcome_email_fn_slug: 'send-welcome-wonka', stripe_plink_full_price: 'plink_1U1vCERqcDuiISNTjqJvj1P5', stripe_product_id: 'prod_UxhJATVn8CEfCT', start_date: '2026-09-01' }];
  mails = []; welcomes = []; stripeCalls = 0; mailOk = true;
};
const send = (type: string, object: any, sig: string) => handler(new Request('https://x/y', { method: 'POST', headers: sig ? { 'stripe-signature': sig } : {}, body: JSON.stringify({ type, data: { object } }) }));
const OLD = 'good-sig-for-OLD', NEW = 'good-sig-for-NEW';
const sale = (metadata: any = {}, more: any = {}) => ({ id: 'cs_1', payment_intent: 'pi_1', amount_total: 39700, currency: 'usd', payment_status: 'paid', payment_link: 'plink_x', metadata,
  customer_details: { name: 'Dana', email: 'b@x.com', address: { country: 'US' } }, ...more });
const TEAM = { project: 'ai_team_challenge', group: '1' };
const buyer = () => mails.find(m => m.to[0] === 'b@x.com');
const untouched = () => DB.allowed_emails.length === 1 && DB.allowed_emails[0].round === 'round5' && !DB.allowed_emails[0].access_revoked_at && !DB.allowed_emails[0].addon_donna && !DB.stripe_customers.length && !welcomes.length;

console.log('\n1. Challenge sale on the new account');
reset(); let r = await send('checkout.session.completed', sale(TEAM), NEW);
check('enrolled in Group 1, other courses untouched', r.status === 200 && DB.ai_team_enrollments[0]?.group_no === 1 && untouched());
check('the mail names JAYCADEMY INC and not the old company', buyer()?.html.includes('JAYCADEMY INC') && !buyer()?.html.includes('JAY GPT PRO LLC'));
check('the old account\'s key was not used', stripeCalls === 0);
await send('payment_intent.succeeded', { id: 'pi_1', amount: 39700, currency: 'usd', metadata: TEAM }, NEW);
await send('checkout.session.completed', sale(TEAM), NEW);
check('repeats add nothing', DB.ai_team_enrollments.length === 1 && mails.length === 2);
await send('charge.refunded', { id: 'ch_1', payment_intent: 'pi_1', refunded: true, metadata: TEAM }, NEW);
check('a refund is marked, Donna access stays', !!DB.ai_team_enrollments[0].refunded_at && untouched());

reset(); await send('checkout.session.completed', sale(TEAM), NEW);
await send('charge.dispute.funds_withdrawn', { payment_intent: 'pi_1', status: 'lost' }, NEW);
check('a lost dispute closes the seat, Donna access stays', !!DB.ai_team_enrollments[0].refunded_at && untouched());

console.log('\n2. Challenge sale on the old account');
reset(); r = await send('checkout.session.completed', sale(TEAM), OLD);
check('enrolled, the mail names JAY GPT PRO LLC', r.status === 200 && DB.ai_team_enrollments.length === 1 && buyer()?.html.includes('JAY GPT PRO LLC') && !buyer()?.html.includes('JAYCADEMY INC'));

console.log('\n3. A Wonka sale on the old account still works');
reset(); DB.allowed_emails = []; r = await send('checkout.session.completed', sale({}, { payment_link: 'plink_1U1vCERqcDuiISNTjqJvj1P5', amount_total: 69700 }), OLD);
check('Wonka access and welcome', r.status === 200 && DB.allowed_emails.length === 1 && welcomes.some(u => u.includes('send-welcome-wonka')), [r.status, DB.allowed_emails, welcomes]);

console.log('\n4. A sale without the label on the new account');
reset(); r = await send('checkout.session.completed', sale(), NEW);
check('nobody enrolled, courses untouched, Jay gets one mail', r.status === 200 && untouched() && !DB.ai_team_enrollments.length && mails.length === 1 && mails[0].to[0] === 'info@jaygptpro.com');
reset(); mailOk = false; r = await send('checkout.session.completed', sale(), NEW);
check('if that mail fails, Stripe retries', r.status === 500);
reset(); await send('payment_intent.succeeded', { id: 'pi_1', amount: 1, currency: 'usd', metadata: {} }, NEW); await send('charge.refunded', { id: 'ch_9', payment_intent: 'pi_9', refunded: true, metadata: {}, billing_details: { email: 'b@x.com' } }, NEW); await send('charge.dispute.funds_withdrawn', { payment_intent: 'pi_9', status: 'lost' }, NEW);
check('other events from it change nothing', untouched() && !mails.length);

console.log('\n5. Forged requests');
reset();
check('no signature: 400', (await send('checkout.session.completed', sale(TEAM), '')).status === 400);
check('wrong signature: 400, nothing saved', (await send('checkout.session.completed', sale(TEAM), 'bad')).status === 400 && !DB.ai_team_enrollments.length);

console.log('\n6. All six events, on both accounts, for a challenge buyer who also owns Wonka');
const WONKA = { id: 'pi_w', email: 'b@x.com', amount_paid: 69700, currency: 'usd', refunded: false, round: 'wonka_r1', coupon_used: null };
const courses = () => JSON.stringify([DB.allowed_emails, DB.stripe_customers, DB.bina_registrations]);
const both = () => { reset(); DB.allowed_emails = [{ email: 'b@x.com', round: 'wonka_r1', addon_donna: true, access_revoked_at: null, access_revoked_reason: null }]; DB.stripe_customers = [{ ...WONKA }]; };
const seat = () => DB.ai_team_enrollments.map((x: any) => x.refunded_at ? 'closed' : 'open').join();
const charge = (metadata: any, more: any = {}) => ({ id: 'ch_1', payment_intent: 'pi_1', amount: 39700, amount_refunded: 39700, refunded: true, currency: 'usd', created: 1798700000, metadata, billing_details: { email: 'b@x.com' }, ...more });
const dispute = (status: string, more: any = {}) => ({ id: 'du_1', charge: 'ch_1', payment_intent: 'pi_1', amount: 39700, status, metadata: {}, ...more });
for (const [name, sig] of [['new', NEW], ['old', OLD]]) {
  both(); stripeKeys = []; const was = courses(); const ok: string[] = [];
  const step = async (type: string, o: any, want: string, mailsWant: number) => {
    for (const again of ['', ' (sent again)']) {
      const res = await send(type, o, sig);
      if (res.status !== 200 || seat() !== want || mails.length !== mailsWant || courses() !== was) ok.push(`${type}${again}: ${res.status} ${seat()} mails ${mails.length} courses ${courses() === was}`);
    }
  };
  await step('checkout.session.completed', sale(TEAM, { payment_status: 'unpaid' }), '', 0);
  await step('checkout.session.async_payment_succeeded', sale(TEAM), 'open', 2);
  await step('checkout.session.completed', sale(TEAM), 'open', 2);
  await step('charge.refunded', charge(TEAM, { refunded: false, amount_refunded: 100 }), 'open', 2);
  await step('charge.dispute.funds_withdrawn', dispute('needs_response'), 'closed', 2);
  await step('charge.dispute.funds_reinstated', dispute('won'), 'open', 2);
  await step('charge.dispute.closed', dispute('won'), 'open', 2);
  await step('charge.dispute.closed', dispute('lost'), 'closed', 2);
  await step('checkout.session.completed', sale(TEAM), 'closed', 2);
  check(`${name} account: right seat, once each, Wonka and Donna untouched`, !ok.length, ok);
  both(); await send('checkout.session.completed', sale(TEAM), sig); const was2 = courses();
  await send('charge.refunded', charge(TEAM), sig); await send('charge.dispute.closed', dispute('warning_closed'), sig);
  check(`${name} account: a refund that closed an inquiry stays a refund`, seat() === 'closed' && courses() === was2, seat());
  check(`${name} account: Stripe was not called for the challenge`, stripeKeys.length === 0, stripeKeys);
}
both(); await send('checkout.session.completed', sale(TEAM), NEW); { const was = courses(); r = await send('charge.refunded', charge({}), NEW);
check('new account: a refund without the label still closes the seat', r.status === 200 && seat() === 'closed' && courses() === was, [r.status, seat()]); }
both(); { const was = courses(); await Promise.all([1, 2, 3].map(() => send('checkout.session.completed', sale(TEAM), NEW)));
check('three deliveries at once: one seat, one welcome', seat() === 'open' && mails.length === 2 && courses() === was, [seat(), mails.length]); }
both(); { const was = courses(); for (const t of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) await send(t, sale({ project: 'bf11', items: 'wonka' }, { payment_link: 'plink_1U1vCERqcDuiISNTjqJvj1P5' }), NEW);
check('new account: an old project label or an old link opens no course', courses() === was && !DB.ai_team_enrollments.length && !welcomes.length && !stripeCalls); }

console.log('\n7. The same person refunds Wonka on the old account: only Wonka closes');
both(); await send('checkout.session.completed', sale(TEAM), NEW);
await send('charge.refunded', { ...charge({}), payment_intent: 'pi_w', amount: 69700, amount_refunded: 69700 }, OLD);
check('Wonka access closed, the challenge seat stays open', !!DB.allowed_emails[0].access_revoked_at && DB.stripe_customers[0].refunded === true && seat() === 'open');
both(); DB.allowed_emails = []; DB.stripe_customers = []; stripeKeys = [];
await send('checkout.session.completed', sale({}, { payment_link: 'plink_unknown', amount_total: 69700 }), OLD);
check('a course sale looks up its product with the old account key only', stripeKeys.length > 0 && stripeKeys.every(k => k === 'Bearer sk_old'), stripeKeys);

console.log(`\n${fail ? 'FAILURES' : 'ALL GREEN'}: ${pass} passed, ${fail} failed\n`);
if (fail) Deno.exit(1);
