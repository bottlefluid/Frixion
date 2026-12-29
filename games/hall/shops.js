// The Main Hall: its sixteen shops. Every shop is a kit of its own, so what isn't in view costs nothing. (0, 0, 0) of a shop is
// the middle of its front at the floor, +z looks into the hall, the room goes back to z -21. What every shop looks like: LOOKS.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from '../unusual/build.js';
import { BRASS, CREAM, shadeOf, onWall, panels, cornice, drawOn, mat } from '../unusual/things.js';
import { createF6, buildParts } from '../avatar/f6.js';
import { ITEMS } from '../avatar/items.js';
import { HALL, UNITS } from './arch.js';
import { SHOPS } from './rules.js';
import { ROOMS, EMBLEM } from './rooms.js';
import { HALL_GOODS } from './goods.js';

const { sin, cos, PI, min, max, abs, floor, round } = Math, Q = { of: 'wood', solid: false }, MET = { of: 'metal', solid: false };
const itemOf = id => ITEMS.find(i => i.id === id), LINEN = '#d8c8a8', BUST = { head: LINEN, torso: LINEN, armL: LINEN, armR: LINEN, legL: LINEN, legR: LINEN };
// paint: the front, wall and two: the wallpaper, of: its pattern, wood: what is lower on the walls and the counter, floor: [surface, a, b, size], awning: two colors
export const LOOKS = {
  bank: { paint: '#2c4a43', wall: '#cbbf9f', two: '#c1b491', of: 'stripes', size: 1.2, wood: '#4a3024', floor: ['marble', '#efe8d8', '#5d6f68', 3] },
  hats: { paint: '#7a2f33', wall: '#e2cfa6', two: '#d3bd8e', of: 'stripes', size: 1.4, wood: '#6b3f2a', floor: ['planks', '#a8743f', '#93612f'], awning: ['#8c2f38', CREAM] },
  clothes: { paint: '#33506e', wall: '#c9d2cf', two: '#8fa3a6', of: 'bloom', size: 1.5, wood: '#6d4a30', floor: ['planks', '#b98a56', '#a37444'], awning: ['#3d5f82', CREAM] },
  bags: { paint: '#5a3d29', wall: '#c4a97a', two: '#b0946a', of: 'stripes', size: 2, wood: '#53351f', floor: ['wood', '#7d5232'] },
  optics: { paint: '#e4dcc8', wall: '#a9c4bf', two: '#97b5b0', of: 'stripes', size: 1, wood: '#e9e0cc', floor: ['tile', '#f1ead9', '#3f5a58', 1.6], dark: true },
  titles: { paint: '#3a3f46', wall: '#b9a789', two: '#a8977a', of: 'plaster', wood: '#4a3a2c', floor: ['planks', '#8a6540', '#775433'] },
  badges: { paint: '#54303f', wall: '#8f5663', two: '#7e4957', of: 'bloom', size: 1.8, wood: '#4d2f26', floor: ['wood', '#6b432a'], awning: ['#6e3b4e', '#e3c98d'] },
  decorations: { paint: '#d9b978', wall: '#ece2cf', two: '#d9c9a4', of: 'stripes', size: 1.1, wood: '#f0e8d8', floor: ['marble', '#f3ecdf', '#cbb28a', 4], dark: true },
  banners: { paint: '#8c3b2b', wall: '#dccfb4', two: '#ccbd9d', of: 'plaster', wood: '#6d4630', floor: ['planks', '#a0713f', '#8b5f33'], awning: ['#a8463a', '#e9d9b0'] },
  nameplates: { paint: '#2f5f73', wall: '#d6d3c4', two: '#c4c1b0', of: 'brick', size: 1.6, wood: '#4d5a5c', floor: ['tile', '#d9d2c0', '#8b9a98', 2] },
  frames: { paint: '#6a5226', wall: '#7d3b3b', two: '#702f31', of: 'stripes', size: 1.6, wood: '#5a3a24', floor: ['wood', '#754b2c'] },
  effects: { paint: '#2d3558', wall: '#2f3a5e', two: '#3d4a76', of: 'dots', size: 1.3, wood: '#3a2f4a', floor: ['marble', '#48507a', '#39406a', 3] },
  themes: { paint: '#e9e2d2', wall: '#efe8d8', two: '#e2dac6', of: 'plaster', wood: '#c9a46c', floor: ['planks', '#c9a270', '#b88f5d'], dark: true, awning: ['#c8574c', '#efe6d4'] },
  fonts: { paint: '#24262b', wall: '#a35f45', two: '#d9c9ae', of: 'brick', size: 1.7, wood: '#3d2f27', floor: ['planks', '#7d5b3c', '#6a4b30'] },
  music: { paint: '#4d6b4a', wall: '#6f8a5f', two: '#5f7a52', of: 'stripes', size: 1.8, wood: '#6b4228', floor: ['carpet', '#7a3f35'], awning: ['#557551', '#efe2bf'] },
  pings: { paint: '#7a5a2c', wall: '#c9b48a', two: '#b9a276', of: 'plaster', wood: '#5c3d25', floor: ['planks', '#93683d', '#7f5730'] },
};

// ---------------- the front ----------------
// a sunk field in woodwork: a frame around a darker plate
export function field(k, x, y, z, w, h, c, o = {}) { const q = { of: o.of || 'wood', solid: false, cut: 0.05 }, t = o.t || 0.16; k.box(x, y, z - 0.02, w, h, 0.06, shadeOf(c, 0.84), { ...q, cut: 0 }); for (const s of [-1, 1]) { k.box(x + s * (w - t) / 2, y, z + 0.03, t, h, 0.16, shadeOf(c, 1.1), q); k.box(x, s < 0 ? y : y + h - t, z + 0.03, w, t, 0.16, shadeOf(c, 1.1), q); } }
function front(k, s, L) {
  const c = L.paint, c2 = shadeOf(c, 1.16), gold = L.dark ? '#6b4f22' : '#e2c06a', atm = s.id === 'bank', q = { ...Q, of: 'gloss' };
  for (const e of [-1, 1]) {
    const X = e * 8.05; k.box(e * 3.85, 0, 0, 0.7, 10.6, 0.9, c, { ...q, cut: 0.07, solid: true }); k.box(e * 12.35, 0, 0, 0.6, 10.6, 0.9, c, { ...q, solid: true });
    for (const x of [3.85, 12.35]) { k.box(e * x, 0, 0.04, x < 5 ? 0.95 : 0.8, 1.1, 1.1, c2, q); k.box(e * x, 9.9, 0.04, x < 5 ? 0.95 : 0.8, 0.5, 1.1, c2, q); k.fine(() => k.box(e * x, 1.5, 0.46, 0.34, 8, 0.06, c2, q)); }
    if (atm) { k.box(X, 0, -0.35, 8.2, 10.6, 1, c, { ...q, solid: true }); k.box(X, 0, 0.14, 8, 0.9, 0.3, c2, q); continue; }
    k.box(X, 0, -0.3, 8, 2.3, 0.7, c, { ...q, solid: true }); k.box(X, 0, 0.02, 8, 0.5, 0.3, c2, q); for (let i = 0; i < 3; i++) field(k, X + (i - 1) * 2.6, 0.72, 0.09, 2.3, 1.25, c, { of: 'gloss' }); k.box(X, 2.3, 0.02, 8.2, 0.24, 0.9, c2, { ...q, cut: 0.08 });
    k.box(X, 8.2, -0.25, 8, 0.24, 0.42, c, q); for (const x of [-1.35, 1.35]) k.box(X + x, 2.5, -0.25, 0.16, 5.8, 0.3, c, { ...q, cut: 0.04 }); k.fine(() => { for (let i = -2; i <= 2; i++) k.box(X + i * 1.35, 8.4, -0.25, 0.12, 2.2, 0.26, c, { ...q, cut: 0.03 }); });
    k.solid(X, 2.3, -0.3, 8, 8.4, 0.4);
    // the shop window: a floor for the goods, a low wall behind it
    k.box(X, 0, -2.1, 8, 2.35, 3.2, shadeOf(L.wood, 0.9), { of: 'wood', solid: true, cut: 0.05 }); k.box(X, 2.35, -2.1, 7.9, 0.08, 3.1, L.awning ? L.awning[0] : '#6d3a38', { of: 'cloth', solid: false }); k.box(X, 2.3, -3.75, 8, 1.5, 0.22, L.wood, { ...Q, cut: 0.06 }); k.tube([[X - 4, 6.4, -3.75], [X + 4, 6.4, -3.75]], 0.07, BRASS, { of: 'metal', n: 6 }); for (const x of [-4, 4]) k.tube([[X + x * 0.97, 3.7, -3.75], [X + x * 0.97, 6.4, -3.75]], 0.07, BRASS, { of: 'metal', n: 6 });
  }
  // the doors stand open, folded back against the shop windows
  for (const e of [-1, 1]) k.at(e * 3.42, 0.06, -0.5, e * PI / 2, b => {   // (the leaf goes from its hinge into the room, its outside looks at the way in)
    const w = 3.2, m = e * w / 2; for (const x of [0.17, w - 0.17]) b.box(e * x, 0, 0, 0.34, 9.9, 0.24, c, q); for (const [y, h] of [[0, 0.7], [3, 0.4], [9.4, 0.5]]) b.box(m, y, 0, w - 0.6, h, 0.24, c, q); field(b, m, 0.7, -0.02 * e, w - 0.68, 2.3, c, { of: 'gloss' }); b.fine(() => { b.box(m, 3.4, 0, 0.1, 6, 0.14, c, q); b.box(m, 6.6, 0, w - 0.68, 0.1, 0.14, c, q); });
    b.at(e * (w - 0.17), 3.7, 0, 0, h => { for (const z of [-1, 1]) { h.box(0, 0, z * 0.14, 0.18, 1.1, 0.06, BRASS, MET); h.tube([[0, 0.15, z * 0.16], [0, 0.2, z * 0.42], [0, 0.9, z * 0.42], [0, 0.95, z * 0.16]], 0.05, BRASS, { of: 'metal', bend: 3 }); } });
  });
  k.box(0, 10.3, -0.1, 7, 0.4, 0.7, c, q); k.box(0, -0.02, -0.2, 7, 0.1, 1.1, BRASS, { ...MET, of: 'ribs', size: 0.25 }); k.at(0, 0.03, -2.6, 0, b => mat(b, 5.4, 2.8, L.awning ? L.awning[0] : c));
  // the board with the name
  k.box(0, 10.6, 0, 25.3, 2.5, 0.9, c, { ...q, cut: 0.05 }); k.box(0, 10.6, 0.42, 25.3, 0.22, 0.3, c2, q); k.box(0, 12.86, 0.42, 25.3, 0.24, 0.3, c2, q); field(k, 0, 10.98, 0.46, 19.6, 1.7, c, { of: 'gloss', t: 0.12 }); cornice(k, -12.65, 12.65, 14.3, c, 0.9);
  drawOn(k, 0, 11.83, 0.56, 18.8, 1.5, (g, w, h) => { let z = h * 0.86; const t = s.name.toUpperCase(), f = () => { g.font = `700 ${z}px Georgia, "Times New Roman", serif`; if ('letterSpacing' in g) g.letterSpacing = z * 0.1 + 'px'; }; f(); const m = g.measureText(t).width; if (m > w * 0.9) { z *= w * 0.9 / m; f(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = L.dark ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.45)'; g.fillText(t, w / 2 + z * 0.04, h * 0.55 + z * 0.05); g.fillStyle = gold; g.fillText(t, w / 2, h * 0.55); }, { px: 52, clear: true });
  for (const e of [-1, 1]) k.at(e * 11.2, 10.7, 0.5, 0, b => { b.plate([[-0.5, 0], [0.5, 0], [0.5, 0.3], [0.36, 0.5], [0.42, 1.7], [0.62, 2.1], [0.62, 2.3], [-0.62, 2.3], [-0.62, 2.1], [-0.42, 1.7], [-0.36, 0.5], [-0.5, 0.3]], 0.5, 0, 0, 0.1, c2, { of: 'gloss' }); b.fine(() => { b.ring(0, 1.25, 0.38, 0.3, gold, { t: 0.06, of: 'metal' }); b.ball(0, 1.25, 0.36, 0.3, 0.3, 0.16, gold, { of: 'metal', n: 10 }); }); });
  if (L.awning) for (const e of [-1, 1]) awning(k, e * 8.35, L.awning);
  // the sign that hangs out over the way: an iron arm with the shop's own thing on it
  k.at(3.3, 9.35, 0.45, 0, b => { b.box(0, -0.7, 0.04, 0.34, 1.9, 0.12, '#23302d', MET); b.tube([[0, 0.8, 0.05], [0, 0.8, 3.1]], 0.09, '#23302d', { of: 'metal' }); b.tube([[0, -0.5, 0.08], [0, 0.1, 1], [0, 0.62, 1.7], [0, 0.72, 2.5]], 0.06, '#23302d', { of: 'metal', bend: 4 }); b.fine(() => { b.ring(0, 0.28, 0.72, 0.3, '#23302d', { ry: PI / 2, t: 0.045, of: 'metal' }); b.ball(0, 0.8, 3.15, 0.3, 0.3, 0.3, BRASS, { of: 'metal', n: 10 }); }); for (const z of [2.1, 3.0]) b.tube([[0, 0.75, z], [0, 0.1, z]], 0.035, '#23302d', { of: 'metal', n: 5 }); });
}
// a striped blind over a shop window, its edge in scallops
function awning(k, x, [a, b]) {
  const w = 7.9, y1 = 10.55, z1 = 0.5, y0 = 9.1, z0 = 3.5, n = 12; k.quad([x - w / 2, y0, z0], [x + w / 2, y0, z0], [x + w / 2, y1, z1], [x - w / 2, y1, z1], a, { of: 'stripes', two: b, size: w / 6 }); k.quad([x + w / 2, y0 - 0.02, z0], [x - w / 2, y0 - 0.02, z0], [x - w / 2, y1 - 0.02, z1], [x + w / 2, y1 - 0.02, z1], shadeOf(a, 0.75), { of: 'stripes', two: shadeOf(b, 0.75), size: w / 6 });
  for (let i = 0; i < n; i++) { const m = w / n, X = x - w / 2 + (i + 0.5) * m; k.plate([[-m / 2, 0], [m / 2, 0], [m / 2, -0.45], [m * 0.33, -0.66], [0, -0.74], [-m * 0.33, -0.66], [-m / 2, -0.45]], 0.05, X, y0 + 0.02, z0, i % 2 ? b : a, { of: 'cloth', cut: 0 }); }
  k.tube([[x - w / 2, y0, z0 - 0.04], [x + w / 2, y0, z0 - 0.04]], 0.06, '#23302d', { of: 'metal', n: 5 }); for (const e of [-1, 1]) { k.tube([[x + e * w / 2, y0, z0 - 0.04], [x + e * w / 2, 8.3, 0.4]], 0.06, '#23302d', { of: 'metal', n: 5 }); k.plate([[0.5, y1 - y0], [z0, 0], [z0, -0.3], [0.5, -0.3]].map(([p, q]) => [-p, q]), 0.03, x + e * w / 2, y0, 0, shadeOf(a, 0.9), { ry: PI / 2, cut: 0, of: 'cloth' }); }
}

// ---------------- the room ----------------
const D = -21.4, SIDE = 12.4, TOP = 13.2;
function room(k, s, L) {
  const [of, a, b, size] = L.floor, plain = L.of === 'plaster' ? { of: 'plaster' } : { of: L.of, two: L.two, size: L.size };
  k.sheet([-SIDE, 0.02, -0.4], [SIDE, 0.02, -0.4], [SIDE, 0.02, D], [-SIDE, 0.02, D], a, { of, two: b || a, ...(size ? { size } : {}), j: 0 }); k.solid(0, -1, (D - 0.4) / 2, 26, 1.02, -D);
  k.sheet([-SIDE, 0, D], [SIDE, 0, D], [SIDE, TOP, D], [-SIDE, TOP, D], L.wall, plain); k.sheet([-SIDE, 0, -0.4], [-SIDE, 0, D], [-SIDE, TOP, D], [-SIDE, TOP, -0.4], L.wall, plain); k.sheet([SIDE, 0, D], [SIDE, 0, -0.4], [SIDE, TOP, -0.4], [SIDE, TOP, D], L.wall, plain); k.sheet([-SIDE, 10.5, -0.45], [-SIDE, TOP, -0.45], [SIDE, TOP, -0.45], [SIDE, 10.5, -0.45], L.wall, { of: 'plaster' });
  k.sheet([-SIDE, TOP, D], [SIDE, TOP, D], [SIDE, TOP, -0.4], [-SIDE, TOP, -0.4], '#efe7d6', { of: 'plaster' }); k.box(0, TOP + 0.1, D / 2 - 0.2, 26, 0.5, 21.6, '#e2d8c2', { of: 'plaster' }); k.box(0, 0, D - 0.4, 26, TOP + 0.4, 0.6, L.wall, { of: 'plaster' }); for (const e of [-1, 1]) k.box(e * (SIDE + 0.35), 0, D / 2 - 0.2, 0.6, TOP + 0.4, 21.6, L.wall, { of: 'plaster' });
  for (const w of ['n', 'w', 'e']) { onWall(k, [-SIDE, D, SIDE, -3.9], w, (b2, len) => panels(b2, -len / 2, len / 2, 3.4, L.wood, { each: 3.4 })); onWall(k, [-SIDE, D, SIDE, -0.45], w, (b2, len) => cornice(b2, -len / 2, len / 2, TOP, '#efe7d6', 0.8)); }
  for (const z of [-8.2, -15.6]) hanging(k, 0, TOP, z, L);
}
function hanging(k, x, y, z, L) { k.at(x, y, z, 0, b => { b.lathe(0, -0.3, 0, [[0, 0], [0.3, 0], [0.75, 0.2], [0.8, 0.3], [0, 0.3]], BRASS, { of: 'metal' }); b.tube([[0, -0.2, 0], [0, -2.3, 0]], 0.07, BRASS, { of: 'metal', n: 6 }); b.lathe(0, -2.75, 0, [[0, 0.1], [0.5, 0], [0.62, 0.12], [0.42, 0.3], [0.16, 0.55], [0, 0.6]], BRASS, { of: 'metal', n: 14 }); b.ball(0, -4, 0, 1.7, 1.4, 1.7, '#ffeecb', { glow: true, n: 16 }); b.lathe(0, -4.12, 0, [[0, 0], [0.12, 0.05], [0.1, 0.2], [0, 0.22]], BRASS, { of: 'metal', n: 10 }); b.lamp(0, -3.6, 0, { p: 1.15, r: 21, color: L.lamp || '#ffd9a0', halo: b.low ? 0 : 4.5, k: 0.22 }); }); }
// the counter with a till; the keeper stands behind it
export function counter(k, w, L, z = -16) {
  k.box(0, 0, z, w, 3.2, 2.1, L.wood, { of: 'wood', cut: 0.08 }); k.box(0, 0, z + 0.1, w + 0.2, 0.5, 2.2, shadeOf(L.wood, 0.8), Q); k.box(0, 3.2, z + 0.08, w + 0.6, 0.3, 2.7, shadeOf(L.wood, 1.15), { of: 'wood', cut: 0.09 }); const n = max(2, round(w / 2.6)), m = (w - 0.3) / n; for (let i = 0; i < n; i++) field(k, -w / 2 + 0.15 + (i + 0.5) * m, 0.72, z + 1.06, m - 0.22, 2.2, L.wood); k.tube([[-w / 2, 0.42, z + 1.6], [w / 2, 0.42, z + 1.6]], 0.09, BRASS, { of: 'metal', n: 7 }); for (const e of [-1, 0, 1]) k.tube([[e * (w / 2 - 0.4), 0.42, z + 1.6], [e * (w / 2 - 0.4), 0.42, z + 1.1]], 0.07, BRASS, { of: 'metal', n: 6 });
  k.at(w / 2 - 1.9, 3.5, z, 0, till); k.at(-w / 2 + 1.2, 3.5, z + 0.6, 0, b => { b.lathe(0, 0, 0, [[0, 0], [0.42, 0], [0.42, 0.08], [0.3, 0.12], [0.36, 0.16], [0.3, 0.36], [0.12, 0.46], [0, 0.47]], BRASS, { of: 'metal' }); b.ball(0, 0.44, 0, 0.13, 0.14, 0.13, BRASS, { of: 'metal', n: 8 }); });
}
export function till(k) {
  const q = { of: 'metal', solid: false }; k.box(0, 0, 0, 2.3, 0.62, 1.7, '#7a4a2c', { of: 'wood' }); k.box(0, 0.14, 0.86, 2, 0.36, 0.08, '#8f5a36', Q); k.box(0, 0.24, 0.93, 0.4, 0.1, 0.08, BRASS, q); k.plate([[-0.8, 0], [0.8, 0], [0.8, 0.35], [0.1, 0.95], [0.1, 1.9], [-0.8, 1.9]], 2.1, 0, 0.62, 0, '#b98f3e', { of: 'metal', ry: -PI / 2, cut: 0.1 });
  k.at(0, 1.27, 0.45, { rx: 0.71 }, b => { for (let r = 0; r < (b.low ? 2 : 4); r++) for (let i = 0; i < 6; i++) { b.cyl(-0.8 + i * 0.32, 0, -0.33 + r * 0.22, 0.08, 0.14, i === 5 ? '#b8463c' : '#f2ead6', { n: 8, solid: false, cut: 0.02 }); } });
  k.box(0, 2.2, -0.44, 1.8, 0.62, 0.5, '#8f6a2a', { ...q, cut: 0.12 }); k.box(0, 2.3, -0.17, 1.5, 0.42, 0.04, '#1d2422', { of: 'gloss', solid: false }); drawOn(k, 0, 2.51, -0.14, 1.4, 0.36, (g, w, h) => { g.fillStyle = '#f2dca0'; g.font = `700 ${h * 0.78}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', w / 2, h * 0.54); }, { px: 60, clear: true, glow: true });
  k.tube([[1.06, 1.1, 0], [1.4, 1.1, 0], [1.42, 1.5, 0.3]], 0.05, BRASS, { of: 'metal' }); k.ball(1.42, 1.42, 0.34, 0.2, 0.2, 0.2, '#7a2f33', { n: 10, of: 'gloss' }); k.fine(() => { for (const x of [-0.8, 0.8]) k.ring(x * 0.9, 1.4, -0.86, 0.22, BRASS, { t: 0.04, of: 'metal' }); k.box(0, 2.82, -0.44, 1.2, 0.1, 0.3, BRASS, q); });
}

// ---------------- the drawn goods ----------------
const seen = new Map();   // id -> its picture, once it has loaded
function picture(g, map, o) {
  const c = map.image, x = c.getContext('2d'); if (!g) return;
  if (g.cat === 'titles') { const h = c.height; let z = h * 0.6; x.font = `800 ${z}px Georgia, serif`; const m = x.measureText(g.name).width; if (m > c.width * 0.88) z *= c.width * 0.88 / m; x.font = `800 ${z}px Georgia, serif`; const f = x.createLinearGradient(0, 0, c.width, 0); g.colors.forEach((q, i) => f.addColorStop(i, q)); x.fillStyle = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(g.name, c.width / 2, h * 0.53); map.needsUpdate = true; return; }
  const svg = (g.art || `<svg viewBox="0 0 24 24" fill="none">${g.svg}</svg>`).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" `);
  if (g.colors) { const f = x.createLinearGradient(0, 0, g.cat === 'nameplates' ? c.width : 0, g.cat === 'nameplates' ? 0 : c.height); g.colors.forEach((q, i) => f.addColorStop(i / (g.colors.length - 1), q)); x.fillStyle = f; x.fillRect(0, 0, c.width, c.height); map.needsUpdate = true; }
  const e = seen.get(g.id) || new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); }); seen.set(g.id, e);
  e.then(i => { if (i) { x.drawImage(i, 0, 0, c.width, c.height); map.needsUpdate = true; if (o.done) o.done(); } });
}

// ---------------- all of them ----------------
export const placeOf = s => ({ x: s.side * HALL.W, y: s.up ? HALL.F : 0, z: UNITS[s.at], ry: -s.side * PI / 2 });
// a point inside a shop, in the hall
export function inHall(s, x, y, z) { const p = placeOf(s), c = cos(p.ry), n = sin(p.ry); return [p.x + x * c + z * n, p.y + y, p.z - x * n + z * c]; }

export function buildShops({ still = false, low = false, solids, only = null } = {}) {
  const root = new THREE.Group(), list = [], todo = SHOPS.filter(s => !only || only.includes(s.id));
  const glass = new THREE.MeshBasicMaterial({ color: '#e9f4f2', transparent: true, opacity: 0.13, depthWrite: false });
  function make(s) {
    const L = LOOKS[s.id], P = placeOf(s), k = createKit({ still, low, solids }), inn = low && s.id !== 'bank' ? createKit({ still, low, solids }) : k, t = { s, k, inn, L, near: new THREE.Group(), keeper: null, spots: [], ticks: [], at: P, on: null }, goods = [], clear = [];
    const tools = {
      L, s, low, field, counter,
      // something from the avatar shops, standing where the kit is building: its own middle at (x, y, z)
      wear(b, id, x, y, z, { ry = 0, rx = 0, rz = 0, size = 1 } = {}) { const w = b.where(x, y, z), m = new THREE.Matrix4().compose(new THREE.Vector3(w.x, w.y, w.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, w.ry + ry, rz, 'YXZ')), new THREE.Vector3(size, size, size)); for (const p of itemOf(id).parts || []) goods.push({ ...p, at: m }); },
      // a tailor's dummy with clothes on
      dummy(b, wear, x, y, z, ry = 0, { size = 1, bald = true } = {}) { const w = b.where(x, y, z), a = createF6({ look: { colors: BUST, wear }, items: new Map(wear.map(id => [id, itemOf(id)])) }); a.body.position.set(w.x, w.y, w.z); a.body.rotation.y = w.ry + ry; a.body.scale.setScalar(size); if (bald) a.head.visible = false; t.near.add(a.body); t.dummies = [...(t.dummies || []), a]; b.solid(x, y, z, 3 * size, 5 * size, 1.4 * size); return a; },
      tick(fn) { t.ticks.push(fn); }, spot(kind, x, z, o = {}) { const [X, Y, Z] = inHall(s, x, o.y || 0, z); t.spots.push({ kind, shop: s, x: X, y: Y, z: Z, ...o, y: Y }); },
      // clear glass: a pane, or a box (d) for a show case. All of a shop is one mesh
      pane(b, x, y, z, w, h, d = 0, ry = 0) { const q = b.where(x, y + h / 2, z), g = (d ? new THREE.BoxGeometry(w, h, d) : new THREE.PlaneGeometry(w, h)).toNonIndexed(); g.rotateY(q.ry + ry); g.translate(q.x, q.y, q.z); clear.push(...g.attributes.position.array); g.dispose(); },
      // one of the drawn goods (goods.js) as a picture
      art(b, id, x, y, z, w, h, o = {}) { const g = HALL_GOODS.find(i => i.id === id), m = drawOn(b, x, y, z, w, h, c => { if (o.back) { c.fillStyle = o.back; c.fillRect(0, 0, 999, 999); } }, { px: o.px || 320 / max(w, h), ry: o.ry, rx: o.rx, clear: true, glow: o.glow, parent: t.near }); picture(g, m.material.map, o); return m; },
    };
    k.at(P.x, P.y, P.z, P.ry, b => { front(b, s, L); if (s.id !== 'bank') for (const e of [-1, 1]) { tools.pane(b, e * 8.05, 2.5, -0.25, 7.9, 8); tools.pane(b, e * 3.42, 3.4, -2.1, 2.6, 6, 0, PI / 2); } b.at(3.3, 8.55, 3.05, 0, e => (EMBLEM[s.id] || (() => {}))(e, L)); }); inn.at(P.x, P.y, P.z, P.ry, b => { room(b, s, L); ROOMS[s.id](b, tools); });
    for (const q of new Set([k, inn])) q.finish([P.x - 24, P.y - 1, P.z - 14, P.x + 24, P.y + 15.5, P.z + 14]);
    if (inn !== k) {   // weak graphics cards: far away a shop is its front with a plain lit wall behind the glass
      const g = k.keep(new THREE.BoxGeometry(24.6, 12.6, 3.4)), m = k.keep(new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(L.wall || '#cbbd9f').multiplyScalar(0.62) })), [x, y, z] = inHall(s, 0, 6.3, -2.3); t.flat = new THREE.Mesh(g, m); t.flat.position.set(x, y, z); t.flat.rotation.y = P.ry; k.root.add(t.flat, inn.root); }
    if (goods.length) inn.root.add(buildParts(goods));
    if (clear.length) { const g = k.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(clear, 3)); const m = new THREE.Mesh(g, glass); m.renderOrder = 4; k.root.add(m); }
    // who sells here
    const mine = (s.mine || []).map(([id]) => itemOf(id)).filter(Boolean), it = new Map(ITEMS.map(i => [i.id, i])), wear = tools.keeper || ({ hats: ['av_hall_tophat', 'av_hall_waistcoat', 'av_hall_pinstripe'], clothes: ['av_hall_waistcoat', 'av_hall_plaid', 'av_hall_roundglasses'], bags: ['av_hall_flatcap', 'av_hall_sweater', 'av_hall_corduroy'], optics: ['av_hall_roundglasses', 'av_hall_waistcoat', 'av_hall_pinstripe'], bank: ['av_hall_porter', 'av_hall_tailcoat', 'av_hall_pinstripe', 'av_hall_moustache'] }[s.id] || [['av_hall_sweater', 'av_hall_corduroy', 'av_hall_flatcap'], ['av_hall_waistcoat', 'av_hall_plaid', 'av_hall_beret'], ['av_hall_trenchcoat', 'av_hall_pinstripe', 'av_hall_boater'], ['av_hall_waistcoat', 'av_hall_corduroy', 'av_hall_moustache']][(s.at + s.up * 2 + (s.side > 0 ? 1 : 0)) % 4]);
    void mine; const skins = ['#f1c27d', '#c68642', '#ffdbb5', '#8d5524', '#e0ac69', '#5c3a21'], n = SHOPS.indexOf(s), tone = skins[n % 6], f = createF6({ look: { colors: { head: tone, armL: tone, armR: tone, legL: tone, legR: tone }, wear }, items: it, name: s.id }), [kx, ky, kz] = inHall(s, tools.stand || 0, 0, -18.4);
    f.body.rotation.y = 0; const g = new THREE.Group(); g.position.set(kx, ky, kz); g.rotation.y = P.ry; g.add(f.body); t.near.add(g); t.keeper = { f, g, ry: P.ry, look: 0 }; tools.spot('counter', 0, -12.9, { r: 5 }); k.at(P.x, P.y, P.z, P.ry, b => b.solid(tools.stand || 0, 0, -18.4, 3, 5, 1.4));
    k.root.add(t.near); root.add(k.root); list.push(t); return t;
  }
  let since = 0;
  return {
    root, list, left: () => todo.length,
    step() { const s = todo.shift(); return s ? make(s) : null; },   // builds one more
    all() { while (todo.length) make(todo.shift()); return list; },
    spots: () => list.flatMap(t => t.spots),
    // pos: where the player is. Dummies and keepers are only there from near by
    update(t, dt, pos) {
      since += dt; for (const x of list) {
        const d = Math.hypot(pos.x - x.at.x, pos.z - x.at.z), on = d < (x.flat ? (x.on ? 41 : 38) : 46) && abs(pos.y - x.at.y) < 11; if (on !== x.on) { x.on = on; x.near.visible = on; if (x.flat) { x.flat.visible = !on; x.inn.root.visible = on; } }
        if (!on) continue; const q = x.keeper, face = Math.atan2(pos.x - q.g.position.x, pos.z - q.g.position.z), a = Math.atan2(sin(face - q.ry), cos(face - q.ry)), to = d < 26 ? max(-0.9, min(0.9, a)) : 0; q.look += (to - q.look) * min(1, dt * 4); q.f.move(dt, 0, false, q.wave > 0 ? 'wave' : null); if (q.wave > 0) q.wave -= dt; q.f.head.rotation.y += q.look * 0.75; q.g.rotation.y = q.ry + q.look * 0.35; for (const fn of x.ticks) fn(t, dt, d);
      }
    },
    dispose() { glass.dispose(); for (const x of list) { x.keeper.f.dispose(); for (const a of x.dummies || []) a.dispose(); if (x.inn !== x.k) x.inn.dispose(); x.k.dispose(); } root.removeFromParent(); },
  };
}
