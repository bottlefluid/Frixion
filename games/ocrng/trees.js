// Overcontrol RNG: everything that grows. Trees are modelled piece by piece: a trunk that bends and spreads into roots,
// branches that fork, and leaves in heaps of blocks, darker underneath and lighter on top. Players are 5 studs tall; most
// trees are 35 to 75, and the Old Oak is 130.
import { rng, pick, blend, shade } from './kit.js';

export const LEAF = {
  oak: ['#3b8a42', '#4a9c48', '#5fb150', '#80c957', '#9cda64'],
  deep: ['#2f7a48', '#3b8c50', '#4b9f57', '#66b661', '#84c96c'],
  gold: ['#8a9a34', '#a4b13c', '#c0c748', '#d9d85a', '#ebe67a'],
  pine: ['#2f7058', '#3a8062', '#48926a', '#5fa878', '#7fbd8a'],
  pink: ['#c9648f', '#de7da6', '#f09bbd', '#f9b8d0', '#ffd6e3'],
  autumn: ['#a8492a', '#c65f31', '#e0793a', '#f09a4c', '#f8bb66'],
};
const BARK = { oak: '#976b4d', dark: '#85604b', birch: '#f3eee2', pine: '#a0765a', palm: '#a8815b', dead: '#6b625b' };

// One heap of leaves around (x, y, z), about R wide and H high. The big blocks can be stood on.
function heap(kit, r, x, y, z, R, H, pal, o = {}) {
  const n = o.n || 3, sw = o.sway ?? 0.5, solid = o.solid ?? true;
  for (let i = 0; i < n; i++) {   // the middle: big blocks on top of each other, smaller and lighter upwards
    const t = i / Math.max(1, n - 1), w = R * (2 - t * 0.85) * (0.9 + r() * 0.25), d = R * (1.75 - t * 0.7) * (0.9 + r() * 0.25), h = H / n * (1.15 + r() * 0.35);
    kit.slab(x + (r() - 0.5) * R * 0.35, y - H / 2 + H * i / n, z + (r() - 0.5) * R * 0.35, w, h, d, pal[Math.min(4, 1 + i)], { top: pal[Math.min(4, 2 + i)], layer: 'leaf', ry: r() * 3.14, sway: sw, taper: 0.86, solid, cam: false, cut: 0.3 });
  }
  const m = o.rim ?? 5, a0 = r() * 6.28;
  for (let i = 0; i < m; i++) {   // the edge: smaller blocks leaning out, some hanging down
    const a = a0 + i / m * 6.28 + (r() - 0.5) * 0.5, d = R * (0.72 + r() * 0.3), s = R * (0.62 + r() * 0.42), low = r();
    kit.slab(x + Math.cos(a) * d, y - H * (0.42 - low * 0.55), z + Math.sin(a) * d, s, H * (0.28 + r() * 0.2), s * (0.75 + r() * 0.4), pal[low < 0.45 ? 0 + (r() < 0.5) : 2], { top: pal[low < 0.45 ? 2 : 3], layer: 'leaf', ry: a + (r() - 0.5), rx: (r() - 0.5) * 0.3, rz: (r() - 0.5) * 0.3, sway: sw * 1.25, taper: 0.82, cut: 0.3, solid: false });
  }
}
// A trunk from the ground up through a few bends; returns its points. Roots spread at its foot.
function trunk(kit, r, x, y, z, h, r0, r1, bark, o = {}) {
  const n = o.seg || 4, lean = o.lean ?? 0.16, a = o.dir ?? r() * 6.28, P = [[x, y - 1.2, z]]; let cx = x, cz = z;
  for (let i = 1; i <= n; i++) { const k = i / n, w = lean * h * (o.curve ? Math.sin(k * 2.6) : k * 0.5); cx = x + Math.cos(a) * w + (r() - 0.5) * r0 * 0.7; cz = z + Math.sin(a) * w + (r() - 0.5) * r0 * 0.7; P.push([cx, y + h * k, cz]); }
  kit.tube(P, P.map((_, i) => r1 + (r0 * (i ? 1 : 1.2) - r1) * Math.pow(1 - i / n, 1.25)), bark, { n: o.n || 8, top: shade(bark, 1.1), grad: 0.78, lumpy: o.lumpy ?? 0.1, twist: 0.12, facet: 0.07 });
  const roots = o.roots ?? 5, ra = r() * 6.28;
  for (let i = 0; i < roots; i++) {
    const b = ra + i / roots * 6.28 + (r() - 0.5) * 0.5, L = r0 * (1.7 + r() * 0.9), c = Math.cos(b), s = Math.sin(b), kx = x + c * r0 * 1.35, kz = z + s * r0 * 1.35;
    kit.tube([[x + c * r0 * 0.4, y + r0 * 1.3, z + s * r0 * 0.4], [kx, y + r0 * 0.3, kz], [x + c * L * 1.3, y - 0.5, z + s * L * 1.3]], [r0 * 0.5, r0 * 0.38, r0 * 0.12], bark, { n: 5 });
  }
  kit.solid(x, y - 1, z, r0 * 1.9, h * 0.98 + 1, r0 * 1.9, { cam: false, ry: 0.4 });
  return P;
}
const mixp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// A broad tree. s: size, 1 is about 45 studs tall.
export function oak(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 31 + z * 17)), pal = LEAF[o.leaf || 'oak'], bark = BARK[o.bark || 'oak'], h = (19 + r() * 5) * s, r0 = 2.5 * s, P = trunk(kit, r, x, y, z, h, r0, 1.5 * s, bark, { lean: 0.2, roots: 5 });
  const top = P[4], B = 5 + (r() < 0.5), a0 = r() * 6.28, ends = [];
  for (let i = 0; i < B; i++) {   // branches: out and up, then forking
    const a = a0 + i / B * 6.28 + (r() - 0.5) * 0.45, from = mixp(P[2], top, 0.35 + r() * 0.65), out = (8.5 + r() * 5) * s, up = (4 + r() * 6) * s;
    const mid = [from[0] + Math.cos(a) * out * 0.5, from[1] + up * 0.65, from[2] + Math.sin(a) * out * 0.5], end = [from[0] + Math.cos(a + 0.2) * out, from[1] + up * 1.15, from[2] + Math.sin(a + 0.2) * out];
    kit.tube([from, mid, end], [1.05 * s, 0.75 * s, 0.4 * s], bark, { n: 6 });
    if (r() < 0.6) { const e2 = [mid[0] + Math.cos(a - 0.9) * out * 0.45, mid[1] + up * 0.55, mid[2] + Math.sin(a - 0.9) * out * 0.45]; kit.limb(mid, e2, 0.5 * s, 0.3 * s, bark, { n: 5 }); heap(kit, r, e2[0], e2[1] + 1.5 * s, e2[2], 4.8 * s, 5.5 * s, pal, { n: 2, rim: 3 }); }
    ends.push(end);
  }
  for (const e of ends) heap(kit, r, e[0], e[1] + 2 * s, e[2], (6 + r() * 1.8) * s, (7 + r() * 2) * s, pal, { n: 3, rim: 4 });
  const crown = [top[0], top[1] + 8.5 * s, top[2]]; kit.limb(top, crown, 1.4 * s, 0.7 * s, bark, { n: 6 });
  heap(kit, r, crown[0], crown[1] + 3 * s, crown[2], 9 * s, 11 * s, pal, { n: 4, rim: 6 });
  return { top: crown[1] + 9 * s, ends, P };
}
// A tall dark pine: tiers of drooping boughs. s: 1 is about 58 studs. snow: 0 to 1, how white its boughs are.
export function pine(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 13 + z * 29)), pal = LEAF.pine, h = (54 + r() * 10) * s, bark = BARK.pine, lean = (r() - 0.5) * 2 * s;
  kit.tube([[x, y - 1, z], [x + lean * 0.5, y + h * 0.45, z], [x + lean, y + h * 0.96, z]], [1.9 * s, 1.3 * s, 0.35 * s], bark, { n: 7, grad: 0.8, lumpy: 0.08 });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); kit.limb([x + Math.cos(a) * s, y + 1.6 * s, z + Math.sin(a) * s], [x + Math.cos(a) * 3.6 * s, y - 0.4, z + Math.sin(a) * 3.6 * s], 0.9 * s, 0.3 * s, bark, { n: 5 }); }
  kit.solid(x, y - 1, z, 3.2 * s, h * 0.8, 3.2 * s, { cam: false });
  const T = 9, y0 = y + h * 0.2;
  for (let i = 0; i < T; i++) {
    const t = i / (T - 1), R = (12.5 * Math.pow(1 - t, 0.85) + 1.6) * s, ty = y0 + (h * 0.78) * t, th = (6.4 - t * 2.2) * s, cx = x + lean * (0.2 + t * 0.8), a0 = r() * 3.14, col = Math.min(3, Math.floor(1 + t * 2.4)), white = o.snow ? Math.min(1, o.snow * (0.5 + r() * 0.8)) : 0;
    for (let k = 0; k < 2; k++) kit.slab(cx + (r() - 0.5) * s, ty + k * 0.4 * s, z + (r() - 0.5) * s, R * 1.62, th * (0.9 + k * 0.25), R * 1.62, pal[col - (k ? 0 : 1)], { top: white ? blend(pal[col + 1], '#f2f7ff', white) : pal[col + 1], layer: 'leaf', ry: a0 + k * 0.785, taper: 0.42, cut: 0.2, sway: 0.1 + t * 0.35, solid: k === 0 && i < T - 2, cam: false, grad: 0.7 });
    if (i < T - 2) for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257 + r() * 0.5, d = R * 0.86; kit.slab(cx + Math.cos(a) * d, ty - 1.1 * s, z + Math.sin(a) * d, R * 0.48, th * 0.42, R * 0.36, pal[Math.max(0, col - 1)], { top: white ? blend(pal[col], '#f2f7ff', white * 0.8) : pal[col], layer: 'leaf', ry: -a, rz: -0.34, taper: 0.7, sway: 0.25 + t * 0.3, solid: false }); }
  }
  kit.slab(x + lean, y + h * 0.955, z, 2.6 * s, 5.5 * s, 2.6 * s, o.snow ? '#e8f0fa' : pal[3], { layer: 'leaf', taper: 0.12, sway: 0.45, solid: false, studs: 'none' });
  return { top: y + h * 1.05 };
}
// A slender white birch, one to three trunks from one root. s: 1 is about 38 studs.
export function birch(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 7 + z * 41)), pal = LEAF[o.leaf || 'gold'], n = 1 + Math.floor(r() * 2.6), a0 = r() * 6.28; let top = y;
  for (let k = 0; k < n; k++) {
    const a = a0 + k * 2.2, h = (24 + r() * 8) * s * (1 - k * 0.12), bx = x + Math.cos(a) * 1.4 * k, bz = z + Math.sin(a) * 1.4 * k, lx = Math.cos(a) * (2 + k * 2.4) * s, lz = Math.sin(a) * (2 + k * 2.4) * s;
    const P = [[bx, y - 1, bz], [bx + lx * 0.3, y + h * 0.4, bz + lz * 0.3], [bx + lx * 0.75, y + h * 0.75, bz + lz * 0.75], [bx + lx, y + h, bz + lz]];
    kit.tube(P, [1.1 * s, 0.82 * s, 0.56 * s, 0.3 * s], BARK.birch, { n: 7, grad: 0.72, facet: 0.04 });
    for (let i = 0; i < 9; i++) { const t = r() * 0.95, q = t < 0.5 ? mixp(P[0], P[1], t * 2) : mixp(P[1], P[2], (t - 0.5) * 2), b = r() * 6.28, rr = (1.05 - t * 0.4) * s; kit.box(q[0] + Math.cos(b) * rr * 0.86, q[1] + 1, q[2] + Math.sin(b) * rr * 0.86, 0.9 * s, 0.28 * s, 0.34 * s, '#3b3733', { layer: 'detail', ry: -b + 1.57, studs: 'none' }); }
    kit.solid(bx + lx * 0.2, y - 1, bz + lz * 0.2, 2 * s, h * 0.8, 2 * s, { cam: false });
    for (let i = 0; i < 4; i++) { const b = r() * 6.28, q = mixp(P[1], P[3], 0.35 + i * 0.18), e = [q[0] + Math.cos(b) * 5 * s, q[1] + 3.4 * s, q[2] + Math.sin(b) * 5 * s]; kit.limb(q, e, 0.36 * s, 0.16 * s, BARK.birch, { n: 5 }); heap(kit, r, e[0], e[1] + 1, e[2], (3.6 + r() * 1.2) * s, 5 * s, pal, { n: 2, rim: 3, sway: 0.75 }); }
    heap(kit, r, P[3][0], P[3][1] + 2 * s, P[3][2], 5 * s, 9 * s, pal, { n: 3, rim: 4, sway: 0.8 }); top = Math.max(top, y + h + 7 * s);
  }
  return { top };
}
// A blossom tree: a dark trunk in an S, wide pink heaps, petals on the grass. s: 1 is about 36 studs.
export function blossom(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 19 + z * 23)), pal = LEAF[o.leaf || 'pink'], h = (15 + r() * 4) * s, P = trunk(kit, r, x, y, z, h, 2.1 * s, 1.25 * s, BARK.dark, { lean: 0.34, curve: true, seg: 5, roots: 6 }), top = P[5], B = 4 + (r() < 0.5), a0 = r() * 6.28;
  for (let i = 0; i < B; i++) {
    const a = a0 + i / B * 6.28 + (r() - 0.5) * 0.4, out = (9 + r() * 5) * s, from = mixp(P[3], top, 0.5 + r() * 0.5), mid = [from[0] + Math.cos(a) * out * 0.5, from[1] + 4.5 * s, from[2] + Math.sin(a) * out * 0.5], end = [from[0] + Math.cos(a + 0.35) * out, from[1] + (5 + r() * 4) * s, from[2] + Math.sin(a + 0.35) * out];
    kit.tube([from, mid, end], [0.95 * s, 0.65 * s, 0.3 * s], BARK.dark, { n: 6 });
    heap(kit, r, end[0], end[1] + 1.5 * s, end[2], (6.2 + r() * 1.6) * s, 5.6 * s, pal, { n: 3, rim: 5, sway: 0.65 });
  }
  heap(kit, r, top[0], top[1] + 8 * s, top[2], 8 * s, 8 * s, pal, { n: 3, rim: 6, sway: 0.65 });
  for (let i = 0; i < 46 * s; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 17 * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; petal(kit, r, px, o.ground ? o.ground(px, pz) : y, pz, pal[2 + Math.floor(r() * 3)]); }
  return { top: top[1] + 13 * s, x: top[0], z: top[2] };
}
function petal(kit, r, x, y, z, c) { const a = r() * 6.28, s = 0.28 + r() * 0.3, u = Math.cos(a) * s, v = Math.sin(a) * s; kit.quad([x - u, y + 0.05, z - v], [x - v, y + 0.05, z + u], [x + u, y + 0.05, z + v], [x + v, y + 0.05, z - u], c, { layer: 'detail', n: [0, 1, 0] }); }
// A palm that leans out over the sand. s: 1 is about 30 studs.
export function palm(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 11 + z * 5)), a = o.dir ?? r() * 6.28, h = (24 + r() * 6) * s, P = []; const c = Math.cos(a), d = Math.sin(a), L = (6 + r() * 5) * s;
  for (let i = 0; i <= 7; i++) { const t = i / 7; P.push([x + c * L * t * t, y - 1 + (h + 1) * Math.sin(t * 1.45) / Math.sin(1.45), z + d * L * t * t]); }
  for (let i = 0; i < 7; i++) { const w = (1.35 - i * 0.09) * s; kit.limb(P[i], P[i + 1], w * 0.86, w * 1.06, BARK.palm, { n: 7, top: shade(BARK.palm, 1.14), grad: 0.78, facet: 0.05 }); }
  kit.solid(x, y - 1, z, 2.6 * s, h * 0.5, 2.6 * s, { cam: false });
  const t = P[7];
  for (let i = 0; i < 9; i++) {   // fronds: out, over and down
    const b = i / 9 * 6.28 + r() * 0.3, len = (12 + r() * 3) * s, q = [[0, 0.4], [0.33, 3.0], [0.68, 2.2], [1, -2.4]].map(([k, v]) => [t[0] + Math.cos(b) * len * k, t[1] + v * s, t[2] + Math.sin(b) * len * k]), nx = -Math.sin(b), nz = Math.cos(b), W = [0.5, 2.1, 1.7, 0.2].map(w => w * s), g = pick(r, [LEAF.oak[2], LEAF.oak[3], '#7cba4c']);
    for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) {
      const p0 = q[k], p1 = q[k + 1], e0 = [p0[0] + nx * W[k] * sd, p0[1] - W[k] * 0.42, p0[2] + nz * W[k] * sd], e1 = [p1[0] + nx * W[k + 1] * sd, p1[1] - W[k + 1] * 0.42, p1[2] + nz * W[k + 1] * sd];
      kit.quad(sd > 0 ? p0 : e0, sd > 0 ? e0 : p0, sd > 0 ? e1 : p1, sd > 0 ? p1 : e1, g, { layer: 'leaf', both: true, sways: sd > 0 ? [k * 0.3, k * 0.3, k * 0.3 + 0.3, k * 0.3 + 0.3] : [k * 0.3, k * 0.3, k * 0.3 + 0.3, k * 0.3 + 0.3], colors: [shade(g, 0.86), g, shade(g, 1.12), g] });
    }
  }
  for (let i = 0; i < 3; i++) { const b = i * 2.1 + r(); kit.limb([t[0] + Math.cos(b) * 0.9 * s, t[1] - 0.9 * s, t[2] + Math.sin(b) * 0.9 * s], [t[0] + Math.cos(b) * 0.9 * s, t[1] + 0.2 * s, t[2] + Math.sin(b) * 0.9 * s], 0.42 * s, 0.6 * s, '#5b3a22', { n: 6, cap: true }); }
  return { top: t[1] + 3 * s };
}
// A bare, crooked tree for the graveyard.
export function dead(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 3 + z * 37)), h = (15 + r() * 6) * s, P = trunk(kit, r, x, y, z, h, 1.9 * s, 0.8 * s, BARK.dead, { lean: 0.3, curve: true, seg: 5, roots: 5, lumpy: 0.2 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + r(), from = mixp(P[2], P[5], i / 7), out = (5 + r() * 5) * s, m = [from[0] + Math.cos(a) * out * 0.55, from[1] + (2 + r() * 2) * s, from[2] + Math.sin(a) * out * 0.55], e = [m[0] + Math.cos(a + 0.7) * out * 0.6, m[1] + (r() * 5 - 0.5) * s, m[2] + Math.sin(a + 0.7) * out * 0.6];
    kit.tube([from, m, e], [0.55 * s, 0.34 * s, 0.08 * s], BARK.dead, { n: 5 });
    if (r() < 0.7) kit.limb(m, [m[0] + Math.cos(a - 0.8) * out * 0.4, m[1] + 3 * s, m[2] + Math.sin(a - 0.8) * out * 0.4], 0.24 * s, 0.05 * s, BARK.dead, { n: 4 });
  }
  return { top: y + h + 5 * s };
}
export function bush(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 5 + z * 3)), pal = LEAF[o.leaf || 'oak'], n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), d = i ? (1.5 + r()) * s : 0, w = (i ? 2.6 : 3.8) * s * (0.8 + r() * 0.5); kit.slab(x + Math.cos(a) * d, y - 0.3, z + Math.sin(a) * d, w, (i ? 1.8 : 2.8) * s * (0.8 + r() * 0.4), w * 0.9, pal[1 + (i % 2)], { top: pal[2 + (i % 2)], ry: r() * 3, taper: 0.76, sway: 0.12, solid: false, cut: 0.32 }); }
  if (o.berries) for (let i = 0; i < 7; i++) { const a = r() * 6.28; kit.box(x + Math.cos(a) * 1.9 * s, y + (0.8 + r() * 1.3) * s, z + Math.sin(a) * 1.9 * s, 0.4, 0.4, 0.4, o.berries, { layer: 'detail', ry: r() * 3, studs: 'none' }); }
}
// A boulder: a few cut blocks leaning on each other.
export function rock(kit, x, y, z, s = 1, o = {}) {
  const r = rng(o.seed ?? Math.floor(x * 9 + z * 15)), c = o.color || pick(r, ['#8d959e', '#7f8892', '#9aa0a6']), n = o.n || 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = i ? 2.2 * s : 0, w = (i ? 2.6 : 4.4) * s * (0.8 + r() * 0.5), h = (i ? 1.8 : 3.4) * s * (0.7 + r() * 0.6); kit.slab(x + Math.cos(a) * d, y - 0.6 * s, z + Math.sin(a) * d, w, h + 0.6 * s, w * (0.7 + r() * 0.3), shade(c, 0.92), { top: o.moss && r() < 0.6 ? '#6f9a4e' : shade(c, 1.12), ry: r() * 3.14, rx: (r() - 0.5) * 0.24, rz: (r() - 0.5) * 0.24, taper: 0.72, cut: 0.22, studs: o.studs || 'top', solid: s * h > 1.2 }); }
}
export function stump(kit, x, y, z, s = 1) { kit.limb([x, y - 0.5, z], [x, y + 2.2 * s, z], 1.9 * s, 1.5 * s, BARK.oak, { n: 8, cap: true, top: '#c79a63', lumpy: 0.1, grad: 0.8 }); kit.limb([x, y + 2.2 * s, z], [x, y + 2.24 * s, z], 0.8 * s, 0.8 * s, '#b0824e', { n: 8, cap: true }); kit.solid(x, y, z, 2.8 * s, 2.2 * s, 2.8 * s, { cam: false }); }
export function log(kit, x, y, z, L, ry, s = 1) {
  const c = Math.cos(ry), d = Math.sin(ry), a = [x - c * L / 2, y + 1.1 * s, z - d * L / 2], b = [x + c * L / 2, y + 1.1 * s, z + d * L / 2];
  kit.limb(a, b, 1.35 * s, 1.15 * s, BARK.oak, { n: 8, cap: true, top: '#c79a63', facet: 0.08 }); kit.limb(b, a, 1.15 * s, 1.35 * s, BARK.oak, { n: 8, cap: true, top: '#c79a63' }); kit.slab(x + c, y + 2.05 * s, z + d, L * 0.4, 0.5, 1.7 * s, '#6c9a4c', { ry: -ry, solid: false }); kit.solid(x, y, z, L, 2.3 * s, 2.2 * s, { ry: -ry, cam: false });
}
export function mushrooms(kit, x, y, z, o = {}) {
  const r = rng(Math.floor(x * 7 + z * 13)), n = 3 + Math.floor(r() * 4), c = o.color || '#d5493b';
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * 2.2, h = 0.5 + r() * 1.3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; kit.limb([px, y, pz], [px, y + h, pz], 0.16, 0.12, '#f1e7d3', { n: 5, layer: 'detail', emit: o.emit ? 0.3 : 0 }); kit.limb([px, y + h - 0.08, pz], [px, y + h + 0.42, pz], 0.32 + h * 0.3, 0.08, c, { n: 7, layer: 'detail', emit: o.emit || 0, cap: true }); }
}

// ---------------- the Old Oak ----------------
// The biggest tree on the island. Steps wind up its trunk to a deck with a hut, 46 studs up.
export function oldOak(kit, x, y, z) {
  const r = rng(4242), bark = '#9c7450', pal = LEAF.oak, H = 74, P = [[x, y - 3, z], [x + 1.5, y + 18, z - 1], [x - 1, y + 38, z + 1.5], [x + 2, y + 58, z], [x + 1, y + H, z + 1]], W = [12.5, 8.6, 7.2, 6, 4.4];
  kit.tube(P, W, bark, { n: 11, lumpy: 0.09, top: shade(bark, 1.1), grad: 0.76, facet: 0.09, twist: 0.1 });
  for (let i = 0; i < 9; i++) {   // roots big enough to walk along
    const a = i / 9 * 6.28 + (r() - 0.5) * 0.35, L = 17 + r() * 12, c = Math.cos(a), s = Math.sin(a), k1 = [x + c * 12, y + 4.4, z + s * 12], k2 = [x + Math.cos(a + 0.14) * (12 + L * 0.5), y + 1.6, z + Math.sin(a + 0.14) * (12 + L * 0.5)], k3 = [x + Math.cos(a + 0.05) * (12 + L), y - 1.4, z + Math.sin(a + 0.05) * (12 + L)];
    if (Math.abs(a - 1.75) < 0.36) continue;   // (room for the steps)
    kit.tube([[x + c * 4, y + 15, z + s * 4], k1, k2, k3], [4.4, 3, 1.8, 0.5], bark, { n: 7, lumpy: 0.1 });
    kit.solid((k1[0] + k2[0]) / 2, y - 1, (k1[2] + k2[2]) / 2, Math.hypot(k2[0] - k1[0], k2[2] - k1[2]) + 2, 4, 3, { ry: -Math.atan2(k2[2] - k1[2], k2[0] - k1[0]), cam: false });
  }
  kit.solid(x, y - 2, z, 16, H, 16, { ry: 0.4 }); kit.solid(x, y - 2, z, 16, H, 16, { ry: 1.18 });
  const ends = [];
  for (let i = 0; i < 11; i++) {   // the great branches
    const lvl = i < 5 ? 0 : i < 9 ? 1 : 2, a = i * 2.4 + 0.5, from = mixp(P[3], P[4], lvl * 0.42), out = (36 - lvl * 9) * (0.85 + r() * 0.3), up = 9 + lvl * 9 + r() * 6;
    const m1 = [from[0] + Math.cos(a) * out * 0.35, from[1] + up * 0.5, from[2] + Math.sin(a) * out * 0.35], m2 = [from[0] + Math.cos(a + 0.12) * out * 0.7, from[1] + up * 0.8, from[2] + Math.sin(a + 0.12) * out * 0.7], e = [from[0] + Math.cos(a + 0.05) * out, from[1] + up, from[2] + Math.sin(a + 0.05) * out];
    kit.tube([from, m1, m2, e], [3.4, 2.6, 1.8, 0.9], bark, { n: 7 });
    for (const [q, b, l] of [[m1, a + 0.9, 13], [m2, a - 0.9, 14], [m2, a + 1.0, 11]]) { const t = [q[0] + Math.cos(b) * l, q[1] + 6 + r() * 3, q[2] + Math.sin(b) * l]; kit.limb(q, t, 1.3, 0.6, bark, { n: 6 }); ends.push([t, 8.5 + r() * 2.5]); }
    ends.push([e, 11 + r() * 3]);
  }
  for (const [e, R] of ends) heap(kit, r, e[0], e[1] + 3, e[2], R, R * 0.95, pal, { n: 3, rim: 5, sway: 0.45 });
  heap(kit, r, x, y + H + 26, z, 17, 19, pal, { n: 4, rim: 8, sway: 0.5 }); heap(kit, r, x + 8, y + H + 15, z - 7, 14, 14, pal, { n: 3, rim: 6 }); heap(kit, r, x - 9, y + H + 13, z + 6, 14, 14, pal, { n: 3, rim: 6 });
  // steps up the trunk: planks on brackets, a rope along the outside
  const DECK = 46, N = 50, wood = ['#c79a63', '#d6aa72', '#b98a55']; let last = null;
  for (let i = 0; i < N; i++) {
    const a = 1.75 + i * 0.2, top = y + 1 + (DECK - 1) * i / (N - 1), rr = 12.6 - 1.6 * Math.min(1, i / 14), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
    kit.box(px, top - 0.6, pz, 6.6, 0.6, 3.5, pick(r, wood), { ry: -a, studs: 'none', cam: false, bottom: true });
    kit.beam([x + Math.cos(a) * 7, top - 3.2, z + Math.sin(a) * 7], [x + Math.cos(a) * (rr + 2.2), top - 0.7, z + Math.sin(a) * (rr + 2.2)], 0.5, 0.5, '#7a5230');
    if (i % 3 === 0) { const q = [x + Math.cos(a) * (rr + 3), top + 3.1, z + Math.sin(a) * (rr + 3)]; kit.beam([q[0], top - 0.5, q[2]], q, 0.36, 0.36, '#7a5230'); if (last) kit.limb(last, q, 0.13, 0.13, '#d8c49a', { n: 4 }); last = q; if (i % 12 === 0) lantern(kit, q[0], q[1] + 0.2, q[2]); }
  }
  // the deck and its hut
  const dy = y + DECK;
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; if (i === 20) continue; kit.box(x + Math.cos(a) * 14, dy - 0.8 - (i % 3) * 0.05, z + Math.sin(a) * 14, 13, 0.8, 5.1, wood[i % 3], { ry: -a, studs: 'none', cam: false, bottom: true }); }
  for (let i = 0; i < 22; i++) { const a = (i + 0.5) / 22 * 6.28, b = (i + 1.5) / 22 * 6.28, p = [x + Math.cos(a) * 20, dy + 3.4, z + Math.sin(a) * 20], q = [x + Math.cos(b) * 20, dy + 3.4, z + Math.sin(b) * 20]; kit.beam([p[0], dy - 0.4, p[2]], p, 0.45, 0.45, '#7a5230'); kit.beam(p, q, 0.34, 0.34, '#94683a'); kit.beam([p[0], dy + 1.7, p[2]], [q[0], dy + 1.7, q[2]], 0.22, 0.22, '#94683a'); kit.solid((p[0] + q[0]) / 2, dy, (p[2] + q[2]) / 2, 0.6, 3.4, 5.9, { ry: -(a + b) / 2, cam: false }); if (i % 5 === 2) lantern(kit, p[0], p[1] + 0.2, p[2]); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + 0.2; kit.beam([x + Math.cos(a) * 6, dy - 12, z + Math.sin(a) * 6], [x + Math.cos(a) * 17.5, dy - 0.9, z + Math.sin(a) * 17.5], 0.9, 0.9, '#6f4a2c'); }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.7; kit.lamp(x + Math.cos(a) * 14, dy + 7, z + Math.sin(a) * 14, { glow: 0, r: 24, p: 0.5, always: true, color: '#ffe2b8' }); }
  return { deck: { x: x + 14, y: dy, z: z + 5 } };
}
export function lantern(kit, x, y, z, o = {}) {   // a small lantern standing on (or, with hang, hanging from) a point
  const b = o.hang ? y - 1.9 : y; if (o.hang) kit.beam([x, y, z], [x, y - 0.6, z], 0.08, 0.08, '#3a3530');
  kit.box(x, b, z, 0.9, 0.18, 0.9, '#3a3530', { studs: 'none', solid: false }); kit.box(x, b + 0.18, z, 0.62, 0.86, 0.62, '#ffd894', { studs: 'none', solid: false, emit: 0.25, night: 1, shade: false }); kit.box(x, b + 1.04, z, 0.98, 0.22, 0.98, '#3a3530', { studs: 'none', solid: false });
  kit.lamp(x, b + 0.7, z, { color: o.color, r: o.r || 24, p: o.p ?? 0.85, glow: o.glow ?? 5, always: o.always });
}
