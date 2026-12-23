// The emote ring: ten places around your character, the same ten in every 3D game (`emotes` in your look, items.js).
// It opens over the game with your character in the middle. A click, a tap or the keys 1 to 9 and 0 pick a place.
//   const ring = createEmoteRing({ host, onPick: emote => …, onClose: picked => … })
//   ring.open(list)      list: up to ten { id, name, pic } in the order of the ring
//   ring.key(e)          a keydown while it's open: true when it was one of the ring's
//   ring.close(), ring.isOpen, ring.dispose()
// How it looks is up to each game: set the --er-… variables below on the host.
export const RING_PLACES = 10;
const IN = 96, OUT = 190, GAP = 5, SIZE = 400;   // (in the drawing's own units; the ring is 400 across)
const NS = 'http://www.w3.org/2000/svg';
const CSS = `
.er-ring { position: absolute; left: 50%; top: 50%; width: min(440px, 86vmin); aspect-ratio: 1; transform: translate(-50%, -50%); z-index: var(--er-z, 30); pointer-events: none; }
.er-ring[hidden] { display: none; }
.er-ring svg { display: block; width: 100%; height: 100%; overflow: visible; font-family: inherit; }
.er-place { cursor: pointer; pointer-events: auto; outline: none; transform-origin: 0 0; animation: er-out .26s cubic-bezier(.2, .9, .3, 1.15) backwards; animation-delay: calc(var(--i) * 18ms); }
.er-place.is-none { cursor: default; }
.er-fill { fill: var(--er-fill, rgba(18, 19, 24, .9)); transition: fill .15s ease; }
.er-edge { fill: none; stroke: var(--er-line, rgba(255, 255, 255, .55)); stroke-width: var(--er-edge, 1.6px); stroke-linejoin: round; transition: stroke .15s ease; }
.er-seam { fill: none; stroke: var(--er-seam, transparent); stroke-width: 1.6px; stroke-dasharray: 7 5; stroke-linecap: round; }
.er-in { transition: transform .22s cubic-bezier(.2, .9, .3, 1.4); }
.er-place:not(.is-none):is(:hover, :focus-visible) .er-in { transform: translate(var(--px), var(--py)); }
.er-place:not(.is-none):is(:hover, :focus-visible, .is-on) .er-fill { fill: var(--er-hot, rgba(70, 74, 88, .95)); }
.er-place:not(.is-none):is(:hover, :focus-visible) .er-edge { stroke: var(--er-hot-line, #fff); }
.er-name { fill: var(--er-text, #fff); font-size: 12.5px; font-weight: 700; text-anchor: middle; }
.er-key { fill: var(--er-dim, rgba(255, 255, 255, .6)); font-size: 10.5px; font-weight: 700; text-anchor: middle; }
.is-none .er-name { fill: var(--er-dim, rgba(255, 255, 255, .45)); font-weight: 600; }
.er-figure { fill: none; stroke: var(--er-text, #fff); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; opacity: .85; }
.er-ring.is-touch .er-key { display: none; }
@keyframes er-out { from { opacity: 0; transform: scale(.72); } }
html[data-epilepsy] .er-ring *, .er-ring.is-still * { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) { .er-ring * { animation: none !important; transition: none !important; } }
`;
// One place: a piece of the ring with straight gaps between the pieces, so they're as far apart inside as outside.
// grow: this much bigger on every side (below 0: smaller, for the seam). k: how far the corners are rounded.
function placePath(i, k = 0, grow = 0) {
  const step = Math.PI * 2 / RING_PLACES, a0 = -Math.PI / 2 + i * step, a1 = a0 + step, r0 = IN - grow, r1 = OUT + grow, half = GAP / 2 - grow; k = Math.max(0, k + grow);
  const at = (r, a, s, more = 0) => { const d = a + s * (Math.asin(half / r) + more / r); return [Math.cos(d) * r, Math.sin(d) * r]; };
  const to = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y); return [p[0] + x / l * k, p[1] + y / l * k]; };
  const f = p => p.map(v => v.toFixed(2)).join(' '), A = at(r0, a0, 1), B = at(r1, a0, 1), C = at(r1, a1, -1), D = at(r0, a1, -1);
  return `M${f(to(A, B))}L${f(to(B, A))}Q${f(B)} ${f(at(r1, a0, 1, k))}A${r1} ${r1} 0 0 1 ${f(at(r1, a1, -1, k))}Q${f(C)} ${f(to(C, D))}L${f(to(D, C))}Q${f(D)} ${f(at(r0, a1, -1, k))}A${r0} ${r0} 0 0 0 ${f(at(r0, a0, 1, k))}Q${f(A)} ${f(to(A, B))}Z`;
}
let measure = null;
function fit(text, room) {   // (a long name ends in …)
  if (!measure) { measure = document.createElement('canvas').getContext('2d'); measure.font = '700 12.5px sans-serif'; }
  let t = String(text || ''); if (measure.measureText(t).width <= room) return t;
  while (t.length > 1 && measure.measureText(t + '…').width > room) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
const make = (tag, cls, parent, attrs = {}) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
const FIGURE = 'M0 -13.5m-4.6 0a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0M0 -8V6M0 -4L-9 -11M0 -4L9 1M0 6L-7 17M0 6L8 15';   // (for an emote with no picture)

export function createEmoteRing({ host, onPick, onClose, touch = false, still = () => false, corner = 8 }) {
  if (!document.getElementById('er-css')) { const s = document.createElement('style'); s.id = 'er-css'; s.textContent = CSS; document.head.append(s); }
  const box = document.createElement('div'); box.className = 'er-ring'; box.hidden = true; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', 'Emotes'); host.append(box);
  let list = null;
  function draw() {
    box.replaceChildren(); box.classList.toggle('is-touch', !!(typeof touch === 'function' ? touch() : touch)); box.classList.toggle('is-still', !!still());
    const svg = make('svg', '', box, { viewBox: `${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}` });
    for (let i = 0; i < RING_PLACES; i++) {
      const e = list[i] || null, a = -Math.PI / 2 + (i + .5) * Math.PI * 2 / RING_PLACES, c = Math.cos(a), s = Math.sin(a), r = (IN + OUT) / 2 + 2, x = c * r, y = s * r;
      const g = make('g', 'er-place' + (e ? '' : ' is-none'), svg, { style: `--i:${i};--px:${(c * 7).toFixed(1)}px;--py:${(s * 7).toFixed(1)}px`, role: 'menuitem', ...(e ? { tabindex: '-1', 'data-place': i, 'aria-label': e.name } : { 'aria-disabled': 'true', 'aria-label': 'Empty' }) });
      const inside = make('g', 'er-in', g);
      make('path', 'er-fill', inside, { d: placePath(i, corner) }); make('path', 'er-edge', inside, { d: placePath(i, corner) }); make('path', 'er-seam', inside, { d: placePath(i, corner, -6) });
      if (e && e.pic) {
        const pic = make('image', 'er-pic', inside, { x: x - 25, y: y - 33, width: 50, height: 50, preserveAspectRatio: 'xMidYMid meet' });
        pic.addEventListener('error', () => { pic.remove(); make('path', 'er-figure', inside, { d: FIGURE, transform: `translate(${x} ${y - 9})` }); });
        pic.setAttribute('href', e.pic);
      } else if (e) make('path', 'er-figure', inside, { d: FIGURE, transform: `translate(${x} ${y - 9})` });
      make('text', 'er-name', inside, { x, y: e ? y + 28 : y + 4 }).textContent = e ? fit(e.name, 74) : 'Empty';
      const n = s > .1 ? IN + 13 : OUT - 14;   // (its number, on the side away from the name)
      if (e) make('text', 'er-key', inside, { x: c * n, y: s * n + 4 }).textContent = String((i + 1) % 10);
    }
  }
  const pick = i => { const e = list && list[i]; if (!e) return false; close(true); onPick(e, i); return true; };
  function open(l) { list = [...l].slice(0, RING_PLACES); draw(); box.hidden = false; }
  function close(picked = false) { if (!list) return; list = null; box.hidden = true; box.replaceChildren(); if (onClose) onClose(picked); }
  box.addEventListener('click', ev => { const g = ev.target instanceof Element && ev.target.closest('[data-place]'); if (g) pick(+g.dataset.place); });
  return {
    el: box, open, close, pick, dispose() { list = null; box.remove(); },
    get isOpen() { return !!list; },
    // 1 to 9 and 0, on the number row or the number pad. An empty place does nothing, and the game doesn't get the key either.
    // (e.code: on a French keyboard the number row types & é " without Shift)
    key(e) { const d = /^\d$/.test(e.key) ? e.key : (/^Digit(\d)$/.exec(e.code || '') || [])[1]; if (!list || !d) return false; pick((+d + 9) % 10); return true; },
    has: node => node instanceof Node && box.contains(node),
  };
}
