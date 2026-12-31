// Last Orbit: what is far away. Stars, dust, the black hole with its ring of light (and the light it bends), planets and moons.
// Everything is drawn in the directions of space; the mesh is turned the other way round when the ship turns.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { AIR } from '../world.js';
const C = c => ({ value: new THREE.Color(c) }), NOISE = `
float q3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( q3( i ), q3( i + vec3( 1, 0, 0 ) ), f.x ), mix( q3( i + vec3( 0, 1, 0 ) ), q3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( q3( i + vec3( 0, 0, 1 ) ), q3( i + vec3( 1, 0, 1 ) ), f.x ), mix( q3( i + vec3( 0, 1, 1 ) ), q3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float fb( vec3 p ) { return n3( p ) * 0.52 + n3( p * 2.03 + 7.1 ) * 0.26 + n3( p * 4.1 + 3.3 ) * 0.14 + n3( p * 8.3 ) * 0.08; }`;
// size: how big the hole looks (its radius, in radians). at: where it is. tilt: how far one looks onto the disc from above
export const PLACE = [
  { size: 0.035, at: [0.35, 0.16, -1], tilt: 0.24, dust: 0.35, a: '#2c4566', b: '#6d5a48', base: '#05070c', sun: '#fff1da', air: '#8fa4c4', deep: '#1a1e2a' },
  { size: 0.05, at: [-0.5, 0.2, -1], tilt: 0.2, dust: 0.62, a: '#6b4026', b: '#2f3c4c', base: '#0a0706', sun: '#ffdcb0', air: '#b39a86', deep: '#231a16' },
  { size: 0.065, at: [0.6, 0.12, -1], tilt: 0.17, dust: 0.42, a: '#1f5a62', b: '#54708c', base: '#040a0c', sun: '#f2f6ff', air: '#93b9bd', deep: '#14242a' },
  { size: 0.085, at: [-0.3, 0.3, -1], tilt: 0.22, dust: 0.48, a: '#4c6630', b: '#2a5046', base: '#060a06', sun: '#fff3cf', air: '#a5b592', deep: '#1c2418' },
  { size: 0.11, at: [0.25, 0.22, -1], tilt: 0.16, dust: 0.72, a: '#8a3018', b: '#4a2620', base: '#0c0504', sun: '#ffc48c', air: '#c08a72', deep: '#2a1410' },
  { size: 0.13, at: [-0.2, 0.05, -1], tilt: 0.1, dust: 0.95, a: '#39424e', b: '#22282f', base: '#07090b', sun: '#d8dfec', air: '#6e7886', deep: '#101318', dim: 0.5 },
  { size: 0.2, at: [0.1, 0.12, -1], tilt: 0.13, dust: 0.5, a: '#8a6224', b: '#6b3a24', base: '#0a0805', sun: '#ffdf9e', air: '#d0b07c', deep: '#2a2012' },
  { size: 0.34, at: [0, 0.1, -1], tilt: 0.12, dust: 0.28, a: '#7a6640', b: '#403a34', base: '#070605', sun: '#fff0c8', air: '#d8c8a4', deep: '#24201a' },
];
export function createSpace(parent, low) {
  const u = { t: AIR.uTime, bh: { value: new THREE.Vector3(0, 0, -1) }, ax: { value: new THREE.Vector3(1, 0, 0) }, ay: { value: new THREE.Vector3(0, 1, 0) }, size: { value: 0.05 }, tilt: { value: 0.2 }, dust: { value: 0.5 }, dA: C('#2c4566'), dB: C('#6d5a48'), base: C('#05070c'), dim: { value: 1 }, warp: { value: 0 }, fwd: { value: new THREE.Vector3(0, 0, -1) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, defines: low ? { LOW: 1 } : {}, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 d; uniform vec3 bh, ax, ay, dA, dB, base, fwd; uniform float size, tilt, dust, dim, t, warp; ${NOISE}
    vec3 star( vec3 v, float n, float cut, float big ) { vec3 p = v * n, id = floor( p ), f = p - id - 0.5; float h = q3( id + 11.0 ); if ( h < cut ) return vec3( 0.0 ); vec3 o = ( vec3( fract( h * 71.0 ), fract( h * 133.0 ), fract( h * 237.0 ) ) - 0.5 ) * 0.6; float r = length( f - o ), k = ( h - cut ) / ( 1.0 - cut ), w = 0.82 + 0.18 * sin( t * ( 0.6 + 2.0 * fract( h * 19.0 ) ) + h * 90.0 ); return mix( vec3( 1.0, 0.83, 0.66 ), vec3( 0.76, 0.87, 1.0 ), fract( h * 311.0 ) ) * smoothstep( big * ( 0.35 + 0.65 * k ), 0.0, r ) * ( 0.35 + 0.9 * k * k ) * w; }
    // the disc: r from its inner edge (0) to its outer one (1), a: the angle on it. The side that comes towards us is brighter
    vec3 disc( float r, float a, float near ) { if ( r < 0.0 || r > 1.0 ) return vec3( 0.0 ); float s = a - t * 0.05 / ( 0.35 + r ) + r * 3.4, n = fb( vec3( cos( s ) * 2.2, sin( s ) * 2.2, r * 13.0 ) ) , l = 0.55 + 0.45 * n3( vec3( r * 46.0, s * 0.7, 2.0 ) ); float k = smoothstep( 0.0, 0.12, r ) * pow( 1.0 - r, 1.6 ) * ( 0.35 + 1.15 * n ) * l; vec3 c = mix( vec3( 1.0, 0.93, 0.78 ), vec3( 1.0, 0.56, 0.18 ), smoothstep( 0.0, 0.34, r ) ); c = mix( c, vec3( 0.62, 0.2, 0.07 ), smoothstep( 0.35, 1.0, r ) ); return c * k * ( 1.05 + 0.62 * near ) * 1.9; }
    void main() {
      vec3 v = normalize( d ); float z = dot( v, bh ); vec2 q = vec2( dot( v, ax ), dot( v, ay ) ); float th = acos( clamp( z, -1.0, 1.0 ) ), R = max( th / size, 1e-3 ); vec2 dir = q / max( length( q ), 1e-5 );
      // the light of the stars behind it comes around it: looked up further away
      float b = min( 1.7 / R, 2.2 ) * size * smoothstep( 14.0, 5.0, R ); float a2 = th - b * 1.6; vec3 s = R < 14.0 ? normalize( bh * cos( a2 ) + ( ax * dir.x + ay * dir.y ) * sin( a2 ) ) : v;
      vec3 c = base; float n = fb( s * 2.1 + 3.0 ), n2 = fb( s * 3.7 - n * 1.6 + 9.0 ), k = smoothstep( 0.42, 0.86, n * 0.55 + n2 * 0.6 ), lane = smoothstep( 0.5, 0.0, abs( dot( s, normalize( vec3( 0.32, 0.86, 0.4 ) ) ) + ( n2 - 0.5 ) * 0.5 ) );
      c += mix( dA, dB, smoothstep( 0.35, 0.7, n2 ) ) * dust * ( k * 0.6 + lane * 0.34 * n ); c *= 1.0 - 0.5 * dust * smoothstep( 0.55, 0.8, fb( s * 4.4 + 21.0 ) ) * lane;
      vec3 st = star( s, 90.0, 0.955, 0.16 ) + star( s, 190.0, 0.95, 0.24 ) * 0.7; 
      #ifndef LOW
      st += star( s, 34.0, 0.985, 0.085 ) * 1.6 + star( s, 330.0, 0.92, 0.34 ) * 0.34 * ( 0.4 + lane );
      #endif
      if ( warp > 0.0 ) { float w = acos( clamp( dot( v, fwd ), -1.0, 1.0 ) ); vec3 ra = normalize( v - fwd * dot( v, fwd ) ); float a = q3( floor( ra * 46.0 ) + 3.0 ), f = fract( a * 7.0 + t * ( 1.4 + a * 2.0 ) ); st = mix( st, vec3( 0.8, 0.9, 1.0 ) * smoothstep( 0.62, 1.0, a ) * smoothstep( 0.4, 0.0, abs( w / 2.6 - f ) ) * smoothstep( 0.06, 0.5, w ), warp ); }
      c += st * ( 1.0 - 0.75 * dust * k ) * dim;
      if ( z > 0.0 && R < 22.0 ) { vec2 e = dir * R; float inner = 1.75, outer = 5.6;
        c += smoothstep( 0.0, 0.4, z ) * vec3( 1.0, 0.56, 0.2 ) * ( 0.16 * exp( -R * 0.34 ) + 0.5 * exp( -max( R - 1.0, 0.0 ) * 1.5 ) );
        float dark = smoothstep( 1.06, 0.98, R ); c *= 1.0 - dark; float side = -e.x / max( length( e ), 1e-3 );
        // the far half of the disc, bent up and down around the hole
        float top = smoothstep( -0.25, 0.75, dir.y ), h = ( R - 1.1 ) / ( mix( 0.34, 1.05, top ) ); c += disc( h * 0.62, atan( e.x, e.y * 0.6 ) + 1.0, side ) * mix( 0.42, 0.95, top ) * ( 1.0 - dark );
        c += vec3( 1.0, 0.86, 0.62 ) * smoothstep( 0.055, 0.0, abs( R - 1.07 ) ) * 0.9;
        // and the disc itself: its near half goes in front of the hole
        vec2 l = vec2( e.x, e.y / tilt ); float r = length( l ), front = step( e.y, 0.0 ), hid = ( 1.0 - front ) * smoothstep( 1.3, 1.05, R ); vec3 D = disc( ( r - inner ) / ( outer - inner ), atan( l.x, l.y ), side ); c = mix( c, D, clamp( max( D.r, D.g ) * 1.5, 0.0, 1.0 ) * front * dark ) + D * ( 1.0 - hid ) * ( 1.0 - front * dark ); }
      gl_FragColor = vec4( c, 1.0 );
      #include <colorspace_fragment>
    }` });
  const g = new THREE.SphereGeometry(100, 40, 24), mesh = new THREE.Mesh(g, m); mesh.renderOrder = -10; mesh.frustumCulled = false; parent.add(mesh); const n = new THREE.Vector3(), up = new THREE.Vector3();
  return { mesh, u, dir: u.bh.value, set(p) { u.bh.value.set(...p.at).normalize(); up.set(p.roll ?? 0.22, 1, 0.1); u.ax.value.crossVectors(u.bh.value, up).normalize(); u.ay.value.crossVectors(u.ax.value, u.bh.value).normalize(); u.size.value = p.size; u.tilt.value = p.tilt; u.dust.value = p.dust; u.dA.value.set(p.a); u.dB.value.set(p.b); u.base.value.set(p.base); u.dim.value = p.dim ?? 1; void n; }, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
// ---------------- planets and moons ----------------
// kind: rock, ice, gas, lava, dust. Light comes from the black hole's ring (sun: a direction in space)
const SKIN = {
  rock: 'float a = fb( p * 2.6 ), k = fb( p * 7.0 + 4.0 ); c = mix( cA, cB, smoothstep( 0.35, 0.65, a ) ) * ( 0.7 + 0.6 * k ); bump = 0.9; for ( int i = 0; i < 3; i++ ) { float s = 3.0 + float( i ) * 3.7; vec3 q = p * s + 5.0 * float( i ), id = floor( q ); vec3 o = vec3( q3( id ), q3( id + 9.0 ), q3( id + 17.0 ) ) * 0.4 + 0.3; float r = length( q - id - o ); c *= 1.0 - 0.32 * smoothstep( 0.27, 0.2, r ) + 0.3 * smoothstep( 0.05, 0.0, abs( r - 0.27 ) ); }',
  ice: 'float a = fb( p * 3.0 ), l = 1.0 - smoothstep( 0.0, 0.035, abs( fb( p * 4.2 + a ) - 0.5 ) ), l2 = 1.0 - smoothstep( 0.0, 0.02, abs( fb( p * 8.0 + 3.0 ) - 0.5 ) ); c = mix( cA, cB, smoothstep( 0.3, 0.75, a ) ); c = mix( c, cC, max( l * 0.75, l2 * 0.45 ) );',
  gas: 'float w = fb( p * vec3( 2.2, 7.0, 2.2 ) + t * 0.004 ), y = p.y * 9.0 + ( w - 0.5 ) * 2.4; c = mix( cA, cB, 0.5 + 0.5 * sin( y ) ); c = mix( c, cC, smoothstep( 0.55, 0.9, 0.5 + 0.5 * sin( y * 2.3 + 1.0 ) ) * 0.6 ); float sp = length( ( p - normalize( vec3( 0.5, -0.24, 0.8 ) ) ) * vec3( 1.0, 2.1, 1.0 ) ); c = mix( c, cC * 1.15, smoothstep( 0.24, 0.15, sp ) * 0.8 ); c *= 0.85 + 0.3 * w;',
  lava: 'float a = fb( p * 3.4 ), cr = abs( fb( p * 3.0 + a * 0.8 + 2.0 ) - 0.5 ); c = mix( cA, cB, a ) * ( 0.6 + 0.7 * fb( p * 9.0 ) ); glow = cC * ( smoothstep( 0.05, 0.0, cr ) * 1.5 + smoothstep( 0.14, 0.0, cr ) * 0.45 ) * ( 0.8 + 0.2 * sin( t * 0.4 + a * 12.0 ) );',
  dust: 'float a = fb( p * vec3( 2.0, 4.0, 2.0 ) + t * 0.006 ); c = mix( cA, cB, smoothstep( 0.3, 0.7, a ) ); c = mix( c, cC, smoothstep( 0.6, 0.8, fb( p * 5.0 - a ) ) * 0.5 );',
};
export function createPlanet(kind, { r = 600, a = '#8a8278', b = '#5c5650', c = '#d8cfc0', air = '#9ab4d0', haze = 0.5, ring = 0, sun }) {
  const u = { t: AIR.uTime, cA: C(a), cB: C(b), cC: C(c), air: C(air), haze: { value: haze }, sun: { value: sun }, eye: { value: new THREE.Vector3() } }, root = new THREE.Group();
  const m = new THREE.ShaderMaterial({ uniforms: u, fog: false, vertexShader: 'varying vec3 p; void main() { p = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec3 p; uniform vec3 cA, cB, cC, air, sun, eye; uniform float t, haze; ${NOISE} void main() { vec3 c = vec3( 0.0 ), glow = vec3( 0.0 ); float bump = 0.0; { vec3 p = normalize( p ); ${SKIN[kind]} } vec3 n = normalize( p ); if ( bump > 0.0 ) { float e = 0.02; vec3 q = n * 7.0; float h = fb( q ); n = normalize( n - bump * 0.35 * ( vec3( fb( q + vec3( e, 0, 0 ) * 7.0 ), fb( q + vec3( 0, e, 0 ) * 7.0 ), fb( q + vec3( 0, 0, e ) * 7.0 ) ) - h ) / e * 0.14 ); } float l = smoothstep( -0.12, 0.9, dot( n, sun ) ), rim = pow( 1.0 - max( dot( normalize( p ), eye ), 0.0 ), 2.6 ); c = c * ( 0.025 + 1.15 * l ) + glow + air * rim * haze * ( 0.12 + l ); gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  }` });
  const g = new THREE.SphereGeometry(r, 56, 36), ball = new THREE.Mesh(g, m), junk = [g, m]; ball.frustumCulled = false; root.add(ball);
  if (haze > 0.2) { const g2 = new THREE.SphereGeometry(r * 1.045, 48, 30), m2 = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: 'varying vec3 p; void main() { p = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec3 p; uniform vec3 air, sun, eye; uniform float haze; void main() { float k = pow( clamp( -dot( normalize( p ), eye ) * 3.2, 0.0, 1.0 ), 2.2 ), l = smoothstep( -0.25, 0.7, dot( normalize( p ), sun ) ); gl_FragColor = vec4( air * k * haze * l * 0.8, 1.0 ); }' }); junk.push(g2, m2); root.add(new THREE.Mesh(g2, m2)); }
  if (ring) { const g3 = new THREE.RingGeometry(r * 1.35, r * ring, 96, 1), m3 = new THREE.ShaderMaterial({ uniforms: { ...u, R: { value: r }, O: { value: ring } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec3 p; uniform vec3 cA, cC; uniform float R, O; ${NOISE} void main() { float r = ( length( p ) / R - 1.35 ) / ( O - 1.35 ), k = n3( vec3( r * 34.0, 1.0, 2.0 ) ) * 0.7 + n3( vec3( r * 90.0, 4.0, 2.0 ) ) * 0.4; gl_FragColor = vec4( mix( cA, cC, k ) * 0.75, smoothstep( 0.0, 0.06, r ) * smoothstep( 1.0, 0.9, r ) * smoothstep( 0.25, 0.75, k ) * 0.8 );
  #include <colorspace_fragment>
  }` }); junk.push(g3, m3); const q = new THREE.Mesh(g3, m3); q.rotation.set(1.25, 0.3, 0); root.add(q); }
  // eye: from where one looks, in the directions of space
  return { root, r, look(x, y, z) { u.eye.value.set(x - root.position.x, y - root.position.y, z - root.position.z).normalize(); }, dispose() { root.removeFromParent(); for (const j of junk) j.dispose(); } };
}
