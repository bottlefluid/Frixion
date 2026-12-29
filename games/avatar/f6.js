// Frixion's avatar body, F6: six blocks (a head, a torso, two arms, two legs), 5 studs tall, facing +z.
// EVERY 3D game on Frixion uses this file for its players, so a look made on the Customize page is the same everywhere:
//   const a = createF6({ look, items, shirt }); scene.add(a.body); a.move(dt, speed, airborne, emote, pose);
// look: users/<name>.avatar, cleaned (items.js). items: Map id -> item for everything in it (script.js's avatarItems()).
import { lit as litOf } from '../ocrng/card.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { SKIN, PANTS, shirtColorFor, cleanLook, isMove } from './items.js';
import { STANDARD, JOINTS, emptyPose, sample } from './moves.js';
import { readGLB } from './glb.js';

const R = Math.PI / 180, lit = o => litOf({ roughness: 0.65, metalness: 0.05, ...o });

// ---------------- pictures ----------------
const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
const textures = new Map();   // address -> { t: the picture, done: when it has arrived (or didn't) }
function picture(url, waits) {
  if (!textures.has(url)) { const e = {}; e.done = new Promise(ok => { e.t = loader.load(url, ok, undefined, () => { textures.delete(url); ok(); }); }); e.t.colorSpace = THREE.SRGBColorSpace; e.t.anisotropy = 4; textures.set(url, e); }
  const e = textures.get(url); if (waits) waits.push(e.done); return e.t;
}
const drawn = new Map();
export function drawTex(key, w, h, paint) {
  if (drawn.has(key)) return drawn.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; drawn.set(key, t); return t;
}
// the face everyone starts with
const paintSmile = g => {
  g.scale(2, 2); g.fillStyle = '#111'; for (const x of [22, 42]) { g.beginPath(); g.ellipse(x, 26, 3.5, 6, 0, 0, Math.PI * 2); g.fill(); }
  g.lineWidth = 3.5; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.arc(32, 36, 12, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
};
const smile = () => drawTex('smile', 128, 128, paintSmile);
// ... on a block it is printed on the head itself (white takes the skin's color, and the right half is for the other sides),
// so most bodies need nothing see-through, and a see-through body (the Ghost in Overcontrol RNG) keeps its face
const smileSkin = () => drawTex('smileskin', 256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); paintSmile(g); });

// ---------------- shapes ----------------
// Where each side of the torso and the limbs is on a shirt or pants picture (585 x 559): [+x, -x, top, bottom, front, back].
const TW = 585, TH = 559;
const WRAP = {
  torso: [[361, 74, 425, 202], [165, 74, 229, 202], [231, 8, 359, 72], [231, 204, 359, 268], [231, 74, 359, 202], [427, 74, 555, 202]],
  right: [[19, 355, 83, 483], [151, 355, 215, 483], [217, 289, 281, 353], [217, 485, 281, 549], [217, 355, 281, 483], [85, 355, 149, 483]],
  left: [[374, 355, 438, 483], [506, 355, 570, 483], [308, 289, 372, 353], [308, 485, 372, 549], [308, 355, 372, 483], [440, 355, 504, 483]],
};
export const TEMPLATE = { w: TW, h: TH, wrap: WRAP };
const BLANK = [TW * 0.74, TH * 0.4, TW * 0.76, TH * 0.6], FACE_WRAP = [BLANK, BLANK, BLANK, BLANK, [0, 0, TW / 2, TH], BLANK];   // the head's own (smileSkin)
// A block with rounded edges. wrap: which part of a clothes picture goes on each side.
const blocks = new Map();
export function block(w, h, d, b = 0.07, wrap = null, key = '') {
  const id = [w, h, d, b, key].join(); if (blocks.has(id)) return blocks.get(id);   // (every avatar uses the same ones: they are never thrown away)
  const P = [], N = [], U = [], I = [], half = [w / 2, h / 2, d / 2]; b = Math.min(b, ...half);
  // [side, right, up, turned over]: seen from outside, "right" is where the picture goes right
  [[0, 1, 2, -1, 1, 1], [0, -1, 2, 1, 1, 1], [1, 1, 0, 1, 2, -1], [1, -1, 0, 1, 2, 1], [2, 1, 0, 1, 1, 1], [2, -1, 0, -1, 1, 1]].forEach(([ax, s, ra, rs, ua, us], f) => {
    const at = P.length / 3, A = half[ra], B = half[ua], xs = [-A, -A + b, A - b, A], ys = [-B, -B + b, B - b, B], q = wrap ? wrap[f] : [0, 0, TW, TH];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const v = [0, 0, 0], n = [0, 0, 0], x = xs[i], y = ys[j]; v[ax] = s * half[ax]; v[ra] = rs * x; v[ua] = us * y;
      n[ax] = s; if (i === 0 || i === 3) n[ra] = rs * Math.sign(x); if (j === 0 || j === 3) n[ua] = us * Math.sign(y);
      const l = Math.hypot(...n); for (let c = 0; c < 3; c++) { n[c] /= l; if (n[c]) v[c] = Math.sign(v[c]) * (half[c] - b) + n[c] * b; }   // (pulled in to a round edge)
      P.push(...v); N.push(...n); U.push((q[0] + (x / A + 1) / 2 * (q[2] - q[0])) / TW, 1 - (q[3] - (y / B + 1) / 2 * (q[3] - q[1])) / TH);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = at + j * 4 + i; I.push(a, a + 1, a + 5, a, a + 5, a + 4); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  g.userData.shared = true; blocks.set(id, g); return g;
}
// A shape turned around the middle, with the picture running once around it (its middle in front). prof: [[radius, height], ...]
function turned(prof, n, h, sx, sz) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), n, Math.PI), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setY(i, P.getY(i) / h + 0.5);
  g.scale(sx, 1, sz); return g;
}
const roundProfile = (h, dome, n = 2.2, steps = 9) => {   // a can with domed ends
  const up = []; for (let i = steps; i >= 0; i--) { const t = i / steps * Math.PI / 2; up.push([Math.cos(t) ** (2 / n), h / 2 - dome + dome * Math.sin(t) ** (2 / n)]); }
  return [...up.map(([r, y]) => [r, -y]), ...up.reverse()].sort((a, b) => a[1] - b[1] || 0);
};
function headShape(shape, [w, h, d]) {
  if (shape === 'round') { const up = roundProfile(h, h * 0.27); return turned(up, 40, h, w / 2, d / 2); }
  if (shape === 'can') return turned(roundProfile(h, h * 0.08), 40, h, w / 2, d / 2);
  if (shape === 'ball') { const g = new THREE.SphereGeometry(0.5, 32, 22, -Math.PI / 2, Math.PI * 2); g.rotateY(Math.PI); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, U.getX(i), P.getY(i) + 0.5); g.scale(w, h, d); return g; }
  return block(w, h, d, 0.1, FACE_WRAP, 'h');
}
// a block whose picture runs from top to bottom on every side, for a fade
function fadeBlock([w, h, d]) { const g = block(w, h, d, 0.1, null, 'fade'), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, 0.5, P.getY(i) / h + 0.5); return g; }
// the patch of a head a face is painted on, a hair in front of it
function facePatch(shape, [w, h, d]) {
  if (shape === 'cube') { const g = new THREE.PlaneGeometry(w, h); g.translate(0, 0, d / 2 + 0.006); return g; }
  const g = new THREE.PlaneGeometry(1, 1, 16, 10), P = g.attributes.position, a = 0.98, ball = shape === 'ball';
  for (let i = 0; i < P.count; i++) { const t = P.getX(i) * 2 * a, y = P.getY(i) * 0.92, k = ball ? Math.sqrt(Math.max(0, 1 - 4 * y * y)) : 1; P.setXYZ(i, Math.sin(t) * (w / 2 + 0.008) * k, y * h, Math.cos(t) * (d / 2 + 0.008) * k); }
  g.computeVertexNormals(); return g;
}
const flat = (draw, n = 6) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: n }); g.translate(0, 0, -0.5); return g; };
// The shapes accessories are built from, each one stud big, made once.
const MAKE = {
  box: () => block(1, 1, 1, 0.05).clone(), wedge: () => flat(s => { s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(-0.5, 0.5); }).rotateY(Math.PI / 2),
  ball: () => new THREE.SphereGeometry(0.5, 20, 14), dome: () => { const a = new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), b = new THREE.CircleGeometry(0.5, 20); b.rotateX(Math.PI / 2); const g = join([a, b]); g.scale(1, 2, 1); g.translate(0, -0.5, 0); return g; },
  cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 22), cone: () => new THREE.ConeGeometry(0.5, 1, 22), pyramid: () => { const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).toNonIndexed(); g.rotateY(Math.PI / 4); g.computeVertexNormals(); return g; },
  ring: () => { const g = new THREE.TorusGeometry(0.4, 0.1, 10, 28); g.rotateX(Math.PI / 2); g.scale(1, 5, 1); return g; }, gem: () => new THREE.OctahedronGeometry(0.5),
  star: () => flat(s => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.22 : 0.5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }),
  heart: () => flat(s => { s.moveTo(0, -0.5); s.bezierCurveTo(-0.2, -0.28, -0.5, -0.1, -0.5, 0.2); s.bezierCurveTo(-0.5, 0.55, -0.08, 0.58, 0, 0.26); s.bezierCurveTo(0.08, 0.58, 0.5, 0.55, 0.5, 0.2); s.bezierCurveTo(0.5, -0.1, 0.2, -0.28, 0, -0.5); }, 10),
  bolt: () => flat(s => { [[0.12, 0.5], [-0.34, -0.06], [-0.04, -0.06], [-0.14, -0.5], [0.34, 0.12], [0.04, 0.12]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); }),
};
const made = {};
export const shapeOf = k => made[k] || (made[k] = MAKE[k]());
// shapes of their own that only built-in items have (hall-items.js): turned on a lathe, a bent tube, a cut-out plate
const OWN = {
  lathe: ({ q }) => { const w = 28, P = []; for (let i = 0; i < q.length - 1; i++) { const g = new THREE.LatheGeometry([q[i], q[i + 1]].map(p => new THREE.Vector2(...p)), w); P.push(g); } return join(P); },   // (each ring by itself keeps its edges)
  tube: ({ q, w }) => { const pts = q.map(p => new THREE.Vector3(...p)), c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), n = Math.max(8, q.length * 5), l = Array.isArray(w) ? w : [w], g = new THREE.TubeGeometry(c, n, 1, 9), P = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); const t = i / n * (l.length - 1), a = Math.floor(t), r = l[a] + ((l[a + 1] ?? l[a]) - l[a]) * (t - a); for (let j = 0; j <= 9; j++) { const k = i * 10 + j; v.fromBufferAttribute(P, k).sub(o).multiplyScalar(r).add(o); P.setXYZ(k, v.x, v.y, v.z); } } return join([g, ...[0, 1].map(e => { const b = new THREE.SphereGeometry(e ? l[l.length - 1] : l[0], 9, 6); b.translate(...pts[e ? pts.length - 1 : 0].toArray()); return b; })]); },
  sheet: ({ q }) => { const w = q[0].length, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(2), 3)); for (let r = 0; r < q.length - 1; r++) for (let i = 0; i < w - 1; i++) { const a = r * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); } g.setIndex(I); g.computeVertexNormals(); return g; },   // (seen from the side its rows run left to right on)
  plate: ({ q }) => flat(s => q.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y))),
};
const partShape = p => (p.q && OWN[p.k] ? OWN[p.k](p) : shapeOf(p.k));
// several geometries as one, with a color for each (list: geometries, or { g, m: Matrix4, c: Color })
function join(list) {
  const P = [], N = [], C = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const e of list) {
    const src = e.isBufferGeometry ? e : e.g, g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, n = g.attributes.normal, turnedOver = e.m && e.m.determinant() < 0; if (e.m) nm.getNormalMatrix(e.m);
    for (let i = 0; i < p.count; i++) { const j = turnedOver ? i - i % 3 + 2 - i % 3 : i; v.fromBufferAttribute(p, j); if (e.m) v.applyMatrix4(e.m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, j); if (e.m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); if (e.c) C.push(e.c.r, e.c.g, e.c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (C.length) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const MATS = {
  matte: { roughness: 0.78, metalness: 0.02 }, shiny: { roughness: 0.22, metalness: 0.08 }, metal: { roughness: 0.34, metalness: 0.55 },
  glow: { roughness: 0.6, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0.85 }, glass: { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false },
};
const mats = {};
export function partMaterial(m) {
  if (mats[m]) return mats[m]; const o = lit({ vertexColors: true, ...MATS[m] });
  // (a glowing part shines in its own color, and that color is in the shape itself)
  if (m === 'glow') o.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;'); };
  return (mats[m] = o);
}
const M4 = new THREE.Matrix4(), E = new THREE.Euler();
export const partMatrix = p => new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromEuler(E.set(p.r[0] * R, p.r[1] * R, p.r[2] * R)), new THREE.Vector3(...p.s));
// All the shapes of an item: one mesh for each material in it, so a detailed hat costs no more to draw than a plain one.
export function buildParts(parts) {
  const by = {}, grp = new THREE.Group();
  for (const p of parts || []) (by[p.m] = by[p.m] || []).push({ g: partShape(p), m: p.at ? partMatrix(p).premultiply(p.at) : partMatrix(p), c: new THREE.Color(p.c) });
  for (const [m, list] of Object.entries(by)) { const x = new THREE.Mesh(join(list), partMaterial(m)); x.castShadow = m !== 'glass' && m !== 'glow'; x.receiveShadow = true; x.userData.own = true; if (m === 'glass') x.renderOrder = 2; grp.add(x); }
  return grp;
}
// .glb models, read once each
const models = new Map();
export function model(url) {
  if (!models.has(url)) models.set(url, fetch(url).then(r => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); }).then(readGLB).catch(e => { models.delete(url); throw e; }));
  return models.get(url);
}
// three.js leaves a listener of every renderer on what it drew, and what is shared here outlives them all: call this before
// a renderer is thrown away, or it stays in memory. Everything stays usable, a renderer that is still open sends it to the
// graphics card again.
const loose = g => g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const t of [o.material.map, o.material.emissiveMap]) if (t) t.dispose(); o.material.dispose(); });
const spriteOne = new THREE.Sprite();   // (every sprite of three.js shares this one's square, so it outlives a renderer as well)
export function freeShared() {
  spriteOne.geometry.dispose();
  for (const e of textures.values()) e.t.dispose();
  for (const x of [...drawn.values(), ...blocks.values(), ...Object.values(made), ...Object.values(mats)]) x.dispose();
  for (const m of models.values()) m.then(x => loose(x.group), () => {});
}
// a picture or model from a file on this device, once nobody needs it any more (the item maker)
export function forget(url) { const e = textures.get(url); if (e) { e.t.dispose(); textures.delete(url); } models.delete(url); }

// ---------------- the body ----------------
const HEAD_Y = 4.65, CUBE = [1.25, 1.25, 1.25];
const LIMB = { armR: [-1.5, 4, 'right'], armL: [1.5, 4, 'left'], legR: [-0.5, 2, 'right'], legL: [0.5, 2, 'left'] };
const angle = d => Math.atan2(Math.sin(d), Math.cos(d));

export function createF6({ look = null, items = null, shirt = '', name = '' } = {}) {
  const body = new THREE.Group(), J = {}, own = { torso: shirt || shirtColorFor(name) }, skins = {}, cloth = [], extra = [];
  const mesh = (g, m, to) => { const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; to.add(x); return x; };
  for (const k of ['head', 'torso', 'armL', 'armR', 'legL', 'legR']) skins[k] = lit({ color: SKIN });
  const torso = new THREE.Group(); torso.position.y = 3; body.add(torso); mesh(block(2, 2, 1), skins.torso, torso);
  for (const [k, [x, y]] of Object.entries(LIMB)) { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); J[k] = p; const m = mesh(block(1, 2, 1), skins[k], p); m.position.y = -1; }
  const head = new THREE.Group(); head.position.y = HEAD_Y; body.add(head); J.head = head;
  let skull = null, face = null, now = cleanLook(null), known = new Map(), dead = false, grown = 0, waits = [];
  // (pictures, standard shapes and models are shared by every avatar on the page; only what was made for this one goes)
  const drop = x => { x.parent.remove(x); x.traverse(o => { if (!o.isMesh) return; if (o.userData.own) o.geometry.dispose(); if (o.userData.ownMat) o.material.dispose(); }); };

  const noHead = () => { for (const x of [skull, face]) if (x) { head.remove(x); if (x.userData.own) x.geometry.dispose(); if (x.material !== skins.head) x.material.dispose(); } skull = face = null; };
  const color = (k, d) => now.colors[k] || d;
  function wearHead(it) {
    const h = (it && it.head) || { shape: 'cube', s: CUBE, face: '' }, s = h.s, top = HEAD_Y - 0.625;
    noHead();
    const own = h.paint && drawTex(it.id, 1024, 512, h.paint), worn = h.face !== 'own' && now.wear.map(id => known.get(id)).find(i => i && i.group === 'face' && (i.tex || i.draw));
    const printed = h.shape === 'cube' && h.face !== 'own' && !worn && !own && !h.fade ? smileSkin() : null; if (skins.head.map !== printed) { skins.head.map = printed; skins.head.needsUpdate = true; }
    const m = own ? lit({ map: own, roughness: h.rough || 0.6, ...(h.shine ? { emissive: '#ffffff', emissiveMap: own, emissiveIntensity: h.shine } : {}) }) : h.fade ? lit({ map: drawTex(`fade${h.fade}`, 8, 256, (g, w, y) => { const f = g.createLinearGradient(0, 0, 0, y); f.addColorStop(0, h.fade[0]); f.addColorStop(h.fade[2], h.fade[0]); f.addColorStop(Math.max(h.fade[2], h.fade[3]), h.fade[1]); f.addColorStop(1, h.fade[1]); g.fillStyle = f; g.fillRect(0, 0, w, y); }), roughness: 0.6 }) : h.c ? lit({ color: h.c, map: printed }) : skins.head;
    skull = mesh(h.fade && h.shape === 'cube' ? fadeBlock(s) : headShape(h.shape, s), m, head); skull.position.y = s[1] / 2 - 0.625; skull.userData.own = h.shape !== 'cube';   // (every head stands on the neck, whatever its size)
    const pic = h.face === 'own' ? it.tex : worn && (worn.tex || worn.draw); if ((h.face !== 'own' || pic) && !printed) { face = new THREE.Mesh(facePatch(h.shape, s), lit({ map: typeof pic === 'function' ? drawTex(worn.id, 128, 128, pic) : pic ? picture(pic, waits) : smile(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 })); face.position.y = skull.position.y; face.receiveShadow = true; face.userData.own = true; head.add(face); }
    return { up: s[1] - 1.25, out: s[2] / 2 - 0.625, top };
  }
  function wrap(it, where, big) {   // clothes: a skin a hair bigger than the body, with the picture (or one color) on it
    const pic = it.tex || it.draw, m = pic ? lit({ map: it.draw ? drawTex(it.id, TW * 2, TH * 2, it.draw) : picture(it.tex, waits), transparent: true, alphaTest: 0.02, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1 }) : lit({ color: it.c || '#ffffff', roughness: 0.8 }), len = pic || it.len == null ? 1 : it.len;
    for (const k of where) {
      const t = k === 'torso', to = t ? torso : J[k], l = t ? 1 : len; if (l < 0.03) continue;
      const x = mesh(block((t ? 2 : 1) + big, 2 * l + big, 1 + big, 0.07 + big / 2, pic ? WRAP[t ? 'torso' : LIMB[k][2]] : null, pic ? (t ? 't' : LIMB[k][2]) : ''), m, to); x.userData.ownMat = true; if (!t) x.position.y = -l; cloth.push(x);
    }
  }
  // Puts a look on. Pictures and models that still have to load appear when they are there.
  function setLook(l, list) {
    now = cleanLook(l, id => (list ? list.get(id) : null)); known = list || new Map(); grown++; waits = []; const turn = grown;
    const skin = color('head', SKIN);
    skins.head.color.set(skin); skins.torso.color.set(color('torso', own.torso)); for (const k of ['armL', 'armR']) skins[k].color.set(color(k, SKIN)); for (const k of ['legL', 'legR']) skins[k].color.set(color(k, PANTS));
    for (const x of cloth.splice(0)) drop(x); for (const x of extra.splice(0)) drop(x);
    const worn = now.wear.map(id => known.get(id)).filter(Boolean), one = g => worn.find(i => i.group === g), at = wearHead(one('head'));
    const pants = one('pants'), top = one('shirt'), print = one('tshirt');
    if (pants) wrap(pants, pants.tex || pants.draw ? ['torso', 'legL', 'legR'] : ['legL', 'legR'], 0.02);
    if (top) wrap(top, ['torso', 'armL', 'armR'], 0.036);
    if (print && print.tex) { const g = new THREE.PlaneGeometry(1.9, 1.9), m = new THREE.Mesh(g, lit({ map: picture(print.tex, waits), transparent: true, alphaTest: 0.02, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.z = 0.524; m.receiveShadow = true; m.userData.own = m.userData.ownMat = true; torso.add(m); cloth.push(m); }
    for (const it of worn) {
      if (!it.parts && !it.model) continue; const onHead = ['head', 'hair', 'hat', 'facewear'].includes(it.group), h = new THREE.Group(); h.userData.id = it.id;
      if (it.group === 'hat' || it.group === 'hair') h.position.y = at.up; if (it.group === 'facewear') h.position.set(0, at.up / 2, at.out);
      (onHead ? head : torso).add(h); extra.push(h); if (it.parts) h.add(buildParts(it.parts));
      if (it.model) waits.push(model(it.model.url).then(m => { if (dead || turn !== grown) return; const c = m.group.clone(); c.position.fromArray(it.model.p); c.rotation.set(it.model.r[0] * R, it.model.r[1] * R, it.model.r[2] * R); c.scale.setScalar(it.model.s); h.add(c); if (api.loaded) api.loaded(); }).catch(() => {}));
    }
  }

  // ---- moving ----
  const pose = emptyPose(), P = {}, last = {}; for (const j of JOINTS) { P[j] = [0, 0, 0]; last[j] = [0, 0, 0]; } P.at = [0, 0, 0]; last.at = [0, 0, 0];
  const s = { walk: 0, clock: 0, speed: 0 }, V = new THREE.Vector3(), arms = [-0.7, -0.7]; let flatness = 0, was = '', mix = 1, from = null, t = 0, wasY = null, fall = false;
  function put(o) {   // degrees and studs -> the joints. The root turns around the middle of the torso.
    for (const j of ['head', 'armL', 'armR', 'legL', 'legR', 'root']) for (let i = 0; i < 3; i++) P[j][i] = o[j][i] * R;
    M4.makeRotationFromEuler(E.set(P.root[0], P.root[1], P.root[2])); const v = V.set(0, 3, 0).applyMatrix4(M4); P.at[0] = o.root[3] - v.x; P.at[1] = o.root[4] + 3 - v.y; P.at[2] = o.root[5] - v.z;
  }
  function show() {   // from the last move into this one, in a sixth of a second
    const k = mix >= 1 || !from ? 1 : mix * mix * (3 - 2 * mix), g = (j, i) => (k === 1 ? P[j][i] : j === 'at' ? from[j][i] + (P[j][i] - from[j][i]) * k : from[j][i] + angle(P[j][i] - from[j][i]) * k);
    for (const j of ['head', 'armL', 'armR', 'legL', 'legR']) J[j].rotation.set(g(j, 0), g(j, 1), g(j, 2));
    body.rotation.set(g('root', 0), g('root', 1), g('root', 2)); body.position.set(g('at', 0), g('at', 1), g('at', 2));
    for (const j in P) for (let i = 0; i < 3; i++) last[j][i] = g(j, i);
  }
  // Flat in the water and stroke after stroke while you move, upright and treading water when you don't. An arm reaches
  // forward over the water and pulls back under it, and it goes the short way from one of the two to the other.
  const swim = dt => {
    const p = flatness * 1.22, c = 2.6, tread = 1 - flatness, w = s.clock * 5.2, q = s.clock * 2.1, kick = Math.sin(s.clock * 11) * 0.38 * flatness + Math.sin(q * 1.6) * 0.4 * tread;
    P.root = [p, Math.sin(w) * 0.16 * flatness, 0]; P.at = [0, c - c * Math.cos(p) + flatness * 0.75, -c * Math.sin(p)]; P.head = [-p * 0.72, 0, 0];
    for (const i of [0, 1]) { const to = flatness > 0.35 ? w + i * Math.PI : -0.7 + (i ? 1 : -1) * Math.sin(q) * 0.35; arms[i] = angle(arms[i] + angle(to - arms[i]) * (1 - Math.exp(-dt * 16))); }
    P.armR = [arms[0], 0, -0.12 * flatness - (0.75 + Math.sin(q) * 0.2) * tread]; P.armL = [arms[1], 0, 0.12 * flatness + (0.75 + Math.sin(q) * 0.2) * tread];
    P.legR = [kick, 0, 0]; P.legL = [-kick, 0, 0];
  };
  // the item someone wears for a move, or null: the standard one plays
  const movesLike = g => { const it = known.get(now.moves[g]); return it && it.group === g && it.move ? it : null; };
  // One frame. emote: 'dance', 'wave' or an emote item's id. pose: 'swim', 'climb', or 'still' (the game sets the joints itself).
  // Gives back what it shows: 'idle', 'walk', ..., 'dance', 'wave', 'still', or 'emote' for an item. Another player's emote
  // comes over the net, so anything that isn't one of theirs shows nothing.
  function move(dt, speed = 0, airborne = false, emote = null, special = null) {
    s.speed = speed; s.walk += dt * Math.min(speed, 30) * 0.5; s.clock += dt;
    const y = body.parent ? body.parent.position.y : 0; if (dt > 0) { const vy = wasY == null ? 0 : (y - wasY) / dt; if (Math.abs(vy) > 1) fall = vy < 0; wasY = y; }
    flatness += ((special === 'swim' ? Math.min(1, speed / 9) : 0) - flatness) * Math.min(1, dt * 7);
    const e = typeof emote === 'string' && speed < 1 && !airborne ? known.get(emote) : null, own = e && e.group === 'emote' && e.move ? e : null;
    let k = special === 'swim' || special === 'climb' || special === 'still' ? special : own ? 'emote' : (emote === 'dance' || emote === 'wave') && speed < 1 && !airborne ? emote : airborne ? (fall ? 'fall' : 'jump') : speed > 1 ? (speed < 16 ? 'walk' : 'run') : 'idle';
    // a walk without a run (or the other way around) is used at every speed
    if (k === 'walk' && !movesLike(k) && movesLike('run')) k = 'run'; else if (k === 'run' && !movesLike(k) && movesLike('walk')) k = 'walk';
    const it = k === 'emote' ? own : isMove(k) ? movesLike(k) : null, key = it ? it.id : k === 'run' ? 'walk' : k === 'fall' ? 'jump' : k;
    if (key !== was) { from = {}; for (const j in last) from[j] = J[j] ? [J[j].rotation.x, J[j].rotation.y, J[j].rotation.z] : last[j].slice(); mix = was ? 0 : 1; was = key; t = 0; }   // (from what is on screen, with anything a game put on top)
    mix = Math.min(1, mix + dt / 0.16); t += dt * (k === 'walk' ? Math.max(0.5, Math.min(1.8, speed / 14)) : k === 'run' ? Math.max(0.6, Math.min(1.7, speed / 28)) : 1);
    for (const j of JOINTS) pose[j].fill(0);
    if (it) put(sample(it.move, t, pose)); else if (k === 'swim') swim(dt); else put(k === 'still' ? pose : STANDARD[k](s, pose));
    show(); return k;
  }
  // shows one pose as it is (the animation editor, item pictures)
  function hold(p) { put(p); mix = 1; show(); was = ''; }

  // how high the head and what is on it go (a name over the player has to clear it)
  function top() { let y = head.position.y + skull.position.y + (skull.geometry.boundingBox || (skull.geometry.computeBoundingBox(), skull.geometry.boundingBox)).max.y; for (const h of extra) if (h.parent === head) { const b = new THREE.Box3(); h.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const m = new THREE.Matrix4(); for (let q = o; q !== head; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); } b.union(o.geometry.boundingBox.clone().applyMatrix4(m)); } }); if (!b.isEmpty()) y = Math.max(y, head.position.y + b.max.y); } return y; }

  setLook(look, items);
  const api = {
    body, head, torso, joints: J, skins, move, hold, setLook, extra, cloth, top, loaded: null,   // loaded(): a model of the look has arrived
    get look() { return now; }, get skull() { return skull; },
    ready: () => Promise.all(waits),   // when every picture and model of the look has arrived
    dispose() { dead = true; for (const x of [...cloth.splice(0), ...extra.splice(0)]) drop(x); noHead(); for (const m of Object.values(skins)) m.dispose(); },
  };
  return api;
}
