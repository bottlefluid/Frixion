// The limited games of 2027 (functions/_lib/frixion-monthly.js) through the real router and database rules (PGlite): who may play when,
// what a night gives, saves, boards, the Owner's tools. The clock is moved in here.
// Run: PGLITE=... node supabase/tests/t-monthly.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url));
  if (!m) throw new Error('this test has no network: ' + url);
  if (process.env.LAG) await new Promise(done => setTimeout(done, process.env.LAG * (0.5 + Math.random())));
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  const head = { 'Content-Type': 'application/json' };
  return r.ok ? new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head }) : new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = async (path, more) => put(path, { ...(await doc(path)), ...more });

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function send(route, text) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: text }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const call = (route, body) => send(route, JSON.stringify(body));
const PEOPLE = { Root: {}, Ann: {}, Bob: {}, Coo: { coowner: true }, Fake: { owner: true }, Ban: { banned: true }, Rich: { equippedBadges: ['x'] } };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
const M = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-monthly.js').href), F = await import(pathToFileURL(ROOT + 'games/monthly/freeze/rules.js').href);
const mg = (action, more = {}, name = 'Ann') => call('monthly', { token: tokenOf(name), action, game: 'freeze', ...more }), codes = l => l.map(r => r.status).sort().join();
let at = 0; const real = Date.now, goTo = ms => { at = ms; ENV.SEASON_SHIFT_MS = String(ms - real()); }, later = s => goTo(real() + Number(ENV.SEASON_SHIFT_MS) + s * 1000);
const JAN = Date.UTC(2027, 0, 1, 5), night = async (n, name = 'Ann') => { later(150); return mg('night', { n }, name); };

section('1. When');
{
  check('the dates: midnight in New York, one after the other', M.GAMES.map(g => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).format(g.open)).join('; ') === '1/1, 00; 2/1, 00; 3/1, 00; 3/28, 00; 5/1, 00; 6/1, 00; 7/1, 00; 8/1, 00' && M.GAMES.every((g, i) => i === 7 || g.close === M.GAMES[i + 1].open), M.GAMES.map(g => new Date(g.open).toISOString()));
  goTo(JAN - 60000); let r = await mg('list'); check('a minute before January 1: nothing in the list, only when to look again', r.status === 200 && !r.games.length && r.next === JAN && !/freeze|Freeze/.test(JSON.stringify(r)), r);
  r = await call('monthly', { action: 'list' }); check('the list needs no sign-in', r.status === 200 && !r.games.length, r);
  r = await Promise.all(['state', 'play', 'save', 'night', 'board', 'fresh', 'news'].map(a => mg(a, { n: 1, blob: '{"v":1,"w":{}}' }))); check('nobody gets in before', r.every(x => x.status === 403), codes(r));
  r = await Promise.all(['Ann', 'Coo', 'Fake'].map(n => mg('state', { early: true }, n))); check('Early Access: not for players, Co-Owners or an account that calls itself Owner', r.every(x => x.status === 403), codes(r));
  r = await mg('list', { owner: true }, 'Coo'); check('...and they don\'t see the list of it', r.status === 200 && r.early === undefined, r);
  r = await mg('list', { owner: true }, 'Root'); check('the Owner sees all 8, January\'s ready', r.early.length === 8 && r.early[0].ready && r.early[0].file && !r.games.length, r);
  r = await mg('state', { early: true }, 'Root'); check('and can play it', r.status === 200 && r.owner === true && r.me.total === 0, r);
  goTo(JAN + 1000); r = await mg('list'); check('January 1: it is there', r.games.length === 1 && r.games[0].id === 'freeze' && r.games[0].until === Date.UTC(2027, 1, 1, 5), r); r = await mg('state'); check('...and open', r.status === 200 && r.me.role === 'none' && r.blob === null && r.owner === false && r.ends === Date.UTC(2027, 1, 1, 5), r);
  r = await mg('state', {}, 'Ban'); check('not for a banned one', r.status === 403, r); check('without a sign-in neither', [400, 401, 403].includes((await call('monthly', { action: 'state', game: 'freeze' })).status));
  check('games that don\'t exist or aren\'t built', codes(await Promise.all(['cruise', 'nope', '__proto__', 'constructor', null].map(game => mg('state', { game })))) === '404,404,404,404,404'); check('actions that don\'t exist', codes(await Promise.all(['nope', 'constructor', '__proto__', 'toString'].map(a => mg(a)))) === '400,400,400,400');
}
section('2. Nights');
{
  await mg('play'); let r = await mg('night', { n: 1 }); check('the first morning can\'t come at once', r.status === 409, r); r = await night(1); check('after a night: an Ember', r.status === 200 && r.embers === 1 && r.me.total === 1 && r.me.embers === 1, r);
  r = await Promise.all([1, 2, 3, 4, 5].map(() => mg('night', { n: 2 }))); check('five at once: none, it was too fast', r.every(x => x.status === 409), codes(r)); later(150); r = await Promise.all([1, 2, 3, 4, 5].map(() => mg('night', { n: 2 }))); check('five at once after a night: one', codes(r) === '200,409,409,409,409' && (await mg('state')).me.total === 2, codes(r));
  later(150); r = await Promise.all([0, -1, 'x', null, 1e9, NaN].map(n => mg('night', { n }))); check('nights that don\'t exist', r.every(x => x.status === 400), codes(r));
  for (let n = 3; n <= 9; n++) await night(n); r = await night(10); check('the 10th: 6 Embers, 1,000 Orbs and the badge', r.embers === 6 && r.orbs === 1000 && r.items.length === 1 && r.items[0].id === 'lim_x_bd_campfire', r); let u = await doc('users/Ann'); check('...really given', u.orbs === 2000 && u.ownedBadges.includes('lim_x_bd_campfire') && Array.isArray(u.equippedBadges) && !u.equippedBadges.length, u);
  check('...and it counts as Orbs from games', (await doc('orbDays/Ann')).got === 1000, await doc('orbDays/Ann')); r = await night(11); check('the badge isn\'t given twice', r.items.length === 0 && r.orbs === 0, r);
  await upd('orbDays/Ann', { day: new Date(real() + Number(ENV.SEASON_SHIFT_MS)).toISOString().slice(0, 10), got: 19000 }); { const p = M.GAMES[0], d = await doc('referralCodes/mg_freeze_Ann'); await upd('referralCodes/mg_freeze_Ann', { v: { ...d.v, total: 24 } }); } r = await night(25); check('over the day\'s limit: 1,000 of 2,500 now, the rest waits', r.orbs === 1000 && r.due === 1500, r); later(86400); r = await mg('play'); check('...and comes the next day', r.orbs === 1500 && r.due === 0, r);
  { const d = await doc('referralCodes/mg_freeze_Ann'); await upd('referralCodes/mg_freeze_Ann', { v: { ...d.v, total: 97 } }); } r = await night(99); check('night 99 without 99 nights isn\'t the end', r.won === false && !r.items.length, r); r = await night(99); check('the 99th night: title and badge', r.won === true && r.items.map(i => i.id).sort().join() === 'lim_x_bd_rime,lim_x_ti_99nights', r); u = await doc('users/Ann'); check('...both given', ['lim_x_bd_rime', 'lim_x_ti_99nights'].every(i => u.ownedBadges.includes(i)), u.ownedBadges);
  r = await mg('role', { id: 'cutter' }); check('a role costs Embers', r.status === 200 && r.me.role === 'cutter' && r.me.roles.includes('cutter'), r); r = await mg('role', { id: 'veteran' }, 'Bob'); check('none without Embers', r.status === 409, r); check('roles that don\'t exist', codes(await Promise.all(['x', '__proto__', null].map(id => mg('role', { id })))) === '400,400,400');
}
section('3. Saving');
{
  const blob = JSON.stringify({ v: 1, t: 5, w: { n: 3 } }); let r = await mg('save', { blob, sum: 'Night 4' }); check('kept', r.status === 200); r = await mg('state'); check('and there again', r.blob === blob && r.sum === 'Night 4', r);
  r = await Promise.all([null, 5, '', '{}', '{"v":1,' + 'x'.repeat(70000) + '}', { v: 1 }].map(b => mg('save', { blob: b }))); check('nonsense and giants are refused', r.every(x => x.status === 400 || x.status === 413), codes(r)); check('the old one is still there', (await mg('state')).blob === blob);
  check('somebody else has their own', (await mg('state', {}, 'Bob')).blob === null); r = await mg('state', { early: true }, 'Root'); check('Early Access has its own', r.blob === null); r = await mg('fresh'); check('a new game', r.wiped > 0 && (await mg('state')).blob === null && (await mg('state')).me.total === 99, r);
  await Promise.all([1, 2, 3, 4].map(() => mg('save', { blob, since: r.wiped }))); check('four at once', (await mg('state')).blob === blob);
}
section('4. The leaderboard');
{
  await mg('play', {}, 'Bob'); await night(5, 'Bob'); await mg('play', { early: true }, 'Root'); later(150); await mg('night', { n: 1, early: true }, 'Root'); let r = await mg('board', {}, 'Bob'); check('the best first, with your own place', r.rows.map(x => x.name + x.v).join() === 'Ann99,Bob1' && r.me.v === 1 && r.me.place === 2, r); check('Early Access isn\'t on it, and pays nothing', !(await doc('orbDays/Root')) && (await mg('state', { early: true }, 'Root')).me.total === 1);
}
section('5. The Owner\'s tools');
{
  let r = await Promise.all(['Ann', 'Coo', 'Fake'].map(n => mg('owner', { what: 'give', to: n, id: 'embers', n: 5 }, n))); check('only the real Owner', r.every(x => x.status === 403), codes(r)); r = await mg('owner', { what: 'give', to: 'Bob', id: 'embers', n: 50 }, 'Root'); check('Embers for a player', r.status === 200 && (await mg('state', {}, 'Bob')).me.embers === 51, r);
  check('nonsense', codes(await Promise.all([['give', 'Bob', '__proto__'], ['give', 'Nobody', 'embers'], ['give', '../x', 'embers'], ['nope', 'Bob', 'embers']].map(([what, to, id]) => mg('owner', { what, to, id }, 'Root')))) === '400,400,400,404');
  await mg('owner', { what: 'fx', host: 'Bob', fx: { what: 'fx', id: 'gale' } }, 'Root'); check('nobody else reads it', !(await mg('news', {}, 'Ann')).fx.length); r = await mg('news', {}, 'Bob'); check('an effect for a room: the host gets it', r.fx.length === 1 && r.fx[0].id === 'gale', r); check('...once', !(await mg('news', {}, 'Bob')).fx.length);
  await mg('save', { blob: '{"v":1,"w":{}}' }, 'Bob'); r = await mg('owner', { what: 'reset', to: 'Bob' }, 'Root'); const s = await mg('state', {}, 'Bob'); check('an old world that is still open somewhere doesn\'t come back', (r = await mg('save', { blob: '{"v":1,"w":{}}' }, 'Bob')).gone === true && r.wiped === s.wiped && (await mg('state', {}, 'Bob')).blob === null && (await mg('save', { blob: '{"v":1,"w":{"a":1}}', since: s.wiped }, 'Bob')).ok && (await mg('state', {}, 'Bob')).blob !== null, r); check('reset: everything of it, also from the board', s.me.total === 0 && s.blob === null && s.wiped > 0 && (await mg('board')).rows.length === 1, s);
}
section('6. The end, December, and leaving');
{
  goTo(Date.UTC(2027, 1, 1, 5) + 60000); let r = await mg('list'); check('February 1: not in the list any more', !r.games.length, r); r = await mg('state'); check('...and it can\'t be opened', r.status === 403 && /December/.test(r.error || ''), r); r = await mg('save', { blob: '{"v":1,"w":{}}' }); check('whoever is still in it can save for an hour', r.status === 200, r); later(3600); r = await mg('save', { blob: '{"v":1,"w":{}}' }); check('...not longer', r.status === 403, r);
  goTo(Date.UTC(2027, 11, 1, 5) + 1000); r = await mg('list'); check('December: it is back, until the end of the year', r.games.some(g => g.id === 'freeze' && g.until === Date.UTC(2028, 0, 1, 5)), r); r = await mg('state'); check('...with the progress', r.me.total === 99 && r.blob, r); goTo(Date.UTC(2028, 0, 1, 5) + 1000); r = await mg('list'); check('2028: over', !r.games.length && r.next === 0 && (await mg('state')).status === 403, r);
  await M.monthlyAccountGone(ENV, 'Ann', { fsGetMany: async (e, l) => Promise.all(l.map(async p => { const g = await rpc('fx_get', { path: p }); return g && g.exists ? { data: g.data, updateTime: g.updateTime } : null; })), fsCommit: async (e, w) => { for (const x of w) { if (x.delete) await db.query('delete from public.docs where path = $1', [x.delete]).catch(() => {}); } return true; }, docName: (e, p) => p, setDocWrite: () => ({}) }).then(() => check('leaving doesn\'t break', true), e => check('leaving doesn\'t break', false, String(e)));
}
summary();
