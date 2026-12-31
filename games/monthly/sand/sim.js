// Sand Kingdom: what happens on the beach. Castle, water, crabs, machines and the people. No drawing in here: view.js shows it, and the tests play it without a picture.
import * as R from './rules.js';
import { C, N, at, cx, cz, ci, cj, inside, cellOf, SHORES, landings, blocked } from './shore.js';
const { min, max, abs, hypot, floor, round, random, sin, cos, atan2, PI, ceil } = Math, NB = [[1, 0], [-1, 0], [0, 1], [0, -1]], NB8 = [...NB, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KINDS = Object.keys(R.PIECES), ARMS = Object.keys(R.MACHINES), ALLK = [...KINDS, ...ARMS], OPEN = new Set(['fence', 'lantern', 'flag', 'garden', 'wheel', ...ARMS]);   // (OPEN: water runs through)
export const STEP = 0.8, DEEP = 4;   // one dig, and how many of them
export const isArm = k => !!R.MACHINES[k], specOf = k => R.PIECES[k] || R.MACHINES[k];
export const LOOT = { shell: 2, wood: 2, stone: 1, glass: 1 };

export function createSim({ b, up = () => 0, on = {}, held = () => 0, rnd = random }) {
  const SH = SHORES[b], H0 = new Float32Array(N * N), H = new Float32Array(N * N), D = new Int8Array(N * N), sea = new Uint8Array(N * N), W = new Float32Array(N * N).fill(-99), W1 = new Float32Array(N * N), E = new Float32Array(N * N), E1 = new Float32Array(N * N), dist = new Float64Array(N * N), keepAt = new Uint8Array(N * N), no = blocked(b);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = at(i, j); H0[c] = H[c] = SH.height(cx(i), cz(j)); sea[c] = H0[c] < -0.5 ? 1 : 0; } const land = landings(b, H0), hook = (n, ...a) => { if (on[n]) on[n](...a); };
  const ki = ci(SH.keep[0]), kj = cj(SH.keep[1]), KX = cx(ki), KZ = cz(kj); for (let a = -1; a < 2; a++) for (let q = -1; q < 2; q++) keepAt[at(ki + a, kj + q)] = 1;
  const S = {
    b, P: new Map(), stock: R.START(b), keep: { l: 0, hp: 700, max: 700, x: KX, z: KZ, i: ki, j: kj }, day: 1, lost: [], loot: [], folk: [], foes: [], shots: [], run: null, level: 0, surge: 0, me: { x: 0, z: 0, y: 0, hp: 100, down: 0, safe: false }, buried: null, joy: 0, clock: 0,
    H, H0, D, W, E, sea, keepAt, no, dist, land, hard: 1, noFoes: false, calm: 0, slowAll: 1,
  };
  let flowT = 0, waterT = 0, dirty = true, uid = 1;
  const walls = () => R.WALLS(up('wall')), joyOf = () => { let j = 0; const seen = {}; for (const p of S.P.values()) { const q = R.PIECES[p.k]; if (q && q.joy) { seen[p.k] = (seen[p.k] || 0) + 1; j += q.joy * (seen[p.k] > 6 ? 0.3 : 1); } } return round(j); };
  const maxOf = p => { const q = specOf(p.k), base = isArm(p.k) ? 70 : p.l && q.up ? q.up[p.l - 1][1] : q.hp; return round(base * walls()); }, waterOf = p => (isArm(p.k) ? 0.8 : p.l && R.PIECES[p.k].up ? R.PIECES[p.k].up[p.l - 1][2] : R.PIECES[p.k].water), clawOf = p => (isArm(p.k) ? 1 : R.PIECES[p.k].claw), thorn = p => (p.l && R.PIECES[p.k] && R.PIECES[p.k].up ? R.PIECES[p.k].up[p.l - 1][3] : 0);
  const keepMax = l => round(R.KEEP[l].hp * (1 + up('keep') * 0.15)), carry = () => R.CARRY(up('bucket'));
  const arms = () => { let n = 0; for (const p of S.P.values()) if (isArm(p.k) || p.m) n++; return n; }, folkMost = () => R.KEEP[S.keep.l].folk, count = k => { let n = 0; for (const p of S.P.values()) if (p.k === k) n++; return n; };
  const can = cost => { for (const i in cost) if ((S.stock[i] || 0) < cost[i]) return false; return true; }, pay = (cost, s = -1, f = 1) => { for (const i in cost) S.stock[i] = max(0, min(max(carry(), S.stock[i]), (S.stock[i] || 0) + floor(cost[i] * f) * s)); hook('stock'); };
  const gain = (k, n) => { const was = S.stock[k], m = max(was, carry()); S.stock[k] = min(m, was + n); hook('stock', k, S.stock[k] - was); return S.stock[k] - was; };
  // ---------------- building ----------------
  // why something can't stand on cell c, or '' when it can
  function why(k, c) {
    if (c < 0) return 'That is too far out.'; const q = specOf(k), p = S.P.get(c); if (!q) return ' '; if (held() < q.at) return `After ${q.at} held evenings.`; if (keepAt[c]) return 'The keep stands here.'; if (no[c]) return 'Something big stands here already.';
    if (isArm(k)) { if (p && p.k === 'tower' && !p.m) { if (q.puddle) return 'This one has to stand on the sand.'; } else if (p) return 'Something stands here already.'; if (arms() >= R.KEEP[S.keep.l].arms) return `${R.KEEP[S.keep.l].name}: ${R.KEEP[S.keep.l].arms} machines at the most.`; } else if (p) return 'Something stands here already.';
    if (k === 'cottage' && count('cottage') >= folkMost()) return `${R.KEEP[S.keep.l].name}: ${folkMost()} ${folkMost() === 1 ? 'cottage' : 'cottages'} at the most.`; if (k === 'kitchen' && count(k) >= 1) return 'One is enough.'; if (k === 'store' && count(k) >= 2) return 'Two are enough.';
    if (H[c] < (k === 'fence' || k === 'shell' ? -3 : -1.2)) return 'Too deep in the water.'; if (S.foes.some(f => !f.air && hypot(f.x - cx(c % N), f.z - cz(floor(c / N))) < f.r + 3.4)) return 'Something stands in the way.'; if (!can(q.cost)) return 'cost'; return '';
  }
  const add = (k, c, o = {}) => { const p = { k, c, l: o.l || 0, dir: o.dir || 0, x: cx(c % N), z: cz(floor(c / N)), m: o.m ? arm(o.m[0], o.m[1]) : null, wet: 0, hurt: 0 }; if (isArm(k)) p.self = arm(k, p.l); p.max = maxOf(p); p.hp = p.max * (o.hp ?? 1); S.P.set(c, p); dirty = true; S.joy = joyOf(); if (k === 'cottage') S.folk.push({ home: c, x: p.x, z: p.z, y: 0, job: null, t: rnd() * 2, wait: 1, ry: 0, look: floor(rnd() * 1000) }); return p; };
  const arm = (k, l = 0) => ({ k, l, t: rnd() * 0.6, aim: 0, up: 0.3, stun: 0, heat: 0, on: null, kick: 0, n: 0 });
  function place(k, c, dir = 0) {
    const w = why(k, c); if (w) return w; const p = S.P.get(c); pay(specOf(k).cost); if (p) { p.m = arm(k); dirty = true; hook('built', p, true); } else hook('built', add(k, c, { dir }), false); S.lost = S.lost.filter(q => q[0] !== c || isArm(k)); return '';
  }
  // the next level of what stands on c: { p, what: 'm' or 'l', name, cost, at }
  function next(c, want) {
    const p = S.P.get(c); if (!p) return null; const m = p.m || p.self; if (m && want !== 'l' && m.l < 2) return { p, what: 'm', name: `${R.MACHINES[m.k].name}, level ${m.l + 2}`, cost: R.BETTER.cost(m.k)[m.l], at: R.BETTER.at[m.l] };
    const q = R.PIECES[p.k]; if (q && q.up && p.l < q.up.length && want !== 'm') return { p, what: 'l', name: q.names[p.l + 1], cost: q.up[p.l][0], at: [3, 12][p.l] }; return null;
  }
  function improve(c, want) { const n = next(c, want); if (!n) return 'There is nothing to improve here.'; if (held() < n.at) return `After ${n.at} held evenings.`; if (!can(n.cost)) return 'cost'; pay(n.cost); if (n.what === 'm') (n.p.m || n.p.self).l++; else { const f = n.p.hp / n.p.max; n.p.l++; n.p.max = maxOf(n.p); n.p.hp = n.p.max * max(f, 0.5); } dirty = true; hook('better', n.p); return ''; }
  function drop(p, silent) { S.P.delete(p.c); dirty = true; S.joy = joyOf(); if (p.k === 'cottage') S.folk = S.folk.filter(f => f.home !== p.c); if (!silent) hook('gone', p); }
  function away(c) {   // takes down what stands there. Half of it comes back
    const p = S.P.get(c); if (!p) return 'Nothing stands here.'; if (p.m) { pay(R.MACHINES[p.m.k].cost, 1, 0.5); p.m = null; dirty = true; hook('built', p, true); return ''; } pay(specOf(p.k).cost, 1, 0.5); if (p.l && R.PIECES[p.k] && R.PIECES[p.k].up) pay(R.PIECES[p.k].up[p.l - 1][0], 1, 0.5); drop(p); return '';
  }
  const crown = () => { const n = R.KEEP[S.keep.l + 1]; if (!n) return 'This is the biggest one.'; if (held() < n.at) return `After ${n.at} held evenings.`; if (!can(n.cost)) return 'cost'; pay(n.cost); S.keep.l++; S.keep.max = keepMax(S.keep.l); S.keep.hp = S.keep.max; hook('keep', true); return ''; };
  const digAt = c => { D[c] = max(-DEEP, min(DEEP, D[c])); H[c] = H0[c] + D[c] * STEP; dirty = true; hook('ground', c); };
  function dig(c) { if (c < 0) return 'That is too far out.'; if (S.P.has(c) || keepAt[c] || no[c]) return 'Something stands here.'; if (H0[c] < -3) return 'Too deep in the water.'; if (D[c] <= -DEEP) return 'This is as deep as it goes.'; D[c]--; digAt(c); return gain('sand', D[c] < 0 ? R.DIG(up('spade')) : R.HEAP) ? '' : 'full'; }
  function fill(c) { if (c < 0) return 'That is too far out.'; if (S.P.has(c) || keepAt[c] || no[c]) return 'Something stands here.'; if (D[c] >= DEEP) return 'This is as high as it gets.'; const n = D[c] < 0 ? R.DIG(up('spade')) : R.HEAP; if (S.stock.sand < n) return 'cost'; S.stock.sand -= n; D[c]++; digAt(c); hook('stock'); return ''; }
  function mend(c) { const p = S.P.get(c), k = keepAt[c] ? S.keep : null, q = k || p; if (!q) return 'Nothing stands here.'; if (q.hp >= q.max - 0.5) return 'This is whole.'; if (S.stock.sand < 2) return 'cost'; S.stock.sand -= 2; q.hp = min(q.max, q.hp + 45 * walls()); hook('stock'); hook('mended', q); return ''; }
  // everything the water took last time, as far as it can be paid
  function again() { let n = 0; const left = []; for (const [c, k, l, m, ml, dir] of S.lost) { const t0 = S.P.get(c); if (isArm(k) && t0 && R.PIECES[t0.k] && !t0.m) { if (!can(specOf(k).cost) || arms() >= R.KEEP[S.keep.l].arms) left.push([c, k, 0]); else { pay(specOf(k).cost); t0.m = arm(k, 0); n++; hook('built', t0, true); } continue; } if (t0 || keepAt[c]) continue; const cost = { ...specOf(k).cost }; if (l && R.PIECES[k].up) for (let q = 0; q < l; q++) { const u = R.PIECES[k].up[q][0]; for (const i in u) cost[i] = (cost[i] || 0) + u[i]; } if (!can(cost) || (isArm(k) && arms() >= R.KEEP[S.keep.l].arms) || (k === 'cottage' && count(k) >= folkMost())) { left.push([c, k, l, m, ml, dir]); continue; } pay(cost); const p = add(k, c, { l, dir }); n++; if (m && can(R.MACHINES[m].cost) && arms() < R.KEEP[S.keep.l].arms) { pay(R.MACHINES[m].cost); p.m = arm(m, 0); } else if (m) left.push([c, m, 0]); hook('built', p, false); } S.lost = left; return n; }

  // ---------------- water ----------------
  const stops = c => { const p = S.P.get(c); return keepAt[c] === 1 || (!!p && !OPEN.has(p.k)); };
  function water(dt) {
    const L = S.level; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = at(i, j); if (sea[c]) { W1[c] = max(L, H[c] - 0.5); E1[c] = S.surge; continue; } if (stops(c)) { W1[c] = -99; E1[c] = 0; continue; }
      let m = -99, e = 0, rim = 99; for (const [a, q] of NB) { const x = i + a, z = j + q; if (!inside(x, z)) { rim = min(rim, 99); continue; } const n = at(x, z), s = stops(n); if (!s && W[n] > H[n] + 0.03) { if (W[n] > m) m = W[n]; if (E[n] > e) e = E[n]; } rim = min(rim, s ? 99 : max(H[n], W[n])); }
      m -= 0.05; let w = W[c]; if (m > H[c] + 0.05 && m > w) w = min(m, max(w, H[c]) + dt * 7); else if (w > H[c]) w = max(max(m, -99), w - dt * (w > rim ? 1.5 : 0.02)); if (w <= H[c] + 0.02 && m < H[c]) w = -99; W1[c] = w; const deep = D[c] < -1 ? 0.62 : 0.95; E1[c] = w > H[c] ? max(E[c] - dt * 0.6, min(e * deep, S.surge * 1.2)) * min(1, (w - H[c]) * 2.5) : 0;
    } W.set(W1); E.set(E1);
  }
  const wetAt = (c, base) => { const i = c % N, j = floor(c / N); let w = 0; for (const [a, q] of NB) { const x = i + a, z = j + q; if (!inside(x, z)) continue; const n = at(x, z); if (W[n] > H[n]) w = max(w, E[n] * max(0, min(2.6, W[n] - base + 0.35))); } return w; };
  function washing(dt) {
    const gone = []; for (const p of S.P.values()) { const e = OPEN.has(p.k) ? (W[p.c] > H[p.c] ? E[p.c] * min(2.6, W[p.c] - H[p.c] + 0.35) : 0) : wetAt(p.c, H[p.c]); p.wet += ((e > 0.02 || W[p.c] > H[p.c] ? 1 : 0) - p.wet) * min(1, dt * (e > 0.02 ? 2 : 0.12)); if (e > 0.05 && S.run) { p.hp -= e * 13 * waterOf(p) * dt; if (p.hp <= 0) gone.push(p); } } for (const p of gone) fall(p, 'water');
    let k = 0; for (let a = -1; a < 2; a++) for (const [x, z] of [[ki + a, kj - 1], [ki + a, kj + 1], [ki - 1, kj + a], [ki + 1, kj + a]]) k = max(k, wetAt(at(x, z), H[at(ki, kj)])); if (k > 0.05 && S.run) hitKeep(k * 14 * dt, 'water');
  }
  function fall(p, by) { S.lost = S.lost.filter(q => q[0] !== p.c); S.lost.push([p.c, p.k, isArm(p.k) ? 0 : p.l, p.m ? p.m.k : null, p.m ? p.m.l : 0, p.dir]); drop(p, true); hook('gone', p, by); }
  function harm(p, n, from) { if (p === S.keep) { hitKeep(n, 'claw'); return; } p.hp -= n * clawOf(p) * (p.l ? 0.86 : 1); p.hurt = 1; const th = thorn(p); if (th && from) hurt(from, th, { pierce: 1 }); if (p.hp <= 0) fall(p, 'claw'); else hook('harm', p); }
  function hitKeep(n, by) { const k = S.keep; if (S.me.safe || k.hp <= 0) return; k.hp -= n; if (S.run) { if (n > 0.01) S.run.hit = true; } hook('keepHit', n, by); if (k.hp <= 0) { k.hp = 0; end(false); } }

  // ---------------- the way to the keep ----------------
  const heap = []; const put = (d, c) => { let i = heap.length; heap.push([d, c]); while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[i][0] <= heap[k][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return t; };
  function flow() {
    dirty = false; dist.fill(1e6); heap.length = 0; for (let a = -1; a < 2; a++) for (let q = -1; q < 2; q++) { const c = at(ki + a, kj + q); dist[c] = 0; put(0, c); }
    while (heap.length) { const [d, c] = pop(); if (d > dist[c]) continue; const i = c % N, j = floor(c / N); for (const [a, q] of NB8) { const x = i + a, z = j + q; if (!inside(x, z)) continue; const n = at(x, z); if (no[n]) continue; if (a && q && (S.P.has(at(i + a, j)) || S.P.has(at(i, j + q)))) continue; const p = S.P.get(n), v = d + (a && q ? 1.414 : 1) * (1 + (D[n] < -1 ? 0.9 : 0) + max(0, H[c] - H[n] - 1.5) * 0.5) + (p ? 3 + min(16, p.hp * clawOf(p) / 26) : 0); if (v < dist[n] - 1e-4) { dist[n] = v; put(v, n); } } }
  }
  // ---------------- what comes ----------------
  function spawn(k, x, z, o = {}) { const q = R.FOES[k], h = q.boss ? (S.run && S.run.d > R.DAYS ? S.hard / 1.6 : 1) : S.hard, f = { id: uid++, k, x, z, y: 0, vx: 0, vz: 0, ry: atan2(KX - x, KZ - z), r: q.r, max: q.hp * h, hp: q.hp * h, air: !!q.air, h: q.air ? (q.boss ? 13 : k === 'jelly' ? 6 : 9) : 0, t: rnd() * 0.8, slow: 0, slowT: 0, hit: 0, go: 0, bite: 0, off: (rnd() - 0.5) * 2.4, aim: null, st: 0, rise: 1, sleep: 0, ph: rnd() * 6, ...o }; S.foes.push(f); hook('spawn', f); return f; }
  function hurt(f, n, o = {}) {
    if (f.hp <= 0) return; const q = R.FOES[f.k]; let d = o.pierce ? n : max(n * 0.25, n - (q.arm || 0)); if (f.hide > 0) d *= 0.12; f.hp -= d; f.hit = 1; if (o.slow && !q.boss) { f.slow = max(f.slow, o.slow); f.slowT = o.wait || 0.8; } else if (o.slow) { f.slow = max(f.slow, o.slow * 0.3); f.slowT = 0.8; } if (o.kx && !q.boss) { f.x += o.kx / f.r; f.z += o.kz / f.r; } hook('hurt', f, d, o); if (f.hp <= 0) die(f, o);
  }
  function die(f, o = {}) { f.hp = 0; f.gone = true; const r = rnd(); if (!o.quiet && S.run) { S.run.n++; const q = R.FOES[f.k]; if (q.boss) { gain('shell', 30); gain('stone', 16); gain('glass', 10); gain('wood', 20); } else { const c = q.c; if (r < 0.1 + c * 0.05) gain(['shell', 'wood', 'shell', 'stone'][floor(rnd() * 4)], 1 + (c > 10 ? 4 : 0)); if (rnd() < c * 0.012) gain('glass', 1); } } hook('die', f, o); if (R.FOES[f.k].boom && !o.calm) blast(f); }
  function blast(f) { const q = R.FOES[f.k]; hook('boom', f); for (const p of [...S.P.values()]) { const d = hypot(p.x - f.x, p.z - f.z); if (d < q.boom) harm(p, q.dmg * S.hard ** 0.5 * (1 - d / q.boom * 0.6)); } if (hypot(KX - f.x, KZ - f.z) < q.boom + 6) hitKeep(q.dmg * 0.8, 'claw'); if (hypot(S.me.x - f.x, S.me.z - f.z) < q.boom) ouch(22, f); }
  function ouch(n, f) { const m = S.me; if (m.safe || m.down > 0) return; m.hp -= n; m.at = S.clock; if (m.hp <= 0) { m.hp = 0; m.down = 5; } hook('ouch', n, f); }
  const pieceNear = (x, z, r, f = () => true) => { let best = null, bd = r; for (const p of S.P.values()) { if (!f(p)) continue; const d = hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; };
  function foe(f, dt) {
    const q = R.FOES[f.k]; f.hit = max(0, f.hit - dt * 4); f.bite = max(0, f.bite - dt * 2.4); f.t -= dt; f.st += dt; if (f.hide > 0) f.hide -= dt; if (f.sleep > 0) { f.sleep -= dt; f.go *= 0.8; return; } if (f.slowT > 0) f.slowT -= dt; else f.slow = 0; if (f.rise > 0) f.rise = max(0, f.rise - dt * 0.9);
    if (S.calm > 0) { f.go *= 0.9; return; } let v = q.v * (1 - f.slow) * S.slowAll, tx, tz, hitting = null; const c = cellOf(f.x, f.z), dMe = S.me.down > 0 || S.me.away ? 99 : hypot(S.me.x - f.x, S.me.z - f.z);
    if (q.heal && f.t <= 0) { f.t = 0.5; let n = 0; for (const o of S.foes) if (o !== f && o.hp < o.max && hypot(o.x - f.x, o.z - f.z) < 15) { o.hp = min(o.max, o.hp + q.heal * 0.5 * S.hard); n++; } if (n) hook('heal', f); }
    if (q.boss) boss(f, q, dt);
    if (f.air) {
      if (f.aim && (f.aim.dead || (f.aim !== S.keep && S.P.get(f.aim.c) !== f.aim))) f.aim = null; if (!f.aim) f.aim = pieceNear(f.x, f.z, 400, p => p.m || isArm(p.k)) || S.keep; if (f.aim === S.keep || rnd() < 0) f.aim = f.aim; tx = f.aim.x; tz = f.aim.z; const d = hypot(tx - f.x, tz - f.z), near = f.aim === S.keep ? 7 : 2.5;
      if (d < near + 1) { v = 0; f.low = min(1, (f.low || 0) + dt * 2); if (f.t <= 0 && f.low > 0.7) { f.t = q.stun ? 2.6 : 1; f.bite = 1; const m = f.aim.m || f.aim.self; if (m) m.stun = max(m.stun, q.stun || 1.2); harm(f.aim, q.dmg * S.hard ** 0.6 * (f.aim === S.keep ? 1.2 : 1), f); hook('bite', f, f.aim); } } else f.low = max(0, (f.low || 0) - dt * 2);
    } else {
      if (c < 0) { tx = KX; tz = KZ; } else {
        const i = c % N, j = floor(c / N); let best = 1e9, bi = i, bj = j; if (dist[c] === 0) hitting = S.keep; else for (const [a, w] of NB8) { const x = i + a, z = j + w; if (!inside(x, z)) continue; if (a && w && (S.P.has(at(i + a, j)) || S.P.has(at(i, j + w)))) continue; const n = at(x, z), dd = dist[n]; if (dd < best) { best = dd; bi = x; bj = z; } }
        const n = at(bi, bj); tx = cx(bi) + f.off * 0.6; tz = cz(bj) + f.off * 0.6; const p = keepAt[n] ? S.keep : S.P.get(n); if (p) { const gx = max(0, abs(p.x - f.x) - (p === S.keep ? 7.5 : 2.5)), gz = max(0, abs(p.z - f.z) - (p === S.keep ? 7.5 : 2.5)); if (hypot(gx, gz) < min(f.r, 3) + 0.5) hitting = p; else { tx = p.x; tz = p.z; } }
        if (D[c] < -1) v *= 0.55;
      }
      if (hitting) { v = 0; tx = hitting.x; tz = hitting.z; if (q.boom) { die(f); return; } if (f.t <= 0) { const cd = f.k === 'hopper' ? 0.6 : q.boss ? 1.4 : 0.9; f.t = cd; f.bite = 1; harm(hitting, q.dmg * cd * S.hard ** 0.6, f); hook('bite', f, hitting); } }
      else if (dMe < f.r + 2.6 && f.t <= 0 && !q.boom) { f.t = 1; f.bite = 1; ouch((q.boss ? 34 : 6 + q.dmg * 0.4), f); hook('bite', f, S.me); }
    }
    const dx = tx - f.x, dz = tz - f.z, d = hypot(dx, dz) || 1, a = min(1, dt * 5); f.vx += (dx / d * v - f.vx) * a; f.vz += (dz / d * v - f.vz) * a; f.x += f.vx * dt; f.z += f.vz * dt; const sp = hypot(f.vx, f.vz); f.go += (min(1, sp / q.v) - f.go) * min(1, dt * 6); const w = atan2(dx, dz); let t = w - f.ry; t = atan2(sin(t), cos(t)); f.ry += t * min(1, dt * 5);
  }
  function apart(dt) { const l = S.foes; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], q = l[j]; if (a.air !== q.air) continue; const dx = q.x - a.x, dz = q.z - a.z, r = (a.r + q.r) * 0.85; if (abs(dx) > r || abs(dz) > r) continue; const d = hypot(dx, dz); if (d >= r) continue; const k = (r - d) / (d || 1) * min(1, dt * 6) * 0.5, m = a.r / (a.r + q.r), ux = d ? dx : 0.1, uz = d ? dz : 0.1; a.x -= ux * k * (1 - m) * 2; a.z -= uz * k * (1 - m) * 2; q.x += ux * k * m * 2; q.z += uz * k * m * 2; } }
  function boss(f, q, dt) {
    f.b = (f.b ?? 6) - dt; const part = f.hp / f.max;
    if (f.k === 'tin') { const s = part < 0.25 ? 3 : part < 0.5 ? 2 : part < 0.75 ? 1 : 0; if (s > (f.stage || 0)) { f.stage = s; f.hide = 5; f.sleep = 0; hook('hide', f); } if (f.hide > 0) f.slow = 0.97, f.slowT = 0.1; }
    if (f.b > 0) return; f.b = 8;
    if (f.k === 'pinch' || f.k === 'tin' || f.k === 'red') { f.bite = 1; f.slam = 1; hook('slam', f); for (const p of [...S.P.values()]) { const d = hypot(p.x - f.x, p.z - f.z); if (d < 13) harm(p, q.dmg * 0.8 * (1 - d / 20)); } if (hypot(S.me.x - f.x, S.me.z - f.z) < 13) ouch(25, f); if (f.k === 'red') { f.b = 9; for (let i = 0; i < 6; i++) spawn('hopper', f.x + (rnd() - 0.5) * 9, f.z + (rnd() - 0.5) * 9, { rise: 0.6 }); } }
    if (f.k === 'eight') { f.b = 7; const l = [...S.P.values()].filter(p => hypot(p.x - f.x, p.z - f.z) < 22).sort(() => rnd() - 0.5).slice(0, 3); for (const p of l) harm(p, q.dmg * 1.1); hook('arms', f, l); if ((f.ink = !f.ink)) { hook('ink', f); for (const p of S.P.values()) { const m = p.m || p.self; if (m && hypot(p.x - f.x, p.z - f.z) < 26) m.stun = max(m.stun, 4.5); } } }
    if (f.k === 'gullking') { f.b = 9; hook('call', f); for (let i = 0; i < 2; i++) spawn('gull', f.x + (rnd() - 0.5) * 14, f.z + (rnd() - 0.5) * 14, { rise: 0 }); }
  }

  // ---------------- machines ----------------
  function machines(dt) {
    const drums = [...S.P.values()].filter(p => (p.m || p.self || {}).k === 'drum'), power = R.ARMS(up('arms'));
    for (const p of S.P.values()) {
      const m = p.m || p.self; if (!m) continue; const q = R.MACHINES[m.k], high = p.m ? 1.25 : 1, r = q.r * R.REACH[m.l] * high; m.kick = max(0, m.kick - dt * 4); if (m.stun > 0) { m.stun -= dt; m.on = null; m.heat = 0; continue; } if (q.help) { if (S.foes.length) m.n += dt; continue; }
      let fast = 1; for (const d of drums) if (hypot(d.x - p.x, d.z - p.z) < q1(d)) fast += (R.MACHINES.drum.help) * [1, 1.5, 2][(d.m || d.self).l]; fast = min(2.2, fast); m.t -= dt * fast; const dmg = q.dmg * R.HARD[m.l] * power;
      if (q.puddle) { if (m.t <= 0) { m.t = q.cd; for (const f of [...S.foes]) if (!f.air && hypot(f.x - p.x, f.z - p.z) < r) hurt(f, dmg * q.cd, { slow: q.slow, wait: 0.7, silent: 1, pierce: 1 }); } continue; }
      if (m.on && (m.on.hp <= 0 || hypot(m.on.x - p.x, m.on.z - p.z) > r + m.on.r)) m.on = null; if (!q.beam || !m.on) { let best = null, bs = 1e9; for (const f of S.foes) { if (f.rise > 0.6 || (q.low && f.air) || (q.high && !f.air)) continue; const d = hypot(f.x - p.x, f.z - p.z) - f.r; if (d > r || (q.min && d < q.min)) continue; const s = hypot(f.x - KX, f.z - KZ) + (q.slow && f.slow ? 30 : 0) + (f.hide > 0 ? 200 : 0); if (s < bs) { bs = s; best = f; } } if (best !== m.on) { m.on = best; m.heat = 0; } }
      const f = m.on; if (!f) { m.heat = max(0, m.heat - dt); continue; } const w = atan2(f.x - p.x, f.z - p.z), t = atan2(sin(w - m.aim), cos(w - m.aim)); m.aim += t * min(1, dt * 9); if (abs(t) > 0.35) continue;
      if (q.beam) { m.heat = min(1, m.heat + dt / 3.2 * fast); if (m.t <= 0) { m.t = q.cd; hurt(f, dmg * (1 + q.grow * m.heat), { silent: 1, pierce: m.heat > 0.5 }); } continue; }
      if (m.t > 0) continue; m.t = q.cd; m.kick = 1; m.n++; const d = hypot(f.x - p.x, f.z - p.z);
      if (m.k === 'pistol') { hook('fire', p, m, f, 0); hurt(f, dmg, { slow: q.slow, wait: 0.8, silent: 1 }); } else if (m.k === 'kite') { hook('fire', p, m, f, 0.28); S.shots.push({ k: 'kite', f, dmg, t: 0.28, x: f.x, z: f.z, o: { pierce: 0 } }); }
      else { const T = max(0.12, d / q.fly), lead = q.splash ? T : 0, x = f.x + f.vx * lead, z = f.z + f.vz * lead; hook('fire', p, m, f, T, x, z); S.shots.push({ k: m.k, f, dmg, t: T, x, z, splash: q.splash ? q.splash * (1 + m.l * 0.15) : 0, o: { pierce: q.pierce } }); }
    }
    for (let i = S.shots.length - 1; i >= 0; i--) { const s = S.shots[i]; s.t -= dt; if (s.t > 0) continue; S.shots.splice(i, 1); if (s.splash) { hook('land', s); for (const f of [...S.foes]) if (!f.air) { const d = hypot(f.x - s.x, f.z - s.z) - f.r; if (d < s.splash) hurt(f, s.dmg * (1 - max(0, d) / s.splash * 0.5)); } } else if (s.f.hp > 0) hurt(s.f, s.dmg, s.o); }
  }
  const q1 = d => R.MACHINES.drum.r * R.REACH[(d.m || d.self).l];
  // ---------------- the sand people ----------------
  function folk(dt) {
    const fast = R.HANDS(up('folk')) * (count('kitchen') ? 1.5 : 1); for (const f of S.folk) {
      f.wait -= dt; if (S.run && f.job && f.job.loot) f.job = null; if (f.job && ((f.job.p && (f.job.p.hp <= 0 || f.job.p.hp >= f.job.p.max || (f.job.p !== S.keep && S.P.get(f.job.p.c) !== f.job.p))) || (f.job.loot && f.job.loot.gone))) f.job = null;
      if (!f.job && f.wait <= 0) { f.wait = 0.7 + rnd() * 0.5; let best = null, bs = 1e9; const taken = new Set(S.folk.map(o => o.job && (o.job.p || o.job.loot))); for (const p of [S.keep, ...S.P.values()]) { if (p.hp >= p.max * 0.93 || taken.has(p)) continue; const s = hypot(p.x - f.x, p.z - f.z) + p.hp / p.max * 40; if (s < bs) { bs = s; best = { p, x: p.x, z: p.z }; } } if (!best && !S.run) for (const l of S.loot) { if (l.gone || taken.has(l)) continue; const s = hypot(l.x - f.x, l.z - f.z); if (s < bs) { bs = s; best = { loot: l, x: l.x, z: l.z }; } } const h = S.P.get(f.home); f.job = best || (h && hypot(h.x + 4 - f.x, h.z + 4 - f.z) > 9 ? { x: h.x + (rnd() - 0.5) * 9, z: h.z + 4 + rnd() * 3 } : null); }
      const j = f.job; f.go = 0; f.work = 0; if (!j) continue; const near = j.p ? (j.p === S.keep ? 9.6 : 3.9) : 1.2, dx = j.x - f.x, dz = j.z - f.z, d = hypot(dx, dz); f.ry += atan2(sin(atan2(dx, dz) - f.ry), cos(atan2(dx, dz) - f.ry)) * min(1, dt * 8);
      if (d > near) { const v = 9.5 * min(1.8, fast); f.x += dx / d * v * dt; f.z += dz / d * v * dt; f.go = 1; } else if (j.p) { f.work = 1; j.p.hp = min(j.p.max, j.p.hp + 8 * fast * walls() * dt); if (rnd() < dt * 2) hook('mended', j.p, true); } else { if (j.loot) take(j.loot, true); f.job = null; f.wait = 0.4 / fast; }
    }
  }
  // ---------------- what the sea leaves behind ----------------
  function washUp() {
    const d = min(S.day, 14), luck = R.LUCK(up('luck')) * (1 + 0.25 * min(2, count('store'))) * (1 + min(0.5, S.joy / 80)), n = { shell: 18 + d * 2.4 + b * 3, wood: 13 + d * 1.8 + b * 2, stone: 4 + d * 1.6 + b * 3.5, glass: 1.6 + d * 0.55 + b * 0.8 }; S.loot = S.loot.filter(l => !l.gone).slice(-30); const spots = []; for (let c = 0; c < N * N; c++) if (!sea[c] && !S.P.has(c) && !keepAt[c] && H[c] > -0.3 && H[c] < 3.4 && floor(c / N) > (b === 4 ? 2 : 14)) spots.push(c);
    for (const k in n) { let q = ceil(n[k] * luck / LOOT[k]); while (q-- > 0) { const c = spots[floor(rnd() * spots.length)]; if (c === undefined) break; S.loot.push({ id: uid++, k, x: cx(c % N) + (rnd() - 0.5) * 4, z: cz(floor(c / N)) + (rnd() - 0.5) * 4, ry: rnd() * 6, s: 0.8 + rnd() * 0.5, v: floor(rnd() * 3) }); } } hook('loot');
  }
  function take(l, folk1) { if (l.gone) return 0; const n = gain(l.k, LOOT[l.k]); if (!n && !folk1) return 0; if (!n) return 0; l.gone = true; hook('took', l, n, folk1); return n; }
  // the thing of the day: buried where nothing stands
  function bury(d) { const r = R.rng(b * 77 + d * 13 + 5); for (let q = 0; q < 400; q++) { const i = 3 + floor(r() * (N - 6)), j = 3 + floor(r() * (N - 8)), c = at(i, j); if (sea[c] || no[c] || H0[c] < 0.2 || hypot(cx(i) - KX, cz(j) - KZ) < 28 || S.P.has(c)) continue; S.buried = { d, c, x: cx(i), z: cz(j) }; return S.buried; } return null; }

  // ---------------- evening and morning ----------------
  function start(d) { if (S.run) return; const ev = R.evening(b, d); S.snap = pack(); S.hard = ev.hard; S.run = { d, ev, i: -1, t: 0, next: 5, hit: false, n: 0, rising: 0, queue: [], done: false, on: 0 }; S.keep.max = keepMax(S.keep.l); S.keep.hp = S.keep.max; S.loot = S.loot.filter(l => !l.gone); dirty = true; hook('evening', S.run); }
  function evening(dt) {
    const r = S.run; r.t += dt; const last = r.i >= r.ev.waves.length - 1, part = max(0, min(1, (r.i + 1) / r.ev.waves.length)); r.on += (part - r.on) * min(1, dt * 0.25);
    if (r.wave) { const w = r.wave; w.t += dt; const u = w.t; S.surge = w.size * (u < 2.6 ? smooth1(u / 2.6) : u < 4.4 ? 1 : max(0, 1 - (u - 4.4) / 4.5)); if (u > 9.5) { r.wave = null; S.surge = 0; } }
    S.level = r.ev.tide * r.on + S.surge * 1.35; for (let i = r.queue.length - 1; i >= 0; i--) { const q = r.queue[i]; q.t -= dt; if (q.t <= 0) { r.queue.splice(i, 1); if (!S.noFoes) { const l = land[q.way % land.length], c = l[floor(rnd() * l.length)]; spawn(q.k, cx(c % N) + (rnd() - 0.5) * 4, cz(floor(c / N)) + (rnd() - 0.5) * 4); } } }
    if (!last && (r.t >= r.next || (r.i >= 0 && !S.foes.length && !r.queue.length && r.t > r.since + 7))) { const w = r.ev.waves[++r.i]; r.since = r.t; r.next = r.t + R.REST + w.foes.length * 0.35; r.wave = { t: 0, size: w.size }; const ways = 1 + (w.foes.length > 7 ? 1 : 0) + (w.foes.length > 18 ? 1 : 0); w.foes.forEach((k, i) => r.queue.push({ k, t: 2 + (R.FOES[k].boss ? 0.6 : i * max(0.12, min(0.5, 7 / w.foes.length))), way: w.way + (i % ways) * 2 })); hook('wave', r.i, w, land[w.way % land.length]); }
    if (last && !S.foes.length && !r.queue.length && !r.wave) { r.over = (r.over || 0) + dt; if (r.over > 1.6 && !r.done) end(true); }
  }
  const smooth1 = t => t * t * (3 - 2 * t);
  function end(won) {
    const r = S.run; if (!r || r.done) return; r.done = true; S.run = null; S.surge = 0; S.shots.length = 0; for (const f of S.foes) f.gone = true; S.foes.length = 0; S.me.hp = 100; S.me.down = 0; const lost = [...S.lost];
    if (!won) { load(S.snap); hook('lost', r); return; } for (const p of S.P.values()) { p.hp = p.max; const m = p.m || p.self; if (m) { m.on = null; m.heat = 0; m.stun = 0; } } S.keep.hp = S.keep.max; S.lost = lost; if (r.d >= S.day) S.day = r.d + 1; washUp(); hook('won', r);
  }
  function step(dt) {
    S.clock += dt; if (dirty && (flowT -= dt) <= 0) { flow(); flowT = 0.35; } if (S.calm > 0) S.calm -= dt; const m = S.me; if (m.down > 0) { m.down -= dt; if (m.down <= 0) { m.hp = 100; hook('up'); } } else if (m.hp < 100 && S.clock - (m.at || 0) > 4) m.hp = min(100, m.hp + dt * 12);
    if (S.run) { evening(dt); if (!S.run) return; } else { S.level += (0 - S.level) * min(1, dt * 0.35); S.surge = max(0, S.surge - dt * 0.3); } waterT += dt; if (waterT > 0.16) { water(waterT); washing(waterT); waterT = 0; if (S.run && S.run.done) return; }
    for (const p of S.P.values()) if (p.hurt > 0) p.hurt = max(0, p.hurt - dt * 4); for (const f of [...S.foes]) { if (!S.run) break; if (f.hp > 0) foe(f, dt); } if (S.foes.some(f => f.gone)) S.foes = S.foes.filter(f => !f.gone); if (S.run) { apart(dt); machines(dt); } if (S.foes.some(f => f.gone)) S.foes = S.foes.filter(f => !f.gone); folk(dt);
  }
  // ---------------- saved as something short ----------------
  function pack() { const P = []; for (const p of S.P.values()) { const q = [p.c, ALLK.indexOf(p.k), isArm(p.k) ? p.self.l : p.l, p.m ? ARMS.indexOf(p.m.k) : -1, p.m ? p.m.l : 0, p.dir]; while (q.length > 2 && (q.length === 4 ? q[3] === -1 : q[q.length - 1] === 0)) q.pop(); P.push(q); } const G = []; for (let c = 0; c < N * N; c++) if (D[c]) G.push(c, D[c]); return { d: S.day, k: S.keep.l, s: Object.values(S.stock).map(floor), P, G, L: S.lost, l: S.loot.filter(l => !l.gone).map(l => [l.k[0] === 's' ? (l.k === 'shell' ? 0 : 2) : l.k === 'wood' ? 1 : 3, round(l.x), round(l.z)]) }; }
  function load(o) {
    for (const p of [...S.P.values()]) drop(p, true); S.folk = []; D.fill(0); H.set(H0); S.foes.length = 0; S.shots.length = 0; W.fill(-99); E.fill(0); S.level = 0; S.surge = 0; S.run = null; if (!o) { S.stock = R.START(b); S.keep.l = 0; S.day = 1; S.lost = []; S.loot = []; } else { S.day = o.d || 1; S.keep.l = min(R.KEEP.length - 1, o.k || 0); Object.keys(R.STOCK).forEach((k, i) => { S.stock[k] = +o.s[i] || 0; }); for (let i = 0; i < o.G.length; i += 2) { D[o.G[i]] = o.G[i + 1]; H[o.G[i]] = H0[o.G[i]] + o.G[i + 1] * STEP; } S.lost = o.L || []; S.loot = (o.l || []).map(([k, x, z]) => ({ id: uid++, k: ['shell', 'wood', 'stone', 'glass'][k], x, z, ry: rnd() * 6, s: 0.8 + rnd() * 0.5, v: floor(rnd() * 3) })); for (const [c, k, l = 0, m = -1, ml = 0, dir = 0] of o.P) { const kind = ALLK[k]; if (kind && !S.P.has(c) && !keepAt[c]) add(kind, c, { l, dir, m: m >= 0 ? [ARMS[m], ml] : null }); } }
    S.keep.max = keepMax(S.keep.l); S.keep.hp = S.keep.max; S.joy = joyOf(); dirty = true; hook('all');
  }
  Object.assign(S, { why, place, next, improve, away, crown, dig, fill, mend, again, spawn, hurt, harm, die, blast, start, step, end, take, washUp, bury, pack, load, stops, arms, count, folkMost, can, gain, carry, keepMax, add, flow, pieceNear, joyOf, ouch, maxOf });
  S.keep.max = S.keep.hp = keepMax(0); flow(); return S;
}
