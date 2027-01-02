// Everything you own, in two places. The Profile half of the Customize page (#inventory-view) has what comes from the Shop,
// the events and the Seasonal Pass, to put on or take off. (Avatar items are in the other half: customize.js.)
// User Settings > Inventory (#inventory-pane) has all of that, your avatar items, and what's yours in Slapfall and
// Overcontrol RNG (EXTRA). script.js's openInventory() loads this and calls open(); refreshCustomize() calls refresh()
// after anything that can change what it shows. script.js's functions and consts are reached by name.
const PAGE = 60, GAP = 14, CARD_MIN = 140;   // (the Shop's grid)
const SORTS = [['new', 'Newest first'], ['name', 'Name'], ['price', 'Price']];
// With nothing of these on, you have the free one
const SIDES = { own: 'Everything else', rush: 'Shop Rush' };   // (request 163: the thousands of Shop Rush items don't bury the rest)
let side = 'own';                   // (stays until Frixion is opened again)
const BUILT_IN = { themes: () => '<span class="bnd-swatch inv-plain"></span>', pings: () => `<span class="bnd-icon">${BUNDLE_BELL_SVG}</span>`, fonts: () => '<span class="bnd-font">Aa</span>' };
const PLAY_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.2-7.4a1 1 0 0 0 0-1.72L8.500 3.740A1 1 0 0 0 7 4.600z"/></svg>';
const CARET = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg>';
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

let S = null, page = null;          // this visit (a new one starts with each open() and each account), and where it's drawn
let queue = Promise.resolve();      // saves go one after another, so the last thing pressed is what stays on (one that hangs is waited for 15 s)
let frame = 0, cssReady = null;

function loadCss() {
  if (!cssReady) cssReady = new Promise((ok, bad) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'inventory.css?v=6'; l.onload = ok;
    l.onerror = () => { cssReady = null; l.remove(); bad(new Error('inventory.css did not load')); };
    document.head.appendChild(l);
  });
  return cssReady;
}
const inSettings = el => el.id === 'inventory-pane';
const showing = el => (inSettings(el) ? !$('settings-modal').classList.contains('hidden') && !el.parentElement.classList.contains('hidden') : currentView === 'customize' && !el.classList.contains('hidden'));
// (Settings opens over the Customize page: only one of the two is alive, and the page comes back when Settings closes)
const openPage = () => [$('inventory-pane'), $('inventory-view')].find(showing);

export async function open(el) {
  await loadCss();
  if (!showing(el)) return;
  start(el);
}
export function refresh() {
  if (!page || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!showing(page)) { const other = openPage(); if (other && other !== page) start(other); return; }
    if (!S || S.uid !== myUid) start(page); else draw();
  });
}

// When the page is left or the account signs out: nothing of it stays, and nothing keeps running.
function wipe() {
  if (!S) return;
  S.watch.disconnect(); S.size.disconnect(); clearTimeout(S.late);
  stopEffects(S.body);
  S.el.innerHTML = '';
  S = null;
}
function start(el) {
  wipe();
  page = el;
  el.innerHTML = myUid && !myProfile ? '<div class="inv-none">Loading your items...</div>' : '';
  if (!myUid || !myProfile) return;
  const all = inSettings(el);
  el.innerHTML = `<div class="inv-body">
    <section class="inv-top"${all ? ' hidden' : ''} aria-labelledby="inv-h-on"><h2 id="inv-h-on">Equipped</h2>
      <div class="inv-wear"><div class="inv-me" aria-hidden="true"></div><div class="inv-slots"></div></div></section>
    <div class="inv-sides shop-sec-tabs" role="group" aria-label="Which items" hidden></div>
    <div class="inv-chips" role="group" aria-label="Filter your items"></div>
    <div class="inv-head"><h2 class="inv-title"></h2><span class="inv-count" role="status"></span>
      <div class="inv-tools"><input type="text" class="inv-find" maxlength="60" placeholder="Search your items" aria-label="Search your items" autocomplete="off" spellcheck="false">
        <button type="button" class="inv-sort" data-do="sort" data-f="sort" aria-haspopup="menu"></button></div></div>
    <div class="inv-list"></div>
  </div>`;
  const at = c => el.querySelector('.inv-' + c);
  S = { el, all, games: [], uid: myUid, filter: 'all', find: '', sort: 'new', max: PAGE, busy: new Set(), first: wornNow(), at: Date.now(), kinds: null, me: '', cols: 0, late: 0,
    body: at('body'), meBox: at('me'), slots: at('slots'), chips: at('chips'), sides: at('sides'), title: at('title'), count: at('count'), findBox: at('find'), sortBtn: at('sort'), list: at('list') };
  S.body.addEventListener('click', onClick);
  S.scroll = all ? $('settings-content') : S.body;
  const top = at('top');
  if (!all) S.body.addEventListener('scroll', e => { const b = e.currentTarget; b.classList.toggle('is-stuck', b.scrollTop > top.offsetTop + top.offsetHeight); }, { passive: true });
  S.findBox.addEventListener('input', () => { S.find = S.findBox.value.trim().toLowerCase(); newView(); if (S.find === 'nothing') eggFindOnce('emptypockets'); });
  S.findBox.addEventListener('keydown', e => { if (e.key === 'Escape' && S.find) { e.stopPropagation(); clearFind(); } });
  keepFocus();
  S.size = new ResizeObserver(() => {
    if (!S) return;
    if (!showing(S.el) || S.uid !== myUid) { wipe(); const other = openPage(); if (other) start(other); }   // (its size is 0 once another page is open)
    else if (S.list.clientWidth && colsNow() !== S.cols) draw(true);
  });
  S.size.observe(S.list);
  draw(true);
  if (all) loadGames(S);
}

// A redrawn card is a new element: whatever had the focus in it gets it again.
function keepFocus() {
  let last = null;
  const s = S;
  s.body.addEventListener('focusin', e => { const c = e.target.closest('.inv-card'); last = { el: e.target, f: e.target.dataset.f || '', key: c ? c.dataset.key : '' }; });
  s.body.addEventListener('pointerdown', e => { if (!e.target.closest('button, input')) last = null; });
  s.watch = new MutationObserver(() => {
    if (!last || last.el.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    const { f, key } = last;
    last = null;
    const again = (f && [...s.body.querySelectorAll('[data-f]')].find(b => b.dataset.f === f))
      || (key && [...s.list.querySelectorAll('.inv-card')].filter(c => c.dataset.key === key).map(c => c.querySelector('.inv-do button'))[0]);
    if (again) again.focus({ preventScroll: true });
  });
  s.watch.observe(s.body, { childList: true, subtree: true });
}

// ============================================================
// WHAT YOU OWN
// ============================================================
const keyOf = (cat, id) => `${cat}:${id}`;
const kindsHere = () => Object.entries(SHOP_CATEGORY_DEFS).filter(([cat]) => cat !== 'avatar' || (S && S.all));
function wornNow() {
  const on = new Set();
  for (const [cat, def] of kindsHere()) {
    if (cat === 'badges') equippedBadgesOf(myProfile).forEach(id => on.add(keyOf(cat, id)));
    else if (cat !== 'music' && myProfile[def.equipField]) on.add(keyOf(cat, myProfile[def.equipField]));
  }
  return on;
}
// (staff can change these on one of Frixion's own items, which stays the same object)
const lookOf = i => `${i.name}|${i.price}|${i.usd || ''}|${i.font}|${i.banner}|${i.bannerPos}|${!!i.desc}|${i.cutscenes ? i.cutscenes.length : 0}`;
const hasCatalog = new Set();
// What isn't from the Shop, only in Settings: { cat: what one of them is called }
const EXTRA = { slap_gloves: 'Slapfall Glove', slap_effects: 'Slap Effect', slap_badges: 'Slapfall Badge', rng_auras: 'Overcontrol RNG Aura' };
const slapPic = id => `<img class="inv-game" src="games/slapfall/pics/${esc(id)}.webp" alt="" draggable="false">`;
async function loadGames(s) {
  const few = n => n.toLocaleString('en-US', n < 1e6 ? {} : { notation: 'compact', maximumFractionDigits: 1 });
  const quiet = p => p.catch(e => { console.warn('inventory', e); return null; });
  const [slap, rng] = await Promise.all([quiet(orbsCall('slapfall', { action: 'owned' })), quiet(db.collection('rngSaves').doc(s.uid).get().then(d => (d.exists ? d.data() : null)))]);
  const [R, D] = await Promise.all([slap && slap.me ? quiet(import('./games/slapfall/rules.js')) : null, rng && rng.auras ? quiet(import('./games/ocrng/data.js')) : null]);
  if (S !== s) return;
  const add = (cat, label, items) => { if (items.length) s.games.push({ cat, label, items: items.map(item => ({ key: keyOf(cat, item.id), cat, item, name: item.name, look: '', on: !!item.on })) }); };
  if (R) {
    const m = slap.me, day = at => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    add('slap_gloves', 'Slapfall Gloves', R.GLOVES.filter(g => m.gloves.includes(g.id)).map(g => ({ id: g.id, name: g.name, on: m.glove === g.id, note: `Power ${g.power === Infinity ? 'unlimited' : Math.abs(g.power)}`, art: slapPic(g.id) })));
    add('slap_effects', 'Slap Effects', R.EFFECTS.filter(x => m.effects.includes(x.id)).map(x => ({ id: x.id, name: x.name, on: m.effect === x.id, note: x.tier, art: slapPic('fx-' + x.id) })));
    add('slap_badges', 'Slapfall Badges', R.BADGES.filter(x => m.badges[x.id]).map(x => ({ id: x.id, name: x.name, note: `Earned ${day(m.badges[x.id])}`, art: slapPic('badge-' + x.id) })));
  }
  if (D) {
    const have = Object.entries(rng.auras).filter(([, n]) => Number(n) > 0).map(([key, n]) => ({ a: D.auraKey(key), key, n: Number(n) })).filter(x => x.a && x.a.aura).sort((x, y) => y.a.rarity - x.a.rarity);
    add('rng_auras', 'Overcontrol RNG Auras', have.map(({ a, key, n }) => ({ id: key, name: a.name, on: rng.equipped === key, note: `1 in ${few(a.rarity)}${n > 1 ? `, x${few(n)}` : ''}`, art: `<span class="inv-aura" style="--c:${esc(a.aura.c)}"><b>${esc(a.name)}</b></span>` })));
  }
  if (s.games.length) draw(true);
}
function gather() {
  const out = [];
  for (const [cat, def] of kindsHere()) {
    const items = ownedItemsOf(cat).map(item => ({ key: keyOf(cat, item.id), cat, item, name: String(item.name || kindName(cat)), look: lookOf(item), rush: isShopRushItem(item), on: cat !== 'music' && itemWorn(cat, item.id) }));
    if (!hasCatalog.has(cat) && (items.length || def.catalog.length)) hasCatalog.add(cat);
    if (hasCatalog.has(cat)) out.push({ cat, label: def.label, items });
  }
  return S.all ? out.concat(S.games) : out;
}
const sameItems = (a, b) => a.length === b.length && a.every((x, i) => { const y = b[i]; return x.item === y.item && x.look === y.look && x.on === y.on; });
const sameKinds = (a, b) => !!b && a.length === b.length && a.every((k, i) => k.cat === b[i].cat && k.label === b[i].label && sameItems(k.items, b[i].items));
// What of you is in the pictures
const meSig = p => JSON.stringify([displayNameOf(p), p.username, p.avatarUrl, p.avatarColor, p.bannerColor, bannerImageUrl(p), shopPriceOf({ price: 1e6 }), calm()]);

// The order of a view is set when it opens (what you wear first): a card doesn't move away when its button is pressed.
function inOrder(items) {
  const first = S.first, list = items.map((x, i) => ({ x, i, w: first.has(x.key) ? 0 : 1, p: S.sort === 'price' && !EXTRA[x.cat] ? itemCostRank(x.item) : 0 }));
  const by = S.sort === 'name' ? (a, b) => byName.compare(a.x.name, b.x.name) : S.sort === 'price' ? (a, b) => b.p - a.p : () => 0;
  return list.sort((a, b) => a.w - b.w || by(a, b) || a.i - b.i).map(o => o.x);
}
const found = items => (S.find ? items.filter(x => x.name.toLowerCase().includes(S.find)) : items);

// ============================================================
// DRAWING
// ============================================================
// Makes box's children match want ([{ key, sig, html() }]), leaving the ones that didn't change alone.
function patch(box, want) {
  const have = new Map([...box.children].map(n => [n.invKey, n])), keep = new Set(want.map(w => w.key)), fresh = [];
  have.forEach((n, key) => { if (!keep.has(key)) { stopEffects(n); n.remove(); } });
  let at = box.firstElementChild;
  for (const w of want) {
    let n = have.get(w.key);
    if (n && n.invSig === w.sig) { if (n === at) at = at.nextElementSibling; else box.insertBefore(n, at); continue; }
    const t = document.createElement('template');
    t.innerHTML = w.html().trim();
    const made = t.content.firstElementChild;
    made.invKey = w.key; made.invSig = w.sig;
    if (n) { stopEffects(n); if (n === at) at = n.nextElementSibling; n.replaceWith(made); if (made.nextElementSibling !== at) box.insertBefore(made, at); }
    else box.insertBefore(made, at);
    fresh.push(made);
  }
  return fresh;
}
// A moving effect stops when the mouse leaves its card, and a card that's taken off the page never gets that.
const stopEffects = box => box.querySelectorAll('canvas[data-fx]').forEach(c => (c.closest('.shop-item-card') || c.parentElement).dispatchEvent(new MouseEvent('mouseleave')));
// A staff-made item with a part missing has no picture; the rest of the page still shows.
const safe = (art, or = '') => { try { return art(); } catch (e) { return or; } };
const itemIds = new WeakMap();   // (an item staff changed is a new object, so its card is drawn again)
let itemN = 0;
const itemSig = item => { if (!itemIds.has(item)) itemIds.set(item, ++itemN); return itemIds.get(item); };

function colsNow() {
  if (document.body.classList.contains('is-mobile')) return 2;
  return Math.max(2, Math.floor((S.list.clientWidth + GAP) / (CARD_MIN + GAP)));
}

function draw(force) {
  if (!S || !myProfile) return;
  const kinds = gather(), me = meSig(myProfile);
  if (!force && me === S.me && sameKinds(kinds, S.kinds)) return;
  S.kinds = kinds; S.me = me; S.cols = colsNow();
  S.list.style.setProperty('--inv-cols', S.cols);
  const all = kinds.flatMap(k => k.items), rush = all.filter(x => x.rush).length;
  if (!rush) side = 'own'; else if (rush === all.length) side = 'rush';
  const here = sideOf(kinds, side).filter(k => side === 'own' || k.items.length), mine = here.flatMap(k => k.items), limited = mine.filter(x => x.item.winter);
  if (S.filter !== 'all' && !(S.filter === 'limited' ? limited.length : here.some(k => k.cat === S.filter))) S.filter = 'all';
  S.body.classList.toggle('is-empty', !all.length);
  if (!all.length) { drawNothing(); return; }
  // (a title makes the card at the top taller: the items you're looking at stay where they are)
  const at = S.all ? 0 : S.body.scrollTop, y = at && S.list.offsetTop;
  if (!S.all) { drawMe(kinds); drawSlots(kinds); }
  if (y && S.list.offsetTop !== y) S.body.scrollTop = at + S.list.offsetTop - y;
  drawSides(kinds, rush > 0);
  drawChips(here, mine.length, limited.length);
  drawList(here, limited, kinds);
}
const sideOf = (kinds, s) => kinds.map(k => ({ ...k, items: k.items.filter(x => !!x.rush === (s === 'rush')) }));
// The two sides, there once you own something from the Shop Rush. While you search, they say how many match.
function drawSides(kinds, both) {
  S.sides.hidden = !both;
  if (both) patch(S.sides, Object.entries(SIDES).map(([id, label]) => { const n = sideOf(kinds, id).reduce((t, k) => t + found(k.items).length, 0), on = side === id; return { key: id, sig: [n, on].join(), html: () =>
    `<button type="button" class="shop-sec-btn${on ? ' on' : ''}" data-do="side" data-side="${id}" data-f="side:${id}" aria-pressed="${on}">${label} <span class="shop-sec-count">${n.toLocaleString()}</span></button>` }; }));
}

function drawNothing() {
  // staff-made items arrive a moment after the page opens
  const waiting = kindsHere().some(([, d]) => (myProfile[d.ownedField] || []).length) && Date.now() - S.at < 5000;
  if (waiting) { clearTimeout(S.late); S.late = setTimeout(() => draw(true), 5100 - (Date.now() - S.at)); }
  patch(S.list, [waiting ? { key: 'wait', sig: '1', html: () => '<div class="inv-none">Loading your items...</div>' }
    : { key: 'none', sig: '1', html: () => noneHTML('No items', 'Items you get from the Shop, events and the Seasonal Pass appear here.', '<button type="button" class="btn-accent-inline" data-do="shop" data-cat="featured" data-f="shop">Open Shop</button>') }]);
}
const noneHTML = (title, text, button) => `<div class="inv-none"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}${button}</div>`;

function drawMe(kinds) {
  const p = myProfile, on = cat => { const k = kinds.find(x => x.cat === cat); return k ? k.items.filter(x => x.on).map(x => x.item) : []; };
  const [banner] = on('banners'), [plate] = on('nameplates'), [frameItem] = on('profile_frames'), [effect] = on('profile_effects'), [title] = on('titles'), badges = on('badges');
  const [deco] = on('decorations'), [mask] = on('masks'), few = badges.length > 5 ? 4 : 5;
  const sig = [S.me, ...[banner, plate, frameItem, effect, title, deco, mask, ...badges].map(i => (i ? itemSig(i) : 0))].join();
  if (S.meBox.invSig === sig) return;
  const box = S.meBox.cloneNode(false);   // (a new one: wireFxPreviews() listens on it)
  stopEffects(S.meBox);
  S.meBox.replaceWith(box);
  S.meBox = box; box.invSig = sig;
  const pic = bannerImageUrl(p), color = plainBannerColor(p.bannerColor) || p.avatarColor || '#5865f2';
  const bannerCss = pic ? `center / cover no-repeat url("${safe(() => stillPic(pic), pic)}"), ${color}` : banner ? safe(() => bannerGradientCSS(banner), color) : color;
  S.meBox.innerHTML = `<div class="inv-me-banner${!pic && banner && banner.animated && !banner.imageUrl ? ' banner-anim' : ''}" style="background:${esc(bannerCss)}"></div>
    <div class="inv-me-av">${avatarHTML(72, p.avatarColor, initials(p.username), null, p.avatarUrl, deco && deco.id, undefined, mask && mask.id)}</div>
    <div class="inv-me-badges">${badges.slice(0, few).map(b => badgeSvg(b.svg, b.color, 20)).join('')}${badges.length > few ? `<span>+${badges.length - few}</span>` : ''}</div>
    <div class="inv-me-name${plate ? ' has-plate' : ''}">${safe(() => nameplateBgHTML(plate, 'inv-me-plate'))}<span>${esc(displayNameOf(p))}</span></div>
    ${title ? `<div class="inv-me-title">${titleTag(p)}</div>` : ''}
    ${effect && effect.fx ? `<canvas data-fx="${esc(effect.fx)}"></canvas>` : effect ? `<div class="profile-effect-overlay${effect.cssClass ? ' ' + esc(effect.cssClass) : ''}${effect.style ? ' effect-style-' + esc(effect.style) : ''}"${effect.color ? ` style="--custom-particle-color:${esc(effect.color)}"` : ''}>${PROFILE_EFFECT_PARTICLES_HTML}</div>` : ''}
    ${frameItem ? '<div></div>' : ''}`;
  if (frameItem) applyProfileFrameVisual(S.meBox.lastElementChild, frameItem, 'profile-frame-layer');
  wireFxPreviews(S.meBox);
}

const kindName = cat => EXTRA[cat] || SHOP_KIND_LABELS[cat] || SHOP_CATEGORY_DEFS[cat].label;
function drawSlots(kinds) {
  wireFxPreviewsIn(patch(S.slots, kinds.filter(k => k.cat !== 'music').map(k => {
    const on = k.items.filter(x => x.on), many = k.cat === 'badges';
    const says = !on.length ? (BUILT_IN[k.cat] ? 'Default' : 'None') : many && on.length > 1 ? `${on.length} equipped` : on[0].name;
    return { key: k.cat, sig: [S.me, says, S.filter === k.cat, ...on.slice(0, 4).map(x => itemSig(x.item))].join(), html: () => {
      const art = on.slice(0, many ? 4 : 1).map(x => (many && on.length > 1 ? badgeSvg(x.item.svg, x.item.color, 20) : safe(() => bundleTileArt(k.cat, x.item)))).join('') || (BUILT_IN[k.cat] ? BUILT_IN[k.cat]() : '');
      return `<button type="button" class="inv-slot${on.length ? '' : ' is-none'}${art ? '' : ' no-art'}" data-do="slot" data-cat="${esc(k.cat)}" data-f="slot:${esc(k.cat)}" aria-pressed="${S.filter === k.cat}">
        <span class="bnd-art inv-slot-art${many && on.length > 1 ? ' is-many' : ''}" aria-hidden="true">${art}</span>
        <span class="inv-slot-text"><span>${esc(many ? k.label : kindName(k.cat))}</span><b>${esc(says)}</b></span></button>`;
    } };
  })));
}
const wireFxPreviewsIn = els => els.forEach(n => { if (n.querySelector('canvas[data-fx]')) wireFxPreviews(n); });

function drawChips(kinds, total, limited) {
  const chip = (id, label, n) => ({ key: id, sig: [label, n, S.filter === id].join(), html: () =>
    `<button type="button" class="inv-chip${n ? '' : ' is-none'}" data-do="filter" data-cat="${esc(id)}" data-f="chip:${esc(id)}" aria-pressed="${S.filter === id}">${esc(label)} <span>${n.toLocaleString()}</span></button>` });
  patch(S.chips, [chip('all', 'All', total), ...kinds.map(k => chip(k.cat, k.label, k.items.length)), ...(limited ? [chip('limited', 'Limited', limited)] : [])]);
}

const countText = n => `${n.toLocaleString()} ${n === 1 ? 'item' : 'items'}`;
function drawList(kinds, limited, whole) {
  const one = S.filter === 'all' ? (S.find ? { cat: 'all', label: 'All items', items: kinds.flatMap(k => k.items) } : null) : S.filter === 'limited' ? { cat: 'limited', label: 'Limited', items: limited } : kinds.find(k => k.cat === S.filter);
  const groups = (one ? [one] : kinds).map(k => ({ ...k, items: found(k.items) })).filter(k => k.items.length);
  const n = groups.reduce((s, k) => s + k.items.length, 0);
  S.title.textContent = one ? one.label : 'All items';
  S.count.textContent = S.find ? countText(n) : '';
  const sort = SORTS.find(x => x[0] === S.sort)[1];
  if (S.sortBtn.dataset.on !== S.sort) { S.sortBtn.dataset.on = S.sort; S.sortBtn.innerHTML = `${esc(sort)}${CARET}`; S.sortBtn.setAttribute('aria-label', `Sort: ${sort}`); }
  if (!groups.length) {
    const other = side === 'own' ? 'rush' : 'own', there = S.find ? sideOf(whole, other).reduce((t, k) => t + found(k.items).length, 0) : 0;
    patch(S.list, [there
      ? { key: 'none', sig: 'there' + S.find + there, html: () => noneHTML(`No match for "${S.findBox.value.trim()}" in ${SIDES[side]}`, '', `<button type="button" class="btn-secondary" data-do="side" data-side="${other}" data-f="there">Show ${there.toLocaleString()} in ${SIDES[other]}</button>`) }
      : S.find
      ? { key: 'none', sig: 'find' + S.find, html: () => noneHTML(`No items match "${S.findBox.value.trim()}"`, '', '<button type="button" class="btn-secondary" data-do="clear" data-f="clear">Clear search</button>') }
      : { key: 'none', sig: one.cat, html: () => noneHTML(`You have no ${one.label.toLowerCase()}`, '', `<button type="button" class="btn-accent-inline" data-do="shop" data-cat="${esc(one.cat)}" data-f="shop">Open Shop</button>`) }]);
    return;
  }
  patch(S.list, groups.map(k => ({ key: 'g:' + (one ? 'one:' : '') + k.cat, sig: k.label, html: () =>
    `<section class="inv-group" aria-label="${esc(k.label)}">${one ? '' : '<div class="inv-group-head"></div>'}<div class="inv-grid"></div><div class="inv-foot"></div></section>` })));
  groups.forEach((k, i) => {
    const box = S.list.children[i], max = one ? S.max : S.cols * 2, shown = inOrder(k.items).slice(0, max), left = k.items.length > shown.length;
    if (!one) {
      patch(box.firstElementChild, [{ key: 'h', sig: k.label, html: () => `<h3>${esc(k.label)}</h3>` }, { key: 'n', sig: String(k.items.length), html: () => `<span>${k.items.length.toLocaleString()}</span>` },
        ...(left ? [{ key: 'b', sig: '1', html: () => `<button type="button" class="inv-all" data-do="filter" data-cat="${esc(k.cat)}" data-f="all:${esc(k.cat)}" aria-label="Show all ${esc(k.label)}">Show all</button>` }] : [])]);
    }
    wireFxPreviewsIn(patch(box.querySelector('.inv-grid'), shown.map(card)));
    patch(box.lastElementChild, one && left ? [{ key: 'n', sig: String(shown.length) + '/' + k.items.length, html: () => `<span>${shown.length.toLocaleString()} of ${k.items.length.toLocaleString()}</span>` },
      { key: 'b', sig: '1', html: () => '<button type="button" class="btn-secondary" data-do="more" data-f="more">Show more</button>' }] : []);
  });
}

function noteOf(x) {
  const i = x.item;
  if (EXTRA[x.cat]) return x.on ? '' : i.note;
  if (S.sort === 'price' && itemCents(i)) return gubbyText(itemUnits(i));
  if (S.sort === 'price' && Number(i.price) > 0) return `${fmtOrbs(shopPriceOf(i))} Orbs`;
  if (S.filter === 'limited' || (S.filter === 'all' && S.find)) return kindName(x.cat);
  if (x.cat === 'titles' && !i.winter) return i.section || 'Earned';
  return [i.winter ? 'Limited' : '', i.animated && x.cat !== 'profile_effects' && x.cat !== 'themes' ? 'Animated' : ''].filter(Boolean).join(', ');
}
function musicState(id) {
  const cur = !!(musicTrack && musicTrack.id === id && musicAudio);
  return cur ? (!musicPaused && !musicAudio.paused ? 'playing' : 'paused') : 'idle';
}
function card(x) {
  const busy = S.busy.has(x.key), note = noteOf(x), mstate = x.cat === 'music' ? musicState(x.item.id) : '';
  return { key: x.key, sig: [S.me, itemSig(x.item), x.look, x.on, busy, note, mstate].join('|'), html: () => {
    const { cat, item, name } = x, key = esc(x.key), art = `<span class="pw-art">${EXTRA[cat] ? item.art : safe(() => wishTileArt(cat, item, myProfile))}</span>`;
    const main = EXTRA[cat] ? '' : cat === 'avatar' ? `<div class="inv-do"><button type="button" class="sic-btn is-owned" data-do="customize" data-f="customize:${key}" aria-label="Customize with ${esc(name)}">Customize</button></div>` : cat === 'music' ? `<div class="sic-music-controls inv-do" data-mstate="${mstate}">${musicCardControlsHTML(mstate !== 'idle', mstate === 'playing')}</div>`
      : `<div class="inv-do">${cat === 'pings' ? `<button type="button" class="sic-btn is-owned" data-do="test" data-f="test:${key}" aria-label="Test ${esc(name)}">Test</button>` : ''}
        <button type="button" class="sic-btn ${x.on ? 'is-equipped' : 'is-owned'}" data-do="equip" data-f="equip:${key}" aria-label="${x.on ? 'Unequip' : 'Equip'} ${esc(name)}"${busy ? ' aria-disabled="true" aria-busy="true"' : ''}>${x.on ? 'Unequip' : 'Equip'}</button></div>`;
    return `<div class="inv-card shop-item-card${x.on ? ' is-on' : ''}" role="group" aria-label="${esc(name)}, ${esc(kindName(cat))}${x.on ? ', equipped' : ''}" data-cat="${esc(cat)}" data-item="${esc(item.id)}" data-key="${key}">
      ${item.desc ? `<button type="button" class="inv-pic" data-do="about" data-f="about:${key}" title="Description" aria-label="Description of ${esc(name)}">${art}</button>` : `<div class="inv-pic">${art}</div>`}
      ${itemCutscenes(item).length ? `<button type="button" class="inv-cuts" data-do="cuts" data-f="cuts:${key}" title="Replay cutscenes" aria-label="Replay the cutscenes of ${esc(name)}" aria-haspopup="menu">${PLAY_ICON}</button>` : ''}
      <div class="inv-name" title="${esc(name)}"><span${cat === 'fonts' ? '' : shopTitleFontAttr(item)}>${esc(name)}</span></div>
      <div class="inv-note">${x.on ? `<b>Equipped</b>${note ? ', ' : ''}` : ''}${esc(note)}</div>
      ${main}</div>`;
  } };
}

// ============================================================
// PRESSING THINGS
// ============================================================
function newView() { S.max = PAGE; S.first = wornNow(); draw(true); }
function clearFind() { S.findBox.value = ''; S.find = ''; newView(); S.findBox.focus({ preventScroll: true }); }
function calm() { return document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches; }

function setFilter(cat, from) {
  S.filter = cat;
  newView();
  const chip = [...S.chips.children].find(c => c.dataset.cat === S.filter), box = S.chips.getBoundingClientRect();
  if (chip) {
    const r = chip.getBoundingClientRect();
    if (r.left < box.left + 16 || r.right > box.right - 16) S.chips.scrollLeft += r.left - box.left - 16;
    if (from === 'all') chip.focus({ preventScroll: true });
  }
  // the filters stay at the top of the page while you scroll; the new list starts right under them
  if (S.all) { const up = S.body.offsetTop + S.chips.offsetTop - 12; if (S.scroll.scrollTop > up) S.scroll.scrollTop = up; return; }
  const top = S.list.parentElement.querySelector('.inv-head').offsetTop - S.chips.offsetHeight, y = S.body.scrollTop;
  if (y > top) S.body.scrollTop = top;
  else if (from === 'slot' && S.list.offsetTop - y > S.body.clientHeight * 0.6) S.body.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' });
}

function equip(x) {
  const s = S, { cat, item, key, on } = x;
  if (s.busy.has(key)) return;
  s.busy.add(key);
  draw(true);
  // (taking off something that isn't worn anymore by now would take off what replaced it)
  queue = queue.then(() => (myUid === s.uid && !(on && !itemWorn(cat, item.id)) ? Promise.race([equipShopItem(cat, item.id, on), new Promise(r => setTimeout(r, 15000))]) : null)).catch(e => console.error(e)).then(async () => {
    // (some kinds change on your profile a moment after the save)
    for (let i = 0; i < 20 && myUid === s.uid && myProfile && itemWorn(cat, item.id) === on; i++) await new Promise(r => setTimeout(r, 50));
    s.busy.delete(key);
    if (S === s && showing(s.el) && myUid === s.uid) draw(true);
  });
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b || !S || !S.body.contains(b)) return;
  const box = b.closest('.inv-card'), x = box && S.kinds.flatMap(k => k.items).find(i => i.key === box.dataset.key), what = b.dataset.do;
  if (what === 'filter') setFilter(b.dataset.cat, b.classList.contains('inv-all') ? 'all' : 'chip');
  else if (what === 'slot') {   // (goes to the side where what you wear is)
    const k = S.kinds.find(x => x.cat === b.dataset.cat), l = k ? k.items : [], on = l.find(x => x.on) || l.find(x => !!x.rush === (side === 'rush')) || l[0];
    side = on && on.rush ? 'rush' : 'own';
    setFilter(b.dataset.cat, 'slot');
  }
  else if (what === 'side') { side = b.dataset.side; if (b.dataset.f === 'there') S.filter = 'all'; newView(); }
  else if (what === 'more') showMore();
  else if (what === 'clear') clearFind();
  else if (what === 'shop') { if (S.all) closeModal('settings-modal'); openShopAt(b.dataset.cat); }
  else if (what === 'sort') showButtonMenu(b, SORTS.map(([id, label]) => ({ label, on: S.sort === id, run: () => { if (!S || !myProfile) return; S.sort = id; newView(); S.sortBtn.focus({ preventScroll: true }); } })));
  else if (!x) return;
  else if (what === 'equip') equip(x);
  else if (what === 'customize') { closeModal('settings-modal'); openCustomizeAt({ half: 'avatar', item: x.item.id }); }
  else if (what === 'about') openShopDesc(x.cat, x.item.id);
  else if (what === 'test') { previewPingAudio(x.item.src); eggFindOnce('customping'); }
  else if (what === 'cuts') showButtonMenu(b, itemCutscenes(x.item).map((c, n) => ({ label: `Replay ${c.label}`, run: () => replayCutscene(x.cat, x.item.id, n) })));
  // Music buttons: syncMusicCardsUI() redraws them while you're here, with handlers of its own
  else if (!b.onclick && b.dataset.action === 'm_play') musicSync(x.item.id);
  else if (!b.onclick && b.dataset.action === 'm_toggle') musicPauseToggle();
  else if (!b.onclick && b.dataset.action === 'm_stop') musicStop();
}
function showMore() {
  const had = S.max;
  S.max += PAGE;
  draw(true);
  if (!S.list.querySelector('[data-do="more"]')) {   // (the last of them: the button is gone)
    const next = S.list.querySelectorAll('.inv-card')[had], b = next && next.querySelector('.inv-do button');
    if (b) b.focus({ preventScroll: true });
  }
}
