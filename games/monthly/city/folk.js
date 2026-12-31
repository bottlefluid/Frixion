// Lost City: who is there besides you. The stone Watchers, the two people at the camp, and small things that fly off.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createPerson, dress, cleanLook } from '../../slapfall/player.js';
import { createGiants } from './things.js';
import { mossy } from './nature.js';
import * as R from './rules.js';
const { PI, sin, cos, min, max, abs, hypot, atan2, exp, random } = Math, TAU = PI * 2, A = new THREE.Vector3(), B = new THREE.Vector3(), near1 = (a, b) => atan2(sin(b - a), cos(b - a)), clamp = (v, a, b) => max(a, min(b, v));

// ---------------- stones that fly off and lie there for a while ----------------
export function createRubble(k, scene) {
  const make = ['#c2b48c', '#a89a76', '#8d8468'].map((c, i) => { const m = k.moving(b => b.soft(0, -0.45, 0, 0.9 + i * 0.2, 0.8, 0.8, 0.2, c, { of: 'stone', solid: false }), { fine: 0.6 }); m.removeFromParent(); return m; }), l = [];
  return {
    burst(at, n = 10, s = 1, floor = at.y) { for (let i = 0; i < n; i++) { const o = l.length < 60 ? { m: make[i % 3].clone() } : l.shift(); const a = random() * TAU, v = 5 + random() * 12; scene.add(o.m); Object.assign(o, { x: at.x + cos(a) * s, y: at.y + random() * 5 * s, z: at.z + sin(a) * s, vx: cos(a) * v, vy: 8 + random() * 16, vz: sin(a) * v, r: random() * 6, t: 0, s: (0.5 + random() * 0.9) * s, f: floor }); o.m.scale.setScalar(o.s); o.m.visible = true; l.push(o); } },
    tick(dt) { for (let i = l.length - 1; i >= 0; i--) { const o = l[i]; o.t += dt; if (o.t > 9) { o.m.removeFromParent(); l.splice(i, 1); continue; } o.vy -= 70 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < o.f + 0.35 * o.s) { o.y = o.f + 0.35 * o.s; o.vy = abs(o.vy) > 7 ? -o.vy * 0.3 : 0; o.vx *= exp(-dt * 14); o.vz *= exp(-dt * 14); } else o.r += dt * 9; o.m.position.set(o.x, o.y, o.z); o.m.rotation.set(o.r, o.r * 0.7, 0); o.m.scale.setScalar(o.s * min(1, (9 - o.t) * 1.4)); } },
    clear() { for (const o of l) o.m.removeFromParent(); l.length = 0; },
  };
}

// ---------------- the Watchers ----------------
// list: [{ x, y, z, big, ry }], place: { walk, wetAt }. H: { hurt(n, from), free() true: they leave you alone, night() }
export function createWatchers(g, k, scene, H, rubble) {
  const make = [createGiants(k, mossy, { scale: 1.02, moss: 0.9, fine: g.low ? 1.6 : 0.8 }), createGiants(k, mossy, { big: 1, club: 1, scale: 1.55, moss: 0.8, eye: '#ff9a4a', fine: g.low ? 1.8 : 0.9 })], all = [], see = g.low ? 130 : 230; let place = null;
  function add(q, i) { const big = q.big ? 1 : 0, T = R.WATCHER[big ? 'big' : 'small'], v = make[big](); const o = { i, big, T, v, root: v.root, x: q.x, y: q.y, z: q.z, ry: q.ry, h: { x: q.x, y: q.y, z: q.z, ry: q.ry }, hp: T.hp, mode: q.awake ? 'hunt' : 'sleep', t: 0, sp: 0, hit: 0, lost: 0, shake: 0, side: 0, stuck: 0, r: big ? 2.3 : 1.5, reach: big ? 6.6 : 4.6, held: q.held }; scene.add(v.root); all.push(o); return o; }
  const wake = (o, quiet) => { if (o.mode === 'sleep' || o.mode === 'home') { o.mode = 'wake'; o.t = 0; o.lost = 0; if (!quiet) g.sfx.play('stone', { at: o, volume: 1, pitch: o.big ? 0.7 : 1 }); } };
  const go = (o, tx, tz, sp, dt) => {
    let a = atan2(tx - o.x, tz - o.z) + o.side; o.ry += clamp(near1(o.ry, a), -dt * 4, dt * 4); const f = max(0, cos(near1(o.ry, a))), v = sp * f; o.sp += (v - o.sp) * min(1, dt * 6); A.set(o.x, o.y, o.z); B.set(o.x + sin(o.ry) * o.sp * dt, o.y, o.z + cos(o.ry) * o.sp * dt); const fl = place.walk.floor(B.x, o.y + 2.4, B.z, 0.5); if (fl < o.y - 5 || place.wetAt(B.x, B.z) > fl + 3) { o.sp = 0; o.stuck += dt; } else { const x0 = o.x, z0 = o.z; place.walk.slide(B, A, { r: o.r, h: 7, step: 2.4, lift: true, rise: false }); o.x = B.x; o.z = B.z; const y = place.walk.floor(o.x, B.y + 0.6, o.z, 0.8); o.y += (y - o.y) * min(1, dt * 12); if (hypot(o.x - x0, o.z - z0) < sp * dt * 0.3 && f > 0.7) o.stuck += dt; else o.stuck = max(0, o.stuck - dt * 2); }
    if (o.stuck > 0.35) { o.stuck = 0; o.side = o.side ? 0 : (random() < 0.5 ? -1 : 1) * 1.1; o.sideT = 0.9; } if (o.side && (o.sideT -= dt) < 0) o.side = 0;
  };
  const inWay = o => { const p = g.run.pos; A.set(o.x, o.y + 6, o.z); B.set(p.x - o.x, p.y + 3.5 - o.y - 6, p.z - o.z); const d = B.length(); return place.walk.ray(A, B.divideScalar(d || 1), d) < d - 1.5; };
  function one(o, dt) {
    const p = g.run.pos, dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz), dy = p.y - o.y, off = H.free(), T = o.T; o.t += dt; let want = 0, hit = 0; o.shake = max(0, o.shake - dt * 3);
    if (o.mode === 'dead') { if (o.t > 200 && d > 90) { Object.assign(o, o.h, { hp: T.hp, mode: 'sleep', t: 0 }); o.root.visible = true; } return; }
    if (o.mode === 'sleep') { if (d > see) { o.root.visible = false; return; } o.root.visible = true; if (!off && !o.held && H.night() > 0.6 && d < T.see * 0.6 && abs(dy) < 9 && !inWay(o)) wake(o); }
    else if (o.mode === 'wake') { o.shake = max(o.shake, 0.5); if (o.t > 1.1) o.mode = 'hunt'; }
    else if (o.mode === 'hunt') {
      if (off || d > T.see * 2.1 || abs(dy) > 11) o.lost += dt * (off ? 9 : 1); else o.lost = max(0, o.lost - dt); if (o.lost > 5) { o.mode = 'home'; o.lost = 0; } else { if (d > o.reach * 0.8) go(o, p.x, p.z, T.speed, dt); else { o.sp *= exp(-dt * 8); o.ry += clamp(near1(o.ry, atan2(dx, dz)), -dt * 5, dt * 5); } want = o.sp; if (d < o.reach && abs(dy) < 7) { o.mode = 'wind'; o.t = 0; g.sfx.play('stone', { at: o, volume: 0.6, pitch: o.big ? 0.8 : 1.3 }); } }
    } else if (o.mode === 'wind') { o.sp *= exp(-dt * 8); const w = o.big ? 0.8 : 0.58; hit = min(1, o.t / (w * 0.8)); if (o.t < w * 0.7) o.ry += clamp(near1(o.ry, atan2(dx, dz)), -dt * 3, dt * 3); if (o.t > w) { o.mode = 'hit'; o.t = 0; const a = abs(near1(o.ry, atan2(dx, dz))); g.sfx.play('thud', { at: o, volume: 1, pitch: o.big ? 0.7 : 1 }); g.puffs.burst(A.set(o.x + sin(o.ry) * o.reach * 0.7, o.y + 0.3, o.z + cos(o.ry) * o.reach * 0.7), '#c9bd98', o.big ? 12 : 6, 8, 0.5); if (d < 30) g.kick(o.big ? 0.9 : 0.4); if (d < o.reach + 0.9 && a < 1.1 && abs(dy) < 6) H.hurt(T.hit, o); } }
    else if (o.mode === 'hit') { hit = max(0, 1 - o.t / 0.14); if (o.t > 0.95) { o.mode = 'hunt'; o.t = 0; } }
    else if (o.mode === 'hurt') { if (o.t > (o.big ? 0.12 : 0.4)) { o.mode = 'hunt'; o.t = 0; } }
    else if (o.mode === 'home') { const hx = o.h.x - o.x, hz = o.h.z - o.z; if (hypot(hx, hz) < 1.6 || o.t > 60) { if (o.t > 60) { o.x = o.h.x; o.z = o.h.z; o.y = o.h.y; } o.sp = 0; o.ry += near1(o.ry, o.h.ry) * min(1, dt * 3); if (abs(near1(o.ry, o.h.ry)) < 0.05) { o.mode = 'sleep'; o.hp = T.hp; } } else { go(o, o.h.x, o.h.z, T.speed * 0.6, dt); want = o.sp; } if (!off && d < T.see * 0.5 && abs(dy) < 8 && o.t > 3 && !o.held) o.mode = 'hunt'; }
    o.root.visible = d < see * 1.4; const s = o.v.pose(dt, { speed: want, hit, sleep: o.mode === 'sleep' ? 1 : 0, look: o.mode === 'sleep' || o.mode === 'home' ? 0 : clamp(near1(o.ry, atan2(dx, dz)), -0.7, 0.7), lean: o.mode === 'hit' ? 0.2 : o.mode === 'hurt' ? -0.16 : 0 }); if (want > 1) { const st = s > 0; if (st !== o.st) { o.st = st; g.sfx.play('stomp', { at: o, volume: o.big ? 0.9 : 0.5, pitch: o.big ? 0.75 : 1.1 }); if (d < 26) g.kick(o.big ? 0.16 : 0.05); } }
    const j = g.still ? 0 : o.shake; o.root.position.set(o.x + (random() - 0.5) * 0.16 * j, o.y, o.z + (random() - 0.5) * 0.16 * j); o.root.rotation.y = o.ry;
  }
  return {
    all, wake, add, enter(p) { place = p; }, set(list) { for (const o of all) o.root.removeFromParent(); all.length = 0; list.forEach((q, i) => add(q, i)); },
    tick(dt) { for (const o of all) one(o, dt); }, clear() { this.set([]); }, awake: () => all.filter(o => ['wake', 'hunt', 'wind', 'hit', 'hurt'].includes(o.mode)).length,
    // something was taken at (x, z)
    alarm(p, r = 46, n = 2) { let c = 0; for (const o of all.slice().sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))) { if (c >= n || hypot(o.x - p.x, o.z - p.z) > r) break; if (o.mode === 'sleep' && abs(o.y - p.y) < 14) { wake(o); c++; } } return c; },
    // the machete: whoever stands in front of you within reach
    strike(p, yaw, n = 1) { let q = null, best = 99; for (const o of all) { if (o.mode === 'dead') continue; const dx = o.x - p.x, dz = o.z - p.z, d = hypot(dx, dz) - o.r; if (d < 4.6 && d < best && abs(near1(yaw, atan2(dx, dz))) < 1.2 && abs(o.y - p.y) < 6) { best = d; q = o; } } if (!q) return false; if (H.free() && q.mode === 'sleep') return false;
      q.hp -= n; q.shake = 1; A.set(q.x - sin(yaw) * q.r, q.y + 4, q.z - cos(yaw) * q.r); g.puffs.burst(A, '#d9cda6', 7, 9, 0.25); rubble.burst(A, 2, 0.4, q.y); g.sfx.play('chip', { at: q, pitch: 0.9 + random() * 0.2 }); if (q.hp <= 0) { this.fall(q); return true; } if (q.mode === 'sleep' || q.mode === 'home') { wake(q, true); q.mode = 'hurt'; q.t = 0; } else if (!q.big || q.mode === 'hunt') { q.mode = 'hurt'; q.t = 0; } q.lost = 0; return true; },
    fall(q) { q.mode = 'dead'; q.t = 0; q.root.visible = false; rubble.burst(q, q.big ? 24 : 14, q.big ? 1.5 : 1, q.y); g.puffs.burst(A.set(q.x, q.y + 3, q.z), '#c9bd98', 22, 12, 0.8); g.sfx.play('crumble', { at: q }); g.kick(0.5); if (H.fell) H.fell(q); },
    dispose() { this.set([]); },
  };
}

// ---------------- people ----------------
const N = { solid: false }, F = { of: 'fur', solid: false }, C = { of: 'cloth', solid: false };
export const PEOPLE = {
  mara: { name: 'Mara', c: ['#b97d56', '#d8c69a', '#d8c69a', '#6a5a40'], head(b) { b.ball(0, 0.72, -0.04, 1.42, 0.72, 1.42, '#2c211b', { ...F, n: 12, dome: true }); b.box(0, -0.1, -0.52, 1.3, 1.1, 0.42, '#2c211b', { ...F, cut: 0.12 }); b.tube([[0, 0.5, -0.7], [0.1, -0.3, -0.95], [0, -1.3, -0.8]], [0.26, 0.24, 0.08], '#2c211b', { ...F, n: 7, bend: 3 }); b.lathe(0, 1.02, 0, [[1.35, 0], [1.4, 0.1], [0.82, 0.18], [0.78, 0.7], [0.4, 0.86], [0, 0.88]], '#c9ab6e', { ...C, n: 16 }); b.lathe(0, 1.16, 0, [[0.84, 0], [0.83, 0.2]], '#8a3a30', { ...C, n: 16 }); }, body(b) { b.box(0, -1.05, 0, 2.1, 0.3, 1.1, '#5a3a24', { ...C, ...N }); b.box(0.62, -1.3, 0.56, 0.5, 0.6, 0.28, '#7a4e30', { ...C, ...N, cut: 0.05 }); b.tube([[-0.9, 0.95, 0.4], [0, 0, 0.62], [0.9, -0.9, 0.5]], 0.09, '#7a4e30', { of: 'cloth', n: 5 }); b.box(0.9, -1.1, 0.2, 0.6, 0.9, 0.9, '#8a5a34', { ...C, ...N, cut: 0.08 }); b.box(0, 0.55, 0.5, 1, 0.5, 0.16, '#8a3a30', { ...C, ...N, cut: 0.06 }); } },
  ruben: { name: 'Ruben', c: ['#8a5a3c', '#3f7f86', '#8a5a3c', '#4d5a4a'], head(b) { b.box(0, -0.52, 0.42, 0.9, 0.5, 0.42, '#8f8a82', { ...F, cut: 0.14 }); b.ball(0, 0.62, -0.06, 1.36, 0.6, 1.36, '#8f8a82', { ...F, n: 12, dome: true }); b.lathe(0, 0.86, -0.04, [[0.74, 0], [0.8, 0.3], [0.62, 0.56], [0, 0.62]], '#d9d2bd', { ...C, n: 14 }); b.box(0, 0.86, 0.7, 0.9, 0.09, 0.6, '#d9d2bd', { ...C, ...N, cut: 0.04 }); }, body(b) { b.box(0, -1.05, 0, 2.08, 0.26, 1.08, '#cbb487', { ...C, ...N }); for (let i = 0; i < 3; i++) b.box(0, 0.5 - i * 0.5, 0.51, 2.04, 0.18, 0.06, '#e3e0d0', { ...C, ...N, cut: 0 }); b.tube([[-0.7, 1, 0.3], [0, 0.6, 0.6], [0.7, 1, 0.3]], 0.1, '#cbb487', { of: 'cloth', n: 5 }); } },
};
export function somebody(g, k, scene, id, at) {
  const L = PEOPLE[id], q = createPerson(scene, { name: L.name, glove: null, still: g.still, low: g.low }), [s, a, b, c] = L.c; dress(q, cleanLook({ colors: { head: s, torso: a, armL: b, armR: b, legL: c, legR: c }, wear: [] }), async () => null, () => true).catch(() => {}); const put = (fn, to) => { const m = k.moving(fn, { fine: g.low ? 0.8 : 0.4 }); m.removeFromParent(); to.add(m); }; put(L.head, q.a.joints.head); put(L.body, q.a.torso); q.tag.draw(L.name, null, 100); let ry = at.ry; const o = { id, name: L.name, ...at, p: q, wave: 0 };
  o.tick = (dt, t) => { const p = g.mode === 'play' ? g.run.pos : g.camera.position, d = hypot(p.x - o.x, p.z - o.z); q.root.visible = d < 170; if (!q.root.visible) return; let to = at.ry; if (d < 18 && g.mode === 'play') to = atan2(p.x - o.x, p.z - o.z); if (d < 26 && !o.near && g.mode === 'play') o.wave = t + 1.6; o.near = d < 40 && (o.near || d < 26); ry += near1(ry, to) * (1 - exp(-dt * 6)); q.animate(dt, t + at.x, { speed: 0, act: 0, emote: o.wave > t ? 'wave' : null, lean: 0, tilt: 0, ground: 0 }); q.place(o, ry, 0, g.camera.position); };
  return o;
}
