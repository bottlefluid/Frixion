// Tests for the Shop's event tab (request #128, v4.86; Christmas, the Ball Drop and New Years since 2026-12-21, whose own
// parts are tested in t-season.mjs): holiday-data.js (the deals, made the same way on the
// server and the page) and functions/_lib/frixion-holiday.js (the route, with a small in-memory database standing in
// for Supabase). Plain node, no database needed:
//   node supabase/tests/t-holiday.mjs
// HOLIDAY_ROOT=file:///<folder>/ runs it against another copy of the repo's files (it needs holiday-data.js and
// functions/_lib/ there).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.HOLIDAY_ROOT || new URL('../../', import.meta.url).href;
const H = await import(new URL('holiday-data.js', ROOT).href);
const { dealsFor, dealQuote, periodKey, periodStart, periodEnd, dealCooldownMs, dealCount, findDeal, holidayEventOn,
  WINTER_ITEMS, DEAL_CATALOG, DEAL_RULES, HOLIDAY_UPGRADES, EVENTS, limitedShop, DEAL_ID, pctOff, normHoliday } = H;

let passed = 0, failed = 0, skipped = 0;
const section = s => console.log('\n' + s);
const ok = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok    ' + name); } else { failed++; console.log('  FAIL  ' + name + (extra ? '  ' + extra : '')); }
};
const skip = name => { skipped++; console.log('  skip  ' + name); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const DAY = 86400000, HOUR = 3600000;
const T0 = Date.UTC(2026, 11, 21, 15, 0);   // a Monday, during the event
const UPS = [{}, { more: true }, { better: true }, { quicker: true }, { more: true, better: true }, { more: true, better: true, quicker: true }];
const sig = ds => ds.map(d => d.type + ':' + d.items.map(i => i.cat + '/' + i.id).join(',')).join('|');
// how good a deal is: the share of the full price it saves (cashback: the share paid back)
const value = d => { const q = dealQuote(d); return d.type === 'cashback' ? q.cashback / q.full : 1 - q.price / q.full; };
const avg = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);

section('1. Periods and the event');
ok('a day runs midnight to midnight UTC', periodKey('daily', Date.UTC(2026, 11, 21, 23, 59)) === 'd20261221' && periodKey('daily', Date.UTC(2026, 11, 22)) === 'd20261222');
ok('a week starts on Monday (UTC)', periodKey('weekly', Date.UTC(2026, 11, 26, 23, 59)) === 'w20261221' && periodKey('weekly', Date.UTC(2027, 0, 10, 23, 59)) === 'w20270104n' && periodKey('weekly', Date.UTC(2027, 0, 11)) === 'w20270111n');
ok('...and ends 7 days later, or with the event if that comes first', periodEnd('weekly', Date.UTC(2027, 0, 5)) === Date.UTC(2027, 0, 11) && periodEnd('weekly', T0) === EVENTS[0].endsAt && periodStart('weekly', Date.UTC(2026, 11, 24)) === Date.UTC(2026, 11, 21));
ok('the day\'s end', periodEnd('daily', T0) === Date.UTC(2026, 11, 22));
ok('Christmas, the Ball Drop and New Years run back to back until January 15, 2027 (Eastern midnights)', holidayEventOn(Date.UTC(2027, 0, 15, 4, 59)) && !holidayEventOn(Date.UTC(2027, 0, 15, 5))
  && EVENTS.map(e => e.id).join() === 'christmas,balldrop,newyears' && EVENTS[0].endsAt === EVENTS[1].from && EVENTS[1].endsAt === EVENTS[2].from && EVENTS[2].endsAt === Date.UTC(2027, 0, 15, 5));

section('2. Same deals for the same period, new ones the next');
ok('daily deals are the same all day', same(dealsFor('daily', Date.UTC(2026, 11, 21, 0, 1)), dealsFor('daily', Date.UTC(2026, 11, 21, 23, 58))));
ok('weekly deals are the same all week', same(dealsFor('weekly', Date.UTC(2026, 11, 21, 0, 1)), dealsFor('weekly', Date.UTC(2026, 11, 26, 23, 58))));
ok('...with any upgrades too', UPS.every(up => same(dealsFor('daily', T0, up), dealsFor('daily', T0 + 5 * HOUR, up)) && same(dealsFor('weekly', T0, up), dealsFor('weekly', T0 + 3 * DAY, up))));
{
  let diffDays = 0;
  for (let k = 0; k < 24; k++) if (sig(dealsFor('daily', T0 + k * DAY)) !== sig(dealsFor('daily', T0 + (k + 1) * DAY))) diffDays++;
  const weeks = [T0, Date.UTC(2027, 0, 1, 12), Date.UTC(2027, 0, 4, 12), Date.UTC(2027, 0, 11, 12)].map(at => sig(dealsFor('weekly', at)));
  ok('the next day brings different deals (every day until January 14)', diffDays === 24, `${diffDays}/24`);
  ok('every week of Christmas and New Years brings different deals', weeks.every(Boolean) && new Set(weeks).size === 4);
  ok('the Ball Drop only has daily deals, and nothing after January 15', !dealsFor('weekly', Date.UTC(2026, 11, 29)).length && dealsFor('daily', Date.UTC(2026, 11, 29)).length === 3
    && !dealsFor('daily', Date.UTC(2027, 0, 16)).length && !dealsFor('weekly', Date.UTC(2027, 0, 16)).length);
}
{
  const ds = dealsFor('daily', T0, { more: true }), ws = dealsFor('weekly', T0, { more: true });
  ok('deal ids are unique and name their period', new Set([...ds, ...ws].map(d => d.id)).size === 12 && ds.every(d => d.id.startsWith('d20261221-') && DEAL_ID.test(d.id)) && ws.every(d => d.id.startsWith('w20261221-')));
  ok('findDeal finds them by id', [...ds, ...ws].every(d => same(findDeal(d.id, T0, { more: true }), d)));
  ok('...but not yesterday\'s or junk', findDeal('d20261220-0', T0) === null && findDeal('x', T0) === null && findDeal('d20261221-9', T0) === null);
  let noRepeat = true;
  for (let k = 0; k < 120; k++) for (const kind of ['daily', 'weekly']) {
    const keys = dealsFor(kind, T0 + k * DAY, { more: true }).flatMap(d => d.items.map(i => i.cat + ':' + i.id));
    if (new Set(keys).size !== keys.length) noRepeat = false;
  }
  ok('an item shows up in at most one deal of a set', noRepeat);
}

section('3. Upgrades');
ok('3 daily and 3 weekly deals', dealsFor('daily', T0).length === 3 && dealsFor('weekly', T0).length === 3 && dealCount('daily', {}) === 3);
ok('More Deals: 6 and 6', dealsFor('daily', T0, { more: true }).length === 6 && dealsFor('weekly', T0, { more: true }).length === 6);
{
  let keeps = true;
  for (let k = 0; k < 60; k++) for (const kind of ['daily', 'weekly']) for (const better of [false, true]) {
    if (!same(dealsFor(kind, T0 + k * DAY, { better }), dealsFor(kind, T0 + k * DAY, { more: true, better }).slice(0, 3))) keeps = false;
  }
  ok('...and the first 3 stay the same', keeps);
}
ok('cooldowns: an hour (daily) and a day (weekly)', dealCooldownMs('daily', {}) === HOUR && dealCooldownMs('weekly', {}) === 24 * HOUR);
ok('Quicker Deals: 30 minutes and 12 hours', dealCooldownMs('daily', { quicker: true }) === 30 * 60000 && dealCooldownMs('weekly', { quicker: true }) === 12 * HOUR);
{
  let sameItems = true, stronger = true, freeMore = 0, freeBase = 0;
  for (let k = 0; k < 200; k++) for (const kind of ['daily', 'weekly']) {
    const a = dealsFor(kind, T0 + k * DAY, { more: true }), b = dealsFor(kind, T0 + k * DAY, { more: true, better: true });
    a.forEach((d, n) => {
      const e = b[n];
      if (!e || e.id !== d.id || sig([d]).split(':')[1] !== sig([e]).split(':')[1]) sameItems = false;
      if (e.type !== d.type && !(d.type === 'pct' && e.type === 'free')) sameItems = false;
      if (d.type === 'free') freeBase++;
      if (e.type === 'free') freeMore++;
      if (value(e) + 1e-9 < value(d)) stronger = false;
    });
  }
  ok('Better Deals keeps each deal\'s items', sameItems);
  ok('...and never makes one worse', stronger);
  ok('...and free items come up more', freeMore > freeBase * 1.4, `${freeBase} -> ${freeMore}`);
  const v = (kind, up) => avg(Array.from({ length: 365 }, (_, k) => dealsFor(kind, T0 + k * DAY, { more: true, ...up }).map(value)).flat());
  const dBase = v('daily', {}), dBetter = v('daily', { better: true }), wBase = v('weekly', {}), wBetter = v('weekly', { better: true });
  ok('Better Deals are much better: daily', dBetter >= dBase * 1.8, `${(dBase * 100).toFixed(1)}% -> ${(dBetter * 100).toFixed(1)}%`);
  ok('...and weekly', wBetter >= wBase * 1.4, `${(wBase * 100).toFixed(1)}% -> ${(wBetter * 100).toFixed(1)}%`);
  ok('weekly deals beat daily ones on average', wBase > dBase * 1.6, `${(dBase * 100).toFixed(1)}% vs ${(wBase * 100).toFixed(1)}%`);
}

section('4. Weekly deals are always the stronger kind');
{
  const { RANGES, BOGO, FREE_CAP, BUNDLE } = DEAL_RULES;
  ok('% off: weekly\'s smallest beats daily\'s biggest', RANGES.pct.weekly[0][0] > RANGES.pct.daily[0][1] && RANGES.pct.weekly[1][0] > RANGES.pct.daily[1][1]);
  ok('combos: weekly\'s second item is cheaper', RANGES.combo.weekly[0][0] > RANGES.combo.daily[0][1] && RANGES.combo.weekly[1][0] >= RANGES.combo.daily[1][1]);
  ok('Orbs back: more back weekly', RANGES.cashback.weekly[0][0] > RANGES.cashback.daily[0][1] && RANGES.cashback.weekly[1][0] > RANGES.cashback.daily[1][1]);
  ok('buy N get M: more free weekly', BOGO.weekly[0][1] > BOGO.daily[0][1] && BOGO.weekly[1][1] > BOGO.daily[1][1]);
  ok('free items: pricier weekly', FREE_CAP.weekly > FREE_CAP.daily && BUNDLE.weekly >= BUNDLE.daily);
  const seen = { daily: {}, weekly: {} };
  for (let k = 0; k < 365; k++) for (const kind of ['daily', 'weekly']) for (const better of [false, true]) {
    for (const d of dealsFor(kind, T0 + k * DAY, { more: true, better })) {
      const s = (seen[kind][d.type + better] = seen[kind][d.type + better] || []);
      s.push(d.type === 'bogo' ? d.get : d.type === 'free' ? d.items[0].price : d.pct);
    }
  }
  const lo = (k, t) => Math.min(...seen[k][t]), hi = (k, t) => Math.max(...seen[k][t]);
  ok('real deals: weekly % off always beats daily', lo('weekly', 'pctfalse') > hi('daily', 'pctfalse') && lo('weekly', 'pcttrue') > hi('daily', 'pcttrue'));
  ok('real deals: weekly Orbs back always beats daily', lo('weekly', 'cashbackfalse') > hi('daily', 'cashbackfalse'));
  ok('every kind of deal shows up', ['pct', 'combo', 'bogo', 'cashback', 'free'].every(t => seen.daily[t + 'false'] && seen.weekly[t + 'false']));
}

section('5. Deal price math');
{
  const it = (id, price, cat = 'themes') => ({ cat, id, name: id, price });
  const q1 = dealQuote({ type: 'pct', pct: 25, items: [it('a', 1000)] });
  ok('25% off 1,000 is 750', q1.ok && q1.price === 750 && q1.final === 750 && q1.full === 1000);
  const q2 = dealQuote({ type: 'pct', pct: 25, items: [it('a', 1000)] }, { adjust: p => p - Math.floor(p / 10) });
  ok('...675 after a 10% discount of your own', q2.final === 675 && q2.price === 750);
  ok('% off rounds like the Shop (whole Orbs)', pctOff(999, 15) === 850 && pctOff(150, 33) === 101 && pctOff(-5, 10) === 0 && pctOff(100, 150) === 0);
  ok('free is free', dealQuote({ type: 'free', pct: 100, items: [it('a', 2500)] }).final === 0);
  const combo = { type: 'combo', pct: 50, items: [it('a', 1000), it('b', 600)] };
  ok('buy A, get B 50% off: 1,000 + 300', dealQuote(combo).price === 1300);
  ok('...not when you have A already', !dealQuote(combo, { owns: i => i.id === 'a' }).ok);
  ok('...or B', !dealQuote(combo, { owns: i => i.id === 'b' }).ok);
  const bogo = { type: 'bogo', buy: 3, get: 1, items: [it('a', 300), it('b', 100), it('c', 400), it('d', 200)] };
  ok('buy 3 get 1: the cheapest is free', dealQuote(bogo).price === 900 && dealQuote(bogo).buy.find(i => i.id === 'b').price === 0);
  ok('buy 2 get 2: the 2 cheapest', dealQuote({ ...bogo, buy: 2, get: 2 }).price === 700);
  ok('...with one already yours, buy 2 get 2 frees just 1', dealQuote({ ...bogo, buy: 2, get: 2 }, { owns: i => i.id === 'c' }).price === 500);
  ok('...and buy 3 get 1 won\'t work any more', !dealQuote(bogo, { owns: i => i.id === 'c' }).ok);
  const cb = { type: 'cashback', pct: 25, min: 2100, items: [it('a', 1000), it('b', 2000)] };
  const q3 = dealQuote(cb);
  ok('25% back on 3,000 is 750', q3.ok && q3.final === 3000 && q3.cashback === 750);
  const q4 = dealQuote(cb, { adjust: p => Math.floor(p * 0.81) });
  ok('...back on what you paid after your discounts', q4.ok && q4.final === 2430 && q4.cashback === 607);
  const q5 = dealQuote(cb, { owns: i => i.id === 'b' });
  ok('...none under the minimum (the deal can\'t be used)', !q5.ok && q5.cashback === 0 && /2,100/.test(q5.note));
  ok('things you have are left out', dealQuote({ type: 'pct', pct: 10, items: [it('a', 100), it('b', 100)] }, { owns: i => i.id === 'a' }).buy.length === 1);
  ok('all of it yours: nothing to buy', dealQuote({ type: 'pct', pct: 10, items: [it('a', 100)] }, { owns: () => true }).ownedAll);
  ok('not for sale: can\'t be used', !dealQuote({ type: 'pct', pct: 10, items: [it('a', 100)] }, { priceOf: () => null }).ok);
  ok('a discount can\'t raise the price', dealQuote({ type: 'pct', pct: 10, items: [it('a', 100)] }, { adjust: p => p * 5 }).final === 90);
  // every deal for a year, with every upgrade, random things owned and all sorts of discounts
  let bad = 0, n = 0, R = 12345;
  const rnd = () => ((R = (Math.imul(R, 1103515245) + 12345) >>> 0) / 4294967296);
  const adjusts = [p => p, p => p - Math.floor(p * 0.1), p => Math.floor(p * 0.81), () => 0, p => Math.floor(p * rnd()), p => -p, () => NaN];
  for (let k = 0; k < 365; k++) for (const kind of ['daily', 'weekly']) for (const up of UPS) for (const d of dealsFor(kind, T0 + k * DAY, up)) {
    const owned = new Set(d.items.filter(() => rnd() < 0.25).map(i => i.id));
    for (const adjust of adjusts) {
      const q = dealQuote(d, { owns: i => owned.has(i.id), adjust });
      n++;
      const ints = [q.final, q.price, q.full, q.cashback].every(Number.isInteger);
      if (!ints || q.final < 0 || q.price < 0 || q.cashback < 0 || q.final > q.price || q.price > q.full || q.cashback > q.final || (q.ok && q.buy.some(i => i.price < 0 || i.price > i.full))) bad++;
    }
  }
  ok(`never a negative price, a payout over the cost, or a price over full (${n.toLocaleString()} quotes)`, bad === 0, `${bad} bad`);
  let minOk = true;
  for (let k = 0; k < 365; k++) for (const kind of ['daily', 'weekly']) for (const d of dealsFor(kind, T0 + k * DAY, { more: true })) {
    if (d.type !== 'cashback') continue;
    const q = dealQuote(d, { adjust: p => { const a = p - Math.floor(p * 10 / 100); return a - Math.floor(a * 0.1); } });
    if (!q.ok || d.min > q.full * 0.7) minOk = false;
  }
  ok('a whole cashback bundle still gets Orbs back after the biggest discounts', minOk);
}

section('6. The winter Shop');
{
  const CATS = new Set(['themes', 'nameplates', 'profile_effects', 'profile_frames', 'banners', 'fonts']);
  ok('8 to 12 items', WINTER_ITEMS.length >= 8 && WINTER_ITEMS.length <= 12, String(WINTER_ITEMS.length));
  ok('unique wtr_ ids that the Shop accepts', new Set(WINTER_ITEMS.map(i => i.id)).size === WINTER_ITEMS.length && WINTER_ITEMS.every(i => /^wtr_[a-z]{2}_[a-z0-9]+$/.test(i.id) && /^(?!__)[A-Za-z0-9_-]{1,100}$/.test(i.id)));
  ok('only categories the page draws from data', WINTER_ITEMS.every(i => CATS.has(i.cat)));
  ok('whole-Orb prices', WINTER_ITEMS.every(i => Number.isInteger(i.price) && i.price > 0));
  const hex = c => /^#[0-9a-f]{6}$/i.test(c);
  const drawn = i => (i.cat === 'themes' ? i.bg.length === 3 && i.bg.every(hex) && hex(i.accent) && hex(i.accent2)
    : i.cat === 'nameplates' || i.cat === 'banners' ? i.colors.length >= 2 && i.colors.every(hex)
    : i.cat === 'profile_frames' ? i.colors.length >= 2 && i.colors.every(c => /^#[0-9a-f]{6}( \d+%?( \d+%)?)?$/i.test(c)) && hex(i.color)
    : i.cat === 'profile_effects' ? ['falling', 'rising', 'floating', 'twinkling'].includes(i.style) && hex(i.color)
    : i.cat === 'fonts' ? typeof i.gf === 'string' && i.gf.length > 0 : false);
  ok('each has what the page needs to draw it', WINTER_ITEMS.every(drawn), WINTER_ITEMS.filter(i => !drawn(i)).map(i => i.id).join());
  ok('themes only use background animations the page has', H.LIMITED_ITEMS.every(i => !i.anim || ['hue', 'holo', 'aurora', 'snow', 'xmas', 'fireworks', 'blizzard', 'lanterns', 'fireflies', 'leaves'].includes(i.anim)));
  ok('plain text: no emoji', [...WINTER_ITEMS, ...Object.values(HOLIDAY_UPGRADES)].every(i => !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(JSON.stringify(i))));
  ok('deals pick winter items and regular ones, at catalog prices', DEAL_CATALOG.some(i => i.winter) && DEAL_CATALOG.some(i => !i.winter)
    && dealsFor('daily', T0, { more: true }).every(d => d.items.every(i => DEAL_CATALOG.some(c => c.cat === i.cat && c.id === i.id && c.price === i.price))));
  ok('upgrade prices', HOLIDAY_UPGRADES.more.cost === 250000 && HOLIDAY_UPGRADES.better.cost === 500000 && HOLIDAY_UPGRADES.quicker.cost === 750000);
  ok('a player\'s saved holiday data is cleaned up', same(normHoliday({ upgrades: { more: true, better: 'yes' }, uses: { 'd20261221-0': 5, junk: 3, 'w20261221-1': -1 } }),
    { upgrades: { more: true, better: false, quicker: false }, uses: { 'd20261221-0': 5 } }));
}

// ---------------- The route, with an in-memory database ----------------
section('7. The route');
const deliveryFile = new URL('functions/_lib/frixion-delivery.js', ROOT);
if (!existsSync(fileURLToPath(deliveryFile))) {
  skip('functions/_lib/frixion-delivery.js isn\'t there yet (part delivery-server), so the route can\'t load');
} else {
  const { holidayRoute, livePrice } = await import(new URL('functions/_lib/frixion-holiday.js', ROOT).href);
  const D = await import(deliveryFile.href);
  const PRE = 'projects/liquidalt/databases/(default)/documents/';
  const CARD = '4000000000001234', MAIN = '5000000000000001';
  const enc = v => (v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'boolean' ? { booleanValue: v }
    : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) });
  const encAny = v => (v && typeof v === 'object' && !Array.isArray(v) ? { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, encAny(x)])) } }
    : Array.isArray(v) ? { arrayValue: { values: v.map(encAny) } } : enc(v));
  const dec = v => (!v || 'nullValue' in v ? null : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? Number(v.doubleValue)
    : 'stringValue' in v ? v.stringValue : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec)
    : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : undefined);
  // field paths like Firestore's (and the shim's): a.b, or a.`any.key` in backticks
  const keysOf = p => { const out = []; let cur = '', q = false; for (let i = 0; i < p.length; i++) { const c = p[i]; if (q) { if (c === '\\') cur += p[++i]; else if (c === '`') q = false; else cur += c; } else if (c === '`') q = true; else if (c === '.') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
  const getK = (o, ks) => ks.reduce((a, k) => (a && typeof a === 'object' ? a[k] : undefined), o);
  const getP = (o, p) => getK(o, keysOf(p));
  const setP = (o, p, v) => { const ks = keysOf(p); let a = o; ks.slice(0, -1).forEach(k => { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };
  const delP = (o, p) => { const ks = keysOf(p); const a = ks.length === 1 ? o : getK(o, ks.slice(0, -1)); if (a && typeof a === 'object') delete a[ks[ks.length - 1]]; };
  const clone = x => JSON.parse(JSON.stringify(x));
  let store = new Map(), clock = 0, failNextCommit = 0, commits = 0;
  const put = (path, data) => store.set(path, { data: clone(data), updateTime: 't' + (++clock) });
  const docOf = name => String(name).slice(PRE.length);
  function applyOne(st, w) {
    const path = docOf(w.update ? w.update.name : w.transform ? w.transform.document : w.delete), cur = st.get(path), cd = w.currentDocument;
    if (cd && 'exists' in cd && !!cur !== !!cd.exists) return null;
    if (cd && cd.updateTime && (!cur || cur.updateTime !== cd.updateTime)) return null;
    let data = cur ? clone(cur.data) : {}, tfs = [];
    if (w.update) {
      const f = dec({ mapValue: { fields: w.update.fields || {} } });
      if (w.updateMask) for (const fp of w.updateMask.fieldPaths) { const v = getP(f, fp); if (v === undefined) delP(data, fp); else setP(data, fp, v); }
      else data = f;
      tfs = w.updateTransforms || [];
    } else tfs = w.transform.fieldTransforms || [];
    const results = tfs.map(t => {
      if ('increment' in t) { const v = (Number(getP(data, t.fieldPath)) || 0) + dec(t.increment); setP(data, t.fieldPath, v); return enc(v); }
      if ('appendMissingElements' in t) { const arr = Array.isArray(getP(data, t.fieldPath)) ? getP(data, t.fieldPath) : []; for (const x of (t.appendMissingElements.values || []).map(dec)) if (!arr.includes(x)) arr.push(x); setP(data, t.fieldPath, arr); return { nullValue: null }; }
      throw new Error('transform not handled here: ' + Object.keys(t));
    });
    st.set(path, { data, updateTime: 't' + (++clock) });
    return { updateTime: st.get(path).updateTime, transformResults: results };
  }
  class Fail extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; } }
  const fail = (status, message, extra = null) => { throw new Fail(status, message, extra); };
  const infinite = u => !!u && (u.infOrbs === true || Number(u.orbs) === Infinity);
  const deps = {
    caller: async (env, token) => ({ uid: 'uid-' + token, name: token }),
    mine: (prof, me) => { if (!prof || prof.data.authUid !== me.uid) fail(403, 'That sign-in isn\'t a Frixion account.'); return prof.data; },
    fsGetMany: async (env, paths) => paths.map(p => (store.has(p) ? { data: clone(store.get(p).data), updateTime: store.get(p).updateTime } : null)),
    fsCommit: async (env, writes) => {
      commits++;
      if (failNextCommit > 0) { failNextCommit--; return null; }
      const st = new Map([...store].map(([k, v]) => [k, { data: clone(v.data), updateTime: v.updateTime }])), out = [];
      for (const w of writes) { const r = applyOne(st, w); if (!r) return null; out.push(r); }
      store = st;
      return { writeResults: out };
    },
    docName: (env, path) => PRE + path, enc, encAny, fail, slowDown: () => {},
    orbsAfter: (done, i) => { const t = done && done.writeResults[i] && done.writeResults[i].transformResults; return t && t[0] ? dec(t[0]) : null; },
    rankOf: u => (u.owner === true ? 3 : u.coowner === true ? 2 : u.op === true ? 1 : 0), infinite,
    SHOP: {
      decorations: ['ownedDecorations', 'equippedDecoration', 'shopDecorations'], masks: ['ownedDecorations', 'equippedMask', 'shopDecorations'],
      nameplates: ['ownedNameplates', 'equippedNameplate', 'shopNameplates'], profile_effects: ['ownedProfileEffects', 'equippedProfileEffect', 'shopProfileEffects'],
      profile_frames: ['ownedProfileFrames', 'equippedProfileFrame', 'shopProfileFrames'], badges: ['ownedBadges', 'equippedBadge', 'shopBadges'],
      themes: ['ownedThemes', 'equippedTheme', 'shopThemes'], banners: ['ownedBanners', 'equippedBanner', 'shopBanners'],
      music: ['ownedMusic', 'equippedMusic', null], pings: ['ownedPings', 'equippedPing', null], fonts: ['ownedFonts', 'equippedFont', null],
    },
    // Like the router's: the Orbs balance (your Main card), or bankCards/<CARD> (Dee's debit card, with a 5% brand tax).
    // payout goes back to whatever paid, in the same charge.
    prepareCardCharge: async (env, me, prof, u, amount, opts = {}) => {
      const payout = Math.floor(Number(opts.payout) || 0);
      if (!(amount > 0)) return { isSelfMain: true, selfMainDelta: infinite(u) ? 0 : payout, extraWrites: [], fee: 0, feePct: 0, totalCharged: 0, paidWith: null };
      if (opts.cardId === CARD) {
        const c = store.get('bankCards/' + CARD), fee = Math.ceil(amount * 5 / 100), total = amount + fee;
        if (c.data.balance < total) fail(402, 'CARD DECLINED (CODE 51 — INSUFFICIENT FUNDS)');
        return { isSelfMain: false, selfMainDelta: 0, fee, feePct: 5, totalCharged: total, paidWith: { id: CARD, type: 'debit', isMain: false, last4: CARD.slice(-4), owner: c.data.owner, feePct: 5, fee },
          extraWrites: [{ update: { name: PRE + 'bankCards/' + CARD, fields: encAny({ ...c.data, balance: c.data.balance - total + payout }).mapValue.fields }, currentDocument: { updateTime: c.updateTime } }] };
      }
      const inf = infinite(u);
      if (!inf && (Number(u.orbs) || 0) < amount) fail(402, 'Not enough Orbs.');
      return { isSelfMain: true, selfMainDelta: inf ? 0 : payout - amount, extraWrites: [], fee: 0, feePct: 0, totalCharged: amount,
        paidWith: { id: MAIN, type: 'debit', isMain: true, last4: MAIN.slice(-4), owner: me.name, feePct: 0, fee: 0 } };
    },
  };
  const realNow = Date.now;
  let NOW = T0;
  Date.now = () => NOW;
  const user = (name, extra = {}) => put(`users/${name}`, { username: name, authUid: 'uid-' + name, orbs: 5000000, ...extra });
  const call = (name, body) => holidayRoute({}, { token: name, ...body }, deps);
  const err = async p => { try { await p; return null; } catch (e) { return e; } };
  const U = name => store.get(`users/${name}`).data;
  // the first deal of a type (in either list, for these upgrades) on some day from T0 on
  const findType = (type, up = {}, test = () => true) => {
    for (let k = 0; k < 400; k++) for (const kind of ['daily', 'weekly']) {
      const d = dealsFor(kind, T0 + k * DAY, up).find(x => x.type === type && test(x));
      if (d) return { d, at: T0 + k * DAY };
    }
    return null;
  };
  try {
    user('Bob');
    put('shopPrices/builtin', { v: '4.86', p: { themes: { arctic: 150, ice: 999, aurora: 300, midnight: 150, storm: 175, deepsea: 200, forest: 150, cherry: 200, gold: 300, emerald: 225, nebula: 1400, eclipse: 1500 } } });
    const st = await call('Bob', { action: 'status' });
    ok('status: the event, 3 + 3 deals, upgrades, everything the Christmas Shop sells', st.ok && st.event.on && st.daily.length === 3 && st.weekly.length === 3
      && Object.keys(st.upgrades).join() === 'more,better,quicker' && st.winter.length === limitedShop(T0).length && st.winter.length >= WINTER_ITEMS.length && st.winter.every(w => w.price === w.full && !w.owned && !w.art));
    ok('...the same deals the page makes', same(st.daily.map(d => d.id + d.type + d.title), dealsFor('daily', T0).map(d => d.id + d.type + d.title)));
    ok('...each with its price, ready now', st.daily.concat(st.weekly).every(d => d.readyAt === 0 && (d.ok ? Number.isInteger(d.price) && d.price >= 0 : d.price === null)));
    ok('live prices: a staff price edit counts', livePrice({ cat: 'themes', id: 'ice', price: 150 }, store.has('shopPrices/builtin') ? { data: store.get('shopPrices/builtin').data } : null, T0) === 999);
    ok('...a category without saved prices uses the catalog\'s', livePrice({ cat: 'fonts', id: 'lobster', price: 10000 }, { data: store.get('shopPrices/builtin').data }, T0) === 10000);
    ok('...an item missing from a saved category isn\'t for sale', livePrice({ cat: 'themes', id: 'nope', price: 10 }, { data: store.get('shopPrices/builtin').data }, T0) === null);
    ok('...winter items only during the event', livePrice({ cat: 'themes', id: 'wtr_th_evergreen', price: 1 }, null, T0) === 2000 && livePrice({ cat: 'themes', id: 'wtr_th_evergreen', price: 1 }, null, EVENTS[0].endsAt) === null);

    // a % off deal, paid from the Orbs balance, delivered later
    const P = findType('pct');
    NOW = P.at;
    const before = U('Bob').orbs, q = dealQuote(P.d, { priceOf: i => livePrice(i, { data: store.get('shopPrices/builtin').data }, NOW) });
    const r1 = await call('Bob', { action: 'buy_deal', id: P.d.id });
    const b1 = U('Bob');
    ok('buy a % off deal: charged the deal\'s price', r1.price === q.final && b1.orbs === before - q.final && r1.orbs === b1.orbs, `${r1.price} vs ${q.final}`);
    ok('...the item comes later (a delivery, not owned yet)', r1.deliveries && r1.deliveries.length === 1 && r1.deliveries[0].item === P.d.items[0].id
      && !(b1[deps.SHOP[P.d.items[0].cat][0]] || []).includes(P.d.items[0].id) && b1.deliveries.some(e => e.item === P.d.items[0].id));
    const e1 = b1.deliveries.find(e => e.item === P.d.items[0].id);
    ok('...due within 5 minutes', e1.readyAt > NOW && e1.readyAt <= NOW + 300000);
    const paidSum = list => (Array.isArray(list) ? list : []).reduce((s, p) => s + (Number(p && p.amount) || 0), 0);
    ok('...and it records what was paid, from where (for a freezer refund)', Array.isArray(e1.paid) && e1.paid.length > 0 && e1.paid.every(p => p.src === 'orbs') && paidSum(e1.paid) === q.final, JSON.stringify(e1.paid));
    ok('...the use is saved', b1.holiday && b1.holiday.uses[P.d.id] === NOW);
    const again = await err(call('Bob', { action: 'buy_deal', id: P.d.id }));
    ok('...and can\'t be used again for an hour', again && again.status === 409 && /again in/.test(again.message) && again.extra.readyAt === NOW + dealCooldownMs(P.d.kind, {}));
    const st2 = r1.daily.concat(r1.weekly).find(d => d.id === P.d.id);
    ok('...the answer shows it cooling down and on its way', st2.readyAt === NOW + dealCooldownMs(P.d.kind, {}) && st2.items[0].coming && st2.ownedAll);
    NOW += dealCooldownMs(P.d.kind, {}) + 1000;
    const again2 = await err(call('Bob', { action: 'buy_deal', id: P.d.id }));
    ok('...after the cooldown it still won\'t sell what\'s on its way', again2 && again2.status === 409 && /already have/.test(again2.message));

    // Instant Orders, and staff's Skip delivery
    user('Ivy', { delivery: { upgrades: { instant: true } } });
    const r2 = await call('Ivy', { action: 'buy_deal', id: P.d.id });
    ok('Instant Orders: owned right away, nothing delivered', !r2.deliveries && (U('Ivy')[deps.SHOP[P.d.items[0].cat][0]] || []).includes(P.d.items[0].id) && !(U('Ivy').deliveries || []).length);
    user('Ada', { op: true, delivery: { skip: true } });
    user('Reg', { delivery: { skip: true } });
    const W = WINTER_ITEMS.find(i => i.cat === 'themes');
    await call('Ada', { action: 'buy_winter', id: W.id });
    await call('Reg', { action: 'buy_winter', id: W.id });
    ok('an Admin with Skip delivery gets it at once', (U('Ada').ownedThemes || []).includes(W.id));
    ok('...a regular player\'s skip switch does nothing', !(U('Reg').ownedThemes || []).includes(W.id) && U('Reg').deliveries.some(e => e.item === W.id));

    // the winter Shop with the Blessing of Giving and the Factory's discount
    user('Gus', { buffs: { giving: { t: 5, until: Date.now() + 1e9 } }, delivery: { donated: 100000 } });
    const r3 = await call('Gus', { action: 'buy_winter', id: 'wtr_th_winternight' });
    ok('winter item: 2,500, 10% Blessing, 10% Factory = 2,025', r3.price === 2025 && U('Gus').orbs === 5000000 - 2025, String(r3.price));
    ok('...the status shows both discounts', r3.discounts.giving === 10 && r3.discounts.factory === 10);
    const e3 = await err(call('Gus', { action: 'buy_winter', id: 'wtr_th_winternight' }));
    ok('...can\'t buy it twice while it\'s on its way', e3 && e3.status === 409 && /on its way/.test(e3.message));
    user('Own', { ownedThemes: ['wtr_th_winternight'] });
    const e4 = await err(call('Own', { action: 'buy_winter', id: 'wtr_th_winternight' }));
    ok('...or once you own it', e4 && e4.status === 409 && /already own/.test(e4.message));
    const e5 = await err(call('Gus', { action: 'buy_winter', id: 'ice' }));
    ok('...and regular Shop items aren\'t in the winter Shop', e5 && e5.status === 404);
    user('Bun', { deliveries: [{ id: 'dbun1', order: 'obun1', cat: 'bundle', item: '', name: '40 Shop items', price: 9000, paid: [], at: NOW, readyAt: NOW + 300000, ms: 300000, tipped: 0, grant: { themes: ['wtr_th_evergreen', 'arctic'] }, count: 2 }] });
    const e5b = await err(call('Bun', { action: 'buy_winter', id: 'wtr_th_evergreen' }));
    ok('...nor while it\'s on its way in a bundle (Buy Entire Shop)', e5b && e5b.status === 409 && /on its way/.test(e5b.message));

    // cashback: Orbs back in the same charge, from a card too
    const C = findType('cashback');
    NOW = C.at;
    user('Cal');
    const qc = dealQuote(C.d, { priceOf: i => livePrice(i, { data: store.get('shopPrices/builtin').data }, NOW) });
    const r4 = await call('Cal', { action: 'buy_deal', id: C.d.id });
    ok('cashback deal: pays back its % of what you paid', r4.cashback === qc.cashback && qc.cashback > 0 && U('Cal').orbs === 5000000 - qc.final + qc.cashback, `${r4.cashback} vs ${qc.cashback}`);
    const paid4 = U('Cal').deliveries.reduce((s, e) => s + (e.paid || []).reduce((a, p) => a + p.amount, 0), 0);
    ok('...and a refund could only give back what was really taken', paid4 === qc.final - qc.cashback, `${paid4} vs ${qc.final - qc.cashback}`);
    put('bankCards/' + CARD, { id: CARD, owner: 'Dee', balance: 1000000 });
    user('Dan');
    const r5 = await call('Dan', { action: 'buy_deal', id: C.d.id, cardId: CARD });
    const fee = Math.ceil(qc.final * 5 / 100);
    ok('...paid by card: the Orbs back go back on the card', store.get('bankCards/' + CARD).data.balance === 1000000 - qc.final - fee + qc.cashback && U('Dan').orbs === 5000000);
    const paid5 = U('Dan').deliveries.flatMap(e => e.paid || []);
    ok('...and the delivery remembers whose card it is (its number is kept server-only, not on the profile)', paid5.length > 0 && paid5.every(p => p.src === 'card' && p.owner === 'Dee' && p.last4 === '1234')
      && !/\d{16}/.test(JSON.stringify(U('Dan'))) && U('Dan').deliveries.every(e => (store.get(D.deliveryIndexPath('Dan')).data.pay || {})[e.id + '~0'] === CARD)
      && paid5.reduce((s, p) => s + p.amount, 0) === qc.final + fee - qc.cashback, JSON.stringify(paid5));
    ok('...the answer says so', r5.paidWith.id === CARD && r5.totalCharged === qc.final + fee);
    const idx = store.get(D.deliveryIndexPath('Dee'));
    const recs = idx && idx.data && idx.data.tx ? Object.values(idx.data.tx) : [];
    ok('...and the card owner\'s freezer can find it', recs.length === paid5.length && recs.every(x => x.by === 'Dan' && x.src === CARD)
      && recs.reduce((s, x) => s + x.amount, 0) === qc.final + fee - qc.cashback, JSON.stringify(recs));
    // the Transactions Freezer (frixion-delivery.js's route) on those two: everything back where it came from, no more
    if (typeof D.deliveryRoute === 'function') {
      const ddeps = { ...deps, hackPath: n => 'hackUsers/' + n, walletPath: n => 'bankWallets/' + n, cardPath: id => 'bankCards/' + id };
      const fz1 = await D.deliveryRoute({}, { token: 'Cal', action: 'freeze', cards: 'all' }, ddeps);
      ok('freezer: cancelling a cashback deal gives back only what was really taken', fz1.refunded === qc.final - qc.cashback && U('Cal').orbs === 5000000
        && !(U('Cal').deliveries || []).length, String(fz1.refunded));
      user('Dee');
      await D.deliveryRoute({}, { token: 'Dee', action: 'freeze', cards: [CARD] }, ddeps);
      ok('...and the card\'s owner gets it all back on the card (tax in, Orbs back out), the buyer loses the items', store.get('bankCards/' + CARD).data.balance === 1000000
        && !(U('Dan').deliveries || []).length && U('Dan').orbs === 5000000, String(store.get('bankCards/' + CARD).data.balance));
    }
    user('Cy', { [deps.SHOP[C.d.items[0].cat][0]]: C.d.items.slice(0, C.d.items.length - 1).map(i => i.id) });
    const e6 = await err(call('Cy', { action: 'buy_deal', id: C.d.id }));
    const q6 = dealQuote(C.d, { owns: i => C.d.items.slice(0, -1).some(x => x.cat === i.cat && x.id === i.id) });
    ok('...under the minimum (most of it owned) it won\'t sell', q6.ok ? !e6 : e6 && e6.status === 409);

    // free items
    const F = findType('free');
    NOW = F.at;
    user('Fay', { orbs: 0 });
    const r7 = await call('Fay', { action: 'buy_deal', id: F.d.id });
    ok('free deal: costs nothing, even with 0 Orbs', r7.price === 0 && U('Fay').orbs === 0 && U('Fay').deliveries.length === 1 && paidSum(U('Fay').deliveries[0].paid) === 0);

    // bogo and combo
    const B = findType('bogo');
    NOW = B.at;
    user('Bea');
    const qb = dealQuote(B.d, { priceOf: i => livePrice(i, { data: store.get('shopPrices/builtin').data }, NOW) });
    const r8 = await call('Bea', { action: 'buy_deal', id: B.d.id });
    ok('buy N get M: all of them, the cheapest free', r8.price === qb.final && r8.bought.length === B.d.items.length && U('Bea').deliveries.length === B.d.items.length);
    const K = findType('combo');
    NOW = K.at;
    user('Kim', { [deps.SHOP[K.d.items[0].cat][0]]: [K.d.items[0].id] });
    const e9 = await err(call('Kim', { action: 'buy_deal', id: K.d.id }));
    ok('buy A get B: not if you have A', e9 && e9.status === 409);

    // upgrades
    NOW = T0;
    user('Upg', { orbs: 900000 });
    const r10 = await call('Upg', { action: 'upgrade', item: 'more' });
    ok('More Deals: 250,000, then 6 + 6 deals', r10.upgraded === 'more' && U('Upg').orbs === 650000 && r10.daily.length === 6 && r10.weekly.length === 6 && r10.upgrades.more.owned);
    const e10 = await err(call('Upg', { action: 'upgrade', item: 'more' }));
    ok('...once', e10 && e10.status === 409);
    const e11 = await err(call('Upg', { action: 'upgrade', item: 'quicker' }));
    ok('...and you need the Orbs', e11 && e11.status === 402 && U('Upg').orbs === 650000);
    const e12 = await err(call('Upg', { action: 'upgrade', item: 'cheaper' }));
    ok('...no made-up upgrades', e12 && e12.status === 404);
    const r12 = await call('Upg', { action: 'upgrade', item: 'better' });
    ok('Better Deals: 500,000, and the deals get stronger', r12.upgraded === 'better' && U('Upg').orbs === 150000 && r12.upgrades.better.owned
      && r12.daily.every((d, i) => d.type !== r10.daily[i].type || d.type === 'bogo' || d.type === 'combo' || d.type === 'free' || (d.type === 'pct' ? d.pct > r10.daily[i].pct : d.type === 'cashback' ? d.pct > r10.daily[i].pct : true)));
    user('Qk', { holiday: { upgrades: { quicker: true } } });
    const Q = findType('pct');
    NOW = Q.at;
    await call('Qk', { action: 'buy_deal', id: Q.d.id });
    const st3 = await call('Qk', { action: 'status' });
    ok('Quicker Deals: the cooldown is shorter', st3.daily.concat(st3.weekly).find(d => d.id === Q.d.id).readyAt === NOW + dealCooldownMs(Q.d.kind, { quicker: true }));
    ok('...old uses are dropped when it saves', Object.keys(U('Qk').holiday.uses).every(k => k.startsWith(periodKey('daily', NOW)) || k.startsWith(periodKey('weekly', NOW))));

    // bad asks, the end of the event, and a busy database
    const e13 = await err(call('Bob', { action: 'buy_deal', id: 'd20200101-0' }));
    ok('an old deal is gone', e13 && e13.status === 404);
    const e14 = await err(call('Bob', { action: 'buy_deal', id: '<script>' }));
    ok('...and junk too', e14 && e14.status === 404);
    const e15 = await err(call('Bob', { action: 'hack_the_planet' }));
    ok('unknown actions are refused', e15 && e15.status === 400);
    const e16 = await err(call('Nobody', { action: 'status' }));
    ok('no account, no status', e16 && e16.status === 403);
    NOW = T0;
    user('Busy');
    failNextCommit = 2;
    const P2 = dealsFor('daily', T0).find(d => dealQuote(d).ok);
    const n0 = commits, r17 = await call('Busy', { action: 'buy_deal', id: P2.id });
    ok('a busy database: it tries again', r17.bought.length > 0 && commits - n0 === 3);
    NOW = EVENTS[2].endsAt;
    const st4 = await call('Bob', { action: 'status' });
    ok('after the event: no deals, the winter Shop is closed', !st4.event.on && !st4.daily.length && !st4.weekly.length && st4.winter.every(w => w.price === null));
    const e18 = await err(call('Bob', { action: 'buy_winter', id: 'wtr_np_tinsel' }));
    const e19 = await err(call('Bob', { action: 'buy_deal', id: P.d.id }));
    ok('...and nothing sells', e18 && e18.status === 410 && e19 && e19.status === 410);
    const e20 = await err(call('Upg', { action: 'upgrade', item: 'quicker' }));
    const st5 = await call('Upg', { action: 'status' });
    ok('...not even upgrades (no paying for nothing), and the ones you have stay', e20 && e20.status === 410 && U('Upg').orbs === 150000
      && st5.upgrades.more.owned && st5.upgrades.better.owned && !st5.upgrades.quicker.owned);
    void D;
  } finally { Date.now = realNow; }
}

console.log(`\n${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
process.exit(failed ? 1 : 0);
