// Deleting an account (terminateAccount and functions/_lib/frixion-gone.js) through the real router: "Bob_1" is written into every
// place that holds a name, then deleted, and afterwards every table is searched for the name. What belongs to others has to stay.
//   PGLITE=file:///.../pglite/dist/index.js node supabase/tests/t-gone.mjs
//   REAL=1: against a real Postgres 17 and the real PostgREST (first `_cloud/lab/pg17/pg.sh start` and `pg.sh fresh gone`)
import { spawn, execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SB = 'http://supabase.test', REAL = !!process.env.REAL, PORT = 3198;
const SOCK = process.env.PG_SOCK || '/var/tmp/frixion-pg17/sock', DB = process.env.DB || 'gone', net = globalThis.fetch;
let db, rest, ask;
if (REAL) {
  rest = spawn(process.env.PGRST || '/tmp/frixion-lab/postgrest/postgrest', [], { stdio: 'ignore', env: { ...process.env, PGRST_DB_URI: `postgresql://postgres@/${DB}?host=${SOCK}&port=55417`, PGRST_DB_SCHEMAS: 'public',
    PGRST_DB_ANON_ROLE: 'service_role', PGRST_SERVER_PORT: String(PORT), PGRST_DB_MAX_ROWS: '1000', PGRST_LOG_LEVEL: 'error' } });
  for (let i = 0; i < 100; i++) { try { if ((await net(`http://127.0.0.1:${PORT}/config?limit=1`)).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  ask = async sql => JSON.parse(execFileSync('psql', ['-U', 'supabase_admin', '-h', SOCK, '-p', '55417', '-d', DB, '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', `select coalesce(json_agg(q), '[]') from (${sql}) q`], { encoding: 'utf8', maxBuffer: 1e9 }));
} else {
  db = await makeDb();
  ask = async sql => (await db.query(sql)).rows;
}
let lock = Promise.resolve(), sent = 0, most = 0;
const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url);
  if (u.includes('accounts:delete')) { sent++; return new Response('{}', { status: 200 }); }
  if (!u.startsWith(SB + '/rest/v1/')) throw new Error('this test has no network: ' + u);
  sent++;
  if (REAL) return net(`http://127.0.0.1:${PORT}/${u.slice(SB.length + 9)}`, { method: init.method || 'GET', body: init.body, headers: { 'Content-Type': 'application/json' } });
  const m = /\/rpc\/(\w+)$/.exec(u);
  let r;
  if (m) {
    const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
    r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  } else { const q = restRead(u); r = await serial(() => as(db, 'server', q.sql, q.params)); }
  return new Response(JSON.stringify(r.ok ? (m ? r.rows[0].r : r.rows) : { code: r.code, message: r.error }), { status: r.ok ? 200 : 400, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }), j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const seed = async docs => { const all = Object.entries(docs); for (let i = 0; i < all.length; i += 300) await rpc('fx_commit', { writes: all.slice(i, i + 300).map(([path, set]) => ({ path, set })) }); };
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', AUTH_URL: 'http://auth.test/v1' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: now - 5, auth_time: now - 5, exp: now + 3600 })}.x`; };
const call = async (route, body) => {
  sent = 0;
  const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify(body) }), env: ENV, params: { path: [route] } });
  const out = { status: res.status, ...(await res.json().catch(() => ({}))) };
  most = Math.max(most, sent);
  return out;
};

const B = 'Bob_1', TWIN = 'BobX1', now = Date.now();   // (the twin: _ means "any letter" in a like)
const dmOf = (a, b) => [a, b].sort().join('_');
const msg = (uid, more = {}) => ({ uid, username: uid, text: 'hi', createdAt: now, ...more });
const person = (name, more = {}) => ({ username: name, authUid: uidOf(name), orbs: 100, friends: [], incomingRequests: [], outgoingRequests: [], ...more });
const D1 = dmOf('Ann', B), D2 = dmOf(B, 'Cy'), D3 = dmOf('Ann', 'Cy');
const docs = {
  'accounts/uid-root': { username: 'Root' }, 'accounts/uid-ann': { username: 'Ann' }, ['accounts/' + uidOf(B)]: { username: B }, 'accounts/uid-cy': { username: 'Cy' }, 'accounts/uid-bobx1': { username: TWIN },
  'users/Root': person('Root', { owner: true }),
  'users/Ann': person('Ann', { friends: [B, 'Cy'], incomingRequests: [B], referredBy: B, slapIn: { from: B, at: now }, chessIn: { from: B, id: 'g9' } }),
  'users/Cy': person('Cy', { friends: ['Ann'], outgoingRequests: [B], referredBy: 'Ann', slapIn: { from: 'Ann', at: now } }),
  ['users/' + B]: person(B, { friends: ['Ann'], aboutMe: 'x' }), ['users/' + TWIN]: person(TWIN, { friends: ['Cy'] }),
  // its own
  [`users/${B}/meta/blocks`]: { list: ['Cy'] }, [`users/${B}/meta/bookmarks`]: { items: [] }, [`users/${B}/mentions/m1`]: { from: 'Ann', text: 'x' }, [`users/${B}/privateNotes/Ann`]: { text: 'about Ann' },
  // what others keep
  'users/Ann/meta/blocks': { list: [B, TWIN] }, [`users/Ann/privateNotes/${B}`]: { text: 'their note about it' }, 'users/Cy/privateNotes/Ann': { text: 'stays' },
  'users/Ann/meta/read': { [D1]: now, [D3]: now, 'ch:s1:c1': now }, 'users/Ann/meta/pinnedDMs': { list: ['dm:' + D1, 'dm:' + D3] }, 'users/Ann/meta/closedDMs': { map: { [D1]: now, [D3]: now } },
  'users/Ann/meta/bookmarks': { items: [{ id: `dm|||${D1}||b9`, mid: 'b9', uid: 'Ann', text: 'mine in the DM' }, { id: 'ch|s1|c1|||b1', mid: 'b1', uid: B, username: B, text: 'by Bob' }, { id: 'ch|s1|c1|||a1', mid: 'a1', uid: 'Ann', text: 'stays' }, { id: 'ch|s1|c1|||t1', mid: 't1', uid: TWIN, text: 'stays' }] },
  'users/Ann/meta/scheduledMsgs': { items: [{ id: 'x1', sendAt: now + 9e6, text: 'to Bob', target: { view: 'dm', dmId: D1 } }, { id: 'x2', sendAt: now + 9e6, text: 'thread', target: { view: 'channel', sid: 's1', cid: 'c1', tid: 't1', tData: { private: true, members: ['Ann', B] } } }, { id: 'x3', sendAt: now + 9e6, text: 'to Cy', target: { view: 'dm', dmId: D3 } }] },
  'users/Ann/mentions/p1': { from: B, text: 'ping' }, 'users/Ann/mentions/p2': { from: 'Cy', text: 'ping' },
  // DMs and groups
  ['dms/' + D1]: { participants: ['Ann', B], lastMessage: { text: 'x' }, updatedAt: now }, ['dms/' + D2]: { participants: [B, 'Cy'], updatedAt: now }, ['dms/' + D3]: { participants: ['Ann', 'Cy'], updatedAt: now },
  [`dms/${D1}/messages/a`]: msg('Ann'), [`dms/${D1}/messages/b`]: msg(B), [`dms/${D1}/typing/Ann`]: { at: now }, [`dms/${D1}/typing/${B}`]: { at: now }, [`dms/${D3}/messages/a`]: msg('Ann'),
  'groupDMs/g1': { participants: ['Ann', B, 'Cy'], ownerId: B, name: 'g', lastMessage: { username: B, text: 'last' }, updatedAt: now }, 'groupDMs/g2': { participants: [B], ownerId: B, updatedAt: now },
  'groupDMs/g1/messages/b': msg(B), 'groupDMs/g1/messages/a': msg('Ann', { replyTo: { id: 'b', uid: B, text: 'hi' }, reactions: { x: [B, 'Cy'] }, lastReaction: { by: B, emoji: 'x' } }), [`groupDMs/g1/typing/${B}`]: { at: now },
  'groupDMs/g2/messages/b': msg(B),
  // servers: a member, the owner, only kicked long ago, the only one in it
  'servers/s1': { name: 'one', ownerId: 'Ann', members: ['Ann', B, 'Cy', TWIN], roles: [], memberRoles: { [B]: ['r1'], [TWIN]: ['r1'] }, nicknames: { [B]: 'Bobby', Cy: 'Cyy' }, timeouts: { [B]: now + 9e6 } },
  'servers/s2': { name: 'two', ownerId: B, members: [B, 'Cy', 'Ann'], roles: [{ id: 'adm', permissions: ['administrator'] }], memberRoles: { Ann: ['adm'] } },
  'servers/s3': { name: 'three', ownerId: 'Cy', members: ['Cy'], nicknames: { [B]: 'old' }, vanished: [B, 'Cy'] },
  'servers/s4': { name: 'four', ownerId: B, members: [B] }, 'serverCards/s4': { name: 'four' }, 'servers/s4/channels/c1': { name: 'c', type: 'text' }, 'servers/s4/channels/c1/messages/b': msg(B),
  'servers/s3/private/main': { bannedUsers: [B, 'Zed'], banInfo: { [B]: { by: 'Cy', at: 1 }, Zed: { by: B, at: 2, reason: 'spam' } } },
  'servers/s3/private/log': { auditLog: [{ at: 1, by: B, action: 'created #x' }, { at: 2, by: 'Cy', action: `kicked ${B}: spam` }, { at: 3, by: 'Cy', action: `banned ${B}2` }, { at: 4, by: 'Cy', action: `changed ${B}'s nickname to x` }, { at: 5, by: 'Cy', action: 'created #y' }] },
  'servers/s1/channels/c1': { name: 'c1', type: 'text', lastMessage: { uid: B, text: 'x' }, lastMessageAt: now }, 'servers/s1/channels/c2': { name: 'c2', type: 'text', lastMessage: { uid: TWIN, text: 'x' }, lastMessageAt: now },
  'servers/s1/channels/c1/messages/b1': msg(B, { reactions: { y: ['Ann'] } }),
  'servers/s1/channels/c1/messages/a1': msg('Ann', { reactions: { '👍': [B, 'Cy'], '`': ['Cy'], z: [TWIN] }, replyTo: { id: 'b1', uid: B, username: B, text: 'hi' }, lastReaction: { by: B, emoji: '👍', at: now } }),
  'servers/s1/channels/c1/messages/a2': msg('Ann', { poll: { question: 'q', options: ['a', 'b'], votes: { [B]: 1, Cy: 0, [TWIN]: 1 } } }),
  'servers/s1/channels/c1/messages/t1': msg(TWIN, { replyTo: { id: 'a1', uid: 'Ann', text: 'hi' }, reactions: { q: [TWIN] } }),
  [`servers/s1/channels/c1/slow/${B}`]: { at: now }, [`servers/s1/channels/c1/typing/${B}`]: { at: now },
  'servers/s1/threads/t1': { channelId: 'c1', name: 'talk', createdBy: B, starterUid: B, starterId: 'b1', private: true, members: ['Ann', B] }, 'servers/s1/threads/t1/messages/a': msg('Ann'), 'servers/s1/threads/t1/messages/b': msg(B), [`servers/s1/threads/t1/typing/${B}`]: { at: now },
  'servers/s1/threads/t2': { channelId: 'c1', name: 'only Bob', createdBy: B, starterUid: 'Ann', starterId: 'a1' }, 'servers/s1/threads/t2/messages/b': msg(B),
  'servers/s1/threads/t3': { channelId: 'c1', name: 'from Cy', createdBy: 'Cy', starterUid: 'Cy', starterId: 'x', private: true, members: ['Cy', B] },
  'servers/s1/events/e1': { title: 'party', createdBy: B, interested: ['Ann', B] }, 'servers/s1/events/e2': { title: 'chess', createdBy: 'Ann', interested: ['Cy', B] }, 'servers/s1/webhooks/w1': { name: 'hook', createdBy: B, token: 't' },
  // the rest
  'devices/d1': { accounts: [B] }, 'devices/d2': { accounts: [B, 'Ann'] }, 'devices/d3': { accounts: [B], banned: true }, 'ips/i1': { accounts: [B] }, 'ips/i2': { accounts: [TWIN, B], vmAllowed: true },
  'gardenTrades/x1': { from: B, to: 'Ann', status: 'open', fromDone: false }, 'gardenTrades/x2': { from: 'Ann', to: B, status: 'open', fromDone: false, give: { a: 1 } }, 'gardenTrades/x3': { from: 'Ann', to: B, status: 'accepted', fromDone: true }, 'gardenTrades/x4': { from: 'Ann', to: 'Cy', status: 'open' },
  'pushSubs/p1': { uid: B, sub: 1 }, 'loginCodes/l1': { username: B }, 'loans/o1': { from: B, to: 'Ann', amount: 1, status: 'active' }, 'loans/o2': { from: 'Ann', to: 'Cy', amount: 1, status: 'active' },
  'redeemCodes/AAA': { code: 'AAA', type: 'orbs', value: 5, createdBy: 'Root', maxUses: 5, uses: 2, usedBy: [B, 'Cy'], redeemedBy: B }, 'redeemCodes/BBB': { code: 'BBB', type: 'premium', value: 30, createdBy: B, bought: true, maxUses: 1, uses: 0, usedBy: [], redeemedBy: null }, 'redeemCodes/CCC': { code: 'CCC', type: 'orbs', value: 5, createdBy: 'Root', maxUses: 3, redeemedBy: B },
  [`referralCodes/bank_user_${B}`]: { cards: ['1'] }, 'referralCodes/bank_card_1': { owner: B, type: 'debit' }, 'referralCodes/ABC234': { u: B }, [`referralCodes/season_${B}`]: { xp: 1 },
  'referralCodes/hack_user_Ann': { hackAlerts: [{ id: 'h1', attackerName: B, amount: 5 }, { id: 'h2', attackerName: 'Cy', amount: 6 }], trail: [{ victim: B, amount: 3 }], hotOrbs: 0 }, 'referralCodes/voice_srv_s1': { mute: { [B]: 1, Cy: 1 }, deaf: { [B]: 1 } },
  ['rngSaves/' + B]: { rolls: 1 }, ['eggs/' + B]: { x: 1 }, ['orbDays/' + B]: { n: 1 },
};
// (more than one round of its messages, and of messages that have to be changed)
for (let i = 0; i < 950; i++) docs[`servers/s1/channels/c2/messages/b${i}`] = msg(B);
for (let i = 0; i < 700; i++) docs[`servers/s1/channels/c2/messages/a${i}`] = msg('Ann', { reactions: { x: [B] } });
await seed(docs);
await seed({ 'chessGames/g1': { players: ['Ann', B], w: 'Ann', b: B, status: 'over', result: '1-0' }, 'chessGames/g2': { players: ['Ann', 'Cy'], w: 'Ann', b: 'Cy', status: 'over', result: '1-0' } });
if (REAL) execFileSync('psql', ['-U', 'supabase_admin', '-h', SOCK, '-p', '55417', '-d', DB, '-qAt', '-c', "alter table public.chess_games disable trigger all; update public.chess_games set updated_at = now() - interval '1 minute'; alter table public.chess_games enable trigger all"]);
else await db.exec("alter table public.chess_games disable trigger all; update public.chess_games set updated_at = now() - interval '1 minute'; alter table public.chess_games enable trigger all");
const tables = (await ask("select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> 'gone' order by 1")).map(r => r.t);
const search = async who => { const out = []; for (const t of tables) for (const r of await ask(`select to_jsonb(x)::text as r from public.${t} x`)) if (new RegExp(`${who}(?![0-9])`).test(r.r)) out.push(t + ' ' + r.r.slice(0, 200)); return out; };

section('1. Deleting Bob_1');
{
  const before = await search(B); check(`the name stands in ${before.length} places`, before.length > 1600);
  const others = (await search(TWIN)).length;
  check('a player can\'t delete anybody', (await call('terminate', { token: tokenOf('Ann'), username: B })).status === 403);
  check('...and nothing happened', !!(await doc('users/' + B)) && (await search(B)).length === before.length);
  let r, rounds = 0; do { r = await call('terminate', { token: tokenOf('Root'), username: B }); rounds++; } while (r.status === 200 && r.hasMore && rounds < 60);
  check(`deleted in ${rounds} rounds, at most ${most} requests in one`, r.status === 200 && r.ok === true && rounds < 20 && most <= 50, r);
  const left = await search(B); check('the name is nowhere any more', !left.length, left.slice(0, 6));
  check('somebody with nearly the same name lost nothing', (await search(TWIN)).length === others, others);
}
section('2. What others have stays');
{
  const g = async (p, f) => { const d = await doc(p); return d ? f(d) : null; }, is = (label, got, want) => check(label, JSON.stringify(got) === JSON.stringify(want), got);
  is('friends: only Bob is gone', await g('users/Ann', d => [d.friends, d.incomingRequests, 'referredBy' in d, 'slapIn' in d, 'chessIn' in d]), [['Cy'], [], false, false, false]);
  is('other invites and referrals', await g('users/Cy', d => [d.referredBy, d.slapIn.from, d.friends]), ['Ann', 'Ann', ['Ann']]);
  is('blocks', await g('users/Ann/meta/blocks', d => d.list), [TWIN]);
  is('notes', [await doc(`users/Ann/privateNotes/${B}`), await doc(`users/${B}/privateNotes/Ann`), await g('users/Cy/privateNotes/Ann', d => d.text)], [null, null, 'stays']);
  is('read marks, pins, closed DMs', [await g('users/Ann/meta/read', d => Object.keys(d).sort()), await g('users/Ann/meta/pinnedDMs', d => d.list), await g('users/Ann/meta/closedDMs', d => Object.keys(d.map))], [[D3, 'ch:s1:c1'].sort(), ['dm:' + D3], [D3]]);
  is('saved messages', await g('users/Ann/meta/bookmarks', d => d.items.map(x => x.mid)), ['a1', 't1']);
  is('planned messages', await g('users/Ann/meta/scheduledMsgs', d => d.items.map(x => [x.id, x.target.tData ? x.target.tData.members : null])), [['x2', ['Ann']], ['x3', null]]);
  is('the group goes on under someone else', await g('groupDMs/g1', d => [d.participants, d.ownerId, 'lastMessage' in d]), [['Ann', 'Cy'], 'Ann', false]);
  is('an empty group goes', await doc('groupDMs/g2'), null);
  is('a message somebody reacted to', await g('groupDMs/g1/messages/a', d => [d.text, d.reactions, 'replyTo' in d, 'lastReaction' in d]), ['hi', { x: ['Cy'] }, false, false]);
  is('reactions in a channel', await g('servers/s1/channels/c1/messages/a1', d => [d.reactions['👍'], d.reactions['`'], d.reactions.z, 'replyTo' in d]), [['Cy'], ['Cy'], [TWIN], false]);
  is('votes of a poll', await g('servers/s1/channels/c1/messages/a2', d => Object.keys(d.poll.votes).sort()), [TWIN, 'Cy'].sort());
  is('another reply', await g('servers/s1/channels/c1/messages/t1', d => d.replyTo.uid), 'Ann');
  is('the server', await g('servers/s1', d => [d.members, d.memberRoles, d.nicknames, d.timeouts]), [['Ann', 'Cy', TWIN], { [TWIN]: ['r1'] }, { Cy: 'Cyy' }, {}]);
  is('its own server passes to the administrator', await g('servers/s2', d => [d.ownerId, d.members]), ['Ann', ['Cy', 'Ann']]);
  is('a server without anybody else goes, with everything in it', [await doc('servers/s4'), await doc('servers/s4/channels/c1'), await doc('servers/s4/channels/c1/messages/b')], [null, null, null]);
  is('a server it was kicked from', await g('servers/s3', d => [d.nicknames, d.vanished]), [{}, ['Cy']]);
  is('its bans', await g('servers/s3/private/main', d => [d.bannedUsers, d.banInfo.Zed.reason, Object.keys(d.banInfo)]), [['Zed'], 'spam', ['Zed']]);
  is('its log', await g('servers/s3/private/log', d => d.auditLog.map(x => x.at)), [3, 5]);
  is('threads', [await g('servers/s1/threads/t1', d => [d.name, d.members, 'createdBy' in d]), await doc('servers/s1/threads/t2'), await g('servers/s1/threads/t3', d => d.members), await g('servers/s1/threads/t1/messages/a', d => d.text)], [['talk', ['Ann'], false], null, ['Cy'], 'hi']);
  is('events and webhooks', [await doc('servers/s1/events/e1'), await g('servers/s1/events/e2', d => d.interested), await g('servers/s1/webhooks/w1', d => d.name)], [null, ['Cy'], 'hook']);
  is('devices and networks: a ban stays', [await doc('devices/d1'), await g('devices/d2', d => d.accounts), await g('devices/d3', d => [d.accounts, d.banned]), await doc('ips/i1'), await g('ips/i2', d => d.accounts)], [null, ['Ann'], [[], true], null, [TWIN]]);
  is('garden trades', [await doc('gardenTrades/x1'), await doc('gardenTrades/x3'), await g('gardenTrades/x4', d => d.status)], [null, null, 'open']);
  is('codes stay as used as they were', [await g('redeemCodes/AAA', d => [d.uses, d.usedBy]), await g('redeemCodes/BBB', d => [d.uses, d.usedBy]), await g('redeemCodes/CCC', d => [d.uses, d.usedBy])], [[2, ['Cy']], [0, []], [1, []]]);
  is('loans and chess games of others', [!!(await doc('loans/o1')), !!(await doc('loans/o2')), !!(await doc('chessGames/g1')), !!(await doc('chessGames/g2'))], [false, true, false, true]);
  is('hacks', await g('referralCodes/hack_user_Ann', d => d.hackAlerts.map(x => [x.id, x.amount])), [['h1', 5], ['h2', 6]]);
  is('mutes in a call', await g('referralCodes/voice_srv_s1', d => [d.mute, d.deaf]), [{ Cy: 1 }, {}]);
  const r = await call('terminate', { token: tokenOf('Root'), username: B }); check('deleting it once more does no harm', r.status === 200, r);
}
section('3. A game that still runs, and a trade that holds something');
{
  await seed({ 'accounts/uid-dee': { username: 'Dee' }, 'users/Dee': person('Dee', { friends: ['Ann'] }), 'gardenTrades/y2': { from: 'Ann', to: 'Dee', status: 'open', fromDone: false, give: { a: 1 } } });
  let r = await call('terminate', { token: tokenOf('Root'), username: 'Dee' }), n = 1; const t = await doc('gardenTrades/y2');
  check('the trade is turned down first, so its things go back', !!t && t.status === 'declined' && t.give.a === 1 && t.from === 'Ann' && t.to === 'Deleted account', t);
  while (r.hasMore && n++ < 30) r = await call('terminate', { token: tokenOf('Root'), username: 'Dee' });
  check('and the account is gone', r.ok === true && !(await doc('users/Dee')), r);
}
const bad = summary();
if (rest) rest.kill();
process.exit(bad ? 1 : 0);
