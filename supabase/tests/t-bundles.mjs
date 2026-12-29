// Shop Bundles (#151): the bundle rules and price math (functions/_lib/frixion-bundles.js), that script.js's copy of them
// still matches, and buying bundles through the buy route (functions/api/admin, buyBundle) against a database of its own:
// PGlite with Frixion's SQL, with the route called right here in this process. It opens no ports and needs no
// emulators, so it can run while the local setup (serve.mjs) is up.
// Run: set PGLITE (see harness.mjs), then node supabase/tests/t-bundles.mjs
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeDb, section, check, summary } from './harness.mjs';
import * as B from '../../functions/_lib/frixion-bundles.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = f => fs.readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n');

// ---------------- the rules and the math ----------------
section('Bundle rules and price math (frixion-bundles.js)');
const two = ['themes:blackhole', 'badges:blackhole'];
check('a bundle needs a name, 2+ items and a discount or a price', !!B.cleanBundle('b1', { name: 'X', items: two, pct: 10 })
  && !B.cleanBundle('b1', { name: '', items: two, pct: 10 }) && !B.cleanBundle('b1', { name: 'X', items: ['themes:blackhole'], pct: 10 })
  && !B.cleanBundle('b1', { name: 'X', items: two }));
check('the discount is a whole number from 5 to 15',
  [5, 10, 15].every(pct => B.cleanBundle('b1', { name: 'X', items: two, pct })) && [4, 16, 9.5, '10', -10].every(pct => !B.cleanBundle('b1', { name: 'X', items: two, pct })));
check('a set price is any whole number of Orbs from 0 (and wins over a discount)',
  B.cleanBundle('b1', { name: 'X', items: two, price: 0 }).price === 0 && B.cleanBundle('b1', { name: 'X', items: two, price: 123456, pct: 10 }).pct === null
  && [-1, 1.5, 1e13, '500'].every(price => !B.cleanBundle('b1', { name: 'X', items: two, price })));
const many = Array.from({ length: 25 }, (_, i) => 'themes:t' + i);
check('24 items at most', !!B.cleanBundle('b1', { name: 'X', items: many.slice(0, 24), pct: 5 }) && !B.cleanBundle('b1', { name: 'X', items: many, pct: 5 }));
const tidy = B.cleanBundle('b1', { name: '  <b>Big</b>   Set ', desc: 'a\n\nb', items: ['decorations:hat', 'masks:hat', 'themes:x', 'themes:x', 'nope:y', 'themes:__z', 42], pct: 10 });
check('names are tidied, and an item is only in once (a mask and a decoration share one owned list)',
  tidy && tidy.name === 'bBig/b Set' && tidy.desc === 'a b' && JSON.stringify(tidy.items) === '["decorations:hat","themes:x"]', tidy);
check('bad bundle ids are refused', !B.cleanBundle('../x', { name: 'X', items: two, pct: 10 }) && !B.cleanBundle('a'.repeat(41), { name: 'X', items: two, pct: 10 }));

const prices = { 'themes:a': 1500, 'decorations:b': 750, 'nameplates:c': 800, 'badges:d': 3000 };
const priceFor = (cat, id) => (prices[cat + ':' + id] != null ? prices[cat + ':' + id] : null);
const none = () => false;
const pctB = B.cleanBundle('p', { name: 'P', items: Object.keys(prices), pct: 10 });
let q = B.bundleQuote(pctB, priceFor, none, 0);
check('discount: 10% off 6,050 is 5,445', q.full === 6050 && q.rest === 6050 && q.price === 5445 && q.buy.length === 4 && q.owned === 0, q);
q = B.bundleQuote(pctB, priceFor, (cat, id) => id === 'a' || id === 'd', 0);
check('owning some: the discount comes off the rest only (1,550 -> 1,395)', q.rest === 1550 && q.price === 1395 && q.owned === 2 && q.buy.join() === 'decorations:b,nameplates:c', q);
q = B.bundleQuote(pctB, priceFor, () => true, 0);
check('owning it all: nothing left to buy', q.buy.length === 0 && q.price === 0 && q.owned === 4, q);
q = B.bundleQuote(pctB, priceFor, none, 4);
check('the Blessing of Giving comes off last (5,445 -> 5,228)', q.price === 5445 - Math.floor(5445 * 4 / 100) && q.price === 5228, q);
const setB = B.cleanBundle('s', { name: 'S', items: Object.keys(prices), price: 3025 });
q = B.bundleQuote(setB, priceFor, none, 0);
check('a set price is the price', q.price === 3025 && B.bundleSavePct(setB, q.full) === 50, q);
q = B.bundleQuote(setB, priceFor, (cat, id) => id === 'd', 0);
check('a set price shrinks by the share already owned (3,025 x 3,050 / 6,050 = 1,525)', q.price === 1525, q);
const dearB = B.cleanBundle('m', { name: 'M', items: two, price: 9000 });
check('a set price can cost more than the items (-50%: 50% more)', B.bundleSavePct(dearB, 6000) === -50 && B.bundleSavePct(pctB, 1) === 10);
check('a missing item means the bundle isn\'t for sale', B.bundleQuote(B.cleanBundle('x', { name: 'X', items: ['themes:a', 'themes:gone'], pct: 5 }), priceFor, none, 0) === null);
const freeB = B.cleanBundle('f', { name: 'F', items: ['themes:f1', 'themes:f2'], price: 100 });
q = B.bundleQuote(freeB, () => 0, (cat, id) => id === 'f1', 0);
check('free items with a set price: shared out by how many are left', q.price === 50 && B.bundleSavePct(freeB, 0) === null, q);
check('Mini Bundle for 2 or 3 items, Bundle for 4 or more', B.bundleKind(dearB) === 'Mini Bundle' && B.bundleKind(pctB) === 'Bundle');

const staff = {
  blackhole: { name: 'Cheap Hole', items: two, pct: 15 },
  water: { name: 'Broken', items: ['themes:water'], pct: 10 },
  older: { name: 'Older', items: two, pct: 5, createdAt: 1 },
  newer: { name: 'Newer', items: two, price: 10, createdAt: 2, disabled: true },
};
const all = B.allBundles(staff);
check('staff can change a built-in bundle (same id), and a broken change leaves the built-in one',
  B.findBundle('blackhole', staff).name === 'Cheap Hole' && B.findBundle('blackhole', staff).builtin && B.findBundle('water', staff).name === 'Water Bundle');
check('every bundle: built-in first, then staff-made ones newest first (hidden ones flagged)',
  all.map(b => b.id).join() === 'blackhole,water,tornado,newer,older' && all[3].disabled === true && !all[4].builtin, all.map(b => b.id));
check('an unknown bundle is null', B.findBundle('nope', staff) === null && B.findBundle('nope', null) === null);

// ---------------- script.js has the same copy ----------------
section('script.js keeps the same copy');
const script = read('script.js'), lib = read('functions/_lib/frixion-bundles.js');
const between = (text, a, b) => { const i = text.indexOf(a), j = text.indexOf(b); return i >= 0 && j > i ? text.slice(i + a.length, j).trim() : null; };
const pageCopy = between(script, '// ---- shared with functions/_lib/frixion-bundles.js: start ----', '// ---- shared with functions/_lib/frixion-bundles.js: end ----');
const libCopy = between(lib, '// ---- shared with script.js: start ----', '// ---- shared with script.js: end ----');
check('the bundle code in script.js is the same as the server\'s', !!pageCopy && pageCopy === libCopy,
  pageCopy && libCopy && (() => { const a = pageCopy.split('\n'), b = libCopy.split('\n'); const i = a.findIndex((l, k) => l !== b[k]); return { line: i, page: a[i], lib: b[i] }; })());
// every built-in bundle's items are built into script.js (a theme, a badge row, ...)
const missing = B.BUILTIN_BUNDLES.flatMap(b => b.items).filter(k => {
  const [cat, id] = k.split(':');
  return cat === 'badges' ? !script.includes(`['${id}', `) : cat === 'titles' ? !script.includes(`['${id.replace('ttl_', '')}', `) : !script.includes(`{ id: '${id}', `);
});
check('every item in a built-in bundle is in script.js', missing.length === 0, missing);
// the bundles' titles: the server has their prices too, for when shopPrices/builtin doesn't
const setTitles = new Function('return ' + /const SET_TITLES = (\{[^}]*\});/.exec(read('functions/api/admin/[[path]].js'))[1])();
const bundleTitles = B.BUILTIN_BUNDLES.flatMap(b => b.items).filter(k => k.startsWith('titles:')).map(k => k.slice(7));
check('every built-in bundle has one title, and the server\'s prices for them are script.js\'s', bundleTitles.length === B.BUILTIN_BUNDLES.length && Object.keys(setTitles).sort().join() === [...bundleTitles].sort().join()
  && bundleTitles.every(id => new RegExp(`\\['${id.replace('ttl_', '')}', '[^']+', ${setTitles[id]}, `).test(script)), { setTitles, bundleTitles });
// (css-parts/bundles.css until it's added to style.css on merging, then style.css)
const css = ['css-parts/bundles.css', 'style.css'].filter(f => fs.existsSync(ROOT + f)).map(read).join('\n');
check('the new sets have their looks in the CSS',
  ['.nameplate-water', '.nameplate-tornado', '.frame-riptide', '.frame-cyclone', 'body.shop-anim-water', 'body.shop-anim-tornado', '.bundle-card', '.bnd-was', '.tt-stareater', '.tt-deepdiver', '.tt-whirlwind']
    .every(s => css.includes(s)) && /html\[data-epilepsy\][^{]*\.frame-riptide/.test(css) && /html\[data-epilepsy\][^{]*\.tt-set/.test(css));

// ---------------- buying one through the server ----------------
section('Buying bundles (functions/api/admin buy route, buyBundle)');
const db = await makeDb();
const SB = 'http://supabase.test';
// PostgREST's part, the way supabase/local/serve.mjs does it: one rpc at a time, as the server (service_role)
let chain = Promise.resolve();
const locked = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const statusFor = code => (code === '42501' ? 403 : code === '23505' || code === '23503' ? 409 : code === 'P0001' ? 400 : /^(P0|XX)/.test(code) ? 500 : 400);
async function rpcHere(name, args) {
  const keys = Object.keys(args || {});
  const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})::text as r`;
  const params = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  return locked(async () => {
    await db.exec('begin');
    try {
      await db.exec('set local role service_role');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: 'service_role' })]);
      const r = await db.query(sql, params);
      await db.exec('commit');
      return { status: 200, text: r.rows[0].r == null ? 'null' : r.rows[0].r };
    } catch (e) {
      await db.exec('rollback').catch(() => {});
      return { status: statusFor(e.code || 'XX000'), text: JSON.stringify({ code: e.code || 'XX000', message: e.message }) };
    }
  });
}
globalThis.fetch = async (url, init) => {
  const u = String(url), pre = SB + '/rest/v1/rpc/';
  if (!u.startsWith(pre)) throw new Error('this test has no network: ' + u);
  const out = await rpcHere(u.slice(pre.length), init && init.body ? JSON.parse(init.body) : {});
  return new Response(out.text, { status: out.status, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await rpcHere(name, args); const j = JSON.parse(r.text); if (r.status !== 200) throw new Error(name + ': ' + r.text); return j; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const doc = async path => { const g = await rpc('fx_get', { path }); return g.exists ? g.data : null; };

const { onRequest } = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-key', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1' };
async function call(route, body) {
  const res = await onRequest({ request: new Request('https://frixion.test/api/admin/' + route, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }),
    env: ENV, params: { path: route.split('/') } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
// the emulator's kind of sign-in token: not signed, only read (TEST_TOKENS)
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const t = Math.floor(Date.now() / 1000); return `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: 'uid-' + name.toLowerCase(), n: name, iat: t, exp: t + 3600 })}.x`; };
async function person(name, extra = {}) {
  // (everyone has Instant Orders unless a check says otherwise: buying by delivery, #128, is checked at the end)
  await put(`users/${name}`, { username: name, authUid: 'uid-' + name.toLowerCase(), avatarColor: '#5865f2', theme: 'dark', op: false, orbs: 50000, friends: [], banned: false, createdAt: { $t: Date.now() - 864e6 }, delivery: { upgrades: { instant: true } }, ...extra });
  await put(`accounts/uid-${name.toLowerCase()}`, { username: name, at: Date.now() });
  const tok = tokenOf(name);
  const s = await call('bank', { token: tok, action: 'summary' });
  const main = s.cards && s.cards.find(c => c.isMain);
  if (main) await call('bank', { token: tok, action: 'set_default_method', cardId: main.id });
  return tok;
}
const P = { themes: { blackhole: 1500, water: 1500, tornado: 1600, plain: 200 }, decorations: { 'pocket-blackhole': 750, 'water-bubbles': 700, 'tiny-tornado': 750 },
  nameplates: { blackhole: 800, water: 750, tornado: 800 }, profile_effects: { 'fx-blackhole': 3600, 'fx-water': 3400, 'fx-tornado': 3600 },
  profile_frames: { eventhorizon: 800, riptide: 800, cyclone: 850 }, badges: { blackhole: 3000, water: 2800, tornado: 3000 },
  banners: { blackhole: 1000, water: 1000, tornado: 1000 } };
await put('shopPrices/builtin', { v: '9.9.9', p: P });   // (without the bundles' titles, as before a staff app has saved them)
const fee = n => (n > 0 ? Math.max(1, Math.ceil(n / 100)) : 0);   // (Frixion Bank's main card: 1% Shop tax)

const SHOWN = 1e6;   // (what the page showed, more than any bundle costs; the check on it is below)
const ana = await person('Ana');
let x = await call('buy', { token: ana, bundle: 'blackhole', price: SHOWN });
let p = await doc('users/Ana');
check('the Black Hole Bundle: 10% off 13,950 is 12,555 (+1% tax)', x.status === 200 && x.ok && x.price === 12555 && x.full === 13950 && x.rest === 13950
  && x.fee === fee(12555) && x.totalCharged === 12555 + fee(12555) && x.orbs === 50000 - 12555 - fee(12555) && p.orbs === x.orbs, x);
check('...and all 8 items are owned, the title too, in one write, with nothing equipped', p.ownedThemes.includes('blackhole') && p.ownedBanners.includes('blackhole') && p.ownedDecorations.includes('pocket-blackhole')
  && p.ownedNameplates.includes('blackhole') && p.ownedProfileEffects.includes('fx-blackhole') && p.ownedProfileFrames.includes('eventhorizon')
  && p.ownedBadges.includes('blackhole') && p.ownedBadges.includes('ttl_stareater') && !p.equippedTheme && !p.equippedTitle && Array.isArray(p.equippedBadges) && p.equippedBadges.length === 0, p);
x = await call('buy', { token: ana, bundle: 'blackhole', price: SHOWN });
check('a second time: there\'s nothing left in it to buy', x.status === 409 && /already own everything/.test(x.error), x);

// the page says which price it showed, and nobody is charged more than that (2026-12-22: the titles made every bundle cost more)
const gil = await person('Gil');
const old = [];
for (const price of [11654, undefined, '99999', null]) old.push(await call('buy', { token: gil, bundle: 'water', price }));
p = await doc('users/Gil');
check('a page that shows an old, lower price, or sends none: told to reload, and nothing is charged', old.every(r => r.status === 409 && /Reload Frixion/.test(r.error)) && p.orbs === 50000 && !p.ownedThemes, old);
x = await call('buy', { token: gil, bundle: 'water', price: 11655 });
check('...and the price it really costs goes through', x.ok && x.price === 11655, x);

const ben = await person('Ben', { ownedThemes: ['water'], ownedBadges: ['star'], equippedBadges: ['star'] });
x = await call('buy', { token: ben, bundle: 'water', price: SHOWN });
p = await doc('users/Ben');
check('owning the Water theme already: 10% off the other 11,450 is 10,305', x.ok && x.full === 12950 && x.rest === 11450 && x.price === 10305 && x.items.length === 7 && !x.items.includes('themes:water'), x);
check('...the rest are added, and badges already on show stay as they were', p.ownedBadges.join() === 'star,water,ttl_deepdiver' && p.equippedBadges.join() === 'star'
  && p.ownedThemes.join() === 'water' && p.ownedDecorations.join() === 'water-bubbles' && p.orbs === 50000 - 10305 - fee(10305), p);

// someone who bought the whole set before it had a banner or a title: only those are left to pay for
const oldSet = await person('Olds', { ownedThemes: ['tornado'], ownedDecorations: ['tiny-tornado'], ownedNameplates: ['tornado'], ownedProfileEffects: ['fx-tornado'], ownedProfileFrames: ['cyclone'], ownedBadges: ['tornado'] });
x = await call('buy', { token: oldSet, bundle: 'tornado', price: SHOWN });
check('a set from before it had a banner or a title: those two alone, 10% off (2,880)', x.ok && x.price === 2880 && x.items.join() === 'banners:tornado,titles:ttl_whirlwind', x);
x = await call('buy', { token: oldSet, cat: 'titles', id: 'ttl_deepdiver' });
check('a bundle\'s title alone costs its own price (2,000)', x.ok && x.price === 2000 && (await doc('users/Olds')).ownedBadges.includes('ttl_deepdiver'), x);
await put('shopPrices/builtin', { v: '9.9.9', p: { ...P, titles: { ttl_deepdiver: 1200 } } });
x = await call('buy', { token: ana, cat: 'titles', id: 'ttl_deepdiver' });
check('...or what the saved price list says, when it has one', x.ok && x.price === 1200, x);
await put('shopPrices/builtin', { v: '9.9.9', p: P });

// a price staff changed in the Shop editor (config/shopOverrides) counts at once, before an Owner's app has saved the list again
await put('config/shopOverrides', { themes__plain: { name: 'Plain', price: 100 }, nameplates__water: { price: 1000 }, badges__star: { price: -5 }, themes__nothere: { price: 1 } });
const eda = await person('Eda');
x = await call('buy', { token: eda, cat: 'themes', id: 'plain' });
check('staff lowered a built-in theme from 200 to 100: 100 is charged', x.ok && x.price === 100, x);
x = await call('buyall', { token: eda, cat: 'nameplates', ids: ['blackhole', 'water'] });
check('Buy All counts it too, a raised one here (800 + 1,000)', x.ok && x.total === 1800, x);
x = await call('buy', { token: eda, cat: 'themes', id: 'nothere' });
check('an edit alone doesn\'t put something up for sale', x.status === 404, x);
await put('config/shopOverrides', {});
x = await call('buy', { token: await person('Fay'), cat: 'themes', id: 'plain' });
check('reset: the built-in price again (200)', x.ok && x.price === 200, x);

// staff-made bundles (config/shopBundles), with a staff-made theme and mask priced from their own documents
await put('shopThemes/sea_glass', { name: 'Sea Glass', desc: 'T', price: 300, colors: ['#113344', '#225566'], angle: 90, createdBy: 'Ana' });
await put('shopDecorations/snorkel', { name: 'Snorkel', desc: 'M', price: 450, mask: true, image: 'https://res.cloudinary.com/a97nqv9w/image/upload/x.png', createdBy: 'Ana' });
await put('config/shopBundles', {
  deep: { name: 'Deep Dive', desc: 'A set price', items: ['themes:sea_glass', 'masks:snorkel', 'nameplates:water'], price: 1000, createdAt: 2 },
  pricey: { name: 'Pricey Pair', items: ['themes:plain', 'nameplates:tornado'], price: 5000, createdAt: 3 },
  greedy: { name: 'Too Good', items: ['themes:plain', 'badges:water'], pct: 50 },
  tiny: { name: 'Too Small', items: ['themes:plain', 'badges:water'], pct: 3 },
  hidden: { name: 'Hidden', items: ['themes:plain', 'badges:water'], pct: 10, disabled: true },
  gone: { name: 'Gone', items: ['themes:plain', 'themes:not_for_sale'], pct: 10 },
  tornado: { name: 'Storm Deal', items: ['themes:tornado', 'decorations:tiny-tornado', 'profile_frames:cyclone'], pct: 15 },
});
const cal = await person('Cal', { ownedNameplates: ['water'] });
x = await call('buy', { token: cal, bundle: 'deep', price: SHOWN });
p = await doc('users/Cal');
check('a set price, shrunk by what they own: 1,000 x 750 / 1,500 = 500', x.ok && x.full === 1500 && x.rest === 750 && x.price === 500, x);
check('...and a mask goes in the decorations list, like a bought mask', p.ownedDecorations.includes('snorkel') && p.ownedThemes.includes('sea_glass') && p.orbs === 50000 - 500 - fee(500), p);
x = await call('buy', { token: cal, bundle: 'pricey', price: SHOWN });
check('a set price can be more than the items cost one by one (5,000 for 1,000 of items)', x.ok && x.full === 1000 && x.price === 5000, x);
x = await call('buy', { token: cal, bundle: 'tornado', price: SHOWN });
check('staff changed the built-in Tornado bundle: their items and their 15% count', x.ok && x.full === 3200 && x.price === 3200 - 480 && x.items.length === 3, x);
for (const id of ['greedy', 'tiny']) {
  x = await call('buy', { token: cal, bundle: id });
  check(`a discount outside 5 to 15% isn't sold (${id})`, x.status === 404, x);
}
x = await call('buy', { token: cal, bundle: 'hidden', price: SHOWN });
check('a hidden bundle isn\'t sold', x.status === 404, x);
x = await call('buy', { token: cal, bundle: 'gone', price: SHOWN });
check('one item not for sale: the bundle isn\'t either', x.status === 404 && /isn't for sale/.test(x.error), x);
for (const id of ['nope', '../users/Ana', '', 7]) {
  x = await call('buy', { token: cal, bundle: id });
  check(`an unknown bundle (${JSON.stringify(id)})`, x.status === 404, x);
}

const dee = await person('Dee', { orbs: 100 });
x = await call('buy', { token: dee, bundle: 'blackhole', price: SHOWN });
p = await doc('users/Dee');
check('not enough Orbs: declined, and nothing changes', x.status === 402 && /INSUFFICIENT FUNDS/.test(x.error) && p.orbs === 100 && !p.ownedThemes, x);

const eve = await person('Eve', { buffs: { given: 10000, got: 0, gifts: 3, gotGifts: 0, giving: { t: 2, until: Date.now() + 1e6 } } });
x = await call('buy', { token: eve, bundle: 'blackhole', price: SHOWN });
check('the Blessing of Giving II (4% off) counts on bundles too: 12,555 -> 12,053', x.ok && x.price === 12555 - Math.floor(12555 * 4 / 100) && x.price === 12053, x);
x = await call('buy', { token: eve, cat: 'themes', id: 'plain' });
check('buying one item the usual way still works', x.ok && x.price === 192, x);
x = await call('buy', { token: tokenOf('Nobody'), bundle: 'blackhole', price: SHOWN });
check('no account: refused', x.status === 403, x);

// #128: without Instant Orders a bundle comes by delivery like any Shop buy: one truck, nothing owned yet, each item
// carrying its share of the price (so a cancel refunds exactly what was paid), and what's on its way counts as had
const fay = await person('Fay', { delivery: {}, ownedThemes: ['water'] });
x = await call('buy', { token: fay, bundle: 'water', price: SHOWN });
p = await doc('users/Fay');
const dl = Array.isArray(x.deliveries) ? x.deliveries : [], stored = Array.isArray(p.deliveries) ? p.deliveries : [];
check('#128: a bundle comes by delivery: the rest (7 items) on one truck, charged now (10,305 + tax), nothing new owned yet',
  x.ok && x.price === 10305 && dl.length === 7 && new Set(dl.map(d => d.order)).size === 1 && stored.length === 7 && stored.reduce((a, d) => a + d.price, 0) === 10305
  && p.orbs === 50000 - 10305 - fee(10305) && p.ownedThemes.join() === 'water' && !p.ownedNameplates, { x, p });
x = await call('buy', { token: fay, bundle: 'water', price: SHOWN });
check('#128: ...buying it again while the rest is on its way: nothing to pay for (409)', x.status === 409 && /on its way/.test(x.error || ''), x);
x = await call('buy', { token: fay, cat: 'nameplates', id: 'water' });
check('#128: ...and its nameplate alone can\'t be bought again while it\'s coming (409)', x.status === 409, x);

process.exit(summary() ? 1 : 0);
