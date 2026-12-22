// Overcontrol RNG: how anyone moves over the island: what is under your feet, walls, steps you walk up, and the water.
// You, team null and the camera all use it. The land is a height for every 4 studs, everything else is a box (solids.js).
import { over, pushOut, rayHit } from './solids.js';

export function createWalk(land, solids) {
  const { S, X0, Z0, NX, NZ, H } = land, list = [], res = { wall: false, up: 0, head: false };
  // The highest thing you can stand on at (x, z), at or below y. r: how wide the feet are.
  function floor(x, y, z, r = 0) {
    let f = land.ground(x, z);
    if (r) for (const [a, b] of [[r, r], [r, -r], [-r, r], [-r, -r]]) { const g = land.ground(x + a, z + b); if (g > f && g <= y + 0.05) f = g; }
    solids.near(x - r - 0.01, z - r - 0.01, x + r + 0.01, z + r + 0.01, b => { if (!b.water && b.max.y <= y + 0.05 && b.max.y > f && over(b, x, z, r)) f = b.max.y; });
    return f;
  }
  // Walk from `from` to `pos` (moved already): walls stop you, low steps lift you. First along x, then along z, so you
  // slide along a wall instead of catching on the seams between its blocks.
  // o: r (how wide), h (how tall), step (how high you step up), lift (may step up now), rise (going up)
  function slide(pos, from, o) {
    const x1 = pos.x, z1 = pos.z, m = o.r + 0.4;
    res.wall = false; res.up = 0; res.head = false; list.length = 0;
    solids.near(Math.min(from.x, x1) - m, Math.min(from.z, z1) - m, Math.max(from.x, x1) + m, Math.max(from.z, z1) + m, b => { if (b.max.y > pos.y && b.min.y < pos.y + o.h + o.step) list.push(b); });
    pos.z = from.z; half(pos, x1 - from.x, 0, from.y, o);
    const dz = z1 - from.z; pos.z += dz; half(pos, 0, dz, from.y, o);
    return res;
  }
  function half(pos, dx, dz, y0, o) {
    const r = o.r, i0 = Math.max(0, Math.floor((pos.x - r - X0) / S)), i1 = Math.min(NX - 1, Math.floor((pos.x + r - X0) / S)), j0 = Math.max(0, Math.floor((pos.z - r - Z0) / S)), j1 = Math.min(NZ - 1, Math.floor((pos.z + r - Z0) / S));
    let up = pos.y;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const g = H[j * NX + i]; if (g <= pos.y + 0.001) continue;
      if (o.lift && g - pos.y <= o.step) { if (g > up) up = g; continue; }
      if (dx > 0) pos.x = Math.min(pos.x, X0 + i * S - r - 0.001); else if (dx < 0) pos.x = Math.max(pos.x, X0 + (i + 1) * S + r + 0.001);
      else if (dz > 0) pos.z = Math.min(pos.z, Z0 + j * S - r - 0.001); else if (dz < 0) pos.z = Math.max(pos.z, Z0 + (j + 1) * S + r + 0.001);
      res.wall = true;
    }
    if (up > pos.y && land.ground(pos.x + Math.sign(dx) * r, pos.z + Math.sign(dz) * r) > pos.y + 0.001) { res.up += up - pos.y; pos.y = up; }
    for (const b of list) {
      if (pos.y >= b.max.y - 0.001 || pos.y + o.h <= b.min.y) continue;
      const q = pushOut(b, pos.x, pos.z, r); if (!q) continue;
      if (!b.water && o.lift && b.max.y - pos.y <= o.step) { res.up += b.max.y - pos.y; pos.y = b.max.y; continue; }
      if (o.rise && y0 + o.h <= b.min.y + 0.05) { pos.y = b.min.y - o.h; res.head = true; continue; }
      pos.x += q[0]; pos.z += q[1]; res.wall = true;
    }
  }
  // How far you see from o along d before something is in the way.
  function ray(o, d, far) {
    let t = far; const x1 = o.x + d.x * far, z1 = o.z + d.z * far;
    solids.near(Math.min(o.x, x1), Math.min(o.z, z1), Math.max(o.x, x1) + 0.01, Math.max(o.z, z1) + 0.01, b => { if (b.water || b.cam === false) return; const hit = rayHit(b, o, d, t); if (hit !== null) t = hit; });
    for (let s = 0.5; s < t; s += 0.5) if (land.ground(o.x + d.x * s, o.z + d.z * s) > o.y + d.y * s) { t = s; break; }
    return t;
  }
  return { floor, slide, ray, land, solids };
}
