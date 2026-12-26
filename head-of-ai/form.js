import { CALENDLY_URL, COUNTRIES, FORM_VERSION, INELIGIBLE, LIMITS, MESSAGES, QUESTIONS, STEPS, validateAnswers } from './schema.js?v=2026-12-26.1';

const WIDGET = 'https://assets.calendly.com/assets/external/widget.js';
const WHATSAPP = 'https://chat.whatsapp.com/ILX65p1yWcaIG3c9WGHpTY';
const API = document.querySelector('meta[name=form-api]').content;
const app = document.getElementById('app');
const welcome = app.firstElementChild;

// Everything the visitor types lives here, in memory only. Nothing goes into the URL, cookies or browser storage.
const answers = {};
const requestKey = crypto.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
let screen = 'welcome';
let submissionId = null;
let saving = false;
let calendlyBox = null;

const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.filter(Boolean));
  return el;
};
const eligible = () => answers.business_model && !INELIGIBLE.includes(answers.business_model);
const stepOf = (key) => QUESTIONS.find((q) => q.id === key)?.step || 2;
/** What still has to be filled in or fixed. Same rules as the server. */
const problems = () => validateAnswers(answers).errors;

/* ---------- Questions ---------- */

function question(q) {
  const helpId = `${q.id}-help`, errId = `${q.id}-err`;
  const title = `${q.n}. ${q.title}`;
  const help = q.help && h('p', { class: 'help', id: helpId, text: q.help });
  const err = h('p', { class: 'err', id: errId, role: 'alert' });

  if (q.type === 'text') {
    const area = h('textarea', { id: q.id, maxlength: LIMITS.story, rows: 5, 'aria-describedby': `${helpId} ${q.id}-note`, oninput: () => { answers[q.id] = area.value; } });
    area.value = answers[q.id] || '';
    return h('div', { class: 'q' }, h('label', { class: 'qt', for: q.id, text: title }), help, area,
      h('p', { class: 'help', id: `${q.id}-note`, text: 'I’ll use your answers to prepare for our call. Please leave out confidential details.' }));
  }

  const multi = q.type === 'multi';
  const otherKey = `${q.id}_other`;
  const hasOther = q.options.some((x) => x.id === 'other');
  const inputs = [];
  let detail, detailInput, clear;

  if (hasOther) {
    detailInput = h('input', { type: 'text', id: otherKey, maxlength: LIMITS.other, autocomplete: 'off', oninput: () => { answers[otherKey] = detailInput.value; } });
    detailInput.value = answers[otherKey] || '';
    detail = h('div', { class: 'f detail' }, h('label', { for: otherKey, text: 'Tell me more (optional)' }), detailInput);
  }
  if (!multi && !q.required) {
    clear = h('button', { type: 'button', class: 'plain', 'aria-label': `Clear selection: ${q.title}`, text: 'Clear selection',
      onclick: () => { inputs.forEach((i) => { i.checked = false; }); sync(); inputs[0].focus(); } });
  }

  function sync() {
    const picked = inputs.filter((i) => i.checked).map((i) => i.value);
    answers[q.id] = multi ? picked : picked[0] || null;
    if (detail) {
      detail.hidden = !picked.includes('other');
      if (detail.hidden) { detailInput.value = ''; delete answers[otherKey]; }
    }
    if (clear) clear.hidden = !picked.length;
  }

  const opts = q.options.map((x) => {
    const input = h('input', { type: multi ? 'checkbox' : 'radio', name: q.id, value: x.id, 'aria-describedby': errId,
      onchange: () => {
        err.textContent = '';
        if (q.max && inputs.filter((i) => i.checked).length > q.max) {
          input.checked = false;
          err.textContent = MESSAGES.max3;
        }
        sync();
      } });
    input.checked = multi ? (answers[q.id] || []).includes(x.id) : answers[q.id] === x.id;
    inputs.push(input);
    return h('label', { class: 'opt' }, input, h('span', { text: x.label }));
  });
  const set = h('fieldset', { class: 'q', id: `q-${q.id}`, 'aria-describedby': help && helpId },
    h('legend', { text: title }), help, h('div', { class: `opts ${q.layout || ''}` }, ...opts), detail, clear, err);
  sync();
  return set;
}

/* ---------- Contact fields ---------- */

function field(key, label, help, props) {
  const err = h('p', { class: 'err', id: `${key}-err`, role: 'alert' });
  const input = h('input', { id: key, ...props, 'aria-required': 'true', 'aria-describedby': `${key}-help ${key}-err`,
    oninput: () => { answers[key] = input.value; err.textContent = ''; input.removeAttribute('aria-invalid'); } });
  input.value = answers[key] || '';
  return h('div', { class: 'f', id: `q-${key}` }, h('label', { for: key, text: label }), input, h('p', { class: 'help', id: `${key}-help`, text: help }), err);
}

function countryField() {
  const byCode = (c) => COUNTRIES.find((x) => x.code === c);
  let matches = [], active = -1;
  const list = h('ul', { class: 'list', id: 'country-list', role: 'listbox', 'aria-label': 'Country of residence', hidden: true });
  const input = h('input', { type: 'text', id: 'country', role: 'combobox', autocomplete: 'off', spellcheck: 'false',
    'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'country-list' });
  const shown = () => byCode(answers.country)?.name || '';
  input.value = shown();

  const close = () => { list.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const choose = (c) => { answers.country = c ? c.code : null; input.value = shown(); close(); };
  const highlight = (i) => {
    active = i;
    [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === i));
    if (i >= 0) { input.setAttribute('aria-activedescendant', `country-${matches[i].code}`); list.children[i].scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };
  const find = (text) => {
    const t = text.trim().toLowerCase();
    if (!t) return COUNTRIES;
    const rank = (c) => { const n = c.name.toLowerCase(), a = c.alias.split(' '); return a.includes(t) || n === t ? 0 : n.startsWith(t) ? 1 : n.includes(` ${t}`) || a.some((w) => w.startsWith(t)) ? 2 : n.includes(t) ? 3 : 9; };
    return COUNTRIES.map((c) => [rank(c), c]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  };
  const open = (text, first) => {
    matches = find(text);
    list.replaceChildren(...matches.map((c) => h('li', { role: 'option', id: `country-${c.code}`, 'aria-selected': 'false', text: c.name,
      onmousedown: (e) => e.preventDefault(), onclick: () => choose(c) })));
    list.hidden = !matches.length;
    input.setAttribute('aria-expanded', String(!!matches.length));
    highlight(matches.length ? first : -1);
  };

  input.addEventListener('input', () => { if (input.value.trim()) open(input.value, 0); else { answers.country = null; open('', -1); } });
  input.addEventListener('click', () => { if (list.hidden) open('', COUNTRIES.findIndex((c) => c.code === answers.country)); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) open('', Math.max(0, COUNTRIES.findIndex((c) => c.code === answers.country)));
      else highlight((active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
    } else if (e.key === 'Enter' && !list.hidden && active >= 0) { e.preventDefault(); choose(matches[active]); }
    else if (e.key === 'Tab' && !list.hidden && active >= 0) choose(matches[active]);
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); input.value = shown(); close(); }
  });
  input.addEventListener('blur', () => {
    if (input.value.trim() !== shown()) {
      const m = find(input.value), t = input.value.trim().toLowerCase();
      if (!t) choose(null);
      else if (m.length === 1 || (m[0] && (m[0].name.toLowerCase() === t || m[0].alias.split(' ').includes(t)))) choose(m[0]);
      else input.value = shown();
    }
    close();
  });
  return h('div', { class: 'f' }, h('label', { for: 'country', text: 'Country of residence' }), input, list);
}

/* ---------- Screens ---------- */

function stepScreen(n) {
  const err = h('p', { class: 'err', role: 'alert' });
  const next = h('button', { class: 'btn', type: 'submit', text: n === 4 ? 'Continue to scheduling' : 'Continue' });
  const contact = n === 2 && h('div', { class: 'fields' },
    field('full_name', 'Full name', 'Required', { type: 'text', autocomplete: 'name', maxlength: LIMITS.name }),
    field('email', 'Email', 'Required · Only so I can get back to you about this. I won’t add you to my email list.', { type: 'email', autocomplete: 'email', maxlength: LIMITS.email, spellcheck: 'false', autocapitalize: 'off' }),
    countryField());
  const form = h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); submitStep(n, form, next, err); } },
    contact, ...QUESTIONS.filter((q) => q.step === n).map(question),
    h('div', { class: 'fields' }, err,
      h('div', { class: 'actions steps' }, h('button', { class: 'btn ghost', type: 'button', text: 'Back', onclick: () => { if (!saving) history.back(); } }), next)));
  const fill = h('i'); fill.style.width = `${n * 25}%`;
  return h('section', { class: 'screen' },
    h('div', { class: 'progress' }, h('span', { text: `Step ${n} of 4` }),
      h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': 0, 'aria-valuemax': 4, 'aria-valuenow': n, 'aria-valuetext': `Step ${n} of 4` }, fill)),
    h('h1', { tabindex: -1, text: STEPS[n].title }),
    n === 4 && h('p', { class: 'lead', text: 'Everything on this step is optional.' }),
    form);
}

function submitStep(n, form, button, err) {
  const wrong = problems().filter((key) => stepOf(key) === n);
  if (wrong.length) {
    for (const key of wrong) {
      const box = form.querySelector(`#q-${key}`);
      box.querySelector('.err').textContent = MESSAGES[key === 'email' && answers.email?.trim() ? 'email_format' : key];
      box.querySelector('input[aria-required]')?.setAttribute('aria-invalid', 'true');
    }
    form.querySelector(`#q-${wrong[0]} input`).focus();
    return;
  }
  if (n === 1) go(eligible() ? 2 : 'ended');
  else if (n === 2) go(3);
  else if (n === 3) go(4);
  else save(form, button, err);
}

async function save(form, button, err) {
  if (saving) return;
  saving = true;
  err.textContent = '';
  button.textContent = 'Saving…';
  button.setAttribute('aria-disabled', 'true');
  form.setAttribute('aria-busy', 'true');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(`${API}/submissions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ requestKey, formVersion: FORM_VERSION, answers }) });
    if (!r.ok) throw new Error('save failed');
    submissionId = (await r.json()).id;
    button.textContent = 'Continue to scheduling';
    if (screen === 4) go('booking');
  } catch {
    err.textContent = 'Your answers couldn’t be saved. Please try again.';
    button.textContent = 'Try again';
  } finally {
    clearTimeout(timer);
    saving = false;
    button.removeAttribute('aria-disabled');
    form.removeAttribute('aria-busy');
  }
}

const newTab = { target: '_blank', rel: 'noopener' };

function endedScreen() {
  return h('section', { class: 'screen end' },
    h('h1', { tabindex: -1, text: 'Thanks for your interest' }),
    h('p', { text: 'Right now, I’m working with businesses that own or manage private label brands on Amazon. That’s who I’m building these AI systems for.' }),
    h('p', { text: 'I also share practical AI tips for other Amazon sellers in my WhatsApp community. I’d love to see you there.' }),
    h('p', { text: 'Jay' }),
    h('div', { class: 'actions' },
      h('button', { class: 'btn ghost', type: 'button', text: 'Back', onclick: () => history.back() }),
      h('a', { class: 'btn', href: WHATSAPP, ...newTab, text: 'Join my WhatsApp community' })));
}

function bookingScreen() {
  const box = h('div');
  const frame = h('div', { class: 'cal' }, box);
  loadCalendly(box, frame);
  return h('section', { class: 'screen end' },
    h('h1', { tabindex: -1, text: 'Thanks. Let’s talk.' }),
    h('p', { text: 'I’d love to hear more about your business and what you want to achieve with AI. I’ll share how my team and I could work with you, and we’ll see if it feels right for both of us.' }),
    h('p', { class: 'ask', text: 'Pick a time for a short introductory call with me.' }),
    frame,
    h('div', { class: 'actions' }, h('a', { class: 'btn ghost', href: CALENDLY_URL, ...newTab, text: 'Open Calendly in a new tab' })),
    h('p', {}, 'Looking forward to meeting you,', h('br'), 'Jay'));
}

/* ---------- Calendly ---------- */

let widget;
const loadWidget = () => (widget ??= new Promise((ok, fail) => {
  document.head.append(h('script', { src: WIDGET, async: true, onload: ok, onerror: fail }));
}).catch((e) => { widget = null; throw e; }));

async function loadCalendly(box, frame) {
  // If Calendly is blocked or silent, the empty frame goes away and the new-tab link stays.
  calendlyBox = { box, frame, timer: setTimeout(() => { frame.hidden = true; }, 20000) };
  const mine = calendlyBox;
  try {
    await loadWidget();
    if (mine !== calendlyBox) return;
    const prefill = {};
    if (answers.full_name?.trim()) prefill.name = answers.full_name.trim();
    if (answers.email?.trim()) prefill.email = answers.email.trim();
    window.Calendly.initInlineWidget({ url: CALENDLY_URL, parentElement: box, resize: true, prefill, utm: { utmContent: submissionId } });
    box.querySelector('iframe')?.setAttribute('title', 'Calendly');
  } catch {
    clearTimeout(mine.timer);
    frame.hidden = true;
  }
}

window.addEventListener('message', (e) => {
  if (e.origin !== 'https://calendly.com' || !calendlyBox) return;
  if (e.source !== calendlyBox.box.querySelector('iframe')?.contentWindow) return;
  const name = e.data?.event;
  if (typeof name !== 'string' || !name.startsWith('calendly.')) return;
  // An empty Calendly page still reports a tiny height, so a small height is not proof that it loaded.
  if (name !== 'calendly.page_height' || parseInt(e.data.payload?.height, 10) > 200) {
    clearTimeout(calendlyBox.timer);
    calendlyBox.frame.hidden = false;
  }
  if (name === 'calendly.event_scheduled') reportBooking(e.data.payload);
});

/** Stored as "the browser said so". Only Calendly's signed webhook can mark a submission as booked. */
async function reportBooking(payload, left = 2) {
  const body = JSON.stringify({ submissionId, inviteeUri: payload?.invitee?.uri, eventUri: payload?.event?.uri });
  try {
    const r = await fetch(`${API}/booking-report`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body });
    if (r.status >= 500) throw new Error('retry');
  } catch { if (left) setTimeout(() => reportBooking(payload, left - 1), 2000); }
}

/* ---------- Moving between screens ---------- */

function allowed(to) {
  if (to === 'welcome' || to === 1) return to;
  if (!answers.business_model) return 1;
  if (!eligible()) return to === 'ended' ? to : 1;
  if (to === 'ended') return 1;
  // The browser's forward button must not jump over a step that still needs an answer.
  const first = Math.min(...problems().map(stepOf));
  if (first < (to === 'booking' ? 5 : to)) return first;
  if (to === 'booking' && !submissionId) return 4;
  return to;
}

function show(to) {
  screen = allowed(to);
  if (calendlyBox) { clearTimeout(calendlyBox.timer); calendlyBox = null; }
  const el = screen === 'welcome' ? welcome : screen === 'ended' ? endedScreen() : screen === 'booking' ? bookingScreen() : stepScreen(screen);
  app.replaceChildren(el);
  const heading = el.querySelector('h1');
  document.title = `${heading.textContent} | JayCademy`;
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

function go(to) { history.pushState({ screen: to }, ''); show(to); }

history.scrollRestoration = 'manual';
history.replaceState({ screen: 'welcome' }, '');
window.addEventListener('popstate', (e) => show(e.state?.screen || 'welcome'));
document.getElementById('start').addEventListener('click', () => go(1));
