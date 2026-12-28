// Bunny Shooter: what the guns are built with. Everything is measured in millimetres on the real thing: x points to the
// muzzle, y up, z to the gun's right side (the one the cases come out of). A gun is made of parts that can move (slide,
// magazine, trigger ...); each part becomes one mesh. The surfaces (steel, wood, polymer ...) are drawn by the shader, so
// they stay sharp when the gun is right in front of the camera.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { lit, plain, sloped } from '../ocrng/card.js';

const { sin, cos, min, max, abs, hypot, PI } = Math, TAU = PI * 2;

// name: [color, metal, rough, kind, how much the edges are worn, what shows where they are]
const S = { smooth: 0, wood: 1, grain: 2, checker: 3, brushed: 4, paint: 5, cloth: 6 };
export const FINISH = {
  black: ['#43464b', .85, .46, S.smooth, .5, '#8d9096'], steel: ['#6d7177', .95, .38, S.smooth, .55, '#b4b7bd'], blued: ['#3c4049', .9, .38, S.smooth, .6, '#8f949d'],
  park: ['#4a4c50', .75, .58, S.grain, .5, '#8f9298'], bright: ['#a9adb4', 1, .24, S.brushed, .4, '#eceef2'], chrome: ['#c9ccd2', 1, .17, S.brushed, .3, '#ffffff'], anod: ['#36383d', .6, .5, S.grain, .5, '#83868c'],
  poly: ['#202226', 0, .6, S.grain, .3, '#3a3c41'], grip: ['#1b1c1f', 0, .7, S.checker, .3, '#34363a'], rubber: ['#17181a', 0, .85, S.grain, .1, '#2a2b2d'],
  wood: ['#7d4a28', 0, .52, S.wood, .35, '#a87a4c'], walnut: ['#5d3b22', 0, .55, S.wood, .35, '#8d6844'], olive: ['#4c5236', .1, .66, S.paint, .6, '#8b8f84'], tan: ['#8b7a58', .1, .66, S.paint, .6, '#b5ab96'],
  skin: ['#c98f6b', 0, .62, S.smooth, 0, '#c98f6b'], sleeve: ['#8c2028', 0, .92, S.grain, 0, '#8c2028'], hull: ['#a3241c', 0, .42, S.smooth, .1, '#c4564e'],
  brass: ['#c9973e', 1, .27, S.smooth, .3, '#f3cf86'], copper: ['#b0623a', 1, .3, S.smooth, .2, '#e59a72'], hole: ['#050506', 0, .95, S.smooth, 0, '#050506'], dark: ['#101114', .4, .7, S.smooth, 0, '#303236'],
  glass: ['#1a2c3f', .9, .06, S.smooth, 0, '#1a2c3f'], amber: ['#5a2a10', .9, .06, S.smooth, 0, '#5a2a10'], red: ['#c8281c', 0, .5, S.smooth, 0, '#c8281c'], white: ['#e9e9e6', 0, .5, S.smooth, 0, '#e9e9e6'], lime: ['#7dff6a', 0, .4, S.smooth, 0, '#7dff6a'], canvas: ['#5b5a43', 0, .95, S.cloth, 0, '#5b5a43'],
};

// ---------------- the material ----------------
const HEAD = `
varying vec4 vK; varying vec3 vO; varying vec3 vEdge; varying float vKind;
float gh( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float gn( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f );
  return mix( mix( mix( gh( i ), gh( i + vec3( 1, 0, 0 ) ), f.x ), mix( gh( i + vec3( 0, 1, 0 ) ), gh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( gh( i + vec3( 0, 0, 1 ) ), gh( i + vec3( 1, 0, 1 ) ), f.x ), mix( gh( i + vec3( 0, 1, 1 ) ), gh( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
float seen( float size ) { float w = max( length( dFdx( vO ) ), length( dFdy( vO ) ) ); return 1. - smoothstep( .3, .9, w / size ); }
// Wood, cut out of a trunk that lies along the gun and a little askew: rings (each one gets darker towards its edge and then
// starts over light), fibres, and pores, the short dark slits that show wherever wood is cut open
struct Wood { float late, id, fibre, fine, pore, blotch; };
Wood woodAt( vec3 p ) {
  Wood w; vec3 q = p + vec3( 0., p.x * .045, p.x * .03 ); q.yz += ( vec2( gn( q * vec3( .011, .03, .03 ) ), gn( q * vec3( .009, .034, .034 ) + 40. ) ) - .5 ) * 24. + ( vec2( gn( q * vec3( .05, .12, .12 ) + 11. ), gn( q * vec3( .045, .12, .12 ) + 70. ) ) - .5 ) * 2.6;
  float r = length( q.yz + vec2( 74., 31. ) ), t = r / 3.1 + gn( vec3( r * .11, 3., 8. ) ) * 5., f = fract( t ), far = smoothstep( .3, .95, fwidth( r / 3.1 ) ); w.id = gh( vec3( floor( t ), 5., 2. ) );
  w.late = mix( smoothstep( .1, .93, f ) * ( 1. - smoothstep( .94, 1., f ) ), .4, far );
  w.fibre = gn( vec3( p.x * .028, q.y * 1.9, q.z * 1.9 ) ); w.fine = mix( .5, gn( vec3( p.x * .1, q.y * 6.5, q.z * 6.5 ) ), seen( .2 ) );
  vec3 c = vec3( p.x / 5.5, q.y / .42, q.z / .42 ); vec2 id = floor( c.yz ); c.x += gh( vec3( id, 1. ) ) * 7.; vec3 k = fract( c ); float on = step( .72 - w.late * .22, gh( vec3( floor( c.x ), id ) ) );
  w.pore = on * smoothstep( 0., .16, k.x ) * smoothstep( 1., .7, k.x ) * smoothstep( .5, .28, length( k.yz - .5 ) ) * seen( .5 );
  w.blotch = gn( p * vec3( .013, .035, .035 ) + 21. ); return w;
}
// how far the surface stands out, in millimetres
float bumps( vec3 p, float k ) {
  if ( k < .5 ) return gn( p * vec3( 1.1, 1.6, 1.6 ) ) * .02 * seen( .9 );
  if ( k < 1.5 ) { Wood w = woodAt( p ); return - w.pore * .16 - w.late * .05 * seen( 1. ) + w.fibre * .07 * seen( .6 ) + w.fine * .035; }
  if ( k < 2.5 ) return gn( p * 2.3 ) * .16 * seen( .5 );
  if ( k < 3.5 ) { vec2 q = vec2( p.x + p.y, p.x - p.y ) / 2.5; vec2 f = abs( fract( q ) - .5 ) * 2.; return -( max( f.x, f.y ) ) * .55 * seen( 1.2 ); }
  if ( k < 4.5 ) return gn( vec3( p.x * .05, p.y * 5., p.z * 5. ) ) * .025 * seen( .25 );
  if ( k < 5.5 ) return gn( p * 1.4 ) * .1 * seen( .7 );
  return sin( p.x * 5. ) * sin( p.y * 5. ) * .2 * seen( .8 );
}
`;
const COLOR = `
{
  float k = vKind, wear = vK.z; vec3 p = vO; float a = gn( p * .045 + 3. ), b = gn( p * .32 ), c = gn( p * vec3( .5, 1.7, 1.7 ) + 9. );
  float dry = 0.;
  if ( k > .5 && k < 1.5 ) {
    Wood w = woodAt( p ); vec3 mid = diffuseColor.rgb, deep = mid * vec3( .34, .29, .27 ), pale = mix( mid * 1.55, vec3( dot( mid, vec3( .33 ) ) * 1.9 ), .28 );
    vec3 q = mix( pale, mid, .3 + .5 * w.id ); q = mix( q, deep, w.late * ( .38 + .5 * w.id ) ); q *= .8 + .4 * w.fibre; q *= .86 + .28 * w.fine; q = mix( q, deep, smoothstep( .56, .86, w.blotch ) * .45 ); q = mix( q, deep * .45, w.pore * .85 );
    float dent = smoothstep( .84, .9, gn( p * vec3( .1, .3, .3 ) + 90. ) ) * .16; diffuseColor.rgb = q * ( 1. - dent ); dry = w.pore * .3 + w.fine * .16 + ( 1. - w.late ) * .06 + dent * .3;
  }
  else diffuseColor.rgb *= .93 + .1 * a + .05 * b;
  float edge = wear * ( .35 + .65 * smoothstep( .4, .75, gn( p * .11 + 7. ) * .7 + c * .3 ) );
  float scratch = ( k < .5 || k > 4.5 ) ? smoothstep( .975, .998, gn( vec3( p.x * .16 + p.y * .09, p.y * 1.9 - p.x * .55, p.z * .3 ) ) ) * .16 * seen( .6 ) : 0.;
  gWorn = clamp( edge + scratch * step( .01, vK.x ), 0., 1. ); diffuseColor.rgb = mix( diffuseColor.rgb, vEdge, gWorn );
  if ( k > .5 && k < 1.5 ) gWorn *= .5;
  gSmudge = ( a - .5 ) * .16 + ( b - .5 ) * .06 + dry;
}
`;
const BUMP = `
{ float h0 = bumps( vO, vKind ); vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 ) * faceDirection;
  float mm = length( dFdx( vO ) ) / max( 1e-6, length( sx ) ); vec3 grad = sign( det ) * ( dFdx( h0 ) * r1 + dFdy( h0 ) * r2 ) / max( mm, 1e-6 ); normal = normalize( abs( det ) * normal - grad ); }
`;
let mat = null;
export function gunMaterial() {
  if (mat) return mat;
  mat = lit({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1 });
  if (plain()) return mat;
  sloped(mat);
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK; attribute vec3 aE; varying vec4 vK; varying vec3 vO; varying vec3 vEdge; varying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vO = position; vEdge = aE; vKind = floor( aK.w + .5 );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + '\nfloat gWorn, gSmudge;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vK.y + gSmudge - gWorn * .1, .05, 1. );')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp( vK.x + gWorn * step( .05, vK.x ), 0., 1. );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP);
  };
  mat.customProgramCacheKey = () => 'bunny-gun';
  return mat;
}
export const forgetMaterial = () => { if (mat) mat.dispose(); mat = null; };

// ---------------- shapes ----------------
// An outline from corners: [x, y, r] (r: how round that corner is). turn: more than two points per round corner
export function outline(pts, soft = 5) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i]; if (!r) { out.push([x, y]); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], da = hypot(a[0] - x, a[1] - y), db = hypot(b[0] - x, b[1] - y), ka = min(r, da * .499) / da, kb = min(r, db * .499) / db;
    const p = [x + (a[0] - x) * ka, y + (a[1] - y) * ka], q = [x + (b[0] - x) * kb, y + (b[1] - y) * kb], m = r > 12 ? soft + 4 : r > 3 ? soft : 3;
    for (let k = 0; k <= m; k++) { const t = k / m, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * x + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]); }
  }
  return out;
}
const shapeOf = (pts, C = THREE.Shape) => new C(pts.map(p => new THREE.Vector2(p[0], p[1])));
const circle = (x, y, r, n = 20) => Array.from({ length: n }, (_, k) => [x + cos(k / n * TAU) * r, y + sin(k / n * TAU) * r]);

// Normals that are round where the surface turns a little and sharp where it turns a lot
function smooth(pos, crease = .82) {
  const n = pos.length / 9, fn = new Float32Array(n * 3), at = new Map(), out = new Float32Array(pos.length);
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
    fn[i * 3] = ay * bz - az * by; fn[i * 3 + 1] = az * bx - ax * bz; fn[i * 3 + 2] = ax * by - ay * bx;
    for (let v = 0; v < 3; v++) { const k = `${Math.round(pos[o + v * 3] * 40)},${Math.round(pos[o + v * 3 + 1] * 40)},${Math.round(pos[o + v * 3 + 2] * 40)}`; let l = at.get(k); if (!l) at.set(k, l = []); l.push(i); }
  }
  const len = i => hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]) || 1e-9;
  for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) {
    const o = i * 9 + v * 3, k = `${Math.round(pos[o] * 40)},${Math.round(pos[o + 1] * 40)},${Math.round(pos[o + 2] * 40)}`, li = len(i); let x = 0, y = 0, z = 0;
    for (const j of at.get(k)) { const d = (fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]) / (li * len(j)); if (d > crease) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; } }
    const l = hypot(x, y, z) || 1; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l;
  }
  return out;
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), M4 = new THREE.Matrix4();
export class GunKit {
  constructor() { this.parts = new Map(); this.part('body'); this.marks = {}; }
  // What follows belongs to this part; it turns around and slides from (x, y, z)
  part(name, x = 0, y = 0, z = 0) { if (!this.parts.has(name)) this.parts.set(name, { at: [x, y, z], from: [], pos: [], nor: [], col: [], k: [], e: [] }); this.now = this.parts.get(name); return this; }
  mark(name, x, y, z = 0) { this.marks[name] = [x, y, z]; return this; }
  // geo in the gun's millimetres; o: rot [x, y, z] around o.about, worn: every edge, wear: 0 to 1
  geo(fin, geo, o = {}) {
    const f = FINISH[fin], P = this.now, g = geo.index ? geo.toNonIndexed() : geo, src = g.attributes.position;
    if (o.rot) { const c = o.about || [0, 0, 0]; M4.compose(V.set(...c), Q.setFromEuler(E3.set(...o.rot)), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])); g.applyMatrix4(M4); }
    if (o.move) g.translate(...o.move);
    const pos = src.array, own = o.keep ? g.attributes.normal.array : smooth(pos, o.crease), base = new THREE.Color(o.color || f[0]), edge = new THREE.Color(f[5]), w = (o.wear ?? 1) * f[4], [px, py, pz] = P.at;
    P.from.push(P.pos.length / 9);
    for (let i = 0; i < pos.length; i += 3) {
      P.pos.push(pos[i] - px, pos[i + 1] - py, pos[i + 2] - pz); P.nor.push(own[i], own[i + 1], own[i + 2]); P.col.push(base.r, base.g, base.b); P.e.push(edge.r, edge.g, edge.b);
      const cut = g.userData.edge ? g.userData.edge[i / 3] : 0; P.k.push(f[1], f[2], cut * w, f[3]);
    }
    return this;
  }
  // A cut-out plate: its outline seen from the right, from z0 to z1, with cut edges b wide
  plate(fin, pts, z0, z1, o = {}) {
    const b = min(o.b ?? 1, (z1 - z0) * .49), s = shapeOf(outline(pts, o.soft)); for (const h of o.holes || []) s.holes.push(shapeOf(h.length === 3 && !Array.isArray(h[0]) ? circle(...h) : outline(h), THREE.Path));
    const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: o.round || 1, curveSegments: 1, steps: 1 }); g.translate(0, 0, z0 + b);
    // the cut edges are where paint and blueing go first
    const N = g.attributes.normal, e = new Float32Array(N.count); for (let i = 0; i < N.count; i++) { const z = abs(N.getZ(i)); e[i] = z > .2 && z < .95 ? 1 : .1; } g.userData.edge = e;
    return this.geo(fin, g, { crease: o.round > 1 ? .5 : o.crease, ...o });
  }
  box(fin, x0, x1, y0, y1, z0, z1, o = {}) { return this.plate(fin, [[x0, y0, o.r], [x1, y0, o.r], [x1, y1, o.r], [x0, y1, o.r]], z0, z1, { b: min(.8, (y1 - y0) * .3, (x1 - x0) * .3), ...o }); }
  // Something round along x: prof is [[x, r], ...]
  turned(fin, prof, y = 0, z = 0, o = {}) {
    const n = o.n || 24, pos = [], e = []; const P = prof.map(([x, r]) => [x, max(r, .001)]);
    for (let i = 0; i < P.length - 1; i++) { const [x0, r0] = P[i], [x1, r1] = P[i + 1], cut = abs(x1 - x0) < 2.2 && abs(r1 - r0) > .1 && abs(x1 - x0) > .05 ? 1 : .08; for (let k = 0; k < n; k++) { const a = k / n * TAU + (o.turn || 0), b = (k + 1) / n * TAU + (o.turn || 0), p = (x, r, t) => [x, y + cos(t) * r, z + sin(t) * r]; const A = p(x0, r0, a), B = p(x1, r1, a), C = p(x1, r1, b), D = p(x0, r0, b); pos.push(...A, ...C, ...B, ...A, ...D, ...C); for (let q = 0; q < 6; q++) e.push(cut); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(clean(pos, e), 3)); g.userData.edge = e; return this.geo(fin, g, { crease: n < 9 ? .95 : .75, ...o });
  }
  // A tube along x that is open at the front: how deep its hole goes
  tube(fin, x0, x1, r, hole, deep = 30, y = 0, z = 0, o = {}) { const c = min(1, (r - hole) * .4); this.turned(fin, [[x0, 0], [x0, r - c], [x0 + c, r], [x1 - c, r], [x1, r - c], [x1, hole]], y, z, o); return this.turned('hole', [[x1, hole], [x1 - deep, hole * .96], [x1 - deep, 0]], y, z, { n: o.n }); }
  // A bar along x with this cross-section: [[z, y, round], ...] seen from behind the gun's right side
  bar(fin, pts, x0, x1, o = {}) { return this.plate(fin, pts.map(([z, y, r]) => [-z, y, r]), x0, x1, { rot: [0, Math.PI / 2, 0], b: .8, ...o }); }
  // Something carved: rings from one end to the other, each [front or top x, y, back or bottom x, y, half its width, how square,
  // how much wider at the back]. Between the rings it runs on smoothly.
  loft(fin, rings, o = {}) {
    const m = o.steps || 5, n = o.n || 28, R = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), at = i => rings[max(0, min(rings.length - 1, i))];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < m; k++) R.push([0, 1, 2, 3, 4, 5, 6].map(j => cr(at(i - 1)[j] ?? 0, at(i)[j] ?? 0, at(i + 1)[j] ?? 0, at(i + 2)[j] ?? 0, k / m))); R.push([0, 1, 2, 3, 4, 5, 6].map(j => rings.at(-1)[j] ?? 0));
    const bend = o.b ?? 1.6, loop = (q, s) => { const [fx, fy, bx, by, w, p, e] = q, out = [], cx = (fx + bx) / 2, cy = (fy + by) / 2, ax = (fx - bx) / 2, ay = (fy - by) / 2, d = Math.hypot(ax, ay) || 1, f = 1 - (1 - s) * w / d; for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU, c = Math.cos(a), i = Math.sin(a), u = Math.sign(c) * abs(c) ** (2 / p), v = Math.sign(i) * abs(i) ** (2 / p) * (1 - e * c); out.push([cx + ax * u * f, cy + ay * u * f, v * w * s]); } return out; };
    // both ends are rounded off: a few rings a little further out, smaller and smaller
    const out = (q, r) => { const dx = (q[0] + q[2] - r[0] - r[2]) / 2, dy = (q[1] + q[3] - r[1] - r[3]) / 2, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; }, cap = (q, r) => { const [dx, dy] = out(q, r); return [[.35, .3], [.7, .72], [1, 1]].map(([h, s]) => loop([q[0] + dx * bend * h, q[1] + dy * bend * h, q[2] + dx * bend * h, q[3] + dy * bend * h, q[4], q[5], q[6]], 1 - bend * (1 - Math.sqrt(1 - h * h)) / q[4])); };
    const L = [...cap(R[0], R[1]).reverse(), ...R.map(q => loop(q, 1)), ...cap(R.at(-1), R.at(-2))], pos = [], e = [], tri = (a, b, c, w) => { pos.push(...a, ...b, ...c); e.push(w, w, w); };
    for (let i = 0; i < L.length - 1; i++) { const w = i < 3 || i > L.length - 5 ? .5 : .04; for (let k = 0; k < n; k++) { const j = (k + 1) % n; tri(L[i][k], L[i][j], L[i + 1][j], w); tri(L[i][k], L[i + 1][j], L[i + 1][k], w); } }
    for (const [l, flip] of [[L[0], 1], [L.at(-1), 0]]) { const c = l.reduce((s, p) => s.map((v, i) => v + p[i] / n), [0, 0, 0]); for (let k = 0; k < n; k++) { const j = (k + 1) % n; flip ? tri(c, l[j], l[k], .04) : tri(c, l[k], l[j], .04); } }
    // facing outwards, whichever way the rings run
    let vol = 0; for (let i = 0; i < pos.length; i += 9) { const [a, b, c, d, f, g, h, k, l] = pos.slice(i, i + 9); vol += a * (f * l - g * k) - b * (d * l - g * h) + c * (d * k - f * h); } if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(clean(pos, e), 3)); g.userData.edge = e; return this.geo(fin, g, { crease: .6, ...o });
  }
  // Round along z: pins, screws, wheels
  pin(fin, x, y, r, z0, z1, o = {}) { const n = o.n || 14; return this.plate(fin, circle(x, y, r, n), z0, z1, { b: min(.5, r * .25), ...o }); }
  screw(x, y, r, z, side = 1, fin = 'steel') { const a = side > 0 ? z - 1 : z - 1.1, b = a + 2.1; this.pin(fin, x, y, r, a, b); const f = side > 0 ? b : a; return this.box('hole', x - r * .72, x + r * .72, y - r * .13, y + r * .13, f - .15, f + .15, { b: 0 }); }
  // Round along y: knobs, scope turrets
  knob(fin, x, z, prof, o = {}) { const g = new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(max(r, .001), y)).reverse(), o.n || 20); g.translate(x, 0, z); return this.geo(fin, g, { crease: .75, ...o }); }
  // The toothed rail sights are mounted on, its top at y
  rail(fin, x0, x1, y, w = 21, h = 7) {
    this.box(fin, x0, x1, y - h, y - 3, -w * .36, w * .36); const n = Math.floor((x1 - x0) / 10), step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const a = x0 + i * step + step * .24, b = x0 + (i + 1) * step - step * .24 + 2.4, g = new THREE.ExtrudeGeometry(shapeOf([[-w / 2, -3], [w / 2, -3], [w / 2 - 2.6, 0], [-w / 2 + 2.6, 0]].map(([a2, b2]) => [a2, b2]).concat([])), { depth: b - a, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(a, y, 0); g.userData.edge = new Float32Array(g.attributes.position.count).fill(.3); this.geo(fin, g); }
    return this;
  }
  // A pipe through points
  pipe(fin, pts, r, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', o.pull ?? .4), g = new THREE.TubeGeometry(c, o.steps || pts.length * 5, r, o.n || 8, false); return this.geo(fin, g, { crease: .3, ...o }); }
  // One cartridge lying along x, its tip at x
  round(x, y, z, len, r, o = {}) { const c = len * .64; this.turned(o.case || 'brass', [[x - len, 0], [x - len, r * .92], [x - len + 1, r], [x - len + c * .8, r * .97], [x - len + c, r * .66], [x - len + c + .1, 0]], y, z, { n: 10, ...o }); return this.turned(o.tip || 'copper', [[x - len + c - 1, r * .62], [x - len * .16, r * .5], [x - len * .05, r * .26], [x, 0]], y, z, { n: 10, ...o }); }
  // A belt of n cartridges: at(t) is where on its way (0 to 1) one lies, [z, y]; make draws one of them around y 0, z 0. back: it
  // runs from 1 to 0 into the gun
  belt(n, at, make, back) { const one = new GunKit(); make(one); this.chain = { n, at, one, back }; return this; }
  // The finished gun: a group with its parts by name, facing along x, in the kit's millimetres
  build() {
    const G = new THREE.Group(); G.userData = { parts: {}, marks: this.marks };
    for (const [name, p] of this.parts) {
      if (!p.pos.length) continue; const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      at('position', p.pos, 3); at('normal', p.nor, 3); at('color', p.col, 3); if (!plain()) { at('aK', p.k, 4); at('aE', p.e, 3); }
      const m = new THREE.Mesh(g, gunMaterial()); m.position.set(...p.at); m.name = name; m.castShadow = m.receiveShadow = true; m.userData.at = p.at.slice(); m.userData.from = p.from; G.add(m); G.userData.parts[name] = m;
    }
    if (this.chain) {
      const { n, at, one, back } = this.chain, g = one.build().children[0].geometry, m = new THREE.InstancedMesh(g, gunMaterial(), n + 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'belt';
      // run(f): it has moved on by f cartridges
      const run = f => { f -= Math.floor(f); for (let i = 0; i <= n; i++) { const t = min(1, max(0, (i + (back ? -f : f)) / n)), [z, y] = at(t), [z2, y2] = at(min(1, t + .02)), [z1, y1] = at(max(0, t - .02)); M4.makeRotationX(Math.atan2(-(z2 - z1), y2 - y1) * -1); M4.setPosition(0, y, z); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
      run(0); G.add(m); G.userData.belt = run; G.userData.parts.belt = m; m.userData.at = [0, 0, 0];
    }
    return G;
  }
}
// (triangles without an area have no normal: they are dropped)
function clean(pos, e) { const out = [], keep = []; for (let i = 0; i < pos.length; i += 9) { const same = (a, b) => abs(pos[i + a] - pos[i + b]) + abs(pos[i + a + 1] - pos[i + b + 1]) + abs(pos[i + a + 2] - pos[i + b + 2]) < .012; if (same(0, 3) || same(3, 6) || same(0, 6)) continue; for (let k = 0; k < 9; k++) out.push(pos[i + k]); keep.push(e[i / 3], e[i / 3 + 1], e[i / 3 + 2]); } e.length = 0; e.push(...keep); return out; }

// What the metal mirrors: an open meadow under a bright sky
export function skyLight(gl, o = {}) {
  const s = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(o.top || '#7fb4ea') }, rim: { value: new THREE.Color(o.rim || '#f4f0e2') }, low: { value: new THREE.Color(o.low || '#66705a') }, sun: { value: new THREE.Vector3(...(o.sun || [.45, .8, .4])).normalize() } },
    vertexShader: 'varying vec3 d; void main() { d = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: 'varying vec3 d; uniform vec3 top, rim, low, sun; void main() { vec3 n = normalize( d ); vec3 c = n.y > 0. ? mix( rim, top, pow( n.y, .55 ) ) * 1.25 : mix( rim * .55, low * .45, smoothstep( 0., .22, -n.y ) ); float s = max( 0., dot( n, sun ) ); c += vec3( 1., .93, .8 ) * ( smoothstep( .965, .99, s ) * 14. + pow( s, 24. ) * 1.2 ); gl_FragColor = vec4( c, 1. ); }' }));
  s.add(dome); const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, .02).texture; p.dispose(); dome.geometry.dispose(); dome.material.dispose(); return t;
}
