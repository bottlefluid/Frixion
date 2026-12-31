// The monthly games: what people hold in their hand. Every model is made once (createCloset), everybody who has it gets a copy.
//   models  { id: fn(kit) or [fns] }
//   hold    { id: { s, at: [x, y, z], turn: [x, y, z], arm, use, left } }   With the arm out to the front the hand's +z is up and its -y is forward
//   uses    { name: [seconds, (k, right arm, left arm, thing, person) => {}] } on top of the ones here. k goes from 0 to 1
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from '../unusual/build.js';

const { PI, sin, exp, min, max } = Math, ease = (a, b, k) => { const t = max(0, min(1, (k - a) / (b - a))); return t * t * (3 - 2 * t); };
export const AHEAD = [PI / 2, 0, 0], TO_ME = [PI / 2, PI, 0];
const inout = k => min(1, k * 4, (1 - k) * 4);
export const USES = {
  // an axe or a club: back over the shoulder, down in front, and up again
  chop: [0.55, (k, a, l, m, p) => { const back = ease(0, 0.32, k) * (1 - ease(0.34, 0.5, k)), down = ease(0.36, 0.52, k) * (1 - ease(0.62, 1, k)); a.x += -1.15 * back + 1.0 * down; a.z += 0.18 * back - 0.5 * down; l.x -= 0.5 * back; p.a.body.rotation.y += 0.32 * back - 0.4 * down; m.rotation.x += 0.35 * back; }],
  stab: [0.42, (k, a, l, m, p) => { const back = ease(0, 0.3, k) * (1 - ease(0.32, 0.5, k)), out = ease(0.32, 0.5, k) * (1 - ease(0.6, 1, k)); a.x += 0.45 * back - 0.12 * out; m.position.y += 1.1 * back - 1.9 * out; p.a.body.rotation.y += 0.4 * back - 0.28 * out; }],
  shoot: [0.4, (k, a, l, m) => { const s = exp(-k * 7) * sin(min(1, k * 6) * PI / 2); a.x -= 0.34 * s; m.position.y += 0.5 * s; }],
  draw: [0.34, (k, a, l) => { a.x -= 0.1 * sin(k * PI); l.x += 0.5 * (1 - k); }],
  press: [0.22, (k, a) => { a.x -= sin(k * PI) * 0.1; }], lift: [0.6, (k, a) => { a.x -= sin(k * PI) * 0.45; }], give: [0.4, (k, a) => { a.x -= sin(k * PI) * 0.6; }],
  eat: [0.95, (k, a, l, m) => { const s = inout(k); a.x -= s * 0.42 + sin(k * PI * 6) * 0.07 * s; a.z += s * 0.62; m.scale.multiplyScalar(1 - max(0, k - 0.2) * 0.45); }], drink: [0.95, (k, a, l, m) => { const s = inout(k); a.x -= s * 0.46; a.z += s * 0.62; m.rotation.x += s * 0.75; }],
  wrap: [0.95, (k, a, l) => { const s = inout(k), w = sin(k * PI * 6) * 0.22 * s; a.x += (-1.2 - a.x) * s + w; a.z += s * 0.5; l.x += (-1.2 - l.x) * s - w; l.z -= s * 0.5; }],
  hammer: [0.42, (k, a, l, m) => { const up = ease(0, 0.4, k) * (1 - ease(0.42, 0.6, k)); a.x -= 0.95 * up; m.rotation.x += 0.4 * up; }], throw: [0.5, (k, a, l, m, p) => { const back = ease(0, 0.35, k) * (1 - ease(0.36, 0.55, k)), out = ease(0.36, 0.55, k) * (1 - ease(0.65, 1, k)); a.x += -1.5 * back + 0.35 * out; p.a.body.rotation.y += 0.35 * back - 0.3 * out; }],
};
export function createCloset(models, hold, uses, { still = false, low = false } = {}) {
  const k = createKit({ still, low }), made = new Map(), U = { ...USES, ...uses };
  const parts = id => { let l = made.get(id); if (!l) made.set(id, l = [].concat(models[id]).map(f => { const m = k.moving(f, { fine: 0.24 }); m.removeFromParent(); return m; })); return l; };
  return { hold, uses: U, has: id => typeof id === 'string' && Object.hasOwn(hold, id), time: id => (U[hold[id].use] || [0.3])[0], parts, copy: id => { const g = new THREE.Group(); for (const m of parts(id)) g.add(m.clone()); return g; }, dispose: () => k.dispose() };
}
export function createHand(closet, person, { still = false } = {}) {
  const J = person.a.joints, hand = new THREE.Group(); hand.position.set(0, -1.7, 0); J.armR.add(hand); let id = null, thing = null, H = null, arm = 0, t = 1, grown = 1, raise = 0; const kept = new Map();
  return {
    get id() { return id; }, get busy() { return t < 1; }, get thing() { return thing; }, group: hand, raise(v) { raise = v; },   // raise: how far up or down the arm points on top of that (bows and guns)
    set(v) { v = closet.has(v) ? v : null; if (v === id) return; const kin = v && H && H.kin && closet.hold[v].kin === H.kin; if (thing) thing.visible = false; id = v; if (!kin) t = 1; if (!v) { thing = H = null; return; } H = closet.hold[v]; thing = kept.get(v); if (!thing) { kept.set(v, thing = closet.copy(v)); hand.add(thing); } thing.visible = true; grown = still || kin ? 1 : 0; },   // (kin: the same thing in another state, like a Sack that gets fuller)
    play() { if (id) t = 0; },
    tick(dt, busy = false) {
      const soft = q => 1 - exp(-dt * q); arm += ((id ? H.arm + (H.aim ? raise : 0) : 0) - arm) * soft(16); hand.visible = !!id && !busy; if (busy) return; const r = J.armR.rotation, l = J.armL.rotation; if (!id) { if (arm < -0.03) r.x = min(r.x, arm); return; }
      r.set(arm, 0, 0); if (H.left) l.set(H.left[0] + (H.aim ? raise : 0), H.left[1], H.left[2]); grown = min(1, grown + dt * 6); const s = H.s * (grown < 1 ? 0.35 + 0.65 * (grown + sin(grown * PI) * 0.22) : 1); thing.scale.setScalar(s); thing.position.set(...H.at); thing.rotation.set(...H.turn);
      if (t < 1) { const [secs, move] = closet.uses[H.use] || USES.press; t = min(1, t + dt / secs); move(t, r, l, thing, person); }
    },
    dispose() { hand.removeFromParent(); kept.clear(); },
  };
}
