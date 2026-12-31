// The Dragon King (and the Storm Dragon of the open sea). The head, the claws and the tail are models from the kit, the body is one
// long skin whose rings are moved every frame along a line of joints. Where that line runs comes from shapes (SHAPE): each move of
// the dragon says where every point of its back wants to be, `s` studs behind the head, `t` seconds into the move.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { plain } from '../../ocrng/card.js';
import { createKit } from '../../unusual/build.js';
import { AIR, smooth, lerp } from '../world.js';
const { PI, sin, cos, abs, min, max, hypot, floor, exp, sqrt } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v));
export const KINDS = {
  king: { top: '#0d4f49', side: '#1d8f7a', tip: '#7fd9b4', belly: '#efc766', plate: '#b5782c', fin: '#b92c26', fin2: '#f2a03a', horn: '#f1e6c8', horn2: '#a8864e', eye: '#ffd23c', skin: '#1a7d6c', dark: '#0c3f3b', gold: '#dfae45', beard: '#d8472e' },
  storm: { top: '#0f1730', side: '#27457c', tip: '#8fc4ee', belly: '#c3cede', plate: '#74849e', fin: '#1f6f9c', fin2: '#bfeaff', horn: '#e6eef6', horn2: '#7f93ab', eye: '#bdf1ff', skin: '#24406f', dark: '#0d1730', gold: '#aebfd2', beard: '#4d9cc8' },
};
export const LEN = 300, N = 101, GAP = LEN / (N - 1);
// how thick it is, s studs behind the head
export const thick = s => { const f = s / LEN; return (3.4 + 3.2 * smooth(0, 0.16, f)) * (1 - 0.94 * smooth(0.42, 1, f) ** 1.25); };

// ---------------- where it goes ----------------
// (s, t, m, out): m is the move { side: 1 or -1, z, seed, … }. Everything is in the ship's own studs.
const V = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; return o; };
const ring = (a, r, k) => [sin(a) * r, cos(a) * r * k];
// the neck: from the head back up and over, down into the water, and loops that come out further away
function neck(o, s, H, B, m, t, back = 26) {
  const L = 1.12 * hypot(H.x - B.x, H.y - B.y, H.z - B.z) + 14, u = s / L; if (u < 1) { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u, w = sin(u * PI) * 4; return V(o, a * H.x + b * (H.x + m.side * back) + c * (B.x + m.side * 6) + d * B.x, a * H.y + b * (H.y + 13) + c * (B.y + 44) + d * B.y, a * H.z + b * (H.z + sin(t * 0.7) * 3) + c * B.z + d * B.z + sin(t * 1.1 - s * 0.05) * w); }
  const q = s - L, k = m.run ?? 1; return V(o, B.x + m.side * (10 * smooth(0, 60, q)), B.y - 7 + 20 * abs(sin(q / 50 * PI)) ** 1.3 * (q < 190 ? 1 : 0.6) - 11 * smooth(0, 14, q) * (1 - smooth(14, 26, q)), B.z + k * q * 0.72 + sin(t * 0.8 - q * 0.05) * 3);
}
const H0 = new THREE.Vector3(), B0 = new THREE.Vector3();
export const SHAPE = {
  under: (o, s, t, m) => { const a = m.seed + t * 0.16 - s / 190, [x, z] = ring(a, 150, 1.5); return V(o, x, -64, z); },
  // around the ship, its back coming out of the water in humps
  swim: (o, s, t, m) => { const d = t * 34 - s, a = m.seed + d / 205 * m.side, r = 92 + 8 * sin(a * 3); return V(o, sin(a) * r, -5 + 19 * sin(d / 46 * PI) * smooth(-10, 60, t * 34) * (0.4 + 0.6 * smooth(LEN, 60, s)) + 13 * (1 - smooth(0, 40, s)), cos(a) * (r + 105)); },
  rise: (o, s, t, m) => { const k = smooth(0, 3, t); V(H0, m.side * (62 - 10 * k), -18 + 74 * k + sin(t * 1.2) * 1.6, m.z + sin(t * 0.6) * 4); V(B0, m.side * 82, -4, m.z + 18 * (m.run ?? 1)); return neck(o, s, H0, B0, m, t); },
  // fire over a piece of the deck: up, a breath in, then along it from z to z2
  breath: (o, s, t, m) => { const k = smooth(0, 2.8, t), e = smooth(9.4, 12, t), i = smooth(2.8, 4, t) * (1 - smooth(4, 4.6, t)); V(H0, m.side * (60 - 6 * k + 6 * i), lerp(-18 + 72 * k + 7 * i, -30, e), lerp(m.z, m.z2, smooth(4, 9, t)) - (m.z2 - m.z) * 0.16); V(B0, m.side * 84, -4 - 30 * e, (m.z + m.z2) / 2 + 14 * (m.run ?? 1)); return neck(o, s, H0, B0, m, t); },
  // it lets its head fall onto the ship
  slam: (o, s, t, m) => { const k = smooth(0, 2.8, t), w = smooth(2.6, 3.5, t), f = clamp((t - 3.6) / 0.42, 0, 1) ** 2, b = smooth(6.4, 8.4, t), e = smooth(8.4, 10.4, t), x = lerp(lerp(58 - 8 * k + 9 * w, 26.5, f), 60, b), y = lerp(lerp(-18 + 74 * k + 14 * w, m.y + 4.6, f), 46, b); V(H0, m.side * x, lerp(y, -30, e), m.z); V(B0, m.side * 82, -4 - 30 * e, m.z + 12 * (m.run ?? 1)); return neck(o, s, H0, B0, m, t, lerp(26, 34, f)); },
  // out of the sea in front of the ship, along above it, back into the sea
  fly: (o, s, t, m) => { const d = t * 44 - s, z = 300 - d, q = z + 0; if (d < 0) return V(o, 24 * m.side, d * 0.9 - 14, 300 + d * 0.12); const y = 66 * smooth(0, 120, d) * (1 - smooth(470, 600, d)) - 16 + 12 * sin(d / 58 + m.seed) * smooth(60, 160, d); return V(o, 26 * sin(d / 74 + m.seed) * smooth(40, 160, d) + 24 * m.side * (1 - smooth(0, 90, d)), y - 50 * smooth(560, 640, d), q); },
  // wound around the hull, its head above the deck
  coil: (o, s, t, m) => { const k = smooth(0, 5, t), e = m.off ? smooth(0, 3, t - m.off) : 0, L = 46; if (s < L) { const u = s / L, a0 = 0.32; const x1 = m.side * 38 * sin(a0 + 0.55), y1 = 14 + 34 * cos(a0 + 0.55); V(H0, m.side * (13 + 4 * sin(t * 0.7)), 60 + 2 * sin(t * 1.3), m.z + 30 + 5 * sin(t * 0.45)); const v = 1 - u; return V(o, lerp(m.side * (90 - s), v * v * H0.x + 2 * v * u * m.side * 40 + u * u * x1, k * (1 - e)), lerp(-30, v * v * H0.y + 2 * v * u * 66 + u * u * y1, k * (1 - e)), v * v * H0.z + 2 * v * u * (m.z + 22) + u * u * (m.z + 13)); } const a = 0.87 + (s - L) / 39, r = lerp(70, 37.5 + 0.8 * sin(t * 1.6 + s * 0.05), k * (1 - e)); return V(o, m.side * r * sin(a), lerp(-34, 14 + (r - 3) * cos(a), k * (1 - e)), m.z + 13 - (s - L) * 0.155); },
  // round and round in the clouds
  storm: (o, s, t, m) => { const d = t * 40 - s, a = m.seed + d / 86, k = smooth(-20, 130, d); return V(o, sin(a) * lerp(150, 84, k), lerp(-40, 112 + 10 * sin(d / 36), k), cos(a) * lerp(190, 96, k)); },
  // far out, then straight at the ship with a wall of water in front of it
  wave: (o, s, t, m) => { const d = t < 4 ? t * 18 : 72 + (t - 4) * 46, x = 330 - d + s; return V(o, m.side * x, (x < 110 ? -52 * smooth(110, 46, x) : 0) - 4 + 15 * sin(d / 46 * PI) * smooth(110, 190, x) + 15 * (1 - smooth(0, 40, s)) * smooth(60, 130, x), m.z + 12 * sin(x / 60)); },
  // the last day: it has laid its head over the bow
  rest: (o, s, t, m) => { V(H0, 3 * sin(t * 0.4), 28 + 0.8 * sin(t * 0.9), 146); if (s < 90) { const u = s / 90, v = 1 - u; return V(o, H0.x * v, v * v * v * H0.y + 3 * v * v * u * 62 + 3 * v * u * u * 46 + u * u * u * -6, v * v * v * H0.z + 3 * v * v * u * 172 + 3 * v * u * u * 206 + u * u * u * 214); } const q = s - 90; return V(o, 26 * sin(q / 60 + t * 0.2), -9 + 17 * abs(sin(q / 52 * PI)), 214 + q * 0.7); },
  // through the sky with somebody on its neck
  ride: (o, s, t, m) => { const d = t * 52 - s + 90, a = d / 230, k = smooth(0, 220, d); return V(o, sin(a) * (170 + 40 * sin(a * 1.7)) * k, 24 + 150 * k + 26 * sin(d / 64) * k, 150 + 60 * k - cos(a) * (190 * k) + (d < 0 ? -d * 0.4 : 0)); },
};
// where the head looks at, if not along its way
export const GAZE = { rise: (o, t, m) => V(o, 0, 33, m.z), breath: (o, t, m) => V(o, m.side * 8, m.y ?? 31, lerp(m.z, m.z2, smooth(4, 9, t))), slam: (o, t, m) => V(o, m.side * -10, lerp(30, m.y - 16, smooth(3.4, 4, t)), m.z), coil: (o, t, m) => V(o, m.side * 2, 32, m.z + 58 + 14 * sin(t * 0.5)), rest: (o, t, m) => V(o, 0, 20, 96) };

// ---------------- the skin ----------------
function skin(kind, still) {
  const c = KINDS[kind], u = { hit: { value: 0 }, wet: { value: 0.35 }, cT: { value: new THREE.Color(c.top) }, cS: { value: new THREE.Color(c.side) }, cE: { value: new THREE.Color(c.tip) }, cB: { value: new THREE.Color(c.belly) }, cP: { value: new THREE.Color(c.plate) }, cH: { value: new THREE.Color('#ff7a5a') } };
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }); if (plain()) m.defines = { BARE: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sk; varying vec2 vS; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = sk; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vS; varying vec3 vWN; uniform float hit, wet; uniform vec3 cT, cS, cE, cB, cP, cH;
      // one row of scales: how far a point is along the scale it lies on, and which one that is
      vec3 scale( vec2 p ) { vec2 best = vec2( 9.0, 0.0 ); float id = 0.0; for ( int i = 0; i < 2; i ++ ) { float r = floor( p.x ) + float( i ); float o = mod( r, 2.0 ) * 0.5; vec2 c = vec2( r + 0.12, floor( p.y - o ) + 0.5 + o ); vec2 d = ( p - c ) * vec2( 1.0, 1.55 ); float l = length( vec2( d.x > 0.0 ? d.x * 0.92 : d.x * 0.3, d.y ) ); if ( l < 0.93 ) { best = vec2( l, d.x ); id = fract( sin( dot( c, vec2( 12.98, 78.23 ) ) ) * 43758.5 ); break; } } return vec3( best, id ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float a = abs( vS.y - 0.5 ) * 2.0;   // 0 along the back, 1 under the belly
        vec3 base = mix( cT, cS, smoothstep( 0.1, 0.5, a ) );
        #ifdef BARE
        base *= 0.85 + 0.15 * sin( vS.x * 2.2 );
        base = mix( base, cB * ( 0.8 + 0.2 * step( 0.5, fract( vS.x * 0.3 ) ) ), smoothstep( 0.68, 0.71, a ) );
        #else
        vec2 p = vec2( - vS.x * 0.62, vS.y * 22.0 ); float far = clamp( 1.6 - max( fwidth( p.x ), fwidth( p.y ) ) * 1.5, 0.0, 1.0 );
        vec3 k = scale( p ); vec3 sc = base * ( 0.72 + 0.4 * k.z ); sc = mix( sc, cE * 0.9, smoothstep( 0.55, 0.86, k.x ) * 0.5 ); sc *= 1.0 - 0.62 * smoothstep( 0.84, 0.93, k.x ); sc *= 0.86 + 0.3 * smoothstep( -0.5, 0.7, k.y );
        base = mix( base * 0.94, sc, far );
        float b = vS.x * 0.42, e = fract( b ); vec3 pl = mix( cB, cP, smoothstep( 0.55, 1.0, e ) * 0.75 ) * ( 0.9 + 0.12 * smoothstep( 0.0, 0.25, e ) ); pl *= 1.0 - 0.45 * smoothstep( 0.9, 0.98, e );
        float edge = smoothstep( 0.655, 0.685, a ); base = mix( base, pl, edge ); base = mix( base, cB * 1.1, smoothstep( 0.61, 0.63, a ) * ( 1.0 - smoothstep( 0.66, 0.68, a ) ) );
        #endif
        diffuseColor.rgb = mix( base, cH, hit * 0.55 ); }`)
      .replace('#include <opaque_fragment>', `{ vec3 e = normalize( vViewPosition ), q = normalize( vNormal ); float rim = pow( 1.0 - max( dot( e, q ), 0.0 ), 3.0 ), sp = pow( max( dot( normalize( e + vec3( 0.0, 0.9, 0.25 ) ), q ), 0.0 ), 26.0 ); outgoingLight += reflectedLight.indirectDiffuse * rim * 0.8 + reflectedLight.directDiffuse * sp * wet + cH * hit * 0.16; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dragonskin' + (plain() ? 1 : 0); return { m, u };
}
// a pipe whose rings are set by hand
function pipe(n, sides, mat, turn = false) {   // turn: its rings are counted the other way round
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * (sides + 1) * 3), Q = new Float32Array(P.length), S = new Float32Array(n * (sides + 1) * 2), ix = []; for (let i = 0; i < n; i++) for (let j = 0; j <= sides; j++) { const a = i * (sides + 1) + j; S[a * 2 + 1] = j / sides; if (i < n - 1 && j < sides) { const b = a + sides + 1; turn ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('sk', new THREE.BufferAttribute(S, 2)); g.setIndex(ix); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const CS = []; for (let j = 0; j <= sides; j++) { const a = (j / sides - 0.5) * TAU; CS.push([sin(a), cos(a)]); }
  return { mesh, g, S, sides, ring(i, x, y, z, ux, uy, uz, rx, ry, rz, r, flat = 0.94) { let k = i * (sides + 1) * 3; for (const [a, b] of CS) { const w = b < 0 ? b * flat : b, nx = rx * a + ux * b, ny = ry * a + uy * b, nz = rz * a + uz * b; P[k] = x + (rx * a + ux * w) * r; P[k + 1] = y + (ry * a + uy * w) * r; P[k + 2] = z + (rz * a + uz * w) * r; Q[k] = nx; Q[k + 1] = ny; Q[k + 2] = nz; k += 3; } }, done() { g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; } };
}

// ---------------- the parts that keep their form ----------------
// a skin over cross-sections [z, y, half width, up, down]
function loft(k, S, c, o = {}) {
  const n = k.low ? 10 : 18, e = o.e ?? 0.86, P = [], ix = []; S.forEach(([z, y, w, u, d]) => { for (let j = 0; j < n; j++) { const a = j / n * TAU, s = sin(a), q = cos(a), f = v => Math.sign(v) * abs(v) ** e; P.push(f(s) * w, y + (q > 0 ? f(q) * u : f(q) * d), z); } }); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  for (const [i, s] of [[0, 1], [S.length - 1, -1]]) { const m = P.length / 3; P.push(0, S[i][1] + (S[i][3] - S[i][4]) / 2, S[i][0] - s * 0.15 * (o.cap ?? 1)); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; s > 0 ? ix.push(m, a, b) : ix.push(m, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); k.geo(g.toNonIndexed(), 0, 0, 0, c, { of: 'gloss', shade: false, ...o });
}
// the same, with the scales of the body on it: cross-sections along z, or a limb along points with its radii
function hide(S, n, o = {}) {
  const P = [], K = [], ix = [], e = o.e ?? 0.86, f = v => Math.sign(v) * abs(v) ** e, m = n + 1; let L = 0; S.forEach(([z, y, w, u, d], i) => { if (i) L += hypot(z - S[i - 1][0], y - S[i - 1][1]); for (let j = 0; j <= n; j++) { const a = (j / n - 0.5) * TAU, q = cos(a); P.push(f(sin(a)) * w, y + (q > 0 ? f(q) * u : f(q) * d), z); K.push(200 - L * (o.fine ?? 1.25), 0.5 + (j / n - 0.5) * (o.round ?? 0.64)); } });
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * m + j, b = a + m; ix.push(a, b, a + 1, a + 1, b, b + 1); } const a = P.length / 3, l = S.length - 1; P.push(0, S[l][1], S[l][0] + 0.2, 0, S[0][1], S[0][0] - 0.2); K.push(90, 0.5, 90, 0.5); for (let j = 0; j < n; j++) { ix.push(a, l * m + j + 1, l * m + j); ix.push(a + 1, j, j + 1); } return shell(P, K, ix, m, S.length);
}
function limb(L, R, n, round = 0.6) {
  const cv = new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(...p))), q = (L.length - 1) * 4, P = [], K = [], ix = [], m = n + 1, t = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), p = new THREE.Vector3(), len = cv.getLength(); for (let i = 0; i <= q; i++) { const u = i / q, k = u * (R.length - 1), j0 = min(R.length - 2, floor(k)), r = lerp(R[j0], R[j0 + 1], smooth(0, 1, k - j0)); cv.getPoint(u, p); cv.getTangent(u, t); x.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); y.crossVectors(t, x); for (let j = 0; j <= n; j++) { const a = (j / n - 0.5) * TAU, s = sin(a) * r, c = -cos(a) * r; P.push(p.x + x.x * s + y.x * c, p.y + x.y * s + y.y * c, p.z + x.z * s + y.z * c); K.push(200 + u * len * 1.5, 0.5 + (j / n - 0.5) * round); } }
  for (let i = 0; i < q; i++) for (let j = 0; j < n; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, a + 1, b + 1, b); } return shell(P, K, ix, m, q + 1);
}
function shell(P, K, ix, m, rows) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sk', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(ix); g.computeVertexNormals(); const q = g.attributes.normal; for (let i = 0; i < rows; i++) { const a = i * m, b = a + m - 1, x = q.getX(a) + q.getX(b), y = q.getY(a) + q.getY(b), z = q.getZ(a) + q.getZ(b), l = hypot(x, y, z) || 1; q.setXYZ(a, x / l, y / l, z / l); q.setXYZ(b, x / l, y / l, z / l); } return g; }
const HIDE = {
  head: n => hide([[-3.4, 0.2, 3.3, 3.2, 3], [-1, 0.6, 4.2, 3.7, 3], [2, 0.9, 4.7, 4.1, 2.5], [4.6, 1, 4.3, 4, 2], [6.8, 0.9, 3.5, 2.9, 1.8], [9.2, 0.8, 2.9, 1.9, 1.7], [11.6, 0.8, 2.75, 1.8, 1.6], [13.8, 0.9, 3.15, 2.5, 1.6], [15.4, 1, 3.25, 2.8, 1.6], [16.7, 1, 2.6, 2.3, 1.4], [17.5, 0.9, 1.5, 1.3, 0.9]], n),
  jaw: n => hide([[-1.6, -0.4, 2.8, 1.2, 1.3], [2, -0.6, 3, 0.9, 1.5], [6, -0.7, 2.6, 0.7, 1.3], [10, -0.5, 2.2, 0.6, 1.1], [13, -0.2, 1.8, 0.6, 1.1], [14.6, 0, 1, 0.5, 0.8]], n, { round: 1 }),
  arm: n => limb([[0, 1.4, 0.4], [0, -1.8, -0.4], [0, -4.6, -1.7], [0, -6.6, -2.4]], [2.5, 2.75, 1.7, 1.25], n), claw: n => limb([[0, 0.4, -0.2], [0, -2.4, 1.2], [0, -5.4, 1.9]], [1.3, 1.15, 1.15], n),
};
const fang = (k, x, y, z, h, r, down, rz = 0) => k.at(x, y, z, { rx: down ? PI - 0.12 : 0.12, rz }, b => b.lathe(0, 0, 0, [[r, -0.2], [r * 0.86, h * 0.35], [r * 0.45, h * 0.75], [0.02, h]], '#fbf4e2', { of: 'gloss', n: 7, shade: false }));
const PART = {
  // looks to +z, the neck joins at the origin. About 21 studs long
  head(k, c) {
    const G = { of: 'gloss' }, sk = c.skin; for (let i = 0; i < 7; i++) k.leaf(0, 4.9 - i * 0.42 + (i > 4 ? (i - 4) * 0.36 : 0), 5.6 + i * 1.25, 2.7 - i * 0.12, 1.5 - i * 0.07, i % 2 ? c.gold : c.fin2, { ry: PI, up: 0.62, droop: 0.4, fold: 0.5, n: 3 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.tube([[s * (1.2 + i * 0.7), 3.6 - i * 0.6, 8.2 + i], [s * (1.5 + i * 0.6), 3.5 - i * 0.62, 10.2 + i * 0.6], [s * (1.2 + i * 0.7), 3.4 - i * 0.6, 12 + i * 0.4]], [0.12, 0.3, 0.1], c.dark, { ...G, bend: 3, n: 5 });
    // the roof of the mouth, lips and teeth
    loft(k, [[3, -1.2, 2.9, 0.4, 0.5], [9, -0.9, 2.6, 0.3, 0.5], [15, -0.75, 2.2, 0.3, 0.45], [16.8, -0.5, 1.3, 0.3, 0.3]], '#8a2430', { cap: 0.2 });
    for (const s of [-1, 1]) {
      k.tube([[s * 4.3, 0.4, 1.4], [s * 4.1, -1.3, 4], [s * 3.4, -0.75, 7.6], [s * 2.95, -0.95, 11], [s * 2.75, -0.4, 14.6], [s * 1.8, 0, 17], [0, 0.1, 18.1]], [0.5, 0.62, 0.55, 0.5, 0.55, 0.5, 0.45], c.gold, { ...G, bend: 3 });
      for (let i = 0; i < (k.low ? 4 : 7); i++) fang(k, s * (3.1 - i * 0.13), -0.85, 5.6 + i * 1.42, 0.95 + (i % 2) * 0.3, 0.3, true); fang(k, s * 2.35, -0.1, 15.6, 2.5, 0.5, true, s * 0.08); fang(k, s * 0.9, 0, 17.3, 0.9, 0.26, true);
      // nostrils, eyes, brows
      k.at(s * 1.8, 2.7, 16.1, { ry: s * 0.5, rx: -0.4 }, b => { b.ball(0, 0, 0, 2.6, 2.1, 2.3, c.gold, G); b.ring(s * 0.25, 0.1, 0.72, 0.62, c.gold, { ...G, t: 0.26 }); b.ball(s * 0.25, 0.1, 0.72, 0.95, 0.75, 0.4, '#2a0f10', { n: 8 }); }); if (s > 0) k.ball(0, 2, 17, 2.9, 2.3, 1.9, c.gold, G); k.tube([[s * 2.7, 2.2, 14.4], [s * 3.6, 2.8, 13], [s * 3.5, 3.9, 12.2], [s * 2.7, 3.9, 12.8]], [0.5, 0.5, 0.4, 0.2], c.gold, { ...G, bend: 4 });
      k.at(s * 3.55, 3.1, 6.6, { ry: s * 0.66, s: 1.35 }, b => { b.ball(0, -0.1, -0.55, 2.7, 2.2, 2, sk, G); b.ball(0, 0, 0.12, 2.05, 1.85, 1.7, c.eye, { ...G, glow: 0.85, shade: false }); b.ball(0, 0, 0.72, 0.42, 1.5, 0.7, '#180d08', { ...G, n: 8, shade: false }); b.tube([[-1.35, 0.35, 0.5], [0, 1.15, 0.95], [1.4, 0.75, 0.35]], [0.3, 0.45, 0.25], c.dark, { ...G, bend: 3 }); b.tube([[-1.3, -0.3, 0.5], [0, -1.05, 0.7], [1.3, -0.4, 0.3]], [0.22, 0.32, 0.2], c.gold, { ...G, bend: 3 }); });
      for (let i = 0; i < 5; i++) k.leaf(s * (2.7 + i * 0.35), 4.5 - i * 0.12, 7.4 - i * 0.8, 3.9 - i * 0.3, 1.2, i % 2 ? c.fin2 : c.gold, { ry: s * (1.9 + i * 0.2), up: 0.75 - i * 0.06, droop: 0.35, fold: 0.5, n: 4 });
      // antlers
      k.tube([[s * 1.9, 4.3, 1.6], [s * 2.7, 7.2, 0.2], [s * 3.9, 9.9, -2.6], [s * 4.4, 12.2, -6.6], [s * 3.8, 14.6, -10]], [0.85, 0.72, 0.6, 0.42, 0.1], c.horn, { ...G, bend: 5 }); k.tube([[s * 2.6, 6.8, 0.4], [s * 4.4, 8.4, 2], [s * 5.4, 10.6, 2.6]], [0.5, 0.36, 0.08], c.horn, { ...G, bend: 4 }); k.tube([[s * 3.7, 9.4, -2], [s * 6.2, 11, -1.8], [s * 7.1, 13.2, -2.6]], [0.45, 0.33, 0.07], c.horn, { ...G, bend: 4 }); k.tube([[s * 4.3, 11.6, -5.4], [s * 6.4, 13, -6], [s * 6.9, 15, -7.6]], [0.36, 0.26, 0.06], c.horn, { ...G, bend: 4 }); for (let i = 0; i < 3; i++) k.ring(s * (1.95 + i * 0.22), 4.6 + i * 0.8, 1.45 - i * 0.36, 0.86 - i * 0.03, c.horn2, { ...G, rx: PI / 2 - 0.4, t: 0.16 });
      // ears and the frill of fins behind the cheeks
      k.leaf(s * 4, 3.6, 0.6, 5.4, 2.6, sk, { ry: s * 2.05, up: 0.35, droop: 0.4, fold: 0.7, n: 4 }); k.leaf(s * 4.1, 3.5, 0.75, 4.2, 1.4, c.beard, { ry: s * 2.05, up: 0.42, droop: 0.4, fold: 0.5, n: 4 });
      for (let i = 0; i < 6; i++) k.leaf(s * (4 - abs(i - 2) * 0.12), 2.6 - i * 1.05, 0.2 + (i % 2) * 0.5, 6.4 - abs(i - 2) * 0.7, 2.1, i % 2 ? c.fin2 : c.fin, { ry: s * (2.15 + (i % 2) * 0.14), up: 0.42 - i * 0.24, droop: 0.2, fold: 0.45, n: 4 });
    }
    for (let i = 0; i < (k.low ? 11 : 24); i++) { const a = (i % 8 - 3.5) / 3.5, r = floor(i / 8); k.leaf(a * 3, 3.9 - abs(a) * 1.9 + r * 0.25, -0.4 - r * 1.1, 7.8 - abs(a) * 1.6 + (i % 3) * 0.9, 1.7, (i + r) % 3 ? c.fin : c.fin2, { ry: PI - a * 0.75, up: 0.5 - r * 0.16, droop: 0.85, fold: 0.4, n: 4 }); }
  },
  jaw(k, c) {
    const G = { of: 'gloss' }; loft(k, [[0, 0.1, 2.3, 0.3, 0.4], [7, 0, 2, 0.25, 0.4], [12.4, 0.2, 1.3, 0.2, 0.3]], '#7c1f2b', { cap: 0.2 });
    k.tube([[0, 0.3, 0], [0, 0.9, 5], [0, 0.7, 9], [0.3, 1.3, 12.4]], [1.2, 1.25, 0.9, 0.2], '#d2475a', { ...G, bend: 4, squash: 0.4 }); for (const s of [-1, 1]) { k.tube([[s * 2.9, 0.2, 0], [s * 2.75, 0.15, 4], [s * 2.3, 0.15, 9], [s * 1.6, 0.45, 13], [0, 0.6, 14.8]], [0.4, 0.46, 0.42, 0.4, 0.36], c.gold, { ...G, bend: 3 }); for (let i = 0; i < (k.low ? 4 : 6); i++) fang(k, s * (2.6 - i * 0.16), 0.3, 2.6 + i * 1.55, 0.85 + (i % 2) * 0.25, 0.27, false); fang(k, s * 1.5, 0.5, 12.9, 2, 0.42, false, -s * 0.1); }
    for (let i = 0; i < (k.low ? 6 : 13); i++) { const a = (i % 5 - 2) / 2, r = floor(i / 5); k.leaf(a * 1.7, -1.4, 11.6 - r * 3, 5.6 - abs(a) * 1.2 - r * 0.6, 1.2, i % 3 ? c.beard : c.fin2, { ry: PI + a * 0.8, up: -0.85, droop: -0.5, fold: 0.4, n: 4 }); }
  },
  arm(k, c) { const G = { of: 'gloss' }; k.ball(0, -6.5, -2.4, 2.7, 2.7, 2.7, c.gold, G); for (let i = 0; i < 4; i++) k.leaf(0, -0.6 - i * 1.5, -1.9 - i * 0.3, 4.4 - i * 0.6, 1.5, i % 2 ? c.fin2 : c.fin, { ry: PI, up: 0.35, droop: 0.6, fold: 0.4, n: 3 }); },
  claw(k, c) { const G = { of: 'gloss' }; for (let i = 0; i < 2; i++) k.ring(0, -3.9 - i * 0.9, 1.5 + i * 0.25, 1.22, c.gold, { ...G, rx: PI / 2 - 0.3, t: 0.2 }); k.ball(0, -6, 2.4, 2.7, 1.8, 3, c.skin, G); for (let i = 0; i < 5; i++) { const back = i === 4, a = back ? PI : (i - 1.5) * 0.46, x = sin(a), z = cos(a), L = back ? 0.8 : 1; k.tube([[x * 0.8, -6, 2.4 + z * 0.9], [x * 2.6 * L, -5.7, 2.4 + z * 2.6 * L], [x * 3.6 * L, -6.9, 2.4 + z * 3.8 * L]], [0.72, 0.58, 0.5], c.skin, { ...G, bend: 3, n: 7 }); k.tube([[x * 3.5 * L, -6.7, 2.4 + z * 3.7 * L], [x * 4.5 * L, -7.4, 2.4 + z * 4.8 * L], [x * 4.5 * L, -9, 2.4 + z * 4.9 * L]], [0.5, 0.36, 0.05], c.horn, { ...G, bend: 3, n: 6 }); } },
  tail(k, c) { for (let i = 0; i < (k.low ? 9 : 19); i++) { const a = i * 2.4, r = i / 19; k.leaf(sin(a) * 0.5, cos(a) * 0.5, -r * 1.2, 12.5 - r * 5, 2.7 - r * 0.8, [c.fin, c.fin2, c.beard][i % 3], { ry: PI + sin(a) * (0.16 + r * 0.55), up: cos(a) * (0.14 + r * 0.5), droop: 0.25, fold: 0.35, n: 5 }); } },
  fin(k, c) { const S = (a, b, t, c) => { const q = new THREE.Shape(); q.moveTo(-2.6 * a, -0.6); q.quadraticCurveTo(-1.6 * a, 3.2 * b, -6.2 * a, 6.4 * b); q.quadraticCurveTo(0.4 * a, 5.2 * b, 1.7 * a, -0.6); q.closePath(); k.plate(q, t, 0, 0, 0.4, c, { ry: -PI / 2, of: 'cloth', cut: 0.05, curve: k.low ? 3 : 6 }); }; S(1, 1, 0.24, c.fin); S(0.62, 0.6, 0.42, c.fin2); S(0.3, 0.32, 0.56, c.gold); },
  lock(k, c) { k.leaf(0, 0, 0, 8.4, 1.8, c.fin, { ry: PI, up: 0.36, droop: 0.7, fold: 0.4, n: 4 }); k.leaf(0, 0.2, 0.5, 5.4, 1, c.fin2, { ry: PI, up: 0.42, droop: 0.6, fold: 0.4, n: 3 }); },
};

// ---------------- the dragon ----------------
export function createDragon(scene, { kind = 'king', low = false, still = false } = {}) {
  const c = KINDS[kind], root = new THREE.Group(), kit = createKit({ still: true, low }), { m: mat, u } = skin(kind, still), sides = low ? 9 : 16, body = pipe(N, sides, mat), whisk = [0, 1].map(() => pipe(12, 5, new THREE.MeshLambertMaterial({ color: c.gold }), true)), junk = [mat]; root.add(body.mesh, kit.root, whisk[0].mesh, whisk[1].mesh); scene.add(root); body.mesh.castShadow = true; for (let i = 0; i < N; i++) for (let j = 0; j <= sides; j++) body.S[(i * (sides + 1) + j) * 2] = i * GAP; whisk.forEach(w => junk.push(w.mesh.material));
  const head = new THREE.Group(), jaw = new THREE.Group(); kit.root.add(head); head.add(jaw); jaw.position.set(0, -1.7, 1.4); const make = (n, parent, o) => { const m = kit.moving(b => PART[n](b, c), { parent, ...o }); m.castShadow = true; return m; }; make('head', head); make('jaw', jaw); const scaled = (n, parent) => { const m = new THREE.Mesh(HIDE[n](low ? 12 : 22), mat); m.castShadow = true; m.frustumCulled = false; parent.add(m); junk.push(m.geometry); return m; }; scaled('head', head); scaled('jaw', jaw); let legs0 = null;
  const legs = [[15, -1], [15, 1], [52, -1], [52, 1]].map(([at, s], i) => { const a = new THREE.Group(), b = new THREE.Group(); kit.root.add(a); a.add(b); b.position.set(0, -6.3, -2.3); if (i) { a.add(legs0[0].clone(), legs0[2].clone()); b.add(legs0[1].clone(), legs0[3].clone()); } else legs0 = [make('arm', a), make('claw', b), scaled('arm', a), scaled('claw', b)]; return { at, s, a, b, i }; }); const tail = make('tail', kit.root);
  // fins along the back and a mane behind the head: one model each, many copies
  const many = (n, count) => { const m = kit.moving(b => PART[n](b, c)); m.removeFromParent(); const q = new THREE.InstancedMesh(m.geometry, m.material, count); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.castShadow = !low; root.add(q); return q; };
  const step = low ? 3 : 2, fins = many('fin', floor((N - 12) / step)), LOCKS = low ? 14 : 34, locks = many('lock', LOCKS); kit.finish();
  const X = new Float32Array(N * 3), U = new Float32Array(N * 3), T = new Float32Array(N * 3), W = [0, 1].map(() => new Float32Array(36)), v = new THREE.Vector3(), a = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, 1), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), look = new THREE.Vector3();
  let mode = 'under', M = { side: 1, seed: 0, z: 0 }, age = 0, open = 0, fresh = true, hit = 0, seen = true;
  const D = { root, head, X, U, get mode() { return mode; }, get age() { return age; }, get seen() { return seen; }, mouth: new THREE.Vector3(), way: dir, at: head.position,
    // a move begins (t: how long ago). The body glides over from where it is
    go(name, m = {}, t = 0) { mode = SHAPE[name] ? name : 'under'; M = { side: 1, seed: 0, z: 0, ...m }; age = t; }, now: () => M,
    place() { fresh = true; }, flash(k = 1) { hit = max(hit, still ? 0.4 * k : k); }, wet(k) { u.wet.value = k; },
    tick(dt, t, { jaw: J = 0.12, gaze = null } = {}) {
      age += dt; hit = max(0, hit - dt * 3.2); u.hit.value = hit; const f = SHAPE[mode], k = fresh ? 1 : 1 - exp(-dt * (mode === 'slam' && age > 3.5 && age < 4.4 ? 26 : 3.4)); for (let i = 0; i < N; i++) { f(v, i * GAP, age, M); const j = i * 3; X[j] += (v.x - X[j]) * k; X[j + 1] += (v.y - X[j + 1]) * k; X[j + 2] += (v.z - X[j + 2]) * k; }
      // the joints keep their distance, and no sharp corners
      if (!fresh) for (let n = 0; n < 2; n++) for (let i = 1; i < N; i++) { const j = i * 3, x = X[j] - X[j - 3], y = X[j + 1] - X[j - 2], z = X[j + 2] - X[j - 1], l = hypot(x, y, z) || 1e-4, w = l > GAP ? GAP / l : l < GAP * 0.72 ? GAP * 0.72 / l : 1; X[j] = X[j - 3] + x * w; X[j + 1] = X[j - 2] + y * w; X[j + 2] = X[j - 1] + z * w; }
      seen = false; for (let i = 0; i < N; i += 3) if (X[i * 3 + 1] > -13) { seen = true; break; } root.visible = seen; if (!seen) { fresh = false; return; }
      // which way each ring looks
      for (let i = 0; i < N; i++) { const p = max(0, i - 1) * 3, n = min(N - 1, i + 1) * 3; v.set(X[p] - X[n], X[p + 1] - X[n + 1], X[p + 2] - X[n + 2]); if (v.lengthSq() < 1e-6) v.set(0, 0, 1); v.normalize(); T[i * 3] = v.x; T[i * 3 + 1] = v.y; T[i * 3 + 2] = v.z; }
      const g = gaze || (GAZE[mode] ? GAZE[mode](look, age, M) : null); v.set(T[0], T[1], T[2]); if (g) { a.set(g.x - X[0], g.y - X[1], g.z - X[2]).normalize(); v.lerp(a, mode === 'coil' ? 0.9 : 0.94).normalize(); } dir.lerp(v, fresh ? 1 : 1 - exp(-dt * (mode === 'slam' ? 12 : 5))).normalize();
      up.set(0, 1, 0).addScaledVector(dir, -dir.y); if (up.lengthSq() < 0.02) up.set(0, 0, 1); up.normalize(); const bank = mode === 'fly' || mode === 'storm' || mode === 'ride' ? 0 : 1; a.copy(up);
      for (let i = 0; i < N; i++) { const j = i * 3; v.set(T[j], T[j + 1], T[j + 2]); up.addScaledVector(v, -up.dot(v)); if (up.lengthSq() < 1e-4) up.set(0, 1, 0).addScaledVector(v, -v.y); up.normalize(); const w = max(0, 0.75 - abs(v.y)) * 0.22 * (mode === 'coil' ? 0 : bank ? 1 : 3); if (w && up.y < -0.6) { side.crossVectors(up, v); up.addScaledVector(side, 0.6); } up.y += w; if (mode === 'coil' && i > 14) { up.x += (X[j] - 0) * 0.02; up.y += (X[j + 1] - 14) * 0.02; } up.addScaledVector(v, -up.dot(v)).normalize(); U[j] = up.x; U[j + 1] = up.y; U[j + 2] = up.z; side.crossVectors(up, v); body.ring(i, X[j], X[j + 1], X[j + 2], up.x, up.y, up.z, side.x, side.y, side.z, thick(i * GAP) * (1 + (still ? 0 : 0.012 * sin(t * 2 - i * 0.3)))); } body.done();
      // the head
      up.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); side.crossVectors(up, dir); mx.makeBasis(side, up, dir); head.quaternion.setFromRotationMatrix(mx); head.position.set(X[0], X[1], X[2]).addScaledVector(dir, 1.6); if (!still) head.rotateZ(sin(t * 0.9) * 0.05); open += (J - open) * min(1, dt * 7); jaw.rotation.x = open; head.updateMatrixWorld(true); D.mouth.set(0, -1.2, 15).applyMatrix4(head.matrixWorld);
      // claws: they row when it swims or flies, and hold on when it winds itself around the ship
      for (const l of legs) { const j = l.at * 3; dir2(l, j); const w = still ? 0 : sin(t * 1.9 + l.i * 1.7); l.a.rotateX((mode === 'coil' ? 0.2 : 0.7) + w * 0.26); l.a.rotateZ(l.s * (0.35 + w * 0.08)); l.b.rotation.x = -0.75 - w * 0.3; }
      { const j = (N - 1) * 3; basis(j); tail.position.set(X[j], X[j + 1], X[j + 2]); tail.quaternion.setFromRotationMatrix(mx); if (!still) { tail.rotateY(sin(t * 2.3) * 0.24); tail.rotateX(sin(t * 1.7) * 0.14); } }
      for (let i = 0; i < fins.count; i++) { const n = 9 + i * step, j = n * 3, r = thick(n * GAP); basis(j); v.set(X[j], X[j + 1], X[j + 2]).addScaledVector(up, r * 0.96); q.setFromRotationMatrix(mx); if (!still) q.multiply(q2.setFromEuler(e.set(sin(t * 2.1 - n * 0.4) * 0.12, 0, sin(t * 1.6 - n * 0.35) * 0.1))); const s = 0.42 + r * 0.115; mx.compose(v, q, a.set(s, s, s)); fins.setMatrixAt(i, mx); } fins.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < LOCKS; i++) { const n = i / LOCKS * 9, k0 = floor(n), j = k0 * 3, r = thick(n * GAP) * 0.93, w = ((i * 0.618) % 1 - 0.5) * 3.4; basis(j); v.set(X[j], X[j + 1], X[j + 2]).addScaledVector(up, cos(w) * r).addScaledVector(side, sin(w) * r); q.setFromRotationMatrix(mx).multiply(q2.setFromEuler(e.set(0, 0, -w))); if (!still) q.multiply(q2.setFromEuler(e.set(sin(t * 2.4 - i) * 0.12, sin(t * 1.8 + i * 1.3) * 0.12, 0))); const s = 0.8 + (i % 4) * 0.12; mx.compose(v, q, a.set(s, s, s)); locks.setMatrixAt(i, mx); } locks.instanceMatrix.needsUpdate = true;
      // the two long whiskers
      W.forEach((w, n) => { const s = n ? 1 : -1; v.set(s * 2.9, 2, 15.6).applyMatrix4(head.matrixWorld); w[0] = v.x; w[1] = v.y; w[2] = v.z; for (let i = 1; i < 12; i++) { const j = i * 3; a.set(s * (0.9 - i * 0.045), 0.42 - i * 0.075 + (still ? 0 : sin(t * 2.2 - i * 0.55 + n) * 0.34), -0.35 - i * 0.05).normalize().applyQuaternion(head.quaternion); v.set(w[j - 3], w[j - 2], w[j - 1]).addScaledVector(a, 1.9); const kk = fresh ? 1 : 1 - exp(-dt * (13 - i * 0.7)); w[j] += (v.x - w[j]) * kk; w[j + 1] += (v.y - w[j + 1]) * kk; w[j + 2] += (v.z - w[j + 2]) * kk; }
        for (let i = 0; i < 12; i++) { const p = max(0, i - 1) * 3, m = min(11, i + 1) * 3; a.set(w[m] - w[p], w[m + 1] - w[p + 1], w[m + 2] - w[p + 2]).normalize(); side.set(a.z, 0, -a.x); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); up.crossVectors(a, side); whisk[n].ring(i, w[i * 3], w[i * 3 + 1], w[i * 3 + 2], up.x, up.y, up.z, side.x, side.y, side.z, 0.42 * (1 - i / 11.6), 1); } whisk[n].done(); });
      fresh = false;
    },
    // where a ray meets it: how far, and how far behind the head
    ray(o, d, far = 400) { if (!seen) return null; let best = null; const see = (x, y, z, r, s) => { const X1 = x - o.x, Y1 = y - o.y, Z1 = z - o.z, b = X1 * d.x + Y1 * d.y + Z1 * d.z; if (b < -r || b > far) return; const h = X1 * X1 + Y1 * Y1 + Z1 * Z1 - b * b; if (h > r * r) return; const l = max(0, b - sqrt(r * r - h)); if (l < far && (!best || l < best.dist)) best = { dist: l, s }; }; a.copy(dir).multiplyScalar(8).add(head.position); see(a.x, a.y + 0.6, a.z, 6.2, -8); see(head.position.x, head.position.y + 1.5, head.position.z, 6, 0); for (let i = 1; i < N; i++) if (X[i * 3 + 1] > -8) see(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], thick(i * GAP) + 1.1, i * GAP); return best; },
    // the nearest point of it, for swords
    near(p, r = 9) { if (!seen) return null; let b = null, l = r; for (let i = 0; i < N; i++) { const d = hypot(X[i * 3] - p.x, X[i * 3 + 1] - p.y, X[i * 3 + 2] - p.z) - thick(i * GAP); if (d < l) { l = d; b = { dist: d, s: i * GAP, x: X[i * 3], y: X[i * 3 + 1], z: X[i * 3 + 2] }; } } return b; },
    seat(o, n = 5) { const j = n * 3, r = thick(n * GAP); o.set(X[j] + U[j] * r, X[j + 1] + U[j + 1] * r, X[j + 2] + U[j + 2] * r); return o; }, dir: () => dir,
    dispose() { root.removeFromParent(); kit.dispose(); fins.dispose(); locks.dispose(); body.g.dispose(); whisk.forEach(w => w.g.dispose()); junk.forEach(j => j.dispose()); },
  };
  function basis(j) { dirT.set(T[j], T[j + 1], T[j + 2]); up.set(U[j], U[j + 1], U[j + 2]); side.crossVectors(up, dirT); mx.makeBasis(side, up, dirT); }
  function dir2(l, j) { basis(j); const r = thick(l.at * GAP); l.a.position.set(X[j], X[j + 1], X[j + 2]).addScaledVector(side, l.s * r * 0.72).addScaledVector(up, -r * 0.42); l.a.quaternion.setFromRotationMatrix(mx); }
  return D;
}
const dirT = new THREE.Vector3();

// ---------------- fire from its mouth ----------------
// a stream that gets wider, drawn as a cone the fire runs through
export function createBreath(scene, { low = false } = {}) {
  const n = 14, m = low ? 9 : 14, P = [], Q = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { P.push(0, 0, 0); Q.push(i / n, j / m); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(ix);
  const u = { t: AIR.uTime, A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3() }, k: { value: 0 }, r0: { value: 0.9 }, r1: { value: 7 }, c0: { value: new THREE.Color('#fff2b8') }, c1: { value: new THREE.Color('#ff9a2e') }, c2: { value: new THREE.Color('#d6351a') } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec3 A, B, C; uniform float r0, r1, t, k; varying vec2 q; varying float f; void main() { q = uv; float s = uv.x, v = 1.0 - s; vec3 p = v * v * A + 2.0 * v * s * C + s * s * B; vec3 d = normalize( 2.0 * v * ( C - A ) + 2.0 * s * ( B - C ) ); vec3 x = normalize( cross( d, vec3( 0.02, 1.0, 0.03 ) ) ), y = cross( x, d ); float a = uv.y * 6.28318; vec3 o = x * cos( a ) + y * sin( a ); float r = mix( r0, r1, pow( s, 0.8 ) ) * ( 0.86 + 0.14 * sin( a * 3.0 + t * 17.0 - s * 14.0 ) ) * ( 0.4 + 0.6 * k ); p += o * r; f = abs( dot( normalize( cameraPosition - p ), o ) ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `varying vec2 q; varying float f; uniform float t, k; uniform vec3 c0, c1, c2; float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); } float n( vec2 p ) { vec2 i = floor( p ), g = p - i; g = g * g * ( 3.0 - 2.0 * g ); return mix( mix( h( i ), h( i + vec2( 1.0, 0.0 ) ), g.x ), mix( h( i + vec2( 0.0, 1.0 ) ), h( i + 1.0 ), g.x ), g.y ); }
      void main() { float w = abs( q.y - 0.5 ) * 2.0, a = n( vec2( q.x * 7.0 - t * 9.0, w * 5.0 ) ), b = n( vec2( q.x * 17.0 - t * 15.0, w * 11.0 + 5.0 ) ), s = a * 0.65 + b * 0.35 + 0.42 - q.x * 0.55 + f * 0.35; float e = smoothstep( 0.42, 0.8, s ) * smoothstep( 0.0, 0.03, q.x ) * ( 1.0 - smoothstep( 0.86, 1.0, q.x ) ); vec3 c = mix( c2, c1, smoothstep( 0.5, 0.86, s ) ); c = mix( c, c0, smoothstep( 0.92, 1.3, s + 0.25 * ( 1.0 - smoothstep( 0.0, 0.3, q.x ) ) ) ); e *= k * ( 0.35 + 0.65 * f ); gl_FragColor = vec4( c * e, e * 0.75 );
      #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh); let k = 0; return { mesh, set(from, to, on, dt) { k += ((on ? 1 : 0) - k) * min(1, dt * 6); u.k.value = k; mesh.visible = k > 0.03; if (!mesh.visible) return; u.A.value.copy(from); u.B.value.lerp(to, u.k.value < 0.2 ? 1 : min(1, dt * 8)); u.C.value.copy(from).lerp(to, 0.5); u.C.value.y += from.distanceTo(to) * 0.05; }, tint(a, b, c) { u.c0.value.set(a); u.c1.value.set(b); u.c2.value.set(c); }, wide(v) { u.r1.value = v; }, get on() { return k; }, dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}
