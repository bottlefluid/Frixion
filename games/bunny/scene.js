// Bunny Shooter's light, used by the game and by the pictures of it: the sun, the sky's light, and what metal mirrors.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { shadows } from '../ocrng/card.js';
import { skyLight } from './gunkit.js';

export const SUN = new THREE.Vector3(.52, .78, .4).normalize();
export function createWorld(gl, level, exact = false) {
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = level === 'lowest' ? .95 : .9; gl.outputColorSpace = THREE.SRGBColorSpace; gl.shadowMap.enabled = shadows(gl, level); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#d3e6ee', 55, 300); const env = level === 'lowest' ? null : skyLight(gl, { sun: SUN.toArray() }); scene.environment = env;
  const camera = new THREE.PerspectiveCamera(70, 1, .05, 600); camera.rotation.order = 'YXZ'; scene.add(camera);
  const sun = new THREE.DirectionalLight('#fff0d2', 3.1), sky = new THREE.HemisphereLight('#d5e9ff', '#8ea25c', level === 'lowest' ? 1.9 : 1.55), wide = 24; sun.castShadow = true; sun.shadow.mapSize.setScalar(level === 'high' ? 4096 : 2048); Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 120 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target, sky);
  const F = new THREE.Vector3(), step = wide * 2 / sun.shadow.mapSize.x * 8;
  // the shadows are drawn around what you look at; they move in whole steps, so that their edges stand still
  const follow = cam => { F.set(0, 0, -1).applyQuaternion(cam.quaternion); F.y = 0; F.normalize().multiplyScalar(wide * .62).add(cam.position); F.set(Math.round(F.x / step) * step, 0, Math.round(F.z / step) * step); sun.target.position.copy(F); sun.position.copy(F).addScaledVector(SUN, 60); sun.target.updateMatrixWorld(); };
  return { scene, camera, sun, sky, env, follow, dispose() { if (env) env.dispose(); sun.shadow.dispose(); } };
}
