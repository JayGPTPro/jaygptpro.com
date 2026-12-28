import { FORM_VERSION, MESSAGES, bookingUrl, validateAnswers } from './schema.js?v=2026-12-28.1';

const API = document.querySelector('meta[name=form-api]').content;
const form = document.getElementById('form');
const button = document.getElementById('go');
const saveErr = document.getElementById('save-err');
const opening = document.getElementById('opening');
const LABEL = button.textContent;
// One key per visit: sending again updates the same answers instead of adding a second copy.
const requestKey = crypto.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
let busy = false;

function setBusy(on, text = LABEL) {
  busy = on;
  button.textContent = text;
  if (on) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
}

function showError(id, text) {
  document.getElementById(`${id}-err`).textContent = text;
  const input = document.getElementById(id);
  if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}
for (const id of ['full_name', 'email']) document.getElementById(id).addEventListener('input', () => showError(id, ''));

for (const clear of form.querySelectorAll('[data-clear]')) {
  const inputs = [...form.querySelectorAll(`input[name=${clear.dataset.clear}]`)];
  const sync = () => { clear.hidden = !inputs.some((i) => i.checked); };
  inputs.forEach((i) => i.addEventListener('change', sync));
  clear.addEventListener('click', () => { inputs.forEach((i) => { i.checked = false; }); sync(); inputs[0].focus(); });
  addEventListener('pageshow', sync);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const { errors, answers } = validateAnswers(Object.fromEntries(new FormData(form)));
  for (const id of ['full_name', 'email']) showError(id, errors.includes(id) ? MESSAGES[id === 'email' && form.elements.email.value.trim() ? 'email_format' : id] : '');
  if (errors.length) return document.getElementById(errors[0])?.focus();

  saveErr.textContent = '';
  setBusy(true, 'Saving…');
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(`${API}/submissions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ requestKey, formVersion: FORM_VERSION, answers }) });
    if (!r.ok) throw new Error('save failed');
    const url = bookingUrl((await r.json()).id, answers);
    document.getElementById('calendar').href = url;
    opening.hidden = false;
    button.textContent = 'Opening the calendar…';
    location.assign(url);
    // Still here after a while: let them press again.
    setTimeout(() => setBusy(false), 8000);
  } catch {
    saveErr.textContent = 'Your answers couldn’t be saved. Please try again.';
    setBusy(false, 'Try again');
  } finally { clearTimeout(timer); }
});

// Coming back from Calendly with the Back button: the answers are still here and can be sent again.
addEventListener('pageshow', (e) => { if (e.persisted) setBusy(false); });
