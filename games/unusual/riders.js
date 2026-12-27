// Unusual Events: the characters. Some ride along for a few floors, some live on a floor. Who is in the elevator comes from
// the timetable, so everybody meets the same ones. A character is a body, two legs and maybe arms, in a few plain shapes.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from './build.js';
import { mix, stop } from './rules.js';

const EYE = '#20242c', W = '#ffffff';
const eyes = (b, x, y, z, s = 0.34, white = true) => { for (const d of [-1, 1]) { if (white) b.ball(d * x, y - s, z, s * 2, s * 2, s, W); b.ball(d * x, y - s * 0.5, z + (white ? s * 0.4 : 0), s, s, s * 0.5, EYE); } };
// hip: how high the legs begin, legs: [how far apart, how thick, color]. Everybody looks to +z.
const MAKE = {
  pidge: { name: 'Pidge', hip: 1.3, legs: [0.5, 0.2, '#ee8b3a'], top: 5.4, body(b) {
    b.ball(0, 0.9, 0, 2.7, 3.2, 2.9, '#3d4454'); b.box(0, 1.5, 1.16, 1.1, 1.8, 0.5, W, { rx: -0.12 }); b.box(0, 1.7, 1.45, 0.34, 1.4, 0.16, '#c8452f', { rx: -0.1 }); b.ball(0, 3.4, 0.1, 1.7, 1.8, 1.7, '#8fa0b5'); b.cyl(0, 3.95, 1.1, 0.26, 0.8, '#ee8b3a', { cone: true, rx: Math.PI / 2 });
    for (const s of [-1, 1]) { b.ball(s * 1.35, 1.2, -0.1, 0.6, 2.3, 1.9, '#2f3542'); b.ball(s * 0.62, 4.2, 0.55, 0.5, 0.5, 0.4, W); b.ball(s * 0.7, 4.32, 0.72, 0.26, 0.26, 0.2, EYE); } b.box(0, 1.4, -1.6, 1.3, 0.35, 1.6, '#2f3542', { rx: 0.35 }); },
  lines: ['I have a meeting on floor 900.', 'Do you have bread? It is for a colleague.', 'My wife thinks I work in a bank.', 'I could fly there. But the paperwork.'] },
  kevin: { name: 'Kevin', hip: 1.4, legs: [0.7, 0.32, '#4a6fa5'], top: 5, body(b) {
    b.box(0, 1.2, 0, 3.2, 3, 2.6, '#c99a62'); b.box(0, 4.2, 0, 3.2, 0.06, 0.5, '#e6d3a8'); b.box(0, 3.4, 1.32, 0.5, 0.8, 0.05, '#e6d3a8'); for (const s of [-1, 1]) b.box(s * 1.2, 4.2, 0, 1, 0.12, 2.6, '#b78850', { rz: s * -0.5 }); eyes(b, 0.62, 3, 1.3, 0.36); b.box(0, 1.9, 1.32, 0.9, 0.16, 0.08, EYE); },
  lines: ['Is this floor 3?', 'I got in to go to floor 3. That was in 1998.', 'Somebody wrote FRAGILE on me. It is true.', 'Every floor looks a bit like floor 3.'] },
  nana: { name: 'Nana', hip: 0.7, legs: [0.5, 0.3, '#e8c1a0'], top: 4.6, body(b) {
    b.cyl(0, 0.5, 0, 1.5, 2.4, '#8a5fa8', { cone: true }); b.ball(0, 0.8, 0, 2.3, 1.9, 2.1, '#8a5fa8'); b.ball(0, 2.4, 0, 1.7, 1.7, 1.6, '#f0c9a8'); b.ball(0, 3.1, -0.15, 1.9, 1.2, 1.8, '#dfe3e8'); b.ball(0, 3.9, -0.2, 0.9, 0.8, 0.9, '#dfe3e8'); eyes(b, 0.36, 3.2, 0.74, 0.14, false);
    for (const s of [-1, 1]) b.ring(s * 0.38, 3.12, 0.8, 0.3, '#d8b25a'); b.box(0, 2.62, 0.78, 0.5, 0.08, 0.1, '#b5473c'); b.box(1.5, 0.9, 0.2, 0.5, 1, 1.1, '#5a3c2a'); },
  lines: ['You look thin. Take a candy.', 'In my day this elevator had stairs.', 'Hold the rail, dear.', 'I knitted this whole floor.'] },
  watts: { name: 'Watts', hip: 1.1, legs: [0.45, 0.2, '#5b6472'], top: 6.6, body(b) {
    b.cyl(0, 0.9, 0, 0.9, 0.4, '#5b6472'); b.cyl(0, 1.2, 0, 0.22, 3, '#8d95a3'); b.cyl(0, 3.9, 0, 1.6, 1.9, '#f2d27a', { cone: false }); b.cyl(0, 5.8, 0, 1.1, 0.25, '#e0b84e'); eyes(b, 0.5, 5.2, 1.5, 0.28); b.box(0, 4.35, 1.56, 0.5, 0.12, 0.1, EYE); },
  lines: ['Is it dark out there? I don\'t like the dark.', 'Please don\'t touch my switch.', 'I had a bright idea once.', 'Somebody has to be the light one.'] },
  nib: { name: 'Nib', hip: 0.8, legs: [0.45, 0.3, '#4f8f4a'], top: 3.4, body(b) {
    b.ball(0, 0.5, 0, 2.2, 2.4, 2, '#6cbf5f'); for (const s of [-1, 1]) b.cyl(s * 0.8, 2.4, 0, 0.3, 1, '#4f8f4a', { cone: true, rz: s * -0.5 }); eyes(b, 0.46, 2.25, 0.8, 0.34); b.box(0, 1.15, 0.92, 1.1, 0.32, 0.16, EYE); for (let i = 0; i < 4; i++) b.box(-0.39 + i * 0.26, 1.3, 0.98, 0.18, 0.16, 0.12, W); },
  lines: ['I pressed all of them.', 'What does this one do?', 'It was like that before.', 'There is a button for that.'] },
  moe: { name: 'Moe', hip: 0.6, legs: [0.6, 0.35, '#6b4c36'], top: 4.6, body(b) {
    b.ball(0, 0.3, 0, 3, 3.6, 2.7, '#7a5740'); b.box(0, 0.7, 1.05, 1.7, 1.5, 0.5, '#e9dcc3', { rx: -0.12 }); b.ball(0, 2.35, 1.25, 0.7, 0.6, 0.7, '#e88fb2'); for (const s of [-1, 1]) { b.ring(s * 0.55, 3, 1.05, 0.48, '#20242c'); b.ball(s * 0.55, 2.82, 0.95, 0.36, 0.36, 0.3, EYE); } b.ball(0, 3.5, 0, 2.2, 0.8, 2.1, '#3f5a54'); b.box(0, 3.6, 1.2, 1.9, 0.14, 1, '#3f5a54'); },
  lines: ['Everything has a price. It is on the label.', 'I dug this shop myself.', 'I see very little. I hear every bottlecap.'] },
  tele: { name: 'Tele', hip: 1.5, legs: [0.7, 0.2, '#5b6472'], top: 6, body(b) {
    b.box(0, 1.4, 0, 4, 3.4, 2.4, '#c8793f'); b.box(0, 1.8, 1.16, 3.1, 2.5, 0.2, '#bfe3da'); eyes(b, 0.7, 3.6, 1.3, 0.36); b.box(0, 2.3, 1.3, 1.2, 0.2, 0.08, EYE); for (const s of [-1, 1]) { b.cyl(s * 0.7, 4.7, 0, 0.08, 1.5, '#8d95a3', { rz: s * -0.45 }); b.ball(s * 1.04, 6, 0, 0.36, 0.36, 0.36, '#c8452f'); } },
  lines: ['Welcome back to Pop Quiz.', 'No talking in the audience.', 'The answer was B. It is always B, except when it is not.'] },
};
export const WHO = Object.keys(MAKE), nameOf = id => MAKE[id].name, linesOf = id => MAKE[id].lines;

export function createRider(scene, id, { still, low } = {}) {
  const m = MAKE[id], k = createKit({ still, low }), body = k.moving(m.body), legs = [-1, 1].map(s => { const l = k.moving(b => { b.cyl(0, -m.hip, 0, m.legs[1], m.hip + 0.3, m.legs[2]); b.box(0, -m.hip, 0.18, m.legs[1] * 2.4, 0.22, m.legs[1] * 3.4, m.legs[2]); }); l.position.set(s * m.legs[0], m.hip, 0); return l; });
  scene.add(k.root); const p = k.root.position, seed = mix(id.length * 31 + id.charCodeAt(0), 9) % 100; let walk = 0, step = 0, yaw = 0, to = null, hop = 0;
  const R = {
    id, name: m.name, pos: p, top: m.top, root: k.root, get walking() { return !!to; },
    put(x, y, z, ry = 0) { p.set(x, y, z); yaw = ry; k.root.rotation.y = ry; to = null; }, go(x, z, ry) { if (Math.hypot(p.x - x, p.z - z) < 0.2) { if (ry !== undefined) R.turn = ry; return; } to = { x, z, ry }; }, turn: null, hop() { hop = 1; },
    // look: where to look while standing ({ x, z } or null). glad: bobs up and down
    update(dt, t, look, glad) {
      let want = R.turn ?? yaw, move = 0;
      if (to) { const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, 9 * dt); if (d < 0.05) { R.turn = to.ry ?? R.turn; to = null; } else { p.x += dx / d * s; p.z += dz / d * s; want = Math.atan2(dx, dz); move = 1; } }
      else if (look) { const d = Math.hypot(look.x - p.x, look.z - p.z); if (d < 14 && d > 0.5) want = Math.atan2(look.x - p.x, look.z - p.z); }
      yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * (1 - Math.exp(-dt * 9)); k.root.rotation.y = yaw; walk += (move - walk) * (1 - Math.exp(-dt * 12)); step += dt * 11 * walk;
      legs[0].rotation.x = Math.sin(step) * 0.7 * walk; legs[1].rotation.x = -legs[0].rotation.x; hop = Math.max(0, hop - dt * 2.4);
      const idle = still ? 0 : Math.sin(t * 2.1 + seed); body.position.y = Math.abs(Math.sin(step)) * 0.16 * walk + (still ? 0 : Math.sin(hop * Math.PI) * 0.9 + (glad ? Math.abs(Math.sin(t * 6)) * 0.35 : 0)); body.scale.set(1 - idle * 0.008, 1 + idle * 0.012, 1 - idle * 0.008); body.rotation.z = still ? 0 : Math.sin(step) * 0.05 * walk;
    },
    dispose() { k.dispose(); },
  };
  return R;
}

// Who rides along at stop n: everyone comes for five stops now and then, three at most, each in a place of their own.
// (Nana isn't in the elevator when it stops at her home.)
const RIDE = ['pidge', 'kevin', 'nana', 'watts', 'nib'];
export function ridersAt(n) {
  const home = stop(n).id === 'tea', l = RIDE.filter((id, i) => !(home && id === 'nana') && mix(Math.floor((n + i * 2) / 5), 100 + i) % 100 < 46).slice(0, 3), taken = [], out = {};
  for (const id of l) { let s = RIDE.indexOf(id) % 3; while (taken.includes(s)) s = (s + 1) % 3; taken.push(s); out[id] = s; } return out;
}
