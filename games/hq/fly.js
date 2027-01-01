// Everything that flies in an air raid: the jets and how they fly, their missiles, the shells and guided missiles from the roof,
// the trails they draw, parachutes, and the shield. In metres, the tower stands at 0, 0. No jet comes near it: they turn away early.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { JETS, skin } from './planes.js';
const { sin, cos, min, max, abs, hypot, exp, atan2, PI, random, floor } = Math, TAU = PI * 2, V3 = (...a) => new THREE.Vector3(...a), clamp = (v, a, b) => max(a, min(b, v)), UP = V3(0, 1, 0), rnd = (a, b) => a + random() * (b - a);
export const EYE = V3(0, 203.2, 0), DOME = { y: 197, r: 54 }, SHELL = 900, SIZE = 3.2, NEAR = 262, HIT = 24, ROCKET = 170;

// ---------------- the ribbons behind missiles, wing tips and shells ----------------
export class Trails {
  constructor(scene, { cap = 44, len = 40 } = {}) {
    this.cap = cap; this.len = len; this.list = []; const n = cap * len * 2, idx = []; this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); for (let t = 0; t < cap; t++) for (let i = 0; i < len - 1; i++) { const a = (t * len + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V3(), 1e9);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 col; varying vec4 c; void main() { c = col; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec4 c; void main() { gl_FragColor = c;\n#include <colorspace_fragment>\n}' });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); g.setDrawRange(0, 0); this.color = new THREE.Color();
  }
  // w: width at the start, grow: how much wider at the end, a: how thick, life: seconds
  make(color, { w = 1.6, grow = 3, a = .7, life = 2 } = {}) { if (this.list.length >= this.cap) { const i = this.list.findIndex(t => t.done); this.list.splice(max(0, i), 1); } this.color.set(color); const t = { p: [], c: [this.color.r, this.color.g, this.color.b], w, grow, a, life, gap: life / (this.len - 3), t: 9, k: 1, done: false }; this.list.push(t); return t; }
  put(t, at, k = 1) { t.now = [at.x, at.y, at.z]; t.k = k; }
  update(dt, cam) {
    const L = this.len, P = this.P, C = this.C; let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) { const t = this.list[i]; for (const q of t.p) q[3] += dt; while (t.p.length && t.p.at(-1)[3] > t.life) t.p.pop(); if (t.done && !t.p.length) { this.list.splice(i, 1); continue; } t.t += dt; if (!t.done && t.now && t.t >= t.gap) { t.t = 0; t.p.unshift([...t.now, 0, t.k]); if (t.p.length > L - 1) t.p.length = L - 1; } }
    for (const t of this.list) {
      const at = n * L, head = !t.done && t.now ? [...t.now, 0, t.k] : t.p[0]; n++; let last = null;
      for (let i = 0; i < L; i++) {
        const q = i === 0 ? head : t.p[min(i - 1, t.p.length - 1)] || head, o = (at + i) * 2; if (!q) { P.fill(0, o * 3, o * 3 + 6); C.fill(0, o * 4, o * 4 + 8); continue; } const p = t.p[min(i, t.p.length - 1)] || q; let dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; if (last && dx * dx + dy * dy + dz * dz < .01) [dx, dy, dz] = last; else last = [dx, dy, dz];
        const cx = cam.x - q[0], cy = cam.y - q[1], cz = cam.z - q[2]; let sx = dy * cz - dz * cy, sy = dz * cx - dx * cz, sz = dx * cy - dy * cx; const l = hypot(sx, sy, sz) || 1, age = q[3] / t.life, w = t.w * (1 + t.grow * age) / 2 / l; sx *= w; sy *= w; sz *= w;
        P[o * 3] = q[0] + sx; P[o * 3 + 1] = q[1] + sy; P[o * 3 + 2] = q[2] + sz; P[o * 3 + 3] = q[0] - sx; P[o * 3 + 4] = q[1] - sy; P[o * 3 + 5] = q[2] - sz; const a = i > t.p.length ? 0 : t.a * q[4] * (1 - age) ** 1.4; for (let k = 0; k < 2; k++) { C[(o + k) * 4] = t.c[0]; C[(o + k) * 4 + 1] = t.c[1]; C[(o + k) * 4 + 2] = t.c[2]; C[(o + k) * 4 + 3] = a; }
      }
    }
    this.g.setDrawRange(0, n * (L - 1) * 6); if (n) { this.g.attributes.position.needsUpdate = true; this.g.attributes.col.needsUpdate = true; }
  }
  clear() { this.list.length = 0; } dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}

// ---------------- the shield: a dome one only sees where something hits it ----------------
export class Shield {
  constructor(scene, still) {
    this.still = still; this.hits = Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 9)); this.i = 0; const u = this.u = { h: { value: this.hits }, c: { value: new THREE.Color('#8fd8ff') }, on: { value: 1 }, all: { value: 0 }, t: { value: 0 } };
    this.g = new THREE.SphereGeometry(1, 48, 28, 0, TAU, 0, PI * .62); this.m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 p; varying vec3 n; varying vec3 e; void main() { p = position; vec4 v = modelViewMatrix * vec4( position, 1.0 ); n = normalize( normalMatrix * normal ); e = normalize( -v.xyz ); gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec3 p, n, e; uniform vec4 h[6]; uniform vec3 c; uniform float on, all, t;
      float hex( vec2 q ) { q *= vec2( 1.0, 1.1547 ); vec2 i = floor( q ), f = q - i; float o = mod( i.y, 2.0 ); q.x += o * 0.5; vec2 a = abs( fract( q ) - 0.5 ); return smoothstep( 0.4, 0.5, max( a.x, a.y * 0.9 + a.x * 0.45 ) ); }
      void main() { vec3 d = normalize( p ); vec2 q = vec2( atan( d.x, d.z ) * 7.0, d.y * 9.0 ); float net = hex( q ), rim = pow( 1.0 - abs( dot( n, e ) ), 3.0 ), a = rim * 0.1 + all * ( 0.12 + 0.5 * net );
        for ( int i = 0; i < 6; i++ ) { float age = h[ i ].w; if ( age > 1.6 ) continue; float r = acos( clamp( dot( d, h[ i ].xyz ), -1.0, 1.0 ) ), w = age * 0.9, ring = smoothstep( 0.13, 0.0, abs( r - w ) ), core = smoothstep( 0.34, 0.0, r ) * exp( -age * 4.0 ); a += ( ring * ( 0.25 + net ) * 0.75 + core * ( 0.7 + net ) + smoothstep( w + 0.05, w - 0.5, r ) * net * 0.22 ) * ( 1.0 - age / 1.6 ); }
        gl_FragColor = vec4( c, a / ( 1.0 + a * 1.35 ) * on );
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.position.y = DOME.y; this.mesh.scale.setScalar(DOME.r); this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  hit(at) { const v = V3(at.x, at.y - DOME.y, at.z).normalize(); this.hits[this.i++ % 6].set(v.x, v.y, v.z, 0); }
  // power 0 to 1: blue, then amber, then red
  update(dt, power) { const u = this.u; for (const q of this.hits) q.w += dt; u.all.value = max(0, u.all.value - dt * 1.4); u.c.value.set(power > .5 ? '#8fd8ff' : power > .25 ? '#ffc063' : '#ff6a4a'); u.on.value += ((power > 0 ? 1 : 0) - u.on.value) * min(1, dt * 3); }
  flash(v = 1) { this.u.all.value = v; } dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}

// ---------------- the sky full of jets ----------------
const glowMap = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
export class Sky {
  // game: { puffs, still, low, night(), say(what, data): 'fired', 'shield' (a missile hit it), 'down', 'hit', 'boom', 'flare', 'gone', 'pass' }
  constructor(scene, planes, game) {
    this.scene = scene; this.planes = planes; this.game = game; this.jets = []; this.shots = []; this.shells = []; this.rockets = []; this.chutes = []; this.junk = []; this.trails = new Trails(scene, game.low ? { cap: 26, len: 26 } : {}); this.shield = new Shield(scene, game.still); this.t = 0; this.pool = [];
    const keep = v => (this.junk.push(v), v); this.glow = keep(glowMap()); this.cone = keep(new THREE.ConeGeometry(1, 1, 14, 1, true)); this.cone.translate(0, -.5, 0); this.cone.rotateX(-PI / 2);
    const flame = (a, b) => keep(new THREE.ShaderMaterial({ uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float z; varying vec3 n, e; void main() { z = position.z; vec4 v = modelViewMatrix * vec4( position, 1.0 ); n = normalize( normalMatrix * normal ); e = normalize( -v.xyz ); gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform vec3 a, b; varying float z; varying vec3 n, e; void main() { float k = 1.0 - clamp( z, 0.0, 1.0 ), f = abs( dot( n, e ) ); gl_FragColor = vec4( mix( b, a, k * k ), k * k * ( 0.25 + 0.75 * f ) );\n#include <colorspace_fragment>\n}' })); this.hot = flame('#ffe3b0', '#ff7a2a'); this.blue = flame('#dff0ff', '#4a8cff');
    // shells: long bright darts. missiles: a body with fins
    this.dart = keep(new THREE.BoxGeometry(.34, .34, 15)); this.dartM = keep(new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.darts = new THREE.InstancedMesh(this.dart, this.dartM, 90); this.darts.frustumCulled = false; this.darts.count = 0; this.darts.renderOrder = 6; scene.add(this.darts);
    this.body = keep(missile()); this.bodyM = keep(new THREE.MeshLambertMaterial({ vertexColors: true })); this.X = new THREE.Object3D(); this.silk = keep(parachute()); this.silkM = keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
  sprite(color, size, parent) { const m = new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), s = new THREE.Sprite(m); s.scale.setScalar(size); s.renderOrder = 7; if (parent) parent.add(s); return s; }
  // ---- jets ----
  model(kind) {
    const i = this.pool.findIndex(q => q.kind === kind); if (i >= 0) return this.pool.splice(i, 1)[0]; const root = new THREE.Group(), m = skin(this.game.low), mesh = new THREE.Mesh(this.planes[kind], m), J = JETS[kind], fires = J.fire.map(([x, y, z, r]) => { const f = new THREE.Mesh(this.cone, kind === 'f117' ? this.blue : this.hot); f.position.set(x, y, z - .3); f.scale.set(r, r, 5); root.add(f); return f; }), glow = this.sprite(kind === 'f117' ? '#6a9cff' : '#ff9a4a', 5, root); glow.position.set(0, .1, J.fire[0][2] + 1); const wing = J.long * .33, lamps = kind === 'f117' ? [] : [this.sprite('#ff4030', 2.4, root), this.sprite('#40ff70', 2.4, root)]; lamps.forEach((l, k) => l.position.set(k ? wing : -wing, .2, 3)); root.add(mesh);
    return { kind, root, mesh, m, fires, glow, lamps };
  }
  // from: bearing it comes from (0: north, in front). boss: { hp }
  add(kind, hp, { from = 0, dist = 1750, high = rnd(280, 400), boss = null, side = random() < .5 ? 1 : -1, salvo } = {}) {
    const J = JETS[kind], q = this.model(kind), s = SIZE * (boss ? 1.45 : 1) * (this.giant || 1), p = V3(sin(from) * dist, high, -cos(from) * dist), j = { ...q, q, J, hp, max: hp, boss, s, p, d: V3(-sin(from), 0, cos(from)), v: J.v * (boss ? .94 : 1), bank: 0, side, state: 'in', t: 0, age: 0, fire: 0, salvo: salvo || (boss ? 3 : kind === 'f22' || kind === 'f47' ? 2 : 1), hit: 0, jink: 0, r: J.long * s * .38, vel: V3(), seed: random() * 9, high, alive: true, hovered: 0, jam: 2, flared: 0 };
    q.root.scale.setScalar(s); q.mesh.geometry = this.planes[kind]; q.m.userData.u.burn.value = 0; q.m.userData.u.hit.value = 0; this.scene.add(q.root); j.tips = this.game.low ? [] : [-1, 1].map(() => this.trails.make('#ffffff', { w: .5, grow: 2.4, a: .5, life: 1.1 })); this.jets.push(j); this.place(j, 0); return j;
  }
  place(j, turn) {
    const o = j.root, m = this._m || (this._m = new THREE.Matrix4()), z = V3(); m.lookAt(z, j.d, UP); o.quaternion.setFromRotationMatrix(m); o.rotateZ(j.bank); if (j.nose) o.rotateX(j.nose); o.position.copy(j.p); const k = .8 + random() * .3, slow = j.hover ? .35 : 1; for (const f of j.fires) f.scale.z = 5 * k * slow * (j.boss ? 1.2 : 1); const n = this.game.night(); j.glow.material.opacity = (.35 + .5 * n) * k * slow; for (const l of j.lamps) { l.visible = n > .15; l.material.opacity = (sin(this.t * 7 + j.seed) > .2 ? 1 : .25) * n; }
    if (j.tips.length) { const w = j.J.long * .33 * j.s, load = clamp(abs(turn) * 2.4 - .35, 0, 1); j.tips.forEach((t, i) => this.trails.put(t, V3(i ? w : -w, 0, j.J.long * .2 * j.s).applyQuaternion(o.quaternion).add(j.p), load * (j.hover ? 0 : 1))); }
  }
  steer(j, to, dt, hard = 1) {     // turns the nose towards a point, as fast as this jet can
    const w = V3().subVectors(to, j.p).normalize(), a = j.d.angleTo(w), most = j.J.turn * hard * dt, before = atan2(j.d.x, j.d.z); if (a > 1e-4) j.d.lerp(w, min(1, most / a)).normalize(); let yaw = atan2(j.d.x, j.d.z) - before; if (yaw > PI) yaw -= TAU; if (yaw < -PI) yaw += TAU; const rate = dt > 0 ? yaw / dt : 0; j.bank += (clamp(rate * 2.3, -1.35, 1.35) - j.bank) * (1 - exp(-dt * 3.4)); return rate;
  }
  fly(j, dt) {
    const flat = hypot(j.p.x, j.p.z) || 1, g = this.game; j.age += dt; j.t += dt; j.hit = max(0, j.hit - dt * 5); j.jink = max(0, j.jink - dt); j.m.userData.u.hit.value = g.still ? 0 : j.hit * .8; j.m.userData.u.burn.value = clamp(1.3 - j.hp / j.max * 2, 0, 1); let rate = 0;
    if (j.state === 'fall') {     // shot down: it burns, loses height away from the tower, and breaks up in the air
      j.d.y -= dt * .42; const out = V3(j.p.x / flat, 0, j.p.z / flat); j.d.addScaledVector(out, dt * .9).normalize(); j.v *= 1 - dt * .12; j.bank += j.side * dt * 2.6; j.p.addScaledVector(j.d, j.v * dt); this.place(j, 0); if (random() < dt * (g.low ? 14 : 34)) g.puffs.smoke(j.p, { color: random() < .4 ? '#ff9a3c' : '#2e2b2a', size: 7 * j.s / SIZE, up: 3, life: 1.6, spread: 5, alpha: .75, glow: random() < .3 ? .8 : 0, wind: .3 });
      if (j.boss && (j.pop = (j.pop || 0) - dt) < 0) { j.pop = .28; g.say('boom', { at: j.p.clone().add(V3(rnd(-12, 12), rnd(-4, 4), rnd(-12, 12))), size: .6 }); } if (j.t > (j.boss ? 2.2 : j.last) || j.p.y < 172) { g.say('boom', { at: j.p.clone(), size: j.boss ? 2.4 : 1.3 }); this.gone(j, true); } return;
    }
    if (j.hover) return this.hover(j, dt);
    if (j.state === 'in') {
      const s = j.side, off = j.boss ? 330 : 300 + (j.seed % 1) * 60, a = atan2(j.p.x, j.p.z) + s * 1.25, to = V3(sin(a) * off, j.high * .55 + EYE.y * .45 + 20, cos(a) * off); if (j.jink > 0) to.add(V3(sin(j.age * 3.4) * 190, cos(j.age * 2.7) * 90, 0)); rate = this.steer(j, to, dt);
      const front = -(j.d.x * j.p.x + j.d.z * j.p.z) / flat; if (flat < (j.boss ? 900 : 800) && front > .55 && j.fire < j.salvo) { j.wait = (j.wait ?? rnd(.1, .7)) - dt; if (j.wait <= 0) { j.wait = .42; j.fire++; this.launch(j); } }
      if (j.kind === 'f35b' && j.hovered < (j.boss ? 9 : 1) && flat < 620 && !j.jink) { j.hover = { t: 0, end: j.boss ? 13 : 9, a: atan2(j.p.x, j.p.z), r: j.boss ? 400 : rnd(340, 440), y: EYE.y + rnd(6, 60), v: j.d.clone().multiplyScalar(j.v), next: 1.6, dir: j.side }; j.hovered++; }
      if (flat < off + 70 || (front < .1 && flat < 900)) { j.state = 'out'; j.t = 0; j.wait = undefined; j.out = atan2(j.d.x, j.d.z) + j.side * rnd(-.3, .5); j.high = rnd(250, j.boss ? 380 : 430); g.say('pass', j); }
    } else {
      const to = V3(j.p.x + sin(j.out) * 700, j.high, j.p.z + cos(j.out) * 700); if (j.jink > 0) to.add(V3(sin(j.age * 3.4) * 170, cos(j.age * 2.7) * 80, 0)); rate = this.steer(j, to, dt, .9); if (flat > (j.boss ? 1050 : 1180) + (j.seed % 1) * 200 && j.t > 2) { j.state = 'in'; j.t = 0; j.fire = 0; j.side = random() < .7 ? j.side : -j.side; }
    }
    j.p.addScaledVector(j.d, j.v * dt); const f = hypot(j.p.x, j.p.z) || 1; if (f < NEAR) { const k = 1 - exp(-dt * 6); j.p.x += (j.p.x / f * NEAR - j.p.x) * k; j.p.z += (j.p.z / f * NEAR - j.p.z) * k; j.d.x += j.p.x / f * dt * 1.6; j.d.z += j.p.z / f * dt * 1.6; j.d.normalize(); } j.p.y = max(196, j.p.y); j.vel.copy(j.d).multiplyScalar(j.v); this.place(j, rate);
  }
  // The F-35B stands in the air on its fan and its nozzle, nose to the tower, and slides sideways
  hover(j, dt) {
    const h = j.hover, g = this.game; h.t += dt; if (h.t > .9 && j.mesh.geometry === this.planes.f35b) j.mesh.geometry = this.planes.f35bh; h.a += h.dir * dt * (j.boss ? .055 : .04) * (1 + .5 * sin(h.t * 1.3)); const to = V3(sin(h.a) * h.r, h.y + sin(h.t * 1.1 + j.seed) * 5, cos(h.a) * h.r), want = V3().subVectors(to, j.p).multiplyScalar(.75); if (want.length() > j.v) want.setLength(j.v); h.v.lerp(want, 1 - exp(-dt * 1.5)); j.p.addScaledVector(h.v, dt); j.p.y = max(196, j.p.y); j.vel.copy(h.v);
    const face = V3(-j.p.x, (EYE.y - j.p.y) * .5, -j.p.z).normalize(); j.d.lerp(face, 1 - exp(-dt * 2.2)).normalize(); const side = h.v.x * -face.z + h.v.z * face.x; j.bank += (clamp(-side * .012, -.3, .3) - j.bank) * (1 - exp(-dt * 3)); j.nose = clamp(h.v.length() * .0032, 0, .24); this.place(j, 0);
    if (h.t > 1 && random() < dt * (g.low ? 8 : 20)) g.puffs.smoke(V3(j.p.x, j.p.y - 5 * j.s, j.p.z), { color: '#e6ecef', size: 5, up: -26, life: .7, spread: 5, alpha: .2, loose: 10, wind: 0 });
    h.next -= dt; if (h.next <= 0 && h.t < h.end - 1) { h.next = j.boss ? 2.1 : 3; this.launch(j); if (j.boss) h.twice = .26; } if (h.twice > 0 && (h.twice -= dt) <= 0) this.launch(j);
    if (h.t > h.end) { j.hover = null; j.nose = 0; j.mesh.geometry = this.planes.f35b; j.state = 'out'; j.t = 0; j.fire = 0; j.out = h.a + h.dir * .9; j.d.set(sin(j.out), .1, cos(j.out)).normalize(); }
  }
  hurt(j, n, at) {     // n: health. Returns true when that was the end of it
    if (!j.alive) return false; j.hp -= n; j.hit = 1; if (!j.boss && !j.hover && j.jink <= 0 && random() < .25) j.jink = 1.6; if (j.hp > 0) return false; j.alive = false; j.state = 'fall'; j.t = 0; j.last = rnd(.7, 1.5); if (j.hover) { j.hover = null; j.v = 40; } j.p.y = max(j.p.y, 215); this.game.say('down', { j, at: at || j.p }); this.chute(j); return true;
  }
  gone(j, blown) { const i = this.jets.indexOf(j); if (i >= 0) this.jets.splice(i, 1); for (const t of j.tips) t.done = true; j.root.removeFromParent(); this.pool.push(j.q); this.game.say('gone', { j, blown }); }
  // ---- their missiles ----
  launch(j) {
    const d = V3(0, 0, -1).applyQuaternion(j.root.quaternion), p = j.p.clone().addScaledVector(d, 6 * j.s).add(V3(0, -2.4 * j.s, 0)), a = atan2(p.x, p.z) + rnd(-.6, .6), up = rnd(.05, .75), to = V3(sin(a) * cos(up) * DOME.r, DOME.y + sin(up) * DOME.r, cos(a) * cos(up) * DOME.r), mesh = new THREE.Mesh(this.body, this.bodyM), fire = this.sprite('#ffb060', 9, mesh); fire.position.z = 2.6; mesh.scale.setScalar(2.1); this.scene.add(mesh);
    const m = { p, d: d.clone(), v: 120, to, mesh, fire, trail: this.trails.make('#eef1f4', { w: 1.5, grow: 4, a: .75, life: 2.1 }), t: 0, by: j }; this.shots.push(m); this.game.say('fired', m); return m;
  }
  endShot(m, i = this.shots.indexOf(m)) { if (i >= 0) this.shots.splice(i, 1); m.trail.done = true; m.mesh.removeFromParent(); m.fire.material.dispose(); m.over = true; }
  // ---- from the roof ----
  shoot(from, dir) { if (this.shells.length >= 90) this.shells.shift(); this.shells.push({ p: from.clone(), d: dir.clone(), t: 0 }); }
  guided(from, target) { const mesh = new THREE.Mesh(this.body, this.bodyM), fire = this.sprite('#ffd28a', 11, mesh); fire.position.z = 2.6; mesh.scale.setScalar(2.4); this.scene.add(mesh); const r = { p: from.clone(), d: V3(from.x * .01, 1, -.35).normalize(), v: 60, t: 0, target, mesh, fire, trail: this.trails.make('#ffffff', { w: 1.7, grow: 4, a: .85, life: 2.4 }) }; this.rockets.push(r); if (target.kind === 'f22' && target.alive && target.flared < this.t - 9 && random() < (target.boss ? .5 : .4)) { target.flared = this.t; r.fooled = true; r.at = .75; } return r; }
  endRocket(r) { const i = this.rockets.indexOf(r); if (i >= 0) this.rockets.splice(i, 1); r.trail.done = true; r.mesh.removeFromParent(); r.fire.material.dispose(); }
  chute(j) { if (this.game.still && this.chutes.length > 2) return; const m = new THREE.Mesh(this.silk, this.silkM); m.scale.setScalar(.1); m.position.copy(j.p).add(V3(0, 14, 0)); this.scene.add(m); this.chutes.push({ m, t: 0, a: random() * 6 }); if (this.chutes.length > 8) this.chutes.shift().m.removeFromParent(); }
  // ---- one step ----
  update(dt, cam) {
    this.t += dt; const g = this.game; for (const j of [...this.jets]) this.fly(j, dt);
    for (const m of [...this.shots]) {
      m.t += dt; m.v = min(250, m.v + dt * 60); const w = V3().subVectors(m.to, m.p), l = w.length(); w.divideScalar(l || 1); m.d.lerp(w, 1 - exp(-dt * (m.t < .35 ? 0 : 2.6 + m.t))).normalize(); m.p.addScaledVector(m.d, m.v * dt); this.aim(m); m.fire.scale.setScalar(8 + random() * 4); this.trails.put(m.trail, m.p);
      if (hypot(m.p.x, m.p.y - DOME.y, m.p.z) < DOME.r + 1) { this.endShot(m); this.shield.hit(m.p); g.say('shield', m); } else if (m.t > 14) this.endShot(m);
    }
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i], step = SHELL * dt; s.t += dt; let end = s.t > 1.75, at = null; const near = (p, r) => { const x = p.x - s.p.x, y = p.y - s.p.y, z = p.z - s.p.z, k = clamp(x * s.d.x + y * s.d.y + z * s.d.z, 0, step); return hypot(x - s.d.x * k, y - s.d.y * k, z - s.d.z * k) < r ? k : -1; };
      for (const m of this.shots) { const k = near(m.p, 8.5); if (k >= 0) { g.say('boom', { at: m.p.clone(), size: .45 }); g.say('stopped', m); this.endShot(m); end = true; at = 1; break; } }
      if (!end) for (const j of this.jets) { if (!j.alive) continue; const k = near(j.p, j.r); if (k >= 0) { at = s.p.clone().addScaledVector(s.d, k); end = true; const weak = j.hover && j.hover.t > 1.2 ? 2 : 1; g.say('hit', { j, at, n: weak }); this.hurt(j, HIT * weak * (this.strong || 1), at); break; } }
      if (end) { this.shells.splice(i, 1); if (!at && s.t > 1.75 && (i & 1)) g.puffs.smoke(s.p, { color: '#3b3a3b', size: 5, up: 1, life: 1.5, alpha: .5 }); continue; } s.p.addScaledVector(s.d, step);
    }
    for (const r of [...this.rockets]) {
      r.t += dt; r.v = min(430, r.v + dt * 330); const j = r.target; if (r.fooled && r.at !== undefined && (r.at -= dt) < 0) { r.at = undefined; r.lost = j.p.clone().add(V3(rnd(-60, 60), -40, rnd(-60, 60))); g.say('flare', { j }); } const to = r.lost || (j.state === 'fall' && !this.jets.includes(j) ? null : j.p); if (to) { const w = V3().subVectors(to, r.p), l = w.length(); if (!r.lost) w.addScaledVector(j.vel, l / max(200, r.v)); w.normalize(); if (r.t > .45) r.d.lerp(w, 1 - exp(-dt * (3 + r.t * 3.4))).normalize(); if (l < max(j.r * .8, r.v * dt * 1.4) && r.t > .5) { const at = r.p.clone(); this.endRocket(r); g.say('boom', { at, size: r.lost ? .6 : 1 }); if (!r.lost && j.alive) { g.say('rocket', { j, at }); this.hurt(j, ROCKET * (this.strong || 1), at); } continue; } }
      r.p.addScaledVector(r.d, r.v * dt); this.aim(r); r.fire.scale.setScalar(9 + random() * 4); this.trails.put(r.trail, r.p); if (r.t > 7) this.endRocket(r);
    }
    for (let i = this.chutes.length - 1; i >= 0; i--) { const c = this.chutes[i]; c.t += dt; c.m.scale.setScalar(min(1, .1 + c.t * .9) * 2.2); c.m.position.y -= dt * 8; c.m.position.x += dt * 3; c.m.rotation.set(sin(c.t * 1.1 + c.a) * .16, c.a, cos(c.t * .9 + c.a) * .16); if (c.m.position.y < 40 || c.t > 26) { c.m.removeFromParent(); this.chutes.splice(i, 1); } }
    const X = this.X; this.shells.forEach((s, i) => { X.position.copy(s.p); X.scale.setScalar(1); X.quaternion.setFromUnitVectors(V3(0, 0, 1), s.d); X.updateMatrix(); this.darts.setMatrixAt(i, X.matrix); }); this.darts.count = this.shells.length; if (this.shells.length) this.darts.instanceMatrix.needsUpdate = true; this.trails.update(dt, cam);
  }
  aim(m) { m.mesh.position.copy(m.p); m.mesh.quaternion.setFromUnitVectors(V3(0, 0, -1), m.d); }
  // where to shoot at so that a shell meets it
  lead(j, from = EYE) { let t = j.p.distanceTo(from) / SHELL; const o = V3(); for (let i = 0; i < 3; i++) { o.copy(j.p).addScaledVector(j.vel, t); t = o.distanceTo(from) / SHELL; } return o; }
  clear() { for (const j of [...this.jets]) { j.tips.forEach(t => (t.done = true)); j.root.removeFromParent(); this.pool.push(j.q); } this.jets.length = 0; for (const m of [...this.shots]) this.endShot(m); for (const r of [...this.rockets]) this.endRocket(r); this.shells.length = 0; for (const c of this.chutes) c.m.removeFromParent(); this.chutes.length = 0; this.trails.clear(); }
  dispose() { this.clear(); this.darts.removeFromParent(); this.darts.dispose(); for (const q of this.pool) { q.m.dispose(); q.glow.material.dispose(); q.lamps.forEach(l => l.material.dispose()); } this.trails.dispose(); this.shield.dispose(); for (const j of this.junk) j.dispose(); }
}
// a small geometry out of coloured pieces
function join(list) { const P = [], N = [], C = [], c = new THREE.Color(); for (const [g0, color, m] of list) { let g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); g.computeVertexNormals(); c.set(color); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); g.dispose(); g0.dispose(); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o; }
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1));
function missile() { const L = [[new THREE.CylinderGeometry(.16, .16, 3.6, 10), '#d9dcdd', M4(0, 0, 0, PI / 2)], [new THREE.ConeGeometry(.16, .6, 10), '#4a5056', M4(0, 0, -2.1, -PI / 2)], [new THREE.CylinderGeometry(.165, .165, .22, 10), '#c9962e', M4(0, 0, -1.1, PI / 2)], [new THREE.CylinderGeometry(.13, .16, .18, 10), '#2a2d30', M4(0, 0, 1.88, PI / 2)]]; for (let i = 0; i < 4; i++) { L.push([new THREE.BoxGeometry(.5, .03, .5), '#b4b9bc', new THREE.Matrix4().makeRotationZ(i * PI / 2 + PI / 4).multiply(M4(.36, 0, 1.5))]); L.push([new THREE.BoxGeometry(.3, .03, .36), '#b4b9bc', new THREE.Matrix4().makeRotationZ(i * PI / 2 + PI / 4).multiply(M4(.28, 0, -.5))]); } return join(L); }
function parachute() {
  const L = [], n = 12; for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(3.4, 2, 6, i / n * TAU, TAU / n, 0, PI * .46); g.scale(1, .82, 1); L.push([g, i % 2 ? '#f0ece0' : '#e2652e', M4(0, 5.4, 0)]); const a = (i + .5) / n * TAU, w = 3.3; if (i % 2) { const s = V3(sin(a) * w, 5.7, cos(a) * w), e = V3(sin(a) * .25, .7, cos(a) * .25), l = s.distanceTo(e), t = new THREE.BoxGeometry(.04, l, .04), q = new THREE.Quaternion().setFromUnitVectors(UP, V3().subVectors(s, e).normalize()); L.push([t, '#dcd8cc', new THREE.Matrix4().compose(s.add(e).multiplyScalar(.5), q, V3(1, 1, 1))]); } }
  L.push([new THREE.CapsuleGeometry(.24, .5, 3, 8), '#5a6a4a', M4(0, .1, 0)], [new THREE.SphereGeometry(.21, 10, 8), '#e6e8e6', M4(0, .72, 0)], [new THREE.BoxGeometry(.3, .12, .12), '#1d2226', M4(0, .72, .15)]); for (const s of [-1, 1]) { L.push([new THREE.CapsuleGeometry(.1, .55, 2, 6), '#4c5b40', M4(s * .14, -.6, .1, -.3)]); L.push([new THREE.CapsuleGeometry(.08, .5, 2, 6), '#5a6a4a', M4(s * .3, .55, 0, 0, 0, s * -.35)]); } return join(L);
}
