// Bunny Shooter's bunnies: how they are built, how they move and what they do. All of them are drawn together: one picture
// order per part of the body (InstancedMesh), however many there are.
//   const R = createRabbits(scene, { max, level, still, field }); R.fill(near, dt...); R.update(dt, eye); R.ray(o, d, far, fat); R.hurt(b, n)
// A bunny is about 0.6 long in the model; x is forward, y up, z to its right. In metres.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { lit, plain, sloped } from '../ocrng/card.js';

const { sin, cos, min, max, abs, hypot, atan2, sqrt, PI, random } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, rand = (a, b) => a + (b - a) * random(), any = a => a[Math.floor(random() * a.length)];
const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// carrots: what one is worth; hp; size; hop: [how far, how long, how high], run: the same when it flees; look: 0 fur, 1 chocolate, 2 gold foil
export const KINDS = {
  brown: { carrots: 1, hp: 24, size: 1.3, colors: ['#7d5534', '#8d6440', '#6b482c', '#9a7650'], hop: [.95, .46, .26], run: [2.1, .36, .4], look: 0 },
  white: { carrots: 2, hp: 24, size: 1.3, colors: ['#dcd6cb', '#d3ccc0', '#e2ddd4'], hop: [1, .44, .28], run: [2.3, .35, .42], look: 0 },
  grey: { carrots: 3, hp: 24, size: 1.2, colors: ['#7f858d', '#8e949b', '#6d737b'], hop: [2.2, .33, .4], run: [3, .29, .46], look: 0, fast: true },
  chocolate: { carrots: 5, hp: 150, size: 1.75, colors: ['#4e2814', '#5b3019'], hop: [1, .56, .2], run: [1.6, .46, .3], look: 1, bow: '#e8c04a' },
  golden: { carrots: 15, hp: 60, size: 1.35, colors: ['#f2b530'], hop: [2.4, .32, .46], run: [3.2, .28, .52], look: 2, bow: '#c8202c', fast: true },
};

// ---------------- shapes ----------------
const len = (x, y, z) => sqrt(x * x + y * y + z * z);
// How far (x, y, z) is from one egg shape: [x, y, z, half sizes a, b, c]
const egg = (e, x, y, z) => { const a = (x - e[0]) / e[3], b = (y - e[1]) / e[4], c = (z - e[2]) / e[5], k = len(a, b, c); return k < 1e-6 ? -min(e[3], e[4], e[5]) : k * (k - 1) / len(a / e[3], b / e[4], c / e[5]); };
// Several grown into each other, k: how softly
const grown = (list, k) => (x, y, z) => { let d = 1e9; for (const e of list) { const f = egg(e, x, y, z), h = clamp(.5 + .5 * (d - f) / k, 0, 1); d = mix(d, f, h) - k * h * (1 - h); } return d; };
// The skin of such a shape seen from a middle point. paint(p, n): [r, g, b, 0], or where there's fur [how bright, how white, 0, 1]
// (.9 instead of 1: fur too short to stand out)
function skin(f, mid, n, paint) {
  const g = new THREE.IcosahedronGeometry(1, n), P = g.attributes.position, N = new Float32Array(P.count * 3), C = new Float32Array(P.count * 3), F = new Float32Array(P.count), seen = new Map();
  for (let i = 0; i < P.count; i++) {
    const a = P.getX(i), b = P.getY(i), c = P.getZ(i), key = `${a.toFixed(4)},${b.toFixed(4)},${c.toFixed(4)}`; let r = seen.get(key);
    if (!r) {
      let lo = 0, hi = .7; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (f(mid[0] + a * m, mid[1] + b * m, mid[2] + c * m) < 0) lo = m; else hi = m; }
      const p = [mid[0] + a * lo, mid[1] + b * lo, mid[2] + c * lo], e = .004, d = f(...p), q = [f(p[0] + e, p[1], p[2]) - d, f(p[0], p[1] + e, p[2]) - d, f(p[0], p[1], p[2] + e) - d], l = len(...q) || 1; for (let k = 0; k < 3; k++) q[k] /= l;
      r = [p, q, paint(p, q)]; seen.set(key, r);
    }
    P.setXYZ(i, ...r[0]); N.set(r[1], i * 3); C.set(r[2].slice(0, 3), i * 3); F[i] = r[2][3];
  }
  return { pos: P.array, nor: N, col: C, fur: F };
}
function join(list) {
  const g = new THREE.BufferGeometry(), all = (k, s) => { const n = list.reduce((a, x) => a + x[k].length, 0), o = new Float32Array(n); let i = 0; for (const x of list) { o.set(x[k], i); i += x[k].length; } g.setAttribute({ pos: 'position', nor: 'normal', col: 'color', fur: 'aFur' }[k], new THREE.BufferAttribute(o, s)); };
  all('pos', 3); all('nor', 3); all('col', 3); all('fur', 1); return g;
}
const ball = (x, y, z, a, b, c, col, n = 3, fur = 0) => skin((p, q, r) => egg([x, y, z, a, b, c], p, q, r), [x, y, z], n, () => [...col, fur]);

const WHITE = [.97, .96, .93], PINK = [.86, .5, .47], EYE = [.012, .01, .012];
// the thigh's edge a little darker, belly and chest pale, darker along the back
const BODY = grown([[-.15, .175, 0, .165, .17, .132], [-.12, .13, .084, .125, .125, .064], [-.12, .13, -.084, .125, .125, .064], [0, .19, 0, .16, .14, .112], [.1, .2, 0, .12, .135, .098], [.165, .285, 0, .07, .08, .064]], .055);
function bodyShape(n) {
  return skin(BODY, [0, .17, 0], n, (p, q) => { const under = smooth(.1, -.55, q[1]) * smooth(.17, .08, p[1]), chest = smooth(.3, .8, q[0]) * smooth(.3, .2, p[1]) * smooth(.08, .02, abs(p[2])), back = smooth(.35, .95, q[1]) * .22, fold = smooth(.024, 0, abs(hypot((p[0] + .13) / .14, (p[1] - .13) / .14) - .95) * .14) * smooth(.06, .1, abs(p[2])) * .24; return [1.04 - back - fold, max(under * .85, chest * .5), 0, 1]; });
}
const tailShape = n => skin((x, y, z) => egg([-.33, .19, 0, .058, .062, .055], x, y, z) - .006 * sin(x * 160 + y * 40) * sin(y * 150) * sin(z * 150 + x * 30), [-.33, .19, 0], n, (p, q) => { return [1, smooth(.6, -.1, q[1] + q[0] * .5), 0, 1]; });
function headShape(n) {
  const f = grown([[.055, .055, 0, .098, .083, .07], [.135, .033, 0, .062, .05, .044], [.1, .026, .034, .05, .044, .034], [.1, .026, -.034, .05, .044, .034], [.125, .004, 0, .045, .028, .032], [-.02, 0, 0, .07, .07, .056]], .032);
  const face = skin(f, [.05, .04, 0], n, (p, q) => {
    const eye = len(p[0] - .098, p[1] - .076, abs(p[2]) - .062), ring = smooth(.04, .026, eye), snout = smooth(.13, .175, p[0]), chin = smooth(.1, -.7, q[1]) * smooth(.05, .1, p[0]), dark = smooth(.4, .95, q[1]) * .16 * (1 - snout), mouth = p[0] > .16 && abs(p[2]) < .004 && p[1] < .036 && p[1] > .006 ? .45 : 1; return [(1.04 - dark) * mouth, max(ring * .45, snout * .4, chin * .75) * mouth, 0, eye < .034 || p[0] > .165 ? .9 : 1];
  });
  const out = [face]; for (const s of [1, -1]) out.push(ball(.1, .076, s * .06, .02, .021, .0125, EYE, 3), ball(.107, .083, s * .0712, .0046, .0046, .0024, [1.6, 1.6, 1.6], 1));   // eyes and the light in them
  out.push(ball(.191, .047, 0, .0105, .0085, .0125, PINK, 2), ball(.183, .012, .0036, .004, .0095, .0034, [.95, .93, .85], 1), ball(.183, .012, -.0036, .004, .0095, .0034, [.95, .93, .85], 1));   // nose and the two front teeth
  return out;
}
// An ear: a leaf that is bent around, fur behind, pink inside. It stands on (0, 0, 0) and opens forwards
function earShape(nu, nv) {
  const L = .235, W = u => .037 * Math.pow(sin(PI * Math.pow(u * .93 + .055, .82)), .78) + .002, pos = [], nor = [], col = [], fur = [], at = (u, v, s) => { const w = W(u), z = v * w, c = .55 * z * z / w - .012 * sin(u * PI) + u * u * .018, t = .0055 * (1 - v ** 4) * (1 - u * .5); return [c + (s > 0 ? t * .4 : -t * 1.4), u * L, z]; };
  for (const s of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / nu, b / nv * 2 - 1]), t = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of t) {
      const [u, v] = q[k], p = at(u, v, s), e = .01, a = at(min(1, u + e), v, s), b = at(max(0, u - e), v, s), c = at(u, min(1, v + e * 2), s), d = at(u, max(-1, v - e * 2), s), x = a.map((m, n) => m - b[n]), y = c.map((m, n) => m - d[n]), m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = len(...m) || 1;
      pos.push(...p); nor.push(...m.map(n => n / l * s)); const pink = s > 0 ? smooth(.92, .62, abs(v)) * smooth(0, .1, u) * smooth(1, .84, u) : 0, tip = 1 - smooth(.72, 1, u) * .42; col.push(mix(tip, PINK[0] * mix(.72, 1.05, u), pink), mix(0, PINK[1] * mix(.72, 1.08, u), pink), mix(0, PINK[2] * mix(.72, 1.08, u), pink)); fur.push(1 - pink);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), fur: new Float32Array(fur) };
}
const paw = (p, y) => [1, smooth(y + .05, y, p[1]) * .4, 0, .9];
const hindShape = n => skin(grown([[.055, -.077, 0, .118, .023, .031], [-.025, -.045, 0, .05, .052, .034], [.13, -.076, 0, .045, .025, .034]], .025), [.02, -.07, 0], n, p => { const toe = p[0] > .125 && abs(abs(p[2]) - .011) < .003 ? .7 : 1, k = paw(p, -.1); k[0] *= toe; return k; });
const foreShape = n => skin(grown([[0, -.05, 0, .034, .075, .03], [.004, -.11, 0, .021, .05, .021], [.018, -.147, 0, .035, .019, .025]], .02), [0, -.08, 0], n, p => paw(p, -.166));
// A ribbon around the neck with a bow, for those of chocolate and gold: a flat band that lies on the body all the way round
function bowShape() {
  const n = 36, wide = .017, mid = [.128, .262, 0], ax = [.62, .78, 0], up = [-.78, .62, 0], pos = [], nor = [], col = [], line = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * PI * 2, d = [up[0] * cos(a), up[1] * cos(a), sin(a)], row = [-1, -.6, .6, 1].map(k => { const c = [mid[0] + ax[0] * wide * k, mid[1] + ax[1] * wide * k, 0]; let lo = 0, hi = .3; for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (BODY(c[0] + d[0] * m, c[1] + d[1] * m, d[2] * m) < 0) lo = m; else hi = m; } const r = lo + (abs(k) > .9 ? -.003 : .0065); return [c[0] + d[0] * r, c[1] + d[1] * r, d[2] * r]; }); line.push([row, d]);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const [p, d] = line[i], [q, e] = line[i + 1]; for (const [r, f] of [[p[j], d], [q[j], e], [q[j + 1], e], [p[j], d], [q[j + 1], e], [p[j + 1], d]]) { pos.push(...r); nor.push(...f); const k = j === 1 ? 1 : .72; col.push(k, k, k); } }
  // (seen from both sides, so that it doesn't matter which way round the band runs)
  const m = pos.length / 9; for (let i = 0; i < m; i++) { const o = i * 9; for (const k of [0, 2, 1]) { pos.push(...pos.slice(o + k * 3, o + k * 3 + 3)); nor.push(...nor.slice(o + k * 3, o + k * 3 + 3)); col.push(...col.slice(o + k * 3, o + k * 3 + 3)); } }
  const out = [{ pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), fur: new Float32Array(pos.length / 3) }], x = .205, y = .222;
  const tie = (f, c, paint) => out.push(skin(f, c, 5, (p, q) => { const k = paint(p, q); return [k, k, k, 0]; }));
  // two loops that open to the sides, two ends and the knot
  for (const s of [1, -1]) { tie(grown([[x + .012, y + .008, s * .052, .015, .034, .032], [x + .01, y + .002, s * .022, .011, .017, .026]], .014), [x + .011, y + .004, s * .038], (p, q) => .74 + .36 * smooth(.01, .05, abs(p[2])) + .12 * sin(p[2] * 330) * smooth(.02, .05, abs(p[2])));
    tie((p, q, r) => egg([x + .012 + (y - q) * .12, y - .045, s * (.02 + (y - q) * .3), .007, .044, .015], p, q, r), [x + .017, y - .04, s * .032], p => .78 + .2 * smooth(y - .08, y, p[1])); }
  tie((p, q, r) => egg([x + .008, y, 0, .013, .014, .012], p, q, r), [x + .008, y, 0], () => .9); return out;
}

// ---------------- the material ----------------
const NOISE = `
float fh( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float fn( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f );
  return mix( mix( mix( fh( i ), fh( i + vec3( 1, 0, 0 ) ), f.x ), mix( fh( i + vec3( 0, 1, 0 ) ), fh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( fh( i + vec3( 0, 0, 1 ) ), fh( i + vec3( 1, 0, 1 ) ), f.x ), mix( fh( i + vec3( 0, 1, 1 ) ), fh( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
`;
// shell: 0 the skin itself, up to 1 the tips of the fur
function furMaterial(shell = 0) {
  const m = lit({ vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .55 }), bare = plain(); if (!bare) sloped(m);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aFur; attribute vec2 iLook; varying float vFur; varying vec2 vLook; varying vec3 vO; varying vec3 vI;`)
      .replace('#include <color_vertex>', 'vColor = color; vFur = aFur; vLook = iLook; vO = position; vI = instanceColor;')
      .replace('#include <begin_vertex>', `vec3 transformed = position;${shell ? ` transformed += normal * ${(.0165 * shell).toFixed(4)} * step( .95, aFur ) * step( iLook.x, .5 ); transformed.x -= ${(.012 * shell * shell).toFixed(4)}; transformed.y -= ${(.004 * shell * shell).toFixed(4)};` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vFur; varying vec2 vLook; varying vec3 vO; varying vec3 vI;\nfloat gRough, gMetal;${bare ? '' : NOISE}`)
      .replace('#include <color_fragment>', bare ? `diffuseColor.rgb = vLook.x > .5 && ( vFur > .5 || dot( vColor, vec3( 1. ) ) > .3 ) ? vI * ( vLook.x > 1.5 ? 1.15 : 1. ) : mix( vColor, mix( vI * vColor.r, vec3( .78, .75, .69 ), vColor.g ), min( 1., vFur * 1.12 ) );` : `
        gRough = .92; gMetal = 0.; float isFur = min( 1., vFur * 1.12 ); vec3 fc = mix( vColor, mix( vI * vColor.r, vec3( .78, .75, .69 ), vColor.g ), isFur );
        if ( vLook.x > .5 ) {
          ${shell ? 'discard;' : ''}
          if ( vFur > .5 || dot( vColor, vec3( 1. ) ) > .3 ) { fc = vI; float w = fn( vO * 46. ); if ( vLook.x > 1.5 ) { gMetal = 1.; gRough = .2 + .22 * w; fc *= .82 + .3 * w; } else { gRough = .3 + .14 * w; fc *= .8 + .35 * fn( vO * vec3( 9., 14., 9. ) ); } } else gRough = .12;
        } else if ( vFur > .02 ) {
          float px = max( length( dFdx( vO ) ), length( dFdy( vO ) ) ); vec3 lay = vec3( vO.x * 70., vO.y * 190., vO.z * 190. );
          float hair = mix( fn( lay + fn( vO * 30. ) * 5. ), .5, smoothstep( .0016, .006, px ) ), patchy = fn( vO * 17. + vLook.y * 9. );
          ${shell ? `if ( vFur < .95 || px > .0075 || fh( floor( vec3( vO.x * 190., vO.yz * 300. ) ) ) * ( 1. - smoothstep( .004, .0075, px ) ) < ${(.18 + shell * .74).toFixed(3)} ) discard; fc *= ${(1 + shell * .22).toFixed(3)};` : ''}
          fc *= mix( 1., ( .72 + .54 * hair ) * ( .88 + .24 * patchy ), vFur );
        } else gRough = dot( vColor, vec3( 1. ) ) < .3 ? .08 : .5;
        diffuseColor.rgb = fc;`);
    if (!bare) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      // light that shines through the outermost hairs
      .replace('#include <opaque_fragment>', 'if ( vLook.x < .5 ) { float rim = 1. - abs( dot( normalize( vViewPosition ), normal ) ); outgoingLight += diffuseColor.rgb * pow( rim, 2.6 ) * .55 * vFur; }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rabbit' + shell + bare; return m;
}

// ---------------- the way they move ----------------
const keys = (p, k) => { let i = 0; while (i < k.length - 2 && p >= k[i + 1][0]) i++; const [a, u] = k[i], [b, v] = k[i + 1], t = clamp((p - a) / (b - a), 0, 1); return u + (v - u) * t * t * (3 - 2 * t); };
const UP = .26, DOWN = .78;   // when in a hop it leaves the ground and touches it again
const PITCH = [[0, .05], [.14, -.1], [UP + .06, .42], [.52, .04], [DOWN, -.4], [.9, -.12], [1, .05]], HIND = [[0, 0], [.14, .16], [UP + .1, -1.95], [.56, -2.15], [.82, -.1], [.92, .5], [1, 0]], FORE = [[0, 0], [UP, -.5], [.5, .95], [DOWN, .35], [.88, -.55], [1, 0]], LONG = [[0, 1], [.14, .9], [.42, 1.17], [.62, 1.12], [.84, .9], [1, 1]], EARS = [[0, -.1], [.2, .1], [.45, -.85], [.72, -.6], [.86, .2], [1, -.1]];

const M = new THREE.Matrix4(), B = new THREE.Matrix4(), H = new THREE.Matrix4(), T = new THREE.Matrix4(), X = new THREE.Matrix4(), Z = new THREE.Matrix4(), GONE = new THREE.Matrix4().makeScale(0, 0, 0), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), COL = new THREE.Color();
const place = (out, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => out.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YZX')), S.set(sx, sy, sz));

export function createRabbits(scene, { cap = 48, level = 'medium', still = false, field, on = () => {} } = {}) {
  const fine = { lowest: 0, low: 1, medium: 2, high: 3 }[level] ?? 2, n = [[4, 4, 2], [6, 6, 3], [8, 8, 4], [10, 10, 5]][fine], root = new THREE.Group(); root.name = 'rabbits'; scene.add(root);
  const geos = { body: join([bodyShape(n[0]), tailShape(n[2])]), head: join(headShape(n[1])), ear: join([earShape(fine > 1 ? 9 : 5, fine > 1 ? 6 : 4)]), hind: join([hindShape(n[2])]), fore: join([foreShape(n[2])]) }, bow = join(bowShape()), look = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2 * 2), 2), look2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2 * 2), 2);
  for (const k in geos) geos[k].setAttribute('iLook', k === 'body' || k === 'head' ? look : look2); bow.setAttribute('iLook', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2));
  const mats = [furMaterial()], parts = {}, color = {}, shells = [];
  for (const k in geos) { const c = k === 'body' || k === 'head' ? cap : cap * 2, m = parts[k] = new THREE.InstancedMesh(geos[k], mats[0], c); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceColor = color[c] || (color[c] = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3)); root.add(m); }
  parts.bow = new THREE.InstancedMesh(bow, lit({ vertexColors: true, roughness: .45 }), cap); parts.bow.frustumCulled = false; parts.bow.castShadow = true; parts.bow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); root.add(parts.bow); mats.push(parts.bow.material);
  // fur that stands out: the same body a few more times, each a little bigger and with more holes
  const coat = {}; if (fine > 1) { const q = fine > 2 ? 7 : 5; coat.body = join([bodyShape(q), tailShape(3)]); coat.head = join(headShape(q).slice(0, 1)); for (const k in coat) coat[k].setAttribute('iLook', look); }
  if (fine > 1) for (let i = 1, k = fine > 2 ? 6 : 4; i <= k; i++) { const mat = furMaterial(i / k); mats.push(mat); for (const p of ['body', 'head']) { const m = new THREE.InstancedMesh(coat[p], mat, cap); m.instanceMatrix = parts[p].instanceMatrix; m.instanceColor = parts[p].instanceColor; m.frustumCulled = false; m.receiveShadow = true; root.add(m); shells.push(m); } }
  const list = Array.from({ length: cap }, (_, i) => ({ i, on: false, c: [0, 1, 2, 3].map(() => new THREE.Vector3()), p: new THREE.Vector3() })); let count = 0;
  let ties = 0;
  const all = [parts.body, parts.head], twice = [parts.ear, parts.hind, parts.fore];
  const hide = b => { for (const m of all) m.setMatrixAt(b.i, GONE); for (const m of twice) { m.setMatrixAt(b.i * 2, GONE); m.setMatrixAt(b.i * 2 + 1, GONE); } }; list.forEach(hide);

  // ---- one appears: out of a burrow, or just sitting there ----
  function add(kind, x, z, o = {}) {
    const b = list.find(q => !q.on); if (!b) return null; const K = KINDS[kind];
    Object.assign(b, { on: true, kind, K, hp: K.hp, size: K.size * rand(.94, 1.07), x, z, y: field.height(x, z), yaw: o.yaw ?? rand(-PI, PI), turn: 0, st: o.hole ? 'out' : 'sit', t: 0, wait: rand(.3, 1.6), life: o.life ?? rand(9, 17), hole: o.hole || null, goal: null, hop: null, scared: 0, hit: 0, air: 0, up: 0, head: [0, 0], look: [0, 0], ear: [0, 0], twitch: rand(1, 4), mood: 'look', seed: random() * 100, shown: 1, tall: 0, tx: 0, tz: 0, w: 1 });
    COL.set(any(K.colors)); for (const [c, k] of [[cap, 1], [cap * 2, 2]]) { for (let j = 0; j < k; j++) color[c].setXYZ(b.i * k + j, COL.r, COL.g, COL.b); color[c].needsUpdate = true; } look.setXY(b.i, K.look, random()); for (const j of [0, 1]) look2.setXY(b.i * 2 + j, K.look, random()); look.needsUpdate = look2.needsUpdate = true;
    count++; if (o.hole) on('dig', b); return b;
  }
  function drop(b) { if (!b.on) return; b.on = false; count--; hide(b); dirty(); }
  const dirty = () => { for (const m of [...all, ...twice, parts.bow]) m.instanceMatrix.needsUpdate = true; };

  // ---- where to next ----
  const toward = (b, x, z) => atan2(-(z - b.z), x - b.x);
  function leap(b, fast) {
    const [far, time, high] = fast ? b.K.run : b.K.hop, g = b.goal, d = hypot(g.x - b.x, g.z - b.z), l = min(far * rand(.85, 1.1), max(.35, d)); let a = toward(b, g.x, g.z), da = atan2(sin(a - b.yaw), cos(a - b.yaw)); const most = fast ? 1.25 : .9; da = clamp(da, -most, most); if (fast && d > far * 1.5) da += rand(-.4, .4);
    // around whatever stands in the way
    let yaw = b.yaw + da, x, z; for (const t of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4]) { yaw = b.yaw + da + t; x = b.x + cos(yaw) * l; z = b.z - sin(yaw) * l; if (field.free(x, z, .3 * b.size)) break; if (t === 2.4) { x = b.x; z = b.z; } }
    b.hop = { x0: b.x, z0: b.z, x1: x, z1: z, a0: b.yaw, a1: yaw, t: 0, time: time * rand(.93, 1.08), high: high * (.6 + .4 * l / far) * b.size, k: clamp(l / far, .4, 1), fast }; b.p = 0;
  }
  function roam(b, eye) { const a = random() * PI * 2, d = rand(1.5, b.K.fast ? 11 : 6), x = b.x + cos(a) * d, z = b.z + sin(a) * d, r = hypot(x - eye.x, z - eye.z); b.goal = { x, z }; if (r < 5 || !field.inside(x, z) || (r > 23 && random() < .8)) { const e = atan2(b.z - eye.z, b.x - eye.x) + rand(-1, 1), q = rand(7, 18); b.goal = { x: eye.x + cos(e) * q, z: eye.z + sin(e) * q }; } if (!field.inside(b.goal.x, b.goal.z)) b.goal = field.pick(); }
  function scare(x, z, r, from) { for (const b of list) if (b.on && b.st !== 'out' && b.st !== 'in') { const d = hypot(b.x - x, b.z - z); if (d > r) continue; b.scared = max(b.scared, rand(1, 2.2)); const a = atan2(b.z - z, b.x - x) + rand(-.8, .8); b.goal = { x: b.x + cos(a) * 7, z: b.z + sin(a) * 7 }; if (!field.inside(b.goal.x, b.goal.z)) b.goal = field.pick(); if (b.st === 'sit') b.wait = min(b.wait, rand(0, .22) + d * .012); } }

  function think(b, dt, eye) {
    b.t += dt; b.life -= dt; b.scared = max(0, b.scared - dt); b.hit = max(0, b.hit - dt * 4);
    if (b.st === 'out') { const k = b.t / .55; b.up = -(1 - smooth(0, 1, k)) * .62 * b.size; if (k >= 1) { b.up = 0; b.st = 'sit'; b.wait = b.K.fast ? .1 : rand(.2, .9); b.goal = null; } return; }
    if (b.st === 'in') { const k = b.t / .4; b.up = -smooth(0, 1, k) * .7 * b.size; if (k >= 1) drop(b); return; }
    if (b.st === 'hop') {
      const h = b.hop; h.t += dt; const p = min(1, h.t / h.time), f = clamp((p - UP) / (DOWN - UP), 0, 1), e = f; b.x = mix(h.x0, h.x1, e); b.z = mix(h.z0, h.z1, e); b.yaw = mix(h.a0, h.a1, smooth(0, .4, p)); b.up = f > 0 && f < 1 ? 4 * f * (1 - f) * h.high : 0; b.p = p;
      if (p >= 1) { b.hop = null; b.st = 'sit'; b.yaw = atan2(sin(b.yaw), cos(b.yaw)); const at = b.goal && hypot(b.goal.x - b.x, b.goal.z - b.z) < .5; if (b.home && at) { b.st = 'in'; b.t = 0; on('dig', b); return; } b.wait = at || !b.goal ? (b.K.fast ? rand(0, .5) : rand(.5, 2.6)) : b.scared || b.home || b.K.fast ? 0 : random() < .7 ? rand(0, .08) : rand(.2, .8); if (at) b.goal = null; b.mood = any(['look', 'eat', 'eat', 'wash', 'tall']); }
      return;
    }
    // sitting: it eats, looks around, washes its face or stands up tall
    b.wait -= dt; if (hypot(b.x - eye.x, b.z - eye.z) < 3.4 && !b.scared) scare(eye.x, eye.z, 4.2);
    if (b.wait > 0) return; if (b.life < 0 && !b.home) { b.home = field.hole(b.x, b.z); b.goal = { x: b.home.x, z: b.home.z }; } if (!b.goal) roam(b, eye); leap(b, b.scared > 0 || b.K.fast); b.st = 'hop'; b.t = 0;
  }

  function pose(b, dt, time) {
    const hopping = b.st === 'hop' && b.hop, p = hopping ? b.p : 0, k = hopping ? b.hop.k : 0, s = b.size, sit = b.st === 'sit', mood = sit && b.wait > .15 ? b.mood : 'look', gy = field.height(b.x, b.z); b.y = hopping ? near(b.y, gy, 26, dt) : gy;
    b.tall = near(b.tall, mood === 'tall' && !b.K.look ? 1 : 0, 7, dt); const wash = mood === 'wash' && !b.K.look ? 1 : 0; b.w = near(b.w || 0, wash, 8, dt);
    b.rest = near(b.rest ?? 1, sit && b.wait > .12 ? 1 : 0, 9, dt); const rest = b.rest * (1 - b.tall);
    let pitch = (hopping ? keys(p, PITCH) * k : 0) + rest * .1, long = (hopping ? 1 + (keys(p, LONG) - 1) * k : 1 + sin(time * 3 + b.seed) * .008) - rest * .07, hind = hopping ? keys(p, HIND) * k : 0, fore = hopping ? keys(p, FORE) * k : 0, ears = hopping ? keys(p, EARS) * k : -.06; const tall = b.tall, w = b.w;
    if (b.st === 'out' || b.st === 'in') { pitch = b.st === 'out' ? .7 * (1 - smooth(.4, 1, b.t / .55)) : -.7 * smooth(0, .6, b.t / .4); }
    pitch += tall * 1.02 + w * .5; hind += -tall * .05;
    // looking around, eating, ears that turn by themselves
    b.twitch -= dt; if (b.twitch < 0) { b.twitch = rand(.5, 2.4); b.look = [rand(-.75, .75), rand(-.1, .25)]; b.ear = [rand(-.35, .3), rand(-.35, .3)]; }
    const eat = sit && mood === 'eat' ? 1 : 0; b.head[0] = near(b.head[0], hopping ? 0 : eat ? b.look[0] * .3 : b.look[0], 6, dt); b.head[1] = near(b.head[1], hopping ? -pitch * .75 : eat ? -.72 + sin(time * 17 + b.seed) * .035 : b.look[1] - pitch * .8 + w * -.2, hopping ? 16 : 7, dt);
    // the slope it stands on
    const e = .3, sx = (field.height(b.x + e, b.z) - field.height(b.x - e, b.z)) / (2 * e), sz = (field.height(b.x, b.z + e) - field.height(b.x, b.z - e)) / (2 * e); b.tx = near(b.tx, sx, 9, dt); b.tz = near(b.tz, sz, 9, dt); const c = cos(b.yaw), q = sin(b.yaw), front = b.tx * c - b.tz * q, side = b.tx * q + b.tz * c;
    const shake = b.hit > 0 ? sin(b.hit * 40) * b.hit * .12 : 0; place(M, b.x, b.y + b.up, b.z, -Math.atan(side) + shake, b.yaw, hopping && b.up > 0 ? front * .4 : Math.atan(front), s);
    // the body turns around its rump
    const rx = -.16, thin = 1 / sqrt(long); place(B, rx, 0, 0, 0, 0, pitch, long, thin, thin); T.makeTranslation(-rx, tall * .02, 0); B.premultiply(M).multiply(T); parts.body.setMatrixAt(b.i, B); if (b.K.bow) { COL.set(b.K.bow); parts.bow.instanceColor.setXYZ(ties, COL.r, COL.g, COL.b); parts.bow.setMatrixAt(ties++, B); }
    place(X, .165, .312, 0, 0, b.head[0], b.head[1], 1.14 / long, 1.14 / thin, 1.14 / thin); H.multiplyMatrices(B, X); parts.head.setMatrixAt(b.i, H);
    for (const i of [0, 1]) {
      const o = i ? 1 : -1, flick = max(0, sin(time * 2.3 + b.seed + i * 2.1) - .93) * 5; place(X, .005, .112, o * .032, o * (.17 + b.ear[i] * .3 + (hopping ? .02 : 0)), -o * (.35 + b.ear[i]), ears - b.head[1] * .25 - flick * .5 + b.ear[i] * .25); Z.multiplyMatrices(H, X); parts.ear.setMatrixAt(b.i * 2 + i, Z);
      place(X, -.12, .1, o * .1, 0, 0, hind - pitch * (1 - k * .5), 1 / long, 1, 1); Z.multiplyMatrices(B, X); parts.hind.setMatrixAt(b.i * 2 + i, Z);
      const rub = w * (1.55 + sin(time * 13 + i * 1.4) * .28) + tall * .55, reach = 1 + clamp(sin(max(0, pitch)) * .9, 0, .7) * (1 - tall) * (1 - w); place(X, .12, .165, o * (.052 - w * .02), 0, 0, fore - pitch * (1 - tall * .6) + rub, 1, reach, 1); Z.multiplyMatrices(B, X); parts.fore.setMatrixAt(b.i * 2 + i, Z);
    }
    // where a shot hits it: rump, chest, head, ears
    b.c[0].set(-.12, .17, 0).applyMatrix4(B); b.c[1].set(.1, .19, 0).applyMatrix4(B); b.c[2].set(.07, .05, 0).applyMatrix4(H); b.c[3].set(.02, .2, 0).applyMatrix4(H); b.p3 = b.c[1];
  }
  const RAD = [.185, .15, .1, .085];

  return {
    list, root, KINDS, add, drop, scare, get count() { return count; }, mats,
    clear() { for (const b of list) drop(b); },
    update(dt, eye, time) {
      let far = 0; ties = 0; for (const b of list) if (b.on) { think(b, dt, eye); if (b.on) { pose(b, dt, time); far = b.i + 1; } }
      // (only as many are drawn as there are, and bows only for those who wear one)
      for (const m of [...all, ...shells]) m.count = far; for (const m of twice) m.count = far * 2; parts.bow.count = ties; if (ties) parts.bow.instanceColor.needsUpdate = true; dirty();
    },
    // the first one along a line. fat: how much bigger they count (metres), wide: and how much more for every metre away
    ray(o, d, far, fat = 0, wide = 0, skip = null) {
      let best = null; for (const b of list) { if (!b.on || (skip && skip.has(b))) continue; for (let i = 0; i < 4; i++) { const c = b.c[i], x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > far) continue; const r = RAD[i] * b.size + fat + t * wide, q = x * x + y * y + z * z - t * t; if (q > r * r) continue; const at = max(0, t - sqrt(r * r - q)); if (!best || at < best.t) best = { b, t: at, part: i }; } } return best;
    },
    // n: how much it loses. true: that was too much for it
    hurt(b, n) { b.hp -= n; b.hit = 1; if (b.hp > 0) { if (!b.scared) b.scared = 1; return false; } return true; },
    dispose() { root.removeFromParent(); for (const g of [...Object.values(geos), ...Object.values(coat), bow]) g.dispose(); for (const m of mats) m.dispose(); for (const m of [...Object.values(parts), ...shells]) m.dispose(); },
  };
}
