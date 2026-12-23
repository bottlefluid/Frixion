// Overcontrol RNG: characters, signs, boards and other small things the map's files share.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { glowTex, buildAvatar } from './avatar.js';
import { shade } from './kit.js';

const mats = new Map();
export function plainMat(color, opts = {}) {
  const key = `${color}|${opts.emissive || ''}|${opts.opacity || 1}|${opts.glow || 0}|${opts.metal || 0}`;
  if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.7, metalness: opts.metal ?? 0.03, emissive: opts.emissive || '#000000', emissiveIntensity: opts.emissive ? (opts.glow || 0.8) : 0, transparent: (opts.opacity || 1) < 1, opacity: opts.opacity || 1 });
  mats.set(key, m); return m;
}
export function textCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const FONT = 'Montserrat, "Segoe UI", sans-serif';

// A character: a player's body, a name above it, and a hat for some. It breathes and looks around.
let faceTex = null;
export function pumpkinFace() {
  return faceTex || (faceTex = textCanvas(64, 64, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ffcc33'; x.beginPath(); x.moveTo(12, 26); x.lineTo(22, 14); x.lineTo(28, 28); x.fill(); x.beginPath(); x.moveTo(52, 26); x.lineTo(42, 14); x.lineTo(36, 28); x.fill(); x.beginPath(); x.moveTo(10, 38); x.lineTo(20, 44); x.lineTo(26, 38); x.lineTo(32, 46); x.lineTo(38, 38); x.lineTo(44, 44); x.lineTo(54, 38); x.lineTo(46, 54); x.lineTo(18, 54); x.fill(); }));
}
export function npc(name, role, shirt, accent, hat) {
  const a = buildAvatar(name, shirt);
  a.root.remove(a.tag);
  const label = signLabel(name, role, accent); label.position.y = hat === 'jester' || hat === 'witch' ? 8 : 6.9; a.root.add(label);
  if (hat === 'jester') {
    const hatMat = [plainMat('#6a1b9a'), plainMat('#ffd600')];
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.5, 8), hatMat[s > 0 ? 1 : 0]); h.position.set(s * 0.45, 5.6, 0); h.rotation.z = -s * 0.7; a.body.add(h); const bell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), plainMat('#ffd600', { emissive: '#ffd600', glow: 0.5 })); bell.position.set(s * 1.0, 5.95, 0); a.body.add(bell); }
  }
  if (hat === 'witch') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 20), plainMat('#1a237e')); brim.position.y = 5.32; a.body.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 16), plainMat('#1a237e')); cone.position.set(0, 6.4, -0.15); cone.rotation.x = -0.25; a.body.add(cone);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), plainMat('#ffd54f', { emissive: '#ffd54f', glow: 0.8 })); star.position.set(0, 5.75, 0.62); a.body.add(star);
  }
  if (hat === 'pumpkin') {
    a.head.visible = false;
    const ph = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), plainMat('#ff7a00')); ph.scale.set(1, 0.85, 1); ph.position.y = 4.85; a.body.add(ph);
    const pf = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: pumpkinFace(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pf.position.set(0, 4.85, 0.98); a.body.add(pf);
    const ps = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 6), plainMat('#4e7a2a')); ps.position.y = 5.8; a.body.add(ps);
  }
  if (hat === 'ghost') {
    const ghostly = m => { m = m.clone(); m.transparent = true; m.opacity = 0.5; m.color.set('#dceeff'); m.emissive = new THREE.Color('#9fc8ff'); m.emissiveIntensity = 0.5; return m; };
    a.root.traverse(o => { if (o.isMesh && o.material && o.parent !== a.root) { o.material = Array.isArray(o.material) ? o.material.map(ghostly) : ghostly(o.material); o.castShadow = false; } });
  }
  const t0 = Math.random() * 6;
  return { root: a.root, update(dt, t) { a.animate(dt, 0, false); a.body.position.y = Math.sin(t * 2 + t0) * 0.05 + (hat === 'ghost' ? 0.5 + Math.sin(t * 1.3) * 0.25 : 0); a.head.rotation.y = Math.sin(t * 0.7 + t0) * 0.35; } };
}
export function signLabel(name, role, accent) {
  const tex = textCanvas(768, 192, x => {
    x.textAlign = 'center'; x.lineJoin = 'round';
    x.font = `800 60px ${FONT}`; x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(name, 384, 80); x.fillStyle = accent; x.fillText(name, 384, 80);
    x.font = `600 38px ${FONT}`; x.lineWidth = 7; x.strokeText(role, 384, 140); x.fillStyle = '#ffffff'; x.fillText(role, 384, 140);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(7.2, 1.8, 1); return s;
}

// A wooden sign on two posts, facing ry (0: south). o.s: size, o.hang: without posts (on a wall), o.both: written on both sides.
export function sign(kit, x, y, z, ry, title, sub, accent, o = {}) {
  const s = o.s || 1, c = Math.cos(ry), d = Math.sin(ry), at = (lx, ly, lz) => [x + c * lx + d * lz, y + ly, z - d * lx + c * lz], wood = o.wood || '#7a5434', H = o.hang ? 0 : 2.6 * s;
  const part = (lx, ly, lz, w, h, dd, col, q = {}) => { const [px, py, pz] = at(lx, ly, lz); kit.box(px, py, pz, w, h, dd, col, { ry, studs: 'none', solid: false, layer: 'base', ...q }); };
  if (!o.hang) for (const e of [-1, 1]) { part(e * 3.8 * s, -0.5, 0, 0.62 * s, H + 3.9 * s, 0.62 * s, wood); part(e * 3.8 * s, H + 3.4 * s, 0, 0.9 * s, 0.35 * s, 0.9 * s, shade(wood, 1.25)); }
  part(0, H, 0, 7.4 * s, 3.1 * s, 0.42 * s, shade(wood, 0.8)); part(0, H + 3.1 * s, 0, 8 * s, 0.4 * s, 1.1 * s, shade(wood, 1.12)); part(0, H - 0.25 * s, 0, 7.8 * s, 0.32 * s, 0.7 * s, shade(wood, 1.12));
  const tex = textCanvas(768, 300, g => {
    const bg = g.createLinearGradient(0, 0, 0, 300); bg.addColorStop(0, '#3b2a1d'); bg.addColorStop(1, '#2a1d14'); g.fillStyle = bg; g.fillRect(0, 0, 768, 300);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (const yy of [100, 200]) { g.beginPath(); g.moveTo(0, yy); g.lineTo(768, yy); g.stroke(); }
    g.strokeStyle = accent; g.lineWidth = 9; g.strokeRect(12, 12, 744, 276); g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `800 82px ${FONT}`; g.fillText(title, 384, 142, 660); g.fillStyle = accent; g.font = `600 42px ${FONT}`; g.fillText(sub, 384, 222, 660);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7 * s, 2.74 * s), new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.32 })); const [px, py, pz] = at(0, H + 1.55 * s, 0.23 * s); m.position.set(px, py, pz); m.rotation.y = ry; kit.root.add(m); if (o.both) { const b = m.clone(); b.position.set(...at(0, H + 1.55 * s, -0.23 * s)); b.rotation.y = ry + Math.PI; kit.root.add(b); }
  if (!o.hang) { kit.solid(x, y, z, 7.6 * s, H + 3.4 * s, 0.6 * s, { ry, cam: false }); for (const e of [-1, 1]) { const q = at(e * 3.8 * s, 0, 0); kit.solid(...q, 0.62 * s, H + 3.7 * s, 0.62 * s, { ry, cam: false }); } } else if (o.solid !== false) kit.solid(...at(0, -0.25 * s, 0), 7.8 * s, 3.7 * s, 0.7 * s, { ry, cam: false });
  return m;
}

// The stats board in the plaza: the top rollers and the rarest auras ever found. The game fills it in.
export function statsBoard(kit, x, y, z, ry) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 600;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const co = Math.cos(ry), d = Math.sin(ry), at = (lx, lz) => [x + co * lx + d * lz, z - d * lx + co * lz], part = (lx, ly, lz, w, h, dd, col, q = {}) => { const [px, pz] = at(lx, lz); kit.box(px, y + ly, pz, w, h, dd, col, { ry, studs: 'none', ...q }); };
  for (const e of [-1, 1]) { part(e * 8.9, 0, 0, 2.2, 1.4, 2.6, '#8f8aa3'); part(e * 8.9, 1.4, 0, 1.5, 12.4, 1.7, '#b9b4c9'); part(e * 8.9, 13.8, 0, 2.2, 0.9, 2.5, '#8f8aa3'); const [lx, lz] = at(e * 8.9, 0); kit.box(lx, y + 14.7, lz, 1, 1.2, 1, '#c9a8ff', { studs: 'none', night: 1, emit: 0.2, solid: false }); kit.lamp(lx, y + 15.4, lz, { color: '#b99bff', r: 30 }); }
  part(0, 2.2, -0.1, 16.6, 10.6, 0.8, '#3b3550'); part(0, 12.8, -0.1, 17.4, 0.9, 1.5, '#8f8aa3'); part(0, 1.5, -0.1, 17.4, 0.8, 1.5, '#8f8aa3');
  const face = new THREE.Mesh(new THREE.PlaneGeometry(16, 9.375), new THREE.MeshBasicMaterial({ map: tex })); const [fx, fz] = at(0, 0.32); face.position.set(fx, y + 7.5, fz); face.rotation.y = ry; kit.root.add(face);
  const draw = (data = {}) => {
    const g = c.getContext('2d');
    g.fillStyle = '#0d0d12'; g.fillRect(0, 0, 1024, 600);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.strokeRect(14, 14, 996, 572);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `800 44px ${FONT}`; g.fillText('STATS', 512, 72);
    const col = (title, rows, cx) => {
      g.font = `700 30px ${FONT}`; g.fillStyle = '#cfcfd6'; g.fillText(title, cx, 130);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(cx - 220, 146, 440, 2);
      (rows || []).slice(0, 8).forEach((r, i) => {
        const yy = 192 + i * 50;
        g.textAlign = 'left'; g.font = `700 28px ${FONT}`; g.fillStyle = i === 0 ? '#ffd54f' : i === 1 ? '#e0e0e0' : i === 2 ? '#d7a46b' : '#ffffff';
        g.fillText(`${i + 1}. ${r.name}`, cx - 215, yy, 250);
        g.textAlign = 'right'; g.font = `600 26px ${FONT}`; g.fillStyle = r.color || '#b9b9c2'; g.fillText(r.value, cx + 215, yy, 190);
        g.textAlign = 'center';
      });
      if (!rows || !rows.length) { g.font = `600 24px ${FONT}`; g.fillStyle = '#8a8a94'; g.fillText(data.loading ? 'Loading...' : 'Nobody yet', cx, 220); }
    };
    col('MOST ROLLS', data.rolls, 266);
    col('RAREST AURA', data.rare, 758);
    tex.needsUpdate = true;
  };
  draw({ loading: true });
  return { draw };
}

// A small 3D potion bottle (Stella's shelf, and potions lying on the ground).
export function potionModel(color, s = 1) {
  const g = new THREE.Group();
  const liquid = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.25, transparent: true, opacity: 0.92 });
  const glass = new THREE.MeshStandardMaterial({ color: '#dff3ff', transparent: true, opacity: 0.35, roughness: 0.1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 14, 10), liquid); body.position.y = 0.42 * s; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.16 * s, 0.36 * s, 10), glass); neck.position.y = 0.92 * s; g.add(neck);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.13 * s, 0.16 * s, 10), new THREE.MeshStandardMaterial({ color: '#a1887f' })); cork.position.y = 1.16 * s; g.add(cork);
  return g;
}
// The same bottle as part of the map (shelves full of them cost nothing extra).
export function bottle(kit, x, y, z, color, s = 1) {
  kit.geo(new THREE.SphereGeometry(0.42 * s, 8, 6), { x, y: y + 0.42 * s, z }, color, { emit: 0.35, night: 0.3, layer: 'detail' });
  kit.geo(new THREE.CylinderGeometry(0.14 * s, 0.17 * s, 0.4 * s, 6), { x, y: y + 0.95 * s, z }, '#e2f1f8', { layer: 'detail' }); kit.geo(new THREE.CylinderGeometry(0.17 * s, 0.13 * s, 0.18 * s, 6), { x, y: y + 1.2 * s, z }, '#a1887f', { layer: 'detail' });
}
// The Jester's cards, side by side: the ace of spades, the queen of hearts, the joker and the back of a card.
const SUIT = {
  A: ['#43307a', x => { x.moveTo(0, -30); x.bezierCurveTo(-34, 0, -26, 24, -4, 14); x.lineTo(-10, 30); x.lineTo(10, 30); x.lineTo(4, 14); x.bezierCurveTo(26, 24, 34, 0, 0, -30); }],
  Q: ['#d6336c', x => { x.moveTo(0, 28); x.bezierCurveTo(-46, -4, -24, -40, 0, -16); x.bezierCurveTo(24, -40, 46, -4, 0, 28); }],
  J: ['#8f3fca', x => { x.moveTo(-26, 26); x.bezierCurveTo(-22, 0, -30, -14, -44, -8); x.bezierCurveTo(-36, -34, -14, -24, -9, -8); x.lineTo(0, -34); x.lineTo(9, -8); x.bezierCurveTo(14, -24, 36, -34, 44, -8); x.bezierCurveTo(30, -14, 22, 0, 26, 26); }] };
export function cardTex(list = ['A']) {
  const n = list.length; return textCanvas(192 * n, 288, x => list.forEach((k, i) => {
    x.setTransform(1.5, 0, 0, 1.5, i * 192, 0); x.fillStyle = '#7a3bb0'; x.fillRect(0, 0, 128, 192); x.fillStyle = k === 'back' ? '#8f4fc8' : '#fffaf0'; x.fillRect(7, 7, 114, 178); x.strokeStyle = '#f2b92f'; x.lineWidth = 2; x.strokeRect(11, 11, 106, 170);
    if (k === 'back') { for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) { const u = 21.4 + a * 21.3, v = 21.4 + b * 21.3; x.fillStyle = (a + b) % 2 ? '#ffd257' : '#6d2fa4'; x.beginPath(); x.moveTo(u, v - 9); x.lineTo(u + 8, v); x.lineTo(u, v + 9); x.lineTo(u - 8, v); x.fill(); } return; }
    const [c, path] = SUIT[k], suit = (u, v, s) => { x.save(); x.translate(u, v); x.scale(s, s); x.beginPath(); path(x); x.fill(); x.restore(); }; x.fillStyle = c; suit(64, 96, k === 'J' ? 1.02 : 1.25);
    if (k === 'J') { x.fillStyle = '#f2b92f'; for (const [u, v] of [[-44, -5], [0, -38], [44, -5]]) { x.beginPath(); x.arc(64 + u * 1.02, 96 + v * 1.02, 6, 0, 7); x.fill(); } x.fillRect(35, 119, 58, 9); x.fillStyle = c; }
    x.font = '800 26px ' + FONT; x.textAlign = 'center'; for (let e = 0; e < 2; e++) { x.fillText(k, 26, 38); suit(26, 52, 0.26); x.transform(-1, 0, 0, -1, 128, 192); }
  }));
}
export function terminalTex() {
  return textCanvas(256, 170, x => {
    x.fillStyle = '#04120a'; x.fillRect(0, 0, 256, 170);
    x.fillStyle = '#00ff9c'; x.font = '600 15px monospace';
    ['> overcontrol_rng.exe', '> loading auras... ok', '> luck: ???', '> hint: codes are', '  case-sensitive', '> _'].forEach((l, i) => x.fillText(l, 10, 24 + i * 24));
  });
}
// Small lights rising out of something and starting over: a brew, a fire, sparks. o: n, w (how wide), h (how high), size
export function rising(kit, x, y, z, color, o = {}) {
  const n = o.n || 14, w = o.w ?? 1.6, h = o.h || 3, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const obj = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: o.size || 0.5, map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: o.opacity ?? 0.9 })); obj.position.set(x, y, z); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), h + w); (o.parent || kit.root).add(obj);
  const p = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * w, y: Math.random() * h, z: (Math.random() - 0.5) * w, v: (0.5 + Math.random()) * (o.v || 1) }));
  kit.animate((dt, t, env) => { if (!obj.visible || Math.hypot(env.camPos.x - x, env.camPos.z - z) > 160) return; p.forEach((q, i) => { q.y += q.v * dt; if (q.y > h) q.y = 0; pos[i * 3] = q.x + Math.sin(t * 1.3 + i) * 0.15; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; }); geo.attributes.position.needsUpdate = true; });
  return obj;
}
// Puffs of smoke from a chimney: soft blocks that grow and fade
export function smoke(kit, x, y, z, o = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), a = g.createRadialGradient(16, 16, 1, 16, 16, 15); a.addColorStop(0, 'rgba(255,255,255,.8)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 32, 32); const tex = new THREE.CanvasTexture(c);
  const list = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: o.color || '#d9dde2', transparent: true, depthWrite: false })); kit.root.add(s); return { s, t: i / 6 }; });
  kit.animate((dt, t, env) => { if (Math.hypot(env.camPos.x - x, env.camPos.z - z) > 260) return; for (const p of list) { p.t = (p.t + dt * 0.11) % 1; p.s.position.set(x + p.t * p.t * 7, y + p.t * 13, z + Math.sin(p.t * 5 + x) * 0.8); p.s.scale.setScalar(1.8 + p.t * 5); p.s.material.opacity = Math.sin(Math.min(1, p.t * 1.6 + 0.08) * Math.PI) * 0.42; } });
}
// A ring of light on the ground that marks a fishing spot
export function spotRing(kit, x, y, z, color = '#4fd8ff', s = 1) {
  const m = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.08, z); m.renderOrder = 3; kit.root.add(m);
  kit.animate((dt, t) => { m.material.opacity = 0.45 + Math.sin(t * 2.5) * 0.25; m.scale.setScalar(s * (1 + Math.sin(t * 2.5) * 0.06)); });
  return m;
}
export function glow(kit, x, y, z, color, size, opacity = 0.6, parent) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.scale.set(size, size, 1); s.position.set(x, y, z); (parent || kit.root).add(s); return s;
}
// A rope between two points with bulbs on it (or little flags: o.flags)
export function strand(kit, a, b, sag, o = {}) {
  const n = o.n || Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (o.flags ? 2.1 : 3))), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t], cs = o.colors || ['#ffe2a0', '#ffd15c', '#ffb3d1', '#c9a2ff'];
  kit.tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(at), Array(7).fill(0.09), '#5b4a3c', { n: 3, shade: false, layer: 'detail' });
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n), c = cs[i % cs.length];
    if (o.flags) { const q = at(i / n), w = at((i + 0.86) / n); kit.quad(q, [p[0], p[1] - 1.5, p[2]], w, [(q[0] + w[0]) / 2, (q[1] + w[1]) / 2, (q[2] + w[2]) / 2], c, { both: true, layer: 'detail', sways: [0, 0.1, 0, 0] }); }
    else kit.box(p[0], p[1] - 0.62, p[2], 0.36, 0.5, 0.36, c, { studs: 'none', layer: 'detail', emit: o.on ? 0.45 : 0.1, night: 0.4, solid: false, shade: false });
  }
}
// A flag in the wind. (x, y, z): the top of its pole side; it flies towards +x.
export function flag(kit, x, y, z, w, h, a, b, o = {}) {
  const NX = 9, g = new THREE.PlaneGeometry(w, h, NX, 2), P = g.attributes.position, col = new Float32Array(P.count * 3), ca = new THREE.Color(a), cb = new THREE.Color(b), base = [];
  for (let i = 0; i < P.count; i++) { const k = (P.getX(i) + w / 2) / w, v = P.getY(i) / h; P.setX(i, k * w); P.setY(i, v * h * (1 - k * 0.22) - h / 2); base.push([P.getX(i), P.getY(i)]); const c = Math.floor(k * 4.99) % 2 ? ca : cb; col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: a, emissiveIntensity: 0.12 })); m.position.set(x, y, z); m.rotation.y = o.ry || 0; (o.parent || kit.root).add(m);
  kit.animate((dt, t, env) => { if (Math.hypot(env.camPos.x - x, env.camPos.z - z) > 420) return; for (let i = 0; i < P.count; i++) { const [bx, by] = base[i], k = bx / w; P.setZ(i, Math.sin(t * 3.1 - k * 6 + x) * k * h * 0.26); P.setY(i, by - k * h * 0.12 + Math.sin(t * 2.3 - k * 4) * k * h * 0.07); } P.needsUpdate = true; });
  return m;
}
// A tall soft beam of light into the sky, brightest at its foot. set(0 to 1) turns it up or down.
export function skyBeam(kit, x, y, z, color, r = 5, h = 340) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, k: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -p.xyz ); vH = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float k; uniform float t; varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float e = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.2 ), s = 0.85 + 0.15 * sin( vH * 46.0 - t * 2.2 ); gl_FragColor = vec4( mix( c, vec3( 1.0 ), e * 0.4 ), e * k * 0.62 * s * pow( 1.0 - vH, 1.3 ) * smoothstep( 0.0, 0.012, vH ) );\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, h, 28, 1, true), mat); m.position.set(x, y + h / 2, z); m.visible = false; m.renderOrder = 4; kit.root.add(m); let on = 0, want = 0;
  kit.animate((dt, t) => { on += (want - on) * (1 - Math.exp(-dt * 0.8)); m.visible = on > 0.01; mat.uniforms.k.value = on; mat.uniforms.t.value = t; });
  return { set(k) { want = k; }, get on() { return on; } };
}
