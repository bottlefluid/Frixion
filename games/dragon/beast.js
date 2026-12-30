// Dragon Dance: a dragon. Its head is a model, its body a tube of cloth that is laid anew along the way the head took, and
// under every piece walks somebody who carries it on a pole. new Beast(kit, scene, { look, cap }).
//   put(x, z, yaw)   lay it down straight   step(x, z)  the head went on to here    draw(t, dt, o)  lay the body, move the legs
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { lit } from '../ocrng/card.js';
const { sin, cos, max, min, abs, hypot, PI, floor, atan2, sqrt } = Math, Q = { solid: false };
export const PIECE = 4.2, FIRST = 5.4, HIGH = 7.6, GAP = .7;     // how long a piece is, how far the first carrier is behind the head, how high they hold it, how far two points of its way are apart
export const LOOKS = {
  red: { back: '#c3211d', edge: '#f4b52e', belly: '#f3dba4', fin: '#f2a51f', hair: '#1f7a55', skin: '#c3211d', shirt: '#c8302a', legs: '#f0b437', horn: '#f4d58a' },
  blue: { back: '#1d5fa0', edge: '#cfe6f2', belly: '#e6eef0', fin: '#7fc4de', hair: '#e8f1f4', skin: '#1f69ae', shirt: '#2a6fae', legs: '#e3ecef', horn: '#dfe9ee' },
};
// scales, belly and the cloth of the fins, side by side in one picture
function cloth(k, L) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), w = 128 / 4, h = 22; g.fillStyle = L.edge; g.fillRect(0, 0, 128, 512);
  for (let j = 15; j >= -1; j--) for (let i = -1; i < 5; i++) { const x = (i + (j % 2 ? .5 : 0)) * w + w / 2, y = j * h; g.beginPath(); g.moveTo(x - w * .48, y); g.lineTo(x - w * .48, y + h * .7); g.quadraticCurveTo(x - w * .4, y + h * 1.5, x, y + h * 1.62); g.quadraticCurveTo(x + w * .4, y + h * 1.5, x + w * .48, y + h * .7); g.lineTo(x + w * .48, y); g.closePath(); g.fillStyle = L.back; g.fill(); g.strokeStyle = L.edge; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + h * .4); g.lineTo(x, y + h * 1.2); g.stroke(); }
  g.fillStyle = L.belly; g.fillRect(0, 340, 128, 72); g.strokeStyle = 'rgba(120,70,20,.35)'; g.lineWidth = 4; for (let x = 16; x < 128; x += 32) { g.beginPath(); g.moveTo(x, 340); g.quadraticCurveTo(x + 10, 376, x, 412); g.stroke(); } g.fillStyle = L.edge; g.fillRect(0, 334, 128, 8);
  g.fillStyle = L.fin; g.fillRect(0, 412, 128, 100); const q = g.createLinearGradient(0, 412, 0, 512); q.addColorStop(0, L.back); q.addColorStop(.5, L.fin); q.addColorStop(1, '#fff0bd'); g.fillStyle = q; g.fillRect(0, 412, 128, 100); g.strokeStyle = 'rgba(110,30,10,.3)'; g.lineWidth = 3; for (let x = 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 412); g.lineTo(x, 512); g.stroke(); }
  const t = k.keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// the head: its neck at (0, 0, 0), looking towards +z
function skull(k, L) {
  const G = { of: 'gloss' }, gold = L.edge, low = k.low;
  k.soft(0, -1.2, .4, 3.9, 3.1, 4.4, 1.4, L.skin, G); k.soft(0, -.55, 3.9, 3, 1.5, 4.4, .7, L.skin, G); k.ball(0, -.1, 5.7, 2.5, 1.5, 1.7, gold, G); for (const s of [-1, 1]) { k.ball(s * .62, .42, 6.05, .95, .95, .95, gold, G); k.ball(s * .66, .55, 6.45, .4, .4, .3, '#3a120d', { n: 8 }); }
  // the lip runs around the mouth, with teeth under it
  k.tube([[-1.75, -.62, .9], [-1.62, -.62, 3.6], [-1.2, -.5, 5.5], [0, -.42, 6.35], [1.2, -.5, 5.5], [1.62, -.62, 3.6], [1.75, -.62, .9]], .3, gold, { bend: 4, n: 8, ...G }); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.cyl(s * (1.52 - i * i * .018), -1.25, 1.6 + i * .68, .02, .72, '#fffaf0', { ...Q, r1: .2, n: 7, cut: 0 }); k.cyl(s * 1.02, -1.75, 5.45, .03, 1.3, '#fffaf0', { ...Q, r1: .27, n: 8, cut: 0 }); k.cyl(s * .4, -1.05, 6.02, .02, .55, '#fffaf0', { ...Q, r1: .17, n: 7, cut: 0 }); }
  // eyes under burning brows
  for (const s of [-1, 1]) { k.ball(s * 1.28, .9, 2.25, 1.7, 1.7, 1.5, '#fffdf4', { glow: .55 }); k.ball(s * 1.44, 1.3, 2.83, .84, .84, .5, '#1a0d08', { n: 12, of: 'gloss' }); k.ball(s * 1.32, 1.72, 3.02, .26, .26, .18, '#ffffff', { n: 7, glow: 1 }); k.ring(s * 1.28, 1.74, 2.38, 1.02, gold, { t: .15, ry: s * .16 }); k.tube([[s * .35, 2.1, 3], [s * 1.2, 2.95, 2.7], [s * 2.2, 2.9, 1.7]], [.34, .4, .16], gold, { bend: 3, n: 8, ...G }); for (let i = 0; i < 4; i++) k.leaf(s * (.9 + i * .42), 2.8, 2.5 - i * .32, 1.7, .66, L.fin, { ry: s * (2.5 - i * .3), up: 1.3, droop: .9, two: '#fff0bd' }); }
  // antlers, ears, the red ball on its brow
  for (const s of [-1, 1]) { k.tube([[s * .95, 1.6, .6], [s * 1.35, 3.6, -.6], [s * 1.7, 4.9, -2.2], [s * 2.3, 5.4, -3.7]], [.42, .36, .27, .08], L.horn, { bend: 4, n: 8, ...G }); k.tube([[s * 1.42, 3.8, -.8], [s * 2.35, 4.7, -.5], [s * 2.6, 5.6, .1]], [.27, .2, .05], L.horn, { bend: 3, n: 7, ...G }); k.tube([[s * 1.66, 4.75, -2], [s * 1.5, 5.7, -2.5], [s * 1.5, 6.5, -2.4]], [.22, .15, .05], L.horn, { bend: 3, n: 7, ...G }); k.leaf(s * 1.85, 1.4, -.1, 2.5, 1.25, L.skin, { ry: s * 1.95, up: .55, droop: .7, two: gold }); }
  k.ball(0, 1.7, 1.7, 1.3, 1.3, 1.3, '#e8321f', { glow: .35, n: 14 }); k.ring(0, 2.3, 1.75, .85, gold, { t: .16, rx: -.5 });
  // the mane: three rows of locks around the neck, and curls on the cheeks
  for (let r = 0; r < 3; r++) for (let i = 0, n = low ? 7 : 11; i < n; i++) { const a = (i / (n - 1) - .5) * 4.3, R = 1.95 + r * .22; k.at(0, .3, -1 - r * .75, { rz: -a }, q => q.leaf(0, R, 0, 3.1 - r * .3, 1.15, r % 2 ? gold : L.hair, { ry: PI, up: .95 - r * .16, droop: 1.1, two: r % 2 ? '#fff0bd' : L.fin })); }
  for (const s of [-1, 1]) { k.ring(s * 1.98, -.35, 1.1, .74, gold, { t: .2, ry: s * PI / 2, ...G }); k.ball(s * 1.92, -.55, 1.1, .5, .5, .5, L.hair, { n: 9 }); k.tube([[s * .95, .3, 5.9], [s * 2.6, .7, 6.6], [s * 3.6, 1.9, 5.7], [s * 4.4, 1.5, 4.2], [s * 5, 2.2, 2.9]], [.17, .15, .12, .08, .03], gold, { bend: 4, n: 6, ...G }); }
}
// the lower jaw, hung up at (0, 0, 0)
function jaw(k, L) {
  const gold = L.edge; k.soft(0, -.95, 2.2, 2.7, .85, 4.8, .4, L.skin, { of: 'gloss' }); k.quad([-1.1, .02, 4.3], [1.1, .02, 4.3], [1.25, .02, .2], [-1.25, .02, .2], '#8c1d22'); k.tube([[-1.4, -.1, .2], [-1.35, -.1, 2.8], [-.95, -.1, 4.4], [0, -.05, 4.85], [.95, -.1, 4.4], [1.35, -.1, 2.8], [1.4, -.1, .2]], .24, gold, { bend: 4, n: 7, of: 'gloss' });
  k.tube([[0, .1, .6], [0, .38, 2.4], [0, .3, 4], [0, -.1, 5.3]], [.5, .55, .45, .12], '#ea5a5e', { bend: 3, n: 8 }); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) k.cyl(s * (1.3 - i * i * .03), 0, .9 + i * .72, .17, .6, '#fffaf0', { ...Q, r1: .02, n: 7, cut: 0 }); k.cyl(s * .72, 0, 4.42, .2, .85, '#fffaf0', { ...Q, r1: .02, n: 7, cut: 0 }); }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.4; k.leaf(sin(a) * 1.15, -.75, 1.6 + cos(a) * 2.7, 2.3, .8, i % 2 ? '#fff0bd' : L.hair, { ry: a, up: -.7, droop: .9, two: '#fffaf0' }); }
}
// somebody who carries: 5 tall, holding a pole up. The legs are of their own (leg)
function carrier(k, L) {
  k.soft(0, 1.9, 0, 1.25, 1.6, .8, .3, L.shirt); k.box(0, 1.95, 0, 1.28, .28, .84, L.legs, Q); k.ball(0, 3.55, .02, 1.05, 1.15, 1.02, '#e8b48c', { n: 12 }); k.ball(0, 4.1, -.05, 1.12, .72, 1.12, '#241812', { n: 12 }); k.cyl(0, 4.03, 0, .58, .24, L.shirt, { ...Q, n: 12 }); for (const s of [-1, 1]) { k.ball(s * .22, 3.98, .49, .12, .16, .08, '#1d130e', { n: 6 }); k.tube([[s * .62, 3.25, 0], [s * .72, 3.35, .5], [s * .1, s > 0 ? 4.6 : 3.7, .82]], [.22, .2, .16], L.shirt, { bend: 2, n: 7 }); k.ball(s * .06, s > 0 ? 4.5 : 3.6, .84, .38, .38, .38, '#e8b48c', { n: 8 }); }
  k.tube([[.25, 3.3, -.42], [.5, 2.7, -.7]], [.12, .05], L.legs, { n: 5 }); k.tube([[0, 2.4, .84], [0, HIGH, .3]], .13, '#7a4c22', { n: 7, of: 'wood' });
}
const leg = (k, L) => { k.tube([[0, 0, 0], [0, -1, .06], [0, -1.75, -.04]], [.32, .27, .2], L.legs, { bend: 2, n: 8 }); k.soft(0, -2.05, .12, .46, .34, .84, .14, '#2a1c17'); };

const M = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ');
export class Beast {
  constructor(k, scene, { look = 'red', cap = 110 } = {}) {
    const L = this.look = LOOKS[look], low = k.low; this.k = k; this.cap = cap; this.n = 8; this.way = []; this.along = 0; this.lift = 0; this.size = 1; this.mouth = 0; this.root = new THREE.Group(); scene.add(this.root); this.off = [];
    const part = (f, parent = this.root) => { const m = k.moving(q => f(q, L), { parent }); m.frustumCulled = false; return m; };
    this.head = new THREE.Group(); this.root.add(this.head); part(skull, this.head); this.jaw = part(jaw, this.head); this.jaw.position.set(0, -1, .6);
    const many = (f, n) => { const m = part(f); m.removeFromParent(); const i = new THREE.InstancedMesh(m.geometry, m.material, n); i.frustumCulled = false; i.castShadow = m.castShadow; i.receiveShadow = false; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(i); this.off.push(i); return i; };
    this.people = many(carrier, cap + 1); this.legs = many(leg, cap * 2 + 2);
    // the body: rings of the tube, then a crest on its back and a fringe on both sides
    const r = this.rings = low ? 2 : 3, s = this.sides = low ? 8 : 12, N = this.max = cap * r + 1, W = s + 1, per = this.per = W + 6, pos = this.pos = new Float32Array(N * per * 3), nor = this.nor = new Float32Array(N * per * 3), uv = new Float32Array(N * per * 2), ix = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < per; j++) { const o = (i * per + j) * 2; uv[o] = i / r; uv[o + 1] = 1 - (j < W ? abs(j / s * 2 - 1) * .8 : (j - W) % 2 ? .99 : .82); }
    for (let i = 0; i < N - 1; i++) { const a = i * per, b = a + per; for (let j = 0; j < s; j++) ix.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1); for (let f = 0; f < 3; f++) { const q = W + f * 2; ix.push(a + q, b + q, b + q + 1, a + q, b + q + 1, a + q + 1); } } this.each = s * 6 + 18;
    const g = this.geo = new THREE.BufferGeometry(); for (const [n, a, d] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, d)); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix);
    const map = this.map = cloth(k, L); this.k = k; this.mat = k.keep(lit({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: .3, side: THREE.DoubleSide, roughness: .75 })); this.body = new THREE.Mesh(g, this.mat); this.body.frustumCulled = false; this.body.castShadow = true; this.root.add(this.body);
    this.tail = part(q => { for (let i = 0; i < 9; i++) q.leaf(0, 0, 0, 4.4 - abs(i - 4) * .4, 1.2, i % 2 ? L.edge : L.hair, { ry: PI + (i - 4) * .16, up: .25 + abs(i - 4) * .05, droop: .5, two: i % 2 ? '#fff0bd' : L.fin }); q.ball(0, -.5, -.2, 1.1, 1.1, 1.1, L.edge, { n: 10, of: 'gloss' }); });
  }
  // all colours along its back (one of the Owner's effects)
  rainbow(on) {
    if (on && !this.bow) { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 1024, 0); for (let i = 0; i < 8; i++) g.drawImage(this.map.image, i * 128, 0); for (let i = 0; i <= 12; i++) f.addColorStop(i / 12, `hsl(${i * 30 % 360}, 90%, 56%)`); g.globalCompositeOperation = 'hue'; g.fillStyle = f; g.fillRect(0, 0, 1024, 512); const t = this.bow = this.k.keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(1 / 8, 1); }
    this.mat.map = this.mat.emissiveMap = on ? this.bow : this.map;
  }
  // its way: points GAP apart, the newest first: x, z and how high it flew there. along: how far behind the head the first one is
  put(x, z, yaw) { this.x = x; this.z = z; this.way = []; this.along = 0; for (let i = 0; i < 1200; i++) this.way.push([x - sin(yaw) * i * GAP, z - cos(yaw) * i * GAP, 0]); }
  step(x, z) { const w = this.way; this.x = x; this.z = z; let q = w[0], d = hypot(x - q[0], z - q[1]); while (d >= GAP) { const n = [q[0] + (x - q[0]) * GAP / d, q[1] + (z - q[1]) * GAP / d, this.lift]; w.unshift(n); q = n; d = hypot(x - q[0], z - q[1]); } this.along = d; const keep = floor((this.length() + 30) / GAP); if (w.length > keep + 40) w.length = keep; }
  length() { return FIRST + this.n * PIECE; }
  at(s, o) { const w = this.way, d = s - this.along; if (d <= 0) { const k = this.along ? s / this.along : 0; o[0] = this.x + (w[0][0] - this.x) * k; o[1] = this.z + (w[0][1] - this.z) * k; o[2] = this.lift + (w[0][2] - this.lift) * k; return o; } const i = min(w.length - 2, floor(d / GAP)), k = min(1, d / GAP - i), a = w[i], b = w[i + 1]; o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; return o; }
  // the nearest point of its body to (x, z), from s behind the head on: { s, d }
  near(x, z, from = 0, to = this.length(), h = 0) { const w = this.way, a = max(0, floor((from - this.along) / GAP)), b = min(w.length, floor((to - this.along) / GAP)); let best = 1e9, at = -1; for (let i = a; i < b; i += 2) { if (abs(w[i][2] - h) > 5) continue; const d = (w[i][0] - x) ** 2 + (w[i][1] - z) ** 2; if (d < best) { best = d; at = i; } } return { d: at < 0 ? 1e9 : sqrt(best), s: at * GAP + this.along }; }
  high(s, t, h = 0) { return (HIGH + (this.still ? 0 : sin(s * .3 - t * 4.4) * 1.05 * min(1, .35 + s / 26))) * this.size + h; }
  // o: { yaw, still, run (0 to 1), hide (blinking), flying }
  draw(t, dt, { yaw = 0, still = false, run = .6, hide = false } = {}) {
    this.still = still; const k = this.size, len = this.length() * 1, r = this.rings, s = this.sides, W = s + 1, per = this.per, n = min(this.max, this.n * r + 1), pos = this.pos, nor = this.nor, a = [0, 0, 0], b = [0, 0, 0], step = (len - 1.4) / (n - 1), rad = 1.62 * k;
    this.root.visible = !hide; this.head.position.set(this.x, this.high(0, t, this.lift), this.z); this.head.scale.setScalar(k); E.set(still ? 0 : -cos(-t * 4.4) * .1, yaw, still ? 0 : sin(t * 2.1) * .06, 'YXZ'); this.head.quaternion.setFromEuler(E); this.jaw.rotation.x = .1 + this.mouth * .55 + (still ? 0 : max(0, sin(t * 5.2)) * .14);
    let o = 0, lx = 0, ly = 0, lz = 0; for (let i = 0; i < n; i++) {
      const d = 1.4 * k + i * step; this.at(max(0, d - .7), a); this.at(d + .7, b); const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = this.high(d, t, (a[2] + b[2]) / 2), y1 = this.high(d - .7, t, a[2]), y2 = this.high(d + .7, t, b[2]); let tx = a[0] - b[0], tz = a[1] - b[1], ty = y1 - y2; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const f = hypot(tx, tz) || 1, sx = tz / f, sz = -tx / f, ux = -ty * tx / f, uy = f, uz = -ty * tz / f;      // (s: to its left, u: up)
      const e = (n - 1 - i) / r, w = rad * min(1, .82 + i * .06) * min(1, .3 + e * .16), g = 1 + (i % r ? .035 : 0);
      for (let j = 0; j <= s; j++) { const q = (j / s * 2 - 1) * PI, p = cos(q), v = sin(q), X = sx * v + ux * p, Y = uy * p, Z = sz * v + uz * p; pos[o] = x + X * w * g; pos[o + 1] = y + Y * w * .95 * g; pos[o + 2] = z + Z * w * g; nor[o] = X; nor[o + 1] = Y; nor[o + 2] = Z; o += 3; }
      const c = [1.5, .75, 1.1][i % 3] * k * min(1, .4 + e * .2); for (const [p, v, h, oy] of [[.96, 0, c, 1], [-.3, .95, .95 * k, -.9], [-.3, -.95, .95 * k, -.9]]) for (const m of [0, 1]) { const X = sx * v + ux * p, Y = uy * p, Z = sz * v + uz * p, z1 = m * h; pos[o] = x + X * w + (v ? sx * v * z1 * .45 : ux * z1 - tx * z1 * .5); pos[o + 1] = y + Y * w * .95 + oy * z1; pos[o + 2] = z + Z * w + (v ? sz * v * z1 * .45 : uz * z1 - tz * z1 * .5); nor[o] = v ? sx * v : sx * .5; nor[o + 1] = v ? .3 : .8; nor[o + 2] = v ? sz * v : sz * .5; o += 3; }
      if (i === n - 1) { lx = x; ly = y; lz = z; this.tail.position.set(x, y, z); this.tail.rotation.set(0, atan2(tx, tz), 0); this.tail.scale.setScalar(k); }
    }
    const G = this.geo; for (const x of ['position', 'normal']) { const q = G.attributes[x]; if (q.clearUpdateRanges) q.clearUpdateRanges(); q.needsUpdate = true; } G.setDrawRange(0, (n - 1) * this.each);
    // the carriers
    const all = min(this.cap, this.n) + 1; let c = 0; for (let i = 0; i < all; i++) { const d = i ? FIRST + (i - 1) * PIECE + 1 : .2; this.at(max(0, d - .8), a); this.at(d + .8, b); if (a[2] + b[2] > 2.4) continue;     // (nobody holds what flies)
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, ry = i ? atan2(a[0] - b[0], a[1] - b[1]) : yaw, ph = t * (7 + run * 6) + i * 1.9, up = still ? 0 : abs(sin(ph)) * .28, y = max(0, (this.high(d, t) - HIGH * k) * .55) + up * k; S.setScalar(k); E.set(.08 + run * .1, ry, 0, 'YXZ'); M.compose(P.set(x, y, z), R.setFromEuler(E), S); this.people.setMatrixAt(c, M);
      for (const s of [0, 1]) { const g = still ? 0 : sin(ph + s * PI) * (.45 + run * .5), v = s ? .33 : -.33; E.set(g, ry, 0, 'YXZ'); M.compose(P.set(x + cos(ry) * v * k, 2.05 * k + y, z - sin(ry) * v * k), R.setFromEuler(E), S); this.legs.setMatrixAt(c * 2 + s, M); } c++; }
    this.people.count = c; this.legs.count = c * 2;
    this.people.instanceMatrix.needsUpdate = this.legs.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.root.removeFromParent(); this.geo.dispose(); this.off.forEach(i => i.dispose()); }
}
