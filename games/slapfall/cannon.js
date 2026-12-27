// Slapfall: the cannon on the Castle island. You stand behind it and look out over the arena, a red circle on the ground
// shows where the shot goes, and it's a cannonball or yourself that flies there.
//   take() / leave()     you stand at it, or step away
//   steer(dt, x, z)      the keys or the stick; the mouse or a finger turns `cam` (../ocrng/turn.js)
//   stand(dt, run)       where you stand meanwhile, and climbing in
//   fire(self)           a shot (or null: not ready, or nothing there to hit). It still has to be told: shot(s)
//   shot(s)              somebody's shot, yours too: { by, at (when), x, y, z (where to), self }
//   view(dt, camera)     the look over the barrel, easing in and out of the normal one
//   tick(ms)             the balls that are in the air. hit(s) when one comes down.
// Everybody works out the same curve from where it goes to and when it left, so a shot is one small message.
import { lit } from '../ocrng/card.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GRAVITY, GUN } from './rules.js';

const { sin, cos, tan, atan2, hypot, min, max, exp, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), turned = (a, b) => atan2(sin(a - b), cos(a - b));
const UP = 27, BACK = 19, FOV = 46, SIDE = 1.75, NEAR = 1.02, FAR = 0.27, PULL = 62, SPEED = 58, CLIMB = 0.42;   // (UP, BACK: from where you look. For what is close or far to one side it's from ahead of the cannon, or that and the towers would hide it. PULL: what pulls a ball down, less than you, so it can be seen coming)

// how something gets from a to b in T seconds with this much pull
const arc = (a, b, g, T) => ({ x: (b.x - a.x) / T, y: (b.y - a.y) / T + g * T / 2, z: (b.z - a.z) / T });
// a shot at b: how far the barrel is lifted (always a little, so it clears the wall), where it leaves the mouth, how fast, and how long it takes
export function solve(gun, b, self) {
  const g = self ? GRAVITY : PULL, d = hypot(b.x - gun.x, b.z - gun.z), T = max(self ? 0.9 + d / 150 : 1.15 + d / 125, Math.sqrt(max(0, 2 * (d * 0.4 + gun.y + 5 - b.y) / g))), yaw = atan2(b.x - gun.x, b.z - gun.z); let up = 0.5, m, v;
  for (let i = 0; i < 4; i++) { m = gun.mouth(yaw, up); v = arc(m, b, g, T); up = clamp(atan2(v.y, hypot(v.x, v.z)), -0.12, 1.1); }
  return { yaw, up, m, v, T, g };
}

// the circle on the ground: it lies on whatever is there
function createRing(scene) {
  const N = 60, B = [[0, 0.9], [0.075, 0.9], [0.075, 0.1], [0.87, 0.2], [0.87, 1], [1, 1]], geo = new THREE.BufferGeometry(), P = new Float32Array(N * B.length * 3), C = new Float32Array(N * B.length * 4), I = [], red = new THREE.Color('#E0301E');
  B.forEach(([, a], j) => { for (let i = 0; i < N; i++) { C.set([red.r, red.g, red.b, a], (j * N + i) * 4); if (j) { const k = (i + 1) % N, u = (j - 1) * N, v = j * N; I.push(u + i, v + i, v + k, u + i, v + k, u + k); } } });
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(C, 4)); geo.setIndex(I);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; scene.add(mesh);
  let was = '';
  return {
    mesh, mat, hide() { mesh.visible = false; was = ''; },
    lay(walk, x, y, z, R) {
      mesh.visible = true; const key = [x, y, z, R].map(v => v.toFixed(2)).join(); if (key === was) return; was = key; let last = -1, H = [];
      B.forEach(([k], j) => { if (k !== last) { last = k; H = Array.from({ length: k ? N : 1 }, (_, i) => { const a = i / N * PI * 2; return clamp(walk.floor(x + cos(a) * R * k, y + 5, z + sin(a) * R * k), y - 2, y + 5) + 0.22; }); } for (let i = 0; i < N; i++) { const a = i / N * PI * 2, n = (j * N + i) * 3; P[n] = x + cos(a) * R * k; P[n + 1] = H[k ? i : 0]; P[n + 2] = z + sin(a) * R * k; } });
      geo.attributes.position.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}

export function createCannon({ scene, still, place, walk, now, fx, sfx, hit }) {
  const ballGeo = new THREE.IcosahedronGeometry(1.15, 2), ballMat = lit({ color: '#33353b', roughness: 0.55, metalness: 0.35 }), ring = createRing(scene), rings = [], shots = [];
  const EYE = new THREE.Vector3(), DIR = new THREE.Vector3(), HERE = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
  const cam = { yaw: null, pitch: 0.5 }; let on = false, at = null, climb = null, k = 0, vx = 0, vz = 0, beat = 0;
  const gun = () => (place() || {}).cannon || null, eye = () => { const c = gun(), a = clamp(max((cam.pitch - 0.5) / 0.3, (Math.abs(turned(cam.yaw, c.face + PI)) - 0.45) / 0.6), 0, 1), back = BACK - a * a * (3 - 2 * a) * 27; EYE.set(c.x + sin(cam.yaw) * back, c.y + UP, c.z + cos(cam.yaw) * back); DIR.set(-sin(cam.yaw) * cos(cam.pitch), -sin(cam.pitch), -cos(cam.yaw) * cos(cam.pitch)); };
  // what is in the middle of the picture: ground outside the Castle, or nothing
  function find() {
    const W = walk(), C = place().castle, far = 420; O.copy(EYE).addScaledVector(DIR, 46); const t = W.ray(O, DIR, far); if (t >= far - 1) return null;
    const x = O.x + DIR.x * (t + 0.3), z = O.z + DIR.z * (t + 0.3), y = W.floor(x, O.y + DIR.y * t + 3, z); return y < -50 || hypot(x - C.x, z - C.z) < C.R + GUN.reach + 3 ? null : { x, y, z };
  }
  const T = {
    cam, last: -1e9, get on() { return on; }, get at() { return at; }, get climbing() { return !!climb; }, get k() { return k; }, get left() { return max(0, T.last + GUN.every - now()); },
    take() { const c = gun(), home = c.face + PI; if (cam.yaw === null || Math.abs(turned(cam.yaw, home)) > SIDE) { cam.yaw = home; cam.pitch = 0.5; } on = true; climb = null; vx = vz = 0; eye(); at = find(); },
    leave() { on = false; climb = null; at = null; ring.hide(); },
    steer(dt, x, z) {
      const c = gun(); if (!climb) {
        const e = 1 - exp(-dt * 9); vx += (x * SPEED - vx) * e; vz += (z * SPEED - vz) * e; const h = c.y + UP, d = h / tan(cam.pitch);   // (over the ground it's as quick far away as close by)
        cam.yaw -= vx * dt / d; cam.pitch += vz * dt * h / (d * d + h * h);
      }
      cam.pitch = clamp(cam.pitch, FAR, NEAR); const home = c.face + PI; cam.yaw = home + clamp(turned(cam.yaw, home), -SIDE, SIDE); eye(); if (!climb) at = find();
      if (at) { const s = solve(c, at); c.aim(s.yaw, s.up); beat += dt; ring.lay(walk(), at.x, at.y, at.z, GUN.reach); const calm = T.left > 0 || climb ? 0.34 : still ? 0.95 : 0.88 + 0.12 * sin(beat * 4); ring.mat.opacity += (calm - ring.mat.opacity) * (1 - exp(-dt * 10)); } else { ring.hide(); c.aim(cam.yaw + PI, 0.5); }
    },
    // You stand to the left of its trail and go round with it. Climbing in is a hop to the mouth; true: you're in.
    stand(dt, run) {
      const c = gun(), yaw = cam.yaw + PI, p = run.pos; run.fly = run.dash = null; run.ground = true; run.airT = run.lag = run.camLag = 0; HERE.copy(p);
      if (climb) {
        climb.t = min(1, climb.t + dt / CLIMB); const u = climb.t, m = c.mouth(climb.s.yaw, climb.s.up); p.set(climb.from.x + (m.x - climb.from.x) * u, climb.from.y + (m.y - 1.6 - climb.from.y) * u + sin(u * PI) * 5, climb.from.z + (m.z - climb.from.z) * u);
        run.yaw = climb.s.yaw; run.act = 2; run.moving = false; run.vel.set(0, 0, 0); return u >= 1;
      }
      const x = c.x - sin(yaw) * 4.6 + cos(yaw) * 3.1, z = c.z - cos(yaw) * 4.6 - sin(yaw) * 3.1, e = 1 - exp(-dt * 7); p.x += (x - p.x) * e; p.z += (z - p.z) * e; p.y = walk().floor(p.x, p.y + 2.5, p.z, 0.6);
      const v = dt > 0 ? hypot(p.x - HERE.x, p.z - HERE.z) / dt : 0; run.moving = v > 3; run.act = run.moving ? 1 : 0; run.vel.set(dt > 0 ? (p.x - HERE.x) / dt : 0, 0, dt > 0 ? (p.z - HERE.z) / dt : 0); if (run.vel.length() > 30) run.vel.setLength(30); run.yaw += turned(run.moving && v > 9 ? atan2(run.vel.x, run.vel.z) : yaw, run.yaw) * (1 - exp(-dt * 12)); return false;
    },
    fire(self) { if (!on || !at || climb || T.left > 0) return null; if (self) climb = { t: 0, from: null, s: solve(gun(), at, true), to: at }; return { x: +at.x.toFixed(1), y: +at.y.toFixed(1), z: +at.z.toFixed(1), self: !!self }; },
    from(p) { if (climb) climb.from = { x: p.x, y: p.y, z: p.z }; },   // (climbing in starts here)
    get flight() { return climb && climb.s; },
    shot(s) {
      const c = gun(); if (!c) return; T.last = max(T.last, s.at); const v = solve(c, s, s.self), l = hypot(v.v.x, v.v.y, v.v.z) || 1; c.aim(v.yaw, v.up); c.fired(); fx.muzzle(v.m, { x: v.v.x / l, y: v.v.y / l, z: v.v.z / l }); sfx('cannon', v.m);
      const r = rings.pop() || createRing(scene); r.mat.opacity = 0; const o = { ...s, ...v, x: s.x, y: s.y, z: s.z, ring: r, ball: null, puff: 0 }; if (!s.self) { o.ball = new THREE.Mesh(ballGeo, ballMat); o.ball.position.copy(v.m); scene.add(o.ball); } shots.push(o); if (shots.length > 6) end(shots.shift());
    },
    tick(dt, ms) {
      for (const s of [...shots]) {
        const t = (ms - s.at) / 1000; if (t >= s.T || t < -2) { shots.splice(shots.indexOf(s), 1); end(s); if (t >= s.T && t < s.T + 1.5 && !s.self) { fx.boom({ x: s.x, y: s.y, z: s.z }); sfx('cannonhit', s); hit(s); } continue; }
        s.ring.lay(walk(), s.x, s.y, s.z, GUN.reach); s.ring.mat.opacity = min(1, t * 4) * (still ? 0.95 : 0.8 + 0.2 * sin(t * (6 + t * 5)));
        if (!s.ball) continue; const u = max(0, t), q = s.ball.position; q.set(s.m.x + s.v.x * u, s.m.y + s.v.y * u - s.g * u * u / 2, s.m.z + s.v.z * u); s.ball.rotation.x += dt * 5; if ((s.puff -= dt) < 0) { s.puff = 0.045; fx.wisp(q); }
      }
    },
    view(dt, camera) {
      k = clamp(k + (on && !(climb && climb.t > 0.6) ? dt * 2.4 : -dt * 2.6), 0, 1); if (!k || !gun()) { k = gun() ? k : 0; return; } const e = k * k * (3 - 2 * k);
      eye(); O.copy(EYE).add(DIR); M.lookAt(EYE, O, Y); Q.setFromRotationMatrix(M); camera.position.lerp(EYE, e); camera.quaternion.slerp(Q, e); camera.fov += (FOV - camera.fov) * e; camera.updateProjectionMatrix();
    },
    clear() { T.leave(); k = 0; T.last = -1e9; for (const s of shots.splice(0)) end(s); },
    dispose() { T.clear(); ring.dispose(); for (const r of rings) r.dispose(); ballGeo.dispose(); ballMat.dispose(); },
  };
  function end(s) { if (s.ball) scene.remove(s.ball); s.ring.hide(); rings.push(s.ring); }
  return T;
}
