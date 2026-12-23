// Slapfall's arena: what every island is made of. An island is a stack of rings: grass (or sand, or snow) on top, a lip that
// hangs over the edge, earth, then layers of rock that get narrower towards the clouds. Also leaves, grass, flowers,
// water, steam and dry stone walls. Built with the kit of games/ocrng/, without its studs.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { rng, noise, pick, blend, shade, rgb, smooth, U } from '../ocrng/kit.js';

export const TAU = Math.PI * 2;
export const CLOTH = { cream: '#F3EAD7', brick: '#C8452F', navy: '#1D2740', mustard: '#E0A526', teal: '#2F8F86' };
export const LIME = ['#CDBFA6', '#C3B499', '#D6C9B2', '#BAAB90'], WOOD = ['#a5764a', '#94673e', '#b48655', '#86592f'], ROPE = '#cdb27c';
export const GREEN = ['#5f9a3e', '#6ea847', '#7fb64f', '#548c3b'], STONE = ['#9d9a93', '#8c8983', '#aeaaa1', '#97938a'];

// the kit without studs
export function soft(kit) {
  const k = Object.create(kit); for (const f of ['box', 'slab']) k[f] = function (x, y, z, w, h, d, c, o = {}) { return kit[f].call(this, x, y, z, w, h, d, c, { ...o, studs: 'none' }); }; return k;
}
// One triangle, counter-clockwise from the side you look at. cs: a colour for each corner. o: n (a normal of its own), sways, k, both
export function tri(kit, a, b, c, cs, o = {}) {
  const bf = kit.buf(o.layer || 'base', a[0], a[2]); let nx, ny, nz;
  if (o.n) [nx, ny, nz] = o.n; else { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; nx = y1 * z2 - z1 * y2; ny = z1 * x2 - x1 * z2; nz = x1 * y2 - y1 * x2; const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return; nx /= L; ny /= L; nz /= L; }
  const P = [a, b, c], sw = o.sways, k = o.k ?? 1;
  for (let s = 0; s < (o.both ? 2 : 1); s++) { const g = s && !o.n ? -1 : 1, v = bf.nv; P.forEach((p, i) => bf.vert(p[0], p[1], p[2], nx * g, ny * g, nz * g, 0, 0, rgb(Array.isArray(cs) && cs.length === 3 && typeof cs[0] !== 'number' ? cs[i] : cs), k, sw ? sw[i] : o.sway || 0, o.emit || 0, 0)); if (s) bf.tri(v, v + 2, v + 1); else bf.tri(v, v + 1, v + 2); }
}
// Sews two closed rings of points together, whatever their numbers. A is the outer or lower one, B the inner or upper one.
// col(point): the colour there. o.j: how much every face varies.
export function strip(kit, A, B, col, o = {}) {
  const na = A.length, nb = B.length, j = o.j ?? 0.05; let i = 0, e = 0;
  while (i < na || e < nb) { const a = A[i % na], b = B[e % nb], c = (i + 1) / na <= (e + 1) / nb && i < na ? A[++i % na] : B[++e % nb]; tri(kit, a, b, c, [col(a), col(b), col(c)], { ...o, k: 1 + (kit.r() - 0.5) * 2 * j }); }
}

// ---------------- an island ----------------
// o: x, z, R (how wide), seed, wob (how uneven its edge is), h(x, z) (its height), col(x, z, h) (its colour), side [lip, lip underneath],
// earth, rock (colours, top to bottom), depth, drip (how far the lip hangs down), step (how fine), fine(x, z)
export function isle(kit, land, o) {
  const { x, z, R } = o, s = o.seed || 1, wob = o.wob ?? 0.07, r = rng(s * 977 + 5), depth = o.depth || R * 0.95;
  const at = (a, f, k) => noise(Math.cos(a) * f + s * 7.3 + 50, Math.sin(a) * f + k * 13.7 + 50, s + k) * 2 - 1;
  const edge = a => R * (1 + wob * (at(a, 1.5, 0) + at(a, 4.2, 1) * 0.42)), ang = (px, pz) => Math.atan2(pz - z, px - x);
  const I = { x, z, R, edge, h: o.h, seed: s, ang, inside: (px, pz, m = 0) => Math.hypot(px - x, pz - z) <= edge(ang(px, pz)) - m, rim(a, back = 0, up = 0) { const d = edge(a) - back, q = x + Math.cos(a) * d, w = z + Math.sin(a) * d; return [q, o.h(q, w) + up, w]; } };
  land.fill((a, b) => (I.inside(a, b, 0.25) ? o.h(a, b) : null), [x - R * 1.2, z - R * 1.2, x + R * 1.2, z + R * 1.2]);
  // the top
  const st = o.step || 2.7, nr = Math.round(R / st), jit = st * 0.24, col = p => o.col(p[0], p[2], p[1]); let last = [[x, o.h(x, z), z]], rim = null;
  for (let i = 1; i <= nr; i++) {
    const f = i / nr, n = Math.max(6, Math.round(TAU * R * f / st)), L = [];
    for (let e = 0; e < n; e++) { const a = e / n * TAU, d = edge(a) * f, jx = i < nr ? (r() - 0.5) * 2 * jit : 0, jz = i < nr ? (r() - 0.5) * 2 * jit : 0, q = x + Math.cos(a) * d + jx, w = z + Math.sin(a) * d + jz; L.push([q, o.h(q, w), w]); }
    strip(kit, L, last, col, { j: o.j ?? 0.022, layer: 'rock' }); last = rim = L;
  }
  // the lip and what hangs from it
  const n = rim.length, ring = (dr, dy, jr = 0, jy = 0, m = n) => Array.from({ length: m }, (_, e) => { const a = e / m * TAU, d = edge(a) + (typeof dr === 'function' ? dr(a) : dr) + (r() - 0.5) * jr, q = Math.cos(a), w = Math.sin(a), ed = edge(a); return [x + q * d, o.h(x + q * ed, z + w * ed) + (typeof dy === 'function' ? dy(a) : dy) + (r() - 0.5) * jy, z + w * d]; });
  const drip = o.drip ?? 2.6, sag = a => drip * 0.75 * Math.pow(noise(a * R * 0.33 + 90, s, 4), 2), lip = ring(0.75, -0.75, 0.25, 0.2), low = ring(0.35, a => -1.3 - sag(a), 0.3, 0.3), under = ring(-0.9, a => -1.1 - sag(a) * 0.8);
  strip(kit, lip, rim, p => shade(o.col(p[0], p[2], p[1]), 0.94)); strip(kit, low, lip, () => o.side[0]); strip(kit, under, low, () => o.side[1]);
  if (drip) for (let e = 0, m = Math.round(n * (o.ice ? 0.8 : 2.4)); e < m; e++) {   // blades of grass (or icicles) over the edge
    const f = r() * n, i = Math.floor(f), t = f - i, a = low[i], b = low[(i + 1) % n], ox = Math.cos(f / n * TAU), oz = Math.sin(f / n * TAU), L = drip * (0.15 + r() * r() * (o.ice ? 1.6 : 0.95)), W = o.ice ? 0.3 + L * 0.06 : 0.22 + r() * 0.25, p = [a[0] + (b[0] - a[0]) * t + ox * 0.1, a[1] + (b[1] - a[1]) * t + 0.35, a[2] + (b[2] - a[2]) * t + oz * 0.1], q = (r() - 0.5) * 0.7;
    if (o.ice) { kit.tube([[p[0], p[1], p[2]], [p[0], p[1] - L * 0.4, p[2]], [p[0], p[1] - L, p[2]]], [W, W * 0.6, 0.03], '#cfeaf7', { n: 5, top: '#8fc9e6', shade: false, layer: 'detail' }); continue; }
    const c = shade(o.side[0], 0.85 + r() * 0.35); tri(kit, [p[0] - oz * q - ox * 0.25, p[1] - L, p[2] + ox * q - oz * 0.25], [p[0] + oz * W, p[1], p[2] - ox * W], [p[0] - oz * W, p[1], p[2] + ox * W], [shade(c, 0.72), c, c], { both: true, n: [ox * 0.7, 0.6, oz * 0.7], sways: [0.05, 0, 0], layer: 'detail' });
  }
  // earth, then rock in layers
  const m = Math.round(TAU * R / 4.4), F = [0.9, 0.86, 0.75, 0.6, 0.43, 0.26, 0.10], Y = [0, 0.13, 0.27, 0.43, 0.6, 0.79, 1], drift = [(r() - 0.5) * R * 0.3, (r() - 0.5) * R * 0.3];
  const base = Math.min(...rim.map(p => p[1])), loop = (f, y, k, amp, cnt) => Array.from({ length: cnt }, (_, e) => { const a = e / cnt * TAU, g = 1 + at(a, 2.6, 3 + k) * amp + at(a, 6.5, 9 + k) * amp * 0.55, d = edge(a) * f * g, q = y * y; return [x + Math.cos(a) * d + drift[0] * q, base - 1.5 - y * depth * (1 + at(a, 2, 20 + k) * 0.16), z + Math.sin(a) * d + drift[1] * q]; });
  const top0 = ring(-1.1, -1.2, 0, 0, m), e1 = ring(a => -1 - at(a, 5, 2) * 0.9, -5.4, 0.8, 1.6, m); strip(kit, e1, top0, p => (p[1] > base - 3 ? shade(o.earth, 0.92) : o.earth), { j: 0.08, emit: 0.03 });
  let up = e1; const prof = [[1, base - 5]];
  for (let k = 0; k < F.length - 1; k++) {
    const cnt = Math.max(7, Math.round(m * (F[k] * 0.9 + 0.1))), c = o.rock[k % o.rock.length], dim = 1 - k * 0.055, tp = loop(F[k] * (k ? 0.97 : 1), Y[k] + 0.09 * (k ? 1 : 0.9), k, 0.045 + k * 0.025, cnt), bt = loop(F[k + 1] * 1.13, Y[k + 1] + 0.075, k + 0.5, 0.09 + k * 0.02, cnt);
    const mid = tp.map((p, e) => { const q = bt[e], t = 0.35 + r() * 0.3, g = 1 + (r() - 0.5) * 0.09; return [x + (p[0] + (q[0] - p[0]) * t - x) * g, p[1] + (q[1] - p[1]) * t, z + (p[2] + (q[2] - p[2]) * t - z) * g]; });
    strip(kit, tp, up, () => shade(c, dim * 1.05), { j: 0.05, emit: 0.07 }); strip(kit, mid, tp, () => shade(c, dim * 1.1), { j: 0.08, emit: 0.02 }); strip(kit, bt, mid, () => shade(c, dim), { j: 0.08, emit: 0.03 }); up = bt; prof.push([F[k + 1], base - depth * Y[k + 1]]);
  }
  const tip = up.reduce((q, p) => [q[0] + p[0] / up.length, Math.min(q[1], p[1]), q[2] + p[2] / up.length], [0, 1e9, 0]); strip(kit, [[tip[0], tip[1] - depth * 0.08, tip[2]]], up, () => shade(o.rock[0], 0.8), { emit: 0.05 });
  const below = f => { for (let i = 1; i < prof.length; i++) if (f >= prof[i][0]) { const t = (f - prof[i][0]) / (prof[i - 1][0] - prof[i][0]); return prof[i][1] + (prof[i - 1][1] - prof[i][1]) * t; } return base - depth; };
  // rocks that hang from it, and roots
  for (let i = 0; i < Math.round(R * 0.42); i++) {
    const a = r() * TAU, f = 0.25 + Math.sqrt(r()) * 0.6, d = edge(a) * f, H = (5 + r() * 9) * (0.6 + R / 90), w = 2.6 + r() * 4.5 * (0.5 + R / 90), y = below(f), dq = (1 - f) * 0.7; kit.slab(x + Math.cos(a) * d + drift[0] * dq, y - H * 0.55, z + Math.sin(a) * d + drift[1] * dq, w, H, w * (0.7 + r() * 0.5), shade(pick(r, o.rock), 0.86), { taper: 1.7, cut: 0.24, ry: r() * 3, rx: (r() - 0.5) * 0.2, rz: (r() - 0.5) * 0.2, solid: false, grad: 0.78, emit: 0.05 });
  }
  if (o.roots !== 0) for (let i = 0; i < (o.roots || Math.round(R * 0.3)); i++) {
    const a = r() * TAU, d = edge(a) - 1.2, L = 7 + r() * 13, P = []; let q = x + Math.cos(a) * d, w = z + Math.sin(a) * d, y = base - 2.5 - r() * 2; for (let e = 0; e < 5; e++) { P.push([q, y, w]); const out = e < 2 ? 0.8 : -0.9; q += Math.cos(a) * out + (r() - 0.5) * 2; w += Math.sin(a) * out + (r() - 0.5) * 2; y -= L / 4; } kit.tube(P, [0.42, 0.34, 0.25, 0.16, 0.05], o.root || '#7d5a3c', { n: 5, sway: 0, sway1: 0.12, shade: false });
  }
  // where it is solid, for the soft shade
  for (let q = -R; q <= R; q += 4) for (let w = -R; w <= R; w += 4) { const f = Math.hypot(q, w) / edge(Math.atan2(w, q)); if (f > 0.94) continue; const t = o.h(x + q, z + w) - 2.4, b = Math.max(-28, below(f) + 2); if (t > b) kit.occ.box(x + q, (t + b) / 2, z + w, 2, (t - b) / 2, 2, null); }
  // loose rocks that float beside it, slowly up and down
  if (o.loose !== 0) {
    const list = Array.from({ length: o.loose || 5 }, () => [r() * TAU, 3 + r() * 9, -9 - r() * 16, 1.2 + r() * 2.4]), g = kit.moving(k => { for (const [a, out, y, w] of list) { const d = edge(a) + out, q = Math.cos(a) * d, e = Math.sin(a) * d; k.slab(q, y, e, w * 1.5, w, w * 1.3, shade(pick(r, o.rock), 0.95), { cut: 0.3, taper: 0.8, ry: r() * 3, rx: (r() - 0.5) * 0.4, top: o.side[0] }); k.slab(q, y - w * 1.1, e, w * 0.75, w * 1.2, w * 0.7, shade(pick(r, o.rock), 0.8), { taper: 1.7, ry: r() * 3 }); } }); g.position.set(x, base, z);
    kit.animate((dt, t) => { g.position.y = base + Math.sin(t * 0.32 + s) * 0.9; g.rotation.y = Math.sin(t * 0.05 + s) * 0.02; });
  }
  return I;
}

// ---------------- leaves ----------------
// A heap of leaves: a bumpy ball, light on top and dark below, with single leaves standing out of it.
export function blob(kit, x, y, z, rx, ry, rz, pal, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, o.detail ?? 2), P = g.attributes.position, s = o.seed ?? x * 1.3 + z * 0.7, r = rng(Math.floor(s * 91) + 3), sw = o.sway ?? 0.4, V = [], layer = o.layer || 'leaf', w = [0, 0, 0];
  const put = (a, b, c, m = 1) => { const q = 1 + (noise(a * 2.1 + s, b * 2.1 + c * 1.7 + 40, 5) - 0.5) * (o.lumpy ?? 0.5); return [x + a * q * rx * m, y + b * q * ry * m, z + c * q * rz * m]; }, tone = (h, e) => { const v = Math.max(0, Math.min(3.99, (h * 0.5 + 0.5) * 3.6 + e)), i = Math.floor(v); return blend(pal[i], pal[i + 1], v - i); };
  for (let i = 0; i < P.count; i++) V.push([P.getX(i), P.getY(i), P.getZ(i)]);
  for (let i = 0; i < V.length; i += 3) { const [a, b, c] = [V[i], V[i + 1], V[i + 2]], e = (r() - 0.5) * 0.7; tri(kit, put(...a), put(...b), put(...c), [tone(a[1], e), tone(b[1], e), tone(c[1], e)], { layer, sway: sw }); }
  g.dispose(); if (rx > 2.5) kit.occ.box(x, y, z, rx * 0.55, ry * 0.5, rz * 0.55, null);
  for (let i = 0; i < (o.leaves ?? 40); i++) {
    const b = r() * 1.7 - 0.7, a = r() * TAU, q = Math.sqrt(Math.max(0, 1 - b * b)), n = [Math.cos(a) * q, b, Math.sin(a) * q], p = put(...n, 1.01), L = (o.leaf || 1.5) * (0.7 + r() * 0.7), t = a + 1.57 + (r() - 0.5) * 2, u = [Math.cos(t) * L * 0.5, (r() - 0.5) * L * 0.5, Math.sin(t) * L * 0.5], d = [n[0] * L + u[0] * 0.4, (n[1] * 0.5 + 0.25) * L, n[2] * L + u[2] * 0.4], c = tone(b, 0.5 + (r() - 0.3) * 0.8);
    const e = [p[0] + d[0], p[1] + d[1], p[2] + d[2]], m = [p[0] + d[0] * 0.5, p[1] + d[1] * 0.5, p[2] + d[2] * 0.5]; tri(kit, [m[0] - u[0] * 0.55, m[1] - u[1] * 0.55, m[2] - u[2] * 0.55], [m[0] + u[0] * 0.55, m[1] + u[1] * 0.55, m[2] + u[2] * 0.55], e, c, { n, both: true, layer, sway: sw }); tri(kit, p, [m[0] + u[0] * 0.55, m[1] + u[1] * 0.55, m[2] + u[2] * 0.55], [m[0] - u[0] * 0.55, m[1] - u[1] * 0.55, m[2] - u[2] * 0.55], shade(c, 0.9), { n, both: true, layer, sway: sw });
  }
}
export function bush(kit, x, y, z, s, pal, r) { for (let i = 0; i < 3; i++) { const a = r() * TAU, d = i ? 1.7 * s : 0, w = (i ? 1.5 : 2.2) * s * (0.85 + r() * 0.3); blob(kit, x + Math.cos(a) * d, y + w * 0.55, z + Math.sin(a) * d, w, w * 0.85, w, pal, { detail: 1, leaves: 16, leaf: 0.75, sway: 0.12, seed: x + i }); } }
// A tuft of grass: thin blades that take the ground's colour at their foot
export function tuft(kit, x, y, z, s, c0, c1, r, n = 5) {
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * 0.5 * s, q = x + Math.cos(a) * d, w = z + Math.sin(a) * d, b = a + 1.57 + (r() - 0.5), W = 0.13 * s, h = (0.8 + r() * 0.9) * s, l = 0.35 * h * (0.4 + r()); tri(kit, [q - Math.cos(b) * W, y - 0.1, w - Math.sin(b) * W], [q + Math.cos(b) * W, y - 0.1, w + Math.sin(b) * W], [q + Math.cos(a) * l, y + h, w + Math.sin(a) * l], [c0, c0, c1], { n: [0, 1, 0], both: true, layer: 'detail', sways: [0, 0, 0.16 * s] }); }
}
export function flower(kit, x, y, z, s, c, r, o = {}) {
  const h = (1 + r() * 0.9) * s, lx = (r() - 0.5) * 0.5, lz = (r() - 0.5) * 0.5, n = o.n || 5, R = (o.R || 0.42) * s, X = x + lx, Y = y + h, Z = z + lz, a0 = r() * TAU, sw = 0.1 * s, g = '#4f8a38', dn = [0, 1, 0];
  tri(kit, [x - 0.06, y - 0.1, z], [x + 0.06, y - 0.1, z], [X, Y, Z], [g, g, g], { n: dn, both: true, layer: 'detail', sways: [0, 0, sw] }); tri(kit, [x, y, z], [x + 0.5 * s, y + h * 0.5, z + 0.2], [x + 0.1, y + h * 0.35, z], g, { n: dn, both: true, layer: 'detail' });
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, b = a0 + (i + 0.86) / n * TAU, cup = (o.cup ?? 0.45) * R; tri(kit, [X, Y, Z], [X + Math.cos(b) * R * 0.95, Y + cup, Z + Math.sin(b) * R * 0.95], [X + Math.cos(a) * R * 0.95, Y + cup, Z + Math.sin(a) * R * 0.95], [shade(c, 0.8), c, c], { n: dn, both: true, layer: 'detail', sway: sw }); }
  kit.slab(X, Y - 0.02, Z, 0.19 * s, 0.13 * s, 0.19 * s, o.eye || '#e9b93a', { layer: 'detail', sway: sw, bottom: false, cut: 0.3, taper: 0.6 });
}
// A standing stone: a rough column with flat faces, w wide, d deep, leaning by lx, lz at the top. moss: on top and at its foot
export function menhir(kit, x, y, z, w, H, d, ry, cs, o = {}) {
  const s = o.seed ?? x * 1.9 + z * 3.1, r = rng(Math.floor(s * 31) + 7), c = Math.cos(ry), q = Math.sin(ry), n = 10, m = Math.max(3, Math.round(H / 2)), base = pick(r, cs), L = [];
  for (let i = 0; i <= m; i++) { const f = i / m, k = (o.taper ?? 0.72) + (1 - (o.taper ?? 0.72)) * (1 - f) + (i === m ? -0.2 : 0), yy = y - 1.2 + (H + 1.2) * f; L.push(Array.from({ length: n }, (_, e) => { const a = e / n * TAU, ca = Math.cos(a), sa = Math.sin(a), sq = 1 / Math.max(Math.abs(ca), Math.abs(sa), 0.78), g = k * sq * (0.93 + noise(ca * 1.6 + s + 20, f * H * 0.42 + sa * 1.6 + 30, 2) * 0.24), u = ca * g * w / 2 + (o.lx || 0) * f, v = sa * g * d / 2 + (o.lz || 0) * f; return [x + c * u + q * v, yy + (i === m ? (noise(ca + s + 9, sa + 9, 3) - 0.5) * 1.1 : 0), z - q * u + c * v]; })); }
  const col = p => { const l = noise(p[0] * 0.7 + 60, p[1] * 0.6 + p[2] * 0.7 + 60, 12); let t = blend(base, l > 0.5 ? '#c3bfae' : '#7d7a72', Math.abs(l - 0.5) * 1.1); if (o.moss) t = blend(t, o.moss, Math.max(smooth(1.4, 0, p[1] - y) * 0.75, smooth(0.62, 0.8, l) * 0.6)); return shade(t, 0.8 + 0.2 * smooth(0, 3, p[1] - y)); };
  for (let i = 1; i <= m; i++) strip(kit, L[i - 1], L[i], col, { j: 0.07 }); const t = L[m], mid = t.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0.25, 0]); strip(kit, t, [mid], p => (o.moss ? blend(col(p), o.moss, 0.7) : col(p)));
  kit.occ.box(x, y + H / 2, z, w * 0.36, H / 2, d * 0.36, null); if (o.solid !== false) for (const [f, g, y0, y1] of [[0.25, 0.93, -1.4, H * 0.55], [0.8, (o.taper ?? 0.72) * 0.98, H * 0.5, H - 0.2]]) kit.solid(x + (c * (o.lx || 0) + q * (o.lz || 0)) * f, y + y0, z + (c * (o.lz || 0) - q * (o.lx || 0)) * f, w * g, y1 - y0, d * g, { ry });
}
// Something round to bump into, R from the middle to its eight sides (of four boxes, so no corner stands out where you see nothing)
export const roundSolid = (kit, x, y, z, R, H, ry = 0) => { for (let i = 0; i < 4; i++) kit.solid(x, y, z, R * 2, H, R * 0.83, { ry: ry + i * TAU / 8 }); };
// A boulder of one piece, with flat faces
export function boulder(kit, x, y, z, rx, ry, rz, cs, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, o.detail ?? 1), P = g.attributes.position, s = o.seed ?? x * 2.1 + z, r = rng(Math.floor(s * 53) + 11), V = [];
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), q = 0.8 + noise(a * 1.4 + s + 30, b * 1.4 + c * 1.9 + 60, 9) * 0.42; V.push([x + a * q * rx, y + Math.max(-0.4, b) * q * ry, z + c * q * rz]); }
  g.dispose(); for (let i = 0; i < V.length; i += 3) { const [a, b, c] = [V[i], V[i + 1], V[i + 2]], ny = ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])), nl = Math.hypot((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny, (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) || 1, k = 0.86 + 0.2 * Math.max(0, ny / nl) + (r() - 0.5) * 0.1; tri(kit, a, b, c, o.moss && ny / nl > 0.55 ? shade(o.moss, 0.9 + r() * 0.2) : pick(r, cs), { k }); }
  kit.occ && kit.occ.box && kit.occ.box(x, y + ry * 0.2, z, rx * 0.7, ry * 0.5, rz * 0.7, null);
  if (o.solid !== false) { kit.solid(x, y - 1, z, rx * 1.5, ry * 0.82 + 1, rz * 1.1, { cam: false, ry: o.ry || 0 }); kit.solid(x, y - 1, z, rx * 1.05, ry * 0.82 + 1, rz * 1.5, { cam: false, ry: o.ry || 0 }); }
}
// A dry stone wall along the points [x, z]: courses of flat stones and a row of upright ones on top. About h high.
export function dryWall(kit, pts, h, cs, ground, r, o = {}) {
  const segs = []; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i]; segs.push({ a, b, L: Math.hypot(c - a, d - b), ux: (c - a) / Math.hypot(c - a, d - b), uz: (d - b) / Math.hypot(c - a, d - b) }); }
  for (const s of segs) {
    const ry = -Math.atan2(s.uz, s.ux), P = (u, v) => [s.a + s.ux * u - s.uz * v, s.b + s.uz * u + s.ux * v], mid = P(s.L / 2, 0), y = Math.min(ground(s.a, s.b), ground(...P(s.L, 0)), ground(...mid)), rows = Math.max(2, Math.round((h - 0.9) / 0.8)), rh = (h - 0.9) / rows;
    for (let k = 0; k < rows; k++) { let u = -0.3 + (k % 2) * -0.4; while (u < s.L + 0.2) { const w = Math.min(1.1 + r() * 1.5, s.L + 0.5 - u); if (w < 0.4) break; const [px, pz] = P(u + w / 2, (r() - 0.5) * 0.14), d = 1.9 - k * 0.16 + r() * 0.2; kit.slab(px, y - (k ? 0 : 0.8) + rh * k, pz, w - 0.07, rh + (k ? 0 : 0.8) - 0.06, d, pick(r, cs), { ry: ry + (r() - 0.5) * 0.05, cut: 0.1, taper: 0.95, solid: false, j: 0.09, bottom: false }); u += w; } }
    for (let u = 0; u < s.L;) { const w = 0.45 + r() * 0.65, [px, pz] = P(u + w / 2, (r() - 0.5) * 0.2); u += w + 0.06; kit.slab(px, y + h - 0.95, pz, w, 0.55 + r() * 0.75, 1.3 + r() * 0.4, pick(r, cs), { ry: ry + (r() - 0.5) * 0.2, rz: 0.06 + r() * 0.22, cut: 0.2, taper: 0.78, solid: false, j: 0.1 }); }
    kit.box(mid[0], y - 0.8, mid[1], s.L + 0.2, h - 0.3, 0.9, '#5f5a50', { ry, solid: false }); if (o.solid !== false) kit.solid(mid[0], y - 1, mid[1], s.L + 0.5, h + 1, 1.8, { ry, cam: false });
  }
}
// a row of stitches from a to b, n: which way they face
export function stitch(kit, a, b, n, color = CLOTH.cream, o = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map(v => v / L), s = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], len = o.len || 0.34, w = (o.w || 0.09) / 2, m = Math.max(1, Math.floor(L / (len * 1.8)));
  for (let i = 0; i < m; i++) { const t = (i + 0.5) / m * L, P = (e, f) => [0, 1, 2].map(k => a[k] + u[k] * (t + e * len / 2) + s[k] * f * w + n[k] * 0.045); kit.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), color, { layer: 'detail', both: true, sway: o.sway || 0 }); }
}

// ---------------- water and steam ----------------
let soft64 = null;
export function softTex() {
  if (soft64) return soft64; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 1, 32, 32, 31); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(0.45, 'rgba(255,255,255,.62)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return (soft64 = new THREE.CanvasTexture(c));
}
const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
// n soft puffs. fn(i, t, q) puts one where it is now: q.x, q.y, q.z, q.s (how big), q.a (how thick, 0 to 1). at: only while the camera is near it
export function puffs(kit, n, color, at, fn, o = {}) {
  const P = new Float32Array(n * 3), S = new Float32Array(n * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('sa', new THREE.BufferAttribute(S, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), o.R || 40);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...fogU(), map: { value: softTex() }, c: { value: new THREE.Color(color) }, px: { value: 720 } },
    vertexShader: 'attribute vec2 sa; varying float vA; uniform float px;\n#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); vA = sa.y * smoothstep( 0.6, 4.0, -mvPosition.z ); gl_Position = projectionMatrix * mvPosition; gl_PointSize = min( 900.0, sa.x * projectionMatrix[1][1] * px * 0.5 / max( 0.1, -mvPosition.z ) );\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform sampler2D map; uniform vec3 c; varying float vA;\n#include <fog_pars_fragment>\nvoid main(){ float a = texture2D( map, gl_PointCoord ).a * vA; if ( a < 0.004 ) discard; gl_FragColor = vec4( c, a );\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' });
  const p = new THREE.Points(g, m), sz = new THREE.Vector2(), q = { x: 0, y: 0, z: 0, s: 1, a: 0 }; p.position.set(at.x, at.y, at.z); p.renderOrder = 5; p.onBeforeRender = gl => { gl.getDrawingBufferSize(sz); m.uniforms.px.value = sz.y; }; (o.parent || kit.root).add(p); const far = o.far || 280;
  p.userData.tick = t => { for (let i = 0; i < n; i++) { q.a = 0; fn(i, t, q); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; S[i * 2] = q.s; S[i * 2 + 1] = q.a; } g.attributes.position.needsUpdate = g.attributes.sa.needsUpdate = true; };
  if (!o.parent) kit.animate((dt, t, env) => { if (env && Math.hypot(env.camPos.x - at.x, env.camPos.z - at.z) > far) { p.visible = false; return; } p.visible = true; p.userData.tick(t); });
  return p;
}
// Still water inside a ring of points: clear at the edge, deep in the middle, slow lines of light. cs: [edge, middle]
export function water(kit, x, y, z, edge, cs, o = {}) {
  const n = 40, R = 5, P = [], E = [], I = []; P.push(x, y, z); E.push(1); for (let k = 1; k <= R; k++) for (let i = 0; i < n; i++) { const a = i / n * TAU, d = edge(a) * k / R; P.push(x + Math.cos(a) * d, y, z + Math.sin(a) * d); E.push(1 - k / R); }
  for (let i = 0; i < n; i++) { I.push(0, 1 + (i + 1) % n, 1 + i); for (let k = 0; k < R - 1; k++) { const a = 1 + k * n + i, b = 1 + k * n + (i + 1) % n; I.push(a, b, b + n, a, b + n, a + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, uniforms: { ...fogU(), t: { value: 0 }, c0: { value: new THREE.Color(cs[0]) }, c1: { value: new THREE.Color(cs[1]) }, op: { value: new THREE.Vector2(o.clear ?? 0.5, o.thick ?? 0.9) }, hot: { value: o.hot || 0 } },
    vertexShader: 'attribute float e; varying float vE; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vE = e; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float t; uniform vec3 c0; uniform vec3 c1; uniform vec2 op; uniform float hot; varying float vE; varying vec3 vW;
#include <fog_pars_fragment>
float w( vec2 p ) { return sin( p.x + sin( p.y * 1.3 + t * 0.5 ) * 1.2 ) + sin( p.y * 0.9 + sin( p.x * 1.1 - t * 0.4 ) * 1.3 ); }
void main(){ vec2 p = vW.xz; float a = w( p * 0.62 ), b = w( p.yx * 0.55 + 4.0 ), l = smoothstep( 0.16, 0.0, abs( a - b ) ) * ( 0.35 + 0.65 * vE );
  float ed = vE * 1.35 + sin( t * 0.6 + p.x * 1.4 + p.y ) * 0.02, foam = smoothstep( 0.07, 0.035, ed ) * ( 1.0 - hot ); vec3 c = mix( c0, c1, smoothstep( 0.02, 0.85, ed ) ) + l * 0.13;
  vec3 v = normalize( cameraPosition - vW ); float fr = pow( 1.0 - max( 0.0, v.y ), 3.0 ); c = mix( c, vec3( 0.78, 0.89, 0.98 ), fr * 0.45 ); c = mix( c, vec3( 1.0 ), foam * 0.75 );
  gl_FragColor = vec4( c, clamp( mix( op.x, op.y, smoothstep( 0.0, 0.6, ed ) ) + foam * 0.4 + fr * 0.3, 0.0, 1.0 ) );
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  const w = new THREE.Mesh(g, m); w.renderOrder = 2; kit.root.add(w); kit.animate((dt, t) => { m.uniforms.t.value = t % 6283; }); return w;
}
// Falling water down the points P, w wide: streaks that run down and thin out at the end
export function fall(kit, pts, w, o = {}) {
  const P = [], uv = [], I = [], W = 6; let len = 0; pts.forEach((q, i) => { if (i) len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]); const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L, h = w / 2 * (1 + (o.spread ?? 0.5) * i / (pts.length - 1)); for (let e = 0; e <= W; e++) { const s = e / W * 2 - 1, bow = (1 - s * s) * 0.5; P.push(q[0] + sx * h * s + dx / L * bow, q[1], q[2] + sz * h * s + dz / L * bow); uv.push((s + 1) / 2 * w / 3, len); } if (i) for (let e = 0; e < W; e++) { const v = i * (W + 1) + e, u = v - W - 1; I.push(u, v, v + 1, u, v + 1, u + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, uniforms: { ...fogU(), t: { value: 0 }, len: { value: len }, wide: { value: w / 3 } }, vertexShader: 'varying vec2 vU;\n#include <fog_pars_vertex>\nvoid main(){ vU = uv; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float t; uniform float len; uniform float wide; varying vec2 vU;
#include <fog_pars_fragment>
float h( float n ) { return fract( sin( n ) * 43758.5453 ); }
float n1( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); float n = i.x + i.y * 57.0; return mix( mix( h( n ), h( n + 1.0 ), f.x ), mix( h( n + 57.0 ), h( n + 58.0 ), f.x ), f.y ); }
void main(){ float y = vU.y, a = n1( vec2( vU.x * 5.0, y * 0.16 - t * 2.2 ) ), b = n1( vec2( vU.x * 11.0 + 9.0, y * 0.3 - t * 3.1 ) ), e = smoothstep( 0.0, 0.16, vU.x / wide ) * smoothstep( 1.0, 0.84, vU.x / wide ), k = y / len;
  vec3 c = mix( vec3( 0.42, 0.78, 0.86 ), vec3( 1.0 ), smoothstep( 0.35, 0.8, a * 0.6 + b * 0.4 + k * 0.2 ) ); gl_FragColor = vec4( c, e * mix( 0.85, 0.5, k ) * smoothstep( 1.0, 0.55, k + ( a - 0.5 ) * 0.4 ) );
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  const q = new THREE.Mesh(g, m); q.renderOrder = 3; kit.root.add(q); kit.animate((dt, t) => { m.uniforms.t.value = t % 1000; }); return q;
}
export { rng, noise, pick, blend, shade, rgb, smooth, U, THREE };
