// The Main Hall: the building. A long hall with a floor of marble, two storeys of shops on both sides (shops.js puts them in),
// galleries on iron columns, a wide staircase, a roof of iron and glass, a clock that shows the time and a fountain.
// x runs across, z along. You come in at +z and look to -z, where the stairs and the clock are. 1 unit is a stud, people are 5 tall.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from '../unusual/build.js';
import { things } from './more.js';
import { BRASS, shadeOf, bench, palm, pot, lampPost, cornice, drawOn, bunch } from '../unusual/things.js';
import { SHOPS } from './rules.js';

const { sin, cos, PI, min, max, abs, floor, round } = Math;
// W: the line of the shop fronts, G: the edge of the galleries, L: the end walls, F: how high the upper floor is, H: where the roof begins
export const HALL = { W: 32, G: 22, L: 64, F: 16, H: 36, RISE: 17, UNIT: 28 }, UNITS = [-42, -14, 14, 42];
const { W, G, L, F, H, RISE } = HALL, STONE = '#e6dcc6', TRIM = '#d3c6aa', IRON = '#2c4a43', DARK = '#22352f', WOOD = '#6b3f2a', RED = '#8c2f2b', GREEN = '#6f8a78', MARBLE = '#efe8d8';
const roof = a => [cos(a) * W, H + sin(a) * RISE];   // a: 0 (east) to PI (west)

// ---------------- parts ----------------
function column(k, x, y, z, h) {
  k.at(x, y, z, 0, b => {
    b.box(0, 0, 0, 2.5, 0.9, 2.5, TRIM, { of: 'stone', cut: 0.12 }); b.lathe(0, 0.9, 0, [[1.15, 0], [1.2, 0.14], [1.2, 0.34], [1, 0.46], [0.86, 0.62], [0.9, 0.8], [0.72, 0.98], [0.66, 1.2], [0.66, 3.1], [0.76, 3.18], [0.76, 3.42], [0.6, 3.54], [0.54, h - 4.3], [0.66, h - 4.2], [0.66, h - 3.98], [0.56, h - 3.86], [0.62, h - 3.3], [1.05, h - 2.5], [1.2, h - 2.3], [1.2, h - 2.1], [0, h - 2.1]], IRON, { of: 'metal', n: b.low ? 8 : 16 });
    b.fine(() => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; b.leaf(sin(a) * 0.6, h - 3.3, cos(a) * 0.6, 1.2, 0.5, BRASS, { ry: a, up: 1.25, droop: 1.1, fold: 0.2, of: 'metal' }); } }); b.box(0, h - 1.2, 0, 2.3, 1.2, 2.3, IRON, { of: 'metal', solid: false }); b.solid(0, 0.9, 0, 1.5, h - 1, 1.5);
  });
}
// the iron arch between two columns: a plate with a round opening and a ring in each corner. w wide, under y
const spandrel = (() => { let s = null; return w => { if (s) return s; const q = new THREE.Shape(), a = w / 2 - 1.1; q.moveTo(-a, -3.6); q.lineTo(-a, 0); q.lineTo(a, 0); q.lineTo(a, -3.6); q.absellipse(0, -3.6, a - 0.25, 2.95, 0, PI, false); for (const x of [-1, 1]) { const h = new THREE.Path(); h.absarc(x * (a - 1.25), -1.05, 0.72, 0, PI * 2, true); q.holes.push(h); } return (s = q); }; })();
function arch(k, x, y, z, w, ry) { k.at(x, y, z, ry, b => { b.plate(spandrel(w), 0.42, 0, 0, 0, IRON, { of: 'metal' }); b.fine(() => { for (const s of [-1, 1]) { b.ring(s * (w / 2 - 2.35), -1.05, 0, 0.8, BRASS, { t: 0.09, of: 'metal' }); b.ball(s * (w / 2 - 2.35), -1.25, 0, 0.4, 0.4, 0.5, BRASS, { of: 'metal', n: 10 }); } b.ball(0, -0.95, 0, 0.7, 0.8, 0.7, BRASS, { of: 'metal', n: 12 }); }); }); }
// a railing from a to b along x at height y (y1 at its other end, on stairs)
export function railing(k, a, b, y, { y1 = y, z = 0, posts = max(1, round(abs(b - a) / 7)), solid = true } = {}) {
  const at = t => [a + (b - a) * t, y + (y1 - y) * t, z], q = { of: 'metal', solid: false, cut: 0 }, len = abs(b - a), n = round(len / (k.low ? 1.5 : 0.75)), up = (p, d) => [p[0], p[1] + d, p[2]];
  k.tube([up(at(0), 3.35), up(at(1), 3.35)], 0.2, BRASS, { of: 'metal', n: 8 }); k.tube([up(at(0), 0.4), up(at(1), 0.4)], 0.11, IRON, { of: 'metal', n: 5 }); k.tube([up(at(0), 2.6), up(at(1), 2.6)], 0.09, IRON, { of: 'metal', n: 5 });
  for (let i = 1; i < n; i++) { const p = at(i / n); k.box(p[0], p[1] + 0.35, p[2], 0.13, 2.3, 0.13, IRON, { ...q, skip: 'b' }); }
  k.fine(() => { const m = round(len / 1.5); for (let i = 0; i < m; i++) { const p = at((i + 0.5) / m); k.ring(p[0], p[1] + 2.98, p[2], 0.31, IRON, { t: 0.055, of: 'metal' }); } });
  for (let i = 0; i <= posts; i++) { const p = at(i / posts); k.box(p[0], p[1], p[2], 0.46, 3.3, 0.46, IRON, { ...q, cut: 0.06 }); k.ball(p[0], p[1] + 3.4, p[2], 0.72, 0.72, 0.72, BRASS, { of: 'metal', n: 12 }); }
  if (solid) { const s = y === y1 ? 1 : max(2, round(len / 2)); for (let i = 0; i < s; i++) { const p = at((i + 0.5) / s); k.solid(p[0], p[1] - 0.4, p[2], len / s, 4, 0.5, { cam: false }); } }
}
// a round lamp of milk glass on an arm, on a wall or column. It looks to +z
export function globe(k, x, y, z, ry = 0, { p = 0.75, r = 17, s = 1 } = {}) { k.at(x, y, z, { ry, s }, b => { b.box(0, -0.5, 0.08, 0.5, 1.1, 0.16, BRASS, { of: 'metal', solid: false }); b.tube([[0, 0, 0.1], [0, -0.32, 0.7], [0, 0, 1.25], [0, 0.35, 1.25]], 0.09, BRASS, { of: 'metal', bend: 4 }); b.lathe(0, 0.3, 1.25, [[0, 0], [0.42, 0], [0.48, 0.12], [0.3, 0.24], [0, 0.24]], BRASS, { of: 'metal', n: 12 }); b.ball(0, 0.5, 1.25, 1.25, 1.25, 1.25, '#ffeecb', { glow: true, n: 14 }); b.lamp(0, 1.1, 1.6, { p, r, halo: k.low ? 0 : 3.4, k: 0.28 }); }); }
const plant = (k, x, z, s = 1, c = GREEN) => k.at(x, 0, z, x * 0.7 + z, b => { b.at(0, 0, 0, { s }, q => { pot(q, 1.7, 2.7, '#a5523a', { of: 'stone' }); q.ring(0, 2.0, 0, 1.72, BRASS, { rx: PI / 2, t: 0.08, of: 'metal' }); q.at(0, 2.3, 0, 0, t => { t.tube([[0, 0, 0], [0.12, 1.5, 0.05], [-0.06, 3.2, 0]], [0.42, 0.34, 0.26], '#7a5a3c', { bend: 3, of: 'wood' }); t.at(0, 3.1, 0, 0, l => palm(l, 1.05, '#4d8453', l.low ? 9 : 15)); }); }); b.solid(0, 0, 0, 2.9 * s, 6, 2.9 * s, { cam: false }); });

// ---------------- the staircase ----------------
const RUN = 12, STEPS = 16, S0 = -34, LAND = S0 - RUN;   // the first flight goes from z = S0 to LAND, the landing on to -56, then left and right
function stairs(k) {
  const q = { of: 'marble', two: MARBLE, size: 9, j: 0 }, run = RUN / STEPS, rise = F / 2 / STEPS;
  for (let i = 0; i < STEPS; i++) { const z = S0 - (i + 0.5) * run, y = (i + 1) * rise; k.box(0, y - rise, z - 0.1, 18, rise, run + 0.2, MARBLE, { ...q, cut: 0.05 }); k.box(0, y - 0.02, z, 9, 0.07, run + 0.06, RED, { of: 'carpet', solid: false, cut: 0.03 }); k.box(0, y - rise + 0.02, S0 - i * run + 0.02, 9, rise, 0.06, RED, { of: 'carpet', solid: false, cut: 0.02 }); k.fine(() => k.tube([[-4.7, y - rise + 0.09, S0 - i * run + 0.1], [4.7, y - rise + 0.09, S0 - i * run + 0.1]], 0.05, BRASS, { of: 'metal', n: 5 })); k.solid(0, 0, z, 18, y, run); }
  // the landing and the masonry under it
  k.box(0, 0, -51, 44, 7.5, 10, STONE, { of: 'stone', cut: 0.05 }); k.box(0, 7.5, -51, 18.4, 0.5, 10.2, MARBLE, { ...q, cut: 0.08 }); k.box(0, 7.98, -51, 9, 0.07, 9.9, RED, { of: 'carpet', solid: false, cut: 0.03 }); k.box(0, 0, -60, 44, 14.4, 8, STONE, { of: 'stone', cut: 0.05 });
  // the flights to both sides
  for (const s of [-1, 1]) {
    for (let i = 0; i < STEPS; i++) { const w = 13 / STEPS, x = s * (9 + (i + 0.5) * w), y = F / 2 + (i + 1) * rise; k.box(x, 7.5, -51, w, y - 7.5, 10, i % 2 ? MARBLE : shadeOf(MARBLE, 0.97), { ...q, cut: 0.05, skip: 'b' }); k.box(x, y - 0.02, -51, w + 0.04, 0.07, 5, RED, { of: 'carpet', solid: false, cut: 0.03 }); }
    k.at(0, 0, -46, 0, b => { b.plate([[s * 9, 7.4], [s * 22, 7.4], [s * 22, 16], [s * 21.4, 16], [s * 9, 8.4]], 0.5, 0, 0, 0.02, TRIM, { of: 'stone' }); railing(b, s * 9.4, s * 21.6, 8.5, { y1: 16, z: -0.1 }); });
    railing(k, s * 9.4, s * 21.6, 8.5, { y1: 16, z: -55.9 });
    // the wide string along the first flight, with a lamp on the post at its foot
    k.at(s * 9.55, 0, 0, PI / 2, b => { b.plate([[-S0 + 0.4, 0], [-LAND, 0], [-LAND, 9], [-LAND - 0.4, 9], [-S0 + 0.4, 1.4]], 1.1, 0, 0, 0, STONE, { of: 'stone', cut: 0.1 }); for (let i = 0; i < 6; i++) b.solid(-S0 + 1 + i * 2, 0, 0, 2, 2.4 + i * 1.33 + 1.6, 1.1, { cam: false }); });
    k.tube([[s * 9.55, 2.1, S0 - 0.8], [s * 9.55, 9.5, LAND + 0.1]], 0.3, BRASS, { of: 'metal' });
    k.box(s * 9.55, 0, S0 + 0.8, 2.2, 3.4, 2.2, STONE, { of: 'stone', cut: 0.14 }); k.box(s * 9.55, 3.4, S0 + 0.8, 2.7, 0.4, 2.7, TRIM, { of: 'stone', cut: 0.12 }); k.box(s * 9.55, 0, S0 + 0.8, 2.7, 0.6, 2.7, TRIM, { of: 'stone', solid: false });
    k.at(s * 9.55, 3.8, S0 + 0.8, 0, b => { b.lathe(0, 0, 0, [[0, 0], [0.7, 0], [0.7, 0.16], [0.4, 0.34], [0.2, 0.8], [0.32, 1.1], [0.18, 1.5], [0.16, 3.4], [0.34, 3.6], [0, 3.6]], BRASS, { of: 'metal' }); for (const [x, y, z] of [[0, 4.4, 0], [-0.95, 3.2, 0], [0.95, 3.2, 0], [0, 3.2, 0.95], [0, 3.2, -0.95]]) { b.ball(x, y - 0.5, z, 1.02, 1.02, 1.02, '#ffeecb', { glow: true, n: 12 }); b.tube(y < 4 ? [[0, 2.4, 0], [x * 0.7, 2.2, z * 0.7], [x, 2.75, z]] : [[0, 2.4, 0], [0, 3.95, 0]], 0.07, BRASS, { of: 'metal', bend: 3 }); } b.lamp(0, 3.6, 0.6, { p: 1, r: 20, halo: 6, k: 0.25 }); });
    k.box(s * 9.55, 0, LAND - 0.4, 1.6, 12, 1.6, STONE, { of: 'stone', cut: 0.12 }); k.box(s * 9.55, 12, LAND - 0.4, 2.1, 0.4, 2.1, TRIM, { of: 'stone', solid: false }); k.ball(s * 9.55, 12.4, LAND - 0.4, 1.5, 1.5, 1.5, STONE, { of: 'stone' });
    // a niche with flowers in the wall beside the stairs
    k.at(s * 16, 0, -45.95, 0, b => { const n = new THREE.Shape(), h = new THREE.Path(); n.moveTo(-3.4, 0.9); n.lineTo(3.4, 0.9); n.lineTo(3.4, 4); n.absarc(0, 4, 3.4, 0, PI, false); n.lineTo(-3.4, 0.9); h.moveTo(-2.6, 1.6); h.lineTo(-2.6, 4); h.absarc(0, 4, 2.6, PI, 0, true); h.lineTo(2.6, 1.6); h.lineTo(-2.6, 1.6); n.holes.push(h); b.plate(n, 0.6, 0, 0, 0.2, TRIM, { of: 'stone' }); b.plate([[-2.6, 1.6], [2.6, 1.6], [2.6, 4.4], [1.8, 6], [0, 6.6], [-1.8, 6], [-2.6, 4.4]], 0.05, 0, 0, 0.02, '#a9b7a4', { of: 'plaster' }); b.box(0, 1.2, 0.8, 6.2, 0.45, 1.6, TRIM, { of: 'stone' }); b.at(0, 1.65, 0.8, s, v => bunch(v, 1.7, ['#c8574c', '#e9c46a', '#f3ead6', '#c98aa0'])); });
  }
}

// ---------------- the big clock on the north wall: it runs with the player's own clock ----------------
function clock(k) {
  const y = 27, z = -L + 0.6, r = 5.2; k.at(0, y, z, 0, b => {
    b.cyl(0, -0.4, 0, r + 1.5, 0.8, TRIM, { rx: PI / 2, of: 'stone', solid: false, n: 40 }); b.ring(0, 0, 0.6, r + 0.75, BRASS, { t: 0.36, of: 'metal' }); b.cyl(0, -0.1, 0.42, r + 0.2, 0.2, '#f6efdc', { rx: PI / 2, solid: false, n: 40, glow: 0.35 }); b.ring(0, 0, 0.62, r * 0.63, IRON, { t: 0.05, of: 'metal' });
    for (const s of [-1, 1]) { b.plate([[s * 6.6, -5.4], [s * 9.2, -5.4], [s * 8.8, -4.6], [s * 8.2, -4], [s * 7.9, -2], [s * 7.3, 0.4], [s * 6.5, 2.8], [s * 5.2, 4.8], [s * 5.8, 1.4]], 0.7, 0, 0, 0.2, TRIM, { of: 'stone' }); b.lathe(s * 7.9, -5.4, 0.3, [[0, 0], [0.7, 0], [0.7, 0.3], [0.42, 0.5], [0.62, 1.1], [0.32, 1.7], [0, 2]], BRASS, { of: 'metal' }); }
    b.box(0, -7, 0.3, 19, 0.7, 1.4, TRIM, { of: 'stone', solid: false }); b.at(0, r + 1.4, 0.3, 0, q => { q.lathe(0, 0, 0, [[0, 0], [1.3, 0], [1.1, 0.4], [0.5, 0.8], [0.62, 1.2], [0.2, 1.8], [0, 2.4]], BRASS, { of: 'metal' }); for (const s of [-1, 1]) q.tube([[s * 0.8, 0.2, 0], [s * 2.2, 0.5, 0], [s * 3.4, -0.5, 0], [s * 3.6, -1.5, 0]], [0.3, 0.24, 0.16], BRASS, { of: 'metal', bend: 4 }); });
  });
  drawOn(k, 0, y, z + 0.66, r * 2.2, r * 2.2, (g, w) => { const m = w / 2; g.translate(m, m); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#22352f'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { const a = i * PI / 6; g.save(); g.rotate(a); g.font = `700 ${w * 0.085}px Georgia, serif`; g.fillText(s, 0, -m * 0.72); g.restore(); }); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * PI / 30); g.fillRect(-w * (i % 5 ? 0.0025 : 0.006), -m * 0.92, w * (i % 5 ? 0.005 : 0.012), m * (i % 5 ? 0.04 : 0.07)); g.restore(); } }, { px: 44, clear: true });
  const hand = (len, w, c, zz) => { const m = k.moving(b => { b.plate([[-w, -len * 0.18], [w, -len * 0.18], [w * 0.7, len * 0.62], [w * 1.7, len * 0.72], [0, len], [-w * 1.7, len * 0.72], [-w * 0.7, len * 0.62]], 0.14, 0, 0, 0, c, { of: 'metal' }); }, { shadow: false }); m.position.set(0, y, zz); return m; }, hour = hand(r * 0.56, 0.2, DARK, z + 0.86), minute = hand(r * 0.84, 0.14, DARK, z + 1.02), second = hand(r * 0.86, 0.045, RED, z + 1.16); k.cyl(0, y - 0.17, z + 1.1, 0.42, 0.34, BRASS, { rx: PI / 2, of: 'metal', solid: false });
  return still => { const d = new Date(), s = d.getSeconds() + (still ? 0 : d.getMilliseconds() / 1000), m = d.getMinutes() + s / 60; second.rotation.z = -(floor(s) + min(1, (s % 1) * 6)) * PI / 30; minute.rotation.z = -m * PI / 30; hour.rotation.z = -(d.getHours() % 12 + m / 60) * PI / 6; };
}

// ---------------- the fountain ----------------
function fountain(o, z) {
  const k = createKit(o), C = '#dcd2bd', n = 8; k.at(0, 0, z, 0, b => {
    b.lathe(0, 0, 0, [[9, 0], [9, 0.35], [8.6, 0.5], [8.6, 1.6], [8.9, 1.75], [8.9, 2.1], [8.7, 2.25], [7.6, 2.25], [7.4, 2.1], [7.4, 0.3], [0, 0.3]], C, { of: 'stone', n: b.low ? 16 : 32 }); for (let i = 0; i < n; i++) { const a = i * PI * 2 / n; b.solid(sin(a) * 8.05, 0, cos(a) * 8.05, 7, 2.25, 1.5, { ry: a }); b.fine(() => b.at(sin(a) * 8.65, 0.55, cos(a) * 8.65, a, q => { q.ring(0, 0.52, 0, 0.42, TRIM, { t: 0.1, of: 'stone' }); q.ball(0, 0.36, 0, 0.34, 0.34, 0.2, BRASS, { of: 'metal', n: 10 }); })); }
    b.lathe(0, 0.3, 0, [[2.2, 0], [2.2, 0.7], [1.7, 1], [1.2, 1.5], [0.95, 2.6], [1.15, 3.2], [1.6, 3.6], [3.2, 4.1], [4.1, 4.7], [4.2, 4.95], [4, 5.05], [3.6, 4.8], [0.9, 4.4], [0.7, 5.2], [0.55, 6.2], [0.75, 6.7], [1.5, 7.05], [2.05, 7.5], [2.1, 7.7], [1.95, 7.75], [1.6, 7.5], [0.5, 7.3], [0.36, 8]], C, { of: 'stone', n: b.low ? 14 : 28 }); b.solid(0, 0, 0, 4, 9, 4, { cam: false });
    b.at(0, 8.1, 0, 0, q => { q.lathe(0, 0, 0, [[0, 0], [0.7, 0], [0.5, 0.3], [0.36, 0.7], [0.5, 1], [0.95, 1.5], [1.05, 2.1], [0.8, 2.8], [0.36, 3.3], [0.16, 3.8], [0, 4.1]], BRASS, { of: 'metal' }); for (let i = 0; i < 6; i++) q.leaf(sin(i) * 0.4, 0.6, cos(i) * 0.4, 1.7, 0.7, BRASS, { ry: i * PI / 3, up: 1.1, droop: 1.9, fold: 0.2, of: 'metal' }); });
  });
  const water = (r, y, opacity = 0.74) => { const f = k.fluid(1, 1, '#4f97a5', '#cfeef0', { opacity, size: 2.4 }); f.geometry = k.keep(new THREE.CircleGeometry(r, 32)); f.position.set(0, y, z); return f; }, pools = [water(7.45, 1.75, 0.56), water(3.75, 5.12), water(1.8, 7.95)];
  // drops that leave the bowls and the top in arcs
  const N = o.low ? 60 : 150, g = k.keep(new THREE.SphereGeometry(0.11, 6, 5)), m = k.keep(new THREE.MeshBasicMaterial({ color: '#dff4f6', transparent: true, opacity: 0.75, depthWrite: false })), drops = new THREE.InstancedMesh(g, m, N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(); drops.frustumCulled = false; k.root.add(drops);
  const put = t => { for (let i = 0; i < N; i++) { const kind = i % 3, ray = floor(i / 3), n2 = kind === 0 ? 8 : kind === 1 ? 6 : 5, a = (ray % n2) * PI * 2 / n2 + kind * 0.3, [r0, y0, v, up, y1] = kind === 0 ? [4.1, 5.05, 2.6, 0.6, 1.75] : kind === 1 ? [2.05, 7.75, 2, 0.5, 5.1] : [0.1, 11.9, 1.5, 5.2, 7.95], q = (up + Math.sqrt(up * up + 2 * 14 * (y0 - y1))) / 14, u = ((t * 0.9 + (floor(ray / n2) + (ray % n2) * 0.37) / Math.ceil(N / 3 / n2)) % 1) * q, y = y0 + up * u - 7 * u * u, r = r0 + v * u; P.set(sin(a) * r, y, cos(a) * r + z); S.setScalar(0.8 + (i * 7 % 5) * 0.12); S.y *= 1.6; M.compose(P, Q, S); drops.setMatrixAt(i, M); } drops.instanceMatrix.needsUpdate = true; };
  // coins on the ground of the basin: some were always there, the thrown ones lie on top (the oldest of them make room)
  const HAS = 18, MOST = 54, coin = k.keep(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 14)), coins = new THREE.InstancedMesh(coin, k.keep(new THREE.MeshLambertMaterial({ color: '#ffcf5a', emissive: '#b37a14' })), MOST), rings = k.keep(new THREE.RingGeometry(0.86, 1, 28)), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), air = new Set(); let next = 0, clock = 0;
  const lay = (i, x, y, zz, rx, rz) => { M.compose(P.set(x, y, zz), Q.setFromEuler(E.set(rx, 0, rz)), ONE); coins.setMatrixAt(i, M); coins.instanceMatrix.needsUpdate = true; }; coins.frustumCulled = false; coins.count = HAS; for (let i = 0; i < HAS; i++) { const a = i * 2.4, r = 3.4 + (i * 0.618 % 1) * 3.4; lay(i, sin(a) * r, 0.34, cos(a) * r + z, sin(i * 5) * 0.12, cos(i * 3) * 0.12); } k.root.add(coins);
  // from x, y, z in an arc into the water; wet() when it gets there
  function toss(x, y, zz, wet) { if (air.size > 11) return; const i = HAS + next++ % (MOST - HAS), a = Math.atan2(x, zz - z) + (Math.random() - 0.5) * 0.5, r = 4.9 + Math.random() * 1.9; coins.count = Math.max(coins.count, i + 1); air.add({ i, from: [x, y, zz], to: [sin(a) * r, 1.75, cos(a) * r + z], at: clock, wet, ring: null }); }
  function fly(t) {
    clock = t; for (const c of air) {
      const s = o.still ? 9 : t < c.at ? 9 : t - c.at, u = min(1, s / 0.8); if (u < 1) { lay(c.i, c.from[0] + (c.to[0] - c.from[0]) * u, c.from[1] + (c.to[1] - c.from[1]) * u + 10 * u * (1 - u), c.from[2] + (c.to[2] - c.from[2]) * u, s * 17, 0.4); continue; }
      if (c.wet) { c.wet(); c.wet = null; if (!o.still) { c.ring = new THREE.Mesh(rings, new THREE.MeshBasicMaterial({ color: '#f1ffff', transparent: true, opacity: 0.8, depthWrite: false })); c.ring.rotation.x = -PI / 2; c.ring.position.set(c.to[0], 1.79, c.to[2]); c.ring.renderOrder = 4; k.root.add(c.ring); } }
      const d = min(1, (s - 0.8) / 1.1); lay(c.i, c.to[0] + sin(d * 9) * 0.12 * (1 - d), 1.7 - 1.36 * d, c.to[2], sin(d * 7) * 0.7 * (1 - d) + sin(c.i * 5) * 0.12, cos(c.i * 3) * 0.12); if (c.ring) { c.ring.scale.setScalar(0.25 + d * 1.7); c.ring.material.opacity = 0.8 * (1 - d); }
      if (d >= 1) { if (c.ring) { c.ring.removeFromParent(); c.ring.material.dispose(); } air.delete(c); }
    }
  }
  put(0.3); k.finish(); return { k, toss, at(t) { fly(t); if (o.still) return; for (const p of pools) p.at(t); put(t); } };
}

// ---------------- the building ----------------
function ends(k) {
  for (const s of [-1, 1]) k.solid(0, H - 0.5, s * (L + 1), 72, 24, 2, { cam: false });   // (nor over the top of these walls)
  const q = { of: 'stone', solid: false }, fan = (z, ry) => k.at(0, H, z, ry, b => {   // the half round window under the roof
    const sh = new THREE.Shape(), hole = new THREE.Path(); sh.moveTo(-W - 1, -1); sh.lineTo(W + 1, -1); sh.lineTo(W + 1, RISE + 3); sh.lineTo(-W - 1, RISE + 3); sh.lineTo(-W - 1, -1); hole.absellipse(0, 0.6, W - 7, RISE - 3.6, 0, PI, false); hole.lineTo(W - 7, 0.6); sh.holes.push(hole); b.plate(sh, 1, 0, 0, -0.5, STONE, { of: 'stone' });
    const arc = f => Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI; return [cos(a) * (W - 7) * f, 0.6 + sin(a) * (RISE - 3.6) * f, 0.1]; }); b.tube(arc(1), 0.42, IRON, { of: 'metal' }); b.tube(arc(0.62), 0.2, IRON, { of: 'metal' }); b.tube(arc(0.3), 0.2, IRON, { of: 'metal' }); b.tube([[-W + 7, 0.6, 0.1], [W - 7, 0.6, 0.1]], 0.36, IRON, { of: 'metal' });
    for (let i = 1; i < 12; i++) { const a = i / 12 * PI; b.tube([[cos(a) * (W - 7) * (i % 2 ? 0.3 : 0), 0.6 + sin(a) * (RISE - 3.6) * (i % 2 ? 0.3 : 0), 0.1], [cos(a) * (W - 7), 0.6 + sin(a) * (RISE - 3.6), 0.1]], 0.15, IRON, { of: 'metal', n: 6 }); }
  });
  // the north wall, with the clock and tall panels beside it
  k.box(0, 0, -L - 0.5, W * 2 + 2, H, 1, STONE, { of: 'stone' }); fan(-L, 0); k.box(0, H - 1.2, -L + 0.5, W * 2, 1.2, 1.4, TRIM, q); k.box(0, F, -L + 0.3, W * 2, 1.1, 0.6, WOOD, { of: 'wood', solid: false });
  for (const s of [-1, 1]) for (const x of [13.5, 21.5]) { k.box(s * x, F + 1.1, -L + 0.5, 1.8, H - F - 2.3, 1, STONE, { of: 'stone' }); k.box(s * x, F + 1.1, -L + 0.6, 2.4, 1, 1.3, TRIM, q); k.box(s * x, H - 2.6, -L + 0.6, 2.4, 1.4, 1.3, TRIM, q); }
  for (const s of [-1, 1]) { globe(k, s * 13.5, F + 9, -L + 1, 0); globe(k, s * 21.5, F + 9, -L + 1, 0); }
  // the south wall: three pairs of doors, tall windows above them
  fan(L, PI); k.at(0, 0, L, PI, b => {
    const sh = new THREE.Shape([[-W - 1, 0], [W + 1, 0], [W + 1, H], [-W - 1, H]].map(p => new THREE.Vector2(...p))), cut = (x, w, y0, y1, round) => { const p = new THREE.Path(); p.moveTo(x - w, y0); p.lineTo(x - w, y1); if (round) p.absarc(x, y1, w, PI, 0, true); p.lineTo(x + w, y0); p.lineTo(x - w, y0); sh.holes.push(p); };
    for (const x of [-13, 0, 13]) { cut(x, 4.2, 0, 9.4); cut(x, 4.2, F + 3, F + 10, true); } b.plate(sh, 1, 0, 0, -0.5, STONE, { of: 'stone' }); b.solid(0, 0, -0.5, W * 2 + 2, H, 1); b.box(0, H - 1.2, 0.5, W * 2, 1.2, 1.4, TRIM, q);
    for (const x of [-13, 0, 13]) {
      b.box(x, 9.4, 0.1, 9.6, 0.8, 1.2, WOOD, { of: 'wood', solid: false }); for (const s of [-1, 1]) { b.box(x + s * 4.5, 0, 0.1, 0.8, 9.4, 1.2, WOOD, { of: 'wood', solid: false });
        b.at(x + s * 2.1, 0, -0.35, 0, d => { for (const e of [-1, 1]) d.box(e * 1.75, 0.05, 0, 0.62, 9.3, 0.34, '#7a4a30', { of: 'wood', solid: false }); d.box(0, 0.05, 0, 3, 2.3, 0.3, '#7a4a30', { of: 'wood', solid: false }); d.box(0, 0.5, 0.14, 2.3, 1.4, 0.12, '#8a5638', { of: 'wood', solid: false, cut: 0.05 }); d.box(0, 8.5, 0, 3, 0.85, 0.3, '#7a4a30', { of: 'wood', solid: false }); d.box(0, 5.4, 0, 2.9, 0.24, 0.24, '#7a4a30', { of: 'wood', solid: false }); d.tube([[-s * 1.4, 3.6, 0.2], [-s * 1.4, 3.7, 0.5], [-s * 1.4, 5, 0.5], [-s * 1.4, 5.1, 0.2]], 0.09, BRASS, { of: 'metal', bend: 3 }); d.box(-s * 1.75, 0.05, 0.19, 0.6, 0.8, 0.05, BRASS, { of: 'metal', solid: false }); d.box(0, 0.05, 0.19, 2.9, 0.5, 0.05, BRASS, { of: 'metal', solid: false }); }); }
      for (const e of [-4.2, 0, 4.2]) b.box(x + e, F + 3, -0.4, e ? 0.4 : 0.26, e ? 7 : 11, 0.4, IRON, { of: 'metal', solid: false, cut: 0.05 }); for (const y of [F + 3, F + 6.5, F + 10]) b.box(x, y, -0.4, 8.4, 0.26, 0.4, IRON, { of: 'metal', solid: false, cut: 0.05 }); b.ring(x, F + 10, -0.4, 4.3, IRON, { t: 0.2, arc: PI, of: 'metal' });
    }
    b.box(0, 0.02, 4.4, 30, 0.12, 6, '#5a3a30', { of: 'carpet', solid: false, cut: 0.05 }); b.box(0, 0.05, 4.4, 28.8, 0.12, 4.8, RED, { of: 'carpet', solid: false, cut: 0.05 }); for (const x of [-6.5, 6.5]) globe(b, x, 8.4, 0.1, 0);
  });
}
function side(k, s, z0, z1) {   // one side of the hall between z0 and z1: columns, arches, the gallery with its railing, the wall over the shops
  const q = { of: 'stone', solid: false }, len = z1 - z0, zm = (z0 + z1) / 2, x = s * G, wall = s * (W + 0.5);
  k.box(s * (G + W) / 2, F - 1.6, zm, W - G, 1.6, len, STONE, { of: 'marble', two: '#cfc3a8', size: 5, cut: 0.02, j: 0 }); k.box(s * (G - 0.2), F - 1.9, zm, 0.9, 1.9, len, TRIM, { ...q, cut: 0.12 }); k.box(s * (G - 0.55), F - 0.5, zm, 0.7, 0.48, len, TRIM, q); k.box(s * (G - 0.4), F - 1.45, zm, 0.55, 0.3, len, BRASS, { of: 'metal', solid: false });
  k.box(s * (G + W) / 2, F - 1.75, zm, W - G - 1, 0.18, len, '#f0e8d6', { of: 'plaster', solid: false }); k.box(s * (G - 0.1), H - 1.6, zm, 1, 1.6, len, IRON, { of: 'metal', solid: false }); k.box(s * (G - 0.55), H - 0.5, zm, 0.5, 0.5, len, BRASS, { of: 'metal', solid: false });
  for (let z = z0 + 6; z < z1 + 1; z += 14) { const n = abs(z) > 57 ? null : z; if (n === null) continue; column(k, x, 0, z, F - 1.6); column(k, x, F, z, H - F - 1.4); k.box(s * (G + W) / 2, F - 2.5, z, W - G, 0.8, 1, TRIM, { ...q, cut: 0.1 }); k.tube([[x, H - 0.6, z], [s * W, H - 0.6, z]], 0.24, IRON, { of: 'metal' }); globe(k, s * (G + 0.8), 8.6, z, s * PI / 2, { r: 15 }); globe(k, s * (G + 0.8), F + 8.6, z, s * PI / 2, { r: 15 }); if (z < z1 - 8) { arch(k, x, F - 1.8, z + 7, 14, PI / 2); arch(k, x, H - 1.5, z + 7, 14, PI / 2); } }
  k.solid(s * (W + 14.6), 29.7, zm, 28.4, 30, len, { cam: false });   // (nobody gets up here, onto the shops' ceilings and out of the hall)
  // over the upper shops: a band with arches in relief
  k.box(wall, 30, zm, 1, H - 30, len, STONE, { of: 'stone' }); k.box(s * (W - 0.4), 29.5, zm, 1.2, 0.74, len, TRIM, q); k.box(s * (W - 0.4), H - 1, zm, 1.4, 1, len, TRIM, q);
  for (let z = z0 + 6 + 3.5; z < z1 - 2; z += 7) k.at(s * (W - 0.05), 30.9, z, -s * PI / 2, b => { b.fine(() => b.ring(0, 0.6, 0.02, 2.4, TRIM, { t: 0.24, arc: PI, of: 'stone' })); b.box(0, 0, 0.06, 4.9, 0.6, 0.5, TRIM, { of: 'stone', solid: false }); b.box(0, 2.5, 0.08, 0.7, 1, 0.5, TRIM, { of: 'stone', solid: false }); b.fine(() => b.at(0, 0.6, 0.06, 0, q => { for (let i = -2; i <= 2; i++) q.leaf(0, 0.1, 0, 1.5 - abs(i) * 0.14, 0.62, TRIM, { rz: -i * 0.55, up: 1.5, droop: 0.25, fold: 0.15, of: 'stone' }); q.ball(0, -0.05, 0.05, 0.6, 0.5, 0.36, TRIM, { of: 'stone', n: 10 }); })); });
}
// the pieces of wall between two shops, the same on both floors
function piers(k, s) { for (const y of [0, F]) for (const z of [-56, -28, 0, 28, 56]) { k.at(s * (W - 0.1), y, z, -s * PI / 2, b => { b.box(0, 0, 0, 2.8, 14.2, 1.2, STONE, { of: 'stone', cut: 0.1 }); b.box(0, 0, 0.1, 3.2, 1.6, 1.5, TRIM, { of: 'stone', solid: false, cut: 0.1 }); b.box(0, 12.6, 0.1, 3.2, 0.7, 1.5, TRIM, { of: 'stone', solid: false }); b.box(0, 2.2, 0.62, 1.7, 9.8, 0.14, shadeOf(STONE, 1.04), { of: 'stone', solid: false, cut: 0.05 }); }); } for (const y of [0, F]) for (const e of [-1, 1]) k.box(s * (W + 0.5), y, e * 60.7, 1, 14.4, 6.6, STONE, { of: 'stone' }); }
function vault(k, z0, z1) {
  const arc = (r, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI; return [cos(a) * (W - r), H + sin(a) * (RISE - r), 0]; }), at = (z, fn) => k.at(0, 0, z, 0, fn);
  for (let z = z0; z <= z1 + 0.1; z += 3.5) { const big = abs((z + 56) / 14 - round((z + 56) / 14)) < 0.01; at(z, b => { if (!big) { if (!b.low) b.tube(arc(0, 22), 0.13, IRON, { of: 'metal', n: 5 }); return; } b.tube(arc(0), 0.42, IRON, { of: 'metal', n: 8 }); b.tube(arc(1.9), 0.24, IRON, { of: 'metal', n: 7 }); const A = arc(0, 26), B = arc(1.9, 26); for (let i = 1; i < 26; i++) b.tube([A[i], B[i + (i % 2 ? 0 : 0)]], 0.1, IRON, { of: 'metal', n: 5 }); b.fine(() => { for (let i = 1; i < 25; i++) b.tube([A[i], B[i + 1]], 0.07, IRON, { of: 'metal', n: 4 }); }); }); }
  for (let i = 1; i < 14; i++) { const [x, y] = roof(i / 14 * PI); k.tube([[x, y, z0], [x, y, z1]], i === 7 ? 0.34 : 0.15, IRON, { of: 'metal', n: 6 }); }
}
export function buildHall({ still = false, low = false, solids } = {}) {
  const root = new THREE.Group(), o = { still, low, solids }, lim = [-34, -2, -66, 34, 56, 66], kits = [], add = k => { kits.push(k); root.add(k.root); return k; };
  // the floor: marble, with a dark band around a lighter field and a star of brass and marble under the clock's axis
  const f = add(createKit(o)), m = { of: 'marble', j: 0 }; f.ground(-W, -L, W, L, 0, '#d9cfb9', { ...m, two: '#c4b89d', size: 5 }); f.quad([-15, 0.02, 54], [15, 0.02, 54], [15, 0.02, -30], [-15, 0.02, -30], MARBLE, { ...m, two: '#5f7568', size: 5, solid: false });
  for (const [x0, z0, x1, z1] of [[-15.8, 54, 15.8, 54.8], [-15.8, -30.8, 15.8, -30], [-15.8, -30, -15, 54], [15, -30, 15.8, 54]]) { f.quad([x0, 0.03, z1], [x1, 0.03, z1], [x1, 0.03, z0], [x0, 0.03, z0], '#3d5449', { ...m, two: '#3d5449', size: 4, solid: false }); }
  f.finish(lim);
  for (const [a, b] of [[-64, 0], [0, 64]]) { const k = add(createKit(o)); for (const s of [-1, 1]) { side(k, s, a ? a : 0, b); } vault(k, a ? a + 1 : 0, b ? b - 1 : -0.1); k.finish(lim); }
  const e = add(createKit(o)); ends(e); stairs(e); for (const s of [-1, 1]) piers(e, s); const run = clock(e);
  for (const z of [-60, 60]) { e.box(0, F - 1.6, z, G * 2, 1.6, 8, STONE, { of: 'marble', two: '#cfc3a8', size: 5, cut: 0.02, j: 0 }); const y = z < 0 ? -56 : 56, d = z < 0 ? 0.2 : -0.2; e.box(0, F - 1.9, y + d, G * 2, 1.9, 0.9, TRIM, { of: 'stone', solid: false }); e.box(0, F - 1.45, y + d * 3.4, G * 2, 0.3, 0.3, BRASS, { of: 'metal', solid: false }); railing(e, -G, G, F, { z: y - d }); }
  for (const s of [-1, 1]) e.at(s * G, 0, 0, -PI / 2, b => { railing(b, -45.6, 56, F); });
  // plants, benches and lamps on the marble
  for (const [x, z] of [[-18.6, 50], [18.6, 50], [-18.6, -26], [18.6, -26], [-18.6, 27], [18.6, 27]]) plant(e, x, z, 1.15); for (const s of [-1, 1]) { for (const z of [2, 22]) e.at(s * 12.6, 0, z, -s * PI / 2, b => bench(b, 7.6, '#8a5638', IRON)); for (const z of [-14, 38]) e.at(s * 12, 0, z, 0, b => { lampPost(b, 13, { c: IRON, r: 26, p: 1.1 }); b.solid(0, 0, 0, 1.2, 12, 1.2, { cam: false }); }); }
  things(e, F, G);
  e.finish(lim); const w = fountain(o, 12); add(w.k);
  // the glass over everything, one thin sheet, and the sky behind the windows
  const N = 32, pos = [], idx = []; for (let i = 0; i <= N; i++) { const [x, y] = roof(i / N * PI); pos.push(x, y + 0.25, -L, x, y + 0.25, L); if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const glass = new THREE.Mesh(f.keep(g), f.keep(new THREE.MeshBasicMaterial({ color: '#dcefee', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }))); glass.renderOrder = 2; root.add(glass);
  return { root, kits, toss: w.toss, update(t) { run(still); w.at(t); }, dispose() { for (const k of kits) k.dispose(); root.removeFromParent(); } };
}
