// Overcontrol RNG: The Crawler, the raid boss of the Pit: an old sand worm as thick as a house, in armour that opens and
// closes like roof tiles when it bends. The game keeps its health in the lobby's Realtime Database, so everyone fights
// the same worm; this file builds it, moves it and lets it fight. Each player's own screen makes it attack that player.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLow } from './card.js';
import { U, fastShadow, rng, rgb, blend, shade } from './kit.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, { sin, cos, min, max, abs, PI, hypot } = Math;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const calm = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- its colours ----------------
const PLATE = ['#b57140', '#a26236', '#c4854c', '#ad6a40'], UMBER = '#6b3d27', EDGE = '#e8bf80', SKIN = '#84523a', BELLY = '#ecce98', CREASE = '#b07a4a', BONE = '#f3e6c6', ROOT = '#b8925f';
const GLOW = { deep: '#0f4f52', dark: '#166f6d', mid: '#22a094', light: '#56dccb' };   // its one bright colour: the mouth, the eyes, between the plates
const SAND = ['#e2c288', '#d3ad6d', '#b98a54', '#98693d'];

// ---------------- the bones ----------------
const RINGS = 24, GAP = 2.3, NECK = 1.6, BIG = 1.16;   // rings of the body, how far apart, how far the first one is behind the head, how big the head is
const RAD = Array.from({ length: RINGS }, (_, i) => i < 14 ? 2.95 + 1.05 * sin(min(1, i / 9) * PI / 2) : lerp(3.85, 1, ((i - 13) / 10) ** 0.9));
let bones = 0; const bone = (n = 1) => { const b = bones; bones += n; return b; };
const B = { ring: bone(RINGS), head: bone(), jaw: bone(8), eye: bone(6), lid: bone(6), tongue: bone(4), feel: bone(12), sail: bone(), mound: bone(), crack: bone(), slab: bone(10), clod: bone(14), ball: bone(3), hump: bone(3), hole: bone(2) };
// where things sit on the head: the eyes (which side, angle from the top, distance out, forward, size) and the feelers
const EYES = [[1, 0.98, 3.58, 4.62, 0.92], [1, 1.36, 3.86, 3.55, 0.58], [1, 0.62, 3.8, 4.35, 0.46], [-1, 0.98, 3.58, 4.62, 0.92], [-1, 1.36, 3.86, 3.55, 0.58], [-1, 0.62, 3.8, 4.35, 0.46]];
const FEEL = [[1, 2.22, 1.7], [-1, 2.22, 1.7], [1, 2.62, 1.15], [-1, 2.62, 1.15]];   // side, angle, length of one part
const JAWS = [{ a: 0, L: 6.3, W: 2.05, shut: -0.16, tip: -0.66 }, { a: 1.86, L: 5.5, W: 1.9, shut: -0.14, tip: -0.68 }, { a: -1.86, L: 5.5, W: 1.9, shut: -0.14, tip: -0.68 }, { a: PI, L: 5, W: 1.7, shut: -0.14, tip: -0.62 }], HINGE = [2.72, 5.3], FOLD = 0.5;

// ---------------- building it ----------------
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// Every corner belongs to one bone and is written down where it sits next to that bone. So the worm, its crater and all
// it throws are one mesh: one draw call, and one small picture of numbers to send each frame.
// A corner is [x, y, z, bone, shade (1: open air), glow, lift (how far it moves out when the plates open), sand (how much settles on it)].
class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.b = []; this.i = []; this.r = rng(4711); }
  corner(v, n, c, k) {
    this.p.push(v[0], v[1], v[2]); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.b.push(v[3], 0, 0, 0);
    this.c.push(min(255, c[0] * k), min(255, c[1] * k), min(255, c[2] * k), 255); this.f.push((v[5] || 0) * 255, (v[4] ?? 1) * 255, (v[6] || 0) * 255, (v[7] ?? 1) * 255);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d, col, j = 0.05) {
    const same = a[3] === b[3] && b[3] === c[3] && c[3] === d[3], n = same ? unit(cross(add(c, a, -1), add(d, b, -1))) : unit([a[0] + c[0], a[1] + c[1], 0.001]), k = 1 + (this.r() - 0.5) * 2 * j; col = rgb(col);
    const near = (p, q) => p[3] === q[3] && abs(p[0] - q[0]) + abs(p[1] - q[1]) + abs(p[2] - q[2]) < 1e-4;
    const A = this.corner(a, n, col, k), B2 = this.corner(b, n, col, k), C = this.corner(c, n, col, k); this.i.push(A, B2, C);
    if (!near(c, d)) this.i.push(A, C, this.corner(d, n, col, k));
  }
  // rows of corners, joined up. col: a colour, or (row, column) => colour. loop: the last column meets the first.
  loft(rows, col, o = {}) {
    for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1], n = a.length; for (let j = 0; j < (o.loop ? n : n - 1); j++) { const k = (j + 1) % n, c = typeof col === 'function' ? col(i, j) : col; if (c) this.quad(a[j], a[k], b[k], b[j], c, o.j); } }
    return this;
  }
  fan(ring, col, j) { for (let i = 1; i < ring.length - 1; i += 2) this.quad(ring[0], ring[i], ring[i + 1], ring[min(i + 2, ring.length - 1)], col, j); return this; }
  circle(b, n, r, z, o = {}) { return Array.from({ length: n }, (_, i) => { const a = (i + (o.turn || 0)) / n * TAU, q = typeof r === 'function' ? r(a, i) : r; return [sin(a) * q, cos(a) * q, typeof z === 'function' ? z(a, i) : z, b, o.ao ?? 1, o.glow || 0, o.lift || 0, o.sand ?? 1]; }); }
  // horns, teeth, spines, poles: round, through the points P, as thick as R says at each (0: a sharp end)
  horn(b, P, R, n, c0, c1, o = {}) {
    let s = o.side || [1, 0, 0]; const m = P.length, rows = [];
    for (let i = 0; i < m; i++) {
      const u = unit(add(P[min(m - 1, i + 1)], P[max(0, i - 1)], -1)); s = unit(add(s, u, -dot(s, u))); const w = cross(u, s);
      rows.push(Array.from({ length: n }, (_, j) => { const t = (j + (o.turn ?? 0.5)) / n * TAU, c = cos(t) * R[i] * (o.wide ?? 1), d = sin(t) * R[i] * (o.deep ?? 1); return [P[i][0] + s[0] * c + w[0] * d, P[i][1] + s[1] * c + w[1] * d, P[i][2] + s[2] * c + w[2] * d, b, i ? 1 : o.ao ?? 0.55, o.glow || 0, o.lift || 0, o.sand ?? 0.5]; }));
    }
    this.loft(rows, i => blend(c0, c1, m > 2 ? min(1, i / (m - 2)) : 0.5), { loop: true, j: o.j ?? 0.06 });
    if (o.cap) this.fan(rows[m - 1], o.cap); return this;
  }
  // a soft limb over several bones: a ring of corners on each, and a tip on the last one
  limb(first, R, len, n, cols, o = {}) {
    const rows = R.map((r, i) => this.circle(first + i, n, r, 0, { ao: i ? 1 : 0.6, glow: o.glow, sand: 0 })); rows.push(this.circle(first + R.length - 1, n, o.end ?? 0, len, { glow: o.glow, sand: 0 }));
    return this.loft(rows, i => blend(cols[0], cols[1], i / (rows.length - 2 || 1)), { loop: true, j: 0.04 });
  }
  // A plate of armour, bent round the z axis: thick, with a ridge along its middle and a worn, paler edge. a: where its
  // middle is (0: the back). rows, front to rear: z, r (how far out), w (half its width, an angle), k (the ridge),
  // tip (how much further back its middle reaches), lift, ao.
  shell(b, a, rows, o) {
    const cols = [-1, -0.7, 0, 0.7, 1], t = o.t || 0.36, c = rgb(o.c), edge = rgb(o.edge || EDGE), top = [], low = [], n = rows.length, bv = o.bevel ?? 0.18, dark = shade(c, 0.6);
    for (const q of rows) for (const under of [0, 1]) (under ? low : top).push(cols.map((u, j) => {
      const th = a + u * q.w * (under ? 0.96 : 1), r = q.r + (j === 2 ? q.k || 0 : j % 4 ? (q.k || 0) * 0.2 : -bv) - (under ? t : 0), cut = o.cut && u * o.cut > 0.5 ? (abs(u) - 0.5) * 2 * max(0, -q.z) * 0.9 : 0;
      return [sin(th) * r, cos(th) * r, q.z - (j === 2 ? q.tip || 0 : j % 4 ? (q.tip || 0) * 0.35 : 0) + cut, b, (q.ao ?? 1) * (under ? 0.5 : 1), 0, q.lift || 0, under ? 0 : 1];
    }));
    this.loft(top, (i, j) => i === n - 2 ? blend(c, edge, 0.85) : j === 0 || j === 3 ? blend(c, edge, 0.4) : blend(c, edge, i * 0.07), { j: 0.045 });
    for (const j of [0, 4]) this.loft([top.map(r => r[j]), low.map(r => r[j])], shade(blend(c, edge, 0.35), 0.8), { j: 0.03 });
    this.loft([top[n - 1], low[n - 1]], shade(blend(c, edge, 0.6), 0.85), { j: 0.03 }); if (o.front) this.loft([top[0], low[0]], dark);
    this.loft(low.slice(o.under ?? n - 2), dark, { j: 0.03 });
    return top;
  }
  // A broken piece of the hard sand: an uneven outline, a pale top and darker layers below. m: how it lies.
  rock(b, m, w, h, d, o = {}) {
    const n = o.n || 7, r = this.r, out = Array.from({ length: n }, (_, i) => { const a = (i + r() * 0.7) / n * TAU, k = 0.78 + r() * 0.44; return [cos(a) * w / 2 * k, sin(a) * d / 2 * k, (r() - 0.5) * h * 0.22]; }), v = new V3(), c = o.c || SAND;
    const row = (y, k, ao, rough = 0) => out.map(([x, z, e]) => { v.set(x * k, y + e * rough, z * k).applyMatrix4(m); return [v.x, v.y, v.z, b, ao, 0, 0, o.sand ?? 1]; });
    const R = [row(h / 2, 0.95, 1, 1), row(h * 0.2, 1, 1, 0.6), row(h * 0.16, 0.9, 0.75, 0.6), row(-h * 0.14, 0.95, 0.95), row(-h * 0.18, 0.84, 0.7), row(-h / 2, 0.66, 0.7)];
    this.fan(R[0], c[0], 0.03); this.loft(R, i => [blend(c[0], c[1], 0.7), c[3], c[2], c[3], blend(c[2], c[3], 0.6)][i], { loop: true, j: 0.07 }); this.fan(R[5], c[3]); return this;
  }
  // a long mark across a plate, from [row, column] p to q
  slash(top, p, q, w, col) {
    const at = (r, c) => { const i = min(top.length - 2, Math.floor(r)), j = min(3, Math.floor(c)), f = r - i, g = c - j, A = top[i][j], B2 = top[i][j + 1], C = top[i + 1][j], E = top[i + 1][j + 1]; return A.map((_, k) => k === 3 ? A[3] : lerp(lerp(A[k], B2[k], g), lerp(C[k], E[k], g), f)); };
    const P = Array.from({ length: 7 }, (_, i) => at(lerp(p[0], q[0], i / 6), lerp(p[1], q[1], i / 6))), d = unit(add(P[6], P[0], -1));
    return this.loft(P.map((v, i) => { const o = unit([v[0], v[1], 0]), s = unit(cross(o, d)), k = w * sin((i + 0.12) / 6.24 * PI), e = add(v, o, 0.05), rest = v.slice(3); return [[...add(e, s, k), ...rest], [...add(v, o, 0.1), ...rest], [...add(e, s, -k), ...rest]]; }), col, { j: 0.03 });
  }
  mesh() {
    const g = new THREE.BufferGeometry(), A = (T, a, n, norm) => new THREE.BufferAttribute(new T(a), n, norm);
    g.setAttribute('position', A(Float32Array, this.p, 3)); g.setAttribute('normal', A(Int8Array, this.n, 4, true)); g.setAttribute('color', A(Uint8Array, this.c, 4, true)); g.setAttribute('fx', A(Uint8Array, this.f, 4, true)); g.setAttribute('bone', A(Uint8Array, this.b, 4)); g.setIndex(A(Uint32Array, this.i, 1));
    return g;
  }
}
// old marks on its plates: ring|plate: from [row, column] to [row, column], how wide
const MARKS = { '2|1': [[[0.5, 0.8], [2.1, 2.6], 0.1], [[0.4, 1.5], [1.9, 3.1], 0.08]], '4|-1': [[[0.6, 3.2], [2.2, 1.1], 0.1]], '6|1': [[[0.7, 0.9], [2.3, 2.2], 0.09], [[0.5, 1.6], [2.2, 2.9], 0.11], [[0.6, 2.4], [1.7, 3.3], 0.07]], '8|-1': [[[0.5, 1], [2, 2.8], 0.1]], '10|0': [[[0.6, 3], [2.2, 1.4], 0.11]], '1|0': [[[0.7, 0.8], [2.1, 1.9], 0.1]] };
const CUTS = { '0|1': [[[0.12, 2.75], [0.95, 1.2], 0.11, '#e8bd96'], [[0.05, 3.3], [0.9, 1.9], 0.14, '#e8bd96'], [[0.3, 3.5], [0.9, 2.6], 0.09, '#e8bd96']], '0|3': [[[0.06, 1.55], [0.5, 1.2], 0.13, '#3f2419'], [[0.06, 2.45], [0.5, 2.8], 0.13, '#3f2419']], '1|1': [[[0.1, 0.8], [0.85, 2.3], 0.1, '#e8bd96']], '2|1': [[[0.1, 2.9], [0.9, 1.6], 0.09, '#e8bd96']] };   // claw marks and nostrils on its jaws: jaw|plate (not plate 2: it bends in the middle)
const deg = PI / 180, place = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(1, 1, 1));
// A point on a ring: a is the angle from the back, r how far out, z along it.
const round = (a, r, z) => [sin(a) * r, cos(a) * r, z];

function buildBody(S) {
  const under = [], broken = { '3|1': 1, '6|-2': -1, '9|0': 1, '1|2': -1, '11|-1': -1, '15|1': 1 }, gone = new Set(['5|2', '10|-2', '13|1']);
  for (let i = 0; i < RINGS; i++) {
    const b = B.ring + i, R = RAD[i], g = clamp(R / 3.4, 0.45, 1), r = S.r, n = 14;
    // the skin under the armour, and the soft joint to the next ring, where its colour shows
    const from = S.i.length;
    S.loft([S.circle(b, n, R * 0.92, 0.95, { ao: 0.7, sand: 0 }), S.circle(b, n, R * 0.92, -0.85, { ao: 0.7, sand: 0 })], SKIN, { loop: true });
    if (i < RINGS - 1) S.loft([S.circle(b, n, R * 0.92, -0.85, { ao: 0.9, glow: 0.75, sand: 0 }), S.circle(b + 1, n, RAD[i + 1] * 0.92, 0.95, { ao: 0.9, glow: 0.75, sand: 0 })], (_, j) => abs((j + 0.5) / n - 0.5) < 0.17 ? GLOW.dark : GLOW.mid, { loop: true, j: 0.12 });
    under.push(...S.i.splice(from));
    // two soft ribs across the belly
    for (const zc of [0.56, -0.6]) S.loft([[0.62, -0.1, 0.55], [0.4, 0.2, 0.95], [0.02, 0.36, 1], [-0.36, 0.24, 1], [-0.6, -0.08, 0.6]].map(([dz, h, ao]) => Array.from({ length: 7 }, (_, j) => { const u = j / 6 * 2 - 1; return [...round(PI + u * 1.2, R * 0.95 + h * g * (1 - u * u * 0.35), zc + dz + u * u * 0.22), b, ao * (1 - abs(u) * 0.2), 0, 0, 0.3]; })), (q, j) => blend(blend(BELLY, CREASE, [0.75, 0.08, 0, 0.55][q]), SKIN, abs(j - 2.5) * 0.12), { j: 0.03 });
    // the armour: one plate over the spine and two on each side, each lying over the one below it and the ring behind it
    for (const k of [2, -2, 1, -1, 0]) {
      const id = i + '|' + k; if (gone.has(id)) { scar(S, b, k * 47 * deg, R * 0.92 + 0.03); continue; }
      const h = (k ? abs(k) > 1 ? 0 : 0.13 : 0.28) * g, w = 0.44 * (0.95 + r() * 0.1), s = g * (0.94 + r() * 0.12), z = (r() - 0.5) * 0.12, c = shade(blend(PLATE[(i * 3 + abs(k) * 2 + (k < 0 ? 1 : 0)) % 4], UMBER, i % 4 === 1 && abs(k) < 2 ? 0.62 : abs(k) * 0.08), 0.96 + r() * 0.1);
      const top = S.shell(b, k * 47 * deg, [{ z: 1.28, r: R + 0.02 + h, w: w * 0.9, k: 0.08 * s, ao: 0.5 }, { z: 0.15 + z, r: R + 0.3 * s + h, w, k: 0.26 * s, ao: 0.85, lift: 0.3 }, { z: -1.12 + z, r: R + 0.6 * s + h, w: w * 0.98, k: 0.36 * s, tip: 0.35, lift: 0.8 }, { z: -1.48 + z, r: R + 0.56 * s + h, w: w * 0.78, k: 0.28 * s, tip: 0.55, lift: 1 }], { c, t: 0.38 * s, cut: broken[id] });
      if (MARKS[id]) for (const [p, q, w] of MARKS[id]) S.slash(top, p, q, w, '#d8a878');
    }
    // spines: a row along the back, smaller ones beside it, and barbs on the sides
    const big = i < 17 ? lerp(5.8, 1.5, (i / 16) ** 0.8) : 1.1;
    if (i !== 7) spine(S, b, 0, R + 0.5 * g, big * (0.92 + r() * 0.16), 0.46 * g + big * 0.12);
    else stump(S, b, 0, R + 0.7);
    for (const s of [-1, 1]) { if (i < 13 && i % 3 !== 2) spine(S, b, s * (47 + r() * 4) * deg, R + 0.35 * g, big * 0.52, 0.42 * g); if (i % 2 === 0) spine(S, b, s * 100 * deg, R + 0.05, (i < 14 ? 1.75 : 1.2) * g * (0.85 + r() * 0.3), 0.42 * g, 0.5); }
  }
  S.i.push(...under);
  // the end of the tail: a heavy knob with four spikes
  const t = B.ring + RINGS - 1; S.loft([S.circle(t, 8, 0.95, -1), S.circle(t, 8, 1.35, -1.9), S.circle(t, 8, 1.2, -2.9), S.circle(t, 8, 0.4, -3.7)], i => [PLATE[0], PLATE[2], PLATE[1]][i], { loop: true });
  for (const [a, l] of [[0, 2.2], [1.5, 1.9], [-1.5, 1.9], [PI, 1.3]]) S.horn(t, [round(a, 0.9, -2.2), round(a, 0.9 + l * 0.6, -2.7), round(a, 0.9 + l, -3.7)], [0.42, 0.26, 0], 5, ROOT, BONE);
  S.horn(t, [[0, 0, -3.4], [0, 0.1, -4.5], [0, 0.5, -5.6]], [0.42, 0.26, 0], 5, ROOT, BONE);
}
// A spine leaning back over the next ring. h: how tall, w: how thick at its foot, low: how far it leans back.
function spine(S, b, a, r, h, w, low = 0.42) {
  const side = [cos(a), -sin(a), 0]; S.horn(b, [round(a, r - 0.2, 0), round(a, r + h * 0.52, -0.1 - h * low * 0.3), round(a, r + h, -0.25 - h * low * 1.1)], [w, w * 0.62, 0], 5, ROOT, BONE, { side, wide: 0.62, deep: 1.25 });
}
function stump(S, b, a, r) { S.horn(b, [round(a, r - 0.1, 0.1), round(a, r + 0.8, -0.2), round(a + 0.03, r + 1.05, -0.5)], [0.6, 0.46, 0.34], 6, ROOT, BONE, { side: [cos(a), -sin(a), 0], wide: 0.7, deep: 1.2, cap: '#c9ab78' }); }
// where a plate is missing: healed skin with pale lines across it
function scar(S, b, a, r) {
  S.loft([1.1, 0.2, -0.7, -1.3].map((z, i) => [-0.4, -0.15, 0.15, 0.4].map((u, j) => [...round(a + u, r + (i % 3 && j % 3 ? 0.16 : 0.02), z), b, 0.85, 0, 0, 0.2])), '#9a5f48', { j: 0.08 });
  for (const [z, u] of [[0.7, -0.1], [0.1, 0.08], [-0.6, -0.04]]) S.loft([[...round(a + u - 0.3, r + 0.1, z + 0.12), b], [...round(a + u, r + 0.26, z - 0.1), b], [...round(a + u + 0.3, r + 0.1, z), b]].map(p => [p, [p[0], p[1], p[2] - 0.13, b]]), '#d9a184');
}

function buildHead(S, low) {
  const b = B.head, C = (r, z, o) => S.circle(b, 14, r, z, o);
  // the skull, and the way down the throat: rings of muscle, darker and darker, with teeth all the way
  S.loft([C(2.7, -1.6, { ao: 0.5 }), C(3.05, 0.4, { ao: 0.7 }), C(3.45, 2.6), C(3.36, 4.4), C(3.2, 5.2), C(2.98, 5.62), C(2.62, 5.5), C(2.5, 4.9, { ao: 0.6 })], i => [SKIN, SKIN, '#8a5539', '#97603f', '#7a4a38', '#4c5a50', GLOW.deep][i], { loop: true });
  const T = [[2.5, 4.9, 0.5, GLOW.dark], [2.42, 4, 0.5, '#136061'], [2.02, 3.55, 0.42, '#13605f'], [2, 2.7, 0.42, '#115356'], [1.62, 2.25, 0.34, '#115254'], [1.58, 1.3, 0.3, '#0e3f43'], [1.15, 0.85, 0.24, GLOW.deep], [1.05, -0.3, 0.16, '#0c3136'], [0.3, -1.6, 0.08, '#0c3136']];
  S.loft(T.map(([r, z, g], q) => C((a, i) => r * (i % 2 ? 0.95 : 1.03), a => z + sin(a * 3 + q * 1.3) * 0.13 * (q ? 1 : 0), { glow: g, ao: 0.4 + g, sand: 0 })), i => T[i][3], { loop: true, j: 0.09 });
  if (!low) for (const [r, z, n, l] of [[2.36, 3.85, 11, 0.95], [1.95, 2.55, 9, 0.8], [1.5, 1.2, 7, 0.62]]) for (let i = 0; i < n; i++) tooth(S, b, round((i + 0.3) / n * TAU, r, z), round((i + 0.3) / n * TAU, -1, 0), [0, 0, 1], l * (0.85 + S.r() * 0.3), 0.2);
  // underneath it is soft, with ribs like the belly
  for (const z of [4.2, 3.1, 2, 0.9, -0.2]) S.loft([[0.55, 0], [0.26, 0.24], [-0.26, 0.24], [-0.55, 0]].map(([dz, h], q) => Array.from({ length: 7 }, (_, j) => { const u = j / 6 * 2 - 1; return [...round(PI + u * 0.72, lerp(3.02, 3.42, clamp((4.6 - z) / 2.2)) - max(0, 2.2 - z) * 0.3 + h, z + dz), b, q % 3 ? 1 : 0.6, 0, 0, 0.3]; })), (q, j) => blend(q === 1 ? BELLY : CREASE, SKIN, abs(j - 2.5) * 0.07), { j: 0.03 });
  // armour: a shield from the snout over the crown, cheeks, and a heavy brow over each group of eyes
  S.shell(b, 0, [{ z: 5.5, r: 3.02, w: 0.42, k: 0.3 }, { z: 4.3, r: 3.62, w: 0.4, k: 0.5 }, { z: 2.9, r: 3.95, w: 0.38, k: 0.6, tip: 0.2 }, { z: 2.5, r: 3.9, w: 0.32, k: 0.5, tip: 0.35 }], { c: PLATE[2], t: 0.5, front: true });
  S.shell(b, 0, [{ z: 3.3, r: 3.55, w: 0.62, k: 0.35, ao: 0.6 }, { z: 1.7, r: 4.05, w: 0.66, k: 0.5 }, { z: 0.2, r: 4.2, w: 0.6, k: 0.5, tip: 0.3 }, { z: -0.2, r: 4.1, w: 0.48, k: 0.4, tip: 0.5 }], { c: PLATE[0], t: 0.45 });
  for (const s of [-1, 1]) {
    S.shell(b, s * 1.72, [{ z: 5.2, r: 3, w: 0.36, k: 0.2 }, { z: 3.7, r: 3.62, w: 0.42, k: 0.4 }, { z: 2.4, r: 3.95, w: 0.4, k: 0.45, tip: 0.2 }, { z: 2, r: 3.85, w: 0.3, k: 0.35, tip: 0.35 }], { c: PLATE[1], t: 0.45, front: true });
    const cheek = S.shell(b, s * 1.62, [{ z: 2.7, r: 3.5, w: 0.52, k: 0.25, ao: 0.6 }, { z: 1.2, r: 3.95, w: 0.56, k: 0.4 }, { z: -0.1, r: 4.05, w: 0.5, k: 0.4, tip: 0.25 }, { z: -0.5, r: 3.95, w: 0.38, k: 0.3, tip: 0.4 }], { c: PLATE[3], t: 0.42 }); if (s < 0) for (const [p, q, w] of [[[0.3, 0.7], [2.3, 1.9], 0.13], [[0.25, 1.4], [2.4, 2.7], 0.16], [[0.3, 2.2], [2, 3.4], 0.12]]) S.slash(cheek, p, q, w, '#e2ab8c');
    // the brow: from behind the eyes forward, ending in a point over them
    const br = (a, r, z) => round(s * a, r, z), rows = [[0.95, 3.85, 1.3, 0.3], [0.94, 4.35, 2.8, 0.7], [0.9, 4.5, 4.3, 0.66], [0.84, 4.4, 5.4, 0.4], [0.74, 4.1, 6.5, 0]];
    S.horn(b, rows.map(q => br(q[0], q[1], q[2])), rows.map(q => q[3]), 4, PLATE[1], EDGE, { side: [cos(0.9), -s * sin(0.9), 0], wide: 1.5, deep: 0.72, sand: 1, turn: 0 });
  }
  // the eyes sit in dark hollows
  for (const [s, a, r, z, q] of EYES) { const m = eyeSeat(s, a, r, z), v = new V3(), ring = (k, f, ao) => Array.from({ length: 8 }, (_, i) => { const t = i / 8 * TAU; v.set(cos(t) * q * k, sin(t) * q * k, f).applyMatrix4(m); return [v.x, v.y, v.z, b, ao, 0, 0, 0]; }); S.loft([ring(1.62, -q * 0.7, 0.8), ring(1.28, q * 0.28, 1), ring(0.96, q * 0.05, 0.4)], (i) => i ? '#4a2c22' : '#8f5a3d', { loop: true }); }
  // a crown of horns, one of them broken off long ago
  const horn = (a, r, l, w, out, cut) => { const P = [round(a, r - 0.5, 1), round(a, r + l * 0.3 * out, -0.5 - l * 0.1), round(a, r + l * 0.52 * out, -0.7 - l * 0.45), round(a * 0.97, r + l * 0.56 * out, -0.8 - l * 0.95)], R = [w, w * 0.8, w * 0.5, 0], o = { side: [cos(a), -sin(a), 0] }; if (cut) { P.length = 3; R.length = 3; R[2] = w * 0.62; o.cap = '#d9b98a'; } S.horn(b, P, R, 6, ROOT, BONE, o); };
  horn(0.33, 4.1, 5.6, 0.72, 1); horn(-0.33, 4.1, 5.9, 0.72, 1); horn(0.98, 4, 4.6, 0.62, 1.05, true); horn(-0.98, 4, 4.4, 0.62, 1.05); horn(1.62, 3.9, 2.9, 0.5, 1.2); horn(-1.62, 3.9, 2.9, 0.5, 1.2);
  // the frill round its neck: plates with skin between them, which it spreads when it is angry
  const F = [-1.95, -1.3, -0.65, 0, 0.65, 1.3, 1.95], fr = [];
  F.forEach((a, i) => { const l = 1 - abs(i - 3) * 0.07; S.shell(b, a, [{ z: 0.9, r: 3.5, w: 0.27, k: 0.15, ao: 0.5 }, { z: -0.7, r: 3.95, w: 0.29, k: 0.3, lift: 0.28 }, { z: -2.3 * l, r: 4.45, w: 0.24, k: 0.35, tip: 0.3, lift: 0.75 }, { z: -2.8 * l, r: 4.5, w: 0.1, k: 0.25, tip: 0.6, lift: 1 }], { c: PLATE[(i * 2 + 1) % 4], t: 0.34, under: 1 }); for (const s of [-1, 1]) fr.push([[a + s * 0.24, 0.6, 3.4, 0], [a + s * 0.25, -0.7, 3.72, 0.28], [a + s * 0.2, -2.1 * l, 4.2, 0.72]].map(([q, z, r, lift]) => [...round(q, r, z), b, 0.8, 0.45, lift, 0])); });
  for (let i = 1; i < fr.length - 1; i += 2) S.loft([fr[i], fr[i + 1]], (_, j) => j ? GLOW.mid : GLOW.dark, { j: 0.08 });
}
const eyeSeat = (s, a, r, z) => { const m = new THREE.Matrix4(), f = new V3(sin(a) * s * 0.62, cos(a) * 0.62, 0.86).normalize(), x = new V3(0, 1, 0).cross(f).normalize(), y = f.clone().cross(x), p = round(a * s, r, z); return m.makeBasis(x, y, f).setPosition(p[0], p[1], p[2]); };
// a tooth at p, pointing along d and bending towards e
function tooth(S, b, p, d, e, l, w, c = BONE) { const u = unit(d), q = add(p, u, l * 0.55), t = add(add(p, u, l), e, l * 0.35); S.horn(b, [add(p, u, -0.12), q, t], [w, w * 0.66, 0], 4, '#cfae7c', c, { ao: 0.7, sand: 0, j: 0.03 }); }

function buildJaws(S, low) {
  JAWS.forEach((J, k) => {
    const st = [-0.07, 0.26, FOLD, 0.76, 1], wide = [0.96, 1.04, 0.94, 0.6, 0.12], high = [0.3, 0.85, 0.9, 0.62, 0.2], edge = [0, 0.14, 0.16, 0.06, 0], b = i => B.jaw + k * 2 + (i > 2 ? 1 : 0), z = i => (st[i] - (i > 2 ? FOLD : 0)) * J.L, big = k ? 1 : 1.25;
    // outside: plates that run up over the next one towards its point
    for (let i = 0; i < 4; i++) {
      const row = (q, up) => [-1, -0.62, 0, 0.62, 1].map((u, j) => [u * wide[q] * J.W, (j % 4 ? lerp(edge[q], high[q] * big, j === 2 ? 1.18 : 0.74) : edge[q]) + up, z(q), b(q), up ? 1 : 0.75, 0, 0, 1]), end = row(i + 1, 0.2 * (1 - i * 0.2)), lip = row(i + 1, -0.04).map(p => { p[4] = 0.5; return p; });
      const top = [row(i, 0), end], c = blend(PLATE[(i + k) % 4], UMBER, i % 2 ? 0 : 0.5); S.loft(top, (_, j) => blend(c, EDGE, (j % 3 ? 0.04 : 0.26) + (i === 3 ? 0.35 : 0)), { j: 0.05 }); S.loft([end, lip], blend(c, EDGE, 0.8));
      for (const [p, q, w, col] of CUTS[k + '|' + i] || []) S.slash(top, p, q, w, col);
    }
    for (const [s, h] of k ? [[0.2, 0.5], [0.42, 0.45]] : [[0.1, 0.75], [0.22, 0.7], [0.35, 0.62], [0.58, 0.5], [0.7, 0.4]]) { let i = 0; while (i < 3 && s > st[i + 1]) i++; const t = (s - st[i]) / (st[i + 1] - st[i]), y = q => edge[q] + (high[q] * big - edge[q]) * 1.18, f = i > 2 ? FOLD : 0, Y = lerp(y(i), y(i + 1) + 0.2 * (1 - i * 0.2), t); S.horn(b(i), [[0, Y - 0.12, (s - f) * J.L + 0.1], [0, Y + h * 0.55, (s - f) * J.L - 0.1], [0, Y + h, (s - f) * J.L - 0.42]], [0.3, 0.19, 0], 5, ROOT, BONE, { wide: 0.7, deep: 1.3 }); }
    // inside: the gums along both edges, and a hollow of bright flesh
    const inn = i => [-1, -0.8, -0.36, 0, 0.36, 0.8, 1].map((u, j) => [u * wide[i] * J.W, [edge[i], edge[i] - 0.3, high[i] * 0.3, high[i] * 0.42 * (i ? 1 : 0.4) - 0.1, high[i] * 0.3, edge[i] - 0.3, edge[i]][j], z(i), b(i), j % 6 ? 0.9 : 0.8, [0, 0.35, 0.6, 0.75, 0.6, 0.35, 0][j] * (1 - i * 0.12), 0, 0]);
    S.loft([0, 1, 2, 3, 4].map(inn), (i, j) => j % 5 === 0 ? '#6d4a40' : j === 1 || j === 4 ? blend(GLOW.deep, GLOW.dark, i / 3) : blend(blend(GLOW.dark, GLOW.mid, i / 3), GLOW.deep, (i + j) % 2 ? 0 : 0.3), { j: 0.06 });
    // teeth: long ones along both edges, every other one leaning out so they lock when it shuts, and small rows inside
    const spot = s => { let i = 0; while (i < 3 && s > st[i + 1]) i++; const t = (s - st[i]) / (st[i + 1] - st[i]), far = s > FOLD; return { b: B.jaw + k * 2 + (far ? 1 : 0), z: (s - (far ? FOLD : 0)) * J.L, w: lerp(wide[i], wide[i + 1], t) * J.W, y: lerp(edge[i], edge[i + 1], t), h: lerp(high[i], high[i + 1], t) }; };
    [0.1, 0.23, 0.36, 0.48, 0.6, 0.72, 0.84].forEach((s, i) => { for (const e of [-1, 1]) { const q = spot(s), l = [0.8, 1.15, 0.95, 1.35, 1.05, 0.9, 0.7][i] * (0.9 + S.r() * 0.2) * (k ? 1 : 1.12), out = (i + (e > 0 ? 1 : 0)) % 2; if (k === 1 && i === 2 && e > 0) continue; tooth(S, q.b, [e * q.w * 0.93, q.y - 0.12, q.z], [e * (out ? 0.75 : -0.12), -1, 0.12], [0, 0, -0.5], l * (out ? 0.9 : 1), 0.23); } });
    if (!low) [0.2, 0.38, 0.55, 0.7].forEach((s, i) => { for (const e of [-1, 1]) { const q = spot(s); tooth(S, q.b, [e * q.w * 0.42, q.h * 0.3, q.z], [e * -0.1, -1, -0.35], [0, 0, -1], 0.62 - i * 0.07, 0.17); } });
    // the point: a hook on top, smaller ones on the others
    const t = B.jaw + k * 2 + 1, zt = J.L * (1 - FOLD), l = k === 0 ? 1.25 : k === 3 ? 0.8 : 1; S.horn(t, [[0, 0.12, zt - 0.7], [0, 0.12, zt + l * 0.3], [0, -0.25 * l, zt + l * 0.75], [0, -0.95 * l, zt + l * 0.85]], [0.42, 0.4, 0.24, 0], 5, '#c79f68', BONE, { ao: 0.9 });
  });
  // the skin at the corners of its mouth, which stretches when the jaws open
  const order = [0, 1, 3, 2], up = (k, s, e) => { const J = JAWS[k], i = s / 0.26 / 2, w = J.W * [1, 1.04, 0.94][s > 0.3 ? 2 : s > 0.1 ? 1 : 0]; return [e * w, 0.02, s * J.L, B.jaw + k * 2, 0.8, 0.3 - i * 0.2, 0, 0]; };
  order.forEach((k, i) => { const n = order[(i + 1) % 4]; S.loft([0, 0.26, 0.42].map(s => [up(k, s, 1), up(n, s, -1)]), q => q ? GLOW.deep : GLOW.dark, { j: 0.05 }); });
  // the tongue, three-pointed
  S.limb(B.tongue, [0.95, 0.8, 0.62, 0.5], 1.2, 7, [GLOW.mid, GLOW.light], { glow: 0.55, end: 0.34 }); for (const [x, l] of [[0, 1.5], [0.7, 1.1], [-0.7, 1.1]]) S.horn(B.tongue + 3, [[x * 0.35, 0, 1], [x * 0.8, 0.1, 1.2 + l * 0.5], [x * 1.1, 0.35, 1.2 + l]], [0.26, 0.17, 0], 5, GLOW.mid, GLOW.light, { glow: 0.6, ao: 1, sand: 0 });
  // feelers under its jaw
  FEEL.forEach(([, , l], i) => S.limb(B.feel + i * 3, i < 2 ? [0.36, 0.27, 0.18] : [0.27, 0.2, 0.13], l, 5, ['#8a5539', BELLY], { end: 0.02 }));
  // eyes that turn on their own, with a slit, and a lid for each
  EYES.forEach(([, , , , q], i) => {
    const e = B.eye + i, ball = [[0, 1], [0.3, 0.95], [0.64, 0.77], [0.92, 0.4], [1, 0], [0.9, -0.4]].map(([r, z], j) => S.circle(e, 9, r * q, z * q, { glow: j < 3 ? 0.8 : 0.25, sand: 0 })); S.loft(ball, j => [GLOW.light, GLOW.light, '#35c4b3', '#155a59', '#0f4244'][j], { loop: true, j: 0.05 });
    S.loft([[0.66, 0.02, 0.8], [0.3, 0.16, 0.99], [-0.3, 0.16, 0.99], [-0.66, 0.02, 0.8]].map(([y, x, z]) => [[-x * q, y * q, z * q, e, 1, 0, 0, 0], [x * q, y * q, z * q, e, 1, 0, 0, 0]]), '#0b2324', { j: 0 });
    const l = B.lid + i, k = q * 1.14; S.loft([0, 40, 80, 118].map(f => Array.from({ length: 7 }, (_, j) => { const t = j / 6 * PI; return [cos(t) * k, sin(t) * cos(f * deg) * k, sin(t) * sin(f * deg) * k, l, 1, 0, 0, 0.6]; })), j => ['#84503a', '#8f5a3d', '#c98f5e'][j], { j: 0.04 });
  });
}
// What the years left in its back: a rusty sword, arrows, a broken mast with some of its sail, and a small cactus.
function buildFinds(S) {
  const on = (i, a, r, z = 0) => { const p = round(a, RAD[i] + r, z); return { b: B.ring + i, p, out: [sin(a), cos(a), 0], side: [cos(a), -sin(a), 0] }; };
  const pole = (q, d, l, R, n, c0, c1, o) => { const u = unit(d); S.horn(q.b, [add(q.p, u, -0.5), add(q.p, u, l * 0.5), add(q.p, u, l)], R, n, c0, c1, { ao: 0.8, sand: 0.2, ...o }); return u; };
  { // the sword
    const q = on(4, -0.5, 0.5, -0.2), u = unit(add(q.out, [0.35, 0.1, -0.45])), s = unit(cross(u, [0, 0, 1])), at = (l, x) => add(add(q.p, u, l), s, x);
    const row = (l, w, t) => { const n = cross(u, s), c = at(l, 0); return [add(c, s, -w), add(c, n, t), add(c, s, w), add(c, n, -t)].map(p => [...p, q.b, 1, 0, 0, 0.2]); };
    S.loft([row(-0.6, 0.34, 0.1), row(1.1, 0.34, 0.1), row(2.3, 0.33, 0.1)], i => ['#a8623c', '#b7794e'][i], { loop: true, j: 0.16 }); S.loft([row(2.3, 0.95, 0.2), row(2.62, 0.95, 0.2)], '#c79a4b', { loop: true }); S.fan(row(2.62, 0.95, 0.2), '#d9b062'); S.fan(row(2.3, 0.95, 0.2), '#8f6a34');
    S.loft([row(2.62, 0.16, 0.16), row(3.6, 0.16, 0.16)], '#6f4732', { loop: true }); S.loft([row(3.6, 0.3, 0.28), row(4, 0.3, 0.28)], '#c79a4b', { loop: true }); S.fan(row(4, 0.3, 0.28), '#d9b062');
  }
  for (const [i, a, z, d, c] of [[2, 1.05, -0.3, [0.2, 0.35, -0.5], '#d8553f'], [3, 0.72, 0.2, [0.1, 0.5, -0.2], '#d8553f'], [6, -1.35, 0, [-0.1, 0.3, -0.6], '#e9e2cf'], [10, 0.62, 0.1, [0.4, 0.2, -0.3], '#e9e2cf']]) {   // arrows
    const q = on(i, a, 0.35, z), u = pole(q, add(q.out, d), 2.6, [0.08, 0.08, 0.08], 4, '#b98a54', '#cfa56d'), s = unit(cross(u, [0, 0, 1])), n = cross(u, s);
    for (const v of [s, n]) S.loft([1.75, 2.05, 2.75].map((l, k) => [add(add(q.p, u, l), v, -[0.06, 0.3, 0.24][k]), add(add(q.p, u, l), v, [0.06, 0.3, 0.24][k])].map(p => [...p, q.b, 1, 0, 0, 0])), c);
  }
  { // the mast: a splintered end, and a spar with rope and a rag of sail that swings (its own bone, see pose)
    const q = on(8, 1.08, 0.2, 0), u = pole(q, add(q.out, [0, 0.1, 0.42]), 7.6, [0.5, 0.45, 0.4], 7, '#8d6040', '#a8784c', { sand: 0.6 }), e = add(q.p, u, 7.6), s = unit(cross(u, [0, 0, 1])), n = cross(u, s);
    for (const [x, y, l] of [[0.22, 0.05, 1.3], [-0.12, 0.2, 0.8], [-0.05, -0.22, 1.05]]) S.horn(q.b, [add(add(e, s, x), n, y), add(add(add(e, s, x * 1.2), n, y), u, l)], [0.2, 0], 4, '#c49a68', '#e2c08c', { ao: 1 });
    for (const l of [2.4, 4.1]) S.loft([-0.16, 0.16].map(d => Array.from({ length: 7 }, (_, j) => { const t = j / 7 * TAU, c = add(q.p, u, l + d); return [...add(add(c, s, cos(t) * 0.52), n, sin(t) * 0.52), q.b]; })), '#5d6066', { loop: true });
    // what is left of the sail hangs from it
    MAST.set(...add(q.p, u, 4.9)); MAST_U.set(...u); const b = B.sail, X = [-2.3, -1.2, -0.1, 1, 2.2];
    S.loft([[0.42, 0.45, 0.42, 0.44, 0.4], [-1.5, -1.7, -1.6, -1.8, -1.3], [-3, -4.3, -3.1, -4.7, -2.4]].map((r, i) => r.map((y, j) => [X[j] * (1 - i * 0.05) + i * 0.08, y, sin(j * 1.9 + i) * 0.2 * i, b, 1, 0, 0, 0])), (i, j) => (i + j) % 2 ? '#efe4ca' : '#dccba6', { j: 0.03 });
    for (const [x, l] of [[-2.45, 5.6], [2.4, 3.6]]) { S.horn(b, [[x, 0.4, 0], [x + 0.1, -l * 0.5, 0.12], [x, -l, 0]], [0.09, 0.09, 0.07], 4, '#c9a873', '#b8925f', { ao: 1 }); S.horn(b, [[x, -l, 0], [x, -l - 0.5, 0]], [0.19, 0.13], 5, '#c9a873', '#b8925f', { ao: 1, cap: '#b8925f' }); }
  }
  { // the cactus
    const q = on(11, -0.42, 0.55, -0.5), G = ['#5b9a56', '#79b56b'], P = l => add(q.p, q.out, l); S.horn(q.b, [P(-0.2), P(1), P(1.75), P(2)], [0.42, 0.46, 0.38, 0.12], 7, G[0], G[1], { ao: 0.7, sand: 0, cap: G[1] });
    for (const [s, l] of [[1, 0.7], [-1, 1.05]]) S.horn(q.b, [P(l), add(P(l + 0.05), q.side, s * 0.62), add(P(l + 0.45), q.side, s * 0.72), add(P(l + 0.85), q.side, s * 0.7)], [0.2, 0.24, 0.23, 0.08], 6, G[0], G[1], { ao: 0.8, sand: 0, cap: G[1] });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, c = P(2), v = add([q.side[0] * cos(a), q.side[1] * cos(a), 0], [0, 0, 1], sin(a)), w = cross(q.out, v); S.quad([...c, q.b], [...add(add(c, v, 0.22), w, 0.13), q.b], [...add(add(c, v, 0.4), q.out, 0.12), q.b], [...add(add(c, v, 0.22), w, -0.13), q.b], '#f58bb0', 0.03); }
  }
}
const MAST = new V3(), MAST_U = new V3();

// ---------------- the ground it broke open, and what it throws ----------------
const SLABS = Array.from({ length: 10 }, (_, i) => { const r = rng(90 + i * 13), a = (i + r() * 0.5) / 10 * TAU; return { a, d: 6.9 + r() * 1.5, tilt: 0.62 + r() * 0.5, w: 3.4 + r() * 2.2, h: 1.25 + r() * 0.7, l: 3.6 + r() * 2.2, up: 0.5 + r() * 0.5, roll: (r() - 0.5) * 0.7 }; });
function buildCrater(S) {
  const b = B.mound, n = 30, wob = (a, k) => 1 + (sin(a * 3 + k) * 0.05 + sin(a * 7 + k * 2) * 0.035), C = (r, y, k, ao = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * wob(a, k); return [sin(a) * q, y * (1 + sin(a * 5 + k * 3) * 0.12), cos(a) * q, b, ao, 0, 0, 1]; });
  S.loft([C(3.6, 0.3, 0, 0.35), C(4.7, 0.5, 0, 0.55), C(5.7, 1.35, 1, 0.8), C(6.5, 1.95, 1), C(7.5, 1.75, 2), C(9.1, 0.95, 2), C(11, 0.35, 3), C(12.8, -0.05, 3)], (i, j) => [SAND[3], SAND[2], SAND[1], '#e8cb94', SAND[0], '#dfbd80', '#dcbb7a'][i], { loop: true, j: 0.025 });
  // cracks running out over the sand, with small pieces lifted beside them
  const c = B.crack, r = rng(5);
  for (let i = 0; i < 11; i++) {
    let a = (i + r() * 0.6) / 11 * TAU, d = 8.5, w = 0.62; const P = [], m = 4 + (i % 3);
    for (let k = 0; k <= m; k++) { P.push([sin(a) * d, cos(a) * d, k === m ? 0.02 : w * (1 - k / (m + 0.6))]); d += 1.7 + r() * 1.5; a += (r() - 0.5) * 0.26; }
    S.loft(P.map(([x, z, q], k) => { const l = hypot(x, z), nx = z / l, nz = -x / l; return [[x + nx * q, 0.19, z + nz * q, c, 1, 0, 0, 0], [x - nx * q, 0.19, z - nz * q, c, 1, 0, 0, 0]]; }), i % 2 ? '#6f4b2c' : '#634226', { j: 0.05 });
    if (i % 2) S.rock(c, place(P[2][0] + 0.8, 0.2, P[2][1] + 0.5, r() * 0.4 - 0.2, r() * 6, r() * 0.4 - 0.2), 1.5 + r(), 0.5, 1.1 + r() * 0.5); if (i % 3 === 0) S.rock(c, place(P[3][0] - 0.9, 0.15, P[3][1], 0.2, r() * 6, 0.1), 1, 0.45, 0.8);
  }
  // slabs of crust pushed up round the hole: each turns on its lower edge as it comes up
  SLABS.forEach((s, i) => { S.rock(B.slab + i, place(0, 0, s.l * 0.34), s.w, s.h, s.l, { n: 5 + i % 3 }); S.rock(B.slab + i, place(s.w * (i % 2 ? 0.56 : -0.56), -0.2, s.l * 0.12, 0.25, i, i % 2 ? -0.35 : 0.35), s.w * 0.62, s.h * 0.85, s.l * 0.6, { n: 5 }); if (i % 3 === 0) S.rock(B.slab + i, place(s.w * 0.1, s.h * 0.62, s.l * 0.5, 0.15, i * 2, 0.1), s.w * 0.5, s.h * 0.45, s.l * 0.4, { n: 5 }); });
  for (let i = 0; i < 14; i++) S.rock(B.clod + i, place(0, 0, 0, i, i * 2, 0), 1 + (i % 4) * 0.3, 0.7 + (i % 3) * 0.2, 0.9 + (i % 5) * 0.15, { n: 5 });
  // what it spits: a lump of packed sand and stones
  for (let i = 0; i < 3; i++) { const q = B.ball + i, L = [[0.25, 1.35], [0.95, 0.95], [1.35, 0.15], [1.1, -0.75], [0.3, -1.3]]; S.loft(L.map(([rr, y], k) => S.circle(q, 8, a => rr * (1 + sin(a * 3 + k + i) * 0.12), y)), k => [SAND[1], SAND[2], SAND[3], '#7d5531'][k], { loop: true, j: 0.12 }); S.fan(S.circle(q, 8, 0.25, 1.35), SAND[0]); for (let k = 0; k < 4; k++) S.rock(q, place(...round(k * 1.7 + i, 1.05, 0.5 - k * 0.35), k, k * 2, i), 0.8, 0.6, 0.7, { n: 5, c: ['#cdb491', '#b59b78', '#9c8262', '#8a7153'] }); }
  // the ground moving when it swims below: three humps, each with crust sliding off
  for (let i = 0; i < 3; i++) {
    const q = B.hump + i, k = [1, 0.8, 0.6][i], ring = (s, y) => Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU; return [sin(a) * 3.1 * s * k * (1 + sin(a * 4 + i) * 0.06), y * k * (1 + sin(a * 3 + i * 2) * 0.1), cos(a) * 3.9 * s * k, q, 1, 0, 0, 1]; });
    S.loft([ring(1.25, -0.1), ring(0.9, 0.75), ring(0.55, 1.75), ring(0.2, 2.25)], j => ['#d3ad6d', '#dcb978', '#e8cb94'][j], { loop: true, j: 0.05 }); S.fan(ring(0.2, 2.25), '#ecd3a0');
    for (let j = 0; j < 5; j++) { const a = j * 1.3 + i, m = place(sin(a) * 1.9 * k, 1.35 * k, cos(a) * 2.2 * k, 0.5 * cos(a), 0, -0.5 * sin(a)); S.rock(q, m, 1.7 * k, 0.45, 1.4 * k, { n: 5 }); }
  }
  // thrown-up sand round a second hole, where it goes in or comes out
  for (let i = 0; i < 2; i++) { const q = B.hole + i, m = 20, D = (r2, y, k, ao = 1) => Array.from({ length: m }, (_, j) => { const a = j / m * TAU, e = r2 * wob(a, k + i); return [sin(a) * e, y * (1 + sin(a * 4 + k) * 0.16), cos(a) * e, q, ao, 0, 0, 1]; }); S.loft([D(3, 0.25, 0, 0.4), D(4, 0.5, 0, 0.6), D(4.9, 1.45, 1), D(5.9, 1.1, 2), D(7.6, -0.05, 2)], j => [SAND[3], SAND[2], '#e8cb94', SAND[0]][j], { loop: true, j: 0.03 }); for (let j = 0; j < 7; j++) { const a = j / 7 * TAU + i; S.rock(q, place(sin(a) * 5.4, 1.1, cos(a) * 5.4, 0.7 * cos(a), 0, -0.7 * sin(a)), 1.9, 0.5, 1.5, { n: 5 }); } }
}
// ---------------- how it is drawn ----------------
// The numbers of every bone: three rows that say where it is, and one with how far its plates are open (x, and y and z
// for the side that bends out) and how much brighter it glows (w).
const BONES = `attribute vec4 fx; attribute vec4 bone; uniform highp sampler2D uBones;
#if __VERSION__ < 300
uniform float uBoneN;
#define texelFetch( a, b, c ) texture2DLod( a, ( vec2( b ) + 0.5 ) / vec2( 4.0, uBoneN ), 0.0 )
#endif
vec4 boneA; vec4 boneB; vec4 boneC; vec4 boneEx; vec3 byBone( vec4 v ) { return vec3( dot( v, boneA ), dot( v, boneB ), dot( v, boneC ) ); }
vec4 boneV( vec3 p ) { int i = int( bone.x + 0.5 ); boneA = texelFetch( uBones, ivec2( 0, i ), 0 ); boneB = texelFetch( uBones, ivec2( 1, i ), 0 ); boneC = texelFetch( uBones, ivec2( 2, i ), 0 ); boneEx = texelFetch( uBones, ivec2( 3, i ), 0 );
  if ( fx.z > 0.0 ) { vec2 o = normalize( p.xy + 1e-5 ); p.xy += o * fx.z * clamp( boneEx.x + dot( o, boneEx.yz ), -0.18, 4.0 ); } return vec4( byBone( vec4( p, 1.0 ) ), 1.0 ); }`;
// Run away from it and it stands between you and the camera. Then it wears the second skin: that one thins out round the line
// from the camera to you (uMe: where you are, and how far round the line). Throwing pixels away costs time, so only then.
function skins(u) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  const skin = thin => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uNight: U.uNight, uTop: U.uTop, uTopAmt: U.uTopAmt });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BONES}\nvarying vec4 vFx;`)
      .replace('#include <color_vertex>', 'vColor = vec4( color.rgb * ( color.rgb * ( color.rgb * 0.305306011 + 0.682171111 ) + 0.012522878 ), 1.0 );')
      .replace('#include <beginnormal_vertex>', `vec3 atBone = boneV( position ).xyz, objectNormal = byBone( vec4( normal, 0.0 ) ); vFx = vec4( fx.x * ( 1.0 + boneEx.w ), fx.y, bone.x < ${B.mound}.0 - 0.5 ? 1.0 - 0.8 * min( 1.0, fx.x ) : 0.0, fx.w );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = atBone;')
      // a shadow is looked up a little way out from the surface, on the side of the sun, or faces the sun only grazes get stripes
      .replace('#include <shadowmap_vertex>', `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
mat4 toSun = directionalShadowMatrix[ 0 ]; if ( dot( inverseTransformDirection( transformedNormal, viewMatrix ), vec3( toSun[ 0 ][ 2 ], toSun[ 1 ][ 2 ], toSun[ 2 ][ 2 ] ) ) > 0.0 ) transformedNormal = -transformedNormal;
#endif
#include <shadowmap_vertex>`);
    fastShadow(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFx; uniform float uNight; uniform vec3 uTop; uniform float uTopAmt; uniform vec3 uDust; uniform float uDusty; uniform float uGlow; uniform vec3 uHurt; uniform float uHurtAmt; uniform vec4 uMe;')
      .replace('#include <color_fragment>', (thin ? `vec3 me = ( viewMatrix * vec4( uMe.xyz, 1.0 ) ).xyz; float mine = length( me ), along = - dot( vViewPosition, me ) / mine, off = length( vViewPosition + me * ( along / mine ) );
if ( vFx.z > 0.1 && ( 1.0 - smoothstep( mine - 7.0, mine - 4.0, along ) ) * ( 1.0 - smoothstep( uMe.w - 2.0, uMe.w, off ) ) > fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
` : '') + 'diffuseColor.rgb *= vColor.rgb;')
      // sand lies on whatever faces up (and snow, or more sand, when the weather brings it)
      .replace('#include <normal_fragment_maps>', `float wy = inverseTransformDirection( normal, viewMatrix ).y;
diffuseColor.rgb = mix( diffuseColor.rgb, uDust, uDusty * vFx.w * smoothstep( 0.3, 0.95, wy ) );
diffuseColor.rgb = mix( diffuseColor.rgb, uTop, uTopAmt * smoothstep( 0.55, 0.85, wy ) * smoothstep( 0.25, 0.6, vFx.y ) * vFx.w );
diffuseColor.rgb = mix( diffuseColor.rgb, uHurt, uHurtAmt * vFx.z * ( 1.0 - 0.5 * vFx.w ) );`)   // (a hit tints the worm only: not the sand, and hardly what glows)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vFx.y * vFx.y; reflectedLight.directDiffuse *= mix( 0.35, 1.0, vFx.y );
totalEmissiveRadiance += vColor.rgb * vFx.x * uGlow;`);
  };
  m.customProgramCacheKey = () => 'occrawler' + (thin ? 'thin' : ''); return m; };
  d.onBeforeCompile = s => { s.uniforms.uBones = u.uBones; s.uniforms.uBoneN = u.uBoneN; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BONES}`).replace('#include <begin_vertex>', 'vec3 transformed = boneV( position ).xyz;'); };
  d.customProgramCacheKey = () => 'occrawlershade';
  return [skin(false), d, skin(true)];
}

// ---------------- marks on the ground ----------------
// Red where something is about to land. A mark is exactly as big as what hurts, and the moment it is full is the moment
// it lands. mode 0: get out of it. 1: the tail comes round, jump. 2: you get pushed out. 3: the dent it leaves behind.
const MARK_V = 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const MARK_F = `varying vec2 q; uniform float k; uniform float R; uniform float mode; uniform float fade; uniform float T; uniform vec4 turn;
void main() {
  float r = length( q ), e = fwidth( r ) + 0.02, a = atan( q.x, q.y ), on = 1.0 - smoothstep( R - e, R, r ), c = 0.0; vec3 col = vec3( 1.0, 0.16, 0.1 );
  if ( mode > 2.5 ) { float s = a * 1.4324, w = abs( fract( s + sin( floor( r * 0.9 ) * 2.4 + floor( s ) ) * 0.09 ) - 0.5 ) * r * 0.7; c = max( ( 1.0 - smoothstep( 0.1, 0.24, w + r / R * 0.14 ) ) * ( 1.0 - r / R ) * 1.5, ( 1.0 - smoothstep( R * 0.2, R * 0.75, r ) ) * 0.5 ); col = vec3( 0.36, 0.23, 0.13 ); }
  else if ( mode > 0.5 && mode < 1.5 ) {
    float in0 = turn.w, u = ( r - in0 ) / ( R - in0 ), s = mod( ( a - turn.x ) * turn.y, 6.2831853 ), y = fract( s * 1.9099 - T * 1.3 + abs( u - 0.5 ) * 0.9 );
    on *= smoothstep( in0 - e, in0, r ); c = 0.13 + 0.34 * smoothstep( 0.0, 0.05, y ) * ( 1.0 - smoothstep( 0.36, 0.42, y ) ); c = max( c, 0.9 * max( smoothstep( R - 0.4 - e, R - 0.4, r ), 1.0 - smoothstep( in0 + 0.3, in0 + 0.3 + e, r ) ) ); if ( s < turn.z ) c *= 0.22; }
  else {
    c = 0.15 + 0.2 * ( 1.0 - smoothstep( R * k - e, R * k, r ) ); if ( mode > 1.5 ) { float s = abs( fract( a * 1.9099 ) - 0.5 ), y = fract( r * 0.2 + s * 0.8 - T * 0.9 ); c += 0.28 * smoothstep( 0.0, 0.05, y ) * ( 1.0 - smoothstep( 0.3, 0.36, y ) ) * smoothstep( 4.0, 7.0, r ); }
    c = max( c, 0.95 * smoothstep( R - 0.42 - e, R - 0.42, r ) ); c = max( c, 0.7 * ( 1.0 - smoothstep( 0.1, 0.1 + e, abs( r - R * k ) ) ) ); }
  gl_FragColor = vec4( col, c * on * fade ); if ( gl_FragColor.a < 0.01 ) discard;
  #include <colorspace_fragment>
}`;
const POLAR = [0, 0.3, 0.55, 0.78, 0.92, 1], SEG = 40;
// a small cloud, a little darker below
function cloud() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createLinearGradient(0, 14, 0, 52); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#b9b9b9'); g.filter = 'blur(2px)'; g.fillStyle = k;
  for (const [x, y, r] of [[32, 35, 16], [19, 37, 10], [45, 36, 11], [27, 23, 12], [40, 25, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function markShape() {
  const g = new THREE.BufferGeometry(), n = POLAR.length * SEG, I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (let i = 0; i < POLAR.length - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + (j + 1) % SEG; I.push(a, a + SEG, b, b, a + SEG, b + SEG); } g.setIndex(I); return g;
}

// scene, and where it lives (the middle of the Pit). env, all of it optional: solids (it can be bumped into), ground(x, z),
// quality, sound(name), shake(how much), me and eye (where you and the camera are, so that it never hides you), and land(hit):
// without that one it only stands there.
export function createCrawler(scene, at, env = {}) {
  let still = calm(), wild = still ? 0.2 : 1;   // wild: how hard it shakes itself
  const low = isLow(env.quality), S = new Shape(), part = f => { S.i = []; f(S, low); return S.i; }, body = part(buildBody), head = part(buildHead), jaws = part(buildJaws), rest = part(buildFinds).concat(part(buildCrater));
  S.i = jaws.concat(head, body, rest);   // what is mostly in front goes first: whatever it hides then costs nothing to draw
  const D = new Float32Array(bones * 16), tex = new THREE.DataTexture(D, 4, bones, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const u = { uBones: { value: tex }, uBoneN: { value: bones }, uDust: { value: new THREE.Color('#e2c288') }, uDusty: { value: 1 }, uGlow: { value: 0.6 }, uHurt: { value: new THREE.Color('#ff8a5c') }, uHurtAmt: { value: 0 }, uMe: { value: new THREE.Vector4() } };
  const [mat, depth, thin] = skins(u), geo = S.mesh(), mesh = new THREE.Mesh(geo, mat), group = new THREE.Group();
  geo.boundingSphere = new THREE.Sphere(new V3(0, 8, 0), 70); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = !low; group.position.copy(at); group.add(mesh); scene.add(group);
  const sound = (k, n) => env.sound && env.sound(k, n), shake = k => { if (!still && env.shake) env.shake(k); }, rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
  // how high the ground is: the land, and the sand it threw up round its hole
  const hill = r => ground.mound * (r < 4.6 ? 0.4 : r < 6.5 ? lerp(0.5, 2.05, (r - 4.6) / 1.9) : r < 12.8 ? lerp(2.05, 0, ((r - 6.5) / 6.3) ** 0.8) : 0), floor = (x, z) => max(env.ground ? env.ground(at.x + x, at.z + z) - at.y : 0, hill(hypot(x, z)));

  // ---- bones ----
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v0 = new V3(), v1 = new V3(), v2 = new V3(), v3 = new V3(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new V3(0, 1, 0);
  const put = (b, m) => { const e = m.elements, o = b * 16; D[o] = e[0]; D[o + 1] = e[4]; D[o + 2] = e[8]; D[o + 3] = e[12]; D[o + 4] = e[1]; D[o + 5] = e[5]; D[o + 6] = e[9]; D[o + 7] = e[13]; D[o + 8] = e[2]; D[o + 9] = e[6]; D[o + 10] = e[10]; D[o + 11] = e[14]; };
  const extra = (b, x, y, z, w) => { const o = b * 16 + 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = w; };
  const hide = b => { D.fill(0, b * 16, b * 16 + 12); D[b * 16 + 7] = -90; };   // all of it in one point, far below
  for (let b = 0; b < bones; b++) hide(b);

  // ---- dust: soft clouds, and grains that run off its back ----
  const N = low ? 180 : 360, dp = new Float32Array(N * 3), dc = new Float32Array(N * 4), db = new Float32Array(N), dv = new Float32Array(N * 3), da = new Float32Array(N * 7), dg = new THREE.BufferGeometry(), tone = ['#f3dfb4', '#dcbb80', '#c19a62', '#a87d4a'].map(c => new THREE.Color(c)); let nextDust = 0;
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('color', new THREE.BufferAttribute(dc, 4)); dg.setAttribute('big', new THREE.BufferAttribute(db, 1)); dp.fill(-90);
  const pic = cloud(), dm = new THREE.PointsMaterial({ map: pic, size: 1, vertexColors: true, transparent: true, depthWrite: false }); dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('uniform float size;', 'uniform float size; attribute float big;').replace('gl_PointSize = size;', 'gl_PointSize = size * big;'); }; dm.customProgramCacheKey = () => 'occrawlerdust';
  const dust = new THREE.Points(dg, dm); dust.frustumCulled = false; dust.renderOrder = 2; group.add(dust);
  function puff(x, y, z, vx, vy, vz, size, life, alpha, weight = -0.8, grow = 1.6, c = Math.random() * 3 | 0) {
    const i = nextDust; nextDust = (nextDust + 1) % N; dp[i * 3] = x; dp[i * 3 + 1] = y; dp[i * 3 + 2] = z; dv[i * 3] = vx; dv[i * 3 + 1] = vy; dv[i * 3 + 2] = vz; const o = i * 7; da[o] = 0; da[o + 1] = life; da[o + 2] = size; da[o + 3] = grow; da[o + 4] = alpha; da[o + 5] = weight; da[o + 6] = c;
  }
  // a cloud running out along the ground from (x, z), from r studs out
  const burst = (x, z, n, r, speed, size, up = 3, life = 1.1) => { const y = floor(x, z); for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * TAU, s = speed * rnd(1.15, 0.6); puff(x + sin(a) * r, y + rnd(1.2, 0.2), z + cos(a) * r, sin(a) * s, up * rnd(1.3, 0.4), cos(a) * s, size * rnd(1.3, 0.75), life * rnd(1.25, 0.8), rnd(0.8, 0.55)); } };
  function drift(dt) {
    const k = lerp(1, 0.4, U.uNight.value);
    for (let i = 0; i < N; i++) {
      const o = i * 7, q = i * 3; if (da[o + 1] <= 0) { db[i] = 0; continue; } const t = (da[o] += dt) / da[o + 1]; if (t >= 1) { da[o + 1] = 0; db[i] = 0; dp[q + 1] = -90; continue; }
      const drag = da[o + 5] > 0 ? 1 : Math.exp(-2.6 * dt); dv[q] *= drag; dv[q + 2] *= drag; dv[q + 1] = dv[q + 1] * drag - da[o + 5] * dt; dp[q] += dv[q] * dt; dp[q + 1] += dv[q + 1] * dt; dp[q + 2] += dv[q + 2] * dt; if (da[o + 5] > 0 && dp[q + 1] < 0.1) da[o + 1] = min(da[o + 1], da[o] + 0.05);
      db[i] = da[o + 2] * (1 + da[o + 3] * t); const c = tone[da[o + 6]]; dc[i * 4] = c.r * k; dc[i * 4 + 1] = c.g * k; dc[i * 4 + 2] = c.b * k; dc[i * 4 + 3] = da[o + 4] * min(1, t * 8) * min(1, (1 - t) * 1.5);
    }
    dg.attributes.position.needsUpdate = dg.attributes.color.needsUpdate = dg.attributes.big.needsUpdate = true;
  }

  // ---- marks ----
  const marks = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(markShape(), new THREE.ShaderMaterial({ extensions: { derivatives: true }, vertexShader: MARK_V, fragmentShader: MARK_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { k: { value: 0 }, R: { value: 1 }, mode: { value: 0 }, fade: { value: 1 }, T: { value: 0 }, turn: { value: new THREE.Vector4() } } })); m.visible = false; m.frustumCulled = false; m.renderOrder = 1; group.add(m); return { m, u: m.material.uniforms, t: 0, wait: 0, cb: null, on: false }; });
  function mark(x, z, r, wait, mode = 0, cb = null) {
    const q = marks.find(k => !k.on) || marks.reduce((a, b) => a.t - a.wait > b.t - b.wait ? a : b), p = q.m.geometry.attributes.position, w = q.m.geometry.attributes.uv;
    POLAR.forEach((f, i) => { for (let j = 0; j < SEG; j++) { const a = j / SEG * TAU, dx = sin(a) * r * f, dz = cos(a) * r * f; p.setXYZ(i * SEG + j, x + dx, floor(x + dx, z + dz) + 0.22, z + dz); w.setXY(i * SEG + j, dx, dz); } }); p.needsUpdate = w.needsUpdate = true;
    Object.assign(q, { on: true, t: 0, wait, cb, x, z, r, done: false }); q.u.R.value = r; q.u.mode.value = mode; q.u.fade.value = 1; q.u.k.value = 0; q.m.visible = true; return q;
  }
  function markTick(dt) {
    for (const q of marks) {
      if (!q.on) continue; q.t += dt; q.u.T.value = q.t; const m = q.u.mode.value; if (m < 2.5) q.u.fade.value = min(1, q.t * 8);
      if (m === 1) continue;   // the sweep turns its own mark, and takes it away
      q.u.k.value = min(1, q.t / q.wait); if (q.t >= q.wait && !q.done) { q.done = true; if (q.cb) q.cb(); if (!q.on) continue; if (m === 0) q.u.mode.value = 3; }
      if (q.t > q.wait) { const f = 1 - (q.t - q.wait) / (m === 2 ? 0.25 : 2.2); q.u.fade.value = f; if (f <= 0) { q.on = false; q.m.visible = false; } }
    }
  }
  const unmark = q => { if (q) { q.on = false; q.m.visible = false; } };

  // ---- how it holds itself ----
  // W is what it wants this moment; springs take the rest of it there, so the heavy middle always comes after the head.
  const W = { p: new V3(), d: new V3(), k: 4, z: 0.75, turn: 4, gape: 0.1, frill: 0, open: 0.1, glow: 0, lid: 0.45, roll: 0, face: 0, spin: 1.3 };
  const H = { p: new V3(0, 20, 1), v: new V3(), d: new V3(0, 1, 0), gape: 0, frill: 0, open: 0, lid: 0.45, roll: 0, glow: 0, face: 0, sunk: 70, bloom: 0, gulp: -9, heave: 0, lay: 0, drop: 0 };
  const Q = Array.from({ length: 8 }, () => new V3()), QV = [new V3(), new V3()], yaw = new Float32Array(RINGS), F = new V3(), X = new V3(); Q[3].set(0, 6, -1); Q[4].set(0, 13, -2);
  const MAX = 460, line = { n: 0, x: new Float64Array(MAX), y: new Float64Array(MAX), z: new Float64Array(MAX), s: new Float64Array(MAX) }, way = { on: false, u: 0 };
  const point = (x, y, z) => { const i = line.n; if (i >= MAX) return; line.x[i] = x; line.y[i] = y; line.z[i] = z; line.s[i] = i ? line.s[i - 1] + hypot(x - line.x[i - 1], y - line.y[i - 1], z - line.z[i - 1]) : 0; line.n++; };
  const long = () => line.s[line.n - 1];
  let seek = 0;   // where the last lookup was: the next one is always close by
  // the middle line, q studs from its start (before its start: straight down)
  const onLine = (q, out) => { const L = line; if (q <= 0) return out.set(L.x[0], L.y[0] + q, L.z[0]); while (seek > 0 && L.s[seek] > q) seek--; while (seek < L.n - 2 && L.s[seek + 1] < q) seek++; const i = seek, k = min(1, (q - L.s[i]) / (L.s[i + 1] - L.s[i] || 1)); return out.set(lerp(L.x[i], L.x[i + 1], k), lerp(L.y[i], L.y[i + 1], k), lerp(L.z[i], L.z[i + 1], k)); };
  const near = (a, b) => Math.atan2(sin(a - b), cos(a - b));
  const bez = (a, b, c, d, k, out) => { const j = 1 - k, A = j * j * j, E = 3 * j * j * k, G = 3 * j * k * k, I = k * k * k; return out.set(a.x * A + b.x * E + c.x * G + d.x * I, a.y * A + b.y * E + c.y * G + d.y * I, a.z * A + b.z * E + c.z * G + d.z * I); };
  function stand(dt, t) {
    F.set(sin(H.face), 0, cos(H.face)); X.set(cos(H.face), 0, -sin(H.face));
    const f = H.p.dot(F), l = H.p.dot(X), y = H.p.y, d = hypot(H.p.x, H.p.z), down = 1 - ease((y - 5) / 11), sway = (sin(t * 0.53) * 2.6 - l * 0.5) * (1 - down) * (1 - H.lay);
    // two loose points between the hole and the neck: an S when it stands, an arch when it reaches out
    v0.copy(F).multiplyScalar(lerp(-1.9, 0.6, down)).addScaledVector(X, -sway * 0.55 - l * 0.1).addScaledVector(UP, lerp(5.4, 7, down));
    v1.copy(H.p).setY(0).multiplyScalar(lerp(0.2, 0.42, down)).addScaledVector(F, lerp(-6.4 + max(0, y - 19) * 0.5, -1, down)).addScaledVector(X, sway).addScaledVector(UP, lerp(y * 0.62, 14 + d * 0.16, down));
    if (H.lay) { v0.lerp(LIE[3], H.lay); v1.lerp(LIE[4], H.lay); }
    for (const [i, k, w] of [[3, 7, v0], [4, 5.2, v1]]) { const q = Q[i], v = QV[i - 3], s = k * (1 + H.lay * 0.8); v2.copy(w).sub(q).multiplyScalar(s * s).addScaledVector(v, -2 * lerp(0.55, 0.9, H.lay) * s); v.addScaledVector(v2, dt); q.addScaledVector(v, dt); }
    const g = lerp(6.5, 5, H.lay); Q[0].set(0, -30, 0); Q[1].set(0, -17, 0); Q[2].set(0, -6, 0); Q[5].copy(H.p).addScaledVector(H.d, -g); Q[6].copy(H.p); Q[7].copy(H.p).addScaledVector(H.d, g);
    line.n = 0;
    for (let s = 0; s < 5; s++) for (let k = 0; k < (s === 4 ? 13 : 12); k++) { const j = k / 12, a = (1 - j) ** 3 / 6, b = (3 * j ** 3 - 6 * j * j + 4) / 6, c = (-3 * j ** 3 + 3 * j * j + 3 * j + 1) / 6, e = j ** 3 / 6, A = Q[s], P = Q[s + 1], C = Q[s + 2], E = Q[s + 3]; point(A.x * a + P.x * b + C.x * c + E.x * e, A.y * a + P.y * b + C.y * c + E.y * e, A.z * a + P.z * b + C.z * c + E.z * e); }
  }
  const LIE = Array.from({ length: 5 }, () => new V3());   // the points it falls towards when it dies
  // a frame at o with z along d, and x as close to (cos a, 0, -sin a) as it gets, turned by roll
  const frame = (m, o, d, a, roll, sx = 1, sy = 1, sz = 1) => {
    let x = cos(a), y = 0, z = -sin(a); const k = x * d.x + z * d.z; x -= d.x * k; y -= d.y * k; z -= d.z * k; const n = hypot(x, y, z) || 1; x /= n; y /= n; z /= n;
    let p = d.y * z - d.z * y, q = d.z * x - d.x * z, r = d.x * y - d.y * x;
    if (roll) { const c = cos(roll), s = sin(roll), a1 = x * c + p * s, b1 = y * c + q * s, c1 = z * c + r * s; p = p * c - x * s; q = q * c - y * s; r = r * c - z * s; x = a1; y = b1; z = c1; }
    m.set(x * sx, p * sy, d.x * sz, o.x, y * sx, q * sy, d.y * sz, o.y, z * sx, r * sy, d.z * sz, o.z, 0, 0, 0, 1); return m;
  };
  const headM = new THREE.Matrix4(), ringM = Array.from({ length: RINGS }, () => new THREE.Matrix4()), P = Array.from({ length: RINGS + 1 }, () => new V3()), tan = Array.from({ length: RINGS }, () => new V3()), gapes = JAWS.map(() => ({ a: 0, v: 0 })), seats = EYES.map(e => eyeSeat(...e)), feel = Array.from({ length: 12 }, () => new V3(0, -1, 0)), blink = EYES.map((_, i) => 2 + i);
  const look = new V3(), eyeAt = new V3(), sail = { at: new V3(), up: new V3(0, 1, 0) }, tail = { on: false, a: 0, w: 0, up: 0 };
  function pose(dt, t) {
    const top = way.on ? way.u : long() - H.sunk; seek = line.n - 2;
    onLine(top, v0); onLine(top - 0.7, v1); v1.subVectors(v0, v1).normalize(); v0.y -= H.drop; frame(headM, v0, v1, H.face, H.roll, BIG, BIG, BIG); put(B.head, headM); extra(B.head, H.frill * 3.1, 0, 0, H.glow);
    let a = H.face; const body = tail.on ? 14 : RINGS;
    for (let i = 0; i < body; i++) { const s = top - NECK - i * GAP; onLine(s + 1.1, v0); onLine(s, P[i]); onLine(s - 1.1, v1); P[i].y -= H.drop; tan[i].subVectors(v0, v1).normalize(); yaw[i] += near(a, yaw[i]) * min(1, dt * 15); a = yaw[i]; }
    if (tail.on) for (let k = 0, x = sin(tail.a) * 3.4, z = cos(tail.a) * 3.4, b = tail.a; k < 11; k++) {   // the last ten rings (and the knob) lie on the sand, its root runs through the mound, and the far end drags behind
      const i = 14 + k, s = lerp(0.58, 0.92, min(9, k) / 9), up = ease(tail.up * 1.7 - k * 0.07); if (k) { b -= tail.w * 0.017 * (0.6 + k * 0.09); x += sin(b) * 2.22; z += cos(b) * 2.22; } P[i].set(x, floor(x, z) * 0.6 + (i < RINGS ? RAD[i] : 1) * s * 0.4 - (1 - up) * 7 - min(3, max(0, 3.4 - k) * 1.35), z); tail[k] = s;
    }
    if (tail.on) for (let i = 14; i < RINGS; i++) { tan[i].subVectors(P[max(14, i - 1)], P[i + 1]).normalize(); yaw[i] = Math.atan2(tan[i].x, tan[i].z); }
    for (let i = 0; i < RINGS; i++) {
      const on = tail.on && i > 13, w = t * 1.25 - i * 0.42, fat = on ? tail[i - 14] : 1 + sin(w) * 0.022 + H.heave * 0.09 * max(0, sin(t * 5 - i * 0.55)) + 0.2 * Math.exp(-((i - H.gulp) ** 2) / 1.6), m = frame(ringM[i], P[i], tan[i], yaw[i], 0, 1.05 * fat, 0.97 * fat), e = m.elements;
      put(B.ring + i, m); v0.subVectors(tan[min(on || !tail.on ? RINGS - 1 : 13, i + 1)], tan[max(on ? 14 : 0, i - 1)]);   // which way it bends: the plates on the outside open
      extra(B.ring + i, lerp(-0.16, H.open + sin(w) * 0.05, ease((H.bloom * 20 - i) / 3)), (v0.x * e[0] + v0.y * e[1] + v0.z * e[2]) * 1.35, (v0.x * e[4] + v0.y * e[5] + v0.z * e[6]) * 1.35, H.glow);
    }
    // the four jaws, each a little on its own
    JAWS.forEach((J, k) => {
      const g = gapes[k], want = H.gape + sin(t * 1.7 + k * 2.1) * 0.03; g.v += ((want - g.a) * 260 - g.v * 22) * dt; g.a = clamp(g.a + g.v * dt, -0.04, 1.2);
      const o = lerp(J.shut, 1.02, g.a), f = lerp(J.tip, 0.2, g.a), sa = sin(J.a), ca = cos(J.a), c = cos(o), s = sin(o);
      m0.set(ca, sa * c, sa * s, sa * HINGE[0], -sa, ca * c, ca * s, ca * HINGE[0], 0, -s, c, HINGE[1], 0, 0, 0, 1); m1.multiplyMatrices(headM, m0); put(B.jaw + k * 2, m1);
      m2.makeRotationX(-f).setPosition(0, 0, J.L * FOLD); m0.multiplyMatrices(m1, m2); put(B.jaw + k * 2 + 1, m0);
    });
    // its eyes follow you, each with its own lid; one never opened again
    m2.copy(headM).invert(); look.copy(eyeAt).applyMatrix4(m2);
    EYES.forEach((q, i) => {
      const s = seats[i], e = s.elements; m0.multiplyMatrices(headM, s); v0.copy(look).sub(v1.setFromMatrixPosition(s)).normalize();
      e0.set(-clamp(v0.x * e[4] + v0.y * e[5] + v0.z * e[6], -0.55, 0.55), clamp(v0.x * e[0] + v0.y * e[1] + v0.z * e[2], -0.6, 0.6), 0); m1.makeRotationFromEuler(e0); m2.multiplyMatrices(m0, m1); put(B.eye + i, m2); extra(B.eye + i, 0, 0, 0, H.glow * 0.6);
      blink[i] -= dt; if (blink[i] < 0) blink[i] = rnd(6.5, 2.5) + (i % 3) * 0.05; m1.makeRotationX(lerp(-1.35, 0.3, i === 3 ? 1 : max(H.lid, blink[i] < 0.24 ? 1 - abs(blink[i] - 0.12) / 0.12 : 0))); m2.multiplyMatrices(m0, m1); put(B.lid + i, m2);
    });
    // the tongue rolls about in its mouth; the feelers hang and drag behind
    m0.copy(headM); m1.makeTranslation(0, -0.5, 0.4 + H.gape * 1.4); m0.multiply(m1);
    for (let i = 0; i < 4; i++) { e0.set(sin(t * 2.1 - i * 0.9) * 0.16 * (1 + H.gape) - 0.03, sin(t * 1.4 - i * 0.8) * 0.18 * (1 + H.gape), 0); m1.makeRotationFromEuler(e0); if (i) m1.setPosition(0, 0, 1.2); m0.multiply(m1); put(B.tongue + i, m0); }
    FEEL.forEach(([s, b, l], i) => {
      v0.set(sin(b) * s * 3.15, cos(b) * 3.15, 4.85).applyMatrix4(headM);
      for (let k = 0; k < 3; k++) { const f = feel[i * 3 + k]; v1.set(sin(b) * s * (0.8 - k * 0.3), cos(b) * 0.7, 0.35 - k * 0.1).transformDirection(headM).multiplyScalar(1 - k * 0.3).add(v2.set(sin(t * 1.1 + i + k) * 0.18, -0.55 - k * 0.35, cos(t * 0.9 + i * 2 + k) * 0.18)).normalize(); f.lerp(v1, min(1, dt * (7 - k * 1.6))).normalize(); frame(m0, v0, f, H.face, 0, BIG, BIG, BIG); put(B.feel + i * 3 + k, m0); v0.addScaledVector(f, l * BIG); }
    });
    v0.copy(MAST).applyMatrix4(ringM[8]); v1.copy(MAST_U).transformDirection(ringM[8]); v2.copy(v0).sub(sail.at).multiplyScalar(-0.09 / max(dt, 0.004)).add(UP).normalize(); sail.at.copy(v0); sail.up.lerp(v2, min(1, dt * 5)).normalize();   // the sail hangs down whatever the worm does, and swings
    v2.copy(sail.up).addScaledVector(v1, -sail.up.dot(v1)).normalize(); v3.crossVectors(v1, v2); const w = sin(t * 1.3) * 0.13 + sin(t * 2.9) * 0.05; v2.multiplyScalar(cos(w)).addScaledVector(v3, sin(w)); v3.crossVectors(v1, v2); m0.makeBasis(v1, v2, v3).setPosition(v0); put(B.sail, m0);
  }

  // ---- the crater and what flies out of it ----
  const ground = { mound: 0, crack: 0, slab: new Float32Array(10) }, clods = Array.from({ length: 14 }, () => ({ p: new V3(), v: new V3(), r: new V3(), w: new V3(), t: 9, k: 1 })), balls = Array.from({ length: 3 }, () => ({ on: false, p: new V3(), v: new V3(), t: 0, T: 1 })), humps = { on: 0, want: 0, x: 0, z: 0, a: 0, at: Array.from({ length: 3 }, () => new V3()) }, holes = [0, 1].map(() => ({ x: 0, z: 0, y: 0, k: 0, want: 0, t: 0 })); let nextClod = 0;
  const throwClods = (x, z, n, r, out, up) => { const y = floor(x, z); for (let i = 0; i < n; i++) { const c = clods[nextClod = (nextClod + 1) % 14], a = (i + rnd()) / n * TAU, s = rnd(1.25, 0.6); c.p.set(x + sin(a) * r, y + 0.5, z + cos(a) * r); c.v.set(sin(a) * out * s, up * rnd(1.2, 0.7), cos(a) * out * s); c.r.set(rnd(6), rnd(6), 0); c.w.set(rnd(9, -9), rnd(6, -6), 0); c.t = 0; c.k = rnd(1.25, 0.6); } };
  const openHole = (i, x, z) => { Object.assign(holes[i], { x, z, y: floor(x, z), want: 1, t: 0 }); };
  // is it between you and the camera? (v1: the way from the camera to you)
  const me = new V3(), eye = new V3(); let far = 0, clear = 0, want = 0;
  function between(p, size) { const d = v2.subVectors(p, eye).dot(v1); if (d > -size && d < far - 4) want = max(want, clamp((size + 2 - v2.addScaledVector(v1, -d).length()) / 2)); }
  function seeMe(dt) {
    if (!env.me || !env.eye) return;
    me.copy(env.me).y += 3.4; u.uMe.value.set(me.x, me.y, me.z, 0); me.sub(at); eye.copy(env.eye).sub(at); far = eye.distanceTo(me); v1.subVectors(me, eye).multiplyScalar(1 / max(far, 0.01)); want = 0;
    if (far > 6 && far < 52) { for (let i = 0; i < RINGS; i++) between(P[i], tail.on && i > 13 ? 2.5 : 4); between(v0.set(0, 0, 3).applyMatrix4(headM), 5.5); between(v0.set(0, 0, 8).applyMatrix4(headM), 4.5); }
    clear += (want - clear) * min(1, dt * 8); u.uMe.value.w = clear * 6; mesh.material = clear > 0.02 ? thin : mat;
  }
  function things(dt, t) {
    if (ground.mound > 0.01) { m0.makeScale(lerp(0.45, 1, ground.mound), ground.mound, lerp(0.45, 1, ground.mound)); put(B.mound, m0); } else hide(B.mound);
    if (ground.crack > 0.01) { m0.makeScale(lerp(0.3, 1, ground.crack), 1, lerp(0.3, 1, ground.crack)); put(B.crack, m0); } else hide(B.crack);
    SLABS.forEach((s, i) => { const k = ground.slab[i]; if (k < 0.01) { hide(B.slab + i); return; } const d = s.d + s.l * 0.72; e0.set(-s.tilt * k, s.a + PI, s.roll * k); m0.makeRotationFromEuler(e0).setPosition(sin(s.a) * d, lerp(-2, s.up * 0.5, k), cos(s.a) * d); put(B.slab + i, m0); });
    clods.forEach((c, i) => {
      c.t += dt; if (c.t > 3) { hide(B.clod + i); return; }
      if (c.v.lengthSq() > 0) { c.v.y -= 46 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt); const y = floor(c.p.x, c.p.z) + 0.25; if (c.p.y < y) { c.p.y = y; if (c.v.y < -9) { c.v.y *= -0.28; c.v.x *= 0.45; c.v.z *= 0.45; c.w.multiplyScalar(0.4); } else c.v.set(0, 0, 0); } }
      const k = c.k * (1 - ease((c.t - 2.2) / 0.8)); e0.set(c.r.x, c.r.y, 0); m0.makeRotationFromEuler(e0).scale(v0.setScalar(k)).setPosition(c.p.x, c.p.y - (1 - k / c.k) * 0.5, c.p.z); put(B.clod + i, m0);
    });
    balls.forEach((b, i) => { if (!b.on) { hide(B.ball + i); return; } b.t += dt; b.v.y -= 40 * dt; b.p.addScaledVector(b.v, dt); e0.set(b.t * 5, b.t * 3, 0); m0.makeRotationFromEuler(e0).setPosition(b.p); put(B.ball + i, m0); if (Math.random() < dt * 40) puff(b.p.x, b.p.y, b.p.z, rnd(1, -1), rnd(1, -1), rnd(1, -1), 1.5, 0.5, 0.5, 6, 0.6, 1); if (b.t >= b.T) b.on = false; });
    // the ground heaving up where it swims: the first hump leads, the others follow its track
    humps.on += clamp(humps.want - humps.on, -dt * 3, dt * 4); const A = humps.at; v0.set(humps.x, 0, humps.z);
    for (let i = 0; i < 3; i++) {
      const q = A[i]; if (i) { v1.copy(A[i - 1]).sub(q); const d = v1.length(), g = 3.6 - i * 0.5; if (d > g) q.addScaledVector(v1, (d - g) / d); } else q.copy(v0); const k = ease(humps.on * 1.6 - i * 0.3); if (k < 0.01) { hide(B.hump + i); continue; }
      const to = i ? A[i - 1] : null, a = to ? Math.atan2(to.x - q.x, to.z - q.z) : humps.a; e0.set(sin(t * 9 + i) * 0.05, a, sin(t * 11 + i * 2) * 0.06); m0.makeRotationFromEuler(e0).scale(v1.set(lerp(0.5, 1, k), k * (1 + sin(t * 13 + i * 2) * 0.07), lerp(0.5, 1, k))).setPosition(q.x, floor(q.x, q.z), q.z); put(B.hump + i, m0);
    }
    holes.forEach((h, i) => { h.t += dt; h.k += clamp(h.want - h.k, -dt * 0.7, dt * 6); if (h.k < 0.01) { hide(B.hole + i); return; } const k = ease(h.k); m0.makeScale(lerp(0.6, 1, k), k, lerp(0.6, 1, k)).setPosition(h.x, h.y, h.z); put(B.hole + i, m0); });
  }

  // ---- what you bump into: its body, and the sand and slabs it threw up ----
  const walls = []; let trunk = [];
  function solid(on) {
    if (!env.solids) return; if (!on) { walls.splice(0).forEach(b => env.solids.remove(b)); trunk = []; return; } if (walls.length) return;
    const put1 = (x, z, hx, hz, ry, y1, o) => { const b = env.solids.add({ x: at.x + x, z: at.z + z, hx, hz, ry, y0: at.y - 2, y1: at.y + y1, cam: false, ...o }); walls.push(b); return b; };
    trunk = [0.02, PI / 4].map(a => put1(0, 0, 3.2, 3.2, a, 21, { water: true }));   // water: nobody can stand on top of it
    for (const [r, h] of [[10.6, 0.5], [8.9, 1.1], [7.4, 1.7]]) for (const a of [0.02, PI / 4]) put1(0, 0, r / 1.2, r / 1.2, a, h);
    for (const s of SLABS) { const d = s.d + s.l * (0.72 - 0.6 * cos(s.tilt)); put1(sin(s.a) * d, cos(s.a) * d, s.w * 0.44, s.l * 0.2, s.a, s.l * 0.62 * sin(s.tilt) + 0.9); }
  }

  // ---- what it does ----
  const J = { act: null, name: '', t: 0, ready: false, rest: 0.9, last: '', rage: 0, hurt: 0, shown: 0, flinch: 0, dying: false, over: false, fid: 0, fidT: 4, look: 0, lookT: 0 }, foe = { on: false, p: new V3(), v: new V3(), was: new V3(), d: 26, a: 0 };
  const go = (name, step) => { still = calm(); wild = still ? 0.2 : 1; J.name = name; J.act = step; J.t = 0; J.stop = null; }, once = () => { const did = new Set(); return k => !did.has(k) && !!did.add(k); };
  // it hit the ground at (x, z): in(p, who) says whether somebody is in it, push(p) where to it throws them
  const land = (kind, dmg, x, z, r, o = {}) => { if (!env.land) return; const y = floor(x, z); env.land({ kind, dmg, x: at.x + x, z: at.z + z, r, vy: 16, in: p => hypot(p.x - at.x - x, p.z - at.z - z) <= r && p.y - at.y - y < 5, push: p => { const dx = p.x - at.x - x, dz = p.z - at.z - z, l = hypot(dx, dz) || 1, k = o.k ?? 30; return [dx / l * k, dz / l * k]; }, ...o }); };
  const emerge = k => { H.sunk = (1 - lerp(0.3, 1, 1 - (1 - clamp(k)) ** 2.3)) * (long() + 12); }, under = () => { H.sunk = long() + 14; };
  const toFoe = (x, z, y = 3) => W.d.set(x, y, z).sub(H.p).normalize();

  // how high it holds its head: when you are close, low enough that you see its face without having to look up
  const tall = () => foe.on ? lerp(14, 19, clamp((foe.d - 14) / 24)) : 18.5;
  // its head never hangs further down than this, so you see its face and not its crown; its eyes do the rest
  const level = q => { if (W.d.y < -q) { const l = hypot(W.d.x, W.d.z) || 1, k = Math.sqrt(1 - q * q) / l; W.d.set(W.d.x * k, -q, W.d.z * k); } };

  // nothing special: it sways, breathes, watches you, and now and then shakes the sand out of its plates
  function idle(dt, t) {
    if (!foe.on && (J.lookT -= dt) < 0) { J.lookT = rnd(7, 3.5); J.look = H.face + rnd(1.3, -1.3); }
    const a = foe.on ? foe.a : J.look, d = foe.on ? foe.d : 26; if (foe.on) eyeAt.copy(foe.p).setY(foe.p.y + 3.5); else { v0.set(sin(a) * 30, 5 + sin(t * 0.3) * 4, cos(a) * 30); eyeAt.lerp(v0, min(1, dt * 1.2)); }
    W.face = a; W.spin = 1.4; W.k = 4; W.z = 0.75; W.turn = 4; W.p.copy(F).multiplyScalar(lerp(-1.5, 6.6, clamp((d - 8) / 18)) + sin(t * 0.37) * 1.2).addScaledVector(X, sin(t * 0.41) * 2.4).addScaledVector(UP, tall() + sin(t * 0.6) * 0.7);
    W.d.copy(eyeAt).sub(H.p).normalize(); level(0.52); W.gape = 0.13 + max(0, sin(t * 0.31)) ** 8 * 0.3 + J.rage * 0.12; W.open = 0.12 + J.rage * 0.22 + J.flinch * 0.9; W.frill = 0.08 + 0.06 * sin(t * 0.5) + J.rage * 0.18; W.lid = 0.42 - J.rage * 0.12; W.roll = sin(t * 0.33) * 0.09; W.glow = J.rage * (1.7 + 0.3 * sin(t * 1.6)); H.heave = 0;
    if (J.act) return; if (!J.fid && (J.fidT -= dt) < 0) { J.fid = 1 + (Math.random() * 2 | 0); J.fidT = 0; }
    if (J.fid) {
      J.fidT += dt; const k = J.fidT / (J.fid === 1 ? 1.1 : 0.9), e = sin(clamp(k) * PI);
      if (J.fid === 1) { W.d.addScaledVector(X, sin(J.fidT * 17) * 0.42 * e * wild).normalize(); W.turn = 16; W.roll = sin(J.fidT * 17 + 1) * 0.3 * e * wild; W.frill = 0.4 * e; trickle(dt * 90, 0, 5); } else { W.gape = [0.75, 0, 0.55, 0][min(3, k * 4 | 0)]; W.turn = 5; }
      if (k >= 1) { J.fid = 0; J.fidT = rnd(9, 4.5); }
    }
  }
  // sand running out from between its plates: about n grains, from ring a to ring b
  function trickle(n, a = 0, b = 12) {
    for (n += Math.random(); n >= 1; n--) { const i = min(RINGS - 1, rnd(b + 1, a) | 0), k = rnd(2.2, -2.2), r = RAD[i] + 0.9; v0.set(sin(k) * r, cos(k) * r, -1.4).applyMatrix4(ringM[i]); if (v0.y > 1) puff(v0.x, v0.y, v0.z, rnd(0.6, -0.6), rnd(-1, -4), rnd(0.6, -0.6), rnd(0.55, 0.3), 1.5, 0.95, 26, 0.3, Math.random() < 0.5 ? 0 : 1); }
  }

  // It arrives: the ground trembles, the sand sinks in, the crust lifts piece by piece; then it is out, high above you.
  function come() {
    const first = once(), order = SLABS.map((_, i) => i * 3 % 10); H.bloom = 0; mark(0, 0, 0.1, 0.1);   // (a mark nobody sees, so the browser gets that shader ready now and not at the first attack)
    go('come', (t, dt) => {
      if (t < 2.5) {
        under(); H.bloom = 0; ground.crack = 0.72 * ease(t / 2.3); ground.mound = 0.1 * ease(t) + 0.45 * ease((t - 1.5) / 1); if (first('hum')) sound('rumble'); shake(0.06 + t * 0.09);
        if (Math.random() < dt * (18 + t * 26)) { const a = rnd(TAU), r = rnd(11, 5); puff(sin(a) * r, 0.5, cos(a) * r, -sin(a) * 6, rnd(2.5, 0.5), -cos(a) * 6, rnd(2.6, 1.2), 0.9, 0.5); }
        order.forEach((s, i) => { const k = (t - 0.95 - i * 0.13) / 0.32; if (k <= 0) return; const j = min(1, k) - 1; ground.slab[s] = 0.62 * (1 + 2.7 * j * j * j + 1.7 * j * j); if (first(s)) { const q = SLABS[s]; burst(sin(q.a) * q.d, cos(q.a) * q.d, 5, 1, 5, 2, 4, 0.8); throwClods(sin(q.a) * q.d, cos(q.a) * q.d, 1, 0, 3, 13); } });
        return;
      }
      if (first('out')) { ground.mound = ground.crack = 1; u.uDusty.value = 1; H.p.set(0, 23, 0); H.v.set(0, 22, 0); H.d.set(0, 1, 0); solid(true); boom(0, 0, 44, 4.2, 19, 4.6, 13, 1.1); throwClods(0, 0, 14, 5, 13, 27); sound('sandburst'); land('push', 0, 0, 0, 11, { k: 42, vy: 18 }); }
      const k = t - 2.5; emerge(k / 0.62); ground.slab.forEach((v, i) => { ground.slab[i] = min(1, v + dt * 5); }); trickle(dt * lerp(170, 30, k / 3));
      W.face = foe.on ? foe.a : 0; H.bloom = ease((k - 0.75) / 0.95); W.gape = 0; W.frill = 0;
      if (k < 0.8) { W.p.set(0, 25.5, 0); W.d.set(0, 1, 0); W.k = 5; }
      else if (k < 1.5) { W.p.copy(F).multiplyScalar(-3.4).addScaledVector(UP, 24); W.d.copy(F).multiplyScalar(0.7).addScaledVector(UP, 0.7).normalize(); W.k = 4.5; W.open = 0.75; }
      else { shout(k - 1.5, 1.7, dt); if (first('roar')) sound('wormroar'); if (k > 3.3) { J.ready = true; J.rest = 0.8; return true; } }
    });
  }
  // the roar itself: thrown forward, everything open, sand blown off it
  function shout(t, d, dt) {
    const e = ease(t / 0.18) * (1 - ease((t - d + 0.35) / 0.35)); W.p.copy(F).multiplyScalar(6).addScaledVector(UP, tall() + 0.6); level(0.2); W.k = 7; W.turn = 8; W.gape = lerp(0.1, 1.06, e) + sin(t * 31) * 0.035 * e * wild; W.frill = e; W.open = 0.12 + 0.75 * e; W.lid = 0; W.glow += 0.9 * e; H.heave = e * 0.6; W.roll = sin(t * 9) * 0.05 * e * wild; shake(0.32 * e); trickle(dt * 80 * e);
    if (Math.random() < dt * 26 * e) { v1.set(rnd(1.5, -1.5), rnd(1.5, -1.5), 8).applyMatrix4(headM); v2.copy(H.d).multiplyScalar(rnd(26, 14)); puff(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 1.3, 0.8, 0.35); }
  }
  // it lands on something: a cloud, pieces of crust, a thud
  function boom(x, z, n, r, speed, size, up, hard) { burst(x, z, low ? n >> 1 : n, r, speed, size, up, 1.25); shake(0.6 * hard); }

  // 1. Its head comes down where you stand.
  function slam() {
    const l = hypot(foe.p.x, foe.p.z) || 1, r = clamp(l, 8.5, 29), nx = foe.p.x / l, nz = foe.p.z / l, x = nx * r, z = nz * r, y = floor(x, z), wait = 0.98, A = new V3(), B1 = new V3(), C = new V3(), E = new V3(x - nx * 1.6, y + 8.1, z - nz * 1.6), d = new V3(nx * 0.26, -0.96, nz * 0.26).normalize(), d0 = new V3(), first = once();
    mark(x, z, 6.5, wait, 0, () => { boom(x, z, 26, 4, 15, 3.6, 5, 0.9); throwClods(x, z, 7, 4, 9, 17); sound('slam'); land('slam', 22, x, z, 6.5); });
    go('slam', (t, dt) => {
      W.face = Math.atan2(x, z); W.spin = 3; W.lid = 0.1;
      if (t < 0.6) { W.p.set(-nx * 1.5, 23.5, -nz * 1.5); toFoe(x, z, y); W.k = 7.5; W.gape = ease(t / 0.45); W.frill = 0.8; W.open = 0.5; return; }
      if (first('go')) { A.copy(H.p); d0.copy(H.d); B1.copy(A).setY(A.y + 3.5).addScaledVector(v0.set(nx, 0, nz), r * 0.3); C.copy(E).setY(E.y + 10); }
      if (t < wait) { const k = ((t - 0.6) / (wait - 0.6)) ** 1.7; H.fly = bez(A, B1, C, E, k, v3); H.d.copy(d0).lerp(d, ease(k * 1.15)).normalize(); W.d.copy(H.d); W.gape = 0.8; return; }
      if (t < wait + 0.42) { const k = t - wait; H.fly = v3.copy(E); H.fly.y += sin(k * 34) * 0.35 * Math.exp(-k * 9); W.d.copy(d); W.gape = k < 0.1 ? 0.75 : 0.02; W.open = 0.5; return; }
      if (first('back')) trickle(20, 0, 2); const k = t - wait - 0.42; W.k = 3.4; W.d.addScaledVector(X, sin(k * 15) * 0.32 * (1 - k) * wild).normalize(); W.turn = 7; W.roll = sin(k * 15 + 1) * 0.22 * (1 - k) * wild; W.gape = 0.1; trickle(dt * 60, 0, 3); return k > 0.8;
    });
  }
  // 2. It swallows, a lump goes up its neck, and it spits three balls of packed sand: at you, ahead of you, and beside you.
  function spit() {
    const first = once(), shots = [0.62, 0.86, 1.1];
    go('spit', (t, dt) => {
      W.spin = 2.4; W.lid = 0.2; H.gulp = t < 0.7 ? lerp(12, -1.5, t / 0.62) : -9; W.p.copy(F).multiplyScalar(-1.5).addScaledVector(UP, tall() + 2); W.k = 6; W.gape = 0.02; W.frill = 0.3;
      shots.forEach((s, i) => {
        if (t < s - 0.09 || t > s + 0.16) return; W.gape = 0.85; W.p.addScaledVector(F, 5.5).addScaledVector(UP, -1.2); W.k = 13; if (t < s || !first(i)) return;
        const T = 0.95 + clamp((foe.d - 26) / 60) * 0.5, x = foe.p.x, z = foe.p.z, p = v1.set(x, 0, z); if (i === 1) p.addScaledVector(v2.set(foe.v.x, 0, foe.v.z), T * 0.8); else if (i === 2) { const a = rnd(TAU); p.addScaledVector(v2.set(foe.v.x, 0, foe.v.z), T * 0.4); p.x += sin(a) * 6; p.z += cos(a) * 6; }
        const tx = p.x, tz = p.z, b = balls[i], y = floor(tx, tz); b.p.set(0, 0, 8).applyMatrix4(headM); b.v.set((tx - b.p.x) / T, (y + 0.8 - b.p.y) / T + 20 * T, (tz - b.p.z) / T); b.t = 0; b.T = T; b.on = true; sound('throw'); for (let k = 0; k < 6; k++) puff(b.p.x, b.p.y, b.p.z, H.d.x * 12 + rnd(4, -4), H.d.y * 12 + rnd(4, -4), H.d.z * 12 + rnd(4, -4), 1.6, 0.6, 0.5);
        mark(tx, tz, 4, T, 0, () => { b.on = false; boom(tx, tz, 12, 1.5, 10, 2.6, 5, 0.25); throwClods(tx, tz, 3, 1, 7, 13); sound('axe'); land('spit', 12, tx, tz, 4, { block: true, k: 18, vy: 10 }); });
      });
      return t > 1.75;
    });
  }
  // 3. Its tail breaks out of the sand and sweeps all the way round, low: jump over it, or stand right against its body,
  // up on the mound, where the tail is still under the sand. Angry, it comes back again.
  const SWEEP = 28;
  function sweep() {
    let dir = Math.random() < 0.5 ? 1 : -1, start = foe.a - dir * 1.7, gone = 0, speed = 0, again = J.rage > 0.5, end = 0, who = new Set(); const first = once(); Object.assign(tail, { on: true, a: start, w: 0, up: 0 });
    const q = mark(0, 0, SWEEP, 1, 1), hit = { kind: 'sweep', dmg: 22, x: at.x, z: at.z, r: SWEEP, in: (p, id = 0) => { if (who.has(id) || p.y - at.y - floor(p.x - at.x, p.z - at.z) > 1.6) return false; const x = p.x - at.x, z = p.z - at.z; for (let i = 17; i < RINGS; i++) { const a = P[i], b = P[i + 1], ex = b.x - a.x, ez = b.z - a.z, k = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez)); if (hypot(x - a.x - ex * k, z - a.z - ez * k) < RAD[i] * tail[i - 14] + 0.6) { who.add(id); return true; } } return false; }, push: p => { const a = Math.atan2(p.x - at.x, p.z - at.z); return [(cos(a) * dir + sin(a) * 0.6) * 27, (-sin(a) * dir + cos(a) * 0.6) * 27]; }, vy: 15 };
    q.u.turn.value.set(start, dir, 0, 7.2);
    go('sweep', (t, dt) => {
      W.p.copy(F).multiplyScalar(1.5).addScaledVector(X, -dir * 2.5).addScaledVector(UP, tall() - 0.4); W.roll = -dir * 0.22; W.open = 0.35; W.gape = 0.3; W.spin = 1.8; const k = 9 * Math.random() | 0, b = P[14 + k];
      if (t < 1.05) { tail.up = t / 0.75; tail.a = start - dir * 0.3 * ease((t - 0.5) / 0.55); if (first('up')) sound('rumble'); shake(0.12); if (Math.random() < dt * 70) puff(b.x, 0.5, b.z, rnd(3, -3), rnd(8, 3), rnd(3, -3), 2.2, 0.8, 0.5); if (t > 0.8 && first('whip')) sound('gust'); return; }
      if (gone < 5.95) {
        speed += (2.8 - speed) * min(1, dt * 5); gone += speed * dt; tail.a = start - dir * 0.3 + dir * gone; tail.w = dir * speed; q.u.turn.value.z = max(0, gone - 0.3); if (env.land) env.land(hit);
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) { const c = P[14 + (rnd(10) | 0)], a = tail.a; puff(c.x, 0.8, c.z, cos(a) * dir * 11, rnd(7, 2), -sin(a) * dir * 11, 2, 0.75, 0.5); } if (gone >= 5.95) { end = t; if (again) { again = false; start = tail.a + dir * 0.3; dir = -dir; gone = 0; speed = -0.6; who = new Set(); q.u.turn.value.set(start, dir, 0, 7.2); sound('gust'); } } return;
      }
      tail.w *= Math.exp(-4 * dt); tail.up = 1 - (t - end) / 0.6; q.u.fade.value = 1 - (t - end) / 0.3; if (t - end > 0.3) unmark(q); if (t - end > 0.75) { tail.on = false; return true; }
    });
    J.stop = () => { tail.on = false; unmark(q); };
  }
  // 4. It dives under the sand, swims after you, and comes up below you in one long arch, back into its hole.
  function dive() {
    const r = clamp(foe.d, 11, 15), ex = sin(foe.a) * r, ez = cos(foe.a) * r, first = once(), E = new V3(ex, 0, ez), O = new V3(); let hitU = 0, from = 0, lock = 0, px = 0, pz = 0, endU = 0, breach = 0;
    mark(ex, ez, 6, 1.02, 0);
    const down = () => { trunk.forEach(b => { b.max.y = at.y + 1.7; }); }, upAgain = () => { trunk.forEach(b => { b.max.y = at.y + 21; }); };
    go('dive', (t, dt) => {
      if (t < 0.55) { W.p.set(-sin(foe.a) * 2, 23, -cos(foe.a) * 2); W.d.copy(F).multiplyScalar(0.75).addScaledVector(UP, 0.65).normalize(); W.k = 7; W.gape = 0.05; W.open = -0.05; W.lid = 0.3; return; }
      if (first('go')) { from = way.u = long(); const A = H.p.clone(), B1 = A.clone().addScaledVector(H.d, 9), C = E.clone().setY(17); for (let i = 1; i <= 26; i++) { bez(A, B1, C, E, i / 26, v0); point(v0.x, v0.y, v0.z); } hitU = long() - 9; point(ex, -80, ez); way.on = true; }
      if (t < 1.02) way.u = lerp(from, hitU, ((t - 0.55) / 0.47) ** 1.7);
      else if (!breach) {
        if (first('in')) { down(); openHole(0, ex, ez); boom(ex, ez, 28, 4, 14, 3.8, 8, 0.8); throwClods(ex, ez, 7, 4, 8, 19); sound('sandburst'); land('dive', 16, ex, ez, 6); }
        way.u += dt * 58; if (way.u < hitU + 66 && Math.random() < dt * 60) { const k = Math.random() < 0.5, a = rnd(TAU); puff((k ? ex : 0) + sin(a) * 4.4, 1.2, (k ? ez : 0) + cos(a) * 4.4, sin(a) * 4, rnd(7, 3), cos(a) * 4, 2.2, 0.8, 0.5); } if (way.u > hitU + 60) holes[0].want = 0;
        // the hump under the sand: a bit slower than you run
        if (t > 1.35 && !lock) {
          if (first('swim')) { humps.x = ex; humps.z = ez; humps.at.forEach(v => v.set(ex, 0, ez)); humps.want = 1; humps.a = foe.a; sound('rumble'); }
          const dx = foe.p.x - humps.x, dz = foe.p.z - humps.z, d = hypot(dx, dz), s = min(d, 25 * dt * ease((t - 1.35) / 0.4)); humps.a += near(Math.atan2(dx, dz), humps.a) * min(1, dt * 7); if (d > 0.5) { humps.x += dx / d * s; humps.z += dz / d * s; } shake(0.08); if (Math.random() < dt * 45) puff(humps.x + rnd(2, -2), 1.4, humps.z + rnd(2, -2), rnd(3, -3), rnd(6, 2), rnd(3, -3), 2, 0.9, 0.5);
          if (t > 2.15 && (d < 2.2 || t > 3.1 || !foe.on)) { const l = hypot(humps.x, humps.z) || 1, k = clamp(l, 12, 30) / l; px = humps.x * k; pz = humps.z * k; lock = t; sound('rumble'); mark(px, pz, 7, 0.88, 0); }
        }
        if (lock) { humps.x += (px - humps.x) * min(1, dt * 9); humps.z += (pz - humps.z) * min(1, dt * 9); shake(0.12); if (Math.random() < dt * 50) { const a = rnd(TAU); puff(px + sin(a) * 4, 0.6, pz + cos(a) * 4, 0, rnd(9, 4), 0, 1.6, 0.6, 0.55); } }
        if (lock && t > lock + 0.88 && way.u > hitU + 62) {
          breach = t; humps.want = 0; humps.on = 0; const a = Math.atan2(-px, -pz), A = v1.set(px, floor(px, pz), pz).clone(), h = 15 + hypot(px, pz) * 0.36; H.face = a; yaw.fill(a); H.roll = 0;
          line.n = 0; point(px, -80, pz); point(px, A.y - 1, pz); from = long(); const B1 = A.clone().setY(h * 1.36), C = O.clone().setY(h * 1.36); for (let i = 1; i <= 40; i++) { bez(A, B1, C, O, i / 40, v0); point(v0.x, v0.y, v0.z); } endU = long(); point(0, -80, 0); way.u = from - 12; const T = (endU - 9 - way.u) / 56;
          mark(0, 0, 7, T, 0, () => { boom(0, 0, 26, 5, 13, 3.6, 7, 0.7); throwClods(0, 0, 6, 5, 8, 17); sound('slam'); land('arch', 14, 0, 0, 7); }); openHole(1, px, pz); boom(px, pz, 36, 4, 16, 4.4, 14, 1); throwClods(px, pz, 10, 4, 10, 25); sound('sandburst'); land('breach', 28, px, pz, 7, { vy: 27, k: 24 });
        }
      } else {
        const head = way.u > endU - 6; way.u += dt * (head ? 78 : 56); W.gape = way.u < from + 14 ? 1 : 0.25; H.gape = max(H.gape, W.gape); W.frill = 0.7; W.open = 0.35; trickle(dt * 150, 0, 23); if (Math.random() < dt * 50) { const a = rnd(TAU); puff(px + sin(a) * 4.6, 1.2, pz + cos(a) * 4.6, sin(a) * 4, rnd(7, 3), cos(a) * 4, 2.2, 0.8, 0.5); }
        if (way.u > endU + 58 && first('shut')) holes[1].want = 0; if (way.u > endU + 64) { way.on = false; upAgain(); rise(); }
      }
    });
    J.stop = () => { humps.want = 0; holes[0].want = holes[1].want = 0; upAgain(); };
  }
  // out of its hole again, after a dive
  function rise() {
    const first = once(); H.face = foe.on ? foe.a : 0; F.set(sin(H.face), 0, cos(H.face)); yaw.fill(H.face); H.p.copy(F).multiplyScalar(1).setY(21); H.v.set(0, 14, 0); H.d.set(0, 1, 0); Q[3].set(0, 6, 0); Q[4].set(0, 13, 0); QV[0].set(0, 0, 0); QV[1].set(0, 0, 0);
    go('rise', (t, dt) => { if (first('out')) { boom(0, 0, 18, 4.4, 11, 3, 8, 0.5); sound('gust'); u.uDusty.value = 0.95; } emerge(t / 0.6); W.p.copy(F).setY(22); if (t < 0.45) W.d.set(0, 1, 0); W.gape = 0.05; trickle(dt * 120); return t > 0.75; });
  }
  // 5. It breathes in, and roars you away from it.
  function roar(big) {
    const first = once(), wait = 1.15;
    mark(0, 0, 15.5, wait, 2, () => { for (const [r, n, s] of [[5, 22, 26], [8, 18, 22]]) burst(0, 0, low ? n >> 1 : n, r, s, 3.4, 3, 1); land('roar', 10, 0, 0, 15.5, { k: 64, vy: 13 }); });
    go('roar', (t, dt) => {
      W.spin = 2.2;
      if (t < wait - 0.06) { const k = ease(t / 0.8); W.p.copy(F).multiplyScalar(-4).addScaledVector(UP, tall() + 3.5); W.d.copy(F).multiplyScalar(0.86).addScaledVector(UP, 0.5).normalize(); W.k = 5; W.gape = 0.28 * k; W.open = 0.12 + 0.95 * k; W.frill = 0.3 * k; H.heave = 0.9 * k; W.lid = 0.7 * k; if (Math.random() < dt * 60) { const a = rnd(TAU), r = rnd(12, 7); v1.set(0, 0, 7).applyMatrix4(headM); v2.set(sin(a) * r, rnd(9, 1), cos(a) * r).add(v3.copy(F).multiplyScalar(6)); puff(v2.x, v2.y, v2.z, (v1.x - v2.x) * 2.2, (v1.y - v2.y) * 2.2, (v1.z - v2.z) * 2.2, 1.7, 0.7, 0.4); } return; }
      if (first('go')) sound('wormroar'); shout(t - wait + 0.06, big ? 1.7 : 1.15, dt); return t > wait + (big ? 1.7 : 1.15);
    });
  }
  // Which one comes next: by how far away you are, and never the same twice in a row.
  function choose() {
    const d = foe.d; J.rest = lerp(rnd(0.9, 0.5), rnd(0.5, 0.25), J.rage); if (d > 31) { J.rest += 1.5; J.last = 'spit'; spit(); return; }
    const list = [[slam, 'slam', d < 29.5 ? 3 : 0], [spit, 'spit', d > 9 ? 2.3 : 0.6], [sweep, 'sweep', d > 7 ? 2.1 : 0.3], [dive, 'dive', d > 10 ? 1.8 : 0.5], [roar, 'roar', d < 9 ? 5 : d < 15 ? 2 : 0]].filter(q => q[1] !== J.last && q[2]); let k = Math.random() * list.reduce((a, q) => a + q[2], 0); const q = list.find(e => (k -= e[2]) <= 0) || list[0]; J.last = q[1]; q[0]();
  }

  // Beaten: it rears up, goes limp, falls along the Pit, breathes out, and the sand takes it slowly.
  function perish() {
    const first = once(), s = Math.random() < 0.5 ? 1 : -1, a = foe.a + s * 1.9, dx = sin(a), dz = cos(a), nx = cos(a) * s, nz = -sin(a) * s, end = new V3(dx * 20 + nx * 1.5, 2.7, dz * 20 + nz * 1.5), to = new V3(dx * 0.93 + nx * 0.34, -0.05, dz * 0.93 + nz * 0.34).normalize(), A = new V3(), d0 = new V3();
    LIE[3].set(dx * 5 - nx * 0.5, 6.2, dz * 5 - nz * 0.5); LIE[4].set(dx * 12.5 - nx * 3, 1.5, dz * 12.5 - nz * 3); J.rage = 0;
    go('die', (t, dt) => {
      W.face = t < 0.7 ? H.face : a; W.spin = 2.6; W.lid = 0.1; W.open = 0.5; W.roll = 0;
      if (t < 1.5) { if (first('cry')) { sound('wormroar', 1); sound('bossdie'); } const e = ease(t / 0.3); W.p.set(-dx * 3, 25, -dz * 3); W.d.set(dx * 0.25 + sin(t * 9) * 0.12 * wild, 1, dz * 0.25 + cos(t * 7) * 0.12 * wild).normalize(); W.k = 5.5; W.turn = 7; W.gape = 1.05 * e; W.frill = e; W.open = 0.9 * e; W.glow = 1.7 * e; H.heave = e; shake(0.25 * e); trickle(dt * 90); return; }
      H.heave *= Math.exp(-3 * dt); W.glow = lerp(1.5, -1, ease((t - 1.5) / 3.4));
      if (t < 2.5) { const k = ease((t - 1.5) / 0.9); W.p.set(-dx * 2 + nx * 2 * sin(t * 2), lerp(25, 21.5, k), -dz * 2 + nz * 2 * sin(t * 2)); W.d.set(dx * 0.6 + nx * 0.4, lerp(0.9, -0.5, k), dz * 0.6 + nz * 0.4).normalize(); W.k = 2.8; W.turn = 2.4; W.gape = lerp(0.9, 0.35, k); W.frill = 1 - k; W.open = lerp(0.8, 0.15, k); W.lid = 0.55 * k; W.roll = 0.35 * k * s; return; }
      if (first('tip')) { A.copy(H.p); d0.copy(H.d); solid(false); sound('rumble'); }
      const k = clamp((t - 2.5) / 1.25), q = k * k, an = q * PI / 2, r = hypot(A.x, A.z), low2 = 1 - cos(an); H.lay = ease(k * 1.25);
      W.gape = lerp(0.35, 0.5, k); W.frill = 0; W.open = 0.1; W.roll = 0.35 * s; W.lid = t < 4.6 ? 0.5 : lerp(0.5, 1, ease((t - 4.6) / 1.1));
      if (t < 3.75) { v3.set(lerp(A.x, end.x, sin(an) ** 1.4), lerp(end.y, A.y, cos(an)) + sin(an * 2) * 1.5, lerp(A.z, end.z, sin(an) ** 1.4)); H.fly = v3; H.d.copy(d0).lerp(to, ease(k)).normalize(); W.d.copy(H.d); return; }
      const g = t - 3.75; v3.copy(end); v3.y += abs(sin(g * 8)) * 1.5 * Math.exp(-g * 6); H.fly = v3; W.d.copy(to); H.d.copy(to);
      if (first('crash')) { shake(0.9); sound('smash'); sound('slam'); for (let i = 0; i < 11; i++) { const p = P[i]; burst(p.x, p.z, low ? 3 : 6, 3, 9, 3.2, 5, 1.3); } burst(end.x + to.x * 6, end.z + to.z * 6, 14, 3, 12, 3.4, 5, 1.3); throwClods(end.x, end.z, 9, 4, 8, 14); }
      if (g > 0.5 && g < 1.7) { H.heave = 0.5 * sin((g - 0.5) / 1.2 * PI); if (Math.random() < dt * 22) { v1.set(0, -1, 9).applyMatrix4(headM); puff(v1.x, max(0.4, v1.y), v1.z, to.x * 5 + rnd(1, -1), 0.6, to.z * 5 + rnd(1, -1), 1.6, 1.2, 0.35); } } W.gape = lerp(0.5, 0.25, ease((g - 0.6) / 1.4));
      if (g > 2) { const w = ease((g - 2) / 3.6); H.drop = w * 10.5; const i = rnd(13) | 0, p = i > 11 ? H.p : P[i], e = rnd(TAU); if (w < 0.95 && Math.random() < dt * 45) puff(p.x + sin(e) * 3.4, 0.5, p.z + cos(e) * 3.4, sin(e), rnd(1.4, 0.4), cos(e), 2, 1.1, 0.42); close((g - 3.2) / 3); }
      return g > 6.4 ? ((J.over = true), true) : false;
    });
  }
  // the hole fills up again: k from 0 to 1
  function close(k) { if (k <= 0) return; ground.mound = 1 - ease(k); ground.crack = 1 - ease((k - 0.15) / 0.85); for (let i = 0; i < 10; i++) ground.slab[i] = 1 - ease(k * 1.6 - i * 0.06); }
  // Time is up: it looks round once more and slides back down.
  function retreat() {
    const first = once();
    go('leave', (t, dt) => {
      if (t < 1.1) { W.p.copy(F).multiplyScalar(2).addScaledVector(UP, 21); W.d.addScaledVector(X, sin(t * 5) * 0.8).normalize(); W.turn = 5; W.gape = 0.4 * sin(clamp(t / 1.1) * PI); return; }
      if (first('down')) { solid(false); sound('rumble'); burst(0, 0, 18, 4.4, 8, 3, 4, 1.2); }
      const k = clamp((t - 1.1) / 1.15); W.p.copy(F).setY(20); W.d.set(0, 1, 0); W.gape = 0; W.open = -0.1; W.frill = 0; W.spin = 0; H.sunk = max(H.sunk, k * k * (long() + 14)); if (k < 1) trickle(dt * 80); if (t < 3.6 && Math.random() < dt * 40) { const e = rnd(TAU); puff(sin(e) * 5, 1, cos(e) * 5, -sin(e) * 3, rnd(3, 1), -cos(e) * 3, 2.2, 1, 0.45); } close((t - 2) / 1.7);
      return t > 4 ? ((J.over = true), true) : false;
    });
  }

  const api = {
    group, headPos: new V3().copy(at).setY(at.y + 2), health: 1,   // the game keeps health at what is left of it, 0 to 1
    get ready() { return J.ready; }, get doing() { return J.name; },
    update(dt, t, target) {
      if (J.over) return false; dt = min(dt, 0.05); H.fly = null;
      foe.on = !!target; if (target) { foe.p.copy(target).sub(at); v0.copy(foe.p).sub(foe.was).multiplyScalar(1 / max(dt, 0.001)); if (v0.length() < 90) foe.v.lerp(v0, min(1, dt * 8)); foe.was.copy(foe.p); foe.d = hypot(foe.p.x, foe.p.z); foe.a = Math.atan2(foe.p.x, foe.p.z); }
      if (!J.dying) J.rage = clamp(J.rage + (api.health < 0.5 ? dt : -dt) / 1.6);
      F.set(sin(H.face), 0, cos(H.face)); X.set(cos(H.face), 0, -sin(H.face)); idle(dt, t); J.t += dt;
      if (J.act) { const was = J.act; if (was(J.t, dt) && J.act === was) { J.act = null; J.name = ''; J.stop = null; } }
      else if (J.ready && foe.on && env.land && !J.dying && (J.rest -= dt) < 0) { if (J.rage > 0 && !J.told) { J.told = true; J.last = 'roar'; roar(true); } else choose(); }
      // springs: how fast it gets to what it wants
      if (!way.on) {
        H.face += clamp(near(W.face, H.face) * 2, -W.spin, W.spin) * dt;
        if (H.fly) { H.v.copy(H.fly).sub(H.p).multiplyScalar(min(60, 1 / max(dt, 0.001))).clampLength(0, 60); H.p.copy(H.fly); } else { v0.copy(W.p).sub(H.p).multiplyScalar(W.k * W.k).addScaledVector(H.v, -2 * W.z * W.k); H.v.addScaledVector(v0, dt); H.p.addScaledVector(H.v, dt); H.d.lerp(W.d, min(1, dt * W.turn)).normalize(); }
        stand(dt, t);
      }
      const f = min(1, dt * 6), g = min(1, dt * (still ? 1.5 : 5)); H.gape += (W.gape - H.gape) * min(1, dt * 16); H.frill += (W.frill - H.frill) * f; H.open += (W.open - H.open) * f; H.lid += (W.lid - H.lid) * f; H.roll += (W.roll - H.roll) * min(1, dt * 9); H.glow += (W.glow - H.glow) * g;
      u.uDusty.value = max(0.14, u.uDusty.value - dt * 0.16); J.flinch = max(0, J.flinch - dt * 2.4); J.hurt = max(0, J.hurt - dt * 2.2); J.shown += (min(1, J.hurt * 1.6) - J.shown) * min(1, dt * (still ? 2 : 11)); u.uHurtAmt.value = J.shown * (still ? 0.1 : 0.36);
      pose(dt, t); seeMe(dt); things(dt, t); markTick(dt); drift(dt); if (H.sunk < 6 && Math.random() < dt * 9) trickle(1); tex.needsUpdate = true;
      v0.set(0, 0, 3).applyMatrix4(headM); if (v0.y > 1) api.headPos.copy(v0).add(at); else api.headPos.copy(at).setY(at.y + 2);
      return true;
    },
    // a red ring on the ground that fills up; cb runs at the moment it is full
    telegraph(x, z, r, wait, cb) { mark(x - at.x, z - at.z, r, wait, 0, cb); },
    // you hit it: it flinches and loses some sand. Many hits in a row keep it tinted instead of blinking.
    flash() { J.hurt = min(1, J.hurt + 0.62); if (J.flinch > 0 || way.on || !J.ready) return; J.flinch = 1; H.v.addScaledVector(F, -7); H.v.y -= 3; trickle(14, 0, 9); },
    die() { if (!J.dying) finish(perish); },
    // it was not beaten in time
    leave() { if (!J.dying) finish(retreat); },
    dispose() { solid(false); scene.remove(group); geo.dispose(); mat.dispose(); thin.dispose(); depth.dispose(); tex.dispose(); dg.dispose(); dm.dispose(); pic.dispose(); marks.forEach(q => { q.m.geometry.dispose(); q.m.material.dispose(); }); },
  };
  // whatever it was doing stops; from below the sand it comes up first
  function finish(how) { J.dying = true; J.ready = false; if (J.stop) { J.stop(); J.stop = null; } marks.forEach(unmark); balls.forEach(b => { b.on = false; }); humps.want = 0; holes.forEach(h => { h.want = 0; }); H.gulp = -9; if (way.on || H.sunk > 8) { way.on = false; if (how === retreat) { J.name = 'leave'; H.sunk = long() + 14; } else rise(); const up = J.act; J.act = (t, dt) => { if (how === retreat || up(t, dt)) how(); }; } else how(); }
  stand(0, 0); come();   // (it has to know how long it is before it can hide all of it)
  // The browser gets its shaders ready on the side, so the game doesn't stand still for them. It is still under the sand by then.
  if (env.compile) { const show = () => { group.visible = true; }; group.visible = false; setTimeout(show, 1200); mesh.material = [mat, thin]; env.compile(group).then(show, show); mesh.material = mat; }
  return api;
}
