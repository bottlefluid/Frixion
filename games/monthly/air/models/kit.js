// The kit the planes are built with (f22.js, f35.js): smooth lines, nets of points, a painter for their skin, wheels, missiles, seat and pilot.
// A plan is in metres: s behind the tip of the nose, y up, z out from the middle; what is built for the right side is mirrored to the left.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export { THREE };
export const { sin, cos, tan, min, max, abs, hypot, sqrt, floor, round, PI, atan2 } = Math, TAU = PI * 2, R = PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), merge = (...l) => [...new Set(l.flat().map(v => round(v * 1e4) / 1e4))].sort((a, b) => a - b);
// A smooth line through [x, y] points that never swings past one of them
export function curve(p) {
  const n = p.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, u = 1 - t; return p[i][1] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + p[i + 1][1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1); };
}
export const V = (...a) => new THREE.Vector3(...a), grid = (A, B, f) => A.map((a, i) => B.map((b, j) => f(a, b, i, j))), r4 = v => round(v * 1e4) / 1e4;
// how thick a wing is along its depth c, half of it; a zigzag edge, as on every door of the real ones
export const foil = c => max(0, 1 - abs(2 * clamp(c) ** .82 - 1) ** 2.1);
export const saw = (z, a, b, n, d) => { const t = clamp((z - a) / (b - a)) * n, f = t - floor(t); return d * (1 - abs(2 * f - 1)); };
export const C = { dark: '#1b1d20', well: '#c9ccc9', steel: '#a9adb0', hull: '#8b9298', edge: '#a0a6aa', black: '#101113', burnt: '#4b4744', rubber: '#17181a', seat: '#2c2f2b', suit: '#565c45', white: '#d9dbd8' };

// ================ paint and panel lines ================
// maps: [x, y in the picture, first metre across] by name, px: pixels a metre
export function painter(detail, { px: PX, maps: MAPS, paint: PAINT, sweep: SWEEP }) {
  const N = 4096 * detail, cv = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }), [C, B] = cv.map(c => c.getContext('2d')); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const at = m => { const [x, y, o] = MAPS[m]; for (const g of [C, B]) g.setTransform(PX * detail, 0, 0, PX * detail, (x + 1) * detail, (y + 1 - o * PX) * detail); };
  C.fillStyle = PAINT.light; C.fillRect(0, 0, N, N); B.fillStyle = '#fff'; B.fillRect(0, 0, N, N);
  const path = (g, p, shut) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (shut) g.closePath(); };
  // a gap between two panels: dark in the paint, deep in the relief, with a little dirt behind it
  const line = (p, w = .012, a = .75, shut = false) => { for (const [g, c, l, k] of [[C, '#30363b', w * 3, a * .1], [C, PAINT.line, w * .75, a * .8], [B, '#000', w * .8, min(1, a * 1.1)]]) { g.save(); g.globalAlpha = k; g.strokeStyle = c; g.lineWidth = l; g.lineJoin = 'miter'; path(g, p, shut); g.stroke(); g.restore(); } };
  const fill = (p, c, a = 1) => { C.save(); C.globalAlpha = a; C.fillStyle = c; path(C, p, true); C.fill(); C.restore(); }, tint = (p, k) => fill(p, k > 0 ? '#ffffff' : '#20262c', abs(k));
  const soft = (x, y, rx, ry, c, a, turn = 0) => { C.save(); C.translate(x, y); C.rotate(turn); C.scale(rx, ry); const g = C.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c); g.addColorStop(.55, c + 'd0'); g.addColorStop(1, c + '00'); C.globalAlpha = a; C.fillStyle = g; C.beginPath(); C.arc(0, 0, 1, 0, TAU); C.fill(); C.restore(); };
  // a sprayed patch: a rounded outline with a soft border (drawn far outside, only its shadow lands here, which every browser can do)
  const patch = (p, a = 1, blur = .1) => { C.save(); const m = C.getTransform(), far = N * 2; C.globalAlpha = a; C.shadowColor = PAINT.dark; C.shadowBlur = blur * PX * detail; C.shadowOffsetX = far; C.fillStyle = PAINT.dark; C.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f); C.beginPath(); const n = p.length, h = (i, j) => [(p[i % n][0] + p[j % n][0]) / 2, (p[i % n][1] + p[j % n][1]) / 2]; C.moveTo(...h(n - 1, 0)); for (let i = 0; i < n; i++) C.quadraticCurveTo(...p[i], ...h(i, i + 1)); C.closePath(); C.fill(); C.restore(); };
  const clip = (p, fn) => { C.save(); path(C, p, true); C.clip(); fn(); C.restore(); };
  const zig = (a, b, n, d) => { const out = []; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, o = i % 2 ? d : 0; out.push([a[0] + dx * t - dy / l * o, a[1] + dy * t + dx / l * o]); } return out; };
  const hatch = (x0, x1, y0, y1) => { const e = min((x1 - x0) * .4, (y1 - y0) * .5 * SWEEP), m = (y0 + y1) / 2; return y0 < .12 || x1 - x0 < .5 ? [[x0, y0], [x1 - e, y0], [x1, m], [x1 - e, y1], [x0, y1], [x0 + e, m]] : [[x0, y0], [x1 - e, y0], [x1, y1], [x0 + e, y1]]; };   // a door whose ends run along with the wing's edges
  const door = (x0, x1, y0, y1, w = .009) => { const p = hatch(x0, x1, y0, y1); tint(p, (rnd() - .5) * .08); line(p, w, .5, true); };
  const grain = (x0, x1, y0, y1, n) => { for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rnd()), y = lerp(y0, y1, rnd()), l = .12 + rnd() * .7; C.globalAlpha = .035 + rnd() * .035; C.fillStyle = rnd() < .55 ? '#2a3036' : '#e8ecee'; C.fillRect(x, y, l, .004 + rnd() * .013); } C.globalAlpha = 1; for (let i = 0; i < n / 3; i++) soft(lerp(x0, x1, rnd()), lerp(y0, y1, rnd()), .1 + rnd() * .35, .05 + rnd() * .14, rnd() < .5 ? '#3a4046' : '#c9ced1', .05); };
  const done = () => { const T = cv.map((c, i) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; }); return { map: T[0], bump: T[1] }; };
  return { N, C, B, rnd, at, path, line, fill, tint, soft, patch, clip, zig, hatch, door, grain, done };
}
export const uvOf = (maps, px) => (m, a, b) => { const [x, y, o] = maps[m]; return [(x + a * px + 1) / 4096, 1 - (y + (b - o) * px + 1) / 4096]; };

// ================ building ================
export class Yard {
  constructor(mid, uv) { this.parts = new Map(); this.mid = mid; this.uv = uv; this.move = [0, 0]; this.even = .8; this.hard = .8; }
  // from the plan to the world, g: right (1) or left (-1) side; move: shifts everything that is added along s and y
  W([s, y, z], g = 1) { return [z * g, y + this.move[1], s + this.move[0] - this.mid]; }
  // name*: one for each side. at: what it turns around, axis: how (both on the plan, for the right side)
  part(name, at = [this.mid, 0, 0], axis = null, parent = null) { for (const g of name.endsWith('*') ? [1, -1] : [1]) this.parts.set(name.replace('*', g > 0 ? 'R' : 'L'), { at: this.W(at, g), axis: axis && V(axis[2] * g, axis[1], axis[0]).multiplyScalar(g).normalize(), parent: parent && parent.replace('*', g > 0 ? 'R' : 'L'), mats: {} }); return this; }
  bin(name, mat, g) { const n = name.replace('*', g > 0 ? 'R' : 'L'); if (!this.parts.has(n)) this.part(n); const m = this.parts.get(n).mats; return m[mat] || (m[mat] = { pos: [], uv: [], col: [] }); }
  tri(b, p, t, c) { for (let i = 0; i < 3; i++) { b.pos.push(...p[i]); b.uv.push(...(t ? t[i] : [0, 0])); b.col.push(...(Array.isArray(c[0]) ? c[i] : c)); } }
  // A net of points n[i][j], seen from `out`. o: map (which picture), pick(i, j): only these squares, color (or a function of a point), one: only the right side, thick + back: a plate with an inside
  net(name, mat, n, out, o = {}) {
    const I = n.length - 1, J = n[0].length - 1, pick = o.pick || (() => true), col = p => (typeof o.color === 'function' ? o.color(p) : o.color || [1, 1, 1]);
    const uv = o.map === 'hud' ? p => [p[2] / .084 * .25 + .5, 1 - (.5 + .25 * (.945 - p[1]) / .28)] : o.map ? p => this.uv(o.map, ...(o.map === 'side' ? [p[0], -p[1]] : o.uv ? o.uv(p) : [p[0], p[2]])) : null, sign = (() => { let q = 0; for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) if (pick(i, j)) { const a = n[i][j], b = n[i + 1][j + 1], c = n[i + 1][j], d = n[i][j + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], w = typeof out === 'function' ? out(a) : out; q += (u[1] * v[2] - u[2] * v[1]) * w[0] + (u[2] * v[0] - u[0] * v[2]) * w[1] + (u[0] * v[1] - u[1] * v[0]) * w[2]; } return q > 0 ? 1 : -1; })();
    const quad = (a, b, c, d, m, s, t, k) => { for (const g of o.one ? [1] : [1, -1]) { const B = this.bin(name, m, g), f = s * g > 0, q = f ? [a, d, c, b] : [a, b, c, d], P = q.map(p => this.W(p, g)), T = t && q.map(t), K = q.map(k); for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) { const e1 = hypot(P[x][0] - P[y][0], P[x][1] - P[y][1], P[x][2] - P[y][2]), e2 = hypot(P[y][0] - P[z][0], P[y][1] - P[z][1], P[y][2] - P[z][2]), e3 = hypot(P[x][0] - P[z][0], P[x][1] - P[z][1], P[x][2] - P[z][2]); if (min(e1, e2, e3) > 1e-5) this.tri(B, [P[x], P[y], P[z]], T && [T[x], T[y], T[z]], [K[x], K[y], K[z]]); } } };
    const cells = []; for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) if (pick(i, j)) { cells.push([i, j]); if (!o.only) quad(n[i][j], n[i + 1][j], n[i + 1][j + 1], n[i][j + 1], mat, sign, uv, col); }
    if (o.thick || o.deep) {   // an inside, `thick` behind it (or `deep`: a whole hollow, seen from outside), and the rim between the two
      const nor = (i, j) => { const a = n[max(0, i - 1)][j], b = n[min(I, i + 1)][j], c = n[i][max(0, j - 1)], d = n[i][min(J, j + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (hypot(...x) || 1) * sign; return x.map(q => q / l); };
      const inn = n.map((r, i) => r.map((p, j) => { if (o.deep) return p.map((q, k) => q + o.deep[k]); const m = nor(i, j); return p.map((q, k) => q - m[k] * o.thick); })), far = o.deep ? new Set(inn.flat()) : null, base = o.backColor || [.8, .82, .82], k2 = q => (far?.has(q) ? base.map(v => v * .3) : base), edge = new Set(n.flat()), k3 = q => (edge.has(q) ? (o.deep ? base.map(v => v * .5) : [.2, .21, .22]) : k2(q)), has = (i, j) => (i >= 0 && j >= 0 && i < I && j < J && pick(i, j)) || !!o.more?.(i, j);   // the rim starts dark, so that no light line shows round a closed door; more: squares that another net goes on with
      for (const [i, j] of cells) { quad(inn[i][j], inn[i + 1][j], inn[i + 1][j + 1], inn[i][j + 1], o.back || 'paint', o.deep ? sign : -sign, null, k2); const rim = (p, q, P, Q, s) => quad(p, q, Q, P, o.back || 'paint', s * (o.deep ? -1 : 1) * sign, null, k3); if (!has(i - 1, j)) rim(n[i][j], n[i][j + 1], inn[i][j], inn[i][j + 1], 1); if (!has(i + 1, j)) rim(n[i + 1][j], n[i + 1][j + 1], inn[i + 1][j], inn[i + 1][j + 1], -1); if (!has(i, j - 1)) rim(n[i][j], n[i + 1][j], inn[i][j], inn[i + 1][j], -1); if (!has(i, j + 1)) rim(n[i][j + 1], n[i + 1][j + 1], inn[i][j + 1], inn[i + 1][j + 1], 1); }
    }
    return this;
  }
  // Something thin with an upper and a lower net (wings, tails, flaps) and walls where it was cut
  leaf(name, a, b, up, o = {}) {
    const dn = up.map(v => -v), pick = o.pick || (() => true), I = a.length - 1, J = a[0].length - 1, has = (i, j) => i >= 0 && j >= 0 && i < I && j < J && pick(i, j), wall = (p, q, P, Q, out) => this.net(name, o.wall || 'paint', [[p, q], [P, Q]], out, { color: o.wallColor || [.16, .17, .18], one: o.one });
    this.net(name, o.mat || 'skin', a, up, { map: o.map || 'top', uv: o.uv, pick, one: o.one, color: o.color }); this.net(name, o.mat2 || o.mat || 'skin', b, dn, { map: o.map2 || o.map || 'bot', uv: o.uv, pick, one: o.one, color: o.color2 || o.color });
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) if (pick(i, j)) { const e = (x, y, u, v) => { const l = hypot(...[0, 1, 2].map(k => a[x][y][k] - b[x][y][k])) + hypot(...[0, 1, 2].map(k => a[u][v][k] - b[u][v][k])); if (l > .002) { const c = [0, 1, 2].map(k => (a[i][j][k] + a[i + 1][j + 1][k]) / 2), m = [0, 1, 2].map(k => (a[x][y][k] + a[u][v][k]) / 2 - c[k]); wall(a[x][y], a[u][v], b[x][y], b[u][v], m); } }; if (!has(i - 1, j)) e(i, j, i, j + 1); if (!has(i + 1, j)) e(i + 1, j, i + 1, j + 1); if (!has(i, j - 1)) e(i, j, i + 1, j); if (!has(i, j + 1)) e(i, j + 1, i + 1, j + 1); }
    return this;
  }
  // three.js shapes, made along the plan's axes: x is s, y is y, z is z
  put(name, mat, geo, color, o = {}) {
    if (o.turn) geo.rotateX(o.turn[0]).rotateY(o.turn[1]).rotateZ(o.turn[2]); if (o.at) geo.translate(...o.at); const g0 = geo.index ? geo.toNonIndexed() : geo, p = g0.attributes.position; color = new THREE.Color(color).toArray();
    for (const g of o.one ? [1] : [1, -1]) { const B = this.bin(name, mat, g); for (let i = 0; i < p.count; i += 3) { const q = [0, 1, 2].map(k => this.W([p.getX(i + k), p.getY(i + k), p.getZ(i + k)], g)); this.tri(B, g > 0 ? [q[0], q[2], q[1]] : q, null, color); } } geo.dispose(); return this;
  }
  rod(name, mat, a, b, r, color, o = {}) { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(o.r2 ?? r, r, d.length(), o.n || 14, 1, !!o.open); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); return this.put(name, mat, g, color, { ...o, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] }); }
  // turned on a lathe around the line from `a` along `d`: [[how far along, radius], ...]
  lathe(name, mat, a, d, prof, color, o = {}) { const g = new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(max(r, 1e-4), x)), o.n || 28); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...d).normalize())); return this.put(name, mat, g, color, { ...o, at: a }); }
  box(name, mat, c, l, color, o = {}) { const b = min(o.b ?? .012, ...l.map(v => v * .3)), w = l[0] / 2 - b, h = l[1] / 2 - b, s = new THREE.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: l[2] - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -l[2] / 2 + b); return this.put(name, mat, g, color, { ...o, at: c }); }
  // a flat piece with an outline on the plan's s and y, from z0 to z1
  slab(name, mat, pts, z0, z1, color, o = {}) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false }); g.translate(0, 0, z0); return this.put(name, mat, g, color, o); }
  build(mats) {
    const root = new THREE.Group(), out = {}; for (const [n, p] of this.parts) { const g = out[n] = new THREE.Group(); g.name = n; g.userData.axis = p.axis; const a = p.parent ? this.parts.get(p.parent).at : [0, 0, 0]; g.position.set(p.at[0] - a[0], p.at[1] - a[1], p.at[2] - a[2]); g.userData.rest = g.position.clone(); for (const m in p.mats) { const e = new THREE.Mesh(solid(p.mats[m], p.at, m === 'skin' ? this.even : this.hard), mats[m]); e.castShadow = e.receiveShadow = !/glass|canopy|flame|sign/.test(m); g.add(e); } }
    for (const [n, p] of this.parts) (p.parent ? out[p.parent] : root).add(out[n]); return [root, out];
  }
}
// Rounds the light over edges up to about 37 degrees (`even`: the cosine), keeps the sharper ones, and joins equal corners
function solid({ pos, uv, col }, at, even = .8) {
  const n = pos.length / 9, F = new Float32Array(n * 3), near = new Map(), key = i => `${round(pos[i * 3] * 5e3)},${round(pos[i * 3 + 1] * 5e3)},${round(pos[i * 3 + 2] * 5e3)}`;
  for (let i = 0; i < n; i++) { const o = i * 9, a = [0, 1, 2].map(k => pos[o + 3 + k] - pos[o + k]), b = [0, 1, 2].map(k => pos[o + 6 + k] - pos[o + k]); F[i * 3] = a[1] * b[2] - a[2] * b[1]; F[i * 3 + 1] = a[2] * b[0] - a[0] * b[2]; F[i * 3 + 2] = a[0] * b[1] - a[1] * b[0]; for (let v = 0; v < 3; v++) { const k = key(i * 3 + v); (near.get(k) || near.set(k, []).get(k)).push(i); } }
  const P = [], N = [], U = [], C = [], ix = [], seen = new Map();
  for (let v = 0; v < n * 3; v++) { const i = floor(v / 3), f = [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]], l = hypot(...f) || 1; let x = 0, y = 0, z = 0; for (const j of near.get(key(v))) { const m = hypot(F[j * 3], F[j * 3 + 1], F[j * 3 + 2]) || 1; if ((f[0] * F[j * 3] + f[1] * F[j * 3 + 1] + f[2] * F[j * 3 + 2]) / (l * m) > even) { x += F[j * 3]; y += F[j * 3 + 1]; z += F[j * 3 + 2]; } }
    const m = hypot(x, y, z) || 1, d = [pos[v * 3] - at[0], pos[v * 3 + 1] - at[1], pos[v * 3 + 2] - at[2], x / m, y / m, z / m, uv[v * 2], uv[v * 2 + 1], col[v * 3], col[v * 3 + 1], col[v * 3 + 2]], k = d.map(q => round(q * 1e4)).join(); let w = seen.get(k); if (w === undefined) { w = P.length / 3; seen.set(k, w); P.push(d[0], d[1], d[2]); N.push(d[3], d[4], d[5]); U.push(d[6], d[7]); C.push(d[8], d[9], d[10]); } ix.push(w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}

// ================ pieces every plane has ================
// a wheel lying around the axle's line: tyre with grooves, a rim with holes and bolts
export const wheel = (y, n, [s, h, z], r, w, out, o = {}) => { const W2 = w / 2; y.lathe(n, 'rubber', [s, h, z], [0, 0, 1], [[-W2 * .8, r * .6], [-W2 * .98, r * .72], [-W2, r * .84], [-W2 * .86, r * .95], [-W2 * .64, r * .99], [-W2 * .42, r], [-W2 * .4, r * .975], [-W2 * .34, r * .975], [-W2 * .32, r], [-W2 * .05, r], [-W2 * .04, r * .975], [W2 * .04, r * .975], [W2 * .05, r], [W2 * .32, r], [W2 * .34, r * .975], [W2 * .4, r * .975], [W2 * .42, r], [W2 * .64, r * .99], [W2 * .86, r * .95], [W2, r * .84], [W2 * .98, r * .72], [W2 * .8, r * .6]], C.rubber, { n: 40, ...o });
    for (const g of [1, -1]) { y.lathe(n, 'paint', [s, h, z], [0, 0, g], [[W2 * .8, r * .61], [W2 * .86, r * .56], [W2 * .55, r * .52], [W2 * .45, r * .3], [W2 * .75, r * .24], [W2 * .85, r * .12], [W2 * .85, 0]].map(([a, q]) => [a, q]), C.white, { n: 32, ...o }); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU, x = s + cos(t) * r * .42, v = h + sin(t) * r * .42; y.rod(n, 'paint', [x, v, z + g * W2 * .4], [x, v, z + g * W2 * .54], r * .062, '#2a2c2e', { n: 10, ...o }); const u = t + .35; y.rod(n, 'metal', [s + cos(u) * r * .18, h + sin(u) * r * .18, z + g * W2 * .6], [s + cos(u) * r * .18, h + sin(u) * r * .18, z + g * W2 * .84], r * .022, '#7d8184', { n: 6, ...o }); } } };
// a missile: a lathed body with its bands, and fins around it
export const missile = (y, n, [s, h, z], L, r, bands, seeker, one = true) => { y.lathe(n, 'paint', [s, h, z], [1, 0, 0], [[0, 0], [.01, r * .12], [.1, r * .42], [.25, r * .75], [.42, r * .95], [.5, r], [L - .01, r], [L, r * .82], [L - .04, r * .5], [L - .04, 0]].map(([a, q]) => [seeker && a < .5 ? a * .35 : a, q]), '#c3c8ca', { n: 20, one }); for (const [a, c] of bands) y.rod(n, 'paint', [s + a, h, z], [s + a + .05, h, z], r + .0015, c, { n: 20, one }); };
export const fins = (y, n, [s, h, z], pts, r, turn, c, one = true) => { for (let i = 0; i < 4; i++) { const t = turn + i * PI / 2; y.slab(n, 'paint', pts.map(([a, b]) => [s + a, r * .9 + b]), -.006, .006, c, { turn: [t, 0, 0], at: [0, h, z], one }); } };
// Words and signs lie 2 mm over the skin and follow it. f(a, b): a point on the plan, a to its right, b upwards
export const decal = (y, SIGN) => (name, mat, key, f, w, h, nx, ny, g, out) => { const q = SIGN[key], I = range(0, 1, nx), J = range(0, 1, ny), n = grid(I, J, (a, b) => f((a - .5) * w, (b - .5) * h)); const B = y.bin(name, mat, g), uv = (a, b) => [(q[0] + q[2] * a) / 1024, 1 - (q[1] + q[3] * (1 - b)) / 1024];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = P.map(([u, v]) => { const a = n[u][v], o = out(a), l = hypot(...o); return y.W(a.map((c, k) => c + o[k] / l * .003), g); }), t = P.map(([u, v]) => uv(I[u], J[v])); y.tri(B, [p[0], p[1], p[2]], [t[0], t[1], t[2]], [1, 1, 1]); y.tri(B, [p[0], p[2], p[3]], [t[0], t[2], t[3]], [1, 1, 1]); } };
export function seat(y) {
  // the ejection seat: two rails, a pan, a back with cushions, a box for the head, belts and the yellow handles
  y.box('body', 'paint', [5.58, .22, .17], [.1, 1.02, .05], '#3b3f3a', { turn: [0, 0, -.24] }); y.box('body', 'paint', [5.16, -.02, 0], [.52, .3, .44], '#34383a', { one: true, b: .03 }); y.box('body', 'paint', [5.2, -.2, 0], [.36, .12, .3], '#26292b', { one: true, b: .01 }); y.box('body', 'paint', [5.14, .15, 0], [.46, .07, .4], C.seat, { one: true, b: .025 }); y.box('body', 'paint', [5.47, .37, 0], [.1, .62, .4], C.seat, { one: true, b: .03, turn: [0, 0, -.24] }); for (const h of [.2, .36, .52]) y.box('body', 'paint', [5.4 + (h - .2) * .25, h, 0], [.03, .13, .32], '#3c4038', { one: true, b: .012, turn: [0, 0, -.24] });
  y.box('body', 'paint', [5.61, .8, 0], [.16, .32, .3], '#2b2e30', { one: true, b: .035, turn: [0, 0, -.18] }); y.box('body', 'paint', [5.53, .85, 0], [.05, .18, .22], '#41463d', { one: true, b: .02, turn: [0, 0, -.18] }); y.rod('body', 'paint', [5.68, .8, .185], [5.68, 1, .15], .022, '#8b8f8c', { n: 8 }); y.put('body', 'paint', new THREE.TorusGeometry(.045, .011, 6, 14), '#e0b721', { at: [4.93, .19, .06], turn: [0, PI / 2, .3] });
}
export function pilotIn(y) {
  y.part('pilot'); const suit = C.suit, o = { n: 14 }, ball = (at, r, c, sx = 1, sy = 1, sz = 1, one = false) => y.put('pilot', 'paint', new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz), c, { at, one });
  // sitting leaned back; arms to the stick and the throttles, legs under the panel
  y.lathe('pilot', 'paint', [5.24, .16, 0], [.2, 1, 0], [[0, 0], [.01, .14], [.12, .155], [.3, .17], [.44, .165], [.52, .11], [.57, .07], [.6, 0]].map(([a, r]) => [a, r]), suit, { one: true, n: 20 }); y.box('pilot', 'paint', [5.2, .5, .075], [.1, .24, .07], '#3d4232', { b: .02, turn: [0, 0, -.2] }); y.box('pilot', 'paint', [5.2, .36, 0], [.12, .05, .27], '#2a2c26', { one: true, b: .015 }); y.rod('pilot', 'paint', [5.33, .72, .1], [5.2, .5, .09], .013, '#23251f', o);
  ball([5.33, .64, .19], .075, suit); y.rod('pilot', 'paint', [5.33, .63, .2], [5.14, .4, .29], .057, suit, { ...o, r2: .046 }); ball([5.14, .4, .29], .047, suit); y.rod('pilot', 'paint', [5.14, .4, .29], [4.8, .38, .32], .045, suit, { ...o, r2: .034 }); ball([4.755, .385, .325], .043, '#4c4f40', 1.25, .9, .85);
  y.rod('pilot', 'paint', [5.22, .24, .09], [4.72, .26, .13], .085, suit, { ...o, r2: .066 }); ball([4.72, .26, .13], .066, suit); y.rod('pilot', 'paint', [4.72, .26, .13], [4.42, -.1, .13], .062, suit, { ...o, r2: .045 }); y.box('pilot', 'paint', [4.38, -.17, .13], [.27, .1, .1], '#1b1b1a', { b: .03 });
  const hx = 5.31, hy = .9; y.rod('pilot', 'paint', [5.35, .7, 0], [5.32, .84, 0], .058, '#c89b7b', { ...o, one: true }); ball([hx, hy, 0], .137, '#7f868a', 1.08, 1.02, .95, true); y.put('pilot', 'paint', new THREE.SphereGeometry(.06, 14, 10).scale(1, 1.15, .5), '#6d7478', { at: [hx + .015, hy - .045, .118] }); y.put('pilot', 'visor', new THREE.SphereGeometry(.142, 20, 12, 0, PI, 1.02, .82).rotateY(-PI / 2), '#ffffff', { at: [hx - .012, hy + .012, 0], one: true });
  y.lathe('pilot', 'paint', [hx - .1, hy - .075, 0], [-1, -.35, 0], [[0, .07], [.045, .058], [.07, .04], [.085, 0]], '#35393a', { one: true, n: 16 }); y.lathe('pilot', 'paint', [hx - .165, hy - .115, 0], [-.4, -1, 0], [[0, .02], [.05, .022], [.1, .018]], '#262829', { one: true, n: 10 }); { const pts = [[hx - .19, hy - .2, .01], [hx - .16, hy - .34, .05], [hx - .02, hy - .44, .13], [hx + .08, hy - .52, .2]]; for (let i = 0; i < 3; i++) y.rod('pilot', 'paint', pts[i], pts[i + 1], .017, '#2b2d2e', { n: 8, one: true }); }
}

// Markings: the star with its bars, the letters on the tail, small words, the soft green light strips
export function signs(code, detail, unit = 'AF', serial = '26-149', ink = '#454c52', own = null) {
  const N = max(512, 1024 * detail), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.scale(N / 1024, N / 1024); g.fillStyle = g.strokeStyle = ink;
  const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * .382 : r; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); g.fill(); };
  g.lineWidth = 7; g.beginPath(); g.arc(256, 128, 84, 0, TAU); g.stroke(); star(256, 128, 80); for (const k of [-1, 1]) { g.strokeRect(256 + (k > 0 ? 86 : -210), 92, 124, 50); g.fillRect(256 + (k > 0 ? 86 : -210), 111, 124, 12); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 190px "Arial Narrow", Arial, sans-serif'; g.fillText(code, 256, 370, 440); g.font = '700 62px "Arial Narrow", Arial, sans-serif'; g.fillText(`${unit}  ${serial}`, 265, 520, 376);
  g.font = '700 46px Arial, sans-serif'; g.fillText('RESCUE', 700, 60); g.beginPath(); g.moveTo(520, 34); g.lineTo(520, 86); g.lineTo(580, 60); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(700, 130); g.lineTo(790, 280); g.lineTo(610, 280); g.closePath(); g.stroke(); g.font = '700 30px Arial, sans-serif'; g.fillText('JET', 700, 226); g.fillText('INTAKE', 700, 258); g.font = '700 40px Arial, sans-serif'; g.fillText('NO STEP', 700, 350);
  g.fillStyle = '#c4cba4'; g.fillRect(560, 420, 400, 60); g.strokeStyle = '#7d8269'; g.lineWidth = 5; g.strokeRect(562, 422, 396, 56);
  own?.(g, star);   // a plane's own sign, in the free corner at 560, 520 (400 by 400)
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const SIGN = { star: [36, 30, 440, 196], code: [36, 270, 440, 190], serial: [70, 480, 390, 80], rescue: [510, 26, 300, 68], intake: [600, 116, 200, 176], step: [600, 324, 200, 52], strip: [560, 420, 400, 60], own: [560, 520, 400, 400], art: [40, 600, 480, 240] };

// ================ materials ================
export const SKIN = 'float fz = abs(dot(normalize(normal), normalize(vViewPosition))); diffuseColor.rgb *= mix(1.22, .94, pow(fz, .6)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 1.0, .93), 1.0 - fz);';   // its coat looks lighter and warmer from the side
export function materials({ map, bump, sign, shown, clock, heat }) {
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const M = {
    skin: std({ map, bumpMap: bump, bumpScale: .55, metalness: .32, roughness: .5, vertexColors: false }), paint: std({ metalness: .1, roughness: .62 }), metal: std({ metalness: .85, roughness: .34 }), rubber: std({ metalness: 0, roughness: .92 }),
    canopy: new THREE.MeshPhysicalMaterial({ color: '#8c6c30', metalness: .9, roughness: .05, transparent: true, opacity: .46, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.7, specularColor: '#ffdf9e', depthWrite: false }), visor: std({ color: '#17191c', metalness: .8, roughness: .08 }), amber: std({ color: '#6b4d22', metalness: .92, roughness: .13 }), hud: std({ color: '#7fae8d', transparent: true, opacity: .1, metalness: .2, roughness: .05, side: THREE.DoubleSide, depthWrite: false }),
    screen: new THREE.MeshBasicMaterial({ map: shown, toneMapped: false }), lines: new THREE.MeshBasicMaterial({ color: '#8a8a8a', map: shown, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), glow: std({ color: '#1a1614', emissive: '#ffffff', emissiveIntensity: 0, roughness: .7 }), warm: new THREE.ShaderMaterial({ uniforms: { t: clock, k: heat }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color; varying float u; void main() { u = color.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t, k; varying float u; void main() { float a = k * (.62 * pow(max(0.0, 1.0 - u), 1.4) + .05) * (.94 + .06 * sin(t * 53.0 + u * 9.0)); gl_FragColor = vec4(mix(vec3(1.0, .5, .18), vec3(.95, .24, .07), u) * a, a); }' }), lamp: std({ metalness: .3, roughness: .15, emissive: '#fff1d2', emissiveIntensity: 0 }),
    sign: std({ map: sign, transparent: true, roughness: .55, metalness: .2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), strip: std({ map: sign, emissive: '#c9e88f', emissiveIntensity: 0, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    red: std({ emissive: '#ff2a1a', emissiveIntensity: 0, roughness: .2 }), green: std({ emissive: '#17e06a', emissiveIntensity: 0, roughness: .2 }), white: std({ emissive: '#ffffff', emissiveIntensity: 0, roughness: .2 }),
    flame: new THREE.ShaderMaterial({ uniforms: { t: clock, k: heat }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color; varying vec3 u; varying float f; void main() { u = color; vec4 p = modelViewMatrix * vec4(position, 1.0); f = abs(dot(normalize(normalMatrix * normal), normalize(p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float t, k; varying vec3 u; varying float f; void main() { if (u.z > .5) { float q = u.x, g = max(0.0, exp(-4.2 * q * q) - .015) * u.y * k * f * f * f * (.92 + .08 * sin(t * 41.0 + u.y * 20.0)); gl_FragColor = vec4(mix(vec3(1.0, .66, .34), vec3(.92, .3, .16), q) * g, 1.0); return; } float d = .5 + .5 * cos(u.x * 34.0 - .6), a = pow(max(0.0, 1.0 - u.x), 1.7) * k * smoothstep(-.02, .1, u.x + .02) * mix(.1, 1.0, f * f) * (.86 + .14 * sin(t * 47.0 + u.x * 30.0)); vec3 c = mix(vec3(.62, .38, .95), vec3(1.0, .5, .16), smoothstep(.0, .4, u.x)); c = mix(c, vec3(1.0, .86, .55), d * u.y * (1.0 - u.x)); gl_FragColor = vec4(c * a * (1.1 + u.y * (1.0 + 2.0 * d)), a); }' }),
  };
  M.glow.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); };   // every ember its own colour
  M.skin.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SKIN); };
  return M;
}
// The main wheels fold: from straight down to lying in the well, the tyre flat behind the door. to: the tyre's middle there (right side), tilt: how the well's wall leans, spin: how far the leg swings (to the front is plus)
export function folding(parts, to, tilt, spin) {
  const d = parts.wheelR.position, q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), spin)), at = V(...to).sub(d.clone().applyQuaternion(q)), none = new THREE.Quaternion();
  const L = [['gearR', 1], ['gearL', -1]].map(([n, g]) => ({ p: parts[n], a: parts[n].position.clone(), b: V(at.x * g, at.y, at.z), q: new THREE.Quaternion(q.x, q.y * g, q.z * g, q.w) }));
  return f => { for (const { p, a, b, q } of L) { p.position.lerpVectors(a, b, f); p.quaternion.slerpQuaternions(none, q, f); } };
}

// What fills a cockpit besides its screens: side panels with knobs, toggles, keys and guarded switches, stick, throttle, pedals, air outlets, panels on the walls with breakers, a lamp, handles and the canopy's hooks.
// from, to, top, z: the consoles; grip: where stick and throttle stand; wall(s, v): the side wall from the rail (0) to the floor (1); face(h): the front wall; vent: [height, z]
export function office(y, { from, to, top: T, z, grip, wall, face, fl, vent }) {
  const p = 'paint', B = 'body', key = '#4b5156', ink = '#a9b0b4', blk = '#141618', L = to - from;
  y.box(B, p, [(from + to) / 2, T - .15, z], [L, .3, .15], '#222527', { b: .015 });
  const plate = s => { y.box(B, p, [s, T + .006, z], [.126, .014, .122], '#2c3033', { b: .003 }); for (const a of [-.055, .055]) for (const b of [-.053, .053]) y.rod(B, p, [s + a, T + .012, z + b], [s + a, T + .015, z + b], .0038, '#83898d', { n: 5 }); };
  const mark = (s, dz, w = .018) => y.box(B, p, [s, T + .0135, z + dz], [.003, .002, w], ink, { b: 0 });
  const knob = (s, dz, r, a) => { y.rod(B, p, [s, T + .012, z + dz], [s, T + .03, z + dz], r, blk, { n: 12, r2: r * .86 }); y.box(B, p, [s - cos(a) * r * .4, T + .0305, z + dz + sin(a) * r * .4], [r * .85, .002, .0028], '#e2e5e6', { b: 0, turn: [0, a, 0] }); for (let i = 0; i < 5; i++) { const q = -1.9 + i * .95; y.box(B, p, [s - cos(q) * (r + .006), T + .0135, z + dz + sin(q) * (r + .006)], [.004, .002, .002], ink, { b: 0, turn: [0, q, 0] }); } };
  const flip = (s, dz, d) => { y.rod(B, p, [s, T + .012, z + dz], [s, T + .017, z + dz], .0075, '#767d81', { n: 8 }); y.rod(B, p, [s, T + .015, z + dz], [s + d * .008, T + .036, z + dz], .0026, '#d3d7d9', { n: 6, r2: .0042 }); mark(s - .017, dz, .012); };
  const guard = (s, dz, c = '#a62a22') => { y.box(B, p, [s, T + .014, z + dz], [.05, .004, .03], '#1a1c1e', { b: .001 }); y.box(B, p, [s, T + .025, z + dz], [.036, .02, .018], c, { b: .004 }); y.rod(B, p, [s + .02, T + .02, z + dz - .013], [s + .02, T + .02, z + dz + .013], .004, '#8b9195', { n: 6 }); };
  const lamp = (s, dz, c) => y.rod(B, p, [s, T + .012, z + dz], [s, T + .017, z + dz], .0062, c, { n: 8 });
  // four kinds of panels, one after the other, the stick and the throttle between them
  const kinds = [
    s => { knob(s - .024, -.03, .016, .5); knob(s - .024, .028, .013, -.7); for (const [i, d] of [[-.036, 1], [-.012, -1], [.012, 1], [.036, 1]]) flip(s + .034, i, d); },
    s => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) y.box(B, p, [s - .012 + i * .0185, T + .015, z - .034 + j * .024], [.0145, .01, .019], key, { b: .002 }); y.box(B, p, [s - .04, T + .0145, z - .01], [.02, .004, .07], '#0c1712', { b: .001 }); y.box(B, p, [s - .04, T + .017, z - .016], [.005, .0015, .046], '#58d98a', { b: 0 }); knob(s + .02, .044, .0095, 1.2); },
    s => { guard(s - .03, -.028); guard(s - .03, .024, '#c2a02c'); flip(s + .03, -.036, 1); flip(s + .03, -.006, -1); lamp(s + .032, .026, '#4fd07d'); lamp(s + .032, .044, '#e0a53a'); mark(s + .012, .035, .03); },
    s => { knob(s, -.026, .021, -.4); knob(s - .03, .032, .0105, .9); knob(s + .03, .032, .0105, -.2); mark(s + .046, -.026, .034); }];
  { const spots = []; for (let s = from + .075; s < to - .05; s += .134) if (s < grip - .085 || s > grip + .1) spots.push(s); spots.forEach((s, i) => { plate(s); kinds[i % 4](s); }); }
  // the stick on the right: a boot, a leaning grip with trigger, hat and buttons, a rest for the hand
  const one = { one: true }, G = grip, lean = [-.1, 1, 0];
  y.box(B, p, [G + .005, T + .004, z], [.17, .012, .126], '#26292c', { b: .003 });
  y.lathe(B, 'rubber', [G, T + .008, z], [0, 1, 0], [[0, .046], [.007, .046], [.011, .037], [.017, .041], [.023, .032], [.029, .035], [.036, .023], [.046, .018], [.048, 0]], '#1a1b1c', { n: 14, one: true });
  y.lathe(B, p, [G, T + .045, z], lean, [[0, .016], [.02, .02], [.05, .022], [.085, .02], [.105, .024], [.128, .023], [.136, .012], [.137, 0]], blk, { n: 14, one: true });
  y.box(B, p, [G - .022, T + .168, z], [.05, .026, .042], '#1b1e20', { ...one, b: .008 }); y.rod(B, p, [G - .02, T + .18, z], [G - .02, T + .191, z], .0085, '#54595d', { ...one, n: 8, r2: .0065 }); y.rod(B, p, [G - .036, T + .178, z - .013], [G - .036, T + .186, z - .013], .0055, '#b5352b', { ...one, n: 8 }); y.rod(B, p, [G + .002, T + .178, z + .013], [G + .002, T + .186, z + .013], .005, '#7a8084', { ...one, n: 8 });
  y.box(B, p, [G - .036, T + .125, z], [.012, .036, .012], '#3a3f43', { ...one, b: .003 }); y.box(B, p, [G + .125, T + .03, z], [.12, .035, .1], '#1f2123', { ...one, b: .014 });
  // the throttle on the left: a slot, a stem, a grip with buttons
  y.box(B, p, [G + .005, T + .0115, -z], [.15, .004, .016], '#070808', { ...one, b: 0 }); y.box(B, p, [G + .005, T + .05, -z], [.03, .08, .013], '#8c9296', { ...one, b: .003 }); y.box(B, p, [G, T + .1, -z], [.118, .046, .056], blk, { ...one, b: .017 });
  for (const [a, b, c, r] of [[-.036, .014, '#6d7377', .007], [-.012, .016, '#b5352b', .005], [-.036, -.012, '#6d7377', .005], [.014, .012, '#3f4549', .009]]) y.rod(B, p, [G + a, T + .118, -z + b], [G + a, T + .13, -z + b], r, c, { ...one, n: 8 });
  for (const dz of [-.045, .045]) { y.box(B, p, [G + .005, T + .012, -z + dz], [.13, .003, .003], ink, { ...one, b: 0 }); }
  // pedals on their arms, ribbed plates on the floor for the heels
  { const h = fl + .17, s = face(h) + .034; y.rod(B, p, [face(h + .05) - .02, h + .05, .13], [s, h, .13], .011, '#8c9296', { n: 8 }); y.box(B, p, [s, h, .13], [.016, .13, .1], '#33383b', { b: .004, turn: [0, 0, .22] }); for (let i = 0; i < 4; i++) y.box(B, p, [s + .011 - (i - 1.5) * .0066, h + (i - 1.5) * .03, .13], [.006, .008, .088], '#565c60', { b: .001 }); y.box(B, p, [s + .24, fl + .004, .13], [.34, .01, .12], '#2e3336', { b: .002 }); for (let i = 0; i < 6; i++) y.box(B, p, [s + .1 + i * .055, fl + .011, .13], [.008, .006, .104], '#4a5054', { b: .001 }); }
  // round air outlets
  { const [h, dz] = vent, s = face(h) - .004; y.lathe(B, p, [s, h, dz], [1, 0, 0], [[0, .04], [.014, .04], [.018, .036], [.018, .03], [.004, .028], [.002, 0]], '#34393c', { n: 18 }); for (const d of [-.015, 0, .015]) y.box(B, p, [s + .01, h + d, dz], [.012, .003, .052 - abs(d) * .7], '#767d81', { b: 0, turn: [0, 0, -.5] }); }
  // the walls: raised panels, breakers, a map pocket, the lamp, a handle, the canopy's hooks and its seal
  const put = (s, v, off = 0) => { const [h, w] = wall(s, v); return [s, h, w - off]; }, panel = (a, b, v0, v1, c) => y.net(B, p, grid(range(a, b, 4), [v0, lerp(v0, v1, .5), v1], (s, v) => put(s, v, .02)), q => [0, 0, -q[2]], { color: c, thick: .018, backColor: c });
  panel(from + .06, from + .4, .07, .27, [.105, .11, .115]); panel(from + .43, from + .82, .07, .27, [.12, .126, .13]); panel(from + .85, to - .03, .07, .27, [.105, .11, .115]);
  for (let i = 0; i < 8; i++) for (const v of [.13, .2]) { const a = put(from + .47 + i * .045, v, .016), b = put(from + .47 + i * .045, v, .03); y.rod(B, p, a, b, .0068, i % 5 === 2 ? '#c9b04a' : '#0d0e0f', { n: 7 }); }
  for (const s of [from + .1, from + .36, from + .89, to - .07]) for (const v of [.095, .245]) y.rod(B, p, put(s, v, .018), put(s, v, .023), .005, '#7d8488', { n: 6 });
  { const a = put(from + .15, .17, .018), b = put(from + .31, .17, .018), out = q => [q[0], q[1], q[2] - .035]; y.rod(B, p, a, out(a), .007, '#8c9296', { n: 7 }); y.rod(B, p, b, out(b), .007, '#8c9296', { n: 7 }); y.rod(B, p, out(a), out(b), .008, '#8c9296', { n: 8 }); }
  { const a = put(to - .16, .15, .018), b = [a[0] - .05, a[1] + .02, a[2] - .04]; y.rod(B, p, a, b, .006, blk, { n: 6 }); y.rod(B, p, [b[0] + .012, b[1] + .006, b[2]], [b[0] - .038, b[1] - .018, b[2] - .012], .014, '#24282a', { n: 10 }); }
  for (let i = 0; i < 5; i++) { const q = put(from + .12 + i * (L - .24) / 4, .028, .012); y.box(B, 'metal', q, [.055, .028, .016], '#8c9296', { b: .004 }); y.box(B, p, [q[0], q[1] - .002, q[2] - .012], [.02, .014, .012], '#3c4246', { b: .002 }); }
}
// buttons in a screen's frame, on its left and right, above and below
export const bezel = (y, [s, h, z], w, t, n, m) => { const b = (dh, dz) => y.box('body', 'paint', [s, h + dh, z + dz], [.009, .013, .016], '#747b80', { b: .002, one: !z }); for (let i = 0; i < n; i++) for (const g of [-1, 1]) b((i - (n - 1) / 2) * t / n, g * (w / 2 + .0125)); for (let i = 0; i < m; i++) for (const g of [-1, 1]) b(g * (t / 2 + .0125), (i - (m - 1) / 2) * w / m); };
// The afterburner: the glowing ring (not one flat disc: embers, hottest a little out from the middle), and what one sees of the flame from behind: round slices of it, one behind the other
export function embers(y, n, [s, h, z], r0, r1, o = {}) {
  const A = range(0, TAU, 40); y.net(n, 'glow', grid(range(0, 1, 7), A, (q, a) => { const r = lerp(r0, r1, q); return [s, h + r * cos(a), z + r * sin(a)]; }), [1, 0, 0], { ...o, color: p => { const a = atan2(p[2] - z, p[1] - h), q = (hypot(p[1] - h, p[2] - z) - r0) / (r1 - r0), e = (.78 + .22 * sin(a * 11 + q * 9) * cos(a * 7 - q * 5)) * (1 - abs(q - .38) * 1.05); return [.35 + .65 * e, .08 + .5 * e * e, .02 + .24 * e ** 3]; } });
}
export function slices(y, n, from, to, size, h, z, o = {}) {   // size(q): half width and half height of the flame at q (0 to 1) of the way
  for (let i = 0; i < 12; i++) { const e = i / 11, s = lerp(from, to, e), [w, t] = size(e), c = lerp(.4, .16, e); y.net(n, 'flame', grid([0, .25, .5, .75, 1], range(0, TAU, 20), (q, a) => [s, h + q * t * cos(a), z + q * w * sin(a)]), [1, 0, 0], { ...o, map: 'noz', uv: () => [0, 0], color: p => [min(1, hypot((p[1] - h) / t, (p[2] - z) / w)), c, 1] }); }
}
