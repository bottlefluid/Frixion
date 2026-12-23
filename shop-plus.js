// ============================================================
// FRIXION SHOP: DELIVERY AND HOLIDAY TABS (#128)
// Shop items come by truck now. What the Shop sells (buy, buy all, buy entire shop, wish list gifts) waits in
// users/{name}.deliveries (server-only) until it's due, then the server moves it into the owned lists. The server
// (functions/_lib/frixion-delivery.js, route 'delivery') decides every time, tip, donation, upgrade and refund. This
// file only shows them and asks:
//   window.FxShopPlus = { renderDelivery(pane), renderHoliday(pane), afterBuy(answer), pendingCount(), refresh(),
//     pendingFor(cat, id), isPending(cat, id), cardButtonHTML(cat, id), factoryPct(), applyFactory(price),
//     profileChanged() }
// The Delivery tab shows one row per order (entries that share `order` ride in one truck; a big order is one bundle
// entry), what's on its way to someone else with your money (the answer's onYourCards), and the extras: Tip Your
// Driver, Delivery Time, Donate to the Factory, the Transactions Freezer, the four upgrades and staff's Skip delivery.
// Holiday Items and Events belongs to window.FxHoliday (shop-holiday.js): renderHoliday() hands it the pane.
// A timer here claims deliveries as soon as they're due (even with the Shop closed), counts them down, and keeps the
// Delivery tab's badge ([data-fx-delivery-count]) and the Shop cards' "On its way" buttons ([data-fx-eta]) current.
// Loaded deferred after script.js (and bank.js, hacker.js): it uses script.js's globals (myProfile, myUid, orbsCall,
// toast, esc, fmtOrbs, orbIconSVG, confirmAction, SHOP_CATEGORY_DEFS, SHOP_KIND_LABELS, equipShopItem, ...).
// ============================================================
(function () {
'use strict';

const MAX_MS = 300000;            // DELIVERY_MAX_MS: the longest a delivery takes, and the time slider's top
const AI_MS = 60000;              // AI Drivers: one minute flat
const TIP_FULL = 1000;            // Orbs tipped on one order for the full cut
const TIP_MAX = 0.10;             // the most tips take off one order's time
const FACTORY_FULL = 100000;      // Orbs donated (lifetime) for the full Shop discount
const FACTORY_MAX = 0.10;         // the most the Factory takes off Shop prices
const FREEZER_CD_MS = 30000;      // the free Transactions Freezer's cooldown
const ARRIVED_KEEP = 12;          // "Just arrived" rows kept while the page is open
const UPGRADES = [
  { key: 'trucks', name: 'Donate Newer Trucks', cost: 100000,
    desc: 'Every delivery takes 15% less time.',
    done: 'Newer Trucks are active. Deliveries take 15% less time now.' },
  { key: 'payRaise', name: 'Pay Raise!', cost: 500000,
    desc: 'Every delivery takes 25% less time. With Newer Trucks too, that\'s 40% less.',
    done: 'Pay Raise! is active. Deliveries take 25% less time now.' },
  { key: 'aiDrivers', name: 'AI Drivers', cost: 1000000,
    desc: 'Every delivery takes 1:00. Newer Trucks, Pay Raise! and tips don\'t change that.',
    done: 'AI Drivers are active. Every delivery takes 1:00 now.' },
  { key: 'instant', name: 'Instant Orders', cost: 15000000,
    desc: 'Everything you buy arrives instantly.',
    done: 'Instant Orders is on. Everything you buy arrives instantly.' },
];
const TIP_CHIPS = [100, 250, 500, 1000];
const DONATE_CHIPS = [1000, 10000, 50000];
const TRUCK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 5h13v11H1z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>';

const st = {
  uid: '',
  ans: null,            // the newest delivery answer
  ansAt: 0,             // when it came (this page's clock)
  freshAt: 0,           // the last time the server told us about our orders (a delivery answer or a buy)
  lastNow: 0,           // its server time: an older answer can't overwrite it
  list: null,           // pending deliveries as we know them (null: nothing from the server yet, so the profile's)
  gone: new Set(),      // ids that arrived or were cancelled (a late profile snapshot can't bring them back)
  offset: 0,            // the server's clock minus this page's
  pane: null,           // the pane on screen, and which tab it is ('delivery' | 'holiday')
  kind: '',
  busy: '',             // the action on its way to the server ('tip', 'donate', ...)
  loading: false,
  loadErr: '',
  claimBusy: false,
  nextClaimAt: 0,
  failN: 0,             // claims that failed in a row (they wait longer each time)
  notDueN: 0,           // claims that came back with nothing (clocks off): they wait longer each time too
  arrived: [],          // what arrived while this page was open: [{ cat, item, name, count, from, at }]
  outLocal: [],         // gifts you just sent, until an answer's onYourCards has them
  sent: null,           // who you sent gifts to and when they're due (sentGifts)
  bundleProf: null,     // a bundle arrived: the Shop is drawn again once a newer profile (with its items) comes
  tipFor: '',
  tipAmt: '',
  donAmt: '',
  freezeSel: null,      // the sources picked for the freezer (a Set of 'orbs' / card ids), null for all orders
  timePending: null,    // a delivery time being saved
  timeNote: '',
  timeTimer: 0,
  lastProf: null,
  paintSig: '',
};

// ---------- helpers ----------
const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const full = n => Math.floor(num(n)).toLocaleString();
const fmt = n => (typeof fmtOrbs === 'function' ? fmtOrbs(num(n)) : full(n));
const orb = (size = 12) => (typeof orbIconSVG === 'function' ? orbIconSVG(size) : '');
const prof = () => (typeof myProfile !== 'undefined' && myProfile ? myProfile : null);
const uid = () => (typeof myUid !== 'undefined' && myUid ? String(myUid) : '');
const isOverlay = () => typeof OVERLAY_WINDOW !== 'undefined' && !!OVERLAY_WINDOW;
const shopDefs = () => (typeof SHOP_CATEGORY_DEFS !== 'undefined' ? SHOP_CATEGORY_DEFS : null);
const say = (msg, kind) => { if (typeof toast === 'function') toast(msg, kind || ''); };
const nowS = () => Date.now() + st.offset;
const plural = (n, one, many) => `${full(n)} ${n === 1 ? one : many}`;

// 3:00, 0:05, or 1:02:03 for an hour or more (whole seconds, rounded up, so 0:00 only when it's really time).
function clock(ms) {
  const s = Math.max(0, Math.ceil(num(ms) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
// A length of time taken off (rounded to the nearest second, not up).
const dur = ms => clock(Math.round(num(ms) / 1000) * 1000);
// 0.042 -> "4.2%", 0.1 -> "10%"
function pctText(f) {
  const p = Math.round(num(f) * 1000) / 10;
  return (Number.isInteger(p) ? String(p) : p.toFixed(1)) + '%';
}
// The server sends factoryPct as a fraction (0..0.10); a percent (4.2) is taken too.
const asFrac = v => { const n = num(v); return n > FACTORY_MAX + 1e-9 ? n / 100 : n; };
const clampFactory = f => Math.max(0, Math.min(FACTORY_MAX, num(f)));
// The Factory's discount for a lifetime donation: 1% per 10,000 Orbs, up to 10% (the server's factoryPct()).
const mirrorPct = donated => clampFactory(Math.max(0, num(donated)) / FACTORY_FULL * FACTORY_MAX);
// The shortest delivery the upgrades allow (the server's deliveryMinMs()), for drawing the tab before it answers.
function mirrorMin(up) {
  if (up.instant) return 0;
  if (up.aiDrivers) return AI_MS;
  return Math.round(MAX_MS * (1 - (up.trucks ? 0.15 : 0) - (up.payRaise ? 0.25 : 0)));
}
// The time a tip of amt more Orbs takes off order d: its share of the 10%, out of the order's full time.
function tipCut(d, amt, ai) {
  if (!d || !(amt > 0) || ai) return 0;
  const before = Math.min(TIP_MAX, num(d.tipped) / TIP_FULL * TIP_MAX);
  const after = Math.min(TIP_MAX, (num(d.tipped) + amt) / TIP_FULL * TIP_MAX);
  const base = num(d.ms) > 0 ? num(d.ms) : Math.max(0, num(d.readyAt) - num(d.at));
  return Math.max(0, Math.floor(base * (after - before)));
}
function progress(d, now) {
  const start = num(d.at) > 0 ? num(d.at) : num(d.readyAt) - (num(d.ms) || MAX_MS);
  const span = num(d.readyAt) - start;
  if (!(span > 0)) return 100;
  return Math.max(0, Math.min(100, (now - start) / span * 100));
}
// A Shop item's name from the page's catalogs (the server's answers leave it out for regular Shop items). Kept in a
// small map, since the timer asks every second.
const nameMemo = new Map();
function itemName(cat, id) {
  if (!cat || !id || cat === 'bundle') return '';
  const k = cat + ':' + id;
  if (nameMemo.has(k)) return nameMemo.get(k);
  let n = '';
  try {
    const def = typeof SHOP_CATEGORY_DEFS !== 'undefined' && SHOP_CATEGORY_DEFS ? SHOP_CATEGORY_DEFS[cat] : null;
    const it = def && Array.isArray(def.catalog) ? def.catalog.find(i => i && i.id === id) : null;
    n = it && it.name ? String(it.name) : '';
    if (!n && typeof winterItemOf === 'function') { const w = winterItemOf(cat, id); n = w && w.name ? String(w.name) : ''; }   // (a limited Holiday item)
  } catch (_) {}
  if (n || nameMemo.size > 2000) { if (nameMemo.size > 2000) nameMemo.clear(); nameMemo.set(k, n); }
  return n;
}
const kindLabel = cat => (cat === 'bundle' ? 'Bundle' : cat === '' ? 'Order'
  : (typeof SHOP_KIND_LABELS !== 'undefined' && SHOP_KIND_LABELS && SHOP_KIND_LABELS[cat]) || '');
// One part of what paid for an order, as the page uses it: { key, label, amount, mine }. key is what the freezer sends
// for it ('orbs', or the id of one of your own cards; '' when it isn't your money, so only "All orders" covers it).
// The server shows you { src: 'orbs' | your card's id | 'card' (someone else's), last4, amount, mine }; the profile's
// own copy has { src: 'orbs' | 'card', owner, main, last4 } (card numbers are never on a profile, so until the server
// answers, your own card there has no key). A card's id is its number: only the last 4 digits are ever shown.
function portionOf(p) {
  const src = String((p && p.src) || 'orbs'), amount = Math.max(0, Math.floor(num(p && p.amount)));
  const last4 = /^\d{4}$/.test(String((p && p.last4) || '')) ? String(p.last4) : /^\d{8,19}$/.test(src) ? src.slice(-4) : '';
  let mine = false, key = '';
  if (src === 'orbs') { mine = !(p && p.mine === false); key = mine ? 'orbs' : ''; }
  else if (src !== 'card') {
    mine = !!p && (p.mine === true || (p.owner != null && String(p.owner) === st.uid));
    key = mine ? (p.main ? 'orbs' : src) : '';   // (your Main card is your Orbs)
  } else if (p && p.mine !== false && p.owner != null && String(p.owner) === st.uid) {
    mine = true;
    key = p.main ? 'orbs' : '';
  }
  const label = src === 'orbs' || (mine && p && p.main) ? 'Orbs' : last4 ? `Card •••• ${last4}` : 'Card';
  return { key, label, amount, mine };
}
function paidText(paid) {
  const parts = (paid || []).filter(p => p.amount > 0);
  if (!parts.length) return 'Free';
  return 'Paid with ' + parts.map(p => `${p.label} (${full(p.amount)})`).join(' + ');
}
function listText(names) {
  const shown = names.slice(0, 3), more = names.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${full(more)} more`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : (shown[0] || '');
}

// ---------- the delivery list ----------
// An entry on your list: one Shop item, or a bundle (cat 'bundle', count items, grant { cat: [ids] } in the profile's
// copy) when an order is too big to list. Entries bought together share `order`: one truck, so a tip, a cancel and the
// arrival are for all of them.
const okEntry = d => !!d && typeof d === 'object' && d.id != null && String(d.id) !== '' && num(d.readyAt) > 0;
function norm(d) {
  const readyAt = num(d.readyAt), ms = Math.max(0, num(d.ms)), id = String(d.id), cat = String(d.cat || '');
  return {
    id, order: d.order != null && String(d.order) !== '' ? String(d.order) : id,
    cat, item: String(d.item == null ? '' : d.item),
    name: String(d.name || itemName(cat, String(d.item == null ? '' : d.item)) || d.item || (cat === 'bundle' ? 'Shop items' : 'Something')),
    count: Math.max(0, Math.floor(num(d.count))),
    from: typeof d.from === 'string' ? d.from : '',
    grant: d.grant && typeof d.grant === 'object' && !Array.isArray(d.grant) ? d.grant : null,
    readyAt, ms, at: num(d.at) > 0 ? num(d.at) : (ms ? readyAt - ms : 0),
    tipped: Math.max(0, num(d.tipped)),
    paid: Array.isArray(d.paid) ? d.paid.filter(p => p && typeof p === 'object').map(portionOf) : [],
    _localAt: num(d._localAt),
  };
}
const itemsOf = d => (d.cat === 'bundle' ? Math.max(1, d.count) : 1);
const countItems = list => list.reduce((s, d) => s + itemsOf(d), 0);
// The list as orders (one row, one truck each): { key, id (an entry to tip with), entries, cat ('' when mixed), name,
// items, at, readyAt, ms, tipped, from, paid }.
function ordersOf(list) {
  const map = new Map();
  for (const d of list) {
    let o = map.get(d.order);
    if (!o) map.set(d.order, o = { key: d.order, entries: [], at: 0, readyAt: 0, ms: 0, tipped: 0, from: '', items: 0 });
    o.entries.push(d);
    o.at = o.at && d.at ? Math.min(o.at, d.at) : (o.at || d.at);
    o.readyAt = Math.max(o.readyAt, d.readyAt);
    o.ms = Math.max(o.ms, d.ms);
    o.tipped = Math.max(o.tipped, d.tipped);
    o.from = o.from || d.from;
    o.items += itemsOf(d);
  }
  return [...map.values()].map(o => {
    const cats = new Set(o.entries.map(d => d.cat)), paid = new Map();
    o.entries.forEach(d => d.paid.forEach(p => {
      const k = p.key || 'x' + p.label, q = paid.get(k);
      if (q) q.amount += p.amount; else paid.set(k, { ...p });
    }));
    return {
      ...o, id: o.entries[0].id, cat: cats.size === 1 ? [...cats][0] : '',
      name: o.entries.length === 1 ? o.entries[0].name : listText(o.entries.map(d => d.name)),
      paid: [...paid.values()],
    };
  }).sort((a, b) => a.readyAt - b.readyAt || a.at - b.at);
}
function profileList() {
  const p = prof(), raw = p && Array.isArray(p.deliveries) ? p.deliveries : [];
  return raw.filter(okEntry).map(norm);
}
// Things on their way to someone else that your Orbs or cards paid for (gifts you sent, or someone using your card):
// the answer's onYourCards [{ cat, item, name, amount, last4, src: 'orbs' | your card's id, readyBy, count, gift, to }],
// plus gifts you just bought that no answer has shown yet.
function outNorm(r, local) {
  const card = r.src && r.src !== 'orbs' ? String(r.src) : '';
  const paid = num(r.amount) > 0 ? [portionOf({ src: card || 'orbs', last4: r.last4, amount: r.amount, mine: true })] : [];
  return {
    cat: String(r.cat || ''), item: String(r.item == null ? '' : r.item), name: String(r.name || itemName(String(r.cat || ''), String(r.item == null ? '' : r.item)) || r.item || 'Something'),
    count: Math.max(0, Math.floor(num(r.count))), readyBy: num(r.readyBy), gift: !!r.gift, to: typeof r.to === 'string' ? r.to : '',
    paid, _localAt: local ? Date.now() : 0,
  };
}
function outgoingList(now) {
  const a = st.ans, out = (a && Array.isArray(a.onYourCards) ? a.onYourCards : []).filter(r => r && typeof r === 'object' && num(r.readyBy) > 0).map(r => outNorm(r));
  st.outLocal.forEach(r => { if (!out.some(x => x.cat === r.cat && x.item === r.item && Math.abs(x.readyBy - r.readyBy) < 10000)) out.push(r); });
  return out.filter(r => r.readyBy > now).sort((x, y) => x.readyBy - y.readyBy);
}
function reset(id) {
  Object.assign(st, {
    uid: id || '', ans: null, ansAt: 0, freshAt: 0, lastNow: 0, list: null, gone: new Set(), busy: '', loading: false, loadErr: '',
    claimBusy: false, nextClaimAt: 0, failN: 0, notDueN: 0, arrived: [], outLocal: [], sent: null, bundleProf: null, tipFor: '', tipAmt: '', donAmt: '',
    freezeSel: null, timePending: null, timeNote: '', lastProf: null, paintSig: '',
  });
}
function syncUser() { const id = uid(); if (id !== st.uid) reset(id); }
// Gifts you sent that haven't come up yet, [{ to, at }], kept on this device: once one is due, this page asks the server to
// hand it over (claim), so your Blessing of Giving goes up even while they're away.
const sentKey = () => 'frixion_gifts_sent_' + st.uid;
function sentGifts() {
  if (!st.sent) {
    let l = null;
    try { l = JSON.parse(localStorage.getItem(sentKey())); } catch (_) {}
    st.sent = (Array.isArray(l) ? l : []).filter(x => x && typeof x.to === 'string' && num(x.at) > 0);
  }
  return st.sent;
}
function keepSentGifts(l) {
  st.sent = l.slice(-50);
  try { if (l.length) localStorage.setItem(sentKey(), JSON.stringify(st.sent)); else localStorage.removeItem(sentKey()); } catch (_) {}
}
const sentDue = () => sentGifts().filter(x => x.at + 1500 <= nowS());
// A new profile snapshot can carry orders from another device (or drop ones that arrived there). Right after the
// server told us something, the newest snapshot gets a few seconds to catch up before it's taken.
function syncProfile() {
  const p = prof();
  if (!p || p === st.lastProf) return;
  if (st.list === null) { st.lastProf = p; return; }   // (until the server answers, the profile's list is used as it is)
  if (st.claimBusy || st.busy || Date.now() - st.freshAt < 4000) return;   // (looked at again on the next tick)
  st.lastProf = p;
  const fresh = profileList(), ids = new Set(fresh.map(d => d.id));
  const keep = st.list.filter(d => !ids.has(d.id) && d._localAt && Date.now() - d._localAt < 8000);
  st.list.forEach(d => { if (!ids.has(d.id) && !keep.includes(d)) st.gone.add(d.id); });
  st.list = fresh.filter(d => !st.gone.has(d.id)).concat(keep);
}
function pendingList() {
  syncUser();
  if (!st.uid) return [];
  syncProfile();
  return (st.list || profileList()).filter(d => !st.gone.has(d.id)).sort((a, b) => a.readyAt - b.readyAt);
}
const sigOf = (list, out) => list.map(d => `${d.id}:${d.readyAt}:${d.tipped}`).join('|') + '#' + st.arrived.length
  + '#' + out.map(r => `${r.cat}:${r.item}:${r.readyBy}`).join('|');

// ---------- talking to the server ----------
async function call(action, body) {
  if (typeof orbsCall !== 'function') throw new Error('Could not reach Frixion. Try again in a moment.');
  const t0 = Date.now();
  const r = await orbsCall('delivery', { action, ...(body || {}) });
  if (r && num(r.now) > 0) st.offset = num(r.now) - Math.round((t0 + Date.now()) / 2);
  return r;
}
// Paid actions go through the page's payment chooser (the Orbs balance, a saved card or a typed one).
async function payCall(label, amount, action, body) {
  if (typeof flushEarn === 'function') { try { await flushEarn(); } catch (_) {} }
  if (typeof bankWithPayment === 'function') return await bankWithPayment(label, amount, pay => call(action, { ...body, ...pay }));
  return await call(action, body);
}
function setOrbs(v) {
  const p = prof(), n = Number(v);
  if (!p || v == null || !Number.isFinite(n)) return;
  p.orbs = n;
  const chip = $('shop-orb-amt');
  if (chip && typeof orbsLabel === 'function') chip.textContent = orbsLabel(p);
}
function egg(id) {
  if (!id || typeof id !== 'string') return;
  if (typeof eggFindOnce === 'function') eggFindOnce(id);
  else if (typeof eggFind === 'function') eggFind(id);
}
// Every delivery answer: { ok, now, deliveries, granted, settings, upgrades, donated, factoryPct, canSkip, skip, freezer,
// ...}. sentAt: when it was asked (orders added here after that aren't in it yet).
function applyAnswer(r, sentAt) {
  pendSet = null;
  if (!r || typeof r !== 'object') return r;
  syncUser();
  const sNow = num(r.now);
  if (!(sNow > 0 && sNow < st.lastNow)) {   // (an answer older than the one we have only brings what it granted)
    if (sNow > 0) st.lastNow = sNow;
    st.ans = r; st.ansAt = st.freshAt = Date.now(); st.loadErr = '';
    if (Array.isArray(r.deliveries)) {
      const next = r.deliveries.filter(okEntry).map(norm), ids = new Set(next.map(d => d.id)), keep = [];
      const old = st.list || profileList();
      old.forEach(d => {
        if (ids.has(d.id)) return;
        if (d._localAt && d._localAt >= (sentAt || 0)) keep.push(d);
        else st.gone.add(d.id);
      });
      // (answers leave out which items a bundle holds: the profile's copy has them, for the Shop's "On its way")
      next.forEach(d => {
        if (d.cat !== 'bundle' || d.grant) return;
        const was = old.find(x => x.id === d.id && x.grant) || profileList().find(x => x.id === d.id && x.grant);
        if (was) d.grant = was.grant;
      });
      st.list = next.filter(d => !st.gone.has(d.id)).concat(keep);
    }
    if (Array.isArray(r.onYourCards)) st.outLocal = st.outLocal.filter(x => x._localAt >= (sentAt || 0));
  }
  if (r.orbs != null) setOrbs(r.orbs);
  if (Array.isArray(r.granted) && r.granted.length) gotItems(r.granted);
  if (r.egg) egg(r.egg);
  if (num(r.cancelled) > 0 && window.FxHoliday) FxHoliday.refresh();   // (the event tab can sell those again)
  badge();
  return r;
}
// Things that arrived (granted: [{ cat, item, name, count, from }]): they're yours now, so the Shop shows them that way
// at once (the profile snapshot confirms it). A bundle's items aren't listed, so the Shop waits for that snapshot.
function gotItems(granted) {
  pendSet = null;
  const items = granted.filter(g => g && typeof g === 'object' && g.cat).map(g => ({
    cat: String(g.cat), item: String(g.item == null ? '' : g.item), name: String(g.name || itemName(String(g.cat), String(g.item == null ? '' : g.item)) || g.item || 'Something'),
    count: Math.max(0, Math.floor(num(g.count))), from: typeof g.from === 'string' && g.from !== st.uid ? g.from : '',
  }));
  if (!items.length) return;
  const p = prof(), defs = shopDefs(), cats = new Set();
  items.forEach(g => {
    if (g.cat === 'bundle') { st.bundleProf = p || {}; return; }
    const def = defs && defs[g.cat];
    if (p && def && def.ownedField && g.item) p[def.ownedField] = [...new Set([...(Array.isArray(p[def.ownedField]) ? p[def.ownedField] : []), g.item])];
    cats.add(g.cat);
  });
  st.list = (st.list || profileList()).filter(d => {
    const hit = items.some(g => g.cat === d.cat && (g.cat === 'bundle' ? g.name === d.name && g.count === d.count : g.item === d.item));
    if (hit) st.gone.add(d.id);
    return !hit;
  });
  items.forEach(g => st.arrived.unshift({ ...g, at: Date.now() }));
  st.arrived = st.arrived.slice(0, ARRIVED_KEEP);
  const n = countItems(items);
  if (items.length === 1) say(items[0].from ? `${items[0].name} from ${items[0].from} just arrived.` : `${items[0].name} just arrived.`);
  else say(`${full(n)} things just arrived: ${listText(items.map(g => g.name))}.`);
  if (cats.has('badges') && typeof checkAllBadges === 'function') { try { checkAllBadges(); } catch (_) {} }
  if (cats.size && !paneOpen() && typeof refreshOpenShopPanes === 'function') { try { refreshOpenShopPanes([...cats]); } catch (_) {} }
}

// ---------- the timer: countdowns, the badge, and claiming what's due ----------
function badge(n) {
  if (n == null) n = countItems(pendingList());
  document.querySelectorAll('[data-fx-delivery-count]').forEach(el => {
    el.textContent = n > 99 ? '99+' : String(n);
    el.classList.toggle('hidden', !n);
  });
}
function paneOpen() {
  const p = st.pane;
  if (!p || !p.isConnected || p.classList.contains('hidden')) return false;
  const v = $('shop-view');
  return !(v && v.classList.contains('hidden'));
}
async function claim() {
  if (st.claimBusy || !st.uid) return;
  st.claimBusy = true;
  const sentAt = Date.now(), due = new Set(pendingList().filter(d => d.readyAt <= nowS()).map(d => d.id));
  const to = [...new Set(sentDue().map(x => x.to))].slice(0, 10), upTo = nowS() - 1500;
  let ok = false;
  try {
    applyAnswer(await call('claim', to.length ? { sent: to } : null), sentAt);
    if (to.length) keepSentGifts(sentGifts().filter(x => !(to.includes(x.to) && x.at <= upTo)));
    ok = true;
    st.failN = 0;
    const still = pendingList().filter(d => due.has(d.id) && d.readyAt <= nowS());
    // Still due and still listed: the server didn't hand them over (its clock, or something it can't grant), so ask
    // again later, waiting longer each time.
    st.notDueN = still.length ? st.notDueN + 1 : 0;
    st.nextClaimAt = Date.now() + (st.notDueN ? Math.min(300000, 3000 * 2 ** (st.notDueN - 1)) : 0);
  } catch (err) {
    st.failN++;
    st.nextClaimAt = Date.now() + Math.min(300000, 15000 * 2 ** (st.failN - 1));
    console.warn('Delivery check failed:', err && err.message);
  } finally {
    st.claimBusy = false;
    if (ok && paneOpen() && st.kind === 'delivery') paintDelivery();
  }
}
function paintLive(list, out, now) {
  const pane = st.pane;
  if (!pane) return;
  const byKey = new Map(ordersOf(list).map(o => [o.key, o]));
  pane.querySelectorAll('[data-dlv-row]').forEach(row => {
    const o = byKey.get(row.dataset.dlvRow);
    if (!o) return;
    const left = Math.max(0, o.readyAt - now), pct = progress(o, now).toFixed(2);
    const l = row.querySelector('.dlv-left'), bar = row.querySelector('.dlv-bar i'), tr = row.querySelector('.dlv-truck');
    if (l) l.textContent = left > 0 ? clock(left) : 'Arriving...';
    if (bar) bar.style.width = pct + '%';
    if (tr) { tr.style.left = pct + '%'; tr.style.transform = `translate(-${pct}%, -50%)`; }
  });
  pane.querySelectorAll('[data-dlv-out]').forEach(row => {
    const r = out[Number(row.dataset.dlvOut)], l = row.querySelector('.dlv-left');
    if (r && l) l.textContent = clock(r.readyBy - now);
  });
  updateTip();
  updateFreeze();
}
// Which Shop items are on their way: Map('cat:id' -> entry), bundles' items too (from the profile's copy).
function etaMap(list) {
  const map = new Map();
  list.forEach(d => {
    if (d.cat !== 'bundle' && d.item) map.set(`${d.cat}:${d.item}`, d);
    if (d.grant) Object.keys(d.grant).forEach(c => { if (Array.isArray(d.grant[c])) d.grant[c].forEach(id => map.set(`${c}:${id}`, d)); });
  });
  return map;
}
// The Shop's "On its way" buttons (cardButtonHTML) count down too.
function paintEtas(list, now) {
  const root = $('shop-view');
  if (!root || root.classList.contains('hidden')) return;
  const els = root.querySelectorAll('[data-fx-eta]');
  if (!els.length) return;
  const map = etaMap(list);
  els.forEach(el => {
    const d = map.get(el.dataset.fxEta);
    el.textContent = d ? (d.readyAt > now ? `On its way ${clock(d.readyAt - now)}` : 'Arriving...') : 'Arrived';
  });
}
function tick() {
  syncUser();
  if (!st.uid || isOverlay() || document.hidden) return;
  const list = pendingList(), now = nowS();
  badge(countItems(list));
  if (st.bundleProf && prof() && prof() !== st.bundleProf) {   // (the profile with a bundle's items is here)
    st.bundleProf = null;
    if (typeof checkAllBadges === 'function') { try { checkAllBadges(); } catch (_) {} }
    if (typeof refreshOpenShopPanes === 'function' && !(paneOpen() && st.kind === 'delivery')) { try { refreshOpenShopPanes(); } catch (_) {} }
  }
  if (paneOpen() && st.kind === 'delivery') {
    const out = outgoingList(now);
    if (sigOf(list, out) !== st.paintSig) paintDelivery();
    else paintLive(list, out, now);
  }
  paintEtas(list, now);
  if (!st.claimBusy && Date.now() >= st.nextClaimAt && (list.some(d => d.readyAt <= now) || sentDue().length)) claim();
}

// ---------- what the Delivery tab shows ----------
function view() {
  const p = prof() || {}, a = st.ans;
  const dv = p.delivery && typeof p.delivery === 'object' ? p.delivery : {};
  const au = a && a.upgrades && typeof a.upgrades === 'object' ? a.upgrades : {};
  const pu = dv.upgrades && typeof dv.upgrades === 'object' ? dv.upgrades : {};
  // (upgrades are for good, so whichever of the answer and the profile has one is right)
  const up = { trucks: !!(au.trucks || pu.trucks), payRaise: !!(au.payRaise || pu.payRaise), aiDrivers: !!(au.aiDrivers || pu.aiDrivers), instant: !!(au.instant || pu.instant) };
  const set = a && a.settings && typeof a.settings === 'object' ? a.settings : {};
  const minMs = set.minMs != null && Number.isFinite(Number(set.minMs)) ? Math.max(0, num(set.minMs)) : mirrorMin(up);
  const maxMs = num(set.maxMs) > 0 ? num(set.maxMs) : MAX_MS;
  let chosen = st.timePending != null ? st.timePending : num(set.chosenMs) > 0 ? num(set.chosenMs) : num(dv.chosenMs) > 0 ? num(dv.chosenMs) : minMs;
  chosen = Math.min(maxMs, Math.max(minMs, chosen));
  const donated = Math.max(num(a && a.donated), num(dv.donated));
  const fr = a && a.freezer && typeof a.freezer === 'object' ? a.freezer : {};
  return {
    known: !!a, upgrades: up, minMs, maxMs, chosenMs: chosen, donated, factoryPct: factoryPct(),
    canSkip: !!(a && a.canSkip), skip: a ? !!a.skip : !!dv.skip,
    freezer: { readyAt: fr.readyAt != null ? num(fr.readyAt) : (num(dv.freezerAt) > 0 ? num(dv.freezerAt) + FREEZER_CD_MS : 0), absoluteZero: !!fr.absoluteZero },
  };
}
function factoryPct() {
  const p = prof(), dv = p && p.delivery && typeof p.delivery === 'object' ? p.delivery : null, a = st.ans;
  const donated = Math.max(num(a && a.donated), num(dv && dv.donated));
  if (a && a.factoryPct != null && num(a.donated) >= donated) return clampFactory(asFrac(a.factoryPct));
  return mirrorPct(donated);
}
// A Shop price after the Factory's discount, in whole Orbs. Goes after the Blessing of Giving:
// applyFactory(price - floor(price * giving%)), the same math as the server's applyFactory(discounted(price, giving), u).
function applyFactory(price) {
  const p = Number(price);
  if (!Number.isFinite(p)) return p;
  const w = Math.max(0, Math.floor(p)), f = factoryPct();
  return f > 0 && w > 0 ? w - Math.floor(w * f + 1e-9) : w;
}
function equipState(cat, id) {
  const p = prof(), defs = shopDefs(), def = defs && defs[cat];
  if (!p || !def || cat === 'music' || !(Array.isArray(p[def.ownedField]) && p[def.ownedField].includes(id))) return 'none';
  const on = cat === 'badges' ? (typeof equippedBadgesOf === 'function' && equippedBadgesOf(p).includes(id)) : cat === 'avatar' ? itemWorn(cat, id) : p[def.equipField] === id;
  return on ? 'on' : 'off';
}
// The freezer's choices: your Orbs and each of your cards that paid for something still on its way (shown by its last
// 4 digits only). Someone else's card, and free orders, only go with "All orders".
function sourcesOf(orders, out) {
  const seen = new Map(), add = p => { if (p.key && !seen.has(p.key)) seen.set(p.key, { key: p.key, label: p.label }); };
  orders.forEach(o => o.paid.forEach(add));
  out.forEach(r => r.paid.forEach(add));
  return [...seen.values()].sort((a, b) => (a.key === 'orbs' ? -1 : b.key === 'orbs' ? 1 : a.label.localeCompare(b.label)));
}
// What the freezer would cancel (as the server picks): whole orders on your list, except gifts someone else paid for,
// and what's on its way to someone else with your money.
function freezeHits(orders, out, sel = st.freezeSel) {
  const own = orders.filter(o => !(o.from && o.from !== st.uid && !o.paid.some(p => p.mine)));
  if (!sel) return { own, out, n: own.length + out.length };
  const hit = x => x.paid.some(p => p.key && sel.has(p.key));
  const a = own.filter(hit), b = out.filter(hit);
  return { own: a, out: b, n: a.length + b.length };
}

// One order on its way to you (o from ordersOf).
function rowHTML(o, now, v) {
  const left = Math.max(0, o.readyAt - now), pct = progress(o, now).toFixed(2), kind = kindLabel(o.cat);
  const meta = [];
  if (o.items > 1) meta.push(`${full(o.items)} items`);
  // (a gift shows who sent it, not their card)
  meta.push(o.from && o.from !== st.uid && !o.paid.some(p => p.mine) ? `A gift from ${o.from}` : paidText(o.paid));
  if (o.tipped > 0) meta.push(`Tipped ${full(o.tipped)}`);
  return `<div class="dlv-row${st.tipFor === o.key ? ' is-picked' : ''}" data-dlv-row="${e(o.key)}">
    <div class="dlv-main">
      <div class="dlv-top">${kind ? `<span class="dlv-kind">${e(kind)}</span>` : ''}<b class="dlv-name" title="${e(o.name)}">${e(o.name)}</b><span class="dlv-left">${left > 0 ? clock(left) : 'Arriving...'}</span></div>
      <div class="dlv-track"><div class="dlv-bar"><i style="width:${pct}%"></i></div><span class="dlv-truck" style="left:${pct}%;transform:translate(-${pct}%, -50%)">${TRUCK_SVG}</span></div>
      <div class="dlv-meta">${e(meta.join(' · '))}</div>
    </div>
    ${v.upgrades.instant ? '' : `<button type="button" class="btn-secondary slim dlv-tip-btn" data-dlv-tip="${e(o.key)}">Tip</button>`}
  </div>`;
}
function arrivedHTML() {
  if (!st.arrived.length) return '';
  return `<div class="shop-section-label">Just arrived</div><div class="dlv-list">${st.arrived.map((a, i) => {
    const kind = kindLabel(a.cat), eq = a.cat === 'bundle' ? 'none' : equipState(a.cat, a.item);
    const btn = eq === 'off' ? `<button type="button" class="btn-secondary slim" data-dlv-equip="${i}">Equip</button>`
      : eq === 'on' ? '<span class="dlv-owned">Equipped</span>' : '';
    const note = a.from ? `from ${a.from}` : a.cat === 'bundle' && a.count > 1 ? `${full(a.count)} items` : '';
    return `<div class="dlv-row is-done"><div class="dlv-main"><div class="dlv-top">${kind ? `<span class="dlv-kind">${e(kind)}</span>` : ''}<b class="dlv-name" title="${e(a.name)}">${e(a.name)}</b>${note ? `<span class="dlv-for">${e(note)}</span>` : ''}<span class="dlv-left is-done">Arrived</span></div></div>${btn}</div>`;
  }).join('')}</div>`;
}
// Things on their way to someone else that your money paid for (no tipping: they're not yours).
function outgoingHTML(out, now) {
  if (!out.length) return '';
  return `<div class="shop-section-label">Paid with your money (${full(out.length)})</div><div class="dlv-list">${out.map((r, i) => {
    const kind = kindLabel(r.cat);
    const who = r.gift ? (r.to ? `A gift for ${r.to}` : 'A gift you sent')
      : r.paid.some(p => p.key === 'orbs') ? 'Someone else spent your Orbs on this' : 'Someone else bought this with your card';
    const meta = [r.cat === 'bundle' && r.count > 1 ? `${full(r.count)} items` : '', r.paid.length ? paidText(r.paid) : '', who].filter(Boolean);
    return `<div class="dlv-row is-out" data-dlv-out="${i}"><div class="dlv-main">
      <div class="dlv-top">${kind ? `<span class="dlv-kind">${e(kind)}</span>` : ''}<b class="dlv-name" title="${e(r.name)}">${e(r.name)}</b><span class="dlv-left">${clock(r.readyBy - now)}</span></div>
      <div class="dlv-meta">${e(meta.join(' · '))}</div>
    </div></div>`;
  }).join('')}</div>`;
}
function tipPreview(o, amt, v, now) {
  if (!o) return '';
  const left = Math.max(0, o.readyAt - now), ai = v.upgrades.aiDrivers;
  if (!(amt > 0)) {
    if (!ai && o.tipped >= TIP_FULL) return 'This one already got the full 10%. More tips won\'t speed it up.';
    return (o.tipped > 0 ? `${full(o.tipped)} Orbs tipped on this one so far. ` : '') + `Arrives in ${clock(left)}.`;
  }
  const cut = Math.min(left, tipCut(o, amt, ai)), room = Math.max(0, TIP_FULL - o.tipped);
  let txt = `Cuts ${dur(cut)} off. Arrives in ${clock(left - cut)}.`;
  if (!ai && amt > room) txt += room > 0 ? ` Only ${full(room)} of it counts.` : ' Tips can\'t make it any faster.';
  return txt;
}
const tipName = o => (o.items > 1 && o.entries.length > 1 ? `${o.name} (${full(o.items)} items)` : o.name);
function tipCardHTML(v, orders, now) {
  const ai = v.upgrades.aiDrivers;
  const pick = orders.find(o => o.key === st.tipFor) || orders[0] || null;
  if (pick) st.tipFor = pick.key;
  const amt = Math.floor(num(st.tipAmt));
  let body;
  if (!orders.length) body = `<div class="dlv-muted">${v.upgrades.instant ? 'You have Instant Orders, so there are no deliveries to tip for.' : 'Nothing is on the way right now, so there\'s no driver to tip.'}</div>`;
  else body = `<select class="shop-filter-select dlv-select" id="dlv-tip-for" aria-label="Order to tip for">${orders.map(o => `<option value="${e(o.key)}"${pick && o.key === pick.key ? ' selected' : ''}>${e(tipName(o))}</option>`).join('')}</select>
      <div class="dlv-amt-row">
        <input type="number" class="dlv-amt" id="dlv-tip-amt" min="1" step="1" inputmode="numeric" placeholder="Orbs" value="${amt > 0 ? amt : ''}" aria-label="Tip in Orbs">
        ${TIP_CHIPS.map(n => `<button type="button" class="dlv-chip" data-dlv-tipamt="${n}">${full(n)}</button>`).join('')}
      </div>
      <div class="dlv-preview" id="dlv-tip-prev">${e(tipPreview(pick, amt, v, now))}</div>
      <button type="button" class="btn-accent-inline slim dlv-go" id="dlv-tip-go"${amt > 0 ? '' : ' disabled'}>${amt > 0 ? `Tip ${full(amt)} Orbs` : 'Tip'}</button>`;
  return `<div class="dlv-card">
    <div class="dlv-card-head"><b>Tip Your Driver</b><span class="dlv-tag">UP TO 10% FASTER</span></div>
    <div class="dlv-card-desc">${ai && orders.length ? 'You have AI Drivers. Tips don\'t speed them up, but you can still leave one.' : 'Every 100 Orbs you tip on an order takes 1% off its delivery time, up to 10% at 1,000 Orbs.'}</div>
    ${body}
  </div>`;
}
function donPreview(v, amt) {
  const room = Math.max(0, FACTORY_FULL - v.donated);
  if (!(amt > 0)) return room > 0 ? `${full(room)} more Orbs gets you the full 10%.` : 'You have the full 10% off. Donating more has no effect.';
  if (room <= 0) return 'You already have the full 10% off, so this has no effect.';
  if (amt > room) return `Takes the Shop to 10% off. ${full(amt - room)} of it has no effect.`;
  return `Takes the Shop to ${pctText(mirrorPct(v.donated + amt))} off.`;
}
function donateCardHTML(v) {
  const amt = Math.floor(num(st.donAmt)), room = Math.max(0, FACTORY_FULL - v.donated);
  const bar = Math.min(100, v.donated / FACTORY_FULL * 100);
  return `<div class="dlv-card">
    <div class="dlv-card-head"><b>Donate to the Factory</b><span class="dlv-tag">UP TO 10% OFF</span></div>
    <div class="dlv-card-desc">Every 10,000 Orbs you donate permanently takes 1% off the whole Shop, up to 10% at 100,000 Orbs. Anything past that has no effect.</div>
    <div class="bf-bar dlv-don-bar"><i style="width:${bar.toFixed(2)}%"></i></div>
    <div class="dlv-stat"><span>${full(Math.min(v.donated, FACTORY_FULL))} / ${full(FACTORY_FULL)} Orbs donated</span><b>${e(pctText(v.factoryPct))} off</b></div>
    <div class="dlv-amt-row">
      <input type="number" class="dlv-amt" id="dlv-don-amt" min="1" step="1" inputmode="numeric" placeholder="Orbs" value="${amt > 0 ? amt : ''}" aria-label="Donation in Orbs">
      ${DONATE_CHIPS.map(n => `<button type="button" class="dlv-chip" data-dlv-donamt="${n}">${full(n)}</button>`).join('')}
      ${room > 0 && !DONATE_CHIPS.includes(room) ? `<button type="button" class="dlv-chip" data-dlv-donamt="${room}">The rest (${fmt(room)})</button>` : ''}
    </div>
    <div class="dlv-preview" id="dlv-don-prev">${e(donPreview(v, amt))}</div>
    <button type="button" class="btn-accent-inline slim dlv-go" id="dlv-don-go"${amt > 0 ? '' : ' disabled'}>${amt > 0 ? `Donate ${full(amt)} Orbs` : 'Donate'}</button>
  </div>`;
}
function timeCardHTML(v) {
  const head = t => `<div class="dlv-card-head"><b>Delivery Time</b><span class="dlv-time-val" id="dlv-time-val">${e(t)}</span></div>`;
  if (v.upgrades.instant) return `<div class="dlv-card">${head('Instant')}<div class="dlv-card-desc">You have Instant Orders, so there's no wait.</div></div>`;
  const min = v.minMs, max = Math.max(v.minMs, v.maxMs), cur = v.chosenMs, fixed = max <= min;
  const pct = fixed ? 100 : (cur - min) / (max - min) * 100;
  const note = st.timeNote || (v.canSkip && v.skip ? 'Skip delivery is on, so this has no effect right now.' : '');
  return `<div class="dlv-card">
    ${head(clock(cur))}
    <div class="dlv-card-desc">How long new orders take. Pick anything from your shortest time up to ${clock(max)}.</div>
    <input type="range" class="mt-scrub dlv-range" id="dlv-time" min="${min}" max="${max}" step="1000" value="${cur}" style="--pct:${pct.toFixed(2)}%"${fixed ? ' disabled' : ''} aria-label="Delivery time">
    <div class="dlv-range-ends"><span>${clock(min)}</span><span>${clock(max)}</span></div>
    <div class="dlv-preview" id="dlv-time-note">${e(note)}</div>
  </div>`;
}
function freezerCardHTML(v, orders, out) {
  const az = v.freezer.absoluteZero, srcs = sourcesOf(orders, out), any = freezeHits(orders, out, null).n > 0;
  // (a pick that's no longer on the list goes back to all)
  if (st.freezeSel && ![...st.freezeSel].every(k => srcs.some(s => s.key === k))) st.freezeSel = null;
  const sel = st.freezeSel;
  let body;
  if (!any) body = '<div class="dlv-muted">Nothing to cancel right now.</div>';
  else body = `<div class="dlv-amt-row" role="group" aria-label="Which orders">
        <button type="button" class="dlv-chip${sel ? '' : ' on'}" data-dlv-src="all" aria-pressed="${!sel}">All orders</button>
        ${srcs.map((s, i) => `<button type="button" class="dlv-chip${sel && sel.has(s.key) ? ' on' : ''}" data-dlv-src="${i}" aria-pressed="${!!(sel && sel.has(s.key))}">${e(s.label)}</button>`).join('')}
      </div>
      <div class="dlv-preview" id="dlv-frz-prev"></div>
      <button type="button" class="btn-danger slim dlv-go" id="dlv-frz-go">Cancel Orders</button>`;
  return `<div class="dlv-card">
    <div class="dlv-card-head"><b>${az ? 'Absolute Zero Transactions Freezer' : 'Transactions Freezer'}</b><span class="dlv-tag">${az ? 'NO COOLDOWN' : 'FREE'}</span></div>
    <div class="dlv-card-desc">Cancel orders that haven't arrived yet. What you paid goes back where it came from.${az || !any ? '' : ' Then it needs 30 seconds to cool down.'}</div>
    ${body}
  </div>`;
}
function upgradesHTML(v) {
  const up = v.upgrades;
  return `<div class="shop-section-label">Upgrades</div><div class="dlv-up-grid">${UPGRADES.map(u => {
    const owned = up[u.key];
    const moot = owned ? '' : up.instant && u.key !== 'instant' ? 'Does nothing with Instant Orders.'
      : up.aiDrivers && (u.key === 'trucks' || u.key === 'payRaise') ? 'Does nothing with AI Drivers.' : '';
    return `<div class="bsec-card dlv-up${owned ? ' is-owned' : ''}">
      <div class="bsec-c-head"><span class="bsec-c-name">${e(u.name)}</span><span class="bsec-c-tag">${owned ? 'OWNED' : 'ONE-TIME'}</span></div>
      <div class="bsec-c-desc">${e(u.desc)}${moot ? `<span class="dlv-moot">${e(moot)}</span>` : ''}</div>
      <div class="bsec-c-foot"><span class="bsec-c-stat dlv-price">${orb(12)}${full(u.cost)}</span>${owned ? '<span class="dlv-owned">Owned</span>' : `<button type="button" class="btn-accent-inline slim" data-dlv-up="${u.key}">Buy</button>`}</div>
    </div>`;
  }).join('')}</div>`;
}
function deliveryHTML(list, out) {
  const v = view(), now = nowS(), up = v.upgrades, skipOn = v.canSkip && v.skip, orders = ordersOf(list), n = countItems(list);
  const sub = up.instant ? 'You have Instant Orders, so everything you buy arrives instantly.'
    : skipOn ? 'Skip delivery is on, so everything you buy arrives instantly.'
    : 'Shop items are delivered by truck. Track your orders and speed them up here.';
  const banner = `<div class="shop-rush-banner dlv-banner">
      <span class="shop-rush-title">Delivery</span>
      <div class="shop-rush-sub">${e(sub)}</div>
      <div class="dlv-pills">
        <span class="dlv-pill">Delivery time <b>${up.instant ? 'Instant' : e(clock(v.chosenMs))}</b></span>
        <span class="dlv-pill">Shop discount <b>${e(pctText(v.factoryPct))}</b></span>
        ${skipOn ? '<span class="dlv-pill is-on">Skip delivery <b>On</b></span>' : ''}
      </div>
    </div>`;
  const err = st.loadErr && !v.known ? `<div class="shop-cross-hint dlv-err"><span>${e(st.loadErr)}</span><button type="button" class="shop-rush-switch-btn" data-dlv-retry="1">Try again</button></div>` : '';
  const staff = v.canSkip ? `<div class="dlv-card dlv-staff">
      <div class="dlv-switch-row">
        <div><div class="dlv-card-head"><b>Skip delivery</b><span class="dlv-tag">STAFF</span></div><div class="dlv-card-desc">While this is on, everything you buy arrives instantly.</div></div>
        <label class="toggle-switch"><input type="checkbox" id="dlv-skip"${v.skip ? ' checked' : ''} aria-label="Skip delivery"><span class="toggle-slider"></span></label>
      </div>
    </div>` : '';
  const onWay = `<div class="shop-section-label">On the way (${full(n)})</div>`
    + (orders.length ? `<div class="dlv-list">${orders.map(o => rowHTML(o, now, v)).join('')}</div>`
      : `<div class="shop-empty-state dlv-empty"><b>Nothing on the way</b><span>${up.instant ? 'With Instant Orders, everything arrives instantly.' : 'Items you buy in the Shop appear here until they arrive.'}</span></div>`);
  return banner + err + staff + arrivedHTML() + onWay + outgoingHTML(out, now)
    + `<div class="shop-section-label">Extras</div><div class="dlv-grid">${tipCardHTML(v, orders, now)}${timeCardHTML(v)}${donateCardHTML(v)}${freezerCardHTML(v, orders, out)}</div>`
    + upgradesHTML(v);
}

// ---------- drawing and wiring the tab ----------
function paintDelivery() {
  const pane = st.pane;
  if (!pane || st.kind !== 'delivery') return;
  const list = pendingList(), out = outgoingList(nowS());
  // a redraw keeps your place: the scroll position, and the box you're typing in
  const act = document.activeElement, focusId = act && act.id && pane.contains(act) ? act.id : '';
  const scroller = pane.closest('.shop-body'), top = scroller ? scroller.scrollTop : 0;
  pane.innerHTML = deliveryHTML(list, out);
  st.paintSig = sigOf(list, out);
  wire(pane);
  pane.classList.toggle('dlv-busy', !!st.busy);
  if (scroller) scroller.scrollTop = top;
  if (focusId) { const el = $(focusId); if (el && pane.contains(el)) { try { el.focus({ preventScroll: true }); } catch (_) {} } }
  updateFreeze();
}
function updateTip() {
  const prev = $('dlv-tip-prev'), go = $('dlv-tip-go');
  if (!prev || !go) return;
  const o = ordersOf(pendingList()).find(x => x.key === st.tipFor), amt = Math.floor(num(st.tipAmt));
  prev.textContent = tipPreview(o, amt, view(), nowS());
  go.disabled = !(amt > 0) || !o || !!st.busy;
  go.textContent = amt > 0 ? `Tip ${full(amt)} Orbs` : 'Tip';
}
function updateDon() {
  const prev = $('dlv-don-prev'), go = $('dlv-don-go');
  if (!prev || !go) return;
  const amt = Math.floor(num(st.donAmt));
  prev.textContent = donPreview(view(), amt);
  go.disabled = !(amt > 0) || !!st.busy;
  go.textContent = amt > 0 ? `Donate ${full(amt)} Orbs` : 'Donate';
}
function updateFreeze() {
  const prev = $('dlv-frz-prev'), go = $('dlv-frz-go');
  if (!prev || !go) return;
  const v = view(), now = nowS(), hits = freezeHits(ordersOf(pendingList()), outgoingList(now));
  const wait = v.freezer.absoluteZero ? 0 : Math.max(0, v.freezer.readyAt - now);
  prev.textContent = hits.n ? `Cancels ${plural(hits.n, 'order', 'orders')}.` : 'No orders on the way were paid that way.';
  go.disabled = wait > 0 || !hits.n || !!st.busy;
  go.textContent = wait > 0 ? `Ready in ${clock(wait)}` : 'Cancel Orders';
}
function wire(pane) {
  const retry = pane.querySelector('[data-dlv-retry]');
  if (retry) retry.onclick = () => { st.loadErr = ''; load(); paintDelivery(); };
  pane.querySelectorAll('[data-dlv-tip]').forEach(b => {
    b.onclick = () => {
      st.tipFor = b.dataset.dlvTip;
      paintDelivery();
      const inp = $('dlv-tip-amt');
      if (inp) { inp.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); try { inp.focus({ preventScroll: true }); } catch (_) {} }
    };
  });
  const tipFor = $('dlv-tip-for');
  if (tipFor) tipFor.onchange = () => { st.tipFor = tipFor.value; paintDelivery(); };
  const tipAmt = $('dlv-tip-amt');
  if (tipAmt) {
    tipAmt.oninput = () => { st.tipAmt = tipAmt.value; updateTip(); };
    tipAmt.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); doTip(); } };
  }
  pane.querySelectorAll('[data-dlv-tipamt]').forEach(b => {
    b.onclick = () => { st.tipAmt = b.dataset.dlvTipamt; if (tipAmt) tipAmt.value = st.tipAmt; updateTip(); };
  });
  const tipGo = $('dlv-tip-go');
  if (tipGo) tipGo.onclick = doTip;
  const donAmt = $('dlv-don-amt');
  if (donAmt) {
    donAmt.oninput = () => { st.donAmt = donAmt.value; updateDon(); };
    donAmt.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); doDonate(); } };
  }
  pane.querySelectorAll('[data-dlv-donamt]').forEach(b => {
    b.onclick = () => { st.donAmt = b.dataset.dlvDonamt; if (donAmt) donAmt.value = st.donAmt; updateDon(); };
  });
  const donGo = $('dlv-don-go');
  if (donGo) donGo.onclick = doDonate;
  const range = $('dlv-time');
  if (range) {
    const v = view();
    range.oninput = () => {
      const ms = Number(range.value), span = Math.max(1, v.maxMs - v.minMs);
      const val = $('dlv-time-val');
      if (val) val.textContent = clock(ms);
      range.style.setProperty('--pct', ((ms - v.minMs) / span * 100).toFixed(2) + '%');
    };
    range.onchange = () => saveTime(Number(range.value));
  }
  const skip = $('dlv-skip');
  if (skip) skip.onchange = () => setSkip(skip.checked);
  pane.querySelectorAll('[data-dlv-up]').forEach(b => { b.onclick = () => doUpgrade(b.dataset.dlvUp); });
  pane.querySelectorAll('[data-dlv-src]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.dlvSrc;
      if (k === 'all') st.freezeSel = null;
      else {
        const s = sourcesOf(ordersOf(pendingList()), outgoingList(nowS()))[Number(k)];
        if (!s) return;
        const next = new Set(st.freezeSel || []);
        if (next.has(s.key)) next.delete(s.key); else next.add(s.key);
        st.freezeSel = next.size ? next : null;
      }
      paintDelivery();
    };
  });
  const frzGo = $('dlv-frz-go');
  if (frzGo) frzGo.onclick = doFreeze;
  pane.querySelectorAll('[data-dlv-equip]').forEach(b => {
    b.onclick = async () => {
      const a = st.arrived[Number(b.dataset.dlvEquip)];
      if (!a || typeof equipShopItem !== 'function') return;
      b.disabled = true;
      try { await equipShopItem(a.cat, a.item, false); } catch (_) {}
      if (paneOpen() && st.kind === 'delivery') paintDelivery();
    };
  });
}

// ---------- actions (the server decides each one) ----------
function confirmOr(opts, go) {
  if (typeof confirmAction === 'function') confirmAction({ ...opts, onConfirm: go });
  else go();
}
async function run(kind, fn) {
  if (st.busy) return null;
  st.busy = kind;
  if (st.pane) st.pane.classList.add('dlv-busy');
  try { return await fn(); }
  catch (err) { if (!(err && err.cancelled)) say((err && err.message) || 'That didn\'t work. Try again.', 'error'); return null; }
  finally {
    st.busy = '';
    if (st.pane) st.pane.classList.remove('dlv-busy');
    if (paneOpen() && st.kind === 'delivery') paintDelivery();
  }
}
// ' (+N tax)' when the card that paid added some
const tax = r => { const fee = num(r && r.paidWith && r.paidWith.fee); return fee > 0 ? ` (+${full(fee)} tax)` : ''; };
const taxNote = n => { const t = typeof bankTaxOn === 'function' ? bankTaxOn(n) : 0; return t > 0 ? ` Your card adds ${full(t)} Orbs of tax.` : ''; };
function doTip() {
  const o = ordersOf(pendingList()).find(x => x.key === st.tipFor), amt = Math.floor(num(st.tipAmt));
  if (!o) { say('Pick an order to tip for first.', 'error'); return; }
  if (!(amt >= 1)) { say('Type how many Orbs to tip.', 'error'); return; }
  run('tip', async () => {
    const sentAt = Date.now();
    // (any entry of the order: the server tips the whole truck)
    const r = applyAnswer(await payCall('Tip Your Driver', amt, 'tip', { id: o.id, orbs: amt }), sentAt);
    st.tipAmt = '';
    const cut = num(r && r.cut), ai = r && r.egg === 'scammed' || view().upgrades.aiDrivers;
    if (ai) say('Your AI driver took the tip. The delivery time didn\'t change.' + tax(r));
    else if (cut > 0) say(`Tip sent. The delivery is ${dur(cut)} faster now.` + tax(r));
    else say('Tip sent. This delivery was already as fast as tips can make it.' + tax(r));
  });
}
function doDonate() {
  const amt = Math.floor(num(st.donAmt));
  if (!(amt >= 1)) { say('Type how many Orbs to donate.', 'error'); return; }
  const v = view(), room = Math.max(0, FACTORY_FULL - v.donated);
  const body = room <= 0 ? 'The Factory keeps it. You already have the full 10% off, so it has no effect.'
    : amt > room ? `The Factory keeps it, and the whole Shop is permanently 10% off for you. ${full(amt - room)} of it has no effect.`
    : `The Factory keeps it, and the whole Shop is permanently ${pctText(mirrorPct(v.donated + amt))} off for you.`;
  confirmOr({ title: `Donate ${full(amt)} Orbs?`, body: body + taxNote(amt), confirmLabel: 'Donate', danger: false }, () => run('donate', async () => {
    const r = applyAnswer(await payCall('Donate to the Factory', amt, 'donate', { orbs: amt }), Date.now());
    st.donAmt = '';
    const pct = factoryPct();
    say((pct >= FACTORY_MAX - 1e-9 ? 'Donation sent. You have the full 10% off the Shop.' : `Donation sent. The whole Shop is ${pctText(pct)} off for you now.`) + tax(r));
    if (typeof refreshOpenShopPanes === 'function' && !paneOpen()) { try { refreshOpenShopPanes(); } catch (_) {} }
  }));
}
function doUpgrade(key) {
  const u = UPGRADES.find(x => x.key === key);
  if (!u || view().upgrades[key]) return;
  confirmOr({ title: `Buy ${u.name}?`, body: `Costs ${full(u.cost)} Orbs once. Permanent. ${u.desc}${taxNote(u.cost)}`, confirmLabel: 'Buy', danger: false }, () => run('upgrade', async () => {
    const r = applyAnswer(await payCall(`Buy ${u.name}`, u.cost, 'upgrade', { item: key }), Date.now());
    say(u.done + tax(r));
  }));
}
function setSkip(on) {
  run('skip', async () => {
    applyAnswer(await call('skip', { on: !!on }), Date.now());
    say(view().skip ? 'Skip delivery is on. Items you buy arrive instantly.' : 'Skip delivery is off.');
  });
}
function saveTime(ms) {
  const v = view();
  ms = Math.round(Math.min(v.maxMs, Math.max(v.minMs, num(ms))) / 1000) * 1000;
  st.timePending = ms;
  clearTimeout(st.timeTimer);
  st.timeTimer = setTimeout(async () => {
    const want = st.timePending;
    try {
      applyAnswer(await call('setTime', { ms: want }), Date.now());
      if (st.timePending === want) st.timePending = null;
      st.timeNote = `Saved. New orders take ${clock(view().chosenMs)}.`;
    } catch (err) {
      if (st.timePending === want) st.timePending = null;
      say((err && err.message) || 'Could not save that.', 'error');
    }
    if (paneOpen() && st.kind === 'delivery') paintDelivery();
    setTimeout(() => {
      if (!st.timeNote.startsWith('Saved')) return;
      st.timeNote = '';
      const n = $('dlv-time-note');
      if (n) n.textContent = '';
    }, 5000);
  }, 350);
}
function doFreeze() {
  const hits = freezeHits(ordersOf(pendingList()), outgoingList(nowS()));
  if (!hits.n) return;
  const cards = st.freezeSel ? [...st.freezeSel] : 'all';
  confirmOr({
    title: `Cancel ${plural(hits.n, 'order', 'orders')}?`,
    body: `${hits.n === 1 ? 'It won\'t arrive' : 'They won\'t arrive'}, and the Orbs go back where they came from.`,
    confirmLabel: 'Cancel Orders', danger: true,
  }, () => run('freeze', async () => {
    // answer: cancelled (entries), cancelledItems [{ cat, item, name, count }], refunded (Orbs back to you or your cards)
    const r = applyAnswer(await call('freeze', { cards }), Date.now());
    const items = Array.isArray(r && r.cancelledItems) ? r.cancelledItems.reduce((s, x) => s + (x && num(x.count) > 1 ? num(x.count) : 1), 0) : num(r && r.cancelled);
    const back = num(r && r.refunded);
    st.freezeSel = null;
    if (!items) say('Nothing was cancelled.');
    else say(`Cancelled ${plural(items, 'item', 'items')}.` + (back > 0 ? ` ${full(back)} Orbs went back where they came from.` : ''));
    if (typeof refreshOpenShopPanes === 'function' && !paneOpen()) { try { refreshOpenShopPanes(); } catch (_) {} }
  }));
}
async function load() {
  if (!uid() || st.loading) return;
  st.loading = true;
  const sentAt = Date.now();
  try { applyAnswer(await call('status'), sentAt); }
  catch (err) { st.loadErr = (err && err.message) || 'Could not check on your orders.'; st.ansAt = Date.now() - 10000; }
  finally {
    st.loading = false;
    if (paneOpen() && st.kind === 'delivery') paintDelivery();
  }
}

// ---------- the API ----------
function renderDelivery(pane) {
  syncUser();
  if (pane) { st.pane = pane; st.kind = 'delivery'; }
  if (!st.pane || st.kind !== 'delivery') return;
  if (!st.uid) { st.pane.innerHTML = '<div class="shop-empty-state"><b>Sign in first</b><span>Sign in to see your deliveries.</span></div>'; return; }
  if (!st.ans || Date.now() - st.ansAt > 20000) load();   // (a fresh answer is used as it is: fewer calls)
  paintDelivery();
}
function renderHoliday(pane) {
  if (pane) { st.pane = pane; st.kind = 'holiday'; }
  if (!st.pane || st.kind !== 'holiday') return;
  const H = window.FxHoliday;
  if (H && typeof H.render === 'function') {
    try { H.render(st.pane); }
    catch (err) {
      console.warn('Holiday tab failed:', err);
      st.pane.innerHTML = '<div class="shop-empty-state"><b>The event tab didn\'t load</b><span>Try again in a moment.</span></div>';
    }
    return;
  }
  st.pane.innerHTML = '<div class="shop-empty-state"><b>Still loading</b><span>Check back in a moment.</span></div>';
}
let refreshing = false;
function refresh() {
  badge();
  if (!paneOpen() || refreshing) return;
  refreshing = true;   // (in case the holiday tab's refresh comes back here)
  try {
    if (st.kind === 'delivery') paintDelivery();
    else if (st.kind === 'holiday') {
      const H = window.FxHoliday;
      if (H && typeof H.refresh === 'function') { try { H.refresh(); } catch (err) { console.warn('Holiday tab failed:', err); } }
      else renderHoliday();
    }
  } finally { refreshing = false; }
}
// After a Shop buy (buy, buyall, buyshop, giftshop, or a holiday deal). answer.deliveries (the server's deliveryShown):
// [{ id, order, cat, item, name, readyAt, ms, count, from }] when things come later; nothing when they're instant.
// A gift goes on the other person's list (its entries have from: you; pass answer.to = who it's for, to name them).
function afterBuy(answer) {
  pendSet = null;
  if (!answer || typeof answer !== 'object') return;
  syncUser();
  if (num(answer.now) > 0) st.offset = num(answer.now) - Date.now();
  if (Array.isArray(answer.granted) && answer.granted.length) gotItems(answer.granted);
  const now = nowS(), me = st.uid, to = typeof answer.to === 'string' && answer.to !== me ? answer.to : '';
  const all = (Array.isArray(answer.deliveries) ? answer.deliveries : []).filter(okEntry);
  const isSent = d => !!to || (!!me && d.from === me);
  const dl = all.filter(d => !isSent(d)).map(d => {
    const n = norm({ ...d, _localAt: Date.now() });
    if (!(n.at > 0)) n.at = now;
    if (!(n.ms > 0)) n.ms = Math.max(0, n.readyAt - n.at);
    return n;
  });
  const sent = all.filter(isSent).map(d => outNorm({ ...d, readyBy: d.readyAt, gift: true, to }, true));
  if (!dl.length && !sent.length) return;
  if (dl.length) {
    const base = (st.list || profileList()).filter(d => !dl.some(x => x.id === d.id));
    st.list = base.concat(dl);
    dl.forEach(d => st.gone.delete(d.id));
    const wait = clock(Math.max(...dl.map(d => d.readyAt)) - now), n = countItems(dl);
    say(n === 1 ? `${dl[0].name} is on its way. Arrives in ${wait}.` : `${full(n)} items are on their way. They arrive in ${wait}.`);
  }
  if (sent.length) {
    st.outLocal = st.outLocal.concat(sent).slice(-50);
    if (to) keepSentGifts(sentGifts().concat(sent.map(r => ({ to, at: r.readyBy }))));
    const wait = clock(Math.max(...sent.map(r => r.readyBy)) - now), n = sent.reduce((s, r) => s + (r.cat === 'bundle' ? Math.max(1, r.count) : 1), 0);
    say(n === 1 ? `${sent[0].name} is on its way to ${to || 'them'}. It gets there in ${wait}.` : `${full(n)} gifts are on their way${to ? ` to ${to}` : ''}. They get there in ${wait}.`);
  }
  st.freshAt = Date.now();
  badge();
  refresh();
}
// Everything on its way as a Set of 'cat:id' (a bundle's items too), for drawing a whole Shop grid: one redraw asks
// for every card, so it's kept for a moment (and dropped whenever the list changes here).
let pendSet = null, pendAt = 0;
function pendingKeys() {
  if (!pendSet || Date.now() - pendAt > 400) { pendSet = new Set(etaMap(pendingList()).keys()); pendAt = Date.now(); }
  return pendSet;
}
function pendingFor(cat, id) {
  cat = String(cat); id = String(id);
  const d = etaMap(pendingList()).get(`${cat}:${id}`);
  return d ? { id: d.id, cat, item: id, name: d.name, inBundle: d.cat === 'bundle', readyAt: d.readyAt, leftMs: Math.max(0, d.readyAt - nowS()) } : null;
}
// For shopItemCardHTML: the button an item on its way shows instead of its price ('' when it isn't on its way).
function cardButtonHTML(cat, id) {
  if (!pendingKeys().has(`${cat}:${id}`)) return '';   // (the usual answer, without building the list again for every card)
  const d = pendingFor(cat, id);
  if (!d) return '';
  return `<button type="button" class="sic-btn is-owned sic-on-way" disabled data-fx-eta="${e(d.cat)}:${e(d.item)}">${d.leftMs > 0 ? `On its way ${clock(d.leftMs)}` : 'Arriving...'}</button>`;
}

window.FxShopPlus = {
  renderDelivery,
  renderHoliday,
  afterBuy,
  pendingCount: () => countItems(pendingList()),
  refresh,
  pendingFor,
  pendingKeys: () => pendingKeys(),
  isPending: (cat, id) => !!pendingFor(cat, id),
  cardButtonHTML,
  factoryPct,
  applyFactory,
  // (optional: the self snapshot can call this so a change shows at once instead of on the next tick)
  profileChanged: () => { syncUser(); if (st.uid && !isOverlay()) tick(); },
  // A 'delivery' route answer another file asked for (cardsec.js's freezer, status or claim): the tab takes its list,
  // settings and arrivals at once. (Orders bought in the last 10 seconds that it doesn't have yet are kept.)
  takeAnswer: r => { if (r && typeof r === 'object') { applyAnswer(r, Date.now() - 10000); refresh(); } },
};

setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();
