// Slapfall's arena: the Meadow, the island in the middle. A huge old oak you can run through, a swing, a circle of standing
// stones, low walls and flowers.
import { TAU, THREE, CLOTH, STONE, WOOD, ROPE, rng, noise, pick, blend, shade, smooth, isle, tri, blob, bush, tuft, flower, boulder, menhir, dryWall, stitch } from './arena-ground.js';

export const OAK = { x: 1, z: -7, turn: -0.74 };   // turn: which way the hollow runs (it looks at the windmill)
const FIELD = ['#b3aea1', '#a29d92', '#c0baac', '#979389'], RING = { x: 17, z: 31, r: 10.5 }, BARK = '#9a7655', LEAVES = ['#2f6b34', '#418641', '#5da247', '#83bb50', '#b0d362'];
const lineD = (x, z, L) => { let b = 1e9; for (let i = 1; i < L.length; i++) { const [a, c] = L[i - 1], dx = L[i][0] - a, dz = L[i][1] - c, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - c) * dz) / (dx * dx + dz * dz))); b = Math.min(b, Math.hypot(x - a - dx * t, z - c - dz * t)); } return b; };

// ways: where the bridges arrive, [angle, height]
export function meadow(kit, land, ways) {
  const r = rng(71), R = 58, seed = 3, P = [], u = [Math.cos(OAK.turn), Math.sin(OAK.turn)];
  const h = (x, z) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x); let y = 1.1 + (noise(x / 19, z / 19, 4) - 0.5) * 2.6 + 2.2 * smooth(25, 6, Math.hypot(x - OAK.x, z - OAK.z)) - 0.9 * smooth(40, 60, d);
    y += (1.4 - y) * smooth(13, 9, Math.hypot(x - RING.x, z - RING.z));
    for (const w of ways) { const k = smooth(0.24, 0.1, Math.abs(Math.atan2(Math.sin(a - w[0]), Math.cos(a - w[0])))) * smooth(34, 50, d); y += (w[1] - y) * k; }
    return y;
  };
  for (const w of ways) { const a = w[0], e = [Math.cos(a) * 60, Math.sin(a) * 60], m = [Math.cos(a + 0.16) * 36, Math.sin(a + 0.16) * 36], s = Math.cos(a) * u[0] + Math.sin(a) * u[1] > 0 ? 1 : -1; P.push([e, [Math.cos(a) * 48, Math.sin(a) * 48], m, [OAK.x + u[0] * s * 15, OAK.z + u[1] * s * 15]]); }
  P.push([[OAK.x - u[0] * 16, OAK.z - u[1] * 16], [OAK.x + u[0] * 16, OAK.z + u[1] * 16]]);
  const path = (x, z) => { let b = 1e9; for (const L of P) b = Math.min(b, lineD(x, z, L)); return b - 2.2 - (noise(x / 5, z / 5, 8) - 0.5) * 2.4; };
  const col = (x, z) => {
    const n = noise(x / 13, z / 13, 2) * 0.65 + noise(x / 4.5, z / 4.5, 6) * 0.35; let c = blend(blend('#55893c', '#8bb352', smooth(0.25, 0.75, n)), '#b9c063', smooth(0.62, 0.85, noise(x / 9, z / 9, 15)) * 0.45);
    const od = Math.hypot(x - OAK.x, z - OAK.z), rd = Math.abs(Math.hypot(x - RING.x, z - RING.z) - 4.6); c = blend(c, '#8a7a4e', smooth(16, 9, od) * 0.6); c = blend(c, '#9b8a5a', smooth(2.4, 0.5, rd) * 0.45);
    return blend(c, blend('#b39362', '#a18152', n), smooth(1.3, -0.6, path(x, z)) * 0.92);
  };
  const I = isle(kit, land, { x: 0, z: 0, R, seed, wob: 0.075, h, col, side: ['#5c8c3a', '#4a5a2c'], earth: '#7d5c3e', rock: ['#8d7d6c', '#7c6f63', '#958574', '#70655c'], depth: 56, drip: 3.4, loose: 7, step: 2.5 });
  oak(kit, h); const swing = hang(kit, h);
  ring(kit, r, h);
  // low walls, broken in places
  const arc = (R0, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, d = R0 + Math.sin(i * 1.7) * 0.8; return [Math.cos(a) * d, Math.sin(a) * d]; });
  for (const w of [arc(41, 2.05, 2.5, 5), arc(43, -2.72, -2.35, 4), arc(42, -1.62, -1.12, 5), arc(44, -0.32, 0.12, 5), arc(29, 3.35, 3.75, 3)]) { dryWall(kit, w, 3, FIELD, h, r); for (const [x, z] of [w[0], w[w.length - 1]]) for (let i = 0; i < 3; i++) boulder(kit, x + (r() - 0.5) * 4, h(x, z) + 0.1, z + (r() - 0.5) * 4, 0.7 + r() * 0.5, 0.5 + r() * 0.3, 0.6 + r() * 0.4, STONE, { detail: 0, solid: false }); }
  for (const [x, z, s] of [[-33, -31, 2.4], [48, -13, 1.9], [-46, 15, 2.2], [8, -50, 2.1], [31, 40, 1.7], [-14, 47, 2]]) { boulder(kit, x, h(x, z), z, s * 1.4, s * 1.25, s, STONE, { moss: '#6b9443' }); boulder(kit, x + s * 1.5, h(x + s, z), z + s * 0.6, s * 0.6, s * 0.5, s * 0.6, STONE, { moss: '#6b9443', solid: false }); }
  rug(kit, h, -28, 33); hives(kit, r, h, 33, -31);
  // bushes, grass and flowers where nothing else is
  const free = (x, z, m) => { if (!I.inside(x, z, 1.4) || path(x, z) < m || Math.hypot(x - OAK.x, z - OAK.z) < 12) return false; let ok = true; kit.solids.near(x - m, z - m, x + m, z + m, () => { ok = false; }); return ok; };
  for (const [x, z, s] of [[-39, -26, 1.2], [38, -37, 1.3], [43, 27, 1.1], [-40, 26, 1.3], [-19, -49, 1.2], [26, -46, 1]]) bush(kit, x, h(x, z), z, s, LEAVES, r);
  const beds = [[-27, -24, 12, ['#d8483a', '#e2604c']], [30, -27, 11, ['#4a6fc4', '#6f8fdc', '#f3ead7']], [-17, 39, 10, ['#f6f1e4', '#f6f1e4', '#e9c74a']], [41, 14, 9, ['#e0a526', '#f1c84e']], [-45, -4, 10, ['#c96a9a', '#e59abd', '#f3ead7']], [3, 47, 8, ['#d8483a', '#f3ead7']], [-6, -41, 9, ['#8a6cc0', '#a98cd6']]];
  for (const [x, z, R0, cs] of beds) for (let i = 0, n = kit.low ? 30 : 110; i < n; i++) { const a = r() * TAU, d = Math.pow(r(), 0.65) * R0 * (0.7 + noise(a * 2, x, 3) * 0.6), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz, 0.4)) flower(kit, px, h(px, pz), pz, 0.95 + r() * 0.35, pick(r, cs), r, { n: 5 + Math.floor(r() * 2) }); }
  for (let i = 0, n = kit.low ? 900 : 4600; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 60, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 0.3) || noise(x / 8, z / 8, 22) < 0.3 + r() * 0.3) continue; const c = col(x, z), s = noise(x / 6, z / 6, 23); tuft(kit, x, h(x, z), z, 0.5 + s * s * 1.5, c, blend(c, '#cfdc7a', 0.2 + r() * 0.3), r, 4); }
  for (const [x, z] of [[OAK.x + 11, OAK.z + 9], [OAK.x - 12, OAK.z - 5]]) shrooms(kit, r, x, h, z);
  return { ...I, swing };
}

// ---------------- the oak ----------------
function oak(kit, h0) {
  const r = rng(404), { x: X, z: Z, turn } = OAK, G = h0(X, Z), c = Math.cos(turn), s = Math.sin(turn), W = 3.7, H = 11, TOP = 25, at = (a, b, y) => [X + c * a - s * b, G + y, Z + s * a + c * b];   // a: along the hollow, b: to its side
  const rad = (a, y) => (6.6 + 4.6 * Math.exp(-(y + 1.5) / 3) + 1.5 * smooth(17, TOP, y)) * (1 + 0.05 * Math.sin(a * 9 + y * 0.13) + 0.035 * Math.sin(a * 17 - y * 0.21) + 0.15 * Math.sin(a * 5 + 0.6) * Math.exp(-Math.max(0, y) / 4)), wide = y => (y >= H ? 0 : W * Math.pow(1 - Math.pow(Math.max(0, y) / H, 2), 0.52));
  const turnAt = (y, back) => { let p = 0; for (let i = 0; i < 6; i++) p = Math.asin(Math.min(0.95, wide(y) / rad(back ? Math.PI - p : p, y))); return p; }, turnAtL = (y, back) => { let p = 0; for (let i = 0; i < 6; i++) p = Math.asin(Math.min(0.95, wide(y) / rad(back ? Math.PI + p : -p, y))); return p; };
  const rows = []; for (let i = 0; i <= 11; i++) rows.push(i ? H * Math.sin(i / 11 * Math.PI / 2) : -1.6); for (let y = H + 1.7; y <= TOP; y += 1.9) rows.push(y);
  const N = 20, bark = (y, a) => { const v = Math.sin(a * 9 + y * 0.13); return shade(blend(BARK, v > 0.2 ? '#a98560' : '#6f5139', Math.abs(v) * 0.55), 0.8 + 0.2 * smooth(-1, 8, y)); }, moss = (y, a, cc) => (y < 5 && Math.sin(a * 2.3 + 1) > 0.1 ? blend(cc, '#6f8f45', 0.55 * (1 - y / 5)) : cc);
  const side = (y, q) => { const L = []; for (let i = 0; i <= N; i++) { const t = i / N, a = q > 0 ? turnAt(y, 0) + (Math.PI - turnAt(y, 1) - turnAt(y, 0)) * t : -turnAtL(y, 0) - (Math.PI - turnAtL(y, 1) - turnAtL(y, 0)) * t, R = rad(a, y); L.push([...at(Math.cos(a) * R, Math.sin(a) * R, y), a, y]); } return L; };
  for (const q of [1, -1]) for (let j = 1; j < rows.length; j++) {
    const A = side(rows[j - 1], q), B = side(rows[j], q), cc = p => moss(p[4], p[3], bark(p[4], p[3]));
    for (let i = 0; i < N; i++) { const k = 1 + (r() - 0.5) * 0.09, f = (a, b, d) => (q > 0 ? tri(kit, a, d, b, [cc(a), cc(d), cc(b)], { k }) : tri(kit, a, b, d, [cc(a), cc(b), cc(d)], { k })); f(A[i], A[i + 1], B[i]); f(A[i + 1], B[i + 1], B[i]); }
    if (rows[j - 1] < H) for (let e = 0, M = 6; e < M; e++) {   // inside
      const l = (p, w, t) => { const y = p[0][4], a0 = Math.cos(p[0][3]) * rad(p[0][3], y), a1 = Math.cos(p[N][3]) * rad(p[N][3], y), a = a0 + (a1 - a0) * t, b = q * (wide(y) + (t > 0 && t < 1 ? 0.5 * Math.sin(t * Math.PI) * Math.sin(t * 9 + y) * Math.min(1, wide(y)) : 0)); void w; return at(a, b, y); }, d = (t, y) => shade(blend('#a57d55', '#5c4230', Math.min(1, y / H + 0.12) * 0.75), 1 - 0.28 * Math.sin(t * Math.PI));
      const t0 = e / M, t1 = (e + 1) / M, y0 = rows[j - 1], y1 = rows[j], a = l(A, 0, t0), b = l(A, 0, t1), g = l(B, 0, t1), f = l(B, 0, t0), k = 1 + (r() - 0.5) * 0.12;
      if (q > 0) { tri(kit, a, b, g, [d(t0, y0), d(t1, y0), d(t1, y1)], { k }); tri(kit, a, g, f, [d(t0, y0), d(t1, y1), d(t0, y1)], { k }); } else { tri(kit, a, g, b, [d(t0, y0), d(t1, y1), d(t1, y0)], { k }); tri(kit, a, f, g, [d(t0, y0), d(t0, y1), d(t1, y1)], { k }); }
    }
  }
  for (const e of [0, 1]) {   // the healed bark around both ways in
    const L = [], ys = [-1, 1, 3, 5, 6.8, 8.4, 9.6, 10.5, 10.95]; for (const y of ys) { const a = turnAt(y, e), R = rad(e ? Math.PI - a : a, y); L.push(at((e ? -1 : 1) * (Math.cos(a) * R + 0.1), wide(y) + 0.32, y)); } const a1 = rad(e ? Math.PI : 0, H); L.push(at((e ? -1 : 1) * (a1 + 0.15), 0, H + 0.35)); for (const y of ys.slice().reverse()) { const a = turnAtL(y, e), R = rad(e ? Math.PI + a : -a, y); L.push(at((e ? -1 : 1) * (Math.cos(a) * R + 0.1), -wide(y) - 0.32, y)); }
    kit.tube(L, L.map((_, i) => 0.62 + 0.18 * Math.sin(i * 2.1)), '#a5815c', { n: 7, facet: 0.08, shade: false });
  }
  for (const q of [1, -1]) { kit.solid(...at(0, q * 5.1, -2), 13.4, H + 2, 2.7, { ry: -turn }); kit.solid(...at(0, q * 7.2, -2), 9.4, TOP, 2.6, { ry: -turn }); kit.solid(...at(0, q * 8.8, -2), 4, 5, 1.6, { ry: -turn }); }
  kit.solid(...at(0, 0, H - 0.8), 13, TOP - H + 0.8, 11.4, { ry: -turn }); for (const q of [1, -1]) kit.occ.box(...at(0, q * 5.6, 5), 1.6, 6, 1.6, null); kit.occ.box(...at(0, 0, (H + TOP) / 2 + 1), 3.4, (TOP - H) / 2 - 1, 3.4, null);
  // roots
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + 0.2 + (r() - 0.5) * 0.2; if (Math.abs(Math.sin(a)) < 0.5) continue; const L = 7 + r() * 7, b = a + (r() - 0.5) * 0.5, R = rad(a, 1.5), q = d => at(Math.cos(a) * R * 0.85 + Math.cos(b) * d, Math.sin(a) * R * 0.85 + Math.sin(b) * d, 0), g = p => h0(p[0], p[2]);
    const p0 = q(0), p1 = q(L * 0.35), p2 = q(L * 0.7), p3 = q(L); kit.tube([[p0[0], G + 3.4, p0[2]], [p1[0], g(p1) + 0.75, p1[2]], [p2[0], g(p2) + 0.25, p2[2]], [p3[0], g(p3) - 0.6, p3[2]]], [1.7, 1.15, 0.75, 0.3], BARK, { n: 7, lumpy: 0.1, facet: 0.08, shade: false }); kit.solid((p1[0] + p0[0]) / 2, g(p1) - 1, (p1[2] + p0[2]) / 2, L * 0.4, 2.3, 1.8, { ry: -(turn + b), cam: false });
  }
  // branches and leaves
  const bough = (P, R) => kit.tube(P, R, BARK, { n: 8, top: '#a5815c', facet: 0.08, lumpy: 0.07 }), pt = (a, d, y) => [X + Math.cos(a) * d, G + y, Z + Math.sin(a) * d], heap = (p, R, q) => blob(kit, p[0], p[1] + 1.5, p[2], R, R * (q || 0.7), R, LEAVES, { leaves: kit.low ? 40 : 190, seed: p[0] * 0.7 + p[2], sway: 0.35, leaf: 1.7 });
  for (let i = 0; i < 5; i++) {   // five great boughs, each forks into two low ones and one that goes on up
    const a = i / 5 * TAU + 0.5 + (r() - 0.5) * 0.22, f = pt(a, 10.5 + r() * 1.5, TOP + 5 + r() * 2); bough([pt(a, 1.5, TOP - 7), pt(a, 4.6, TOP - 0.5), pt(a - 0.06, 7.6, TOP + 2.6), f], [3.6, 3.3, 2.6, 2]);
    for (const q of [-1, 1]) { const b = a + q * (0.34 + r() * 0.06), d = 20 + r() * 4.5, y = 32 + r() * 5, e = pt(b, d, y), m = pt(b - q * 0.06, 15.5, (TOP + 6 + y) / 2 - 1.2); bough([f, m, e], [1.75, 1.25, 0.5]); const g = pt(b + q * 0.24, 16.5, y + 2.5); bough([m, [(m[0] + g[0]) / 2, (m[1] + g[1]) / 2 - 0.4, (m[2] + g[2]) / 2], g], [0.9, 0.7, 0.4]); heap(e, 8.2 + r() * 1.8, 0.64); }
    const e = pt(a + 0.2, 10 + r() * 3.5, 45 + r() * 4); bough([f, pt(a + 0.12, 12, TOP + 13), e], [1.6, 1.15, 0.5]); heap(e, 9.6 + r() * 1.6);
  }
  bough([pt(0, 0, TOP - 5), pt(1, 1.5, TOP + 9), pt(0.4, 3, 50)], [3.4, 2.2, 0.8]); heap(pt(0.4, 3, 53), 10); heap(pt(3.4, 7, 40), 9); heap(pt(0.3, 8, 39), 9);
}
// The swing: a board on two ropes, from a long bough on the oak's east side
function hang(kit, h0) {
  const px = OAK.x + 20.5, pz = OAK.z + 3, G = h0(px, pz), top = G + 19.4, L = top - G - 2.2; kit.tube([[OAK.x + 4, G + 19, OAK.z], [OAK.x + 11, G + 21.4, OAK.z + 1.4], [px + 3.4, top + 0.5, pz + 0.3], [px + 7, top + 1.2, pz - 0.6]], [2, 1.35, 0.85, 0.4], BARK, { n: 7, facet: 0.08, shade: false }); blob(kit, px + 8.2, top + 2, pz - 0.8, 4, 2.7, 3.7, LEAVES, { leaves: 60, seed: 12, leaf: 1.4 });
  for (const e of [-1.8, 1.8]) kit.tube([[px + e, top + 1.5, pz], [px + e, top + 0.6, pz + 1], [px + e, top - 0.4, pz], [px + e, top + 0.6, pz - 1], [px + e, top + 1.5, pz]], [0.17, 0.17, 0.17, 0.17, 0.17], ROPE, { n: 5 });
  const g = kit.moving(k => {
    for (const e of [-1.8, 1.8]) { k.tube([[e, -0.3, 0], [e, -L + 0.1, 0]], [0.12, 0.12], ROPE, { n: 5 }); k.tube([[e, -L + 0.25, 0], [e, -L - 0.62, 0]], [0.26, 0.2], ROPE, { n: 6 }); k.tube([[e, -L - 0.6, 0], [e, -L - 1.2, 0.05]], [0.1, 0.2], '#e2cfa2', { n: 5 }); }
    k.slab(0, -L - 0.38, 0, 4.9, 0.38, 1.9, '#a5764a', { cut: 0.12, taper: 0.97 }); for (const e of [-0.45, 0.35]) k.box(0, -L + 0.005, e, 4.5, 0.02, 0.06, '#7a5230', { layer: 'detail' });
  }); g.position.set(px, top, pz);
  const a = t => 0.4 * Math.sin(t * TAU / 7.2); kit.animate((dt, t) => { g.rotation.x = -a(t); });
  return { w: 4.9, h: 0.4, d: 1.9, at: t => { const q = a(t); return { x: px, y: top - L * Math.cos(q), z: pz + L * Math.sin(q) }; } };
}
// ---------------- the standing stones ----------------
function ring(kit, r, h) {
  const { x, z, r: R } = RING, n = 9, cs = ['#a5a49c', '#96958e', '#b3b1a7'], stone = (px, pz, w, H, d, ry, o = {}) => menhir(kit, px, h(px, pz), pz, w, H, d, ry, cs, { moss: '#7c9a4e', lx: (r() - 0.5) * 0.9, lz: (r() - 0.5) * 0.7, ...o });
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + 0.3, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, ry = -a + Math.PI / 2; if (i === 4) continue;
    if (i === 6) { const y = h(px, pz); boulder(kit, px + 1.5, y, pz, 4.6, 2.1, 1.9, cs, { moss: '#7c9a4e', seed: 5, detail: 2 }); continue; }
    stone(px, pz, 3.3 + r() * 0.8, i < 2 ? 8.4 : 6 + r() * 3, 2 + r() * 0.5, ry, i < 2 ? { lx: 0, lz: 0, taper: 0.86 } : {});
  }
  const a = 0.3, b = TAU / n + 0.3, m = [(Math.cos(a) + Math.cos(b)) / 2 * R + x, (Math.sin(a) + Math.sin(b)) / 2 * R + z], y = Math.min(h(x + Math.cos(a) * R, z + Math.sin(a) * R), h(x + Math.cos(b) * R, z + Math.sin(b) * R)) + 8.3; kit.slab(m[0], y, m[1], 10.6, 1.05, 2.9, cs[1], { ry: -(a + b) / 2 + Math.PI / 2, cut: 0.2, taper: 1.04, solid: true }); kit.slab(m[0], y + 1.05, m[1], 11, 0.8, 3, cs[2], { ry: -(a + b) / 2 + Math.PI / 2, cut: 0.24, taper: 0.88, top: '#7f9a55', solid: true });
  const g = h(x, z); kit.slab(x, g - 0.6, z, 6, 1.9, 4, '#b3b1a7', { ry: 0.4, cut: 0.2, taper: 0.93, solid: false, top: '#c2c0b5' }); kit.solid(x, g - 1, z, 5.6, 2.3, 3.7, { ry: 0.4, cam: false }); for (const [q, d] of [[0.9, 0.62], [1.35, 0.4]]) kit.ring(x, g + 1.33, z, q - 0.16, q, 16, () => '#8f8e86', { gap: 0, layer: 'detail', turn: d }); kit.ring(x, g + 1.33, z, 0, 0.36, 8, () => '#8f8e86', { gap: 0, layer: 'detail' });
}
// ---------------- small things ----------------
function rug(kit, h, x, z) {   // a patchwork blanket with two cushions and a basket
  const cs = [CLOTH.cream, CLOTH.brick, CLOTH.mustard, CLOTH.teal, CLOTH.cream, CLOTH.navy], n = 5, s = 1.7, ry = 0.5, c = Math.cos(ry), d = Math.sin(ry), at = (a, b, up = 0.1) => { const px = x + a * c - b * d, pz = z + a * d + b * c; return [px, h(px, pz) + up, pz]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = (i - n / 2) * s, b = (j - n / 2) * s, m = 2; for (let e = 0; e < m; e++) for (let f = 0; f < m; f++) { const q = s / m; kit.quad(at(a + e * q, b + f * q + q), at(a + e * q + q, b + f * q + q), at(a + e * q + q, b + f * q), at(a + e * q, b + f * q), cs[(i * 2 + j * 3) % 6], { layer: 'detail' }); } }
  for (let i = 0; i <= n; i++) for (const q of [0, 1]) { const w = (i - n / 2) * s; for (let e = 0; e < n; e++) { const p0 = (e - n / 2) * s, p1 = p0 + s; stitch(kit, q ? at(p0, w, 0.12) : at(w, p0, 0.12), q ? at(p1, w, 0.12) : at(w, p1, 0.12), [0, 1, 0], i % 5 ? '#fff8e8' : CLOTH.navy, { w: 0.12 }); } }
  for (const [a, b, col, t] of [[-2.4, -2.2, CLOTH.brick, 0.4], [2.3, -2.4, CLOTH.teal, 1.2]]) { const p = at(a, b); kit.slab(p[0], p[1], p[2], 2.5, 0.42, 2.5, shade(col, 0.88), { ry: t, taper: 1.12, cut: 0.2, solid: false }); kit.slab(p[0], p[1] + 0.42, p[2], 2.8, 0.4, 2.8, col, { ry: t, taper: 0.78, cut: 0.2, solid: false }); kit.box(p[0], p[1] + 0.8, p[2], 0.3, 0.07, 0.3, CLOTH.cream, { layer: 'detail', ry: t }); }
  const p = at(1.6, 2); for (let i = 0; i < 4; i++) kit.tube([[p[0], p[1] + i * 0.36, p[2]], [p[0], p[1] + i * 0.36 + 0.38, p[2]]], [1.02 + i * 0.05, 1.12 + i * 0.05], i % 2 ? '#b98a4e' : '#a3753c', { n: 10 }); kit.tube([[p[0] - 1.15, p[1] + 1.4, p[2]], [p[0] - 0.8, p[1] + 2.5, p[2]], [p[0], p[1] + 2.9, p[2]], [p[0] + 0.8, p[1] + 2.5, p[2]], [p[0] + 1.15, p[1] + 1.4, p[2]]], [0.1, 0.1, 0.1, 0.1, 0.1], '#8a6030', { n: 5 }); kit.slab(p[0], p[1] + 1.25, p[2], 1.9, 0.35, 1.9, CLOTH.cream, { solid: false, taper: 0.8 }); for (const [a, b] of [[0.3, 0.2], [-0.4, 0.1], [0, -0.4]]) kit.slab(p[0] + a, p[1] + 1.5, p[2] + b, 0.6, 0.5, 0.6, '#c8452f', { solid: false, taper: 0.7 });
}
function hives(kit, r, h, x, z) {   // three straw beehives on a bench, and their bees
  const y = Math.max(h(x - 3, z), h(x + 3, z), h(x, z)); kit.box(x, y + 1, z, 8.4, 0.35, 2.4, WOOD[0], { solid: false }); for (const e of [-3.4, 3.4]) for (const q of [-0.7, 0.7]) kit.box(x + e, y - 1.4, z + q, 0.4, 2.4, 0.4, WOOD[1], { solid: false }); kit.solid(x, y - 1, z, 8.2, 4.2, 2.3, { cam: false });
  for (let k = 0; k < 3; k++) { const q = x - 2.6 + k * 2.6; for (let i = 0; i < 7; i++) { const w = 1.12 * Math.sqrt(1 - Math.pow(i / 7.4, 2.4)); kit.tube([[q, y + 1.35 + i * 0.3, z], [q, y + 1.52 + i * 0.3, z], [q, y + 1.67 + i * 0.3, z]], [w * 0.95, w, w * 0.93], i % 2 ? '#d3a64f' : '#c5953f', { n: 10, cap: i === 6 }); } kit.box(q, y + 1.45, z + 1.06, 0.5, 0.42, 0.14, '#3d2a18', { layer: 'detail' }); }
  const bees = Array.from({ length: 7 }, () => [r() * 6, 0.6 + r() * 0.7, 2 + r() * 3, r() * 6]), m = kit.moving(k => { k.box(0, 0, 0, 0.16, 0.16, 0.3, '#e0a526'); k.box(0, 0.02, 0, 0.17, 0.17, 0.09, '#2b2118'); }, { shadow: false }), I = new THREE.InstancedMesh(m.geometry, m.material, bees.length), M = new THREE.Matrix4(); m.removeFromParent(); I.frustumCulled = false; kit.root.add(I);
  kit.animate((dt, t, env) => { I.visible = Math.hypot(env.camPos.x - x, env.camPos.z - z) < 60; if (!I.visible) return; bees.forEach(([a, v, R, q], i) => { const w = t * v * 0.8 + a; M.makeRotationY(-w); M.setPosition(x + Math.cos(w) * R, y + 2.8 + Math.sin(w * 2.3 + q) * 0.9, z + 1 + Math.sin(w * 0.9) * R * 0.7); I.setMatrixAt(i, M); }); I.instanceMatrix.needsUpdate = true; });
}
function shrooms(kit, r, x, h, z) { for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 1.8, q = x + Math.cos(a) * d, w = z + Math.sin(a) * d, y = h(q, w), H = 0.4 + r() * 0.8; kit.tube([[q, y - 0.1, w], [q, y + H, w]], [0.16, 0.12], '#efe5cf', { n: 6, layer: 'detail' }); kit.tube([[q, y + H - 0.05, w], [q, y + H + 0.16, w], [q, y + H + 0.36, w]], [0.36 + H * 0.2, 0.3 + H * 0.15, 0.06], '#b4522f', { n: 8, layer: 'detail', cap: true }); } }
export function butterflies(kit, list) {   // list: [x, y, z, how far they go, colour]
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0.55, 0, 0.42, 0.62, 0, 0, 0, 0, 0.3, 0.62, 0, 0, 0, 0, -0.2, 0, 0, -0.05, 0.42, 0, -0.1, 0.36, 0, -0.42], 3)); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), list.length * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1); m.frustumCulled = false; list.forEach((b, i) => { for (const e of [0, 1]) m.setColorAt(i * 2 + e, new THREE.Color(b[4])); }); kit.root.add(m);
  kit.animate((dt, t, env) => { m.visible = Math.hypot(env.camPos.x, env.camPos.z) < 130; if (!m.visible) return; list.forEach(([x, y, z, R], i) => { const a = t * 0.22 + i * 2.1, b = a * 1.7 + i, px = x + Math.cos(a) * R, pz = z + Math.sin(b) * R, dx = -Math.sin(a) * 0.22 * R, dz = Math.cos(b) * 0.374 * R, f = 0.35 + 0.75 * Math.abs(Math.sin(t * 5 + i * 1.3)); P.set(px, y + Math.sin(t * 1.1 + i) * 0.7 + Math.sin(t * 5 + i * 1.3) * 0.08, pz); for (const e of [0, 1]) { E.set(0, Math.atan2(dx, dz), e ? Math.PI - f : f, 'YXZ'); M.compose(P, Q.setFromEuler(E), S); m.setMatrixAt(i * 2 + e, M); } }); m.instanceMatrix.needsUpdate = true; });
}
