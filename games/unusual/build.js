// Unusual Events: how places are built. Plain shapes in plain colors: everything that stands still becomes one mesh, what
// moves is a mesh of its own. (x, z) is always the middle of a thing and y its foot. 1 unit is a stud, people are 5 tall.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Solids } from '../ocrng/solids.js';
import { createWalk } from '../ocrng/walk.js';
import { createLand } from '../slapfall/land.js';

const shapes = {
  box: () => new THREE.BoxGeometry(1, 1, 1), ball: () => new THREE.SphereGeometry(0.5, 20, 14), cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 22), cone: () => new THREE.ConeGeometry(0.5, 1, 22),
  dome: () => new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), ring: () => new THREE.TorusGeometry(0.42, 0.08, 10, 26),
}, made = {};
const shape = k => made[k] || (made[k] = shapes[k]().toNonIndexed());
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();

class Bag {   // the corners of many shapes, to be one mesh
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(w, h, d)); N.getNormalMatrix(M); C.set(color);
    const a = geo.attributes.position, b = geo.attributes.normal;
    for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(b, i).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b); }
  }
  quad(a, b, c, d, color) {   // counter-clockwise from the side it's seen from
    C.set(color); P.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); S.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); P.cross(S).normalize();
    for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(P.x, P.y, P.z); this.c.push(C.r, C.g, C.b); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return new THREE.Mesh(g, mat);
  }
}
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export function createKit({ still = false, low = false } = {}) {
  const root = new THREE.Group(), solids = new Solids(), land = createLand(4), flat = new Bag(), lit = new Bag(), shell = new Bag(), junk = [], movers = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true }); junk.push(mat, glow);
  let into = flat; const bare = () => (into === flat ? shell : into);   // (walls, ceilings and floors throw no shadow)
  const put = (k, x, y, z, w, h, d, color, o = {}) => (o.glow ? lit : into).add(shape(k), color, x, y + h / 2, z, w, h, d, o.rx, o.ry, o.rz);
  const K = {
    root, solids, movers, still, low, walk: createWalk(land, solids), mat, glow,
    // something you bump into but don't see. cam false: the camera looks through it
    solid(x, y, z, w, h, d, o = {}) {
      const ry = o.ry || 0, b = Math.abs(ry) < 0.002 ? { min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2) } : { x, z, hx: w / 2, hz: d / 2, ry, y0: y, y1: y + h };
      if (o.cam === false) b.cam = false; return solids.add(b);
    },
    box(x, y, z, w, h, d, color, o = {}) { put('box', x, y, z, w, h, d, color, o); if (o.solid !== false && into === flat) K.solid(x, y, z, w, h, d, o); return K; },
    cyl(x, y, z, r, h, color, o = {}) { put(o.cone ? 'cone' : 'cyl', x, y, z, r * 2, h, r * 2, color, o); if (o.solid !== false && into === flat) { K.solid(x, y, z, r * 1.7, h, r * 1.7, o); if (r > 1.6) K.solid(x, y, z, r * 1.7, h, r * 1.7, { ...o, ry: Math.PI / 4 }); } return K; },
    ball(x, y, z, w, h, d, color, o = {}) { put(o.dome ? 'dome' : 'ball', x, o.dome ? y - h : y, z, w, o.dome ? h * 2 : h, d, color, o); if (o.solid && into === flat) K.solid(x, y, z, w * 0.8, h * 0.9, d * 0.8, o); return K; },
    ring(x, y, z, r, color, o = {}) { into.add(shape('ring'), color, x, y, z, r * 2, r * 2, r * 2, o.rx, o.ry, o.rz); return K; },
    quad(a, b, c, d, color, o = {}) { (o.glow ? lit : into).quad(a, b, c, d, color); return K; },
    // the ground: a flat plate you stand on, in one color or in squares of two
    ground(x0, z0, x1, z1, y, color, o = {}) {
      const s = o.size, two = o.two || color; K.solid((x0 + x1) / 2, y - 4, (z0 + z1) / 2, x1 - x0, 4, z1 - z0, {});
      if (!s) bare().quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color);
      else for (let i = 0, x = x0; x < x1 - 0.01; i++, x += s) for (let k = 0, z = z0; z < z1 - 0.01; k++, z += s) { const a = Math.min(x1, x + s), b = Math.min(z1, z + s); bare().quad([x, y, b], [a, y, b], [a, y, z], [x, y, z], (i + k) % 2 ? two : color); }
      return K;
    },
    // strip: a band along the walls (or along the side s), from y0 up, as wide as h
    strip(x0, z0, x1, z1, y0, h, color, off = 0.06, s = 'nswe') { const q = (...v) => bare().quad(...v, color), y1 = y0 + h, a = x0 + off, b = x1 - off, c = z0 + off, d = z1 - off; if (s.includes('n')) q([x0, y0, c], [x1, y0, c], [x1, y1, c], [x0, y1, c]); if (s.includes('s')) q([x1, y0, d], [x0, y0, d], [x0, y1, d], [x1, y1, d]); if (s.includes('w')) q([a, y0, z1], [a, y0, z0], [a, y1, z0], [a, y1, z1]); if (s.includes('e')) q([b, y0, z0], [b, y0, z1], [b, y1, z1], [b, y1, z0]); return K; },
    ceil(x0, z0, x1, z1, y, color, o = {}) { if (into === flat) K.solid((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 1, z1 - z0); (o.glow ? lit : bare()).quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color); return K; },
    // Walls of a room, seen only from inside. holes: { side, from, to, h } (n is z0, s is z1, w is x0, e is x1)
    walls(x0, z0, x1, z1, y, h, color, o = {}) {
      const W = 1, sides = { n: [x0, x1, (a, b, p, q) => bare().quad([a, p, z0], [b, p, z0], [b, q, z0], [a, q, z0], color), (a, b, p, q) => K.solid((a + b) / 2, p, z0 - W / 2, b - a, q - p, W)],
        s: [x0, x1, (a, b, p, q) => bare().quad([b, p, z1], [a, p, z1], [a, q, z1], [b, q, z1], color), (a, b, p, q) => K.solid((a + b) / 2, p, z1 + W / 2, b - a, q - p, W)],
        w: [z0, z1, (a, b, p, q) => bare().quad([x0, p, b], [x0, p, a], [x0, q, a], [x0, q, b], color), (a, b, p, q) => K.solid(x0 - W / 2, p, (a + b) / 2, W, q - p, b - a)],
        e: [z0, z1, (a, b, p, q) => bare().quad([x1, p, a], [x1, p, b], [x1, q, b], [x1, q, a], color), (a, b, p, q) => K.solid(x1 + W / 2, p, (a + b) / 2, W, q - p, b - a)] };
      for (const s of 'nswe') {
        if (o.skip && o.skip.includes(s)) continue; const [a, b, draw, hard] = sides[s], hole = (o.holes || []).find(v => v.side === s), part = (...v) => { if (v[1] - v[0] > 0.01 && v[3] - v[2] > 0.01) { draw(...v); if (into === flat) hard(...v); } };
        if (!hole) part(a, b, y, y + h); else { part(a, hole.from, y, y + h); part(hole.to, b, y, y + h); part(hole.from, hole.to, y + hole.h, y + h); }
      }
      return K;
    },
    // Something that moves: make(k) builds it around (0, 0, 0). w, h, d: what you bump into and stand on (without: nothing)
    moving(make, o = {}) {
      const was = into; into = new Bag(); make(K); const m = into.mesh(o.glow ? glow : mat); into = was; m.castShadow = o.shadow !== false; m.receiveShadow = true; (o.parent || root).add(m); junk.push(m.geometry); return m;
    },
    mover(make, w, h, d, o = {}) {
      const mesh = K.moving(make, o), box = solids.add({ x: 0, z: 0, hx: w / 2, hz: d / 2, ry: 1e-6, y0: -500, y1: -500 + h }), v = { mesh, box, w, h, d, x: 0, y: -500, z: 0, dx: 0, dy: 0, dz: 0, fresh: true }; mesh.position.y = -500;
      v.to = (x, y, z, ry = 0) => { v.dx = v.fresh ? 0 : x - v.x; v.dy = v.fresh ? 0 : y - v.y; v.dz = v.fresh ? 0 : z - v.z; v.fresh = false; if (v.dx || v.dy || v.dz || ry !== v.ry) { solids.move(box, x, y, z, ry); v.x = x; v.y = y; v.z = z; v.ry = ry; mesh.position.set(x, y, z); mesh.rotation.y = ry; } };
      v.jump = (...a) => { v.fresh = true; v.to(...a); }; movers.push(v); return v;
    },
    live(o) { root.add(o); return o; }, keep(x) { junk.push(x); return x; },
    // words on a board. draw(text) changes them. Lines are parted by \n
    sign(text, x, y, z, w, h, o = {}) {
      const c = document.createElement('canvas'), k = 512 / Math.max(w, h); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: !o.back })); m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); (o.parent || root).add(m); junk.push(map, m.geometry, m.material); let was = null;
      m.draw = (s, back = o.back, color = o.color || '#ffffff') => {
        const key = s + '|' + back + '|' + color; if (key === was) return m; was = key; g.clearRect(0, 0, c.width, c.height); if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
        const lines = String(s).split('\n'); let size = c.height / lines.length * 0.72; g.font = `800 ${size}px ${FONT}`; const wide = Math.max(...lines.map(l => g.measureText(l).width)); if (wide > c.width * 0.9) size *= c.width * 0.9 / wide;
        g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.18 + size * 0.05)); map.needsUpdate = true; return m;
      };
      return m.draw(text);
    },
    finish() {
      for (const [bag, m] of [[flat, mat], [shell, mat], [lit, glow]]) if (bag.p.length) { const x = bag.mesh(m); x.castShadow = bag === flat; x.receiveShadow = m === mat; root.add(x); junk.push(x.geometry); } return K;
    },
    dispose() { root.removeFromParent(); for (const j of junk) j.dispose(); junk.length = 0; },
  };
  return K;
}
export function freeShapes() { for (const k in made) { made[k].dispose(); delete made[k]; } }
