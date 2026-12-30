// Red Envelopes in chat, for the Lunar New Year Event: an entry in the menu of the plus next to the message box, the window to
// fill one, and its card in the chat. season-pass.js loads this file (and event-6.css) once the server says the event is on.
// The shares and who may open one are the server's part (functions/_lib/frixion-envelopes.js).
import { envelope, coin, RED, GOLD, knotMark } from './season-art-8.js?v=1';

const MOST = 50, LEAST = 10, HOURS = 24 * 3600000, TEXT = /^Red Envelope: ([\d,]{1,14}) Orbs for (\d{1,2}) (?:person|people)\. ENV-([B-DF-HJ-NP-TV-XZ2-9]{12})$/, SAVED = 'frixion_red_envelopes';
let F = null, item = null, win = null, busy = false, on = false;
const $ = id => document.getElementById(id), safe = s => esc(String(s)), nice = k => Number(k).toLocaleString('en-US'), nameOf = u => displayNameOf(profileCache[u] || { username: u }), orbs = k => (k === 1 ? '1 Orb' : `${nice(k)} Orbs`);
const got = () => { try { const o = JSON.parse(localStorage.getItem(SAVED)); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const keep = (id, n) => { try { const o = got(); delete o[id]; o[id] = n; localStorage.setItem(SAVED, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-80)))); } catch (e) {} };
const svg = (box, inner, cls = '') => `<svg viewBox="${box}"${cls ? ` class="${cls}"` : ''} aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const timeOf = m => (m.createdAt ? (m.createdAt.toMillis ? m.createdAt.toMillis() : new Date(m.createdAt).getTime()) : Date.now());

// ---------- the card in a chat ----------
window.eventCardHTML = m => {
  const g = m && !m.edited ? TEXT.exec(m.text || '') : null; if (!g) return '';
  const id = g[3], total = Number(g[1].replace(/,/g, '')), people = Number(g[2]), mine = m.uid === myUid, had = got()[id], over = Date.now() - timeOf(m) > HOURS;
  const label = had > 0 || had === 0 || mine ? 'See who opened it' : 'Open';
  return `<div class="re-card">${svg('-26 -36 52 72', envelope(0, 0, 1, 0, ['#e8a52c', '#fff0bd', '#a8640f']))}<div class="re-card-t"><b>Red Envelope</b><span>${orbs(total)} for ${people} ${people === 1 ? 'person' : 'people'}</span>${had > 0 ? `<i>You got ${orbs(had)}</i>` : ''}${over ? '<i>Ended</i>' : `<button type="button" class="re-btn" data-re="${id}">${label}</button>`}</div></div>`;
};

// ---------- the windows ----------
function show(html, cls) {
  if (!win) {
    win = document.createElement('div'); win.id = 'red-envelope-modal'; win.className = 'modal-overlay hidden'; document.body.appendChild(win);
    win.addEventListener('click', e => { if (e.target === win || e.target.closest('[data-re-close]')) closeModal(win.id); else if (e.target.closest('[data-re-send]')) send(e.target.closest('[data-re-send]')); });
    win.addEventListener('input', sums);
    win.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { const b = win.querySelector('[data-re-send]'); if (b) send(b); } });
  }
  win.innerHTML = `<div class="modal-box re-win ${cls}" role="dialog" aria-modal="true" aria-label="Red Envelope">${html}</div>`; openModal(win.id);
}
const shut = '<span class="x" data-re-close role="button" aria-label="Close"><svg class="ico-x" style="pointer-events:none" viewBox="4 4 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></span>';
function here() {
  const t = snapshotCurrentTarget(), room = ssCurrentRoomKey(); if (!room) return null;
  const { server } = targetPlace(t), all = server ? server.members || [] : t.gdmId && t.view === 'groupdm' ? ((window.__myGroupDMs || []).find(g => g.id === t.gdmId) || {}).participants || [] : [myUid, 'the other one'];
  return { target: t, room, others: all.filter(u => u !== myUid).length };
}
let place = null;
function ask() {
  place = here(); if (!place) return toast('Open a chat first.'); if (!place.others) return toast('Nobody else is here.');
  const most = Math.min(MOST, place.others);
  show(`<div class="modal-header-row"><h2>Red Envelope</h2>${shut}</div><p class="desc">Everyone who opens it gets a random share. What nobody opened comes back to you after 24 hours.</p>
    <div class="field"><label for="re-amount">How many Orbs</label><input type="number" id="re-amount" min="${LEAST}" step="1" placeholder="5000" inputmode="numeric"></div>
    ${most > 1 ? `<div class="field"><label for="re-people">For how many people (up to ${most})</label><input type="number" id="re-people" min="1" max="${most}" step="1" value="${Math.min(5, most)}" inputmode="numeric"></div>` : ''}
    <p class="re-sum" id="re-sum"></p><div class="modal-actions"><button type="button" class="btn-secondary" data-re-close>Cancel</button><button type="button" class="re-btn" data-re-send disabled>Send</button></div>`, 'is-ask');
  sums(); setTimeout(() => { const i = $('re-amount'); if (i) i.focus(); }, 60);
}
const filled = () => { const most = Math.min(MOST, place ? place.others : 1), p = $('re-people'), amount = Math.floor(Number(($('re-amount') || {}).value)), people = p ? Math.floor(Number(p.value)) : 1; return { amount, people, most, ok: amount >= people * LEAST && people >= 1 && people <= most }; };
function sums() {
  const s = $('re-sum'); if (!s || !place) return; const p = $('re-people'); if (p && Number(p.value) > Math.min(MOST, place.others)) p.value = Math.min(MOST, place.others);
  const { amount, people, ok } = filled(); win.querySelector('[data-re-send]').disabled = busy || !ok;
  s.textContent = ok ? (people === 1 ? `One person gets all ${orbs(amount)}.` : `About ${orbs(Math.round(amount / people))} each.`) : `At least ${LEAST} Orbs for each person.`;
}
async function send(btn) {
  const { amount, people, ok } = filled(); if (!ok || busy || !place) return;
  if (typeof bankGuardAction === 'function' && !bankGuardAction('send Red Envelopes')) return;
  if (F.testing()) { closeModal(win.id); toast('This is a test, so nothing was sent.'); return; }
  busy = true; btn.disabled = true; const { target, room } = place; let r = null;
  try {
    r = await bankWithPayment(`Red Envelope, ${fmtOrbs(amount)} Orbs`, amount, pay => orbsCall('envelope', { action: 'send', room, amount, people, ...pay }));
    if (r && r.id) {
      try { await sendToCurrentConversation({ text: `Red Envelope: ${nice(amount)} Orbs for ${people} ${people === 1 ? 'person' : 'people'}. ENV-${r.id}`, uid: myUid, username: myProfile.username, createdAt: FieldValue.serverTimestamp() }, target); }
      catch (e) { await orbsCall('envelope', { action: 'cancel', id: r.id }).catch(() => {}); throw e; }     // (nobody could see it: the Orbs come right back)
      closeModal(win.id);
    }
  } catch (e) { toast(e.message || 'Could not send it.', 'error'); }
  finally { busy = false; if (btn.isConnected) sums(); settleOrbs(); if (typeof bankRefresh === 'function') bankRefresh(); }
}
const flap = `<g class="re-pull"><path d="M-36-50H36V20H-36z" fill="#fff3cf"/>${coin(0, -18, 1.6)}</g>`;
const big = `<ellipse cy="82" rx="52" ry="7" fill="#000" opacity=".25"/><path d="M-48-58H48V74Q48 78 44 78H-44Q-48 78-48 74z" fill="${RED[2]}"/>${flap}<path d="M-48-30Q0 22 48-30V74Q48 78 44 78H-44Q-48 78-48 74z" fill="${RED[0]}"/><path d="M-48-30Q0 22 48-30" stroke="${GOLD[0]}" stroke-width="3"/>${knotMark(0, 42, 1.3)}<g class="re-flap"><path d="M-48-54Q-48-60-42-60H42Q48-60 48-54V-32Q0 20-48-32z" fill="#a81c26"/><path d="M-48-32Q0 20 48-32" stroke="${GOLD[0]}" stroke-width="3.400"/><circle cy="-12" r="13" fill="${GOLD[0]}"/><circle cy="-12" r="8" stroke="${GOLD[2]}" stroke-width="2"/></g>`;
function result(e, fresh, late) {
  const done = e.opened.length >= e.people, top = done && e.people > 1 ? Math.max(...e.opened.map(o => o.n)) : 0, left = e.amount - e.opened.reduce((a, o) => a + o.n, 0);
  show(`${shut}<div class="re-top">${svg('-70 -118 140 212', big, fresh ? 'is-fresh' : '')}<h2>${e.mine ? orbs(e.mine) : late ? 'All shares are gone' : `From ${safe(nameOf(e.from))}`}</h2><p>${e.mine ? `From ${safe(nameOf(e.from))}'s Red Envelope` : `${orbs(e.amount)} for ${e.people} ${e.people === 1 ? 'person' : 'people'}`}</p></div>
    <div class="re-count"><span>${e.opened.length} of ${e.people} opened</span>${left ? `<span>${orbs(left)} left</span>` : ''}</div>
    ${e.opened.length ? `<ul class="re-list">${e.opened.map(o => `<li><b>${safe(nameOf(o.name))}</b>${top && o.n === top ? '<i>Most</i>' : ''}<span>${orbs(o.n)}</span></li>`).join('')}</ul>` : ''}`, 'is-open');
}
async function open(btn) {
  if (busy) return; const id = btn.dataset.re; busy = true; btn.disabled = true;
  try {
    const r = await orbsCall('envelope', { action: 'open', id }), e = r.envelope;
    if (e.mine || r.late) keep(id, e.mine);
    await Promise.all(e.opened.map(o => (typeof getProfile === 'function' ? getProfile(o.name) : null))).catch(() => {});
    result(e, !!r.got, r.late); if (r.got) { settleOrbs(); if (typeof bankRefresh === 'function') bankRefresh(); }
    renderMessages(lastRawMessages);
  } catch (e) { toast(e.message || 'Could not open it.', 'error'); if (e.status === 410) { btn.textContent = 'Ended'; return; } btn.disabled = false; }
  finally { busy = false; }
}

// ---------- the entry in the plus menu, as long as the event is on ----------
function menu() {
  const e = F.eventNow(), now = !!(e && e.id === 'lunarfest'); if (now === on && (!now || (item && item.isConnected))) return; on = now;
  if (!now) { if (item) item.remove(); return; }
  if (!item) { item = document.createElement('button'); item.type = 'button'; item.id = 'red-envelope-menu'; item.innerHTML = `<span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.500" y="3" width="13" height="18" rx="1.800"/><path d="M5.500 7.500c3.500 4 9.500 4 13 0"/><circle cx="12" cy="11.500" r="1.900"/></svg></span>Red Envelope`; item.onclick = () => { $('composer-action-menu').classList.add('hidden'); ask(); }; }
  const after = $('create-poll-menu'); if (after) after.after(item);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-re]'); if (b && !b.disabled && F && (typeof bankGuardAction !== 'function' || bankGuardAction('open Red Envelopes'))) open(b); });

export function start(season) {
  if (F) return; F = season; menu(); setInterval(menu, 5000);
  if (Array.isArray(lastRawMessages) && lastRawMessages.some(m => TEXT.test(m.text || ''))) renderMessages(lastRawMessages);
}
