// Slapfall's server (functions/_lib/frixion-slapfall.js) through the real router and database rules (PGlite), above all as
// a player with the console open would use it: made-up names and numbers, everything at once, prizes nobody won.
// SLAPFALL_SHIFT_MS moves its clock. Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-slapfall.mjs
// LAG=60 makes every trip to the database take about that many milliseconds, as on the real site.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url));
  const read = m ? null : restRead(String(url && url.url ? url.url : url));
  if (read) { const r = await serial(() => as(db, 'server', read.sql, read.params)); return new Response(JSON.stringify(r.ok ? r.rows : { message: r.error }), { status: r.ok ? 200 : 400 }); }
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

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', SLAPFALL_SHIFT_MS: '0' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const R = await import(pathToFileURL(ROOT + 'games/slapfall/rules.js').href);
const { slapfallPath } = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-slapfall.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function send(route, text) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: text }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const call = (route, body) => send(route, JSON.stringify(body));
const gone = async username => { let r, n = 0; do { r = await call('terminate', { token: T.Root, username }); if (r.hasMore && !r.cleaned) await new Promise(go => setTimeout(go, 1000)); } while (r.hasMore && ++n < 20); return r; };   // (in rounds, like the Admin panel)
const DAY = 86400000, PRO = { subPlan: 'pro', subUntil: Date.now() + 60 * DAY };
const PEOPLE = {
  Ann: { friends: ['Bea', 'Cal', 'Dee'] }, Bea: { friends: ['Ann'] }, Cal: { friends: ['Ann'] }, Dee: {}, Pro: PRO, Plus: { ...PRO, subPlan: 'plus' }, Gone: { ...PRO, subUntil: Date.now() - 1000 },
  Vic: {}, Wes: {}, Hit: {}, Fast: {}, Ban: { banned: true }, Jay: {}, Bri: { bankBricked: true }, Rich: {}, Poor: {}, Two: {}, Con: { orbs: 100 }, Con2: PRO, Inf: { infOrbs: true }, Luck: {},
  Root: {}, Coo: { coowner: true }, Ops: { op: true }, Fake: { owner: true }, T1: {}, T2: {}, T3: {}, T4: {}, Nut: {}, Nut2: PRO, top: {}, palms: {}, tour: {}, Old: {}, Day: {}, Spam: {}, New: {}, New2: {},
};
for (let i = 0; i < 20; i++) PEOPLE['P' + i] = {};
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
const T = Object.fromEntries(Object.keys(PEOPLE).map(n => [n, tokenOf(n)]));
const slap = (name, action = 'state', more = {}) => call('slapfall', { token: T[name], action, ...more });
const save = name => doc(slapfallPath(name));
const give = async (name, more) => { if (!await save(name)) await slap(name); await upd(slapfallPath(name), more); };
const orbs = async name => (await doc('users/' + name)).orbs;
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const won = l => l.filter(r => r.status === 200), codes = l => l.map(r => r.status).join();
let shift = 0;
const later = ms => { shift += ms; ENV.SLAPFALL_SHIFT_MS = String(shift); };
const near = (n, want) => n >= want && n <= want + 3;   // (the test itself takes a moment too)
const clock = () => Date.now() + shift;
const goTo = ms => later(ms - clock());
// everyone in `names` just came in, with a full minute in their buckets
const fresh = async (...names) => { for (const n of names) { if (!await save(n)) await slap(n); await upd(slapfallPath(n), { seen: clock(), room: 1e6, roomAt: clock(), hurt: 1e6, hurtAt: clock() }); } };

section('1. The save');
{
  let r = await slap('Ann');
  check('made on first use: Default, no slaps, today\'s reward waiting', r.status === 200 && r.me.slaps === 0 && r.me.total === 0 && r.me.hits === 0 && r.me.shards === 0 && r.me.gloves.join() === 'default' && r.me.glove === 'default' && r.me.x2 === null && !r.me.effects.length && r.me.effect === null && r.me.daily.day === 0 && r.me.daily.ready === true, r);
  check('the board, the day\'s Orbs, Gubbycoin and the clock come with it', Array.isArray(r.top) && r.orbs.left === 20000 && r.orbs.cap === 20000 && r.orbs.resetsAt > Date.now() && r.orbs.used === undefined && r.gubby === '0' && r.owner === false && Math.abs(r.now - Date.now()) < 5000, r);
  check('no card is made for someone who only looks', !await doc('referralCodes/bank_user_Ann'));
  await upd(slapfallPath('Ann'), { slaps: 7 });
  await times(5, () => slap('New')); check('opened five times at once: one save', (await save('New')).auth === uidOf('New'));
  check('the next day\'s reward is at midnight UTC', new Date((await slap('Ann')).me.daily.nextAt).toISOString().endsWith('T00:00:00.000Z'));
  for (const n of ['top', 'palms', 'tour']) await slap(n);
  check('players called top, palms and tour have saves of their own', (await slap('top')).me.slaps === 0 && !!(await save('top')) && !(await doc('referralCodes/slapfall_top')) && !(await doc('referralCodes/slapfall_palms')));
  const stolen = await call('slapfall', { token: tokenOf('Ann', 'uid-someoneelse'), action: 'state' });
  check('a sign-in that isn\'t theirs, or none: refused', stolen.status === 403 && (await call('slapfall', { action: 'state' })).status === 401);
  await put(slapfallPath('Old'), { auth: 'uid-the-one-before', slaps: 5000, total: 5000, gloves: ['default', 'phantom', 'overkill'], x2: true });
  r = await slap('Old');
  check('a deleted player\'s name starts from nothing for whoever takes it', r.me.slaps === 0 && r.me.gloves.join() === 'default' && r.me.x2 === null);
  await put('referralCodes/hack_user_Jay', { jail: { until: Date.now() + DAY, at: Date.now(), active: true } });
  const jail = await slap('Jay'), brick = await slap('Bri'), ban = await slap('Ban');
  check('banned, jailed and bricked accounts are refused', ban.status === 403 && /banned/.test(ban.error) && jail.status === 403 && jail.jailed === true && brick.status === 402 && brick.bricked === true, [ban, jail, brick]);
  check('things that aren\'t there', (await slap('Ann', 'freeSlaps')).status === 400 && (await slap('Ann', '__proto__')).status === 400 && (await send('slapfall', 'null')).status === 401 && (await send('slapfall', '[1')).status === 401);
}

section('2. Slaps from other players');
{
  await slap('Hit'); await slap('Vic');
  later(8000);
  let r = await slap('Vic', 'sync', { got: { Hit: 3 } });
  check('three slaps count, and the answer is the victim\'s own save', r.status === 200 && r.me.slaps === 0 && (await save('Hit')).slaps === 3 && (await save('Hit')).hits === 3, r);
  for (const [what, got] of [['yourself', { Vic: 5 }], ['made-up names', { Nobody: 5, 'a/b': 5, '../x': 5, '': 5, __proto__x: 5 }], ['a name that\'s no name', JSON.parse('{"__proto__":5,"constructor":3}')], ['someone who never played', { Dee: 5 }], ['negative, broken and huge numbers', { Hit: -5 }], ['half a slap', { Hit: 1.5 }], ['text', { Hit: '5' }], ['a number past the end', { Hit: 1e300 }], ['a list', [5, 5]], ['text instead of a list', 'Hit'], ['nested', { Hit: { n: 5 } }], ['true', { Hit: true }]]) {
    later(5000);
    const before = JSON.stringify([(await save('Hit')).slaps, (await save('Vic')).slaps]), x = await slap('Vic', 'sync', { got });
    check('nothing for ' + what, x.status === 200 && JSON.stringify([(await save('Hit')).slaps, (await save('Vic')).slaps]) === before && !await save('Dee'), x);
  }
  const inf = await send('slapfall', `{"token":"${T.Vic}","action":"sync","got":{"Hit":1e999}}`);
  check('...or infinity', inf.status === 200 && (await save('Hit')).slaps === 3);
  await give('Hit', { room: 0, roomAt: clock(), slaps: 0, total: 0, hits: 0 }); later(10000); await give('Hit', { seen: clock() });
  await slap('Vic', 'sync', { got: { Hit: 500 } });
  check('500 in 10 seconds with Default: 10', near((await save('Hit')).slaps, 10), await save('Hit'));
  await give('Hit', { room: 0, roomAt: clock(), slaps: 0, seen: clock() }); await give('Vic', { hurt: 0, hurtAt: clock() - 3600000 }); later(300000);
  await give('Hit', { seen: clock() }); await slap('Vic', 'sync', { got: { Hit: 5000 } });
  check('a bucket never holds more than a minute: 60, not 300', (await save('Hit')).slaps === 60, (await save('Hit')).slaps);
  await fresh('Fast', 'Hit', 'Vic'); await give('Fast', { gloves: ['default', 'overkill'], glove: 'overkill', slaps: 0 }); await give('Hit', { slaps: 0 });
  await slap('Vic', 'sync', { got: { Fast: 1000, Hit: 1000 } });
  let a = (await save('Fast')).slaps, c = (await save('Hit')).slaps;
  check('nobody can be slapped more than twice a second: 120 a minute in all, whoever did it', a + c === 120, [a, c]);
  await fresh('Fast'); await give('Fast', { slaps: 0, room: 0, roomAt: clock() }); later(10000); await fresh('Vic'); await slap('Vic', 'sync', { got: { Fast: 1000 } });
  check('OVERKILL has no limit in the game, but counts 3 a second here', near((await save('Fast')).slaps, 30), (await save('Fast')).slaps);
  await fresh('Hit', 'Vic'); await give('Hit', { slaps: 0, seen: clock() - 601000 }); await slap('Vic', 'sync', { got: { Hit: 5 } });
  check('not for someone who hasn\'t been here for 10 minutes', (await save('Hit')).slaps === 0);
  r = await slap('Hit', 'sync'); await fresh('Vic'); await slap('Vic', 'sync', { got: { Hit: 5 } });
  check('sync without a list says you\'re here', r.status === 200 && (await save('Hit')).slaps === 5);
  await fresh('Hit', 'Vic', 'Wes'); await give('Hit', { slaps: 0, hits: 0 });
  let l = await Promise.all([slap('Vic', 'sync', { got: { Hit: 7 } }), slap('Wes', 'sync', { got: { Hit: 9 } })]);
  check('two people report the same slapper at once: both count', codes(l) === '200,200' && (await save('Hit')).slaps === 16, [codes(l), (await save('Hit')).slaps]);
  await fresh('Hit', 'Vic'); await give('Hit', { slaps: 0 });
  l = await times(20, () => slap('Vic', 'sync', { got: { Hit: 10 } }));
  check('the same report 20 times at once: a minute\'s worth of Default at most', (await save('Hit')).slaps <= 61 && won(l).length > 0 && l.every(x => [200, 409].includes(x.status)), [(await save('Hit')).slaps, codes(l)]);
  await fresh('Hit', ...Array.from({ length: 12 }, (_, i) => 'P' + i)); await give('Hit', { slaps: 0 });
  l = await times(12, i => slap('P' + i, 'sync', { got: { Hit: 2 } }));
  check('12 people at once: every one of them gets through', won(l).length === 12 && (await save('Hit')).slaps === 24, [codes(l), (await save('Hit')).slaps]);
  await fresh('Ann', 'Vic'); await upd('users/Ann', { banned: true }); await give('Ann', { slaps: 0 }); await slap('Vic', 'sync', { got: { Ann: 5 } });
  check('nothing for someone who was banned', (await save('Ann')).slaps === 0); await upd('users/Ann', { banned: false });
  await give('Fast', { gloves: ['default', 'overkill'], barred: [], slaps: 0 }); await give('Wes', { gloves: ['default'], barred: ['frostbite'], slaps: 90 });
  r = await slap('Vic', 'sync', { who: ['Fast', 'Wes', 'Dee', 'Nobody', '../x', 7, null, 'Vic'] });
  check('it says which gloves the others really have (that\'s what their slaps count as), and nothing else about them', r.status === 200 && JSON.stringify(r.owns) === JSON.stringify({ Fast: ['default', 'overkill'], Wes: ['default', 'twin'], Dee: ['default'], Nobody: ['default'] }), r.owns);
  await fresh('Vic', 'Fast', 'Hit'); await give('Hit', { slaps: 0 }); r = await slap('Vic', 'sync', { got: { Hit: 2 }, who: ['Fast', 'Hit'] });
  check('also together with a report', r.owns.Hit.join() === (await save('Hit')).gloves.join() && r.owns.Fast.join() === 'default,overkill' && (await save('Hit')).slaps === 2 && (await slap('Vic', 'sync', { who: 'Fast' })).status === 200, r.owns);
}

section('3. What a slap is worth, and gloves');
{
  const worth = async (name, more, area) => { await fresh(name, 'Vic'); await give(name, { slaps: 0, ...more }); await slap('Vic', 'sync', { got: { [name]: 10 }, area }); return (await save(name)).slaps; };
  const twin = { gloves: ['default', 'twin'], glove: 'twin' };
  check('1, with Twin 2, with x2 Slaps 2, with both 3', await worth('Hit', {}) === 10 && await worth('Wes', twin) === 20 && await worth('Hit', { x2: true }) === 20 && await worth('Wes', { ...twin, x2: true }) === 30);
  check('Frixion Pro has x2, Plus doesn\'t, and neither does a Pro that ran out', await worth('Pro', {}) === 20 && await worth('Plus', {}) === 10 && await worth('Gone', {}) === 10);
  check('in the Default Only Arena Twin counts as Default', await worth('Wes', { ...twin, x2: false }, 'solo') === 10 && await worth('Wes', { ...twin, x2: false }, 'nowhere') === 20);
  await slap('Two');
  let r = await slap('Two', 'wear', { glove: 'twin' });
  check('Twin with no slaps: refused', r.status === 403 && /Twin/.test(r.error) && (await save('Two')).glove === 'default', r);
  await give('Two', { slaps: 35, total: 35 }); await fresh('Two', 'Vic'); await slap('Vic', 'sync', { got: { Two: 5 } });
  r = await slap('Two', 'wear', { glove: 'twin' });
  check('at 40 slaps it\'s theirs, and stays on', r.status === 200 && r.me.glove === 'twin' && r.me.gloves.join() === 'default,twin' && (await slap('Two')).me.glove === 'twin', r);
  check('gloves that don\'t exist', (await times(6, i => slap('Two', 'wear', { glove: ['constructor', '__proto__', null, 5, ['twin'], 'phantom'][i] }))).map(x => x.status).join() === '400,400,400,400,400,403');
  await give('Two', { gloves: ['default', 'twin', 'overkill'], glove: 'default', room: 0, roomAt: clock(), slaps: 0 }); later(20000); await fresh('Vic');
  await slap('Two', 'wear', { glove: 'overkill' }); await slap('Vic', 'sync', { got: { Two: 500 } });
  check('putting on a fast glove doesn\'t make the time before it count faster', near((await save('Two')).slaps, 20), (await save('Two')).slaps);
  await give('Two', { slaps: 90, barred: ['twin'], gloves: ['default'], glove: 'default' }); r = await slap('Two');
  check('a glove the Owner took doesn\'t come back with slaps, the others do', r.me.gloves.join() === 'default,frostbite', r.me.gloves);
}

section('4. Buying with Gubbycoin');
const UNITS = g => BigInt(g.split('.')[0]) * 10n ** 16n + BigInt((g.split('.')[1] || '').padEnd(16, '0'));
const card = async name => 'referralCodes/bank_card_' + (await doc('referralCodes/bank_user_' + name)).mainCardId;
const money = async (name, units) => { await call('bank', { token: T[name], action: 'summary' }); await upd(await card(name), { gubbyUnits: String(units) }); };
const left = async name => BigInt((await doc(await card(name))).gubbyUnits || 0);
{
  await slap('Poor');
  let r = await slap('Poor', 'buy', { id: 'slaps50' });
  check('with nothing: refused, and it says what it costs', r.status === 402 && r.error.includes(R.ITEM.slaps50.gubby) && (await save('Poor')).slaps === 0, r);
  await money('Poor', UNITS(R.ITEM.overkill.gubby) - 1n); r = await slap('Poor', 'buy', { id: 'overkill' });
  check('one ten-quadrillionth too little: refused, nothing charged', r.status === 402 && await left('Poor') === UNITS(R.ITEM.overkill.gubby) - 1n && !(await save('Poor')).gloves.includes('overkill'));
  await money('Poor', UNITS(R.ITEM.overkill.gubby)); r = await slap('Poor', 'buy', { id: 'overkill' });
  check('exactly enough: OVERKILL, and the card is empty', r.status === 200 && r.gubby === '0' && r.me.gloves.includes('overkill') && await left('Poor') === 0n, r);
  await money('Rich', UNITS('0.01')); r = await slap('Rich', 'buy', { id: 'x2', price: 0, gubby: '0', usd: 0 });
  check('a price the page sends counts for nothing', r.status === 200 && r.me.x2 === 'pass' && await left('Rich') === UNITS('0.01') - UNITS(R.ITEM.x2.gubby), r);
  const h = (await doc('referralCodes/gubby_user_Rich')).history[0];
  check('it\'s in the Gubbycoin history', h.title === 'Slapfall: x2 Slaps' && h.amount === '-0.0000153057' && h.amountUnits === UNITS('0.0000153057').toString() && h.ok === true && !!h.id && !!h.at, h);
  check('Bank shows the same balance as Slapfall', (await call('bank', { token: T.Rich, action: 'summary' })).cards.find(c => c.isMain).gubby === (await slap('Rich')).gubby);
  let before = await left('Rich'); r = await slap('Rich', 'buy', { id: 'x2' });
  check('the pass a second time: refused, not charged', r.status === 409 && await left('Rich') === before, r);
  let l = await times(8, () => slap('Rich', 'buy', { id: 'overkill' }));
  check('OVERKILL 8 times at once: bought once, paid once', won(l).length === 1 && await left('Rich') === before - UNITS(R.ITEM.overkill.gubby) && (await save('Rich')).gloves.filter(g => g === 'overkill').length === 1, codes(l));
  await money('Rich', UNITS(R.ITEM.slaps1000.gubby) * 2n + 5n); await give('Rich', { slaps: 0, total: 0 });
  l = await times(6, () => slap('Rich', 'buy', { id: 'slaps1000' }));
  check('six packs at once with money for two: two, and never below zero', won(l).length === 2 && (await save('Rich')).slaps === 2000 && await left('Rich') === 5n, [codes(l), (await save('Rich')).slaps]);
  await money('Rich', UNITS(R.ITEM.slaps10000.gubby)); await give('Rich', { slaps: 0, total: 0 }); r = await slap('Rich', 'buy', { id: 'slaps10000' });
  check('10,000 slaps: all of them, for exactly its price', r.status === 200 && (await save('Rich')).slaps === 10000 && await left('Rich') === 0n, [r, (await save('Rich')).slaps]);
  check('a pack unlocks gloves, x2 doesn\'t double it', (await save('Rich')).gloves.includes('phantom'));
  check('things the Shop doesn\'t have', (await times(6, i => slap('Rich', 'buy', { id: ['constructor', '__proto__', 'phantom', null, 1, ['x2']][i] }))).every(x => x.status === 404));
  await money('Rich', 0n); await upd('referralCodes/gubby_user_Rich', { balanceUnits: UNITS(R.ITEM.slaps50.gubby).toString() }); r = await slap('Rich', 'buy', { id: 'slaps50' });
  check('Gubbycoin that isn\'t on the card yet counts too, as for a subscription', r.status === 200 && r.gubby === '0' && (await doc('referralCodes/gubby_user_Rich')).balanceUnits === '0', r);
  await money('Wes', UNITS('1')); await give('Wes', { barred: ['overkill'] }); r = await slap('Wes', 'buy', { id: 'overkill' });
  check('OVERKILL after the Owner took it: refused, not charged', r.status === 403 && await left('Wes') === UNITS('1'), r);
}

section('5. The Effect Crate');
{
  await slap('Luck'); await give('Luck', { shards: 19 });
  check('19 Shards: refused', (await slap('Luck', 'crate')).status === 402 && (await save('Luck')).shards === 19);
  await give('Luck', { shards: 45 });
  let l = await times(10, () => slap('Luck', 'crate')), s = await save('Luck');
  const again = won(l).filter(r => r.again).length;
  check('ten at once with Shards for two: never more than the Shards were', won(l).length >= 2 && won(l).length <= 3 && s.shards === 45 - 20 * won(l).length + 5 * again && s.shards >= 0 && s.effects.length === won(l).length - again, [codes(l), s.shards, s.effects]);
  await give('Luck', { shards: 100, effects: R.EFFECTS.map(e => e.id) }); let r = await slap('Luck', 'crate', { effect: 'meteor', roll: 99 });
  check('one you have: 5 Shards back', r.status === 200 && r.again === true && r.me.shards === 85 && !!R.EFFECT[r.effect], r);
  await give('Luck', { effects: ['dust'], effect: null });
  check('effects: only what you have, or none', (await slap('Luck', 'effect', { id: 'dust' })).me.effect === 'dust' && (await slap('Luck', 'effect', { id: 'meteor' })).status === 403 && (await slap('Luck', 'effect', { id: 'constructor' })).status === 400 && (await slap('Luck', 'effect', { id: null })).me.effect === null);
}

section('6. Daily rewards');
{
  await slap('Day');
  let l = await times(20, () => slap('Day', 'daily'));
  check('20 times at once: one reward', won(l).length === 1 && (await save('Day')).slaps === 10 && l.every(x => [200, 409].includes(x.status)), codes(l));
  let r = await slap('Day'); check('the next one tomorrow', r.me.daily.day === 1 && r.me.daily.ready === false && (await slap('Day', 'daily', { day: 4 })).status === 409);
  goTo(r.me.daily.nextAt - 2000); check('not two seconds before midnight', (await slap('Day', 'daily')).status === 409);
  goTo(r.me.daily.nextAt + 100); r = await slap('Day', 'daily'); check('but right after it', r.status === 200 && r.day === 1 && r.got.slaps === 20 && r.me.slaps === 30 && r.me.daily.nextAt - r.now > 23 * 3600000, r);
  for (let i = 0; i < 3; i++) { later(DAY); r = await slap('Day', 'daily'); }
  check('five days: 115 slaps and 15 Shards, then it starts over', r.me.slaps === 115 && r.me.shards === 15 && r.me.daily.day === 0 && r.day === 4, r.me);
  later(3 * DAY); r = await slap('Day', 'daily'); check('days you missed don\'t add up', r.day === 0 && r.me.slaps === 125 && (await slap('Day', 'daily')).status === 409);
}

section('7. Slaps into Orbs');
{
  await slap('Con'); await give('Con', { slaps: 700, total: 700 }); await slap('Con');
  let r = await slap('Con', 'convert', { n: 690 });
  check('1 to 1, and the gloves stay', r.status === 200 && r.added === 690 && r.me.slaps === 10 && r.me.total === 700 && r.me.gloves.includes('phantom') && await orbs('Con') === 790 && r.orbs.left === 20000 - 690, r);
  await slap('Con', 'wear', { glove: 'phantom' }); check('...and can still be worn', (await slap('Con')).me.glove === 'phantom');
  const bad = await times(9, i => slap('Con', 'convert', { n: [-5, 0, 1.5, '5', null, 1e300, [5], true, 11][i] }));
  check('negative, zero, half, text, nothing, huge, a list, true, more than you have: refused', codes(bad) === '400,400,400,400,400,400,400,400,402' && await orbs('Con') === 790 && (await save('Con')).slaps === 10, codes(bad));
  const nan = await send('slapfall', `{"token":"${T.Con}","action":"convert","n":1e999}`); check('infinity: refused', nan.status === 400);
  await upd('orbDays/Con', { at: 0 });   // (without Orb Magnet)
  await call('earn', { token: T.Con, n: 19000 }); await give('Con', { slaps: 5000 });
  const xp = await doc('orbDays/Con'), was = await orbs('Con'), room = 20000 - xp.got;
  check('Orbs from games and slaps share one limit', xp.got === 19690 && room === 310);
  let l = await Promise.all([slap('Con', 'convert', { n: 300 }), slap('Con', 'convert', { n: 300 })]);
  check('two tabs at once past the limit: one goes through', won(l).length === 1 && await orbs('Con') === was + 300 && (await save('Con')).slaps === 4700, codes(l));
  l = await times(10, () => slap('Con', 'convert', { n: 1 })); const [, played] = await Promise.all([slap('Con', 'convert', { n: 10 }), call('earn', { token: T.Con, n: 10 })]);
  const day = await doc('orbDays/Con');
  check('and never past it', day.got <= 20000 && await orbs('Con') === 100 + day.got && 5000 - (await save('Con')).slaps === day.got - 19690 - (played.added || 0), [day.got, await orbs('Con')]);
  check('they count for the Seasonal Pass like other Orbs from games', day.sk === xp.sk && day.sx === xp.sx && xp.tot === xp.got && day.tot === day.got, [xp, day]);
  await give('P9', { slaps: 6000, total: 6000 }); await slap('P9', 'convert', { n: 6000 }); await call('earn', { token: T.P10, n: 6000 });
  const p9 = await doc('orbDays/P9'), p10 = await doc('orbDays/P10'); check('...6,000 slaps are as much XP as 6,000 Orbs from a game', p9.sx > 0 && p9.sx === p10.sx && p9.tot === 6000, [p9, p10]);
  r = await slap('Con', 'convert', { n: 100 }); check('at the limit it says so', r.status === 409 && /limit|more/.test(r.error), r);
  await slap('Root', 'owner', { who: 'Con2', what: 'giveSlaps', n: 150000 }); r = await slap('Con2', 'convert', { n: 150000 });
  check('Frixion Pro\'s higher limit counts here too', r.status === 200 && r.orbs.cap === 200000 && r.orbs.left === 50000, r);
  await slap('Inf'); await give('Inf', { slaps: 50 }); r = await slap('Inf', 'convert', { n: 50 }); check('infinite Orbs: no slaps are taken for nothing', r.status === 409 && (await save('Inf')).slaps === 50);
}

section('8. Coconuts');
{
  await slap('Nut'); await slap('Nut2');
  let l = await Promise.all([slap('Nut', 'nut', { palm: 3 }), slap('Nut2', 'nut', { palm: 3 })]);
  const lucky = won(l)[0], late = l.find(x => x.status !== 200), who = l[0] === lucky ? 'Nut' : 'Nut2';
  check('two at once: the first one gets it', won(l).length === 1 && late.status === 409 && late.error === 'Someone was faster.' && lucky.slaps >= 2 && lucky.slaps <= 30 && lucky.me.slaps === lucky.slaps, l);
  l = await times(20, () => slap(who, 'nut', { palm: 3, slaps: 99, golden: true }));
  check('the same coconut 20 more times: nothing', !won(l).length && (await save(who)).slaps === lucky.slaps, codes(l));
  check('a palm that isn\'t there', codes(await times(7, i => slap('Nut', 'nut', { palm: [-1, 8, 1.5, '3', null, 1e9, [3]][i] }))) === '400,400,400,400,400,400,400');
  later(R.PALMS.again + 100); const at = (await save(who)).slaps; l = await times(8, i => slap(who, 'nut', { palm: i }));
  check('all 8 palms at once: one coconut each in 30 seconds', won(l).length === 1 && (await save(who)).slaps === at + won(l)[0].slaps && l.every(x => x.status === 200 || (x.status === 409 && x.error === R.ONE_NUT)), l.map(x => x.error));
  later(R.PALMS.wait - 3000); check('27 seconds later: not yet', (await slap(who, 'nut', { palm: (l.findIndex(x => x.status === 200) + 1) % 8 })).error === R.ONE_NUT);
  later(R.PALMS.again + 100); const had = (await save(who)).slaps; l = []; for (let i = 0; i < 8; i++) { l.push(await slap(who, 'nut', { palm: i })); later(R.PALMS.wait + 100); }
  check('all grown back after 90 seconds, one every 30 seconds', won(l).length === 8 && (await save(who)).slaps === had + l.reduce((n, x) => n + x.slaps, 0), codes(l));
  await give('Nut2', { slaps: 0 }); later(R.PALMS.again + 100); const r = await slap('Nut2', 'nut', { palm: 0 });
  check('counts twice with x2 Slaps, and it says how much it was', r.slaps % 2 === 0 && r.slaps >= 4 && r.me.slaps === r.slaps, r);
}

section('9. Tournaments');
{
  const tour = (n, more) => slap(n, 'tour', more), next = () => { const s = R.slotAt(clock()) + 1; return s; };
  for (const n of ['T1', 'T2', 'T3', 'T4']) await slap(n);
  let s = next(), t0 = R.startOf(s), r;
  goTo(t0 - R.TOUR.soon - 5000);
  check('joining is only open in the last minute, and only for the next one', (await tour('T1', { join: s })).status === 409 && (await tour('T1', { join: s + 1 })).status === 409 && (await tour('T1', { join: s - 1 })).status === 409);
  goTo(t0 - 50000); check('numbers that are none', codes(await times(7, i => tour('T1', { join: [-1, 1.5, String(s), null, 1e300, [s], true][i] }))) === '400,400,400,400,400,400,400' && (await tour('T1', {})).status === 400);
  let l = await Promise.all(['T1', 'T2', 'T3'].map(n => tour(n, { join: s })));
  r = await tour('T1', { join: s });
  check('three join at once', codes(l) === '200,200,200' && r.tour.in.slice().sort().join() === 'T1,T2,T3' && r.tour.prize.slaps === R.prizeOf(s).slaps, r);
  check('won before it starts: refused', (await tour('T1', { won: s })).status === 409);
  goTo(t0 + 1000); await Promise.all(['T1', 'T2', 'T3'].map(n => tour(n, { here: s, up: ['T1', 'T2', 'T3'].filter(x => x !== n) })));
  check('too late to join', (await tour('T4', { join: s })).status === 409);
  await tour('T2', { out: s, up: ['T1', 'T3'] }); await tour('T3', { out: s, up: ['T1'] });
  goTo(t0 + 8000); check('everyone else out after 8 seconds: not yet (nothing falls before 12)', (await tour('T1', { won: s })).status === 409);
  goTo(t0 + 13000);
  check('won by someone who never joined, or who is out: refused', (await tour('T4', { won: s })).status === 403 && (await tour('T2', { won: s })).status === 403 && (await tour('T4', { here: s })).status === 403);
  l = await times(20, () => tour('T1', { won: s }));
  const p = R.prizeOf(s), me = await save('T1');
  check('the last one standing wins, 20 times at once is still one prize', won(l).length > 0 && me.slaps === p.slaps && me.shards === p.shards, [codes(l), me.slaps, me.shards, p]);
  check('nobody else can win it afterwards', (await tour('T3', { won: s })).status === 409 && (await tour('T1', { out: s })).status === 200 && (await save('T3')).slaps === 0);

  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); await tour('T1', { join: s }); goTo(t0 + 60000);
  r = await tour('T1', { won: s }); check('alone: no prize', r.status === 403 && (await save('T1')).slaps === p.slaps, r);

  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); await tour('T1', { join: s }); await tour('T2', { join: s });
  goTo(t0 + 15000); check('someone whose page is still loading isn\'t gone yet', (await tour('T1', { won: s })).status === 409);
  await tour('T1', { here: s, up: ['T2'] }); await tour('T2', { here: s, up: ['T1'] }); goTo(t0 + 30000); r = await tour('T1', { won: s });
  check('someone else still standing: refused, whatever the page says', r.status === 409 && r.error === 'Someone else is still standing.', r);
  l = await Promise.all([tour('T1', { won: s }), tour('T2', { won: s })]); check('both say they won: neither', !won(l).length);
  goTo(t0 + 36000); await tour('T1', { here: s }); r = await tour('T1', { won: s });
  check('someone who closed the game: gone after 20 seconds', r.status === 200 && r.prize.slaps === R.prizeOf(s).slaps && r.tour.won === 'T1', r);
  check('an old one can\'t be won again', (await tour('T1', { won: s - 2 })).status === 403);

  // T3 joins and only says "here" again and again, but nobody ever sees them on the stage
  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); for (const n of ['T1', 'T2', 'T3']) await tour(n, { join: s });
  for (const at of [3000, 13000, 23000]) { goTo(t0 + at); await tour('T1', { here: s, up: ['T2'] }); await tour('T2', { here: s, up: ['T1'] }); await tour('T3', { here: s, up: ['T3'] }); }
  goTo(t0 + 25000); await tour('T1', { out: s, up: ['T2'] }); r = await tour('T3', { won: s }); check('stayed away and says they won, while someone stands: refused', r.status === 409, r);
  await tour('T2', { out: s, up: [] }); r = await tour('T3', { won: s }); check('...and when everyone else is out, too: nobody saw them there', r.status === 403 && r.error === 'You weren\'t in this tournament.' && !(await save('T3')).slaps, r);
  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); for (const n of ['T1', 'T3']) await tour(n, { join: s });
  goTo(t0 + 13000); await tour('T1', { here: s }); await tour('T3', { here: s, up: ['T1'] }); goTo(t0 + 22000); await tour('T3', { here: s }); r = await tour('T1', { won: s });
  check('someone who stays away doesn\'t hold up the one who really stands there', r.status === 200 && r.tour.won === 'T1', r);
  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); for (const n of ['T1', 'T2']) await tour(n, { join: s });
  goTo(t0 + 5000); await tour('T1', { here: s, up: ['T2'] }); await tour('T2', { here: s, up: ['T1'] }); goTo(t0 + 80000); await tour('T1', { out: s, up: [] }); r = await tour('T2', { won: s });
  check('seen at the start, but not for the last minute: refused', r.status === 403, r);

  s = next(); t0 = R.startOf(s); goTo(t0 - 30000); await tour('T3', { join: s }); await tour('T4', { join: s }); await tour('T3', { out: s });
  r = await tour('T4', { here: s }); check('leaving before it starts takes you off the list, and you can come back', r.tour.in.join() === 'T4' && (await tour('T3', { join: s })).tour.in.length === 2);
  goTo(t0 + R.TOUR.max + 31000); check('nothing to win once it\'s long over', (await tour('T3', { won: s })).status === 409);
  s = next(); goTo(R.startOf(s) - 30000); l = await times(16, i => tour('P' + i, { join: s }));
  check('16 people press Join at the same moment: all are in', won(l).length === 16 && (await tour('P0', { join: s })).tour.in.length === 16, codes(l));
}

section('10. Inviting friends');
{
  let r = await slap('Ann', 'invite', { to: 'Bea' }); const n = (await doc('users/Bea')).slapIn;
  check('a friend gets a notice', r.status === 200 && n.from === 'Ann' && typeof n.at === 'number' && (await doc('users/Bea')).orbs === 1000, [r, n]);
  check('again right away, and 10 times at once: refused', (await slap('Ann', 'invite', { to: 'Bea' })).status === 429 && won(await times(10, () => slap('Ann', 'invite', { to: 'Cal' }))).length === 1);
  later(31000); check('half a minute later it\'s fine', (await slap('Ann', 'invite', { to: 'Bea' })).status === 200);
  check('someone who isn\'t a friend, only one-sided, or nobody: refused', codes(await times(6, i => slap('Ann', 'invite', { to: ['Vic', 'Dee', 'Nobody', 'Ann', '../x', null][i] }))) === '403,403,403,400,400,400' && !(await doc('users/Dee')).slapIn);
  later(31000); await put('users/Bea/meta/blocks', { list: ['Ann'] }); check('blocked: refused', (await slap('Ann', 'invite', { to: 'Bea' })).status === 403);
}

section('11. The Owner\'s tools');
{
  const own = (n, who, what, more) => slap(n, 'owner', { who, what, ...more });
  await give('Two', { slaps: 0, total: 0, barred: [], gloves: ['default'], glove: 'default' });
  for (const n of ['Coo', 'Ops', 'Ann', 'Fake']) {
    const l = []; for (const what of ['find', 'giveGlove', 'takeGlove', 'giveSlaps', 'removeSlaps', 'setSlaps', 'reset', 'bots']) l.push(await own(n, n, what, { glove: 'overkill', bots: ['overkill'], n: 100 }));
    check(`${n} (${n === 'Coo' ? 'a Co-Owner' : n === 'Ops' ? 'an Admin' : n === 'Fake' ? 'owner written on the profile' : 'a player'}): every tool refused`, l.every(x => x.status === 403) && !((await save(n)) || { gloves: [] }).gloves.includes('overkill'), codes(l));
  }
  check('state says who the Owner is', (await slap('Root')).owner === true && (await slap('Coo')).owner === false && (await slap('Fake')).owner === false);
  let r = await own('Root', 'Two', 'giveSlaps', { n: 700 });
  check('give slaps (they unlock gloves)', r.status === 200 && r.who.slaps === 700 && r.who.gloves.includes('phantom') && !!r.me, r);
  r = await own('Root', 'Two', 'takeGlove', { glove: 'phantom' }); await fresh('Two', 'Vic'); await slap('Vic', 'sync', { got: { Two: 3 } });
  check('take a glove: slaps don\'t bring it back', !r.who.gloves.includes('phantom') && r.who.barred.join() === 'phantom' && !(await slap('Two')).me.gloves.includes('phantom') && (await slap('Two', 'wear', { glove: 'phantom' })).status === 403);
  r = await own('Root', 'Two', 'giveGlove', { glove: 'phantom' }); check('give it back, and OVERKILL for free', r.who.gloves.includes('phantom') && !r.who.barred.length && (await own('Root', 'Two', 'giveGlove', { glove: 'overkill' })).who.gloves.includes('overkill'));
  check('remove more than there are: 0, not less', (await own('Root', 'Two', 'removeSlaps', { n: 9999 })).who.slaps === 0 && (await own('Root', 'Two', 'setSlaps', { n: 0 })).status === 200 && (await own('Root', 'Two', 'setSlaps', { n: 55 })).who.slaps === 55);
  await give('Two', { shards: 9, effects: ['dust'], effect: 'dust', x2: true }); r = await own('Root', 'Two', 'reset');
  check('reset: all progress gone, what was paid for stays', r.who.slaps === 0 && r.who.total === 0 && r.who.shards === 0 && r.who.gloves.join() === 'overkill,default' && !r.who.effects.length && r.who.x2 === 'pass', r.who);
  // (any number, 0 included; what's more than a save holds fills it up)
  check('0 is fine and changes nothing', (r = await own('Root', 'Two', 'giveSlaps', { n: 0 })).status === 200 && r.who.slaps === 0, r);
  check('a huge number fills the save up', (r = await own('Root', 'Two', 'giveSlaps', { n: 1e300 })).status === 200 && r.who.slaps === 1e15 && (await own('Root', 'Two', 'setSlaps', { n: 1e18 })).who.slaps === 1e15 && (await own('Root', 'Two', 'removeSlaps', { n: 1e300 })).who.slaps === 0 && (await own('Root', 'Two', 'reset')).status === 200, r);
  check('the Owner\'s typing mistakes', codes(await Promise.all([own('Root', 'Two', 'giveSlaps', { n: -5 }), own('Root', 'Two', 'giveSlaps', { n: '5' }), own('Root', 'Two', 'giveSlaps', { n: 1.5 }), own('Root', 'Nobody', 'find'), own('Root', '../x', 'find'), own('Root', 'Two', 'giveGlove', { glove: 'nope' }), own('Root', 'Two', 'takeGlove', { glove: 'default' }), own('Root', 'Two', 'explode')])) === '400,400,400,404,400,400,400,400');
  r = await own('Root', 'New2', 'giveSlaps', { n: 50 }); check('someone who never played yet has them when they come', r.who.played === false && (await slap('New2')).me.slaps === 50);
  r = await own('Root', 'Root', 'giveSlaps', { n: 5 }); check('on themselves: their own numbers come back right', r.me.slaps === 5 && r.who.slaps === 5);
  // the Owner's bots: the others' games only show them when the server says that they are there
  const bots = async () => (await slap('Ann', 'sync', { who: ['Root', 'Coo', 'Fake', 'Two'] })).bots, crew = l => own('Root', undefined, 'bots', { bots: l }); r = await crew(['frostbite', null, 'underkill']);
  check('the Owner\'s bots, and the others can ask for their gloves', r.status === 200 && r.bots.join() === 'frostbite,,underkill' && r.me.slaps === 5 && JSON.stringify(await bots()) === '{"Root":["frostbite",null,"underkill"]}', [r, await bots()]);
  const wrong = []; for (const l of [['nope'], undefined, 'twin', [['twin']], ['spectator'], ['__proto__'], [5], Array(11).fill('twin'), { 0: 'twin', length: 1 }]) wrong.push(await crew(l));
  check('ten with OVERKILL; what isn\'t a glove, SPECTATOR and more than ten are refused', (await crew(Array(10).fill('overkill'))).bots.length === 10 && codes(wrong) === Array(9).fill(400).join() && (await bots()).Root.join() === Array(10).fill('overkill').join(), wrong.map(x => x.status));
  for (const n of ['Coo', 'Fake', 'Two']) await give(n, { bots: ['overkill'] }); await crew(['twin']); check('nobody else has any, even if their save says so', JSON.stringify(await bots()) === '{"Root":["twin"]}', await bots());
  await fresh('Root', 'Vic'); await slap('Vic', 'sync', { got: { Root: 1 } }); check('they stay when the Owner\'s slaps are counted', (await save('Root')).slaps > 5 && (await bots()).Root.join() === 'twin', await save('Root'));
  check('and they go', !(await crew([null, null])).bots.length && (await bots()) === undefined && !('bots' in await save('Root')), await save('Root'));

  // UNDERKILL and its badge, SPECTATOR and BOT MODE
  await give('Two', { gloves: ['default', 'frostbite'], barred: [], slaps: 1000, total: 1000, glove: 'frostbite', x2: false, badges: {} }); await give('Vic', { gloves: ['default', 'overkill'], barred: [], glove: 'overkill' });
  const cold = async (more, area = 'normal') => { later(2000); await fresh('Two', 'Vic'); await slap('Vic', 'sync', { got: { Two: 1 }, cold: ['Two'], area, ...more }); return (await slap('Two')).me; }, none = m => !m.badges.frost && !m.gloves.includes('underkill');
  check('UNDERKILL isn\'t there for slaps', !R.unlockedBy(1e15).includes('underkill') && none((await slap('Two')).me));
  const no = [await cold({ got: undefined }), await cold({ cold: undefined }), await cold({ cold: ['Ann'] }), await cold({ cold: 'Two' }), await cold({ cold: [['Two']] }), await cold({}, 'bots'), await cold({}, 'solo'), await cold({}, 'lobby')];
  await give('Two', { glove: 'default' }); no.push(await cold({})); await give('Two', { glove: 'frostbite' }); await give('Vic', { glove: 'default' }); no.push(await cold({})); await give('Vic', { glove: 'overkill' });
  await give('Two', { seen: clock() }); await slap('Two', 'sync', { cold: ['Two'], area: 'normal' }); no.push((await slap('Two')).me);
  check('no badge without a slap, by name only, in BOT MODE, in Solo, with another glove, without OVERKILL, or from yourself', no.every(none), no.map(m => m.badges));
  r = await cold({}); const at = r.badges.frost; check('OVERKILL put out with Frostbite: the badge, and UNDERKILL with it', at > 0 && Math.abs(at - clock()) < 5000 && r.gloves.includes('underkill'), r); r = await cold({}); check('it\'s given once', r.badges.frost === at && r.gloves.filter(g => g === 'underkill').length === 1, r);
  check('and it can be worn', (await slap('Two', 'wear', { glove: 'underkill' })).me.glove === 'underkill' && (await slap('Vic', 'wear', { glove: 'underkill' })).status === 403);
  r = await own('Root', 'Two', 'takeGlove', { glove: 'underkill' }); check('the Owner can take the glove (the badge stays) and give it back', !r.who.gloves.includes('underkill') && r.who.badges.frost === at && (await own('Root', 'Two', 'giveGlove', { glove: 'underkill' })).who.gloves.includes('underkill'), r.who);
  await give('Vic', { gloves: ['default', 'twin', 'underkill'], glove: 'underkill', badges: null, v: null }); r = (await slap('Vic')).me; await slap('Vic', 'wear', { glove: 'twin' }); check('unlocked with slaps before there was a badge: gone, the other gloves stay', r.gloves.join() === 'default,twin' && r.glove === 'default' && !(await save('Vic')).gloves.includes('underkill') && (await save('Vic')).v === 2, r);
  await give('Vic', { badges: { frost: 'x', other: 5 } }); check('a broken badge is none', JSON.stringify((await slap('Vic')).me.badges) === '{}'); await own('Root', 'Vic', 'giveGlove', { glove: 'underkill' }); check('given by the Owner it stays, without the badge', (await slap('Vic')).me.gloves.includes('underkill') && !(await slap('Vic')).me.badges.frost); await own('Root', 'Vic', 'takeGlove', { glove: 'underkill' });
  check('The Flex is there at 100,000 slaps, not before; one slap is enough, and bots don\'t get it by themselves', R.unlockedBy(1e5).includes('flex') && !R.unlockedBy(99999).includes('flex') && R.knocksOut('flex') && R.knocksOut('overkill') && !R.knocksOut('underkill') && !R.knocksOut('twin') && R.GLOVE.flex.power === 20 && R.GLOVE.flex.speed === 32 && Array.from({ length: 400 }, (_, i) => R.botGlove(() => (i % 100) / 100)).every(id => id !== 'flex'));
  await fresh('Two', 'Vic'); const calm = await save('Two'); await slap('Vic', 'sync', { got: { Two: 3 }, area: 'bots' }); check('slaps in BOT MODE count for nobody', JSON.stringify([(await save('Two')).slaps, (await save('Two')).hits]) === JSON.stringify([calm.slaps, calm.hits]), await save('Two'));
  check('SPECTATOR isn\'t for slaps', !R.unlockedBy(1e15).includes('spectator') && (await slap('Two', 'wear', { glove: 'spectator' })).status === 403);
  await own('Root', 'Two', 'giveGlove', { glove: 'spectator' }); r = await slap('Two', 'wear', { glove: 'spectator' }); await fresh('Two', 'Vic'); await slap('Vic', 'sync', { got: { Two: 3 }, area: 'normal' }); check('and who wears it gets no slaps', r.me.glove === 'spectator' && (await save('Two')).slaps === calm.slaps, await save('Two'));
}

section('12. Most slaps');
{
  for (let i = 0; i < 12; i++) await slap('Root', 'owner', { who: 'P' + i, what: 'setSlaps', n: 100000 + i });
  let r = await slap('P11'); const t = r.top;
  check('ten names, most first, only name and slaps', t.length === 10 && t[0].name === 'Con2' && t[1].name === 'P11' && t.every((x, i) => !i || x.slaps <= t[i - 1].slaps) && t.every(x => Object.keys(x).sort().join() === 'name,slaps'), t);
  check('turning slaps into Orbs doesn\'t take you off it', t[0].slaps === 150000);
  await slap('Root', 'owner', { who: 'Con2', what: 'reset' }); check('someone the Owner reset is gone from it at once', !(await slap('P11')).top.some(x => x.name === 'Con2'));
  later(30000); await fresh('Vic', 'P3'); await slap('Vic', 'sync', { got: { P3: 50 } }); check('a slap that counts moves you up', (await slap('Ann')).top[0].name === 'P3', (await slap('Ann')).top.slice(0, 2));
  r = await gone('P3');
  check('a deleted account leaves the board, and its save goes', r.ok === true && !(await save('P3')) && !(await slap('Ann')).top.some(x => x.name === 'P3'), r);
}

section('13. From the outside');
{
  const seen = await as(db, 'Ann', 'select * from public.referral_codes'), write = await as(db, 'Ann', `update public.referral_codes set data = '{}' where id = 'slapfall_user_Ann'`);
  check('no player can read or write a save, their own neither', (!seen.ok || !seen.rows.length) && (!write.ok || !write.count));
  const l = await times(160, () => slap('Spam', 'wear', { glove: 'default' }));
  check('160 requests in a minute: the last ones have to wait', l.some(x => x.status === 429) && won(l).length <= 150);
}
process.exit(summary() ? 1 : 0);
