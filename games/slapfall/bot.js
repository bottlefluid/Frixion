// Slapfall: the bots (the Owner's, and those in BOT MODE), dolls that go after whoever is closest to them, with the legs, the
// reach and the waits of a player. createBot: what one decides and does, which runs in one game only (slapfall.js says who is
// there and carries out its slaps). doll: how it looks, for everyone.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLOVE, waitOf, REACH, HIGH, HP, launch, knocksOut, outFor } from './rules.js';
import { createRunner, R, STEP, HIT_AT } from './player.js';
import { createWays, steer } from './ways.js';
import { block } from '../avatar/f6.js';
import { canvas, piece, stitch, rect, INK, CREAM, BRICK, MUSTARD, TEAL } from './cloth.js';

const rnd = (a, b) => a + Math.random() * (b - a), turned = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SIDE = REACH.side * Math.PI / 180, SEES = 46;   // (studs: how far it looks for a straight way)

// act: now(), swing(), land(who, glove, dx, dz, touch), dash(x, z), ghost(on), under(pos, w), above(v, pos), gone(), back()
export function createBot(act) {
  const I = { x: 0, z: 0, jump: false, press: false, lock: false, face: null }, out = { x: 0, y: 0, z: 0, r: 0, a: 0, hp: HP, vx: 0, vy: 0, vz: 0 }, AT = { x: 0, y: 0, z: 0 };
  const run = createRunner({ jump() {}, step() {}, wall() {}, land() { if (b.dead && !run.down) run.down = 1; } }), known = new Map(), skip = new Map(), burnt = new Map();
  let ways = null, blown = [], strikes = [], aim = null, path = null, leg = 0, hop = 0, after = '', from = 0, next = 0, sees = 0, cool = 0, looked = 0, straight = false, planned = 0, stuck = 0, aside = 0, side = 1, flips = 0, rest = 0, home = null, facing = 0;
  const b = {
    run, w: null, area: '', glove: 'default', dead: 0, away: 0, ghost: false, outUntil: 0, ice: 0,
    get held() { return b.glove === 'overkill' && b.outUntil > act.now() ? 'default' : b.glove; },
    // where it is, for the others, or null while it's away
    at: () => (b.away || !b.w ? null : { m: b.area, x: run.pos.x, y: run.pos.y, z: run.pos.z, r: run.yaw, a: run.act, hp: b.dead ? 0 : HP }),
    // the same for the screen of the one it runs for, in the shape of createTrack (player.js)
    track: {
      out, guessing: false, delay: 0, get last() { return b.away || !b.w ? null : { m: b.area, x: run.pos.x, z: run.pos.z }; }, clear() {}, add() {}, throwOff() {},
      update() { const q = run.pos, v = run.vel; out.x = q.x; out.y = q.y + run.lag; out.z = q.z; out.r = run.yaw; out.a = run.dash ? 2 : run.act; out.hp = b.dead ? 0 : HP; out.vx = v.x; out.vy = v.y; out.vz = v.z; return out; },
    },
    wear(id) { b.glove = id; b.outUntil = 0; cool = act.now() + 1500; if (b.ghost) see(); },
    put(s, wait) { run.put(s.x, s.y, s.z, s.ry || 0); run.on = null; b.dead = b.away = b.ice = 0; path = null; hop = 0; strikes = []; aim = null; sees = 0; stuck = 0; facing = s.ry || 0; from = act.now() + wait; },
    // UNDERKILL: it stands still until then
    freeze(until) { b.ice = until; strikes = []; aim = null; path = null; hop = 0; run.dash = null; },
    // it was slapped with id
    hit(id, dx, dz) {
      const L = launch(GLOVE[id].power); strikes = []; path = null; hop = 0; sees = 0; next = Math.max(next, act.now() + 250); if (knocksOut(id)) b.dead = act.now() + outFor(id);
      run.launch(dx, dz, L.up, L.out);
    },
    // it slapped UNDERKILL
    knock(dx, dz, L) { strikes = []; aim = null; path = null; hop = 0; sees = 0; run.launch(dx, dz, L.up, L.out); },
    tick,
  };
  const see = () => { b.ghost = false; cool = act.now() + GLOVE.phantom.cooldown * 1000 + rnd(500, 4000); act.ghost(false); };

  // One frame. t: the place's clock. people: [{ id, x, y, z, vx, vz, act, hidden }], everyone in its place who can be slapped.
  // grow: it's the one that works on the ways of its place in this frame
  function tick(dt, t, w, people, grow = true) {
    const n = act.now(); if (!w) return;   // (its place is being built)
    if (w !== b.w) { b.w = w; ways = w.ways || (w.ways = createWays(w)); run.enter(w); run.on = null; path = null; hop = 0; blown = []; }
    if (grow) ways.grow(2.5);
    if (b.away) { if (n < b.away) return; b.put(comeIn(people), 700); act.back(); }
    { const v = run.on; if (v && Math.hypot(v.d.x, v.d.y, v.d.z) < 4) { run.pos.x += v.d.x; run.pos.y += v.d.y; run.pos.z += v.d.z; } }
    I.x = I.z = 0; I.press = I.jump = false; I.face = null; if (aim && (aim.t -= dt) <= 0) aim = null;
    if (n < b.ice) ; else if (run.fly) { if (home) steer(run.pos, home.x, home.z, I); } else if (!run.down && !b.dead) { const who = pick(people, n); if (who) chase(who, n, dt); else { after = ''; idle(n, t); } if (aim) I.face = aim.a; }
    run.move(dt, I); run.on = run.ground ? act.under(run.pos, w) : run.on && act.above(run.on, run.pos) ? run.on : null;
    if (run.ground && !run.fly && ways.ready) home = ways.near(run.pos.x, run.pos.y, run.pos.z) || home;
    for (const s of strikes) if ((s.left -= dt) <= 0) { s.done = true; strike(s.id, people); } if (strikes.length) strikes = strikes.filter(s => !s.done);
    if (b.held === 'overkill' && !b.dead && n > from && n > b.ice) for (const p of people) { const dx = p.x - run.pos.x, dz = p.z - run.pos.z, d = Math.hypot(dx, dz); if (d < REACH.touch && Math.abs(p.y - run.pos.y) < 4.6 && !((burnt.get(p.id) || 0) > n)) { burnt.set(p.id, n + outFor('overkill') + 600); act.land(p, 'overkill', dx / (d || 1), dz / (d || 1), true); if (b.held !== 'overkill') break; } }
    geysers(t);
    if (run.pos.y < (w.place.kill ?? -70)) { b.away = n + 1600; act.gone(); } else if (b.dead && n > b.dead) { b.away = n + 900; act.gone(); }
  }
  // back into its place: somewhere with nobody right there
  function comeIn(people) { const L = b.w.place.spawns, ok = L.filter(s => !people.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 16)), l = ok.length ? ok : L; return l[Math.floor(Math.random() * l.length)]; }

  // ---------------- whom ----------------
  // The closest one it can see, and not somebody up at the Castle, where it can't get to. It stays with someone unless another is clearly closer, and leaves out for a moment whoever it can't get to.
  function pick(people, n) {
    let best = null, far = Infinity; const q = run.pos;
    for (const p of people) { if (p.hidden || (p.y > HIGH) !== (q.y > HIGH)) continue; const d = Math.hypot(p.x - q.x, p.z - q.z, (p.y - q.y) * 1.2) * (b.keen && !(p.o && p.o.bot) ? b.keen : 1) - (p.id === after ? 4 : 0) + ((skip.get(p.id) || 0) > n ? 400 : 0); if (d < far) { far = d; best = p; } }
    if (best && best.id !== after) { after = best.id; path = hop ? path : null; planned = looked = 0; sees = 0; } return best;
  }
  // the ground someone is on or over; over nothing, the last they were on
  function under(p) {
    const f = p.act < 2 ? p.y : b.w.walk.floor(p.x, p.y + 0.5, p.z, R), k = known.get(p.id) || {}; if (f > (b.w.place.kill ?? -70) + 15) { k.x = p.x; k.y = f; k.z = p.z; known.set(p.id, k); } return k.y === undefined ? p : k;
  }

  // ---------------- how it gets there ----------------
  const deep = (x, z, far) => run.pos.y - b.w.walk.floor(run.pos.x + x * far, run.pos.y + STEP, run.pos.z + z * far, R) > 6;
  function mind() {   // not over an edge: along it instead, or it stops
    if (!run.ground) return true; const m = Math.hypot(I.x, I.z); if (m < 0.05) return true; const a = Math.atan2(I.x, I.z);
    for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const x = Math.sin(a + t), z = Math.cos(a + t); if (!deep(x, z, 1.3) && !deep(x, z, 2.6)) { I.x = x * m; I.z = z * m; return !t; } } I.x = I.z = 0; return false;
  }
  const plan = (to, n) => { path = ways.path(run.pos, to, n); planned = n; leg = path && path.list[1] && path.list[1].kind === 'jump' ? 0 : 1; hop = 0; return path; };
  function follow(n, dt) {
    const L = path.list, q = run.pos; let s = L[leg]; if (!s) { path = null; return false; }
    const off = () => Math.hypot(s.x - q.x, s.z - q.z);
    if (hop) {   // on its way over
      steer(q, s.x, s.z, I); hop += dt; if (run.ground && hop > 0.15) { hop = 0; if (off() < 2.4 && Math.abs(s.y - q.y) < 2.5) leg++; else { if (s.edge) s.edge.off = n + 15000; path = null; } } return true;
    }
    while (s && s.kind !== 'jump' && off() < (L[leg + 1] && L[leg + 1].kind === 'jump' ? 0.9 : 1.5) && Math.abs(s.y - q.y) < 2.6 && (run.ground || s.kind === 'walk')) s = L[++leg]; if (!s) { path = null; return false; }
    if (s.kind === 'jump' && leg) { if (run.ground) { I.press = true; hop = 1e-3; } steer(q, s.x, s.z, I); return true; }
    if (run.ground && n > looked) {   // straight on to a later one, where nothing is in between
      looked = n + 110; let last = leg; while (last + 1 < L.length && last - leg < 8 && L[last + 1].kind === 'walk') last++;
      for (const k of new Set([last, (last + leg) >> 1, leg + 1])) if (k > leg && k <= last && s.kind === 'walk' && ways.clear(q.x, q.y, q.z, L[k].x, L[k].y, L[k].z)) { leg = k; s = L[leg]; break; }
    }
    steer(q, s.x, s.z, I, leg === L.length - 1 || (L[leg + 1] && L[leg + 1].kind === 'jump') ? 1.4 : 0.1); return true;
  }
  function chase(p, n, dt) {
    const q = run.pos, to = under(p), dx = p.x + p.vx * 0.1 - q.x, dz = p.z + p.vz * 0.1 - q.z, d = Math.hypot(dx, dz) || 0.01, up = p.y - q.y, a = Math.atan2(dx, dz), id = b.held;
    if (n < from) { I.face = a; return; }
    // a slap, a moment after they came within reach
    if (d < REACH.far - 0.9 && Math.abs(up) < REACH.high - 0.8) { sees = sees || n + rnd(80, 210); if (n >= sees && n >= next && !run.dash) { next = n + Math.max(waitOf(id), 320) * rnd(1.05, 1.3); aim = { a, t: 0.25 }; strikes.push({ left: HIT_AT, id }); act.swing(); } } else sees = 0;
    if (b.glove === 'phantom' && !b.ghost && n > cool && d > 11) { b.ghost = true; act.ghost(true); }
    if (hop) { follow(n, dt); return; }
    if (n < aside) { I.x = Math.sin(a + side * 1.7); I.z = Math.cos(a + side * 1.7); mind(); return; }
    if (n > looked) { straight = d < SEES && Math.abs(to.y - q.y) < 9 && (run.ground || straight) && ways.clear(q.x, q.y, q.z, to.x, to.y, to.z); if (straight) { looked = n + 160; path = null; } }
    if (straight || (!ways.ready && !path)) {
      if (n > flips) { flips = n + rnd(500, 1500); side = Math.random() < 0.5 ? -1 : 1; }
      if (d < 9) {   // in close: in for a slap, around them until the next one
        const ready = n >= next - 140, keep = id === 'overkill' ? 0 : ready ? 3.4 : 5.6, f = clamp((d - keep) / 1.6, -1, 1), s = side * (id === 'overkill' ? 0 : ready ? 0.3 : 0.85), x = dx / d, z = dz / d, l = Math.max(1, Math.hypot(f, s)); I.x = (x * f + z * s) / l; I.z = (z * f - x * s) / l; I.face = a;
        if (!mind()) { side = -side; flips = n + 700; } if (up > 1.6 && run.ground && ready) I.press = true;
      } else {
        I.x = dx / d; I.z = dz / d; mind();
        if (id === 'default' && b.glove === 'default' && n > cool && d > 15 && d < 27 && run.ground && !run.dash) { const x = dx / d, z = dz / d, e = ways.stroll(q.x, q.y, q.z, q.x + x * 23, q.z + z * 23); if (e === e) { cool = n + GLOVE.default.cooldown * 1000 + rnd(300, 2600); act.dash(x, z); run.blast(x, z); run.yaw = Math.atan2(x, z); } }
      }
    } else {
      if (!path || (n > planned + (path.whole ? 600 : 1500) && run.ground)) { if (run.ground || !path) plan(to, n); if (path && !path.whole && path.list.length < 3) skip.set(p.id, n + 4000); }   // (as close as it gets, and they're still out of reach)
      if (!path || !follow(n, dt)) { I.x = dx / d; I.z = dz / d; if (d < 3) I.x = I.z = 0; mind(); I.face = a; }
    }
    // held up by something: over it, and if that doesn't help another way
    const want = Math.hypot(I.x, I.z), fast = Math.hypot(run.vel.x, run.vel.z); stuck = want > 0.5 && run.ground && !run.dash && (run.bumped || fast < 5) ? stuck + dt : Math.max(0, stuck - dt * 2);
    if (stuck > 0.3 && run.ground) I.press = true; if (stuck > 1) { stuck = 0; if (path && path.list[leg] && path.list[leg].edge) path.list[leg].edge.off = n + 15000; path = null; planned = 0; aside = n + rnd(250, 500); side = -side; }
  }
  // nobody there: it strolls around, stops and looks
  function idle(n, t) {
    if (b.ghost) see(); if (hop || path) { if (!follow(n, 1 / 60)) { path = null; rest = n + rnd(2200, 5500); facing = run.yaw; } if (!hop) { I.x *= 0.42; I.z *= 0.42; } return; }
    if (n < rest || !ways.ready || !run.ground) { I.face = facing + Math.sin(t * 0.8) * 0.8; return; }
    const at = ways.near(run.pos.x, run.pos.y, run.pos.z), z = at && ways.zone(at.zone); rest = n + 1500; if (!at) return;
    for (let i = 0; i < 12; i++) { const s = ways.spots[Math.floor(Math.random() * ways.spots.length)], d = Math.hypot(s.x - at.x, s.z - at.z); if (d < 9 || d > 34 || s.slow || ways.zone(s.zone) !== z) continue; if (plan(s, n) && path.whole && !path.list.some(q => q.kind === 'jump')) return; path = null; }
  }

  // ---------------- what it does ----------------
  function strike(id, people) {   // (the same reach as a player's: strike in slapfall.js)
    const q = run.pos, yaw = aim ? aim.a : run.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw); let any = false;
    for (const p of people) {
      const x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z); if (d > REACH.far || Math.abs(p.y - q.y) > REACH.high || (d >= 1.6 && Math.abs(turned(Math.atan2(x, z), yaw)) > SIDE)) continue;
      const dx = fx * 0.55 + x / (d || 1) * 0.45, dz = fz * 0.55 + z / (d || 1) * 0.45, l = Math.hypot(dx, dz) || 1; if (knocksOut(id)) burnt.set(p.id, act.now() + outFor(id) + 600); act.land(p, id, dx / l, dz / l, false); any = true;
    }
    if (any && b.ghost) see();
  }
  function geysers(t) {
    const L = b.w.place.geysers, q = run.pos; if (!L) return;
    L.forEach((v, i) => { const n = Math.floor((t - v.first) / v.every), ph = t - v.first - n * v.every, far = Math.hypot(q.x - v.x, q.z - v.z); if (ph >= 1.1 || blown[i] === n || far >= v.r + 0.6 || q.y - v.y >= 9 || q.y <= v.y - 3 || run.down) return; blown[i] = n; const a = far > 0.4 ? Math.atan2(q.x - v.x, q.z - v.z) : run.yaw; path = null; hop = 0; run.launch(Math.sin(a), Math.cos(a), v.up, v.out || 0); });
  }
  return b;
}

// ---------------- how it looks ----------------
// A doll sewn from sackcloth: two buttons for eyes, a mouth of thread, a patch, a tuft of wool, and a key in its back that turns
// while it runs.
const SACK = '#C6A26A', DARK = '#8E6B3D', WOOL = BRICK;
let made = null;
function cloths() {
  if (made) return made;
  const seam = (g, x0, y0, x1, y1, color = CREAM, w = 4) => { const p = d => { g.beginPath(); g.moveTo(x0 + d, y0 + d); g.lineTo(x1 + d, y1 + d); }; stitch(g, p, color, w, [11, 9]); };
  const button = (g, x, y, r, c, rim) => {
    g.save(); g.shadowColor = 'rgba(20,16,10,.5)'; g.shadowBlur = 6; g.shadowOffsetY = 4; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = rim; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.stroke();
    g.strokeStyle = CREAM; g.lineWidth = r * 0.17; g.lineCap = 'round'; const e = r * 0.27; g.beginPath(); g.moveTo(x - e, y - e); g.lineTo(x + e, y + e); g.moveTo(x + e, y - e); g.lineTo(x - e, y + e); g.stroke(); g.fillStyle = '#0d1220'; for (const [a, d] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x + a * e, y + d * e, r * 0.12, 0, 7); g.fill(); } g.restore();
  };
  const sack = (g, x, y, w, h, c = SACK, seed = 3) => piece(g, rect(g, x, y, w, h), c, { box: [x, y, w, h], seed });
  made = {
    head: canvas(512, 256, g => {
      sack(g, 0, 0, 256, 256); sack(g, 256, 0, 256, 256, SACK, 6); seam(g, 128, -6, 128, 62, DARK); seam(g, 384, -6, 384, 262, DARK);
      button(g, 78, 116, 29, INK, '#3a4870'); button(g, 178, 116, 29, TEAL, '#56b8ae');
      const smile = (d = 0) => { g.beginPath(); g.moveTo(66 + d, 178 + d); g.quadraticCurveTo(128 + d, 222 + d, 190 + d, 178 + d); }; g.lineCap = 'round'; smile(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
      for (let i = 0; i <= 6; i++) { const u = i / 6, x = 66 + 124 * u, y = 178 * (1 - u) ** 2 + 2 * 222 * u * (1 - u) + 178 * u * u; g.lineWidth = 5; g.beginPath(); g.moveTo(x - (u - 0.5) * 6, y - 11); g.lineTo(x + (u - 0.5) * 6, y + 11); g.stroke(); }
    }),
    torso: canvas(512, 256, g => {
      sack(g, 0, 0, 256, 256, SACK, 5); sack(g, 256, 0, 256, 256, SACK, 12); for (const x of [128, 384]) seam(g, x, -6, x, 262, DARK); seam(g, -6, 244, 518, 244, DARK); const P = rect(g, 26, 132, 78, 74, -0.09, 6, 3), Q = rect(g, 34, 140, 62, 58, -0.09, 6, 3); piece(g, P, MUSTARD, { lift: 4, box: [20, 126, 92, 88], seed: 4 }); stitch(g, Q, INK, 4, [10, 8]);
      const H = (d = 0) => { g.beginPath(); g.moveTo(186 + d, 96 + d); g.bezierCurveTo(176 + d, 76 + d, 146 + d, 80 + d, 150 + d, 104 + d); g.bezierCurveTo(152 + d, 122 + d, 174 + d, 134 + d, 186 + d, 146 + d); g.bezierCurveTo(198 + d, 134 + d, 220 + d, 122 + d, 222 + d, 104 + d); g.bezierCurveTo(226 + d, 80 + d, 196 + d, 76 + d, 186 + d, 96 + d); g.closePath(); }; piece(g, H, BRICK, { lift: 3, box: [146, 74, 80, 74], seed: 7 }); stitch(g, H, CREAM, 3, [8, 7]);
    }),
    limb: canvas(128, 256, g => { sack(g, 0, 0, 128, 256, SACK, 8); seam(g, 64, -6, 64, 262, DARK); seam(g, -6, 222, 134, 222, DARK, 5); }),
  };
  return made;
}
// The left half of the head's and the torso's picture is their front, every other side has the right half: plain cloth.
const FRONT = [0, 0, 292.5, 559], PLAIN = [292.5, 0, 585, 559], WRAP = [PLAIN, PLAIN, PLAIN, PLAIN, FRONT, PLAIN];
// Each one of several has wool and cloth of its own color, so you can tell them apart.
const KINDS = [[WOOL, '#ffffff', '#c9b28c'], [TEAL, '#e6eee4', '#a9b8a4'], [MUSTARD, '#fff0d2', '#b39a78'], ['#6A6675', '#e2dce2', '#8f8894'], ['#6E8B45', '#eef0d6', '#a3a279'], ['#5B8FB5', '#dfe9ef', '#93a7b4'], ['#8A4B6B', '#f3dfe4', '#b08e96'], [CREAM, '#cbb596', '#8f7a5c']];
// p: a body from createPerson. i: which one of them it is. Gives back what turns its key: (dt, how fast it runs).
export function doll(p, still, i = 0) {
  const a = p.a, T = cloths(), S = a.skins, [hair, tint, legs] = KINDS[i % KINDS.length]; for (const k in S) { S[k].map = T[k === 'head' || k === 'torso' ? k : 'limb']; S[k].color.set(k.startsWith('leg') ? legs : tint); S[k].roughness = 0.95; S[k].needsUpdate = true; } a.skull.geometry = block(1.25, 1.25, 1.25, 0.16, WRAP, 'doll'); a.torso.children.find(o => o.material === S.torso).geometry = block(2, 2, 1, 0.07, WRAP, 'doll');
  const brass = new THREE.MeshStandardMaterial({ color: '#C99B3F', roughness: 0.36, metalness: 0.55 }), wool = new THREE.MeshStandardMaterial({ color: hair, roughness: 1 }), key = new THREE.Group(), tuft = new THREE.Group();
  const add = (to, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; o.userData.own = o.userData.ownMat = true; to.add(o); };
  add(key, new THREE.CylinderGeometry(0.1, 0.1, 0.62, 10), brass, 0, 0, -0.31, Math.PI / 2); add(key, new THREE.CylinderGeometry(0.2, 0.24, 0.12, 14), brass, 0, 0, -0.06, Math.PI / 2);
  for (const s of [-1, 1]) add(key, new THREE.TorusGeometry(0.27, 0.085, 8, 20), brass, s * 0.3, 0, -0.66, 0, 0, 0, 1, 0.86, 1);
  for (let i = 0; i < 7; i++) { const u = i * 0.9, r = i ? 0.2 : 0; add(tuft, new THREE.TorusGeometry(0.17, 0.05, 6, 14, Math.PI * 1.25), wool, Math.cos(u) * r, 0.1, Math.sin(u) * r, 0.25 * Math.sin(u), u, -0.4 + i * 0.13); }
  key.position.set(0, 0.1, -0.5); a.torso.add(key); tuft.position.y = 0.625; a.head.add(tuft); a.extra.push(key, tuft); p.fit();
  return (dt, speed) => { if (!still) key.rotation.z += dt * (0.9 + speed * 0.28); };
}
