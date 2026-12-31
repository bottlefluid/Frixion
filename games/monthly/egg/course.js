// Egg Roll: how a track is made out of its line of text (tracks.js): the way, what the egg can touch, the land around it, nests,
// chicks and everything that moves. No pictures in here, so that a script can roll through every track too (_cloud/lab/bench).
//   f40 or f40,-8   straight on (and 8 down)      l90,24 r90,24 (,dy)   a bend of 90 degrees with radius 24     j12,-3  a gap
//   w14   how wide     k:plank   made of what     a:9   on stilts, the land lies 9 below (a:0: on the land again)    ~  a pond under it
//   n   a nest     c:x,y   a chick x to the right, y up     p:x,y   a paint pot     m:name,...   something that moves (movers.js)
//   [ ... ]   a side way that starts here     b:12   how far it leans in bends     t:name,x,...   a thing beside the way (look.js)
import { MOVERS } from './movers.js';
const { PI, sin, cos, min, max, floor, ceil, abs, hypot, sqrt, round } = Math, STEP = 2, clamp = (v, a, b) => max(a, min(b, v));
const h2 = (x, z, s) => { let n = (x * 374761393 + z * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; }
// how far a place is from the bridge over a pond
const shore = (p, x, z) => { let d = 1e9; if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) for (const q of p.S) d = min(d, hypot(x - q.x, z - q.z) - q.w / 2); return d; };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// what a surface is like: mu grip, rr how much it slows the egg, hard how much a knock hurts the shell, e how far the egg bounces
export const KIND = {
  dirt: { mu: 1.3, rr: 0.1, hard: 0.8, e: 0.1, edge: 'lane' }, grass: { mu: 1.1, rr: 0.9, hard: 0.5, e: 0.05, edge: 'lane' }, plank: { mu: 1.1, rr: 0.06, hard: 1, e: 0.18, edge: 'flat' }, rail: { mu: 1.1, rr: 0.06, hard: 1, e: 0.18, edge: 'rail' }, brick: { mu: 1.2, rr: 0.05, hard: 1.15, e: 0.2, edge: 'curb' },
  earth: { mu: 1.3, rr: 0.1, hard: 0.7, e: 0.1, edge: 'gutter' }, tube: { mu: 1.3, rr: 0.08, hard: 0.7, e: 0.1, edge: 'tube' }, root: { mu: 1.2, rr: 0.1, hard: 0.9, e: 0.15, edge: 'round' }, hay: { mu: 1.2, rr: 0.8, hard: 0.08, e: 0.12, edge: 'flat' }, mud: { mu: 0.8, rr: 2.4, hard: 0.3, e: 0, edge: 'lane' },
  board: { mu: 1.1, rr: 0.05, hard: 1, e: 0.2, edge: 'flat' }, book: { mu: 1.2, rr: 0.12, hard: 0.85, e: 0.12, edge: 'flat' }, cloth: { mu: 1.3, rr: 0.25, hard: 0.5, e: 0.08, edge: 'flat' }, tray: { mu: 0.9, rr: 0.03, hard: 1.3, e: 0.25, edge: 'rail' }, ruler: { mu: 1.1, rr: 0.05, hard: 1, e: 0.2, edge: 'flat' }, butter: { mu: 0.13, rr: 0.02, hard: 0.3, e: 0.05, edge: 'curb' }, sponge: { mu: 1.3, rr: 1, hard: 0.03, e: 0.5, edge: 'flat' },
  cloud: { mu: 1.1, rr: 0.3, hard: 0.1, e: 0.2, edge: 'puff' }, rainbow: { mu: 1, rr: 0.01, hard: 0.6, e: 0.1, edge: 'gutter' }, marble: { mu: 1, rr: 0.03, hard: 1.2, e: 0.22, edge: 'curb' }, flat: { mu: 1, rr: 0.03, hard: 1.2, e: 0.22, edge: 'flat' },
};
// the cut through a way: [across, up] from the left edge to the right one. h: half as wide
const PROFILE = {
  lane: h => [[-h - 7, -6], [-h - 2.6, 1.15], [-h - 1, 0.85], [-h + 1.4, 0.06], [0, 0], [h - 1.4, 0.06], [h + 1, 0.85], [h + 2.6, 1.15], [h + 7, -6]],
  flat: h => [[-h, -1], [-h, 0], [0, 0], [h, 0], [h, -1]], curb: h => [[-h - 1.1, -1.6], [-h - 1.1, 0.95], [-h, 0.95], [-h, 0], [0, 0], [h, 0], [h, 0.95], [h + 1.1, 0.95], [h + 1.1, -1.6]], rail: h => [[-h - 0.5, -1], [-h - 0.5, 1.7], [-h, 1.7], [-h, 0], [0, 0], [h, 0], [h, 1.7], [h + 0.5, 1.7], [h + 0.5, -1]],
  gutter: h => { const r = h * 1.15, l = []; for (let i = -5; i <= 5; i++) { const a = i / 5 * 1.02; l.push([sin(a) * r, r - cos(a) * r]); } return l; }, tube: h => { const l = []; for (let i = 0; i <= 14; i++) { const a = -PI + i / 14 * PI * 2; l.push([sin(a) * h, h - cos(a) * h]); } return l; }, round: h => { const l = []; for (let i = -4; i <= 4; i++) { const a = i / 4 * 1.25; l.push([sin(a) * h * 1.05, (cos(a) - 1) * h * 0.55]); } return l; },
  puff: h => [[-h - 1.6, -2.6], [-h - 1.4, 0.4], [-h - 0.2, 0.7], [-h + 1.6, 0.1], [0, 0], [h - 1.6, 0.1], [h + 0.2, 0.7], [h + 1.4, 0.4], [h + 1.6, -2.6]],
};
export const profile = (kind, h) => PROFILE[KIND[kind].edge](h);

// ---------------- from the text to the way ----------------
function walkText(text, W) {
  const parts = [], marks = [], st = { x: 0, y: 0, z: 0, a: 0, w: W.wide || 14, k: W.kind || 'dirt', air: W.air || 0, pond: 0, lean: 1 }, stack = []; let part = null, side = 0;
  const open = () => { part = { side, S: [] }; parts.push(part); }, put = (on, bank) => { part.S.push({ x: st.x, y: st.y, z: st.z, a: st.a, w: st.w, k: st.k, air: st.air, pond: st.pond, on, bank }); }; open();
  const go = (len, dy, turn, on) => { const n = max(1, round(len / STEP)), da = turn / n, dl = len / n, r = turn ? len / abs(turn) : 0, bank = turn ? -Math.sign(turn) * min(0.3, 7 / r) * st.lean : 0; for (let i = 0; i < n; i++) { put(on, bank); st.a += da / 2; st.x += sin(st.a) * dl; st.z += cos(st.a) * dl; st.a += da / 2; st.y += dy / n; if (!on && dy) st.air = max(W.ground0 ?? 0, st.air + dy / n); } if (!on && dy < 0 && st.air) st.air = max(st.air, st.pond ? 7 : 0); };
  for (const q of text.trim().split(/\s+/)) {
    const nums = s => s.split(',').map(Number); let m; if ((m = /^([flrj])(.+)$/.exec(q)) && /^[\d.,-]+$/.test(m[2])) { const v = nums(m[2]); if (m[1] === 'f') go(v[0], v[1] || 0, 0, true); else if (m[1] === 'j') { put(true, 0); go(v[0], v[1] || 0, 0, false); } else { const t = v[0] * PI / 180; go(t * v[1], v[2] || 0, m[1] === 'l' ? t : -t, true); } continue; }
    if (/^w[\d.]+$/.test(q)) st.w = +q.slice(1); else if (q === 'n') marks.push({ m: 'nest', p: part, i: part.S.length }); else if (q === '~') st.pond = 1; else if (q === '[') { put(true, 0); stack.push([part, { ...st }]); side++; open(); } else if (q === ']') { put(true, 0); const [p, s] = stack.pop(); part = p; Object.assign(st, s); side = p.side; }
    else { const [n, v] = q.split(':'); if (n === 'k') st.k = v; else if (n === 'a') { st.air = +v; st.pond = 0; } else if (n === 'b') st.lean = +v; else if ('cpmt'.includes(n) && v !== undefined) { const l = v.split(','); marks.push({ m: { c: 'chick', p: 'pot', m: 'mover', t: 'thing' }[n], p: part, i: part.S.length, v: n === 'm' || n === 't' ? l[0] : null, a: (n === 'm' || n === 't' ? l.slice(1) : l).map(x => (x === '' ? undefined : isNaN(+x) ? x : +x)) }); } else throw new Error('Egg Roll: what is ' + q + '?'); }
  }
  put(true, 0); return { parts, marks };
}
// heights, leaning and width change softly, but an edge before a gap stays an edge
function soften(S) {
  const run = (a, b) => { for (const k of ['y', 'bank', 'w']) for (let t = 0; t < 3; t++) { const l = S.slice(a, b + 1).map(q => q[k]); for (let i = a; i <= b; i++) { const r = min(3, i - a, b - i); let v = 0; for (let j = -r; j <= r; j++) v += l[i - a + j]; S[i][k] = v / (r * 2 + 1); } } };
  let a = 0; for (let i = 0; i < S.length; i++) if (!S[i].on || i === S.length - 1) { if (i - 1 >= a) run(a, S[i].on ? i : i - 1); a = i + 1; }
}
// the three directions at a point of the way: along it, to the right, up out of it
function frames(S) {
  let s = 0; for (let i = 0; i < S.length; i++) {
    const q = S[i], a = S[max(0, i - 1)], b = S[min(S.length - 1, i + 1)]; if (i) s += hypot(q.x - a.x, q.y - a.y, q.z - a.z); q.s = s; let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z; if (!q.on) { tx = sin(q.a); tz = cos(q.a); ty = 0; } const l = hypot(tx, ty, tz) || 1; q.t = [tx / l, ty / l, tz / l]; const h = hypot(q.t[0], q.t[2]) || 1, rx = -q.t[2] / h, rz = q.t[0] / h, ux = -q.t[0] * q.t[1] / h, uy = h, uz = -q.t[2] * q.t[1] / h, c = cos(q.bank || 0), n = sin(q.bank || 0);
    q.r = [rx * c - ux * n, -uy * n, rz * c - uz * n]; q.u = [ux * c + rx * n, uy * c, uz * c + rz * n];
  }
}
export const at = (q, x, y) => [q.x + q.r[0] * x + q.u[0] * y, q.y + q.r[1] * x + q.u[1] * y, q.z + q.r[2] * x + q.u[2] * y];

// ---------------- what the egg can touch ----------------
const CELL = 8;
export function createHard() {
  const T = [], grid = new Map(), key = (i, j) => i * 4096 + j;
  return {
    T, add(a, b, c, k) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = hypot(nx, ny, nz); if (l < 1e-6) return; const t = { a, b, c, n: [nx / l, ny / l, nz / l], k, y0: min(a[1], b[1], c[1]), y1: max(a[1], b[1], c[1]) }; T.push(t); for (let i = floor(min(a[0], b[0], c[0]) / CELL); i <= floor(max(a[0], b[0], c[0]) / CELL); i++) for (let j = floor(min(a[2], b[2], c[2]) / CELL); j <= floor(max(a[2], b[2], c[2]) / CELL); j++) { const q = key(i, j); let g = grid.get(q); if (!g) grid.set(q, g = []); g.push(t); } },
    quad(a, b, c, d, k) { this.add(a, b, c, k); this.add(a, c, d, k); },
    box(x, y, z, hx, hy, hz, ry, k) { const c = cos(ry), s = sin(ry), P = (a, b, e) => [x + a * hx * c + e * hz * s, y + b * hy, z - a * hx * s + e * hz * c]; for (const [i, j, l, m] of [[[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]]) this.quad(P(...i), P(...j), P(...l), P(...m), k); },
    // everything within r of a point: fn(triangle) once for each
    near(x, z, r, fn) { const i0 = floor((x - r) / CELL), i1 = floor((x + r) / CELL), j0 = floor((z - r) / CELL), j1 = floor((z + r) / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const g = grid.get(key(i, j)); if (g) for (const t of g) fn(t); } },
    // how far a look goes before it meets the way (for the camera)
    ray(o, d, far) { let best = far; const seen = new Set(), n = ceil(far / 6); for (let s = 0; s <= n; s++) { const x = o[0] + d[0] * far * s / n, z = o[2] + d[2] * far * s / n; this.near(x, z, 3, t => { if (seen.has(t)) return; seen.add(t); const N = t.n, q = N[0] * d[0] + N[1] * d[1] + N[2] * d[2]; if (abs(q) < 1e-5) return; const h = ((t.a[0] - o[0]) * N[0] + (t.a[1] - o[1]) * N[1] + (t.a[2] - o[2]) * N[2]) / q; if (h < 0.05 || h >= best) return; const p = [o[0] + d[0] * h, o[1] + d[1] * h, o[2] + d[2] * h], e = (a, b) => (b[1] - a[1]) * (p[2] - a[2]) * N[0] - (b[2] - a[2]) * (p[1] - a[1]) * N[0] + (b[2] - a[2]) * (p[0] - a[0]) * N[1] - (b[0] - a[0]) * (p[2] - a[2]) * N[1] + (b[0] - a[0]) * (p[1] - a[1]) * N[2] - (b[1] - a[1]) * (p[0] - a[0]) * N[2]; if (e(t.a, t.b) >= 0 && e(t.b, t.c) >= 0 && e(t.c, t.a) >= 0) best = h; }); } return best; },
  };
}

// ---------------- the land around it ----------------
// Its height at every corner of a grid: it lies under the way, falls away under bridges and rises into hills farther off.
export const M = 4;
function createLand(C, W) {
  const N = ceil(C.size / M) * 2, X0 = -N / 2 * M, V = N + 1, Y = new Float32Array(V * V), L = [], roll = W.hills ?? 26, seed = C.seed; for (const p of C.parts) p.S.forEach((q, i) => { if (i % 2 === 0 || !q.on) L.push(q); });
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const x = X0 + i * M, z = X0 + j * M; let a = 0, b = 0, c = 0, e = 0, near = 1e9, top = 1e9, cut = 1e9;
    for (const q of L) { const dx = x - q.x, dz = z - q.z, d2 = dx * dx + dz * dz, f = 1 / (d2 + 2500); c += f * (q.y - (q.air ? q.air * 0.6 : 0)); e += f; if (d2 > 14000) continue; const d = sqrt(d2), h = q.w / 2; if (!q.air) { const g = 1 / (d2 * d2 + 300); a += g * q.y; b += g; near = min(near, d - h); if (d < h + 9) top = min(top, q.y - 1.1); } else { const low = q.y - q.air + max(0, d - h - 5) ** 1.35 * 0.32; if (low < cut) cut = low; } }
    const far = c / e + (noise(x * 0.012, z * 0.012, seed) * 0.62 + noise(x * 0.031, z * 0.031, seed + 5) * 0.28 + noise(x * 0.09, z * 0.09, seed + 9) * 0.1 - 0.42) * roll * (0.55 + 0.75 * smooth(60, 170, near === 1e9 ? 200 : near)); let y = b ? far + (a / b - 1.1 - far) * (1 - smooth(9, 62, near)) : far; if (near > 7) y += (noise(x * 0.11, z * 0.11, seed + 3) - 0.5) * 2.2 * smooth(7, 24, near); y = min(y, cut); for (const p of C.ponds) { const d = shore(p, x, z); if (d > 13 && d < 40) y = max(y, p.y + min(1.4, (d - 13) * 0.5) - max(0, d - 26) * 0.8); } y = min(y, top); if (W.cave) { const e2 = max(abs(x), abs(z)) - (C.size - 78); if (e2 > 0) y += (C.high + 84 - y) * smooth(0, 62, e2 + (noise(x * 0.05, z * 0.05, seed + 2) - 0.5) * 16); } Y[j * V + i] = y;
  }
  const ground = (x, z) => { let a = (x - X0) / M, b = (z - X0) / M; if (!(a >= 0 && b >= 0 && a <= N && b <= N)) return -999; const i = min(N - 1, floor(a)), j = min(N - 1, floor(b)), k = j * V + i; a -= i; b -= j; return a + b <= 1 ? Y[k] + (Y[k + 1] - Y[k]) * a + (Y[k + V] - Y[k]) * b : Y[k + V + 1] + (Y[k + V] - Y[k + V + 1]) * (1 - a) + (Y[k + 1] - Y[k + V + 1]) * (1 - b); };
  return { ground, N, X0, V, Y, size: N * M / 2, normal(x, z) { const e = 1.2, nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), l = hypot(nx, 2 * e, nz); return [nx / l, 2 * e / l, nz / l]; } };
}

// ---------------- one whole track ----------------
export function build(def, W) {
  const { parts, marks } = walkText(def.way, W), hard = createHard(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of parts) { soften(p.S); for (const q of p.S) { x0 = min(x0, q.x); x1 = max(x1, q.x); z0 = min(z0, q.z); z1 = max(z1, q.z); } } const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (const p of parts) { for (const q of p.S) { q.x -= cx; q.z -= cz; } frames(p.S); }
  const S = parts[0].S, C = { def, W, parts, S, hard, L: S.at(-1).s, seed: def.seed || 7, size: max(x1 - x0, z1 - z0) / 2 + (W.round ?? 110), low: min(...parts.flatMap(p => p.S.map(q => q.y))), high: max(...parts.flatMap(p => p.S.map(q => q.y))), strips: [], nests: [], chicks: [], things: [], movers: [], ponds: [], pot: null };
  // where a side way leaves, the main way has no edge, and the side way begins outside of it
  for (const p of parts) { if (!p.side) continue; const a = p.S[0], M1 = parts.find(o => o !== p && o.S.some(q => hypot(q.x - a.x, q.z - a.z) < 0.6 && abs(q.y - a.y) < 0.6)); if (!M1) continue; let i = 1; const off = q => { let d = 1e9, b = 0; M1.S.forEach((u, j) => { const e = hypot(q.x - u.x, q.z - u.z); if (e < d && abs(q.y - u.y) < 5) { d = e; b = j; } }); return [d, b]; }; while (i < p.S.length - 2 && off(p.S[i])[0] < M1.S[off(p.S[i])[1]].w / 2 - 0.4) i++; const [, b] = off(p.S[i]), u = M1.S[b], s1 = (p.S[i].x - u.x) * u.r[0] + (p.S[i].z - u.z) * u.r[2] > 0 ? 1 : -1, lean = abs(sin(p.S[i].a - u.a)) || 0.4, n = ceil((p.S[i].w / 2 + 2.4) / max(0.45, lean) / STEP); for (let j = b - n - 1; j <= b + n + 1; j++) if (M1.S[j]) M1.S[j].open = [s1, abs(j - b) > n ? 0.5 : 1]; for (let j = 0; j < i; j++) p.S[j].on = false; for (let j = i; j < min(p.S.length, i + 3); j++) p.S[j].y = p.S[j].y; }
  // strips of one kind each: [part, first, last]
  for (const p of parts) { let a = 0; const L = p.S; for (let i = 0; i < L.length; i++) { const end = i === L.length - 1; if (!L[i].on || end || L[i + 1].k !== L[i].k) { const b = L[i].on ? (end ? i : L[i + 1].on ? i + 1 : i) : i - 1; if (L[a].on && b > a) C.strips.push({ k: L[a].k, S: L.slice(a, b + 1), side: p.side, first: a === 0, last: end }); a = i + 1; } } }
  for (const t of C.strips) { const P = t.S.map(q => profile(t.k, q.w / 2).map(([u, v]) => { if (q.open && t.k !== 'tube' && u * q.open[0] > 0 && v > 0) { v *= 1 - q.open[1] * 0.97; } return at(q, u, v); })); t.P = P; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < P[i].length - 1; j++) hard.quad(P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j], t.k); }
  { let l = []; const done = () => { if (l.length > 1) { const X = l.map(q => q.x), Z = l.map(q => q.z); C.ponds.push({ S: l.filter((q, i) => i % 3 === 0 || i === l.length - 1), y: min(...l.map(q => q.y - q.air)) + 4.2, x0: min(...X) - 44, x1: max(...X) + 44, z0: min(...Z) - 44, z1: max(...Z) + 44 }); } l = []; }; for (const p of parts) { for (const q of p.S) if (q.pond && q.air && !(l.length && abs(q.y - q.air - l[0].y + l[0].air) > 2.5)) l.push(q); else { done(); if (q.pond && q.air) l.push(q); } done(); } }
  if (W.flat !== undefined) { const y = C.low - W.flat; C.land = { ground: () => y, normal: () => [0, 1, 0], flat: true, size: C.size }; } else if (W.land !== false) C.land = createLand(C, W); else C.fall = C.low - (W.fall || 40);
  for (const m of marks) {
    const q = m.p.S[min(m.i, m.p.S.length - 1)], [x = 0, y = 0] = m.a || []; if (m.m === 'nest') C.nests.push({ i: m.i, s: q.s, x: q.x, y: q.y, z: q.z, q }); else if (m.m === 'chick') { const p = at(q, x, y); C.chicks.push({ x: p[0], y: abs(x) > q.w / 2 + 1 && !y && C.land ? C.land.ground(p[0], p[2]) : p[1], z: p[2], q }); } else if (m.m === 'pot') { const p = at(q, x, y); C.pot = { x: p[0], y: abs(x) > q.w / 2 + 1 && !y && C.land ? C.land.ground(p[0], p[2]) : p[1], z: p[2] }; }
    else if (m.m === 'thing') C.things.push({ id: m.v, a: m.a, q }); else { const f = MOVERS[m.v]; if (!f) throw new Error('Egg Roll: no mover ' + m.v); const o = f(q, m.a, C); o.id = m.v; o.q = q; C.movers.push(o); }
  }
  if (!C.nests.length || C.nests[0].s > 12) C.nests.unshift({ i: 2, s: S[2].s, x: S[2].x, y: S[2].y, z: S[2].z, q: S[2] }); const e = S.at(-3); C.end = { s: e.s, x: e.x, y: e.y, z: e.z, q: e };
  // where on the way is this? from: where it was a moment ago (an index), so that crossings don't confuse it
  C.where = (x, y, z, from, reach = 26) => { let b = from ?? 0, d = 1e9; for (let i = max(0, (from ?? 0) - reach); i <= min(S.length - 1, from === undefined ? S.length : from + reach); i++) { const q = S[i], e2 = (x - q.x) ** 2 + (y - q.y) ** 2 * 1.6 + (z - q.z) ** 2; if (e2 < d) { d = e2; b = i; } } return b; };
  // too far off or too far down: the egg can't come back from there. In a gap the lower end counts.
  for (let i = 0; i < S.length; i++) if (!S[i].on) { let j = i; while (j < S.length - 1 && !S[j].on) j++; const y = min(S[max(0, i - 1)].y, S[j].y); for (let e = i; e < j; e++) S[e].foot = y; i = j; }
  C.lost = (x, y, z, i) => { const q = S[i], off = hypot(x - q.x, z - q.z) - q.w / 2, out = W.out ?? 14; return off > out || y < (q.foot ?? q.y) - (off > 3 && C.land && !C.land.flat ? 18 : 7); };
  C.wet = (x, y, z) => C.ponds.find(p => y < p.y && shore(p, x, z) < 27 && (!C.land || C.land.ground(x, z) < p.y)) || null; C.shore = shore;
  return C;
}
