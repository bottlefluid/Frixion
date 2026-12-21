// ============================================================
// FRIXION CARD SECURITY (#128): the Bank's Security tab, under what hacker.js draws there.
// window.FxCardSec.render(container, summary): hacker.js's renderBankSecurityTab calls it at the end with the hack
// summary. It draws:
// - Absolute Zero Transactions Freezer (150,000) and Flashbang Trigger (80,000) to buy (hack route, prot_buy, paid
//   like every other Bank Security item), and whether the Flashbang is armed or cooling down.
// - Transactions Freezer: the Basic one (free, 30 s cooldown) or Absolute Zero (no cooldown). It lists the Shop orders
//   that haven't arrived yet (delivery route, status), grouped by what paid for them (the Orbs balance or a card), and
//   cancels all of them or the ones paid with what you tick (delivery route, freeze { cards }). The server refunds what
//   was paid to where it came from.
// - Freeze Cards (with Absolute Zero): a switch for each card and one for all of them, frozen for hours, days, months,
//   years or forever (hack route, card_freeze { cards, until }; until 0 unfreezes).
// Every price, cooldown, refund and freeze is decided by the server; this page only asks.
// ============================================================
(function () {
'use strict';

const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const fmt = n => (Number(n) === Infinity ? '∞' : typeof fmtOrbs === 'function' ? fmtOrbs(Number(n) || 0) : Math.floor(Number(n) || 0).toLocaleString());
const say = (msg, type = '') => { if (typeof toast === 'function') toast(msg, type); };
const uidNow = () => (typeof myUid !== 'undefined' ? myUid : null);

const SEC = {
  absoluteZero: {
    name: 'Absolute Zero Transactions Freezer', cost: 150000, tag: 'MANUAL · PERMANENT',
    desc: "Cancel orders on their way with no cooldown, and freeze any of your cards for hours, days, months, years or forever. A frozen card can't pay for anything, and nobody can hack or rob it.",
    done: 'Absolute Zero is yours. No more cooldown, and you can freeze your cards now.',
  },
  flashbang: {
    name: 'Flashbang Trigger', cost: 80000, tag: 'PASSIVE · PERMANENT',
    desc: "When someone hacks or robs one of your cards, they're stuck in a white theme for 5 minutes and lose 25% of their credit score (25 points if they're at 0 or below). It goes off once an hour at most.",
    done: 'Flashbang Trigger armed.',
  },
};
const UNITS = [
  { id: 'hours', label: 'Hours', max: 876000 },
  { id: 'days', label: 'Days', max: 36500 },
  { id: 'months', label: 'Months', max: 1200 },
  { id: 'years', label: 'Years', max: 100 },
  { id: 'forever', label: 'Forever' },
];
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const MAX_FREEZE_MS = Math.round(100 * 365.25 * DAY_MS);   // the server's longest dated freeze (100 years)
const STALE_MS = 60000;   // drawing the tab asks for your orders again once the last answer is older than this
const GRACE_MS = 1000;    // (the server counts an order as here this close to its time)
const whole = v => Math.max(0, Math.floor(Number(v) || 0));

const cs = {
  container: null,     // what hacker.js handed render()
  wrap: null,          // this file's part of it
  summary: null,       // the hack summary
  dlv: null,           // the delivery route's last answer
  dlvAt: 0,            // when it came (page clock)
  dlvLoading: false,
  dlvErr: '',
  skew: 0,             // server clock minus page clock
  uid: null,           // whose orders cs.dlv are
  chosen: new Set(),   // payment sources ticked for Cancel Chosen ('orbs' or a card id)
  dur: { n: 1, unit: 'days' },
  busy: '',            // 'cancel' | 'freeze' | 'buy' while a request is out
  tick: null,
  frozenIds: [],       // cards frozen at the last paint (to notice one thawing)
  dueTimer: null,
  dueAskedAt: 0,
  bankAskedAt: 0,
};
const srvNow = () => Date.now() + cs.skew;

// ---------- server calls ----------
function call(route, body) {
  if (typeof orbsCall !== 'function') return Promise.reject(new Error('Sign in again, then try once more.'));
  return orbsCall(route, body);
}
function hackCall(action, body = {}) {
  if (typeof window.hackCall === 'function') return window.hackCall(action, body);   // (hacker.js's, the same call)
  let tz = 'UTC';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) {}
  return call('hack', { action, tz, ...body });
}
const dlvCall = (action, body = {}) => call('delivery', { action, ...body });
// Pays like every other Bank Security item: Auto-Pay first, the card picker when the server asks for a card.
function payCall(label, amount, fn) {
  return typeof window.bankWithPayment === 'function' ? window.bankWithPayment(label, amount, fn) : fn({});
}

// ---------- formatting ----------
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
function fmtLeft(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ${min % 60}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}
function fmtWhen(ms) {
  const d = new Date(Number(ms) || 0);
  const opts = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleString([], clockOpts(opts));
}
const cssKey = k => (window.CSS && typeof CSS.escape === 'function' ? CSS.escape(k) : String(k).replace(/["\\\]]/g, '\\$&'));

// ---------- cards (bank.js has them) ----------
function myCards() {
  const list = typeof window.bankGetCards === 'function' ? window.bankGetCards() : [];
  const me = uidNow();
  return (Array.isArray(list) ? list : []).filter(c => c && c.id && (!c.owner || !me || c.owner === me));
}
const bankReady = () => (typeof window.bankIsLoaded === 'function' ? !!window.bankIsLoaded() : true);
// frozenUntil: 0 or missing = not frozen, -1 = until its owner unfreezes it, else the time it thaws (ms)
function frozenAt(c, now = srvNow()) {
  const f = Number(c && c.frozenUntil) || 0;
  return f === -1 || f > now;
}
const isTrip = c => (typeof window.bankFrozenByTripwire === 'function' ? !!window.bankFrozenByTripwire(c) : false);
function frozenLine(c) {
  const f = Number(c && c.frozenUntil) || 0;
  if (f === -1) return 'Frozen forever';
  return isTrip(c) ? `Frozen by Auto-Freeze Tripwire until ${fmtWhen(f)}` : `Frozen until ${fmtWhen(f)}`;
}
const last4 = c => String((c && (c.last4 || c.number || c.id)) || '').slice(-4);
const typeLabel = c => (c && c.isMain ? 'MAIN DEBIT' : c && c.type === 'credit' ? 'CREDIT' : c && c.type === 'gift' ? 'GIFT CARD' : 'DEBIT');

// What paid for an order, as a group: 'orbs' (the Orbs balance, your Main card), one of your cards (its id), or
// 'card:<last4>' (someone else's card: you can't pick it, but Cancel All takes those orders too).
function srcInfo(src, cards, l4) {
  const main = cards.find(c => c.isMain);
  if (src === 'orbs' || (main && src === main.id)) return { name: 'Orbs balance', tag: 'MAIN DEBIT', order: 0, frozen: !!main && frozenAt(main), pick: true };
  if (src.startsWith('card:')) return { name: `Someone else's card •••• ${src.slice(5) || '----'}`, tag: '', order: 900, frozen: false, pick: false };
  const i = cards.findIndex(c => c.id === src);
  if (i >= 0) {
    const c = cards[i];
    return { name: `${c.brandName || 'Card'} •••• ${last4(c)}`, tag: typeLabel(c), order: 1 + i, frozen: frozenAt(c), pick: true };
  }
  return { name: `Card •••• ${String(l4 || src).slice(-4)}`, tag: '', order: 500, frozen: false, pick: true };
}

// The orders still on their way that the freezer can cancel, grouped by what paid for them (an order paid two ways
// shows under both):
// - your own (dlv.deliveries; paid[]: { src: 'orbs' | your card's id | 'card' (someone else's), amount, last4?, mine }),
//   except gifts someone else paid for;
// - other people's that your Orbs or cards paid for (dlv.onYourCards: { src: 'orbs' | card id, amount, last4, readyBy,
//   name, cat, count?, gift?, to? }): gifts you sent, or someone using your card.
// ownRows / otherRows are for counting what a cancel takes (the server cancels whole orders).
function groupOrders(cards, now) {
  const me = uidNow();
  const own = cs.dlv && Array.isArray(cs.dlv.deliveries) ? cs.dlv.deliveries : [];
  const others = cs.dlv && Array.isArray(cs.dlv.onYourCards) ? cs.dlv.onYourCards : [];
  const map = new Map(), ownRows = [], otherRows = [];
  let arriving = 0;
  const add = (src, l4, row) => {
    if (!map.has(src)) map.set(src, { src, info: srcInfo(src, cards, l4), rows: [], total: 0 });
    const g = map.get(src);
    g.total += row.amount;
    const had = row.d && g.rows.find(r => r.d === row.d);
    if (had) had.amount += row.amount;
    else g.rows.push(row);
  };
  for (const d of own) {
    if (!d || d.id == null) continue;
    const ready = Number(d.readyAt) || 0;
    if (ready && ready - GRACE_MS <= now) { arriving++; continue; }   // (due: it's being handed over, so it can't be cancelled)
    const paid = (Array.isArray(d.paid) && d.paid.length ? d.paid : [{ src: 'orbs', amount: d.price, mine: true }]).filter(p => p && typeof p === 'object');
    if (d.from && d.from !== me && !paid.some(p => p.mine)) continue;   // (a gift someone else paid for isn't yours to cancel)
    const srcs = new Set();
    for (const p of paid) {
      const raw = String(p.src || 'orbs');
      const src = raw !== 'orbs' && (raw === 'card' || p.mine === false) ? `card:${String(p.last4 || '').slice(-4)}` : raw;
      srcs.add(src);
      add(src, p.last4, { d, amount: whole(p.amount), ready, name: d.name || d.item, cat: d.cat, count: whole(d.count), note: '' });
    }
    ownRows.push({ order: String(d.order || d.id), srcs });
  }
  for (const r of others) {
    if (!r || typeof r !== 'object') continue;
    const ready = Number(r.readyBy) || 0;
    if (ready && ready - GRACE_MS <= now) continue;
    const src = String(r.src || 'orbs');
    add(src, r.last4, { d: null, amount: whole(r.amount), ready, name: r.name || r.item, cat: r.cat, count: whole(r.count), note: r.gift ? `Gift for ${r.to || 'someone'}` : 'Someone else used it' });
    otherRows.push({ src });
  }
  const groups = [...map.values()].sort((a, b) => a.info.order - b.info.order || a.src.localeCompare(b.src));
  return { groups, arriving, ownRows, otherRows };
}
// How many orders a cancel takes: 'all', or the picked sources (a Set). Whole orders go together.
function pickedCount(ownRows, otherRows, chosen) {
  if (chosen === 'all') return ownRows.length + otherRows.length;
  const orders = new Set(ownRows.filter(r => [...r.srcs].some(s => chosen.has(s))).map(r => r.order));
  return ownRows.filter(r => orders.has(r.order)).length + otherRows.filter(r => chosen.has(r.src)).length;
}

// ---------- the freeze length ----------
const unitOf = id => UNITS.find(u => u.id === id) || UNITS[1];
function clampN(v, unitId) {
  const u = unitOf(unitId);
  const n = Math.floor(Number(v));
  return !(n >= 1) ? 1 : Math.min(n, u.max || 1);
}
// The time a freeze picked now ends (ms), -1 for forever, 0 when the number isn't usable.
function untilFor(dur) {
  if (dur.unit === 'forever') return -1;
  const u = unitOf(dur.unit);
  const n = Math.floor(Number(dur.n));
  if (!(n >= 1)) return 0;
  const k = Math.min(n, u.max);
  const base = srvNow();
  let t;
  if (u.id === 'hours') t = base + k * HOUR_MS;
  else if (u.id === 'days') t = base + k * DAY_MS;
  else {
    const d = new Date(base);
    if (u.id === 'months') d.setMonth(d.getMonth() + k);
    else d.setFullYear(d.getFullYear() + k);
    t = d.getTime();
  }
  return Math.min(t, base + MAX_FREEZE_MS);
}
function durEndText() {
  const until = untilFor(cs.dur);
  if (until === -1) return 'Until you unfreeze it';
  return until > 0 ? `Until ${fmtWhen(until)}` : 'Pick how long';
}

// ---------- drawing ----------
function shopCardHTML(item, owned, statHTML) {
  const m = SEC[item];
  return `<div class="bsec-card${owned ? ' is-owned' : ''}">
      <div class="bsec-c-head"><span class="bsec-c-name">${e(m.name)}</span><span class="bsec-c-tag">${e(m.tag)}</span></div>
      <div class="bsec-c-desc">${e(m.desc)}</div>
      <div class="bsec-c-foot">
        <span class="bsec-c-stat">${statHTML}</span>
        <button type="button" class="btn-accent-inline slim" data-csec-buy="${item}" data-csec-key="buy-${item}"${owned || cs.busy ? ' disabled' : ''}>${owned ? 'Active' : `Buy (${fmt(m.cost)})`}</button>
      </div>
    </div>`;
}
function shopHTML(pr, az, now) {
  const fbOwned = pr.flashbang === true;
  const fbReady = Number(pr.flashbangReadyAt) || 0;
  const fbStat = !fbOwned ? `${fmt(SEC.flashbang.cost)} Orbs`
    : fbReady > now ? `Cooling down · <span data-csec-cd="${fbReady}">${fmtLeft(fbReady - now)}</span>`
    : '<span class="csec-ok">Armed</span>';
  return `<div class="bsec-grid csec-shop">
    ${shopCardHTML('absoluteZero', az, az ? '<span class="csec-ok">Owned</span> · no cooldown' : `${fmt(SEC.absoluteZero.cost)} Orbs`)}
    ${shopCardHTML('flashbang', fbOwned, fbStat)}
  </div>`;
}

function orderHTML(o, now) {
  const kinds = typeof SHOP_KIND_LABELS !== 'undefined' && SHOP_KIND_LABELS ? SHOP_KIND_LABELS : {};
  const kind = o.cat && Object.prototype.hasOwnProperty.call(kinds, o.cat) ? kinds[o.cat] : '';
  const what = o.count > 1 ? `${o.name || 'Shop items'} (${fmt(o.count)} items)` : (o.name || 'Shop item');
  const small = [kind, o.note].filter(Boolean).join(' · ');
  return `<div class="csec-item">
        <span class="csec-item-name">${e(what)}${small ? ` <small>${e(small)}</small>` : ''}</span>
        <span class="csec-item-paid">${fmt(o.amount)} Orbs</span>
        <span class="csec-eta"${o.ready ? ` title="Arrives at ${e(fmtWhen(o.ready))}"` : ''}>${o.ready ? `<span data-csec-cd="${o.ready}" data-csec-clock="1">${fmtClock(o.ready - now)}</span>` : 'On its way'}</span>
      </div>`;
}
function groupHTML(g, lock, now) {
  const pick = g.info.pick;
  const on = pick && cs.chosen.has(g.src);
  const n = g.rows.length;
  const box = pick
    ? `<input type="checkbox" data-csec-src="${e(g.src)}" data-csec-key="src-${e(g.src)}"${on ? ' checked' : ''}${lock ? ' disabled' : ''}>`
    : '<span class="csec-grp-nobox" aria-hidden="true"></span>';
  return `<div class="csec-grp${on ? ' is-on' : ''}${pick ? '' : ' is-fixed'}"${pick ? '' : ' title="Not your card, so only Cancel All takes these."'}>
      <label class="csec-grp-head">
        ${box}
        <span class="csec-grp-name">${e(g.info.name)}</span>
        ${g.info.tag ? `<span class="bci-badge">${e(g.info.tag)}</span>` : ''}
        ${g.info.frozen ? '<span class="bci-badge is-iced">Frozen</span>' : ''}
        <span class="csec-grp-meta">${n === 1 ? '1 order' : `${n} orders`} · ${fmt(g.total)} Orbs</span>
      </label>
      <div class="csec-items">${g.rows.map(o => orderHTML(o, now)).join('')}</div>
    </div>`;
}
function freezerHTML(az, cards, now) {
  const fr = (cs.dlv && cs.dlv.freezer) || {};
  const readyAt = az ? 0 : Number(fr.readyAt) || 0;
  const cooling = readyAt > now;
  const pill = az ? '<span class="csec-pill is-ready">No cooldown</span>'
    : cooling ? `<span class="csec-pill is-wait">Ready in <span data-csec-cd="${readyAt}" data-csec-clock="1">${fmtClock(readyAt - now)}</span></span>`
    : '<span class="csec-pill is-ready">Ready</span>';
  let body;
  if (!cs.dlv) {
    body = cs.dlvErr && !cs.dlvLoading
      ? `<div class="bank-empty csec-empty">Couldn't load your orders.<button type="button" class="btn-secondary slim" data-csec-retry data-csec-key="retry">Try Again</button></div>`
      : '<div class="bank-empty csec-empty">Checking your orders…</div>';
  } else {
    const { groups, arriving, ownRows, otherRows } = groupOrders(cards, now);
    [...cs.chosen].forEach(s => { if (!groups.some(g => g.src === s && g.info.pick)) cs.chosen.delete(s); });
    const lock = !!cs.busy || cooling;
    const picked = cs.chosen.size ? pickedCount(ownRows, otherRows, cs.chosen) : 0;
    const arrivingHTML = arriving ? `<div class="csec-note">${arriving === 1 ? '1 order is' : `${arriving} orders are`} arriving now.</div>` : '';
    body = groups.length
      ? `<div class="csec-groups">${groups.map(g => groupHTML(g, lock, now)).join('')}</div>${arrivingHTML}
      <div class="csec-actions">
        <button type="button" class="btn-danger slim" data-csec-cancel="all" data-csec-key="cancel-all"${lock ? ' disabled' : ''}>Cancel All Orders</button>
        <button type="button" class="btn-secondary slim" data-csec-cancel="chosen" data-csec-key="cancel-chosen"${lock || !picked ? ' disabled' : ''}>${picked ? `Cancel Chosen (${picked})` : 'Cancel Chosen'}</button>
      </div>`
      : `<div class="bank-empty csec-empty">Nothing's on its way right now.</div>${arrivingHTML}`;
  }
  return `<div class="bank-sec-title">Transactions Freezer</div>
    <div class="csec-panel">
      <div class="csec-head">
        <div class="csec-head-l"><span class="bsec-c-name">${az ? e(SEC.absoluteZero.name) : 'Basic Transactions Freezer'}</span><span class="bsec-c-tag">${az ? 'NO COOLDOWN' : 'FREE · 30S COOLDOWN'}</span></div>
        ${pill}
      </div>
      <div class="bsec-c-desc">Cancel Shop orders that haven't arrived yet, even ones someone else bought with your card. The money goes back where it came from. Tick a card (or your Orbs balance) to cancel only what it paid for.</div>
      ${body}
    </div>`;
}

function switchHTML(id, on, lock, label) {
  return `<label class="toggle-switch" title="${on ? 'Unfreeze' : 'Freeze'}"><input type="checkbox" data-csec-freeze="${e(id)}" data-csec-key="fz-${e(id)}"${on ? ' checked' : ''}${lock ? ' disabled' : ''} aria-label="${e(label)}"><span class="toggle-slider"></span></label>`;
}
function cardRowHTML(c, now, lock) {
  const fz = frozenAt(c, now);
  const name = `${c.brandName || 'Card'} •••• ${last4(c)}`;
  return `<div class="csec-card-row${fz ? ' is-frozen' : ''}">
        <div class="csec-cr-info">
          <div class="csec-cr-name">${e(name)} <span class="bci-badge">${e(typeLabel(c))}</span></div>
          <div class="csec-cr-sub">${e(fz ? frozenLine(c) : 'Not frozen')}</div>
        </div>
        ${switchHTML(c.id, fz, lock, `Freeze ${name}`)}
      </div>`;
}
function freezeCardsHTML(cards, now) {
  const lock = !!cs.busy;
  const unit = unitOf(cs.dur.unit);
  const forever = unit.id === 'forever';
  let list;
  if (!cards.length) {
    list = bankReady() ? "<div class=\"bank-empty csec-empty\">You don't have any cards yet.</div>" : '<div class="bank-empty csec-empty">Loading your cards…</div>';
  } else {
    const frozenN = cards.filter(c => frozenAt(c, now)).length;
    const all = frozenN === cards.length;
    list = `<div class="csec-cards">
      <div class="csec-card-row is-all${all ? ' is-frozen' : ''}">
        <div class="csec-cr-info"><div class="csec-cr-name">All cards</div><div class="csec-cr-sub">${frozenN ? `${frozenN} of ${cards.length} frozen` : 'None frozen'}</div></div>
        ${switchHTML('all', all, lock, 'Freeze all your cards')}
      </div>
      ${cards.map(c => cardRowHTML(c, now, lock)).join('')}
    </div>
    ${frozenN ? `<div class="csec-actions"><button type="button" class="btn-secondary slim" data-csec-unfreeze-all data-csec-key="unfreeze-all"${lock ? ' disabled' : ''}>Unfreeze All</button></div>` : ''}`;
  }
  return `<div class="bank-sec-title">Freeze Cards</div>
    <div class="csec-panel">
      <div class="bsec-c-desc">A frozen card can't pay for anything, and nobody can hack or rob it. Pick how long, then flip a card's switch. Unfreeze it whenever you want.</div>
      <div class="csec-dur">
        <span class="csec-dur-lbl">Freeze for</span>
        <input type="number" class="fld-input csec-dur-n" data-csec-key="dur-n" min="1" max="${unit.max || 1}" step="1" value="${forever ? '' : e(cs.dur.n)}"${forever ? ' disabled' : ''} aria-label="How long to freeze">
        <select class="fld-input csec-dur-unit" data-csec-key="dur-unit" aria-label="Hours, days, months, years or forever">${UNITS.map(u => `<option value="${u.id}"${u.id === unit.id ? ' selected' : ''}>${u.label}</option>`).join('')}</select>
        <span class="csec-dur-end" data-csec-dur-end>${e(durEndText())}</span>
      </div>
      ${list}
    </div>`;
}

// Someone else signed in on this page: forget the last one's orders.
function checkUser() {
  const me = uidNow();
  if (cs.uid === me) return;
  cs.uid = me;
  cs.dlv = null;
  cs.dlvAt = 0;
  cs.dlvErr = '';
  cs.skew = 0;
  cs.chosen.clear();
}

function paint() {
  const w = cs.wrap;
  if (!w || !w.isConnected) { stopTick(); return; }
  checkUser();
  const sum = cs.summary && typeof cs.summary === 'object' ? cs.summary : {};
  const pr = sum.protections && typeof sum.protections === 'object' ? sum.protections : {};
  const az = pr.absoluteZero === true || !!(cs.dlv && cs.dlv.freezer && cs.dlv.freezer.absoluteZero);
  const cards = myCards();
  const now = srvNow();
  const act = document.activeElement;
  const key = act && w.contains(act) ? act.getAttribute('data-csec-key') : null;
  w.innerHTML = shopHTML(pr, az, now) + freezerHTML(az, cards, now) + (az ? freezeCardsHTML(cards, now) : '');
  cs.frozenIds = cards.filter(c => frozenAt(c, now)).map(c => c.id);
  wire();
  if (key) {
    const el = w.querySelector(`[data-csec-key="${cssKey(key)}"]`);
    if (el && !el.disabled) { try { el.focus({ preventScroll: true }); } catch (_) {} }
  }
  startTick();
}

function wire() {
  const w = cs.wrap;
  w.querySelectorAll('[data-csec-buy]').forEach(b => { b.onclick = () => buyItem(b.dataset.csecBuy, b); });
  w.querySelectorAll('[data-csec-src]').forEach(cb => {
    cb.onchange = () => {
      if (cb.checked) cs.chosen.add(cb.dataset.csecSrc); else cs.chosen.delete(cb.dataset.csecSrc);
      paint();
    };
  });
  w.querySelectorAll('[data-csec-cancel]').forEach(b => { b.onclick = () => askCancel(b.dataset.csecCancel === 'all'); });
  const retry = w.querySelector('[data-csec-retry]');
  if (retry) retry.onclick = () => { cs.dlvErr = ''; paint(); loadOrders(true); };
  const nIn = w.querySelector('[data-csec-key="dur-n"]');
  if (nIn) {
    nIn.oninput = () => { cs.dur.n = nIn.value; showDurEnd(); };
    nIn.onchange = () => { cs.dur.n = clampN(nIn.value, cs.dur.unit); nIn.value = String(cs.dur.n); showDurEnd(); };
  }
  const uSel = w.querySelector('[data-csec-key="dur-unit"]');
  if (uSel) {
    uSel.onchange = () => {
      cs.dur.unit = unitOf(uSel.value).id;
      if (cs.dur.unit !== 'forever') cs.dur.n = clampN(cs.dur.n, cs.dur.unit);
      paint();
    };
  }
  w.querySelectorAll('[data-csec-freeze]').forEach(cb => { cb.onchange = () => onSwitch(cb); });
  const ua = w.querySelector('[data-csec-unfreeze-all]');
  if (ua) ua.onclick = () => setFreeze('all', 0);
}
function showDurEnd() {
  const el = cs.wrap && cs.wrap.querySelector('[data-csec-dur-end]');
  if (el) el.textContent = durEndText();
}

// ---------- countdowns ----------
function startTick() { if (!cs.tick) cs.tick = setInterval(tick, 1000); }
function stopTick() { if (cs.tick) { clearInterval(cs.tick); cs.tick = null; } }
function tick() {
  if (!cs.wrap || !cs.wrap.isConnected) { stopTick(); return; }
  if (document.hidden) return;
  const now = srvNow();
  let redraw = false, orderDue = false;
  cs.wrap.querySelectorAll('[data-csec-cd]').forEach(el => {
    const left = (Number(el.dataset.csecCd) || 0) - now;
    if (left <= 0) {
      redraw = true;
      if (el.closest('.csec-item')) orderDue = true;
      return;
    }
    el.textContent = el.dataset.csecClock ? fmtClock(left) : fmtLeft(left);
  });
  if (!redraw && cs.frozenIds.length) {
    const cards = myCards();
    redraw = cs.frozenIds.some(id => { const c = cards.find(x => x.id === id); return !c || !frozenAt(c, now); });
  }
  if (redraw && !cs.busy) paint();
  if (orderDue) dueRefresh();
}
// An order's timer ran out. shop-plus.js's timer claims it; ask again a bit later so the list here catches up.
function dueRefresh() {
  if (cs.dueTimer || Date.now() - cs.dueAskedAt < 5000) return;
  cs.dueTimer = setTimeout(() => {
    cs.dueTimer = null;
    cs.dueAskedAt = Date.now();
    if (cs.wrap && cs.wrap.isConnected) loadOrders(true);
  }, 2500);
}

// ---------- orders (delivery route) ----------
function takeOrders(res) {
  if (!res || typeof res !== 'object') return;
  if (Number(res.now) > 0) cs.skew = Number(res.now) - Date.now();
  cs.dlv = res;
  cs.dlvAt = Date.now();
  cs.dlvErr = '';
  // Any delivery call hands over what's arrived. shop-plus.js takes the whole answer (its Delivery tab and the Shop's
  // "On its way" buttons change at once, and it puts what arrived in the owned lists and says so); without it, say so here.
  const sp = window.FxShopPlus;
  if (sp && typeof sp.takeAnswer === 'function') { try { sp.takeAnswer(res); } catch (_) {} return; }
  const got = Array.isArray(res.granted) ? res.granted.filter(g => g && typeof g === 'object' && (g.name || g.item)) : [];
  if (!got.length) return;
  if (sp && typeof sp.afterBuy === 'function') {
    try { sp.afterBuy({ now: res.now, granted: got }); } catch (_) {}
  } else {
    say(got.length === 1 ? `${got[0].name || got[0].item} just arrived.` : `${got.length} things just arrived.`, 'success');
  }
}
function shopPlusRefresh() {
  const sp = window.FxShopPlus;
  if (sp && typeof sp.refresh === 'function') { try { sp.refresh(); } catch (_) {} }
}
async function loadOrders(force = false) {
  const uid = uidNow();
  if (!uid || cs.dlvLoading) return;
  checkUser();
  if (!force && cs.dlvAt && Date.now() - cs.dlvAt < STALE_MS) return;
  cs.dlvLoading = true;
  try {
    const res = await dlvCall('status');
    if (uidNow() === uid) takeOrders(res);
  } catch (err) {
    if (uidNow() === uid) cs.dlvErr = (err && err.message) || 'error';
  } finally {
    cs.dlvLoading = false;
    if (uidNow() === uid) cs.dlvAt = Date.now();   // (an error too, so drawing the tab doesn't ask again every time)
    paint();
  }
}

const countOf = v => (Array.isArray(v) ? v.length : Math.max(0, Math.floor(Number(v) || 0)));
function refundOf(res) {
  const v = res && res.refunded;
  if (Array.isArray(v)) return v.reduce((s, x) => s + (typeof x === 'number' ? x : Number(x && (x.amount != null ? x.amount : x.refunded)) || 0), 0);
  if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + (Number(x) || 0), 0);
  if (Number(v) > 0) return Number(v);
  const gone = res && Array.isArray(res.cancelled) ? res.cancelled : [];   // (cancelled orders with what paid for them)
  return gone.reduce((s, d) => s + (Array.isArray(d && d.paid) ? d.paid.reduce((t, p) => t + (Number(p && p.amount) || 0), 0) : 0), 0);
}

function askCancel(all) {
  if (cs.busy) return;
  const cards = all ? 'all' : [...cs.chosen];
  if (!all && !cards.length) return;
  const run = () => cancelOrders(cards);
  if (typeof confirmAction !== 'function') { run(); return; }
  confirmAction({
    title: all ? 'Cancel all orders?' : 'Cancel these orders?',
    body: all
      ? "Everything that hasn't arrived yet gets cancelled, and the money goes back where it came from."
      : "Orders paid with what you ticked get cancelled, and the money goes back where it came from.",
    confirmLabel: 'Yes, Cancel Them',
    danger: true,
    onConfirm: run,
  });
}
async function cancelOrders(cards) {
  if (cs.busy) return;
  cs.busy = 'cancel';
  paint();
  let failed = false;
  try {
    // answer: the usual delivery answer + cancelled (how many), refunded (Orbs back to you), cancelledItems, refunds
    const res = await dlvCall('freeze', { cards });
    takeOrders(res);
    const n = countOf(res && res.cancelled);
    const back = refundOf(res);
    cs.chosen.clear();
    if (n) {
      const one = n === 1 && Array.isArray(res.cancelledItems) && res.cancelledItems[0] && res.cancelledItems[0].name;
      say(`Cancelled ${one ? String(one) : n === 1 ? '1 order' : `${n} orders`}${back > 0 ? ` and got ${fmt(back)} Orbs back` : ''}.`, 'success');
      // money back on a card shows with the next bank summary (the Orbs balance updates by itself)
      const toCards = Array.isArray(res.refunds) ? res.refunds.some(x => x && x.to && x.to !== 'orbs') : cards === 'all' || cards.some(s => s !== 'orbs');
      if (toCards && typeof window.bankRefresh === 'function') window.bankRefresh();
      shopPlusRefresh();
    } else {
      say('There was nothing left to cancel.');
    }
  } catch (err) {
    failed = true;
    say((err && err.message) || "Couldn't cancel those.", 'error');
  } finally {
    cs.busy = '';
    paint();
  }
  if (failed) loadOrders(true);   // (the cooldown, or orders that just arrived: show what's true now)
}

// ---------- hack route (buying, freezing cards) ----------
// The answers carry the hack summary. hacker.js keeps it to itself: hand it over if hacker.js offers a way, else bring
// the parts these answers change up to date, so the Security tab it draws next shows them.
function applyHack(res) {
  if (!res || typeof res !== 'object') return;
  if (typeof window.hackApplyState === 'function') {
    try { window.hackApplyState(res); } catch (_) {}
  } else {
    const s = typeof window.hackState === 'function' ? window.hackState() : null;
    if (s && typeof s === 'object') ['protections', 'hackAlerts'].forEach(k => { if (res[k] !== undefined) s[k] = res[k]; });
  }
  if (res.protections !== undefined) cs.summary = { ...(cs.summary || {}), protections: res.protections };
}

async function buyItem(item, btn) {
  const m = SEC[item];
  if (!m || cs.busy) return;
  cs.busy = 'buy';
  if (btn) btn.disabled = true;
  try {
    const res = await payCall(m.name, m.cost, extra => hackCall('prot_buy', { item, ...extra }));
    applyHack(res);
    if (res && res.egg && typeof eggFind === 'function') eggFind(res.egg);
    if (item === 'absoluteZero' && cs.dlv) cs.dlv = { ...cs.dlv, freezer: { ...(cs.dlv.freezer || {}), absoluteZero: true, readyAt: 0 } };
    say(m.done, 'success');
    if (typeof window.bankRefresh === 'function') window.bankRefresh();
  } catch (err) {
    if (!(err && err.cancelled)) say((err && err.message) || "Couldn't buy that.", 'error');
  } finally {
    cs.busy = '';
    paint();
  }
}

function onSwitch(cb) {
  const id = cb.dataset.csecFreeze;
  const cards = id === 'all' ? 'all' : [id];
  if (!cb.checked) { setFreeze(cards, 0); return; }
  const until = untilFor(cs.dur);
  if (until !== -1 && !(until > srvNow())) {
    cb.checked = false;
    say('Pick how long to freeze it for.', 'error');
    return;
  }
  setFreeze(cards, until);
}
function freezeToast(all, n, until) {
  if (!until) return all ? 'All your cards are unfrozen.' : n === 1 ? 'Card unfrozen.' : `${n} cards unfrozen.`;
  const what = all ? 'All your cards are' : n === 1 ? 'Your card is' : `${n} cards are`;
  if (until === -1) return `${what} frozen until you unfreeze ${all || n !== 1 ? 'them' : 'it'}.`;
  return `${what} frozen until ${fmtWhen(until)}.`;
}
async function setFreeze(cards, until) {
  if (cs.busy) return;
  cs.busy = 'freeze';
  paint();
  try {
    const res = await hackCall('card_freeze', { cards, until });
    applyHack(res);
    if (res && res.egg && typeof eggFind === 'function') eggFind(res.egg);
    const real = res && res.until != null && Number.isFinite(Number(res.until)) ? Number(res.until) : until;
    // card_freeze answers frozenCards: [{ id, last4, type, isMain, frozenUntil }]; without it, go by what was asked
    // and get the bank summary again to be sure.
    const told = Array.isArray(res && res.frozenCards) ? res.frozenCards : Array.isArray(res && res.cards) ? res.cards : null;
    const list = told || (cards === 'all' ? myCards().map(c => c.id) : cards).map(id => ({ id }));
    if (typeof window.bankPatchCards === 'function') {
      window.bankPatchCards(list.map(c => ({ id: c.id, frozenUntil: c.frozenUntil != null ? c.frozenUntil : real })));
    }
    if (!told && typeof window.bankRefresh === 'function') window.bankRefresh();
    say(freezeToast(cards === 'all', list.length, real), 'success');
  } catch (err) {
    say((err && err.message) || "Couldn't do that.", 'error');
  } finally {
    cs.busy = '';
    paint();
  }
}

// ---------- entry ----------
function render(container, summary) {
  if (!container || typeof container.appendChild !== 'function') return;
  if (summary && typeof summary === 'object') cs.summary = summary;
  else if (!cs.summary) cs.summary = window.fxHackSummary || (typeof window.hackState === 'function' ? window.hackState() : null) || {};
  cs.container = container;
  let w = null;
  for (const ch of container.children) { if (ch.classList && ch.classList.contains('csec-wrap')) { w = ch; break; } }
  if (!w) {
    w = document.createElement('div');
    w.className = 'csec-wrap';
    container.appendChild(w);
  }
  cs.wrap = w;
  paint();
  loadOrders(false);
  if (!bankReady() && typeof window.bankEnsureLoaded === 'function' && Date.now() - cs.bankAskedAt > 30000) {
    cs.bankAskedAt = Date.now();
    window.bankEnsureLoaded();
  }
}

// A new hack summary (hacker.js sends one after every status update): draw again, unless a field here is being typed in.
document.addEventListener('fx-hack-summary', ev => {
  const s = ev && ev.detail;
  if (s && typeof s === 'object') cs.summary = s;
  if (!cs.wrap || !cs.wrap.isConnected || cs.busy) return;
  const act = document.activeElement;
  if (act && cs.wrap.contains(act) && (act.tagName === 'SELECT' || (act.tagName === 'INPUT' && act.type !== 'checkbox'))) return;
  paint();
});

window.FxCardSec = {
  render,
  // asks for your orders again (only while the Security tab shows them)
  refresh() { if (cs.wrap && cs.wrap.isConnected) loadOrders(true); },
};
})();
