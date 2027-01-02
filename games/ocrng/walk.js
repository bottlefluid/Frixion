// Overcontrol RNG: how anyone moves over the island: what is under your feet, walls, steps you walk up, and the water.
// You, team null and the camera all use it. The land is a height for every 4 studs, everything else is a box (solids.js).
import { over, pushOut, rayHit } from './solids.js';

export function createWalk(land, solids) {
  const { S, X0, Z0, NX, NZ, H } = land, list = [], res = { wall: false, up: 0, head: false };
  // The highest thing you can stand on at (x, z), at or below y. r: how wide the feet are.
  function floor(x, y, z, r = 0) {
    let f = land.ground(x, z);
    if (r) for (const [a, b] of [[r, r], [r, -r], [-r, r], [-r, -r]]) { const g = land.ground(x + a, z + b); if (g > f && g <= y + 0.05) f = g; }
    const m = r * 1.42 + 0.01; solids.near(x - m, z - m, x + m, z + m, b => { if (!b.water && b.max.y <= y + 0.05 && b.max.y > f && over(b, x, z, r)) f = b.max.y; });
    return f;
  }
  // Walk from `from` to `pos` (moved already): walls stop you, low steps lift you. First along x, then along z, so you
  // slide along a wall instead of catching on the seams between its blocks.
  // o: r (how wide), h (how tall), step (how high you step up), lift (may step up now), rise (going up)
  function slide(pos, from, o) {
    const x1 = pos.x, y1 = pos.y, z1 = pos.z, m = o.r + 0.4;
    res.wall = false; res.up = 0; res.head = false; list.length = 0;
    solids.near(Math.min(from.x, x1) - m, Math.min(from.z, z1) - m, Math.max(from.x, x1) + m, Math.max(from.z, z1) + m, b => { if (b.max.y > pos.y && b.min.y < pos.y + o.h + o.step) list.push(b); });
    pos.z = from.z; half(pos, x1 - from.x, 0, from.y, o, y1 + o.step);
    const dz = z1 - from.z; pos.z += dz; half(pos, 0, dz, from.y, o, y1 + o.step);
    if (land.ground(pos.x, pos.z) > pos.y + (o.lift ? o.step : 0) + 0.001 || (Math.abs(pos.x - x1) + Math.abs(pos.z - z1) > 1.4 && open(from, y1, o))) { pos.x = from.x; pos.y = y1; pos.z = from.z; res.wall = true; res.up = 0; }   // (never into a cliff, and nothing throws you away from a place where you fit: then you stay there)
    const off = Math.max(Math.abs(pos.x - x1), Math.abs(pos.z - z1)) > 0.4;   // (pushed further than what was looked at)
    if (off) { list.length = 0; solids.near(Math.min(from.x, pos.x) - m, Math.min(from.z, pos.z) - m, Math.max(from.x, pos.x) + m, Math.max(from.z, pos.z) + m, b => { if (b.max.y > pos.y && b.min.y < pos.y + o.h + o.step) list.push(b); }); }
    if ((off || res.wall || Math.abs(x1 - from.x) + Math.abs(dz) > 1) && through(from, pos, o)) { pos.x = from.x; pos.y = y1; pos.z = from.z; res.wall = true; res.up = 0; }   // (something you stand in pushed you out on the far side of a wall)
    if (res.up > 0) { const f = Math.max(y1, floor(pos.x, pos.y, pos.z, o.r)); if (f < pos.y) { pos.y = f; res.up = f - y1; } }   // (pushed off the step you were lifted onto: then you're not on it, or you'd hang in the air there)
    return res;
  }
  // Is a wall between the two places, with each of them on another side of it?
  function through(p, q, o) {
    for (const b of list) {
      if (b.water || q.y >= b.max.y - 0.001 || q.y + o.h <= b.min.y + 0.02) continue;
      let x1, z1, x2, z2, hx, hz;
      if (b.ry) { const ax = p.x - b.x, az = p.z - b.z, bx = q.x - b.x, bz = q.z - b.z; x1 = ax * b.c - az * b.s; z1 = ax * b.s + az * b.c; x2 = bx * b.c - bz * b.s; z2 = bx * b.s + bz * b.c; hx = b.hx; hz = b.hz; }
      else { const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; x1 = p.x - cx; z1 = p.z - cz; x2 = q.x - cx; z2 = q.z - cz; hx = (b.max.x - b.min.x) / 2; hz = (b.max.z - b.min.z) / 2; }
      if (x1 * x2 < 0 && Math.abs(x1) >= hx && Math.abs(x2) >= hx && Math.abs(z1 + (z2 - z1) * x1 / (x1 - x2)) < hz) return true;
      if (z1 * z2 < 0 && Math.abs(z1) >= hz && Math.abs(z2) >= hz && Math.abs(x1 + (x2 - x1) * z1 / (z1 - z2)) < hx) return true;
    }
    return false;
  }
  function open(p, y, o) { for (const b of list) if (y < b.max.y - 0.001 && y + o.h > b.min.y + 0.02 && pushOut(b, p.x, p.z, o.r)) return false; return true; }
  // Up there your head would be in something that is above it now: that is no step but a wall.
  function low(pos, y, o) { for (const b of list) if (b.min.y >= pos.y + o.h - 0.02 && b.min.y < y + o.h - 0.02 && pushOut(b, pos.x, pos.z, o.r)) return true; return false; }
  function half(pos, dx, dz, y0, o, top) {   // top: as high as this one step may take you (or you would run up anything built in layers)
    const r = o.r, i0 = Math.max(0, Math.floor((pos.x - r - X0) / S)), i1 = Math.min(NX - 1, Math.floor((pos.x + r - X0) / S)), j0 = Math.max(0, Math.floor((pos.z - r - Z0) / S)), j1 = Math.min(NZ - 1, Math.floor((pos.z + r - Z0) / S));
    let up = pos.y; const ox = pos.x - dx, oz = pos.z - dz;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const g = H[j * NX + i]; if (g <= pos.y + 0.001) continue;
      if (o.lift && g <= top && !low(pos, g, o)) { if (g > up) up = g; continue; }
      const x0 = X0 + i * S, z0 = Z0 + j * S, W = pos.x + r - x0, E = x0 + S - pos.x + r, N = pos.z + r - z0, B = z0 + S - pos.z + r, e = 0.001; if (W <= 0 || E <= 0 || N <= 0 || B <= 0) continue;
      if (dx > 0 && ox + r <= x0 + 0.01) pos.x = x0 - r - e; else if (dx < 0 && ox - r >= x0 + S - 0.01) pos.x = x0 + S + r + e;
      else if (dz > 0 && oz + r <= z0 + 0.01) pos.z = z0 - r - e; else if (dz < 0 && oz - r >= z0 + S - 0.01) pos.z = z0 + S + r + e;
      else { const m = Math.min(W, E, N, B); if (m === W) pos.x -= W + e; else if (m === E) pos.x += E + e; else if (m === N) pos.z -= N + e; else pos.z += B + e; }   // (something else pushed you into it: the shortest way out)
      res.wall = true;
    }
    if (up > pos.y && land.ground(pos.x + Math.sign(dx) * r, pos.z + Math.sign(dz) * r) > pos.y + 0.001) { res.up += up - pos.y; pos.y = up; }
    for (const b of list) {
      if (pos.y >= b.max.y - 0.001 || pos.y + o.h <= b.min.y + 0.02) continue;
      const q = pushOut(b, pos.x, pos.z, r); if (!q) continue;
      if (!b.water && o.lift && b.max.y <= top && !low(pos, b.max.y, o)) { res.up += b.max.y - pos.y; pos.y = b.max.y; continue; }
      if (o.rise && y0 + o.h <= b.min.y + 0.05) { pos.y = b.min.y - o.h; res.head = true; continue; }
      pos.x += q[0]; pos.z += q[1]; res.wall = true;
    }
  }
  // How far you see from o along d before something is in the way.
  function ray(o, d, far) {
    let t = far; const x1 = o.x + d.x * far, z1 = o.z + d.z * far;
    solids.near(Math.min(o.x, x1), Math.min(o.z, z1), Math.max(o.x, x1) + 0.01, Math.max(o.z, z1) + 0.01, b => { if (b.water || b.cam === false) return; const hit = rayHit(b, o, d, t); if (hit !== null) t = hit; });
    let i = Math.floor((o.x - X0) / S), j = Math.floor((o.z - Z0) / S), s = 0; const none = land.VOID ?? -99;
    while (s < t) {   // the land: from the edge of one cell to the next, so the answer is exact
      const g = i < 0 || j < 0 || i >= NX || j >= NZ ? none : H[j * NX + i], ex = d.x ? (X0 + (i + (d.x > 0 ? 1 : 0)) * S - o.x) / d.x : Infinity, ez = d.z ? (Z0 + (j + (d.z > 0 ? 1 : 0)) * S - o.z) / d.z : Infinity, e = Math.min(ex, ez, t);
      if (o.y + d.y * s < g) return s;                      // in through its side
      if (o.y + d.y * e < g) return (g - o.y) / d.y;        // down through its top
      s = e; if (ex < ez) i += d.x > 0 ? 1 : -1; else j += d.z > 0 ? 1 : -1;
    }
    return t;
  }
  // Does walking or jumping get you anywhere from here? (the way you really move, in eight directions)
  function free(at, r, h, jump, fall) {
    for (let a = 0; a < 8; a++) for (const v of [0, jump]) { const q = { x: at.x, y: at.y, z: at.z }; let vy = v;
      for (let i = 0; i < 40; i++) { const f = { x: q.x, y: q.y, z: q.z }; if (v) { vy -= fall / 60; q.y += vy / 60; } q.x += Math.cos(a * Math.PI / 4) * 0.3; q.z += Math.sin(a * Math.PI / 4) * 0.3;
        if (slide(q, f, { r, h, step: 2, lift: !v || vy <= 0, rise: vy > 0 }).head && vy > 0) vy = 0; const g = floor(q.x, Math.max(q.y, f.y) + 0.05, q.z, r); if (q.y < g || !v && q.y - g < 2.1) q.y = g;
        if (Math.abs(q.x - at.x) + Math.abs(q.z - at.z) > 2) return true; } }
    return false;
  }
  // Wedged between things you jumped into: after a second and a half of trying to get out, you stand where you stood before.
  function unjam(p, dt, ground, r, h, jump, fall) {
    const j = p.jam ||= { x: p.pos.x, y: p.pos.y, z: p.pos.z, t: 0 }, d = Math.abs(p.pos.x - j.x) + Math.abs(p.pos.z - j.z);
    if (d > 2 || Math.abs(p.pos.y - j.y) > 9) { j.back = d > 14 ? null : j.ok ? { x: j.x, y: j.y, z: j.z } : j.back; j.x = p.pos.x; j.y = p.pos.y; j.z = p.pos.z; j.t = 0; j.ok = ground; return false; }
    if (Math.abs(p.vel.x) + Math.abs(p.vel.z) < 3) return false; j.t += dt; if (j.t < 1.5 || !ground && j.t < 4) return false; j.t = 0;   // (judged from the ground, not from the top of a jump)
    if (!j.back || Math.abs(p.pos.x - j.back.x) + Math.abs(p.pos.z - j.back.z) > 40 || free(p.pos, r, h, jump, fall)) return false;
    p.pos.x = j.back.x; p.pos.y = j.back.y; p.pos.z = j.back.z; p.vel.x = p.vel.y = p.vel.z = 0; return true;
  }
  return { floor, slide, ray, land, solids, free, unjam };
}
