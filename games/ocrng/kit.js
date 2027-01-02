// Overcontrol RNG: the building kit. Everything that stands still on the map is made with it: blocks, slabs with cut
// corners, beams, limbs and loose triangles, each with its own colour. finish() merges it all into one mesh per 80 studs
// of map (a few dozen draw calls), and works out two things once instead of every frame:
//   - how much sky every corner can see (darker under trees, in corners and in caves);
//   - the light of every lamp, fire and window, which the shader turns up at night.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLow } from './card.js';
import { glowTex } from './avatar.js';
import { Solids } from './solids.js';

export function rng(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// smooth value noise, about 0 to 1
const hash = (i, j, s) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b;
}
export const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const seen = new Map();
export function rgb(c) {   // '#rrggbb' to [r, g, b], 0 to 255
  if (typeof c !== 'string') return c;
  let v = seen.get(c); if (!v) { const n = parseInt(c.slice(1), 16); seen.set(c, (v = [n >> 16 & 255, n >> 8 & 255, n & 255])); } return v;
}
export function blend(a, b, k) { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
export function shade(c, k) { c = rgb(c); return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)]; }

// ---------------- geometry that grows ----------------
class Buf {
  constructor() {
    this.nv = 0; this.ni = 0; this.cap = 512; this.icap = 1024;
    this.p = new Float32Array(this.cap * 3); this.n = new Int8Array(this.cap * 4); this.u = new Float32Array(this.cap * 2);
    this.c = new Uint8Array(this.cap * 4); this.f = new Uint8Array(this.cap * 4); this.l = new Uint8Array(this.cap * 4); this.i = new Uint32Array(this.icap);
  }
  vert(x, y, z, nx, ny, nz, u, v, c, k, sway, emit, night) {
    if (this.nv === this.cap) { this.cap *= 2; for (const [a, m] of [['p', 3], ['n', 4], ['u', 2], ['c', 4], ['f', 4], ['l', 4]]) { const o = this[a], w = new o.constructor(this.cap * m); w.set(o); this[a] = w; } }
    const i = this.nv++, i3 = i * 3, i4 = i * 4, i2 = i * 2;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.n[i4] = nx * 127; this.n[i4 + 1] = ny * 127; this.n[i4 + 2] = nz * 127;
    this.u[i2] = u; this.u[i2 + 1] = v;
    this.c[i4] = Math.min(255, c[0] * k); this.c[i4 + 1] = Math.min(255, c[1] * k); this.c[i4 + 2] = Math.min(255, c[2] * k); this.c[i4 + 3] = 255;
    this.f[i4] = sway * 255; this.f[i4 + 1] = emit * 255; this.f[i4 + 2] = night * 255; this.f[i4 + 3] = 255;
    return i;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.icap) { this.icap *= 2; const w = new Uint32Array(this.icap); w.set(this.i); this.i = w; }
    this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c;
  }
}

// Two surfaces in the same place flicker. settle() finds every flat face that lies in (or hardly over) a face of another part and
// puts it a hair higher, the bigger face always under the smaller one. bags: what was built, with .marks (where each part
// begins). step: how far apart. least: strips narrower than this don't count (the tiles of the ground lie over each other by 0.024). Stops at every yield, so that a place can be made while a game runs.
// (Only what really lies over each other: two pieces of a tent's cloth that are sewn together stay where they are.)
function over(p, q, least) {   // do two flat faces lie over each other by more than `least` in every direction?
  const { g, h } = p, A = p.b.p, B = q.b.p, S = p.t, T = q.t;
  for (let i = 0; i < S.length; i += 3) tris: for (let j = 0; j < T.length; j += 3) {
    for (let k = 0; k < 6; k++) {   // along the normal of each of their six edges
      const F = k < 3 ? A : B, U = k < 3 ? S : T, a = (k < 3 ? i : j) + k % 3, b = (k < 3 ? i : j) + (k + 1) % 3; let x = F[U[a] + h] - F[U[b] + h], y = F[U[b] + g] - F[U[a] + g]; const l = Math.hypot(x, y); if (l < 1e-6) continue; x /= l; y /= l;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let e = 0; e < 3; e++) { const s = A[S[i + e] + g] * x + A[S[i + e] + h] * y, t = B[T[j + e] + g] * x + B[T[j + e] + h] * y; if (s < a0) a0 = s; if (s > a1) a1 = s; if (t < b0) b0 = t; if (t > b1) b1 = t; }
      if (Math.min(a1, b1) - Math.max(a0, b0) < least) continue tris;
    }
    return true;
  }
  return false;
}
export function* settle(bags, step = 0.01, least = 0.004) {
  const ways = new Map(); let done = 0;
  for (const b of bags) {
    const { p: P, n: N, i: I, ni, marks: K } = b; if (!K || !ni) continue; let m = 0, last = [];
    for (let t = 0; t < ni; t += 3) {
      if (++done > 12000) { done = 0; yield; } const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], k = m; while (m + 1 < K.length && K[m + 1] <= i0) m++; if (k !== m) last = [];
      const a = i0 * 3, c = i1 * 3, e = i2 * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[e] - P[a], vy = P[e + 1] - P[a + 1], vz = P[e + 2] - P[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 0.005) continue; x /= l; y /= l; z /= l; let same = 0, off = false; for (const v of [i0, i1, i2]) { const A = N[v * 4], B = N[v * 4 + 1], C = N[v * 4 + 2], q = (x * A + y * B + z * C) / (Math.hypot(A, B, C) || 1); if (q > 0.998) same++; else if (q < 0.7) off = true; } if (off || !same) continue;   // (round things are left out)
      const d = 0, px = P[a], py = P[a + 1], pz = P[a + 2], ax = Math.abs(x) > 0.6 ? 0 : Math.abs(y) > 0.6 ? 1 : 2, g = ax === 0 ? 1 : 0, h = ax === 2 ? 1 : 2; let f = null; for (const q of last) if (Math.abs(x * (px - q.px) + y * (py - q.py) + z * (pz - q.pz)) < 0.002 && q.x * x + q.y * y + q.z * z > 0.9999) { f = q; break; }
      if (!f) { f = { b, m, x, y, z, px, py, pz, g, h, t: [], big: l, d, g0: 1e9, g1: -1e9, h0: 1e9, h1: -1e9, s: 0, up: d }; last.push(f); const way = (Math.round(x * 100) * 211 + Math.round(y * 100)) * 211 + Math.round(z * 100), L = ways.get(way); if (L) L.push(f); else ways.set(way, [f]); }
      for (const v of [a, c, e]) { const q = P[v + g], r = P[v + h]; if (q < f.g0) f.g0 = q; if (q > f.g1) f.g1 = q; if (r < f.h0) f.h0 = r; if (r > f.h1) f.h1 = r; } f.t.push(a, c, e); f.s += l; if (l > f.big) { f.big = l; f.x = x; f.y = y; f.z = z; f.px = px; f.py = py; f.pz = pz; }
    }
  }
  for (const L of ways.values()) {
    if (L.length < 2) continue;
    // (one direction for all that look the same way: far from the middle the smallest difference in it would tear a plane apart)
    L.sort((a, b) => b.big - a.big); const same = []; for (const f of L) { let r = null; for (const q of same) if (f.x * q.x + f.y * q.y + f.z * q.z > 0.9999998) { r = q; break; } if (r) { f.x = r.x; f.y = r.y; f.z = r.z; } else same.push(f); f.d = f.up = f.x * f.px + f.y * f.py + f.z * f.pz; }
    L.sort((a, b) => (Math.abs(a.d - b.d) < 0.002 ? b.s - a.s : a.d - b.d)); let from = 0;
    for (let i = 1; i < L.length; i++) {
      const f = L[i]; while (from < i && L[from].d < f.d - step * 9) from++;
      for (let j = from; j < i; j++) { const q = L[j]; if (q.up + step > f.up && q.g1 > f.g0 + least && q.g0 < f.g1 - least && q.h1 > f.h0 + least && q.h0 < f.h1 - least && (q.b !== f.b || q.m !== f.m)) { done += 20; if (over(f, q, least)) f.up = q.up + step; } }
      if ((done += i - from) > 60000) { done = 0; yield; }
    }
    for (const f of L) { const o = Math.min(f.up - f.d, step * 9); if (o <= 0) continue; const { b, x, y, z, px, py, pz } = f, P = b.p, e = f.m + 1 < b.marks.length ? b.marks[f.m + 1] : b.nv; for (let v = b.marks[f.m] * 3; v < e * 3; v += 3) if (Math.abs(x * (P[v] - px) + y * (P[v + 1] - py) + z * (P[v + 2] - pz)) < 0.003) { P[v] += x * o; P[v + 1] += y * o; P[v + 2] += z * o; } }
  }
}

// ---------------- what is where, in blocks of 2 studs (only for working out shade) ----------------
const OX = -352, OY = -28, OZ = -352, NX = 352, NY = 128, NZ = 336;
class Occ {
  constructor() { this.a = new Uint8Array(NX * NY * NZ); }
  hit(x, y, z) { const i = (x - OX) >> 1, j = (y - OY) >> 1, k = (z - OZ) >> 1; return i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ ? this.a[(k * NX + i) * NY + j] : 0; }
  column(x0, z0, x1, z1, top) {
    const j1 = Math.min(NY, Math.floor((top - OY) / 2)); if (j1 <= 0) return;
    for (let i = Math.max(0, (x0 - OX) >> 1); i < Math.min(NX, (x1 - OX) >> 1); i++) for (let k = Math.max(0, (z0 - OZ) >> 1); k < Math.min(NZ, (z1 - OZ) >> 1); k++) this.a.fill(1, (k * NX + i) * NY, (k * NX + i) * NY + j1);
  }
  box(cx, cy, cz, hx, hy, hz, m) {
    const e = 0.3, ex = m ? Math.abs(m[0]) * hx + Math.abs(m[1]) * hy + Math.abs(m[2]) * hz : hx, ey = m ? Math.abs(m[3]) * hx + Math.abs(m[4]) * hy + Math.abs(m[5]) * hz : hy, ez = m ? Math.abs(m[6]) * hx + Math.abs(m[7]) * hy + Math.abs(m[8]) * hz : hz;
    const i0 = Math.max(0, Math.floor((cx - ex - OX) / 2)), i1 = Math.min(NX - 1, Math.floor((cx + ex - OX) / 2)), j0 = Math.max(0, Math.floor((cy - ey - OY) / 2)), j1 = Math.min(NY - 1, Math.floor((cy + ey - OY) / 2)), k0 = Math.max(0, Math.floor((cz - ez - OZ) / 2)), k1 = Math.min(NZ - 1, Math.floor((cz + ez - OZ) / 2));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const dx = OX + i * 2 + 1 - cx, dz = OZ + k * 2 + 1 - cz, at = (k * NX + i) * NY;
      for (let j = j0; j <= j1; j++) {
        const dy = OY + j * 2 + 1 - cy;
        if (m ? Math.abs(dx * m[0] + dy * m[3] + dz * m[6]) <= hx + e && Math.abs(dx * m[1] + dy * m[4] + dz * m[7]) <= hy + e && Math.abs(dx * m[2] + dy * m[5] + dz * m[8]) <= hz + e
          : Math.abs(dx) <= hx + e && Math.abs(dy) <= hy + e && Math.abs(dz) <= hz + e) this.a[at + j] = 1;
      }
    }
  }
}

// turn around y, then x, then z, as a 3 by 3 (rows)
function turn(rx, ry, rz) {
  if (!rx && !ry && !rz) return null;
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [c * e + d * b * f, d * b * e - c * f, d * a, a * f, a * e, -b, c * b * f - d * e, d * f + c * b * e, c * a];
}

const EIGHTH = turn(0, Math.PI / 4, 0);

// ---------------- the material ----------------
// One material for the whole map: a block's own colour, studs where wanted, soft shade, lamp light at night, swaying
// leaves, and snow or sand settling on whatever faces up.
let studTexture = null;
function studTex() {
  if (studTexture) return studTexture;
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  const soft = g.createRadialGradient(34.5, 35, 14, 34.5, 35, 21); [[0, 0.3], [0.25, 0.27], [0.5, 0.15], [0.75, 0.03], [1, 0]].forEach(([k, a]) => soft.addColorStop(k, `rgba(0,0,0,${a})`)); g.fillStyle = soft; g.fillRect(12, 12, 46, 46);   // (not with the canvas's own blur: Safari has none)
  const r = g.createLinearGradient(18, 18, 46, 46); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#e9e9e9');
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 16, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 1.2; g.beginPath(); g.arc(32, 32, 15.6, -0.6, 2.2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (studTexture = t);
}
export const U = { uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 }, uTop: { value: new THREE.Color('#ffffff') }, uTopAmt: { value: 0 }, uLeaf: { value: new THREE.Color('#000000') }, uFar: { value: 170 } };
// The engine's own soft shadows read the shadow picture 17 or more times for every pixel. This reads it 9 times, which is
// enough for an edge without teeth, and not at all where a face looks away from the sun (that is dark anyway).
const FAST_SHADOW = `
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias;
  vec2 q = abs( shadowCoord.xy - 0.5 );
  if ( q.x > 0.499 || q.y > 0.499 || shadowCoord.z > 1.0 ) return 1.0;
#if NUM_DIR_LIGHTS > 0 && ! defined( FLAT_SHADED ) && ! defined( DOUBLE_SIDED )
  if ( dot( vNormal, directionalLights[ 0 ].direction ) <= 0.0 ) return 1.0;
#endif
  vec2 uv = shadowCoord.xy * shadowMapSize, f = fract( uv ), a = 1.0 - f, t = 1.0 / shadowMapSize; uv = ( floor( uv ) + 0.5 ) * t; float z = shadowCoord.z;
  float s = 0.25 * ( a.y * ( a.x * texture2DCompare( shadowMap, uv - t, z ) + texture2DCompare( shadowMap, uv - vec2( 0.0, t.y ), z ) + f.x * texture2DCompare( shadowMap, uv + vec2( t.x, - t.y ), z ) )
    + a.x * texture2DCompare( shadowMap, uv - vec2( t.x, 0.0 ), z ) + texture2DCompare( shadowMap, uv, z ) + f.x * texture2DCompare( shadowMap, uv + vec2( t.x, 0.0 ), z )
    + f.y * ( a.x * texture2DCompare( shadowMap, uv + vec2( - t.x, t.y ), z ) + texture2DCompare( shadowMap, uv + vec2( 0.0, t.y ), z ) + f.x * texture2DCompare( shadowMap, uv + t, z ) ) );
  return mix( s, 1.0, smoothstep( 0.30, 0.499, max( q.x, q.y ) ) );
}`;
export function fastShadow(shader) {
  if (shader.fragmentShader.includes('#include <shadowmap_pars_fragment>')) shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', 'float getShadowSoft(') + '\n#ifdef USE_SHADOWMAP\n#if NUM_DIR_LIGHT_SHADOWS > 0\n' + FAST_SHADOW + '\n#endif\n#endif\n');
}
function mapMaterial(leaf, far, small) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: studTex() });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 fx; attribute vec4 lit; varying vec4 vFx; varying vec4 vLit; varying float vUp;
uniform float uTime; uniform float uWind;`)
      .replace('#include <color_vertex>', `vColor = vec4( color.rgb * ( color.rgb * ( color.rgb * 0.305306011 + 0.682171111 ) + 0.012522878 ), 1.0 );
vFx = fx; vLit = lit; vUp = normal.y;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
if ( fx.x > 0.0 ) { float ph = position.x * 0.045 + position.z * 0.06, a = fx.x * uWind;
  transformed.x += ( sin( uTime * 0.9 + ph ) + 0.35 * sin( uTime * 2.3 + ph * 3.1 ) ) * a; transformed.z += cos( uTime * 0.7 + ph * 1.3 ) * a * 0.7; transformed.y += sin( uTime * 1.3 + ph * 2.0 ) * a * 0.3; }`);
    fastShadow(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vFx; varying vec4 vLit; varying float vUp; uniform float uNight; uniform vec3 uTop; uniform float uTopAmt; uniform vec3 uLeaf; uniform float uFar;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb;
float top = uTopAmt * smoothstep( 0.55, 0.85, vUp ) * smoothstep( 0.25, 0.6, vFx.w ); diffuseColor.rgb = mix( diffuseColor.rgb, uTop, top );
vec3 lamp = diffuseColor.rgb * vLit.rgb * 2.4 * mix( uNight, 1.0, vLit.a ) * ( 1.0 - 0.4 * top ); lamp /= 1.0 + 1.6 * max( 0.0, max( lamp.r, max( lamp.g, lamp.b ) ) - 0.22 );`)   // (the light of the lamps: pale stone and snow stay below white)
      .replace('#include <aomap_fragment>', leaf ? `float ao = mix( 0.42, 1.0, vFx.w );
reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix( 0.6, 1.0, vFx.w );
totalEmissiveRadiance += diffuseColor.rgb * uLeaf * vFx.w + lamp;` : `float ao = vFx.w * vFx.w;
reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix( 0.35, 1.0, vFx.w );
totalEmissiveRadiance += diffuseColor.rgb * ( vFx.y * 1.6 + vFx.z * 2.2 * uNight ) + lamp;`);
    // leaves right in front of the camera thin out, so a tree never hides you
    // (only on the pieces near it: throwing pixels away costs time everywhere else)
    if (leaf && !far) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `float near = smoothstep( 7.0, 17.0, vViewPosition.z );
if ( near < 1.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) > near ) discard;
#include <map_fragment>`);
    // grass, flowers and small stones thin out before they are switched off, so no patch of them pops up in front of you
    if (small) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `float gone = smoothstep( uFar - 45.0, uFar - 10.0, length( vViewPosition ) );
if ( gone > 0.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) < gone ) discard;
#include <map_fragment>`);
  };
  m.customProgramCacheKey = () => 'ocmap' + (leaf ? far ? 'far' : 'leaf' : small ? 'small' : '');
  return m;
}

// ---------------- the kit ----------------
const FACES = [   // normal, across, up: +y, +x, -x, +z, -z, -y
  [[0, 1, 0], [1, 0, 0], [0, 0, -1], 0, 2, 1], [[1, 0, 0], [0, 0, -1], [0, 1, 0], 2, 1, 0], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 2, 1, 0],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 0, 1, 2], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0, 1, 2], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0, 2, 1]];
const CHUNK = 80;
export const SIGHT = 400;   // how far Very low draws the land
export class Kit {
  // root: where everything goes. away: where the rooms go that aren't on the island, isle(p): is p on the island, and
  // shows(c): is the island there to see from c?
  constructor(root, quality = 'medium', away = root, isle = () => true, shows = isle) {
    this.root = root; this.away = away; this.isle = isle; this.shows = shows; this.quality = quality; this.low = isLow(quality);
    this.bufs = new Map(); this.solids = new Solids(); this.lamps = []; this.anim = []; this.occ = new Occ(); this.r = rng(12345); this.halos = new Map();   // (halos: for each group of things its glows)
    this.mats = { base: mapMaterial(false), leaf: mapMaterial(true), detail: mapMaterial(false, false, !this.low) };
  }
  buf(layer, x, z) { const k = `${layer}|${Math.floor(x / CHUNK)}|${Math.floor(z / CHUNK)}`; let b = this.bufs.get(k); if (!b) this.bufs.set(k, (b = new Buf())); if (!b.marks) b.marks = [b.nv]; else if (b.marks[b.marks.length - 1] !== b.nv) b.marks.push(b.nv); return b; }
  // A block. (x, z) is its middle and y its bottom. o: ry, rx, rz (turns), top (colour of the top), studs ('top', 'all'
  // or 'none'), j (how much its colour varies), grad (how dark the foot of its sides is, 0 to 1), sway, emit (glows
  // always), night (glows at night), layer ('base', 'leaf' or 'detail'), solid (false: walk through it), cam (false: the
  // camera ignores it), shade (false: throws no soft shade), bottom (false: its underside is never seen).
  box(x, y, z, w, h, d, color, o = {}) {
    const m = turn(o.rx || 0, o.ry || 0, o.rz || 0), b = this.buf(o.layer || 'base', x, z), hs = [w / 2, h / 2, d / 2], cy = y + h / 2;
    const k = 1 + (this.r() - 0.5) * 2 * (o.j ?? 0.045), side = rgb(color), top = rgb(o.top || color), studs = o.studs || 'top', grad = o.grad ?? 1;
    const seg = o.seg || 18, sway = o.sway || 0, emit = o.emit || 0, night = o.night || 0;
    for (let f = 0; f < 6; f++) {
      if (f === 5 && (o.bottom === false || (!m && y <= 0.05 && o.bottom !== true))) continue;
      const [N, A, V, ai, vi, ni] = FACES[f], ha = hs[ai], hv = hs[vi], hn = hs[ni], c = f === 0 ? top : side, on = studs === 'all' || (studs === 'top' && f === 0);
      const nx = m ? m[0] * N[0] + m[1] * N[1] + m[2] * N[2] : N[0], ny = m ? m[3] * N[0] + m[4] * N[1] + m[5] * N[2] : N[1], nz = m ? m[6] * N[0] + m[7] * N[1] + m[8] * N[2] : N[2];
      const sa = Math.max(1, Math.ceil(ha * 2 / seg)), sv = Math.max(1, Math.ceil(hv * 2 / seg)), first = b.nv, fk = f === 5 ? 0.72 : 1;
      for (let j = 0; j <= sv; j++) for (let i = 0; i <= sa; i++) {
        const a = (i / sa * 2 - 1) * ha, v = (j / sv * 2 - 1) * hv;
        const lx = N[0] * hn + A[0] * a + V[0] * v, ly = N[1] * hn + A[1] * a + V[1] * v, lz = N[2] * hn + A[2] * a + V[2] * v;
        b.vert(x + (m ? m[0] * lx + m[1] * ly + m[2] * lz : lx), cy + (m ? m[3] * lx + m[4] * ly + m[5] * lz : ly), z + (m ? m[6] * lx + m[7] * ly + m[8] * lz : lz),
          nx, ny, nz, on ? a + ha : 0, on ? v + hv : 0, c, k * fk * (f > 0 && f < 5 ? grad + (1 - grad) * (j / sv) : 1), sway, emit, night);
      }
      for (let j = 0; j < sv; j++) for (let i = 0; i < sa; i++) { const q = first + j * (sa + 1) + i, r = q + sa + 1; b.tri(q, q + 1, r + 1); b.tri(q, r + 1, r); }
    }
    this.body(x, y, z, w, h, d, o, m, hs, cy);
    return this;
  }
  body(x, y, z, w, h, d, o, m, hs, cy) {
    if (o.layer !== 'detail' && o.shade !== false) { const q = o.inset || 0, t = (1 + Math.min(1, o.inset === undefined ? 1 : o.taper ?? 0.9)) / 2; this.occ.box(x, cy, z, Math.max(0.6, (hs[0] - q) * t), hs[1], Math.max(0.6, (hs[2] - q) * t), m); }
    if (o.solid ?? (!o.rx && !o.rz && o.layer !== 'detail')) this.shape(x, y, z, w, h, d, o, m);
  }
  // What you bump into of a block: the block itself. One that leans or gets narrower is a few layers (each too high to
  // walk up on), and corners that are cut off are left out.
  shape(x, y, z, w, h, d, o, m) {
    const leaf = o.layer === 'leaf', tp = o.inset === undefined ? 1 : o.taper ?? 0.9, cut = (o.inset || 0) * 2, tilt = o.rx || o.rz ? m : null, lean = tilt ? Math.hypot(m[1], m[7]) * h : 0;
    const n = Math.max(1, Math.min(leaf ? 2 : 6, Math.floor(h / 2.1), Math.round(Math.max(Math.abs(1 - tp) * Math.min(w, d) / 2, lean) / 0.9)));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, f = 1 + (tp - 1) * t, a = w * f, b = d * f, c = cut * f, e = (t - 0.5) * h, hh = h / n * (tilt ? m[4] : 1), px = x + (tilt ? m[1] * e : 0), pz = z + (tilt ? m[7] * e : 0), py = y + h / 2 + e * (tilt ? m[4] : 1) - hh / 2, put = (u, v, turn = 0) => this.solid(px, py, pz, u, hh, v, turn ? { ...o, ry: (o.ry || 0) + turn } : { ...o, pad: Math.max(w - u, d - v) / 2 });
      if (leaf || c < 0.7) put(a - c * (leaf ? 0.6 : 0.3), b - c * (leaf ? 0.6 : 0.3)); else if (c < 1.7 || Math.abs(a - b) > c) { put(a, b - c); put(a - c, b); } else { const q = (a + b - 2 * c) * 0.7071, g = c * 1.4142; put(a, b - 2 * c); put(a - 2 * c, b); put(q, g, Math.PI / 4); put(q, g, -Math.PI / 4); }
    }
  }
  // A block with its corners cut off (leaves, rocks, snow, clouds). o as for box, plus cut (how much of the corner goes)
  // and taper (how wide the top is, next to the foot).
  slab(x, y, z, w, h, d, color, o = {}) {
    const m = turn(o.rx || 0, o.ry || 0, o.rz || 0), b = this.buf(o.layer || 'base', x, z), hx = w / 2, hy = h / 2, hz = d / 2, cy = y + hy;
    const c = (o.cut ?? 0.28) * Math.min(w, d), k = 1 + (this.r() - 0.5) * 2 * (o.j ?? 0.05), tp = o.taper ?? 0.9, side = rgb(color), top = rgb(o.top || color), on = (o.studs || 'top') !== 'none';
    const sway = o.sway || 0, emit = o.emit || 0, night = o.night || 0, P = [[hx - c, hz], [hx, hz - c], [hx, c - hz], [hx - c, -hz], [c - hx, -hz], [-hx, c - hz], [-hx, hz - c], [c - hx, hz]];
    const put = (lx, ly, lz, nx, ny, nz, u, v, col, kk) => b.vert(x + (m ? m[0] * lx + m[1] * ly + m[2] * lz : lx), cy + (m ? m[3] * lx + m[4] * ly + m[5] * lz : ly), z + (m ? m[6] * lx + m[7] * ly + m[8] * lz : lz),
      m ? m[0] * nx + m[1] * ny + m[2] * nz : nx, m ? m[3] * nx + m[4] * ny + m[5] * nz : ny, m ? m[6] * nx + m[7] * ny + m[8] * nz : nz, u, v, col, kk, sway, emit, night);
    let f = b.nv; for (const [px, pz] of P) put(px * tp, hy, pz * tp, 0, 1, 0, on ? px + hx : 0, on ? pz + hz : 0, top, k);
    for (let i = 1; i < 7; i++) b.tri(f, f + i, f + i + 1);
    if (o.bottom !== false) { f = b.nv; for (const [px, pz] of P) put(px, -hy, pz, 0, -1, 0, 0, 0, side, k * 0.7); for (let i = 1; i < 7; i++) b.tri(f, f + i + 1, f + i); }
    const g = o.grad ?? 0.86;
    for (let i = 0; i < 8; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 8], ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez) || 1, nx = -ez / L, nz = ex / L;
      f = b.nv; put(ax, -hy, az, nx, 0, nz, 0, 0, side, k * g); put(bx, -hy, bz, nx, 0, nz, 0, 0, side, k * g); put(bx * tp, hy, bz * tp, nx, 0, nz, 0, 0, side, k); put(ax * tp, hy, az * tp, nx, 0, nz, 0, 0, side, k);
      b.tri(f, f + 1, f + 2); b.tri(f, f + 2, f + 3);
    }
    this.body(x, y, z, w, h, d, { ...o, inset: c / 2 }, m, [hx, hy, hz], cy);
    return this;
  }
  // A square beam from a to b, w wide and h high. Walk-through unless o.solid.
  beam(a, b, w, h, color, o = {}) {
    if (o.solid) { this.rod([a, b], [w / 2, w / 2], o); o = { ...o, solid: false }; } const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 0.01;
    return this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, (a[2] + b[2]) / 2, w, h, L, color, { studs: 'none', solid: false, ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / L), rz: o.roll || 0 });
  }
  // A round pipe through the points P, with a thickness for each (trunks, branches, roots, poles, ropes). n sides, flat
  // ones unless o.smooth. o.top: its colour at the far end. sway, sway1: how much it moves at the near and the far end.
  // Walk-through unless o.solid.
  tube(P, R, color, o = {}) {
    if (o.solid) this.rod(P, R, o);
    const n = o.n || 7, m = P.length, bf = this.buf(o.layer || 'base', P[0][0], P[0][2]), c = rgb(color), c1 = rgb(o.top || color), k = 1 + (this.r() - 0.5) * 2 * (o.j ?? 0.05), g = o.grad ?? 1, s0 = o.sway || 0, s1 = o.sway1 ?? s0;
    const rings = []; let tx = 0, ty = 0, tz = 0, ux = 0, uy = 1, uz = 0;
    for (let i = 0; i < m; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)]; ux = b[0] - a[0]; uy = b[1] - a[1]; uz = b[2] - a[2]; const L = Math.hypot(ux, uy, uz) || 1; ux /= L; uy /= L; uz /= L;
      if (!i) { if (Math.abs(uy) > 0.95) tx = 1; else ty = 1; }
      const dot = tx * ux + ty * uy + tz * uz; tx -= ux * dot; ty -= uy * dot; tz -= uz * dot; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const sx = uy * tz - uz * ty, sy = uz * tx - ux * tz, sz = ux * ty - uy * tx, ring = [];
      for (let e = 0; e < n; e++) { const t = e / n * Math.PI * 2 + i * (o.twist || 0), ca = Math.cos(t), sa = Math.sin(t), nx = tx * ca + sx * sa, ny = ty * ca + sy * sa, nz = tz * ca + sz * sa, r = R[i] * (o.lumpy ? 1 + o.lumpy * Math.sin(e * 2.4 + P[0][0]) : 1); ring.push([P[i][0] + nx * r, P[i][1] + ny * r, P[i][2] + nz * r, nx, ny, nz]); }
      rings.push(ring);
    }
    const at = i => { const t = i / (m - 1); return [blend(c, c1, t), k * (g + (1 - g) * Math.min(1, t * 3)), s0 + (s1 - s0) * t]; };
    for (let i = 0; i < m - 1; i++) {
      const [ca, ka, sa] = at(i), [cb, kb, sb] = at(i + 1);
      for (let e = 0; e < n; e++) {
        const q = [rings[i][e], rings[i][(e + 1) % n], rings[i + 1][(e + 1) % n], rings[i + 1][e]], v = bf.nv, mx = q[0][3] + q[1][3] + q[2][3] + q[3][3], my = q[0][4] + q[1][4] + q[2][4] + q[3][4], mz = q[0][5] + q[1][5] + q[2][5] + q[3][5], ml = Math.hypot(mx, my, mz) || 1, kk = 1 - (o.facet ?? 0.05) * ((e * 7) % 3 - 1);
        for (let h = 0; h < 4; h++) { const p = q[h], hi = h > 1; bf.vert(p[0], p[1], p[2], o.smooth ? p[3] : mx / ml, o.smooth ? p[4] : my / ml, o.smooth ? p[5] : mz / ml, 0, 0, hi ? cb : ca, (hi ? kb : ka) * kk, hi ? sb : sa, o.emit || 0, o.night || 0); }
        bf.tri(v, v + 1, v + 2); bf.tri(v, v + 2, v + 3);
      }
      if (o.layer !== 'detail' && o.shade !== false && Math.max(R[i], R[i + 1]) > 0.7) { const a = P[i], b = P[i + 1], s = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 3)); for (let h = 0; h <= s; h++) { const t = h / s, r = R[i] + (R[i + 1] - R[i]) * t, q = r > 1.6 ? r * 0.72 : r; for (const T of r > 1.6 ? [null, EIGHTH] : [null]) this.occ.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, q, 1, q, T); } }   // (round: two turned squares inside it)
    }
    if (o.cap) { const v = bf.nv, ring = rings[m - 1]; for (const p of ring) bf.vert(p[0], p[1], p[2], ux, uy, uz, 0, 0, rgb(o.capColor || c1), k, s1, o.emit || 0, o.night || 0); for (let i = 1; i < n - 1; i++) bf.tri(v, v + i, v + i + 1); }
    return this;
  }
  limb(a, b, r0, r1, color, o) { return this.tube([a, b], [r0, r1], color, o); }
  // A flat piece from 4 corners, counter-clockwise from the side you look at. o.both: seen from both sides.
  // o.colors: a colour per corner. o.n: a normal of your own.
  quad(a, b, c, d, color, o = {}) {
    const bf = this.buf(o.layer || 'base', a[0], a[2]); let nx, ny, nz;
    if (o.n) [nx, ny, nz] = o.n; else { const x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2]; nx = y1 * z2 - z1 * y2; ny = z1 * x2 - x1 * z2; nz = x1 * y2 - y1 * x2; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; }
    const P = [a, b, c, d], cs = o.colors, col = rgb(color || '#ffffff'), sw = o.sways;
    for (let s = 0; s < (o.both ? 2 : 1); s++) {
      const g = s && !o.n ? -1 : 1, f = bf.nv;
      P.forEach((p, i) => bf.vert(p[0], p[1], p[2], nx * g, ny * g, nz * g, 0, 0, cs ? rgb(cs[i]) : col, 1, sw ? sw[i] : o.sway || 0, o.emit || 0, o.night || 0));
      if (s) { bf.tri(f, f + 2, f + 1); bf.tri(f, f + 3, f + 2); } else { bf.tri(f, f + 1, f + 2); bf.tri(f, f + 2, f + 3); }
    }
    return this;
  }
  // One flat triangle, seen from the side `out` points to (whatever order its corners come in). out as a number: 1, seen
  // from where the corners go counter-clockwise, or -1, from the other side.
  tri(a, b, c, out, color, o = {}) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const L = Math.hypot(nx, ny, nz); if (L < 1e-4) return this;
    const g = (typeof out === 'number' ? out : nx * out[0] + ny * out[1] + nz * out[2]) < 0 ? -1 / L : 1 / L, bf = this.buf(o.layer || 'base', (a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3), f = bf.nv, sw = o.sways; nx *= g; ny *= g; nz *= g;
    [a, b, c].forEach((p, i) => bf.vert(p[0], p[1], p[2], nx, ny, nz, 0, 0, o.colors ? rgb(o.colors[i]) : rgb(color), 1, sw ? sw[i] : o.sway || 0, o.emit || 0, o.night || 0));
    if (g > 0) bf.tri(f, f + 1, f + 2); else bf.tri(f, f + 2, f + 1); return this;
  }
  // Paving: one ring of n stones between two distances from (x, z), at height y. color(i): each stone's colour.
  ring(x, y, z, r0, r1, n, color, o = {}) {
    const g = o.gap ?? 0.12;
    for (let i = 0; i < n; i++) { const c = color(i); if (!c) continue; const a0 = i / n * Math.PI * 2 + (o.turn || 0) + g / r1, a1 = (i + 1) / n * Math.PI * 2 + (o.turn || 0) - g / r1, p = (a, r) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; this.quad(p(a1, r0 + g), p(a1, r1 - g), p(a0, r1 - g), p(a0, r0 + g), shade(c, 0.97 + this.r() * 0.06), { n: [0, 1, 0], ...o }); }
    return this;
  }
  // Any three.js geometry, merged in. at: { x, y, z, rx, ry, rz, s or [sx, sy, sz] }
  geo(geometry, at, color, o = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry; if (!g.attributes.normal) g.computeVertexNormals();
    const s = Array.isArray(at.s) ? at.s : [at.s || 1, at.s || 1, at.s || 1], M = new THREE.Matrix4().compose(new THREE.Vector3(at.x || 0, at.y || 0, at.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx || 0, at.ry || 0, at.rz || 0, 'YXZ')), new THREE.Vector3(...s));
    const Nm = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), n = new THREE.Vector3(), b = this.buf(o.layer || 'base', at.x || 0, at.z || 0), c = rgb(color || '#ffffff'), P = g.attributes.position, N = g.attributes.normal, f = b.nv, k = 1 + (this.r() - 0.5) * 2 * (o.j ?? 0);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(N, i).applyMatrix3(Nm).normalize(); b.vert(v.x, v.y, v.z, n.x, n.y, n.z, 0, 0, o.colorAt ? rgb(o.colorAt(P.getX(i), P.getY(i), P.getZ(i), i)) : c, k, o.sway || 0, o.emit || 0, o.night || 0); }
    const m = M.determinant() < 0 ? 1 : 0; for (let i = 0; i < P.count; i += 3) b.tri(f + i, f + i + 1 + m, f + i + 2 - m);   // a mirrored shape is wound the other way
    if (g !== geometry) g.dispose(); geometry.dispose();
    return this;
  }
  // Something you bump into but don't see. (x, z) is its middle, y its bottom.
  solid(x, y, z, w, h, d, o = {}) {
    const extra = o.cam === false ? { cam: false } : {}; if (o.water) extra.water = true; if (o.id) extra.id = o.id; if (o.fine) extra.fine = true; if (o.pad > 0) extra.pad = o.pad;   // (fine, pad: only for what grows next to it, see world.js)
    const ry = o.ry ? Math.atan2(Math.sin(o.ry), Math.cos(o.ry)) : 0;
    return this.solids.add(Math.abs(ry) < 0.002 ? { min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2), ...extra } : { x, z, hx: w / 2, hz: d / 2, ry, y0: y, y1: y + h, ...extra });
  }
  // The same in other shapes, made of a few boxes. The camera looks past these (cam: true: it doesn't).
  // Round, r wide to every side:
  drum(x, y, z, r, h, o = {}) {
    const q = { cam: false, ...o }, ry = o.ry || 0; if (r < 0.75) { this.solid(x, y, z, r * 1.8, h, r * 1.8, q); return this; }
    const n = r < 2 ? 2 : 4; for (let i = 0; i < n; i++) this.solid(x, y, z, r * (n > 2 ? 1.92 : 1.7), h, r * (n > 2 ? 0.8 : 1.7), { ...q, ry: ry + i * Math.PI / 4 }); return this;
  }
  // A pipe through the points P, R thick at each: trunks, roots, bones, crystals.
  rod(P, R, o = {}) {
    const q = { cam: false, ...o, ry: 0 };
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], hl = Math.hypot(dx, dz), v = Math.abs(dy), L = Math.hypot(hl, v) || 1, up = v / L;
      let n = Math.max(1, Math.ceil(Math.max(Math.min(hl, v) / 1.1, Math.abs(R[i] - R[i + 1]) / 0.7))); if (up > 0.6) n = Math.min(n, Math.max(1, Math.floor(v / 2.1)));   // (a steep one is no stairs)
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, r = R[i] + (R[i + 1] - R[i]) * t, x = a[0] + dx * t, y = a[1] + dy * t, z = a[2] + dz * t, h = v / n + r * 1.84 * hl / L; if (r < 0.2) continue;
        if (up > 0.9 && r > 0.75) this.drum(x, y - h / 2, z, r, h, { ...q, ry: 0.4 }); else this.solid(x, y - h / 2, z, hl / n + r * 1.84 * up, h, r * 1.84, { ...q, ry: Math.atan2(-dz, dx) });
      }
    }
    return this;
  }
  // A railing or a fence from a to b (its top), so far down to its foot:
  rail(a, b, down, o = {}) {
    const n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 0.9)), L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = Math.atan2(a[2] - b[2], b[0] - a[0]);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; this.solid(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - down, a[2] + (b[2] - a[2]) * t, L / n + 0.1, down, o.w || 0.4, { cam: false, ...o, ry }); } return this;
  }
  // A light: it lights everything around it, worked out once (see finish). Lamps come on at night; always: true stays on
  // (caves, fires, inside a tent). glow: how big its halo is, 0 for none.
  lamp(x, y, z, o = {}) {
    const c = rgb(o.color || '#ffb765');
    this.lamps.push({ x, y, z, r: c[0] / 255, g: c[1] / 255, b: c[2] / 255, R: o.r || 34, p: o.p ?? 1, always: !!o.always });
    if (o.glow !== 0) this.halo(x, y, z, o.color || '#ffb765', o.glow || 7, { always: o.always, k: o.k ?? 0.6, flicker: o.flicker });
    return this;
  }
  halo(x, y, z, color, size, o = {}) {
    const c = new THREE.Color(color), l = this.halos.get(this.root) || [], h = { position: new THREE.Vector3(x, y, z), look: [c.r, c.g, c.b, size, o.k ?? 0.6, o.always ? 1 : 0, o.flicker || 0] }; this.halos.set(this.root, l); l.push(h); return h;   // (its position can be changed later)
  }
  // All of them in one go: each on its own would be a hundred things more to draw at night.
  glow(root, l) {
    const g = new THREE.InstancedBufferGeometry(), one = new THREE.PlaneGeometry(1, 1), all = new THREE.InstancedInterleavedBuffer(new Float32Array(l.flatMap(h => [...h.position, ...h.look])), 10);
    g.index = one.index; g.setAttribute('position', one.attributes.position); g.setAttribute('uv', one.attributes.uv); g.setAttribute('at', new THREE.InterleavedBufferAttribute(all, 3, 0)); g.setAttribute('tint', new THREE.InterleavedBufferAttribute(all, 3, 3)); g.setAttribute('how', new THREE.InterleavedBufferAttribute(all, 4, 6));
    const m = new THREE.Mesh(g, this.haloMat || (this.haloMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: glowTex() }, uTime: U.uTime, uNight: U.uNight },
      vertexShader: `attribute vec3 at, tint; attribute vec4 how; uniform float uTime, uNight; varying vec2 vUv; varying vec4 vTint;
#include <fog_pars_vertex>
void main() { float on = mix( uNight, 1.0, how.z ), ph = at.x * 1.7 + at.z, w = 1.0 + how.w * ( sin( uTime * 11.0 + ph ) * 0.5 + sin( uTime * 17.3 + ph * 2.0 ) * 0.5 ); vUv = uv; vTint = vec4( tint, how.y * on * w );
  vec4 mvPosition = modelViewMatrix * vec4( at, 1.0 ); mvPosition.xy += position.xy * how.x * ( 0.9 + 0.1 * w ) * step( 0.02, on ); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vTint;
#include <common>
#include <fog_pars_fragment>
void main() { vec4 t = texture2D( map, vUv ); gl_FragColor = vec4( vTint.rgb * t.rgb, vTint.a * t.a );
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` })));
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.always = l.some(h => h.look[5]); m.userData.move = () => { const a = all.array; let moved = false; l.forEach(({ position: p }, i) => { i *= 10; if (a[i] === Math.fround(p.x) && a[i + 1] === Math.fround(p.y) && a[i + 2] === Math.fround(p.z)) return; a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; moved = true; }); if (moved) all.needsUpdate = true; }; root.add(m); return m;
  }
  // Something built from blocks that moves as one piece: make(k) builds it around (0, 0, 0) with everything above. It is
  // one mesh; what comes back can be moved, turned and shown or hidden. o.parent: put it into another one.
  moving(make, o = {}) {
    const k = Object.create(this), one = new Buf(); k.buf = () => one; k.occ = { box() {}, column() {} }; k.solids = { add(b) { return b; } }; k.lamps = []; make(k);
    for (let i = 3; i < one.nv * 4; i += 4) one.f[i] = 235;
    const g = new THREE.BufferGeometry(), n = one.nv, A = (a, m, norm) => new THREE.BufferAttribute(a.slice(0, n * m), m, norm);
    g.setAttribute('position', A(one.p, 3)); g.setAttribute('normal', A(one.n, 4, true)); g.setAttribute('uv', A(one.u, 2)); g.setAttribute('color', A(one.c, 4, true)); g.setAttribute('fx', A(one.f, 4, true)); g.setAttribute('lit', A(one.l, 4, true));
    g.setIndex(new THREE.BufferAttribute(one.i.slice(0, one.ni), 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.mats.base); m.castShadow = !this.low && o.shadow !== false; m.receiveShadow = !this.low; (o.parent || this.root).add(m); return m;
  }
  live(o) { this.root.add(o); return o; }           // something that moves: added as it is
  animate(fn) { this.anim.push(fn); }               // (dt, t, env) => void, every frame
  // ---- the last step ----
  finish() {
    for (const it = settle([...this.bufs].filter(([k]) => !k.startsWith('rock')).map(([, b]) => b), 0.02, 0.03); !it.next().done;);
    for (const [k, b] of this.bufs) if (!k.startsWith('detail') && !k.startsWith('rock')) this.bury(b);   // ('rock': the skin of the cave, which has to stay whole)
    this.bake();
    studTex().anisotropy = this.low ? 1 : this.quality === 'high' ? 4 : 2;
    const { isle } = this; this.meshes = [];
    for (const [k, b] of this.bufs) {
      if (!b.ni) continue;
      const [layer, i, j] = k.split('|'), cx = (+i + 0.5) * CHUNK, cz = (+j + 0.5) * CHUNK, g = new THREE.BufferGeometry(), p = b.p.slice(0, b.nv * 3);
      for (let v = 0; v < p.length; v += 3) { p[v] -= cx; p[v + 2] -= cz; }   // around the middle of its chunk, so near chunks are drawn first
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.n.slice(0, b.nv * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.u.slice(0, b.nv * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(b.c.slice(0, b.nv * 4), 4, true));
      g.setAttribute('fx', new THREE.BufferAttribute(b.f.slice(0, b.nv * 4), 4, true)); g.setAttribute('lit', new THREE.BufferAttribute(b.l.slice(0, b.nv * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(this.order(b), 1));
      g.computeBoundingSphere(); if (layer === 'detail') g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, this.mats[layer === 'leaf' || layer === 'detail' ? layer : 'base']); mesh.position.set(cx, 0, cz); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.castShadow = !this.low && layer !== 'detail'; mesh.receiveShadow = !this.low; mesh.userData.layer = layer;
      (isle(mesh.position) ? this.root : this.away).add(mesh); this.meshes.push(mesh);
    }
    this.bufs.clear(); this.occ = null; this.glows = [...this.halos].map(([root, l]) => this.glow(root, l)); this.halos.clear();
    return this;
  }
  // The corners in the order they are drawn: what is out in the open and faces outwards first, what is in the shade behind
  // it last. The picture is the same, but far less is painted that something else covers again right after (a third less by
  // the falls). Triangles that hang together stay together.
  order(b) {
    const B = 32, { i: I, p: P, n: N, f: F, nv } = b, nt = b.ni / 3, at = new Uint8Array(nt), n = new Uint32Array(B + 1), out = nv < 65536 ? new Uint16Array(b.ni) : new Uint32Array(b.ni);
    let cx = 0, cy = 0, cz = 0, q = 0, u = -1, v = -1, w = -1; for (let i = 0; i < nv * 3; i += 3) { cx += P[i]; cy += P[i + 1]; cz += P[i + 2]; } cx /= nv; cy /= nv; cz /= nv;
    for (let t = 0; t < nt; t++) {
      const a = I[t * 3], c = I[t * 3 + 1], d = I[t * 3 + 2];
      if (a !== u && a !== v && a !== w && c !== u && c !== v && c !== w && d !== u && d !== v && d !== w) {
        const open = (F[a * 4 + 3] + F[c * 4 + 3] + F[d * 4 + 3]) / 3, away = ((P[a * 3] - cx) * N[a * 4] + (P[a * 3 + 1] - cy) * N[a * 4 + 1] + (P[a * 3 + 2] - cz) * N[a * 4 + 2]) / 127;
        q = Math.max(0, Math.min(B - 1, Math.floor((335 - open - away * 2) / 375 * B)));
      }
      at[t] = q; n[q + 1]++; u = a; v = c; w = d;
    }
    for (let i = 0; i < B; i++) n[i + 1] += n[i];
    for (let t = 0; t < nt; t++) { const k = n[at[t]]++ * 3; out[k] = I[t * 3]; out[k + 1] = I[t * 3 + 1]; out[k + 2] = I[t * 3 + 2]; }
    return out;
  }
  // Leaves out what nobody can see: triangles with something solid right in front of all of them (leaves inside a tree,
  // the inside of the mountain, ground under a building).
  bury(b) {
    const occ = this.occ, used = new Int32Array(b.nv).fill(-1), P = b.p, N = b.n, K = b.keep; let ni = 0, nv = 0;
    for (let t = 0; t < b.ni; t += 3) {
      const A = [b.i[t], b.i[t + 1], b.i[t + 2]], cx = (P[A[0] * 3] + P[A[1] * 3] + P[A[2] * 3]) / 3, cy = (P[A[0] * 3 + 1] + P[A[1] * 3 + 1] + P[A[2] * 3 + 1]) / 3, cz = (P[A[0] * 3 + 2] + P[A[1] * 3 + 2] + P[A[2] * 3 + 2]) / 3;
      const nx = N[A[0] * 4] / 127, ny = N[A[0] * 4 + 1] / 127, nz = N[A[0] * 4 + 2] / 127, inside = (x, y, z) => occ.hit(x + nx * 0.7, y + ny * 0.7, z + nz * 0.7) && occ.hit(x + nx * 2.1, y + ny * 2.1, z + nz * 2.1);
      if (!(K && K.some((v, i) => i % 2 === 0 && A[0] >= v && A[0] < K[i + 1])) && inside(cx, cy, cz)) {   // points all over it, about 2 studs apart. (keep: models whose own shade boxes reach over their outside)
        const [p, q, w] = A.map(v => v * 3), len = (i, j) => Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]), n = Math.max(2, Math.ceil(Math.max(len(p, q), len(q, w), len(w, p)) / 2.1)); let all = true;
        for (let i = 0; i <= n && all; i++) for (let j = 0; j <= n - i; j++) { const a = i / n, c = j / n, e = 1 - a - c, at = k => { const m = k === 0 ? cx : k === 1 ? cy : cz; return m + (P[p + k] * a + P[q + k] * c + P[w + k] * e - m) * 1.1; }; if (!inside(at(0), at(1), at(2))) { all = false; break; } }
        if (all) continue;
      }
      for (const v of A) { if (used[v] < 0) used[v] = nv++; b.i[ni++] = v; }
    }
    this.buried = (this.buried || 0) + (b.ni - ni) / 3;
    const q = { p: new Float32Array(nv * 3), n: new Int8Array(nv * 4), u: new Float32Array(nv * 2), c: new Uint8Array(nv * 4), f: new Uint8Array(nv * 4), l: new Uint8Array(nv * 4) }, M = { p: 3, n: 4, u: 2, c: 4, f: 4, l: 4 };
    for (let v = 0; v < b.nv; v++) if (used[v] >= 0) for (const a in M) { const m = M[a]; for (let e = 0; e < m; e++) q[a][used[v] * m + e] = b[a][v * m + e]; }
    for (let t = 0; t < ni; t++) b.i[t] = used[b.i[t]];
    Object.assign(b, q, { nv, ni, cap: nv });
  }
  bake() {
    const occ = this.occ, LG = new Map(), LC = 32;
    for (const L of this.lamps) for (let i = Math.floor((L.x - L.R) / LC); i <= Math.floor((L.x + L.R) / LC); i++) for (let j = Math.floor((L.z - L.R) / LC); j <= Math.floor((L.z + L.R) / LC); j++) { const k = i * 1000 + j; if (!LG.has(k)) LG.set(k, []); LG.get(k).push(L); }
    const D = this.low ? [[1, 0, 0], [0.7, 0.7, 0], [0.7, -0.7, 0], [0.7, 0, 0.7], [0.7, 0, -0.7]] : [[1, 0, 0], [0.7, 0.7, 0], [0.7, -0.7, 0], [0.7, 0, 0.7], [0.7, 0, -0.7], [0.35, 0.66, 0.66], [0.35, -0.66, 0.66], [0.35, 0.66, -0.66], [0.35, -0.66, -0.66]];
    const S = [1.2, 3.6, 7.5, 14], W = [1, 0.75, 0.5, 0.28], N = D.length;
    for (const b of this.bufs.values()) for (let v = 0; v < b.nv; v++) {
      const nx = b.n[v * 4] / 127, ny = b.n[v * 4 + 1] / 127, nz = b.n[v * 4 + 2] / 127, px = b.p[v * 3], py = b.p[v * 3 + 1], pz = b.p[v * 3 + 2], x = px + nx * 1.4, y = py + ny * 1.4, z = pz + nz * 1.4;
      let tx, tz, bx, by, bz; if (Math.abs(ny) > 0.95) { tx = 1; tz = 0; bx = 0; by = 0; bz = 1; } else { const h = Math.hypot(nx, nz); tx = nz / h; tz = -nx / h; bx = ny * tz; by = nz * tx - nx * tz; bz = -ny * tx; }
      let o = 0;
      for (let d = 0; d < N; d++) { const q = D[d], dx = nx * q[0] + tx * q[1] + bx * q[2], dy = ny * q[0] + by * q[2], dz = nz * q[0] + tz * q[1] + bz * q[2]; for (let s = 0; s < 4; s++) if (occ.hit(x + dx * S[s], y + dy * S[s], z + dz * S[s])) { o += W[s]; break; } }
      let sky = 1; for (let s = 6; s < 60; s += s * 0.6) if (occ.hit(x, y + s, z)) { sky = 0.62 + 0.3 * (s / 60); break; }
      b.f[v * 4 + 3] = 255 * Math.max(0.16, (1 - o / N * 0.8) * sky);
      const near = LG.get(Math.floor(px / LC) * 1000 + Math.floor(pz / LC)); if (!near) continue;
      let R = 0, G = 0, B = 0, A = 0, T = 0;
      for (const L of near) {
        const dx = L.x - px, dy = L.y - py, dz = L.z - pz, dd = Math.hypot(dx, dy, dz); if (dd >= L.R) continue;
        const f = 1 - dd / L.R, dot = dd < 2 ? 1 : (dx * nx + dy * ny + dz * nz) / dd; let p = L.p * f * f * Math.max(0.12, dot * 0.85 + 0.15); if (p < 0.012) continue;
        if (dd > 5) { let dark = 0; for (let s = 1; s < 5; s++) { const t = s / 5; if (occ.hit(x + dx * t, y + dy * t, z + dz * t)) dark++; } p *= dark > 1 ? 0.22 : dark ? 0.6 : 1; }
        R += L.r * p; G += L.g * p; B += L.b * p; T += p; if (L.always) A += p;
      }
      if (T) { const i = v * 4; b.l[i] = Math.min(255, R * 255); b.l[i + 1] = Math.min(255, G * 255); b.l[i + 2] = Math.min(255, B * 255); b.l[i + 3] = 255 * A / T; }
    }
  }
  // each frame: time, halos, and the small things far away switched off
  update(dt, t, env) {
    U.uTime.value = t;
    for (const f of this.anim) f(dt, t, env);
    const n = U.uNight.value;
    for (const m of this.glows) if ((m.visible = m.userData.always || n > 0.02)) m.userData.move();
    const c = env.camPos, here = this.shows(c); if (this.away !== this.root && here !== this.here) { this.here = here; this.root.visible = here; for (const m of this.meshes) if (m.parent === this.away) m.visible = !here; this.cullT = 0; }   // (from the rooms that are nowhere the island isn't there, and the other way round)
    if (!here || (this.cullT = (this.cullT || 0) - dt) > 0) return; this.cullT = 0.1;
    const far = this.quality === 'lowest' ? 70 : this.low ? 100 : this.quality === 'high' ? 240 : 170; U.uFar.value = far;
    for (const m of this.meshes) if (m.userData.layer === 'leaf') { const s = m.geometry.boundingSphere, near = Math.hypot(s.center.x + m.position.x - c.x, s.center.y - c.y, s.center.z + m.position.z - c.z) - s.radius < 26; m.material = near ? this.mats.leaf : this.mats.far || (this.mats.far = mapMaterial(true, true)); }
    else if (m.userData.layer === 'detail') { const { min: a, max: b } = m.geometry.boundingBox, x = c.x - m.position.x, z = c.z - m.position.z; m.visible = Math.hypot(Math.max(a.x - x, 0, x - b.x), Math.max(a.y - c.y, 0, c.y - b.y), Math.max(a.z - z, 0, z - b.z)) < far; }   // (as far as its nearest piece could be)
    if (this.quality === 'lowest') for (const m of this.meshes) if (m.userData.layer !== 'detail' && (this.away === this.root || m.parent !== this.away)) { const s = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); m.visible = Math.hypot(s.center.x + m.position.x - c.x, s.center.z + m.position.z - c.z) - s.radius < SIGHT; }   // (the haze ends there: sky.js)
  }
}
