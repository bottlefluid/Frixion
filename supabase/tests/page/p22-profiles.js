// v4.88 in the page: the one wide profile window.
// - it opens with the click, however slow the server is, and an old answer never lands in another profile
// - a profile hidden from you stays gray shapes until the server says no, and then the window closes
// - the three tabs, a picker, Save, a badge switch and the number on Loans
const { check, until, doc, patch, put, wait } = T;
const el = id => document.getElementById(id), shown = () => !el('profile-modal').classList.contains('hidden'), win = el('profile-win');
const said = [], watch = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && /toast/.test(n.className || '')) said.push(n.textContent.trim()); })));
watch.observe(document.body, { childList: true, subtree: true });
const HID = 'referralCodes/hack_user_Air', plain = window.fetch;
const slow = ms => { window.fetch = ms ? async (u, o) => { if (/\/rpc\/|\/api\//.test(String((u && u.url) || u))) await wait(ms); return plain(u, o); } : plain; };
const theme = SHOP_THEMES.find(t => t.price > 0 && !t.disabled), BIO = 'p22 carrots and badges';

check('Sumi logs in', await T.login('Sumi'));
await wait(800); document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const before = await doc('users/Sumi'), airBefore = await doc('users/Air'), hidBefore = await doc(HID);
try {
  await patch('users/Air', { bio: BIO, favorites: ['themes:' + theme.id], ownedThemes: [], deliveries: [], ownedBadges: ['star'], equippedBadges: ['star'] });
  await patch('users/Nova', { bio: 'p22 nova' });
  await patch('users/Sumi', { ownedNameplates: ['galaxy', 'ocean'], equippedNameplate: null, ownedBadges: ['heart', 'moon'], equippedBadges: ['heart', 'moon'], loanWith: ['Air'], pronouns: '' });
  await put('loans/p22', { from: 'Sumi', to: 'Air', amount: 25, paid: 0, time: '1d', status: 'asked', at: Date.now() });
  await until(() => (myProfile.loanWith || []).includes('Air') && equippedBadgesOf(myProfile).length === 2, 4000);

  // ---------- slow answers ----------
  slow(1500);
  let t0 = performance.now(), going = openProfileModal('Air');
  check('it opens with the click, before any answer', shown() && win.classList.contains('is-loading') && /Air/.test(el('profile-username').textContent) && performance.now() - t0 < 400, Math.round(performance.now() - t0));
  await wait(200);
  check('...with gray shapes and none of the profile yet', !!win.querySelector('.profile-wait').offsetHeight && !win.textContent.includes(BIO) && !win.querySelector('.pw-tile'));
  await going;
  check('...then everything fills in', !win.classList.contains('is-loading') && el('profile-bio-view').textContent === BIO && win.querySelectorAll('.pw-tile').length === 1 && !win.querySelector('.profile-wait').offsetHeight);
  closeModal('profile-modal');
  going = openProfileModal('Air'); await wait(300);
  const nova = openProfileModal('Nova');
  await Promise.all([going, nova]);
  check('opening someone else meanwhile: only the last one is painted', /Nova/.test(el('profile-username').textContent) && el('profile-bio-view').textContent === 'p22 nova');
  going = openProfileModal('Air'); await wait(200); closeModal('profile-modal'); await going;
  check('closed while it loads, it stays closed and empty', !shown() && !win.textContent.includes(BIO));
  t0 = performance.now(); openProfileModal('Sumi');
  check('your own profile is all there at once', shown() && !win.classList.contains('is-loading') && win.classList.contains('is-self') && !!el('profile-orbs').textContent);
  closeModal('profile-modal');

  // ---------- a dark Shop theme on the Light setting ----------
  {
    const glow = () => { const m = getComputedStyle(document.body).getPropertyValue('--text-normal').trim(); const n = parseInt(m.replace('#', '').padEnd(6, '0'), 16); return ((n >> 16) + (n >> 8 & 255) + (n & 255)) / 3; };
    const was = document.body.dataset.theme, dark = SHOP_THEMES.find(t => t.id === 'blackhole') || theme;
    applyShopTheme(null); applyTheme('light'); const light = glow();
    applyShopTheme(dark.id); const mixed = glow();
    applyShopTheme(null); const back = glow();
    applyTheme(was || 'dark'); applyShopTheme(myProfile.equippedTheme);
    check('dark text on Light, light text under a dark Shop theme, and back', light < 60 && mixed > 150 && back < 60, { light, mixed, back });
  }

  // ---------- hidden ----------
  await put(HID, { ...(hidBefore || {}), profileVis: { mode: 'blacklist', presets: { all: true, friends: false, dms: false, servers: false }, users: [] } });
  let leaked = false, closed = false;
  const spy = new MutationObserver(() => { if (win.textContent.includes(BIO) || win.querySelector('.pw-tile') || el('profile-orbs').textContent) leaked = true; });
  for (let i = 0; i < 4 && !closed; i++) {   // (the server lets 1 in 100 through on purpose: then it's tried again)
    closeModal('profile-modal'); said.length = 0; leaked = false;
    going = openProfileModal('Air'); spy.observe(win, { childList: true, subtree: true, characterData: true });
    await going; await wait(50); spy.disconnect();
    closed = !shown();
  }
  check('a profile hidden from you closes again and says why', closed && said.some(s => /hidden by their privacy filter/.test(s)), said);
  check('...and nothing they hid was ever in the window', !leaked);
  said.length = 0; going = openProfileModal('Air'); await wait(200); closeModal('profile-modal'); await going; await wait(50);
  check('...and one you closed before the answer says nothing', !shown() && !said.some(x => /hidden by/.test(x)), said);
  slow(0);
  await put(HID, hidBefore || { profileVis: { mode: 'open' } });

  // ---------- can't load ----------
  window.fetch = (u, o) => (/fx_get/.test(String((u && u.url) || u)) ? Promise.reject(new TypeError('offline')) : plain(u, o));
  await openProfileModal('Air');
  check('a profile that can\'t load says so, with Try Again', shown() && win.classList.contains('is-failed') && !!el('profile-retry').offsetHeight);
  slow(0); el('profile-retry').click();
  check('...which loads it', !!(await until(() => el('profile-bio-view').textContent === BIO && !win.classList.contains('is-loading'), 5000)));

  // ---------- tabs ----------
  const open = () => [...win.querySelectorAll('.pt-pane')].filter(p => p.offsetHeight).map(p => p.id).join(), tabs = [...win.querySelectorAll('.pt-tab')];
  check('the tabs are Wishlist, Badges and Loans', tabs.map(t => t.firstChild.textContent.trim()).join() === 'Wishlist,Badges,Loans' && open() === 'pt-wishlist', open());
  el('pt-tab-badges').click();
  check('...Badges lists the Shop ones and the rest', open() === 'pt-badges' && /From the Shop/.test(el('pt-badges').textContent) && !win.querySelector('[data-badge-on]'));
  el('pt-tab-loans').click();
  check('...and Loans shows how many wait for you', open() === 'pt-loans' && !!(await until(() => el('profile-loans-num').textContent === '1' && !el('profile-loans-num').classList.contains('hidden') && win.querySelector('[data-loan="p22"] [data-loan-yes]'), 5000)));
  closeModal('profile-modal');

  // ---------- your own ----------
  await openProfileModal('Sumi');
  setProfileEditing(true);
  win.querySelector('[data-pe="nameplates"]').click();
  win.querySelector('[data-pe-for="nameplates"] .pe-opt[data-id="galaxy"]').click();
  check('a picker puts something on at once', !!(await until(async () => (await doc('users/Sumi')).equippedNameplate === 'galaxy', 5000)) && el('profile-nameplate-bg').classList.contains('nameplate-galaxy'));
  const name = getComputedStyle(el('name-grad-preview'));
  check('the name style strip shows letters, not a box', name.backgroundClip === 'text' || el('name-grad-preview').classList.contains('off'), name.backgroundClip);
  el('edit-pronouns').value = 'p22/yes'; el('edit-pronouns').dispatchEvent(new Event('input'));
  check('typing shows on the card before it\'s saved', el('profile-pronouns').textContent === 'p22/yes');
  await el('save-profile-btn').onclick();
  check('...and Save Profile keeps it', (await doc('users/Sumi')).pronouns === 'p22/yes');
  el('pt-tab-badges').click();
  win.querySelector('[data-badge-on="moon"]').click();
  check('a badge switch takes the badge off your profile', !!(await until(async () => (await doc('users/Sumi')).equippedBadges.join() === 'heart', 5000)) && !win.querySelector('[data-badge-on="moon"]').checked);
} finally {
  slow(0); watch.disconnect(); closeModal('profile-modal');
  await put(HID, hidBefore || { profileVis: { mode: 'open' } });
  const back = (now, keys) => Object.fromEntries(keys.map(k => [k, now && now[k] !== undefined ? now[k] : null]));
  await patch('users/Sumi', back(before, ['ownedNameplates', 'equippedNameplate', 'ownedBadges', 'equippedBadges', 'loanWith', 'pronouns']));
  await patch('users/Air', back(airBefore, ['bio', 'favorites', 'ownedThemes', 'deliveries', 'ownedBadges', 'equippedBadges']));
  await put('loans/p22', { from: 'Sumi', to: 'Air', amount: 25, paid: 0, time: '1d', status: 'denied', at: Date.now() });
}
return T.report();
