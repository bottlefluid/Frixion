// The staff tool that makes avatar items: accessories and hair from shapes or a .glb file, heads, faces, clothes, and
// animations as poses on a timeline. script.js opens it (openAvatarMaker). An item is saved the way items.js's cleanItem
// reads it, so what shows in here is what everyone gets.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GROUPS, TABS, ACCESSORIES, MAX_PARTS, MAX_KEYS, SHAPES, MATERIALS, HEAD_SHAPES, isMove, isFile, hex, cleanPart, cleanItem, itemDoc } from './items.js';
import { JOINTS, STANDARD, emptyPose, fullPose, sample } from './moves.js';
import { TEMPLATE, createF6, buildParts, partMatrix, model, freeShared, forget } from './f6.js';
import { GLB_MAX_BYTES, readGLB, placed, modelError } from './glb.js';
import { lightUp, photo } from './photo.js';

const R = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), AX = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), rnd = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n || 0, step = (v, by) => rnd(Math.round(v / by) * by);
const copy = o => JSON.parse(JSON.stringify(o)), near = a => Math.atan2(Math.sin(a), Math.cos(a));
const quat = r => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * R, r[1] * R, r[2] * R));
// The three angles of a turn, as close as they get to the ones before (one turn can be written in many ways).
function angles(q, old) {
  const e = new THREE.Euler().setFromQuaternion(q), a = [e.x / R, e.y / R, e.z / R];
  const [one, two] = [a, [a[0] + 180, 180 - a[1], a[2] + 180]].map(s => s.map((v, i) => v + Math.round((old[i] - v) / 360) * 360)), far = s => s.reduce((n, v, i) => n + Math.abs(v - old[i]), 0);
  return (far(one) <= far(two) ? one : two).map(v => rnd(Math.abs(v) > 360 ? v % 360 : v, 2));
}

const svg = (d, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  undo: svg('<path d="M8 4.5L4 8.5l4 4"/><path d="M4 8.5h10a5.5 5.5 0 0 1 0 11h-3.5"/>'), redo: svg('<path d="M16 4.5l4 4-4 4"/><path d="M20 8.5H10a5.5 5.5 0 0 0 0 11h3.5"/>'),
  move: svg('<path d="M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5"/>'),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 3v4.5H16"/>'), size: svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
  snap: svg('<path d="M5 4v8a7 7 0 0 0 14 0V4h-4.5v8a2.5 2.5 0 0 1-5 0V4zM5 8h4.5M14.5 8H19"/>'), view: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4.3 7.7L12 12l7.7-4.3M12 12v8.7"/>'),
  add: svg('<path d="M12 5v14M5 12h14"/>', 16), copy: svg('<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5v-2A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/>', 16),
  paste: svg('<path d="M8.5 5h-2A1.5 1.5 0 0 0 5 6.5v12A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 17.5 5h-2"/><rect x="8.5" y="3" width="7" height="4" rx="1.2"/>', 16),
  mirror: svg('<path d="M12 3v18M8.5 7v10H3zM15.5 7v10H21z"/>', 16), trash: svg('<path d="M4 6.5h16M9.5 6.5v-2h5v2M6.5 6.5l1 13h9l1-13M10.2 10.5v5.5M13.8 10.5v5.5"/>', 16),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M3.5 3v4.5H8"/>', 16), file: svg('<path d="M12 15.5V4M7.5 8.5L12 4l4.5 4.5M4.5 15v3A1.5 1.5 0 0 0 6 19.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>', 16),
  get: svg('<path d="M12 4v11.5M7.5 11L12 15.5l4.5-4.5M4.5 15v3A1.5 1.5 0 0 0 6 19.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>', 16), cube: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4.3 7.7L12 12l7.7-4.3M12 12v8.7"/>', 14),
  play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 4.6v14.8a.8.8 0 0 0 1.2.7l12-7.4a.8.8 0 0 0 0-1.4l-12-7.4a.8.8 0 0 0-1.2.7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>',
  back: svg('<path d="M17 6l-7 6 7 6zM6.5 6v12"/>', 16), next: svg('<path d="M7 6l7 6-7 6zM17.5 6v12"/>', 16),
};

// ---------------- the kinds of items ----------------
const kindOf = g => (ACCESSORIES.includes(g) ? 'parts' : isMove(g) || g === 'emote' ? 'move' : g === 'shirt' || g === 'pants' ? 'cloth' : g === 'head' ? 'head' : 'pic');
const onHead = g => ['head', 'hair', 'hat', 'facewear'].includes(g);
const MAKES = { parts: 'Parts', head: 'Head', move: 'Animation', cloth: 'Clothes', pic: 'Picture' };
const PALETTE = { '#ffffff': 'White', '#c4c9d0': 'Light gray', '#7d838c': 'Gray', '#3a3d44': 'Dark gray', '#111214': 'Black', '#8d5524': 'Brown', '#c68642': 'Tan', '#f5cd30': 'Yellow', '#e5484d': 'Red', '#f76b15': 'Orange', '#46a758': 'Green', '#12a594': 'Teal', '#0090ff': 'Blue', '#3e63dd': 'Indigo', '#8e4ec6': 'Purple', '#e93d82': 'Pink' };
// where the camera starts: [around, up and down, how far, looking at a height]
const LOOK = { head: [0.45, 0.1, 6.6, 4.7], face: [0.32, 0.06, 6.2, 4.65], hair: [0.5, 0.2, 7, 4.95], hat: [0.5, 0.2, 7.6, 5.25], facewear: [0.45, 0.08, 6.4, 4.65], neck: [0.4, 0.12, 7.4, 3.8], shoulder: [0.5, 0.2, 8.4, 4], front: [0.4, 0.1, 9, 3.1],
  back: [2.65, 0.14, 9.6, 3.2], waist: [0.4, 0.14, 8, 2.3], shirt: [0.45, 0.1, 10.5, 3], tshirt: [0.25, 0.06, 8.4, 3.2], pants: [0.45, 0.08, 9, 1.7], climb: [2.5, 0.12, 14, 2.7], swim: [1.1, 0.14, 14, 2.7], move: [0.55, 0.1, 14, 2.7] };
// where a new part appears, and how big it is
const SPOT = { hat: s => [0, 0.625 + s[1] / 2, 0], hair: s => [0, 0.625 + s[1] / 2, 0], facewear: s => [0, 0, 0.625 + s[2] / 2], neck: s => [0, 0.8, 0.5 + s[2] / 2], shoulder: s => [1.5, 1 + s[1] / 2, 0], front: s => [0, 0.1, 0.5 + s[2] / 2], back: s => [0, 0.1, -0.5 - s[2] / 2], waist: s => [0, -0.9, 0.5 + s[2] / 2] };
const NEW_SIZE = { ring: [1, 0.2, 1], star: [0.6, 0.6, 0.15], heart: [0.6, 0.6, 0.15], bolt: [0.6, 0.6, 0.15], dome: [0.8, 0.4, 0.8] };

const freshDraft = group => ({
  name: '', desc: '', price: '', featured: false, disabled: false, group, parts: [], model: null,
  head: { shape: 'round', s: [1.25, 1.25, 1.25], fill: 'skin', c: '#c4c9d0', fade: ['#2b2d31', '#c4c9d0', 0.3, 0.7], face: 'theirs' },
  art: null, fill: 'color', c: '#3e63dd', len: 1, sheet: null, move: { len: 1, loop: group !== 'jump', keys: [] },
});
function draftOf(it) {   // an item from the database, opened up for editing
  const d = freshDraft(it.group), k = kindOf(it.group), h = it.head;
  Object.assign(d, { name: it.name, desc: it.desc, price: it.price, featured: !!it.featured, disabled: !!it.disabled, parts: it.parts || [], model: it.model || null });
  if (h) d.head = { shape: h.shape, s: h.s, fill: h.fade ? 'fade' : h.c ? 'color' : 'skin', c: h.c || d.head.c, fade: h.fade || d.head.fade, face: h.face !== 'own' ? 'theirs' : it.tex ? 'pic' : 'none' };
  if (it.tex) { if (k === 'cloth') { d.fill = 'pic'; d.sheet = { src: it.tex }; } else d.art = { src: it.tex, k: 1, x: 0, y: 0 }; }
  if (it.c) d.c = it.c; if (it.len != null) d.len = it.len; if (it.move) d.move = it.move;
  return copy(d);
}
// The item a draft makes. tex: the address of its picture, if it has one.
function dataOf(d, tex = '') {
  const k = kindOf(d.group), h = d.head, o = { name: d.name.trim(), desc: d.desc.replace(/\s+/g, ' ').trim(), price: +d.price || 0, group: d.group };
  if (d.featured) o.featured = true; if (d.disabled) o.disabled = true;
  if ((k === 'parts' || k === 'head') && d.parts.length) o.parts = d.parts;
  if ((k === 'parts' || k === 'head') && d.model) o.model = d.model;
  if (k === 'head') o.head = { shape: h.shape, s: h.s, face: h.face === 'theirs' ? '' : 'own', ...(h.fill === 'color' ? { c: h.c } : h.fill === 'fade' ? { fade: h.fade } : {}) };
  if (k === 'cloth' && d.fill === 'color') { o.c = d.c; o.len = d.len; }
  if (k === 'move') o.move = d.move;
  if (tex) o.tex = tex;
  return o;
}
const usesArt = d => kindOf(d.group) === 'pic' || (d.group === 'head' && d.head.face === 'pic');

// ---------------- pictures ----------------
const ART = 512, BLANK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const images = new Map();
function image(src) {
  if (!images.has(src)) images.set(src, new Promise((ok, no) => { const i = new Image(); if (!src.startsWith('blob:')) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { images.delete(src); no(new Error('picture')); }; i.src = src; }));
  return images.get(src);
}
const sizeOf = i => [i.naturalWidth || ART, i.naturalHeight || ART];
function drawArt(c, img, a) {   // a face or a T-shirt: the picture as it is, on a square
  const g = c.getContext('2d'), [w, h] = sizeOf(img), k = ART / Math.max(w, h) * a.k; g.clearRect(0, 0, ART, ART); g.imageSmoothingQuality = 'high';
  g.drawImage(img, (ART - w * k + a.x * ART) / 2, (ART - h * k - a.y * ART) / 2, w * k, h * k);
}
const blobOf = (c, q) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('picture'))), 'image/webp', q));
async function fileOf(c, name) {   // sharp when that stays small (drawings), a little softer when it doesn't (photos)
  let b = await blobOf(c, 1); if (b.size > 160000) { const soft = await blobOf(c, 0.92); if (soft.size < b.size) b = soft; }
  return new File([b], `${name}.${b.type === 'image/webp' ? 'webp' : 'png'}`, { type: b.type });
}
// The clothes template with every side labelled, to draw on. Left and right are the avatar's own.
function drawTemplate(group) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), pants = group === 'pants', limb = pants ? 'leg' : 'arm'; c.width = TEMPLATE.w; c.height = TEMPLATE.h;
  const names = { torso: ['Left', 'Right', 'Top', 'Bottom', 'Front', 'Back'], right: ['Inside', 'Outside', 'Top', 'Bottom', 'Front', 'Back'], left: ['Outside', 'Inside', 'Top', 'Bottom', 'Front', 'Back'] }, tint = { torso: '#8fb8f0', right: '#f2b88a', left: '#9fd6a4' }, title = { torso: 'Torso', right: `Right ${limb}`, left: `Left ${limb}` };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [part, sides] of Object.entries(TEMPLATE.wrap)) sides.forEach(([x0, y0, x1, y1], i) => {
    const w = x1 - x0, h = y1 - y0, x = x0 + w / 2, y = y0 + h / 2; g.fillStyle = tint[part]; g.globalAlpha = [0.72, 0.72, 0.5, 0.5, 1, 0.86][i]; g.fillRect(x0, y0, w, h); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1); g.fillStyle = '#16181c'; g.font = '700 13px sans-serif'; g.fillText(names[part][i], x, i > 3 ? y - 8 : y);
    if (i > 3) { g.font = '500 11px sans-serif'; g.fillText(title[part], x, y + 9); }
  });
  return c;
}

// ---------------- the animations that come with Frixion, as keys to start from: [name, seconds (so that keys fall on whole hundredths), keys, how fast it goes around] ----------------
const START = { idle: ['Idle', 3.32, 4, 1.9], walk: ['Walk', 0.88, 4, 1], run: ['Run', 0.44, 4, 1], jump: ['Jump', 0.5, 1, 1], fall: ['Fall', 0.5, 1, 1], climb: ['Climb', 0.56, 4, 11], swim: ['Swim', 1.2, 8, 0], dance: ['Dance', 1.44, 8, 4.5], wave: ['Wave', 0.64, 4, 10] };
const trim = p => { const o = {}; for (const j of JOINTS) if (p[j].some(v => Math.abs(v) > 1e-3)) o[j] = p[j].map((v, i) => rnd(v, j === 'root' && i > 2 ? 3 : 1)); return o; };
function swimming(u) {   // flat in the water, one stroke of each arm and two kicks (f6.js swims in code)
  const w = u * 360, kick = Math.sin(2 * w * R) * 22; return { root: [70, Math.sin(w * R) * 9, 0, 0, 0.49, 0.38], head: [-50, 0, 0], armR: [w, 0, -7], armL: [180 + w, 0, 7], legR: [kick, 0, 0], legL: [-kick, 0, 0] };
}
function standardMove(k) {
  const [, len, n, speed] = START[k], swim = k === 'swim', keys = [];
  for (let i = 0; i < n + (swim ? 1 : 0); i++) { const a = i / n * Math.PI * 2; keys.push({ t: rnd(len * i / n, 2), pose: trim(swim ? swimming(i / n) : STANDARD[k]({ walk: a, clock: a / speed, speed: 28 }, emptyPose())) }); }
  return { len, loop: k !== 'jump', keys };
}
// the same pose for the other side of the body
const flipPose = p => { const m = (a = [0, 0, 0]) => [a[0], -a[1], -a[2]], f = fullPose(p); return trim({ root: [...m(f.root), -f.root[3], f.root[4], f.root[5]], head: m(f.head), armL: m(f.armR), armR: m(f.armL), legL: m(f.legR), legR: m(f.legL) }); };

// ---------------- the 3D view ----------------
// The body, what is being made, a camera that goes anywhere around it, and handles to move, turn and size things with
// (three's own TransformControls can't be loaded here). It only draws when something changed.
// on: { sync(): put the draft in the scene, tick(dt): true while something plays, rig(): what the handles hold, or null,
//       boxes(): outlines, begin(handle): what a drag of it does, grab(x, y): the same for a thing itself, over(x, y): is
//       there one, done(): a drag is over, click(x, y, e), hover(x, y), tip(text) }
const COLORS = ['#f2545b', '#4cb868', '#4f8dff'], LIT = '#ffd23f', FOV = 28;
function createView(cv, on, calm, ink) {
  const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 90), f6 = createF6({ shirt: '#4a78b5' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; lightUp(scene, 1024); scene.add(f6.body);
  let wide = 1, high = 1, raf = 0, last = 0, stale = true, dead = false, born = calm() ? 9 : 0, roll = 0;

  // the floor: squares of one stud that fade out. They run backwards under a walk, so you can see if the feet slide.
  const drawn = (w, paint) => { const c = document.createElement('canvas'); c.width = c.height = w; paint(c.getContext('2d'), w); return new THREE.CanvasTexture(c); };
  const tiles = drawn(128, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(0, 0, w, w); }), fade = drawn(128, (g, w) => { const f = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, '#999'); f.addColorStop(0.35, '#888'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, 0, w, w); });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(12, 12); tiles.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: '#8b9099', map: tiles, alphaMap: fade, transparent: true, depthWrite: false })), shade = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ opacity: 0.24, depthWrite: false }));
  for (const m of [floor, shade]) { m.rotation.x = -Math.PI / 2; scene.add(m); } shade.receiveShadow = true;

  // ---- camera ----
  const eye = { yaw: 0.5, pitch: 0.12, dist: 14, x: 0, y: 2.7, z: 0 }, want = { ...eye }, dir = V();
  const far = d => d * Math.max(1, 0.82 / (wide / high));   // (a tall, narrow view stands further back)
  function place() {
    const c = Math.cos(eye.pitch), d = far(eye.dist); cam.position.set(eye.x + Math.sin(eye.yaw) * c * d, eye.y + Math.sin(eye.pitch) * d, eye.z + Math.cos(eye.yaw) * c * d);
    cam.lookAt(eye.x, eye.y, eye.z); cam.updateMatrixWorld(); cam.getWorldDirection(dir);
  }
  function look(o, now) { if (o.yaw !== undefined) o.yaw = eye.yaw + near(o.yaw - eye.yaw); Object.assign(want, o); if (now || calm()) Object.assign(eye, want); kick(); }
  const ray = new THREE.Raycaster(), aim = (x, y) => { ray.setFromCamera({ x: x / wide * 2 - 1, y: 1 - y / high * 2 }, cam); return ray.ray; };
  const flat = v => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * wide, (1 - p.y) / 2 * high]; };   // where a point is on the canvas
  const unit = v => Math.max(0.1, v.clone().sub(cam.position).dot(dir)) * 2 * Math.tan(FOV / 2 * R) / high;       // how big one pixel is over there
  const onPlane = (x, y, normal, at) => aim(x, y).intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, at), V());
  const along = (at, u, x, y) => { const r = aim(x, y), w = at.clone().sub(r.origin), b = u.dot(r.direction), n = 1 - b * b; return n < 1e-4 ? 0 : (b * w.dot(r.direction) - w.dot(u)) / n; };   // how far along a line the pointer is
  const cast = (x, y, list) => { aim(x, y); return ray.intersectObjects(list, true).find(h => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; }) || null; };

  // ---- handles ----
  const hand = new THREE.Group(), HANDLES = [], grow = () => Math.min(matchMedia('(pointer: coarse)').matches ? 1.2 : 1, Math.max(0.6, high / 250)); scene.add(hand);   // (bigger for a finger, smaller in a low view)
  const G = { rod: new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), tip: new THREE.ConeGeometry(1, 1, 18).translate(0, 0.5, 0), cube: new THREE.BoxGeometry(1, 1, 1), half: new THREE.TorusGeometry(1, 0.024, 8, 48, Math.PI), whole: new THREE.TorusGeometry(1, 0.014, 6, 64) };
  const handle = (o, color, shapes) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), bits = shapes.map(s => { const x = new THREE.Mesh(G[s], s === 'whole' ? Object.assign(m.clone(), { opacity: 0.28 }) : m); x.renderOrder = s === 'whole' ? 60 : 61; x.frustumCulled = false; hand.add(x); return x; }); HANDLES.push({ ...o, color, m, bits }); };
  COLORS.forEach((c, i) => { handle({ kind: 'move', axis: i }, c, ['rod', 'tip']); handle({ kind: 'turn', axis: i }, c, ['half', 'whole']); for (const sign of [1, -1]) handle({ kind: 'size', axis: i, sign }, c, ['cube', 'rod']); });
  handle({ kind: 'size', axis: -1 }, ink, ['cube']);
  let hot = null, held = null;
  const upTo = u => new THREE.Quaternion().setFromUnitVectors(AX[1], u);
  function layout() {   // the same size on the screen however far away they are
    const r = on.rig(); for (const h of HANDLES) { const s = !!r && h.kind === r.tool && !(held && held !== h); for (const b of h.bits) b.visible = s; h.m.color.set(h === (held || hot) ? LIT : h.color); } if (!r) return;
    const px = unit(r.at) * grow(), to = cam.position.clone().sub(r.at).normalize();
    for (const h of HANDLES) {
      if (h.kind !== r.tool) continue; const [a, b] = h.bits, u = h.axis < 0 ? null : r.axes[h.axis];
      if (h.kind === 'move') { const q = upTo(u); a.position.copy(r.at).addScaledVector(u, 12 * px); a.quaternion.copy(q); a.scale.set(1.6 * px, 56 * px, 1.6 * px); b.position.copy(r.at).addScaledVector(u, 66 * px); b.quaternion.copy(q); b.scale.set(6.5 * px, 20 * px, 6.5 * px); }
      else if (h.kind === 'turn') {   // the half on this side strong, the one behind faint
        const y = to.clone().addScaledVector(u, -to.dot(u)); if (y.lengthSq() < 1e-6) y.copy(Math.abs(u.y) < 0.9 ? AX[1] : AX[0]).addScaledVector(u, -u.dot(y)); y.normalize();
        const m = new THREE.Matrix4().makeBasis(y.clone().cross(u), y, u); for (const x of [a, b]) { x.position.copy(r.at); x.quaternion.setFromRotationMatrix(m); x.scale.setScalar(74 * px); } b.material.opacity = Math.abs(to.dot(u)) > 0.94 ? 0.9 : 0.28;
      } else if (u) {
        const v = u.clone().multiplyScalar(h.sign), edge = r.half[h.axis]; a.position.copy(r.at).addScaledVector(v, edge + 16 * px); a.quaternion.copy(r.q); a.scale.setScalar(10 * px);
        b.position.copy(r.at).addScaledVector(v, edge); b.quaternion.copy(upTo(v)); b.scale.set(px, 12 * px, px);
      } else { a.position.copy(r.at); a.quaternion.copy(r.q); a.scale.setScalar(12 * px); }
    }
  }
  function lines(h, r) {   // a handle as short lines, to see which one the pointer is on
    const px = unit(r.at) * grow(), u = h.axis < 0 ? null : r.axes[h.axis];
    if (h.kind === 'move') { const a = r.at.clone().addScaledVector(u, 14 * px), b = r.at.clone().addScaledVector(u, 88 * px), p = flat(a), q = flat(b); return Math.hypot(p[0] - q[0], p[1] - q[1]) < 12 ? [] : [[a, b]]; }
    if (h.kind === 'size') { const p = u ? r.at.clone().addScaledVector(u, h.sign * (r.half[h.axis] + 16 * px)) : r.at.clone(); return [[p, p]]; }
    const to = cam.position.clone().sub(r.at).normalize(), all = Math.abs(to.dot(u)) > 0.94, e = V(Math.abs(u.x) < 0.9 ? 1 : 0, Math.abs(u.x) < 0.9 ? 0 : 1, 0).cross(u).normalize(), f = u.clone().cross(e), at = i => r.at.clone().addScaledVector(e, Math.cos(i / 24 * Math.PI) * 74 * px).addScaledVector(f, Math.sin(i / 24 * Math.PI) * 74 * px), out = [];
    for (let i = 0; i < 48; i++) { const a = at(i), b = at(i + 1); if (all || a.clone().sub(r.at).dot(to) > -4 * px) out.push([a, b]); } return out;
  }
  const away = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0; return Math.hypot(x - ax - dx * k, y - ay - dy * k); };
  function pick(x, y, reach) {
    const r = on.rig(); if (!r) return null; let best = null, d = reach;
    for (const h of HANDLES) if (h.kind === r.tool) for (const [a, b] of lines(h, r)) { const n = away(x, y, flat(a), flat(b)) - (h.axis < 0 ? 2 : 0); if (n < d) { d = n; best = { h, r, on: a.clone().lerp(b, 0.5) }; } }
    return best;
  }
  function pull({ h, r, on: spot }, x0, y0) {   // from the pointer to studs, degrees or times as big
    const go = on.begin(h, r), u = h.axis < 0 ? null : r.axes[h.axis].clone(); let by;
    if (h.kind === 'turn') {
      const e = spot.sub(r.at), size = e.length(), f = u.clone().cross(e.normalize());
      if (Math.abs(u.dot(dir)) > 0.3) { const angle = (x, y) => { const p = onPlane(x, y, u, r.at); if (!p) return null; p.sub(r.at); return Math.atan2(p.dot(f), p.dot(e)); }; let was = angle(x0, y0) || 0, sum = 0; by = (x, y) => { const a = angle(x, y); if (a !== null) { sum += near(a - was); was = a; } return sum / R; }; }
      else { const a = flat(r.at.clone().addScaledVector(e, size)), b = flat(r.at.clone().addScaledVector(e, size * Math.cos(0.05)).addScaledVector(f, size * Math.sin(0.05))), tx = (b[0] - a[0]) / 0.05, ty = (b[1] - a[1]) / 0.05, l = Math.max(400, tx * tx + ty * ty); by = (x, y) => ((x - x0) * tx + (y - y0) * ty) / l / R; }   // (a ring seen from the side)
    } else if (!u) by = (x, y) => Math.exp((x - x0 - y + y0) / 140);
    else { const s = h.sign || 1, t0 = along(r.at, u, x0, y0); by = (x, y) => (along(r.at, u, x, y) - t0) * s; }
    held = h; return { move: (x, y, e) => go(by(x, y), e), end: () => { held = null; } };
  }

  // ---- outlines around what is picked: twelve thin bars each, always as thin on the screen ----
  const bars = new THREE.InstancedMesh(G.cube, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), 12 * (MAX_PARTS + 2)), BM = new THREE.Matrix4(), BC = new THREE.Color(); bars.frustumCulled = false; bars.renderOrder = 50; bars.count = 0; scene.add(bars);
  function outline() {
    let n = 0; for (const b of on.boxes()) {
      const w = unit(b.at) * 1.7; BC.set(b.color);
      for (let i = 0; i < 3; i++) for (const s of [1, -1]) for (const t of [1, -1]) { const p = V(), q = V(w, w, w), j = (i + 1) % 3, k = (i + 2) % 3; p.setComponent(j, s * b.half[j]); p.setComponent(k, t * b.half[k]); q.setComponent(i, b.half[i] * 2 + w); bars.setMatrixAt(n, BM.compose(p.applyQuaternion(b.q).add(b.at), b.q, q)); bars.setColorAt(n++, BC); }
    }
    bars.count = n; bars.instanceMatrix.needsUpdate = true; if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  }

  // ---- drawing ----
  const kick = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pop = k => (k >= 1 ? 1 : Math.max(1e-3, 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2));
  function frame(now) {
    raf = 0; if (dead) return; const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; let more = false;
    for (const k in want) { const d = want[k] - eye[k]; if (Math.abs(d) > 1e-4) { eye[k] += calm() ? d : d * Math.min(1, dt * 14); more = true; } else eye[k] = want[k]; }
    place(); if (stale) { stale = false; on.sync(); } if (on.tick(dt)) more = true;
    if (born < 1.2) { born += dt; more = true; [f6.joints.legR, f6.joints.legL, f6.torso, f6.joints.armR, f6.joints.armL, f6.head].forEach((o, i) => o.scale.setScalar(pop((born - i * 0.09) / 0.4))); }   // (it puts itself together)
    if (roll) { tiles.offset.y -= roll * dt; more = true; }
    f6.body.updateMatrixWorld(true); layout(); outline(); gl.render(scene, cam); if (more) raf = requestAnimationFrame(frame);
  }
  const box = new ResizeObserver(() => {
    const w = cv.parentElement.clientWidth, h = cv.parentElement.clientHeight; if (!w || !h) return; wide = w; high = h;
    gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); place(); cancelAnimationFrame(raf); raf = 0; last = performance.now(); frame(last);   // (drawn at once: a resized canvas is empty)
  });
  box.observe(cv.parentElement);

  // ---- mouse and touch: a handle, what is picked, or else the camera ----
  const pts = new Map(), spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let act = null;
  const shove = (dx, dy) => { const k = unit(V(eye.x, eye.y, eye.z)), side = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion), p = V(want.x, want.y, want.z).addScaledVector(side, -dx * k).addScaledVector(up, dy * k); look({ x: clamp(p.x, -8, 8), y: clamp(p.y, -3, 12), z: clamp(p.z, -8, 8) }, true); };
  const zoom = k => look({ dist: clamp(want.dist * k, 1.6, 34) });
  const orbit = pan => { let px, py; return { camera: true, start(x, y) { px = x; py = y; }, move(x, y) { if (pan) shove(x - px, y - py); else look({ yaw: want.yaw - (x - px) * 0.0085, pitch: clamp(want.pitch + (y - py) * 0.0085, -1.35, 1.5) }, true); px = x; py = y; } }; };
  const pinch = () => { const two = () => { const [a, b] = [...pts.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }; let was = two(); return { camera: true, moved: true, move() { if (pts.size < 2) return; const now = two(); look({ dist: clamp(want.dist * was[0] / Math.max(1, now[0]), 1.6, 34) }, true); shove(now[1] - was[1], now[2] - was[2]); was = now; } }; };
  const stop = e => { const a = act; act = null; on.tip(''); if (!a) return; if (a.end) a.end(); if (!a.moved) { if (e && e.button < 1) on.click(...a.from, e); } else if (!a.camera) on.done(); hot = null; kick(); };
  cv.addEventListener('pointerdown', e => {
    if (e.button > 2) return; const [x, y] = spot(e), finger = e.pointerType !== 'mouse'; try { cv.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, [x, y]);
    if (pts.size === 2) { stop(); act = pinch(); return; } if (pts.size > 2) return;
    let a = null; if (!e.button) { const h = pick(x, y, finger ? (on.over(x, y) ? 12 : 24) : 10); a = h ? pull(h, x, y) : on.grab(x, y); }   // (a finger on the thing itself means the thing)
    act = a || orbit(e.button > 0 || e.shiftKey); act.from = [x, y]; act.loose = finger ? 7 : 3; if (act.start) act.start(x, y); cv.classList.add('is-held'); kick();
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = spot(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [x, y]);
    if (!act) { if (e.pointerType !== 'mouse') return; const h = pick(x, y, 10), was = hot; hot = h ? h.h : null; const over = on.hover(x, y, !!h); cv.style.cursor = h ? 'pointer' : over || ''; if (hot !== was) kick(); return; }
    if (!act.moved) { if (Math.hypot(x - act.from[0], y - act.from[1]) < act.loose) return; act.moved = true; if (act.camera && act.start) act.start(x, y); }
    act.move(x, y, e); kick();
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { pts.delete(e.pointerId); if (pts.size) { if (act && act.camera) { act = orbit(false); act.moved = true; act.start(...[...pts.values()][0]); } return; } cv.classList.remove('is-held'); if (act) stop(e); });
  cv.addEventListener('pointerleave', () => { if (!act) { hot = null; on.hover(-1, -1); kick(); } });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -240, 240) * (e.deltaMode ? 0.04 : 0.0014))); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  return {
    f6, scene, kick, look, cast, flat, unit, onPlane, eye, dir, redraw() { stale = true; kick(); }, set roll(v) { roll = v; kick(); }, get busy() { return !!act && !act.camera; },
    dispose() { dead = true; cancelAnimationFrame(raf); box.disconnect(); f6.dispose(); freeShared(); gl.dispose(); gl.forceContextLoss(); },
  };
}

// ---------------- opening it ----------------
let opening = false, clip = null;   // clip: a copied pose or copied parts, kept for the next item too
function css() {
  return new Promise((ok, no) => {
    if ($('avm-css')) { ok(); return; }
    const l = document.createElement('link'); l.id = 'avm-css'; l.rel = 'stylesheet'; l.href = new URL('./maker.css', import.meta.url).href + new URL(import.meta.url).search;
    l.onload = ok; l.onerror = () => { l.remove(); no(new Error('maker.css did not load')); }; document.head.append(l);
  });
}
export async function openMaker({ id = '', group = '' } = {}) {
  if (opening || $('avatar-maker')) return;
  if (!isAdmin && !isOwner) { toast('Only staff can make avatar items.', 'error'); return; }
  opening = true;
  try { const item = id ? await fetchItem(id) : null; if (!id || item) { await css(); start(item, GROUPS[group] ? group : 'hat'); } }
  catch (e) { console.error(e); toast(e.message === 'no 3d' ? 'This browser has 3D graphics switched off, so items can\'t be made here.' : 'The item maker could not open. Check your connection and try again.', 'error'); }
  finally { opening = false; }
}
// One of the staff's items, or null with the reason shown. The same people can change it as the rest of the Shop.
async function fetchItem(id) {
  const snap = await db.collection('shopAvatar').doc(id).get(), item = snap.exists ? cleanItem(id, snap.data()) : null;
  if (!item) { toast('This item isn\'t there any more.', 'error'); return null; }
  const by = item.createdBy; if (!by || by === myUid) return item;
  const theirs = platformRank(await getProfile(by)), ownersOwn = platformRank(myProfile) === 2 && theirs === 3;
  if (ownersOwn) { const now = await db.collection('users').doc(by).get().catch(() => null); if (now && now.exists) { profileCache[by] = now.data(); profileFetchedAt[by] = Date.now(); } }   // (an Owner can turn Co-Owner editing off at any time)
  if (canEditShopItem(item)) return item;
  toast(ownersOwn ? `${shopCreatorName(by)} turned off Co-Owner editing for their shop items.` : `${shopCreatorName(by)} made this, so only their rank or higher can change it.`, 'error'); return null;
}

const ico = (act, label, icon, more = '') => `<button type="button" class="avm-ico" data-do="${act}" title="${label}" aria-label="${label}"${more}>${icon}</button>`;
const SHELL = `<div class="modal-box" tabindex="-1">
  <header class="avm-top"><h2 id="avm-title"></h2><div class="avm-btns">${ico('undo', 'Undo (Ctrl+Z)', ICON.undo)}${ico('redo', 'Redo (Ctrl+Y)', ICON.redo)}${ico('close', 'Close', '✕')}</div></header>
  <div class="avm-mid">
    <section class="avm-pane avm-info"></section>
    <section class="avm-view"><canvas aria-label="3D view"></canvas><div class="avm-bar avm-tools"></div><div class="avm-bar avm-looks">${ico('view', 'View', ICON.view)}</div><div class="avm-tip hidden"></div></section>
    <section class="avm-time"><div class="avm-time-bar"><div class="avm-btns">${ico('back', 'The key before', ICON.back)}${ico('play', 'Play (Space)', ICON.play)}${ico('next', 'The next key', ICON.next)}</div><span class="avm-clock"><span></span><span></span></span>
      <div class="avm-btns">${ico('kflip', 'Flip the pose to the other side', ICON.mirror)}${ico('kcopy', 'Copy this pose (Ctrl+C)', ICON.copy)}${ico('kpaste', 'Paste the pose here (Ctrl+V)', ICON.paste)}${ico('ktrash', 'Delete this key (Del)', ICON.trash)}<button type="button" class="avm-btn" data-do="key" title="Add a key here" aria-label="Add a key here">${ICON.add}<span>Key</span></button></div></div>
      <div class="avm-lane"><canvas></canvas><div class="avm-keys"></div><i class="avm-now"></i></div></section>
    <nav class="avm-tabs"><button type="button" class="pt-tab" data-do="tab" data-tab="make"></button><button type="button" class="pt-tab" data-do="tab" data-tab="info">Details</button></nav>
    <section class="avm-pane avm-side"></section>
  </div>
  <footer class="avm-foot"></footer>
  <input type="file" class="hidden" data-file="model" accept=".glb,model/gltf-binary"><input type="file" class="hidden" data-file="picture" accept="image/*">
</div>`;
const BONE = { root: 'Whole body', head: 'Head', armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg' };
const BENDS = { root: ['Lean', 'Turn', 'Tilt'], head: ['Nod', 'Turn', 'Tilt'], limb: ['Forward and back', 'Twist', 'Sideways'] };
const small = new Map();   // little pictures of the shapes and heads to pick from

function start(item, group) {
  const el = document.createElement('div'), q = s => el.querySelector(s); el.id = 'avatar-maker'; el.className = 'modal-overlay hidden'; el.innerHTML = SHELL;
  for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'avm-title']]) el.setAttribute(k, v);
  $('confirm-modal').parentNode.append(el);   // (the last one: the Android app's Back button takes the last window in the page)
  const box = q('.modal-box'), info = q('.avm-info'), side = q('.avm-side'), lane = q('.avm-lane'), keys = q('.avm-keys'), tipEl = q('.avm-tip');
  const theme = (name, d) => { const v = getComputedStyle(document.body).getPropertyValue(name).trim(); return /^(#|rgb)/.test(v) ? v : d; }, color = theme('--accent', '#5865f2'), ink = theme('--text-normal', '#dbdee1');

  // D: the draft. sel: the picked parts (the 3D file counts as the last one). T: where the timeline is.
  let D = item ? draftOf(item) : freshDraft(group), sel = [], tool = 'move', snap = true, adding = false, bodyOn = true, over = -1, joint = 'armL', T = 0, playing = false, stretch = false, saving = false, gone = false, note = '';
  const hist = [JSON.stringify(D)], first = hist[0]; let at = 0;
  const about = new Map(), files = new Map(), sent = new Map(), baked = new Map();   // facts about 3D files, files picked here, where they went, finished pictures
  const kind = () => kindOf(D.group), hasParts = () => ['parts', 'head'].includes(kind()), things = () => (D.model ? [...D.parts, D.model] : D.parts), picked = () => { const t = things(); return sel.map(i => t[i]).filter(Boolean); };
  const snaps = e => snap !== !!(e && e.shiftKey);   // (Shift: the other way around for a moment)
  const same = json => (item ? json : json.replace(/"group":"\w+"/, '')), dirty = () => same(JSON.stringify(D)) !== same(first);

  // ---- what an item is made of, in the scene ----
  let worn = '', drawnArt = '', modelBit = null, view = null; const holder = new THREE.Group(), bits = [];
  const artCanvas = document.createElement('canvas'), artTex = new THREE.CanvasTexture(artCanvas); artCanvas.width = artCanvas.height = ART; artTex.colorSpace = THREE.SRGBColorSpace; artTex.anisotropy = 4;
  const dropBit = b => { holder.remove(b.g); b.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); };
  function sync() {
    const f6 = view.f6, k = kind(), map = new Map(), wear = [], put = o => { const id = 'x' + wear.length; map.set(id, { id, ...o }); wear.push(id); };
    // heads, faces and clothes are worn; shapes are drawn one by one, so that each can be picked up
    if (k === 'head') { const h = dataOf(D).head; put({ group: 'head', head: { ...h, face: D.head.face === 'none' ? 'own' : '' } }); if (usesArt(D) && D.art) put({ group: 'face', tex: BLANK }); }
    else if (k === 'pic' && D.art) put({ group: D.group, tex: BLANK });
    else if (k === 'cloth') { if (D.fill === 'color') put({ group: D.group, c: D.c, len: D.len }); else if (D.sheet) put({ group: D.group, tex: D.sheet.src }); }
    const now = JSON.stringify([...map.values()]) + bodyOn;
    if (now !== worn) {
      worn = now; f6.setLook({ wear }, map); f6.ready().then(() => view.kick());
      if (usesArt(D) && D.art) { const m = D.group === 'tshirt' ? f6.cloth[0] : f6.head.children.find(o => o.isMesh && o !== f6.skull); if (m) m.material.map = artTex; }   // (redrawn in place while you size it)
      f6.body.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p === holder || (k === 'head' && p === f6.head)) return; o.visible = bodyOn; });
    }
    if (usesArt(D) && D.art && JSON.stringify(D.art) !== drawnArt) { const a = D.art; drawnArt = JSON.stringify(a); image(a.src).then(i => { if (JSON.stringify(D.art) !== JSON.stringify(a)) return; drawArt(artCanvas, i, a); artTex.needsUpdate = true; const p = q('.avm-art canvas'); if (p) p.getContext('2d').clearRect(0, 0, ART, ART), p.getContext('2d').drawImage(artCanvas, 0, 0); view.kick(); }).catch(() => {}); }
    parts(); if (k !== 'move') f6.hold(emptyPose()); else if (!playing) f6.hold(poseAt(T));
  }
  const ZERO = { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] };
  function parts() {
    const to = onHead(D.group) ? view.f6.head : view.f6.torso; if (holder.parent !== to) to.add(holder); holder.visible = hasParts(); if (!holder.visible) return;
    D.parts.forEach((p, i) => {
      const key = p.k + p.c + p.m; let b = bits[i];
      if (!b || b.key !== key) { const born = b ? 1 : fresh; if (b) dropBit(b); b = bits[i] = { key, born, g: buildParts([{ ...p, ...ZERO }]) }; b.g.matrixAutoUpdate = false; holder.add(b.g); }
      b.g.userData.i = i; b.g.matrix.copy(partMatrix(p)); if (b.born < 1) { const k = b.born, s = Math.max(1e-3, 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2); b.g.matrix.scale(V(s, s, s)); }
    });
    while (bits.length > D.parts.length) dropBit(bits.pop()); fresh = 1;
    const m = D.model; if (modelBit && (!m || modelBit.url !== m.url)) { holder.remove(modelBit.g); modelBit = null; }
    if (m && !modelBit) { const mine = modelBit = { url: m.url, g: new THREE.Group() }; mine.g.matrixAutoUpdate = false; holder.add(mine.g); model(m.url).then(x => { if (modelBit !== mine || gone) return; if (!about.has(m.url)) about.set(m.url, factsOf(x)); mine.g.add(x.group.clone()); view.redraw(); fill(); }).catch(() => { toast('The 3D file of this item could not load.', 'error'); }); }
    if (m) { modelBit.g.userData.i = D.parts.length; modelBit.g.matrix.compose(V(...m.p), quat(m.r), V(m.s, m.s, m.s)); }
  }
  let fresh = 1;   // 0: what is new pops in (a part you just added)
  const factsOf = (x, name = '3D model') => { const b = new THREE.Box3().setFromObject(x.group); return { size: x.size.map(v => Math.max(1e-4, v)), mid: b.getCenter(V()).toArray(), name }; };
  const facts = o => about.get(o.url) || { size: [1, 1, 1], mid: [0, 0, 0], name: '3D model' };
  const offset = o => V(...facts(o).mid).multiplyScalar(o.s).applyQuaternion(quat(o.r));   // from a file's own zero to its middle
  const middle = o => (o.url ? V(...o.p).add(offset(o)) : V(...o.p)), halves = o => (o.url ? facts(o).size.map(v => Math.max(0.01, v * o.s / 2)) : o.s.map(v => v / 2));
  function shape(o, { c, q: turn, s }) {   // a new middle, turn or size, inside what an item can hold
    const to = c ? c.clone() : middle(o); if (s !== undefined) o.s = o.url ? clamp(rnd(s, 4), 0.001, 100) : s.map(v => clamp(rnd(v), 0.02, 8)); if (turn) o.r = angles(turn, o.r);
    o.p = (o.url ? to.sub(offset(o)) : to).toArray().map(v => clamp(rnd(v), -8, 8));
  }
  function around(list) {   // the box around one part (turned like it) or around several
    if (!list.length) return null; const base = holder.getWorldPosition(V());
    if (list.length === 1) return { at: middle(list[0]).add(base), q: quat(list[0].r), half: halves(list[0]) };
    const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
    for (const o of list) { const c = middle(o), t = quat(o.r), h = halves(o); for (let i = 0; i < 8; i++) { const p = V(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(t).add(c); lo.min(p); hi.max(p); } }
    return { at: lo.clone().add(hi).multiplyScalar(0.5).add(base), q: new THREE.Quaternion(), half: hi.sub(lo).multiplyScalar(0.5).toArray() };
  }

  function shift(d) {   // moves what is picked, all of it as far as the first one that reaches the edge
    const list = picked(), all = list.map(middle); for (let i = 0; i < 3; i++) { const v = all.map(c => c.getComponent(i)); d.setComponent(i, clamp(d.getComponent(i), -8 - Math.min(...v), 8 - Math.max(...v))); }
    list.forEach((o, i) => shape(o, { c: all[i].add(d) }));
  }

  // ---- dragging parts ----
  const num = v => String(rnd(v, 3)), spin = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, deg * R);
  function dragParts(h, r) {
    const list = picked(), one = list.length === 1 ? list[0] : null, mid = r.at.clone().sub(holder.getWorldPosition(V())), was = list.map(o => ({ c: middle(o), q: quat(o.r), s: o.url ? o.s : [...o.s] }));
    return (by, e) => {
      const on = snaps(e);
      if (h.kind === 'move') {   // (snapping: the middle goes on whole steps, half as big as the steps for sizes, so parts can sit right on each other)
        const d = by.isVector3 ? by.clone() : AX[h.axis].clone().multiplyScalar(by);
        for (let i = 0; i < 3; i++) { let v = d.getComponent(i); if (!v) continue; const m = mid.getComponent(i), all = was.map(w => w.c.getComponent(i)); if (on) v = step(m + v, 0.025) - m; d.setComponent(i, clamp(v, -8 - Math.min(...all), 8 - Math.max(...all))); }
        list.forEach((o, i) => shape(o, { c: was[i].c.clone().add(d) })); say(h.axis < 0 ? '' : `${'XYZ'[h.axis]} ${num(mid.getComponent(h.axis) + d.getComponent(h.axis))}`, e);
      } else if (h.kind === 'turn') {
        const deg = on ? step(by, 15) : rnd(by, 1), t = spin(AX[h.axis], deg);
        if (one) shape(one, { c: was[0].c, q: was[0].q.clone().multiply(t) }); else list.forEach((o, i) => shape(o, { c: was[i].c.clone().sub(mid).applyQuaternion(t).add(mid), q: t.clone().multiply(was[i].q) }));
        say(`${deg}°`, e);
      } else if (one && !one.url && h.axis >= 0) {   // one side, and the side across from it stays where it is
        const i = h.axis, s = [...was[0].s], n = clamp(on ? Math.max(0.05, step(s[i] + by, 0.05)) : rnd(s[i] + by), 0.02, 8), c = was[0].c.clone().addScaledVector(AX[i].clone().applyQuaternion(was[0].q), h.sign * (n - s[i]) / 2);
        s[i] = n; shape(one, { c, s }); say(num(n), e);
      } else {   // all of it at once
        const half = r.half, lo = Math.max(...was.map(w => (typeof w.s === 'number' ? 0.001 / w.s : 0.02 / Math.min(...w.s)))), hi = Math.min(...was.map(w => (typeof w.s === 'number' ? 100 / w.s : 8 / Math.max(...w.s)))), big = Math.max(...half) * 2;
        let k = h.axis < 0 ? by : (half[h.axis] + by) / half[h.axis]; if (on) k = Math.max(0.05, step(big * k, 0.05)) / big; k = clamp(k, lo, hi);
        list.forEach((o, i) => shape(o, { c: was[i].c.clone().sub(mid).multiplyScalar(k).add(mid), s: o.url ? was[i].s * k : was[i].s.map(v => v * k) })); say(`${Math.round(k * 100)}%`, e);
      }
      view.redraw(); fill();
    };
  }
  const thingAt = (x, y) => { const h = view.cast(x, y, [view.f6.body]); for (let o = h && h.object; o; o = o.parent) if (o.userData.i !== undefined) return { i: o.userData.i, p: h.point }; return { i: -1 }; };
  function grabPart(x, y) {   // what is picked can also be pulled along itself, in the plane you look at most
    if (tool !== 'move' || !sel.length) return null; const h = thingAt(x, y); if (!sel.includes(h.i)) return null;
    let k = 0; for (const j of [1, 2]) if (Math.abs(view.dir.getComponent(j)) > Math.abs(view.dir.getComponent(k))) k = j; const go = dragParts({ kind: 'move', axis: -1 }, around(picked()));
    return { move: (a, b, e) => { const p = view.onPlane(a, b, AX[k], h.p); if (p) go(p.sub(h.p), e); } };
  }

  // ---- posing the body ----
  const keyAt = t => D.move.keys.findIndex(k => Math.abs(k.t - t) < 0.0051), poseAt = t => { const i = keyAt(t); return i >= 0 ? fullPose(D.move.keys[i].pose) : D.move.keys.length ? sample(D.move, t) : emptyPose(); };
  let toldAt = 0;
  function setPose(p) {   // the pose is kept as a key at this moment
    const K = D.move.keys; let i = keyAt(T);
    if (i < 0) { if (K.length >= MAX_KEYS) { if (Date.now() - toldAt > 4000) { toldAt = Date.now(); toast(`An animation can have up to ${MAX_KEYS} keys.`, 'error'); } return false; } T = rnd(T, 2); K.push({ t: T, pose: {} }); K.sort((a, b) => a.t - b.t); i = keyAt(T); keys.classList.remove('in'); keys.insertBefore(keyButton(), keys.children[i] || null); }
    K[i].pose = trim(p); view.redraw(); time(); keyPanel(); fill(); return true;
  }
  const boneObject = j => (j === 'root' ? view.f6.torso : view.f6.joints[j]);
  function bone(j) { const o = boneObject(j); return { at: j === 'root' || j === 'head' ? o.getWorldPosition(V()) : o.localToWorld(V(0, -1, 0)), q: o.getWorldQuaternion(new THREE.Quaternion()), half: j === 'root' ? [1, 1, 0.5] : j === 'head' ? [0.625, 0.625, 0.625] : [0.5, 1, 0.5] }; }
  const boneAt = (x, y) => { const h = view.cast(x, y, [view.f6.body]); for (let o = h && h.object; o; o = o.parent) for (const j of JOINTS) if (boneObject(j) === o) return { j, p: h.point }; return { j: '' }; };
  function dragBone(h) {   // (every ring changes one of the three numbers and leaves the other two alone)
    const was = poseAt(T), j = joint, i = h.axis;
    return (by, e) => {
      const p = copy(was), on = snaps(e);
      if (h.kind === 'move') { p.root[3 + i] = clamp(on ? step(was.root[3 + i] + by, 0.05) : rnd(was.root[3 + i] + by), -8, 8); say(`${'XYZ'[i]} ${num(p.root[3 + i])}`, e); }
      else { p[j][i] = clamp(on ? step(was[j][i] + by, 5) : rnd(was[j][i] + by, 1), -1440, 1440); say(`${p[j][i]}°`, e); } setPose(p);
    };
  }
  function boneRig() {
    const r = poseAt(T)[joint], at = boneObject(joint).getWorldPosition(V()); if (joint === 'root' && tool === 'move') return { tool: 'move', at, axes: AX };
    const up = joint === 'root' ? new THREE.Quaternion() : view.f6.body.getWorldQuaternion(new THREE.Quaternion());
    return { tool: 'turn', at, axes: [AX[0].clone(), AX[1].clone().applyQuaternion(quat([r[0], 0, 0])), AX[2].clone().applyQuaternion(quat([r[0], r[1], 0]))].map(a => a.applyQuaternion(up)) };
  }
  // The forward and sideways turns that make a limb point along d. Its own twist stays.
  function pointing(d, [x0, y0, z0]) {
    const cy = Math.cos(y0 * R), sy = Math.sin(y0 * R), z1 = Math.abs(cy) < 0.05 ? z0 : Math.asin(clamp(d.x / cy, -1, 1)) / R, by = (v, o) => v + Math.round((o - v) / 360) * 360;
    return [z1, 180 - z1].map(z => [Math.hypot(d.y, d.z) < 0.12 ? x0 : by((Math.atan2(d.z, d.y) - Math.atan2(-sy * Math.sin(z * R), -Math.cos(z * R))) / R, x0), y0, by(z, z0)]).sort((a, b) => Math.abs(a[0] - x0) + Math.abs(a[2] - z0) - Math.abs(b[0] - x0) - Math.abs(b[2] - z0))[0];
  }
  function grabBone(x, y) {
    const { j, p: p0 } = boneAt(x, y); if (!j) return null; halt(); if (j !== joint) { joint = j; panel(); }
    const was = poseAt(T), r0 = was[j], normal = view.dir.clone(), put = (make, text) => (a, b, e) => { const on = snaps(e), p = copy(was); if (make(p, a, b, on) === false) return; setPose(p); say(text(p[j]), e); }, by = on => (v => (on ? step(v, 5) : rnd(v, 1)));
    if (j === 'root') return { move: put((p, a, b, on) => { const d = view.onPlane(a, b, normal, p0); if (!d) return false; d.sub(p0).toArray().forEach((v, i) => { p.root[3 + i] = clamp(on ? step(r0[3 + i] + v, 0.05) : rnd(r0[3 + i] + v), -8, 8); }); }, r => `X ${num(r[3])}  Y ${num(r[4])}  Z ${num(r[5])}`) };
    if (j === 'head') { const s = Math.cos(view.eye.yaw - was.root[1] * R) < 0 ? -1 : 1; return { move: put((p, a, b, on) => { p.head[1] = by(on)(r0[1] + (a - x) * 0.6); p.head[0] = by(on)(r0[0] + (b - y) * 0.6 * s); }, r => `${r[0]}°  ${r[1]}°`) }; }
    // an arm or a leg swings after the pointer: the spot on its middle line that you took hold of goes along
    const back = view.f6.body.getWorldQuaternion(new THREE.Quaternion()).invert(), axis = V(0, -1, 0).applyQuaternion(quat(r0)), far = clamp(p0.clone().sub(boneObject(j).getWorldPosition(V())).applyQuaternion(back).dot(axis), 0.8, 2);
    return { move: put((p, a, b, on) => { const d = view.onPlane(a, b, normal, p0); if (!d) return false; d.sub(p0).applyQuaternion(back).addScaledVector(axis, far); if (d.length() < 0.15) return false; p[j] = pointing(d.normalize(), r0).map(by(on)); }, r => `${r[0]}°  ${r[2]}°`) };
  }

  // ---- the timeline ----
  const PAD = 18, laneX = t => PAD + t / D.move.len * Math.max(1, lane.clientWidth - PAD * 2), laneT = x => clamp((x - PAD) / Math.max(1, lane.clientWidth - PAD * 2), 0, 1) * D.move.len, onGrid = (t, e) => clamp(snaps(e) ? step(t, 0.05) : rnd(t, 2), 0, D.move.len);
  function clock() { q('.avm-now').style.transform = `translateX(${laneX(T)}px)`; const [a, b] = q('.avm-clock').children; a.textContent = T.toFixed(2); b.textContent = ` / ${D.move.len.toFixed(2)} s`; }
  const keyButton = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'avm-key'; b.innerHTML = '<i></i>'; return b; };
  function time() {
    if (kind() !== 'move') return; const K = D.move.keys, now = playing ? -1 : keyAt(T);
    while (keys.children.length > K.length) keys.lastChild.remove(); while (keys.children.length < K.length) keys.append(keyButton());
    K.forEach((k, i) => { const b = keys.children[i]; b.dataset.i = i; b.style.cssText = `left:${laneX(k.t)}px;--n:${i}`; b.classList.toggle('on', i === now); b.classList.toggle('sudden', k.e === 1); b.setAttribute('aria-label', `Key at ${k.t.toFixed(2)} seconds`); });
    clock(); curves(); for (const [act, off] of [['kflip', now < 0], ['kcopy', now < 0], ['ktrash', now < 0], ['kpaste', !(clip && clip.pose)], ['back', !K.length], ['next', !K.length], ['play', !K.length]]) q(`.avm-time [data-do="${act}"]`).disabled = off; q('.avm-time [data-do="key"]').disabled = now >= 0;
  }
  function curves() {   // a ruler, and behind the keys how the picked part of the body moves: one line for each of its turns
    const c = lane.querySelector('canvas'), w = lane.clientWidth, h = lane.clientHeight, k = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'), len = D.move.len; if (!w) return; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const ink = getComputedStyle(lane).color, gap = [0.05, 0.1, 0.25, 0.5, 1, 2].find(s => s / len * (w - PAD * 2) > 46) || 5, fine = gap / 5; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.font = '11px ' + getComputedStyle(lane).fontFamily; g.textAlign = 'center'; g.fillStyle = g.strokeStyle = ink; g.lineWidth = 1;
    for (let i = 0; i * fine <= len + 1e-6; i++) { const x = Math.round(laneX(i * fine)) + 0.5, big = i % 5 === 0; g.globalAlpha = big ? 0.5 : 0.22; g.beginPath(); g.moveTo(x, 18); g.lineTo(x, big ? 25 : 22); g.stroke(); if (big) { g.globalAlpha = 0.85; g.fillText(String(rnd(i * fine, 2)), x, 12); } }
    if (!D.move.keys.length) return; const n = Math.max(24, Math.min(240, Math.round((w - PAD * 2) / 3))), P = []; for (let i = 0; i <= n; i++) P.push([...sample(D.move, Math.min(len - 1e-4, len * i / n))[joint]]);
    const top = Math.max(20, ...P.map(p => Math.max(...p.slice(0, 3).map(Math.abs)))), mid = 25 + (h - 25) / 2, amp = (h - 25) / 2 - 5; g.lineWidth = 1.6; g.lineJoin = 'round';
    for (let a = 0; a < 3; a++) { if (!P.some(p => Math.abs(p[a]) > 0.05)) continue; g.strokeStyle = COLORS[a]; g.globalAlpha = 0.75; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](laneX(len * i / n), mid - p[a] / top * amp)); g.stroke(); } g.globalAlpha = 1;
  }
  function go(t) { T = clamp(t, 0, D.move.len); view.redraw(); time(); keyPanel(); fill(); }
  const halt = () => { if (!playing) return; playing = false; T = clamp(snap ? step(T, 0.05) : rnd(T, 2), 0, D.move.len); running(); go(T); };
  const running = () => { const b = q('[data-do="play"]'); b.innerHTML = playing ? ICON.pause : ICON.play; b.title = playing ? 'Pause (Space)' : 'Play (Space)'; b.setAttribute('aria-label', b.title); view.roll = playing && D.group === 'walk' ? 14 : playing && D.group === 'run' ? 28 : 0; };
  function play() { if (playing) { halt(); return; } if (!D.move.keys.length) return; if (!D.move.loop && T >= D.move.len - 0.01) T = 0; playing = true; running(); time(); view.kick(); }
  const hop = by => { halt(); const ts = D.move.keys.map(k => k.t), to = by > 0 ? ts.find(t => t > T + 0.006) : ts.filter(t => t < T - 0.006).pop(); go(to === undefined ? (by > 0 ? ts[0] : ts[ts.length - 1]) : to); };
  function tick(dt) {
    let more = false; for (const b of bits) if (b.born < 1) { b.born = Math.min(1, b.born + dt / 0.28); more = true; } if (more) parts();
    if (playing) { T += dt; const m = D.move; if (T >= m.len) { if (m.loop) T %= m.len; else { T = m.len; playing = false; running(); go(T); return true; } } view.f6.hold(sample(m, T)); clock(); more = true; }
    return more;
  }
  lane.addEventListener('pointerdown', e => {
    if (e.button) return; try { lane.setPointerCapture(e.pointerId); } catch (x) {} halt(); const left = lane.getBoundingClientRect().left, x0 = e.clientX - left, b = e.target.closest('.avm-key'), k = b && D.move.keys[+b.dataset.i], t0 = k && k.t; let moved = false;
    const scrub = (x, ev) => { const by = D.move.keys.find(o => Math.abs(laneX(o.t) - x) < 7); go(by ? by.t : onGrid(laneT(x), ev)); }; if (k) go(k.t); else scrub(x0, e);
    lane.onpointermove = ev => {
      const x = ev.clientX - left; if (!k) { scrub(x, ev); return; } if (!moved && Math.abs(x - x0) < 4) return; moved = true;
      const t = onGrid(t0 + laneT(laneX(0) + Math.abs(x - x0)) * Math.sign(x - x0), ev); if (t !== k.t && !D.move.keys.some(o => o !== k && Math.abs(o.t - t) < 0.0051)) { k.t = t; D.move.keys.sort((p, r) => p.t - r.t); go(t); }
    };
    lane.onpointerup = lane.onpointercancel = () => { lane.onpointermove = lane.onpointerup = lane.onpointercancel = null; if (moved) remember(); };
  });
  lane.addEventListener('dblclick', e => { if (!e.target.closest('.avm-key') && keyAt(T) < 0) addKey(); });
  const addKey = () => { halt(); if (keyAt(T) < 0 && setPose(poseAt(T))) remember(); };
  const cutKey = () => { halt(); const i = keyAt(T); if (i < 0) return; D.move.keys.splice(i, 1); keys.children[i].remove(); go(T); remember(); };
  const pasteKey = () => { if (!clip || !clip.pose) return; halt(); if (setPose(fullPose(clip.pose))) remember(); };
  const flipKey = () => { halt(); const i = keyAt(T); if (i >= 0) { setPose(fullPose(flipPose(D.move.keys[i].pose))); remember(); } };
  function setLength(v) {   // shorter than the last key: the keys move closer together
    const m = D.move, end = m.keys.length ? m.keys[m.keys.length - 1].t : 0, by = stretch ? v / m.len : v < end ? v / end : 1; m.len = v; let was = -1;
    if (by !== 1) for (const k of m.keys) { k.t = clamp(rnd(k.t * by, 2), 0, v); if (k.t <= was) k.t = Math.min(v, rnd(was + 0.01, 2)); was = k.t; } T = clamp(rnd(T * by, 2), 0, v);
  }

  // ---- fields: every one says how to read and write its value ----
  const F = new Map(), put = (key, f) => { F.set(key, f); return key; };
  const cell = (key, tag, f) => `<label class="avm-n"><b data-scrub="${put(key, f)}">${tag}</b><input type="number" step="${f.step}" data-f="${key}" aria-label="${f.name}"></label>`;
  const xyz = (key, title, f, get, set) => `<div class="avm-row"><span class="avm-lab">${title}</span><div class="avm-xyz">${[0, 1, 2].map(i => cell(key + i, 'XYZ'[i], { ...f, name: `${title}, ${'XYZ'[i]}`, get: () => get(i), set: v => set(i, v) })).join('')}</div></div>`;
  const slide = (key, title, f) => `<div class="avm-row avm-slide"><span class="avm-lab">${title}</span><input type="number" step="${f.step}" data-f="${put(key, f)}" aria-label="${title}"><input type="range" min="${f.min ?? f.lo}" max="${f.max ?? f.hi}" step="${f.fine || f.step}" data-f="${key}" aria-label="${title}"></div>`;
  const seg = (key, title, opts, f) => `<div class="avm-row">${title ? `<span class="avm-lab">${title}</span>` : ''}<div class="avm-seg" role="group" aria-label="${title || 'Choose'}">${Object.entries(opts).map(([v, t]) => `<button type="button" data-f="${put(key, f)}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const well = (key, title) => `<div class="avm-hex"><input type="color" data-f="${key}" aria-label="${title}"><input type="text" data-f="${key}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${title}, as a code"></div>`;
  const dye = (key, title, f) => { put(key, { ...f, color: true }); return `<div class="avm-row avm-line"><span class="avm-lab">${title}</span>${well(key, title)}</div>`; };
  const paint = (key, title, f) => { put(key, { ...f, color: true }); return `<div class="avm-row"><span class="avm-lab">${title}</span><div class="avm-dyes">${Object.entries(PALETTE).map(([c, n]) => `<button type="button" data-f="${key}" data-v="${c}" style="--c:${c}" title="${n}" aria-label="${n}"></button>`).join('')}</div>${well(key, title)}</div>`; };
  const onOff = (key, title, f) => `<label class="avm-switch"><span>${title}</span><input type="checkbox" data-f="${put(key, f)}"></label>`;
  const shown = f => { const v = f.get(); return typeof v === 'number' ? String(rnd(v, f.digits ?? 2)) : v; };
  const typedIn = e => e === document.activeElement && (e.tagName === 'TEXTAREA' || ['text', 'number'].includes(e.type));
  function fill(root = el) {   // the values into the fields; the one you are typing in is left alone
    for (const e of root.querySelectorAll('[data-f]')) {
      const f = F.get(e.dataset.f); if (!f) continue;
      if (e.dataset.v !== undefined) { const on = String(f.get()) === e.dataset.v; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); }
      else if (e.type === 'checkbox') e.checked = !!f.get(); else if (!typedIn(e)) e.value = shown(f);
      if (e.type === 'range') { const at = v => clamp((v - e.min) / (e.max - e.min), 0, 1), z = at(0), v = at(+e.value); e.style.setProperty('--a', Math.min(z, v) || -1); e.style.setProperty('--b', Math.max(z, v)); }   // (filled from zero to here)
    }
  }
  function write(key, raw, live, from) {
    const f = F.get(key); if (!f || (live && f.late)) return; let v = raw;
    if (f.color) { v = String(raw).trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(c => c + c).join(''); v = hex(v); if (!v) { if (!live && from) from.value = shown(f); return; } }
    else if (f.lo !== undefined && !(f.blank && raw === '')) { v = parseFloat(raw); if (!Number.isFinite(v)) { if (!live && from) from.value = shown(f); return; } v = clamp(v, f.lo, f.hi); }
    if (kind() === 'move' && !f.calm) halt(); f.set(v); view.redraw(); time(); if (f.again && !live) panel(); else fill(); if (!live) { if (from && from.isConnected && from.type !== 'checkbox') from.value = shown(f); remember(); }
  }

  // ---- the panels ----
  const inBox = v => clamp(rnd(v), -8, 8);
  function partFields() {
    const list = picked(), one = list.length === 1 ? list[0] : null, cut = list.filter(o => !o.url); if (!list.length) return '';
    const mid = () => around(picked()).at.sub(holder.getWorldPosition(V())), title = one ? (one.url ? facts(one).name : SHAPES[one.k]) : `${list.length} picked`;
    return `<div class="avm-sec"><div class="avm-head"><h3>${esc(title)}</h3><div class="avm-btns">${one && one.url ? ico('file', 'Pick another file', ICON.file) : cut.length === list.length ? ico('copy', 'Duplicate (Ctrl+D)', ICON.copy) + ico('mirror', 'Mirror to the other side', ICON.mirror) : ''}${ico('trash', 'Delete (Del)', ICON.trash)}</div></div>
      ${one && !one.url ? `<div class="avm-row avm-line"><span class="avm-lab">Shape</span><select class="avm-pick" data-f="${put('shape', { get: () => one.k, set: v => { one.k = v; }, again: true })}" aria-label="Shape">${Object.entries(SHAPES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>` : ''}
      ${cut.length ? paint('color', 'Color', { get: () => cut[0].c, set: v => cut.forEach(o => { o.c = v; }), again: true }) + seg('material', 'Material', MATERIALS, { get: () => cut[0].m, set: v => cut.forEach(o => { o.m = v; }) }) : ''}
      ${xyz('pos', 'Position', { lo: -8, hi: 8, step: 0.05, digits: 3 }, i => mid().getComponent(i), (i, v) => { const d = V(); d.setComponent(i, v - mid().getComponent(i)); shift(d); })}
      ${one ? xyz('rot', 'Turn', { lo: -360, hi: 360, step: 5, digits: 1 }, i => one.r[i], (i, v) => { const c = middle(one); one.r[i] = rnd(v, 2); shape(one, { c }); }) : ''}
      ${one && !one.url ? xyz('dim', 'Size', { lo: 0.02, hi: 8, step: 0.05, digits: 3 }, i => one.s[i], (i, v) => { one.s[i] = rnd(v); }) : one ? xyz('dim', 'Size', { lo: 0.02, hi: 16, step: 0.05 }, i => facts(one).size[i] * one.s, (i, v) => shape(one, { s: v / facts(one).size[i] })) : ''}</div>`;
  }
  const tilesOf = (list, act) => `<div class="avm-shapes">${Object.entries(list).map(([k, n]) => `<button type="button" class="avm-shape" ${act}="${k}"><span data-pic="${k}"></span>${n}</button>`).join('')}</div>`;
  function partsPanel() {
    const ts = things(), open = adding || !ts.length;
    return `<div class="avm-sec"><div class="avm-head"><h3>${kind() === 'head' ? 'Extra parts' : 'Parts'}</h3><div class="avm-btns">${ts.length > 1 ? `<button type="button" class="avm-link" data-do="all">Pick all</button>` : ''}${ts.length ? `<button type="button" class="avm-btn${open ? ' on' : ''}" data-do="adding" aria-expanded="${open}">${ICON.add}Add</button>` : ''}</div></div>
      ${open ? tilesOf(SHAPES, 'data-do="shape" data-k') + `<button type="button" class="avm-btn wide" data-do="file">${ICON.file}${D.model ? 'Pick another 3D file (.glb)' : '3D file (.glb)'}</button>` : ''}
      ${ts.length ? `<div class="avm-list">${ts.map((o, i) => `<button type="button" class="avm-part${sel.includes(i) ? ' on' : ''}" data-do="part" data-i="${i}" aria-pressed="${sel.includes(i)}">${o.url ? ICON.cube : `<i style="--c:${o.c}"></i>`}<span>${esc(o.url ? facts(o).name : SHAPES[o.k])}</span></button>`).join('')}</div>` : ''}</div>${partFields()}`;
  }
  const artPanel = () => (D.art ? `<div class="avm-row avm-art"><canvas width="${ART}" height="${ART}"></canvas><button type="button" class="avm-btn" data-do="picture">${ICON.file}Replace</button></div>
      ${slide('art.k', 'Size', { lo: 5, hi: 400, min: 10, max: 200, step: 5, fine: 1, digits: 0, get: () => D.art.k * 100, set: v => { D.art.k = rnd(v / 100); } })}
      ${slide('art.x', 'Left and right', { lo: -100, hi: 100, step: 5, fine: 1, digits: 0, get: () => D.art.x * 100, set: v => { D.art.x = rnd(v / 100); } })}
      ${slide('art.y', 'Up and down', { lo: -100, hi: 100, step: 5, fine: 1, digits: 0, get: () => D.art.y * 100, set: v => { D.art.y = rnd(v / 100); } })}`
    : `<button type="button" class="avm-btn wide" data-do="picture">${ICON.file}Pick a picture</button>`);
  function headPanel() {
    const h = D.head, len = (i, n) => slide('head.s' + i, n, { lo: 0.3, hi: 3, step: 0.05, get: () => h.s[i], set: v => { h.s[i] = rnd(v); } }), part = i => ({ digits: 0, lo: 0, hi: 100, step: 5, fine: 1, get: () => h.fade[i] * 100, set: v => { h.fade[i] = rnd(v / 100); } });
    return `<div class="avm-sec"><div class="avm-head"><h3>Shape</h3></div>${tilesOf(HEAD_SHAPES, `data-f="${put('head.shape', { get: () => h.shape, set: v => { h.shape = v; } })}" data-v`)}${len(0, 'Width')}${len(1, 'Height')}${len(2, 'Depth')}</div>
      <div class="avm-sec"><div class="avm-head"><h3>Color</h3></div>${seg('head.fill', '', { skin: 'Skin color', color: 'One color', fade: 'Fade' }, { get: () => h.fill, set: v => { h.fill = v; }, again: true })}
        ${h.fill === 'color' ? paint('head.c', 'Color', { get: () => h.c, set: v => { h.c = v; } }) : ''}${h.fill === 'fade' ? dye('head.f0', 'Top', { get: () => h.fade[0], set: v => { h.fade[0] = v; } }) + dye('head.f1', 'Bottom', { get: () => h.fade[1], set: v => { h.fade[1] = v; } }) + slide('head.f2', 'Fade starts', part(2)) + slide('head.f3', 'Fade ends', part(3)) : ''}</div>
      <div class="avm-sec"><div class="avm-head"><h3>Face</h3></div>${seg('head.face', '', { theirs: 'The wearer\'s', none: 'None', pic: 'Picture' }, { get: () => h.face, set: v => { h.face = v; }, again: true })}${h.face === 'pic' ? artPanel() : ''}</div>${partsPanel()}`;
  }
  const clothPanel = () => `<div class="avm-sec"><div class="avm-head"><h3>${GROUPS[D.group].one}</h3></div>${seg('fill', '', { color: 'One color', pic: 'Picture' }, { get: () => D.fill, set: v => { D.fill = v; }, again: true })}
      ${D.fill === 'color' ? paint('c', 'Color', { get: () => D.c, set: v => { D.c = v; } }) + slide('len', D.group === 'shirt' ? 'Sleeve length' : 'Leg length', { lo: 0, hi: 100, step: 5, fine: 1, digits: 0, get: () => D.len * 100, set: v => { D.len = rnd(v / 100); } })
    : `${D.sheet ? `<div class="avm-sheet"><img src="${esc(D.sheet.src)}" alt=""${D.sheet.src.startsWith('blob:') ? '' : ' crossorigin="anonymous"'}></div>${note ? `<p class="avm-note">${esc(note)}</p>` : ''}` : ''}<button type="button" class="avm-btn wide" data-do="picture">${ICON.file}${D.sheet ? 'Replace the picture' : 'Pick a picture'}</button><button type="button" class="avm-btn wide" data-do="template">${ICON.get}Download the template</button>`}</div>`;
  const keyHTML = () => { const i = keyAt(T), k = D.move.keys[i]; return `<div class="avm-head"><h3>${k ? 'Key' : 'No key here'}</h3></div>${k ? `<div class="avm-row avm-line"><span class="avm-lab">Time</span><input type="number" class="avm-short" step="0.05" data-f="${put('key.t', { late: true, lo: 0, hi: D.move.len, step: 0.05, get: () => (D.move.keys[keyAt(T)] || { t: T }).t, set: v => { const o = D.move.keys[keyAt(T)], t = rnd(v, 2); if (!o || D.move.keys.some(x => x !== o && Math.abs(x.t - t) < 0.0051)) return; o.t = t; D.move.keys.sort((a, b) => a.t - b.t); T = t; } })}" aria-label="Time"></div>${seg('key.e', 'Change to this pose', { smooth: 'Smooth', sudden: 'Sudden' }, { get: () => ((D.move.keys[keyAt(T)] || {}).e === 1 ? 'sudden' : 'smooth'), set: v => { const o = D.move.keys[keyAt(T)]; if (!o) return; if (v === 'sudden') o.e = 1; else delete o.e; } })}` : ''}`; };
  let keyWas = null;
  function keyPanel(force) { if (kind() !== 'move') return; const k = D.move.keys[keyAt(T)] || null, now = k ? 'k' : ''; if (!force && now === keyWas) return; keyWas = now; const s = q('.avm-key-sec'); if (s) { s.innerHTML = keyHTML(); fill(s); } }
  function movePanel() {
    const j = joint, set = (i, v) => { const p = poseAt(T); p[j][i] = v; setPose(p); }, bends = BENDS[j] || BENDS.limb; keyWas = keyAt(T) >= 0 ? 'k' : '';
    return `<div class="avm-sec"><div class="avm-figure" role="group" aria-label="Part of the body">${['head', 'armR', 'root', 'armL', 'legR', 'legL'].map(b => `<button type="button" class="avm-b-${b}" data-f="${put('joint', { get: () => joint, set: v => { joint = v; if (v !== 'root') tool = 'turn'; }, again: true })}" data-v="${b}" title="${BONE[b]}" aria-label="${BONE[b]}"></button>`).join('')}</div>
        <div class="avm-head"><h3>${BONE[j]}</h3><div class="avm-btns">${ico('straight', 'Back to standing', ICON.reset)}</div></div>
        ${bends.map((n, i) => slide('j' + i, n, { lo: -1440, hi: 1440, min: -180, max: 180, step: 5, fine: 1, digits: 1, get: () => poseAt(T)[j][i], set: v => set(i, rnd(v, 1)) })).join('')}
        ${j === 'root' ? ['Move left and right', 'Move up and down', 'Move forward and back'].map((n, i) => slide('m' + i, n, { lo: -8, hi: 8, min: -4, max: 4, step: 0.05, get: () => poseAt(T).root[3 + i], set: v => set(3 + i, inBox(v)) })).join('') : ''}</div>
      <div class="avm-sec avm-key-sec">${keyHTML()}</div>
      <div class="avm-sec"><div class="avm-head"><h3>Animation</h3><div class="avm-btns"><button type="button" class="avm-btn" data-do="start">Start from</button></div></div>
        <div class="avm-row avm-line"><span class="avm-lab">Length in seconds</span><input type="number" class="avm-short" step="0.1" data-f="${put('len.s', { late: true, again: true, lo: 0.1, hi: 20, step: 0.1, get: () => D.move.len, set: v => { setLength(rnd(v, 2)); } })}" aria-label="Length in seconds"></div>
        ${onOff('stretch', 'Keys stretch with the length', { get: () => stretch, set: v => { stretch = v; }, calm: true })}${onOff('loop', 'Loop', { get: () => D.move.loop, set: v => { D.move.loop = v; }, calm: true })}</div>`;
  }
  function panel() {   // the right-hand side again, with its scroll place and the button you were on
    const on = document.activeElement, tag = side.contains(on) ? ['do', 'i', 'k', 'f', 'v'].map(k => on.dataset[k]).join('|') : '', top = side.scrollTop, list = side.querySelector('.avm-list'), listTop = list ? list.scrollTop : 0, k = kind();
    side.innerHTML = k === 'parts' ? partsPanel() : k === 'head' ? headPanel() : k === 'cloth' ? clothPanel() : k === 'move' ? movePanel() : `<div class="avm-sec"><div class="avm-head"><h3>Picture</h3></div>${artPanel()}</div>`;
    side.scrollTop = top; const now = side.querySelector('.avm-list'); if (now) { now.scrollTop = listTop; const b = sel.length === 1 && now.querySelector('.on'); if (b) { const y = b.offsetTop - now.offsetTop; if (y < now.scrollTop || y + b.offsetHeight > now.scrollTop + now.clientHeight) now.scrollTop = y - 30; } }
    if (tag) { const b = [...side.querySelectorAll('button, input, select')].find(x => ['do', 'i', 'k', 'f', 'v'].map(n => x.dataset[n]).join('|') === tag && x.type !== 'range'); if (b) b.focus({ preventScroll: true }); }
    const art = side.querySelector('.avm-art canvas'); if (art) art.getContext('2d').drawImage(artCanvas, 0, 0); pictures(); tools(); fill(); time();
  }
  async function pictures() {   // the little pictures of the shapes to pick from, drawn once
    for (const s of side.querySelectorAll('[data-pic]')) {
      const k = s.dataset.pic, head = !!HEAD_SHAPES[k]; if (s.firstChild) continue;
      if (!small.has(k)) small.set(k, photo({ item: head ? { id: 'h', group: 'head', head: { shape: k, s: [1.25, 1.25, 1.25], c: '#c4c9d0', face: 'own' } } : { id: 'p', group: 'hat', parts: [cleanPart({ k, s: NEW_SIZE[k] || [0.6, 0.6, 0.6], c: '#c4c9d0' })] } }, 112, 112).then(c => c.toDataURL()).catch(() => { small.delete(k); return ''; }));
      small.get(k).then(u => { if (u && !s.firstChild) { const i = new Image(); i.src = u; i.alt = ''; s.append(i); } });
    }
  }
  function tools() {
    const m = kind() === 'move', show = m || (hasParts() && things().length), list = m ? (joint === 'root' ? ['move', 'turn'] : []) : ['move', 'turn', 'size'], names = { move: 'Move (1)', turn: 'Turn (2)', size: 'Size (3)' };
    q('.avm-tools').classList.toggle('hidden', !show);
    q('.avm-tools').innerHTML = list.map(t => `<button type="button" class="avm-ico${tool === t ? ' on' : ''}" data-do="tool" data-tool="${t}" title="${names[t]}" aria-label="${names[t]}" aria-pressed="${tool === t}">${ICON[t]}</button>`).join('') + (list.length ? '<i></i>' : '') + `<button type="button" class="avm-ico${snap ? ' on' : ''}" data-do="snap" title="Snap to steps (Shift for the opposite)" aria-label="Snap to steps" aria-pressed="${snap}">${ICON.snap}</button>`;
  }
  function frame() {   // what only changes with the kind of item
    const k = kind(); el.dataset.kind = k; $('avm-title').textContent = item ? `Edit ${item.name}` : `New ${GROUPS[D.group].one}`; q('[data-tab="make"]').textContent = MAKES[k]; buttons();
  }
  function buttons() { q('[data-do="undo"]').disabled = at <= 0; q('[data-do="redo"]').disabled = at >= hist.length - 1; }
  function details() {
    const only = item && kind(), groups = TABS.filter(t => t.groups).map(t => [t.name, t.groups.filter(g => GROUPS[g] && (!only || kindOf(g) === only))]).filter(([, g]) => g.length);   // (an item that is there already keeps its kind)
    info.innerHTML = `<div class="avm-shot" aria-hidden="true"></div>
      <label class="avm-field"><span>Name</span><input type="text" class="fld-input" maxlength="60" autocomplete="off" data-f="${put('name', { get: () => D.name, set: v => { D.name = v; }, calm: true })}"></label>
      <label class="avm-field"><span>Description</span><textarea class="fld-input" maxlength="200" rows="2" data-f="${put('desc', { get: () => D.desc, set: v => { D.desc = v; }, calm: true })}"></textarea></label>
      <label class="avm-field"><span>Price</span><span class="avm-price">${orbIconSVG(16)}<input type="number" class="fld-input" min="0" max="1000000000" step="1" inputmode="numeric" data-f="${put('price', { lo: 0, hi: 1e9, digits: 0, blank: true, get: () => D.price, set: v => { D.price = v === '' ? '' : Math.round(v); }, calm: true })}"></span></label>
      <label class="avm-field"><span>Group</span><select class="fld-input" data-f="${put('group', { get: () => D.group, set: setGroup, again: true })}">${groups.map(([n, g]) => `<optgroup label="${n}">${g.map(x => `<option value="${x}">${GROUPS[x].one}</option>`).join('')}</optgroup>`).join('')}</select></label>
      ${onOff('featured', 'Show in Featured', { get: () => D.featured, set: v => { D.featured = v; }, calm: true })}${onOff('disabled', 'Not for sale', { get: () => D.disabled, set: v => { D.disabled = v; }, calm: true })}`;
    q('.avm-foot').innerHTML = `${item ? '<button type="button" class="btn-danger" data-do="remove">Delete</button>' : ''}<span class="avm-busy" role="status"></span><button type="button" class="btn-secondary" data-do="close">Cancel</button><button type="button" class="btn-accent-inline" data-do="save">Save</button>`;
  }
  function setGroup(g) {
    const was = D.group, k = kind(); if (g === was) return; D.group = g; if (kindOf(g) !== k) { sel = []; tool = 'move'; adding = false; halt(); }
    // (things on the head count from the head, the rest from the chest: they stay where they are on the body)
    if (hasParts() && ['parts', 'head'].includes(k) && onHead(g) !== onHead(was)) for (const o of things()) o.p[1] = inBox(o.p[1] + (onHead(was) ? 1.65 : -1.65));
    if (kindOf(g) === 'move' && joint !== 'root') tool = 'turn'; frame(); stand(false);
  }
  const stand = now => { const [yaw, pitch, dist, y] = LOOK[D.group] || LOOK.move; view.look({ yaw, pitch, dist, x: 0, y, z: 0 }, now); };

  const goTo = () => { const r = around(picked()); if (r) view.look({ x: r.at.x, y: r.at.y, z: r.at.z, dist: clamp(Math.hypot(...r.half) * 7, 3, 30) }); };
  function show() {   // something new that would be off the screen
    const { x, y, z } = around(picked()).at, [a, b] = view.flat(V(x, y, z)), c = q('.avm-view'); if (a < 40 || b < 90 || a > c.clientWidth - 40 || b > c.clientHeight - 40) view.look({ x, y, z });
  }

  // ---- what the buttons do ----
  const spotFor = s => (D.group === 'head' ? [0, D.head.s[1] - 0.625 + s[1] / 2, 0] : SPOT[D.group](s));   // on top of the head, on the chest, ...
  const choose = list => { sel = list; adding = false; panel(); view.redraw(); };
  const setTool = t => { tool = t; tools(); view.kick(); };
  const room = n => { if (D.parts.length + n <= MAX_PARTS) return true; toast(`An item can have up to ${MAX_PARTS} parts.`, 'error'); return false; };
  function addShape(k) {
    if (!room(1)) return; const s = NEW_SIZE[k] || [0.6, 0.6, 0.6], last = picked().find(o => !o.url) || D.parts[D.parts.length - 1], p = spotFor(s);
    while (p[1] < 6 && D.parts.some(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < 0.1)) p[1] += 0.3;   // (not inside one that is already there)
    D.parts.push(cleanPart({ k, p: p.map(v => rnd(v)), s, c: last ? last.c : '#c4c9d0', m: last ? last.m : 'matte' })); if (!fxStill()) fresh = 0; if (tool === 'size') tool = 'move'; choose([D.parts.length - 1]); show(); remember();
  }
  function add(list) { const n = D.parts.length; D.parts.push(...list.map(cleanPart)); if (!fxStill()) fresh = 0; choose(list.map((_, i) => n + i)); remember(); }
  const duplicate = () => { const l = picked().filter(o => !o.url); if (l.length && room(l.length)) add(l.map(o => ({ ...copy(o), p: [o.p[0] + 0.2, o.p[1] + 0.2, o.p[2]].map(v => clamp(rnd(v), -8, 8)) }))); };
  function mirror() {   // left becomes right. Every shape is the same on both sides but the bolt, which is half a turn around its middle.
    const l = picked().filter(o => !o.url), out = l.map(o => { const p = { ...copy(o), p: [-o.p[0] || 0, o.p[1], o.p[2]], r: [o.r[0], -o.r[1] || 0, -o.r[2] || 0] }; if (o.k === 'bolt') p.r = angles(quat(p.r).multiply(spin(AX[1], 180)), p.r); return p; });
    const there = l.every((o, i) => Math.abs(o.p[0]) < 0.001 && o.k !== 'bolt' && quat(o.r).angleTo(quat(out[i].r)) < 0.002); if (there) { toast('This is already the same on both sides.'); return; }
    if (l.length && room(l.length)) add(out);
  }
  function trash() { if (!sel.length) return; const m = D.parts.length, out = new Set(sel); if (out.has(m)) D.model = null; D.parts = D.parts.filter((_, i) => !out.has(i)); choose([]); remember(); }
  function nudge(dx, dy, big) {   // the arrow keys, as seen from where you look
    const yaw = view.eye.yaw, by = (snap ? 0.05 : 0.01) * (big ? 5 : 1), d = V(), put = (x, z, s) => (Math.abs(x) >= Math.abs(z) ? d.setX(Math.sign(x) * s * by) : d.setZ(Math.sign(z) * s * by));
    if (dx) put(Math.cos(yaw), -Math.sin(yaw), dx); if (dy) { if (view.eye.pitch > 0.9) put(-Math.sin(yaw), -Math.cos(yaw), dy); else d.setY(dy * by); } shift(d); view.redraw(); fill(); remember();
  }
  const pickFile = what => { const i = q(`[data-file="${what}"]`); i.value = ''; i.click(); };
  async function takeModel(f) {
    try {
      if (f.size > GLB_MAX_BYTES) { await readGLB({ byteLength: f.size }); return; }   // (it says so itself)
      const buf = await f.arrayBuffer(), a = factsOf(await readGLB(buf)), big = Math.max(...a.size), old = D.model; if (gone) return;
      // a model that already has a sensible size keeps it; anything else is made about as big as a hat
      const k = big > 0.4 && big < 6 ? 1 : 1.6 / big, now = placed(buf, a.mid, k), fits = now !== buf && now.byteLength <= GLB_MAX_BYTES, file = fits ? new File([now], f.name) : f, url = URL.createObjectURL(file), size = a.size.map(v => v * k);
      files.set(url, file); about.set(url, { size: fits ? size : a.size, mid: fits ? [0, 0, 0] : a.mid, name: f.name.slice(0, 60) });
      D.model = { url, p: [0, 0, 0], r: [0, 0, 0], s: fits ? 1 : rnd(k, 4) }; shape(D.model, { c: old ? middle(old) : V(...spotFor(size)) }); choose([D.parts.length]); show(); remember();
    } catch (e) { toast(modelError(e), 'error'); }
  }
  async function takePicture(f) {
    const url = URL.createObjectURL(f); try { const [w, h] = sizeOf(await image(url)); if (gone) return; files.set(url, f);
      if (kind() === 'cloth') { D.fill = 'pic'; D.sheet = { src: url }; note = Math.abs(w / h / (TEMPLATE.w / TEMPLATE.h) - 1) > 0.03 ? `This picture is ${w} × ${h}. The template is ${TEMPLATE.w} × ${TEMPLATE.h}, so it gets stretched.` : ''; } else { if (D.group === 'head') D.head.face = 'pic'; D.art = { src: url, k: 1, x: 0, y: 0 }; }
      panel(); view.redraw(); remember();
    } catch (e) { URL.revokeObjectURL(url); toast('This file could not be read as a picture.', 'error'); }
  }
  function take(f) {   // a file that was dropped or pasted
    if (/\.(glb|gltf|fbx|obj|stl|blend)$/i.test(f.name) && hasParts()) takeModel(f); else if (/^image\//.test(f.type) && (['pic', 'cloth'].includes(kind()) || D.group === 'head')) takePicture(f); else toast(hasParts() ? 'Only a .glb file can go in here.' : 'This file can\'t be used here.', 'error');
  }
  async function saveTemplate() { const b = await new Promise(ok => drawTemplate(D.group).toBlob(ok, 'image/png')), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `frixion-${D.group === 'pants' ? 'pants' : 'shirt'}-template.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
  const DO = {
    close: () => leave(), save: () => save(), remove: () => remove(), undo: () => travel(-1), redo: () => travel(1), tab: b => { el.dataset.tab = b.dataset.tab; el.querySelectorAll('.avm-tabs .pt-tab').forEach(t => { t.classList.toggle('on', t === b); t.setAttribute('aria-pressed', t === b); }); },
    tool: b => setTool(b.dataset.tool), snap: () => { snap = !snap; tools(); }, adding: () => { adding = !adding; panel(); }, shape: b => addShape(b.dataset.k), file: () => pickFile('model'), picture: () => pickFile('picture'), template: saveTemplate,
    part: (b, e) => { const i = +b.dataset.i; choose(e.shiftKey || e.ctrlKey || e.metaKey ? (sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]) : sel.length === 1 && sel[0] === i ? [] : [i]); }, all: () => choose(things().map((_, i) => i)),
    copy: duplicate, mirror, trash, play, back: () => hop(-1), next: () => hop(1), key: addKey, ktrash: cutKey, kflip: flipKey, kpaste: pasteKey, kcopy: () => { const k = D.move.keys[keyAt(T)]; if (k) { clip = { pose: copy(k.pose) }; time(); } },
    straight: () => { halt(); const p = poseAt(T); p[joint].fill(0); if (setPose(p)) remember(); },
    start: b => showButtonMenu(b, Object.entries(START).map(([k, [n]]) => ({ label: n, run: () => { halt(); D.move = standardMove(k); T = 0; panel(); view.redraw(); remember(); keys.classList.remove('in'); void keys.offsetWidth; keys.classList.add('in'); } }))),
    view: b => showButtonMenu(b, [...[['Front', 0, 0.06], ['Back', Math.PI, 0.06], ['Left side', Math.PI / 2, 0.06], ['Right side', -Math.PI / 2, 0.06], ['Above', 0, 1.5]].map(([label, yaw, pitch]) => ({ label, run: () => view.look({ yaw, pitch }) })), { label: 'Reset the view', run: () => stand(false) }, ...(sel.length ? [{ label: 'Zoom to what\'s picked', run: goTo }] : []), ...(hasParts() ? [{ label: bodyOn ? 'Hide the body' : 'Show the body', run: () => { bodyOn = !bodyOn; view.redraw(); } }] : [])]),
  };

  // ---- undo ----
  function remember() { const now = JSON.stringify(D); if (now !== hist[at]) { hist.splice(at + 1, Infinity, now); if (hist.length > 200) hist.shift(); at = hist.length - 1; buttons(); reshoot(); } }
  function travel(by) {
    const n = at + by; if (n < 0 || n >= hist.length || view.busy || saving) return; at = n; const g = D.group; D = JSON.parse(hist[n]); sel = sel.filter(i => i < things().length); T = clamp(T, 0, D.move.len); if (playing) { playing = false; running(); }
    if (D.group !== g) stand(false); frame(); panel(); view.redraw(); reshoot();
  }

  // ---- the item's picture, as the Shop will show it ----
  let shotT = 0, shotN = 0;
  function reshoot() {
    clearTimeout(shotT); shotT = setTimeout(async () => { const n = ++shotN; if (gone) return; let c = null; try { if (!missing(true)) c = await photo({ item: { id: 'new', ...await finished() } }, 256, 256); } catch (e) {} if (n === shotN && !gone) info.querySelector('.avm-shot').replaceChildren(...(c ? [c] : [])); }, 450);
  }
  async function finished() {   // the item with every picture ready (still on this computer: blob addresses)
    let tex = '', src = '', make = null; const a = D.art;
    if (usesArt(D) && a) { if (isFile(a.src) && a.k === 1 && !a.x && !a.y) tex = a.src; else { src = JSON.stringify(a); make = i => { const c = document.createElement('canvas'); c.width = c.height = ART; drawArt(c, i, a); return c; }; } }
    else if (kind() === 'cloth' && D.fill === 'pic' && D.sheet) { if (isFile(D.sheet.src)) tex = D.sheet.src; else { src = D.sheet.src; make = i => { const [w, h] = sizeOf(i), k = Math.min(1, TEMPLATE.w * 2 / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c; }; } }
    const d = dataOf(copy(D));   // (as it is now: you can go on working while the picture is made)
    if (make) { if (!baked.has(src)) { const f = await fileOf(make(await image(a && usesArt(D) ? a.src : D.sheet.src)), 'picture'), url = URL.createObjectURL(f); files.set(url, f); baked.set(src, url); } tex = baked.get(src); }
    return tex ? { ...d, tex } : d;
  }
  function missing(look) {   // what an item still needs: [what to say, where it is]
    const k = kind(); if (!look) { if (!D.name.trim()) return ['Give the item a name.', 'info', 'name']; if (D.price === '') return ['Give the item a price.', 'info', 'price']; }
    if (k === 'parts' && !things().length) return ['Add a shape or a 3D file first.', 'make']; if (k === 'pic' && !D.art) return ['Pick a picture first.', 'make']; if (k === 'head' && D.head.face === 'pic' && !D.art) return ['Pick a picture for the face first.', 'make'];
    if (k === 'cloth' && D.fill === 'pic' && !D.sheet) return ['Pick a picture first.', 'make']; if (k === 'move' && !D.move.keys.length) return ['Make a pose first.', 'make']; return null;
  }

  // ---- saving ----
  const lookOf = d => { const o = copy(d); for (const k of ['name', 'desc', 'price', 'featured', 'disabled']) delete o[k]; return JSON.stringify(o); };
  async function save() {
    if (saving) return; if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur(); halt();
    const no = missing(); if (no) { toast(no[0], 'error'); DO.tab(q(`[data-tab="${no[1]}"]`)); const f = no[2] && info.querySelector(`[data-f="${no[2]}"]`); if (f) f.focus(); return; }
    saving = true; el.classList.add('is-saving'); const busy = q('.avm-busy'), say = t => { busy.textContent = t; }; let stage = 'photo';
    // everything is uploaded before anything is written, so a failed upload leaves nothing half made. What did upload is remembered for the next try.
    const place = async (url, how, what) => { if (isFile(url)) return url; stage = what; if (!sent.has(url)) { const f = files.get(url), got = await how(what === 'model' ? new File([f], 'model.glb', { type: 'model/gltf-binary' }) : f, p => say(`Uploading ${Math.round(p)}%`)); if (!isFile(got)) throw new Error('not our address'); sent.set(url, got); } return sent.get(url); };
    try {
      say('Making the picture'); const d = await finished(), again = item && item.pic && lookOf(D) === lookOf(JSON.parse(first)); let pic = item && item.pic;
      if (!again) { const key = 'pic' + lookOf(d); if (!baked.has(key)) { const f = await fileOf(await photo({ item: { id: 'new', ...d } }), 'item'), url = URL.createObjectURL(f); files.set(url, f); baked.set(key, url); } pic = baked.get(key); }
      if (d.tex) d.tex = await place(d.tex, uploadImageToCloudinary, 'picture'); if (d.model) d.model = { ...d.model, url: await place(d.model.url, uploadFileToCloudinary, 'model') }; if (pic) d.pic = await place(pic, uploadImageToCloudinary, 'photo');
      const doc = itemDoc(d); if (!doc) throw new Error('not an item'); stage = 'write'; say('Saving');
      if (item) { const out = { ...doc }; for (const k of ['featured', 'disabled', 'parts', 'model', 'tex', 'c', 'len', 'head', 'move', 'pic']) if (!(k in doc)) out[k] = FieldValue.delete(); await db.collection('shopAvatar').doc(item.id).update(out); }
      else await db.collection('shopAvatar').add({ ...doc, createdBy: myUid, createdAt: FieldValue.serverTimestamp() });
      saving = false; toast(item || doc.disabled ? `${doc.name} is saved.` : `${doc.name} is in the Shop.`); close(); if (typeof refreshCustomize === 'function') refreshCustomize();
    } catch (e) {
      console.error(e); const file = { photo: 'The item\'s picture', picture: 'The picture', model: 'The 3D file' }[stage], m = String((e && e.message) || '');
      toast(e.refused || e.unusable || e.unchecked || e.status === 429 ? m : stage !== 'write' ? `${file} could not be uploaded, so nothing was saved. Check your connection and try again.` : e.code === 'invalid-argument' ? (/^no table|^not a /i.test(m) ? 'Nothing was saved. The Owner has to run SQL 024 first.' : m) : e.code === 'permission-denied' ? 'You can\'t change this item.' : e.code === 'not-found' ? 'This item was deleted while you were working on it.' : 'The item could not be saved. Check your connection and try again.', 'error');
    } finally { saving = false; el.classList.remove('is-saving'); say(''); }
  }
  function remove() {
    if (saving) return; confirmAction({ title: `Delete ${item.name}?`, body: 'Everyone who owns it loses it. This can\'t be undone.', confirmLabel: 'Delete', onConfirm: async () => {
      saving = true; el.classList.add('is-saving');
      try { await db.collection('shopAvatar').doc(item.id).delete(); saving = false; toast(`${item.name} is deleted.`); close(); if (typeof refreshCustomize === 'function') refreshCustomize(); }
      catch (e) { console.error(e); toast(e.code === 'permission-denied' ? 'You can\'t delete this item.' : 'The item could not be deleted. Check your connection and try again.', 'error'); } finally { saving = false; el.classList.remove('is-saving'); }
    } });
  }

  // ---- closing ----
  function leave() { if (saving || gone) return; if (!dirty()) { close(); return; } confirmAction({ title: 'Close without saving?', body: item ? `Your changes to ${item.name} will be lost.` : 'This item will be lost.', confirmLabel: 'Close', onConfirm: close }); }
  function close() {
    if (gone) return; gone = true; playing = false; clearTimeout(shotT); watch.disconnect(); fit.disconnect(); for (const [t, f] of KEYS) window.removeEventListener(t, f, true); closeModal(el.id);
    setTimeout(() => { if (view) view.dispose(); el.remove(); for (const u of [...files.keys(), ...baked.values()]) { forget(u); images.delete(u); URL.revokeObjectURL(u); } }, el.classList.contains('hidden') ? 0 : 260);
  }
  // Something else can hide this window (the app's Back button, signing out). Then a question or a menu on top of it goes
  // first, and with unsaved work it comes back and asks.
  const watch = new MutationObserver(() => {
    const off = el.classList.contains('hidden'), ask = asking(); if (gone || (!off && !el.classList.contains('sheet-closing'))) return;
    if (!myUid || terminationActive || !(ask || saving || dirty())) { if (off) close(); return; }
    clearTimeout(el._closeT); el.classList.remove('hidden', 'sheet-closing'); if (!ask) leave(); else if (document.querySelector('.btn-menu')) closeImageMenu(); else closeModal('confirm-modal');
  });
  const fit = new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; el.dataset.fit = h < 520 && w > 560 ? 'short' : w >= 860 ? 'wide' : 'tall'; time(); const on = document.activeElement; if (el.contains(on) && typedIn(on)) on.scrollIntoView({ block: 'nearest' }); });   // (a phone's keyboard came up)

  // ---- mouse and keyboard ----
  const say = (text, e) => { tipEl.textContent = text; tipEl.classList.toggle('hidden', !text); if (!text || !e) return; const r = q('.avm-view').getBoundingClientRect(); tipEl.style.left = clamp(e.clientX - r.left, 40, r.width - 40) + 'px'; tipEl.style.top = Math.max(34, e.clientY - r.top) + 'px'; };
  let downOn = null, mouse = false;   // mouse: the last thing used was the mouse or a finger, not the keyboard
  const letGo = () => { const on = document.activeElement; if (mouse && el.contains(on) && (on.tagName === 'BUTTON' || on.type === 'checkbox')) box.focus({ preventScroll: true }); };   // after a click the keys go to the window, not to that button
  el.addEventListener('pointerdown', e => {
    downOn = e.target; mouse = true; const s = e.target.closest('[data-scrub]'); if (!s || e.button) return;   // a number can be dragged by its letter
    const key = s.dataset.scrub, f = F.get(key), v0 = +f.get(), x0 = e.clientX; let moved = false; s.setPointerCapture(e.pointerId); e.preventDefault();
    s.onpointermove = ev => { const d = ev.clientX - x0; if (!moved && Math.abs(d) < 3) return; moved = true; write(key, clamp(rnd(v0 + Math.round(d / 4) * f.step, 2), f.lo, f.hi), true); }; s.onpointerup = s.onpointercancel = () => { s.onpointermove = s.onpointerup = s.onpointercancel = null; if (moved) remember(); };
  });
  el.addEventListener('click', e => {
    letGo(); if (e.target === el) { if (downOn === el) leave(); return; } const b = e.target.closest('button'); if (!b || saving) return;
    if (b.dataset.do && DO[b.dataset.do]) DO[b.dataset.do](b, e); else if (b.dataset.f && b.dataset.v !== undefined) write(b.dataset.f, b.dataset.v, false);
  });
  el.addEventListener('input', e => { const t = e.target, k = t.dataset.f; if (k && t.type !== 'checkbox' && t.tagName !== 'SELECT' && !(t.type === 'text' && F.get(k).color)) write(k, t.value, true, t); });
  el.addEventListener('change', e => { const t = e.target; if (t.dataset.file) { if (t.files[0]) (t.dataset.file === 'model' ? takeModel : takePicture)(t.files[0]); return; } if (t.dataset.f) write(t.dataset.f, t.type === 'checkbox' ? t.checked : t.value, false, t); letGo(); });
  side.addEventListener('wheel', e => { if (e.target === document.activeElement && e.target.type === 'number') e.target.blur(); }, { passive: true });   // (scrolling past a number shouldn't change it)
  el.addEventListener('dragover', e => { e.preventDefault(); }); el.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !saving) take(f); });
  const asking = () => !$('confirm-modal').classList.contains('hidden') || !!document.querySelector('.btn-menu');
  function press(e) {
    if (asking() || e.altKey || (e.target !== document.body && !el.contains(e.target))) return; e.stopPropagation(); mouse = false;   // (Frixion's own shortcuts wait until this closes, but not the ones with Alt)
    const t = e.target, typing = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'color', 'file'].includes(t.type)), ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), m = kind() === 'move', yes = f => { e.preventDefault(); f(); };
    if (ctrl && k === 's') { yes(save); return; } if (k === 'escape') { yes(() => { if (typing) t.blur(); else if (adding && things().length) DO.adding(); else if (hasParts() && sel.length) choose([]); else leave(); }); return; } if (typing) { if (k === 'enter' && t.tagName === 'INPUT') t.blur(); return; } if (saving) return;
    if (ctrl && k === 'z') yes(() => travel(e.shiftKey ? 1 : -1)); else if (ctrl && k === 'y') yes(() => travel(1)); if (t.tagName === 'SELECT' || t.type === 'range' && /^arrow/.test(k)) return;
    if (m) { if (ctrl && k === 'c') yes(DO.kcopy); else if (ctrl && k === 'v') yes(pasteKey); else if (ctrl) return; else if (k === ' ' && t.tagName !== 'BUTTON' && t.type !== 'checkbox') yes(play); else if (k === 'delete' || k === 'backspace') yes(cutKey); else if (k === 'arrowleft' || k === 'arrowright') yes(() => { halt(); go(onGrid(T + (k === 'arrowleft' ? -1 : 1) * (snap ? 0.05 : 0.01), null)); }); else if (joint === 'root' && (k === '1' || k === '2')) setTool(['move', 'turn'][k - 1]); return; }
    if (!hasParts()) return; if (ctrl && k === 'd') yes(duplicate); else if (ctrl && k === 'a') yes(DO.all); else if (ctrl && k === 'c') { const l = picked().filter(o => !o.url); if (l.length) yes(() => { clip = { parts: copy(l) }; }); } else if (ctrl && k === 'v') { if (clip && clip.parts && room(clip.parts.length)) yes(() => add(copy(clip.parts))); }
    else if (ctrl) return; else if (['1', '2', '3'].includes(k)) setTool(['move', 'turn', 'size'][k - 1]); else if (k === 'delete' || k === 'backspace') yes(trash); else if (k === 'f') goTo(); else if (/^arrow/.test(k) && sel.length) yes(() => nudge(k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0, k === 'arrowup' ? 1 : k === 'arrowdown' ? -1 : 0, e.shiftKey));
  }
  const paste = e => { if (asking()) return; const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type)); if (f && !saving && (['pic', 'cloth'].includes(kind()) || (D.group === 'head' && D.head.face === 'pic'))) { e.preventDefault(); e.stopPropagation(); takePicture(f); } };
  // (the computer app would just refuse to close, without asking anything)
  const unload = e => { if (dirty() && !/Electron/i.test(navigator.userAgent)) { e.preventDefault(); e.returnValue = ''; } };
  const KEYS = [['keydown', press], ['paste', paste], ['beforeunload', unload]]; for (const [t, f] of KEYS) window.addEventListener(t, f, true);

  // ---- and off it goes ----
  try {
    view = createView(q('.avm-view canvas'), {
      sync, tick, tip: say, done: remember, begin: (h, r) => (kind() === 'move' ? dragBone(h) : dragParts(h, r)), grab: (x, y) => (kind() === 'move' ? grabBone(x, y) : hasParts() ? grabPart(x, y) : null),
      rig: () => { if (kind() === 'move') return playing ? null : boneRig(); if (!hasParts() || !sel.length) return null; const r = around(picked()); return r && { ...r, tool, axes: tool === 'move' ? AX : AX.map(a => a.clone().applyQuaternion(r.q)) }; },
      boxes: () => { if (kind() === 'move') return playing ? [] : [{ ...bone(joint), color }]; if (!hasParts()) return []; const ts = things(), out = sel.filter(i => ts[i]).map(i => ({ ...around([ts[i]]), color })); if (ts[over] && !sel.includes(over)) out.push({ ...around([ts[over]]), color: ink }); return out; },
      over: (x, y) => (kind() === 'move' ? !!boneAt(x, y).j : tool === 'move' && sel.includes(thingAt(x, y).i)),
      click: (x, y, e) => { if (!hasParts()) return; const { i } = thingAt(x, y), more = e.shiftKey || e.ctrlKey || e.metaKey; if (i < 0) { if (sel.length && !more) choose([]); return; } choose(more ? (sel.includes(i) ? sel.filter(n => n !== i) : [...sel, i]) : [i]); },
      hover: (x, y, busy) => { const was = over; over = -1; let c = ''; if (!busy && x >= 0) { if (kind() === 'move') c = boneAt(x, y).j ? 'grab' : ''; else if (hasParts()) { over = thingAt(x, y).i; c = over < 0 ? '' : sel.includes(over) && tool === 'move' ? 'move' : 'pointer'; } } if (over !== was) view.kick(); return c; },
    }, fxStill, ink);
  } catch (e) { console.error(e); el.remove(); for (const [t, f] of KEYS) window.removeEventListener(t, f, true); throw new Error('no 3d'); }
  view.f6.head.add(holder); if (kind() === 'move') tool = 'turn'; details(); frame(); DO.tab(q('[data-tab="make"]')); stand(true); panel(); reshoot(); openModal(el.id); fit.observe(box); watch.observe(el, { attributes: true, attributeFilter: ['class'] }); box.focus({ preventScroll: true });
}
