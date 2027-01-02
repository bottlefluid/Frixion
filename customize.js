// The Avatar half of the Customize page: your F6 body on its island, everything there is to wear, trying it on, buying it.
// script.js loads this when the page is opened and calls open(el, want); refreshCustomize() calls refresh() after anything
// that can change what it shows; leave() saves what is waiting and gives the 3D back. script.js's functions and consts are
// reached by name. K is its avatarKit (games/avatar/items.js): the groups, the limits and what a look may hold.
//
// Two things make up what you see: S.look, what you wear (only things you own, and the only thing that is ever saved), and
// S.tried, what you are trying on. A tried one goes over what you wear and what you wear comes back when it's taken off.
const PAGE = 60, SAVE_MS = 600, KEEP_MS = 300000, STACK = 560;   // (narrower than STACK: the avatar goes on top, like on a phone)
const SORTS = [['new', 'Newest'], ['low', 'Price, low to high'], ['high', 'Price, high to low'], ['name', 'Name']];
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const svg = (d, n = 18, w = 2.2) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { cross: svg('M6 6l12 12M18 6L6 18', 16, 2.4), plus: svg('M12 5v14M5 12h14', 34, 1.8), sort: svg('M7 5v14M7 19l-3.5-3.5M7 19l3.5-3.5M17 19V5M17 5l-3.5 3.5M17 5l3.5 3.5'), dots: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>' };
// How close the camera comes for a group (0 to 1), and which side of you it shows
const AIM = { head: [0.8], face: [0.95], hair: [0.8], hat: [0.7], facewear: [0.95], neck: [0.7], shoulder: [0.5], shirt: [0.32], tshirt: [0.4], front: [0.4], back: [0.3, 2.6], waist: [0.22] };
// The quick choices on Skin Color
const SETS = { skin: ['Skin', ['head', 'armL', 'armR']], shirt: ['Shirt', ['torso']], pants: ['Pants', ['legL', 'legR']], all: ['Whole body', ['head', 'torso', 'armL', 'armR', 'legL', 'legR']] };

let K = null, S = null, box = null;      // S: this visit (a new one starts for each account). box: where the page is drawn
let gen = 0, frame = 0, later = null;    // which open() is the latest; a draw that's coming; what to open once your profile is in
let kept = null;                         // the tab and what was tried on, for when you're back within a few minutes
let cssReady = null;

function loadCss() {
  if (!cssReady) cssReady = new Promise((ok, bad) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'customize.css?v=3'; l.onload = ok;
    l.onerror = () => { cssReady = null; l.remove(); bad(new Error('customize.css did not load')); };
    document.head.appendChild(l);
  });
  return cssReady;
}
const showing = el => el.isConnected && !el.closest('.hidden');
const staff = () => !sfMode && platformRank(myProfile) >= 1;

export async function open(el, want = null) {
  const turn = ++gen;
  box = el;
  if (S && S.el === el && S.uid === myUid) { if (want) go(want); refresh(); return; }
  if (!S) el.innerHTML = '<div class="mp-body"><div class="empty">Loading your avatar...</div></div>';
  try {
    await Promise.all([loadCss(), ensureAvatarItems()]);
    K = avatarKit || await loadAvatarKit();
  } catch (e) {
    console.error(e);
    if (turn === gen) el.innerHTML = '<div class="mp-body"><div class="empty">Your avatar could not load. Check your connection and open this page again.</div></div>';
    return;
  }
  if (turn === gen && showing(el)) start(el, want);
}
export function refresh() {
  if (!box || !K || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!box || !showing(box)) return;
    if (!S || S.uid !== myUid) start(box, later); else draw();
  });
}
export function leave() {
  gen++;
  if (S) { flush(); kept = { uid: S.uid, tab: S.tab, group: S.group, tried: S.tried, at: Date.now() }; }
  wipe();
  box = null; later = null;
  const make = $('cz-create'); if (make) make.classList.add('hidden');
}

// Nothing of a visit stays: not the 3D, not what listens for the page
function wipe() {
  if (!S) return;
  const s = S; S = null;
  clearTimeout(s.wait); clearTimeout(s.sayT);
  s.size.disconnect(); s.eye.disconnect(); s.watch.disconnect();
  document.removeEventListener('visibilitychange', flushHidden); window.removeEventListener('pagehide', flushHidden);
  film.length = 0; recipes.clear(); asked.clear();   // (the next account that signs in here looks the makers up again)
  if (s.stage) s.stage.dispose();
  s.el.innerHTML = '';
}
const flushHidden = e => { if (e.type === 'pagehide' || document.hidden) flush(); };

function start(el, want) {
  wipe();
  if (!myUid || !myProfile) { later = want; return; }   // (refresh() starts it when your profile is in)
  later = null;
  el.innerHTML = `<div class="cza">
    <section class="cza-side" aria-label="Your avatar">
      <div class="cza-stage"><div class="cza-view"><span class="cza-f6">F6</span><span class="cza-say" role="status"></span></div>
        <div class="cza-worn" role="group" aria-label="Wearing"></div></div>
      <div class="cza-try" role="group" aria-label="Trying on"></div>
    </section>
    <section class="cza-main" aria-label="Avatar items">
      <div class="cza-tabs" role="tablist" aria-label="Kinds of items">${K.TABS.map(t => `<button type="button" class="cza-tab" role="tab" id="cza-tab-${t.id}" aria-controls="cza-list" data-do="tab" data-id="${t.id}" data-f="tab:${t.id}">${esc(t.name)}</button>`).join('')}<i class="cza-under" aria-hidden="true"></i></div>
      <div class="cza-bar"><div class="cza-groups" role="group" aria-label="Groups"></div><span class="cza-count" role="status"></span>
        <div class="cza-tools"><button type="button" class="cza-sort hidden" data-do="sort" data-f="sort" aria-haspopup="menu">${ICON.sort}</button>
          <input type="text" class="cza-find" data-f="find" maxlength="60" placeholder="Search" aria-label="Search avatar items" autocomplete="off" spellcheck="false"></div></div>
      <div class="cza-list" id="cza-list" role="tabpanel"></div>
    </section></div>`;
  const at = c => el.querySelector('.cza-' + c), back = kept && kept.uid === myUid && Date.now() - kept.at < KEEP_MS ? kept : null;
  S = { el, uid: myUid, root: el.firstElementChild, tab: 'all', group: '', find: '', sort: 'new', max: PAGE, look: null, tried: back ? back.tried : [], now: null, limbs: [...SETS.skin[1]],
    dirty: false, saving: 0, before: null, wait: 0, sayT: 0, buying: false, entering: true, stack: null, stage: null, flat: false, worn: '', enter: null, cheer: null, rebuild: false, aimed: null, want: null, show: '', back: '',
    view: at('view'), say: at('say'), wornBox: at('worn'), tryBox: at('try'), tabs: at('tabs'), under: at('under'), groups: at('groups'), count: at('count'), findBox: at('find'), sortBtn: at('sort'), list: at('list') };
  S.look = mine();
  S.root.addEventListener('click', onClick);
  S.root.addEventListener('keydown', onKey);
  S.root.addEventListener('animationend', e => { const c = e.target.closest('.cza-card'); if (c) c.classList.remove({ 'cza-in': 'is-new', 'cza-here': 'is-here' }[e.animationName] || 'x'); });
  S.root.addEventListener('error', e => { const u = e.target.dataset && e.target.dataset.pic; if (u && !lost.has(u)) { lost.add(u); draw(); } }, true);   // (a picture that's gone is taken again here)
  S.findBox.addEventListener('input', () => { S.find = S.findBox.value.trim().toLowerCase(); S.max = PAGE; top(); draw(); if (S.find === 'nothing') eggFindOnce('emptypockets'); });
  keepFocus();
  S.eye = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { S.eye.unobserve(e.target); film.push(e.target.dataset.shot); roll(); } }), { rootMargin: '200px' });
  S.size = new ResizeObserver(layout);
  S.size.observe(S.root); S.size.observe(S.tabs);
  document.addEventListener('visibilitychange', flushHidden); window.addEventListener('pagehide', flushHidden);
  layout();
  if (back) { S.tab = back.tab; S.group = back.group; }
  if (want) go(want); else draw();
  startStage();
}

function layout() {
  if (!S) return;
  const w = S.root.clientWidth;
  if (!w) { if (!showing(S.el)) leave(); return; }   // (its size is 0 once another page is open)
  const stack = w < STACK;
  if (stack !== S.stack) { S.stack = stack; S.root.classList.toggle('is-stack', stack); }
  S.root.style.setProperty('--cza-h', S.root.clientHeight + 'px');
  underline(); foot();
}
function underline() {
  const on = S.tabs.querySelector('[aria-selected="true"]'); if (!on) return;
  S.under.style.left = on.offsetLeft + 'px'; S.under.style.width = on.offsetWidth + 'px';
}
const top = () => { (S.stack ? S.root : S.list).scrollTop = 0; };

// A redrawn card is a new element: whatever had the focus in it gets it again.
function keepFocus() {
  let last = null;
  const s = S;
  s.root.addEventListener('focusin', e => { const f = e.target.dataset.f; last = f ? { el: e.target, f, box: e.target.closest('[role="group"], [role="tabpanel"]') } : null; });
  s.root.addEventListener('pointerdown', e => { if (!e.target.closest('button, input')) last = null; });
  s.watch = new MutationObserver(() => {
    if (!last || last.el.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    const { f, box: b } = last, all = [...s.root.querySelectorAll('[data-f]')], at = n => all.find(x => x.dataset.f === n && !x.disabled);
    const again = at(f) || (b && b.isConnected && b.querySelector('button')) || at('i:' + (f === 'buy' ? s.back : f.split(':')[1])) || s.list.querySelector('button');
    last = null;
    if (again) again.focus({ preventScroll: true });
  });
  s.watch.observe(s.root, { childList: true, subtree: true });
}

// ============================================================
// WHAT YOU WEAR AND WHAT YOU TRY ON
// ============================================================
const own = () => new Set(Array.isArray(myProfile.ownedAvatar) ? myProfile.ownedAvatar : []);
const pending = id => shopPendingKeys().has('avatar:' + id);
const isOn = id => K.isWorn(S.now || S.look, id);
const forSale = it => !!it && !it.disabled && !own().has(it.id);
// a look with only what's in `has` (Dance and Wave are everyone's)
function onlyOwned(l, has = own()) {
  const o = { colors: l.colors, wear: l.wear.filter(id => has.has(id)), moves: {}, emotes: l.emotes.filter(id => has.has(id) || K.isFreeEmote(id)) };
  for (const m of K.MOVES) if (has.has(l.moves[m])) o.moves[m] = l.moves[m];
  return o;
}
const mine = () => onlyOwned(K.cleanLook(myProfile.avatar, avatarItemOf));
const onTop = (l, it) => (K.isWorn(l, it.id) ? l : K.putOn(l, it, avatarItemOf));
const shown = () => S.tried.reduce((l, id) => { const it = avatarItemOf(id); return it ? onTop(l, it) : l; }, S.look);
const mapOf = l => new Map(K.lookIds(l).map(id => [id, avatarItemOf(id)]).filter(x => x[1]));
// the same clothes in another order are the same look; the emotes have an order (it's the one of the ring in the games)
const seenSig = l => JSON.stringify([l.colors, [...l.wear].sort(), l.moves]), sigOf = l => seenSig(l) + l.emotes;
const shirt = () => K.shirtColorFor(displayNameOf(myProfile) || myUid);   // (the color the games give you too)
const partColor = (l, k) => l.colors[k] || (k === 'torso' ? shirt() : k[0] === 'l' ? K.PANTS : K.SKIN);

function tryOn(it) {
  S.tried = [...S.tried.filter(id => id !== it.id), it.id];
  const l = shown();
  S.tried = S.tried.filter(id => K.isWorn(l, id));   // (what had to make room for it isn't tried on anymore)
  S.enter = it;
}
function wear(it) {
  const l = onTop(S.look, it);
  S.look = l; S.enter = it;
  // something you're trying on in its place comes off: first of the same kind, then the oldest
  while (S.tried.length && !K.isWorn(shown(), it.id)) {
    const same = S.tried.find(id => (avatarItemOf(id) || {}).group === it.group) || S.tried[0];
    S.tried = S.tried.filter(id => id !== same);
  }
}
function pick(it) {
  const mineToo = own().has(it.id), on = isOn(it.id);
  if (mineToo && on && K.isMove(it.group)) { play(it.group); return; }   // (an animation you wear plays again)
  if (!mineToo) { if (on) S.tried = S.tried.filter(id => id !== it.id); else tryOn(it); draw(); return; }
  if (on) changed(K.takeOff(S.look, it.id));
  else { const was = S.look; wear(it); const l = S.look; S.look = was; changed(l); }
}
function takeOff(id) {
  if (S.tried.includes(id)) { S.tried = S.tried.filter(x => x !== id); draw(); } else changed(K.takeOff(S.look, id));
}
// The standard animation of a group: the bought one comes off
function standard(m) {
  S.tried = S.tried.filter(id => (avatarItemOf(id) || {}).group !== m);
  const l = K.takeOff(S.look, S.look.moves[m] || '');
  changed(l); play(m);
}
function play(kind, id = '') { if (S.stage) S.stage.demo(kind, id); }

// ---- saving ----
function say(word) {
  clearTimeout(S.sayT); S.say.textContent = word; S.say.classList.toggle('on', !!word);
  if (word === 'Saved') { const s = S; s.sayT = setTimeout(() => s.say.classList.remove('on'), 2200); }
}
function changed(l) {
  const same = sigOf(l) === sigOf(S.look); S.look = l;
  if (!same) { S.dirty = true; say('Saving'); clearTimeout(S.wait); S.wait = setTimeout(flush, SAVE_MS); }
  draw();
}
function flush() {
  const s = S;
  if (!s || !s.dirty) return;
  clearTimeout(s.wait); s.dirty = false;
  if (myUid !== s.uid || !myProfile) return;
  s.saving++; s.before = { sig: sigOf(mine()), until: Infinity };
  // (saveAvatarLook() sends them one after another, so the last change is what stays)
  Promise.race([saveAvatarLook(s.look), new Promise(r => setTimeout(r, 20000, false))]).catch(e => { console.error(e); return false; }).then(ok => {
    s.saving--; s.before.until = Date.now() + 5000;   // (your profile as it was before the save can still come in for a moment)
    if (S !== s || s.saving || s.dirty || myUid !== s.uid || !myProfile) return;
    if (!ok) { s.before = null; s.look = mine(); }
    say(ok ? 'Saved' : ''); draw();
  });
}

// What happened outside this page: a change from another device, something bought or delivered, an item staff took down.
function sync() {
  if (!S.dirty && !S.saving) {
    const l = mine(), sig = sigOf(l);
    if (sig !== sigOf(S.look) && !(S.before && S.before.sig === sig && Date.now() < S.before.until)) S.look = l;
  }
  const has = own(); let l = S.look;
  for (const id of [...S.tried]) {
    const it = avatarItemOf(id);
    if (has.has(id) && it) { const keep = S.look; S.tried = S.tried.filter(x => x !== id); S.look = l; wear(it); l = S.look; S.look = keep; S.enter = null; S.cheer = it; }
    else if (it ? it.disabled : avatarItemsState !== 'wait') S.tried = S.tried.filter(x => x !== id);
  }
  if (sigOf(l) !== sigOf(S.look)) { S.look = l; S.dirty = true; say('Saving'); clearTimeout(S.wait); S.wait = setTimeout(flush, SAVE_MS); }
}

// ============================================================
// GOING SOMEWHERE
// ============================================================
const tabNow = () => K.TABS.find(t => t.id === S.tab), tabOf = g => K.TABS.find(t => t.groups && t.groups.includes(g));
const firstGroup = t => (!t.groups ? '' : ['clothing', 'accessories'].includes(t.id) ? 'all' : t.groups[0]);
function view(tab, group) {
  const t = K.TABS.find(x => x.id === tab) || K.TABS[0];
  S.tab = t.id; S.group = group && t.groups && (group === 'all' || t.groups.includes(group)) ? group : firstGroup(t);
  S.max = PAGE; S.entering = true; aim(); top();
}
function aim() {
  if (!S.stage) return;
  const [z = 0, yaw = -0.4] = AIM[S.group] || [], was = S.aimed || [0, -0.4]; S.aimed = [z, yaw];
  if (z !== was[0]) S.stage.zoom(z);
  if (yaw !== was[1]) S.stage.face(yaw);
}
// want: { item, tab, group }, each optional
function go(want) {
  const id = want.item && (want.item.id || want.item), it = id && avatarItemOf(id), g = it ? it.group : want.group, t = g ? tabOf(g) : K.TABS.find(x => x.id === want.tab);
  S.want = id && !it && avatarItemsState === 'wait' ? want : null;   // (staff-made items arrive a moment after the page opens)
  if (t) view(t.id, g);
  if (it) { S.find = S.findBox.value = ''; S.show = 'i:' + it.id; if (forSale(it) && !isOn(it.id)) tryOn(it); }
  draw();
}

// ============================================================
// THE STAGE
// ============================================================
// (another address after a failure: some browsers remember a failed import)
const fails = {};
const part = f => import(`./games/avatar/${f}.js${fails[f] ? '?try=' + fails[f] : ''}`).catch(e => { fails[f] = (fails[f] || 0) + 1; throw e; });
async function startStage() {
  const s = S;
  let cv = null;
  try {
    const m = await part('stage');
    if (S !== s) return;
    cv = document.createElement('canvas');
    cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Your avatar');
    s.view.prepend(cv);
    s.stage = m.createStage(cv, { look: s.now, items: mapOf(s.now), shirt: shirt(), name: displayNameOf(myProfile), calm: fxStill, covered: () => !!$('avatar-maker') });
    s.worn = wornSig(s.now) + shirt(); s.enter = null;
    aim(); foot();
    cv.addEventListener('webglcontextlost', () => { if (S === s && s.stage) { s.stage.dispose(); s.stage = null; cv.remove(); s.lostAt ? noStage(s) : (s.lostAt = 1, setTimeout(() => { if (S === s) startStage(); }, 800)); } });
  } catch (e) {
    console.warn('No 3D here, so the avatar is drawn flat.', e);
    if (cv) cv.remove();
    if (S === s) noStage(s);
  }
}
function noStage(s) { s.flat = true; s.worn = ''; dress(); }
const wornSig = l => seenSig(l) + K.lookIds(l).map(id => id + madeOf(avatarItemOf(id))).sort();
// The avatar moves up to make room for what lies over the bottom of its stage
function foot() {
  const h = (S.tried.length && !S.stack ? S.tryBox : S.wornBox).offsetHeight;
  S.root.style.setProperty('--cza-foot', h + 'px'); S.root.style.setProperty('--cza-low', (S.stack ? S.tryBox.offsetHeight : 0) + 'px');
  if (S.stage) S.stage.inset(h);
}
// Puts what S.now says on the stage, when that changed
function dress() {
  const sig = wornSig(S.now) + shirt();
  if (S.flat) {
    if (sig === S.worn) return; S.worn = sig;
    let f = S.view.querySelector('.cza-flat'); if (!f) { f = document.createElement('div'); f.className = 'cza-flat'; S.view.prepend(f); }
    f.innerHTML = flatSVG({ look: S.now }); return;
  }
  if (!S.stage) return;
  const it = S.enter, cheer = S.cheer; S.enter = S.cheer = null;
  if (sig !== S.worn) {
    S.worn = sig; S.stage.dress(S.now, mapOf(S.now), it && isOn(it.id) ? it : null);
    if (S.rebuild && !fxStill()) S.stage.assemble();
  }
  S.rebuild = false;
  if (cheer && !fxStill()) { if (K.isMove(cheer.group) || cheer.group === 'emote') play(cheer.group, cheer.id); else S.stage.demo('jump', '', 1.5); }   // (it's yours: a jump for joy)
}

// ============================================================
// PICTURES
// ============================================================
// The F6 body drawn flat, 10 to a stud, facing you (so its left arm is on your right).
const FLAT = { legR: [10, 32.5, 10, 20], legL: [20, 32.5, 10, 20], torso: [10, 12.5, 20, 20], armR: [0, 12.5, 10, 20], armL: [30, 12.5, 10, 20], head: [13.75, 0, 12.5, 12.5] };
const SMILE = '<path d="M17.7 4.1v2.2M22.3 4.1v2.2M17.2 8.1c1.5 1.7 4.1 1.7 5.6 0" fill="none" stroke="#111" stroke-width="1.1" stroke-linecap="round"/>';
// What a group covers: whole parts of the body, or a shape over it (under: behind it)
const COVERS = { head: ['head'], shirt: ['torso', 'armL', 'armR'], pants: ['legL', 'legR'] };
const OVER = {
  face: '<path d="M17.3 3.6v2.8M22.7 3.6v2.8M16.6 8.3c1.9 2.2 4.9 2.2 6.8 0" class="cza-stroke"/>',
  hair: '<path d="M12.3 7.5V3A4.5 4.5 0 0 1 16.8-1.5h6.4A4.5 4.5 0 0 1 27.7 3v4.5l-2.6-3.6-3 1.3-3.6-1.3-3.2 1.3z"/>',
  hat: '<path d="M14.8-.8v-5.7A1.5 1.5 0 0 1 16.3-8h7.4a1.5 1.5 0 0 1 1.5 1.5v5.7h3.3a.8.8 0 0 1 .8.8v.7a.8.8 0 0 1-.8.8h-17a.8.8 0 0 1-.8-.8V0a.8.8 0 0 1 .8-.8z"/>',
  facewear: '<path d="M13.6 4.3h12.8M14.7 4.3h4.3v2.4a1.2 1.2 0 0 1-1.2 1.2h-1.9a1.2 1.2 0 0 1-1.2-1.2zM21 4.3h4.3v2.4a1.2 1.2 0 0 1-1.2 1.2h-1.9A1.2 1.2 0 0 1 21 6.7z" class="cza-stroke"/>',
  neck: '<path d="M13 11.3h14a.9.9 0 0 1 .9.9v2.4a.9.9 0 0 1-.9.9h-2.4v5.3h-3.8v-5.3H13a.9.9 0 0 1-.9-.9v-2.4a.9.9 0 0 1 .9-.9z"/>',
  tshirt: '<rect x="15.2" y="17" width="9.6" height="9.6" rx="1.4"/>',
  shoulder: '<path d="M-1 15.5V13a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v2.5zM29 15.5V13a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v2.5z"/>',
  front: '<path d="M13.5 13v6M26.5 13v6" class="cza-stroke"/><rect x="12.6" y="18.5" width="14.8" height="11" rx="1.8"/>',
  waist: '<rect x="9.2" y="28.6" width="21.6" height="4.4" rx="1.1"/><rect x="17.6" y="27.9" width="4.8" height="5.8" rx="1.1"/>',
};
const UNDER = { back: '<path d="M9 14C2 6-3.5 6.5-4 7c1 3 .5 4 0 6 1.5 1.5 1.5 3 1 5 2 1 2.5 2.5 2.5 4.5 3 .5 6-.5 9.5-3.5zM31 14c7-8 12.5-7.5 13-7-1 3-.5 4 0 6-1.5 1.5-1.5 3-1 5-2 1-2.5 2.5-2.5 4.5-3 .5-6-.5-9.5-3.5z"/>' };
function flatSVG({ look = null, group = '' } = {}) {
  const on = COVERS[group] || [], part = ([k, [x, y, w, h]], i) => `<rect x="${x + 0.4}" y="${y + 0.4}" width="${w - 0.8}" height="${h - 0.8}" rx="1.5" class="cza-part${on.includes(k) ? ' is-mark' : ''}" style="--i:${i}${look ? `;fill:${partColor(look, k)}` : ''}"/>`;
  return `<svg viewBox="-5 -9 50 63" class="cza-body" aria-hidden="true">${UNDER[group] ? `<g class="is-mark cza-extra">${UNDER[group]}</g>` : ''}${Object.entries(FLAT).map(part).join('')}${look ? SMILE : OVER[group] ? `<g class="is-mark cza-extra">${OVER[group]}</g>` : ''}</svg>`;
}

// What an item is made of, as a short text: a new picture is only taken when that changes (its name or price can change too)
const madeIds = new WeakMap();
function madeOf(it) {
  if (!it) return '';
  if (!madeIds.has(it)) { const { name, desc, price, disabled, featured, createdAt, createdBy, ...rest } = it, s = JSON.stringify(rest); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; madeIds.set(it, h.toString(36)); }
  return madeIds.get(it);
}
// Pictures taken here with photo.js, one after another, when they come into view. They're kept while Frixion is open.
const shots = new Map(), recipes = new Map(), film = [], lost = new Set();
let rolling = false;
function artHTML(key, group, what) {
  if (shots.get(key)) return `<img src="${esc(shots.get(key))}" alt="" draggable="false">`;
  if (!shots.has(key)) recipes.set(key, what);
  return `<span class="cza-blank" data-shot="${esc(key)}">${flatSVG({ group })}</span>`;
}
const picHTML = u => `<img src="${esc(u)}" data-pic="${esc(u)}" alt="" loading="lazy" decoding="async" draggable="false">`;
const itemArt = it => (it.pic && !lost.has(it.pic) ? picHTML(it.pic) : artHTML(`${it.id}:${madeOf(it)}`, it.group, () => ({ item: it })));
async function roll() {
  if (rolling || !S || S.flat) return;
  rolling = true;
  while (S && film.length) {
    if (S.flat) break;
    if (!S.stage || S.stage.building) { await new Promise(r => setTimeout(r, 200)); continue; }   // (the avatar puts itself together first)
    const key = film.shift(), what = recipes.get(key);
    if (!what || shots.has(key)) continue;
    let url = '';
    try {
      const c = await (await part('photo')).photo(what());
      url = await new Promise(ok => c.toBlob(b => ok(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.9));
    } catch (e) { console.warn('A picture could not be made.', e); }
    if (url) shots.set(key, url);   // (without one it's tried again the next time the tile is drawn)
    recipes.delete(key);
    if (S && url) S.root.querySelectorAll('[data-shot]').forEach(n => { if (n.dataset.shot === key) n.outerHTML = `<img src="${esc(url)}" class="is-fresh" alt="" draggable="false">`; });
    await new Promise(r => setTimeout(r, 40));
  }
  rolling = false;
}

// ============================================================
// DRAWING
// ============================================================
// Makes box's children match want ([{ key, sig, html() }]), leaving the ones that didn't change alone.
function patch(b, want) {
  const have = new Map([...b.children].map(n => [n.czaKey, n])), keep = new Set(want.map(w => w.key)); let fresh = 0;
  have.forEach((n, key) => { if (!keep.has(key)) n.remove(); });
  let at = b.firstElementChild;
  for (const w of want) {
    const n = have.get(w.key);
    if (n && n.czaSig === w.sig) { if (n === at) at = at.nextElementSibling; else b.insertBefore(n, at); continue; }
    const t = document.createElement('template');
    t.innerHTML = w.html().trim();
    const made = t.content.firstElementChild; made.czaKey = w.key; made.czaSig = w.sig;
    if (S.entering && w.enters) { made.classList.add('is-new'); made.style.setProperty('--i', Math.min(fresh++, 24)); }
    if (n) { if (n === at) at = n.nextElementSibling; n.replaceWith(made); if (made.nextElementSibling !== at) b.insertBefore(made, at); }
    else b.insertBefore(made, at);
    made.querySelectorAll('[data-shot]').forEach(x => S.eye.observe(x));
  }
}

function draw() {
  if (!S || !myProfile) return;
  sync();
  if (S.want && (avatarItemsState !== 'wait' || avatarItemOf(S.want.item.id || S.want.item))) { const w = S.want; S.want = null; go(w); return; }
  S.now = shown();
  dress();
  drawTabs(); drawGroups(); drawList(); drawWorn(); drawTry(); foot();
  S.entering = false;
  const make = $('cz-create');
  if (make) { make.classList.toggle('hidden', !staff()); make.onclick = () => openAvatarMaker(S && K.GROUPS[S.group] ? { group: S.group } : {}); }
  if (S.show) {
    const c = [...S.list.querySelectorAll('.cza-card')].find(x => x.czaKey === S.show); S.show = '';
    if (c) { c.scrollIntoView({ block: 'nearest' }); c.classList.add('is-here'); }
  }
}

function drawTabs() {
  if (S.tabs.dataset.on === S.tab) return;
  S.tabs.dataset.on = S.tab;
  for (const b of S.tabs.querySelectorAll('.cza-tab')) { const on = b.dataset.id === S.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) intoRow(S.tabs, b); }
  S.list.setAttribute('aria-labelledby', 'cza-tab-' + S.tab);
  underline();
}
// a row that can be swiped shows the one you're on
function intoRow(row, b) {
  const l = b.offsetLeft - 24, r = b.offsetLeft + b.offsetWidth + 24 - row.clientWidth;
  if (row.scrollLeft > l || row.scrollLeft < r) row.scrollTo({ left: row.scrollLeft > l ? l : r, behavior: fxStill() ? 'auto' : 'smooth' });
}
const groupName = g => (g === 'all' ? 'All' : g === 'skin' ? 'Skin Color' : K.GROUPS[g].name);
function drawGroups() {
  const t = tabNow(), list = !t.groups || t.groups.length < 2 ? [] : [...(firstGroup(t) === 'all' ? ['all'] : []), ...t.groups];
  patch(S.groups, list.map(g => ({ key: `${t.id}:${g}`, sig: String(S.group === g), html: () => `<button type="button" class="cza-group" data-do="group" data-id="${g}" data-f="group:${g}" aria-pressed="${S.group === g}" tabindex="${S.group === g ? 0 : -1}">${esc(groupName(g))}</button>` })));
  S.groups.classList.toggle('hidden', !list.length); S.count.classList.toggle('hidden', !!list.length);
  const on = S.groups.querySelector('[aria-pressed="true"]'); if (on && S.entering) intoRow(S.groups, on);
}

const priceHTML = it => `<span class="cza-price"${shopPriceTip(it)}>${itemCents(it) ? gubbyHTML(itemUnits(it)) : shopPriceOf(it) > 0 ? `${orbIconSVG(13)}${fmtOrbs(shopPriceOf(it))}` : 'Free'}</span>`;
const hit = name => !S.find || String(name).toLowerCase().includes(S.find);
function sorted(items) {
  const p = new Map(items.map(i => [i, S.sort === 'low' || S.sort === 'high' ? itemCostRank(i) : 0]));
  return S.sort === 'new' ? items : [...items].sort(S.sort === 'name' ? (a, b) => byName.compare(a.name, b.name) : (a, b) => (S.sort === 'low' ? p.get(a) - p.get(b) : p.get(b) - p.get(a)) || byName.compare(a.name, b.name));
}
// The items of this tab: { yours, shop, free }. groups: which ones it covers (null: every one).
function inView() {
  const t = tabNow(), groups = S.tab === 'all' ? null : S.group === 'all' || S.group === 'skin' ? t.groups : [S.group], has = own(), inIt = g => !groups || groups.includes(g);
  const all = avatarCatalog().filter(i => inIt(i.group) && hit(i.name)), by = new Map(all.map(i => [i.id, i]));
  const free = [...K.MOVES.filter(inIt).map(m => ({ key: 'm:' + m, move: m, name: 'Standard ' + K.GROUPS[m].name })), ...(inIt('emote') ? K.FREE_EMOTES.map(e => ({ key: 'e:' + e.id, emote: e.id, name: e.name })) : [])].filter(f => hit(f.name));
  return { yours: sorted([...has].reverse().map(id => by.get(id)).filter(Boolean)), shop: sorted([...all.filter(i => i.custom), ...all.filter(i => !i.custom)].filter(i => !has.has(i.id) && !i.disabled)), free };
}

const onWord = g => (g === 'emote' ? 'Equipped' : 'Wearing');
function itemCard(it, yours) {
  const on = isOn(it.id), coming = !yours && pending(it.id), group = K.GROUPS[it.group], wide = !K.GROUPS[S.group], cost = itemCents(it) ? itemCostText(it) : `${shopPriceOf(it).toLocaleString()} Orbs`, edit = it.custom && staff() && canEditShopItem(it);
  const sold = Number(it.price) > 0 || itemCents(it) > 0;   // (what you own keeps its price, #164)
  const line = yours ? (on || sold ? `${on ? `<b>${onWord(it.group)}</b>` : ''}${sold ? priceHTML(it) : ''}` : wide ? esc(group.one) : '') : coming ? 'On its way' : priceHTML(it);
  const says = yours ? `${on ? onWord(it.group).toLowerCase() : 'yours'}${sold ? `, ${cost}` : ''}` : coming ? 'on its way' : `${cost}${on ? ', trying on' : ''}`;
  return { key: 'i:' + it.id, enters: true, sig: [it.name, it.desc, it.pic, madeOf(it), on, yours, coming, cost, shopPriceTip(it), wide, edit, lost.has(it.pic)].join('|'), html: () => `<div class="cza-card${on ? ' is-on' : ''}">
    <button type="button" class="cza-pick" data-do="pick" data-id="${esc(it.id)}" data-f="i:${esc(it.id)}" aria-pressed="${on}"${it.desc ? ` title="${esc(it.desc)}"` : ''} aria-label="${esc(it.name)}, ${esc(group.one)}, ${says}">
      <span class="cza-pic">${itemArt(it)}</span><span class="cza-name">${esc(it.name)}</span><span class="cza-line${yours && on && sold ? ' is-both' : ''}">${line}</span></button>
    ${favHeartHTML(['avatar:' + it.id], it.name)}${edit ? `<button type="button" class="cza-edit" data-do="edit" data-id="${esc(it.id)}" data-f="edit:${esc(it.id)}" title="Edit" aria-label="Edit ${esc(it.name)}">${PA_ICON.pencil}</button>` : ''}</div>` };
}
function freeCard(f) {
  const on = f.move ? !S.now.moves[f.move] : S.look.emotes.includes(f.emote), id = f.move || f.emote, word = onWord(f.move || 'emote');
  return { key: f.key, enters: true, sig: `${on}`, html: () => `<div class="cza-card${on ? ' is-on' : ''}"><button type="button" class="cza-pick" data-do="${f.move ? 'standard' : 'emote'}" data-id="${id}" data-f="${f.key}" aria-pressed="${on}" aria-label="${esc(f.name)}, free${on ? `, ${word.toLowerCase()}` : ''}">
    <span class="cza-pic">${picHTML(K.picOf(id))}</span><span class="cza-name">${esc(f.name)}</span><span class="cza-line">${on ? `<b>${word}</b>` : 'Free'}</span></button></div>` };
}
// The emote ring of the 3D games (games/avatar/ring.js): its ten places, in order, over the emotes.
const emoteOf = id => K.FREE_EMOTES.find(e => e.id === id) || avatarItemOf(id), ringNow = () => S.look.emotes.filter(emoteOf);
function ringRow() {
  const l = ringNow(), phone = document.body.classList.contains('is-mobile'), nr = i => (phone ? i + 1 : (i + 1) % 10);   // (the number is its key in the games)
  const place = (id, i) => { const e = id && emoteOf(id); return e ? `<button type="button" class="cza-place" style="--i:${i}" data-do="place" data-id="${esc(id)}" data-f="ring:${esc(id)}" aria-haspopup="menu" title="${esc(e.name)}" aria-label="${esc(e.name)}, place ${i + 1}">${e.group ? itemArt(e) : picHTML(K.picOf(id))}<b>${nr(i)}</b></button>` : `<span class="cza-place is-none" style="--i:${i}" aria-hidden="true"><b>${nr(i)}</b></span>`; };
  return { key: 'ring', enters: true, sig: JSON.stringify(l.map(id => { const e = emoteOf(id); return [id, e.name, e.pic, madeOf(e), lost.has(e.pic)]; })), html: () => `<section class="cza-sec is-ring"><h3>Emote ring</h3><div class="cza-ring" role="group" aria-label="Emote ring">${Array.from({ length: K.MAX_EMOTES }, (_, i) => place(l[i], i)).join('')}</div></section>` };
}
function placeMenu(b, id) {
  const l = ringNow(), i = l.indexOf(id), swap = other => () => { if (S) changed({ ...S.look, emotes: S.look.emotes.map(x => (x === id ? other : x === other ? id : x)) }); };
  if (i < 0) return;
  showButtonMenu(b, [{ label: 'Play', run: () => { if (S) play('emote', id); b.focus({ preventScroll: true }); } }, ...(i ? [{ label: 'Move left', run: swap(l[i - 1]) }] : []), ...(l[i + 1] ? [{ label: 'Move right', run: swap(l[i + 1]) }] : []),
    { label: 'Take out', run: () => { if (S) changed(K.takeOff(S.look, id)); } }]);
}
const noneHTML = (g, text, button = '') => `<div class="cza-none">${g ? flatSVG({ group: g }) : ''}<b>${esc(text)}</b>${button}</div>`;
const newBtn = g => `<button type="button" class="btn-accent-inline" data-do="create" data-id="${g}" data-f="create">Create Item</button>`;

function drawList() {
  if (S.tab === 'avatars') { S.count.textContent = ''; S.sortBtn.classList.add('hidden'); drawAvatars(); return; }
  if (S.group === 'skin' && !S.find) { S.sortBtn.classList.add('hidden'); drawSkin(); return; }
  const v = inView(), n = v.yours.length + v.shop.length, one = !!K.GROUPS[S.group], where = `${S.tab}:${S.group}`;
  if (staff()) makers(avatarCatalog());
  // the free ones are at the front of their own group; with everything together they come last
  const first = S.tab === 'all' ? [] : v.free, secs = [['yours', 'Yours', first, v.yours, true], ['shop', 'Shop', [], v.shop, false], ['free', 'Free', S.tab === 'all' ? v.free : [], [], true]].filter(s => s[2].length + s[3].length);
  S.count.textContent = S.find ? `${n + v.free.length} ${n + v.free.length === 1 ? 'item' : 'items'}` : '';
  S.sortBtn.classList.toggle('hidden', n < 6);
  const sort = SORTS.find(x => x[0] === S.sort)[1]; S.sortBtn.title = `Sort: ${sort}`; S.sortBtn.setAttribute('aria-label', `Sort: ${sort}`);
  if (!secs.length) {
    const wait = avatarItemsState === 'wait', g = one ? S.group : { clothing: 'shirt', accessories: 'hat' }[S.tab] || '';
    patch(S.list, [S.find ? { key: 'none', sig: 'find' + S.find + S.tab, html: () => noneHTML('', `No items match "${S.findBox.value.trim()}"`, `<button type="button" class="btn-secondary" data-do="${S.tab === 'all' ? 'clear' : 'everywhere'}" data-f="clear">${S.tab === 'all' ? 'Clear search' : 'Search all items'}</button>`) }
      : wait ? { key: 'wait', sig: '1', html: () => '<div class="cza-none">Loading items...</div>' }
        : { key: 'none:' + where, sig: String(staff()), html: () => noneHTML(g, 'Nothing here yet', staff() ? newBtn(one ? S.group : '') : '') }]);
    return;
  }
  let left = S.max; const ring = S.tab === 'emotes' && !S.find ? [ringRow()] : [];
  const cut = secs.map(([key, name, free, items, yours]) => { const some = items.slice(0, Math.max(0, left)); left -= some.length; return { key, name, yours, free, items: some, n: items.length + free.length }; }).filter(s => s.free.length + s.items.length);
  const more = n > S.max;
  patch(S.list, [...ring, ...cut.map(s => ({ key: `${where}:${s.key}`, sig: s.name, html: () => `<section class="cza-sec" aria-label="${s.name}"><h3>${s.name}</h3><div class="cza-grid"></div></section>` })),
    ...(more ? [{ key: 'more', sig: String(S.max), html: () => '<div class="cza-more"><button type="button" class="btn-secondary" data-do="more" data-f="more">Show more</button></div>' }] : [])]);
  cut.forEach((s, i) => patch(S.list.children[ring.length + i].lastElementChild, [...s.free.map(freeCard), ...s.items.map(x => itemCard(x, s.yours))]));
}

// ---- Skin Color ----
function drawSkin() {
  const L = ['head', 'armR', 'torso', 'armL', 'legR', 'legL'], big = (k, on) => `<button type="button" class="cza-limb is-${k}" data-do="limb" data-id="${k}" data-f="limb:${k}" title="${K.LIMBS[k]}" aria-label="${K.LIMBS[k]}">${on}</button>`;
  patch(S.list, [{ key: 'skin', enters: false, sig: '1', html: () => `<div class="cza-skin"><div class="cza-fig" role="group" aria-label="Body parts">${L.map(k => big(k, k === 'head' ? `<svg viewBox="13.75 0 12.5 12.5" aria-hidden="true">${SMILE}</svg>` : '')).join('')}</div>
    <div class="cza-paint"><div class="cza-sets" role="group" aria-label="Parts to color">${Object.entries(SETS).map(([id, [name]]) => `<button type="button" class="cza-group" data-do="set" data-id="${id}" data-f="set:${id}">${name}</button>`).join('')}</div>
      <div class="cza-tones" role="group" aria-label="Colors">${K.SKIN_TONES.map(c => `<button type="button" class="cza-tone" data-do="tone" data-id="${c}" data-f="tone:${c}" style="--c:${c}" aria-label="Color ${c}">${PA_ICON.check}</button>`).join('')}</div>
      <div class="cza-mix"><label class="cza-custom"><input type="color" data-f="mix"><span>Custom color</span></label><button type="button" class="btn-secondary" data-do="reset" data-f="reset">Reset</button></div></div></div>` }]);
  const p = S.list.firstElementChild, mix = p.querySelector('input'), same = l => l.length === S.limbs.length && l.every(k => S.limbs.includes(k)), colors = new Set(S.limbs.map(k => partColor(S.now, k))), one = colors.size === 1 ? [...colors][0] : '';
  p.querySelectorAll('.cza-limb').forEach(b => { b.style.setProperty('--c', partColor(S.now, b.dataset.id)); b.setAttribute('aria-pressed', String(S.limbs.includes(b.dataset.id))); });
  p.querySelectorAll('.cza-sets button').forEach(b => b.setAttribute('aria-pressed', String(same(SETS[b.dataset.id][1]))));
  p.querySelectorAll('.cza-tone').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === one)));
  if (!mix.oninput) mix.oninput = () => paint(mix.value);
  if (one && mix.value !== one) mix.value = one;
  mix.parentElement.classList.toggle('is-on', !!one && !K.SKIN_TONES.includes(one));
  p.querySelector('[data-do="reset"]').disabled = !S.limbs.some(k => S.look.colors[k]);
}
// c: a color for the chosen parts, or '' for the ones they start with
function paint(c) {
  const colors = { ...S.look.colors };
  for (const k of S.limbs) { if (c) colors[k] = c; else delete colors[k]; }
  changed(K.cleanLook({ ...S.look, colors }, avatarItemOf));
}

// ---- Avatars ----
const saves = () => (Array.isArray(myProfile.avatarSaves) ? myProfile.avatarSaves : []).filter(s => s && typeof s === 'object' && s.name && s.avatar);
const tidy = l => Object.fromEntries(Object.entries(K.cleanLook(l, avatarItemOf)).filter(([k, v]) => (k === 'emotes' ? !K.isUsualRing(v) : (Array.isArray(v) ? v : Object.keys(v)).length)));
async function putSaves(next) {
  const p = myProfile, was = p.avatarSaves, uid = myUid;
  p.avatarSaves = next; draw();   // (shows at once, and goes back if it doesn't save)
  try { await db.collection('users').doc(uid).update({ avatarSaves: next }); }
  catch (e) { console.error(e); if (myUid !== uid) return; if (myProfile.avatarSaves === next) myProfile.avatarSaves = was; toast('Could not save that.', 'error'); draw(); }
}
function drawAvatars() {
  const list = saves(), full = list.length >= K.MAX_SAVES, has = own(), now = seenSig(S.now), color = shirt();
  const cards = list.map((s, i) => ({ s, i })).filter(x => hit(x.s.name)).map(({ s, i }) => {
    const l = { ...K.cleanLook(s.avatar, avatarItemOf), emotes: [] }, sig = seenSig(l), on = sig === now, items = mapOf(l), need = K.lookIds(l).filter(id => !has.has(id) && items.has(id)).length, name = String(s.name);
    const line = on ? '<b>Wearing</b>' : need ? `${need} ${need === 1 ? 'item' : 'items'} not owned` : '', key = `look:${sig}${color}${[...items.values()].map(madeOf)}`;
    return { key: 's:' + i, enters: true, sig: [name, key, on, need].join('|'), html: () => `<div class="cza-card${on ? ' is-on' : ''}"><button type="button" class="cza-pick" data-do="saved" data-id="${i}" data-f="s:${i}" aria-pressed="${on}" aria-label="${esc(name)}${on ? ', wearing' : need ? `, ${need} not owned` : ''}">
      <span class="cza-pic">${artHTML(key, '', () => ({ look: l, items, shirt: color }))}</span><span class="cza-name">${esc(name)}</span><span class="cza-line">${line}</span></button>
      <button type="button" class="cza-edit is-menu" data-do="menu" data-id="${i}" data-f="menu:${i}" aria-haspopup="menu" title="Options" aria-label="Options for ${esc(name)}">${ICON.dots}</button></div>` };
  });
  const save = { key: 'save', enters: true, sig: String(list.length), html: () => `<div class="cza-card is-save"><button type="button" class="cza-pick" data-do="save" data-f="save"${full ? ' aria-disabled="true"' : ''}>
    <span class="cza-pic">${ICON.plus}</span><span class="cza-name">${full ? 'No room left' : 'Save this avatar'}</span><span class="cza-line">${list.length} of ${K.MAX_SAVES} saved</span></button></div>` };
  patch(S.list, S.find && !cards.length ? [{ key: 'none', sig: 'find' + S.find, html: () => noneHTML('', `No avatars match "${S.findBox.value.trim()}"`, '<button type="button" class="btn-secondary" data-do="clear" data-f="clear">Clear search</button>') }]
    : [{ key: 'avatars', sig: '1', html: () => '<section class="cza-sec" aria-label="Avatars"><div class="cza-grid"></div></section>' }]);
  const grid = S.list.querySelector('.cza-grid'); if (grid) patch(grid, [...(S.find ? [] : [save]), ...cards]);
}
function wearSaved(s) {
  const l = { ...K.cleanLook(s.avatar, avatarItemOf), emotes: S.look.emotes }, has = own();   // (the emote ring stays yours, whatever you wear)
  S.tried = K.lookIds(l).filter(id => forSale(avatarItemOf(id)));
  S.rebuild = true; changed(onlyOwned(l, has));
}
function askName(title, name, done) { confirmAction({ title, body: '', confirmLabel: 'Save', danger: false, input: { placeholder: name, maxLength: 40 }, onConfirm: typed => done(String(typed || name).slice(0, 40)) }); }
function saveNow() {
  if (saves().length >= K.MAX_SAVES) return;
  let n = saves().length + 1; while (saves().some(s => s.name === 'Avatar ' + n)) n++;
  const l = tidy(S.now);
  askName('Save this avatar', 'Avatar ' + n, name => putSaves([...saves(), { name, avatar: l }].slice(0, K.MAX_SAVES)));
}
function savedMenu(b, i) {
  const s = saves()[i]; if (!s) return;
  const at = () => saves().findIndex(x => x === s || JSON.stringify(x) === JSON.stringify(s)), swap = make => { const n = at(), l = [...saves()]; if (n < 0) return; const x = make(l[n]); if (x) l[n] = x; else l.splice(n, 1); putSaves(l); };
  showButtonMenu(b, [{ label: 'Rename', run: () => askName('Rename avatar', s.name, name => swap(x => ({ ...x, name }))) },
    { label: 'Replace with current avatar', run: () => { const l = tidy(S.now); confirmAction({ title: 'Replace avatar?', body: `"${s.name}" will become what your avatar looks like now.`, confirmLabel: 'Replace', danger: false, onConfirm: () => swap(x => ({ ...x, avatar: l })) }); } },
    { label: 'Delete', danger: true, run: () => confirmAction({ title: 'Delete avatar?', body: `"${s.name}" will be deleted. You keep the items.`, confirmLabel: 'Delete', onConfirm: () => swap(() => null) }) }]);
}

// ---- under the stage ----
function drawWorn() {
  const ids = S.tried.length ? [] : K.lookIds({ ...S.look, emotes: [] }), items = ids.map(avatarItemOf).filter(Boolean);
  S.wornBox.classList.toggle('hidden', !items.length);
  patch(S.wornBox, items.map(it => ({ key: it.id, sig: [it.name, it.pic, madeOf(it), lost.has(it.pic)].join('|'), html: () => `<button type="button" class="cza-mini" data-do="off" data-id="${esc(it.id)}" data-f="on:${esc(it.id)}" title="${esc(it.name)}" aria-label="Take off ${esc(it.name)}">${itemArt(it)}<i aria-hidden="true">${ICON.cross}</i></button>` })));
}
function makers(items) {   // who made them: for the names, and to know which ones a staff member may edit
  const need = [...new Set(items.map(i => i && i.createdBy).filter(u => u && !profileCache[u] && !asked.has(u)))];
  need.forEach(u => asked.add(u));
  if (need.length) Promise.all(need.map(u => getProfile(u))).then(refresh, () => {});
}
const asked = new Set();
function drawTry() {
  const items = S.tried.map(avatarItemOf).filter(Boolean), buy = items.filter(it => !pending(it.id)), c = itemsCost(buy), total = c.orbs > 0 || c.cents > 0;
  S.tryBox.classList.toggle('hidden', !items.length);
  S.root.classList.toggle('is-trying', items.length > 0);
  makers(items);
  const rows = items.map(it => { const by = it.createdBy ? shopCreatorName(it.createdBy) : 'Frixion', coming = pending(it.id); return { key: it.id, sig: [it.name, it.desc, it.pic, madeOf(it), by, coming, itemCostRank(it), itemCostText(it), items.length > 1, lost.has(it.pic)].join('|'), html: () => `<div class="cza-row"><span class="cza-thumb">${itemArt(it)}</span>
    <div class="cza-about"><b>${esc(it.name)}</b><span>${coming ? 'On its way' : priceHTML(it)}<span class="cza-by">by ${esc(by)}</span></span></div>
    ${favHeartHTML(['avatar:' + it.id], it.name)}<button type="button" class="cza-x" data-do="off" data-id="${esc(it.id)}" data-f="off:${esc(it.id)}" title="Take off" aria-label="Take off ${esc(it.name)}">${ICON.cross}</button>${it.desc && items.length === 1 ? `<p>${esc(it.desc)}</p>` : ''}</div>` }; });
  const all = buy.length > 1 ? ` all ${buy.length}` : '', label = S.buying ? (total ? 'Buying' : 'Adding') : !buy.length ? 'On its way' : total ? `Buy${all}<span class="cza-price">${costHTML(c.orbs, c.units, 15)}</span>` : `Get${all}`;
  patch(S.tryBox, items.length ? [{ key: 'rows', sig: '1', html: () => '<div class="cza-rows"></div>' }, { key: 'buy', sig: label, html: () => `<button type="button" class="btn-accent-inline cza-buy" data-do="buy" data-f="buy"${S.buying || !buy.length ? ' aria-disabled="true"' : ''}>${label}</button>` }] : []);
  if (items.length) patch(S.tryBox.firstElementChild, rows);
}
function buyTried() {
  const list = S.tried.map(avatarItemOf).filter(it => forSale(it) && !pending(it.id)), s = S;
  if (!list.length || s.buying) return;
  const go = async () => {
    s.back = list[0].id; s.buying = true; if (S === s) draw();
    try { await (list.length === 1 ? buyShopItem('avatar', list[0].id) : buyAllShopItems('avatar', list.map(i => i.id))); } catch (e) { console.error(e); }
    s.buying = false; if (S === s) draw();   // (what's yours now is worn: sync())
  };
  if (list.length === 1) { go(); return; }
  const c = itemsCost(list), total = c.orbs > 0 || c.cents > 0, word = total ? 'Buy' : 'Get';
  confirmAction({ title: `${word} ${list.length} items?`, body: `${list.slice(0, -1).map(i => i.name).join(', ')} and ${list[list.length - 1].name}${total ? `, for ${costSay(c.orbs, c.units)}` : ''}.`, confirmLabel: word + ' all', danger: false, onConfirm: go });
}

// ============================================================
// PRESSING THINGS
// ============================================================
function onClick(e) {
  const b = e.target.closest('button');
  if (!b || !S || !S.root.contains(b) || b.disabled) return;   // (a heart has no data-do: script.js's one listener for every heart gets it)
  const id = b.dataset.id || '', what = b.dataset.do, it = avatarItemOf(id);
  if (what === 'tab') { view(id); draw(); }
  else if (what === 'group') { view(S.tab, id); draw(); if (K.isMove(id) && id !== 'idle') play(id); }
  else if (what === 'pick' && it) pick(it);
  else if (what === 'standard') standard(id);
  else if (what === 'emote') { if (!S.look.emotes.includes(id)) changed(K.putOn(S.look, { id, group: 'emote' }, avatarItemOf)); play('emote', id); }
  else if (what === 'place') placeMenu(b, id);
  else if (what === 'off') takeOff(id);
  else if (what === 'buy') buyTried();
  else if (what === 'limb') { S.limbs = [id]; draw(); }
  else if (what === 'set') { S.limbs = [...SETS[id][1]]; draw(); }
  else if (what === 'tone') paint(id);
  else if (what === 'reset') paint('');
  else if (what === 'save') saveNow();
  else if (what === 'saved') { if (saves()[+id]) wearSaved(saves()[+id]); }
  else if (what === 'menu') savedMenu(b, +id);
  else if (what === 'more') showMore();
  else if (what === 'clear') { S.find = S.findBox.value = ''; draw(); S.findBox.focus({ preventScroll: true }); }
  else if (what === 'everywhere') { view('all'); draw(); }
  else if (what === 'edit') openAvatarMaker({ id });
  else if (what === 'create') openAvatarMaker(id ? { group: id } : {});
  else if (what === 'sort') showButtonMenu(b, SORTS.map(([k, label]) => ({ label, on: S.sort === k, run: () => { if (!S) return; S.sort = k; S.max = PAGE; S.entering = true; top(); draw(); } })));
}
function showMore() {
  const had = S.list.querySelectorAll('.cza-card').length;
  S.max += PAGE; draw();
  const next = S.list.querySelectorAll('.cza-card')[had], b = next && next.querySelector('button');
  if (b) b.focus({ preventScroll: true });
}
function onKey(e) {
  const el = e.target;
  if (el === S.findBox) { if (e.key === 'Escape' && S.find) { e.stopPropagation(); S.find = el.value = ''; draw(); } return; }
  const row = el.closest('.cza-tabs, .cza-groups'), all = row && [...row.querySelectorAll('button')], at = all ? all.indexOf(el) : -1;
  if (row && at >= 0) {
    const to = { ArrowRight: (at + 1) % all.length, ArrowLeft: (at + all.length - 1) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); const id = all[to].dataset.id; all[to].click();
    const now = [...row.querySelectorAll('button')].find(b => b.dataset.id === id); if (now) now.focus({ preventScroll: true });
    return;
  }
  // the arrows go around the cards
  if (!el.classList.contains('cza-pick') || !/^Arrow/.test(e.key)) return;
  const cards = [...S.list.querySelectorAll('.cza-pick')], i = cards.indexOf(el), r = el.getBoundingClientRect(), mid = r.left + r.width / 2;
  const next = e.key === 'ArrowRight' ? cards[i + 1] : e.key === 'ArrowLeft' ? cards[i - 1]
    : (e.key === 'ArrowDown' ? cards.slice(i + 1) : cards.slice(0, i).reverse()).find((c, n, l) => { const q = c.getBoundingClientRect(); return Math.abs(q.top - r.top) > 4 && (Math.abs(q.left + q.width / 2 - mid) < 8 || !l.slice(n + 1).some(x => Math.abs(x.getBoundingClientRect().top - q.top) < 4)); });
  if (next) { e.preventDefault(); next.focus(); }
}
