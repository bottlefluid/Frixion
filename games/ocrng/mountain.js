// Overcontrol RNG: the mountain. About 500 big turned columns of rock, each in a few pieces of its own size and shade, so
// the faces are broken up everywhere. A trail winds around it to the shrine on top, a waterfall comes down in two steps
// from a tarn, grass ledges hang over the edges, and inside is a cavern with a chasm.
import { rng, noise, blend, shade, smooth, pick } from './kit.js';
import { GRASS, POOL } from './land.js';
import * as T from './trees.js';

export const MT = { x: -20, z: -208, top: 190 };
const PEAKS = [[-20, -208, 98, 196, 1.2], [-20, -208, 33, 216, 4], [-92, -204, 60, 112, 1.15], [60, -234, 58, 92, 1.1], [-60, -142, 38, 50, 1.3], [10, -130, 27, 40, 1.8], [78, -186, 38, 54, 1.2], [-34, -258, 48, 80, 1.1], [-122, -240, 38, 54, 1.2]];
const ROCK = ['#9d7559', '#8c664d', '#a98062', '#7e5b46', '#947058'], SLATE = ['#8d97a5', '#7b8592', '#9ea7b2', '#828b98'], HIGH = ['#a89d96', '#968c87', '#b5aca6', '#8f8783'], SNOW = '#f4f8ff';
// the waterfall runs down one line from the middle: its direction, and how far out each part is
const FA = { ux: 0.609, uz: 0.793, tarn: 36, lip: 60, mid: 74, lip2: 91, y1: 111, y2: 50 };
const F = (r, s = 0) => [MT.x + FA.ux * r - FA.uz * s, MT.z + FA.uz * r + FA.ux * s];
const alongFall = (x, z) => [(x - MT.x) * FA.ux + (z - MT.z) * FA.uz, -(x - MT.x) * FA.uz + (z - MT.z) * FA.ux];
// the cave: a corridor in from the south, the cavern, and a hidden room behind it
export const CAVE = { floor: 2, dev: [68, 97], mouth: [8, -108], cx: -14, cz: -186, rx: 46, rz: 35, gap: [-29, -9], room: [2, 22, -243, -224] };

function field(x, z, rough) {
  let h = 0; for (const [px, pz, r, top, e] of PEAKS) { const d = Math.hypot(x - px, z - pz) / r; if (d < 1) h = Math.max(h, top * (1 - Math.pow(d, e))); }
  return rough && h > 4 ? h + (noise(x / 21, z / 21, 41) - 0.5) * 26 * Math.min(1, h / 45) : h;
}
function caveDist(x, z) {   // under 0 inside the cave
  const t = Math.max(0, Math.min(1, (-106 - z) / 50)), cor = Math.hypot(x - 8 + t * 14, Math.max(0, z + 106, -158 - z)) - 7, [al, sd] = alongFall(x, z), dev = Math.max(CAVE.dev[0] - al, al - CAVE.dev[1], Math.abs(sd) - 7.5), e = Math.hypot((x - CAVE.cx) / CAVE.rx, (z - CAVE.cz) / CAVE.rz), cav = (e - 1) * 36, [a, b, c, d] = CAVE.room, room = Math.max(a - x, x - b, c - z, z - d - 6);
  return { d: Math.min(cor, cav, room, dev), cor, cav, room, dev, e };
}
// The rock you see in there is one skin (see cave). Its shape from above: under 0 inside. It ends in the arch (z = MOUTH)
// and behind the lower fall (BACK studs out from the middle), and goes around the mountain's own pillar.
const MOUTH = -107.5, BACK = 91, ARCH = { x: 8, y: 8.6, r: 6.3, t: 3.3, k: 1.12 };
function shapes(x, z) {
  const t = Math.max(0, Math.min(1, (-106 - z) / 50)), [al, sd] = alongFall(x, z), [a, b, c, d] = CAVE.room, e = Math.hypot((x - CAVE.cx) / CAVE.rx, (z - CAVE.cz) / CAVE.rz);
  return { al, sd, e, calm: Math.min(smooth(MOUTH - 2, MOUTH - 14, z), smooth(BACK - 2, BACK - 13, al)), cor: Math.hypot(x - 8 + t * 14, Math.max(0, -158 - z)) - 8.2, dev: Math.max(54 - al, Math.abs(sd) - 8.7), cav: (e - 1) * 36 - 1.2, room: Math.max(a - x, x - b, c - z, z - d + 2) - 1.2 };
}
const hall = (x, z) => { const s = shapes(x, z), w = (noise(x / 8, z / 8, 91) - 0.5) * 2.6 * s.calm; return Math.max(Math.min(Math.max(s.cor + w, z - MOUTH), s.cav + w, Math.max(s.dev + w, s.al - BACK)), 15 + w - Math.hypot(x - MT.x, z - MT.z)); };
const vault = (x, z) => shapes(x, z).room + (noise(x / 6, z / 6, 92) - 0.5) * 1.6;
function roof(x, z) {   // how high the ceiling is
  const s = shapes(x, z), n = (noise(x / 8, z / 8, 77) - 0.45) * 6 * s.calm, h = Math.max(s.cor < 3 ? 16.8 - 0.17 * Math.max(0, s.cor + 4) ** 2 : 0, s.e < 1.12 ? 14 + 25 * Math.sqrt(Math.max(0, 1 - s.e * s.e * 0.86)) : 0, s.dev < 3 ? 15.4 - 0.1 * Math.max(0, Math.abs(s.sd) - 3) ** 2 : 0) + n;
  if (s.cor < 3 && z > -122) { const u = Math.min(1, Math.abs(x - ARCH.x) / 8.2); return h + (ARCH.y + 8.2 * ARCH.k * Math.sqrt(1 - u * u) - h) * smooth(-118, MOUTH - 2, z); }
  return h;
}

// ---- a net over the ground, or over a cliff ----
// One point in every cell of S studs, on the edge of the shape where the edge runs through the cell; faces that join the
// cells around every corner inside it, and the edges where it stops. Neighbours share their points, so there is no gap.
// D(u, v): under 0 inside.
function net(S, u0, u1, v0, v1, D) {
  const i0 = Math.floor(u0 / S), j0 = Math.floor(v0 / S), W = Math.ceil(u1 / S) - i0 + 1, V = Math.ceil(v1 / S) - j0 + 1, d = new Float32Array(W * V), cells = new Map(), faces = [], edges = [];
  for (let j = 0; j < V; j++) for (let i = 0; i < W; i++) d[j * W + i] = i && j && i < W - 1 && j < V - 1 ? D((i + i0) * S, (j + j0) * S) : 1;
  const cell = (i, j) => {
    const k = j * W + i; let c = cells.get(k); if (c) return c; let u = 0, v = 0, n = 0; const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4], da = d[a[1] * W + a[0]], db = d[b[1] * W + b[0]]; if (da < 0 === db < 0) continue; const t = da / (da - db); u += a[0] + (b[0] - a[0]) * t; v += a[1] + (b[1] - a[1]) * t; n++; }
    c = { i: i + i0, j: j + j0, rim: n > 0 }; if (n) { u /= n; v /= n; } else { u = i + 0.5 + (noise(c.i, c.j, 61) - 0.5) * 0.6; v = j + 0.5 + (noise(c.i, c.j, 62) - 0.5) * 0.6; }
    c.u = (u + i0) * S; c.v = (v + j0) * S; cells.set(k, c); return c;
  };
  for (let j = 1; j < V - 1; j++) for (let i = 1; i < W - 1; i++) {
    const a = d[j * W + i] < 0; if (a) faces.push([cell(i - 1, j - 1), cell(i, j - 1), cell(i, j), cell(i - 1, j)]);
    if (a !== d[j * W + i + 1] < 0) edges.push({ a: cell(i, j - 1), b: cell(i, j), out: [(i + (a ? 1 : 0) + i0) * S, (j + j0) * S] }); if (a !== d[(j + 1) * W + i] < 0) edges.push({ a: cell(i - 1, j), b: cell(i, j), out: [(i + i0) * S, (j + (a ? 1 : 0) + j0) * S] });
  }
  return { cells: [...cells.values()], faces, edges };
}
const split = (p, o) => p[0].y !== undefined && Math.abs(p[0].y - p[2].y) > Math.abs(p[1].y - p[3].y) ? [[p[1], p[2], p[3]], [p[3], p[0], p[1]]] : [[p[0], p[1], p[2]], [p[2], p[3], p[0]]];
const WARM = ['#a37f63', '#96735a', '#ad896c', '#8b6b54'], COOL = ['#8f93ab', '#8286a0', '#9ba0b8', '#8d8799'];
const facet = (x, y, z) => 0.9 + noise(Math.round(x * 3), Math.round(z * 3 + y * 7), 64) * 0.2;   // every face its own shade

// ---- the skin of a room in the rock ----
// The ceiling is a net at the height top(x, z), and the walls hang from its rim down to the floor, folded a little on the
// way. o: open(x, z) where it ends in an opening, ghost(x, z) a wall you can walk through, cool how blue the rock is.
function skin(kit, box, D, top, o) {
  const S = 4.6, N = net(S, ...box, D), fl = CAVE.floor, deep = c => c.u > CAVE.gap[0] - 6 && c.u < CAVE.gap[1] + 6 && c.v < -146;
  const paint = (p, q) => { const y = p[1], k = smooth(0.35, 0.65, noise(p[0] / 26, p[2] / 26, 55) * 0.7 + o.cool(p[0], p[2])), i = Math.floor(noise(Math.round(p[0] / 3), Math.round(p[2] / 3 + y / 5), 65) * 4) % 4, c = blend(WARM[i], COOL[i], k); return shade(y < fl - 1 ? blend(c, '#6a4f9a', Math.min(0.75, (fl - y) / 24)) : c, facet(...p) * q * (0.86 + 0.14 * smooth(fl, fl + 7, y)) * (1 + 0.05 * Math.sin(y * 1.1 + noise(p[0] / 9, p[2] / 9, 66) * 5))); };
  // each face from inside, and from outside too where no other rock covers it
  const seen = [], face = (a, b, c, inn, turn, q) => { seen.push([a, b, c]); const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], col = paint(m, q), L = Math.hypot(...inn); kit.tri(a, b, c, turn, col, { layer: 'rock' }); let n = 0; for (const s of [1.5, 3, 5.5]) if (kit.occ.hit(m[0] - inn[0] / L * s, m[1] - inn[1] / L * s, m[2] - inn[2] / L * s)) n++; if (n < 3) kit.tri(a, b, c, typeof turn === 'number' ? -turn : [-turn[0], -turn[1], -turn[2]], shade(col, 0.92), { layer: 'rock' }); };
  const back = [];
  for (const c of N.cells) {
    c.y = top(c.u, c.v) + (noise(c.i, c.j, 63) - 0.5) * (c.rim ? 1 : 3); if (!c.rim) continue;
    const e = 1.6; let nx = D(c.u + e, c.v) - D(c.u - e, c.v), nz = D(c.u, c.v + e) - D(c.u, c.v - e); const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L; const h = k => noise(c.i * 5 + k, c.j, 67), at = (off, y) => [c.u + nx * off, y, c.v + nz * off];
    c.n = [nx, nz]; c.rows = [at(0.2, 0.4)]; for (let k = 1; k < 4; k++) c.rows.push(at(([0, 0.3, 0.6, 0.4][k] + h(k) * [0, 0.5, 1.1, 1.2][k]) * (o.ghost && o.ghost(c.u, c.v) ? 0.3 : 1), fl + (c.y - fl) * (k / 4) + (h(k + 4) - 0.5) * 1.6)); c.rows.push([c.u, c.y, c.v]);
    c.low = [c.rows[0], at(0.6 + h(9) * 1.4, -9), at(0.4 + h(10) * 1.6, -19), at(0.4, -28)];
  }
  for (const f of N.faces) for (const t of split(f)) face(...t.map(c => [c.u, c.y, c.v]), [0, -1, 0], [0, -1, 0], 0.95);
  for (const { a, b, out } of N.edges) {
    if (o.open && o.open(...out)) continue; const inn = [-(a.n[0] + b.n[0]), 0, -(a.n[1] + b.n[1])], w = (a.v - b.v) * ((a.u + b.u) / 2 - out[0]) + (b.u - a.u) * ((a.v + b.v) / 2 - out[1]) > 0 ? 1 : -1;   // (which way round its corners go, seen from inside)
    const strip = (P, Q, t) => { for (let k = 0; k < P.length - 1; k++) if ((a.i + b.j + k) % 2) { face(P[k], Q[k], Q[k + 1], inn, t, 1); face(P[k], Q[k + 1], P[k + 1], inn, t, 1); } else { face(P[k], Q[k], P[k + 1], inn, t, 1); face(Q[k], Q[k + 1], P[k + 1], inn, t, 1); } };
    strip(a.rows, b.rows, w); const dp = deep(a) || deep(b); if (dp) strip(a.low, b.low, -w);
    const mx = (a.u + b.u) / 2, mz = (a.v + b.v) / 2, L = Math.hypot(b.u - a.u, b.v - a.v), nl = Math.hypot(inn[0], inn[2]), nx = -inn[0] / nl, nz = -inn[2] / nl, y0 = dp ? -28 : -1, y1 = Math.max(a.y, b.y) + 1, ry = Math.atan2(a.v - b.v, b.u - a.u);
    if (!(o.ghost && o.ghost(mx, mz))) kit.solid(mx + nx * 1.45, y0, mz + nz * 1.45, L + 0.5, y1 - y0, 2.4, { ry }); back.push([mx + nx * 2.4, (y0 + y1) / 2, mz + nz * 2.4, L / 2, (y1 - y0) / 2, 1.2, [Math.cos(ry), 0, Math.sin(ry), 0, 1, 0, -Math.sin(ry), 0, Math.cos(ry)]]);
  }
  for (const f of N.faces) { const y = Math.min(f[0].y, f[1].y, f[2].y, f[3].y), x = f[2].i * S, z = f[2].j * S; back.push([x, y + 3.4, z, S / 2, 1.4, S / 2, null]); if ((f[2].i + f[2].j) % 2 === 0) kit.solid(x, y, z, S * 1.45, 3, S * 1.45, { ry: 0.785 }); }
  for (const b of back) kit.occ.box(...b);   // for the soft shade in the corners
  N.seen = seen; return N;
}
const attic = (x, z) => 14.6 - 0.35 * Math.max(0, vault(x, z) + 2.5) ** 2 + (noise(x / 7, z / 7, 78) - 0.4) * 5;   // the ceiling of the hidden room
// ---- a piece of cliff ----
// The same net, standing up: u along it, v up, and depth(u, v) out of the rock. D: where it is (under 0).
function cliff(kit, at, box, D, depth, out) {
  const S = 4.2, N = net(S, ...box, D); for (const c of N.cells) c.p = at(c.u, c.v, depth(c.u, c.v) + (noise(c.i, c.j, 71) - 0.5) * (c.rim ? 0.8 : 2.6));
  for (const f of N.faces) for (const t of split(f)) { const [a, b, c] = t.map(q => q.p), m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; kit.tri(a, b, c, out, shade(pick2(ROCK, m), facet(...m) * (0.84 + 0.16 * smooth(1, 9, m[1])) * 1.06), { layer: 'rock' }); }
}
const pick2 = (list, p) => list[Math.floor(noise(Math.round(p[0] / 4), Math.round(p[1] / 5 + p[2] / 4), 72) * list.length) % list.length];
// ---- a cut stone ----
// The outline P ([u, v] on its front) from w0 to w1 deep, with its front edges bevelled. at(u, v, w): where that is.
function stone(kit, at, P, w0, w1, color, bevel = 0.35) {
  const n = P.length, cu = P.reduce((s, p) => s + p[0], 0) / n, cv = P.reduce((s, p) => s + p[1], 0) / n, In = P.map(([u, v]) => { const L = Math.hypot(cu - u, cv - v) || 1; return [u + (cu - u) / L * bevel * 1.35, v + (cv - v) / L * bevel * 1.35]; }), O = at(cu, cv, (w0 + w1) / 2), out = a => [a[0] - O[0], a[1] - O[1], a[2] - O[2]], wb = w1 - bevel;
  const q = (a, b, c, d, k) => { const m = out([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]); kit.tri(a, b, c, m, shade(color, k)); kit.tri(a, c, d, m, shade(color, k)); };
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = In[(i + 1) % n], d = In[i]; q(at(...a, w0), at(...b, w0), at(...b, wb), at(...a, wb), 0.93); q(at(...a, wb), at(...b, wb), at(...c, w1), at(...d, w1), 1.12); if (i > 0 && i < n - 1) { kit.tri(at(...In[0], w1), at(...In[i], w1), at(...In[i + 1], w1), out(at(cu, cv, w1 + 1)), color); kit.tri(at(...P[0], w0), at(...P[i], w0), at(...P[i + 1], w0), out(at(cu, cv, w0 - 1)), shade(color, 0.9)); } }
}
// ---- a vine ----
// A thin stem that hangs from (x, y, z) and leaves in pairs down its sides. It sways more the further down.
export function vine(kit, x, y, z, len, r, o = {}) {
  const n = Math.max(2, Math.round(len / 1.05)), P = [], g = o.colors || ['#5fae3f', '#4d9a3a', '#78c24c'], a0 = r() * 6.28; let px = x, pz = z; for (let i = 0; i <= n; i++) { P.push([px, y - len * i / n, pz]); px += (r() - 0.5) * 0.34; pz += (r() - 0.5) * 0.2; }
  const sway = i => 0.24 * (i / n) ** 1.6;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1], w = 0.11 - 0.05 * i / n, s0 = sway(i), s1 = sway(i + 1); for (const [ux, uz] of [[1, 0], [0, 1]]) kit.quad([b[0] - ux * w, b[1], b[2] - uz * w], [b[0] + ux * w, b[1], b[2] + uz * w], [a[0] + ux * w, a[1], a[2] + uz * w], [a[0] - ux * w, a[1], a[2] - uz * w], '#4b7a34', { both: true, layer: 'detail', sways: [s1, s1, s0, s0] });
    for (const e of [-1, 1]) { const t = a0 + i * 1.1 + (e > 0 ? 0 : 2.7 + r() * 0.6), L = (0.62 + r() * 0.42) * (1 - 0.3 * i / n), c = Math.cos(t), s = Math.sin(t), m = 0.5 + r() * 0.3, y0 = a[1] - r() * 0.5, col = shade(pick(r, g), 0.86 + r() * 0.26), k = [s1, s1, s1, s1]; kit.quad([a[0], y0, a[2]], [a[0] + c * L * 0.55 - s * L * 0.42, y0 - L * m * 0.45, a[2] + s * L * 0.55 + c * L * 0.42], [a[0] + c * L * 1.05, y0 - L * m, a[2] + s * L * 1.05], [a[0] + c * L * 0.55 + s * L * 0.42, y0 - L * m * 0.45, a[2] + s * L * 0.55 - c * L * 0.42], col, { both: true, layer: 'detail', sways: k }); }
  }
}

// The trail: it follows the slope around the mountain and climbs one stud for every four. Its two halves (up to the
// waterfall, and from there to the top) each get the steepness that brings them out at the right height.
function makeTrail() {
  const contour = (th, y) => { for (let r = 122; r > 24.5; r -= 1) if (field(MT.x + Math.cos(th) * r, MT.z + Math.sin(th) * r) >= y + 3) return r; return 24.5; };
  const fallA = Math.atan2(FA.uz, FA.ux) + Math.PI * 2, go = (th, y, r, slope, endA, endY) => {
    const P = []; for (let i = 0; i < 1200; i++) { P.push([MT.x + Math.cos(th) * r, y, MT.z + Math.sin(th) * r, th, r]); if (endA ? th >= endA : y >= endY) break; const want = contour(th + 0.12, y); r += Math.max(-1.1, Math.min(0.9, (want - r) * 0.2)); th += 2 / r; y += 2 * slope; } return P;
  };
  let s = 0.25, A; for (let i = 0; i < 9; i++) { A = go(1.62, 2, 112, s, fallA, 0); s *= (FA.y1 + 3 - 2) / (A[A.length - 1][1] - 2); }
  const e = A[A.length - 1], B = go(e[3], e[1], e[4], 0.262, 0, MT.top - 0.2);
  for (let i = 0, z = B[B.length - 1], th = z[3], q = z[4]; q > 17; i++) { q -= 1.2; th += 1.5 / q; B.push([MT.x + Math.cos(th) * q, MT.top - 0.1, MT.z + Math.sin(th) * q, th, q]); }   // the last steps turn in onto the summit
  return A.concat(B.slice(1));
}
function rectDist(c, x, z) { const dx = x - c.x, dz = z - c.z, a = Math.cos(c.ry), b = Math.sin(c.ry), u = Math.abs(a * dx - b * dz) - c.w / 2, v = Math.abs(b * dx + a * dz) - c.d / 2; return Math.hypot(Math.max(0, u), Math.max(0, v)); }

export function buildMountain(kit, land) {
  const r = rng(1777), trail = makeTrail(), cols = [], grid = new Map(), key = (i, j) => i * 1000 + j;
  const add = (x, z, w, fine) => { const h0 = field(x, z, true); if (h0 < 5) return; const c = { x, z, w: w * (0.86 + r() * 0.34), d: w * (0.82 + r() * 0.32), ry: r() * 1.57, h: Math.round(h0 / 7) * 7 + r() * 5, bot: 0, fine }; cols.push(c); const k = key(Math.floor(x / 20), Math.floor(z / 20)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); };
  for (let x = -166; x < 142; x += 11.5) for (let z = -322; z < -92; z += 11.5) add(x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, 18, false);
  for (let x = -80; x < 40; x += 8.5) for (let z = -268; z < -148; z += 8.5) if (Math.hypot(x - MT.x, z - MT.z) < 60) add(x + (r() - 0.5) * 4, z + (r() - 0.5) * 4, 12.5, true);
  for (let i = 0; i < 9; i++) { const a = i * 0.785, R = i < 8 ? 11.5 : 0; cols.push({ x: MT.x + Math.cos(a) * R, z: MT.z + Math.sin(a) * R, w: 12, d: 11, ry: r() * 1.5, h: MT.top - 2.4, bot: 44, over: true, fine: true, core: true }); }
  const near = (x, z, R) => { const L = []; for (let i = Math.floor((x - R) / 20); i <= Math.floor((x + R) / 20); i++) for (let j = Math.floor((z - R) / 20); j <= Math.floor((z + R) / 20); j++) { const g = grid.get(key(i, j)); if (g) for (const c of g) if (Math.hypot(c.x - x, c.z - z) < R) L.push(c); } return L; };
  // cut away what stands in the trail's way, and fill up under it
  for (const p of trail) for (const c of near(p[0], p[2], 22)) {
    const d = rectDist(c, p[0], p[2]); if (d > 5.6) continue; const y = p[1] - 1.3;
    if (c.h > y) { c.h = c.cut === undefined ? y : Math.min(c.h, y); c.cut = Math.min(c.cut ?? 1e9, y); } else if (d < 1 && y - c.h < 13 && (c.cut === undefined || c.cut > y)) { c.h = y; c.cut = y; }
  }
  // the summit, the tarn with its stream, the pool half way down, and the cave
  for (let i = cols.length - 1; i >= 0; i--) {
    const c = cols[i], R = Math.hypot(c.x - MT.x, c.z - MT.z), [a, s] = alongFall(c.x, c.z);
    if (c.core) continue; if (R < 21) c.h = Math.min(c.h, MT.top - 2.2);
    if (Math.abs(s) < 15 && a > 24 && a < FA.lip - 8) { if (Math.hypot(a - FA.tarn, s) < 17 || Math.abs(s) < 12) { c.h = Math.min(c.h, FA.y1 - 3.5); c.wet = true; } }
    else if (Math.abs(s) < 16 && a >= FA.lip - 8 && a < FA.lip2 - 9) { c.h = FA.y2 - 3; c.wet = true; } else if (s > -17 && s < 13 && a >= FA.lip2 - 9) { cols.splice(i, 1); continue; }
    // out of the cave: a column that only leans into it moves over, one that stands in it starts above the ceiling
    for (let k = 0; k < 4; k++) {
      let low = 1e9, px = 0, pz = 0, up = 0; const ca = Math.cos(c.ry), sa = Math.sin(c.ry); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const u = i / 3 * (c.w * 0.54 + 0.6), v = j / 3 * (c.d * 0.54 + 0.6), x = c.x + ca * u + sa * v, z = c.z - sa * u + ca * v, a = hall(x, z), b = vault(x, z), q = Math.min(a, b); if (q < low) { low = q; px = x; pz = z; } if (a < 3) up = Math.max(up, roof(x, z)); if (b < 3) up = Math.max(up, attic(x, z)); }
      if (low > 2.4) break; const D = (x, z) => Math.min(hall(x, z), vault(x, z)), gx = D(px + 1, pz) - D(px - 1, pz), gz = D(px, pz + 1) - D(px, pz - 1), L = Math.hypot(gx, gz) || 1;
      if (k < 3 && low > -3.5) { c.x += gx / L * (2.6 - low); c.z += gz / L * (2.6 - low); continue; }
      c.bot = up + 2.6; c.over = true; if (c.h < c.bot + 5) c.h = c.bot + 5 + r() * 4;
      const s = (Math.abs(sa) * c.w + Math.abs(ca) * c.d) / 2; if (Math.abs(c.x - ARCH.x) < 24 && c.z > -126) c.z = Math.min(c.z, -104.6 - s);   // over the way in: level with the cliff
      break;
    }
  }
  for (const c of cols) if (!c.over && c.z < -208 && c.z > -230 && Math.abs(c.x - 11.5) < 22) { const e = (Math.abs(Math.cos(c.ry)) * c.w + Math.abs(Math.sin(c.ry)) * c.d) / 2 + 1.4; c.x = c.x > 11.5 ? Math.max(c.x, 21.4 + e) : Math.min(c.x, 1.6 - e); }   // (beside the tunnel into the hidden room)
  // where that left room to fall in between the columns, or between them and the cave: narrow ones
  const D = (x, z) => Math.min(hall(x, z), vault(x, z), Math.max(1.6 - x, x - 21.4, -228 - z, z + 209)), under = c => { let lo = 99, up = 0; const ca = Math.cos(c.ry), sa = Math.sin(c.ry); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const u = i * c.w * 0.26, v = j * c.d * 0.26, x = c.x + ca * u + sa * v, z = c.z - sa * u + ca * v; if (hall(x, z) < 3) { up = Math.max(up, roof(x, z)); lo = Math.min(lo, roof(x, z)); } if (vault(x, z) < 3) { up = Math.max(up, attic(x, z)); lo = Math.min(lo, attic(x, z)); } } return [lo, up]; };   // (the ceiling below a column)
  { const e = rng(31), add = c => { cols.push(c); const k = key(Math.floor(c.x / 20), Math.floor(c.z / 20)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }; for (const [w, step] of [[7.4, 1.7], [5, 1.7], [3.4, 1]]) for (let x = -92; x < 66; x += step) for (let z = -276; z < -100; z += step) {
    const [al, s] = alongFall(x, z), h = field(x, z, true), d0 = D(x, z), top = d0 < 2.4; if (h < 13 || d0 > 24 ||  Math.hypot(x - MT.x, z - MT.z) < 17 || (Math.abs(s) < 20 && al > 84) || (Math.abs(x - ARCH.x) < 24 && z > -117) || near(x, z, 24).some(c => (top || !c.over) && rectDist(c, x, z) < 0.75)) continue;
    if (top) { const c = { x, z, w, d: w * (0.95 + e() * 0.2), ry: e() * 1.57, fine: true, fill: true, over: true }; c.bot = under(c)[1] + 2.6; c.h = Math.max(c.bot + 5, Math.round(h / 7) * 7 - e() * 5); for (const p of trail) if (p[1] - 1.3 < c.h && p[1] > c.bot && rectDist(c, p[0], p[2]) < 5.6) { c.h = p[1] - 1.3; c.cut = c.h; } add(c); continue; }
    const c = { x, z, w: w * (0.95 + e() * 0.2), d: w * (0.95 + e() * 0.2), ry: e() * 1.57, bot: 0, fine: true, fill: true }, ca = Math.cos(c.ry), sa = Math.sin(c.ry); for (let k = 0; k < 9; k++) {   // (its sides stay behind the skin of the cave)
      let low = 9, u = 0, v = 0; for (let i = 0; i < 16; i++) { const t = i % 4 / 2 - 1, n = i >> 2, a = (n === 0 ? t : n === 1 ? 1 : n === 2 ? -t : -1) * (c.w / 2 + 0.2), b = (n === 0 ? -1 : n === 1 ? t : n === 2 ? 1 : -t) * (c.d / 2 + 0.2), dx = ca * a + sa * b, dz = ca * b - sa * a, q = D(c.x + dx, c.z + dz); if (q < low) { low = q; u = dx; v = dz; } }
      if (low > 2.1) { c.ok = true; break; } const L = Math.hypot(u, v); c.x -= u / L * (2.3 - low) * 0.8; c.z -= v / L * (2.3 - low) * 0.8;
    }
    if (!c.ok || rectDist(c, x, z) > 0.3) continue; c.h = Math.round(h / 7) * 7 - e() * 5; for (const p of trail) if (p[1] - 1.3 < c.h && rectDist(c, p[0], p[2]) < 5.6) { c.h = p[1] - 1.3; c.cut = c.h; } if (Math.abs(s) < 16 && al > 24 && al < FA.lip2) { c.h = Math.min(c.h, al < FA.lip - 8 ? FA.y1 - 3.5 : FA.y2 - 3); c.wet = true; } if (c.h < 9) continue; add(c);
    }
    for (const [x, z, w, h] of [[62.4, -194.2, 5.6, 44.4], [61.6, -197.8, 7, 42.8], [65.4, -187.8, 4.4, 44.9], [-153.8, -244.2, 6, 21.6], [106.4, -203.4, 4.4, 9.6]]) add({ x, z, w, d: w, ry: 0.4, h, bot: 0, fine: true, fill: true });   // four holes further out
  }
  // the ground under it all
  for (let x = -166; x < 146; x += 4) for (let z = -338; z < -92; z += 4) {
    const c = caveDist(x, z), f = field(x, z); if (c.d < 9 && z < -106) { if (c.dev < 9 && land.waterAt(x, z) !== null) continue; const gap = x > CAVE.gap[0] && x < CAVE.gap[1] && c.cor > 3 && c.room > 3 && c.cav < 9; land.paint(x, z, gap ? -26 : CAVE.floor, gap ? '#3a2f4a' : pick(r, ['#8a7a72', '#83736c', '#918178'])); } else if (f > 9 && land.ground(x, z) > -4 && land.ground(x, z) < 9 && land.waterAt(x, z) === null) land.paint(x, z, 1, '#7d6a58');
  }
  // the columns themselves
  // Where people get close, a block of it is a pile of layers, some standing out a little, each with a tone of its own.
  const lr = rng(47), bare = (c, y, t) => { const a = Math.cos(c.ry), b = Math.sin(c.ry), L = near(c.x, c.z, 24); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = u * (c.w / 2 + 2), q = v * (c.d / 2 + 2), x = c.x + a * p + b * q, z = c.z - b * p + a * q; if (caveDist(x, z).d > 2 && !L.some(o => o !== c && o.h > y + t * 0.7 && o.bot < y + t * 0.5 && rectDist(o, x, z) < 1)) return true; } return false; };
  const close = (c, y, t) => y < 27 || y < 62 && c.z > -172 || trail.some(p => Math.abs(p[0] - c.x) < 17 && Math.abs(p[2] - c.z) < 17 && p[1] > y - 9 && p[1] < y + t + 5);
  const pile = (x, y, z, w, t, d, col, o) => { let a = 0, n = Math.floor(lr() * 2); while (a < t - 0.01) { let h = 2.6 + lr() * (n % 2 ? 2.4 : 5.4); if (t - a - h < 2.4) h = t - a; const s = (n % 2 ? 0.12 : 0.5) + lr() * 0.3, end = a + h > t - 0.02, tone = blend(shade(col, 0.93 + lr() * 0.13), n % 2 ? '#d9a878' : '#5d4335', n % 2 ? 0.2 : 0.05); kit.box(x + (lr() - 0.5) * 0.24, y + a, z + (lr() - 0.5) * 0.24, w - s, h, d - s, tone, { ...o, top: end ? o.top : shade(tone, 1.16), studs: end ? 'top' : 'none', grad: 0.94, bottom: a > 0 || o.bottom }); a += h; n++; } };
  const main = r, fr = rng(33); for (const c of cols) {
    const r = c.fill ? fr : main; let low = c.h; for (const q of near(c.x, c.z, 21)) if (q !== c) low = Math.min(low, q.over ? 0 : q.h);
    if (field(c.x, c.z) < 34 || caveDist(c.x, c.z).d < 24) low = 0; low = Math.max(c.bot, low - 9); if (c.over) low = c.bot;
    const gn = noise(c.x / 34, c.z / 34, 55), pal = c.h > 128 && gn < 0.62 ? HIGH : gn > 0.64 || c.fine && r() < 0.12 ? SLATE : ROCK, snowy = smooth(138, 168, c.h + r() * 12); let y = low, i = 0;
    while (y < c.h - 0.01) {
      let t = Math.min(c.h - y, 13 + r() * 13); if (c.h - y - t < 6) t = c.h - y; const top = y + t > c.h - 0.02, k = 1 - i * 0.02 + (r() - 0.5) * 0.12, col = blend(pick(r, pal), '#5a4438', y < 14 ? 0.16 : 0);
      const m = c.fill ? 0.15 : 1, px = c.x + (r() - 0.5) * 1.6 * m, pz = c.z + (r() - 0.5) * 1.6 * m, ry = c.ry + (r() - 0.5) * 0.3 * m, y0 = i ? y : c.bot, o = { ry, solid: false, top: top && snowy > 0.5 ? SNOW : shade(col, 1.1), j: 0.06, grad: 0.9, bottom: i > 0 || c.over, seg: 20 }; if (t > 5 && close(c, y, t) && bare(c, y, t)) { pile(px, y, pz, c.w * k, t, c.d * k, col, o); } else kit.box(px, y, pz, c.w * k, t, c.d * k, col, o); kit.solid(px, y0, pz, c.w * k, y + t - y0, c.d * k, { ry }); y += t; i++;
    }
    if (c.over && !c.core) { const lo = Math.max(14.5, under(c)[0] + 1); if (lo < c.bot) kit.solid(c.x, lo, c.z, c.w, c.bot - lo + 0.1, c.d, { ry: c.ry, cam: false }); }   // (no room to stand between it and the ceiling)
    if (c.wet || c.over && c.h < c.bot + 9) continue;
    if (snowy > 0.5) { kit.slab(c.x, c.h - 0.2, c.z, c.w * 0.96, (1.5 + r() * 1.6) * (c.cut === undefined ? 1 : 0.36), c.d * 0.96, SNOW, { ry: c.ry, taper: 0.84, cut: 0.2, studs: 'none' }); continue; }   // (thin next to the trail)
    if (c.cut !== undefined || c.fill) continue;
    const g = blend(pick(r, GRASS), '#8f9a6a', smooth(60, 140, c.h) * 0.45);   // a ledge of grass that hangs over the edge
    if (c.h < 134 && r() < 0.74) {
      const w = c.w + 1.8, d = c.d + 1.8, a = Math.cos(c.ry), b = Math.sin(c.ry); kit.box(c.x, c.h, c.z, w, 1.5, d, shade(g, 0.86), { ry: c.ry, top: g, bottom: true });
      for (let e = 0; e < 9; e++) { const side = Math.floor(r() * 4), u = (r() - 0.5) * (side < 2 ? w : d) * 0.9, v = side % 2 ? 1 : -1, lx = side < 2 ? u : v * (w / 2 - 0.3), lz = side < 2 ? v * (d / 2 - 0.3) : u, L = 1 + r() * 2.6; kit.box(c.x + a * lx + b * lz, c.h - L, c.z - b * lx + a * lz, side < 2 ? 1.5 + r() * 1.6 : 0.8, L + 0.4, side < 2 ? 0.8 : 1.5 + r() * 1.6, shade(g, 0.78 + r() * 0.16), { ry: c.ry, layer: 'detail', studs: 'none', bottom: true }); }
      const t = near(c.x, c.z, 13).some(q => q !== c && q.h > c.h + 7) ? 0.4 + r() * 0.6 : r(); if (t < 0.34) T.pine(kit, c.x, c.h + 1.5, c.z, 0.34 + r() * 0.24, { snow: smooth(70, 130, c.h) }); else if (t < 0.5) T.bush(kit, c.x + (r() - 0.5) * 6, c.h + 1.5, c.z + (r() - 0.5) * 6, 0.9); else if (t < 0.62) T.rock(kit, c.x, c.h + 1.5, c.z, 0.9);
    }
  }
  // slate spires standing out of the slopes
  for (let k = 0, n = 0; k < 400 && n < 22; k++) {
    const a = r() * 6.28, R = 50 + r() * 78, x = MT.x + Math.cos(a) * R, z = MT.z + Math.sin(a) * R, h = field(x, z), [al, s] = alongFall(x, z); if (h < 8 || h > 95 || caveDist(x, z).d < 16 || (Math.abs(s) < 21 && al > 20) || trail.some(p => Math.hypot(p[0] - x, p[2] - z) < 15)) continue; n++;
    for (let i = 0, m = 2 + Math.floor(r() * 2); i < m; i++) { const w = 4.5 + r() * 3.5, H = 20 + r() * 26, b = r() * 6.28; kit.box(x + Math.cos(b) * i * 4.5, h - 8, z + Math.sin(b) * i * 4.5, w, H * (1 - i * 0.24), w * (0.8 + r() * 0.3), pick(r, SLATE), { ry: r() * 1.5, rx: (r() - 0.5) * 0.24, rz: (r() - 0.5) * 0.24, top: '#b9c1cb', solid: true }); }
  }
  for (const [a, b, w] of [[84, 17, 11], [94, 19, 11], [103, 21, 10]]) { const [x, z] = F(a, b), h = 34 + r() * 8, c = pick(r, ROCK), ry = r(); pile(x, 0, z, w, h, w, c, { ry, solid: false, top: GRASS[0], j: 0.06, seg: 20 }); kit.solid(x, 0, z, w, h, w, { ry }); }
  buildTrail(kit, trail, r); const fallW = 11, cave = inside(kit);
  // ---- the summit: a round stone floor inside a ring of pillars, with the bell in the middle ----
  const S = { x: MT.x, y: MT.top, z: MT.z }, stone = ['#c9ccd3', '#b9bdc6', '#d6d9de'];
  kit.slab(S.x, S.y - 3, S.z, 37, 3, 37, '#a9aeb8', { cut: 0.29, taper: 1, top: '#c3c7cf' }); kit.slab(S.x, S.y, S.z, 21, 0.5, 21, '#d6d9de', { cut: 0.29, taper: 0.98, top: '#e2e4e9', studs: 'none' });
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; kit.box(S.x + Math.cos(a) * 14.4, S.y, S.z + Math.sin(a) * 14.4, 3.3, 0.14, 1.2, '#8b7bd1', { ry: -a, studs: 'none', solid: false, layer: 'detail', emit: 0.05, night: 0.3 }); }
  for (let i = 0; i < 10; i++) {
    const a = (i + 0.5) / 10 * 6.28, x = S.x + Math.cos(a) * 16, z = S.z + Math.sin(a) * 16, broken = i === 3 || i === 7, h = broken ? 5 + r() * 2 : 12.5, open = trail.some(p => p[1] > MT.top - 9 && Math.hypot(p[0] - x, p[2] - z) < 6.5); if (open) continue;
    kit.box(x, S.y, z, 3.4, 1, 3.4, pick(r, stone), { ry: -a, studs: 'none' }); kit.box(x, S.y + 1, z, 2.2, h, 2.2, pick(r, stone), { ry: -a, studs: 'none', rx: broken ? 0.03 : 0, solid: true }); if (!broken) { kit.box(x, S.y + 1 + h, z, 3.2, 1, 3.2, pick(r, stone), { ry: -a, studs: 'none' }); kit.slab(x, S.y + 2 + h, z, 3, 0.7, 3, SNOW, { ry: -a, studs: 'none', solid: false }); } else kit.box(x + Math.cos(a) * 1.5, S.y, z + Math.sin(a) * 4, 2.1, 1.9, 4.4, pick(r, stone), { ry: -a + 0.8, studs: 'none' });
  }
  for (const s of [-1, 1]) { kit.box(S.x + s * 5.2, S.y + 0.5, S.z, 3, 1.4, 4, '#aeb3bd', { studs: 'none' }); kit.box(S.x + s * 5.2, S.y + 1.9, S.z, 1.9, 9.6, 2.2, '#c9ccd3', { studs: 'none' }); kit.box(S.x + s * 5.2, S.y + 11.5, S.z, 2.6, 1, 3, '#aeb3bd', { studs: 'none' }); T.lantern(kit, S.x + s * 7.6, S.y + 0.5, S.z + 3, { r: 40, glow: 7 }); }
  kit.box(S.x, S.y + 12.5, S.z, 15, 1.8, 3.4, '#c9ccd3', { studs: 'none' }); kit.box(S.x, S.y + 14.3, S.z, 11, 1.1, 2.6, '#aeb3bd', { studs: 'none' }); kit.slab(S.x, S.y + 15.3, S.z, 9, 0.8, 2.4, SNOW, { studs: 'none', solid: false });
  // ---- the way in: a stone arch with torches ----
  const [mx, mz] = CAVE.mouth;
  gateway(kit);

  const spots = {
    summit: S, trail, tarn: [...F(FA.tarn), FA.y1], cave: CAVE, base: F(112), dev: F(80), F, ...cave,
    free: (x, z, R) => field(x, z) < 1 && Math.hypot(x - MT.x, z - MT.z) > 40 && field(x + R, z) < 3 && field(x - R, z) < 3 && field(x, z + R) < 3 && field(x, z - R) < 3 && Math.hypot(x - 46, z + 122) > 27 + R && Math.hypot(x - mx, z - mz) > 15 + R && Math.hypot(x + 24, z + 92) > 15 + R,
    water(w) {
      const [tx, tz] = F(FA.tarn), [px, pz] = F(FA.mid + 3), a = Math.atan2(FA.uz, FA.ux);
      w.pool(tx, FA.y1, tz, 11); w.pool(px, FA.y2, pz, 12);
      w.fall([[...at(F(FA.tarn + 8), FA.y1 + 0.02)], [...at(F(FA.lip - 1), FA.y1 - 0.4)], [...at(F(FA.lip + 2), FA.y1 - 5)], [...at(F(FA.lip + 3.6), FA.y1 - 22)], [...at(F(FA.lip + 4.4), FA.y2)]], fallW);
      w.fall([[...at(F(FA.mid + 9), FA.y2 + 0.02)], [...at(F(FA.lip2 - 0.6), FA.y2 - 0.4)], [...at(F(FA.lip2 + 2.2), FA.y2 - 5)], [...at(F(FA.lip2 + 3.6), FA.y2 - 20)], [...at(F(FA.lip2 + 4.4), POOL)]], fallW + 3); void a;
    },
  };
  // stones around the tarn and the pool, and a lip of rock on both sides of each fall
  for (const [R, y, rad] of [[FA.tarn, FA.y1, 12.5], [FA.mid + 3, FA.y2, 13]]) { const [cx, cz] = F(R); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.28, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad, [al, s] = alongFall(x, z); if (Math.abs(s) < 6.6 && al > R) continue; kit.slab(x, y - 4, z, 4.5 + r() * 3, 4.6 + r() * 1.6, 4.5 + r() * 2.5, pick(r, SLATE), { ry: r() * 3, taper: 0.8, top: r() < 0.4 ? GRASS[0] : '#aab2bd' }); } }
  for (const s of [-1, 1]) for (const [R, y] of [[FA.lip - 2, FA.y1], [FA.lip2 - 2, FA.y2]]) { const [x, z] = F(R, s * 9.5); kit.box(x, y - 14, z, 6, 17.5 + r() * 2, 7, pick(r, SLATE), { ry: r(), top: '#aab2bd' }); }
  return spots;
}
const at = ([x, z], y) => [x, y, z];

// Everything the cave is made of. What comes back: hang(x, z) is the point of the ceiling nearest to there, and
// side(x, y, z, dx, dz) where you meet the wall when you go that way.
function inside(kit) {
  const N = skin(kit, [-70, 60, -256, -98], hall, roof, { open: (x, z) => z > MOUTH && Math.abs(x - ARCH.x) < 8.2 || shapes(x, z).al > BACK && Math.abs(shapes(x, z).sd) < 8.7, ghost: (x, z) => z < -205 && x > 1.5 && x < 22.5, cool: (x, z) => shapes(x, z).dev < 2 ? 0.42 : -0.25 + 0.42 * smooth(-138, -168, z) });
  skin(kit, [-6, 30, -254, -212], vault, attic, { ghost: (x, z) => z > -228 && x > 2.6 && x < 21.4, cool: () => 0.1 });
  // what hangs from the ceiling (never lower than you can jump), and what grew under it along the walls
  const r = rng(909), rock = []; let n = 0; for (const c of N.cells.filter(c => !c.rim).sort((a, b) => noise(a.i, a.j, 81) - noise(b.i, b.j, 81))) { const room = c.y - 14.5; if (n >= 26 || room < 6 || rock.some(q => Math.hypot(q[0] - c.u, q[1] - c.v) < 8) || [[-4, -176], [-40, -190], [12, -196]].some(([a, b]) => Math.hypot(a - c.u, b - c.v) < 7)) continue; n++; rock.push([c.u, c.v]); spikes(kit, r, c.u, c.y + 0.4, c.v, 0.7 + r() * 0.7 + room * 0.03, Math.min(room, 2.6 + r() * 3 + room * 0.35), 0, 3 + Math.floor(r() * 3)); }
  for (const [x, z, s, L] of [[-60.5, -186, 1.3, 5], [-52, -207, 1.1, 3.6], [-45, -159.6, 1.2, 4.2], [30.4, -180, 1.3, 5.4], [22, -205.5, 1.2, 4], [-2, -215.4, 1, 3.4], [1.6, -243, 0.9, 2.6], [22.4, -243, 0.8, 2.2]]) spikes(kit, r, x, CAVE.floor, z, s, L, 1, 4);
  return {
    hang(x, z) { let b = null, d = 1e9; for (const c of N.cells) if (!c.rim) { const q = Math.hypot(c.u - x, c.v - z); if (q < d) { d = q; b = c; } } return [b.u, b.y, b.v]; },
    side(x, y, z, dx, dz) {
      let t = 60; for (const [a, b, c] of N.seen) {
        const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [-dz * f[1], dz * f[0] - dx * f[2], dx * f[1]], det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; if (Math.abs(det) < 1e-6) continue;
        const s = [x - a[0], y - a[1], z - a[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det, q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (dx * q[0] + dz * q[2]) / det, h = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det; if (u >= 0 && v >= 0 && u + v <= 1 && h > 0 && h < t) t = h;
      }
      return [x + dx * t, z + dz * t];
    },
  };
}
// The way in: an arch of cut stones in the cliff, with vines over it. And the rock around the opening behind the fall.
function gateway(kit) {
  const r = rng(4242), { x: X, y: Y, r: R, t: thick, k: K } = ARCH; for (const s of [-1, 1]) torch(kit, X + s * 8, 7.4, -104.2, Math.PI / 2, { p: 0.85 });
  const at = (u, v, w) => [X + u, v, w], z0 = -111.2, z1 = -104.2, ring = (a, q) => [Math.cos(a) * q, Y + Math.sin(a) * q * K];
  for (let i = 0; i < 9; i++) { const key = i === 4, a = i / 9 * Math.PI, b = (i + 1) / 9 * Math.PI, ri = key ? R - 0.45 : R, ro = R + thick + (key ? 1.1 : (r() - 0.5) * 0.5); stone(kit, at, [ring(a, ri), ring(a, ro), ring(b, ro), ring(b, ri)], z0, z1 + (key ? 0.7 : (r() - 0.5) * 0.5), key ? '#c3cad4' : shade(SLATE[i % 4], 1 + r() * 0.1)); }
  for (const s of [-1, 1]) {
    let y = 1; [[2.1, 6, 11.2, 0.7], [2.1, R, 9.9, 0], [2, R, 10.6, 0.15], [1.4, R, 9.8, 0]].forEach(([h, a, b, w], i) => { stone(kit, at, s > 0 ? [[a, y], [b, y], [b, y + h], [a, y + h]] : [[-b, y], [-a, y], [-a, y + h], [-b, y + h]], z0, z1 + w + (r() - 0.5) * 0.24, shade(SLATE[(i * 2 + (s > 0 ? 1 : 0)) % 4], i ? 1.02 : 0.94)); y += h; });
    kit.solid(X + s * 8.3, 0, (z0 + z1) / 2, 4.3, 19.5, z1 - z0 + 0.3); for (const [u, h] of [[5.6, 11.6], [4, 14.2]]) kit.solid(X + s * u, h, (z0 + z1) / 2, 1.8, 6, z1 - z0);
  }
  kit.solid(X, 15.8, (z0 + z1) / 2, 8, 5, z1 - z0);
  const hole = (x, y) => (y < Y ? Math.abs(x - X) : Math.hypot(x - X, (y - Y) / K)) - 8.2, side = x => smooth(9, 17, Math.abs(x - X));
  cliff(kit, (u, v, w) => [u, v, w], [-18, 30, -6, 28], (x, y) => Math.max(-hole(x, y), -13.5 - x, x - 25, -1.5 - y, y - 23.5), (x, y) => -107.6 + 2 * smooth(8, 11, Math.abs(x - X)) - 6 * side(x) + 1.6 * smooth(13, 21, y) * (1 - side(x)), [0, 0, 1]);
  for (const s of [-1, 1]) for (let u = 11.5; u < (s > 0 ? 17 : 21); u += 2.3) { const x = X + s * u, w = -107.7 + 2 * smooth(8, 11, u) - 6 * side(x); kit.solid(x, -1.5, (w - 119) / 2, 2.4, 25, w + 119); } kit.solid(X, 18, -112.2, 20, 5.5, 11);
  const L = [[-3.4, 20.6, -107.2, 12, 9, 0.12], [X - 0.4, 21.3, -107.6, 13.5, 10.4, -0.05], [19, 20.4, -107.4, 11.5, 9.4, -0.16]]; for (const [x, y, z, w, d, a] of L) {
    const g = GRASS[x === 19 ? 1 : 0], c = Math.cos(a), s = Math.sin(a); kit.slab(x, y - 2.2, z - 0.7, w - 1.2, 2.3, d - 1.2, shade(ROCK[2], 0.98), { ry: a, cut: 0.12, taper: 1.05, studs: 'none' }); kit.box(x, y, z, w, 1.5, d, shade(g, 0.86), { ry: a, top: g, bottom: true });
    for (let i = 0; i < 5; i++) { const u = (i - 2) * w * 0.2 + (r() - 0.5), h = 0.9 + r() * 1.9; kit.box(x + c * u + s * (d / 2 - 0.3), y - h, z - s * u + c * (d / 2 - 0.3), 1.4 + r() * 1.4, h + 0.4, 0.8, shade(g, 0.78 + r() * 0.16), { ry: a, layer: 'detail', studs: 'none', bottom: true }); }
  }
  T.pine(kit, 17.6, 21.9, -109.4, 0.4, {}); T.bush(kit, -4.4, 22.1, -108.6, 0.8);
  for (let i = 0; i < 15; i++) { const u = (i / 14 - 0.5) * 2, x = X + u * 11.4 + (r() - 0.5) * 0.9, b = L[x < 1.8 ? 0 : x > 14 ? 2 : 1], z = b[2] - Math.sin(b[5]) * (x - b[0]) + b[4] / 2 - 0.35 - r() * 0.5; vine(kit, x, b[1] + 0.3, z, Math.abs(u) > 0.62 ? 7 + r() * 5 : 4.4 + r() * 2.4, r); }
  // behind the fall: big rough blocks
  const [ux, uz] = [FA.ux, FA.uz], ry = Math.atan2(ux, uz);
  cliff(kit, (u, v, w) => { const [x, z] = F(w, u); return [x, v, z]; }, [-22, 20, -8, 30], (s, y) => Math.max(8.4 - (y < 7 ? Math.abs(s) : Math.hypot(s, (y - 7) * 1.1)), -18.5 - s, s - 15, -3 - y, y - 24), (s, y) => 88.8 + 1.4 * smooth(14, 22, y) - 3 * smooth(11, 18, Math.abs(s)), [ux, 0, uz]);
  for (const s of [-1, 1]) for (const [a, y, w, h, d] of [[10.4, -4, 7.4, 9, 7], [9.9, 4.4, 6.4, 6.6, 6.2], [9.2, 10.4, 6, 5.6, 5.8]]) { const [x, z] = F(90.6 + r(), s * a); kit.slab(x, y, z, w, h, d, shade(pick(r, r() < 0.4 ? SLATE : ROCK), 1.05), { ry: ry + (r() - 0.5) * 0.5, cut: 0.2, taper: 0.88, studs: 'none' }); }
  for (const [s, y, w] of [[-4.4, 14.6, 8.6], [4, 15, 8.8]]) { const [x, z] = F(90.6, s); kit.slab(x, y, z, w, 5.4, 6.4, pick(r, ROCK), { ry: ry + (r() - 0.5) * 0.3, cut: 0.2, taper: 0.92, studs: 'none', rz: (r() - 0.5) * 0.12, solid: true }); }
  for (const [a, s, w, h] of [[80.6, 5.8, 9.4, 4.4], [78, -3.6, 10, 3.6], [71.4, 2.6, 9.4, 4], [85.6, 0.6, 10.6, 3.2]]) { const [x, z] = F(a, s); let y = 14; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) y = Math.max(y, roof(x + i * w * 0.24, z + j * w * 0.24) + 1.1); kit.slab(x, y, z, w, h, w * 0.86, pick(r, ROCK), { ry: r() * 1.5, cut: 0.2, taper: 0.84, top: a > 81 ? '#b48a66' : GRASS[1] }); }   // (over the cave behind it)
  for (const s of [-17.4, -15, -12.6, 11.5, 13.9]) { const w = 88.4 - 3 * smooth(11, 18, Math.abs(s)), [x, z] = F((w + 78) / 2, s); kit.solid(x, -2, z, 2.5, 25, w - 78, { ry }); }
}

function buildTrail(kit, trail, r) {
  kit.box(-31.6, 169.6, -192.2, 4.6, 3.2, 4.2, shade(ROCK[1], 1.02), { ry: 0.5, j: 0.06 });   // (the hole under the last bridge)
  const wood = ['#b78350', '#a87546', '#c08d5a'], stone = ['#c5ab84', '#b99f79', '#cfb68f']; let last = [null, null], n = 0, acc = 0, lamp = 0;
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i], q = trail[i - 1]; acc += Math.hypot(p[0] - q[0], p[2] - q[2]); if (acc < 4 && i < trail.length - 1) continue; acc = 0; n++;
    const e = trail[Math.min(trail.length - 1, i + 1)], dx = e[0] - q[0], dz = e[2] - q[2], ry = Math.atan2(dx, dz), out = [Math.cos(p[3]), Math.sin(p[3])], gap = p[1] - field(p[0], p[2]), [al, s] = alongFall(p[0], p[2]), bridge = gap > 14 || (Math.abs(s) < 14 && al > 20 && al < 75);
    if (bridge) { for (let k = -1; k <= 1; k++) kit.box(p[0] + dx / 4 * k * 0.72, p[1] - 0.5, p[2] + dz / 4 * k * 0.72, 8.4, 0.5, 1.36, pick(r, wood), { ry, studs: 'none', solid: false, bottom: true }); kit.solid(p[0], p[1] - 0.5, p[2], 8.4, 0.5, 5, { ry, cam: false }); for (const sd of [-1, 1]) kit.box(p[0] + out[0] * sd * 3.6, p[1] - 1.1, p[2] + out[1] * sd * 3.6, 0.6, 0.6, 5.2, '#7a5230', { ry, studs: 'none', solid: false, bottom: true }); }
    else { kit.box(p[0], p[1] - 0.8, p[2], 9.6 + r(), 0.8, 5.4, pick(r, stone), { ry: ry + (r() - 0.5) * 0.08, bottom: true }); kit.box(p[0], p[1] - 0.8 - Math.min(9, Math.max(3.5, gap + 2)), p[2], 8.8, Math.min(9, Math.max(3.5, gap + 2)), 5.2, pick(r, ROCK), { ry: ry + (r() - 0.5) * 0.1, bottom: true }); }
    // posts and rope on the side with the drop (on both sides of a bridge), a lantern now and then
    if (n % 2 === 0) for (const sd of bridge ? [1, -1] : [1]) {
      const k = sd > 0 ? 0 : 1, x = p[0] + out[0] * sd * 4.3, z = p[2] + out[1] * sd * 4.3; if (p[1] > MT.top - 3) { last[k] = null; continue; }
      kit.box(x, p[1] - 0.4, z, 0.5, 3.6, 0.5, '#7a5230', { ry, studs: 'none', cam: false }); const h = [x, p[1] + 2.9, z]; if (last[k] && Math.hypot(last[k][0] - x, last[k][2] - z) < 14) { const m = [(last[k][0] + x) / 2, (last[k][1] + h[1]) / 2 - 0.5, (last[k][2] + z) / 2]; kit.tube([last[k], m, h], [0.13, 0.13, 0.13], '#d8c49a', { n: 4, shade: false }); kit.rail(last[k], h, 2.9, { w: 0.3 }); } last[k] = h;
      if (sd > 0 && ++lamp % 5 === 0) T.lantern(kit, x, p[1] + 3.2, z, { r: 30 });
    }
    if (!bridge) last[1] = null;
  }
}
// A torch on a wall: a handle in an iron ring, and a flame that moves a little. (x, z) is on the wall, a points away from it.
export function torch(kit, x, y, z, a = Math.PI / 2, o = {}) {
  const c = Math.cos(a), s = Math.sin(a), p = (d, h, e = 0) => [x + c * d - s * e, y + h, z + s * d + c * e], iron = '#4a4650', q = { layer: 'detail', shade: false }, ry = Math.PI / 2 - a;
  kit.box(...p(0.12, -1.5), 0.62, 1.5, 0.3, iron, { ry, studs: 'none', solid: false, ...q }); kit.tube([p(0.2, -0.95), p(0.66, -1), p(0.86, -0.75)], [0.09, 0.09, 0.09], iron, { n: 4, ...q }); kit.tube([p(0.52, -2), p(0.86, -0.7), p(1.12, 0.3)], [0.15, 0.2, 0.3], '#8a5a32', { n: 6, shade: false }); kit.tube([p(1.06, 0.12), p(1.16, 0.56)], [0.36, 0.46], iron, { n: 6, cap: true, capColor: '#ffb84d', shade: false });
  for (const [e, h, r, L, col, w] of [[0, 0.5, 0.36, 1.5, '#ff8a2a', 0.1], [0.16, 0.52, 0.22, 1, '#ffc24a', 0.13], [-0.14, 0.52, 0.2, 0.8, '#ffe9a0', 0.15]]) { const b = p(1.16, h, e); kit.tube([b, [b[0], b[1] + L * 0.42, b[2]], [b[0], b[1] + L, b[2]]], [r * 0.72, r, 0.02], col, { n: 5, emit: 1, layer: 'detail', sway: 0.01, sway1: w }); }
  const f = p(1.16, 1); kit.lamp(...f, { color: '#ff9d45', r: o.r || 34, p: o.p ?? 1, always: true, glow: o.glow || 6, flicker: 0.35 });
}
// Rock that grew from the ceiling, or up from the floor (up: 1). s: how thick, len: how long. A few around the first one.
function spikes(kit, r, x, y, z, s, len, up, n = 4) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), d = i ? s * (0.9 + r() * 0.8) : 0, k = i ? 0.35 + r() * 0.35 : 1, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, L = len * k, w = s * (0.55 + 0.45 * k), dir = up ? 1 : -1, c = shade(blend(pick(r, WARM), pick(r, COOL), smooth(-140, -168, z) * 0.75), 0.95 + r() * 0.16), P = [-1.2, 0.25 * L, 0.62 * L, L].map((h, j) => [px + (r() - 0.5) * 0.3 * j, y + dir * h, pz + (r() - 0.5) * 0.3 * j]);
    kit.tube(P, [w * 1.25, w * 0.82, w * 0.42, 0.04], c, { n: 6, layer: 'rock', twist: 0.4, facet: 0.09, lumpy: 0.12, shade: false }); if (up && L > 1) kit.solid(px, y, pz, w * 1.6, Math.max(2.5, L * 0.85), w * 1.6);   // (one piece: in two it would be a step)
  }
}
