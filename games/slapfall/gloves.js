// Slapfall: the gloves. Every one is an open hand on a stick. The hand is worked out from a soft shape (a distance function:
// a palm, fingers and a thumb, melted together) and covered with one skin; creases, nails, icicles and cord are laid on it.
// Every corner also knows where it goes when the hand closes, so one number (curl) bends the fingers.
// A glove's shape is made once and shared by everyone who holds it.
import { lit, plain, sloped } from '../ocrng/card.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { block, drawTex } from '../avatar/f6.js';
import { rng, noise, smooth } from '../ocrng/kit.js';
import { createAura } from './aura.js';

const { abs, min, max, sin, cos, sqrt, PI, sign, exp } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), R = PI / 180, V3 = THREE.Vector3;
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

// ---------------- surfaces ----------------
// Each is one small tile that repeats: its brightness is used as colour and as height.
const N = 256, wrap = v => ((v % N) + N) % N;
function tile(key, h) {
  return drawTex('slap-' + key, N, N, g => { const d = g.createImageData(N, N), f = h(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = max(0, min(255, f(x, y) * 255)), i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
}
// distance to the nearest and second nearest of n x n scattered points
function cells(n, seed) {
  const r = rng(seed), P = Array.from({ length: n * n }, () => [r(), r()]), s = N / n;
  return (x, y) => { const a = Math.floor(x / s), b = Math.floor(y / s); let d = 9, e = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = P[((b + j + n) % n) * n + (a + i + n) % n], l = hypot((a + i + q[0]) * s - x, (b + j + q[1]) * s - y) / s; if (l < d) { e = d; d = l; } else if (l < e) e = l; } return [d, e]; };
}
const soft = (x, y, n, s, m = n) => { const i = x / N * n, j = y / N * m, a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, p = (q, w) => noise((q % n + n) % n, (w % m + m) % m, s), k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v); return lerp(lerp(p(a, b), p(a + 1, b), k), lerp(p(a, b + 1), p(a + 1, b + 1), k), l); };
const fibres = (n, long, seed) => { const r = rng(seed), a = new Float32Array(N * N); for (let i = 0; i < n; i++) { let x = r() * N, y = r() * N, t = r() * 7; const v = r() * 2 - 1; for (let k = 0; k < long; k++) { a[wrap(y | 0) * N + wrap(x | 0)] += v; x += cos(t); y += sin(t); t += (r() - 0.5) * 0.5; } } return (x, y) => a[y * N + x]; };
const CLOTH = {
  felt: () => { const f = fibres(5200, 14, 9); return (x, y) => 0.86 + f(x, y) * 0.032 + (soft(x, y, 6, 2) - 0.5) * 0.1; },
  skin: () => { const a = cells(30, 3), f = fibres(90, 40, 5); return (x, y) => { const [d, e] = a(x, y); return 0.93 + 0.05 * smooth(0, 0.25, e - d) + (soft(x, y, 8, 4) - 0.5) * 0.06 + f(x, y) * 0.012; }; },
  wood: () => (x, y) => { const g = soft(x, y, 9, 7, 2) * 2.2 + soft(x, y, 26, 3, 3) * 0.7 + x / N * 6, l = abs((g % 1) * 2 - 1); return 0.72 + 0.24 * smooth(0, 0.55, l) + (soft(x, y, 90, 5, 8) - 0.5) * 0.14; },
  // the net of light on the bottom of a pool: bright where three or more of them meet
  net: () => { const a = cells(5, 23), b = cells(3, 11); return (x, y) => { const u = wrap(x + (soft(x, y, 4, 2) - 0.5) * 60), v = wrap(y + (soft(x, y, 4, 9) - 0.5) * 60), [d, e] = a(u, v), [p, q] = b(v, u); return 0.8 * (1 - smooth(0, 0.2, e - d)) ** 1.6 + 0.5 * (1 - smooth(0, 0.16, q - p)) ** 1.4 + 0.12 * soft(x, y, 7, 5); }; },
};
const made = {}; let madeBare = false;
const fresh = () => { if (madeBare !== plain()) { madeBare = plain(); for (const k in made) delete made[k]; } };   // (Very low makes them of something simpler)
function mat(key, o = {}) {
  fresh();
  if (made[key]) return made[key]; const { cloth, ...rest } = o, t = cloth && tile(cloth, CLOTH[cloth]); if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; rest.map = rest.bumpMap = t; }
  return (made[key] = lit({ vertexColors: true, roughness: 0.85, ...rest }));
}
// A hand with light in it: a net that moves slowly over it, and a rim. see: how much of the middle is there (1: all of it)
const CLOCK = { value: 0 }, IN = {
  red: { net: '#ff5a55', much: 0.62, cut: 0.3, rim: '#ffe4df', edge: [0.72, 0.96], see: 1, o: { toneMapped: false, emissive: '#ff0000', emissiveIntensity: 0.34, roughness: 0.5 } },
  ash: { net: '#7a1410', much: 0.5, cut: 0.3, rim: '#a39a97', edge: [0.6, 1.15], see: 1, grey: '#4a4142', o: { roughness: 0.95 } },   // (coal, with a last bit of red in its cracks)
  shade: { net: '#a59fd0', much: 0.42, rim: '#dcd8f6', edge: [0.35, 1], see: 0.4, o: { transparent: true, emissive: '#38344f', emissiveIntensity: 0.55, roughness: 0.6 } },
  blue: { net: '#6fa8ff', much: 0.62, cut: 0.3, rim: '#e4f1ff', edge: [0.72, 0.96], see: 1, o: { toneMapped: false, emissive: '#0030ff', emissiveIntensity: 0.4, roughness: 0.5 } },
  block: { net: '#ffffff', much: 0.34, rim: '#f6fcff', edge: [0.35, 1.05], see: 0.4, o: { transparent: true, depthWrite: false, emissive: '#2f86bd', emissiveIntensity: 0.4, roughness: 0.08 } },   // (a block of ice around someone)
  ice: { net: '#ffffff', much: 0.5, rim: '#f4fbff', edge: [0.45, 1.05], see: 1, o: { emissive: '#1f5f8c', emissiveIntensity: 0.42, roughness: 0.16 } },
};
function lively(key) {
  fresh(); if (made[key]) return made[key]; const k = IN[key], net = tile('net', CLOTH.net); net.wrapS = net.wrapT = THREE.RepeatWrapping; net.colorSpace = THREE.NoColorSpace; const m = mat(key, k.o);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNet: { value: net }, uClock: key === 'ice' || key === 'ash' || key === 'block' ? { value: 3 } : CLOCK, uVein: { value: C(k.net) }, uRim: { value: C(k.rim) }, uMuch: { value: k.much }, uCut: { value: k.cut || 0.12 }, uSee: { value: k.see }, uGrey: { value: C(k.grey || '#000000') }, uEdge: { value: new THREE.Vector2(...k.edge) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uNet; uniform float uClock, uMuch, uCut, uSee; uniform vec3 uVein, uRim, uGrey; uniform vec2 uEdge;').replace('#include <emissivemap_fragment>', `
vec2 pq = vAt.xy * 0.4 + vAt.z * vec2( 0.55, 0.3 ); float n1 = texture2D( uNet, pq + uClock * vec2( 0.013, -0.021 ) ).g, n2 = texture2D( uNet, pq.yx * 0.83 + 0.4 - uClock * vec2( 0.017, 0.009 ) ).g;
float veins = clamp( n1 * n2 * 2.6 + max( n1, n2 ) * 0.35 - uCut, 0.0, 1.0 ) * uMuch, brink = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), rim = smoothstep( uEdge.x, uEdge.y, brink );
if ( uGrey.r > 0.0 ) diffuseColor.rgb = uGrey * vColor.r; diffuseColor.rgb = mix( diffuseColor.rgb, uVein, veins ); totalEmissiveRadiance = mix( totalEmissiveRadiance, uVein * 0.75, veins * step( 0.01, dot( totalEmissiveRadiance, vec3( 1.0 ) ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uRim, rim ); totalEmissiveRadiance += uRim * rim * 0.55;
diffuseColor.a *= mix( uSee, 1.0, clamp( brink * brink * 1.3 + veins * 0.6, 0.0, 1.0 ) );`);
  };
  m.customProgramCacheKey = () => 'slap-lively'; return m;
}
const MATS = { skin: { cloth: 'skin', bumpScale: 0.8, roughness: 0.6 }, wood: { cloth: 'wood', bumpScale: 1.4, roughness: 0.72 }, cord: { roughness: 0.9 }, metal: { roughness: 0.28, metalness: 0.45 }, crystal: { roughness: 0.12, emissive: '#1d4a68', emissiveIntensity: 0.55 }, snow: { roughness: 0.95, emissive: '#5f7f96', emissiveIntensity: 0.25 }, felt: { cloth: 'felt', bumpScale: 2, roughness: 1 } };
// A ghost: grey, hardly there, a thin white edge, and threads of light that run down it like rain on a window. For the hand
// itself and, on a copy of whatever they are made of, for the body of whoever wears it.
const RAIN = `varying vec3 vAt; uniform float uClock;
float rain( vec3 p ) { float s = 0.0; for ( int k = 0; k < 2; k ++ ) { float n = float( k ), c = ( p.x + p.z * 0.9 ) * ( 5.0 + n * 6.0 ) + n * 3.7, h = fract( sin( floor( c ) * 127.1 + n * 31.7 ) * 43758.5453 ), g = fract( h * 57.3 ), y = fract( p.y * ( 0.2 + 0.2 * g ) + h * 9.0 + uClock * ( 0.05 + 0.1 * g ) ), w = abs( fract( c ) - 0.5 );
s += step( 0.25, h ) * smoothstep( 0.17, 0.03, w ) * smoothstep( 0.0, 0.06, y ) * smoothstep( 0.8, 0.1, y ) * ( 0.5 + 0.5 * g ) * ( 1.0 - smoothstep( 0.35, 1.1, fwidth( c ) ) ); } return min( s, 1.0 ); }`;
function haunt(m) {
  sloped(m); const own = m.onBeforeCompile, key = m.customProgramCacheKey, round = m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshToonMaterial;
  m.onBeforeCompile = (s, r) => {
    if (own) own.call(m, s, r); s.uniforms.uClock = CLOCK;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${RAIN}`).replace('#include <opaque_fragment>', `
float drops = rain( vAt ), edge = ${round ? 'smoothstep( 0.5, 0.95, 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ) )' : '0.0'};
outgoingLight = mix( vec3( 0.035, 0.038, 0.05 ), vec3( 0.34, 0.36, 0.42 ), clamp( dot( outgoingLight, vec3( 0.3, 0.59, 0.11 ) ), 0.0, 1.0 ) ) + vec3( 0.62, 0.66, 0.74 ) * drops + vec3( 0.8, 0.84, 0.92 ) * edge;
diffuseColor.a *= min( 1.0, 0.44 + 0.5 * edge + 0.4 * drops );
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'slap-ghost|' + (key ? key.call(m) : ''); m.transparent = true; m.depthWrite = true; return m;
}
const ghostly = () => fresh() || made.ghost || haunt(mat('ghost', { roughness: 0.6 }));
// Polished gold. It mirrors a sky, a dark line where the land begins and warm ground, all worked out here, and now and then a
// light runs over it. For The Flex, and on a copy of whatever they're made of, for somebody it slapped: then it spreads
// from their chest (from: where that is, far: how far the gold has come).
const GOLD = `varying vec3 vGilt; uniform vec3 uFrom; uniform float uFar, uShine;
vec3 gilt( vec3 n, vec3 v, float light, float tone ) {
  n = normalize( n + 0.045 * vec3( sin( vGilt.y * 5.0 + vGilt.x * 3.0 ), sin( vGilt.z * 5.5 + vGilt.y * 3.5 ), sin( vGilt.x * 5.0 + vGilt.z * 4.0 ) ) ); vec3 r = reflect( - v, n ); float y = r.y + 0.05 * sin( r.x * 5.0 + r.z * 3.0 );
  vec3 c = mix( vec3( 0.5, 0.2, 0.015 ), vec3( 0.78, 0.36, 0.025 ), smoothstep( -1.0, -0.35, y ) ); c = mix( c, vec3( 0.4, 0.15, 0.008 ), smoothstep( -0.6, -0.14, y ) ); c = mix( c, vec3( 1.0, 0.45, 0.03 ), smoothstep( -0.16, 0.3, y ) ); c = mix( c, vec3( 1.0, 0.62, 0.11 ), smoothstep( 0.3, 0.95, y ) );
  c = mix( c, vec3( 1.0, 0.75, 0.28 ), 0.5 * pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 3.0 ) ) * tone * ( 0.4 + 0.62 * light );
  return c + vec3( 1.0, 0.85, 0.5 ) * ( 0.8 * pow( max( dot( r, vec3( -0.446, 0.743, 0.499 ) ), 0.0 ), 60.0 ) * ( 0.3 + 0.7 * light ) + 0.42 * pow( max( 0.0, sin( dot( vGilt, vec3( 0.5, 0.8, 0.35 ) ) - uShine * 1.1 ) ), 60.0 ) );
}`;
function gild(m, U) {
  sloped(m); const own = m.onBeforeCompile, key = m.customProgramCacheKey, round = m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshToonMaterial;
  m.onBeforeCompile = (s, r) => {
    if (own) own.call(m, s, r); s.uniforms.uShine = CLOCK; s.uniforms.uFrom = U.from; s.uniforms.uFar = U.far;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGilt;').replace('#include <project_vertex>', '#include <project_vertex>\nvGilt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GOLD}`).replace('#include <opaque_fragment>', `
float ahead = uFar - distance( vGilt, uFrom ) + 0.12 * sin( vGilt.x * 9.0 + vGilt.y * 7.0 );
if ( ahead > 0.0 ) {
  vec3 gn = ${round ? 'inverseTransformDirection( normal, viewMatrix )' : 'normalize( cross( dFdx( vGilt ), dFdy( vGilt ) ) )'}, W = vec3( 0.3, 0.59, 0.11 ); float base = dot( diffuseColor.rgb, W );
  outgoingLight = gilt( gn, normalize( cameraPosition - vGilt ), ${round ? 'clamp( dot( outgoingLight, W ) / max( base, 0.03 ) * 0.62, 0.0, 1.25 )' : '0.8'}, mix( 0.62, 1.0, smoothstep( 0.02, 0.42, base ) ) );
  outgoingLight = mix( vec3( 1.0, 0.94, 0.7 ), outgoingLight, smoothstep( 0.0, 0.5, ahead ) );
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'slap-gold|' + (key ? key.call(m) : ''); return m;
}
const golden = () => fresh() || made.gold || gild(mat('gold', { roughness: 0.45 }), { from: { value: new V3() }, far: { value: 1e6 } });
const material = key => (key === 'gold' ? golden() : key === 'ghost' ? ghostly() : IN[key] ? lively(key) : mat(key, MATS[key])), THIN = new Set(['shade', 'ghost']);

// ---------------- a hand on a stick ----------------
// The stick stands on y = 0, the wrist is at WRIST and the fingers end around y = 4.2. It is held at GRIP.
const WRIST = 1.95, GRIP = 0.75;
const round = (a, b, e = 2) => t => { const x = cos(t * PI * 2), y = sin(t * PI * 2); return [sign(x) * abs(x) ** (2 / e) * a, sign(y) * abs(y) ** (2 / e) * b]; };
const turned = (f, a) => t => { const [x, y] = f(t); return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; };
// each finger from its knuckle to its tip: [x, y, z, radius], y from the wrist. The last one is the thumb.
const FINGERS = [
  [[0.35, 0.93, 0, 0.172], [0.455, 1.36, -0.01, 0.158], [0.55, 1.7, 0.01, 0.147], [0.625, 1.97, 0.05, 0.12]], [[0.12, 1, 0, 0.178], [0.15, 1.48, -0.015, 0.164], [0.18, 1.87, 0.01, 0.152], [0.205, 2.18, 0.055, 0.124]],
  [[-0.12, 0.98, 0, 0.172], [-0.18, 1.42, -0.015, 0.158], [-0.23, 1.78, 0.01, 0.146], [-0.265, 2.06, 0.055, 0.119]], [[-0.35, 0.88, 0, 0.156], [-0.475, 1.2, -0.01, 0.141], [-0.57, 1.47, 0.01, 0.128], [-0.65, 1.68, 0.045, 0.106]],
  [[0.27, 0.4, 0.06, 0.225], [0.6, 0.68, 0.1, 0.19], [0.84, 0.98, 0.13, 0.165], [1.01, 1.24, 0.16, 0.13]]].map(f => f.map(([x, y, z, r]) => [x, y + WRIST, z, r]));
// long: how long the fingers are, thin: how thick they are
function handShape({ long = 1, thin = 1 } = {}) {
  const F = FINGERS.map((f, i) => f.map(([x, y, z, r], j) => [x * (j && i < 4 ? lerp(1, 1.04, long - 1) : 1), i < 4 ? f[0][1] + (y - f[0][1]) * long : y, z, r * (1 - (1 - thin) * j / 3)])), fs = F.slice(0, 4).map(p => finger(p, 0.92)), th = finger(F[4], 0.94), W = WRIST;
  const palm = (x, y, z) => { const v = y - W; let d = rbox(x * (1 + 0.16 * (0.75 - v)), v - 0.63, z, 0.52, 0.42, 0.19, 0.185); d = melt(d, egg(x - 0.26, v - 0.48, z - 0.1, 0.25, 0.35, 0.21), 0.14); return melt(d, egg(x + 0.3, v - 0.46, z - 0.08, 0.2, 0.36, 0.18), 0.14); };
  const f = (x, y, z) => {
    const v = y - W; let d = palm(x, y, z); for (const g of fs) d = melt(d, g(x, y, z), 0.09); d = melt(d, th(x, y, z), 0.14);
    d = melt(d, max(hypot(x / (0.15 + 0.27 * smooth(-0.16, 0.42, v)), z / (0.15 + 0.033 * smooth(-0.16, 0.2, v))) * 0.15 - 0.15, -v - 0.12, v - 0.6), 0.14);   // (the wrist, narrow where the stick goes in; the cord covers its end)
    if (z > 0) d += 0.045 * bump(hypot(x + 0.03, (v - 0.64) * 0.9), 0, 0.24); else for (const q of F.slice(0, 4)) d -= 0.03 * bump(hypot(x - q[0][0], v - (q[0][1] - W) - 0.02), 0, 0.1);   // (hollow in front, knuckles behind)
    for (const q of F.slice(0, 4)) for (const j of [1, 2]) d += 0.012 * bump(hypot(x - q[j][0], y - q[j][1]), 0.13, 0.05);
    return d;
  };
  return { F, f, bend: closing({ y0: W + 0.98, span: 1.05, ang: 2.7, thumbs: [{ a: [0.34, W + 0.46, 0.08], b: [1.01, W + 1.24, 0.16], f: th, g: (x, y, z) => fs.reduce((d, g) => min(d, g(x, y, z)), palm(x, y, z)), rx: 8, ry: -46, rz: 28 }] }), box: [-1, W - 0.24, -0.42, 1.32, W + 1.02 + 1.4 * long, 0.5] };
}
// how near a point of the skin is to a fingertip (0 to 1)
const tipness = (p, F = FINGERS, a = 0.06, b = 0.36) => { let k = 0; for (const f of F) k = max(k, 1 - smooth(a, b, hypot(p[0] - f[3][0], p[1] - f[3][1] - 0.04))); return k; };
// the lines inside a hand, and its nails
function lines(s, F, dark, nail, k = 0.9) {
  if (s.lite) return; const W = WRIST, curve = l => { const c = new THREE.CatmullRomCurve3(l.map(p => new V3(p[0], p[1], 0))); return c.getPoints(14).map((p, i) => [p.x, p.y + W, 0.003 + 0.011 * sin(i / 14 * PI)]); };
  for (const q of F) for (const t of [0.34, 0.68]) { const j = t * 3, i = Math.floor(j), a = q[i], b = q[i + 1], u = j - i, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u), l = hypot(b[0] - a[0], b[1] - a[1]), dx = (b[1] - a[1]) / l, dy = -(b[0] - a[0]) / l, w = lerp(a[3], b[3], u) * 0.36; s.line(0, [-3, -2, -1, 0, 1, 2, 3].map(e => [x + dx * e * w * 0.7, y + dy * e * w * 0.7 - 0.014 * (9 - e * e) / 9, 0.003 + 0.007 * (1 - abs(e) / 3)]), 1, dark, k, 0.007); }
  for (const l of [[[0.12, 0.2], [0.05, 0.36], [0.07, 0.56], [0.19, 0.74], [0.37, 0.83]], [[-0.42, 0.62], [-0.24, 0.66], [-0.02, 0.62], [0.2, 0.68], [0.36, 0.78]], [[-0.46, 0.78], [-0.28, 0.8], [-0.08, 0.86], [0.06, 0.97]]]) s.line(0, curve(l), 1, dark, k, 0.008);
  if (nail) for (const q of F) { const a = q[2], b = q[3]; s.patch(0, lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.8), -1, turned(round(b[3] * 0.62, b[3] * 0.82, 2.6), -Math.atan2(b[0] - a[0], b[1] - a[1])), 0.012, nail, { n: 14 }); }
}
// the stick: turned wood with a knob at its end. Cord is wound around it under the wrist, and its two ends hang down
function stick(lite, { wood, dark, cord, cord2 = cord, turns = 6, stripes = 0 }) {
  const s = new Sew(null, null, lite), a = C(wood), b = C(dark), o = new THREE.Color(), P = [[0.001, 0], [0.09, 0.004], [0.14, 0.05], [0.152, 0.11], [0.135, 0.18], [0.1, 0.225], [0.096, 0.26], [0.106, 0.3], [0.1, 0.36], [0.098, 0.7], [0.1, 1.1], [0.096, 1.5], [0.1, WRIST], [0.09, WRIST + 0.16]];
  s.add(0, new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), lite ? 7 : 14), M([0, 0, 0]), null, { tint: p => o.copy(a).lerp(b, 0.55 * noise(p[0] * 9 + 4, p[1] * 1.6 + p[2] * 5, 3) + 0.4 * bump(p[1], 0.24, 0.05) + 0.35 * smooth(0.12, 0, p[1])) });
  const c = C(cord), r = 0.036, y0 = WRIST - 0.05 - turns * r * 1.9, n = lite ? 6 : 14, w = new Sew(null, null, lite); w.cord(0, Array.from({ length: turns * n + 1 }, (_, i) => { const t = i / n, k = t * PI * 2; return [cos(k) * 0.118, y0 + t * r * 1.9, sin(k) * 0.118]; }), r, c, { n: 5, stripes });
  const end = new Sew(null, null, lite), e = C(cord2); end.cord(0, [[0, 0, 0], [0.02, -0.1, 0.015], [0.01, -0.22, 0.02], [0.02, -0.33, 0]], 0.026, e, { n: 5, stripes }); end.add(0, new THREE.SphereGeometry(0.045, 7, 5), M([0.02, -0.34, 0]), e); end.add(0, new THREE.CylinderGeometry(0.03, 0.055, 0.12, 6, 1), M([0.02, -0.42, 0]), e);
  w.add(0, new THREE.SphereGeometry(0.066, 8, 6), M([0, y0 + 0.05, 0.14]), c); const g = end.finish([1])[0], T = (z, a2, k, d) => ({ geo: g, mat: 'cord', at: [z, y0 + 0.03, 0.17], turn: a2, swing: [k, 0.1, 1.6 + d, d] });
  return { geo: [s.finish([1.1])[0], w.finish([1])[0]], mats: ['wood', 'cord'], parts: lite ? [] : [T(-0.035, 0.3, 0.1, -0.14), T(0.04, -0.4, 0.06, 0.2)] };
}
// a hand and its stick in one
const join = (s, uv, mats, st, more = {}) => ({ geo: [...s.finish(uv), ...st.geo], mats: [...mats, ...st.mats], parts: st.parts, ...more });
const LIST = {
  // ---- a plain hand
  default(lite) {
    const H = handShape(), s = new Sew(H.f, H.bend, lite), base = C('#e3a478'), deep = C('#a9603c'), warm = C('#e0805f'), pale = C('#f3c9a4'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => { const [x, y, z] = p, v = y - WRIST, w = noise(x * 3 + 9, y * 3 + z * 2, 3); o.copy(base).lerp(pale, 0.45 * smooth(0.35, 0.8, w)).lerp(deep, 0.5 * smooth(0.95, 0.55, l) + 0.3 * smooth(0.12, -0.08, v)); return o.lerp(warm, 0.4 * tipness(p, H.F) + (z > 0 ? 0.25 * smooth(0.25, 0, hypot(x - 0.3, v - 0.42)) + 0.2 * bump(v, 0.95, 0.1) : 0.35 * bump(v, 1, 0.09))); });
    lines(s, H.F, C('#c07a50'), C('#f2c6ac')); return join(s, [2.2], ['skin'], stick(lite, { wood: '#c99a63', dark: '#84562f', cord: '#f0e6d0', cord2: '#b9462f' }));
  },
  // ---- one of a pair: each has the same ring
  twin(lite) {
    const H = handShape(), s = new Sew(H.f, H.bend, lite), base = C('#3fa596'), deep = C('#17595c'), pale = C('#8fd6c4'), o = new THREE.Color(), gold = C('#e6ac2c'), q = H.F[2], W = WRIST;
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => { const v = p[1] - W, w = noise(p[0] * 3 + 5, p[1] * 3 + p[2] * 2, 8); return o.copy(base).lerp(pale, 0.3 * smooth(0.4, 0.8, w) + 0.45 * tipness(p, H.F)).lerp(deep, 0.6 * smooth(0.95, 0.55, l) + 0.35 * smooth(0.12, -0.08, v)); });
    lines(s, H.F, C('#22756f'), C('#c3ebdd'));
    const at = new V3(...q[0].slice(0, 3)).lerp(new V3(...q[1].slice(0, 3)), 0.42), up = new V3(...q[1].slice(0, 3)).sub(new V3(...q[0].slice(0, 3))), R1 = q[0][3] + 0.022; s.add(1, new THREE.TorusGeometry(R1, 0.034, lite ? 5 : 8, lite ? 10 : 22), M(at.toArray(), up.toArray()).multiply(new THREE.Matrix4().makeRotationX(PI / 2)).multiply(new THREE.Matrix4().makeScale(1, 0.95, 1)), gold);
    if (!lite) s.add(1, new THREE.OctahedronGeometry(0.062, 0), M([at.x - 0.02, at.y, -R1 - 0.03], up.toArray(), [1, 1, 0.7]), C('#c8452f'), { hard: true });
    return join(s, [2.2, 1], ['skin', 'metal'], stick(lite, { wood: '#d2ab74', dark: '#8a5f35', cord: '#e6ac2c', cord2: '#e6ac2c', stripes: 3 }));
  },
  // ---- a hand of ice
  frostbite(lite) {
    const H = handShape(), s = new Sew(H.f, H.bend, lite), base = C('#6fb9e6'), deep = C('#2b6f9f'), snow = C('#ffffff'), o = new THREE.Color(), W = WRIST;
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => o.copy(base).lerp(deep, 0.65 * smooth(0.97, 0.5, l) + 0.3 * smooth(0.5, 0, p[1] - W)).lerp(snow, min(1, 0.95 * smooth(0.35, 0.75, tipness(p, H.F, 0, 0.44) + (noise(p[0] * 7, p[1] * 7, 4) - 0.5) * 0.5))));
    lines(s, H.F, C('#b9e2f7'), null, 1);
    // icicles under the palm, on the thumb and around the wrist; crystals behind the knuckles
    const ice = C('#d7f0fc'), root = C('#6fb4dc'), spike = (x, y, z, h, w, d) => { const g = new THREE.LatheGeometry([[w, -0.08], [w * 0.8, h * 0.4], [0.001, h]].map(q => new THREE.Vector2(...q)), 5); s.add(1, g, M([x, y, z], d, 1, x * 9), null, { hard: true, tint: (p, n) => o.copy(root).lerp(ice, smooth(0, 0.6, hypot(p[0] - x, p[1] - y, p[2] - z) / h)).multiplyScalar(0.88 + 0.18 * abs(n[0])), piv: [x, y, z] }); };
    for (const [x, v, z, h, w] of [[-0.5, 0.36, 0, 0.42, 0.06], [-0.4, 0.2, 0.04, 0.3, 0.05], [-0.28, 0.07, 0, 0.5, 0.06], [0.42, 0.26, 0.06, 0.36, 0.055], [0.3, 0.09, 0.02, 0.26, 0.045], [0.62, 0.52, 0.1, 0.4, 0.05], [0.78, 0.74, 0.12, 0.26, 0.04]]) spike(x, W + v, z, h, w, [x * 0.12, -1, 0]);
    if (!lite) for (const [x, v, h, w, d] of [[-0.36, 0.92, 0.3, 0.06, -0.4], [-0.16, 1, 0.42, 0.075, -0.1], [0.08, 1.02, 0.5, 0.08, 0.08], [0.32, 0.95, 0.34, 0.065, 0.35], [-0.03, 0.88, 0.26, 0.055, 0.2]]) spike(x, W + v, -0.17, h, w, [d, 0.75, -0.8]);
    return join(s, [1, 1], ['ice', 'crystal'], stick(lite, { wood: '#9fb0bb', dark: '#5d7182', cord: '#f4f8fb', cord2: '#c9dce8' }), { around: 'snow' });
  },
  // ---- a hand that is hardly there
  phantom(lite) {
    const H = handShape({ long: 1.13, thin: 0.72 }), s = new Sew(H.f, H.bend, lite), base = C('#4a4664'), deep = C('#1f1d2c'), pale = C('#a49fce'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => o.copy(base).lerp(deep, 0.5 * smooth(0.95, 0.5, l) + 0.5 * smooth(0.7, 0, p[1] - WRIST)).lerp(pale, 0.5 * tipness(p, H.F))); lines(s, H.F, deep, null, 1);
    return join(s, [1], ['shade'], stick(lite, { wood: '#4d4a58', dark: '#26242f', cord: '#8a86a6', cord2: '#6a6785' }), { around: 'shade' });
  },
  // ---- a bright red one
  overkill(lite) {
    const H = handShape({ long: 1.04, thin: 0.94 }), s = new Sew(H.f, H.bend, lite), base = C('#f20000'), deep = C('#7a0004'), hot = C('#ff1a10'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => o.copy(base).lerp(deep, 0.75 * smooth(0.95, 0.5, l) + 0.35 * smooth(0.25, -0.08, p[1] - WRIST)).lerp(hot, 0.5 * tipness(p, H.F)));
    return join(s, [1], ['red'], stick(lite, { wood: '#3a2a2a', dark: '#150c0d', cord: '#b3121a', cord2: '#e2161e' }), { around: 'red' });
  },
  // ---- the same hand in blue, and cold
  underkill(lite) {
    const H = handShape({ long: 1.04, thin: 0.94 }), s = new Sew(H.f, H.bend, lite), base = C('#0a45f2'), deep = C('#04146e'), hot = C('#3f8dff'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => o.copy(base).lerp(deep, 0.75 * smooth(0.95, 0.5, l) + 0.35 * smooth(0.25, -0.08, p[1] - WRIST)).lerp(hot, 0.5 * tipness(p, H.F)));
    return join(s, [1], ['blue'], stick(lite, { wood: '#26304a', dark: '#0c101c', cord: '#1546c8', cord2: '#2b6bf0' }), { around: 'blue' });
  },
  // ---- solid gold, with a ring on two of its fingers
  flex(lite) {
    const H = handShape({ long: 1.02, thin: 1.02 }), s = new Sew(H.f, H.bend, lite), base = C('#ffd36a'), deep = C('#6b4210'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.055, (p, n, l) => o.copy(base).lerp(deep, 0.85 * smooth(0.94, 0.5, l) + 0.3 * smooth(0.1, -0.08, p[1] - WRIST))); lines(s, H.F, C('#4a2b08'), C('#fff0c0'), 1);
    const band = (q, k, gem) => { const a = new V3(...q[0].slice(0, 3)), up = new V3(...q[1].slice(0, 3)).sub(a), at = a.clone().addScaledVector(up, k), r = q[0][3] + ((q[1][3] || q[0][3]) - q[0][3]) * k + 0.012; s.add(1, new THREE.TorusGeometry(r, 0.036, lite ? 5 : 8, lite ? 10 : 22), M(at.toArray(), up.toArray()).multiply(new THREE.Matrix4().makeRotationX(PI / 2)), C('#eef3f7')); for (const z of lite ? [-1] : [-1, 1]) s.add(2, new THREE.OctahedronGeometry(0.1, 0), M([at.x, at.y, z * (r + 0.05)], up.toArray(), [1, 1, 0.75]), C(gem), { hard: true }); };
    band(H.F[2], 0.45, '#dff4ff'); band(H.F[0], 0.5, '#ff4a55');
    const st = stick(lite, { wood: '#ffd36a', dark: '#8a5a18', cord: '#8e1622', cord2: '#c4202e' }); st.mats[0] = 'gold'; return join(s, [1, 1, 1], ['gold', 'metal', 'crystal'], st, { around: 'gold' });
  },
  // ---- a ghost's
  spectator(lite) {
    const H = handShape({ long: 1.1, thin: 0.8 }), s = new Sew(H.f, H.bend, lite), base = C('#8d939f'), deep = C('#3c404a'), pale = C('#e6eaf2'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => o.copy(base).lerp(deep, 0.6 * smooth(0.95, 0.5, l) + 0.4 * smooth(0.6, 0, p[1] - WRIST)).lerp(pale, 0.5 * tipness(p, H.F))); lines(s, H.F, deep, null, 1);
    return join(s, [1], ['ghost'], stick(lite, { wood: '#7b7f89', dark: '#3a3d45', cord: '#c9cdd6', cord2: '#a4a9b4' }), { around: 'mist' });
  },
  // ---- not to hold: the gold one that stands for a Slap in pictures
  token(lite) {
    const H = handShape(), s = new Sew(H.f, H.bend, lite), base = C('#e9a62c'), deep = C('#9c5a12'), pale = C('#ffdf8a'), o = new THREE.Color();
    s.skin(0, H.box, lite ? 0.12 : 0.062, (p, n, l) => { const v = p[1] - WRIST, w = noise(p[0] * 3 + 2, p[1] * 3 + p[2] * 2, 5); return o.copy(base).lerp(pale, 0.3 * smooth(0.4, 0.8, w) + 0.4 * tipness(p, H.F)).lerp(deep, 0.6 * smooth(0.95, 0.55, l) + 0.3 * smooth(0.12, -0.08, v)); });
    lines(s, H.F, C('#b06d17'), C('#ffe9b0')); return join(s, [2.2], ['skin'], stick(lite, { wood: '#c99a63', dark: '#84562f', cord: '#c8452f', cord2: '#c8452f' }));
  },
};
const shapes = new Map();
const shape = (id, lite) => { const k = id + (lite ? '~' : ''); if (!shapes.has(k)) shapes.set(k, LIST[id](lite)); return shapes.get(k); };

// ---------------- a glove ----------------
// Standing on its stick at (0, 0, 0), the palm to +z. userData: tick(dt, t), curl(0 open .. 1 fist), lit(on) (OVERKILL: off once
// it has gone out), lite (true: less detail), still (true: nothing around it moves), dispose().
// Twin shows both of its hands; with side 1 or -1 it is only the right or the left one.
// id 'token' is the gold one that stands for a Slap.
export function gloveModel(id, side = 0, less = false) {
  if (!LIST[id]) id = 'default';
  const g = new THREE.Group(), ud = g.userData, hand = [], parts = [], pair = id === 'twin' && !side; let now = null, lite = null, calm = false, curl = 0, on = true; const aura = createAura(g);
  const stands = pair ? [1, -1].map(k => { const h = new THREE.Group(); h.position.set(-0.06 * k, 0, 0.11 * k); h.rotation.z = -0.27 * k; h.scale.set(k * 0.88, 0.88, 0.88); g.add(h); return h; }) : [g]; if (side < 0) g.scale.x = -1;
  const mesh = (geo, m) => { const x = new THREE.Mesh(geo, material(m)); x.castShadow = !THIN.has(m); x.receiveShadow = m !== 'red' && m !== 'blue' && !THIN.has(m); if (THIN.has(m)) x.renderOrder = 2; return x; };
  const dress = () => {
    lite = !!ud.lite; now = shape(id, lite); for (const x of [...hand.splice(0), ...parts.splice(0).map(p => p.x)]) x.removeFromParent();
    for (const h of stands) {
      now.geo.forEach((q, i) => { const x = mesh(q, now.mats[i]); x.morphTargetInfluences = [curl]; hand.push(x); h.add(x); });
      for (const p of now.parts) { const x = mesh(p.geo, p.mat); x.position.set(...p.at); parts.push({ x, ...p }); h.add(x); }
    }
    heat();
  };
  const heat = () => { calm = !!ud.still; if (id === 'overkill') hand[0].material = material(on ? 'red' : 'ash'); aura.set(id === 'overkill' ? (on ? 'red' : 'ash') : now.around || null, lite, calm); };
  ud.lite = less; ud.id = id; ud.curl = k => { curl = k; for (const x of hand) x.morphTargetInfluences[0] = k; }; ud.lit = v => { if (on !== !!v) { on = !!v; heat(); } };
  ud.tick = (dt, t) => {
    if (lite !== !!ud.lite) dress(); else if (calm !== !!ud.still) heat(); const down = g.matrixWorld.elements[5] < 0; if (!ud.still) CLOCK.value = t;
    for (const { x, swing, turn } of parts) { const [a, k, s, z] = swing, m = ud.still ? 0 : 1; x.rotation.set((down ? PI - a : a) + sin(t * s) * k * m, turn, z + sin(t * s * 0.77 + 1) * k * 0.6 * m, 'YXZ'); }
    aura.tick(dt, t);
  };
  ud.dispose = () => { aura.dispose(); g.removeFromParent(); };
  dress(); return g;
}
export const triangles = id => shape(id, false).geo.reduce((n, g) => n + g.index.count / 3, 0) + shape(id, false).parts.reduce((n, p) => n + p.geo.index.count / 3, 0);

// ---------------- on a player ----------------
// The stick goes through the end of the arm (F6's hand). How it is held: curl bends the fingers, twist turns it around itself
// (80: the palm looks at the other arm), lean is how far it stands away from the arm (0: straight on from it, 90: up when the
// arm points ahead). Twin has a second one in the left arm.
const FIST = -1.58, REST = { curl: 0.07, twist: 62, size: 1, lean: 104 }, ARMS = { one: -64, two: -52 };
export function wearGlove(avatar, id, { still = false } = {}) {
  const J = avatar.joints, sides = []; let now = null, on = true, less = plain(), up = 0, walk = 0, sway = 0;
  const hold = k => { const arm = k > 0 ? J.armR : J.armL, pivot = new THREE.Group(); pivot.position.y = FIST; arm.add(pivot); return { k, arm, pivot, g: null, P: { ...REST }, posed: false }; };
  const put = s => { const P = s.P; s.pivot.rotation.set(-(P.lean + (s.posed ? 0 : sway)) * R, s.k * P.twist * R, PI, 'XYZ'); s.pivot.scale.setScalar(P.size); s.g.position.y = -GRIP; s.g.userData.curl(P.curl); };
  const drop = () => { for (const s of sides.splice(0)) { s.g.userData.dispose(); s.arm.remove(s.pivot); } };
  const api = {
    get id() { return now; }, get two() { return now === 'twin'; }, sides,
    set(to) {
      if (to === now) return; drop(); now = to; if (to) sides.push(hold(1)); if (to === 'twin') sides.push(hold(-1));   // (null: nothing in the hand)
      for (const s of sides) { s.g = gloveModel(to, s.k, less); s.g.userData.still = still; s.g.userData.lit(on); s.pivot.add(s.g); s.g.userData.tick(0, 0); put(s); } if (avatar.ghosted) ghostLook(avatar, true, avatar.ghosted === 'mine');
    },
    lit(v) { on = !!v; for (const s of sides) s.g.userData.lit(on); }, set lite(v) { less = !!v; for (const s of sides) s.g.userData.lite = less; }, get lite() { return less; },
    // (swingPose and tumblePose say how it is held. k: 1 the right one, -1 the left one, 0 all)
    pose(curl, twist, size = 1, lean = REST.lean, k = 0) { for (const s of sides) if (!k || s.k === k) { s.posed = true; Object.assign(s.P, { curl, twist, size, lean }); put(s); } },
    // carried in front of you while you stand and run. busy: an emote needs the arms
    carry(dt, { speed = 0, air = false, busy = false }) {
      up += ((busy ? 0 : 1) - up) * (1 - exp(-dt * 11)); walk += dt * min(speed, 30) * 0.5; const run = min(1, speed / 10), to = (api.two ? ARMS.two : ARMS.one) - (air ? 16 : 0); sway = up * run * (sin(walk * 2 + 0.6) * 3.5 + 5);
      for (const { k, arm } of sides) { const r = arm.rotation; r.x = lerp(r.x, (to + run * (8 * sin(walk) * -k + 3 * cos(walk * 2))) * R, up); r.y = lerp(r.y, 0, up); r.z = lerp(r.z, (api.two ? -5 : 4) * k * R, up); }
    },
    tick(dt, t) { const k = min(1, dt * 11); for (const s of sides) { if (!s.posed) { for (const q in REST) s.P[q] = abs(s.P[q] - REST[q]) < 0.004 ? REST[q] : lerp(s.P[q], REST[q], k); put(s); } s.posed = false; s.g.userData.tick(dt, t); } },
    dispose() { drop(); if (avatar.glove === api) avatar.glove = null; },
  };
  api.set(id); avatar.glove = api; return api;
}

// The slap. k: 0 to 1 (0.25 wound up, 0.45 it lands). side: 1 from the right, -1 back again with the back of the hand. (Twin:
// -1 is the left one, from the left.) The hand hangs back while it's wound up and whips past the arm when it lands.
const EASE = [[0, 0], [0.25, 1], [0.45, 2], [0.68, 3], [1, 4]];
const ARM = [null, [-14, -62, -84], [4, 62, -90], [16, 128, -76], null];   // how the arm is turned at each of them
const BODY = [0, -34, 20, 38, 0], LEAN = [0, -5, 9, 6, 0], HEAD = [0, 24, -10, -22, 0], CURL = [REST.curl, 0.24, -0.05, 0.14, REST.curl], TWIST = [REST.twist, 6, 0, -8, REST.twist], STICK = [REST.lean, -34, 6, 40, REST.lean];
export function swingPose(avatar, k, side = 1) {
  if (k <= 0 || k >= 1) return; const J = avatar.joints, b = avatar.body, two = !!avatar.glove && avatar.glove.two, l = two && side < 0 ? -1 : 1, back = !two && side < 0, arm = l > 0 ? J.armR : J.armL, other = l > 0 ? J.armL : J.armR; let i = 0; while (EASE[i + 1][0] < k) i++;
  let u = (k - EASE[i][0]) / (EASE[i + 1][0] - EASE[i][0]); u = i === 1 ? u * u : i === 2 ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u);   // (slow back, faster and faster in, thrown out)
  const at = (L, q = u) => { let a = i, c = i + 1; if (back) { const f = n => [0, 3, 2, 1, 4][n]; a = f(a); c = f(c); } return lerp(L[a], L[c], q); };
  const was = [arm.rotation.x / R, arm.rotation.y / R * l, arm.rotation.z / R * l], A = ARM.map(p => p || was); arm.rotation.set(at(A.map(p => p[0])) * R, at(A.map(p => p[1])) * R * l, at(A.map(p => p[2])) * R * l);
  const y = at(BODY) * R * l, x = at(LEAN) * R, w = 1 - max(0, (k - 0.68) / 0.32), c = new V3(0, 2, 0).applyEuler(new THREE.Euler(x, y, 0, 'YXZ')); b.rotation.order = 'XYZ'; b.rotation.y += y; b.rotation.x += x; b.position.x -= c.x; b.position.y -= c.y - 2; b.position.z -= c.z;
  (l > 0 ? J.legR : J.legL).rotation.x -= x + 0.22 * w * smooth(0, 0.2, k); (l > 0 ? J.legL : J.legR).rotation.x -= x - 0.26 * w * smooth(0, 0.2, k); J.head.rotation.y += at(HEAD) * R * l; J.head.rotation.x -= x * 0.5;
  if (two) { other.rotation.x += at([0, 14, -12, -8, 0]) * R; other.rotation.z += at([0, 10, 26, 14, 0]) * R * l; } else { other.rotation.x = lerp(other.rotation.x, at([0, -30, 28, 40, 0]) * R, w); other.rotation.z += at([0, 34, 26, 18, 0]) * R; }
  if (avatar.glove) avatar.glove.pose(at(CURL), at(TWIST), 1 + 0.14 * bump(k, 0.46, 0.13), at(STICK), l);
}
// Flying after a slap. t: seconds in the air. spin: how fast you turn over (1: once every 1.6 seconds, 0: not at all)
export function tumblePose(avatar, t, spin = 1) {
  const J = avatar.joints, b = avatar.body, k = smooth(0, 0.22, t), s = (f, p, a) => sin(t * f + p) * a, x = -t * 3.9 * spin - 0.5 * k, z = s(1.7, 0, 0.35) * k, y = t * 0.9 * spin;
  b.rotation.set(x, y, z); const c = new V3(0, 2.9, 0).applyEuler(b.rotation); b.position.set(-c.x, 2.9 - c.y, -c.z);
  const to = (j, a, q, d) => { const r = J[j].rotation; r.set(lerp(r.x, a, k), lerp(r.y, q, k), lerp(r.z, d, k)); };
  to('armR', -1.5 + s(5.1, 0, 0.55), 0, -1.15 + s(3.7, 1, 0.35)); to('armL', -1.2 + s(4.6, 2, 0.6), 0, 1.2 + s(4.1, 0.5, 0.35)); to('legR', -0.75 + s(4.3, 1.4, 0.45), 0, -0.24); to('legL', 0.25 + s(4.9, 0.2, 0.5), 0, 0.26); to('head', 0.35 + s(3.3, 0, 0.18), s(2.7, 1, 0.2), 0);
  if (avatar.glove) avatar.glove.pose(0.22 + s(4, 0, 0.14), lerp(REST.twist, 25, k), 1, lerp(REST.lean, 48 + s(3.4, 0.6, 26), k));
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
  avatar.ghosted = on ? (mine ? 'mine' : 'gone') : null; avatar.body.visible = !on || mine; avatar.body.traverse(m => { if (m.userData.aura) m.visible = !on; else if (m.isMesh && m.material) faint(m, on && mine); });
}
// SPECTATOR: whoever wears it is a ghost, clothes and all (the glove has its own). Called again after new clothes.
const ghosts = new WeakMap();
export function spiritLook(avatar, on) {
  const walk = m => {
    if (m.userData.curl) return; for (const c of m.children) walk(c); if (!m.isMesh || !m.material || m.userData.aura) return;
    if (m.userData.alive) { m.material = m.userData.alive; m.castShadow = m.userData.shades; delete m.userData.alive; } if (!on || Array.isArray(m.material)) return;
    const s = m.material; let f = ghosts.get(s); if (!f || (s.map !== f.map && !(s.map && f.map))) { f = s.clone(); f.onBeforeCompile = s.onBeforeCompile; f.customProgramCacheKey = s.customProgramCacheKey; haunt(f); ghosts.set(s, f); } if (s.color) f.color.copy(s.color); f.map = s.map || null;
    m.userData.alive = s; m.userData.shades = m.castShadow; m.material = f; m.castShadow = false;
  };
  walk(avatar.body);
}
// The Flex: somebody turns into gold, clothes, glove and all. far: how far from their chest it has come by now, 0: they're
// themselves again. Called with every frame until all of it is gold, and again after new clothes (fresh).
export function goldLook(avatar, far, fresh) {
  const was = avatar.gilt, mend = m => { if (m.userData.plain) { m.material = m.userData.plain; delete m.userData.plain; } if (m.userData.aura) m.visible = true; for (const c of m.children) mend(c); };
  if (!far) { if (was && was.on) { was.on = false; mend(avatar.body); } return; }
  const G = was || (avatar.gilt = { on: false, far: { value: 0 }, from: { value: new V3() }, mats: new Map() }); G.far.value = far; avatar.torso.getWorldPosition(G.from.value); G.from.value.y += 0.2;
  if (G.on && !fresh) return; if (G.on) mend(avatar.body); G.on = true;
  const walk = m => {
    for (const c of m.children) walk(c); if (m.userData.aura) { m.visible = false; return; } if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
    const s = m.material; let f = G.mats.get(s); if (!f) { f = s.clone(); f.onBeforeCompile = s.onBeforeCompile; f.customProgramCacheKey = s.customProgramCacheKey; f.toneMapped = true; if (s.transparent && !s.map) { f.transparent = false; f.depthWrite = true; f.opacity = 1; } gild(f, G); G.mats.set(s, f); }
    if (s.color) f.color.copy(s.color); if (!!f.map !== !!s.map) f.needsUpdate = true; f.map = s.map || null; m.userData.plain = s; m.material = f;
  };
  walk(avatar.body);
}
export const dropGold = avatar => { goldLook(avatar, 0); if (avatar.gilt) for (const m of avatar.gilt.mats.values()) m.dispose(); avatar.gilt = null; };
// UNDERKILL: a block of ice around someone, with spikes where it stands
let lump = null;
export function iceLook(avatar, on) {
  if (!!avatar.iced === !!on) return; if (!on) { for (const m of avatar.iced) m.removeFromParent(); avatar.iced = null; return; }
  coldLook(avatar, false); coldLook(avatar, true);
  if (!lump) {   // (a box with its corners knocked about, in flat faces)
    const b = new THREE.BoxGeometry(1, 1, 1, 3, 4, 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = k => noise(x * 5.3 + k, y * 6.1 + 3, z * 4.7 + k * 2) - 0.5, r = 1 - 0.2 * smooth(0.1, 0.5, y) - 0.16 * (abs(x) > 0.45 && abs(z) > 0.45 ? 1 : 0); p.setXYZ(i, x * 4.9 * r + n(1) * 0.75, (y + 0.5) * 6.5 + (y > -0.45 ? n(2) * 0.9 : 0), z * 3.1 * r + n(3) * 0.6); }
    lump = b.toNonIndexed(); lump.computeVertexNormals(); const q = lump.attributes.position, c = []; for (let i = 0; i < q.count; i++) { const k = 0.72 + 0.28 * smooth(0, 6, q.getY(i)); c.push(0.6 * k, 0.86 * k, k); } lump.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  }
  const m = new THREE.Mesh(lump, material('block')), list = [m]; m.renderOrder = 4; avatar.body.add(m);
  for (const [x, z, s, h, a, b] of [[-2.1, 1.1, 3.2, 3.4, 0.25, 0.3], [-1.1, 1.65, 2.6, 2.4, 0.35, 0.1], [0.4, 1.7, 3, 3, 0.3, -0.1], [1.7, 1.3, 3.4, 3.7, 0.25, -0.3], [2.4, 0, 2.6, 2.6, 0, -0.4], [1.5, -1.4, 3, 3.1, -0.3, -0.25], [-0.5, -1.6, 2.8, 2.7, -0.35, 0.1], [-2, -1, 3, 3.3, -0.2, 0.35]]) { const k = new THREE.Mesh(shardGeo(), material('ice')); k.position.set(x, -0.1, z); k.rotation.set(a, 0, b); k.scale.set(s, h, s); k.castShadow = true; avatar.body.add(k); list.push(k); }
  avatar.iced = list;
}
// Frost over the whole body: a rimed skin, icicles on the shoulders and arms, snow on the head
const rime = () => drawTex('slap-rime', 256, 256, g => { const r = rng(8); g.clearRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const e = r() * 4 | 0, u = r() * 256, d = r() ** 2 * 120, [x, y] = [[u, d], [u, 256 - d], [d, u], [256 - d, u]][e], s = 5 + r() * 15, a = r() * PI; g.strokeStyle = `rgba(${225 + r() * 30 | 0},247,255,${0.55 + r() * 0.4})`; g.lineWidth = 1.5 + r() * 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - cos(a + k * PI / 3) * s, y - sin(a + k * PI / 3) * s); g.lineTo(x + cos(a + k * PI / 3) * s, y + sin(a + k * PI / 3) * s); g.stroke(); } } g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(176,220,244,.42)'; g.fillRect(0, 0, 256, 256); });
let shard = null; const shardGeo = () => { if (!shard) { shard = new THREE.LatheGeometry([[0.1, 0], [0.09, 0.16], [0.001, 0.62]].map(q => new THREE.Vector2(...q)), 5).toNonIndexed(); shard.computeVertexNormals(); const n = shard.attributes.position.count; shard.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [0.62, 0.86, 1][i % 3]), 3)); } return shard; };
const FULL = [0, 0, 585, 559], ALL = [FULL, FULL, FULL, FULL, FULL, FULL];
export function coldLook(avatar, on) {
  if (!!avatar.frozen === !!on) return; if (!on) { for (const m of avatar.frozen) m.removeFromParent(); avatar.frozen = null; return; }
  const list = [], J = avatar.joints, skin = (made.rime = made.rime || lit({ map: rime(), transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -3 })), add = (to, geo, m, p, r, s) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); if (r) x.rotation.set(...r); if (s) x.scale.set(...s); x.receiveShadow = true; to.add(x); list.push(x); };
  add(avatar.torso, block(2.07, 2.07, 1.07, 0.1, ALL, 'rime'), skin, [0, 0, 0]); for (const k of ['armL', 'armR', 'legL', 'legR']) add(J[k], block(1.07, 2.07, 1.07, 0.1, ALL, 'rime'), skin, [0, -1, 0]); add(J.head, block(1.32, 1.32, 1.32, 0.12, ALL, 'rime'), skin, [0, 0, 0]);
  shardGeo(); const ice = material('ice'), pi = PI; for (const [j, x, y, z, s] of [['armL', -0.3, 0, 0.35, 0.8], ['armL', 0.15, 0, -0.2, 1.1], ['armL', 0.38, 0, 0.3, 0.7], ['armR', -0.35, 0, 0.25, 1], ['armR', 0.05, 0, -0.3, 0.75], ['armR', 0.3, 0, 0.35, 0.65]]) add(J[j], shard, ice, [x, y - 0.02, z], [z * 0.8, 0, -x], [s, s, s]);
  for (const [j, x, y, z, s] of [['head', 0.45, -0.62, 0.5, 0.5], ['head', -0.4, -0.62, 0.55, 0.65], ['head', -0.55, -0.62, -0.2, 0.5], ['armL', 0.35, -2, 0.4, 0.7], ['armL', -0.2, -2, 0.42, 0.95], ['armL', 0.4, -2, -0.3, 0.6]]) add(J[j], shard, ice, [x, y + 0.04, z], [pi, 0, 0], [s, s, s]);
  avatar.frozen = list;
}

// ---------------- pictures for the menus ----------------
const PICS = new URL('./pics/', import.meta.url).href;
export const glovePic = id => `${PICS}${id}.webp`;
export const effectPic = id => `${PICS}fx-${id}.webp`;
