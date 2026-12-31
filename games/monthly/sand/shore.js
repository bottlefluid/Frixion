// Sand Kingdom: the five beaches as numbers: how high the sand lies, where the sea reaches in, where the keep stands. No drawing in here (the tests use it too).
const { floor, min, max, sin, cos, hypot, abs, exp, PI } = Math;
export const C = 5, N = 40, X0 = -100, Z0 = -80;   // the field you build on: 40 by 40 cells, 5 studs each (a stud is a centimeter here, and you are as big as a toy)
export const at = (i, j) => j * N + i, cx = i => X0 + (i + 0.5) * C, cz = j => Z0 + (j + 0.5) * C, ci = x => floor((x - X0) / C), cj = z => floor((z - Z0) / C), inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
export const cellOf = (x, z) => { const i = ci(x), j = cj(z); return inside(i, j) ? at(i, j) : -1; };
const h2 = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; }
export const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bumps = (x, z, s) => (noise(x * 0.035, z * 0.035, s) - 0.5) * 1.1 + (noise(x * 0.11, z * 0.11, s + 4) - 0.5) * 0.35;
const dune = (x, z, s, from = -62) => { const k = smooth(from, from - 46, z); return k * (9 + 13 * noise(x * 0.018, z * 0.018, s + 9)) + smooth(from - 60, from - 190, z) * 16; };
const slope = (z, shore, k) => { const d = shore - z; return d > 0 ? d * k * (1 - 0.25 * smooth(60, 160, d)) : max(-9, d * 0.075); };   // up to the dunes, and out into the sea
const flat = (h, x, z, kx, kz, y, r0 = 9, r1 = 24) => { const k = 1 - smooth(r0, r1, hypot(x - kx, z - kz)); return h + (y - h) * k; };   // where the keep stands the sand is even
const pit = (x, z, px, pz, r, deep) => -deep * (1 - smooth(r * 0.45, r, hypot(x - px, z - pz) + (noise(x * 0.2, z * 0.2, 5) - 0.5) * 5));
// the creek of Driftwood Cove: how far its middle is to the side at z
export const creek = z => -62 - 9 * sin(z * 0.035) - 6 * sin(z * 0.013 + 1);
export const POOLS = [[-58, 4, 15], [62, -14, 17], [26, 46, 12]];
export const SHORES = [
  { keep: [0, -8], y: 3.8, light: 'day', height(x, z) { const s = 71 + 7 * sin(x * 0.021 + 0.6) + abs(x) * 0.05; return flat(slope(z, s, 0.05) + bumps(x, z, 1) * smooth(120, 60, z) + dune(x, z, 1), x, z, 0, -8, 3.8); } },
  { keep: [12, -14], y: 4.2, height(x, z) { const s = 68 + 9 * sin(x * 0.026 + 2); let h = slope(z, s, 0.052) + bumps(x, z, 2) * smooth(120, 60, z) + dune(x, z, 2, -66); const d = abs(x - creek(z)), w = 9 + 7 * smooth(20, 90, z), k = 1 - smooth(w, w + 13, d); h += (max(-9, -1.7 - smooth(40, 100, z) * 2) - h) * k * smooth(-112, -78, z); return flat(h, x, z, 12, -14, 4.2); } },
  { keep: [0, -16], y: 4.1, height(x, z) { const s = 70 + 6 * sin(x * 0.03 + 4) + 5 * sin(x * 0.071); let h = slope(z, s, 0.05) + bumps(x, z, 3) * 1.4 * smooth(120, 60, z) + dune(x, z, 3, -68); for (const [px, pz, r] of POOLS) h += pit(x, z, px, pz, r, max(0, h) + 1.9); return flat(h, x, z, 0, -16, 4.1); } },
  { keep: [0, -20], y: 3.7, height(x, z) { const s = 78 + 5 * sin(x * 0.017 + 1); return flat(slope(z, s, 0.037) + bumps(x, z, 4) * 0.8 * smooth(125, 70, z) + dune(x, z, 4, -70), x, z, 0, -20, 3.7); } },
  { keep: [0, 18], y: 4.6, height(x, z) { const dx = x / 1.12, dz = (z - 20) * 1.02, a = Math.atan2(dz, dx), r = hypot(dx, dz), s = 78 + 6 * sin(a * 3 + 1) + 4 * sin(a * 5), d = s - r, h = d > 0 ? min(4.9, d * 0.082) : max(-9, d * 0.08); return flat(h + bumps(x, z, 5) * smooth(-8, 20, d), x, z, 0, 18, 4.6); } },
];
void cos; void exp; void PI;
// the places where they come out of the water: for every way one list of cells at the edge of the sea
export function landings(b, h) {   // h: the height of every cell on the first morning
  const L = [], no = blocked(b), wet = c => h[c] < -0.5 && !no[c], edge = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = at(i, j); if (!wet(c)) continue; let dry = false; for (const [a, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(i + a, j + q) && !wet(at(i + a, j + q))) dry = true; if (dry) edge.push(c); }
  const pick = f => { const l = edge.filter(c => f(cx(c % N), cz(floor(c / N)))); if (l.length) L.push(l); };
  if (b === 4) for (let k = 0; k < 8; k++) pick((x, z) => { const a = Math.atan2(z - 20, x) / (PI * 2) * 8 + 8.5; return floor(a) % 8 === k; });
  else { for (const [a, q] of [[-100, -58], [-58, -20], [-20, 20], [20, 58], [58, 100]]) pick((x, z) => z > 40 && x >= a && x < q); if (b === 1) { pick((x, z) => z < 40 && z > 4 && x < -20); pick((x, z) => z <= 4 && x < -20); } if (b === 2) for (const [px, pz, r] of POOLS) pick((x, z) => hypot(x - px, z - pz) < r + 7); }
  return L;
}
// what stands in the field for good, with the cells it takes: [name, x, z, radius, turn, size]
export const FIXED = [
  [],
  [['roots', 62, -34, 8, 0.6, 1], ['roots', -22, 52, 8, 2.4, 0.8]],
  [['weedrock', -72, 22, 9, 0.4, 0.75], ['weedrock', 82, 2, 10, 2, 0.8], ['rock', 40, -46, 9, 1.1, 0.8], ['weedrock', 44, 58, 9, 3.4, 0.7], ['rock', -46, -40, 8, 2.7, 0.7]],
  [['post', -62, -32, 13, 0, 1], ['post', 62, -32, 13, 2, 1], ['post', -62, 44, 13, 4, 1], ['post', 62, 44, 13, 1, 1]],
  [],
];
export const blocked = b => { const L = new Uint8Array(N * N); const q = spots(b); for (const [, x, z, r] of [...FIXED[b], ['', ...q.horn, 2], ['', ...q.pearl, 3]]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (hypot(cx(i) - x, cz(j) - z) < r + 1) L[at(i, j)] = 1; return L; };
// behind the keep: the horn on the right, Pearl's teacup on the left. Nothing is built on their cells
export const spots = b => { const [x, z] = SHORES[b].keep, kx = cx(ci(x)), kz = cz(cj(z)); return { horn: [kx + 5, kz - 15], pearl: [kx - 7.5, kz - 15] }; };
