// The 3D games: your character walks to a place by itself. HELLDIVE asks for it through window.FxGame (offerGame, below).
// This file only finds the way and holds the keys: the game moves the character as always, so its speed, its walls and its
// water count here too, and nobody is ever put anywhere. While nobody walks like this, it costs nothing.
//   createAuto(body)   finds the way (a few milliseconds of it in each frame) and follows it
//   offerGame(auto, game)  window.FxGame: the places of one game, what is going on, going there, pressing E
import { over } from './solids.js';

const C = 2, WIDE = 0.35;                               // studs from one spot to the next, and the room it likes to keep to a wall
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const SLICE = 3, MANY = 60000;                          // milliseconds of searching in one frame, spots looked at before it gives up
const DROP = 11, LOW = -90;                             // how far down it goes on purpose (B.fall: this far when there is no other way), and below this there is nothing
const KEYS = new Set(['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
const hyp = Math.hypot, near2 = (a, b) => hyp(a.x - b.x, a.z - b.z);

const key = (i, j) => (i + 4096) * 8192 + j + 4096, near1 = (x, z) => key(Math.round(x / C), Math.round(z / C));

// ---------------- the ground, as somebody with this body can use it ----------------
// B: { R, H, STEP, JUMP, gravity(), speed(), air (how fast you turn in the air; 0: at once), water(x, y, z), deep, float, cost(x, y, z) }
function legs(walk, B) {
  const P = { x: 0, y: 0, z: 0 }, F = { x: 0, y: 0, z: 0 }, O = { r: B.R, h: B.H, step: B.STEP, lift: true, rise: false };
  // Straight from (x, y, z) to (bx, bz) on foot: how high you are there, or NaN when a wall or an edge is in the way.
  // firm: the middle of the body has ground under it all the way, so it doesn't walk along the very edge of something
  function stroll(x, y, z, bx, bz, r = B.R, firm = false) {
    const dx = bx - x, dz = bz - z, n = Math.max(1, Math.ceil(hyp(dx, dz) / 0.85)); P.x = x; P.y = y; P.z = z; O.r = r; O.step = B.STEP; O.lift = true; O.rise = false;
    for (let i = 0; i < n; i++) {
      F.x = P.x; F.y = P.y; F.z = P.z; P.x += dx / n; P.z += dz / n; if (walk.slide(P, F, O).wall) return NaN;
      const g = walk.floor(P.x, P.y + 0.05, P.z, B.R); if (P.y - g > B.STEP || (firm && P.y - walk.floor(P.x, P.y + 0.05, P.z, 0) > B.STEP)) return NaN; P.y = g;
      if (firm && B.water) { const w = B.water(P.x, P.y, P.z); if (w !== null && g < w - B.deep + 1.6) return NaN; }
    }
    return P.y;
  }
  const free = (x, y, z) => { P.x = F.x = x; P.y = F.y = y; P.z = F.z = z; O.r = B.R; O.step = B.STEP; O.lift = true; O.rise = false; return !walk.slide(P, F, O).wall && Math.abs(P.y - y) < 0.4; };   // (room to stand there)
  // Level through the air or the water: is a wall on the way?
  function open(x, y, z, bx, bz) { const n = Math.max(1, Math.ceil(hyp(bx - x, bz - z) / 0.85)); P.x = x; P.y = y; P.z = z; O.r = B.R; O.step = B.STEP; O.lift = true; O.rise = false; for (let i = 0; i < n; i++) { F.x = P.x; F.y = P.y; F.z = P.z; P.x += (bx - x) / n; P.z += (bz - z) / n; if (walk.slide(P, F, O).wall) return false; } return true; }
  // How fast to go (0 to 1) so that you are over the spot just when the jump comes down to it.
  function pace(d, up, vy, v) { const g = B.gravity(), q = vy * vy - 2 * g * up, t = q > 0 ? (vy + Math.sqrt(q)) / g : 0.04; return Math.min(1, d / Math.max(0.04, t) / v * (B.air ? 1.25 : 1)); }
  // A whole jump from a standstill at a to b, tried out with the game's own rules. Does it get there?
  function leap(a, b) {
    const dt = B.air ? 1 / 40 : 1 / 20, v = B.speed(), G = B.gravity(); let x = a.x, y = a.y, z = a.z, vx = 0, vz = 0, vy = B.JUMP;
    for (let k = 0; k < 90; k++) {
      const dx = b.x - x, dz = b.z - z, d = hyp(dx, dz), m = d > 0.05 ? pace(d, b.y - y, vy, v) / d * v : 0, y0 = y;
      if (B.air) { const e = Math.exp(-B.air * dt); vx = dx * m + (vx - dx * m) * e; vz = dz * m + (vz - dz * m) * e; y += vy * dt - G * dt * dt / 2; vy -= G * dt; } else { vx = dx * m; vz = dz * m; vy -= G * dt; y += vy * dt; }
      const n = Math.max(1, Math.ceil(Math.max(hyp(vx, vz) * dt / 0.9, Math.abs(y - y0) / 1.2))), dy = (y - y0) / n; y = y0; let head = false;
      for (let i = 0; i < n; i++) {
        F.x = x; F.y = y; F.z = z; if (!head || dy < 0) y += dy; if (vy <= 0 && y <= walk.floor(F.x, F.y + 0.05, F.z, B.R)) { y = walk.floor(F.x, F.y + 0.05, F.z, B.R); return hyp(x - b.x, z - b.z) < 1.3 && Math.abs(y - b.y) < 0.6; }
        P.x = x + vx * dt / n; P.y = y; P.z = z + vz * dt / n; O.r = B.R; O.step = Math.max(1.25, -dy + 0.05); O.lift = vy <= 0; O.rise = vy > 0; const s = walk.slide(P, F, O); if (s.head) { head = true; vy = 0; } x = P.x; y = P.y; z = P.z;
        const g = walk.floor(x, y + 0.05, z, B.R); if (y < g || (vy <= 0 && y - g < 0.05)) return hyp(x - b.x, z - b.z) < 1.3 && Math.abs(g - b.y) < 0.6;
      }
      if (y < Math.min(a.y, b.y) - 3) return false;
    }
    return false;
  }
  return { stroll, free, open, leap, pace, high: () => B.JUMP * B.JUMP / 2 / B.gravity() * 0.86 };
}

// ---------------- finding the way ----------------
// Over a grid of spots, several above each other where there are floors above each other. A step is only tried out with the
// body when it's the best one left, which is why even the whole island takes a fraction of a second.
function search(walk, B, a, goal, bad, most = DROP) {
  const L = legs(walk, B), cells = new Map(), heap = [], UP = L.high(), v = B.speed(), G = B.gravity(); let seen = 0, best = null, bestH = 1e9, after = 0;
  const ox = goal.x - Math.round(goal.x / C) * C, oz = goal.z - Math.round(goal.z / C) * C;   // (the grid goes through the goal itself: what you walk to is often in a narrow place)
  const h = n => hyp(n.x - goal.x, n.z - goal.z) + Math.abs(n.y - goal.y) * 0.7;
  const push = e => { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p].f <= e.f) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  const spot = (i, j, y, wet) => { const k = key(i, j); let l = cells.get(k); if (!l) cells.set(k, (l = [])); for (const n of l) if (Math.abs(n.y - y) < 0.7) return n; const n = { i, j, x: ox + i * C, y, z: oz + j * C, wet, by: null, kind: 'walk', g: 0, shut: false }; l.push(n); return n; };
  const offer = (from, i, j, y, kind, cost, wet = false) => {
    const n = spot(i, j, y, wet); if (n.shut) return; const q = B.cost ? B.cost(n.x, y, n.z) : 1; if (q === Infinity) return; const g = from.g + cost * from.rim * q + (bad.size && bad.get(near1(n.x, n.z)) || 0);
    push({ f: g + h(n) * 1.15, g, n, from, kind, sure: 0 });   // (all of them: whether a step is possible only turns out when it's its turn)
  };
  const wetAt = (x, y, z, g) => { const w = B.water ? B.water(x, y, z) : null; return w === null || g >= w - B.deep ? null : w; };
  // May it go from e.from to e.n like that? 0: no, 1: yes, 2: yes, but it's tight
  function may(e) {
    const a = e.from, b = e.n;
    if (e.kind === 'walk') { const y = L.stroll(a.x, a.y, a.z, b.x, b.z, B.R + WIDE); if (Math.abs(y - b.y) < 0.7) return 1; return Math.abs(L.stroll(a.x, a.y, a.z, b.x, b.z) - b.y) < 0.7 ? 2 : 0; }
    if (e.kind === 'drop') return L.open(a.x, a.y, a.z, b.x, b.z) && (b.wet || L.free(b.x, b.y, b.z)) ? 1 : 0;
    if (e.kind === 'swim') return L.open(a.x, Math.max(a.y, b.y), a.z, b.x, b.z) ? 1 : 0;
    if (e.kind === 'climb') return !L.open(a.x, a.y, a.z, b.x, b.z) && L.free(b.x, b.y, b.z) ? 1 : 0;
    return L.free(b.x, b.y, b.z) && L.leap(a, b) ? 1 : 0;
  }
  function expand(n) {
    const near = [], sea = B.water ? B.water(n.x, n.y, n.z) : null, top = sea ?? n.y, wade = !n.wet && sea !== null && sea - n.y > 0.4; let rims = 0;
    for (let d = 0; d < 8; d++) {
      const i = n.i + DIRS[d][0], j = n.j + DIRS[d][1], x = ox + i * C, z = oz + j * C, D = d & 1 ? C * Math.SQRT2 : C; let g = walk.floor(x, n.y + B.STEP, z, B.R);
      const w = wetAt(x, n.y, z, g); if (w === null && n.y - g > 6) rims++;
      near[d] = { i, j, x, z, D, g, w };
    }
    n.rim = 1 + Math.min(4, rims) * 0.12;   // (rather not along a high edge)
    for (let d = 0; d < 8; d++) {
      const { i, j, x, z, D, g, w } = near[d];
      if (w !== null) { if (w - n.y < B.float + B.STEP + 2 && n.y - w < most) offer(n, i, j, w - B.float, n.wet ? 'swim' : 'drop', D * 2.6 + (n.wet ? 0 : 6) + Math.max(0, n.y - w - DROP) * 2, true); }
      else if (g > LOW) { const down = n.y - g; if (down <= B.STEP) offer(n, i, j, g, n.wet ? 'swim' : 'walk', n.wet ? D * 2 : D); else if (down < most) offer(n, i, j, g, 'drop', D + 2 + down * 0.3 + Math.max(0, down - DROP) * 2); }
      if (n.wet || wade) { const b = walk.floor(x, top + (B.bank || 9), z, B.R); if (b > n.y + B.STEP && b > top - B.deep && b > LOW) offer(n, i, j, b, 'climb', D + 8); if (n.wet) continue; }   // (out of the water, up the bank)
      const b = walk.floor(x, n.y + Math.max(UP, B.STEP * 2), z, B.R);
      if (b > n.y + B.STEP + 0.01) { offer(n, i, j, b, 'walk', D + 1); if (b - n.y <= UP) offer(n, i, j, b, 'jump', D + 13); }   // (steep stairs, or a ledge to jump on)
      else if (w !== null || n.y - g > B.STEP) for (let k = 2; k < 8; k++) {   // over a gap
        const X = ox + (n.i + DIRS[d][0] * k) * C, Z = oz + (n.j + DIRS[d][1] * k) * C, y = walk.floor(X, n.y + UP, Z, 0.35), up = y - n.y, q = B.JUMP * B.JUMP - 2 * G * up; if (q < 0 || D * k > (B.JUMP + Math.sqrt(q)) / G * v * 0.86 - (B.air ? 2.2 : 0.4)) break;
        if (up > -3.5 && wetAt(X, y, Z, y) === null) { offer(n, n.i + DIRS[d][0] * k, n.j + DIRS[d][1] * k, y, 'jump', D * k + 15); break; }
      }
    }
  }
  { const i0 = Math.round((a.x - ox) / C), j0 = Math.round((a.z - oz) / C), s = { i: i0, j: j0, x: a.x, y: a.y, z: a.z, wet: wetAt(a.x, a.y, a.z, walk.floor(a.x, a.y + 0.05, a.z, B.R)) !== null, by: null, kind: 'walk', g: 0, rim: 1, shut: true };
    { const x = ox + i0 * C, z = oz + j0 * C, g = walk.floor(x, a.y + B.STEP, z, B.R); if (!s.wet && g > LOW && Math.abs(g - a.y) <= B.STEP) offer(s, i0, j0, g, 'walk', hyp(x - a.x, z - a.z)); if (near2(a, goal) < 2) offer(s, Math.round((goal.x - ox) / C), Math.round((goal.z - oz) / C), walk.floor(goal.x, a.y + B.STEP, goal.z, B.R), 'walk', 1); } best = s; bestH = h(s); expand(s); }   // (from where it stands to the grid)
  const way = (n, whole) => { const list = []; for (let q = n; q; q = q.by) list.unshift({ x: q.x, y: q.y, z: q.z, i: q.i, j: q.j, kind: q.kind, wet: q.wet }); return { list, whole, far: n.g, seen }; };
  return {
    // some more of it; null while it isn't done
    step(ms) {
      const until = performance.now() + ms;
      for (let c = 0; heap.length; c++) {
        if (c && performance.now() > until) return null;
        const e = pop(), n = e.n; if (n.shut) continue;
        if (!e.sure) { const ok = may(e); if (!ok) continue; e.sure = ok; if (ok > 1) { e.g += 2.5; e.f += 2.5; push(e); continue; } }
        n.shut = true; n.g = e.g; n.by = e.from; n.kind = e.kind; n.rim = 1; seen++; const d = near2(n, goal), up = Math.abs(n.y - goal.y), q = h(n);
        if (up < (goal.up || 1.2) && d <= goal.near) return way(n, true); if (q < bestH) { bestH = q; best = n; }
        if (seen > MANY || (bestH < goal.reach && near2(best, goal) < goal.reach && Math.abs(best.y - goal.y) < 3.5 && ++after > 700)) break;
        expand(n);
      }
      return way(best, near2(best, goal) < goal.reach && Math.abs(best.y - goal.y) < 3.5);
    },
  };
}

// ---------------- walking ----------------
// B also has: walk() the place's walk object, me() { pos, ground, vy, swim }, world() something that changes with the place,
// keys() is the person moving, off() a sentence when it can't go on right now.
export function createAuto(B) {
  const OUT = { keys: { ' ': false }, joy: { x: 0, y: 0 }, press: false }, last = { x: 0, y: 0, z: 0 }; let job = null, L = null, beat = 0;
  const end = r => { const j = job; job = null; L = null; clearInterval(beat); OUT.keys[' '] = false; OUT.joy.x = OUT.joy.y = 0; if (j) j.done(r); };
  // (road: on the way by these points, where somebody made a path. The next piece is looked for while it walks the one before)
  const plan = () => { const j = job; j.find = null; j.list = null; j.ahead = null; j.plans++; j.slack = 0; j.close = 1e9; j.hop = null; j.air = false; j.todo = [...(B.road && !j.lost ? B.road(B.me().pos, j.goal) : []).map(q => ({ ...q, near: 2.6, reach: 5 })), j.goal]; };
  const A = { B, look: () => job && { lost: job.lost, todo: job.todo.length, k: job.k, n: job.list && job.list.length, plans: job.plans, seen: A.seen, slack: +job.slack.toFixed(2), to: job.list && job.list[job.k] && [job.list[job.k].kind, ...['x', 'y', 'z'].map(c => +job.list[job.k][c].toFixed(1))], hop: !!job.hop },
    get on() { return !!job; }, most: 0, spent: 0, seen: 0,   // (most: the longest it took in one frame, for the tests)
    // goal: { x, y, z, near (this close is there), up (and this high or low, 1.2 without it), reach (this close will do when there's no way closer), says } and course: see play()
    to(goal, course = null) {
      if (job) end({ miss: 'Another walk started.' }); const q = B.me().pos; last.x = q.x; last.y = q.y; last.z = q.z;
      return new Promise(done => { job = { goal: { near: 1.5, reach: 4, ...goal }, course, done, t: 0, plans: 0, slack: 0, close: 1e9, bad: new Map(), world: B.world(), k: 1, falls: 0, wait: 0, far: 0, went: 0, seen: 0 }; plan(); const j = job; beat = setInterval(() => { if (++j.seen > 12) end({ miss: 'The game is paused.' }); }, 1000); });   // (no picture for that long: another tab, a phone held upright)
    },
    stop(why = 'Stopped.') { if (job) end({ miss: why }); },
    key(k) { if (job && KEYS.has(k)) end({ miss: 'You took over.' }); },   // (a key of the person's own)
    // Every frame while it walks: the keys and the stick, as if somebody held them. yaw: where the camera looks.
    hold(dt, yaw) {
      const t0 = performance.now(), j = job; j.seen = 0; OUT.joy.x = OUT.joy.y = 0; OUT.keys[' '] = false; let w = null; if (B.rest && B.rest()) return OUT;   // (a cutscene: it waits)
      const me = B.me(), p = me.pos, why = B.keys() ? 'You took over.' : j.world !== B.world() ? j.goal.through ? '' : 'You are somewhere else now.' : B.off(j.goal);
      if (j.world !== B.world() && j.goal.through) { end({ ok: j.goal.says }); return OUT; }
      if (why) { end({ miss: why }); return OUT; }
      if (hyp(p.x - last.x, p.z - last.z) > 14 + B.speed() * dt * 2 || Math.abs(p.y - last.y) > 14 + 200 * dt) { end({ miss: 'You were moved somewhere else.' }); return OUT; }
      last.x = p.x; last.y = p.y; last.z = p.z; if (!j.goal.through || !B.off({})) j.t += dt; L = legs(B.walk(), B);
      w = j.course && j.stage ? play(j, me, dt) : follow(j, me, dt);
      if (job && w) { const c = Math.cos(yaw), s = Math.sin(yaw); OUT.joy.x = w.x * c - w.z * s; OUT.joy.y = w.x * s + w.z * c; OUT.keys[' '] = !!w.jump; }
      const ms = performance.now() - t0; A.spent += ms; if (ms > A.most) A.most = ms; return OUT;
    },
  };
  const W = { x: 0, z: 0, jump: false };
  // towards (x, z). exact: slower at the end, so it stops right there
  function steer(p, x, z, dt, exact) { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), m = d < 0.04 ? 0 : Math.min(1, exact ? (B.air ? d / 1.6 : d / Math.max(0.01, B.speed() * dt)) : 1) / d; W.x = dx * m; W.z = dz * m; W.jump = false; return d; }
  function fly(me, to) { const p = me.pos, dx = to.x - p.x, dz = to.z - p.z, d = hyp(dx, dz), m = d > 0.05 ? L.pace(d, to.y - p.y, me.vy, B.speed()) / d : 0; W.x = dx * m; W.z = dz * m; W.jump = false; return W; }

  function follow(j, me, dt) {
    const p = me.pos, G = j.goal;
    if (!j.list) {
      if (!j.find) { if (!me.ground && !me.swim) { if ((j.wait += dt) > 5) end({ miss: 'The character has no ground under it.' }); else if (j.hop) return fly(me, j.hop); return null; } j.wait = 0; j.find = search(B.walk(), B, p, j.todo[0], j.bad, j.deep); }
      const r = j.find.step(SLICE); if (!r) return null; A.seen = r.seen; j.find = null;
      if (!r.whole) { if (B.fall && !j.deep) { j.deep = B.fall; plan(); return null; } if (j.todo.length > 1) { j.lost = true; plan(); return null; } end({ miss: `There is no way to walk to ${G.to} from here.` }); return null; } j.todo.shift();
      j.list = r.list; j.k = Math.min(1, r.list.length - 1); j.far = Math.max(j.far, r.far); j.look = null; j.went = 0; if (!j.limit) j.limit = 25 + r.far / B.speed() * 4; else j.limit += 15;
    }
    if (j.t > j.limit) { end({ miss: `The walk to ${G.to} took too long.` }); return null; }
    if (j.todo.length) {
      if (!j.ahead) j.ahead = search(B.walk(), B, j.list[j.list.length - 1], j.todo[0], j.bad); const r = j.ahead.step(SLICE); if (r) { j.ahead = null; A.seen += r.seen; if (!r.whole) { j.lost = true; plan(); return null; } j.todo.shift(); j.list.push(...r.list.slice(1)); j.limit += r.far / B.speed() * 4; }
      if (j.k >= j.list.length) { j.slack = 0; return null; }
    }
    const l = j.list, n = l.length - 1;
    // In the middle of a jump (or a fall): to where it comes down
    if (j.hop) {
      if (!me.ground && !me.swim) { j.air = true; return fly(me, j.hop); }
      if (j.air) { const ok = near2(p, j.hop) < 1.9 && Math.abs(p.y - j.hop.y) < 1.5; j.hop = null; j.air = false; if (!ok) { miss(j); return null; } j.k++; j.slack = 0; j.close = 1e9; j.look = null; if (j.k > n) return j.todo.length ? null : arrive(j, me, dt); }
      else if ((j.slack += dt) > 1) { miss(j); return null; } else { fly(me, j.hop); W.jump = true; return W; }
    }
    // As far ahead as it can walk straight, so it doesn't follow the grid's corners
    if (!me.swim && me.ground) for (let c = 0; c < 2 && j.k < n && l[j.k].kind === 'walk' && l[j.k + 1].kind === 'walk'; c++) {
      if (j.look && j.look.k === j.k && near2(j.look, p) < 0.8) break; const q = l[j.k + 1];
      if (near2(p, q) < 34 && clear(p, q)) { j.k++; j.close = 1e9; j.look = null; } else { j.look = { k: j.k, x: p.x, z: p.z }; break; }
    }
    const q = l[j.k], tight = j.k < n && l[j.k + 1].kind === 'jump', d = near2(p, q), step = B.speed() * dt;
    if (q.kind === 'jump') {   // it stands where the jump starts
      const from = l[j.k - 1], off = near2(p, from), ready = me.ground && off < 0.9 && (off < 0.22 || L.leap(p, q)) && (!B.air || me.run < 7 || off < 0.22); if (ready) { j.hop = q; j.air = false; j.slack = 0; fly(me, q); W.jump = true; return W; }
      steer(p, from.x, from.z, dt, true); return slow(j, me, off, dt);
    }
    if (d < (tight ? 0.5 : j.k === n ? 0.6 : Math.max(0.75, step * 0.8)) && Math.abs(p.y - q.y) < (q.wet ? 6 : 2.6)) { j.slack = 0; j.close = 1e9; j.look = null; if (j.k >= n && !j.todo.length) return arrive(j, me, dt); j.k++; if (j.k > n) return null; return follow1(j, me, dt); }
    if (me.ground && Math.abs(p.y - q.y) > 5 && q.kind === 'walk' && d < 6 || d > 44) { miss(j); return null; }   // (it fell, or something pushed it away)
    steer(p, q.x, q.z, dt, tight || j.k === n); if (!me.ground && !me.swim && q.kind === 'drop') fly(me, q); const w = slow(j, me, d, dt); if (w && B.bank && q.kind === 'climb') w.jump = true; return w;
  }
  const follow1 = (j, me, dt) => { steer(me.pos, j.list[j.k].x, j.list[j.k].z, dt, false); return W; };
  const clear = (p, q) => { const y = L.stroll(p.x, p.y, p.z, q.x, q.z, B.R + WIDE * 0.7, true); if (!(Math.abs(y - q.y) < 1)) return false; if (B.cost) for (let i = 1, n = Math.ceil(near2(p, q) / 2); i <= n; i++) if (B.cost(p.x + (q.x - p.x) * i / n, p.y + (q.y - p.y) * i / n, p.z + (q.z - p.z) * i / n) > 1) return false; return true; };
  // No step closer for a while: first a jump, then another way around
  function slow(j, me, d, dt) { if (d < j.close - 0.35) { j.close = d; j.slack = 0; } else j.slack += dt; if (j.slack > 1.9) { miss(j); return null; } if (j.slack > 0.8 && j.slack < 0.95 && me.ground) W.jump = true; return W; }
  function miss(j) { const q = j.list && j.list[j.k]; if (q) for (const [a, b] of [[0, 0], ...DIRS]) { const k = near1(q.x + a * C, q.z + b * C); j.bad.set(k, (j.bad.get(k) || 0) + (a || b ? 8 : 30)); } if (j.plans > 7) { end({ miss: `Something is in the way to ${j.goal.to}.` }); return; } plan(); }
  // The last steps, from the grid to the place itself
  function arrive(j, me, dt) {
    const p = me.pos, G = j.goal, d = near2(p, G); if (G.through) { j.slack += dt; if (j.slack > (B.off({}) ? 60 : 4)) { end({ miss: `Nothing happened at ${G.to}.` }); return null; } steer(p, G.x, G.z, dt, false); if (d < 0.5) W.x = W.z = 0; return W; }
    if (d > 0.5 && d < 3 && !G.up && (j.went += dt) < 1.2 && Math.abs(L.stroll(p.x, p.y, p.z, G.x, G.z) - G.y) < 2) { steer(p, G.x, G.z, dt, true); j.k = j.list.length - 1; j.list[j.k] = { ...j.list[j.k], x: G.x, z: G.z, y: G.y, kind: 'walk' }; return W; }
    if (j.course) { j.stage = 1; j.list = null; return null; }
    end({ ok: G.says }); return null;
  }

  // ---------------- a course of jumps ----------------
  // course: { isles: [{ x, y, z, w, ry }] in their order, top: { x, y, z, w }, end: { x, y, z }, done(), says, tries }. Each jump is tried out before
  // it's made, from several spots of the island it stands on. After a fall it goes back to the start.
  const onto = (s, p) => Math.abs(p.y - s.y) < 0.7 && over(s.box || (s.box = { ry: s.ry || 1e-6, c: Math.cos(s.ry || 0), s: Math.sin(s.ry || 0), x: s.x, z: s.z, hx: s.w / 2, hz: s.w / 2 }), p.x, p.z, B.R);
  function* jumpOff(s, to, p) {   // where on s to jump from, and where to come down: the first that works (a little in each frame)
    const dx = to.x - s.x, dz = to.z - s.z, d = hyp(dx, dz), ux = dx / d, uz = dz / d, half = s.w / 2 - 0.35, spots = [[p.x - s.x, p.z - s.z]], lands = [[0, 0]]; for (const f of [0, 0.45, 0.8, -0.35]) for (const e of [0, 0.5, -0.5]) spots.push([ux * f * half - uz * e * half, uz * f * half + ux * e * half]);
    for (const f of [-0.3, 0.3]) lands.push([ux * f * to.w / 2, uz * f * to.w / 2], [-uz * f * to.w / 2, ux * f * to.w / 2]);
    for (const [a, b] of lands) for (const [x, z] of spots) { const from = { x: s.x + x, y: s.y, z: s.z + z }, dest = { x: to.x + a, y: to.y, z: to.z + b }; if (onto(s, from) && Math.abs(L.stroll(p.x, p.y, p.z, from.x, from.z) - s.y) < 0.05 && L.leap(from, dest)) return { from, dest }; yield; } return null;
  }
  function* start(c, p) {   // from the ground: a spot beside the first island
    const s = c.isles[0], y = c.ground.y, l = []; for (const far of [s.w / 2 + 1.6, s.w / 2 + 2.4, s.w / 2 + 3.4]) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, from = { x: s.x + Math.cos(a) * far, y, z: s.z + Math.sin(a) * far }; if (Math.abs(B.walk().floor(from.x, y + 0.5, from.z, B.R) - y) < 0.1 && L.free(from.x, y, from.z)) l.push(from); }
    l.sort((a, b) => near2(a, p) - near2(b, p)); for (const from of l) { if (L.leap(from, s)) return { from, dest: s }; yield; } return null;
  }
  const pick = (j, make) => { const until = performance.now() + SLICE; if (!j.seek) j.seek = make(); for (;;) { const r = j.seek.next(); if (r.done) { j.seek = null; return r.value; } if (performance.now() > until) return undefined; } };
  function play(j, me, dt) {
    const c = j.course, p = me.pos, all = c.isles.length; if (c.done()) { end({ ok: c.says }); return null; }
    if (j.hop) { if (!me.ground && !me.swim) { j.air = true; return fly(me, j.hop); } if (j.air) { j.hop = null; j.air = false; j.go = null; j.rest = 0.05; } else { if ((j.slack += dt) > 1) { j.hop = null; j.slack = 0; } fly(me, j.hop || p); W.jump = true; return W; } }
    if (!me.ground) { W.x = W.z = 0; W.jump = false; return W; } if ((j.rest = (j.rest || 0) - dt) > 0) return null;
    let at = -1; for (let i = 0; i < all; i++) if (onto(c.isles[i], p)) at = i; if (Math.abs(p.y - c.top.y) < 0.8 && near2(p, c.top) < c.top.w / 2 + 1) at = all;
    if (at === all) { const d = near2(p, c.end); if (d < 1) { if ((j.slack += dt) > 1.5) end({ ok: c.says }); return null; } steer(p, c.end.x, c.end.z, dt, true); return W; }
    if (at < 0) {   // on the ground: the first time, or after a fall
      if (j.was >= 0 && ++j.falls >= (c.tries || 5)) { end({ miss: `The character fell off ${j.falls} times.` }); return null; } j.was = -1;
      const go = j.go || (near2(p, c.isles[0]) < 30 && Math.abs(p.y - c.ground.y) < 1 ? pick(j, () => start(c, p)) : null); if (go === undefined) return null; if (!go) { back(j, c.ground); return null; }
      if (near2(p, go.from) > 4 || Math.abs(L.stroll(p.x, p.y, p.z, go.from.x, go.from.z) - go.from.y) > 0.5 || !(L.stroll(p.x, p.y, p.z, go.from.x, go.from.z) < 1e9)) { back(j, go.from); return null; } j.go = go;
    } else { j.was = at; if (!j.go) { const go = pick(j, () => jumpOff(c.isles[at], at + 1 < all ? c.isles[at + 1] : { ...c.top, w: Math.min(6, c.top.w) }, { ...p })); if (go === undefined) return null; j.go = go; } if (!j.go) { end({ miss: 'The next jump is too far.' }); return null; } }
    const d = steer(p, j.go.from.x, j.go.from.z, dt, true); j.slack += dt; if (j.slack > 3) { j.slack = 0; j.go = null; return null; }
    if (d < 0.3 && (!B.air || me.run < 6)) { j.hop = j.go.dest; j.air = false; j.slack = 0; fly(me, j.hop); W.jump = true; } return W;
  }
  function back(j, to) { j.stage = 0; j.seek = null; j.goal = { ...j.goal, x: to.x, y: to.y, z: to.z, near: 1.5, reach: 3 }; j.go = null; j.plans = Math.min(j.plans, 2); plan(); j.limit = j.t + 60; }
  return A;
}

// The body of the games that have Slapfall's legs (slapfall/player.js). get: the game's own G, o: { RUN, JUMP, GRAVITY, R, H, STEP } and what is different
export function runner(get, o) {
  const me = {};
  return { air: 7, gravity: () => o.GRAVITY, speed: () => o.RUN, walk: () => get().run.walk, me: () => { const p = get().run; me.pos = p.pos; me.ground = p.ground; me.vy = p.vel.y; me.run = hyp(p.vel.x, p.vel.z); me.swim = !!get().swims; return me; },
    keys: () => { const { keys: k, joy: j, press } = get(); return !!(press || k.w || k.a || k.s || k.d || k[' '] || j.x || j.y); }, ...o };
}

// ---------------- window.FxGame ----------------
// g: { name, list(), now(), use(), ready(), plays() }. list(): { id, name, to ('the Jester', for sentences), words, about, pos, near, reach, course, through, leaves },
// every place somebody could walk to right now. Secrets are never in it, and nothing another player wrote or is called.
// leaves: somebody who can be gone by the time you get there. plays(): whether a course may be played for this person (it pays, so only for the Owner);
// without it the walk ends at its start. ready(): a sentence when the game can't be played right now. Gives back what takes it away again.
export function offerGame(auto, g) {
  const far = p => { const q = g.at(); return Math.round(hyp(p.pos.x - q.x, p.pos.y - q.y, p.pos.z - q.z)); };
  const F = {
    name: g.name, now: () => g.now(), busy: () => auto.on, stop: () => auto.stop(),
    places: () => g.list().map(p => ({ id: p.id, name: p.name, words: p.words || '', about: p.about || '', far: far(p), ...(p.course ? { course: true } : {}) })),
    async go(id, { play = false } = {}) {
      const no = g.ready(); if (no) return { miss: no }; const p = g.list().find(x => x.id === id); if (!p) return { miss: 'There is no such place here right now.' }; if (g.go) g.go(p.pos);
      const to = p.to || p.name, says = p.through ? `Walked into ${to}` : `Walked to ${to}`, q = { x: p.pos.x, y: p.pos.y, z: p.pos.z, to, says, near: p.near || 1.5, reach: p.reach || 4, up: p.up, through: !!p.through };
      const r = await auto.to(q, play && p.course && g.plays && g.plays() ? p.course() : null);
      return r.ok && p.leaves && !g.list().some(x => x.id === id) ? { miss: `${p.name} is gone.` } : r;   // (somebody who comes and goes)
    },
    async use() { const no = g.ready(); if (no) return { miss: no }; return g.use() || { miss: 'There is nothing to use here.' }; },
  };
  window.FxGame = F; return () => { auto.stop('The game was closed.'); if (window.FxGame === F) delete window.FxGame; };
}
