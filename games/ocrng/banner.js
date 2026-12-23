// The Overcontrol RNG banner on the Games page: the island itself in four layers that drift apart a little, and a player on
// the cliff who keeps rolling. It follows the game's shared clock (data.js), so it is night on the banner when it is night
// in the game, it snows when it snows there, and the auras are drawn from the same lists the game uses.
// The pictures in banner/ were made from the game's real map: <biome>-<day|night>-<sky|far|mid|near|me>.webp, 440 high.
// script.js's mountGameHubs() loads this file and calls start(button). script.js's functions are reached by name.
import { AURAS, WEATHERS, tierOf, isSpecial, fmt, fmtTime, timeOfDay, weatherAt, weatherEndsAt, jesterHere, JESTER_EVERY_MS, JESTER_STAYS_MS } from './data.js';

const DIR = new URL('./banner/', import.meta.url).href, H = 440, TAU = Math.PI * 2;
// Everything below counts in the pictures' own pixels. The near picture hangs on the player's feet, the rest on its middle.
const FEET = [868.8, 360.8], ME = [728, 64, 289, 317], LAMP = [1054.3, 180.2], TENT = [1021, 199], STUD = 40.5, EYE = 5.4, CAM = 19.5;
const FALL = [955, 118, 40, 250], FALL_EDGE = [[966, 127], [990, 127], [990, 246], [987, 290], [979, 322], [972, 356], [956, 356], [956, 251], [966, 249]];   // the waterfall in the far picture: its box, its outline
const BLOCKED = a => isSpecial(a) || (a.only && a.only.weather === 'limbo') || a.name.length > 15;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => 1 - Math.pow(1 - clamp(x), 3);
const still = () => (typeof fxStill === 'function' ? fxStill() : matchMedia('(prefers-reduced-motion: reduce)').matches);
const clock = () => (typeof serverNow === 'function' ? serverNow() : Date.now());

// ---------------- pictures ----------------
const pics = new Map();
function pic(name) {
  if (!pics.has(name)) pics.set(name, new Promise((ok, bad) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => { pics.delete(name); bad(new Error(name)); }; i.src = `${DIR}${name}.webp`; }));
  return pics.get(name);
}
const sceneName = (weather, time) => (weather === 'starfall' || weather === 'pumpkinmoon' ? weather : `${weather === 'windy' || weather === 'limbo' || !WEATHERS[weather] ? 'clear' : weather}-${time}`);
const blobs = new Map();
function blob(color) {   // a soft round dot in one colour, drawn once
  let c = blobs.get(color); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.fillStyle = color; g.fillRect(0, 0, 1, 1); const [R, G, B] = g.getImageData(0, 0, 1, 1).data; g.clearRect(0, 0, 1, 1);
  [[0, 1], [0.25, 0.75], [0.6, 0.18], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(${R},${G},${B},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 48, 48);
  blobs.set(color, c); return c;
}
const hue = h => `hsl(${Math.round(h * 24) * 15 % 360} 100% 62%)`;
const dim = c => { const n = parseInt(String(c).slice(1), 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; };

// ---------------- an aura, drawn flat from the same layers the game builds in 3D (avatar.js) ----------------
// p(x, y, z): studs around the player's feet (z towards you) to a place on the canvas and how big a stud is there.
const DOTS = { motes: 24, rainbow: 24, flames: 40, fall: 24, sparkle: 30, spiral: 50 };
function spawn(s, m, first) {
  const p = { ph: rnd(0, TAU), a: rnd(0, TAU), life: 0 };
  if (m === 'motes' || m === 'rainbow') Object.assign(p, { r: rnd(0.9, 2.4), y: first ? rnd(0, 5.5) : 0, vy: rnd(0.4, 1.1), va: rnd(-0.6, 0.6) });
  else if (m === 'flames') { p.max = rnd(0.7, 1.4); Object.assign(p, { r: rnd(0, s.big ? 1.9 : 1.3), y: first ? rnd(0, 3) : rnd(0, 0.3), vy: rnd(2, s.big ? 5 : 3.6), life: first ? rnd(0, p.max) : 0 }); }
  else if (m === 'fall') Object.assign(p, { r: rnd(0.3, 2.6), y: first ? rnd(0, 7) : rnd(6.2, 7.5), vy: -(s.rain ? rnd(8, 11) : s.code ? rnd(2.5, 4) : s.drip ? rnd(1.6, 2.6) : rnd(0.7, 1.4)), sway: rnd(0.5, 1.5) });
  else if (m === 'sparkle') Object.assign(p, { r: rnd(0.5, 2.6), y: rnd(0.4, 5.8), tw: rnd(1.2, 3.4) });
  else Object.assign(p, { y: first ? rnd(0, 6) : 0, vy: rnd(1, 2.2) * (s.fast ? 1.8 : 1), r: s.galaxy ? rnd(0.3, 3.2) : (s.wide ? 2.4 : 1.6) + rnd(-0.2, 0.2) });
  return p;
}
function layer(s) {
  const t = s.t;
  if (DOTS[t]) {
    const n = Math.min(60, Math.round((s.n || DOTS[t]) * (s.big ? 1.4 : 1))), list = Array.from({ length: n }, (_, i) => Object.assign(spawn(s, t, true), { i }));
    const size = (s.size || (t === 'flames' ? 0.55 : t === 'fall' && s.rain ? 0.25 : 0.42)) * 1.25;
    return (g, P, T, dt, front, k) => list.forEach(p => {
      if (!front) {   // (moved once per frame, drawn in the half it is in)
        if (t === 'motes' || t === 'rainbow') { p.y += p.vy * dt; p.a += p.va * dt + (s.orbit ? dt * 1.5 : 0); if (p.y > 5.8) Object.assign(p, spawn(s, t)); p.k = clamp(p.y / 0.6) * clamp((5.8 - p.y) / 1.2); }
        else if (t === 'flames') { p.life += dt; if (p.life > p.max) Object.assign(p, spawn(s, t)); p.y += p.vy * dt; p.k = 1 - p.life / p.max; }
        else if (t === 'fall') { p.y += p.vy * dt; if (p.y < 0) Object.assign(p, spawn(s, t)); p.k = 1; }
        else if (t === 'sparkle') { p.k = Math.max(0, Math.sin(T * p.tw + p.ph)) ** 2; }
        else if (!s.galaxy) { p.y += p.vy * dt; if (p.y > 6.2) Object.assign(p, spawn(s, t)); p.k = clamp(p.y / 0.5) * clamp(6.2 - p.y); } else p.k = 1;
      }
      let a = p.a, r = p.r, y = p.y;
      if (t === 'flames') r *= 0.4 + 0.6 * p.k; else if (t === 'spiral') { if (s.galaxy) { a = p.a * 0.2 + p.i % 3 * 2.094 + r * 0.9 - T * 0.8; y = 2.6; } else a = p.a + y * 1.4 + T * (s.fast ? 3 : 1.6); }
      const sway = t === 'fall' && !s.rain && !s.code && !s.drip ? Math.sin(T * p.sway + p.ph) * 0.35 : 0, z = Math.sin(a) * r;
      if (z >= 0 !== front) return;
      const [x0, y0, m] = P(Math.cos(a) * r * k + sway, y, z * k), c = t === 'rainbow' ? hue(T * 0.25 + p.i / n) : s.bw ? (p.i % 2 ? '#ffffff' : '#050505') : t === 'flames' && p.k < 0.5 ? s.c2 || s.c : s.c, d = size * m * (t === 'flames' ? 0.7 + p.k * 0.6 : 1);
      g.globalAlpha = p.k * k * (s.dark ? 0.6 : 0.95);
      if (s.rain) { g.fillStyle = c; g.fillRect(x0, y0 - m * 0.35, Math.max(1, m * 0.045), m * 0.7); } else g.drawImage(blob(c), x0 - d / 2, y0 - d / 2, d, d);
    });
  }
  if (t === 'glow') return (g, P, T, dt, front, k) => { if (front) return; const [x, y, m] = P(0, 2.6, -0.5), d = s.s * 2.3 * m * (0.6 + 0.4 * k); g.globalAlpha = k * (0.42 + Math.sin(T * 1.6) * 0.08); g.drawImage(blob(s.c), x - d / 2, y - d / 2, d, d); };
  if (t === 'ring') return (g, P, T, dt, front, k) => {   // lies on the ground: a circle seen almost from the side
    if (front) return; const r = (s.r || 2) * (0.35 + 0.65 * k), [x, y, m] = P(0, 0.08, 0), tilt = 0.29;
    g.save(); g.translate(x, y); g.scale(1, tilt); g.rotate(T * (s.half ? 0.9 : 0.6) * 0.6); g.globalAlpha = k * (0.8 + Math.sin(T * 2.2) * 0.12);
    const arc = (R, w, c, a0 = 0, a1 = TAU) => { g.strokeStyle = c; g.lineWidth = w * m; g.beginPath(); g.arc(0, 0, R * m, a0, a1); g.stroke(); };
    if (s.half) { arc(r * 0.86, 0.16, '#ffffff', -Math.PI / 2, Math.PI / 2); arc(r * 0.86, 0.16, '#0a0a0a', Math.PI / 2, Math.PI * 1.5); arc(r * 0.72, 0.05, 'rgba(255,255,255,.8)'); }
    else { g.globalAlpha *= 0.35; arc(r * 0.86, 0.42, s.c); g.globalAlpha /= 0.35; arc(r * 0.86, 0.13, s.c); }
    if (s.runes) { g.fillStyle = s.half ? '#ffffff' : s.c; for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); g.translate(0, -r * 0.6 * m); g.fillRect(-0.04 * m, -0.1 * m, 0.08 * m, 0.2 * m); g.fillRect(-0.1 * m, -0.03 * m, 0.2 * m, 0.06 * m); g.restore(); } }
    if (s.rays) { g.strokeStyle = s.c; g.lineWidth = 0.07 * m; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = Math.cos(a) * m, n = Math.sin(a) * m; g.moveTo(c * r, n * r); g.lineTo(c * r * 1.13, n * r * 1.13); } g.stroke(); }
    g.restore();
  };
  if (t === 'halo') return (g, P, T, dt, front, k) => {
    const r = (s.r || 0.75) * (0.3 + 0.7 * k), [x, y, m] = P(0, 5.85 + Math.sin(T * 1.6) * 0.07 + (1 - k) * 1.2, 0); g.globalAlpha = k;
    if (!front) {
      if (s.eclipse) { const d = r * 5 * m; g.drawImage(blob(s.c), x - d / 2, y - 0.6 * m - d / 2, d, d); g.fillStyle = '#000'; g.beginPath(); g.arc(x, y - 0.6 * m, r * 0.8 * m, 0, TAU); g.fill(); }
      const d = r * 3.2 * m; g.globalAlpha = k * 0.6; g.drawImage(blob(s.c), x - d / 2, y - d / 2, d, d); g.globalAlpha = k;
    }
    g.strokeStyle = s.c; g.lineWidth = Math.max(1.4, 0.13 * m); g.beginPath(); g.ellipse(x, y, r * m, r * 0.2 * m, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
    if (front && s.crown) { g.fillStyle = s.c; for (let i = 0; i < 5; i++) { const a = Math.PI * (i + 0.5) / 5, X = x + Math.cos(a) * r * m, Y = y + Math.sin(a) * r * 0.2 * m; g.beginPath(); g.moveTo(X - 0.1 * m, Y); g.lineTo(X, Y - 0.46 * m); g.lineTo(X + 0.1 * m, Y); g.fill(); } }
    if (front && s.horns) { g.fillStyle = s.c; for (const e of [-1, 1]) { const X = x + e * 0.5 * m, Y = y + 0.42 * m; g.beginPath(); g.moveTo(X - 0.16 * m, Y); g.quadraticCurveTo(X + e * 0.3 * m, Y - 0.2 * m, X + e * 0.26 * m, Y - 0.78 * m); g.quadraticCurveTo(X + e * 0.02 * m, Y - 0.4 * m, X + 0.16 * m, Y); g.fill(); } }
    if (front && s.eye) { const d = 0.9 * m; g.drawImage(blob('#ffffff'), x - d / 2, y - 0.55 * m - d / 2, d, d); }
  };
  if (t === 'pillar') return (g, P, T, dt, front, k) => {
    const w = (s.tall ? 1.3 : 1) * (0.2 + 0.8 * k), [x, y, m] = P(0, 0, 0), h = (s.tall ? 11 : 9) * m * k, gr = g.createLinearGradient(0, y, 0, y - h);
    gr.addColorStop(0, s.c); gr.addColorStop(1, s.c + '00'); g.fillStyle = gr; g.globalAlpha = k * (front ? 0.2 : 0.42) * (1 + Math.sin(T * 2) * 0.16);
    g.beginPath(); g.moveTo(x - w * m, y - h); g.lineTo(x - w * 1.12 * m, y); g.ellipse(x, y, w * 1.12 * m, w * 0.3 * m, 0, Math.PI, 0, true); g.lineTo(x + w * m, y - h); g.fill();
  };
  if (t === 'crystals') return (g, P, T, dt, front, k) => {
    const z0 = (s.size || 0.28) * 1.35; for (let i = 0; i < s.n; i++) {
      const a = T * 0.9 + i / s.n * TAU, z = Math.sin(a) * 1.9; if (z >= 0 !== front) continue;
      const [x, y, m] = P(Math.cos(a) * 1.9 * k, 2.6 + Math.sin(T * 1.6 + i) * 0.45, z * k), w = z0 * m * (0.55 + 0.35 * Math.abs(Math.cos(T + i))), h = z0 * 1.6 * m; g.globalAlpha = k;
      g.fillStyle = s.c; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x, y + h); g.lineTo(x - w, y); g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - w, y); g.lineTo(x - w * 0.1, y); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y); g.lineTo(x - w * 0.1, y); g.fill();
    }
  };
  if (t === 'orbit') return (g, P, T, dt, front, k) => {
    const r = (s.r || 2) * k, d0 = (s.size || 0.2) * 2, v = s.trail ? 2.2 : 1.4, dot = (a, y, d, al, core) => { const z = Math.sin(a) * r; if (z >= 0 !== front) return; const [x, Y, m] = P(Math.cos(a) * r, y, z); g.globalAlpha = al * k; const b = d * m * (core ? 2.6 : 1); g.drawImage(blob(s.c), x - b / 2, Y - b / 2, b, b); if (core) { g.fillStyle = dim(s.c) > 0.3 ? '#ffffff' : s.c; g.globalAlpha = k * 0.92; g.beginPath(); g.arc(x, Y, d * m * 0.42, 0, TAU); g.fill(); } };
    if (s.trail) for (let j = 22; j > 0; j--) { const a = T * v - j * 0.07 + (s.phase || 0); dot(a, 2.7 + Math.sin(a * 2) * 0.3, d0 * 1.5, (1 - j / 23) * 0.7); }
    for (let i = 0; i < s.n; i++) { const a = T * v + i / s.n * TAU + (s.phase || 0); dot(a, 2.7 + (s.bob ? Math.sin(T * 2.4 + i) * 0.8 : Math.sin(a * 2) * 0.3), d0, 1, true); }
  };
  if (t === 'wings') return (g, P, T, dt, front, k) => {
    if (front) return; const q = s.big ? 1.45 : 1.08; g.fillStyle = s.c;
    for (let p = 0; p < (s.many ? 2 : 1); p++) for (const e of [-1, 1]) {
      const [x, y, m] = P(e * 0.25, 3.5 - p * 1.1, -0.65), open = (0.72 + Math.sin(T * 1.7 + p) * 0.2) * (0.15 + 0.85 * k);
      g.save(); g.translate(x, y); g.scale(e * open * q * m, q * m * (p ? 0.8 : 1)); g.globalAlpha = k * (dim(s.c) < 0.2 ? 0.95 : 0.85);
      for (let i = 0; i < 7; i++) { const a = 0.62 - i * 0.27, L = 2.5 - Math.abs(i - 4.4) * 0.2; g.save(); g.translate(0, i * 0.09); g.rotate(-a); g.beginPath(); g.moveTo(0, -0.1); g.quadraticCurveTo(L * 0.6, -0.3, L, 0); g.quadraticCurveTo(L * 0.55, 0.22, 0, 0.14); g.fill(); g.restore(); g.globalAlpha *= 0.93; }
      g.restore();
    }
  };
  if (t === 'cubes') { const list = Array.from({ length: s.n }, () => ({ a: rnd(0, TAU), r: rnd(1.2, 2.6), y: rnd(-2, 2.6), s: rnd(0.4, 1.1) })); return (g, P, T, dt, front, k) => list.forEach(u => {
    const a = u.a + T * u.s, z = Math.sin(a) * u.r; if (z >= 0 !== front) return; const [x, y, m] = P(Math.cos(a) * u.r * k, 2.6 + u.y + Math.sin(T * u.s * 2) * 0.3, z * k), d = 0.32 * m;
    g.save(); g.translate(x, y); g.rotate(T * u.s + u.a); g.globalAlpha = k * 0.95; g.fillStyle = s.c; g.fillRect(-d / 2, -d / 2, d, d); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-d / 2, -d / 2, d, d * 0.3); g.restore();
  }); }
  if (t === 'bolts') { let pts = null, next = 0; return (g, P, T, dt, front, k) => {
    if (!front) { if (T > next) { next = T + rnd(0.25, 0.8); const a = rnd(0, TAU), r = rnd(1, 2.4); pts = { z: Math.sin(a) * r, at: T, p: Array.from({ length: 10 }, (_, i) => [Math.cos(a) * r + rnd(-0.35, 0.35), 6 - i * 0.65]) }; } }
    if (!pts || pts.z >= 0 !== front) return; const f = 1 - (T - pts.at) / 0.3; if (f <= 0) return;
    g.strokeStyle = s.c; g.globalAlpha = f * k; g.lineJoin = 'round'; for (const w of [0.14, 0.05]) { g.beginPath(); let m = 1; pts.p.forEach(([x, y], i) => { const q = P(x, y, pts.z); m = q[2]; g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); g.lineWidth = w * m; g.stroke(); g.strokeStyle = '#ffffff'; }
  }; }
  if (t === 'yinyang') return (g, P, T, dt, front, k) => {
    const r = (s.r || 2.4) * k, size = s.huge ? 0.95 : s.big ? 0.42 : 0.32, v = s.huge ? 1.15 : 1.9;
    for (const white of [true, false]) for (let j = 26; j >= 0; j--) {
      const a = T * v - j * 0.06 + (white ? 0 : Math.PI), z = Math.sin(a) * r; if (z >= 0 !== front) continue; const [x, y, m] = P(Math.cos(a) * r, 2.7 + Math.sin(a * 2) * (s.huge ? 0.9 : 0.5), z);
      if (j) { const d = size * 2.2 * m * (1 - j / 34); g.globalAlpha = k * (1 - j / 27) * 0.6; g.drawImage(blob(white ? '#ffffff' : '#050505'), x - d / 2, y - d / 2, d, d); continue; }
      g.globalAlpha = k; if (white) { const d = size * 5 * m; g.globalAlpha = k * 0.6; g.drawImage(blob('#ffffff'), x - d / 2, y - d / 2, d, d); g.globalAlpha = k; } else { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x, y, size * 1.16 * m, 0, TAU); g.fill(); }
      g.fillStyle = white ? '#ffffff' : '#050505'; g.beginPath(); g.arc(x, y, size * m, 0, TAU); g.fill();
    }
  };
  return null;
}

// ---------------- the air: weather, birds, fireflies ----------------
// Each one gets (g, w, h, T, dt, u) every frame: u is one picture pixel on the canvas.
const flock = (n, make) => { let list = null, W = 0; return (w, h) => { if (!list || Math.abs(W - w) > 40) { W = w; list = Array.from({ length: n }, (_, i) => make(w, h, i)); } return list; }; };
function falling({ n, vy, vx = 0, len = 0, size = [1, 2], color, sway = 0, alpha = 1 }) {
  const all = flock(n, (w, h) => ({ x: rnd(-0.1, 1.1) * w, y: rnd(0, h), z: rnd(0.45, 1), ph: rnd(0, TAU) }));
  return (g, w, h, T, dt, u) => {
    const list = all(w, h);
    for (const p of list) {
      p.y += vy * p.z * dt * u; p.x += vx * p.z * dt * u; if (p.y > h + 6) { p.y = -8; p.x = rnd(-0.1, 1.1) * w; } if (p.y < -9) { p.y = h + 5; p.x = rnd(-0.1, 1.1) * w; } if (p.x > w * 1.1) p.x = -w * 0.1; if (p.x < -w * 0.1) p.x = w * 1.1;
      const x = p.x + Math.sin(T * 0.7 + p.ph) * sway * u, d = (size[0] + (size[1] - size[0]) * p.z) * u; g.globalAlpha = alpha * (0.35 + 0.65 * p.z);
      if (len) { g.strokeStyle = color; g.lineWidth = d; g.beginPath(); g.moveTo(x, p.y); g.lineTo(x - vx / vy * len * p.z * u, p.y - len * p.z * u); g.stroke(); } else g.drawImage(blob(color), x - d, p.y - d, d * 2, d * 2);
    }
  };
}
function drifting({ n, color, from = [0.45, 0.35], to = [1, 0.98], size = [2, 5], speed = 0.25, up = 0, twinkle = 1.4 }) {   // slow lights that wander: fireflies, embers, motes
  const all = flock(n, (w, h, i) => ({ x: rnd(from[0], to[0]), y: rnd(from[1], to[1]), ph: rnd(0, TAU), z: rnd(0.5, 1), c: Array.isArray(color) ? color[i % color.length] : color }));
  return (g, w, h, T, dt, u) => { for (const p of all(w, h)) {
    if (up) { p.y -= up * p.z * dt / 100; if (p.y < -0.03) { p.y = 1.03; p.x = rnd(from[0], to[0]); } }
    const x = (p.x + Math.sin(T * speed * p.z + p.ph) * 0.02) * w, y = (p.y + Math.cos(T * speed * 1.3 * p.z + p.ph * 2) * 0.05) * h, d = (size[0] + (size[1] - size[0]) * p.z) * u;
    g.globalAlpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(T * twinkle * p.z + p.ph)); g.drawImage(blob(p.c), x - d, y - d, d * 2, d * 2);
  } };
}
const chunks = (colors, n = 9) => { const all = flock(n, (w, h, i) => ({ x: rnd(0.3, 0.98), y: rnd(0.06, 0.8), ph: rnd(0, TAU), z: rnd(0.4, 1), c: colors[i % colors.length] })); return (g, w, h, T, dt, u) => { for (const p of all(w, h)) { g.save(); g.translate(p.x * w + Math.sin(T * 0.3 + p.ph) * 12 * u, (p.y + Math.sin(T * 0.4 + p.ph) * 0.03) * h); g.rotate(T * 0.25 * p.z + p.ph); const d = (5 + 7 * p.z) * u; g.globalAlpha = 0.9; g.fillStyle = p.c; g.fillRect(-d / 2, -d / 2, d, d); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-d / 2, -d / 2, d, d * 0.3); g.restore(); } }; };
const leaves = colors => { const all = flock(16, (w, h, i) => ({ x: rnd(0, 1) * w, y: rnd(0.05, 0.95) * h, ph: rnd(0, TAU), z: rnd(0.5, 1), c: colors[i % colors.length] })); return (g, w, h, T, dt, u) => { for (const p of all(w, h)) { p.x += (70 + 60 * p.z) * dt * u; if (p.x > w + 12) { p.x = -12; p.y = rnd(0.05, 0.9) * h; } const y = p.y + Math.sin(T * 1.3 * p.z + p.ph) * 14 * u; g.save(); g.translate(p.x, y); g.rotate(T * 1.6 * p.z + p.ph); g.scale(1, 0.35 + 0.5 * Math.abs(Math.sin(T * 1.9 + p.ph))); g.globalAlpha = 0.95; g.fillStyle = p.c; const d = (4 + 4 * p.z) * u; g.beginPath(); g.moveTo(-d, 0); g.quadraticCurveTo(0, -d * 0.9, d, 0); g.quadraticCurveTo(0, d * 0.9, -d, 0); g.fill(); g.restore(); } }; };
function birds() {
  let gone = rnd(1, 5), t0 = 0, list = null;
  return (g, w, h, T, dt, u) => {
    if (!list) { if (T < gone) return; t0 = T; const y = rnd(0.1, 0.26), dir = Math.random() < 0.5 ? 1 : -1; list = Array.from({ length: 3 + (Math.random() * 3 | 0) }, (_, i) => ({ x: -i * 0.03 - rnd(0, 0.014), y: y + (i % 2 ? 1 : -1) * i * 0.016, ph: rnd(0, 2), dir })); }
    const k = (T - t0) / 24; if (k > 1.2) { list = null; gone = T + rnd(8, 22); return; }
    g.strokeStyle = 'rgba(28,38,58,.82)'; g.lineWidth = 1.7 * u; g.lineCap = 'round'; g.globalAlpha = 1;
    for (const b of list) { const q = 0.36 + (k + b.x) * 0.66, x = (b.dir > 0 ? q : 1.36 - q) * w, y = (b.y + Math.sin(k * 9 + b.ph) * 0.012) * h, f = Math.sin(T * 7 + b.ph) * (Math.sin(T * 0.8 + b.ph) > -0.3 ? 1 : 0.15), s = 6 * u; if (x < w * 0.36 || x > w * 1.05) continue; g.beginPath(); g.moveTo(x - s, y - f * s * 0.55); g.quadraticCurveTo(x - s * 0.4, y - s * 0.35, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.35, x + s, y - f * s * 0.55); g.stroke(); }
  };
}
function stars(many) {   // a few that twinkle, and now and then one that falls
  const all = flock(many ? 34 : 20, () => ({ x: rnd(0.36, 1), y: rnd(0.02, 0.36), ph: rnd(0, TAU), z: rnd(0.4, 1) })); const shots = []; let next = many ? 0.5 : rnd(4, 10);
  return (g, w, h, T, dt, u) => {
    for (const p of all(w, h)) { const d = (1.1 + 1.3 * p.z) * u; g.globalAlpha = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(T * p.z * 1.3 + p.ph)); g.drawImage(blob('#ffffff'), p.x * w - d, p.y * h - d, d * 2, d * 2); }
    if (T > next) { next = T + (many ? rnd(0.7, 1.8) : rnd(9, 20)); shots.push({ t: T, x: rnd(0.42, 1.05) * w, y: rnd(-0.04, 0.2) * h, l: rnd(60, 120) * u, d: many ? 1.5 : 0.9 }); }
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], k = (T - s.t) / s.d; if (k >= 1) { shots.splice(i, 1); continue; } const x = s.x - s.l * 2.2 * k, y = s.y + s.l * 1.1 * k, gr = g.createLinearGradient(x, y, x + s.l * 0.8, y - s.l * 0.4); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, 'rgba(190,215,255,0)'); g.globalAlpha = Math.sin(k * Math.PI); g.strokeStyle = gr; g.lineWidth = 2 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s.l * 0.8, y - s.l * 0.4); g.stroke(); }
  };
}
const FLIES = () => drifting({ n: 12, color: ['#ffe27a', '#d8ff8a'], from: [0.52, 0.5], to: [1, 0.96], size: [2, 4.5], speed: 0.4 });
// back: drawn between the sky and the hills. front: over everything.
const AIR = {
  clear: night => (night ? { back: [stars()], front: [FLIES()] } : { back: [birds()] }),
  windy: night => ({ back: [night ? stars() : birds()], front: [leaves(['#7fc14b', '#d9b13f', '#5aa53f'])] }),
  rain: () => ({ front: [falling({ n: 110, vy: 560, vx: -90, len: 26, size: [0.7, 1.5], color: '#cfe4ff', alpha: 0.6 })] }),
  snow: () => ({ front: [falling({ n: 90, vy: 30, vx: 6, size: [1.6, 5], color: '#ffffff', sway: 16 })] }),
  sandstorm: () => ({ front: [falling({ n: 80, vy: 36, vx: 460, len: 5, size: [0.8, 1.8], color: '#fff0c9', alpha: 0.55 })] }),
  hell: () => ({ front: [drifting({ n: 34, color: ['#ffb347', '#ff7a2b', '#ffe08a'], from: [0.3, 0], to: [1, 1], size: [1.6, 4], up: 9, speed: 0.6 })] }),
  heaven: () => ({ back: [birds()], front: [drifting({ n: 26, color: '#ffffff', from: [0.3, 0], to: [1, 1], size: [2.5, 6], up: 3, twinkle: 0.8 })] }),
  corruption: () => ({ front: [drifting({ n: 28, color: ['#c07bff', '#2a0a3d'], from: [0.3, 0], to: [1, 1], size: [2.5, 6], up: 6 })] }),
  null: () => ({ front: [chunks(['#0c0c0c', '#f2f2f2'])] }), glitched: () => ({ front: [chunks(['#ff2fb3', '#19ffd2', '#fff35c'], 12)] }),
  graveyard: () => ({ front: [drifting({ n: 14, color: '#dfe9e4', from: [0.3, 0.6], to: [1, 0.95], size: [16, 34], speed: 0.18, twinkle: 0.3 })] }),
  bloodrain: () => ({ front: [falling({ n: 100, vy: 520, vx: -60, len: 24, size: [0.8, 1.7], color: '#ff4a4a', alpha: 0.65 })] }),
  starfall: () => ({ back: [stars(true)], front: [FLIES()] }),
  pumpkinmoon: () => ({ back: [stars()], front: [drifting({ n: 18, color: ['#ffa53d', '#ff7a1f'], from: [0.35, 0.3], to: [1, 0.96], size: [2, 5], up: 2 })] }),
};

// ---------------- the banner ----------------
export function start(btn) {
  if (btn._ocBanner) return; btn._ocBanner = true;
  const art = btn.querySelector('.fgb-art'), nowEl = btn.querySelector('.fgb-now'), count = btn.querySelector('.fgb-count');
  if (count) count.textContent = AURAS.filter(a => !a.only || (!a.only.boss && !a.only.legacy)).length;
  art.innerHTML = '<span class="fgb-stage"></span><canvas class="fgb-top"></canvas><span class="fgb-tag"><b></b><i></i></span><span class="fgb-shade"></span>';
  const stage = art.querySelector('.fgb-stage'), cv = art.querySelector('.fgb-top'), g = cv.getContext('2d'), tag = art.querySelector('.fgb-tag'), tagName = tag.querySelector('b'), tagOdds = tag.querySelector('i');
  let w = 0, h = 0, dpr = 1, seen = false, frame = 0, last = 0, T = 0, tick = 0, world = {}, shown = null, coming = '', stack = null, calm = still();
  let mx = 0, my = 0, tx = 0, ty = 0, tagW = 0, me = null, meBorn = 0, air = {}, night = false, lastRead = -1e9;
  const roll = { phase: 'wait', at: 1.6, i: 0, aura: null, layers: [], a0: 0, out: 0, hop: 0 };

  function size() {
    if (!art.clientWidth) return;
    w = art.clientWidth; h = art.clientHeight; dpr = Math.min(2, (window.devicePixelRatio || 1) * (art.getBoundingClientRect().width / w || 1));   // (Frixion can be scaled up)
    for (const c of [cv, stack && stack.air]) if (c) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    place(); if (calm) draw(0);
  }
  // Where everything stands. The near layer hangs on the player's feet, at 84% of the width; the island is centred.
  function geo() {
    const s = h / H, s0 = Math.max(s, (w + 44) / 1760), x = w * (w / h > 2.6 ? 0.84 : 0.76), k = h / 216, d = calm ? 0 : Math.sin(T * 0.12);
    return { s, s0, k, x: x + d * 9 * k + mx * 11, y: FEET[1] * s + my * 3, near: x - FEET[0] * s + d * 9 * k + mx * 11, mid: (w - 1760 * s0) / 2 + d * 6 * k + mx * 7, far: (w - 1760 * s0) / 2 + d * 2.5 * k + mx * 3, sky: (w - 2200 * s0) / 2 + Math.sin(calm ? 0 : T * 0.021) * Math.min(Math.max(0, (2200 * s0 - w) / 2 - 20), 90 * k) + mx * 1.5, top: (h - H * s0) * 0.45 };
  }
  // When the banner first shows, the island settles back and the cliff rises in front of it. After that they only drift.
  function place() {
    if (!stack || !w) return; const q = geo();
    const set = (el, x, y, width, wait, rise, big) => { const e = calm ? 1 : ease((T - stack.t0 - wait) / 1.4); el.style.width = `${width.toFixed(1)}px`; el.style.transform = `translate3d(${x.toFixed(2)}px,${(y + (1 - e) * rise * q.k).toFixed(2)}px,0)${e < 1 && big ? ` scale(${(1 + (1 - e) * big).toFixed(4)})` : ''}`; el.style.opacity = clamp(e * 1.6); };
    set(stack.sky, q.sky, q.top, 2200 * q.s0, 0, 0); set(stack.far, q.far, q.top + my, 1760 * q.s0, 0.1, 0, 0.07); set(stack.mid, q.mid, q.top + my * 2, 1760 * q.s0, 0.3, 0, 0.16); set(stack.near, q.near, my * 3, 1540 * q.s, 0.6, 130);
    tag.style.transform = `translate(${Math.min(q.x, w - tagW / 2 - 8).toFixed(1)}px,${(q.y - 5.95 * STUD * q.s).toFixed(1)}px) translate(-50%,-100%)`;
  }

  // ---- which scene ----
  async function scene() {
    const now = clock(), time = timeOfDay(now, world), weather = weatherAt(now, world), name = sceneName(weather, time), jester = jesterHere(now, world);
    const text = jester ? `The Jester is here, ${fmtTime(Math.max((world.jesterUntil || 0) - now, JESTER_STAYS_MS - now % JESTER_EVERY_MS))} left`
      : weather !== 'clear' && WEATHERS[weather] ? `${WEATHERS[weather].name} biome, ${fmtTime(weatherEndsAt(now, world) - now)} left` : '';
    if (nowEl.textContent !== text) nowEl.textContent = text;
    if (stack) stack.beam.classList.toggle('on', jester);
    const key = `${name}|${weather}`; if (key === shown || key === coming) return; coming = key;
    try {
      const [sky, far, mid, near, mine] = await Promise.all(['sky', 'far', 'mid', 'near', 'me'].map(p => pic(`${name}-${p}`)));
      if (coming !== key) return;
      const old = stack, el = document.createElement('span'); el.className = 'fgb-scene';
      const add = im => { const l = document.createElement('span'), i = new Image(); l.className = 'fgb-l'; i.src = im.src; i.alt = ''; i.draggable = false; l.appendChild(i); el.appendChild(l); return l; };
      const canvas = (to, cls) => { const c = document.createElement('canvas'); c.className = cls; to.appendChild(c); return c; }, pct = (n, of) => `${(n / of * 100).toFixed(3)}%`;
      stack = { el, sky: add(sky), air: canvas(el, 'fgb-air'), far: add(far), t0: old ? T - 9 : T };
      stack.fall = canvas(stack.far, 'fgb-fall'); stack.fall.width = FALL[2] * 2; stack.fall.height = FALL[3] * 2;
      Object.assign(stack.fall.style, { left: pct(FALL[0], 1760), top: pct(FALL[1], H), width: pct(FALL[2], 1760), height: pct(FALL[3], H) });
      stack.beam = document.createElement('i'); stack.beam.className = 'fgb-beam'; Object.assign(stack.beam.style, { left: pct(TENT[0], 1760), height: pct(TENT[1], H) }); stack.beam.classList.toggle('on', jester);
      stack.mid = add(mid); stack.mid.prepend(stack.beam); stack.near = add(near); stage.appendChild(el);
      if (old) { const end = () => old.el.remove(); el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 1 : 1600, easing: 'ease' }).finished.then(end, end); } else meBorn = T + 1.15;
      me = mine; shown = key; coming = ''; night = time === 'night'; air = (AIR[weather] || AIR.clear)(night); shade(mid); btn.classList.add('fgb-on'); size();
      if (calm) { settle(); draw(0); }
    } catch (e) { if (coming === key) coming = ''; }
  }
  // the dark side behind the text takes its colour from the scene
  function shade(im) {
    const c = document.createElement('canvas'); c.width = 8; c.height = 4; const q = c.getContext('2d'); q.drawImage(im, 0, 40, 600, 380, 0, 0, 8, 4); const d = q.getImageData(0, 0, 8, 4).data; let r = 0, G = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; r += d[i] * a; G += d[i + 1] * a; b += d[i + 2] * a; n += a; } if (!n) return;
    const m = 30 / Math.max(30, (r + G + b) / n / 3), f = v => Math.round(v / n * m); btn.style.setProperty('--fgb-ink', `${f(r)}, ${f(G)}, ${f(b)}`);
  }

  // ---- rolling ----
  function pool() { const now = clock(), time = timeOfDay(now, world), weather = weatherAt(now, world); return AURAS.filter(a => !BLOCKED(a) && (!a.only || ((!a.only.time || a.only.time === time) && (!a.only.weather || a.only.weather === weather)))); }
  // (every tier gets its turn here; in the game the rare ones really are that rare)
  function pick() { const all = pool(), tiers = [...new Set(all.map(a => tierOf(a.rarity).id))], id = tiers[Math.floor(Math.random() * tiers.length)], list = all.filter(a => tierOf(a.rarity).id === id && a !== roll.aura); return list[Math.floor(Math.random() * list.length)] || all[0]; }
  function say(a, landed) {
    const t = a.title || {}, tier = tierOf(a.rarity), style = t.bw ? 'bw' : t.rainbow ? 'rainbow' : t.gold ? 'gold' : t.violet ? 'violet' : '';
    tagName.textContent = a.name; tagName.className = style || (dim(a.c) < 0.22 ? 'dark' : ''); tagName.style.color = style ? '' : a.c;
    tagOdds.innerHTML = `1 in ${fmt(a.rarity)} <em class="t-${tier.id}">${tier.id[0].toUpperCase() + tier.id.slice(1)}</em>`; tag.classList.add('on'); tag.classList.toggle('land', !!landed); tagW = tag.offsetWidth;
  }
  const wear = (a, more) => { Object.assign(roll, { phase: 'show', aura: a, layers: a.fx.map(s => ({ s, f: layer(s) })).filter(x => x.f) }, more); say(a, true); };
  const settle = () => wear(pool().find(x => x.id === 'sapphire') || pick(), { a0: -99, at: T + 1e9, hop: 0 });   // the still version: one aura, already on
  function rolling() {
    if (T < roll.at || T < meBorn + 0.7) return;
    if (roll.phase === 'wait') { roll.phase = 'roll'; roll.i = 0; roll.aura = null; tag.classList.remove('land'); }
    if (roll.phase === 'roll') {   // names flicker past and slow down, like in the game
      if (roll.i < 11) { const all = pool().sort((a, b) => a.rarity - b.rarity), k = roll.i / 11; say(all[Math.floor(Math.random() * (Math.random() < 0.08 + k * 0.1 ? all.length : Math.min(16, all.length)))]); roll.at = T + 2.6 * 0.35 * Math.pow(1.32, roll.i++) / 30; return; }
      const a = pick(); wear(a, { a0: T, at: T + 7.5, hop: a.rarity >= 1000 ? T : 0 }); return;
    }
    roll.phase = 'wait'; roll.out = T; roll.at = T + 0.9; tag.classList.remove('on');
  }

  // ---- one frame ----
  function clear(c, q) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, c.width, c.height); }
  function water(k) {
    const c = stack.fall, q = c.getContext('2d'); clear(c, q); if (k <= 0) return; q.setTransform(2, 0, 0, 2, 0, 0); q.translate(-FALL[0], -FALL[1]);
    q.save(); q.beginPath(); FALL_EDGE.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x, y)); q.clip();
    for (let i = 0; i < 26; i++) { q.globalAlpha = k * (0.2 + i % 4 * 0.1); q.fillStyle = i % 3 ? '#ffffff' : '#9fd8ff'; q.fillRect(955 + i * 53 % 36, 100 + (T * (62 + i * 37 % 40) + i * 61) % 262, 1.7, 12 + i % 5 * 5); }
    q.restore();
  }
  function draw(dt) {
    if (!me || !w) return;
    const q = geo(), u = q.s * dpr, born = calm ? 1 : clamp((T - stack.t0 - 1.2) / 0.8), W = cv.width, Hh = cv.height, t = T - meBorn; clear(cv, g); water(born);
    if (air.back && !calm) { const b = stack.air.getContext('2d'); clear(stack.air, b); air.back.forEach(f => f(b, W, Hh, T, dt, u)); }
    if (night) { const X = q.near * dpr + LAMP[0] * u, Y = my * 3 * dpr + LAMP[1] * u, b = 150 * u; g.globalAlpha = born * (0.3 + (calm ? 0 : Math.sin(T * 1.1) * 0.05 + Math.sin(T * 2.7) * 0.03)); g.drawImage(blob('#ffd98a'), X - b / 2, Y - b / 2, b, b); }   // the lantern

    // the player: falls in at first, hops when something rare lands, floats with 『EQUINOX』
    if (calm || t >= 0) {
      let up = 0, pose = 0, sq = 1;
      if (!calm) { if (t < 0.5) { up = (1 - t / 0.5) ** 1.6 * 9; pose = 1; } else sq = t < 0.75 ? 1 - Math.sin((t - 0.5) / 0.25 * Math.PI) * 0.09 : 1 + Math.sin(T * 1.7) * 0.004; }
      if (roll.hop) { const j = T - roll.hop; if (j < 1.1) { up = Math.abs(Math.sin(j / 0.55 * Math.PI)) * (j < 0.55 ? 1.1 : 0.6); pose = 1; } else roll.hop = 0; }
      if (roll.phase === 'show' && roll.aura.float) { up = calm ? 0.2 : ease((T - roll.a0) / 1.2) * (0.25 + Math.sin(T * 1.7) * 0.12); pose = 2; }
      const X = q.x * dpr, Y = q.y * dpr, P = (x, y, z) => { const f = CAM / (CAM - z); return [X + x * STUD * f * u, Y + ((EYE - y - up) * f - EYE) * STUD * u, STUD * f * u]; };
      if (up > 0.05) { g.globalAlpha = 0.28 * (1 - clamp(up / 9)); g.fillStyle = '#000'; g.beginPath(); g.ellipse(X, Y, 42 * u, 9 * u, 0, 0, TAU); g.fill(); }
      const gone = roll.phase === 'show' ? 1 : 1 - clamp((T - roll.out) / 0.7);
      const aura = front => { if (!roll.aura || gone <= 0) return; roll.layers.forEach(({ s, f }, i) => {   // it builds itself, one layer after another
        const k = calm ? 1 : ease((T - roll.a0 - i * 0.28) / 0.95) * gone; if (k <= 0) return;
        g.save(); g.globalCompositeOperation = night && !s.dark && !s.bw && !s.half && s.t !== 'yinyang' && dim(s.c || '#ffffff') >= 0.15 ? 'lighter' : 'source-over'; f(g, P, T, dt, front, k); g.restore();
      }); };
      aura(false);
      const cw = me.width / 3; g.globalAlpha = 1; g.drawImage(me, cw * pose, 0, cw, me.height, X + (ME[0] - FEET[0]) * u, Y - (FEET[1] - ME[1]) * u * sq - up * STUD * u, ME[2] * u, ME[3] * u * sq);
      aura(true);
    }
    if (air.front && !calm) air.front.forEach(f => f(g, W, Hh, T, dt, u));
    g.globalAlpha = 1;
  }

  // ---- running only while someone can see it ----
  function loop(ts) {
    frame = 0; if (!seen || document.hidden || !btn.isConnected) return;
    frame = requestAnimationFrame(loop);
    if (ts - last < 30) return; const dt = Math.min(0.1, (ts - last) / 1000); last = ts; T += dt;
    if (ts - tick > 1000) {
      tick = ts; const c = still();
      if (c !== calm) { calm = c; mx = my = tx = ty = 0; roll.at = T + 1; if (calm && me) settle(); size(); }
      if (ts - lastRead > 60000) readWorld(ts); scene();
    }
    if (calm || !stack) return;
    mx += (tx - mx) * 0.06; my += (ty - my) * 0.06; rolling(); place(); draw(dt);
  }
  // what staff have set in the game right now (time, biome, the Jester)
  function readWorld(ts) { lastRead = ts; try { rtdb.ref('ocrng/world').once('value').then(s => { world = s.val() || {}; scene(); }, () => {}); } catch (e) {} }
  const wake = () => { if (seen && !document.hidden && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) { size(); wake(); } }).observe(btn);
  new ResizeObserver(size).observe(art);
  document.addEventListener('visibilitychange', wake);
  btn.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calm) return; const r = btn.getBoundingClientRect(); tx = clamp(1 - (e.clientX - r.left) / r.width * 2, -1, 1); ty = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1); });
  btn.addEventListener('pointerleave', () => { tx = ty = 0; });
}
