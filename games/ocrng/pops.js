// Opening and closing movement for what's on the screen in the 3D games (the user, 2026-12-29: "In 3d games, the UI just
// pops up. I want it to have an animation that is optional an can be turned off.").
//   const pops = createPops(root, rules)     root: the game's own element
//   pops.enter()      the loading screen is gone: what stays on the screen all the time comes in from its side
//   pops.stop()       the game closes
//   popsWanted(), setPops(v)     the switch "Menu animations" in every game's settings: one for all 3D games, on this device
// The games go on showing and hiding things as they always did (a class "hidden", the attribute hidden, an element that is
// added or removed). This watches for it: something new comes in with its movement, and something that was hidden or removed
// stays for a moment, can't be clicked any more and goes out. A rule:
//   s      which elements (a selector). on: the part inside that moves (without it the element itself)
//   move   one of MOVES; in: false or out: false when that way has a movement of its own in the game's CSS
//   key    el => what it is, for lists that are written anew all the time: the same key is the same thing and doesn't move
//   page   el => what it shows; when that changes, the inside (body) comes in softly. items: the first ones follow each other
//   hud    there all the time: only enter() moves it. off: a selector that also counts as hidden. t: another duration (ms)
// Nothing moves with the switch off, in Epilepsy mode or with reduced motion; then everything is there at once, as before.
const KEY = 'frixion.games.pops', HIDE = '.hidden, [hidden]', LOOK = { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] };
// Settings > Accessibility > Reduce screen shake (or Epilepsy mode) is on: then no game shakes the picture.
export const shakeWanted = () => { try { return !window.shakeAllowed || !!window.shakeAllowed(); } catch (e) { return true; } };
export function popsWanted() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
const still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const popsOn = () => popsWanted() && !still();
export function setPops(v) {
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} for (const p of all) p.mark(); const t = Date.now(); while (flips.length && t - flips[0] > 10000) flips.shift(); if (flips.push(t) >= 10) { flips.length = 0; egg('onoffon'); }   // (an easter egg: 10 times in 10 seconds)
}
const flips = [], egg = id => { const a = window.FrixionGameAPI; if (a && a.egg) a.egg(id); };
const all = new Set();

// where something comes from (and goes back to), how long that takes, and how far it goes over its place at first
const MOVES = {
  window: { o: 0, s: 0.9, y: 26, t: 300, over: true }, sheet: { o: 0, y: 60, t: 320, over: true }, rise: { o: 0, y: 130, t: 380, over: true }, fade: { o: 0, t: 200 }, pop: { o: 0, s: 0.6, t: 230, over: true }, small: { o: 0, s: 0.86, t: 170, over: true }, big: { o: 0, s: 1.7, t: 260 },
  left: { o: 0, x: -70, t: 340, over: true }, right: { o: 0, x: 70, t: 340, over: true }, up: { o: 0, y: 26, s: 0.95, t: 220, over: true }, down: { o: 0, y: -26, s: 0.95, t: 240, over: true }, top: { o: 0, y: -90, t: 360, over: true }, bottom: { o: 0, y: 90, t: 360, over: true }, item: { o: 0, y: 14, t: 240 }, page: { o: 0, x: 14, t: 200 }, hang: { o: 0, y: -90, t: 240 },
};
// (scale and translate on their own, so a part keeps the transform that puts it in its place)
const from = m => ({ opacity: m.o, ...(m.s ? { scale: String(m.s) } : {}), ...(m.x || m.y ? { translate: `${m.x || 0}px ${m.y || 0}px` } : {}) }), there = m => ({ opacity: 1, ...(m.s ? { scale: '1' } : {}), ...(m.x || m.y ? { translate: '0px 0px' } : {}) });
const EASE = 'cubic-bezier(.2, .8, .3, 1)', OVER = 'cubic-bezier(.22, 1.12, .36, 1)';
function comeIn(el, m, delay = 0) { if (el.animate) return el.animate([from(m), { ...there(m), offset: 1 }], { duration: m.t, delay, easing: m.over ? OVER : EASE, fill: 'backwards' }); }

// el goes out with its movement and is taken away then (for a game that throws a window's content away when it closes)
export function goOut(el, { on, move = 'window', t } = {}) {
  if (!popsOn() || !el.animate) { el.remove(); return; } const m = MOVES[move], o = { duration: t || Math.round(m.t * 0.6), easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'forwards' }, part = on && el.querySelector(on);
  el.style.pointerEvents = 'none'; if (part) part.animate([there(m), from(m)], o); el.animate([{ opacity: 1 }, { opacity: 0 }], o); setTimeout(() => el.remove(), o.duration);
}

export function createPops(root, rules) {
  const sheet = document.createElement('style'), parts = rules.filter(r => r.s).flatMap(r => r.s.split(', ').flatMap(q => (r.on ? [q, `${q} ${r.on}`] : [q]))).join(', ');
  sheet.textContent = `.gp-out, .gp-out * { pointer-events: none !important; } .is-plain :is(${parts}) { animation: none !important; transition: none !important; }`; document.head.append(sheet);
  const R = rules.map(r => ({ ...r, m: { ...MOVES[r.move || 'window'], ...(r.t ? { t: r.t } : {}) }, was: new Map(), pages: new Map() })), going = new Map(), shows = new WeakMap(); let on = popsOn(), closed = false, slow = 0, told = false;
  const target = (r, el) => (r.on && el.querySelector(r.on)) || el, hides = (r, el) => el.matches(r.off ? HIDE + ', ' + r.off : HIDE);

  function follow(r, el, late) { if (!r.items) return; const l = el.querySelectorAll(r.items); for (let i = 0; i < l.length && i < 16; i++) comeIn(l[i], MOVES.item, late + i * 22); }
  function open(r, el) {
    const g = going.get(el); if (g) g(); if (!on) return; if (r.in !== false && !r.hud) { if (r.on) comeIn(el, MOVES.fade); comeIn(target(r, el), r.m); } follow(r, el, 60);
    if (performance.now() < slow && el.offsetHeight > 140 && el.getAnimations) { const l = el.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations < 9); if (l.length) { l.forEach(a => { a.playbackRate = 0.12; }); if (!told) { told = true; egg('slowmotion'); } } }   // (an easter egg: Alt held while a menu is opened)
  }
  // at: where an element that was removed stood. It is put back for as long as it takes
  function close(r, el, at) {
    if (!on || r.out === false || r.hud || going.has(el) || !el.animate) return; const m = r.m, T = Math.round(m.t * 0.6);
    if (at) { if (!at.parent.isConnected || el.isConnected) return; at.parent.insertBefore(el, at.next && at.next.parentNode === at.parent ? at.next : null); el.dataset.gone = ''; } else { if (!el.isConnected) return; el.style.setProperty('display', shows.get(el) || 'block', 'important'); }
    el.classList.add('gp-out'); const part = target(r, el), o = { duration: T, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'forwards' }, l = [part.animate([there(m), from(m)], o)]; if (part !== el) l.push(el.animate([{ opacity: 1 }, { opacity: 0 }], o));
    const end = back => { if (!going.delete(el)) return; clearTimeout(timer); el.classList.remove('gp-out'); if (at) { delete el.dataset.gone; if (back !== true) el.remove(); } else el.style.removeProperty('display'); l.forEach(a => a.cancel()); }, timer = setTimeout(end, T);
    end.mine = !!at; going.set(el, end);
  }
  function look(gone) {
    for (const r of R) {
      const now = new Map(), fresh = []; for (const el of root.querySelectorAll(r.s)) if (!hides(r, el) && !('gone' in el.dataset)) now.set(r.key ? r.key(el) : el, el);
      for (const [k, el] of now) { if (!r.was.has(k)) fresh.push(el); if (!shows.has(el) && !going.has(el)) shows.set(el, getComputedStyle(el).display); if (r.page) { const p = r.page(el), had = r.pages.get(k); r.pages.set(k, p); if (had !== undefined && had !== p && r.was.has(k) && on) { const b = r.body ? el.querySelector(r.body) : el; if (b) comeIn(b, MOVES.page); follow(r, el, 30); } } }
      if (fresh.length < 10) for (const el of fresh) open(r, el);   // (a whole list at once, like the chat's old lines, is just there)
      for (const [k, el] of r.was) if (!now.has(k)) { r.pages.delete(k); close(r, el, el.isConnected ? null : gone && gone.get(el)); if (!el.isConnected && !going.has(el)) shows.delete(el); }
      r.was = now;
    }
  }
  const watch = new MutationObserver(l => {
    if (closed) return; let any = false; const gone = new Map();
    for (const m of l) {
      if (m.type === 'attributes') { any = true; continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1) { any = true; const g = going.get(n); if (g && g.mine) g.mine = false; else if (g && 'gone' in n.dataset) g(true); }   // (put in again by the game while it was going: it stays)
      for (const n of m.removedNodes) if (n.nodeType === 1) { const g = going.get(n); if (g) { if (!n.isConnected) g(); } else { any = true; gone.set(n, { parent: m.target, next: m.nextSibling }); } }
    }
    if (any) look(gone);
  });
  // a button gives way a little under the finger or the mouse
  const press = e => { const f = document.activeElement; if (f && !root.contains(f) && f.matches(TEXT)) f.blur();   // (a click on the game gives it the keys back)
    slow = e.altKey ? performance.now() + 1200 : 0; const b = on && e.target.closest && e.target.closest('button, [role=button]'); if (b && root.contains(b) && !b.disabled && b.animate && b.namespaceURI !== 'http://www.w3.org/2000/svg') b.animate([{ scale: '1' }, { scale: '.93', offset: 0.35 }, { scale: '1' }], { duration: 190, easing: 'ease-out' }); };
  root.addEventListener('pointerdown', press, true);
  const me = {
    mark() { on = popsOn(); root.classList.toggle('is-plain', !on); if (!on) for (const end of [...going.values()]) end(); },
    enter() { if (!on) return; R.filter(r => r.hud).forEach((r, i) => { for (const el of root.querySelectorAll(r.s)) if (!hides(r, el)) comeIn(el, r.m, 120 + i * 70); }); },
    stop() { closed = true; watch.disconnect(); root.removeEventListener('pointerdown', press, true); all.delete(me); for (const end of [...going.values()]) end(); sheet.remove(); },
  };
  me.mark(); all.add(me); const was = on; on = false; look(); on = was; watch.observe(root, LOOK); return me;
}

// Is somebody typing in one of Frixion's own windows over the game (HELLDIVE, for example)? Then the key belongs to that window.
// A field behind the game that still has the focus doesn't count, because the game lies over it.
const TEXT = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button])';
export function typingOver(e, root) {
  const f = e.target instanceof Element && !root.contains(e.target) ? e.target.closest(TEXT) : null; if (!f) return false;
  const r = f.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!top && !root.contains(top);
}
