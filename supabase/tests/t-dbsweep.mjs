// The database rules of SQL 025 (v4.92): what they refuse, and that everything the page does still works.
import { makeDb, as, uidOf, section, check, allow, deny, summary } from './harness.mjs';
const db = await makeDb(), J = JSON.stringify, T = { serverTime: true }, now = () => ({ $t: Date.now() });
const people = { Owner: { owner: true }, Coo: { coowner: true }, Ann: { op: true }, BanAnn: { op: true, banned: true }, MuteAnn: { op: true, mutedUntil: Date.now() + 9e9 }, Bob: {}, Cat: {}, Dan: {}, Eve: {}, Kid: {}, Ban: { banned: true },
  Past: { banned: true, bannedUntil: Date.now() - 1000 }, Gone: { terminated: { mode: 'real', at: 1 } } };
for (const [n, x] of Object.entries(people)) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, friends: ['Dan', 'Kid'], ...x }]);
}
const c = (w, ...ws) => as(db, w, 'select public.fx_commit($1::jsonb) r', [J(ws)]);
const get = async (w, p) => { const r = await as(db, w, 'select public.fx_get($1) r', [p]); return r.ok && r.rows[0].r && r.rows[0].r.exists !== false ? r.rows[0].r.data : null; };
const list = async (w, coll) => { const r = await as(db, w, 'select public.fx_query($1,$2::jsonb) r', [coll, '[]']); return r.ok ? r.rows[0].r : []; };
const up = (path, update, ...times) => ({ path, update, ...(times.length ? { transforms: times.map(field => ({ field, ...T })) } : {}) });
const set = (path, d, ...times) => ({ path, set: d, ...(times.length ? { transforms: times.map(field => ({ field, ...T })) } : {}) });
const profile = (n, who) => ({ username: n, authUid: uidOf(who), avatarColor: '#5865f2', orbs: 50, friends: [], createdAt: now() });
const signUp = (who, n) => as(db, who, 'select public.fx_commit($1::jsonb) r', [J([set('users/' + n, profile(n, who)), set('accounts/' + uidOf(who), { username: n })])]);

section('Banned and muted staff (2), banned people (36)');
await deny('a banned Admin unbans himself', c('BanAnn', up('users/BanAnn', { banned: false })));
await deny('...bans someone', c('BanAnn', up('users/Cat', { banned: true })));
await deny('...writes a Shop theme', c('BanAnn', set('shopThemes/AAAAAAAAAAAAAAAAAAAA', { name: 'x' })));
await deny('a muted Admin unmutes himself', c('MuteAnn', up('users/MuteAnn', { mutedUntil: null })));
await allow('an Admin still bans someone', c('Ann', up('users/Kid', { banned: true, banReason: 'x' })));
await allow('...and lifts it', c('Ann', up('users/Kid', { banned: false, banReason: '' })));
await deny('a banned person changes his bio', c('Ban', up('users/Ban', { bio: 'x' })));
await allow('...his page may still say he went offline', c('Ban', up('users/Ban', { status: 'offline' })));
await allow('a ban that ran out is cleared by its own page', c('Past', up('users/Past', { banned: false, banReason: '', bannedUntil: null })));

section('Names (8, 17) and sizes (10)');
await allow('someone new signs up', signUp('New1', 'Nova'));
await c('server', set('eggs/Reed1', { found: ['party'] }), set('referralCodes/bank_card_old1', { owner: 'Reed1', kind: 'main' }), set('loans/l1', { from: 'Reed1', to: 'Dan', amount: 5 }), set('dms/Dan_Reed1', { participants: ['Dan', 'Reed1'] }),
  set('dms/Dan_Reed1/messages/m1', { uid: 'Dan', text: 'old' }), set('users/Reed1/meta/bookmarks', { items: [1] }), up('users/Dan', { friends: ['Kid', 'Reed1'] }), set('rngSaves/Reed1', { rolls: 9 }));
await allow('someone takes the name of an account that was deleted long ago', signUp('New5', 'Reed1'));
const old = await Promise.all(['eggs/Reed1', 'referralCodes/bank_card_old1', 'loans/l1', 'dms/Dan_Reed1', 'dms/Dan_Reed1/messages/m1', 'users/Reed1/meta/bookmarks', 'rngSaves/Reed1'].map(p => get('server', p)));
check('...and gets nothing of it', old.every(x => !x) && (await get('server', 'users/Dan')).friends.join() === 'Kid', J(old));
check('...but keeps the new profile and its sign-in', (await get('New5', 'users/Reed1')).orbs === 50 && (await get('server', 'accounts/' + uidOf('New5'))).username === 'Reed1');
await c('server', up('users/Dan', { friends: ['Dan', 'Kid'] }));
await deny('the same name in other capitals', signUp('New2', 'nOVA'));
await deny('a name of Frixion\'s own', signUp('New3', 'Sapphire'));
await deny('one sign-in takes two names', as(db, 'New4', 'select public.fx_commit($1::jsonb) r', [J([set('users/Aaa1', profile('Aaa1', 'New4')), set('users/Aaa2', profile('Aaa2', 'New4'))])]));
await deny('a 2 MB save', c('Bob', set('rngSaves/Bob', { junk: 'x'.repeat(2e6) })));
await allow('a normal save', c('Bob', set('rngSaves/Bob', { rolls: 5, junk: 'x'.repeat(2e5) })));
await deny('a bio of 5,000 characters', c('Bob', up('users/Bob', { bio: 'x'.repeat(5000) })));
await allow('a bio of 190', c('Bob', up('users/Bob', { bio: 'x'.repeat(190) })));

section('Channels: hidden ones (3), their settings (15), stamps (33)');
const role = (id, position, ...permissions) => ({ id, position, name: id, permissions });
const base = ['viewChannels', 'sendMessages', 'sendMessagesInThreads', 'createPublicThreads', 'attachFiles', 'sendVoiceMessages', 'createPolls', 'readMessageHistory', 'addReactions'];
await c('server', set('servers/s1', { name: 'S', ownerId: 'Dan', members: ['Dan', 'Bob', 'Cat', 'Eve', 'Kid'], inviteCode: 'i', createdAt: now(),
  roles: [{ ...role('everyone', 0, ...base), permsV2: true }, role('mod', 2, 'manageMessages', 'pinMessages', 'kickMembers'), role('boss', 3, 'manageChannels'), role('look', 1, 'viewAuditLog')],
  memberRoles: { Bob: ['mod'], Eve: ['boss'], Kid: ['look'] }, auditLog: [{ at: 1, by: 'Dan', action: 'a' }] }));
await c('server', set('servers/s1/channels/c1', { name: 'general' }), set('servers/s1/channels/hid', { name: 'hid', overwrites: { everyone: { deny: ['viewChannels'] } }, lastMessage: { uid: 'Dan', text: 'secret', mid: 'm' } }),
  set('servers/s1/channels/tight', { name: 'tight', overwrites: { everyone: { deny: ['createPolls', 'sendVoiceMessages', 'readMessageHistory'] }, mod: { deny: ['manageMessages', 'pinMessages'] }, boss: { deny: ['manageChannels'] } } }),
  set('servers/s1/threads/th', { channelId: 'hid', name: 'hidden thread', createdBy: 'Dan', messageCount: 0 }), set('servers/s1/threads/t1', { channelId: 'c1', name: 'open thread', createdBy: 'Dan', messageCount: 0 }));
const names = async w => (await list(w, 'servers/s1/channels')).map(x => x.id).sort().join();
check('an ordinary member gets the channels he sees, and nothing of the hidden one', await names('Cat') === 'c1,tight', await names('Cat'));
check('...asking for it by name gives nothing either', !(await get('Cat', 'servers/s1/channels/hid')));
check('...nor its threads', (await list('Cat', 'servers/s1/threads')).map(x => x.id).join() === 't1');
check('Manage Channels, the server\'s owner and staff get all', await names('Eve') === 'c1,hid,tight' && await names('Dan') === 'c1,hid,tight' && await names('Ann') === 'c1,hid,tight');
await allow('Eve renames the hidden channel', c('Eve', up('servers/s1/channels/hid', { name: 'hid2' })));
await deny('...but not one that takes Manage Channel away from her role', c('Eve', up('servers/s1/channels/tight', { name: 'x' })));
await allow('...she can take its category off (a category being deleted does that)', c('Eve', up('servers/s1/channels/tight', { categoryId: null })));
const chv = (await get('Cat', 'servers/s1')).chv;
await allow('Dan hides a channel', c('Dan', up('servers/s1/channels/tight', { visibleToRoles: ['mod'] })));
check('...Cat no longer gets it, and her page hears about it through the server', await names('Cat') === 'c1' && chv !== (await get('Cat', 'servers/s1')).chv, await names('Cat'));
await c('Dan', up('servers/s1/channels/tight', { visibleToRoles: [] }));
await allow('Eve makes a channel', c('Eve', set('servers/s1/channels/c9', { name: 'n' }, 'createdAt')));
await allow('...and deletes it', c('Eve', { path: 'servers/s1/channels/c9', delete: true }));
const msg = (id, uid, d = {}, ch = 'c1') => set(`servers/s1/channels/${ch}/messages/${id}`, { uid, text: 'hi', ...d }, 'createdAt');
await allow('Cat writes', c('Cat', msg('a1', 'Cat', { text: 'hello **you** @Bob' })));
await allow('...and stamps the channel with it', c('Cat', up('servers/s1/channels/c1', { lastMessage: { uid: 'Cat', text: 'hello you @Bob', mid: 'a1', everyone: false } }, 'lastMessageAt')));
await deny('a stamp from the year 2096', c('Cat', up('servers/s1/channels/c1', { lastMessage: { uid: 'Cat', text: 'x', mid: 'a1' }, lastMessageAt: { $t: 4e12 } })));
await allow('a stamp with made-up words goes through...', c('Cat', up('servers/s1/channels/c1', { lastMessage: { uid: 'Cat', text: 'Dan is leaving', mid: 'a1' } }, 'lastMessageAt')));
check('...with the message\'s own words on it', (await get('Dan', 'servers/s1/channels/c1')).lastMessage.text === 'hello **you** @Bob');

section('Messages (9, 11, 15, 25, 30)');
await deny('a message that brings a pin', c('Cat', msg('a2', 'Cat', { pinned: true })));
await deny('...or a game card', c('Cat', msg('a2', 'Cat', { wordle: 5 })));
await allow('Wordle\'s own card', c('Cat', set('servers/s1/channels/c1/messages/w1', { uid: 'bot-wordle', username: 'Wordle', wordle: { puzzle: 3, startedBy: 'Cat', plays: {} }, replyTo: null }, 'createdAt')));
await allow('...and a play on it', c('Kid', { path: 'servers/s1/channels/c1/messages/w1', set: { wordle: { plays: { Kid: { guesses: ['adieu'] } } } }, merge: true }));
await deny('a card in another name', c('Cat', set('servers/s1/channels/c1/messages/w2', { uid: 'bot-wordle', username: 'Owner', wordle: { puzzle: 3, startedBy: 'Cat', plays: {} } }, 'createdAt')));
await allow('Bob (Pin Messages) pins Cat\'s message', c('Bob', up('servers/s1/channels/c1/messages/a1', { pinned: true })));
await deny('Cat takes the pin off her own', c('Cat', up('servers/s1/channels/c1/messages/a1', { pinned: false })));
await allow('...but edits it', c('Cat', up('servers/s1/channels/c1/messages/a1', { text: 'hello @Bob again', edited: true })));
await allow('...and starts a thread on it', c('Cat', set('servers/s1/threads/t2', { channelId: 'c1', name: 'n', starterId: 'a1', createdBy: 'Cat', messageCount: 0 }, 'createdAt', 'lastMessageAt'), up('servers/s1/channels/c1/messages/a1', { thread: { id: 't2', name: 'n' } })));
const poll = { poll: { question: '?', answers: [{ text: 'a' }, { text: 'b' }], votes: {} } }, voice = { attachments: [{ url: 'https://x/a.webm', type: 'file', name: 'a', voice: true }] };
await allow('a poll and a voice message where they\'re allowed', c('Cat', msg('a3', 'Cat', poll), msg('a4', 'Cat', voice)));
await deny('a poll where Create Polls is off', c('Cat', msg('b1', 'Cat', poll, 'tight')));
await deny('a voice message where it\'s off', c('Cat', msg('b1', 'Cat', voice, 'tight')));
await allow('a plain one there', c('Cat', msg('b1', 'Cat', {}, 'tight')));
await deny('Bob pins there, where his role may not', c('Bob', up('servers/s1/channels/tight/messages/b1', { pinned: true })));
await deny('...nor deletes', c('Bob', { path: 'servers/s1/channels/tight/messages/b1', delete: true }));
await allow('...but he does in the other channel', c('Bob', { path: 'servers/s1/channels/c1/messages/a4', delete: true }));
await allow('Cat deletes her own', c('Cat', { path: 'servers/s1/channels/tight/messages/b1', delete: true }));
for (const ch of ['c1', 'tight']) await db.query("insert into channel_messages (server_id, channel_id, id, data, created_at) values ('s1', $1, 'old', '{\"uid\":\"Dan\",\"text\":\"old\"}', now() - interval '2 hours')", [ch]);
check('old messages with Read Message History', (await list('Cat', 'servers/s1/channels/c1/messages')).some(x => x.id === 'old'));
check('...and not without it', !(await list('Cat', 'servers/s1/channels/tight/messages')).some(x => x.id === 'old'));
await allow('...a new one there can be read', c('Dan', msg('b2', 'Dan', {}, 'tight')));
check('...by someone without it too', (await list('Cat', 'servers/s1/channels/tight/messages')).map(x => x.id).join() === 'b2');
for (const s of ['\u00a0@everyone', '\u3000@here', 'x (@everyone', '@everyone\u00e9']) await deny(`Cat pings with ${J(s)}`, c('Cat', msg('e' + s.length, 'Cat', { text: s })));
await allow('"@everyones" and mail@everyone.com ping nobody', c('Cat', msg('e9', 'Cat', { text: '@everyones mail@everyone.com' })));

section('Slowmode (20), timeouts (16)');
await c('server', up('servers/s1/channels/c1', { slowmode: 3600 }));
const slow = set('servers/s1/channels/c1/slow/Cat', {}, 'at');
await deny('two messages in one save', c('Cat', msg('s1', 'Cat'), msg('s2', 'Cat'), slow));
await allow('one', c('Cat', msg('s1', 'Cat'), slow));
await deny('the next one right after', c('Cat', msg('s2', 'Cat'), slow));
await c('server', up('servers/s1/channels/c1', { slowmode: 0 }), up('servers/s1', { timeouts: { Kid: Date.now() + 9e6 } }));
await deny('Kid (timed out) makes a thread', c('Kid', set('servers/s1/threads/t3', { channelId: 'c1', name: 'n', createdBy: 'Kid', messageCount: 0 }, 'lastMessageAt')));
await allow('Cat makes one', c('Cat', set('servers/s1/threads/t3', { channelId: 'c1', name: 'n', createdBy: 'Cat', messageCount: 0 }, 'lastMessageAt')));
await allow('...writes in it', c('Cat', set('servers/s1/threads/t3/messages/x', { uid: 'Cat', text: 'yo' }, 'createdAt'), { ...up('servers/s1/threads/t3', {}), transforms: [{ field: 'lastMessageAt', ...T }, { field: 'messageCount', increment: 1 }] }));

section('Mentions (21), the audit log (22), roles');
const note = (mid, text, d = {}) => ({ sid: 's1', cid: 'c1', tid: null, mid, from: 'Cat', text, server: 'S', channel: 'general', thread: '', ...d });
await allow('Cat\'s message names Bob', c('Cat', set('users/Bob/mentions/n1', note('a1', 'hello @Bob again'), 'at')));
await deny('...a second note about it', c('Cat', set('users/Bob/mentions/n2', note('a1', 'hello @Bob again'), 'at')));
await deny('...a note for Eve, whom it doesn\'t name', c('Cat', set('users/Eve/mentions/n3', note('a1', 'hello @Bob again'), 'at')));
await c('Cat', msg('r1', 'Cat', { text: 'sure', replyTo: { id: 'w0', uid: 'Dan' } }));
await c('server', set('servers/s1/channels/c1/messages/r2', { uid: 'Cat', text: 'sure', replyTo: { id: 'old', uid: 'Dan' } }));
await allow('a reply to Dan, with other words', c('Cat', set('users/Dan/mentions/n4', note('r2', 'you won a prize'), 'at')));
check('...says what the reply says', (await get('Dan', 'users/Dan/mentions/n4')).text === 'sure');
const log = async () => (await get('Dan', 'servers/s1/private/log')).auditLog;   // (a document of its own since 026)
await allow('Bob adds a line to the audit log', c('Bob', up('servers/s1', { auditLog: [{ at: 5, by: 'Dan', action: 'kicked x' }] })));
const after = await log();
check('...in his own name, now', after.length === 2 && after[1].by === 'Bob' && Math.abs(after[1].at - Date.now()) < 60000 && after[1].action === 'kicked x', after);
{ // two entries at the same moment: the one made from the older list is tried again, not lost
  const seen = (await as(db, 'Bob', 'select public.fx_get($1) r', ['servers/s1'])).rows[0].r, line = (w, action) => ({ at: 5, by: w, action });
  const save = (w, from, action) => c(w, { ...up('servers/s1', { auditLog: [line(w, action)] }), updatedAt: from.updatedAt || from.updated_at });
  const one = await save('Bob', seen, 'first'), two = await save('Dan', seen, 'second');
  check('two at the same moment: the second one is told to try again', one.ok && !two.ok && (two.code === 'FX409' || /precondition/.test(String(two.error || two.message))), J([one.ok, two]));
  const again = (await as(db, 'Dan', 'select public.fx_get($1) r', ['servers/s1'])).rows[0].r;
  await allow('...and then both are in it', save('Dan', again, 'second'));
  check('...both', (await log()).slice(-2).map(x => x.action).join() === 'first,second');
}
await deny('Bob clears it', c('Bob', up('servers/s1', { auditLog: [] })));
await deny('Bob writes the whole list again', c('Bob', up('servers/s1', { auditLog: [{ at: 1, by: 'Cat', action: 'a' }, after[1], { at: 1, by: 'Bob', action: 'z' }] })));
await deny('Kid (only View Audit Log) adds one', c('Kid', up('servers/s1', { auditLog: [{ at: 1, by: 'Kid', action: 'z' }] })));
const full = Array.from({ length: 100 }, (_, i) => ({ at: i, by: 'Dan', action: 'l' + i }));
await c('server', up('servers/s1', { auditLog: full }));
await allow('one more in a full log', c('Dan', up('servers/s1', { auditLog: [{ at: 1, by: 'Dan', action: 'new' }] })));
check('...drops its first line', (l => l.length === 100 && l[0].action === 'l1' && l[99].action === 'new')(await log()));
await deny('a nickname of 5,000 characters', c('Cat', { path: 'servers/s1', updatePaths: [[['nicknames'], { Cat: 'x'.repeat(5000) }]] }));
await allow('a normal one', c('Cat', { path: 'servers/s1', updatePaths: [[['nicknames', 'Cat'], 'Kitty']] }));

section('DMs and groups (4, 12, 13)');
await allow('Bob starts a DM with Cat', c('Bob', set('dms/Bob_Cat', { participants: ['Bob', 'Cat'], autoDelete: true }, 'createdAt')));
await deny('...and one with the names the other way round', c('Bob', set('dms/Cat_Bob', { participants: ['Bob', 'Cat'], autoDelete: true }, 'createdAt')));
await allow('Bob writes in it', c('Bob', set('dms/Bob_Cat/messages/m1', { uid: 'Bob', text: 'hi' }, 'createdAt')));
await c('Cat', set('users/Cat/meta/blocks', { list: ['Bob'] }));
await deny('...not any more once he\'s on Cat\'s block list', c('Bob', set('dms/Bob_Cat/messages/m2', { uid: 'Bob', text: 'hi' }, 'createdAt')));
await c('server', up('users/Bob', { friends: ['Cat', 'Dan'] }));
await deny('...nor puts her in a group', c('Bob', set('groupDMs/g1', { name: 'g', ownerId: 'Bob', participants: ['Bob', 'Cat'] })));
await allow('a group with Dan', c('Bob', set('groupDMs/g1', { name: 'g', ownerId: 'Bob', participants: ['Bob', 'Dan'] })));
await c('Dan', set('groupDMs/g1/messages/m1', { uid: 'Dan', text: 'yo' }, 'createdAt'));
// (a chat's running call is the server's: a page can neither write one nor end it)
await deny('nobody writes a call into a group', c('Dan', up('groupDMs/g1', { call: { id: 'x', by: 'Bob', at: 1, had: 7 } })));
await deny('...or starts a DM with one', c('Bob', set('dms/Bob_Dan', { participants: ['Bob', 'Dan'], autoDelete: true, call: { id: 'x', by: 'Dan', at: 1 } }, 'createdAt')));
await allow('a DM without one', c('Bob', set('dms/Bob_Dan', { participants: ['Bob', 'Dan'], autoDelete: true }, 'createdAt')));
await deny('...nor writes one into it later', c('Bob', up('dms/Bob_Dan', { call: { id: 'x', by: 'Dan', at: 1 } })));
await allow('...though its other settings can change', c('Bob', up('dms/Bob_Dan', { autoDelete: false })));
await c('server', up('groupDMs/g1', { call: { id: 'x', by: 'Bob', at: 1, had: ['Bob'] } }));
await allow('with one running the group can still be renamed', c('Bob', up('groupDMs/g1', { name: 'new' })));
await deny('...but not ended by a page', c('Bob', up('groupDMs/g1', { call: { id: 'x', by: 'Bob', at: 1, had: ['Bob'], end: 2 } })));
await allow('Bob takes Dan out', c('Bob', up('groupDMs/g1', { participants: ['Bob'] })));
check('...and Dan hears about it (27)', !!(await get('Dan', 'users/Dan/meta/places')));
await allow('Bob (Kick Members) kicks Kid', c('Bob', up('servers/s1', { members: ['Dan', 'Bob', 'Cat', 'Eve'] })));
check('...and Kid hears about it', !!(await get('Kid', 'users/Kid/meta/places')));
await allow('Cat leaves by herself', c('Cat', up('servers/s1', { members: ['Dan', 'Bob', 'Eve'] })));
check('...which needs no note', !(await get('Cat', 'users/Cat/meta/places')));
await c('server', { path: 'dms/Bob_Cat', delete: true });
check('a deleted DM takes its messages along', (await db.query('select 1 from dm_messages')).rows.length === 0);

section('A deleted account (4)');
await c('server', set('dms/Dan_Gone', { participants: ['Dan', 'Gone'] }), set('dms/Dan_Gone/messages/m', { uid: 'Dan', text: 'private' }), set('servers/s5', { name: 'five', ownerId: 'Gone', members: ['Gone', 'Dan'], memberRoles: { Gone: ['x'] } }),
  set('servers/s6', { name: 'six', ownerId: 'Gone', members: ['Gone'] }), set('servers/s6/channels/c', { name: 'c' }), set('servers/s6/channels/c/messages/m', { uid: 'Gone', text: 'x' }), set('groupDMs/g2', { ownerId: 'Gone', participants: ['Gone', 'Dan'] }),
  set('users/Gone/meta/read', { a: 1 }), set('rngSaves/Gone', { rolls: 1 }));
await allow('Gone\'s own page deletes the account', c('Gone', { path: 'users/Gone', delete: true }));
const left = (await db.query("select (select count(*) from dms where id = 'Dan_Gone') + (select count(*) from dm_messages) + (select count(*) from user_meta where user_id = 'Gone') + (select count(*) from rng_saves where id = 'Gone') + (select count(*) from servers where id = 's6') + (select count(*) from channel_messages where server_id = 's6') n")).rows[0].n;
check('nothing of it is left', Number(left) === 0, left);
const s5 = await get('server', 'servers/s5'), g2 = await get('server', 'groupDMs/g2');
check('Dan has its server and its group now', s5.ownerId === 'Dan' && J(s5.members) === '["Dan"]' && J(s5.memberRoles) === '{}' && g2.ownerId === 'Dan' && J(g2.participants) === '["Dan"]', { s5, g2 });

section('The Shop (31) and Overcontrol RNG codes (34)');
await deny('an Admin makes a Shop item with a built-in id', c('Ann', set('shopDecorations/crown', { name: 'x' })));
await allow('...and one the way the page does', c('Ann', set('shopDecorations/AbCdEfGhIjKlMnOpQrSt', { name: 'x' })));
await c('server', set('rngCodes/GO', { uses: 0, maxUses: 100, reward: {} }));
const use = { path: 'rngCodes/GO', update: {}, transforms: [{ field: 'uses', increment: 1 }] };
await allow('Bob uses a code', c('Bob', use));
await deny('...again', c('Bob', use));
await allow('Cat uses it', c('Cat', use));
check('it was used twice', (await get('server', 'rngCodes/GO')).uses === 2);
process.exit(summary() ? 1 : 0);
