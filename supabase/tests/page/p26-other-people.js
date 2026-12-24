// Other people's profiles in the page: what a player, an Admin and a Co-Owner see of someone is the same as with the whole
// profile, everything one does with someone else works, and nothing private comes with it (that only once SQL 026 is in).
const { check, until, doc, patch, put, sql, wait } = T;
const el = id => document.getElementById(id), win = el('profile-win'), hide = () => document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const NEW = !!(await sql("select to_regprocedure('fx.public_profile(jsonb)') r"))[0].r, PRIV = 'zz-private', STAFF = 'zz-staff';
const said = [], watch = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && /toast/.test(n.className || '')) said.push(n.textContent.trim()); })));
watch.observe(document.body, { childList: true, subtree: true });

// Every answer the page gets is kept. whole: the people whose whole profile it's handed instead, to compare.
let whole = new Map(), heard = [];
const plain = window.fetch;
window.fetch = async (u, o) => {
  const r = await plain(u, o), url = String((u && u.url) || u);
  if (!/\/rpc\/|\/api\//.test(url) || /local-secret-key/.test(JSON.stringify((o && o.headers) || {}))) return r;
  const t = await r.clone().text(); heard.push(t);
  if (!whole.size || !/fx_(get|load|query)/.test(url)) return r;
  const b = JSON.parse(o.body), j = JSON.parse(t), one = (path, a) => { const n = /^users\/([^/]+)$/.exec(path || ''); if (n && a && a.exists && whole.has(n[1])) a.data = whole.get(n[1]); };
  const all = (coll, rows) => { if (coll === 'users' && Array.isArray(rows)) rows.forEach(x => { if (whole.has(x.id)) x.data = whole.get(x.id); }); };
  if (/fx_get/.test(url)) one(b.path, j); else if (/fx_query/.test(url)) all(b.coll, j);
  else b.asks.forEach((a, i) => { if (a.path) one(a.path, j[i] && j[i].ok); else all(a.coll, j[i] && j[i].ok); });
  return new Response(JSON.stringify(j), { status: r.status, headers: { 'Content-Type': 'application/json' } });
};
const leaks = mark => heard.filter(t => t.includes(mark)).slice(0, 3).map(t => t.slice(Math.max(0, t.indexOf(mark) - 160), t.indexOf(mark) + 40));
const tidy = h => String(h).replace(/(id="|url\(["']?#|href="#|for="|aria-labelledby=")[\w-]+/g, '$1').replace(/-?\d+(\.\d+)?m?s\b/g, '0s').replace(/<canvas[^>]*>/g, '<canvas>');
async function same(label, names, draw) {
  const get = async () => { names.forEach(n => { delete profileCache[n]; delete profileFetchedAt[n]; }); return tidy(await draw()); }, a = await get();
  for (const n of names) whole.set(n, await doc('users/' + n));
  const b = await get(); whole = new Map(); names.forEach(n => { delete profileCache[n]; delete profileFetchedAt[n]; });
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  check(label, a.length > 60 && a === b, [a.length, b.length, a.slice(Math.max(0, i - 60), i + 90), b.slice(Math.max(0, i - 60), i + 90)]);
}
const open = async name => { await openProfileModal(name); await until(() => !win.classList.contains('is-loading'), 6000); await wait(500); };
const menu = () => { el('profile-more-btn').click(); const t = [...document.querySelectorAll('.btn-menu button')].map(b => b.textContent).join('|'); closeImageMenu(); return t; };
const card = name => async () => { await open(name); const h = win.innerHTML + menu(); closeModal('profile-modal'); return h; };
const garden = name => async () => { await ggVisitGarden(name); await wait(200); return el('gg-game').innerHTML; };
const trade = name => async () => { await ggOpenTrade(name); const h = el('gg-trade-title').innerHTML + el('gg-trade-want').innerHTML; closeModal('gg-trade-modal'); return h + ' '.repeat(60); };

const names = ['Tester', 'Sumi', 'Air', 'Nova', 'Gonly'], before = {}; for (const n of names) before[n] = await doc('users/' + n);
const [A, B, C] = SHOP_THEMES.filter(t => t.price > 0 && !t.disabled).sort((x, y) => x.price - y.price), first = cat => SHOP_CATEGORY_DEFS[cat].catalog.find(i => i.price > 0).id, now = Date.now();
const secret = { incomingRequests: [PRIV], outgoingRequests: [PRIV], securityLog: [{ kind: PRIV, at: 1 }], refCode: PRIV, referredBy: PRIV, referral: { friends: 1, earned: PRIV }, redirectAt: PRIV, dailyStats: { messagesSent: PRIV }, questsDate: PRIV,
  avatarSaves: [{ name: PRIV }], theme: PRIV, equippedFont: PRIV, quickTexts: [PRIV], overlayKeybind: PRIV, appIcon: PRIV, status: PRIV, 'stats.messagesSent': PRIV, 'casino.best': PRIV, 'chess.games': PRIV, 'tb.cookies': PRIV };
const punished = { banReason: STAFF, muteReason: STAFF };
try {
  await patch('users/Air', { ...secret, ...punished, mutedUntil: now + 9e9, loanWith: [PRIV], displayName: 'Airy', pronouns: 'they/them', bio: 'p26 bio', credit: 4, orbs: 123456, premiumUntil: now + 9e9, subPlan: 'plus', subUntil: now + 9e9, subMigrated: true,
    nameGradient: ['#ff8800', '#0088ff'], equippedNameplate: 'galaxy', equippedProfileEffect: first('profile_effects'), equippedProfileFrame: first('profile_frames'), equippedBanner: first('banners'), equippedTitle: 'ttl_e_checkmate',
    ownedBadges: ['star', 'heart', PRIV], equippedBadges: ['star'], 'chess.pts': 150, 'chess.wins': 12, 'stats.gameMinutes': 6000, 'stats.giftsGiven': 3, 'casino.wagered': 20000000, favorites: [A, B, C].map(t => 'themes:' + t.id),
    ownedThemes: [A.id, PRIV], deliveries: [{ id: 'p26' + PRIV, order: 'p26', cat: 'themes', item: B.id, name: B.name, price: B.price, paid: [{ src: 'orbs', amount: B.price, last4: PRIV }], at: now, readyAt: now + 9e8, ms: 9e8, tipped: 0 }],
    avatar: { colors: { head: '#ffcc00' }, wear: ['p26-hat', 'p26-other'], moves: { walk: 'p26-walk' }, emotes: ['p26-dance'] }, ownedAvatar: ['p26-hat', 'p26-walk', 'p26-dance', PRIV],
    'tb.ggUnlocked': 4, 'tb.ggSheckles': 1234, 'tb.ggPets': [], 'tb.ggPlots': [{ seed: 'carrot', at: now - 1e9, w: 1, sprinklers: [] }, null, null, null], 'tb.ggBackpack': { seeds: { carrot: 2 }, sprinklers: {} } });
  await patch('users/Nova', { ...secret, ...punished, displayName: 'Nov', orbs: 98765, hideOrbs: true, hideGarden: true, equippedTitle: 'ttl_e_highroller', 'casino.wagered': 34567890, 'tb.ggUnlocked': 2, loanWith: ['Air'] });
  await patch('users/Gonly', { ...secret, displayName: 'Bannedy', banned: true, banReason: STAFF });
  await put('users/Gone', { ...before.Gonly, username: 'Gone', authUid: 'gone-uid', terminated: { mode: 'real', by: PRIV, nonce: PRIV, at: now } });
  await patch('users/Sumi', { orbs: 20000 });

  // (the prices the server uses come from the Owner's page)
  check('Tester logs in', await T.login('Tester')); hide();
  check('the Shop\'s prices are saved', !!(await until(() => doc('shopPrices/builtin'), 15000)));

  // ---------- a player ----------
  check('Sumi logs in', await T.login('Sumi'));
  await wait(800); hide(); heard = [];
  for (const [n, w] of [['Air', 'someone\'s profile with everything on it'], ['Nova', '...with hidden Orbs and a hidden garden'], ['Tester', '...the Owner\'s'], ['Gonly', '...a banned person\'s'], ['Gone', '...one that\'s being deleted']]) await same(`${w} looks the same`, [n], card(n));
  await open('Air');
  const text = id => el(id).textContent.trim();
  check('name, pronouns, bio, title and Member Since', /Airy/.test(win.textContent) && text('profile-pronouns') === 'they/them' && text('profile-bio-view') === 'p26 bio' && /Checkmate/.test(text('profile-title')) && !!text('profile-member-since'), win.textContent.slice(0, 200));
  check('Orbs and credit', text('profile-orbs') === orbsLabel({ orbs: 123456 }) && /\+4/.test(text('profile-credit')), [text('profile-orbs'), text('profile-credit')]);
  check('nameplate, effect, frame and banner are drawn', [/\S/.test(el('profile-nameplate-bg').innerHTML + el('profile-nameplate-bg').getAttribute('style') + el('profile-nameplate-bg').className.replace('profile-nameplate-bg', '')), el('profile-effect-overlay').className !== 'profile-effect-overlay' || !!el('profile-effect-overlay').innerHTML].every(Boolean), el('profile-effect-overlay').className);
  const tile = t => win.querySelector(`.pw-tile[data-id="${t.id}"]`);
  check('wish list: one they have, one on its way, one to buy', tile(A).matches('.is-owned') && tile(B).matches('.is-coming') && !tile(C).matches('.is-owned, .is-coming') && /Buy/.test(tile(C).textContent), win.querySelector('#pt-wishlist').textContent.slice(0, 300));
  const badges = el('pt-badges').textContent;
  check('badges: age, games, gifts, casino, and only the Shop badge they show', /Member since/.test(badges) && /100 hours of games/.test(badges) && /Gifted Premium 3 times/.test(badges) && /Orbs bet in the Casino/.test(badges) && equippedBadgesOf(profileCache.Air).join() === 'star', badges.slice(0, 400));
  check('chess rating, chess, garden and blocking', chessElo(profileCache.Air) === 1350 && menu() === 'Challenge to Chess|Visit Garden|Copy Username|Block', [chessElo(profileCache.Air), menu()]);
  const looks = await avatarLookOf('Air'), all3 = await doc('users/Air');
  check('the 3D avatar wears what they own, no more', JSON.stringify(looks) === JSON.stringify(ownedLook(all3.avatar, all3.ownedAvatar)) && /p26-hat.*p26-walk.*p26-dance/.test(JSON.stringify(looks)) && !/p26-other/.test(JSON.stringify(looks)), looks);
  closeModal('profile-modal');
  await open('Nova');
  check('hidden Orbs: no number, no Casino badge, and the title still shows', el('profile-orbs-part').classList.contains('hidden') && !/Casino/.test(el('pt-badges').textContent) && /High Roller/.test(text('profile-title')) && !/Visit Garden/.test(menu()), [text('profile-orbs'), text('profile-title'), menu()]);
  closeModal('profile-modal');
  await open('Gone'); check('no chess with an account that\'s being deleted', !/Chess/.test(menu()), menu()); closeModal('profile-modal');
  said.length = 0; await openProfileModal('Nobody99'); check('nobody has that name: it says so', said.some(s => /User not found/.test(s)) && el('profile-modal').classList.contains('hidden'), said); hide();

  await same('someone\'s garden looks the same', ['Air'], garden('Air'));
  await ggVisitGarden('Air'); check('...with its plants and Sheckles', document.querySelectorAll('#gg-visit-plots .gg-plot.planted.ready').length === 1 && /1,234|1\.23K/.test(el('gg-game').textContent) && /Airy/.test(el('gg-game').textContent), el('gg-game').textContent.slice(0, 200));
  await same('...and the trade window', ['Air'], trade('Air'));
  await ggOpenTrade('Air'); check('...with their backpack', !!document.querySelector('#gg-trade-want [data-id="carrot"]')); closeModal('gg-trade-modal');
  said.length = 0; await ggVisitGarden('Nova'); await ggVisitGarden('Gone'); await ggVisitGarden('Nobody99');
  check('a hidden garden, a deleted account, a wrong name', /private/.test(said[0]) && /No account/.test(said[1]) && /No account/.test(said[2]), said);
  closeGame();

  const server = { id: 'pcs01', ...(await db.collection('servers').doc('pcs01').get()).data() }, members = async () => { await renderMemberPanel(['Tester', 'Sumi', 'Air', 'Nova'], 'Tester', server); return el('member-panel-body').innerHTML; };
  await same('the member list looks the same', ['Tester', 'Air', 'Nova'], members);
  await members(); const row = el('member-panel-body').querySelector('.member-row[data-u="Air"]').textContent;
  check('...with name and title', /Airy/.test(row) && /Checkmate/.test(row) && /Owner/.test(el('member-panel-body').querySelector('[data-u="Tester"]').textContent), row);
  await startDMWith('Air');
  check('a DM: its header and its row', !!(await until(() => currentView === 'dm' && currentDMId === 'Air_Sumi' && /Air/.test(el('chat-header-title').textContent) && el('chat-header-avatar').innerHTML, 6000))
    && !!(await until(() => { const r = document.querySelector('#dm-rows .dm-row[data-dm-id="Air_Sumi"]'); return r && /Airy/.test(r.textContent) && r.innerHTML.includes('nameplate'); }, 6000)), el('dm-rows').textContent.slice(0, 200));

  // friend requests, through the form and the profile
  const ask = async n => { el('add-friend-username').value = n; await el('send-friend-req-btn').onclick(); return text('add-friend-error'); };
  said.length = 0;
  check('a friend request to someone new', await ask('Nova') === '' && said.some(s => /Friend request sent/.test(s)) && (await doc('users/Nova')).incomingRequests.includes('Sumi'), said);
  check('...a second one', !!(await until(() => (myProfile.outgoingRequests || []).includes('Nova'))) && await ask('Nova') === 'Request already sent.');
  check('...to nobody', await ask('Nobody99') === 'No user found with that username.');
  await open('Nova'); el('profile-cancel-req').click();
  check('...taken back on the profile', !!(await until(async () => !(await doc('users/Nova')).incomingRequests.includes('Sumi') && el('profile-add-friend'), 6000))); closeModal('profile-modal');
  await ask('Nova');
  await until(() => (myProfile.outgoingRequests || []).includes('Nova'));

  // gifts
  await T.payWithMainCard();
  await open('Air'); tile(C).querySelector('.pw-hit').click(); await T.confirm();
  const has = async () => { const d = await doc('users/Air'); return (d.ownedThemes || []).includes(C.id) || (d.deliveries || []).some(x => x.item === C.id); };
  check('buying something from a wish list', !!(await until(has, 10000)) && !!(await until(() => tile(C) && tile(C).matches('.is-owned, .is-coming'), 6000)), said);
  closeModal('profile-modal');
  const orbs0 = (await doc('users/Air')).orbs; openOrbGiftModal('Air'); el('orb-gift-amount').value = '100'; el('orb-gift-note').value = ''; el('orb-gift-send').click();
  check('gifting Orbs', !!(await until(async () => (await doc('users/Air')).orbs === orbs0 + 100, 8000)));
  await open('Air'); check('...it shows under Loans', !!(await until(() => /gifted 100 Orbs/.test(el('profile-loans').textContent), 6000)), el('profile-loans').textContent.slice(0, 160)); closeModal('profile-modal'); hide();

  // blocking
  await open('Nova'); el('profile-more-btn').click(); el('profile-block').click(); await T.confirm();
  check('blocking someone', !!(await until(async () => myBlocks.includes('Nova') && !(await doc('users/Nova')).incomingRequests.includes('Sumi'), 8000)));
  await until(() => !win.classList.contains('is-loading')); await unblockUser('Nova');
  check('...and not any more', !!(await until(() => !myBlocks.includes('Nova'), 6000))); closeModal('profile-modal');
  await ask('Nova'); hide();
  if (NEW) check('nothing private came with any of it', heard.some(t => t.includes('Airy')) && !leaks(PRIV).length && !leaks(STAFF).length, [...leaks(PRIV), ...leaks(STAFF)]);

  // ---------- an Admin ----------
  await put('users/Nova', { ...before.Nova, op: true, incomingRequests: ['Sumi'] }); await patch('users/Air', { hideOrbs: true });
  check('Nova logs in', await T.login('Nova'));
  await wait(800); hide(); heard = [];
  check('...and says yes to Sumi', !!(await until(() => (myProfile.incomingRequests || []).includes('Sumi'))) && (await respondFriendRequest('Sumi', true), !!(await until(async () => (await doc('users/Sumi')).friends.includes('Nova') && (await doc('users/Nova')).friends.includes('Sumi'), 6000))));
  openAdminPanel(); await until(() => !el('admin-panel-modal').classList.contains('hidden'));
  const all = (await sql('select id from public.users')).map(r => r.id).filter(n => n !== 'Nova'), pick = n => async () => { adminSelectedUser = n; await renderAdminList(); await until(() => el('admin-user-list').querySelector('.admin-row')); await renderAdminActions(); await wait(150); return el('admin-user-list').innerHTML + el('admin-actions').innerHTML; };
  await same('the Players tab looks the same', all, pick('Air'));
  await same('...with a banned person', all, pick('Gonly')); await same('...with a Co-Owner or the Owner', all, pick('Tester'));
  await pick('Air')();
  const tag = n => el('admin-user-list').querySelector(`[data-u="${n}"]`).textContent;
  check('...it lists who is banned, muted or being deleted, and the Orbs, hidden or not', /Banned/.test(tag('Gonly')) && /Muted/.test(tag('Air')) && /Terminating/.test(tag('Gone')) && el('admin-actions').textContent.includes(`Balance: ${orbsLabel({ orbs: orbs0 + 100 })}`) && /Mute \(muted\)/.test(el('admin-actions').textContent), [tag('Gonly'), tag('Air'), tag('Gone'), el('admin-actions').textContent.slice(0, 200)]);
  await pick('Gonly')(); check('...and why someone is banned', el('admin-actions').textContent.includes('Banned: ' + STAFF));
  await pick('Sumi')(); el('admin-ban-reason').value = 'p26'; await adminBan('Sumi'); const banned = await doc('users/Sumi'); await adminUnban('Sumi');
  check('ban and unban', banned.banned === true && banned.banReason === 'p26' && (await doc('users/Sumi')).banned === false);
  await pick('Sumi')(); el('admin-mute-reason').value = 'p26'; await adminMute('Sumi'); const muted = await doc('users/Sumi'); await adminUnmute('Sumi');
  check('mute and unmute', muted.mutedUntil > now && muted.muteReason === 'p26' && !(await doc('users/Sumi')).mutedUntil);
  await pick('Sumi')(); await adminSetOrbs((await db.collection('users').doc('Sumi').get()).data(), '777');
  check('set someone\'s Orbs', !!(await until(async () => (await doc('users/Sumi')).orbs === 777, 6000)), (await doc('users/Sumi')).orbs);
  closeModal('admin-panel-modal'); hide();
  for (const n of ['Air', 'Tester']) await same(`Manage Member looks the same (${n})`, [n], async () => { await getProfile(n); openManageMemberModal(n, server); const h = el('manage-member-title').innerHTML + el('manage-member-body').innerHTML; closeModal('manage-member-modal'); return h + ' '.repeat(60); });
  await same('someone\'s profile, as an Admin', ['Air'], card('Air'));
  await runSfmodeCommand('on');
  check('/sfmode: no staff tools, and profiles as before', isAdmin === false && sfMode === true); await same('...they look the same', ['Air'], card('Air')); await same('...the member list too', ['Tester', 'Air', 'Sumi'], members);
  if (NEW) check('an Admin gets the ban and the mute, and nothing else private', heard.some(t => t.includes(STAFF)) && !heard.some(t => t.includes(PRIV)), leaks(PRIV));
  await runSfmodeCommand('off');

  // ---------- a Co-Owner ----------
  await patch('users/Nova', { op: false, coowner: true });
  check('Nova is a Co-Owner now', !!(await until(() => myProfile.coowner === true && isOwner, 6000)));
  openAdminPanel(); await wait(300); adminSelectedUser = 'Air'; await renderAdminList(); await renderAdminActions();
  const items = ownedShopRows(await doc('users/Air')).length;
  check('a Co-Owner sees and takes away someone\'s Shop items', items >= 4 && el('system-hub-actions').textContent.includes(`Shop items (${items})`), [items, el('system-hub-actions').textContent.slice(0, 300)]);
  adminRemoveItem('Air', 'ownedBadges', 'heart'); await T.confirm();
  check('...which is gone then', !!(await until(async () => !(await doc('users/Air')).ownedBadges.includes('heart'), 6000)));
  closeModal('admin-panel-modal'); hide();
  await runSfmodeCommand('on'); await same('a Co-Owner in /sfmode: someone\'s profile looks the same', ['Air'], card('Air')); await runSfmodeCommand('off');

  // ---------- how others see staff in /sfmode ----------
  await patch('users/Nova', { sfMode: true });
  check('Sumi logs in again', await T.login('Sumi')); await wait(500); hide();
  await getProfile('Nova'); await until(() => profileCache.Nova && profileCache.Nova.sfMode === true, 3000);
  check('someone in /sfmode has no staff tag and can be blocked', profileCache.Nova.sfMode === true && !/Co-Owner|Admin/.test(roleTag(profileCache.Nova)) && canBlock(profileCache.Nova), roleTag(profileCache.Nova));
} catch (e) { check('went through', false, String(e && e.stack || e).slice(0, 400)); }
finally {
  window.fetch = plain; watch.disconnect(); hide();
  for (const n of names) await put('users/' + n, before[n]);
  await sql("delete from public.users where id = 'Gone' returning id");
}
return T.report();
