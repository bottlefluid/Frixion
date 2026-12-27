// Slapfall's lobby: the giant stone hand itself. It is described as one solid (how far every point is from the stone), so
// that fingers, palm, thumb and arm grow into each other, and turned into a mesh once. Its colour, shade, cracks and
// the lines of its skin are worked out from the same description.
import { plain as isPlain, sloped, OLD_F } from '../ocrng/card.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { fastShadow, noise, smooth, rng } from '../ocrng/kit.js';
import { createLand } from './land.js';

const { sqrt, abs, max, min, sin, cos, exp, floor, PI } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), bell = (v, w) => exp(-(v / w) * (v / w));
const bend = (P, n = 8) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; o.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); } } o.push(P[P.length - 1].slice()); return o; };

// ---------- the palm from above: its edge, its lines ----------
const EDGE = (() => { const P = [[-23, 55], [-38, 47], [-51, 31], [-55, 12], [-53, -8], [-52, -27], [-51, -42], [-42, -52], [-14, -57], [14, -54], [38, -47], [51, -35], [54, -18], [53, 4], [49, 26], [40, 45], [23, 55], [0, 58]], n = P.length, o = bend([P[n - 1], ...P, P[0], P[1]], 5); return o.slice(5, 5 + n * 5); })();
export const LINES = {   // x, z. The life line is the paved walk; water runs along the others
  life: bend([[-3, 52], [4, 40], [8, 27], [8.5, 13], [4, -2], [-4, -15], [-11, -26], [-14, -34]]),
  head: bend([[-47, -15], [-36, -13], [-22, -8.5], [-8, -8], [4, -9.5], [15, -7.5], [24, -1.5]]),
  heart: bend([[21, -35], [30, -32], [37, -25], [38, -16], [33, -6]]),
  out: bend([[30, 13], [28, 23], [23, 33], [19, 43], [18, 52], [18, 60]]),
  a: bend([[49, -8], [41, -11], [30, -15]]), b: bend([[-51, 0], [-43, -3], [-33, -2]]), c: bend([[-38, -34], [-24, -31], [-4, -29], [8, -33]]), d: bend([[48, 12], [44, 18], [44, 27], [38, 36]]), e: bend([[-20, 50], [-12, 38], [-7, 22]]),
};
export const POOL = { x: 30, z: 4, r: 9.5 };
export function near(L, x, z) {   // the nearest point of a line: [how far, how far along it (0 to 1), which side]
  let d = 1e9, at = 0, side = 1; const n = L.length - 1;
  for (let i = 0; i < n; i++) { const [ax, az] = L[i], ux = L[i + 1][0] - ax, uz = L[i + 1][1] - az, k = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), q = hypot(x - ax - ux * k, z - az - uz * k); if (q < d) { d = q; at = (i + k) / n; side = (x - ax) * uz - (z - az) * ux > 0 ? 1 : -1; } }
  return [d, at, side];
}
// How high the palm would be without its lines and its pool
function plain(x, z) {
  const e = hypot(x / 1.06, (z + 1) / 1.1);
  return 3 + 4.5 * smooth(14, 56, e) + 5.5 * exp(-((x + 37) ** 2 + (z - 22) ** 2) / 420) + 2.2 * exp(-((x - 37) ** 2 + (z - 27) ** 2) / 330) + [[-41, -36], [-14, -42], [14, -40], [39, -33]].reduce((s, [a, b]) => s + 2 * exp(-((x - a) ** 2 + (z - b) ** 2) / 90), 0) - 2.4 * smooth(46, 58, z);
}
export const WATER = plain(POOL.x, POOL.z) - 0.35;
export const onWalk = (x, z) => { const [d, t] = near(LINES.life, x, z); return max(1 - smooth(5.2, 6.4, d + (t > 0.97 ? 3 : 0)), 1 - smooth(17.6, 19, hypot((x + 14) / 1.35, z + 36))); };
function carved(x, z) {
  let h = plain(x, z) - 0.22 * onWalk(x, z);
  for (const k of ['head', 'heart', 'out']) { const [d, t] = near(LINES[k], x, z); h -= 1.35 * bell(d, 1.9) * smooth(0, 0.06, t); }
  for (const k of ['a', 'b', 'c', 'd', 'e']) { const [d, t] = near(LINES[k], x, z); if (d < 4) h -= 0.8 * bell(d, 1) * smooth(0, 0.2, min(t, 1 - t)) * (1 - onWalk(x, z)); }
  const p = hypot(x - POOL.x, z - POOL.z) + 1.4 * (noise(x * 0.2, z * 0.2, 5) - 0.5); return h + (WATER - 1.9 - h) * (1 - smooth(POOL.r - 4.5, POOL.r + 0.6, p));
}

// asked for very often, so kept in a grid: how high the palm is, how near its water, how much of a spot is the walk
const TS = 0.5, TX = -64, TZ = -68, TW = 257, TD = 265, TOP = new Float32Array(TW * TD), DAMP = new Float32Array(TW * TD), WALK = new Float32Array(TW * TD);
const tables = () => { palmTables(); edgeTable(); };
function palmTables() { for (let j = 0; j < TD; j++) for (let i = 0; i < TW; i++) { const x = TX + i * TS, z = TZ + j * TS, o = j * TW + i; TOP[o] = carved(x, z); WALK[o] = onWalk(x, z); DAMP[o] = max(...['head', 'heart', 'out'].map(k => bell(near(LINES[k], x, z)[0], 2.6)), 1 - smooth(0, 2.6, abs(hypot(x - POOL.x, z - POOL.z) - POOL.r + 1.5))); } }
const read = (G, x, z) => { const a = clamp((x - TX) / TS, 0, TW - 1.001), b = clamp((z - TZ) / TS, 0, TD - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, o = j * TW + i; return (G[o] * (1 - u) + G[o + 1] * u) * (1 - v) + (G[o + TW] * (1 - u) + G[o + TW + 1] * u) * v; };
export const palmTop = (x, z) => read(TOP, x, z);

// ---------- fingers and arm: thick bent lines ----------
// P: points along the middle. nrm: which way the palm's side looks, for each. R(s, u, v): how thick it is there; s: studs along, u, v:
// across it (-1 to 1), v = 1 on the palm's side
function limb(P, nrm, flat, R, wide) {
  const n = P.length - 1, seg = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let s = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1], w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...w); w.forEach((_, j) => (w[j] /= L)); const m = nrm[i], q = m[0] * w[0] + m[1] * w[1] + m[2] * w[2], v = [m[0] - q * w[0], m[1] - q * w[1], m[2] - q * w[2]], vl = hypot(...v); v.forEach((_, j) => (v[j] /= vl));
    seg.push({ a, w, v, u: [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]], L, s }); s += L;
  }
  for (const p of P) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], p[j] - wide); hi[j] = max(hi[j], p[j] + wide); }
  const out = { s: 0, u: 0, v: 0, L: s, box: (x, y, z) => hypot(max(lo[0] - x, x - hi[0], 0), max(lo[1] - y, y - hi[1], 0), max(lo[2] - z, z - hi[2], 0)) };
  out.at = (x, y, z) => {
    let best = 1e9, g = null, k = 0; for (const e of seg) { const dx = x - e.a[0], dy = y - e.a[1], dz = z - e.a[2], t = clamp(dx * e.w[0] + dy * e.w[1] + dz * e.w[2], 0, e.L), q = (dx - e.w[0] * t) ** 2 + (dy - e.w[1] * t) ** 2 + (dz - e.w[2] * t) ** 2; if (q < best) { best = q; g = e; k = t; } }
    const dx = x - g.a[0], dy = y - g.a[1], dz = z - g.a[2], u = dx * g.u[0] + dy * g.u[1] + dz * g.u[2], v = (dx * g.v[0] + dy * g.v[1] + dz * g.v[2]) / flat, w = dx * g.w[0] + dy * g.w[1] + dz * g.w[2] - k, r = hypot(u, v, w) || 1e-6;
    out.s = g.s + k + w; out.u = u / r; out.v = v / r; return (r - R(out.s, u, v, r)) * (r > 0.5 ? min(1, hypot(u, v * flat, w) / r) : 1);
  };
  return out;
}
// A finger: base, how far it leans to the side, how long, how steep each of its three bones is, how thick
function finger(o) {
  const L = o.L, J = [L * 0.45, L * 0.745], P = [], N = []; let x = o.x, y = o.y, z = o.z; const c = cos(o.lean), d = sin(o.lean), n = 26;
  for (let i = 0; i <= n; i++) { const s = i / n * L, a = o.up[0] + (o.up[1] - o.up[0]) * smooth(J[0] - 7, J[0] + 7, s) + (o.up[2] - o.up[1]) * smooth(J[1] - 6, J[1] + 6, s), side = o.lean + (o.back || 0) * s / L; P.push([x, y, z]); N.push([sin(side) * -sin(a), cos(a), cos(side) * sin(a)]); const q = L / n; x += sin(side) * cos(a) * q + d * sin(a) * q * 0.22; y += sin(a) * q; z -= cos(side) * cos(a) * q; }
  void c; const r0 = o.r, tip = L - 11, R = (s, u, v, r) => {
    const t = s / L, f = v / r, k = u / r, front = max(0, f), backs = max(0, -f), [a, b] = J;
    let q = r0 * (1.02 - 0.24 * t) + 0.45 * (bell(s - a, 5) + bell(s - b, 4)) * (1 - f * f) + 0.7 * (bell(s - a, 4.5) + 0.6 * bell(s - b, 4)) * backs;
    q += front * (1.15 * bell(s - a * 0.62, a * 0.24) + 1.05 * bell(s - (a + b) / 2, (b - a) * 0.27) + 1.35 * bell(s - (b + L) / 2 - 1, (L - b) * 0.32));   // the soft pads between the creases
    const g = smooth(0.02, 0.5, f + 0.25), w = k * k * 1.4; q -= g * (1.35 * (bell(s - a - 1.5 + w, 0.85) + bell(s - a + 1.5 - w, 0.8)) + 1.3 * bell(s - b + w, 0.95) + 0.55 * bell(s - b + 2.6, 0.6) + 1.1 * bell(s - L * 0.17 + w, 0.9) + 0.45 * bell(s - a * 0.72, 0.6));
    q -= smooth(0.3, 0.8, -f) * 0.4 * (bell(s - a - 1.6, 0.7) + bell(s - a, 0.7) + bell(s - a + 1.7, 0.7) + bell(s - b, 0.7) + bell(s - b + 1.4, 0.6));
    if (f < 0 && s > tip - 3) q += nail(s - tip, u, r0) ;
    return q;
  }, l = limb(P, N, 0.9, R, r0 + 4); return Object.assign(l, { J, r0, tip, P, N, len: L });
}
// The nail: a slightly raised plate with a groove around it
const nailEdge = (s, u, r0) => { const w = r0 * 0.56, a = max(abs(u) - w + 2.2, 0), b = max(3.2 - s, 0) * 1.05; return max(hypot(a, b) - 2.2, -(s + 1)); };
const nail = (s, u, r0) => { const e = nailEdge(s, u, r0); return 0.55 * (1 - smooth(-0.7, 0.5, e)) - 0.8 * bell(e - 0.5, 0.75); };

const FINGERS = [
  finger({ x: -42, y: -3.5, z: -40, lean: -0.17, L: 74, up: [0.84, 1.24, 1.6], r: 9.6 }), finger({ x: -14.3, y: -4, z: -44, lean: -0.035, L: 85, up: [0.9, 1.36, 1.76], r: 9.9 }),
  finger({ x: 14, y: -4, z: -42, lean: 0.1, L: 78, up: [0.94, 1.44, 1.86], r: 9.5 }), finger({ x: 40.5, y: -3.5, z: -33, lean: 0.3, L: 60, up: [0.9, 1.4, 1.84], r: 8.3 }),
];
const THUMB = (() => {
  const P = bend([[-24, -3, 31], [-39, 0, 24], [-54, 9, 14], [-66, 26, 3], [-71, 45, -8], [-67.5, 61, -16]], 5), N = P.map(([x, y, z]) => [-4 - x, 34 - y + (y > 30 ? -8 : 10), -2 - z]), J = [45.5, 66.5];
  const R = (s, u, v, r) => { const f = v / r, k = u / r, front = max(0, f), w = k * k * 1.4; let q = 13.6 - 5.6 * smooth(8, 74, s) + 0.6 * bell(s - J[0], 6) * (1 - f * f) + 0.8 * bell(s - J[1], 5) * (1 - front) + front * (1.2 * bell(s - 56, 6) + 1.5 * bell(s - 77, 6));
    q -= smooth(0.02, 0.5, f + 0.25) * (1.35 * bell(s - J[1] + w, 0.95) + 0.6 * bell(s - J[1] + 2.8, 0.7) + 1.2 * bell(s - J[0] + w, 0.95) + 0.6 * bell(s - J[0] + 2.8, 0.7)); q -= smooth(0.3, 0.8, -f) * 0.4 * (bell(s - J[1] - 1.5, 0.7) + bell(s - J[1], 0.7) + bell(s - J[1] + 1.6, 0.7)); if (f < 0 && s > l.L - 13) q += nail(s - l.L + 10, u, 9.4); return q; };
  const l = limb(P, N, 0.9, R, 18); return Object.assign(l, { J, r0: 9.4, tip: l.L - 10, P, N, len: l.L });
})();
const HEM = -50, ARM = limb(bend([[0, -31, 33], [0, -48, 29], [0, -84, 24], [0, -128, 21]], 4), bend([[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], 4), 0.76, (s, u, v, r) => {
  const f = v / r, a = Math.atan2(u, v); return 25 - 1.6 * bell(s - 6, 10) + 4 * smooth(10, 90, s) + smooth(0.3, 0.8, f) * (1.1 * (bell(a - 0.17, 0.09) + bell(a + 0.17, 0.09)) * (1 - smooth(10, 26, s)) - 1.2 * (bell(s - 3 - u * u * 0.004, 0.9) + bell(s - 7.5 - u * u * 0.004, 0.9)));
}, 34);
// a carved sleeve around the arm, in folds
const SLEEVE = limb([[0, HEM, 28.5], [0, -84, 24], [0, -128, 21]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], 0.8, (s, u, v) => { const a = Math.atan2(u, v), y = max(s, 0); return 34 + y * 0.09 + (1.5 * sin(a * 9 + sin(a * 2) * 1.4 + y * 0.012) + 0.7 * sin(a * 17 + 1.3 + y * 0.03)) * smooth(3, 22, y) + 0.9 * bell(y - 2.4, 2) - 0.9 * bell(y - 5.4, 0.7) - 0.7 * bell(y - 7.6, 0.55); }, 40);
const sleeve = (x, y, z) => max(SLEEVE.at(x, min(y, HEM - 0.01), z), y - HEM, -(ARM.last - 2.5) + (y > HEM - 5 ? 0 : -9));

// ---------- the whole stone ----------
const GS = 1.5, GX = -76, GZ = -76, GN = 102, EG = new Float32Array(GN * GN);   // how far from the palm's edge, from above
function edgeTable() { for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = GX + i * GS, z = GZ + j * GS; let d = 1e9, ins = false; for (let a = 0, b = EDGE.length - 1; a < EDGE.length; b = a++) { const [x0, z0] = EDGE[b], [x1, z1] = EDGE[a], ux = x1 - x0, uz = z1 - z0, k = clamp(((x - x0) * ux + (z - z0) * uz) / (ux * ux + uz * uz), 0, 1); d = min(d, hypot(x - x0 - ux * k, z - z0 - uz * k)); if ((z0 > z) !== (z1 > z) && x < (x1 - x0) * (z - z0) / (z1 - z0) + x0) ins = !ins; } EG[j * GN + i] = ins ? -d : d; } }
const edge = (x, z) => { const a = clamp((x - GX) / GS, 0, GN - 1.001), b = clamp((z - GZ) / GS, 0, GN - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, o = j * GN + i; return (EG[o] * (1 - u) + EG[o + 1] * u) * (1 - v) + (EG[o + GN] * (1 - u) + EG[o + GN + 1] * u) * v + hypot(x - clamp(x, GX, GX + (GN - 1) * GS), z - clamp(z, GZ, GZ + (GN - 1) * GS)); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const n3 = (x, y, z, s) => { const j = floor(y), t = y - j, k = t * t * (3 - 2 * t); return noise(x + j * 17.3, z + j * 5.1, s) * (1 - k) + noise(x + (j + 1) * 17.3, z + (j + 1) * 5.1, s) * k; };
const crackAt = (x, y, z) => { const m = smooth(0.56, 0.7, n3(x * 0.035, y * 0.035, z * 0.035, 9)); return m <= 0 ? 0 : m * bell(n3(x * 0.075, y * 0.075, z * 0.075, 21) - 0.5 + 0.06 * (n3(x * 0.4, y * 0.4, z * 0.4, 4) - 0.5), 0.03); };
// studs from the stone's surface: below 0 is inside. fine: with cracks and wear
export function hand(x, y, z, fine) {
  const E = edge(x, z), below = -14 + 3 * smooth(-20, -50, z); let d;
  { const e = E + 7; if (E > 26) d = hypot(E, max(abs(y + 4) - 11, 0)) - 1; else { const T = E < 6 ? palmTop(x, z) : 7, a = (y > (T + below) / 2 ? y - T : below - y) + 7; d = min(max(e, a), 0) + hypot(max(e, 0), max(a, 0)) - 7; } }
  for (const f of FINGERS) { const b = f.box(x, y, z); if (b < max(d, 0) + 8) d = smin(d, f.at(x, y, z), 5.5); else d = min(d, b + 3); }
  { const b = THUMB.box(x, y, z); if (b < max(d, 0) + 12) d = smin(d, THUMB.at(x, y, z), 9); else d = min(d, b + 3); }
  { const b = ARM.box(x, y, z); if (b < max(d, 0) + 16) { ARM.last = ARM.at(x, y, z); d = smin(d, ARM.last, 13); if (y < HEM + 6) d = min(d, sleeve(x, y, z)); } else d = min(d, b + 3); }
  if (fine && abs(d) < 4) d += 0.75 * crackAt(x, y, z) + (y > 12 || E > -4 || y < -4 ? 0.7 * (n3(x * 0.16, y * 0.16, z * 0.16, 2) - 0.5) : 0);
  return d;
}

// ---------- from the solid to a mesh ----------
// Cells of c studs; only the ones near the surface are looked at closely. Every cell the surface goes through gets one corner.
function skin(c) {
  const B = 4, X = [-90, 78], Y = [-122, 90], Z = [-112, 70], nx = Math.ceil((X[1] - X[0]) / c / B) * B, ny = Math.ceil((Y[1] - Y[0]) / c / B) * B, nz = Math.ceil((Z[1] - Z[0]) / c / B) * B, W = nx + 1, V = ny + 1, D = new Float32Array(W * V * (nz + 1)).fill(NaN), far = c * B * 0.87 + 3.2, blocks = [];
  const bx = nx / B, by = ny / B, bz = nz / B, rough = new Float32Array(bx * by * bz);
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) { const d = rough[(k * by + j) * bx + i] = hand(X[0] + (i + 0.5) * B * c, Y[0] + (j + 0.5) * B * c, Z[0] + (k + 0.5) * B * c); if (abs(d) < far) blocks.push([i, j, k]); }
  const val = (i, j, k) => { const o = (k * V + j) * W + i; let d = D[o]; if (d !== d) D[o] = d = hand(X[0] + i * c, Y[0] + j * c, Z[0] + k * c, true); return d; };
  const at = new Map(), pos = [], idx = [], cell = (i, j, k) => (k * V + j) * W + i, q = new Float32Array(8);
  for (const [a, b, e] of blocks) for (let k = e * B; k < e * B + B; k++) for (let j = b * B; j < b * B + B; j++) for (let i = a * B; i < a * B + B; i++) {
    let m = 0; for (let n = 0; n < 8; n++) if ((q[n] = val(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))) < 0) m |= 1 << n; if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (let p = 0; p < 8; p++) for (let s = 1; s < 8; s <<= 1) { if (p & s) continue; const r = p | s, u = q[p], v = q[r]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v); x += (p & 1) + (s === 1 ? t : 0); y += (p >> 1 & 1) + (s === 2 ? t : 0); z += (p >> 2) + (s === 4 ? t : 0); n++; }
    at.set(cell(i, j, k), pos.length / 3); pos.push(X[0] + (i + x / n) * c, Y[0] + (j + y / n) * c, Z[0] + (k + z / n) * c);
  }
  // a square for every edge between inside and outside
  for (const [o, v] of at) { void v; const i = o % W, j = floor(o / W) % V, k = floor(o / W / V), d0 = val(i, j, k) < 0;
    for (const [s, A, C] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { if (d0 === val(i + s[0], j + s[1], k + s[2]) < 0) continue; const p = at.get(o), a = at.get(cell(i - A[0], j - A[1], k - A[2])), b = at.get(cell(i - A[0] - C[0], j - A[1] - C[1], k - A[2] - C[2])), e = at.get(cell(i - C[0], j - C[1], k - C[2])); if (a === undefined || b === undefined || e === undefined) continue; if (d0) idx.push(p, a, b, p, b, e); else idx.push(p, b, a, p, e, b); } }
  const shade = (x, y, z) => { const a = clamp((x - X[0]) / c / B - 0.5, 0, bx - 1.001), b = clamp((y - Y[0]) / c / B - 0.5, 0, by - 1.001), e = clamp((z - Z[0]) / c / B - 0.5, 0, bz - 1.001), i = floor(a), j = floor(b), k = floor(e), u = a - i, v = b - j, w = e - k; let s = 0; for (let n = 0; n < 8; n++) s += rough[((k + (n >> 2)) * by + j + (n >> 1 & 1)) * bx + i + (n & 1)] * (n & 1 ? u : 1 - u) * (n >> 1 & 1 ? v : 1 - v) * (n >> 2 ? w : 1 - w); return s; };
  return { pos, idx, shade };
}

const STONE = [205, 191, 166], LIGHT = [230, 217, 190], DARK = [158, 142, 116], WARM = [208, 170, 128], WET = [128, 118, 100], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
let made = null;   // kept, so that coming back to the lobby doesn't cost anything: { c, g, occ, tops }
const shaped = (P, N, C, S, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('tone', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('skin', new THREE.BufferAttribute(S, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; };
function sculpt(c) {
  if (made && made.c === c) return made;
  const { pos, idx, shade } = skin(c), n = pos.length / 3, P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), S = new Float32Array(n * 3), e = 0.45;
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx, ny, nz;
    for (let k = 0; k < 2; k++) { const d = hand(x, y, z, true), a = hand(x + e, y - e, z - e, true), b = hand(x - e, y - e, z + e, true), f = hand(x - e, y + e, z - e, true), g = hand(x + e, y + e, z + e, true); nx = a - b - f + g; ny = -a - b + f + g; nz = -a + b - f + g; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (k) break; const q = clamp(d, -c * 0.6, c * 0.6); x -= nx * q; y -= ny * q; z -= nz * q; }
    P.set([x, y, z], i * 3); N.set([nx * 127, ny * 127, nz * 127, 0], i * 4);
    // how open the sky is around this spot
    let ao = 1; ao -= clamp(1 - hand(x + nx * 1.8, y + ny * 1.8, z + nz * 1.8, true) / 1.8, 0, 1) * 0.55; for (const [d, w] of [[7, 0.34], [15, 0.3], [27, 0.22]]) ao -= clamp(1 - shade(x + nx * d, y + ny * d, z + nz * d) / d, 0, 1) * w;
    // which part of the hand this is, for its skin
    let line = 0, much = 0, pale = 0, crease = 0; const palm = y < 14 && ny > 0.35 && edge(x, z) < -2, walk = palm ? read(WALK, x, z) : 0;
    for (const f of [...FINGERS, THUMB]) { if (f.box(x, y, z) > 0 || abs(f.at(x, y, z)) > 1.6) continue; const s = f.s, v = f.v, u = f.u * f.r0, m = (f.J[1] + f.len) / 2 + 1; if (v > 0) { const q = s - m; line = hypot(u * 1.15, q > 0 ? q * 0.85 : q * (0.6 + 0.02 * u)) + 0.8 * sin(u * 0.35 + 0.8); much = smooth(0.15, 0.55, v) * smooth(f.J[1] + 0.6, f.J[1] + 3, s); if (much < 0.02) { line = s + 0.05 * u * u; much = 0.55 * smooth(0.25, 0.6, v) * smooth(4, 14, s - f.len * 0.14); } } else if (nailEdge(s - f.tip, u, f.r0) < 0.2 && s > f.tip) pale = 1; for (const j of f.J) crease = max(crease, bell(s - j, 2.4) * smooth(0, 0.4, v)); break; }
    if (palm && !much) { const a = hypot(x + 40, z - 18), b = hypot(x - 44, z - 34); line = a < 38 ? a : b < 30 ? b : 0.8 * z + 0.004 * x * x + 6 * sin(x * 0.05); much = 0.36 * smooth(-3, -9, edge(x, z)) * smooth(0, 2, abs(a - 38)) * smooth(0, 2, abs(b - 30)) * (1 - walk); }
    much *= smooth(0.3, 0.52, n3(x * 0.07, y * 0.07, z * 0.07, 31));   // worn away in places
    // colour: bands and stains in the stone, dark streaks under edges, moss where it's damp
    const big = n3(x * 0.03, y * 0.05, z * 0.03, 1), mid = n3(x * 0.13, y * 0.13, z * 0.13, 6), band = n3(x * 0.012, y * 0.24, z * 0.012, 8), run = n3(x * 0.3, y * 0.03, z * 0.3, 12); let col = mix(STONE, LIGHT, smooth(0.35, 0.8, big) * 0.8); col = mix(col, WARM, 0.5 * smooth(0.5, 0.8, band) + 0.18 * smooth(0.5, 0.7, mid)); col = mix(col, DARK, 0.42 * smooth(0.52, 0.8, run) * (1 - abs(ny)) + 0.25 * smooth(0.55, 0.8, mid)); if (y < HEM + 2 && hypot(x, (z - 26) * 1.25) > 31) { const wear = smooth(0.3, 0.62, n3(x * 0.09, y * 0.09, z * 0.09, 15) * 0.7 + mid * 0.3); col = mix(col, y > HEM - 7.6 ? [206, 158, 72] : [176, 84, 62], 0.72 * wear); } if (pale) col = mix(col, [236, 226, 204], 0.7);
    const crack = crackAt(x, y, z); col = mix(col, [96, 84, 66], clamp(crack * 0.75 + crease * 0.16, 0, 1));
    let damp = 0; if (palm) { damp = read(DAMP, x, z); col = mix(col, WET, damp * 0.6); } if (y < 3 && z > 52 && abs(x - 18) < 5) col = mix(col, WET, 0.7 * smooth(5, 2, abs(x - 18)));
    const green = smooth(0.5, 0.78, mossAt(x, y, z) + 0.16 * damp + 0.2 * crack + 0.12 * crease + 0.24 * (1 - ao) + 0.08 * (nz < -0.2) - 0.04) * smooth(-0.1, 0.45, ny + 0.3 * (1 - ao)) * (1 - walk * (y < 14)); much *= 1 - green;
    C.set([col[0], col[1], col[2], 255 * clamp(ao, 0.12, 1)], i * 4); S[i * 3] = line; S[i * 3 + 1] = much; S[i * 3 + 2] = green;
  }
  const g = shaped(P, N, C, S, new Uint32Array(idx));
  return (made = { c, g, occ: null, tops: null });
}

// The grain of the stone: r: lighter and darker, g, b: which way its bumps and little holes slope. It repeats without a seam.
let grainTex = null;
function grain() {
  if (grainTex) return grainTex;
  const S = 512, d = new Uint8Array(S * S * 4), r = rng(5), T = [8, 16, 32, 64, 128, 256].map(n => ({ n, v: Float32Array.from({ length: n * n }, r) })), H = new Float32Array(S * S);
  const f = ({ n, v }, x, y) => { const a = x / S * n, b = y / S * n, i = floor(a), j = floor(b), u = smooth(0, 1, a - i), w = smooth(0, 1, b - j), at = (p, q) => v[(q % n) * n + p % n]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] = f(T[0], x, y) * 0.2 + f(T[1], x, y) * 0.25 + f(T[2], x, y) * 0.25 + f(T[3], x, y) * 0.16 + f(T[4], x, y) * 0.09 + f(T[5], x, y) * 0.05;
  for (let i = 0; i < 260; i++) { const cx = r() * S, cy = r() * S, R = 1.5 + r() * r() * 8, sq = 0.6 + r() * 0.4; for (let y = -13; y <= 13; y++) for (let x = -10; x <= 10; x++) { const q = hypot(x, y * sq) / R; if (q < 1) { const o = ((cy + y + S) % S | 0) * S + ((cx + x + S) % S | 0); H[o] -= 0.16 * (1 - q * q); } } }
  for (let i = 0; i < S * S; i++) { d[i * 4] = clamp(128 + (H[i] - 0.48) * 420, 0, 255); const x = i % S, y = i - x; d[i * 4 + 1] = clamp(128 + (H[y + (x + 1) % S] - H[y + (x + S - 1) % S]) * 900, 0, 255); d[i * 4 + 2] = clamp(128 + (H[(y + S) % (S * S) + x] - H[(y + S * S - S) % (S * S) + x]) * 900, 0, 255); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (grainTex = t);
}
// kit.js reads the shadow picture 9 times for every pixel. Nearly every pixel is all in the sun or all in the shade, and 5
// of those reads show which. Only at the edge of a shadow are the other 4 read too, for the same soft edge as before.
export function quickShadow(s) {   // textureLod: a plain texture2D isn't safe inside an 'if' on every graphics chip
  fastShadow(s); s.fragmentShader = s.fragmentShader.replace('texture2D( depths, uv )', 'textureLod( depths, uv, 0.0 )').replace(/float s = 0\.25 \* \( a\.y[\s\S]*?\) \) \);/, `vec2 r = vec2( t.x, - t.y );
  float k0 = texture2DCompare( shadowMap, uv - t, z ), k1 = texture2DCompare( shadowMap, uv + r, z ), k2 = texture2DCompare( shadowMap, uv - r, z ), k3 = texture2DCompare( shadowMap, uv + t, z ), k4 = texture2DCompare( shadowMap, uv, z ), n = k0 + k1 + k2 + k3 + k4, s = n * 0.2;
  if ( n > 0.5 && n < 4.5 ) s = 0.25 * ( a.y * ( a.x * k0 + texture2DCompare( shadowMap, uv - vec2( 0.0, t.y ), z ) + f.x * k1 ) + a.x * texture2DCompare( shadowMap, uv - vec2( t.x, 0.0 ), z ) + k4 + f.x * texture2DCompare( shadowMap, uv + vec2( t.x, 0.0 ), z ) + f.y * ( a.x * k2 + texture2DCompare( shadowMap, uv + vec2( 0.0, t.y ), z ) + f.x * k3 ) );`);
}
export function stoneMaterial() {
  const m = sloped(new THREE.MeshLambertMaterial({ color: '#ffffff' })), bare = isPlain();   // bare: Very low, two looks at the grain instead of four and no bumps
  m.customProgramCacheKey = () => 'slap-stone' + (bare ? '-bare' : '');
  m.onBeforeCompile = s => {
    s.uniforms.grain = { value: grain() }; quickShadow(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tone; attribute vec3 skin; varying vec4 vTone; varying vec3 vSkin; varying vec3 vP; varying vec3 vN;').replace('#include <begin_vertex>', 'vec3 transformed = position; vTone = vec4(tone.rgb * (tone.rgb * (tone.rgb * 0.305306011 + 0.682171111) + 0.012522878), tone.a); vSkin = skin; vP = position; vN = normal;');
    if (bare) {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTone; varying vec3 vSkin; varying vec3 vP; uniform sampler2D grain;')
        .replace('#include <color_fragment>', `float g = texture2D(grain, vP.xz * 0.06 + vP.y * vec2(0.045, 0.03)).r, big = texture2D(grain, vP.xz * 0.011 + vP.y * vec2(0.012, 0.005) + 0.3).r, moss = smoothstep(0.32, 0.62, vSkin.z + (g - 0.5) * 0.9 + (big - 0.5) * 0.5);
diffuseColor.rgb = vTone.rgb * (0.82 + 0.36 * g) * (0.80 + 0.40 * big); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.085, 0.125, 0.035), vec3(0.22, 0.28, 0.085), g * 0.7 + big * 0.4), moss * 0.88);`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(0.28, 1.0, vTone.a); reflectedLight.directDiffuse *= mix(0.4, 1.0, vTone.a);'); return;
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + OLD_F + 'varying vec4 vTone; varying vec3 vSkin; varying vec3 vP; varying vec3 vN; uniform sampler2D grain; vec3 rough; float ridge;')
      .replace('#include <color_fragment>', `vec3 w = pow(abs(vN), vec3(4.0)); w /= w.x + w.y + w.z; float gone = 1.0 - smoothstep(50.0, 190.0, vViewPosition.z);
vec3 gx = texture2D(grain, vP.zy * 0.06).rgb, gy = texture2D(grain, vP.xz * 0.06).rgb, gz = texture2D(grain, vP.xy * 0.06).rgb, g = gx * w.x + gy * w.y + gz * w.z; float big = texture2D(grain, vP.xz * 0.011 + vP.y * vec2(0.012, 0.005) + 0.3).r;
rough = vec3(0.0, gx.z - 0.5, gx.y - 0.5) * w.x + vec3(gy.y - 0.5, 0.0, gy.z - 0.5) * w.y + vec3(gz.y - 0.5, gz.z - 0.5, 0.0) * w.z; rough *= -0.9 * gone;
float ph = vSkin.x * 3.9, fade = vSkin.y * (1.0 - smoothstep(0.9, 2.4, fwidth(ph))), ln = smoothstep(0.1, 0.8, 0.5 + 0.5 * sin(ph)); ridge = cos(ph) * fade * 0.5;
float moss = smoothstep(0.32, 0.62, vSkin.z + (g.r - 0.5) * 0.9 + (big - 0.5) * 0.5);
diffuseColor.rgb = vTone.rgb * (0.82 + 0.36 * g.r) * (0.80 + 0.40 * big) * mix(1.0, 0.72 + 0.34 * ln, fade);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.085, 0.125, 0.035), vec3(0.22, 0.28, 0.085), g.r * 0.7 + big * 0.4), moss * 0.88);`)
      .replace('#include <normal_fragment_maps>', 'vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1); vec3 sl = (dFdx(ph) * r1 + dFdy(ph) * r2) * sign(dt); normal = normalize(normal + (viewMatrix * vec4(rough, 0.0)).xyz - ridge * (1.0 - moss) * sl / max(length(sl), 1e-6));')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(0.28, 1.0, vTone.a); reflectedLight.directDiffuse *= mix(0.4, 1.0, vTone.a);');
  };
  return m;
}

// Gives everything a kit builds the same grain, much lighter, so that blocks don't look like plastic next to the hand
export function grainy(kit) {
  if (isPlain()) return; const m = sloped(kit.mats.base), was = m.onBeforeCompile; m.customProgramCacheKey = () => 'ocmapgrain';
  m.onBeforeCompile = s => { was(s); quickShadow(s); s.uniforms.grain = { value: grain() }; s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>').replace('varying float vUp;', 'varying float vUp; varying vec3 vGp; varying vec3 vGn;').replace('vUp = normal.y;', 'vUp = normal.y; vGp = position; vGn = normal;');
    s.fragmentShader = s.fragmentShader.replace('varying float vUp;', OLD_F + 'varying float vUp; varying vec3 vGp; varying vec3 vGn; uniform sampler2D grain;').replace('diffuseColor.rgb *= vColor.rgb;', 'vec3 ga = abs(vGn); vec2 gq = ga.y > 0.6 ? vGp.xz : ga.x > ga.z ? vGp.zy : vGp.xy; diffuseColor.rgb *= vColor.rgb * (0.80 + 0.40 * texture2D(grain, gq * 0.0625).r);'); };
}

// ---------- worked out once ----------
// All of this comes out the same every time, and a slow computer needs seconds for it. So it is in a file: hand.bin, and
// hand-low.bin for the low graphics. supabase/tests/slapfall-hand.mjs makes both (--write) and checks that they are still what
// the code above says: run it after changing anything about the hand. Without the file, everything is worked out here.
const fine = low => (low ? 2.4 : 1.5), GROUND = [-70, -70, 70, 66], NONE = -32768, MAGIC = 0x68616e64;
// where the stone is, for the shade of what stands on it (x, y, z), and how high every spot of the lobby's ground is (in 512ths, NONE: no ground)
function rest(m) {
  const O = [], T = []; for (let x = -89; x < 78; x += 2) for (let z = -111; z < 70; z += 2) { if (edge(x, z) > 45) continue; for (let y = -27; y < 88; ) { const d = hand(x, y, z); if (d < -0.6) O.push(x, y, z); y += 2 * max(1, floor(abs(d) / 3.4)); if (d < -4) for (let q = y - 2 * max(1, floor(abs(d) / 3.4)); q < y; q += 2) O.push(x, q, z); } }
  createLand(80).fill((x, z) => { const h = height(x, z); T.push(h === null ? NONE : Math.round(h * 512)); return null; }, GROUND); m.occ = Int8Array.from(O); m.tops = Int16Array.from(T);
}
// Numbers of 16 bits lie in the file as all their upper halves and then all their lower ones, which packs much better.
export function pack(low) {
  tables(); const m = sculpt(fine(low)); rest(m); const a = m.g.attributes, n = a.position.count, I = m.g.index.array, out = [], w16 = (len, f) => { const b = new Uint8Array(len * 2); for (let i = 0; i < len; i++) { const v = f(i); if (v < -32768 || v > 65535) throw new Error('too big: ' + v); b[i] = v >> 8 & 255; b[len + i] = v & 255; } out.push(b); }, w8 = (len, f) => { const b = new Uint8Array(len); for (let i = 0; i < len; i++) b[i] = f(i); out.push(b); }, R = Math.round;
  out.push(new Uint8Array(Int32Array.from([MAGIC, R(fine(low) * 10), n, I.length, m.occ.length, m.tops.length]).buffer));
  w16(TOP.length, i => R(TOP[i] * 1024)); w8(WALK.length, i => R(WALK[i] * 255)); w8(DAMP.length, i => R(DAMP[i] * 255)); w16(EG.length, i => R(EG[i] * 256));
  for (let j = 0; j < 3; j++) w16(n, i => R(a.position.array[i * 3 + j] * 256)); for (let j = 0; j < 3; j++) w8(n, i => a.normal.array[i * 4 + j]); for (let j = 0; j < 4; j++) w8(n, i => a.tone.array[i * 4 + j]); w16(n, i => R(clamp(a.skin.array[i * 3], -250, 250) * 128)); for (let j = 1; j < 3; j++) w8(n, i => R(a.skin.array[i * 3 + j] * 255));
  w16(I.length, i => (I[i] - (i ? I[i - 1] : 0)) & 65535); for (let j = 0; j < 3; j++) w8(m.occ.length / 3, i => m.occ[i * 3 + j]); w16(m.tops.length, i => m.tops[i]); return out;
}
function unpack(buf, low) {
  const [magic, c, n, ni, no, nt] = new Int32Array(buf, 0, 6), B = new Uint8Array(buf); if (magic !== MAGIC || c !== Math.round(fine(low) * 10)) throw new Error('not the hand'); let o = 24;
  const r16 = (len, f) => { for (let i = 0; i < len; i++) f(i, (B[o + i] << 24 | B[o + len + i] << 16) >> 16); o += len * 2; }, r8 = (len, f) => { for (let i = 0; i < len; i++) f(i, B[o + i]); o += len; };
  if (B.length !== 24 + TOP.length * 4 + EG.length * 2 + n * 17 + ni * 2 + no + nt * 2) throw new Error('not the whole hand');
  r16(TOP.length, (i, v) => { TOP[i] = v / 1024; }); r8(WALK.length, (i, v) => { WALK[i] = v / 255; }); r8(DAMP.length, (i, v) => { DAMP[i] = v / 255; }); r16(EG.length, (i, v) => { EG[i] = v / 256; });
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), S = new Float32Array(n * 3), I = n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni), O = new Int8Array(no), T = new Int16Array(nt); let at = 0;
  for (let j = 0; j < 3; j++) r16(n, (i, v) => { P[i * 3 + j] = v / 256; }); for (let j = 0; j < 3; j++) r8(n, (i, v) => { N[i * 4 + j] = v; }); for (let j = 0; j < 4; j++) r8(n, (i, v) => { C[i * 4 + j] = v; }); r16(n, (i, v) => { S[i * 3] = v / 128; }); for (let j = 1; j < 3; j++) r8(n, (i, v) => { S[i * 3 + j] = v / 255; });
  r16(ni, (i, v) => { I[i] = at = (at + v) & 65535; }); for (let j = 0; j < 3; j++) r8(no / 3, (i, v) => { O[i * 3 + j] = v; }); r16(nt, (i, v) => { T[i] = v; });
  made = { c: fine(low), g: shaped(P, N, C, S, I), occ: O, tops: T };
}
let ok = false, busy = Promise.resolve();
// Has to be waited for before anything here is asked for
export const ready = low => (busy = busy.then(() => bring(low)));
async function bring(low) {
  if (ok && made && made.c === fine(low)) return;
  try {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 7000), a = await fetch(new URL(low ? './hand-low.bin' : './hand.bin', import.meta.url), { signal: stop.signal }); if (!a.ok) throw new Error('no file');
    unpack(await new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), low); clearTimeout(late);
  } catch (e) { console.warn('The hand is worked out here:', e.message); if (!ok) tables(); }
  ok = true;
}

// Puts the hand into the place. land: gets every spot of the palm you can stand on; kit: learns where the stone is, for its shade
export function buildHand(kit, land) {
  const m = sculpt(fine(kit.low)), g = m.g, mesh = new THREE.Mesh(g, stoneMaterial()); mesh.castShadow = mesh.receiveShadow = !kit.low; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; kit.live(mesh);   // after everything that stands on it
  if (!m.occ) rest(m); const O = m.occ, T = m.tops; for (let i = 0; i < O.length; i += 3) kit.occ.box(O[i], O[i + 1], O[i + 2], 0.2, 0.2, 0.2, null);
  let i = 0; land.fill(() => { const h = T[i++]; return h === NONE ? null : h / 512; }, GROUND);
  return mesh;
}
// How high you stand at a point of the palm; 60 where fingers or the thumb are in the way; null beside the hand
export const mossAt = (x, y, z) => n3(x * 0.06, y * 0.06, z * 0.06, 40) * 0.6 + n3(x * 0.22, y * 0.22, z * 0.22, 41) * 0.4;
export function height(x, z) {
  if (edge(x, z) > 8) return null; if (hand(x, 17, z) < 0.4) return 60;
  let y = 17; for (let i = 0; i < 60; i++) { const d = hand(x, y, z); if (d < 0.03) break; y -= max(0.03, d * 0.8); if (y < -5) return null; }
  const e = 0.7, s = hypot(hand(x + e, y, z) - hand(x - e, y, z), hand(x, y, z + e) - hand(x, y, z - e)), up = hand(x, y + e, z) - hand(x, y - e, z); return up / (hypot(s, up) || 1) < 0.5 ? (edge(x, z) > -9 && y < 9 ? null : 60) : y;
}
export { FINGERS, THUMB, edge };
