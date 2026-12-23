// Voice calls and screenshares, the server's part (functions/_lib/frixion-voice.js) through the real router and database
// rules (PGlite): who gets a ticket for which room, what is on it, and that nobody can make or change one themselves.
// Run: PGLITE=file:///.../pglite/dist/index.js node supabase/tests/t-voice.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { generateKeyPairSync } from 'node:crypto';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
let turnCalls = 0;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url);
  if (u.startsWith('https://rtc.live.cloudflare.com/')) { turnCalls++; return new Response(JSON.stringify({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: ['turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] }), { status: 201 }); }
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(u);
  if (!m) throw new Error('this test has no network: ' + u);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  const head = { 'Content-Type': 'application/json' };
  return r.ok ? new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head }) : new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = async (path, more) => put(path, { ...(await doc(path)), ...more });

const pem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', VOICE_KEY: pem };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = (name, uid = uidOf(name)) => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
async function call(name, action, more = {}) {
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/voice', { method: 'POST', body: JSON.stringify({ token: name && tokenOf(name), action, ...more }) }), env: ENV, params: { path: ['voice'] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const PEOPLE = { Ann: {}, Bea: {}, Cal: {}, Dee: {}, Out: {}, Mod: {}, Low: {}, Ban: { banned: true }, Mut: { mutedUntil: Date.now() + 1e7 }, Jay: {}, Bri: { bankBricked: true }, Ops: { op: true }, Root: {}, Boss: {} };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
await put('userHacks/Jay', { jail: { until: Date.now() + 1e7 } }).catch(() => {});
const dm = (a, b, more = {}) => put(`dms/${[a, b].sort().join('_')}`, { participants: [a, b].sort(), ...more });
await dm('Ann', 'Bea'); await dm('Ann', 'Cal', { blockedBy: ['Cal'] }); await dm('Ann', 'Mut'); await dm('Ann', 'Jay'); await dm('Ann', 'Bri'); await dm('Cal', 'Root', { blockedBy: ['Cal'] });
await put('groupDMs/g1', { participants: ['Ann', 'Bea', 'Cal'], ownerId: 'Ann' });
const ROLES = [{ id: 'everyone', permsV2: true, permissions: ['viewChannels', 'connect', 'speak', 'useVAD'], position: 0 }, { id: 'mod', permissions: ['muteMembers', 'deafenMembers', 'moveMembers'], position: 5 }, { id: 'low', permissions: [], position: 1 }];
await put('servers/s1', { name: 'One', ownerId: 'Boss', members: ['Boss', 'Ann', 'Bea', 'Cal', 'Dee', 'Mod', 'Low', 'Mut', 'Jay', 'Ops'], roles: ROLES, memberRoles: { Mod: ['mod'], Low: ['low'] }, timeouts: { Dee: Date.now() + 1e7 } });
await put('servers/s1/channels/talk', { name: 'talk', type: 'voice' });
await put('servers/s1/channels/staff', { name: 'staff', type: 'voice', overwrites: { everyone: { deny: ['viewChannels'], allow: [] }, mod: { allow: ['viewChannels'], deny: [] } } });
await put('servers/s1/channels/quiet', { name: 'quiet', type: 'voice', overwrites: { everyone: { deny: ['speak', 'useVAD'], allow: [] } } });
await put('servers/s1/channels/shut', { name: 'shut', type: 'voice', overwrites: { everyone: { deny: ['connect'], allow: [] } } });
await put('servers/s1/channels/text', { name: 'text' });
await put('servers/s1/threads/t1', { channelId: 'text', name: 'open' });
await put('servers/s1/threads/t2', { channelId: 'text', name: 'private', private: true, members: ['Ann'] });

const ec = async () => { const p = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); return Buffer.from(await crypto.subtle.exportKey('raw', p.publicKey)).toString('base64url'); };
const KEY = await ec();
const S = n => ('s' + n).padEnd(16, 'x');
async function open(kind, t, pub) {
  const [text, sig] = String(t).split('.');
  const k = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: pub.n, e: pub.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`frixion-${kind}.${text}`));
  return ok ? JSON.parse(Buffer.from(text, 'base64url')) : null;
}
const join = (name, room, more = {}) => call(name, 'join', { room, use: 'call', key: KEY, s: S(name), ...more });

section('DM calls');
let r = await join('Ann', 'dm:Ann_Bea');
check('starts a call', r.status === 200 && r.fresh === true && r.call.by === 'Ann' && r.call.had.join() === 'Ann', JSON.stringify(r).slice(0, 300));
let t = await open('ticket', r.ticket, r.pub);
check('the ticket names the room, the person, the key', t && t.r === 'dm:Ann_Bea' && t.u === 'Ann' && t.k === KEY && t.s === S('Ann') && t.sp === 1 && t.w === 'c', JSON.stringify(t));
check('it runs out in ten minutes', t.e - r.now === 600000);
check('signed for one purpose only', await open('order', r.ticket, r.pub) === null);
const [text, sig] = r.ticket.split('.');
check('a changed ticket is worth nothing', await open('ticket', b64({ ...t, u: 'Bea' }) + '.' + sig, r.pub) === null);
let c = await doc('dms/Ann_Bea'), m = await doc('dms/Ann_Bea/messages/' + r.call.id);
check('the chat says there is a call', c.call.id === r.call.id && c.lastMessage.text === 'Started a call' && c.lastMessage.username === 'Ann' && c.updatedAt.$t > 0, JSON.stringify(c));
check('and has its message', m && m.system === 'call' && m.uid === 'Ann' && m.place === 'dm' && m.createdAt.$t > 0 && !m.call.end, JSON.stringify(m));
const first = r, id = r.call.id;
r = await join('Bea', 'dm:Ann_Bea');
check('the other one joins the same call', r.status === 200 && !r.fresh && r.call.id === id && r.call.had.join() === 'Ann,Bea');
check('and meets them at the same places', r.line.join() === first.line.join() && r.feed.join() === first.feed.join() && r.line[0] !== r.feed[0]);
r = await join('Bea', 'dm:Ann_Bea', { use: 'screen' });
check('a screen ticket has a line of its own', r.status === 200 && r.line[0] !== first.line[0] && (await open('ticket', r.ticket, r.pub)).w === 's' && !r.call);
r = await call('Ann', 'leave', { room: 'dm:Ann_Bea' });
check('leaving while someone is still in it ends nothing', r.status === 200 && !(await doc('dms/Ann_Bea')).call.end);
r = await call('Bea', 'leave', { room: 'dm:Ann_Bea', last: true });
c = await doc('dms/Ann_Bea'); m = await doc('dms/Ann_Bea/messages/' + id);
check('the last one out ends it', c.call.end > 0 && m.call.end > 0 && m.call.had.join() === 'Ann,Bea' && m.createdAt.$t > 0, JSON.stringify(m));
r = await join('Ann', 'dm:Ann_Bea');
check('calling again after an answered call is a new message', r.fresh && r.call.id !== id);
const id2 = r.call.id;
await call('Ann', 'leave', { room: 'dm:Ann_Bea', last: true });
r = await join('Ann', 'dm:Ann_Bea');
check('calling again right after nobody answered uses the same message', r.fresh && r.call.id === id2 && r.call.again === true && !(await doc('dms/Ann_Bea/messages/' + id2)).call.end);
r = await call('Bea', 'decline', { room: 'dm:Ann_Bea' });
check('declining is noted', (await doc('dms/Ann_Bea')).call.no.join() === 'Bea');
r = await join('Bea', 'dm:Ann_Bea');
check('and can still be changed', r.call.had.join() === 'Ann,Bea' && r.call.no.length === 0);
r = await join('Bea', 'dm:Ann_Bea', { alone: true });
check('an empty call left behind is closed and a new one starts', r.fresh && r.call.by === 'Bea' && (await doc('dms/Ann_Bea/messages/' + id2)).call.lost === true);
await rpc('fx_commit', { writes: [{ path: 'dms/Ann_Bea/messages/' + r.call.id, delete: true }] }).catch(e => console.log(e.message));
r = await call('Bea', 'leave', { room: 'dm:Ann_Bea', last: true });
check('a call whose message was deleted still ends', r.status === 200 && (await doc('dms/Ann_Bea')).call.end > 0);

section('Who may not');
const no = async (label, p, code, words) => { const x = await p; check(label, x.status === code && (!words || new RegExp(words, 'i').test(x.error)), x.status + ' ' + x.error); };
await no('nobody signed in', call(null, 'join', { room: 'dm:Ann_Bea' }), 401);
await no('someone who isn\'t in the DM', join('Out', 'dm:Ann_Bea'), 403, 'chat');
await no('someone who isn\'t in the group', join('Out', 'gdm:g1'), 403);
await no('a banned account', join('Ban', 'dm:Ann_Bea'), 403, 'banned');
await no('whoever they blocked', join('Ann', 'dm:Ann_Cal'), 403, 'can\'t call');
await no('whoever you blocked', join('Cal', 'dm:Ann_Cal'), 403, 'unblock');
check('the Owner still can', (await join('Root', 'dm:Cal_Root')).status === 200);
await no('a muted account', join('Mut', 'dm:Ann_Mut'), 403, 'muted');
await no('a bricked account', join('Bri', 'dm:Ann_Bri'), 402);
await no('no key', join('Ann', 'dm:Ann_Bea', { key: 'x' }), 400);
await no('no session', join('Ann', 'dm:Ann_Bea', { s: 'x' }), 400);
await no('a room that can\'t be', join('Ann', 'dm:Ann_Bea:x'), 400);
await no('a room with a path in it', join('Ann', 'dm:../users/Ann'), 400);
await no('a DM that isn\'t there', join('Ann', 'dm:Ann_Zed'), 403);

section('Voice channels');
r = await join('Ann', 'ch:s1:talk');
t = await open('ticket', r.ticket, r.pub);
check('a member joins', r.status === 200 && t.sp === 1 && t.va === 1 && !t.m && !t.d && !r.call && r.keys[0].length === 43, JSON.stringify(t));
await no('someone who isn\'t in the server', join('Out', 'ch:s1:talk'), 403, 'see');
await no('a channel you can\'t see', join('Ann', 'ch:s1:staff'), 403, 'see');
await no('a channel without Connect', join('Ann', 'ch:s1:shut'), 403, 'permission');
await no('a text channel', join('Ann', 'ch:s1:text'), 400, 'voice channel');
await no('someone timed out', join('Dee', 'ch:s1:talk'), 403, 'timed out');
r = await join('Ann', 'ch:s1:quiet'); t = await open('ticket', r.ticket, r.pub);
check('without Speak and Use Voice Activity the ticket says so', r.status === 200 && !t.sp && !t.va);
check('the server\'s owner may everything', (await join('Boss', 'ch:s1:staff')).status === 200 && (await open('ticket', (await join('Boss', 'ch:s1:quiet')).ticket, r.pub)).sp === 1);
check('Frixion staff in the server too', (await join('Ops', 'ch:s1:shut')).status === 200);
r = await call('Ann', 'join', { room: 'ch:s1:text', use: 'screen', key: KEY, s: S('Ann') });
check('screens can be shared in text channels', r.status === 200 && (await open('ticket', r.ticket, r.pub)).sh === 1);
r = await call('Dee', 'join', { room: 'ch:s1:text', use: 'screen', key: KEY, s: S('Dee') });
check('someone timed out only watches', r.status === 200 && !(await open('ticket', r.ticket, r.pub)).sh);
check('a private thread is for its members', (await call('Ann', 'join', { room: 'th:s1:text:t2', use: 'screen', key: KEY, s: S('Ann') })).status === 200
  && (await call('Bea', 'join', { room: 'th:s1:text:t2', use: 'screen', key: KEY, s: S('Bea') })).status === 403 && (await call('Bea', 'join', { room: 'th:s1:text:t1', use: 'screen', key: KEY, s: S('Bea') })).status === 200);
await no('a thread of another channel', call('Bea', 'join', { room: 'th:s1:talk:t1', use: 'screen', key: KEY, s: S('Bea') }), 403);

section('One call at a time');
r = await join('Ann', 'ch:s1:talk');
check('a ticket is renewed', (await call('Ann', 'renew', { room: 'ch:s1:talk', use: 'call', key: KEY, s: S('Ann') })).status === 200);
await join('Ann', 'dm:Ann_Bea', { s: S('Ann2') });
r = await call('Ann', 'renew', { room: 'ch:s1:talk', use: 'call', key: KEY, s: S('Ann') });
check('not after joining elsewhere', r.status === 409 && r.elsewhere === true);
await call('Ann', 'leave', { room: 'dm:Ann_Bea', last: true });

section('Looking');
r = await call('Ann', 'look', { rooms: ['dm:Ann_Bea', 'gdm:g1', 'dm:Cal_Root', 'srv:s1', 'ch:s1:talk', 'ch:s1:staff', 'ch:s1:text', 'th:s1:text:t2', 'nonsense', 7] });
check('only the rooms you may see', Object.keys(r.feeds).sort().join() === 'dm:Ann_Bea,gdm:g1,srv:s1' && Object.keys(r.keys).sort().join() === 'ch:s1:talk,ch:s1:text,th:s1:text:t2', JSON.stringify([r.feeds, r.keys]));
check('and until when that holds', r.until > r.now && r.until < r.now + 86400000 + 1300000);
r = await call('Out', 'look', { rooms: ['dm:Ann_Bea', 'srv:s1', 'ch:s1:talk'] });
check('nothing for anybody else', !Object.keys(r.feeds).length && !Object.keys(r.keys).length);
const a1 = await call('Ann', 'look', { rooms: ['srv:s1', 'ch:s1:talk'] }), b1 = await call('Bea', 'look', { rooms: ['srv:s1', 'ch:s1:talk'] }), j1 = await join('Ann', 'ch:s1:talk', { s: S('Ann3') });
check('everyone who may gets the same', a1.feeds['srv:s1'][0] === b1.feeds['srv:s1'][0] && a1.keys['ch:s1:talk'][0] === b1.keys['ch:s1:talk'][0] && j1.feed[0] === a1.feeds['srv:s1'][0] && j1.keys[0] === a1.keys['ch:s1:talk'][0]);

section('Mute, Deafen and Move Members');
const order = (name, what, who, more = {}) => call(name, 'order', { room: 'ch:s1:talk', what, who, ...more });
r = await order('Mod', 'mute', 'Ann');
let o = r.order && await open('order', r.order, r.pub || first.pub);
check('a moderator mutes', r.status === 200 && o.o === 'mute' && o.u === 'Ann' && o.b === 'Mod' && o.r === 'ch:s1:talk', JSON.stringify(r).slice(0, 200));
r = await join('Ann', 'ch:s1:talk', { s: S('Ann4') });
check('and it stays on their next ticket', (await open('ticket', r.ticket, r.pub)).m === 1);
await order('Mod', 'deafen', 'Ann'); await order('Mod', 'unmute', 'Ann');
r = await join('Ann', 'ch:s1:talk', { s: S('Ann5') }); t = await open('ticket', r.ticket, r.pub);
check('undone and changed one by one', !t.m && t.d === 1);
await no('without the permission', order('Ann', 'mute', 'Bea'), 403, 'permission');
await no('yourself', order('Mod', 'unmute', 'Mod'), 403);
await no('the server\'s owner', order('Mod', 'mute', 'Boss'), 403);
await no('Frixion staff', order('Mod', 'kick', 'Ops'), 403);
await no('made-up orders', order('Mod', 'constructor', 'Ann'), 400);
check('moving to a channel they may join', (await order('Mod', 'move', 'Bea', { to: 'quiet' })).status === 200);
await no('not to one they can\'t', order('Mod', 'move', 'Bea', { to: 'staff' }), 403, 'they don');
await no('not to a text channel', order('Mod', 'move', 'Bea', { to: 'text' }), 400);
check('disconnecting', (await order('Boss', 'kick', 'Mod')).status === 200);
check('the server\'s documents stay out of reach', !(await as(db, 'Ann', `select data from public.referral_codes where id like 'voice%'`).catch(() => ({ rows: [] }))).rows?.length);

section('The way through strict networks');
check('nothing extra without a TURN key', !(await join('Bea', 'ch:s1:talk')).ice && turnCalls === 0);
ENV.TURN_KEY_ID = 'id'; ENV.TURN_KEY_TOKEN = 'tk';
r = await join('Bea', 'ch:s1:talk'); await join('Cal', 'ch:s1:talk');
check('with one, everybody gets it, asked for once', r.ice.length === 2 && r.ice[1].username === 'u' && turnCalls === 1);
delete ENV.VOICE_KEY;
await no('a site without a key says so', join('Bea', 'ch:s1:talk'), 503);
summary();
