// The five jets, ready-made: planes.bin holds the triangles of the big models, thinned out (made by _cloud/hq/bake.py). In
// metres, nose to -z, the middle of the plane at 0.  loadPlanes() -> { f22, f35a, f35b, f35bh (hovering), f117, f47 }
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export const NAMES = { f35a: 'F-35A Lightning II', f35b: 'F-35B Lightning II', f22: 'F-22 Raptor', f117: 'F-117N Seahawk', f47: 'F-47' };
// where the flames come out ([x, y, z, how wide]), how long the plane is, and how it flies: speed, how hard it turns
export const JETS = {
  f35a: { fire: [[0, .1, 7.5, .62]], long: 15.6, v: 128, turn: .62 }, f35b: { fire: [[0, .1, 7.5, .62]], long: 15.6, v: 120, turn: .6 }, f22: { fire: [[-.86, .1, 8, .52], [.86, .1, 8, .52]], long: 19, v: 156, turn: .84 },
  f117: { fire: [[-2, .35, 5.6, .5], [2, .35, 5.6, .5]], long: 21, v: 112, turn: .5 }, f47: { fire: [[-.8, .05, 8.6, .55], [.8, .05, 8.6, .55]], long: 17.6, v: 148, turn: .72 },
};
const line = c => { c /= 255; return c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
let kept = null;
export async function loadPlanes() {
  if (kept) return kept; const r = await fetch(new URL('./planes.bin?v=1', import.meta.url)); if (!r.ok) throw new Error('no planes'); const b = await r.arrayBuffer(), d = new DataView(b), out = {}, LUT = Float32Array.from({ length: 256 }, (_, i) => line(i)); let at = 8;
  for (let i = d.getUint32(4, true); i > 0; i--) {
    const name = String.fromCharCode(...new Uint8Array(b, at, 8)).replace(/\0/g, ''), n = d.getUint32(at + 8, true) * 3; at += 12; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), G = new Float32Array(n);
    for (let k = 0; k < n * 3; k++) { P[k] = d.getInt16(at + k * 2, true) / 2400; N[k] = d.getInt8(at + n * 6 + k) / 127; C[k] = LUT[d.getUint8(at + n * 9 + k)]; } for (let k = 0; k < n; k++) G[k] = d.getUint8(at + n * 12 + k); at += n * 13;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('glass', new THREE.BufferAttribute(G, 1)); g.computeBoundingSphere(); out[name] = g;
  }
  return kept = out;
}
export function freePlanes() { if (kept) for (const k in kept) kept[k].dispose(); kept = null; }
// The skin: grey paint that catches the sky at a flat angle, a gold canopy. hit (0 to 1): it lights up, burn: it gets sooty
export function skin(low) {
  const u = { hit: { value: 0 }, burn: { value: 0 }, sky: { value: new THREE.Color('#bcd4ea') } }, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.userData.u = u; m.customProgramCacheKey = () => 'hqjet' + (low ? 1 : 0);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glass; varying float vGlass; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlass = glass; vAt = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float hit, burn; uniform vec3 sky; varying float vGlass; varying vec3 vAt;\nfloat hq1( vec3 p ) { return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.12; if ( burn > 0.0 ) diffuseColor.rgb *= 1.0 - burn * 0.75 * smoothstep( 0.35, 0.8, hq1( vAt * 1.6 ) );').replace('#include <opaque_fragment>', `{ vec3 n = normalize( vNormal ); float f = 1.0 - abs( dot( n, normalize( vViewPosition ) ) ); vec3 r = reflect( - normalize( vViewPosition ), n ); float up = smoothstep( -0.2, 0.7, ( vec4( r, 0.0 ) * viewMatrix ).y ); outgoingLight += sky * ( vGlass > 0.5 ? vec3( 0.9, 0.7, 0.4 ) * ( 0.1 + 0.8 * f * up ) : vec3( pow( f, 3.0 ) * 0.42 * up ) ); outgoingLight = mix( outgoingLight, vec3( 1.0, 0.86, 0.62 ), hit * 0.75 ); }
#include <opaque_fragment>`); };
  return m;
}
