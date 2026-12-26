// Slapfall: sounds and music. Five sounds are files in sounds/ (see FILES). Everything else is worked out here once, as plain
// numbers (noise through filters, plucked strings, things that ring, a small room), and played from memory after that, so
// playing one costs nothing. The slap comes first; the rest is made a few at a time while the game loads, or the moment
// it's needed. The five have a made one too, which plays until the file is here, or if it doesn't load.
const R = 44100, TAU = Math.PI * 2;
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const seedOf = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
const mk = s => new Float32Array(Math.round(s * R)), mix = (r, a, b) => a + (b - a) * r(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NOISE = new Float32Array(1 << 16); { const r = rng(7); for (let i = 0; i < NOISE.length; i++) NOISE[i] = r() * 2 - 1; }
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = n => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const hz = n => 440 * 2 ** (((typeof n === 'string' ? midi(n) : n) - 69) / 12);

// ---------------- what sounds are made of ----------------
// shapes over time, in seconds: a hit that dies away, a swell, a frequency that slides
const hit = (tau, a = 0.0004, v = 1) => s => v * (s < a ? s / a : Math.exp((a - s) / tau));
const swell = (len, top = 0.5, v = 1) => s => { const k = s / len; return k <= 0 || k >= 1 ? 0 : v * Math.sin(Math.PI / 2 * (k < top ? k / top : (1 - k) / (1 - top))) ** 2; };
const slide = (a, b, tau) => s => b + (a - b) * Math.exp(-s / tau);
const line = pts => s => { let i = 1; while (i < pts.length - 1 && s > pts[i][0]) i++; const [a, u] = pts[i - 1], [b, v] = pts[i], k = clamp((s - a) / (b - a), 0, 1); return u + (v - u) * k * k * (3 - 2 * k); };
const still = v => () => v;

// a state variable filter over x, put into o from t on. amp and freq are shapes, looked at every 16 samples
function filt(o, t, len, amp, freq, type, q, src, from, mask) {
  const s0 = Math.round(t * R), n = Math.min(Math.round(len * R), o.length - s0), k = 1 / q; let i1 = 0, i2 = 0, a = amp(0);
  for (let i = 0; i < n; i += 16) {
    const g = Math.tan(Math.PI * Math.min(freq(i / R), R * 0.45) / R), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, b = i + 16 < n ? amp((i + 16) / R) : 0, st = (b - a) / 16, m = Math.min(16, n - i);
    for (let j = 0; j < m; j++) {
      const x = src[(from + i + j) & mask], v3 = x - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
      o[s0 + i + j] += (type === 'lp' ? v2 : type === 'bp' ? v1 * k : x - k * v1 - v2) * (a + st * j);
    }
    a = b;
  }
}
// moving air: noise through a filter
const air = (o, r, t, len, amp, freq, type = 'bp', q = 0.8) => filt(o, t, len, amp, typeof freq === 'number' ? still(freq) : freq, type, q, NOISE, (r() * 65536) | 0, 65535);
// a bare tone whose pitch can slide
function sing(o, t, len, amp, freq) {
  const s0 = Math.round(t * R), n = Math.min(Math.round(len * R), o.length - s0); let p = 0, a = amp(0);
  for (let i = 0; i < n; i += 16) { const w = TAU * freq(i / R) / R, b = i + 16 < n ? amp((i + 16) / R) : 0, st = (b - a) / 16, m = Math.min(16, n - i); for (let j = 0; j < m; j++) { o[s0 + i + j] += Math.sin(p) * (a + st * j); p += w; } a = b; }
}
// something solid that rings when it's hit: [frequency, loudness, how long]
function ring(o, t, list, v = 1) {
  const s0 = Math.round(t * R);
  for (const [f, a, tau] of list) {
    if (f > R * 0.42) continue;
    const d = Math.exp(-1 / (tau * R)), w = TAU * f / R, c = 2 * d * Math.cos(w), e = -d * d, n = Math.min(o.length, s0 + Math.round(tau * 7 * R)); let y1 = 0, y2 = -Math.sin(w) / d * a * v;
    for (let i = s0; i < n; i++) { const y = c * y1 + e * y2; o[i] += y; y2 = y1; y1 = y; }
  }
}
// a plucked string: a short burst of noise going round and round, a little duller each time
function string(f, { ring: T = 2.5, dull = 0.35, bright = 0.42, pick = 0.17, len = 1.5, r }) {
  const o = mk(len), P = R / f, N = Math.floor(P - dull - 0.1), d = P - dull - N, C = (1 - d) / (1 + d), g = 10 ** (-3 * P / (R * T)), b = new Float32Array(N), c = new Float32Array(N), off = Math.max(1, Math.round(N * pick));
  let y = 0, z = 0, m = 0; for (let i = 0; i < N; i++) b[i] = r() * 2 - 1; for (let i = -N; i < N; i++) { y += (b[(i + N) % N] - y) * bright; z += (y - z) * bright; if (i >= 0) c[i] = z; } b.set(c);
  for (let i = 0; i < N; i++) { c[i] = b[i] - b[(i - off + N) % N]; m += c[i] / N; } let e = 0; for (let i = 0; i < N; i++) { c[i] -= m; e += c[i] * c[i] / N; } e = 0.35 / Math.sqrt(e || 1); for (let i = 0; i < N; i++) c[i] *= e;
  let x1 = 0, ax = 0, ay = 0;
  for (let i = 0, p = 0; i < o.length; i++) { const x = c[p]; o[i] = x; const l = ((1 - dull) * x + dull * x1) * g; x1 = x; ay = C * (l - ay) + ax; ax = l; c[p] = ay; if (++p === N) p = 0; }
  const a = Math.min(60, N >> 1); for (let i = 0; i < a; i++) o[i] *= i / a;
  return o;
}
const add = (o, x, t = 0, v = 1) => { const s = Math.round(t * R), n = Math.min(x.length, o.length - s); for (let i = 0; i < n; i++) o[s + i] += x[i] * v; };
// plucked notes, all on one wooden body: [note, when, how hard]
const LUTE = [[118, 3, 0.35], [236, 4, 0.4], [430, 3, 0.25], [2300, 1.2, 0.1]];
function pluck(o, r, list, p = {}) { const x = new Float32Array(o.length); for (const [n, t, v = 0.5] of list) { const len = Math.min(p.len || 1.4, o.length / R - t), y = string(hz(n), { ring: 2, ...p, len, r }), f = Math.round(0.12 * R); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; add(x, y, t, v); } add(o, body(x, LUTE)); }
// the wood (or chest, or drum) around it: a few bands that get louder. [frequency, narrowness, how much]
function body(x, bands, dry = 1) {
  const o = new Float32Array(x.length), n = x.length; if (dry) add(o, x, 0, dry);
  for (const [f, q, v] of bands) { const g = Math.tan(Math.PI * f / R), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, w = v * k; let i1 = 0, i2 = 0; for (let i = 0; i < n; i++) { const v3 = x[i] - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; o[i] += v1 * w; } }
  return o;
}
// one little push after another, never quite even: creaking wood, a taut rope, and the Fart Blast
function pushes(o, r, t, len, freq, amp, tau, wild, rough) {
  for (let s = 0, k = 0; s < len; k++) { const a = amp(s) * mix(r, 1 - wild, 1) * (k % 2 ? 1 - wild * 0.4 : 1), i0 = Math.round((t + s) * R), n = Math.min(Math.round(tau * 6 * R), o.length - i0), j = (r() * 60000) | 0; for (let i = 0; i < n; i++) { const e = i / (tau * R); o[i0 + i] += a * e * Math.exp(1 - e) * (1 - rough + rough * NOISE[(j + i) & 65535]); } s += (1 + (r() - 0.5) * wild) / freq(s); }
}
const drive = (o, k) => { const m = 1 / Math.tanh(k); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k) * m; return o; };
// a room around it, left and right different. time: until it's quiet, size: 1 is a big hall, wet: how much, dark: what the walls leave
const LINES = [1487, 1811, 2137, 2557];
function room(x, { time = 0.3, size = 0.3, wet = 0.2, dark = 4000, tail = time }) {
  const n = x.length + Math.round(tail * R), L = new Float32Array(n), Q = new Float32Array(n), D = LINES.map(l => new Float32Array(Math.max(40, Math.round(l * size)))), g = D.map(d => 10 ** (-3 * d.length / (R * time))), c = 1 - Math.exp(-TAU * dark / R), p = [0, 0, 0, 0], z = [0, 0, 0, 0];
  const [d0, d1, d2, d3] = D, end = Math.min(2600, x.length >> 2); for (let j = 0; j < end; j++) x[x.length - 1 - j] *= j / end;
  for (let i = 0; i < n; i++) {
    const s = i < x.length ? x[i] : 0; let a = d0[p[0]], b = d1[p[1]], e = d2[p[2]], f = d3[p[3]];
    L[i] = s + (a + e * 0.8 - f * 0.3) * wet; Q[i] = s + (b + f * 0.8 - e * 0.3) * wet;
    a = z[0] += (a - z[0]) * c; b = z[1] += (b - z[1]) * c; e = z[2] += (e - z[2]) * c; f = z[3] += (f - z[3]) * c; const h = (a + b + e + f) * 0.5;
    d0[p[0]] = s + (a - h) * g[0]; d1[p[1]] = s * 0.8 + (b - h) * g[1]; d2[p[2]] = (e - h) * g[2] - s * 0.6; d3[p[3]] = (f - h) * g[3] + s * 0.5;
    for (let j = 0; j < 4; j++) if (++p[j] === D[j].length) p[j] = 0;
  }
  return [L, Q];
}
// goes round without a seam: its end is faded into its start
const seamless = (x, s) => { const f = Math.round(s * R), n = x.length - f, o = x.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f * Math.PI / 2; o[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k); } return o; };

// ---------------- the sounds ----------------
// a hand on a cheek: fingers and palm land within a few thousandths of a second, the skin, the air caught under the
// palm, the head behind it, and a little wetness. deep: how much weight is behind it
function smack(r, len, deep) {
  const o = mk(len), f = mix(r, 0.92, 1.1);
  for (let i = 0; i < 5; i++) air(o, r, i ? mix(r, 0.0006, 0.007) : 0, 0.02, hit(mix(r, 0.0012, 0.003), 0.0003, i ? mix(r, 0.9, 1.9) : 2.4), slide(mix(r, 1500, 2800) * f, 1100 * f, 0.004), 'bp', 0.8);
  air(o, r, 0.0003, 0.08, hit(0.013, 0.0004, 1.9), slide(5200, 900, 0.012), 'lp', 0.6);
  sing(o, 0, 0.12, hit(0.015, 0.001, 0.5), slide(540 * f, 270 * f, 0.012));
  sing(o, 0, 0.26, hit(0.03 * deep, 0.0015, 0.24 * deep), slide(200 * f, 105 * f, 0.022));
  for (let i = 0; i < 10; i++) { const t = 0.009 + r() ** 1.7 * 0.055; air(o, r, t, 0.008, hit(0.0013, 0.0003, 0.7 * (1 - t / 0.075)), mix(r, 1800, 4000), 'bp', 2.2); }
  // the edge that would hurt after a thousand slaps is taken off
  return drive(body(o, [[1250, 0.9, 0.35], [3300, 1, -0.05], [8500, 0.6, -0.55]]), 1.15);
}
const wood = (f, v = 1, l = 1) => [[f, v, 0.03 * l], [f * 2.42, v * 0.5, 0.017 * l], [f * 3.9, v * 0.25, 0.01 * l], [f * 5.6, v * 0.12, 0.006 * l]];
const stone = (r, f, v = 1) => [[f, v, 0.02], [f * mix(r, 1.5, 1.7), v * 0.8, 0.014], [f * mix(r, 2.3, 2.8), v * 0.6, 0.01], [f * mix(r, 3.6, 4.4), v * 0.4, 0.006]];
const coin = (r, f, v = 1) => [[f, v, 0.12], [f * 1.51, v * 0.7, 0.09], [f * 2.32, v * 0.5, 0.05], [f * 3.07, v * 0.3, 0.03]];
const chime = (n, v = 1, l = 1) => { const f = hz(n); return [[f, v, 0.32 * l], [f * 1.002, v * 0.4, 0.45 * l], [f * 2.76, v * 0.22, 0.12 * l], [f * 5.4, v * 0.07, 0.05 * l]]; };
const frame = (f = 92, l = 1) => [[f * 1.59, 0.35, 0.05 * l], [f * 2.14, 0.22, 0.035 * l], [f * 2.65, 0.14, 0.025 * l], [f * 3.6, 0.08, 0.018 * l]];
function drum(o, r, t, v = 1, f = 86, l = 1) { sing(o, t, 0.9 * l, hit(0.13 * l, 0.002, v), slide(f * 1.35, f, 0.02)); ring(o, t, frame(f, l), v * 0.8); air(o, r, t, 0.05, hit(0.008, 0.001, v * 0.5), 900, 'lp', 0.7); }
// drops and bubbles: a tone that climbs as the bubble closes
const drop = (o, r, t, f, v, tau = 0.03) => sing(o, t, tau * 6, hit(tau, 0.002, v), s => f * (1 + s * mix(r, 3, 7)));
// a horn of an animal, blown: buzzing lips behind a filter that opens when it's blown harder
function horn(o, r, t, len, note, v) {
  const f0 = hz(note), n = Math.round(len * R), x = new Float32Array(n), vib = mix(r, 4.6, 5.4), rel = 0.28, env = s => Math.min(1, s / 0.09) * (0.82 + 0.18 * Math.min(1, s / (len * 0.6))) * clamp((len - s) / rel, 0, 1) ** 1.4; let p = r(), fl = 0, d = 0;
  for (let i = 0; i < n; i++) { if (!(i & 15)) { const s = i / R; fl += (NOISE[i >> 4 & 65535] - fl) * 0.03; d = f0 * (1 - 0.045 * Math.exp(-s / 0.035)) * (1 + Math.sin(s * TAU * vib) * 0.0035 * clamp((s - 0.35) / 0.4, 0, 1) + fl * 0.02) / R; } p += d; if (p >= 1) p -= 1; let y = 2 * p - 1; if (p < d) { const u = p / d; y -= u + u - u * u - 1; } else if (p > 1 - d) { const u = (p - 1) / d; y -= u * u + u + u + 1; } x[i] = y + NOISE[(i * 7) & 65535] * 0.05; }
  const y = new Float32Array(n); filt(y, 0, len, env, s => f0 * (1.4 + 6.5 * env(s) ** 1.6), 'lp', 0.75, x, 0, 0xffffff); filt(o, t, len, still(v), still(2400), 'lp', 0.7, body(y, [[420, 1.6, 0.6], [950, 2, 0.35]]), 0, 0xffffff);
}
// breath through a mouth: noise in three bands that wander between vowels
const VOWEL = { u: [310, 760, 2250], o: [430, 860, 2400], a: [700, 1150, 2550], e: [480, 1750, 2500] };
function breath(o, r, t, len, amp, way, q = 7) { const at = k => s => { const p = clamp(s / len, 0, 0.9999) * (way.length - 1), i = Math.floor(p), u = p - i; return VOWEL[way[i]][k] * (1 - u) + VOWEL[way[i + 1]][k] * u; }; for (let k = 0; k < 3; k++) { const v = [1, 0.75, 0.25][k]; air(o, r, t, len, s => amp(s) * v, at(k), 'bp', q); } }
// pieces of something that breaks, crunches or rustles. when(r) 0..1: early ones or late ones; one(t, k): makes it
const bits = (r, n, t, len, when, one) => { for (let i = 0; i < n; i++) { const k = when(r); one(t + k * len, k); } };
const early = p => r => r() ** p;

// n: how many variants. db: how loud next to the slap. far: how far it carries. vary: how much the pitch changes each
// time. top: how many of it at once. first: made before the others. make(r, i) gives one channel or two.
const S = {
  slap: { n: 4, db: 0, far: 1.3, vary: 0.05, top: 6, rank: 3, make: r => room(smack(r, 0.2, 1), { time: 0.17, size: 0.24, wet: 0.2, dark: 3800 }) },
  whiff: { n: 3, db: -14, vary: 0.06, top: 4, make: r => { const o = mk(0.24), f = mix(r, 0.9, 1.12); air(o, r, 0, 0.24, swell(0.24, 0.42), line([[0, 380 * f], [0.1, 1350 * f], [0.24, 420 * f]]), 'bp', 1.5); air(o, r, 0.02, 0.2, swell(0.2, 0.4, 0.5), line([[0, 200], [0.08, 420], [0.2, 180]]), 'bp', 1); return o; } },
  step: { n: 4, db: -21, vary: 0.07, top: 5, rank: 0, kinds: {
    sand: r => { const o = mk(0.2); air(o, r, 0, 0.11, swell(0.11, 0.2, 0.9), mix(r, 1300, 1700), 'bp', 0.7); air(o, r, 0.055, 0.13, swell(0.13, 0.3, 0.6), mix(r, 1900, 2500), 'bp', 0.8); sing(o, 0, 0.08, hit(0.016, 0.003, 0.3), slide(120, 80, 0.02)); return o; },
    grass: r => { const o = mk(0.2); sing(o, 0, 0.1, hit(0.018, 0.003, 0.22), slide(150, 95, 0.02)); air(o, r, 0, 0.09, hit(0.02, 0.004, 0.8), 700, 'lp', 0.7); bits(r, 16, 0.005, 0.14, early(1.3), t => air(o, r, t, 0.012, hit(0.003, 0.001, mix(r, 0.2, 0.9)), mix(r, 1500, 3800), 'bp', 1.4)); return o; },
    stone: r => { const o = mk(0.16), f = mix(r, 0.9, 1.1); ring(o, 0, stone(r, 520 * f, 0.4)); air(o, r, 0, 0.03, hit(0.005, 0.0008, 0.9), 1700 * f, 'bp', 0.9); air(o, r, 0.045, 0.06, hit(0.014, 0.004, 0.3), 2300, 'bp', 0.8); sing(o, 0, 0.09, hit(0.017, 0.002, 0.5), slide(170, 110, 0.015)); return o; },
    snow: r => { const o = mk(0.26); air(o, r, 0, 0.2, swell(0.2, 0.3, 0.3), 900, 'bp', 0.8); bits(r, 42, 0, 0.2, r2 => (r2() + r2()) / 2, (t, k) => air(o, r, t, 0.009, hit(0.002, 0.0005, mix(r, 0.2, 0.9) * (1 - k * 0.5)), mix(r, 900, 2600) * (1 + k * 0.4), 'bp', 2)); return o; } } },
  jump: { n: 3, db: -17, vary: 0.05, make: r => { const o = mk(0.22); sing(o, 0, 0.08, hit(0.018, 0.002, 0.5), slide(150, 90, 0.02)); air(o, r, 0.01, 0.2, swell(0.2, 0.3, 0.8), line([[0, 420], [0.18, mix(r, 1000, 1250)]]), 'bp', 1.2); return o; } },
  land: { n: 3, db: -9, vary: 0.05, make: r => { const o = mk(0.3); sing(o, 0, 0.28, hit(0.042, 0.002, 0.7), slide(185, 78, 0.03)); air(o, r, 0, 0.14, hit(0.026, 0.001, 2.2), slide(1500, 420, 0.03), 'lp', 0.7); bits(r, 9, 0.03, 0.16, early(1.6), t => air(o, r, t, 0.012, hit(0.003, 0.001, mix(r, 0.15, 0.6)), mix(r, 1200, 3000), 'bp', 1.3)); return o; } },
  count: { n: 3, db: -19, vary: 0.02, top: 2, rank: 0, make: (r, i) => { const o = mk(0.16); ring(o, 0, [[hz('A5'), 0.5, 0.028], [hz('A5') * 3.9, 0.12, 0.006]]); air(o, r, 0, 0.01, hit(0.0015, 0.0004, 0.12), 3200, 'bp', 1); return o; } },
  click: { n: 2, db: -16, vary: 0.02, make: r => { const o = mk(0.09); ring(o, 0, wood(760, 0.6, 0.5)); ring(o, 0.021, wood(980, 0.25, 0.4)); return o; } },
  slapbig: { n: 3, db: 1.5, far: 2, vary: 0.04, top: 4, rank: 4, make: r => {
    const o = mk(0.62), s = smack(r, 0.2, 1.7); add(o, s, 0, 1); sing(o, 0, 0.6, hit(0.1, 0.004, 0.36), slide(140, 52, 0.05)); air(o, r, 0.002, 0.4, hit(0.05, 0.002, 1), slide(3000, 320, 0.05), 'lp', 0.7);
    const e = body(s, [[700, 0.7, 1.4]], 0); add(o, e, 0.137, 0.17); add(o, e, 0.239, 0.09); return room(drive(o, 1.5), { time: 0.6, size: 0.75, wet: 0.17, dark: 2300 }); } },
  fart: { n: 4, db: -5, vary: 0.05, top: 3, rank: 2, make: (r, i) => {
    const x = mk(0.62), len = [0.36, 0.3, 0.42, 0.33][i], f = mix(r, 0.92, 1.1), end = [58, 74, 50, 96][i];
    pushes(x, r, 0.012, len, line([[0, 84 * f], [0.06, 128 * f], [len * 0.7, 96 * f], [len, end]]), line([[0, 0.5], [0.03, 1], [len * 0.65, 0.85], [len, 0.35]]), 0.0008, 0.3, 0.3);
    const y = body(x, [[230 * f, 2, 1.1], [470 * f, 2.4, 1.9], [930 * f, 2.2, 1.7], [1600, 1.6, 0.7]], 0.1), o = mk(0.62); filt(o, 0, 0.62, still(1), still(2300), 'lp', 0.7, y, 0, 0xffffff);
    air(o, r, 0, 0.4, swell(0.4, 0.2, 0.09), line([[0, 500], [0.1, 900], [0.4, 300]]), 'bp', 0.9); return room(drive(o, 1.4), { time: 0.4, size: 0.42, wet: 0.24, dark: 1900 }); } },
  overkill: { n: 2, db: 1, far: 2, vary: 0.04, top: 3, rank: 4, make: r => {
    const o = mk(1.3); add(o, smack(r, 0.2, 1.3), 0, 1); sing(o, 0, 1.2, hit(0.2, 0.006, 0.5), slide(120, 41, 0.09)); air(o, r, 0.004, 1.1, hit(0.17, 0.008, 1.4), slide(3600, 260, 0.13), 'lp', 0.8);
    ring(o, 0.002, [[187, 0.3, 0.11], [311, 0.24, 0.09], [502, 0.17, 0.07], [823, 0.1, 0.05], [1270, 0.06, 0.03]]); bits(r, 34, 0.05, 1, early(1.5), (t, k) => air(o, r, t, 0.012, hit(0.0022, 0.0004, mix(r, 0.2, 1) * (1 - k)), mix(r, 1100, 3600), 'bp', 1.6)); return room(drive(o, 1.7), { time: 0.7, size: 0.7, wet: 0.14, dark: 2000 }); } },
  flex: { n: 2, db: 0, far: 2, vary: 0.02, top: 3, rank: 4, make: r => { const o = mk(1.3); add(o, smack(r, 0.2, 1.1), 0, 1); for (const [t, f, v] of [[0.01, 1180, 0.5], [0.09, 1570, 0.4], [0.17, 2360, 0.4]]) ring(o, t, coin(r, f, v).map(([a, b, c]) => [a, b, c * 3])); return room(o, { time: 0.6, size: 0.5, wet: 0.2 }); } },
  // somebody of gold falls to pieces: plates and coins on the ground
  riches: { n: 3, db: -9, far: 1.6, vary: 0.04, make: r => { const o = mk(1.5); air(o, r, 0, 0.09, hit(0.014, 0.0005, 0.7), 1900, 'bp', 0.7); ring(o, 0, [[mix(r, 540, 610), 0.5, 0.14], [mix(r, 1130, 1260), 0.34, 0.11], [mix(r, 2010, 2200), 0.2, 0.07]]); bits(r, 20, 0.03, 0.85, early(1.5), (t, k) => { const v = mix(r, 0.12, 0.42) * (1 - k * 0.75); ring(o, t, coin(r, mix(r, 1250, 2500), v)); air(o, r, t, 0.006, hit(0.001, 0.0003, v * 0.7), 3300, 'bp', 1); }); return room(o, { time: 0.5, size: 0.45, wet: 0.16 }); } },
  equip: { n: 2, db: -10, make: r => { const x = mk(0.5), o = mk(0.5); pushes(x, r, 0, 0.17, line([[0, 65], [0.17, 150]]), swell(0.18, 0.6, 1), 0.0006, 0.5, 0.5); add(o, body(x, [[640, 3, 1.2], [1350, 3, 0.9], [2300, 3, 0.4]], 0), 0, 1.2); air(o, r, 0.02, 0.2, swell(0.2, 0.6, 0.3), 1100, 'bp', 0.9); ring(o, 0.215, [[1480, 0.4, 0.012], [2350, 0.25, 0.01], [610, 0.5, 0.016]]); air(o, r, 0.215, 0.05, hit(0.008, 0.0005, 0.8), 1500, 'bp', 0.8); sing(o, 0.215, 0.1, hit(0.02, 0.002, 0.5), slide(190, 120, 0.02)); return room(o, { time: 0.2, size: 0.25, wet: 0.13 }); } },
  open: { n: 2, db: -15, make: r => { const o = mk(0.34); air(o, r, 0, 0.24, swell(0.24, 0.3, 0.7), line([[0, 500], [0.2, 1500]]), 'bp', 0.9); air(o, r, 0.1, 0.09, swell(0.09, 0.25, 0.5), 900, 'bp', 0.8); ring(o, 0.15, wood(420, 0.25, 0.8)); return o; } },
  close: { n: 2, db: -16, make: r => { const o = mk(0.3); air(o, r, 0, 0.2, swell(0.2, 0.35, 0.7), line([[0, 1400], [0.18, 450]]), 'bp', 0.9); ring(o, 0.13, wood(330, 0.35, 0.8)); return o; } },
  no: { n: 1, db: -12, make: r => { const o = mk(0.42), p = { ring: 0.3, dull: 0.5, bright: 0.25, len: 0.24 }; pluck(o, r, [['E3', 0, 1], ['C3', 0.13, 1]], p); ring(o, 0, wood(190, 0.2)); ring(o, 0.13, wood(160, 0.2)); return o; } },
  tick: { n: 2, db: -9, vary: 0, make: r => { const o = mk(0.3); ring(o, 0, [[hz('D5'), 0.9, 0.04], [hz('D5') * 2.42, 0.35, 0.02], [hz('D5') * 4.1, 0.12, 0.008]]); air(o, r, 0, 0.012, hit(0.002, 0.0004, 0.3), 2400, 'bp', 1); return room(o, { time: 0.4, size: 0.45, wet: 0.14, dark: 2600 }); } },
  horn: { n: 1, db: -5, far: 6, vary: 0, rank: 4, make: r => { const o = mk(2.5); horn(o, r, 0, 0.62, 'D3', 0.8); horn(o, r, 0.6, 1.85, 'A3', 0.75); horn(o, r, 0.03, 0.6, 'D3', 0.35); horn(o, r, 0.64, 1.8, 'D3', 0.5); return room(o, { time: 1.6, size: 1, wet: 0.17, dark: 2200, tail: 1.1 }); } },
  portal: { n: 2, db: -9, vary: 0.02, make: r => { const o = mk(1.8), fl = line([[0, 9], [0.5, 24], [1.1, 12]]); let p = 0; const am = swell(1.1, 0.4, 0.9), a = s => { p += fl(s) * 16 / R; return am(s) * (0.45 + 0.55 * Math.abs(Math.sin(p * Math.PI))); }; air(o, r, 0, 1.1, a, line([[0, 350], [0.45, 1700], [1.1, 420]]), 'bp', 1.1); sing(o, 0, 1, swell(1, 0.35, 0.22), line([[0, hz('A3')], [0.5, hz('D4')], [1, hz('D4')]])); ['D5', 'A5', 'E5', 'D6'].forEach((n, i) => ring(o, 0.22 + i * 0.09, chime(n, 0.1, 0.9))); return room(o, { time: 1, size: 0.8, wet: 0.24, dark: 3200 }); } },
  spawn: { n: 2, db: -10, vary: 0, make: r => { const o = mk(1.3); air(o, r, 0, 0.55, swell(0.55, 0.6, 0.3), line([[0, 300], [0.5, 1300]]), 'bp', 1); pluck(o, r, [['D4', 0.12, 0.6], ['A4', 0.21, 0.68], ['D5', 0.3, 0.76], ['E5', 0.41, 0.84]], { len: 0.88 }); return room(o, { time: 0.9, size: 0.6, wet: 0.2 }); } },
  fall: { n: 2, db: -9, vary: 0.03, make: r => { const o = mk(1.9); air(o, r, 0, 1.25, line([[0, 0], [0.45, 0.9], [1, 0.75], [1.25, 0]]), line([[0, 1500], [1.2, 330]]), 'bp', 1.7); air(o, r, 0, 1.3, line([[0, 0], [0.6, 0.6], [1.3, 0]]), line([[0, 600], [1.2, 160]]), 'bp', 0.9); air(o, r, 1.02, 0.85, hit(0.19, 0.06, 1.3), slide(700, 190, 0.2), 'lp', 0.6); sing(o, 1.03, 0.5, hit(0.1, 0.03, 0.5), slide(105, 55, 0.08)); return room(o, { time: 0.7, size: 0.9, wet: 0.14, dark: 1500 }); } },
  dummy: { n: 3, db: -4, vary: 0.05, make: r => { const o = mk(0.75), x = mk(0.75), f = mix(r, 0.93, 1.08); air(o, r, 0, 0.12, hit(0.022, 0.0006, 2.2), slide(3000, 600, 0.014), 'lp', 0.7); sing(o, 0, 0.25, hit(0.04, 0.002, 0.6), slide(210 * f, 98 * f, 0.03)); bits(r, 44, 0.004, 0.3, early(1.9), (t, k) => air(o, r, t, 0.012, hit(0.0028, 0.0006, mix(r, 0.25, 1.1) * (1 - k * 0.8)), mix(r, 1500, 4200), 'bp', 1.5)); pushes(x, r, 0.12, 0.42, line([[0, 34], [0.2, 58], [0.42, 30]]), swell(0.42, 0.3, 0.5), 0.0006, 0.4, 0.2); add(o, body(x, [[390 * f, 5, 1.6], [910 * f, 5, 0.8]], 0)); return room(o, { time: 0.22, size: 0.3, wet: 0.12, dark: 3000 }); } },
  gong: { n: 1, db: -7, far: 5, vary: 0.012, top: 2, rank: 3, make: r => {
    const len = 6, L = mk(len), Q = mk(len), f0 = 78; sing(L, 0, 0.3, hit(0.05, 0.003, 0.5), slide(130, 80, 0.02)); air(L, r, 0, 0.06, hit(0.012, 0.002, 0.5), 700, 'lp', 0.7); Q.set(L);
    // the low tones speak at once, the shimmer grows over a tenth of a second or more, and dies first
    for (let i = 0; i < 32; i++) { const f = f0 * (1 + i * 0.42 + 0.037 * i * i) * mix(r, 0.985, 1.015), v = 0.62 * Math.exp(-i * 0.06) * mix(r, 0.6, 1), up = 0.004 + 0.012 * i, tau = 2.1 / (1 + (f / 620) ** 1.15), w = TAU * f / R, n = Math.min(L.length, Math.round((up * 4 + tau * 6.5) * R)), beat = 1 + mix(r, 0.0006, 0.0022);
      for (const [o, b] of [[L, 1], [Q, beat]]) { const c = 2 * Math.cos(w * b); let y1 = 0, y2 = -Math.sin(w * b) * v, e = 1, u = 1; const de = Math.exp(-1 / (tau * R)), du = Math.exp(-1 / (up * R)); for (let j = 0; j < n; j++) { const y = c * y1 - y2; y2 = y1; y1 = y; o[j] += y * e * (1 - u); e *= de; u *= du; } } }
    for (const o of [L, Q]) for (let j = 0, n = 2.2 * R; j < n; j++) o[o.length - 1 - j] *= (j / n) ** 1.5; return [L, Q]; } },
  palm: { n: 3, db: -10, vary: 0.05, make: r => { const o = mk(1.15); sing(o, 0, 0.16, hit(0.03, 0.002, 0.5), slide(190, 120, 0.02)); ring(o, 0, wood(310, 0.25)); for (const [t, v] of [[0.03, 1], [0.34, 0.7], [0.66, 0.4]]) { air(o, r, t, 0.42, swell(0.42, 0.25, 0.5 * v), line([[0, 1900], [0.4, 2900]]), 'bp', 0.7); bits(r, 34, t, 0.36, early(1.3), (s, k) => air(o, r, s, 0.014, hit(0.0035, 0.001, mix(r, 0.3, 1.2) * v * (1 - k * 0.6)), mix(r, 1700, 4800), 'bp', 1.2)); } return o; } },
  nut: { n: 3, db: -8, vary: 0.05, make: r => { const o = mk(0.3), f = mix(r, 0.93, 1.08); ring(o, 0, [[455 * f, 0.9, 0.035], [1090 * f, 0.5, 0.022], [1830 * f, 0.22, 0.012]]); sing(o, 0, 0.12, hit(0.024, 0.002, 0.5), slide(180, 110, 0.02)); air(o, r, 0, 0.02, hit(0.003, 0.0005, 0.5), 1500, 'bp', 0.8); return room(o, { time: 0.18, size: 0.25, wet: 0.12, dark: 3000 }); } },
  nutopen: { n: 2, db: -6, vary: 0.02, make: r => { const o = mk(1.1); for (const [t, v] of [[0, 1], [0.012, 0.6], [0.041, 0.7]]) { air(o, r, t, 0.03, hit(0.004, 0.0004, v), mix(r, 1500, 2600), 'bp', 0.8); ring(o, t, wood(mix(r, 480, 620), 0.55 * v, 1.1)); } bits(r, 12, 0.05, 0.22, early(1.4), t => ring(o, t, wood(mix(r, 900, 1900), mix(r, 0.04, 0.16), 0.5))); for (let i = 0; i < 4; i++) drop(o, r, 0.06 + i * mix(r, 0.03, 0.05), mix(r, 500, 1000), 0.16, 0.018); pluck(o, r, [['D5', 0.13], ['F#5', 0.205], ['A5', 0.28]], { len: 0.7 }); return room(o, { time: 0.5, size: 0.4, wet: 0.16 }); } },
  bubble: { n: 4, db: -14, vary: 0.1, loop: { len: 5, db: -17 }, make: (r, i, loop) => { const o = mk(loop ? 5.5 : 0.8), n = loop ? 60 : 7; bits(r, n, 0, loop ? 5.3 : 0.55, r2 => r2(), t => { const f = 180 * 2 ** mix(r, 0, 2); drop(o, r, t, f, mix(r, 0.2, 1) * (260 / f) ** 0.3, mix(r, 5, 9) / f); }); if (loop) { air(o, r, 0, 5.5, still(0.12), 520, 'lp', 0.7); return seamless(o, 0.5); } return o; } },
  // the Castle's cannon: the charge, its boom over the whole arena, and stones and earth where the ball comes down
  cannon: { n: 2, db: -2, far: 7, vary: 0.03, top: 3, rank: 4, make: r => { const o = mk(2.3); air(o, r, 0, 0.05, hit(0.007, 0.0004, 2.2), 2600, 'bp', 0.6); sing(o, 0, 0.9, hit(0.19, 0.003, 1.5), slide(128, 38, 0.07)); air(o, r, 0, 0.7, hit(0.1, 0.002, 2.6), slide(1500, 170, 0.09), 'lp', 0.7); air(o, r, 0.06, 2.1, hit(0.5, 0.05, 0.75), slide(420, 120, 0.4), 'lp', 0.7); ring(o, 0.004, [[262, 0.5, 0.07], [418, 0.36, 0.05], [655, 0.22, 0.04]]); return room(o, { time: 1.7, size: 1.1, wet: 0.3, dark: 1700, tail: 0.9 }); } },
  cannonhit: { n: 3, db: -1, far: 4, vary: 0.05, top: 3, rank: 4, make: r => { const o = mk(1.9); sing(o, 0, 0.6, hit(0.12, 0.002, 1.4), slide(150, 42, 0.05)); air(o, r, 0, 0.5, hit(0.075, 0.001, 2.6), slide(2300, 240, 0.06), 'lp', 0.7); air(o, r, 0.02, 1.5, hit(0.34, 0.03, 0.6), slide(700, 190, 0.3), 'lp', 0.8); bits(r, 46, 0.1, 1.6, early(1.4), (t, k) => { const v = mix(r, 0.1, 0.5) * (1 - k * 0.8); ring(o, t, stone(r, mix(r, 300, 1100), v * 0.4)); air(o, r, t, 0.02, hit(0.005, 0.0008, v), mix(r, 700, 2200), 'bp', 0.8); }); return room(o, { time: 0.9, size: 0.9, wet: 0.18, dark: 2200, tail: 0.4 }); } },
  geyser: { n: 2, db: -9, far: 2.6, vary: 0.03, rank: 2, make: r => { const o = mk(2.7), a = line([[0, 0], [0.16, 1], [1.15, 0.8], [1.9, 0.12], [2.6, 0]]); sing(o, 0, 0.9, hit(0.2, 0.02, 0.9), slide(95, 44, 0.12)); air(o, r, 0, 2.6, s => a(s) * 0.9, line([[0, 260], [0.25, 620], [2.4, 260]]), 'lp', 0.8); let p = 0; air(o, r, 0, 2.6, s => { p += (r() - 0.5) * 0.4; p *= 0.97; return a(s) * (0.5 + p * 0.4); }, line([[0, 900], [0.2, 2700], [2.4, 1500]]), 'bp', 0.55); bits(r, 90, 0.7, 1.75, early(0.8), (t, k) => { if (r() < 0.5) drop(o, r, t, mix(r, 600, 1700), mix(r, 0.04, 0.2) * (1 - k * 0.6), 0.012); else air(o, r, t, 0.02, hit(0.004, 0.001, mix(r, 0.05, 0.3) * (1 - k * 0.6)), mix(r, 1400, 3600), 'bp', 1.2); }); return room(o, { time: 0.6, size: 0.8, wet: 0.13, dark: 2600 }); } },
  crack: { n: 3, db: -6, far: 1.6, vary: 0.06, make: r => { const o = mk(0.62); let t = 0; for (let i = 0; i < 6; i++) { const v = i ? mix(r, 0.25, 0.75) : 1, f = mix(r, 330, 620); ring(o, t, stone(r, f, 0.5 * v)); air(o, r, t, 0.03, hit(0.0045, 0.0004, v), mix(r, 1300, 2700), 'bp', 0.7); sing(o, t, 0.1, hit(0.02, 0.001, 0.5 * v), slide(190, 95, 0.02)); t += mix(r, 0.018, 0.11); } bits(r, 22, 0.03, 0.5, early(1.3), (s, k) => ring(o, s, stone(r, mix(r, 900, 2400), 0.12 * (1 - k)))); return room(o, { time: 0.45, size: 0.6, wet: 0.16, dark: 2600 }); } },
  crumble: { n: 2, db: -6, far: 1.8, vary: 0.05, make: r => { const o = mk(2); air(o, r, 0, 1.9, line([[0, 0], [0.12, 0.8], [0.8, 0.5], [1.9, 0]]), line([[0, 420], [1.9, 150]]), 'lp', 0.8); bits(r, 70, 0, 1.75, early(1.5), (t, k) => { const f = 160 * 2 ** (r() * 3), v = mix(r, 0.2, 0.9) * (1 - k * 0.8) * (300 / f) ** 0.3; ring(o, t, stone(r, f, v * 0.5)); air(o, r, t, 0.035, hit(0.006, 0.0008, v * 0.6), f * 3, 'bp', 0.8); }); return room(o, { time: 0.6, size: 0.8, wet: 0.13, dark: 2000 }); } },
  cold: { n: 3, db: -11, vary: 0.05, make: r => { const o = mk(0.75); air(o, r, 0, 0.6, swell(0.6, 0.12, 0.2), slide(3600, 1700, 0.2), 'bp', 0.8); bits(r, 24, 0, 0.45, early(1.9), (t, k) => { const f = mix(r, 1300, 3000), v = mix(r, 0.1, 0.4) * (1 - k * 0.7); ring(o, t, [[f, v, 0.03], [f * 1.62, v * 0.5, 0.018], [f * 2.3, v * 0.2, 0.01]]); air(o, r, t, 0.006, hit(0.001, 0.0003, v * 1.2), 3200, 'bp', 1); }); return room(o, { time: 0.6, size: 0.5, wet: 0.2, dark: 5000 }); } },
  shatter: { n: 3, db: -8, vary: 0.05, make: r => { const o = mk(0.95); air(o, r, 0, 0.05, hit(0.009, 0.0004, 1), 2600, 'bp', 0.6); air(o, r, 0.004, 0.2, hit(0.04, 0.002, 0.5), slide(5200, 2600, 0.12), 'bp', 0.7); for (const [t, v] of [[0, 1], [0.021, 0.7], [0.052, 0.5]]) { const f = mix(r, 1500, 2100); ring(o, t, [[f, 0.34 * v, 0.05], [f * 1.51, 0.22 * v, 0.036], [f * 2.27, 0.14 * v, 0.022]]); } bits(r, 26, 0.03, 0.6, early(1.7), (t, k) => { const f = mix(r, 2100, 5200), v = mix(r, 0.05, 0.24) * (1 - k * 0.75); ring(o, t, [[f, v, 0.026], [f * 1.7, v * 0.4, 0.012]]); }); return room(o, { time: 0.6, size: 0.5, wet: 0.2, dark: 5600 }); } },
  out: { n: 2, db: -7, far: 1.4, vary: 0.04, make: r => { const o = mk(2.1); let p = 0; const spit = v => s => { p = p * 0.985 + (r() - 0.5) * 0.16; return v(s) * clamp(0.85 + p, 0.3, 1.5); }; air(o, r, 0, 0.16, hit(0.03, 0.004, 0.8), slide(2200, 500, 0.05), 'lp', 0.7); air(o, r, 0.01, 2, spit(hit(0.42, 0.05, 0.8)), slide(4300, 2000, 0.5), 'bp', 0.8); air(o, r, 0.01, 1.4, hit(0.3, 0.03, 0.4), slide(1300, 500, 0.4), 'bp', 0.8); bits(r, 60, 0.05, 1.7, early(1.4), (t, k) => air(o, r, t, 0.01, hit(0.0018, 0.0004, mix(r, 0.1, 0.55) * (1 - k * 0.8)), mix(r, 1900, 4300), 'bp', 1.6)); for (let i = 0; i < 11; i++) drop(o, r, 0.03 + r() ** 1.3 * 0.9, mix(r, 260, 760), mix(r, 0.12, 0.34), 0.022); return o; } },
  ghostin: { n: 2, db: -10, vary: 0.03, make: r => { const o = mk(1.1); breath(o, r, 0, 1.05, line([[0, 0], [0.75, 1], [1.05, 0]]), ['u', 'o', 'a', 'o'], 9); for (const [n, v] of [['A3', 0.16], ['E4', 0.1], ['A4', 0.05]]) sing(o, 0.05, 1, swell(1, 0.7, v), line([[0, hz(n) * 1.06], [1, hz(n) * 0.9]])); return room(o, { time: 1.3, size: 1, wet: 0.35, dark: 2600, tail: 0.9 }); } },
  ghostout: { n: 2, db: -10, vary: 0.03, make: r => { const o = mk(0.9); breath(o, r, 0, 0.85, line([[0, 0], [0.09, 1], [0.85, 0]]), ['a', 'o', 'u'], 8); for (const [n, v] of [['A3', 0.16], ['E4', 0.1]]) sing(o, 0, 0.85, swell(0.85, 0.12, v), line([[0, hz(n) * 0.9], [0.8, hz(n) * 1.08]])); return room(o, { time: 0.9, size: 0.9, wet: 0.28, dark: 3000 }); } },
  balloon: { n: 2, db: -13, far: 1.5, vary: 0.04, loop: { len: 4, db: -15 }, make: (r, i, loop) => { const len = loop ? 4.6 : 2.6, o = mk(len), a = loop ? still(1) : line([[0, 0], [0.25, 1], [1.7, 0.85], [2.6, 0]]); let p = 0, s1 = 0; const fl = v => s => { p = p * 0.96 + (r() - 0.5) * 0.4; s1 += (p - s1) * 0.12; return a(s) * v * clamp(0.8 + s1 * 0.5, 0.3, 1.3); }; air(o, r, 0, len, fl(1), 330, 'lp', 0.8); air(o, r, 0, len, fl(0.55), 820, 'bp', 0.7); air(o, r, 0, len, fl(0.1), 2300, 'bp', 0.6); return loop ? seamless(o, 0.6) : o; } },
  ghost: { n: 0, db: -21, loop: { len: 7, db: -21 }, make: r => { const o = mk(8.5), wob = (f, p, a) => s => a * (0.6 + 0.4 * Math.sin(s * TAU * f + p)); breath(o, r, 0, 8.5, wob(0.23, 1, 1), ['u', 'o', 'u', 'o', 'u', 'u', 'o', 'u'], 8); air(o, r, 0, 8.5, wob(0.17, 0, 0.5), 190, 'bp', 2); for (const [f, v] of [[73.4, 0.045], [73.9, 0.035], [110.3, 0.03]]) sing(o, 0, 8.5, wob(0.11, f, v), still(f)); return seamless(o, 1.5); } },
  buy: { n: 2, db: -8, vary: 0.02, make: r => { const o = mk(0.9); [[0, 1710], [0.06, 2030], [0.145, 1840]].forEach(([t, f]) => { ring(o, t, coin(r, f, 0.28)); air(o, r, t, 0.006, hit(0.001, 0.0003, 0.2), 3500, 'bp', 1); }); ring(o, 0.145, wood(380, 0.5)); pluck(o, r, [['A4', 0.2], ['D5', 0.28, 0.6]], { len: 0.6 }); return room(o, { time: 0.4, size: 0.35, wet: 0.14 }); } },
  daily: { n: 1, db: -8, vary: 0, make: r => { const o = mk(1.3); drum(o, r, 0, 0.9, 98, 0.6); ring(o, 0, wood(300, 0.5)); pluck(o, r, [['A4', 0.14], ['D5', 0.23], ['F#5', 0.32], ['A5', 0.41]], { len: 0.85 }); return room(o, { time: 0.6, size: 0.45, wet: 0.17 }); } },
  convert: { n: 1, db: -10, vary: 0, make: r => { const o = mk(2); pluck(o, r, ['D4', 'E4', 'A4', 'B4', 'D5', 'E5', 'A5', 'B5'].map((n, i) => [n, i * 0.058]), { len: 0.7, ring: 1.2 }); for (let i = 0; i < 7; i++) drop(o, r, i * 0.058 + 0.03, 420 + i * 95, 0.1, 0.02); ring(o, 0.52, chime('D6', 0.2)); ring(o, 0.52, chime('A5', 0.16)); return room(o, { time: 0.8, size: 0.5, wet: 0.2 }); } },
  crate: { n: 2, db: -9, make: r => { const o = mk(1), x = mk(1); for (const [t, l] of [[0, 0.2], [0.26, 0.24], [0.56, 0.2]]) { pushes(x, r, t, l, line([[0, 70], [l, mix(r, 130, 190)]]), swell(l, 0.6, 0.9), 0.0005, 0.6, 0.6); air(o, r, t, l + 0.08, swell(l + 0.08, 0.6, 0.45), line([[0, 900], [l, 1900]]), 'bp', 1.1); ring(o, t + l, wood(mix(r, 260, 340), 0.5)); } add(o, body(x, [[520, 4, 1.4], [1100, 4, 1], [1900, 3, 0.5]], 0)); return room(o, { time: 0.25, size: 0.3, wet: 0.13, dark: 3000 }); } },
  crateopen: { n: 1, db: -8, vary: 0, make: r => { const o = mk(2), x = mk(2); pushes(x, r, 0, 0.4, line([[0, 38], [0.4, 105]]), swell(0.42, 0.7, 1), 0.0007, 0.35, 0.25); add(o, body(x, [[340, 7, 1.8], [770, 7, 1.2], [1500, 5, 0.5]], 0)); drum(o, r, 0.42, 0.8, 80, 0.8); ring(o, 0.42, wood(240, 0.6, 1.2)); pluck(o, r, [['D4', 0.46], ['A4', 0.5], ['D5', 0.54], ['F#5', 0.58], ['A5', 0.64], ['D6', 0.72]], { len: 1.25 }); ring(o, 0.74, chime('A6', 0.07)); air(o, r, 0.4, 0.7, swell(0.7, 0.2, 0.18), line([[0, 700], [0.6, 2400]]), 'bp', 0.9); return room(o, { time: 1, size: 0.6, wet: 0.2 }); } },
  unlock: { n: 1, db: -8, vary: 0, rank: 4, make: r => { const o = mk(2.5); drum(o, r, 0, 0.8, 82); pluck(o, r, [['G3', 0, 0.5], ['D4', 0.02, 0.5], ['B4', 0.05, 0.6], ['A3', 0.34, 0.5], ['E4', 0.36, 0.5], ['C#5', 0.39, 0.6], ['D3', 0.7, 0.7], ['A3', 0.72, 0.5], ['D4', 0.745, 0.5], ['F#4', 0.77, 0.5], ['A4', 0.795, 0.5], ['D5', 0.82, 0.7], ['F#5', 0.98, 0.5], ['A5', 1.1, 0.5]], { len: 1.35, ring: 2.6 }); drum(o, r, 0.34, 0.5, 92); drum(o, r, 0.7, 1, 78); ring(o, 0.72, chime('D6', 0.12)); return room(o, { time: 1.1, size: 0.65, wet: 0.2 }); } },
  win: { n: 1, db: -7, far: 3, vary: 0, rank: 4, make: r => { const o = mk(3); pluck(o, r, [[0, 'G2 D4 G4 B4'], [0.27, 'G4'], [0.4, 'A4'], [0.54, 'A2 E4 A4 C#5'], [0.81, 'B4'], [0.94, 'C#5'], [1.08, 'D3 A3 D4 F#4 A4 D5'], [1.35, 'F#5'], [1.62, 'A5']].flatMap(([t, c]) => c.split(' ').map((n, i) => [n, t + i * 0.014])), { len: 1.35, ring: 2.8 }); [0, 0.27, 0.54, 0.81, 0.94, 1.08].forEach((t, i) => drum(o, r, t, i % 2 && i < 4 ? 0.5 : 0.9, i === 5 ? 74 : 90)); horn(o, r, 1.08, 1.25, 'D4', 0.16); horn(o, r, 1.08, 1.25, 'A3', 0.16); return room(o, { time: 1.2, size: 0.8, wet: 0.2 }); } },
  lose: { n: 1, db: -10, vary: 0, rank: 4, make: r => { const o = mk(2.2); pluck(o, r, [['A4', 0], ['F4', 0.26], ['D4', 0.52], ['Bb2', 0.86], ['F3', 0.885], ['D4', 0.91]], { len: 1.25, dull: 0.45, bright: 0.3 }); drum(o, r, 0.86, 0.7, 70); return room(o, { time: 1, size: 0.7, wet: 0.2, dark: 2500 }); } },
};
export const NAMES = Object.keys(S);
// the sounds that are files: [file in sounds/, how loud next to the slap in dB]. overkill and flex have their own slap in them,
// so slapbig stays quiet; ghost plays again every 1 to 2 seconds for as long as you're invisible.
const FILES = { slap: ['slap', 0], fart: ['fart', -4], overkill: ['overkill', 2.5], flex: ['flex', 2], out: ['extinguish', -5], ghost: ['ghost', -10] };

// how loud something is to the ear: the loudest 60 ms, with the deep end counted less
function loud(ch) {
  const w = Math.round(0.06 * R), c = 1 - Math.exp(-TAU * 160 / R); let top = 0;
  const e = new Float32Array(Math.ceil(ch[0].length / 64) + 1); for (const x of ch) { let l = 0; for (let i = 0; i < x.length; i++) { l += (x[i] - l) * c; const y = x[i] - l * 0.8; e[i >> 6] += y * y / ch.length; } }
  const n = Math.round(w / 64); let s = 0; for (let i = 0; i < e.length; i++) { s += e[i]; if (i >= n) s -= e[i - n]; top = Math.max(top, s); } return Math.sqrt(top / w);
}
// makes one: [left, right] or [both], as loud as it should be, never over 0.85, and silent at both ends
const SLAP = 0.2;
export function render(name, i = 0, kind = null, loop = false) {
  const d = S[name], r = rng(seedOf(name + (kind || '') + i + (loop ? 'loop' : ''))), x = (kind ? d.kinds[kind] : d.make)(r, i, loop), ch = x instanceof Float32Array ? [x] : x;
  let peak = 0; const c = 1 - Math.exp(-TAU * 22 / R);
  for (const o of ch) { const n = o.length; if (!loop) { let l = 0; for (let j = 0; j < n; j++) { l += (o[j] - l) * c; o[j] -= l; } const f = Math.min(n >> 2, 900); for (let j = 0; j < f; j++) o[n - 1 - j] *= j / f; for (let j = 0; j < 12; j++) o[j] *= j / 12; } for (let j = 0; j < n; j++) { const a = Math.abs(o[j]); if (a > peak) peak = a; } }
  const g = Math.min(SLAP * 10 ** ((loop ? d.loop.db : d.db) / 20) / loud(ch), 0.85 / peak); for (const o of ch) for (let j = 0; j < o.length; j++) o[j] *= g;
  return ch;
}

// ---------------- the music ----------------
// Chords are written as they're played: the bass first, then four notes from low to high.
const CH = Object.fromEntries(Object.entries({
  D: 'D2 A3 D4 F#4 A4', Dadd: 'D2 A3 D4 E4 F#4', 'A/C#': 'C#3 A3 C#4 E4 A4', Bm7: 'B2 A3 B3 D4 F#4', Gmaj: 'G2 B3 D4 F#4 B4', G: 'G2 G3 B3 D4 G4', Em7: 'E2 G3 B3 D4 G4', 'D/F#': 'F#2 A3 D4 F#4 A4', Asus: 'A2 A3 D4 E4 A4', A: 'A2 A3 C#4 E4 A4',
  Bm: 'B2 B3 D4 F#4 B4', 'F#m': 'F#2 A3 C#4 F#4 A4', C: 'C3 G3 C4 E4 G4', Cadd: 'C3 G3 C4 D4 E4', 'G/B': 'B2 G3 B3 D4 G4', 'A/G': 'G2 A3 C#4 E4 A4', Em: 'E2 G3 B3 E4 G4', Dm: 'D2 A3 D4 F4 A4', 'Bb/D': 'D2 Bb3 D4 F4 Bb4', 'E/D': 'D2 Bb3 E4 G4 Bb4', A7: 'C#3 A3 C#4 G4 Bb4', Gm: 'G2 G3 Bb3 D4 G4',
}).map(([k, v]) => [k, v.split(' ').map(midi)]));
// A part: ch: chords, one bar each ('A,B': half a bar each). mel: the melody, bars between |, notes as name:eighths. arp, low,
// lead: how loud the picked strings, the bass and the melody are. third: a second voice under the melody. up: octaves. drums: 16ths or eighths.
const LOBBY_A = 'Dadd A/C# Bm7 Gmaj Em7 D/F# G Asus,A', LOBBY_M = 'F#5:3 E5 D5:2 A4:2|B4 C#5 E5:4 -:2|D5:3 C#5 B4:2 F#4:2|A4 B4 D5:4 -:2|G4:2 B4:2 D5:3 E5|F#5:3 E5 D5:2 A4:2|';
const LOBBY = { eighth: 0.375, bar: 8, scale: 'D', arps: ['12341432', '1-231432', '12-34-32', '1243-231', '1-3-2-43'], parts: {
  start: { ch: 'Dadd Gmaj Dadd Asus', arp: 0.75, low: 0.6 },
  a: { ch: LOBBY_A, mel: LOBBY_M + 'B4:2 D5 E5 D5:2 B4:2|D5:3 C#5 A4:2 -:2', arp: 0.7, low: 0.7, lead: 1 },
  a2: { ch: 'Dadd A/C# Bm7 Gmaj Em7 D/F# Em7,A Dadd', mel: LOBBY_M + 'G5:2 F#5 E5 C#5:2 E5:2|D5:6 -:2', arp: 0.75, low: 0.8, lead: 1, third: 0.5, drums: ['D.....t...d...t.'] },
  b: { ch: 'Bm F#m G D Cadd G/B Em7 A', mel: 'B4 D5 F#5:4 E5 D5|C#5:6 -:2|B4 D5 G5:4 F#5 E5|F#5:6 -:2|E5:3 D5 C5:2 G4:2|D5:3 C5 B4:2 G4:2|G4 A4 B4:2 D5:2 E5:2|C#5:5 -:3', arp: 0.8, low: 0.9, lead: 1, drums: ['D..t..d.D...t.t.', 's.s.s.s.s.s.s.s.'] },
  c: { ch: 'Gmaj A/G F#m Bm7 Em7 F#m Gmaj Asus', mel: '-:4 D5 E5 F#5:2|-:8|-:4 C#5 E5 F#5:2|-:3 A5 F#5:4|-:4 B4 D5 E5:2|-:8|-:2 D5:2 F#5:2 B5:2|A5:4 -:4', arp: 1, low: 0.6, lead: 0.7, arps: ['12343234', '13243432', '14323432'] },
  low: { ch: LOBBY_A, mel: LOBBY_M + 'B4:2 D5 E5 D5:2 B4:2|D5:3 C#5 A4:2 -:2', up: -1, arp: 0.5, low: 0.7, lead: 1.1, drums: ['D.......d.....t.', '....s.......s...'] },
  end: { ch: 'Gmaj A/G D/F# Dadd', mel: 'F#5:3 E5 D5:2 B4:2|C#5:4 E5:4|D5:3 A4 F#4:2 A4:2|D5:6 -:2', arp: 0.7, low: 0.7, lead: 0.8 },
}, form: 'start a a2 b a2 c low b a2 end' };
const ARENA_M = 'B4 E5 F#5 G5:2 F#5|E5 D5 B4 E5:2 -|A4 D5 E5 F#5:2 E5|C#5 B4 A4 C#5:2 -|B4 E5 F#5 G5:2 A5|B5:2 A5 G5:2 D5|F#5:2 E5 D5 E5 F#5|E5:5 -';
const ARENA = { eighth: 0.2, bar: 6, scale: 'D', arps: ['134243', '1-3243', '124342', '13-4-3', '1-34-2'], parts: {
  start: { ch: 'Em Em D A', arp: 0.9, low: 0.7, drums: ['D..t.t'] },
  a: { ch: 'Em Em D A Em G D Em', mel: ARENA_M, arp: 0.7, low: 0.9, lead: 1, drums: ['D..t.t', 's.ss.s'] },
  a2: { ch: 'Em C D A Em G D Em', mel: ARENA_M, arp: 0.75, low: 1, lead: 1, third: 0.55, drums: ['D.dt.t', 's.ss.s'] },
  b: { ch: 'C D Em Em C G A Bm', mel: 'G5:3 E5:2 G5|A5:3 F#5:2 A5|B5:2 A5 G5 F#5 E5|B4:5 -|E5 D5 C5 G4:2 C5|D5 C5 B4 G4:2 B4|C#5:2 E5 A5:2 G5|F#5:4 -:2', arp: 0.85, low: 1, lead: 1, drums: ['D..T.d', 's.ss.s'] },
  c: { ch: 'Em Em D D C C Bm Bm', mel: 'E4:2 G4 B4 A4 G4|E4:4 -:2|D4:2 F#4 A4 G4 F#4|D4:4 -:2|C4:2 E4 G4:2 B4|A4 G4 E4 G4:2 -|F#4:2 B4 D5 C#5 B4|F#4:4 -:2', arp: 0.5, low: 1, lead: 1.1, drums: ['D.tT.t', '..s..s'] },
  d: { ch: 'G D Em Bm C G A A', mel: 'D5:5 B4|A4:5 -|G4 A4 B4 E5:2 D5|B4:5 -|C5 B4 A4 G4:2 E4|G4 A4 B4 D5:2 B4|C#5:3 E5:3|A5:3 -:3', arp: 1, low: 0.7, lead: 0.85, third: 0.4, drums: ['d.....'] },
}, form: 'start a a2 b a2 c d a b a2 c' };
const STAGE = { eighth: 0.36, bar: 8, scale: 'Dm', mute: true, arps: ['1--1--1-', '1-1--1--', '1--1-1--'], parts: {
  s: { ch: 'Dm Dm Bb/D Dm', arp: 0.8, low: 0.8, drums: ['O.o.........t...'] },
  a: { ch: 'Dm Dm Bb/D Bb/D E/D E/D A7 A7', mel: 'A4:3 Bb4 A4:4|-:8|F4:3 E4 D4:4|-:8|E4:3 G4 Bb4:4|-:8|A4:2 G4 E4 C#4:4|-:8', arp: 0.8, low: 0.9, lead: 0.9, drums: ['O.o.......t.....', '............s.s.'] },
  b: { ch: 'Gm Gm Dm Dm Bb/D Gm A7 A7', mel: 'D5:3 Bb4 G4:4|-:4 A4:2 Bb4:2|A4:6 -:2|-:8|F4 Bb4 D5:4 -:2|D5:2 C5:2 Bb4:4|C#5:6 -:2|-:8', arp: 0.9, low: 1, lead: 1, drums: ['O.o...t.O.....t.', 's...s...s...s...'] },
  h: { ch: 'Dm Dm E/D A7', arp: 0.6, low: 0.6, drums: ['O.o.............'] },
}, form: 's a b h a b' };
const WIN = { eighth: 0.24, bar: 8, scale: 'D', once: true, arps: ['12343234'], parts: { w: { ch: 'G,A Bm,G G,A D', mel: 'B4 D5 G5:2 E5 A5:3|F#5:3 E5 D5:2 B4 D5|E5:2 D5 B4 C#5 E5:3|D5:8', arp: 0.9, low: 1, lead: 1.1, third: 0.7, drums: ['D.t.d.t.D.t.t.t.', 's.s.s.s.s.s.s.s.'] } }, form: 'w' };
const TRACKS = { lobby: LOBBY, arena: ARENA, stage: STAGE, win: WIN }, STEPS = { D: [2, 4, 6, 7, 9, 11, 1], Dm: [2, 4, 5, 7, 9, 10, 1] };
for (const T of Object.values(TRACKS)) T.bars = T.form.split(' ').flatMap(p => { const P = T.parts[p], ch = P.ch.split(' '), mel = P.mel ? P.mel.split('|').map(b => b.split(' ').map(n => { const [a, l] = n.split(':'); return [a === '-' ? 0 : midi(a) + 12 * (P.up || 0), +(l || 1)]; })) : []; return ch.map((c, k) => ({ P, ch: c.split(',').map(x => CH[x]), mel: mel[k] || [], k, n: ch.length })); });
export const bars = name => TRACKS[name].bars.length;

// One bar as notes: { t: seconds from its start, i: instrument, m: pitch, v: loudness, l: how long it's held }. Never the same twice:
// the strings pick another way, hands are a little early or late, phrases grow and fade.
export function bar(name, at, r) {
  const T = TRACKS[name], B = T.bars[at], { P } = B, out = [], e = T.eighth, late = s => (r() + r() - 1) * s, arch = 0.86 + 0.2 * Math.sin(Math.PI * ((B.k % 4) + 0.5) / 4), half = B.ch.length > 1 ? T.bar / 2 : T.bar;
  const slow = B.k === B.n - 1 ? 1.03 : 1, put = (t, i, m, v, l) => out.push({ t: Math.max(0, t * e * slow + late(0.009)), i, m, v: v * arch * mix(r, 0.9, 1.08), l: l * e * slow }), arps = P.arps || T.arps, pat = arps[Math.floor(r() * arps.length)];
  if (P.arp) for (let s = 0; s < T.bar; s++) { const c = pat[s]; if (c === '-') continue; const ch = B.ch[Math.floor(s / half)], v = P.arp * (s === 0 ? 1 : s * 2 === T.bar ? 0.85 : 0.68); if (T.mute) put(s, 'mute', ch[r() < 0.75 ? 1 : 2] - 12, v, 1); else if (s === 0 && r() < 0.3) [1, 2, 3].forEach(k => put(k * 0.05 / e * 0.4, 'lute', ch[k], v * 0.8, T.bar)); else put(s, 'lute', ch[+c], v, Math.min(T.bar - s, half) + 0.5); }
  B.ch.forEach((ch, k) => { if (P.low) put(k * half, 'bass', ch[0], P.low, half * 0.95); }); if (P.low && B.ch.length === 1 && !T.mute && r() < 0.55) put(T.bar === 6 ? 3 : r() < 0.5 ? 4 : 5, 'bass', r() < 0.6 ? B.ch[0][0] : B.ch[0][1] - (B.ch[0][1] - B.ch[0][0] > 14 ? 12 : 0), P.low * 0.7, half * 0.4);
  let s = 0; for (const [m, l] of B.mel) { if (m) {
    const v = P.lead * (s === 0 ? 1 : 0.88), steps = STEPS[T.scale]; put(s + 0.02, 'lead', m, v, l);
    if (l >= 3 && r() < 0.3 && !T.mute) { let g = m + 1; while (!steps.includes(g % 12)) g++; put(s - 0.14 + 0.02, 'lead', g, v * 0.45, 0.14); }
    if (P.third && l >= 2) { const ch = B.ch[Math.min(B.ch.length - 1, Math.floor(s / half))]; let h = 0; for (const c of ch.slice(1)) for (const o of [c, c + 12]) if (o <= m - 3 && o > h) h = o; if (h) put(s + 0.05, 'lute', h, v * P.third, l); }
  } s += l; }
  for (const d of P.drums || []) for (let i = 0; i < d.length; i++) { const c = d[i]; if (c === '.' || (c === 't' && r() < 0.15)) continue; put(i * T.bar / d.length, { d: 'dum', t: 'tek', s: 'shake', o: 'boom' }[c.toLowerCase()], 0, (c < 'a' ? 1 : 0.55) * (c === 's' ? (i % 4 ? 0.6 : 1) : 1), 9); }
  if (r() < 0.25 && P.drums && !T.mute && B.k % 4 === 3) put(T.bar - 0.5, 'tek', 0, 0.5, 9);
  return { list: out, len: T.bar * e * slow };
}
// the instruments. Strings get a recording for every pitch, the melody's two that take turns; loud: how loud in the mix
const PLAY = {
  lute: { loud: 0.15, pan: -0.28, wet: 0.24, make: (r, m) => body(string(hz(m), { ring: 2.4 * (220 / hz(m)) ** 0.45, dull: 0.45, bright: 0.32, pick: 0.27, len: 2.3, r }), LUTE) },
  lead: { n: 2, loud: 0.25, pan: 0.16, wet: 0.36, make: (r, m) => { const f = hz(m), p = { ring: 3 * (440 / f) ** 0.4, dull: 0.26, bright: 0.5, pick: 0.13, len: 2.5, r }, o = string(f, p); add(o, string(f * 1.0011, { ...p, ring: p.ring * 0.7 }), 0, 0.7); return body(o, [[290, 3, 0.3], [560, 3, 0.35], [1900, 1.5, 0.2]]); } },
  bass: { loud: 0.27, pan: 0, wet: 0.06, make: (r, m) => body(string(hz(m), { ring: 2.6, dull: 0.5, bright: 0.16, pick: 0.33, len: 2.3, r }), [[98, 2.5, 0.4], [210, 3, 0.4]]) },
  mute: { n: 2, loud: 0.16, pan: -0.2, wet: 0.2, make: (r, m) => body(string(hz(m), { ring: 0.32, dull: 0.5, bright: 0.35, pick: 0.2, len: 0.4, r }), LUTE) },
  dum: { n: 3, loud: 0.3, pan: -0.06, wet: 0.14, make: r => { const o = mk(0.7); drum(o, r, 0, 1, 84); return o; } },
  tek: { n: 3, loud: 0.17, pan: 0.12, wet: 0.2, make: r => { const o = mk(0.18); ring(o, 0, [[410, 0.5, 0.022], [760, 0.35, 0.014], [1240, 0.2, 0.009]]); air(o, r, 0, 0.05, hit(0.009, 0.0008, 0.7), 1800, 'bp', 0.9); return o; } },
  shake: { n: 3, loud: 0.05, pan: 0.34, wet: 0.12, make: r => { const o = mk(0.12); air(o, r, 0, 0.1, swell(0.1, 0.35), 4600, 'bp', 0.9); return o; } },
  boom: { n: 2, loud: 0.42, pan: 0, wet: 0.22, make: r => { const o = mk(1.4); drum(o, r, 0, 1, 56, 1.7); return o; } },
};
// a note, as loud as the others, silent at both ends
export function note(i, m, n = 0) { const P = PLAY[i], x = P.make(rng(seedOf(i + m + '/' + n)), m), g = 1 / Math.max(...[0.02, 0.06, 0.1].map(s => { const k = Math.round(s * R); let e = 0; for (let j = 0; j < k && j < x.length; j++) e += x[j] * x[j]; return Math.sqrt(e / k); })) * 0.5, f = Math.min(4000, x.length >> 1); for (let j = 0; j < x.length; j++) x[j] *= g; for (let j = 0; j < f; j++) x[x.length - 1 - j] *= j / f; for (let j = 0; j < 12; j++) x[j] *= j / 12; return x; }
export const mixOf = i => PLAY[i];
const work = ([, what, ...a]) => (what === 'note' ? [note(...a)] : render(...a));
if (typeof window === 'undefined' && typeof self !== 'undefined' && self.postMessage) self.onmessage = e => { const ch = work(e.data); self.postMessage({ key: e.data[0], ch }, ch.map(x => x.buffer)); };

// ---------------- playing it ----------------
const MOST = 24;
export function createSfx() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return { play() {}, loop: () => ({ stop() {}, move() {} }), music() {}, listen() {}, set() {}, resume() {}, dispose() {} };
  const ctx = new AC(), rand = Math.random, G = v => { const g = ctx.createGain(); g.gain.value = v; return g; }; let gone = false, asked = -1e9;
  // everything runs through a gentle limiter, and what still gets past it is rounded off, never cut
  const out = wire(ctx, ctx.destination), fx = G(0.8 ** 1.5), tune = G(0.5 ** 1.5); fx.connect(out.fx); tune.connect(out.music);
  const buffer = (ch, rate = R) => { const b = ctx.createBuffer(ch.length, ch[0].length, rate); ch.forEach((x, i) => b.copyToChannel(x, i)); return b; };

  // made ahead of time, a few thousandths of a second at a time, the most needed first
  const have = new Map(), todo = [], sent = new Map(); let busy = 0, hand = null;
  const keep = (key, ch) => { if (!gone && !have.has(key)) have.set(key, buffer(ch)); }, make = job => keep(job[0], work(job)), get = (...job) => { if (!have.has(job[0])) make(job); return have.get(job[0]); };
  const jobOf = (name, i, kind = null, loop = false) => [`${name}|${kind || ''}|${loop ? 'loop' : i}`, 'render', name, i, kind, loop], noteOf = (i, m, n) => [`~${i}|${m}|${n}`, 'note', i, m, n];
  // the work is done beside the page, in a worker with this same file; where that isn't possible, here, in small pieces
  function next() {
    busy = 0; if (gone) return; const t = performance.now();
    while (todo.length) { const j = todo[0]; if (typeof j === 'function') { if (sent.size) return; todo.shift(); j(); continue; } if (hand ? sent.size > 2 : performance.now() - t > 6) break; todo.shift(); if (have.has(j[0])) continue; if (hand) { sent.set(j[0], j); hand.postMessage(j); } else make(j); }
    if (todo.length && !hand) busy = setTimeout(next, 14);
  }
  // A file starts where its sound does (an mp3 can open with silence, and a slap can't be late), as loud as the made ones.
  const files = new Map();
  for (const [name, [file, db]] of Object.entries(FILES)) fetch(new URL(`./sounds/${file}.mp3`, import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(file)))).then(b => ctx.decodeAudioData(b)).then(got => {
    if (gone) return; const ch = Array.from({ length: got.numberOfChannels }, (_, i) => got.getChannelData(i)); let peak = 0, from = 0; for (const c of ch) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]));
    while (from < got.length - 1 && ch.every(c => Math.abs(c[from]) < peak * 0.02)) from++; from = Math.max(0, from - 96); const cut = ch.map(c => c.slice(from)), g = Math.min(SLAP * 10 ** (db / 20) / loud(cut), 0.85 / peak); for (const c of cut) for (let i = 0; i < c.length; i++) c[i] *= g;
    const buf = buffer(cut, got.sampleRate); files.set(name, buf); for (let i = 0; i < S[name].n; i++) have.set(jobOf(name, i)[0], buf);
  }).catch(() => {});
  const soon = (list, first) => { if (first) todo.unshift(...list); else todo.push(...list); if (!busy) busy = setTimeout(next, 0); };
  try { hand = new Worker(import.meta.url, { type: 'module' }); hand.onmessage = e => { sent.delete(e.data.key); keep(e.data.key, e.data.ch); next(); }; hand.onerror = () => { hand = null; todo.unshift(...sent.values()); sent.clear(); next(); }; } catch (e) { hand = null; }
  soon(NAMES.flatMap(n => (S[n].kinds ? Object.keys(S[n].kinds) : [null]).flatMap(k => Array.from({ length: S[n].n }, (_, i) => jobOf(n, i, k)))));

  // where you are and which way you look
  const ear = { x: 0, y: 0, z: 0, fx: 0, fz: -1 }; let heard = 0;
  // closer is louder; to the side is more in that ear, but never only there; behind you is a little quieter
  function place(at, far) {
    const dx = at.x - ear.x, dy = at.y - ear.y, dz = at.z - ear.z, d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz) || 1, side = (dx * -ear.fz + dz * ear.fx) / flat, front = (dx * ear.fx + dz * ear.fz) / flat, near = clamp(d / 14, 0, 1), ref = 18 * far;
    return { g: (d < ref ? 1 : (ref / d) ** 1.35) * (1 - 0.18 * near * Math.max(0, -front)), pan: clamp(side, -1, 1) * 0.72 * near, d };
  }
  const voices = new Set(), last = {};
  function voice(buf, { at, gain, rate = 1, far = 1, rank = 1, name, loop = false }) {
    const p = at ? place(at, far) : { g: 1, pan: 0, d: 0 }; if (!loop && gain * p.g < 0.012) return null;
    const live = [...voices].filter(v => !v.ending); if (live.length >= MOST) { const score = v => v.rank + v.now - (ctx.currentTime - v.t0) * 0.5; const low = live.filter(v => !v.loop).sort((a, b) => score(a) - score(b))[0]; if (!low || score(low) > rank + gain * p.g) return null; low.stop(0.015); }
    const src = ctx.createBufferSource(), g = G(gain * p.g), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, v = { name, rank, far, gain, loop, at: at && { x: at.x, y: at.y, z: at.z }, now: gain * p.g, t0: ctx.currentTime, g, pan, src, stop }; src.buffer = buf; src.loop = loop; src.playbackRate.value = rate;
    let tail = src; if (at && p.d > 45 * far) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = clamp(16000 * (45 * far / p.d) ** 1.1, 1200, 16000); tail = tail.connect(f); }
    tail = tail.connect(g); if (pan) { pan.pan.value = p.pan; tail = tail.connect(pan); } tail.connect(fx);
    function stop(s = 0.4) { if (v.ending) return; v.ending = true; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, s / 4); src.stop(t + s * 1.6); }
    if (loop) { g.gain.value = 0; g.gain.setTargetAtTime(v.now, ctx.currentTime, 0.12); }
    src.onended = () => { voices.delete(v); (pan || g).disconnect(); }; src.start(0, loop ? rand() * buf.duration : 0); voices.add(v); return v;
  }
  // before the first click or key the browser lets nothing be heard; sounds from then must not all come at once later
  const awake = () => ctx.state === 'running' || performance.now() - asked < 400;
  function play(name, { at, volume = 1, pitch = 1, kind } = {}) {
    const d = S[name]; if (gone || !d || !d.n || !awake() || (name === 'slapbig' && files.has('overkill'))) return; const t = ctx.currentTime, l = last[name] || (last[name] = { t: [], i: -1 }); l.t = l.t.filter(x => t - x < 0.09); if (l.t.length >= (d.top || 3)) return;
    if (d.kinds && !d.kinds[kind]) kind = 'grass'; let i = Math.floor(rand() * d.n); if (d.n > 1 && i === l.i) i = (i + 1) % d.n; l.i = i; const vary = d.vary ?? 0.03;
    if (voice(get(...jobOf(name, i, d.kinds ? kind : null)), { at, gain: volume * mix(rand, 0.9, 1.06), rate: pitch * (1 + mix(rand, -vary, vary)), far: d.far || 1, rank: d.rank ?? 1, name })) l.t.push(t);
  }
  // loops: 'ghost', 'bubble', 'balloon'
  function loop(name, { at, volume = 1 } = {}) {
    const d = S[name]; if (gone || !d || !d.loop) return { stop() {}, move() {} }; let on = true, timer = 0;
    const own = () => name === 'ghost' && files.get(name), moans = name === 'ghost' ? G(volume) : null, again = [];
    let v = own() ? null : voice(get(...jobOf(name, 0, null, true)), { at, gain: volume, far: d.far || 1, rank: 5, name, loop: true });
    if (moans) {
      moans.connect(fx); const next = () => {
        if (!on || gone) return; const f = own();
        if (ctx.state === 'running') { if (!f) moan(ctx, moans, ctx.currentTime + 0.05, rand); else { if (v) { v.stop(0.5); v = null; } again.push(voice(f, { gain: volume * mix(rand, 0.85, 1.05), rate: 1 + mix(rand, -0.04, 0.04), rank: 5, name })); if (again.length > 3) again.shift(); } }
        timer = setTimeout(next, mix(rand, 1000, 2000));
      };
      timer = setTimeout(next, own() ? 0 : 500);
    }
    return { move(p) { if (v && v.at) Object.assign(v.at, { x: p.x, y: p.y, z: p.z }); }, stop() { if (!on) return; on = false; clearTimeout(timer); if (v) v.stop(0.5); for (const a of again) if (a) a.stop(0.4); if (moans) { moans.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => moans.disconnect(), 1500); } } };
  }

  // music: always about a second and a half ahead, bar by bar
  let song = null; const hall = {};
  function music(name) {
    if (gone || (song ? song.name : null) === (name || null)) return; if (song) end(song, name === 'win' ? 0.15 : 0.9); song = null; const T = TRACKS[name]; if (!T) return;
    const me = song = { name, at: 0, t: 0, notes: new Set(), g: G(1), in: {}, timer: 0 }; me.g.connect(tune);
    for (const [i, P] of Object.entries(PLAY)) { const g = me.in[i] = G(P.loud), p = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1); if (p.pan) p.pan.value = P.pan; g.connect(p); p.connect(me.g); const w = G(P.wet); p.connect(w); w.connect(hall.in || (hall.in = echo())); }
    const need = new Set(); for (const B of T.bars) { for (const ch of B.ch) ch.forEach((m, k) => { need.add(k ? (T.mute ? `mute|${m - 12}` : `lute|${m}`) : `bass|${m}`); }); for (const [m] of B.mel) if (m) need.add(`lead|${m}`); }
    if (T.bars.some(b => b.P.drums)) for (const i of T.mute ? ['boom', 'tek', 'shake'] : ['dum', 'tek', 'shake']) need.add(`${i}|0`);
    soon([...[...need].flatMap(k => { const [i, m] = k.split('|'); return Array.from({ length: PLAY[i].n || 1 }, (_, n) => noteOf(i, +m, n)); }), () => { if (song === me) { me.t = 0; ahead(me); me.timer = setInterval(() => ahead(me), 250); } }], true);
  }
  function ahead(me) {
    if (gone || ctx.state !== 'running') return; const now = ctx.currentTime; if (me.t < now) me.t = now + 0.08;
    while (me.t < now + 1.6) {
      if (me.at >= TRACKS[me.name].bars.length) { if (TRACKS[me.name].once) { clearInterval(me.timer); return; } me.at = 0; }
      const b = bar(me.name, me.at++, rand); for (const e of b.list) one(me, e, me.t + e.t); me.t += b.len;
    }
  }
  function one(me, e, t) {
    const P = PLAY[e.i], src = ctx.createBufferSource(), g = G(e.v); src.buffer = get(...noteOf(e.i, e.m, Math.floor(rand() * (P.n || 1)))); src.playbackRate.value = 1 + (rand() - 0.5) * (e.m ? 0.0016 : 0.05);
    src.connect(g).connect(me.in[e.i]); src.start(t); if (e.l < 2.2) { g.gain.setValueAtTime(e.v, t + e.l); g.gain.setTargetAtTime(0, t + e.l, 0.13); src.stop(t + e.l + 0.8); } me.notes.add(src); src.onended = () => { me.notes.delete(src); g.disconnect(); };
  }
  function end(me, s) { clearInterval(me.timer); me.g.gain.setTargetAtTime(0, ctx.currentTime, s / 3); setTimeout(() => { for (const n of me.notes) try { n.stop(); } catch (e) {} me.g.disconnect(); for (const g of Object.values(me.in)) g.disconnect(); }, s * 1000 + 300); }
  function echo() { const c = ctx.createConvolver(); c.normalize = false; c.buffer = buffer(hallOf(), ctx.sampleRate); c.connect(tune); return c; }

  return {
    play, loop, music,
    listen(p, f) {
      const l = Math.hypot(f.x, f.z); ear.x = p.x; ear.y = p.y; ear.z = p.z; if (l > 1e-4) { ear.fx = f.x / l; ear.fz = f.z / l; }
      const t = ctx.currentTime; if (gone || t - heard < 0.05) return; heard = t;
      for (const v of voices) if (v.at && !v.ending) { const q = place(v.at, v.far); v.now = v.gain * q.g; v.g.gain.setTargetAtTime(v.now, t, 0.04); if (v.pan) v.pan.pan.setTargetAtTime(q.pan, t, 0.04); }
    },
    set({ sound: a, music: b }) { const t = ctx.currentTime; if (a !== undefined) fx.gain.setTargetAtTime(clamp(+a || 0, 0, 1) ** 1.5, t, 0.03); if (b !== undefined) tune.gain.setTargetAtTime(clamp(+b || 0, 0, 1) ** 1.5, t, 0.08); },
    resume() { asked = performance.now(); if (!gone && ctx.state !== 'running') ctx.resume().catch(() => {}); },
    dispose() { if (gone) return; gone = true; clearTimeout(busy); if (song) clearInterval(song.timer); song = null; todo.length = 0; if (hand) hand.terminate(); voices.clear(); have.clear(); ctx.close().catch(() => {}); },
  };
}
// the way out: effects through the limiter, music beside it (a slap mustn't make it dip), both through the round-off
export function wire(ctx, to) {
  const l = ctx.createDynamicsCompressor(), fx = ctx.createGain(), music = ctx.createGain(), sum = ctx.createGain(), s = ctx.createWaveShaper(), n = 4097, c = new Float32Array(n);
  l.threshold.value = -9; l.knee.value = 8; l.ratio.value = 10; l.attack.value = 0.002; l.release.value = 0.14;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
  s.curve = c; sum.gain.value = 0.25; fx.connect(l).connect(sum); music.connect(sum); sum.connect(s).connect(to); return { fx, music };
}
// the hall the music is in: noise that dies away and gets darker, different left and right
export function hallOf() { const r = rng(11); return [0, 1].map(() => { const n = Math.round(1.9 * R), x = new Float32Array(n), d = Math.round(0.014 * R); let y = 0, z = 0; for (let i = d; i < n; i++) { const s = i / R; y += ((r() * 2 - 1) - y) * (0.09 + 0.34 * Math.exp(-s / 0.35)); z += (y - z) * 0.012; x[i] = (y - z) * Math.exp(-s / 0.36) * 0.075 * Math.min(1, (i - d) / 400); } return x; }); }
// one moan of a ghost: a soft voice whose pitch and vowel wander, with breath in it. Different every time
export function moan(ctx, to, t, r) {
  const len = mix(r, 0.8, 1.7), n = 48, f0 = mix(r, 88, 190), way = [0, 1, 2, 3, 4].map(() => mix(r, -3.2, 3.2)); way[4] = way[3] - mix(r, 1, 5); const at = (w, k) => { const p = Math.min(0.9999, k) * (w.length - 1), i = Math.floor(p), u = p - i, q = u * u * (3 - 2 * u); return w[i] * (1 - q) + w[i + 1] * q; };
  const curve = f => Float32Array.from({ length: n }, (_, i) => f(i / (n - 1))), vib = mix(r, 4, 6), say = [0, 1, 2].map(() => ['u', 'o', 'a', 'o', 'u'][Math.floor(r() * 5)]);
  const o = ctx.createOscillator(), air1 = ctx.createBufferSource(), a = ctx.createGain(), b = ctx.createGain(), e = ctx.createGain(), soft = ctx.createBiquadFilter(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueCurveAtTime(curve(k => f0 * 2 ** ((at(way, k) + Math.sin(k * len * TAU * vib) * 0.25) / 12)), t, len); const nb = ctx.createBuffer(1, NOISE.length, R); nb.copyToChannel(NOISE, 0); air1.buffer = nb; air1.loop = true; a.gain.value = 0.5; b.gain.value = mix(r, 0.3, 0.7);
  soft.type = 'lowpass'; soft.frequency.value = 1500; soft.Q.value = 0.3; e.gain.setValueCurveAtTime(curve(k => Math.sin(Math.PI * k ** 0.8) ** 1.5 * 0.34), t, len); if (pan.pan) pan.pan.value = mix(r, -0.6, 0.6);
  o.connect(soft); soft.connect(a); air1.connect(b); for (let j = 0; j < 3; j++) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueCurveAtTime(curve(k => at(say.map(v => VOWEL[v][j]), k)), t, len); g.gain.value = [1, 0.6, 0.18][j]; a.connect(f); b.connect(f); f.connect(g).connect(e); }
  e.connect(pan).connect(to); o.start(t); air1.start(t, r()); o.stop(t + len); air1.stop(t + len); o.onended = () => pan.disconnect(); return len;
}
