// The questions, the copy and the rules. The browser and the server both use this file.
export const FORM_VERSION = '2026-12-26.1';
export const CALENDLY_URL = 'https://calendly.com/jaygptpro-info/meeting-with-jay';
export const INELIGIBLE = ['wholesale_only', 'arbitrage_only'];
export const LIMITS = { name: 200, email: 254, other: 500, story: 5000 };

const o = (id, label) => ({ id, label });
const OTHER = o('other', 'Other');

export const QUESTIONS = [
  { id: 'business_model', step: 1, n: 1, type: 'single', required: true,
    title: 'Which best describes your Amazon business?', help: 'Required · Choose one',
    options: [
      o('private_label', 'Private label'),
      o('private_label_wholesale', 'Private label and wholesale'),
      o('private_label_other', 'Private label and other business models'),
      o('agency', 'An agency managing private label brands'),
      o('wholesale_only', 'Wholesale only'),
      o('arbitrage_only', 'Online or retail arbitrage only'),
      OTHER ] },
  { id: 'relationship', step: 2, n: 2, type: 'multi',
    title: 'How do we know each other?', help: 'Select all that apply.',
    options: [
      o('whatsapp', 'I follow your WhatsApp updates'),
      o('email_list', 'I’m on your email list'),
      o('webinar', 'I’ve attended one of your webinars'),
      o('donna_challenge', 'I joined the Donna Challenge'),
      o('wonka_bootcamp', 'I joined the Wonka Creative Bootcamp'),
      o('ai_vault', 'I’m an AI Vault member'),
      o('event', 'I’ve seen you speak at an event'),
      o('personal', 'We know each other personally'),
      o('just_discovered', 'I just discovered your work'),
      OTHER ] },
  { id: 'selling_time', step: 3, n: 3, type: 'single', layout: 'pairs',
    title: 'How long have you been selling on Amazon?',
    options: [
      o('under_1', 'Less than a year'), o('1_2', '1–2 years'), o('3_5', '3–5 years'),
      o('6_10', '6–10 years'), o('over_10', 'More than 10 years') ] },
  { id: 'revenue', step: 3, n: 4, type: 'single', layout: 'pairs', required: true,
    title: 'What’s your approximate annual revenue in USD?', help: 'Required · Include sales across all channels.',
    options: [
      o('under_500k', 'Under $500K'), o('500k_1m', '$500K to under $1M'),
      o('1m_3m', '$1M to under $3M'), o('3m_5m', '$3M to under $5M'),
      o('5m_7m', '$5M to under $7M'), o('7m_10m', '$7M to under $10M'),
      o('10m_20m', '$10M to under $20M'), o('20m_plus', '$20M or more') ] },
  { id: 'team_size', step: 3, n: 5, type: 'single', layout: 'pairs tight',
    title: 'How many people work in your business?', help: 'Include yourself and any virtual assistants (VAs).',
    options: [
      o('1', 'Just me'), o('2_3', '2–3'), o('4_6', '4–6'), o('7_10', '7–10'),
      o('11_15', '11–15'), o('16_25', '16–25'), o('26_plus', '26+') ] },
  { id: 'active_products', step: 3, n: 6, type: 'single', layout: 'pairs tight',
    title: 'How many active products do you sell on Amazon?', help: 'Count all variations of a product as one product.',
    options: [
      o('1_5', '1–5'), o('6_10', '6–10'), o('11_25', '11–25'), o('26_50', '26–50'),
      o('51_100', '51–100'), o('101_250', '101–250'), o('251_plus', '251+') ] },
  { id: 'channels', step: 3, n: 7, type: 'multi', layout: 'pairs',
    title: 'Where do you sell today?', help: 'Select all that apply.',
    options: [
      o('amazon_us', 'Amazon US'), o('amazon_ca', 'Amazon Canada'), o('amazon_uk', 'Amazon UK'),
      o('amazon_eu', 'Amazon Europe (excluding the UK)'), o('amazon_other', 'Other Amazon marketplaces'),
      o('shopify', 'Shopify'), o('walmart', 'Walmart'), o('tiktok_shop', 'TikTok Shop'),
      o('etsy', 'Etsy'), o('ebay', 'eBay'), o('own_website', 'Another website of your own'),
      o('physical_retail', 'Physical stores or retail chains'), OTHER ] },
  { id: 'ai_usage', step: 4, n: 8, type: 'single',
    title: 'How does your team use AI today?', help: 'Choose the closest match.',
    options: [
      o('rarely', 'We rarely use AI.'),
      o('basic_tools', 'We occasionally use tools like ChatGPT or Claude for basic tasks.'),
      o('daily_individual', 'We use AI daily, mostly for individual tasks.'),
      o('some_systems', 'We’ve built a few AI agents, automations or systems that we use regularly.'),
      o('core_operations', 'AI is already part of how we run many of our day-to-day operations.') ] },
  { id: 'ai_priorities', step: 4, n: 9, type: 'multi', max: 3,
    title: 'Where would you most like to put AI to work?', help: 'Choose up to three.',
    options: [
      o('operations', 'Daily operations and personal productivity'),
      o('inventory', 'Inventory and supply chain management'),
      o('finance', 'Data analysis, finance and profitability'),
      o('ppc', 'PPC management and optimization'),
      o('research', 'Competitor and market research'),
      o('product_development', 'Product research and development'),
      o('listing_seo', 'Listing optimization and SEO'),
      o('images', 'Product images and visual content'),
      o('video', 'Video creation'),
      o('off_amazon', 'Off-Amazon marketing and social media'),
      o('customer_service', 'Customer service'),
      o('team_workflows', 'Team management and workflows'),
      o('exploring', 'I’m still exploring and would welcome your recommendations'),
      OTHER ] },
  { id: 'lead', step: 4, n: 10, type: 'single',
    title: 'Who would work directly with me and lead implementation on your side?',
    options: [
      o('me', 'I would'), o('me_and_team', 'A member of my team and I'),
      o('partner', 'My business partner'), o('manager', 'A manager or designated team member'),
      o('to_hire', 'Someone we plan to hire for this role'), o('undecided', 'We haven’t decided yet') ] },
  { id: 'story', step: 4, n: 11, type: 'text',
    title: 'Tell me a little about your business. What made you want to work with me personally?',
    help: 'I’d also love to hear what you’d most like to achieve with AI. A few sentences are plenty.' },
];

export const STEPS = [
  null,
  { title: 'Your business model' },
  { title: 'About you' },
  { title: 'Your Amazon business' },
  { title: 'AI and working together' },
];

export const MESSAGES = {
  business_model: 'Choose your business model to continue.',
  full_name: 'Add your name to continue.',
  email: 'Add your email to continue.',
  email_format: 'Check your email address. It should look like name@example.com.',
  revenue: 'Choose your approximate revenue to continue.',
  max3: 'Choose up to three. Deselect one to add another.',
};

const CODES = ('AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BR IO BN BG BF BI ' +
  'KH CM CA CV KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF ' +
  'GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR XK KW KG LA LV LB ' +
  'LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK ' +
  'PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ ' +
  'SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VA VE VN VG VI WF EH YE ZM ZW').split(' ');
const ALIASES = { US: 'usa america', GB: 'uk england scotland wales britain', AE: 'uae emirates', NL: 'holland', CZ: 'czech republic', TR: 'turkey' };
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const COUNTRIES = CODES
  .map((code) => ({ code, name: names.of(code), alias: ALIASES[code] || '' }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>.]{2,}$/;

/** Turns whatever was posted into a clean record, or into a list of the fields that are wrong.
 * `oldPage`: sent from a page opened before name, email and revenue became required.
 * @param {any} input @param {{ oldPage?: boolean }} [options] */
export function validateAnswers(input, { oldPage = false } = {}) {
  const errors = [];
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const answers = {};

  const text = (key, max) => {
    const v = src[key];
    if (v == null) return null;
    if (typeof v !== 'string') { errors.push(key); return null; }
    const t = v.trim();
    if (t.length > max) { errors.push(key); return null; }
    return t || null;
  };

  answers.full_name = text('full_name', LIMITS.name);
  answers.email = text('email', LIMITS.email);
  if (answers.email && !EMAIL.test(answers.email)) errors.push('email');
  if (!oldPage) for (const key of ['full_name', 'email']) if (!answers[key]) errors.push(key);
  answers.country = text('country', 2);
  if (answers.country && !CODES.includes(answers.country)) errors.push('country');

  for (const q of QUESTIONS) {
    if (q.type === 'text') { answers[q.id] = text(q.id, LIMITS.story); continue; }
    const ids = q.options.map((x) => x.id);
    const v = src[q.id];
    let picked;
    if (q.type === 'single') {
      if (v == null || v === '') answers[q.id] = null;
      else if (typeof v === 'string' && ids.includes(v)) answers[q.id] = v;
      else { answers[q.id] = null; errors.push(q.id); }
      if (q.required && !answers[q.id] && !(oldPage && q.step > 1)) errors.push(q.id);
      picked = answers[q.id] ? [answers[q.id]] : [];
    } else {
      if (v == null) picked = [];
      else if (Array.isArray(v) && v.every((x) => ids.includes(x))) picked = ids.filter((x) => v.includes(x));
      else { picked = []; errors.push(q.id); }
      if (q.max && picked.length > q.max) errors.push(q.id);
      answers[q.id] = picked.length ? picked : null;
    }
    if (ids.includes('other')) {
      const detail = text(`${q.id}_other`, LIMITS.other);
      answers[`${q.id}_other`] = picked.includes('other') ? detail : null;
    }
  }
  const ineligible = INELIGIBLE.includes(answers.business_model);
  return { ok: !errors.length && !ineligible, errors: [...new Set(errors)], ineligible, answers };
}
