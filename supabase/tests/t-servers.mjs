// Servers: the audit log and the bans, the order of the roles, and what a channel's own settings allow (SQL 026).
import fs from 'node:fs';
import { makeDb, as, uidOf, SQL_DIR, section, check, allow, deny, summary } from './harness.mjs';
const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort(), J = JSON.stringify, now = () => ({ $t: Date.now() });
const db = await makeDb(files.filter(f => f < '026'));   // (026 comes when there is something to move, and then once more)
for (const [n, x] of Object.entries({ Ann: { op: true }, Coo: { coowner: true }, Dan: {}, Adm: {}, Alt: {}, Mod: {}, Lou: {}, Chi: {}, Cho: {}, Hel: {}, Cat: {}, Kid: { friends: ['Cat'] }, Vip: {}, Out: {}, Old: {}, Zed: {} })) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, ...x }]);
}
const c = (w, ...ws) => as(db, w, 'select public.fx_commit($1::jsonb) r', [J(ws)]);
const ask = (w, p) => as(db, w, 'select public.fx_get($1) r', [p]);
const get = async (w, p) => { const r = await ask(w, p); return r.ok && r.rows[0].r && r.rows[0].r.exists !== false ? r.rows[0].r.data : null; };
const up = (path, update, ...transforms) => ({ path, update, transforms }), set = (path, d) => ({ path, set: d }), del = path => ({ path, delete: true });
const union = (field, ...x) => ({ field, arrayUnion: x }), remove = (field, ...x) => ({ field, arrayRemove: x }), clear = field => ({ field, delete: true });
const role = (id, position, ...permissions) => ({ id, position, name: id, permissions });
const base = ['viewChannels', 'sendMessages', 'sendMessagesInThreads', 'createPublicThreads', 'createPrivateThreads', 'readMessageHistory', 'addReactions', 'attachFiles'];
const ROLES = [{ ...role('everyone', 0, ...base), permsV2: true }, role('helper', 1), role('log', 2, 'viewAuditLog'), role('mod', 3, 'manageMessages', 'kickMembers', 'banMembers'),
  role('chan', 4, 'manageChannels'), role('chief', 5, 'manageChannels', 'manageRoles'), role('adm', 6, 'administrator'), role('vip', 7), role('top', 8, 'administrator')];
const S1 = { name: 'S', ownerId: 'Dan', members: ['Dan', 'Adm', 'Alt', 'Mod', 'Lou', 'Chi', 'Cho', 'Hel', 'Cat', 'Kid', 'Vip'], inviteCode: 'i', createdAt: now(), roles: ROLES,
  memberRoles: { Adm: ['adm'], Mod: ['mod'], Lou: ['log'], Chi: ['chief'], Cho: ['chan'], Hel: ['helper'], Vip: ['vip'], Out: ['chief'] } };
const line = (by, action, at = 1) => ({ at, by, action }), lines = (n, w = 'line') => Array.from({ length: n }, (_, i) => line('Dan', w + ' ' + i, i)), KEPT = ['auditLog', 'bannedUsers', 'banInfo'];
const plain = { ...S1, ownerId: 'Cat', members: ['Cat'], memberRoles: {} };
await c('server', set('servers/s1', { ...S1, auditLog: lines(3), bannedUsers: ['Zed', 'Old'], banInfo: { Old: { by: 'Dan', at: 5, reason: 'spam' } } }),
  set('servers/new', { ...plain, bannedUsers: [] }), set('servers/none', plain), set('servers/full', { ...plain, auditLog: lines(100), bannedUsers: ['B', 'A', 'B'] }),
  set('servers/odd', { ...plain, auditLog: ['only text', { action: 'no name' }, null], bannedUsers: ['B', 5, null, 'A'], banInfo: 'x' }),
  set('servers/odd2', { ...plain, auditLog: 'x', bannedUsers: null, banInfo: { Old: { by: 'Dan', at: 5, reason: 'was here once' } } }));

section('The audit log and the bans move to documents of their own');
const left = async () => (await db.query("select count(*)::int n from public.servers where data ?| array['auditLog', 'bannedUsers', 'banInfo']")).rows[0].n;
const all = async () => J([(await db.query('select server_id, id, data, updated_at from public.server_private order by 1, 2')).rows, (await db.query('select id, data, updated_at from public.servers order by 1')).rows]);
const run = async () => { for (const f of files.filter(f => f >= '026')) await db.exec(fs.readFileSync(SQL_DIR + '/' + f, 'utf8')); };
check('before: five server documents have them', await left() === 5);
await run();
const priv = async (sid, id) => ((await db.query('select data from public.server_private where server_id = $1 and id = $2', [sid, id])).rows[0] || {}).data;
const LOGDOC = 'servers/s1/private/log', BANS = 'servers/s1/private/bans', log = async () => (await get('Dan', LOGDOC)).auditLog, bans = () => get('Dan', BANS);
check('after: none does', await left() === 0);
check('the lines and the bans are there, with who and why', J(await log()) === J(lines(3)) && J((await bans()).bannedUsers) === '["Zed","Old"]' && J((await bans()).banInfo) === J({ Old: { at: 5, by: 'Dan', reason: 'spam' } }), [await log(), await bans()]);
check('a full log keeps its 100 lines, bans without a note come along', J((await priv('full', 'log')).auditLog) === J(lines(100)) && J(await priv('full', 'bans')) === J({ banInfo: {}, bannedUsers: ['B', 'A'] }), await priv('full', 'bans'));
check('odd old values stay as they are', J(await priv('odd', 'log')) === J({ auditLog: ['only text', { action: 'no name' }, null] }) && J((await priv('odd', 'bans')).bannedUsers) === '["B","5","A"]'
  && !(await priv('odd2', 'log')) && (await priv('odd2', 'bans')).banInfo.Old.reason === 'was here once', [await priv('odd', 'log'), await priv('odd', 'bans'), await priv('odd2', 'bans')]);
check('a server with nothing gets no documents', !(await priv('new', 'bans')) && !(await priv('none', 'bans')) && !(await priv('none', 'log')));
const once = await all(); await run();
check('running it a second time changes nothing', await all() === once);

section('Who sees them');
const reads = async (w, p) => { const r = await ask(w, p); return !r.ok ? 'refused' : r.rows[0].r.exists === false ? 'none' : 'seen'; };
for (const [who, l, b] of [['Dan', 'seen', 'seen'], ['Adm', 'seen', 'seen'], ['Ann', 'seen', 'seen'], ['Lou', 'seen', 'refused'], ['Mod', 'refused', 'seen'], ['Cat', 'refused', 'refused'], ['Chi', 'refused', 'refused'], ['Out', 'refused', 'refused'], [null, 'refused', 'refused']]) {
  const got = [await reads(who, LOGDOC), await reads(who, BANS)];
  check(`${who || 'signed out'}: log ${l}, bans ${b}`, got.join() === l + ',' + b, got);
}
check('nothing there yet: the owner is told so, others are refused', await reads('Cat', 'servers/none/private/log') === 'none' && await reads('Kid', 'servers/none/private/log') === 'refused');
const direct = await as(db, 'Lou', 'select server_id, id from public.server_private');
check('the table itself shows no more', direct.ok && J(direct.rows) === J([{ server_id: 's1', id: 'log' }]), direct);
const copy = await get('Cat', 'servers/s1');
check('a member\'s copy of the server has none of it', !!copy && !KEPT.some(k => k in copy));

section('The audit log, written into the server document as before');
await allow('Mod adds a line', c('Mod', up('servers/s1', { auditLog: [line('Dan', 'kicked x')] })));
check('...under his own name, now, after the older ones', (l => l.length === 4 && J(l.slice(0, 3)) === J(lines(3)) && l[3].by === 'Mod' && l[3].action === 'kicked x' && Math.abs(l[3].at - Date.now()) < 60000)(await log()), await log());
await deny('Mod adds two at once', c('Mod', up('servers/s1', { auditLog: [line('Mod', 'a'), line('Mod', 'b')] })));
await deny('...writes the old ones again', c('Mod', up('servers/s1', { auditLog: [...lines(3), line('Mod', 'a')] })));
await deny('...empties it', c('Mod', up('servers/s1', { auditLog: [] })));
await deny('...takes it away', c('Mod', up('servers/s1', {}, clear('auditLog')), up('servers/s1', { auditLog: 'x' })));
await deny('...writes 300 letters', c('Mod', up('servers/s1', { auditLog: [line('Mod', 'x'.repeat(300))] })));
await deny('Lou (only View Audit Log) adds one', c('Lou', up('servers/s1', { auditLog: [line('Lou', 'x')] })));
await deny('Cat adds one', c('Cat', up('servers/s1', { auditLog: [line('Cat', 'x')] })));
await deny('Dan (the owner) empties the document', c('Dan', up(LOGDOC, { auditLog: [] })));
await deny('...changes a line in it', c('Dan', up(LOGDOC, { auditLog: [line('Cat', 'x')] })));
await deny('...deletes it', c('Dan', del(LOGDOC)));
await deny('...makes another one there', c('Dan', set('servers/s1/private/x', { a: 1 })));
await deny('...or straight in the table', as(db, 'Dan', "insert into public.server_private (server_id, id, data) values ('s1', 'y', '{}')"));
check('nothing of that did anything', (await log()).length === 4);
await c('Kid', { path: 'servers/s5', set: { ...S1, ownerId: 'Kid', members: ['Kid'], memberRoles: {}, auditLog: [line('Dan', 'made up')], banInfo: { Dan: { by: 'Dan', at: 1, reason: 'made up' } } }, transforms: [{ field: 'createdAt', serverTime: true }] });
const fresh = await get('server', 'servers/s5');
check('a new server starts without a log, whatever its maker writes', !!fresh && !KEPT.some(k => k in fresh) && !(await priv('s5', 'log')) && !(await priv('s5', 'bans')), await priv('s5', 'log'));
await allow('the server adds lines as it writes them', c('server', up('servers/s1', { auditLog: [line('Sapphire', 'muted y', 7), ...lines(120, 'l')] })));
await allow('Mod adds one to a full log', c('Mod', up('servers/s1', { auditLog: [line('Mod', 'last')] })));
check('...which keeps the last 100', (l => l.length === 100 && l[99].action === 'last' && l[0].action === 'l 21')(await log()));

section('Bans');
const ban = (w, t) => c(w, up('servers/s1', { ['banInfo.' + t]: { by: 'Dan', at: 1, reason: 'rude' } }, remove('members', t), union('bannedUsers', t)));
await deny('Lou (no Ban Members) bans Kid', ban('Lou', 'Kid'));
await deny('Mod bans someone above him', ban('Mod', 'Adm'));
await deny('...or the owner', ban('Mod', 'Dan'));
const banned = await allow('Mod bans Cat', ban('Mod', 'Cat'));
check('...the answer has no list in it', !KEPT.some(k => k in banned.rows[0].r[0].data));
check('...the list says who did it, and when', (b => J(b.bannedUsers) === '["Zed","Old","Cat"]' && b.banInfo.Cat.by === 'Mod' && b.banInfo.Cat.reason === 'rude' && Math.abs(b.banInfo.Cat.at - Date.now()) < 60000 && b.banInfo.Old.reason === 'spam')(await bans()), await bans());
const join = (w, t = w) => c(w, up('servers/s1', {}, union('members', t)));
await deny('Cat can\'t come back', join('Cat'));
await c('server', set('servers/long', { ...plain, bannedUsers: Array.from({ length: 60000 }, (_, i) => 'somebody_with_a_long_name_' + i) }));
const tooLong = await c('Cat', up('servers/long', {}, union('bannedUsers', 'One')));
check('a list of bans has an end', !tooLong.ok && /too big/.test(J(tooLong)), J(tooLong).slice(0, 200));
await allow('...and the first one is fine', c('Cat', up('servers/none', {}, union('bannedUsers', 'One'))));
await deny('...nor by naming the list too', c('Cat', up('servers/s1', {}, union('members', 'Cat'), remove('bannedUsers', 'Cat'))));
await deny('...nor by lifting it first, in one go', c('Cat', up(BANS, {}, remove('bannedUsers', 'Cat')), up('servers/s1', {}, union('members', 'Cat'))));
await deny('...nor straight in the table', as(db, 'Cat', "update public.servers set data = jsonb_set(data, '{members}', data->'members' || '[\"Cat\"]') where id = 's1'"));
for (const w of ['Kid', 'Mod', 'Adm', 'Dan', 'Ann']) await deny(`${w} brings her back in`, join(w, 'Cat'));
await deny('someone who was banned before this file can\'t either (Zed)', join('Zed'));
await allow('Out, who isn\'t banned, joins', join('Out'));
await allow('a second ban of the same person', ban('Dan', 'Cat'));
check('...keeps what the first one says', (await bans()).banInfo.Cat.by === 'Mod' && (await bans()).bannedUsers.length === 3);
const lift = (w, path, t) => c(w, up(path, {}, remove('bannedUsers', t), clear('banInfo.' + t)));
const older = await deny('a page from before this file lifts a ban', lift('Mod', 'servers/s1', 'Cat'));
check('...and is told what to do', older.code === 'FX400' && older.error === 'Reload Frixion to change bans.', older);
await deny('someone without Ban Members lifts one that way', lift('Lou', 'servers/s1', 'Cat'));
await deny('...or in the list itself (Lou)', lift('Lou', BANS, 'Cat'));
await deny('...(Cat, her own)', lift('Cat', BANS, 'Cat'));
await deny('...(Kid, her friend)', lift('Kid', BANS, 'Cat'));
await deny('Mod adds a name in the list itself', c('Mod', up(BANS, {}, union('bannedUsers', 'Kid'))));
await deny('...takes the list away', c('Mod', up(BANS, {}, clear('bannedUsers'))));
await deny('...deletes it', c('Mod', del(BANS)));
await c('Mod', up(BANS, { 'banInfo.Old.reason': 'other words', more: 1 }));
check('other words for an older ban don\'t stick', (b => b.banInfo.Old.reason === 'spam' && !('more' in b))(await bans()));
await allow('Mod lifts Cat\'s', lift('Mod', BANS, 'Cat'));
check('...and only that one', (b => J(b.bannedUsers) === '["Zed","Old"]' && !('Cat' in b.banInfo) && b.banInfo.Old.reason === 'spam')(await bans()));
await allow('Cat comes back', join('Cat'));
await allow('Kid makes a server, as older pages do (with an empty list)', c('Kid', { path: 'servers/s3', set: { ...S1, ownerId: 'Kid', members: ['Kid'], memberRoles: {}, bannedUsers: [] }, transforms: [{ field: 'createdAt', serverTime: true }] }));
await deny('...but not with people banned from the start', c('Kid', { path: 'servers/s4', set: { ...S1, ownerId: 'Kid', members: ['Kid'], memberRoles: {}, bannedUsers: ['Cat'] }, transforms: [{ field: 'createdAt', serverTime: true }] }));

section('The order of the roles');
const srv = () => get('server', 'servers/s1');
const give = async (w, t, ...ids) => c(w, up('servers/s1', { memberRoles: { ...(await srv()).memberRoles, [t]: ids } }));
const roles = async (w, f) => c(w, up('servers/s1', { roles: f((await srv()).roles.map(r => ({ ...r }))) }));
const edit = (id, x) => l => l.map(r => (r.id === id ? { ...r, ...x } : r)), oneUp = l => l.map(r => (r.id === 'everyone' ? r : { ...r, position: r.position + 1 }));
await deny('Adm (Administrator) gives himself the highest role', give('Adm', 'Adm', 'adm', 'top'));
await deny('...gives it to his second account', give('Adm', 'Alt', 'top'));
await deny('...gives that account a role as high as his own', give('Adm', 'Alt', 'adm'));
await deny('...gives a higher one to someone who hasn\'t joined yet', give('Adm', 'Soon', 'top'));
await deny('...takes a higher one off Vip', give('Adm', 'Vip'));
await deny('...renames a higher one', roles('Adm', edit('vip', { name: 'x' })));
await deny('...changes his own', roles('Adm', edit('adm', { color: '#ff0000' })));
await deny('...deletes the highest', roles('Adm', l => l.filter(r => r.id !== 'top')));
await deny('...deletes all above him', roles('Adm', l => l.filter(r => r.position <= 6)));
await deny('...raises his own', roles('Adm', edit('adm', { position: 20 })));
await deny('...lowers the highest', roles('Adm', edit('top', { position: 1 })));
await deny('...puts a lower one on top', roles('Adm', edit('helper', { position: 9 })));
await deny('...or level with his own', roles('Adm', edit('helper', { position: 6 })));
await deny('...makes a new one on top', roles('Adm', l => [...l, role('new', 9)]));
await deny('...raises @everyone over all', roles('Adm', edit('everyone', { position: 99 })));
await deny('...adds the highest one a second time', roles('Adm', l => [...l, { ...l.find(r => r.id === 'top'), position: 9 }]));
await deny('...adds a second @everyone', roles('Adm', l => [...l, { ...l[0], position: 99 }]));
await deny('...swaps two higher ones', roles('Adm', l => edit('vip', { position: 8 })(edit('top', { position: 7 })(l))));
await deny('...writes a position as text', roles('Adm', l => [...l, { ...role('new', 1), position: '99' }]));
await deny('...makes himself the server\'s owner', c('Adm', up('servers/s1', { ownerId: 'Adm' })));
await deny('...throws out someone with a higher role', c('Adm', up('servers/s1', {}, remove('members', 'Vip'))));
await deny('...does both in one go: a role and who gets it', c('Adm', up('servers/s1', { roles: [...ROLES, role('new', 9, 'administrator')], memberRoles: { ...S1.memberRoles, Adm: ['adm', 'new'] } })));
await deny('...or one after the other in one save', c('Adm', up('servers/s1', { roles: [...ROLES, role('new', 1)] }), up('servers/s1', { roles: [...ROLES, role('new', 9)] })));
await allow('Adm makes a role at the bottom, as the page does (all others one up)', roles('Adm', l => [...oneUp(l), role('new', 1)]));
await allow('...changes a lower one', roles('Adm', edit('new', { name: 'New', permissions: ['administrator'] })));
await allow('...moves it up to just below his own', roles('Adm', edit('new', { position: 6.5 })));
await allow('...gives it to Alt', give('Adm', 'Alt', 'new'));
await deny('...who can\'t go higher with it either', give('Alt', 'Alt', 'new', 'adm'));
await allow('...takes it away again', give('Adm', 'Alt'));
await allow('...deletes it', roles('Adm', l => l.filter(r => r.id !== 'new')));
await allow('...changes what everyone may do', roles('Adm', edit('everyone', { permissions: [...base, 'createPolls'] })));
await c('server', up('servers/s1', { roles: (await srv()).roles.map(r => (r.id === 'vip' ? { ...r, position: 9 } : r)) }));   // (vip and top: both 9)
await allow('two higher ones that stood level may go either way', roles('Adm', edit('vip', { position: 10 })));
const edited = async (w, t, id, own) => { const s = await srv(), i = x => s.roles.findIndex(r => r.id === x); return c(w, up('servers/s1', { memberRoles: { ...s.memberRoles, [t]: [id] }, roleEdit: { m: t, i: i(id), j: i(own) } })); };
await allow('Chi (Manage Roles) gives Kid a role below his', edited('Chi', 'Kid', 'mod', 'chief'));
await deny('...but not one above', edited('Chi', 'Kid', 'vip', 'chief'));
await allow('Vip leaves, and his roles go', c('Vip', up('servers/s1', {}, remove('members', 'Vip'))));
check('...', !('Vip' in (await srv()).memberRoles));
for (const [w, what] of [['Dan', 'the owner'], ['Ann', 'Frixion staff']]) {
  await allow(`${w} (${what}) gives Adm the highest role`, give(w, 'Adm', 'adm', 'top'));
  await allow('...takes it off again', give(w, 'Adm', 'adm'));
  await allow('...makes a role on top', roles(w, l => [...l, role('peak', 50)]));
  await allow('...and deletes it', roles(w, l => l.filter(r => r.id !== 'peak')));
}

section('A channel\'s own settings: messages');
await c('server', up('servers/s1', { memberRoles: S1.memberRoles, members: S1.members, roles: ROLES }));
const ch = id => 'servers/s1/channels/' + id, msg = (place, id, uid) => set(`${place}/messages/${id}`, { uid, username: uid, text: 'hi', createdAt: now() });
await c('server', set(ch('c1'), { name: 'c1' }), set(ch('c2'), { name: 'c2', overwrites: { helper: { allow: ['manageMessages'], deny: [] } } }), set(ch('c2p'), { name: 'c2p', overwrites: { helper: { allow: ['pinMessages'] } } }),
  set(ch('c3'), { name: 'c3', autoDelete: true, overwrites: { helper: { allow: ['manageChannels'] } } }), set(ch('c4'), { name: 'c4', overwrites: { helper: { allow: ['manageChannels', 'manageRoles'] } } }),
  set(ch('c5'), { name: 'c5', overwrites: { gone: { allow: ['manageMessages'] }, everyone: { deny: ['addReactions'] } } }), set(ch('hid'), { name: 'hid', overwrites: { everyone: { deny: ['viewChannels'] }, helper: { allow: ['manageMessages', 'manageChannels'] } } }),
  set('servers/s1/threads/t2', { channelId: 'c2', name: 't2', createdBy: 'Dan', messageCount: 0 }), set('servers/s1/threads/p2', { channelId: 'c2', name: 'p2', createdBy: 'Dan', private: true, members: ['Dan', 'Cat'], messageCount: 0 }));
await c('server', ...['c1', 'c2', 'c2p', 'c3', 'hid'].map(ch).concat('servers/s1/threads/t2', 'servers/s1/threads/p2').flatMap(p => [msg(p, 'm1', 'Cat'), msg(p, 'm2', 'Cat')]));
const pin = (w, p, id = 'm1') => c(w, up(`${p}/messages/${id}`, { pinned: true })), wipe = (w, p, id = 'm1') => c(w, up(`${p}/messages/${id}`, { text: '', edited: false })), drop = (w, p, id = 'm1') => c(w, del(`${p}/messages/${id}`));
await allow('Hel pins where her role has Manage Messages', pin('Hel', ch('c2')));
await allow('...takes the text off', wipe('Hel', ch('c2')));
await deny('...but writes no other words', c('Hel', up(ch('c2') + '/messages/m2', { text: 'x' })));
await allow('...deletes a message', drop('Hel', ch('c2')));
await allow('...pins in a thread of that channel', pin('Hel', 'servers/s1/threads/t2'));
await allow('...and deletes there', drop('Hel', 'servers/s1/threads/t2'));
await deny('...not in a private thread she isn\'t in', drop('Hel', 'servers/s1/threads/p2'));
await deny('...not in another channel', drop('Hel', ch('c1')));
await deny('...nor pins there', pin('Hel', ch('c1')));
await deny('Kid, without the role, does neither', drop('Kid', ch('c2'), 'm2'));
await deny('...', pin('Kid', ch('c2'), 'm2'));
await allow('Pin Messages alone pins', pin('Hel', ch('c2p')));
await deny('...and doesn\'t delete', drop('Hel', ch('c2p')));
await deny('...or take the text off', wipe('Hel', ch('c2p')));
await deny('Manage Channel alone deletes no messages', drop('Hel', ch('c3')));
await deny('a channel she can\'t see gives her nothing', drop('Hel', ch('hid')));

section('A channel\'s own settings: the channel');
await allow('Hel renames the channel she manages', c('Hel', up(ch('c3'), { name: 'c3b', topic: 'x', slowmode: 5 })));
for (const [what, x] of [['moves it to a category', { categoryId: 'k' }], ['links it to Discord', { discord: { channel: '1' } }], ['makes it a voice channel', { type: 'voice' }], ['turns auto-delete off', { autoDelete: false }], ['changes its permissions', { overwrites: {} }]])
  await deny('...but not: ' + what, c('Hel', up(ch('c3'), x)));
await deny('...not another channel', c('Hel', up(ch('c1'), { name: 'x' })));
await deny('...nor deletes one', c('Hel', del(ch('c1'))));
await deny('...nor makes one', c('Hel', set(ch('new'), { name: 'new' })));
await allow('...she deletes hers', c('Hel', del(ch('c3'))));
check('...and the log says so', (l => l[99].by === 'Hel' && l[99].action === 'deleted #c3b')(await log()), (await log()).slice(-1));
await allow('Cho (Manage Channels) deletes one', c('Cho', del(ch('c2p'))));
check('...his page writes that line, so it isn\'t there twice', (await log())[99].by === 'Hel');
const OW = { helper: { allow: ['manageChannels', 'manageRoles'] } }, ow = (w, id, overwrites) => c(w, up(ch(id), { overwrites, visibleToRoles: [] }));
await allow('Hel, with Manage Permissions too, stops everyone writing there', ow('Hel', 'c4', { ...OW, everyone: { allow: [], deny: ['sendMessages'] } }));
await allow('...and lets them again (she can\'t write there now either, but in the server she can)', ow('Hel', 'c4', OW));
await deny('...but gives nobody Manage Messages, which she doesn\'t have', ow('Hel', 'c4', { helper: { allow: ['manageChannels', 'manageRoles', 'manageMessages'] } }));
await deny('...nor Administrator', ow('Hel', 'c4', { ...OW, everyone: { allow: ['administrator'] } }));
await deny('...nor in another channel', ow('Hel', 'c1', OW));
await deny('Cho (Manage Channels, no Manage Roles) changes permissions', ow('Cho', 'c1', { everyone: { deny: ['sendMessages'] } }));
await allow('...he still renames', c('Cho', up(ch('c1'), { name: 'c1b' })));
await allow('Chi (both) stops everyone writing', ow('Chi', 'c1', { everyone: { deny: ['sendMessages'] } }));
await deny('...gives himself Manage Messages', ow('Chi', 'c1', { everyone: { deny: ['sendMessages'] }, chief: { allow: ['manageMessages'] } }));
await deny('...takes away one he doesn\'t have', ow('Chi', 'c1', { everyone: { deny: ['sendMessages'] }, mod: { deny: ['manageMessages'] } }));
await deny('...opens a channel he can\'t see', ow('Chi', 'hid', {}));
await deny('...with the older setting too', c('Chi', up(ch('hid'), { visibleToRoles: ['chief'] })));
await deny('...makes a channel that gives him more', c('Chi', set(ch('n1'), { name: 'n1', overwrites: { chief: { allow: ['manageMessages'] } } })));
await deny('...gives it to himself and uses it, in one go', c('Chi', up(ch('c2'), { overwrites: { chief: { allow: ['manageMessages'] } } }), del(ch('c2') + '/messages/m2')));
await allow('...what was set for a role that is gone may go', ow('Chi', 'c5', { everyone: { deny: ['addReactions'] } }));
await allow('...makes a plain channel', c('Chi', set(ch('n2'), { name: 'n2' })));
await c('server', up('servers/s1', { members: S1.members, memberRoles: S1.memberRoles }));
await deny('Out, who has the role but isn\'t in the server, makes one', c('Out', set(ch('n3'), { name: 'n3' })));
await allow('Adm (Administrator) sets anything', ow('Adm', 'c1', { helper: { allow: ['manageMessages', 'mentionEveryone'] } }));
await allow('Dan (the owner) too', ow('Dan', 'hid', {}));

section('Random settings: the page and the database agree, and nobody gives what they don\'t have themselves');
{
  const src = fs.readFileSync(new URL('../../script.js', import.meta.url), 'utf8');
  const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('not in script.js: ' + from); return src.slice(a, b); };
  const page = new Function('isOwner', 'SERVER_PERMISSIONS', 'DEFAULT_EVERYONE_PERMISSIONS', `let myUid = null; const channelRulesIn = true;
    ${cut('function isServerOwnerLevel(', '// Every server has an implicit base role')} ${cut('function everyoneRole(', '// One-time upgrade')} ${cut('function serverRoles(', '// The roles are one list')}
    ${cut('function memberRolesOf(', '// A member\'s highest-ranked role')} ${cut('function channelPermissionsFor(', 'function isChannelPrivate(')} ${cut('function canViewChannel(', '// Permission check for "right here"')}
    ${cut('const keepsPerm =', 'function keepsHere(')} return { as: w => { myUid = w; }, keepsPerm, channelPermissionsFor, serverPermissionsFor };`)(false, [], []);
  let seed = +(process.env.SEED || 11); const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; }, some = (l, p) => l.filter(() => rnd(100) < p);
  const KEYS = ['viewChannels', 'sendMessages', 'manageMessages', 'pinMessages', 'manageChannels', 'manageRoles'], IDS = ['everyone', 'ra', 'rb'], bad = [], n = { given: 0, kept: 0, buttons: 0 };
  const entry = p => ({ allow: some(KEYS, p), deny: some(KEYS, p) });
  for (let i = 0; i < 260; i++) {
    const s = { ...S1, roles: [{ ...role('everyone', 0, 'viewChannels', ...some(KEYS, 15)), permsV2: true }, role('ra', 1, ...some(KEYS, 45)), role('rb', 2, ...some(KEYS, 45))], memberRoles: { Hel: some(['ra', 'rb'], 70) } };
    const was = { name: 'r', overwrites: Object.fromEntries(some(IDS, 60).map(id => [id, entry(30)])) }, next = { ...was, overwrites: { ...was.overwrites } };
    for (const id of some(IDS, 50)) { if (rnd(4)) { const e = next.overwrites[id] || { allow: [], deny: [] }, k = KEYS[rnd(6)]; next.overwrites[id] = rnd(2) ? { ...e, allow: e.allow.includes(k) ? e.allow.filter(x => x !== k) : [...e.allow, k] } : { ...e, deny: e.deny.includes(k) ? e.deny.filter(x => x !== k) : [...e.deny, k] }; } else delete next.overwrites[id]; }
    await c('server', up('servers/s1', { roles: s.roles, memberRoles: s.memberRoles }), set(ch('r'), was), msg(ch('r'), 'a', 'Cat'), msg(ch('r'), 'b', 'Cat'));
    page.as('Hel'); const mine = page.channelPermissionsFor(was, s, 'Hel'), of = (o, id, w) => ((o[id] || {})[w]) || [];
    // the buttons: Pin, Delete, Edit Channel
    const saw = [page.keepsPerm(was, s, 'pinMessages') || page.keepsPerm(was, s, 'manageMessages'), page.keepsPerm(was, s, 'manageMessages') || page.keepsPerm(was, s, 'manageChannels') && s.roles.some(r => (r.id === 'everyone' || s.memberRoles.Hel.includes(r.id)) && r.permissions.includes('manageChannels')), page.keepsPerm(was, s, 'manageChannels')];
    if (mine.has('viewChannels')) {
      const did = [(await pin('Hel', ch('r'), 'a')).ok, (await drop('Hel', ch('r'), 'b')).ok, (await c('Hel', up(ch('r'), { topic: 't' + i }))).ok]; n.buttons += did.filter(Boolean).length;
      if (J(did) !== J(saw)) bad.push(['buttons', did, saw, s.roles.map(r => r.permissions), s.memberRoles, was.overwrites]);
    }
    // the switches: only what she has herself, in the server or there
    const changed = IDS.flatMap(id => ['allow', 'deny'].flatMap(w => KEYS.filter(k => of(was.overwrites, id, w).includes(k) !== of(next.overwrites, id, w).includes(k))));
    if (!changed.length) continue;
    const may = mine.has('manageChannels') && mine.has('manageRoles') && changed.every(k => mine.has(k) || page.serverPermissionsFor(s, 'Hel').has(k)), r = await ow('Hel', 'r', next.overwrites); n[r.ok ? 'given' : 'kept']++;
    if (r.ok !== may) bad.push(['switches', r.ok, may, changed, [...mine], was.overwrites, next.overwrites]);
  }
  check(`260 channels: ${n.buttons} times a button's work was done, ${n.given} changes taken, ${n.kept} refused, always as the page says`, !bad.length && n.given > 15 && n.kept > 40 && n.buttons > 100, [bad.length, J(bad[0]), J(n)]);
}

section('A server that goes');
await allow('Dan deletes it', c('Dan', del('servers/s1')));
check('its log and bans go along', !(await priv('s1', 'log')) && !(await priv('s1', 'bans')) && !!(await priv('full', 'log')));
await c('server', set('servers/full/channels/x', { name: 'x' }));
await allow('Coo (a Co-Owner) deletes one she isn\'t in', c('Coo', del('servers/full')));
check('...nothing of it stays', (await db.query("select count(*)::int n from public.server_private where server_id = 'full'")).rows[0].n === 0);
process.exit(summary() ? 1 : 0);
