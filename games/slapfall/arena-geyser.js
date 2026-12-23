// Slapfall's arena: the Geyser Terraces. Steps of red rock with small hot pools, tall banded rocks to hide behind, and three
// geysers that throw you up when they blow. All of it goes by the server's clock, so everyone sees the same.
import { TAU, rng, noise, blend, smooth, isle, strip, tuft, boulder, puffs, water } from './arena-ground.js';

const RED = ['#b4553a', '#c56a45', '#a1472f', '#d18457', '#b85f3f', '#e0a273'], CRUST = '#f0dfc0';

export function geyserTerraces(kit, land, o) {   // o: x, z, y, R, ways
  const { x: X, z: Z } = o, r = rng(919), H = 1.75, T = [[3, 4, 25.5, 1], [5, 8, 18, 4], [6, 11, 11.6, 9]].map(([a, b, R, s], i) => ({ x: X + a, z: Z + b, y: o.y + H * (i + 1), rad: q => R * (1 + 0.06 * Math.sin(q * 3 + s) + 0.04 * Math.sin(q * 5 + s * 2) + 0.02 * Math.sin(q * 11 + s)) }));
  const on = (x, z, m = 0) => { for (let i = 2; i >= 0; i--) if (Math.hypot(x - T[i].x, z - T[i].z) < T[i].rad(Math.atan2(z - T[i].z, x - T[i].x)) - m) return i; return -1; };
  const h0 = (x, z) => { const d = Math.hypot(x - X, z - Z), a = Math.atan2(z - Z, x - X); let y = o.y + (noise(x / 9, z / 9, 91) - 0.5) * 0.7 - smooth(29, 36, d) * 0.5; for (const w of o.ways) y += (w[1] - y) * smooth(0.36, 0.16, Math.abs(Math.atan2(Math.sin(a - w[0]), Math.cos(a - w[0])))) * smooth(24, 30, d); return y; };
  const h = (x, z) => { const i = on(x, z); return i < 0 ? h0(x, z) : T[i].y; };
  const POOLS = [[19, -4, 4, 0], [-13, 11, 4.6, 0], [15, 20, 3.3, 1], [-6.5, 2.5, 3.6, 1], [15.4, 8, 2.9, 1], [-26, -5, 3.6, -1]].map(([a, b, R, i]) => ({ x: X + a, z: Z + b, R, y: (i < 0 ? o.y : T[i].y) + 0.05, rad: q => R * (1 + 0.09 * Math.sin(q * 2 + a) + 0.06 * Math.sin(q * 3 + b)) }));
  const G = [{ x: X + 6, z: Z + 12, y: T[2].y + 1.1, r: 5, up: 90, out: 14, every: 24, first: 8, R: 2.2 }, { x: X - 17, z: Z - 2.5, y: T[0].y + 0.55, r: 3.2, up: 58, out: 11, every: 16, first: 3, R: 1.15 }, { x: X + 23, z: Z - 14, y: o.y + 0.55, r: 3.2, up: 62, out: 11, every: 20, first: 13, R: 1.15 }];
  // the ground takes the colours of the pools: a pale crust, then orange, then rock
  const tint = (x, z, c) => { for (const p of [...POOLS, ...G.map(g => ({ x: g.x, z: g.z, rad: () => g.R + 0.6 }))]) { const a = Math.atan2(z - p.z, x - p.x), d = Math.hypot(x - p.x, z - p.z) - p.rad(a) - (noise(x / 1.8, z / 1.8, 93) - 0.5) * 1.6; if (d < 6) c = blend(blend(c, '#dd8a3c', smooth(4.2, 1.6, d) * 0.75), CRUST, smooth(1.9, 0.6, d)); } return c; };
  const col = (x, z) => tint(x, z, blend(blend('#c1683f', '#d68a58', noise(x / 7, z / 7, 92)), '#a9502f', smooth(0.58, 0.8, noise(x / 3.2, z / 3.2, 94)) * 0.6));
  const I = isle(kit, land, { x: X, z: Z, R: o.R, seed: 59, wob: 0.09, h: h0, col, side: ['#a84e31', '#7d3825'], earth: '#93432c', rock: ['#b4583a', '#94452f', '#cd7f55', '#8a3f2c'], drip: 0, loose: 6, step: 2.1, roots: 0 });
  T.forEach((t, i) => {
    const n = Math.round(TAU * t.rad(0) / 1.5), at = (a, k, y) => { const d = t.rad(a) * k; return [t.x + Math.cos(a) * d, y, t.z + Math.sin(a) * d]; }, low = t.y - H, L = (k, y, w = 0) => Array.from({ length: n }, (_, e) => { const a = e / n * TAU, p = at(a, 1, y); return [p[0] + Math.cos(a) * (k + (r() - 0.5) * w), p[1], p[2] + Math.sin(a) * (k + (r() - 0.5) * w)]; });
    let last = [[t.x, t.y, t.z]]; for (let k = 1, m = Math.round(t.rad(0) / 1.9); k <= m; k++) { const c = Math.max(6, Math.round(n * k / m)), Q = Array.from({ length: c }, (_, e) => { const a = e / c * TAU; return at(a, k / m, t.y); }); strip(kit, Q, last, p => (k === m ? (q => blend(q, CRUST, 0.55))(col(p[0], p[2])) : col(p[0], p[2])), { j: 0.025, layer: 'rock' }); last = Q; }
    // its edge: bands of rock, one hanging over the other
    const B = [[0.95, low - 1.2], [0.8, low + 0.15], [0.5, low + 0.5], [0.72, low + 0.62], [0.42, low + 1.05], [0.3, low + 1.12], [0.42, low + 1.3], [0.34, t.y - 0.06]]; let q = L(...B[0], 0.3); for (let e = 1; e < B.length; e++) { const p = L(...B[e], 0.14), c = e > 5 ? CRUST : RED[(e + i * 2) % 6]; strip(kit, q, p, () => c, { j: 0.06 }); q = p; } strip(kit, q, last, () => CRUST, { j: 0.04 });
    land.fill((a, b) => (Math.hypot(a - t.x, b - t.z) < t.rad(Math.atan2(b - t.z, a - t.x)) - 0.2 ? t.y : null), [t.x - 30, t.z - 30, t.x + 30, t.z + 30]);
  });
  for (const p of POOLS) pool(kit, r, p); G.forEach((g, i) => vent(kit, r, land, g, g.y - (i ? 0.55 : 1.1)));
  // tall banded rocks, an arch, boulders
  for (const [a, b, w, y] of [[-12, -15, 3.4, 11], [27, 9, 3.6, 13], [24.4, 13.4, 2.6, 8.5], [-15.5, 21, 3.6, 12], [-3, 29.5, 3, 9], [11, -12, 2.8, 7.5], [-20, -13.5, 2.4, 6.5], [15, 27.6, 2.7, 8]]) hoodoo(kit, r, X + a, h(X + a, Z + b), Z + b, w, y);
  bow(kit, r, X - 27, Z + 9, X - 17.5, Z + 16.5, h);
  for (const [a, b, s] of [[6, -22, 1.7], [-28, 2.5, 1.2], [30, -4, 1.5], [6, 30, 1.4], [-9, -24.5, 1.1]]) boulder(kit, X + a, h(X + a, Z + b), Z + b, s * 1.4, s, s * 1.1, RED, {});
  for (let i = 0, n = kit.low ? 90 : 380; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 35, x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d; if (!I.inside(x, z, 1) || on(x, z) !== on(x, z, 1.2) || noise(x / 6, z / 6, 95) < 0.5 || POOLS.some(p => Math.hypot(x - p.x, z - p.z) < p.R + 1.5) || G.some(p => Math.hypot(x - p.x, z - p.z) < 5)) continue; tuft(kit, x, h(x, z), z, 0.6 + r() * 0.9, '#b9824a', '#e6cf85', r, 5); }
  steam(kit, POOLS, G, o.y);
  return { ...I, h, geysers: G.map(({ x, y, z, r, up, out, every, first }) => ({ x, y, z, r, up, out, every, first })) };
}
function pool(kit, r, p) {   // a rim of pale crust, orange inside, and hot water
  const n = 26, L = (k, y, w = 0) => Array.from({ length: n }, (_, e) => { const a = e / n * TAU, d = p.rad(a) + k + (r() - 0.5) * w; return [p.x + Math.cos(a) * d, p.y + y, p.z + Math.sin(a) * d]; }), B = [[1, -0.15, '#e2b67c'], [0.55, 0.26, CRUST], [0.12, 0.36, '#fbf1dc'], [-0.2, 0.2, '#eda84c'], [-0.75, 0.05, '#dd7f33'], [-1.3, 0.02, '#4fae8f']]; let q = L(B[0][0], B[0][1], 0.3); for (let e = 1; e < B.length; e++) { const t = L(B[e][0], B[e][1], e < 4 ? 0.18 : 0); strip(kit, q, t, () => B[e][2], { j: 0.05 }); q = t; } strip(kit, q, [[p.x, p.y + 0.02, p.z]], () => '#2a8f93', { j: 0 });
  water(kit, p.x, p.y + 0.17, p.z, a => p.rad(a) - 0.12, ['#8fe0c8', '#1d8fa6'], { clear: 0.18, thick: 0.82, hot: 1 });
}
function vent(kit, r, land, g, low) {   // a low cone with a hole in it
  const n = 20, R = g.R, up = g.y - low, L = (d, y, w) => Array.from({ length: n }, (_, e) => { const a = e / n * TAU, q = d * (1 + Math.sin(a * 3 + g.x) * 0.05 + (r() - 0.5) * w); return [g.x + Math.cos(a) * q, y, g.z + Math.sin(a) * q]; }), B = [[R + 2.5, low - 0.1, '#d9935a'], [R + 1.9, low + up * 0.35, '#e2ab72'], [R + 1.7, low + up * 0.42, '#efd3a4'], [R + 0.95, low + up * 0.8, CRUST], [R + 0.4, low + up + 0.12, '#fff6e4'], [R, low + up, '#e39a45'], [R - 0.25, low + up - 0.5, '#c06a30'], [R * 0.5, low + up - 1.4, '#4a2a20']]; let q = L(B[0][0], B[0][1], 0.08); for (let i = 1; i < B.length; i++) { const t = L(B[i][0], B[i][1], 0.05); strip(kit, q, t, () => B[i][2], { j: 0.07, layer: 'rock' }); q = t; } strip(kit, q, [[g.x, low + up - 1.4, g.z]], () => '#2c1a16', { layer: 'rock' });
  water(kit, g.x, g.y - 0.12, g.z, () => R + 0.1, ['#a8ead6', '#1b7d92'], { clear: 0.4, thick: 0.9, hot: 1 }); land.fill((a, b) => { const d = Math.hypot(a - g.x, b - g.z); return d < R + 1 ? g.y - 0.1 : d < R + 2 ? low + up * 0.5 : null; }, [g.x - 7, g.z - 7, g.x + 7, g.z + 7]);
}
function hoodoo(kit, r, x, y, z, w, H) {   // soft bands worn thin, hard ones standing out, a wide stone on top
  const n = 11, s = x * 0.37 + z, sx = (r() - 0.5) * 0.14 * H * 0.3, at = (d, yy, k) => Array.from({ length: n }, (_, e) => { const a = e / n * TAU, q = d * (0.88 + noise(Math.cos(a) * 1.3 + s + 50, Math.sin(a) * 1.3 + k * 0.5 + 50, 96) * 0.26); return [x + sx * yy / H + Math.cos(a) * q, y + yy, z + Math.sin(a) * q * 0.92]; }); let last = at(w * 0.72, -0.9, 0), q = 0, k = 1; const c0 = Math.floor(r() * 6);
  while (q < H * 0.8) { const t = 0.55 + r() * 0.75, d = w / 2 * (1.2 - 0.62 * q / H) * (k % 2 ? 0.94 : 1.12), c = RED[(k + c0) % 6]; for (const [e, f] of [[q + 0.08, 0.95], [q + t * 0.5, 1.03], [q + t, 0.95]]) { const L = at(d * f, e, k); strip(kit, last, L, () => c, { j: 0.06 }); last = L; } q += t; k++; }
  for (const [d, yy, c] of [[0.36, 0.8, RED[2]], [0.62, 0.84, '#8f4630'], [0.68, 0.92, '#a65638'], [0.46, 1, '#c67a50']]) { const L = at(w * d, H * yy + 0.1, 40); strip(kit, last, L, () => c, { j: 0.07 }); last = L; } strip(kit, last, [[x + sx, y + H + 0.35, z]], () => '#d08a5e');
  kit.solid(x, y - 1, z, w * 1.08, H * 0.35 + 1, w, {}); kit.solid(x + sx * 0.5, y, z, w * 0.84, H * 0.8, w * 0.76, {}); kit.solid(x + sx, y + H * 0.82, z, w * 1.12, H * 0.17, w * 1.02, {}); kit.occ.box(x, y + H / 2, z, w * 0.28, H / 2, w * 0.28, null);
}
function bow(kit, r, x0, z0, x1, z1, h) {   // a rock arch you can walk under, and over if you get up there
  const n = 14, y0 = h(x0, z0), y1 = h(x1, z1), L = Math.hypot(x1 - x0, z1 - z0), c = (x1 - x0) / L, s = (z1 - z0) / L, m = 9; let last = null; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n), k = Math.cos(a), px = (x0 + x1) / 2 + k * c * L / 2, pz = (z0 + z1) / 2 + k * s * L / 2, py = y0 + (y1 - y0) * i / n - 1.6 + Math.sin(a) * 10, R = 1.65 + Math.abs(k) * 0.9 + (noise(i * 1.3, 5, 97) - 0.5) * 0.5, tx = Math.sin(a), ty = k * -1.2, tl = Math.hypot(tx, ty), Q = Array.from({ length: m }, (_, e) => { const b = e / m * TAU, u = Math.cos(b) * R * (0.9 + noise(e * 2, i * 0.7, 98) * 0.2), v = Math.sin(b) * R * 0.95; return [px - c * u * (ty / tl) - s * v, py + u * tx / tl, pz - s * u * (ty / tl) + c * v]; }); if (last) strip(kit, last, Q, p => blend(RED[Math.floor(p[1] * 1.1 + 40) % 6], '#c56a45', 0.35), { j: 0.07 }); last = Q; if (i) { const top = py + R * 0.75, d = Math.abs(k) > 0.8; kit.solid(px, d ? Math.min(y0, y1) - 1 : py - R * 0.8, pz, d ? R * 1.9 : L / n * 1.7, d ? top - Math.min(y0, y1) + 1 : top - py + R * 0.8, R * 1.7, { ry: -Math.atan2(s, c), cam: false }); } }
}
// Steam over the pools, bubbles for 3 seconds before a geyser blows, and the water that goes up
function steam(kit, pools, G, y) {
  const S = [], r = rng(5), low = kit.low; for (const p of [...pools, ...G]) for (let i = 0, n = low ? 3 : 6; i < n; i++) S.push([p.x, p.y, p.z, p.R, r() * TAU, Math.sqrt(r()), r(), 0.5 + r() * 0.5]); const c = { x: G[0].x, y, z: G[0].z };
  puffs(kit, S.length, '#ffffff', c, (i, t, q) => { const [x, yy, z, R, a, d, f, v] = S[i], k = (f + t * v * 0.16) % 1; q.x = x - c.x + Math.cos(a) * d * R * 0.75 + Math.sin(t * 0.4 + a) * k * 1.2 + k * 1.4; q.z = z - c.z + Math.sin(a) * d * R * 0.75; q.y = yy - y + 0.4 + k * (4 + R * 0.7); q.s = 1.6 + k * 4.2; q.a = 0.3 * Math.min(1, k * 5) * (1 - k); }, { far: 190, R: 60 });
  G.forEach((g, gi) => {
    const big = g.up > 80, N = Math.round((big ? 150 : 70) * (low ? 0.5 : 1)), top = big ? 44 : 19, F = Array.from({ length: N }, () => [r(), r() * TAU, Math.sqrt(r()), 0.55 + r() * 0.45, r()]), ph = t => { const k = (t - g.first) % g.every; return k < 0 ? k + g.every : k; };
    puffs(kit, N, '#f4fbfb', { x: g.x, y: g.y, z: g.z }, (i, t, q) => {
      const p = ph(t), [f, a, d, v, e] = F[i], left = g.every - p; if (left < 3 && i < N * 0.3) { const k = (f + p * (1.1 + e)) % 1, w = Math.min(1, (3 - left) / 0.8); q.x = Math.cos(a) * d * g.R * 0.8; q.z = Math.sin(a) * d * g.R * 0.8; q.y = 0.1 + Math.sin(k * Math.PI) * (0.6 + e * 1.2 + (3 - left) * 0.4); q.s = (big ? 0.9 : 0.6) * (0.6 + e * 0.6); q.a = 0.85 * w * Math.sin(k * Math.PI); return; }
      const born = f * 1.9, k = (p - born) / (big ? 3.4 : 2.4); if (k < 0 || k > 1) return; const V = top * v * (1 - f * 0.35), up = Math.min(1, k * 2.4), rise = V * (1 - (1 - up) * (1 - up)) - Math.max(0, k - 0.42) * V * 0.55, w = g.R * (0.3 + k * 2.4) * d; q.x = Math.cos(a) * w + k * k * 3; q.z = Math.sin(a) * w; q.y = Math.max(0.2, rise); q.s = (big ? 2.4 : 1.4) * (0.7 + k * 2.6 + e * 0.5); q.a = 0.75 * Math.min(1, k * 14) * Math.pow(1 - k, 1.2);
    }, { far: 260, R: 55 });
  });
}
