// Unusual Events: what people hold in their hand and wear. Every model is made once (createCloset), and everybody who has
// it gets a copy that shares its shape.
// createHand(closet, person) -> { set(id, on), id, on, play(), tick(dt, busy), dispose() }
//   set: what's in the hand (null: nothing). on false: the Flashlight is dark, the Umbrella is folded
//   play: somebody uses it. tick: after the arms and legs have moved for this picture (busy: an emote has the arms)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from './build.js';
import { MODEL, shoe, umbrellaTop, umbrellaRod } from './items.js';

const { PI, sin, exp, min, max } = Math, AHEAD = [PI / 2, 0, 0], TO_ME = [PI / 2, PI, 0];
const PARTS = { umbrella: [umbrellaRod, umbrellaTop], balloon: [b => MODEL.balloon(b, 2.3)], shoe: [shoe] };
// With the arm out to the front the hand's +z is up and its -y is forward. s: how big, at and turn: where it sits,
// arm: how far the arm is up, use: how it's used (below)
const HOLD = {
  duck: { s: 0.62, at: [0, -0.3, 0.42], turn: AHEAD, arm: -1.5, use: 'squeeze' }, torch: { s: 0.72, at: [0, -0.05, 0.1], turn: AHEAD, arm: -1.45, use: 'press' },
  stopwatch: { s: 0.52, at: [0, -0.3, 0.62], turn: TO_ME, arm: -1.45, use: 'press' }, umbrella: { s: 1, at: [0, 0, 0], turn: [0.78, 0, -0.38], arm: -1.05, use: 'fold' },
  radio: { s: 0.62, at: [0, -1.38, 0], turn: [0, -PI / 2, 0], arm: -0.14, use: 'lift' }, magnet: { s: 0.68, at: [0, -0.62, 0], turn: [0, 0, 0], arm: -1.5, use: 'pull' },
  bandage: { s: 0.52, at: [0, -0.3, 0.5], turn: TO_ME, arm: -1.4, use: 'wrap' }, sandwich: { s: 0.56, at: [0, -0.35, 0.34], turn: TO_ME, arm: -1.4, use: 'eat' },
  soup: { s: 0.68, at: [0, -0.4, 0.3], turn: TO_ME, arm: -1.35, use: 'eat' }, cola: { s: 0.56, at: [0, -0.32, 0.4], turn: TO_ME, arm: -1.4, use: 'drink' },
  balloon: { s: 0.95, at: [0, -0.1, 2.1], turn: AHEAD, arm: -1.3, use: 'hop' }, cocoa: { s: 0.6, at: [0, -0.35, 0.3], turn: [PI / 2, PI * 0.8, 0], arm: -1.4, use: 'drink' },
  medkit: { s: 0.56, at: [0, -0.86, 0], turn: [0, -PI / 2, 0], arm: -0.14, use: 'wrap' },
};
// how long using it takes, and what the arms do: k goes from 0 to 1. a: the right arm, l: the left one, m: the thing itself
const up = k => sin(min(1, k * 1.25) * PI), USES = {
  squeeze: [0.3, (k, a, l, m) => { const s = sin(k * PI); m.scale.multiply(V.set(1 + s * 0.22, 1 - s * 0.38, 1 + s * 0.14)); }],
  press: [0.22, (k, a) => { a.x -= sin(k * PI) * 0.1; }], lift: [0.6, (k, a, l, m) => { a.x -= sin(k * PI) * 0.45; m.rotation.z += sin(k * PI * 4) * 0.08; }], fold: [0.3, () => {}],
  pull: [0.7, (k, a, l, m) => { a.x -= up(k) * 0.16; m.rotation.z += sin(k * 40) * 0.09 * (1 - k); m.position.y -= up(k) * 0.25; }], hop: [0.45, (k, a) => { a.x -= sin(k * PI) * 1.1; }],
  eat: [0.95, (k, a, l, m) => { const s = min(1, k * 4, (1 - k) * 4); a.x -= s * 0.42 + sin(k * PI * 6) * 0.07 * s; a.z += s * 0.62; m.scale.multiplyScalar(1 - max(0, k - 0.2) * 0.45); }],
  drink: [0.95, (k, a, l, m) => { const s = min(1, k * 4, (1 - k) * 4); a.x -= s * 0.46; a.z += s * 0.62; m.rotation.x += s * 0.75; }],
  wrap: [0.95, (k, a, l) => { const s = min(1, k * 4, (1 - k) * 4), w = sin(k * PI * 6) * 0.22 * s; a.x += (-1.2 - a.x) * s + w; a.z += s * 0.5; l.x += (-1.2 - l.x) * s - w; l.z -= s * 0.5; }],
};
const V = new THREE.Vector3();
export const isHeld = id => typeof id === 'string' && Object.hasOwn(HOLD, id), useTime = id => USES[HOLD[id].use][0];

export function createCloset({ still = false, low = false } = {}) {
  const k = createKit({ still, low }), made = new Map();
  const parts = id => { let l = made.get(id); if (!l) made.set(id, l = (PARTS[id] || [MODEL[id]]).map(f => { const m = k.moving(f, { fine: 0.24 }); m.removeFromParent(); return m; })); return l; };
  return { ids: Object.keys(HOLD), parts, copy: id => { const g = new THREE.Group(); for (const m of parts(id)) g.add(m.clone()); return g; }, dispose: () => k.dispose() };
}

export function createHand(closet, person, { still = false } = {}) {
  const J = person.a.joints, hand = new THREE.Group(); hand.position.set(0, -1.7, 0); J.armR.add(hand);
  let id = null, on = true, thing = null, H = null, arm = 0, t = 1, grown = 1, open = 1, lean = 0; const kept = new Map();
  const me = {
    get id() { return id; }, get on() { return on; }, get busy() { return t < 1; },
    set(v, state = true) {
      v = isHeld(v) ? v : null; if (v === id) { on = state; return; } if (thing) thing.visible = false; if (!id || !v) open = state ? 1 : 0; id = v; on = state; t = 1; if (!v) { thing = H = null; return; }
      H = HOLD[v]; thing = kept.get(v); if (!thing) { kept.set(v, thing = closet.copy(v)); thing.userData.top = thing.children[1] || null; hand.add(thing); } thing.visible = true; grown = still ? 1 : 0; open = state ? 1 : 0;
    },
    play() { if (id) t = 0; },
    tick(dt, busy = false, speed = [0, 0]) {
      const ease = q => 1 - exp(-dt * q); arm += ((id ? H.arm : 0) - arm) * ease(14); hand.visible = !!id && !busy; if (busy) return; const r = J.armR.rotation, l = J.armL.rotation; if (!id) { if (arm < -0.03) r.x = min(r.x, arm); return; }
      r.set(arm, 0, 0); grown = min(1, grown + dt * 6); const s = H.s * (grown < 1 ? 0.35 + 0.65 * (grown + sin(grown * PI) * 0.22) : 1); thing.scale.setScalar(s); thing.position.set(...H.at); thing.rotation.set(...H.turn);
      open += ((on ? 1 : 0) - open) * (still ? 1 : ease(16)); const top = thing.userData.top; if (top) { const w = 0.13 + 0.87 * open; top.scale.set(w, 1.5 - 0.5 * open, w); top.position.y = -2.05 * (1 - open); }
      if (id === 'balloon') { const a = Math.hypot(speed[0], speed[1]); lean += (min(0.5, a * 0.015) - lean) * ease(3); thing.rotation.x -= lean; }
      if (t < 1) { const [secs, move] = USES[H.use]; t = min(1, t + dt / secs); if (!still || H.use !== 'lift') move(t, r, l, thing); }
    },
    dispose() { hand.removeFromParent(); kept.clear(); },
  };
  return me;
}
