// The team's view of the answers and the bookings. The server checks who is asking before it sends anything.
import { QUESTIONS } from '/vault-members/schema.js?v=2026-12-28.1';

const meta = (name) => document.querySelector(`meta[name=${name}]`)?.content;
const API = meta('form-api');
const PREVIEW = meta('team-token'); // local preview only, the build removes it
const app = document.getElementById('app');
const refresh = document.getElementById('refresh'), signout = document.getElementById('signout');

// Same sign-in as the Content Desk (publishable key, safe in a browser). Signed in there means signed in here.
const sb = PREVIEW ? null : window.supabase?.createClient('https://sjdcvjunibwxkwqzjitw.supabase.co', 'sb_publishable_EByrqj6P7ZrIna3Q7QYfMQ_VaVbDsy3',
  { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });

const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...kids.filter(Boolean));
  return el;
};
const box = (...kids) => app.replaceChildren(h('div', { class: 'box' }, ...kids));
const time = (iso) => new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function person(p) {
  const a = p.answers;
  const right = p.status === 'booked' ? (p.meeting_at ? time(p.meeting_at) : 'Booked') : p.status === 'canceled' ? 'Canceled' : `Sent ${day(p.submitted_at)}`;
  const list = h('dl');
  for (const q of QUESTIONS) {
    if (q.id === 'full_name') continue;
    const label = (raw) => q.options?.find((x) => x.id === raw)?.label || raw;
    const v = label(a[q.id]);
    const dd = h('dd', v ? {} : { class: 'none', text: 'No answer' });
    if (v) dd.append(q.id === 'email' ? h('a', { href: `mailto:${encodeURIComponent(v)}`, text: v }) : v);
    list.append(h('dt', { text: q.title }), dd, ...(p.earlier[q.id] || []).map((x) => h('dd', { class: 'none', text: `Earlier answer: ${label(x)}` })));
  }
  if (p.submitted_at) list.append(h('dt', { text: 'Answers sent' }), h('dd', { text: time(p.submitted_at) }));
  return h('details', {}, h('summary', {}, h('b', { text: [a.full_name || a.email || 'No name', ...(p.earlier.full_name || [])].join(' / ') }), h('span', { class: 'when', text: right }),
    h('span', { class: 'sub', text: p.submitted_at ? a.company || a.email || '' : 'Booked in Calendly without filling in the questions' })), list);
}

function section(title, note, rows) {
  return h('section', {}, h('h2', { text: `${title} (${rows.length})` }), h('p', { class: 'note', text: note }),
    rows.length ? h('div', { class: 'list' }, ...rows.map(person)) : null);
}

function render(people) {
  const at = (p) => Date.parse(p.meeting_at), now = Date.now(), HOUR = 36e5;
  const booked = people.filter((p) => p.status === 'booked');
  const past = booked.filter((p) => at(p) + HOUR < now).sort((a, b) => at(b) - at(a));
  const next = booked.filter((p) => !past.includes(p)).sort((a, b) => at(a) - at(b));
  const open = people.filter((p) => p.status !== 'booked');
  app.replaceChildren(
    section('Booked', 'Next session first. Click a name to read the answers.', next),
    section('Answered, not booked', 'They sent the form but have no session. Canceled means they booked and then canceled.', open),
    past.length ? section('Past sessions', 'Most recent first.', past) : '');
}

async function load() {
  refresh.hidden = signout.hidden = true;
  app.replaceChildren(h('p', { text: 'Loading…' }));
  try {
    if (!PREVIEW && !sb) throw new Error('sign-in did not load');
    const session = PREVIEW ? null : (await sb.auth.getSession()).data.session;
    if (!PREVIEW && !session) {
      return box(h('p', { text: 'For Jay and the team. Use the same Google account as on the Content Desk.' }),
        h('button', { type: 'button', class: 'main', text: 'Sign in with Google', onclick: signIn }));
    }
    signout.hidden = Boolean(PREVIEW);
    const r = await fetch(`${API}/team`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PREVIEW || session.access_token}` }, body: '{}' });
    if (r.status === 403) return box(h('p', { text: `${session?.user?.email || 'This account'} is not on the team list. Sign out and use another account, or ask Jay to add it on the Content Desk.` }));
    if (!r.ok) throw new Error(String(r.status));
    render((await r.json()).people);
    refresh.hidden = false;
  } catch {
    box(h('p', { text: 'The list could not be loaded. Check the connection and try again.' }), h('button', { type: 'button', text: 'Try again', onclick: load }));
  }
}

const signIn = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
refresh.addEventListener('click', load);
// "local": signs out of this browser only, not of the person's other devices.
signout.addEventListener('click', async () => { await sb.auth.signOut({ scope: 'local' }); load(); });
load();
