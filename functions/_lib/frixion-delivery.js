// Frixion Delivery (request #128, v4.85). Shop items bought with Orbs or a card show up a few minutes later instead of
// at once (5:00 at first; upgrades make it shorter and Instant Orders makes it instant again), and the Shop's Delivery
// tab shows what's on its way. The wait is what makes the Transactions Freezer useful: while something is still on its
// way, whoever's Orbs or card paid for it can cancel it and get the money back, even when someone else used their card.
// Staff (Admin and up, not in /sfmode) can switch deliveries off for themselves (Skip delivery).
//
// Everything is decided here. Data (only the server writes it; SQL keeps the page out):
//   users/{name}.delivery   = { chosenMs, upgrades: { trucks, payRaise, aiDrivers, instant }, donated, skip, freezerAt }
//   users/{name}.deliveries = [entry], what's on its way to them (at most 100):
//     { id, order, cat, item, name, price, paid: [portion], at, readyAt, ms, tipped,
//       from?, base?     (a wish list gift: who bought it and its full price, for both people's totals when it arrives)
//       grant?, count?   (a bundle, like Buy Entire Shop: { cat: [ids] } and how many) }
//     portion = { src: 'orbs' (the list owner's own Orbs) | 'card', amount, owner?, main?, ct?, last4? }
//     A card's number never goes on a profile (anyone can read those): a portion only says whose card it was and its
//     last 4 digits. The number itself is kept server-only (pay, below), for a refund.
//     Entries bought together share `order`: they ride in one truck, so a tip, a cancel and the arrival are for all of them.
//   referralCodes/delivery_tx_{owner} (server-only) = {
//     tx: { '<list owner>~<entry id>~<n>': record }: purchases on someone else's list paid with this owner's Orbs or
//       cards (a gift they sent, or someone using their card), so their freezer can find them and the Delivery tab can
//       show them;
//     pay: { '<entry id>~<n>': card number }: for the card portions (not Main cards: those are Orbs) on this owner's
//       own list, where a refund goes.
//     Both are written next to the purchase (deliveryIndexWrites) and removed when it arrives or is cancelled. }
// Route: POST /api/admin/delivery { token, action, ... } (deliveryRoute). Shop buy paths use the helpers (see the
// integration notes in the #128 report): makeDeliveryEntries + deliveryAppendWrite + deliveryIndexWrites (always both:
// the index writes keep the card numbers).
// Don't import frixion-hack.js here (it may import this file); its helpers come in through deps.

export const DELIVERY_MAX_MS = 300000;   // 5:00, the longest (and, with no upgrades, the only) delivery time
export const DELIVERY_UPGRADES = {
  trucks: { name: 'Donate Newer Trucks', cost: 100000 },   // -15%
  payRaise: { name: 'Pay Raise!', cost: 500000 },          // -25% (both: -40%, 3:00)
  aiDrivers: { name: 'AI Drivers', cost: 1000000 },        // 1:00 flat; tips do nothing
  instant: { name: 'Instant Orders', cost: 15000000 },     // no delivery at all
};
export const DELIVERY_CUT_PCT = { trucks: 15, payRaise: 25 };
export const DELIVERY_AI_MS = 60000;
export const DELIVERY_MAX_PENDING = 100;
export const DELIVERY_FREEZER_MS = 30000;   // the Basic Transactions Freezer's cooldown (Absolute Zero has none)
export const TIP_FULL_AT = 1000;            // Orbs of tips on one delivery for the full cut...
export const TIP_MAX_CUT = 0.10;            // ...10% of its time
export const FACTORY_FULL_AT = 100000;      // Orbs donated (lifetime) for the full Shop discount...
export const FACTORY_MAX = 0.10;            // ...10%
export const DELIVERY_BUNDLE_AT = 25;       // an order of more items than this rides as one bundle entry
const GRACE_MS = 1000;                      // (a delivery counts as here this close to its time, for the page's timers)
const TX_STALE_MS = DELIVERY_MAX_MS + 600000;   // an index record this old can't be cancelled any more
const TIP_MAX = 1e15, DONATE_MAX = 1e15;
const UPGRADE_IDS = Object.keys(DELIVERY_UPGRADES);
const ACTIONS = new Set(['status', 'claim', 'setTime', 'tip', 'donate', 'upgrade', 'skip', 'freeze']);
const PAID_ACTIONS = new Set(['tip', 'donate', 'upgrade']);

export const deliveryIndexPath = name => `referralCodes/delivery_tx_${name}`;

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const whole = v => Math.max(0, Math.floor(num(v)));
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const CARD_ID = /^\d{16}$/;
const NAME_RE = /^[A-Za-z0-9_]{1,40}$/;
const ITEM_ID = /^(?!__)[A-Za-z0-9_-]{1,100}$/;   // (the router's Shop item ids)
const randHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const newId = (prefix, now) => prefix + Math.floor(now).toString(36) + randHex(5);
const orderOf = e => e.order || e.id;
const txKey = (doc, id, n) => `${doc}~${id}~${n}`;
const txField = key => 'tx.`' + key + '`';
const payKey = (id, n) => `${id}~${n}`;
const payField = key => 'pay.`' + key + '`';
const isDue = (e, now) => e.readyAt <= now + GRACE_MS;
const fmt = n => Math.floor(Number(n) || 0).toLocaleString('en-US');

// ---------- settings, times and prices (pure) ----------
export function normDelivery(u) {
  const d = isObj(u && u.delivery) ? u.delivery : {};
  const up = isObj(d.upgrades) ? d.upgrades : {};
  return {
    chosenMs: Math.min(DELIVERY_MAX_MS, whole(d.chosenMs)),   // 0: the shortest they can get
    upgrades: { trucks: up.trucks === true, payRaise: up.payRaise === true, aiDrivers: up.aiDrivers === true, instant: up.instant === true },
    donated: whole(d.donated),
    skip: d.skip === true,
    freezerAt: whole(d.freezerAt),
  };
}
// The shortest delivery they can get: 5:00, -15% with newer trucks, -25% with the pay raise (both: 3:00), 1:00 with AI
// Drivers (the other two don't matter then), 0 with Instant Orders.
export function deliveryMinMs(u) {
  const up = normDelivery(u).upgrades;
  if (up.instant) return 0;
  if (up.aiDrivers) return DELIVERY_AI_MS;
  const off = (up.trucks ? DELIVERY_CUT_PCT.trucks : 0) + (up.payRaise ? DELIVERY_CUT_PCT.payRaise : 0);
  return Math.round(DELIVERY_MAX_MS * (100 - off) / 100);
}
// How long their next order takes: the time they picked on the slider, kept between their shortest and 5:00.
export function deliveryMsFor(u) {
  const d = normDelivery(u);
  if (d.upgrades.instant) return 0;
  const min = deliveryMinMs(u);
  return d.chosenMs > 0 ? Math.min(DELIVERY_MAX_MS, Math.max(min, d.chosenMs)) : min;
}
// Staff (rank 1+, the router's rankOf) may skip deliveries, but not in /sfmode, where they shop like everyone else.
export const canSkipDelivery = (u, rank) => Number(rank) >= 1 && !(u && u.sfMode === true);
// Whether a Shop purchase lands right away: Instant Orders, or staff with Skip delivery on.
export function isInstant(u, rank) {
  const d = normDelivery(u);
  return d.upgrades.instant || (d.skip && canSkipDelivery(u, rank));
}
// The factory's Shop discount from donations, a fraction: 1% per 10,000 Orbs donated, up to 10% at 100,000.
export function factoryPct(u) {
  const f = normDelivery(u).donated / FACTORY_FULL_AT * FACTORY_MAX;
  return f > 0 ? Math.min(FACTORY_MAX, f) : 0;
}
// A Shop price after the factory discount, in whole Orbs (rounded in the Shop's favor, like discounted() in
// frixion-buffs.js). With the Blessing of Giving: applyFactory(discounted(price, shopDiscountPct(u)), u).
export function applyFactory(price, u) {
  const p = Number(price);
  if (!Number.isFinite(p)) return p;
  const w = Math.max(0, Math.floor(p)), f = factoryPct(u);
  return f > 0 && w > 0 ? w - Math.floor(w * f + 1e-9) : w;
}
// How much a delivery's tips take off its time: 1% of its full time per 100 Orbs, up to 10% at 1,000.
export function tipCutMs(ms, tipped) {
  const t = whole(tipped), m = whole(ms);
  if (!(t > 0) || !(m > 0)) return 0;
  return Math.floor(m * Math.min(TIP_MAX_CUT, t / TIP_FULL_AT * TIP_MAX_CUT));
}
// `amount` split into whole Orbs in proportion to `weights` (equal shares when they're all 0). The shares always add up
// to `amount` exactly: what's left after rounding down goes one Orb at a time to the biggest remainders.
export function splitAmount(amount, weights) {
  const n = Array.isArray(weights) ? weights.length : 0;
  if (!n) return [];
  const A = BigInt(whole(amount));
  let w = weights.map(x => BigInt(whole(x))), W = w.reduce((a, b) => a + b, 0n);
  if (W === 0n) { w = w.map(() => 1n); W = BigInt(n); }
  const out = w.map(x => (A * x) / W), rem = w.map(x => (A * x) % W);
  let left = A - out.reduce((a, b) => a + b, 0n);
  const order = rem.map((_, i) => i).sort((i, j) => (rem[j] > rem[i] ? 1 : rem[j] < rem[i] ? -1 : i - j));
  for (let k = 0; left > 0n; k = (k + 1) % n, left -= 1n) out[order[k]] += 1n;
  return out.map(Number);
}

// ---------- purchases (what the Shop buy paths call) ----------
// What a prepareCardCharge() charge actually took, as portions for makeDeliveryEntries(). `docOwner` is whose list the
// delivery goes on (the buyer, or the person a gift is for): their own Orbs are 'orbs', anything else is the card's id
// with its owner. opts.less: Orbs given back right away (a cashback deal), so a cancel refunds only what's still paid.
export function deliveryPaidFrom(chg, docOwner, opts = {}) {
  if (!chg) return [];
  const pw = chg.paidWith || null;
  let amount = chg.isSelfMain ? Math.max(0, -num(chg.selfMainDelta)) : whole(chg.totalCharged);
  amount = Math.max(0, amount - whole(opts.less));
  if (!pw || !(amount > 0)) return [];
  const id = String(pw.id || ''), owner = String(pw.owner || '');
  if (pw.isMain && owner === docOwner) return [{ src: 'orbs', amount }];
  if (!CARD_ID.test(id) || !NAME_RE.test(owner)) return [];
  return [{ src: id, amount, owner, ...(pw.isMain ? { main: true } : {}), ...(pw.type ? { ct: String(pw.type) } : {}), last4: id.slice(-4) }];
}
const cleanPortion = p => {
  if (!isObj(p) || !(whole(p.amount) > 0)) return null;
  if (p.src === 'orbs') return { src: 'orbs', amount: whole(p.amount) };
  const src = String(p.src || '');
  if (!CARD_ID.test(src) || !NAME_RE.test(String(p.owner || ''))) return null;
  return { src, amount: whole(p.amount), owner: String(p.owner), ...(p.main ? { main: true } : {}), ...(p.ct ? { ct: str(p.ct, 12) } : {}), last4: src.slice(-4) };
};
// The deliveries for one purchase: items [{ cat, item, name, price, base?, extra? }] (price: what the item cost after
// discounts; it decides how the payment is split between them), paid (deliveryPaidFrom), now, ms (deliveryMsFor of
// the buyer). from: the buyer, when it's a gift for someone else. bundleName: the name to show when the order is big
// enough to ride as one bundle (more than DELIVERY_BUNDLE_AT items). Returns the entries, all with the same `order`.
export function makeDeliveryEntries({ items, paid = [], now = Date.now(), ms = DELIVERY_MAX_MS, from = '', bundleName = '' } = {}) {
  const list = (Array.isArray(items) ? items : []).filter(it => isObj(it) && typeof it.cat === 'string' && it.cat && typeof it.item === 'string' && it.item);
  if (!list.length) return [];
  const t = Math.floor(num(now)) || Date.now(), dur = Math.max(0, Math.round(num(ms)));
  const pays = (Array.isArray(paid) ? paid : []).map(cleanPortion).filter(Boolean);
  const gifter = NAME_RE.test(String(from || '')) ? String(from) : '';
  const common = { order: newId('o', t), at: t, readyAt: t + dur, ms: dur, tipped: 0, ...(gifter ? { from: gifter } : {}) };
  const baseOf = it => whole(it.base != null ? it.base : it.price);
  if (list.length > DELIVERY_BUNDLE_AT) {
    const grant = {};
    for (const it of list) (grant[it.cat] = grant[it.cat] || []).push(it.item);
    return [{
      id: newId('d', t), cat: 'bundle', item: '', name: str(bundleName, 80) || `${fmt(list.length)} Shop items`,
      price: list.reduce((a, it) => a + whole(it.price), 0), paid: pays, ...common, grant, count: list.length,
      ...(gifter ? { base: list.reduce((a, it) => a + baseOf(it), 0) } : {}),
    }];
  }
  const shares = pays.map(p => splitAmount(p.amount, list.map(it => whole(it.price))));
  return list.map((it, i) => {
    const extra = isObj(it.extra) ? Object.fromEntries(Object.entries(it.extra).filter(([k, v]) => !RESERVED.has(k) && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'))) : {};
    return {
      ...extra,
      id: newId('d', t), cat: it.cat, item: it.item, name: str(it.name, 80), price: whole(it.price),
      paid: pays.map((p, k) => ({ ...p, amount: shares[k][i] })).filter(p => p.amount > 0),
      ...common,
      ...(gifter ? { base: baseOf(it) } : {}),
    };
  });
}
const RESERVED = new Set(['id', 'order', 'cat', 'item', 'name', 'price', 'paid', 'at', 'readyAt', 'ms', 'tipped', 'from', 'base', 'grant', 'count']);

// The entries already on someone's list (users/{name}.deliveries), each made whole.
function normEntry(e) {
  if (!isObj(e) || typeof e.id !== 'string' || !e.id) return null;
  const at = whole(e.at), ms = whole(e.ms);
  return {
    ...e, order: typeof e.order === 'string' && e.order ? e.order : e.id, cat: str(e.cat, 40), item: str(e.item, 100), name: str(e.name, 80),
    price: whole(e.price), paid: Array.isArray(e.paid) ? e.paid.filter(isObj) : [], at, readyAt: e.readyAt != null ? whole(e.readyAt) : at + ms, ms, tipped: whole(e.tipped),
  };
}
export function deliveriesOf(u) {
  const raw = u && Array.isArray(u.deliveries) ? u.deliveries : [];
  return raw.map(normEntry).filter(Boolean);
}
export const hasDueDeliveries = (u, now = Date.now()) => deliveriesOf(u).some(e => isDue(e, now));

// Which Shop items are on their way to them: Map(owned field -> Set(ids)), with SHOP the router's table
// ({ cat: [owned field, equipped field, collection] }). Buy paths skip these like owned ones.
const fieldOf = (SHOP, cat) => (SHOP && has(SHOP, cat) && Array.isArray(SHOP[cat]) ? SHOP[cat][0] : null);
const grantPairs = e => (isObj(e.grant)
  ? Object.entries(e.grant).filter(([, ids]) => Array.isArray(ids)).map(([c, ids]) => [c, ids.filter(x => typeof x === 'string')])
  : (e.cat && e.item ? [[e.cat, [e.item]]] : []));
export function pendingIdsByField(u, SHOP) {
  const out = new Map();
  for (const e of deliveriesOf(u)) for (const [cat, ids] of grantPairs(e)) {
    const f = fieldOf(SHOP, cat);
    if (!f) continue;
    if (!out.has(f)) out.set(f, new Set());
    ids.forEach(id => out.get(f).add(id));
  }
  return out;
}
export function deliveryPending(u, cat, id, SHOP) {
  const f = fieldOf(SHOP, cat), s = f ? pendingIdsByField(u, SHOP).get(f) : null;
  return !!(s && s.has(id));
}

// ONE write that adds `entries` to users/{name}.deliveries, only if the profile is still what `prof` read. Since a
// commit can't have a second write to that profile with the same check, the rest of the purchase's changes to it ride
// along: transforms (the charge: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }]) and fields (other
// top-level fields to set, as plain values: { holiday: {...} }). Nothing already on the list is dropped.
// Card numbers don't go on the profile: pass the same entries to deliveryIndexWrites, which keeps them server-only.
export function deliveryAppendWrite(env, deps, name, prof, entries, transforms = [], fields = {}) {
  const cur = deliveriesOf(prof && prof.data), add = (Array.isArray(entries) ? entries : []).filter(isObj).map(stripEntry);
  if (cur.length + add.length > DELIVERY_MAX_PENDING) {
    deps.fail(409, 'There are too many deliveries on the way right now. Try again once a few arrive.');
  }
  const tf = (Array.isArray(transforms) ? transforms : []).filter(Boolean);
  const more = Object.entries(isObj(fields) ? fields : {}).filter(([k, v]) => /^[A-Za-z0-9_]{1,60}$/.test(k) && k !== 'deliveries' && v !== undefined);   // (top-level names only)
  return {
    update: { name: deps.docName(env, `users/${name}`), fields: { deliveries: deps.encAny([...cur, ...add]), ...Object.fromEntries(more.map(([k, v]) => [k, deps.encAny(v)])) } },
    updateMask: { fieldPaths: ['deliveries', ...more.map(([k]) => k)] },
    ...(tf.length ? { updateTransforms: tf } : {}),
    currentDocument: prof && prof.updateTime ? { updateTime: prof.updateTime } : { exists: true },
  };
}
// The server-only writes for `entries` (as makeDeliveryEntries made them, card numbers and all) going on `docOwner`'s
// list: an index record for each other person whose Orbs or card paid (none when they paid for themselves), and the
// number of each card (not Main) that paid, kept with docOwner's own list. One write per index doc. No reads and no
// checks needed: each record has its own key.
export function deliveryIndexWrites(env, deps, docOwner, entries) {
  const byOwner = new Map(), slot = o => { let s = byOwner.get(o); if (!s) byOwner.set(o, s = { tx: {}, pay: {} }); return s; };
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!isObj(e)) continue;
    (Array.isArray(e.paid) ? e.paid : []).forEach((p, n) => {
      if (!fullCardPortion(p)) return;
      if (!p.main) slot(docOwner).pay[payKey(e.id, n)] = String(p.src);
      if (p.owner === docOwner) return;
      slot(p.owner).tx[txKey(docOwner, e.id, n)] = {
        by: docOwner, id: e.id, order: orderOf(e), src: p.src, main: !!p.main, amount: whole(p.amount), at: whole(e.at), ms: whole(e.ms),
        cat: str(e.cat, 40), item: str(e.item, 100), name: str(e.name, 80), ...(e.count ? { count: whole(e.count) } : {}),
        ...(e.from && e.from === p.owner ? { gift: true } : {}),
      };
    });
  }
  return [...byOwner].map(([owner, { tx, pay }]) => {
    const fields = {}, fieldPaths = [...Object.keys(tx).map(txField), ...Object.keys(pay).map(payField)];
    if (Object.keys(tx).length) fields.tx = deps.encAny(tx);
    if (Object.keys(pay).length) fields.pay = deps.encAny(pay);
    return fieldPaths.length ? { update: { name: deps.docName(env, deliveryIndexPath(owner)), fields }, updateMask: { fieldPaths } } : null;
  }).filter(Boolean);
}
// A card portion as a purchase makes it (with the card's number), and as a profile keeps it ('card': the number is in
// the list owner's pay map, or nowhere for a Main card).
const fullCardPortion = p => isObj(p) && CARD_ID.test(String(p.src || '')) && NAME_RE.test(String(p.owner || '')) && whole(p.amount) > 0;
const cardPortion = p => isObj(p) && (p.src === 'card' || CARD_ID.test(String(p.src || ''))) && NAME_RE.test(String(p.owner || '')) && whole(p.amount) > 0;
const lastFourOf = p => (/^\d{4}$/.test(String(p.last4 || '')) ? String(p.last4) : CARD_ID.test(String(p.src || '')) ? String(p.src).slice(-4) : '');
const stripPortion = p => (isObj(p) && CARD_ID.test(String(p.src || ''))
  ? { src: 'card', amount: whole(p.amount), ...(p.owner ? { owner: String(p.owner) } : {}), ...(p.main ? { main: true } : {}), ...(p.ct ? { ct: str(p.ct, 12) } : {}), last4: String(p.src).slice(-4) }
  : p);
const stripEntry = e => (Array.isArray(e.paid) ? { ...e, paid: e.paid.map(stripPortion) } : e);
const payOf = doc => (doc && doc.data && isObj(doc.data.pay) ? doc.data.pay : {});

// What the page gets for a purchase that's on its way (the Shop buy answers' deliveries).
export const deliveryShown = entries => (Array.isArray(entries) ? entries : []).filter(isObj).map(e => ({
  id: e.id, order: orderOf(e), cat: e.cat, item: e.item, name: e.name || '', readyAt: e.readyAt, ms: e.ms, ...(e.count ? { count: e.count } : {}), ...(e.from ? { from: e.from } : {}),
}));

// ---------- writes ----------
// Collects the writes of one commit, one per document: profiles (fields set with the read's updateTime check, plus
// increments), bank cards and index docs. Profiles with a check come first.
class WriteSet {
  constructor(env, deps) { this.env = env; this.deps = deps; this.users = new Map(); this.cards = new Map(); this.tx = new Map(); }
  slot(name) { let s = this.users.get(name); if (!s) this.users.set(name, s = { fields: {}, inc: new Map(), ut: null }); return s; }
  pin(name, prof) { const s = this.slot(name); if (prof && prof.updateTime) s.ut = prof.updateTime; return s; }
  set(name, prof, field, value) {
    if (!prof || !prof.updateTime) throw new Error('delivery: setting a field needs the read it came from');
    this.pin(name, prof).fields[field] = value;
  }
  inc(name, field, n) { if (!n) return; const s = this.slot(name); s.inc.set(field, (s.inc.get(field) || 0) + n); }
  card(id, cardObj, updateTime) { this.cards.set(id, { card: cardObj, ut: updateTime }); }
  // (index docs only ever lose records here: each is a set of field paths to delete)
  txSlot(owner) { let t = this.tx.get(owner); if (!t) this.tx.set(owner, t = new Set()); return t; }
  txDel(owner, key) { this.txSlot(owner).add(txField(key)); }
  payDel(owner, key) { this.txSlot(owner).add(payField(key)); }
  // An entry leaves docOwner's list (it arrived or was cancelled): its index records and kept card numbers go too.
  txDropEntry(docOwner, e) {
    (Array.isArray(e.paid) ? e.paid : []).forEach((p, n) => {
      if (!cardPortion(p)) return;
      if (p.owner !== docOwner) this.txDel(p.owner, txKey(docOwner, e.id, n));
      if (!p.main) this.payDel(docOwner, payKey(e.id, n));
    });
  }
  // middle: other writes of the same commit (a charge's), placed before the unchecked profile increments, since a
  // charge's own write to someone's profile carries an updateTime check
  build(middle = []) {
    const { env, deps } = this, checked = [], loose = [], rest = [];
    for (const [name, s] of this.users) {
      const fieldPaths = Object.keys(s.fields);
      const tf = [...s.inc].filter(([, n]) => n).map(([fieldPath, n]) => ({ fieldPath, increment: deps.enc(n) }));
      if (!fieldPaths.length && !tf.length) continue;
      const doc = deps.docName(env, `users/${name}`), pre = s.ut ? { updateTime: s.ut } : { exists: true };
      const w = fieldPaths.length
        ? { update: { name: doc, fields: Object.fromEntries(fieldPaths.map(f => [f, deps.encAny(s.fields[f])])) }, updateMask: { fieldPaths }, ...(tf.length ? { updateTransforms: tf } : {}), currentDocument: pre }
        : { transform: { document: doc, fieldTransforms: tf }, currentDocument: pre };
      (s.ut ? checked : loose).push(w);
    }
    for (const [id, { card, ut }] of this.cards) {
      rest.push(deps.setDocWrite
        ? deps.setDocWrite(env, deps.cardPath(id), card, { updateTime: ut })
        : { update: { name: deps.docName(env, deps.cardPath(id)), fields: deps.encAny(card).mapValue.fields }, currentDocument: { updateTime: ut } });
    }
    for (const [owner, paths] of this.tx) {
      if (paths.size) rest.push({ update: { name: deps.docName(env, deliveryIndexPath(owner)), fields: {} }, updateMask: { fieldPaths: [...paths] } });
    }
    return [...checked, ...(Array.isArray(middle) ? middle : []), ...loose, ...rest];
  }
}

// The "who got you what" notice (users/{name}.shopGiftIn = { at, from, cat, id, more? }) with these gifts added: the
// newest one, and in `more` the ones before it from the last 3 days, so someone who was away hears about all of them.
const NOTICE_MS = 3 * 86400000, NOTICE_MAX = 10;
export function giftNotice(prev, gifts, now = Date.now()) {
  const old = isObj(prev) ? [prev, ...(Array.isArray(prev.more) ? prev.more : [])] : [];
  const all = [...[...gifts].reverse().map(g => ({ ...g, at: now })), ...old.filter(g => isObj(g) && NAME_RE.test(String(g.from || '')) && whole(g.at) + NOTICE_MS > now)]
    .slice(0, NOTICE_MAX).map(g => ({ at: whole(g.at), from: String(g.from), cat: str(g.cat, 40), id: str(g.id, 100) }));
  return { ...all[0], ...(all.length > 1 ? { more: all.slice(1) } : {}) };
}

// Grants what's due on `name`'s list, given the list as it is now (`list`, maybe changed by the caller): the items go
// into the owned lists exactly like the Shop's buy does it (badges also start equippedBadges the first time), gifts add
// to both people's totals (users.buffs: given and got, for the titles) and leave the shopGiftIn notice, and the
// index records go. Sets deliveries when anything changed (or `changed`). Returns { pending, granted }.
async function settleList(env, deps, ws, name, prof, list, now, changed = false) {
  // (a kind this server doesn't know, from a site that has a newer version, stays on the list until it does)
  const ready = e => isDue(e, now) && grantPairs(e).every(([cat]) => fieldOf(deps.SHOP, cat));
  const due = list.filter(ready), pending = list.filter(e => !ready(e));
  const granted = [];
  if (due.length) {
    const data = (prof && prof.data) || {}, add = new Map();
    for (const e of due) for (const [cat, ids] of grantPairs(e)) {
      const f = fieldOf(deps.SHOP, cat);
      if (!f) continue;
      if (!add.has(f)) add.set(f, []);
      add.get(f).push(...ids.filter(id => ITEM_ID.test(id)));
    }
    for (const [f, ids] of add) {
      const cur = Array.isArray(data[f]) ? data[f] : [], seen = new Set(cur), next = [...cur];
      for (const id of ids) if (!seen.has(id)) { seen.add(id); next.push(id); }
      if (next.length !== cur.length) ws.set(name, prof, f, next);
    }
    if (add.has('ownedBadges') && !Array.isArray(data.equippedBadges)) ws.set(name, prof, 'equippedBadges', Array.isArray(data.ownedBadges) ? data.ownedBadges : []);
    const gifts = due.filter(e => typeof e.from === 'string' && NAME_RE.test(e.from) && e.from !== name);
    if (gifts.length) {
      const givers = [...new Set(gifts.map(e => e.from))];
      const docs = await deps.fsGetMany(env, givers.map(g => `users/${g}`));
      const alive = new Set(givers.filter((g, i) => docs[i] && docs[i].data && docs[i].data.terminated !== true));
      for (const e of gifts) {
        const base = whole(e.base != null ? e.base : e.price);
        ws.inc(name, 'buffs.got', base); ws.inc(name, 'buffs.gotGifts', 1);
        if (alive.has(e.from)) { ws.inc(e.from, 'buffs.given', base); ws.inc(e.from, 'buffs.gifts', 1); }
      }
      ws.set(name, prof, 'shopGiftIn', giftNotice(data.shopGiftIn, gifts.map(e => ({ from: e.from, cat: e.cat === 'bundle' ? '' : e.cat, id: e.item })), now));
    }
    for (const e of due) {
      ws.txDropEntry(name, e);
      granted.push({ cat: e.cat, item: e.item, name: e.name || '', ...(e.count ? { count: e.count } : {}), ...(e.from ? { from: e.from } : {}) });
    }
  }
  if (due.length || changed) ws.set(name, prof, 'deliveries', pending);
  return { pending, granted };
}
// Gifts `me` sent that are due but still on the other person's list, since they haven't opened Frixion: hands those over
// now, so what the sender gave counts without waiting for them to come back. Whose lists to look at comes from the
// index, plus `asked` (the names the sender's page kept: a gift that cost them nothing has no index record). Only what
// `me` sent and is due moves; everything else on those lists stays as it is.
const SENT_MAX = 10;
async function settleSentGifts(env, deps, ws, me, idxDoc, asked, now) {
  const names = new Set((Array.isArray(asked) ? asked.slice(0, SENT_MAX) : []).filter(n => typeof n === 'string' && NAME_RE.test(n)));
  for (const r of Object.values(txOf(idxDoc))) {
    if (isObj(r) && r.gift === true && NAME_RE.test(String(r.by || '')) && whole(r.at) + (whole(r.ms) || DELIVERY_MAX_MS) <= now + GRACE_MS) names.add(r.by);
  }
  names.delete(me);
  const who = [...names].slice(0, SENT_MAX);
  if (!who.length) return;
  const docs = await deps.fsGetMany(env, who.map(n => `users/${n}`));
  for (let i = 0; i < who.length; i++) {
    const doc = docs[i];
    if (!doc || !doc.data || doc.data.terminated === true) continue;
    const list = deliveriesOf(doc.data), due = list.filter(e => e.from === me && isDue(e, now));
    if (!due.length) continue;
    await settleList(env, deps, ws, who[i], doc, due, now);
    ws.set(who[i], doc, 'deliveries', list.filter(e => !due.includes(e)));
  }
}
// The writes that grant what's due on users/{name}'s list (status/claim do this on their own). The first write is the
// profile with prof's updateTime check, so don't put another checked write of that profile in the same commit.
// Returns { writes, granted, pending }; writes is empty when nothing is due.
export async function grantDueWrites(env, deps, name, prof, now = Date.now()) {
  const ws = new WriteSet(env, deps);
  const r = await settleList(env, deps, ws, name, prof, deliveriesOf(prof && prof.data), now);
  return { writes: r.granted.length ? ws.build() : [], granted: r.granted, pending: r.pending };
}

// ---------- refunds ----------
function creditCard(c, amt, now, deps) {
  if (typeof deps.applyCardCredit === 'function') return deps.applyCardCredit(c, amt, now);   // (the router's, when given)
  if (c.type === 'credit') {   // (credit only buys things: a refund pays its debt down first, never into Main)
    if (typeof deps.accrueCardInterest === 'function') deps.accrueCardInterest(c, now);
    const owed0 = Math.max(0, Number(c.owed) || 0), payOff = Math.min(owed0, amt);
    c.owed = owed0 - payOff;
    if (c.owed <= 0) { c.owed = 0; c.lastInterestAt = null; }
    c.balance = Math.max(0, Number(c.balance) || 0) + (amt - payOff);
  } else {
    c.balance = Math.max(0, Number(c.balance) || 0) + amt;
  }
}
const infiniteOf = (deps, data) => (typeof deps.infinite === 'function' ? deps.infinite(data) : !!data && (data.infOrbs === true || Number(data.orbs) === Infinity));
// Their Orbs after a commit that checked this read of their profile (so the read plus the change is exact); null with
// infinite Orbs (the page shows those its own way).
const orbsNow = (deps, prof, delta) => {
  const data = prof && prof.data, ob = Number(data && data.orbs);
  return data && Number.isFinite(ob) && !infiniteOf(deps, data) ? ob + delta : null;
};
// Puts back everything paid for `cancels` ([{ doc, e }]) where it came from: the list owner's own Orbs, a Main card's
// owner's Orbs, or the card itself. `known`: Map(name -> profile data) of profiles already read for this commit.
// panOf(doc, e, n, p): the number of the card that paid portion n of e ('' when it isn't known; then the owner's card
// ending in those 4 digits, if there's just one). A card that's gone sends a debit or gift card's money to its owner's
// Orbs; a credit card's is dropped (it was debt).
async function planRefunds(env, deps, ws, cancels, known, now, panOf = () => '') {
  const toUser = new Map(), toCard = new Map(), log = [], userLog = [], unknown = [];
  const addUser = (n, amt, info) => { toUser.set(n, (toUser.get(n) || 0) + amt); userLog.push({ to: 'orbs', owner: n, amount: amt, ...info }); };
  const addCard = (id, amt, p) => { const c = toCard.get(id) || { amt: 0, owner: p.owner, ct: p.ct || '' }; c.amt += amt; toCard.set(id, c); };
  for (const { doc, e } of cancels) (e.paid || []).forEach((p, n) => {
    const amt = whole(p.amount);
    if (!(amt > 0)) return;
    if (p.src === 'orbs') { addUser(doc, amt, {}); return; }
    if (!cardPortion(p)) return;
    const last4 = lastFourOf(p);
    if (p.main) { addUser(p.owner, amt, last4 ? { last4 } : {}); return; }
    const id = CARD_ID.test(String(p.src)) ? String(p.src) : String(panOf(doc, e, n, p) || '');
    if (CARD_ID.test(id)) addCard(id, amt, p);
    else unknown.push({ p, amt, last4 });
  });
  if (unknown.length && typeof deps.walletPath === 'function') {   // (a number that wasn't kept: find the card by its last 4)
    const who = [...new Set(unknown.map(x => x.p.owner))];
    const wallets = await deps.fsGetMany(env, who.map(n => deps.walletPath(n)));
    for (const x of unknown) {
      const w = wallets[who.indexOf(x.p.owner)], ids = w && w.data && Array.isArray(w.data.cardIds) ? w.data.cardIds.map(String) : [];
      const hits = x.last4 ? ids.filter(id => CARD_ID.test(id) && id.endsWith(x.last4)) : [];
      if (hits.length === 1) addCard(hits[0], x.amt, x.p);
      else if (x.p.ct !== 'credit') addUser(x.p.owner, x.amt, { ...(x.last4 ? { last4: x.last4 } : {}), gone: true });
    }
  }
  const cardIds = [...toCard.keys()];
  const owners = [...new Set([...toUser.keys(), ...[...toCard.values()].map(c => c.owner)])].filter(n => !known.has(n));
  const got = cardIds.length || owners.length ? await deps.fsGetMany(env, [...cardIds.map(id => deps.cardPath(id)), ...owners.map(n => `users/${n}`)]) : [];
  owners.forEach((n, i) => { const d = got[cardIds.length + i]; known.set(n, d && d.data && d.data.terminated !== true ? d.data : null); });
  cardIds.forEach((id, i) => {
    const doc = got[i], need = toCard.get(id);
    if (doc && doc.data && doc.data.owner === need.owner && !doc.data.isMain) {
      const c = { ...doc.data };
      creditCard(c, need.amt, now, deps);
      ws.card(id, c, doc.updateTime);
      log.push({ to: 'card', owner: need.owner, amount: need.amt, last4: id.slice(-4) });
    } else if (doc && doc.data && doc.data.owner === need.owner && doc.data.isMain) {
      addUser(need.owner, need.amt, { last4: id.slice(-4) });
    } else if (need.ct !== 'credit') {
      addUser(need.owner, need.amt, { last4: id.slice(-4), gone: true });
    }
  });
  for (const [n, amt] of toUser) {
    const data = known.get(n);
    if (data && !infiniteOf(deps, data)) ws.inc(n, 'orbs', amt);   // (infinite Orbs: nothing to add; an account that's gone: lost)
  }
  log.push(...userLog.filter(x => known.get(x.owner) && !infiniteOf(deps, known.get(x.owner))));   // (only what was really given back)
  return { total: log.reduce((a, x) => a + x.amount, 0), log };
}

// ---------- what the page sees ----------
// A portion as the list's owner (`viewer`) may see it: their own Orbs, their own card's id (pan: from their pay map,
// so the freezer can pick that card), or just the last 4 digits of someone else's card.
function shownPortion(p, docOwner, viewer, pan = '') {
  if (p.src === 'orbs') return { src: 'orbs', amount: whole(p.amount), mine: docOwner === viewer };
  const last4 = lastFourOf(p), id = CARD_ID.test(String(p.src || '')) ? String(p.src) : CARD_ID.test(String(pan || '')) ? String(pan) : '';
  if (p.owner === viewer) return p.main ? { src: 'orbs', last4, amount: whole(p.amount), mine: true } : { src: id || 'card', last4, amount: whole(p.amount), mine: true };
  return { src: 'card', last4, amount: whole(p.amount), mine: false };
}
const shownEntry = (e, viewer, pay = {}) => ({
  id: e.id, order: orderOf(e), cat: e.cat, item: e.item, name: e.name || '', price: e.price, at: e.at, readyAt: e.readyAt, ms: e.ms, tipped: e.tipped,
  tipCut: tipCutMs(e.ms, e.tipped), ...(e.from ? { from: e.from } : {}), ...(e.count ? { count: e.count } : {}),
  paid: (e.paid || []).map((p, n) => shownPortion(p, viewer, viewer, p && p.owner === viewer ? pay[payKey(e.id, n)] : '')),
});
const txOf = doc => (doc && doc.data && isObj(doc.data.tx) ? doc.data.tx : {});
// Things on their way to someone else, paid with this person's Orbs or cards (gifts they sent, or someone using a card
// of theirs). Who has them isn't shown, except for their own gifts.
function onYourCards(idxDoc, viewer, now) {
  const out = [];
  for (const r of Object.values(txOf(idxDoc))) {
    if (!isObj(r) || !NAME_RE.test(String(r.by || '')) || r.by === viewer) continue;
    const by = whole(r.at) + (whole(r.ms) || DELIVERY_MAX_MS);
    if (by + GRACE_MS <= now) continue;
    out.push({ cat: str(r.cat, 40), item: str(r.item, 100), name: str(r.name, 80), amount: whole(r.amount), last4: String(r.src || '').slice(-4),
      src: r.main ? 'orbs' : String(r.src || ''), readyBy: by, ...(r.count ? { count: whole(r.count) } : {}), ...(r.gift ? { gift: true, to: r.by } : {}) });
  }
  return out.sort((a, b) => a.readyBy - b.readyBy);
}
const hasAbsoluteZero = hkDoc => {
  const p = hkDoc && hkDoc.data && isObj(hkDoc.data.protections) ? hkDoc.data.protections : null;
  return !!p && (p.absoluteZero === true || num(p.absoluteZero) > 0);
};
function answerOf(viewer, u, rank, pending, granted, hkDoc, idxDoc, now) {
  const d = normDelivery(u), absoluteZero = hasAbsoluteZero(hkDoc), canSkip = canSkipDelivery(u, rank), f = factoryPct(u);
  return {
    ok: true, now,
    deliveries: pending.map(e => shownEntry(e, viewer, payOf(idxDoc))),
    granted,
    settings: { chosenMs: deliveryMsFor(u), minMs: deliveryMinMs(u), maxMs: DELIVERY_MAX_MS },
    upgrades: { ...d.upgrades },
    upgradeList: UPGRADE_IDS.map(id => ({ id, name: DELIVERY_UPGRADES[id].name, cost: DELIVERY_UPGRADES[id].cost, owned: d.upgrades[id] })),
    donated: d.donated, factoryPct: f, factoryPercent: Math.round(f * 10000) / 100, factoryFullAt: FACTORY_FULL_AT,
    canSkip, skip: canSkip && d.skip, instant: isInstant(u, rank),
    freezer: { readyAt: absoluteZero || !d.freezerAt ? 0 : d.freezerAt + DELIVERY_FREEZER_MS, absoluteZero, cooldownMs: absoluteZero ? 0 : DELIVERY_FREEZER_MS },
    nextAt: pending.reduce((m, e) => (!m || e.readyAt < m ? e.readyAt : m), 0),
    onYourCards: onYourCards(idxDoc, viewer, now),
  };
}

// ---------- the route ----------
// POST /api/admin/delivery { token, action, ... }. Every answer: { ok, now, deliveries, granted, settings: { chosenMs,
// minMs, maxMs }, upgrades, upgradeList, donated, factoryPct, factoryPercent, canSkip, skip, instant, freezer:
// { readyAt, absoluteZero, cooldownMs }, nextAt, onYourCards }, plus:
//   status | claim { sent? }        (both also hand over what's arrived: granted, and the gifts they sent that are due:
//                                   sent = the names of people they sent some to)
//   setTime { ms }                  the slider: between their shortest and 5:00 (at the shortest it follows upgrades)
//   tip { id, orbs, card, cardId }  -> cut (ms taken off), egg 'tipdriver' ('scammed' with AI Drivers: no effect)
//   donate { orbs, card, cardId }   -> egg 'factorydonor'
//   upgrade { item, card, cardId }  item: trucks | payRaise | aiDrivers | instant
//   skip { on }                     staff only
//   freeze { cards: 'all' | ['orbs', cardId, ...] }  -> cancelled (how many), refunded (Orbs), cancelledItems, refunds
// deps: caller, mine, fsGetMany, fsCommit, docName, enc, encAny, fail, slowDown, prepareCardCharge, SHOP, hackPath,
// cardPath, walletPath, setDocWrite, infinite, and rankOf or authorityRank (either; authorityRank wins); optional:
// resolveEffectiveUser, applyCardCredit (else accrueCardInterest + the same math).
export async function deliveryRoute(env, b, deps) {
  const body = isObj(b) ? b : {};
  const me = await deps.caller(env, body.token);
  const action = String(body.action || 'status');
  if (!ACTIONS.has(action)) deps.fail(400, 'The Delivery tab can\'t do that.');
  deps.slowDown('delivery:' + me.name, 60);
  if (action === 'freeze') deps.slowDown('dfreeze:' + me.name, 10);
  if (PAID_ACTIONS.has(action)) deps.slowDown('dpay:' + me.name, 20);
  for (let i = 0; i < 5; i++) {
    const out = await deliveryOnce(env, body, deps, me, action, Date.now());
    if (out) return out;
  }
  deps.fail(409, 'Frixion is busy. Try again.');
}

async function deliveryOnce(env, b, deps, me, action, now) {
  const { fsGetMany, fsCommit, fail } = deps;
  const reads = [`users/${me.name}`, deps.hackPath(me.name), deliveryIndexPath(me.name)];
  const pays = action === 'upgrade' || action === 'donate' || action === 'tip';   // (what paying needs is read along with the profile)
  if (pays || action === 'freeze') reads.push(deps.walletPath(me.name));
  const [prof, hkDoc, idxDoc, wDoc] = await fsGetMany(env, reads); if (pays && prof) prof.purse = [wDoc, hkDoc];
  const raw = deps.mine(prof, me);
  const u = typeof deps.resolveEffectiveUser === 'function' ? await deps.resolveEffectiveUser(env, me.name, raw) : raw;
  // (the router's authorityRank when given: the same rank the Shop buy paths should use for isInstant)
  const rank = typeof deps.authorityRank === 'function' ? deps.authorityRank(env, me.name, u) : typeof deps.rankOf === 'function' ? deps.rankOf(u) : 0;
  const d = normDelivery(u), ws = new WriteSet(env, deps), extra = {};
  let list = deliveriesOf(prof.data), changed = false, nextD = null, chg = null;

  if (action === 'setTime') {
    if (!d.upgrades.instant) {
      const min = deliveryMinMs(u), want = Math.round(num(b.ms) / 1000) * 1000;
      const ms = Math.min(DELIVERY_MAX_MS, Math.max(min, want));
      const chosenMs = ms <= min ? 0 : ms;
      if (chosenMs !== d.chosenMs) nextD = { ...d, chosenMs };
    }
  } else if (action === 'skip') {
    if (!canSkipDelivery(u, rank)) fail(403, 'You can\'t do that.');
    const on = b.on === true || b.on === 1 || b.on === 'true';
    if (on !== d.skip) nextD = { ...d, skip: on };
  } else if (action === 'upgrade') {
    const item = String(b.item || '');
    if (!has(DELIVERY_UPGRADES, item)) fail(400, 'That upgrade doesn\'t exist.');
    if (d.upgrades[item]) fail(409, 'You already have that upgrade.');
    const def = DELIVERY_UPGRADES[item];
    chg = await deps.prepareCardCharge(env, me, prof, u, def.cost, { card: b.card, cardId: b.cardId, label: `Delivery Upgrade: ${def.name}`, applyFee: true });
    nextD = { ...d, chosenMs: 0, upgrades: { ...d.upgrades, [item]: true } };   // (they paid for speed: the slider goes to the new shortest)
    extra.bought = item;
  } else if (action === 'donate') {
    const amt = Math.floor(num(b.orbs));
    if (!(amt >= 1)) fail(400, 'Donate at least 1 Orb.');
    if (amt > DONATE_MAX) fail(400, 'That donation is too big.');
    chg = await deps.prepareCardCharge(env, me, prof, u, amt, { card: b.card, cardId: b.cardId, label: 'Factory Donation', applyFee: true });
    nextD = { ...d, donated: d.donated + amt };
    extra.donatedNow = amt;
    extra.egg = 'factorydonor';
  } else if (action === 'tip') {
    const amt = Math.floor(num(b.orbs));
    if (!(amt >= 1)) fail(400, 'Tip at least 1 Orb.');
    if (amt > TIP_MAX) fail(400, 'That tip is too big.');
    const target = list.find(e => e.id === String(b.id || ''));
    if (!target) fail(404, 'That delivery isn\'t on its way anymore.');
    if (isDue(target, now)) fail(409, 'That delivery already arrived.');
    chg = await deps.prepareCardCharge(env, me, prof, u, amt, { card: b.card, cardId: b.cardId, label: 'Delivery Tip', applyFee: true });
    if (d.upgrades.aiDrivers) {
      extra.cut = 0;
      extra.egg = 'scammed';   // (the Orbs are still spent: an AI doesn't take tips, and nobody gives them back)
    } else {
      const tipped = target.tipped + amt, before = target.readyAt;
      list = list.map(e => (orderOf(e) === orderOf(target) && !isDue(e, now) ? { ...e, tipped, readyAt: e.at + e.ms - tipCutMs(e.ms, tipped) } : e));
      changed = true;
      extra.cut = Math.max(0, before - list.find(e => e.id === target.id).readyAt);
      extra.egg = 'tipdriver';
    }
    extra.tipped = amt;
  } else if (action === 'freeze') {
    return freezeOnce(env, b, deps, me, now, { prof, hkDoc, idxDoc, wDoc, u, rank, d, list });
  }

  const r = await settleList(env, deps, ws, me.name, prof, list, now, changed);
  if (action === 'status' || action === 'claim') await settleSentGifts(env, deps, ws, me.name, idxDoc, b.sent, now);
  if (nextD) ws.set(me.name, prof, 'delivery', nextD);
  if (chg) {
    ws.pin(me.name, prof);   // (the charge was checked against this read of the balance)
    if (chg.selfMainDelta) ws.inc(me.name, 'orbs', chg.selfMainDelta);
  }
  const eggs = extra.egg && deps.eggEarned ? deps.eggEarned(env, me.name, extra.egg) : [];   // (noted here, so the egg can be claimed)
  const writes = ws.build([...(chg ? chg.extraWrites : []), ...eggs]);
  if (writes.length && !(await fsCommit(env, writes))) return null;
  const uAfter = nextD ? { ...u, delivery: nextD } : u;
  if (chg) {
    extra.paidWith = chg.paidWith || null;
    const ob = orbsNow(deps, prof, num(chg.selfMainDelta));   // (exact: the commit checked this read of the profile)
    if (ob != null) extra.orbs = ob;
  }
  return { ...answerOf(me.name, uAfter, rank, r.pending, r.granted, hkDoc, idxDoc, now), ...extra };
}

// The Transactions Freezer: cancels what's still on its way and was paid with the chosen Orbs/cards ('all': everything
// of theirs), on their own list and, through their index, on other people's lists (someone using their card, or a gift
// they sent), and puts the money back where it came from. Basic: 30 s between uses; Absolute Zero (the hack doc's
// protections.absoluteZero): none. Nothing to cancel uses nothing up.
function parseCards(v) {
  if (v === 'all') return 'all';
  if (!Array.isArray(v)) return null;
  const s = new Set();
  for (const x of v.slice(0, 40)) {
    if (x === 'orbs') s.add('orbs');
    else if (typeof x === 'string' && CARD_ID.test(x.replace(/\D+/g, ''))) s.add(x.replace(/\D+/g, ''));
  }
  return s.size ? s : null;
}
async function freezeOnce(env, b, deps, me, now, ctx) {
  const { prof, hkDoc, idxDoc, wDoc, u, rank, d, list } = ctx;
  const sel = parseCards(b.cards);
  if (!sel) deps.fail(400, 'Pick which cards to freeze.');
  const absoluteZero = hasAbsoluteZero(hkDoc);
  const readyAt = absoluteZero || !d.freezerAt ? 0 : d.freezerAt + DELIVERY_FREEZER_MS;
  if (readyAt > now) deps.fail(429, `Your freezer is cooling down. Try again in ${Math.ceil((readyAt - now) / 1000)} ${readyAt - now <= 1000 ? 'second' : 'seconds'}.`, { readyAt });
  const mainId = wDoc && wDoc.data ? String(wDoc.data.mainCardId || (Array.isArray(wDoc.data.cardIds) && wDoc.data.cardIds[0]) || '') : '';
  const pickOrbs = sel === 'all' || sel.has('orbs') || (!!mainId && sel.has(mainId));
  // The card that paid portion n of entry e on `doc`'s list: the number kept in that list owner's pay map (theirs:
  // read below), or, for this person's own card on someone else's list, the one in their own index record.
  const tx = txOf(idxDoc), pays = new Map([[me.name, payOf(idxDoc)]]);
  const panOf = (doc, e, n, p) => {
    if (CARD_ID.test(String(p.src || ''))) return String(p.src);
    const kept = (pays.get(doc) || {})[payKey(e.id, n)];
    if (CARD_ID.test(String(kept || ''))) return String(kept);
    const rec = doc !== me.name && p.owner === me.name ? tx[txKey(doc, e.id, n)] : null;
    return isObj(rec) && CARD_ID.test(String(rec.src || '')) ? String(rec.src) : '';
  };
  // a portion on `doc`'s list: whether it's this person's money, and whether it's one they picked
  const isMine = (p, doc) => (p.src === 'orbs' ? doc === me.name : p.owner === me.name);
  const picked = (e, n, p, doc) => sel === 'all' || ((p.src === 'orbs' ? doc === me.name : (p.main && p.owner === me.name)) && pickOrbs)
    || (p.src !== 'orbs' && sel.has(panOf(doc, e, n, p)));

  // Their own list: their own purchases (and anything paid with their money); a gift someone else paid for isn't theirs
  // to cancel. Whole orders go together.
  const ownOrders = new Set();
  for (const e of list) {
    if (isDue(e, now)) continue;
    const paid = e.paid || [];
    if (e.from && e.from !== me.name && !paid.some(p => isMine(p, me.name))) continue;
    if (sel === 'all' || paid.some((p, n) => picked(e, n, p, me.name))) ownOrders.add(orderOf(e));
  }
  const ownCancel = list.filter(e => ownOrders.has(orderOf(e)) && !isDue(e, now));
  const ownKeep = list.filter(e => !ownCancel.includes(e));

  // Other lists, through their index: records that match go and get read (with that list owner's kept card numbers);
  // stale ones get cleared out.
  const drop = new Set(), want = new Map();
  for (const [k, rec] of Object.entries(tx)) {
    if (!isObj(rec) || !NAME_RE.test(String(rec.by || '')) || rec.by === me.name || whole(rec.at) + TX_STALE_MS < now) { drop.add(k); continue; }
    if (!(sel === 'all' || (rec.main && pickOrbs) || sel.has(String(rec.src)))) continue;
    if (!want.has(rec.by)) want.set(rec.by, new Set());
    want.get(rec.by).add(String(rec.id));
  }
  const names = [...want.keys()].slice(0, 25);
  const docs = names.length ? await deps.fsGetMany(env, names.flatMap(n => [`users/${n}`, deliveryIndexPath(n)])) : [];
  const foreign = [], known = new Map([[me.name, prof.data]]);
  names.forEach((n, i) => {
    const doc = docs[2 * i], ids = want.get(n);
    pays.set(n, payOf(docs[2 * i + 1]));
    const l = doc && doc.data ? deliveriesOf(doc.data) : [];
    for (const [k, rec] of Object.entries(tx)) if (isObj(rec) && rec.by === n && !l.some(e => e.id === rec.id)) drop.add(k);   // (already arrived, or gone)
    if (!doc || !doc.data) return;
    known.set(n, doc.data.terminated === true ? null : doc.data);
    const orders = new Set(l.filter(e => ids.has(e.id) && !isDue(e, now)).map(orderOf));
    if (!orders.size) return;
    const cancel = l.filter(e => orders.has(orderOf(e)) && !isDue(e, now));
    foreign.push({ name: n, prof: doc, keep: l.filter(e => !cancel.includes(e)), cancel });
  });

  const ws = new WriteSet(env, deps);
  const cancels = [...ownCancel.map(e => ({ doc: me.name, e })), ...foreign.flatMap(f => f.cancel.map(e => ({ doc: f.name, e })))];
  const r = await settleList(env, deps, ws, me.name, prof, ownKeep, now, ownCancel.length > 0);
  for (const f of foreign) ws.set(f.name, f.prof, 'deliveries', f.keep);
  for (const { doc, e } of cancels) ws.txDropEntry(doc, e);
  // An event deal that was cancelled counts as never used (users.holiday, frixion-holiday.js).
  for (const [name, p, gone] of [[me.name, prof, ownCancel], ...foreign.map(f => [f.name, f.prof, f.cancel])]) {
    const h = isObj(p.data.holiday) ? p.data.holiday : {}, uses = isObj(h.uses) ? h.uses : {}, back = new Set(gone.map(e => e.deal).filter(id => typeof id === 'string' && has(uses, id)));
    if (back.size) ws.set(name, p, 'holiday', { ...h, uses: Object.fromEntries(Object.entries(uses).filter(([id]) => !back.has(id))) });
  }
  // (a wishlist gift of theirs that's cancelled ends the three buffs it started or raised; frixion-buffs.js)
  if (cancels.some(({ doc, e }) => e.from === me.name && doc !== me.name) && isObj(prof.data.buffs)) ws.set(me.name, prof, 'buffs', { ...prof.data.buffs, giving: null, respect: null, income: null });
  for (const k of drop) ws.txDel(me.name, k);
  const refunds = await planRefunds(env, deps, ws, cancels, known, now, panOf);
  if (cancels.length) ws.set(me.name, prof, 'delivery', { ...d, freezerAt: now });
  const writes = ws.build();
  if (writes.length && !(await deps.fsCommit(env, writes))) return null;
  const uAfter = cancels.length ? { ...u, delivery: { ...d, freezerAt: now } } : u;
  const left = { ...idxDoc, data: { ...((idxDoc && idxDoc.data) || {}), tx: Object.fromEntries(Object.entries(tx).filter(([k, rec]) => !drop.has(k) && !cancels.some(c => isObj(rec) && rec.by === c.doc && rec.id === c.e.id))) } };
  const ob = orbsNow(deps, prof, refunds.log.filter(x => x.owner === me.name && x.to === 'orbs').reduce((a, x) => a + x.amount, 0));
  return {
    ...answerOf(me.name, uAfter, rank, r.pending, r.granted, hkDoc, left, now),
    ...(ob != null ? { orbs: ob } : {}),
    cancelled: cancels.length,
    refunded: refunds.log.filter(x => x.owner === me.name).reduce((a, x) => a + x.amount, 0),
    refundedAll: refunds.total,
    cancelledItems: cancels.map(({ doc, e }) => ({ cat: e.cat, item: e.item, name: e.name || '', ...(e.count ? { count: e.count } : {}), ...(doc === me.name ? { yours: true } : {}) })),
    refunds: refunds.log.filter(x => x.owner === me.name).map(x => ({ to: x.to, amount: x.amount, ...(x.last4 ? { last4: x.last4 } : {}) })),
  };
}
