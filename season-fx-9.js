// Drawn profile effects for the ninth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxRand, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-9.js?v=1';
const PI = Math.PI, TAU = PI * 2;
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 176, 82]) => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const spark = (c, x, y, r, al, col = '#fff') => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r); for (let i = 0; i < 4; i++) { const a = -PI / 2 + i * PI / 2, b = a + PI / 4, d = a + PI / 2; c.quadraticCurveTo(x + Math.cos(b) * r * .16, y + Math.sin(b) * r * .16, x + Math.cos(d) * r, y + Math.sin(d) * r); } c.fill(); c.globalAlpha = 1; };
const dot = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

// ---------- the pictures. They have soft shading, so the browser draws each one once, then it is stamped ----------
const PIC = {}; let SC = 1, made = 0;
const pic = (key, x, y, w, h, svg) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" fill="none">${svg}</svg>`); PIC[key] = { i, box: [x, y, w, h], at: {} }; return i.decode().catch(() => { }); };
function put(c, key, x, y, turn, sx, sy = sx) {
  const p = PIC[key]; if (!p || !p.i.naturalWidth) return; const [bx, by, bw, bh] = p.box, k = Math.max(.15, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) * SC * 4) / 4); let s = p.at[k];
  if (!s) { if (++made > 160) { for (const q in PIC) PIC[q].at = {}; made = 1; } s = p.at[k] = document.createElement('canvas'); s.width = Math.max(1, Math.ceil(bw * k)); s.height = Math.max(1, Math.ceil(bh * k)); s.getContext('2d').drawImage(p.i, 0, 0, s.width, s.height); }
  c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(sx, sy); c.drawImage(s, bx, by, bw, bh); c.restore();
}
const begin = (c, w, h) => { SC = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
const BOOSTER = `<defs><linearGradient id="b"><stop offset="0" stop-color="#dfe4ea"/><stop offset=".3" stop-color="#fff"/><stop offset=".62" stop-color="#dfe4ea"/><stop offset="1" stop-color="#6b7482"/></linearGradient></defs><g stroke-linejoin="round"><path d="M-2.700 0L-1.600-5H1.600L2.700 0z" fill="#343b48"/><path d="M-3.500-4V-46C-3.500-52-1.500-55 0-58 1.500-55 3.500-52 3.500-46V-4z" fill="url(#b)"/><path d="M-3.500-13H3.500V-8H-3.500z" fill="#f57a16"/><path d="M-3.500-42H3.500" stroke="#f57a16" stroke-width="1.500"/><path d="M-3.500-48H-7V-45H-3.500M3.500-48H7V-45H3.500" fill="#a9b2bf"/></g>`;
const LEGS = '<path d="M-3-9L-10 1M3-9L10 1M0-6V1" stroke="#6b7482" stroke-width="1.700" stroke-linecap="round"/><path d="M-12.500 1.500H-7.500M7.500 1.500H12.500" stroke="#343b48" stroke-width="1.800" stroke-linecap="round"/>';
// the things that nobody tied down
const LOOSE = {
  mug: '<path d="M10-6C21-9 21 9 9 6" stroke="#b8430a" stroke-width="4.500"/><path d="M-12-12H11V9C11 14-12 14-12 9z" fill="#f57a16"/><path d="M4-12H11V9C11 11.500 7 12.700 1 12.900 5 8 5-4 4-12z" fill="#b8430a"/><ellipse cx="-.5" cy="-12" rx="11.500" ry="3.300" fill="#ffe3ad"/><ellipse cx="-.5" cy="-11.600" rx="9.300" ry="2.200" fill="#4d1804"/><path d="M-8.500-6V6" stroke="#ffb547" stroke-width="2.200" stroke-linecap="round"/>',
  wrench: '<path d="M-5-26C-13-22-13-11-5-7V22C-5 28 5 28 5 22V-7C13-11 13-22 5-26V-16H-5z" fill="#a9b2bf"/><path d="M5-26V-16H1V-8L1 26C4 26 5 24 5 22V-7C13-11 13-22 5-26z" fill="#6b7482"/><circle cy="20" r="2.300" fill="#1c2430"/><path d="M-2.500-5V14" stroke="#dfe4ea" stroke-width="1.800" stroke-linecap="round"/>',
  pencil: '<path d="M-4-20H4V16L0 26-4 16z" fill="#ffb547"/><path d="M1.500-20H4V16L1.500 22z" fill="#c9771a"/><path d="M-4 16L0 26 4 16 1.500 17.500-1.500 17.500z" fill="#ffe9c9"/><path d="M-1.500 22.300L0 26 1.500 22.300z" fill="#1c2430"/><path d="M-4-20H4V-15H-4z" fill="#a9b2bf"/><path d="M-4-20C-4-26 4-26 4-20z" fill="#e86a5a"/>',
  apple: '<path d="M0-10C-6-14-17-12-17 1-17 12-8 19 0 16 8 19 17 12 17 1 17-12 6-14 0-10z" fill="#d8402c"/><path d="M8-12C15-10 17-4 17 1 17 12 8 19 0 16 10 12 14-2 8-12z" fill="#8e1f14"/><path d="M0-9C0-14 1-18 4-20" stroke="#6b4423" stroke-width="2.400" stroke-linecap="round"/><path d="M3-15C6-22 14-22 17-19 14-13 8-12 3-15z" fill="#6fae3f"/><path d="M-12-3C-11-7-8-8.500-5-8" stroke="#ffb5a3" stroke-width="2.600" stroke-linecap="round"/>',
  duck: '<path d="M-20 2C-16 0-14-3-9-3-4-3 0-2 4-3 2-6 1-9 2-12 4-20 18-20 19-10 19.500-6 17-3 16 0 18 12 8 17-2 17-14 17-20 11-20 2z" fill="#ffd23f"/><path d="M16 0C18 12 8 17-2 17-12 17-18 13-19.500 7-10 14 8 13 11-1z" fill="#d99a10"/><path d="M18.500-11C23-12 26-10 26-8 24-5.500 20-5.500 18-7z" fill="#f2711c"/><circle cx="12.500" cy="-12" r="1.900" fill="#1c1408"/><path d="M-10 4C-5 9 3 8 5 2" stroke="#d99a10" stroke-width="2" stroke-linecap="round"/>',
  book: '<path d="M-14-18H13V17H-14z" fill="#1d3a66"/><path d="M-11-15H15V18H-11z" fill="#f4f6f9"/><path d="M-16-18H11C13-18 13-16 13-16V17H-16z" fill="#2b5698"/><path d="M-16-18H-11V17H-16z" fill="#1d3a66"/><path d="M-6-11H8M-6-7H5" stroke="#ffe3ad" stroke-width="2" stroke-linecap="round"/><circle cx="1" cy="5" r="5" fill="#ffb547"/><ellipse cx="1" cy="5" rx="9" ry="2.200" stroke="#ffe3ad" stroke-width="1.300" transform="rotate(-18 1 5)"/>',
  phones: '<path d="M-15 6C-19-20 19-20 15 6" stroke="#dfe4ea" stroke-width="4.500" stroke-linecap="round"/><path d="M-14 2C-16-16 16-16 14 2" stroke="#6b7482" stroke-width="1.600"/><path d="M-20 2C-20-2-11-3-11 1V15C-11 19-20 18-20 14zM20 2C20-2 11-3 11 1V15C11 19 20 18 20 14z" fill="#343b48"/><path d="M-11 0V16M11 0V16" stroke="#f57a16" stroke-width="3" stroke-linecap="round"/>',
  screw: '<path d="M-6-9H6V-5H-6z" fill="#dfe4ea"/><path d="M-3-5H3V8L0 12-3 8z" fill="#8d96a4"/><path d="M-3.500-2L3.500 0M-3.500 2L3.500 4M-3.500 6L3 8" stroke="#dfe4ea" stroke-width="1.400"/>',
};
const V = A.HULL, jobs = [
  pic('rocket', -20, -108, 40, 110, A.rocket('r', 0, 0)), pic('booster', -14, -60, 28, 64, BOOSTER), pic('landed', -14, -60, 28, 64, LEGS + BOOSTER),
  pic('ship', -52, -28, 108, 52, A.ship('s', 0, 0, 1, 0, false)), pic('astro', -34, -38, 68, 74, A.astronaut(0, 0)), pic('smoke0', -30, -24, 60, 44, A.smoke(0, 0, 1, '#fff6ea')), pic('smoke1', -30, -24, 60, 44, A.smoke(0, 0, 1, '#e4d5c8')), pic('smoke2', -30, -24, 60, 44, A.smoke(0, 0, 1, '#f7c9a6')),
  pic('sat', -46, -24, 92, 52, A.satellite(0, 0)),
  ...['earth', 'moon', 'mars', 'jupiter', 'neptune', 'ember', 'eden'].map(k => pic(k, -66, -66, 132, 132, A.planet('p', k, 0, 0, 50))), pic('saturn', -116, -70, 232, 140, A.saturn('q', 0, 0, 50)), pic('ringed', -116, -70, 232, 140, A.rings(0, 0, 50, .22, 16, 0, 0) + A.planet('p', 'eden', 0, 0, 50, { turn: 16 }) + A.rings(0, 0, 50, .22, 16, 1)),
  pic('hole', -190, -120, 380, 240, A.hole('h', 0, 0, 40, { lean: 0, glow: .85 })),
  ...Object.entries(LOOSE).map(([k, s]) => pic(k, -30, -30, 60, 60, s)),
];
await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 4000))]);

// ---------- what several of them use ----------
// stars at fixed places; al: how bright all of them are
function sky(c, w, h, U, t, al, n = 46, to = 1, col = ['#fff', '#cfd6ea', '#ffdcae']) {
  for (let i = 0; i < n; i++) { const x = hash(i, 1) * w, y = hash(i, 2) * h * to, r = (.5 + 1 * hash(i, 3) * hash(i, 4)) * U; c.globalAlpha = al * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(t / (700 + 900 * hash(i, 5)) + i), 2)); dot(c, col[i % 3], x, y, r); if (i % 11 === 0) spark(c, x, y, 5 * U * (.5 + .5 * Math.sin(t / 1300 + i)), al * .9); }
  c.globalAlpha = 1;
}
// a flame that points down (turn 0), its root at 0 0
function flame(c, x, y, len, wide, turn, t, blue = false) {
  c.save(); c.translate(x, y); c.rotate(turn); const cols = blue ? ['rgba(111,180,255,0)', 'rgba(111,180,255,.75)', '#eaf6ff'] : ['rgba(245,122,22,0)', 'rgba(255,181,71,.92)', '#fffaf0'];
  for (const [k, q] of [[1, 1], [.55, .62]]) { const L = len * q * (1 + .1 * Math.sin(t / 31 + q * 9) + .06 * Math.sin(t / 17)), W = wide * k, g = c.createLinearGradient(0, 0, 0, L); g.addColorStop(0, cols[2]); g.addColorStop(.35, q < 1 ? '#fffaf0' : cols[1]); g.addColorStop(1, cols[0]); c.fillStyle = g; c.beginPath(); c.moveTo(-W / 2, 0); c.bezierCurveTo(-W * .95, L * .3, -W * .2, L * .7, 0, L); c.bezierCurveTo(W * .2, L * .7, W * .95, L * .3, W / 2, 0); c.fill(); }
  c.restore();
}
const shipAt = (c, x, y, s, turn, t, on = 1) => { if (on > 0) { const dx = Math.cos(turn), dy = Math.sin(turn); for (const [ox, oy, l, w] of [[-45, -3, 44, 8], [-45, 5, 32, 6]]) flame(c, x + (ox * dx - oy * dy) * s, y + (ox * dy + oy * dx) * s, l * s * on, w * s, turn + PI / 2, t, true); } put(c, 'ship', x, y, turn, s); };

// one upright strip of a band of light: soft at the top, long and fading below
const STRIPS = {};
const strip = col => { let s = STRIPS[col]; if (!s) { s = STRIPS[col] = document.createElement('canvas'); s.width = 2; s.height = 64; const g = s.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 64); f.addColorStop(0, `rgba(${col},0)`); f.addColorStop(.18, `rgba(${col},.5)`); f.addColorStop(.4, `rgba(${col},.26)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(0, 0, 2, 64); } return s; };

export const FX = {
  // Countdown: a rocket stands at the bottom, counts to zero and leaves. Its two boosters come back down and stay standing there
  'eh-launch': {
    intro: 11500, still: 12500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), G = h - 15 * U, X = w / 2, up = fxClamp((t - 3900) / 2900), off = (h + 190 * U) * Math.pow(up, 2.3), S = 1.35 * U, shake = t > 3300 && t < 5200 ? Math.sin(t / 19) * 1.1 * U * (1 - smooth((t - 4400) / 800)) : 0, rise = smooth(t / 700);
      sky(c, w, h, U, t, .85 * rise, 40, .62);
      // now and then a satellite crosses the top
      if (t > 11000) { const LOOP = 21000, b = (t - 11000) % LOOP / 15000; if (b < 1) put(c, 'sat', mix(-60 * U, w + 60 * U, b), h * .16 - Math.sin(b * PI) * 26 * U, -.5 + b * .9, .42 * U); }
      // the ground and the tower
      c.save(); c.translate(0, 60 * U * (1 - rise)); c.fillStyle = '#2b2f3a'; c.beginPath(); c.moveTo(-4, h + 70 * U); c.lineTo(-4, G + 3 * U); c.lineTo(w + 4, G + 3 * U); c.lineTo(w + 4, h + 70 * U); c.fill(); c.fillStyle = '#4a5160'; c.fillRect(-4, G, w + 8, 3.4 * U); c.fillStyle = '#6b7482'; c.fillRect(X - 34 * U, G - 4 * U, 68 * U, 5 * U);
      c.fillStyle = '#ffb547'; for (let i = -4; i < 4; i++) { c.beginPath(); c.moveTo(X + (i * 8.5) * U, G + 1 * U); c.lineTo(X + (i * 8.5 + 4) * U, G + 1 * U); c.lineTo(X + (i * 8.5 + 7) * U, G - 4 * U); c.lineTo(X + (i * 8.5 + 3) * U, G - 4 * U); c.fill(); }
      const tx = X + 44 * U, th = 158 * U; c.strokeStyle = '#c23f2c'; c.lineWidth = 2.2 * U; c.beginPath(); c.moveTo(tx, G); c.lineTo(tx, G - th); c.moveTo(tx + 15 * U, G); c.lineTo(tx + 15 * U, G - th); c.stroke(); c.lineWidth = 1.2 * U; c.beginPath(); for (let i = 0; i < 8; i++) { const a = G - i * th / 8, b = a - th / 8; c.moveTo(tx, a); c.lineTo(tx + 15 * U, b); c.moveTo(tx + 15 * U, a); c.lineTo(tx, b); c.moveTo(tx, b); c.lineTo(tx + 15 * U, b); } c.stroke();
      const arm = smooth((t - 3000) / 700); c.lineWidth = 3 * U; for (const q of [.34, .66]) { c.beginPath(); c.moveTo(tx, G - th * q); c.lineTo(tx - mix(24, 5, arm) * U, G - th * q - 3 * U * arm); c.stroke(); } if (Math.floor(t / 700) % 2) { glow(c, tx + 7.5 * U, G - th - 4 * U, 9 * U, .7, [255, 90, 69]); } dot(c, '#ff5a45', tx + 7.5 * U, G - th - 4 * U, 2.2 * U); c.restore();
      // the rocket
      if (up < 1) { const y = G - 4 * U - off + 60 * U * (1 - rise), x = X + shake, on = smooth((t - 3150) / 500); if (on) { glow(c, x, y + 14 * U, 74 * U, .75 * on); flame(c, x, y, (34 + 40 * up) * S * on, 11 * S, 0, t); flame(c, x - 12 * S, y, (22 + 26 * up) * S * on, 6 * S, 0, t + 7); flame(c, x + 12 * S, y, (22 + 26 * up) * S * on, 6 * S, 0, t + 13); } put(c, 'rocket', x, y, 0, S); }
      // both boosters come down again on their flame and put their legs out
      for (const m of [-1, 1]) { const b = t - 7000 - (m > 0 ? 650 : 0); if (b < 0) continue; const f = fxClamp(b / 2900), x = X + m * Math.min(w * .36, 118 * U) - m * 46 * U * Math.pow(1 - f, 2), y = G - (h + 90 * U) * Math.pow(1 - f, 2.1), lean = m * .16 * (1 - f) * Math.min(1, f * 4); if (f < 1) { glow(c, x, y + 8 * U, 34 * U, .6); flame(c, x, y, (26 - 8 * f) * U, 6 * U, lean, t + m * 9); } put(c, b > 2100 ? 'landed' : 'booster', x, y, lean, 1.12 * U); const d = b - 2700; if (d > 0 && d < 1500) for (let i = 0; i < 6; i++) { const q = d / 1500, s = i % 2 ? 1 : -1; c.globalAlpha = .75 * (1 - q); put(c, 'smoke' + i % 2, x + s * (8 + 34 * q * (.5 + hash(i, 3))) * U, G - (2 + 5 * q) * U, 0, (.18 + .36 * q) * U); } c.globalAlpha = 1; }
      // smoke that rolls out to both sides and thins out over time
      if (t > 3200) for (let i = 0; i < 26; i++) { const b = t - 3200 - i * 95; if (b < 0) continue; const q = b / 1000, s = i % 2 ? 1 : -1, far = (1 - Math.exp(-q * .85)) * (.25 + .8 * hash(i, 1)) * Math.max(w * .56, 150 * U), al = Math.min(1, q * 4) * (1 - smooth((b - 3400 - 2300 * hash(i, 5)) / 3800)); if (al <= 0) continue; c.globalAlpha = al * .95; put(c, 'smoke' + i % 3, X + s * far, G + (4 - 26 * hash(i, 2) * Math.min(1, q)) * U - 7 * U * Math.sin(q * .7 + i), Math.sin(q * .5 + i) * .1, (.5 + .75 * (1 - Math.exp(-q * 1.2)) * (.6 + .6 * hash(i, 4))) * U); } c.globalAlpha = 1;
      // 3, 2, 1
      if (t > 500 && t < 3500) { const k = Math.floor((t - 500) / 1000), b = (t - 500) % 1000 / 1000, y = Math.max(40 * U, G - 206 * U); c.save(); c.translate(X, y); const s = pop(b * 3.2) * U; c.scale(s, s); c.globalAlpha = 1 - smooth((b - .72) / .28); c.font = '800 58px "gg sans","Noto Sans",Inter,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeStyle = '#1a0b05'; c.strokeText(String(3 - k), 0, 0); c.fillStyle = '#ffb547'; c.fillText(String(3 - k), 0, 0); c.restore(); c.globalAlpha = 1; }
    },
  },
  // Flyby: the ship stays in the picture, everything else passes by
  'eh-flyby': {
    intro: 2600, still: 5600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), on = smooth(t / 1100), LIST = [['mars', .5, .72], ['jupiter', 1.35, .34], ['saturn', .82, .7], ['neptune', .74, .28], ['earth', .7, .66], ['moon', .34, .24], ['ember', .5, .74]], EVERY = 5200, LAST = 9800;
      for (let i = 0; i < 70; i++) { const z = .25 + .75 * hash(i, 3), v = (26 + 120 * z * z) * U, L = w + 60 * U, x = w + 30 * U - (hash(i, 1) * L + v * t / 1000) % L, y = hash(i, 2) * h, l = v * .05; c.globalAlpha = on * (.25 + .6 * z); c.strokeStyle = i % 5 ? '#fff' : '#ffdcae'; c.lineWidth = (.6 + 1.1 * z * z) * U; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); } c.globalAlpha = 1;
      const from = Math.max(0, Math.floor((t - LAST) / EVERY) - 1);
      for (let k = from; k <= Math.floor(t / EVERY) + 1; k++) { const [name, s, y] = LIST[k % LIST.length], b = (t + 2600 - k * EVERY) / LAST, r = (name === 'saturn' ? 116 : 62) * s * U; if (b <= 0 || b >= 1) continue; c.globalAlpha = on; put(c, name, mix(w + r, -r, b), h * y + 10 * U * Math.sin(k * 2.1), 0, s * U); } c.globalAlpha = 1;
      const sx = w * .5 + 14 * U * Math.sin(t / 2300) - (w * .5 + 80 * U) * (1 - smooth(t / 2300)), sy = h * .52 + 12 * U * Math.sin(t / 1700); shipAt(c, sx, sy, .78 * U, .05 * Math.sin(t / 1700 + 1.5), t);
      // small rocks close to us
      for (let i = 0; i < 5; i++) { const D = 3600 + 900 * i, b = ((t + i * 1300) % D) / D, k = Math.floor((t + i * 1300) / D), x = mix(w + 20 * U, -20 * U, b), y = h * (.1 + .82 * hash(k, i + 4)), r = (3 + 4 * hash(k, i)) * U; c.save(); c.translate(x, y); c.rotate(t / 900 + i); c.globalAlpha = on; c.fillStyle = '#5b5148'; c.beginPath(); for (let q = 0; q < 7; q++) c.lineTo(Math.cos(q / 7 * TAU) * r * (.75 + .35 * hash(q, k)), Math.sin(q / 7 * TAU) * r * (.75 + .35 * hash(q, k))); c.fill(); c.fillStyle = '#a39687'; c.beginPath(); c.arc(-r * .25, -r * .25, r * .42, 0, 7); c.fill(); c.restore(); } c.globalAlpha = 1;
    },
  },
  // Weightless: things lift off the ground and float around, turning slowly
  'eh-weightless': {
    intro: 4200, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = [['astro', 1.02, 0], ['mug', 1, 1], ['duck', .95, 2], ['wrench', .95, 3], ['apple', .85, 4], ['book', .9, 5], ['pencil', .9, 6], ['phones', .95, 7], ['screw', .8, 8], ['screw', .65, 9], ['screw', .7, 10]], fold = (x, a, b) => { const L = b - a, m = ((x - a) % (2 * L) + 2 * L) % (2 * L); return a + (m < L ? m : 2 * L - m); };
      // (they drift in straight lines and turn back softly at the edge)
      const soft = (x, a, b) => { const L = b - a, q = (fold(x, a, b) - a) / L; return a + L * (q * .55 + .45 * smooth(q)); };
      for (let i = 0; i < 26; i++) { const x = soft(hash(i, 21) * w + t / 1000 * (hash(i, 22) - .5) * 14 * U, 0, w), y = soft(hash(i, 23) * h - t / 1000 * (2 + 5 * hash(i, 24)) * U, 0, h); c.globalAlpha = .5 * smooth(t / 1500); dot(c, i % 3 ? '#fff' : '#ffdcae', x, y, (.6 + .9 * hash(i, 25)) * U); } c.globalAlpha = 1;
      T.forEach(([k, s, i]) => {
        const a = t - i * 170, up = smooth(a / 2600), e = 26 * s * U, x0 = w * (.08 + .84 * ((i * .381 + .12) % 1)), ground = h - e * .55, vx = (hash(i, 1) < .5 ? -1 : 1) * (9 + 11 * hash(i, 2)) * U, vy = (6 + 9 * hash(i, 3)) * U, q = Math.max(0, a - 1200) / 1000;
        const x = soft(x0 + vx * q, e, w - e), y = mix(ground, soft(h * (.14 + .72 * ((i * .618 + .3) % 1)) - vy * q * (i % 2 ? 1 : -1), e, h - e), up), turn = (hash(i, 4) - .5) * .5 + (hash(i, 5) < .5 ? -1 : 1) * (.09 + .16 * hash(i, 6)) * q * up;
        c.globalAlpha = fxClamp(t / 500); if (k === 'astro') put(c, k, x, y, Math.sin(turn * 2) * .5, s * U); else put(c, k, x, y, turn, s * .92 * U);
        // the coffee stays together in balls
        if (k === 'mug') for (let j = 0; j < 4; j++) { const b = fxClamp((a - 2600 - j * 500) / 5000), z = (4.6 - j * .8) * U * (1 + .07 * Math.sin(t / 260 + j)), r = turn - PI / 2 + (j - 1.5) * .3, d = (14 + (16 + 13 * j) * smooth(b)) * U; if (b > 0) { const bx = x + Math.cos(r) * d, by = y + Math.sin(r) * d; dot(c, '#4d1804', bx, by, z); dot(c, '#8a4a1c', bx - z * .2, by - z * .2, z * .62); dot(c, '#ffe3ad', bx - z * .4, by - z * .42, z * .2); } }
        c.globalAlpha = 1;
      });
    },
  },
  // Swallowed Star: a star comes too close, is pulled into a long thread and ends as light around the hole
  'eh-star': {
    intro: 9000, still: 4700, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), X = w / 2, Y = h * .46, R = 30 * U, LEAN = -.24, on = smooth(t / 1200), hot = smooth((t - 3900) / 3400), FLAT = .34, spin = (r, a) => { const x = Math.cos(a) * r, y = Math.sin(a) * r * FLAT; return [X + x * Math.cos(LEAN) - y * Math.sin(LEAN), Y + x * Math.sin(LEAN) + y * Math.cos(LEAN)]; };
      sky(c, w, h, U, t, .7 * on, 44);
      glow(c, X, Y, (150 + 60 * hot) * U, (.24 + .3 * hot) * on, [245, 122, 22]);
      // where a piece of the star is: far out on a line that winds itself around the hole
      const START = Math.min(w * .62, 210 * U), way = (b, j) => { const q = fxClamp(b / 5200), r = START * Math.pow(1 - q, .72) + R * 1.5 * q, a = -.85 + 7.4 * Math.pow(q, 1.9) + j; return [r, a, q]; }, star = t - 300, burst = smooth((t - 2300) / 2600);
      // (the star comes apart into a thread: its front end falls in first, its back end trails behind)
      const LONG = 4300 * burst, thread = Array.from({ length: 91 }, (_, i) => { const [r, a, q] = way(star + (.42 - i / 90) * LONG, 0), [x, y] = spin(r, a); return [x, y, q, Math.sin(a), 1 - Math.pow(Math.abs(i / 45 - 1), 3)]; });
      const draw = near => { if (burst <= 0) return; for (const [k, lw, al] of [[0, 9, .22], [1, 4.6, .8], [2, 1.9, 1]]) for (let i = 1; i < 91; i++) { const [x, y, q, side, mid] = thread[i], o = thread[i - 1]; if ((side >= 0) !== near || q >= 1 || q <= 0) continue; c.globalAlpha = al * Math.min(1, burst * 3) * Math.min(1, .25 + mid) * (1 - smooth((q - .94) / .06)); c.strokeStyle = [['#f57a16', '#ffb547', '#ffe9b8'], ['#f57a16', '#ffb547', '#fffaf0'], ['#b8430a', '#f57a16', '#ffe3ad']][q < .3 ? 0 : q < .72 ? 1 : 2][k]; c.lineWidth = lw * (.35 + .65 * mid) * U; c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(x, y); c.stroke(); }
        for (let i = 0; i < 70; i++) { const [r, a, q] = way(star + (.5 - hash(i, 1) * 1.15) * LONG, (hash(i, 3) - .5) * .12), s = Math.sin(a); if ((s >= 0) !== near || q >= 1 || q <= 0) continue; const [x, y] = spin(r + (hash(i, 4) - .5) * 20 * U * burst, a); c.globalAlpha = burst * (1 - smooth((q - .9) / .1)); dot(c, i % 3 ? '#ffe3ad' : '#fff', x, y, (.6 + 1.1 * hash(i, 6)) * U); } c.globalAlpha = 1; };
      // the glowing gas that goes round
      const gas = half => { for (let i = 0; i < 90; i++) { const r = R * (1.5 + 2 * Math.pow(hash(i, 11), 1.3)), a = hash(i, 12) * TAU + t / 1000 * 2.6 * Math.pow(R * 1.5 / r, 1.5), s = Math.sin(a); if ((s > 0) !== half) continue; const l = .3 + .5 * hash(i, 13), al = (.1 + .9 * hot) * on * (.4 + .5 * hash(i, 14)); c.globalAlpha = al; c.strokeStyle = r < R * 1.9 ? '#fff3d6' : r < R * 2.6 ? '#ffb547' : '#f57a16'; c.lineWidth = (.8 + 1.7 * hash(i, 15)) * U; c.beginPath(); for (let k = 0; k <= 6; k++) c.lineTo(...spin(r, a - l * k / 6)); c.stroke(); } c.globalAlpha = 1; };
      draw(false); gas(false);
      { const k = (1 + .02 * Math.sin(t / 700)) * on, g = c.createRadialGradient(X, Y, R * .98, X, Y, R * 1.75); g.addColorStop(0, `rgba(255,250,240,${.55 + .45 * hot})`); g.addColorStop(.16, `rgba(255,212,140,${.4 + .4 * hot})`); g.addColorStop(.5, `rgba(245,122,22,${.16 + .24 * hot})`); g.addColorStop(1, 'rgba(184,67,10,0)'); c.globalAlpha = on; c.fillStyle = g; c.beginPath(); c.arc(X, Y, R * 1.75 * k, 0, 7); c.fill(); dot(c, '#000', X, Y, R * k); c.strokeStyle = '#fff6e2'; c.lineWidth = 1.4 * U; c.beginPath(); c.arc(X, Y, R * 1.02 * k, 0, 7); c.stroke(); c.globalAlpha = 1; }
      gas(true); draw(true);
      // the star itself, longer and thinner the closer it gets
      { const [r, a, q] = way(star, 0), left = 1 - smooth((t - 1900) / 3300), [x, y] = spin(r, a), [x2, y2] = spin(r * .97, a + .06), s = 17 * U * Math.sqrt(Math.max(0, left)); if (left > .01) { c.globalAlpha = fxClamp(t / 400); glow(c, x, y, s * 3.2, .8 * fxClamp(t / 400), [255, 206, 120]); c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y, x2 - x)); c.scale(1 + 1.5 * smooth((t - 1200) / 2400), 1 - .35 * smooth((t - 1200) / 2400)); const g = c.createRadialGradient(-s * .2, -s * .2, 0, 0, 0, s); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#ffe9a8'); g.addColorStop(1, '#ff9a2e'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.restore(); c.globalAlpha = 1; } }
      // two thin beams while it eats
      { const j = smooth((t - 4700) / 900) * (1 - .55 * smooth((t - 8200) / 2600)); if (j > 0) for (const m of [-1, 1]) { const L = 150 * U * j * (1 + .05 * Math.sin(t / 190)), nx = Math.sin(LEAN) * -m, ny = Math.cos(LEAN) * m, g = c.createLinearGradient(X + nx * R, Y + ny * R, X + nx * (R + L), Y + ny * (R + L)); g.addColorStop(0, 'rgba(214,239,255,.85)'); g.addColorStop(1, 'rgba(111,180,255,0)'); c.strokeStyle = g; for (const [lw, al] of [[7, .35], [2.4, .9]]) { c.globalAlpha = al * j; c.lineWidth = lw * U; c.beginPath(); c.moveTo(X + nx * R * 1.05, Y + ny * R * 1.05); c.lineTo(X + nx * (R + L), Y + ny * (R + L)); c.stroke(); } } c.globalAlpha = 1; }
    },
  },
  // Through the Hole: the hole opens, a tunnel of light, and then a sky nobody knows
  'eh-through': {
    intro: 7600, still: 10500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), X = w / 2, Y = h * .45, FAR = Math.hypot(w, h) * .62, open = Math.pow(fxClamp((t - 200) / 2300), 2.6), R = 8 * U + (FAR + 40 * U) * open, dark = fxClamp(t / 500) * (1 - smooth((t - 5600) / 1100)), over = smooth((t - 5700) / 1500);
      if (dark > 0) {
        c.globalAlpha = .82 * dark; dot(c, '#030205', X, Y, R); c.globalAlpha = 1;
        if (R < FAR + 30 * U) { for (const [d, lw, col, al] of [[14, 22, '#b8430a', .3], [8, 13, '#f57a16', .5], [3.5, 6, '#ffb547', .85], [1, 2.4, '#fffaf0', 1]]) { c.globalAlpha = al * dark; c.strokeStyle = col; c.lineWidth = lw * U * Math.min(1, .35 + R / (90 * U)); c.beginPath(); c.arc(X, Y, R + d * U, 0, 7); c.stroke(); } c.globalAlpha = 1; }
        // rings and streaks fly past, faster and faster
        const go = fxClamp((t - 1500) / 900) * dark, ph = Math.pow(Math.max(0, t - 1500) / 1000, 1.5) * .3;
        if (go > 0) { c.save(); c.beginPath(); c.arc(X, Y, R, 0, 7); c.clip();
          for (let i = 0; i < 9; i++) { const z = (i / 9 + ph) % 1, r = FAR * 1.1 * Math.pow(z, 2.4), k = Math.floor(i / 9 + ph) + i; c.globalAlpha = go * .6 * Math.sin(z * PI); c.strokeStyle = ['#f57a16', '#ffb547', '#ffe3ad', '#8fd0ff'][k % 4]; c.lineWidth = (.6 + 7 * z * z) * U; c.beginPath(); for (let q = 0; q <= 40; q++) { const a = q / 40 * TAU, m = r * (1 + .05 * Math.sin(a * 3 + k + t / 500)); c.lineTo(X + Math.cos(a) * m, Y + Math.sin(a) * m); } c.closePath(); c.stroke(); }
          for (let i = 0; i < 80; i++) { const z = (hash(i, 1) + ph * 1.6) % 1, a = hash(i, 2) * TAU + z * .35, r0 = FAR * Math.pow(z, 2.2), r1 = FAR * Math.pow(Math.min(1, z + .05 + .05 * go), 2.2); c.globalAlpha = go * Math.min(1, z * 3); c.strokeStyle = ['#fff', '#ffe3ad', '#ffb547', '#cfe8ff'][i % 4]; c.lineWidth = (.5 + 2 * z) * U; c.beginPath(); c.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); c.lineTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1); c.stroke(); } c.restore();
          put(c, 'ship', X + 5 * U * Math.sin(t / 140), Y + 58 * U + 4 * U * Math.sin(t / 190) - 58 * U * smooth((t - 4200) / 1500), -PI / 2 + .06 * Math.sin(t / 230), .62 * U * (1 - .92 * smooth((t - 4200) / 1500)), .4 * U * (1 - .92 * smooth((t - 4200) / 1500))); }
        const lit = smooth((t - 4300) / 1300) * (1 - smooth((t - 5700) / 1200)); glow(c, X, Y, FAR * 1.5 * lit, .85 * lit, [255, 250, 236]); c.globalAlpha = 1;
      }
      if (over > 0) {
        // bands of light at the top, slowly waving
        const step = 5 * U; for (let k = 0; k < 3; k++) { const s = strip(['143,240,216', '255,158,196', '124,200,255'][k]), y0 = h * (.02 + .11 * k); for (let x = -step; x < w + step; x += step) { const y = y0 + Math.sin(x / (90 * U) + t / 2600 + k * 2) * 18 * U + Math.sin(x / (37 * U) - t / 1900 + k) * 7 * U, H = h * (.3 + .1 * Math.sin(x / (60 * U) + k + t / 3100) + .04 * Math.sin(x / (9 * U) + k * 3 + t / 900)); c.globalAlpha = over * (.62 + .3 * Math.sin(x / (23 * U) - t / 1500 + k * 1.7)); c.drawImage(s, x, y, step + .7, H); } } c.globalAlpha = 1;
        sky(c, w, h, U, t, .9 * over, 40, 1, ['#fff', '#8ff0d8', '#ffc4dc']);
        const k = pop((t - 6100) / 1500), s = 1.15 * U; if (k > 0) { put(c, 'ringed', w - 58 * U, h - 62 * U, Math.sin(t / 5200) * .03, s * k); put(c, 'moon', 40 * U + 5 * U * Math.sin(t / 3100), h * .2, t / 40000, .2 * U * k); }
        // the ship arrives, then flies its rounds
        if (t > 6700) { const b = t - 6700, q = 1 - Math.exp(-b / 1500), a = -b / 6400, x = mix(X, w * .42 + w * .3 * Math.cos(a), q), y = mix(Y, h * .56 + h * .2 * Math.sin(a), q), dx = -w * .3 * Math.sin(a) * -1, dy = h * .2 * Math.cos(a) * -1, turn = Math.atan2(dy, dx), flip = Math.cos(turn) < 0; c.save(); c.translate(x, y); c.rotate(turn); if (flip) c.scale(1, -1); shipAt(c, 0, 0, .52 * U * Math.min(1, .15 + q), 0, t); c.restore(); }
        // seeds of light that sink slowly
        for (let i = 0; i < 22; i++) { const L = h + 30 * U, y = (hash(i, 31) * L + t / 1000 * (7 + 9 * hash(i, 32)) * U) % L - 12 * U, x = w * hash(i, 33) + Math.sin(t / 1700 + i) * 13 * U, r = (1.3 + 1.7 * hash(i, 34)) * U; glow(c, x, y, r * 4, .5 * over, i % 2 ? [255, 158, 196] : [143, 240, 216]); c.globalAlpha = over; dot(c, '#fff', x, y, r * .6); } c.globalAlpha = 1;
      }
    },
  },
};
