// Slapfall: the ways through a place, for whoever has to find them without a player (bot.js). A grid of spots you can stand
// on, found by walking out from the spawns with the players' own rules (games/ocrng/walk.js), and the jumps and drops
// between them, each one tried with the players' own legs (createRunner). It's worked out a few milliseconds at a time.
import { createRunner, JUMP, RUN, R, H, STEP } from './player.js';
import { GRAVITY } from './rules.js';

const C = 2.5, WALL = 1, EDGE = 2;                      // studs from one spot to the next; why a walk ended early
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DEEP = 13, FAR = 5;                               // how far down someone drops on purpose, how many spots a jump goes at most
const NOTHING = { jump() {}, land() {}, wall() {}, step() {} };
// Which way to push to get to (x, z), and softer right before it. The try-outs here and the real thing use the same one.
export function steer(pos, x, z, out, soft = 1.6) { const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz), k = d > 0.05 ? Math.min(1, d / soft) / d : 0; out.x = dx * k; out.z = dz * k; return d; }

export function createWays(w) {
  const walk = w.walk, place = w.place, floorless = (place.kill ?? -70) + 15, spots = [], cells = new Map(), key = (i, j) => (i + 2048) * 4096 + j + 2048;
  const P = { x: 0, y: 0, z: 0 }, F = { x: 0, y: 0, z: 0 }, O = { r: R, h: H, step: STEP, lift: true, rise: false }, I = { x: 0, z: 0, jump: false, press: false, lock: false, face: null };
  const legs = createRunner(NOTHING), grow = [], rims = [], pairs = new Map(), zones = []; let why = 0, stage = 0, rim = 0;
  // the stones that only go up and down a little stay in it, everything else that moves is left out while it's worked out
  const roams = w.movers.filter(v => { const a = v.m.at(1), b = v.m.at(4.3), c = v.m.at(11); return Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z), Math.abs(a.x - c.x), Math.abs(a.z - c.z)) > 0.05; });
  const boxes = () => roams.flatMap(v => [v.box, ...v.rim.map(e => e.box)]).filter(Boolean);
  const hot = place.geysers || [];

  const spotAt = (i, j, y, give = 1.4) => { const l = cells.get(key(i, j)); if (l) for (const n of l) if (Math.abs(n.y - y) < give) return n; return null; };
  function add(i, j, y, zone) {
    const x = i * C, z = j * C, n = { i, j, x, y, z, zone, out: [], rim: 0, g: 0, f: 0, by: null, run: 0, shut: 0, slow: hot.some(v => Math.hypot(v.x - x, v.z - z) < v.r + 2) ? 25 : 0 };
    const k = key(i, j), l = cells.get(k); if (l) l.push(n); else cells.set(k, [n]); spots.push(n); grow.push(n); return n;
  }
  const zone = z => { while (zones[z] !== z) z = zones[z]; return z; };
  // straight from (x, y, z) to (bx, bz) on foot: how high you are there, or NaN when there's a wall or an edge on the way
  function stroll(x, y, z, bx, bz) {
    const dx = bx - x, dz = bz - z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.85)); P.x = x; P.y = y; P.z = z;
    for (let i = 0; i < n; i++) {
      F.x = P.x; F.y = P.y; F.z = P.z; P.x += dx / n; P.z += dz / n;
      if (walk.slide(P, F, O).wall) { why = WALL; return NaN; }
      const g = walk.floor(P.x, P.y + 0.05, P.z, R); if (P.y - g > STEP) { why = EDGE; return NaN; } P.y = g;
    }
    return P.y;
  }
  const free = (x, y, z) => { P.x = F.x = x; P.y = F.y = y; P.z = F.z = z; return !walk.slide(P, F, O).wall && Math.abs(P.y - y) < 0.3; };   // (room to stand there)

  function growOne(n) {
    for (let d = 0; d < 8; d++) {
      const [di, dj] = DIRS[d], i = n.i + di, j = n.j + dj, bx = i * C, bz = j * C, D = d & 1 ? C * Math.SQRT2 : C, y = stroll(n.x, n.y, n.z, bx, bz);
      if (y === y) { const m = spotAt(i, j, y) || add(i, j, y, n.zone); n.out.push({ to: m, cost: D + m.slow, kind: 'walk', off: 0 }); const a = zone(n.zone), b = zone(m.zone); if (a !== b) zones[b] = a; continue; }
      n.rim |= 1 << d; if (why !== EDGE) continue;
      const g = walk.floor(bx, n.y, bz, R); if (g < floorless || n.y - g > DEEP || !free(bx, g, bz)) continue;   // (down onto something)
      let m = spotAt(i, j, g); if (!m) { zones.push(zones.length); m = add(i, j, g, zones.length - 1); } n.out.push({ to: m, cost: D + 3 + m.slow, kind: 'drop', off: 0 });
    }
    if (n.rim) rims.push(n);
  }
  // a jump from a standstill at n to (bx, bz): does it get there?
  function leap(n, bx, bz) {
    legs.enter(w); legs.put(n.x, n.y, n.z, 0);
    for (let k = 0; k < 64; k++) { steer(legs.pos, bx, bz, I); I.press = k === 0; I.jump = k < 3; legs.move(1 / 40, I); if (k > 3 && legs.ground) break; if (legs.pos.y < n.y - DEEP - 4) return false; }
    return legs.ground && Math.hypot(legs.pos.x - bx, legs.pos.z - bz) < 1.7;
  }
  function rimOne(n) {
    for (let d = 0; d < 8; d++) {
      if (!(n.rim & 1 << d)) continue; const [di, dj] = DIRS[d], S = d & 1 ? C * Math.SQRT2 : C;
      for (let k = 1; k <= FAR && k * S < 14; k++) {
        const i = n.i + di * k, j = n.j + dj * k, bx = i * C, bz = j * C, g = walk.floor(bx, n.y + 6.2, bz, 0.4), up = g - n.y; if (g < floorless || up < -DEEP) continue;
        const D = k * S, air = (JUMP + Math.sqrt(Math.max(0, JUMP * JUMP - 2 * GRAVITY * up))) / GRAVITY; if (D > air * RUN * 0.92 - 2.6) break;   // (too far: it takes a moment to get going)
        let m = spotAt(i, j, g); if (m && zone(m.zone) === zone(n.zone)) break;   // (you can walk there)
        const pair = m ? zone(n.zone) + '>' + zone(m.zone) : '', had = pairs.get(pair); if (pair && had && (had.length > 9 || had.some(q => Math.hypot(q.x - n.x, q.z - n.z) < 4))) break;
        if (!free(bx, g, bz) || !leap(n, bx, bz) || Math.abs(legs.pos.y - g) > 1.5) continue;
        if (!m) { zones.push(zones.length); m = add(i, j, g, zones.length - 1); }
        n.out.push({ to: m, cost: D + 7 + m.slow, kind: 'jump', off: 0 }); const name = zone(n.zone) + '>' + zone(m.zone); if (pairs.has(name)) pairs.get(name).push(n); else pairs.set(name, [n]); break;
      }
    }
  }

  // ---------------- finding the way ----------------
  const heap = []; let run = 0;
  const push = n => { let i = heap.length; heap.push(n); while (i) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  function near(x, y, z) {   // the spot someone at (x, y, z) stands on, or the one next to them
    const i = Math.round(x / C), j = Math.round(z / C); let best = null, far = 9;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = cells.get(key(i + a, j + b)); if (l) for (const n of l) { const up = Math.abs(n.y - y); if (up > 4) continue; const d = Math.hypot(n.x - x, n.z - z) + up * 2; if (d < far) { far = d; best = n; } } }
    return best;
  }
  const W = {
    spots, stroll, near, get ready() { return stage > 1; }, zone,
    clear(x, y, z, bx, by, bz) { const e = stroll(x, y, z, bx, bz); return e === e && Math.abs(e - by) < 2.6; },
    // a few milliseconds of working it out
    grow(ms) {
      if (stage > 1) return true; const until = performance.now() + ms, off = boxes(); for (const b of off) w.kit.solids.remove(b);
      if (!stage) { for (const s of place.spawns) { const i = Math.round(s.x / C), j = Math.round(s.z / C), y = walk.floor(i * C, s.y + STEP, j * C, R); if (y > floorless && free(i * C, y, j * C) && !spotAt(i, j, y)) { zones.push(zones.length); add(i, j, y, zones.length - 1); } } stage = 1; }
      while (performance.now() < until) { if (grow.length) growOne(grow.pop()); else if (rim < rims.length) rimOne(rims[rim++]); else { stage = 2; break; } }
      for (const b of off) w.kit.solids.add(b); return stage > 1;
    },
    // The way from a to b: { list: [{ x, y, z, kind, edge }], whole }, the first one is where you are. whole: it gets there; otherwise
    // it's the way to the spot that is closest to it. t: the time, for ways that didn't work a moment ago.
    path(a, b, t = 0) {
      const s = near(a.x, a.y, a.z), e = near(b.x, b.y, b.z), gx = e ? e.x : b.x, gy = e ? e.y : b.y, gz = e ? e.z : b.z; if (!s) return null; run++; heap.length = 0;
      const h = n => Math.hypot(n.x - gx, n.z - gz) + Math.abs(n.y - gy) * 0.5; s.g = 0; s.f = h(s); s.by = null; s.run = run; s.shut = 0; push(s); let best = s, bestH = h(s), found = null;
      while (heap.length) {
        const n = pop(); if (n.shut === run) continue; n.shut = run; if (n === e) { found = n; break; } const q = h(n); if (q < bestH) { bestH = q; best = n; }
        for (const k of n.out) { if (k.off > t) continue; const m = k.to, g = n.g + k.cost; if (m.shut === run || (m.run === run && m.g <= g)) continue; m.g = g; m.f = g + h(m); m.by = { n, k }; m.run = run; push(m); }
      }
      const list = []; for (let n = found || best; n; n = n.by && n.by.n) list.unshift({ x: n.x, y: n.y, z: n.z, kind: n.by ? n.by.k.kind : 'walk', edge: n.by ? n.by.k : null, spot: n }); return { list, whole: !!found };
    },
  };
  return W;
}
