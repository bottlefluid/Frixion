// Slapfall: the gloves. Each is worked out from a soft shape (a distance function: a palm, fingers, a cuff, melted
// together), covered with one skin, and then sewn: seams, stitches, patches, plates and buttons are laid exactly on it.
// Every corner also knows where it goes when the hand closes, so one number (curl) makes a fist.
// A glove's shape is made once and shared by everyone who wears it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { block, drawTex } from '../avatar/f6.js';
import { rng, noise, smooth } from '../ocrng/kit.js';

const { abs, min, max, sin, cos, hypot, PI, sign, exp } = Math, R = PI / 180, V3 = THREE.Vector3;
const C = c => new THREE.Color(c), lerp = (a, b, k) => a + (b - a) * k, bump = (x, m, w) => exp(-(((x - m) / w) ** 2));

// ---------------- soft shapes ----------------
const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const rbox = (x, y, z, hx, hy, hz, r) => { const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; };
const egg = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c); return (k - 1) * min(a, b, c); };
// a finger: points [x, y, z, radius]; flat squeezes it front to back
function finger(P, flat = 1) {
  return (x, y, z) => {
    let d = 9; z /= flat;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)));
      d = min(d, hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - lerp(a[3], b[3], t));
    }
    return d;
  };
}
// a cuff: half its width and depth at a height, hollow from below
const sleeve = (x, y, z, a, b, top) => { const q = ((abs(x) / a) ** 3 + (abs(z) / b) ** 3) ** (1 / 3); return max((q - 1) * min(a, b), -y, y - top); };
const hollow = (d, x, y, z, a, b, deep) => { const q = ((abs(x) / a) ** 3 + (abs(z) / b) ** 3) ** (1 / 3); return max(d, -max((q - 1) * min(a, b), y - deep)); };

// ---------------- closing the hand ----------------
// Fingers roll towards the palm from the height y0, over `span` studs, `ang` in all. A thumb folds around its root a:
// f is its own shape, g the rest of the hand, inv puts a point where those two were drawn.
function closing({ y0, span, ang, thumbs = [] }) {
  const k = ang / span, q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3();
  const T = thumbs.map(t => { const a = new V3(...t.a); return { ...t, a, d: new V3(...t.b).sub(a).normalize() }; }), h = new V3();
  return p => {
    let [x, y, z] = p; const s = y - y0; let ty = y, tz = z;
    if (s > 0) { const m = min(s, span), th = k * m, o = s - m; ty = y0 + sin(th) / k + cos(th) * o - sin(th) * z; tz = (1 - cos(th)) / k + sin(th) * o + cos(th) * z; }
    for (const t of T) {
      v.set(x, y, z).sub(t.a); h.set(x, y, z); if (t.inv) h.applyMatrix4(t.inv); const w = smooth(-0.1, 0.5, v.dot(t.d)) * smooth(-0.12, 0.2, t.g(h.x, h.y, h.z) - t.f(h.x, h.y, h.z));
      if (w > 0) { v.applyQuaternion(q.setFromEuler(e.set(t.rx * R * w, t.ry * R * w, t.rz * R * w, 'YXZ'))).add(t.a); x = lerp(x, v.x, w); ty = lerp(ty, v.y, w); tz = lerp(tz, v.z, w); }
    }
    return [x, ty, tz];
  };
}

// ---------------- sewing ----------------
class Sew {
  constructor(f, bend, lite) { this.f = f; this.bend = bend || (p => p); this.lite = lite; this.slots = []; this.M = null; this.r = rng(77); }
  slot(i) { return (this.slots[i] = this.slots[i] || { P: [], N: [], U: [], C: [], B: [], D: [], I: [] }); }
  // piv: the point a stiff piece turns with (a button, a plate); without it every corner bends by itself
  vert(i, p, n, c, k = 1, uv = null, piv = null) {
    const s = this.slot(i); if (this.M) { p = new V3(...p).applyMatrix4(this.M).toArray(); n = new V3(...n).transformDirection(this.M).toArray(); if (piv) piv = new V3(...piv).applyMatrix4(this.M).toArray(); }
    let b, m;
    if (piv) {
      const at = this.bend(piv), J = [0, 1, 2].map(j => { const o = piv.slice(); o[j] += 0.02; const q = this.bend(o); return new V3(q[0] - at[0], q[1] - at[1], q[2] - at[2]).normalize(); });
      const go = v => [0, 1, 2].map(a => J[0].getComponent(a) * v[0] + J[1].getComponent(a) * v[1] + J[2].getComponent(a) * v[2]), o = go([p[0] - piv[0], p[1] - piv[1], p[2] - piv[2]]); b = [at[0] + o[0], at[1] + o[1], at[2] + o[2]]; m = go(n);
    } else { b = this.bend(p); const q = this.bend([p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01]), l = hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]) || 1; m = [(q[0] - b[0]) / l, (q[1] - b[1]) / l, (q[2] - b[2]) / l]; }
    if (!uv) { const o = 0.35 - abs(p[2]); uv = [p[0] + n[0] * o, p[1] + n[1] * o]; }   // (seen from the front, unrolled at the sides)
    s.P.push(...p); s.N.push(...n); s.U.push(...uv); s.C.push(c.r * k, c.g * k, c.b * k); s.B.push(...b); s.D.push(...m); return s.P.length / 3 - 1;
  }
  tri(i, a, b, c) { this.slots[i].I.push(a, b, c); }
  quad(i, a, b, c, d) { this.slots[i].I.push(a, b, c, a, c, d); }
  grad(x, y, z, e = 0.012) { const f = this.f, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
  open(p, n) { let k = 1; for (const d of [0.07, 0.16, 0.32]) k *= lerp(0.78, 1, max(0, min(1, this.f(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d) / d))); return k; }   // how much light gets there
  // the skin over the whole shape. tint(p, n, light) -> Color
  skin(i, box, step, tint) {
    const f = this.f, [x0, y0, z0, x1, y1, z1] = box, nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, D = new Float32Array(nx * ny * nz), at = (a, b, c) => (c * ny + b) * nx + a, cell = new Int32Array(D.length).fill(-1);
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) D[at(a, b, c)] = f(x0 + a * step, y0 + b * step, z0 + c * step);
    const K = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [k & 1, k >> 1 & 1, k >> 2]), E = []; K.forEach((p, a) => K.forEach((q, b) => { if (a < b && abs(p[0] - q[0]) + abs(p[1] - q[1]) + abs(p[2] - q[2]) === 1) E.push([a, b]); }));
    for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      const d = K.map(k => D[at(a + k[0], b + k[1], c + k[2])]); let n = 0, x = 0, y = 0, z = 0;
      for (const [p, q] of E) if ((d[p] < 0) !== (d[q] < 0)) { const t = d[p] / (d[p] - d[q]); n++; x += lerp(K[p][0], K[q][0], t); y += lerp(K[p][1], K[q][1], t); z += lerp(K[p][2], K[q][2], t); }
      if (!n) continue; const p = [x0 + (a + x / n) * step, y0 + (b + y / n) * step, z0 + (c + z / n) * step]; let g = this.grad(...p);
      for (let k = 0; k < 2; k++) { const h = max(-step * 0.5, min(step * 0.5, f(...p))); p[0] -= g[0] * h; p[1] -= g[1] * h; p[2] -= g[2] * h; }
      g = this.grad(...p); const l = this.open(p, g); cell[at(a, b, c)] = this.vert(i, p, g, tint(p, g, l), l);
    }
    for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
      const s = D[at(a, b, c)] < 0; const put = (p, q, r, t, turn) => { if (p < 0 || q < 0 || r < 0 || t < 0) return; if (turn) this.quad(i, p, q, r, t); else this.quad(i, p, t, r, q); };
      if (s !== D[at(a + 1, b, c)] < 0) put(cell[at(a, b - 1, c - 1)], cell[at(a, b, c - 1)], cell[at(a, b, c)], cell[at(a, b - 1, c)], s);
      if (s !== D[at(a, b + 1, c)] < 0) put(cell[at(a - 1, b, c - 1)], cell[at(a - 1, b, c)], cell[at(a, b, c)], cell[at(a, b, c - 1)], s);
      if (s !== D[at(a, b, c + 1)] < 0) put(cell[at(a - 1, b - 1, c)], cell[at(a, b - 1, c)], cell[at(a, b, c)], cell[at(a - 1, b, c)], s);
    }
  }
  // the point of the skin in front of (or behind) x, y
  onto(x, y, side = 1) { let z = 1.4 * side; for (let i = 0; i < 60; i++) { const d = this.f(x, y, z); if (d < 0.002) break; z -= side * d * 0.9; if (z * side < -0.2) return null; } const p = [x, y, z]; return { p, n: this.grad(x, y, z, 0.03) }; }
  // the outline of the shape in the middle between front and back, as lines of points
  outline(box, step = 0.05, every = this.lite ? 0.15 : 0.085) {
    const f = this.f, [x0, y0, , x1, y1] = box, nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step), next = new Map(), d = (a, b) => f(x0 + a * step, y0 + b * step, 0), cut = (a, b, c, e) => { const p = d(a, b), q = d(c, e), t = p / (p - q); return [x0 + lerp(a, c, t) * step, y0 + lerp(b, e, t) * step]; };
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const v = [d(a, b) < 0, d(a + 1, b) < 0, d(a + 1, b + 1) < 0, d(a, b + 1) < 0], S = [[a, b, a + 1, b, `h${a},${b}`], [a + 1, b, a + 1, b + 1, `v${a + 1},${b}`], [a + 1, b + 1, a, b + 1, `h${a},${b + 1}`], [a, b + 1, a, b, `v${a},${b}`]], ins = [], outs = [];
      for (let k = 0; k < 4; k++) if (v[k] !== v[(k + 1) % 4]) (v[k] ? outs : ins).push(S[k]);
      ins.forEach((s, k) => next.set(s[4], [cut(...s), outs[k][4]]));
    }
    const lines = [];
    while (next.size) { let key = next.keys().next().value; const line = []; while (next.has(key)) { const [p, n] = next.get(key); next.delete(key); line.push(p); key = n; } lines.push(line); }
    for (const l of lines) for (const p of l) for (let k = 0; k < 2; k++) { const g = this.grad(p[0], p[1], 0), h = f(p[0], p[1], 0); p[0] -= g[0] * h; p[1] -= g[1] * h; }
    return lines.map(l => { const o = [l[0]]; let gone = 0; for (let i = 1; i < l.length; i++) { gone += hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (gone >= every) { o.push(l[i]); gone = 0; } } return o; });
  }
  // one stitch: a grain of thread along `dir` lying on the cloth
  stitch(i, p, n, dir, len, w, c) {
    if (this.lite) return; const N = new V3(...n), D = new V3(...dir).addScaledVector(N, -N.dot(new V3(...dir))).normalize(), S = new V3().crossVectors(N, D), at = (a, b, u) => [0, 1, 2].map(k => p[k] + D.getComponent(k) * a + S.getComponent(k) * b + n[k] * u), nn = (a, b) => new V3().addScaledVector(D, a).addScaledVector(S, b).addScaledVector(N, 0.7).normalize().toArray();
    const v = (a, b, u, x, y, k) => this.vert(i, at(a, b, u), nn(x, y), c, k, null, p), e = len / 2, m = len * 0.3, a = v(-e, 0, -0.006, -0.9, 0, 0.8), b = v(e, 0, -0.006, 0.9, 0, 0.8), [l, r, t, L, Q, T] = [-m, m].flatMap(o => [v(o, w, 0, 0, 1, 0.85), v(o, -w, 0, 0, -1, 0.85), v(o, 0, w * 1.1, 0, 0, 1.05)]);
    this.tri(i, a, t, l); this.tri(i, a, r, t); this.quad(i, l, t, T, L); this.quad(i, t, r, Q, T); this.tri(i, b, L, T); this.tri(i, b, T, Q);
  }
  // stitches along points on one side. across: turned a quarter
  run(i, pts, side, c, { every = 0.13, len = 0.085, w = 0.016, across = 0, up = 0 } = {}) {
    if (this.lite) return; let gone = every / 2;
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k], L = hypot(bx - ax, by - ay) || 1e-6; let at = every - gone; gone += L;
      while (at <= L) { const s = this.onto(lerp(ax, bx, at / L), lerp(ay, by, at / L), side); if (s && s.n[2] * side > 0.25) { const a = across, dx = (bx - ax) / L, dy = (by - ay) / L; this.stitch(i, s.p.map((v, j) => v + s.n[j] * up), s.n, [dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a), 0], len, w, c); } at += every; gone = L - at + every; }
    }
  }
  // the seam where front and back meet: a narrow welt all the way around, with stitches beside it
  seam(i, lines, c, thread, { low = 0.6, out = 0.016, wide = 0.024, inset = 0.085, front = true, back = true, sew = {} } = {}) {
    for (const l of lines) {
      const N = l.map(p => this.grad(p[0], p[1], 0, 0.03)), n = l.length, ring = l.map((p, k) => (p[1] < low ? null : [[-0.04, wide * 1.5], [out, wide * 0.7], [out, -wide * 0.7], [-0.04, -wide * 1.5]].map(([o, z], h) => this.vert(i, [p[0] + N[k][0] * o, p[1] + N[k][1] * o, z], [N[k][0] * (h % 3 ? 0.8 : 0.3), N[k][1] * (h % 3 ? 0.8 : 0.3), sign(z) * (h % 3 ? 0.6 : 0.95)], c, h % 3 ? 1.05 : 0.7))));
      for (let k = 0; k < n; k++) { const a = ring[k], b = ring[(k + 1) % n]; if (a && b) for (let h = 0; h < 3; h++) this.quad(i, a[h], a[h + 1], b[h + 1], b[h]); }
      const inn = l.filter(p => p[1] > low).map(p => { const g = this.grad(p[0], p[1], 0, 0.03); return [p[0] - g[0] * inset, p[1] - g[1] * inset]; }); let run = []; const runs = [run]; for (const p of inn) { const q = run[run.length - 1]; if (q && hypot(p[0] - q[0], p[1] - q[1]) > 0.3) runs.push((run = [])); run.push(p); }
      for (const p of runs) { if (front) this.run(i, p, 1, thread, sew); if (back) this.run(i, p, -1, thread, sew); }
    }
  }
  // a piece laid on the skin: shape(a) -> [x, y] around (0, 0), for a = 0 to 1. thick: how far it stands out
  patch(i, cx, cy, side, shape, thick, c, { n = 20, rings = [0.45, 0.93, 1, 1.01], edge = 0.6, tint = null, stiff = false } = {}) {
    if (this.lite) n = max(8, n >> 1); const mid = this.onto(cx, cy, side); if (!mid) return; const lift = [1, 1, 0.55, -0.6], piv = stiff ? mid.p : null, put = (x, y, h, k) => { const s = this.onto(x, y, side) || mid; const p = s.p.map((v, j) => v + s.n[j] * thick * h); return this.vert(i, p, k ? s.n : s.n, tint ? tint(p) : c, k, null, piv); };
    const m = put(cx, cy, 1, 1), all = rings.map((r, q) => Array.from({ length: n }, (_, k) => { const [x, y] = shape(k / n); return put(cx + x * r, cy + y * r, lift[q], q > 1 ? edge : q ? 1.06 : 1); })), t = (a, b, d) => (side > 0 ? this.tri(i, a, b, d) : this.tri(i, a, d, b));
    for (let k = 0; k < n; k++) { const l = (k + 1) % n; t(m, all[0][k], all[0][l]); for (let q = 0; q < rings.length - 1; q++) { t(all[q][k], all[q + 1][k], all[q + 1][l]); t(all[q][k], all[q + 1][l], all[q][l]); } }
  }
  // a flat line on the skin (a crease, a crack): points [x, y, half its width]
  line(i, pts, side, c, k = 1, up = 0.006) {
    const S = pts.map(p => this.onto(p[0], p[1], side)); let was = null;
    pts.forEach((p, j) => { const s = S[j]; if (!s) { was = null; return; } const a = pts[max(0, j - 1)], b = pts[min(pts.length - 1, j + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = -(b[1] - a[1]) / l * p[2], oy = (b[0] - a[0]) / l * p[2], put = g => { const q = this.onto(p[0] + ox * g, p[1] + oy * g, side) || s; return this.vert(i, q.p.map((v, h) => v + q.n[h] * up), q.n, c, k); }, now = [put(1), put(-1)]; if (was) { if (side > 0) this.quad(i, was[1], now[1], now[0], was[0]); else this.quad(i, was[0], now[0], now[1], was[1]); } was = now; });
  }
  // a round cord through points in space
  cord(i, P, r, c, { n = 6, k = 1, stripes = 0, taper = 1, close = false } = {}) {
    if (this.lite) n = 4; const u = new V3(), t = new V3(0, 0, 1), s = new V3(), rings = P.map((p, j) => {
      const a = P[close ? (j - 1 + P.length) % P.length : max(0, j - 1)], b = P[close ? (j + 1) % P.length : min(P.length - 1, j + 1)]; u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (!j && abs(u.z) > 0.9) t.set(1, 0, 0); t.addScaledVector(u, -t.dot(u)).normalize(); s.crossVectors(u, t); const q = r * lerp(1, taper, j / (P.length - 1));
      return Array.from({ length: n }, (_, e) => { const a2 = e / n * PI * 2, x = cos(a2), y = sin(a2), N = [t.x * x + s.x * y, t.y * x + s.y * y, t.z * x + s.z * y]; return this.vert(i, [p[0] + N[0] * q, p[1] + N[1] * q, p[2] + N[2] * q], N, c, k * (stripes && (j + e) % stripes ? 1 : stripes ? 0.72 : 1)); });
    });
    for (let j = 0; j < P.length - (close ? 0 : 1); j++) { const g = rings[j], h = rings[(j + 1) % P.length]; for (let e = 0; e < n; e++) { const f = (e + 1) % n; this.quad(i, g[e], g[f], h[f], h[e]); } }
  }
  // any three.js shape, stiff. at: a Matrix4; hard: flat sides
  add(i, geo, at, c, { hard = false, tint = null, piv = null } = {}) {
    const g = hard && geo.index ? geo.toNonIndexed() : geo; if (hard) g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(at), v = new V3(), base = this.slot(i).P.length / 3, q = piv || new V3().setFromMatrixPosition(at).toArray();
    for (let k = 0; k < P.count; k++) { const p = v.fromBufferAttribute(P, k).applyMatrix4(at).toArray(), n = v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize().toArray(); this.vert(i, p, n, tint ? tint(p, n) : c, 1, null, q); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.slots[i].I.push(base + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.slots[i].I.push(base + k);
  }
  finish(uv) {
    return this.slots.map((s, i) => {
      const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.Float32BufferAttribute(a, n), u = uv[i] || 1;
      g.setAttribute('position', A(s.P, 3)); g.setAttribute('normal', A(s.N, 3)); g.setAttribute('uv', A(s.U.map(v => v * u), 2)); g.setAttribute('color', A(s.C, 3)); g.morphAttributes.position = [A(s.B, 3)]; g.morphAttributes.normal = [A(s.D, 3)]; g.setIndex(s.I); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.1; return g;
    });
  }
}
// a matrix from a place, a direction the shape's y goes, a turn around it and a size
const M = (p, up = [0, 1, 0], s = 1, spin = 0) => new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...up).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), spin)), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));

// ---------------- cloth ----------------
// Every cloth is one small tile that repeats: its brightness is used as colour and as height.
const N = 256, wrap = v => ((v % N) + N) % N;
function tile(key, h) {
  return drawTex('slap-' + key, N, N, g => { const d = g.createImageData(N, N), f = h(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = max(0, min(255, f(x, y) * 255)), i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
}
// distance to the nearest and second nearest of n x n scattered points
function cells(n, seed) {
  const r = rng(seed), P = Array.from({ length: n * n }, () => [r(), r()]), s = N / n;
  return (x, y) => { const a = Math.floor(x / s), b = Math.floor(y / s); let d = 9, e = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = P[((b + j + n) % n) * n + (a + i + n) % n], l = hypot((a + i + q[0]) * s - x, (b + j + q[1]) * s - y) / s; if (l < d) { e = d; d = l; } else if (l < e) e = l; } return [d, e]; };
}
const soft = (x, y, n, s) => { const i = x / N * n, j = y / N * n, a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, p = (q, w) => noise((q % n + n) % n, (w % n + n) % n, s), k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v); return lerp(lerp(p(a, b), p(a + 1, b), k), lerp(p(a, b + 1), p(a + 1, b + 1), k), l); };
const fibres = (n, long, seed) => { const r = rng(seed), a = new Float32Array(N * N); for (let i = 0; i < n; i++) { let x = r() * N, y = r() * N, t = r() * 7; const v = r() * 2 - 1; for (let k = 0; k < long; k++) { a[wrap(y | 0) * N + wrap(x | 0)] += v; x += cos(t); y += sin(t); t += (r() - 0.5) * 0.5; } } return (x, y) => a[y * N + x]; };
const CLOTH = {
  leather: () => { const a = cells(22, 3), b = cells(9, 8), s = fibres(26, 60, 5); return (x, y) => { const [d, e] = a(x, y), [p, q] = b(x, y); return 0.8 + 0.12 * smooth(0, 0.22, e - d) - 0.08 * (1 - smooth(0, 0.05, q - p)) + (soft(x, y, 8, 4) - 0.5) * 0.12 + s(x, y) * 0.05; }; },
  wool: () => { const f = fibres(1500, 9, 2); return (x, y) => { const w = N / 8, h = N / 10, u = (x / w) % 1, l = u < 0.5 ? u * 2 : 2 - u * 2, v = (y / h + l * 0.9) % 1, c = abs(l - 0.5) * 2, t = 1 - ((v - 0.5) * 2) ** 2; return 0.5 + 0.42 * max(0, t) ** 0.6 * (1 - 0.6 * c ** 3) + f(x, y) * 0.035; }; },
  felt: () => { const f = fibres(5200, 14, 9); return (x, y) => 0.86 + f(x, y) * 0.032 + (soft(x, y, 6, 2) - 0.5) * 0.1; },
  quilt: () => (x, y) => { const s = N / 32, u = x / s, v = y / s, o = (Math.floor(u) + Math.floor(v)) % 2; return 0.86 + 0.1 * (o ? sin((u % 1) * PI) : sin((v % 1) * PI)) + (soft(x, y, 6, 6) - 0.5) * 0.08; },
  linen: () => { const r = rng(4), a = Array.from({ length: 64 }, () => 0.75 + r() * 0.5); return (x, y) => { const s = N / 32, u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), o = (i + j) % 2, p = sin((u % 1) * PI) * a[i], q = sin((v % 1) * PI) * a[32 + j]; return 0.42 + 0.5 * max(o ? p : p * 0.6, o ? q * 0.6 : q); }; },
  iron: () => { const a = cells(5, 6), f = fibres(50, 50, 7); return (x, y) => { const [d] = a(x, y); return 0.82 + 0.14 * smooth(0, 0.8, d) + (soft(x, y, 32, 3) - 0.5) * 0.05 + f(x, y) * 0.035; }; },
};
const made = {};
function mat(key, o = {}) {
  if (made[key]) return made[key]; const { cloth, basic, ...rest } = o, t = cloth && tile(cloth, CLOTH[cloth]); if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; rest.map = rest.bumpMap = t; }
  return (made[key] = basic ? new THREE.MeshBasicMaterial({ vertexColors: true, ...rest }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...rest }));
}

// ---------------- the five gloves ----------------
const round = (a, b, e = 2) => t => { const x = cos(t * PI * 2), y = sin(t * PI * 2); return [sign(x) * abs(x) ** (2 / e) * a, sign(y) * abs(y) ** (2 / e) * b]; };
const turned = (f, a) => t => { const [x, y] = f(t); return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; };
const LIST = {
  // ---- worn tan leather
  default(lite) {
    const F = [[[0.5, 1.2, 0, 0.25], [0.64, 1.72, 0.02, 0.24], [0.79, 2.18, 0.06, 0.215]], [[0.17, 1.25, 0, 0.25], [0.22, 1.85, 0.02, 0.25], [0.27, 2.38, 0.06, 0.225]], [[-0.17, 1.25, 0, 0.25], [-0.23, 1.8, 0.02, 0.245], [-0.3, 2.28, 0.06, 0.22]], [[-0.5, 1.15, 0, 0.23], [-0.66, 1.6, 0.02, 0.215], [-0.83, 1.98, 0.06, 0.19]]], fs = F.map(p => finger(p));
    const TH = [[0.42, 0.68, 0.06, 0.3], [0.86, 1.02, 0.13, 0.3], [1.13, 1.45, 0.18, 0.265]], th = finger(TH);
    const f = (x, y, z) => {
      let d = rbox(x, y - 0.98, z, 0.69, 0.52, 0.31, 0.28); for (const g of fs) d = melt(d, g(x, y, z), 0.1);
      d = melt(d, th(x, y, z), 0.13); d = melt(d, egg(x - 0.36, y - 0.86, z - 0.16, 0.3, 0.36, 0.24), 0.1); d = melt(d, egg(x + 0.4, y - 0.86, z - 0.14, 0.24, 0.38, 0.22), 0.1);
      const a = 0.55 + 0.1 * smooth(0.45, 0, y) + 0.07 * bump(y, 0.1, 0.11), c = 0.47 + 0.07 * smooth(0.45, 0, y) + 0.07 * bump(y, 0.1, 0.11); d = melt(d, sleeve(x, y, z, a, c, 0.62), 0.14);
      d += 0.024 * bump(y + 0.05 * sin(x * 3), 0.55, 0.05) + 0.016 * bump(y - 0.04 * sin(x * 4 + 1), 0.7, 0.045);   // folds at the wrist
      if (z > 0) d += 0.04 * bump(hypot(x + 0.02, (y - 1.08) * 0.9), 0, 0.3); else for (const [kx, ky] of [[0.52, 1.32], [0.18, 1.4], [-0.18, 1.38], [-0.52, 1.27]]) d -= 0.045 * bump(hypot(x - kx, y - ky), 0, 0.13);
      return hollow(d, x, y, z, a - 0.17, c - 0.16, 0.3);
    };
    const rest = (x, y, z) => fs.reduce((d, g) => min(d, g(x, y, z)), rbox(x, y - 0.98, z, 0.69, 0.52, 0.31, 0.28)), s = new Sew(f, closing({ y0: 1.32, span: 1.1, ang: 3, thumbs: [{ a: [0.5, 0.75, 0.08], b: [1.13, 1.45, 0.18], f: th, g: rest, rx: 8, ry: -48, rz: 30 }] }), lite), box = [-1.2, -0.1, -0.75, 1.55, 2.75, 0.85];
    const tan = C('#c4925f'), dark = C('#7f5334'), worn = C('#e3c092'), inside = C('#3b2415'), roll = C('#8f5c34'), cream = C('#f3ead7'), o = new THREE.Color();
    s.skin(0, box, lite ? 0.125 : 0.084, (p, n, l) => {
      const [x, y, z] = p, w = noise(x * 2.6 + 9, y * 2.6 + z * 2, 3); o.copy(tan).lerp(dark, 0.42 * smooth(0.45, 0.8, w) + 0.3 * smooth(0.9, 0.55, l)); let tip = 0; for (const q of F) tip = max(tip, 1 - smooth(0.1, 0.42, hypot(x - q[2][0], y - q[2][1] - 0.06))); o.lerp(worn, tip * 0.55 + (z > 0 ? 0.35 * bump(y, 1.35, 0.13) : 0.5 * bump(y, 1.36, 0.1)) * smooth(0.6, 0.9, l));
      if (y < 0.19) o.lerp(roll, 0.85); if (y < 0.34 && hypot(x / 0.5, z / 0.42) < 0.93) o.copy(inside); return o;
    });
    s.seam(0, s.outline(box), roll, cream, { low: 0.42 });
    // creases on the inside of the fingers, the lines of the palm, three seams on the back of the hand
    for (const q of [...F, TH]) for (const t of [0.35, 0.68]) { const k = t * 2, i = Math.floor(k), a = q[i], b = q[i + 1], u = k - i, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u) + (q === TH ? 0 : 0.1), l = hypot(b[0] - a[0], b[1] - a[1]), dx = (b[1] - a[1]) / l, dy = -(b[0] - a[0]) / l; if (!lite) s.line(0, [-2, -1, 0, 1, 2].map(e => [x + dx * e * 0.066, y + dy * e * 0.066 - 0.015 * (4 - e * e) / 4, 0.013 * (1 - abs(e) / 2.4)]), 1, dark, 0.7); }
    if (!lite) for (const l of [[[0.2, 0.66], [0.17, 0.8], [0.21, 0.98], [0.33, 1.12], [0.5, 1.19]]]) s.line(0, l.map((p, i) => [...p, 0.014 * (i && i < l.length - 1 ? 1 : 0.4)]), 1, dark, 0.75);
    for (const x of [0.34, 0, -0.34]) { const l = Array.from({ length: 6 }, (_, i) => [x * (0.86 + i * 0.03), 0.74 + i * 0.1]); s.line(0, l.map((p, i) => [...p, 0.02 * (i && i < 5 ? 1 : 0.5)]), -1, dark, 0.8, 0.012); if (!lite) for (const e of [-0.05, 0.05]) s.run(0, l.map(p => [p[0] + e, p[1]]), -1, cream, { every: 0.12, len: 0.07, w: 0.013 }); }
    // the patch on the palm, sewn on by hand; a mended fingertip
    const red = C('#a8482f'), P = turned(round(0.27, 0.25, 5), -0.16); s.patch(0, -0.22, 1.02, 1, P, 0.035, red, { n: 24 }); s.run(0, Array.from({ length: 33 }, (_, i) => P(i / 32).map((v, k) => v * 0.98 + [-0.22, 1.02][k])), 1, cream, { every: 0.115, len: 0.12, w: 0.018, across: PI / 2 });
    s.patch(0, 0.27, 2.36, 1, turned(round(0.15, 0.13, 3), 0.2), 0.025, C('#8a5a3a'), { n: 14 }); s.run(0, Array.from({ length: 21 }, (_, i) => turned(round(0.155, 0.135, 3), 0.2)(i / 20).map((v, k) => v + [0.27, 2.36][k])), 1, cream, { every: 0.09, len: 0.07, w: 0.013, across: PI / 2 });
    // the strap over the back of the wrist, with its brass button
    const strap = C('#6b3f22'); s.patch(0, 0.02, 0.5, -1, round(0.44, 0.095, 6), 0.07, strap, { n: 28, edge: 0.5 }); for (const e of [-0.065, 0.065]) s.run(0, [[-0.38, 0.5 + e], [0.42, 0.5 + e]], -1, cream, { every: 0.1, len: 0.06, w: 0.012 });
    const at = s.onto(-0.24, 0.5, -1), brass = C('#d9a441'); s.add(1, new THREE.LatheGeometry([[0.12, 0], [0.118, 0.035], [0.098, 0.055], [0.075, 0.045], [0.05, 0.07], [0.001, 0.075]].map(q => new THREE.Vector2(...q)), lite ? 8 : 18), M(at.p.map((v, i) => v + at.n[i] * 0.065), at.n), brass);
    const [a, b] = s.finish([2.1, 1]), loose = new Sew(null, null, lite), end = []; for (let i = 0; i < 6; i++) end.push([0, -i * 0.075, -0.02 * sin(i * 0.9)]);
    // the loose end of the strap, and a loop to hang it up by
    loose.f = (x, y, z) => rbox(x, y + 0.2, z, 0.085, 0.24, 0.028, 0.028); loose.skin(0, [-0.15, -0.5, -0.09, 0.15, 0.1, 0.09], lite ? 0.06 : 0.035, () => strap); loose.run(0, [[-0.05, 0], [-0.05, -0.4], [0.05, -0.4], [0.05, 0]], -1, cream, { every: 0.085, len: 0.05, w: 0.011 });
    const loop = new Sew(null, null, lite); loop.cord(0, Array.from({ length: 13 }, (_, i) => { const t = i / 12 * PI; return [cos(t) * 0.1, -0.02 - sin(t) * 0.3, 0]; }), 0.026, roll, { n: 6 });
    return { geo: [a, b], mats: ['leather', 'brass'], parts: [{ geo: loose.finish([2.1])[0], mat: 'leather', at: [0.47, 0.5, -0.47], turn: 0.5, swing: [0.35, 0.09, 1.7] }, { geo: loop.finish([2.1])[0], mat: 'leather', at: [-0.63, 0.12, 0], turn: PI / 2, swing: [0.1, 0.12, 2.1] }] };
  },
  // ---- two thin ones back to back
  twin(lite) {
    const F = [[[0.38, 1.15, 0, 0.17], [0.49, 1.65, 0, 0.165], [0.6, 2.06, 0, 0.145]], [[0.13, 1.2, 0, 0.17], [0.17, 1.8, 0, 0.17], [0.21, 2.29, 0, 0.15]], [[-0.13, 1.2, 0, 0.17], [-0.17, 1.74, 0, 0.165], [-0.22, 2.2, 0, 0.145]], [[-0.38, 1.12, 0, 0.16], [-0.5, 1.55, 0, 0.15], [-0.62, 1.9, 0, 0.13]]], fs = F.map(p => finger(p, 0.85)), th = finger([[0.36, 0.74, 0.02, 0.19], [0.68, 1.03, 0.05, 0.185], [0.88, 1.42, 0.06, 0.155]], 0.9);
    const hand = rib => (x, y, z) => { let d = rbox(x, y - 0.96, z, 0.53, 0.46, 0.17, 0.16); for (const g of fs) d = melt(d, g(x, y, z), 0.07); d = melt(d, th(x, y, z), 0.1); const w = rib ? 0.02 : 0, a = 0.55 + w + 0.05 * bump(y, 0.05, 0.12) - 0.05 * bump(y, 0.45, 0.1), c = 0.3 + w + 0.05 * bump(y, 0.05, 0.12) - 0.07 * bump(y, 0.45, 0.1); d = melt(d, sleeve(x, y, z, a, c, 0.62), 0.1); return hollow(d, x, y, z, a - 0.16, c - 0.15, 0.26); }, rest = (x, y, z) => fs.reduce((d, g) => min(d, g(x, y, z)), rbox(x, y - 0.96, z, 0.53, 0.46, 0.17, 0.16));
    const E = (x, y, z, rx, ry, rz) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * R, ry * R, rz * R, 'XYZ')), new V3(1, 1, 1)), M1 = E(0.03, 0, 0.25, -3, 0, -7), M2 = E(-0.03, 0, -0.25, 3, 180, -7), root = m => ({ a: new V3(0.36, 0.76, 0.02).applyMatrix4(m).toArray(), b: new V3(0.88, 1.42, 0.06).applyMatrix4(m).toArray(), inv: m.clone().invert(), f: th, g: rest });
    const s = new Sew(null, closing({ y0: 1.25, span: 1.2, ang: 2, thumbs: [{ ...root(M1), rx: 6, ry: -45, rz: 24 }, { ...root(M2), rx: 6, ry: 35, rz: -20 }] }), lite), box = [-0.95, -0.1, -0.42, 1.2, 2.55, 0.42], o = new THREE.Color(), step = lite ? 0.12 : 0.089;
    const brick = C('#d0563c'), deep = C('#8c3422'), cream = C('#f3ead7'), teal = C('#4ba096'), sea = C('#286a68'), dark = C('#241a18');
    // in front, wool: ribs at the cuff, cream tips, a cream stripe
    s.f = hand(true); s.M = M1; s.skin(0, box, step, (p, n, l) => { const [x, y, z] = p; o.copy(brick).lerp(deep, 0.6 * smooth(0.95, 0.55, l)); if (y > 0.33 && y < 0.42) o.copy(cream); for (const q of F) if (hypot(x - q[2][0], y - q[2][1]) < 0.17) o.copy(cream); if (hypot(x - 0.88, y - 1.42) < 0.17) o.copy(cream); if (y < 0.3 && hypot(x / 0.42, z / 0.17) < 0.95) o.copy(dark); return o; });
    if (!lite) { s.run(0, [[-0.3, 0.86], [-0.06, 1.08]], 1, cream, { every: 0.1, len: 0.16, w: 0.024, across: PI / 2 }); s.line(0, [[-0.34, 0.83, 0.006], [-0.18, 0.96, 0.02], [-0.03, 1.11, 0.006]], 1, deep, 0.6); }   // (a darned tear)
    // behind, felt: cut out flat and sewn around the edge with a blanket stitch, a heart of red felt on its palm
    s.f = hand(false); s.M = M2; const lines = s.outline(box); s.skin(1, box, step, (p, n, l) => { const [x, y, z] = p; o.copy(teal).lerp(sea, 0.55 * smooth(0.95, 0.55, l) + 0.25 * smooth(0.5, 0.8, noise(x * 3, y * 3, 5))); if (y < 0.3 && hypot(x / 0.42, z / 0.17) < 0.95) o.copy(dark); return o; });
    s.seam(1, lines, C('#3a8880'), cream, { low: 0.55, inset: 0.055, sew: { every: 0.1, len: 0.1, w: 0.015, across: PI / 2 }, out: 0.035 });
    s.patch(1, 0, 0.98, 1, t => { const a = t * PI * 2; return [0.016 * 16 * sin(a) ** 3 * 0.95, 0.016 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))].map((v, i) => (i ? v : -v)); }, 0.03, C('#c8452f'), { n: 26 }); if (!lite) s.run(1, Array.from({ length: 41 }, (_, i) => { const a = i / 40 * PI * 2; return [0.0125 * 16 * sin(a) ** 3, 0.98 + 0.0125 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]; }), 1, cream, { every: 0.09, len: 0.055, w: 0.012 });
    // the cord that ties both cuffs together: twice around, a bow in front
    s.M = null; const gold = C('#e0a526'); for (const y of [0.47, 0.55]) s.cord(1, Array.from({ length: lite ? 14 : 28 }, (_, i, n = lite ? 14 : 28) => { const a = i / n * PI * 2, x = cos(a), z = sin(a), q = (abs(x) ** 4 + abs(z) ** 4) ** (-1 / 4); return [x * q * 0.63, y + 0.02 * sin(a * 3), z * q * 0.52]; }), 0.045, gold, { stripes: 3, close: true });
    for (const k of [-1, 1]) s.cord(1, Array.from({ length: 11 }, (_, i) => { const t = i / 10 * PI; return [k * (0.02 + sin(t) * 0.36), 0.52 + sin(t * 2) * 0.13, 0.57 + sin(t) * 0.1]; }), 0.04, gold, { stripes: 3 }); s.add(1, new THREE.SphereGeometry(0.08, 8, 6), M([0, 0.52, 0.59]), gold);
    const end = new Sew(null, null, lite); end.cord(0, [[0, 0, 0], [0.01, -0.12, 0.02], [0, -0.25, 0.01], [0, -0.33, 0]], 0.036, gold, { stripes: 3 }); end.add(0, new THREE.SphereGeometry(0.055, 7, 5), M([0, -0.34, 0]), C('#c8452f')); end.add(0, new THREE.CylinderGeometry(0.045, 0.085, 0.17, 8, 1), M([0, -0.45, 0]), null, { tint: p => (Math.round(Math.atan2(p[2], p[0]) * 4) % 2 ? gold : C('#b57d17')) });
    const g = end.finish([1.5])[0]; return { geo: s.finish([1, 1.6]), mats: ['wool', 'felt'], parts: [{ geo: g, mat: 'felt', at: [-0.07, 0.5, 0.63], turn: 0, swing: [0.12, 0.16, 1.5, 0.12] }, { geo: g, mat: 'felt', at: [0.08, 0.5, 0.63], turn: 0.4, swing: [0.05, 0.14, 1.8, -0.2] }] };
  },
  // ---- a quilted mitt for the cold
  frostbite(lite) {
    const th = finger([[0.42, 0.78, 0.04, 0.3], [0.86, 1.12, 0.1, 0.29], [1.1, 1.53, 0.12, 0.25]]), Q = 0.4, dia = (x, y) => min(abs(sin((x + y) * PI / Q)), abs(sin((x - y) * PI / Q)));
    const f = (x, y, z) => {
      let d = rbox(x, y - 1.22, z, 0.71, 0.72, 0.34, 0.32); d = melt(d, egg(x, y - 1.66, z, 0.76, 0.72, 0.38), 0.12); const t = th(x, y, z); d = melt(d, t, 0.1);
      d -= 0.075 * (dia(x, y + 0.12) ** 0.8 - 0.3) * smooth(0.55, 0.75, y) * smooth(0.02, 0.2, abs(z)); d = melt(d, sleeve(x, y, z, 0.56, 0.49, 0.72), 0.1); const e = hypot(((abs(x) / 0.6) ** 3 + (abs(z) / 0.52) ** 3) ** (1 / 3) * 0.55 - 0.55, (y - 0.26) * 0.62) - 0.15; return hollow(min(d, e), x, y, z, 0.43, 0.37, 0.32);
    };
    const s = new Sew(f, closing({ y0: 1.3, span: 1.2, ang: 2, thumbs: [{ a: [0.5, 0.85, 0.05], b: [1.1, 1.53, 0.12], f: th, g: (x, y, z) => egg(x, y - 1.35, z, 0.74, 0.95, 0.38), rx: 8, ry: -42, rz: 26 }] }), lite), box = [-1, -0.1, -0.85, 1.5, 2.6, 0.85], blue = C('#3f6d9c'), deep = C('#213f66'), frost = C('#eaf6ff'), fur = C('#f1eadc'), shade = C('#b9ac98'), dark = C('#1d2740'), o = new THREE.Color();
    s.skin(0, box, lite ? 0.12 : 0.088, (p, n, l) => { const [x, y, z] = p; if (y < 0.5) return o.copy(y < 0.36 && hypot(x / 0.43, z / 0.37) < 0.95 ? dark : shade); const q = dia(x, y + 0.12); o.copy(blue).lerp(deep, 0.5 * smooth(0.9, 0.55, l)); return o.lerp(frost, min(0.92, 0.16 * smooth(0.6, 0, q) * smooth(0.62, 0.85, y) * smooth(0.05, 0.22, abs(z)) * (0.6 + 0.6 * smooth(1, 2, y)) + 0.8 * smooth(2.0, 2.45, y + noise(x * 3, y * 3, 7) * 0.35))); });
    s.seam(0, s.outline(box), C('#2d5382'), frost, { low: 0.68, inset: 0.07 });
    if (!lite) for (const side of [1, -1]) for (let k = -8; k < 12; k++) for (const e of [1, -1]) { const l = []; for (let i = 0; i < 26; i++) { const y = 0.66 + i * 0.07, x = e * (k * Q - (y + 0.12)); if (abs(x) < 0.74 && f(x, y, 0) < -0.16) l.push([x, y]); } if (l.length > 2) s.run(0, l, side, frost, { every: 0.133, len: 0.09, w: 0.014, up: 0.035 }); }
    // the fur: rows of tufts, longer ones below
    const r = rng(5), rows = lite ? 5 : 9, per = lite ? 18 : 32;
    for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) {
      const a = (i + j % 2 / 2 + r() * 0.6) / per * PI * 2, v = j / (rows - 1), t = lerp(-1.35, 1.5, v), x = cos(a), z = sin(a), q = (abs(x) ** 3 + abs(z) ** 3) ** (-1 / 3), out = cos(t) * 0.17, p = [x * q * (0.54 + out), 0.26 + sin(t) * 0.22, z * q * (0.46 + out)], n = new V3(x * cos(t), sin(t), z * cos(t)).normalize(), h = (0.17 + r() * 0.12) * (lite ? 1.3 : 1), w = (0.05 + r() * 0.03) * (lite ? 1.7 : 1);
      const d = new V3(x * 0.55 + (r() - 0.5) * 0.5, -0.75 + (r() - 0.5) * 0.4, z * 0.55 + (r() - 0.5) * 0.5).addScaledVector(n, 0.55).normalize(), e = new V3().crossVectors(d, n).normalize(), g = new V3().crossVectors(e, d); o.copy(fur).lerp(shade, r() * 0.25 + 0.3 * (1 - v));
      const at = (a2, b2, c2, k) => s.vert(0, [0, 1, 2].map(m => p[m] + d.getComponent(m) * a2 + e.getComponent(m) * b2 + g.getComponent(m) * c2), n.toArray(), o, k, null, p), A = at(0, w, 0, 0.8), B = at(0, -w, 0, 0.8), D = at(h * 0.45, 0, w * 0.9, 1), T = at(h, (r() - 0.5) * 0.05, 0.02, 1.12); s.tri(0, A, D, B); s.tri(0, A, T, D); s.tri(0, B, D, T);
    }
    // ice that grew out of the knuckles
    const ice = C('#bfe6fb'), tip = C('#ffffff'), root = C('#5fa9d8');
    for (const [x, y, z, h, w, ax, az] of [[-0.5, 1.6, -0.3, 0.55, 0.1, -0.35, -0.75], [-0.33, 1.72, -0.36, 0.85, 0.13, -0.2, -0.5], [-0.12, 1.75, -0.4, 0.62, 0.11, 0.05, -0.95], [0.05, 1.8, -0.36, 1.02, 0.145, 0.03, -0.38], [0.24, 1.74, -0.4, 0.66, 0.11, 0.12, -0.9], [0.4, 1.7, -0.34, 0.9, 0.13, 0.28, -0.5], [0.56, 1.56, -0.28, 0.52, 0.1, 0.45, -0.75], [-0.02, 1.62, -0.42, 0.36, 0.08, -0.2, -1.3], [0.36, 1.55, -0.4, 0.3, 0.07, 0.2, -1.4], [-0.3, 1.56, -0.4, 0.32, 0.075, -0.3, -1.3]]) {
      const g = new THREE.LatheGeometry([[w * 0.85, -0.12], [w, h * 0.55], [0.001, h]].map(q => new THREE.Vector2(...q)), 5), m = M([x, y, z], [ax, 1, az], 1, x * 9); s.add(1, g, m, null, { hard: true, tint: (p, n) => { const k = hypot(p[0] - x, p[1] - y, p[2] - z) / h; return o.copy(root).lerp(ice, smooth(0, 0.5, k)).lerp(tip, smooth(0.55, 1, k) * 0.8).multiplyScalar(0.86 + 0.2 * abs(n[0])); }, piv: [x, y, z] });
    }
    for (let i = 0; i < (lite ? 5 : 11); i++) { const x = lerp(-0.5, 0.55, i / 10) + r() * 0.05, q = s.onto(x, 1.6 + r() * 0.16 - abs(x) * 0.12, -1); if (q) s.patch(0, x, q.p[1], -1, round(0.1 + r() * 0.07, 0.08 + r() * 0.05), 0.05, frost, { n: 9, rings: [0.5, 0.85, 1, 1.05] }); }   // (snow around their feet)
    return { geo: s.finish([1.8, 1]), mats: ['quilt', 'ice'], parts: [], motes: 'snow' };
  },
  // ---- thin torn linen that nobody seems to be in
  phantom(lite) {
    const F = [[[0.36, 1.12, 0, 0.17], [0.46, 1.55, -0.02, 0.145], [0.64, 1.95, 0.02, 0.13], [0.7, 2.28, 0.14, 0.085]], [[0.12, 1.2, 0, 0.17], [0.13, 1.72, -0.03, 0.15], [0.23, 2.18, 0.01, 0.13], [0.2, 2.56, 0.14, 0.085]], [[-0.13, 1.2, 0, 0.17], [-0.2, 1.68, -0.03, 0.145], [-0.2, 2.1, 0.01, 0.125], [-0.31, 2.46, 0.15, 0.08]], [[-0.36, 1.1, 0, 0.16], [-0.53, 1.45, -0.02, 0.135], [-0.6, 1.8, 0.02, 0.115], [-0.76, 2.08, 0.13, 0.075]]], fs = F.map(p => finger(p, 0.8)), TH = [[0.34, 0.7, 0.03, 0.19], [0.68, 0.98, 0.07, 0.15], [0.82, 1.32, 0.1, 0.13], [0.98, 1.6, 0.2, 0.08]], th = finger(TH, 0.85);
    const f = (x, y, z) => { let d = rbox(x, y - 0.95, z, 0.5, 0.45, 0.2, 0.19); for (const g of fs) d = melt(d, g(x, y, z), 0.09); d = melt(d, th(x, y, z), 0.13); const q = smooth(0.62, 0, y), w = 0.045 * q * sin(Math.atan2(z, x) * 7 + 1), a = 0.36 + 0.3 * q ** 1.5 + w, c = 0.21 + 0.36 * q ** 1.3 + w; d = melt(d, sleeve(x, y, z, a, c, 0.72), 0.16); return hollow(d + 0.012 * sin(x * 9 + y * 5) * sin(y * 7 - x * 3), x, y, z, a - 0.13, c - 0.13, 0.36); }, rest = (x, y, z) => fs.reduce((d, g) => min(d, g(x, y, z)), rbox(x, y - 0.95, z, 0.5, 0.45, 0.2, 0.19));
    const s = new Sew(f, closing({ y0: 1.25, span: 1.25, ang: 2.7, thumbs: [{ a: [0.42, 0.78, 0.05], b: [0.95, 1.55, 0.18], f: th, g: rest, rx: 8, ry: -42, rz: 26 }] }), lite), box = [-1, -0.1, -0.8, 1.2, 2.8, 0.8], pale = C('#fffdf2'), grey = C('#a3b7b8'), dirt = C('#a99f86'), o = new THREE.Color();
    s.skin(0, box, lite ? 0.11 : 0.066, (p, n, l) => { const [x, y, z] = p; return o.copy(pale).lerp(grey, 0.7 * smooth(0.95, 0.5, l) + 0.25 * noise(x * 4, y * 2.2, 8)).lerp(dirt, 0.6 * smooth(0.5, 0, y) * noise(x * 5 + z * 4, y * 5, 3)); });
    const thread = C('#8b9d9c'); s.seam(0, s.outline(box), C('#dfe5dc'), thread, { low: 0.42, wide: 0.012, inset: 0.05, sew: { every: 0.17, len: 0.07, w: 0.012 } });
    if (!lite) { const l = [[-0.27, 0.86], [-0.1, 0.72], [0.12, 0.68], [0.28, 0.74]]; for (const a of [0.8, -0.8]) s.run(0, l, -1, C('#c8452f'), { every: 0.135, len: 0.15, w: 0.015, across: a, up: 0.012 }); }
    // the button eyes, one a little bigger, each held by a cross of thread
    const eyes = []; for (const [x, y, q, c] of [[-0.21, 1.06, 0.145, '#1d2740'], [0.2, 1.1, 0.122, '#262019']]) {
      const e = new Sew(null, null, lite), k = C(c); e.add(0, new THREE.LatheGeometry([[q, 0], [q, 0.035], [q * 0.92, 0.06], [q * 0.74, 0.06], [q * 0.62, 0.03], [0.001, 0.035]].map(v => new THREE.Vector2(...v)), lite ? 10 : 22), M([0, 0, 0], [0, 0, 1]), k);
      for (const a of [1, -1]) e.cord(0, [[-q * 0.34, -a * q * 0.34, 0.03], [-q * 0.14, -a * q * 0.14, 0.058], [q * 0.14, a * q * 0.14, 0.058], [q * 0.34, a * q * 0.34, 0.03]], 0.014, C('#f3ead7'), { n: 5 }); const at = s.onto(x, y, -1); eyes.push({ geo: e.finish([1])[0], mat: 'button', at: at.p.map((v, i) => v + at.n[i] * 0.05), face: at.n, blink: true });
    }
    const loose = [...F.map(q => q[3]), TH[3], [-0.55, 0.05, 0.2], [0.5, 0.06, -0.25]].map((p, i) => ({ p: p.slice(0, 3), b: s.bend(p.slice(0, 3)), l: [0.55, 0.75, 0.6, 0.7, 0.45, 0.4, 0.5][i], ph: i * 2.1 }));
    return { geo: s.finish([1.5]), mats: ['linen'], parts: eyes, threads: loose };
  },
  // ---- a smith's gauntlet, hot from inside
  overkill(lite) {
    const F = [[[0.52, 1.18, 0, 0.25], [0.64, 1.7, 0.02, 0.24], [0.77, 2.15, 0.06, 0.205]], [[0.175, 1.24, 0, 0.25], [0.21, 1.82, 0.02, 0.25], [0.26, 2.33, 0.06, 0.215]], [[-0.175, 1.24, 0, 0.25], [-0.22, 1.78, 0.02, 0.245], [-0.28, 2.25, 0.06, 0.21]], [[-0.52, 1.14, 0, 0.24], [-0.65, 1.6, 0.02, 0.225], [-0.79, 1.97, 0.06, 0.19]]], fs = F.map(p => finger(p)), TH = [[0.44, 0.7, 0.06, 0.3], [0.88, 1.03, 0.13, 0.29], [1.12, 1.44, 0.18, 0.24]], th = finger(TH);
    const f = (x, y, z) => { let d = rbox(x, y - 0.98, z, 0.72, 0.5, 0.33, 0.26); for (const g of fs) d = melt(d, g(x, y, z), 0.07); d = melt(d, th(x, y, z), 0.11); d = melt(d, egg(x - 0.38, y - 0.86, z - 0.18, 0.28, 0.34, 0.23), 0.08); d = melt(d, egg(x + 0.42, y - 0.86, z - 0.16, 0.22, 0.36, 0.22), 0.08); d = melt(d, sleeve(x, y, z, 0.56, 0.48, 0.66), 0.1); if (z > 0) d += 0.05 * bump(hypot(x, y - 1.06), 0, 0.26); return hollow(d, x, y, z, 0.42, 0.36, 0.3); }, rest = (x, y, z) => fs.reduce((d, g) => min(d, g(x, y, z)), rbox(x, y - 0.98, z, 0.72, 0.5, 0.33, 0.26));
    const s = new Sew(f, closing({ y0: 1.32, span: 1.1, ang: 2.9, thumbs: [{ a: [0.5, 0.75, 0.08], b: [1.12, 1.44, 0.18], f: th, g: rest, rx: 8, ry: -46, rz: 28 }] }), lite), box = [-1.2, -0.05, -0.75, 1.55, 2.7, 0.85], hide = C('#4a2f22'), burnt = C('#1c1412'), ash = C('#6b5a4c'), iron = C('#5a5d67'), edge = C('#a3a8b4'), black = C('#26272d'), o = new THREE.Color();
    const FIRE = [[[-0.42, 1.24], [-0.26, 1.12], [-0.2, 1.17], [-0.02, 1.04], [0.08, 1.08], [0.2, 0.93], [0.17, 0.82], [0.27, 0.7]], [[-0.02, 1.04], [-0.1, 0.93], [-0.05, 0.82], [-0.14, 0.7]], [[0.08, 1.08], [0.16, 1.2], [0.13, 1.3], [0.24, 1.45]], [[-0.26, 1.12], [-0.42, 1.04], [-0.46, 0.92]], [[0.72, 0.98], [0.86, 1.1], [0.9, 1.24], [1.02, 1.36]], [[-0.24, 1.66], [-0.2, 1.8], [-0.27, 1.92], [-0.22, 2.06]], [[0.7, 1.72], [0.66, 1.84], [0.73, 1.94], [0.7, 2.04]]], glowing = C('#a8401a');
    s.skin(0, box, lite ? 0.13 : 0.1, (p, n, l) => { const [x, y, z] = p, w = noise(x * 3 + 2, y * 3 + z, 6); o.copy(hide).lerp(burnt, 0.6 * smooth(0.4, 0.75, w) + 0.3 * smooth(0.9, 0.5, l)).lerp(ash, 0.3 * smooth(0.6, 0.85, noise(x * 7, y * 7, 4))); if (z > 0) { let d = 1; for (const c of FIRE) for (const q of c) d = min(d, hypot(q[0] - x, q[1] - y)); o.lerp(glowing, 0.75 * smooth(0.19, 0.03, d)); } return o; });
    s.seam(0, s.outline(box), burnt, C('#8c6b4a'), { low: 0.62, back: false, sew: { every: 0.15, len: 0.085, w: 0.016 } });
    const metal = (p, n) => o.copy(iron).lerp(black, 0.35 * smooth(0.3, 0.8, noise(p[0] * 2 + 7, p[1] * 2 + p[2], 9))), rivet = new THREE.SphereGeometry(1, lite ? 4 : 6, 2, 0, PI * 2, 0, PI / 2), stud = (p, n, r = 0.045, piv = null) => s.add(1, rivet, M(p, n, [r, r * 0.8, r]), edge, { piv });
    // a bent plate around a finger: from a to b, r away from its middle, open towards the palm
    const plate = (a, b, r0, r1, wide, thick = 0.045) => {
      const A = new V3(...a), B = new V3(...b), D = B.clone().sub(A), L = D.length(); D.normalize(); const X = new V3(D.y, -D.x, 0).normalize(), Z = new V3().crossVectors(X, D).negate(), n = lite ? 5 : 9, piv = A.clone().lerp(B, 0.5).toArray(), rows = [[-0.02, -thick, 0.6], [-0.02, 0, 1.5], [0.045, 0.012, 1], [L - 0.045, 0.012, 1], [L + 0.02, 0, 1.5], [L + 0.02, -thick, 0.6]], ids = [];
      rows.forEach(([v, h, k], j) => { const row = []; for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * wide * R, rr = lerp(r0, r1, v / L) + h - (i === 0 || i === n ? thick * 0.7 : 0), ridge = 1 + 0.06 * bump(t, 0, 0.25), d = X.clone().multiplyScalar(sin(t)).addScaledVector(Z, cos(t)), p = A.clone().addScaledVector(D, v).addScaledVector(d, rr * ridge); const nn = d.clone().addScaledVector(D, j < 2 ? -0.8 : j > 3 ? 0.8 : 0).normalize().toArray(), c = metal(p.toArray(), nn).clone().lerp(edge, k > 1 ? 0.75 : i === 0 || i === n ? 0.5 : 0); row.push(s.vert(1, p.toArray(), nn, c, k < 1 ? 0.5 : 1, null, piv)); } ids.push(row); });
      const flip = new V3().crossVectors(X, D).dot(Z) < 0; for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) { const q = [ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]]; if (flip) s.quad(1, q[3], q[2], q[1], q[0]); else s.quad(1, ...q); }
      return { p: t => A.clone().lerp(B, t), X, Z, piv };
    };
    const back = p => [p[0], p[1], p[2]], on = (q, t) => { const k = t * 2, i = min(1, Math.floor(k)), u = k - i; return [0, 1, 2, 3].map(j => lerp(q[i][j], q[i + 1][j], u)); }, hot = C('#ff7a24'), core = C('#ffd089');
    for (const q of [...F, TH]) for (const [a, b] of q === TH ? [[0.36, 0.66], [0.7, 1.02]] : [[0.3, 0.55], [0.58, 0.79], [0.82, 1.05]]) {
      const A = on(q, a), B = on(q, min(1, b)); if (b > 1) { B[1] += 0.06; } const g = plate(back(A), back(B), A[3] + 0.05, B[3] + (b > 1 ? 0.0 : 0.035), 215); const m = g.p(0.5), r = (A[3] + B[3]) / 2 + 0.055; if (!lite) for (const e of [-1, 1]) { const d = g.X.clone().multiplyScalar(e * sin(1.35)).addScaledVector(g.Z, cos(1.35)); stud(m.clone().addScaledVector(d, r).toArray(), d.toArray(), 0.034, g.piv); }
      if (a > 0.4 || q === TH) { const t = on(q, a - 0.015), D = new V3(...B).sub(new V3(...A)).normalize(); const P = []; for (let i = 0; i <= 8; i++) { const w = (i / 8 - 0.5) * 200 * R; P.push(new V3(t[0], t[1], t[2]).addScaledVector(g.X, sin(w) * (t[3] + 0.02)).addScaledVector(g.Z, cos(w) * (t[3] + 0.02)).toArray()); } s.cord(2, P, 0.022, hot, { n: 4 }); }   // (heat between the plates)
    }
    // the back of the hand: two big plates over each other, four forged knuckles
    const shell = (cx, cy, sh, th) => s.patch(1, cx, cy, -1, sh, th, null, { n: 30, rings: [0.5, 0.9, 1, 1.01], edge: 0.55, tint: p => metal(p).clone() });
    shell(0, 0.8, round(0.7, 0.26, 5), 0.07); shell(0, 1.12, t => { const [x, y] = round(0.74, 0.25, 5)(t); return [x, y + 0.05 * cos(x * 2.2) - 0.03]; }, 0.11);
    for (const [x, y, w] of [[0.53, 1.29, 0.17], [0.18, 1.37, 0.18], [-0.18, 1.36, 0.18], [-0.53, 1.26, 0.165]]) { const q = s.onto(x, y, -1); s.add(1, new THREE.CylinderGeometry(w * 0.3, w * 1.2, 0.34, 4, 1), M(q.p.map((v, i) => v + [0, 0.02, -0.13][i]), [x * 0.2, 0.28, -1], 1, PI / 4), null, { hard: true, tint: (p, n) => metal(p).clone().lerp(edge, n[2] < -0.85 ? 0.75 : 0.15) }); }
    for (const [x, y] of [[-0.58, 0.68], [0.58, 0.68], [-0.62, 0.98], [0.62, 0.98], [-0.2, 0.66], [0.2, 0.66]]) { const q = s.onto(x, y, -1); stud([q.p[0], q.p[1], q.p[2] - (y > 0.9 ? 0.1 : 0.065)], q.n, 0.05); }
    // the flared cuff: eight staves, two bands with rivets
    const ring = (y, a) => [cos(a), sin(a)].map((v, i, w) => v * (abs(w[0]) ** 3 + abs(w[1]) ** 3) ** (-1 / 3) * [lerp(0.86, 0.6, smooth(0, 0.62, y)), lerp(0.76, 0.52, smooth(0, 0.62, y))][i]);
    for (let i = 0; i < 8; i++) { const n = lite ? 2 : 4, a0 = (i - 0.45) / 8 * PI * 2 - 0.02, a1 = (i + 0.55) / 8 * PI * 2 + 0.02, big = 1 + i % 2 * 0.03, Y = [0, 0.03, 0.3, 0.58, 0.6], id = []; for (const inn of [0, 1]) Y.forEach((y, j) => { for (let k = 0; k <= n; k++) { const a = lerp(a0, a1, k / n), [x, z] = ring(y, a), q = big * (inn ? 0.93 : j === 0 || j === 4 ? 0.985 : 1.01), g = new V3(x, 0.25, z).normalize(); if (inn) g.negate(); const p = [x * q, y + (j < 2 ? 0.05 * sin(k / n * PI) - 0.02 : 0), z * q]; id.push(s.vert(1, p, g.toArray(), metal(p).clone().lerp(edge, !inn && (j < 2 || k === 0 || k === n) ? 0.6 : 0), inn ? 0.4 : 1)); } });
      const w = n + 1, at = (j, k, q = 0) => id[q * 5 * w + j * w + k]; for (let j = 0; j < 4; j++) for (let k = 0; k < n; k++) { s.quad(1, at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k + 1)); s.quad(1, at(j, k, 1), at(j, k + 1, 1), at(j + 1, k + 1, 1), at(j + 1, k, 1)); } for (let k = 0; k < n; k++) s.quad(1, at(0, k), at(0, k + 1), at(0, k + 1, 1), at(0, k, 1)); for (let j = 0; j < 4; j++) { s.quad(1, at(j, 0), at(j, 0, 1), at(j + 1, 0, 1), at(j + 1, 0)); s.quad(1, at(j, n), at(j + 1, n), at(j + 1, n, 1), at(j, n, 1)); } }
    for (const [y, h] of [[0.13, 0.05], [0.56, 0.055]]) { const m = lite ? 16 : 32, id = []; for (let i = 0; i < m; i++) { const a = i / m * PI * 2; [[-h, 1.0], [-h * 0.7, 1.07], [h * 0.7, 1.07], [h, 1.0]].forEach(([v, k], j) => { const [x, z] = ring(y + v, a), p = [x * k, y + v, z * k]; id.push(s.vert(1, p, new V3(x, j % 3 ? 0 : sign(v) * 1.5, z).normalize().toArray(), metal(p).clone().lerp(edge, j % 3 ? 0.25 : 0.7))); }); } for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = (i + 1) % m * 4 + j; s.quad(1, id[a], id[a + 1], id[b + 1], id[b]); } if (!lite) for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * PI * 2, [x, z] = ring(y, a); stud([x * 1.06, y, z * 1.06], [x, 0, z], 0.036); } }
    // cracks with fire behind them: over the back plates and across the palm, wide in the middle, thin at the ends
    const crack = (pts, side, up, w = 0.03) => { const n = pts.length - 1, W = pts.map((p, i) => w * (0.25 + 0.75 * sin(max(0.05, i / n) * PI * 0.93))); s.line(2, pts.map((p, i) => [...p, W[i]]), side, hot, 1, up); s.line(2, pts.map((p, i) => [...p, W[i] * 0.42]), side, core, 1, up + 0.006); };
    crack([[-0.5, 1.22], [-0.38, 1.13], [-0.3, 1.16], [-0.16, 1.02], [-0.03, 1.07], [0.12, 0.94], [0.2, 0.98]], -1, 0.118, 0.036); crack([[-0.16, 1.02], [-0.2, 0.93], [-0.12, 0.88]], -1, 0.118, 0.022); crack([[0.52, 1.22], [0.42, 1.1], [0.46, 1.0], [0.36, 0.93]], -1, 0.118, 0.028); crack([[-0.36, 0.72], [-0.22, 0.78], [-0.1, 0.7], [0.08, 0.77], [0.3, 0.7]], -1, 0.078, 0.028);
    FIRE.forEach((c, i) => crack(c, 1, 0.008, [0.045, 0.032, 0.028, 0.024, 0.024, 0.02, 0.018][i]));
    return { geo: s.finish([2.1, 1.3, 1]), mats: ['scorched', 'iron', 'hot'], parts: [], motes: 'ember' };
  },
  // ---- not to wear: the little felt glove that stands for a Slap
  token(lite) {
    const F = [[0.46, 2.0], [0.16, 2.3], [-0.17, 2.2], [-0.48, 1.86]].map(([x, y]) => [[x * 0.85, 1.1, 0, 0.21], [x * 1.62, y, 0, 0.19]]), fs = F.map(p => finger(p, 0.8)), th = finger([[0.4, 0.75, 0, 0.25], [0.98, 1.36, 0.03, 0.225]], 0.8);
    const f = (x, y, z) => { let d = rbox(x, y - 0.9, z, 0.6, 0.48, 0.22, 0.2); for (const g of fs) d = melt(d, g(x, y, z), 0.05); d = melt(d, th(x, y, z), 0.12); return melt(d, sleeve(x, y, z, 0.56, 0.3, 0.6), 0.08); };
    const s = new Sew(f, null, lite), box = [-1, -0.1, -0.5, 1.4, 2.6, 0.5], gold = C('#e3a031'), deep = C('#a3641a'), red = C('#c8452f'), o = new THREE.Color();
    s.skin(0, box, lite ? 0.15 : 0.09, (p, n, l) => o.copy(p[1] < 0.42 ? red : gold).lerp(p[1] < 0.42 ? C('#7a2418') : deep, 0.6 * smooth(0.95, 0.5, l))); s.seam(0, s.outline(box), deep, C('#fff6dd'), { low: 0.5, sew: { every: 0.17, len: 0.11, w: 0.022 } }); s.run(0, [[-0.5, 0.42], [0.5, 0.42]], 1, C('#fff6dd'), { every: 0.16, len: 0.1, w: 0.022 });
    return { geo: s.finish([1.4]), mats: ['felt'], parts: [] };
  },
};
const MATS = {
  leather: { cloth: 'leather', bumpScale: 1.6, roughness: 0.62 }, brass: { roughness: 0.32, metalness: 0.35, emissive: '#3a2404' }, wool: { cloth: 'wool', bumpScale: 3, roughness: 1 }, felt: { cloth: 'felt', bumpScale: 2, roughness: 1 },
  quilt: { cloth: 'quilt', bumpScale: 1, roughness: 0.6 }, ice: { roughness: 0.12, metalness: 0, emissive: '#1d4a68', emissiveIntensity: 0.55 }, button: { roughness: 0.3 },
  scorched: { cloth: 'leather', bumpScale: 2.2, roughness: 0.8 }, iron: { cloth: 'iron', bumpScale: 1.6, roughness: 0.42, metalness: 0.35 }, dull: { cloth: 'iron', bumpScale: 2, roughness: 0.95, color: '#a5a29c' }, dead: { cloth: 'leather', bumpScale: 2.2, roughness: 0.95 }, hot: { basic: true }, cold: { basic: true, color: '#2b2523' },
};
// Phantom's linen: the holes and the frayed hem are painted, front on the left half and back on the right
function rags() {
  return drawTex('slap-rags', 1024, 512, g => {
    const r = rng(12); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 1024, 512); const at = (x, y, back) => [(x / 3 + 0.5) * 512 + (back ? 512 : 0), 512 - y / 3 * 512];
    for (const [x, y, q, s, back] of [[-0.26, 1.24, 0.15, 1.3, 0], [0.24, 0.94, 0.1, 0.8, 0], [0.46, 1.6, 0.07, 1.6, 0], [-0.2, 1.95, 0.06, 1.5, 0], [-0.1, 0.42, 0.13, 0.7, 0], [0.02, 1.42, 0.12, 0.8, 1], [-0.38, 0.72, 0.12, 1.3, 1], [0.3, 0.5, 0.1, 0.8, 1], [0.19, 2.02, 0.06, 1.7, 1], [-0.54, 1.52, 0.05, 1.5, 1]]) {
      const [cx, cy] = at(x, y, back), k = q * 171; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2, d = k * (0.72 + r() * 0.5); g.lineTo(cx + cos(a) * d, cy + sin(a) * d * s); } g.fill();
      g.strokeStyle = '#d0d0d0'; for (let i = 0; i < 3 + q * 26; i++) { const u = (r() * 2 - 1) * k * 0.8, up = r() < 0.6; g.lineWidth = 1 + r() * 1.3; g.beginPath(); if (up) { g.moveTo(cx + u, cy - k * s); g.quadraticCurveTo(cx + u + (r() - 0.5) * 9, cy, cx + u + (r() - 0.5) * 6, cy + (r() < 0.35 ? 0 : k * s)); } else { g.moveTo(cx - k, cy + u * s); g.quadraticCurveTo(cx, cy + u * s + 5, cx + k, cy + u * s); } g.stroke(); }   // (threads that still hold)
    }
    g.fillStyle = '#000'; for (let i = 0; i < 150; i++) { const x = i / 150 * 1024, h = 4 + 26 * noise(i * 0.35, 1, 3) * (0.5 + r() * 0.7); g.beginPath(); g.moveTo(x, 520); g.lineTo(x + 3.5, 512 - h); g.lineTo(x + 8, 520); g.fill(); }
  });
}
function material(key) {
  if (key === 'dead' && !made.dead) { const m = mat(key, MATS[key]); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vec3( 0.9, 0.86, 0.82 ) * dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) );'); }; m.customProgramCacheKey = () => 'slap-dead'; }   // (gone out: no red left in it)
  if (key !== 'linen') return mat(key, MATS[key]); if (made.linen) return made.linen;
  const m = mat('linen', { cloth: 'linen', bumpScale: 1.2, roughness: 0.95, transparent: true, side: THREE.DoubleSide, alphaTest: 0.12, opacity: 0.9, emissive: '#5c7376', emissiveIntensity: 0.22 }), t = rags(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  m.onBeforeCompile = s => { s.uniforms.uRags = { value: t }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uRags;').replace('#include <map_fragment>', `float weave = texture2D( map, vMapUv ).g; diffuseColor.rgb *= 0.55 + 0.5 * weave;
diffuseColor.a *= texture2D( uRags, vec2( ( clamp( vAt.x / 3.0 + 0.5, 0.004, 0.996 ) + ( vAt.z > 0.0 ? 0.0 : 1.0 ) ) * 0.5, vAt.y / 3.0 ) ).g * ( 0.5 + 0.62 * weave );`); };
  m.customProgramCacheKey = () => 'slap-linen'; return m;
}
const shapes = new Map();
const shape = (id, lite) => { const k = id + (lite ? '~' : ''); if (!shapes.has(k)) shapes.set(k, LIST[id](lite)); return shapes.get(k); };

// ---------------- what drifts off a glove ----------------
const dot = () => drawTex('slap-dot', 64, 64, g => { const f = g.createRadialGradient(32, 32, 2, 32, 32, 31); f.addColorStop(0, '#fff'); f.addColorStop(0.45, 'rgba(255,255,255,.85)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
const DRIFT = {   // n, how fast they go up, how long they last, size, colour first and last, how see-through
  snow: { n: 16, up: -0.42, life: 2.6, size: 0.085, c: ['#ffffff', '#dff1ff'], a: 0.95, from: [0.75, 1.5, 0.4, 1.35] }, ember: { n: 12, up: 0.62, life: 2.2, size: 0.075, c: ['#ffc061', '#e0461a'], a: 1, from: [0.7, 1.3, 0.4, 1.2] },
  smoke: { n: 12, up: 0.7, life: 2.8, size: 0.62, c: ['#8b8580', '#c9c6c1'], a: 0.32, from: [0.6, 1.1, 0.35, 1.5] },
};
function drift(group) {
  let m = null, k = null, P = [], c0, c1, r = rng(31), kind = null; const v = new V3(), up = new V3(), c = new THREE.Color();
  const set = to => { if (to === kind) return; kind = to; if (m) { group.remove(m); m.geometry.dispose(); m = null; } if (!to) return; k = DRIFT[to]; c0 = C(k.c[0]); c1 = C(k.c[1]); P = Array.from({ length: k.n }, (_, i) => ({ t: -i / k.n * k.life, x: 0, y: 0, z: 0, ph: r() * 7 })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(k.n * 4), 4)); g.boundingSphere = new THREE.Sphere(new V3(0, 1.3, 0), 3.5); made[to] = made[to] || new THREE.PointsMaterial({ map: dot(), size: k.size, vertexColors: true, transparent: true, depthWrite: false }); m = new THREE.Points(g, made[to]); m.renderOrder = 3; group.add(m); };
  return {
    set, tick(dt, t) {
      if (!m) return; const e = group.matrixWorld.elements, p = m.geometry.attributes.position, q = m.geometry.attributes.color, l = hypot(e[1], e[5], e[9]) || 1; up.set(e[1] / l, e[5] / l, e[9] / l);
      P.forEach((o, i) => { o.t += dt; if (o.t > k.life) o.t -= k.life; if (o.t >= 0 && !(o.t - dt >= 0 && o.on)) { o.on = true; o.x = (r() * 2 - 1) * k.from[0]; o.y = k.from[1] + (r() - 0.5) * k.from[3]; o.z = (r() < 0.5 ? -1 : 1) * k.from[2]; } if (o.t < 0) { q.setXYZW(i, 0, 0, 0, 0); return; }
        const s = k.up * dt; o.x += up.x * s + sin(t * 1.3 + o.ph) * dt * 0.12; o.y += up.y * s; o.z += up.z * s + cos(t * 1.1 + o.ph) * dt * 0.12; const u = o.t / k.life; c.copy(c0).lerp(c1, u); p.setXYZ(i, o.x, o.y, o.z); q.setXYZW(i, c.r, c.g, c.b, k.a * smooth(0, 0.15, u) * (1 - smooth(0.55, 1, u))); });
      p.needsUpdate = q.needsUpdate = true;
    },
  };
}
// Phantom's loose threads: they float up, whichever way the hand is held
function threads(group, list) {
  const S = 9, g = new THREE.BufferGeometry(), I = [], P = new THREE.BufferAttribute(new Float32Array(list.length * S * 9), 3); list.forEach((_, i) => { for (let s = 0; s < S - 1; s++) for (let e = 0; e < 3; e++) { const a = (i * S + s) * 3 + e, b = (i * S + s) * 3 + (e + 1) % 3; I.push(a, b, b + 3, a, b + 3, a + 3); } }); g.setAttribute('position', P); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new V3(0, 1.4, 0), 2.6);
  const m = new THREE.Mesh(g, (made.thread = made.thread || new THREE.MeshBasicMaterial({ color: '#c9d2cc', side: THREE.DoubleSide }))); group.add(m); const u = new V3(), a = new V3(), b = new V3(), p = new V3();
  return { m, tick(t, curl) {
    const e = group.matrixWorld.elements, l = hypot(e[1], e[5], e[9]) || 1; u.set(e[1] / l, e[5] / l, e[9] / l); a.set(1, 0, 0).addScaledVector(u, -u.x).normalize(); b.crossVectors(u, a); let i = 0;
    for (const h of list) for (let s = 0; s < S; s++) { const k = s / (S - 1), w = h.l * 0.3 * k; p.set(lerp(h.p[0], h.b[0], curl), lerp(h.p[1], h.b[1], curl), lerp(h.p[2], h.b[2], curl)).addScaledVector(u, h.l * k).addScaledVector(a, sin(t * 0.9 + h.ph + k * 4) * w).addScaledVector(b, cos(t * 0.7 + h.ph * 2 + k * 3.4) * w); const r = 0.013 * (1 - k * 0.7); for (let q = 0; q < 3; q++, i++) { const c = cos(q * 2.094) * r, d = sin(q * 2.094) * r; P.setXYZ(i, p.x + a.x * c + b.x * d, p.y + a.y * c + b.y * d, p.z + a.z * c + b.z * d); } }
    P.needsUpdate = true;
  } };
}

// ---------------- a glove ----------------
// Standing up, palm to +z, the cuff's opening at (0, 0, 0). userData: tick(dt, t), curl(0 open .. 1 fist), lit(on),
// id 'token' is the small felt glove that stands for a Slap.
// lite (true: less detail), still (true: nothing drifts off it, no swinging), dispose().
export function gloveModel(id) {
  if (!LIST[id]) id = 'default';
  const g = new THREE.Group(), ud = g.userData, hand = [], parts = []; let now = null, lite = null, curl = 0, on = true, clock = 0; const dr = drift(g); let th = null;
  const mesh = (geo, m) => { const x = new THREE.Mesh(geo, material(m)); x.castShadow = m !== 'hot' && m !== 'ice'; x.receiveShadow = m !== 'hot'; if (m === 'linen') x.renderOrder = 2; return x; };
  const dress = () => {
    lite = !!ud.lite; now = shape(id, lite); for (const x of [...hand.splice(0), ...parts.splice(0).map(p => p.x)]) g.remove(x);
    now.geo.forEach((q, i) => { const x = mesh(q, now.mats[i]); x.morphTargetInfluences = [curl]; hand.push(x); g.add(x); });
    for (const p of now.parts) { const x = mesh(p.geo, p.mat); x.position.set(...p.at); if (p.face) x.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(...p.face)); parts.push({ x, ...p }); g.add(x); }
    if (th) { g.remove(th.m); th.m.geometry.dispose(); th = null; } if (now.threads && !lite) th = threads(g, now.threads); heat();
  };
  const heat = () => { if (id === 'overkill') { hand[0].material = material(on ? 'scorched' : 'dead'); hand[1].material = material(on ? 'iron' : 'dull'); hand[2].material = material(on ? 'hot' : 'cold'); } dr.set(lite || ud.still ? null : id === 'overkill' ? (on ? 'ember' : 'smoke') : now.motes || null); };
  ud.id = id; ud.curl = k => { curl = k; for (const x of hand) x.morphTargetInfluences[0] = k; }; ud.lit = v => { if (on !== !!v) { on = !!v; heat(); } };
  ud.tick = (dt, t) => {
    if (lite !== !!ud.lite) dress(); clock = t; const e = g.matrixWorld.elements, down = e[5] < 0;
    for (const p of parts) if (p.swing && !ud.still) { const [a, k, s, z] = p.swing, w = down ? -1 : 1; p.x.rotation.set((down ? PI - a : a) + sin(t * s) * k * w, p.turn, (z || 0) + sin(t * s * 0.77 + 1) * k * 0.6, 'YXZ'); } else if (p.swing) p.x.rotation.set(down ? PI - p.swing[0] : p.swing[0], p.turn, p.swing[3] || 0, 'YXZ'); else if (p.blink) { const q = t % 5.2, k = ud.still ? 1 : 1 - 0.93 * smooth(0, 0.16, q) * (1 - smooth(0.3, 0.55, q)); p.x.scale.set(1, k, 1); }
    if (id === 'overkill') made.hot.color.setScalar(ud.still ? 1 : 0.86 + 0.14 * sin(t * 1.9)); dr.tick(dt, t); if (th) th.tick(ud.still ? 0 : t, curl);
  };
  ud.dispose = () => { dr.set(null); if (th) th.m.geometry.dispose(); g.removeFromParent(); };
  dress(); ud.tick(0, 0); return g;
}
export const triangles = id => shape(id, false).geo.reduce((n, g) => n + g.index.count / 3, 0) + shape(id, false).parts.reduce((n, p) => n + p.geo.index.count / 3, 0);

// ---------------- on a player ----------------
const REST = 0.92, SIZE = 1.25, CUFF = -1.2, KEEP = 0.76, cutBlocks = new Map();
// the arm without its hand: it ends inside the cuff. The picture on the sleeve stays where it is.
function shorter(g) {
  if (cutBlocks.has(g)) return cutBlocks.get(g); const c = g.clone(), P = c.attributes.position, U = c.attributes.uv, Q = c.attributes.normal; g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y; let v0 = 0, v1 = 0;
  for (let i = 0; i < 16; i++) { if (P.getY(i) < y0 + 0.001 || P.getY(i) <= y0 + 0.05) v0 = U.getY(i); if (P.getY(i) >= y1 - 0.05) v1 = U.getY(i); }
  for (let i = 0; i < P.count; i++) if (P.getY(i) < y0 + 0.2) { P.setY(i, P.getY(i) + KEEP); if (abs(Q.getY(i)) < 0.8) U.setY(i, U.getY(i) + (v1 - v0) * KEEP / (y1 - y0)); }
  c.userData.shared = true; cutBlocks.set(g, c); return c;
}
export function wearGlove(avatar, id, { still = false } = {}) {
  const arm = avatar.joints.armR, pivot = new THREE.Group(); pivot.position.y = CUFF; arm.add(pivot); let g = null, now = null, posed = false, curl = REST, twist = 80, size = 1, on = true;
  const hide = () => { for (const m of arm.children) if (m.isMesh && !m.userData.whole) { const k = shorter(m.geometry); m.userData.whole = m.geometry; m.geometry = k; if (avatar.ghosted) faint(m, true); } };
  const put = () => { pivot.rotation.set(0, twist * R, PI, 'YXZ'); pivot.scale.setScalar(SIZE * size); g.userData.curl(curl); };
  const api = {
    get id() { return now; }, group: pivot,
    set(to) { if (to === now) return; if (g) g.userData.dispose(); now = to; g = gloveModel(to); g.userData.still = still; g.userData.lit(on); pivot.add(g); put(); if (avatar.ghosted) ghostLook(avatar, true, avatar.ghosted === 'mine'); },
    lit(v) { on = !!v; g.userData.lit(on); }, set lite(v) { g.userData.lite = v; }, get lite() { return g.userData.lite; },
    pose(c, t, s = 1) { posed = true; curl = c; twist = t; size = s; put(); },   // (swingPose and tumblePose say how the hand is held)
    tick(dt, t) { hide(); if (!posed && (curl !== REST || twist !== 80 || size !== 1)) { const k = min(1, dt * 9); curl = lerp(curl, REST, k); twist = lerp(twist, 80, k); size = lerp(size, 1, k); if (abs(curl - REST) < 0.004) { curl = REST; twist = 80; size = 1; } put(); } posed = false; g.userData.tick(dt, t); },
    dispose() { for (const m of arm.children) if (m.userData.whole) { m.geometry = m.userData.whole; delete m.userData.whole; } if (g) g.userData.dispose(); arm.remove(pivot); if (avatar.glove === api) avatar.glove = null; },
  };
  api.set(id); hide(); avatar.glove = api; return api;
}

// The slap. k: 0 to 1 (0.25 wound up, 0.45 it lands). side: 1 from the right, -1 back again with the back of the hand.
const EASE = [[0, 0], [0.25, 1], [0.45, 2], [0.68, 3], [1, 4]];
const ARM = [null, [-14, -62, -84], [4, 62, -90], [16, 128, -76], null];   // how the arm is turned at each of them
const BODY = [0, -34, 20, 38, 0], LEAN = [0, -5, 9, 6, 0], HEAD = [0, 24, -10, -22, 0], CURL = [REST, 0.1, 0, 0.18, REST], TWIST = [80, 6, 0, -8, 80];
export function swingPose(avatar, k, side = 1) {
  if (k <= 0 || k >= 1) return; const J = avatar.joints, b = avatar.body; let i = 0; while (EASE[i + 1][0] < k) i++;
  let u = (k - EASE[i][0]) / (EASE[i + 1][0] - EASE[i][0]); u = i === 1 ? u * u : i === 2 ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u);   // (slow back, faster and faster in, thrown out)
  const at = (L, q = u) => { let a = i, c = i + 1; if (side < 0) { const f = n => [0, 3, 2, 1, 4][n]; a = f(a); c = f(c); } return lerp(L[a], L[c], q); };
  const was = [J.armR.rotation.x / R, J.armR.rotation.y / R, J.armR.rotation.z / R], A = ARM.map(p => p || was); J.armR.rotation.set(at(A.map(p => p[0])) * R, at(A.map(p => p[1])) * R, at(A.map(p => p[2])) * R);
  const y = at(BODY) * R, x = at(LEAN) * R, w = 1 - max(0, (k - 0.68) / 0.32), c = new V3(0, 2, 0).applyEuler(new THREE.Euler(x, y, 0, 'YXZ')); b.rotation.order = 'XYZ'; b.rotation.y += y; b.rotation.x += x; b.position.x -= c.x; b.position.y -= c.y - 2; b.position.z -= c.z;
  J.legR.rotation.x -= x + 0.22 * w * smooth(0, 0.2, k); J.legL.rotation.x -= x - 0.26 * w * smooth(0, 0.2, k); J.head.rotation.y += at(HEAD) * R; J.head.rotation.x -= x * 0.5;
  J.armL.rotation.x = lerp(J.armL.rotation.x, at([0, -30, 28, 40, 0]) * R, w); J.armL.rotation.z += at([0, 34, 26, 18, 0]) * R;
  if (avatar.glove) avatar.glove.pose(at(CURL), at(TWIST), 1 + 0.2 * bump(k, 0.46, 0.13));
}
// Flying after a slap. t: seconds in the air. spin: how fast you turn over (1: once every 1.6 seconds, 0: not at all)
export function tumblePose(avatar, t, spin = 1) {
  const J = avatar.joints, b = avatar.body, k = smooth(0, 0.22, t), s = (f, p, a) => sin(t * f + p) * a, x = -t * 3.9 * spin - 0.5 * k, z = s(1.7, 0, 0.35) * k, y = t * 0.9 * spin;
  b.rotation.set(x, y, z); const c = new V3(0, 2.9, 0).applyEuler(b.rotation); b.position.set(-c.x, 2.9 - c.y, -c.z);
  const to = (j, a, q, d) => { const r = J[j].rotation; r.set(lerp(r.x, a, k), lerp(r.y, q, k), lerp(r.z, d, k)); };
  to('armR', -1.5 + s(5.1, 0, 0.55), 0, -1.15 + s(3.7, 1, 0.35)); to('armL', -1.2 + s(4.6, 2, 0.6), 0, 1.2 + s(4.1, 0.5, 0.35)); to('legR', -0.75 + s(4.3, 1.4, 0.45), 0, -0.24); to('legL', 0.25 + s(4.9, 0.2, 0.5), 0, 0.26); to('head', 0.35 + s(3.3, 0, 0.18), s(2.7, 1, 0.2), 0);
  if (avatar.glove) avatar.glove.pose(0.3 + s(4, 0, 0.14), lerp(80, 25, k), 1);
}

// ---------------- Phantom's trick, and frost ----------------
const thin = new WeakMap();
function faint(m, on) {
  if (!on) { if (m.userData.solidMat) { m.material = m.userData.solidMat; m.castShadow = m.userData.shades; delete m.userData.solidMat; } return; }
  if (m.userData.solidMat) return; const s = m.material; let f = thin.get(s); if (!f) { f = s.clone(); f.onBeforeCompile = s.onBeforeCompile; f.customProgramCacheKey = s.customProgramCacheKey; f.transparent = true; f.depthWrite = true; thin.set(s, f); } if (s.color) f.color.copy(s.color); f.opacity = 0.24 * (s.opacity ?? 1); f.alphaTest = 0;
  m.userData.solidMat = s; m.userData.shades = m.castShadow; m.material = f; m.castShadow = false;
}
// on: you are invisible. mine: it is your own body, so you still see it a little
export function ghostLook(avatar, on, mine = false) {
  avatar.ghosted = on ? (mine ? 'mine' : 'gone') : null; avatar.body.visible = !on || mine; avatar.body.traverse(m => { if (m.isMesh && m.material) faint(m, on && mine); });
}
// Frost over the whole body: a rimed skin, icicles on the shoulders and arms, snow on the head
const rime = () => drawTex('slap-rime', 256, 256, g => { const r = rng(8); g.clearRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const e = r() * 4 | 0, u = r() * 256, d = r() ** 2 * 120, [x, y] = [[u, d], [u, 256 - d], [d, u], [256 - d, u]][e], s = 5 + r() * 15, a = r() * PI; g.strokeStyle = `rgba(${225 + r() * 30 | 0},247,255,${0.55 + r() * 0.4})`; g.lineWidth = 1.5 + r() * 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - cos(a + k * PI / 3) * s, y - sin(a + k * PI / 3) * s); g.lineTo(x + cos(a + k * PI / 3) * s, y + sin(a + k * PI / 3) * s); g.stroke(); } } g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(176,220,244,.42)'; g.fillRect(0, 0, 256, 256); });
let shard = null; const FULL = [0, 0, 585, 559], ALL = [FULL, FULL, FULL, FULL, FULL, FULL];
export function coldLook(avatar, on) {
  if (!!avatar.frozen === !!on) return; if (!on) { for (const m of avatar.frozen) m.removeFromParent(); avatar.frozen = null; return; }
  const list = [], J = avatar.joints, skin = (made.rime = made.rime || new THREE.MeshStandardMaterial({ map: rime(), transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -3 })), add = (to, geo, m, p, r, s) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); if (r) x.rotation.set(...r); if (s) x.scale.set(...s); x.receiveShadow = true; to.add(x); list.push(x); };
  add(avatar.torso, block(2.07, 2.07, 1.07, 0.1, ALL, 'rime'), skin, [0, 0, 0]); for (const k of ['armL', 'legL', 'legR']) add(J[k], block(1.07, 2.07, 1.07, 0.1, ALL, 'rime'), skin, [0, -1, 0]); add(J.armR, block(1.07, 1.3, 1.07, 0.1, ALL, 'rime'), skin, [0, -0.62, 0]); add(J.head, block(1.32, 1.32, 1.32, 0.12, ALL, 'rime'), skin, [0, 0, 0]);
  if (!shard) { shard = new THREE.LatheGeometry([[0.1, 0], [0.09, 0.16], [0.001, 0.62]].map(q => new THREE.Vector2(...q)), 5).toNonIndexed(); shard.computeVertexNormals(); const n = shard.attributes.position.count; shard.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [0.62, 0.86, 1][i % 3]), 3)); }
  const ice = material('ice'), pi = PI; for (const [j, x, y, z, s] of [['armL', -0.3, 0, 0.35, 0.8], ['armL', 0.15, 0, -0.2, 1.1], ['armL', 0.38, 0, 0.3, 0.7], ['armR', -0.35, 0, 0.25, 1], ['armR', 0.05, 0, -0.3, 0.75], ['armR', 0.3, 0, 0.35, 0.65]]) add(J[j], shard, ice, [x, y - 0.02, z], [z * 0.8, 0, -x], [s, s, s]);
  for (const [j, x, y, z, s] of [['head', 0.45, -0.62, 0.5, 0.5], ['head', -0.4, -0.62, 0.55, 0.65], ['head', -0.55, -0.62, -0.2, 0.5], ['armL', 0.35, -2, 0.4, 0.7], ['armL', -0.2, -2, 0.42, 0.95], ['armL', 0.4, -2, -0.3, 0.6]]) add(J[j], shard, ice, [x, y + 0.04, z], [pi, 0, 0], [s, s, s]);
  avatar.frozen = list;
}

// ---------------- pictures for the menus ----------------
const PICS = new URL('./pics/', import.meta.url).href;
export const glovePic = id => `${PICS}${id}.webp`;
export const effectPic = id => `${PICS}fx-${id}.webp`;
