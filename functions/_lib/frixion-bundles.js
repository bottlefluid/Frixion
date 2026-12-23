// Shop Bundles (#151): a few Shop items sold together for a bit less than they cost one by one. The built-in bundles are
// below; staff (Admin and up) make more, or change these, in the Admin Panel's Shop > Bundles, which saves them in
// config/shopBundles as { [id]: bundle }. A staff entry with a built-in bundle's id takes its place. The buy route's
// buyBundle (functions/api/admin) sells them. script.js has a copy of everything between the two "shared" lines, so change
// both together (supabase/tests/t-bundles.mjs checks they still match).

// ---- shared with script.js: start ----
const BUNDLE_PCT_MIN = 5, BUNDLE_PCT_MAX = 15;      // a discount bundle is 5 to 15% off
const BUNDLE_MAX_ITEMS = 24, BUNDLE_MAX_PRICE = 1e12;
const BUNDLE_ID = /^[A-Za-z0-9_-]{1,40}$/;
const BUNDLE_ITEM_ID = /^(?!__)[A-Za-z0-9_-]{1,100}$/;
// The kinds of Shop item a bundle can hold, and the owned list each one goes in (masks are decorations too)
const BUNDLE_OWNED = {
  decorations: 'ownedDecorations', masks: 'ownedDecorations', nameplates: 'ownedNameplates', profile_effects: 'ownedProfileEffects',
  profile_frames: 'ownedProfileFrames', badges: 'ownedBadges', themes: 'ownedThemes', banners: 'ownedBanners', music: 'ownedMusic',
  pings: 'ownedPings', fonts: 'ownedFonts', titles: 'ownedBadges', avatar: 'ownedAvatar',
};
// Items are 'kind:id', like favorites. pct: % off the items' total; or price: a set number of Orbs instead.
const BUILTIN_BUNDLES = [
  { id: 'blackhole', name: 'Black Hole Bundle', pct: 10,
    desc: 'Everything in the black hole set: the theme, banner, avatar decoration, nameplate, profile effect, frame, badge and title.',
    items: ['themes:blackhole', 'banners:blackhole', 'decorations:pocket-blackhole', 'nameplates:blackhole', 'profile_effects:fx-blackhole', 'profile_frames:eventhorizon', 'badges:blackhole', 'titles:ttl_stareater'] },
  { id: 'water', name: 'Water Bundle', pct: 10,
    desc: 'Everything in the water set: the theme, banner, avatar decoration, nameplate, profile effect, frame, badge and title.',
    items: ['themes:water', 'banners:water', 'decorations:water-bubbles', 'nameplates:water', 'profile_effects:fx-water', 'profile_frames:riptide', 'badges:water', 'titles:ttl_deepdiver'] },
  { id: 'tornado', name: 'Tornado Bundle', pct: 10,
    desc: 'Everything in the tornado set: the theme, banner, avatar decoration, nameplate, profile effect, frame, badge and title.',
    items: ['themes:tornado', 'banners:tornado', 'decorations:tiny-tornado', 'nameplates:tornado', 'profile_effects:fx-tornado', 'profile_frames:cyclone', 'badges:tornado', 'titles:ttl_whirlwind'] },
];
const bundleHas = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
// 'kind:id' as [kind, id], or null when it isn't a Shop item
function bundleItemKey(k) {
  if (typeof k !== 'string') return null;
  const i = k.indexOf(':'), cat = k.slice(0, i), id = k.slice(i + 1);
  return i > 0 && bundleHas(BUNDLE_OWNED, cat) && BUNDLE_ITEM_ID.test(id) ? [cat, id] : null;
}
const bundleText = (s, most) => (typeof s === 'string' ? s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, most) : '');
// A bundle as staff saved it (or a built-in one), checked and tidied, or null when it can't be sold: it needs a name, 2 to
// 24 different items, and a whole-number discount of 5 to 15% or a whole-number price (a price wins when both are there).
function cleanBundle(id, raw) {
  if (!BUNDLE_ID.test(String(id)) || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = bundleText(raw.name, 60), seen = new Set(), items = [];
  for (const k of Array.isArray(raw.items) ? raw.items : []) {
    const p = bundleItemKey(k), slot = p && BUNDLE_OWNED[p[0]] + ':' + p[1];
    if (!p || seen.has(slot)) continue;
    seen.add(slot); items.push(p[0] + ':' + p[1]);
  }
  const price = Number.isSafeInteger(raw.price) && raw.price >= 0 && raw.price <= BUNDLE_MAX_PRICE ? raw.price : null;
  const pct = price == null && Number.isInteger(raw.pct) && raw.pct >= BUNDLE_PCT_MIN && raw.pct <= BUNDLE_PCT_MAX ? raw.pct : null;
  if (!name || items.length < 2 || items.length > BUNDLE_MAX_ITEMS || (price == null && pct == null)) return null;
  return { id: String(id), name, desc: bundleText(raw.desc, 200), items, pct, price, disabled: raw.disabled === true };
}
// One bundle by id: staff's version when they saved a good one, else the built-in one (null when there's neither)
function findBundle(id, staff) {
  const s = staff && typeof staff === 'object' ? staff : {}, built = BUILTIN_BUNDLES.find(b => b.id === id);
  const b = (bundleHas(s, id) && cleanBundle(id, s[id])) || (built && cleanBundle(id, built));
  return b ? { ...b, builtin: !!built } : null;
}
// Every bundle: the built-in ones first, then staff-made ones, newest first (hidden ones too: the Shop leaves those out)
function allBundles(staff) {
  const s = staff && typeof staff === 'object' ? staff : {}, at = id => Number(s[id] && s[id].createdAt) || 0;
  const mine = Object.keys(s).filter(id => !BUILTIN_BUNDLES.some(b => b.id === id)).sort((a, b) => at(b) - at(a));
  return [...BUILTIN_BUNDLES.map(b => b.id), ...mine].map(id => findBundle(id, s)).filter(Boolean);
}
// "Mini Bundle" for 2 or 3 items, "Bundle" for 4 or more
const bundleKind = b => (b.items.length < 4 ? 'Mini Bundle' : 'Bundle');
// What a bundle costs. priceFor(kind, id) is an item's own price (null: it isn't for sale, and so neither is the bundle);
// owns(kind, id) says whether the buyer has it already. Items they own are left out and the discount comes off the rest;
// a set price shrinks by the share of the full price they already own. shopPct (the Blessing of Giving) comes off last,
// as on any Shop buy. Returns { full, rest, price, buy: the 'kind:id' still to get, owned } or null.
function bundleQuote(b, priceFor, owns, shopPct) {
  let full = 0, rest = 0;
  const buy = [];
  for (const k of b.items) {
    const [cat, id] = bundleItemKey(k), p = priceFor(cat, id);
    if (!(Number.isSafeInteger(p) && p >= 0)) return null;
    full += p;
    if (!owns(cat, id)) { rest += p; buy.push(k); }
  }
  let price = b.price != null
    ? (full > 0 ? Math.round(b.price * rest / full) : Math.round(b.price * buy.length / b.items.length))
    : rest - Math.floor(rest * b.pct / 100);
  const off = Number(shopPct) || 0;
  if (off > 0 && price > 0) price -= Math.floor(price * off / 100);
  return { full, rest, price, buy, owned: b.items.length - buy.length };
}
// The % a bundle saves against its items' total, to the nearest whole number (below 0: it costs more), or null when its
// items are all free
function bundleSavePct(b, full) {
  if (b.price == null) return b.pct;
  return full > 0 ? Math.round((1 - b.price / full) * 100) : null;
}
// ---- shared with script.js: end ----

export {
  BUNDLE_PCT_MIN, BUNDLE_PCT_MAX, BUNDLE_MAX_ITEMS, BUNDLE_MAX_PRICE, BUNDLE_ID, BUNDLE_OWNED, BUILTIN_BUNDLES,
  bundleItemKey, cleanBundle, findBundle, allBundles, bundleKind, bundleQuote, bundleSavePct,
};
