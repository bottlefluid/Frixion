// The Main Hall's server (functions/_lib/frixion-hall.js) through the real router and database rules (PGlite), above all as a player
// with the console open would use it: Orbs out of nothing, twice, from someone else's card, two loans, offers that changed.
// Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-hall.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), db = await makeDb(), SB = 'http://supabase.test';
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url)); if (!m) throw new Error('this test has no network: ' + url);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  return new Response(JSON.stringify(r.ok ? r.rows[0].r : { code: r.code, message: r.error }), { status: r.ok ? 200 : 400, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const upd = async (path, more) => rpc('fx_commit', { writes: [{ path, set: { ...(await doc(path)), ...more } }] });

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href), R = await import(pathToFileURL(ROOT + 'games/hall/rules.js').href), H = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-hall.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const now = Math.floor(Date.now() / 1000), uid = uidOf(name); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function call(route, body) { const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify(body) }), env: ENV, params: { path: [route] } }); return { status: res.status, ...(await res.json().catch(() => ({}))) }; }
for (const [name, extra] of Object.entries({ Root: {}, Ann: { orbs: 50000 }, Bob: { orbs: 1000 }, Cay: { orbs: 500 }, Dot: { orbs: 0 }, Ban: { banned: true } })) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 0, ...extra }]);
}
const hall = (name, action, more = {}) => call('hall', { token: tokenOf(name), action, ...more }), bank = (name, action, more = {}) => call('bank', { token: tokenOf(name), action, ...more });
const orbs = async name => (await doc(`users/${name}`)).orbs || 0, save = name => doc(H.hallPath(name)), codes = l => l.map(r => r.status).sort().join(), times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const real = Date.now; let shift = 0; Date.now = () => real() + shift; const DAY = 86400000;
const main = {}; for (const n of ['Ann', 'Bob', 'Cay', 'Dot']) { main[n] = (await bank(n, 'summary')).cards.find(c => c.isMain).id; await bank(n, 'set_default_method', { cardId: main[n] }); }

section('1. Who gets in');
{
  check('it is open for everyone', R.OPEN === true);
  check('a player gets in', (await hall('Ann', 'state', { sid: 'a' })).status === 200);
  const r = await hall('Root', 'state', { sid: 'r' }); check('the Owner does', r.status === 200 && r.me.cash === 0 && r.me.loan === null, r);
  check('banned and without a sign-in: no', (await hall('Ban', 'state', { sid: 'a' })).status === 403 && [400, 401, 403].includes((await call('hall', { action: 'state', sid: 'a' })).status));
  check('actions that don\'t exist', codes(await Promise.all(['nope', 'constructor', '__proto__'].map(a => hall('Ann', a)))) === '400,400,400');
}
section('2. The ATM');
{
  await hall('Ann', 'state', { sid: 'v1' }); let r = await hall('Ann', 'withdraw', { n: 5000 }); check('5,000 Orbs in the hand', r.status === 200 && r.me.cash === 5000 && await orbs('Ann') === 45000, r);
  check('strange amounts', codes(await Promise.all([0, -5, 1.5, '100', NaN, 1e20, null].map(n => hall('Ann', 'withdraw', { n })))) === '400,400,400,400,400,400,400');
  check('more than there is', (await hall('Bob', 'withdraw', { n: 5000 })).status === 402 && await orbs('Bob') === 1000);
  check('someone else\'s card', (await hall('Bob', 'withdraw', { n: 100, cardId: main.Ann })).status === 402 && await orbs('Ann') === 45000);
  const credit = (await bank('Ann', 'create', { type: 'credit', brand: 'frixion_bank', limit: 50000 })).card; check('a credit card pays out no Orbs', (await hall('Ann', 'withdraw', { n: 100, cardId: credit.id })).status === 400);
  const before = await orbs('Ann'), all = await times(5, () => hall('Ann', 'withdraw', { n: 1000 })), ok = all.filter(x => x.status === 200).length; check('five at once: each pays for itself', await orbs('Ann') === before - ok * 1000 && (await save('Ann')).lots[0].n === 5000 + ok * 1000, codes(all));
  const c0 = (await save('Ann')).lots[0].n, o0 = await orbs('Ann'); r = await hall('Ann', 'deposit', { n: 2000, cardId: main.Ann }); check('2,000 back on the card', r.status === 200 && r.me.cash === c0 - 2000 && await orbs('Ann') === o0 + 2000, r);
  check('onto someone else\'s card, more than in the hand', codes([await hall('Ann', 'deposit', { n: 100, cardId: main.Bob }), await hall('Ann', 'deposit', { n: 999999, cardId: main.Ann })]) === '402,404');
  const deb = (await bank('Ann', 'create', { type: 'debit', brand: 'frixion_bank', amount: 3000 })).card; r = await hall('Ann', 'withdraw', { n: 2500, cardId: deb.id }); check('from another debit card', r.status === 200 && (await save('Ann')).lots.length === 2 && (await doc('referralCodes/bank_card_' + deb.id)).balance === 500, r);
  const cash = r.me.cash, o1 = await orbs('Ann'); check('an old tab\'s leave does nothing', (await hall('Ann', 'leave', { sid: 'v0' })).status === 200 && (await hall('Ann', 'state', { sid: 'v1' })).me.cash === cash);
  await times(3, () => hall('Ann', 'leave', { sid: 'v1' })); check('leaving: every Orb is back on its card, once', await orbs('Ann') === o1 + cash - 2500 && (await doc('referralCodes/bank_card_' + deb.id)).balance === 3000 && !(await save('Ann')).lots.length, await orbs('Ann'));
  await hall('Ann', 'state', { sid: 'v2' }); await hall('Ann', 'withdraw', { n: 700 }); const o2 = await orbs('Ann'); await hall('Ann', 'state', { sid: 'v3' }); check('the page was closed without leaving: back at the next visit', await orbs('Ann') === o2 + 700);
  await upd('users/Ann', { orbs: 5000000 }); await hall('Ann', 'withdraw', { n: 1000000 }); check('more than a million can\'t be carried', (await hall('Ann', 'withdraw', { n: 1 })).status === 409); await hall('Ann', 'leave', { sid: 'v3' }); await upd('users/Ann', { orbs: 50000 }); await hall('Ann', 'state', { sid: 'v4' });
}
section('3. Shops');
{
  let r = await hall('Ann', 'buy', { id: 'av_hall_beret' }), u = await doc('users/Ann'); check('a beret, paid by card, there at once', r.status === 200 && r.price === 4000 && r.fee === 40 && u.orbs === 45960 && u.ownedAvatar.includes('av_hall_beret'), r);
  check('not twice, not five at once', (await hall('Ann', 'buy', { id: 'av_hall_beret' })).status === 409 && codes(await times(4, () => hall('Ann', 'buy', { id: 'lim_m_bd_parcel' }))) === '200,409,409,409');
  u = await doc('users/Ann'); check('the badge shows by itself', u.orbs === 45960 - 2525 && u.ownedBadges.includes('lim_m_bd_parcel') && Array.isArray(u.equippedBadges));
  // the Shop sells the Hall's own goods too (its section Main Hall), at the same price, one by one, as a list, as a present and all at once
  {
    const shop = (name, route, more) => call(route, { token: tokenOf(name), ...more }), G = R.GOODS, ids = Object.keys(G), rich = async (name, n) => upd('users/' + name, { orbs: n });
    await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf('Eve'), { username: 'Eve' }]); await db.query('insert into public.users (id, data) values ($1, $2)', ['Eve', { username: 'Eve', authUid: uidOf('Eve'), orbs: 0, delivery: { upgrades: { instant: true } } }]); await rich('Eve', 100000); await bank('Eve', 'set_default_method', { cardId: (await bank('Eve', 'summary')).cards.find(c => c.isMain).id });
    let s = await shop('Eve', 'buy', { cat: 'banners', id: 'lim_m_bn_marble' }), e = await doc('users/Eve'); check('the Shop sells them at the same price', s.status === 200 && s.price === G.lim_m_bn_marble.price && e.ownedBanners.includes('lim_m_bn_marble') && e.orbs === 100000 - s.price - s.fee, s);
    check('not twice, not as something else, not for less than it costs', codes([await shop('Eve', 'buy', { cat: 'banners', id: 'lim_m_bn_marble' }), await shop('Eve', 'buy', { cat: 'badges', id: 'lim_m_bn_awnings' }), await shop('Eve', 'buy', { cat: 'avatar', id: 'lim_m_bd_key' }), await shop('Eve', 'buy', { cat: 'badges', id: 'lim_m_bd_key', seen: 1 })]) === '404,404,409,409');
    s = await shop('Eve', 'buyall', { cat: 'titles', ids: ids.filter(i => G[i].cat === 'titles') }); check('all titles at once', s.status === 200 && s.bought.length === 4 && s.total === ids.filter(i => G[i].cat === 'titles').reduce((n, i) => n + G[i].price, 0), s);
    await upd('users/Dot', { favorites: ['decorations:lim_m_dc_laurel'] }); s = await shop('Eve', 'giftshop', { to: 'Dot', cat: 'decorations', id: 'lim_m_dc_laurel' }); check('a present off a wishlist', s.status === 200 && s.price === G.lim_m_dc_laurel.price && (await doc('users/Dot')).ownedDecorations.includes('lim_m_dc_laurel'), s);
    await rich('Eve', 1e11); s = await shop('Eve', 'buyshop', { price: 1 }); check('Buy Entire Shop asks again when the page showed less', s.status === 409 && s.total > 1, s);
    const left = ids.filter(i => i !== 'lim_m_bn_marble' && G[i].cat !== 'titles').reduce((n, i) => n + G[i].price, 0); s = await shop('Eve', 'buyshop', { price: s.total }); e = await doc('users/Eve'); const has = new Set(['ownedAvatar', 'ownedBadges', 'ownedDecorations', 'ownedBanners', 'ownedNameplates'].flatMap(f => e[f] || []));
    check('Buy Entire Shop has all 42 of them', s.status === 200 && ids.length === 42 && ids.every(i => has.has(i)) && s.total >= left, { s: s.error, no: ids.filter(i => !has.has(i)) });
    check('and nobody owns one twice', new Set(e.ownedBadges).size === e.ownedBadges.length && new Set(e.ownedBanners).size === e.ownedBanners.length && (await shop('Eve', 'buyshop', { price: 1e12 })).status === 409);
  }
  check('wrong category, made up, prototype names', codes([await hall('Ann', 'buy', { cat: 'avatar', id: 'nope' }), await hall('Ann', 'buy', { cat: 'constructor', id: 'x' }), await hall('Ann', 'buy', { cat: 'banners', id: '__proto__' }), await hall('Ann', 'buy', { cat: 'users', id: 'Bob' })]) === '404,404,404,404');
  check('no cash, no buying with it', (await hall('Ann', 'buy', { id: 'lim_m_np_brass', from: 'cash' })).status === 402);
  await hall('Ann', 'withdraw', { n: 6000 }); const o = await orbs('Ann'); r = await hall('Ann', 'buy', { id: 'lim_m_np_brass', from: 'cash' }); check('with cash', r.status === 200 && r.me.cash === 500 && await orbs('Ann') === o && (await doc('users/Ann')).ownedNameplates.includes('lim_m_np_brass'), r);
  check('the page showed less', (await hall('Ann', 'buy', { id: 'lim_m_tt_regular', seen: 1 })).status === 409);
  r = await hall('Ann', 'buy', { cat: 'avatar', id: 'av_shadowedface' }); check('things from the Shop at the Shop\'s price', r.status === 200 && r.price === 7500 && (await doc('users/Ann')).ownedAvatar.includes('av_shadowedface'), r);
  const { HALL_ITEMS } = await import('../../games/avatar/hall-items.js'); check('the avatar items cost the same in both lists', HALL_ITEMS.length === 24 && HALL_ITEMS.every(i => R.GOODS[i.id] && R.GOODS[i.id].cat === 'avatar' && R.GOODS[i.id].price === i.price));
  check('every price is the shop\'s', Object.values(R.GOODS).every(g => Number.isInteger(g.price) && g.price > 0 && g.cat));
}
section('4. The Bank\'s loan');
{
  await hall('Dot', 'state', { sid: 'd' }); const lim = R.loanLimit(0); check('a new account gets a small one', lim >= 1000 && lim < 25000);
  check('too much, too little, no time', codes([await hall('Dot', 'loan', { n: lim + 1, time: '7d' }), await hall('Dot', 'loan', { n: 500, time: '7d' }), await hall('Dot', 'loan', { n: 1000, time: '1h' })]) === '400,400,400');
  check('three at once: one loan', codes(await times(3, () => hall('Dot', 'loan', { n: 2000, time: '3d' }))) === '200,409,409'); let s = await save('Dot'); check('paid out as cash', s.lots[0].n === 2000 && s.loan.owe === 2000 && (await doc('users/Dot')).loanNext === s.loan.due);
  let r = await hall('Dot', 'payloan', { n: 500, from: 'cash' }); check('a part back', r.status === 200 && r.me.loan.owe === 1500 && r.me.cash === 1500 && !(await doc('users/Dot')).credit, r);
  r = await hall('Dot', 'payloan', { n: 99999, from: 'cash' }); const c1 = (await doc('users/Dot')).credit; check('all of it on time raises credit, nothing is taken too much', r.me.loan === null && r.me.cash === 0 && r.paid === 1500 && c1 > 0 && r.me.credit === c1, [r, c1]);
  await hall('Dot', 'loan', { n: 2000, time: '1d' }); await hall('Dot', 'payloan', { n: 2000, from: 'cash' }); const c2 = (await doc('users/Dot')).credit - c1; check('the second one within a month counts half', c2 === Math.round(c1 / 2), [c1, c2]);
  for (let i = 0; i < 2; i++) { await hall('Dot', 'loan', { n: 2000, time: '1d' }); await hall('Dot', 'payloan', { n: 2000, from: 'cash' }); } const c4b = (await doc('users/Dot')).credit;
  for (let i = 0; i < 4; i++) { await hall('Dot', 'loan', { n: 1000, time: '1d' }); await hall('Dot', 'payloan', { n: 1000, from: 'cash' }); } check('from the fifth one on in a month: no more credit', (await doc('users/Dot')).credit === c4b, [c4b, (await doc('users/Dot')).credit]);
  await upd('users/Dot', { createdAt: Date.now() - 2 * DAY }); r = await hall('Dot', 'loan', { n: 1000, time: '1d' }); check('an account two days old gets no loan', r.status === 403 && (await hall('Dot', 'state', { sid: 'd' })).me.limit === 0, r); await upd('users/Dot', { createdAt: Date.now() - 8 * DAY });
  await hall('Dot', 'loan', { n: 3000, time: '1d' }); await hall('Dot', 'leave', { sid: 'd' }); check('left with it: on the Main card', await orbs('Dot') === 3000);
  let e = await call('earn', { token: tokenOf('Dot'), n: 100 }); check('not late: everything earned is yours', e.added === 100 && !e.bank && await orbs('Dot') === 3100, e);
  shift += 2 * DAY; const c3 = (await doc('users/Dot')).credit; await call('loan', { token: tokenOf('Dot'), action: 'check' }); await call('loan', { token: tokenOf('Dot'), action: 'check' }); const c4 = (await doc('users/Dot')).credit; check('a day too late: costs credit, once', c4 < c3 && (await save('Dot')).loan.late === true, [c3, c4]);
  e = await call('earn', { token: tokenOf('Dot'), n: 1000 }); s = await save('Dot'); check('half of what games pay goes to the Bank', e.added === 1000 && e.bank === 500 && await orbs('Dot') === 3600 && s.loan.owe === 2500, e);
  await hall('Dot', 'state', { sid: 'd2' }); await hall('Dot', 'payloan', { n: 2300, from: main.Dot }); e = await call('earn', { token: tokenOf('Dot'), n: 1000 }); const c5 = (await doc('users/Dot')).credit; check('the rest is taken, then it\'s over, and half of the credit is back', e.bank === 200 && (await save('Dot')).loan === null && await orbs('Dot') === 1300 + 1000 + (e.bonus || 0) - 200 && c5 > c4 && c5 < c3 + 40, [e, c5]);
  await upd('users/Dot', { credit: 500 }); check('good credit: at most 25,000', (await hall('Dot', 'state', { sid: 'd2' })).me.limit === 25000); await upd('users/Dot', { credit: -500 }); check('bad credit: 1,000', (await hall('Dot', 'state', { sid: 'd2' })).me.limit === 1000); shift = 0;
}
section('5. From person to person');
{
  await hall('Bob', 'state', { sid: 'b' }); await hall('Cay', 'state', { sid: 'c' }); await hall('Ann', 'withdraw', { n: 5000 }); const cash = (await save('Ann')).lots.reduce((n, l) => n + l.n, 0); let a = await orbs('Ann'), b = await orbs('Bob');
  let o = (await hall('Ann', 'offer', { kind: 'cash', to: 'Bob', n: 1200 })).offer; check('nothing moves before the other one agrees', o && o.n === 1200 && (await save('Ann')).lots.reduce((n, l) => n + l.n, 0) === cash);
  check('someone else can\'t take it, another amount neither, nor the giver', codes([await hall('Cay', 'accept', { from: 'Ann', id: o.id, n: 1200 }), await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 5000 }), await hall('Bob', 'accept', { from: 'Ann', id: 'x', n: 1200 }), await hall('Ann', 'accept', { from: 'Ann', id: o.id, n: 1200 })]) === '409,409,409,409');
  const all = await times(4, () => hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 1200 })); check('taken four times at once: once', codes(all) === '200,409,409,409' && (await save('Bob')).lots[0].n === 1200 && (await save('Ann')).lots.reduce((n, l) => n + l.n, 0) === cash - 1200, codes(all));
  o = (await hall('Ann', 'offer', { kind: 'app', to: 'Bob', n: 3000 })).offer; let r = await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 3000 }); check('Frixion Cash goes from card to card', r.status === 200 && r.got === 3000 && await orbs('Ann') === a - 3000 && await orbs('Bob') === b + 3000, [r, await orbs('Ann'), await orbs('Bob')]);
  o = (await hall('Ann', 'offer', { kind: 'app', to: 'Bob', n: 100 })).offer; await hall('Bob', 'decline', { from: 'Ann', id: o.id }); check('declined is over', (await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 100 })).status === 409);
  o = (await hall('Ann', 'offer', { kind: 'cash', to: 'Bob', n: 100 })).offer; await hall('Ann', 'cancel'); check('taken back is over', (await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 100 })).status === 409);
  o = (await hall('Ann', 'offer', { kind: 'cash', to: 'Bob', n: 100 })).offer; shift += 61000; check('after a minute it\'s over', (await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 100 })).status === 409); shift = 0;
  o = (await hall('Ann', 'offer', { kind: 'cash', to: 'Bob', n: 3000 })).offer; await hall('Ann', 'deposit', { n: (await save('Ann')).lots.reduce((n, l) => n + l.n, 0), cardId: main.Ann }); check('the cash is gone by then', (await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 3000 })).status === 409);
  o = (await hall('Ann', 'offer', { kind: 'app', to: 'Bob', n: 2000 })).offer; await upd('users/Ann', { orbs: 10 }); check('the card is empty by then, and nothing about it is told', JSON.stringify([(r = await hall('Bob', 'accept', { from: 'Ann', id: o.id, n: 2000 })).status, r.error]) === JSON.stringify([409, 'The payment didn\'t go through.']) && await orbs('Ann') === 10, r); await upd('users/Ann', { orbs: 20000 });
  check('more than you have, nobody, yourself, no account', codes([await hall('Cay', 'offer', { kind: 'app', to: 'Bob', n: 1e9 }), await hall('Cay', 'offer', { kind: 'cash', to: 'Bob', n: 5 }), await hall('Ann', 'offer', { kind: 'app', n: 5 }), await hall('Ann', 'offer', { kind: 'app', to: 'Ann', n: 5 }), await hall('Ann', 'offer', { kind: 'app', to: 'Nobody', n: 5 })]) === '400,400,402,402,404');
  await rpc('fx_commit', { writes: [{ path: 'users/Bob/meta/blocks', set: { list: ['Ann'] } }] }); check('blocked people can\'t', (await hall('Ann', 'offer', { kind: 'app', to: 'Bob', n: 5 })).status === 403);
  a = await orbs('Bob'); await hall('Bob', 'leave', { sid: 'b' }); check('cash someone handed over goes to the Main card', await orbs('Bob') === a + 1200);
}
section('6. In jail');
{
  await hall('Cay', 'withdraw', { n: 300 }); await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Cay', set: { jail: { until: Date.now() + 3600000, at: Date.now() } } }] });
  check('no shopping and no cash', codes([await hall('Cay', 'withdraw', { n: 10 }), await hall('Cay', 'buy', { id: 'av_hall_beret' })]) === '403,403');
  const r = await hall('Cay', 'leave', { sid: 'c' }); check('the cash still comes back', r.status === 200 && await orbs('Cay') === 500, r);
}
summary();
