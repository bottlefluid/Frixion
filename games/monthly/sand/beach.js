// Sand Kingdom: a beach as you see it: sand you can dig in, water that rises and rolls in, and everything that lies around on it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { sloped, plain, OLD_V, OLD_F } from '../../ocrng/card.js';
import { AIR, smooth, mixRng } from '../world.js';
import { C, N, X0, Z0, at, SHORES, FIXED, creek, POOLS, cx, cz } from './shore.js';
import { PROP } from './props.js';
import { MORE, NAME, LIE } from './more.js';
import { FOE } from './foes.js';
import { Pool, rigged } from './pool.js';
const { floor, min, max, sin, cos, hypot, abs, round, PI } = Math, OUT = [5, 7, 10, 14, 20, 28, 38, 52, 72, 100, 140, 190];
const lines = (a, b, m) => { const L = []; for (let v = a; v <= b + 0.01; v += m) L.push(v); let lo = a, hi = b; for (const d of OUT) { lo -= d; hi += d; L.unshift(lo); L.push(hi); } return L; };
const NOISE = `float q21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float qn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( q21( i ), q21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( q21( i + vec2( 0.0, 1.0 ) ), q21( i + 1.0 ), f.x ), f.y ); }
float qf( vec2 q ) { vec2 w = fwidth( q ); return 1.0 - smoothstep( 0.25, 1.1, max( w.x, w.y ) ); }
`;
// how the light is on beach b: at noon, in the evening, in the night
const DAY = { top: '#4f94d4', mid: '#9fcfec', low: '#e6f1f0', fog: '#dcebec', hemi: '#e2eefb', earth: '#c9a978', hi: 1.15, sun: '#fff1d2', si: 2.15, sunAt: [0.42, 0.78, 0.36], stars: 0, moon: 0, clouds: 0.42, cloudC: '#ffffff', deep: '#167489', shal: '#6fcabd', lit: 1 };
const EVE = { top: '#50679f', mid: '#e79a78', low: '#ffcf8e', fog: '#dfae9c', hemi: '#bfc6f4', earth: '#8a7c94', hi: 1.3, sun: '#ffcfa6', si: 1.35, sunAt: [-0.35, 0.3, 0.75], stars: 0.15, moon: 0, clouds: 0.5, cloudC: '#ffd2b0', deep: '#2b5478', shal: '#8fa9ad', lit: 0.85 };
const DARK = { top: '#0c1734', mid: '#1d3358', low: '#3d5878', fog: '#33496a', hemi: '#8da6d8', earth: '#4a4a62', hi: 0.95, sun: '#c3d4ff', si: 1.0, sunAt: [0.4, 0.62, 0.55], stars: 1, moon: 1, clouds: 0.3, cloudC: '#3d5078', deep: '#0c2540', shal: '#2f6580', lit: 0.62 };
const LIGHT = [
  [DAY, EVE, DARK], [{ ...DAY, top: '#6b9cc4', mid: '#b7d2dd', low: '#ecebdc', fog: '#dfe4da', sun: '#fff0dc', si: 1.8, clouds: 0.72, deep: '#2c6f74', shal: '#8cc4ae' }, { ...EVE, mid: '#d98b6a' }, DARK],
  [{ ...DAY, top: '#5f86a8', mid: '#a9c0cb', low: '#dfe4e2', fog: '#cfd9d9', sun: '#f7f1e6', si: 1.7, clouds: 0.85, cloudC: '#eef0f0', deep: '#1c5a66', shal: '#6fb0a6' }, { ...EVE, top: '#4a4f7c', mid: '#c9809a', low: '#f3b7a0', fog: '#d3a3a6' }, DARK],
  [{ ...DAY, top: '#4a8fc9', low: '#f3ecd2', fog: '#ecE6d2', sunAt: [0.6, 0.62, 0.3] }, { ...EVE, low: '#ffbf70' }, DARK],
  [{ ...DAY, top: '#6a6fb0', mid: '#e0a9c4', low: '#ffe0c4', fog: '#ecc9cc', hemi: '#e9d6ee', sun: '#ffe0c0', si: 1.8, sunAt: [0.5, 0.42, -0.6], clouds: 0.5, cloudC: '#ffe6e0', deep: '#3a5f8f', shal: '#a9b9c9' }, { ...EVE, top: '#2f3468', mid: '#8f6a9c', low: '#e8a08f', fog: '#a98298', stars: 0.5, sunAt: [0.5, 0.2, -0.75] }, { ...DARK, top: '#0a1230', mid: '#20386a', low: '#4a6a94', fog: '#3a5480', si: 1.35, moon: 1 }],
];
const TINT = [['#efd3a0', '#e2bd84'], ['#e6cda6', '#cfae80'], ['#d9c7a4', '#bfa27c'], ['#f0d29a', '#dfb87c'], ['#f1e0c0', '#dcc49c']];

export async function createBeach(g, k, b, S, step = async () => {}) {
  const SH = SHORES[b], low = g.low, still = g.still, root = new THREE.Group(), junk = [], pools = [], r = mixRng(b * 31 + 7); g.scene.add(root);
  // ---------------- the sand ----------------
  const FM = 2.5, X = lines(-110, 110, FM), Z = lines(-90, 130, FM), nx = X.length, nz = Z.length, O = OUT.length, Y = new Float32Array(nx * nz), Y0 = new Float32Array(nx * nz), P = new Float32Array(nx * nz * 3), NR = new Float32Array(nx * nz * 3), DG = new Float32Array(nx * nz);
  const base = (x, z) => SH.height(x, z);
  // the depth at a corner is the one of its four cells that is closest to the untouched sand, so a trench has steep sides and what stands next to it never hangs over the edge
  const dAt = (x, z) => { const u = (x - X0) / C, v = (z - Z0) / C; if (u < 0 || v < 0 || u > N || v > N) return 0; let m = 99; for (const a of [u - 0.01, u + 0.01]) for (const q of [v - 0.01, v + 0.01]) { const i = floor(a), j = floor(q), d = i >= 0 && j >= 0 && i < N && j < N ? S.D[at(i, j)] : 0; if (m === 99) m = d; else m = m * d <= 0 ? 0 : abs(d) < abs(m) ? d : m; } return m; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; Y0[c] = base(X[i], Z[j]); }
  const setY = (i, j) => { const c = j * nx + i, d = dAt(X[i], Z[j]); Y[c] = Y0[c] + d * 0.8; DG[c] = d < 0 ? min(1, 0.35 - d * 0.28) : min(0.3, d * 0.2); P[c * 3] = X[i]; P[c * 3 + 1] = Y[c]; P[c * 3 + 2] = Z[j]; }, setN = (i, j) => { const c = j * nx + i, a = max(0, i - 1), e = min(nx - 1, i + 1), u = max(0, j - 1), w = min(nz - 1, j + 1), dx = (Y[j * nx + e] - Y[j * nx + a]) / (X[e] - X[a]), dz = (Y[w * nx + i] - Y[u * nx + i]) / (Z[w] - Z[u]), l = hypot(dx, 1, dz); NR[c * 3] = -dx / l; NR[c * 3 + 1] = 1 / l; NR[c * 3 + 2] = -dz / l; };
  const I = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(NR, 3), da = new THREE.BufferAttribute(DG, 1); geo.setAttribute('position', pa); geo.setAttribute('normal', na); geo.setAttribute('aDug', da); geo.setIndex(I);
  const idx = (v, L, a) => { const f = (v - a) / FM; if (f >= 0 && f <= (L[L.length - 1 - O] - a) / FM - 1e-6) return O + floor(f); let i = f < 0 ? O : L.length - 1 - O; if (f < 0) { while (i > 0 && L[i] > v) i--; } else while (i < L.length - 2 && L[i + 1] < v) i++; return min(L.length - 2, i); };
  function ground(x, z) { const i = idx(x, X, -110), j = idx(z, Z, -90), u = min(1, max(0, (x - X[i]) / (X[i + 1] - X[i]))), v = min(1, max(0, (z - Z[j]) / (Z[j + 1] - Z[j]))), a = j * nx + i, y0 = Y[a], y1 = Y[a + 1], y2 = Y[a + nx], y3 = Y[a + nx + 1]; return u + v <= 1 ? y0 + (y1 - y0) * u + (y2 - y0) * v : y3 + (y2 - y3) * (1 - u) + (y1 - y3) * (1 - v); }
  const LS = 5, LN = 120, LX = -300, H = new Float32Array(LN * LN), land = { S: LS, X0: LX, Z0: LX, NX: LN, NZ: LN, H, VOID: -999, ground }, setH = (x0, z0, x1, z1) => { for (let j = max(0, floor((z0 - LX) / LS)); j <= min(LN - 1, floor((z1 - LX) / LS)); j++) for (let i = max(0, floor((x0 - LX) / LS)); i <= min(LN - 1, floor((x1 - LX) / LS)); i++) H[j * LN + i] = ground(LX + (i + 0.5) * LS, LX + (j + 0.5) * LS); };
  function shape(x0 = X[0], z0 = Z[0], x1 = X[nx - 1], z1 = Z[nz - 1]) { const i0 = max(0, idx(x0, X, -110) - 1), i1 = min(nx - 1, idx(x1, X, -110) + 2), j0 = max(0, idx(z0, Z, -90) - 1), j1 = min(nz - 1, idx(z1, Z, -90) + 2); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) setY(i, j); for (let j = max(0, j0 - 1); j <= min(nz - 1, j1 + 1); j++) for (let i = max(0, i0 - 1); i <= min(nx - 1, i1 + 1); i++) setN(i, j); pa.needsUpdate = na.needsUpdate = da.needsUpdate = true; setH(x0 - 6, z0 - 6, x1 + 6, z1 + 6); }
  shape(); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const u = { ...AIR, uWet: { value: 0.6 }, uA: { value: new THREE.Color(TINT[b][0]) }, uB: { value: new THREE.Color(TINT[b][1]) }, uSky: { value: new THREE.Color('#9fcfec') }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uSunC: { value: new THREE.Color('#fff') } };
  const mat = sloped(new THREE.MeshLambertMaterial({ color: '#ffffff' })); mat.defines = { ...(low ? { LITE: 1 } : {}), ...(plain() ? { BARE: 1 } : {}), ...(b === 3 ? { PIER: 1 } : {}) };
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${OLD_V}attribute float aDug; varying float vDug; varying vec3 vP; varying vec3 vN2;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN2 = normal; vDug = aDug;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${OLD_F}varying float vDug; varying vec3 vP; varying vec3 vN2; uniform float uTime, uWet; uniform vec3 uA, uB, uSky, uSun, uSunC; ${NOISE}`).replace('#include <color_fragment>', `
      vec2 q = vP.xz; float a = qn( q * 0.028 ), bb = qn( q * 0.12 + 7.0 ), edge = uWet + ( a - 0.5 ) * 0.9 + ( bb - 0.5 ) * 0.45, wet = smoothstep( edge + 0.45, edge - 0.1, vP.y );
      vec3 c = mix( uB, uA, smoothstep( 0.2, 0.8, a * 0.6 + bb * 0.4 ) );
      #ifndef BARE
      float n1 = qn( q * 0.9 ), dry = 1.0 - wet;
      { float w = q.y * 0.62 + q.x * 0.2 + a * 9.0 + bb * 3.4, k = dry * smoothstep( 0.3, 0.7, qn( q * 0.02 + 5.0 ) ) * ( 1.0 - vDug ); c *= 1.0 + ( sin( w ) * 0.06 + sin( w * 2.0 + 1.0 ) * 0.02 ) * k * qf( vec2( w * 0.4 ) ); }
      c *= 0.95 + 0.1 * n1;
      #ifndef LITE
      { float n2 = qn( q * 4.6 ), f2 = qf( q * 4.6 ), n3 = q21( floor( q * 13.0 ) ), f3 = qf( q * 13.0 ); c *= 1.0 + ( n2 - 0.5 ) * 0.2 * f2 + ( n3 - 0.5 ) * 0.2 * f3; vec2 sp = q * 1.35; float h = q21( floor( sp ) ), sr = length( fract( sp ) - 0.5 - ( vec2( fract( h * 71.0 ), fract( h * 37.0 ) ) - 0.5 ) * 0.6 ); c = mix( c, h > 0.985 ? vec3( 0.95, 0.9, 0.86 ) : vec3( 0.42, 0.34, 0.28 ), step( 0.965, h ) * smoothstep( 0.17, 0.1, sr ) * qf( sp * 2.0 ) * 0.8 ); }
      #endif
      // a line of dried foam where the last wave turned back
      { float l = abs( vP.y - edge - 0.12 - 0.12 * sin( q.x * 0.11 + bb * 6.0 ) ); c = mix( c, vec3( 0.97, 0.95, 0.9 ), smoothstep( 0.05, 0.0, l ) * smoothstep( 0.45, 0.75, n1 ) * 0.5 ); }
      #endif
      c = mix( c, c * vec3( 0.7, 0.63, 0.55 ), max( wet, min( 1.25, vDug * 1.35 ) ) ); { float side = smoothstep( 0.04, 0.3, 1.0 - vN2.y ) * smoothstep( 0.0, 0.12, vDug ); c *= 1.0 - side * ( 0.36 + 0.3 * qn( vec2( q.x * 1.3 + q.y * 1.3, vP.y * 5.0 ) ) ); }
      #ifdef PIER
      { float s = smoothstep( 86.0, 74.0, abs( q.x + 26.0 ) ), sl = smoothstep( 0.42, 0.5, abs( fract( ( q.y + q.x * 0.12 ) / 19.0 ) - 0.5 ) ); c *= 1.0 - s * ( 0.36 - 0.3 * sl ); }
      #endif
      diffuseColor.rgb = c;`).replace('#include <opaque_fragment>', `
      #ifndef BARE
      { vec3 V = normalize( cameraPosition - vP ); float w2 = smoothstep( uWet + 0.15, uWet - 0.5, vP.y ), fr = 0.04 + 0.5 * pow( 1.0 - max( dot( vN2, V ), 0.0 ), 4.0 ); vec3 H = normalize( uSun + V ); outgoingLight = mix( outgoingLight, uSky, fr * w2 ) + uSunC * pow( max( dot( normalize( vN2 + vec3( 0.0, 0.0, ( qn( vP.xz * 1.7 ) - 0.5 ) * 0.12 ) ), H ), 0.0 ), 90.0 ) * w2 * 0.35; }
      #endif
      #include <opaque_fragment>`); };
  const sand = new THREE.Mesh(geo, mat); sand.receiveShadow = true; sand.frustumCulled = false; root.add(sand); junk.push(geo, mat); await step(0.2);

  // ---------------- the water ----------------
  const WX = lines(-100, 100, 5), WZ = lines(-80, 120, 5), wx = WX.length, wz = WZ.length, WP = new Float32Array(wx * wz * 3), WD = new Float32Array(wx * wz).fill(-1), WF = new Float32Array(wx * wz), WI = []; for (let j = 0; j < wz; j++) for (let i = 0; i < wx; i++) { const c = j * wx + i; WP[c * 3] = WX[i]; WP[c * 3 + 1] = -5; WP[c * 3 + 2] = WZ[j]; if (i < wx - 1 && j < wz - 1) WI.push(c, c + wx, c + 1, c + 1, c + wx, c + wx + 1); }
  const wg = new THREE.BufferGeometry(), wp = new THREE.BufferAttribute(WP, 3), wd = new THREE.BufferAttribute(WD, 1), wf = new THREE.BufferAttribute(WF, 1); for (const a of [wp, wd, wf]) a.setUsage(THREE.DynamicDrawUsage); wg.setAttribute('position', wp); wg.setAttribute('aD', wd); wg.setAttribute('aF', wf); wg.setIndex(WI);
  const wu = { uTime: AIR.uTime, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0.3, 0.8, 0.4) }, sunC: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogN: { value: 80 }, fogF: { value: 900 }, lit: { value: 1 }, uRound: { value: b === 4 ? 1 : 0 }, uCalm: { value: still ? 0 : 1 }, uGold: { value: 0 } };
  const wm = new THREE.ShaderMaterial({ uniforms: wu, transparent: true, depthWrite: false, defines: low ? { LITE: 1 } : {}, vertexShader: `attribute float aD, aF; uniform float uTime, uRound, uCalm; varying float vD, vF; varying vec3 p; void main() { p = position; vF = aF; float out1 = uRound > 0.5 ? length( p.xz - vec2( 0.0, 20.0 ) ) : p.z, side = uRound > 0.5 ? atan( p.z - 20.0, p.x ) * 60.0 : p.x; float k = smoothstep( 0.0, 4.0, aD ), sw = sin( out1 * 0.09 + uTime * 0.9 + sin( side * 0.03 ) * 1.6 ) * 0.5 * k + sin( out1 * 0.21 + side * 0.05 + uTime * 1.5 ) * 0.16 * k, br = ( sin( uTime * 0.62 + side * 0.012 ) + 0.4 * sin( uTime * 1.13 + side * 0.031 ) ) * 0.17; sw = ( sw + br ) * uCalm; p.y += aD > -0.9 ? sw : 0.0; vD = aD + br * uCalm; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `varying float vD, vF; varying vec3 p; uniform float uTime, fogN, fogF, lit, uGold; uniform vec3 deep, shal, sky, sun, sunC, fogC; ${NOISE}
      float w( vec2 q ) { return qn( q * 0.13 + vec2( 0.1, 0.22 ) * uTime ) * 0.6 + qn( q * 0.37 - vec2( 0.2, 0.31 ) * uTime + 7.0 ) * 0.3
        #ifndef LITE
        + qn( q * 1.05 + vec2( uTime * 0.5, -uTime * 0.36 ) ) * 0.12
        #endif
        ; }
      void main() { if ( vD < 0.005 ) discard; vec2 q = p.xz; float e = 0.4, a = w( q ), far = distance( p, cameraPosition ), k = 2.2 * smoothstep( 500.0, 20.0, far ); vec3 N = normalize( vec3( ( a - w( q + vec2( e, 0.0 ) ) ) * k, e, ( a - w( q + vec2( 0.0, e ) ) ) * k ) ), V = normalize( cameraPosition - p ); float f = 0.03 + 0.62 * pow( 1.0 - max( dot( N, V ), 0.0 ), 4.0 ), dd = clamp( vD / 6.0, 0.0, 1.0 );
        vec3 c = mix( shal, deep, smoothstep( 0.0, 1.0, dd ) * ( 0.75 + 0.35 * a ) ); c = mix( c, sky, f ); vec3 H = normalize( sun + V ); c += sunC * pow( max( dot( N, H ), 0.0 ), 170.0 ) * 0.8;
        float line = qn( q * 0.6 + uTime * 0.1 ), lace = smoothstep( 0.35, 0.0, abs( qn( q * 0.45 + vec2( 0.0, uTime * 0.12 ) ) - 0.5 ) * 5.0 ) * smoothstep( 1.9, 0.3, vD ), edge = smoothstep( 0.42 + line * 0.35, 0.1, vD ), vein = abs( qn( q * vec2( 0.2, 0.33 ) + vec2( uTime * 0.05, -uTime * 0.5 ) + line * 0.7 ) - 0.5 ) * 2.0, top = clamp( vF * 1.3 - 0.15, 0.0, 1.0 ) * ( smoothstep( 0.5, 0.04, vein ) * 0.72 + smoothstep( 0.72, 0.95, line ) * 0.3 + 0.1 ); float fo = clamp( edge * 0.85 + lace * 0.4 + top, 0.0, 1.0 ); c = mix( c, vec3( 0.96, 0.98, 0.97 ) * lit, fo * 0.92 ); c = mix( c, vec3( 1.0, 0.8, 0.3 ), uGold * 0.5 );
        float al = mix( 0.18, 0.93, smoothstep( 0.0, 0.75, dd ) ) + f * 0.3; al = clamp( max( al, fo * 0.9 ), 0.0, 1.0 ) * smoothstep( 0.005, 0.09, vD ); c = mix( c, fogC, smoothstep( fogN, fogF, far ) ); gl_FragColor = vec4( c, al );
        #include <colorspace_fragment>
      }` });
  const water = new THREE.Mesh(wg, wm); water.renderOrder = 3; water.frustumCulled = false; root.add(water); junk.push(wg, wm);
  const G2 = new Float32Array(wx * wz), WY = new Float32Array(wx * wz).fill(-5), readG = () => { for (let j = 0; j < wz; j++) for (let i = 0; i < wx; i++) G2[j * wx + i] = ground(WX[i], WZ[j]); }; readG(); let wetTop = 0.35, gT = 0;
  function pour(dt, first) {
    const lv = S.level, q = first ? 1 : min(1, dt * 5); if ((gT -= dt) < 0 && redug) { gT = 0.3; redug = false; readG(); }
    for (let j = 0; j < wz; j++) for (let i = 0; i < wx; i++) { const c = j * wx + i, fi = i - O, fj = j - O; let y = lv, f = 0, n = 0; if (fi >= 0 && fj >= 0 && fi <= N && fj <= N) { let s = 0; for (let e = 0; e < 4; e++) { const a = fi - (e & 1), o = fj - (e >> 1); if (a < 0 || o < 0 || a >= N || o >= N) continue; const m = at(a, o), w = S.W[m]; if (w > -90) { n++; s += w + S.E[m] * 0.8; f += S.E[m]; } else if (S.sea[m]) { n++; s += lv; } } y = n ? s / n : G2[c] - 0.5; if (n) f /= n; } else if (S.surge > 0) { const d = b === 4 ? hypot(WX[i], WZ[j] - 20) : WZ[j]; y += S.surge * 0.8 * max(0, 1 - abs(d - 128) / 26); f = S.surge * max(0, 1 - abs(d - 126) / 20) * 0.5; }
      if (!n && fi >= 0 && fj >= 0 && fi <= N && fj <= N) WY[c] = min(WY[c] + (y - WY[c]) * q, max(y, WY[c])); else WY[c] = WY[c] < G2[c] - 0.4 && y > G2[c] ? max(G2[c] - 0.2, WY[c]) + 0 : WY[c] + (y - WY[c]) * q; if (first) WY[c] = y; WP[c * 3 + 1] = WY[c]; WD[c] = WY[c] - G2[c]; WF[c] += (min(1.4, f) - WF[c]) * min(1, dt * 7); }
    wp.needsUpdate = wd.needsUpdate = wf.needsUpdate = true; wetTop = max(lv + 0.3 + S.surge * 0.55, wetTop - dt * 0.03); u.uWet.value += (wetTop - u.uWet.value) * min(1, dt * 2);
  }
  let redug = false; pour(0.1, true); await step(0.35);

  // ---------------- everything that lies around ----------------
  const spots = [], big = (id, x, z, ry = 0, s = 1, o = {}) => { const y = (o.y ?? ground(x, z)) + (o.up || 0); k.at(x, y, z, { ry, s, rx: o.rx || 0, rz: o.rz || 0 }, q => (PROP[id] || MORE[id])(q, ...(o.a || []))); spots.push([id, x, z]); };
  const NAMES = { bucket: 'the bucket', bucketside: 'the blue bucket', spade: 'the green spade', rake: 'the rake', flipflop: 'the flip-flop', parasol: 'the parasol', ball: 'the beach ball', towel: 'the towel', cooler: 'the cooler', sunglasses: 'the sunglasses', can: 'the can', canside: 'the can', cone: 'the ice cream', bottle: 'the bottle', log: 'the driftwood', roots: 'the old roots', rope: 'the rope', net: 'the net', buoy: 'the buoy', rock: 'the rock', weedrock: 'the rock with the weed', truck: 'the truck', boat: 'the toy boat', book: 'the book', cream: 'the sun cream', mold: 'the star mold', post: 'the post', bigshell: 'the big shell', whelk: 'the whelk shell', feather: 'the feather', mussel: 'the mussels', anemone: 'the anemone', ...NAME };
  for (const [id, x, z, , ry, s] of FIXED[b]) big(id, x, z, ry, s, { up: id === 'roots' ? -1 : 0, a: id === 'post' ? [260, ry] : id.endsWith('rock') ? [16, round(x + 99) % 4] : [] });
  if (b === 0) {
    big('bucket', -84, -52, 0.4); big('spade', -66, -63, 0.7, 1, { rz: 0.2, up: -5 }); big('towel', 118, -86, 0.35, 1, { up: 0.6, y: 0.4 + ground(118, -86), a: ['#4b97c9', '#f7f0e0', 84, 150] }); big('parasol', 158, -118, 0, 1, { rz: 0.1 }); big('flipflop', 84, -58, 0.8, 1, { up: 0.2 }); big('flipflop', 101, -40, 1.5, 1, { up: 0.2 }); big('ball', -118, 26, 0.6, 1, { rx: 0.5, up: -1 }); big('can', 92, 12, 0, 1, { rz: 0.18, up: -1.4 }); big('bigshell', -91, 48, 0.4, 1, { a: [1] }); big('cooler', 132, -150, -0.5); big('mold', -58, -72, 0.9, 1, { a: [0] }); big('feather', 60, -68, 2.2); big('cream', 128, -44, 1.0); big('lolly', -96, -12, 0.4); big('cone', 106, 46, -0.8);
  } else if (b === 1) {
    big('log', -96, -42, 0.9, 1.5, { up: -1 }); big('log', 88, 30, -1.2, 1, { up: -1 }); big('log', 10, -84, 0.16, 1.7, { up: -1.5 }); big('rope', 78, -62, 0.7); big('net', -104, 24, 0.4, 1.3); big('buoy', 104, 6, 0, 1, { rx: 0.7, up: 3, a: ['#ef8a3c'] }); big('bottle', 82, 58, 0.6); big('roots', -120, 60, 1.2, 1.4, { up: -2 }); big('whelk', -84, 80, 1.5, 1, { up: -1 }); big('boat', -52, 92, 2.6, 1.2, { up: 0.6 }); big('mussel', 100, -34, 0.6); big('log', 150, -60, 0.6, 2.4, { up: -2 }); big('buoy', 88, 150, 0, 1.2, { y: -9 }); big('buoy', -40, 210, 0, 1.2, { y: -9, a: ['#f5b93e'] });
  } else if (b === 2) {
    for (const [x, z, s, i] of [[-112, -30, 22, 0], [-124, 40, 30, 1], [112, 40, 24, 3], [126, -30, 34, 2], [104, 96, 18, 1], [-96, 96, 20, 3], [-30, -100, 24, 2], [58, -104, 30, 1], [150, 70, 44, 0], [-160, -10, 50, 2], [-20, 150, 26, 1], [40, 178, 34, 3], [-90, 170, 30, 0], [190, -60, 60, 1], [-190, 90, 60, 3]]) big(i % 2 ? 'weedrock' : 'rock', x, z, s, 1, { up: -s * 0.12, a: [s, i] }); for (const [px, pz, pr] of POOLS) for (let q = 0; q < 7; q++) { const a = q * 0.9 + px, d = pr + 1.4 + (q % 3); big(q % 3 === 1 ? 'mussel' : 'rock', px + sin(a) * d, pz + cos(a) * d, a, q % 3 === 1 ? 0.6 : 1, { up: -0.7, a: [2.4 + (q % 3), q % 4] }); if (q < 4) big('anemone', px + sin(a * 2.1) * pr * 0.5, pz + cos(a * 2.1) * pr * 0.5, a, 0.8, { a: [['#d9607a', '#5fae8a', '#e8a04a', '#a56ac4'][q]] }); } big('net', 88, -62, 0.9, 1.2); big('bigshell', -86, -56, 1.2, 1, { a: [3] });
  } else if (b === 3) {
    for (const s of [-1, 1]) for (const z of [-110, 120, 196, 272]) big('post', s * 62, z, z, 1, { a: [262, z % 5], y: max(-9, ground(s * 62, z)) }); const T = 247; for (let z = -190; z < 420; z += 19) k.box((z * 7 % 3), T, z, 158, 4.4, 16.6, ['#8a6b4c', '#7c5e42', '#94754f'][abs(round(z / 19)) % 3], { of: 'wood', two: '#5b4632', cut: 0.5, solid: false }); for (const s of [-1, 1]) { k.box(s * 62, T - 13, 115, 9, 13, 620, '#6b5240', { of: 'wood', cut: 0.4, solid: false }); k.box(s * 77, T + 26, 115, 3, 3, 620, '#f3ead8', { cut: 0.3, solid: false }); for (let z = -180; z < 420; z += 38) k.cyl(s * 77, T, z, 1.6, 28, '#f3ead8', { solid: false }); } for (const z of [-110, -32, 44, 120, 196]) { for (const s of [-1, 1]) k.tube([[s * 62, 90, z], [-s * 62, T - 14, z]], 3.4, '#6b5240', { of: 'wood', n: 6 }); k.box(0, T - 20, z, 140, 9, 9, '#6b5240', { of: 'wood', solid: false }); }
    big('can', -88, -44, 0, 1, { rz: 0.2, up: -1, a: ['#2f7f5a'] }); big('canside', 90, 20, 0.7); big('cone', 34, -70, 0.6, 1, { a: [] }); big('sunglasses', -40, -72, 0.5, 1, { up: 0.3 }); big('book', 92, -56, 0.8); big('rope', -96, 34, 1.2); big('bottle', 100, 70, 2.2, 1, { a: ['#a9763f'] }); big('feather', -84, 8, 0.9); big('feather', 20, -58, 2.4, 0.7); big('truck', -100, -66, 0.9); big('lolly', 78, -12, 1.4); big('flipflop', 118, -30, 2.0, 1, { up: 0.2, a: ['#e8607a', '#f7f1e3'] });
  } else {
    big('whelk', -52, -34, 0.8, 1.3, { up: -1 }); big('bigshell', 56, -30, 2.1, 1.3, { a: [2], up: -0.6 }); big('bottle', 62, 52, 0.4); big('log', -58, 62, 0.7, 0.8, { up: -0.6 }); big('mold', 38, 70, 0.3, 1, { a: [1] }); big('buoy', 130, 60, 0, 1.4, { y: -9, a: ['#4b97c9'] }); big('buoy', -140, -30, 0, 1.4, { y: -9 }); for (const [x, z, s, i] of [[-130, 110, 26, 1], [140, -60, 30, 0], [20, 190, 34, 3], [-60, -130, 30, 2]]) big(i % 2 ? 'weedrock' : 'rock', x, z, i, 1, { y: -s * 0.55, a: [s, i] });
  }
  for (const [id, x, z, ry, up] of LIE[b]) if (ground(x, z) > .8) big(id, x, z, ry, 1, { up: (up || 0) + (id === 'kite' ? .4 : -.2) });
  // the line the tide has left: weed and shells
  for (let q = 0; q < (low ? 8 : 16); q++) { const x = -96 + q * (low ? 25 : 12.6) + r() * 7; let z = 100; if (b === 4) { const a = q / 16 * 6.28; let d = 90; while (d > 30 && ground(sin(a) * d * 1.1, 20 + cos(a) * d) < 0.9) d -= 1; k.at(sin(a) * d * 1.1, ground(sin(a) * d * 1.1, 20 + cos(a) * d) - 0.1, 20 + cos(a) * d, { ry: r() * 6, s: 0.35 + r() * 0.3 }, e => PROP.weed(e, q)); continue; } while (z > -40 && ground(x, z) < 0.75 + r() * 0.3) z -= 1; k.at(x, ground(x, z) - 0.1, z, { ry: r() * 6, s: 0.35 + r() * 0.35 }, e => PROP.weed(e, q)); }
  await step(0.6);
  // grass on the dunes, moving in the wind; gulls and boats far out
  const grass = [], G1 = [0, 1, 2].map(i => { const p = new Pool(root, rigged(k, [{ mode: 5, axis: [1, 0, 0.4], amp: 0.02, make: q => PROP.grass(q, i) }]), 60, true); p.mesh.castShadow = !low; pools.push(p); return p; });
  if (b !== 4) for (let q = 0; q < (low ? 40 : 110); q++) { const x = (r() - 0.5) * 420, z = -78 - r() * r() * 150 - abs(x) * 0.02, y = ground(x, z); if (y < 7 || (b === 1 && abs(x - creek(z)) < 20) || spots.some(s => hypot(s[1] - x, s[2] - z) < (s[0] === 'towel' ? 95 : s[0] === 'deckchair' ? 52 : s[0] === 'kite' ? 48 : ['cooler', 'basket', 'bag', 'hat', 'racket', 'fins'].includes(s[0]) ? 38 : 24))) continue; grass.push([q % 3, x, y - 1, z, r() * 6, 0.55 + r() * 0.6]); }
  const gulls = b === 2 ? 3 : 5, GP = new Pool(root, rigged(k, FOE.gull(k)), gulls, true), boats = []; pools.push(GP); GP.mesh.castShadow = false;
  const sail = (x, z, s, v, id = 'sailboat', a = []) => { const m = k.moving(q => PROP[id](q, ...a)); m.removeFromParent(); m.position.set(x, -4, z); m.scale.setScalar(s); m.frustumCulled = true; root.add(m); boats.push({ m, v, x }); }; if (b !== 2) sail(-220, 520, 1.5, 3); if (b !== 3) sail(260, 610, 1.3, -2.2, 'sailboat', ['#f5d9b0']); if (b === 0 || b === 2) { sail(-420, 560, 1.1, 0, 'lighthouse'); boats[boats.length - 1].m.position.y = -14; }
  await step(0.75);
  // ---------------- marks in the sand ----------------
  const PM = low ? 40 : 160, mg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); mg.setIndex(sq.index); mg.setAttribute('position', sq.attributes.position); const m1 = new THREE.InstancedBufferAttribute(new Float32Array(PM * 4), 4), m2 = new THREE.InstancedBufferAttribute(new Float32Array(PM * 3), 3); mg.setAttribute('a1', m1); mg.setAttribute('a2', m2); mg.instanceCount = 0;
  const mm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec4 a1; attribute vec3 a2; varying vec2 q; varying float f; void main() { q = position.xy * 2.0; f = a2.z; float c = cos( a1.w ), s = sin( a1.w ); vec2 v = position.xy * a2.xy; vec4 w = viewMatrix * vec4( a1.x + v.x * c + v.y * s, a1.y + 0.06, a1.z - v.x * s + v.y * c, 1.0 ); w.z += 0.05; gl_Position = projectionMatrix * w; }', fragmentShader: 'varying vec2 q; varying float f; void main() { float r = length( q ); gl_FragColor = vec4( 0.36, 0.25, 0.13, smoothstep( 1.0, 0.35, r ) * f * 0.42 ); }' }), marks = new THREE.Mesh(mg, mm); marks.frustumCulled = false; marks.renderOrder = 1; root.add(marks); junk.push(mg, mm, sq); let mi = 0, fT = 0;
  function print(x, z, ry, w = 0.75, l = 1.15) { const y = ground(x, z); if (y < S.level + 0.1) return; const i = mi++ % PM; m1.array.set([x, y, z, ry], i * 4); m2.array.set([w, l, 1], i * 3); mg.instanceCount = min(PM, mi); m1.needsUpdate = m2.needsUpdate = true; }
  // ---------------- light ----------------
  const L = LIGHT[b], T = {}, cA = new THREE.Color(), cB = new THREE.Color(), mixT = (A, B, f) => { for (const n in A) { const p = A[n], q = B[n]; if (typeof p === 'string') (T[n] ||= new THREE.Color()).copy(cA.set(p)).lerp(cB.set(q), f); else if (Array.isArray(p)) T[n] = p.map((v, i) => v + (q[i] - v) * f); else T[n] = p + (q - p) * f; } };
  function light(sky, night) {   // night: 0 is noon, 1 sunset, 2 night
    if (night < 1) mixT(L[0], L[1], smooth(0, 1, night)); else mixT(L[1], L[2], smooth(1, 2, night)); const mo = max(0, night - 1.3) / 0.7; sky.set({ top: T.top, mid: T.mid, low: T.low, sun: T.sunAt, sunColor: T.sun, sunSize: b === 4 && night > 1 ? 1 : 1.5, moon: mo, stars: T.stars, aurora: 0, clouds: T.clouds, cloudColor: T.cloudC });
    g.scene.fog.color.copy(T.fog); g.scene.fog.near = low ? 160 : 240; g.scene.fog.far = 900; g.hemi.color.copy(T.hemi); g.hemi.groundColor.copy(T.earth); g.hemi.intensity = T.hi * (b === 3 ? 0.94 : 1); g.sun.color.copy(T.sun); g.sun.intensity = T.si * (b === 3 ? 0.88 : 1); g.sunAt.set(...T.sunAt).normalize(); u.uSky.value.copy(T.mid); u.uSun.value.copy(g.sunAt); u.uSunC.value.copy(T.sun); wu.deep.value.copy(T.deep); wu.shal.value.copy(T.shal); wu.sky.value.copy(T.mid); wu.sun.value.copy(g.sunAt); wu.sunC.value.copy(T.sun); wu.fogC.value.copy(T.fog); wu.fogN.value = g.scene.fog.near; wu.fogF.value = g.scene.fog.far; wu.lit.value = T.lit;
  }
  let gt = 0;
  return {
    root, land, ground, spots, NAMES, wu,
    dug(c) { const x = cx(c % N), z = cz(floor(c / N)); shape(x - 7, z - 7, x + 7, z + 7); redug = true; }, all() { shape(-104, -84, 104, 124); redug = true; pour(1, true); }, print, light,
    // the surface of the water at a point, or -99
    wet(x, z) { const i = floor((x - X0) / C), j = floor((z - Z0) / C); return i >= 0 && j >= 0 && i < N && j < N ? S.W[at(i, j)] : S.level; },
    tick(dt, t, cam) {
      if (!still || S.run) pour(dt); if ((gt -= dt) < 0) { gt = low ? 0.1 : 0; for (const p of G1) p.begin(); for (const [i, x, y, z, ry, s] of grass) G1[i].put(x, y, z, ry, s, still ? 0 : t * 2.6 + x * 0.05 + z * 0.03); for (const p of G1) p.end(); }
      GP.begin(); for (let i = 0; i < gulls; i++) { const a = (still ? 0 : t) * (0.05 + i * 0.007) + i * 2.1, R = 130 + i * 34, x = sin(a) * R + (i - 2) * 30, z = 90 + cos(a) * R * 0.8; GP.put(x, 105 + i * 14 + sin(t * 0.4 + i) * 6, z, a + PI / 2, 2.6, still ? 0 : (sin(t * 0.7 + i) > 0.2 ? t * 7 : 0.4) + i, 0, 0, 0, 0, 1, 0.22); } GP.end();
      for (const q of boats) if (q.v && !still) { q.m.position.x = q.x + ((t * q.v) % 900) - 0; if (q.v < 0) q.m.rotation.y = PI; q.m.rotation.z = sin(t * 0.7 + q.x) * 0.04; }
      if ((fT -= dt) < 0) { fT = 0.25; for (let i = 0; i < min(PM, mi); i++) { const y = m1.array[i * 4 + 1]; m2.array[i * 3 + 2] *= y < S.level + 0.25 ? 0.6 : 0.994; } m2.needsUpdate = true; } void cam;
    },
    dispose() { root.removeFromParent(); for (const p of pools) p.dispose(); for (const q of boats) q.m.geometry.dispose(); for (const j of junk) j.dispose(); },
  };
}
