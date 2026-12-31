// Drawn profile effects for the tenth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxRand, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-10.js?v=1';
const PI = Math.PI, TAU = PI * 2;
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 176, 82]) => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const { BERRY, CREAM, CHOC, BLUE, SUN, MINT } = A, PAPER = [BERRY[0], SUN[0], BLUE[0], MINT[0], '#ffffff', BERRY[3]], INKS = [BERRY, SUN, BLUE, MINT, CREAM];
// where something is that fell from height H and jumps a few times (0 on the ground), s seconds after it was let go
const fall = (s, H, g) => { const t0 = Math.sqrt(2 * H / g); if (s < t0) return H - g * s * s / 2; s -= t0; let v = g * t0; for (let i = 0; i < 3; i++) { v *= .34; const T = 2 * v / g; if (s < T) return v * s - g * s * s / 2; s -= T; } return 0; };

// ---------- the pictures: the browser draws each one once, then it is stamped ----------
const PIC = {}; let SC = 1, made = 0;
const pic = (key, x, y, w, h, svg) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" fill="none">${svg}</svg>`); PIC[key] = { i, box: [x, y, w, h], at: {} }; return i.decode().catch(() => { }); };
function put(c, key, x, y, turn, sx, sy = sx) {
  const p = PIC[key]; if (!p || !p.i.naturalWidth) return; const [bx, by, bw, bh] = p.box, k = Math.max(.15, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) * SC * 4) / 4); let s = p.at[k];
  if (!s) { if (++made > 160) { for (const q in PIC) PIC[q].at = {}; made = 1; } s = p.at[k] = document.createElement('canvas'); s.width = Math.max(1, Math.ceil(bw * k)); s.height = Math.max(1, Math.ceil(bh * k)); s.getContext('2d').drawImage(p.i, 0, 0, s.width, s.height); }
  c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(sx, sy); c.drawImage(s, bx, by, bw, bh); c.restore();
}
const begin = (c, w, h) => { SC = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
// a piece of paper that turns while it falls
const bit = (c, x, y, turn, s, q, col) => { const a = Math.cos(turn), b = Math.sin(turn), k = Math.cos(q), l = 3.4 * s, m = 2.1 * s * (Math.abs(k) < .12 ? .12 : k); c.fillStyle = col; c.beginPath(); c.moveTo(x - a * l + b * m, y - b * l - a * m); c.lineTo(x + a * l + b * m, y + b * l - a * m); c.lineTo(x + a * l - b * m, y + b * l + a * m); c.lineTo(x - a * l - b * m, y - b * l + a * m); c.fill(); };
// paper that keeps coming down slowly from the top, al: how much of it there is
function snow(c, w, h, U, t, al, k, seed = 1, v = 26) { if (al <= 0) return; const L = h + 24 * U; for (let i = 0; i < k * al; i++) { const s = .7 + .7 * hash(i, seed + 2), y = (hash(i, seed) * L + t / 1000 * v * (.7 + .6 * hash(i, seed + 3)) * U) % L - 12 * U, x = w * hash(i, seed + 1) + Math.sin(t / (900 + 700 * hash(i, seed + 4)) + i) * 12 * U; bit(c, x, y, t / 700 * (hash(i, seed + 5) - .5) + i, s * U, t / (260 + 300 * hash(i, seed + 6)) + i, PAPER[i % 6]); } }
// a flame, drawn live so that it flickers: 0 0 is its foot
function fire(c, x, y, s, t, i, lean = 0) { const f = 1 + .1 * Math.sin(t / 83 + i * 2.1) + .06 * Math.sin(t / 47 + i), b = lean + .1 * Math.sin(t / 210 + i * 1.7); glow(c, x, y - 7 * s, 26 * s * f, .5); c.save(); c.translate(x, y); c.transform(1, 0, -b, 1, 0, 0); for (const [k, col] of [[1, '#ff7a1c'], [.72, '#ffc23a'], [.4, '#fffbe8']]) { const a = 4.6 * s * k, H = 17 * s * k * f; c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-a * 1.6, -H * .12, -a, -H * .5, 0, -H); c.bezierCurveTo(a, -H * .5, a * 1.6, -H * .12, 0, 0); c.fill(); } c.restore(); }
const balloonPic = c => A.balloon(0, 0, 1, c, 0, '', 0);

for (let k = 0; k < 5; k++) { pic('b' + k, -26, -26, 52, 62, balloonPic(INKS[k])); pic('k' + k, -8, -44, 16, 48, `<g>${A.candle(0, 0, 38, INKS[k], 0)}</g>`); pic('p' + k, -12, -18, 24, 48, A.popper(0, 0, 1, 0, INKS[k])); }
pic('tick', -30, -20, 60, 40, A.ticket(0, 0)); pic('tickb', -30, -20, 60, 40, A.ticket(0, 0, 1, 0, BERRY));
for (const k in A.SUGAR) pic('s-' + k, -17, -17, 34, 34, A.SUGAR[k]);
pic('plate', -190, -30, 380, 60, A.plate(0, 0, 340)); pic('baker', -30, -80, 60, 86, A.person(0, 0, 1, CREAM, { top: A.CHEF, up: 1, hold: A.bag(), air: 1 }));
pic('kid', -30, -80, 60, 86, A.person(0, 0, 1, BLUE, { hat: SUN, up: 1, mark: 1, air: 1 }));
// the cake one storey at a time, without the candle; and the candle alone
const FLOOR = k => -A.STOREYS.slice(0, k).reduce((a, s) => a + s.h, 0);
A.STOREYS.forEach((s, k) => { const whole = A.cake((k + 1) * A.PER - (k === 4 ? 2 : 0), { few: 1 }), before = k ? A.cake(k * A.PER, { few: 1 }) : ''; const m = k === 4 ? 56 : 14; pic('t' + k, -s.w / 2 - m, FLOOR(k) - s.h - 26, s.w + 2 * m, s.h + (k === 4 ? 86 : 60), whole.slice(before.length)); });
pic('one', -20, -64, 44, 68, A.one(0, 0, 1, BLUE));
pic('slot', -46, -64, 92, 70, `<path d="M-44 4V-44C-44-56-36-62-24-62H24C36-62 44-56 44-44V4z" fill="${BERRY[1]}"/><path d="M-40 4V-43C-40-53-33-58-23-58H20C30-58 34-53 34-43V4z" fill="${BERRY[0]}"/><path d="M-30-48H24V-24H-30z" fill="#2b0a12"/><path d="M-27-45H-11V-27H-27zM-9-45H7V-27H-9zM9-45H21V-27H9z" fill="#fff4e1"/><path d="M-22-14H22V-6H-22z" fill="#2b0a12"/><path d="M-26-17H26V-14H-26z" fill="${SUN[0]}"/><path d="M-34-52C-30-55-26-55-22-55" stroke="${BERRY[3]}" stroke-width="2.400" stroke-linecap="round"/><g fill="${SUN[0]}"><circle cx="-24" cy="-1" r="1.700"/><circle cx="-12" cy="-1" r="1.700"/><circle cx="0" cy="-1" r="1.700"/><circle cx="12" cy="-1" r="1.700"/><circle cx="24" cy="-1" r="1.700"/></g>`);
pic('seven', -8, -10, 16, 20, `<path d="M-5-7H6V-3L0 8H-4L1-3H-5z" fill="${BERRY[1]}"/>`);

export const FX = {
  // all balloons are held, then let go together; later one comes by now and then
  'ya-balloons': {
    intro: 5200, still: 2450, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), N = 26, X = w / 2, G = h - 6 * U, LET = 1700, s0 = pop(t / 700);
      if (t < 5400) for (let i = 0; i < N; i++) {
        const a = -PI / 2 + (hash(i, 1) - .5) * 2.1, R = (58 + 74 * hash(i, 2)) * U, bx = X + Math.cos(a) * R * 1.05, by = G - 62 * U + Math.sin(a) * R, s = (.62 + .3 * hash(i, 3)) * U, q = Math.max(0, t - LET - 260 * hash(i, 4)) / 1000, up = (34 * q + 62 * q * q * (.75 + .5 * hash(i, 5))) * U, x = bx + (hash(i, 6) - .5) * 90 * U * Math.min(1.6, q) + Math.sin(t / 420 + i) * 4 * U, y = by - up;
        if (y < -60 * U) continue; const tie = 1 - Math.min(1, q * 2.2);
        c.strokeStyle = '#ffffffaa'; c.lineWidth = 1.1 * U; c.globalAlpha = Math.min(1, s0); c.beginPath(); c.moveTo(x, y + 24 * s); c.quadraticCurveTo(mix(x + Math.sin(t / 300 + i) * 7 * U, (x + X) / 2 + 6 * U, tie), y + 50 * s, mix(x + Math.sin(t / 260 + i) * 5 * U, X, tie), mix(y + 78 * s, G - 34 * U, tie)); c.stroke(); c.globalAlpha = 1;
        put(c, 'b' + i % 5, x, y, Math.sin(t / 700 + i * 1.3) * .09, s * s0);
      }
      const out = smooth((t - 3600) / 900); if (out < 1) { c.globalAlpha = 1 - out; put(c, 'kid', X - 16 * U, G + Math.sin(Math.max(0, t - LET) / 130) * -2.4 * U * (t > LET && t < 3400 ? 1 : 0), 0, .95 * U * s0); c.globalAlpha = 1; }
      if (t > 4300) for (let i = 0; i < 9; i++) { const P = 11000 + 5000 * hash(i, 11), b = (t - 4300 - i * 1250) / P; if (b < 0) continue; const z = b % 1, n = Math.floor(b) * 9 + i, s = (.42 + .5 * hash(n, 12)) * U, x = w * (.06 + .88 * hash(n, 13)) + Math.sin(t / 1300 + n) * 12 * U, y = mix(h + 60 * U, -60 * U, z); c.strokeStyle = '#ffffff88'; c.lineWidth = U; c.beginPath(); c.moveTo(x, y + 24 * s); c.quadraticCurveTo(x + Math.sin(t / 500 + n) * 7 * U, y + 48 * s, x + Math.sin(t / 430 + n) * 4 * U, y + 74 * s); c.stroke(); put(c, 'b' + n % 5, x, y, Math.sin(t / 900 + n) * .1, s); }
    },
  },
  // the cake comes together: every storey drops onto the one below and squeezes a little
  'ya-cake': {
    intro: 7600, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), K = Math.min(1.02 * U, w / 380, (h - 20) / 270 * .8), X = w / 2, G = h - 17 * K, T0 = 500, STEP = 820; let push = 0;
      if (t > 5900) glow(c, X, G - A.CAKE_H * K - 40 * K, 190 * K * smooth((t - 5900) / 900), .34, [255, 214, 120]);
      put(c, 'plate', X, G + 3 * K + 60 * K * (1 - smooth(t / 500)), 0, K);
      for (let k = 4; k >= 0; k--) { const b = (t - T0 - k * STEP) / 1000 - .36; if (b > 0 && b < .7) push += Math.exp(-b * 7) * Math.sin(b * 26) * .05; }
      for (let k = 0; k < 5; k++) { const b = (t - T0 - k * STEP) / 1000; if (b <= 0) continue; const H = h * .9, d = b < .36 ? H * (1 - Math.pow(b / .36, 2)) : 0, q = Math.max(0, b - .36), sq = d ? -.05 : Math.exp(-q * 7) * Math.cos(q * 24) * .07, y = G - d; c.save(); c.translate(X, y + FLOOR(k) * K * (1 - Math.max(0, push))); c.scale(1 + sq * .8 + Math.max(0, push) * .4, 1 - sq); put(c, 't' + k, 0, -FLOOR(k) * K, 0, K); c.restore(); }
      const top = G - A.CAKE_H * K, b = (t - T0 - 5 * STEP - 150) / 1000;
      if (b > 0) { const d = b < .42 ? h * .5 * (1 - Math.pow(b / .42, 2)) : 0; put(c, 'one', X, top + 3 * K - d, d ? .12 : Math.exp(-(b - .42) * 5) * Math.sin((b - .42) * 22) * .14, .8 * K); if (t > 5900) fire(c, X + 2 * K, top - 45 * K, 1.25 * K * pop((t - 5900) / 500), t, 1); }
      // two bakers, one on each side, and paper once it's lit
      const go = smooth((t - 300) / 700) - smooth((t - 9500) / 900); if (go > 0) for (const m of [-1, 1]) { const x = X + m * (w / 2 + 40 * U - Math.min(72 * U, w * .17) * go); put(c, 'baker', x, h - 5 * U - Math.abs(Math.sin(t / 260 + m)) * 3 * U, 0, m * -1 * .86 * U, .86 * U); }
      const lit = smooth((t - 6000) / 500); if (lit > 0) { for (let i = 0; i < 46; i++) { const q = (t - 6000) / 1000 - .1 * hash(i, 1), a = -PI / 2 + (hash(i, 2) - .5) * 2.4, v = (150 + 190 * hash(i, 3)) * U; if (q <= 0) continue; const g = 1 - Math.exp(-q * 1.8), x = X + Math.cos(a) * v * g, y = top - 40 * K + Math.sin(a) * v * g + 34 * q * q * U; if (y < h + 9) bit(c, x, y, q * 3 * (hash(i, 4) - .5) + i, 1.05 * U, q * (4 + 5 * hash(i, 5)), PAPER[i % 6]); } snow(c, w, h, U, t, smooth((t - 6400) / 2500) * .8, 26, 3, 20); }
    },
  },
  // poppers in the corners go off one after another, then paper keeps coming down
  'ya-cannons': {
    intro: 6400, still: 2150, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), SHOTS = [[0, 700, 0], [1, 1150, 1], [2, 1650, 2], [3, 2050, 3], [0, 2700, 1], [1, 2950, 2]], at = [[20 * U, h - 32 * U], [w - 20 * U, h - 32 * U], [24 * U, h * .42], [w - 24 * U, h * .42]];
      snow(c, w, h, U, t, smooth((t - 2200) / 2600), 46, 7, 30);
      for (const [p, T, seed] of SHOTS) {
        const q = (t - T) / 1000; if (q <= 0 || q > 4.4) continue; const [x0, y0] = at[p], m = p % 2 ? -1 : 1, lift = p > 1 ? .62 : 1.12;
        for (let i = 0; i < 54; i++) { const a = -lift + (hash(i, seed + 20) - .5) * 1.05, v = (190 + 360 * hash(i, seed + 30)) * U, D = 2.1, g = (1 - Math.exp(-q * D)) / D, x = x0 + m * (Math.cos(lift) * 18 * U + Math.cos(a) * v * g), y = y0 - Math.sin(lift) * 18 * U + Math.sin(a) * v * g + 66 * U * (q - g) * .85; if (y > h + 9 || x < -9 || x > w + 9) continue; c.globalAlpha = 1 - smooth((q - 3.4) / 1); if (i % 9) bit(c, x + Math.sin(q * 4 + i) * 3 * U, y, i + q * 5 * (hash(i, 6) - .5), (.8 + .55 * hash(i, 7)) * U, q * (5 + 7 * hash(i, 8)) + i, PAPER[i % 6]); else { c.strokeStyle = PAPER[(i / 9 + seed) % 5 | 0]; c.lineWidth = 2.6 * U; c.beginPath(); for (let z = 0; z < 15; z++) c.lineTo(x - m * z * 3.1 * U * Math.min(1, q * 2), y + Math.sin(z * 1.05 + q * 9) * 4.4 * U + z * .9 * U); c.stroke(); } } c.globalAlpha = 1;
        if (q < .22) { glow(c, x0 + m * Math.cos(lift) * 22 * U, y0 - Math.sin(lift) * 22 * U, 46 * U * (1 + q * 3), .8 * (1 - q / .22), [255, 236, 190]); }
      }
      const gone = smooth((t - 4300) / 700);
      if (gone < 1) at.forEach(([x, y], p) => { const T = SHOTS[p][1], k = pop((t - 100 - p * 130) / 450), kick = SHOTS.reduce((a, s) => { const q = (t - s[1]) / 1000; return s[0] === p && q > 0 ? a + Math.exp(-q * 9) : a; }, 0), m = p % 2 ? -1 : 1, pre = t < T ? Math.sin(t / 28) * .03 * smooth((t - T + 500) / 400) : 0; c.save(); c.translate(x - m * (kick * 9 + gone * 70) * U, y + kick * 5 * U); c.scale(m, 1); put(c, 'p' + p, 0, 0, (p > 1 ? .95 : .45) - kick * .2 + pre, 1.35 * U * k); c.restore(); });
    },
  },
  // it gets dark, the candles light up one by one, burn, and are blown out with one breath from the left. Then again, slowly
  'ya-candles': {
    intro: 9000, still: 4300, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 21000, n = Math.max(7, Math.min(13, Math.round(w / (34 * U)))), b = t < 9000 ? t : 9000 + (t - 9000) % LOOP, late = t >= 9000, T = late ? (b - 9000 < 3000 ? -1 : b - 12000) : b - 500, OUT = late ? 13500 : 6200, G = h - 2 * U, dx = w / n;
      const lit = i => { const on = 220 * Math.abs(i - (n - 1) / 2) * .9, off = OUT + i / n * 700; return T < on ? 0 : T > off ? -((T - off) / 1000) : pop((T - on) / 420); };
      let sum = 0; for (let i = 0; i < n; i++) sum += Math.max(0, lit(i)); sum /= n;
      const dark = late ? .5 : .5 * smooth(t / 700); c.fillStyle = '#08030a'; c.globalAlpha = dark * (.35 + .65 * Math.min(1, sum)); const g = c.createLinearGradient(0, h * .2, 0, h); g.addColorStop(0, '#08030a00'); g.addColorStop(1, '#08030a'); c.fillStyle = g; c.fillRect(0, h * .2, w, h * .8); c.globalAlpha = 1;
      // the icing they stand in
      const rise = late ? 1 : smooth(t / 600), ice = 15 * U * rise; c.fillStyle = CREAM[1]; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h - ice); for (let i = 0; i <= 10; i++) c.quadraticCurveTo(w * (i + .25) / 10, h - ice - 5 * U, w * (i + .5) / 10, h - ice - 1.5 * U); c.lineTo(w, h); c.fill(); c.fillStyle = CREAM[0]; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h - ice + 3 * U); for (let i = 0; i <= 10; i++) c.quadraticCurveTo(w * (i + .25) / 10, h - ice - 2 * U, w * (i + .5) / 10, h - ice + 1.5 * U); c.lineTo(w, h); c.fill();
      const wind = smooth((T - OUT + 500) / 500) * (1 - smooth((T - OUT - 700) / 500));
      for (let i = 0; i < n; i++) {
        const x = dx * (i + .5) + (hash(i, 3) - .5) * dx * .3, s = (1.15 + .5 * hash(i, 4)) * U, y = G - 6 * U + (1 - rise) * 80 * U, H = 38 * s, k = lit(i); put(c, 'k' + i % 5, x, y, 0, s);
        c.strokeStyle = '#4a2a1a'; c.lineWidth = 1.7 * s; c.beginPath(); c.moveTo(x, y - H - 1 * s); c.lineTo(x + .5 * s, y - H - 5 * s); c.stroke();
        if (k > 0) fire(c, x + .4 * s, y - H - 4 * s, s * k * (1 - wind * .25), t, i, -wind * (.75 + .25 * Math.sin(t / 60 + i)));
        else if (k < 0 && k > -3.2) { const q = -k; if (q < .7) glow(c, x, y - H - 5 * s, 5 * s, 1 - q / .7, [255, 90, 30]); c.strokeStyle = '#e9e4ee'; c.lineWidth = (1.6 + q * 1.5) * s; c.globalAlpha = .5 * Math.min(1, q * 5) * (1 - q / 3.2); c.beginPath(); for (let z = 0; z <= 14; z++) { const v = z / 14, L = Math.min(1, q * .9) * 74 * s; c.lineTo(x + Math.sin(v * 6 - q * 3.4 + i) * 7 * s * v + q * 9 * s * v, y - H - 8 * s - v * L); } c.stroke(); c.globalAlpha = 1; }
      }
      // the breath: thin lines that run across
      if (wind > 0) { c.strokeStyle = '#fff'; c.lineWidth = 1.3 * U; for (let i = 0; i < 9; i++) { const q = fxClamp((T - OUT + 420 - i * 45) / 900), y = G - (34 + 58 * hash(i, 9)) * U, x = mix(-90 * U, w + 30 * U, q); c.globalAlpha = .55 * Math.sin(q * PI); c.beginPath(); for (let z = 0; z <= 12; z++) c.lineTo(x + z * 7 * U, y + Math.sin(z * .55 + i) * 3 * U); c.stroke(); } c.globalAlpha = 1; }
    },
  },
  // every sugar figure of the first year walks by, in the order it came
  'ya-year': {
    intro: 2600, still: 6000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), L = Object.keys(A.SUGAR), G = h - 9 * U, D = 44 * U, V = 34 * U, row = L.length * D, T = t / 1000, rise = smooth(t / 700);
      c.globalAlpha = rise; c.fillStyle = CREAM[1]; c.fillRect(0, G + 1 * U, w, h - G); c.fillStyle = CREAM[0]; c.fillRect(0, G - 2 * U, w, 5 * U); c.fillStyle = BERRY[0]; for (let i = -1; i < w / (22 * U) + 1; i++) { const x = i * 22 * U + (T * V) % (22 * U); c.fillRect(x, G + 5.5 * U, 11 * U, 2.6 * U); } c.globalAlpha = 1;
      const head = T * V + 190 * U * (1 - Math.exp(-T / 1.1)); for (let i = 0; i < Math.max(L.length, Math.ceil((w + D) / D)); i++) {
        let x = head - i * D - 10 * U; if (x < -D) continue; const R = Math.max(row, w + 2 * D); x = x > w + D ? ((x + D) % R) - D : x; if (x > w + D) continue;
        const ph = T * 5.2 + i * 1.9, hop = Math.abs(Math.sin(ph)), s = 1.22 * U; c.globalAlpha = .22; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, G - 1 * U, (11 - 3 * hop) * U, 2 * U, 0, 0, 7); c.fill(); c.globalAlpha = 1;
        put(c, 's-' + L[i % L.length], x, G - 17 * U - hop * 8 * U, Math.sin(ph) * .13, s * (1 + .05 * (1 - hop)), s * (1 - .07 * (1 - hop)));
      }
      // now and then one jumps up high and leaves a little paper
      const P = 3600, m = Math.floor((t - 1500) / P), q = (t - 1500 - m * P) / 1700; if (t > 1500 && q < 1) { const k = L[(m * 7) % L.length], x = w * (.14 + .72 * hash(m, 4)), y = G - 14 * U - Math.sin(q * PI) * Math.min(h * .55, 230 * U), s = 1.7 * U * Math.min(1, q * 6, (1 - q) * 6); put(c, 's-' + k, x, y, q * TAU * (hash(m, 5) > .5 ? 1 : -1), s); const e = (q - .5) * 1.7; if (e > 0) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + m, r = 62 * U * (1 - Math.exp(-e * 4)); c.globalAlpha = 1 - e / .85; bit(c, x + Math.cos(a) * r, G - 14 * U - Math.min(h * .55, 230 * U) + Math.sin(a) * r + 60 * e * e * U, i + e * 5, .9 * U, e * 9 + i, PAPER[i % 6]); } c.globalAlpha = 1; }
      snow(c, w, h, U, t, .5 * rise, 18, 5, 16);
    },
  },
  // three sevens, then the machine pours tickets, which pile up along the bottom
  'ya-tickets': {
    intro: 7400, still: 7200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), S = 1.25 * U, X = w / 2, Y = 74 * S + 6 * U - 150 * U * (1 - smooth(t / 520)) - 170 * U * smooth((t - 7600) / 900), win = t > 2350, N = Math.round(46 * Math.max(1, w / (340 * U))), jolt = win && t < 6400 ? Math.sin(t / 26) * .9 * U : 0;
      // the pile: each ticket has its own place on the ground, the later ones lie higher
      for (let i = 0; i < N; i++) {
        const q = (t - 2600 - i * 78 * 46 / N) / 1000; if (q <= 0) continue; const px = w * (.03 + .94 * hash(i, 1)), hill = (6 + 30 * i / N * (1 - Math.pow(Math.abs(px / w - .5) * 2, 2) * .6)) * U, s = (.62 + .16 * hash(i, 2)) * U, y1 = h - hill, y0 = Y - 8 * S, T = Math.sqrt(Math.max(1, y1 - y0) / (330 * U)) + .12, z = Math.min(1, q / T), x = mix(X + (hash(i, 3) - .5) * 30 * U, px, 1 - Math.pow(1 - z, 1.7)), y = z < 1 ? y0 - 40 * U * z * (1 - z) * 4 * hash(i, 4) + (y1 - y0) * z * z : y1 - Math.max(0, Math.sin(Math.min(1, (q - T) / .24) * PI)) * 7 * U, rest = (hash(i, 5) - .5) * 1.1;
        put(c, i % 4 === 3 ? 'tickb' : 'tick', x, y, z < 1 ? rest + (1 - z) * 7 * (hash(i, 6) - .5) : rest, s, s * (z < 1 ? Math.cos((1 - z) * 9) * .9 || .1 : 1));
      }
      if (Y > -20 * U) {
        put(c, 'slot', X + jolt, Y, 0, S);
        for (let k = 0; k < 3; k++) { const stop = 1050 + k * 450, x = X + jolt + [-19, -1, 15][k] * S, y = Y - 36 * S; c.save(); c.beginPath(); c.rect(x - (k < 2 ? 8 : 6) * S, y - 9 * S, (k < 2 ? 16 : 12) * S, 18 * S); c.clip(); if (t < stop) { const o = (t / 55 + k * .4) % 1; for (let j = -1; j < 2; j++) put(c, ['s-heart', 'seven', 's-gem', 's-egg'][(Math.floor(t / 55) + j + k + 8) % 4], x, y + (o + j) * 18 * S, 0, (Math.floor(t / 55) + j + k + 8) % 4 === 1 ? S * .9 : S * .5); } else put(c, 'seven', x, y + Math.exp(-(t - stop) / 90) * Math.sin((t - stop) / 32) * 4 * S, 0, S * .95); c.restore(); }
        if (win) for (let i = 0; i < 12; i++) { const on = (Math.floor(t / 170) + i) % 3 === 0, a = PI + i / 11 * PI; glow(c, X + Math.cos(a) * 43 * S, Y - 30 * S + Math.sin(a) * 33 * S, (on ? 9 : 5) * S, on ? .95 : .35, [255, 214, 120]); }
      }
      // later a few more float down
      if (t > 7400) for (let i = 0; i < 5; i++) { const P = 9000 + 3000 * hash(i, 11), b = (t - 7400 - i * 1700) / P; if (b < 0) continue; const z = b % 1, n = Math.floor(b) * 5 + i, y = mix(-30 * U, h + 30 * U, z), x = w * (.1 + .8 * hash(n, 12)) + Math.sin(z * 14 + n) * 26 * U; put(c, n % 3 ? 'tick' : 'tickb', x, y, Math.cos(z * 14 + n) * .5, .6 * U, .6 * U * (.55 + .45 * Math.cos(z * 22 + n))); }
    },
  },
};
