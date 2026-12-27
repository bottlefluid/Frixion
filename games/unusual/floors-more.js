// Unusual Events: the other four floors where something happens to you. See floors.js for what a floor gives back.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createRider } from './riders.js';
import { shuffled } from './rules.js';

// Pop Quiz: [question, the right answer, two wrong ones]
const ASK = [
  ['How many legs does a cow have?', '4', '3', '5'], ['Which one is a fruit?', 'Tomato', 'Carrot', 'Potato'], ['What is 7 times 8?', '56', '54', '64'], ['Which planet is the largest?', 'Jupiter', 'Saturn', 'Earth'], ['How many sides does a hexagon have?', '6', '5', '8'], ['What do bees make?', 'Honey', 'Butter', 'Milk'],
  ['Which one is the fastest?', 'Cheetah', 'Horse', 'Ostrich'], ['Which ocean is the largest?', 'Pacific', 'Atlantic', 'Indian'], ['How many minutes are in 2 hours?', '120', '100', '200'], ['What color do blue and yellow make?', 'Green', 'Purple', 'Orange'], ['Which one can\'t fly?', 'Penguin', 'Owl', 'Duck'], ['How many zeros are in a million?', '6', '5', '7'],
  ['What is frozen water called?', 'Ice', 'Steam', 'Dew'], ['Which animal has eight legs?', 'Spider', 'Ant', 'Beetle'], ['How many days are in a leap year?', '366', '365', '364'], ['What is half of 90?', '45', '40', '50'], ['Which one is a string instrument?', 'Violin', 'Flute', 'Trumpet'], ['Where do penguins live in the wild?', 'Antarctica', 'Greenland', 'Alaska'],
  ['How many players of one team are on a soccer field?', '11', '10', '9'], ['What does a caterpillar turn into?', 'Butterfly', 'Beetle', 'Spider'], ['Which metal is liquid at room temperature?', 'Mercury', 'Iron', 'Tin'], ['How many strings does a normal guitar have?', '6', '5', '8'], ['What is 100 minus 37?', '63', '73', '67'], ['Which month is the shortest?', 'February', 'April', 'June'],
];

export function more({ room, spots, between, clamp, smooth, lattice, INDOOR }) {
  // ---------------- Don't Wake Him ----------------
  function giant(k, { r, secs, still }) {
    room(k, { w: 72, d: 74, h: 36, wall: '#8c86b0', floor: '#c79a68', two: '#bd9060', size: 9, trim: '#6a5f8a' }); const skin = '#e8b48c', wood = '#8a5a3c';
    // the bed along the far wall, his head on the left
    k.box(0, 0, -60, 66, 5, 24, wood); k.box(-34, 0, -60, 3, 17, 25, wood); k.box(34, 0, -60, 3, 10, 25, wood); k.box(0, 5, -60, 64, 4, 23, '#f3f0e6'); k.box(-25, 9, -60, 13, 3, 20, '#ffffff'); k.ball(9, 6, -60, 50, 13, 19, '#5b8fd8'); k.ball(29, 7, -60, 9, 13, 15, '#5b8fd8'); k.solid(9, 5, -60, 48, 12, 18, { cam: false });
    k.ground(-20, -44, 14, -14, 0.05, '#c8574c', { size: 5, two: '#d3695e' }); for (const [x, z, a] of [[20, -30, 0.3], [27, -33, 0.1]]) { k.box(x, 0, z, 5, 1, 10, '#6fb36a', { ry: a }); k.ball(x, 0.4, z - 1.6, 5.4, 3.6, 6.4, '#6fb36a', { ry: a }); k.solid(x, 0, z, 5, 3, 9); } k.box(-29, 0, -38, 9, 9, 9, wood); k.cyl(-29, 9, -38, 1, 5, '#d8b25a'); k.cyl(-29, 13, -38, 4, 5, '#f2e0b0');
    k.ball(29, 0, -12, 8, 8, 8, '#e0a13a'); k.solid(29, 0, -12, 6, 7, 6); for (const [x, c] of [[-31, '#d8443a'], [-26, '#4f86d9']]) k.box(x, 0, -10, 4.6, 4.6, 4.6, c);
    const head = k.moving(b => { b.ball(0, -7, 0, 14, 14, 13, skin); b.ball(1, -2.4, 6.6, 3.4, 3.2, 3.6, '#dc9d75'); b.ball(-1, -5.6, 5.4, 6, 1.6, 2, '#b8745a'); for (const s of [-1, 1]) b.box(s * 3.4, 3.1, 5.6, 3.2, 0.7, 0.8, '#6d4630'); b.ball(-1.5, 3, -0.6, 13, 7, 12, '#d8443a'); b.ball(-9.5, 4.5, -0.4, 3.6, 3.6, 3.6, '#ffffff'); }); head.position.set(-24, 17.5, -57); head.rotation.set(-0.35, 0.42, 0);
    const lids = k.moving(b => { for (const s of [-1, 1]) b.box(s * 3.4, 1.1, 6.1, 2.9, 0.35, 0.5, '#6d4630'); }, { shadow: false }), eyes = k.moving(b => { for (const s of [-1, 1]) { b.ball(s * 3.4, 0, 5.4, 3.2, 2.8, 2, '#ffffff'); b.ball(s * 3.4, 0.6, 6.3, 1.3, 1.5, 0.7, '#20242c'); } }, { shadow: false }); head.add(lids, eyes);
    const shoe = k.moving(b => { b.box(0, -0.5, 0, 2.6, 0.6, 5.4, '#6fb36a'); b.ball(0, -0.5, 1, 2.8, 2.2, 3.4, '#6fb36a'); }); shoe.visible = false;
    // when he's awake: [he stirs, his eyes are open, they shut again]
    const up = []; for (let t = 5; t < secs - 5;) { const a = t + between(r, 1.2, 4.2), o = a + between(r, 0.75, 1.15), z = o + between(r, 1.9, 3); if (z > secs - 1.2) break; up.push([a, o, z]); t = z + 1.4; } let hit = null, snore = 0, was = '';
    return { sky: { ...INDOOR, top: '#33304a', bottom: '#33304a', hemi: 1.45, sun: 1 }, music: null, tell: t => ({ awake: up.some(q => t >= q[0] - 0.1 && t < q[2]) }), loose: [...lattice(r, -18, 30, -44, -24, 9), ...lattice(r, -20, 20, -22, -10, 5)], out: [[-10, -7, 0.6], [11, -7, -0.6], [-15, -8, 0.8]],
      update(t, dt, me) {
        const u = up.find(q => t >= q[0] && t < q[2]), mode = !u ? 'sleep' : t < u[1] ? 'stir' : 'awake'; if (mode !== was) { if (mode === 'stir') me.sfx('wake', { volume: 0.5 }); if (mode === 'awake') me.sfx('scare', { volume: 0.18 }); was = mode; } eyes.visible = mode === 'awake'; lids.visible = !eyes.visible;
        head.rotation.x = -0.35 + (mode === 'sleep' ? (still ? 0 : Math.sin(t * 1.6) * 0.03) : mode === 'stir' ? 0.12 : 0.2); head.position.y = 17.5 + (mode === 'sleep' ? (still ? 0 : Math.sin(t * 1.6) * 0.3) : 1); if (mode === 'sleep' && t > 0 && t - snore > 3.9) { snore = t; me.sfx('snore', { volume: 0.7 }); } if (t < snore) snore = 0;
        if (mode === 'awake' && t > u[1] + 0.3 && me.alive && !me.inside && !me.still && hit !== u) { hit = u; shoe.t = 0; shoe.visible = true; me.sfx('whoosh'); }
        if (shoe.visible) { shoe.t += dt; const q = Math.min(1, shoe.t / 0.36), p = me.pos; shoe.position.set(-24 + (p.x + 24) * q, 18 + (p.y + 3 - 18) * q + Math.sin(q * Math.PI) * 5, -52 + (p.z + 52) * q); shoe.rotation.set(shoe.t * 14, shoe.t * 5, 0); if (q >= 1) { shoe.visible = false; me.sfx('thud', { at: p }); if (me.alive) me.hurt(35, { x: p.x + 24, z: p.z + 52, up: 26, out: 26, falling: true }); } }
      } };
  }

  // ---------------- Night Shift ----------------
  function night(k, { r, secs, still }) {
    const X = [-21, 0, 21], Z = [-6, -36, -66], W = 60, D = 71.8; room(k, { w: W, d: D, h: 17, wall: '#8c9a94', floor: '#b9c0ba', two: '#aab3ad', size: 5, trim: '#4d5a55', ceil: '#6d7a75' });
    const goods = ['#d8574c', '#e8b83c', '#4f86d9', '#5fae66', '#e8e2d2', '#c8793f']; for (const x of [-11, 11]) for (const z of [-21, -51]) { k.box(x, 0, z, 8, 10, 20, '#5d6a66', { solid: false }); k.solid(x, 0, z, 10.2, 10, 20); for (const s of [-1, 1]) for (let row = 0; row < 3; row++) { k.box(x + s * 4.4, 0.9 + row * 3.1, z, 1, 0.25, 19.6, '#8c9a94', { solid: false }); for (let i = 0; i < 7; i++) k.box(x + s * 4.5, 1.15 + row * 3.1, z - 8.1 + i * 2.7, 0.9, 1.3 + ((i * 5 + row * 3) % 3) * 0.35, 2, goods[(i + row * 2 + (s > 0 ? 3 : 0)) % 6], { solid: false }); } }
    for (const s of [-1, 1]) k.box(s * 28, 0, -36.9, 4, 4.4, 69.8, '#e8ece8').box(s * 28, 4.4, -36.9, 4, 0.2, 69.8, '#a9c9d6', { solid: false }).box(s * 25.94, 0, -36.9, 0.1, 1, 69.8, '#5d6a66', { solid: false }); k.sign('Exit', 0, 12.6, -0.6, 7, 2.6, { ry: Math.PI, back: '#2f8a4c' });
    // the Cleaner and his cart. They go from crossing to crossing of the aisles.
    const make = () => { const m = k.moving(b => { b.cyl(0, 0, 0, 1.3, 5, '#2b3a55', {}); b.ball(0, 4.3, 0, 2.7, 1.8, 2.3, '#2b3a55'); b.ball(0, 5.6, 0.1, 1.9, 2.3, 1.9, '#e9e6dc'); for (const s of [-1, 1]) { b.ball(s * 0.42, 6.75, 0.92, 0.42, 0.5, 0.3, '#14171d'); b.box(s * 1.3, 2.7, 1.1, 0.55, 0.55, 2.6, '#2b3a55'); } b.box(0, 6.1, 0.96, 0.9, 0.12, 0.2, '#14171d'); b.cyl(0, 7.4, 0, 1.15, 0.7, '#2b3a55'); b.box(0, 1, 3.4, 3.2, 2.2, 3, '#e8b83c'); b.box(0, 3.1, 2, 3.2, 0.3, 0.3, '#8d95a3'); for (const s of [-1, 1]) { b.box(s * 1.5, 1.4, 2, 0.25, 1.8, 0.25, '#8d95a3'); b.ball(s * 1.3, 0, 2.4, 0.5, 1, 1, '#14171d'); b.ball(s * 1.3, 0, 4.5, 0.5, 1, 1, '#14171d'); } b.cyl(1.1, 1.4, 3.4, 0.12, 6.6, '#b98350', { rz: 0.12 }); b.ball(0.7, 7.6, 3.4, 1.5, 1.1, 1.5, '#e9e6dc'); });
      const lamp = k.moving(b => b.ball(0, 0, 0, 1, 0.9, 1, '#ff4a38'), { glow: true, shadow: false }); lamp.position.set(-1, 3.2, 4.2); m.add(lamp); const l = new THREE.PointLight('#ff4a38', 130, 26, 1.3); l.position.set(0, 5, 5.5); m.add(l); m.visible = false; return m; };
    const route = (from, i, j) => { const l = [[X[i], Z[j]]]; let last = null; while (l.length < 60) { const go = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && a < 3 && b >= 0 && b < 3 && !(last && a === last[0] && b === last[1])); last = [i, j]; [i, j] = go[Math.floor(r() * go.length)]; l.push([X[i], Z[j]]); } return { from, l, m: make(), wait: 0, yaw: 0 }; };
    const men = [route(1.5, 1, 2), route(secs * 0.5, r() < 0.5 ? 0 : 2, 2)], where = (c, s) => { let i = 0; for (;;) { const a = c.l[i], b = c.l[i + 1]; if (!b) return [a[0], a[1], 0, 1]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= d) return [a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d, (b[0] - a[0]) / d, (b[1] - a[1]) / d]; s -= d; i++; } };
    let near = 0; return { sky: { top: '#0b0e13', bottom: '#0b0e13', fog: [14, 62], sun: 0.05, hemi: 0.5, dark: true }, music: 'dark', loose: [[-21, 0, -20], [21, 0, -20], [-21, 0, -52], [21, 0, -52], [0, 0, -24], [0, 0, -50], [-11, 0, -36], [11, 0, -36], [-21, 0, -66], [21, 0, -66]], out: [[-8, -4, 0], [8, -4, 0], [-11, -5, 0]],
      update(t, dt, me) {
        for (const c of men) { const s = t - c.from; c.m.visible = s > -0.5; if (!c.m.visible) continue; const [x, z, dx, dz] = where(c, Math.max(0, 15 * s + 0.045 * s * s)), want = Math.atan2(dx, dz); c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * (1 - Math.exp(-dt * 12)); c.m.position.set(x, still ? 0 : Math.abs(Math.sin(t * 9)) * 0.12, z); c.m.rotation.y = c.yaw;
          c.wait -= dt; near -= dt; const d = Math.hypot(me.pos.x - x - dx * 2, me.pos.z - z - dz * 2); if (near < 0 && d < 45) { near = 0.42; me.sfx('squeak', { at: { x, y: 0, z }, volume: 1.4, pitch: 0.7 + Math.random() * 0.2 }); }
          if (d < 5.3 && c.wait < 0 && me.pos.y < 7 && me.alive && !me.inside && t > 0) { c.wait = 2; me.sfx('scare', { volume: 0.5 }); const a = me.pos.x - x, b = me.pos.z - z; me.hurt(45, { x: a || dx, z: b || dz, up: 28, out: 34 }); } }
      } };
  }

  // ---------------- Pop Quiz ----------------
  function quiz(k, { r, still, low }) {
    const goo = -9; room(k, { w: 66, d: 62, h: 24, wall: '#5a3f78', ground: false, ceil: '#3c2a52' }); k.ground(-5.5, -1, 5.5, 0, 0, '#8d95a3'); k.quad([-33, goo, 0], [33, goo, 0], [33, goo, -62], [-33, goo, -62], '#8fd14f', { glow: true });
    const walk = k.mover(b => b.box(0, 0, 0, 62, 1.4, 14, '#e8dcc6'), 62, 1.4, 14.4, { shadow: false }), hue = ['#dc4f45', '#e8b83c', '#3f7ad1'], pads = hue.map((c, i) => ({ x: -21 + i * 21, m: k.mover(b => { b.box(0, 0, 0, 14, 1.4, 14, c); b.box(0, 1.4, 0, 11, 0.06, 11, '#fbf7ee'); }, 14, 1.4, 14, { shadow: false }), s: k.sign('', -21 + i * 21, 5.5, -34.5, 15, 6, { back: c }) }));
    k.box(25, goo, -54, 12, 17.6, 12, '#7a5a9c'); const host = createRider(k.root, 'tele', { still, low }); host.put(25, 8.6, -53, -0.35); const board = k.sign('', -6, 17.6, -61.5, 46, 10, { back: '#20242c' }), list = shuffled(ASK, r).slice(0, 4).map(q => ({ q: q[0], a: shuffled([1, 2, 3], r), text: q })); let was = '';
    const two = s => { if (s.length < 26) return s; const w = s.split(' '); let a = ''; while (a.length < s.length / 2) a += (a ? ' ' : '') + w.shift(); return a + '\n' + w.join(' '); };
    return { sky: { ...INDOOR, top: '#2a1d3c', bottom: '#2a1d3c' }, music: 'disco', loose: [], tell: t => { const q = list[Math.floor(Math.max(0, t - 2) / 12)]; return { right: q ? q.a.indexOf(1) : 1 }; }, fall: 35, kill: goo - 2, fell: me => me.sfx('splash'), out: [[-10, -6, 0], [10, -6, 0], [-14, -7, 0]], dispose: () => host.dispose(),
      update(t, dt, me) {
        const n = Math.floor((t - 2) / 12), q = t < 2 ? null : list[n], a = t - 2 - n * 12, ask = q && a < 8, drop = q && a >= 8 && a < 10.6, key = !q ? (t < 2 ? 'hi' : 'end') : n + (ask ? 'a' : drop ? 'b' : 'c');
        if (key !== was) { was = key; board.draw(!q ? (t < 2 ? 'Stand on the right answer' : 'That is all for today') : two(q.q)); pads.forEach((p, i) => p.s.draw(q ? q.text[q.a[i]] : '')); if (ask) { me.sfx('ding', { volume: 0.4 }); host.hop(); } if (drop && t < 50) me.sfx(q.a.some((x, i) => x === 1 && Math.abs(me.pos.x - pads[i].x) < 8 && Math.abs(me.pos.z + 24.5) < 8) ? 'right' : 'wrong', { volume: 0.6 }); }
        const low2 = s => (drop ? Math.min(16, 55 * s * s) : q && a >= 10.6 ? 16 * (1 - smooth((a - 10.6) / 0.6)) : 0), sink = low2(a - 8); walk.to(0, -1.4 - sink, -8.2); pads.forEach((p, i) => p.m.to(p.x, -1.4 - (q && q.a[i] === 1 ? 0 : sink), -24.5)); for (const s of pads) s.s.position.y = 5.5; host.update(dt, t, me.pos, drop);
        if (ask && a > 5 && Math.floor(a) !== Math.floor(a - dt)) me.sfx('tick', { volume: 0.7 });
      } };
  }

  // ---------------- Recycling Day ----------------
  function belt(k, { r, secs }) {
    const W = 36, D = 64, END = -58; room(k, { w: W, d: D, h: 26, wall: '#8f9aa6', floor: '#3a4048', ceil: '#6d7783' }); const way = t => (t < 0 ? 0 : 9 * t + 0.1 * t * t), fast = t => (t < 0 ? 0 : 9 + 0.2 * t);
    for (let i = 0; i < 8; i++) k.box((i % 2 ? 1 : -1) * (W / 2 - 0.2), 11, -4 - i * 7.5, 0.4, 5, 5, i % 4 < 2 ? '#e8b83c' : '#20242c', { solid: false }); for (const s of [-1, 1]) k.box(s * (W / 2 - 0.5), 0, -D / 2, 1, 2.4, D, '#e8b83c', { solid: false });
    const lines = k.moving(b => { for (let i = 0; i < 10; i++) b.quad([-W / 2 + 1, 0.05, -i * 6.4 - 1.4], [W / 2 - 1, 0.05, -i * 6.4 - 1.4], [W / 2 - 1, 0.05, -i * 6.4 - 2.6], [-W / 2 + 1, 0.05, -i * 6.4 - 2.6], '#565e69'); }, { shadow: false });
    const rolls = [0, 1].map(i => { const m = k.moving(b => { b.cyl(0, -W / 2, 0, 3.6, W, '#5b6472'); for (let j = 0; j < 9; j++) for (let a = 0; a < 6; a++) { const q = a / 6 * 6.283 + (j % 2) * 0.5; b.box(Math.cos(q) * 3.9, -W / 2 + 2 + j * 4 - 0.8, Math.sin(q) * 3.9, 1.5, 1.6, 1.5, '#d8443a', { ry: -q }); } }), o = k.live(new THREE.Group()); m.rotation.z = Math.PI / 2; o.add(m); o.position.set(0, i ? 9.4 : 1, END - 2.5); return { o, m }; }); k.sign('Crusher', 0, 17.5, -D + 0.5, 18, 4.4, { back: '#d8443a' });
    const kinds = [b => { b.box(0, 0, 0, 5.6, 5.6, 5.6, '#b98350'); for (const y of [0.3, 4.5]) b.box(0, y, 0, 5.9, 0.8, 5.9, '#9a6a3c'); }, b => { b.box(0, 0, 0, 5.4, 5.4, 5.4, '#8fa0b5'); b.box(0, 1.5, 2.7, 4, 2.4, 0.2, '#20242c'); }, b => { b.cyl(0, 0, 0, 2.8, 5.6, '#4f9a5c'); for (const y of [1.2, 3.8]) b.cyl(0, y, 0, 2.95, 0.5, '#3d7a47'); }];
    const list = []; let lane = 1; for (let t = 2.5; t < secs - 3.5; t += 1.15 - 0.55 * t / secs) { lane = (lane + 1 + Math.floor(r() * 3)) % 4; list.push({ at: t, x: -12.6 + lane * 8.4 + between(r, -1, 1), z: -between(r, 4.5, 14), k: Math.floor(r() * 3), y: between(r, -0.3, 0.3) }); }
    const pool = kinds.map(make => Array.from({ length: 7 }, () => k.mover(make, 5.6, 5.6, 5.6))), dark = spots(k, 4); let burn = 0;
    return { sky: { ...INDOOR, top: '#2c3238', bottom: '#2c3238' }, music: 'rush', rain: true, loose: [[-10, 0, -20], [10, 0, -26], [0, 0, -33], [-9, 0, -40], [9, 0, -44], [0, 0, -49]], out: [[-13, -4, 0], [13, -4, 0], [-9, -4, 0]], wind: (p, t) => (t > 0 && t < secs && p.z < -1.2 && p.y < 0.5 ? [0, -fast(t)] : null),
      update(t, dt, me) {
        lines.position.z = -(way(Math.min(t, secs)) % 6.4) + 1; rolls.forEach((q, i) => { q.o.rotation.x = (i ? 1 : -1) * Math.max(0, t) * 2.6; }); const n = [0, 0, 0], used = new Set(); let d = 0; for (const s of dark) s.off();
        list.forEach(c => { const a = t - c.at; if (a < -1 || t > secs + 0.6) return; const z = c.z - (way(t) - way(c.at)) * (a > 0 ? 1 : 0); if (z < END - 1) { if (!c.gone) { c.gone = true; if (t - c.at < 8) { me.sfx('shred', { at: { x: c.x, y: 0, z: END }, volume: 0.6 }); me.puff({ x: c.x, y: 5, z: END }, ['#b98350', '#8fa0b5', '#4f9a5c'][c.k], 7, 14, 0.7); } } return; }
          const i = n[c.k]++, m = pool[c.k][i % 7]; used.add(m); if (a < 0 && d < 4) dark[d++].at(c.x, c.z, 3.4, 0.12 + 0.3 * (a + 1)); if (m.c !== c) { m.c = c; m.jump(c.x, 60, c.z, c.y); } m.to(c.x, a < 0 ? -a * 34 : 0, z, c.y);
          if (a >= 0 && !c.done) { c.done = true; if (a < 0.4) { me.sfx('thud', { at: { x: c.x, y: 0, z }, volume: 0.5 }); if (me.alive && !me.inside && Math.abs(me.pos.x - c.x) < 3.4 && Math.abs(me.pos.z - c.z) < 3.4 && me.pos.y < 5) me.hurt(15, { x: me.pos.x - c.x || 0.2, z: -1, up: 18, out: 16, falling: true }); } } });
        for (const l of pool) for (const m of l) if (!used.has(m) && m.y > -100) { m.c = null; m.jump(0, -500, 0); }
        burn -= dt; if (me.alive && burn < 0 && t > 0 && t < secs && me.pos.z < END + 2.2 && me.pos.z > -D) { burn = 1; me.sfx('shred'); me.inside2(); me.hurt(45); }
      } };
  }
  return { giant, night, quiz, belt };
}
