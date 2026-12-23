// The Casino's money rules, on a local PGlite database (run it like the others: PGLITE=... node supabase/tests/t-casino.mjs):
// credit winnings never reach Main, a game follows its card, Give Up only ends the game the page means, and a Crash round
// asked about twice gives the same answer twice.
import { makeDb, as, uidOf } from './harness.mjs';
import * as admin from '../../functions/api/admin/[[path]].js';

const db = await makeDb(), SB = 'http://supabase.test';
let lock = Promise.resolve(), fails = 0;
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
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', CASINO_KEY: 'k' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(route, body) {
  if (route === 'casino') await sleep(170);   // (the route's own pause between two bets)
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', headers: { 'CF-Connecting-IP': '1.2.3.4' }, body: JSON.stringify(body) }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const check = (name, ok, more) => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (ok ? '' : '  ' + JSON.stringify(more))); if (!ok) fails++; };
async function person(name, orbs) {
  const uid = uidOf(name), now = Math.floor(Date.now() / 1000);
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uid, { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uid, orbs, createdAt: 1700000000000 }]);
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`;
  const main = (await call('bank', { token, action: 'summary' })).cards.find(c => c.isMain);
  await call('bank', { token, action: 'set_default_method', cardId: main.id });
  return { token, bank: b => call('bank', { token, ...b }), casino: b => call('casino', { token, ...b }), hack: b => call('hack', { token, ...b }), orbs: async () => (await doc('users/' + name)).orbs, casinoDoc: async () => (await doc('users/' + name)).casino };
}
const cardDoc = id => doc('referralCodes/bank_card_' + id);
// a credit card with Orbs won on it, all of them bet on Mines: it owes nothing and has nothing
async function creditGame(p) {
  const id = (await p.bank({ action: 'create', type: 'credit', brand: 'frixion_bank', limit: 0 })).card.id;
  for (let i = 0; i < 40; i++) { const r = await p.casino({ game: 'coinflip', bet: 1000 * 2 ** i, side: 'h', cardId: id }); if (r.payout > 0) { const c = await cardDoc(id); if (!c.owed && c.balance > 9) break; } }
  const bet = (await cardDoc(id)).balance, g = await p.casino({ game: 'mines', action: 'start', bet, mines: 1, cardId: id });
  return { id, bet, g };
}
const safeTile = async (p, ticket) => { for (const i of [0, 1]) { const r = await p.casino({ game: 'mines', action: 'step', ticket, path: [i] }); if (!r.over) return i; return null; } };

const p = await person('Bea', 100000), main0 = await p.orbs();
let c = await creditGame(p);
let r = await p.bank({ action: 'delete', targetCardId: c.id });
check('a credit card with a game on it can\'t be closed', r.status === 409 && /open Casino game/.test(r.error), r);
// the same without that check (a card that's gone some other way)
await rpc('fx_commit', { writes: [{ path: 'referralCodes/bank_card_' + c.id, delete: true }] });
check('the card is gone', await cardDoc(c.id) === null);
let tile = await safeTile(p, c.g.ticket);
if (tile !== null) { r = await p.casino({ game: 'mines', action: 'cashout', ticket: c.g.ticket, path: [tile] }); check('it still pays out', r.payout > 0, r); }
check('credit winnings never reach Main', await p.orbs() === main0, { was: main0, now: await p.orbs() });

// a replaced card: the game follows it
c = await creditGame(p);
const before = await p.orbs();
r = await p.hack({ action: 'replace_card', cardId: c.id });
check('the card is replaced', r.status === 200 && r.newCardId, r);
const cz = await p.casinoDoc();
check('the open game follows it', cz.open.cardId === r.newCardId && cz.open.b === c.bet && cz.open.g === 'mines' && cz.open.cr === true, cz.open);
check('only the fee left Main', await p.orbs() < before && before - await p.orbs() === r.fee, [before, await p.orbs(), r.fee]);
const afterFee = await p.orbs(), newId = r.newCardId;
tile = await safeTile(p, c.g.ticket);
if (tile !== null) { r = await p.casino({ game: 'mines', action: 'cashout', ticket: c.g.ticket, path: [tile] }); check('its win is on the new card', (await cardDoc(newId)).balance === r.payout, r); }
check('and not on Main', await p.orbs() === afterFee);

// a debit game still pays Main
const q = await person('Cal', 5000);
r = await q.casino({ game: 'mines', action: 'start', bet: 100, mines: 1 });
const old = r.ticket;
r = await q.casino({ game: 'mines', action: 'forfeit', ticket: old });
check('Give Up ends its own game', r.status === 200 && !(await q.casinoDoc()).open, r);
const tw = await q.casino({ game: 'towers', action: 'start', bet: 200, level: 'easy' });
r = await q.casino({ game: 'mines', action: 'step', ticket: old, path: [0] });
check('an old tab\'s game says it\'s over', r.gone === true && r.over === true, r);
r = await q.casino({ game: 'mines', action: 'forfeit', ticket: old });
check('and can\'t give up the new game', r.status === 409 && (await q.casinoDoc()).open.g === 'towers', r);
r = await q.casino({ game: 'towers', action: 'step', ticket: tw.ticket, path: [0] });
check('the new game goes on', r.status === 200 && !r.gone, r);
if (!r.over) { const was = await q.orbs(); r = await q.casino({ game: 'towers', action: 'cashout', ticket: tw.ticket, path: [0] }); check('a Main game pays Main', await q.orbs() === was + r.payout && r.payout > 0, r); }

// Crash, watched by two tabs: both hear the same
for (let won = 0, lost = 0, i = 0; i < 40 && !(won && lost); i++) {
  const s = await q.casino({ game: 'crash', action: 'start', bet: 10, auto: 1.3 });
  if (s.status !== 200) { check('a round starts', false, s); break; }
  const [a, b] = await Promise.all([q.casino({ game: 'crash', action: 'watch', id: s.id }), sleep(200).then(() => q.casino({ game: 'crash', action: 'watch', id: s.id }))]);
  const same = a.over && b.over && a.point === b.point && a.payout === b.payout && (a.payout ? a.at === b.at && a.payout === 13 : a.payout === 0);
  if (a.payout ? !won++ : !lost++) check(`two tabs agree on a round that ${a.payout ? 'paid' : 'crashed'}`, same && (a.gone || b.gone), [a, b]);
  else if (!same) check('two tabs agree', false, [a, b]);
}
// a round that ended on its own and was settled by the next game is still known
r = await q.casino({ game: 'crash', action: 'start', bet: 10, auto: 1.01 });
const roundId = r.id;
await sleep(1500);
r = await q.casino({ game: 'hilo', action: 'start', bet: 10 });
check('the next game settles a round that ended', r.status === 200, r);
r = await q.casino({ game: 'crash', action: 'watch', id: roundId });
check('and what it paid is still known', r.over && r.gone && r.point >= 1 && (r.payout === 10 ? r.at === 1.01 : r.payout === 0), r);
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
