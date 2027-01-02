// Overcontrol RNG: the land. The island is a grid of 4 stud cells: a patchwork of grass plates at slightly different
// heights, brown cliffs down to the sea, beaches, a river from the mountain to a lake, and paths to every place. The
// same grid tells the game how high the ground is and where the water is.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLow } from './card.js';
import { rng, noise, rgb, blend, shade, smooth, pick, U } from './kit.js';
import * as T from './trees.js';

export const SEA = -6, POOL = -1.25;                 // how high the sea, and the river and the lake, are
const S = 4, X0 = -352, Z0 = -384, NX = 176, NZ = 174;
// Flat ground for the places: [x, z, radius, height, how softly it runs out]
const FLAT = [[0, 0, 42, 0, 20], [150, -24, 64, 2, 22], [-84, -8, 24, 3, 16], [-78, -80, 22, 5, 14], [-196, 58, 24, 9, 20], [-172, 188, 34, 4, 18], [192, 132, 58, 0, 20], [240, 160, 20, 0, 16], [96, 74, 36, 2, 16],
  [-96, 98, 28, 2, 16], [0, 98, 20, 0, 10], [46, -122, 24, 1, 12], [-24, -90, 16, 2, 12], [6, -104, 14, 2, 10], [-152, -34, 25, 7, 14], [276, -284, 18, 6, 16]];
// Paths: how wide, then [x, z, height] from one end to the other
export const PATHS = [
  [5, [0, -34, 0], [-4, -62, 0.5], [2, -84, 1.5], [6, -100, 2]], [5, [-4, -62, 0.5], [-14, -78, 1.5], [-25, -92, 2]], [4, [0, -60, 0.5], [20, -84, 1], [34, -104, 1]],
  [5, [34, -6, 0], [60, -8, 0], [90, -14, 1.5], [118, -20, 2]], [5, [-34, -2, 0], [-58, 6, 1.5], [-84, 12, 3], [-120, 22, 5], [-158, 44, 8], [-186, 56, 9]], [4, [-26, -28, 0], [-48, -50, 2.5], [-70, -66, 5]],
  [5, [0, 34, 0], [-4, 66, 0], [0, 98, 0]], [4, [-22, 32, 0], [-56, 66, 1], [-90, 92, 2], [-126, 132, 3], [-158, 162, 4], [-172, 180, 4]], [4, [27, 25, 0], [44, 42, 0], [66, 58, 0.5], [88, 68, 2]],
  [4, [104, 80, 2], [128, 98, 1], [152, 114, 0]], [4, [228, 104, 0], [240, 84, -0.5], [246, 66, -2]], [4, [112, 58, 2], [128, 34, 2], [140, 14, 2]], [3, [-84, 12, 3], [-112, -8, 5], [-146, -28, 7]], [3, [205, -40, 2], [232, -110, 5], [250, -190, 7], [270, -262, 6]]];
const RIVER = [9, [46, -122], [50, -104], [62, -78], [58, -42], [64, -4], [60, 34], [44, 70], [22, 100], [6, 126]];
export const OUT = [8, [2, 150], [8, 188], [18, 222], [26, 258], [30, 300]], CREEK = [5, [-216, 14], [-238, 34], [-262, 42], [-300, 52], [-330, 60]];
export const LAKE = { x: 0, z: 136, rx: 54, rz: 34 };
const BLOBS = [[0, -10, 262, 236], [-20, -212, 182, 124], [192, 122, 104, 92], [212, 40, 96, 90], [-176, 172, 100, 92], [-206, 40, 96, 100], [262, -270, 52, 50], [215, -150, 78, 96]];
export const GRASS = ['#64a23f', '#589539', '#70ad47'], WOODS = ['#48853c', '#407a38', '#528f42'], DIRT = ['#b58a63', '#a27852', '#8f6847', '#7d593d'], SAND = '#efdcae';

function toLine(x, z, line) {   // the nearest point of a line: [distance, its height there, how far along]
  let best = 1e9, y = 0, al = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best) { best = d; y = a[2] === undefined ? 0 : a[2] + (b[2] - a[2]) * t; al = i - 1 + t; }
  }
  return [best, y, al];
}
function inland(x, z) {   // about how many studs inside the coast
  let d = -1e9; for (const [cx, cz, rx, rz] of BLOBS) d = Math.max(d, (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz));
  return d + (noise(x / 46, z / 46, 11) - 0.5) * 34 + (noise(x / 17, z / 17, 12) - 0.5) * 9;
}
const beach = (x, z) => Math.max(1 - Math.hypot((x - 262) / 86, (z - 58) / 62), 1 - Math.hypot((x + 290) / 60, (z - 60) / 44), 1 - Math.hypot((x - 60) / 74, (z - 246) / 42));
const woods = (x, z) => noise(x / 60, z / 60, 21) * 0.6 + noise(x / 26, z / 26, 22) * 0.4;

export function createLand(kit) {
  const n = NX * NZ, H = new Float32Array(n), K = new Uint8Array(n), C = new Array(n), WL = new Float32Array(n).fill(-99), FL = new Float32Array(n), r = rng(2026);
  // plates: every cell belongs to the nearest one, measured in squares, which gives blocky edges
  const PS = 23, PX = Math.ceil(NX * S / PS) + 2, PZ = Math.ceil(NZ * S / PS) + 2, plates = [];
  for (let j = 0; j < PZ; j++) for (let i = 0; i < PX; i++) plates.push({ x: X0 + (i - 0.5 + r() * 0.9) * PS, z: Z0 + (j - 0.5 + r() * 0.9) * PS, a: 0.72 + r() * 0.65, up: pick(r, [0, 0, 0.5, 1]), tone: Math.floor(r() * 3) });
  for (const p of plates) p.h = Math.round((1.5 + 11 * Math.pow(noise(p.x / 92, p.z / 92, 1), 1.6) + 3.4 * (1 - smooth(4, 52, inland(p.x, p.z)))) / 1.5) * 1.5 + p.up;
  const plateAt = (x, z) => { const i = Math.floor((x - X0) / PS), j = Math.floor((z - Z0) / PS); let b = null, bd = 1e9; for (let v = j - 1; v <= j + 2; v++) for (let u = i - 1; u <= i + 2; u++) { const p = plates[v * PX + u]; if (!p || u < 0 || u >= PX) continue; const d = Math.max(Math.abs(p.x - x) / p.a, Math.abs(p.z - z) * p.a); if (d < bd) { bd = d; b = p; } } return b; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const c = j * NX + i, x = X0 + (i + 0.5) * S, z = Z0 + (j + 0.5) * S, p = plateAt(x, z), e = inland(x + (p.x - x) * 0.5, z + (p.z - z) * 0.5), be = beach(x, z), wd = woods(x, z);
    let h = p.h, flat = 1, kind = 1;
    for (const [fx, fz, fr, fy, ff] of FLAT) { const d = Math.hypot(x - fx, z - fz); if (d < fr + ff) { const k = smooth(fr, fr + ff, d); h = fy + (h - fy) * k; flat = Math.min(flat, k); } }
    let pd = 1e9, py = 0; for (const L of PATHS) { const [d, y] = toLine(x, z, L); if (d - L[0] < pd) { pd = d - L[0]; py = y; } }
    if (pd < 14) { const k = smooth(0, 14, pd); h = py + (h - py) * k; flat = Math.min(flat, smooth(2, 10, pd)); if (pd < 0) kind = 2; }
    h = flat > 0.98 ? p.h : flat > 0.02 ? Math.round(h / 1.5) * 1.5 : Math.round(h * 2) / 2; if (kind === 2) h = Math.round(py * 2) / 2;
    if (kind === 1 && wd > 0.56 && flat > 0.3) kind = 5;
    if (Math.hypot(x - 192, z - 132) < 33) kind = 6;
    if (be > 0 && kind !== 6) { const up = Math.max(-9, Math.min(1.5, (e - 6) * 0.17 - 3 + (1 - be) * 1.2)); if (be > 0.16 || e < 18) { h = Math.round(Math.min(h, up) * 2) / 2; kind = kind === 2 && h > SEA + 1 ? 2 : 3; } }
    // the river, the lake and the creek
    const [dr, , al] = toLine(x, z, RIVER), [dov] = toLine(x, z, OUT), [dc] = toLine(x, z, CREEK), wob = (noise(x / 14, z / 14, 5) - 0.5) * 4, lk = (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * 34 + wob;
    const w = Math.min(dr - (al < 0.5 ? 15 : RIVER[0] + wob * 0.5), dov - OUT[0] - wob * 0.4, dc - CREEK[0] - wob * 0.3, lk);
    if (e > 0) {
      if (w < 0) { h = Math.round(POOL - 1.6 - Math.min(7, -w * (lk < 0 ? 0.42 : 0.34))); kind = 0; WL[c] = POOL; }
      else if (w < 14) { const m = w < 6 ? 0 : 1.5; if (h > m) h = m; if (w < 3 && lk < 4 && kind === 1 && noise(x / 20, z / 20, 8) > 0.45) kind = 3; }
    }
    if (e <= 0 || (kind === 3 && h < SEA)) { if (e <= 0) { h = Math.min(kind === 3 ? h : 0, Math.round(SEA - 2 - Math.min(9, -e * 0.3))); if (e < -40) h = -99; } kind = 0; WL[c] = SEA; }
    H[c] = h; K[c] = kind; FL[c] = flat;
    const g = (kind === 5 ? WOODS : GRASS)[p.tone];
    C[c] = kind === 0 ? shade('#dcc795', 1 + Math.max(-0.45, (h - WL[c]) * 0.05)) : kind === 2 ? pick(r, ['#d9c49b', '#d5bf95', '#dcc8a1']) : kind === 3 ? pick(r, [SAND, SAND, '#ead5a3']) : kind === 6 ? pick(r, ['#dcbb7a', '#d8b572', '#e0c084']) : blend(g, '#b9c25a', smooth(0.4, 0.75, noise(x / 70, z / 70, 31)) * 0.22);
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ ? -99 : H[j * NX + i]);
  const cell = (x, z) => { const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  const land = {
    H, K, WL, FL, S, X0, Z0, NX, NZ, cell,
    ground: (x, z) => { const c = cell(x, z); return c < 0 ? -99 : H[c]; },
    kind: (x, z) => { const c = cell(x, z); return c < 0 ? 0 : K[c]; },
    waterAt: (x, z) => { const c = cell(x, z); return c < 0 ? SEA : WL[c] > -90 ? WL[c] : null; },   // how high the water is here, or null
    inland, woods, pathDist: (x, z) => { let d = 1e9; for (const L of PATHS) d = Math.min(d, toLine(x, z, L)[0] - L[0]); return d; },
    level(x, z, h) { const c = cell(x, z); if (c >= 0) H[c] = h; },
    paint(x, z, h, color) { const c = cell(x, z); if (c >= 0) { H[c] = h; K[c] = 7; C[c] = color; WL[c] = -99; } },   // 7: bare rock
  };
  land.build = () => build(kit, land, C, at);
  return land;
}

// The ground as triangles: tops in pieces of 8 studs, sides with a lip of grass over layers of dirt.
function build(kit, land, C, at) {
  const { H, K, WL } = land, r = rng(5);
  const flat = (i, j, w, d, c) => {
    const x0 = X0 + i * S - 0.012, x1 = X0 + (i + w) * S + 0.012, z0 = Z0 + j * S - 0.012, z1 = Z0 + (j + d) * S + 0.012, y = H[c], b = kit.buf('base', (x0 + x1) / 2, (z0 + z1) / 2), k = K[c] === 2 ? 0.985 + r() * 0.03 : 1, v = b.nv, col = rgb(C[c]);
    b.vert(x0, y, z1, 0, 1, 0, 0, 0, col, k, 0, 0, 0); b.vert(x1, y, z1, 0, 1, 0, w * S, 0, col, k, 0, 0, 0); b.vert(x1, y, z0, 0, 1, 0, w * S, d * S, col, k, 0, 0, 0); b.vert(x0, y, z0, 0, 1, 0, 0, d * S, col, k, 0, 0, 0); b.tri(v, v + 1, v + 2); b.tri(v, v + 2, v + 3);
  };
  const same = (a, b) => H[a] === H[b] && C[a] === C[b];
  for (let j = 0; j < NZ; j += 2) for (let i = 0; i < NX; i += 2) {
    const c = j * NX + i, q = [c, c + 1, c + NX, c + NX + 1];
    if (q.every(k => same(k, c)) && K[c] !== 2) { if (H[c] > -90) flat(i, j, 2, 2, c); } else q.forEach((k, e) => { if (H[k] > -90) flat(i + (e & 1), j + (e >> 1), 1, 1, k); });
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const h = H[j * NX + i]; if (h > -14) kit.occ.column(X0 + i * S, Z0 + j * S, X0 + (i + 1) * S, Z0 + (j + 1) * S, h); }
  // stones and roots that stick out of the high banks
  const q = rng(91), stick = (h, foot, ax, az, bx, bz, nx, nz, n) => {
    for (let ry = Math.atan2(nx, nz); n > q(); n--) {
      const t = 0.06 + q() * 0.88, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (q() < 0.62) { const w = 0.8 + q() * 1.5; kit.slab(x + nx * 0.1, foot + 0.1 + q() * (h - foot - 2.4), z + nz * 0.1, w, 0.8, w * (0.55 + q() * 0.25), pick(q, ['#969aa1', '#a8a297', '#868a92']), { ry, rx: Math.PI / 2, taper: 0.62, cut: 0.3, studs: 'none', solid: false, layer: 'detail' }); }
      else { const s = (q() - 0.5) * 1.8, d = 1.2 + q() * 1.8, p = (o, k, y) => [x + nx * o + nz * s * k, y, z + nz * o - nx * s * k]; kit.tube([p(-0.2, 0, h - 0.8), p(0.55, 0.3, h - 1 - d * 0.45), p(0.3, 1, h - 1 - d)], [0.2, 0.14, 0.04], pick(q, ['#8a6240', '#76522f', '#9a7049']), { n: 4, shade: false, layer: 'detail' }); }
    }
  };
  // sides: runs of up to 4 cells with the same heights on both sides
  const wall = (c, h, low, ax, az, bx, bz, nx, nz) => {
    const L = Math.hypot(bx - ax, bz - az), b = kit.buf('base', (ax + bx) / 2, (az + bz) / 2), grass = K[c] === 1 || K[c] === 5, tall = h - low; if (grass && h - Math.max(low, SEA) > 4.2) stick(h, Math.max(low, SEA), ax, az, bx, bz, nx, nz, L / 4 * (low < SEA ? 0.3 : Math.min(1.3, tall / 6)));
    const face = (y0, y1, out, col, k0, k1) => { const v = b.nv, ox = nx * out, oz = nz * out; b.vert(ax + ox, y0, az + oz, nx, 0, nz, 0, 0, col, k0, 0, 0, 0); b.vert(bx + ox, y0, bz + oz, nx, 0, nz, 0, 0, col, k0, 0, 0, 0); b.vert(bx + ox, y1, bz + oz, nx, 0, nz, 0, 0, col, k1, 0, 0, 0); b.vert(ax + ox, y1, az + oz, nx, 0, nz, 0, 0, col, k1, 0, 0, 0); b.tri(v, v + 1, v + 2); b.tri(v, v + 2, v + 3); };
    if (!grass) { if (K[c] === 7) { let y = h, i = 0; while (y > low + 0.01) { const t = Math.min(y - low, 6), q = shade(C[c], Math.max(0.35, 0.8 - i * 0.12)); face(y - t, y, 0, q, 0.9, 1); y -= t; i++; } return; }
      const cs = K[c] === 0 ? shade(C[c], 0.9) : K[c] === 2 ? '#b79e74' : K[c] === 6 ? '#b8935a' : '#d5bd88'; let y = h; if (tall > 5) { face(h - 2, h, 0, rgb(cs), 1, 1); y = h - 2; } else { face(low, h, 0, rgb(cs), 0.9, 1); return; } layers(y); return; }
    const lip = tall >= 1.9 ? 0.4 : 0, top = rgb(C[c]);
    if (lip) {   // the grass hangs over the edge a little
      const e = h - (nx ? 0.045 : 0.025); face(h - 0.75, e, lip, top, 0.8, 0.9); const v = b.nv, ox = nx * lip, oz = nz * lip;
      for (const [y, ny, k] of [[e, 1, 1], [h - 0.75, -1, 0.6]]) { const u = b.nv; b.vert(ax, y, az, 0, ny, 0, 0, 0, top, k, 0, 0, 0); b.vert(bx, y, bz, 0, ny, 0, 0, 0, top, k, 0, 0, 0); b.vert(bx + ox, y, bz + oz, 0, ny, 0, 0, 0, top, k, 0, 0, 0); b.vert(ax + ox, y, az + oz, 0, ny, 0, 0, 0, top, k, 0, 0, 0); if (ny > 0) { b.tri(u, u + 2, u + 1); b.tri(u, u + 3, u + 2); } else { b.tri(u, u + 1, u + 2); b.tri(u, u + 2, u + 3); } }
      layers(h);
    } else face(low, h, 0, top, 0.74, 0.86);
    function layers(y) { let i = 0; while (y > low + 0.01) { const t = Math.min(y - low, i ? 4.5 : 3), col = rgb(DIRT[Math.min(3, i)]), k = 0.94 + r() * 0.12; face(y - t, y, 0, col, k * 0.9, k); y -= t; i++; } }
    void L;
  };
  for (let j = 0; j < NZ; j++) for (const [dj, dir] of [[1, 1], [-1, -1]]) for (let i = 0; i < NX;) {   // sides that face south and north
    const c = j * NX + i, h = H[c], g = at(i, j + dj), low = Math.max(g, K[c] === 7 ? -30 : -17); if (h < -90 || low >= h) { i++; continue; }
    let e = i + 1; while (e < NX && e - i < 4 && H[j * NX + e] === h && C[j * NX + e] === C[c] && at(e, j + dj) === g) e++;
    const z = Z0 + (j + (dj > 0 ? 1 : 0)) * S, xa = X0 + i * S, xb = X0 + e * S; if (dir > 0) wall(c, h, low, xa, z, xb, z, 0, 1); else wall(c, h, low, xb, z, xa, z, 0, -1); i = e;
  }
  for (let i = 0; i < NX; i++) for (const [di, dir] of [[1, 1], [-1, -1]]) for (let j = 0; j < NZ;) {   // east and west
    const c = j * NX + i, h = H[c], g = at(i + di, j), low = Math.max(g, K[c] === 7 ? -30 : -17); if (h < -90 || low >= h) { j++; continue; }
    let e = j + 1; while (e < NZ && e - j < 4 && H[e * NX + i] === h && C[e * NX + i] === C[c] && at(i + di, e) === g) e++;
    const x = X0 + (i + (di > 0 ? 1 : 0)) * S, za = Z0 + j * S, zb = Z0 + e * S; if (dir > 0) wall(c, h, low, x, zb, x, za, 1, 0); else wall(c, h, low, x, za, x, zb, -1, 0); j = e;
  }
  // blocks of earth and rock leaning out of the sea cliffs, so the coast isn't one straight wall
  for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const c = j * NX + i, h = H[c]; if (WL[c] !== SEA || h < -90) continue;
    let up = -99, sx = 0, sz = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + b) * NX + i + a; if (WL[q] === SEA || H[q] < -90 || K[q] === 3) continue; if (H[q] > up) up = H[q]; sx += a; sz += b; }
    if (up < 1 || r() > 0.34) continue;
    const x = X0 + (i + 0.5) * S + sx * 1.5, z = Z0 + (j + 0.5) * S + sz * 1.5, t = r(), hh = t < 0.35 ? 3 + r() * 3 : (up - SEA) * (0.45 + r() * 0.5) + 2, w = 6 + r() * 7, grass = t > 0.75;
    kit.box(x, SEA - 3, z, w, hh, w * (0.7 + r() * 0.4), t < 0.35 ? pick(r, ['#8c8f94', '#7d8086']) : pick(r, DIRT), { ry: r() * 1.5, top: t < 0.35 ? '#a3a6aa' : grass ? GRASS[Math.floor(r() * 3)] : shade(DIRT[0], 1.1), j: 0.07, grad: 0.85, bottom: false });
  }
}

// ---------------- water ----------------
// One shader for the sea, the lake, the river and every pool: light and clear by the shore, dark blue further out, slow
// lines of light, and foam that comes and goes along the edge.
export function createWater(kit, land, quality) {
  const { NX, NZ, WL, H } = land, D = new Float32Array(NX * NZ), far = 60;
  for (let c = 0; c < D.length; c++) D[c] = WL[c] > -90 && H[c] < WL[c] ? 1e3 : 0;
  const pass = (a, b, s) => { for (let j = a; j !== b; j += s) for (let q = 0; q < NX; q++) { const i = s > 0 ? q : NX - 1 - q, c = j * NX + i; for (const [u, v, w] of [[-s, 0, S], [0, -s, S], [-s, -s, S * 1.41], [s, -s, S * 1.41]]) { const x = i + u, z = j + v; if (x >= 0 && z >= 0 && x < NX && z < NZ) D[c] = Math.min(D[c], D[z * NX + x] + w); } } };
  pass(0, NZ, 1); pass(NZ - 1, -1, -1);
  const px = new Uint8Array(NX * NZ * 4); for (let c = 0; c < D.length; c++) { px[c * 4] = Math.min(255, D[c] / far * 255); px[c * 4 + 3] = 255; }
  const shore = new THREE.DataTexture(px, NX, NZ); shore.magFilter = shore.minFilter = THREE.LinearFilter; shore.needsUpdate = true;
  const NT = 64, nd = new Uint8Array(NT * NT * 4), wrapN = (x, y, f, s) => { const a = x / NT * f, b = y / NT * f, u = x / NT, v = y / NT; return noise(a, b, s) * (1 - u) * (1 - v) + noise(a - f, b, s) * u * (1 - v) + noise(a, b - f, s) * (1 - u) * v + noise(a - f, b - f, s) * u * v; };
  for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) { const k = (y * NT + x) * 4; nd[k] = 255 * wrapN(x, y, 6, 3); nd[k + 1] = 255 * wrapN(x, y, 9, 4); nd[k + 3] = 255; }
  const nt = new THREE.DataTexture(nd, NT, NT); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { t: U.uTime, shore: { value: shore }, nt: { value: nt }, box: { value: new THREE.Vector4(X0, Z0, NX * S, NZ * S) }, shallow: { value: new THREE.Color('#5fd9d6') }, deep: { value: new THREE.Color('#1c78c4') }, light: { value: new THREE.Color('#ffffff') }, foam: { value: new THREE.Color('#ffffff') }, haze: { value: new THREE.Color('#c3e6fb') }, fogR: { value: new THREE.Vector2(130, 1150) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t; uniform sampler2D shore; uniform sampler2D nt; uniform vec4 box; uniform vec3 shallow; uniform vec3 deep; uniform vec3 light; uniform vec3 foam; uniform vec3 haze; uniform vec2 fogR; varying vec3 vW;
void main(){
  if ( vW.y < -5.0 && abs( vW.x + 19.0 ) < 15.0 && abs( vW.z + 186.0 ) < 50.0 ) discard;   // the chasm in the cave is deeper than the sea
  float vD = distance( vW, cameraPosition );
  vec2 q = ( vW.xz - box.xy ) / box.zw, e = abs( q - 0.5 );
  float d = max( 60.0 * smoothstep( 0.47, 0.5, max( e.x, e.y ) ), texture2D( shore, q ).r * ${far.toFixed(1)} - 2.0 );
  float a = texture2D( nt, vW.xz * 0.0105 + vec2( t * 0.0040, t * 0.0026 ) ).r, b = texture2D( nt, vW.xz * 0.0125 - vec2( t * 0.0034, - t * 0.0046 ) ).g;
  vec3 c = mix( shallow, deep, smoothstep( 0.0, 40.0, d + ( a - 0.5 ) * 14.0 ) );
  float near = 1.0 - smoothstep( 120.0, 420.0, vD );
  float l = smoothstep( 0.80, 1.0, 1.0 - abs( a - b ) * 3.4 ); c += light * l * ( 0.05 + 0.13 * near );
  float w = d + ( b - 0.5 ) * 3.0 + sin( t * 0.7 + a * 9.0 ) * 0.55, f = smoothstep( 1.5, 0.5, w ) + 0.42 * smoothstep( 0.9, 0.0, abs( w - 4.2 - sin( t * 0.35 ) * 1.4 ) ) * smoothstep( 0.35, 0.6, a );
  c = mix( c, foam, clamp( f, 0.0, 1.0 ) * 0.82 );
  float fog = smoothstep( fogR.x, fogR.y, vD ); c = mix( c, haze, fog );
  gl_FragColor = vec4( c, max( fog, mix( 0.62, 0.97, smoothstep( 0.0, 22.0, d ) ) + 0.3 * clamp( f, 0.0, 1.0 ) ) );
  #include <colorspace_fragment>
}`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat); sea.rotation.x = -Math.PI / 2; sea.position.y = SEA; sea.renderOrder = 1; kit.away.add(sea);
  // the river, lake and creek: rows of cells, a little under the banks
  const P = [], I = []; const quad = (x0, x1, z0, z1, y) => { const v = P.length / 3; P.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0); I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX;) { if (WL[j * NX + i] !== POOL) { i++; continue; } let e = i; while (e < NX && WL[j * NX + e] === POOL) e++; quad(X0 + i * S, X0 + e * S, Z0 + j * S, Z0 + (j + 1) * S, POOL); i = e; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const fresh = new THREE.Mesh(g, mat); fresh.renderOrder = 2; kit.root.add(fresh);
  // (pools up high: the same water, without the shore picture, which only knows the ground)
  let pm = null; const poolMat = () => pm || (pm = (() => { const m = mat.clone(); m.uniforms = { ...mat.uniforms }; m.fragmentShader = mat.fragmentShader.replace(/float d = max\([^;]+;/, 'float d = 9.0;'); return m; })());
  const falls = [], day = { shallow: new THREE.Color('#66dcd4'), deep: new THREE.Color('#1f7fcb') }, nite = { shallow: new THREE.Color('#2a6f9a'), deep: new THREE.Color('#0f2d66') }, tmp = new THREE.Color();
  return {
    mat, sea, pools: [],
    pool(x, y, z, R) { const g = new THREE.CircleGeometry(R, 14), m = new THREE.Mesh(g, poolMat()); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; kit.root.add(m); this.pools.push({ x, y, z, R }); },
    // a waterfall down the points P ([x, y, z]), w wide: two sheets of falling water, foam and mist where it lands
    fall(pts, w, o = {}) {
      const tex = fallTex(), mk = (W, off, op, speed) => {
        const p = [], uv = [], ix = []; let len = 0;
        pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = b[0] - a[0], nz = b[2] - a[2]; const L = Math.hypot(nx, nz); if (L < 0.01) { nx = o.nx ?? 0; nz = o.nz ?? 1; } else { nx /= L; nz /= L; } if (i) len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]); const h = W / 2 * (1 + (o.spread || 0.12) * i / (pts.length - 1)); for (const s of [-1, 1]) { p.push(q[0] + nz * h * s + nx * off, q[1], q[2] - nx * h * s + nz * off); uv.push(s < 0 ? 0 : W / 5, -len / 18); } if (i) { const v = i * 2; ix.push(v - 2, v, v - 1, v - 1, v, v + 1); } });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
        const tx = tex.clone(); tx.needsUpdate = true; const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 3; kit.root.add(m); falls.push({ m, tx, speed, op });
      };
      mk(w, 0, 0.92, 0.85); mk(w * 0.7, 0.5, 0.6, 1.25);
      const e = pts[pts.length - 1]; if (o.mist !== 0) mist(kit, e[0], e[1], e[2], w, isLow(quality) ? 5 : 10);
    },
    update(dt, t, env, cur) {
      const k = cur.night, lum = Math.min(1.12, 0.32 + cur.sun * 0.12 + cur.hemi * 0.16), un = mat.uniforms;
      un.shallow.value.copy(day.shallow).lerp(nite.shallow, k).multiplyScalar(lum + k * 0.5).lerp(tmp.copy(cur.fog), 0.14); un.deep.value.copy(day.deep).lerp(nite.deep, k).multiplyScalar(lum + k * 0.5).lerp(tmp.copy(cur.top), 0.18);
      un.light.value.copy(cur.sunColor).multiplyScalar(0.55 + 0.45 * (1 - k)); un.foam.value.set('#ffffff').multiplyScalar(0.5 + 0.5 * (1 - k)); un.haze.value.copy(cur.bottom); un.fogR.value.set(cur.near * 1.4, cur.far * 0.92);
      for (const f of falls) { f.tx.offset.y += dt * f.speed; f.m.material.color.setScalar(1 - 0.42 * k); }
    },
  };
}
function mist(kit, x, y, z, w, n) {
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, 'rgba(255,255,255,.75)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const list = Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 4; kit.root.add(s); return { s, t: i / n, x: 0, z: 0, v: 0.12 + (i % 3) * 0.04 }; });
  kit.animate(dt => { for (const p of list) { p.t += dt * p.v; if (p.t > 1) { p.t -= 1; p.x = (Math.random() - 0.5) * w * 1.1; p.z = (Math.random() - 0.5) * 4; } p.s.position.set(x + p.x, y + 0.5 + p.t * w * 0.6, z + p.z); p.s.scale.setScalar(w * (0.35 + p.t * 0.7)); p.s.material.opacity = Math.sin(p.t * Math.PI) * 0.34; } });
}
let ft = null;
function fallTex() {
  if (ft) return ft;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), r = rng(8);
  x.fillStyle = 'rgba(150,214,240,.72)'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 120; i++) { const w = 1.5 + r() * 5, X = r() * 128, y = r() * 256, h = 30 + r() * 90; x.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.5})`; for (const [a, b] of [[0, 0], [0, -256], [-128, 0], [128, 0]]) x.fillRect(X + a, y + b, w, h); }
  ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; return ft;
}

// ---------------- what grows on it ----------------
// Forests, bushes, rocks, flowers and grass. free(x, z, r): whether nothing stands there.
export function plant(kit, land, free) {
  const r = rng(909), put = [], low = kit.low;
  const room = (x, z, R) => { if (!free(x, z, R)) return false; for (const p of put) if (Math.hypot(p[0] - x, p[1] - z) < p[2] + R) return false; return true; };
  const level = (x, z, R) => { const h = land.ground(x, z); for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R]]) if (Math.abs(land.ground(x + a, z + b) - h) > 2) return false; return true; };
  const tree = (x, z, R, make) => { if (land.kind(x, z) !== 1 && land.kind(x, z) !== 5) return false; if (!room(x, z, R) || !level(x, z, 4) || land.pathDist(x, z) < 6) return false; make(x, land.ground(x, z), z); put.push([x, z, R]); return true; };
  // where each kind of tree likes to stand
  const zone = (x, z) => (Math.hypot(x + 20, z + 205) < 200 && z < -60 ? 'pine' : Math.hypot(x, z - 136) < 105 ? 'pink' : x > 170 && z < -60 ? 'autumn' : x < -110 && z > 100 ? 'dark' : x > 120 && z < 60 ? 'birch' : 'oak');
  let trees = 0;
  for (let k = 0; k < 5200 && trees < (low ? 95 : 150); k++) {
    const x = -318 + r() * 640, z = -330 + r() * 612, w = land.woods(x, z); if (land.inland(x, z) < 12) continue;
    const zn = zone(x, z), s = 0.85 + r() * 0.5; if (w < (zn === 'pine' ? 0.4 : zn === 'pink' ? 0.42 : 0.5) && r() < 0.93) continue;
    const ok = zn === 'pine' ? tree(x, z, 8.5, (a, h, b) => T.pine(kit, a, h, b, s)) : zn === 'pink' ? tree(x, z, 12, (a, h, b) => T.blossom(kit, a, h, b, s, { ground: land.ground })) : zn === 'birch' ? tree(x, z, 9, (a, h, b) => (r() < 0.6 ? T.birch(kit, a, h, b, s) : T.oak(kit, a, h, b, s * 0.95))) : zn === 'autumn' ? tree(x, z, 12, (a, h, b) => T.oak(kit, a, h, b, s, { leaf: r() < 0.6 ? 'autumn' : 'gold' })) : zn === 'dark' ? tree(x, z, 10, (a, h, b) => (r() < 0.45 ? T.dead(kit, a, h, b, s) : T.pine(kit, a, h, b, s * 0.85))) : tree(x, z, 12.5, (a, h, b) => T.oak(kit, a, h, b, s * 1.1, { leaf: r() < 0.7 ? 'oak' : 'deep' }));
    if (ok) trees++;
  }
  for (let k = 0, m = 0; k < 900 && m < 22; k++) { const x = 175 + r() * 130, z = 5 + r() * 105; if (land.kind(x, z) !== 3 || land.ground(x, z) < SEA + 3 || !room(x, z, 6)) continue; T.palm(kit, x, land.ground(x, z), z, 0.9 + r() * 0.4, { dir: Math.atan2(z - 58, x - 190) + (r() - 0.5) }); put.push([x, z, 6]); m++; }
  const some = (n, tries, f) => { let m = 0; for (let k = 0; k < tries && m < n; k++) { const x = -318 + r() * 640, z = -330 + r() * 612; if (f(x, z, land.kind(x, z))) m++; } };
  some(low ? 90 : 170, 5000, (x, z, k) => { if ((k !== 1 && k !== 5) || !room(x, z, 3) || land.pathDist(x, z) < 1.5 || land.inland(x, z) < 5) return false; const zn = zone(x, z), t = r(), h = land.ground(x, z), firm = (R, a = 0, all = true) => { for (let i = 0; i < (all ? 4 : 2); i++) { const e = a + i * Math.PI / (all ? 2 : 1), d = land.ground(x + Math.cos(e) * R, z + Math.sin(e) * R) - h; if (d < -1.2 || (!all && d > 1.2)) return false; } return true; };   // (nothing that sticks out over an edge)
    if (t < 0.55) T.bush(kit, x, h, z, 0.8 + r() * 0.7, { leaf: { pine: 'pine', autumn: 'autumn', birch: 'gold', oak: 'oak' }[zn] || 'deep', berries: r() < 0.25 ? '#e2483d' : null }); else if (t < 0.86) { const s = 0.6 + r() * 1.1; if (firm(s * 2.3)) T.rock(kit, x, h, z, s, { moss: true }); } else if (t < 0.93) { const s = 0.8 + r() * 0.4; if (firm(s * 1.6)) T.stump(kit, x, h, z, s); } else { const l = 9 + r() * 6, a = r() * 3; if (firm(l * 0.42, a, false)) T.log(kit, x, h, z, l, a); } put.push([x, z, 3]); return true; });
  some(low ? 24 : 60, 2500, (x, z, k) => { if (k !== 5 || !room(x, z, 1.5)) return false; T.mushrooms(kit, x, land.ground(x, z), z, { color: r() < 0.7 ? '#d5493b' : '#c79a52' }); return true; });
  // flowers stand in groups of one colour
  const FL = ['#ff6b6b', '#ffd54a', '#f3f0ff', '#c58bff', '#6fb7ff', '#ff9ecb'];
  some(low ? 60 : 170, 3000, (x, z, k) => {
    if (k !== 1 || !room(x, z, 2)) return false; const c = pick(r, FL);
    for (let i = 0, m = 5 + r() * 8; i < m; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 4.5, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (land.kind(px, pz) !== 1) continue; const h = land.ground(px, pz), t = 0.9 + r() * 0.8; kit.quad([px - 0.07, h, pz], [px + 0.07, h, pz], [px + 0.07, h + t, pz], [px - 0.07, h + t, pz], '#4f9040', { layer: 'detail', both: true, sways: [0, 0, 0.12, 0.12] }); kit.box(px, h + t - 0.1, pz, 0.5, 0.24, 0.5, c, { layer: 'detail', ry: r() * 1.5, studs: 'none', sway: 0.12, top: shade(c, 1.12) }); kit.box(px, h + t + 0.1, pz, 0.2, 0.1, 0.2, '#ffe28a', { layer: 'detail', studs: 'none', sway: 0.12 }); }
    return true;
  });
  // tufts of grass: three blades leaning apart
  some(low ? 700 : 2600, 16000, (x, z, k) => {
    if ((k !== 1 && k !== 5) || !free(x, z, 0.5) || land.pathDist(x, z) < 0.5) return false;
    const h = land.ground(x, z), g = shade((k === 5 ? WOODS : GRASS)[Math.floor(r() * 3)], 1.06), a0 = r() * 6.28, s = 0.8 + r() * 0.7;
    for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1, c = Math.cos(a), d = Math.sin(a), px = x + c * 0.25, pz = z + d * 0.25; kit.quad([px - d * 0.2, h, pz + c * 0.2], [px + d * 0.2, h, pz - c * 0.2], [px + c * 0.5 * s + d * 0.03, h + 1.5 * s, pz + d * 0.5 * s - c * 0.03], [px + c * 0.5 * s - d * 0.03, h + 1.5 * s, pz + d * 0.5 * s + c * 0.03], g, { layer: 'detail', both: true, n: [0, 1, 0], sways: [0, 0, 0.2, 0.2], colors: [shade(g, 0.8), shade(g, 0.8), shade(g, 1.15), shade(g, 1.15)] }); }
    return true;
  });
  // stones set into the paths, and pebbles beside them
  for (const L of PATHS) for (let i = 1; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d < len; d += low ? 5 : 3.1) { const t = d / len, o = (r() - 0.5) * L[0] * 1.5, nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len, x = a[0] + (b[0] - a[0]) * t + nx * o, z = a[1] + (b[1] - a[1]) * t + nz * o; if (land.kind(x, z) !== 2 || Math.hypot(x, z) < 40) continue; const s = 1.5 + r() * 1.5, c = pick(r, ['#b9ab8e', '#c6b896', '#a99c83']); kit.slab(x, land.ground(x, z) - 0.12, z, s, 0.32, s * (0.7 + r() * 0.4), c, { ry: r() * 3, taper: 0.93, layer: 'detail', cut: 0.24, studs: 'none', bottom: false }); }
  }
  return put;
}
