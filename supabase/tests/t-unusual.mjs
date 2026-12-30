// Unusual Events' server (functions/_lib/frixion-unusual.js) through the real router and database rules (PGlite), above all as a
// player with the console open would use it: floors nobody was at, twice, too early, items nobody paid for, everything at once.
// The clock is moved in here. Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-unusual.mjs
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
const R = await import(pathToFileURL(ROOT + 'games/unusual/rules.js').href);
const { unusualPath } = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-unusual.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function send(route, text) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: text }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const call = (route, body) => send(route, JSON.stringify(body));
const { FLOORS, ITEM, ITEMS, stop, stopAt, stockOf, payOf, LATE, RIDE, OPEN } = R;
// While the game isn't open only the Owner gets in, so the players of this test are asked for through their own name when it is.
const PEOPLE = { Root: {}, Ann: {}, Coo: { coowner: true }, Fake: { owner: true }, Ban: { banned: true } };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
const PATH = unusualPath('Root');
const ue = (action, more = {}, name = 'Root') => call('unusual', { token: tokenOf(name), action, ...more });
const save = () => doc(PATH), give = more => upd(PATH, more), times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i))), codes = l => l.map(r => r.status).sort().join();
const real = Date.now; let shift = 0; Date.now = () => real() + shift; const clock = Date.now, goTo = ms => { shift += ms - clock(); };   // (goes forwards and, for a moment, back)
const next = (f, from = stopAt(clock()).n + 1) => { let n = from; while (!f(stop(n))) n++; return stop(n); };
const ride = async st => { goTo(st.open - 5000); await ue('board'); goTo(st.shut + 200); };   // (in before its doors opened, and it's over now)

section('1. Who gets in');
{
  check('it isn\'t open yet', OPEN === false);
  const all = await Promise.all(['Ann', 'Coo', 'Fake', 'Ban'].map(n => ue('state', {}, n))); check('a player, a Co-Owner, an account that calls itself Owner and a banned one don\'t get in', all.every(r => r.status === 403), all);
  check('...and no save is made for them', !(await doc(unusualPath('Ann'))) && !(await doc(unusualPath('Coo'))));
  check('without a sign-in neither', [400, 401, 403].includes((await call('unusual', { action: 'state' })).status));
  const r = await ue('state'); check('the Owner does, with an empty save', r.status === 200 && r.me.caps === 0 && !r.me.items.length && !r.me.temp.length && r.me.bag.sandwich === 0 && r.me.auth === undefined && r.me.since === undefined, r);
  check('an action that doesn\'t exist', codes(await Promise.all(['nope', 'constructor', '__proto__', 'toString'].map(a => ue(a)))) === '400,400,400,400');
}
section('2. What a floor pays');
{
  let st = next(s => s.id === 'cows'); goTo(st.shut + 100); let r = await ue('floor', { n: st.n, got: 8 });
  check('never walked in: nothing, and the page is told', r.status === 200 && r.paid.caps === 0 && r.me.caps === 0 && r.out === true, r);
  st = next(s => s.id === 'cows'); await ride(st); r = await ue('floor', { n: st.n, got: 3 }); check('surviving pays, and each bottlecap picked up is 3', r.paid.caps === FLOORS.cows.pay + 9 && r.me.streak === 1 && r.me.floors === 1, r);
  const again = await times(6, () => ue('floor', { n: st.n, got: 8 })); check('the same floor again, six at once: nothing', again.every(x => x.status === 200 && x.paid.caps === 0) && (await save()).caps === FLOORS.cows.pay + 9, again);
  st = next(s => s.id === 'night'); await ride(st); const c0 = (await save()).caps, l = await times(6, () => ue('floor', { n: st.n, got: 999999 })), want = payOf('night', { got: 10, streak: (await save()).streak });
  check('six at once on a new one: paid once, and never more bottlecaps than lie there', (await save()).caps === c0 + want && want < 120, [l.map(x => x.paid), want]);
  for (const got of [-5, 1.5, '9', null, NaN, [9], { a: 1 }, -1e99]) { st = next(s => FLOORS[s.id].loose > 0); await ride(st); const a = (await save()), x = await ue('floor', { n: st.n, got }); if (x.paid.caps !== payOf(st.id, { got: 0, streak: a.streak + 1 })) check('nonsense for the number of bottlecaps: ' + JSON.stringify(got), false, x.paid); }
  check('nonsense for the number of bottlecaps is none', true);
  st = next(s => s.id === 'belt'); goTo(st.open + LATE + 500); await ue('board'); goTo(st.shut + 200); r = await ue('floor', { n: st.n, got: 6 }); check('walking in late: nothing for that one', r.paid.caps === 0, r);
  st = next(s => s.id === 'quiz'); goTo(st.open - 3000); await ue('board'); goTo(st.open + 4000); r = await ue('floor', { n: st.n }); check('before its doors shut: refused', r.status === 409, r);
  goTo(st.shut + 61500); r = await ue('floor', { n: st.n }); check('much later: refused', r.status === 409, r);
  r = await Promise.all([0, -3, 1.5, 'x', null, Infinity, 1e300, 2 ** 53 - 1, 5].map(n => ue('floor', { n }))); check('floors that don\'t exist, long gone or far away: refused', r.every(x => x.status === 400 || x.status === 409), codes(r));
  st = next(s => s.id === 'cows'); await ride(st); const s0 = await save(); r = await ue('floor', { n: st.n, got: 2, inside: true }); check('stayed in the elevator: only what was picked up, and it isn\'t a floor in a row', r.paid.caps === payOf('cows', { got: 2, inside: true, streak: s0.streak }) && r.me.streak === s0.streak && r.paid.caps < 10, r);
  st = next(s => s.id === 'corner'); await ride(st); r = await ue('floor', { n: st.n, got: 5 }); check('a shop floor pays nothing', r.paid.caps === 0, r);
}
section('3. A whole hour in a row');
{
  await ue('state'); const c0 = (await save()).caps; let st = stopAt(clock()); st = stop(st.n + 1); goTo(st.open - 3000); await ue('board'); const end = clock() + 3600000; let n = 0;
  while (clock() < end) { goTo(st.shut + 100); if (!FLOORS[st.id].shop) { await ue('floor', { n: st.n, got: 99 }); n++; } st = stop(st.n + 1); }
  const s = await save(), got = s.caps - c0; check(`an hour with every bottlecap and no death: ${n} floors, ${got} bottlecaps`, got > 3000 && got < 7500 && s.streak === n && s.best >= n, s);
  const r = await ue('die'); check('dying ends the row, the best one stays, the bottlecaps too', r.me.streak === 0 && r.me.best === s.best && r.me.caps === s.caps, r); const a = next(x => x.id === 'tea'); goTo(a.shut + 200); check('...and nothing is paid until you walk in again', (await ue('floor', { n: a.n })).paid.caps === 0);
}
section('4. The Shop');
{
  await give({ caps: 750 }); let r = await ue('buy', { id: 'stopwatch' }); check('the Personal Stopwatch costs 750', r.me.caps === 0 && r.me.items.join() === 'stopwatch', r);
  check('a second one: refused', (await ue('buy', { id: 'stopwatch' })).status === 409); r = await ue('buy', { id: 'torch' }); check('without the bottlecaps: refused', r.status === 409 && (await save()).items.length === 1, r);
  await give({ caps: 1000 }); let l = await times(8, () => ue('buy', { id: 'umbrella' })); check('bought eight times at once: one, paid once', l.filter(x => x.status === 200).length === 1 && (await save()).caps === 50, codes(l));
  await give({ caps: 150 }); l = await times(5, () => ue('buy', { id: 'sandwich' })); check('five sandwiches at once with money for two: two', (await save()).bag.sandwich === 2 && (await save()).caps === 30, codes(l));
  await give({ caps: 9999, bag: { sandwich: 9 } }); check('never more than 9', (await ue('buy', { id: 'sandwich' })).status === 409);
  l = await times(12, () => ue('use', { id: 'sandwich' })); check('eaten twelve times at once with nine: nine', l.filter(x => x.status === 200).length === 9 && (await save()).bag.sandwich === 0, codes(l));
  l = await Promise.all(['constructor', '__proto__', '', null, 5, { a: 1 }, 'gold'].map(id => ue('buy', { id }))); check('items that don\'t exist', l.every(x => x.status === 400), codes(l));
  check('things you keep can\'t be used up, things you don\'t have can\'t be used', codes(await Promise.all([ue('use', { id: 'stopwatch' }), ue('use', { id: 'helmet' }), ue('use', { id: 'cola' })])) === '409,409,409');
}
section('5. Shop floors');
{
  await give({ caps: 5000, temp: [] }); let st = next(s => FLOORS[s.id].shop); const on = stockOf(st.n), off = ITEMS.find(i => i.kind === 'ride' && !stockOf(st.n).includes(i)); goTo(st.open - 5000);
  await ue('board'); check('before the doors open it\'s closed', (await ue('buy', { id: on[0].id, n: st.n })).status === 409); goTo(st.open + 3000);
  let r = await ue('buy', { id: on[0].id, n: st.n }); check('open: bought', r.status === 200 && r.me.temp.join() === on[0].id && r.me.caps === 5000 - on[0].price, r);
  check('what this shop doesn\'t have', (await ue('buy', { id: off.id, n: st.n })).status === 409); check('another stop\'s number, or none', codes(await Promise.all([ue('buy', { id: on[1].id, n: st.n + 1 }), ue('buy', { id: on[1].id })])) === '409,409');
  await ue('die'); check('dying takes it away', !(await save()).temp.length); check('from the lobby nothing can be bought there', (await ue('buy', { id: on[1].id, n: st.n })).status === 409);
  await ue('board'); r = await ue('buy', { id: on[1].id, n: st.n }); check('walking in again and buying works', r.me.temp.join() === on[1].id, r); check('used up by hand (a broken helmet)', !(await ue('use', { id: on[1].id })).me.temp.length);
  await ue('buy', { id: on[1].id, n: st.n }); check('opening the game again starts with nothing of the ride', !(await ue('state')).me.temp.length);
  st = next(s => FLOORS[s.id].shop && stockOf(s.n).some(x => x.id === 'medkit')); goTo(st.open + 1000); await ue('board'); const c = (await save()).caps; r = await ue('buy', { id: 'medkit', n: st.n }); check('a Medkit is kept until it\'s used', r.me.caps === c - ITEM.medkit.price && r.me.temp.includes('medkit'), r); const l = await times(4, () => ue('use', { id: 'medkit' })); check('and used once', l.filter(x => x.status === 200).length === 1 && !(await save()).temp.includes('medkit'), codes(l));
}
section('6. The save');
{
  await give({ caps: 5, items: ['torch', 'torch', 'gold', 'helmet', 7], temp: ['torch', 'helmet'], bag: { sandwich: 99, cola: -4, x: 5 }, total: 'x' }); const r = await ue('use', { id: 'sandwich' });
  check('a broken save is put right', r.me.items.join() === 'torch' && r.me.temp.join() === 'helmet' && r.me.bag.sandwich === 8 && r.me.bag.cola === 0 && r.me.total === 0, r);
  const read = await as(db, uidOf('Ann'), 'select * from public.docs where id like $1', ['%unusual%']).catch(e => ({ ok: false, error: String(e) })); check('no player can read it in the database', !read.ok || !read.rows.length, read);
}
section('7. The Owner\'s panel');
{
  const own = (what, more = {}, name = 'Root') => ue('owner', { what, ...more }, name), ann = () => doc(unusualPath('Ann')), world = () => doc('referralCodes/unusual_now');
  const no = await Promise.all(['Ann', 'Coo', 'Fake', 'Ban'].flatMap(n => [own('caps', { who: n, n: 1e6, how: 'give' }, n), own('fx', { id: 'gold', secs: 60 }, n), own('go', {}, n), own('reset', { who: 'Root' }, n)])); check('only the real Owner: 16 tries of four others change nothing', no.every(r => r.status === 403) && !(await ann()) && !(await world()), codes(no));
  let r = await own('find', { who: 'Ann' }); check('Ann hasn\'t played', r.status === 200 && r.who.played === false && r.who.caps === 0 && r.owner === true, r); check('nobody has this name', (await own('find', { who: 'Nobody' })).status === 404 && (await own('find', { who: 'a/b' })).status === 400);
  await times(5, () => own('caps', { who: 'Ann', n: 100, how: 'give' })); check('five gifts of 100 at once are 500', (await ann()).caps === 500 && (await ann()).total === 0, await ann()); await own('caps', { who: 'Ann', n: 900, how: 'take' }); check('taking more than there is leaves 0', (await ann()).caps === 0); r = await own('caps', { who: 'Ann', n: 70, how: 'set' }); check('set', r.who.caps === 70 && r.me.caps === (await save()).caps, r);
  check('no half or negative numbers', codes(await Promise.all([-5, 1.5, 'x', null].map(n => own('caps', { who: 'Ann', n, how: 'give' })))) === '400,400,400,400');
  await own('item', { who: 'Ann', id: 'duck', n: 1 }); await own('item', { who: 'Ann', id: 'duck', n: 1 }); await own('item', { who: 'Ann', id: 'soup', n: 50 }); r = await own('item', { who: 'Ann', id: 'chance', n: 1 }); check('items: once, food up to what fits, and those of shop floors', r.who.items.join() === 'duck' && r.who.bag.soup === ITEM.soup.most && r.who.temp.join() === 'chance', r); r = await own('item', { who: 'Ann', id: 'duck', n: 0 }); check('and taken away', !r.who.items.length); check('no made up item', (await own('item', { who: 'Ann', id: 'constructor', n: 1 })).status === 400);
  await upd(unusualPath('Ann'), { last: 777, floors: 9 }); r = await own('reset', { who: 'Ann' }); check('reset: nothing left, but a paid stop stays paid', r.who.caps === 0 && r.who.floors === 0 && !r.who.temp.length && r.who.bag.soup === 0 && (await ann()).last === 777, r);
  r = await own('fx', { id: 'gold', secs: 60 }); check('an effect for everyone, for a minute', r.fx.on.gold > clock() + 59000 && r.fx.on.gold <= clock() + 60000, r); const st = next(s => FLOORS[s.id].level > 0 && !FLOORS[s.id].shop); await ride(st); goTo(st.shut + 200);
  await own('fx', { id: 'gold', secs: 60 }); r = await ue('floor', { n: st.n, got: 0 }); check('double bottlecaps are paid', r.paid.caps === 2 * payOf(st.id, { got: 0, inside: false, streak: r.me.streak, lucky: false }), r); await own('fx', { id: 'gold', secs: 0 }); check('and turned off', !(await ue('news')).fx.on.gold);
  await own('fx', { id: 'giant', secs: 30 }); r = await own('fx', { id: 'tiny', secs: 30 }); check('not giant and tiny at once', r.fx.on.tiny && !r.fx.on.giant); check('no made up effect or time', codes(await Promise.all([own('fx', { id: 'x', secs: 30 }), own('fx', { id: 'safe', secs: 1e9 }), own('do', { who: 'Ann', id: 'ban' })])) === '400,400,400');
  await own('do', { who: 'Root', id: 'launch' }); await own('do', { who: 'Ann', id: 'kill' }); r = await ue('news'); check('what\'s done to a player only they are told', r.fx.one.length === 1 && r.fx.one[0].id === 'launch', r); goTo(clock() + 21000); check('and only for 20 seconds', !(await ue('news')).fx.one.length);
  const cur = next(s => !FLOORS[s.id].shop); goTo(cur.open + 3000 - (await world()).shift); await ue('board'); const goal = Object.keys(FLOORS).find(f => f !== cur.id && f !== stop(cur.n + 1).id); r = await own('go', { id: goal }); let c = stopAt(r.now); check('a floor picked: its ride begins', c.id === goal && Math.abs(r.now - c.from) < 1500 && r.fx.shift > 0, [r, c]);
  check('it\'s next already', (await own('go', { id: goal })).status === 409 && (await own('go', {})).status === 409); goTo(clock() + RIDE * 1000 + FLOORS[goal].secs * 1000 + 300); r = await ue('floor', { n: c.n, got: 0 }); check('and it pays', FLOORS[goal].shop || r.status === 200 && r.paid.caps > 0, r);
  const was = (await world()).shift, now = (await ue('news')).now, here = stopAt(now); goTo(clock() + here.open + 2000 - now); r = await own('go', {}); c = stopAt(r.now); check('end this floor: the next one', c.n === here.n + 1 && r.fx.shift > was, [here, c]);
}
summary();
