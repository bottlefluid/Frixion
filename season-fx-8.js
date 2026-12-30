// Drawn profile effects of the Lunar New Year Event, in the same shape as the FX_DRAW entries in script.js (its helpers fxClamp,
// fxRand and fxBlob are globals). Every frame is worked out from t alone. February's file: the pass's own effects come along.
import { FX as PASS } from './season-fx-3.js?v=1';
import * as A from './season-art-8.js?v=1';
const S = A.stamps(), PI = Math.PI, hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - Math.pow(1 - fxClamp(x), 3);
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const KITES = [undefined, ['#f0a02c', '#fff3c4', '#7a2a6a'], ['#2f8f6b', '#ffe39a', '#8c1420'], ['#3b7fd0', '#fff3c4', '#1d2b55']];
const kite = (c, k, x, y, turn, s) => S.put(c, 'kite' + k, [-60, -40, 120, 86], () => A.kite(0, 0, 1, KITES[k]), x, y, turn, s);
const crane = (c, up, x, y, s) => S.put(c, 'crane', [-50, -38, 92, 46], () => A.crane(0, 0, 1, '', true), x, y, 0, s, s * up);
// a hill line as a function, so the same hill can be drawn as far as the brush has come
const ridge = (x, k) => .5 + .3 * Math.sin(x * (3.1 + k * .9) + k * 2.3) + .16 * Math.sin(x * (7.3 + k * 1.7) + k * 5.1) + .05 * Math.sin(x * 19 + k);
const INK = [['#a9bcc6', .34], ['#7f97a4', .4], ['#54707f', .5], ['#2d4654', .72]];

export const FX = {
  ...PASS,
  // Kites: four climb up on their strings, one after another, and stay in the wind
  'lf-kites': {
    intro: 6400, still: 11000, make: R => ({ s: R() * 90 }),
    draw(c, st, t, w, h) {
      const U = unit(w, h); S.D = Math.min(2, window.devicePixelRatio || 1); c.lineCap = 'round';
      // the wind: long thin lines that pass by
      for (let i = 0; i < 6; i++) { const P = 7000 + 2600 * hash(i, 1), f = ((t + 4000 * hash(i, 2)) % P) / P, x = -w * .3 + f * w * 1.6, y = h * (.12 + .8 * hash(i + Math.floor((t + 4000 * hash(i, 2)) / P) * 7, 3)), L = (60 + 60 * hash(i, 4)) * U; c.strokeStyle = `rgba(255,255,255,${.22 * Math.sin(f * PI)})`; c.lineWidth = 1.6 * U; c.beginPath(); c.moveTo(x - L, y); c.bezierCurveTo(x - L * .4, y - 9 * U, x + L * .2, y + 9 * U, x + L, y - 3 * U); c.stroke(); }
      for (let i = 0; i < 4; i++) {
        const up = out((t - 500 - i * 1100) / 2600); if (up <= 0) continue;
        const a = t / 1000 + st.s + i * 2.1, bx = w * [.1, .9, .3, .74][i], hx = w * [.2, .8, .46, .62][i], hy = h * [.3, .22, .64, .8][i], x = bx + (hx - bx) * up + Math.sin(a * .7) * 26 * U * up, y = h * 1.08 + (hy - h * 1.08) * up + Math.sin(a * 1.13 + 1) * 15 * U * up, turn = .13 * Math.sin(a * .9) + (hx > bx ? .16 : -.16) * (1 - .4 * up), s = [1.05, .92, .74, .66][i] * U;
        const ex = bx + (hx > bx ? -1 : 1) * 12 * U, ey = h + 10 * U, mx = (x + ex) / 2 + Math.sin(a) * 12 * U, my = (y + ey) / 2 + 34 * U * up;
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.1 * U; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
        for (const m of [-1, 1]) { const tx = x + m * 18 * s - Math.sin(turn) * 38 * s, ty = y + 38 * s; c.strokeStyle = KITES[i] ? KITES[i][1] : '#ffd35c'; c.lineWidth = 2.4 * s; c.beginPath(); c.moveTo(tx, ty); for (let q = 1; q <= 9; q++) c.lineTo(tx + Math.sin(a * 3.4 - q * .75 + m) * q * 1.5 * s - q * Math.sin(a * .7) * 2 * s, ty + q * 4.6 * s); c.stroke(); }
        kite(c, i, x, y, turn, s);
      }
    },
  },
  // Ink Painting: the brush paints the hills from the back to the front, the sun is stamped on, then the cranes come
  'lf-ink': {
    intro: 7600, still: 12000, make: R => ({ s: R() * 6 }),
    draw(c, st, t, w, h) {
      const U = unit(w, h), top = h * .52, one = 1500; S.D = Math.min(2, window.devicePixelRatio || 1); c.lineCap = 'round'; c.lineJoin = 'round';
      const sun = fxClamp((t - 4700) / 420); if (sun > 0) { const r = 27 * U * (1 + .5 * (1 - sun) * (1 - sun)); c.globalAlpha = Math.min(1, sun * 1.4) * .95; c.fillStyle = '#d23b2c'; c.beginPath(); c.arc(w * .76, top - 6 * U, r, 0, 2 * PI); c.fill(); c.globalAlpha = 1; }
      INK.forEach(([col, al], k) => {
        const f = smooth((t - 250 - k * 1050) / one); if (f <= 0) return;
        const lift = [92, 74, 60, 42][k] * U, base = top + (h - top) * (.28 + k * .2), end = w * f, y = x => base - ridge(x / w * 1.6 + st.s + k * .9, k) * lift - 3 * U * Math.sin(t / 5200 + k);
        const G = c.createLinearGradient(0, base - lift, 0, base + lift * .9); G.addColorStop(0, col); G.addColorStop(1, col + '00'); c.globalAlpha = al; c.fillStyle = k === 3 ? col : G; c.beginPath(); c.moveTo(0, h + 4); for (let x = 0; x <= end; x += 5) c.lineTo(x, y(x)); c.lineTo(end, k === 3 ? h + 4 : base + lift); c.lineTo(0, k === 3 ? h + 4 : base + lift); c.fill();
        c.globalAlpha = al * .9; c.strokeStyle = k > 1 ? '#c7d7de' : '#eef4f6'; c.lineWidth = (2.2 - k * .3) * U; c.beginPath(); for (let x = 0; x <= end; x += 5) x ? c.lineTo(x, y(x)) : c.moveTo(x, y(x)); c.stroke(); c.globalAlpha = 1;
        if (f < 1) { const X = end, Y = y(end); c.save(); c.translate(X, Y); c.rotate(.5 + .1 * Math.sin(t / 90)); c.fillStyle = '#10181c'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7 * U, -9 * U, -4.5 * U, -20 * U); c.lineTo(4.5 * U, -20 * U); c.quadraticCurveTo(7 * U, -9 * U, 0, 0); c.fill(); c.fillStyle = '#f0b636'; c.fillRect(-4.5 * U, -26 * U, 9 * U, 6 * U); c.fillStyle = '#9c5a2c'; c.fillRect(-3.4 * U, -74 * U, 6.8 * U, 48 * U); c.restore(); }
      });
      for (let i = 0; i < 4; i++) { const m = t - 5200 - i * 700; if (m < 0) break; const P = 15000 + i * 900, f = (m % P) / P, X = w * (1.12 - 1.26 * f), Y = top - (30 + i * 24) * U + Math.sin(m / 1500 + i) * 9 * U; crane(c, .55 + .45 * Math.cos(m / 260 + i), X, Y, (.62 - i * .08) * U); }
      const mist = smooth((t - 4300) / 2000); for (let i = 0; i < 3; i++) { const x = w * .5 + Math.sin(t / 7000 + i * 2) * w * .3, y = top + (h - top) * (.34 + i * .2); c.globalAlpha = .16 * mist; c.drawImage(fxBlob([235, 240, 242], 96), x - w * .7, y - 20 * U, w * 1.4, 40 * U); c.globalAlpha = 1; }
    },
  },
};
