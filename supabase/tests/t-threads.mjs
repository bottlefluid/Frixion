// Thread buttons and taken names (028): what the page does goes through, and nobody puts a made-up number, name or thread on a message.
//   PGLITE=file:///.../pglite/dist/index.js node supabase/tests/t-threads.mjs
import fs from 'node:fs';
import { makeDb, as, uidOf, section, check, summary, SQL_DIR } from './harness.mjs';

const T = Date.now(), X = '<img src=x onerror=alert(1)>', inc = f => ({ field: f, increment: 1 }), now = f => ({ field: f, serverTime: true });
const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort(), before = files.filter(f => parseInt(f, 10) < 28), newest = files.filter(f => parseInt(f, 10) >= 28);
const db = await makeDb(before);
const w = async (who, ...o) => { const r = await as(db, who, 'select public.fx_commit(writes => $1) r', [JSON.stringify(o)]); return r.ok ? 'ok' : r.error; };
const get = async path => { const r = await as(db, 'server', 'select public.fx_get(path => $1) r', [path]); return r.rows[0].r.exists ? r.rows[0].r.data : null; };
const user = n => [{ path: 'accounts/' + uidOf(n), set: { username: n } }, { path: 'users/' + n, set: { username: n, authUid: uidOf(n), orbs: 5, createdAt: T } }];
const everyone = { id: 'everyone', name: '@everyone', color: null, position: 0, permsV2: true, permissions: ['viewChannels', 'sendMessages', 'sendMessagesInThreads', 'createPublicThreads', 'createPrivateThreads', 'embedLinks', 'attachFiles', 'addReactions', 'readMessageHistory'] };
const C = 'servers/s1/channels/c1/messages/', TH = 'servers/s1/threads/';
const seeded = await w('server', ...['Ann', 'Ben', 'Own'].flatMap(user),
  { path: 'servers/s1', set: { name: 'S', ownerId: 'Own', members: ['Own', 'Ann', 'Ben'], createdAt: T, roles: [everyone], memberRoles: {} } },
  { path: 'servers/s1/channels/c1', set: { name: 'g', type: 'text' } }, { path: 'servers/s1/channels/c2', set: { name: 'h', type: 'text' } },
  { path: 'dms/Ann_Ben', set: { participants: ['Ann', 'Ben'], updatedAt: T } }, { path: 'groupDMs/g1', set: { participants: ['Ann', 'Ben'], ownerId: 'Ben', name: 'x', updatedAt: T } },
  ...['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map(id => ({ path: C + id, set: { uid: 'Ben', username: 'Ben', text: 'hi ' + id, createdAt: T } })),
  { path: 'dms/Ann_Ben/messages/d1', set: { uid: 'Ann', username: 'Ann', text: 'hi', createdAt: T } }, { path: 'groupDMs/g1/messages/d1', set: { uid: 'Ann', username: 'Ann', text: 'hi', createdAt: T } });
if (seeded !== 'ok') throw new Error(seeded);

section('before the file: what was wrong');
check('any member puts code on somebody else\'s message', await w('Ann', { path: C + 'b5', update: { thread: { id: 't', name: X, count: X } } }) === 'ok');
await w('server', { path: TH + 'old', set: { channelId: 'c1', name: 'Old', starterId: 'b6', createdBy: 'Ben', createdAt: T, lastMessageAt: T, messageCount: 999 } }, { path: C + 'b6', update: { thread: { id: 'old', name: X, count: 'many' } } },
  { path: TH + 'old/messages/1', set: { uid: 'Ben', username: 'Ben', text: 'a', createdAt: T } }, { path: TH + 'old/messages/2', set: { uid: 'Ben', username: 'Ben', text: 'b', createdAt: T } }, { path: 'dms/Ann_Ben/messages/d1', update: { thread: { id: 'x', name: X, count: 1 } } });
for (const f of newest) await db.exec(fs.readFileSync(`${SQL_DIR}/${f}`, 'utf8'));
check('...it is gone after the file', (await get(C + 'b5')).thread === undefined && (await get('dms/Ann_Ben/messages/d1')).thread === undefined);
check('...a real one says what is true', JSON.stringify(Object.entries((await get(C + 'b6')).thread).sort()) === JSON.stringify([['count', 2], ['id', 'old'], ['name', 'Old']]), JSON.stringify((await get(C + 'b6')).thread));
check('...and the thread counts its messages', (await get(TH + 'old')).messageCount === 2);
check('...the message is the same otherwise', (await get(C + 'b5')).text === 'hi b5' && (await get(C + 'b6')).text === 'hi b6');

section('what the page does');
const make = (id, by, starter, more = {}) => ({ path: TH + id, transforms: [now('createdAt'), now('lastMessageAt')], set: { channelId: 'c1', name: 'Talk', starterId: starter, starterUid: 'Ben', createdBy: by, messageCount: 0, ...more } });
const post = (who, tid, mid) => w(who, { path: `${TH}${tid}/messages/${mid}`, transforms: [now('createdAt')], set: { uid: who, username: who, text: 'x' } });
const bump = (who, tid) => w(who, { path: TH + tid, update: {}, transforms: [now('lastMessageAt'), inc('messageCount')] });
const button = (who, mid) => w(who, { path: C + mid, update: {}, transforms: [inc('thread.count')] });
check('a thread', await w('Ann', make('t1', 'Ann', 'b1')) === 'ok');
check('...on its message', await w('Ann', { path: C + 'b1', update: { thread: { id: 't1', name: 'Talk', count: 0 } } }) === 'ok');
for (const [who, id] of [['Ann', 'm1'], ['Ben', 'm2'], ['Ann', 'm3']]) check(`${who} writes in it`, [await post(who, 't1', id), await bump(who, 't1'), await button(who, 'b1')].join() === 'ok,ok,ok');
check('...both say 3', (await get(TH + 't1')).messageCount === 3 && (await get(C + 'b1')).thread.count === 3);
await post('Ann', 't1', 'm4');
check('...also when the button is written before the thread', await button('Ann', 'b1') === 'ok' && (await get(C + 'b1')).thread.count === 4 && await bump('Ann', 't1') === 'ok' && (await get(TH + 't1')).messageCount === 4);
check('a message taken out counts no more', await w('Ann', { path: TH + 't1/messages/m4', delete: true }) === 'ok' && await post('Ben', 't1', 'm5') === 'ok' && await bump('Ben', 't1') === 'ok' && await button('Ben', 'b1') === 'ok' && (await get(C + 'b1')).thread.count === 4);
check('a new name', await w('Ann', { path: TH + 't1', update: { name: 'New Talk' } }) === 'ok');
check('...stands on the button with the next message', await button('Ben', 'b1') === 'ok' && (await get(C + 'b1')).thread.name === 'New Talk');
check('locking it leaves the rest', await w('Own', { path: TH + 't1', update: { locked: true } }) === 'ok' && await w('Own', { path: TH + 't1', update: { locked: false } }) === 'ok' && (await get(TH + 't1')).messageCount === 4);
check('editing the message keeps its button', await w('Ben', { path: C + 'b1', update: { text: 'hello', edited: true } }) === 'ok' && (await get(C + 'b1')).thread.id === 't1');
check('a reaction too', await w('Ann', { path: C + 'b1', update: { 'reactions.x': ['Ann'], lastReaction: { e: 'x', by: 'Ann' } } }) === 'ok' && (await get(C + 'b1')).thread.id === 't1');
check('a private thread, with nothing on the message', await w('Ann', make('p1', 'Ann', 'b2', { private: true, members: ['Ann'] })) === 'ok' && await post('Ann', 'p1', 'm1') === 'ok' && await bump('Ann', 'p1') === 'ok' && (await get(TH + 'p1')).messageCount === 1);

section('what nobody can do any more');
const no = async (name, ...o) => check(name, /denied/.test(await w(...o)), await w(...o));
const same = async () => JSON.stringify((await get(C + 'b1')).thread);
const right = await same();
check('a wrong number is put right', await w('Ben', { path: C + 'b1', update: { 'thread.count': 5000 } }) === 'ok' && await same() === right, await same());
check('code as number and name too', await w('Ben', { path: C + 'b1', update: { thread: { id: 't1', name: X, count: X, more: X } } }) === 'ok' && await same() === right, await same());
check('counting without writing changes nothing', await button('Ben', 'b1') === 'ok' && await button('Ben', 'b1') === 'ok' && await same() === right);
check('...in the thread as well', await bump('Ben', 't1') === 'ok' && await bump('Ben', 't1') === 'ok' && (await get(TH + 't1')).messageCount === 4);
check('...not even for whoever made it', await w('Ann', { path: TH + 't1', update: { messageCount: 5000 } }) === 'ok' && (await get(TH + 't1')).messageCount === 4 && await w('Ann', { path: TH + 't1', update: { messageCount: X } }) === 'ok' && (await get(TH + 't1')).messageCount === 4);
await no('taking off the button of a thread that is there', 'Ben', { path: C + 'b1', update: {}, transforms: [{ field: 'thread', delete: true }] });
await no('...or emptying it', 'Ben', { path: C + 'b1', update: { thread: null } });
await no('...or putting text there', 'Ben', { path: C + 'b1', update: { thread: X } });
await no('a made-up thread', 'Ann', { path: C + 'b3', update: { thread: { id: 'nope', name: 'x', count: 1 } } });
await no('...on your own message', 'Ben', { path: C + 'b3', update: { thread: { id: 'nope', name: 'x', count: 1 } } });
await no('a real thread on another message', 'Ann', { path: C + 'b3', update: { thread: { id: 't1', name: 'x', count: 1 } } });
await no('a private thread on its message', 'Ann', { path: C + 'b2', update: { thread: { id: 'p1', name: 'x', count: 1 } } });
check('a second thread from the same message can be made', await w('Ben', make('t9', 'Ben', 'b1')) === 'ok');
await no('...but it doesn\'t take the button', 'Ben', { path: C + 'b1', update: { thread: { id: 't9', name: 'x', count: 1 } } });
await no('a thread on a new message', 'Ann', { path: C + 'n1', transforms: [now('createdAt')], set: { uid: 'Ann', username: 'Ann', text: 'x', thread: { id: 't1', name: 'x', count: 1 } } });
await no('...in a direct message', 'Ann', { path: 'dms/Ann_Ben/messages/d1', update: { thread: { id: 't1', name: 'x', count: 1 } } });
await no('...in a group', 'Ann', { path: 'groupDMs/g1/messages/d1', update: { thread: { id: 't1', name: 'x', count: 1 } } });
await no('...in a thread', 'Ann', { path: TH + 't1/messages/m1', update: { thread: { id: 't1', name: 'x', count: 1 } } });
await no('a thread whose name isn\'t text', 'Ann', make('t8', 'Ann', 'b4', { name: { a: 1 } }));
await no('...or a book', 'Ann', make('t8', 'Ann', 'b4', { name: 'x'.repeat(201) }));
await no('...or gets one later', 'Ann', { path: TH + 't1', update: { name: ['x'] } });
check('a new thread starts at 0', await w('Ann', make('t8', 'Ann', 'b4', { messageCount: 777 })) === 'ok' && (await get(TH + 't8')).messageCount === 0);

section('and when it goes');
check('the thread is deleted', await w('Ann', { path: TH + 't1', delete: true }) === 'ok');
check('...counting on brings nothing back', await button('Ben', 'b1') !== 'ok');
check('...then its button', await w('Ann', { path: C + 'b1', update: {}, transforms: [{ field: 'thread', delete: true }] }) === 'ok' && (await get(C + 'b1')).thread === undefined);
check('...and the other thread may have it now', await w('Ben', { path: C + 'b1', update: { thread: { id: 't9', name: 'x', count: 9 } } }) === 'ok' && (await get(C + 'b1')).thread.name === 'Talk' && (await get(C + 'b1')).thread.count === 0);
check('deleting the message with a thread', await w('Ben', { path: C + 'b1', delete: true }) === 'ok');
check('the server itself writes as before', await w('server', { path: C + 'b3', update: { thread: { id: 'zz', name: 'x', count: 1 } } }) === 'ok');

section('names');
const signUp = n => w(n, { path: 'users/' + n, transforms: [now('createdAt')], set: { username: n, authUid: uidOf(n), avatarColor: '#5865f2', bannerColor: '#5865f2', status: 'online', premiumUntil: null, theme: 'dark', op: false, orbs: 50, stats: { messagesSent: 0, reactionsGiven: 0, dmsStarted: 0, serversCount: 0 },
  questsDate: '2026-01-01', dailyStats: { messagesSent: 0, reactionsGiven: 0, dmsMessaged: 0, channelsMessaged: 0 }, claimedQuestsToday: [], bio: '', pronouns: '', friends: [], incomingRequests: [], outgoingRequests: [], banned: false, banReason: '', bannedUntil: null } }, { path: 'accounts/' + uidOf(n), set: { username: n } });
const words = Object.getOwnPropertyNames(Object.prototype).filter(n => /^[A-Za-z0-9_]{3,24}$/.test(n));
for (const n of [...words, 'Constructor', 'TOSTRING']) check(`nobody is called ${n}`, /denied/.test(await signUp(n)), await signUp(n));
for (const n of ['Constructor1', 'proto', 'Toast', 'Lena_2']) check(`${n} is a name like any other`, await signUp(n) === 'ok');

section('once more');
for (const f of newest) await db.exec(fs.readFileSync(`${SQL_DIR}/${f}`, 'utf8'));
check('running the file again changes nothing but what is wrong', (await get(C + 'b3')).thread === undefined && (await get(TH + 't8')).messageCount === 0 && (await get(C + 'b6')).thread.count === 2);
summary();
