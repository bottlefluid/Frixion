// Unusual Events: the elevator and the lobby. The elevator never moves: its doors shut, the floor in front of them is
// taken away and the next one is built there. Its doors look to -z, and every floor begins at z = 0.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from './build.js';

export const CABIN = { x: 12, z: 23, h: 14, door: 5.5, tall: 9.5 };   // from -x to x, from 0 to z
export const inCabin = p => p.z > -0.2 && Math.abs(p.x) < CABIN.x + 1 && p.z < CABIN.z + 1 && p.y < CABIN.h;
export const SPOTS = [[-9.4, 15], [9.4, 14], [-9.6, 5.6]];        // where characters stand
const smooth = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Two sliding doors in a wall at z (they're seen from both sides). open: 0 shut to 1. An open wing gets narrower, as if it
// went into the wall.
function doors(k, z, hard) {
  const { door: d, tall: h } = CABIN, wing = c => k.moving(b => b.box(0, 0, 0, 1, h, 0.36, c)), L = wing('#cfd4dc'), R = wing('#c3c9d2'); const box = k.solid(0, 0, z, d * 2, h, 0.6); let shut = true, is = -1;
  return { get open() { return is; }, set(o) { o = clamp(o, 0, 1); if (o === is) return; is = o; const w = Math.max(0.25, d * (1 - smooth(o))); L.scale.x = R.scale.x = w; L.position.set(w / 2 - d, 0, z); R.position.set(d - w / 2, 0, z); const s = o < 0.35; if (s !== shut) { shut = s; hard(box, s); } } };
}

export function buildCabin(o) {
  const k = createKit(o), { x, z, h, door, tall } = CABIN; let floor = null, gated = true, shed = null, shedIs = '';
  // the solid things of the elevator are also in the floor in front of it, because you walk in both at once
  const hard = (b, on) => { for (const s of [k.solids, floor]) if (s) { if (on) s.add(b); else s.remove(b); } };
  k.ground(-x, 0, x, z, 0, '#b5473c', { size: 5, two: '#a83f35' }); k.walls(-x, 0, x, z, 0, h, '#e9dcc3', { skip: 'n' }); k.ground(-door, -1, door, 0, 0.03, '#8d95a3');   // (the last one is the sill)
  const hole = { holes: [{ side: 'n', from: -door, to: door, h: tall }], skip: 'swe' }, front = k.moving(b => { b.walls(-x, 0, x, z, 0, h, '#e9dcc3', hole); b.box(8, 3.4, 0.15, 1.8, 3.6, 0.3, '#5b6472'); for (const s of [-1, 1]) b.box(s * (door + 0.4), 0, 0.2, 0.8, tall + 0.8, 0.4, '#d8b25a'); b.box(0, tall, 0.2, door * 2 + 1.6, 0.8, 0.4, '#d8b25a'); }, { shadow: false });
  for (const s of [-1, 1]) { k.solid(s * (x + door) / 2, 0, -0.3, x - door, h, 0.6); k.box(s * (x - 0.3), 4.2, z / 2, 0.5, 0.4, z - 2, '#d8b25a', { solid: false }); }
  k.solid(0, tall, -0.3, door * 2, h - tall, 0.6); k.strip(-x, 0, x, z, 0, 4, '#8a5a3c', 0.06, 'swe'); k.box(0, 4.2, z - 0.3, x * 2 - 1, 0.4, 0.5, '#d8b25a', { solid: false });
  const buttons = []; for (let i = 0; i < 8; i++) { const b = k.moving(b => b.cyl(0, -0.1, 0, 0.26, 0.2, '#ffffff', { rx: Math.PI / 2 }), { glow: true, shadow: false }); b.position.set(7.6 + (i % 2) * 0.8, 3.95 + (i >> 1) * 0.75, 0.4); b.material = k.keep(new THREE.MeshBasicMaterial({ color: '#c9ced6' })); front.add(b); buttons.push(b); }
  const lamp = k.moving(b => b.box(0, 0, 0, 9, 0.3, 5, '#ffffff'), { glow: true, shadow: false }); lamp.position.set(0, h - 0.4, z / 2); lamp.material = k.keep(new THREE.MeshBasicMaterial({ color: '#fff3d0' }));
  const sign = k.sign('1', 0, h - 1, 0.1, 3.6, 1.4, { back: '#1c2028', color: '#ffb347', parent: front }), light = k.live(new THREE.PointLight('#ffe6b8', 0, 40, 1.2)); light.position.set(0, h - 2.5, z / 2);
  k.ceil(-x, 0, x, z, h, '#f4ead6'); k.finish(); const D = doors(k, 0, hard), gate = k.solid(0, 0, -1.6, door * 2, tall, 0.8, { cam: false });
  return {
    k, doors: D, sign,
    into(solids) { floor = solids; for (const b of k.solids.all) solids.add(b); },
    // on: 0 dark to 1. dark: how dark it is outside, so the light counts there. press: which button is lit
    lights(on, dark) { lamp.material.color.set('#fff3d0').multiplyScalar(0.18 + 0.82 * on); light.intensity = on * (dark ? 34 : 0); },
    press(i) { buttons.forEach((b, n) => b.material.color.set(n === i ? '#ffb347' : '#c9ced6')); },
    gate(on) { if (on !== gated) { gated = on; hard(gate, on); } },
    // What the elevator looks like from an open floor: a small house around it in one color (a room has its own wall there).
    shed(c) {
      if ((c || '') === shedIs) return; shedIs = c || ''; if (shed) { shed.removeFromParent(); shed = null; } if (!c) return;
      const X = x + 0.8, Z = z + 0.8, H = h + 1; shed = k.moving(b => { const f = -0.35; b.quad([-door, 0, f], [-X, 0, f], [-X, H, f], [-door, H, f], c); b.quad([X, 0, f], [door, 0, f], [door, H, f], [X, H, f], c); b.quad([door, tall, f], [-door, tall, f], [-door, H, f], [door, H, f], c);
        b.quad([-X, 0, f], [-X, 0, Z], [-X, H, Z], [-X, H, f], c); b.quad([X, 0, Z], [X, 0, f], [X, H, f], [X, H, Z], c); b.quad([-X, H, Z], [X, H, Z], [X, H, f], [-X, H, f], c); for (const s of [-1, 1]) b.box(s * (door + 0.4), 0, f, 0.8, tall + 0.8, 0.5, '#d8b25a'); b.box(0, tall, f, door * 2 + 1.6, 0.8, 0.5, '#d8b25a'); });
    },
  };
}

// The lobby: a plain hotel hall. The elevator's doors are in its far wall, open whenever its floor can be entered.
export const LOBBY = { x: 24, z0: -26, z1: 20 };
export function buildLobby(o) {
  const k = createKit(o), L = LOBBY, { door, tall } = CABIN, H = 15;
  k.ground(-L.x, L.z0, L.x, L.z1, 0, '#efe6d4', { size: 4, two: '#d9cbb2' }); k.walls(-L.x, L.z0, L.x, L.z1, 0, H, '#7fa39a', { holes: [{ side: 'n', from: -door, to: door, h: tall }] });
  k.strip(-L.x, L.z0, L.x, L.z1, 0, 3.4, '#3f5a54', 0.06, 'swe'); k.strip(-L.x, L.z0, -door - 1.2, L.z1, 0, 3.4, '#3f5a54', 0.06, 'n'); k.strip(door + 1.2, L.z0, L.x, L.z1, 0, 3.4, '#3f5a54', 0.06, 'n');
  for (const s of [-1, 1]) k.box(s * (door + 0.6), 0, L.z0 + 0.3, 1.2, tall + 1.2, 0.8, '#d8b25a', { solid: false }); k.box(0, tall, L.z0 + 0.3, door * 2 + 2.4, 1.2, 0.8, '#d8b25a', { solid: false });
  k.box(0, 0, L.z0 - 5, door * 2, 0.02, 10, '#b5473c', { solid: false }); k.solid(0, -4, L.z0 - 5, door * 2 + 2, 4, 10); k.quad([-door - 2, 0, L.z0 - 9], [door + 2, 0, L.z0 - 9], [door + 2, tall + 1, L.z0 - 9], [-door - 2, tall + 1, L.z0 - 9], '#e9dcc3');
  k.ceil(-L.x, L.z0, L.x, L.z1, H, '#f4ead6'); k.ground(-4, L.z0 + 1, 4, L.z1 - 8, 0.03, '#b5473c');   // (the carpet)
  // the reception: a counter with a shelf behind it. The shop is its menu
  k.box(16, 0, -4, 3, 4, 14, '#8a5a3c'); k.box(16, 4, -4, 3.8, 0.5, 14.8, '#d8b25a'); k.box(23, 0, -4, 1.6, 9, 12, '#6d4630'); k.box(19.6, 0, -4, 3.4, 2.6, 13, '#6d4630'); for (let i = 0; i < 3; i++) k.box(22.4, 2.4 + i * 2.4, -4, 2, 0.3, 12, '#8a5a3c', { solid: false });
  const goods = ['#e0574f', '#f2bc49', '#5b8fd8', '#6fb36a', '#e88fb2']; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) k.box(22.3, 2.7 + r * 2.4, -8.4 + i * 2.2, 0.9, 1 + ((i * 7 + r * 3) % 3) * 0.3, 1.1, goods[(i + r * 2) % 5], { solid: false });
  k.sign('Shop', 23.6, 11.4, -4, 9, 2.6, { ry: -Math.PI / 2, back: '#3f5a54' });
  // seats and plants
  for (const z of [-10, 4]) { k.box(-20, 0, z, 4, 1.8, 9, '#c8793f'); k.box(-22, 0, z, 1.4, 4.4, 9, '#b56a35'); }
  k.cyl(-14.5, 0, -3, 1.8, 1.8, '#8a5a3c'); for (const [x, z] of [[-20.5, -21.5], [20.5, -21.5], [-20.5, 15.5], [20.5, 15.5]]) { k.cyl(x, 0, z, 1.5, 2.4, '#d9cbb2'); k.ball(x, 2, z, 4.6, 6, 4.6, '#5f9a5c'); }
  const sign = k.sign('Floor 1', 0, tall + 2.7, L.z0 + 0.35, 9, 2.2, { back: '#1c2028', color: '#ffb347' });
  k.finish(); const D = doors(k, L.z0 - 0.1, (b, on) => (on ? k.solids.add(b) : k.solids.remove(b)));
  return { k, doors: D, sign, keeper: [19, -4, -Math.PI / 2, 2.6], spawn: { x: 0, y: 0, z: 9, ry: Math.PI }, kill: -30, enter: p => p.z < L.z0 - 2.6, desk: { x: 14, y: 0, z: -4, r: 8 }, sky: { top: '#7fa39a', bottom: '#7fa39a', fog: null, sun: 1.5, hemi: 1.5 } };
}
