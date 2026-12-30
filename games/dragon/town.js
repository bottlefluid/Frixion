// Dragon Dance: the old town at night. A square in the middle, four wide streets and eight lanes out to a street along the
// city wall, 24 houses, a pagoda, gates, trees and lanterns. Made with the building kit of the 3D games (../unusual/build.js):
// 1 unit is a stud, people are 5 tall. What the dragon can run into is in blocks (boxes) and rounds (circles).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const { sin, cos, max, min, abs, hypot, PI, floor } = Math, Q = { solid: false };
export const SQUARE = 62, BAND = 107, EDGE = 139, STREET = 14, LANE = [38, 62], STAGE = 13;
export const NIGHT = { top: '#0d1230', bottom: '#4a3a5e', fog: [150, 520], sun: .95, sunColor: '#c8d3f5', hemi: 1.15, from: [-.45, .8, .4] }, DAY = { top: '#4f94d0', bottom: '#d3e4ee', fog: [120, 430], sun: 3.1, sunColor: '#fff0cf', hemi: 2.3, from: [.5, .8, .4] };
const GOLD = '#d9a236', RED = '#b3261f', WOOD = '#6a3324', TILE = '#39485a', STONE = '#8b8478', PLASTER = ['#e6d8bd', '#d9c4a2', '#cfb595', '#e2cfae'];

// ---------------- pieces ----------------
// one side of a roof: down along +z, hollow like a sail, with its corners up
function slope(eave, ridge, run, rise, lift, low) {
  const I = low ? 6 : 12, J = low ? 3 : 6, p = [], x = [], at = (i, j) => { const t = j / J, u = i / I * 2 - 1, w = (eave + (ridge - eave) * t) / 2; return [u * w, rise * (t * .52 + t * t * .48) + lift * abs(u) ** 5 * (1 - t) ** 2, run * (1 - t)]; };
  for (const [dy, flip] of [[0, 0], [-.42, 1]]) { const f = p.length / 3; for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const q = at(i, j); p.push(q[0], q[1] + dy, q[2]); } for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const a = f + j * (I + 1) + i, b = a + 1, c = a + I + 2, d = a + I + 1; if (flip) x.push(a, c, b, a, d, c); else x.push(a, b, c, a, c, d); } }
  for (let i = 0; i < I; i++) { const n = (I + 1) * (J + 1); x.push(i, n + i, n + i + 1, i, n + i + 1, i + 1); }     // (the front edge)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x); g.computeVertexNormals(); return { g, at: (u, t) => { const w = (eave + (ridge - eave) * t) / 2; return [u * w, rise * (t * .52 + t * t * .48) + lift * abs(u) ** 5 * (1 - t) ** 2, run * (1 - t)]; } };
}
// a roof over w x d at height y. hip: four sides, else two sides with a wall at each end
export function roof(k, w, d, y, rise, { over = 3.2, c = TILE, trim = '#8f3326', hip = false, lift = 2, wall = PLASTER[0] } = {}) {
  const low = k.low, W = w + over * 2, D = d + over * 2, top = hip ? max(1.5, W - D * .92) : W - 1.4, line = (s, u) => [0, .25, .5, .75, 1].map(t => { const q = s.at(u, t); return [q[0], q[1] + .12, q[2]]; }), side = (e, r, run, ry, out = 0) => k.at(0, y, 0, ry, q => q.at(0, 0, out, 0, z => { const s = slope(e, r, run, rise, lift, low); z.geo(s.g, 0, 0, 0, c, { of: 'ribs', size: 1.5, shade: false, j: 0 }); for (const u of [-1, 1]) z.tube(line(s, u), .34, trim, { bend: 2, n: 6 }); z.tube([-1, -.8, -.5, 0, .5, .8, 1].map(u => { const q = s.at(u, 0); return [q[0], q[1] - .16, q[2]]; }), .3, GOLD, { bend: 2, n: 6 }); }));
  for (const ry of [0, PI]) side(W, top, D / 2, ry); if (hip) for (const ry of [PI / 2, -PI / 2]) side(D, .1, (W - top) / 2, ry, top / 2); else for (const s of [-1, 1]) k.plate([[-d / 2, 0], [d / 2, 0], [d * .22, rise * .56], [0, rise - .3], [-d * .22, rise * .56]], .5, s * (w / 2 - .3), y - .2, 0, wall, { of: 'plaster', ry: PI / 2, cut: 0 });
  // the ridge, with its ends turned up
  const e = top / 2, h = y + rise; k.tube([[-e - .4, h + 1.7, 0], [-e + .3, h + .7, 0], [-e + 1.6, h + .3, 0], [0, h + .25, 0], [e - 1.6, h + .3, 0], [e - .3, h + .7, 0], [e + .4, h + 1.7, 0]], .46, trim, { bend: 3, n: 7 }); if (top > 8) k.ball(0, h + .4, 0, 1.3, 1.5, 1.3, GOLD, { n: 10, of: 'gloss' });
}
export function lantern(k, x, y, z, s = 1, c = '#e8402f') {
  const n = k.low ? 7 : 11; k.ball(x, y - 1.05 * s, z, 2.3 * s, 2 * s, 2.3 * s, c, { glow: .95, n }); for (const [h, r] of [[.86, .6], [-1.16, .55]]) k.cyl(x, y + h * s, z, r * s, .3 * s, GOLD, { ...Q, n: 8, cut: 0 }); k.cyl(x, y - 2.5 * s, z, .1 * s, 1.35 * s, '#f0bf4c', { ...Q, r1: .2 * s, n: 5, cut: 0 }); k.tube([[x, y + 1.1 * s, z], [x, y + 2 * s, z]], .05, '#3a2a22', { n: 4, caps: false });
}
const lattice = (k, x, y, z, w, h) => { k.box(x, y, z, w, h, .2, '#ffc56b', { ...Q, glow: .85, cut: 0 }); k.box(x, y - .3, z + .06, w + .6, .3, .5, WOOD, { ...Q, cut: 0 }); k.box(x, y + h, z + .06, w + .6, .3, .5, WOOD, { ...Q, cut: 0 }); const n = k.low ? 2 : 4; for (let i = 0; i <= n; i++) k.box(x - w / 2 + w * i / n, y, z + .12, .2, h, .22, WOOD, { ...Q, cut: 0 }); if (!k.low) for (const q of [.33, .67]) k.box(x, y + h * q - .1, z + .13, w, .2, .2, WOOD, { ...Q, cut: 0 }); };
// a house, its front towards +z, on the ground at (0, 0, 0)
export function house(k, w, d, { c = PLASTER[0], tile = TILE, h = 9, up = false, sign = '', hip = false, awning = '' } = {}) {
  k.box(0, 0, 0, w + 1.6, 1, d + 1.6, STONE, { ...Q, of: 'stone' }); k.box(0, 1, 0, w, h, d, c, { ...Q, of: 'plaster', cut: 0 }); const f = d / 2, n = max(2, round(w / 7)), step = w / n, mid = n % 2 ? floor(n / 2) : -1; k.box(0, h - .4, f + .1, w + .4, 1.2, .7, RED, Q); k.box(0, 1, f + .1, w, .8, .5, WOOD, Q);
  for (let i = 0; i <= n; i++) k.cyl(-w / 2 + step * i, 1, f + .35, .5, h - .6, RED, { ...Q, n: 9, cut: .06 });
  for (let i = 0; i < n; i++) { const x = -w / 2 + step * (i + .5); if (i === mid || (mid < 0 && i === n / 2)) { const a = min(4.6, step - 1.4); k.box(x, 1, f + .16, a, 6.6, .3, '#7c1f1b', Q); k.box(x, 1, f + .34, .14, 6.6, .1, '#3d100e', { ...Q, cut: 0 }); k.fine(() => { for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.ball(x + s * a * .27, 2.2 + j * 1.7, f + .34, .42, .42, .3, GOLD, { n: 7, of: 'gloss' }); }); k.box(x, .1, f + 1.5, a + 1.4, .9, 1.6, STONE, { ...Q, of: 'stone' }); } else lattice(k, x, 3.6, f + .12, min(4.4, step - 2), 3.6); }
  for (const s of [-1, 1]) { k.at(0, 0, 0, s * PI / 2, q => lattice(q, 0, 4, w / 2 + .1, min(5, d * .4), 3.2)); }
  let y = h + 1; if (up) { roof(k, w, d, y, 2.6, { over: 3, c: tile, hip: true, lift: 1.4, wall: c }); k.box(0, y + 1.2, 0, w * .72, 6.6, d * .66, c, { ...Q, of: 'plaster', cut: 0 }); for (const s of [0, PI]) k.at(0, y + 1.2, 0, s, q => { for (const x of [-1, 0, 1]) lattice(q, x * w * .22, 2.6, d * .33 + .1, w * .14, 2.9); for (const x of [-1, 1]) q.cyl(x * w * .36, 0, d * .33, .4, 6.6, RED, { ...Q, n: 8 }); }); y += 7.8; roof(k, w * .72, d * .66, y, 4.6, { over: 2.8, c: tile, hip: true, wall: c }); } else roof(k, w, d, y, 5.4, { c: tile, hip, wall: c });
  if (sign) { k.box(0, h - 1.5, f + 1, max(6, sign.length * 1.25), 2.3, .4, '#2a1512', { ...Q, rx: .12 }); const at = k.where(0, h - .35, f + 1.3); k.sign(sign, at.x, at.y, at.z, max(5.4, sign.length * 1.15), 1.7, { rx: .12, ry: at.ry, color: '#f3c65a', font: 'Georgia, "Times New Roman", serif' }); }
  if (awning) k.at(0, 6.4, f + .3, 0, q => { q.quad([-w * .42, -1.5, 4.2], [w * .42, -1.5, 4.2], [w * .42, .3, 0], [-w * .42, .3, 0], awning, { of: 'stripes', two: '#f1e3c4', size: 2.2 }); q.quad([w * .42, -1.6, 4.2], [-w * .42, -1.6, 4.2], [-w * .42, .2, 0], [w * .42, .2, 0], '#5b2a20'); for (const s of [-1, 1]) q.tube([[s * w * .42, -6.4, 4.1], [s * w * .42, -1.5, 4.2]], .14, WOOD, { n: 6 }); });
  for (const s of [-1, 1]) { const x = s * (w / 2 - step / 2); lantern(k, x, h - 1, f + 2.4, .85); k.lamp(x, h - 2, f + 3, { r: 26, p: .75, color: '#ffa765' }); }
}
// five roofs over each other
function pagoda(k) {
  let y = 1.2; k.cyl(0, 0, 0, 16, 1.2, STONE, { ...Q, n: 8, of: 'stone' }); for (let i = 0; i < 5; i++) { const r = 11 - i * 1.6, h = 7.6 - i * .6; k.cyl(0, y, 0, r * .74, h, '#9e2a22', { ...Q, n: 8, cut: 0 }); for (let j = 0; j < 8; j++) k.at(0, y, 0, j * PI / 4, q => { q.box(0, 1.9, r * .69, r * .3, h * .46, .3, '#ffc56b', { ...Q, glow: .8, cut: 0 }); q.cyl(r * .3, 0, r * .74, .34, h, GOLD, { ...Q, n: 6, cut: 0 }); q.fine(z => z.box(0, 1.9, r * .69 + .16, .16, h * .46, .1, WOOD, { ...Q, cut: 0 })); });
    y += h; const R = r + 1.6; for (let j = 0; j < 8; j++) k.at(0, y, 0, j * PI / 4, q => { const a = R * 2 * Math.tan(PI / 8), s = slope(a, a * .42, R * .58, 2.5, 1.1, true); q.at(0, 0, R * .42, 0, z => { z.geo(s.g, 0, 0, 0, '#31566b', { of: 'ribs', size: 1.4, shade: false, j: 0 }); z.tube([0, .5, 1].map(t => { const p = s.at(1, t); return [p[0], p[1] + .1, p[2]]; }), .28, GOLD, { bend: 2, n: 5 }); }); }); y += 2; }
  k.lathe(0, y, 0, [[2.6, 0], [2.2, .8], [.9, 1.4], [1.5, 2.6], [.5, 3.8], [1, 4.8], [.3, 6], [.05, 9]], GOLD, { ...Q, of: 'gloss', n: 10 }); k.lamp(0, 9, 14, { r: 40, p: .9, color: '#ffb070' }); k.lamp(0, 9, -14, { r: 40, p: .9, color: '#ffb070' });
}
// a gate over a street, w wide
function gate(k, w) {
  for (const s of [-1, 1]) { k.box(s * w / 2, 0, 0, 3, 2.2, 3, STONE, { ...Q, of: 'stone' }); k.cyl(s * w / 2, 2.2, 0, .95, 15, RED, { ...Q, n: 12 }); k.cyl(s * w / 2, 3, 0, 1.1, .5, GOLD, { ...Q, n: 12 }); } k.box(0, 14, 0, w + 4, 1.5, 1.3, '#23566b', Q); k.box(0, 11.2, 0, w, 1.1, 1, RED, Q); k.box(0, 12.2, 0, w * .4, 2, .8, '#8f1f1b', Q); for (const z of [-1, 1]) k.ball(0, 12.5, z * .5, 1.5, 1.5, .5, GOLD, { n: 12, of: 'gloss' });
  k.at(0, 0, 0, 0, q => { roof(q, w * .5, 2, 18, 3.4, { over: 2.6, c: '#2f6b4f', hip: false, lift: 1.8, wall: RED }); for (const s of [-1, 1]) q.at(s * w * .42, 0, 0, 0, z => roof(z, w * .2, 1.6, 15.6, 2.8, { over: 2, c: '#2f6b4f', lift: 1.5, wall: RED })); for (const s of [-1, 1]) q.box(s * w * .2, 15.4, 0, 1, 2.8, 1, RED, Q); }); for (const s of [-1, 1]) { lantern(k, s * w * .24, 10, 0, 1.3); k.lamp(s * w * .24, 9, 0, { r: 30, p: .9, color: '#ffa765' }); }
}
function plum(k, s = 1) {
  k.at(0, 0, 0, { s }, q => { q.tube([[0, 0, 0], [.6, 4, .3], [-.3, 8, 0], [.4, 11, -.3]], [1.1, .85, .6, .3], '#4b3027', { of: 'wood', bend: 3 }); const A = [[.3, 5, .2, 5, 9, 2], [0, 7, 0, -5, 11, 3], [-.2, 8, 0, 3, 13, -4], [.4, 6, 0, -3, 10, -5]]; for (const [x, y, z, a, b, c] of A) q.tube([[x, y, z], [(x + a) / 2, (y + b) / 2 + .8, (z + c) / 2], [a, b, c]], [.45, .32, .14], '#4b3027', { of: 'wood', bend: 2, n: 6 });
    for (const [x, y, z, r] of [[5, 9, 2, 5.4], [-5, 10.6, 3, 5.8], [3, 12.6, -4, 5.6], [-3, 9.6, -5, 5], [0, 13, 1, 6], [2, 10.6, 5, 4.2]]) q.ball(x, y - r * .3, z, r, r * .72, r, q.rnd() < .5 ? '#e58aa6' : '#efa7ba', { lump: .3, n: q.low ? 7 : 12, j: .1 }); });
}
const round = Math.round;

// ---------------- the town ----------------
export function createTown(k) {
  const low = k.low, blocks = [], rounds = [], glows = [], rope = (a, b, h, n, s = 1) => {      // lanterns on a rope from a to b
    const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([a[0] + (b[0] - a[0]) * t, h - sin(t * PI) * 1.7, a[1] + (b[1] - a[1]) * t]); } k.tube(P, .07, '#2c211d', { n: 4, caps: false }); for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = h - sin(t * PI) * 1.7 - 1.9 * s; lantern(k, x, y, z, s, i % 2 ? '#e8402f' : '#f0a02e'); glows.push([x, y, z, 5 * s, i % 2 ? 0 : 1]); } k.lamp((a[0] + b[0]) / 2, h - 4, (a[1] + b[1]) / 2, { r: 30, p: .85, color: '#ffa765' });
  };
  // the ground, in pieces of whole stones so that the lamps show on it
  for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) k.ground(i * 36, j * 36, i * 36 + 36, j * 36 + 36, 0, '#857c6f', { solid: false, of: 'tile', size: 6, two: '#7a7165', seg: low ? 9 : 4.5 });
  const ring = (a, b, c, o, n = 5) => k.geo(new THREE.RingGeometry(a, b, 56, n).rotateX(-PI / 2), 0, .05, 0, c, { shade: false, j: 0, ...o }); ring(STAGE, 26, '#b39a78', { of: 'stone' }); ring(26, 28, '#8e2f26', {}, 1); ring(28, 48, '#9c8f7a', { of: 'stone' }, 7); ring(48, 50, '#8e2f26', {}, 1);
  // houses: the corners, then the small ones between the wide streets and the lanes
  let n = 0; const T = [TILE, '#4a3f3c', '#2f4b46', '#43405a'], NAMES = ['TEA', 'NOODLES', 'SILK', 'LANTERNS', 'PAPER', 'SWEETS', 'POTTERY', 'FANS', 'RICE', 'DRUMS', 'KITES', 'SPICES', 'INN', 'BOOKS', 'FLOWERS', 'BAMBOO'], AWN = ['', '#b8352b', '', '#2f6b5c', '', '#c98a2c'];
  const put = (x, z, w, d, ry, o = {}) => { const i = n++; k.at(x, 0, z, ry, q => house(q, w, d, { c: PLASTER[i % 4], tile: T[i * 3 % 4], ...o })); const f = [sin(ry), cos(ry)], s = [cos(ry), -sin(ry)]; for (const e of [-1, 1]) { const u = e * (w / 2 - w / max(2, round(w / 7)) / 2); glows.push([x + f[0] * (d / 2 + 2.4) + s[0] * u, 7, z + f[1] * (d / 2 + 2.4) + s[1] * u, 4.4, 0]); } };
  const wall = (x0, z0, x1, z1) => blocks.push({ x0: min(x0, x1), z0: min(z0, z1), x1: max(x0, x1), z1: max(z0, z1) }), c = (SQUARE + BAND) / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    wall(sx * SQUARE, sz * SQUARE, sx * BAND, sz * BAND); if (sx > 0 && sz < 0) { k.at(sx * c, 0, sz * c, 0, pagoda); for (const [a, b] of [[-17, 17], [17, 17], [-17, -17], [17, -17]]) k.at(sx * c + a, 0, sz * c + b, a, q => plum(q, .8)); k.box(sx * c, 0, sz * c, 45, .5, 45, '#6f7a58', { ...Q, of: 'grass', seg: 5 }); }
    else { const up = sx < 0 && sz > 0, a = sx < 0 && sz < 0; put(sx * c, sz * (SQUARE + 10.5), 41, 17, sz > 0 ? PI : 0, { up, hip: a, h: a ? 11 : 9, sign: up ? 'TEA HOUSE' : a ? 'TOWN HALL' : 'NIGHT MARKET', tile: a ? '#8a6a2a' : T[1] }); put(sx * c, sz * (BAND - 9.5), 41, 15, sz > 0 ? 0 : PI, { sign: NAMES[n % 16] }); k.at(sx * c, 0, sz * (c + .5), n, q => plum(q, .62)); }
    for (const flip of [0, 1]) { const m = (STREET + LANE[0]) / 2, x0 = STREET, x1 = LANE[0]; if (flip) wall(sx * SQUARE, sz * x0, sx * BAND, sz * x1); else wall(sx * x0, sz * SQUARE, sx * x1, sz * BAND);
      for (const [q, out] of [[SQUARE + 10.5, 1], [BAND - 10.5, 0]]) { const o = { sign: NAMES[n % 16], awning: AWN[n % 6], up: n % 7 === 3 }, x = flip ? sx * q : sx * m, z = flip ? sz * m : sz * q, s = flip ? sx : sz, ry = flip ? (s > 0) === !!out ? -PI / 2 : PI / 2 : (s > 0) === !!out ? PI : 0; put(x, z, 21, 17.5, ry, o); } } }
  // what stands at the houses' walls
  k.fine(() => { for (const b of blocks) for (const [x, z, a] of [[b.x0 + 3, b.z0 + 2.2, 0], [b.x1 - 3, b.z1 - 2.2, 2], [b.x0 + 2.2, b.z1 - 3, 4]]) k.at(x, 0, z, a, q => (q.rnd() < .5 ? q.lathe(0, 0, 0, [[1, 0], [1.5, 1], [1.6, 2], [1, 3.1], [1.15, 3.4]], '#5b4a3e', { ...Q, of: 'gloss', n: 11 }) : (q.box(0, 0, 0, 2.6, 2, 2.2, '#8a5a34', { ...Q, of: 'planks' }), q.box(.3, 2, 0, 1.9, 1.5, 1.7, '#9c6a3e', { ...Q, of: 'planks' })))); });
  // the stage in the middle, with the big drum
  rounds.push({ x: 0, z: 0, r: STAGE }); k.cyl(0, 0, 0, STAGE, 1.6, STONE, { ...Q, n: 28, of: 'stone' }); k.cyl(0, 1.6, 0, STAGE - 1, .5, '#8e2f26', { ...Q, n: 28, of: 'planks' }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.cyl(sin(a) * (STAGE - 1), 1.6, cos(a) * (STAGE - 1), .3, 3, RED, { ...Q, n: 7 }); k.ball(sin(a) * (STAGE - 1), 4.6, cos(a) * (STAGE - 1), .9, .9, .9, GOLD, { n: 8, of: 'gloss' }); const b = (i + 1) / 10 * PI * 2; k.tube([[sin(a) * (STAGE - 1), 4, cos(a) * (STAGE - 1)], [sin((a + b) / 2) * (STAGE - 1.5), 3.3, cos((a + b) / 2) * (STAGE - 1.5)], [sin(b) * (STAGE - 1), 4, cos(b) * (STAGE - 1)]], .13, GOLD, { bend: 2, n: 5 }); }
  k.at(0, 2.1, 0, .5, q => { for (const s of [-1, 1]) for (const z of [-1, 1]) q.tube([[s * 4.4, 0, z * 2.6], [s * 3.4, 4, z * 1.6]], .4, WOOD, { n: 7 }); q.at(0, 6.6, 0, { rx: PI / 2 }, z => { z.lathe(0, -3.6, 0, [[3.7, 0], [4.5, 1.6], [4.8, 3.6], [4.5, 5.6], [3.7, 7.2]], '#b3261f', { ...Q, n: 24, of: 'gloss' }); for (const [y, h] of [[-3.75, .3], [3.5, .3]]) z.cyl(0, y, 0, 3.75, h, '#f1e2c0', { ...Q, n: 24 }); for (let i = 0; i < (low ? 10 : 20); i++) for (const y of [-3.1, 2.9]) z.ball(sin(i / (low ? 10 : 20) * PI * 2) * 3.98, y, cos(i / (low ? 10 : 20) * PI * 2) * 3.98, .4, .4, .4, GOLD, { n: 6 }); }); });
  k.lamp(0, 12, 0, { r: 46, p: 1, color: '#ffb676' });
  // trees on the square, in round stone beds
  for (const [x, z] of [[-39, -39], [39, -39], [-39, 39], [39, 39]]) { rounds.push({ x, z, r: 5.2 }); k.at(x, 0, z, x + z, q => { q.lathe(0, 0, 0, [[5.2, 0], [5.2, 1.5, 1], [4.6, 1.5, 1], [4.5, 1.1], [0, 1.2]], STONE, { ...Q, of: 'stone', n: 18 }); q.ball(0, 1, 0, 9, .7, 9, '#5b6b45', { n: 12 }); q.at(0, 1.1, 0, 0, z => plum(z, 1.15)); }); for (const [a, b] of [[4, 2], [-3, -4]]) { lantern(k, x + a, 9.4, z + b, .8, '#f0a02e'); glows.push([x + a, 9, z + b, 4, 1]); } k.lamp(x, 8, z, { r: 28, p: .8, color: '#ffb070' }); }
  for (const ry of [0, PI / 2, PI, -PI / 2]) k.at(0, 0, 0, ry, q => { q.at(0, 0, -SQUARE - 1, 0, z => gate(z, STREET * 2 - 1.6)); }); for (const s of [-1, 1]) for (const e of [-1, 1]) { glows.push([s * 6.3, 9, e * 63, 7, 0], [e * 63, 9, s * 6.3, 7, 0]); }
  // ropes with lanterns over the streets
  const c1 = (LANE[0] + LANE[1]) / 2; for (const s of [-1, 1]) { for (const q of [78, 96]) { rope([-STREET, s * q], [STREET, s * q], 13, 3); rope([s * q, -STREET], [s * q, STREET], 13, 3); } for (const e of [-1, 1]) { rope([e * LANE[0], s * 85], [e * LANE[1], s * 85], 13, 3); rope([s * 85, e * LANE[0]], [s * 85, e * LANE[1]], 13, 3); } for (const e of [-90, -45, 0, 45, 90]) { rope([e - 8, s * BAND], [e + 8, s * (EDGE - 3)], 14, 4); rope([s * BAND, e - 8], [s * (EDGE - 3), e + 8], 14, 4); } }
  // the city wall with a tower over each gate
  for (const ry of [0, PI / 2, PI, -PI / 2]) k.at(0, 0, 0, ry, q => { q.box(0, 0, -EDGE - 3, EDGE * 2 + 12, 13, 6, '#77706a', { ...Q, of: 'brick', two: '#665f5a', seg: 9 }); for (let i = -17; i <= 17; i++) q.box(i * 8, 13, -EDGE - .8, 4.4, 2, 1.4, '#77706a', { ...Q, of: 'stone', cut: 0 });
    q.box(0, 0, -EDGE + .1, 18, 10.5, .8, '#5a524c', Q); for (const s of [-1, 1]) { q.box(s * 3.9, 0, -EDGE + .6, 7.6, 9.4, .5, '#7c1f1b', Q); q.fine(() => { for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) q.ball(s * (1.7 + a * 2.2), 1.3 + b * 2.1, -EDGE + .9, .6, .6, .5, GOLD, { n: 7, of: 'gloss' }); }); lantern(q, s * 11, 10, -EDGE + 2, 1.2); q.lamp(s * 11, 9, -EDGE + 4, { r: 30, p: .9, color: '#ffa765' }); }
    q.at(0, 13, -EDGE - 3, 0, z => { z.box(0, 0, 0, 26, 7, 8, '#9e2a22', { ...Q, cut: 0 }); for (const x of [-9, -3, 3, 9]) lattice(z, x, 1.8, 4.1, 3.6, 3); roof(z, 26, 8, 7, 5.6, { over: 3.6, hip: true, lift: 2.4 }); }); });
  // outside: hills, and a few lights
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, d = 250 + k.rnd() * 90, s = 60 + k.rnd() * 60; k.ball(sin(a) * d, -s * .34, cos(a) * d, s * 1.9, s, s * 1.5, i % 3 ? '#2c3547' : '#263041', { n: 12, dome: true, j: .05 }); } k.cyl(0, -1.2, 0, 460, .8, '#2b3138', { ...Q, n: 40, cut: 0 });
  for (let i = 0; i < (low ? 14 : 34); i++) { const a = k.rnd() * PI * 2, d = 158 + k.rnd() * 52; k.at(sin(a) * d, -.6, cos(a) * d, a * 3, q => plum(q, .8 + q.rnd() * .5)); }
  k.finish([-146, -2, -146, 146, 34, 146], low ? 3 : 2);
  // the shine around the lanterns: all of them in one go
  const shine = document.createElement('canvas'); shine.width = shine.height = 64; const g = shine.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.6)'); r.addColorStop(.3, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const map = k.keep(new THREE.CanvasTexture(shine)); map.colorSpace = THREE.SRGBColorSpace;
  const lights = new THREE.Group(); for (const [w, col] of [[0, '#ff6a3c'], [1, '#ffb54a']]) { const l = glows.filter(q => q[4] === w), geo = k.keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap(q => [q[0], q[1], q[2]]), 3)); lights.add(new THREE.Points(geo, k.keep(new THREE.PointsMaterial({ map, color: col, size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .75 })))); } k.root.add(lights);

  // ---- where things are ----
  // how far a circle of r at (x, z) is in something: { x, z: the way out, d: how far }, or null
  const hit = (x, z, r) => {
    const e = EDGE - .5 - r; if (abs(x) > e) return { x: -Math.sign(x), z: 0, d: abs(x) - e }; if (abs(z) > e) return { x: 0, z: -Math.sign(z), d: abs(z) - e };
    for (const b of blocks) { const px = max(b.x0, min(b.x1, x)), pz = max(b.z0, min(b.z1, z)), dx = x - px, dz = z - pz, d = hypot(dx, dz); if (d >= r) continue; if (d > 1e-4) return { x: dx / d, z: dz / d, d: r - d }; const L = [[x - b.x0, -1, 0], [b.x1 - x, 1, 0], [z - b.z0, 0, -1], [b.z1 - z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; return { x: L[1], z: L[2], d: L[0] + r }; }
    for (const q of rounds) { const dx = x - q.x, dz = z - q.z, d = hypot(dx, dz); if (d < q.r + r) return { x: dx / (d || 1), z: dz / (d || 1), d: q.r + r - d }; } return null;
  };
  const spot = (r = 5) => { for (let i = 0; i < 200; i++) { const x = (Math.random() * 2 - 1) * (EDGE - 8), z = (Math.random() * 2 - 1) * (EDGE - 8); if (!hit(x, z, r)) return [x, z]; } return [0, 30]; };
  // the ways the other dragon takes: from corner to corner of the streets
  const R = (BAND + EDGE) / 2, L = [0, c1, -c1], N = [], link = (a, b) => { N[a].to.push(b); N[b].to.push(a); }, add = (x, z) => { const i = N.findIndex(q => hypot(q.x - x, q.z - z) < 1); if (i >= 0) return i; N.push({ x, z, to: [] }); return N.length - 1; };
  for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const P = (u, v) => (ax ? add(v * s, u) : add(u, v * s)), row = [-R, -c1, 0, c1, R].map(u => P(u, R)); for (let i = 0; i < 4; i++) link(row[i], row[i + 1]); for (const u of L) link(P(u, R), P(u, u ? 52 : 28)); link(P(-c1, 52), P(0, 28)); link(P(c1, 52), P(0, 28)); }
  for (const [a, b] of [[[0, 28], [28, 0]], [[28, 0], [0, -28]], [[0, -28], [-28, 0]], [[-28, 0], [0, 28]]]) link(add(...a), add(...b)); for (const q of N) q.to = [...new Set(q.to)];
  return { blocks, rounds, hit, spot, ways: N, lights };
}
