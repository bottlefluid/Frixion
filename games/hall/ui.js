// The Main Hall: everything on the screen: the ten slots, the backpack, the wallet, the phone, the ATMs and the shop windows.
// hall.js calls these, and what a button does is in its UI object. What Frixion knows (cards, the Shop, chats) comes from
// FrixionGameAPI.hall in script.js. Plain words, dark green enamel, cream and brass, like the signs over the shops.
import { LEVELS, LEVEL_NAMES } from '../ocrng/card.js';
import { FREE_ICON } from '../ocrng/freecam.js';
import { SHOPS, CASH_STEPS, CASH_MAX, LOAN_MIN, LOAN_TIMES } from './rules.js';
import { LOOKS } from './shops.js';
import { HALL, UNITS } from './arch.js';

const H = () => window.FrixionGameAPI.hall, esc = s => window.FrixionGameAPI.esc(String(s ?? '')), INK = '#f3ead6', GREEN = '#1f3a33', BRASS = '#c9a24a';
const svg = (d, box = 40) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`, R = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`, O = (x, y, r, c, q = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${q}" fill="${c}"/>`, D = (d, c, s = 0) => `<path d="${d}" fill="${s ? 'none' : c}"${s ? ` stroke="${c}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const ORB = '<span class="orb-ic"></span>';
const PIC = {
  wallet: svg(R(4, 10, 31, 23, '#6b3f2a', 4) + R(4, 10, 31, 7, '#53301f', 3) + R(7, 7, 24, 8, '#3f7a63', 2) + R(9, 5, 20, 8, '#c9a24a', 2) + R(4, 14, 31, 19, '#7d4a31', 4) + D('M7.500 17.500h24', '#d9b48a', 0.9) + R(25, 19, 12, 9, '#53301f', 3) + O(30, 23.5, 2, BRASS)),
  phone: svg(R(10, 3, 20, 34, '#20242c', 4) + R(12, 6, 16, 27, '#2f5a4e', 2) + D('M14 31v-8a6 6 0 0 1 12 0v8', BRASS, 1.4) + O(20, 13, 3.4, '#b5473c') + R(17.5, 34, 5, 1.300, '#6d7480', 0.6)),
  cash: svg(R(5, 12, 30, 18, '#2f6b52', 2) + R(3, 9, 30, 18, '#5a9b7c', 2) + R(5, 11, 26, 14, '#79b596', 1.5) + O(18, 18, 5.5, '#efe6d4') + O(18, 18, 3.6, '#c9a24a') + O(17, 17, 1.1, '#fff6dc')),
};
const card = c => `<i class="mh-card" style="--a:${c.colors[0]};--b:${c.colors[1]}"></i>`;
const bag = shop => { const L = LOOKS[shop] || {}, c = L.paint || '#6b2f2a', two = (L.awning || [])[0] || BRASS; return svg(D('M14 13V9.500a6 6 0 0 1 12 0V13', '#d8c39a', 2) + D('M7 12h26l2 24H5z', c) + D('M29 12h4l2 24h-4z', 'rgba(0,0,0,.18)') + R(12, 20, 16, 9, '#f3ead6', 1.5) + R(14.5, 23.600, 11, 1.8, two, 0.9)); };
const icon = t => (t.kind === 'card' ? card(t.card) : t.kind === 'bag' ? bag(t.shop) : PIC[t.kind]);
const L1 = d => D(d, 'currentColor', 2.6), MENU = [['backpack', 'Backpack', L1('M10 16a10 9 0 0 1 20 0v17a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2zM15 8a5 5 0 0 1 10 0M14 24h12v11M14 24v11')], ['phone', 'Phone', L1('M12 5h16a2 2 0 0 1 2 2v26a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM18 30h4')], ['map', 'Directory', L1('M7 34V15a13 10 0 0 1 26 0v19zM20 34V6M7 22h26')], ['settings', 'Settings', D('M7 12h26M7 20h26M7 28h26', 'currentColor', 2.6) + O(14, 12, 4, 'currentColor') + O(26, 20, 4, 'currentColor') + O(17, 28, 4, 'currentColor')], ['emotes', 'Emotes', O(20, 9, 5, 'currentColor') + D('M20 15v11M20 18l-9-5M20 18l9-5M20 26l-6 9M20 26l6 9', 'currentColor', 2.8)], ['freecam', 'Freecam', FREE_ICON, 24], ['leave', 'Leave', D('M17 7H8v26h9M16 20h17M27 13l7 7-7 7', 'currentColor', 2.6)]];
const X = svg(L1('M11 11l18 18M29 11L11 29')), BACK = svg(L1('M24 9L13 20l11 11'));
const APPS = [['frixion', 'Frixion', '<img src="icons/apple-touch-icon.png" alt="" draggable="false">'], ['music', 'Frixion Music', svg(R(0, 0, 40, 40, '#b5473c') + O(20, 20, 12.5, '#20242c') + D('M12.500 20a7.500 7.500 0 0 1 7.500-7.500M27.500 20a7.500 7.500 0 0 1-7.500 7.500', '#59606c', 1.1) + O(20, 20, 4.6, INK) + O(20, 20, 1.2, '#20242c'))], ['cash', 'Frixion Cash', svg(R(0, 0, 40, 40, '#2f6b52') + O(20, 20, 11, '#efe6d4') + O(20, 20, 7.5, BRASS) + O(17.8, 17.8, 2.2, '#fff6dc'))], ['map', 'Directory', svg(R(0, 0, 40, 40, '#7a2f33') + D('M9 32V17a11 9 0 0 1 22 0v15zM20 32V8M9 22h22', INK, 2.2))]];
const PLAY = svg(D('M14 9.500v21l17-10.500z', 'currentColor')), PAUSE = svg(R(12, 10, 5.500, 20, 'currentColor', 1.2) + R(22.500, 10, 5.500, 20, 'currentColor', 1.2)), NEXT = svg(D('M11 10.500v19l13.500-9.500z', 'currentColor') + R(26, 10.500, 3.600, 19, 'currentColor', 1)), PREV = svg(D('M29 10.500v19L15.500 20z', 'currentColor') + R(10.400, 10.500, 3.600, 19, 'currentColor', 1));
const MIX = svg(D('M7 13h5c7 0 9 14 16 14h4M7 27h5c2.600 0 4.500-1.900 6-4.300M22 17.300c1.600-2.500 3.400-4.300 6-4.300h4M28.500 9l4 4-4 4M28.500 23l4 4-4 4', 'currentColor', 2.4)), AGAIN = svg(D('M9 20v-2a6 6 0 0 1 6-6h15M26 8l4.500 4L26 16M31 20v2a6 6 0 0 1-6 6H10M14 24l-4.500 4 4.500 4', 'currentColor', 2.4)), LOUD = svg(D('M8 16v8h5l7 6V10l-7 6z', 'currentColor') + D('M25 15.500a6.500 6.500 0 0 1 0 9M28.500 12a11.500 11.500 0 0 1 0 16', 'currentColor', 2.2)), DISC = svg(R(0, 0, 40, 40, '#2c4a41') + O(20, 20, 13, '#17201c') + D('M12.500 20a7.500 7.500 0 0 1 7.500-7.500M27.500 20a7.500 7.500 0 0 1-7.500 7.500', '#4a5d55', 1.1) + O(20, 20, 4.600, BRASS) + O(20, 20, 1.2, '#17201c'));
const some = n => (n === Infinity ? 'Inf' : H().fmt(n)), whole = v => { const n = Math.floor(+String(v).replace(/[^\d]/g, '')); return Number.isSafeInteger(n) ? n : 0; };
const SIDE = new Set(['shop', 'atm', 'wallet', 'phone', 'cash', 'bag', 'person']), FAR = new Set(['atm', 'person']);

// how things come and go (../ocrng/pops.js). The windows' own way in is in hall.css
export const POPS = [
  { s: '.mh-win', move: 'window', in: false, page: e => e.dataset.page, body: '.mh-body' }, { s: '.mh-phone', move: 'rise', in: false }, { s: '.mh-app', move: 'fade', in: false, out: false, page: e => e.dataset.app }, { s: '.mh-pack', move: 'sheet', in: false },
  { s: '.mh-ask', move: 'down', in: false }, { s: '.mh-prompt', move: 'small' }, { s: '.mh-b-use', move: 'pop' }, { s: '.mh-says p', move: 'up', out: false }, { s: '.mh-money', move: 'down' },
  { s: '.mh-menu', move: 'left', hud: true }, { s: '.mh-top', move: 'right', hud: true }, { s: '.mh-bar', move: 'bottom', hud: true }, { s: '.oc-chat', move: 'left', hud: true },
];

export function createUi(g, UI) {
  const box = document.createElement('div'); box.className = 'mh-ui';
  box.innerHTML = `<nav class="mh-menu">${MENU.map(([id, name, d, size]) => `<button type="button" data-do="${id}" aria-label="${name}"${id === 'freecam' ? ' aria-pressed="false"' : ''}${g.touch ? '' : ` title="${name}${{ backpack: ' (E)', map: ' (M)', freecam: ' (P)', emotes: ' (.)' }[id] || ''}"`}>${svg(d, size)}<span>${name}</span></button>`).join('')}</nav>
  <div class="mh-top"><div class="mh-money mh-cash hidden">${PIC.cash}<b></b></div><div class="mh-money mh-main hidden"><i class="mh-card"></i><b></b></div><div class="mh-money mh-loan hidden"><span></span><b></b></div></div><div class="mh-asks" aria-live="polite"></div>
  <b class="mh-title"></b><div class="mh-says" aria-live="polite"></div><button type="button" class="mh-prompt hidden"><kbd>F</kbd><span></span></button>
  <section class="mh-win hidden" role="dialog"><header><button type="button" class="mh-x mh-back hidden" data-do="back" aria-label="Back">${BACK}</button><h2></h2><button type="button" class="mh-x" data-do="close" aria-label="Close">${X}</button></header><div class="mh-body"></div></section>
  <section class="mh-phone hidden" role="dialog" aria-label="Phone"><div class="mh-screen"><div class="mh-clock"><b></b><button type="button" class="mh-x" data-do="close" aria-label="Close">${X}</button></div><div class="mh-app"></div><div class="mh-frx hidden"></div></div><button type="button" class="mh-home" data-do="home" aria-label="Home"></button></section>
  <section class="mh-pack hidden" role="dialog" aria-label="Backpack"><header><h2>Backpack</h2><button type="button" class="mh-x" data-do="close" aria-label="Close">${X}</button></header><div class="mh-things"></div></section><div class="mh-bar"></div>`; g.root.appendChild(box);
  const $ = s => box.querySelector(s), win = $('.mh-win'), body = $('.mh-body'), phone = $('.mh-phone'), app = $('.mh-app'), pack = $('.mh-pack'), T = {}, S = { tab: 'own', q: '', n: 24, item: null, pay: null, amount: 0, time: '3d', app: 'home', uid: null, key: null, shop: null }, cache = new Map(); let open = null, busy = '', at = null, sig = '', frx = null, playing = null, song = '', sliding = false, slow = 0, drag = null, dragged = 0;
  const later = (k, f, ms) => { clearTimeout(T[k]); T[k] = setTimeout(f, ms); }, put = (el, v) => { if (el.textContent !== v) el.textContent = v; }, hide = (el, v) => { if (el.classList.contains('hidden') !== v) el.classList.toggle('hidden', v); };
  // new HTML only when something changed; what somebody is typing stays, with the cursor where it was
  function fill(el, h) { if (el.was === h) return false; const a = document.activeElement, k = a && el.contains(a) && a.dataset && a.dataset.in, from = k && a.selectionStart, y = el.scrollTop; el.was = h; el.innerHTML = h; el.scrollTop = y; if (k) { const n = el.querySelector(`[data-in="${k}"]`); if (n) { n.focus(); try { n.setSelectionRange(from, from); } catch (e) {} } } return true; }
  const view = (cat, id) => { const k = cat + ':' + id; if (!cache.has(k)) cache.set(k, H().preview(cat, id)); return cache.get(k); };

  // ---------------- parts ----------------
  const field = (name, v, max) => `<label class="mh-field"><span>${name}</span><input data-in="amount" inputmode="numeric" autocomplete="off" maxlength="15" value="${v ? v.toLocaleString('en-US') : ''}" placeholder="0"${max ? ` data-max="${max}"` : ''}></label>`;
  const steps = (l, all) => `<div class="mh-steps">${l.map(v => `<button type="button" data-n="${v}" aria-pressed="${S.amount === v}">${v.toLocaleString('en-US')}</button>`).join('')}${all ? `<button type="button" data-n="${all}" aria-pressed="${S.amount === all}">All</button>` : ''}</div>`;
  const seg = (k, l, now) => `<div class="mh-seg" role="radiogroup">${l.map(([v, name]) => `<button type="button" role="radio" aria-checked="${now === v}" data-seg="${k}" data-v="${v}">${name}</button>`).join('')}</div>`;
  const go = (act, name, off, more = '') => `<button type="button" class="mh-go${more}" data-act="${act}"${off || busy ? ' disabled' : ''}>${busy === act ? '<i class="mh-wait"></i>' : name}</button>`;
  const feeOf = (c, n) => (c && c.fee > 0 && n > 0 ? Math.max(1, Math.ceil(n * c.fee / 100)) : 0);
  // what to pay with, or which card: S.pay is 'cash' or a card's id. The thing in your hand is picked first
  function payers({ cash = true, credit = false } = {}) { const l = H().cards().filter(c => credit || !c.credit).map(c => ({ id: c.id, name: c.main ? c.name + ', Main' : c.name, last4: c.last4, have: c.have, c, off: c.frozen })); if (cash && g.money && g.money.cash > 0) l.unshift({ id: 'cash', name: 'Cash', have: g.money.cash }); return l; }
  function picked(l, need = 0) { let p = l.find(x => x.id === S.pay && !x.off); if (!p) { const h = g.held === 'cash' ? 'cash' : g.held && g.held.startsWith('card:') ? g.held.slice(5) : ''; p = l.find(x => x.id === h && !x.off) || l.find(x => !x.off && x.have >= need + feeOf(x.c, need)) || l.find(x => !x.off) || null; } return p; }
  const pick = (l, p) => `<div class="mh-pays" role="radiogroup">${l.map(x => `<button type="button" role="radio" aria-checked="${!!p && p.id === x.id}" data-pay="${esc(x.id)}"${x.off ? ' disabled' : ''}>${x.c ? card(x.c) : `<i class="mh-note">${PIC.cash}</i>`}<span><b>${esc(x.name)}</b>${x.last4 ? `<small>${x.off ? 'Frozen' : '•••• ' + esc(x.last4)}</small>` : ''}</span><em>${ORB}${some(x.have)}</em></button>`).join('')}</div>`;
  const when = t => H().when(t), waiting = kind => (g.offer && (!kind || g.offer.kind === kind) ? `<div class="mh-hold"><i class="mh-wait"></i><b>${esc(UI.nameOf(g.offer.to))}</b><p>${ORB}${some(g.offer.n)}</p>${go('cancel', 'Cancel', false, ' plain')}</div>` : '');
  const nobody = '<p class="mh-none">Nobody is near you.</p>', people = l => `<div class="mh-people">${l.map(p => `<button type="button" data-who="${esc(p.uid)}" aria-pressed="${S.uid === p.uid}">${esc(p.name)}</button>`).join('')}</div>`;

  // ---------------- the windows ----------------
  function shopPage() {
    const s = S.shop, L = LOOKS[s.id] || {}; win.style.setProperty('--shop', L.dark ? '#3f5a58' : L.paint || GREEN); if (S.item) return itemPage();
    const own = S.tab === 'own' && !!s.mine, q = S.q.trim().toLowerCase(), r = H().stock(s, { own, q: own ? '' : q, n: S.n });
    return `${s.mine && H().stock(s, { n: 1 }).all ? seg('tab', [['own', 'Main Hall'], ['all', 'Shop']], own ? 'own' : 'all') : ''}${own ? '' : `<label class="mh-find"><input data-in="q" type="search" autocomplete="off" maxlength="40" placeholder="Search" aria-label="Search" value="${esc(S.q)}"></label>`}
    <div class="mh-goods">${r.items.map(i => `<button type="button" class="mh-good" data-item="${esc(i.cat)}:${esc(i.id)}"><span class="mh-see" data-cat="${i.cat}">${view(i.cat, i.id)}</span><b>${esc(i.name)}</b><em>${i.worn || i.owned || i.coming ? `<i>${i.worn ? 'Equipped' : i.owned ? 'Owned' : 'On its way'}</i>` : ''}<span>${ORB}${some(i.price)}</span></em></button>`).join('') || `<p class="mh-none">${S.q ? 'Nothing found.' : 'Sold out.'}</p>`}</div>${r.all > r.items.length ? '<button type="button" class="mh-more" data-act="more">Show More</button>' : ''}`;
  }
  function itemPage() {
    const [cat, id] = S.item, i = H().item(cat, id); if (!i) { S.item = null; return '<p class="mh-none">This isn\'t for sale right now.</p>'; } const l = payers({ credit: true }), p = picked(l, i.price), fee = p && p.c ? feeOf(p.c, i.price) : 0, all = i.price + fee, on = UI.trying() === id;
    const side = `${cat === 'avatar' && !i.owned ? `<button type="button" class="mh-go plain" data-act="try">${on ? 'Take Off' : 'Try On'}</button>` : ''}${i.sound ? `<button type="button" class="mh-go plain" data-act="listen">${playing === id ? 'Stop' : 'Listen'}</button>` : ''}`;
    return `<div class="mh-one"><span class="mh-see big" data-cat="${cat}">${view(cat, id)}</span><h3>${esc(i.name)}</h3><small>${esc(i.group)}</small>${i.desc ? `<p>${esc(i.desc)}</p>` : ''}</div>
    ${i.owned || i.coming ? `<p class="mh-fee"><span>Price</span><b>${ORB}${some(i.price)}</b></p>` : ''}${i.owned ? `<div class="mh-acts">${side}${go(i.worn ? 'off' : 'wear', i.worn ? 'Unequip' : 'Equip', false, i.worn ? ' plain' : '')}</div>` : i.coming ? '<p class="mh-none">On its way to you.</p>' : `${l.length ? `<h4>Pay with</h4>${pick(l, p)}` : ''}${fee ? `<p class="mh-fee"><span>Card fee</span><b>${ORB}${some(fee)}</b></p>` : ''}<div class="mh-acts">${side}${go('buy', `Buy for ${ORB}${some(all)}`, !p || p.have < all)}</div>`}`;
  }
  function atmPage() {
    const m = g.money; if (!m) return ''; const tab = S.tab === 'loan' ? 'loan' : 'cash', top = seg('tab', [['cash', 'Cash'], ['loan', 'Loan']], tab), n = S.amount;
    if (tab === 'cash') {
      const l = payers({ cash: false }), p = picked(l, n), out = S.way !== 'in', most = out ? Math.min(p ? p.have : 0, CASH_MAX - m.cash) : m.cash;
      return `${top}<div class="mh-now"><span>Cash with you</span><b>${ORB}${some(m.cash)}</b></div>${seg('way', [['out', 'Take Out'], ['in', 'Pay In']], out ? 'out' : 'in')}<h4>Card</h4>${pick(l, p)}<h4>Amount</h4>${steps(CASH_STEPS, out ? 0 : m.cash)}${field('Orbs', n, most === Infinity ? 0 : most)}<div class="mh-acts">${go(out ? 'withdraw' : 'deposit', `${out ? 'Take Out' : 'Pay In'} ${ORB}${some(n)}`, !p || !n || n > most)}</div>`;
    }
    if (m.loan) {
      const o = m.loan, l = payers(), p = picked(l, n), late = o.late || g.net.now() > o.due;
      return `${top}<div class="mh-now${late ? ' late' : ''}"><span>${late ? 'Late since' : 'Due'} ${esc(when(o.due))}</span><b>${ORB}${some(o.owe)}</b></div>${late ? '<p class="mh-fact">Half of what you earn goes to the Bank until the loan is paid.</p>' : ''}<h4>Pay with</h4>${pick(l, p)}<h4>Amount</h4>${steps(CASH_STEPS.filter(v => v < o.owe), o.owe)}${field('Orbs', n, o.owe)}<div class="mh-acts">${go('payloan', `Pay Back ${ORB}${some(n)}`, !p || !n || n > o.owe || p.have < n)}</div>`;
    }
    if (!m.limit) return `${top}<p class="mh-fact">The Bank lends to accounts that are at least 7 days old.</p>`;
    const t = LOAN_TIMES.find(x => x[0] === S.time) || LOAN_TIMES[1], v = Math.max(LOAN_MIN, Math.min(m.limit, n || LOAN_MIN));
    return `${top}<div class="mh-now"><span>You can borrow up to</span><b>${ORB}${some(m.limit)}</b></div><h4>Amount</h4>${m.limit > LOAN_MIN ? `<input type="range" class="mh-range" data-range="amount" min="${LOAN_MIN}" max="${m.limit}" step="500" value="${v}" aria-label="Amount">` : ''}<div class="mh-big">${ORB}<span>${v.toLocaleString('en-US')}</span></div><h4>Pay back in</h4>${seg('time', LOAN_TIMES.map(x => [x[0], x[1]]), t[0])}<p class="mh-fact">You pay back <b>${v.toLocaleString('en-US')}</b> Orbs by <b>${esc(when(g.net.now() + t[2]))}</b>. After that, half of what you earn goes to the Bank until the loan is paid, and your credit goes down.</p><div class="mh-acts">${go('loan', `Borrow ${ORB}<span class="mh-v">${some(v)}</span>`)}</div>`;
  }
  const walletPage = () => `${g.money && g.money.cash ? `<button type="button" class="mh-row${g.held === 'cash' ? ' on' : ''}" data-hold="cash"><i class="mh-note">${PIC.cash}</i><span><b>Cash</b></span><em>${ORB}${some(g.money.cash)}</em></button>` : ''}<div class="mh-cards">${H().cards().map(c => `<button type="button" class="mh-real${g.held === 'card:' + c.id ? ' on' : ''}" data-hold="card:${esc(c.id)}" aria-label="${esc(c.name)}">${H().cardHTML(c.id)}</button>`).join('') || '<p class="mh-none">You have no cards.</p>'}</div>`;
  function cashPage() {
    if (g.offer) return waiting(); const l = UI.people().slice(0, 12), n = S.amount, c = g.money ? g.money.cash : 0; if (!l.some(p => p.uid === S.uid)) S.uid = l.length ? l[0].uid : null;
    return `<div class="mh-now"><span>Cash with you</span><b>${ORB}${some(c)}</b></div><h4>Give to</h4>${l.length ? `${people(l)}<h4>Amount</h4>${steps(CASH_STEPS.filter(v => v < c), c)}${field('Orbs', n, c)}<div class="mh-acts">${go('give', `Give ${ORB}${some(n)}`, !n || n > c || !S.uid)}</div>` : nobody}`;
  }
  function bagPage() { const t = UI.thing(S.key); if (!t || !t.item) return '<p class="mh-none">The bag is empty.</p>'; const i = H().item(t.item.cat, t.item.id); if (!i) return ''; return `<div class="mh-one"><span class="mh-see big" data-cat="${i.cat}">${view(i.cat, i.id)}</span><h3>${esc(i.name)}</h3><small>${esc(i.group)}</small>${i.desc ? `<p>${esc(i.desc)}</p>` : ''}</div>${i.owned ? `<div class="mh-acts">${go(i.worn ? 'off' : 'wear', i.worn ? 'Unequip' : 'Equip', false, i.worn ? ' plain' : '')}</div>` : ''}`; }
  const personPage = () => `<div class="mh-list"><button type="button" class="mh-row" data-act="message"><span><b>Message</b></span></button><button type="button" class="mh-row" data-act="paythem"><span><b>Frixion Cash</b></span></button>${g.money && g.money.cash ? '<button type="button" class="mh-row" data-act="givethem"><span><b>Give Cash</b></span></button>' : ''}</div>`;
  const slider = (k, name, a, b, step) => `<label class="mh-set"><span>${name}</span><input type="range" class="mh-range" data-set="${k}" min="${a}" max="${b}" step="${step}" value="${g.settings[k]}"></label>`, flip = (k, name) => `<div class="mh-set"><span>${name}</span><button type="button" class="mh-switch" role="switch" aria-label="${name}" aria-checked="${!!g.settings[k]}" data-flip="${k}"><i></i></button></div>`;
  const settingsPage = () => `${slider('sound', 'Sounds', 0, 1, 0.05)}${slider('camera', 'Camera speed', 0.2, 3, 0.1)}<div class="mh-set"><span>Graphics</span>${seg('gfx', LEVELS.map(v => [v, LEVEL_NAMES[v]]), g.settings.graphics)}</div>${flip('names', 'Names over players')}${flip('pops', 'Menu animations')}${g.touch ? '' : flip('shiftLock', 'Shift Lock')}`;
  const PAGES = { shop: [() => S.shop.name, shopPage], atm: [() => (S.counter ? 'Frixion Bank' : 'ATM'), atmPage], wallet: [() => 'Wallet', walletPage], cash: [() => 'Cash', cashPage], bag: [() => 'Bag', bagPage], person: [() => UI.nameOf(S.uid), personPage], settings: [() => 'Settings', settingsPage] };

  // ---------------- the phone ----------------
  const appTop = (name, back = 'home') => `<div class="mh-apptop"><button type="button" class="mh-x" data-app="${back}" aria-label="Back">${BACK}</button><b>${name}</b></div>`;
  const cover = x => `<i class="mh-cover">${x.cover ? `<img src="${esc(x.cover)}" alt="" draggable="false"${x.pos ? ` style="object-position:${esc(x.pos)}"` : ''}>` : DISC}</i>`;
  const old = !H().music, apps = old ? APPS.slice(2) : APPS;   // (a tab that has been open since before these two apps)
  const mini = () => { const n = !old && H().music.now(); return n ? `<div class="mh-mini"><button type="button" data-app="song" aria-label="Open the song">${cover(n)}<b>${esc(n.name)}</b></button><button type="button" data-mu="toggle" aria-label="${n.paused ? 'Play' : 'Pause'}">${n.paused ? PLAY : PAUSE}</button><button type="button" data-mu="next" aria-label="Next">${NEXT}</button><s><u></u></s></div>` : ''; };
  // the song's time, without drawing the page again
  function beat() {
    if (old) return; const n = H().music.now(), k = n ? n.id + n.paused : ''; if (k !== song) { song = k; if (['home', 'music', 'song'].includes(S.app)) draw(); } if (!n) return;
    const p = n.long ? n.at / n.long * 100 : 0, u = app.querySelector('.mh-mini u'), r = app.querySelector('[data-mus=seek]'), l = app.querySelectorAll('.mh-song p span'); if (u) u.style.width = p.toFixed(2) + '%'; if (r && !sliding) { r.value = p; r.style.setProperty('--at', p.toFixed(2) + '%'); } if (l.length) { if (!sliding) put(l[0], H().music.time(n.at)); put(l[1], H().music.time(n.long)); }
  }
  // Frixion itself, in its phone layout: this site in a frame that stays open while you are in the Hall (FRIXION ON THE HALL'S PHONE in script.js)
  const inFrx = () => { try { return (frx && frx.contentWindow && frx.contentWindow.frxPhoneApp) || null; } catch (e) { return null; } };
  function frixion() {
    const on = open === 'phone' && S.app === 'frixion', host = $('.mh-frx');
    if (on && !frx) { frx = document.createElement('iframe'); frx.className = 'mh-frixion'; frx.title = 'Frixion'; frx.allow = 'autoplay; clipboard-read; clipboard-write; microphone; camera; display-capture; fullscreen'; frx.src = H().site(); frx.addEventListener('load', () => { frixion(); topColor(); }); host.append(frx); }
    hide(app, on); hide(host, !on); phone.dataset.app = open === 'phone' ? S.app : ''; const f = inFrx(); if (f) f.seen(on); if (on) topColor(); else { if (document.activeElement === frx && frx) { frx.blur(); window.focus(); } phone.style.removeProperty('--top'); phone.classList.remove('is-light'); }
  }
  function topColor() { const f = S.app === 'frixion' && inFrx(), c = f && f.top(); if (!c) return; phone.style.setProperty('--top', `rgb(${c})`); phone.classList.toggle('is-light', c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 150); }
  function message(uid, n = 0) { if (n > 80 || open !== 'phone' || S.app !== 'frixion') return; const f = inFrx(); if (f) f.dm(uid); else later('dm', () => message(uid, n + 1), 250); }
  const APP = {
    home: () => { const n = old ? 0 : H().unread(), t = new Date(), m = t.getMinutes(); return `<div class="mh-wall"><svg viewBox="0 0 300 200" aria-hidden="true"><path d="M20 200V120a130 100 0 0 1 260 0v80M62 200V124a88 68 0 0 1 176 0v76M150 20v36M60 48l24 32M240 48l-24 32"/><circle cx="150" cy="120" r="30"/><path d="M150 120v-13" transform="rotate(${t.getHours() % 12 * 30 + m / 2} 150 120)"/><path d="M150 120v-21" transform="rotate(${m * 6} 150 120)"/></svg><div class="mh-low">${mini()}<div class="mh-apps">${apps.map(([id, name, d]) => `<button type="button" data-app="${id}"><i>${d}${id === 'frixion' && n ? `<u>${n > 99 ? '99+' : n}</u>` : ''}</i><span>${name}</span></button>`).join('')}</div></div></div>`; },
    frixion: () => '',
    music: () => { const l = H().music.songs(), n = H().music.now(); return `${appTop('Frixion Music')}<div class="mh-songs">${l.map(x => `<button type="button" data-song="${esc(x.id)}"${n && n.id === x.id ? ` class="on${n.paused ? '' : ' plays'}"` : ''}>${cover(x)}<b>${esc(x.name)}</b>${n && n.id === x.id ? '<em aria-hidden="true"><i></i><i></i><i></i></em>' : ''}</button>`).join('') || `<p class="mh-none">You don't own any songs yet.</p><div class="mh-acts">${`<button type="button" class="mh-go" data-goal="music">Go to the Record Room</button>`}</div>`}</div>${mini()}`; },
    song: () => { const n = H().music.now(); if (!n) return APP.music(); const p = H().music.prefs(), b = (id, name, d, on) => `<button type="button" data-mu="${id}" aria-label="${name}"${g.touch ? '' : ` title="${name}"`}${on === undefined ? '' : ` aria-pressed="${on}"`}>${d}</button>`; return `${appTop('Frixion Music', 'music')}<div class="mh-song">${cover(n)}<div><h3>${esc(n.name)}</h3><input type="range" class="mh-range" data-mus="seek" min="0" max="100" step="0.1" value="0" aria-label="Position"><p><span></span><span></span></p><div class="mh-keys">${b('shuffle', 'Shuffle', MIX, p.shuffle)}${b('prev', 'Previous', PREV)}${b('toggle', n.paused ? 'Play' : 'Pause', n.paused ? PLAY : PAUSE)}${b('next', 'Next', NEXT)}${b('repeat', 'Repeat this song', AGAIN, p.repeat)}</div><label class="mh-loud">${LOUD}<input type="range" class="mh-range" data-mus="volume" min="0" max="1" step="0.01" value="${H().music.volume()}" style="--at:${H().music.volume() * 100}%" aria-label="Volume"></label></div></div>`; },
    cash: () => { if (g.offer) return appTop('Frixion Cash') + waiting(); const l = UI.people().slice(0, 12), ps = payers({ cash: false }), n = S.amount, p = picked(ps, n); if (!l.some(q => q.uid === S.uid)) S.uid = l.length ? l[0].uid : null; return `${appTop('Frixion Cash')}<div class="mh-pad2">${l.length ? `<h4>Send to</h4>${people(l)}<h4>From</h4>${pick(ps, p)}<h4>Amount</h4>${steps(CASH_STEPS.slice(0, 4))}${field('Orbs', n, p && p.have !== Infinity ? p.have : 0)}<div class="mh-acts">${go('send', `Send ${ORB}${some(n)}`, !p || !n || !S.uid || p.have < n)}</div>` : nobody}</div>`; },
    map: () => { const going = UI.going(), col = (up, side) => `<div class="mh-col">${[0, 1, 2, 3].map(i => { const s = SHOPS.find(q => q.side === side && !!q.up === up && q.at === i); return `<button type="button" data-goal="${s.id}" aria-pressed="${going === s.id}" style="--c:${(LOOKS[s.id] || {}).dark ? '#3f5a58' : (LOOKS[s.id] || {}).paint}">${esc(s.name)}</button>`; }).join('')}</div>`, floor = (up, name) => `<h4>${name}</h4><div class="mh-floor" data-up="${up ? 1 : 0}">${col(up, -1)}<div class="mh-way">${up ? '' : '<s></s>'}<i class="mh-you hidden"></i></div>${col(up, 1)}</div>`; return `${appTop('Directory')}<div class="mh-pad2">${floor(true, 'Upper Floor')}${floor(false, 'Ground Floor')}</div>`; },
  };

  // ---------------- drawing it all ----------------
  function draw() {
    if (!open) return; if (open === 'phone') { if (fill(app, APP[S.app]())) { app.dataset.app = S.app; dot(); beat(); } frixion(); return; } if (open === 'backpack') { things(); return; }
    const [name, make] = PAGES[open]; put($('.mh-win h2'), name()); win.dataset.page = open; if (open !== 'shop') win.style.removeProperty('--shop'); if (fill(body, make())) H().wire(body); hide($('.mh-back'), !(open === 'shop' && S.item));
  }
  const tile = (t, i) => `<button type="button" class="mh-slot${t && g.held === t.key ? ' on' : ''}" ${i === undefined ? `data-thing="${esc(t.key)}"` : `data-slot="${i}"`}${t ? ` aria-label="${esc(t.name)}"${g.touch ? '' : ` title="${esc(t.name)}"`}` : ` aria-label="Slot ${(i + 1) % 10}"`}>${t ? icon(t) : ''}${i === undefined ? '' : `<kbd>${(i + 1) % 10}</kbd>`}${t && t.kind === 'cash' ? `<b>${some(t.n)}</b>` : ''}</button>`;
  function bar() { const l = UI.things(), by = new Map(l.map(t => [t.key, t])); fill($('.mh-bar'), Array.from({ length: 10 }, (_, i) => tile(by.get(g.bar[i]) || null, i)).join('')); }
  function things() { fill($('.mh-things'), UI.things().map(t => `<div class="mh-thing">${tile(t)}<span>${esc(t.name)}</span></div>`).join('')); }
  function top() {
    const m = g.money || { cash: 0 }, main = H().cards().find(c => c.main), a = $('.mh-cash'), b = $('.mh-main'), c = $('.mh-loan'); hide(a, !m.cash); hide(b, !main); hide(c, !m.loan); put(a.querySelector('b'), some(m.cash));
    if (main) { put(b.querySelector('b'), some(main.have)); const i = b.querySelector('i'); i.style.setProperty('--a', main.colors[0]); i.style.setProperty('--b', main.colors[1]); } if (m.loan) { const late = m.loan.late || g.net.now() > m.loan.due; c.classList.toggle('late', late); put(c.querySelector('span'), late ? 'Loan, late' : 'Loan'); put(c.querySelector('b'), some(m.loan.owe)); }
  }
  const asks = () => fill($('.mh-asks'), [...g.asks.values()].slice(0, 3).map((a, i) => `<div class="mh-ask"><p><b>${esc(UI.nameOf(a.uid))}</b> ${a.kind === 'app' ? 'sends you' : 'gives you'} <b>${ORB}${some(a.n)}</b></p><button type="button" class="mh-go" data-yes="${esc(a.uid)}"${a.busy ? ' disabled' : ''}>Accept${!g.touch && !i ? '<kbd>Y</kbd>' : ''}</button><button type="button" class="mh-go plain" data-no="${esc(a.uid)}"${a.busy ? ' disabled' : ''}>Decline${!g.touch && !i ? '<kbd>N</kbd>' : ''}</button></div>`).join(''));
  function dot() { const w = UI.where(), up = w.y > HALL.F / 2 ? 1 : 0; for (const f of app.querySelectorAll('.mh-floor')) { const i = f.querySelector('.mh-you'), here = +f.dataset.up === up; hide(i, !here); if (here) { const from = UNITS[0] - HALL.UNIT / 2, to = UNITS[3] + HALL.UNIT / 2; i.style.left = Math.max(-8, Math.min(108, (w.x / HALL.G * 0.5 + 0.5) * 100)).toFixed(1) + '%'; i.style.top = Math.max(1, Math.min(99, (w.z - from) / (to - from) * 100)).toFixed(1) + '%'; i.style.transform = `rotate(${(Math.PI - w.r).toFixed(2)}rad)`; } } }

  const ui = {
    get isOpen() { return open; }, get side() { return SIDE.has(open); }, get free() { const n = performance.now(); if (n - (T.freeAt || 0) > 250) { T.freeAt = n; const e = [win, phone].find(x => !x.classList.contains('hidden')), r = box.getBoundingClientRect(); T.free = e && r.width ? Math.min(0.33, Math.max(0, 0.5 - (e.getBoundingClientRect().left - r.left) / r.width / 2)) : 0; } return T.free; },
    open(id, o = {}) {
      if (id === 'map') return ui.open('phone', { app: 'map' }); if (id === 'pay') return o.kind === 'cash' ? ui.open('cash', o) : ui.open('phone', { app: 'cash', uid: o.uid });
      const was = open; if (was) shut(); open = id; busy = ''; S.amount = 0; S.pay = null; S.item = null; if (o.uid !== undefined) S.uid = o.uid; S.key = o.key || null; body.was = app.was = undefined; body.scrollTop = 0;
      if (id === 'shop') { S.shop = SHOPS.find(s => s.id === o.shop); S.tab = S.shop.mine ? 'own' : 'all'; S.q = ''; S.n = 24; cache.clear(); } if (id === 'atm') { S.tab = o.tab === 'loan' ? 'loan' : 'cash'; S.counter = o.tab === 'loan'; S.way = 'out'; } if (id === 'phone') { S.app = o.app || (['frixion', 'music', 'song'].includes(S.app) ? S.app : 'home'); if (g.held !== 'phone') UI.hold('phone'); }
      at = UI.where(); hide(phone, id !== 'phone'); hide(pack, id !== 'backpack'); hide(win, id === 'phone' || id === 'backpack'); box.classList.add('is-open'); box.dataset.open = id; draw(); if (id !== 'phone') frixion(); tick(true); if (!was) UI.opened(); g.sfx.play('click');
    },
    close() { if (!open) return; shut(); open = null; frixion(); for (const el of [win, phone, pack]) hide(el, true); box.classList.remove('is-open'); delete box.dataset.open; if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur(); UI.closed(); ui.show(); },
    toggle(id) { if (open === id && !(id === 'phone' && S.app === 'map') || (id === 'map' && open === 'phone' && S.app === 'map')) ui.close(); else ui.open(id); },
    // Escape: one step back, then closed
    back() { if (open === 'shop' && S.item) { quiet(); S.item = null; draw(); } else if (open === 'phone' && S.app !== 'home') { S.app = S.app === 'song' ? 'music' : 'home'; draw(); } else ui.close(); },
    left() { if (open === 'shop') ui.close(); },
    show() { bar(); top(); asks(); draw(); },
    say(text, kind = '') { const p = document.createElement('p'); p.textContent = text; p.className = kind; const l = $('.mh-says'); l.append(p); while (l.children.length > 3) l.firstChild.remove(); setTimeout(() => { p.classList.add('gone'); setTimeout(() => p.remove(), 350); }, 3800); },
    title(name) { const t = $('.mh-title'); t.textContent = name; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); later('title', () => t.classList.remove('on'), 2300); },
    prompt(label, key = 'F') { const p = $('.mh-prompt'), use = g.root.querySelector('.mh-b-use'); if (label === p.is) return; p.is = label; hide(p, !label || g.touch); if (label) { put($('.mh-prompt span'), label); put($('.mh-prompt kbd'), key); } if (g.touch) { hide(use, !label); use.textContent = label || ''; } },
    tick() { const n = performance.now(); if (n < slow) return; slow = n + 400; tick(); },
    destroy() { shut(); for (const k in T) clearTimeout(T[k]); endDrag(); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', endDrag); box.remove(); },
  };
  const quiet = () => { playing = null; H().quiet(); }; function shut() { quiet(); if (UI.trying() && open === 'shop') UI.tryOn(null); }
  // twice a second: cards that changed at the Bank, the phone's clock, where you are on the map, and whether you walked away
  let round = 0; function tick(first) {
    const c = H().cards().map(x => x.id + x.have + x.frozen).join(); if (c !== sig) { sig = c; if (!first) ui.show(); } if (!open) return; const w = UI.where(); if (FAR.has(open) && at && Math.hypot(w.x - at.x, w.z - at.z) > 9) { ui.close(); return; }
    if (open === 'phone') { put($('.mh-clock b'), H().clock()); beat(); if (S.app === 'map') dot(); if (S.app === 'frixion') topColor(); if (!first && ++round % 5 === 0 && ['home', 'cash'].includes(S.app)) draw(); } else if (open === 'cash' && !first && ++round % 5 === 0) draw();
  }

  // ---------------- buttons ----------------
  async function act(id, f) { if (busy) return; busy = id; draw(); try { await f(); } catch (e) { if (!g.closed) { g.sfx.play('no'); ui.say(e.message || 'That did not work. Try again.', 'bad'); } } busy = ''; if (!g.closed) ui.show(); }
  const bank = () => H().refresh().catch(() => {}), moved = (text, by) => { g.sfx.play('till'); S.amount = 0; ui.say(text, 'good'); if (by !== 'cash') bank(); };
  const ACT = {
    more() { S.n += 24; draw(); },
    withdraw: () => act('withdraw', async () => { const n = S.amount, p = picked(payers({ cash: false }), n); await UI.ask('withdraw', { n, cardId: p.id }); moved(`You took out ${some(n)} Orbs.`); }),
    deposit: () => act('deposit', async () => { const n = S.amount, p = picked(payers({ cash: false }), 0); await UI.ask('deposit', { n, cardId: p.id }); moved(`You paid in ${some(n)} Orbs.`); }),
    loan: () => act('loan', async () => { const n = Math.max(LOAN_MIN, Math.min(g.money.limit, S.amount || LOAN_MIN)); await UI.ask('loan', { n, time: S.time }); moved(`You borrowed ${some(n)} Orbs. They are in your hand as cash.`, 'cash'); UI.hold('cash'); }),
    payloan: () => act('payloan', async () => { const n = S.amount, p = picked(payers(), n), r = await UI.ask('payloan', { n, from: p.id }); moved(r.me.loan ? `You paid back ${some(r.paid)} Orbs.` : 'Your loan is paid.', p.id); }),
    buy: () => act('buy', async () => { const [cat, id] = S.item, i = H().item(cat, id), p = picked(payers({ credit: true }), i.price), shop = S.shop.id; await UI.ask('buy', { cat, id, from: p.id, ...H().seen(i.price) }); H().bought(cat, id); if (p.id !== 'cash') bank(); UI.got({ cat, id, name: i.name }, shop); ui.say(`You bought ${i.name}.`, 'good'); }),
    wear: () => act('wear', async () => { const [cat, id] = now(); await H().wear(cat, id, false); g.sfx.play('paper'); if (cat === 'avatar') UI.dress(); }), off: () => act('off', async () => { const [cat, id] = now(); await H().wear(cat, id, true); if (cat === 'avatar') UI.dress(); }),
    try() { const id = S.item[1]; UI.tryOn(UI.trying() === id ? null : id); g.sfx.play('paper'); draw(); },
    listen() { const [cat, id] = S.item; if (playing === id) quiet(); else if (H().listen(cat, id, () => { playing = null; draw(); })) playing = id; draw(); },
    give: () => act('give', () => UI.offer('cash', S.uid, S.amount)), send: () => act('send', () => { const p = picked(payers({ cash: false }), S.amount); return UI.offer('app', S.uid, S.amount, p.id); }), cancel() { UI.cancel(); draw(); },
    message() { if (old) return; const u = S.uid; ui.open('phone', { app: 'frixion' }); message(u); }, paythem() { ui.open('pay', { uid: S.uid, kind: 'app' }); }, givethem() { UI.hold('cash'); ui.open('cash', { uid: S.uid }); },
  };
  const now = () => (open === 'bag' ? [UI.thing(S.key).item.cat, UI.thing(S.key).item.id] : S.item);
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (!g.touch && !open) b.blur(); if (performance.now() - dragged < 80) return;
    if (b.classList.contains('mh-prompt')) UI.interact(); else if (d.do === 'close') ui.close(); else if (d.do === 'back') ui.back(); else if (d.do === 'home') { S.app = 'home'; draw(); } else if (d.do === 'leave') UI.close(); else if (d.do === 'emotes') UI.ring(); else if (d.do === 'freecam') UI.freecam(); else if (d.do) ui.toggle(d.do);
    else if (d.slot !== undefined) UI.slot(+d.slot); else if (d.thing) UI.hold(g.held === d.thing ? null : d.thing); else if (d.hold) { UI.hold(g.held === d.hold ? null : d.hold); draw(); }
    else if (d.act) ACT[d.act](); else if (d.item) { const k = d.item.indexOf(':'); S.item = [d.item.slice(0, k), d.item.slice(k + 1)]; S.pay = null; body.back = body.scrollTop; draw(); body.scrollTop = 0; g.sfx.play('click', { volume: 0.5 }); }
    else if (d.n) { S.amount = +d.n; draw(); } else if (d.pay) { S.pay = d.pay; draw(); } else if (d.who) { S.uid = d.who; draw(); }
    else if (d.seg === 'gfx') { UI.setting('graphics', d.v); draw(); } else if (d.seg) { S[d.seg] = d.v; if (d.seg !== 'time') { S.amount = 0; S.n = 24; S.item = null; body.scrollTop = 0; } draw(); g.sfx.play('click', { volume: 0.5 }); } else if (d.flip) { UI.setting(d.flip, !g.settings[d.flip]); draw(); g.sfx.play('click'); }
    else if (d.song) { const n = H().music.now(); if (n && n.id === d.song && !n.paused) { S.app = 'song'; draw(); } else { quiet(); H().music.play(d.song); beat(); draw(); } } else if (d.mu) { const M = H().music; if (d.mu === 'toggle') M.toggle(); else if (d.mu === 'next') M.step(1); else if (d.mu === 'prev') M.step(-1); else M.flip(d.mu); beat(); draw(); }
    else if (d.app) { S.app = d.app; S.amount = 0; draw(); g.sfx.play('click', { volume: 0.5 }); } else if (d.goal) { UI.goal(UI.going() === d.goal ? null : d.goal); draw(); if (UI.going()) ui.close(); } else if (d.yes) UI.answer(d.yes, true); else if (d.no) UI.answer(d.no, false);
  });
  box.addEventListener('input', e => {
    const d = e.target.dataset; if (d.mus === 'volume') { H().music.volume(+e.target.value); e.target.style.setProperty('--at', e.target.value * 100 + '%'); } else if (d.mus) { sliding = true; e.target.style.setProperty('--at', e.target.value + '%'); const n = H().music.now(), l = app.querySelector('.mh-song p span'); if (n && l) put(l, H().music.time(n.long * e.target.value / 100)); } else if (d.set) UI.setting(d.set, +e.target.value); else if (d.range) { S.amount = +e.target.value; const v = S.amount.toLocaleString('en-US'); put(body.querySelector('.mh-big span'), v); put(body.querySelector('.mh-fact b'), v); put(body.querySelector('.mh-v'), some(S.amount)); }
    else if (d.in === 'amount') { let n = whole(e.target.value); if (d.max && n > +d.max) n = +d.max; S.amount = n; e.target.value = n ? n.toLocaleString('en-US') : ''; draw(); const i = box.querySelector('[data-in=amount]'); if (i && document.activeElement === i) i.setSelectionRange(i.value.length, i.value.length); } else if (d.in === 'q') { S.q = e.target.value; S.n = 24; later('q', draw, 160); }
  });
  box.addEventListener('change', e => { const d = e.target.dataset; if (d.range) draw(); else if (d.mus === 'seek') { sliding = false; H().music.seek(+e.target.value); beat(); } });
  // things are dragged into the slots (and out of them: they stay in the backpack)
  const endDrag = () => { if (drag && drag.el) drag.el.remove(); drag = null; box.querySelectorAll('.mh-slot.over').forEach(b => b.classList.remove('over')); };
  const move = e => { if (!drag || e.pointerId !== drag.id) return; if (!drag.el) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.el = document.createElement('div'); drag.el.className = 'mh-drag'; drag.el.innerHTML = icon(drag.t); box.append(drag.el); } const z = window.uiZoom || 1; drag.el.style.transform = `translate(${e.clientX / z}px, ${e.clientY / z}px) translate(-50%, -50%)`; const s = over(e); box.querySelectorAll('.mh-slot.over').forEach(b => { if (b !== s) b.classList.remove('over'); }); if (s) s.classList.add('over'); };
  const over = e => { const q = document.elementFromPoint(e.clientX, e.clientY); return q && q.closest && q.closest('.mh-bar .mh-slot'); };
  const up = e => { if (!drag || e.pointerId !== drag.id) return; const q = drag, s = q.el && over(e); if (q.el) dragged = performance.now(); endDrag(); if (!q.el) return; if (s) UI.put(q.t.key, +s.dataset.slot); else if (q.from !== null) UI.clear(q.from); g.sfx.play('click', { volume: 0.5 }); };
  box.addEventListener('pointerdown', e => { const b = e.target.closest('.mh-slot'); if (!b || e.button) return; const i = b.dataset.slot, key = i !== undefined ? g.bar[+i] : b.dataset.thing, t = key && UI.thing(key); if (!t) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t, from: i !== undefined ? +i : null }; });
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', endDrag);
  ui.show(); return ui;
}
