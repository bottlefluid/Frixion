// The two hands that hold Bunny Shooter's guns. A right hand lies with its fingers along x, its palm towards -z and its thumb up
// (y); the left one is the same hand mirrored. In millimetres, made with the guns' kit.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GunKit } from './gunkit.js';

// Each finger: where it starts [x, y], its three lengths, how thick it is
const FINGERS = [[[42, 30], [40, 26, 21], 9.6], [[46, 10], [43, 29, 22], 9.8], [[42, -10], [40, 27, 21], 9.6], [[34, -29], [32, 21, 18], 8.6]], THUMB = [[-20, 31, -7], [44, 32], 10.4];

// How far each joint is bent: index, middle, ring, little finger (three each), then the thumb: towards the palm, up, its tip
const bent = (i, m, r, p, t) => [...i, ...m, ...r, ...p, ...t];
export const CURL = {
  flat: bent([.12, .1, .06], [.1, .1, .06], [.12, .1, .06], [.16, .12, .08], [.25, .55, .1]),
  grip: bent([.5, .75, .35], [1.35, 1.35, .6], [1.4, 1.35, .6], [1.45, 1.3, .6], [1.42, .1, -1.12]),
  pull: bent([.55, 1.12, .62], [1.35, 1.35, .6], [1.4, 1.35, .6], [1.45, 1.3, .6], [1.42, .1, -1.12]),
  along: bent([.55, 1.12, .62], [1.45, 1.4, .8], [1.5, 1.4, .8], [1.5, 1.35, .8], [.35, .25, .2]),   // (like pull, the thumb along the side instead of over the top)
  over: bent([1.25, 1.2, .9], [1.25, 1.15, .95], [1.27, 1.17, .95], [1.32, 1.12, .95], [.35, .1, .2]),
  cup: bent([1.12, 1.0, .5], [1.12, 1.05, .5], [1.15, 1.05, .5], [1.2, 1.0, .5], [.35, .1, .2]),
  under: bent([1.05, .62, .3], [1.05, .66, .3], [1.05, .66, .3], [1.0, .6, .3], [.78, .98, 0]),
  wrap: bent([1.25, 1.2, .9], [1.25, 1.15, .95], [1.27, 1.17, .95], [1.32, 1.12, .95], [1.45, 2.6, .95]),
  hold: bent([.95, .8, .35], [.95, .85, .35], [1.0, .85, .35], [1.0, .8, .35], [1.0, .3, .3]),
  hook: bent([.7, 1.25, .7], [.75, 1.3, .7], [.95, 1.35, .7], [1.1, 1.35, .7], [1.15, .1, .4]),
  pinch: bent([.75, .85, .4], [.85, .85, .4], [1.25, 1.2, .5], [1.4, 1.2, .5], [.42, .95, .55]),
  loose: bent([.3, .35, .2], [.4, .4, .25], [.5, .45, .25], [.55, .45, .3], [.5, .4, .2]),
};

const V = (...a) => new THREE.Vector3(...a);
export class Hand {
  // side 1: right, -1: left. skin and sleeve: the avatar's colors
  constructor(side = 1, { skin = '#c98f6b', sleeve = '#8c2028' } = {}) {
    this.side = side; const k = new GunKit(), S = { color: new THREE.Color(skin).multiplyScalar(.78) }, C = { color: new THREE.Color(sleeve).multiplyScalar(.85) };
    k.part('palm').loft('skin', [[-48, 24, -48, -25, 13.6, 3.2], [-24, 37, -26, -34, 15, 3.4], [10, 40.5, 6, -38.5, 14.4, 3.6], [43, 38, 32, -37, 11.4, 3]], { b: 10, n: 34, steps: 5, ...S });
    k.loft('skin', [[-55, 19, -55, -19, 12, 2.3], [-46, 21.6, -46, -21.6, 13.4, 2.4], [-28, 24, -28, -24, 12.6, 2.6]], { b: 10, n: 28, steps: 5, ...S });   // the wrist
    k.loft('skin', [[-40, 30, -40, 8, 11, 2.4], [-22, 38, -26, 12, 13.5, 2.3], [2, 34, -4, 14, 10.5, 2.3]], { b: 6, n: 24, move: [0, -2, -9], ...S });   // ball of the thumb
    FINGERS.forEach(([[x, y], L, r], i) => {
      let at = x; k.part('palm').loft('skin', [[x - 24, y * .92 + r * .7, x - 24, y * .92 - r * .7, 8.4, 2.4], [x - 7, y + r, x - 7, y - r, 10.6, 2.3], [x + 3, y + r * .97, x + 3, y - r * .97, 9.4, 2.3]], { b: 7, n: 18, steps: 4, move: [0, 0, 1.2], ...S });   // its knuckle
      L.forEach((l, j) => {
        const w = r * (1 - j * .055), e = r * (1 - (j + 1) * .055); k.part(`f${i}${j}`, at, y, 0);
        k.loft('skin', [[at - (j ? 4 : 9), y + w * .96, at - (j ? 4 : 9), y - w * .96, w * .9, 3], [at + l * .5, y + w * .95, at + l * .5, y - w * .95, w * .88, 3], [at + l - 1, y + e * .96, at + l - 1, y - e * .96, e * .9, 3]], { b: j === 2 ? 6 : 3.2, n: 18, steps: 3, ...S });
        if (j === 2) k.plate('skin', [[at + l - 12, y + e * .62, 3], [at + l + 1.6, y + e * .55, 5], [at + l + 1.6, y - e * .55, 5], [at + l - 12, y - e * .62, 3]], e * .74, e * .98, { b: .5, color: S.color.clone().lerp(new THREE.Color('#ffe9dc'), .3) });
        at += l;
      });
    });
    { const [[x, y, z], L, r] = THUMB; let at = x; L.forEach((l, j) => { const w = r * (1 - j * .08); k.part(`t${j}`, at, y, z); k.loft('skin', [[at - 7, y + w * (j ? .94 : 1.16), at - 7, y - w * (j ? .94 : 1.16), w * (j ? .92 : 1.04), 2.8], [at + l * .5, y + w * (j ? 1.02 : .92), at + l * .5, y - w * (j ? 1.02 : .92), w * .86, 3], [at + l - 2, y + w * .86, at + l - 2, y - w * .86, w * (j ? .7 : .84), 2.8]], { b: j ? 6.6 : 4, n: 18, steps: 3, move: [0, 0, z], ...S });
      if (j) k.plate('skin', [[at + l - 15, y + w * .6, 3], [at + l - .5, y + w * .56, 5], [at + l - .5, y - w * .56, 5], [at + l - 15, y - w * .6, 3]], z + w * .62, z + w * .93, { b: .5, color: S.color.clone().lerp(new THREE.Color('#ffe9dc'), .3) }); at += l; }); }
    // forearm: runs back from the wrist, the sleeve with its hem starts a little up the arm
    k.part('arm', -44, 0, 0).loft('skin', [[-30, 23, -30, -23, 14, 2.6], [-58, 23.5, -58, -23.5, 17.5, 2.5], [-96, 27, -96, -27, 22, 2.5], [-150, 31, -150, -31, 27, 2.5]], { b: 7, n: 28, ...S });
    k.loft('sleeve', [[-112, 35, -112, -35, 30.5, 2.6], [-118, 36.6, -118, -36.6, 32, 2.6], [-128, 36, -128, -36, 31.5, 2.6], [-131, 35, -131, -35, 30.6, 2.6]], { b: 2, n: 30, steps: 2, ...C }).loft('sleeve', [[-129, 34.6, -129, -34.6, 30, 2.6], [-175, 38, -175, -38, 34, 2.6], [-250, 44, -250, -44, 40, 2.6], [-640, 56, -640, -56, 52, 2.6]], { b: 3, n: 30, ...C });
    const G = k.build(), P = G.userData.parts; this.parts = P; this.joints = [];
    const hang = (child, parent) => { const a = P[child], b = P[parent]; a.position.set(...a.userData.at).sub(V(...b.userData.at)); b.add(a); };
    for (let i = 0; i < 4; i++) { hang(`f${i}2`, `f${i}1`); hang(`f${i}1`, `f${i}0`); hang(`f${i}0`, 'palm'); for (let j = 0; j < 3; j++) this.joints.push(P[`f${i}${j}`]); }
    hang('t1', 't0'); hang('t0', 'palm');
    // root: placed by the pose; inside it the mirrored hand. The arm hangs next to it, because it points to the elbow
    this.root = new THREE.Group(); this.flip = new THREE.Group(); this.flip.scale.z = side; this.flip.add(P.palm); this.root.add(this.flip);
    this.arm = new THREE.Group(); this.arm.add(P.arm); P.arm.position.set(0, 0, 0); P.arm.scale.z = side; this.curl(CURL.loose);
    for (const n in P) P[n].frustumCulled = false;
  }
  curl(c) { this.joints.forEach((m, i) => { m.rotation.y = c[i]; }); const { t0, t1 } = this.parts; t0.rotation.set(0, c[12], c[13], 'ZYX'); t1.rotation.y = c[14]; }
  // The turn of a hand whose fingers point along f and whose palm looks along p
  static turn(side, f, p, out = new THREE.Quaternion()) { X.set(...f).normalize(); Z.set(...p); Z.addScaledVector(X, -Z.dot(X)).normalize().multiplyScalar(-side); Y.crossVectors(Z, X); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
  // at, q: the hand's place; elbow: where its elbow is
  place(at, q, elbow) {
    this.root.position.copy(at); this.root.quaternion.copy(q); W.set(-44, 0, 0).applyQuaternion(q).add(at); this.arm.position.copy(W);
    X.copy(W).sub(elbow).normalize(); Y.set(0, 1, 0).applyQuaternion(q); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); this.arm.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  }
}
const X = V(), Y = V(), Z = V(), W = V(), M = new THREE.Matrix4();
