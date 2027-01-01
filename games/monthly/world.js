// The monthly games: what the places outdoors are made of. Land with hills you can walk on, a sky with a sun, a moon, stars and
// northern lights, snow or rain in the air, and many copies of one model (trees, rocks) that are drawn together.
// Models come from games/unusual/build.js (createKit). 1 unit is a stud, people are 5 tall.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { sloped, plain, OLD_V, OLD_F } from '../ocrng/card.js';
import { createKit, LOOK } from '../unusual/build.js';

const { PI, sin, cos, min, max, abs, floor, hypot, exp } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const mixRng = a => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const h2 = (x, z, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; }
export const hills = (x, z, s = 0, n = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++) { v += noise(x * f, z * f, s + i * 7) * a; a *= 0.5; f *= 2.03; } return v; };   // 0 to 1
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
const TAU = PI * 2, color = c => (c instanceof THREE.Color ? c : new THREE.Color(c));

// ---------------- the time, for everything that moves in a shader ----------------
export const AIR = { uTime: { value: 0 }, uWind: { value: 1 }, uSnow: { value: 0 }, uSnowC: { value: new THREE.Color('#eef4fb') } };
export const tickAir = (t, still) => { AIR.uTime.value = still ? 0 : t % 3000; };
const NOISE = `float q21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float qn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( q21( i ), q21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( q21( i + vec2( 0.0, 1.0 ) ), q21( i + 1.0 ), f.x ), f.y ); }
float qf( vec2 q ) { vec2 w = fwidth( q ); return 1.0 - smoothstep( 0.25, 1.1, max( w.x, w.y ) ); }
`;

// ---------------- the land ----------------
// height(x, z) and paint(x, z, y, up) => [color, snow, rock, ice, grain] make it. size: from the middle to its edge, M: how big its triangles are.
// What you walk on is exactly what you see: ground() is the height of the triangle under a point.
export function createTerrain(o) { const w = terrain(o); for (;;) { const r = w.next(); if (r.done) return r.value; } }
// the same in slices of ms, for a game that is being built while somebody walks around in its lobby
export async function growTerrain(o, wait, ms = 9) { const w = terrain(o); for (let since = performance.now(); ;) { const r = w.next(); if (r.done) return r.value; if (performance.now() - since > ms) { await wait(); since = performance.now(); } } }
function* terrain({ size, M = 6, height, paint, cells = 3, low = false, sparkle = 1 }) {
  const N = Math.ceil(size / M) * 2, X0 = -N / 2 * M, V = N + 1, Y = new Float32Array(V * V); for (let j = 0; j < V; j++) { for (let i = 0; i < V; i++) Y[j * V + i] = height(X0 + i * M, X0 + j * M); yield; }
  const ground = (x, z) => {
    let a = (x - X0) / M, b = (z - X0) / M; if (!(a >= 0 && b >= 0 && a <= N && b <= N)) return -999; const i = min(N - 1, floor(a)), j = min(N - 1, floor(b)), k = j * V + i; a -= i; b -= j;
    return a + b <= 1 ? Y[k] + (Y[k + 1] - Y[k]) * a + (Y[k + V] - Y[k]) * b : Y[k + V + 1] + (Y[k + V] - Y[k + V + 1]) * (1 - a) + (Y[k + 1] - Y[k + V + 1]) * (1 - b);
  };
  const slope = (x, z, e = M) => { const nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), l = hypot(nx, 2 * e, nz); return [nx / l, 2 * e / l, nz / l]; };
  // the grid walk.js walks on
  const S = cells, NX = floor(N * M / S), H = new Float32Array(NX * NX); for (let j = 0; j < NX; j++) { for (let i = 0; i < NX; i++) H[j * NX + i] = ground(X0 + (i + 0.5) * S, X0 + (j + 0.5) * S); yield; }
  const group = new THREE.Group(), mat = landMaterial(low, sparkle), B = 20, junk = [mat], C = new THREE.Color();
  const put = (k, i, j, p, n, c, w) => {
    const y = Y[j * V + i], a = Y[j * V + max(0, i - 1)], b = Y[j * V + min(N, i + 1)], d = Y[max(0, j - 1) * V + i], e = Y[min(N, j + 1) * V + i], nx = a - b, nz = d - e, l = hypot(nx, 2 * M, nz), up = 2 * M / l, x = X0 + i * M, z = X0 + j * M;
    p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z; n[k * 3] = nx / l; n[k * 3 + 1] = up; n[k * 3 + 2] = nz / l; const q = paint(x, z, y, up); C.set(q[0]); c[k * 3] = C.r; c[k * 3 + 1] = C.g; c[k * 3 + 2] = C.b; for (let g = 0; g < 4; g++) w[k * 4 + g] = q[g + 1] || 0;
  };
  for (let bj = 0; bj < N; bj += B) for (let bi = 0; bi < N; bi += B) {
    const w = min(B, N - bi) + 1, h = min(B, N - bj) + 1, p = new Float32Array(w * h * 3), n = new Float32Array(w * h * 3), c = new Float32Array(w * h * 3), q = new Float32Array(w * h * 4), ix = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(j * w + i, bi + i, bj + j, p, n, c, q);
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('w', new THREE.BufferAttribute(q, 4)); g.setIndex(ix); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); junk.push(g); yield;
  }
  return { root: group, S, X0, Z0: X0, NX, NZ: NX, H, VOID: -999, ground, slope, dispose() { group.removeFromParent(); for (const j of junk) j.dispose(); } };
}
// more: { key, vs, vs2, fs, color } adds something of its own to it (a way that lies in the grass)
export function landMaterial(low, sparkle, more) {
  const m = sloped(new THREE.MeshLambertMaterial({ vertexColors: true })); if (low) m.defines = plain() ? { LITE: 1, BARE: 1 } : { LITE: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AIR, { uSpark: { value: sparkle } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${OLD_V}attribute vec4 w; varying vec4 vW; varying vec3 vP; varying vec3 vN2;${more ? more.vs : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvW = w; vP = position; vN2 = normal; ${more ? more.vs2 : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${OLD_F}varying vec4 vW; varying vec3 vP; varying vec3 vN2; uniform float uTime; uniform float uSpark; ${NOISE}${more ? more.fs : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 g = vP.xz; float spark = 0.0;
      #ifndef BARE
      { vec3 c = diffuseColor.rgb; float a = qn( g * 0.045 ), b = qn( g * 0.21 + 7.0 );
        c *= 0.93 + 0.1 * a + 0.05 * b;
        #ifndef LITE
        float n1 = qn( g * 1.1 ), n2 = qn( g * 5.3 ), f2 = qf( g * 5.3 );
        c *= 1.0 + vW.w * ( ( n1 - 0.5 ) * 0.3 + ( n2 - 0.5 ) * 0.34 * f2 );
        // snow: soft drifts the wind has drawn, and grains that catch the light
        float rip = sin( g.x * 0.55 + g.y * 0.32 + a * 11.0 + b * 3.0 ); c *= 1.0 + vW.x * ( rip * 0.018 + ( n1 - 0.5 ) * 0.035 + ( n2 - 0.5 ) * 0.045 * f2 );
        vec2 sg = g * 7.0; float sh = q21( floor( sg ) ); spark = step( 0.986, sh ) * vW.x * uSpark * qf( sg ) * smoothstep( 0.5, 0.1, length( fract( sg ) - 0.5 ) ) * ( 0.5 + 0.5 * sin( sh * 900.0 + dot( cameraPosition, vec3( 1.7, 2.3, 1.1 ) ) ) );
        // rock in layers
        float ly = qn( vec2( vP.y * 0.55 + n1 * 0.9, ( g.x + g.y ) * 0.05 ) ), ck = qn( vec2( g.x * 0.5 + vP.y * 0.3, g.y * 0.5 - vP.y * 0.4 ) ); c = mix( c, c * ( 0.68 + 0.5 * ly + ( ck - 0.5 ) * 0.4 + ( n2 - 0.5 ) * 0.25 * f2 ), vW.y );
        // ice: cracks and frozen air deep in it
        if ( vW.z > 0.01 ) { vec2 q = g * 0.09; q += ( vec2( qn( q * 2.0 ), qn( q * 2.0 + 9.0 ) ) - 0.5 ) * 0.7; float k1 = abs( qn( q * 1.3 ) - 0.5 ), k2 = abs( qn( q * 3.7 + 4.0 ) - 0.5 ), cr = ( 1.0 - smoothstep( 0.0, 0.012, k1 ) ) * 0.8 + ( 1.0 - smoothstep( 0.0, 0.016, k2 ) ) * 0.35, bub = smoothstep( 0.72, 0.9, qn( g * 1.7 + 30.0 ) ) * 0.12; vec3 i = c * ( 0.86 + 0.26 * a ) + vec3( 0.5, 0.62, 0.7 ) * ( cr * 0.42 + bub ); c = mix( c, i, vW.z ); }
        #endif
        diffuseColor.rgb = c; }
      #endif
      ${more ? more.color : ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight += spark * 0.55 * ( reflectedLight.directDiffuse + 0.12 );
      #ifndef BARE
      if ( vW.z > 0.01 ) { vec3 eye = normalize( vViewPosition ); float rim = pow( 1.0 - max( dot( eye, normalize( vNormal ) ), 0.0 ), 3.0 ); outgoingLight += vW.z * rim * reflectedLight.indirectDiffuse * 0.75; }
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mland' + (low ? plain() ? 2 : 1 : 0) + (more ? more.key : ''); return m;
}

// ---------------- the kit's models with snow on top, or swaying in the wind ----------------
// snow: how white what faces up gets (times AIR.uSnow), sway: how far the top moves (studs at 40 high), leaf: leaves and flowers flutter
const outside = new Map();
// open: only what has the sky above it gets snow, so none lies on a floor under a roof
function openSky(g, cell = 0.9) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, at = i => (I ? I.getX(i) : i); g.computeBoundingBox(); const b = g.boundingBox, X = b.min.x, Z = b.min.z, W = Math.ceil((b.max.x - X) / cell) + 1, D = Math.ceil((b.max.z - Z) / cell) + 1, top = new Float32Array(W * D).fill(-1e9);
  for (let t = 0; t < n; t += 3) { const a = at(t), c = at(t + 1), d = at(t + 2), x0 = P.getX(a), y0 = P.getY(a), z0 = P.getZ(a), x1 = P.getX(c), y1 = P.getY(c), z1 = P.getZ(c), x2 = P.getX(d), y2 = P.getY(d), z2 = P.getZ(d), q = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (abs(q) < 1e-5) continue; const i1 = floor((max(x0, x1, x2) - X) / cell), j1 = floor((max(z0, z1, z2) - Z) / cell);
    for (let j = Math.ceil((min(z0, z1, z2) - Z) / cell); j <= j1; j++) for (let i = Math.ceil((min(x0, x1, x2) - X) / cell); i <= i1; i++) { const x = X + i * cell, z = Z + j * cell, u = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / q, v = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / q, w = 1 - u - v; if (u < -0.01 || v < -0.01 || w < -0.01) continue; const y = u * y0 + v * y1 + w * y2, k = j * W + i; if (y > top[k]) top[k] = y; } }
  const o = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = (P.getX(i) - X) / cell, z = (P.getZ(i) - Z) / cell, y = P.getY(i), a = floor(x), b2 = floor(z); let m = 1e9; for (let j = 0; j < 2; j++) for (let l = 0; l < 2; l++) { const k = min(D - 1, b2 + j) * W + min(W - 1, a + l); m = min(m, top[k]); } o[i] = y > m - 0.7 ? 1 : 0; } g.setAttribute('open', new THREE.BufferAttribute(o, 1));
}
export function weathered(mesh, { snow = 1, sway = 0, flutter = 0, side, open, patch = 0.4 } = {}) {
  if (open) openSky(mesh.geometry); const base = mesh.material, key = [base.customProgramCacheKey(), snow, sway, flutter, side || 0, open ? 1 : 0, patch].join('|'); let m = outside.get(key); if (m) { mesh.material = m; return mesh; }
  m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.extensions = base.extensions; m.defines = { ...base.defines }; if (side) m.side = side;
  const G = { uSnowK: { value: snow }, uSway: { value: sway }, uFlut: { value: flutter } };
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); Object.assign(s.uniforms, AIR, G);
    if (sway || flutter) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind, uSway, uFlut;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wp = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
      #ifdef USE_INSTANCING
      wp = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
      #endif
      float hh = max( position.y, 0.0 ) / 40.0, k = uSway * hh * hh * uWind; float ph = uTime * 0.9 + wp.x * 0.035 + wp.z * 0.028; transformed.x += k * ( sin( ph ) + 0.4 * sin( ph * 2.3 + 1.0 ) ); transformed.z += k * 0.6 * cos( ph * 0.8 );
      transformed += uFlut * uWind * 0.12 * vec3( sin( uTime * 3.1 + position.x * 2.0 + wp.x ), sin( uTime * 3.7 + position.z * 2.3 + wp.z ), cos( uTime * 2.9 + position.y * 1.7 ) ); }`);
    if (open) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float open; varying float vOpen;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpen = open;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${open ? 'varying float vOpen;' : ''}uniform float uSnow, uSnowK; uniform vec3 uSnowC;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if ( uSnow * uSnowK > 0.0 ) { float up = inverseTransformDirection( normal, viewMatrix ).y, sn = smoothstep( 0.44, 0.66, up + ( vn( vAt.xz * ${patch > 0.5 ? '0.9' : '1.6'} + vAt.y ) - 0.5 ) * ${patch.toFixed(2)} ) * uSnow * uSnowK${open ? ' * smoothstep( 0.35, 0.65, vOpen )' : ''}; diffuseColor.rgb = mix( diffuseColor.rgb, uSnowC * ( 0.94 + 0.08 * vn( vAt.xz * 3.0 ) ), sn ); }`);
  };
  m.customProgramCacheKey = () => key; outside.set(key, m); mesh.material = m; return mesh;
}
export function freeWeather() { for (const m of outside.values()) m.dispose(); outside.clear(); }

// ---------------- the same thing many times ----------------
// kinds: { name: [mesh near by, mesh for far away or none] }, list: [{ kind, x, y, z, ry, s, ...}]. Drawn in squares of `cell`
// studs, so what's behind you costs nothing. far: from where the simple one is drawn, end: from where nothing is.
export function createMany(parent, kinds, list, { cell = 90, far = 150, end = 900, shadow = true } = {}) {
  const X = new THREE.Object3D(), blocks = new Map(), all = [], root = new THREE.Group(); parent.add(root); const tint = new THREE.Color();
  // (each square has a geometry of its own around the same data: with one for all, the card is told anew where everything is at every single draw)
  const own = g => { const h = new THREE.BufferGeometry(); h.index = g.index; h.attributes = g.attributes; h.groups = g.groups; if (!g.boundingSphere) g.computeBoundingSphere(); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.drawRange = g.drawRange; return h; };
  for (const q of list) { const k = `${floor(q.x / cell)},${floor(q.z / cell)}`; let b = blocks.get(k); if (!b) blocks.set(k, b = { x: (floor(q.x / cell) + 0.5) * cell, z: (floor(q.z / cell) + 0.5) * cell, kinds: new Map() }); let l = b.kinds.get(q.kind); if (!l) b.kinds.set(q.kind, l = []); l.push(q); }
  const write = (q, s = 1) => { X.position.set(q.x, q.y, q.z); X.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0, 'YXZ'); const v = (q.s || 1) * s; X.scale.set(v, v * (q.sy || 1), v); X.updateMatrix(); for (const m of q.in) { m.setMatrixAt(q.at, X.matrix); m.instanceMatrix.needsUpdate = true; } };
  for (const b of blocks.values()) {
    b.near = []; b.off = []; b.r = cell * 0.75;
    for (const [kind, l] of b.kinds) {
      const [a, f] = [].concat(kinds[kind]); const make = (src, to) => { const m = new THREE.InstancedMesh(own(src.geometry), src.material, l.length); m.castShadow = shadow && src.castShadow !== false; m.receiveShadow = true; if (l.some(q => q.tint)) for (let i = 0; i < l.length; i++) m.setColorAt(i, tint.set(l[i].tint || '#ffffff')); to.push(m); root.add(m); return m; };
      const ms = [make(a, b.near)]; if (f) { const m = make(f, b.off); m.castShadow = false; ms.push(m); } else b.off.push(ms[0]);
      l.forEach((q, i) => { q.at = i; q.in = ms; write(q); }); for (const m of ms) { m.computeBoundingSphere(); m.frustumCulled = true; }
    }
    all.push(b);
  }
  root.updateWorldMatrix(true, true); root.matrixWorldAutoUpdate = false;   // (they stand still: nobody works out where they are in every picture)
  return {
    root, list, write, hide(q) { q.gone = true; write(q, 1e-4); }, show(q) { q.gone = false; write(q); },
    look(p, reach = end) { for (const b of all) { const d = hypot(p.x - b.x, p.z - b.z) - b.r, n = d < far, on = d < min(end, reach); for (const m of b.near) m.visible = on && n; for (const m of b.off) if (!b.near.includes(m)) m.visible = on && !n; else m.visible = on; } },
    dispose() { root.traverse(o => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } }); root.removeFromParent(); },
  };
}

// ---------------- the sky ----------------
// set({ top, mid, low, sun: [x, y, z], sunColor, sunSize, stars, aurora, clouds, cloudColor }) changes it, every number and color on its own
export function createSky(scene) {
  const u = { top: { value: color('#5d8fc4') }, mid: { value: color('#a9c6e0') }, low: { value: color('#dfe9f2') }, sun: { value: new THREE.Vector3(0.4, 0.5, 0.6).normalize() }, sunC: { value: color('#fff4dc') }, sunS: { value: 1 }, moon: { value: 0 }, stars: { value: 0 }, aur: { value: 0 }, aurA: { value: color('#4fe0a0') }, aurB: { value: color('#5a78e8') }, cl: { value: 0.4 }, clC: { value: color('#ffffff') }, t: AIR.uTime };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sun, sunC, aurA, aurB, clC; uniform float sunS, moon, stars, aur, cl, t;
    float q21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
    float qn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( q21( i ), q21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( q21( i + vec2( 0.0, 1.0 ) ), q21( i + 1.0 ), f.x ), f.y ); }
    float fbm( vec2 p ) { return qn( p ) * 0.5 + qn( p * 2.1 + 3.0 ) * 0.27 + qn( p * 4.3 + 8.0 ) * 0.15 + qn( p * 8.7 ) * 0.08; }
    void main() { vec3 v = normalize( d ); float y = v.y; vec3 c = mix( low, mid, smoothstep( -0.02, 0.24, y ) ); c = mix( c, top, smoothstep( 0.16, 0.85, y ) );
      float s = max( dot( v, sun ), 0.0 ); c += sunC * ( pow( s, 900.0 / sunS ) * 1.6 * ( 1.0 - moon ) + pow( s, 18.0 ) * 0.16 + pow( s, 5.0 ) * 0.07 );
      if ( moon > 0.0 ) { float r = acos( min( s, 1.0 ) ); vec3 a = normalize( cross( sun, vec3( 0.0, 1.0, 0.0 ) ) ), b = cross( a, sun ); vec2 q = vec2( dot( v, a ), dot( v, b ) ) / 0.045; float disc = 1.0 - smoothstep( 0.043, 0.0455, r ), cr = qn( q * 1.6 + 4.0 ) * 0.5 + qn( q * 3.7 ) * 0.3; c = mix( c, vec3( 0.93, 0.95, 1.0 ) * ( 0.72 + 0.4 * cr ), disc * moon ); }
      if ( stars > 0.0 && y > 0.0 ) { vec2 q = v.xz / ( 0.35 + y ) * 46.0; vec2 id = floor( q ); float h = q21( id + 3.0 ), r = length( fract( q ) - vec2( 0.3 + 0.4 * fract( h * 57.0 ), 0.3 + 0.4 * fract( h * 91.0 ) ) ); c += stars * step( 0.86, h ) * smoothstep( 0.09 * ( 0.4 + h ), 0.0, r ) * ( 0.75 + 0.25 * sin( t * ( 1.0 + 3.0 * fract( h * 13.0 ) ) + h * 60.0 ) ) * smoothstep( 0.0, 0.2, y ); }
      if ( aur > 0.0 && y > 0.02 ) { vec2 q = v.xz / ( y + 0.28 ); float w = qn( vec2( q.x * 0.9 + t * 0.02, q.y * 0.35 + 2.0 ) ) * 2.4, l = q.y * 1.5 + w + sin( q.x * 1.1 + t * 0.06 ) * 0.55, f = fract( l * 0.42 ), band = smoothstep( 0.0, 0.1, f ) * pow( 1.0 - f, 3.0 ), ray = 0.55 + 0.45 * qn( vec2( q.x * 13.0 + w * 5.0, t * 0.22 ) ); c += aur * band * ray * mix( aurA, aurB, smoothstep( 0.1, 0.75, f + 0.25 * qn( q * 0.8 ) ) ) * smoothstep( 0.02, 0.3, y ) * 1.1; }
      if ( cl > 0.0 && y > 0.0 ) { vec2 q = v.xz / ( y + 0.16 ) * 1.1 + vec2( t * 0.006, t * 0.003 ); float n = fbm( q ), k = smoothstep( 1.0 - cl, 1.35 - cl, n + 0.28 ); c = mix( c, clC * ( 0.82 + 0.3 * smoothstep( 0.3, 0.8, fbm( q + sun.xz * 0.12 ) ) ), k * smoothstep( 0.0, 0.14, y ) * 0.85 ); }
      gl_FragColor = vec4( c, 1.0 );
      #include <colorspace_fragment>
    }` });
  const g = new THREE.SphereGeometry(1500, 32, 20), mesh = new THREE.Mesh(g, m); mesh.renderOrder = -10; mesh.frustumCulled = false; scene.add(mesh); const NAME = { sunColor: 'sunC', sunSize: 'sunS', aurora: 'aur', clouds: 'cl', cloudColor: 'clC' };
  return { mesh, u, set(o) { for (const k in o) { const q = u[NAME[k] || k]; if (!q) continue; if (q.value.isColor) q.value.set(o[k]); else if (q.value.isVector3) q.value.set(...o[k]).normalize(); else q.value = o[k]; } }, follow(cam) { mesh.position.copy(cam.position); }, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
// ---------------- water ----------------
// A sheet of water at height y from (x0, z0) to (x1, z1). ground(x, z): the land under it, so that it gets clear and foams at its edge.
// tick(scene, sun, skyColor): the color of the air and where the light comes from
export function createWater(parent, { x0, z0, x1, z1, y, ground, deep = '#1f5a58', shallow = '#5fae98', foam = '#eaf6ee', M = 7, wave = 1, flow = [0.3, 0.12], clear = 5, opacity = 0.93 }) {
  const nx = Math.max(1, Math.round((x1 - x0) / M)), nz = Math.max(1, Math.round((z1 - z0) / M)), P = [], D = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; P.push(x, y, z); D.push(ground ? y - ground(x, z) : 9); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeBoundingSphere();
  const u = { uTime: AIR.uTime, deep: { value: color(deep) }, shal: { value: color(shallow) }, foam: { value: color(foam) }, sky: { value: color('#bfe0ee') }, sun: { value: new THREE.Vector3(0.3, 0.8, 0.4) }, sunC: { value: color('#fff0d0') }, fogC: { value: color('#cfe0d8') }, fogN: { value: 80 }, fogF: { value: 900 }, wave: { value: wave }, flow: { value: new THREE.Vector2(...flow) }, clearD: { value: clear }, op: { value: opacity }, lit: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float aD; varying float vD; varying vec3 p; void main() { vD = aD; p = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
    fragmentShader: `varying float vD; varying vec3 p; uniform float uTime, fogN, fogF, wave, clearD, op, lit; uniform vec3 deep, shal, foam, sky, sun, sunC, fogC; uniform vec2 flow;
      float h( vec2 q ) { q = fract( q * vec2( 123.34, 456.21 ) ); q += dot( q, q + 45.32 ); return fract( q.x * q.y ); } float n( vec2 q ) { vec2 i = floor( q ), f = q - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h( i + vec2( 0.0, 1.0 ) ), h( i + 1.0 ), f.x ), f.y ); }
      float w( vec2 q ) { return n( q * 0.16 + flow * uTime ) * 0.6 + n( q * 0.42 - flow.yx * uTime * 1.7 + 7.0 ) * 0.3 + n( q * 1.1 + vec2( uTime * 0.5, -uTime * 0.36 ) ) * 0.12; }
      void main() { vec2 q = p.xz; float e = 0.35, a = w( q ), far = distance( p, cameraPosition ), k = wave * 2.1 * smoothstep( 420.0, 20.0, far ); vec3 N = normalize( vec3( ( a - w( q + vec2( e, 0.0 ) ) ) * k, e, ( a - w( q + vec2( 0.0, e ) ) ) * k ) ), V = normalize( cameraPosition - p ); float f = 0.03 + 0.72 * pow( 1.0 - max( dot( N, V ), 0.0 ), 4.0 ), dd = clamp( vD / clearD, 0.0, 1.0 );
        vec3 c = mix( shal, deep, smoothstep( 0.0, 1.0, dd ) * ( 0.8 + 0.3 * a ) ) * lit; c = mix( c, sky, f ); vec3 H = normalize( sun + V ); c += sunC * pow( max( dot( N, H ), 0.0 ), 190.0 ) * 0.7; float line = n( q * 0.7 + uTime * 0.12 ), edge = smoothstep( 1.5 + line * 1.1, 0.5, vD ) * smoothstep( 0.42, 0.62, line + 0.22 * sin( vD * 5.0 - uTime * 1.4 ) ), top = smoothstep( 0.8, 0.93, a + 0.12 * n( q * 1.9 ) ); c = mix( c, foam * lit, clamp( edge * 0.7 + top * 0.35, 0.0, 1.0 ) );
        float al = clamp( vD * 1.6, 0.0, 1.0 ) * mix( op - 0.25, op, dd ); c = mix( c, fogC, smoothstep( fogN, fogF, far ) ); gl_FragColor = vec4( c, max( al, edge * 0.7 * step( 0.02, vD ) ) );
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; parent.add(mesh); return { mesh, u, tick(scene, sun, sky, sunC, lit = 1) { u.fogC.value.copy(scene.fog.color); u.fogN.value = scene.fog.near; u.fogF.value = scene.fog.far; if (sun) u.sun.value.copy(sun); if (sky) u.sky.value.copy(sky); if (sunC) u.sunC.value.copy(sunC); u.lit.value = lit; }, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
// Colors between several moments: stops [[time 0..1, { name: '#...', other: 0.3 }], ...] into out
const CA = new THREE.Color(), CB = new THREE.Color();
export function between(stops, t, out = {}) {
  let i = 0; while (i < stops.length - 1 && stops[i + 1][0] <= t) i++; const [t0, a] = stops[i], [t1, b] = stops[min(i + 1, stops.length - 1)], k = t1 > t0 ? smooth(0, 1, (t - t0) / (t1 - t0)) : 0;
  for (const n in a) { const p = a[n], q = b[n] ?? p; if (typeof p === 'string') { (out[n] = out[n] && out[n].isColor ? out[n] : new THREE.Color()).copy(CA.set(p)).lerp(CB.set(q), k); } else if (Array.isArray(p)) out[n] = p.map((v, j) => lerp(v, q[j], k)); else out[n] = lerp(p, q, k); }
  return out;
}

// ---------------- what falls from the sky ----------------
// A box of flakes around the camera that never ends. set({ amount 0 to 1, wind: [x, z], speed, size, color, opacity })
// cut: where nothing falls (under a roof), as a condition on p in the shader
export function createFall(scene, { count = 2600, box = 90, high = 60, size = 0.34, color: c = '#ffffff', streak = 0, cut = '' } = {}) {
  const p = new Float32Array(count * 3), q = new Float32Array(count); const r = mixRng(5); for (let i = 0; i < count; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); q[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const u = { at: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3(box, high, box) }, off: { value: new THREE.Vector3() }, amt: { value: 1 }, sz: { value: size }, px: { value: 600 }, c: { value: color(c) }, op: { value: 0.9 }, st: { value: streak }, t: AIR.uTime };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `uniform vec3 at, B, off; uniform float amt, sz, px, t; attribute float q; varying float a; void main() { vec3 p = position * B + off * ( 0.75 + 0.5 * q ); p.x += sin( t * ( 0.7 + q ) + q * 40.0 ) * 1.2; p.z += cos( t * ( 0.6 + q ) + q * 70.0 ) * 1.2; p = mod( p - at + B * 0.5, B ) - B * 0.5 + at; vec4 v = viewMatrix * vec4( p, 1.0 ); float d = -v.z; a = step( q, amt ) * smoothstep( 1.2, 4.0, d ) * ( 1.0 - smoothstep( B.x * 0.34, B.x * 0.5, d ) ); ${cut ? `if ( ${cut} ) a = 0.0; ` : ''}gl_Position = a > 0.0 ? projectionMatrix * v : vec4( 2.0, 2.0, 2.0, 1.0 ); gl_PointSize = min( 26.0, sz * ( 0.55 + 0.9 * fract( q * 17.0 ) ) * px / max( d, 1.0 ) ); }`,
    fragmentShader: `uniform vec3 c; uniform float op, st; varying float a; void main() { vec2 p = gl_PointCoord - 0.5; if ( st > 0.0 ) p.x *= 1.0 + st * 9.0; float r = length( p ); gl_FragColor = vec4( c, op * a * smoothstep( 0.5, 0.12, r ) );
      #include <colorspace_fragment>
    }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts); const move = new THREE.Vector3(3, -9, 1);
  return { pts, set(o) { if (o.amount !== undefined) u.amt.value = o.amount; if (o.wind) { move.x = o.wind[0]; move.z = o.wind[1]; } if (o.speed !== undefined) move.y = -o.speed; if (o.size) u.sz.value = o.size; if (o.color) u.c.value.set(o.color); if (o.opacity !== undefined) u.op.value = o.opacity; pts.visible = u.amt.value > 0; },
    update(dt, cam, height, still) { u.px.value = height / (2 * Math.tan(cam.fov * PI / 360)); u.at.value.copy(cam.position); if (!still) { const o = u.off.value; o.addScaledVector(move, dt); for (const k of ['x', 'y', 'z']) o[k] %= u.B.value[k] * 400; } }, dispose() { pts.removeFromParent(); g.dispose(); m.dispose(); } };
}

// ---------------- small things that fly apart, smoke and sparks ----------------
// burst(at, color, n, speed, size): bits, chips that tumble. What is blue is water: drops that fly point first. smoke(at, o): soft clouds that rise and fade. o: { color, size, up, life, spread, glow }
export function createPuffs(scene, still, low) {
  const N = low ? 120 : 260, S = low ? 70 : 170, X = new THREE.Object3D(), c = new THREE.Color(), bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 0), new THREE.MeshLambertMaterial(), N), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), L = [], K = []; bits.frustumCulled = false; bits.count = 0; bits.setColorAt(0, c); scene.add(bits);
  const g = new THREE.BufferGeometry(), P = new Float32Array(S * 3), C = new Float32Array(S * 4), Z = new Float32Array(S * 2); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('col', new THREE.BufferAttribute(C, 4)); g.setAttribute('z', new THREE.BufferAttribute(Z, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const u = { px: { value: 600 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'uniform float px; attribute vec4 col; attribute vec2 z; varying vec4 c; varying float g; void main() { c = col; g = z.y; vec4 v = viewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = min( 420.0, z.x * px / max( -v.z, 0.5 ) ); }', fragmentShader: `varying vec4 c; varying float g; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0, a = c.a * smoothstep( 1.0, 0.15, r ); vec4 q = vec4( c.rgb, 1.0 );
      gl_FragColor = vec4( pow( max( c.rgb, 0.0 ), vec3( 0.4545 ) ) * a, a * ( 1.0 - g ) ); }` }), pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);
  const W = { x: 0, z: 0 };
  return {
    wind: W,
    burst(at, col, n = 8, speed = 10, size = 0.4, o = {}) { if (still) n = min(n, 3); c.set(col); const hex = c.getHex(), wet = o.wet ?? c.b > c.r * 1.3; for (let i = 0; i < n; i++) { if (L.length >= N) L.shift(); const a = Math.random() * TAU, q = Math.random(); L.push({ x: at.x + (o.wide || 0) * (Math.random() - 0.5), y: at.y + (o.tall || 0) * (Math.random() - 0.5), z: at.z + (o.wide || 0) * (Math.random() - 0.5), vx: cos(a) * speed * q, vy: speed * (0.5 + Math.random() * 0.8) * (o.up ?? 1), vz: sin(a) * speed * q, s: size * (0.7 + Math.random() * 0.6), t: 0, life: o.life || 1.5, g: o.g ?? 42, r: Math.random() * 6, c: hex, l: o.long || 1, wet, f: wet ? 1 : 0.45 + Math.random() * 0.5 }); } },
    smoke(at, o = {}) { if (K.length >= S) K.shift(); c.set(o.color || '#8c929c'); K.push({ x: at.x + (Math.random() - 0.5) * (o.spread || 0), y: at.y, z: at.z + (Math.random() - 0.5) * (o.spread || 0), vx: (o.vx || 0) + (Math.random() - 0.5) * (o.loose ?? 1), vy: o.up ?? 5, vz: (o.vz || 0) + (Math.random() - 0.5) * (o.loose ?? 1), s: o.size || 2, grow: o.grow ?? 1.6, life: o.life || 2, t: 0, a: o.alpha ?? 0.5, glow: o.glow || 0, w: o.wind ?? 1, r: c.r, g: c.g, b: c.b }); },
    update(dt, cam, height) {
      for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.t > q.life) L.splice(i, 1); } bits.count = L.length; L.forEach((q, i) => { X.position.set(q.x, q.y, q.z); const s = q.s * min(1, (q.life - q.t) * 2.5); if (q.wet) { const v = Math.hypot(q.vx, q.vy, q.vz); X.quaternion.setFromUnitVectors(up, dir.set(q.vx, q.vy, q.vz).divideScalar(v || 1)); X.scale.set(s * 0.62, s * (0.8 + min(1.1, v * 0.035)), s * 0.62); } else { X.rotation.set(q.r + q.t * 5, q.r, q.t * 4); X.scale.set(s * 1.1, s * q.l * q.f, s * (1.25 - q.f * 0.4)); } X.updateMatrix(); bits.setMatrixAt(i, X.matrix); bits.setColorAt(i, c.set(q.c)); }); if (L.length || bits.was) { bits.instanceMatrix.needsUpdate = true; bits.instanceColor.needsUpdate = true; } bits.was = L.length;
      u.px.value = height / (2 * Math.tan(cam.fov * PI / 360)); for (let i = K.length - 1; i >= 0; i--) { const q = K[i]; q.t += dt; if (q.t > q.life) { K.splice(i, 1); continue; } q.x += (q.vx + W.x * q.w) * dt; q.y += q.vy * dt; q.z += (q.vz + W.z * q.w) * dt; } g.setDrawRange(0, K.length); K.forEach((q, i) => { const k = q.t / q.life, a = q.a * min(1, k * 6) * (1 - k); P.set([q.x, q.y, q.z], i * 3); C.set([q.r, q.g, q.b, a], i * 4); Z.set([q.s * (1 + q.grow * k), q.glow], i * 2); }); if (K.length) for (const k of ['position', 'col', 'z']) g.attributes[k].needsUpdate = true;
    },
    clear() { L.length = K.length = 0; }, dispose() { for (const o of [bits, pts]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } bits.dispose(); },
  };
}

// ---------------- a fire ----------------
// Flames drawn by a shader on crossed cards that turn to you, embers and smoke. set(k): how big it burns (0: out)
export function createFlame(parent, { w = 4, h = 6, still = false, hot = '#fff0b0', mid = '#ff9a2e', low: cold = '#d8371a' } = {}) {
  const u = { t: AIR.uTime, k: { value: 1 }, a: { value: color(hot) }, b: { value: color(mid) }, c: { value: color(cold) }, seed: { value: Math.random() * 50 } }, g = new THREE.PlaneGeometry(w, h, 1, 1); g.translate(0, h / 2, 0);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 q; uniform float k; void main() { q = uv; vec4 o = modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 sc = vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), 1.0 ); vec3 f = cameraPosition - o.xyz; f.y = 0.0; f = normalize( f + vec3( 1e-4 ) ); vec3 r = vec3( f.z, 0.0, -f.x ); vec3 p = o.xyz + r * position.x * sc.x * ( 0.55 + 0.45 * k ) + vec3( 0.0, position.y * sc.y * k, 0.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
    fragmentShader: `varying vec2 q; uniform float t, k, seed; uniform vec3 a, b, c; float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); } float n( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h( i + vec2( 0.0, 1.0 ) ), h( i + 1.0 ), f.x ), f.y ); }
      void main() { vec2 p = q; float s = t * 1.7 + seed; float w = n( vec2( p.x * 3.0, p.y * 2.4 - s ) ) - 0.5, v = n( vec2( p.x * 7.0 + 4.0, p.y * 5.0 - s * 2.1 ) ) - 0.5; float x = ( p.x - 0.5 + ( w * 0.42 + v * 0.16 ) * p.y ) * 2.0; float shape = ( 1.0 - abs( x ) * ( 1.0 + p.y * 1.5 ) ) - p.y * 0.86 + ( n( vec2( p.x * 5.0, p.y * 3.0 - s * 1.5 ) ) - 0.4 ) * 0.62; float e = smoothstep( 0.02, 0.34, shape ); vec3 col = mix( c, b, smoothstep( 0.05, 0.42, shape ) ); col = mix( col, a, smoothstep( 0.36, 0.86, shape + ( 1.0 - p.y ) * 0.12 ) ); float al = e * smoothstep( 0.0, 0.07, p.y ); gl_FragColor = vec4( pow( col, vec3( 0.4545 ) ) * al, al * 0.55 ); }` });
  const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 5; parent.add(x); return { mesh: x, set(k) { u.k.value = k; x.visible = k > 0.02; }, tint(a, b, c) { u.a.value.set(a); u.b.value.set(b); u.c.value.set(c); }, dispose() { x.removeFromParent(); g.dispose(); m.dispose(); } };
}

// ---------------- pictures of models, for the bar and the windows ----------------
// models: { id: build(kit) }, turn: { id: [ry, up] }
export async function pictures(models, turn = {}, { size = 160, wait = () => {}, gone = () => false, into = {}, want = [] } = {}) {
  const made = into, gl = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200), box = new THREE.Box3(), at = new THREE.Vector3(), way = new THREE.Vector3(), v = new THREE.Vector3(), sun = new THREE.DirectionalLight('#ffffff', 1.9); gl.outputColorSpace = THREE.SRGBColorSpace; gl.setPixelRatio(1); gl.setSize(size, size, false); scene.add(new THREE.HemisphereLight('#ffffff', '#b9b4c8', 1.7), sun, sun.target);
  try {
    for (const left = new Set(Object.keys(models)); left.size;) {   // (what somebody looks at right now comes first)
      let id = null; for (const x of want) if (left.has(x)) { id = x; break; } id ||= left.values().next().value; left.delete(id);
      const k = createKit({ still: true }), [ry, up, roll = 0] = turn[id] || [-0.5, 0.28], m = k.moving(b => (roll ? b.at(0, 0, 0, { rz: roll }, q => models[id](q)) : models[id](b)), { fine: 0.6 }); k.finish(); scene.add(k.root); box.setFromObject(m).getCenter(at); way.set(-sin(ry) * cos(up), sin(up), cos(ry) * cos(up)); sun.position.copy(way).add(v.set(-0.5, 0.9, 0.2)); const big = box.getSize(v).length(); cam.far = 60 + big * 12;
      cam.position.copy(at).addScaledVector(way, 20 + big * 4); cam.lookAt(at); cam.updateMatrixWorld(); const p = m.geometry.attributes.position, t = Math.tan(cam.fov * PI / 360); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(cam.matrixWorldInverse); x0 = min(x0, v.x); x1 = max(x1, v.x); y0 = min(y0, v.y); y1 = max(y1, v.y); }
      at.addScaledVector(v.setFromMatrixColumn(cam.matrixWorld, 0), (x0 + x1) / 2).addScaledVector(v.setFromMatrixColumn(cam.matrixWorld, 1), (y0 + y1) / 2); const far = max(x1 - x0, y1 - y0) / 2 / t * 1.05 + big * 0.35; cam.position.copy(at).addScaledVector(way, far); cam.updateProjectionMatrix(); if (gl.extensions.has('KHR_parallel_shader_compile')) await gl.compileAsync(scene, cam); if (gone()) { k.dispose(); break; } const lamp = LOOK.uLamp.value, glow = LOOK.uGlow.value; LOOK.uLamp.value = 1; LOOK.uGlow.value = 1; gl.render(scene, cam); LOOK.uLamp.value = lamp; LOOK.uGlow.value = glow; made[id] = gl.domElement.toDataURL('image/webp', 0.9); k.dispose(); await wait(); if (gone()) break;
    }
  } finally { gl.dispose(); gl.forceContextLoss(); }
  return made;
}
