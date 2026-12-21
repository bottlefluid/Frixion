// Holiday Items and Events (request #128, v4.86): the server half of the Shop's holiday tab. Everything is decided here:
// which deals there are (holiday-data.js makes them from a fixed seed, the same ones the page makes), what each costs
// this player, each deal's cooldown, the upgrades, and the winter Shop while the event is on.
//   POST /api/admin/holiday { token, action, ... }
//     status                            the event, the deals (what each costs you now, when you can use it again), the
//                                       upgrades and the winter Shop
//     buy_deal { id, card, cardId }     uses a deal: buys the items in it you don't have yet, at the deal's price
//     buy_winter { id, card, cardId }   buys one winter Shop item
//     upgrade { item, card, cardId }    'more' | 'better' | 'quicker' (one-time, permanent, never delivered; sold only
//                                       while the event is on, since without deals they'd do nothing)
// Every answer is the status ({ ok, now, event, daily, weekly, upgrades, winter, ... }, see holidayStatus). Buys add
// { bought, price, fee, feePct, totalCharged, cashback, orbs, paidWith } and, when the items come later,
// deliveries: [{ id, order, cat, item, name, readyAt, ms }] (frixion-delivery.js's deliveryShown, like the Shop's buy
// answers); upgrade adds { upgraded }.
// Deal and winter items are Shop items: after the deal, the Blessing of Giving (frixion-buffs.js) and then the
// Factory's discount (frixion-delivery.js) come off, and they're delivered like everything bought in the Shop (or
// right away with Instant Orders or staff's Skip delivery). A cashback deal's Orbs go back to whatever paid, in the same
// charge (prepareCardCharge's payout), so a Transactions Freezer refund only returns what was really taken, and Orbs
// never move off a card onto your own balance. users/{name}.holiday = { upgrades: { more, better, quicker },
// uses: { <dealId>: lastUseAt } } is written only here (the SQL keeps it server-only); uses only keeps this period's.
import {
  HOLIDAY_EVENT, HOLIDAY_UPGRADES, WINTER_ITEMS, DEAL_ID, holidayEventOn, normHoliday, periodKey, periodEnd, dealsFor,
  findDeal, dealKindOf, dealCooldownMs, dealQuote, winterItemById,
} from '../../holiday-data.js';
import { shopDiscountPct, discounted } from './frixion-buffs.js';
import {
  applyFactory, factoryPct, isInstant, deliveryMsFor, makeDeliveryEntries, deliveryAppendWrite, deliveryPaidFrom,
  deliveryIndexWrites, pendingIdsByField, deliveryShown,
} from './frixion-delivery.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
// [[path]].js's SHOP gives each category's owned list; this is the same, for when deps don't carry it
const OWNED_FIELD = {
  decorations: 'ownedDecorations', masks: 'ownedDecorations', nameplates: 'ownedNameplates', profile_effects: 'ownedProfileEffects',
  profile_frames: 'ownedProfileFrames', badges: 'ownedBadges', themes: 'ownedThemes', banners: 'ownedBanners', music: 'ownedMusic',
  pings: 'ownedPings', fonts: 'ownedFonts',
};
const ownedFieldOf = (deps, cat) => (deps && deps.SHOP && own(deps.SHOP, cat) && Array.isArray(deps.SHOP[cat]) ? deps.SHOP[cat][0] : OWNED_FIELD[cat]) || null;
const SHOP_FIELDS = Object.fromEntries(Object.entries(OWNED_FIELD).map(([c, f]) => [c, [f]]));
const shopOf = deps => (deps && deps.SHOP && typeof deps.SHOP === 'object' ? deps.SHOP : SHOP_FIELDS);
const listOf = (u, f) => (f && u && Array.isArray(u[f]) ? u[f] : []);
const isInf = (deps, u) => (deps && typeof deps.infinite === 'function' ? !!deps.infinite(u) : !!u && (u.infOrbs === true || Number(u.orbs) === Infinity));
const rankFor = (deps, u) => (deps && typeof deps.rankOf === 'function' ? deps.rankOf(u) : u.owner === true ? 3 : u.coowner === true ? 2 : u.op === true ? 1 : 0);
const waitText = ms => {
  const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
  const part = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return h ? (r ? `${part(h, 'hour')} ${part(r, 'minute')}` : part(h, 'hour')) : part(m, 'minute');
};

// Whether this player has an item: owned, or bought and still on its way (a delivery not granted yet, bundles like Buy
// Entire Shop included), so nothing is sold to them twice. Masks and decorations share one owned list, so they're
// compared by it.
function pendingOf(u, deps) {
  const by = pendingIdsByField(u, shopOf(deps));
  return i => {
    const f = ownedFieldOf(deps, i.cat), s = f ? by.get(f) : null;
    return !!(s && s.has(i.id));
  };
}
function haveOf(u, deps) {
  const coming = pendingOf(u, deps);
  return i => listOf(u, ownedFieldOf(deps, i.cat)).includes(i.id) || coming(i);
}
// A deal item's live price: winter items their own price while the event is on; regular Shop items the price in
// shopPrices/builtin (so staff price edits count), or the catalog's when that list hasn't been saved for the category
// yet. null when it isn't for sale.
export function livePrice(item, builtin, now = Date.now()) {
  const w = winterItemById(item && item.id);
  if (w && w.cat === item.cat) return holidayEventOn(now) ? w.price : null;
  const p = builtin && builtin.data && builtin.data.p, list = p && typeof p === 'object' ? p[item.cat] : null;
  if (!list || typeof list !== 'object') return Number.isInteger(item.price) && item.price >= 0 ? item.price : null;
  if (!own(list, item.id) || list[item.id] == null || list[item.id] === '') return null;
  const v = Number(list[item.id]);
  return Number.isInteger(v) && v >= 0 ? v : null;
}
// The player's own discounts on a price: the Blessing of Giving, then the Factory's (never more than the price)
const adjustOf = u => price => {
  const p = Math.max(0, Math.floor(Number(price) || 0));
  const v = Math.floor(Number(applyFactory(discounted(p, shopDiscountPct(u)), u)));
  return Number.isFinite(v) ? Math.max(0, Math.min(p, v)) : p;
};
// uses: only this period's deals (older ones can't come back)
function pruneUses(uses, now) {
  const d = periodKey('daily', now) + '-', w = periodKey('weekly', now) + '-', out = {};
  for (const [k, v] of Object.entries(uses || {})) if (k.startsWith(d) || k.startsWith(w)) out[k] = v;
  return out;
}

// Everything the tab shows, for this player right now.
//   { ok, now, event: { id, name, endsAt, on }, daily: [deal], weekly: [deal], periods: { daily|weekly: { key, endsAt } },
//     cooldowns: { daily, weekly } (ms), upgrades: { more|better|quicker: { id, name, cost, text, owned } },
//     discounts: { giving, factory } (% off, the Blessing of Giving's and the Factory's),
//     winter: [winter item + { owned, coming, full, price }] }
// deal = holiday-data.js's deal + { items: [{ cat, id, name, price (live), owned, coming }], readyAt (0 = usable now),
//   price (what you'd pay now, after your discounts; null when ok is false), full (the items' full prices), cashback
//   (Orbs back), ok, note (why not, when ok is false), ownedAll }.
export function holidayStatus(u, builtin, now, deps) {
  const h = normHoliday(u && u.holiday), up = h.upgrades, on = holidayEventOn(now);
  const have = haveOf(u, deps), coming = pendingOf(u, deps), adjust = adjustOf(u);
  const deals = kind => (on ? dealsFor(kind, now, up) : []).map(d => {
    const q = dealQuote(d, { priceOf: i => livePrice(i, builtin, now), owns: have, adjust });
    const last = Number(h.uses[d.id]) || 0, ready = last ? last + dealCooldownMs(kind, up) : 0;
    return {
      ...d,
      items: q.items.map(i => ({ cat: i.cat, id: i.id, name: i.name, price: i.price, owned: i.owned, coming: coming(i) })),
      readyAt: ready > now ? ready : 0, price: q.ok ? q.final : null, full: q.full, cashback: q.cashback, ok: q.ok, note: q.note, ownedAll: q.ownedAll,
    };
  });
  return {
    ok: true, now,
    event: { ...HOLIDAY_EVENT, on },
    daily: deals('daily'), weekly: deals('weekly'),
    periods: { daily: { key: periodKey('daily', now), endsAt: periodEnd('daily', now) }, weekly: { key: periodKey('weekly', now), endsAt: periodEnd('weekly', now) } },
    cooldowns: { daily: dealCooldownMs('daily', up), weekly: dealCooldownMs('weekly', up) },
    upgrades: Object.fromEntries(Object.entries(HOLIDAY_UPGRADES).map(([id, x]) => [id, { id, ...x, owned: up[id] === true }])),
    discounts: { giving: shopDiscountPct(u), factory: Math.round((Number(factoryPct(u)) || 0) * 1000) / 10 },
    winter: WINTER_ITEMS.map(it => ({ ...it, owned: have(it), coming: coming(it), full: it.price, price: on ? adjust(it.price) : null })),
  };
}

// ---------- writes ----------
const userWrite = (name, fields, tf, pre) => (Object.keys(fields).length
  ? { update: { name, fields }, updateMask: { fieldPaths: Object.keys(fields) }, ...(tf.length ? { updateTransforms: tf } : {}), currentDocument: pre }
  : { transform: { document: name, fieldTransforms: tf }, currentDocument: pre });
// Our fields and transforms (Orbs first, so orbsAfter() reads them) folded into the delivery's write on the same
// profile: one write, one precondition.
function mergeUserWrite(raw, name, fields, tf, pre, fail) {
  const base = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
  if (base && base.update && base.updateMask && base.update.name === name) {
    const paths = [...(base.updateMask.fieldPaths || [])];
    for (const k of Object.keys(fields)) if (!paths.includes(k)) paths.push(k);
    const all = [...tf, ...(base.updateTransforms || [])];
    return { update: { name, fields: { ...(base.update.fields || {}), ...fields } }, updateMask: { fieldPaths: paths }, ...(all.length ? { updateTransforms: all } : {}), currentDocument: pre };
  }
  if (base && base.transform && base.transform.document === name) return userWrite(name, fields, [...tf, ...(base.transform.fieldTransforms || [])], pre);
  return fail(500, 'Could not save that.');
}

// Charges for these items and gives them (now, or as deliveries) in one commit on the buyer's profile, plus whatever
// the charge writes (a card, the wallet's history). items: [{ cat, id, name, share }] (share: the item's part of the
// deal's price, which splits a refund). null when something changed since prof was read (try again).
async function commitPurchase(env, deps, me, prof, u, { items, final, cashback = 0, label, card, cardId, holiday = null, now }) {
  const { fsCommit, docName, enc, encAny, prepareCardCharge, fail } = deps;
  const payout = cashback > 0 && final > 0 && !isInf(deps, u) ? Math.min(final, Math.floor(cashback)) : 0;
  const chg = await prepareCardCharge(env, me, prof, u, final, { card, cardId, label, applyFee: true, ...(payout ? { payout } : {}) });
  // What really left the payer, and from where, so a freezer refund gives back no more than that. Paying with your own
  // Orbs, the charge's selfMainDelta already has the Orbs back in it; on a card, totalCharged doesn't, so take them off.
  const paid = deliveryPaidFrom(chg, me.name, { less: chg.isSelfMain ? 0 : payout });
  const instant = !!isInstant(u, rankFor(deps, u));
  const name = docName(env, `users/${me.name}`), pre = { updateTime: prof.updateTime };
  const fields = {}, tf = [];
  if (chg.selfMainDelta) tf.push({ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) });
  if (holiday) fields.holiday = encAny(holiday);
  let entries = [], write, index = [];
  if (instant) {
    const byField = {};
    for (const i of items) { const f = ownedFieldOf(deps, i.cat); if (f) (byField[f] = byField[f] || []).push(i.id); }
    for (const [f, ids] of Object.entries(byField)) tf.push({ fieldPath: f, appendMissingElements: { values: ids.map(x => enc(x)) } });
    if (byField.ownedBadges && !Array.isArray(u.equippedBadges)) fields.equippedBadges = encAny(listOf(u, 'ownedBadges'));   // (as the Shop's buy does)
    write = userWrite(name, fields, tf, pre);
  } else {
    entries = makeDeliveryEntries({ items: items.map(i => ({ cat: i.cat, item: i.id, name: i.name, price: Math.max(0, Math.floor(Number(i.share) || 0)) })), paid, now, ms: deliveryMsFor(u) });
    write = mergeUserWrite(await deliveryAppendWrite(env, deps, me.name, prof, entries), name, fields, tf, pre, fail);
    index = deliveryIndexWrites(env, deps, me.name, entries) || [];   // (someone else's card paid: their freezer can find it)
  }
  const done = await fsCommit(env, [write, ...(chg.extraWrites || []), ...index]);
  return done ? { done, chg, entries: entries || [], instant, payout } : null;
}
// The profile as it is after a purchase, for the status in the answer
function afterBuy(u, deps, { items, entries, instant, holiday }) {
  const n = { ...u, ...(holiday ? { holiday } : {}) };
  if (instant) for (const i of items) { const f = ownedFieldOf(deps, i.cat); if (f && !listOf(n, f).includes(i.id)) n[f] = [...listOf(n, f), i.id]; }
  else n.deliveries = [...(Array.isArray(u.deliveries) ? u.deliveries : []), ...entries];
  return n;
}
function boughtAnswer(deps, u, r, items, final) {
  const { chg, done, entries, payout } = r;
  return {
    bought: items.map(({ cat, id, name }) => ({ cat, id, name })),
    price: final, fee: chg.fee || 0, feePct: chg.feePct || 0, totalCharged: chg.totalCharged || final, cashback: payout,
    orbs: chg.selfMainDelta ? deps.orbsAfter(done, 0) : (Number(u.orbs) || 0), paidWith: chg.paidWith || null,
    ...(entries.length ? { deliveries: deliveryShown(entries) } : {}),
  };
}

export async function holidayRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, enc, encAny, fail, slowDown, prepareCardCharge, orbsAfter } = deps;
  const b = body && typeof body === 'object' ? body : {};
  const me = await caller(env, b.token);
  const action = String(b.action || 'status');
  const read = () => fsGetMany(env, [`users/${me.name}`, 'shopPrices/builtin']);
  const card = b.card, cardId = b.cardId;

  if (action === 'status') {
    slowDown('holiday:' + me.name, 30);
    const now = Date.now(), [prof, builtin] = await read();
    return holidayStatus(mine(prof, me), builtin, now, deps);
  }

  if (action === 'buy_deal') {
    const id = String(b.id || '');
    if (!DEAL_ID.test(id)) fail(404, 'That deal is gone. Check the new ones.');
    slowDown('buy:' + me.name, 60);
    for (let t = 0; t < 5; t++) {
      const now = Date.now();
      if (!holidayEventOn(now)) fail(410, 'The holiday event is over.');
      const [prof, builtin] = await read();
      const u = mine(prof, me), h = normHoliday(u.holiday), kind = dealKindOf(id);
      const deal = findDeal(id, now, h.upgrades);
      if (!deal) fail(404, 'That deal is gone. Check the new ones.');
      const last = Number(h.uses[id]) || 0, readyAt = last ? last + dealCooldownMs(kind, h.upgrades) : 0;
      if (readyAt > now) fail(409, `You can use this deal again in ${waitText(readyAt - now)}.`, { readyAt });
      const q = dealQuote(deal, { priceOf: i => livePrice(i, builtin, now), owns: haveOf(u, deps), adjust: adjustOf(u) });
      if (!q.ok) fail(409, q.note || 'That deal won\'t work for you right now.');
      const items = q.buy.map(i => ({ cat: i.cat, id: i.id, name: i.name, share: i.price }));
      const holiday = { upgrades: h.upgrades, uses: { ...pruneUses(h.uses, now), [id]: now } };
      const r = await commitPurchase(env, deps, me, prof, u, { items, final: q.final, cashback: q.cashback, label: 'Holiday Deal', card, cardId, holiday, now });
      if (!r) continue;
      return { ...holidayStatus(afterBuy(u, deps, { items, entries: r.entries, instant: r.instant, holiday }), builtin, now, deps), ...boughtAnswer(deps, u, r, items, q.final), deal: id };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'buy_winter') {
    const it = winterItemById(String(b.id || ''));
    if (!it) fail(404, 'That isn\'t in the winter Shop.');
    slowDown('buy:' + me.name, 60);
    for (let t = 0; t < 5; t++) {
      const now = Date.now();
      if (!holidayEventOn(now)) fail(410, 'The winter Shop is closed. The event is over.');
      const [prof, builtin] = await read();
      const u = mine(prof, me);
      if (listOf(u, ownedFieldOf(deps, it.cat)).includes(it.id)) fail(409, 'You already own this.');
      if (pendingOf(u, deps)(it)) fail(409, 'That one\'s already on its way.');
      const final = adjustOf(u)(it.price), items = [{ cat: it.cat, id: it.id, name: it.name, share: it.price }];
      const r = await commitPurchase(env, deps, me, prof, u, { items, final, label: 'Winter Shop Purchase', card, cardId, now });
      if (!r) continue;
      return { ...holidayStatus(afterBuy(u, deps, { items, entries: r.entries, instant: r.instant }), builtin, now, deps), ...boughtAnswer(deps, u, r, items, final) };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'upgrade') {
    const item = String(b.item || '');
    if (!own(HOLIDAY_UPGRADES, item)) fail(404, 'That upgrade doesn\'t exist.');
    slowDown('buy:' + me.name, 60);
    const cost = HOLIDAY_UPGRADES[item].cost;
    for (let t = 0; t < 5; t++) {
      const now = Date.now();
      if (!holidayEventOn(now)) fail(410, 'The holiday event is over, so there are no deals to upgrade.');   // (no paying for nothing)
      const [prof, builtin] = await read();
      const u = mine(prof, me), h = normHoliday(u.holiday);
      if (h.upgrades[item]) fail(409, 'You already have that upgrade.');
      const chg = await prepareCardCharge(env, me, prof, u, cost, { card, cardId, label: 'Holiday Upgrade', applyFee: true });
      const holiday = { upgrades: { ...h.upgrades, [item]: true }, uses: pruneUses(h.uses, now) };
      const write = userWrite(docName(env, `users/${me.name}`), { holiday: encAny(holiday) },
        chg.selfMainDelta ? [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] : [], { updateTime: prof.updateTime });
      const done = await fsCommit(env, [write, ...(chg.extraWrites || [])]);
      if (!done) continue;
      return {
        ...holidayStatus({ ...u, holiday }, builtin, now, deps), upgraded: item,
        price: cost, fee: chg.fee || 0, feePct: chg.feePct || 0, totalCharged: chg.totalCharged || cost,
        orbs: chg.selfMainDelta ? orbsAfter(done, 0) : (Number(u.orbs) || 0), paidWith: chg.paidWith || null,
      };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  fail(400, 'Unknown holiday action.');
}
