// Squadron: the world one flies over. Seven islands in a warm sea, mountains with a canyon, a volcano, sandbanks, ice, woods, clouds to fly
// through, and the light of a morning, noon, evening, night, storm or fog. In metres, y = 0 is the sea, -z is north. All of it hangs in one
// group that is shown U times its size, because on the ground people are 5 studs tall.
//   map.js     where everything is, and how high the land is (no three.js, so bots and tests know it too)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { AIR, createSky, mixRng } from '../world.js';
import { U, createMap, HOME, ISLES, AREA, CITY, smooth, hills, lerp } from './map.js';
const { sin, cos, min, max, abs, hypot, floor, PI, exp } = Math, TAU = PI * 2, V3 = THREE.Vector3, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), col = c => new THREE.Color(c);

// ---------------- the light of a mission ----------------
// sun: where it stands, top, mid, low: the sky, fog: the haze far away, near and far in metres, sea and shoal: the water
export const LIGHT = {
  day: { sun: [.55, .62, .4], sunC: '#fff3dc', sunK: 2.6, hemi: ['#cfe2f6', '#8a8f78', 1.25], top: '#2f6fb4', mid: '#79afdc', low: '#cfe2ee', fog: '#bcd5e6', near: 2600, far: 17000, sea: '#0c4464', shoal: '#2fb3a8', cl: .42, cloud: '#ffffff', shade: '#a9bccf', lamp: 0 },
  morning: { sun: [.86, .24, -.34], sunC: '#ffdcae', sunK: 2.5, hemi: ['#d6d9ee', '#8b8474', 1.05], top: '#3a68a6', mid: '#9db6d6', low: '#f6d9bd', fog: '#e3cfc2', near: 1800, far: 15000, sea: '#15455e', shoal: '#4fae9f', cl: .5, cloud: '#fff1e2', shade: '#a79fb8', lamp: .25 },
  noon: { sun: [.1, .97, .2], sunC: '#fffaf0', sunK: 2.9, hemi: ['#d6e8fa', '#969c80', 1.3], top: '#1f63b2', mid: '#63a6de', low: '#bfdcee', fog: '#b4d3ea', near: 3400, far: 20000, sea: '#08456b', shoal: '#27c0b4', cl: .28, cloud: '#ffffff', shade: '#b4c6d6', lamp: 0 },
  dusk: { sun: [-.9, .13, .3], sunC: '#ff9d55', sunK: 2.5, hemi: ['#b5aed0', '#6f5f5c', .95], top: '#2b3c74', mid: '#a5769a', low: '#ffb070', fog: '#d99a78', near: 1600, far: 15000, sea: '#1c3550', shoal: '#56818c', cl: .5, cloud: '#ffb98c', shade: '#77608a', lamp: .7 },
  night: { sun: [.4, .55, -.55], sunC: '#b4c8f2', sunK: 1.5, hemi: ['#5670a6', '#2a3146', 1.25], top: '#050a18', mid: '#101c36', low: '#22355a', fog: '#16243f', near: 1400, far: 13000, sea: '#061426', shoal: '#12405a', cl: .3, cloud: '#4a5c84', shade: '#151f38', lamp: 1, moon: 1, stars: 1 },
  storm: { sun: [.3, .7, .3], sunC: '#c9d3dc', sunK: 1, hemi: ['#9aa6b2', '#565c5c', 1.15], top: '#3d4853', mid: '#66727d', low: '#8d979f', fog: '#7c8790', near: 700, far: 8200, sea: '#22363f', shoal: '#4c7d7c', cl: .95, cloud: '#9aa4ad', shade: '#4b555f', lamp: .6, rain: 1, wave: 1.9 },
  fog: { sun: [.5, .4, .5], sunC: '#ffeeda', sunK: 1.3, hemi: ['#d3dade', '#8e9490', 1.2], top: '#8fa5b6', mid: '#bccad2', low: '#dfe4e4', fog: '#d3dadc', near: 260, far: 5200, sea: '#3d5a66', shoal: '#7fb0a8', cl: .8, cloud: '#eef1f1', shade: '#b3bdc4', lamp: .5, wave: .5 },
};

// a picture of noise that fits onto itself: two sizes of spots, and which way they lean
function noiseMap(N, seed = 3) {
  const R = mixRng(seed), grid = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return (x, y) => { const X = x * n, Y = y * n, i = floor(X), j = floor(Y); let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const at = (p, q) => a[((q % n + n) % n) * n + (p % n + n) % n]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }; };
  const L = [4, 8, 16, 32, 64].map(grid), H = new Float32Array(N * N), F = new Float32Array(N * N), d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; H[y * N + x] = L[0](u, v) * .42 + L[1](u, v) * .28 + L[2](u, v) * .17 + L[3](u, v) * .09 + L[4](u, v) * .04; F[y * N + x] = L[2](u, v) * .3 + L[3](u, v) * .4 + L[4](u, v) * .3; }
  const at = (a, x, y) => a[((y + N) % N) * N + (x + N) % N]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, o = i * 4; d[o] = clamp((H[i] - .5) * 2.1 + .5) * 255; d[o + 1] = clamp((F[i] - .5) * 1.9 + .5) * 255; d[o + 2] = clamp(.5 + (at(H, x - 1, y) - at(H, x + 1, y)) * N * .055) * 255; d[o + 3] = clamp(.5 + (at(H, x, y - 1) - at(H, x, y + 1)) * N * .055) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------- the land ----------------
const C = Object.fromEntries(Object.entries({ grass: '#5d713a', dry: '#8b8452', wood: '#2c4427', rock: '#85807a', rock2: '#5f5c58', sand: '#dcc793', wet: '#a98f63', snow: '#eef4f8', ash: '#3b3634', ash2: '#5a4b43', ice: '#cfe6ee', moss: '#6b7d42', dirt: '#8a704e' }).map(([k, v]) => [k, col(v)]));
const T = new THREE.Color();
export function paintAt(map, x, z, y, up, out = T) {
  const k = map.isle(x, z), n = hills(x * .006, z * .006, 31, 3), m = hills(x * .021, z * .021, 47, 2), steep = smooth(.86, .66, up + (m - .5) * .16);
  if (k === 'cinder') { out.copy(C.ash).lerp(C.ash2, smooth(.35, .7, n)); if (y < 90) out.lerp(C.moss, smooth(90, 30, y + n * 40) * .75); out.lerp(C.rock2, steep * .5); }
  else if (k === 'white') { out.copy(C.snow).lerp(C.ice, smooth(.4, .75, n)); out.lerp(C.rock2, steep * .9); }
  else {
    out.copy(C.grass).lerp(C.dry, smooth(.42, .7, n) * (k === 'sands' ? .9 : .6)).lerp(C.moss, smooth(.55, .8, m) * .5); const w = map.wood(x, z, y, up); out.lerp(C.wood, w * .85);
    if (k === 'teeth') out.lerp(C.rock, smooth(240, 430, y + (n - .5) * 220) * .9); out.lerp(C.rock, steep).lerp(C.rock2, steep * smooth(.45, .75, m) * .8);
    if (k === 'teeth' || k === 'fort') { const s = smooth(440, 600, y + (n - .5) * 170) * smooth(.52, .78, up + (m - .5) * .2); out.lerp(C.snow, s); }
  }
  const beach = smooth(7.5, 3.2, y + (n - .5) * 5) * (1 - steep * .9); if (k !== 'white') { out.lerp(k === 'cinder' ? C.ash : C.sand, beach); out.lerp(C.wet, smooth(1.4, .2, y) * .6); } if (y < -1) out.lerp(C.sand, smooth(-1, -6, y) * .6);
  const p = map.flat(x, z); if (p > 0) out.lerp(k === 'fort' ? C.dirt : C.grass, p * .6); return out;
}
function createGround(M, map, { low, lowest, noise, uni }) {
  const S = map.S, N = lowest ? 32 : 24, span = N * S, mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.customProgramCacheKey = () => 'air-land' + (low ? 1 : 0);
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { nz: { value: noise } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN1;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN1 = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D nz; uniform vec3 uHot; uniform float uT; varying vec3 vP; varying vec3 vN1;').replace('#include <color_fragment>', `#include <color_fragment>
      { float far1 = length( vViewPosition ) / ${U.toFixed(3)}; mat2 r1 = mat2( 0.8, 0.6, -0.6, 0.8 ), r2 = mat2( 0.39, 0.92, -0.92, 0.39 ); vec4 a = texture2D( nz, vP.xz / 610.0 ), b = texture2D( nz, r1 * vP.xz / 97.0 ), c = texture2D( nz, r2 * vP.xz / 19.0 ); float steep = 1.0 - smoothstep( 0.6, 0.86, vN1.y );
        float near1 = smoothstep( 900.0, 120.0, far1 ), mid1 = smoothstep( 5200.0, 800.0, far1 ); float k = 0.78 + 0.44 * a.x; k *= mix( 1.0, 0.72 + 0.56 * b.y, mid1 ); k *= mix( 1.0, 0.7 + 0.6 * c.y, near1 );
        vec2 w1 = abs( vN1.xz ) + 0.001; w1 /= w1.x + w1.y; vec2 q1 = vec2( vP.z, vP.y * 1.35 + vP.z * 0.3 ), q2 = vec2( vP.x, vP.y * 1.35 - vP.x * 0.24 ); float s1 = texture2D( nz, q1 / 150.0 ).x * w1.x + texture2D( nz, q2 / 150.0 ).x * w1.y, s2 = texture2D( nz, q1 / 34.0 ).x * w1.x + texture2D( nz, q2 / 34.0 ).x * w1.y; k = mix( k, ( 0.5 + 1.0 * s1 ) * mix( 1.0, 0.55 + 0.9 * s2, mid1 ), steep * 0.9 ); k = mix( k, 0.94 + 0.12 * ( k - 1.0 ), smoothstep( 0.55, 0.8, diffuseColor.r ) * smoothstep( 0.6, 0.8, diffuseColor.b ) ); diffuseColor.rgb *= k;
        ${low ? '' : 'float g1 = smoothstep( 0.62, 0.8, b.x + c.y * 0.3 ) * mid1 * ( 1.0 - steep ) * step( 6.0, vP.y ) * step( diffuseColor.b, 0.4 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.18, 1.1, 0.78 ), g1 * 0.6 );'}
        float lava = distance( vP.xz, vec2( ${ISLES.cinder.x.toFixed(1)}, ${ISLES.cinder.z.toFixed(1)} ) ); if ( lava < 260.0 ) { float q = texture2D( nz, vP.xz / 120.0 + vec2( uT * 0.004, uT * 0.003 ) ).x + b.y * 0.3; float h = smoothstep( 190.0, 120.0, lava + ( b.x - 0.5 ) * 60.0 ) * smoothstep( 0.42, 0.72, q ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.0 ), h ); totalEmissiveRadiance += uHot * h * ( 0.9 + 0.7 * q ); } }`).replace('#include <emissivemap_fragment>', ''); };
  // (the emissive part has to exist before it is added to)
  const old = mat.onBeforeCompile; mat.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', '').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity ); vec3 totalEmissiveRadiance = emissive;'); };
  const make = (i0, j0, step) => {
    const n = N / step, P = [], Nn = [], K = [], I = [], v3 = new V3(), ring = [];
    const vert = (i, j, drop = 0) => { const x = map.X0 + i * S, z = map.Z0 + j * S, y = map.at(i, j), e = step * S, dx = map.at(i - step, j) - map.at(i + step, j), dz = map.at(i, j - step) - map.at(i, j + step); v3.set(dx, 2 * e, dz).normalize(); P.push(x, y - drop, z); Nn.push(v3.x, v3.y, v3.z); paintAt(map, x, z, y, v3.y); K.push(T.r, T.g, T.b); return P.length / 3 - 1; };
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) vert(i0 + a * step, j0 + b * step); const w = n + 1; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const q = b * w + a; if ((a + b) % 2) I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); else I.push(q, q + w, q + w + 1, q, q + w + 1, q + 1); }
    // an apron hanging down at the edges, so that no gap shows between a fine and a coarse piece
    const edge = [[0, 1, 0, 0], [1, 0, 0, 0], [0, 1, n, 0], [1, 0, 0, n]]; edge.forEach(([dx, dz, ax, az], e) => { let p = null; for (let q = 0; q <= n; q++) { const a = ax + dx * q, b = az + dz * q, top = b * w + a, bot = vert(i0 + a * step, j0 + b * step, 10 + step * 6); if (p) { if (e === 0 || e === 3) I.push(p[0], p[1], top, top, p[1], bot); else I.push(p[0], top, p[1], top, bot, p[1]); } p = [top, bot]; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
  };
  const list = []; for (let j = 0; j + N < map.N; j += N) for (let i = 0; i + N < map.N; i += N) { let top = -99; for (let b = 0; b <= N; b += 2) for (let a = 0; a <= N; a += 2) top = max(top, map.at(i + a, j + b)); if (top < -7) continue; list.push({ i, j, x: map.X0 + (i + N / 2) * S, z: map.Z0 + (j + N / 2) * S, lod: [null, null, null], on: -1 }); }
  const steps = lowest ? [2, 4, 8] : low ? [1, 4, 8] : [1, 2, 6], far = lowest ? [700, 2400] : low ? [900, 3200] : [1500, 4200];
  const want = (q, l) => { if (!q.lod[l]) { const m = new THREE.Mesh(make(q.i, q.j, steps[l]), mat); m.receiveShadow = l === 0 && !low; m.matrixAutoUpdate = false; m.visible = false; M.add(m); q.lod[l] = m; } return q.lod[l]; };
  return {
    list, mat, count: list.length, prepare(k) { want(list[k], 2); },
    // (at most one fine piece is made in a picture, so nothing stops while one flies)
    tick(x, z, all) { let made = 0; for (const q of list) { const d = max(0, hypot(q.x - x, q.z - z) - span * .7); let l = d < far[0] ? 0 : d < far[1] ? 1 : 2; if (!q.lod[l]) { if (made >= (all ? 99 : 1)) { l = q.on < 0 ? 2 : q.on; } else made++; } if (l !== q.on) { if (q.on >= 0) q.lod[q.on].visible = false; want(q, l).visible = true; q.on = l; } } },
    dispose() { for (const q of list) for (const m of q.lod) if (m) m.geometry.dispose(); mat.dispose(); },
  };
}

// ---------------- the sea ----------------
function createSea(M, map, { low, noise, uni }) {
  const P = [], I = [], rings = low ? 26 : 40, sides = low ? 40 : 72; for (let r = 0; r <= rings; r++) { const d = r ? 30 * 1.19 ** r * (low ? 1.9 : 1) : 0; for (let a = 0; a < sides; a++) { const q = a / sides * TAU; P.push(cos(q) * min(d, 26000), 0, sin(q) * min(d, 26000)); } } for (let r = 0; r < rings; r++) for (let a = 0; a < sides; a++) { const p = r * sides + a, q = r * sides + (a + 1) % sides; I.push(p, q, p + sides, q, q + sides, p + sides); }
  for (let a = 0; a < sides; a++) { const q = a / sides * TAU; P.splice((rings * sides + a) * 3, 3, cos(q) * 26000, 0, sin(q) * 26000); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  // how deep the water is: a small picture of the whole map
  const D = 512, d = new Uint8Array(D * D); for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const y = map.ground(map.X0 + (i + .5) / D * map.W, map.Z0 + (j + .5) / D * map.W, true); d[j * D + i] = clamp((y + 30) / 40) * 255; } const depth = new THREE.DataTexture(d, D, D, THREE.RedFormat); depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
  const u = { ...uni, nz: { value: noise }, dep: { value: depth }, top: { value: col('#fff') }, mid: { value: col('#fff') }, low1: { value: col('#fff') }, sea: { value: col('#fff') }, shoal: { value: col('#fff') }, fogC: { value: col('#fff') }, fogN: { value: 1 }, fogF: { value: 2 }, sunD: { value: new V3(0, 1, 0) }, sunC: { value: col('#fff') }, lit: { value: 1 }, wave: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'varying vec2 p; varying vec3 w; varying float dist; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); w = q.xyz; p = q.xz / ' + U.toFixed(3) + '; vec4 v = viewMatrix * q; dist = -v.z / ' + U.toFixed(3) + '; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform sampler2D nz, dep; uniform float uT, fogN, fogF, lit, wave; uniform vec3 top, mid, low1, sea, shoal, fogC, sunD, sunC; varying vec2 p; varying vec3 w; varying float dist;
      void main() { vec3 V = cameraPosition - w; float far1 = length( V ) / ${U.toFixed(3)}; V = normalize( V );
        mat2 r1 = mat2( 0.8, 0.6, -0.6, 0.8 ), r2 = mat2( 0.39, 0.92, -0.92, 0.39 ), r3 = mat2( 0.94, -0.34, 0.34, 0.94 ); vec4 a = texture2D( nz, r1 * p / 46.0 + vec2( uT * 0.011, uT * 0.017 ) ), b = texture2D( nz, r2 * p / 13.0 + vec2( -uT * 0.03, uT * 0.022 ) ), c = texture2D( nz, r3 * p / 330.0 + vec2( uT * 0.0021, -uT * 0.003 ) ), e = texture2D( nz, r2 * p / 2600.0 );
        float f1 = 1.0 / ( 1.0 + far1 * 0.0035 ), f2 = 1.0 / ( 1.0 + far1 * 0.02 ); vec2 s = ( ( a.zw - 0.5 ) * r1 * 0.85 * f1 + ( b.zw - 0.5 ) * r2 * 0.7 * f2 + ( c.zw - 0.5 ) * r3 * ( 0.24 + 0.4 * f1 ) ) * wave * ( 0.7 + 0.6 * e.x ); vec3 N = normalize( vec3( s.x, 1.0, s.y ) );
        float nv = max( dot( N, V ), 0.02 ), fr = 0.025 + 0.9 * pow( 1.0 - nv, 4.6 ); vec3 R = reflect( -V, N ); R.y = abs( R.y ); vec3 sky = mix( mix( low1, mid, smoothstep( 0.0, 0.26, R.y ) ), top, smoothstep( 0.2, 0.9, R.y ) );
        vec2 t1 = ( p - vec2( ${map.X0.toFixed(1)}, ${map.Z0.toFixed(1)} ) ) / ${map.W.toFixed(1)}; float in1 = step( 0.0, t1.x ) * step( t1.x, 1.0 ) * step( 0.0, t1.y ) * step( t1.y, 1.0 ), y = mix( -30.0, texture2D( dep, t1 ).r * 40.0 - 30.0, in1 );
        float sh = smoothstep( -22.0, -1.5, y + ( c.x - 0.5 ) * 6.0 ); vec3 body = mix( sea * ( 0.8 + 0.5 * e.x ), shoal, sh * sh ); body = mix( body, shoal * 1.25 + 0.06, smoothstep( -5.0, 0.0, y ) * 0.6 ); vec3 o = mix( body * lit, sky, fr );
        vec3 H = normalize( sunD + V ); float sp = pow( max( dot( N, H ), 0.0 ), mix( 90.0, 420.0, f1 ) ); o += sunC * sp * ( 0.6 + 2.0 * f1 ) * step( 0.0, sunD.y );
        float glit = pow( max( dot( normalize( vec3( sunD.x, 0.0, sunD.z ) ), normalize( vec3( -V.x, 0.0, -V.z ) ) ), 0.0 ), 24.0 ) * smoothstep( 0.5, 0.0, abs( V.y - sunD.y * 0.9 ) ); o += sunC * glit * ( 0.1 + 0.35 * smoothstep( 0.55, 0.8, a.y * 0.5 + b.y * 0.5 ) * f1 );
        float foam = smoothstep( 0.66, 0.84, a.x * 0.55 + b.y * 0.45 + ( wave - 1.0 ) * 0.1 ) * smoothstep( 0.45, 0.75, c.x + ( wave - 1.0 ) * 0.3 ) * f1; float surf = smoothstep( -3.4, -0.4, y + sin( uT * 0.7 + c.x * 14.0 ) * 0.7 ) * smoothstep( 0.35, 0.7, a.y * 0.6 + b.x * 0.5 ); o = mix( o, vec3( 0.94, 0.97, 0.98 ) * lit, clamp( foam * 0.55 + surf * 0.75, 0.0, 0.9 ) );
        o = mix( o, fogC, smoothstep( fogN, fogF, dist ) ); gl_FragColor = vec4( o, 1.0 );
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1; M.add(mesh); return { mesh, u, dispose() { g.dispose(); m.dispose(); depth.dispose(); } };
}

// ---------------- clouds ----------------
// Each is a heap of soft balls of mist that turn to you. Close by they thin out, so one flies through them.
function createClouds(M, { low, lowest, uni }) {
  const many = lowest ? 16 : low ? 30 : 58, balls = lowest ? 9 : low ? 14 : 22, R = mixRng(41), heaps = []; for (let i = 0; i < many; i++) { const a = R() * TAU, d = 900 + R() ** .6 * 9600, s = .7 + R() * 1.3; heaps.push({ x: cos(a) * d + AREA.x, z: sin(a) * d + AREA.z, y: 950 + R() * 620, s, b: Array.from({ length: balls }, (_, k) => { const q = R() * TAU, r = R() ** .7, top = 1 - r; return { x: cos(q) * r * 420 * s, z: sin(q) * r * 300 * s, y: (R() * top * 190 + (k % 5 ? 0 : 40)) * s, r: (120 + R() * 110) * s * (.65 + top * .5), q: R(), h: 0 }; }) }); }
  for (const h of heaps) { const t = max(...h.b.map(b => b.y + b.r * .5)); for (const b of h.b) b.h = clamp((b.y + b.r * .2) / t); h.b.sort((a, b) => a.h - b.h); }
  const n = many * balls, A = new Float32Array(n * 4), B = new Float32Array(n * 3), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(B, 3)); g.instanceCount = n;
  const S = 128, d = new Uint8Array(S * S * 4), q = mixRng(9), pts = Array.from({ length: 46 }, () => { const a = q() * TAU, r = q() ** .6 * .62; return [cos(a) * r, sin(a) * r, .14 + q() * .2]; }); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * 2 - 1, v = y / S * 2 - 1; let s = 0, l = 0; for (const [a, b, r] of pts) { const e = max(0, 1 - ((u - a) ** 2 + (v - b) ** 2) / (r * r)); s += e * e; l += e * e * (.5 + (v - b) / r * .5); } const o = (y * S + x) * 4, k = clamp(s * .55) * smooth(1, .6, hypot(u, v)); d[o] = d[o + 1] = d[o + 2] = clamp(s > 0 ? .35 + .65 * l / s : .5) * 255; d[o + 3] = k * 255; }
  const map = new THREE.DataTexture(d, S, S); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  const u = { ...uni, map: { value: map }, hi: { value: col('#fff') }, lo: { value: col('#aab') }, fogC: { value: col('#fff') }, fogF: { value: 9000 }, sunD: { value: new V3(0, 1, 0) }, sunC: { value: col('#fff') }, most: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 a; attribute vec3 b; varying vec2 q; varying float h, k, f, s1; uniform vec3 sunD; uniform float fogF, most; void main() { vec4 c = modelMatrix * vec4( a.xyz, 1.0 ); vec4 v = viewMatrix * c; float d = length( v.xyz ) / ${U.toFixed(3)}; float an = b.x * 6.283, ca = cos( an ), sa = sin( an ); vec2 p = position.xy; q = mat2( ca, sa, -sa, ca ) * p * 0.5 + 0.5; h = clamp( b.y + p.y * 0.28, 0.0, 1.0 ); v.xy += p * a.w * ${U.toFixed(3)}; k = smoothstep( 30.0, 260.0, d ) * 0.86 * most; f = smoothstep( fogF * 0.25, fogF, d ); s1 = pow( max( dot( normalize( c.xyz - cameraPosition ), sunD ), 0.0 ), 6.0 ); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 hi, lo, fogC, sunC; varying vec2 q; varying float h, k, f, s1; void main() { vec4 t = texture2D( map, q ); float a = t.a * k; if ( a < 0.01 ) discard; vec3 c = mix( lo, hi, clamp( h * 0.85 + ( t.r - 0.5 ) * 0.55 + 0.1, 0.0, 1.0 ) ); c += sunC * s1 * ( 1.0 - t.a ) * 0.35; c = mix( c, fogC, f ); gl_FragColor = vec4( c, a * ( 1.0 - f * 0.8 ) );
    #include <colorspace_fragment>
    }` }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; M.add(mesh); let next = 0, drift = 0;
  return { mesh, u, heaps,
    tick(dt, cam, still, wind = 1) { if (!still) drift += dt * 5 * wind; if ((next -= dt) > 0) return; next = low ? .5 : .22; const w = v => ((v + 11000) % 22000 + 22000) % 22000 - 11000; for (const h of heaps) { h.X = w(h.x + drift - cam[0]) + cam[0]; h.d = hypot(h.X - cam[0], h.y - cam[1], h.z - cam[2]); } heaps.sort((a, b) => b.d - a.d); let i = 0; for (const h of heaps) { const l = h.d < 900 ? h.b.map(b => [b, (h.X + b.x - cam[0]) ** 2 + (h.y + b.y - cam[1]) ** 2 + (h.z + b.z - cam[2]) ** 2]).sort((a, b) => b[1] - a[1]).map(q => q[0]) : h.b; for (const b of l) { A[i * 4] = h.X + b.x; A[i * 4 + 1] = h.y + b.y; A[i * 4 + 2] = h.z + b.z; A[i * 4 + 3] = b.r; B[i * 3] = b.q; B[i * 3 + 1] = b.h; i++; } } g.attributes.a.needsUpdate = g.attributes.b.needsUpdate = true; },
    // how deep a place is inside a cloud, 0 to 1
    inside(x, y, z) { let k = 0; for (const h of heaps) { if (abs(h.y - y) > 420 || hypot(h.X - x, h.z - z) > 700 * h.s) continue; for (const b of h.b) { const r = hypot(h.X + b.x - x, h.y + b.y - y, h.z + b.z - z) / b.r; if (r < 1) k = max(k, 1 - r); } } return k; },
    dispose() { g.dispose(); m.dispose(); map.dispose(); } };
}

// ---------------- woods ----------------
function createWoods(M, map, { low, lowest }) {
  const cone = (r, h, y, n = 7) => { const g = new THREE.ConeGeometry(r, h, n, 1, true); g.translate(0, y + h / 2, 0); return g; }, join = (l, cols) => { const P = [], Nn = [], K = []; l.forEach((g0, k) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, c = col(cols[k]); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); Nn.push(n.getX(i), n.getY(i) + .35, n.getZ(i)); const s = .72 + .4 * clamp(p.getY(i) / 13); K.push(c.r * s, c.g * s, c.b * s); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g; };
  const trunk = (r, h) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5, 1, true); g.translate(0, h / 2, 0); return g; }, ball = (x, y, z, r, s = .8) => { const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) q.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); g.scale(1, s, 1); g.translate(x, y, z); return g; };
  const KIND = { pine: join([trunk(.35, 2.4), cone(3.1, 5, 1.6), cone(2.5, 4.6, 4.6), cone(1.7, 4.4, 7.8)], ['#4b3a2a', '#274a26', '#2d542b', '#376230']), oak: join([trunk(.5, 4), ball(0, 6.4, 0, 3.6), ball(1.9, 5.2, 1, 2.3), ball(-1.7, 5.4, -1.1, 2.5)], ['#54412f', '#3f6a2c', '#4a7731', '#38602a']) }; const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), R = mixRng(23), cells = new Map(), size = 420, goal = lowest ? 3200 : low ? 9000 : 26000, H = new THREE.Object3D(), c = new THREE.Color();
  for (let n = 0, t = 0; n < goal && t < goal * 11; t++) { const k = ['teeth', 'green', 'green', 'home', 'fort', 'teeth'][floor(R() * 6)], I = ISLES[k], a = R() * TAU, d = R() ** .5 * I.r * 1.05, x = I.x + cos(a) * d, z = I.z + sin(a) * d, y = map.ground(x, z); if (y < 6 || map.flat(x, z) > .05 || map.keep(x, z)) continue; const up = map.slope(x, z); if (R() > map.wood(x, z, y, up) ** 1.6 * 1.3) continue; const key = floor(x / size) + ',' + floor(z / size), kind = k === 'teeth' || k === 'fort' || y > 130 ? 'pine' : R() < .3 ? 'pine' : 'oak'; if (!cells.has(key)) cells.set(key, { x: (floor(x / size) + .5) * size, z: (floor(z / size) + .5) * size, pine: [], oak: [] }); cells.get(key)[kind].push([x, y - .3, z, R() * TAU, 1.15 + R() * 1.1, R()]); n++; }
  const list = []; for (const q of cells.values()) for (const k of ['pine', 'oak']) { if (!q[k].length) continue; const m = new THREE.InstancedMesh(KIND[k], mat, q[k].length); q[k].forEach(([x, y, z, r, s, v], i) => { H.position.set(x, y, z); H.rotation.set(0, r, 0); H.scale.set(s, s * (.85 + v * .35), s); H.updateMatrix(); m.setMatrixAt(i, H.matrix); m.setColorAt(i, c.setHSL(.27 + v * .05, .2, .78 + v * .3)); }); m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.visible = false; M.add(m); list.push({ m, x: q.x, z: q.z }); }
  const end = lowest ? 1300 : low ? 2300 : 4300; return { tick(x, z) { for (const q of list) q.m.visible = hypot(q.x - x, q.z - z) < end; }, dispose() { for (const q of list) q.m.dispose(); for (const k in KIND) KIND[k].dispose(); mat.dispose(); } };
}

// ---------------- rain, and the specks one flies past ----------------
function createSpecks(M, { low }) {
  const n = low ? 260 : 700, A = new Float32Array(n * 6), R = mixRng(5), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(); A.set([x, y, z, x, y, z], i * 6); } const E = new Float32Array(n * 2); for (let i = 0; i < n; i++) E[i * 2 + 1] = 1; g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('e', new THREE.BufferAttribute(E, 1));
  const u = { eye: { value: new V3() }, v: { value: new V3() }, k: { value: 0 }, c: { value: col('#dfe8ee') } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform vec3 eye, v; varying float a; void main() { vec3 p = mod( position * 90.0 - eye, 90.0 ) - 45.0; a = smoothstep( 45.0, 20.0, length( p ) ) * ( 1.0 - e ); p += eye - v * e * 0.022; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }', fragmentShader: 'uniform vec3 c; uniform float k; varying float a; void main() { gl_FragColor = vec4( c, a * k ); }' }), mesh = new THREE.LineSegments(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; M.add(mesh); let fall = 0;
  return { tick(dt, eye, vel, rain) { fall += dt * 26; u.eye.value.set(eye[0], eye[1] + (rain ? fall : 0), eye[2]); mesh.position.y = rain ? -fall : 0; u.v.value.set(vel[0], vel[1] + (rain ? 26 : 0), vel[2]); const s = hypot(...vel); u.k.value = rain ? .34 : clamp((s - 150) / 180) * .16; mesh.visible = u.k.value > .01; }, dispose() { g.dispose(); m.dispose(); } };
}

// ---------------- all of it ----------------
export async function createWorld(scene, { low = false, lowest = false, still = false, step = async () => {} } = {}) {
  const root = new THREE.Group(), map = createMap(lowest ? 34 : 24), M = new THREE.Group(); root.add(M); M.scale.setScalar(U); scene.add(root); await step(.25);
  const noise = noiseMap(low ? 128 : 256), uni = { uT: AIR.uTime, uHot: { value: col('#ff5a1a') } }, opt = { low, lowest, still, noise, uni }, ground = createGround(M, map, opt); for (let i = 0; i < ground.count; i++) { ground.prepare(i); if (i % 24 === 23) await step(.25 + .3 * i / ground.count); }
  const sea = createSea(M, map, opt); await step(.6); const woods = createWoods(M, map, opt); await step(.72); const clouds = createClouds(M, opt), specks = createSpecks(M, opt), sky = createSky(scene); sky.mesh.scale.setScalar(34); let now = LIGHT.day, id = 'day'; ground.tick(0, 0, true); await step(.8);
  const W = { root, M, map, sky, sea, clouds, woods, ground, uni, noise, get light() { return now; }, get id() { return id; }, sun: new V3(0, 1, 0), lamp: 0,
    // sets the light. g: the engine's lights and fog
    set(name, g) {
      id = LIGHT[name] ? name : 'day'; const L = now = LIGHT[id], sun = W.sun.set(...L.sun).normalize(); sky.set({ top: L.top, mid: L.mid, low: L.low, sun: L.sun, sunColor: L.moon ? '#55688e' : L.sunC, sunSize: L.moon ? 1 : 1.5, moon: L.moon || 0, stars: L.stars || 0, clouds: L.cl, cloudColor: L.cloud });
      const u = sea.u; u.top.value.set(L.top); u.mid.value.set(L.mid); u.low1.value.set(L.low); u.sea.value.set(L.sea); u.shoal.value.set(L.shoal); u.fogC.value.set(L.fog); u.fogN.value = L.near; u.fogF.value = L.far; u.sunD.value.copy(sun); u.sunC.value.set(L.sunC).multiplyScalar(L.moon ? .5 : 1); u.lit.value = L.moon ? .35 : L.rain ? .75 : 1; u.wave.value = L.wave || 1;
      const c = clouds.u; c.hi.value.set(L.cloud); c.lo.value.set(L.shade); c.fogC.value.set(L.fog); c.fogF.value = L.far; c.sunD.value.copy(sun); c.sunC.value.set(L.sunC); W.lamp = L.lamp; uni.uHot.value.set('#ff5a1a').multiplyScalar(1 + L.lamp);
      if (g) { g.scene.fog.color.set(L.fog); g.scene.fog.near = L.near * U; g.scene.fog.far = L.far * U; g.sun.color.set(L.sunC); g.sun.intensity = L.sunK; g.hemi.color.set(L.hemi[0]); g.hemi.groundColor.set(L.hemi[1]); g.hemi.intensity = L.hemi[2]; g.sunAt.copy(sun); }
    },
    // eye, vel: the camera, in metres
    tick(dt, cam, vel = [0, 0, 0]) { const e = [cam.position.x / U, cam.position.y / U, cam.position.z / U]; ground.tick(e[0], e[2]); woods.tick(e[0], e[2]); clouds.tick(dt, e, still); sea.mesh.position.set(e[0], 0, e[2]); sky.follow(cam); specks.tick(still ? 0 : dt, e, vel, !!now.rain); },
    dispose() { for (const q of [ground, sea, woods, clouds, specks, sky]) q.dispose(); noise.dispose(); root.removeFromParent(); } }; W.set('day'); return W;
}
export { U, HOME, ISLES, AREA, CITY };
