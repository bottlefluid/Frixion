// Squadron: where everything is and how high the land is. In metres, y = 0 is the sea, -z is north. Needs no three.js.
const { sin, cos, min, max, abs, hypot, floor, round, PI, atan2 } = Math;
export const U = 2.8;   // studs in a metre: people are 5 studs tall, and the whole world is shown that much bigger
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (i, j, s) => { let n = (i * 374761393 + j * 668265263 + s * 2147483) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; }
export const hills = (x, z, s = 0, n = 4) => { let v = 0, a = .5, f = 1, t = 0; for (let i = 0; i < n; i++) { v += noise(x * f, z * f, s + i * 7) * a; t += a; a *= .5; f *= 2.03; } return v / t; };
const ridge = (x, z, s, n = 4) => { let v = 0, a = .5, f = 1, t = 0, p = 1; for (let i = 0; i < n; i++) { const q = 1 - abs(noise(x * f, z * f, s + i * 11) * 2 - 1), r = q * q * p; v += r * a; t += a; p = min(1, r * 1.9 + .25); a *= .5; f *= 2.07; } return v / t; };

// the islands. r: how far they reach
export const ISLES = {
  home: { name: 'Anchor Island', x: 0, z: 0, r: 1250 }, teeth: { name: 'The Teeth', x: -3700, z: -2700, r: 2500 }, cinder: { name: 'Cinder', x: 3900, z: -2900, r: 1750 }, sands: { name: 'Long Sands', x: 4000, z: 2300, r: 2100 },
  fort: { name: 'Fort Null', x: -500, z: -6700, r: 1650 }, green: { name: 'Greenfall', x: -4300, z: 2500, r: 2100 }, white: { name: 'White Cap', x: 3300, z: -7300, r: 1500 },
};
export const AREA = { x: 0, z: -1900, r: 8300 }, CITY = { x: 1800, z: 10400 };   // (beyond AREA the plane turns back. The city lies far outside of it, so nobody can ever fly to it)
// the base: its ground is flat and HOME.y high. The runway runs north, along x = RUN.x
export const HOME = { y: 9, x0: -230, x1: 250, z0: -690, z1: 690 }, RUN = { x: -120, z0: -620, z1: 620, w: 48 }, PARK = Array.from({ length: 6 }, (_, i) => ({ x: 38 - (i % 3) * 40, z: -50 - floor(i / 3) * 42, h: -PI / 2 }));
export const FORT = { y: 46, x: -500, z: -6620, w: 520, l: 900 };
// the way through the canyon in The Teeth, from the south-east to the north-west
export const CANYON = [[-1750, -1350], [-2350, -1500], [-2700, -1950], [-2620, -2450], [-3050, -2760], [-3600, -2640], [-4020, -2950], [-3960, -3480], [-4430, -3800], [-5000, -3700], [-5600, -4050]];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const canyon = (x, z) => { let d = 1e9; for (let i = 1; i < CANYON.length; i++) d = min(d, seg(x, z, CANYON[i - 1], CANYON[i])); return d; };
const box = (x, z, cx, cz, w, l, soft) => max(0, 1 - max(0, hypot(max(0, abs(x - cx) - w / 2), max(0, abs(z - cz) - l / 2))) / soft);
const SAND = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4, d = 180 + 1650 * ((i * .618) % 1); return { x: 4000 + cos(a) * d, z: 2300 + sin(a) * d * .8, r: 190 + 330 * ((i * .377) % 1), t: i % 4 === 0 ? 26 : 7 }; });

function rawHeight(x, z) {
  let y = -42; const coast = (I, k = .3, s = 1) => { const a = atan2(z - I.z, x - I.x); return hypot(x - I.x, z - I.z) / I.r + (hills(x * .0011 * s + 9, z * .0011 * s, 5, 3) - .5) * k * 2 + sin(a * 3 + I.x) * .04; };
  const isle = (I, k, s, shape) => { if (abs(x - I.x) > I.r * 1.4 || abs(z - I.z) > I.r * 1.4) return; const d = coast(I, k, s); if (d < 1.35) y = max(y, shape(d)); }, shore = (d, e = .86, s = 42) => lerp(-s, 5, smooth(1.28, e, d));
  isle(ISLES.home, .2, 1.2, d => { const n = hills(x * .0035, z * .0035, 3), hill = smooth(330, 760, hypot(x - 760, z + 120) > 620 ? 0 : 1000 - hypot(x - 760, z + 120)) * (60 + 150 * ridge(x * .0016, z * .0016, 8)); return shore(d) + smooth(.95, .6, d) * (5 + 16 * n) + hill * smooth(1, .72, d); });
  isle(ISLES.teeth, .22, .8, d => { const wx = x + 260 * (hills(x * .0016, z * .0016, 71, 3) - .5), wz = z + 260 * (hills(x * .0016, z * .0016, 72, 3) - .5), in1 = smooth(1.02, .42, d), r = ridge(wx * .00078 + 3, wz * .00078, 21, 6) * .8 + .2 * ridge(wx * .0042, wz * .0042, 29, 3), n = hills(x * .003, z * .003, 13); let h = shore(d, .93) + smooth(1, .85, d) * (8 + 26 * n) + in1 ** 1.15 * (90 + 1430 * r ** 1.55); const c = canyon(x, z), wide = 74 + 26 * sin(x * .004 + z * .003); if (c < wide + 420) { const wall = smooth(wide, wide + 190, c), bed = 8 + 10 * n + smooth(1, .7, d) * 10; h = lerp(min(h, bed), max(h, bed + (150 + 260 * ridge(wx * .003, wz * .003, 27, 3)) * in1 ** .3 * smooth(1.02, .8, d)), wall) * (1 - smooth(wide + 190, wide + 420, c)) + h * smooth(wide + 190, wide + 420, c); } return h; });
  isle(ISLES.cinder, .16, 1, d => { const r = hypot(x - ISLES.cinder.x, z - ISLES.cinder.z), cone = 900 * Math.exp(-r / 560) * 1.25, rim = r < 330 ? min(cone, 620 - 250 * smooth(250, 90, r)) : cone, ribs = 1 - .2 * abs(sin(atan2(z - ISLES.cinder.z, x - ISLES.cinder.x) * 9 + hills(x * .004, z * .004, 4) * 5)) * smooth(160, 600, r); return shore(d, .9) + smooth(1, .6, d) * 14 * hills(x * .004, z * .004, 6) + max(0, rim - 40) * ribs * smooth(1.02, .75, d); });
  for (const s of SAND) { const d = hypot(x - s.x, z - s.z) / s.r + (hills(x * .004, z * .004, 17, 3) - .5) * .8; if (d < 2.4) y = max(y, lerp(-26, -3.2, smooth(2.4, 1.15, d)), d < 1.3 ? lerp(-3.2, s.t * (.55 + .7 * hills(x * .01, z * .01, 2)), smooth(1.2, .5, d)) : -99); }
  isle(ISLES.fort, .16, 1.3, d => { const cliff = smooth(1.0, .93, d + (noise(x * .01, z * .01, 4) - .5) * .05); return lerp(shore(d, .98), 34 + 22 * hills(x * .003, z * .003, 12) + 330 * ridge(x * .0011, z * .0011, 5, 5) ** 2 * smooth(330, 900, hypot(x - FORT.x, (z - FORT.z) * .6)), cliff); });
  isle(ISLES.green, .3, .9, d => { const n = hills(x * .0022, z * .0022, 15), lake = hypot(x + 4450, (z - 2350) * 1.3); let h = shore(d) + smooth(.95, .55, d) * (12 + 210 * n * n + 120 * ridge(x * .0012, z * .0012, 9) * smooth(.7, .2, d)); if (lake < 560) h = lerp(h, 16 - 14 * smooth(360, 150, lake), smooth(560, 360, lake)); return h; });
  isle(ISLES.white, .2, 1.1, d => { const n = hills(x * .003, z * .003, 19); return lerp(-42, 26 + 60 * n * n, smooth(1, .955, d)) + 430 * ridge(x * .0011, z * .0011, 33) * smooth(.85, .25, d); });
  if (y < -5) { const bx = floor(x / 420), bz = floor(z / 420); if (z < -6000 && x > 1200 && h2(bx, bz, 77) > .72) { const k = .55 + 1.25 * h2(bx, bz, 78) ** 2, q = (hypot(x - (bx + .5 + .5 * (h2(bx, bz, 79) - .5)) * 420, (z - (bz + .5 + .5 * (h2(bx, bz, 80) - .5)) * 420) * (1 + .5 * (h2(bx, bz, 81) - .3))) + noise(x * .03, z * .03, 8) * 40) / k; if (q < 78) y = max(y, (18 * smooth(78, 62, q) + 14 * noise(x * .02, z * .02, 2)) * (.7 + .5 * k) - 6); } }   // (icebergs)
  const f = box(x, z, 10, 0, 480, 1380, 150); if (f > 0) y = lerp(y, HOME.y, smooth(0, .8, f)); const e = box(x, z, FORT.x, FORT.z, FORT.w, FORT.l, 170); if (e > 0) y = lerp(y, FORT.y, smooth(0, .85, e)); return y;
}

export function createMap(S = 24) {
  const W = 19200, X0 = -9600, Z0 = -11500, N = round(W / S) + 1, H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * S, z = Z0 + j * S; H[j * N + i] = rawHeight(x, z); }
  const at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)], list = Object.entries(ISLES);
  // the height of the land (with sea: of its bottom). What one sees is two triangles in each square, this is the smooth surface between its corners
  const ground = (x, z, bottom = false) => { const u = (x - X0) / S, v = (z - Z0) / S, i = floor(u), j = floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return bottom ? -42 : 0; const a = u - i, b = v - j, y = (H[j * N + i] * (1 - a) + H[j * N + i + 1] * a) * (1 - b) + (H[(j + 1) * N + i] * (1 - a) + H[(j + 1) * N + i + 1] * a) * b; return bottom ? y : max(0, y); };
  const isle = (x, z) => { let k = '', d = 9; for (const [id, I] of list) { const q = hypot(x - I.x, z - I.z) / I.r; if (q < d) { d = q; k = id; } } return d < 1.5 ? k : ''; };
  const m = { S, W, X0, Z0, N, H, at, ground, isle,
    slope(x, z) { const e = S, dx = ground(x - e, z, true) - ground(x + e, z, true), dz = ground(x, z - e, true) - ground(x, z + e, true); return 2 * e / hypot(dx, 2 * e, dz); },
    // 0 to 1: how much of it was made flat by people
    flat: (x, z) => max(smooth(.5, 1, box(x, z, 10, 0, 480, 1380, 60)), smooth(.5, 1, box(x, z, FORT.x, FORT.z, FORT.w, FORT.l, 70))),
    // places where no tree grows: the way in to the runway, the canyon
    keep: (x, z) => (abs(x - RUN.x) < 90 && abs(z) < 1500) || canyon(x, z) < 110,
    wood(x, z, y, up) { const k = isle(x, z); if (k === 'cinder' || k === 'white' || k === 'sands') return 0; const n = hills(x * .0024, z * .0024, 61, 3); return smooth(.45, .56, n + (k === 'green' ? .08 : 0)) * smooth(7, 13, y) * smooth(470, 360, y) * smooth(.72, .84, up); },
    water: (x, z) => ground(x, z, true) < .3,
    // is there land between two places?
    clear(a, b, n = 14) { for (let i = 1; i < n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t); if (lerp(a[1], b[1], t) < ground(x, z)) return false; } return true; } };
  return m;
}
