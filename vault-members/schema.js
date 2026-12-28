// The questions and the rules. The page, the team page and the server all use this file.
export const FORM_VERSION = '2026-12-28.1';
export const CALENDLY_URL = 'https://calendly.com/jaygptpro-info/vault-strategy-session';

const o = (id, label) => ({ id, label });

// Revenue and team size use the same choices (and the same stored ids) as the Head of AI form.
export const QUESTIONS = [
  { id: 'full_name', title: 'Full name', max: 200, required: true },
  { id: 'email', title: 'Email address', max: 254, required: true },
  { id: 'company', title: 'Company name / website', max: 500 },
  { id: 'business', title: 'Tell me a little about your business.', max: 5000 },
  { id: 'revenue', title: 'What is your annual revenue?', options: [
    o('under_500k', 'Under $500K'), o('500k_1m', '$500K to under $1M'), o('1m_3m', '$1M to under $3M'), o('3m_5m', '$3M to under $5M'),
    o('5m_7m', '$5M to under $7M'), o('7m_10m', '$7M to under $10M'), o('10m_20m', '$10M to under $20M'), o('20m_plus', '$20M or more')] },
  { id: 'team_size', title: 'How big is your team?', options: [
    o('1', 'Just me'), o('2_3', '2 to 3'), o('4_6', '4 to 6'), o('7_10', '7 to 10'), o('11_15', '11 to 15'), o('16_25', '16 to 25'), o('26_plus', '26+')] },
  { id: 'ai_today', title: 'How are you currently using AI in your business?', max: 5000 },
  { id: 'ai_challenges', title: 'What are your biggest challenges when it comes to AI?', max: 5000 },
  { id: 'ai_goal', title: 'What would you like to achieve with AI in 2027?', max: 5000 },
  { id: 'discuss', title: 'Is there anything specific you’d like us to discuss?', max: 5000 },
];

export const MESSAGES = {
  full_name: 'Add your name to continue.',
  email: 'Add your email to continue.',
  email_format: 'Check your email address. It should look like name@example.com.',
};

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>.]{2,}$/;

/** Turns whatever was posted into a clean record, or into a list of the fields that are wrong.
 * @param {any} input */
export function validateAnswers(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  /** @type {Record<string, string | null>} */
  const answers = {};
  /** @type {string[]} */
  const errors = [];
  for (const q of QUESTIONS) {
    const v = src[q.id] ?? '';
    const t = typeof v === 'string' ? v.trim() : null;
    const ok = t !== null && (q.options ? !t || q.options.some((x) => x.id === t) : t.length <= (q.max || 0));
    answers[q.id] = (ok && t) || null;
    if (!ok || (q.required && !t)) errors.push(q.id);
  }
  // Lower case, so the same person is recognised in Calendly and when they send the form twice.
  if (answers.email) {
    answers.email = answers.email.toLowerCase();
    if (!EMAIL.test(answers.email)) errors.push('email');
  }
  return { ok: !errors.length, errors, answers };
}

/** The Calendly page with the name and email filled in. The id lets Calendly tell us who booked.
 * @param {string} id @param {{ full_name?: string | null, email?: string | null }} a */
export const bookingUrl = (id, a) => `${CALENDLY_URL}?${Object.entries({ name: a.full_name, email: a.email, utm_content: id })
  .filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}`;
