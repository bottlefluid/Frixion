// Venion's Transfer (functions/_lib/frixion-venion.js) through the real router: only the account's own devices get the messages,
// and nothing stays in the database afterwards. Run: PGLITE=file:///.../pglite/dist/index.js node supabase/tests/t-venion.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SB = 'http://supabase.test', db = await makeDb();
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url), m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(u);
  if (u.includes('accounts:delete')) return new Response('{}');
  if (!u.startsWith(SB)) throw new Error('this test has no network: ' + u);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args), q = m ? null : restRead(u);
  const r = await serial(() => (q ? as(db, 'server', q.sql, q.params) : as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])))));
  return new Response(JSON.stringify(r.ok ? (q ? r.rows : r.rows[0].r) : { code: r.code, message: r.error }), { status: r.ok ? 200 : 400, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', AUTH_URL: 'http://auth.test/v1' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href), { VENION } = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-venion.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now - 5, auth_time: now - 5, exp: now + 3600 })}.x`; };
const call = async (route, body) => { const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify(body) }), env: ENV, params: { path: [route] } }); return { status: res.status, ...(await res.json().catch(() => ({}))) }; };
const dev = c => 'dev_' + c.repeat(32), v = (name, device, action, more = {}, uid) => call('venion', { token: tokenOf(name, uid), device: device && dev(device), action, ...more });
const lies = async () => (await db.query("select id from public.referral_codes where id like 'venion%' order by 1")).rows.map(r => r.id).filter(id => id !== 'venionindex');
const listed = async () => Object.keys(((await doc('referralCodes/venionindex')) || { list: {} }).list);
for (const n of ['Root', 'Ann', 'Bob']) { await put('accounts/' + uidOf(n), { username: n }); await put('users/' + n, { username: n, authUid: uidOf(n), orbs: 1 }); }
const now = Date.now();
await put('devices/' + dev('a'), { accounts: ['Ann'], lastSeen: now, name: 'Windows' }); await put('devices/' + dev('e'), { accounts: ['Bob'], lastSeen: now });

section('1. Starting');
let r = await v('Ann', 'a', 'start', { n: 3, parts: 2 }); check('no other device: nothing goes to the cloud', r.alone === true && !(await lies()).length, r);
await put('devices/' + dev('b'), { accounts: ['Ann', 'Bob'], lastSeen: now, name: 'iPhone', browser: 'Safari' }); await put('devices/' + dev('c'), { accounts: ['Ann'], lastSeen: now }); await put('devices/' + dev('d'), { accounts: ['Ann'], lastSeen: now - 15 * 86400000 }); await put('devices/' + dev('f'), { accounts: ['Ann'], lastSeen: now, banned: true });
check('no messages, too many parts, no device: refused', (await Promise.all([v('Ann', 'a', 'start', { n: 0, parts: 1 }), v('Ann', 'a', 'start', { n: 1, parts: VENION.parts + 1 }), v('Ann', null, 'start', { n: 1, parts: 1 })])).every(x => x.status === 400));
r = await v('Ann', 'a', 'start', { n: 3, parts: 2 }); const id = r.id;
check('it waits for the two devices seen lately', r.status === 200 && r.devices.map(x => x.d).sort().join() === [dev('b'), dev('c')].join() && r.devices.some(x => x.name === 'iPhone, Safari'), r);
check('a page can\'t read it', !(await as(db, 'Ann', "select * from public.referral_codes")).rows?.length);

section('2. Sending and taking');
check('another device, account or part number can\'t send', (await Promise.all([v('Ann', 'b', 'part', { id, i: 0, z: 'g:x' }), v('Ann', 'a', 'part', { id, i: 2, z: 'g:x' }), v('Ann', 'a', 'part', { id, i: 0.5, z: 'g:x' }), v('Ann', 'a', 'part', { id, i: 0, z: 'x' }), v('Ann', 'a', 'part', { id, i: 0, z: 'g:' + 'x'.repeat(VENION.part) }), v('Ann', 'a', 'part', { id: 'nope', i: 0, z: 'g:x' })])).every(x => x.status === 400) && (await v('Bob', 'a', 'part', { id, i: 0, z: 'g:evil' })).none === true);
await v('Ann', 'a', 'part', { id, i: 0, z: 'g:one' }); check('half of it can\'t be taken yet', (await v('Ann', 'b', 'get', { id, i: 0 })).none === true && !(await doc('users/Ann')).vt);
r = await v('Ann', 'a', 'part', { id, i: 1, z: 'j:two' }); check('all parts: the other devices are told', r.ready === true && (await doc('users/Ann')).vt.id === id, r);
check('nothing can be changed afterwards', (await v('Ann', 'a', 'part', { id, i: 0, z: 'g:evil' })).status === 400);
check('another account gets nothing, also on a shared device', (await Promise.all([v('Bob', 'b', 'state'), v('Bob', 'b', 'get', { id, i: 0 }), v('Bob', 'b', 'got', { id })])).every(x => x.none === true));
check('its own devices get it', (await v('Ann', 'b', 'get', { id, i: 0 })).z === 'g:one' && (await v('Ann', 'c', 'get', { id, i: 1 })).z === 'j:two' && (await v('Ann', 'b', 'get', { id, i: 2 })).none === true);
const l = await Promise.all([v('Ann', 'b', 'got', { id }), v('Ann', 'c', 'got', { id }), v('Ann', 'a', 'got', { id })]);
check('two devices finish at the same moment: done', l.some(x => x.done === true), l); check('nothing is left in the cloud', !(await lies()).length && !(await listed()).length && !(await doc('users/Ann')).vt, await lies());

section('3. Stopping, forgetting, deleting');
const start = async (n = 'Ann', d = 'a', uid) => { const s = await v(n, d, 'start', { n: 1, parts: 1 }, uid); await v(n, d, 'part', { id: s.id, i: 0, z: 'g:x' }, uid); return s.id; };
await start(); check('stopped', (await v('Ann', 'a', 'stop')).none === true && !(await lies()).length && !(await listed()).length);
await start(); await start(); check('started twice: only the new one lies there', (await lies()).length === 2);
ENV.VENION_SHIFT_MS = String(3 * 86400000 + 1000); check('after 3 days it goes when a device looks', (await v('Ann', 'b', 'state')).none === true && !(await lies()).length); ENV.VENION_SHIFT_MS = '';
await start(); ENV.VENION_SHIFT_MS = String(3 * 86400000 + 1000); await put('devices/' + dev('b'), { accounts: ['Ann', 'Bob'], lastSeen: now + 3 * 86400000 }); await start('Bob', 'e');
check('...or when somebody else starts one', (await lies()).join() === 'venion_Bob,venionpart_0_Bob' && (await listed()).join() === 'Bob' && !(await doc('users/Ann')).vt, await lies()); await v('Bob', 'e', 'stop'); ENV.VENION_SHIFT_MS = '';
await start(); await put('accounts/uid-new', { username: 'Ann' }); await put('users/Ann', { username: 'Ann', authUid: 'uid-new', orbs: 1 });
check('somebody new with the same name gets nothing', (await v('Ann', 'b', 'state', {}, 'uid-new')).none === true && !(await lies()).length);
await start('Ann', 'a', 'uid-new'); r = {}; for (let i = 0; i < 9 && !r.ok; i++) r = await call('terminate', { token: tokenOf('Root'), username: 'Ann' });
check('a deleted account takes it along', r.ok === true && !(await lies()).length && !(await listed()).length, r);
process.exit(summary() ? 1 : 0);
