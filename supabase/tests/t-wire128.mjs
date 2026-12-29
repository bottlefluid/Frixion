// #128 wave 2, wired into the server (functions/api/admin/[[path]].js): the 'delivery' and 'holiday' routes, Shop buys
// that now come by delivery (buy, buyall, giftshop), the Factory's discount on prices, card numbers kept off users docs,
// frozen cards (forever freezes, and the owner's freezes vs the Tripwire's), the six new eggs, and the SQL draft
// (supabase/sql/022_v487.sql). No local stack needed: PGlite (harness.mjs) with all of Frixion's SQL (022 included),
// and the router called in this process with its Supabase calls answered by that database.
// Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-wire128.mjs
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, allow, deny, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
// (makeDb runs every numbered file, 022_v487.sql included)

// ---------- the router's database calls, answered by PGlite (one at a time: one connection, one transaction each) ----------
const SB = 'http://supabase.test';
let lock = Promise.resolve();
const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url);
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(u);
  if (!m) throw new Error('this test has no network: ' + u);
  const args = JSON.parse(String(init.body || '{}'));
  const keys = Object.keys(args);
  const sql = `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`;
  const params = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  const r = await serial(() => as(db, 'server', sql, params));
  const head = { 'Content-Type': 'application/json' };
  if (!r.ok) return new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
  return new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head });
};
const rpc = async (name, args) => {
  const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  const j = await r.json();
  if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j));
  return j;
};
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = (path, data) => rpc('fx_commit', { writes: [{ path, update: data }] });

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: now, exp: now + 3600 })}.x`;
};
async function call(route, body) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify(body || {}) }), env: ENV, params: { path: [route] } });
  const j = await res.json().catch(() => ({}));
  return { status: res.status, ...j };
}
const J = x => JSON.stringify(x);
const PAN16 = /\d{16}/;

// ---------- people and prices ----------
const PEOPLE = { Ann: { orbs: 100000 }, Bob: { orbs: 1000 }, Sam: { orbs: 5000, op: true }, Zoe: { orbs: 100 } };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), ...extra }]);
}
const T = Object.fromEntries(Object.keys(PEOPLE).map(n => [n, tokenOf(n)]));
await put('shopPrices/builtin', { p: { themes: { midnight_test: 100, dawn_test: 200, noon_test: 300, dusk_test: 400, eve_test: 500 } } });
const MAIN = {};
for (const n of ['Ann', 'Bob', 'Sam']) {
  const s = await call('bank', { token: T[n], action: 'summary' });
  MAIN[n] = s.cards && s.cards.find(c => c.isMain);
  if (MAIN[n]) await call('bank', { token: T[n], action: 'set_default_method', cardId: MAIN[n].id });
}
check('setup: everyone has a Main card to pay with', ['Ann', 'Bob', 'Sam'].every(n => MAIN[n] && /^\d{16}$/.test(MAIN[n].id)), MAIN);

// ---------------------------------------------------------------- 1
section('1. The new routes answer');
let x = await call('delivery', { token: T.Ann, action: 'status' });
check('delivery status: nothing on its way, 5:00 at most, no Skip switch for a player',
  x.status === 200 && x.ok && Array.isArray(x.deliveries) && !x.deliveries.length && x.settings && x.settings.maxMs === 300000 && x.canSkip === false, x);
x = await call('holiday', { token: T.Ann, action: 'status' });
check('holiday status: the Winter Shop and the deals', x.status === 200 && Array.isArray(x.winter) && x.winter.length > 0 && Array.isArray(x.daily), x);
x = await call('delivery', { token: 'nope', action: 'status' });
check('...and no sign-in, no answer', x.status === 401, x);

// ---------------------------------------------------------------- 2
section('2. A player\'s Shop buy comes by delivery');
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'midnight_test' });
const fee1 = Number(x.fee) || 0;
check('buy: charged now, arrives in 5:00, carries the deliveries and the server\'s clock',
  x.ok && x.price === 100 && Array.isArray(x.deliveries) && x.deliveries.length === 1 && x.deliveries[0].cat === 'themes' && x.deliveries[0].item === 'midnight_test'
  && Math.abs(x.deliveries[0].readyAt - x.now - 300000) < 3000 && x.orbs === 100000 - 100 - fee1, x);
let ann = await doc('users/Ann');
check('...not owned yet, and on her list paid from her Orbs (Main card)',
  !(ann.ownedThemes || []).includes('midnight_test') && ann.orbs === 100000 - 100 - fee1 && ann.deliveries.length === 1 && ann.deliveries[0].paid[0].src === 'orbs', ann);
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'midnight_test' });
check('the same item again while it\'s on its way: 409', x.status === 409 && /on its way/.test(x.error || ''), x);

section('3. The Factory\'s discount');
await upd('users/Ann', { delivery: { donated: 50000 } });
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'dawn_test' });
check('5% from 50,000 donated: 200 costs 190', x.ok && x.price === 190 && x.deliveries.length === 1, x);

section('4. Buy All');
x = await call('buyall', { token: T.Ann, cat: 'themes', ids: ['midnight_test', 'noon_test', 'dusk_test'] });
check('skips what\'s on its way, sends the rest at the Factory price (285 + 380)',
  x.ok && J([...(x.bought || [])].sort()) === J(['dusk_test', 'noon_test']) && x.total === 665 && x.deliveries.length === 2, x);
x = await call('buyall', { token: T.Ann, cat: 'themes', ids: ['midnight_test', 'noon_test'] });
check('...and with everything on its way, there\'s nothing to buy', x.status === 409 && /on their way/.test(x.error || ''), x);

section('5. Arriving');
await as(db, 'server', `update public.users set data = jsonb_set(data, '{deliveries}', (select jsonb_agg(jsonb_set(e, '{readyAt}', '1'::jsonb)) from jsonb_array_elements(data->'deliveries') e)) where id = 'Ann'`);
x = await call('delivery', { token: T.Ann, action: 'claim' });
ann = await doc('users/Ann');
check('once they\'re due, claim hands all 4 over and empties the list',
  x.ok && (x.granted || []).length === 4 && ['midnight_test', 'dawn_test', 'noon_test', 'dusk_test'].every(id => (ann.ownedThemes || []).includes(id)) && !(ann.deliveries || []).length, { x, ann });
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'midnight_test' });
check('...and now it\'s owned: 409 "You already own this."', x.status === 409 && /already own/.test(x.error || ''), x);

section('6. Instant Orders and staff Skip delivery');
await upd('users/Bob', { delivery: { upgrades: { instant: true } } });
x = await call('buy', { token: T.Bob, cat: 'themes', id: 'midnight_test' });
check('Instant Orders: owned at once, no deliveries in the answer', x.ok && !x.deliveries && ((await doc('users/Bob')).ownedThemes || []).includes('midnight_test'), x);
x = await call('delivery', { token: T.Ann, action: 'skip', on: true });
check('a player can\'t switch on Skip delivery', x.status === 403, x);
x = await call('delivery', { token: T.Sam, action: 'skip', on: true });
check('staff can', x.ok && x.skip === true && x.canSkip === true, x);
x = await call('buy', { token: T.Sam, cat: 'themes', id: 'midnight_test' });
check('...and then their buys are instant', x.ok && !x.deliveries && ((await doc('users/Sam')).ownedThemes || []).includes('midnight_test'), x);

// ---------------------------------------------------------------- 6b
section('6b. Limited Holiday items on a wish list');
{
  const { limitedPrice, limitedItemById } = await import('../../holiday-data.js');
  const it = limitedItemById('wtr_np_frost'), on = limitedPrice(it, Date.now()) != null;
  await upd('users/Sam', { orbs: 100000 });
  await upd('users/Zoe', { favorites: ['nameplates:wtr_np_frost', 'freethemes:dark', 'pings:__default__'] });
  x = await call('giftshop', { token: T.Sam, to: 'Zoe', cat: 'nameplates', id: 'wtr_np_frost' });
  const zoe = await doc('users/Zoe'), sam = await doc('users/Sam');
  check('one can be bought for someone while the event is on, at its own price (and not after)',
    on ? x.ok && x.price === it.price && (zoe.ownedNameplates || []).includes('wtr_np_frost') && zoe.shopGiftIn.id === 'wtr_np_frost' && sam.buffs.given === it.price
      : x.status === 404 && !(zoe.ownedNameplates || []).includes('wtr_np_frost'), x);
  await upd('users/Zoe', { favorites: ['nameplates:wtr_np_made_up', 'themes:wtr_np_tinsel', 'freethemes:dark', 'pings:__default__'] });
  const bad = [];
  for (const [cat, id] of [['nameplates', 'wtr_np_made_up'], ['themes', 'wtr_np_tinsel'], ['freethemes', 'dark'], ['pings', '__default__']]) bad.push((await call('giftshop', { token: T.Sam, to: 'Zoe', cat, id })).status);
  check('...made-up ones, one under the wrong kind, a free theme and the Default Ping can\'t be', bad.every(s => s === 404), bad);
  await upd('users/Zoe', { favorites: [] });
}

// ---------------------------------------------------------------- 7
section('7. Gifts come by delivery, and card numbers stay off profiles');
await upd('users/Bob', { favorites: ['themes:noon_test'] });   // (gifts are for things on someone's wish list)
const gift = await call('giftshop', { token: T.Ann, to: 'Bob', cat: 'themes', id: 'noon_test' });
check('a wish list gift comes by delivery too (the buyer\'s upgrades decide)',
  gift.ok && gift.to === 'Bob' && gift.price === 285 && gift.deliveries.length === 1 && gift.deliveries[0].from === 'Ann', gift);
let bob = await doc('users/Bob');
check('...it waits on Bob\'s list, from Ann, not his yet, no buff yet',
  bob.deliveries.length === 1 && bob.deliveries[0].from === 'Ann' && !(bob.ownedThemes || []).includes('noon_test') && !bob.buffs, bob);
check('...Bob\'s profile has no card number on it (only the last 4)', !PAN16.test(J(bob)) && bob.deliveries[0].paid[0].src === 'card' && bob.deliveries[0].paid[0].last4 === MAIN.Ann.id.slice(-4), bob.deliveries);
let txA = await doc('referralCodes/delivery_tx_Ann');
check('...the full number sits in Ann\'s server-only record', !!txA && Object.values(txA.tx || {}).some(r => r.src === MAIN.Ann.id && r.gift), txA);
x = await call('giftshop', { token: T.Ann, to: 'Bob', cat: 'themes', id: 'noon_test' });
check('the same gift again: 409', x.status === 409 && /on its way to them/.test(x.error || ''), x);
x = await call('delivery', { token: T.Ann, action: 'status' });
check('Ann\'s status lists it under her money', (x.onYourCards || []).some(r => r.gift && r.to === 'Bob'), x.onYourCards);
x = await call('delivery', { token: T.Bob, action: 'status' });
check('...and Bob\'s shows the gift without Ann\'s card', x.ok && x.deliveries.length === 1 && !PAN16.test(J(x.deliveries)), x.deliveries);

section('8. A second card: the number is kept by the server only');
x = await call('bank', { token: T.Ann, action: 'create', type: 'debit', brand: 'frixion_bank', amount: 5000 });
const debit = x.card;
check('Ann opens a debit card with 5,000 on it', x.ok && debit && /^\d{16}$/.test(debit.id) && debit.balance === 5000, x);
await call('bank', { token: T.Ann, action: 'add_method', cardId: debit.id });
await upd('users/Ann', { buffs: {} });   // (without the Blessing of Giving)
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'eve_test', cardId: debit.id });
const eveCharge = Number(x.totalCharged) || 0;
check('she buys with it (475 + tax), by delivery', x.ok && x.price === 475 && eveCharge > 475 && x.deliveries.length === 1, x);
ann = await doc('users/Ann');
const eve = (ann.deliveries || []).find(d => d.item === 'eve_test');
check('...her profile shows the last 4 only', !!eve && eve.paid[0].src === 'card' && eve.paid[0].last4 === debit.id.slice(-4) && !PAN16.test(J(ann.deliveries)), eve);
txA = await doc('referralCodes/delivery_tx_Ann');
check('...and the full number is in her server-only record', !!txA && !!eve && (txA.pay || {})[eve.id + '~0'] === debit.id, txA);
x = await call('delivery', { token: T.Ann, action: 'status' });
const eveShown = (x.deliveries || []).find(d => d.item === 'eve_test');
check('...her own status still shows which card it was', !!eveShown && eveShown.paid[0].src === debit.id && eveShown.paid[0].mine !== false, eveShown);
const debitBal = async () => { const s = await call('bank', { token: T.Ann, action: 'summary' }); const c = (s.cards || []).find(k => k.id === debit.id); return c ? c.balance : null; };
check('...the debit card paid', (await debitBal()) === 5000 - eveCharge);

section('9. The Transactions Freezer');
const before = await doc('users/Ann');
x = await call('delivery', { token: T.Ann, action: 'freeze', cards: 'all' });
check('Cancel All: the gift to Bob and her own order', x.ok && x.cancelled === 2, x);
ann = await doc('users/Ann'); bob = await doc('users/Bob');
check('...the gift\'s Orbs come back to Ann', ann.orbs === before.orbs + gift.totalCharged, { was: before.orbs, now: ann.orbs, gift: gift.totalCharged });
check('...the debit card gets its money back', (await debitBal()) === 5000);
check('...Bob\'s list is empty again, and he never got it', !(bob.deliveries || []).length && !(bob.ownedThemes || []).includes('noon_test'), bob);
txA = await doc('referralCodes/delivery_tx_Ann');
check('...and the server-only records are cleared', !txA || (!Object.keys(txA.tx || {}).length && !Object.keys(txA.pay || {}).length), txA);

// ---------------------------------------------------------------- 10
section('10. Frozen cards');
const declines = async () => Number((await call('bank', { token: T.Ann, action: 'summary' })).declines) || 0;
const d0 = await declines();
await upd(`referralCodes/bank_card_${debit.id}`, { frozenUntil: -1 });
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'eve_test', cardId: debit.id });
check('a card frozen for good can\'t pay (frozenUntil -1 used to slip through)', x.status === 402 && /frozen/i.test(x.error || '') && x.needCard === true, x);
check('...and its owner\'s own freeze isn\'t a decline', (await declines()) === d0);
let s = await call('bank', { token: T.Ann, action: 'summary' });
const sm = (s.savedMethods || []).find(m => m.id === debit.id);
check('Payment Methods shows it frozen (savedMethods.frozenUntil)', !!sm && sm.frozenUntil === -1, s.savedMethods);
const t0 = Date.now() - 1000;
await upd(`referralCodes/bank_card_${debit.id}`, { frozenUntil: t0 + 12 * 3600 * 1000, hackCompromisedAt: t0 });
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'eve_test', cardId: debit.id });
check('the Auto-Freeze Tripwire\'s freeze is still a Code 62 decline', x.status === 402 && /CODE 62/.test(x.error || ''), x);
check('...which counts', (await declines()) === d0 + 1);
await upd(`referralCodes/bank_card_${debit.id}`, { frozenUntil: Date.now() - 1000 });
x = await call('buy', { token: T.Ann, cat: 'themes', id: 'eve_test', cardId: debit.id });
check('a freeze that ran out: the card pays again', x.ok && x.deliveries.length === 1, x);

// ---------------------------------------------------------------- 11
section('11. The event tab');
const H = await import(pathToFileURL(ROOT + 'holiday-data.js').href);
const W = H.WINTER_ITEMS.find(i => i && i.id);
x = await call('holiday', { token: T.Ann, action: 'buy_winter', id: W.id });
check(`a Winter Shop item (${W.id}) comes by delivery for a player`, x.ok && Array.isArray(x.deliveries) && x.deliveries.length === 1, x);
ann = await doc('users/Ann');
check('...and waits on her list', (ann.deliveries || []).some(d => d.item === W.id), ann.deliveries);

// ---------------------------------------------------------------- 12
section('12. The SQL draft: these fields are the server\'s');
const setMe = (who, patch) => as(db, who, 'update public.users set data = data || $2::jsonb where id = $1', [who, J(patch)]);
await deny('Zoe can\'t put things on her own delivery list', setMe('Zoe', { deliveries: [{ id: 'd1', cat: 'themes', item: 'midnight_test', readyAt: 1 }] }));
await deny('...or give herself Instant Orders', setMe('Zoe', { delivery: { upgrades: { instant: true } } }));
await deny('...or holiday upgrades', setMe('Zoe', { holiday: { upgrades: { more: true } } }));
await deny('...or take off a Flashbang\'s white theme', setMe('Zoe', { forcedTheme: { id: 'light', until: 0 } }));
await allow('...but she can still change her bio', setMe('Zoe', { bio: 'hi' }));
await allow('the server writes them', as(db, 'server', "update public.users set data = data || $1::jsonb where id = 'Zoe'", [J({ forcedTheme: { id: 'light', until: Date.now() + 300000 }, delivery: { donated: 10 } })]));
await deny('...and once set, she can\'t remove them either', setMe('Zoe', { forcedTheme: null }));
const newUser = (name, extra) => as(db, name, 'insert into public.users (id, data) values ($1, $2)', [name, J({ username: name, authUid: uidOf(name), orbs: 0, createdAt: { $t: Date.now() }, ...extra })]);
await deny('a new account can\'t start with a delivery list', newUser('Neo', { deliveries: [{ id: 'd1' }] }));
await deny('...or a forced theme', newUser('Neo', { forcedTheme: { id: 'dark', until: 1 } }));
await allow('...a plain new account is fine', newUser('Neo', {}));

// ---------------------------------------------------------------- 13
section('13. The six new eggs');
await put('eggs/Sam', { found: [] });
x = await call('egg', { token: T.Sam, egg: 'jailall' });
check('an egg the server can check isn\'t paid on the page\'s word', x.status === 409, x);
await put('eggs/Sam', { found: [], earned: ['tipdriver', 'factorydonor', 'scammed', 'jailshop', 'jailbuy', 'jailall'] });
for (const [egg, orbs] of [['tipdriver', 100], ['factorydonor', 250], ['scammed', 500], ['jailshop', 250], ['jailbuy', 250], ['jailall', 500]]) {
  x = await call('egg', { token: T.Sam, egg });
  check(`${egg} pays ${orbs}`, x.ok && x.orbs === orbs, x);
}
const page = fs.readFileSync(ROOT + 'script.js', 'utf8'), router = fs.readFileSync(ROOT + 'functions/api/admin/[[path]].js', 'utf8');
const pageBlock = page.slice(page.indexOf('const EGGS = ['), page.indexOf('const EGG_BY_ID'));
const pageEggs = new Map([...pageBlock.matchAll(/\{ id: '(\w+)', t: '(\w)'/g)].map(m => [m[1], m[2]]));
const serverBlock = router.slice(router.indexOf('const EGGS = {'), router.indexOf('};', router.indexOf('const EGGS = {')));
const serverEggs = new Map([...serverBlock.matchAll(/(\w+): \[?'(\w)'/g)].map(m => [m[1], m[2]]));   // (answer eggs are ['tier', hash])
const onlyPage = [...pageEggs.keys()].filter(k => !serverEggs.has(k)), onlyServer = [...serverEggs.keys()].filter(k => !pageEggs.has(k));
const tierDiff = [...pageEggs].filter(([k, t]) => serverEggs.has(k) && serverEggs.get(k) !== t).map(([k]) => k);
check(`the page and the server list the same ${pageEggs.size} eggs, with the same tiers`, pageEggs.size > 100 && !onlyPage.length && !onlyServer.length && !tierDiff.length, { onlyPage, onlyServer, tierDiff });
// The Cracker tag keeps how many eggs there were, so adding eggs takes it off until the new ones are found too
const allEggs = [...serverEggs.keys()], N = allEggs.length, noSecret = allEggs.filter(k => k !== 'lastegg' && new RegExp('\\b' + k + ": '").test(serverBlock)), [newA, newB] = noSecret.slice(-2);
await put('eggs/Bob', { found: allEggs.filter(k => k !== newA && k !== newB) }); await upd('users/Bob', { cracker: N - 2 });
await put('referralCodes/voice_at_Bob', { s: 'x', room: 'dm:x', at: Date.now() });   // (one of the two is for a call that day)
x = await call('egg', { token: T.Bob, egg: newA });
check('two new eggs: finding one of them doesn\'t give the tag back yet', x.ok && x.cracker === false && (await doc('users/Bob')).cracker === N - 2, x);
x = await call('egg', { token: T.Bob, egg: 'lastegg' });
check('...and asking again for an old one doesn\'t either', x.ok && x.already === true && (await doc('users/Bob')).cracker === N - 2, x);
x = await call('egg', { token: T.Bob, egg: newB });
check('...finding the last new one does, with today\'s number', x.ok && x.cracker === true && x.found.length === N && (await doc('users/Bob')).cracker === N, x);
await upd('users/Bob', { cracker: true }); const orbsWas = (await doc('users/Bob')).orbs;
x = await call('egg', { token: T.Bob, egg: 'lastegg' });
check('an old tag (only "true") becomes the number for someone who has them all, and pays nothing', x.ok && x.already === true && (await doc('users/Bob')).cracker === N && (await doc('users/Bob')).orbs === orbsWas, x);
const groups = page.slice(page.indexOf('const EGG_GROUPS = ['), page.indexOf('];', page.indexOf('const EGG_GROUPS = [')));
const grouped = new Set([...groups.matchAll(/'(\w+)'/g)].map(m => m[1]));
check('...and the Owner\'s egg guide has a group for every one', [...pageEggs.keys()].every(k => grouped.has(k)), [...pageEggs.keys()].filter(k => !grouped.has(k)));

process.exit(summary() ? 1 : 0);
