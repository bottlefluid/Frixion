// Squadron: the fight. Every plane, gun, missile and bomb, and how the Null Wing flies. In metres, needs no three.js, so a bot can fly it in a test.
//   const F = createFight({ map, rng, on });   F.join(plane)  your plane;   F.step(dt, input);   F.units, F.bullets, F.msls, F.bombs are there to be drawn
//   on(what, data): shot, launch, boom, hit, hurt, kill, lock, warn, flare, down ... for sounds, sparks and texts
// The host of a flight decides what the enemies do. Everybody decides alone whether something hit them and what their own shots hit.
import { flyer, AIRCRAFT, clamp, lerp, add, dot, len, norm, cross, turn, back, mul, facing } from './fly.js';
import { ARMS, UP, lvl as upLevel, stats } from './rules.js';
import { AREA, HOME, RUN, PARK } from './map.js';
const { sin, cos, min, max, abs, hypot, atan2, acos, asin, exp, PI, floor, round, random, sign } = Math, D = PI / 180, TAU = PI * 2;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const angle = (a, b) => acos(clamp(dot(a, b), -1, 1)), toward = (a, b, most) => { const k = angle(a, b); return k <= most || k < 1e-5 ? b : norm(add(mix(a, b, most / k), [0, 0, 0])); };
export const SHOT = 950, REACH = 1250;   // how fast and how far bullets fly
// where to shoot so that it hits
export const lead = (from, mine, at, vel, speed = SHOT) => { const r = sub(at, from), v = sub(vel, mine); let t = len(r) / speed; for (let i = 0; i < 3; i++) t = len(add(r, v, t)) / speed; return add(at, v, t); };
// things on the ground and at sea: health, size, how much fire they give
export const THING = {
  radar: { name: 'Radar', hp: 180, size: 9, up: 6 }, mast: { name: 'Transmitter', hp: 240, size: 11, up: 14 }, sam: { name: 'Missile site', hp: 170, size: 9, up: 3, gun: 'sam' }, aaa: { name: 'Flak', hp: 150, size: 7, up: 2.5, gun: 'aaa' }, tank: { name: 'Tank', hp: 130, size: 6, up: 1.6, gun: 'mg' }, fuel: { name: 'Fuel tank', hp: 170, size: 11, up: 6, boom: 90 },
  hangar: { name: 'Hangar', hp: 420, size: 20, up: 7 }, parked: { name: 'Parked plane', hp: 110, size: 9, up: 2.5, boom: 30 }, zum: { name: 'Destroyer', hp: 950, size: 24, up: 9, long: 93, ship: true }, indy: { name: 'Independence', hp: 900, size: 20, up: 8, long: 64, ship: true }, turret: { name: 'Gun', hp: 120, size: 7, up: 0, gun: 'aaa' }, rack: { name: 'Missiles', hp: 120, size: 7, up: 0, gun: 'sam' }, motor: { name: 'Engine', hp: 300, size: 10, up: 0 },
  balloon: { name: 'Balloon', hp: 8, size: 8, up: 0 }, base: { name: 'Anchor Island', hp: 900, size: 60, up: 5 },
};
export const SKILL = [0, .62, .7, .78, .86, .94];

export function createFight({ map, rng = random, on = () => {}, host = true } = {}) {
  let ids = 1, shots = 0; const R = (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a)), ground = map.ground, kind = (x, z) => (map.ground(x, z, true) < .3 ? 'water' : map.flat(x, z) > .3 ? 'runway' : 'land');
  const F = { time: 0, units: [], bullets: [], msls: [], bombs: [], flares: [], me: null, pals: new Map(), kills: 0, gunKills: 0, fast: [], credits: 0, calm: 9, host, god: false, strong: 1, slow: 1, noenemy: false, map, rng, R, quiet: false };
  const unit = o => { const u = { id: ids++, side: 1, kind: 'jet', hp: 100, size: 6, dead: false, pos: [0, 0, 0], vel: [0, 0, 0], quat: [0, 0, 0, 1], t: 0, hit: 0, ...o }; u.max = u.hp; F.units.push(u); return u; };
  F.by = id => F.units.find(u => u.id === id) || null; F.foes = () => F.units.filter(u => u.side === 1 && !u.dead);

  // ---------------- planes ----------------
  // yours. v: what the workshop made better
  F.join = (type, { pos, heading = 0, speed = 0, v = null, own = ARMS[type] } = {}) => {
    const p = flyer(type, { pos, heading, speed, ground, kind, stats: v ? stats(AIRCRAFT[type], v) : {} }), k = id => 1 + (v ? UP[id].by * upLevel(v, id) : 0), fl = own.flares + (upLevel(v, 'flare') >= 3 ? 1 : 0) + (upLevel(v, 'flare') >= 5 ? 1 : 0);
    F.me = { id: 0, me: true, side: 0, kind: 'jet', type, p, arm: own, hp: p.P.hp, max: p.P.hp, least: 1, size: p.P.size, pos: p.pos, vel: p.vel, quat: p.quat, dead: false, hit: 0, t: 0, gunK: k('gun'), mslK: k('missile'), mslB: k('missile'), flareB: k('flare'), m: own.msl.n || 0, mt: 0, x: own.extra ? own.extra.n : 0, xt: 0, fl, flMax: fl, flt: 0, gun: 0, side1: 1, lock: null, lockT: 0, warn: 0, hitBy: 0, missed: 0, cobra: 0, drones: 0, free: v };
    return F.me;
  };
  // one of theirs (or ours, side 0). at: [x, y, z]
  F.jet = (type, at, { level = 1, side = 1, role = 'fighter', hp = 0, boss = '', name = '', heading, speed } = {}) => {
    level = clamp(level, 1, 5); const s = SKILL[level], A = AIRCRAFT[type] || AIRCRAFT.b2, big = type === 'b2', stats = { turn: A.turn * (side ? s : 1) * (boss ? 1.06 : 1), top: A.top * lerp(.8, .97, level / 5), fast: A.fast * lerp(.72, .95, level / 5) }, to = F.me ? F.me.pos : [0, 0, 0], h = heading ?? atan2(to[0] - at[0], -(to[2] - at[2]));
    const p = flyer(type, { pos: at, heading: h, speed: speed ?? stats.top * .9, ground, kind, stats }); p.throttle = .8;
    return unit({ type, side, p, pos: p.pos, vel: p.vel, quat: p.quat, hp: hp || round((big ? 560 : 118 + 20 * level) * (side ? 1 : 2)), size: A.size * (side ? 1.35 : 1), level, role, boss, name: name || A.name, arm: ARMS[type] || ARMS.f22, unseen: !!ARMS[type]?.unseen && side === 1, mode: 'hunt', mt: 0, think: R(.3), goal: null, burst: 0, pause: R(1, 3), rocket: R(5, 12), flareN: level >= 3 ? level - 1 : 0, aimT: 0, off: [0, 0, 0], firing: false, spot: null });
  };
  F.thing = (type, at, o = {}) => { const T = THING[type]; return unit({ kind: T.ship ? 'ship' : type === 'balloon' ? 'balloon' : 'ground', type, name: T.name, hp: T.hp, size: T.size, up: T.up, gun: T.gun || '', pos: [...at], quat: facing(o.heading || 0), heading: 0, aimT: R(2, 5), rocket: R(3, 8), firing: false, level: 1, ...o }); };

  // ---------------- damage ----------------
  F.hurt = (u, dmg, by = null, how = 'gun', at = null) => {
    if (!u || u.dead || dmg <= 0) return; const mine = by && by.me; if (mine) dmg *= F.strong;
    if (u.me) { if (F.god) { on('hurt', { dmg: 0, how, by }); return; } u.hp -= dmg; u.hitT = F.time; u.least = min(u.least, max(0, u.hp) / u.max); u.hit = 1; if (how === 'missile') u.hitBy++; on('hurt', { dmg, how, by, at }); if (u.hp <= 0) F.fall(u, how); return; }
    if (u.safe > 0 || (u.shield && u.shield())) { u.hit = .4; if (mine) on('no', { u, at }); return; } if (u.soft && how === 'gun' && mine) { const k = u.soft(by.pos); if (k < .5) on('no', { u, at }); dmg *= k; } if (u.boss && how === 'missile') dmg *= .62;
    u.hit = 1; if (mine) { on('hit', { u, dmg, how, at }); u.last = how; u.lastBy = 0; u.lastT = F.time; } if (!F.host && !u.local) { on('tell', { id: u.id, dmg: round(dmg), how }); return; } u.hp -= dmg; if (!mine && by && by.pal) { u.last = how; u.lastBy = by.pal; } if (u.hp <= 0) F.kill(u, by, how);
  };
  F.kill = (u, by = null, how = '') => {
    if (u.dead) return; u.dead = true; u.hp = 0; u.deadT = F.time; const mine = u.side === 1 && (by ? by.me : u.lastBy === 0 && F.time - (u.lastT || -9) < 8); if (u.side === 1 && !u.free) { F.kills++; if (mine) { if (how === 'gun') F.gunKills++; F.fast.push(F.time); F.mine = (F.mine || 0) + 1; } F.credits += u.boss ? 40 : u.kind === 'ship' ? 30 : u.kind === 'jet' ? 9 : 5; }
    on('kill', { u, mine, how, by }); if (u.kind === 'jet') { u.fall = { v: [...u.vel], spin: [R(-1.5, 1.5), R(-.8, .8), R(-4, 4)], t: 0 }; } else if (u.kind !== 'balloon') on('boom', { at: [u.pos[0], u.pos[1] + 2, u.pos[2]], size: u.type === 'fuel' ? 3.4 : u.kind === 'ship' ? 5 : u.type === 'hangar' ? 3 : 1.9, fire: true }); const boom = THING[u.type]?.boom; if (boom && F.host) for (const x of F.units) if (x !== u && !x.dead && x.side === u.side && x.kind === 'ground' && dist(x.pos, u.pos) < boom) setTimeoutF(.25, () => F.hurt(x, 120, by, how)); for (const x of F.units) if (x.on === u.id && !x.dead) F.kill(x, by, how);
  };
  F.fall = (u, how) => { if (u.dead) return; u.dead = true; u.hp = 0; on('boom', { at: [...u.pos], size: 2.2, air: true }); on('down', { how }); };
  const later = []; const setTimeoutF = (s, f) => later.push([F.time + s, f]); F.later = setTimeoutF;
  F.blast = (at, r, dmg, by, how = 'bomb') => { on('boom', { at, size: r / 16, fire: true }); if (by && by.show) return; for (const u of F.units) { if (u.dead || u.side === (by ? by.side : 1)) continue; const d = (u.long ? shipDist(u, at) : dist(u.pos, at)) - u.size * .6; if (d < r) F.hurt(u, dmg * clamp(1.25 - d / r, .3, 1), by, how, at); } };
  const shipDist = (u, at) => { const q = back(u.quat, sub(at, u.pos)), z = clamp(q[2], -u.long + 12, u.long - 12); return hypot(q[0], q[1], q[2] - z); };

  // ---------------- guns ----------------
  const shoot = (by, from, dir, vel, o = {}) => { F.bullets.push({ pos: [...from], was: [...from], vel: add(vel, dir, o.speed || SHOT), life: (o.reach || REACH) / SHOT, side: by.side, by, dmg: o.dmg || 3, big: !!o.big, show: !!o.show }); if (F.bullets.length > 420) F.bullets.shift(); };
  // the gun aims where the cursor points, but only within a few degrees of the nose. Close to where it would hit, it helps
  const myGun = (u, dt, c) => {
    const g = u.arm.gun, ax = u.p.axes(); u.gun = max(0, u.gun - dt); u.shooting = !!c.fire && !u.dead && !c.hold; if (!u.shooting) return; while (u.gun <= 0) {
      u.gun += 1 / g.rate; let d = norm(c.aim || ax.f); if (angle(ax.f, d) > 13 * D) d = toward(ax.f, d, 13 * D); let best = null, off = (c.touch ? 5.5 : 2.6) * D; for (const q of F.units) { if (q.side !== 1 || q.dead || q.kind === 'base') continue; const k = dist(q.pos, u.pos); if (k > REACH) continue; const to = norm(sub(lead(u.pos, u.vel, mid(q), q.vel), u.pos)), a = angle(d, to); if (a < off) { off = a; best = to; } } if (best) d = toward(d, best, (c.touch ? 4.4 : 1.9) * D);
      const n = g.n; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * g.wide, w = .0022; shoot(u, add(add(u.pos, ax.r, s + (n === 1 ? .6 : 0)), ax.f, u.size * .7), norm(add(d, [R(-w, w), R(-w, w), R(-w, w)])), u.vel, { dmg: g.dmg * u.gunK, big: g.dmg > 12 }); } on('shot', { me: true, big: g.dmg > 12, n: shots++ });
    }
  };
  const mid = u => (u.up ? [u.pos[0], u.pos[1] + u.up, u.pos[2]] : u.pos); F.mid = mid;
  const bullets = dt => {
    const L = F.bullets; for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i]; b.was[0] = b.pos[0]; b.was[1] = b.pos[1]; b.was[2] = b.pos[2]; for (let k = 0; k < 3; k++) b.pos[k] += b.vel[k] * dt; b.life -= dt; let gone = b.life <= 0; if (!gone && b.pos[1] < 900 && b.pos[1] < ground(b.pos[0], b.pos[2])) { gone = true; on('dust', { at: b.pos, water: map.water(b.pos[0], b.pos[2]), big: b.big }); }
      if (!gone && !b.show) for (const u of b.side === 1 ? [F.me, ...F.units] : F.units) { if (!u || u.dead || u.side === b.side || (u.remote && b.side === 1) || u.type === 'base' || u.boss === 'null') continue; const c = mid(u), ab = sub(b.pos, b.was), l = dot(ab, ab) || 1, t = clamp(dot(sub(c, b.was), ab) / l), q = add(b.was, ab, t), d = u.long ? shipDist(u, q) : dist(q, c); if (d < u.size * (u.me ? .8 : 1) + (b.big ? 1.5 : 0)) { gone = true; on('spark', { at: q, u }); F.hurt(u, b.dmg, b.by, 'gun', q); break; } } if (gone) L.splice(i, 1);
    }
  };

  // ---------------- missiles, bombs, flares ----------------
  // target: a unit, F.me, or a friend. show: somebody else's, only to look at
  F.launch = (by, target, o = {}) => { const ax = o.dir || turn(by.quat, [0, 0, -1]), m = { id: o.id ?? `${by.id}-${ids++}`, by, side: by.side, target, pos: add(o.from || by.pos, [0, -1.4, 0]), vel: add(by.vel, ax, 30), dir: ax, speed: max(120, len(by.vel) + 30), top: o.top || 520, dmg: o.dmg || 30, turn: (o.turn || 44) * D, life: o.life || 7.5, t: 0, kind: o.kind || 'missile', show: !!o.show || !!(target && target.pal), near: 1e9 }; F.msls.push(m); on('launch', { m, me: !!by.me }); return m; };
  const missiles = dt => {
    const L = F.msls; for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i]; m.t += dt; m.life -= dt; m.speed = min(m.top, m.speed + 380 * dt); const u = m.target; let gone = m.life <= 0, hit = null; if (u && !u.dead && m.t > .25 && m.kind !== 'rocket') { const at = mid(u), eta = dist(at, m.pos) / m.speed, want = norm(sub(add(at, u.vel || [0, 0, 0], min(eta, 2.2) * (m.kind === 'guided' ? 1 : .9)), m.pos)); m.dir = toward(m.dir, want, m.turn * dt * (m.t < .7 ? .6 : 1)); if (angle(m.dir, norm(sub(at, m.pos))) > 100 * D && m.t > 1) { m.target = null; if (u.me) on('missed', {}); } }
      const from = m.pos; m.vel = [m.dir[0] * m.speed, m.dir[1] * m.speed, m.dir[2] * m.speed]; m.pos = add(m.pos, m.vel, dt); const ab = sub(m.pos, from), l = dot(ab, ab) || 1;
      if (!m.show) for (const q of m.side === 1 ? [F.me, ...F.units] : F.units) { if (!q || q.dead || q.side === m.side || (q.remote && m.side === 1) || q.type === 'base' || q.boss === 'null') continue; if (m.side === 1 && q !== m.target && !q.me) continue; const c = mid(q), t = clamp(dot(sub(c, from), ab) / l), at = add(from, ab, t), d = q.long ? shipDist(q, at) : dist(at, c); if (d < q.size + (q.me ? 3 : 7)) { hit = q; m.pos = at; gone = true; break; } } else if (u && !u.dead && dist(mid(u), m.pos) < u.size + 9) gone = true;
      if (!gone && m.pos[1] < 1400 && m.pos[1] < ground(m.pos[0], m.pos[2])) gone = true; if (gone) { L.splice(i, 1); if (m.kind === 'rocket') F.blast(m.pos, m.r || 16, m.dmg, m); else { on('boom', { at: m.pos, size: m.kind === 'guided' ? 2.2 : .9, air: true }); if (hit) F.hurt(hit, m.dmg, m.by, 'missile', m.pos); if (m.r && !m.show) for (const q of F.units) if (q !== hit && !q.dead && q.side !== m.side && dist(mid(q), m.pos) < m.r) F.hurt(q, m.dmg * .6, m.by, 'missile', m.pos); } }
    }
    for (let i = F.bombs.length - 1; i >= 0; i--) { const b = F.bombs[i]; b.vel[1] -= 26 * dt; b.pos = add(b.pos, b.vel, dt); let y = ground(b.pos[0], b.pos[2]), gone = b.pos[1] <= y; if (!gone) for (const u of F.units) if (!u.dead && u.side !== b.side && u.kind !== 'jet' && (u.long ? shipDist(u, b.pos) : dist(mid(u), b.pos)) < u.size) { gone = true; break; } if (gone) { F.bombs.splice(i, 1); F.blast([b.pos[0], max(y, b.pos[1]), b.pos[2]], b.r, b.dmg, b); } }
    for (let i = F.flares.length - 1; i >= 0; i--) { const f = F.flares[i]; f.t += dt; f.vel = [f.vel[0] * (1 - dt), f.vel[1] * (1 - dt) - 14 * dt, f.vel[2] * (1 - dt)]; f.pos = add(f.pos, f.vel, dt); if (f.t > 3.4) F.flares.splice(i, 1); }
  };
  F.flare = (u, chance = .9) => { const ax = [turn(u.quat, [1, 0, 0]), turn(u.quat, [0, 1, 0])]; for (let i = 0; i < 6; i++) F.flares.push({ pos: add(u.pos, ax[1], -1), vel: add(add(u.vel.map(x => x * .7), ax[0], (i - 2.5) * 13), ax[1], -12 - R(10)), t: R(.3) }); for (const m of F.msls) if (m.target === u && dist(m.pos, u.pos) < 1700 && (R() < chance)) { m.target = { pos: add(u.pos, u.vel, -.4), vel: [0, -8, 0], dead: false, size: 0 }; m.life = min(m.life, 2.2); } on('flare', { u }); };

  // where a bomb would come down
  F.fallsAt = u => { let p = [...u.pos], v = [...u.vel]; for (let i = 0; i < 160; i++) { v[1] -= 26 * .08; p = add(p, v, .08); const y = ground(p[0], p[2]); if (p[1] <= y) return [p[0], y, p[2]]; } return null; };
  // ---------------- your plane ----------------
  // c: what fly.js wants (aim, up, throttle, boost, turn, brake, gear, hover, lift ...) and fire, missile, special, flare, touch
  const mine = (dt, c) => {
    const u = F.me; if (!u) return; u.hit = max(0, u.hit - dt * 3); if (u.dead) { if (u.p) { u.fallT = (u.fallT || 0) + dt; } return; } const p = u.p, A = u.arm; let k = { ...c };
    // it pulls up by itself when the ground comes too fast, and turns around at the border of the map
    u.pull = 0; if (!p.down && p.hover < .2 && p.gear < .9 && u.cobra <= 0) { const w = p.P.turn * D * .62, a = norm(c.aim || p.vel); if (path(p, a, w, 2.4, false) < 9 && path(p, a, w, 3.4, true) < 20) { u.pull = 1; const h = hypot(a[0], a[2]) || 1, v = hypot(p.vel[0], p.vel[2]) || 1; k.aim = norm([(a[0] / h + p.vel[0] / v) * .3, 1, (a[2] / h + p.vel[2] / v) * .3]); k.boost = false; } }
    const out = hypot(p.pos[0] - AREA.x, p.pos[2] - AREA.z); u.out = out > AREA.r - 500; if (out > AREA.r) { const s = clamp((out - AREA.r) / 300), to = norm([AREA.x - p.pos[0], 0, AREA.z - p.pos[2]]), a = norm(c.aim || p.vel), d = dot(a, to) < -.9 ? norm(add(to, [-to[2], 0, to[0]], .6)) : to; k.aim = norm(mix(a, d, s)); } if (p.pos[1] > 3300) { const a = k.aim || p.vel; k.aim = norm([a[0], min(a[1], -.1 * clamp((p.pos[1] - 3300) / 200)), a[2]]); }
    if (u.cobra > 0) { u.cobra -= dt; const f = p.axes(); k.aim = u.cobra > .75 ? norm(add([0, 1, 0], f.f, .15)) : norm(u.cobraDir); k.throttle = .2; k.boost = false; k.brake = true; p.P.turn = 210; p.speed = lerp(p.speed, 62, clamp(dt * 2.6)); } else if (u.turn0) { p.P.turn = u.turn0; u.turn0 = 0; }
    k.near = hypot(p.pos[0] - RUN.x, p.pos[2]) < 2600 || k.near; p.step(dt, k); u.pos = p.pos; u.vel = p.vel; u.quat = p.quat; if (p.crashed) { u.hp = 0; u.least = 0; F.fall(u, p.crashed); return; }
    for (const q of F.units) if (q.kind === 'jet' && !q.dead && dist(q.pos, u.pos) < (q.big ? 20 : 9)) { if (!q.big) F.hurt(q, 120, u, 'ram'); F.hurt(u, 55, q, 'ram'); } if (F.time - (u.hitT || -99) > 9 && u.hp < u.max * .6) u.hp = min(u.max * .6, u.hp + dt * 2.2); if (p.down && p.speed < 12 && map.flat(p.pos[0], p.pos[2]) > .3 && u.hp < u.max) { u.hp = min(u.max, u.hp + dt * 22); u.m = A.msl.n; if (A.extra) u.x = A.extra.n; u.fl = u.flMax; }
    myGun(u, dt, { ...c, hold: c.hold || p.down }); const ax = p.axes(), a = norm(c.aim || ax.f);
    // stores come back one after another
    if (A.msl.n && u.m < A.msl.n && (u.mt += dt * u.mslB) > A.msl.back) { u.m++; u.mt = 0; on('ready', { k: 'm' }); } if (A.extra && u.x < A.extra.n && (u.xt += dt) > A.extra.back) { u.x++; u.xt = 0; } if (A.flares && u.fl < u.flMax && (u.flt += dt * u.flareB) > 14) { u.fl++; u.flt = 0; }
    // the lock: whatever is nearest to the cursor
    if (A.msl.n && !p.down) {
      let best = null, off = (c.touch ? 20 : 15) * D; for (const q of F.units) { if (q.side !== 1 || q.dead || q.kind === 'balloon' || q.nolock) continue; const d = dist(q.pos, u.pos); if (d > A.msl.range * (q.kind === 'jet' ? 1 : .9) || (q.unseen && d > 750 && !(F.time - (q.seenT || -9) < 2.5))) continue; const k1 = angle(a, norm(sub(mid(q), u.pos))) * (q === u.lock ? .6 : 1) + d * 4e-6; if (k1 < off) { off = k1; best = q; } }
      if (best !== u.lock) { u.lock = best; u.lockT = 0; if (best) on('track', { u: best }); } else if (best) { const was = u.lockT; u.lockT = min(1, u.lockT + dt / A.msl.lock * (F.slow < 1 ? 2 : 1)); if (was < 1 && u.lockT >= 1) on('lock', { u: best }); }
      if (c.missile && u.lock && u.lockT >= 1 && u.m > 0 && F.time - (u.shotAt || -9) > .35) { u.m--; u.shotAt = F.time; u.side1 *= -1; const q = u.lock, ground1 = q.kind !== 'jet'; F.launch(u, q, { from: add(add(u.pos, ax.r, u.side1 * 2.2), ax.f, 3), dmg: A.msl.dmg * u.mslK, turn: A.msl.turn * (ground1 ? 1.4 : 1), life: A.msl.range / 330 }); } else if (c.missile && !(u.noT > F.time)) { u.noT = F.time + .5; on('nolock', { why: u.m <= 0 ? 'empty' : 'lock' }); }
    } else { u.lock = null; u.lockT = 0; }
    if (c.flare && u.fl > 0 && F.time - (u.flAt || -9) > .8) { u.fl--; u.flAt = F.time; F.flare(u); }
    const X = A.extra; if (X && c.special && u.x > 0 && F.time - (u.xAt || -9) > ({ bomb: .28, rocket: .16, guided: .7, cobra: 2, drones: 5, spear: .8 }[X.id]) && !(p.down && X.id !== 'drones')) {
      const tgt = u.lock || nearestTo(a, u.pos, 22 * D, 3200), go = () => { u.x--; u.xAt = F.time; u.side1 *= -1; }; if (X.id === 'bomb') { go(); F.bombs.push({ pos: add(u.pos, ax.u, -2.5), vel: [...u.vel], side: 0, by: u, me: true, dmg: X.dmg * u.mslK, r: X.r }); on('bomb', {}); } else if (X.id === 'rocket') { go(); let d = a; if (angle(ax.f, d) > 11 * D) d = toward(ax.f, d, 11 * D); const m = F.launch(u, null, { from: add(add(u.pos, ax.r, u.side1 * 2.6), ax.u, -1), dir: d, dmg: X.dmg * u.mslK, kind: 'rocket', top: 430, life: 4 }); m.r = X.r; m.me = true; }
      else if (X.id === 'guided' || X.id === 'spear') { if (tgt && (X.id === 'spear' || tgt.kind !== 'jet')) { go(); const m = F.launch(u, tgt, { from: add(u.pos, ax.u, -2.4), dir: norm(add(ax.f, ax.u, -.3)), dmg: X.dmg * u.mslK, kind: X.id, top: X.id === 'spear' ? 1100 : 420, turn: X.id === 'spear' ? 120 : 90, life: 11 }); m.r = X.r || 0; } else if (!(u.noT > F.time)) { u.noT = F.time + .5; on('nolock', { why: X.id === 'guided' ? 'ground' : 'lock' }); } } else if (X.id === 'cobra') { if (p.speed > 90) { go(); u.turn0 = p.P.turn; u.cobra = 1.9; u.cobraDir = ax.f; on('cobra', {}); } } else if (X.id === 'drones') { go(); u.drones = 22; on('drones', {}); }
    }
    if (u.drones > 0) { u.drones -= dt; u.dT = (u.dT || 0) - dt; const t = tgt2(u); if (t && u.dT <= 0) { u.dT = .11; const s = (shots++ % 2) * 2 - 1, from = add(add(add(u.pos, ax.r, s * 16), ax.u, 3), ax.f, -6), to = norm(sub(lead(from, u.vel, mid(t), t.vel), from)); if (angle(ax.f, to) < 70 * D) { shoot(u, from, norm(add(to, [R(-.008, .008), R(-.008, .008), R(-.008, .008)])), u.vel, { dmg: 4 * u.gunK }); on('shot', { drone: true, n: shots }); } } }
    // what follows you
    let w = 0, near = 1e9; for (const m of F.msls) if (m.target === u) { w = 2; near = min(near, dist(m.pos, u.pos)); } if (!w) for (const q of F.units) if (q.aimMe > .5 && !q.dead) w = 1; if (w !== u.warn) { u.warn = w; on('warn', { w }); } u.warnD = near;
  };
  // how close to the ground the next seconds bring a plane: on the way it wants to go (up: false), or when it pulls up as hard as it can (true)
  const path = (p, a, w, secs, up) => { let d = norm(p.vel), x = p.pos, low = 1e9; const v = p.speed, n = 9, dt = secs / n; for (let i = 0; i < n; i++) { if (!up) d = toward(d, a, w * dt); else if (i || dt > .3) { const h = hypot(d[0], d[2]) || .001, t = min(1.1, atan2(d[1], h) + w * dt * (i ? 1 : .3)); d = [d[0] / h * cos(t), sin(t), d[2] / h * cos(t)]; } x = add(x, d, v * dt); low = min(low, x[1] - ground(x[0], x[2])); } return low; };
  const nearestTo = (a, from, most, far) => { let b = null, o = most; for (const q of F.units) { if (q.side !== 1 || q.dead) continue; const d = dist(q.pos, from); if (d > far) continue; const k = angle(a, norm(sub(mid(q), from))); if (k < o) { o = k; b = q; } } return b; }; F.nearestTo = nearestTo;
  const tgt2 = u => (u.lock && dist(u.lock.pos, u.pos) < 1100 ? u.lock : F.units.filter(q => q.side === 1 && !q.dead && dist(q.pos, u.pos) < 950).sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0]);

  // ---------------- how they fly ----------------
  // everybody one can shoot at: you, your friends, and who flies with you
  const preys = u => [F.me, ...F.pals.values(), ...F.units.filter(q => q.side !== u.side)].filter(q => q && !q.dead && q.side !== u.side && q.kind !== 'balloon' && !(q.p && q.p.down && q.p.speed < 30) && !(q.down));
  const pick = u => { const L = preys(u); if (!L.length) return null; if (u.side === 0) return L.filter(q => q.kind === 'jet').sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0] || null; const pro = L.filter(q => !q.me && !q.pal && !q.mate && q.type !== 'base'), base = F.units.find(q => q.type === 'base' && !q.dead); if (u.role === 'raider') return pro[0] || base || L[0]; if (u.role === 'hunter' && pro.length) return pro[floor(R(pro.length))]; const men = L.filter(q => q.me || q.pal || q.mate).map(q => [q, dist(q.pos, u.pos) * (q.mate ? 1.25 : 1) * (1 + .5 * F.units.filter(x => x !== u && x.prey === q).length) * (q.arm && q.arm.unseen && !(F.time - (q.shotAt || -9) < 6) ? 2.2 : 1)]).sort((a, b) => a[1] - b[1]); return men.length ? men[0][0] : pro[0] || null; };
  const fly = (u, dt) => {
    const p = u.p, L = u.level; u.t += dt; u.mt -= dt; u.think -= dt; u.hit = max(0, u.hit - dt * 3); if (u.think <= 0 || !u.prey || u.prey.dead) { u.think = R(1.5, 3); u.prey = pick(u); } const q = u.prey, ax = p.axes(), pos = u.pos; let c = { throttle: .9, boost: false, up: [0, 1, 0], auto: false, gear: false };
    if (u.boss && u.boss !== 'null') { const ph = u.hp < u.max / 3 ? 2 : u.hp < u.max * 2 / 3 ? 1 : 0; if (ph > (u.phase || 0)) { u.phase = ph; u.safe = 4.5; F.flare(u, 1); u.mode = 'away'; u.mt = 4.5; u.burst = 0; on('phase', { u, ph }); } if (u.safe > 0) { u.safe -= dt; u.hit = .25; } }
    u.firing = false; u.aimMe = 0; if (u.safe > 0) { const f = norm([ax.f[0], .22, ax.f[2]]); c.aim = f; c.boost = true; c.throttle = 1; p.heat = 1; } else if (u.way) { c = u.way(u, dt, c, q) || c; } else if (!q) { u.goal ||= [pos[0], 700, pos[2]]; const a = F.time * .25 + u.id; c.aim = norm(sub(add(u.goal, [cos(a) * 900, 80 * sin(a * 2), sin(a) * 900]), pos)); c.throttle = .6; }
    else hunt(u, dt, c, q, ax); guard(u, c, ax); if (F.slowFoes) { c.throttle = .3; c.boost = false; } p.step(dt, c); u.pos = p.pos; u.vel = p.vel; u.quat = p.quat; if (p.crashed && u.boss) { p.crashed = ''; p.pos[1] = ground(p.pos[0], p.pos[2]) + 60; p.vel = [0, 30, 0]; p.speed = 120; p.quat = facing(u.id, .7); } if (p.crashed) { u.last ||= 'crash'; F.kill(u, u.lastBy === 0 && F.time - (u.lastT || -99) < 12 ? F.me : null, u.last || 'crash'); u.fall = null; on('boom', { at: [...u.pos], size: 2, fire: true }); }
  };
  // nobody flies into the ground or out of the map
  const guard = (u, c, ax) => { const p = u.p, v = p.vel, a = c.aim || ax.f; let up = 0; for (const t of [.8, 1.7, 2.8]) { const x = p.pos[0] + v[0] * t, z = p.pos[2] + v[2] * t, y = p.pos[1] + v[1] * t - ground(x, z); if (y < 55) up = max(up, clamp((55 - y) / 90) * (t < 1 ? 1.6 : 1.1)); } if (!up && (u.boss || u.side === 0) && path(p, a, p.P.turn * D * .6, 3.6, true) < 30) up = 1; const out = hypot(p.pos[0] - AREA.x, p.pos[2] - AREA.z); let d = a; if (out > AREA.r - 200) d = norm([AREA.x - p.pos[0], .1, AREA.z - p.pos[2]]); if (p.pos[1] > 2900) d = norm([d[0], -.3, d[2]]); if (up) d = norm([d[0] * (1 - up * .5), lerp(d[1], 1, clamp(up)), d[2] * (1 - up * .5)]); if (p.speed < p.P.stall * 1.3) d = norm([d[0], min(d[1], -.05), d[2]]); c.aim = d; };
  const hunt = (u, dt, c, q, ax) => {
    const L = u.level, pos = u.pos, at = mid(q), r = sub(at, pos), d = len(r), to = norm(r), seen = angle(ax.f, to), his = q.quat ? turn(q.quat, [0, 0, -1]) : [0, 0, 1], behind = angle(his, norm(sub(pos, at))), slowT = q.kind !== 'jet'; u.near = d;
    // somebody is behind it: it breaks away. A missile comes: it breaks and drops a flare
    const chased = q.kind === 'jet' && behind < 20 * D && d < 1000 && seen > 70 * D; u.aimT = chased ? u.aimT + dt : max(0, u.aimT - dt * 2); let shot = null; for (const m of F.msls) if (m.target === u && dist(m.pos, pos) < 900) shot = m; if (shot && u.flareN > 0 && !(shot.seen ||= 0)) { shot.seen = 1; if (R() < .16 + L * .09) { u.flareN--; F.flare(u, .9); } }
    if (u.mode !== 'break' && (u.aimT > 1.9 - L * .27 || (shot && L > 1 && u.mode !== 'break'))) { u.mode = 'break'; u.mt = R(1.8, 3.2); const s = R() < .5 ? -1 : 1, up = R(-.5, .9); u.goal = norm(add(add(add(ax.f, ax.r, s * 1.5), [0, 1, 0], up), ax.f, .2)); u.aimT = 0; u.side1 = s; }
    if (u.mode === 'break') { const s = u.side1; u.goal = norm(add(u.goal, cross(ax.f, [0, 1, 0]), s * dt * 1.4)); c.aim = u.goal; c.throttle = L > 2 ? .85 : .7; c.boost = L > 3 && d < 500; if (u.mt <= 0) { u.mode = 'away'; u.mt = R(.8, 2); } return; }
    if (u.mode === 'away') { c.aim = norm(add(ax.f, [0, .25, 0])); c.boost = L > 1; if (u.mt <= 0 || seen < 50 * D) u.mode = 'hunt'; return; }
    if (d < (slowT ? 230 : 120 + len(u.vel) * .25) && seen < 60 * D) { u.mode = 'away'; u.mt = R(1.6, 3); return; }
    const tp = d < REACH * 1.1 ? lead(pos, u.vel, at, q.vel || [0, 0, 0]) : add(at, q.vel || [0, 0, 0], min(3, d / 900)), aim = norm(sub(tp, pos)), k = angle(ax.f, aim); c.aim = d > 2200 && !slowT ? norm(add(aim, [0, .06, 0])) : aim; c.boost = d > 1700 && L > 1; c.throttle = d < 500 ? .72 : .95; c.brake = d < 260 && len(u.vel) > len(q.vel || [0, 0, 0]) + 30;
    u.aimMe = (q.me || q.pal) && seen < 16 * D && d < 2400 && u.rocket < 1.4 && L > 1 ? 1 : 0;
    // the gun: short bursts, and they don't all hit
    u.pause -= dt; if (u.pause <= 0 && k < 4.5 * D && d < 850) { u.burst = R(.4, .55 + L * .1); u.pause = u.burst + R(1.1, 3.1 - L * .32); u.off = [R(-1, 1), R(-1, 1), R(-1, 1)].map(x => x * (.05 - L * .0066)); } if (u.burst > 0) { u.burst -= dt; u.firing = true; u.gun = (u.gun || 0) - dt; while (u.gun <= 0) { u.gun += .085; fire(u, norm(add(toward(ax.f, aim, 4 * D), u.off)), q); } }
    u.rocket -= dt * (F.noMsl ? 0 : 1); if (u.rocket <= 0 && L > 1 && u.role !== 'raider') { const many = F.msls.filter(m => m.target === q).length; if (d > 500 && d < 2500 && seen < 20 * D && many < (q.me || q.pal ? 2 : 1) && !(q.arm && q.arm.cold)) { F.launch(u, q, { from: add(u.pos, ax.r, 2), dmg: q.me || q.pal ? 22 + L * 3 : u.side ? 30 : 50, turn: 36 + L * 3.4 }); u.seenT = F.time; u.rocket = R(17, 24) - L * 2.2; } else u.rocket = .5; } if (u.role === 'raider' && u.rocket <= 0 && d < 1500 && seen < 14 * D) { u.rocket = R(3.5, 6); F.launch(u, q, { dmg: 34, turn: 40, kind: 'missile' }); }
  };
  const fire = (u, dir, q, o = {}) => { u.seenT = F.time; const from = o.from || add(u.pos, turn(u.quat, [0, 0, -1]), u.size); shoot(u, from, dir, o.still ? [0, 0, 0] : u.vel, { dmg: o.dmg || (q && (q.me || q.pal) ? 2.2 + u.level * .45 : u.side ? 2.6 : 5), reach: o.reach }); on('shot', { u, at: from, n: shots++ }); }; F.fire = fire;
  // falling down after it was shot
  const falls = (u, dt) => { const f = u.fall; if (!f) return; f.t += dt; f.v[1] -= 20 * dt; u.pos = add(u.pos, f.v, dt); u.vel = f.v; u.quat = mul(u.quat, [f.spin[0] * dt / 2, f.spin[1] * dt / 2, f.spin[2] * dt / 2, 1]); const l = hypot(...u.quat); u.quat = u.quat.map(x => x / l); const y = ground(u.pos[0], u.pos[2]); if (u.pos[1] <= y || f.t > 9) { on('boom', { at: [u.pos[0], max(y, u.pos[1]), u.pos[2]], size: 2.4, fire: y > .3, water: y <= .3 }); u.fall = null; } else if (f.t > 1.1 && !f.b && R() < dt * 1.2) { f.b = 1; on('boom', { at: [...u.pos], size: 1.4, air: true }); u.fall = null; } };

  // ---------------- guns on the ground and on ships ----------------
  const stands = (u, dt) => {
    u.t += dt; u.hit = max(0, u.hit - dt * 3); const on1 = u.on ? F.by(u.on) : null; if (on1) { u.pos = add(on1.pos, turn(on1.quat, u.at)); u.vel = on1.vel; u.quat = on1.quat; } if (u.path && !u.stop) { u.along = (u.along || 0) + dt * u.speed; const P = u.path; let s = u.along; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === P.length - 1) { const t = clamp(s / l), x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), h = atan2(b[0] - a[0], -(b[1] - a[1])); u.pos = [x, u.kind === 'ship' ? (u.deep || 0) : ground(x, z), z]; u.head = u.head === undefined ? h : u.head + atan2(sin(h - u.head), cos(h - u.head)) * clamp(dt * .6); u.quat = facing(u.head); u.vel = s < l || i < P.length - 1 ? [sin(h) * u.speed, 0, -cos(h) * u.speed] : [0, 0, 0]; u.there = s >= l && i === P.length - 1; break; } s -= l; } }
    u.firing = false; u.aimMe = 0; if (!u.gun || F.noenemy) return; const at = mid(u), L = u.level, far = { sam: 3300, aaa: 1350, mg: 700 }[u.gun]; let q = null, d = far; for (const x of preys(u)) { if (x.kind !== 'jet') continue; const k = dist(x.pos, at) * (x.arm && x.arm.unseen && !(F.time - (x.shotAt || -9) < 6) ? 2.4 : 1); if (k < d && map.clear(at, x.pos, 8)) { d = k; q = x; } } u.prey = q; if (!q) { u.aimT = max(u.aimT, 1.2); return; }
    const to = norm(sub(q.pos, at)); u.look = atan2(to[0], -to[2]); u.lookUp = asin(clamp(to[1], -1, 1)); if (u.gun === 'sam') { if (q.pos[1] - ground(q.pos[0], q.pos[2]) < 70) { u.rocket = max(u.rocket, 2); return; } u.rocket -= F.noMsl ? 0 : dt; u.aimMe = u.rocket < 1.8 ? 1 : 0; if (u.rocket <= 0) { if (!F.msls.some(m => m.target === q)) { F.launch(u, q, { from: add(at, [0, 3, 0]), dir: norm(add(to, [0, .5, 0])), dmg: 22 + L * 3, turn: 34 + L * 3 }); u.rocket = R(15, 22) - L; } else u.rocket = .8; } return; }
    u.aimT -= dt; if (u.aimT <= 0 && F.units.filter(x => x !== u && x.burst > 0 && x.prey === q && x.gun).length >= 2) u.aimT = R(.2, .7); if (u.aimT <= 0) { u.burst = u.gun === 'aaa' ? R(.7, 1.3) : .5; u.aimT = u.burst + R(1.2, 2.6) - L * .1; u.off = [R(-1, 1), R(-1, 1), R(-1, 1)].map(x => x * (.062 - L * .006)); } if (u.burst > 0) { u.burst -= dt; u.firing = true; u.g1 = (u.g1 || 0) - dt; while (u.g1 <= 0) { u.g1 += .1; fire(u, norm(add(norm(sub(lead(at, [0, 0, 0], q.pos, q.vel), at)), u.off)), q, { from: add(at, to, u.size * .6), still: true, dmg: 2 + L * .35, reach: far }); } }
  };

  // ---------------- one step ----------------
  F.step = (dt0, c = {}) => {
    const n = max(1, Math.ceil(dt0 / .034)), dt = dt0 / n; for (let i = 0; i < n; i++) {
      F.time += dt; for (let k = later.length - 1; k >= 0; k--) if (later[k][0] <= F.time) later.splice(k, 1)[0][1](); mine(dt, i ? { ...c, missile: false, special: c.special && F.me?.arm.extra?.id === 'rocket', flare: false } : c); const d2 = dt * F.slow;
      for (const u of F.units) { if (u.dead) { falls(u, dt); continue; } if (u.remote) { ghost(u, dt); continue; } if (u.kind === 'jet') { if (F.noenemy && u.side) { u.hit = max(0, u.hit - dt * 3); continue; } fly(u, d2); } else if (u.kind === 'balloon') { u.t += dt; u.hit = 0; u.pos[1] = u.y0 === undefined ? (u.y0 = u.pos[1]) : u.y0 + sin(u.t * .7 + u.id) * 4; } else stands(u, d2); if (u.tick) u.tick(u, d2); }
      bullets(dt); missiles(dt);
    }
    for (let i = F.units.length - 1; i >= 0; i--) { const u = F.units[i]; if (u.dead && !u.fall && u.kind !== 'ship' && F.time - u.deadT > (u.kind === 'ground' ? 60 : 2) && !u.keep) F.units.splice(i, 1); }
  };
  // a unit somebody else decides about: it goes on as it was last seen
  const ghost = (u, dt) => { u.t += dt; u.hit = max(0, u.hit - dt * 3); u.pos = add(u.pos, u.vel, dt); if (u.to) { const k = clamp(dt * 4); u.to.pos = add(u.to.pos, u.to.vel, dt); u.pos = mix(u.pos, u.to.pos, dist(u.pos, u.to.pos) > 400 ? 1 : k); u.vel = mix(u.vel, u.to.vel, k); let b = u.to.quat; if (u.quat[0] * b[0] + u.quat[1] * b[1] + u.quat[2] * b[2] + u.quat[3] * b[3] < 0) b = b.map(x => -x); const q = u.quat.map((x, i) => lerp(x, b[i], clamp(dt * 7))), l = hypot(...q) || 1; u.quat = q.map(x => x / l); } const q = u.prey; if (u.firing && q) { u.gun = (u.gun || 0); u.g1 = (u.g1 || 0) - dt; while (u.g1 <= 0) { u.g1 += u.kind === 'jet' ? .085 : .1; const from = mid(u), e = .05 - u.level * .0066; u.offT = (u.offT || 0) - .1; if (u.offT <= 0) { u.offT = .8; u.off = [R(-e, e), R(-e, e), R(-e, e)]; } shoot(u, from, norm(add(norm(sub(lead(from, u.vel, q.pos, q.vel || [0, 0, 0]), from)), u.off)), u.kind === 'jet' ? u.vel : [0, 0, 0], { dmg: 2.2 + u.level * .45, show: !q.me }); on('shot', { u, at: from, n: shots++ }); } } };
  F.clear = () => { F.units.length = F.bullets.length = F.msls.length = F.bombs.length = F.flares.length = 0; later.length = 0; F.kills = F.gunKills = F.credits = F.mine = 0; F.fast.length = 0; };

  // ---------------- for friends: all units in one line of text ----------------
  // only what changed a lot is told often: id, type, side, place, speed, lean, health, who it shoots at
  const E1 = (n, k = 1) => round(n * k).toString(36), D1 = (s, k = 1) => parseInt(s, 36) / k;
  F.pack = names => F.units.filter(u => !u.remote).map(u => [E1(u.id), u.kind[0] + u.type, u.side, ...u.pos.map(x => E1(x, 2)), ...u.vel.map(x => E1(x)), ...u.quat.map(x => E1(x, 99)), E1(max(0, u.hp)), E1(u.max), u.dead ? 'x' : u.firing ? 'f' + names(u.prey) : u.aimMe ? 'a' + names(u.prey) : '', u.boss ? 'b' : '', E1(u.size, 2), u.level || 1, u.unseen ? 1 : ''].join(',')).join(';');
  const KIND = { j: 'jet', g: 'ground', s: 'ship', b: 'balloon' }; F.unpack = (text, who) => {
    const seen = new Set(); for (const row of String(text || '').split(';')) { const a = row.split(','); if (a.length < 18) continue; const id = D1(a[0]); seen.add(id); let u = F.by(id); const pos = [3, 4, 5].map(i => D1(a[i], 2)), vel = [6, 7, 8].map(i => D1(a[i])), quat = [9, 10, 11, 12].map(i => D1(a[i], 99)), dead = a[15] === 'x', type = a[1].slice(1); if (pos.some(x => !isFinite(x)) || quat.some(x => !isFinite(x))) continue; if (!u) { if (dead) continue; const T = THING[type] || {}; u = { id, kind: KIND[a[1][0]] || 'ground', type, side: +a[2], pos, vel, quat, hp: 1, max: D1(a[14]) || 1, size: D1(a[17], 2), dead: false, t: 0, hit: 0, remote: true, level: +a[18] || 1, up: T.up || 0, long: T.long || 0, name: (AIRCRAFT[type] || T).name || '', arm: ARMS[type], unseen: !!a[19], boss: a[16] === 'b' }; F.units.push(u); } if (u.dead) continue; u.to = { pos, vel, quat }; u.hp = D1(a[13]); const f = a[15] || ''; u.firing = f[0] === 'f'; u.aimMe = f[0] === 'a' && who(f.slice(1)) === F.me ? 1 : 0; u.prey = f.length > 1 ? who(f.slice(1)) : null; if (dead) { u.remote = true; F.kill(u, u.lastBy === 0 && F.time - (u.lastT || -9) < 6 ? F.me : null, u.last || ''); } }
    for (const u of F.units) if (u.remote && !seen.has(u.id) && !u.dead) { u.dead = true; u.deadT = F.time; u.fall = null; }
  };
  return F;
}
