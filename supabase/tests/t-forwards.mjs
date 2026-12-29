// v4.93: forwarded messages (the database writes the card from the message itself) and the Shop's built-in items (what an Admin can
// change), both SQL 026, and gifted subscriptions (sub_gift and code in functions/api/admin). In memory, like
// t-bundles.mjs: no ports, no emulators. SQL_UPTO=25 checks what the page meets until 026 has been run.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, allow, deny, summary } from './harness.mjs';
const db = await makeDb(), J = JSON.stringify, now = () => ({ $t: Date.now() });
const BEFORE = Number(process.env.SQL_UPTO) > 0 && Number(process.env.SQL_UPTO) < 26;
const people = { Owner: { owner: true }, Coo: { coowner: true }, Ann: { op: true }, Bob: { displayName: 'Bobby' }, Cat: {}, Dan: {}, Eve: {} };
for (const [n, x] of Object.entries(people)) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, friends: ['Dan'], ...x }]);
}
const c = (w, ...ws) => as(db, w, 'select public.fx_commit($1::jsonb) r', [J(ws)]);
const get = async (w, p) => { const r = await as(db, w, 'select public.fx_get($1) r', [p]); return r.ok && r.rows[0].r && r.rows[0].r.exists !== false ? r.rows[0].r.data : null; };
const set = (path, d) => ({ path, set: d }), up = (path, d) => ({ path, update: d });
const msg = (who, x = {}) => ({ uid: who, username: who, text: '', ...x });
const send = (who, path, x) => c(who, { path, set: msg(who, x), transforms: [{ field: 'createdAt', serverTime: true }] });
const role = (id, position, ...permissions) => ({ id, position, name: id, permissions });
const base = ['viewChannels', 'sendMessages', 'sendMessagesInThreads', 'createPublicThreads', 'attachFiles', 'embedLinks', 'useExternalStickers', 'createPolls', 'sendVoiceMessages', 'readMessageHistory', 'addReactions'];
await c('server', set('servers/s1', { name: 'Pcs01', ownerId: 'Dan', members: ['Dan', 'Bob', 'Cat', 'Eve'], inviteCode: 'i', createdAt: now(), roles: [{ ...role('everyone', 0, ...base), permsV2: true }], memberRoles: {}, automod: { enabled: true, words: ['pear'], blockLinks: false } }));
await c('server', set('servers/s1/channels/c1', { name: 'general' }), set('servers/s1/channels/v1', { name: 'Lounge', type: 'voice' }),
  set('servers/s1/channels/hid', { name: 'hid', overwrites: { everyone: { deny: ['viewChannels'] } } }), set('servers/s1/channels/nof', { name: 'nof', overwrites: { everyone: { deny: ['attachFiles', 'embedLinks', 'useExternalStickers'] } } }),
  set('servers/s1/threads/t1', { channelId: 'c1', name: 'plans', createdBy: 'Dan', messageCount: 0 }), set('servers/s1/threads/th', { channelId: 'hid', name: 'hidden', createdBy: 'Dan', messageCount: 0 }),
  set('dms/Bob_Cat', { participants: ['Bob', 'Cat'] }), set('dms/Cat_Dan', { participants: ['Cat', 'Dan'] }), set('dms/Bob_Eve', { participants: ['Bob', 'Eve'] }), set('groupDMs/g1', { participants: ['Bob', 'Cat', 'Dan'], name: 'Trio', createdBy: 'Bob' }));
const fwd = (src, x = {}) => ({ forwarded: { from: 'Bobby', uid: 'Bob', where: '#general · Pcs01', text: 'made up', src, ...x } });
const C1 = 'servers/s1/channels/c1/messages/', T1 = 'servers/s1/threads/t1/messages/', D1 = 'dms/Bob_Cat/messages/', D2 = 'dms/Cat_Dan/messages/', G1 = 'groupDMs/g1/messages/', HID = 'servers/s1/channels/hid/messages/';
await allow('Bob writes in the channel', send('Bob', C1 + 'm1', { text: 'the real words' }));
await allow('...in the thread', send('Bob', T1 + 'm1', { text: 'thread words' }));
await allow('...in the DM', send('Bob', D1 + 'm1', { text: 'dm words', attachments: [{ url: 'https://x.test/a.png', type: 'image', name: 'a.png', size: 5, extra: 1 }] }));
await allow('...in the group', send('Bob', G1 + 'm1', { text: 'group words' }));
await allow('...a voice message', send('Bob', D1 + 'voice', { attachments: [{ url: 'https://x.test/v.webm', type: 'audio', name: 'v', size: 9, voice: true, duration: 3.5 }] }));
await allow('...a poll', send('Bob', D1 + 'poll', { poll: { question: 'Tea?', answers: [{ text: 'Yes' }, { text: 'No' }], votes: {} } }));
await allow('...a sticker and a GIF', send('Bob', D1 + 'stick', { sticker: { id: 'q', name: 'Hi', dataUrl: 'data:image/png;base64,AAAA' }, gifUrl: 'https://media.test/x.gif' }));
await c('server', set(HID + 'm1', msg('Dan', { text: 'hidden words', createdAt: now() })), set('servers/s1/threads/th/messages/m1', msg('Dan', { text: 'hidden thread words', createdAt: now() })), set(D2 + 'm1', msg('Dan', { text: 'private to Cat', createdAt: now() })),
  set(C1 + 'dc', { uid: 'discord:77', username: 'Zed', ext: { src: 'discord', id: '77', name: 'Zed on Discord', avatar: '' }, text: 'from discord', createdAt: now() }), set(C1 + 'wh', { uid: 'webhook:w1', username: 'News', ext: { src: 'webhook', id: 'w1', name: 'News Hook', avatar: '' }, text: 'from a hook', createdAt: now() }),
  set(C1 + 'sys', { system: 'join', place: 'server', uid: 'Bob', username: 'Bob', createdAt: now() }), set(C1 + 'purge', { uid: 'bot-sapphire', username: 'Sapphire', purgeResult: { count: 3 }, createdAt: now() }),
  set(C1 + 'gone', msg('Deleted1', { text: 'from a deleted account', createdAt: now() })), set(C1 + 'v1', msg('Bob', { text: 'x', createdAt: now() })), set('servers/s1/channels/v1/messages/m1', msg('Bob', { text: 'in voice', createdAt: now() })),
  set(C1 + 'long', msg('Owner', { text: 'z'.repeat(50000), createdAt: now() })), set(C1 + 'files', msg('Bob', { attachments: Array.from({ length: 14 }, (_, k) => ({ url: 'https://x.test/' + k, type: 'file', name: 'f' + k, size: 1 })), createdAt: now() })),
  set(C1 + 'old1', msg('Eve', { forwarded: { from: 'Bobby', uid: 'Bob', where: '@Bobby', text: 'never said that' }, createdAt: now() })), set(C1 + 'pear', msg('Bob', { text: 'a pear', createdAt: now() })));
section(BEFORE ? 'With the SQL up to 025' : 'With the new SQL');
let n = 0; const fw = async (who, to, src, x = {}) => { const p = to + 'f' + (++n); const r = await send(who, p, { ...fwd(src), ...x }); return { r, p, d: await get('server', p) }; };
if (BEFORE) {
  let a = await fw('Cat', D2, C1 + 'm1'); check('a forward with a path is refused, nothing stored', !a.r.ok && a.r.code === '42501' && !a.d, a.r);
  const p = D2 + 'plain'; const r = await send('Cat', p, { forwarded: { from: 'Bobby', uid: 'Bob', where: 'x', text: 'made up' } }); check('...the old way is accepted', r.ok, r);
} else {   // (up to the gifts: only with 026)
let a;
for (const [k, src, text, where] of [['a channel', C1 + 'm1', 'the real words', '#general · Pcs01'], ['a thread', T1 + 'm1', 'thread words', 'plans · Pcs01'], ['a DM', D1 + 'm1', 'dm words', '@Bobby'], ['a group', G1 + 'm1', 'group words', 'Trio'], ['a voice channel', 'servers/s1/channels/v1/messages/m1', 'in voice', 'Lounge · Pcs01']]) {
  a = await fw('Cat', D2, src);
  check('from ' + k + ': the card shows the real message', a.r.ok && a.d.forwarded.text === text && a.d.forwarded.from === 'Bobby' && a.d.forwarded.uid === 'Bob' && a.d.forwarded.where === where && a.d.forwarded.at.$t > 0 && !('src' in a.d.forwarded), a.r.ok ? a.d.forwarded : a.r);
}
a = await fw('Bob', 'dms/Bob_Eve/messages/', D1 + 'm1'); check('your own from a DM: with whom it was', a.r.ok && a.d.forwarded.from === 'Bobby' && a.d.forwarded.where === '@Cat', a.r.ok ? a.d.forwarded : a.r);
await c('server', set('groupDMs/g2', { participants: ['Bob', 'Cat', 'Dan', 'Eve'], vanished: ['Eve'], createdBy: 'Bob' }), set('groupDMs/g2/messages/m1', msg('Dan', { text: 'no name', createdAt: now() })));
a = await fw('Cat', D2, 'groupDMs/g2/messages/m1'); check('a group without a name: who else is in it', a.r.ok && a.d.forwarded.where === 'Bob, Dan', a.r.ok ? a.d.forwarded : a.r);
for (const [k, to] of [['a channel', C1], ['a thread', T1], ['a group', G1]]) { a = await fw('Cat', to, D1 + 'm1'); check('to ' + k, a.r.ok && a.d.forwarded.text === 'dm words' && J(a.d.forwarded.attachments) === J([{ url: 'https://x.test/a.png', name: 'a.png', size: 5, type: 'image' }]), a.r.ok ? a.d.forwarded : a.r); }
a = await fw('Cat', D2, D1 + 'voice'); check('a voice message', a.r.ok && a.d.forwarded.attachments[0].voice === true && a.d.forwarded.attachments[0].duration === 3.5, a);
a = await fw('Cat', D2, D1 + 'poll'); check('a poll as text', a.r.ok && a.d.forwarded.text === 'Tea?\n- Yes\n- No', a);
a = await fw('Cat', D2, D1 + 'stick'); check('a sticker and a GIF', a.r.ok && a.d.forwarded.sticker.name === 'Hi' && a.d.forwarded.sticker.dataUrl === 'data:image/png;base64,AAAA' && a.d.forwarded.gifUrl === 'https://media.test/x.gif', a);
a = await fw('Cat', D2, C1 + 'dc'); check('from Discord', a.r.ok && a.d.forwarded.from === 'Zed on Discord' && a.d.forwarded.uid === 'discord:77', a);
a = await fw('Cat', D2, C1 + 'wh'); check('from a webhook', a.r.ok && a.d.forwarded.from === 'News Hook', a);
a = await fw('Cat', D2, C1 + 'gone'); check('from a deleted account', a.r.ok && a.d.forwarded.from === 'Deleted1', a);
a = await fw('Cat', D2, C1 + 'long'); check('a very long one is cut at 10,000', a.r.ok && a.d.forwarded.text.length === 10000, a.r);
a = await fw('Cat', D2, C1 + 'files'); check('14 files: the first 10', a.r.ok && a.d.forwarded.attachments.length === 10 && a.d.forwarded.attachments[9].name === 'f9', a.r);
section('Refused');
const said = new Set();
for (const [who, k, src, code] of [['Cat', 'a hidden channel', HID + 'm1', 'P0001'], ['Cat', 'a hidden thread', 'servers/s1/threads/th/messages/m1', 'P0001'], ['Bob', 'someone else\'s DM', D2 + 'm1', 'P0001'], ['Cat', 'no such message', C1 + 'nope', 'P0001'], ['Cat', 'a system message', C1 + 'sys', 'P0001'], ['Cat', 'a purge note', C1 + 'purge', 'P0001'],
  ['Cat', 'something that isn\'t a message', 'users/Bob', 'P0001'], ['Cat', 'a path with odd parts', 'dms//messages/x', 'P0001'], ['Cat', 'its own path', D2 + 'self', 'P0001'], ['Cat', 'a number', 5, 'P0001'], ['Cat', 'no path', undefined, 'P0001']]) {
  const p = k === 'its own path' ? D2 + 'self' : (who === 'Bob' ? D1 : D2) + 'r' + (++n); const r = await send(who, p, fwd(src)); check(k, !r.ok && r.code === code && !(await get('server', p)), r); if (code === 'P0001') said.add(r.error);
}
check('...always with the same sentence, except without a path (a page from before v4.93)', J([...said]) === J(['That message can\'t be forwarded any more.', 'Reload Frixion to forward messages.']), [...said]);
a = await fw('Cat', 'servers/s1/channels/nof/messages/', D1 + 'm1'); check('a file into a channel without Attach Files', !a.r.ok && a.r.code === '42501', a.r);
a = await fw('Cat', C1, C1 + 'pear'); check('a word AutoMod blocks', !a.r.ok && a.r.code === '42501', a.r);
{ const p = D2 + 'e1'; await send('Cat', p, { ...fwd(C1 + 'm1'), text: 'note' });
  await deny('the card is changed afterwards', c('Cat', up(p, { 'forwarded.text': 'changed' }))); await deny('...or taken away', c('Cat', up(p, { forwarded: null }))); await deny('a card is added to an old message', c('Cat', up(D1 + 'none', { forwarded: { text: 'x' } })));
  await allow('the note is edited', c('Cat', up(p, { text: 'new note', edited: true }))); check('...the card stays', (await get('server', p)).forwarded.text === 'the real words');
  await allow('a reaction', c('Dan', up(p, { reactions: { x: ['Dan'] }, lastReaction: { by: 'Dan', e: 'x' } }))).catch(() => {}); }
{ const p = D1 + 'mine'; await send('Cat', p, { text: 'plain' }); await deny('a card is added to an own message', c('Cat', up(p, { forwarded: { text: 'x', from: 'Bob', uid: 'Bob', at: now() } }))); }
section('Forwards of forwards');
a = await fw('Cat', D2, C1 + 'm1'); const pure = a.p, card = J(a.d.forwarded);
a = await fw('Dan', G1, pure); check('passed on as it is: the same card', a.r.ok && J(a.d.forwarded) === card, a.r.ok ? a.d.forwarded : a.r);
const noted = D2 + 'noted'; await send('Cat', noted, { ...fwd(C1 + 'm1'), text: 'look' });
a = await fw('Dan', G1, noted); check('with a note: from who wrote the note', a.r.ok && a.d.forwarded.from === 'Cat' && a.d.forwarded.text === 'look\n[Forwarded from Bobby]: the real words', a.r.ok ? a.d.forwarded : a.r);
a = await fw('Cat', D2, C1 + 'old1'); check('a card from before: only as text of who sent it', a.r.ok && a.d.forwarded.from === 'Eve' && a.d.forwarded.text === '[Forwarded from Bobby]: never said that', a.r.ok ? a.d.forwarded : a.r);
section('In one batch');
{ const X = C1 + 'fake'; const r = await c('Cat', { path: X, set: { uid: 'Bob', username: 'Bob', text: 'never said' }, transforms: [{ field: 'createdAt', serverTime: true }] }, { path: D2 + 'b1', set: { ...msg('Cat'), ...fwd(X) }, transforms: [{ field: 'createdAt', serverTime: true }] }, { path: X, delete: true });
  check('a made-up original in the same save', !r.ok && !(await get('server', D2 + 'b1')), r);
  const r2 = await c('Cat', { path: D1 + 'fake', set: { uid: 'Bob', username: 'Bob', text: 'never said' }, transforms: [{ field: 'createdAt', serverTime: true }] }, { path: D2 + 'b2', set: { ...msg('Cat'), ...fwd(D1 + 'fake') }, transforms: [{ field: 'createdAt', serverTime: true }] });
  check('...in a DM', !r2.ok, r2);
  await c('server', set(HID + 'veryold', msg('Dan', { text: 'old hidden', createdAt: { $t: Date.now() - 400 * 864e5 } })));
  const r3 = await c('Cat', { path: D2 + 'b3', set: { ...msg('Cat'), ...fwd(HID + 'veryold') }, transforms: [{ field: 'createdAt', serverTime: true }] }, { path: HID + 'veryold', delete: true });
  check('a hidden one that the same save deletes', !r3.ok, r3); }
section('Staff, the server');
a = await fw('Ann', D1, C1 + 'm1'); check('(an Admin can\'t write in a DM of others)', !a.r.ok, a.r);
await allow('the server writes what it wants', c('server', set(D1 + 'srv', msg('Bob', { forwarded: { text: 'x' }, createdAt: now() }))));

const DOC = 'config/shopOverrides', merge = (path, d) => ({ path, set: d, merge: true });
const edit = (who, key, d) => c(who, merge(DOC, { [key]: d }));
// a field or a whole entry taken away, as the page's FieldValue.delete() does it
const cut = (who, key, ...fields) => c(who, { path: DOC, merge: true, set: fields.length ? { [key]: {} } : {}, transforms: fields.length ? fields.map(f => ({ field: [key, f], delete: true })) : [{ field: [key], delete: true }] });
const TEXT = { name: 'New name', desc: 'New words', price: 500, featured: true, font: null };

section('The Shop\'s built-in items (config/shopOverrides)');
await deny('a player changes a price', edit('Bob', 'themes__midnight', TEXT));
await allow('an Admin makes the first change (the document isn\'t there yet)', edit('Ann', 'music__pure-vessel', TEXT));
for (const k of ['decorations__crown', 'themes__midnight', 'banners__sunset', 'nameplates__gold', 'profile_effects__snow', 'profile_frames__gold'])
  await allow('an Admin changes name, description, price, Featured, font and section: ' + k.split('__')[0], edit('Ann', k, { ...TEXT, section: 'Classic' }));
const FILES = { src: 'https://x.test/a.mp3', banner: 'https://x.test/a.png', bannerPos: '50% 30%', cutscenes: [{ src: 'https://x.test/a.mp4', label: 'A' }], disabled: true };
for (const [k, v] of Object.entries(FILES)) {
  await deny(`an Admin changes a built-in song's ${k}`, edit('Ann', 'music__pure-vessel', { ...TEXT, [k]: v }));
  await deny('...or a theme\'s', edit('Ann', 'themes__midnight', { [k]: v }));
}
await deny('...or a new entry that starts with one', edit('Ann', 'music__equinox', { ...TEXT, src: FILES.src }));
await deny('...or something that isn\'t an item', c('Ann', merge(DOC, { music__equinox: 'x' })));
for (const k of ['badges__star', 'fonts__pixel', 'titles__ttl_stareater', 'avatar__av_shadowedface', 'pings__x', 'nothing', '__proto__'])
  await deny('an Admin changes something the editor doesn\'t have: ' + k, edit('Ann', k, { price: 0 }));
check('nothing of that is stored', !Object.values(await get('server', DOC)).some(v => Object.keys(v).some(f => f in FILES)) && Object.keys(await get('server', DOC)).length === 7, await get('server', DOC));
await allow('a Co-Owner replaces a song\'s files', edit('Coo', 'music__pure-vessel', { ...TEXT, src: FILES.src, banner: FILES.banner, bannerPos: null }));
await allow('the Owner too, and hides one', edit('Owner', 'music__equinox', FILES));
await allow('an Admin still changes the name and price of that song', edit('Ann', 'music__pure-vessel', { ...TEXT, name: 'Renamed', price: 900 }));
let d = (await get('server', DOC))['music__pure-vessel'];
check('...and its files stay', d.name === 'Renamed' && d.price === 900 && d.src === FILES.src && d.banner === FILES.banner, d);
section('Reset');
await deny('an Admin resets all of a song with new files', cut('Ann', 'music__pure-vessel'));
await deny('...or takes only its new file away', cut('Ann', 'music__pure-vessel', 'src'));
await allow('an Admin resets what Admins change', cut('Ann', 'music__pure-vessel', ...Object.keys(TEXT)));
d = (await get('server', DOC))['music__pure-vessel'];
check('...and its files stay', J(Object.keys(d).sort()) === J(['banner', 'bannerPos', 'src']), d);
await allow('an Admin resets an item without files', cut('Ann', 'themes__midnight'));
await deny('an Admin deletes the whole list', c('Ann', { path: DOC, delete: true }));
await deny('...or saves it without the rest', c('Ann', { path: DOC, set: { themes__midnight: TEXT } }));
await allow('a Co-Owner puts the original banner back', cut('Coo', 'music__pure-vessel', 'banner', 'bannerPos'));
await allow('...and resets a song', cut('Coo', 'music__pure-vessel'));
await allow('the Owner resets one', cut('Owner', 'music__equinox'));
check('...and nothing of either is left', !Object.keys(await get('server', DOC)).some(k => k.startsWith('music__')), await get('server', DOC));

section('New songs (config/customMusic)');
const song = (who, id) => c(who, merge('config/customMusic', { [id]: { name: 'Song', desc: 'D', price: 10, featured: false, src: FILES.src, cutscenes: [], createdBy: who, createdAt: Date.now() } }));
await deny('an Admin adds one with a built-in song\'s id', song('Ann', 'equinox'));
await allow('an Admin adds one from the page', song('Ann', 'cm-' + Date.now().toString(36) + 'ab1z'));
await deny('...then one with a built-in id', song('Ann', 'pure-vessel'));
await c('server', merge('config/customMusic', { oldsong: { name: 'Old', price: 5, src: FILES.src, createdBy: 'Ann' } }));
await allow('an Admin renames a song from long ago', c('Ann', merge('config/customMusic', { oldsong: { name: 'Older' } })));
await allow('a Co-Owner adds one', song('Coo', 'cm-coo12345'));

section('Things staff make need an id like the page gives them');
const id20 = 'Abc123Abc123Abc123xy';
for (const who of ['Ann', 'Coo']) {
  await deny(`${who}: a Shop badge with the id of a title`, c(who, { path: 'shopBadges/ttl_stareater', set: { name: 'x', price: 0, createdBy: who } }));
  await deny(`${who}: a garden seed in place of a built-in one`, c(who, { path: 'gardenSeeds/carrot', set: { id: 'carrot', name: 'x', sell: 1e9, createdBy: who } }));
}
await allow('a Shop badge with an id from .add()', c('Ann', { path: 'shopBadges/' + id20, set: { name: 'x', price: 5, createdBy: 'Ann' } }));
for (const k of ['gardenSeeds', 'gardenSprinklers', 'gardenPets']) await allow('one for Grow a Garden from the page: ' + k, c('Ann', { path: `${k}/c_${Date.now().toString(36)}a1b`, set: { name: 'x', ic: 'x', createdBy: 'Ann' } }));
await c('server', { path: 'gardenPets/oldpet', set: { id: 'oldpet', name: 'Old', createdBy: 'Ann' } });
await allow('one that is there already can still be changed', c('Ann', { path: 'gardenPets/oldpet', set: { id: 'oldpet', name: 'Older', createdBy: 'Ann' } }));
await allow('the server writes what it wants', c('server', merge(DOC, { badges__star: { price: 1 }, music__equinox: { src: FILES.src }, odd: { x: 1 } })));
section('What is stored already');
await allow('an entry like that doesn\'t get in the way: an Admin saves another item', edit('Ann', 'banners__sunset', { ...TEXT, price: 3 }));
await allow('...and the price of a song with other files', edit('Ann', 'music__equinox', TEXT));
await deny('...but not that entry', edit('Ann', 'odd', { x: 2 }));
d = await get('server', DOC); check('all of it is still there', d.odd.x === 1 && d.badges__star.price === 1 && d.music__equinox.src === FILES.src && d.music__equinox.price === 500 && d.banners__sunset.price === 3, d);
section('An Admin\'s own things, as before');
await allow('a new theme', c('Ann', { path: 'shopThemes/' + id20, set: { name: 'T', desc: 'D', price: 5, bg: ['#111111', '#222222', '#333333'], accent: '#5865f2', accent2: '#5865f2', createdBy: 'Ann' } }));
await allow('...its price', c('Ann', up('shopThemes/' + id20, { price: 6, section: 'Classic' })));
await allow('a bundle', c('Ann', merge('config/shopBundles', { b1: { name: 'B', items: [{ cat: 'themes', id: 'midnight' }], price: 9, createdBy: 'Ann' } })));
await allow('...its price', c('Ann', merge('config/shopBundles', { b1: { price: 8 } })));
}

// ---------- gifted Premium: the route, called right here ----------
const SB = 'http://supabase.test';
let chain = Promise.resolve();
const locked = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const statusFor = code => (code === '42501' ? 403 : code === '23505' || code === '23503' ? 409 : code === 'P0001' ? 400 : /^(P0|XX)/.test(code) ? 500 : 400);
const rpcHere = (name, args) => locked(async () => {
  const keys = Object.keys(args || {}), r = await as(db, 'server', `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})::text as r`,
    keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
  return r.ok ? { status: 200, text: r.rows[0].r == null ? 'null' : r.rows[0].r } : { status: statusFor(r.code || 'XX000'), text: JSON.stringify({ code: r.code || 'XX000', message: r.error }) };
});
globalThis.fetch = async (url, init) => {
  const u = String(url), pre = SB + '/rest/v1/rpc/';
  if (!u.startsWith(pre)) throw new Error('this test has no network: ' + u);
  const out = await rpcHere(u.slice(pre.length), init && init.body ? JSON.parse(init.body) : {});
  return new Response(out.text, { status: out.status, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await rpcHere(name, args); if (r.status !== 200) throw new Error(name + ': ' + r.text); return JSON.parse(r.text); };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const doc = async path => { const g = await rpc('fx_get', { path }); return g.exists ? g.data : null; };
const { onRequest } = await import(pathToFileURL(fileURLToPath(new URL('../../', import.meta.url)) + 'functions/api/admin/[[path]].js').href);
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-key', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1' };
async function call(route, body) {
  const res = await onRequest({ request: new Request('https://frixion.test/api/admin/' + route, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
// (the emulator's kind of sign-in token: not signed, only read)
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function person(name, extra = {}) {
  await put(`users/${name}`, { username: name, authUid: uidOf(name), avatarColor: '#5865f2', op: false, orbs: 5000, friends: [], banned: false, createdAt: { $t: Date.now() - 864e6 }, ...extra });
  await put(`accounts/${uidOf(name)}`, { username: name, at: Date.now() });
  const t = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: t, exp: t + 3600 })}.x`;
}
const DAY = 864e5, near = (a, b) => Math.abs(a - b) < 60000, CODE = /^FRX-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const cardOf = async name => (await as(db, 'server', "select id, data from public.referral_codes where data->>'owner' = $1 and data->>'isMain' = 'true'", [name])).rows[0];
const rich = async (name, units, extra) => { const t = await person(name, extra); await call('bank', { token: t, action: 'summary' }); const c = await cardOf(name); await put('referralCodes/' + c.id, { ...c.data, gubbyUnits: String(units) }); return t; };
const units = async name => (await cardOf(name)).data.gubbyUnits, gift = (token, to, plan) => call('bank', { token, action: 'sub_gift', to, plan });
const PRICE = { go: 3800000000n, plus: 15300000000n, pro: 38300000000n, ultra: 76500000000n, max: 153100000000n };

section('Gifting a subscription');
const HAVE = 10n ** 12n, ivy = await rich('Ivy', HAVE), max = await person('Max');
let left = HAVE, x;
for (const [plan, price] of Object.entries(PRICE)) {
  const name = 'To' + plan, t = await person(name);
  x = await gift(ivy, name, plan); left -= price;
  check(`${plan}: a code, and exactly its price is taken`, x.status === 200 && x.ok && CODE.test(x.code) && x.plan === plan && await units('Ivy') === String(left) && x.balanceUnits === String(left), x);
  const g = await doc('referralCodes/subgift_' + x.code);
  check('...only the server knows what it is for', g && g.plan === plan && g.days === 30 && !(await doc('redeemCodes/' + x.code)), g);
  const r = await call('code', { token: t, code: ` ${x.code.toLowerCase()} ` }), u = await doc('users/' + name);
  check('...redeemed: a month of it, without renewing by itself', r.ok && r.type === 'sub' && r.subPlan === plan && u.subPlan === plan && near(u.subUntil, Date.now() + 30 * DAY) && u.subAutoRenew === false && (plan === 'go' ? u.premiumUntil === null : u.premiumUntil === u.subUntil), [r, u]);
  check('...once', (await call('code', { token: t, code: x.code })).status === 404 && (await call('code', { token: max, code: x.code })).status === 404 && !(await doc('referralCodes/subgift_' + x.code)));
}
check('five gifts count for the badge, no Orbs are taken', (await doc('users/Ivy')).stats.giftsGiven === 5 && (await doc('users/Ivy')).orbs === 5000);
const h = (await doc('referralCodes/gubby_user_Ivy')).history;
check('the Bank lists them', h.length === 5 && h[0].kind === 'sub_gift' && h[0].title === 'Gifted Frixion Max to Tomax (1 month)' && h[0].amount === '-0.00001531', h[0]);
await deny('nobody can read what a code is for', as(db, 'Ivy', 'select * from public.referral_codes'));
await deny('...or make one', as(db, 'Ivy', 'select public.fx_commit($1::jsonb) r', [JSON.stringify([{ path: 'referralCodes/subgift_FRX-AAAA-AAAA', set: { plan: 'max', days: 9999 } }])]));

section('...on top of a plan');
const withPlan = async (name, plan, days, renew) => person(name, { subPlan: plan, subUntil: Date.now() + days * DAY, premiumUntil: Date.now() + days * DAY, subAutoRenew: renew, subMigrated: true });
const take = async (t, plan) => call('code', { token: t, code: (await gift(ivy, 'Max', plan)).code });
await put('referralCodes/' + (await cardOf('Ivy')).id, { ...(await cardOf('Ivy')).data, gubbyUnits: String(HAVE) });
let u; const ratio = (a, b) => Number(PRICE[a]) / Number(PRICE[b]);
await take(await withPlan('Same', 'pro', 10, true), 'pro'); u = await doc('users/Same');
check('the same plan: 30 days more, it still renews', u.subPlan === 'pro' && near(u.subUntil, Date.now() + 40 * DAY) && u.subAutoRenew === true, u);
x = await take(await withPlan('Higher', 'max', 10, true), 'plus'); u = await doc('users/Higher');
check('a higher one stays and gets the gift\'s worth', u.subPlan === 'max' && near(u.subUntil, Date.now() + (10 + 30 * ratio('plus', 'max')) * DAY) && u.subAutoRenew === true && x.gift === 'Frixion Plus' && x.plan === 'Frixion Max' && near(x.addedMs, 30 * ratio('plus', 'max') * DAY), [u, x]);
await take(await withPlan('Lower', 'go', 10, true), 'ultra'); u = await doc('users/Lower');
check('a lower one turns into time of the gift, and stops renewing', u.subPlan === 'ultra' && near(u.subUntil, Date.now() + (30 + 10 * ratio('go', 'ultra')) * DAY) && u.subAutoRenew === false, u);
await take(await withPlan('Over', 'max', -3, true), 'go'); u = await doc('users/Over');
check('one that has run out counts as none', u.subPlan === 'go' && near(u.subUntil, Date.now() + 30 * DAY) && u.premiumUntil === null, u);

section('...refused, and nothing taken');
const before = await units('Ivy'), poor = await rich('Poor', PRICE.go - 1n);
const no = async (what, status, p) => { const r = await p; check(what, r.status === status && !r.code && await units('Ivy') === before, r); };
await no('to yourself', 400, gift(ivy, 'Ivy', 'go')); await no('to nobody', 404, gift(ivy, 'Nobody1', 'go')); await no('a path as a name', 400, gift(ivy, 'Max/meta/x', 'go'));
await no('a plan that doesn\'t exist', 400, gift(ivy, 'Max', 'premium')); await no('...or a word every object has', 400, gift(ivy, 'Max', 'constructor'));
await no('one unit short', 402, gift(poor, 'Max', 'go')); check('...the balance is as before', await units('Poor') === String(PRICE.go - 1n));
await person('Jailed', { banned: true, bannedUntil: null }); await no('a banned account', 403, gift(ivy, 'Jailed', 'go'));
await person('Gone', { terminated: true }); await no('a deleted account', 404, gift(ivy, 'Gone', 'go'));
await person('Blocks'); await put('users/Blocks/meta/blocks', { list: ['Ivy'] }); await no('somebody who blocked you', 403, gift(ivy, 'Blocks', 'go'));
await no('banned', 403, gift(await person('Bad', { banned: true }), 'Max', 'go'));
await no('a bricked account', 402, gift(await rich('Brick', HAVE, { bankBricked: true }), 'Max', 'go'));
await no('without a sign-in', (await gift('nonsense', 'Max', 'go')).status, gift('nonsense', 'Max', 'go'));
x = await call('code', { token: ivy, gift: true });
check('a page from before today is told to reload', x.status === 409 && x.error === 'Reload Frixion to gift a subscription.', x);

section('...when an answer got lost');
const lost = await rich('Lost', PRICE.go * 3n), word = 'a1b2c3d4e5f6a7b8', ask = (once, plan = 'go', to = 'Max') => call('bank', { token: lost, action: 'sub_gift', to, plan, once });
const l1 = await ask(word), l2 = await ask(word);
check('the same word again: the same code, paid once', l1.ok && l2.ok && l1.code === l2.code && await units('Lost') === String(PRICE.go * 2n) && l2.balanceUnits === String(PRICE.go * 2n), [l1, l2]);
const l3 = await Promise.all([ask('b' + word), ask('b' + word)]);
check('...also at the same moment', l3[0].code === l3[1].code && l3[0].code !== l1.code && await units('Lost') === String(PRICE.go), l3);
await ask(word, 'go', 'Uno0'); const l4 = await ask(word, 'go', 'Togo');
check('...another word or another person is another gift', l4.ok && l4.code !== l1.code && await units('Lost') === '0', l4);
check('...somebody else with the word gets nothing', (await call('bank', { token: poor, action: 'sub_gift', to: 'Max', plan: 'go', once: word })).status === 402);

section('...at the same moment');
const once = await rich('Once', PRICE.max), two = await Promise.all([gift(once, 'Max', 'max'), gift(once, 'Max', 'max')]);
check('two gifts with money for one: one', two.filter(y => y.ok).length === 1 && await units('Once') === '0', two);
const c2 = two.find(y => y.ok).code, both = await Promise.all([call('code', { token: await person('Uno'), code: c2 }), call('code', { token: await person('Duo'), code: c2 })]);
check('two people with one code: one', both.filter(y => y.ok).length === 1, both);

section('Codes from staff, as before');
await put('redeemCodes/PLUSWEEK', { code: 'PLUSWEEK', type: 'premium', value: 7, maxUses: 2, uses: 0, usedBy: [], redeemedBy: null, plan: 'max', days: 900 });
x = await call('code', { token: max, code: 'PLUSWEEK' }); u = await doc('users/Max');
check('7 days of Plus, whatever else stands in it', x.ok && x.type === 'premium' && u.subPlan === 'plus' && near(u.subUntil, Date.now() + 7 * DAY), [x, u]);
check('...once for each account', (await call('code', { token: max, code: 'PLUSWEEK' })).status === 409);
await put('redeemCodes/FRX-ABCD-EFGH', { code: 'FRX-ABCD-EFGH', type: 'premium', value: 30, maxUses: 1, uses: 0, usedBy: [], redeemedBy: null, bought: true, gifted: true });
x = await call('code', { token: max, code: 'FRX-ABCD-EFGH' });
check('a Premium gift from before still works: 30 days of Plus', x.ok && near((await doc('users/Max')).subUntil, Date.now() + 37 * DAY), x);
x = await call('code', { token: max, code: 'nope' }); check('an unknown code', x.status === 404 && x.error === 'That code is invalid.', x);
process.exit(summary() ? 1 : 0);
