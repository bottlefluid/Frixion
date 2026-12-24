// v4.93 in the page: forwarded messages (the database writes the card), gifted Premium with infinite Orbs, and what an Admin's Reset
// puts back on a built-in Shop item. Also runs with the SQL up to 025 (SQL_UPTO=25), where a forward goes the way it did before.
const { check, until, doc, put, patch, sql } = T;
const hideModals = () => document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const NEW_SQL = (await sql("select 1 as x from pg_trigger where tgname = 'rules_fwd' limit 1")).length > 0;
const newest = async (table, where) => { const r = (await sql(`select id, data from public.${table} where ${where} and data ? 'forwarded' order by created_at desc limit 1`))[0]; return r ? (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) : null; };
const inGeneral = () => newest('channel_messages', "server_id = 'pcs01' and channel_id = 'general' and data->>'uid' = 'Tester'");
const inAir = () => newest('dm_messages', "conv_id = 'Air_Tester' and data->>'uid' = 'Tester'");
const sendTo = async (key, note = '') => {
  $('forward-note').value = note;
  const at = () => $('forward-targets').querySelector(`[data-fwd-send="${key}"]`);
  await (await until(at, 8000)).onclick();
  return at().textContent;
};
const forwardTo = async (mid, key, note) => { await openForwardModal(mid); const said = await sendTo(key, note); closeModal('forward-modal'); return said === 'Sent'; };
// a card without the time it was sent, in one order
const plain = f => JSON.stringify(f && Object.keys(f).filter(k => k !== 'at').sort().map(k => [k, k === 'attachments' ? f[k].map(a => Object.keys(a).sort().map(x => [x, a[x]])) : k === 'sticker' ? [f[k].name, f[k].dataUrl] : f[k]]));

// ---------- 1. Forwarding ----------
check('Tester logs in', await T.login('Tester'));
await until(() => (window.__myDMs || []).some(d => d.id === 'Sumi_Tester') && (window.__myDMs || []).some(d => d.id === 'Air_Tester') && (window.__myServers || []).some(s => s.id === 'pcs01'), 8000);
hideModals();
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const CDN = 'https://res.cloudinary.com/a97nqv9w/', KINDS = {
  text: { text: 'the real words' },
  files: { text: 'two files', attachments: [{ url: CDN + 'image/upload/v1/a.png', type: 'image', name: 'a.png', size: 5 }, { url: CDN + 'raw/upload/v1/b.zip', type: 'file', name: 'b.zip', size: 9 }] },
  voice: { text: '', attachments: [{ url: CDN + 'video/upload/v1/v.webm', type: 'audio', name: 'voice.webm', size: 9, voice: true, duration: 3 }] },
  gif: { text: '', gifUrl: 'https://media.tenor.com/x/x.gif' },
  sticker: { text: '', sticker: { id: 's', name: 'Hi', dataUrl: PIXEL } },
  poll: { text: '', poll: { question: 'Tea?', answers: [{ text: 'Yes' }, { text: 'No' }], votes: {} } },
};
let k = 0;
for (const [id, x] of Object.entries({ ...KINDS, gone: { text: 'soon gone' } })) await put('dms/Sumi_Tester/messages/fw' + id, { uid: 'Sumi', username: 'Sumi', ...x, createdAt: { $t: Date.now() - 30000 + 100 * ++k } });
await selectDM('Sumi_Tester', 'Sumi');
await until(() => currentView === 'dm' && currentDMId === 'Sumi_Tester' && lastRawMessages.some(m => m.id === 'fwgone'), 8000);
for (const id of Object.keys(KINDS)) {
  const seen = buildForwardSnapshot(lastRawMessages.find(m => m.id === 'fw' + id)), sent = await forwardTo('fw' + id, 'dm:Air_Tester'), f = ((await inAir()) || {}).forwarded;
  check(`a message with ${id}: sent, and the card is the one the window showed`, sent && plain(f) === plain(seen) && f.from === 'Sumi' && f.where === '@Sumi' && !('src' in f), { f, seen });
}
await openForwardModal('fwtext');
check('the window shows the card', $('forward-preview').textContent.includes('the real words') && $('forward-preview').textContent.includes('· @Sumi'), $('forward-preview').textContent);
const both = [await sendTo('ch:pcs01:general', 'look'), await sendTo('dm:Air_Tester')];
closeModal('forward-modal');
const was = (await doc('dms/Sumi_Tester/messages/fwtext')).createdAt.$t, inChannel = await inGeneral();
check('to a channel and to a DM without closing it, with a note for the first', both.join() === 'Sent,Sent' && inChannel.text === 'look' && plain(inChannel.forwarded) === plain((await inAir()).forwarded), { both, inChannel });
check(NEW_SQL ? '...the card also has the time it was sent' : '...the card is what it was', NEW_SQL ? inChannel.forwarded.at.$t === was : !('at' in inChannel.forwarded), inChannel.forwarded);
await forwardTo('fwtext', 'ch:pcs01:general');   // (one without a note, to pass on)
await selectServer(window.__myServers.find(s => s.id === 'pcs01'));
await until(() => currentServerId === 'pcs01' && lastChannelsList.some(c => c.id === 'general'), 6000);
selectChannel(lastChannelsList.find(c => c.id === 'general'));
const pure = await until(() => lastRawMessages.find(m => m.forwarded && m.forwarded.text === 'the real words' && !m.text), 8000);
const card = await until(() => [...document.querySelectorAll('.msg-forwarded')].find(c => c.textContent.includes('the real words')), 8000), head = card.querySelector('.msg-fwd-head');
check('the card in the channel looks as it did', head.textContent.replace(/\s+/g, ' ').trim() === 'ForwardedSumi · @Sumi' && head.title === (NEW_SQL ? `Sent ${dayStr(new Date(was))} at ${timeStr(new Date(was))}` : ''), [head.textContent, head.title]);
check('a forward is passed on: the same card', await forwardTo(pure.id, 'dm:Air_Tester') && plain((await inAir()).forwarded) === plain(pure.forwarded), (await inAir()).forwarded);
const noted = lastRawMessages.find(m => m.forwarded && m.text === 'look');
check('...with a note: from who wrote the note', await forwardTo(noted.id, 'dm:Air_Tester') && (await inAir()).forwarded.text === 'look\n[Forwarded from Sumi]: the real words' && (await inAir()).forwarded.from === displayNameOf(myProfile) && (await inAir()).forwarded.where === currentPlaceLabel(), (await inAir()).forwarded);
if (NEW_SQL) {
  await selectDM('Sumi_Tester', 'Sumi');
  await until(() => currentDMId === 'Sumi_Tester' && lastRawMessages.some(m => m.id === 'fwgone'), 8000);
  await openForwardModal('fwgone');   // deleted while the window is open
  await sql("delete from public.dm_messages where conv_id = 'Sumi_Tester' and id = 'fwgone'");
  T.errorToasts.splice(0);
  const said = await sendTo('dm:Air_Tester');
  check('a message that was deleted meanwhile: it says so, and nothing is stored', said === 'Send' && T.errorToasts.join() === 'That message can\'t be forwarded any more.' && (await inAir()).forwarded.text !== 'soon gone', [said, ...T.errorToasts]);
  T.errorToasts.splice(0);
  closeModal('forward-modal');
  const old = await db.collection('dms').doc('Air_Tester').collection('messages').add({ text: '', forwarded: { from: 'Sumi', uid: 'Sumi', where: '@Sumi', text: 'the real words' }, uid: 'Tester', username: 'Tester', createdAt: FieldValue.serverTimestamp() }).then(() => null, e => e.message);
  check('a page from before v4.93 is told to reload', old === 'Reload Frixion to forward messages.', old);
}

// ---------- 2. Gifted Premium with infinite Orbs ----------
const TEN = 'With infinite Orbs you can gift it 10 times a day.';
openGiftModal('Nova');
check('staff see nothing about a limit', $('gift-modal-desc').textContent === 'Send Frixion Premium to Nova.', $('gift-modal-desc').textContent);
hideModals();
await patch('users/Sumi', { infOrbs: true, op: false, coowner: false });
check('Sumi logs in', await T.login('Sumi'));
await until(() => myProfile && myProfile.infOrbs === true && platformRank(myProfile) === 0, 6000);
hideModals();
const orbs = (await doc('users/Sumi')).orbs, gift = async () => { const go = $('confirm-gift-premium').onclick(); await go; await T.confirm(); };
await openProfileModal('Nova');
(await until(() => $('profile-gifts-btn'), 6000)).click();
(await until(() => document.getElementById('profile-gift-btn'), 4000)).click();
check('Gift Premium on a profile: the window says how often', !!(await until(() => !$('gift-modal').classList.contains('hidden'), 4000)) && $('gift-modal-desc').textContent === 'Send Frixion Premium to Nova. ' + TEN, $('gift-modal-desc').textContent);
await gift();
const dm = await until(async () => (await sql("select data->>'text' as t from public.dm_messages where data->>'uid' = 'Sumi' and data->>'text' like 'Gifted Frixion Premium.%'"))[0], 8000);
const code = dm && (/FRX-[A-Z2-9]{4}-[A-Z2-9]{4}$/.exec(dm.t) || [])[0], made = code && await doc('redeemCodes/' + code);
check('the code is made and goes to them in the DM', !!made && made.value === 30 && made.createdBy === 'Sumi' && made.maxUses === 1, { dm, made });
check('...it is one of the gifted ones the codes list leaves out', isGiftedPremiumCode(made), made);
check('...and the Orbs are as before', (await doc('users/Sumi')).orbs === orbs && $('gift-modal').classList.contains('hidden'));
await patch('referralCodes/premium_gifts_Sumi', { n: 10 });
await selectDM('Sumi_Tester', 'Tester');
await until(() => currentDMOtherUid === 'Tester', 6000);
$('gift-btn').click();   // (the button over a DM)
check('the button over a DM opens the same window', !$('gift-modal').classList.contains('hidden') && $('gift-modal-desc').textContent === 'Send Frixion Premium to Tester. ' + TEN);
T.errorToasts.splice(0);
await gift();
check('after ten in a day it says so', !!(await until(() => T.errorToasts.includes('You\'ve gifted Premium 10 times today. Resets at midnight UTC.'), 6000)), T.errorToasts);
T.errorToasts.splice(0);

// ---------- 3. Built-in Shop items as an Admin ----------
await patch('users/Sumi', { infOrbs: false, op: true });
await until(() => myProfile && myProfile.op === true && isAdmin && !isOwner, 6000);
hideModals();
const FILES = { src: CDN + 'video/upload/v1/x.mp3', banner: CDN + 'image/upload/v1/x.png' };
const KEY = 'music__pure-vessel', entry = async key => (await doc('config/shopOverrides'))[key];
await put('config/shopOverrides', { [KEY]: { name: 'Renamed', desc: 'New words', price: 5, featured: false, font: null, ...FILES }, themes__midnight: { name: 'Night', desc: 'Dark', price: 9, featured: false, font: null } });
await until(() => shopOverrides[KEY] && shopOverrides[KEY].src === FILES.src && shopOverrides.themes__midnight, 6000);
await openShopItemEditor('music', 'pure-vessel');
check('an Admin is told what they can change on a song', !$('shop-edit-reset-btn').classList.contains('hidden') && /\(name, description, price and featured can be changed\)$/.test($('shop-edit-kind').textContent), $('shop-edit-kind').textContent);
$('shop-edit-price').value = '700';
await $('shop-edit-save-btn').onclick();
let o = await entry(KEY);
check('...saves a price, and the files stay', o.price === 700 && o.src === FILES.src && o.banner === FILES.banner, o);
await until(() => shopOverrides[KEY].price === 700, 6000);
await openShopItemEditor('music', 'pure-vessel');
await $('shop-edit-reset-btn').onclick();
o = await entry(KEY);
check('Reset puts back the words and the price, and the files stay', !!o && Object.keys(o).sort().join() === 'banner,src', o);
await until(() => shopOverrides[KEY] && !('price' in shopOverrides[KEY]), 6000);
await openShopItemEditor('music', 'pure-vessel');
check('...then there\'s nothing left for an Admin to reset', $('shop-edit-reset-btn').classList.contains('hidden'));
closeModal('shop-edit-modal');
await openShopItemEditor('themes', 'midnight');
await $('shop-edit-reset-btn').onclick();
check('Reset on an item without files takes the whole change away', !(await entry('themes__midnight')));
await patch('users/Sumi', { op: false, coowner: true });
await until(() => myProfile && myProfile.coowner === true && isOwner, 6000);
await openShopItemEditor('music', 'pure-vessel');
check('a Co-Owner sees the banner in that line too', /price, featured and banner can be changed\)$/.test($('shop-edit-kind').textContent), $('shop-edit-kind').textContent);
await $('shop-edit-reset-btn').onclick();
check('...and resets the files too', !(await entry(KEY)));
await patch('users/Sumi', { coowner: false });
hideModals();
return T.report();
