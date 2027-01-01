// Squadron: Frixion HQ on the horizon, far outside of where anybody can fly. Only to look at: houses, the tower, and its lights in the dark.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { mixRng } from '../world.js';
import { CITY } from './map.js';
export function createSkyline(M) {
  const R = mixRng(77), P = [], N = [], C = [], L = [], I = [], col = new THREE.Color(); let n = 0;
  const box = (x, y, z, w, h, d, c, lit = 0, ry = 0) => { col.set(c); const s = Math.sin(ry), k = Math.cos(ry), at = (a, b, e) => [x + a * k + e * s, y + b, z - a * s + e * k]; for (const [f, v] of [[[0, 0, 1], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]]]) { const q = at(...f), o = at(0, 0, 0); for (const [a, b, e] of v) { P.push(...at(a * w / 2, b * h, e * d / 2)); N.push(q[0] - o[0], q[1] - o[1], q[2] - o[2]); C.push(col.r, col.g, col.b); L.push(f[1] ? 0 : lit); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } };
  // the land it stands on, and the streets: blocks of houses, higher towards the middle
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 1050 + R() * 420; box(Math.sin(a) * r, -3, Math.cos(a) * r * .8, 560, 8 + R() * 16, 420, i % 3 ? '#5d6f45' : '#8c8a78', 0, a); } box(0, -3, 0, 2100, 8, 1700, '#7c8276');
  for (let i = -11; i <= 11; i++) for (let j = -8; j <= 8; j++) { const x = i * 92 + (R() - .5) * 18, z = j * 92 + (R() - .5) * 18, d = Math.hypot(x, z); if (d < 110 || d > 1020 || Math.abs(x + 330 + Math.sin(z * .004) * 90) < 50 || R() < .1) continue; const h = (18 + R() * 34) * (1 + 1.9 * Math.max(0, 1 - d / 620)); box(x, 4, z, 34 + R() * 30, h, 34 + R() * 30, ['#9aa3a6', '#b3aa98', '#8a7466', '#a8b3b8', '#c2b9a6', '#76838c'][Math.floor(R() * 6)], 1); }
  // the tower: three steps, a roof and a mast. Its shape is the one of the Seasonal Pass
  for (const [w, a, b] of [[78, 4, 15], [62, 15, 70], [53, 70, 136], [45, 136, 190]]) { box(0, a, 0, w, b - a, w, '#587889', 1); box(0, b - 2, 0, w + 2.4, 3, w + 2.4, '#c6ccce'); } box(0, 190, 0, 30, 9, 30, '#8e979c'); box(0, 199, 0, 3, 34, 3, '#d8d8d6'); box(0, 233, 0, 4, 3, 4, '#d2452f', 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lit', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I);
  // the haze is its own: the world's fog would swallow it
  const u = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: .6 }, uDark: { value: 0 }, t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec3 color; attribute float lit; varying vec3 vC, vN, vP; varying float vL, vD; void main(){ vC = color; vN = normal; vP = position; vL = lit; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vD = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: `uniform vec3 uSun, uSunC, uSky, uHaze; uniform float uK, uDark, t; varying vec3 vC, vN, vP; varying float vL, vD;
    float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.99, 78.23 ) ) ) * 43758.5 ); }
    void main(){ vec3 n = normalize( vN ), c = vC * ( uSunC * max( dot( n, uSun ), 0.0 ) + uSky ); vec2 q = vec2( abs( n.x ) > 0.5 ? vP.z : vP.x, vP.y ), i = floor( q / vec2( 5.0, 4.0 ) ), f = fract( q / vec2( 5.0, 4.0 ) ); float w = step( 0.2, f.x ) * step( f.x, 0.8 ) * step( 0.25, f.y ) * step( f.y, 0.85 ) * step( 0.5, vL ) * step( vL, 1.5 ), on = step( 0.52, h( i + floor( vP.xz * n.zx / 60.0 ) ) ); float near = smoothstep( 16000.0, 5000.0, vD );
      c = mix( c, c * 0.62, w * near * ( 1.0 - uDark ) * 0.7 ); c = mix( c, uHaze, clamp( uK * smoothstep( 260.0, -20.0, vP.y ) * 0.5 + uK * 0.62, 0.0, 0.94 ) ); c += vec3( 1.0, 0.74, 0.42 ) * mix( 0.14, w * on * 0.85, near ) * step( 0.5, vL ) * step( vL, 1.5 ) * uDark; if ( vL > 3.0 ) c += vec3( 1.0, 0.16, 0.1 ) * step( 0.5, fract( t * 0.5 ) ) * ( 0.3 + uDark );
      gl_FragColor = vec4( c, 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.position.set(CITY.x, 0, CITY.z); o.frustumCulled = false; M.add(o);
  // L: the light of the world (land.js), dark: 0 by day, 1 at night
  return { mesh: o, set(L, sun) { u.uSun.value.copy(sun); u.uSunC.value.set(L.sunC).multiplyScalar(Math.min(1.1, L.sunK * .32)); u.uSky.value.set(L.hemi[0]).multiplyScalar(.5); u.uHaze.value.set(L.fog); u.uDark.value = L.moon ? 1 : L.rain ? .6 : 0; u.uK.value = L.id === 'fog' || L.far < 7000 ? 1.5 : L.rain ? 1 : .55; o.visible = L.far > 9000; }, tick(t) { u.t.value = t; }, dispose() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
