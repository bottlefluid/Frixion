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
const ceiling = (x, z) => { const c = caveDist(x, z), a = c.cor < 10 ? 17 : 0, b = c.e < 1.25 ? 13 + 27 * Math.sqrt(Math.max(0, 1 - c.e * c.e * 0.8)) : 0, r = c.room < 9 ? 15 : c.dev < 9 ? 13 : 0; return Math.max(a, b, r) + noise(x / 9, z / 9, 77) * 7; };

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
  for (let i = 0; i < 9; i++) { const a = i * 0.785, R = i < 8 ? 11.5 : 0; cols.push({ x: MT.x + Math.cos(a) * R, z: MT.z + Math.sin(a) * R, w: 12, d: 11, ry: r() * 1.5, h: MT.top - 2.4, bot: 0, fine: true, core: true }); }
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
    const cd = caveDist(c.x, c.z); if (cd.cor < 10 || cd.cav < 8.5 || cd.room < 8.5 || cd.dev < 7) { c.bot = ceiling(c.x, c.z); c.over = true; if (c.h < c.bot + 5) c.h = c.bot + 5 + r() * 4; }
  }
  // the ground under it all
  for (let x = -166; x < 146; x += 4) for (let z = -338; z < -92; z += 4) {
    const c = caveDist(x, z), f = field(x, z); if (c.d < 9 && z < -106) { if (c.dev < 9 && land.waterAt(x, z) !== null) continue; const gap = x > CAVE.gap[0] && x < CAVE.gap[1] && c.cor > 3 && c.room > 3 && c.cav < 9; land.paint(x, z, gap ? -26 : CAVE.floor, gap ? '#3a2f4a' : pick(r, ['#8a7a72', '#83736c', '#918178'])); } else if (f > 9 && land.ground(x, z) > -4 && land.ground(x, z) < 9 && land.waterAt(x, z) === null) land.paint(x, z, 1, '#7d6a58');
  }
  // the columns themselves
  for (const c of cols) {
    let low = c.h; for (const q of near(c.x, c.z, 21)) if (q !== c) low = Math.min(low, q.over ? 0 : q.h);
    if (field(c.x, c.z) < 34 || caveDist(c.x, c.z).d < 24) low = 0; low = Math.max(c.bot, low - 9); if (c.over) low = c.bot;
    const gn = noise(c.x / 34, c.z / 34, 55), pal = c.h > 128 && gn < 0.62 ? HIGH : gn > 0.64 || c.fine && r() < 0.12 ? SLATE : ROCK, snowy = smooth(138, 168, c.h + r() * 12); let y = low, i = 0;
    while (y < c.h - 0.01) {
      let t = Math.min(c.h - y, 13 + r() * 13); if (c.h - y - t < 6) t = c.h - y; const top = y + t > c.h - 0.02, k = 1 - i * 0.02 + (r() - 0.5) * 0.12, col = blend(pick(r, pal), '#5a4438', y < 14 ? 0.16 : 0);
      kit.box(c.x + (r() - 0.5) * 1.6, y, c.z + (r() - 0.5) * 1.6, c.w * k, t, c.d * k, col, { ry: c.ry + (r() - 0.5) * 0.3, solid: false, top: top && snowy > 0.5 ? SNOW : shade(col, 1.1), j: 0.06, grad: 0.9, bottom: c.over && !i, seg: 20 }); y += t; i++;
    }
    kit.solid(c.x, c.bot, c.z, c.w, c.h - c.bot, c.d, { ry: c.ry });
    if (c.wet || c.over && c.h < c.bot + 9) continue;
    if (snowy > 0.5) { kit.slab(c.x, c.h - 0.2, c.z, c.w * 0.96, 1.5 + r() * 1.6, c.d * 0.96, SNOW, { ry: c.ry, taper: 0.84, cut: 0.2, studs: 'none', solid: c.cut === undefined }); continue; }
    if (c.cut !== undefined) continue;
    const g = blend(pick(r, GRASS), '#8f9a6a', smooth(60, 140, c.h) * 0.45);   // a ledge of grass that hangs over the edge
    if (c.h < 134 && r() < 0.74) {
      const w = c.w + 1.8, d = c.d + 1.8, a = Math.cos(c.ry), b = Math.sin(c.ry); kit.box(c.x, c.h, c.z, w, 1.5, d, shade(g, 0.86), { ry: c.ry, top: g, bottom: true });
      for (let e = 0; e < 9; e++) { const side = Math.floor(r() * 4), u = (r() - 0.5) * (side < 2 ? w : d) * 0.9, v = side % 2 ? 1 : -1, lx = side < 2 ? u : v * (w / 2 - 0.3), lz = side < 2 ? v * (d / 2 - 0.3) : u, L = 1 + r() * 2.6; kit.box(c.x + a * lx + b * lz, c.h - L, c.z - b * lx + a * lz, side < 2 ? 1.5 + r() * 1.6 : 0.8, L + 0.4, side < 2 ? 0.8 : 1.5 + r() * 1.6, shade(g, 0.78 + r() * 0.16), { ry: c.ry, layer: 'detail', studs: 'none', bottom: true }); }
      const t = near(c.x, c.z, 13).some(q => q !== c && q.h > c.h + 7) ? 0.4 + r() * 0.6 : r(); if (t < 0.34) T.pine(kit, c.x, c.h + 1.5, c.z, 0.34 + r() * 0.24, { snow: smooth(70, 130, c.h) }); else if (t < 0.5) T.bush(kit, c.x + (r() - 0.5) * 6, c.h + 1.5, c.z + (r() - 0.5) * 6, 0.9); else if (t < 0.62) T.rock(kit, c.x, c.h + 1.5, c.z, 0.9);
    }
  }
  // plain rock behind the walls and over the ceiling of the cave, so no gap between two columns shows the outside
  for (let x = -84; x <= 56; x += 8) for (let z = -262; z <= -100; z += 8) {
    const c = caveDist(x, z), f = field(x, z), [al, s] = alongFall(x, z), o = { studs: 'none', j: 0.1, bottom: true, solid: true, cam: false }; if (Math.abs(s) < 21 && al > 76) continue;
    if (c.d >= 11.5 && c.d < 25 && f > 14) kit.box(x, -4, z, 8.1, Math.min(62, f - 9) + 4, 8.1, '#6b5345', o); else if (c.d < 11.5) { const y = ceiling(x, z) + 7.5; if (f - 8 > y + 2) kit.box(x, y, z, 8.1, Math.min(14, f - 8 - y), 8.1, '#5f4a3e', o); }
  }
  // slate spires standing out of the slopes
  for (let k = 0, n = 0; k < 400 && n < 22; k++) {
    const a = r() * 6.28, R = 50 + r() * 78, x = MT.x + Math.cos(a) * R, z = MT.z + Math.sin(a) * R, h = field(x, z), [al, s] = alongFall(x, z); if (h < 8 || h > 95 || caveDist(x, z).d < 16 || (Math.abs(s) < 21 && al > 20) || trail.some(p => Math.hypot(p[0] - x, p[2] - z) < 15)) continue; n++;
    for (let i = 0, m = 2 + Math.floor(r() * 2); i < m; i++) { const w = 4.5 + r() * 3.5, H = 20 + r() * 26, b = r() * 6.28; kit.box(x + Math.cos(b) * i * 4.5, h - 8, z + Math.sin(b) * i * 4.5, w, H * (1 - i * 0.24), w * (0.8 + r() * 0.3), pick(r, SLATE), { ry: r() * 1.5, rx: (r() - 0.5) * 0.24, rz: (r() - 0.5) * 0.24, top: '#b9c1cb', solid: true }); }
  }
  for (const [a, b, w] of [[84, 17, 11], [94, 19, 11], [103, 21, 10]]) { const [x, z] = F(a, b); kit.box(x, 0, z, w, 34 + r() * 8, w, pick(r, ROCK), { ry: r(), top: GRASS[0] }); }
  buildTrail(kit, trail, r); const fallW = 11;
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
  for (const s of [-1, 1]) { kit.box(mx + s * 9.4, 0, mz - 4, 6, 17, 9, pick(r, SLATE), { ry: s * 0.12 }); kit.box(mx + s * 9, 17, mz - 4.5, 7.5, 4, 8, pick(r, SLATE), { ry: s * -0.1 }); torch(kit, mx + s * 5.9, 7, mz + 1.2); }
  kit.box(mx, 16, mz - 4.5, 21, 7, 8, SLATE[0], { rz: 0.02, solid: true, bottom: true }); kit.box(mx - 1, 22.6, mz - 6, 25, 4, 10, SLATE[2], { ry: 0.05, top: GRASS[1] }); for (let i = 0; i < 9; i++) kit.box(mx - 10 + i * 2.4, 13 - r() * 3 + 2, mz - 0.4, 1, 3 + r() * 2.5, 0.4, shade(GRASS[i % 3], 0.8), { layer: 'detail', studs: 'none', sway: 0.12, bottom: true });

  const spots = {
    summit: S, trail, tarn: [...F(FA.tarn), FA.y1], cave: CAVE, base: F(112), dev: F(80), F,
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

function buildTrail(kit, trail, r) {
  const wood = ['#b78350', '#a87546', '#c08d5a'], stone = ['#c5ab84', '#b99f79', '#cfb68f']; let last = [null, null], n = 0, acc = 0, lamp = 0;
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i], q = trail[i - 1]; acc += Math.hypot(p[0] - q[0], p[2] - q[2]); if (acc < 4 && i < trail.length - 1) continue; acc = 0; n++;
    const e = trail[Math.min(trail.length - 1, i + 1)], dx = e[0] - q[0], dz = e[2] - q[2], ry = Math.atan2(dx, dz), out = [Math.cos(p[3]), Math.sin(p[3])], gap = p[1] - field(p[0], p[2]), [al, s] = alongFall(p[0], p[2]), bridge = gap > 14 || (Math.abs(s) < 14 && al > 20 && al < 75);
    if (bridge) { for (let k = -1; k <= 1; k++) kit.box(p[0] + dx / 4 * k * 0.72, p[1] - 0.5, p[2] + dz / 4 * k * 0.72, 8.4, 0.5, 1.36, pick(r, wood), { ry, studs: 'none', solid: false, bottom: true }); kit.solid(p[0], p[1] - 0.5, p[2], 8.4, 0.5, 5, { ry, cam: false }); for (const sd of [-1, 1]) kit.box(p[0] + out[0] * sd * 3.6, p[1] - 1.1, p[2] + out[1] * sd * 3.6, 0.6, 0.6, 5.2, '#7a5230', { ry, studs: 'none', solid: false, bottom: true }); }
    else { kit.box(p[0], p[1] - 0.8, p[2], 9.6 + r(), 0.8, 5.4, pick(r, stone), { ry: ry + (r() - 0.5) * 0.08, bottom: true }); kit.box(p[0], p[1] - 0.8 - Math.min(9, Math.max(3.5, gap + 2)), p[2], 8.8, Math.min(9, Math.max(3.5, gap + 2)), 5.2, pick(r, ROCK), { ry: ry + (r() - 0.5) * 0.1, solid: false, bottom: true }); }
    // posts and rope on the side with the drop (on both sides of a bridge), a lantern now and then
    if (n % 2 === 0) for (const sd of bridge ? [1, -1] : [1]) {
      const k = sd > 0 ? 0 : 1, x = p[0] + out[0] * sd * 4.3, z = p[2] + out[1] * sd * 4.3; if (p[1] > MT.top - 3) { last[k] = null; continue; }
      kit.box(x, p[1] - 0.4, z, 0.5, 3.6, 0.5, '#7a5230', { ry, studs: 'none', solid: false }); const h = [x, p[1] + 2.9, z]; if (last[k] && Math.hypot(last[k][0] - x, last[k][2] - z) < 14) { const m = [(last[k][0] + x) / 2, (last[k][1] + h[1]) / 2 - 0.5, (last[k][2] + z) / 2]; kit.tube([last[k], m, h], [0.13, 0.13, 0.13], '#d8c49a', { n: 4, shade: false }); } last[k] = h;
      if (sd > 0 && ++lamp % 5 === 0) T.lantern(kit, x, p[1] + 3.2, z, { r: 30 });
    }
    if (!bridge) last[1] = null;
  }
}
export function torch(kit, x, y, z, o = {}) {
  kit.tube([[x, y - 1.6, z - 0.5], [x, y, z]], [0.22, 0.3], '#6b4526', { n: 5, cap: true, shade: false }); kit.box(x, y - 0.1, z, 0.75, 0.5, 0.75, '#ffb84d', { studs: 'none', solid: false, emit: 1, shade: false, ry: 0.6 }); kit.box(x, y + 0.35, z, 0.4, 0.55, 0.4, '#ffe08a', { studs: 'none', solid: false, emit: 1, shade: false });
  kit.lamp(x, y + 0.6, z, { color: '#ff9d45', r: o.r || 34, p: o.p ?? 1, always: true, glow: 6, flicker: 0.35 });
}
