// The Shop's event tab (request #128, v4.86; Christmas, Ball Drop and New Years asked 2026-12-21). One file for both
// sides: the server (functions/_lib/frixion-holiday.js) imports it to decide every price and purchase, and the page
// imports it (import('./holiday-data.js?v=4')) to draw the tab and the limited items. The deals are made from a fixed seed for each
// period, so the server and the page make the very same ones and nothing about them is stored: only each player's
// uses and upgrades (users/{name}.holiday, written only by the server). Change this file and bump the ?v= the page
// imports it with.
//
// The tab changes by itself, at Eastern midnight like the real ball drop (EVENTS below):
//   Christmas Event until the end of December 26, then Frixion Ball Drop (only small things: the countdown and a few
//   daily deals), then New Years Event from January 1 until January 15. No advent calendar (the Owner: "its too late").
//   NOTHING of New Years may show, sell or load before January 1: its items and January's pass are only on the server
//   (functions/_lib/frixion-newyears*.js), which hands them out once their time has come (addLimited puts them in here).
//   - 3 daily deals (a new set every UTC day, each usable once an hour) and 3 weekly deals (a new set every Monday
//     00:00 UTC, each usable once a day). Weekly ones are always the stronger kind.
//   - Upgrades: More Deals (6 + 6), Better Deals (about double the discounts, and some % off deals turn into free
//     items), Quicker Deals (daily deals every 30 minutes, weekly ones every 12 hours).
//   - Limited Shops: items that are only sold here while their event is on (shop: 'christmas' or 'newyears'), and ones
//     that are never sold (from: 'gift', 'popper', 'special' or a Seasonal Pass). They stay owned for good, so the page
//     keeps drawing them; they're never added to the regular Shop's lists or to shopPrices/builtin, so the regular Shop
//     can't sell them.
// A deal only picks items, its kind and its numbers. What you pay is decided by dealQuote() with the live prices: the
// items you already have (or have on the way) are left out, then the Blessing of Giving and the Factory's discount come
// off, and a cashback deal pays its Orbs back.

import { SEASON_ITEMS } from './season-items.js';

// ---------- The events ----------
const eastern = (y, m, d) => Date.UTC(y, m - 1, d, 5);     // midnight in New York (winter time)
export const CHRISTMAS_AT = eastern(2026, 12, 25), CHRISTMAS_DAY_END = eastern(2026, 12, 26);
export const NEW_YEAR_AT = eastern(2027, 1, 1);
// seed: what the deals are made from; tag: a letter in the deals' ids, so a deal from one event is never used in another
export const EVENTS = [
  { id: 'christmas', name: 'Christmas Event', shop: 'Christmas Shop', from: 0, endsAt: eastern(2026, 12, 27), seed: 'winter', tag: '', deals: ['daily', 'weekly'], upgrades: true },
  { id: 'balldrop', name: 'Frixion Ball Drop', shop: '', from: eastern(2026, 12, 27), endsAt: NEW_YEAR_AT, seed: 'balldrop', tag: 'b', deals: ['daily'], upgrades: false },
  { id: 'newyears', name: 'New Years Event', shop: 'New Years Shop', from: NEW_YEAR_AT, endsAt: eastern(2027, 1, 15), seed: 'newyears', tag: 'n', deals: ['daily', 'weekly'], upgrades: true },
];
// Another event, which isn't written down here: the server adds it, and the page once the server has handed it over
export function addEvent(e) {
  if (e && typeof e.id === 'string' && Number(e.from) < Number(e.endsAt) && !EVENTS.some(x => x.id === e.id)) EVENTS.push(e);
}
export const eventAt = (now = Date.now()) => EVENTS.find(e => Number(now) >= e.from && Number(now) < e.endsAt) || null;
export const holidayEventOn = (now = Date.now()) => !!eventAt(now);
export const isChristmasDay = (now = Date.now()) => Number(now) >= CHRISTMAS_AT && Number(now) < CHRISTMAS_DAY_END;

// ---------- The winter Shop ----------
// Each item is drawn by the page from its data alone, the same way as the Shop's generated items: themes from bg/accent
// (and a background anim the page already has), nameplates and banners from gradient colors, profile frames from
// gradient colors (+ glow / moving gradient), profile effects from a particle style and color, and the font from Google
// Fonts (gf). So shopItemPreviewHTML(item.cat, item) in script.js can show any of them as they are.
export const WINTER_ITEMS = [
  { cat: 'themes', id: 'wtr_th_winternight', name: 'Winter Night', price: 2500, desc: 'Dark night sky with moving northern lights.',
    bg: ['#020814', '#081d38', '#1b5f78'], accent: '#7fd4ff', accent2: '#d9f4ff', anim: 'aurora' },
  { cat: 'themes', id: 'wtr_th_evergreen', name: 'Evergreen', price: 2000, desc: 'Deep pine green with warm gold lights.',
    bg: ['#020b05', '#072212', '#245a2c'], accent: '#e8b84a', accent2: '#ffe8a3' },
  { cat: 'themes', id: 'wtr_th_candycane', name: 'Candy Cane', price: 2000, desc: 'Peppermint red and white.',
    bg: ['#140307', '#360913', '#8e1530'], accent: '#ff5c77', accent2: '#ffe3e9' },
  { cat: 'nameplates', id: 'wtr_np_tinsel', name: 'Tinsel', price: 1500, desc: 'Shimmering gold tinsel behind your name.',
    colors: ['#6e4f0c', '#c9a227', '#7a5a12'], animated: true },
  { cat: 'nameplates', id: 'wtr_np_frost', name: 'Frosted Glass', price: 1200, desc: 'Cold blue glass with frosted edges.',
    colors: ['#12304d', '#2a6a99', '#4f93c4'], animated: true },
  { cat: 'profile_frames', id: 'wtr_pf_candycane', name: 'Candy Cane', price: 1800, desc: 'Red and white stripes around your card.',
    colors: ['#d7263d 0 12%', '#fff5f5 12% 24%', '#d7263d 24% 36%', '#fff5f5 36% 48%', '#d7263d 48% 60%', '#fff5f5 60% 72%', '#d7263d 72% 84%', '#fff5f5 84% 100%'], angle: 45, color: '#d7263d', glow: false, gradAnim: false, animated: false },   // (gradAnim would turn its red into blue)
  { cat: 'profile_frames', id: 'wtr_pf_icicle', name: 'Icicle', price: 2000, desc: 'Glowing ice blue ring.',
    colors: ['#a8e6ff', '#ffffff', '#5fb4e8'], angle: 160, color: '#a8e6ff', glow: true, gradAnim: false, animated: true },
  { cat: 'banners', id: 'wtr_bn_northpole', name: 'North Pole Sky', price: 1500, desc: 'Deep blue fading into snowy white.',
    colors: ['#06122b', '#1b3f73', '#7cc4e8', '#e8f7ff'], angle: 180, animated: true },
  { cat: 'banners', id: 'wtr_bn_hollyjolly', name: 'Holly Jolly', price: 1000, desc: 'Holly green fading into berry red.',
    colors: ['#0b3d22', '#13703a', '#9e1b32'], angle: 120, animated: false },
  { cat: 'profile_effects', id: 'wtr_pe_firstsnow', name: 'First Snow', price: 1500, desc: 'Large snowflakes falling down your profile.',
    color: '#eef8ff', style: 'falling', animated: true },
  { cat: 'profile_effects', id: 'wtr_pe_lights', name: 'String Lights', price: 1800, desc: 'Warm blinking lights.',
    color: '#ffc94d', style: 'twinkling', animated: true },
  { cat: 'fonts', id: 'wtr_ft_mountains', name: 'Mountains of Christmas', price: 15000, desc: 'Curly, frosted holiday lettering.',
    gf: 'Mountains of Christmas:wght@400;700', scale: 110 },
].map(i => ({ ...i, winter: true, collection: 'winter', shop: 'christmas' }));

// Every limited item known here: the first 12, then season-items.js (Christmas), then whatever addLimited() is given.
// winter: true = a limited item (bought through the holiday route, never the regular Shop).
export const LIMITED_ID = /^(wtr|lim)_/;
export const LIMITED_ITEMS = [];
const LIMITED_BY_ID = new Map();
export function addLimited(items) {
  for (const i of items || []) {
    if (!i || !LIMITED_ID.test(i.id) || LIMITED_BY_ID.has(i.id)) continue;
    const it = { ...i, winter: true, collection: i.collection || i.shop || i.from || 'limited' };
    LIMITED_BY_ID.set(it.id, it); LIMITED_ITEMS.push(it);
  }
}
addLimited(WINTER_ITEMS);
addLimited(SEASON_ITEMS);
export const limitedItemById = id => (typeof id === 'string' && LIMITED_BY_ID.get(id)) || null;
// What the event's own Shop sells right now, and one item's price there (null: not sold now, or never)
export const limitedShop = (now = Date.now()) => { const e = eventAt(now); return e && e.shop ? LIMITED_ITEMS.filter(i => i.shop === e.id) : []; };
export const limitedPrice = (item, now = Date.now()) => { const e = eventAt(now); return item && e && e.shop && item.shop === e.id && Number.isInteger(item.price) ? item.price : null; };

// ---------- Regular Shop items the deals can point at ----------
// Built-in items with a winter or holiday feel, at the prices script.js gives them (the server charges the live price
// from shopPrices/builtin, so a staff price edit still counts; these are only the deals' starting point).
export const DEAL_SHOP_ITEMS = [
  ['themes', 'arctic', 'Arctic', 150], ['themes', 'ice', 'Ice', 150], ['themes', 'aurora', 'Aurora', 300],
  ['themes', 'midnight', 'Midnight Blue', 150], ['themes', 'storm', 'Storm', 175], ['themes', 'deepsea', 'Deep Sea', 200],
  ['themes', 'forest', 'Forest', 150], ['themes', 'cherry', 'Cherry', 200], ['themes', 'gold', 'Gold', 300],
  ['themes', 'emerald', 'Emerald', 225], ['themes', 'nebula', 'Cosmic Nebula', 1400], ['themes', 'eclipse', 'Solar Eclipse', 1500],
  ['nameplates', 'starfall', 'Starfall', 500], ['nameplates', 'aurora', 'Aurora', 650], ['nameplates', 'galaxy', 'Galaxy', 700],
  ['nameplates', 'blazing', 'Blazing', 500],
  ['profile_effects', 'snowfall', 'Snowfall', 500], ['profile_effects', 'sparkles', 'Sparkles', 450], ['profile_effects', 'glitter', 'Glitter', 450],
  ['profile_effects', 'confetti', 'Confetti', 600], ['profile_effects', 'shooting-stars', 'Shooting Stars', 700],
  ['profile_effects', 'fx-clouds', 'Cotton Clouds', 1500], ['profile_effects', 'fx-nightsky', 'Night Sky', 2200],
  ['profile_effects', 'fx-fireworks', 'Fireworks', 3200], ['profile_effects', 'fx-aurora', 'Northern Lights', 3500],
  ['profile_frames', 'ice', 'Ice', 500], ['profile_frames', 'golden', 'Golden', 500], ['profile_frames', 'emerald', 'Emerald', 500],
  ['profile_frames', 'rainbow', 'Rainbow', 700], ['profile_frames', 'plasma', 'Plasma', 750],
  ['decorations', 'party-hat', 'Party Hat', 400], ['decorations', 'halo', 'Halo', 500], ['decorations', 'sparkle-ring', 'Sparkle Ring', 500],
  ['decorations', 'crown', 'Crown', 650], ['decorations', 'angel-wings', 'Angel Wings', 750],
  ['badges', 'star', 'Star', 300], ['badges', 'moon', 'Crescent', 600], ['badges', 'crown', 'Crown', 2500], ['badges', 'diamond', 'Diamond', 5000],
  ['fonts', 'nunito', 'Nunito', 2500], ['fonts', 'caveat', 'Caveat', 8000], ['fonts', 'lobster', 'Lobster', 10000], ['fonts', 'cinzel', 'Cinzel', 12000],
].map(([cat, id, name, price]) => ({ cat, id, name, price }));
// Everything a deal can pick from (limited items are picked 3 times as often as regular ones). The Ball Drop's deals are
// only on regular items. The items added on December 21 join the Christmas deals with the first new set after that, so
// a set never changes while it's up.
export const DEAL_CATALOG = [
  ...WINTER_ITEMS.map(({ cat, id, name, price }) => ({ cat, id, name, price, winter: true })),
  ...DEAL_SHOP_ITEMS,
];
const MORE_CHRISTMAS_FROM = Date.UTC(2026, 11, 23);
export function dealCatalog(kind, now = Date.now()) {
  const e = eventAt(now);
  if (!e || !e.shop) return DEAL_SHOP_ITEMS;
  if (e.id === 'christmas' && naturalStart(kind, now) < MORE_CHRISTMAS_FROM) return DEAL_CATALOG;
  return [...limitedShop(now).map(({ cat, id, name, price }) => ({ cat, id, name, price, winter: true })), ...(e.regular || DEAL_SHOP_ITEMS)];   // (regular: an event's own pick of them)
}

// ---------- Upgrades (one-time, permanent, bought with Orbs or a card) ----------
export const HOLIDAY_UPGRADES = {
  more: { name: 'More Deals', cost: 250000, text: '6 daily and 6 weekly deals instead of 3.' },
  better: { name: 'Better Deals', cost: 500000, text: 'Bigger discounts and more free items.' },
  quicker: { name: 'Quicker Deals', cost: 750000, text: 'Use daily deals every 30 minutes and weekly deals every 12 hours.' },
};
export const normHolidayUpgrades = raw => {
  const r = raw && typeof raw === 'object' ? raw : {};
  return { more: r.more === true, better: r.better === true, quicker: r.quicker === true };
};
// users/{name}.holiday as the server keeps it: { upgrades: { more, better, quicker }, uses: { <dealId>: lastUseAt } }
export const DEAL_ID = /^[dw]\d{8}[a-z]?-\d{1,2}$/;
export function normHoliday(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, uses = {};
  if (r.uses && typeof r.uses === 'object') {
    for (const [k, v] of Object.entries(r.uses)) if (DEAL_ID.test(k) && Number.isFinite(Number(v)) && Number(v) > 0) uses[k] = Number(v);
  }
  return { upgrades: normHolidayUpgrades(r.upgrades), uses };
}

// ---------- Periods ----------
const DAY_MS = 86400000, HOUR_MS = 3600000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
export const dealKindOf = id => (typeof id === 'string' && id[0] === 'w' ? 'weekly' : 'daily');
// When the current set started: midnight UTC for daily deals, Monday midnight UTC for weekly ones, or when the event
// began if that's later. A set ends with its event too.
function naturalStart(kind, now) {
  const day = Math.floor(Number(now) / DAY_MS) * DAY_MS;
  if (kind !== 'weekly') return day;
  return day - ((new Date(day).getUTCDay() + 6) % 7) * DAY_MS;
}
export function periodStart(kind, now = Date.now()) { const e = eventAt(now); return Math.max(naturalStart(kind, now), e ? e.from : 0); }
export function periodEnd(kind, now = Date.now()) {
  const e = eventAt(now), end = naturalStart(kind, now) + (kind === 'weekly' ? 7 : 1) * DAY_MS;
  return e ? Math.min(end, e.endsAt) : end;
}
export const periodKey = (kind, now = Date.now()) => (kind === 'weekly' ? 'w' : 'd') + ymd(naturalStart(kind, now)) + ((eventAt(now) || {}).tag || '');
export const dealCount = (kind, upgrades) => (normHolidayUpgrades(upgrades).more ? 6 : 3);
export const dealCooldownMs = (kind, upgrades) => {
  const q = normHolidayUpgrades(upgrades).quicker;
  return kind === 'weekly' ? (q ? 12 : 24) * HOUR_MS : (q ? 30 : 60) * 60000;
};

// ---------- Making the deals ----------
// The same small RNG as the Shop's generated items in script.js, seeded from a hash of the event, the kind, the period
// and the deal's place in the list. Each deal has its own seed, so More Deals adds 3 deals after the same first 3, and
// Better Deals keeps every deal's items and kind and only makes its numbers bigger (and turns some % off deals free).
export function hash32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// How often each kind of deal comes up
const TYPE_WEIGHTS = {
  daily: [['pct', 40], ['combo', 20], ['bogo', 15], ['cashback', 15], ['free', 10]],
  weekly: [['pct', 30], ['combo', 25], ['bogo', 20], ['cashback', 10], ['free', 15]],
};
// [without Better Deals, with it]: % off one item; % off the second item of a combo (100 = free); % Orbs back
const RANGES = {
  pct: { daily: [[10, 25], [30, 50]], weekly: [[30, 45], [55, 75]] },
  combo: { daily: [[25, 50], [60, 100]], weekly: [[60, 100], [100, 100]] },
  cashback: { daily: [[10, 20], [25, 40]], weekly: [[25, 40], [50, 70]] },
};
const BOGO = { daily: [[3, 1], [2, 2]], weekly: [[2, 2], [1, 3]] };   // [buy, get free] out of a group of 4
const FREE_CAP = { daily: 1000, weekly: 3000 };                       // the most a free deal's item costs
const BETTER_FREE = { daily: [0.3, 2500], weekly: [0.4, 8000] };      // Better Deals: [chance a % off deal is free instead, its item's top price]
const BUNDLE = { daily: 2, weekly: 3 };                               // items in a cashback bundle
export const DEAL_RULES = { TYPE_WEIGHTS, RANGES, BOGO, FREE_CAP, BETTER_FREE, BUNDLE };

const KIND_ONE = { themes: 'theme', nameplates: 'nameplate', profile_effects: 'profile effect', profile_frames: 'profile frame', banners: 'banner', decorations: 'decoration', masks: 'mask', badges: 'badge', fonts: 'font', music: 'song', pings: 'ping' };
const KIND_MANY = { themes: 'themes', nameplates: 'nameplates', profile_effects: 'profile effects', profile_frames: 'profile frames', banners: 'banners', decorations: 'decorations', masks: 'masks', badges: 'badges', fonts: 'fonts', music: 'songs', pings: 'pings' };
export const fmtOrbs = n => String(Math.max(0, Math.floor(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const the = i => `the ${i.name} ${KIND_ONE[i.cat] || 'item'}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const step5 = (range, t) => Math.min(range[1], Math.max(range[0], Math.round((range[0] + (range[1] - range[0]) * t) / 5) * 5));
const keyOf = i => i.cat + ':' + i.id;
const weightOf = i => (i.winter ? 3 : 1);
function pickOne(R, list) {
  let total = 0;
  for (const i of list) total += weightOf(i);
  let x = R() * total;
  for (const i of list) { x -= weightOf(i); if (x < 0) return i; }
  return list[list.length - 1];
}
function pickSome(R, list, n) {
  const left = list.slice(), out = [];
  while (out.length < n && left.length) { const it = pickOne(R, left); out.push(it); left.splice(left.indexOf(it), 1); }
  return out;
}
// A cashback deal's minimum spend: 70% of the bundle's prices, rounded down, so buying the whole bundle still counts
// after the biggest Blessing of Giving and Factory discounts (10% + 10%).
const minSpend = total => {
  const step = total >= 10000 ? 500 : total >= 2000 ? 100 : 50;
  return Math.max(step, Math.floor(total * 0.7 / step) * step);
};
const pickType = (kind, t) => {
  const w = TYPE_WEIGHTS[kind], total = w.reduce((a, [, n]) => a + n, 0);
  let x = t * total;
  for (const [type, n] of w) { x -= n; if (x < 0) return type; }
  return w[w.length - 1][0];
};

function makeDeal(seed, kind, key, slot, better, catalog, used, like = key) {
  const R = rng(hash32(`${seed}|${kind}|${like}|${slot}`));
  const tRoll = R(), sRoll = R(), fRoll = R();   // (always drawn first and in this order, whatever the upgrades)
  const pool = catalog.filter(i => i && Number.isInteger(i.price) && i.price > 0 && !used.has(keyOf(i)));
  if (!pool.length) return null;
  const base = { id: `${key}-${slot}`, kind, period: key, slot };
  const item = i => ({ cat: i.cat, id: i.id, name: i.name, price: i.price });
  let type = pickType(kind, tRoll);
  const groups = {};
  for (const i of pool) (groups[i.cat] = groups[i.cat] || []).push(i);
  const bogoCats = Object.keys(groups).filter(c => groups[c].length >= 4);
  if (type === 'bogo' && !bogoCats.length) type = 'pct';
  if ((type === 'combo' && pool.length < 2) || (type === 'cashback' && pool.length < BUNDLE[kind])) type = 'pct';

  if (type === 'free') {
    const cheap = pool.filter(i => i.price <= FREE_CAP[kind]);
    const a = cheap.length ? pickOne(R, cheap) : pool.reduce((m, i) => (i.price < m.price ? i : m));
    return { ...base, type, title: 'Free', text: `${cap(the(a))} is free right now.`, items: [item(a)], pct: 100 };
  }
  if (type === 'pct') {
    const a = pickOne(R, pool);
    const [chance, top] = BETTER_FREE[kind];
    if (better && fRoll < chance && a.price <= top) {
      return { ...base, type: 'free', title: 'Free', text: `${cap(the(a))} is free right now.`, items: [item(a)], pct: 100 };
    }
    const pct = step5(RANGES.pct[kind][better ? 1 : 0], sRoll);
    return { ...base, type, title: `${pct}% off`, text: `Get ${the(a)} for ${pct}% off.`, items: [item(a)], pct };
  }
  if (type === 'combo') {
    const a = pickOne(R, pool), rest = pool.filter(i => i !== a), cheaper = rest.filter(i => i.price <= a.price);
    const b = pickOne(R, cheaper.length ? cheaper : rest);
    const pct = step5(RANGES.combo[kind][better ? 1 : 0], sRoll);
    return pct >= 100
      ? { ...base, type, title: 'Buy 1, get 1 free', text: `Buy ${the(a)} and get ${the(b)} free.`, items: [item(a), item(b)], pct: 100 }
      : { ...base, type, title: `Buy 1, get 1 ${pct}% off`, text: `Buy ${the(a)} and get ${the(b)} for ${pct}% off.`, items: [item(a), item(b)], pct };
  }
  if (type === 'bogo') {
    const c = bogoCats[Math.floor(R() * bogoCats.length)], group = pickSome(R, groups[c], 4);
    const [buy, get] = BOGO[kind][better ? 1 : 0];
    return { ...base, type, title: `Buy ${buy}, get ${get} free`,
      text: `Get all ${buy + get} of these ${KIND_MANY[c] || 'items'} and the ${get === 1 ? 'cheapest one is' : `${get} cheapest are`} free.`,
      items: group.map(item), buy, get };
  }
  // cashback
  const bundle = pickSome(R, pool, BUNDLE[kind]), total = bundle.reduce((s, i) => s + i.price, 0);
  const pct = step5(RANGES.cashback[kind][better ? 1 : 0], sRoll), min = minSpend(total);
  return { ...base, type: 'cashback', title: `${pct}% Orbs back`, text: `Spend ${fmtOrbs(min)}+ Orbs on this bundle and get ${pct}% of it back.`,
    items: bundle.map(item), pct, min };
}

// The deals for this period: deal = { id, kind, type: 'pct' | 'bogo' | 'combo' | 'cashback' | 'free', title, text,
// items: [{ cat, id, name, price }], pct, buy, get, min, period, slot }. The same arguments always give the same deals.
export function dealsFor(kind, now = Date.now(), upgrades = {}, catalog = dealCatalog(kind, now)) {
  const k = kind === 'weekly' ? 'weekly' : 'daily', up = normHolidayUpgrades(upgrades), key = periodKey(k, now), ev = eventAt(now);
  if (!ev || !ev.deals.includes(k)) return [];
  // (again: an event's last deals are those of an earlier day or week once more)
  const start = naturalStart(k, now), back = ev.again && start >= ev.again.from ? 'dw'[k === 'weekly' ? 1 : 0] + ymd(start - ev.again[k] * DAY_MS) + (ev.tag || '') : key;
  const used = new Set(), out = [];
  for (let slot = 0; slot < dealCount(k, up); slot++) {
    const d = makeDeal(ev.seed, k, key, slot, up.better, catalog, used, back);
    if (!d) continue;
    d.items.forEach(i => used.add(keyOf(i)));
    out.push(d);
  }
  return out;
}
export const findDeal = (id, now = Date.now(), upgrades = {}, catalog = dealCatalog(dealKindOf(id), now)) =>
  (DEAL_ID.test(String(id)) ? dealsFor(dealKindOf(id), now, upgrades, catalog).find(d => d.id === id) || null : null);

// ---------- Deal prices ----------
const whole = v => { if (v == null || v === '' || typeof v === 'boolean') return null; const n = Number(v); return Number.isInteger(n) && n >= 0 ? n : null; };
// A price after p% off, in whole Orbs (the same rounding as the Shop's Blessing of Giving)
export const pctOff = (price, pct) => {
  const p = Math.max(0, Math.floor(Number(price) || 0)), q = Math.min(100, Math.max(0, Number(pct) || 0));
  return Math.max(0, p - Math.floor(p * q / 100));
};
// What a deal costs one player right now.
//   priceOf(item) -> the live price, or null when it isn't for sale; owns(item) -> true when they have it (or it's on
//   the way); adjust(price) -> the price after their own discounts (the Blessing of Giving, then the Factory's).
// -> { ok, note, items: [item + { price, owned }], buy: [item + { full, price }] (what would be bought; price is the
//    item's part of the deal's price), full (their full prices), price (after the deal), final (after adjust: what's
//    charged), cashback (Orbs back), ownedAll }. ok is false (with a short note) when the deal can't be used.
export function dealQuote(deal, { priceOf = i => i.price, owns = () => false, adjust = p => p } = {}) {
  const items = (deal && Array.isArray(deal.items) ? deal.items : []).map(i => ({ ...i, price: whole(priceOf(i)), owned: !!owns(i) }));
  const res = { ok: false, note: '', items, buy: [], full: 0, price: 0, final: 0, cashback: 0, ownedAll: items.length > 0 && items.every(i => i.owned) };
  const no = note => Object.assign(res, { note, buy: [], full: 0, price: 0, final: 0, cashback: 0 });
  if (!items.length) return no('That deal is no longer available.');
  if (res.ownedAll) return no(items.length === 1 ? 'You already have it.' : 'You already have all of it.');
  if (items.some(i => i.price == null)) return no('Part of this isn\'t for sale right now.');
  const want = items.filter(i => !i.owned), as = (i, price) => ({ ...i, full: i.price, price });
  if (deal.type === 'free') res.buy = want.map(i => as(i, 0));
  else if (deal.type === 'pct') res.buy = want.map(i => as(i, pctOff(i.price, deal.pct)));
  else if (deal.type === 'cashback') res.buy = want.map(i => as(i, i.price));
  else if (deal.type === 'combo') {
    const [a, b] = items;
    if (a.owned) return no(`You already have ${the(a)}, so you can't use this deal.`);
    if (b.owned) return no(`You already have ${the(b)}.`);
    res.buy = [as(a, a.price), as(b, pctOff(b.price, deal.pct))];
  } else if (deal.type === 'bogo') {
    const sorted = want.slice().sort((x, y) => y.price - x.price || (keyOf(x) < keyOf(y) ? -1 : 1));
    const free = Math.max(0, Math.min(Number(deal.get) || 0, sorted.length - (Number(deal.buy) || 0)));
    if (!free) return no(`You already have too many of these. You need ${(Number(deal.buy) || 0) + 1} you don't have.`);
    res.buy = sorted.map((i, k) => as(i, k >= sorted.length - free ? 0 : i.price));
  } else return no('That deal is no longer available.');
  res.full = res.buy.reduce((s, i) => s + i.full, 0);
  res.price = res.buy.reduce((s, i) => s + i.price, 0);
  const adj = Math.floor(Number(adjust(res.price)));
  res.final = Math.max(0, Math.min(res.price, Number.isFinite(adj) ? adj : res.price));
  if (deal.type === 'cashback') {
    const min = Math.max(0, Number(deal.min) || 0);
    if (res.final < min) { res.note = `Spend at least ${fmtOrbs(min)} Orbs on this to get Orbs back.`; return res; }
    res.cashback = Math.min(res.final, Math.floor(res.final * Math.min(100, Math.max(0, Number(deal.pct) || 0)) / 100));
  }
  res.ok = true;
  return res;
}

// For script.js, which can't import: the same exports on window once a page has loaded this (plus an event).
if (typeof window !== 'undefined' && window && !window.FxHolidayData) {
  window.FxHolidayData = { EVENTS, eventAt, holidayEventOn, isChristmasDay, CHRISTMAS_AT, CHRISTMAS_DAY_END, NEW_YEAR_AT, WINTER_ITEMS, LIMITED_ITEMS,
    LIMITED_ID, addLimited, addEvent, limitedItemById, limitedShop, limitedPrice, DEAL_SHOP_ITEMS, DEAL_CATALOG, dealCatalog,
    HOLIDAY_UPGRADES, normHoliday, normHolidayUpgrades, periodKey, periodStart, periodEnd, dealCount, dealCooldownMs, dealsFor, findDeal,
    dealQuote, pctOff, dealKindOf, fmtOrbs, DEAL_ID };
  try { window.dispatchEvent(new Event('fx-holiday-data')); } catch (_) {}
}
