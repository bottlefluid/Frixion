// Overcontrol RNG's Top Players board (functions/_lib/frixion-ocrng.js) through the real router and database rules (PGlite):
// the first lists from the saves, the numbers for the next rolls, what counts and when, the Owner's tools, deleted accounts.
// OCRNG_SHIFT_MS moves its clock. Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-ocrng.mjs
// LAG=60 makes every trip to the database take about that many milliseconds, as on the real site.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, deny, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let queue = Promise.resolve(), trips = 0;
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url));
  const read = m ? null : restRead(String(url && url.url ? url.url : url));
  if (read) { const r = await serial(() => as(db, 'server', read.sql, read.params)); return new Response(JSON.stringify(r.ok ? r.rows : { message: r.error }), { status: r.ok ? 200 : 400 }); }
  if (!m) throw new Error('this test has no network: ' + url);
  trips++;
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

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', OCRNG_SHIFT_MS: '0' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const D = await import(pathToFileURL(ROOT + 'games/ocrng/data.js').href);
const { ocrngPath } = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-ocrng.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function send(route, text) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: text }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const call = (route, body) => send(route, JSON.stringify(body));
const gone = async username => { let r, n = 0; do { r = await call('terminate', { token: T.Root, username }); if (r.hasMore && !r.cleaned) await new Promise(go => setTimeout(go, 1000)); } while (r.hasMore && ++n < 20); return r; };   // (in rounds, like the Admin panel)
const DAY = 86400000, TOP = 'referralCodes/ocrng_top';
const PEOPLE = {
  Ann: {}, Bob: {}, Cal: {}, Dee: {}, Eve: {}, New: {}, Two: {}, Day: {}, Bad: {}, Skip: {}, Late: {}, Old: {}, Fast: {}, Taken: {}, Spam: {}, top: {}, Ban: { banned: true }, Jay: {}, Bri: { bankBricked: true },
  Plus: { subPlan: 'plus', subUntil: Date.now() + 60 * DAY }, Go: { subPlan: 'go', subUntil: Date.now() + 60 * DAY }, Over: { subPlan: 'plus', subUntil: Date.now() - 1000 },
  Root: {}, Coo: { coowner: true }, Ops: { op: true }, Fake: { owner: true }, Gone: {}, Wip: {},
};
for (let i = 0; i < 30; i++) PEOPLE['P' + i] = {};
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
const T = Object.fromEntries(Object.keys(PEOPLE).map(n => [n, tokenOf(n)]));
const oc = (name, action = 'state', more = {}) => call('ocrng', { token: T[name], action, ...more });
const save = name => doc(ocrngPath(name));
// asks like the page does: with the seed it got the last time
const seeds = {};
const ask = async (name, n = 100, more = {}) => { const r = await oc(name, 'rolls', { n, after: seeds[name] || null, ...more }); if (r.status === 200) seeds[name] = r.seed; return r; };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const codes = l => l.map(r => r.status).join();
let shift = 0;
const later = ms => { shift += ms; ENV.OCRNG_SHIFT_MS = String(shift); };
const bestOf = (r, luck = 1) => D.rarestOf(r.n, luck, D.numbersOf(r.seed));
const near = (n, want) => n >= want && n <= want + 5;   // (the test itself takes a moment too)
const S = (rolls, best, more = {}) => ({ rolls, best, bestRarity: D.auraKey(best || 'common').rarity, auras: { common: 5 }, ...more });
const flat = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));   // (whatever order the names are in)
const rare = D.AURAS_RAREST_FIRST.filter(a => !a.only).map(a => a.id);   // (rarest first)

section('1. The first lists, from the saves');
{
  await put('rngSaves/Ann', S(339000.7, rare[5], { name: 'Someone else' })); await put('rngSaves/Bob', S(31700000, rare[30]));
  await put('rngSaves/Cal', S('many', 'nothing', { bestRarity: 1e12 })); await put('rngSaves/Dee', S(-5, 'common'));
  await db.query(`insert into public.rng_saves (id, data) values ('Eve', '{"rolls": 1e309, "best": "common", "bestRarity": 1e309}')`);
  await put('rngSaves/sac_Dee', S(9e9, rare[0])); await put('rngSaves/Wip', S(500, rare[2], { late: 120 })); await put('rngSaves/Gone', S(70, rare[1]));
  const l = await times(6, () => oc('Dee'));
  check('six people open the game at once: everyone gets the same lists', codes(l) === '200,200,200,200,200,200' && new Set(l.map(r => flat(r.top))).size === 1, l.map(r => [r.status, r.error]));
  const t = l[0].top, kept = await doc(TOP);
  check('most rolls first; broken numbers and another game\'s saves aren\'t on it', flat(t.rolls) === flat([{ name: 'Bob', n: 31700000 }, { name: 'Ann', n: 339000 }, { name: 'Wip', n: 380 }, { name: 'Gone', n: 70 }]), t.rolls);
  check('the rarest auras until now are a list of their own', !t.rare.length && t.old.map(x => x.name).join() === 'Gone,Wip,Ann,Bob' && t.old[2].best === rare[5] && Math.abs(t.at - Date.now()) < 60000, t);
  await put('rngSaves/Eve', S(1e15, rare[0])); await upd('rngSaves/Bob', { rolls: 5e14 });
  check('what a save says later changes nothing', flat((await oc('Ann')).top) === flat(t) && flat(await doc(TOP)) === flat(kept));
  let r = await ask('Bob'); check('someone on the first list starts with that number, and a day\'s worth of rolls', (await save('Bob')).rolls === 31700000 && near(Math.floor((await save('Bob')).room), 144000 - 100), await save('Bob'));
  r = await ask('Eve'); check('someone who isn\'t starts from nothing', (await save('Eve')).rolls === 0 && r.n === 100 && !r.top.rolls.some(x => x.name === 'Eve'), r.top.rolls);
  await deny('a player can\'t read the lists themselves', as(db, 'Ann', `select * from public.referral_codes where id like 'ocrng%'`));
  await deny('...or their own numbers', as(db, 'Bob', `select public.fx_get('referralCodes/ocrng_user_Bob') r where (public.fx_get('referralCodes/ocrng_user_Bob')->>'exists')::boolean`));
  await deny('...or write them', as(db, 'Bob', `select public.fx_commit($1::jsonb)`, [JSON.stringify([{ path: ocrngPath('Bob'), set: { auth: uidOf('Bob'), rolls: 1e15, best: rare[0] } }])]));
  await deny('...or the lists', as(db, 'Coo', `select public.fx_commit($1::jsonb)`, [JSON.stringify([{ path: TOP, set: { rolls: [{ name: 'Coo', n: 1e15 }] } }])]));
}

section('2. The numbers of the next rolls');
{
  let r = await ask('New', 100);
  check('a seed and how many', r.status === 200 && /^[0-9a-f]{32}$/.test(r.seed) && r.n === 100 && r.took === 0 && Math.abs(r.now - Date.now()) < 5000, r);
  check('nothing counts yet', (await save('New')).rolls === 0 && (await save('New')).best === 'common' && !r.top.rolls.some(x => x.name === 'New'));
  const first = r, want = bestOf(r);
  check('the page finds the same rarest roll with them', (await save('New')).next.best === want.key);
  let low = 0; { const a = D.numbersOf(r.seed), b = D.numbersOf(r.seed); for (let i = 0; i < r.n; i++) { const base = D.rollAura(1, '', 'clear', {}, D.threeOf(a)), mine = D.rollAura(35, 'night', 'glitched', { gem: 3, mut: 4 }, D.threeOf(b)); if (mine.aura.rarity < base.aura.rarity) low++; } }
  check('no roll is less rare with more luck', low === 0, low);
  const again = await oc('New', 'rolls', { n: 100, after: null });
  check('the same request again: the same numbers, nothing counts', again.seed === first.seed && again.n === 100 && (await save('New')).rolls === 0);
  r = await ask('New', 50);
  check('asking for the next ones counts them', r.seed !== first.seed && r.n === 50 && (await save('New')).rolls === 100 && (await save('New')).best === want.key && r.top.rolls.some(x => x.name === 'New' && x.n === 100) && (want.aura.id === 'common' || r.top.rare.some(x => x.name === 'New' && x.best === want.key)), [await save('New'), r.top]);
  const other = await oc('New', 'rolls', { n: 100, after: 'f'.repeat(32), late: 30 });
  check('another device without the last numbers gets the same ones, and what it rolled before counts with the next', other.seed === r.seed && other.n === 50 && other.took === 0 && (await save('New')).rolls === 100, other);
  const l = await times(12, () => oc('New', 'rolls', { n: 40, after: r.seed, late: 7 }));
  check('twelve times at once: counted once, one answer for all', codes(l).split(',').every(c => c === '200' || c === '409') && new Set(l.filter(x => x.status === 200).map(x => x.seed + x.took)).size === 1 && (await save('New')).rolls === 157, [codes(l), await save('New')]);
  check('...and all of it is one place on the list', (await oc('Ann')).top.rolls.filter(x => x.name === 'New').length === 1);
  // someone who asks and asks: what they saw counts all the same
  let sum = 0; for (let i = 0; i < 6; i++) { const x = await ask('Skip', 30); sum += i < 5 ? x.n : 0; }
  check('numbers nobody rolled with count too', (await save('Skip')).rolls === sum && sum === 150);
}

section('3. How many can count');
{
  let r = await ask('Day', 20000);
  check('a new player starts with 300', r.n === 300, r.n);
  r = await ask('Day', 20000); check('...and then has to wait', r.n <= 5, r.n);
  later(60000); r = await ask('Day', 20000); check('a minute is 100 rolls', near(r.n, 100), r.n);
  later(31 * DAY); let all = 0; for (let i = 0; i < 9; i++) all += (await ask('Day', 20000)).n;
  check('a month is a day\'s worth: 144,000', near(all, 144000), all);
  r = await ask('Late', 100, { late: 1000 }); check('late rolls: as many as there is room for', r.n === 100 && near(r.took, 200) && near((await save('Late')).rolls, 200), [r, await save('Late')]);
  later(DAY); r = await ask('Late', 100, { late: 50000 }); check('...at most 20,000 at a time', r.took === 20000 && near((await save('Late')).rolls, 20300) && D.auraKey((await save('Late')).best).rarity >= 1000, [r.took, await save('Late')]);
  const lost = await oc('Late', 'rolls', { n: 100, after: (await save('Late')).next.after, late: 50000 });
  check('...and the same request again says the same', lost.took === 20000 && lost.seed === r.seed && near((await save('Late')).rolls, 20300));
  const before = JSON.stringify(await save('Bad')), bad = [];
  for (const n of [-1, 1.5, '5', 1e9, 20001, null, undefined, [], {}, true, NaN]) bad.push((await oc('Bad', 'rolls', { n })).status);
  check('made-up numbers: refused', bad.every(c => c === 400) && JSON.stringify(await save('Bad')) === before, bad);
  const odd = await oc('Bad', 'rolls', { n: 10, late: -5, after: { a: 1 } }), odd2 = await oc('Bad', 'rolls', { n: 10, late: 'x', after: odd.seed });
  check('...and a made-up number of late ones is none', odd.took === 0 && odd2.took === 0 && (await save('Bad')).rolls === 10, [odd, odd2]);
  const calm = trips; await ask('Late', 10); check('one request is two trips to the database', trips - calm === 2, trips - calm);
}

section('4. Normal luck, and who may play');
{
  for (const [name, luck] of [['Plus', 1.25], ['Go', 1], ['Over', 1]]) { const r = await ask(name, 300); check(`${name}: counted at ${luck}`, (await save(name)).next.best === bestOf(r, luck).key); }
  await put('referralCodes/hack_user_Jay', { jail: { until: Date.now() + DAY, at: Date.now(), active: true } });
  const jail = await ask('Jay'), brick = await ask('Bri'), ban = await ask('Ban');
  check('banned, jailed and bricked accounts are refused', ban.status === 403 && /banned/.test(ban.error) && jail.status === 403 && jail.jailed === true && brick.status === 402 && brick.bricked === true, [ban, jail, brick]);
  check('a sign-in that isn\'t theirs, or none: refused', (await call('ocrng', { token: tokenOf('Ann', 'uid-someoneelse'), action: 'rolls', n: 5 })).status === 403 && (await call('ocrng', { action: 'rolls', n: 5 })).status === 401 && (await send('ocrng', 'null')).status === 401);
  check('things that aren\'t there', (await oc('Ann', 'freeRolls')).status === 400 && (await oc('Ann', '__proto__')).status === 400);
  await put(ocrngPath('Taken'), { auth: 'uid-the-one-before', rolls: 9e9, best: rare[0], room: 144000, at: Date.now(), next: null });
  const r = await ask('Taken', 20000); check('a deleted player\'s name starts from nothing for whoever takes it', r.n === 300 && (await save('Taken')).rolls === 0 && (await save('Taken')).best === 'common', await save('Taken'));
  await ask('top', 5); await ask('top', 5); check('a player called top has numbers of their own', (await save('top')).rolls === 5 && Array.isArray((await doc(TOP)).rolls));
}

section('5. The lists');
{
  for (let i = 0; i < 30; i++) { await put(ocrngPath('P' + i), { auth: uidOf('P' + i), rolls: 1000 + i, best: rare[40 - i], room: 1000, at: Date.now() + shift, next: null }); await ask('P' + i, 1, { late: 1 }); }
  const t = (await oc('Ann')).top, kept = await doc(TOP);
  check('eight are shown, 25 kept, nobody twice, the most first', t.rolls.length === 8 && t.rare.length === 8 && kept.rolls.length === 25 && kept.rare.length === 25 && new Set(kept.rolls.map(x => x.name)).size === 25 && new Set(kept.rare.map(x => x.name)).size === 25 && kept.rolls.every((x, i, l) => !i || x.n <= l[i - 1].n) && kept.rare.every((x, i, l) => !i || D.auraKey(x.best).rarity <= D.auraKey(l[i - 1].best).rarity), [kept.rolls.length, kept.rare.length]);
  check('only names, numbers and auras', t.rolls.every(x => Object.keys(x).sort().join() === 'n,name') && t.rare.concat(t.old).every(x => Object.keys(x).sort().join() === 'best,name') && Object.keys(t).sort().join() === 'at,old,rare,rolls', t);
  const at = JSON.stringify(kept); await put(ocrngPath('Ops'), { auth: uidOf('Ops'), rolls: 3, best: 'common', room: 100, at: Date.now() + shift, next: null }); await ask('Ops', 1, { late: 1 });
  check('someone who isn\'t on them changes nothing', JSON.stringify(await doc(TOP)) === at);
  // everyone at once
  const l = await times(12, i => ask('P' + (18 + i), 1, { late: 500 })), after = await doc(TOP);
  check('twelve players at once: every one of them gets through, and none of them is missing on the list', codes(l) === Array(12).fill(200).join() && (await Promise.all(l.map((_, i) => save('P' + (18 + i))))).every((x, i) => x.rolls > 1500 && after.rolls.some(y => y.name === 'P' + (18 + i) && y.n === x.rolls)), [codes(l), after.rolls]);
  // more saves than the first list holds
  await db.query(`delete from public.referral_codes where id like 'ocrng%'`); await db.query(`delete from public.rng_saves where id in ('Eve', 'Cal', 'sac_Dee')`); await upd('rngSaves/Bob', { rolls: 31700000 }); for (const n of Object.keys(PEOPLE)) seeds[n] = null;
  for (let i = 0; i < 30; i++) await put('rngSaves/P' + i, S(2000 + i, 'common'));
  await oc('Ann'); await upd('rngSaves/P1', { rolls: 1e14 }); await upd('rngSaves/P0', { late: 500 }); await ask('P1'); await ask('P0'); await ask('Fast');
  const top = await doc(TOP);
  check('someone past the first 25: what their save says without the late ones, no more than the last of the 25', top.first.length === 25 && top.least === top.first[24].n && (await save('P1')).rolls === top.least && (await save('P0')).rolls === 1500 && (await save('Fast')).rolls === 0, [top.least, await save('P1'), await save('P0')]);
}

section('6. The Owner\'s tools');
{
  const l = []; for (const n of ['Coo', 'Ops', 'Fake', 'Ann']) l.push(await oc(n, 'owner', { who: 'Ann', what: 'rolls', n: 1e12 }));
  check('Co-Owner, op, a made-up Owner and players: refused', codes(l) === '403,403,403,403' && !await save('Ann'), l);
  await ask('Ann', 60); await ask('Ann', 60);
  let r = await oc('Root', 'owner', { who: 'Ann', what: 'rolls', n: 12 });
  check('Set rolls: the number and the place on the list', r.status === 200 && (await save('Ann')).rolls === 12 && !(await doc(TOP)).rolls.some(x => x.name === 'Ann' && x.n !== 12) && D.auraKey((await save('Ann')).best).key === (await save('Ann')).best, [r, await save('Ann')]);
  r = await oc('Root', 'owner', { who: 'Ann', what: 'rolls', n: 7e14 }); check('...upwards too', r.top.rolls[0].name === 'Ann' && r.top.rolls[0].n === 7e14);
  r = await ask('Ann', 60); await ask('Ann', 60); check('...and rolls after that count on top of it', (await save('Ann')).rolls === 7e14 + r.n);
  r = await oc('Root', 'owner', { who: 'Bob', what: 'wipe' });
  const t = await doc(TOP);
  check('Wipe: nothing counted, and off every list', r.status === 200 && (await save('Bob')).rolls === 0 && (await save('Bob')).best === 'common' && ['first', 'rolls', 'rare', 'old'].every(k => !t[k].some(x => x.name === 'Bob')), await save('Bob'));
  r = await ask('Bob', 50); await ask('Bob', 50); check('...and they can start again', (await save('Bob')).rolls === 50);
  r = await oc('Root', 'owner', { who: 'Root', what: 'rolls', n: 5 }); check('the Owner\'s own', r.status === 200 && (await save('Root')).rolls === 5);
  const bad = []; for (const x of [{ who: 'Nobody', what: 'rolls', n: 5 }, { who: '../x', what: 'wipe' }, { what: 'wipe' }, { who: 'Ann', what: 'rolls', n: -1 }, { who: 'Ann', what: 'rolls', n: 1e16 }, { who: 'Ann', what: 'rolls', n: 1.5 }, { who: 'Ann', what: 'rolls' }, { who: 'Ann', what: 'aura', n: 5 }]) bad.push((await oc('Root', 'owner', x)).status);
  check('things that aren\'t there', bad.join() === '404,400,400,400,400,400,400,400', bad);
}

section('7. Deleted accounts, and too many requests');
{
  await ask('Gone', 200); await oc('Root', 'owner', { who: 'Gone', what: 'rolls', n: 8e14 }); check('(first of all)', (await oc('Ann')).top.rolls[0].name === 'Gone');
  const r = await gone('Gone'), t = await doc(TOP);
  check('a deleted account leaves every list, and its numbers go', r.ok === true && !await save('Gone') && ['first', 'rolls', 'rare', 'old'].every(k => !t[k].some(x => x.name === 'Gone')), r);
  const l = await times(40, () => oc('Spam')); check('40 requests in a minute: the last ones have to wait', l.filter(x => x.status === 429).length === 10, codes(l));
}

process.exit(summary() ? 1 : 0);
