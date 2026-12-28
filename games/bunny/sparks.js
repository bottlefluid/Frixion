// What comes out of Bunny Shooter's guns: the flash at the muzzle, a little smoke, and the empty cases that fly out and bounce.
//   const fx = new Sparks(scene, held, { size, calm, plain, floor }); fx.update(dt); fx.end();
// size: the game's size of a millimetre. calm: no bright flash (Epilepsy mode). plain: no light, half the smoke (weak cards).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GunKit, gunMaterial } from './gunkit.js';

const { sin, cos, min, max, random, PI } = Math, r = (a, b) => a + (b - a) * random();
// flash: [how long, how wide, light]; case: [length, radius, what it is]; out: where the case flies (forward, up, right, in m/s)
const KINDS = {
  glock17: { flash: [105, 62, 1], case: [19, 4.9], out: [-.35, 1.9, 1.5] }, deagle: { flash: [230, 130, 2.2], case: [32, 6.8], out: [-.3, 2.1, 1.7] },
  r870: { flash: [260, 170, 2.4], case: [62, 10], out: [-.2, 1.2, 1.9], hull: true }, mp5: { flash: [90, 58, .9], case: [19, 4.9], out: [.6, 1.4, 2.4] },
  ak47: { flash: [190, 96, 1.6], case: [39, 5.6], out: [1.3, 1.3, 2.7] }, m4a1: { flash: [150, 92, 1.4], case: [45, 4.8], out: [-.6, 1.2, 2.5] },
  m82: { flash: [300, 190, 3.4], case: [99, 10], out: [-.3, 1.4, 2.2], sides: 1 }, m249: { flash: [180, 92, 1.5], case: [45, 4.8], out: [-.3, -.7, 1.6] },
  rpg7: { flash: [320, 170, 3], out: null }, minigun: { flash: [240, 110, 1.9], case: [51, 5.8], out: [-.1, -1.9, -.3] },
};
const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
let pics = null;
const paint = () => pics || (pics = {
  // seen from behind: a hot middle with uneven tongues
  star: draw(256, 256, g => { g.translate(128, 128); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + r(-.25, .25), l = r(56, 122), w = r(9, 19), q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,236,190,.95)'); q.addColorStop(.35, 'rgba(255,186,92,.6)'); q.addColorStop(1, 'rgba(255,110,30,0)'); g.save(); g.rotate(a); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * .5, -w * .7, l, 0); g.quadraticCurveTo(l * .5, w * .7, 0, w); g.fill(); g.restore(); } const q = g.createRadialGradient(0, 0, 0, 0, 0, 74); q.addColorStop(0, 'rgba(255,252,238,1)'); q.addColorStop(.3, 'rgba(255,226,160,.9)'); q.addColorStop(.65, 'rgba(255,150,60,.32)'); q.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); }),
  // seen from the side: a tongue with ragged edges, the muzzle on its left
  tongue: draw(256, 128, g => { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const l = r(120, 246), w = r(12, 34), y = 64 + r(-8, 8), q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,248,226,.85)'); q.addColorStop(.28, 'rgba(255,206,120,.6)'); q.addColorStop(.7, 'rgba(255,132,44,.24)'); q.addColorStop(1, 'rgba(255,100,20,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(l * .15, 64 - w, l * .45, y - w, l, y + r(-14, 14)); g.bezierCurveTo(l * .45, y + w, l * .15, 64 + w, 0, 68); g.fill(); } }),
  puff: draw(128, 128, g => { for (let i = 0; i < 26; i++) { const a = r(0, PI * 2), d = r(0, 34), x = 64 + cos(a) * d, y = 64 + sin(a) * d, R = r(14, 29), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } }),
});
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion(), U = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), GONE = new THREE.Matrix4().makeScale(0, 0, 0);

export class Sparks {
  constructor(scene, held, { size = .001, calm = false, plain = false, floor = -1.6 / .001 * size } = {}) {
    Object.assign(this, { scene, held, size, calm, plain, floor }); const k = this.k = KINDS[held.name], p = paint(), old = held.on; this.t = 9; this.heat = 0;
    held.on = (what, h) => { old(what, h); this.hear(what); };
    // the flash hangs on the muzzle, in the gun's millimetres
    const mat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }), f = this.flash = new THREE.Group(), long = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0);
    this.star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(-PI / 2), mat(p.star)); this.tongues = [0, 1].map(i => { const m = new THREE.Mesh(long, mat(p.tongue)); m.rotation.x = i * PI / 2; return m; }); f.add(this.star, ...this.tongues);
    if (k.sides) for (const s of [1, -1]) { const m = new THREE.Mesh(long, mat(p.tongue)); m.rotation.y = -s * 1.9; m.position.x = -50; m.userData.side = true; this.tongues.push(m); f.add(m); }
    f.visible = false; held.muzzle.add(f); if (!plain) { this.light = new THREE.PointLight('#ffb765', 0, 5000 * size, 1.6); this.light.position.set(120, 60, 0); held.muzzle.add(this.light); }
    // smoke and cases live in the world
    this.puffs = Array.from({ length: plain ? 7 : 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.puff, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, t: 9 }; }); this.next = 0;
    if (k.case) {
      const [l, w] = k.case, g = new GunKit(); if (k.hull) g.turned('brass', [[-l / 2, 0], [-l / 2, w * 1.13], [-l / 2 + 2, w * 1.13], [-l / 2 + 2.4, w * 1.02], [-l / 2 + 15, w * 1.02], [-l / 2 + 15, 0]], 0, 0, { n: 14 }).turned('hull', [[-l / 2 + 14, 0], [-l / 2 + 14, w], [l / 2, w * 1.02], [l / 2, w * .86], [l / 2 - 20, w * .8], [l / 2 - 20, 0]], 0, 0, { n: 14 });
      else { const neck = l > 25 && w < 6.5 ? .66 : l > 80 ? .68 : 1; g.turned('brass', [[-l / 2, 0], [-l / 2, w], [-l / 2 + 1.4, w], [-l / 2 + 2, w * .86], [-l / 2 + 3.4, w], [l * .24, w * .96], [l * .34, w * neck], [l / 2, w * neck], [l / 2, w * neck * .84], [l / 2 - 8, w * neck * .8], [l / 2 - 8, 0]], 0, 0, { n: 12 }); }
      this.cases = new THREE.InstancedMesh(g.build().children[0].geometry, gunMaterial(), 26); this.cases.frustumCulled = false; this.cases.castShadow = true; this.fly = Array.from({ length: 26 }, () => ({ t: 9 })); for (let i = 0; i < 26; i++) this.cases.setMatrixAt(i, GONE); scene.add(this.cases); this.at = 0;
    }
  }
  hear(what) {
    const k = this.k;
    if (what === 'shot') { this.t = 0; this.heat = min(1, this.heat + (this.held.g.auto ? .16 : .5)); const s = r(.8, 1.15), f = this.flash; f.rotation.x = r(0, PI * 2); this.star.scale.setScalar(k.flash[1] * 2.1 * s); this.star.position.x = 12; for (const m of this.tongues) m.scale.set(k.flash[0] * r(.75, 1.25) * (m.userData.side ? .8 : 1), k.flash[1] * r(.8, 1.2), 1); if (k.sides) f.rotation.x = 0; this.puff(this.held.muzzle, k.flash[2] > 2 ? 3 : 1, k.flash[1] * .9); if (this.held.back) this.puff(this.held.back, 7, 230, -1); }
    if (what === 'case' && this.cases) this.throw();
  }
  puff(from, n, wide, way = 1) { from.getWorldPosition(A); from.getWorldQuaternion(Q); B.set(way, 0, 0).applyQuaternion(Q); for (let i = 0; i < (this.plain ? Math.ceil(n / 2) : n); i++) { const p = this.puffs[this.next = (this.next + 1) % this.puffs.length], v = way < 0 ? r(1.6, 4.6) : r(.5, 1.5); p.t = 0; p.life = r(.5, .95) * (way < 0 ? 1.5 : 1); p.wide = wide * this.size * r(.8, 1.3); p.s.visible = true; p.s.position.copy(A).addScaledVector(B, r(10, 60) * this.size); p.v = B.clone().multiplyScalar(v * 1000 * this.size).add(C.set(r(-.2, .2), r(.05, .3), r(-.2, .2)).multiplyScalar(1000 * this.size)); p.s.material.rotation = r(0, 6); p.spin = r(-.8, .8); p.dark = way < 0 ? .5 : .3; } }
  throw() {
    const c = this.fly[this.at = (this.at + 1) % 26], h = this.held; h.port.getWorldPosition(A); h.port.getWorldQuaternion(Q); const [x, y, z] = this.k.out, n = 1000 * this.size;
    c.t = 0; c.p = A.clone(); c.v = new THREE.Vector3(x * r(.7, 1.3), y * r(.85, 1.2), z * r(.8, 1.25)).applyQuaternion(Q).multiplyScalar(n); c.q = Q.clone(); c.w = new THREE.Vector3(r(-9, 9), r(-26, 26), r(12, 30)); c.i = this.at;
  }
  update(dt) {
    const life = this.calm ? .09 : .042; this.t += dt; const on = this.t < life, u = this.t / life; this.flash.visible = on && !this.calm;
    if (on) { const o = (1 - u * .75); this.star.material.opacity = o; for (const m of this.tongues) m.material.opacity = o * .9; }
    if (this.light) this.light.intensity = on && !this.calm ? this.k.flash[2] * 9 * (1 - u) * (1000 * this.size) ** 1.6 : 0;
    this.heat = max(0, this.heat - dt * .5); if (this.heat > .3 && this.t > .12 && random() < dt * 9) { const p = this.puffs[(this.next + 1) % this.puffs.length]; this.puff(this.held.muzzle, 1, 26); this.puffs[this.next].v.multiplyScalar(.12).y += .22 * 1000 * this.size; }
    for (const p of this.puffs) { if (p.t > (p.life || 0)) { p.s.visible = false; continue; } p.t += dt; const v = p.t / p.life; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-dt * 4.5)); p.s.scale.setScalar(p.wide * (1 + v * 2.6)); p.s.material.rotation += p.spin * dt; p.s.material.opacity = p.dark * min(1, v * 9) * (1 - v) ** 1.5 * (this.plain ? .8 : 1); }
    if (this.cases) {
      const g = 9.8 * 1000 * this.size, low = this.floor + this.k.case[1] * this.size; let any = false;
      for (const c of this.fly) { if (c.t > 2.6) continue; any = true; c.t += dt; if (c.t > 2.6) { this.cases.setMatrixAt(c.i, GONE); continue; }
        c.v.y -= g * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < low) { c.p.y = low; if (c.v.y < -.3 * 1000 * this.size) { c.v.y *= -.34; c.v.x *= .6; c.v.z *= .6; c.w.multiplyScalar(.5); } else { c.v.set(0, 0, 0); c.w.multiplyScalar(Math.exp(-dt * 14)); } }
        const w = c.w.length(); if (w > .01) c.q.multiply(U.setFromAxisAngle(B.copy(c.w).divideScalar(w), w * dt)); this.cases.setMatrixAt(c.i, M.compose(c.p, c.q, C.setScalar(this.size * min(1, (2.6 - c.t) * 4)))); }
      if (any) this.cases.instanceMatrix.needsUpdate = true;
    }
  }
  end() { this.held.muzzle.remove(this.flash); if (this.light) this.held.muzzle.remove(this.light); for (const p of this.puffs) { this.scene.remove(p.s); p.s.material.dispose(); } if (this.cases) { this.scene.remove(this.cases); this.cases.geometry.dispose(); this.cases.dispose(); } }
}
