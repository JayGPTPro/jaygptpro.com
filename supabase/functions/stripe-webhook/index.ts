import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
// Wonka's weekly cohort calendar. cohort-calendar.js beside this file is a COPY of
// wonka-bootcamp/cohort-calendar.js, the file the sales page and the portal load: the
// Supabase bundler refuses imports from jaygptpro.com, so it cannot be fetched by URL.
// test/run_test.ts fails if the two ever differ. Edit the site file, then copy it here.
import "./cohort-calendar.js";

// 20.11.2026 (Jay): the Skill opens Sunday 22.11 at 1 PM New York (18:00 UTC). Until then the buyer mail says when it
// opens; from then on it is the normal "your kit is ready" mail. The kit page and the thanks page switch at the same minute.
export const KIT_OPEN_AT = Date.UTC(2026, 10, 22, 15, 20, 0); // 22.11 (Jay): opened early, "whoever buys from now, it is open"
const WonkaCalendar = (globalThis as any).WonkaCalendar;

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const stripeKey = Deno.env.get('STRIPE_SECRET_KEY') || '';
const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') || '';
// The second Stripe account, JAYCADEMY INC. Each account signs with its own secret, so the
// secret that verifies an event also says which account sent it. Empty: only the old account works.
const webhookSecretNew = (Deno.env.get('STRIPE_WEBHOOK_SECRET_JAYCADEMY') || '').trim();
// EDGE_SHARED_SECRET, not FORM_SYNC_SECRET (16.9.2026). FORM_SYNC_SECRET's value is
// hardcoded in donna-challenge/admin.html, which is served publicly, so anyone who
// viewed that page's source held a key to every edge function. The public value now
// opens ONLY the two legacy Donna resend functions the admin page actually calls
// (send-welcome-email, send-welcome-bina), which have no source in this repo.
const formSecret = Deno.env.get('EDGE_SHARED_SECRET') || '';

// Signature verification. This endpoint is public and unauthenticated, so without it
// anyone who knows the URL can POST a forged checkout.session.completed and grant
// themselves a paid row. Enforced only when STRIPE_WEBHOOK_SECRET is set, so that a
// missing secret degrades to today's behaviour (loudly) instead of rejecting every
// real purchase across all three products. SET THE SECRET.
const stripeForSig = stripeKey
  ? new Stripe(stripeKey, { apiVersion: '2025-12-15.clover', httpClient: Stripe.createFetchHttpClient() })
  : null;
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const SEND_WELCOME_URL = `${supabaseUrl}/functions/v1/send-welcome-email`;
const SEND_WELCOME_BINA_URL = `${supabaseUrl}/functions/v1/send-welcome-bina`;
const SEND_WELCOME_ENGLISH_URL = `${supabaseUrl}/functions/v1/send-welcome-english`;
const SEND_DONNA_ADDON_URL = `${supabaseUrl}/functions/v1/send-welcome-donna-addon`;

// Evergreen: one product, always-open, weekly Monday cohorts. Buyers are assigned to the upcoming Monday's wk_ round.
const EVERGREEN_PRODUCT = 'prod_UdyoNBZgnpQwan';
const EVERGREEN_WA = 'https://chat.whatsapp.com/Kw459iL73jV4zSTSxd18tS';
const EVERGREEN_PORTAL = 'https://jaygptpro.com/donna-challenge/';
// Active USD evergreen payment links. Mapping these directly to the evergreen flow means a buyer
// resolves to the upcoming wk_ cohort WITHOUT needing STRIPE_SECRET_KEY / a session product lookup.
const EVERGREEN_PLINKS = new Set([
  'plink_1TevFWRqcDuiISNTHnwIfuLq', // landing-page buy button (full price)
  'plink_1TegrRRqcDuiISNTTajV9LLO', // discounted link
  'plink_1UQ7stRqcDuiISNTOAn9pMGj', // jaygptpro.com/ai-employee, Tom Mays affiliate link ($497, no promo codes)
]);
const TOM_PLINK = 'plink_1UQ7stRqcDuiISNTOAn9pMGj';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// Cross-sell products. These ride along inside somebody else's checkout, so they must
// never be treated as the thing that was bought: not for round resolution, and not as
// a purchase on their own.
// The Christmas video (15.11.2026) is a service and a Skill, not a course: nothing in this
// function applies to it. Without this an unrecognised product falls through to
// ensureEvergreenRound below, and a $99 video buyer is handed a Donna cohort, Donna access
// and the Donna welcome. Three independent routes, because each one can be missing:
// the payment link is on the session payload itself, the product needs the line-items
// call (which returns [] when it fails), and payment_intent.succeeded carries neither,
// only the metadata the payment links stamp on the PaymentIntent.
const CHRISTMAS_PRODUCTS = new Set<string>(['prod_VdK0ykqQR23ctI', 'prod_VdK0WmRf7Cgnvy']); // the video, the Skill + training
const CHRISTMAS_PLINKS = new Set<string>([
  'plink_1Uc3M6RqcDuiISNTLgj5rk6I', // video, 1 to 4
  'plink_1Uc3M7RqcDuiISNTByKOaDNm', // video, 5 or more
  'plink_1Uc3M8RqcDuiISNTvS1hMBWB', // the Skill + training
]);
const CHRISTMAS_PROJECT = 'christmas_video';
const CHRISTMAS_NOTIFY_TO = 'info@jaygptpro.com';
const CHRISTMAS_LINK_NAMES: Record<string, string> = {
  'plink_1Uc3M6RqcDuiISNTLgj5rk6I': 'Christmas video (1 to 4)',
  'plink_1Uc3M7RqcDuiISNTByKOaDNm': 'Christmas video (5 or more)',
  'plink_1Uc3M8RqcDuiISNTvS1hMBWB': 'The Skill + training',
};

// One mail to Jay per Christmas order, with everything needed to make and send it: the
// buyer, what they bought and how many, the product link and who gives and receives (the
// payment link's custom fields). Returns false when the mail did not go out, and the
// caller answers 500 so Stripe retries: an order nobody was told about is a paid customer
// waiting for a video that is not being made.
async function notifyChristmasOrder(session: any, paymentLinkId: string): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY') || '';
  if (!key) { console.error('Christmas order: RESEND_API_KEY is not set, cannot notify.'); return false; }
  const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
  const fields: Record<string, string> = {};
  for (const f of (session?.custom_fields || [])) {
    fields[String(f?.key || '')] = String(f?.text?.value ?? f?.dropdown?.value ?? f?.numeric?.value ?? '');
  }
  let quantity = 0;
  const items: string[] = [];
  const products = new Set<string>();
  try {
    if (stripeKey && session?.id) {
      const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${session.id}/line_items?limit=10`, { headers: { 'Authorization': `Bearer ${stripeKey}` } });
      if (res.ok) {
        for (const it of ((await res.json())?.data || [])) {
          const q = Number(it?.quantity ?? 1); quantity += q;
          if (it?.price?.product) products.add(String(it.price.product));
          items.push(`${q} x ${it?.description || 'item'}`);
        }
      }
    }
  } catch (e) { console.error('Christmas order: line items lookup failed (the mail still goes out):', e); }
  const what = CHRISTMAS_LINK_NAMES[paymentLinkId] || (products.has('prod_VdK0WmRf7Cgnvy') && !products.has('prod_VdK0ykqQR23ctI') ? 'The Skill + training' : 'Christmas video order');
  // A video order is known by its product, or by one of the two video links when the
  // line-items call failed. Anything else (the Skill, or an order we cannot identify)
  // gets no cards mail: a Skill buyer must never be asked for video details.
  const VIDEO_PRODUCT = 'prod_VdK0ykqQR23ctI', SKILL_PRODUCT = 'prod_VdK0WmRf7Cgnvy';
  const isVideo = products.has(VIDEO_PRODUCT) || (products.size === 0 && (paymentLinkId === 'plink_1Uc3M6RqcDuiISNTLgj5rk6I' || paymentLinkId === 'plink_1Uc3M7RqcDuiISNTByKOaDNm'));
  const isSkill = !isVideo && (paymentLinkId === 'plink_1Uc3M8RqcDuiISNTvS1hMBWB' || products.has(SKILL_PRODUCT));
  const amount = (Number(session?.amount_total || 0) / 100).toFixed(2);
  const currency = String(session?.currency || 'usd').toUpperCase();
  const email = session?.customer_email || session?.customer_details?.email || '';
  const name = session?.customer_details?.name || '';
  const pi = session?.payment_intent || '';
  const rows: [string, string][] = [
    ['What', what],
    ['Quantity', quantity ? String(quantity) : 'see Stripe'],
    ['Paid', `${amount} ${currency}`],
    ['Buyer', `${name} <${email}>`],
  ];
  let bonusNote = '';
  if (isVideo) {
    // The checkout takes the payment only (18.11.2026). The buyer fills one card per video
    // on the cards page (christmas-films function): product link, who gives, who receives.
    // Each saved card arrives as its own mail. The buyer gets the cards link by mail here,
    // before the mail to Jay, so that mail can say whether the buyer has it.
    // The free bonus film (Jay's launch plan, 19.11.2026): the christmas-films function decides
    // it from the payment time and writes it to the order, so asking it HERE, at payment, fixes
    // the bonus to this order even if the cards are filled after the deadline. It answers the
    // number of cards (paid + bonus). If the call fails the mail still goes out, with the paid
    // count, and the cards page shows the bonus card anyway when the buyer opens it.
    let cards = quantity || 1, bonus = false;
    try {
      if (supabaseUrl && session?.id) {
        const r = await fetch(`${supabaseUrl}/functions/v1/christmas-films?s=${encodeURIComponent(String(session.id))}`);
        if (r.ok) { const j = await r.json(); if (Number(j?.qty) > 0) { cards = Number(j.qty); bonus = j?.bonus === true; } }
      }
    } catch (e) { console.error('Christmas bonus lookup failed (the mails still go out):', e); }
    const cardsUrl = `https://jaygptpro.com/christmas-video/thanks/?p=${cards > 1 ? 'pack' : 'video'}&s=${encodeURIComponent(String(session?.id || ''))}`;
    let buyerMailed = false;
    if (email && session?.id) {
      const n = cards;
      const buyerHtml = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:560px">`
        + `<p>Hi${name ? ' ' + esc(String(name).split(' ')[0]) : ''},</p>`
        + `<p>Thank you for your order. To start on your Christmas ${n > 1 ? 'videos' : 'video'}, I need a few details for ${n > 1 ? `each of your ${n} videos` : 'it'}: the link to your product, who gives the gift, and who receives it.</p>`
        + (bonus ? `<p>&#127873; <b>Your order includes one FREE bonus video.</b> You paid for ${n - 1}, and you get ${n}: the last card is your free bonus video, for any product you like.</p>` : '')
        + `<p><a href="${esc(cardsUrl)}" style="display:inline-block;background:#d9ae63;color:#1a1206;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">Fill in your ${n > 1 ? `${n} videos` : 'video'}</a></p>`
        + `<p>${n > 1 ? 'Each video can be a different product and a different family. You can fill some now and the rest later. ' : ''}Each video arrives within 2 business days of the moment you save its card.</p>`
        + `<p>If you already filled ${n > 1 ? 'them' : 'it'} in right after paying, you are all set.</p><p>Jay</p></div>`;
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'Jay Margaliot <info@jaygptpro.com>', to: [email], reply_to: CHRISTMAS_NOTIFY_TO,
            subject: bonus ? `Your ${n} Christmas videos (1 free bonus): tell us about each one` : n > 1 ? `Your ${n} Christmas videos: tell us about each one` : 'Your Christmas video: tell us about it', html: buyerHtml }),
        });
        buyerMailed = res.ok;
        if (!res.ok) console.error('Christmas buyer mail failed:', res.status, await res.text());
      } catch (e) { console.error('Christmas buyer mail error:', e); }
    }
    if (bonus) bonusNote = ' + 1 FREE bonus';
    rows.push(['Free bonus video', bonus ? `YES: +1 free. ${cards} videos to make in all (${cards - 1} paid + 1 bonus).` : 'No']);
    rows.push(['Video details', 'The buyer fills one card per video. Each saved card arrives as its own mail.']);
    rows.push(['Cards page', cardsUrl]);
    rows.push(['Cards link mailed to buyer', buyerMailed ? 'Yes' : 'NO. Send the cards page link to the buyer yourself.']);
    if (fields.amazonlink || fields.giver || fields.receiver) {
      rows.push(['From the checkout (old fields)', `${fields.amazonlink || '-'} | gives: ${fields.giver || '-'} | receives: ${fields.receiver || '-'}`]);
    }
  } else if (isSkill) {
    // The Perfect Gift Kit (18.11.2026): delivered at once, no 48 hours. The buyer's private kit page opens with the
    // Checkout Session id; the christmas-kit function checks it is paid, bought the Skill and was not refunded.
    const kitUrl = `https://jaygptpro.com/christmas-video/kit/?s=${encodeURIComponent(String(session?.id || ''))}`;
    let buyerMailed = false;
    if (email && session?.id) {
      const buyerHtml = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:560px">`
        + `<p>Hi${name ? ' ' + esc(String(name).split(' ')[0]) : ''},</p>`
        + (Date.now() < KIT_OPEN_AT
          ? `<p>Thank you for buying the Christmas Film Skill. Your Skill and the step-by-step training open on Sunday, November 22, at 1 PM New York time. We'll email you the moment they're live.</p>`
            + `<p><a href="${esc(kitUrl)}" style="display:inline-block;background:#d9ae63;color:#1a1206;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">My kit link</a></p>`
            + `<p>Keep this email. This link opens your kit on Sunday and any time after.</p>`
          : `<p>Thank you for buying the Perfect Gift Kit. Everything is ready for you on your own private page: a short video that shows you every step, the setup, and the Skill itself.</p>`
            + `<p><a href="${esc(kitUrl)}" style="display:inline-block;background:#d9ae63;color:#1a1206;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">Open my kit</a></p>`
            + `<p>Keep this email. The button always opens your kit, and when we improve the film, you get the new version there.</p>`)
        + `<p>Stuck at any step? Just reply to this email.</p><p>Jay</p></div>`;
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'Jay Margaliot <info@jaygptpro.com>', to: [email], reply_to: CHRISTMAS_NOTIFY_TO,
            subject: Date.now() < KIT_OPEN_AT ? 'Your Christmas Film Skill opens Sunday, November 22, 1 PM ET' : 'Your Perfect Gift Kit is ready', html: buyerHtml }),
        });
        buyerMailed = res.ok;
        if (!res.ok) console.error('Christmas kit buyer mail failed:', res.status, await res.text());
      } catch (e) { console.error('Christmas kit buyer mail error:', e); }
    }
    rows.push(['Kit page', kitUrl]);
    if (Date.now() < KIT_OPEN_AT) rows.push(['Kit opens', 'Sunday 22.11, 1 PM New York (holding page until then). After the switch, this buyer gets the "Your kit is open" email.']);
    rows.push(['Kit link mailed to buyer', buyerMailed ? 'Yes. Nothing to do.' : 'NO. Send the buyer the kit page link above yourself.']);
  } else {
    rows.push(['To do', 'Could not tell what was bought (the Stripe lookup failed). Check the payment in Stripe. If it is a video, send the buyer the cards page: https://jaygptpro.com/christmas-video/thanks/?p=video&s=' + String(session?.id || '')]);
  }
  if (!isSkill) rows.push(['Due', 'Each video: within 2 business days of its card.']);
  rows.push(['Stripe', pi ? `https://dashboard.stripe.com/payments/${pi}` : String(session?.id || '')]);
  const html = `<h2>New Christmas order: ${esc(what)}</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px">`
    + rows.map(([k, v]) => `<tr><td style="color:#666;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')
    + `</table>${items.length ? `<p style="font-family:Arial,sans-serif;font-size:13px;color:#666">${esc(items.join(' · '))}</p>` : ''}`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Jay Margaliot <info@jaygptpro.com>', to: [CHRISTMAS_NOTIFY_TO], reply_to: email || undefined,
        subject: `New Christmas order: ${what}${quantity > 1 ? ` x ${quantity}` : ''}${bonusNote} (${amount} ${currency})`, html }),
    });
    if (!res.ok) { console.error('Christmas order mail failed:', res.status, await res.text()); return false; }
    return true;
  } catch (e) { console.error('Christmas order mail error:', e); return false; }
}
const DONNA_ADDON_PRODUCT = 'prod_UxhPy8Tfpeiwv6'; // "Donna Challenge. Full Access", $250
const ADDON_PRODUCTS = new Set([DONNA_ADDON_PRODUCT]);

// Fallback for when STRIPE_SECRET_KEY is absent and line items cannot be read.
// Every USD total that can only be reached by adding the $250 Donna cross-sell:
//   Golden 697 + 250, Golden 497 (WONKA200) + 250, Private Tour 2999 + 250.
// The 94900/74900 pair is kept from when the price read 699/499, harmless if
// unreachable. Amount matching is brittle by nature, so it is used ONLY as a
// fallback and it announces itself in the logs. Set the key and this stops
// being consulted.
const DONNA_ADDON_TOTALS_USD = new Set([94700, 74700, 94900, 74900, 324900]);

// Black Friday 1+1 (24.11.2026). The bf11-checkout function makes one Checkout for a whole
// cart and stamps the session and its PaymentIntent with project=bf11, items (priciest
// first), free and courses. Jay delivers every Black Friday product by hand (25.11.2026:
// he enrols each buyer himself, no Calendly, everyone hears from him within 24 hours).
// The one exception is The Perfect Gift Skill (Jay, 25.11.2026: it goes out to everyone right
// away): the buyer's confirmation carries the kit link, which christmas-kit opens for any paid,
// unrefunded session holding the Skill, paid or free. The thanks page shows the same link.
// Otherwise a bf11 payment grants nothing here: it sends Jay one order mail with what to do for
// each item, then the buyer one confirmation. It must also never reach the course flow
// below, where an unknown product falls through to a Donna cohort.
const BF_PROJECT = 'bf11';
const BF_NAMES: Record<string, string> = {
  gift: 'The Perfect Gift Skill', donna: 'Donna Challenge', wonka: 'Wonka Bootcamp', vault: 'The AI Vault, 1 year',
  call: '1:1 AI call', calls4: '4 AI calls', xmas: 'Christmas film for your product', build: 'Custom AI workflow',
  images: 'Product image system', video: 'Product video & ads system',
};

// A payment plan sold through a Payment Link (metadata project=bf11, payments=N): the first
// payment is the order; the rest are monthly invoices that must stop by themselves. `extra`
// carries the plan lines for both mails.
type BfExtra = { tag: string; jay: [string, string][]; buyer: string };

// What the order cost, in US dollars. A buyer in Israel can pay in shekels (Adaptive Pricing):
// then the session's currency is ILS, amount_total is shekels, and currency_conversion holds
// the dollar total. Never print shekels with "USD" after them.
function bfMoney(so: any): string {
  const conv = so?.currency_conversion;
  const cur = String(so?.currency || 'usd').toLowerCase();
  if (conv && String(conv.source_currency || '').toLowerCase() === 'usd') return `${(Number(conv.amount_total || 0) / 100).toFixed(2)} USD`;
  return `${(Number(so?.amount_total || 0) / 100).toFixed(2)} ${cur.toUpperCase()}`;
}

async function notifyBfOrder(session: any, items: string[], freeIds: string[], extra?: BfExtra): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY') || '';
  if (!key) { console.error('bf11 order: RESEND_API_KEY is not set, cannot notify.'); return false; }
  const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
  const sid = encodeURIComponent(String(session?.id || ''));
  const email = session?.customer_email || session?.customer_details?.email || '';
  const name = session?.customer_details?.name || '';
  const amount = bfMoney(session);
  const pi = session?.payment_intent || '';
  const label = (id: string) => `${BF_NAMES[id] || id}${freeIds.includes(id) ? ' (FREE, 1+1)' : ''}`;
  const kitUrl = `https://jaygptpro.com/christmas-video/kit/?s=${sid}`;
  const hasGift = items.includes('gift'), rest = items.filter(id => id !== 'gift');
  // What is Jay's to do for each item. The kit page and the film card already work with this
  // order's session id, so the links are ready to paste into his mail to the buyer.
  const forJay: Record<string, string> = {
    donna: 'Enrol them in the Donna Challenge.',
    wonka: 'Enrol them in the Wonka Bootcamp.',
    gift: `Nothing to send: the kit opened for them right away (thanks page and their confirmation). Their link: ${kitUrl}`,
    xmas: `Send them the film card to fill in: https://jaygptpro.com/christmas-video/thanks/?p=video&s=${sid}`,
    call: 'Email them to set up the call.',
    calls4: 'Email them to set up the 4 calls.',
    vault: 'Add them to the Vault for a year. Already a member: add a year from the end of their current period and cancel the monthly plan.',
    build: 'Email them to start the custom AI workflow.',
    images: 'Email them to start the product image system.',
    video: 'Email them to start the product video & ads system.',
  };
  const send = async (to: string, subject: string, html: string, replyTo?: string): Promise<boolean> => {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: 'Jay Margaliot <info@jaygptpro.com>', to: [to], reply_to: replyTo || undefined, subject, html }),
      });
      if (!res.ok) console.error('bf11 mail failed:', to === CHRISTMAS_NOTIFY_TO ? 'to Jay' : 'to buyer', res.status, await res.text());
      return res.ok;
    } catch (e) { console.error('bf11 mail error:', e); return false; }
  };
  // Jay's mail first. If it fails the caller answers 500 and Stripe retries, and the buyer has
  // not been mailed yet, so the retry does not send the buyer a second copy.
  const rows: [string, string][] = [
    ['Paid', `${amount}`],
    ...(extra?.jay || []),
    ['Buyer', `${name} <${email}>`],
    ...items.map(id => [label(id), forJay[id] || 'Contact the buyer.'] as [string, string]),
    ['Promised to the buyer', hasGift
      ? (rest.length ? 'The Skill opened right away. For the rest, an email from you with the next steps within 24 hours.' : 'The Skill opened right away. Nothing else to send.')
      : 'An email from you with the next steps within 24 hours.'],
    ['Stripe', pi ? `https://dashboard.stripe.com/payments/${pi}` : String(session?.id || '')],
  ];
  const table = (r: [string, string][]) => `<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px">`
    + r.map(([k, v]) => `<tr><td style="color:#666;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('') + `</table>`;
  const subject = `New Black Friday order: ${items.map(label).join(' + ')} (${amount}${extra?.tag || ''})`;
  const h2 = rest.length ? 'New Black Friday 1+1 order: reply within 24 hours' : 'New Black Friday 1+1 order: the Skill was delivered automatically';
  if (!(await send(CHRISTMAS_NOTIFY_TO, subject, `<h2>${h2}</h2>${table(rows)}`, email))) return false;
  if (!email) return true;
  const lis = items.map(id => `<li>${esc(label(id))}</li>`).join('');
  const buyerHtml = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:560px">`
    + `<p>Hi${name ? ' ' + esc(String(name).split(' ')[0]) : ''},</p>`
    + `<p>Thank you for your Black Friday order:</p><ul style="padding-left:20px">${lis}</ul>`
    + (extra?.buyer ? `<p>${esc(extra.buyer)}</p>` : '')
    + (hasGift ? `<p><b>The Perfect Gift Skill is ready now.</b> <a href="${kitUrl}" style="color:#222">Open your kit</a>. The page has the download and the first steps.</p>` : '')
    + (rest.length ? `<p>Within 24 hours you'll get an email from me with the next steps for ${hasGift ? 'the rest' : 'each one'}.</p>` : '')
    + `<p>Any question, just reply to this email.</p><p>Jay</p></div>`;
  if (!(await send(email, 'Your Black Friday order', buyerHtml, CHRISTMAS_NOTIFY_TO))) {
    // Jay has the order, so no retry (it would mail him twice). He writes to the buyer anyway.
    await send(CHRISTMAS_NOTIFY_TO, `The buyer did not get their Black Friday confirmation (${email})`,
      `<p>The order confirmation did not go out to ${esc(email)}. Your mail with the next steps covers it.</p>`
      + (hasGift ? `<p>It had their Skill kit link, so send it to them: ${esc(kitUrl)}</p>` : ''), email);
  }
  return true;
}

// ---- AI Team Challenge (jaycademy.com/duet), 31.12.2026 ----
// Its own product, with its own table (ai_team_enrollments). It must never reach the course
// flow below: there an unknown product becomes a Donna cohort, the buyer gets the Claude Code
// Challenge welcome with that week's dates, and a returning student's row is moved.
// Three routes, like Christmas: metadata on the payment link AND on its PaymentIntent
// (project=ai_team_challenge, group=1 or 2), the link id, the product id.
const TEAM_PROJECT = 'ai_team_challenge';
const TEAM_PLINKS: Record<string, number> = {};          // 'plink_...': 1, 'plink_...': 2
const TEAM_PRODUCTS = new Set<string>([]);               // 'prod_...'
const TEAM_PORTAL_URL = 'https://jaycademy.com/portal/';
const TEAM_WHATSAPP_URL = 'https://chat.whatsapp.com/Kw459iL73jV4zSTSxd18tS';   // Jay's Claude Code group, shared with the challenge
const TEAM_JAY_WHATSAPP = 'https://wa.me/972535576816';
const TEAM_FROM = 'Jay Margaliot, JayCademy <info@jaygptpro.com>';
const TEAM_NOTIFY_TO = 'info@jaygptpro.com';
const TEAM_GROUPS: Record<number, { start: string; days: string; live: string }> = {
  1: { start: 'January 19', days: 'January 19, 20, 21, 25 and 26', live: 'January 28' },
  2: { start: 'February 2', days: 'February 2, 3, 4, 8 and 9', live: 'February 11' },
};
const TEAM_GROUP1_OPENS = Date.parse('2027-01-19T14:00:00Z');   // Day 1, 16:00 in Israel. A later purchase joins Group 2

// Which channel sold it: the link's own metadata, or the start of the reference the sales page adds
// (whatsapp_g1, or kevin_g1_jan9 when Jay gave one person their own link).
function teamSource(session: any): string | null {
  const raw = String(session?.metadata?.source || String(session?.client_reference_id || '').replace(/_g[12](_.*)?$/i, '')).trim().toLowerCase();
  return /^[a-z0-9_-]{1,40}$/.test(raw) ? raw : null;
}

// Who sold it: the name on the buyer's receipt depends on the Stripe account that took the payment.
type Seller = 'JAY GPT PRO LLC' | 'JAYCADEMY INC';
const TEAM_RECEIPT: Record<Seller, string> = {
  'JAY GPT PRO LLC': "it comes from JAY GPT PRO LLC. That's my company. JayCademy is our new name.",
  'JAYCADEMY INC': "it comes from JAYCADEMY INC. That's my company.",
};

function teamWelcomeMail(name: string, group: number | null, seller: Seller): { subject: string; html: string } {
  const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
  const g = group ? TEAM_GROUPS[group] : null;
  const first = String(name || '').trim().split(' ')[0];
  const btn = (url: string, label: string) => `<p><a href="${esc(url)}" style="display:inline-block;background:#FFC64F;color:#0C1F21;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">${label}</a></p>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:560px">`
    + `<p>Hi${first ? ' ' + esc(first) : ''},</p>`
    + `<p>You're in! Welcome to the AI Team Challenge.</p>`
    + (g ? `<p><b>You're in Group ${group}.</b><br>Day 1 to Day 5: ${g.days}.<br>Day 6, together with me: ${g.live}. I'll email you the time before Day 1.</p>`
         : `<p>I'll email you the dates of your group.</p>`)
    + (TEAM_PORTAL_URL
        ? `<p><b>Start with Day 0 today.</b> You set up Claude Duet and meet Ask Jay AI. Sign in with this email address.</p>${btn(TEAM_PORTAL_URL, 'Open my portal')}`
        : `<p><b>What happens next:</b> I'll send your portal link to this email address before Day 1. Day 0 is waiting for you there: you set up Claude Duet and meet Ask Jay AI.</p>`)
    + (TEAM_WHATSAPP_URL ? `<p><b>Join the WhatsApp group.</b> It's my group for everyone who builds with Claude Code and Claude Duet.</p>${btn(TEAM_WHATSAPP_URL, 'Join the WhatsApp group')}` : '')
    + `<p><b>Stuck during the challenge?</b> Ask Jay AI first. Still stuck? <a href="${TEAM_JAY_WHATSAPP}" style="color:#222">Write to me on WhatsApp</a>.</p>`
    + `<p><b>One thing to check now:</b> you need a paid Claude plan with Duet. <a href="https://support.claude.com/en/articles/17631495-get-started-with-claude-duet" style="color:#222">See if it works on your account</a>.</p>`
    + `<p><b>About your receipt:</b> ${TEAM_RECEIPT[seller]}</p>`
    + `<p>Any question, just reply to this email.</p><p>Jay</p></div>`;
  return { subject: g ? `You're in! The AI Team Challenge starts ${g.start}` : `You're in! Welcome to the AI Team Challenge`, html };
}

// A paid checkout on the new account that carries no challenge metadata: nobody was enrolled.
async function mailUnknownSale(session: any): Promise<boolean> {
  const esc = (v: unknown) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' } as Record<string, string>)[c]);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { 'Authorization': `Bearer ${Deno.env.get('RESEND_API_KEY') || ''}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: TEAM_FROM, to: [TEAM_NOTIFY_TO], subject: 'A JayCademy payment was not recognized: enroll the buyer by hand',
        html: `<p>${esc(session?.customer_details?.name)} (${esc(session?.customer_details?.email || session?.customer_email)}) paid ${bfMoney(session)} to JAYCADEMY INC.</p><p>The payment link has no project label, so nobody was enrolled and no welcome mail went out. Payment: ${esc(session?.payment_intent || session?.id)}</p>` }),
    });
    if (!res.ok) console.error('unknown sale notice failed:', res.status, await res.text());
    return res.ok;
  } catch (e) { console.error('unknown sale notice error:', e); return false; }
}

// Saves the purchase, mails the buyer once, then tells Jay. False = answer 500 so Stripe retries.
async function enrollTeamBuyer(supabase: SupabaseClient, session: any, paymentLinkId: string, paidAt: number, seller: Seller): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY') || '';
  if (!key) { console.error('AI Team Challenge: RESEND_API_KEY is not set.'); return false; }
  const paymentId = String(session?.payment_intent || session?.id || '');
  const email = String(session?.customer_details?.email || session?.customer_email || '').trim().toLowerCase();
  const name = String(session?.customer_details?.name || '');
  const n = Number(session?.metadata?.group || TEAM_PLINKS[paymentLinkId] || 0);
  // By the time of the purchase, not of this delivery, so a Stripe retry gives the same answer.
  const late = n === 1 && Number(paidAt || 0) * 1000 >= TEAM_GROUP1_OPENS;
  const group = late ? 2 : TEAM_GROUPS[n] ? n : null;
  const source = teamSource(session);
  const conv = session?.currency_conversion, usd = String(conv?.source_currency || '').toLowerCase() === 'usd' ? conv : null;
  const { error } = await supabase.from('ai_team_enrollments').upsert({
    payment_id: paymentId, email, name, group_no: group,
    // In dollars, also when Stripe showed the buyer their own currency.
    amount_paid: (usd ? usd.amount_total : session?.amount_total) ?? 0, currency: usd ? 'usd' : session?.currency || 'usd', payment_link: paymentLinkId || null,
    source, checkout_ref: String(session?.client_reference_id || '') || null,
  }, { onConflict: 'payment_id' });
  if (error) { console.error('ai_team_enrollments save failed:', error); return false; }

  const send = async (to: string, subject: string, html: string, replyTo: string): Promise<boolean> => {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: TEAM_FROM, to: [to], reply_to: replyTo, subject, html }),
      });
      if (!res.ok) console.error('AI Team Challenge mail failed:', res.status, await res.text());
      return res.ok;
    } catch (e) { console.error('AI Team Challenge mail error:', e); return false; }
  };

  // The same atomic claim as claimWelcome: only one caller gets to send.
  const { data: claimed, error: claimErr } = await supabase.from('ai_team_enrollments')
    .update({ welcome_sent_at: new Date().toISOString() }).eq('payment_id', paymentId).is('welcome_sent_at', null).select('payment_id');
  if (claimErr) { console.error('ai_team_enrollments claim failed:', claimErr); return false; }
  if (!Array.isArray(claimed) || !claimed.length) return true;   // a Stripe retry, already handled
  if (email) {
    const mail = teamWelcomeMail(name, group, seller);
    if (!(await send(email, mail.subject, mail.html, TEAM_NOTIFY_TO))) {
      await supabase.from('ai_team_enrollments').update({ welcome_sent_at: null }).eq('payment_id', paymentId);
      return false;
    }
  }
  const esc = (v: string) => v.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' } as Record<string, string>)[c]);
  const todo = [!email && 'No email on the payment: find the buyer in Stripe and write to them.', !group && 'The group is unknown: ask the buyer.', late && 'They bought a Group 1 link after Day 1 opened, so they are in Group 2.'].filter(Boolean).join(' ');
  await send(TEAM_NOTIFY_TO, `New AI Team Challenge student: ${name || email}${group ? `, Group ${group}` : ''}`,
    `<p>${esc(name)} (${esc(email)})<br>${group ? `Group ${group}` : 'Group unknown'}<br>Came from: ${source || 'unknown'}<br>${bfMoney(session)}${seller === 'JAYCADEMY INC' ? ', paid to JAYCADEMY INC' : ''}</p><p>${todo || 'The welcome mail went out. Nothing to do.'}</p>`, email || TEAM_NOTIFY_TO);
  return true;
}

// N monthly payments, then stop: turn the plan's subscription into a schedule whose one phase
// ends N billing months after it started, and cancels there. That boundary is when invoice N+1
// would be made, so no extra invoice and no proration (the same shape as the Wonka 3-payment
// plan's schedule, which completed cleanly). Safe to run again on a Stripe retry: a schedule
// that already ends and cancels is left alone. Never throws; the note goes into Jay's mail.
function addMonthsUTC(unix: number, n: number): number {
  const d = new Date(unix * 1000);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();   // days in the target month
  return Date.UTC(y, m, Math.min(d.getUTCDate(), dim), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()) / 1000;
}
async function endBfPlanAfter(subId: string, payments: number): Promise<{ ok: boolean; note: string }> {
  const fix = 'NOT SET. In Stripe, open the subscription and make it end after ' + payments + ' payments, or it keeps charging.';
  if (!stripeKey || !subId) return { ok: false, note: `${fix} (no subscription on the session)` };
  const api = async (path: string, form?: Record<string, string>) => {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      method: form ? 'POST' : 'GET',
      headers: { 'Authorization': `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form ? new URLSearchParams(form) : undefined,
    });
    const j = await res.json();
    if (!res.ok) throw new Error(`${path} ${res.status}: ${JSON.stringify(j?.error?.message || j).slice(0, 200)}`);
    return j;
  };
  try {
    const sub = await api(`subscriptions/${subId}`);
    const existing = typeof sub?.schedule === 'string' ? sub.schedule : sub?.schedule?.id;
    let sched = existing ? await api(`subscription_schedules/${existing}`) : await api('subscription_schedules', { from_subscription: subId });
    const ph = sched?.phases?.[0];
    const start = Number(ph?.start_date || 0);
    const price = ph?.items?.[0]?.price;
    const priceId = typeof price === 'string' ? price : price?.id;
    if (!start || !priceId) throw new Error('schedule has no phase to end');
    const end = addMonthsUTC(start, payments);
    const day = new Date(end * 1000).toISOString().slice(0, 10);
    if (!(sched.end_behavior === 'cancel' && Number(ph.end_date) === end && (sched.phases || []).length === 1)) {
      sched = await api(`subscription_schedules/${sched.id}`, {
        end_behavior: 'cancel',
        'phases[0][start_date]': String(start), 'phases[0][end_date]': String(end),
        'phases[0][items][0][price]': priceId, 'phases[0][items][0][quantity]': '1',
        'phases[0][proration_behavior]': 'none',
      });
    }
    return { ok: true, note: `Ends by itself after ${payments} payments (cancels on ${day}).` };
  } catch (e) {
    console.error('bf11 plan end failed:', { subId, error: String(e) });
    return { ok: false, note: `${fix} (${String(e).slice(0, 160)})` };
  }
}

const FALLBACK_PLINK_TO_ROUND: Record<string, string> = {
  'plink_1TRshDRqcDuiISNTcGBCP4yl': 'bina_r1',
  'plink_1TRshHRqcDuiISNT5UgwSDd0': 'bina_r2',
  'plink_1TSgHARqcDuiISNTK0yKXFNQ': 'round4',
  'plink_1TSg6TRqcDuiISNTcj9XcIrf': 'round4',
  'plink_1TSgHFRqcDuiISNT5N0yhhSQ': 'round5',
  'plink_1TSg6YRqcDuiISNTL8bvltkL': 'round5',
  /* Every Wonka link, in CODE, so no Wonka purchase depends on a rounds row.
     The rounds table has exactly two plink columns and Wonka round 1 has three
     live links, so they were competing for a seat: on 1.9 the $497 flat link
     took the discounted column and the Private Tour immediately lost its only
     route whenever the Stripe line-items call failed. A $2,999 buyer waiting on
     a webhook retry is not a trade worth making, and the table was never the
     right place for a fixed fact about a fixed link. */
  'plink_1U1vCERqcDuiISNTjqJvj1P5': 'wonka_r1', // Golden Ticket, $697 less WONKA200
  'plink_1TxmiPRqcDuiISNTKsKrn7Lz': 'wonka_r1', // The Private Tour, $2,999
  'plink_1U8laoRqcDuiISNT1xwjgIAy': 'wonka_r1', // $497 flat, the link Jay hands out now
  'plink_1UAnQfRqcDuiISNTLrxgGeIg': 'wonka_r2', // Golden Ticket R2, $997 less WONKA300
  'plink_1UAnSIRqcDuiISNT7A1vPRac': 'wonka_r2', // $697 flat R2
  'plink_1UDNMERqcDuiISNTF5stng8V': 'wonka_r2', // $497 flat R2, Vault fallback when VAULT500 cannot convert
};
const FALLBACK_PRODUCT_TO_ROUND: Record<string, string> = {
  'prod_UCzffM0SU6fWW5': 'round2',
  'prod_URZEzjLnIA9yPX': 'round4',
  'prod_URZEKiFdSoJTO6': 'round5',
  'prod_UQk3t4u4M4ktwO': 'bina_r1',
  'prod_UQk4gu2czKqQ6y': 'bina_r2',
  // Wonka. The Golden Ticket also resolves via the plink on the wonka_r1 row, but the
  // Private Tour had NO second route: its plink is parked in stripe_plink_discounted,
  // and issuing a real discount link would overwrite it and drop those buyers.
  'prod_UxhJATVn8CEfCT': 'wonka_r1', // Golden Ticket, $697 / $497 with WONKA200
  'prod_UxhOUOpgTAGC7q': 'wonka_r1', // The Private Tour, $2,999
  // Round 2 is its OWN product on purpose. Reusing round 1's would have resolved
  // every round 2 buyer to wonka_r1 through this very map, and they would have
  // walked into a cohort that finished before their first day.
  'prod_VB9jlkEBHv4Ddh': 'wonka_r2', // Golden Ticket R2, $997 / $697 with WONKA300
};

// A Wonka purchase must never be silently reassigned to a Donna cohort. Used to
// suppress the evergreen fallthrough below.
// Both a product AND a plink route, deliberately: product ids come from the Stripe
// line-items call, which needs STRIPE_SECRET_KEY and returns [] on any non-2xx. If the
// guard leaned on that alone it would go blind in exactly the failure it exists to catch
// (proven in the harness: with no Stripe key the buyer still landed in a wk_ cohort).
// The plink arrives on the webhook payload itself and needs no API call.
const WONKA_PRODUCTS = new Set([
  'prod_UxhJATVn8CEfCT', 'prod_UxhOUOpgTAGC7q', 'prod_VB9jlkEBHv4Ddh',
  'prod_V6fAKCdkh1T3Ca', // the invite-only 3-payment plan: it is a Wonka seat too
]);
const WONKA_PLINKS = new Set([
  'plink_1U1vCERqcDuiISNTjqJvj1P5', // Golden Ticket, $697 less WONKA200
  'plink_1TxmiPRqcDuiISNTKsKrn7Lz', // The Private Tour
  // Golden Ticket at $497 flat, no coupon. WONKA200 is a fixed $200 USD discount and
  // Stripe cannot express that in a buyer's local currency, so under Adaptive Pricing
  // it silently fails to apply and they are left looking at $697. This link carries
  // the discount in the price instead. Same product, so it resolves either way; it is
  // listed here because the product route goes blind when the Stripe line-items call
  // fails, and that is exactly when a Wonka buyer gets filed into a Donna cohort.
  'plink_1U8laoRqcDuiISNT1xwjgIAy',
  // Round 2, both routes: the $997 link that WONKA300 takes to $697, and a $697
  // flat link with promo codes off for buyers whose local currency cannot express
  // a fixed-USD coupon under Adaptive Pricing.
  'plink_1UAnQfRqcDuiISNTLrxgGeIg',
  'plink_1UAnSIRqcDuiISNT7A1vPRac',
  'plink_1UDNMERqcDuiISNTF5stng8V', // round 2 $497 flat (Vault fallback), was missing here
  'plink_1U6RqpRqcDuiISNTB4MR4CO6', // the 3-payment plan
]);
function isWonkaRound(round: string): boolean {
  return !!round && round.startsWith('wonka');
}

function isBinaRound(canonical: string): boolean {
  return canonical.startsWith('bina_');
}
function canonicalToShort(canonical: string): string {
  if (canonical === 'round4') return 'r4';
  if (canonical === 'round5') return 'r5';
  if (canonical === 'bina_r1') return 'r1';
  if (canonical === 'bina_r2') return 'r2';
  return '';
}
function canonicalToAllowedEmailsRound(canonical: string): string {
  if (canonical === 'bina_r1') return 'round1';
  if (canonical === 'bina_r2') return 'round2';
  return canonical;
}
function couponFromAmount(amountPaid: number): string {
  if (amountPaid === 19700) return 'EARLYBIRD200';
  if (amountPaid === 24700) return 'LAUNCH';
  if (amountPaid <= 200) return 'TEST';
  return 'FULL_PRICE';
}

// ---- Evergreen date helpers (mirror ensure-cohort-rounds) ----
function nyDateStr(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  let y = '', m = '', d = '';
  parts.forEach(p => { if (p.type === 'year') y = p.value; if (p.type === 'month') m = p.value; if (p.type === 'day') d = p.value; });
  return `${y}-${m}-${d}`;
}
function ymd(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
// Upcoming Monday. If today is Monday, roll to next week (today's cohort already started at 2pm NY).
function upcomingMonday(fromDateStr: string): Date {
  const d = new Date(fromDateStr + 'T00:00:00Z');
  const dow = d.getUTCDay();
  let add = (1 - dow + 7) % 7;
  if (add === 0) add = 7;
  return new Date(d.getTime() + add * 86400000);
}
function datesDisplay(monday: Date, friday: Date): string {
  const mMon = MONTHS[monday.getUTCMonth()];
  const mFri = MONTHS[friday.getUTCMonth()];
  const year = friday.getUTCFullYear();
  if (monday.getUTCMonth() === friday.getUTCMonth()) {
    return `${mMon} ${monday.getUTCDate()}-${friday.getUTCDate()}, ${year}`;
  }
  return `${mMon} ${monday.getUTCDate()} - ${mFri} ${friday.getUTCDate()}, ${year}`;
}
// Resolve (and defensively create) the wk_ round for the buyer: the upcoming Monday cohort.
async function ensureEvergreenRound(supabase: SupabaseClient): Promise<string> {
  const today = nyDateStr();
  const monday = upcomingMonday(today);
  const friday = new Date(monday.getTime() + 4 * 86400000);
  const startStr = ymd(monday);
  const id = `wk_${startStr.replace(/-/g, '_')}`;
  const row = {
    id,
    name: `Claude Code Challenge (week of ${MONTHS[monday.getUTCMonth()]} ${monday.getUTCDate()})`,
    start_date: startStr,
    end_date: ymd(friday),
    language: 'en',
    status: 'upcoming',
    whatsapp_link: EVERGREEN_WA,
    welcome_dates_display: datesDisplay(monday, friday),
    stripe_product_id: EVERGREEN_PRODUCT,
    portal_url: EVERGREEN_PORTAL,
    notes: 'Auto-created evergreen weekly cohort (webhook)',
  };
  const { error } = await supabase.from('rounds').upsert(row, { onConflict: 'id', ignoreDuplicates: true });
  if (error) console.error('ensureEvergreenRound upsert error:', error);
  return id;
}

/* Wonka is EVERGREEN from 12.10.2026 (Jay, 5.10): a cohort starts every Monday and EVERY
   Wonka purchase, through any Wonka link or product, joins the coming Monday's cohort. The
   fixed rounds (wonka_r1, wonka_r2) are finished, so a buyer resolved to one of them would
   walk into a cohort that has already ended and get none of its emails.
   The id starts with 'wonka' so isWonkaRound() protects the buyer everywhere, and never
   with 'wk_', which is Donna's evergreen prefix and would route the Donna welcome.
   The date rule (Sunday 23:59 New York joins tomorrow, Monday joins next week) and the
   ten lesson days both come from cohort-calendar.js. No plink columns on the row: the
   blind roundFromPlink lookup would otherwise return whichever cohort it met first. */
const WONKA_WA = 'https://chat.whatsapp.com/CLWGlcWYIeK2kyJAG2oSkU';   // one group for every round
const WONKA_PORTAL = 'https://jaygptpro.com/wonka-bootcamp/';
const WONKA_EVERGREEN_PRODUCT = 'prod_UxhJATVn8CEfCT';                    // the generic Golden Ticket
/* `at` is when the buyer PAID (the Stripe event's own timestamp), never when this runs:
   a Sunday 23:59 purchase whose welcome failed is retried after midnight, and must
   still join that Monday. Throws if the row cannot be written, so the handler answers
   500 and Stripe retries: the row is what names the Wonka welcome and its dates. */
async function ensureWonkaRound(supabase: SupabaseClient, at: Date): Promise<string> {
  const start: string = WonkaCalendar.nextCohortStart(at);
  const days: string[] = WonkaCalendar.days(start);
  const id: string = WonkaCalendar.cohortId(start);
  const [, m, d] = start.split('-').map(Number);
  const row = {
    id,
    name: `Wonka Creative Bootcamp . week of ${MONTHS[m - 1]} ${d}`,
    start_date: days[0],                 // the Tuesday when a holiday takes the Monday; the id keeps the Monday
    end_date: days[days.length - 1],
    language: 'en',
    status: 'upcoming',
    currency: 'usd',
    whatsapp_link: WONKA_WA,
    welcome_dates_display: WonkaCalendar.display(start),
    stripe_product_id: WONKA_EVERGREEN_PRODUCT,
    portal_url: WONKA_PORTAL,
    welcome_email_fn_slug: 'send-welcome-wonka',
    notes: `Auto-created Wonka evergreen cohort (webhook). Lesson days: ${days.join(', ')}.`,
  };
  const { error } = await supabase.from('rounds').upsert(row, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw new Error(`ensureWonkaRound upsert failed for ${id}: ${error.message || error}`);
  return id;
}

// Every product in the checkout session, in order. A cross-sell means a session can
// carry more than one, so the single-product helper below picks the first that is NOT
// an add-on: an add-on must never decide which round the buyer belongs to.
async function fetchSessionProductIds(sessionId: string): Promise<string[]> {
  if (!sessionId || !stripeKey) return [];
  try {
    const url = `https://api.stripe.com/v1/checkout/sessions/${sessionId}/line_items?limit=10&expand[]=data.price.product`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${stripeKey}` } });
    if (!res.ok) { console.error('fetchSessionProductIds failed:', res.status, await res.text()); return []; }
    const json = await res.json();
    const out: string[] = [];
    for (const item of (json?.data || [])) {
      const product = item?.price?.product;
      if (typeof product === 'string') out.push(product);
      else if (product && typeof product === 'object' && product.id) out.push(product.id);
    }
    return out;
  } catch (e) { console.error('fetchSessionProductIds error:', e); return []; }
}

async function fetchSessionProductId(sessionId: string): Promise<string | null> {
  const ids = await fetchSessionProductIds(sessionId);
  return ids.find(id => !ADDON_PRODUCTS.has(id)) || ids[0] || null;
}

async function roundFromPlink(supabase: SupabaseClient, plinkId: string): Promise<string | null> {
  if (!plinkId) return null;
  try {
    const { data, error } = await supabase
      .from('rounds')
      .select('id')
      .or(`stripe_plink_full_price.eq.${plinkId},stripe_plink_discounted.eq.${plinkId}`)
      .limit(1)
      .maybeSingle();
    if (!error && data?.id) return data.id;
  } catch (e) { console.error('roundFromPlink exception:', e); }
  return FALLBACK_PLINK_TO_ROUND[plinkId] || null;
}

async function roundFromProduct(supabase: SupabaseClient, productId: string): Promise<string | null> {
  if (!productId) return null;
  try {
    const { data, error } = await supabase
      .from('rounds')
      .select('id')
      .eq('stripe_product_id', productId)
      .limit(1)
      .maybeSingle();
    if (!error && data?.id) return data.id;
  } catch (e) { console.error('roundFromProduct exception:', e); }
  return FALLBACK_PRODUCT_TO_ROUND[productId] || null;
}

// ===========================================================================
// THE INVARIANT, and why every access bug so far has been the same bug.
//
// There are two disagreeing models of "who is this customer":
//   WRITE side (this webhook, service key): the customer is the address that paid,
//     and it can read and write any row in the table.
//   READ side (both portals, the user's own JWT): RLS policy is
//     "Users can check their own email" -> auth.jwt() ->> 'email' = email.
//     The customer can ONLY ever read the single row matching the Google address
//     they signed in with. It cannot read a second row. Ever.
//
// So the invariant is: EVERY ADDRESS A CUSTOMER MIGHT SIGN IN WITH MUST HAVE A ROW
// THAT IS INDEPENDENTLY VALID. Any design that needs a second row at gate time is
// already broken, it just fails silently, and it fails as "no ticket found", which
// is the worst sentence this system can show a person who just paid.
//
// `primary_email` links rows into one human. Granting access to only the paying row
// leaves the other addresses of that same human on their old product. That is what
// locked Steve Chu and Kim out on launch night with correct-looking data everywhere.
// So a purchase upgrades the WHOLE cluster, not just the row that paid.
// ===========================================================================
async function identityCluster(supabase: SupabaseClient, email: string): Promise<string[]> {
  const lower = email.toLowerCase();
  const set = new Set<string>([lower]);
  try {
    // the row this address points at, if it is an alias
    const { data: mine } = await supabase
      .from('allowed_emails').select('primary_email').eq('email', lower).maybeSingle();
    if (mine?.primary_email) set.add(String(mine.primary_email).toLowerCase());
    // every row pointing at anything already in the set. The table is small and this
    // runs once per purchase, so a scan of the alias rows is the cheap, exact option:
    // an .in() filter would miss a primary_email stored with different casing.
    const { data: pointers } = await supabase
      .from('allowed_emails').select('email, primary_email').not('primary_email', 'is', null);
    for (const r of pointers || []) {
      const target = String(r.primary_email || '').toLowerCase();
      if (set.has(target)) set.add(String(r.email).toLowerCase());
    }
  } catch (e) { console.error('identityCluster exception, falling back to the paying row alone:', e); }
  return [...set];
}

// Move one row of the cluster onto the Wonka round without taking away what it
// already had. Never touches welcome_email_sent_at: that column is the atomic
// welcome claim and belongs to the paying row alone.
async function claimRowForRound(
  supabase: SupabaseClient, email: string, round: string, alsoGrantDonna: boolean,
): Promise<{ ok: boolean; before?: string }> {
  const lower = email.toLowerCase();
  const { data: existing, error: readErr } = await supabase
    .from('allowed_emails').select('round, addon_donna').eq('email', lower).maybeSingle();
  if (readErr) { console.error('cluster read failed:', lower, readErr); return { ok: false }; }
  if (!existing) return { ok: true };            // nothing to repair
  if (existing.round === round && (!alsoGrantDonna || existing.addon_donna)) return { ok: true, before: existing.round };
  const prior = String(existing.round || '');
  const hadDonna = !!prior && !isWonkaRound(prior) && prior !== 'unknown';
  const patch: Record<string, unknown> = { round };
  if (hadDonna || alsoGrantDonna || existing.addon_donna) patch.addon_donna = true;
  const { error } = await supabase.from('allowed_emails').update(patch).eq('email', lower);
  if (error) { console.error('cluster write failed:', lower, error); return { ok: false }; }
  return { ok: true, before: prior };
}

// Does this HUMAN have Donna, anywhere in their cluster?
//
// The entitlement belongs to the person, not to one row. claimRowForRound can only
// see the row in front of it, and a row parked on 'unknown' looks identical to a row
// that never bought anything, so it dropped Donna from the very address the customer
// signs in with. Izzy Benoliel hit this on 24.8.2026: he bought Donna in April on an
// Outlook address, had his Gmail linked so he could sign in at all, and the Gmail row
// sat on 'unknown'. Buying Wonka moved that row to wonka_r1 and took his Donna away.
//
// This still never invents access. It needs a real Donna round or an addon_donna
// already set somewhere in the cluster; a cluster that is all 'unknown' answers no.
//
// Reads one row at a time rather than an .in() filter, reusing the exact query shape
// claimRowForRound already runs in production. Clusters hold one to three addresses
// and this runs once per purchase.
async function clusterHasDonna(supabase: SupabaseClient, cluster: string[]): Promise<boolean> {
  for (const addr of cluster) {
    const { data, error } = await supabase
      .from('allowed_emails').select('round, addon_donna').eq('email', addr.toLowerCase()).maybeSingle();
    if (error) { console.error('cluster donna read failed:', addr, error); continue; }
    if (!data) continue;
    if (data.addon_donna) return true;
    const round = String(data.round || '');
    if (round && !isWonkaRound(round) && round !== 'unknown') return true;
  }
  return false;
}

// Refunds decide access PER PRODUCT, not per person.
//
// This used to ask "does this human have any non-refunded payment at all", which is
// the wrong question when one address buys two products. A Donna alum who bought the
// $697 Golden Ticket and refunded it inside the 48 hour window still had their old
// $97 Donna payment on file, so the "restore" branch ran and they kept their Wonka
// row: fully refunded, walks into the bootcamp on 1 September for free. The reverse
// held too, so a Wonka refund could revoke somebody's Donna access.
//
// `roundHint` is the round of the payment that just changed. When it is known, only
// payments for that same product are counted. Without it the old whole-person
// behaviour stands, which is right for a plain single-product customer.
function sameProduct(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = String(a || ''), y = String(b || '');
  if (!x || !y) return false;
  if (isWonkaRound(x) && isWonkaRound(y)) return true;
  if (isWonkaRound(x) !== isWonkaRound(y)) return false;
  return true;   // both Donna: any Donna payment keeps Donna access alive
}

async function reconcileAccessFor(supabase: SupabaseClient, email: string, roundHint?: string | null) {
  if (!email) return;
  const lower = email.toLowerCase();
  const { data: allPayments } = await supabase
    .from('stripe_customers')
    .select('id, amount_paid, refunded, coupon_used, round')
    .eq('email', lower);
  const payments = (allPayments || []);
  const scoped = roundHint ? payments.filter(p => sameProduct(p.round, roundHint)) : payments;
  // A refunded Wonka ticket with no other Wonka payment revokes; a still-live Donna
  // payment must not rescue it. If the hint matched nothing, fall back to the whole
  // person rather than revoking on an empty set.
  const pool = scoped.length ? scoped : payments;
  // 'TEST' is an amount label, not a statement about the customer, so it cannot on its
  // own prove somebody has not paid. It stays excluded, but see the note at
  // couponFromAmount: a genuine near-free comp is no longer auto-revoked.
  const hasActive = pool.some(p => !p.refunded && (p.coupon_used || '').toUpperCase() !== 'TEST');
  if (hasActive) {
    // Only ever clears an AUTOMATIC revocation. A revocation written by hand carries a
    // human reason, and a later webhook must not quietly undo it.
    await supabase.from('allowed_emails')
      .update({ access_revoked_at: null, access_revoked_reason: null })
      .eq('email', lower).not('access_revoked_at', 'is', null)
      .eq('access_revoked_reason', 'Stripe refund (auto)');
  } else if (pool.length) {
    await supabase.from('allowed_emails').update({ access_revoked_at: new Date().toISOString(), access_revoked_reason: 'Stripe refund (auto)' }).eq('email', lower).is('access_revoked_at', null);
  }
}

async function upgradeAllowedEmailRound(supabase: SupabaseClient, email: string, round: string) {
  if (!email || !round || round === 'unknown') return;
  const lower = email.toLowerCase();
  await supabase.from('allowed_emails').update({ round }).eq('email', lower).or('round.is.null,round.eq.unknown');
}

// Identity lookups in this file use .eq on a lowercased address, never .ilike. In
// PostgREST, ilike treats `_` and `%` in the VALUE as wildcards, so a customer whose
// address contains an underscore matches every address differing by one character at
// that spot. These are UPDATEs: a collision would move a stranger's row to another
// product, steal their welcome claim, or revoke their access. Six addresses in the
// table contain an underscore today. Every write path stores lowercase, so .eq is
// exact and strictly safer. The portal has escaped this since day one.
//
// CRITICAL DEDUP: claim the welcome by atomically setting welcome_email_sent_at IF still NULL.
// Returns true if THIS caller may proceed to send. Returns false if another caller already claimed.
// Used to prevent duplicate welcome emails when both payment_intent.succeeded AND
// checkout.session.completed events fire for the same payment.
async function claimWelcome(supabase: SupabaseClient, email: string): Promise<boolean> {
  if (!email) return false;
  const lower = email.toLowerCase();
  const { data } = await supabase
    .from('allowed_emails')
    .update({ welcome_email_sent_at: new Date().toISOString() })
    .eq('email', lower)
    .is('welcome_email_sent_at', null)
    .select('email');
  return Array.isArray(data) && data.length > 0;
}

// These three used to return void and swallow everything, so a Resend 502 on a Donna
// purchase looked identical to a success: the claim stayed stamped, the handler
// returned 200, Stripe never retried, and the buyer simply never heard from us. Only
// the Wonka path checked its result. They now report, and every caller releases the
// claim and answers 500 so Stripe retries and the failure shows red on the dashboard.
async function postWelcome(url: string, label: string, body: Record<string, unknown>): Promise<boolean> {
  if (!formSecret) { console.error(`${label}: EDGE_SHARED_SECRET missing, cannot send`); return false; }
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-form-secret': formSecret }, body: JSON.stringify(body) });
    const detail = await res.json().catch(() => ({}));
    console.log(`${label} status:`, res.status, JSON.stringify(detail));
    return res.ok;
  } catch (e) { console.error(`${label} call failed:`, e); return false; }
}
async function sendWelcomeEmailAsync(email: string): Promise<boolean> {
  if (!email) return false;
  return await postWelcome(SEND_WELCOME_URL, 'send-welcome-email', { email });
}
async function sendWelcomeBinaAsync(email: string, round: string): Promise<boolean> {
  if (!email) return false;
  return await postWelcome(SEND_WELCOME_BINA_URL, 'send-welcome-bina', { email, round });
}
async function sendWelcomeEnglishAsync(email: string, round: string): Promise<boolean> {
  if (!email) return false;
  return await postWelcome(SEND_WELCOME_ENGLISH_URL, 'send-welcome-english', { email, round });
}
// The $250 cross-sell. The session id is passed so the callee can prove the purchase
// against Stripe's own line items rather than trusting a flag or trusting us.
async function sendDonnaAddonAsync(email: string, sessionId: string): Promise<boolean> {
  if (!email || !sessionId) return false;
  return await postWelcome(SEND_DONNA_ADDON_URL, 'send-welcome-donna-addon', { email, sessionId });
}

// A round row may name its own welcome function in `welcome_email_fn_slug`.
// This is how a NON-Donna product (Wonka, and whatever comes after it) gets the
// right welcome without another hardcoded branch in here. Returns '' when the
// round has no slug, which keeps every existing round on its current path.
const UNKNOWN_SLUG = '__lookup_failed__';
async function welcomeFnSlugFor(supabase: SupabaseClient, canonical: string): Promise<string> {
  if (!canonical || canonical === 'unknown') return '';
  try {
    const { data, error } = await supabase
      .from('rounds')
      .select('welcome_email_fn_slug')
      .eq('id', canonical)
      .maybeSingle();
    if (!error && data?.welcome_email_fn_slug) return String(data.welcome_email_fn_slug);
    if (error) {
      // A transient read failure used to return '' here, and '' routes to the legacy
      // Donna welcome. That would send Donna copy, Donna dates and the Donna WhatsApp
      // group to a $697 or $2,999 Wonka buyer, with the claim already stamped so the
      // correct mail could never follow. Say "unknown" instead, and let the caller
      // refuse rather than guess.
      console.error('welcomeFnSlugFor read failed for round', canonical, error);
      return UNKNOWN_SLUG;
    }
  } catch (e) {
    console.error('welcomeFnSlugFor exception:', e);
    return UNKNOWN_SLUG;
  }
  return '';
}

// Returns true only when the welcome actually went out. The caller uses this to decide
// whether to release the welcome claim and fail the webhook so Stripe retries. Every
// early return here is a path where the buyer gets NO email, so each must report false.
async function sendWelcomeBySlugAsync(slug: string, email: string, round: string): Promise<boolean> {
  if (!email || !slug) return false;
  if (!formSecret) { console.error('EDGE_SHARED_SECRET is not set: cannot call the welcome function.'); return false; }
  // Guard the slug: it becomes a URL path segment.
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) { console.error('Refusing suspicious welcome slug:', slug); return false; }
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/${slug}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-form-secret': formSecret }, body: JSON.stringify({ email, round }) });
    const detail = await res.json().catch(() => ({}));
    console.log(`${slug} status:`, res.status, JSON.stringify(detail));
    return res.ok;
  } catch (e) { console.error(`${slug} call failed:`, e); return false; }
}

// Undo a welcome claim so a retry can send it. Used when the send did not happen.
async function releaseWelcomeClaim(supabase: SupabaseClient, email: string) {
  if (!email) return;
  await supabase.from('allowed_emails').update({ welcome_email_sent_at: null }).eq('email', email.toLowerCase());
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  try {
    // Read the body as TEXT: the signature is computed over the raw bytes, so parsing first
    // would make verification impossible.
    const raw = await req.text();
    let event: any;
    let seller: Seller = 'JAY GPT PRO LLC';
    if (webhookSecret && stripeForSig) {
      const sig = req.headers.get('stripe-signature');
      if (!sig) return new Response(JSON.stringify({ error: 'missing stripe-signature' }), { status: 400 });
      try {
        event = await stripeForSig.webhooks.constructEventAsync(raw, sig, webhookSecret, undefined, cryptoProvider);
      } catch (e) {
        try {
          if (!webhookSecretNew) throw e;
          event = await stripeForSig.webhooks.constructEventAsync(raw, sig, webhookSecretNew, undefined, cryptoProvider);
          seller = 'JAYCADEMY INC';
        } catch (e2) {
          console.error('Stripe signature verification FAILED:', String(e2));
          return new Response(JSON.stringify({ error: 'bad signature' }), { status: 400 });
        }
      }
    } else {
      console.warn('STRIPE_WEBHOOK_SECRET is not set: accepting this webhook UNVERIFIED. Anyone who knows this URL can forge a purchase. Set the secret.');
      event = JSON.parse(raw);
    }
    const supabase = createClient(supabaseUrl, supabaseKey);

    // The new account sells only the AI Team Challenge. Nothing else from it may reach the course
    // flow below: an unknown product there becomes a Donna cohort, and the line-items lookup uses
    // the old account's key. A paid checkout without the challenge's metadata goes to Jay by mail.
    if (seller === 'JAYCADEMY INC') {
      const o = event.data?.object || {};
      const isCheckout = event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded';
      // A full refund whose charge lost its label (set on the link, but not on the payment) still closes the seat.
      if (event.type === 'charge.refunded' && o.refunded === true && String(o.metadata?.project || '') !== TEAM_PROJECT) {
        const { error } = await supabase.from('ai_team_enrollments').update({ refunded_at: new Date().toISOString() }).eq('payment_id', o.payment_intent || o.id);
        if (error) { console.error('ai_team_enrollments refund failed:', error); return new Response(JSON.stringify({ error: 'ai team refund failed' }), { status: 500 }); }
      }
      // A dispute has no project label. Its branch finds the seat by payment id, so it may go on.
      if (String(o.metadata?.project || '') !== TEAM_PROJECT && !event.type.startsWith('charge.dispute.')) {
        if (isCheckout && String(o.payment_status || 'paid') === 'paid' && !(await mailUnknownSale(o))) {
          return new Response(JSON.stringify({ error: 'unknown sale, notice failed' }), { status: 500 });
        }
        return new Response(JSON.stringify({ received: true, skipped: 'new account, not the challenge' }), { headers: { 'Content-Type': 'application/json' } });
      }
    }

    if (event.type === 'charge.refunded') {
      const charge = event.data.object;
      // A Christmas video refund has no row here (the purchase was skipped), so the branch
      // below would write a refunded row and reconcile on it alone: a student who holds a
      // course another way (Cardcom, added by hand) would lose it over a $99 video refund.
      // A Charge carries the metadata of the PaymentIntent that created it.
      if (String(charge?.metadata?.project || '') === CHRISTMAS_PROJECT) {
        console.log('Christmas video refund, not a course. Nothing to revoke.', { charge: charge.id });
        return new Response(JSON.stringify({ received: true, skipped: CHRISTMAS_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
      }
      // The same for Black Friday: nothing was granted from it here (Jay enrols by hand), so nothing is taken away.
      if (String(charge?.metadata?.project || '') === BF_PROJECT) {
        console.log('Black Friday refund. Jay delivers these by hand, nothing to revoke here.', { charge: charge.id });
        return new Response(JSON.stringify({ received: true, skipped: BF_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
      }
      // The AI Team Challenge keeps its own table. Mark it there and touch no other course.
      if (String(charge?.metadata?.project || '') === TEAM_PROJECT) {
        // Only a full refund closes the portal. A partial one changes nothing, also when it arrives late.
        const { data: teamRows, error: teamErr } = charge.refunded === true
          ? await supabase.from('ai_team_enrollments').update({ refunded_at: new Date().toISOString() }).eq('payment_id', charge.payment_intent || charge.id).select('payment_id')
          : { data: null, error: null };
        // No row yet: the purchase itself is still being retried. Ask Stripe to send the refund again.
        if (teamErr || (teamRows && !teamRows.length)) { console.error('ai_team_enrollments refund failed:', teamErr); return new Response(JSON.stringify({ error: 'ai team refund failed' }), { status: 500 }); }
        return new Response(JSON.stringify({ received: true, type: 'refund', project: TEAM_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
      }
      const paymentId = charge.payment_intent || charge.id;
      const refundedAmount = charge.amount_refunded || 0;
      const fullyRefunded = charge.refunded === true;
      const reason = charge.refunds?.data?.[0]?.reason || null;
      const refundedAt = charge.refunds?.data?.[0]?.created ? new Date(charge.refunds.data[0].created * 1000).toISOString() : new Date().toISOString();
      const email = (charge.billing_details?.email || charge.receipt_email || '').toLowerCase();
      const currency = (charge.currency || '').toLowerCase();
      // Match on the PAYMENT, never on the customer. The old query also accepted
      // `stripe_customer_id.eq.<cus_...>` with limit(1) and no ordering, so a repeat
      // buyer's refund could be stamped onto whichever of their payments PostgREST
      // happened to return: the refunded purchase kept reading refunded:false, access
      // was never revoked, and the revenue numbers were wrong in both directions.
      const { data: existing } = await supabase.from('stripe_customers')
        .select('id, amount_paid, email, round').eq('id', paymentId).limit(1);
      if (existing && existing.length > 0) {
        const row = existing[0];
        await supabase.from('stripe_customers').update({ refunded: fullyRefunded, refund_amount: refundedAmount, refunded_at: refundedAt, refund_reason: reason }).eq('id', row.id);
        await reconcileAccessFor(supabase, row.email || email, row.round);
      } else {
        await supabase.from('stripe_customers').upsert({ id: paymentId, email, name: charge.billing_details?.name || '', country: charge.billing_details?.address?.country || '', phone: charge.billing_details?.phone || null, amount_paid: charge.amount || 0, currency: charge.currency || 'usd', coupon_used: couponFromAmount(charge.amount || 0), payment_date: new Date(charge.created * 1000).toISOString(), stripe_customer_id: charge.customer || '', refunded: fullyRefunded, refund_amount: refundedAmount, refunded_at: refundedAt, refund_reason: reason }, { onConflict: 'id' });
        await reconcileAccessFor(supabase, email);
      }
      return new Response(JSON.stringify({ received: true, type: 'refund' }), { headers: { 'Content-Type': 'application/json' } });
    }

    // Chargebacks. These used to fall through to {received:true, skipped}, so a
    // customer who disputed a charge kept full access for ever and a dispute Jay won
    // restored nothing. Access is pulled when the money actually leaves the account,
    // not when the dispute opens: an open dispute is an accusation, and plenty are
    // withdrawn or won.
    if (event.type === 'charge.dispute.created' || event.type === 'charge.dispute.closed' || event.type === 'charge.dispute.funds_withdrawn' || event.type === 'charge.dispute.funds_reinstated') {
      const dispute = event.data.object;
      const paymentId = dispute.payment_intent || dispute.charge;
      const status = String(dispute.status || '');
      const lost = event.type === 'charge.dispute.funds_withdrawn' || status === 'lost';
      const won = event.type === 'charge.dispute.funds_reinstated' || status === 'won' || status === 'warning_closed';
      if (paymentId) {
        const { data: row } = await supabase.from('stripe_customers')
          .select('email, round, amount_paid').eq('id', paymentId).maybeSingle();
        if (lost) {
          await supabase.from('stripe_customers').update({ refunded: true, refund_amount: row?.amount_paid ?? (dispute.amount || 0), refunded_at: new Date().toISOString(), refund_reason: `chargeback (${status || event.type})` }).eq('id', paymentId);
        } else if (won) {
          await supabase.from('stripe_customers').update({ refunded: false, refund_amount: 0, refunded_at: null, refund_reason: `chargeback won (${status})` }).eq('id', paymentId);
        }
        if ((lost || won) && row?.email) await reconcileAccessFor(supabase, row.email, row.round);
        // The AI Team Challenge reads its own table. For every other product this matches no row.
        // An inquiry that closed never took the money, so it reopens nothing: a full refund is one way
        // to close it, and that refund must stay.
        if (lost || (won && status !== 'warning_closed')) {
          const { error: teamErr } = await supabase.from('ai_team_enrollments').update({ refunded_at: lost ? new Date().toISOString() : null }).eq('payment_id', paymentId);
          if (teamErr) { console.error('ai_team_enrollments dispute failed:', teamErr); return new Response(JSON.stringify({ error: 'ai team dispute failed' }), { status: 500 }); }
        }
      }
      console.log('dispute event:', { type: event.type, status, paymentId, lost, won });
      return new Response(JSON.stringify({ received: true, type: 'dispute', lost, won }), { headers: { 'Content-Type': 'application/json' } });
    }

    if (event.type === 'charge.refund.updated' || event.type === 'refund.created' || event.type === 'refund.updated') {
      const refund = event.data.object;
      const paymentId = refund.payment_intent || refund.charge;
      const status = refund.status;
      if (status === 'succeeded' && paymentId) {
        const { data: existing } = await supabase.from('stripe_customers').select('amount_paid, email, refund_amount, currency, round').eq('id', paymentId).maybeSingle();
        // `refund.amount` is THIS refund; the column holds the running total. Writing
        // the single amount into it broke both directions: charge.refunded and
        // refund.created both fire for one refund, so a 50% goodwill refund added
        // itself twice and revoked everything; and three genuine partials never
        // accumulated, so a fully refunded customer kept access forever.
        const totalRefunded = Math.max(Number(existing?.refund_amount || 0), 0) + Number(refund.amount || 0);
        const capped = existing?.amount_paid ? Math.min(totalRefunded, existing.amount_paid) : totalRefunded;
        const isFullyRefunded = !!existing && existing.amount_paid > 0 && capped >= existing.amount_paid;
        const { data: row } = await supabase.from('stripe_customers').update({ refunded: isFullyRefunded, refund_amount: capped, refunded_at: refund.created ? new Date(refund.created * 1000).toISOString() : new Date().toISOString(), refund_reason: refund.reason || null }).eq('id', paymentId).select('email, currency, round').maybeSingle();
        if (row?.email) await reconcileAccessFor(supabase, row.email, row.round);
      }
      return new Response(JSON.stringify({ received: true, type: 'refund_event' }), { headers: { 'Content-Type': 'application/json' } });
    }

    // checkout.session.async_payment_succeeded is the same session, arriving when a
    // delayed method (bank transfer, Klarna) finally clears. It has to walk the exact
    // same path, or refusing the 'unpaid' session earlier would strand those buyers.
    const isSessionEvent = event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded';
    if (event.type === 'checkout.session.async_payment_failed') {
      console.warn('Delayed payment failed, nothing was ever granted:', { session: event.data?.object?.id });
      return new Response(JSON.stringify({ received: true, type: 'async_payment_failed' }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (event.type !== 'payment_intent.succeeded' && !isSessionEvent) {
      return new Response(JSON.stringify({ received: true, skipped: event.type }), { headers: { 'Content-Type': 'application/json' } });
    }

    let customerEmail = '', customerName = '', customerPhone = '', country = '', paymentId = '', customerId = '', paymentLinkId = '', sessionId = '';
    let amountPaid = 0, currency = 'usd';

    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object;
      paymentId = pi.id;
      amountPaid = pi.amount;
      currency = pi.currency;
      customerId = pi.customer || '';
      if (pi.charges?.data?.[0]) {
        const charge = pi.charges.data[0];
        customerEmail = charge.billing_details?.email || '';
        customerName = charge.billing_details?.name || '';
        customerPhone = charge.billing_details?.phone || '';
        country = charge.billing_details?.address?.country || '';
      }
      if (!customerEmail) customerEmail = pi.receipt_email || pi.metadata?.email || '';
    } else if (isSessionEvent) {
      const session = event.data.object;
      // Delayed methods (bank transfer, Klarna, Cash App) complete the session while
      // the money is still in flight, with payment_status 'unpaid'. Granting there
      // hands out a $697 ticket on a promise, and there is no handler to take it back
      // when checkout.session.async_payment_failed arrives.
      const payStatus = String(session.payment_status || 'paid');
      if (payStatus !== 'paid' && payStatus !== 'no_payment_required') {
        console.warn('checkout.session.completed with payment_status', payStatus, '. Not granting access yet.', { session: session.id });
        return new Response(JSON.stringify({ received: true, skipped: `payment_status=${payStatus}` }), { headers: { 'Content-Type': 'application/json' } });
      }
      sessionId = session.id;
      paymentId = session.payment_intent || session.id;
      amountPaid = session.amount_total;
      currency = session.currency;
      customerEmail = session.customer_email || session.customer_details?.email || '';
      customerName = session.customer_details?.name || '';
      customerPhone = session.customer_details?.phone || '';
      country = session.customer_details?.address?.country || '';
      customerId = session.customer || '';
      paymentLinkId = session.payment_link || '';
    }

    if (!paymentId) return new Response(JSON.stringify({ error: 'No payment ID found' }), { status: 400 });

    // Black Friday 1+1 (see BF_PROJECT): mails only, never the course flow. Only the session
    // event acts: it carries the buyer and the total. The PaymentIntent event is skipped.
    const bfMeta = event.data?.object?.metadata || {};
    if (String(bfMeta.project || '') === BF_PROJECT) {
      if (isSessionEvent) {
        const items = String(bfMeta.items || '').split(',').filter(Boolean);
        const free = String(bfMeta.free || '').split(',').filter(Boolean);
        console.log('Black Friday order, delivered by hand. Mails only.', { paymentId, items });
        // A payment plan (a Payment Link with metadata payments=N): end it after N, then say so in the mails.
        const payments = Math.floor(Number(bfMeta.payments || 0));
        let extra: BfExtra | undefined;
        if (payments > 1) {
          const so = event.data.object;
          const subId = String(typeof so.subscription === 'string' ? so.subscription : so.subscription?.id || '');
          const end = await endBfPlanAfter(subId, payments);
          const each = bfMoney(so);
          extra = {
            tag: `, payment 1 of ${payments}`,
            jay: [['Payment plan', `${payments} monthly payments of ${each}. ${end.note}`],
                  ['Subscription', subId ? `https://dashboard.stripe.com/subscriptions/${subId}` : 'none on the session']],
            buyer: `This was payment 1 of ${payments}. The other ${payments - 1} are charged once a month, ${each} each, and stop by themselves after the last one.`,
          };
        }
        if (!(await notifyBfOrder(event.data.object, items, free, extra))) return new Response(JSON.stringify({ error: 'bf11 order mail failed' }), { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, skipped: `${BF_PROJECT} ${event.type}` }), { headers: { 'Content-Type': 'application/json' } });
    }

    // AI Team Challenge, routes 1 and 2: the metadata, and the payment link.
    if (String(bfMeta.project || '') === TEAM_PROJECT || (paymentLinkId && TEAM_PLINKS[paymentLinkId])) {
      if (isSessionEvent && !(await enrollTeamBuyer(supabase, event.data.object, paymentLinkId, event.created, seller))) {
        return new Response(JSON.stringify({ error: 'ai team enrollment failed' }), { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, project: TEAM_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
    }

    // Christmas video, routes 1 and 2: the payment link, and the PaymentIntent's metadata.
    const eventMetaProject = String(event.data?.object?.metadata?.project || '');
    if ((paymentLinkId && CHRISTMAS_PLINKS.has(paymentLinkId)) || eventMetaProject === CHRISTMAS_PROJECT) {
      console.log('Christmas video purchase, not a course. Nothing to grant.', { paymentId, paymentLinkId });
      if (isSessionEvent && !(await notifyChristmasOrder(event.data.object, paymentLinkId))) {
        return new Response(JSON.stringify({ error: 'christmas order mail failed' }), { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, skipped: CHRISTMAS_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
    }

    const currencyLower = (currency || '').toLowerCase();
    const couponUsedFromAmount = couponFromAmount(amountPaid);

    // Read the line items ONCE. Needed for two independent things: resolving the round when
    // the payment link did not, and spotting a cross-sell. The add-on check must run even
    // when the round already resolved, which is the normal Wonka case.
    const sessionProductIds = sessionId ? await fetchSessionProductIds(sessionId) : [];
    // Christmas video, route 3: the product, for a payment link nobody listed above.
    if (sessionProductIds.some(id => CHRISTMAS_PRODUCTS.has(id))) {
      console.log('Christmas video purchase (by product), not a course. Nothing to grant.', { paymentId, paymentLinkId, sessionProductIds });
      if (isSessionEvent && !(await notifyChristmasOrder(event.data.object, paymentLinkId))) {
        return new Response(JSON.stringify({ error: 'christmas order mail failed' }), { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, skipped: CHRISTMAS_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
    }
    // AI Team Challenge, route 3: the product, for a payment link without metadata.
    if (sessionProductIds.some(id => TEAM_PRODUCTS.has(id))) {
      if (isSessionEvent && !(await enrollTeamBuyer(supabase, event.data.object, paymentLinkId, event.created, seller))) {
        return new Response(JSON.stringify({ error: 'ai team enrollment failed' }), { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, project: TEAM_PROJECT }), { headers: { 'Content-Type': 'application/json' } });
    }
    let tookDonnaAddon = sessionProductIds.includes(DONNA_ADDON_PRODUCT);
    // No key means no line items, so fall back to the total. USD only: the Bina
    // side prices in ILS and has no cross-sell, and matching across currencies
    // would be a coincidence waiting to happen.
    if (!tookDonnaAddon && !stripeKey && currencyLower === 'usd' && DONNA_ADDON_TOTALS_USD.has(amountPaid)) {
      tookDonnaAddon = true;
      console.warn(`Donna add-on inferred from total ${amountPaid} because STRIPE_SECRET_KEY is not set. Set the key to read line items properly.`);
    }

    let canonicalRound: string | null = null;
    // Wonka first, before any lookup that could land on a finished round. Either route
    // is enough: the plink needs no API call, the product survives a link nobody listed.
    // A known Donna evergreen link is never Wonka, whatever the line items say.
    const isWonkaPurchase = !(paymentLinkId && EVERGREEN_PLINKS.has(paymentLinkId))
      && (sessionProductIds.some(id => WONKA_PRODUCTS.has(id))
        || (!!paymentLinkId && WONKA_PLINKS.has(paymentLinkId)));
    if (isWonkaPurchase) {
      const paidAt = new Date(typeof event.created === 'number' ? event.created * 1000 : Date.now());
      canonicalRound = await ensureWonkaRound(supabase, paidAt);
    }
    if (!canonicalRound && paymentLinkId) canonicalRound = await roundFromPlink(supabase, paymentLinkId);
    // Known evergreen plinks resolve directly, no STRIPE_SECRET_KEY needed.
    if (!canonicalRound && paymentLinkId && EVERGREEN_PLINKS.has(paymentLinkId)) {
      canonicalRound = await ensureEvergreenRound(supabase);
    }
    if (!canonicalRound && sessionProductIds.length) {
      const productId = sessionProductIds.find(id => !ADDON_PRODUCTS.has(id)) || null;
      if (productId === EVERGREEN_PRODUCT) {
        // Evergreen: assign to the upcoming Monday cohort (create the row if it doesn't exist yet).
        canonicalRound = await ensureEvergreenRound(supabase);
      } else if (productId) {
        canonicalRound = await roundFromProduct(supabase, productId);
      }
    }

    const isBina = canonicalRound ? isBinaRound(canonicalRound) : (currencyLower === 'ils');
    const couponUsed = isBina ? 'BINA300' : couponUsedFromAmount;

    // `payment_intent.succeeded` carries no payment_link and, on current Stripe API
    // versions, no `charges` array either (it is `latest_charge`), and a Checkout PI
    // has receipt_email null. So that event resolves an EMPTY email and a null round.
    // Stripe does not guarantee it arrives before checkout.session.completed, and any
    // retry lands after it, so the upsert used to blank out the good row. A refund
    // then found `email: ''` and skipped reconcileAccessFor entirely: fully refunded,
    // access never revoked, and nothing anywhere showing it.
    // Never overwrite a populated field with an empty one.
    const record: Record<string, unknown> = {
      id: paymentId, amount_paid: amountPaid, currency: currency, coupon_used: couponUsed,
      payment_date: new Date().toISOString(),
    };
    if (customerEmail) record.email = customerEmail;
    if (customerName) record.name = customerName;
    if (customerPhone) record.phone = customerPhone;
    if (country) record.country = country;
    if (customerId) record.stripe_customer_id = customerId;
    if (canonicalRound) record.round = canonicalRound;
    if (!customerEmail || !canonicalRound) {
      const { data: prior } = await supabase.from('stripe_customers').select('email, round').eq('id', paymentId).maybeSingle();
      if (prior) console.log('Thin event over an existing payment row, keeping what is already there:', { paymentId, eventType: event.type, keptEmail: !customerEmail && !!prior.email, keptRound: !canonicalRound && !!prior.round });
    }
    const { error: insertError } = await supabase.from('stripe_customers').upsert(record, { onConflict: 'id' });
    if (insertError) { console.error('Insert error:', insertError); return new Response(JSON.stringify({ error: insertError.message }), { status: 500 }); }

    // ============================================================
    // WELCOME EMAIL: only fire from checkout.session.completed.
    // payment_intent.succeeded fires WITHOUT payment_link info, which means we can't resolve
    // the round properly and would fall through to the LEGACY R1/R2 welcome.
    // checkout.session.completed fires ~5s later with the payment_link, so we send the correct welcome from there.
    // Defensive secondary dedup via claimWelcome (atomic UPDATE...WHERE welcome_email_sent_at IS NULL).
    // ============================================================
    if (isSessionEvent) {
      if (isBina) {
        if (customerEmail && canonicalRound) {
          const shortRound = canonicalToShort(canonicalRound) || 'r1';
          const lowerEmail = customerEmail.toLowerCase();
          const allowedRound = canonicalToAllowedEmailsRound(canonicalRound);
          await supabase.from('bina_registrations').upsert({ email: lowerEmail, round: shortRound }, { onConflict: 'email' });
          const { error: insertEmailErr } = await supabase.from('allowed_emails').insert({ email: lowerEmail, name: customerName, round: allowedRound, phone: customerPhone || null, stripe_payment_id: paymentId, customer_type: 'paid', notes: `Auto-added by Stripe webhook (Bina ${shortRound})` });
          if (insertEmailErr && !String(insertEmailErr.message).includes('duplicate')) console.error('allowed_emails insert error (Bina):', insertEmailErr);
          await upgradeAllowedEmailRound(supabase, customerEmail, allowedRound);
          await reconcileAccessFor(supabase, customerEmail);
          if (couponUsed !== 'TEST') {
            // Atomic claim: only send if welcome_email_sent_at IS NULL.
            const may = await claimWelcome(supabase, customerEmail);
            if (may) {
              const sentOk = await sendWelcomeBinaAsync(customerEmail, shortRound);
              if (!sentOk) {
                await releaseWelcomeClaim(supabase, customerEmail);
                console.error('Bina welcome send failed, claim released, asking Stripe to retry:', { email: customerEmail.toLowerCase(), round: shortRound });
                return new Response(JSON.stringify({ error: 'welcome send failed' }), { status: 500 });
              }
            }
          }
        }
      } else {
        // English branch
        if (customerEmail) {
          // FIX (2026-06-13): never fall through to the legacy R1/R2 welcome (which shows stale
          // April dates when round2 is still 'upcoming'). If the link/product didn't resolve to a
          // round, default to the upcoming Monday evergreen cohort (always correct current dates),
          // so the buyer lands on a real round and gets the proper send-welcome-english.
          // ...but NEVER for a Wonka purchase. Dropping a $697 Wonka buyer into a Donna
          // weekly cohort gives them the Donna welcome, the Donna portal url, and a round
          // the Wonka gate rejects. If a Wonka product was bought and the round still did
          // not resolve, refuse loudly: 500 makes Stripe retry and shows red on the
          // dashboard, which is the alert that does not otherwise exist.
          const boughtWonka = sessionProductIds.some(id => WONKA_PRODUCTS.has(id))
            || (!!paymentLinkId && WONKA_PLINKS.has(paymentLinkId));
          if (!canonicalRound && boughtWonka) {
            console.error('Wonka purchase with unresolved round. Refusing to assign a Donna cohort.', { paymentLinkId, sessionProductIds, paymentId });
            return new Response(JSON.stringify({ error: 'wonka round unresolved' }), { status: 500 });
          }
          if (!canonicalRound) canonicalRound = await ensureEvergreenRound(supabase);
          const englishRound = canonicalRound || 'unknown';
          const allowedEmailsRound = canonicalToAllowedEmailsRound(englishRound);
          const lowerEmail = customerEmail.toLowerCase();
          // Tom Mays buyers: counted for his revenue share and never pitched the Vault (Jay, 22.10.2026).
          const isTomBuyer = paymentLinkId === TOM_PLINK;
          const { error: insertEmailErr } = await supabase.from('allowed_emails').insert({ email: lowerEmail, name: customerName, round: allowedEmailsRound, phone: customerPhone || null, stripe_payment_id: paymentId, addon_donna: tookDonnaAddon, ...(isTomBuyer ? { sold_by: 'tom' } : {}), notes: `Auto-added by Stripe webhook (payment_link: ${paymentLinkId || 'none'}, resolved: ${englishRound}${tookDonnaAddon ? ', +donna addon' : ''})${isTomBuyer ? ' [no-vault] Tom Mays buyer.' : ''}` });
          const wasDuplicate = !!insertEmailErr && String(insertEmailErr.message).includes('duplicate');
          if (insertEmailErr && !wasDuplicate) {
            // Do NOT swallow this. A 200 here means Stripe never retries and the buyer is
            // lost with no trace. 500 makes Stripe retry, and every write in this handler
            // is replay-safe (upsert on id, duplicate-tolerant insert, atomic welcome claim).
            console.error('allowed_emails insert error:', insertEmailErr);
            return new Response(JSON.stringify({ error: 'allowed_emails insert failed' }), { status: 500 });
          }

          // A returning customer already has a row, so the insert above did nothing: their
          // round stays on the Donna value, upgradeAllowedEmailRound only fills blanks, and
          // the Wonka gate then tells a paying buyer "this ticket opens a different factory".
          // Most of the launch list is in this table already, so this is the common case,
          // not the edge case. Claim the row for Wonka and keep their Donna access.
          // Was gated on Wonka only, so a repeat customer buying anything else fell
          // through every repair: the insert no-opped, upgradeAllowedEmailRound only
          // fills blanks, claimWelcome had already been used years ago, and the handler
          // returned 200. They paid, got no welcome, stayed parked on a finished round,
          // and were therefore excluded from the new cohort's daily emails too. 261 of
          // 503 rows already carry a welcome timestamp, so this is the common case, and
          // the Wonka welcome itself points buyers at the Challenge.
          if (wasDuplicate && !isWonkaRound(allowedEmailsRound)) {
            const { data: prior } = await supabase
              .from('allowed_emails')
              .select('round, addon_donna, stripe_payment_id, welcome_email_sent_at')
              .eq('email', lowerEmail)
              .maybeSingle();
            const priorRound = String(prior?.round || '');
            const isRetry = !!prior?.stripe_payment_id && prior.stripe_payment_id === paymentId;
            const patch: Record<string, unknown> = { stripe_payment_id: paymentId };
            // Move them onto the cohort they just bought, unless they hold a Wonka
            // ticket: that would take the bootcamp away to give them a Donna round.
            // addon_donna is exactly the flag that grants Donna beside Wonka.
            if (isWonkaRound(priorRound)) patch.addon_donna = true;
            else patch.round = allowedEmailsRound;
            if (!isRetry) patch.welcome_email_sent_at = null;   // re-arm the claim for THIS purchase
            const { error: repErr } = await supabase.from('allowed_emails').update(patch).eq('email', lowerEmail);
            if (repErr) {
              console.error('returning Donna buyer repair failed:', repErr);
              return new Response(JSON.stringify({ error: 'allowed_emails repair failed' }), { status: 500 });
            }
            console.log('Returning buyer bought a Donna product:', { email: lowerEmail, priorRound, movedTo: patch.round ?? '(kept Wonka, granted addon_donna)', isRetry });
          }

          if (wasDuplicate && isWonkaRound(allowedEmailsRound)) {
            const { data: existing } = await supabase
              .from('allowed_emails')
              .select('round, addon_donna, stripe_payment_id, welcome_email_sent_at, primary_email')
              .eq('email', lowerEmail)
              .maybeSingle();
            // An ALIAS row: both portals follow primary_email and read the target row instead,
            // so upgrading this one grants nothing. Two buyers paid $497 on launch day and were
            // refused at the gate for exactly this (11.8): the money landed on the alias while
            // the gate kept reading a Donna round on the target. Repair the row the gate will
            // actually read. The alias keeps pointing at it, so both addresses work.
            const priorRound = String(existing?.round || '');
            // Only a real Donna round needs preserving. 'unknown' grants nothing, so do not
            // hand out Donna access that was never bought.
            const hadDonna = !!priorRound && !isWonkaRound(priorRound) && priorRound !== 'unknown';
            // Same payment id means this is a Stripe retry of an event already handled, so
            // leave the welcome claim alone rather than sending a second welcome.
            const isRetry = !!existing?.stripe_payment_id && existing.stripe_payment_id === paymentId;
            const patch: Record<string, unknown> = { round: allowedEmailsRound, stripe_payment_id: paymentId };
            if (hadDonna || tookDonnaAddon) patch.addon_donna = true;
            if (!isRetry) patch.welcome_email_sent_at = null; // re-arm claimWelcome for this purchase
            const { error: repairErr } = await supabase.from('allowed_emails').update(patch).eq('email', lowerEmail);
            if (repairErr) {
              console.error('returning-buyer repair failed:', repairErr);
              return new Response(JSON.stringify({ error: 'allowed_emails repair failed' }), { status: 500 });
            }
            console.log('Returning buyer moved to Wonka:', { email: lowerEmail, priorRound, hadDonna, isRetry });
          }

          // THE INVARIANT (see identityCluster above): every address this human can
          // sign in with needs a row that stands on its own, because RLS lets the
          // portal read exactly one row and never a second. Runs for a brand new
          // buyer too: they may already appear as somebody's alias.
          if (isWonkaRound(allowedEmailsRound)) {
            const cluster = await identityCluster(supabase, lowerEmail);
            // Ask the whole cluster about Donna, not each row on its own. See
            // clusterHasDonna: the paying row has already been repaired by here, so
            // a returning Donna member's entitlement is visible to every alias.
            const donnaForCluster = tookDonnaAddon || await clusterHasDonna(supabase, cluster);
            const others = cluster.filter(e => e !== lowerEmail);
            for (const other of others) {
              const res = await claimRowForRound(supabase, other, allowedEmailsRound, donnaForCluster);
              if (!res.ok) {
                // 500 so Stripe retries. Every write here is idempotent, and a half
                // repaired cluster is exactly the silent lockout this block exists to stop.
                console.error('cluster repair failed, asking Stripe to retry:', { paid: lowerEmail, other });
                return new Response(JSON.stringify({ error: 'cluster repair failed' }), { status: 500 });
              }
              if (res.before && res.before !== allowedEmailsRound) {
                console.log('Cluster row moved to Wonka:', { paid: lowerEmail, linked: other, before: res.before });
              }
            }
          }
          // The insert above is a no-op for somebody already in the table (email is UNIQUE),
          // so the add-on has to be granted separately or a returning buyer never gets it.
          // Only ever turns the flag ON: a later purchase without the add-on must not revoke it.
          if (tookDonnaAddon) {
            const { error: addonErr } = await supabase.from('allowed_emails').update({ addon_donna: true }).eq('email', customerEmail.toLowerCase()).eq('addon_donna', false);
            if (addonErr) console.error('addon_donna grant error:', addonErr);
          }
          if (canonicalRound) await upgradeAllowedEmailRound(supabase, customerEmail, allowedEmailsRound);
          await reconcileAccessFor(supabase, customerEmail);

          if (couponUsed !== 'TEST') {
            const isEvergreen = englishRound.startsWith('wk_');
            const shortRound = canonicalToShort(englishRound);
            // Looked up BEFORE claiming the welcome so a lookup failure cannot burn the claim.
            // Deliberately consulted LAST, below, so every path that already works keeps working
            // byte for byte. This only replaces the legacy generic fallback.
            // A Wonka round always gets the Wonka welcome. Asking the rounds row is right for
            // everything else, but a weekly cohort row typed in by hand without the slug would
            // otherwise send a paying Wonka buyer Donna's legacy welcome, with a green 200.
            const customSlug = isWonkaRound(englishRound) ? 'send-welcome-wonka' : await welcomeFnSlugFor(supabase, englishRound);
            if (customSlug === UNKNOWN_SLUG) {
              // Do not guess which product's welcome to send. Stripe retries.
              console.error('Cannot resolve the welcome function, refusing to send the wrong one:', { round: englishRound, email: customerEmail.toLowerCase() });
              return new Response(JSON.stringify({ error: 'welcome slug lookup failed' }), { status: 500 });
            }
            // Atomic claim before sending. Prevents duplicates if event is replayed.
            const may = await claimWelcome(supabase, customerEmail);
            if (may) {
              let sentOk = true;
              if (isEvergreen) {
                // Evergreen weekly cohort: send-welcome-english resolves dates/WhatsApp from the wk_ round row.
                sentOk = await sendWelcomeEnglishAsync(customerEmail, englishRound);
              } else if (shortRound === 'r4' || shortRound === 'r5') {
                sentOk = await sendWelcomeEnglishAsync(customerEmail, shortRound);
              } else if (customSlug && customSlug !== 'send-welcome-email') {
                // A non-Donna product naming its own welcome function (Wonka, and whatever follows).
                // Excludes 'send-welcome-email' so round1/round2 keep the exact legacy call below
                // rather than gaining a round argument they have never been sent.
                const sent = await sendWelcomeBySlugAsync(customSlug, customerEmail, englishRound);
                if (!sent) {
                  // The claim was already taken, so leaving it set means nobody ever sends this
                  // welcome and nothing anywhere records that. Release it and fail the webhook:
                  // Stripe retries with backoff for three days and shows the failure in red.
                  await releaseWelcomeClaim(supabase, customerEmail);
                  console.error('Welcome send failed, claim released, asking Stripe to retry:', { slug: customSlug, email: customerEmail.toLowerCase(), round: englishRound });
                  return new Response(JSON.stringify({ error: 'welcome send failed' }), { status: 500 });
                }
              } else {
                // Round 1/2/unknown: legacy generic welcome (rare path, only if product/plink lookup failed)
                sentOk = await sendWelcomeEmailAsync(customerEmail);
              }
              // Same contract as the Wonka path above, now for every Donna path too. A
              // swallowed failure here meant a paying customer heard nothing, with the
              // claim stamped so no replay could ever fix it, and a green 200 on the
              // dashboard hiding it.
              if (!sentOk) {
                await releaseWelcomeClaim(supabase, customerEmail);
                console.error('Welcome send failed, claim released, asking Stripe to retry:', { email: customerEmail.toLowerCase(), round: englishRound });
                return new Response(JSON.stringify({ error: 'welcome send failed' }), { status: 500 });
              }
            }
          }
        }
      }
    }

    // The $250 Claude Code Challenge add-on gets its own email, and deliberately its
    // own claim (email_sends, campaign 'donna-addon') rather than riding on the Wonka
    // welcome's claim. If it rode along, a Stripe retry would skip it for ever the
    // moment the Wonka welcome had already been sent, and the buyer would pay $250 and
    // hear nothing. Which is exactly what happened to Chris Haupt on 11.8.
    if (isSessionEvent && tookDonnaAddon && customerEmail && couponUsed !== 'TEST') {
      const addonOk = await sendDonnaAddonAsync(customerEmail, sessionId);
      if (!addonOk) {
        console.error('Donna add-on welcome failed, asking Stripe to retry:', { email: customerEmail.toLowerCase(), sessionId });
        return new Response(JSON.stringify({ error: 'donna addon welcome failed' }), { status: 500 });
      }
    }


    return new Response(JSON.stringify({ received: true, email: customerEmail, amount: amountPaid, isBina, round: canonicalRound, eventType: event.type }), { headers: { 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('Webhook error:', err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
