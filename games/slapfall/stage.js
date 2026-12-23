// Slapfall's tournament: 91 six-sided stone tiles above the evening clouds. They fall one after another, roughly from the outside in.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { rng, shade, pick, noise } from '../ocrng/kit.js';
import { frame } from '../ocrng/builds.js';
import { createLand, VOID } from './land.js';
import { hash } from './rules.js';
import { grainy } from './lobby-hand.js';
import { Cloths, canvas, piece, stitch, gloveShape, CREAM, MUSTARD } from './cloth.js';

const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, atan2, sqrt, PI } = Math, RINGS = 5, GAP = 14.3, WIDE = 13.9, R = WIDE / sqrt(3), BOX = { studs: 'none', solid: false }, WARN = 1.6, DROP = 48;
// where every tile is, from the middle outwards
export const TILES = []; for (let q = -RINGS; q <= RINGS; q++) for (let p = -RINGS; p <= RINGS; p++) { const s = -q - p, ring = max(abs(q), abs(p), abs(s)); if (ring <= RINGS) TILES.push({ q, p, ring, x: GAP * (q + p / 2), z: GAP * p * 0.8660254 }); }
TILES.sort((a, b) => a.ring - b.ring || atan2(a.z, a.x) - atan2(b.z, b.x)); TILES.forEach((t, i) => { t.i = i; });

// For each tile the second after the start at which it falls. The same seed always gives the same answer.
export function fallTimes(seed) {
  const n = TILES.length, out = new Array(n), roll = (i, k) => hash((seed | 0) * 131 + i, k) / 4294967296, k = hash(seed | 0, 77) % 6, last = [0, 1 + k, 1 + (k + 1) % 6];   // the middle and two neighbours stay longest
  if (roll(1, 5) < 0.5) last.reverse(); last.forEach((i, j) => { out[i] = 130 + j * 8; });
  TILES.filter(t => !last.includes(t.i)).map(t => [t.i, t.ring + (roll(t.i, 3) - 0.5) * 3.4]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).forEach(([i], j, L) => { const u = j / (L.length - 1); out[i] = Math.round((13.6 + 108.4 * Math.pow(u, 0.86) + (j && j < L.length - 1 ? (roll(i, 9) - 0.5) * 0.8 : 0)) * 100) / 100; });
  return out;
}

const facets = g => { const o = g.index ? g.toNonIndexed() : g; o.computeVertexNormals(); return o; }, hex = (d, turn = 0) => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6 + turn; s[i ? 'lineTo' : 'moveTo'](cos(a) * d, sin(a) * d); } s.closePath(); return s; };
// a flat raised piece on the tile, its top at y 0
const inlay = (k, shape, color, h = 0.2) => k.geo(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 5 }).rotateX(-PI / 2), { y: -h - 0.05 }, color, { colorAt: (x, y, z) => shade(color, 0.88 + 0.24 * noise(x * 0.8 + 20, z * 0.8 + 20, 3)) });
const ring = (d0, d1) => { const s = hex(d1), h = new THREE.Path(); hex(d0).getPoints().reverse().forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](p.x, p.y)); s.holes.push(h); return s; };
const poly = P => { const s = new THREE.Shape(); P.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; }, at = (a, d) => [cos(a) * d, sin(a) * d];
const S = ['#cbbda5', '#bcae95', '#d6c9b1', '#afa088'];
const PATTERNS = [
  (k, r) => { inlay(k, ring(4.2, 5.5), S[2]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; inlay(k, poly([at(a - 0.42, 3.85), at(a + 0.42, 3.85), at(a + 0.32, 1.9), at(a - 0.32, 1.9)]), i % 2 ? '#a9604a' : S[1]); } inlay(k, hex(1.5), S[2]); },
  k => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; inlay(k, poly([at(a, 0.3), at(a + 0.42, 2.9), at(a, 5.5), at(a - 0.42, 2.9)]), i % 2 ? S[2] : '#c2984f'); const b = a + PI / 6; inlay(k, poly([at(b, 3.6), at(b + 0.2, 4.7), at(b - 0.2, 4.7)]), S[3]); } },
  (k, r) => { for (const [d0, d1, n, o] of [[0, 1.4, 6, 0], [1.6, 3.4, 10, 0.2], [3.6, 5.6, 16, 0.1]]) for (let i = 0; i < n; i++) { const g = 0.1 / d1, a = i / n * TAU + o + g, b = (i + 1) / n * TAU + o - g, m = (a + b) / 2; inlay(k, poly([at(a, max(0.12, d0)), at(a, d1), at(m, d1 * 1.01), at(b, d1), at(b, max(0.12, d0))]), d0 > 3 && i % 4 === 0 ? '#5d8a80' : pick(r, S)); } },
  k => { const a = new THREE.Shape(), d = 5.6; a.absarc(0, 0, d, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, d - 0.8, 0, TAU, true); a.holes.push(h); inlay(k, a, S[3]); const g = gloveShape(2.35); k.geo(new THREE.ExtrudeGeometry(g, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 5 }).translate(-0.4, 3.3, 0).rotateX(-PI / 2), { y: -0.25 }, '#e0d2b8', { colorAt: (x, y, z) => shade('#ddcfb4', 0.9 + 0.2 * noise(x + 9, z + 9, 2)) }); inlay(k, poly([[-1.75, 3.35], [0.95, 3.35], [0.95, 4.05], [-1.75, 4.05]]), '#a9604a'); },
  k => { for (let j = -3; j <= 3; j++) for (const e of [-1, 1]) { const y = j * 1.55, w = min(5.3, 6.3 - abs(y) * 0.62); inlay(k, poly([[0.06 * e, y - 0.55], [w * e, y + 0.2], [w * e, y + 1.05], [0.06 * e, y + 0.45]].map(([a, b]) => [a, b - 0.25])[e > 0 ? 'slice' : 'reverse']()), (j + 9) % 3 === 0 ? '#5d8a80' : S[(j + 8) % 3]); } },
  k => { inlay(k, hex(5.6, PI / 6), S[1]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; inlay(k, poly([at(a + 0.14, 5.75), at(a + TAU / 6 - 0.14, 5.75), at(a + TAU / 12, 5.95)]), S[2]); } k.tube(Array.from({ length: 60 }, (_, i) => { const w = i / 59; return [cos(w * 15) * (0.4 + w * 4.1), -0.06, sin(w * 15) * (0.4 + w * 4.1)]; }), Array(60).fill(0.13), '#a9604a', { n: 5 }); },
];

export async function build(kit, o = {}) {
  const still = !!o.still, low = kit.low, land = createLand(RINGS * GAP + 12), r = rng(4711), n = TILES.length, place = { land, kill: -70, sky: 'stage', targets: [], spawns: [], on: null, tiles: TILES }; grainy(kit);
  // which spots belong to which tile
  const mine = TILES.map(() => []); for (let j = 0; j < land.NZ; j++) for (let i = 0; i < land.NX; i++) { const x = land.X0 + (i + 0.5) * land.S, z = land.Z0 + (j + 0.5) * land.S; let best = 1e9, t = null; for (const q of TILES) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < best) { best = d; t = q; } } const dx = abs(x - t.x), dz = abs(z - t.z); if (max(dx, dx * 0.5 + dz * 0.8660254) < WIDE / 2 + 0.55) mine[t.i].push(j * land.NX + i); }
  const ground = (i, on) => { for (const c of mine[i]) land.H[c] = on ? 0 : VOID; }; TILES.forEach((_, i) => ground(i, true));
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, x = cos(a) * 36, z = sin(a) * 36; place.spawns.push({ x, y: 0, z, ry: atan2(-x, -z) }); }

  // ---------- the tiles: six patterns, each one mesh that is drawn many times ----------
  const kinds = PATTERNS.map((pat, v) => { const q = rng(50 + v), m = kit.moving(k => {
    const side = S[(v + 1) % 4]; k.geo(facets(new THREE.CylinderGeometry(R - 0.12, R, 0.16, 6)), { y: -0.22 }, '#94836a'); inlay(k, ring(R - 1.0, R - 0.06), shade(side, 1.08), 0.16); k.geo(facets(new THREE.CylinderGeometry(R, R, 0.78, 6)), { y: -0.69 }, side, { colorAt: (x, y) => shade(side, y > 0 ? 0.98 : 0.86) });
    k.geo(facets(new THREE.CylinderGeometry(R - 0.35, R - 0.5, 0.5, 6)), { y: -1.3 }, '#80705a'); k.geo(facets(new THREE.CylinderGeometry(R - 0.1, R - 0.9, 1.5, 6)), { y: -2.3 }, shade(side, 0.82), { colorAt: (x, y) => shade(side, y > 0 ? 0.84 : 0.66) }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; k.slab(cos(a) * (R - 0.75), -2.9, sin(a) * (R - 0.75), 1.5, 2.5, 1.5, shade(side, 0.92), { ...BOX, ry: -a, taper: 1.06, cut: 0.16 }); }
    let y = -3, d = R - 1; for (let i = 0; i < 4; i++) { const h = 1.7 + q() * 1.7, d1 = d * (0.62 + q() * 0.16), c = shade('#8d7860', 0.96 - i * 0.12); k.geo(facets(new THREE.CylinderGeometry(d, d1, h, 7 - i % 2)), { x: (q() - 0.5) * 0.9, y: y - h / 2, z: (q() - 0.5) * 0.9, ry: q() * 3 }, c, { colorAt: (a, b, e) => shade(c, (b > 0 ? 1 : 0.78) * (0.9 + 0.2 * noise(a * 2 + 9, e * 2 + 9, v)) ) }); y -= h * 0.9; d = d1; }
    for (let i = 0; i < 5; i++) { const a = q() * TAU, e = R * (0.35 + q() * 0.4), h = 2 + q() * 3.4; k.geo(facets(new THREE.CylinderGeometry(1.1 + q() * 0.7, 0.12, h, 5)), { x: cos(a) * e, y: -3 - h / 2, z: sin(a) * e, ry: q() * 3 }, pick(q, ['#87735b', '#7a6750', '#927e64'])); } for (let i = 0; i < 4; i++) { const a = q() * TAU, e = R * 0.6; k.tube([[cos(a) * e, -3, sin(a) * e], [cos(a) * e * 0.95, -6 - q() * 2, sin(a) * e * 0.95], [cos(a + 0.2) * e * 0.75, -9 - q() * 3, sin(a + 0.2) * e * 0.75]], [0.28, 0.18, 0.05], '#6b5640', { n: 5 }); }
    pat(k, q); for (let i = 0; i < 5; i++) { const a = i / 6 * TAU + PI / 6 + q() * 0.9, e = (R - 0.4) * 0.92; if (q() < 0.55) k.slab(cos(a) * e, -0.14, sin(a) * e, 0.9 + q(), 0.16, 0.6 + q() * 0.4, '#77863f', { ...BOX, ry: q() * 3 }); }
  }); m.removeFromParent(); return m; });
  const list = TILES.map((t, i) => ({ t, v: (i * 5 + (hash(i, 2) % 3)) % 6, turn: (hash(i, 8) % 6) * TAU / 6, slot: 0, y: 0, state: 0, hid: false, px: 0, pz: 0, tip: 0, ax: r() * TAU })), count = [0, 0, 0, 0, 0, 0]; for (const q of list) q.slot = count[q.v]++;
  const meshes = kinds.map((m, v) => { const i = new THREE.InstancedMesh(m.geometry, m.material, count[v]); i.receiveShadow = !low; i.frustumCulled = false; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return kit.live(i); });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const put = q => { Q.setFromAxisAngle(UP, q.turn); if (q.tip) Q.premultiply(Q2.setFromAxisAngle(A.set(cos(q.ax), 0, sin(q.ax)), q.tip)); meshes[q.v].setMatrixAt(q.slot, M.compose(P.set(q.t.x + q.px, q.y, q.t.z + q.pz), Q, ONE)); meshes[q.v].instanceMatrix.needsUpdate = true; }; list.forEach(put);

  // cracks that run over a tile before it falls, and the crumbs that go with it
  const crackGeo = (() => { const V = [], q = rng(8); for (let i = 0; i < 7; i++) { let a = i / 7 * TAU + q() * 0.5, x = 0, z = 0, w = 0.3; const go = (a0, len, w0) => { let u = x, v = z, b = a0, ww = w0; for (let k = 0; k < len; k++) { b = a0 + (q() - 0.5) * 1.3; const L = 1.1 + q() * 0.5, u1 = u + cos(b) * L, v1 = v + sin(b) * L, w1 = ww * 0.78, nx = -sin(b), nz = cos(b); if (hypot(u1, v1) > R - 0.9) break; V.push(u + nx * ww, 0, v + nz * ww, u1 + nx * w1, 0, v1 + nz * w1, u1 - nx * w1, 0, v1 - nz * w1, u + nx * ww, 0, v + nz * ww, u1 - nx * w1, 0, v1 - nz * w1, u - nx * ww, 0, v - nz * ww); if (k === 1 && len > 4) { const s = [x, z]; x = u1; z = v1; go(b + (q() < 0.5 ? 0.9 : -0.9), 3, w1 * 0.7); [x, z] = s; } u = u1; v = v1; ww = w1; } }; go(a, 6, w * 0.55); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); return g; })();
  const NC = 8, cracks = new THREE.InstancedMesh(crackGeo, new THREE.MeshBasicMaterial({ color: '#1f1711', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), NC), NB = 70, bits = new THREE.InstancedMesh(facets(new THREE.IcosahedronGeometry(0.55, 0)), new THREE.MeshLambertMaterial({ color: '#a8987e' }), NB); cracks.frustumCulled = bits.frustumCulled = false; bits.castShadow = !low; kit.live(cracks); kit.live(bits);
  const B = Array.from({ length: NB }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, a: r() * 6, s: 0 })); let nextBit = 0; const crumb = (t, k, up) => { for (let i = 0; i < k; i++) { const b = B[nextBit++ % NB], a = r() * TAU, d = R * (0.5 + r() * 0.45); Object.assign(b, { x: t.x + cos(a) * d, y: up ? 0.2 : -2, z: t.z + sin(a) * d, vx: cos(a) * r() * 3, vy: up ? 3 + r() * 5 : -r() * 3, vz: sin(a) * r() * 3, s: 0.4 + r() * 1.1 }); } }, none = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---------- around it: broken columns that float in a circle, with fire bowls and banners ----------
  const art = canvas(256, 512, g => { const out = e => (d = 0) => { g.beginPath(); g.moveTo(6 + e + d, 4 + e + d); g.lineTo(250 - e + d, 4 + e + d); g.lineTo(250 - e + d, 430 - e + d); g.lineTo(128 + d, 502 - e * 1.4 + d); g.lineTo(6 + e + d, 430 - e + d); g.closePath(); }; piece(g, out(0), '#8f3524', { seed: 4 }); stitch(g, out(14), MUSTARD, 4); const m = (d = 0) => { g.beginPath(); gloveShape(62).getPoints(6).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](128 - p.x - d - 0, 330 + p.y + d)); g.closePath(); }; piece(g, m, CREAM, { lift: 4, seed: 12 }); stitch(g, m, '#b9a47c', 3, [9, 7]); g.save(); g.translate(88, 338); piece(g, () => { g.beginPath(); g.rect(-4, 0, 88, 26); }, MUSTARD, { lift: 3, box: [-4, 0, 88, 26] }); g.restore(); }), hang = new Cloths();
  const far = RINGS * GAP + 24; for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + PI / 6, x = cos(a) * far, z = sin(a) * far, ry = atan2(-x, -z), h0 = -16, f = frame(kit, x, h0, z, ry), q = rng(i + 3), H = 30 + (i % 3) * 5; f.slab(0, -3, 0, 9.5, 3, 9.5, '#9c8b70', { solid: false, cut: 0.3, bottom: true }); f.geo(facets(new THREE.CylinderGeometry(5, 0.7, 11, 7)), { y: -8.4 }, '#85725a', { colorAt: (b, c) => shade('#85725a', c > 0 ? 1 : 0.7) }); f.slab(0, 0, 0, 7.4, 1.6, 7.4, S[1], { solid: false, cut: 0.2, taper: 0.9 });
    let y = 1.6; while (y < H) { const h = 4 + q() * 2.4; f.tube([[0, y, 0], [0, y + h - 0.12, 0]], [2.7, 2.62], pick(q, S), { n: 12, facet: 0.06 }); f.tube([[0, y + h - 0.12, 0], [0, y + h, 0]], [2.4, 2.4], '#6f5f49', { n: 12 }); y += h; } f.slab(0, y, 0, 6.2, 1, 6.2, S[2], { solid: false, cut: 0.2, taper: 1.1, bottom: true }); f.slab(0, y + 1, 0, 7.2, 1.1, 7.2, S[0], { solid: false, cut: 0.16, bottom: true });
    f.tube([[0, y + 2.1, 0], [0, y + 2.6, 0], [0, y + 3.6, 0], [0, y + 4, 0]], [0.9, 1.6, 2.6, 2.7], '#4f4538', { n: 12 }); f.tube([[0, y + 3.7, 0], [0, y + 3.75, 0]], [2.45, 2.4], '#3a2418', { n: 12, cap: true, capColor: '#ff8a3a', emit: 0.9 }); const T = f.p(0, y + 4, 0); flame(kit, T[0], T[1], T[2], still); kit.lamp(T[0], T[1] + 2, T[2], { color: '#ff9c4e', r: 40, p: 1, always: true, glow: 15, k: 0.4 });
    f.tube([[-3.6, y - 1.2, 3], [3.6, y - 1.2, 3]], [0.22, 0.22], '#7d5535', { n: 6, cap: true }); for (const e of [-1, 1]) f.beam([e * 2, y - 0.2, 2], [e * 2, y - 1.2, 3], 0.2, 0.2, '#7d5535'); hang.add({ p: f.p(0, y - 1.15, 3.05), ry, w: 6.4, h: 13, sway: still ? 0.2 : 0.8, ph: i * 1.3 });
  }
  kit.live(hang.mesh(art, { glow: 0.16 }));

  // ---------- a round ----------
  let times = null, start = null;
  place.round = (seed, at) => { if (at === null || at === undefined) { start = null; times = null; } else { start = at; times = fallTimes(seed); } for (const q of list) { q.state = 0; ground(q.t.i, true); } };
  place.fallAt = i => (times ? start + times[i] : Infinity);
  place.update = (dt, t) => {
    let used = 0;
    for (const q of list) {
      const e = times ? t - start - times[q.t.i] : -999, was = q.state;
      if (e >= 0) { if (was < 2) { q.state = 2; ground(q.t.i, false); if (e < 0.6) { if (place.on) place.on('crumble', q.t.x, 0, q.t.z); crumb(q.t, 9, false); } } if (q.hid) continue; q.y = -0.5 * DROP * e * e - e * 2; q.tip = min(1.2, e * e * 0.42); q.px = q.pz = 0; if (q.y < -170) { q.hid = true; q.y = -400; } put(q); }
      else if (e >= -WARN) { if (was < 1) { q.state = 1; if (e < -WARN + 0.6) { if (place.on) place.on('crack', q.t.x, 0, q.t.z); crumb(q.t, 5, true); } } const k = 1 + e / WARN, s = still ? 0 : 0.05 + k * 0.13; q.px = sin(t * 41 + q.ax) * s; q.pz = cos(t * 47 + q.ax * 2) * s; q.y = -k * 0.25; q.tip = still ? 0 : sin(t * 33 + q.ax) * 0.004 * (1 + k); put(q); if (used < NC) { const g = 0.25 + 0.75 * min(1, k * 1.5); cracks.setMatrixAt(used++, M.compose(P.set(q.t.x + q.px, q.y + 0.045, q.t.z + q.pz), Q.setFromAxisAngle(UP, q.ax), A.set(g, 1, g))); } }
      else if (q.y || q.tip || q.px) { q.hid = false; q.px = q.pz = 0; if (q.y < -60) q.y = -60; q.y += -q.y * (1 - Math.exp(-dt * 5)); q.tip *= Math.exp(-dt * 6); if (q.y > -0.02) q.y = q.tip = 0; put(q); }   // back from below
    }
    for (let i = used; i < NC; i++) cracks.setMatrixAt(i, none); cracks.instanceMatrix.needsUpdate = true;
    B.forEach((b, i) => { if (b.y < -140) { bits.setMatrixAt(i, none); return; } b.vy -= 40 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += dt * 3; bits.setMatrixAt(i, M.compose(P.set(b.x, b.y, b.z), Q.setFromAxisAngle(A.set(0.6, 0.5, 0.62), b.a), A.set(b.s, b.s * 0.7, b.s))); }); bits.instanceMatrix.needsUpdate = true;
  };
  place.dispose = () => art.dispose();
  return place;
}
// a calm fire: three leaves of flame that lean a little
function flame(kit, x, y, z, still) { const m = kit.moving(k => { for (const [c, w, h, n] of [['#ff7a2a', 1.7, 4.2, 7], ['#ffb347', 1.2, 3.1, 6], ['#ffe6a0', 0.7, 1.9, 5]]) k.geo(new THREE.ConeGeometry(w, h, n), { y: h / 2 - 0.2 }, c, { emit: 1 }); }, { shadow: false }); m.position.set(x, y, z); kit.animate((dt, t) => { const s = still ? 0.02 : 0.07; m.scale.set(1 + sin(t * 3.1 + x) * s, 1 + sin(t * 4.3 + z) * s * 1.8, 1 + cos(t * 3.4 + z) * s); m.rotation.y = t * 0.5 + x; }); }
