// Overcontrol RNG: what you can bump into and stand on. Boxes, straight or turned around the up axis, kept in a grid so
// looking up the few near you stays quick on a map with thousands of them. The land itself is a height for every 4 studs
// (land.js); here it is only asked through ground(x, z).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const CELL = 16, key = (i, j) => i * 73856093 ^ j * 19349663;
export class Solids {
  constructor() { this.grid = new Map(); this.all = new Set(); this.q = 0; }
  // b: { min, max } for a straight box, or { x, z, hx, hz, ry, y0, y1 } for a turned one. Also water, cam:false, id.
  add(b) {
    if (b.ry) {
      b.c = Math.cos(b.ry); b.s = Math.sin(b.ry);
      const ex = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz, ez = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz;
      b.min = new THREE.Vector3(b.x - ex, b.y0, b.z - ez); b.max = new THREE.Vector3(b.x + ex, b.y1, b.z + ez);
    }
    return this.all.has(b) ? b : this.put(b);
  }
  put(b) {
    this.all.add(b); b._q = 0;
    this.cells(b, (k) => { let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(b); });
    return b;
  }
  remove(b) {
    if (!this.all.delete(b)) return;
    this.cells(b, (k) => { const a = this.grid.get(k), i = a ? a.indexOf(b) : -1; if (i >= 0) a.splice(i, 1); });
  }
  // A box that moves (a horse on the carousel): the same box, somewhere else. x, z: its middle, y0: its foot.
  move(b, x, y0, z, ry) {
    const h = b.max.y - b.min.y, c = Math.cos(ry), s = Math.sin(ry), ex = Math.abs(c) * b.hx + Math.abs(s) * b.hz, ez = Math.abs(s) * b.hx + Math.abs(c) * b.hz, f = Math.floor, x0 = x - ex, x1 = x + ex, z0 = z - ez, z1 = z + ez;
    const far = f(x0 / CELL) !== f(b.min.x / CELL) || f(x1 / CELL) !== f(b.max.x / CELL) || f(z0 / CELL) !== f(b.min.z / CELL) || f(z1 / CELL) !== f(b.max.z / CELL); if (far) this.remove(b);
    b.x = x; b.z = z; b.ry = ry || 1e-6; b.c = c; b.s = s; b.min.set(x0, y0, z0); b.max.set(x1, y0 + h, z1); if (far) this.put(b);
  }
  cells(b, fn) {
    const i0 = Math.floor(b.min.x / CELL), i1 = Math.floor(b.max.x / CELL), j0 = Math.floor(b.min.z / CELL), j1 = Math.floor(b.max.z / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) fn(key(i, j));
  }
  // every box touching the rectangle, once each
  near(x0, z0, x1, z1, fn) {
    const q = ++this.q, i0 = Math.floor(x0 / CELL), j0 = Math.floor(z0 / CELL), ni = Math.floor(x1 / CELL) - i0, nj = Math.floor(z1 / CELL) - j0;
    if (!(ni < 1000 && nj < 1000)) return;   // (no one is that wide)
    for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) {
      const a = this.grid.get(key(i0 + i, j0 + j)); if (!a) continue;
      for (let n = 0; n < a.length; n++) { const b = a[n]; if (b._q === q) continue; b._q = q; if (b.max.x > x0 && b.min.x < x1 && b.max.z > z0 && b.min.z < z1) fn(b); }
    }
  }
}
// Is (x, z) over the box, give or take r?
export function over(b, x, z, r) {
  if (!b.ry) return x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z;
  const dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * b.c - dz * b.s) < b.hx + r && Math.abs(dx * b.s + dz * b.c) < b.hz + r;
}
// The shortest way out of the box for someone r wide, as [dx, dz], or null when they aren't in it.
const out = [0, 0];
export function pushOut(b, x, z, r) {
  if (!b.ry) {
    const a = b.max.x - (x - r), c = (x + r) - b.min.x, d = b.max.z - (z - r), e = (z + r) - b.min.z;
    if (a <= 0 || c <= 0 || d <= 0 || e <= 0) return null;
    const m = Math.min(a, c, d, e);
    out[0] = m === a ? a : m === c ? -c : 0; out[1] = m === a || m === c ? 0 : m === d ? d : -e;
    return out;
  }
  const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
  const ex = b.hx + r - Math.abs(lx), ez = b.hz + r - Math.abs(lz);
  if (ex <= 0 || ez <= 0) return null;
  const px = ex < ez ? (lx < 0 ? -ex : ex) : 0, pz = ex < ez ? 0 : (lz < 0 ? -ez : ez);
  out[0] = px * b.c + pz * b.s; out[1] = -px * b.s + pz * b.c;
  return out;
}
// Where a ray from o along d first enters the box, or null (slab test, in the box's own turn).
export function rayHit(b, o, d, maxT) {
  let t0 = 0, t1 = maxT, a, v, lo, hi;
  for (let k = 0; k < 3; k++) {
    if (k === 1) { a = o.y; v = d.y; lo = b.min.y; hi = b.max.y; }
    else if (!b.ry) { a = k ? o.z : o.x; v = k ? d.z : d.x; lo = k ? b.min.z : b.min.x; hi = k ? b.max.z : b.max.x; }
    else { const dx = o.x - b.x, dz = o.z - b.z; a = k ? dx * b.s + dz * b.c : dx * b.c - dz * b.s; v = k ? d.x * b.s + d.z * b.c : d.x * b.c - d.z * b.s; hi = k ? b.hz : b.hx; lo = -hi; }
    if (Math.abs(v) < 1e-9) { if (a < lo || a > hi) return null; continue; }
    let tn = (lo - a) / v, tf = (hi - a) / v; if (tn > tf) { const s = tn; tn = tf; tf = s; }
    if (tn > t0) t0 = tn; if (tf < t1) t1 = tf;
    if (t0 > t1) return null;
  }
  return t0 > 0 ? t0 : null;
}
