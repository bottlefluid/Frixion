// Freecam, the same in Overcontrol RNG, Slapfall and Unusual Events: the camera leaves your character and flies on its own,
// through walls too. Your character stays where it is and everybody sees it standing there; nothing can be done from the
// camera (no slaps, no moves, no doors). Going back, the camera glides to where it was, behind your character.
//   const free = createFreecam({ far, speed, still, changed: on => ... })
//   free.start(camera, who)   free.stop(atOnce)   free.on
//   every frame:  free.move(dt, keys, joy, idle)  after turn.tick(dt, free, FLOOR, ROOF), then  free.view(dt, camera, who)
//   after the game has put its own camera where it belongs. It says whether the picture is the freecam's.
// yaw and pitch count as in the games' own cameras, so the same mouse and finger code turns this one.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export const FLOOR = -1.5, ROOF = 1.5;                       // how far you can look up and down
// A leaf, a rail or a curtain right in front of the camera would fill the whole picture, so nothing closer than `want` is drawn while you see yourself from further
// away. Walls stay whole: the camera's corners are looked along first. Every game calls clearView at the end of its own camera, free.view sets it (or puts it back).
const CV = new THREE.Vector3(), CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0], [0, 1]];
export function clearView(cam, ray, dist) {
  let want = Math.min(1.6, (dist - 5) * 0.16); if (want < 0.2) return; const t = Math.tan(cam.fov * Math.PI / 360);
  for (const [x, y] of CORNERS) { CV.set(x * t * cam.aspect, y * t, -1); const l = CV.length(); CV.divideScalar(l).applyQuaternion(cam.quaternion); want = Math.min(want, ray(cam.position, CV, want * l + 0.2) / l - 0.1); if (want < 0.2) return; }
  cam.userData.want = Math.floor(want * 10) / 10;   // (in steps, so that it changes seldom)
}
function setNear(cam, on) {
  const u = cam.userData, w = on && u.want || 0; u.want = 0; if (u.near && cam.near !== u.near) u.near = 0;   // (a game with its own camera has changed it)
  if (!w && !u.near) return; if (!u.near) u.base = cam.near; const n = w ? Math.max(w, u.base) : u.base; u.near = w ? n : 0; if (n !== cam.near) { cam.near = n; cam.updateProjectionMatrix(); }
}
export const REST = { keys: {}, joy: { x: 0, y: 0 } };       // what your character's keys are meanwhile
export const FREE_ICON = '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="6.300" r="2.800"/><circle cx="13.600" cy="6.300" r="2.800"/><rect x="3" y="10.600" width="13.200" height="8.800" rx="1.600"/><path d="M16.200 13.700l4.800-2.500v7.600l-4.800-2.500"/></g>';

const LOOK = new THREE.Vector3(), SIDE = new THREE.Vector3(), WANT = new THREE.Vector3(), AIM = new THREE.Vector3(), AT = new THREE.Vector3(), Q = new THREE.Quaternion();
const BACK = 0.45, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFreecam({ far = 200, speed = 34, still = () => false, changed = () => {} } = {}) {
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), was = new THREE.Vector3(); let home = null, pace = 1, faced = 0;
  // the way it looks
  const look = v => v.set(-Math.sin(F.yaw) * Math.cos(F.pitch), -Math.sin(F.pitch), -Math.cos(F.yaw) * Math.cos(F.pitch));
  const F = {
    on: false, yaw: 0, pitch: 0, pos,
    // who: where your character is. behind: how far to go back first (from first person, so you see yourself)
    start(cam, who, behind = 0) {
      if (F.on) return; cam.getWorldDirection(LOOK); F.pitch = clamp(Math.asin(clamp(-LOOK.y, -1, 1)), FLOOR, ROOF); F.yaw = Math.atan2(-LOOK.x, -LOOK.z);
      pos.copy(cam.position); vel.set(0, 0, 0); if (behind) pos.addScaledVector(look(LOOK), -behind); was.copy(who); home = null; pace = 1; faced = 0; F.on = true; changed(true);
    },
    stop(atOnce) {
      if (!F.on) { if (atOnce) home = null; return; } F.on = false; look(LOOK);
      home = atOnce || still() || pos.distanceTo(was) > 150 ? null : { t: 0, pos: pos.clone(), turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, AT.copy(pos).add(LOOK), THREE.Object3D.DEFAULT_UP)) }; changed(false);
    },
    // the wheel: how fast it flies
    wheel(step) { pace = clamp(pace * (step < 0 ? 1.2 : 1 / 1.2), 0.25, 4); },
    // W goes where you look, Space (or E) up, Q down, Shift faster. It starts and stops within a tenth of a second.
    move(dt, k, joy, idle) {
      if (!F.on) return; look(LOOK); SIDE.set(Math.cos(F.yaw), 0, -Math.sin(F.yaw)); WANT.set(0, 0, 0);
      if (!idle) {
        const x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + joy.x, z = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - joy.y, y = (k[' '] || k.e ? 1 : 0) - (k.q ? 1 : 0);
        WANT.addScaledVector(SIDE, x).addScaledVector(LOOK, z); WANT.y += y; const l = WANT.length(); if (l > 1) WANT.divideScalar(l); WANT.multiplyScalar(speed * pace * (k.shift ? 2.5 : 1));
      }
      // (the way flown while it gets up to speed, exact for any length of frame)
      const e = Math.exp(-dt * 16), run = (1 - e) / 16; pos.addScaledVector(WANT, dt - run).addScaledVector(vel, run); vel.sub(WANT).multiplyScalar(e).add(WANT);
    },
    view(dt, cam, who, clear) {
      setNear(cam, !F.on && !home);
      if (F.on) {
        if (was.distanceToSquared(who) > 1600) { F.stop(true); return false; }   // (your character is suddenly somewhere else)
        was.copy(who); AT.copy(pos).sub(who); if (AT.length() > far) pos.copy(who).add(AT.setLength(far)); if (clear) pos.y = Math.max(pos.y, clear(pos)); cam.position.copy(pos); cam.lookAt(AIM.copy(pos).add(look(LOOK))); return true;
      }
      if (home) { home.t += dt / BACK; const t = home.t; if (t >= 1) { home = null; return false; } const k = t * t * t * (t * (t * 6 - 15) + 10); AT.copy(cam.position); cam.position.lerpVectors(home.pos, AT, k); Q.copy(cam.quaternion); cam.quaternion.slerpQuaternions(home.turn, Q, k); }
      return false;
    },
    // Where the shadows are drawn: around what the camera looks at.
    focus(who) { if (!F.on) return who; look(LOOK); const down = LOOK.y < -0.05 ? (who.y - pos.y) / LOOK.y : 45; AIM.copy(pos).addScaledVector(LOOK, clamp(down, 0, 45)); AIM.y = who.y; return AIM; },
    // You look at your character's face, from the front and near, for a second.
    faces(dt, who, yaw) {
      if (!F.on) return false; AT.set(pos.x - who.x, pos.y - who.y - 4.4, pos.z - who.z); const d = AT.length(); AT.divideScalar(d || 1); look(LOOK);
      faced = d < 16 && AT.x * Math.sin(yaw) + AT.z * Math.cos(yaw) > 0.75 && -AT.dot(LOOK) > 0.93 ? faced + dt : 0; return faced > 1;
    },
  };
  return F;
}
