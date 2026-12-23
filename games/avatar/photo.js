// Pictures of avatars and of avatar items, drawn one after another by a small 3D renderer of its own. It is made when the
// first picture is asked for and goes away when nobody has wanted one for a while.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createF6, buildParts, model, freeShared } from './f6.js';
import { ACCESSORIES, isMove } from './items.js';
import { STANDARD, sample, emptyPose } from './moves.js';

const GREY = '#aeb4bd', RAD = Math.PI / 180;
const plain = { head: GREY, torso: GREY, armL: GREY, armR: GREY, legL: GREY, legR: GREY };

// The light avatars are seen in, on the Customize page too.
export function lightUp(scene, shadow = 0) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a90a0', 1.5));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(-5, 11, 9); sun.target.position.set(0, 2.5, 0); scene.add(sun, sun.target);
  if (shadow) { sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 34 }); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.radius = 3; }
  return sun;
}

let gl = null, bin = 0, line = Promise.resolve();
// what: { item } for an item by itself, or { look, items, shirt } for a whole avatar. Gives a canvas.
export function photo(what, w = 320, h = 320) { const p = line.then(() => draw(what, w, h)); line = p.catch(() => {}); return p; }

// the moment of an animation that says the most: when the body is farthest from standing still
export function bestPose(move) {
  let best = null, most = -1;
  for (let i = 0; i < 24; i++) {
    const p = sample(move, move.len * i / 24); let n = 0;
    for (const j in p) p[j].forEach((v, k) => { n += j === 'root' && k > 2 ? Math.abs(v) * 20 : Math.abs(v); });
    if (n > most) { most = n; best = p; }
  }
  return best || emptyPose();
}
const still = { idle: { clock: 0.8 }, walk: { walk: 1.2, speed: 10, clock: 0 }, run: { walk: 1.45, speed: 28, clock: 0 }, jump: {}, fall: {}, climb: { clock: 0.12 }, dance: { clock: 0.17 }, wave: { clock: 0.1 } };

async function draw({ item = null, look = null, items = null, shirt = '', name = '' }, w, h) {
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root); lightUp(scene);
  let yaw = -27, pitch = 7, f6 = null, pad = 1.1;
  if (!item) { f6 = createF6({ look, items, shirt, name }); yaw = -22; }
  else {
    const g = item.group, known = new Map([[item.id, item]]);
    if (ACCESSORIES.includes(g)) {   // the thing by itself
      if (item.parts) root.add(buildParts(item.parts));
      if (item.model) { const c = (await model(item.model.url)).group.clone(), m = item.model; c.position.fromArray(m.p); c.rotation.set(m.r[0] * RAD, m.r[1] * RAD, m.r[2] * RAD); c.scale.setScalar(m.s); root.add(c); }
      if (g === 'back') yaw = 153;
    } else {
      f6 = createF6({ look: { colors: plain, wear: isMove(g) || g === 'emote' ? [] : [item.id] }, items: known });
      if (g === 'head' || g === 'face') { root.add(f6.head); pad = 1.24; pitch = 3; }
      else if (g === 'pants') { root.add(f6.joints.legL, f6.joints.legR); pad = 1.24; }
      else if (g === 'shirt' || g === 'tshirt') { root.add(f6.torso, f6.joints.armL, f6.joints.armR); pad = 1.16; }
      else if (item.free) { if (g === 'swim') for (let i = 0; i < 60; i++) f6.move(1 / 30, 10, false, null, 'swim'); else f6.hold(STANDARD[item.free]({ walk: 0, clock: 0, speed: 0, ...still[item.free] }, emptyPose())); yaw = g === 'climb' ? 145 : g === 'swim' ? 62 : -34; }
      else { f6.hold(bestPose(item.move)); yaw = g === 'climb' ? 145 : g === 'swim' ? 62 : -34; }
    }
  }
  if (f6) { if (!root.children.length) root.add(f6.body); await f6.ready(); if (!item) f6.move(0.4, 0); }
  root.rotation.y = yaw * RAD; root.updateMatrixWorld(true);
  // as big as it fits: every corner of it, seen from where the camera is
  const p = pitch * RAD, up = new THREE.Vector3(0, Math.cos(p), -Math.sin(p)), to = new THREE.Vector3(0, Math.sin(p), Math.cos(p)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], v = new THREE.Vector3();
  root.traverse(o => { if (!o.isMesh || !o.visible) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); [v.x, v.dot(up), v.dot(to)].forEach((q, k) => { lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); }); } });
  if (lo[0] > hi[0]) { lo.fill(-0.5); hi.fill(0.5); }
  const mid = i => (lo[i] + hi[i]) / 2, fov = 16, k = Math.tan(fov / 2 * RAD), d = Math.max((hi[1] - lo[1]) / 2 / k, (hi[0] - lo[0]) / 2 / (k * w / h), 0.2) * pad + (hi[2] - lo[2]) / 2;
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, d + 40), at = new THREE.Vector3(1, 0, 0).multiplyScalar(mid(0)).addScaledVector(up, mid(1)).addScaledVector(to, mid(2));
  cam.position.copy(at).addScaledVector(to, d); cam.lookAt(at);
  if (!gl) gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  clearTimeout(bin); bin = setTimeout(() => { if (gl) { freeShared(); gl.dispose(); gl.forceContextLoss(); gl = null; } }, 30000);
  gl.setPixelRatio(1); gl.setSize(w, h, false); gl.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(gl.domElement, 0, 0);
  if (f6) f6.dispose();
  return c;
}
