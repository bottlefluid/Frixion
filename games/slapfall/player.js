// Slapfall: the players. createPerson: a body with its glove, name and poses (yours and everyone else's).
// createRunner: how you run, jump, dash, get thrown and land. createTrack: how other players move between two messages.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createF6 } from '../avatar/f6.js';
import { ITEMS, cleanLook, cleanItem, lookIds } from '../avatar/items.js';
import { GRAVITY, HP, COLD } from './rules.js';
import { wearGlove, swingPose, tumblePose, ghostLook, coldLook, spiritLook, iceLook, goldLook, dropGold } from './gloves.js';

export const RUN = 24, FLY = 40, JUMP = Math.sqrt(2 * GRAVITY * 7), R = 0.7, H = 5, STEP = 2;
export const HIT_AT = 0.09, SWING = 0.4, FREEZE = 0.045;   // seconds: when a slap lands, how long the swing takes, how long a hit stands still
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- the name over someone's head ----------------
function createTag() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 176;
  const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })); tag.center.set(0.5, 0); tag.renderOrder = 5;
  let was = '';
  tag.draw = (name, slaps, hp) => {
    const key = `${name}|${slaps}|${hp}`; if (key === was) return; was = key;
    g.clearRect(0, 0, 512, 176); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#1D2740';
    const text = (s, y, size, color) => { do { g.font = `800 ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`; size -= 2; } while (g.measureText(s).width > 480 && size > 16); g.lineWidth = size * 0.24; g.strokeText(s, 256, y); g.fillStyle = color; g.fillText(s, 256, y); };
    text(name, slaps === null ? 112 : 62, 52, '#F3EAD7'); if (slaps !== null) text(slaps === 1 ? '1 Slap' : `${Number(slaps || 0).toLocaleString('en-US')} Slaps`, 112, 38, '#F2BC49');
    if (hp < HP) { g.fillStyle = '#1D2740'; g.beginPath(); g.roundRect(116, 130, 280, 28, 8); g.fill(); if (hp > 0) { g.fillStyle = '#C8452F'; g.beginPath(); g.roundRect(121, 135, 270 * hp / HP, 18, 5); g.fill(); } }
    map.needsUpdate = true;
  };
  tag.gone = () => { map.dispose(); tag.material.dispose(); };
  return tag;
}
let BLOB = null;
const blobTex = () => { if (BLOB) return BLOB; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 6, 32, 32, 31); f.addColorStop(0, 'rgba(20,24,40,.5)'); f.addColorStop(1, 'rgba(20,24,40,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return (BLOB = new THREE.CanvasTexture(c)); };

// ---------------- a body ----------------
export function createPerson(scene, { name, glove, still, low, mine }) {
  const root = new THREE.Group(), a = createF6({ name }), tag = createTag(); root.add(a.body, tag); tag.visible = !mine; scene.add(root);
  const hand = wearGlove(a, glove, { still });
  let blob = null; if (low) { blob = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; root.add(blob); }
  let tagY = a.top() + 0.9, cold = false, ghost = false, burnt = false, spirit = false, iced = false, glide = 0, gold = 0, lean = 0, rock = 0;
  const p = {
    root, a, hand, tag, swing: null, side: 1, freeze: 0, squash: 0, lean: 0, tilt: 0, tumbled: 0, spin: 1, down: 0,
    slap() { p.side = -p.side; p.swing = { t: 0, side: p.side }; },
    fit() { tagY = a.top() + 0.9; if (spirit) spiritLook(a, true); if (gold) goldLook(a, gold * 9 + 0.01, true); },
    ghost(on) { if (on === ghost) return; ghost = on; ghostLook(a, on, !!mine); },
    cold(on) { if (on === cold) return; cold = on; if (!iced) coldLook(a, on); },
    get isCold() { return cold; },
    // SPECTATOR's body. UNDERKILL's ice: you stay the way you were when it got you
    spirit(on) { if (on === spirit) return; spirit = on; spiritLook(a, on); },
    ice(on) { if (on === iced) return; iced = on; p.swing = null; iceLook(a, on); if (!on && !cold) coldLook(a, false); },
    get isIced() { return iced; },
    // The Flex: gold from now on, stiff as they were when it hit them. broke: they've just gone to pieces
    broke: false, gold(on) { if (on === gold > 0) return; if (on) { gold = 1e-4; lean = rock = 0; p.swing = null; p.squash = 0; } else { gold = 0; goldLook(a, 0); a.body.visible = !ghost || !!mine; a.body.rotation.set(0, 0, 0); a.body.position.set(0, 0, 0); } p.broke = false; },
    get isGold() { return gold > 0; },
    // One frame. s: { speed, act (0 to 4, see net.js), emote, lean, tilt, ground (how far down it is) }. Standing still for a hit stops it all.
    animate(dt, t, s) {
      const f = Math.min(p.freeze, dt); p.freeze -= f; dt -= f; hand.tick(gold ? 0 : dt, t);
      if (dt <= 0) { if (gold) goldLook(a, gold * 9 + 0.01); return; }
      if (blob) { const d = s.ground; blob.visible = d < 30 && !ghost; blob.position.y = 0.08 - d; blob.scale.setScalar(clamp(1 - d / 34, 0.2, 1)); }
      if (gold) { statue(dt, s.act); return; }
      if (iced && s.act !== 4) return;
      const act = s.act, loose = act >= 3, afloat = spirit && act === 2;
      a.move(dt, loose || afloat ? 0 : s.speed, act === 2 && !afloat, loose ? null : s.emote, loose || afloat ? 'still' : null);
      if (afloat) hover(dt, t, s.speed); else glide = 0;
      if (!loose) hand.carry(dt, { speed: s.speed, air: act === 2, busy: !!s.emote });
      if (act === 3) { p.tumbled += dt; tumblePose(a, p.tumbled, p.spin); } else p.tumbled = 0;
      if (act === 4) {   // knocked down: over backwards, and embers after that
        p.down += dt; const k = Math.min(1, p.down / 0.42), e = k * k * (3 - 2 * k) + Math.sin(k * Math.PI) * 0.06, B = a.body, out = clamp((p.down - 0.7) / 0.9, 0, 1);
        B.rotation.x = -e * 1.5; B.position.y = e * 0.55; a.joints.armR.rotation.set(-0.4 * e, 0, -1.1 * e); a.joints.armL.rotation.set(-0.3 * e, 0, 1.2 * e); a.joints.legL.rotation.z = 0.2 * e; a.joints.legR.rotation.z = -0.16 * e; hand.pose(0.2, 62, 1, 104 - 80 * e);
        burn(out);
      } else if (p.down) { p.down = 0; burn(0); }
      if (!loose) {   // leaning into a run and into turns, and giving way on landing
        p.lean += ((s.lean || 0) - p.lean) * (1 - Math.exp(-dt * 12)); p.tilt += ((s.tilt || 0) - p.tilt) * (1 - Math.exp(-dt * 9)); a.body.rotation.x += p.lean; a.body.rotation.z += p.tilt;
      }
      if (p.squash > 0.001) { p.squash *= Math.exp(-dt * 13); const q = p.squash; a.body.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5); } else if (a.body.scale.y !== 1) a.body.scale.set(1, 1, 1);
      if (p.swing) {
        const w = p.swing; w.t += dt; if (w.t >= SWING) p.swing = null;
        else swingPose(a, w.t < HIT_AT ? 0.45 * w.t / HIT_AT : 0.45 + 0.55 * (1 - (1 - (w.t - HIT_AT) / (SWING - HIT_AT)) ** 1.7), w.side);
      }
    },
    // the name keeps its size on screen a little when someone is far away, or right in front of the camera
    place(pos, yaw, y = 0, camPos) { root.position.set(pos.x, pos.y + y, pos.z); root.rotation.y = yaw; if (tag.visible) { const d = Math.hypot(camPos.x - pos.x, camPos.y - pos.y, camPos.z - pos.z), k = (d < 15 ? Math.max(0.4, d / 15) : clamp(d / 34, 1, 2.4)) * 6.4; tag.scale.set(k, k * 176 / 512, 1); tag.position.y = tagY; } },
    dispose() { scene.remove(root); ghostLook(a, false, !!mine); spiritLook(a, false); dropGold(a); hand.dispose(); a.dispose(); tag.gone(); if (blob) { blob.geometry.dispose(); blob.material.dispose(); } },
  };
  // a ghost in the air: upright and swaying when it stays where it is, leaning far forward with its legs behind it when it flies
  function hover(dt, t, speed) {
    glide += (Math.min(1, speed / FLY) - glide) * (1 - Math.exp(-dt * 5)); const w = (f, q, k) => (still ? 0 : Math.sin(t * f + q) * k), J = a.joints, B = a.body, lean = 0.1 + 0.95 * glide + w(1.3, 0, 0.05);
    B.rotation.set(lean, 0, w(0.9, 1, 0.05)); B.position.set(0, 3 - 3 * Math.cos(lean) + w(1.7, 0, 0.16), -3 * Math.sin(lean));   // (turned around the middle of the body)
    J.head.rotation.x = -0.75 * lean; J.legR.rotation.set(0.16 + 0.3 * glide + w(1.6, 0, 0.14), 0, -0.03); J.legL.rotation.set(0.34 + 0.16 * glide + w(1.6, 1.4, 0.16), 0, 0.03); J.armL.rotation.set(0.25 + 0.75 * glide + w(1.4, 2, 0.12), 0, 0.3 + w(1.2, 0, 0.07));
  }
  // Of gold: thrown leaning back in one piece, rocking to a stop on its feet where it lands, and in pieces 2 seconds after the hit.
  function statue(dt, act) {
    const B = a.body; gold += dt; if (act === 3) { lean += (0.62 - lean) * (1 - Math.exp(-dt * 5)); rock = 0; } else rock += dt;
    const x = -(act === 3 ? lean : lean * Math.exp(-rock * 3.2) * Math.cos(rock * 11)), k = Math.sin(Math.abs(x)); B.rotation.set(x, 0, 0); if (act === 3) B.position.set(0, 2.9 - 2.9 * Math.cos(x), -2.9 * Math.sin(x)); else B.position.set(0, k * 0.5, 0);
    goldLook(a, gold * 9 + 0.01); if (gold >= 2 && B.visible && act !== 3) { B.visible = false; p.broke = true; }
  }
  // to embers: dark, then smaller and gone
  function burn(k) {
    if (!k && !burnt) return; burnt = k > 0; a.body.visible = k < 1;
    for (const m of Object.values(a.skins)) { if (!m.userData.was) m.userData.was = m.color.clone(); m.color.copy(m.userData.was).multiplyScalar(1 - 0.93 * Math.min(1, k * 1.6)); m.emissive.setRGB(0.95 * k * (1 - k) * 3, 0.07 * k * (1 - k) * 3, 0.03 * k * (1 - k) * 3); if (!k) delete m.userData.was; }
    for (const x of [...a.cloth, ...a.extra]) x.visible = k < 0.3; const s = 1 - 0.55 * k * k; a.body.scale.set(s, s, s);
  }
  return p;
}

// ---------------- what someone wears (users/<name>.avatar) ----------------
// Frixion reads the looks and the staff-made items, and both are checked again here. Colors and what is known already go
// on at once, the rest when it has arrived. still(): is this still the one to wear?
const BUILT_IN = new Map(ITEMS.map(i => [i.id, i]));
export async function dress(person, look, getItems, still) {
  const items = new Map(), ask = [], put = () => { person.a.setLook(look, items); person.fit(); };
  for (const id of lookIds(look)) { const it = BUILT_IN.get(id); if (it) items.set(id, it); else ask.push(id); }
  put(); if (!ask.length || !getItems) return items;
  const got = await getItems(ask); if (!got || !still()) return items;
  for (const id of ask) { const it = cleanItem(id, got.get(id)); if (it) items.set(id, it); }
  put(); return items;
}
export { cleanLook };

// ---------------- how you move ----------------
// hooks: jump(), land(speed, thrown), wall(speed), step()
export function createRunner(hooks) {
  const V = () => new THREE.Vector3(), from = V(), at = { x: 0, y: 0, z: 0 }, pre = { x: 0, y: 0, z: 0 };
  const p = { pos: V(), vel: V(), yaw: 0, ground: true, airT: 0, lag: 0, camLag: 0, fly: null, free: false, skid: 0, dash: null, on: null, want: 0, slow: 0, down: 0, stride: 0, moving: false, bumped: false, turn: 0, act: 0 };
  let walk = null, slip = null;

  p.enter = place => { walk = p.walk = place.walk; slip = place.place.slip || null; };
  p.put = (x, y, z, ry) => { p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.yaw = ry; p.fly = p.dash = p.on = null; p.free = false; p.skid = p.slow = p.down = p.lag = p.camLag = p.airT = p.want = p.act = 0; p.ground = true; };
  // thrown: (x, z) is the direction, up and out how fast. You tumble until you land. stop: and stay where you come down
  p.launch = (x, z, up, out, stop) => { const l = Math.hypot(x, z) || 1; p.vel.set(x / l * out, up, z / l * out); p.fly = { t: 0, stop }; p.free = false; p.dash = null; p.on = null; p.skid = 0; p.ground = false; p.airT = 0.2; p.lag = p.camLag = 0; };
  // Fart Blast: 20 studs on the ground, 46 in the air, fast at first and easing out
  p.blast = (x, z) => { const air = !p.ground, far = air ? 45.5 : 20.5, T = air ? 0.72 : 0.36; p.dash = { x, z, T, v: 2 * far / T, t: 0, air }; if (air) p.vel.y = Math.max(p.vel.y, 13); p.vel.x = p.vel.z = 0; };

  // SPECTATOR flies: no weight, no jumping, and never higher or farther out than `most`
  p.float = (on, most) => { p.free = on; p.most = most; p.fly = p.dash = p.on = null; p.skid = p.want = 0; if (on) { p.ground = false; p.airT = 0.1; p.vel.y = Math.max(p.vel.y, 12); } };

  // dt: this frame. i: { x, z (where to, in the world, 0 to 1 long), y (only while you fly: up or down), jump (held), face (the way to look, or null) }
  p.move = (dt, i) => {
    { const e = Math.exp(-dt * 26); p.lag *= e; p.camLag *= Math.exp(-dt * 11); }
    p.slow = Math.max(0, p.slow - dt); p.want = i.press ? 0.12 : Math.max(0, p.want - dt);
    for (let left = Math.min(dt, 0.25); left > 1e-6;) { const h = Math.min(left, 1 / 40); step(h, i); left -= h; }
    const m = Math.hypot(i.x, i.z), run = Math.hypot(p.vel.x, p.vel.z), was = p.yaw;
    if (!p.fly && !p.down) { const want = p.dash ? Math.atan2(p.dash.x, p.dash.z) : i.face !== null ? i.face : m > 0.05 ? Math.atan2(i.x, i.z) : p.yaw; p.held = i.lock && !p.dash ? Math.min(1, (p.held || 0) + dt * 8) : 0; p.yaw = turnTo(p.yaw, want, Math.max(p.held, 1 - Math.exp(-dt * 26))); }   // (Shift Lock: turned in at once, then exactly with the camera)
    p.turn = dt > 0 ? Math.atan2(Math.sin(p.yaw - was), Math.cos(p.yaw - was)) / dt : 0; p.moving = m > 0.05 && run > 2;
    p.act = p.down ? 4 : p.fly ? 3 : !p.ground && p.airT > 0.07 ? 2 : p.moving ? 1 : 0;
    if (p.act === 1) { p.stride += run * dt; if (p.stride > 6.6) { p.stride = 0; hooks.step(); } } else p.stride = 4;
  };
  function step(dt, i) {
    from.copy(p.pos); const v = p.vel;
    p.skid = Math.max(0, p.skid - dt);
    if (p.free && !p.down) {
      const e = Math.exp(-dt * 5), go = (k, to) => { p.pos[k] += to * dt + (v[k] - to) * (1 - e) / 5; v[k] = to + (v[k] - to) * e; }, m = p.most, far = Math.hypot(p.pos.x - m.x, p.pos.z - m.z);
      go('x', i.x * FLY); go('y', (i.y || 0) * FLY); go('z', i.z * FLY);
      if (far > m.r) { const k = m.r / far; p.pos.x = m.x + (p.pos.x - m.x) * k; p.pos.z = m.z + (p.pos.z - m.z) * k; } p.pos.y = clamp(p.pos.y, m.low, m.high);
      collide(false); p.ground = false; p.airT += dt; return;
    }
    if (p.down) { v.x *= Math.exp(-dt * 5); v.z *= Math.exp(-dt * 5); p.pos.x += v.x * dt; p.pos.z += v.z * dt; }
    else if (p.fly) { p.fly.t += dt; v.x += i.x * 11 * dt; v.z += i.z * 11 * dt; p.pos.x += v.x * dt; p.pos.z += v.z * dt; }
    else {
      const s = RUN * (p.slow > 0 ? COLD.slow : 1), tx = i.x * s, tz = i.z * s, go = Math.hypot(tx, tz) > 0.5, ice = p.ground && slip ? clamp(slip(p.pos.x, p.pos.z) || 0, 0, 1) : 0;
      // how quickly you get to the speed you want: almost at once on the ground, slower in the air, hardly on ice. Worked
      // out exactly for any length of frame.
      const base = p.skid > 0 ? 7 : !p.ground ? (go ? 7 : 2.4) : go ? 22 : 26, r = base + ((go ? 1.5 : 0.55) - base) * ice, e = Math.exp(-r * dt), k = p.dash ? (p.dash.t / p.dash.T) ** 2 : 1;
      p.pos.x += (tx * dt + (v.x - tx) * (1 - e) / r) * k; p.pos.z += (tz * dt + (v.z - tz) * (1 - e) / r) * k;
      v.x = tx + (v.x - tx) * e; v.z = tz + (v.z - tz) * e;
      if (p.dash) { const d = p.dash, at = t => d.v * (t - t * t / (2 * d.T)), t1 = Math.min(d.T, d.t + dt), go = at(t1) - at(d.t); d.t = t1; p.pos.x += d.x * go; p.pos.z += d.z * go; if (t1 >= d.T) p.dash = null; }
    }
    if ((p.want > 0 || i.jump) && !p.fly && !p.down && !(p.dash && p.dash.air) && (p.ground || (p.airT < 0.09 && v.y <= 0))) { v.y = JUMP; p.ground = false; p.airT = 0.1; p.want = 0; hooks.jump(); }
    const g = GRAVITY * (p.dash && p.dash.air ? 0.34 : 1); p.pos.y += v.y * dt - g * dt * dt / 2; v.y -= g * dt;   // (the same jump at every frame rate)
    const fell = v.y, out = Math.hypot(v.x, v.z), stood = p.ground;
    collide(stood);
    if (p.bumped) { if (p.dash && p.dash.t > 0.05) p.dash = null; if (p.fly && out > 14) { v.x *= -0.12; v.z *= -0.12; hooks.wall(out); } }
    if (p.ground && !stood) {
      if (p.fly) { const k = p.fly.stop ? 0 : 0.45; p.fly = null; p.skid = 0.32; v.x *= k; v.z *= k; hooks.land(-fell, true); }
      else if (fell < -14) hooks.land(-fell, false);
    }
    p.airT = p.ground ? 0 : p.airT + dt; if (!p.fly && !p.down) walk.unjam(p, dt, p.ground, R, H, JUMP, GRAVITY);
  }
  // From where you were to where you're going, in small steps: land on what is under you, stop at walls, walk up low steps
  // and down them without leaving the ground (games/ocrng/walk.js has the rules). lag: how far behind you're drawn, so a
  // step up or down looks like a slope.
  function collide(stood) {
    const W = walk, dx = p.pos.x - from.x, dy = p.pos.y - from.y, dz = p.pos.z - from.z, n = Math.min(24, Math.max(1, Math.ceil(Math.max(Math.hypot(dx, dz) / 0.9, Math.abs(dy) / 1.2))));
    let ground = stood && p.vel.y <= 0, head = false; p.bumped = false; at.x = from.x; at.y = from.y; at.z = from.z;
    for (let i = 0; i < n; i++) {
      pre.x = at.x; pre.y = at.y; pre.z = at.z;
      if (!head || dy < 0) at.y += dy / n;
      if (p.vel.y <= 0) { const g = W.floor(pre.x, pre.y + 0.05, pre.z, R); if (at.y <= g) { at.y = g; p.vel.y = 0; ground = true; } }
      at.x += dx / n; at.z += dz / n;
      const r = W.slide(at, pre, { r: R, h: H, step: ground ? STEP : Math.max(1.25, -dy / n + 0.05), lift: ground || p.vel.y <= 0, rise: p.vel.y > 0 });
      if (r.head) { head = true; p.vel.y = 0; }
      if (r.wall) p.bumped = true;
      const g = W.floor(at.x, at.y + 0.05, at.z, R);
      if (at.y < g || (p.vel.y <= 0 && (at.y - g < 0.05 || (ground && at.y - g <= STEP)))) { at.y = g; ground = true; if (p.vel.y < 0) p.vel.y = 0; } else ground = false;
    }
    const rose = at.y - from.y; p.pos.set(at.x, at.y, at.z); p.ground = ground;
    if (ground && (stood || rose > 0.02) && Math.abs(rose) < 4.5) { p.lag -= rose; p.camLag -= rose; }
  }
  return p;
}

// ---------------- how others move ----------------
// Their place comes about ten times a second. They're shown a moment later than it's sent, on a smooth curve through it.
const LET_GO = { x: 0, z: 0, jump: false, press: false, face: null }, NOTHING = { jump() {}, land() {}, wall() {}, step() {} };
export function createTrack() {
  const list = [], out = { x: 0, y: 0, z: 0, r: 0, a: 0, hp: HP, vx: 0, vy: 0, vz: 0 }, err = { x: 0, y: 0, z: 0 };
  let late = 120, want = 120, guess = null, shown = null, run = null;
  const T = {
    out, get last() { return list[list.length - 1] || null; }, get guessing() { return !!guess; },
    clear() { list.length = 0; guess = null; shown = null; err.x = err.y = err.z = 0; },
    add(v, now) {
      const q = T.last; if (q && v.t <= q.t) return;
      if (q && Math.hypot(v.x - q.x, v.y - q.y, v.z - q.z) > (q.a < 2 && v.a < 2 ? 16 : 70)) T.clear();   // (somewhere else at once)
      else if (q && v.t - q.t > 260) list.push({ ...q, t: v.t - 100 });   // (they stood still, and nothing was sent)
      list.push(v); if (list.length > 12) list.shift();
      const w = clamp(now - v.t + 105, 90, 420); want += (w - want) * (w > want ? 0.35 : 0.04);
      if (guess && v.a === 3) guess.heard = true;
    },
    // Someone you just slapped flies off at once on your screen, the same way their own game works out: over the same
    // floors and against the same walls. They're back on what they send when that has got to where they land.
    throwOff(world, x, z, up, o) { if (!shown) return; run ||= createRunner(NOTHING); run.enter(world); run.put(shown.x, shown.y, shown.z, out.r); run.launch(x, z, up, o); guess = { t: 0, heard: false, seen: false, landed: 0 }; },
    get delay() { return late; },
    update(dt, now, floor) {
      if (!list.length) return null;
      late += clamp(want - late, -dt * 60, dt * 250); net(now - late);
      if (guess) {
        const g = guess, l = T.last, p = run.pos, v = run.vel; g.t += dt; run.move(dt, LET_GO); if (!run.fly) g.landed += dt; if (g.heard && out.a === 3) g.seen = true;
        const lost = g.heard && Math.hypot(l.x - p.x, l.z - p.z) > 20 + Math.hypot(v.x, v.z) * 0.35;   // (something else happened to them)
        if (lost || (!g.heard && g.t > 0.7) || (g.seen && out.a !== 3) || g.landed > 1) drop();
        else { out.x = p.x; out.y = p.y + run.lag; out.z = p.z; out.a = run.fly ? 3 : 0; out.vx = v.x; out.vy = v.y; out.vz = v.z; }
      }
      if (!guess) { const e = Math.exp(-dt * 8); err.x *= e; err.y *= e; err.z *= e; out.x += err.x; out.y += err.y; out.z += err.z; if (Math.abs(err.y) > 0.04) { const f = floor(out.x, out.y + 1.6, out.z); if (out.y < f && f - out.y < 1.7) out.y = f; } }
      shown = shown || {}; shown.x = out.x; shown.y = out.y; shown.z = out.z;
      return out;
    },
  };
  function drop() { guess = null; net(lastAt); err.x = run.pos.x - out.x; err.y = run.pos.y - out.y; err.z = run.pos.z - out.z; }
  let lastAt = 0;
  function net(t) {
    lastAt = t; while (list.length > 2 && list[1].t <= t - 200) list.shift();
    let i = list.length - 1; while (i > 0 && list[i].t > t) i--;
    const b = list[i], c = list[i + 1];
    if (!c || t <= b.t) {   // nothing newer yet: a little further the same way, then wait
      const q = list[i - 1], gap = q ? b.t - q.t : 0, k = q && gap < 260 && (b.a === 1 || b.a >= 2) ? clamp(t - b.t, 0, 140) / gap : 0;
      out.x = b.x + (q ? b.x - q.x : 0) * k; out.y = b.y + (q && b.a >= 2 ? b.y - q.y : 0) * k; out.z = b.z + (q ? b.z - q.z : 0) * k; out.r = b.r; out.a = b.a; out.hp = b.hp;
      if (t - b.t > 160) out.vx = out.vy = out.vz = 0; return;
    }
    const a = list[i - 1] || b, d = list[i + 2] || c, w = c.t - b.t, k = (t - b.t) / w, k2 = k * k, k3 = k2 * k;
    for (const n of ['x', 'y', 'z']) {
      const m0 = a.a !== b.a || a === b ? c[n] - b[n] : (c[n] - a[n]) / (c.t - a.t) * w, m1 = d.a !== c.a || d === c ? c[n] - b[n] : (d[n] - b[n]) / (d.t - b.t) * w;
      out[n] = (2 * k3 - 3 * k2 + 1) * b[n] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * c[n] + (k3 - k2) * m1; out['v' + n] = (c[n] - b[n]) / w * 1000;
    }
    out.r = turnTo(b.r, c.r, k); out.a = k < 0.5 ? b.a : c.a; out.hp = c.hp;
  }
  return T;
}
