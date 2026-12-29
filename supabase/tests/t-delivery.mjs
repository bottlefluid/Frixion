// Tests for functions/_lib/frixion-delivery.js (v4.85, #128: Shop deliveries, the Delivery tab and the Transactions
// Freezer). No database needed: run it with plain node. Part 1 checks the math (times for every upgrade, the slider,
// tips and their 10% cap, the factory discount, splitting a payment); part 2 runs the route against a small in-memory
// store that commits the way functions/_lib/firestore-on-supabase.js does (masks, transforms, preconditions, all or
// nothing), with a stand-in for the router's prepareCardCharge.
import * as D from '../../functions/_lib/frixion-delivery.js';
import { discounted, shopDiscountPct } from '../../functions/_lib/frixion-buffs.js';

let pass = 0, failed = 0;
const section = t => console.log('\n' + t);
const check = (label, ok, info) => {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { failed++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 600) : '')); }
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const withD = (delivery, extra = {}) => ({ delivery, ...extra });

// ---------------------------------------------------------------- part 1: the math
section('1. Delivery times for each upgrade combo');
const combos = [
  [{}, 300000], [{ trucks: true }, 255000], [{ payRaise: true }, 225000], [{ trucks: true, payRaise: true }, 180000],
  [{ aiDrivers: true }, 60000], [{ aiDrivers: true, trucks: true, payRaise: true }, 60000],
  [{ instant: true }, 0], [{ instant: true, aiDrivers: true, trucks: true }, 0],
];
for (const [up, want] of combos) {
  const u = withD({ upgrades: up });
  check(`shortest with ${JSON.stringify(up)} is ${want}`, D.deliveryMinMs(u) === want, D.deliveryMinMs(u));
  check(`...and the default time is the shortest`, D.deliveryMsFor(u) === want, D.deliveryMsFor(u));
}
check('no delivery field at all: 5:00', D.deliveryMsFor({}) === 300000 && D.deliveryMsFor(null) === 300000);
check('upgrades must be exactly true (junk is ignored)', D.deliveryMinMs(withD({ upgrades: { trucks: 'yes', aiDrivers: 1 } })) === 300000);

section('2. The chosen time is kept between the shortest and 5:00');
check('picked 4:40 with newer trucks: 4:40', D.deliveryMsFor(withD({ chosenMs: 280000, upgrades: { trucks: true } })) === 280000);
check('picked 3:20 with both truck upgrades: 3:20', D.deliveryMsFor(withD({ chosenMs: 200000, upgrades: { trucks: true, payRaise: true } })) === 200000);
check('picked 1:40 with newer trucks: raised to 4:15', D.deliveryMsFor(withD({ chosenMs: 100000, upgrades: { trucks: true } })) === 255000);
check('picked 6:40: lowered to 5:00', D.deliveryMsFor(withD({ chosenMs: 400000 })) === 300000);
check('picked 2:00 with AI Drivers: 2:00', D.deliveryMsFor(withD({ chosenMs: 120000, upgrades: { aiDrivers: true } })) === 120000);
check('picked 0:30 with AI Drivers: raised to 1:00', D.deliveryMsFor(withD({ chosenMs: 30000, upgrades: { aiDrivers: true } })) === 60000);
check('Instant Orders ignores the slider', D.deliveryMsFor(withD({ chosenMs: 250000, upgrades: { instant: true } })) === 0);
check('a negative or junk pick counts as the shortest', D.deliveryMsFor(withD({ chosenMs: -5 })) === 300000 && D.deliveryMsFor(withD({ chosenMs: 'x' })) === 300000);

section('3. Instant and Skip delivery');
check('Instant Orders: instant for anyone', D.isInstant(withD({ upgrades: { instant: true } }), 0));
check('staff with Skip on: instant', D.isInstant(withD({ skip: true }), 1) && D.isInstant(withD({ skip: true }), 3));
check('a regular player with skip set anyway: not instant', !D.isInstant(withD({ skip: true }), 0));
check('staff with Skip off: not instant', !D.isInstant(withD({ skip: false }), 3));
check('staff in /sfmode: not instant, and no switch', !D.isInstant(withD({ skip: true }, { sfMode: true }), 2) && !D.canSkipDelivery({ sfMode: true }, 2));
check('canSkip for rank 1+', D.canSkipDelivery({}, 1) && !D.canSkipDelivery({}, 0));

section('4. Donate to the Factory');
const fp = n => D.factoryPct(withD({ donated: n }));
check('nothing donated: 0%', fp(0) === 0 && D.factoryPct({}) === 0);
check('10,000: 1%', Math.abs(fp(10000) - 0.01) < 1e-12, fp(10000));
check('50,000: 5%', Math.abs(fp(50000) - 0.05) < 1e-12, fp(50000));
check('100,000: 10%', fp(100000) === 0.1);
check('a billion: still 10%', fp(1e9) === 0.1);
check('junk: 0%', fp(-50) === 0 && fp('lots') === 0);
check('1,000 Orbs at 10% off: 900', D.applyFactory(1000, withD({ donated: 100000 })) === 900);
check('999 at 5% off: 950 (rounded the Shop\'s way)', D.applyFactory(999, withD({ donated: 50000 })) === 950, D.applyFactory(999, withD({ donated: 50000 })));
check('100 at 2.9% off: 98 (no float slip)', D.applyFactory(100, withD({ donated: 29000 })) === 98, D.applyFactory(100, withD({ donated: 29000 })));
check('no donation: price unchanged', D.applyFactory(12345, {}) === 12345);
check('free stays free', D.applyFactory(0, withD({ donated: 100000 })) === 0);
const both = { buffs: { giving: { t: 5, until: Date.now() + 1e6 } }, delivery: { donated: 100000 } };   // Blessing of Giving V (10%) + factory 10%
check('with the Blessing of Giving it multiplies: 10,000 -> 9,000 -> 8,100', D.applyFactory(discounted(10000, shopDiscountPct(both)), both) === 8100);

section('5. Tip Your Driver');
check('no tip: no cut', D.tipCutMs(300000, 0) === 0);
check('1 Orb: 0.01% (30 ms of 5:00)', D.tipCutMs(300000, 1) === 30);
check('500 Orbs: 5% (15 s of 5:00)', D.tipCutMs(300000, 500) === 15000);
check('999 Orbs: 9.99%', D.tipCutMs(300000, 999) === 29970);
check('1,000 Orbs: the full 10%', D.tipCutMs(300000, 1000) === 30000);
check('a million Orbs: still 10%', D.tipCutMs(300000, 1e6) === 30000);
check('it\'s a share of that delivery\'s own time (3:00: 18 s)', D.tipCutMs(180000, 5000) === 18000);

section('6. Splitting a payment across items');
const sum = a => a.reduce((x, y) => x + y, 0);
check('1,000 over 100/200/700', eq(D.splitAmount(1000, [100, 200, 700]), [100, 200, 700]));
check('1,001 over three equal items: 334/334/333', eq(D.splitAmount(1001, [1, 1, 1]), [334, 334, 333]));
check('10 over free items: split evenly', eq(D.splitAmount(10, [0, 0]), [5, 5]));
check('tax on top (1,050 for 500 + 500): 525/525', eq(D.splitAmount(1050, [500, 500]), [525, 525]));
check('a free item in a combo gets nothing', eq(D.splitAmount(800, [800, 0]), [800, 0]));
const odd = D.splitAmount(9999991, [3, 7, 11, 13, 17]);
check('odd amounts always add up exactly', sum(odd) === 9999991, odd);
const big = D.splitAmount(9e15, [1e9, 3e9]);
check('huge amounts stay exact (BigInt)', sum(big) === 9e15 && big[0] === 2.25e15, big);
check('nothing to split', eq(D.splitAmount(0, [5, 5]), [0, 0]) && eq(D.splitAmount(100, []), []));

section('7. Making entries');
const T0 = 1767225600000;
const es = D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'a', name: 'A', price: 300 }, { cat: 'nameplates', item: 'b', name: 'B', price: 700 }],
  paid: [{ src: 'orbs', amount: 1000 }], now: T0, ms: 180000 });
check('one entry per item', es.length === 2 && es[0].item === 'a' && es[1].item === 'b');
check('same order (one truck), different ids', es[0].order === es[1].order && es[0].id !== es[1].id);
check('arrives at now + ms', es.every(e => e.at === T0 && e.readyAt === T0 + 180000 && e.ms === 180000 && e.tipped === 0));
check('the payment is split by price', es[0].paid[0].amount === 300 && es[1].paid[0].amount === 700 && es[0].paid[0].src === 'orbs');
const gift = D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'c', price: 900, base: 1000 }], paid: [{ src: '4000000000000005', owner: 'Gus', main: true, amount: 900 }], now: T0, ms: 300000, from: 'Gus' });
check('a gift keeps who bought it and the full price', gift[0].from === 'Gus' && gift[0].base === 1000 && gift[0].paid[0].owner === 'Gus' && gift[0].paid[0].last4 === '0005');
check('junk portions are dropped', D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'x', price: 5 }], paid: [{ src: 'nope', amount: 5 }, { src: 'orbs', amount: 0 }] })[0].paid.length === 0);
const many = Array.from({ length: 30 }, (_, i) => ({ cat: i % 2 ? 'themes' : 'nameplates', item: 'z' + i, price: 10 }));
const bundle = D.makeDeliveryEntries({ items: many, paid: [{ src: 'orbs', amount: 300 }], now: T0, ms: 60000, bundleName: 'Entire Shop' });
check('a big order rides as one bundle', bundle.length === 1 && bundle[0].cat === 'bundle' && bundle[0].count === 30 && bundle[0].grant.themes.length === 15 && bundle[0].price === 300 && bundle[0].name === 'Entire Shop');
check('extra fields ride along but can\'t replace the real ones', (() => {
  const [e] = D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'q', price: 5, extra: { deal: 'w1', price: 1, readyAt: 0 } }], now: T0, ms: 1000 });
  return e.deal === 'w1' && e.price === 5 && e.readyAt === T0 + 1000;
})());

section('8. What a charge paid');
check('own Main card: their Orbs', eq(D.deliveryPaidFrom({ isSelfMain: true, selfMainDelta: -1050, totalCharged: 1050, paidWith: { id: '4000000000000001', isMain: true, owner: 'Ann' } }, 'Ann'), [{ src: 'orbs', amount: 1050 }]));
check('infinite Orbs: nothing was paid', D.deliveryPaidFrom({ isSelfMain: true, selfMainDelta: 0, totalCharged: 1050, paidWith: { id: '4000000000000001', isMain: true, owner: 'Ann' } }, 'Ann').length === 0);
check('a gift paid from the buyer\'s Orbs: their Main card', eq(D.deliveryPaidFrom({ isSelfMain: true, selfMainDelta: -500, totalCharged: 500, paidWith: { id: '4000000000000005', isMain: true, owner: 'Gus', type: 'debit' } }, 'Rae'),
  [{ src: '4000000000000005', amount: 500, owner: 'Gus', main: true, ct: 'debit', last4: '0005' }]));
check('someone else\'s debit card', eq(D.deliveryPaidFrom({ isSelfMain: false, selfMainDelta: 0, totalCharged: 2000, paidWith: { id: '4000000000000011', isMain: false, owner: 'Ann', type: 'debit' } }, 'Hal'),
  [{ src: '4000000000000011', amount: 2000, owner: 'Ann', ct: 'debit', last4: '0011' }]));
check('cashback comes off what a cancel gives back', D.deliveryPaidFrom({ isSelfMain: true, selfMainDelta: -1000, totalCharged: 1000, paidWith: { id: '4000000000000001', isMain: true, owner: 'Ann' } }, 'Ann', { less: 150 })[0].amount === 850);

// ---------------------------------------------------------------- part 2: the route, on an in-memory store
const PREFIX = 'projects/liquidalt/databases/(default)/documents/';
const docName = (env, path) => PREFIX + path;
const pathOf = name => String(name).slice(PREFIX.length);
const enc = v => (v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: Number.isFinite(v) ? v : String(v) }) : { stringValue: String(v) });
const encAny = v => (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)
  ? { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, encAny(x)])) } }
  : Array.isArray(v) ? { arrayValue: { values: v.map(encAny) } } : enc(v));
const dec = v => ('stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? Number(v.doubleValue) : 'booleanValue' in v ? v.booleanValue
  : 'timestampValue' in v ? Date.parse(v.timestampValue) : 'mapValue' in v ? decFields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'nullValue' in v ? null : undefined);
const decFields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)]));
function fieldPath(fp) {   // (as the shim reads them: dots, and backticks around names with other characters)
  const out = []; let cur = '', quoted = false;
  for (let i = 0; i < fp.length; i++) {
    const c = fp[i];
    if (quoted) { if (c === '`') quoted = false; else cur += c; } else if (c === '`') quoted = true; else if (c === '.') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
const getPath = (o, names) => { for (const n of names) { if (!o || typeof o !== 'object' || Array.isArray(o)) return undefined; o = o[n]; } return o; };
const setPath = (o, names, v) => { names.slice(0, -1).forEach(n => { if (!o[n] || typeof o[n] !== 'object') o[n] = {}; o = o[n]; }); o[names[names.length - 1]] = v; };
const delPath = (o, names) => { const p = getPath(o, names.slice(0, -1)); if (p && typeof p === 'object') delete p[names[names.length - 1]]; };
const store = new Map();
let ver = 0, commits = 0;
const clone = v => structuredClone(v);
const put = (path, data) => store.set(path, { data: clone(data), v: 'v' + (++ver) });
const get = path => { const d = store.get(path); return d ? { data: clone(d.data), updateTime: d.v } : null; };
const data = path => (store.get(path) || {}).data;
class Pre extends Error {}
function applyTf(doc, t) {
  const names = fieldPath(t.fieldPath), cur = getPath(doc, names);
  if ('increment' in t) setPath(doc, names, typeof cur === 'number' ? cur + dec(t.increment) : dec(t.increment));
  else if ('appendMissingElements' in t) { const arr = Array.isArray(cur) ? [...cur] : []; for (const v of (t.appendMissingElements.values || []).map(dec)) if (!arr.some(x => eq(x, v))) arr.push(v); setPath(doc, names, arr); }
  else throw new Error('transform not handled here: ' + Object.keys(t));
}
function applyWrite(w) {
  const path = pathOf(w.delete || (w.transform && w.transform.document) || w.update.name), cur = store.get(path), cd = w.currentDocument || {};
  if ('exists' in cd && !!cd.exists !== !!cur) throw new Pre();
  if (cd.updateTime && (!cur || cur.v !== cd.updateTime)) throw new Pre();
  if (w.delete) { store.delete(path); return; }
  let doc = cur ? clone(cur.data) : {};
  if (w.transform) w.transform.fieldTransforms.forEach(t => applyTf(doc, t));
  else {
    const got = decFields(w.update.fields);
    if (w.updateMask) for (const fp of w.updateMask.fieldPaths) { const names = fieldPath(fp), v = getPath(got, names); if (v === undefined) delPath(doc, names); else setPath(doc, names, v); }
    else doc = got;
    (w.updateTransforms || []).forEach(t => applyTf(doc, t));
  }
  store.set(path, { data: doc, v: 'v' + (++ver) });
}
async function fsCommit(env, writes) {
  const snap = new Map([...store].map(([k, v]) => [k, { data: clone(v.data), v: v.v }]));
  try { writes.forEach(applyWrite); commits++; return { writeResults: writes.map(() => ({})) }; }
  catch (e) { store.clear(); snap.forEach((v, k) => store.set(k, v)); if (e instanceof Pre) return null; throw e; }
}
const fail = (status, message, extra = null) => { throw Object.assign(new Error(message), { status, extra }); };
const SHOP = {
  decorations: ['ownedDecorations', 'equippedDecoration', 'shopDecorations'], masks: ['ownedDecorations', 'equippedMask', 'shopDecorations'],
  nameplates: ['ownedNameplates', 'equippedNameplate', 'shopNameplates'], profile_effects: ['ownedProfileEffects', 'equippedProfileEffect', 'shopProfileEffects'],
  profile_frames: ['ownedProfileFrames', 'equippedProfileFrame', 'shopProfileFrames'], badges: ['ownedBadges', 'equippedBadge', 'shopBadges'],
  themes: ['ownedThemes', 'equippedTheme', 'shopThemes'], banners: ['ownedBanners', 'equippedBanner', 'shopBanners'],
  music: ['ownedMusic', 'equippedMusic', null], pings: ['ownedPings', 'equippedPing', null], fonts: ['ownedFonts', 'equippedFont', null],
};
const cardPath = id => `referralCodes/bank_card_${id}`;
const infinite = u => !!u && (u.infOrbs === true || Number(u.orbs) === Infinity);
// A stand-in for the router's prepareCardCharge: the payer's own Main card (their Orbs), someone else's Main card, or a
// debit/credit card, chosen by number (card) or by id (cardId, default: their Main card). No tax, no CVV check.
async function prepareCardCharge(env, me, prof, u, amount, opts = {}) {
  const id = (opts.card && opts.card.number) || opts.cardId || MAIN[me.name];
  const cd = get(cardPath(id));
  if (!cd) fail(402, 'CARD DECLINED: no such card.');
  const c = { ...cd.data }, paidWith = { id: c.id, brand: 'frixion_bank', type: c.type, isMain: !!c.isMain, last4: c.id.slice(-4), owner: c.owner };
  if (c.isMain && c.owner === me.name) {
    const inf = infinite(u);
    if (!inf && (Number(u.orbs) || 0) < amount) fail(402, 'CARD DECLINED: not enough Orbs.');
    return { isSelfMain: true, selfMainDelta: inf ? 0 : -amount, extraWrites: [], totalCharged: amount, paidWith };
  }
  if (c.isMain) {
    const o = get(`users/${c.owner}`);
    if ((Number(o.data.orbs) || 0) < amount) fail(402, 'CARD DECLINED: not enough Orbs.');
    return { isSelfMain: false, selfMainDelta: 0, totalCharged: amount, paidWith,
      extraWrites: [{ transform: { document: docName(env, `users/${c.owner}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(-amount) }] }, currentDocument: { updateTime: o.updateTime } }] };
  }
  if (c.type === 'credit') { if (c.owed + amount > c.limit) fail(402, 'CARD DECLINED: over the limit.'); c.owed += amount; }
  else { if (c.balance < amount) fail(402, 'CARD DECLINED: not enough on the card.'); c.balance -= amount; }
  return { isSelfMain: false, selfMainDelta: 0, totalCharged: amount, paidWith, extraWrites: [deps.setDocWrite(env, cardPath(c.id), c, { updateTime: cd.updateTime })] };
}
const deps = {
  caller: async (env, token) => ({ uid: 'uid_' + token, name: String(token) }),
  mine: (prof, me) => { if (!prof) fail(403, 'That sign-in isn\'t a Frixion account.'); return prof.data; },
  fsGetMany: async (env, paths) => paths.map(get), fsCommit, docName, enc, encAny, fail, slowDown: () => {},
  rankOf: u => (u.owner === true ? 3 : u.coowner === true ? 2 : u.op === true ? 1 : 0),
  prepareCardCharge, SHOP, hackPath: n => `referralCodes/hack_user_${n}`, cardPath, walletPath: n => `referralCodes/bank_user_${n}`,
  setDocWrite: (env, path, obj, pre) => ({ update: { name: docName(env, path), fields: encAny(obj).mapValue.fields }, ...(pre ? { currentDocument: pre } : {}) }),
  infinite, accrueCardInterest: () => ({ changed: false }),
};
let T = 1767225600000;
Date.now = () => T;
const MAIN = {};
function addUser(name, extra = {}) {
  const pan = '40000000000000' + String(Object.keys(MAIN).length + 1).padStart(2, '0');
  MAIN[name] = pan;
  put(`users/${name}`, { username: name, authUid: 'uid_' + name, orbs: 0, ...extra });
  put(cardPath(pan), { id: pan, number: pan, owner: name, isMain: true, type: 'debit', balance: 0 });
  put(`referralCodes/bank_user_${name}`, { mainCardId: pan, cardIds: [pan] });
}
addUser('Ann', { orbs: 20000000 });
addUser('Hal', { orbs: 1000 });
addUser('Sam', { orbs: 5000000, op: true });
addUser('Rae', { orbs: 0 });
addUser('Gus', { orbs: 1000000 });
addUser('Inf', { orbs: 5, infOrbs: true });
const ANN_DEBIT = '4111000000000011', ANN_CREDIT = '4111000000000021';
put(cardPath(ANN_DEBIT), { id: ANN_DEBIT, number: ANN_DEBIT, owner: 'Ann', type: 'debit', balance: 500000 });
put(cardPath(ANN_CREDIT), { id: ANN_CREDIT, number: ANN_CREDIT, owner: 'Ann', type: 'credit', balance: 0, limit: 1000000, owed: 0 });
const call = (name, action, extra = {}) => D.deliveryRoute({}, { token: name, action, ...extra }, deps);
async function refuses(p, status, label) {
  try { await p; check(label, false, 'it went through'); } catch (e) { check(label, e.status === status, { status: e.status, message: e.message }); }
}
const orbsOf = n => data(`users/${n}`).orbs;
const listOf = n => data(`users/${n}`).deliveries || [];
const idx = n => (data(D.deliveryIndexPath(n)) || {}).tx || {};
const payMap = n => (data(D.deliveryIndexPath(n)) || {}).pay || {};
// (profiles can be read by anyone: no card number may ever be on one)
const noNumbers = n => !/\d{16}/.test(JSON.stringify(data(`users/${n}`)));

// The Shop buy path as the integrator wires it (buy, and giftShop with `to`), with this file's helpers.
async function simBuy(name, cat, id, base, { card, cardId, rank = 0, to = null } = {}) {
  const me = { uid: 'uid_' + name, name };
  for (let i = 0; i < 5; i++) {
    const [prof, them] = await deps.fsGetMany({}, [`users/${name}`, ...(to ? [`users/${to}`] : [])]);
    const u = prof.data, t = to ? them.data : u, owned = SHOP[cat][0];
    if ((t[owned] || []).includes(id)) fail(409, 'You already own this.');
    if (D.deliveryPending(t, cat, id, SHOP)) fail(409, 'That\'s already on its way.');
    const price = D.applyFactory(discounted(base, shopDiscountPct(u)), u);
    const chg = await prepareCardCharge({}, me, prof, u, price, { card, cardId });
    const orbsTf = chg.selfMainDelta ? [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] : [];
    if (D.isInstant(u, rank)) {
      const done = await fsCommit({}, [{ transform: { document: docName({}, `users/${to || name}`), fieldTransforms: [...(to ? [] : orbsTf), { fieldPath: owned, appendMissingElements: { values: [enc(id)] } }] }, currentDocument: { updateTime: (to ? them : prof).updateTime } },
        ...(to && orbsTf.length ? [{ transform: { document: docName({}, `users/${name}`), fieldTransforms: orbsTf }, currentDocument: { updateTime: prof.updateTime } }] : []), ...chg.extraWrites]);
      if (done) return { price, instant: true };
      continue;
    }
    const entries = D.makeDeliveryEntries({ items: [{ cat, item: id, name: id.toUpperCase(), price, base }], paid: D.deliveryPaidFrom(chg, to || name), now: Date.now(), ms: D.deliveryMsFor(u), from: to ? name : '' });
    const writes = to
      ? [...(orbsTf.length ? [{ transform: { document: docName({}, `users/${name}`), fieldTransforms: orbsTf }, currentDocument: { updateTime: prof.updateTime } }] : []),
        D.deliveryAppendWrite({}, deps, to, them, entries), ...D.deliveryIndexWrites({}, deps, to, entries), ...chg.extraWrites]
      : [D.deliveryAppendWrite({}, deps, name, prof, entries, orbsTf), ...D.deliveryIndexWrites({}, deps, name, entries), ...chg.extraWrites];
    if (await fsCommit({}, writes)) return { price, entries, shown: D.deliveryShown(entries) };
  }
  throw new Error('busy');
}

section('9. Buying, waiting and getting it');
let a = await call('Ann', 'status');
check('a first look: nothing coming, 5:00, no upgrades', a.ok && a.deliveries.length === 0 && eq(a.settings, { chosenMs: 300000, minMs: 300000, maxMs: 300000 }) && !a.upgrades.trucks && a.canSkip === false && a.freezer.readyAt === 0);
let b1 = await simBuy('Ann', 'themes', 'aurora', 1000);
check('a purchase goes on the list, not into owned', listOf('Ann').length === 1 && !(data('users/Ann').ownedThemes || []).includes('aurora') && orbsOf('Ann') === 20000000 - 1000);
check('the buy answer says when', b1.shown.length === 1 && b1.shown[0].readyAt === T + 300000 && b1.shown[0].item === 'aurora');
await refuses(simBuy('Ann', 'themes', 'aurora', 1000), 409, 'buying it again while it\'s on its way is refused');
a = await call('Ann', 'claim');
check('claiming early hands over nothing', a.granted.length === 0 && a.deliveries.length === 1 && a.nextAt === T + 300000);
check('the list shows her own Orbs paid', a.deliveries[0].paid[0].src === 'orbs' && a.deliveries[0].paid[0].amount === 1000);

section('10. Tips');
const id1 = a.deliveries[0].id;
a = await call('Ann', 'tip', { id: id1, orbs: 500 });
check('500 Orbs: 15 s sooner, egg tipdriver', a.cut === 15000 && a.egg === 'tipdriver' && a.deliveries[0].readyAt === T + 285000 && orbsOf('Ann') === 20000000 - 1500, a);
check('...and the answer has the Orbs left', a.orbs === 20000000 - 1500 && a.paidWith && a.paidWith.last4 === MAIN.Ann.slice(-4));
a = await call('Ann', 'tip', { id: id1, orbs: 600 });
check('600 more: only up to the 10% cap (15 s more)', a.cut === 15000 && a.deliveries[0].readyAt === T + 270000 && a.deliveries[0].tipped === 1100);
a = await call('Ann', 'tip', { id: id1, orbs: 100 });
check('past the cap a tip still costs Orbs but cuts nothing', a.cut === 0 && orbsOf('Ann') === 20000000 - 2200 && a.egg === 'tipdriver');
await refuses(call('Ann', 'tip', { id: id1, orbs: 0 }), 400, 'a 0 Orb tip is refused');
await refuses(call('Ann', 'tip', { id: 'dnope', orbs: 5 }), 404, 'tipping a delivery that isn\'t there is refused');
T += 270000;
a = await call('Ann', 'status');
check('at its (tipped) time it arrives', a.granted.length === 1 && a.granted[0].item === 'aurora' && data('users/Ann').ownedThemes.includes('aurora') && a.deliveries.length === 0 && listOf('Ann').length === 0);
await refuses(call('Ann', 'tip', { id: id1, orbs: 5 }), 404, 'no tipping once it\'s here');

section('11. Upgrades and the slider');
a = await call('Ann', 'upgrade', { item: 'trucks' });
check('Donate Newer Trucks: 100,000, shortest 4:15', a.upgrades.trucks && a.settings.minMs === 255000 && a.settings.chosenMs === 255000 && orbsOf('Ann') === 20000000 - 2200 - 100000);
await refuses(call('Ann', 'upgrade', { item: 'trucks' }), 409, 'buying it twice is refused');
await refuses(call('Ann', 'upgrade', { item: 'jetpacks' }), 400, 'an upgrade that doesn\'t exist is refused');
a = await call('Ann', 'setTime', { ms: 100000 });
check('a pick under the shortest is raised to it', a.settings.chosenMs === 255000 && data('users/Ann').delivery.chosenMs === 0);
a = await call('Ann', 'setTime', { ms: 280400 });
check('a pick in range is kept (to the second)', a.settings.chosenMs === 280000 && data('users/Ann').delivery.chosenMs === 280000);
a = await call('Ann', 'setTime', { ms: 999999 });
check('a pick over 5:00 is lowered to 5:00', a.settings.chosenMs === 300000);
a = await call('Ann', 'upgrade', { item: 'payRaise' });
check('Pay Raise!: shortest 3:00, and the slider goes back to the shortest', a.settings.minMs === 180000 && a.settings.chosenMs === 180000);
const b2 = await simBuy('Ann', 'themes', 'nova', 1000);
check('the next order takes 3:00', b2.entries[0].ms === 180000);
a = await call('Ann', 'upgrade', { item: 'aiDrivers' });
check('AI Drivers: 1:00 flat', a.settings.minMs === 60000 && a.settings.chosenMs === 60000 && a.upgradeList.find(x => x.id === 'aiDrivers').owned);
const before = orbsOf('Ann');
a = await call('Ann', 'tip', { id: b2.entries[0].id, orbs: 1000 });
check('a tip with AI Drivers does nothing but takes the Orbs: egg scammed', a.cut === 0 && a.egg === 'scammed' && orbsOf('Ann') === before - 1000 && a.deliveries[0].readyAt === b2.entries[0].readyAt);

section('12. Donate to the Factory');
a = await call('Ann', 'donate', { orbs: 50000 });
check('50,000: 5% off the Shop, egg factorydonor', a.egg === 'factorydonor' && Math.abs(a.factoryPct - 0.05) < 1e-12 && a.factoryPercent === 5 && a.donated === 50000);
a = await call('Ann', 'donate', { orbs: 60000 });
check('110,000 in all: 10% and no more', a.factoryPct === 0.1 && a.donated === 110000);
const b3 = await simBuy('Ann', 'themes', 'comet', 1000);
check('Shop prices come down 10%', b3.price === 900 && b3.entries[0].price === 900);
await refuses(call('Ann', 'donate', { orbs: -5 }), 400, 'a negative donation is refused');

section('13. Instant Orders and Skip delivery');
a = await call('Ann', 'upgrade', { item: 'instant' });
check('Instant Orders: instant, 0 ms', a.instant === true && a.settings.minMs === 0 && a.settings.chosenMs === 0);
const b4 = await simBuy('Ann', 'themes', 'flash', 1000);
check('a purchase lands right away', b4.instant && data('users/Ann').ownedThemes.includes('flash'));
await refuses(call('Ann', 'skip', { on: true }), 403, 'a regular player can\'t switch on Skip delivery');
a = await call('Sam', 'status');
check('staff see the switch', a.canSkip === true && a.skip === false && a.instant === false);
a = await call('Sam', 'skip', { on: true });
check('staff switch Skip on: instant', a.skip === true && a.instant === true);
check('...and their purchases land right away', (await simBuy('Sam', 'themes', 'aurora', 1000, { rank: 1 })).instant && data('users/Sam').ownedThemes.includes('aurora'));
put('users/Sam', { ...data('users/Sam'), sfMode: true });
a = await call('Sam', 'status');
check('in /sfmode: no switch and no skipping', a.canSkip === false && a.skip === false && a.instant === false);
await refuses(call('Sam', 'skip', { on: false }), 403, '...and the switch can\'t be used');
put('users/Sam', { ...data('users/Sam'), sfMode: false });
{
  const withAuth = { ...deps, authorityRank: (env, name, u) => (name === 'Rae' ? 4 : 0) };   // (the router's authorityRank, when it's passed)
  a = await D.deliveryRoute({}, { token: 'Rae', action: 'status' }, withAuth);
  const s = await D.deliveryRoute({}, { token: 'Sam', action: 'status' }, withAuth);
  check('authorityRank, when given, decides the rank', a.canSkip === true && s.canSkip === false);
}

section('14. Transactions Freezer on your own purchases');
// Rae starts fresh: no upgrades, 5:00
put('users/Rae', { ...data('users/Rae'), orbs: 100000 });
const RAE_DEBIT = '4222000000000031';
put(cardPath(RAE_DEBIT), { id: RAE_DEBIT, number: RAE_DEBIT, owner: 'Rae', type: 'debit', balance: 10000 });
await simBuy('Rae', 'themes', 'r1', 300);
await simBuy('Rae', 'nameplates', 'r2', 500, { cardId: RAE_DEBIT });
check('two orders on the way, one with Orbs and one with a card', listOf('Rae').length === 2 && orbsOf('Rae') === 99700 && data(cardPath(RAE_DEBIT)).balance === 9500);
{
  const e = listOf('Rae').find(x => x.item === 'r2');
  check('her profile only has the card\'s last 4 digits', noNumbers('Rae') && e.paid[0].src === 'card' && e.paid[0].last4 === '0031' && e.paid[0].owner === 'Rae');
  check('...the number is kept server-only, with her list', payMap('Rae')[`${e.id}~0`] === RAE_DEBIT && Object.keys(idx('Rae')).length === 0);
  const st = await call('Rae', 'status');
  check('...and her own Delivery tab still gets it, so the freezer can pick that card', st.deliveries.find(x => x.item === 'r2').paid[0].src === RAE_DEBIT && st.deliveries.find(x => x.item === 'r2').paid[0].mine === true);
}
a = await call('Rae', 'freeze', { cards: ['orbs'] });
check('freezing Orbs cancels only the Orbs order and refunds it', a.cancelled === 1 && a.refunded === 300 && orbsOf('Rae') === 100000 && a.deliveries.length === 1 && a.deliveries[0].item === 'r2', a);
check('...and the answer has the Orbs after the refund', a.orbs === 100000);
check('the Basic freezer now cools down for 30 s', a.freezer.readyAt === T + 30000 && a.freezer.absoluteZero === false);
await refuses(call('Rae', 'freeze', { cards: 'all' }), 429, 'a second freeze inside 30 s is refused');
T += 30000;
a = await call('Rae', 'freeze', { cards: [RAE_DEBIT] });
check('after the cooldown, freezing the card cancels its order and puts the money back on it', a.cancelled === 1 && data(cardPath(RAE_DEBIT)).balance === 10000 && listOf('Rae').length === 0 && a.refunds[0].to === 'card' && a.refunds[0].last4 === '0031');
check('...and the kept number is gone with it', Object.keys(payMap('Rae')).length === 0);
T += 30000;
{
  // a number that wasn't kept (an old order): the refund finds her card by its last 4 digits in her wallet
  put('referralCodes/bank_user_Rae', { mainCardId: MAIN.Rae, cardIds: [MAIN.Rae, RAE_DEBIT] });
  await simBuy('Rae', 'nameplates', 'r9', 400, { cardId: RAE_DEBIT });
  put(D.deliveryIndexPath('Rae'), {});
  a = await call('Rae', 'freeze', { cards: 'all' });
  check('a refund with no kept number still goes back on the card (found by its last 4)', a.cancelled === 1 && data(cardPath(RAE_DEBIT)).balance === 10000 && a.refunds[0].to === 'card', a.refunds);
  put('users/Rae', { ...data('users/Rae'), delivery: { ...data('users/Rae').delivery, freezerAt: 0 } });
}
a = await call('Rae', 'freeze', { cards: 'all' });
check('nothing to cancel: nothing used up (no cooldown, no write)', a.cancelled === 0 && a.freezer.readyAt <= T);
await refuses(call('Rae', 'freeze', { cards: ['bogus'] }), 400, 'a freeze with no real card picked is refused');
await refuses(call('Rae', 'freeze', {}), 400, '...and so is one that doesn\'t say which');
await simBuy('Rae', 'themes', 'r3', 300);
put('referralCodes/hack_user_Rae', { protections: { absoluteZero: true } });
a = await call('Rae', 'freeze', { cards: 'all' });
const a2 = await call('Rae', 'status');
check('Absolute Zero: no cooldown', a.cancelled === 1 && a.freezer.absoluteZero === true && a.freezer.readyAt === 0 && a2.freezer.readyAt === 0);
// a credit card's refund pays its debt back down
await simBuy('Ann', 'themes', 'c1', 1000);   // (Ann has Instant Orders now: give her a fresh account state for this)
put('users/Ann', { ...data('users/Ann'), delivery: { ...data('users/Ann').delivery, upgrades: { trucks: true, payRaise: true, aiDrivers: true, instant: false } } });
await simBuy('Ann', 'themes', 'c2', 1000, { cardId: ANN_CREDIT });
check('a credit card purchase adds debt', data(cardPath(ANN_CREDIT)).owed === 900);
a = await call('Ann', 'freeze', { cards: [ANN_CREDIT] });
check('freezing it pays the debt back down (never into Main)', a.cancelled === 1 && data(cardPath(ANN_CREDIT)).owed === 0 && data(cardPath(ANN_CREDIT)).balance === 0);

section('15. Someone using your card: you can stop it');
T += 60000;
const halBefore = orbsOf('Hal'), annDebit = data(cardPath(ANN_DEBIT)).balance;
const h1 = await simBuy('Hal', 'themes', 'galaxy', 2000, { card: { number: ANN_DEBIT, cvv: '123' } });
check('Hal\'s purchase with Ann\'s card is on Hal\'s list, paid from her card', listOf('Hal').length === 1 && listOf('Hal')[0].paid[0].owner === 'Ann' && data(cardPath(ANN_DEBIT)).balance === annDebit - 2000 && orbsOf('Hal') === halBefore);
check('Ann\'s index points at it', Object.values(idx('Ann')).some(r => r.by === 'Hal' && r.id === h1.entries[0].id && r.src === ANN_DEBIT));
a = await call('Ann', 'status');
check('Ann\'s Delivery tab shows it on her card, without saying who', a.onYourCards.length === 1 && a.onYourCards[0].last4 === '0011' && a.onYourCards[0].amount === 2000 && !('to' in a.onYourCards[0]) && !JSON.stringify(a.onYourCards).includes('Hal'));
const hs = await call('Hal', 'status');
check('Hal sees only the last 4 digits of the card he used', hs.deliveries[0].paid[0].src === 'card' && hs.deliveries[0].paid[0].last4 === '0011');
check('...and his profile doesn\'t have her card\'s number either (it\'s kept server-only)', noNumbers('Hal') && Object.values(payMap('Hal')).includes(ANN_DEBIT));
a = await call('Ann', 'freeze', { cards: [ANN_DEBIT] });
check('Ann freezes that card: Hal\'s order is cancelled and her card refunded', a.cancelled === 1 && listOf('Hal').length === 0 && data(cardPath(ANN_DEBIT)).balance === annDebit && a.refunded === 2000, a);
check('...the answer doesn\'t name him', !JSON.stringify(a).includes('Hal'));
check('...and the index record is gone', !Object.values(idx('Ann')).some(r => r.by === 'Hal'));
check('...and so is the number kept with his list', !Object.values(payMap('Hal')).includes(ANN_DEBIT));
T += 600000;
const hs2 = await call('Hal', 'claim');
check('Hal never gets it', hs2.granted.length === 0 && !(data('users/Hal').ownedThemes || []).includes('galaxy'));
// with her Main card (her Orbs)
const annOrbs = orbsOf('Ann');
await simBuy('Hal', 'themes', 'galaxy', 3000, { card: { number: MAIN.Ann, cvv: '123' } });
check('Hal spends Ann\'s Orbs through her Main card', orbsOf('Ann') === annOrbs - 3000);
a = await call('Ann', 'freeze', { cards: ['orbs'] });
check('freezing her Orbs cancels it and gives the Orbs back', a.cancelled === 1 && orbsOf('Ann') === annOrbs && listOf('Hal').length === 0);
// Hal freezing his own order made with her card refunds her, not him
T += 60000;
const annDebit2 = data(cardPath(ANN_DEBIT)).balance, halOrbs2 = orbsOf('Hal');
await simBuy('Hal', 'themes', 'galaxy', 2000, { card: { number: ANN_DEBIT, cvv: '123' } });
a = await call('Hal', 'freeze', { cards: 'all' });
check('Hal cancelling it himself sends the money back to her card, not to him', a.cancelled === 1 && data(cardPath(ANN_DEBIT)).balance === annDebit2 && orbsOf('Hal') === halOrbs2 && a.refunded === 0);
check('...and clears her index', !Object.values(idx('Ann')).some(r => r.by === 'Hal'));

section('16. Wish list gifts');
const gusOrbs = orbsOf('Gus');
const g1 = await simBuy('Gus', 'themes', 'wish1', 1500, { to: 'Rae' });
check('a gift goes on the list of who it\'s for, paid from the buyer\'s Orbs', listOf('Rae').some(e => e.item === 'wish1' && e.from === 'Gus' && e.base === 1500) && orbsOf('Gus') === gusOrbs - 1500);
check('no buffs yet', !(data('users/Gus').buffs) && !(data('users/Rae').buffs));
a = await call('Rae', 'status');
check('Rae sees it coming from Gus, without his card number', a.deliveries.some(e => e.from === 'Gus' && e.paid[0].src === 'card' && e.paid[0].mine === false));
a = await call('Rae', 'freeze', { cards: 'all' });
check('Rae can\'t freeze a gift Gus paid for', a.cancelled === 0 && listOf('Rae').length === 1);
const gs = await call('Gus', 'status');
check('Gus sees his gift on its way to Rae', gs.onYourCards.length === 1 && gs.onYourCards[0].gift === true && gs.onYourCards[0].to === 'Rae' && gs.onYourCards[0].src === 'orbs');
T += 300000;
a = await call('Rae', 'claim');
const rae = data('users/Rae'), gus = data('users/Gus');
check('when it arrives Rae owns it and gets the notice', a.granted.length === 1 && a.granted[0].from === 'Gus' && rae.ownedThemes.includes('wish1') && rae.shopGiftIn.from === 'Gus' && rae.shopGiftIn.id === 'wish1');
check('...and both buffs grow by the full price then', rae.buffs.got === 1500 && rae.buffs.gotGifts === 1 && gus.buffs.given === 1500 && gus.buffs.gifts === 1);
check('...and Gus\'s index record is cleared', Object.keys(idx('Gus')).length === 0);
await simBuy('Gus', 'themes', 'wish2', 2000, { to: 'Rae' });
T += 60000;
a = await call('Gus', 'freeze', { cards: ['orbs'] });
check('Gus can cancel a gift he paid for: refund, and no buffs for it', a.cancelled === 1 && orbsOf('Gus') === gusOrbs - 1500 && listOf('Rae').length === 0 && data('users/Gus').buffs.given === 1500);
check('a gift paid from his Orbs keeps no number anywhere (a Main card is Orbs)', noNumbers('Rae') && noNumbers('Gus') && Object.keys(payMap('Rae')).length === 0);

section('16b. A due gift is handed over by the sender\'s page too');
{
  put('users/Rae', { ...data('users/Rae'), shopGiftIn: null });
  await simBuy('Gus', 'themes', 'wish3', 3000, { to: 'Rae' });
  await simBuy('Hal', 'themes', 'wish4', 100, { to: 'Rae' });
  await simBuy('Rae', 'themes', 'own1', 50);
  const given0 = data('users/Gus').buffs.given, got0 = data('users/Rae').buffs.got;
  a = await call('Gus', 'claim');
  check('nothing moves before it\'s due', listOf('Rae').length === 3 && data('users/Gus').buffs.given === given0);
  T += 300000;
  a = await call('Gus', 'claim');
  let r = data('users/Rae'), g = data('users/Gus');
  check('once it\'s due, Gus\'s page hands it over while Rae is away', r.ownedThemes.includes('wish3') && a.ok && a.granted.length === 0, a);
  check('...and both buffs go up by the full price', g.buffs.given === given0 + 3000 && r.buffs.got === got0 + 3000, [g.buffs, r.buffs]);
  check('...everything else on her list stays there (her own order, and Hal\'s gift)', eq(listOf('Rae').map(e => e.item).sort(), ['own1', 'wish4']) && !r.ownedThemes.includes('wish4') && !r.ownedThemes.includes('own1'), listOf('Rae'));
  check('...she gets the notice, and his index record is gone', r.shopGiftIn.from === 'Gus' && r.shopGiftIn.id === 'wish3' && Object.keys(idx('Gus')).length === 0, r.shopGiftIn);
  a = await call('Gus', 'claim', { sent: ['Rae'] });
  check('asking again changes nothing', data('users/Gus').buffs.given === given0 + 3000 && listOf('Rae').length === 2);
  // a gift that cost nothing (infinite Orbs) has no index record: the sender's page says who it was for
  const hal = data('users/Hal'), rec = idx('Hal');
  for (const k of Object.keys(rec)) delete rec[k];
  a = await call('Hal', 'claim');
  const before = listOf('Rae').length;
  a = await call('Hal', 'claim', { sent: ['Rae', 'Hal', 'NoSuchOne', '../x', 7] });
  r = data('users/Rae');
  check('...without an index record it goes by the names the page sends (bad ones are ignored)', before <= 2 && r.ownedThemes.includes('wish4') && a.ok, listOf('Rae'));
  check('...and the notice keeps the gift before it', r.shopGiftIn.id === 'wish4' && r.shopGiftIn.from === 'Hal' && r.shopGiftIn.more.length === 1 && r.shopGiftIn.more[0].id === 'wish3', r.shopGiftIn);
  a = await call('Rae', 'claim');
  check('her own order still comes to her', a.granted.length === 1 && a.granted[0].item === 'own1' && listOf('Rae').length === 0);
  void hal;
}
const DAY = 86400000, gn = (p, l, t) => D.giftNotice(p, l, t);
check('giftNotice: several at once, newest first', eq(gn(null, [{ from: 'A', cat: 'themes', id: '1' }, { from: 'B', cat: 'fonts', id: '2' }], 5 * DAY), { at: 5 * DAY, from: 'B', cat: 'fonts', id: '2', more: [{ at: 5 * DAY, from: 'A', cat: 'themes', id: '1' }] }));
check('giftNotice: ones from over 3 days ago drop off, and it holds 10', eq(gn({ at: DAY, from: 'A', cat: 'themes', id: '1' }, [{ from: 'B', cat: 'fonts', id: '2' }], 5 * DAY), { at: 5 * DAY, from: 'B', cat: 'fonts', id: '2' })
  && gn({ at: 5 * DAY, from: 'A', cat: 'themes', id: '1', more: Array.from({ length: 20 }, (_, i) => ({ at: 5 * DAY, from: 'C', cat: 'themes', id: 'x' + i })) }, [{ from: 'B', cat: 'fonts', id: '2' }], 5 * DAY + 5).more.length === 9);

section('17. Orders ride together');
put('users/Rae', { ...data('users/Rae'), orbs: 100000 });
{
  const [prof] = await deps.fsGetMany({}, ['users/Rae']);
  const chg = await prepareCardCharge({}, { name: 'Rae' }, prof, prof.data, 800, {});
  const entries = D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'paid1', price: 800 }, { cat: 'nameplates', item: 'free1', price: 0 }], paid: D.deliveryPaidFrom(chg, 'Rae'), now: T, ms: 300000 });
  await fsCommit({}, [D.deliveryAppendWrite({}, deps, 'Rae', prof, entries, [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }]), ...chg.extraWrites]);
  a = await call('Rae', 'tip', { id: entries[1].id, orbs: 1000 });
  check('a tip on one item speeds up its whole order', a.deliveries.length === 2 && a.deliveries.every(e => e.readyAt === T + 270000));
  a = await call('Rae', 'freeze', { cards: ['orbs'] });
  check('freezing cancels the free item that came with it too', a.cancelled === 2 && listOf('Rae').length === 0 && orbsOf('Rae') === 100000 - 1000);
}

section('18. Bundles, badges, limits and retries');
put('users/Gus', { ...data('users/Gus'), ownedBadges: ['old'], ownedThemes: [] });
{
  const items = [...Array.from({ length: 20 }, (_, i) => ({ cat: 'themes', item: 't' + i, price: 10 })), ...Array.from({ length: 10 }, (_, i) => ({ cat: 'badges', item: 'b' + i, price: 10 }))];
  const [prof] = await deps.fsGetMany({}, ['users/Gus']);
  const entries = D.makeDeliveryEntries({ items, paid: [{ src: 'orbs', amount: 300 }], now: T, ms: 60000, bundleName: 'Entire Shop' });
  await fsCommit({}, [D.deliveryAppendWrite({}, deps, 'Gus', prof, entries, [{ fieldPath: 'orbs', increment: enc(-300) }])]);
  check('a big order is one bundle on the list', listOf('Gus').length === 1 && listOf('Gus')[0].count === 30);
  check('its items count as on their way', D.deliveryPending(data('users/Gus'), 'badges', 'b3', SHOP) && D.pendingIdsByField(data('users/Gus'), SHOP).get('ownedThemes').size === 20);
  const st = await call('Gus', 'status');
  check('the page isn\'t sent the whole item list', !('grant' in st.deliveries[0]) && st.deliveries[0].count === 30);
  T += 60000;
  a = await call('Gus', 'claim');
  const g = data('users/Gus');
  check('when it arrives every item is owned', g.ownedThemes.length === 20 && g.ownedBadges.length === 11 && a.granted[0].count === 30);
  check('badges start equippedBadges the first time, like a Shop buy', eq(g.equippedBadges, ['old']));
}
{
  const [prof] = await deps.fsGetMany({}, ['users/Hal']);
  const full = { ...prof, data: { ...prof.data, deliveries: Array.from({ length: 100 }, (_, i) => ({ id: 'dfill' + i, cat: 'themes', item: 'f' + i, at: T, ms: 300000, readyAt: T + 300000 })) } };
  try { D.deliveryAppendWrite({}, deps, 'Hal', full, D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'x', price: 1 }], now: T })); check('101 deliveries are refused', false); }
  catch (e) { check('101 deliveries are refused', e.status === 409, e.message); }
}
{
  const [prof] = await deps.fsGetMany({}, ['users/Hal']);
  const w = D.deliveryAppendWrite({}, deps, 'Hal', prof, D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'hx', price: 1 }], now: T }), [], { holiday: { uses: { d1: T } }, 'bad.path': 1 });
  check('other profile fields can ride in the same write (top-level names only)', eq(w.updateMask.fieldPaths, ['deliveries', 'holiday']) && !!w.update.fields.holiday);
  await fsCommit({}, [w]);
  check('...and land with it', data('users/Hal').holiday.uses.d1 === T && listOf('Hal').some(e => e.item === 'hx'));
  const iw = D.deliveryIndexWrites({}, deps, 'Rae', D.makeDeliveryEntries({ items: [{ cat: 'themes', item: 'q', price: 5 }], paid: [{ src: MAIN.Gus, owner: 'Gus', main: true, amount: 5 }], now: T, from: 'Gus' }));
  check('index keys are quoted field paths', iw.length === 1 && /^tx\.`Rae~d[a-z0-9]+~0`$/.test(iw[0].updateMask.fieldPaths[0]) && iw[0].update.name.endsWith('referralCodes/delivery_tx_Gus'));
}
{
  await simBuy('Rae', 'themes', 'late', 100);
  const [stale] = await deps.fsGetMany({}, ['users/Rae']);
  put('users/Rae', { ...data('users/Rae'), bio: 'changed' });   // (someone else wrote the profile after the read)
  T += 300000;
  const g = await D.grantDueWrites({}, deps, 'Rae', stale, T);
  check('grantDueWrites hands over what\'s due', g.granted.length === 1 && g.writes.length >= 1);
  check('...but its commit refuses a stale read (so nothing is given twice)', (await fsCommit({}, g.writes)) === null && !(data('users/Rae').ownedThemes || []).includes('late'));
  a = await call('Rae', 'claim');
  check('the route reads again and hands it over once', a.granted.length === 1 && data('users/Rae').ownedThemes.filter(x => x === 'late').length === 1);
  a = await call('Rae', 'claim');
  check('...and never again', a.granted.length === 0);
}
{
  const before2 = orbsOf('Inf');
  await simBuy('Inf', 'themes', 'inf1', 5000);
  check('infinite Orbs: the order records nothing paid', listOf('Inf')[0].paid.length === 0 && orbsOf('Inf') === before2);
  a = await call('Inf', 'freeze', { cards: 'all' });
  check('...so a cancel gives nothing back', a.cancelled === 1 && a.refunded === 0 && orbsOf('Inf') === before2);
  check('...and no Orbs number for infinite Orbs', !('orbs' in a));
}
{
  // A kind this server doesn't know (bought on a site with a newer version) waits on the list instead of being lost
  await simBuy('Rae', 'themes', 'known1', 100);
  await simBuy('Rae', 'themes', 'soon1', 100);
  put('users/Rae', { ...data('users/Rae'), deliveries: listOf('Rae').map(e => (JSON.stringify(e).includes('soon1') ? { ...e, cat: 'somethingnew' } : e)) });
  T += 300000;
  a = await call('Rae', 'claim');
  check('a kind the server doesn\'t know stays on the list, the rest arrives', a.granted.length === 1 && data('users/Rae').ownedThemes.includes('known1') && listOf('Rae').length === 1 && listOf('Rae')[0].cat === 'somethingnew');
  put('users/Rae', { ...data('users/Rae'), deliveries: listOf('Rae').map(e => ({ ...e, cat: 'themes' })) });
  a = await call('Rae', 'claim');
  check('...and arrives once the server knows it', a.granted.length === 1 && data('users/Rae').ownedThemes.includes('soon1') && listOf('Rae').length === 0);
}

console.log(`\n${pass} passed, ${failed} failed (${commits} commits)`);
process.exit(failed ? 1 : 0);
