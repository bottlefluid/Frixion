// Unusual Events: the floors where nothing can hurt you, and the two shops. See floors.js for what a floor gives back.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createRider } from './riders.js';
import { signOf } from './rules.js';

export function calmFloors({ room, INDOOR }) {
  // ---------------- Tea at Nana's ----------------
  function tea(k, { r, still, low }) {
    room(k, { w: 46, d: 40, h: 17, wall: '#d99a7c', floor: '#a9744a', two: '#a06c43', size: 6, trim: '#7a4a2c' }); k.ground(-13, -30, 13, -10, 0.05, '#4f7f78', { size: 0 }); k.ground(-11, -28, 11, -12, 0.08, '#5f938b');
    k.cyl(0, 0, -20, 1.2, 3, '#7a4a2c'); k.cyl(0, 3, -20, 6.4, 0.6, '#8a5a3c'); k.cyl(0, 3.6, -20, 4.8, 0.05, '#fbf7ee', { solid: false }); k.ball(0, 3.65, -20, 2.4, 2.1, 2.4, '#5b8fd8'); k.ball(0, 5.5, -20, 0.6, 0.6, 0.6, '#d8b25a'); k.cyl(1.4, 4.2, -20, 0.22, 1.4, '#5b8fd8', { rz: -0.8 });
    k.box(-18, 0, -20, 6, 2.4, 13, '#c8574c'); k.box(-20.7, 0, -20, 2, 6, 13, '#b34b41'); for (const z of [-26, -14]) k.box(-18, 0, z, 6, 3.8, 1.6, '#b34b41'); k.box(12, 0, -20, 5, 2.4, 6, '#c8574c'); k.box(14.2, 0, -20, 1.4, 6.6, 6, '#b34b41');
    k.box(0, 0, -38.6, 13, 10, 2.8, '#c9c2b4'); k.box(0, 0.5, -37.1, 7, 5.6, 0.2, '#2a2622', { solid: false }); k.box(0, 10, -38.2, 15, 0.8, 4, '#7a4a2c', { solid: false }); k.box(0, 0.4, -37.2, 4.6, 0.8, 1.2, '#6d4630', { solid: false }); const fire = [0, 1, 2].map(i => { const m = k.moving(b => b.cyl(0, 0, 0, 0.9 - i * 0.12, 2.6, ['#f2a23a', '#e8653a', '#f6cf5a'][i], { cone: true }), { glow: true, shadow: false }); m.position.set(-1.3 + i * 1.3, 1, -36.9); return m; });
    k.box(18, 0, -36.8, 4, 13, 3, '#7a4a2c'); k.cyl(18, 10.500, -35.35, 1.35, 0.1, '#fbf7ee', { rx: Math.PI / 2, solid: false }); const swing = k.moving(b => { b.box(0, -4, 0, 0.16, 4, 0.1, '#d8b25a'); b.ball(0, -4.8, 0, 1.3, 1.3, 0.3, '#d8b25a'); }); swing.position.set(18, 8.8, -35.2); for (const [x, c] of [[-13, '#5b8fd8'], [-8.5, '#6fb36a']]) { k.box(x, 9, -39.7, 3.6, 4.4, 0.3, '#d8b25a', { solid: false }); k.box(x, 9.35, -39.6, 2.9, 3.7, 0.3, c, { solid: false }); }
    const nana = createRider(k.root, 'nana', { still, low }); nana.put(6.6, 0, -25, -0.6); const what = [['heal', 'Warm all the way down.'], ['jumpy', 'Your feet feel light.'], ['fast', 'That was strong tea.'], ['tiny', 'Everything looks bigger now.']], first = Math.floor(r() * 4);
    const cups = [[-4, -17.6], [4, -17.6], [-4.2, -22.2], [3.2, -23.6]].map(([x, z], i) => { const m = k.moving(b => { b.cyl(0, 0, 0, 1, 0.12, '#fbf7ee'); b.cyl(0, 0.12, 0, 0.62, 0.8, '#fbf7ee'); b.cyl(0, 0.86, 0, 0.5, 0.08, '#8a5a3c'); }); m.position.set(x, 3.62, z); return { m, x, z, w: what[(i + first) % 4], full: true }; });
    return { sky: { ...INDOOR, top: '#3a2a26', bottom: '#3a2a26', hemi: 1.65 }, music: 'tea', loose: [[-18, 2.4, -20], [12, 2.4, -20], [-19, 0, -6], [19, 0, -8], [-15, 0, -35], [9, 0, -34]], out: [[-9, -5, 0.5], [10, -5, -0.5], [14, -7, -0.7]], dispose: () => nana.dispose(),
      uses: [...cups.map(c => ({ x: c.x * 1.7, z: -20 + (c.z + 20) * 1.8, r: 5, label: 'Drink', ok: () => c.full, run(me) { c.full = false; c.m.visible = false; me.sfx('sip'); if (c.w[0] === 'heal') me.heal(100); else me.effect(c.w[0], c.w[0] === 'fast' ? 20 : 25); me.say(c.w[1]); nana.hop(); } })), { x: 6.6, z: -25, r: 5, label: 'Talk', run: me => { me.talk(nana); } }],
      update(t, dt, me) { nana.line = nana.line || 0; nana.update(dt, t, me.pos, false); swing.rotation.z = still ? 0 : Math.sin(t * 3.1) * 0.22; fire.forEach((f, i) => { f.scale.y = still ? 1 : 0.85 + 0.25 * Math.sin(t * 7 + i * 2.1); }); if (t > 1 && !nana.hi) { nana.hi = true; me.bubble('f:nana', 'Sit down, dear. The tea is hot.', nana); } } };
  }

  // ---------------- The Other Elevator ----------------
  // The same elevator again, behind a pane of glass, and in it somebody who does what you do. For a while.
  function mirror(k, { n }) {
    const G = -14, B = -28, X = 10; k.ground(-X, B, X, 0, 0, '#8d95a3', { size: 4, two: '#868e9c' }); k.walls(-X, B, X, 0, 0, 12, '#c9ced6', { holes: [{ side: 's', from: -5.5, to: 5.5, h: 9.5 }, { side: 'n', from: -5.5, to: 5.5, h: 9.5 }] }); k.ceil(-X, B, X, 0, 12, '#dfe3e8'); for (const z of [-0.2, B + 0.2]) { for (const s of [-1, 1]) k.box(s * 5.9, 0, z, 0.8, 10.3, 0.4, '#d8b25a', { solid: false }); k.box(0, 9.5, z, 12.6, 0.8, 0.4, '#d8b25a', { solid: false }); }
    const F = B - 17; k.ground(-X, F, X, B, 0, '#b5473c', { size: 5, two: '#a83f35' }); k.walls(-X, F, X, B, 0, 12, '#e9dcc3', { skip: 's' }); k.ceil(-X, F, X, B, 12, '#f4ead6'); k.strip(-X, F, X, B, 0, 4, '#8a5a3c', 0.06, 'nwe'); for (const s of [-1, 1]) k.box(s * (X - 0.3), 4.2, B - 8.5, 0.5, 0.4, 15, '#d8b25a', { solid: false });
    k.solid(0, 0, G, X * 2, 12, 0.5); const glass = k.live(new THREE.Mesh(k.keep(new THREE.PlaneGeometry(X * 2, 12)), k.keep(new THREE.MeshBasicMaterial({ color: '#bfe0ea', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })))); glass.position.set(0, 6, G); for (const s of [-1, 1]) k.box(s * (X - 0.2), 0, G, 0.4, 12, 0.6, '#8d95a3', { solid: false }); k.box(0, 0, G, X * 2, 0.4, 0.6, '#8d95a3', { solid: false });
    const no = String(signOf(n)), num = k.sign(no, 0, 11, B + 0.1, 3.6, 1.4, { back: '#1c2028', color: '#ffb347' }); num.scale.x = -1; num.material.side = THREE.DoubleSide;
    let you = null, at = { x: 0, y: 0, z: B - 8 }, yaw = 0, said = 0; const STOP = 14, OVER = 23;
    return { sky: { ...INDOOR, top: '#23272f', bottom: '#23272f' }, music: null, loose: [[-7, 0, -11], [7, 0, -11], [-7, 0, -4], [7, 0, -4]], out: [[-8, -4, 0.4], [8, -4, -0.4], [-8, -8, 0.6]], dispose: () => you && you.dispose(),
      update(t, dt, me) {
        if (t < -1) return; if (!you) { you = me.cloneOf(k.root); } const p = me.pos, C = me.camera; let act = 0, speed = 0, emote = null;
        if (t < STOP || (t > OVER + 3)) { at.x = p.x; at.y = p.y; at.z = 2 * G - p.z; yaw = Math.PI - me.yaw; act = me.act > 2 ? 0 : me.act; speed = me.speed; emote = me.emote; } else { const o = t >= OVER, dx = p.x - at.x, dz = p.z - at.z; if (o && said < 2) { said = 2; me.sfx('scare', { volume: 0.45 }); at.x = p.x > 0 ? p.x - 5 : p.x + 5; at.z = Math.min(-2, p.z); } const w = Math.atan2(dx, dz); yaw += Math.atan2(Math.sin(w - yaw), Math.cos(w - yaw)) * (1 - Math.exp(-dt * 4)); at.y = 0; if (t > STOP + 2.5 && t < STOP + 6.5) emote = 'wave'; if (!said) { said = 1; } }
        you.root.visible = !me.dead && !(t > OVER + 1.3 && t < OVER + 3.2); you.tag.visible = false; if (t > OVER + 1.3 && said === 2) { said = 3; me.sfx('flick'); } you.animate(dt, t, { speed, act, emote, lean: 0, tilt: 0, ground: 0 }); you.place(at, yaw, 0, C.position);
      } };
  }

  // ---------------- Nothing ----------------
  // A white room with a chair. The chair comes closer whenever you don't look at it.
  function nothing(k) {
    room(k, { w: 50, d: 50, h: 24, wall: '#f4f4f2', floor: '#e9e9e6', ceil: '#ffffff' }); const chair = k.mover(b => { b.box(0, 2, 0, 3, 0.4, 3, '#c8793f'); b.box(0, 2.4, -1.3, 3, 3.4, 0.4, '#c8793f'); for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) b.box(x, 0, z, 0.35, 2, 0.35, '#b0672f'); }, 3, 2.4, 3), V = new THREE.Vector3(), at = { x: 0, z: -42, ry: 0 }; let hid = 0;
    return { sky: { top: '#ffffff', bottom: '#ffffff', sun: 0.9, hemi: 2.1 }, music: null, loose: [[-18, 0, -40]], out: [[-9, -6, 0.5], [9, -6, -0.5], [13, -7, -0.5]],
      update(t, dt, me) {
        V.set(at.x, 2, at.z).project(me.camera); const seen = V.z < 1 && Math.abs(V.x) < 1.15 && Math.abs(V.y) < 1.3, dx = me.pos.x - at.x, dz = me.pos.z - at.z, d = Math.hypot(dx, dz); hid = seen ? 0 : hid + dt;
        if (!seen && hid > 0.35 && d > 6.5 && t > 1 && !me.inside) { hid = 0; const s = Math.min(6, d - 5.5); at.x += dx / d * s; at.z += dz / d * s; at.ry = Math.atan2(dx, dz); me.sfx('squeak', { at: { x: at.x, y: 0, z: at.z }, pitch: 0.4 }); chair.jump(at.x, 0, at.z, at.ry); } else chair.to(at.x, 0, at.z, at.ry);
      } };
  }

  // ---------------- the shops ----------------
  const HUE = ['#d8574c', '#e8b83c', '#4f86d9', '#5fae66', '#e8e2d2'];
  function corner(k, { still, low }) {
    room(k, { w: 48, d: 36, h: 16, wall: '#6f9a8a', floor: '#e6dcc6', two: '#d6c9ae', size: 4, trim: '#3f5a54' }); k.box(0, 0, -25, 24, 4, 4, '#8a5a3c'); k.box(0, 4, -25, 25, 0.5, 4.8, '#d8b25a'); k.box(0, 0, -35, 40, 10, 1.6, '#6d4630'); for (let row = 0; row < 3; row++) { k.box(0, 1.6 + row * 2.8, -34, 40, 0.3, 2.4, '#8a5a3c', { solid: false }); for (let i = 0; i < 14; i++) k.box(-18.2 + i * 2.8, 1.9 + row * 2.8, -33.9, 1.7, 1.2 + ((i * 3 + row) % 3) * 0.35, 1.3, HUE[(i * 2 + row) % 5], { solid: false }); }
    for (const x of [-17, 17]) { k.box(x, 0, -13, 5, 5.6, 11, '#8a5a3c'); for (let i = 0; i < 4; i++) k.box(x, 5.6, -17 + i * 2.7, 3, 1.2 + (i % 2) * 0.5, 1.7, HUE[(i + (x > 0 ? 2 : 0)) % 5], { solid: false }); } k.box(9, 4.5, -25, 2.6, 2, 2.2, '#5b6472', { solid: false }); k.sign('Corner Shop', 0, 13.2, -35.6, 20, 3.4, { back: '#3f5a54' });
    const moe = createRider(k.root, 'moe', { still, low }); k.box(0, 0, -29.6, 24, 2.8, 4, '#6d4630'); moe.put(0, 2.8, -28.9, 0); return { sky: { ...INDOOR, hemi: 1.8 }, music: 'lobby', out: [[-9, -5, 0.4], [9, -5, -0.4], [-9, -9, 0.6]], dispose: () => moe.dispose(), uses: [{ x: 0, z: -21.5, r: 12, label: 'Shop', run: me => { moe.hop(); me.shop(); } }],
      update(t, dt, me) { moe.update(dt, t, me.pos, false); if (t > 1 && !moe.hi) { moe.hi = true; me.bubble('f:moe', 'Welcome. Mind the shelves.', moe); } } };
  }
  function vending(k) {
    room(k, { w: 44, d: 26, h: 15, wall: '#8a93b8', floor: '#cfd4e0', two: '#c0c6d6', size: 4, trim: '#525b80' }); const machine = (x, c) => { k.box(x, 0, -23.4, 8, 11.5, 5, c); k.box(x - 1, 2.8, -20.85, 5, 7.6, 0.2, '#eaf4fb', { solid: false, glow: true }); for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) k.box(x - 2.8 + i * 1.2, 3.2 + row * 1.85, -20.7, 0.8, 1.2, 0.2, HUE[(i + row * 3) % 5], { solid: false }); k.box(x + 2.8, 6, -20.8, 1.3, 2.2, 0.3, '#20242c', { solid: false }); k.box(x - 1, 0.9, -20.85, 5, 1.2, 0.2, '#20242c', { solid: false }); };
    [[-12, '#d8574c'], [0, '#3f7ad1'], [12, '#4fae5e']].forEach(([x, c]) => machine(x, c)); k.box(-18.5, 0, -9, 4, 1.8, 9, '#c8793f'); k.cyl(18, 0, -5, 1.6, 3.6, '#5b6472');
    return { sky: INDOOR, music: 'lobby', out: [[-9, -5, 0.3], [9, -5, -0.3], [13, -8, -0.5]], uses: [-12, 0, 12].map(x => ({ x, z: -18.5, r: 6, label: 'Shop', run: me => me.shop() })), update() {} };
  }
  return { tea, mirror, nothing, corner, vending };
}
