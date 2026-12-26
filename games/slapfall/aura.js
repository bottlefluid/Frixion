// Slapfall: what moves around a glove. OVERKILL: dark curls of smoke, red bolts now and then, sparks (pale smoke once it has
// gone out). UNDERKILL: the same in blue. Phantom: thin smoke, and SPECTATOR even less. Frostbite: snow. The Flex: gold dust. All of one glove is one
// draw call, and it lives in the world, not in the glove, so it stays behind for a moment when the glove moves.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { drawTex } from '../avatar/f6.js';
import { rng, noise, smooth } from '../ocrng/kit.js';

const { sin, cos, PI, max, min, hypot } = Math, TAU = PI * 2, V3 = THREE.Vector3, lerp = (a, b, k) => a + (b - a) * k;
// The pictures, 4 x 4. Red: how thick the smoke is there. Green: bright threads, and the middle of a bolt. Blue: its light.
// 0 to 7 curls of smoke, 8 to 11 bolts, 13 a flake, 14 a spark
const CELL = 128, CURL = 104;
// A curl of smoke, like ink in water: a streaked patch that a few slow whirls have carried along and folded over. Every
// point looks back along its way to where it came from.
function curl(d, i, r) {
  const wh = Array.from({ length: 4 }, (_, k) => [(r() - 0.5) * 1.5, (r() - 0.5) * 1.5, 0.34 + r() * 0.36, (k % 2 ? 1 : -1) * (0.8 + r() * 0.7)]), a = r() * PI, ca = cos(a), sa = sin(a), long = 0.7 + r() * 0.2, wide = 0.2 + r() * 0.16, f = 6 + r() * 4, ph = r() * 40;
  for (let py = 0; py < CURL; py++) for (let px = 0; px < CURL; px++) {
    let x = (px + 0.5) / CURL * 2 - 1, y = (py + 0.5) / CURL * 2 - 1; const edge = smooth(1, 0.72, hypot(x, y)); const o = (py * CURL + px) * 4; d[o + 3] = 255; if (!edge) continue;
    for (let s = 0; s < 14; s++) { let u = 0, v = 0; for (const [cx, cy, w, k] of wh) { const X = x - cx, Y = y - cy, q = 1 / (1 + (X * X + Y * Y) / (w * w)), e = k * q * q; u -= Y * e; v += X * e; } x -= u * 0.2; y -= v * 0.2; }
    const l = x * ca + y * sa, m = y * ca - x * sa, e = 1 - (l / long) ** 2 - (m / wide) ** 2; if (e <= 0) continue;
    const n = noise(l * 3 + ph, m * f * 1.7 + 9, i), t = noise(l * 1.6 + ph, m * f * 2.6, i + 5), body = e ** 0.7 * edge * (0.1 + 0.9 * smooth(0.3, 0.72, n)); d[o] = 255 * min(1, body); d[o + 1] = 255 * edge * smooth(0, 0.3, e) * smooth(0.55, 0.9, t) * 0.55;
  }
}
function paint(g) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  const small = document.createElement('canvas'); small.width = small.height = CURL; const q = small.getContext('2d'); g.imageSmoothingQuality = 'high'; for (let i = 0; i < 8; i++) { const m = q.createImageData(CURL, CURL); curl(m.data, i, rng(60 + i * 7)); q.putImageData(m, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; for (const [x, y] of [[-1.6, -0.6], [0.6, -1.6], [1.6, 0.6], [-0.6, 1.6]]) g.drawImage(small, i % 4 * 256 + x, Math.floor(i / 4) * 256 + y, 256, 256); g.globalAlpha = 1; }   // (four times, a little apart: soft edges)
  g.scale(2, 2); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  const at = (i, draw) => { g.save(); g.beginPath(); g.rect(i % 4 * CELL, Math.floor(i / 4) * CELL, CELL, CELL); g.clip(); g.translate(i % 4 * CELL + 64, Math.floor(i / 4) * CELL + 64); draw(rng(40 + i * 7)); g.restore(); };
  // a bolt: a jagged line with a branch or two
  for (let i = 8; i < 12; i++) at(i, r => {
    const line = (x, y, a, len, n) => { const l = [[x, y]]; for (let k = 0; k < n; k++) { const b = a + (k % 2 ? 1 : -1) * (0.45 + r() * 0.55), s = len / n * (0.7 + r() * 0.6); x += cos(b) * s; y += sin(b) * s; l.push([x, y]); } return l; };
    const main = line(-46, (r() - 0.5) * 24, (r() - 0.5) * 0.3, 96, 8), all = [main, line(...main[3], 0.8 + r() * 0.3, 32, 3), line(...main[5], -0.9 - r() * 0.3, 28, 3)];
    const go = l => { g.beginPath(); l.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };
    all.forEach((l, n) => { for (const [w, a] of [[19, 0.07], [12, 0.13], [7.5, 0.3], [4.6, 0.7]]) { g.strokeStyle = `rgba(0,0,255,${a * (n ? 0.7 : 1)})`; g.lineWidth = w; go(l); } g.strokeStyle = `rgba(0,255,0,${n ? 0.65 : 1})`; g.lineWidth = n ? 1.2 : 2; go(l); });
  });
  const ball = (color, R, mid) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, color); f.addColorStop(mid, color); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(-64, -64, 128, 128); };
  at(13, () => ball('rgba(255,255,0,1)', 50, 0.35)); at(14, () => { ball('rgba(0,0,255,.8)', 58, 0.02); ball('rgba(0,255,0,1)', 20, 0.4); });
}
const sheet = () => { const t = drawTex('slap-aura', 1024, 1024, paint); t.colorSpace = THREE.NoColorSpace; return t; };

// How each one looks and moves. smoke: how many, how fast they rise, how long they last, their size first and last, how thick
const LIKE = {
  red: { dark: '#1a0003', mid: '#c4060f', glow: '#ff0d08', core: '#ff5a48', smoke: [20, 0.42, 2.7, 1.15, 2.2, 0.95], bolts: 4, sparks: 9 },
  blue: { dark: '#00061f', mid: '#0a3fd8', glow: '#1f6bff', core: '#a9d2ff', smoke: [20, 0.42, 2.7, 1.15, 2.2, 0.95], bolts: 4, sparks: 9 },
  mist: { dark: '#3b3f49', mid: '#b9bec9', glow: '#000000', core: '#ffffff', smoke: [6, 0.26, 3.6, 0.7, 1.6, 0.34], bolts: 0, sparks: 0 },
  ash: { dark: '#8c8783', mid: '#dcd8d3', glow: '#000000', core: '#ffffff', smoke: [9, 0.7, 3, 0.9, 2.2, 0.5], bolts: 0, sparks: 0 },
  shade: { dark: '#2a2738', mid: '#8f8ab0', glow: '#000000', core: '#c9c5e6', smoke: [9, 0.34, 3.2, 0.8, 1.7, 0.62], bolts: 0, sparks: 0 },
  snow: { dark: '#ffffff', mid: '#ffffff', glow: '#000000', core: '#ffffff', smoke: [0], bolts: 0, sparks: 0, flakes: 14 },
  gold: { dark: '#8a5a10', mid: '#ffce5a', glow: '#ffb42e', core: '#fff4cf', smoke: [0], bolts: 0, sparks: 8 },
};
const mats = {};
const material = kind => mats[kind] || (mats[kind] = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: kind !== 'red' && kind !== 'blue', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  uniforms: { uMap: { value: sheet() }, ...Object.fromEntries(['dark', 'mid', 'glow', 'core'].map(k => ['u' + k, { value: new THREE.Color(LIKE[kind][k]) }])) },
  // (at: place and size, in the world. how: turned by, which picture, how much of it shows, how far it winds up)
  vertexShader: `attribute vec4 at; attribute vec4 how; varying vec2 vUv; varying vec2 vCell; varying float vA; varying float vWind;
void main() { vUv = position.xy; vCell = vec2( mod( how.y, 4.0 ), 3.0 - floor( how.y / 4.0 ) ); vA = how.z; vWind = how.w; vec4 p = viewMatrix * vec4( at.xyz, 1.0 ); float c = cos( how.x ), s = sin( how.x ); p.xy += mat2( c, s, -s, c ) * position.xy * at.w; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 udark, umid, uglow, ucore; varying vec2 vUv; varying vec2 vCell; varying float vA; varying float vWind;
void main() { float r = length( vUv ) * 2.0, w = vWind * max( 0.0, 1.0 - r ); vec2 q = mat2( cos( w ), sin( w ), -sin( w ), cos( w ) ) * vUv; vec3 t = texture2D( uMap, ( vCell + clamp( q + 0.5, 0.01, 0.99 ) ) / 4.0 ).rgb;
float lit = step( 0.012, t.b ), body = min( 1.0, t.r * 1.2 ), thread = t.g * ( 1.0 - lit ), a = body * vA; vec3 c = mix( udark, umid, clamp( thread * 1.6 + ( 1.0 - body ) * 0.7, 0.0, 1.0 ) ) * a;
float glow = min( 1.0, t.b * 0.95 ) * vA, core = t.g * lit * vA; c = mix( mix( c, uglow, glow ), ucore, core ); a = 1.0 - ( 1.0 - a ) * ( 1.0 - glow ) * ( 1.0 - core ); if ( a < 0.004 ) discard;
gl_FragColor = vec4( c / a, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor = vec4( gl_FragColor.rgb * a, a ); }`,
}));

// Where things come off the hand, in the glove's own space (gloves.js: the wrist is at y = 1.95, the palm looks to +z):
// the tips, between the fingers, along both edges, the wrist. The last two numbers: which way is out.
const OFF = [[0.64, 3.95, 0.05, 0.4, 0.9], [0.2, 4.2, 0.05, 0.1, 1], [-0.26, 4.05, 0.05, -0.2, 1], [-0.64, 3.68, 0.04, -0.6, 0.8], [1.02, 3.2, 0.14, 0.9, 0.4], [0.3, 3.05, 0, 0.3, 0.8], [-0.02, 3.1, 0, 0, 1], [-0.32, 3, 0, -0.3, 0.8], [-0.56, 2.7, 0, -1, 0.2], [-0.48, 2.25, 0, -1, -0.2], [0.55, 2.4, 0.05, 1, 0], [0.75, 2.7, 0.1, 0.9, -0.3], [0.2, 2.05, 0, 0.6, -0.4], [-0.25, 2, 0, -0.6, -0.4], [0.1, 2.6, 0.2, 0.3, 0.3], [0, 2.5, -0.2, -0.2, 0.3]];
const ROUND = [[-0.95, 3.75, 2.75], [0.9, 3.9, 0.5], [-0.9, 2.3, 3.5], [0.95, 2.15, 5.6], [1.35, 3.1, 0.2], [-0.2, 4.45, 1.7]];   // where bolts are, and how they're turned
const quad = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];

export function createAura(group) {
  let kind = null, lite = false, still = false, m = null, S = [], K = null, fresh = true; const r = rng(31), v = new V3(), was = new V3(), M = new THREE.Matrix4(); let at, how;
  function set(to, less = false, calm = false) {
    if (to === kind && less === lite && calm === still) return; clear(); kind = to; lite = less; still = calm; if (!to) return; K = LIKE[to];
    const few = n => (lite ? Math.ceil(n * 0.4) : n); S = [];
    for (let i = 0, n = few(K.smoke[0]); i < n; i++) S.push({ is: 0, n: i, t: -i / n, life: K.smoke[2] * (0.75 + r() * 0.5), p: new V3(), v: new V3(), ph: r() * 9, turn: 0, wind: 0, cell: 0, size: 1 });
    for (let i = 0; i < few(K.bolts); i++) S.push({ is: 1, n: i, t: 0, wait: 0.3 + i * 0.5, a: 0, cell: 8, k: 0, turn: 0, size: 1 });
    for (let i = 0, n = lite ? 0 : K.sparks; i < n; i++) S.push({ is: 2, n: i, t: -i / n, life: 1.1 + r() * 0.8, p: new V3(), v: new V3(), ph: r() * 9 });
    for (let i = 0, n = few(K.flakes || 0); i < n; i++) S.push({ is: 3, n: i, t: -i / n, life: 2.2 + r(), p: new V3(), v: new V3(), ph: r() * 9 });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = S.length;
    at = new THREE.InstancedBufferAttribute(new Float32Array(S.length * 4), 4); how = new THREE.InstancedBufferAttribute(new Float32Array(S.length * 4), 4); at.setUsage(THREE.DynamicDrawUsage); how.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('how', how); g.boundingSphere = new THREE.Sphere(new V3(0, 2.6, 0), 4.5);
    m = new THREE.Mesh(g, material(to)); m.renderOrder = 3; m.userData.aura = true; group.add(m); fresh = true;
  }
  function clear() { if (!m) return; group.remove(m); m.geometry.dispose(); m = null; kind = null; }
  // one starts: somewhere on the hand, on its way out and up
  function start(o, size) {
    const q = OFF[Math.floor(r() * OFF.length)]; o.p.set(q[0] + (r() - 0.5) * 0.24, q[1] + (r() - 0.5) * 0.24, q[2] + (r() - 0.5) * 0.3).applyMatrix4(M); o.v.set(q[3], q[4] * 0.4, (r() - 0.5) * 1.2).transformDirection(M).multiplyScalar(size * (0.16 + r() * 0.2)); o.turn = r() * TAU; o.spin = (r() - 0.5) * 0.9; o.cell = Math.floor(r() * 8); o.size = 0.75 + r() * 0.5; o.wind = (r() - 0.5) * 1.6;
  }
  function tick(dt, t) {
    if (!m || !m.visible) return; M.copy(group.matrixWorld); const e = M.elements, big = hypot(e[4], e[5], e[6]) || 1; let i = 0;
    if (fresh) { let top = group; while (top.parent) top = top.parent; if (!top.isScene) return; group.updateWorldMatrix(true, false); fresh = false; was.set(group.matrixWorld.elements[12], group.matrixWorld.elements[13], group.matrixWorld.elements[14]); if (!still) for (let k = 0; k < 40; k++) tick(0.08, t - 3.2 + k * 0.08); return tick(dt, t); }   // (as if it had been there for a while)
    v.set(e[12], e[13], e[14]); if (v.distanceToSquared(was) > 100) { was.subVectors(v, was); for (const o of S) if (o.p) o.p.add(was); } was.copy(v);   // (put somewhere else: all of it comes along)
    const put = (p, s, turn, cell, a, wind = 0) => { at.setXYZW(i, p.x, p.y, p.z, s * big); how.setXYZW(i, turn, cell, a, wind); i++; };
    for (const o of S) {
      if (still) {   // the same picture all the time, on the hand
        if (o.is === 1) { const q = ROUND[o.n]; put(v.set(q[0], q[1], 0.1).applyMatrix4(M), 0.95, q[2], 8 + o.n % 4, 0.9); } else { const q = OFF[(o.n * 5 + 1) % OFF.length], w = 0.12 + (o.n * 37 % 10) / 28; v.set(q[0] + q[3] * w, q[1] + q[4] * w, q[2] + (o.n % 3 - 1) * 0.2).applyMatrix4(M); if (o.is === 0) put(v, lerp(K.smoke[3], K.smoke[4], (o.n * 3 % 7) / 7), o.n * 2.4, o.n % 8, K.smoke[5] * 0.8, 0.5); else put(v, o.is === 3 ? 0.11 : 0.09, 0, o.is === 3 ? 13 : 14, 0.8); }
        continue;
      }
      if (o.is === 1) {   // a bolt: there for a third of a second, then somewhere else after a while
        if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) { o.t = 0; o.k = Math.floor(r() * ROUND.length); o.cell = 8 + Math.floor(r() * 4); o.turn = (r() - 0.5) * 0.7; o.size = 0.75 + r() * 0.45; } put(v.set(0, 0, 0), 0, 0, 8, 0); continue; }
        o.t += dt; const k = o.t / 0.42, q = ROUND[o.k]; if (k >= 1) o.wait = 0.5 + r() * 1.9; put(v.set(q[0], q[1], 0.05).applyMatrix4(M), o.size, q[2] + o.turn, o.cell, smooth(0, 0.16, k) * (1 - smooth(0.4, 1, k)) * (0.82 + 0.18 * sin(o.t * 60)));
        continue;
      }
      const old = o.t; o.t += dt / o.life; if (o.t >= 1) o.t -= 1; if (o.t < 0) { put(v.set(0, 0, 0), 0, 0, 0, 0); continue; } if (old < 0 || o.t < old) { start(o, big); if (o.is === 3) o.p.y += r() * 0.9 * big; }
      const k = o.t;
      if (o.is === 0) { o.v.y += (K.smoke[1] * big - o.v.y) * dt * 0.9; o.p.addScaledVector(o.v, dt); o.p.x += sin(t * 1.4 + o.ph) * dt * 0.16 * big; o.p.z += cos(t * 1.1 + o.ph * 2) * dt * 0.16 * big; o.turn += o.spin * dt; put(o.p, lerp(K.smoke[3], K.smoke[4], 1 - (1 - k) ** 2) * o.size, o.turn, o.cell, K.smoke[5] * smooth(0, 0.18, k) * (1 - smooth(0.5, 1, k)), o.wind * (1 + k * 2.2)); }
      else if (o.is === 2) { o.v.y += dt * 0.9 * big; o.p.addScaledVector(o.v, dt * 1.6); o.p.x += sin(t * 3 + o.ph) * dt * 0.3; put(o.p, 0.16 * (1 - k * 0.6), 0, 14, smooth(0, 0.1, k) * (1 - k)); }
      else { o.p.y -= dt * 0.5 * big; o.p.x += (o.v.x * 0.5 + sin(t * 1.6 + o.ph) * 0.2) * dt; o.p.z += (o.v.z * 0.5 + cos(t * 1.3 + o.ph) * 0.2) * dt; put(o.p, 0.12 * o.size, 0, 13, smooth(0, 0.15, k) * (1 - smooth(0.6, 1, k))); }
    }
    at.needsUpdate = how.needsUpdate = true;
  }
  return { set, tick, dispose: clear, get kind() { return kind; }, get mesh() { return m; } };
}
