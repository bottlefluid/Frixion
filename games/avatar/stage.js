// An avatar to look at and dress, on a little piece of the island: the Customize page and the item maker. It turns when you
// drag it, comes closer when you scroll, looks at your mouse, and what you put on falls into place.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createF6, buildParts, freeShared } from './f6.js';
import { ACCESSORIES, isMove } from './items.js';
import { lightUp } from './photo.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = k => k * k * (3 - 2 * k), near = a => Math.atan2(Math.sin(a), Math.cos(a));
// how far the camera stands back while a move is shown
const ROOM = { jump: 1, fall: 1, swim: 0.6, emote: 0.4, climb: 0.3 };
// something falling: 1 = up there, 0 = where it belongs, with one small bounce
const fall = k => (k <= 0 ? 1 : k >= 1 ? 0 : k < 0.62 ? 1 - (k / 0.62) ** 2 : 0.06 * Math.sin((k - 0.62) / 0.38 * Math.PI));

// Twelve grass plates with their studs, layers of dirt and rock under them, some flowers. A list of pieces, { x, z, grows, parts },
// because it puts itself together: the plates come up from below, then the flowers and the grass grow on them.
const STUD = 0.09;
function island() {
  const list = [], piece = (x, z, grows) => list.push({ x, z, grows, parts: [] }), put = (k, p, s, c, r = [0, 0, 0]) => list[list.length - 1].parts.push({ k, p, r, s, c, m: 'matte' });
  let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, pick = l => l[Math.floor(rnd() * l.length)];
  const grass = ['#69a943', '#61a03e', '#72b34a'], dirt = ['#b0855d', '#a27a54', '#936b49'], rock = ['#979a9f', '#888b91', '#7c7f85'], S = 1.5;
  for (const i of [-1.5, -0.5, 0.5, 1.5]) for (const j of [-1.5, -0.5, 0.5, 1.5]) {
    if (Math.abs(i) + Math.abs(j) > 2) continue;
    const x = i * S, z = j * S, inner = Math.abs(i) + Math.abs(j) < 1.5, y = inner ? 0 : -0.08 - Math.floor(rnd() * 3) * 0.09, c = pick(grass);
    piece(x, z); put('box', [x, y - 0.19, z], [S, 0.38, S], c);
    for (const u of [-1, 1]) for (const v of [-1, 1]) put('cyl', [x + u * S / 4, y + STUD / 2 - 0.02, z + v * S / 4], [0.43, STUD + 0.04, 0.43], c);
    put('box', [x * 0.97, y - 0.64, z * 0.97], [S * 0.97, 0.66, S * 0.97], pick(dirt));
    if (inner || rnd() > 0.4) put('box', [x * 0.9, y - 1.16 - rnd() * 0.16, z * 0.9], [S * 0.86, 0.66, S * 0.86], pick(dirt));
    if (inner) { put('box', [x * 0.84, -1.86 - rnd() * 0.2, z * 0.84], [S * 0.8, 0.95, S * 0.8], pick(rock)); if (i + j) put('box', [x * 0.6, -2.55 - rnd() * 0.3, z * 0.6], [S * 0.52, 0.95, S * 0.52], pick(rock)); }
  }
  const flower = (x, y, z, c, h) => { piece(x, z, 1); put('cyl', [x, y + h / 2, z], [0.05, h, 0.05], '#4c8a35'); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; put('ball', [x + Math.cos(a) * 0.1, y + h, z + Math.sin(a) * 0.1], [0.14, 0.07, 0.14], c); } put('ball', [x, y + h + 0.025, z], [0.11, 0.09, 0.11], '#f7c948'); };
  for (const [x, z, c, h] of FLOWERS) flower(x, -0.2, z, c, h);
  const tuft = (x, z) => { piece(x, z, 1); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + x; put('cone', [x + Math.cos(a) * 0.08, 0, z + Math.sin(a) * 0.08], [0.09, 0.36 + (i % 2) * 0.14, 0.09], '#4f8d36', [Math.sin(a) * 16, 0, -Math.cos(a) * 16]); } };
  tuft(-2.6, 0.4); tuft(2.35, 1.05); tuft(-1.1, 2.55); tuft(2.0, -1.2); tuft(0.35, -2.5);
  return list;
}
const FLOWERS = [[-2.3, 1.05, '#ffffff', 0.46], [-1.95, 1.3, '#ffffff', 0.32], [2.55, 0.4, '#f0697a', 0.47], [1.1, 2.5, '#ffffff', 0.36], [-2.5, -0.7, '#f0697a', 0.4], [0.7, -2.4, '#ffffff', 0.4]];
// a butterfly that goes around the island and rests on the flowers
function butterfly() {
  const g = new THREE.Group(), c = '#f2a33c', wing = s => { const h = new THREE.Group(), w = buildParts([{ k: 'ball', p: [s * 0.13, 0, 0.05], r: [0, 0, 0], s: [0.24, 0.02, 0.2], c, m: 'matte' }, { k: 'ball', p: [s * 0.1, 0, -0.1], r: [0, 0, 0], s: [0.17, 0.02, 0.15], c: '#e57b2d', m: 'matte' }]); h.add(w); g.add(h); return h; };
  const l = wing(1), r = wing(-1); g.add(buildParts([{ k: 'ball', p: [0, 0, 0], r: [0, 0, 0], s: [0.05, 0.05, 0.3], c: '#3a2b22', m: 'matte' }]));
  const rests = FLOWERS.map(([x, z, , h]) => new THREE.Vector3(x, h - 0.12, z));
  g.position.copy(rests[2]); l.rotation.z = 0.5; r.rotation.z = -0.5;   // (where it sits when nothing may move)
  const pos = new THREE.Vector3(5, 3, 2), from = pos.clone(), way = new THREE.Vector3(), last = pos.clone(); let at = 0, len = 6, sit = 0, i = 0;
  return { g, step(dt, t) {
    if (sit > 0) { sit -= dt; const f = 0.55 + Math.sin(t * 2.2) * 0.5; l.rotation.z = f; r.rotation.z = -f; if (sit <= 0) { from.copy(pos); i = (i + 1 + Math.floor(Math.random() * 2)) % rests.length; at = 0; len = 5 + Math.random() * 3; } return; }
    at = Math.min(1, at + dt / len); const k = ease(at), hill = Math.sin(at * Math.PI), a = at * TAU * 0.8 + i;
    way.lerpVectors(from, rests[i], k); pos.set(way.x + Math.cos(a) * hill * 2.4, way.y + hill * 2.6 + Math.sin(t * 5) * 0.1 * hill, way.z + Math.sin(a) * hill * 2);
    if (pos.distanceToSquared(last) > 1e-5) g.rotation.y = Math.atan2(pos.x - last.x, pos.z - last.z); last.copy(pos); g.position.copy(pos);
    const f = Math.sin(t * 24) * 0.9; l.rotation.z = f; r.rotation.z = -f; if (at >= 1) sit = 4 + Math.random() * 5;
  } };
}

// a ladder for the climb: it grows out of the island, and its rungs go by as fast as the hands do
function ladder() {
  const g = new THREE.Group(), H = 6.6, GAP = 0.94, plank = (p, s, c) => ({ k: 'box', p, r: [0, 0, 0], s, c, m: 'matte' });
  const rails = buildParts([plank([-0.95, H / 2, 0], [0.2, H, 0.24], '#8a5c38'), plank([0.95, H / 2, 0], [0.2, H, 0.24], '#8a5c38')]); g.add(rails); g.position.z = 1.05;
  const rungs = Array.from({ length: 7 }, () => { const r = buildParts([plank([0, 0, 0], [1.76, 0.17, 0.17], '#a9784c')]); g.add(r); return r; });
  return { g, up: 0, step(dt, t, want) {
    this.up += (want - this.up) * Math.min(1, dt * 6); g.visible = this.up > 0.02; if (!g.visible) return;
    rails.scale.y = this.up; rungs.forEach((r, i) => { const y = ((i * GAP - t * 3.3) % H + H) % H; r.position.y = y; r.scale.setScalar(clamp(Math.min(y, H * this.up - y) * 4, 0.001, 1)); });
  } };
}

// calm(): nothing moves by itself (Epilepsy mode, reduced motion). covered(): a window lies over it, so it isn't drawn.
// ratio(): how many real pixels one of the page's has.
export function createStage(canvas, { look = null, items = null, shirt = '', name = '', calm = () => false, covered = () => false, ratio = () => devicePixelRatio || 1, build = true, land = true, yaw = -0.4 } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 120);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; lightUp(scene, 1024);
  const ground = new THREE.Group(), pieces = land ? island() : [], fly = land ? butterfly() : null; scene.add(ground); if (fly) scene.add(fly.g);
  const turn = new THREE.Group(), hop = new THREE.Group(); scene.add(turn); turn.add(hop); turn.position.y = land ? STUD : 0;   // (it stands on the studs)
  const a = createF6({ look, items, shirt, name }); hop.add(a.body);
  // room: how far the camera stands back for a move that needs it. low: how much of the bottom something lies over, in pixels.
  // tall: how far a hat reaches above a head
  const V = { yaw, pitch: 0.13, zoom: 0, spin: 0, wantYaw: null, wantZoom: null, room: 0, low: 0, wantLow: null, tall: 0, wantTall: 0 }, eyes = { x: 0, y: 0, wx: 0, wy: 0, seen: 0, next: 5 };
  let t = 0, on = true, dirty = true, raf = 0, last = 0, W = 1, H = 1, D = null, drag = null, nod = 0, whirl = null, tint = null, rising = null, pole = null, first = true;
  const falling = new Map();   // what is on its way to its place: object -> { x, y, k, at, for }
  const home = o => o.userData.home || (o.userData.home = o.position.clone());
  const drop = (o, at, { x = 0, y = 7, len = 0.62 } = {}) => { home(o); falling.set(o, { x, y, at: t + at, len }); };
  function measure() {   // (the head, a hat or hair may still be on its way down: they count where they'll be)
    const h = a.joints.head, up = a.extra.filter(o => falling.has(o)).map(o => [o, o.position.clone(), o.scale.x]);
    for (const [o] of up) { o.position.copy(home(o)); o.scale.setScalar(1); }
    V.wantTall = Math.max(0, a.top() - h.position.y + home(h).y - 5.3);
    for (const [o, p, k] of up) { o.position.copy(p); o.scale.setScalar(k); }
  }
  a.loaded = () => { dirty = true; measure(); };

  // the island puts itself together, from the middle outward. When it's done it becomes one piece, which is lighter to draw
  const whole = () => { const g = buildParts(pieces.flatMap(p => p.parts)); ground.clear(); ground.add(g); };
  function rise() {
    rising = pieces.map((p, i) => { const g = buildParts(p.parts), far = Math.hypot(p.x, p.z); ground.add(g); g.visible = false; return { p, g, at: t + (p.grows ? 1 + (i % 11) * 0.07 : far * 0.16 + (i % 4) * 0.05), len: p.grows ? 0.5 : 0.75 }; });
  }
  function grow() {
    let left = 0;
    for (const { p, g, at, len } of rising) {
      const k = clamp((t - at) / len, 0, 1), s = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; g.visible = k > 0; if (k < 1) left++;   // (a little too far, and back)
      if (p.grows) { g.scale.setScalar(Math.max(0.001, s)); g.position.set(p.x * (1 - s), -0.2 * (1 - s), p.z * (1 - s)); } else g.position.y = (s - 1) * 7;
    }
    if (!left) { for (const { g } of rising) g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); rising = null; whole(); }
  }
  // the body puts itself together: legs, torso, arms, head, and then what it wears
  function assemble(wait = 0) {
    const J = a.joints, part = (o, at, how) => drop(o, wait + at, how); part(J.legR, 0.1); part(J.legL, 0.24); part(a.torso, 0.5); part(J.armR, 0.85, { x: -4, y: 2.5 }); part(J.armL, 0.97, { x: 4, y: 2.5 }); part(J.head, 1.25);
    a.extra.forEach((o, i) => part(o, 1.65 + i * 0.14)); nod = 0;
  }
  const appear = (o, k) => { o.visible = k > 0; o.scale.setScalar(clamp(k * 6, 0.001, 1)); };   // (what falls is only there once it falls)
  // Puts a look on. item: what is new in it, so it can make an entrance.
  function dress(l, list, item = null) {
    dirty = true; const g = item && item.group, now = calm();
    const set = () => {
      const was = Object.fromEntries(Object.entries(a.skins).map(([k, m]) => [k, m.color.clone()])), h = falling.get(a.joints.head), late = h && !item ? Math.max(0, h.at - t) + 0.4 : 0; for (const o of [...falling.keys()]) if (a.extra.includes(o)) falling.delete(o);
      a.setLook(l, list); measure(); if (late) a.extra.forEach((o, i) => drop(o, late + i * 0.14));   // (still putting itself together: what it wears comes last)
      if (!now) { tint = []; for (const [k, m] of Object.entries(a.skins)) if (!m.color.equals(was[k])) { tint.push({ m, a: was[k], b: m.color.clone(), k: 0 }); m.color.copy(was[k]); } }
    };
    if (whirl) whirl.set = null;   // (this look has in it what the last one was about to put on)
    if (now || !item) { set(); return; }
    if (g === 'shirt' || g === 'pants' || g === 'tshirt') { whirl = { k: 0, set }; return; }   // one turn around, and it's on
    set();
    if (ACCESSORIES.includes(g)) { const o = a.extra.find(x => x.userData.id === item.id); if (o) { drop(o, 0, { y: 4.5, len: 0.55 }); nod = -0.4; } }
    else if (g === 'head') drop(a.joints.head, 0, { y: 4, len: 0.6 });
    else if (g === 'face') nod = 1;
    else if (isMove(g) || g === 'emote') demo(g, item.id);
  }
  // Shows a move: 'walk', 'swim', ... or 'emote' with the emote's id.
  function demo(kind, id = '', len = 0) {
    dirty = true; if (kind === 'idle') { D = null; return; }
    D = { kind, id, t: 0, len: len || (kind === 'jump' || kind === 'fall' ? 3 : kind === 'emote' ? 6 : 5) }; whirl = whirl && whirl.set ? (whirl.set(), null) : null;
  }
  function act(dt) {
    if (!D) { if (hop.position.y) hop.position.y = hop.position.y < 0.01 ? 0 : hop.position.y * Math.exp(-dt * 12); a.move(dt, 0); return; }
    D.t += dt; const k = D.kind, one = D.t % 1.5; if (k !== 'swim' && k !== 'jump' && k !== 'fall') hop.position.y *= Math.exp(-dt * 12);
    if (D.t >= D.len) { D = null; a.move(dt, 0); return; }
    if (k === 'walk') a.move(dt, 13); else if (k === 'run') a.move(dt, 28); else if (k === 'climb') a.move(dt, 8, false, null, 'climb');
    else if (k === 'swim') { hop.position.y += (1.1 - hop.position.y) * Math.min(1, dt * 5); a.move(dt, 10, false, null, 'swim'); }
    else if (k === 'emote') a.move(dt, 0, false, D.id);
    else { const up = k === 'jump' ? one / 0.9 : 0.5 + one / 1.4, y = up < 1 ? 4 * 3.4 * up * (1 - up) : 0; hop.position.y = y; a.move(dt, 0, y > 0.02); }
  }
  // Where the head looks: at your mouse, and now and then around when that hasn't moved.
  function gaze(dt) {
    const free = !D && !drag && !falling.size, front = Math.abs(near(V.yaw)) < 1.9; if (t - eyes.seen > 6 && t > eyes.next) { eyes.next = t + 3 + Math.random() * 5; const r = Math.random(); eyes.wx = r < 0.4 ? 0 : (r - 0.7) * 2.2; eyes.wy = r < 0.4 ? 0 : (Math.random() - 0.5) * 0.4; }
    const tx = free && front ? clamp(near((t - eyes.seen > 6 ? 0 : eyes.wx - V.yaw) + (t - eyes.seen > 6 ? eyes.wx * 0.5 : 0)), -0.85, 0.85) : 0, ty = free && front ? clamp(eyes.wy, -0.35, 0.4) : 0, k = Math.min(1, dt * 4.5);
    eyes.x += (tx - eyes.x) * k; eyes.y += (ty - eyes.y) * k; a.joints.head.rotation.y += eyes.x; a.joints.head.rotation.x += eyes.y;
  }
  function step(dt) {
    t += dt; const quiet = calm();
    if (quiet) { for (const o of falling.keys()) { o.position.copy(home(o)); appear(o, 1); } falling.clear(); if (rising) { t += 9; grow(); } if (whirl) { whirl.set(); whirl = null; } if (tint) { tint.forEach(x => x.m.color.copy(x.b)); tint = null; } if (!D) a.move(0, 0); else act(dt); }
    else {
      act(dt); gaze(dt); if (fly) fly.step(dt, t); if (rising) grow();
      for (const [o, f] of falling) { const k = (t - f.at) / f.len, d = fall(k), h = home(o); appear(o, k); o.position.set(h.x + f.x * d, h.y + f.y * d, h.z); if (k > 0.62 && !f.hit) { f.hit = 1; nod = o === a.joints.head || o === a.torso ? nod : Math.max(nod, 0.35); } if (k >= 1) falling.delete(o); }
      if (nod) { nod *= Math.exp(-dt * 5); if (Math.abs(nod) < 0.01) nod = 0; a.joints.head.rotation.x += Math.sin(t * 15) * 0.1 * nod; }
      if (tint) { tint = tint.filter(x => { x.k = Math.min(1, x.k + dt / 0.3); x.m.color.lerpColors(x.a, x.b, ease(x.k)); return x.k < 1; }); if (!tint.length) tint = null; }
    }
    if (!drag) { V.yaw += V.spin * dt; V.spin *= Math.exp(-dt * 4); }
    const by = r => (quiet ? 1 : Math.min(1, dt * r));   // (the camera glides, or is there at once)
    if (V.wantYaw !== null) { const d = near(V.wantYaw - V.yaw); V.yaw += d * by(7); if (quiet || Math.abs(d) < 0.01) V.wantYaw = null; }
    if (V.wantZoom !== null) { V.zoom += (V.wantZoom - V.zoom) * by(8); if (Math.abs(V.wantZoom - V.zoom) < 0.004) V.wantZoom = null; }
    let y = V.yaw + (D && D.kind === 'climb' ? Math.PI * ease(clamp(Math.min(D.t, D.len - D.t) * 2, 0, 1)) : 0);
    if (whirl) { whirl.k = Math.min(1, whirl.k + dt / 0.75); if (whirl.k > 0.4 && whirl.set) { whirl.set(); whirl.set = null; } y += TAU * ease(whirl.k); if (whirl.k >= 1) whirl = null; }
    turn.rotation.y = y; ground.rotation.y = V.yaw * 0.999 + 0.4;
    const climbs = D && D.kind === 'climb' && D.len - D.t > 0.35 ? 1 : 0; if (climbs && !pole) { pole = ladder(); turn.add(pole.g); } if (pole) pole.step(quiet ? 1 : dt, t, climbs);
    V.room += (((D && ROOM[D.kind]) || 0) - V.room) * by(4); if (V.room < 0.002) V.room = 0;
    const low = V.wantLow || 0; V.low += (low - V.low) * by(6); if (Math.abs(low - V.low) < 0.5) V.low = low;
    V.tall += (V.wantTall - V.tall) * (first ? 1 : by(5)); if (Math.abs(V.wantTall - V.tall) < 0.01) V.tall = V.wantTall;
    // free: the part of the picture nothing lies over. The avatar stands in the middle of that, and all of it fits. (from close
    // by, the camera goes up with a jump)
    const z = V.zoom, free = clamp(1 - V.low / H, 0.3, 1), wide = Math.max(1, 0.78 / (W / (H * free))), hat = V.tall * clamp((1 - z) / 0.15, 0, 1), p = V.pitch;
    const dist = (22.6 - z * 14.4) * Math.max(1 + (wide - 1) * (1 - z * 0.5), 1 + hat / 9.6) * (1 + V.room * 0.3) / free;
    const aim = 1.4 + z * 3.25 + hat * 0.5 + V.room * 1.3 * (1 - z) + hop.position.y * z - dist * Math.tan(Math.PI / 15) * (1 - free);
    cam.position.set(0, aim + Math.sin(p) * dist, Math.cos(p) * dist); cam.lookAt(0, aim, 0);
  }
  const render = () => { gl.render(scene, cam); dirty = false; };
  const busy = () => D || drag || falling.size || rising || whirl || tint || V.room || V.low !== (V.wantLow || 0) || V.tall !== V.wantTall || (pole && pole.g.visible) || Math.abs(V.spin) > 0.01 || V.wantYaw !== null || V.wantZoom !== null;
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!on || document.hidden || !W || !H || covered()) return;
    if (calm() && !dirty && !busy()) return;
    step(dt); render();
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h; dirty = true;
    gl.setPixelRatio(Math.min(2, ratio())); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (!first) { step(0); render(); }   // (a new size empties the canvas: drawn again before anyone sees that)
  }

  // ---- mouse and touch ----
  const offs = [], listen = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); }, fingers = new Map(); let pinch = 0;
  listen(canvas, 'pointerdown', e => {
    if (api.grab && api.grab(e)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (e.button > 0) return;
    canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, at: e.timeStamp }; V.spin = 0; V.wantYaw = null;
  });
  listen(canvas, 'pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { const [p, q] = [...fingers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) V.zoom = clamp(V.zoom + (d - pinch) / 260, 0, 1); pinch = d; dirty = true; return; }
    if (!drag) return; const dx = (e.clientX - drag.x) * 0.011, dy = (e.clientY - drag.y) * 0.005, s = Math.max(1, e.timeStamp - drag.at) / 1000;
    V.yaw += dx; if (e.pointerType !== 'touch') V.pitch = clamp(V.pitch + dy, -0.12, 0.75); V.spin = calm() ? 0 : clamp(dx / s, -9, 9); drag = { x: e.clientX, y: e.clientY, at: e.timeStamp }; dirty = true;
  });
  const up = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; if (drag && e.timeStamp - drag.at > 90) V.spin = 0; drag = null; };
  listen(canvas, 'pointerup', up); listen(canvas, 'pointercancel', up);
  listen(canvas, 'wheel', e => { e.preventDefault(); V.wantZoom = clamp((V.wantZoom === null ? V.zoom : V.wantZoom) - Math.sign(e.deltaY) * Math.min(0.25, Math.abs(e.deltaY) / 500), 0, 1); }, { passive: false });
  listen(canvas, 'keydown', e => {
    const side = { ArrowLeft: -0.5, ArrowRight: 0.5 }[e.key], closer = { ArrowUp: 0.2, ArrowDown: -0.2, '+': 0.2, '=': 0.2, '-': -0.2 }[e.key]; if (!side && !closer) return;
    e.preventDefault(); dirty = true; if (side) V.wantYaw = (V.wantYaw === null ? V.yaw : V.wantYaw) + side; else V.wantZoom = clamp((V.wantZoom === null ? V.zoom : V.wantZoom) + closer, 0, 1);
  });
  listen(window, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = canvas.getBoundingClientRect(); if (!r.width) return; eyes.wx = Math.atan2(e.clientX - r.left - r.width / 2, r.width * 0.9); eyes.wy = Math.atan2(e.clientY - r.top - r.height * 0.3, r.height * 1.3); eyes.seen = t; }, { passive: true });
  const size = new ResizeObserver(resize); size.observe(canvas); const seen = new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; last = performance.now(); }); seen.observe(canvas);

  const api = {
    f6: a, scene, cam, gl, turn, view: V, dress, demo, assemble, step, render, resize, grab: null,
    // inset(px): something lies over that much of the bottom, so the avatar moves up. building: it's still putting itself together
    inset(px) { if (V.wantLow === null) V.low = px; V.wantLow = px; dirty = true; }, get building() { return !!rising || falling.size > 0; },
    redraw() { dirty = true; }, zoom(z) { V.wantZoom = z; dirty = true; }, face(y) { V.wantYaw = y; dirty = true; },
    get doing() { return D ? D.kind : ''; }, stop() { D = null; dirty = true; },
    dispose() { cancelAnimationFrame(raf); size.disconnect(); seen.disconnect(); offs.forEach(f => f()); a.dispose(); scene.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); freeShared(); gl.dispose(); gl.forceContextLoss(); },
  };
  if (land && build && !calm()) rise(); else if (land) whole();
  measure(); resize(); if (build && !calm()) assemble(land ? 0.9 : 0); step(0); render(); first = false; raf = requestAnimationFrame(frame);
  return api;
}
