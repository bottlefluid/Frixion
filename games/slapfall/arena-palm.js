// Slapfall's arena: Palm Island. Sand, a wrecked rowing boat, a tiny lagoon that runs over the edge, and eight palms whose
// coconuts fall when somebody slaps the trunk.
import { TAU, THREE, CLOTH, WOOD, ROPE, rng, noise, pick, blend, shade, smooth, isle, tri, tuft, boulder, stitch, water, fall } from './arena-ground.js';
import { frame } from '../ocrng/builds.js';
import { PALMS } from './rules.js';

const LEAF = ['#5f9a3c', '#74ac42', '#8dbd4e', '#4f8a3a'], BARK = '#b08d63';
// where the palms stand, seen from the middle: [angle, how far, which way they lean, size]
const SPOTS = [[0.35, 25, 0.5, 1], [1.95, 14.5, 1.2, 0.86], [1.75, 26, 1.9, 1.05], [2.5, 23.5, 2.2, 0.92], [3.85, 25, 4.1, 0.98], [4.5, 24, 4.9, 1.08], [5.1, 15.5, 5.6, 0.84], [5.75, 26.5, 5.4, 0.95]];

export function palmIsland(kit, land, o) {   // o: x, z, ways: [angle, height] of what arrives here
  const { x: X, z: Z } = o, r = rng(515), LG = { x: X + 5, z: Z + 6, y: o.y - 0.55 }, OUT = 1.15, wet = a => 8.2 + Math.sin(a * 2 + 1) * 1.1 + Math.sin(a * 3 + 4) * 0.7;
  const lineOut = (x, z) => { const u = Math.cos(OUT), v = Math.sin(OUT), a = (x - LG.x) * u + (z - LG.z) * v; return a > 4 ? Math.abs(-(x - LG.x) * v + (z - LG.z) * u) : 99; };
  const h = (x, z) => {
    const d = Math.hypot(x - X, z - Z), a = Math.atan2(z - Z, x - X), dx = x - LG.x, dz = z - LG.z, l = Math.hypot(dx, dz) - wet(Math.atan2(dz, dx)); let y = o.y + (noise(x / 11, z / 11, 31) - 0.35) * 2.6 + 1.2 * smooth(26, 12, Math.hypot(x - X + 14, z - Z + 6)) - smooth(24, 34, d) * 0.7;
    y += (LG.y + 0.45 - y) * smooth(5, 1, l); if (l < 1) y = LG.y + 0.45 - 1.9 * smooth(1, -5, l); const q = lineOut(x, z); if (l > -2) y += (LG.y - 0.35 - y) * smooth(3.6, 1.5, q);
    for (const w of o.ways) y += (w[1] - y) * smooth(0.34, 0.14, Math.abs(Math.atan2(Math.sin(a - w[0]), Math.cos(a - w[0])))) * smooth(15, 26, d); return y;
  };
  const col = (x, z) => { const n = noise(x / 7, z / 7, 32) * 0.6 + noise(x / 2.6, z / 2.6, 33) * 0.4, dx = x - LG.x, dz = z - LG.z, l = Math.hypot(dx, dz) - wet(Math.atan2(dz, dx)); return blend(blend(blend('#e3c993', '#f0ddb0', n), '#d3b57c', smooth(0.66, 0.9, noise(x / 5, z / 9, 34)) * 0.6), l < -0.5 ? '#cfe0c0' : '#bf9f68', smooth(2.2, 0.2, Math.min(l, lineOut(x, z) - 1.6)) * 0.8); };
  const I = isle(kit, land, { x: X, z: Z, R: o.R, seed: 12, wob: 0.09, h, col, side: ['#ecd7a6', '#c9a96f'], earth: '#c7a468', rock: ['#b99a72', '#a88862', '#c9ac82', '#94785a'], drip: 1.3, step: 2.3, root: '#94704a', loose: 5 });
  water(kit, LG.x, LG.y, LG.z, a => wet(a) + 0.25, ['#8fe0cf', '#2f9fb4'], { clear: 0.42, thick: 0.82 });
  { const u = Math.cos(OUT), v = Math.sin(OUT), P = []; let d = wet(OUT) - 1; for (; I.inside(LG.x + u * d, LG.z + v * d, -0.8); d += 1.5) P.push([LG.x + u * d, LG.y + 0.02 - (d - wet(OUT)) * 0.006, LG.z + v * d]); const e = [LG.x + u * d, LG.z + v * d]; for (const [q, y] of [[0.3, -0.5], [1.2, -2.2], [2.2, -6], [3.1, -13], [3.8, -23], [4.3, -36]]) P.push([e[0] + u * q, LG.y + y, e[1] + v * q]); fall(kit, P, 3, { spread: 1.1 }); }
  // the palms
  const palms = [], nutGeo = [false, true].map(gold => { const m = kit.moving(k => shell(k, 0, gold, 1)); m.removeFromParent(); return m.geometry; });
  for (let i = 0; i < PALMS.n; i++) {
    const [a, d, lean, s] = SPOTS[i], x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, y = h(x, z), H = 21 * s, L = 5.5 * s, top = [Math.cos(lean) * L, H, Math.sin(lean) * L], g = kit.moving(k => palmTree(k, H, L, lean, s, i)); g.position.set(x, y, z);
    kit.solid(x + Math.cos(lean) * 0.35, y - 1, z + Math.sin(lean) * 0.35, 2.1 * s, H * 0.62, 2.1 * s, { cam: false }); for (let e = 0; e < 5; e++) { const b = r() * TAU; tuft(kit, x + Math.cos(b) * 1.5, y, z + Math.sin(b) * 1.5, 0.8, '#b5b06a', '#a9bf62', r, 4); }
    const nut = new THREE.Mesh(nutGeo[0], kit.mats.base); nut.castShadow = true; nut.position.set(top[0] + Math.cos(lean + 2.6) * 1.15 * s, H - 1.5 * s, top[2] + Math.sin(lean + 2.6) * 1.15 * s); g.add(nut);
    const p = { i, x, y, z, r: 2.6, k: 1, was: 0, at: null, shake() { p.at = 0; }, set(state, golden, k = 1) { p.k = state === 'none' ? 0 : state === 'growing' ? Math.max(0, Math.min(1, k)) : 1; nut.visible = p.k > 0.02; nut.scale.setScalar(0.35 + 0.65 * p.k); nut.geometry = nutGeo[golden ? 1 : 0]; } }; palms.push(p);
    const ph = i * 1.9; kit.animate((dt, t) => { let e = 0; if (p.at !== null) { p.at += dt; e = Math.exp(-p.at * 2.6) * Math.sin(p.at * 17) * (o.still ? 0.02 : 0.075); if (p.at > 2.4) p.at = null; } g.rotation.x = Math.sin(t * 0.7 + ph) * 0.012 + e * Math.cos(lean); g.rotation.z = Math.cos(t * 0.55 + ph) * 0.012 - e * Math.sin(lean); nut.rotation.x = e * 6; });
    p.nutAt = () => nut.getWorldPosition(new THREE.Vector3());
  }
  const dropNut = nuts(kit, palms, (x, z) => land.ground(x, z), o.still);
  // everything else
  boat(kit, X - 17, h(X - 17, Z + 13), Z + 13, 0.62); parasol(kit, r, h, X - 4, Z - 11); castle(kit, r, h, X + 21, Z - 4); crab(kit, h, X - 6, Z + 3.5, o.still);
  for (const [q, w, s] of [[24, 13, 2], [-26, -3, 1.6], [10, 24, 1.4], [-12, 25, 1.7]]) boulder(kit, X + q, h(X + q, Z + w), Z + w, s * 1.3, s * 1.1, s, ['#b9a184', '#a78f74', '#c9b494']);
  { const x = X + 21, z = Z + 15, y = h(x, z); kit.tube([[x - 5, y + 0.1, z + 1.5], [x - 2, y + 0.75, z + 0.3], [x + 2, y + 0.6, z], [x + 5.5, y + 1.5, z - 1.2]], [0.5, 0.72, 0.6, 0.2], '#c9b69a', { n: 7, lumpy: 0.12, cap: true }); kit.tube([[x + 1, y + 0.7, z], [x + 2.4, y + 2.2, z + 1.4]], [0.36, 0.08], '#c9b69a', { n: 5 }); kit.solid(x, y - 1, z + 0.4, 8, 2.2, 1.5, { ry: 0.2, cam: false }); }
  const free = (x, z, m) => { if (!I.inside(x, z, 1.5) || Math.hypot(x - LG.x, z - LG.z) < 11 || lineOut(x, z) < 2.5) return false; let ok = true; kit.solids.near(x - m, z - m, x + m, z + m, () => { ok = false; }); return ok; };
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 31, x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d; if (!free(x, z, 0.6)) continue; const y = h(x, z), t = r(); if (t < 0.55) for (let e = 0; e < 3; e++) tuft(kit, x + r() * 1.6, h(x, z), z + r() * 1.6, 0.9 + r() * 0.5, '#c5b578', '#b7c06a', r, 5); else if (t < 0.8) shellBit(kit, r, x, y, z); else star(kit, r, x, y, z); }
  return { ...I, palms, dropNut };
}

function palmTree(k, H, L, lean, s, seed) {
  const r = rng(seed * 71 + 9), c = Math.cos(lean), d = Math.sin(lean), n = 9, at = t => [c * L * Math.pow(t, 1.8), H * t, d * L * Math.pow(t, 1.8)];
  for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), w = (1.02 - i * 0.055) * s * (i ? 1 : 1.25); if (!i) a[1] = -1.2; const m = t => a.map((v, e) => v + (b[e] - v) * t); k.tube([m(i ? -0.2 : 0), m(0.72), b], [w * 0.8, w, w * 1.09], shade(BARK, 0.94 + (i % 2) * 0.12), { n: 9, top: shade(BARK, 1.16), facet: 0.06, cap: true, capColor: shade(BARK, 0.6) }); }
  const T = at(1), F = 11;
  for (let i = 0; i < F; i++) {   // fronds: a bent spine with leaflets hanging from both sides
    const a = i / F * TAU + r() * 0.3, len = (10.5 + r() * 2.6) * s * (i % 2 ? 1 : 0.86), up = (i % 2 ? 1.6 : 3.8) * s, g = pick(r, LEAF), sp = t => [T[0] + Math.cos(a) * len * t, T[1] + 0.3 + up * Math.sin(t * 2.5) - 5.6 * s * t * t, T[2] + Math.sin(a) * len * t], m = 11, nx = -Math.sin(a), nz = Math.cos(a);
    k.tube([0, 0.25, 0.5, 0.75, 1].map(sp), [0.2, 0.17, 0.13, 0.09, 0.03].map(v => v * s), '#a8b45c', { n: 4, sway: 0.02, sway1: 0.3 });
    for (let e = 1; e <= m; e++) for (const q of [-1, 1]) { const t = e / (m + 0.6), p = sp(t), b = sp(Math.min(1, t + 0.11)), l = 2.7 * s * Math.sin(Math.min(1, 0.22 + t * 0.95) * Math.PI) + 0.7, tip = [p[0] + (b[0] - p[0]) * 1.5 + nx * q * l, p[1] - l * 0.42 + (b[1] - p[1]), p[2] + (b[2] - p[2]) * 1.5 + nz * q * l], cc = shade(g, 0.9 + r() * 0.24); tri(k, p, b, tip, [shade(cc, 0.85), cc, shade(cc, 1.2)], { both: true, n: [nx * q * 0.35, 0.9, nz * q * 0.35], sways: [t * 0.3, t * 0.3, t * 0.45] }); }
  }
  k.tube([[T[0], T[1] - 1, T[2]], [T[0], T[1] + 0.4, T[2]], [T[0], T[1] + 1.1, T[2]]], [0.8 * s, 1.05 * s, 0.3 * s], '#8f9a4c', { n: 8 });
  for (let i = 0; i < 5; i++) { const b = i * 1.26 + 0.4; k.tube([[T[0] + Math.cos(b) * 0.8 * s, T[1] - 0.2, T[2] + Math.sin(b) * 0.8 * s], [T[0] + Math.cos(b) * 1.2 * s, T[1] - 1.6 * s, T[2] + Math.sin(b) * 1.2 * s]], [0.22 * s, 0.05], '#9a7a48', { n: 4 }); }   // the brown stalks under it
}
// A coconut, whole (half 0) or one half of it (1, -1) with its white inside
function shell(k, half, gold, s) {
  const c = gold ? ['#e0a526', '#f3c95a', '#c98a1c'] : ['#6d4a2e', '#80583a', '#5b3c25'], n = 10, R = 0.82 * s, ring = (f, g = 1) => { const a = f * Math.PI, y = Math.cos(a) * R * 1.08, w = Math.sin(a) * R * g; return Array.from({ length: n }, (_, e) => [Math.cos(e / n * TAU) * w, y * g, Math.sin(e / n * TAU) * w]); }, f0 = half ? 0.5 : 0.96, r = rng(gold ? 4 : 3), L = []; for (let f = f0; f > 0.03; f -= 0.115) L.push(ring(f));
  const strip = (A, B, cc, inv) => { for (let e = 0; e < n; e++) { const a = A[e], b = A[(e + 1) % n], q = B[e], w = B[(e + 1) % n]; if (inv) { tri(k, a, b, q, cc()); tri(k, b, w, q, cc()); } else { tri(k, a, q, b, cc()); tri(k, b, q, w, cc()); } } }, sk = () => pick(r, c);
  for (let i = 1; i < L.length; i++) strip(L[i - 1], L[i], sk); strip(L[L.length - 1], ring(0.004), sk); if (!half) for (const [a, b] of [[0.2, 0.12], [-0.22, 0.1], [0, -0.24]]) k.box(a * s, R * 1.0, b * s, 0.15 * s, 0.1, 0.15 * s, gold ? '#8a5a10' : '#2f1d10');
  if (half) { const I = [ring(0.5, 0.86), ring(0.38, 0.86), ring(0.24, 0.86), ring(0.1, 0.86), ring(0.004, 0.86)]; strip(L[0], I[0], () => '#efe6d2', true); for (let i = 1; i < I.length; i++) strip(I[i - 1], I[i], () => '#fbf7ec', true); }
}
function mitt(k, c, cuff) {   // a small cloth glove
  k.slab(0, 0.28, 0, 0.62, 0.55, 0.26, c, { cut: 0.12, taper: 1.05 }); for (let i = 0; i < 4; i++) k.slab(-0.24 + i * 0.16, 0.8, 0, 0.14, 0.36 - Math.abs(i - 1.4) * 0.05, 0.2, c, { cut: 0.2, taper: 0.8 }); k.slab(0.4, 0.42, 0, 0.16, 0.36, 0.2, c, { cut: 0.2, taper: 0.8, rz: -0.5 }); k.slab(0, 0, 0, 0.56, 0.3, 0.32, cuff, { cut: 0.15, taper: 1.06 }); for (let i = 0; i < 4; i++) k.box(-0.2 + i * 0.13, 0.12, 0.165, 0.07, 0.03, 0.01, '#fff8e8');
}
// A coconut on its way down: it bounces twice, breaks open, and its gloves fly to who picked it.
function nuts(kit, palms, ground, still) {
  const geo = make => { const m = kit.moving(make); m.removeFromParent(); return m.geometry; }, G = [false, true].map(g => [geo(k => shell(k, 0, g, 1)), geo(k => shell(k, 1, g, 1))]), M = [[CLOTH.cream, CLOTH.brick], [CLOTH.brick, CLOTH.cream], [CLOTH.teal, CLOTH.cream], [CLOTH.mustard, CLOTH.navy]].map(c => geo(k => mitt(k, ...c)));
  const mesh = g => { const m = new THREE.Mesh(g, kit.mats.base); m.castShadow = true; m.visible = false; kit.root.add(m); return m; }, pool = Array.from({ length: 3 }, () => ({ on: false, whole: mesh(G[0][0]), a: mesh(G[0][1]), b: mesh(G[0][1]), g: Array.from({ length: 6 }, (_, i) => mesh(M[i % 4])) })), GR = 70;
  kit.animate(dt => {
    for (const q of pool) {
      if (!q.on) continue; q.t += dt; const T = q.T, t = q.t, u = Math.min(1, t / T[3]), x = q.x + q.dx * u, z = q.z + q.dz * u; let y = q.gy;
      if (t < T[1]) y = q.y - GR * t * t / 2; else if (t < T[2]) { const s = t - T[1]; y = q.gy + q.v1 * s - GR * s * s / 2; } else if (t < T[3]) { const s = t - T[2]; y = q.gy + q.v1 * 0.45 * s - GR * s * s / 2; }
      const open = Math.max(0, t - T[3] - 0.22); q.whole.visible = open <= 0; q.a.visible = q.b.visible = open > 0 && open < 3.4;
      if (open <= 0) { q.whole.position.set(x, Math.max(q.gy, y), z); q.whole.rotation.set(u * 5 * q.dz / 4 + (still ? 0 : Math.max(0, t - T[3]) * Math.sin(t * 40) * 0.5), 0, -u * 5 * q.dx / 4); }
      else { const e = 1 - Math.exp(-open * 7), s = Math.max(0.001, Math.min(1, (3.4 - open) * 2.2)); for (const [m, w] of [[q.a, 1], [q.b, -1]]) { m.scale.setScalar(s); m.position.set(q.x + q.dx + q.nx * w * (0.2 + e * 0.85), q.gy - 0.15 * e, q.z + q.dz + q.nz * w * (0.2 + e * 0.85)); m.rotation.set(0, 0, 0); m.quaternion.setFromUnitVectors(UP, AX.set(q.nx * w * (1 - e * 0.8), e * -0.75 + 0.001, q.nz * w * (1 - e * 0.8)).normalize()); } }
      q.g.forEach((m, i) => { const s = open - i * 0.09, k = s / 0.85; m.visible = i < q.n && k > 0 && k < 1; if (!m.visible) return; const e = k * k * (3 - 2 * k), side = Math.sin(i * 2.4) * 2.4 * Math.sin(k * Math.PI); m.position.set(q.x + q.dx + (q.tx - q.x - q.dx) * e + q.nx * side, q.gy + 0.4 + (q.ty - q.gy) * e + Math.sin(k * Math.PI) * 3.6, q.z + q.dz + (q.tz - q.z - q.dz) * e + q.nz * side); m.rotation.set(0.3, t * (still ? 1 : 4) + i, Math.sin(t * 5 + i) * 0.3); m.scale.setScalar(1.35 * Math.min(1, k * 6, (1 - k) * 5)); });
      if (open > 3.4) { q.on = false; q.whole.visible = q.a.visible = q.b.visible = false; }
    }
  });
  const UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3();
  return (i, { golden = false } = {}, toX, toZ) => {
    const p = palms[i], q = pool.find(v => !v.on) || pool.reduce((a, b) => (a.t > b.t ? a : b)); if (!p) return; const s = p.nutAt(), dx = (toX ?? p.x + 1) - s.x, dz = (toZ ?? p.z) - s.z, L = Math.hypot(dx, dz) || 1, go = Math.min(3.4, L * 0.6);
    q.x = s.x; q.y = s.y; q.z = s.z; q.dx = dx / L * go; q.dz = dz / L * go; q.nx = -dz / L; q.nz = dx / L; const g = ground(s.x + q.dx, s.z + q.dz); q.gy = (g > -900 ? g : p.y) + 0.8; q.tx = toX ?? p.x; q.tz = toZ ?? p.z; const tg = ground(q.tx, q.tz); q.ty = (tg > -900 ? tg : p.y) + 2.6;
    const t1 = Math.sqrt(2 * Math.max(0.5, q.y - q.gy) / GR); q.v1 = GR * t1 * 0.36; const t2 = t1 + 2 * q.v1 / GR, t3 = t2 + 2 * q.v1 * 0.45 / GR; q.T = [0, t1, t2, t3]; q.t = 0; q.n = golden ? 6 : 4; q.on = true; for (const m of [q.whole, q.a, q.b]) m.geometry = G[golden ? 1 : 0][m === q.whole ? 0 : 1]; p.set('none');
  };
}

// The wrecked rowing boat, on its side in the sand
function boat(kit, x, y, z, ry) {
  const f = frame(kit, x, y, z, ry), r = rng(77), T = 0.36, ct = Math.cos(T), st = Math.sin(T), P = (u, v, w) => { const X = u * 6.6, Y = v, Z = w; return f.p(X, Y * ct - Z * st - 0.75 + u * 0.55, Z * ct + Y * st); };
  const beam = u => 2.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), 0.75), sheer = u => 2.7 + 1.1 * u * u, keel = u => 1.5 * Math.pow(Math.abs(u), 5), N = 12, S = 5, cs = ['#7f9a94', '#8ba69f', '#738d88', '#97aea6'], pt = (u, k, q, o = 0) => { const t = k / S, b = beam(u) * Math.sin(Math.min(1, t * 1.12) * 1.45) + o, yy = keel(u) + (sheer(u) - keel(u)) * Math.pow(t, 1.35); return P(u, yy - (o ? o * 0.7 : 0), q * b); };
  const hole = (i, k, q) => (q > 0 && k === 2 && i > 3 && i < 7) || (q > 0 && k === 3 && (i === 5 || i === 4)) || (q < 0 && k === 1 && i > 7 && i < 10) || (q > 0 && k === 4 && i === 9);
  for (const q of [-1, 1]) for (let k = 0; k < S; k++) for (let i = 0; i < N; i++) {
    if (hole(i, k, q)) continue; const u0 = i / N * 1.96 - 0.98, u1 = (i + 1) / N * 1.96 - 0.98, a = pt(u0, k, q, 0.1), b = pt(u1, k, q, 0.1), c = pt(u1, k + 1, q), d = pt(u0, k + 1, q), cc = shade(k === S - 1 ? '#c8553d' : pick(r, cs), 0.92 + r() * 0.16), inn = shade('#9c7a55', 0.85 + r() * 0.2), I = p => p;
    if (q > 0) { kit.quad(a, b, c, d, cc); kit.quad(I(b), I(a), I(d), I(c), inn); } else { kit.quad(b, a, d, c, cc); kit.quad(I(a), I(b), I(c), I(d), inn); }
  }
  for (const q of [-1, 1]) { const g = []; for (let i = 0; i <= 8; i++) { const u = i / 8 * 1.98 - 0.99; g.push(pt(u, S, q)); } kit.tube(g, g.map(() => 0.17), WOOD[1], { n: 5 }); }
  for (const u of [-0.72, -0.4, -0.08, 0.24, 0.56]) { const g = []; for (const q of [-1, 1]) for (let k = 0; k <= S; k++) { const kk = q < 0 ? S - k : k; g.push(pt(u, kk, q, -0.12)); } kit.tube(g, g.map(() => 0.15), WOOD[3], { n: 4 }); }
  { const g = []; for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1; g.push(P(u, keel(u) - 0.05, 0)); } g.unshift(P(-1.02, 4.1, 0)); g.push(P(1.02, 4.3, 0)); kit.tube(g, g.map(() => 0.22), WOOD[1], { n: 5 }); }
  for (const u of [-0.45, 0.3]) kit.beam(P(u, 1.75, -beam(u) * 0.95), P(u, 1.75, beam(u) * (u > 0 ? 0.25 : 0.95)), 1, 0.2, WOOD[0]);
  for (const [a, b] of [[[-0.2, 2.6, -3.1], [0.95, 0.4, 5.2]]]) { const p = f.p(a[0] * 6, a[1], a[2]), q = f.p(b[0] * 6, b[1] - 0.2, b[2]); kit.beam(p, q, 0.22, 0.22, WOOD[2]); const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d); kit.beam([q[0] - d[0] / L * 2.4, q[1] - d[1] / L * 2.4, q[2] - d[2] / L * 2.4], q, 0.85, 0.14, WOOD[2]); }
  { const p = P(-1.02, 3.2, 0), g = [p]; for (let i = 1; i < 9; i++) { const t = i / 8; g.push([p[0] - Math.cos(ry) * (2 + t * 5) + Math.sin(t * 9) * 1.2, y + 0.12 + (1 - t) * (i < 2 ? 1.2 : 0), p[2] + Math.sin(ry) * (2 + t * 5) + Math.cos(t * 8) * 1.4]); } kit.tube(g, g.map(() => 0.13), ROPE, { n: 5 }); }
  f.solid(0, -1, -2.6, 9.6, 4.5, 1, { cam: false }); f.solid(0, -1, 1.5, 9, 2.2, 1.2, { cam: false }); f.solid(-5.6, -1, -0.6, 2, 4.4, 2.4, { cam: false }); f.solid(5.6, -1, -0.6, 2, 5, 2.4, { cam: false }); f.solid(0, -1, -0.6, 10, 1.4, 3.6, { cam: false });
  for (let i = 0; i < 9; i++) { const a = r() * TAU, p = f.p(Math.cos(a) * 7, 0, Math.sin(a) * 3.4); boulder(kit, p[0], y - 0.35, p[2], 1.6 + r(), 0.75, 1.3 + r() * 0.5, ['#e6cf9c', '#dfc48e'], { solid: false, detail: 1 }); }
}
function parasol(kit, r, h, x, z) {
  const y = h(x, z), n = 8, R = 5.2, tx = 0.16, tz = -0.1, at = (a, d, H) => [x + Math.cos(a) * d + H * tx, y + H - Math.cos(a) * d * tx - Math.sin(a) * d * tz, z + Math.sin(a) * d + H * tz], cs = [CLOTH.brick, CLOTH.cream]; kit.tube([[x - tx * 0.6, y - 1, z], at(0, 0, 8.9)], [0.16, 0.13], WOOD[2], { n: 7 }); kit.solid(x + tx * 2, y, z + tz * 2, 0.5, 6.5, 0.5, { cam: false });
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, c = cs[i % 2], L = [[0.12, 8.7], [R * 0.5, 7.95], [R, 6.6]]; for (let e = 0; e < 2; e++) { const [d0, h0] = L[e], [d1, h1] = L[e + 1]; kit.quad(at(a, d1, h1), at(a, d0, h0), at(b, d0, h0), at(b, d1, h1), c, { both: true, sway: 0.03 }); } for (const [p, q] of [[a, m], [m, b]]) tri(kit, at(p, R, 6.6), at(q, R, 6.6), at((p + q) / 2, R * 1.0, 5.75), c === CLOTH.cream ? CLOTH.teal : c, { both: true, sway: 0.05 }); kit.tube([at(a, 0.3, 8.3), at(a, R * 0.52, 7.7), at(a, R, 6.55)], [0.05, 0.05, 0.05], WOOD[1], { n: 4, layer: 'detail' }); stitch(kit, at(a + 0.03, R * 0.5, 8), at(a + 0.03, R * 0.98, 6.68), [Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4], '#fff8e8', { w: 0.08 }); }
  kit.slab(...at(0, 0, 8.7), 0.5, 0.5, 0.5, CLOTH.mustard, { solid: false, cut: 0.3, taper: 0.4 });
  const c = Math.cos(0.4), s = Math.sin(0.4), q = (a, b) => { const px = x - 1 + a * c - b * s, pz = z + 4 + a * s + b * c; return [px, h(px, pz) + 0.12, pz]; };   // a towel with stripes
  for (let i = 0; i < 9; i++) for (let e = 0; e < 3; e++) kit.quad(q(-3.6 + i * 0.8, -1.5 + e + 1), q(-2.8 + i * 0.8, -1.5 + e + 1), q(-2.8 + i * 0.8, -1.5 + e), q(-3.6 + i * 0.8, -1.5 + e), i % 3 === 1 ? CLOTH.teal : i % 3 ? '#e9d9b6' : CLOTH.cream, { layer: 'detail' }); for (let i = 0; i < 12; i++) for (const e of [-3.6, 3.6]) kit.quad(q(e + (e > 0 ? 0.4 : 0), -1.4 + i * 0.25 + 0.07), q(e + (e > 0 ? 0.4 : 0), -1.4 + i * 0.25), q(e - (e > 0 ? 0 : 0.4), -1.4 + i * 0.25), q(e - (e > 0 ? 0 : 0.4), -1.4 + i * 0.25 + 0.07), CLOTH.cream, { layer: 'detail', both: true });
}
function castle(kit, r, h, x, z) {   // a sandcastle with a bucket and a cloth flag
  const y = h(x, z) - 0.1, c = '#d9bd84', t = (a, b, w, H, n = 8) => { kit.tube([[x + a, y, z + b], [x + a, y + H, z + b]], [w * 1.12, w], c, { n, cap: true, top: '#ead3a0', capColor: '#ecd8a8' }); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; kit.box(x + a + Math.cos(q) * w * 0.78, y + H, z + b + Math.sin(q) * w * 0.78, 0.26, 0.26, 0.26, '#ead3a0', { ry: -q, solid: false }); } }; kit.slab(x, y, z, 5.4, 0.7, 5, c, { taper: 0.86, solid: false, top: '#e6cd98', cut: 0.24 });
  for (const [a, b] of [[-1.7, -1.5], [1.7, -1.5], [1.7, 1.5], [-1.7, 1.5]]) t(a, b, 0.62, 2); t(0, 0, 0.95, 3); for (const [a, b, w, d] of [[0, -1.5, 2.6, 0.5], [0, 1.5, 2.6, 0.5], [-1.7, 0, 0.5, 2.4], [1.7, 0, 0.5, 2.4]]) kit.box(x + a, y + 0.5, z + b, w, 0.95, d, c, { solid: false, top: '#ead3a0' }); kit.tube([[x, y + 2.9, z], [x, y + 4.7, z]], [0.05, 0.05], WOOD[1], { n: 4 }); tri(kit, [x, y + 4.6, z], [x, y + 3.8, z], [x + 1.25, y + 4.2, z + 0.1], CLOTH.brick, { both: true, sways: [0, 0, 0.12] }); kit.solid(x, y - 1, z, 4.6, 3, 4.2, { cam: false });
  kit.tube([[x + 3.9, y + 0.1, z + 1.6], [x + 3.9, y + 1.2, z + 1.6]], [0.5, 0.7], CLOTH.teal, { n: 9 }); kit.tube([[x + 3.9, y + 1, z + 1.6], [x + 3.9, y + 1.02, z + 1.6]], [0.5, 0.01], '#ead3a0', { n: 9 }); kit.tube([[x + 3.2, y + 1.15, z + 1.6], [x + 3.9, y + 1.9, z + 1.6], [x + 4.6, y + 1.15, z + 1.6]], [0.05, 0.05, 0.05], '#8f8f88', { n: 4 });
}
function crab(kit, h, x, z, still) {
  const g = kit.moving(k => { k.slab(0, 0.3, 0, 1.15, 0.46, 0.85, '#cf5a38', { cut: 0.28, taper: 0.8, top: '#de7148' }); for (const e of [-0.2, 0.2]) { k.box(e, 0.72, 0.34, 0.07, 0.26, 0.07, '#cf5a38'); k.box(e, 0.95, 0.34, 0.13, 0.13, 0.13, '#22150f'); } for (const e of [-1, 1]) { k.tube([[e * 0.5, 0.45, 0.3], [e * 0.9, 0.5, 0.62]], [0.1, 0.09], '#cf5a38', { n: 5 }); k.slab(e * 0.95, 0.4, 0.75, 0.4, 0.26, 0.46, '#e0754c', { cut: 0.25, ry: e * 0.4 }); for (let i = 0; i < 3; i++) k.tube([[e * 0.5, 0.42, 0.12 - i * 0.24], [e * 0.95, 0.6, 0.14 - i * 0.32], [e * 1.25, 0, 0.16 - i * 0.38]], [0.07, 0.06, 0.03], '#b94c2e', { n: 4 }); } });
  kit.animate((dt, t) => { const a = Math.sin(t * TAU / 40), w = Math.sin(t * TAU / 40 * 5) * 0.5, q = x + (a * 6 + w), e = z + Math.sin(t * TAU / 60) * 2.2; g.position.set(q, h(q, e) + (still ? 0 : Math.abs(Math.sin(t * 9)) * 0.05), e); g.rotation.y = Math.sin(t * 0.3) * 0.4; });
}
function shellBit(kit, r, x, y, z) { const a = r() * TAU, s = 0.35 + r() * 0.3, c = pick(r, ['#f3e2cf', '#e9b9a3', '#f6eee0']), n = 6; for (let i = 0; i < n; i++) { const p = q => { const b = a + (q / n - 0.5) * 2.3; return [x + Math.cos(b) * s, y + 0.07, z + Math.sin(b) * s]; }, m = a + ((i + 0.5) / n - 0.5) * 2.3; tri(kit, [x, y + 0.1, z], [x + Math.cos(m) * s * 0.9, y + 0.24, z + Math.sin(m) * s * 0.9], p(i), shade(c, 0.88), { layer: 'detail', both: true, n: [0, 1, 0] }); tri(kit, [x, y + 0.1, z], p(i + 1), [x + Math.cos(m) * s * 0.9, y + 0.24, z + Math.sin(m) * s * 0.9], c, { layer: 'detail', both: true, n: [0, 1, 0] }); } }
function star(kit, r, x, y, z) { const a = r() * TAU, c = pick(r, ['#d9663f', '#e39a4a', '#c95a52']); for (let i = 0; i < 5; i++) { const b = a + i / 5 * TAU, p = (t, d, up) => [x + Math.cos(t) * d, y + up, z + Math.sin(t) * d]; tri(kit, p(b - 0.62, 0.24, 0.05), [x, y + 0.24, z], p(b, 0.78, 0.05), shade(c, 0.9), { layer: 'detail' }); tri(kit, p(b, 0.78, 0.05), [x, y + 0.24, z], p(b + 0.62, 0.24, 0.05), c, { layer: 'detail' }); } }
