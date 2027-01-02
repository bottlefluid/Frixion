// The Long Freeze: loose things. Everything lies in the world and is moved with the mouse: point at it, hold the button and pull it
// wherever you want, let go and it falls or flies. What touches the fire burns (raw food cooks), what touches the Supply Crate is in it.
// Only one page moves a thing at a time (the host says who, sim.js: grab, set, into), everybody else sees where it is.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import * as R from './rules.js';
import { SPOTS, level } from './sim.js';
import { EDGE } from './map.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, exp, round, sqrt } = Math, V3 = THREE.Vector3, TAU = PI * 2, clamp = (v, a, b) => min(b, max(a, v)), UP = new V3(0, 1, 0), r2 = v => round(v * 100) / 100;
export const REACH = 13, ARM = 9.5, GRAV = 66;   // how far away you can take something, how far you hold it in front of you, how it falls

export function createLoose(g, map, view, o) {
  const walk = map.walk, ground = (x, z) => g.ground(x, z), A = new V3(), B = new V3(), C = new V3(), D = new V3(), E = new V3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), still = g.still, sizes = new Map(), fly = [];
  let hover = null, held = null;
  // how big a thing is: { r (half its width), h }
  const size = k => { let s = sizes.get(k); if (!s) { const b = new THREE.Box3().setFromObject(k === 'sack' ? view.sackModel() : g.closet.copy(k)), q = b.getSize(new V3()); sizes.set(k, s = { r: clamp((q.x + q.z) / 4, 0.35, 1.3), h: clamp(q.y * 0.86, 0.3, 1.6) }); } return s; };
  // the highest thing under (x, z), below y: the ground, a roof, or something else that lies there
  function under(x, z, y, i, r) { let f = walk.floor(x, y + 0.5, z); for (const q of view.drops.values()) { const d = q.d; if (d.i === i || d.h || q.body || q.t < 1) continue; const s = size(d.k); if (abs(d.x - x) > 2.6 || hypot(d.x - x, d.z - z) > (s.r + r) * 0.62) continue; const t = d.y + s.h; if (t <= y + 0.5 && t > f) f = t; } return f; }

  // ---------------- what the mouse points at ----------------
  const phone = () => g.touch;
  function look() {
    if (!o.free()) return null; const p = g.run.pos, { from, way } = g.pointer(); let b = null, s = 1; A.set(p.x, p.y + 3, p.z);
    for (const q of view.drops.values()) {
      const d = q.d; if (q.body || d.h && d.h !== g.me.uid || q.age < 0.7 || o.busy(d.i)) continue; const z = size(d.k); C.set(d.x, d.y + z.h * 0.5, d.z); if (C.distanceTo(A) > REACH) continue;
      if (phone()) { const far = hypot(d.x - p.x, d.z - p.z), a = atan2(d.x - p.x, d.z - p.z) - (g.lock ? g.cam.yaw + PI : g.run.yaw), v = (far + abs(atan2(sin(a), cos(a))) * 2.4) / 11; if (far < 9 && v < s && !walled(d)) { s = v; b = q; } continue; }   // (nothing points on a phone: what lies in front of you)
      B.copy(C).sub(from); const t = B.dot(way); if (t < 0.5) continue; const off = B.addScaledVector(way, -t).length(), v = off / (z.r * 0.85 + 0.35 + t * 0.012) * (1 + t * 0.004); if (v < s && !walled(d)) { s = v; b = q; }
    }
    return b;
  }
  // Is there a wall in between? Straight to it, or level at the height of the eyes: a table, a bench or a chest hides nothing.
  const W0 = new V3(), W1 = new V3(); function walled(d) {
    const p = g.run.pos, sees = (y0, y1) => { W0.set(p.x, p.y + y0, p.z); W1.set(d.x, y1, d.z).sub(W0); const l = W1.length(); return l < 2 || walk.ray(W0, W1.divideScalar(l), l) > l - 1.4; };
    return !(sees(3, d.y + size(d.k).h * 0.5 + 0.3) || abs(d.y - p.y) < 5 && sees(4.4, p.y + 4.4));
  }

  // ---------------- one thing that moves ----------------
  const body = (m, k, n, i) => ({ m, k, n, i, p: m.position.clone(), v: new V3(), ry: m.rotation.y, spin: 0, r: size(k).r, h: size(k).h, t: 0, rest: 0 });
  function pose(b, dt) { const s = still ? 0 : hypot(b.v.x, b.v.z); if (b.hold) { b.lean = (b.lean || 0) + (clamp(s * 0.018, 0, 0.5) - (b.lean || 0)) * (1 - exp(-dt * 10)); Q.setFromAxisAngle(UP, b.ry); if (s > 0.5) { D.set(b.v.z, 0, -b.v.x).normalize(); Q2.setFromAxisAngle(D, b.lean); Q.premultiply(Q2); } b.m.quaternion.slerp(Q, 1 - exp(-dt * 14)); } else if (b.rest) b.m.quaternion.slerp(Q.setFromAxisAngle(UP, b.ry), 1 - exp(-dt * 20)); else if (s > 2) { D.set(b.v.z, 0, -b.v.x).normalize(); b.m.quaternion.premultiply(Q2.setFromAxisAngle(D, min(0.4, s * 0.45 * dt))); } b.m.position.copy(b.p); }
  // is it at the fire, in the crate or over a pot?
  function touches(b) {
    const l = level(o.w), x = b.p.x, y = b.p.y, z = b.p.z; if (hypot(x, z) < 3.5 + l * 0.45 + b.r * 0.3 && y < ground(0, 0) + 5) return { at: 'fire' };
    { const s = SPOTS.crate, dx = x - s.x, dz = z - s.z, c = cos(s.ry), q = sin(s.ry), gy = ground(s.x, s.z); if (abs(dx * c - dz * q) < 3.5 && abs(dx * q + dz * c) < 2.4 && y > gy - 0.5 && y < gy + 5) return { at: 'crate' }; }
    for (const n of o.w.builds) if (n.k === 'pot' && hypot(n.x - x, n.z - z) < 1.9 && y < ground(n.x, n.z) + 5) return { at: 'pot', b: n.i }; return null;
  }
  // it goes in there, or jumps back out
  function goes(b) {
    const t = b.ghost ? null : touches(b); if (!t) { b.was = ''; return false; } if (o.into(b, t)) return true; if (b.was !== t.at) { b.was = t.at; o.refuse(b, t); } if (!b.hold) { const s = t.at === 'fire' ? { x: 0, z: 0 } : t.at === 'crate' ? SPOTS.crate : o.w.builds.find(n => n.i === t.b), dx = b.p.x - s.x, dz = b.p.z - s.z, d = hypot(dx, dz) || 1; b.v.set(dx / d * 11, 15, dz / d * 11); } return false;
  }
  function falls(b, dt) {   // true: it lies still
    b.t += dt; for (let left = min(dt, 0.1); left > 0; left -= 0.017) {
      const h = min(left, 0.017); if (b.rest) { b.rest += h; if (b.rest > 0.16) return true; continue; } b.v.y = max(-90, b.v.y - GRAV * h); const s = hypot(b.v.x, b.v.z); if (s > 0.4) { D.set(b.v.x / s, 0, b.v.z / s); E.copy(b.p); E.y += b.h * 0.6 + 0.15; const q = s * h + b.r * 0.5, d = walk.ray(E, D, q); if (d < q - 0.01) { b.v.x *= -0.3; b.v.z *= -0.3; if (s > 9) o.sound('stow', b, 0.5); } }
      b.p.addScaledVector(b.v, h); const e = hypot(b.p.x, b.p.z); if (e > EDGE) { b.p.x *= EDGE / e; b.p.z *= EDGE / e; } const f = under(b.p.x, b.p.z, b.p.y + 0.3, b.i, b.r);
      if (b.p.y <= f) { b.p.y = f; if (b.v.y < -17 && b.t < 4) { b.v.y *= -0.26; b.v.x *= 0.5; b.v.z *= 0.5; o.sound('lands', b, min(1, -b.v.y / 9)); } else { const m = hypot(b.v.x, b.v.z); b.v.y = 0; b.v.multiplyScalar(exp(-h * 11)); if (m < 1.2 || b.t > 5) { b.rest = 0.001; b.v.set(0, 0, 0); o.sound('lands', b, 0.35); } } }
      if (goes(b)) return false;
    } return !!b.rest && b.rest > 0.16;
  }

  // ---------------- in your hand ----------------
  function aimAt(b) {   // where it should be: on what the mouse points at, or as far away as your arm reaches
    const p = g.run.pos, { from, way } = g.pointer(); A.set(p.x, p.y + 3.2, p.z); B.copy(from).sub(A); const t0 = -B.dot(way), t1 = max(walk.ray(C.copy(from).addScaledVector(way, max(0, t0)), way, 70) + max(0, t0), 0); C.copy(from).addScaledVector(way, t1);
    if (C.distanceTo(A) > b.arm) { const c2 = B.lengthSq() - b.arm * b.arm, q = t0 * t0 - c2; C.copy(from).addScaledVector(way, q > 0 ? t0 + sqrt(q) : t0); D.copy(C).sub(A); if (D.length() > b.arm) C.copy(A).addScaledVector(D.normalize(), b.arm); } else C.y += 0.25;
    D.copy(C).sub(A); const l = D.length(); if (l > 1) { D.divideScalar(l); const h = walk.ray(A, D, l); if (h < l - 0.3 && !touches({ p: C, r: b.r })) C.copy(A).addScaledVector(D, max(1.5, h - 0.5)); } C.y = max(C.y, walk.floor(C.x, C.y + 1, C.z) + 0.1); return C;
  }
  function grab() { const q = hover; if (!q || held) return false; const d = q.d; held = q.body = body(q.m, d.k, d.n, d.i); held.hold = true; held.drop = q; held.arm = clamp(q.m.position.distanceTo(A.set(g.run.pos.x, g.run.pos.y + 3.2, g.run.pos.z)), 6, ARM); held.v.y = 9; o.ask('grab', d.i); o.sound('take', held, 0.5); o.face(d.x, d.z); hover = null; return true; }
  function let1() { const b = held; if (!b) return; held = null; b.hold = false; const s = b.v.length(); if (s > 52) b.v.multiplyScalar(52 / s); if (s > 16) o.sound('toss', b, 0.7); fly.push(b); }
  // out of the Sack: n of k fly from `from` to `to` (or fall in front of you)
  function toss(k, n, from, to, secs = 0.46, ghost = false) { const m = g.closet.copy(k); m.scale.setScalar(k === 'wood' ? 1.05 : 0.92); m.rotation.y = Math.random() * TAU; m.position.copy(from); view.scene.add(m); const b = body(m, k, n, null); b.own = m; b.ghost = ghost; b.v.set((to.x - from.x) / secs, (to.y - from.y) / secs + GRAV * secs / 2, (to.z - from.z) / secs).clampLength(0, 120); fly.push(b); return b; }
  function free(b) { if (b.own) b.own.removeFromParent(); else if (b.drop) b.drop.body = null; const i = fly.indexOf(b); if (i >= 0) fly.splice(i, 1); if (held === b) held = null; }

  function tick(dt) {
    for (const q of view.drops.values()) q.age = (q.age || 0) + dt;
    if (held) { const b = held; if (!view.drops.has(b.i) || !o.free(true)) { if (view.drops.has(b.i)) let1(); else free(b); } else { const to = aimAt(b), h = min(dt, 0.05); for (let l = h; l > 0; l -= 0.012) { const e = min(l, 0.012); D.copy(to).sub(b.p).multiplyScalar(170).addScaledVector(b.v, -21); b.v.addScaledVector(D, e); const s = b.v.length(); if (s > 85) b.v.multiplyScalar(85 / s); b.p.addScaledVector(b.v, e); } const f = walk.floor(b.p.x, b.p.y + 1, b.p.z); if (b.p.y < f) { b.p.y = f; b.v.y = max(0, b.v.y); } o.face(b.p.x, b.p.z); if (b.p.distanceTo(A.set(g.run.pos.x, g.run.pos.y + 3, g.run.pos.z)) > 24) let1(); else goes(b); if (b.hold) pose(b, dt); } }
    for (let i = fly.length - 1; i >= 0; i--) { const b = fly[i]; if (!b) continue; if (b.drop && !view.drops.has(b.i)) { free(b); continue; } const lies = falls(b, dt); if (!fly.includes(b)) continue; pose(b, dt); if (lies) { if (b.ghost) { if ((b.left = (b.left ?? 0.35) - dt) < 0) free(b); } else { fly.splice(i, 1); o.lay(b); } } }
    hover = held ? null : look(); view.edge(held && held.i != null ? held.i : hover ? hover.d.i : null);
  }
  // what others see of the thing you move: which one, and how far from you
  const tell = () => { const b = held || fly.find(q => q.drop); if (!b) return []; const p = g.run.pos; return [b.i, r2(b.p.x - p.x), r2(b.p.y - p.y), r2(b.p.z - p.z)]; };
  // what you hold or have just thrown comes down where it is (you get up again, or your things are given back)
  function putDown() { for (const b of [held, ...fly]) if (b && !b.ghost) { b.hold = false; b.p.y = walk.floor(b.p.x, b.p.y + 1, b.p.z); o.lay(b); } }
  function clear() { held = null; hover = null; for (const b of fly) if (b.own) b.own.removeFromParent(); fly.length = 0; }
  return { tick, grab, drop: let1, toss, free, tell, clear, putDown, touches, aimAt: b => aimAt(b), size, get hover() { return hover; }, get held() { return held; }, fly, lost(i) { const b = held && held.i === i ? held : fly.find(q => q.i === i); if (b) free(b); } };
}
