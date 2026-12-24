// Live updates (SQL 026): what is sent, who hears what was deleted, and the page's side of it (fdb.js) with the old SQL and the new.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { makeDb, as, uidOf, SQL_DIR, section, check, deny, summary } from './harness.mjs';
import { makeHub, fakeSupabase } from './fake-supabase.mjs';
const createFdb = createRequire(import.meta.url)('../../fdb.js');
const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort(), sql026 = fs.readFileSync(`${SQL_DIR}/${files.find(f => f.startsWith('026_'))}`, 'utf8');
const db = await makeDb(files.filter(f => f < '026')), J = JSON.stringify, wait = ms => new Promise(r => setTimeout(r, ms));
for (const [n, x] of Object.entries({ Ann: {}, Bob: {}, Cat: {}, Dan: {}, Eve: {}, Kid: {}, Sta: { op: true } })) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, friends: [], ...x }]);
}
const c = (w, ...ws) => as(db, w, 'select public.fx_commit($1::jsonb) r', [J(ws)]), now = () => ({ $t: Date.now() });
const set = (path, d) => ({ path, set: d }), del = path => ({ path, delete: true });
const msg = (path, uid = 'Ann') => ({ path, set: { uid, username: uid, text: 'hi' }, transforms: [{ field: 'createdAt', serverTime: true }] });
const role = (id, position, ...permissions) => ({ id, position, name: id, permissions });
const world = await c('server', set('dms/Ann_Bob', { participants: ['Ann', 'Bob'], updatedAt: now() }), set('groupDMs/g1', { name: 'G', participants: ['Ann', 'Bob', 'Kid'], ownerId: 'Ann', updatedAt: now() }),
  set('servers/s1', { name: 'S', ownerId: 'Dan', members: ['Dan', 'Bob', 'Eve', 'Kid'], inviteCode: 'i', createdAt: now(), memberRoles: { Eve: ['boss'] },
    roles: [{ ...role('everyone', 0, 'viewChannels', 'sendMessages', 'sendMessagesInThreads', 'createPublicThreads', 'readMessageHistory'), permsV2: true }, role('boss', 3, 'manageChannels')] }),
  ...['c1', 'c2', 'c3'].map(x => set('servers/s1/channels/' + x, { name: x })), set('servers/s1/channels/hid', { name: 'hid', overwrites: { everyone: { deny: ['viewChannels'] } } }),
  set('servers/s1/categories/k1', { name: 'K' }), set('servers/s1/events/e1', { name: 'E', createdBy: 'Dan', startAt: now() }),
  ...['t1', 't2'].map(x => set('servers/s1/threads/' + x, { channelId: x === 't1' ? 'c1' : 'c2', name: x, createdBy: 'Kid', messageCount: 0 })), set('stickers/st1', { name: 'x', createdBy: 'Sta' }));
if (!world.ok) throw new Error(world.error);

// a page of someone's, with a chat open; as in script.js
const hub = makeHub(db), DM = 'dms/Ann_Bob/messages';
function page(who, path, o = {}) {
  const sb = fakeSupabase(db, who, hub), chans = [], chan = sb.channel, shots = [], heard = [];
  sb.channel = n => { const ch = chan(n), on = ch.on; ch.on = (t, b, cb) => on(t, b, p => { if (t !== 'system') heard.push(p); cb(p); }); chans.push(ch); return ch; };
  const f = createFdb(sb, { storage: null, ...o }), segs = path.split('/');
  let ref = f.collection(segs[0]);
  for (let i = 1; i < segs.length; i += 2) ref = ref.doc(segs[i]).collection(segs[i + 1]);
  ref.onSnapshot(x => shots.push(x.docs.map(d => d.id).sort().join()), e => shots.push('error ' + e.code));
  return { f, shots, chans, heard, now: () => shots[shots.length - 1], binds: () => chans[chans.length - 1].bindings.filter(b => b.type === 'postgres_changes').map(b => b.filter.table).join() };
}
const ann = createFdb(fakeSupabase(db, 'Ann', hub), { storage: null }), mine = ann.collection('dms').doc('Ann_Bob').collection('messages');
const write = id => mine.doc(id).set({ uid: 'Ann', username: 'Ann', text: id, createdAt: createFdb.FieldValue.serverTimestamp() });
for (const i of [1, 2, 3, 4, 5, 6]) await write('m' + i);

section('A page that is open while the database gets SQL 026');
const bob = page('Bob', DM, { routesAgain: 150 }), box = {}, store = { getItem: k => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: k => { delete box[k]; } };
const first = createFdb(fakeSupabase(db, 'Bob', hub), { storage: store }); const stopFirst = first.collection('config').doc('x').onSnapshot(() => {});   // (keeps the old list of tables)
await wait(60); stopFirst(); await mine.doc('m1').delete(); await wait(40);
check('before it: a message Ann deletes leaves Bob\'s page', bob.now() === 'm2,m3,m4,m5,m6' && bob.binds() === 'dm_messages', [bob.now(), bob.binds()]);
let err = null; try { await db.exec(sql026); } catch (e) { err = e.message; }
check('026 runs on a database that has everything up to 025', !err, err);
err = null; try { await db.exec(sql026); } catch (e) { err = e.message; }
check('...and a second time', !err, err);
await wait(300);
check('Bob\'s page follows the new way without a reload', bob.binds() === 'dm_messages,gone', bob.binds());
await mine.doc('m2').delete(); await wait(40);
check('...and the next one Ann deletes leaves it too', bob.now() === 'm3,m4,m5,m6', bob.now());

section('What is sent live');
const pub = async () => (await db.query("select pubinsert i, pubupdate u, pubdelete d, pubtruncate t, array(select tablename::text from pg_publication_tables where pubname = 'supabase_realtime' order by 1) tables from pg_publication where pubname = 'supabase_realtime'")).rows[0];
const p1 = await pub();
check('new and changed rows, no deleted ones', p1.i && p1.u && !p1.d && !p1.t, p1);
const followed = ['banned_hw', 'categories', 'channel_messages', 'channel_typing', 'channels', 'chess_games', 'config', 'custom_emojis', 'devices', 'dm_messages', 'dm_typing', 'dms', 'garden_trades', 'gone', 'group_dms', 'group_messages', 'group_typing',
  'server_events', 'servers', 'shop_avatar', 'shop_banners', 'shop_decorations', 'shop_nameplates', 'shop_profile_effects', 'shop_profile_frames', 'shop_themes', 'stickers', 'thread_messages', 'thread_typing', 'threads', 'user_mentions', 'user_meta', 'users'];
check('every table a page follows', followed.every(t => p1.tables.includes(t)), followed.filter(t => !p1.tables.includes(t)));
check('...and none of the others that came with 001 to 025', !['accounts', 'user_notes', 'referral_codes', 'redeem_codes', 'rng_codes', 'login_codes', 'ips', 'banned_ips', 'loans', 'push_subs', 'rng_saves', 'server_webhooks', 'ai_chats', 'orb_days', 'eggs'].some(t => p1.tables.includes(t)), p1.tables);

section('What was deleted, and who may read it');
const rows = async who => { const r = await as(db, who, 'select place, ids from public.gone order by at, place'); return r.ok ? r.rows.map(x => x.place + ':' + [...x.ids].sort().join('+')) : r.error; };
const clean = () => db.query('delete from public.gone');
await clean();
await c('Ann', del(DM + '/m3'));
check('a DM: the two in it', (await rows('Bob')).join() === DM + ':m3' && (await rows('Ann')).length === 1, await rows('Bob'));
check('...nobody else', !(await rows('Cat')).length && !(await rows('Dan')).length);
check('...signed out it can\'t be read at all', /permission denied/.test(await rows(null)), await rows(null));
await clean();
await c('server', msg('servers/s1/channels/c1/messages/a'), msg('servers/s1/channels/c1/messages/b'), msg('servers/s1/channels/hid/messages/h'), msg('servers/s1/threads/t1/messages/t'), msg('groupDMs/g1/messages/g'), set('users/Kid/mentions/n1', { from: 'Ann', at: now() }));
await c('server', ...['servers/s1/channels/c1/messages/a', 'servers/s1/channels/c1/messages/b', 'servers/s1/channels/hid/messages/h', 'servers/s1/threads/t1/messages/t', 'groupDMs/g1/messages/g', 'users/Kid/mentions/n1', 'stickers/st1'].map(del));
check('one batch, one row for each place, with everything that left it', (await db.query('select count(*)::int n from public.gone')).rows[0].n === 6 && (await rows('Kid')).includes('servers/s1/channels/c1/messages:a+b'), await rows('Kid'));
check('a member hears of the channel, the thread, his group, his mentions and the stickers, not of the hidden channel',
  (await rows('Kid')).sort().join() === 'groupDMs/g1/messages:g,servers/s1/channels/c1/messages:a+b,servers/s1/threads/t1/messages:t,stickers:st1,users/Kid/mentions:n1', await rows('Kid'));
check('...the server\'s owner of that one too, but not of the group or someone\'s mentions', (await rows('Dan')).sort().join() === 'servers/s1/channels/c1/messages:a+b,servers/s1/channels/hid/messages:h,servers/s1/threads/t1/messages:t,stickers:st1', await rows('Dan'));
check('a stranger hears of the stickers, which everyone reads', (await rows('Cat')).join() === 'stickers:st1', await rows('Cat'));
await clean();
await c('Ann', { path: 'dms/Ann_Bob/typing/Ann', set: { username: 'Ann' }, transforms: [{ field: 'updatedAt', serverTime: true }] }); await c('Ann', set('users/Bob/privateNotes/Ann', { text: 'x' }));
const quiet = [await c('Ann', del('dms/Ann_Bob/typing/Ann')), await c('Ann', del('users/Bob/privateNotes/Ann')), await c('Ann', del(DM + '/m4'), msg(DM + '/m4')), await c('Ann', del(DM + '/never'))];
check('a typing sign, a private note, a message made again in the same batch and one that wasn\'t there: nothing to tell', quiet.every(r => r.ok) && !(await db.query('select 1 from public.gone')).rows.length, quiet);
await deny('a batch with a refused write', c('Ann', del(DM + '/m4'), set('users/Bob', { username: 'Bob', orbs: 5 })));
check('...tells nothing either', !(await db.query('select 1 from public.gone')).rows.length);
for (const [t, q] of [['nobody adds a row', "insert into public.gone(place, ids) values ('" + DM + "', '{m5}')"], ['...changes one', "update public.gone set ids = '{m5}'"], ['...or takes one away', 'delete from public.gone']]) await deny(t, as(db, 'Ann', q));
await c('Ann', msg(DM + '/x1'), msg(DM + '/x2')); await c('Ann', del(DM + '/x1'));
await db.query("update public.gone set at = now() - interval '2 hours'"); await c('Ann', del(DM + '/x2'));
check('rows older than an hour go with the next deletion', (await rows('Ann')).join() === DM + ':x2', await rows('Ann'));

section('What is read again instead');
const chv = async () => (await db.query("select data->'chv' v from public.servers where id = 's1'")).rows[0].v, notes = async () => (await db.query("select user_id || ' ' || (data->>'at') x from public.user_meta where id = 'places' order by 1")).rows.map(r => r.x);
await clean();
for (const [t, who, path] of [['a channel, by someone who may only manage channels', 'Eve', 'servers/s1/channels/c3'], ['a category', 'Eve', 'servers/s1/categories/k1'], ['a thread, by the member who made it', 'Kid', 'servers/s1/threads/t2'], ['an event', 'Dan', 'servers/s1/events/e1']]) {
  const was = await chv(), r = await c(who, del(path));
  check(`${t}: the server's members are told to read again`, r.ok && J(await chv()) !== J(was), r);
}
check('...with nothing said about what it was', !(await db.query('select 1 from public.gone')).rows.length);
let r = await c('Dan', del('servers/s1')), who = (await notes()).map(x => x.split(' ')[0]).join();
check('a deleted server: everyone who was in it reads the lists again, its owner\'s other devices too', r.ok && who === 'Bob,Dan,Eve,Kid', [r, who]);
let old = await notes(); await wait(5); r = await c('server', del('groupDMs/g1'));
check('a group', r.ok && (await notes()).filter(x => !old.includes(x)).map(x => x.split(' ')[0]).join() === 'Ann,Bob,Kid', await notes());
await c('server', set('dms/Bob_Cat', { participants: ['Bob', 'Cat'], updatedAt: now() })); old = await notes(); await wait(5); r = await c('server', del('dms/Bob_Cat'));
check('a DM', r.ok && (await notes()).filter(x => !old.includes(x)).map(x => x.split(' ')[0]).join() === 'Bob,Cat', await notes());

section('The page after SQL 026');
bob.f.readAgain(DM);   // (the checks above wrote past the stand-in)
const cat = page('Cat', DM), late = page('Bob', DM, { storage: store }); await wait(80);
check('a page with the list of tables from before starts the old way', late.binds() === 'dm_messages' && late.now() === 'm4,m5,m6', [late.binds(), late.now()]);
const n = bob.shots.length, said = cat.heard.length; await ann.batch().delete(mine.doc('m4')).delete(mine.doc('m5')).commit(); await wait(40);
check('two messages deleted at once: one change on the page', bob.now() === 'm6' && bob.shots.length === n + 1, bob.shots.slice(n));
check('a stranger with the same chat open hears nothing, and never saw a message', cat.heard.length === said && cat.shots.every(x => x === ''), [cat.heard, cat.shots]);
await write('m7'); await wait(40); const ch = bob.chans[bob.chans.length - 1]; hub.remove(ch); await mine.doc('m6').delete(); await wait(40);
check('a page that is offline misses it...', bob.now() === 'm6,m7', bob.now());
ch.subscribe(ch.status); await wait(80);
check('...and is right once it is back', bob.now() === 'm7', bob.now());
await wait(3200);
check('the page with the old list has caught up by itself', late.binds() === 'dm_messages,gone' && late.now() === 'm7', [late.binds(), late.now()]);
await write('m8'); await mine.doc('m7').delete(); await wait(40);
check('...and hears the next one', late.now() === 'm8', late.now());

section('Without the new table among what is sent');
const told = async () => (await db.query('select public.fx_routes() r')).rows[0].r.filter(x => x.told).length;
check('normally 14 lists say what was deleted', await told() === 14, await told());
const sb = fakeSupabase(db, 'Bob', hub), rpc = sb.rpc, list = (await db.query('select public.fx_routes() r')).rows[0].r;
sb.rpc = (name, a) => (name === 'fx_routes' ? Promise.resolve({ data: list, error: null, status: 200 }) : rpc(name, a));   // (it still believes so)
await db.exec('alter publication supabase_realtime drop table public.gone');
const shots = [], g = createFdb(sb, { storage: null }); g.collection('dms').doc('Ann_Bob').collection('messages').onSnapshot(x => shots.push(x.docs.map(d => d.id).sort().join()));
await wait(120); await write('m9'); await wait(40);
check('a refused subscription takes nothing else down: new messages still arrive', shots[shots.length - 1] === 'm8,m9', shots);
check('...and the database no longer promises it', await told() === 0, await told());
await db.exec('drop publication supabase_realtime'); err = null; try { await db.exec(sql026); } catch (e) { err = e.message; }
check('026 runs without a publication', !err && await told() === 0, err);
await db.exec('create publication supabase_realtime for all tables'); err = null; try { await db.exec(sql026); } catch (e) { err = e.message; }
const all = await pub(); check('...and with one that has every table: no deleted rows there either', !err && !all.d && all.i && all.u && await told() === 14, [err, all.d]);
process.exit(summary() ? 1 : 0);
