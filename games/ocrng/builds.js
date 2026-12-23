// Overcontrol RNG: parts that houses and stalls are put together from.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { shade, blend, pick, rng } from './kit.js';
import { textCanvas, rising } from './props.js';
import * as T from './trees.js';

export const WOOD = ['#a06b3c', '#8f5e34', '#b07a48'], BEAM = '#6d4527', STONE = ['#a7a3ad', '#98949f', '#b4b0ba'], TAU = Math.PI * 2;

// Building in a turned frame: everything is placed as seen from (x, y, z), turned by ry (0: the front looks south).
// lx is to the right of someone looking out of the front... of the frame's own x axis, lz is towards the front.
export function frame(kit, x, y, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), p = (lx, ly, lz) => [x + c * lx + s * lz, y + ly, z - s * lx + c * lz], f = {
    p, ry, kit,
    b(lx, ly, lz, w, h, d, col, o = {}) { const q = p(lx, ly, lz); kit.box(q[0], q[1], q[2], w, h, d, col, { studs: 'none', ...o, ry: ry + (o.ry || 0) }); return f; },
    slab(lx, ly, lz, w, h, d, col, o = {}) { const q = p(lx, ly, lz); kit.slab(q[0], q[1], q[2], w, h, d, col, { studs: 'none', ...o, ry: ry + (o.ry || 0) }); return f; },
    tube(P, R, col, o) { kit.tube(P.map(a => p(...a)), R, col, o); return f; },
    beam(a, b, w, h, col, o) { kit.beam(p(...a), p(...b), w, h, col, o); return f; },
    quad(a, b, d, e, col, o) { kit.quad(p(...a), p(...b), p(...d), p(...e), col, o); return f; },
    geo(g, at, col, o) { const q = p(at.x || 0, at.y || 0, at.z || 0); kit.geo(g, { ...at, x: q[0], y: q[1], z: q[2], ry: ry + (at.ry || 0) }, col, o); return f; },
    solid(lx, ly, lz, w, h, d, o = {}) { const q = p(lx, ly, lz); kit.solid(q[0], q[1], q[2], w, h, d, { ...o, ry: ry + (o.ry || 0) }); return f; },
    lamp(lx, ly, lz, o) { const q = p(lx, ly, lz); kit.lamp(q[0], q[1], q[2], o); return f; },
    lantern(lx, ly, lz, o) { const q = p(lx, ly, lz); T.lantern(kit, q[0], q[1], q[2], o); return f; },
    at(lx, ly, lz) { return new THREE.Vector3(...p(lx, ly, lz)); },
  };
  return f;
}
// A shingled roof: its ridge runs along the frame's x. w: how long, d: how deep, rise: how high the ridge is over the eaves.
export function gable(f, lx, ly, lz, w, d, rise, color, o = {}) {
  const r = rng(o.seed || 7), over = o.over ?? 1.6, th = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + over, rows = o.rows || Math.max(3, Math.round(len / 2.1)), rl = len / rows;
  for (const s of [-1, 1]) for (let k = 0; k < rows; k++) {
    let a = -w / 2 - over; const end = w / 2 + over, m = (k + 0.5) * rl;
    while (a < end - 0.05) { let q = Math.min(end - a, 2 + r() * 1.7); if (end - a - q < 1) q = end - a; f.b(lx + a + q / 2, ly + rise - Math.sin(th) * m - 0.1 + (r() - 0.5) * 0.14, lz + s * Math.cos(th) * m, q - 0.04, 0.5, rl + 0.55, shade(color, 0.9 + r() * 0.2), { rx: s * (th - 0.07), solid: false, bottom: k === rows - 1 }); a += q; }
  }
  f.b(lx, ly + rise - 0.1, lz, w + over * 2 + 0.5, 0.7, 1, shade(color, 0.72), { solid: false });
  for (const s of [-1, 1]) {   // the boards you see from under it (and the rafters, where the house is open)
    const x0 = lx - w / 2 - over, x1 = lx + w / 2 + over, y0 = ly - Math.sin(th) * over - 0.3, z0 = lz + s * (d / 2 + Math.cos(th) * over), P = [[x0, y0, z0], [x1, y0, z0], [x1, ly + rise - 0.3, lz], [x0, ly + rise - 0.3, lz]];
    f.quad(...(s > 0 ? [P[1], P[0], P[3], P[2]] : P), o.boards || '#a8794c'); if (o.open) for (const e of o.open) f.beam([lx + e, y0 + Math.sin(th) * over - 0.3, lz + s * d / 2], [lx + e, ly + rise - 0.65, lz + s * 0.2], 0.4, 0.7, o.trim || BEAM);
  }
  if (o.wall) for (const e of [-1, 1]) f.quad([lx + e * w / 2, ly, lz + d / 2], [lx + e * w / 2, ly, lz - d / 2], [lx + e * w / 2, ly + rise, lz - 0.01], [lx + e * w / 2, ly + rise, lz + 0.01], o.wall, { both: true });
  for (const e of [-1, 1]) for (const s of [-1, 1]) f.beam([lx + e * (w / 2 + over * 0.8), ly + rise - 0.35, lz], [lx + e * (w / 2 + over * 0.8), ly - Math.sin(th) * over * 0.9 - 0.35, lz + s * (d / 2 + Math.cos(th) * over * 0.9)], 0.45, 0.8, o.trim || BEAM);
  // something to stand on: three steps on each side
  for (let k = 0; k < 4; k++) f.solid(lx, ly - 0.6, lz, w + over * 2, rise * (k + 1) / 4 + 0.2, (d + over * 2) * (1 - (k + 0.5) / 4));
  return f;
}
// A window that is lit at night. turn: 0 on a front wall, PI / 2 on a side wall.
export function win(f, lx, ly, lz, w, h, o = {}) {
  const t = o.turn || 0, c = Math.cos(t), s = Math.sin(t), at = (a, b, e) => [lx + c * a + s * e, ly + b, lz - s * a + c * e], put = (a, b, e, ww, hh, dd, col, q = {}) => { const v = at(a, b, e); f.b(v[0], v[1], v[2], ww, hh, dd, col, { ry: t, solid: false, ...q }); }, trim = o.trim || '#f3e7cf';
  put(0, 0, 0, w, h, 0.24, o.pane || '#ffe1a1', { night: 0.75, emit: 0.05 }); for (const e of [-1, 1]) { put(e * (w / 2 + 0.12), -0.2, 0.08, 0.34, h + 0.4, 0.42, trim); put(0, e > 0 ? h : -0.34, 0.08, w + 0.8, 0.36, 0.5, trim); } put(0, 0, 0.1, 0.18, h, 0.26, trim, { layer: 'detail' }); put(0, h * 0.5, 0.1, w, 0.18, 0.26, trim, { layer: 'detail' });
  if (o.box) { put(0, -1.2, 0.6, w + 0.6, 0.85, 1, WOOD[1], { solid: true, cam: false }); const r = rng(Math.round(lx * 7 + lz * 13 + ly) + 50); for (let i = 0; i < 6; i++) { const a = (i - 2.5) * w / 5.4; put(a, -0.4, 0.6 + (r() - 0.5) * 0.3, 0.5, 0.4 + r() * 0.35, 0.5, '#5c9a3c', { layer: 'detail' }); put(a, 0.1 + r() * 0.35, 0.65, 0.42, 0.36, 0.42, pick(r, ['#ff6b8b', '#ffd35c', '#ffffff', '#c58bff']), { layer: 'detail', ry: t + r() }); } }
  if (o.shutters) for (const e of [-1, 1]) { put(e * (w / 2 + 0.95), 0, 0.14, 1.25, h, 0.22, o.shutters); for (let i = 0; i < 3; i++) put(e * (w / 2 + 0.95), h * (0.2 + i * 0.3), 0.24, 1, 0.16, 0.12, shade(o.shutters, 0.75), { layer: 'detail' }); }
  return f;
}
export function doorway(f, lx, ly, lz, w, h, color, o = {}) {
  const t = o.turn || 0, c = Math.cos(t), s = Math.sin(t), put = (a, b, e, ww, hh, dd, col, q = {}) => f.b(lx + c * a + s * e, ly + b, lz - s * a + c * e, ww, hh, dd, col, { ry: t, solid: false, ...q });
  put(0, 0, 0, w, h, 0.4, color); for (const e of [-1, 0, 1]) put(e * w * 0.32, 0.2, 0.22, w * 0.27, h - 0.5, 0.1, shade(color, 0.9 + (e + 1) * 0.06), { layer: 'detail' }); for (const e of [-1, 1]) put(e * (w / 2 + 0.25), 0, 0.1, 0.55, h + 0.5, 0.7, BEAM); put(0, h, 0.1, w + 1, 0.6, 0.8, BEAM); put(w * 0.34, h * 0.45, 0.36, 0.28, 0.28, 0.28, '#ffd35c', { layer: 'detail', emit: 0.2 });
  for (const b of [0.18, 0.72]) put(0, h * b, 0.28, w * 0.9, 0.24, 0.14, '#3f3a45', { layer: 'detail' }); return f;
}
// A market stall with a striped roof. goods(f) fills its shelves; the counter's top is at 3.6.
export function stall(kit, x, y, z, ry, c0, c1, goods) {
  const f = frame(kit, x, y, z, ry); f.b(0, 0, 2.4, 11, 3.2, 1.6, c0); for (let k = 0; k < 5; k++) f.b(-4.4 + k * 2.2, 0.3, 3.24, 1.1, 2.6, 0.12, c1, { solid: false, layer: 'detail' }); f.b(0, 3.2, 2.4, 11.6, 0.4, 2.2, WOOD[2]); f.b(0, 0, -2.6, 11, 8, 0.6, shade(c0, 0.75)); for (const a of [-5.2, 5.2]) { f.b(a, 0, 2.6, 0.6, 8.6, 0.6, WOOD[1]); f.b(a, 0, -0.2, 0.5, 8, 5, shade(c0, 0.85)); }
  for (let k = 0; k < 8; k++) { const a = -6 + k * 1.5, c = k % 2 ? c1 : c0; f.quad([a, 8.4, 4.6], [a + 1.5, 8.4, 4.6], [a + 1.5, 10.6, -3.2], [a, 10.6, -3.2], c, { both: true }); f.quad([a, 7.5, 4.6], [a + 1.5, 7.5, 4.6], [a + 1.5, 8.4, 4.6], [a, 8.4, 4.6], shade(c, 0.93), { both: true }); }
  for (let k = 0; k < 6; k++) f.b(-4.6 + k * 1.84, 0.4, -2.98, 0.9, 7.2, 0.14, k % 2 ? c1 : shade(c0, 0.92), { solid: false, layer: 'detail' }); for (const h of [0, 7.4]) f.b(0, h, -3, 11.3, 0.5, 0.4, WOOD[1], { solid: false });
  for (const h of [3.4, 5.8]) f.b(0, h, -1.9, 9.6, 0.2, 1.2, WOOD[2], { solid: false }); if (goods) goods(f); f.lamp(0, 7.6, 1.4, { color: '#ffd08a', r: 24, glow: 5 }); f.solid(0, 8, 0.7, 12, 1.6, 7.8, { cam: false }); return f;
}
export function barrel(kit, x, y, z, s = 1.4, o = {}) { kit.tube([[x, y, z], [x, y + s * 0.95, z], [x, y + s * 1.9, z]], [s * 0.78, s * 0.95, s * 0.78], pick(rng(Math.round(x * 3 + z * 7)), WOOD), { n: 10, smooth: true, cap: true, capColor: o.top || '#6d4527' }); for (const h of [0.38, 1.4]) kit.tube([[x, y + s * h, z], [x, y + s * (h + 0.16), z]], [s * 0.93, s * 0.95], '#54505c', { n: 10, layer: 'detail', shade: false }); kit.drum(x, y, z, s * 0.94, s * 1.9, { cam: true }); }
export function crate(kit, x, y, z, s = 2.4, ry = 0, color) { const c = color || WOOD[0]; kit.box(x, y, z, s, s, s, c, { ry, studs: 'none' }); for (const h of [0, s - s * 0.16]) kit.box(x, y + h, z, s + 0.14, s * 0.16, s + 0.14, shade(c, 0.78), { ry, studs: 'none', solid: false, layer: 'detail' }); kit.box(x, y, z, s * 0.16, s, s + 0.12, shade(c, 0.78), { ry, studs: 'none', solid: false, layer: 'detail' }); kit.box(x, y, z, s + 0.12, s, s * 0.16, shade(c, 0.78), { ry, studs: 'none', solid: false, layer: 'detail' }); }
// Lights: an iron one for the plaza, a wooden one along the paths (ry: which way its arm points)
export function plazaLamp(kit, x, y, z, ry, banner) {
  const f = frame(kit, x, y, z, ry), c = '#4a4d63'; f.slab(0, 0, 0, 2.2, 0.8, 2.2, '#a7a3ad', { cut: 0.25 }); f.tube([[0, 0.7, 0], [0, 1.6, 0], [0, 10.6, 0]], [0.55, 0.3, 0.24], c, { n: 8 }); f.solid(0, 0, 0, 0.75, 11, 0.75, { cam: false }); f.b(0, 9.4, 0, 5.4, 0.3, 0.3, c, { solid: false }); f.geo(new THREE.OctahedronGeometry(0.5), { y: 11 }, '#b79bff', { emit: 0.25, night: 0.7 });
  for (const e of [-1, 1]) { f.tube([[e * 0.3, 8, 0], [e * 1.4, 8.4, 0], [e * 2, 9.3, 0]], [0.12, 0.12, 0.12], c, { n: 4, layer: 'detail' }); f.lantern(e * 2.5, 9.4, 0, { hang: true, r: 30, p: 0.8 }); }
  if (banner) { f.b(0, 3.6, 0.36, 1.9, 4.6, 0.12, banner, { solid: false }); f.b(0, 8.1, 0.36, 2.3, 0.26, 0.34, c, { solid: false }); f.quad([-0.95, 3.6, 0.36], [0, 2.7, 0.36], [0.95, 3.6, 0.36], [0, 3.6, 0.36], banner, { both: true }); f.geo(new THREE.OctahedronGeometry(0.55), { y: 6, z: 0.42, s: [1, 1.5, 0.2] }, '#ffe08a', { emit: 0.2, layer: 'detail' }); }
}
export function pathLamp(kit, x, y, z, ry) {
  const f = frame(kit, x, y, z, ry); f.tube([[0, -0.6, 0], [0.05, 8.4, 0]], [0.42, 0.3], WOOD[1], { n: 6 }); f.beam([0, 7.2, -0.4], [0, 7.7, 2.4], 0.34, 0.34, WOOD[1]); f.beam([0, 5.6, 0.1], [0, 7.3, 1.4], 0.24, 0.24, BEAM); f.lantern(0, 7.6, 2.1, { hang: true, r: 30, p: 0.85 }); f.solid(0, 0, 0, 0.75, 8.4, 0.75, { cam: false }); f.slab(0, -0.2, 0, 1.6, 0.8, 1.6, STONE[0]); for (let i = 0; i < 2; i++) f.slab(i ? 0.9 : -0.8, -0.1, i ? 0.5 : -0.6, 0.8, 0.5, 0.7, STONE[i + 1], { solid: false, layer: 'detail' });
}
// A post with arrows. list: [text, x, z of what it points at]
export function wayPost(kit, x, y, z, list) {
  const n = list.length, tex = textCanvas(512, 96 * n, g => { list.forEach(([text], i) => { const y0 = i * 96; g.fillStyle = '#b98352'; g.fillRect(0, y0, 512, 96); g.fillStyle = 'rgba(0,0,0,.10)'; for (let k = 0; k < 4; k++) g.fillRect(0, y0 + 14 + k * 22, 512, 2); g.fillStyle = '#3a2413'; g.font = '800 50px Montserrat, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, y0 + 51, 470); }); });
  const H = 3.4 + n * 1.45, f = frame(kit, x, y, z), P = [], uv = [], N = []; f.tube([[0, -0.5, 0], [0, H, 0]], [0.48, 0.36], BEAM, { n: 7 }); f.slab(0, H - 0.1, 0, 1.4, 0.6, 1.4, WOOD[0], { solid: false }); f.solid(0, 0, 0, 0.85, H, 0.85, { cam: false }); f.slab(0, 0, 0, 2.4, 0.8, 2.2, STONE[0], { ry: 0.4 });
  list.forEach(([, tx, tz], i) => {
    let a = Math.atan2(tx - x, tz - z) - Math.PI / 2; const flip = Math.cos(a) < 0, yy = y + H - 1.5 - i * 1.45, c = Math.cos(a), s = Math.sin(a), pt = (u, v, w) => [x + c * u + s * w, yy + v, z - s * u + c * w];   // the board's own x axis points the way
    kit.box(...(() => { const q = pt(1.7, 0, 0); return [q[0], q[1], q[2]]; })(), 5.6, 1.2, 0.3, '#a8754a', { ry: a, studs: 'none', solid: yy < y + 5.5, cam: false }); for (const e of [1, -1]) kit.quad(...(e > 0 ? [[4.5, 0, 0.15], [5.6, 0.6, 0.15], [4.5, 1.2, 0.15], [4.5, 0.6, 0.15]] : [[4.5, 1.2, -0.15], [5.6, 0.6, -0.15], [4.5, 0, -0.15], [4.5, 0.6, -0.15]]).map(q => pt(...q)), '#a8754a', { both: false });
    for (const e of [1, -1]) { const u0 = -1, u1 = 4.4, q = e > 0 ? [[u0, 0.06], [u1, 0.06], [u1, 1.14], [u0, 1.14]] : [[u1, 0.06], [u0, 0.06], [u0, 1.14], [u1, 1.14]], v0 = 1 - (i + 1) / n + 0.004, v1 = 1 - i / n - 0.004, t = [[0, v0], [1, v0], [1, v1], [0, v1]]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...pt(q[k][0], q[k][1], e * 0.165)); uv.push(...t[k]); N.push(s * e, 0, c * e); } } void flip;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); kit.live(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.16 })));
}
// A bench, looking to the front
export function bench(kit, x, y, z, ry, w = 6) { const f = frame(kit, x, y, z, ry); for (const e of [-1, 1]) { f.b(e * (w / 2 - 0.7), 0, 0, 0.5, 1.4, 1.5, '#4a4d63'); f.beam([e * (w / 2 - 0.7), 1.2, -0.6], [e * (w / 2 - 0.7), 3.3, -1.1], 0.4, 0.3, '#4a4d63'); } for (let k = 0; k < 3; k++) f.b(0, 1.4, -0.5 + k * 0.56, w, 0.26, 0.5, WOOD[k % 3], { solid: false }); for (let k = 0; k < 2; k++) f.b(0, 2 + k * 0.7, -0.86 - k * 0.17, w, 0.5, 0.2, WOOD[k], { rx: -0.23, solid: false }); f.solid(0, 0, 0.1, w, 1.66, 1.8, { cam: false }); f.solid(0, 1.66, -0.95, w, 1.55, 0.5, { cam: false }); }
// A fire that flickers: three flames, sparks, light that is always on
export function fire(kit, x, y, z, s = 1, o = {}) {
  const c = o.colors || ['#ff6a1f', '#ffab2e', '#ffe9a0'], m = kit.moving(k => { for (let i = 0; i < 3; i++) for (let e = 0; e < 3 - i; e++) { const a = e * 2.1 + i, R = i === 2 ? 0 : 0.34 - i * 0.1; k.geo(new THREE.ConeGeometry(0.62 - i * 0.16, 2.3 - i * 0.5, 5), { x: Math.cos(a) * R, y: 1.05 - i * 0.2, z: Math.sin(a) * R, ry: a, rz: Math.cos(a) * -0.12 }, c[i], { emit: 1 }); } }, { shadow: false });
  m.position.set(x, y, z); kit.animate((dt, t) => { m.scale.set(s * (1 + Math.sin(t * 9 + x) * 0.07), s * (1 + Math.sin(t * 13 + x) * 0.14 + Math.sin(t * 7.3 + z) * 0.08), s * (1 + Math.cos(t * 10 + z) * 0.07)); m.rotation.y = Math.sin(t * 1.7 + x) * 0.5; });
  rising(kit, x, y + 0.6 * s, z, c[1], { n: 8, w: 0.9 * s, h: 4 * s, size: 0.22 * s, v: 2.2 }); kit.lamp(x, y + 1.7 * s, z, { color: o.light || '#ff9440', r: o.r || 34, p: o.p ?? 1.1, always: true, glow: 7 * s, k: 0.35, flicker: 0.3 }); return m;
}
// Glowing crystals growing out of a point, hard as glass. o.dir: [x, y, z] they lean to, o.n: how many
// What stops you is a wall under each of them, out to where your head would touch it. All as high as the middle one: a
// pile of low and high pieces would be stairs.
export function crystals(kit, x, y, z, s, color, o = {}) {
  const r = rng(Math.round(x * 7 + z * 13 + y)), n = o.n || 5, d = o.dir || [0, 1, 0], high = Math.max(2.7, 3.9 * s * d[1] / Math.hypot(...d)), end = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), lean = i ? 0.35 + r() * 0.35 : 0.08, h = s * (i ? 0.9 + r() * 1.1 : 2.4), u = new THREE.Vector3(d[0] + Math.cos(a) * lean, d[1], d[2] + Math.sin(a) * lean).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u), 'YXZ'); const q = (k) => [x + u.x * h * k + Math.cos(a) * s * 0.3 * (i ? 1 : 0), y + u.y * h * k, z + u.z * h * k + Math.sin(a) * s * 0.3 * (i ? 1 : 0)], m = q(0.8); if (d[1] > 0) { const t = q(Math.min(1.5, 5 / (u.y * h))), b = q(0), L = Math.hypot(t[0] - b[0], t[2] - b[2]), w = s * 0.62; end.push(t); kit.solid((b[0] + t[0]) / 2, y, (b[2] + t[2]) / 2, L + w, high, w, { ry: Math.atan2(b[2] - t[2], t[0] - b[0]), cam: false }); } kit.geo(new THREE.OctahedronGeometry(1), { x: m[0], y: m[1], z: m[2], rx: e.x, ry: e.y, rz: e.z, s: [s * 0.42, h, s * 0.42] }, color, { emit: 0.16, night: 0.1, shade: false, colorAt: (p, q) => (q > 0.3 ? blend(color, '#ffffff', 0.3) : q < -0.3 ? shade(color, 0.62) : shade(color, 0.92)) }); }
  if (d[1] > 0) { const a = end.reduce((m, t) => m + t[0], 0) / n, b = end.reduce((m, t) => m + t[2], 0) / n; kit.drum(a, y, b, Math.max(s * 0.5, end.reduce((m, t) => m + Math.hypot(t[0] - a, t[2] - b), 0) / n * 0.92), high); }   // (and one in the middle, or you would get wedged between two of them)
  if (o.lamp !== false) kit.lamp(x + d[0] * s * 2.6, y + d[1] * s * 3.4, z + d[2] * s * 2.6, { color, r: 16 + s * 8, p: 0.78, always: true, glow: s * 4.4, k: 0.24 });
}
