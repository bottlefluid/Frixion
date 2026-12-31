// Lost City: climbing, the grappling hook, the glider and wading. The same out in the city and in the temples:
// place: { walk, vines: [{ x, y, z, ry, w, h, nx, nz, off }], rings: [{ x, y, z, to, off }], lifts: [{ x, z, r, y0, y1, off }], wetAt(x, z) }
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { hookHead, wing } from './things.js';
const { sin, cos, min, max, abs, hypot, PI, exp, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const REACH = 64;

export function createMoves(g, k, scene, H) {   // H: { has(tool), max() → breath, hurt }
  const M = { mode: '', breath: 100, vine: null, u: 0, h: 0, ring: null, target: null, t: 0, ph: 0, wet: false, deep: 0, glided: 0, up: false, tired: false }; let place = null, vs = 0, vy = 0, bank = 0, over = null, leap = 0, from = new THREE.Vector3(), rest = 0, drip = 0, was = 0;
  const wingM = k.moving(wing, { fine: 0.6 }), headM = k.moving(b => hookHead(b, 0, -0.5, 0), { fine: 0.3 }); for (const m of [wingM, headM]) { m.visible = false; scene.add(m); m.castShadow = true; } wingM.scale.setScalar(0.001);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5), new THREE.MeshLambertMaterial({ color: '#cbb487' })); rope.visible = false; rope.frustumCulled = false; scene.add(rope);
  const side = v => ({ x: v.nz, z: -v.nx }), stopStill = () => { g.still1 = false; const p = g.run; p.lag = p.camLag = 0; };
  function off(vx = 0, up = 0, vz = 0) { const p = g.run; M.mode = ''; M.vine = null; stopStill(); p.vel.set(vx, up, vz); p.ground = false; p.airT = 0.2; }
  function grab(v, p) { const r = side(v); M.mode = 'climb'; M.vine = v; M.u = clamp((p.pos.x - v.x) * r.x + (p.pos.z - v.z) * r.z, -v.w / 2 + 0.6, v.w / 2 - 0.6); M.h = p.pos.y - v.y; g.still1 = true; p.vel.set(0, 0, 0); leap = 0; over = null; rest = 0; from.copy(p.pos); g.sfx.play('leaf', { at: p.pos, volume: 0.7 }); }
  // the vine in front of you, if you walk into it
  function vineAt(p, x, z) { for (const v of place.vines) { if (v.off) continue; const dx = p.pos.x - v.x, dz = p.pos.z - v.z; if (abs(dx) + abs(dz) > v.w + 4) continue; const o = dx * v.nx + dz * v.nz, u = dx * v.nz - dz * v.nx, h = p.pos.y - v.y; if (o < -0.6 || o > (v.far || 2.1) || abs(u) > v.w / 2 || h < -2.5 || h > v.h - 1.6) continue; if (x * v.nx + z * v.nz < -0.25) return v; } return null; }
  function climb(dt, IN) {
    const p = g.run, v = M.vine, r = side(v); M.t += dt; if (v.off) { off(v.nx * 6, 0, v.nz * 6); return; }
    if (over) { over.t += dt / 0.34; const e = min(1, over.t), s = e * e * (3 - 2 * e); p.pos.lerpVectors(over.a, over.b, s); p.pos.y = over.a.y + (over.b.y - over.a.y) * min(1, e * 1.5); if (e >= 1) { over = null; M.mode = ''; M.vine = null; stopStill(); p.vel.set(0, 0, 0); p.ground = true; p.airT = 0; } return; }
    const cy = g.cam.yaw, k1 = cos(cy) * v.nz + sin(cy) * v.nx, up = -IN.dz, sd = IN.dx * (k1 >= 0 ? 1 : -1), go = hypot(up, sd) > 0.1, sp = 8.4 * g.own.speed; M.ph += (abs(up) * 5 + abs(sd) * 4) * dt; if (go && floorOf(M.ph) !== floorOf(M.ph - (abs(up) * 5 + abs(sd) * 4) * dt)) g.sfx.play('leaf', { at: p.pos, volume: 0.3, pitch: 0.9 + Math.random() * 0.3 });
    if (IN.press) { if (up > 0.3 && M.breath > 14) { leap = 0.24; M.breath -= 9; g.sfx.play('jump', { volume: 0.5 }); } else { off(v.nx * 17, 25, v.nz * 17); p.yaw = atan2(v.nx, v.nz); g.sfx.play('jump', { volume: 0.6 }); return; } }
    if (leap > 0) { leap -= dt; M.h += 25 * dt; } else M.h += up * sp * dt; M.u = clamp(M.u + sd * sp * 0.85 * dt, -v.w / 2 + 0.6, v.w / 2 - 0.6); if (!g.own.breath) M.breath = max(0, M.breath - (go ? 6.5 : 2.4) * dt);
    const gx = v.x + r.x * M.u + v.nx * 0.95, gz = v.z + r.z * M.u + v.nz * 0.95, f = place.walk.floor(gx, max(v.y + M.h, p.pos.y) + 0.4, gz, 0.3);
    if (up < -0.1 && v.y + M.h <= f + 0.05) { M.mode = ''; M.vine = null; stopStill(); p.pos.set(gx, f, gz); p.ground = true; p.airT = 0; return; } if (v.y + M.h < f) M.h = f - v.y;
    if (M.h > v.h - 3.4 && (up > 0 || leap > 0)) { const tx = gx - v.nx * 2.7, tz = gz - v.nz * 2.7, ty = place.walk.floor(tx, v.y + v.h + 2.2, tz, 0.4); if (ty > v.y + v.h - 3.5) { over = { t: 0, a: p.pos.clone(), b: new THREE.Vector3(tx, ty, tz) }; g.sfx.play('leaf', { at: p.pos, volume: 0.6 }); return; } } M.h = min(M.h, v.h - 1.6);
    const e = 1 - exp(-dt * 20); p.pos.x += (gx - p.pos.x) * e; p.pos.z += (gz - p.pos.z) * e; p.pos.y += (v.y + M.h - p.pos.y) * e; p.yaw += atan2(sin(atan2(-v.nx, -v.nz) - p.yaw), cos(atan2(-v.nx, -v.nz) - p.yaw)) * e; p.moving = false; p.ground = false; p.airT = 0;
    if (M.breath <= 0) { off(v.nx * 7, 0, v.nz * 7); M.tired = true; g.ui.say('Out of breath.', 'bad'); g.sfx.play('no', { gap: 900 }); }
  }
  const floorOf = Math.floor;
  // the ring nearest to the middle of the picture that you could reach
  function look() {
    M.target = null; if (!H.has('hook') || M.mode === 'hook') return; const c = g.camera; c.getWorldDirection(A); let best = 0.86; Q.set(g.run.pos.x, g.run.pos.y + 4.4, g.run.pos.z);
    for (const r of place.rings) { if (r.off) continue; const d = hypot(r.x - Q.x, r.y - Q.y, r.z - Q.z); if (d > REACH || d < 7) continue; B.set(r.x, r.y, r.z).sub(c.position).normalize(); const a = B.dot(A) - d * 0.0008; if (a < best) continue; B.set(r.x - Q.x, r.y - Q.y, r.z - Q.z).normalize(); if (place.walk.ray(Q, B, d) < d - 3.2) continue; best = a; M.target = r; }
  }
  function shoot(r = M.target) { if (!r || M.mode === 'hook') return false; const p = g.run; if (M.mode === 'climb') M.vine = null; M.mode = 'hook'; M.ring = r; M.t = 0; g.still1 = true; p.vel.set(0, 0, 0); p.yaw = atan2(r.x - p.pos.x, r.z - p.pos.z); from.copy(p.pos); over = null; g.sfx.play('whoosh', { volume: 0.9 }); return true; }
  function hook(dt) {
    const p = g.run, r = M.ring; M.t += dt; const T0 = 0.2; p.ground = false; p.airT = 0; p.moving = false; A.set(r.x, r.y - 6.2, r.z); if (M.t < T0) return; if (!M.hit) { M.hit = 1; g.sfx.play('clank', { at: r, volume: 0.9 }); }
    if (!over) { B.subVectors(A, p.pos); const d = B.length(), v = min(60, 18 + (M.t - T0) * 170) * dt; if (d > v + 0.5) { p.pos.addScaledVector(B, v / d); return; } p.pos.copy(A); over = { t: 0, a: p.pos.clone(), b: new THREE.Vector3(r.to.x, r.to.y, r.to.z) }; g.sfx.play('jump', { volume: 0.6 }); }
    const L = max(0.32, over.a.distanceTo(over.b) / 30); over.t += dt / L; const e = min(1, over.t); p.pos.lerpVectors(over.a, over.b, e); p.pos.y += sin(e * PI) * (1.6 + max(0, over.b.y - over.a.y) * 0.4); if (over.b.x !== over.a.x || over.b.z !== over.a.z) p.yaw = atan2(over.b.x - over.a.x, over.b.z - over.a.z); if (e >= 1) { over = null; M.mode = ''; M.hit = 0; stopStill(); p.vel.set(0, -4, 0); p.ground = true; p.airT = 0; g.sfx.play('land', { at: p.pos, volume: 0.5 }); }
  }
  function drop() { if (M.mode === 'climb' || M.mode === 'hook') { M.mode = ''; M.vine = M.ring = over = null; M.hit = 0; stopStill(); } else M.mode = ''; }

  M.enter = p => { drop(); place = p; vy = 0; M.wet = false; };
  M.drop = drop; M.shoot = shoot; M.full = () => { M.breath = H.max(); };
  M.move = (dt, IN) => {
    const p = g.run, top = H.max(); g.pace = 1; if (g.own.breath) M.breath = top; if (g.own.fly || g.ride || g.rooted && M.mode === '') { if (M.mode) drop(); M.up = false; return; }
    if (M.mode === 'climb') { climb(dt, IN); return; } if (M.mode === 'hook') { hook(dt); return; }
    const wet = place.wetAt(p.pos.x, p.pos.z), deep = wet - p.pos.y; M.deep = deep; const inW = deep > 0.5; if (inW !== M.wet) { M.wet = inW; if (inW && p.vel.y < -8) { g.sfx.play('splash', { at: p.pos }); g.puffs.burst(A.set(p.pos.x, wet + 0.2, p.pos.z), '#d6efe8', 10, 9, 0.3); } } if (deep > 1.6) { g.pace = deep > 3.4 ? 0.62 : 0.78; } M.swim = deep > 3.5 && !g.rooted; if (M.swim) { p.ground = false; if (!M.swam) vs = max(p.vel.y, -14); vs += (clamp((deep - 3.1) * 5, -7, 11) - vs) * (1 - exp(-dt * 6)); p.vel.y = vs + 90 * dt; g.pace = 0.7; if (IN.press && deep < 4.6) { p.vel.y = 31; p.airT = 0.2; g.sfx.play('splash', { at: p.pos, volume: 0.6 }); vs = 31; } } M.swam = M.swim; if (inW && p.moving && (drip += dt) > 0.34) { drip = 0; g.sfx.play('splash', { at: p.pos, volume: 0.16, pitch: 1.2 + Math.random() * 0.3 }); g.puffs.burst(A.set(p.pos.x, wet + 0.1, p.pos.z), '#d6efe8', 3, 4, 0.2); }
    if (p.ground || inW) { rest += dt; if (rest > 0.25) M.breath = min(top, M.breath + 42 * dt); if (M.breath > 25) M.tired = false; } else rest = 0;
    if (!M.tired && M.breath > 3 && hypot(IN.x, IN.z) > 0.2) { const v = vineAt(p, IN.x, IN.z); if (v && !(p.ground && p.pos.y > v.y + v.h - 4)) { grab(v, p); return; } }
    // the glider: jump held while you fall
    const glide = H.has('glider') && !p.ground && !inW && p.airT > 0.22 && IN.jump && (M.up || p.vel.y < -1) && M.breath > 0; if (glide !== M.up) { M.up = glide; if (glide) { vy = max(p.vel.y, -26); was = p.vel.y; g.sfx.play('cloth', { at: p.pos }); } else if (!p.ground) g.sfx.play('cloth', { at: p.pos, volume: 0.5, pitch: 0.8 }); }
    if (glide) {
      let to = -5.2; for (const l of place.lifts) if (!l.off && hypot(p.pos.x - l.x, p.pos.z - l.z) < l.r && p.pos.y > l.y0 - 2 && p.pos.y < l.y1 + 4) { to = min(17, (l.y1 - p.pos.y) * 2.4); M.breath = min(top, M.breath + 24 * dt); } if (to < 0 && !g.own.breath) M.breath = max(0, M.breath - 3 * dt);
      vy += (to - vy) * (1 - exp(-dt * (to > vy ? 5 : 2.2))); p.vel.y = vy + 45 * dt; g.pace = 1.32; if (hypot(IN.x, IN.z) < 0.15 && to < 0) { IN.x = sin(p.yaw) * 0.62; IN.z = cos(p.yaw) * 0.62; } M.glided = 0.4; if (M.breath <= 0) { M.up = false; g.ui.say('Out of breath.', 'bad'); }
    } else M.glided = max(0, M.glided - dt);
  };
  // arms and legs, the rope and the glider, after the body has moved
  M.after = dt => {
    const p = g.run, j = g.p.a.joints, s = g.p.root.scale.x; look();
    if (M.mode === 'climb') { const a = sin(M.ph * 1.25), e = over ? 0.3 : 1; j.armL.rotation.set(-2.7 * e + a * 0.42, 0, 0.12); j.armR.rotation.set(-2.7 * e - a * 0.42, 0, -0.12); if (j.legL) { j.legL.rotation.set(-0.35 - a * 0.42, 0, 0); j.legR.rotation.set(-0.35 + a * 0.42, 0, 0); } }
    if (M.swim) { const a = g.t * 5; j.armL.rotation.set(-1.5 + sin(a) * 0.5, 0, 0.5 + cos(a) * 0.4); j.armR.rotation.set(-1.5 + sin(a) * 0.5, 0, -0.5 - cos(a) * 0.4); if (j.legL) { j.legL.rotation.set(sin(a * 1.3) * 0.5, 0, 0); j.legR.rotation.set(-sin(a * 1.3) * 0.5, 0, 0); } }
    const op = M.up ? 1 : 0.001, w = wingM.scale.x + (op - wingM.scale.x) * (1 - exp(-dt * (M.up ? 14 : 20))); wingM.visible = w > 0.03; if (wingM.visible) { bank += (clamp(-p.turn * 0.16, -0.5, 0.5) - bank) * (1 - exp(-dt * 6)); wingM.scale.set(w * s, s, w * s); wingM.position.set(p.pos.x, p.pos.y + 6.8 * s, p.pos.z); wingM.rotation.set(clamp(-vy * 0.012, -0.2, 0.16), p.yaw, bank, 'YXZ'); j.armL.rotation.set(-3.0, 0, 0.18); j.armR.rotation.set(-3.0, 0, -0.18); if (j.legL) { const q = sin(g.t * 2.2) * 0.12; j.legL.rotation.set(0.45 + q, 0, 0); j.legR.rotation.set(0.6 - q, 0, 0); } }
    const h = M.mode === 'hook' && !(over && over.t > 0.35); rope.visible = headM.visible = h; if (h) { const r = M.ring, e = min(1, M.t / 0.2); j.armR.rotation.set(-2.5, 0, 0); j.armR.updateWorldMatrix(true, false); A.set(0, -1.9, 0).applyMatrix4(j.armR.matrixWorld); if (A.distanceToSquared(p.pos) > 160) A.set(p.pos.x, p.pos.y + 5, p.pos.z); B.set(r.x, r.y, r.z).sub(A).multiplyScalar(e).add(A); headM.position.copy(B); Q.subVectors(B, A); const d = max(0.01, Q.length()); headM.quaternion.setFromUnitVectors(UP, Q.divideScalar(d)); rope.position.addVectors(A, B).multiplyScalar(0.5); rope.scale.set(1, d, 1); rope.quaternion.copy(headM.quaternion); }
  };
  M.dispose = () => { for (const m of [wingM, headM, rope]) m.removeFromParent(); rope.geometry.dispose(); rope.material.dispose(); };
  return M;
}
