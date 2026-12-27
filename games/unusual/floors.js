// Unusual Events: every floor. A floor begins at the elevator's door (z = 0) and goes on to -z. BUILD[id](k, o) builds it and
// returns what it needs:
//   sky { top, bottom, fog, sun, hemi, dark }   music   loose: where bottlecaps lie, [x, y, z] or a function of t
//   update(t, dt, me): t is the time since the doors opened, before that it's below 0   uses: what you can use with E
//   tell(t): what is asked right now, for the test scripts
//   shed: the color of the elevator's house on an open floor   out: where characters go   water(t)   wind(pos, t)   kill, fall
// Everything that happens comes from o.r (chance that is the same for everyone) and t, so all players see the same.
import { shuffled } from './rules.js';
import { more } from './floors-more.js';
import { calmFloors } from './floors-calm.js';

export const DAY = { top: '#5fa8dc', bottom: '#cfe8f2', fog: [120, 420], sun: 1.9, hemi: 1.5 }, INDOOR = { top: '#2a2f3a', bottom: '#2a2f3a', sun: 1.2, hemi: 1.75 };
export const between = (r, a, b) => a + r() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// A room in front of the door: w wide, d deep, h high.
export function room(k, { w, d, h, wall, floor, two, size = 4, trim, ceil = '#f4ead6', ground = true }) {
  if (ground) k.ground(-w / 2, -d, w / 2, 0, 0, floor, { size: two ? size : 0, two }); k.walls(-w / 2, -d, w / 2, 0, ground ? 0 : -30, ground ? h : h + 30, wall, { holes: [{ side: 's', from: -5.5, to: 5.5, h: ground ? 9.5 : 39.5 }] }); k.ceil(-w / 2, -d, w / 2, 0, h, ceil);
  if (trim) { k.strip(-w / 2, -d, w / 2, 0, 0, 1.4, trim, 0.06, 'nwe'); k.strip(-w / 2, -d, -6.3, 0, 0, 1.4, trim, 0.06, 's'); k.strip(6.3, -d, w / 2, 0, 0, 1.4, trim, 0.06, 's'); }
  for (const s of [-1, 1]) k.box(s * 5.9, 0, -0.2, 0.8, 10.3, 0.4, '#d8b25a', { solid: false }); k.box(0, 9.5, -0.2, 12.6, 0.8, 0.4, '#d8b25a', { solid: false });
}
// a dark round spot on the ground, for what is about to land there
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export function spots(k, n) {
  const geo = k.keep(new THREE.CircleGeometry(1, 28)), l = []; geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < n; i++) { const m = k.live(new THREE.Mesh(geo, k.keep(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false })))); m.visible = false; m.renderOrder = 2; l.push({ off() { m.visible = false; }, at(x, z, r, o, y = 0.06) { m.visible = true; m.position.set(x, y, z); m.scale.set(r, 1, r); m.material.opacity = o; } }); } return l;
}
export const lattice = (r, x0, x1, z0, z1, n, y = 0) => Array.from({ length: n }, () => [between(r, x0, x1), y, between(r, z0, z1)]);

// ---------------- Raining Cows ----------------
function cowShape(b) {
  b.box(0, 1.5, 0, 3, 2.7, 4.6, '#fbf7ee'); for (const [x, z] of [[-1, 1.7], [1, 1.7], [-1, -1.7], [1, -1.7]]) { b.box(x, 0, z, 0.8, 1.6, 0.8, '#fbf7ee'); b.box(x, 0, z, 0.86, 0.45, 0.86, '#2a2622'); }
  b.box(0.6, 2.7, -0.7, 1.9, 1.54, 1.9, '#2a2622'); b.box(-1.1, 1.9, 1.1, 0.84, 1.3, 1.4, '#2a2622'); b.box(0, 3, 3, 2, 2, 1.7, '#fbf7ee'); b.box(0, 2.9, 3.95, 2.1, 0.95, 0.5, '#f0a9ab'); b.box(0.55, 4, 3, 0.92, 1.04, 1.74, '#2a2622');
  for (const s of [-1, 1]) { b.box(s * 0.55, 4.15, 3.88, 0.3, 0.4, 0.1, s > 0 ? '#ffffff' : '#20242c'); b.box(s * 1.35, 4.2, 2.8, 0.8, 0.4, 0.5, '#2a2622'); b.box(s * 0.75, 5, 2.8, 0.25, 0.55, 0.25, '#e9dcc3'); } b.box(0, 1.6, -2.4, 0.25, 2, 0.25, '#2a2622');
}
function cows(k, { r, secs }) {
  const W = 34, D = 62, F = '#e9dcc3'; k.ground(-120, -150, 120, 60, 0, '#7cb865'); k.ground(-W, -D, W, 0, 0.03, '#84c26c', { size: 8.5, two: '#7bb963' });
  for (const s of [-1, 1]) { k.box(s * (W + 0.5), 1.4, -D / 2, 0.4, 0.7, D, F, { solid: false }); k.box(s * (W + 0.5), 3, -D / 2, 0.4, 0.7, D, F, { solid: false }); k.solid(s * (W + 0.5), 0, -D / 2, 1, 40, D, { cam: false }); for (let i = 0; i <= 6; i++) k.box(s * (W + 0.5), 0, -i * D / 6, 0.9, 4.4, 0.9, F, { solid: false }); k.box(s * (W + 10.8) / 2, 1.4, 0, W - 10.8, 0.7, 0.4, F, { solid: false }); k.box(s * (W + 10.8) / 2, 3, 0, W - 10.8, 0.7, 0.4, F, { solid: false }); k.solid(s * (W + 10.8) / 2, 0, 0.6, W - 10.8, 40, 1, { cam: false }); }
  k.box(0, 1.4, -D - 0.5, W * 2, 0.7, 0.4, F, { solid: false }); k.box(0, 3, -D - 0.5, W * 2, 0.7, 0.4, F, { solid: false }); k.solid(0, 0, -D - 0.5, W * 2, 40, 1, { cam: false }); for (let i = 1; i < 8; i++) k.box(-W + i * W / 4, 0, -D - 0.5, 0.9, 4.4, 0.9, F, { solid: false });
  for (const [x, z, s] of [[-52, -30, 1.2], [50, -52, 1.4], [-30, -88, 1.5], [18, -92, 1.1], [58, -14, 1]]) { k.cyl(x, 0, z, 1.6 * s, 9 * s, '#8a5a3c', { solid: false }); k.ball(x, 6 * s, z, 15 * s, 14 * s, 15 * s, '#5b9a50'); } for (const [x, z] of [[-26, -52], [25, -20]]) k.cyl(x, 0, z, 3, 4.4, '#e6c66a');
  const list = []; for (let t = 2.2; t < secs - 9; t += 0.55 - 0.3 * t / secs) list.push({ at: t, x: between(r, -W + 3, W - 3), z: between(r, -D + 4, -5), y: r() * 6.28, aim: list.length % 5 === 4 });
  const N = 14, herd = Array.from({ length: N }, () => k.mover(cowShape, 3.4, 4.3, 5.4)), dark = spots(k, N + 1), big = k.mover(b => cowShape(b), 17, 21, 27), boss = { x: between(r, -12, 12), z: between(r, -40, -24), at: secs - 4.5 }; big.mesh.scale.setScalar(5);
  const land = (c, x, z, R, n, t, me) => { if (c.done) return; c.done = true; if (t - c.at > 0.4) return; me.sfx('thud', { at: { x, y: 0, z }, volume: n > 40 ? 1 : 0.7, pitch: n > 40 ? 0.6 : 1 }); me.sfx('moo', { at: { x, y: 0, z }, volume: 0.6, pitch: n > 40 ? 0.45 : 0.9 + (x + 40) % 7 / 20 }); me.puff({ x, y: 0.5, z }, '#cbbf9e', n > 40 ? 26 : 7, n > 40 ? 26 : 11, n > 40 ? 1 : 0.5); if (n > 40) me.kick(2.4); const dx = me.pos.x - x, dz = me.pos.z - z; if (me.alive && !me.inside && Math.hypot(dx, dz) < R && me.pos.y < 8) me.hurt(n, { x: dx || 0.1, z: dz || 0.1, up: 34, out: n > 40 ? 44 : 26, falling: true }); };
  return { sky: DAY, music: 'sunny', shed: '#b5473c', rain: true, loose: lattice(r, -W + 4, W - 4, -D + 5, -8, 8), out: [[-15, -8, 1.2], [16, -9, -1.2], [-19, -14, 1.5]],
    update(t, dt, me) {
      for (let s = 0; s < N; s++) { herd[s].seen = false; dark[s].off(); }
      list.forEach((c, i) => { const a = t - c.at, s = i % N; if (a < -1.5 || a > 3.2) return; const m = herd[s]; if (c.aim && !c.set && a < -1.2 && me.alive && !me.inside) { c.set = true; c.x = clamp(me.pos.x, -W + 3, W - 3); c.z = clamp(me.pos.z, -D + 4, -5); }
        if (a < 0) { dark[s].at(c.x, c.z, 1.2 + 2.6 * smooth((a + 1.5) / 1.5), 0.1 + 0.32 * (a + 1.5) / 1.5); if (a > -1) { m.seen = true; m.mesh.scale.set(1, 1, 1); if (m.y > -100 && m.i === i) m.to(c.x, -a * 78, c.z, c.y); else m.jump(c.x, -a * 78, c.z, c.y); m.i = i; } return; }
        land(c, c.x, c.z, 4.4, 35, t, me); const q = a < 0.35 ? 1 - Math.sin(a / 0.35 * Math.PI) * 0.35 : 1, out = clamp((3.2 - a) / 0.25, 0.01, 1); m.mesh.scale.set((2 - q) * out, q * out, (2 - q) * out); m.seen = true; if (m.i === i) m.to(c.x, 0, c.z, c.y); else { m.i = i; m.jump(c.x, 0, c.z, c.y); } if (out < 1 && !c.poof) { c.poof = true; me.puff({ x: c.x, y: 2, z: c.z }, '#fbf7ee', 6, 9, 0.5); } });
      for (const m of herd) if (!m.seen && m.y > -100) { m.i = -1; m.jump(0, -500, 0); }
      const a = t - boss.at; if (a < -4) { if (big.y > -100) big.jump(0, -500, 0); dark[N].off(); } else { dark[N].at(boss.x, boss.z, 4 + 12 * smooth((a + 4) / 4), a < 0 ? 0.12 + 0.3 * (a + 4) / 4 : 0.2); const y = Math.max(0, -a * 60); if (a < 0) big.to(boss.x, y, boss.z, 0.4); else { land(boss, boss.x, boss.z, 16, 70, t, me); big.to(boss.x, 0, boss.z, 0.4); const q = a < 0.6 ? 1 - Math.sin(a / 0.6 * Math.PI) * 0.25 : 1; big.mesh.scale.set(5 * (2 - q), 5 * q, 5 * (2 - q)); } }
    } };
}

// ---------------- Bath Time ----------------
const TUB = 13.2, bathAt = (t, secs) => (t < 5 ? -1 : t < 33 ? (t - 5) / 28 * TUB : t < secs - 6 ? TUB : Math.max(-1, TUB - (t - secs + 6) / 4.6 * (TUB + 1)));
function bath(k, { secs, still }) {
  room(k, { w: 64, d: 60, h: 34, wall: '#a9d3d6', floor: '#f3f5f4', two: '#dbe6e6', size: 6, trim: '#6fa9b0' }); const W = '#fbfbf8', wood = '#b98350';
  k.box(-14, 0, -14, 10, 3, 6.5, '#ee9fb4'); k.box(-14, 3, -14, 5, 0.12, 2.6, '#e487a0', { solid: false }); k.box(-23, 0, -27, 11, 6, 8.5, '#f2cf55'); for (const [x, z, s] of [[-26, -29, 1.4], [-21, -25, 1], [-23, -28, 1.8], [-19.500, -29.500, 1.2]]) k.cyl(x, 5.97, z, s / 2, 0.06, '#d9b23c', { solid: false });
  k.box(-7, 8.300, -40, 11, 1.2, 11, wood); for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) k.cyl(-7 + x, 0, -40 + z, 0.7, 8.3, '#9a6a3c'); k.cyl(10, 0, -46, 6, 11.5, '#e6d3a8'); for (let i = 0; i < 4; i++) k.cyl(10, 1.5 + i * 2.6, -46, 6.08, 0.5, '#cdb683', { solid: false }); k.cyl(10, 11.500, -46, 6.3, 0.7, '#cdb683');
  k.cyl(25, 0, -39, 2.4, 11.5, W); k.box(25, 11.500, -39, 14, 4, 12, W); k.box(25, 15.42, -39, 10.5, 0.1, 8.5, '#cfe3e6', { solid: false }); k.cyl(30.5, 15.500, -39, 0.5, 3, '#8d95a3', { solid: false }); k.box(29.2, 18, -39, 3, 0.7, 0.9, '#8d95a3', { solid: false }); k.box(31.8, 19, -39, 0.3, 11, 12, '#8d95a3', { solid: false }); k.box(31.7, 19.6, -39, 0.3, 9.8, 10.8, '#dff1f3', { solid: false });
  k.box(-9, 18, -56.500, 32, 1, 7, wood); [[-22, '#e0574f', 5], [-18, '#5b8fd8', 6.5], [-3, '#6fb36a', 5.5]].forEach(([x, c, h]) => { k.cyl(x, 19, -57.5, 1.5, h, c); k.cyl(x, 19 + h, -57.5, 0.7, 1, W, { solid: false }); });
  // the tap on the left wall, hot
  k.box(-30.5, 20, -12, 3, 3, 3, '#8d95a3', { solid: false }); k.box(-27.8, 20.6, -12, 4, 1.8, 1.8, '#8d95a3', { solid: false }); k.box(-26.7, 18.6, -12, 1.8, 2.2, 1.8, '#8d95a3', { solid: false }); k.cyl(-30.5, 23, -12, 1.8, 0.9, '#d8443a', { solid: false }); k.sign('Hot', -31.6, 27, -12, 6, 2.4, { ry: Math.PI / 2, back: '#d8443a' });
  const wet = k.keep(new THREE.MeshLambertMaterial({ color: '#7fc4d8', transparent: true, opacity: 0.66, depthWrite: false })), sheet = (w, d, z) => { const m = k.live(new THREE.Mesh(k.keep(new THREE.PlaneGeometry(w, d)), wet)); m.rotation.x = -Math.PI / 2; m.position.z = z; m.renderOrder = 3; return m; }, sea = sheet(64, 60, -30);
  const jet = k.moving(b => b.cyl(0, 0, 0, 0.7, 1, '#9ad6e6', {}), { shadow: false }); const ducks = [[-3, -22, 0], [16, -20, 2], [-24, -46, 4], [22, -12, 1]].map(([x, z, a]) => ({ x, z, a, m: k.mover(b => { b.ball(0, 0, 0, 5.4, 3.6, 6.4, '#f2c33c'); b.ball(0, 2.6, 2.1, 3, 3, 3, '#f2c33c'); b.box(0, 3.7, 3.7, 1.3, 0.5, 1.1, '#e8803a'); for (const s of [-1, 1]) b.ball(s * 0.85, 4.2, 3.2, 0.45, 0.55, 0.45, '#20242c'); }, 4.6, 3.5, 5.4) }));
  let burn = 0; return { sky: INDOOR, music: 'sunny', loose: [[-14, 3, -14], [-23, 6, -27], [-7, 9.5, -40], [10, 12.2, -46], [25, 15.5, -41], [-12, 19, -55], [2, 19, -55], [-26, 0, -52]], out: [[-9, -6, 0.6], [11, -7, -0.6], [18, -7, -0.9]], water: t => bathAt(t, secs),
    update(t, dt, me) {
      const y = bathAt(t, secs), rises = t > 3.6 && t < 33; sea.visible = y > -0.6; sea.position.y = y + (still ? 0 : Math.sin(t * 1.7) * 0.05); jet.visible = rises; jet.position.set(-26.7, Math.max(0, y), -12); jet.scale.set(1, 18.8 - Math.max(0, y), 1); if (rises && !still && Math.random() < dt * 9) me.puff({ x: -26.7, y: Math.max(0, y) + 0.3, z: -12 }, '#d9eef3', 1, 7, 0.4);
      for (const d of ducks) { const q = t * 0.22 + d.a, on = clamp(y / 3, 0, 1); d.m.to(d.x + Math.sin(q) * 5 * on, Math.max(0, y - 0.9) + (still ? 0 : Math.sin(t * 1.9 + d.a) * 0.14 * on), d.z + Math.cos(q * 1.3) * 4 * on, d.a + q * 0.8 * on); }
      burn -= dt; if (me.alive && !me.inside && y > 0.1 && me.pos.y < y - 0.5 && burn < 0) { burn = 0.5; me.hurt(5); me.sfx('hiss', { volume: 0.7 }); }
    } };
}

// ---------------- Color Call ----------------
const HUES = [['Red', '#dc4f45'], ['Blue', '#3f7ad1'], ['Yellow', '#f0c23a'], ['Green', '#4fae5e']], ROUND = 7.3, FIRST = 2.4, WAIT = [3.7, 3.3, 3, 2.7, 2.4, 2.1], MANY = [9, 8, 6, 5, 4, 3];
function colors(k, { r }) {
  room(k, { w: 50, d: 51, h: 22, wall: '#3a4256', ground: false, ceil: '#2a3040' }); k.ground(-5.5, -1, 5.5, 0, 0, '#8d95a3');
  const mats = HUES.map(h => k.keep(new THREE.MeshLambertMaterial({ color: h[1] }))), plain = k.keep(new THREE.MeshLambertMaterial({ color: '#e6e8ec' })), tiles = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) tiles.push({ x: -20 + i * 8, z: -5.2 - j * 8.2, m: k.mover(b => b.box(0, 0, 0, 7.8, 1.2, 7.8, '#ffffff'), 7.98, 1.2, 8.18, { shadow: false }) });
  const rounds = WAIT.map((w, n) => { const hue = Math.floor(r() * 4), at = shuffled(tiles.map((_, i) => i), r), c = []; at.forEach((q, i) => { c[q] = i < MANY[n] ? hue : (hue + 1 + Math.floor(r() * 3)) % 4; }); return { hue, c, w }; });
  const board = k.sign('', 0, 13, -50.8, 30, 9, { back: '#20242c' }), back = k.sign('', 0, 14.6, -0.5, 14, 4.2, { ry: Math.PI, back: '#20242c' }), show = (t, b) => { board.draw(t, b); back.draw(t, b); }; let was = -1, fell = -1; k.ceil(-25, -51, 25, 0, -26, '#20242c');
  return { sky: { ...INDOOR, top: '#1b1f2a', bottom: '#1b1f2a', hemi: 1.7 }, music: 'disco', loose: [], tell: t => { const n = Math.floor((t - FIRST) / ROUND), q = rounds[n]; return { hue: q ? mats[q.hue].color.getHexString() : '' }; }, fall: 50, kill: -20, out: [[-9, -5, 0], [9, -5, 0], [-12, -5, 0]],
    update(t, dt, me) {
      const n = Math.floor((t - FIRST) / ROUND), q = rounds[n], a = t - FIRST - n * ROUND; if (!q || t < FIRST) { show(t < FIRST ? 'Ready' : 'Done', '#20242c'); tiles.forEach(p => { p.m.mesh.material = plain; p.m.to(p.x, -1.2, p.z); }); return; }
      const drop = a - q.w, down = drop > 0 && drop < 2.3; if (was !== n) { was = n; me.sfx('ding', { volume: 0.4 }); } if (down && fell !== n) { fell = n; me.sfx('drop'); } if (drop < 0) show(HUES[q.hue][0], HUES[q.hue][1]); else if (!down) show('', '#20242c');
      tiles.forEach((p, i) => { const ok = q.c[i] === q.hue; p.m.mesh.material = drop < 2.3 ? mats[q.c[i]] : plain; const back = clamp((drop - 2.3) / 0.35, 0, 1); p.m.mesh.visible = !(drop > 0.9 && drop < 2.3 && !ok); p.m.to(p.x, -1.2 - (ok ? 0 : down ? Math.min(40, 60 * drop * drop) : drop >= 2.3 ? 9 * (1 - back) : 0), p.z); });
    } };
}
export const BUILD = { cows, bath, colors, ...more({ room, spots, between, clamp, smooth, lattice, DAY, INDOOR }), ...calmFloors({ room, between, clamp, smooth, INDOOR }) };
