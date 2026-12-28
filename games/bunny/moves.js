// How Bunny Shooter's guns move in the hands of whoever holds one: firing with the parts that really move, reloading, drawing,
// looking at it, walking, running and aiming. In front of the eye x is forward, y up and z right, in millimetres.
//   const h = new Held('ak47', ak47(), { skin, sleeve }); camera.add(h.root);   (h.root.scale: the game's size of a millimetre)
//   h.draw(true); h.shoot(isLast); h.reload(isEmpty, missing); h.look(); each frame h.update(dt, { aim, walk, run, turn: [x, y], hold })
//   h.on = (what, h) => {}: 'shot', 'case', 'magout', 'magin', 'bolt', 'slide', 'pump', 'shell', 'cover', 'rocket', 'spin', 'done', ...
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GunKit } from './gunkit.js';
import { Hand, CURL } from './hands.js';

const { sin, cos, min, max, abs, exp, floor } = Math, V3 = (...a) => new THREE.Vector3(...a);
// ---------------- keys ----------------
// [[time, value], ...]: runs smoothly through every value and never past one. A value is a number or a list of them.
function sample(keys, t, out) {
  const n = keys.length, w = out.length, val = (i, k) => { const v = keys[i][1]; return typeof v === 'number' ? (k ? 0 : v) : v[k] || 0; };
  if (t <= keys[0][0] || n === 1) { for (let k = 0; k < w; k++) out[k] = val(0, k); return out; }
  if (t >= keys[n - 1][0]) { for (let k = 0; k < w; k++) out[k] = val(n - 1, k); return out; }
  let i = 0; while (t >= keys[i + 1][0]) i++;
  const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, a = (1 + 2 * u) * (1 - u) * (1 - u), b = u * (1 - u) * (1 - u), c = u * u * (3 - 2 * u), d = u * u * (u - 1);
  const slope = (j, k) => { if (j <= 0 || j >= n - 1) return 0; const h0 = keys[j][0] - keys[j - 1][0], h1 = keys[j + 1][0] - keys[j][0], s0 = (val(j, k) - val(j - 1, k)) / h0, s1 = (val(j + 1, k) - val(j, k)) / h1; return s0 * s1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); };
  for (let k = 0; k < w; k++) out[k] = a * val(i, k) + b * h * slope(i, k) + c * val(i + 1, k) + d * h * slope(i + 1, k);
  return out;
}
// Fast there, slow back
const kick = (t, tp) => (t < 0 ? 0 : t / tp * exp(1 - t / tp));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

// ---------------- where hands go ----------------
// at: the middle of the palm, f: where the fingers point, p: where the palm looks, c: how they are bent, on: the part it holds
const pose = (at, f, p, c, on = '') => ({ at, f, p, c: CURL[c], on });
// on the cover, but keeping its own turn while that one swings
const own = (at, f, p, c) => ({ ...pose(at, f, p, c, 'cover'), own: true });
// around a pistol grip that leans back by `lean`, w: half its width
const grip = ([x, y], lean, w, a = .32, fwd = 0, c = 'grip') => { const C = cos(lean), S = sin(lean), r = w + 14, fx = -sin(a) * r + fwd, z = cos(a) * r; return pose([x + fx * C, y - fx * S, z], [cos(a) * C, -cos(a) * S, sin(a)], [sin(a) * C, -sin(a) * S, -cos(a)], c); };
const under = (x, y, z = -12, on = '', c = 'under') => pose([x, y - 13, z], [.34, 0, .94], [0, 1, 0], c, on);
const besides = (at, on = 'mag', c = 'hold') => pose(at, [.95, .05, .3], [-.3, 0, .95], c, on);
const POCKET = { ...pose([120, -470, -90], [.6, .3, .74], [-.3, .95, 0], 'loose'), free: true };
const R = Math.PI / 180;

// A pistol's reload: the old magazine falls out while the other hand gets a new one, and the thumb lets the slide go
const pistol = (d, o) => empty => {
  const [dx, dy] = d, m = (s, x = 0, y = 0, z = 0, r = 0) => [dx * s + x, dy * s + y, z, r], up = [-14, 26, -16, .5, .34, .2];
  return { dur: empty ? o.dur : o.dur - .2, gun: [[0, 0], [.26, up], [.62, [-16, 20, -18, .46, .3, .16]], [1.06, up], [1.2, [-12, 36, -14, .42, .3, .26]], [1.44, [4, 6, -4, .1, .08, .02]], [o.dur - .04, 0]],
    left: [[.08, o.cup], [.42, POCKET], [.6, o.mag], [1.24, o.mag], [1.54, o.cup]],
    parts: { mag: [[.17, m(0)], [.24, m(26)], [.36, m(170, 0, 0, 0, -.1)], [.5, m(420, -30, 0, 0, -.5)], [.501, m(150, 40, -300, -190, .5)], [.88, m(150, 6, -8, -14, .12)], [1.02, m(78, 0, 0, 0, .02)], [1.13, m(16)], [1.19, m(0)]] },
    at: [[.17, 'magout', [0, -3, 0, 0, 0, -.02]], [1.19, 'magin', [0, 16, 0, -.02, 0, .035]], ...(empty ? [[1.42, 'slide', [10, -4, 0, 0, 0, -.05]]] : [])], shut: empty ? 1.42 : 0 };
};

const DEAGLE_REST = { hammer: .72 };
const GUNS = {
  glock17: {
    size: 17, gap: .13, hip: [330, -128, 66, 0, .035, .02], eye: 330, lean: 18 * R, half: 15, kick: [26, 5, .1, .014, .05], open: { slide: -40 },
    right: g => grip([13, -62], 18 * R, 15, .3, 0, 'pull'), left: { cup: pose([26, -76, -34], [.86, -.36, .36], [-.34, .1, .93], 'cup'), mag: pose([-6, -128, -10], [.5, .1, .86], [.26, .96, -.1], 'hold', 'mag') },
    shot: { parts: { slide: [[0, 0], [.026, -42], [.042, -42], [.095, 0]], barrel: [[0, 0], [.012, [-3, 0, 0, 0]], [.03, [-4.5, -1.4, 0, .028]], [.075, [-4.5, -1.4, 0, .028]], [.095, 0]], trigger: [[0, -.26], [.06, -.26], [.15, 0]] }, at: [[.028, 'case']] },
    reload: g => pistol([-.27, -.96], { dur: 1.75, ...g.left }),
    ready: { dur: .95, gun: [[0, [-60, -240, 30, .1, .1, -.9]], [.3, [-8, 14, -8, .22, .2, .1]], [.5, [-10, 18, -10, .26, .24, .1]], [.72, [8, 2, 2, .06, .04, -.03]], [.92, 0]], left: [[.18, 'cup'], [.34, 'slide'], [.6, 'slide'], [.84, 'cup']], parts: { slide: [[.36, 0], [.52, -41], [.565, -41], [.6, 0]] }, at: [[.36, 'rack'], [.59, 'slide', [12, -2, 0, 0, 0, -.05]]] },
    more: { slide: pose([14, 26, -26], [.34, -.1, .94], [.1, -.99, 0], 'hook', 'slide') },
  },
  deagle: {
    size: 7, gap: .3, hip: [336, -132, 68, 0, .035, .02], eye: 340, kick: [46, 14, .24, .03, .075], open: { slide: -46 }, rest: DEAGLE_REST,
    right: g => grip([11, -74], 15.6 * R, 18, .3, 0, 'pull'), left: { cup: pose([26, -88, -38], [.86, -.36, .36], [-.34, .1, .93], 'cup'), mag: pose([-10, -153, -10], [.5, .1, .86], [.26, .96, -.1], 'hold', 'mag') },
    shot: { parts: { slide: [[0, 0], [.034, -48], [.06, -48], [.13, 0]], hammer: [[0, 0], [.012, 0], [.034, .95], [.12, .72]], trigger: [[0, -.22], [.08, -.22], [.18, 0]] }, at: [[.036, 'case']] },
    reload: g => pistol([-.25, -.968], { dur: 1.9, ...g.left }),
    ready: { dur: 1.1, gun: [[0, [-60, -250, 30, .1, .1, -.95]], [.34, [-8, 14, -8, .22, .2, .1]], [.6, [-12, 20, -12, .28, .26, .12]], [.84, [10, 2, 2, .06, .04, -.04]], [1.06, 0]], left: [[.2, 'cup'], [.4, 'slide'], [.7, 'slide'], [.98, 'cup']], parts: { slide: [[.42, 0], [.61, -47], [.665, -47], [.7, 0]], hammer: [[.42, 0], [.56, .95], [.7, .72]] }, at: [[.42, 'rack'], [.69, 'slide', [16, -2, 0, 0, 0, -.06]]] },
    more: { slide: pose([12, 34, -28], [.34, -.1, .94], [.1, -.99, 0], 'hook', 'slide') },
  },
  r870: {
    size: 7, gap: .82, hip: [262, -146, 86, 0, .04, .015], eye: 270, rise: 12, kick: [58, 12, .15, .03, .085],
    right: g => pose([-30, -56, 20], [.9, -.32, .3], [.28, -.1, -.96], 'along'), left: { fore: under(404, -46, -12, 'pump') },
    shot: { dur: .8, gun: [[.16, 0], [.33, [-14, -6, -4, -.1, .02, .05]], [.5, [12, 2, 2, -.03, 0, -.02]], [.72, 0]], parts: { pump: [[.17, 0], [.33, -86], [.39, -86], [.52, 0]], bolt: [[.19, 0], [.33, -76], [.4, -76], [.52, 0]], trigger: [[0, -.24], [.08, -.24], [.17, 0]] }, at: [[.3, 'pump', [-8, 0, 0, 0, 0, .02]], [.34, 'case'], [.52, 'pump2', [12, 0, 0, 0, 0, -.02]]] },
    // one shell after the other into the tube
    reload: g => (empty, n) => {
      const E = .56, S = .34, t = { dur: 0, gun: [[0, 0], [.3, [-26, 34, -28, .62, .2, .16]]], left: [[.04, 'fore'], [.26, POCKET]], parts: { shell: [[0, [0, -400, -200, 0]]] }, at: [] };
      for (let i = 0; i < n; i++) { const b = S + i * E; t.parts.shell.push([b, [-120, -330, -150, .7]], [b + .26, [-30, -34, -10, .22]], [b + .36, [6, -6, 0, .06]], [b + .47, [66, 12, 0, 0]], [b + .471, [66, 12, 0, 0]], [b + .5, [66, 12, 0, 0]]); t.left.push([b + .02, 'shell'], [b + .46, 'shell'], [b + .53, POCKET]); t.gun.push([b + .3, [-26, 30, -28, .6, .2, .14]], [b + .42, [-18, 42, -26, .58, .2, .18]], [b + .54, [-26, 34, -28, .62, .2, .16]]); t.at.push([b + .4, 'shell', [4, 7, 0, 0, 0, .014]]); } t.each = E;
      const e = S + n * E; t.left.push([e + .24, 'fore']); t.gun.push([e + .1, [-20, 28, -22, .4, .14, .1]], [e + .3, [0, 0, 0, 0, 0, 0]]); t.dur = e + .34;
      if (empty) { t.gun.push([e + .42, [-14, -6, -4, -.1, .02, .05]], [e + .6, [12, 2, 2, -.03, 0, -.02]], [e + .8, 0]); t.parts.pump = [[e + .28, 0], [e + .43, -86], [e + .49, -86], [e + .62, 0]]; t.parts.bolt = [[e + .3, 0], [e + .43, -76], [e + .5, -76], [e + .62, 0]]; t.at.push([e + .4, 'pump', [-8, 0, 0, 0, 0, .02]], [e + .62, 'pump2', [12, 0, 0, 0, 0, -.02]]); t.dur = e + .86; }
      return t;
    },
    ready: { dur: .95, gun: [[0, [-120, -280, 0, .1, .3, -.8]], [.34, [0, 6, 0, 0, 0, .04]], [.5, [-14, -6, -4, -.1, .02, .05]], [.68, [12, 2, 2, -.03, 0, -.02]], [.9, 0]], parts: { pump: [[.36, 0], [.51, -86], [.57, -86], [.7, 0]], bolt: [[.38, 0], [.51, -76], [.58, -76], [.7, 0]] }, at: [[.48, 'pump', [-8, 0, 0, 0, 0, .02]], [.7, 'pump2', [12, 0, 0, 0, 0, -.02]]] },
    more: { shell: pose([-10, -14, -6], [.88, .12, .46], [0, .97, -.2], 'pinch', 'shell') },
  },
  mp5: {
    size: 30, gap: .075, auto: true, hip: [236, -158, 84, 0, .04, .015], eye: 170, kick: [12, 2, .022, .008, .034],
    right: g => grip([54, -66], 8 * R, 15, .3, 0, 'pull'), left: { fore: under(336, -34, -12), mag: besides([8, -84, -29]) },
    shot: { parts: { bolt: [[0, 0], [.024, -60], [.06, 0]], trigger: [[0, -.2], [.05, -.2], [.12, 0]] }, at: [[.026, 'case']] },
    // the handle is pulled back and turned up first; at the end a slap lets it go
    reload: g => empty => {
      const up = [-12, 16, -22, .36, .16, .14], D = empty ? 0 : -.5;
      return { dur: 2.62 + D, gun: [[0, 0], [.3 + D * .4, empty ? [-10, 14, 10, -.3, -.04, .06] : up], [.62 + D * .7, empty ? [-20, 14, 12, -.32, -.05, .08] : up], [.95 + D, up], [1.62 + D, [-12, 14, -22, .36, .16, .12]], [1.76 + D, [-10, 26, -20, .33, .15, .17]], ...(empty ? [[2.02, [-6, 12, 8, -.24, -.02, .06]], [2.2, [2, -4, 6, -.16, 0, -.01]]] : []), [2.5 + D, 0]],
        left: [...(empty ? [[.06, 'fore'], [.28, 'charge'], [.6, 'charge']] : [[.1, 'fore']]), [.86 + D, 'mag'], [1.12 + D, 'mag'], [1.36 + D, 'mag'], [1.84 + D, 'mag'], ...(empty ? [[2.0, 'high'], [2.1, 'slap'], [2.16, 'slap']] : []), [2.44 + D, 'fore']],
        parts: { mag: [[.88 + D, 0], [.98 + D, [2, -26, 0, .04]], [1.18 + D, [-20, -200, -70, .3]], [1.3 + D, [-70, -390, -160, .5]], [1.31 + D, [-70, -390, -160, .5]], [1.58 + D, [4, -72, -4, .06]], [1.7 + D, [0, -10, 0, 0]], [1.75 + D, 0]], ...(empty ? { charge: [[.32, 0], [.52, [-88, 0, 0, 0, 0]], [.6, [-88, 0, 0, 0, .7]], [2.08, [-88, 0, 0, 0, .7]], [2.12, [-80, 0, 0, 0, 0]], [2.17, 0]], bolt: [[.34, 0], [.52, -60], [2.12, -60], [2.17, 0]] } : {}) },
        at: [...(empty ? [[.5, 'rack', [-6, 0, 0, 0, 0, .02]], [2.1, 'bolt', [12, -8, 0, .02, 0, -.04]]] : []), [.94 + D, 'magout', [0, -4, 0, 0, 0, -.016]], [1.75 + D, 'magin', [0, 12, 0, -.02, 0, .03]]] };
    },
    ready: { dur: .85, gun: [[0, [-120, -280, 0, .1, .3, -.8]], [.3, [-4, 10, 8, -.2, 0, .06]], [.52, [-14, 8, 10, -.22, 0, .07]], [.8, 0]], left: [[.14, 'fore'], [.3, 'charge'], [.56, 'charge'], [.76, 'fore']], parts: { charge: [[.32, 0], [.48, -88], [.52, -88], [.57, 0]], bolt: [[.32, 0], [.48, -60], [.52, -60], [.57, 0]] }, at: [[.34, 'rack'], [.57, 'bolt', [10, -2, 0, 0, 0, -.03]]] },
    more: { charge: pose([396, 22, -66], [.12, .1, .98], [-.98, 0, .12], 'hook', 'charge'), high: pose([402, 104, -52], [.7, -.1, .7], [.1, -.98, .1], 'flat'), slap: pose([398, 46, -48], [.7, -.1, .7], [.1, -.98, .1], 'flat') },
  },
  ak47: {
    size: 30, gap: .1, auto: true, hip: [230, -166, 88, 0, .04, .015], eye: 190, rise: 5, kick: [24, 4, .042, .013, .046], open: {},
    right: g => grip([42, -78], 18.4 * R, 15, .3, 0, 'pull'), left: { fore: under(338, -36, -12), mag: besides([-20, -92, -30]) },
    shot: { parts: { bolt: [[0, 0], [.03, -84], [.074, 0]], trigger: [[0, -.2], [.06, -.2], [.13, 0]] }, at: [[.03, 'case']] },
    // the magazine is rocked out to the front and rocked in again; the handle is pulled with the hand reaching under the gun
    reload: g => empty => {
      const up = [-14, 22, -26, .4, .14, .2], over = [-6, 26, 8, -.6, .06, .12];
      return { dur: empty ? 2.85 : 2.05, gun: [[0, 0], [.3, up], [.52, [-14, 16, -26, .42, .14, .15]], [1.4, up], [1.56, [-12, 32, -26, .38, .14, .25]], ...(empty ? [[1.98, over], [2.14, [-26, 28, 8, -.62, .07, .15]], [2.3, [4, 20, 6, -.5, .05, .06]]] : []), [empty ? 2.76 : 1.96, 0]],
        left: [[.1, 'fore'], [.34, 'mag'], [1.62, 'mag'], ...(empty ? [[1.94, 'bolt'], [2.16, 'bolt'], [2.26, 'away']] : []), [empty ? 2.66 : 1.9, 'fore']],
        parts: { mag: [[.38, 0], [.52, [5, -5, 0, .5]], [.66, [26, -44, -8, .62]], [.86, [-20, -300, -130, .9]], [.98, [-60, -440, -200, 1]], [1.0, [-60, -440, -200, 1]], [1.32, [16, -30, -4, .6]], [1.42, [3, -4, 0, .5]], [1.55, 0]], ...(empty ? { bolt: [[1.95, 0], [2.13, -86], [2.17, -86], [2.215, 0]] } : {}) },
        at: [[.44, 'magout', [0, -4, 0, 0, 0, -.02]], [1.55, 'magin', [0, 12, 0, -.03, 0, .03]], ...(empty ? [[1.98, 'rack'], [2.21, 'bolt', [16, -3, 0, 0, 0, -.04]]] : [])] };
    },
    ready: { dur: 1.1, gun: [[0, [-120, -280, 0, .1, .3, -.8]], [.38, [-6, 24, 8, -.55, .06, .1]], [.58, [-26, 28, 8, -.6, .07, .14]], [.74, [4, 18, 6, -.45, .04, .05]], [1.05, 0]], left: [[.1, 'fore'], [.36, 'bolt'], [.6, 'bolt'], [.68, 'away'], [.98, 'fore']], parts: { bolt: [[.39, 0], [.56, -86], [.61, -86], [.655, 0]] }, at: [[.42, 'rack'], [.65, 'bolt', [16, -3, 0, 0, 0, -.04]]] },
    more: { bolt: pose([222, -34, 34], [-.12, .99, 0], [-.98, -.12, .1], 'hook', 'bolt'), away: pose([190, -70, 60], [-.1, .98, .1], [-.95, -.1, -.2], 'loose') },
  },
  m4a1: {
    size: 30, gap: .08, auto: true, hip: [226, -158, 88, 0, .04, .015], eye: 170, kick: [15, 3, .027, .009, .038], open: { bolt: -60 },
    right: g => grip([28, -76], 16 * R, 15, .3, 0, 'pull'), left: { fore: under(290, -34, -12), mag: besides([4, -84, -28]) },
    shot: { parts: { bolt: [[0, 0], [.022, -62], [.06, 0]], trigger: [[0, -.2], [.05, -.2], [.12, 0]] }, at: [[.024, 'case']] },
    // the old magazine falls out while the other hand gets a new one; a slap on the catch lets the bolt go
    reload: g => empty => {
      const up = [-12, 24, -24, .42, .14, .2], D = empty ? 0 : -.3;
      return { dur: 2.2 + D, gun: [[0, 0], [.26, up], [.42, [-12, 18, -24, .46, .16, .16]], [1.28, up], [1.4, [-10, 34, -24, .4, .14, .25]], ...(empty ? [[1.68, [-10, 22, -16, .3, .12, .14]], [1.78, [-6, 20, 0, .22, .04, .12]]] : []), [2.12 + D, 0]],
        left: [[.1, 'fore'], [.4, POCKET], [.62, 'mag'], [1.44, 'mag'], ...(empty ? [[1.64, 'near'], [1.73, 'catch'], [1.79, 'catch']] : []), [2.06 + D, 'fore']],
        parts: { mag: [[.2, 0], [.27, [0, -30, 0, 0]], [.4, [4, -190, 0, -.1]], [.55, [10, -470, 0, -.35]], [.56, [-60, -430, -180, .6]], [1.12, [6, -86, -6, .12]], [1.28, [0, -20, 0, 0]], [1.36, 0]] },
        at: [[.2, 'magout', [0, -3, 0, 0, 0, -.015]], [1.36, 'magin', [0, 13, 0, -.02, 0, .03]], ...(empty ? [[1.73, 'bolt', [10, -2, 7, -.03, .02, -.02]]] : [])], shut: empty ? 1.735 : 0 };
    },
    ready: { dur: 1.0, gun: [[0, [-120, -280, 0, .1, .3, -.8]], [.34, [4, -8, -6, .16, .06, .02]], [.56, [-14, -10, -8, .18, .07, .06]], [.7, [12, -4, -3, .08, .03, -.02]], [.96, 0]], left: [[.1, 'fore'], [.36, 'charge'], [.6, 'charge'], [.68, 'back'], [.92, 'fore']], parts: { charge: [[.38, 0], [.55, -72], [.6, -72], [.66, 0]], bolt: [[.38, 0], [.55, -62], [.6, -62], [.645, 0]] }, at: [[.4, 'rack'], [.645, 'bolt', [14, -2, 0, 0, 0, -.03]]] },
    more: { charge: pose([16, 30, -46], [.12, -.1, .98], [-.98, -.1, .12], 'hook', 'charge'), back: pose([-70, 50, -80], [.4, -.1, .9], [-.5, -.7, .3], 'loose'), near: pose([112, -24, -86], [.95, .2, .2], [-.2, 0, .98], 'flat'), catch: pose([112, -26, -31], [.95, .2, .2], [-.2, 0, .98], 'flat') },
  },
  m82: {
    size: 10, gap: .55, hip: [246, -204, 110, 0, .045, .01], eye: 150, slow: 1.35, kick: [92, 16, .12, .02, .12], open: { bolt: -76 },
    right: g => grip([42, -92], 15 * R, 16.5, .3, 0, 'pull'), left: { fore: under(372, -58, -14), mag: { ...under(6, -88, -14, 'mag'), c: CURL.flat } },
    shot: { parts: { bolt: [[0, 0], [.05, -78], [.09, -78], [.17, 0]], trigger: [[0, -.2], [.08, -.2], [.2, 0]] }, at: [[.055, 'case']] },
    reload: g => empty => {
      const up = [-20, 34, -22, .34, .1, .16], over = [-10, 4, -34, -.86, .1, .12];
      return { dur: empty ? 3.6 : 2.75, gun: [[0, 0], [.4, up], [.66, [-20, 26, -22, .36, .1, .12]], [1.75, up], [1.95, [-18, 48, -22, .32, .1, .21]], ...(empty ? [[2.42, over], [2.68, [-32, 6, -34, -.9, .11, .16]], [2.86, [6, 2, -28, -.74, .08, .06]]] : []), [empty ? 3.5 : 2.66, 0]],
        left: [[.12, 'fore'], [.42, 'mag'], [2.02, 'mag'], ...(empty ? [[2.38, 'bolt'], [2.72, 'bolt'], [2.82, 'away']] : []), [empty ? 3.38 : 2.56, 'fore']],
        parts: { mag: [[.5, 0], [.62, [0, -22, 0, 0]], [.86, [10, -190, -60, -.1]], [1.12, [-30, -470, -190, -.3]], [1.16, [-30, -470, -190, -.3]], [1.6, [6, -74, -4, -.04]], [1.8, [0, -18, 0, 0]], [1.92, 0]], ...(empty ? { bolt: [[0, -76], [2.4, -76], [2.62, -84], [2.74, -84], [2.8, 0]] } : {}) },
        at: [[.56, 'magout', [0, -6, 0, 0, 0, -.02]], [1.92, 'magin', [0, 18, 0, -.02, 0, .03]], ...(empty ? [[2.44, 'rack'], [2.79, 'bolt', [22, -4, 0, 0, 0, -.035]]] : [])] };
    },
    ready: { dur: 1.35, gun: [[0, [-160, -320, 0, .1, .3, -.7]], [.48, [-8, 34, -34, -.82, .1, .1]], [.76, [-30, 36, -34, -.87, .11, .15]], [.94, [6, 30, -28, -.7, .08, .05]], [1.3, 0]], left: [[.12, 'fore'], [.46, 'bolt'], [.8, 'bolt'], [.88, 'away'], [1.2, 'fore']], parts: { bolt: [[.5, 0], [.74, -84], [.82, -84], [.88, 0]] }, at: [[.54, 'rack'], [.875, 'bolt', [22, -4, 0, 0, 0, -.035]]] },
    more: { bolt: pose([294, -44, 80], [-.1, .99, 0], [-.99, -.1, .06], 'hook', 'bolt'), away: pose([256, -92, 104], [-.1, .98, .1], [-.95, -.1, -.2], 'loose') },
  },
  m249: {
    size: 100, gap: .085, auto: true, hip: [276, -190, 98, 0, .045, .01], lift: 0, eye: 170, slow: 1.3, kick: [16, 3, .02, .012, .04],
    right: g => grip([33, -84], 14 * R, 16, .3, 0, 'pull'), left: { fore: under(420, -57, -12), mag: { ...under(4, -128, -30, 'mag'), c: CURL.flat } },
    shot: { parts: { trigger: [[0, -.2], [.05, -.2], [.12, 0]] }, at: [[.03, 'case']] },
    // cover up, old box away, new box on, belt in, cover down, handle back
    reload: g => () => {
      const up = [44, -30, -40, .22, .2, -.05], w = [40, 6, -44, .34, .2, .03];
      return { dur: 5.1, gun: [[0, 0], [.4, up], [1.1, [44, -38, -40, .2, .2, -.08]], [1.5, w], [2.7, w], [2.86, [40, 18, -44, .32, .2, .08]], [3.2, up], [3.76, [44, -48, -40, .2, .2, -.11]], [4.2, [-12, 22, 6, -.4, .05, .06]], [4.44, [-32, 26, 6, -.44, .06, .1]], [4.62, [4, 16, 4, -.3, .04, .02]], [5.02, 0]],
        left: [[.1, 'fore'], [.42, 'edge'], [.5, 'edge'], [.66, 'held'], [.95, 'held'], [1.2, 'mag'], [2.78, 'mag'], [3.1, 'lid'], [3.24, 'lid'], [3.42, 'top'], [3.5, 'top'], [3.7, 'shut'], [3.82, 'press'], [4.18, 'bolt'], [4.46, 'bolt'], [4.54, 'away'], [4.94, 'fore']],
        parts: { cover: [[.46, 0], [.64, -.55], [.86, -1.42], [.97, -1.34], [3.36, -1.34], [3.56, -.8], [3.73, -.04], [3.76, 0]], mag: [[1.24, 0], [1.38, [0, -20, -10, 0]], [1.62, [-20, -210, -130, 0]], [1.82, [-60, -420, -230, 0]], [1.9, [-60, -420, -230, 0]], [2.4, [6, -80, -26, 0]], [2.64, [0, -18, -4, 0]], [2.76, 0]], bolt: [[4.2, 0], [4.42, -96], [4.48, -96], [4.54, 0]] },
        at: [[.5, 'cover', [0, -4, 0, 0, 0, -.01]], [1.3, 'magout'], [2.76, 'magin', [0, 14, 0, -.02, 0, .02]], [3.2, 'belt'], [3.75, 'cover2', [0, -14, 0, 0, 0, -.03]], [4.24, 'rack'], [4.535, 'bolt', [16, -3, 0, 0, 0, -.03]]] };
    },
    ready: { dur: 1.3, gun: [[0, [-160, -320, 0, .1, .3, -.7]], [.46, [-10, 22, 6, -.38, .05, .05]], [.72, [-30, 26, 6, -.42, .06, .1]], [.9, [6, 16, 4, -.28, .04, .02]], [1.25, 0]], left: [[.12, 'fore'], [.44, 'bolt'], [.76, 'bolt'], [.84, 'away'], [1.16, 'fore']], parts: { bolt: [[.48, 0], [.7, -96], [.78, -96], [.84, 0]] }, at: [[.52, 'rack'], [.835, 'bolt', [16, -3, 0, 0, 0, -.03]]] },
    more: { edge: own([-240, 0, -44], [.3, .55, .78], [.75, .35, -.3], 'flat'), held: own([-180, -38, -18], [-.05, .9, .43], [1, .1, 0], 'flat'), top: own([-184, 8, -44], [.1, .85, .5], [.2, -.3, .93], 'hold'), shut: own([-176, 22, -44], [.75, .35, .56], [-.3, -.5, .8], 'hold'), press: pose([150, 74, -8], [.5, -.12, .86], [.16, -.98, 0], 'flat'), lid: pose([196, 52, -26], [.4, -.24, .88], [.1, -.96, -.2], 'pinch'), bolt: pose([306, -54, 70], [-.1, .99, 0], [-.99, -.1, .06], 'hook', 'bolt'), away: pose([256, -104, 96], [-.1, .98, .1], [-.95, -.1, -.2], 'loose') },
  },
  rpg7: {
    size: 1, lift: -46, gap: .4, hip: [372, -100, 104, 0, .05, .015], eye: 200, slow: 1.25, kick: [70, 22, .1, .02, .16], rest: { hammer: .5 },
    right: g => grip([174, -80], 8 * R, 14, .3, 0, 'pull'), left: { fore: grip([20, -80], 6 * R, 14.6, .3, 0, 'grip') },
    shot: { parts: { trigger: [[0, -.24], [.1, -.24], [.24, 0]], hammer: [[0, .5], [.02, 0], [2, 0]] }, at: [[.02, 'rocket']] },
    // a new rocket goes into the front of the tube
    reload: g => () => ({ dur: 3.1, gun: [[0, 0], [.45, [-96, 6, -20, .1, .24, .12]], [1.5, [-100, 2, -20, .1, .26, .1]], [1.86, [-134, 0, -24, .1, .24, .08]], [2.3, [-96, 4, -18, .06, .2, .1]], [2.95, 0]],
      left: [[.1, 'fore'], [.5, POCKET], [.7, 'rocket'], [1.92, 'rocket'], [2.1, 'let'], [2.62, 'fore']],
      parts: { rocket: [[.5, [240, -520, -260, .7, .5]], [.72, [240, -520, -260, .7, .5]], [1.28, [210, -34, -30, .06, .05]], [1.5, [150, 0, 0, 0, 0]], [1.84, 0]], hammer: [[2.3, 0], [2.5, .5]] },
      at: [[1.5, 'magout', [-4, 0, 0, 0, 0, 0]], [1.84, 'magin', [-16, 0, 0, 0, 0, .02]], [2.48, 'rack']], loads: .5 }),
    ready: { dur: .95, gun: [[0, [-160, -320, 0, .1, .3, -.7]], [.5, [6, 10, 0, 0, 0, .03]], [.9, 0]], at: [] },
    more: { rocket: pose([640, -58, -6], [.5, .1, .86], [0, .98, .2], 'under', 'rocket'), let: pose([560, -120, -60], [.5, .1, .86], [0, .98, .2], 'loose') },
  },
  minigun: {
    size: 300, lift: 0, noAim: true, gap: .045, auto: true, spin: .42, hip: [200, -330, 190, 0, .15, .2], eye: 150, slow: 1.5, kick: [10, 3, .008, .008, .03],
    right: g => grip([-116, -46], 12 * R, 16, .3, 0, 'grip'), left: { fore: pose([172, 152, -23], [.06, -.06, .99], [0, -1, -.06], 'over'), mag: { ...pose([0, -116, 58], [.4, 0, .92], [0, 1, 0], 'flat', 'mag') } },
    shot: { parts: {}, at: [[.02, 'case']] },
    reload: g => () => ({ dur: 3.5, gun: [[0, 0], [.45, [70, 196, 10, .74, .06, .1]], [2.36, [70, 196, 10, .74, .06, .1]], [2.56, [70, 214, 10, .72, .06, .13]], [3.36, 0]], left: [[.1, 'fore'], [.56, 'mag'], [2.6, 'mag'], [3.2, 'fore']],
      parts: { mag: [[.62, 0], [.8, [0, -30, 6, 0]], [1.12, [-30, -260, -60, 0]], [1.4, [-70, -520, -160, 0]], [1.46, [-70, -520, -160, 0]], [2.06, [4, -90, 2, 0]], [2.34, [0, -20, 0, 0]], [2.48, 0]] }, at: [[.7, 'magout', [0, -8, 0, 0, 0, -.02]], [2.48, 'magin', [0, 18, 0, -.02, 0, .02]], [2.9, 'spin']] }),
    ready: { dur: 1.25, gun: [[0, [-120, -360, 0, .1, .3, -.5]], [.62, [0, 12, 0, 0, 0, .03]], [1.2, 0]], at: [[.6, 'spin']] },
    more: {},
  },
};
export const SCOPED = new Set(['m82', 'rpg7']);   // (aiming with these looks through their scope, which the game draws)
export const SIZES = Object.fromEntries(Object.entries(GUNS).map(([k, g]) => [k, g.size])), GAPS = Object.fromEntries(Object.entries(GUNS).map(([k, g]) => [k, g.gap])), AUTO = new Set(Object.keys(GUNS).filter(k => GUNS[k].auto));

const TURNS = new Set(['trigger', 'hammer', 'cover', 'selector']);   // (parts whose one number is a turn, not a way along x)
const six = () => [0, 0, 0, 0, 0, 0], P0 = V3(), P1 = V3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), QS = new THREE.Quaternion(), EU = new THREE.Euler(), M0 = new THREE.Matrix4(), ONE = V3(1, 1, 1);
const now = [0, 0, 0, 0, 0, 0], c15 = new Array(15).fill(0);

// a shotgun shell, made the first time one is needed
function shellMesh() { const k = new GunKit(); k.part('shell').turned('brass', [[-34, 0], [-34, 11.2], [-32, 11.4], [-31.6, 10.2], [-18, 10.2], [-18, 0]], 0, 0, { n: 18 }).turned('hull', [[-19, 0], [-19, 9.9], [30, 9.9], [33, 8.4], [34, 4], [33, 0]], 0, 0, { n: 18 }); return k.build().userData.parts.shell; }

export class Held {
  constructor(name, gun, colors = {}) {
    const g = GUNS[name]; this.name = name; this.g = g; this.gun = gun; this.parts = gun.userData.parts; this.marks = gun.userData.marks; this.on = () => {};
    const m = this.marks, P = g.poses = { ...g.left, ...g.more }; if (!P.fore) P.fore = P.cup; this.rightPose = g.right(g); this.leftPose = P.fore;
    this.root = new THREE.Group(); this.view = new THREE.Group(); this.view.rotation.y = Math.PI / 2; this.root.add(this.view); this.mount = new THREE.Group(); this.view.add(this.mount); this.mount.add(gun);
    this.pivot = V3(...m.grip); gun.position.copy(this.pivot).negate(); this.right = new Hand(1, colors); this.left = new Hand(-1, colors); for (const h of [this.right, this.left]) this.view.add(h.root, h.arm);
    if (name === 'r870') { const s = this.parts.shell = shellMesh(); s.userData.at = [120, -48, 0]; s.position.set(120, -48, 0); s.visible = false; gun.add(s); }
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(...m.muzzle); this.port = new THREE.Object3D(); this.port.position.set(...m.eject); gun.add(this.muzzle, this.port); if (m.back) { this.back = new THREE.Object3D(); this.back.position.set(...m.back); gun.add(this.back); }
    this.aimed = m.sight.map((v, i) => -(v - m.grip[i])); this.aimed[0] += g.eye; this.aimed[1] -= g.rise || 0;
    this.s = { aim: 0, run: 0, walk: 0, step: 0, t: 0, sway: [0, 0], turn: 0, speed: 0 }; this.bumps = []; this.act = null; this.fired = 9; this.empty = false; this.belted = 0; this.still = false; this.trigger = 0;
  }
  get busy() { return !!this.act; }
  get ready() { return !this.act && this.fired >= (this.g.shot.dur || this.g.gap); }
  play(line) { this.act = { ...line, t: 0, next: 0, ats: [...(line.at || [])].sort((a, b) => a[0] - b[0]), wasOpen: this.empty }; }
  bump(v, tp = .07) { this.bumps.push({ t: 0, v, tp }); if (this.bumps.length > 24) this.bumps.shift(); }
  shoot(last = false) {
    const k = this.g.kick, a = 1 - this.s.aim * .35, r = () => Math.random() * 2 - 1, side = r() * k[3] * a; this.fired = 0; this.cased = 0; this.empty = last; this.trigger = 1;
    this.bump([-k[0] * a, k[1] * a, r() * k[1] * .4, r() * k[3] * .8, side, k[2] * a], k[4]); if (k[2] > .08) this.bump([0, 0, 0, 0, side * .4, k[2] * .3 * a], k[4] * 2.6);
    if (this.parts.rocket) this.parts.rocket.visible = false; this.on('shot', this);
  }
  // empty: nothing left in it; missing: how many it lacks (the shotgun takes one after the other)
  reload(empty = this.empty, missing = 7, rate = 1) { this.fired = 9; this.play({ ...this.g.reload(this.g)(empty, missing), name: 'reload', rate }); }
  // the shotgun: enough shells, close it after the one that is going in
  enough() { if (this.act && this.act.each) this.act.skip = true; }
  draw(first = false) { this.bumps.length = 0; this.play(first ? { ...this.g.ready, name: 'ready' } : { dur: .42, name: 'draw', gun: [[0, [-70, -260, 20, .1, .16, -.8]], [.3, [2, 8, 0, 0, 0, .03]], [.42, 0]] }); }
  away() { this.play({ dur: .26, name: 'away', gun: [[0, 0], [.26, [-70, -280, 20, .1, .16, -.8]]], keep: true }); }
  // Turned to one side, then to the other
  look() { const l = this.g.eye > 300 ? 1 : this.g.slow ? .42 : .66, w = this.g.slow || 1; this.play({ dur: 3.5 * w, name: 'look', gun: [[0, 0], [.55 * w, [20 + (1 - l) * 90, 50 * l, -70 * l, -.42, -.75 * l, .3]], [1.35 * w, [20 + (1 - l) * 90, 54 * l, -72 * l, -.5, -.82 * l, .34]], [1.95 * w, [14 + (1 - l) * 90, 40 * l, -30, .62, .72 * l, .22]], [2.8 * w, [14 + (1 - l) * 90, 44 * l, -32, .7, .8 * l, .26]], [3.45 * w, 0]] }); }
  update(dt, { aim = 0, walk = 0, run = 0, turn = null, hold = false, air = false } = {}) {
    const g = this.g, s = this.s, w = g.slow || 1, near = (a, b, r) => a + (b - a) * (1 - exp(-dt * r)); s.t += dt; this.fired += dt;
    const act = this.act; if (act) aim = run = 0; if (g.noAim) aim = 0;
    s.aim = near(s.aim, aim, 14 / w); s.run = near(s.run, run && walk > .1 && this.fired > .25 ? 1 : 0, 9 / w); s.walk = near(s.walk, air ? 0 : walk, 9); s.step += dt * (6.4 + s.run * 4.2) * (walk > .05 ? 1 : 0);
    if (turn) { s.sway[0] = near(s.sway[0] + turn[0] * -26, 0, 9 / w); s.sway[1] = near(s.sway[1] + turn[1] * -26, 0, 9 / w); for (const i of [0, 1]) s.sway[i] = max(-34, min(34, s.sway[i])); }
    // ---- the gun ----
    const G = six(), a = ease(s.aim), calm = 1 - a * .86, H = g.hip, b = s.step, amp = s.walk * calm * (this.still ? .35 : 1), rn = s.run;
    for (let i = 0; i < 6; i++) G[i] = H[i] * (1 - a) + (i < 3 ? this.aimed[i] * a : 0);
    G[1] += sin(s.t * 1.5) * 1.5 * calm - abs(sin(b)) * (7 + rn * 12) * amp + 3 * amp; G[2] += cos(b) * (6 + rn * 16) * amp + sin(s.t * .9) * .8 * calm; G[0] += sin(b * 2) * 3 * amp; G[3] += cos(b) * (.014 + rn * .05) * amp; G[5] += sin(s.t * 1.5 + .8) * .0025 * calm + sin(b * 2 + .6) * .008 * amp;
    if (g.eye > 300) { G[0] -= rn * 40; G[1] += rn * 4; G[2] -= rn * 6; G[3] += rn * .12; G[4] += rn * .2; G[5] += rn * .62; } else { G[0] += rn * 26; G[1] -= rn * 22; G[2] -= rn * 18; G[3] += rn * .22; G[4] += rn * .5; G[5] += rn * .24; }
    G[2] += s.sway[0] * .6 * calm; G[1] += s.sway[1] * .5 * calm; G[4] -= s.sway[0] * .0016 * calm; G[3] += s.sway[0] * .0022 * calm; G[5] += s.sway[1] * .0014 * calm;
    if (act) { sample(act.gun, act.t, now); for (let i = 0; i < 6; i++) G[i] += now[i]; if (act.name === 'reload') { const e = ease(max(0, min(1, act.t / .34, (act.dur - act.t) / .42))); G[1] += e * (g.lift ?? 46); G[2] -= e * 20; } } else if (g.shot.gun && this.fired < 1) { sample(g.shot.gun, this.fired, now); for (let i = 0; i < 6; i++) G[i] += now[i] * (1 - a * .6); }
    for (let i = this.bumps.length; i--;) { const x = this.bumps[i], e = kick(x.t, x.tp); x.t += dt; for (let j = 0; j < 6; j++) G[j] += (x.v[j] || 0) * e; if (x.t > x.tp * 12) this.bumps.splice(i, 1); }
    this.mount.position.set(G[0], G[1], G[2]); this.mount.quaternion.setFromEuler(EU.set(G[3], G[4], G[5], 'YZX')); this.mount.updateMatrix();
    // ---- its parts ----
    const shut = act && act.shut, open = this.empty && !(shut && act.t > shut) ? 1 : 0;
    for (const n in this.parts) {
      if (n === 'body' || n === 'barrels') continue; const p = this.parts[n], at = p.userData.at, line = act && act.parts && act.parts[n], shot = g.shot.parts[n]; now.fill(0);
      if (line) sample(line, act.t, now); else if (shot && !act && this.fired < 1.2) { sample(shot, this.fired, now); if (open && g.open && g.open[n] != null && this.fired > .025) now[0] = min(now[0], g.open[n]); } else if (g.open && g.open[n] != null) now[0] = shut && act.t > shut ? g.open[n] * max(0, 1 - (act.t - shut) / .045) : open * g.open[n]; else if (g.rest && g.rest[n]) now[0] = g.rest[n];
      if (n === 'trigger' && hold && !act) now[0] = min(now[0], -.24);
      if (TURNS.has(n)) { p.rotation.z = now[0]; continue; }
      p.position.set(at[0] + now[0], at[1] + now[1], at[2] + now[2]); p.rotation.set(n === 'charge' ? now[4] : 0, n === 'charge' ? 0 : now[4], now[3]);
    }
    if (this.parts.belt && this.parts.mag) { const m = this.parts.mag; this.parts.belt.position.copy(m.position).sub(P0.set(...m.userData.at)); }
    if (this.parts.shell) this.parts.shell.visible = !!(act && act.parts && act.parts.shell && act.t > .3);
    if (this.parts.rocket && act && act.loads) this.parts.rocket.visible = act.t > act.loads;
    if (this.gun.userData.belt && this.fired < g.gap) this.gun.userData.belt(this.belted + ease(min(1, this.fired / g.gap))); else if (this.fired < 1 && this.fired - dt < g.gap) { this.belted = (this.belted + 1) % 1; }
    if (this.parts.barrels) { const goal = hold && !act ? 1 : this.fired < .1 ? 1 : 0; s.speed += (goal - s.speed) * (1 - exp(-dt * (goal ? 7 : 1.7))); if (act && act.name !== 'reload' && act.t > .6) s.speed = max(s.speed, .5 * (1 - (act.t - .6))); this.parts.barrels.rotation.x -= s.speed * dt * 46; this.spun = s.speed; }
    // ---- the hands ----
    const EL = V3(-90, -330 - a * 120, 190 + a * 40), LL = V3(70, -400, -210); this.set(this.right, this.rightPose, null, 0, EL); this.fingers(this.right, this.rightPose, null, 0, !act && (hold || this.fired < .08) ? 1 : 0);
    let A = this.leftPose, B = null, u = 0; if (act && act.left) { const L = act.left, of = x => (typeof x === 'string' ? g.poses[x] : x); let i = 0; while (i < L.length && act.t >= L[i][0]) i++; if (i === 0) A = of(L[0][1]); else if (i === L.length) A = of(L[i - 1][1]); else { A = of(L[i - 1][1]); B = of(L[i][1]); u = ease((act.t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); } }
    this.set(this.left, A, B, u, LL); this.fingers(this.left, A, B, u, 0);
    // ---- what happens on the way ----
    if (act) { act.t += dt * (act.rate || 1); while (act.next < act.ats.length && act.t >= act.ats[act.next][0]) { const [, what, v] = act.ats[act.next++]; if (v) this.bump(v, .06); this.on(what, this); if (what === 'shell' && act.skip) { const n = act.ats.filter(x => x[1] === 'shell').length; act.t += (n - act.next) * act.each; act.next = n; act.skip = false; } } if (act.t >= act.dur && !act.keep) { if (act.name === 'reload') this.empty = false; this.act = null; if (this.parts.rocket && act.name === 'reload') this.parts.rocket.visible = true; this.fired = 9; this.on('done', this, act.name); } }
    else { const l = g.shot.at; while ((this.cased || 0) < l.length && this.fired >= l[this.cased || 0][0] && this.fired < 1.2) { const [, what, v] = l[this.cased++]; if (v) this.bump(v, .06); this.on(what, this); } }
  }
  // Where a pose is right now, in front of the eye
  spot(side, p, pos, q) {
    Hand.turn(side, p.f, p.p, q); pos.set(...p.at); if (p.free) return;
    if (p.on && this.parts[p.on]) { const m = this.parts[p.on], h = p.on === 'cover' || p.on === 'mag' || p.on === 'shell' || p.on === 'rocket', at = m.userData.at; if (h) { if (!p.own) q.premultiply(m.quaternion); if (p.on === 'rocket') pos.sub(P1.set(...at)); pos.applyQuaternion(m.quaternion).add(m.position); } else pos.add(m.position).sub(P1.set(...at)); }
    pos.sub(this.pivot).applyMatrix4(this.mount.matrix); q.premultiply(this.mount.quaternion);
  }
  set(hand, a, b, u, elbow) { this.spot(hand.side, a, P0, Q0); if (b) { const x = P0.clone(), q = Q0.clone(); this.spot(hand.side, b, P0, Q0); P0.lerpVectors(x, P0, u); Q0.slerpQuaternions(q, Q0.clone(), u); } hand.place(P0, Q0, elbow); }
  fingers(hand, a, b, u, pull) { for (let i = 0; i < 15; i++) c15[i] = a.c[i] + (b ? (b.c[i] - a.c[i]) * u : 0); if (hand.side > 0) { c15[1] += pull * .16; c15[2] += pull * .14; } hand.curl(c15); }
}
