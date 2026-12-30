// The Mega Ticket's pot (request 156) and the buffs that run out (requests 153 and 157), on a local PGlite database (run it
// like the others: PGLITE=... node supabase/tests/t-buffs.mjs). The rules are in functions/_lib/frixion-buffs.js.
import { makeDb, as, uidOf } from './harness.mjs';
import * as admin from '../../functions/api/admin/[[path]].js';
import * as B from '../../functions/_lib/frixion-buffs.js';

const db = await makeDb(), SB = 'http://supabase.test';
let lock = Promise.resolve(), fails = 0, passed = 0;
const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url));
  if (!m) return new Response('{}', { status: 200 });
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args), head = { 'Content-Type': 'application/json' };
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`,
    keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  return r.ok ? new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head })
    : new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
};
const rpc = async (name, args) => (await fetch(`${SB}/rest/v1/rpc/${name}`, { body: JSON.stringify(args) })).json();
const doc = async p => { const g = await rpc('fx_get', { path: p }); return g && g.exists ? g.data : null; };
const upd = (path, update) => rpc('fx_commit', { writes: [{ path, update }] });
const put = (path, set) => rpc('fx_commit', { writes: [{ path, set }] });
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', CASINO_KEY: 'k' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(route, body) {
  if (route === 'casino') await sleep(170);   // (the route's own pause between two bets)
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', headers: { 'CF-Connecting-IP': '1.2.3.4' }, body: JSON.stringify(body) }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const check = (name, ok, more) => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (ok ? '' : '  ' + JSON.stringify(more))); if (ok) passed++; else fails++; };
async function person(name, orbs, more = {}) {
  const uid = uidOf(name), now = Math.floor(Date.now() / 1000);
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uid, { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uid, orbs, createdAt: 1700000000000, ...more }]);
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`;
  const main = (await call('bank', { token, action: 'summary' })).cards.find(c => c.isMain);
  await call('bank', { token, action: 'set_default_method', cardId: main.id });
  return { name, token, main, casino: b => call('casino', { token, ...b }), hack: b => call('hack', { token, ...b }), to: (route, b) => call(route, { token, ...b }), doc: () => doc('users/' + name), orbs: async () => (await doc('users/' + name)).orbs };
}
const today = new Date().toISOString().slice(0, 10), POT = 'referralCodes/mega_pot';

console.log('\n1. The Mega Ticket\'s pot');
const ann = await person('Ann', 1e8);
let r = await ann.casino({ game: 'info' });
check('it starts at 1,000 Orbs', r.pot === 1000, r);
r = await ann.casino({ game: 'coinflip', bet: 10000, side: 'h' });
check('a bet of 10,000 puts 200 in', (await doc(POT)).fed === 200, await doc(POT));
r = await ann.casino({ game: 'coinflip', bet: 1000, side: 'h' });
check('small amounts wait on the profile (20 of 50)', (await doc(POT)).fed === 200 && (await ann.doc()).casino.potDue === 20, (await ann.doc()).casino);
r = await ann.casino({ game: 'mega', action: 'buy' });
const pot1 = (await doc(POT)).fed;
check('a ticket puts 950 in, and what was waiting', r.ok && pot1 === 1170, [r, pot1]);
check('the page is told the pot', (await ann.casino({ game: 'info' })).pot === 2170);
await put(POT, { fed: 2e7 });
check('it stops at 10 million', (await ann.casino({ game: 'info' })).pot === 10000000);
const { fairStream, DRAW } = await import('../../casino-fair.js');
const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('frixion-casino:k')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const seedOf = async f => Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`fair:${f.u}:${f.k ? f.k + ':' : ''}${f.e}`))).toString('hex');
async function ticket(p, win, extra = { pot: true }) {
  for (let n = 0; n < 5000; n++) {
    const f = { u: p.name, e: 0, c: 'try' + n, n: 1 }, got = DRAW.mega(await fairStream(await seedOf(f), f.c, f.n), { chance: 0.01 });
    if (!!(got && got.won !== undefined ? got.won : got) === win) return { id: 'gx' + n, at: Date.now() - 90000000, cardId: p.main.id, f, ...extra };
  }
  throw new Error('no ticket');
}
await upd('users/Ann', { 'casino.mega': await ticket(ann, true) });
let was = await ann.orbs();
r = await ann.casino({ game: 'mega', action: 'claim' });
check('the winner gets the whole pot', r.payout === 10000000 && await ann.orbs() === was + 10000000, r);
check('...and it starts over at 1,000', (await ann.casino({ game: 'info' })).pot === 1000 && (await doc(POT)).fed === 0, await doc(POT));
r = await ann.casino({ game: 'mega', action: 'claim' });
check('it\'s paid once', !(r.payout > 0), r);
await put(POT, { fed: 5000 });
await upd('users/Ann', { 'casino.mega': await ticket(ann, true, {}) });
r = await ann.casino({ game: 'mega', action: 'claim' });
check('a ticket from before the pot still pays 97,000 and leaves the pot alone', r.payout === 97000 && (await doc(POT)).fed === 5000, r);
await upd('users/Ann', { 'casino.mega': await ticket(ann, false) });
r = await ann.casino({ game: 'mega', action: 'claim' });
check('a ticket that lost pays nothing', r.payout === 0 && (await doc(POT)).fed === 5000, r);
// two winners at the same moment
const bo = await person('Bo', 50000), cy = await person('Cy', 50000);
await put(POT, { fed: 499000 });
await upd('users/Bo', { 'casino.mega': await ticket(bo, true) }); await upd('users/Cy', { 'casino.mega': await ticket(cy, true) });
const both = await Promise.all([bo.casino({ game: 'mega', action: 'claim' }), cy.casino({ game: 'mega', action: 'claim' })]);
check('two winners at once: one gets the pot, the other the new one', both.map(x => x.payout).sort((a, b) => a - b).join() === '1000,500000', both);
// credit bets put nothing in
const cr = (await bo.to('bank', { action: 'create', type: 'credit', brand: 'frixion_bank', limit: 0 })).card.id, fed0 = (await doc(POT)).fed;
r = await bo.casino({ game: 'coinflip', bet: 40000, side: 'h', cardId: cr });
check('a bet on credit puts nothing in the pot', r.ok && (await doc(POT)).fed === fed0, [r, fed0, await doc(POT)]);
await upd('users/Bo', { infOrbs: true });
r = await bo.casino({ game: 'coinflip', bet: 10000, side: 'h' });
const due1 = (await bo.doc()).casino.potDue || 0, fed1 = (await doc(POT)).fed;
check('a bet of 10,000 with infinite Orbs puts 200 in, like everyone\'s', r.ok && fed1 + due1 - fed0 >= 200 && fed1 + due1 - fed0 < 250, [r, fed0, fed1, due1]);
r = await bo.casino({ game: 'coinflip', bet: 1e15, side: 'h' });
check('...a giant one 20,000 and no more', r.ok && (await doc(POT)).fed + ((await bo.doc()).casino.potDue || 0) === fed1 + due1 + 20000, [r, await doc(POT)]);

console.log('\n2. Gambling');
const c = more => ({ day: today, n: 0, at: Date.now(), ...more }), now = Date.now();
check('Jackpot goes by today\'s games', [9, 10, 30, 60, 100, 150].map(n => B.jackpotTier(c({ n }), now)).join() === '0,1,2,3,4,5');
check('...and runs out: I after 60 seconds, V after 1,000', B.jackpotTier(c({ n: 10, at: now - 61000 }), now) === 0 && B.jackpotTier(c({ n: 150, at: now - 999000 }), now) === 5 && B.jackpotTier(c({ n: 150, at: now - 1001000 }), now) === 0);
check('...and yesterday\'s games don\'t count', B.jackpotTier(c({ n: 150, day: '2026-01-01' }), now) === 0);
check('Jackpot V adds 0.5% to a win', JSON.stringify(B.casinoBonus(c({ n: 150 }), 10000, 20000, .9, .9, false, now)) === '{"n":100,"by":["jackpot"]}');
check('no buffs, no bonus', B.casinoBonus(c(), 10000, 20000, 0, 0, false, now) === null && B.casinoBonus(c(), 10000, 0, 0, 0, false, now) === null);
const st = c({ streak: { t: 5, until: now + 1000 } });
check('Orb Streaker V doubles a win once in 133', B.casinoBonus(st, 100, 200, .0074, .9, false, now).n === 200 && B.casinoBonus(st, 100, 200, .0076, .9, false, now) === null);
const gr = c({ grace: { t: 2, until: now + 1000 } });
check('Welcoming Grace II gives a lost bet back once in 80', B.casinoBonus(gr, 100, 0, .9, .0124, false, now).n === 100 && B.casinoBonus(gr, 100, 50, .9, .0124, false, now).n === 50 && B.casinoBonus(gr, 100, 0, .9, .0126, false, now) === null);
check('...never on a win or a tie', B.casinoBonus(gr, 100, 100, .9, 0, false, now) === null && B.casinoBonus(gr, 100, 200, .9, 0, false, now) === null);
// the house stays ahead with everything on, the pot and a referrer included
const all = c({ n: 200, streak: { t: 5, until: now + 1e6 }, grace: { t: 2, until: now + 1e6 } }), N = 20000;
const worth = (mult, rtp, bj) => { let s = 0; const p = rtp / mult; for (let i = 0; i < N; i++) { const x = (i + .5) / N, a = B.casinoBonus(all, 1e6, Math.floor(1e6 * mult), x, x, bj, now), b = B.casinoBonus(all, 1e6, 0, x, x, bj, now); s += p * (a ? a.n : 0) + (1 - p) * (b ? b.n : 0); } return rtp + s / N / 1e6; };
const most = [[1.01, .97], [1.5, .97], [2, .97], [10, .97], [36, .973], [1000, .97], [2, .99, true], [2.5, .99, true]].map(a => worth(...a));
check('with every buff at its highest, the house still wins every game', most.every(v => v < .9985), most);
const di = await person('Di', 1e7, { referral: { code: 'DIDI', friends: 3, earned: 0 } });
let wins = 0;
for (let i = 0; i < 12 && wins < 2; i++) { r = await di.casino({ game: 'coinflip', bet: 100, side: 'h' }); if (r.payout > 0) wins++; }
let cz = (await di.doc()).casino;
check('Welcoming Grace II starts with the first game, for two of the three friends', cz.grace.t === 2 && cz.grace.used === 2, cz.grace);
check('winning raises the Orb Streaker', cz.streak.t === wins && cz.streak.until > Date.now(), cz.streak);
await upd('users/Di', { 'casino.grace': { t: 2, until: Date.now() - 1, used: 2 } });
await di.casino({ game: 'coinflip', bet: 100, side: 'h' });
cz = (await di.doc()).casino;
check('...and the third friend starts it again at I', cz.grace.t === 1 && cz.grace.used === 3, cz.grace);
await upd('users/Di', { 'casino.day': today, 'casino.n': 150, 'casino.streak': null, 'casino.grace': { t: 0, until: 0, used: 3 } });
let hit = null; was = await di.orbs();
for (let i = 0; i < 25 && !hit; i++) { was = await di.orbs(); r = await di.casino({ game: 'coinflip', bet: 10000, side: 'h' }); if (r.payout > 0) hit = r; }
check('a win pays Jackpot V on top: 19,400 and 97', hit && hit.buff && hit.buff.n >= 97 && hit.buff.by[0] === 'jackpot' && hit.orbs === was - 10000 + hit.payout + hit.buff.n && await di.orbs() === hit.orbs, [hit, was]);
// a step game that's lost with Welcoming Grace: the whole way through
let back = null, lost = 0;
await upd('users/Di', { 'casino.n': 0 });
for (let i = 0; i < 6; i++) {
  await upd('users/Di', { 'casino.grace': { t: 2, until: Date.now() + 60000, used: 3 } });
  const g = await di.casino({ game: 'mines', action: 'start', bet: 100, mines: 24 });
  r = await di.casino({ game: 'mines', action: 'step', ticket: g.ticket, path: [i] });
  if (r.lost != null || r.payout === 0) { lost++; if (r.buff) back = r; }
}
check('losing Mines still ends the game', lost > 0 && !(await di.doc()).casino.open, (await di.doc()).casino.open);
r = await di.casino({ game: 'blackjack', action: 'start', bet: 100 });
check('Blackjack deals', r.ok, r);
if (!r.over) r = await di.casino({ game: 'blackjack', action: 'stand', id: r.id, ticket: r.ticket });
check('...and ends', r.over === true && !(await di.doc()).casino.open, r);

console.log('\n3. Giving');
await put('shopPrices/builtin', { p: { themes: { t1: 100, t2: 200, t3: 300, t4: 400, t5: 500, t6: 600, t7: 50, big: 1000000 } } });
const eve = await person('Eve', 3000000, { delivery: { upgrades: { instant: true } } }), fay = await person('Fay', 1000, { favorites: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 'big'].map(x => 'themes:' + x) });
const gift = id => eve.to('giftshop', { to: 'Fay', cat: 'themes', id });
r = await gift('t2');
let bu = (await eve.doc()).buffs;
check('the first gift starts all three at I for 60 seconds', r.ok && [bu.giving, bu.respect, bu.income].every(b => b.t === 1 && Math.abs(b.until - Date.now() - 60000) < 5000), [r, bu]);
check('...and the answer has them', r.buffs && r.buffs.giving.t === 1 && r.buffs.income.t === 1, r);
check('Fay gets none', !((await fay.doc()).buffs || {}).giving, (await fay.doc()).buffs);
await upd('users/Eve', { 'buffs.giving.until': Date.now() + 10000 });
r = await gift('t1');
bu = (await eve.doc()).buffs;
check('one for half as much gives half the time back and no tier', bu.giving.t === 1 && Math.abs(bu.giving.until - Date.now() - 40000) < 4000 && bu.giving.last === 200, bu.giving);
r = await gift('t3'); check('one for more raises the tier, with its whole time', (bu = (await eve.doc()).buffs).giving.t === 2 && Math.abs(bu.giving.until - Date.now() - 120000) < 5000, bu.giving);
check('II takes 4% off, off the next gift too (400 is 384)', (await gift('t4')).price === 384);
await gift('t5'); await gift('t6');
bu = (await eve.doc()).buffs;
check('V, Respected Status III, Passive Income V', bu.giving.t === 5 && bu.respect.t === 3 && bu.income.t === 5, bu);
r = await gift('t7');
check('at the highest tier nothing changes', (await eve.doc()).buffs.giving.until === bu.giving.until, r);
r = await eve.to('buy', { cat: 'themes', id: 'big', seen: 800000 });
check('nothing is bought for more than the page showed', r.status === 409 && /costs 900,000 Orbs now/.test(r.error), r);
await upd('users/Eve', { 'buffs.giving.until': Date.now() - 1 });
r = await eve.to('buy', { cat: 'themes', id: 't2', seen: 180 });
check('...like after the discount ran out', r.status === 409 && /200 Orbs/.test(r.error), r);
r = await eve.to('buy', { cat: 'themes', id: 't2', seen: 200 });
check('...and at the right price it\'s bought', r.ok && r.price === 200, r);

console.log('\n4. Passive Income');
let o = await eve.orbs(), t0 = Date.now();
await upd('users/Eve', { orbs: 1000000, buffs: { given: 1, income: { t: 5, until: t0 + 500000, last: 1, from: t0 - 500000, base: 1000000, rest: 0 } } });
r = await eve.to('buffs', {});
check('half the time of V on a million: 5,000 Orbs', Math.abs(r.gain - 5000) <= 30 && r.orbs === 1000000 + r.gain && await eve.orbs() === r.orbs && r.over === false, r);
r = await eve.to('buffs', {});
check('asking again right away gives nothing twice', r.gain <= 20, r);
await upd('users/Eve', { orbs: 1000, 'buffs.income.from': t0 - 100000, 'buffs.income.base': 1000000 });
check('Orbs that were spent don\'t count', (await eve.to('buffs', {})).gain <= 2);
await upd('users/Eve', { orbs: 1e9, buffs: { income: { t: 5, until: t0 - 1, last: 1, from: t0 - 1000000, base: 1e9, rest: 0 } } });
r = await eve.to('buffs', {});
check('at most 20,000 a day', r.gain === 20000 && r.over === true, r);
check('...and once it\'s over there is nothing more', (await eve.to('buffs', {})).gain === 0);
await upd('users/Eve', { infOrbs: true, 'buffs.income': { t: 5, until: Date.now() + 1e6, from: Date.now() - 1e5, base: 1e9 } });
check('nothing with infinite Orbs', (await eve.to('buffs', {})).gain === 0);

console.log('\n5. A gift that\'s cancelled');
const gus = await person('Gus', 100000);
await upd('users/Fay', { ownedThemes: [] });
r = await gus.to('giftshop', { to: 'Fay', cat: 'themes', id: 't5' });
check('by delivery the buffs start when it\'s bought', r.ok && r.deliveries && r.buffs && (await gus.doc()).buffs.giving.t === 1, r);
r = await gus.to('delivery', { action: 'freeze', all: true });
if (!r.cancelled) for (const b of [{ action: 'freeze', sources: 'all' }, { action: 'freeze', cards: 'all' }, { action: 'cancel', all: true }]) { r = await gus.to('delivery', b); if (r.cancelled) break; }
check('cancelling it ends them', r.cancelled === 1 && !(await gus.doc()).buffs.giving && await gus.orbs() === 100000, [r, (await gus.doc()).buffs]);

console.log('\n6. Gaming');
const hal = await person('Hal', 0);
r = await hal.to('earn', { n: 500, id: 'lot-00001' });
check('500 Orbs from games start Orb Magnet I', r.added === 500 && !r.bonus && r.magnet.t === 1 && Math.abs(r.magnet.until - Date.now() - 60000) < 5000, r);
r = await hal.to('earn', { n: 100, id: 'lot-00002' });
check('I: 20% more', r.added === 100 && r.bonus === 20 && r.orbs === 620, r);
await upd('orbDays/Hal', { got: 10000 });
r = await hal.to('earn', { n: 1000, id: 'lot-00003' });
check('IV: 80% more', r.bonus === 800 && r.magnet.t === 4 && Math.abs(r.magnet.until - Date.now() - 480000) < 5000, r);
await upd('orbDays/Hal', { got: 19900 });
r = await hal.to('earn', { n: 60, id: 'lot-00004' });
check('never past the day\'s limit', r.added === 60 && r.bonus === 40 && r.left === 0, r);
await upd('orbDays/Hal', { got: 10000, at: new Date(Date.now() - 500000).toISOString() });
r = await hal.to('earn', { n: 100, id: 'lot-00005' });
check('it runs out 480 seconds after the last game', r.added === 100 && !r.bonus, r);

console.log(`\n${passed} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
