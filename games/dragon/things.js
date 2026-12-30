// Dragon Dance: what lies and flies around. Pearls (white, gold, jade), firecrackers on the ground, sparks and fireworks.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const { sin, cos, max, min, abs, hypot, random, PI, floor } = Math, TAU = PI * 2, M = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
export const KINDS = { white: { worth: 1, ball: '#fff3dc', flame: ['#ff7a2c', '#ffd35c'], shine: '#ffb45a' }, gold: { worth: 3, ball: '#ffcf3a', flame: ['#ffb01f', '#fff0a8'], shine: '#ffd84a', life: 13 }, jade: { worth: 1, ball: '#7ff0c0', flame: ['#1fae83', '#c8ffe6'], shine: '#5ff0b8', life: 15 } };
const dot = k => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.75)'); r.addColorStop(.55, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = k.keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t; };

export class Pearls {
  constructor(k, scene, { still = false, cap = 40 } = {}) {
    this.k = k; this.still = still; this.cap = cap; this.list = []; this.root = new THREE.Group(); scene.add(this.root); this.shape = {}; this.off = [];
    for (const id in KINDS) { const K = KINDS[id], m = k.moving(q => { q.ball(0, -1.25, 0, 2.5, 2.5, 2.5, K.ball, { glow: .9, n: k.low ? 12 : 20 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; q.leaf(sin(a) * .95, -.7, cos(a) * .95, 3.1, 1.1, K.flame[0], { ry: a + .7, up: 1.45, droop: -.55, two: K.flame[1], glow: .75, tip: .3 }); } q.leaf(0, .8, 0, 2.6, 1.1, K.flame[0], { ry: 1, up: 1.7, droop: .4, two: K.flame[1], glow: .75 }); }, { parent: this.root, glow: true, shadow: false }); m.removeFromParent(); const i = new THREE.InstancedMesh(m.geometry, m.material, cap); i.frustumCulled = false; i.count = 0; this.root.add(i); this.shape[id] = i; this.off.push(i); }
    const pools = this.pool = new THREE.InstancedMesh(k.keep(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)), k.keep(new THREE.MeshBasicMaterial({ map: dot(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })), cap); pools.frustumCulled = false; pools.count = 0; pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.root.add(pools); this.off.push(pools);
    const g = this.dots = k.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); g.setDrawRange(0, 0); const p = new THREE.Points(g, k.keep(new THREE.PointsMaterial({ map: dot(k), size: 13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 }))); p.frustumCulled = false; this.root.add(p);
  }
  add(kind, x, z, o = {}) { if (this.list.length >= this.cap) return null; const q = { kind, x, z, y: 6.4, age: 0, life: KINDS[kind].life || 1e9, worth: KINDS[kind].worth, ...o }; this.list.push(q); return q; }
  clear() { this.list.length = 0; }
  // pull: { x, z, r, y } draws the ones near it in. Gives back those that were caught: { x, y, z } within reach
  update(dt, t, at, reach, pull) {
    const got = [], n = { white: 0, gold: 0, jade: 0 }; for (const q of this.list) { q.age += dt; const d = hypot(q.x - at.x, q.z - at.z); if (pull && d < pull) { const v = min(d, dt * (26 + (pull - d) * .8)); q.x += (at.x - q.x) / (d || 1) * v; q.z += (at.z - q.z) / (d || 1) * v; } if (q.age > .25 && d < reach) { q.got = true; got.push(q); } } this.list = this.list.filter(q => !q.got && q.age < q.life);
    const a = this.dots.attributes, pos = a.position.array, col = a.color.array; this.list.forEach((q, i) => {
      const s = min(1, q.age * 3) * (q.life - q.age < 3 && !this.still ? .72 + .28 * abs(sin(q.age * 7)) : 1), y = q.y + (this.still ? 0 : sin(t * 2 + q.x) * .5) + (q.age < .5 ? (1 - q.age * 2) * 7 : 0), I = this.shape[q.kind], K = KINDS[q.kind]; E.set(0, this.still ? q.x : t * 1.6 + q.x, 0); M.compose(P.set(q.x, y, q.z), R.setFromEuler(E), S.setScalar(s * (q.kind === 'white' ? 1 : 1.2))); I.setMatrixAt(n[q.kind]++, M);
      M.compose(P.set(q.x, .12, q.z), R.identity(), S.setScalar(17 * s)); this.pool.setMatrixAt(i, M); this.pool.setColorAt(i, C.set(K.shine)); pos[i * 3] = q.x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = q.z; C.set(K.shine).multiplyScalar(s); col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; });
    for (const id in n) { this.shape[id].count = n[id]; this.shape[id].instanceMatrix.needsUpdate = true; } this.pool.count = this.list.length; this.pool.instanceMatrix.needsUpdate = this.pool.instanceColor.needsUpdate = true; this.dots.setDrawRange(0, this.list.length); a.position.needsUpdate = a.color.needsUpdate = true; return got;
  }
  dispose() { this.root.removeFromParent(); this.off.forEach(i => i.dispose()); }
}

// a roll of firecrackers: its fuse burns (wait), then it goes off (bang) and nobody should be within reach
export const REACH = 7, WAIT = 2.5, BANG = 1.7;
export class Crackers {
  constructor(k, scene, { cap = 14 } = {}) {
    this.list = []; this.cap = cap; this.root = new THREE.Group(); scene.add(this.root); this.off = []; const many = (g, m, c = cap) => { const i = new THREE.InstancedMesh(g, m, c); i.frustumCulled = false; i.count = 0; this.root.add(i); this.off.push(i); return i; };
    const m = k.moving(q => { const n = k.low ? 26 : 44; q.tube(Array.from({ length: 28 }, (_, i) => { const a = i * .52, r = .5 + i * .13; return [sin(a) * r, .3, cos(a) * r]; }), .09, '#e9d9b0', { n: 5 }); for (let i = 0; i < n; i++) { const a = i * 14.04 / n, r = .55 + a * .25; q.cyl(sin(a) * r, .1, cos(a) * r, .2, .95, i % 6 ? '#d3261f' : '#f0bf4c', { solid: false, n: 6, cut: 0, rx: .5 + (i % 3) * .3, ry: a + PI / 2, rz: (i % 2 ? 1 : -1) * .7 }); } }, { parent: this.root }); m.removeFromParent(); this.roll = many(m.geometry, m.material);
    const flat = (a, b, o) => many(k.keep(new THREE.RingGeometry(a, b, 40).rotateX(-PI / 2)), k.keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: o, color: '#ff4a30' }))); this.edge = flat(.95, 1, .95); this.full = flat(0, 1, .3);
  }
  add(x, z) { if (this.list.length < this.cap) this.list.push({ x, z, t: 0, ry: random() * 6, next: 0 }); }
  clear() { this.list.length = 0; }
  // on(what, cracker): 'fuse' while it burns, 'bang' when it starts, 'pop' for each crack. Gives back those going off right now
  update(dt, on) {
    let i = 0; const hot = []; this.list = this.list.filter(q => q.t < WAIT + BANG); for (const q of this.list) { const was = q.t; q.t += dt; const off = q.t > WAIT; if (off && was <= WAIT) on('bang', q); if (off) hot.push(q); q.next -= dt; if (q.next < 0) { q.next = off ? .05 : .09; on(off ? 'pop' : 'fuse', q); } const k = off ? max(0, 1 - (q.t - WAIT) / BANG) : 1, f = min(1, q.t / WAIT); E.set(0, q.ry, 0); M.compose(P.set(q.x, .06, q.z), R.setFromEuler(E), S.setScalar(max(.01, k * min(1, q.t * 5)))); this.roll.setMatrixAt(i, M); M.compose(P.set(q.x, .16, q.z), R.identity(), S.setScalar(REACH)); this.edge.setMatrixAt(i, M); M.compose(P.set(q.x, .14, q.z), R, S.setScalar(max(.01, REACH * f))); this.full.setMatrixAt(i, M); i++; }
    for (const m of [this.roll, this.edge, this.full]) { m.count = i; m.instanceMatrix.needsUpdate = true; } return hot;
  }
  dispose() { this.root.removeFromParent(); this.off.forEach(i => i.dispose()); }
}

// sparks: small lights that fly, fall and go out
export class Sparks {
  constructor(k, scene, { cap = 900, calm = false } = {}) {
    this.cap = cap; this.calm = calm; this.i = 0; this.v = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.all = new Float32Array(cap); this.fall = new Float32Array(cap); const g = this.g = k.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3).fill(-999), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
    const near = this.near = new THREE.Points(g, k.keep(new THREE.PointsMaterial({ map: dot(k), size: 2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); near.frustumCulled = false; scene.add(near); this.rockets = [];
  }
  one(x, y, z, vx, vy, vz, color, life, fall = 14) { const i = this.i = (this.i + 1) % this.cap, p = this.g.attributes.position.array; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; C.set(color); this.c[i * 3] = C.r; this.c[i * 3 + 1] = C.g; this.c[i * 3 + 2] = C.b; this.life[i] = this.all[i] = life; this.fall[i] = fall; }
  burst(x, y, z, n, colors, { v = 12, life = .7, fall = 14, up = .4 } = {}) { if (this.calm) n = floor(n * .25); for (let i = 0; i < n; i++) { const a = random() * TAU, b = random() * 2 - 1, s = Math.sqrt(1 - b * b), q = v * (.45 + random() * .55); this.one(x, y, z, sin(a) * s * q, (b + up) * q, cos(a) * s * q, colors[floor(random() * colors.length)], life * (.6 + random() * .5), fall); } }
  rocket(x, z, colors, on) { if (this.calm) return; this.rockets.push({ x, z, y: 8, vy: 46 + random() * 10, t: 0, colors, on, high: 52 + random() * 22 }); if (on) on('up', { x, z }); }
  update(dt) {
    this.rockets = this.rockets.filter(q => { q.y += q.vy * dt; q.vy -= 14 * dt; this.one(q.x + (random() - .5) * .5, q.y, q.z + (random() - .5) * .5, 0, -6, 0, '#ffd98a', .5, 4); if (q.y < q.high && q.vy > 6) return true; const n = floor(this.cap * .13), ring = random() < .4; for (let i = 0; i < n; i++) { const a = random() * TAU, b = ring ? (random() - .5) * .25 : random() * 2 - 1, s = Math.sqrt(1 - b * b), v = ring ? 21 : 15 + random() * 7; this.one(q.x, q.y, q.z, sin(a) * s * v, b * v + 3, cos(a) * s * v, q.colors[i % q.colors.length], 1.5 + random() * .7, 7); } if (q.on) q.on('burst', q); return false; });
    const p = this.g.attributes.position.array, c = this.g.attributes.color.array; for (let i = 0; i < this.cap; i++) { if (this.life[i] <= 0) continue; const o = i * 3; this.life[i] -= dt; if (this.life[i] <= 0) { p[o + 1] = -999; c[o] = c[o + 1] = c[o + 2] = 0; continue; } const k = 1 - dt * 1.1; this.v[o] *= k; this.v[o + 1] = this.v[o + 1] * k - this.fall[i] * dt; this.v[o + 2] *= k; p[o] += this.v[o] * dt; p[o + 1] += this.v[o + 1] * dt; p[o + 2] += this.v[o + 2] * dt; if (p[o + 1] < .1 && p[o + 1] > -9) { p[o + 1] = .1; this.v[o + 1] *= -.3; } const f = min(1, this.life[i] / this.all[i] * 1.6); c[o] = this.c[o] * f; c[o + 1] = this.c[o + 1] * f; c[o + 2] = this.c[o + 2] * f; }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  dispose() { this.near.removeFromParent(); }
}
