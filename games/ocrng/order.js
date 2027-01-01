// The things of an inventory in the order you like: take one and drag it, and the others make room. Shared by the games
// whose inventory is a list (Overcontrol RNG, Slapfall, Grow a Garden); the order stays on this device.
//   sorted(at, list, key)    the list in your order. at: its name in localStorage. Something new stands right behind the thing it follows in the game's own order
//   keep(at, keys)           the keys the way they stand now. While you search only some of them are there, then only those change places
//   own(at), forget(at)      whether you moved anything, and back to the game's own order
//   sortable(root, { item, key, moved(keys), done }) -> { on, stop }   item: selector of the things. key(el): its key. moved: it lies in a new place. done: every time one was let go.
//     on: one is being dragged, so don't draw the list anew until done
const last = new Map(), read = at => { try { const a = JSON.parse(localStorage.getItem(at)); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
const still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;

function whole(at, keys) {
  const l = read(at); if (!l.length) return [...keys]; const has = new Set(l);
  keys.forEach((k, i) => { if (has.has(k)) return; has.add(k); l.splice(i ? l.indexOf(keys[i - 1]) + 1 : 0, 0, k); }); return l;
}
export function sorted(at, list, key = x => x.id) {
  const by = new Map(list.map(x => [String(key(x)), x])), all = whole(at, [...by.keys()]); last.set(at, all); return all.filter(k => by.has(k)).map(k => by.get(k));
}
export function keep(at, keys) {
  const see = new Set(keys), q = [...keys], all = (last.get(at) || whole(at, keys)).map(k => (see.has(k) ? q.shift() : k)); all.push(...q); last.set(at, all);
  try { localStorage.setItem(at, JSON.stringify(all)); } catch (e) {}
}
export const own = at => read(at).length > 0;
export function forget(at) { last.delete(at); try { localStorage.removeItem(at); } catch (e) {} }

export function sortable(root, { item, key, moved, done = () => {} }) {
  let d = null, raf = 0, landing = null;
  const things = () => [...d.box.children].filter(c => c !== d.ghost && c.matches(item)), scroller = el => { for (let p = el; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };
  const measure = () => { d.top = d.sc ? d.sc.scrollTop : 0; d.R = things().map(c => [c, c.getBoundingClientRect()]); };
  function lift() {
    if (landing) landing(); const it = d.it, r = it.getBoundingClientRect(); clearTimeout(d.hold); d.on = true; d.box = it.parentElement; d.sc = scroller(d.box); d.was = things().map(key).join('\n'); const g = d.ghost = it.cloneNode(true); g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true');
    const a = it.querySelectorAll('canvas'); g.querySelectorAll('canvas').forEach((c, i) => { try { c.getContext('2d').drawImage(a[i], 0, 0); } catch (e) {} });
    Object.assign(g.style, { position: 'fixed', left: '0', top: '0', margin: '0', width: it.offsetWidth + 'px', height: it.offsetHeight + 'px', pointerEvents: 'none', zIndex: 60, transform: 'none', transition: 'none', animation: 'none' }); d.box.append(g);
    const g0 = g.getBoundingClientRect(); d.z = g0.width / (it.offsetWidth || 1) || 1; d.ox = r.left + r.width / 2 - d.x; d.oy = r.top + r.height / 2 - d.y; d.bx = g0.left + g0.width / 2; d.by = g0.top + g0.height / 2; it.style.opacity = '.22'; document.documentElement.style.cursor = 'grabbing'; measure(); ghost(); if (!still()) g.animate([{ scale: 1 }, { scale: 1.06 }], { duration: 130, easing: 'ease-out', fill: 'forwards' }); raf = requestAnimationFrame(edge);
  }
  // (o: from the pointer to the middle of the thing, b: where the copy would lie by itself. That place scrolls along in some windows)
  const ghost = () => { d.tx = (d.X + d.ox - d.bx) / d.z; d.ty = (d.Y + d.oy - d.by) / d.z; d.ghost.style.translate = `${d.tx}px ${d.ty}px`; };
  const again = () => { const r = d.ghost.getBoundingClientRect(); d.bx = r.left + r.width / 2 - d.tx * d.z; d.by = r.top + r.height / 2 - d.ty * d.z; ghost(); };
  // near the edge of a long list it scrolls by itself
  function edge() { if (!d || !d.on) return; raf = requestAnimationFrame(edge); if (!d.sc) return; const r = d.sc.getBoundingClientRect(), v = d.Y < r.top + 44 ? -1 : d.Y > r.bottom - 44 ? 1 : 0; if (v) { const t = d.sc.scrollTop; d.sc.scrollTop += v * 7; if (d.sc.scrollTop !== t) { again(); place(); } } }
  const under = () => { const y = d.Y + (d.sc ? (d.sc.scrollTop - d.top) * d.z : 0); for (const [c, r] of d.R) if (d.X >= r.left - 4 && d.X <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return c; return null; };
  function place() {
    const c = under(); if (!c || c === d.over) return; d.over = c; if (c === d.it) return; const l = things(), was = new Map(l.map(x => [x, x.getBoundingClientRect()]));
    if (l.indexOf(d.it) < l.indexOf(c)) c.after(d.it); else c.before(d.it); for (const x of l) if (x.slid) { x.slid.cancel(); x.slid = null; } measure(); d.over = under();
    if (!still()) for (const [x, r] of d.R) { const o = was.get(x), mx = (o.left - r.left) / d.z, my = (o.top - r.top) / d.z; if (x !== d.it && (mx || my)) x.slid = x.animate([{ translate: `${mx}px ${my}px` }, { translate: '0px 0px' }], { duration: 190, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
  }
  function drop() {
    if (!d) return; const q = d; clearTimeout(q.hold); cancelAnimationFrame(raf); if (!q.on) { d = null; return; } const keys = things().map(key), g = q.ghost, it = q.it; d = null; document.documentElement.style.cursor = '';
    const t = setTimeout(() => landing && landing(), 170); landing = () => { landing = null; clearTimeout(t); g.remove(); it.style.opacity = ''; if (!it.getAttribute('style')) it.removeAttribute('style'); if (keys.join('\n') !== q.was) moved(keys); done(); };
    if (still()) landing(); else { const r = it.getBoundingClientRect(); g.animate([{ translate: `${q.tx}px ${q.ty}px`, scale: 1.06 }, { translate: `${(r.left + r.width / 2 - q.bx) / q.z}px ${(r.top + r.height / 2 - q.by) / q.z}px`, scale: 1 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }); }
    const no = e => { e.stopPropagation(); e.preventDefault(); }; window.addEventListener('click', no, true); setTimeout(() => window.removeEventListener('click', no, true), 60);   // (letting go is no click)
  }
  const down = e => { if (d || e.button || !e.isPrimary) return; const it = e.target.closest && e.target.closest(item); if (!it || !root.contains(it) || e.target.closest('input, select, textarea, label')) return; d = { p: e.pointerId, it, x: e.clientX, y: e.clientY, X: e.clientX, Y: e.clientY, touch: e.pointerType === 'touch', t: e.timeStamp }; if (d.touch) d.hold = setTimeout(() => { if (d && !d.on) lift(); }, 260); };
  const move = e => { if (!d || e.pointerId !== d.p) return; d.X = e.clientX; d.Y = e.clientY; if (!d.on) { if (Math.hypot(d.X - d.x, d.Y - d.y) < 7) return; if ((d.touch && e.timeStamp - d.t < 260) || !d.it.isConnected) {   /* (a swipe. By the finger's own time: a slow phone runs the timer late) */ clearTimeout(d.hold); d = null; return; } lift(); } ghost(); place(); };   // (a finger that moves at once scrolls the list)
  const up = e => { if (d && e.pointerId === d.p) drop(); }, hold = e => { if (d && d.on) e.preventDefault(); }, no = e => { if (d || (e.target.closest && e.target.closest(item))) e.preventDefault(); };   /* (the browser's own dragging of a picture) */
  root.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', drop); root.addEventListener('touchmove', hold, { passive: false }); root.addEventListener('dragstart', no); root.addEventListener('contextmenu', no);
  return { get on() { return !!(d && d.on) || !!landing; }, stop() { drop(); if (landing) landing(); root.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', drop); root.removeEventListener('touchmove', hold); root.removeEventListener('dragstart', no); root.removeEventListener('contextmenu', no); } };
}
