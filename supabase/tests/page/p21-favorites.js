// Favorites, wish lists and buffs in the page (request #141, finished after v4.87):
// - every card in every Shop tab has one heart: free themes, the Default Ping, Bundles and the Holiday tab too
// - the free ones count as yours, a bundle's heart is for everything in it, and the limit of 200 holds
// - wish lists: your own shows where it is when it's empty, and a gift that's coming can't be bought twice
// - the "who got you what" note names every new gift, and the Buffs window lists every buff
// (The sender's page handing over a due gift is in t-delivery.mjs, 16b.)
const { check, until, doc, patch, wait } = T;
const el = id => document.getElementById(id), hideModals = () => document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const said = [], watch = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && /toast/.test(n.className || '')) said.push(n.textContent.trim()); })));
watch.observe(document.body, { childList: true, subtree: true });
const heard = re => until(() => said.some(s => re.test(s)), 6000);

check('Air logs in', await T.login('Air'));
await wait(800); hideModals();
await patch('users/Air', { favorites: [], buffs: {}, delivery: { donated: 0 }, orbs: 5000 });
await until(() => myProfile && Array.isArray(myProfile.favorites) && !myProfile.favorites.length && myProfile.orbs === 5000, 4000);
const favs = async () => (await doc('users/Air')).favorites || [];
const saved = f => until(async () => f(await favs()), 5000);
goHomePage('shop'); await wait(600); hideModals();
const go = async k => { switchShopTab(k, document.querySelector(`.shop-tab[data-shop-tab="${k}"]`)); await wait(k === 'holiday' ? 1500 : 250); return el('shop-pane-' + k); };

// ---------- hearts ----------
{
  const bad = [];
  for (const k of ['featured', 'bundles', 'holiday', ...Object.keys(SHOP_CATEGORY_DEFS).filter(k => k !== 'avatar')]) {   // (avatar items have no tab: they're in Customize)
    const cards = [...(await go(k)).querySelectorAll('.shop-item-card:not(.is-earned-title), .bundle-card, .hol-item')], off = cards.filter(c => c.querySelectorAll('.sic-fav[data-fav]').length !== 1).length;
    if (off || (!cards.length && ['featured', 'bundles', 'themes', 'pings'].includes(k))) bad.push([k, off, cards.length]);
  }
  check('every card in every Shop tab has one heart', !bad.length, bad);
  const earned = [...(await go('titles')).querySelectorAll('.is-earned-title')];
  check('...except titles you can only earn: nobody can buy you those', earned.length >= 9 && !earned.some(c => c.querySelector('.sic-fav')), earned.length);
}
(await go('themes')).querySelector('[data-free-theme="onyx"] .sic-fav').click();
await saved(f => f.length === 1);
(await go('pings')).querySelector('.is-default-ping .sic-fav').click();
check('a free theme and the Default Ping can be favorites', !!(await saved(f => f.join() === 'pings:__default__,freethemes:onyx')), await favs());
const bundle = findBundle('blackhole', staffBundles), bh = () => el('shop-pane-bundles').querySelector('[data-bundle="blackhole"] .sic-fav');
await go('bundles'); bh().click();
check('a bundle\'s heart adds everything in it', !!(await saved(f => bundle.items.every(k => f.includes(k)) && f.length === bundle.items.length + 2)) && bh().classList.contains('on'), await favs());
{
  const p = await go('favorites'), labels = [...p.querySelectorAll('.shop-section-label')].map(x => x.textContent);
  check('...the free ones are yours, the rest is your wish list', /Favorites \(2\)/.test(labels[0]) && labels[1] === `Wishlist (${bundle.items.length})` && !!p.querySelector('[data-free-theme="onyx"] .sic-btn') && !!p.querySelector('.is-default-ping'), labels);
  check('Original Shop / Shop Rush is only there where it does something', el('shop-section-bar').classList.contains('hidden') && !!(await go('themes')) && !el('shop-section-bar').classList.contains('hidden'));
}
await go('bundles'); bh().click();
check('...and pressing it again takes them all off', !!(await saved(f => f.length === 2)) && !bh().classList.contains('on'), await favs());
{
  const many = Object.keys(SHOP_CATEGORY_DEFS).flatMap(c => SHOP_CATEGORY_DEFS[c].catalog.filter(i => !i.disabled).map(i => `${c}:${i.id}`)).filter(k => !bundle.items.includes(k)).slice(0, 196);
  await patch('users/Air', { favorites: [...many, 'themes:not_in_the_shop_any_more'] });
  await until(() => myProfile.favorites.length === 197, 4000);
  said.length = 0; bh().click();
  check('200 is the limit', !!(await heard(/up to 200 favorites/)) && (await favs()).length === 197);
  await patch('users/Air', { favorites: [...many.slice(0, 200 - bundle.items.length), 'themes:not_in_the_shop_any_more'] });
  await until(() => myProfile.favorites.length === 201 - bundle.items.length, 4000);
  bh().click();
  check('...and things that left the Shop don\'t count toward it', !!(await saved(f => f.length === 201)));
}

// ---------- wish lists ----------
await patch('users/Air', { favorites: [] });
await until(() => !myProfile.favorites.length, 4000);
await openProfileModal('Air'); await wait(300);
check('your own profile shows where your wishlist is, even empty', !el('profile-wishlist').classList.contains('hidden') && /^Nothing here yet/.test(el('profile-wishlist').textContent));
hideModals();
{
  const [a, b] = SHOP_THEMES.filter(t => t.price > 0 && !t.disabled);
  await patch('users/Nova', { favorites: ['themes:' + a.id, 'themes:' + b.id, 'freethemes:dark'], ownedThemes: [], deliveries: [{ id: 'p21', order: 'p21', cat: 'themes', item: a.id, at: Date.now(), readyAt: Date.now() + 300000, ms: 300000, from: 'Sumi' }] });
  await openProfileModal('Nova'); await wait(300);
  const rows = [...document.querySelectorAll('#profile-wishlist .pw-tile')];
  check('a gift that\'s on its way can\'t be bought again', rows.length === 2 && /On its way/.test(rows[0].textContent) && !rows[0].querySelector('.pw-buy') && !!rows[1].querySelector('.pw-buy'), rows.map(r => r.textContent));
  hideModals();
  await patch('users/Nova', { favorites: [], deliveries: [] });
  const now = Date.now();
  said.length = 0;
  await patch('users/Air', { shopGiftIn: { at: now, from: 'Nova', cat: 'themes', id: a.id, more: [{ at: now - 60000, from: 'Sumi', cat: 'themes', id: b.id }] } });
  check('gifts that came while you were away are all named', !!(await heard(new RegExp(`2 items from your wishlist: ${a.name} from Nova, ${b.name} from Sumi`))), said);
}

// ---------- buffs (requests 153 and 157) ----------
await until(() => buffSaid && buffSaid.t && !Object.keys(buffSaid.t).length, 4000);
said.length = 0;
{ const end = Date.now() + 90000; await patch('users/Air', { buffs: { given: 1000, got: 5000, gifts: 1, gotGifts: 1, giving: { t: 1, until: end, last: 100 }, respect: { t: 1, until: end, last: 100 } }, delivery: { donated: 50000 } }); }
check('new buffs say so', !!(await heard(/New buffs: The Blessing of Giving I, Respected Status I for 1 minute\./)), said);
el('rail-buffs').click(); await wait(200);
{
  const names = [...document.querySelectorAll('#buffs-body .bf-pill > b')].map(x => x.textContent), all = el('buffs-body').textContent;
  check('the Buffs window has the Factory\'s discount too, and the button counts all three', names.join() === 'The Blessing of Giving I,Respected Status I,Factory Discount' && /5% off every Shop item/.test(all) && el('rail-buffs-count').textContent === '3', names);
  check('...with the time that\'s left', /^1:\d\d$/.test(document.querySelector('#buffs-body .bf-pill .bf-left').textContent), all.slice(0, 200));
  check('...and nothing about the Black Market before you\'ve found it', !!window.hackDiscoveredBlackMarket || !/Black Market|Mischievous/.test(all));
}
{ const end = Date.now() + 1500; await patch('users/Air', { 'buffs.giving.until': end, 'buffs.respect.until': end }); await wait(2600); }
check('they run out by themselves', el('rail-buffs-count').textContent === '1' && myBuffs().discount === 0, el('buffs-body').textContent.slice(0, 200));
hideModals();
await patch('users/Air', { buffs: {}, delivery: {}, shopGiftIn: null, favorites: [] });
watch.disconnect();
return T.report();
