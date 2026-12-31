// Last Orbit: the screens in front of the three seats. Each one shows what its seat sees outside, drawn into a small picture of its own.
// Whoever sits down looks at the screen first, and from there into the picture: seats.js moves the camera, the picture here fits to it exactly.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { SEAT } from './seats.js';
export const TV = { y: 5.05, back: 5.1, w: 6.2, h: 6.2 * 9 / 16, eye: 4.7, fov: 70 };
// what stays while a screen is drawn: space, the hull and every light (a light that comes and goes would make all materials anew)
const VERT = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', FRAG = `
uniform sampler2D map; uniform float t, snow, on, lines; varying vec2 u;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.99, 78.23 ) ) ) * 437.58 ); }
void main() {
  vec2 p = u - 0.5; float r = dot( p, p ), n = h( floor( u * vec2( 210.0, 118.0 ) ) + floor( t * 18.0 ) ); vec2 q = u; q.x += snow * ( h( vec2( floor( u.y * 60.0 ), floor( t * 18.0 ) ) ) - 0.5 ) * 0.09;
  vec3 c = texture2D( map, q ).rgb; c *= 1.0 - lines * ( 0.10 + 0.10 * sin( u.y * 1100.0 ) ); c = mix( c, vec3( n * 0.5 ), snow * 0.8 ); c *= 1.0 - lines * r * 0.75;
  float edge = smoothstep( 0.5, 0.488, max( abs( p.x ), abs( p.y ) ) ); gl_FragColor = vec4( c * on * edge + vec3( 0.008, 0.02, 0.024 ) * lines, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createTv(X, ship) {
  const { g, view, seats } = X, w = g.low ? 320 : 640, h = w * 9 / 16, cam = new THREE.PerspectiveCamera(TV.fov, 16 / 9, 2, 9000), shape = new THREE.PlaneGeometry(TV.w, TV.h), P = new THREE.Vector3(), D = new THREE.Vector3(), out = [];
  const list = SEAT.map((q, n) => { if (!q) return null; const rt = new THREE.WebGLRenderTarget(w, h, { samples: g.low ? 0 : 2 }), m = new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture }, t: { value: 0 }, snow: { value: 0 }, on: { value: 1 }, lines: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, fog: false }), mesh = new THREE.Mesh(shape, m); mesh.position.set(q.x, TV.y, q.z - TV.back); ship.root.add(mesh); return { n, q, rt, m, mesh, wait: n * 0.05, snow: 0 }; });
  function shoot(T) {
    const gl = g.gl, was = gl.getRenderTarget(); out.length = 0; for (const o of g.scene.children) if (o.visible && !o.isLight && o !== view.space && o !== view.hull && o !== g.sun.target) { out.push(o); o.visible = false; }
    const a = X.gaze(T.n); seats.eye(P, T.n, a.yaw, a.pitch); seats.dir(D, a.yaw, a.pitch); cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(D.add(P)); cam.updateMatrixWorld(); view.pose(false, cam.position); X.light(true); gl.setRenderTarget(T.rt); gl.clear(); gl.render(g.scene, cam); gl.setRenderTarget(was); for (const o of out) o.visible = true; T.wait = seats.seat === T.n ? (g.low ? 0.08 : 0.03) : 0.16;
  }
  return {
    // one screen at most in each picture: the one somebody sits at, else the one that waited longest nearby
    tick(dt, t) { const p = g.run.pos; let best = null; for (const T of list) { if (!T) continue; T.wait -= dt; T.snow = Math.max(0, T.snow - dt * 1.6); const u = T.m.uniforms; u.t.value = g.still ? 0 : t; u.snow.value = g.still ? 0 : T.snow; const mine = seats.seat === T.n; if (!mine && (seats.seat || Math.hypot(T.q.x - p.x, T.q.z - p.z) > (g.low ? 16 : 40))) continue; if (T.wait < 0 && (!best || mine || T.wait < best.wait)) best = T; } if (best) shoot(best); },
    snow(k) { for (const T of list) if (T) T.snow = Math.min(1, Math.max(T.snow, k)); }, near(n, k) { const T = list[n]; if (T) T.m.uniforms.lines.value = 1 - k; }, dispose() { for (const T of list) if (T) { T.rt.dispose(); T.m.dispose(); T.mesh.removeFromParent(); } shape.dispose(); },
  };
}
