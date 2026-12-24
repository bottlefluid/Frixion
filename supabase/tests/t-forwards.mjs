// v4.93: forwarded messages (the database writes the card from the message itself) and the Shop's built-in items (what an Admin can
// change), both SQL 026, and gifted Premium from players with infinite Orbs (giftCode in functions/api/admin). In memory, like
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
const codes = async () => (await as(db, 'server', 'select id, data from public.redeem_codes order by id')).rows;
const COUNT = 'referralCodes/premium_gifts_Ivy';

section('Gifted Premium with infinite Orbs');
const ivy = await person('Ivy', { infOrbs: true }), max = await person('Max');
let x = await call('code', { token: ivy, gift: true });
const all = await codes(), first = (all[0] && all[0].data) || {};
check('a code is made', x.status === 200 && x.ok && /^FRX-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(x.code) && x.days === 30 && x.left === 9, x);
check('...for 30 days, to use once, like the ones people buy', all.length === 1 && all[0].id === x.code && first.code === x.code && first.type === 'premium' && first.value === 30 && first.maxUses === 1 && first.uses === 0
  && first.createdBy === 'Ivy' && first.bought === true && first.gifted === true && Array.isArray(first.usedBy) && !first.usedBy.length && first.redeemedBy === null && first.redeemedAt === null && first.createdAt.$t > 0, all);
const u = await doc('users/Ivy');
check('...and nothing changes on the profile', u.orbs === 5000 && !u.stats, u);
await deny('nobody can read the count', as(db, 'Ivy', 'select * from public.referral_codes'));
await deny('...or set it back', as(db, 'Ivy', 'select public.fx_commit($1::jsonb) r', [JSON.stringify([{ path: COUNT, set: { n: 0 } }])]));
let r = await call('code', { token: max, code: x.code });
check('someone else redeems it: Premium for 30 days', r.ok && r.type === 'premium' && Math.abs(r.premiumUntil - Date.now() - 30 * 864e5) < 60000 && (await doc('users/Max')).subPlan === 'plus', r);
r = await call('code', { token: await person('Kim'), code: x.code });
check('...and nobody after that', r.status === 404 || r.status === 409, r);

section('...10 a day');
const two = await Promise.all([call('code', { token: ivy, gift: true }), call('code', { token: ivy, gift: true })]);
check('two at the same moment: two codes, both counted', two.every(y => y.ok) && two[0].code !== two[1].code && (await doc(COUNT)).n === 3, two);
for (let i = 0; i < 7; i++) x = await call('code', { token: ivy, gift: true });
check('the tenth', x.ok && x.left === 0, x);
const before = (await codes()).length;
x = await call('code', { token: ivy, gift: true });
check('not an eleventh', x.status === 429 && x.error === 'You\'ve gifted Premium 10 times today. Resets at midnight UTC.' && (await codes()).length === before, x);
await put(COUNT, { ...(await doc(COUNT)), day: '2026-01-01' });
x = await call('code', { token: ivy, gift: true });
check('the next day it starts again', x.ok && x.left === 9, x);

section('...and everybody else');
const made = (await codes()).length;
x = await call('code', { token: max, gift: true });
check('without infinite Orbs: refused, nothing made, nothing taken', x.status === 403 && (await codes()).length === made && (await doc('users/Max')).orbs === 5000, x);
x = await call('code', { token: await person('Bad', { infOrbs: true, banned: true }), gift: true });
check('banned: refused', x.status === 403, x);
x = await call('code', { token: await person('Brick', { infOrbs: true, bankBricked: true }), gift: true });
check('a bricked account: refused, like redeeming', x.status === 402 && x.bricked === true, x);
x = await call('code', { token: ivy, gift: 'yes', code: 'nope' });
check('anything but gift: true redeems a code, as before', x.status === 404 && x.error === 'That code is invalid.', x);
x = await call('code', { token: 'nonsense', gift: true });
check('without a sign-in: refused', x.status === 401 || x.status === 403, x);
check('no more codes than allowed', (await codes()).length === made);
process.exit(summary() ? 1 : 0);
