// Slapfall's sky: a wide gradient with a sun, a sea of clouds far below every place, big clouds standing out of it, the
// first stars at dusk, and the light. Each place has its own time of day (LOOK). The places are all around (0, 0, 0), so
// the clouds are too.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLow, OLD_V, OLD_F } from '../ocrng/card.js';
import { U, rng } from '../ocrng/kit.js';

// top, mid, low: the sky from overhead down to the horizon. dir: where the sun stands. lit, dim: a cloud's bright and its
// dark side. sky, ground: the soft light from above and from below. near, far: the haze.
const LOOK = {
  lobby: { top: '#3f86c9', mid: '#9cc9e6', low: '#fbe3c0', sunC: '#ffdcae', sun: 3.3, dir: [0.8, 0.52, 0.5], sky: '#cfe2f7', ground: '#cbb091', hemi: 1.55, lit: '#fff3e0', dim: '#93a9c9', near: 170, far: 1250, stars: 0, glow: 0.75 },
  normal: { top: '#2478cf', mid: '#79bdee', low: '#d8effa', sunC: '#fff1d8', sun: 3.5, dir: [0.5, 0.85, 0.42], sky: '#d5e9ff', ground: '#bdb390', hemi: 1.95, lit: '#ffffff', dim: '#95b6d9', near: 240, far: 1500, stars: 0, glow: 0.4 },
  solo: { top: '#3c6ea8', mid: '#c2b9ae', low: '#ffcf8f', sunC: '#ffc37d', sun: 3.5, dir: [-0.86, 0.36, 0.36], sky: '#d6d9ea', ground: '#c79a6d', hemi: 1.5, lit: '#ffe3bb', dim: '#9a8ea6', near: 200, far: 1300, stars: 0, glow: 1 },
  stage: { top: '#16213f', mid: '#4d5681', low: '#e39a70', sunC: '#ffab78', sun: 2.2, dir: [-0.62, 0.3, -0.74], sky: '#a5b2e6', ground: '#8a7088', hemi: 1.65, lit: '#e8a78c', dim: '#3f4a78', near: 170, far: 1150, stars: 1, glow: 0.85 },
};
const SEA = -84, TILE = 860;   // the cloud sea's middle height, and how many studs one cloud picture covers

// Heaps of round cloud, seen from above (or from the side, for the clouds that stand up): big balls, smaller ones on top of
// them, smaller ones on those. gens: [how many, radius from, to, how deep they sit in what is under them, where(r) -> x, y]
function heaps(W, H, wrap, gens, r) {
  const h = new Float32Array(W * H);
  for (const [n, r0, r1, deep, where] of gens) for (let i = 0; i < n; i++) {
    const [cx, cy, k = 1] = where(r), R = (r0 + r() * (r1 - r0)) * k, at = h[((cy | 0) + H) % H * W + ((cx | 0) + W) % W]; if (deep >= 0 && !at) continue;
    const z = (deep >= 0 ? at : 0) - R * Math.abs(deep);
    for (let y = Math.ceil(cy - R); y <= cy + R; y++) { if (!wrap && (y < 0 || y >= H)) continue; const yy = ((y % H) + H) % H * W; for (let x = Math.ceil(cx - R); x <= cx + R; x++) { if (!wrap && (x < 0 || x >= W)) continue; const q = R * R - (x - cx) ** 2 - (y - cy) ** 2; if (q <= 0) continue; const v = z + Math.sqrt(q), o = yy + ((x % W) + W) % W; if (v > h[o]) h[o] = v; } }
  }
  return h;
}
function blur(src, W, H, R, wrap) {   // a box blur, along and across
  const t = new Float32Array(W * H), o = new Float32Array(W * H), n = 2 * R + 1, at = (v, L) => (wrap ? (v + L) % L : Math.max(0, Math.min(L - 1, v)));
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -R; x <= R; x++) s += src[y * W + at(x, W)]; for (let x = 0; x < W; x++) { t[y * W + x] = s / n; s += src[y * W + at(x + R + 1, W)] - src[y * W + at(x - R, W)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -R; y <= R; y++) s += t[at(y, H) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += t[at(y + R + 1, H) * W + x] - t[at(y - R, H) * W + x]; } }
  return o;
}
function picture(data, W, H, wrap) { const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

// The sea from above. r, g: which way it faces, b: how high, a: how open (dark down between the heaps)
function seaPicture(S) {
  const r = rng(31), k = S / 1024, any = () => [r() * S, r() * S], soft = blur(heaps(S, S, true, [[70, 60 * k, 128 * k, -0.25, any], [360, 28 * k, 60 * k, 0.5, any], [1500, 11 * k, 26 * k, 0.55, any], [1800, 6 * k, 12 * k, 0.6, any]], r), S, S, Math.max(1, Math.round(2.4 * k)), true), wide = blur(blur(soft, S, S, Math.round(26 * k), true), S, S, Math.round(26 * k), true), out = new Uint8Array(S * S * 4);
  let top = 0; for (const v of soft) if (v > top) top = v;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = y * S + x, dx = soft[y * S + (x + 1) % S] - soft[y * S + (x + S - 1) % S], dy = soft[(y + 1) % S * S + x] - soft[(y + S - 1) % S * S + x], L = Math.hypot(dx, dy, 2);
    out[o * 4] = 128 - dx / L * 127; out[o * 4 + 1] = 128 - dy / L * 127; out[o * 4 + 2] = soft[o] / top * 255; out[o * 4 + 3] = Math.max(0, Math.min(255, 150 + (soft[o] - wide[o]) / (34 * k) * 105));
  }
  return picture(out, S, S, true);
}
// Four clouds from the side, two by two. r, g: which way it faces, b: how high up in the cloud, a: how thick
function cloudPicture(low) {
  const W = low ? 256 : 512, H = W / 2, out = new Uint8Array(W * 2 * H * 2 * 4), k = W / 512;
  for (let n = 0; n < 4; n++) {
    const r = rng(90 + n * 7), peaks = Array.from({ length: 2 + n % 3 }, (_, i, a) => [W * (0.3 + 0.4 * (i + 0.5) / (2 + n % 3)) + (r() - 0.5) * 40 * k, 0.45 + r() * 0.5]);
    const rise = x => Math.max(...peaks.map(([p, t]) => t * Math.exp(-(((x - p) / (W * 0.13)) ** 2))), 0.2 * Math.max(0, 1 - ((x - W / 2) / (W * 0.4)) ** 2));
    const spot = () => { const x = W * (0.14 + r() * 0.72), t = rise(x); return [x, H * (0.2 + Math.pow(r(), 0.8) * t * 0.52), 0.45 + t * 0.75]; };
    const h = blur(heaps(W, H, false, [[120, 24 * k, 50 * k, -0.1, spot], [190, 13 * k, 27 * k, 0.62, spot], [240, 6 * k, 13 * k, 0.66, spot]], r), W, H, Math.max(1, Math.round(1.7 * k)), false), solid = blur(blur(h.map(v => (v > 0 ? 1 : 0)), W, H, Math.round(5 * k), false), W, H, Math.round(3 * k), false);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = y * W + x, dx = h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)], dy = h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x], L = Math.hypot(dx, dy, 2), q = (((n >> 1) * H + y) * W * 2 + (n & 1) * W + x) * 4, foot = Math.min(1, Math.max(0, (y / H - 0.07) / 0.2));
      out[q] = 128 - dx / L * 127; out[q + 1] = 128 - dy / L * 127; out[q + 2] = y / H * 255; out[q + 3] = 255 * Math.min(1, Math.max(0, (solid[o] - 0.3) / 0.6)) * foot * foot * (3 - 2 * foot);
    }
  }
  return picture(out, W * 2, H * 2, false);
}

export function createSky(scene, { quality = 'medium', still = false } = {}) {
  const low = isLow(quality), bare = quality === 'lowest', high = quality === 'high', r = rng(77), group = new THREE.Group(), bin = []; scene.add(group);
  const keep = (g, m) => { bin.push(g, m); return [g, m]; }, C = v => ({ value: new THREE.Color(v) });
  // shared by the sky, the sea and the clouds, so that they always fit each other
  const u = { top: C('#000'), mid: C('#000'), low: C('#000'), sunC: C('#000'), lit: C('#000'), dim: C('#000'), dir: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: 0 }, time: { value: 0 } };
  const AIR = `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunC; uniform vec3 dir; uniform float glow;
vec3 air(vec3 d){ float h = max(d.y, 0.0), s = max(dot(d, dir), 0.0), n = max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(dir.xz)), 0.0);
vec3 c = mix(mid, top, smoothstep(0.12, 0.8, h)); c = mix(mix(low, mid, 0.72 * (1.0 - n)), c, smoothstep(0.0, 0.3, h));
return c + sunC * glow * (0.10 * pow(s, 5.0) + 0.22 * pow(s, 40.0) + 0.3 * pow(s, 400.0)); }`;
  const dome = new THREE.Mesh(...keep(new THREE.SphereGeometry(1000, 32, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
    fragmentShader: `varying vec3 vP; ${AIR}
void main(){ vec3 d = normalize(vP), c = air(d); float s = dot(d, dir); c = mix(c, vec3(1.0, 0.97, 0.88), smoothstep(0.9990, 0.9995, s));
c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}` }))); dome.renderOrder = 10; dome.frustumCulled = false; group.add(dome);   // xyww: as far away as can be. Drawn after everything solid, so that nothing is painted that gets covered (the sea and the stars too)

  // the first stars
  const starN = 420, sp = new Float32Array(starN * 3), ss = new Float32Array(starN), v = new THREE.Vector3();
  for (let i = 0; i < starN; i++) { v.set(r() - 0.5, 0.12 + r() * 0.75, r() - 0.5).normalize().multiplyScalar(960); sp.set([v.x, v.y, v.z], i * 3); ss[i] = r() < 0.08 ? 3.4 : 1.2 + r() * 1.1; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('size', new THREE.BufferAttribute(ss, 1));
  const stars = new THREE.Points(...keep(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, time: u.time },
    vertexShader: 'attribute float size; uniform float time; varying float a; void main(){ a = smoothstep(100.0, 420.0, position.y) * (0.75 + 0.25 * sin(time * 0.6 + position.x)); gl_PointSize = size * 1.6; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
    fragmentShader: 'uniform float k; varying float a; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.95, 0.86), k * a * (1.0 - smoothstep(0.15, 0.5, d))); }' }))); stars.renderOrder = -9; stars.frustumCulled = false; group.add(stars);

  // ---- the sea of clouds: a round sheet that the picture lifts into heaps, finer near the middle ----
  const sea = seaPicture(low ? 512 : 1024); bin.push(sea);
  const rings = [0]; for (let q = low ? 22 : 13; rings[rings.length - 1] < 1900; ) { const a = rings[rings.length - 1]; rings.push(a + Math.max(q, a * (low ? 0.085 : 0.052))); }
  const A = low ? 72 : 128, P = [], I = []; rings.forEach(d => { for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2; P.push(Math.cos(a) * d, 0, Math.sin(a) * d); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; I.push(a, b, b + A, a, b + A, a + A); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I);
  const seaMesh = new THREE.Mesh(...keep(gg, new THREE.ShaderMaterial({
    uniforms: { ...u, map: { value: sea } },
    vertexShader: `${OLD_V}uniform sampler2D map; uniform float time; varying vec3 vW; varying vec2 vA; varying vec2 vB;
void main(){ vec3 p = position; vA = p.xz / ${TILE}.0 + vec2(time * 0.0016, time * 0.0005); vB = mat2(0.8, 0.6, -0.6, 0.8) * p.xz / ${(TILE * 2.7).toFixed(1)} + vec2(-time * 0.0004, time * 0.0005);
float h = textureLod(map, vA, 4.5).b * 46.0 + textureLod(map, vB, 3.5).b * 58.0; p.y = ${SEA}.0 - 46.0 + h * (1.0 - smoothstep(500.0, 1700.0, length(p.xz))) + 46.0 * smoothstep(500.0, 1700.0, length(p.xz)); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${OLD_F}uniform sampler2D map; uniform vec3 lit; uniform vec3 dim; varying vec3 vW; varying vec2 vA; varying vec2 vB; ${AIR}
void main(){ vec4 a = texture2D(map, vA), b = texture2D(map, vB); vec2 sd = normalize(dir.xz), sb = mat2(0.8, 0.6, -0.6, 0.8) * sd;
vec2 na = (a.rg - 0.5) * 2.0, nb = mat2(0.8, -0.6, 0.6, 0.8) * ((b.rg - 0.5) * 2.0); vec2 s = na * 0.9 + nb * 0.8; vec3 n = normalize(vec3(s.x, 0.75, s.y));
float h = a.b * 46.0 + b.b * 58.0, sh = 0.0;${bare ? '' : ` for (int i = 1; i < 4; i++) { float q = float(i) * 17.0; sh = max(sh, (textureLod(map, vA + sd * q / ${TILE}.0, 2.0).b * 46.0 + textureLod(map, vB + sb * q / ${(TILE * 2.7).toFixed(1)}, 1.0).b * 58.0 - h) - q * dir.y / max(0.25, length(dir.xz)) * 0.8); }`}
float l = clamp(dot(n, normalize(dir + vec3(0.0, 0.25, 0.0))) * 0.62 + 0.42, 0.0, 1.0) * (1.0 - 0.55 * smoothstep(0.0, 16.0, sh)); l = mix(l, 1.0, 0.12) * mix(0.55, 1.0, a.a) * mix(0.68, 1.0, smoothstep(0.15, 0.75, b.a));
vec3 e = vW - cameraPosition; float D = length(e); vec3 d = e / D, c = mix(dim, lit, smoothstep(0.12, 0.92, l)); c += sunC * glow * 0.10 * l * pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(dir.x, 0.0, dir.z))), 0.0), 4.0);
c = mix(c, air(vec3(d.x, 0.0, d.z)), smoothstep(120.0, 1500.0, D) * 0.93 + 0.07 * smoothstep(1400.0, 1800.0, D)); gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}` }))); seaMesh.renderOrder = 9; seaMesh.frustumCulled = false; group.add(seaMesh);

  // ---- clouds that stand up: pictures that turn towards you, lit from where the sun is. The farthest are drawn first ----
  const puffs = cloudPicture(low); bin.push(puffs);
  const N = bare ? 12 : low ? 20 : 34, list = Array.from({ length: N }, (_, i) => { const deep = i % 3 !== 0, a = i * 2.39996 + r() * 0.5, d = deep ? 430 + r() * 900 : 520 + r() * 800, w = deep ? 260 + r() * 330 : 150 + r() * 230; return { a, d, w, y: deep ? -98 + r() * 16 : 110 + r() * 250, n: i % 4, flip: r() < 0.5 ? -1 : 1, v: (0.5 + r() * 0.7) * (deep ? 0.0009 : 0.0018) }; }).sort((a, b) => b.d - a.d);
  const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.instanceCount = N;
  const IA = new Float32Array(N * 4), IB = new Float32Array(N * 3); list.forEach((o, i) => { IA.set([o.a, o.d, o.w, o.y], i * 4); IB.set([o.n, o.flip, o.v], i * 3); }); pg.setAttribute('ia', new THREE.InstancedBufferAttribute(IA, 4)); pg.setAttribute('ib', new THREE.InstancedBufferAttribute(IB, 3));
  const cloudMesh = new THREE.Mesh(...keep(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...u, map: { value: puffs } },
    vertexShader: `attribute vec4 ia; attribute vec3 ib; uniform float time; varying vec2 vU; varying vec3 vW; varying vec3 vR; varying float vF;
void main(){ float a = ia.x + time * ib.z; vec3 c = vec3(cos(a) * ia.y, ia.w, sin(a) * ia.y), f = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z)); vR = vec3(f.z, 0.0, -f.x); vF = ib.y;
vec3 p = c + vR * position.x * ia.z + vec3(0.0, position.y * ia.z * 0.5, 0.0); vU = vec2((mod(ib.x, 2.0) + (position.x * ib.y + 0.5) * 0.996 + 0.002) * 0.5, (floor(ib.x / 2.0) + position.y * 0.996 + 0.002) * 0.5); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 lit; uniform vec3 dim; varying vec2 vU; varying vec3 vW; varying vec3 vR; varying float vF; ${AIR}
void main(){ vec4 t = texture2D(map, vU); if (t.a < 0.01) discard; vec2 q = (t.rg - 0.5) * 2.0; q.x *= vF; vec3 f = vec3(-vR.z, 0.0, vR.x), n = normalize(vR * q.x + vec3(0.0, q.y, 0.0) + f * sqrt(max(0.05, 1.0 - dot(q, q))));
float l = dot(n, dir) * 0.5 + 0.5; l = l * 0.72 + 0.34 * t.b; vec3 e = vW - cameraPosition; float D = length(e); vec3 d = e / D, c = mix(dim, lit, smoothstep(0.22, 0.92, l)); float s = max(dot(d, dir), 0.0); c += sunC * glow * (0.35 * pow(s, 10.0) * (1.0 - t.a * 0.6));
c = mix(c, air(d), smoothstep(200.0, 1500.0, D) * 0.72); gl_FragColor = vec4(c, t.a * smoothstep(-100.0, -62.0, vW.y));
#include <colorspace_fragment>
}` }))); cloudMesh.frustumCulled = false; cloudMesh.renderOrder = 1; group.add(cloudMesh);

  // ---- light ----
  const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1), sun = new THREE.DirectionalLight('#ffffff', 1); group.add(hemi, sun, sun.target);
  const RANGE = 150, MAP = high ? 4096 : 2048;
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(MAP, MAP); Object.assign(sun.shadow.camera, { left: -RANGE, right: RANGE, top: RANGE, bottom: -RANGE, near: 1, far: 760 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = high ? 0.12 : 0.22; sun.shadow.autoUpdate = false; }
  const fogWas = scene.fog; scene.fog = new THREE.Fog('#ffffff', 170, 1250);

  // ---- what it looks like now, on its way to what it should look like ----
  const read = n => { const L = LOOK[n] || LOOK.lobby, o = {}; for (const k in L) o[k] = typeof L[k] === 'string' ? new THREE.Color(L[k]) : k === 'dir' ? new THREE.Vector3(...L.dir).normalize() : L[k]; return o; };
  let want = read('lobby'), now = read('lobby'), tick = 0, busy = 0, first = true; const right = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), spot = new THREE.Vector3();
  return {
    sun, hemi, group,
    use(preset, instantly) { want = read(preset); if (instantly) { now = read(preset); first = true; } },
    update(dt, t, env) {
      const k = 1 - Math.exp(-dt * 1.6); for (const a in want) { if (typeof want[a] === 'number') now[a] += (want[a] - now[a]) * k; else now[a].lerp(want[a], k); } now.dir.normalize();
      for (const a of ['top', 'mid', 'low', 'sunC', 'lit', 'dim']) u[a].value.copy(now[a]); u.dir.value.copy(now.dir); u.glow.value = now.glow; u.time.value = t % 100000 * (still ? 0.4 : 1);
      stars.material.uniforms.k.value = now.stars; stars.visible = now.stars > 0.02; dome.position.copy(env.camPos); stars.position.copy(env.camPos);
      hemi.color.copy(now.sky); hemi.groundColor.copy(now.ground); hemi.intensity = now.hemi; sun.color.copy(now.sunC); sun.intensity = now.sun;
      scene.fog.color.copy(now.low).lerp(now.mid, 0.45); scene.fog.near = now.near; scene.fog.far = now.far;
      U.uNight.value = 0; U.uTopAmt.value = 0; U.uLeaf.value.copy(now.sunC).multiplyScalar(now.sun * 0.055 + now.hemi * 0.05);
      // the shadow picture follows you in whole steps of its own dots, so that shadows don't crawl
      const d = now.dir, f = env.focus || env.camPos;
      if (!low) { right.set(d.z, 0, -d.x).normalize(); up.crossVectors(d, right); const s = RANGE * 2 / MAP; at.copy(right).multiplyScalar(Math.round(f.dot(right) / s) * s).addScaledVector(up, Math.round(f.dot(up) / s) * s).addScaledVector(d, f.dot(d)); busy = Math.max(0, Math.min(240, busy + (dt > 0.021 ? 2 : -1))); if (first || busy < 120 || ++tick % 2 === 0) sun.shadow.needsUpdate = true; } else at.copy(f);
      sun.target.position.copy(at); sun.position.copy(spot.copy(at).addScaledVector(d, 380)); first = false;
    },
    dispose() { group.removeFromParent(); for (const b of bin) b.dispose(); if (sun.shadow.map) sun.shadow.map.dispose(); hemi.dispose(); sun.dispose(); scene.fog = fogWas; },
  };
}
