// Drawn profile effects for the fifth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxRand, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-5.js?v=1';
const S = A.stamps(), PI = Math.PI;
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 226, 122]) => { c.globalAlpha = al; c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const GOLD = ['#f0b93a', [['band', -.36, .1, '#fff0bd'], ['zig', -.02, .1, '#a86c18', 9], ['band', .32, .1, '#fff0bd'], ['dots', .64, .06, '#a86c18', 7]]];
const FUR = [A.FUR.brown, A.FUR.white, A.FUR.grey];

// ---------- the pictures ----------
const egg = (c, k, x, y, turn, s, sy) => S.put(c, 'egg' + k, [-32, -42, 64, 84], () => A.egg('e', 0, 0, 40, k < 0 ? GOLD : A.DESIGNS[k]), x, y, turn, s, sy);
const plain = (c, x, y, turn, s) => S.put(c, 'plain', [-32, -42, 64, 84], () => A.egg('e', 0, 0, 40, ['#fffaf0', []]), x, y, turn, s);
const head = (c, k, open, x, y, turn, s) => { const o = Math.round(open * 6) / 6; S.put(c, 'head' + k + '-' + o, [-20, -26, 40, 28], () => A.tulipHead(A.TULIP[k], o), x, y, turn, s); };
const leafy = (c, x, y, s, sy) => S.put(c, 'leafy', [-20, -42, 40, 44], () => `<path d="M0 0C-5-12-15-20-17-38-6-30-1-16 0 0z" fill="#58a63c"/><path d="M0 0C3-14 9-24 15-32 14-16 7-5 0 0z" fill="#3c832c"/>`, x, y, 0, s, sy);
const daisy = (c, x, y, turn, s) => S.put(c, 'daisy', [-11, -11, 22, 22], () => A.daisy(0, 0, 10), x, y, turn, s);
const blossom = (c, k, x, y, turn, s) => S.put(c, 'blossom' + k, [-11, -11, 22, 22], () => A.blossom(0, 0, 10, 0, k ? ['#ffe08a', '#f0a92e'] : undefined), x, y, turn, s);
const sit = (c, k, x, y, s, flip) => S.put(c, 'sit' + k, [-50, -124, 98, 126], () => A.rabbit(0, 0, 1, FUR[k]), x, y, 0, flip ? -s : s, s);
const jump = (c, k, x, y, turn, s, flip) => S.put(c, 'jump' + k, [-80, -76, 150, 86], () => A.hopper(0, 0, 1, FUR[k]), x, y, turn, flip ? -s : s, s);
const chick = (c, x, y, turn, s, flip, sq = 1) => S.put(c, 'chick', [-30, -55, 62, 58], () => A.chick(0, 0, 1), x, y, turn, flip ? -s : s, s * sq);
const lower = (c, x, y, turn, s) => S.put(c, 'lower', [-32, -10, 64, 52], () => A.halfShell(0, 0, 40, '#fff3d6', '#dcc7a0'), x, y, turn, s);
const cap = (c, x, y, turn, s) => S.put(c, 'cap', [-32, -42, 64, 50], () => A.capShell(0, 0, 40, '#fff3d6', '#dcc7a0'), x, y, turn, s);
const balloon = (c, k, x, y, turn, s) => S.put(c, 'balloon' + k, [-52, -202, 104, 206], () => A.eggBalloon('b', 0, 0, 200, A.DESIGNS[k]), x, y, turn, s);
const cloud = (c, x, y, s, al) => { c.globalAlpha = al; S.put(c, 'cloud', [-60, -46, 120, 50], () => A.cloud(0, 0, 1), x, y, 0, s); c.globalAlpha = 1; };
// one wing side, and the body, so that the wings can flap
const wing = k => { const [a, b, d] = A.WINGS[k]; return `<path d="M1-1C4-14 14-19 19-15 22-9 15 0 2 2z" fill="${b}"/><path d="M2-1.5C5-12 13-16.5 17-13.5 19-9 13-1.5 3 .8z" fill="${a}"/><path d="M1 1C9 0 15 4 14 10 11 16 4 13 1 4z" fill="${b}"/><path d="M2 2C8 1.5 12.5 5 12 9 9.5 13 5 11 2 4z" fill="${a}"/><circle cx="13.5" cy="-10.5" r="2.2" fill="${d}"/><circle cx="9" cy="8" r="1.7" fill="${d}"/>`; };
function butterfly(c, k, x, y, turn, s, flap) {
  c.save(); c.translate(x, y); c.rotate(turn); const f = .25 + .75 * Math.abs(Math.cos(flap));
  for (const m of [-1, 1]) S.put(c, 'wing' + k, [-1, -19, 24, 36], () => wing(k), 0, 0, 0, m * s * f, s);
  S.put(c, 'body', [-7, -15, 14, 27], () => '<path d="M0-7C1.6-5 1.6 6 0 10-1.6 6-1.6-5 0-7z" fill="#4a3040"/><path d="M0-6Q-2-11-5-13M0-6Q2-11 5-13" stroke="#4a3040" stroke-width=".9"/>', 0, 0, 0, s);
  c.restore();
}
// a tulip that has grown by up (0 to 1) and opened by open (0 to 1); its top moves with the wind
function tulip(c, k, x, y, h, up, open, bend, U) {
  if (up <= 0) return;
  const l = h * up, tx = x + bend * up, ty = y - l; c.strokeStyle = '#58a63c'; c.lineWidth = Math.max(1, 3 * U); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bend * .1, y - l * .5, tx, ty); c.stroke();
  leafy(c, x, y, h / 60 * smooth(up * 1.3), h / 60 * smooth(up * 1.2)); head(c, k, open, tx, ty + U, bend / h * .9, h / 60 * (.45 + .55 * smooth(up * 1.4 - .4)));
}
function grass(c, w, h, U, t, k, n, tall, col, seed) {
  if (k <= 0) return;
  c.strokeStyle = col; c.lineWidth = 2 * U; c.beginPath();
  for (let i = 0; i < n; i++) { const e = hash(i, seed), up = smooth(k * 1.5 - .5 * hash(i, seed + 1)), x = (i + e) / n * w, l = tall * U * (.45 + .75 * hash(i, seed + 2)) * up, b = (hash(i, seed + 3) - .5) * l * .7 + Math.sin(t / 1500 + x / w * 4 + e) * l * .1; if (l > 1) { c.moveTo(x, h + 2); c.quadraticCurveTo(x + b * .1, h - l * .6, x + b, h - l); } }
  c.stroke();
}
// a low hill along the bottom that rises by k
function hill(c, w, h, U, k, tall, col, ph) { if (k <= 0) return; const y = h - tall * U * k; c.fillStyle = col; c.beginPath(); c.moveTo(0, h + 1); c.lineTo(0, y + 8 * U * Math.sin(ph)); c.bezierCurveTo(w * .3, y - 16 * U * Math.cos(ph), w * .65, y + 14 * U * Math.sin(ph + 1), w, y - 6 * U * Math.cos(ph + 2)); c.lineTo(w, h + 1); c.fill(); }
const spark = (c, x, y, r, al) => { if (al <= 0) return; c.globalAlpha = Math.min(1, al); c.fillStyle = '#fffbe6'; c.beginPath(); c.moveTo(x, y - r); for (let i = 0; i < 4; i++) { const a = -PI / 2 + i * PI / 2, b = a + PI / 4, d = a + PI / 2; c.quadraticCurveTo(x + Math.cos(b) * r * .2, y + Math.sin(b) * r * .2, x + Math.cos(d) * r, y + Math.sin(d) * r); } c.fill(); c.globalAlpha = 1; };
const begin = (c, w, h) => { S.D = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
// a butterfly's own slow round in the box [x0, y0, x1, y1]
const roam = (i, t, [x0, y0, x1, y1]) => { const q = t / 1000, e = j => hash(i, j); return [x0 + (x1 - x0) * (.5 + .5 * Math.sin(q * (.16 + .1 * e(1)) + e(2) * 6.3)) + 14 * Math.sin(q * 1.1 + e(3) * 6), y0 + (y1 - y0) * (.5 + .5 * Math.sin(q * (.2 + .1 * e(4)) + e(5) * 6.3)) + 9 * Math.sin(q * 1.7 + e(6) * 6)]; };

export const FX = {
  // Painted Egg: a plain egg grows out of the grass and a brush paints it row by row. Later it gets the next pattern.
  'em-paint': {
    intro: 5600, still: 9000, make: R => ({ n: Math.floor(R() * 24) }),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), s = 1.5 * U, up = pop((t - 300) / 900), x = w * .5, y = h - 52 * U + (1 - up) * 90 * U, P = 15000, T0 = 1500, D = 3800;
      hill(c, w, h, U, smooth(t / 900), 26, '#6db24b', 1); grass(c, w, h, U, t, fxClamp((t - 200) / 1500), Math.round(w / U / 9), 26, '#3c832c', 5);
      const L = [0, 1, 5, 2, 4, 3]; for (let i = 0; i < 6; i++) { const m = i % 2 ? 1 : -1, d = 62 + 30 * Math.floor(i / 2), at = 3600 + 330 * i; tulip(c, L[i], x + m * d * U, h + 2, (62 - 9 * Math.floor(i / 2)) * U, smooth((t - at) / 1100), .2 + .7 * smooth((t - at - 900) / 900), (Math.sin(t / 1300 + i) * 4 + m * 4) * U, U); }
      if (up > 0) {
        const j = Math.max(0, Math.floor((t - T0) / P)), a = fxClamp((t - T0 - j * P) / D), pick = k => [0, 4, 2, 18, 3, 9, 10, 19, 14, 7][(st.n + k) % 10], tilt = .05 * Math.sin(t / 1400), H = 40 * s;
        c.save(); c.translate(x, y); c.rotate(tilt);
        if (j) egg(c, pick(j - 1), 0, 0, 0, s); else plain(c, 0, 0, 0, s);
        const line = -H * 1.08 + 2.16 * H * a, side = Math.sin(a * 34) * 30 * s;
        if (a > 0) { c.save(); if (a < 1) { c.beginPath(); c.moveTo(-60 * s, -H * 1.2); c.lineTo(60 * s, -H * 1.2); for (let q = 1; q >= -1.001; q -= .1) c.lineTo(q * 60 * s, line + 5 * s * Math.sin(q * 9 + a * 30)); c.clip(); } egg(c, pick(j), 0, 0, 0, s); c.restore(); }
        if (a > 0 && a < 1) S.put(c, 'brush', [-6, -72, 12, 92], () => '<path d="M-2.5-14H2.5L2-64Q0-68-2-64z" fill="#c9773a"/><path d="M.8-14H2.5L2-64Q1.4-67 .8-66z" fill="#8f4d22"/><path d="M-3.5-14H3.5V-2H-3.5z" fill="#cfd8e2"/><path d="M1-14H3.5V-2H1z" fill="#98a6b6"/><path d="M-3.5-2H3.5C4 6 2 12 0 17-2 12-4 6-3.5-2z" fill="#ff8fb1"/>', side * Math.sqrt(Math.max(.1, 1 - Math.pow(line / H, 2))), line - 12 * s, .75, .85 * s);
        c.restore();
        if (a >= 1) { const b = t - T0 - j * P - D; for (let i = 0; i < 7; i++) { const q = b - i * 130, g = i * .9 + .4; spark(c, x + Math.cos(g) * 46 * s, y + Math.sin(g) * 50 * s, 8 * U * Math.sin(fxClamp(q / 900) * PI), q > 0 && q < 900 ? 1 : 0); } }
      }
      grass(c, w, h, U, t, fxClamp((t - 500) / 1700), Math.round(w / U / 11), 17, '#8dcf57', 15);
      for (let i = 0; i < 5; i++) { const dx = w * (.05 + .9 * (i + .3) / 4.7), z = pop((t - 2400 - 260 * i) / 500); if (z > 0) daisy(c, dx, h - (9 + 7 * hash(i, 3)) * U, i, .62 * U * z); }
      for (let i = 0; i < 3; i++) { const b = t - 5200 - 900 * i; if (b > 0) { const [bx, by] = roam(i, t, [w * .1, h * .25, w * .9, h * .8]), q = smooth(b / 1800); butterfly(c, i, bx, by + (1 - q) * h * .7, .35 * Math.sin(t / 900 + i * 2), .72 * U, t / 90 + i); } }
    },
  },
  // Tulip Garden: rows of tulips grow from the back to the front, open one after another and move in the wind
  'em-tulips': {
    intro: 5200, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h); hill(c, w, h, U, smooth(t / 900), 24, '#5fa83f', 2);
      for (let r = 0; r < 3; r++) {
        const n = Math.max(4, Math.round(w / U / (34 + r * 9))), tall = [96, 72, 50][r];
        for (let i = 0; i < n; i++) { const e = hash(i, r + 1), side = Math.abs((i + .5) / n - .5) * 2, x = (i + .2 + .6 * e) / n * w, at = 250 + r * 700 + 900 * hash(i, r + 7) + 700 * (1 - side), wind = Math.sin(t / 1500 + x / w * 3 + r) * 5 + Math.sin(t / 620 + i) * 1.2; tulip(c, (i * 5 + r * 2) % 6, x, h + 3, tall * (.62 + .5 * side + .2 * e) * U, smooth((t - at) / 1300), smooth((t - at - 1300) / 1100) * (.45 + .5 * e), wind * U, U * (.8 + r * .1)); }
        grass(c, w, h, U, t, fxClamp((t - 200 - r * 500) / 1600), Math.round(w / U / 10), 22 - r * 4, ['#3c832c', '#58a63c', '#8dcf57'][r], 5 + r * 10);
      }
      for (let i = 0; i < 4; i++) { const b = t - 3900 - 700 * i; if (b > 0) { const [x, y] = roam(i + 4, t, [w * .06, h * .2, w * .94, h * .78]), q = smooth(b / 2200), m = i % 2 ? 1 : -1; butterfly(c, i, x + m * (1 - q) * w * .8, y, .4 * Math.sin(t / 1000 + i * 2), (.6 + .2 * hash(i, 9)) * U, t / 95 + i); } }
    },
  },
  // Rabbit Run: rabbits jump across, and flowers come up where they land
  'em-rabbits': {
    intro: 5600, still: 13900, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 11000, J = 640; hill(c, w, h, U, smooth(t / 800), 34, '#7cc04b', .4); hill(c, w, h, U, smooth((t - 200) / 900), 18, '#58a63c', 2.4);
      grass(c, w, h, U, t, fxClamp((t - 300) / 1500), Math.round(w / U / 10), 20, '#3c832c', 4);
      const n = Math.max(4, Math.round(w / U / 62)), step = (w + 200 * U) / n, S0 = .62 * U;
      const run = [[0, 0, 1, 1], [1, 900, .8, 1], [2, 1650, .62, 1], [1, 5200, .7, -1]];     // which rabbit, when, how big, which way
      const spots = []; for (let i = 0; i <= n; i++) spots.push(-100 * U + i * step);
      // the flowers: each one opens the first time the first rabbit lands beside it
      for (let i = 0; i <= n; i++) for (let k = 0; k < 3; k++) { const x = spots[i] + (k - 1) * 17 * U, z = pop((t - 700 - (i + .5) * J - k * 170) / 620); if (z > 0 && x > -20 && x < w + 20) { const y = h - (13 + 9 * hash(i, k)) * U; c.strokeStyle = '#3c832c'; c.lineWidth = 1.6 * U; c.beginPath(); c.moveTo(x, h); c.lineTo(x, y); c.stroke(); if (k === 1) daisy(c, x, y, i, .72 * U * z); else blossom(c, k >> 1, x, y, i + k, .68 * U * z); } }
      run.forEach(([k, d, s, m], r) => {
        const a = t - 700 - d; if (a < 0) return; const b = a % LOOP, g = b / J, i = Math.floor(g), f = g - i; if (i >= n + 1) return;
        const air = fxClamp((f - .16) / .72), x0 = spots[i], x = x0 + step * smooth(air), y = h - (4 + r % 3) * U - Math.sin(air * PI) * 44 * U * s, X = m > 0 ? x : w - x;
        if (air > 0 && air < 1) jump(c, k, X, y, m * (-.42 + .84 * air), S0 * s * 1.05, m < 0); else sit(c, k, X, y, S0 * s, m < 0);
      });
      grass(c, w, h, U, t, fxClamp((t - 500) / 1700), Math.round(w / U / 12), 13, '#a4db74', 14);
      for (let i = 0; i < 2; i++) { const b = t - 4200 - 900 * i; if (b > 0) { const [x, y] = roam(i + 9, t, [w * .1, h * .3, w * .9, h * .75]); c.globalAlpha = smooth(b / 900); butterfly(c, i * 2, x, y, .3 * Math.sin(t / 900 + i), .66 * U, t / 90 + i); c.globalAlpha = 1; } }
    },
  },
  // Butterfly Cloud: butterflies rise from the bottom in a spiral, then each flies its own round along the edges
  'em-butterflies': {
    intro: 5200, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), N = 26; grass(c, w, h, U, t, fxClamp(t / 1400), Math.round(w / U / 10), 18, '#3c832c', 8);
      for (let i = 0; i < 7; i++) { const z = pop((t - 300 - 160 * i) / 600); if (z > 0) blossom(c, i % 2, w * (.05 + .9 * (i + .4) / 6.8), h - (8 + 8 * hash(i, 2)) * U, i, .7 * U * z); }
      for (let i = 0; i < N; i++) {
        const b = t - 500 - i * 95; if (b <= 0) continue;
        const e = j => hash(i, j), a = b / 2600, rise = fxClamp(a), m = i % 2 ? 1 : -1, g = i * .62 + a * 5.2, r = (30 + 75 * rise) * U, sx = w / 2 + Math.cos(g) * r, sy = h + 20 * U - (h * .98 + 20 * U) * Math.pow(rise, .85) * (.35 + .65 * (i / N)) + Math.sin(g) * 14 * U;
        const edge = i % 3, box = edge === 0 ? [w * .02, h * .05, w * .2, h * .95] : edge === 1 ? [w * .8, h * .05, w * .98, h * .95] : [w * .05, i % 2 ? h * .02 : h * .84, w * .95, i % 2 ? h * .14 : h * .96], [ex, ey] = roam(i + 20, t, box), k = smooth((b - 2300) / 2200), x = sx + (ex - sx) * k, y = sy + (ey - sy) * k;
        c.globalAlpha = Math.min(1, b / 300); butterfly(c, i % 5, x, y, .5 * Math.sin(t / 800 + i) + m * .2, (.42 + .42 * e(9)) * U, t / (70 + 40 * e(3)) + i); c.globalAlpha = 1;
      }
    },
  },
  // Blossom Rain: branches grow in at the top, blossoms open, petals fall slowly and gather at the bottom
  'em-blossom': {
    intro: 5200, still: 9500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), g = smooth(t / 2200), B = [[[-10, 26], [44, 34], [92, 22], [150, 34]], [[40, 33], [70, 58], [104, 62]], [[90, 23], [120, 8], [158, 6]]], q = (P, s) => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(s * n)), f = s * n - i, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + Math.sin(f * PI) * 3]; };
      for (const m of [-1, 1]) {
        c.save(); if (m > 0) { c.translate(w, 0); c.scale(-1, 1); } c.translate(0, Math.sin(t / 1700 + m) * 2 * U); c.scale(U * (m > 0 ? .86 : 1), U * (m > 0 ? .86 : 1));
        B.forEach((P, k) => { const l = fxClamp(g * 1.6 - k * .35); if (l <= 0) return; for (const [col, lw] of [['#6b432f', 7 - k * 2], ['#a06a4c', 2.6 - k * .7]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 18 * l; i++) { const [x, y] = q(P, i / 18); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } });
        B.forEach((P, k) => { const n = [11, 6, 7][k]; for (let i = 0; i < n; i++) { const s = (i + .8) / n, z = pop((t - 1100 - k * 450 - s * 1500) / 520); if (z <= 0) continue; const [x, y] = q(P, Math.min(1, s)), a = hash(i, k + 3) * 6.3, d = 6 * hash(i, k + 5); blossom(c, 0, x + Math.cos(a) * d, y + Math.sin(a) * d, a, (.62 + .4 * hash(i, k)) * z); } });
        c.restore();
      }
      const heap = fxClamp((t - 4000) / 16000), cols = ['#ffb7cd', '#ff9dba', '#ffd9e4'];
      for (let i = 0; i < 60 * heap; i++) { c.fillStyle = cols[i % 3]; c.save(); c.translate(hash(i, 31) * w, h - (1 + 5 * hash(i, 32)) * U); c.rotate(hash(i, 33) * 3); c.beginPath(); c.ellipse(0, 0, 5 * U, 2.6 * U, 0, 0, 7); c.fill(); c.restore(); }
      for (let i = 0; i < 34; i++) { const P = 9000 + 5000 * hash(i, 41), b = t - 2300 - 9000 * hash(i, 42); if (b < 0) continue; const f = (b % P) / P, x = hash(i, 43) * w * 1.1 + 34 * U * Math.sin(b / 1500 + i) - f * 40 * U, y = (.06 + .98 * f) * h; c.globalAlpha = Math.min(1, f * 12, (1 - f) * 8); c.fillStyle = cols[i % 3]; c.save(); c.translate(x, y); c.rotate(b / 900 + i); c.scale(1, .35 + .65 * Math.abs(Math.sin(b / 700 + i))); c.beginPath(); c.moveTo(0, -5 * U); c.bezierCurveTo(5 * U, -4 * U, 4 * U, 4 * U, 0, 5 * U); c.bezierCurveTo(-4 * U, 4 * U, -5 * U, -4 * U, 0, -5 * U); c.fill(); c.restore(); }
      c.globalAlpha = 1;
    },
  },
  // Hatching Eggs: eggs roll in, shake and crack one after another, and a chick looks out of each
  'em-chicks': {
    intro: 6000, still: 9500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), n = w / U < 260 ? 3 : 5, order = [2, 0, 4, 1, 3]; hill(c, w, h, U, smooth(t / 800), 20, '#6db24b', 1.6); grass(c, w, h, U, t, fxClamp((t - 200) / 1500), Math.round(w / U / 9), 22, '#3c832c', 6);
      for (let i = 0; i < n; i++) {
        const s = (.78 + .22 * hash(i, 2)) * U * .8, x1 = w * (i + .5) / n, side = i < n / 2 ? -1 : 1, r = smooth((t - 250 - 140 * i) / 1300), x = x1 + side * (1 - r) * w * .6, y = h - 36 * s, at = 1900 + 780 * order[i];
        if (r <= 0) continue;
        const a = t - at, shake = a > -700 && a < 0 ? Math.sin(t / 34) * .16 * smooth(1 + a / 700) : 0, roll = side * (1 - r) * 5;
        if (a < 0) { plain(c, x, y, roll + shake, s); if (a > -900) { c.save(); c.translate(x, y); c.rotate(shake); c.scale(s, s); c.strokeStyle = '#8a6d45'; c.lineWidth = 1.8; c.beginPath(); const m = 1 - Math.min(0, a) / -900; for (let k = 0; k <= 9 * m; k++) { const px = -27 + k * 6, py = -2 + (k % 2 ? -5 : 3); if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); c.restore(); } continue; }
        const up = pop(a / 520), hop = Math.max(0, Math.sin(t / 420 + i * 2.1)) * (Math.floor(t / 2640 + i * .7) % 3 ? 0 : 5) * U, look = Math.floor(t / 3100 + i * .37) % 2 === 0;
        chick(c, x, y + (30 - 26 * up) * s + 4 * s - hop, .05 * Math.sin(t / 600 + i), s * 1.06, look, 1 + .03 * Math.sin(t / 260 + i)); lower(c, x, y, .03 * Math.sin(t / 800 + i), s);
        const fl = fxClamp(a / 900); if (fl < 1) { c.globalAlpha = 1 - fl * fl; cap(c, x + side * 46 * s * fl, y - (30 + 70 * Math.sin(fl * PI * .8)) * s, side * 2.4 * fl, s); c.globalAlpha = 1; }
      }
      grass(c, w, h, U, t, fxClamp((t - 500) / 1700), Math.round(w / U / 12), 12, '#8dcf57', 16);
      for (let i = 0; i < 6; i++) { const z = pop((t - 5200 - 180 * i) / 500); if (z > 0) daisy(c, w * (.03 + .94 * i / 5), h - (7 + 5 * hash(i, 5)) * U, i, .55 * U * z); }
    },
  },
  // Egg Balloons: hot air balloons rise slowly past clouds, over two hills
  'em-balloons': {
    intro: 5200, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h);
      for (let i = 0; i < 5; i++) { const P = 60000 + 20000 * hash(i, 2), x = ((hash(i, 1) + t / P) % 1) * (w + 140 * U) - 70 * U; cloud(c, x, h * (.1 + .16 * i), (.5 + .4 * hash(i, 3)) * U, .5 * smooth(t / 1500)); }
      const L = [[2, .5, .78, 0, 1], [3, .16, .5, 700, .74], [9, .82, .56, 1300, .8], [0, .32, .24, 2000, .56], [14, .68, .2, 2500, .5], [18, .07, .16, 3000, .42], [7, .94, .3, 3300, .46]];
      L.slice().reverse().forEach(([k, fx, fy, d, s], i) => { const a = t - 300 - d; if (a <= 0) return; const r = 1 - Math.pow(1 - fxClamp(a / 5200), 3), x = fx * w + Math.sin(t / 4200 + i * 1.7) * 9 * U, y = h + 190 * s * U - (h + 190 * s * U - fy * h - 60 * s * U) * r + Math.sin(t / 2600 + i * 2.3) * 7 * U; balloon(c, k, x, y, .035 * Math.sin(t / 2100 + i), s * .72 * U); });
      hill(c, w, h, U, smooth(t / 900), 36, '#8fce5a', .8); hill(c, w, h, U, smooth((t - 200) / 900), 20, '#58a63c', 2.2); grass(c, w, h, U, t, fxClamp((t - 500) / 1500), Math.round(w / U / 11), 12, '#3c832c', 9);
      for (let i = 0; i < 8; i++) { const z = pop((t - 1200 - 200 * i) / 600); if (z > 0) blossom(c, i % 2, w * (.04 + .92 * i / 7), h - (7 + 10 * hash(i, 4)) * U, i, .56 * U * z); }
    },
  },
  // Golden Eggs: a golden egg rises with slowly turning rays, small ones roll in around it
  'em-golden': {
    intro: 5000, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), up = pop((t - 700) / 1200), s = 1.35 * U, x = w / 2, y = h - 50 * U + (1 - up) * 80 * U, lit = smooth((t - 1300) / 1500);
      if (lit > 0) {
        c.save(); c.translate(x, y); c.rotate(t / 16000); const R = Math.hypot(w, h), G = c.createRadialGradient(0, 0, 0, 0, 0, R * .7); G.addColorStop(0, `rgba(255,226,122,${.34 * lit})`); G.addColorStop(1, 'rgba(255,226,122,0)'); c.fillStyle = G; c.beginPath();
        for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; c.moveTo(0, 0); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a + .2) * R, Math.sin(a + .2) * R); } c.fill(); c.restore(); glow(c, x, y, 120 * U, .6 * lit);
      }
      hill(c, w, h, U, smooth(t / 900), 16, '#8a7a1e', 1); grass(c, w, h, U, t, fxClamp((t - 200) / 1500), Math.round(w / U / 9), 22, '#a8922a', 7);
      if (up > 0) egg(c, -1, x, y, .04 * Math.sin(t / 1500), s);
      for (let i = 0; i < 8; i++) { const m = i % 2 ? 1 : -1, d = 58 + 32 * Math.floor(i / 2), r = 1 - Math.pow(1 - fxClamp((t - 1500 - 240 * i) / 1500), 3), z = (.42 + .16 * hash(i, 4)) * U, X = x + m * (d * U + (1 - r) * w * .8); if (r > 0 && X > -30 && X < w + 30) egg(c, -1, X, h - 32 * z, m * (1 - r) * 9 + .1 * m, z); }
      grass(c, w, h, U, t, fxClamp((t - 500) / 1700), Math.round(w / U / 12), 12, '#e5cf62', 17);
      for (let i = 0; i < 22; i++) { const P = 5200 + 3600 * hash(i, 1), b = t - 2300 - 4000 * hash(i, 2); if (b < 0) continue; const f = (b % P) / P, k = Math.floor(b / P); spark(c, w * hash(i + k * 31, 3) + 12 * U * Math.sin(b / 1300 + i), h - f * h * .95, (3 + 4 * hash(i, 5)) * U * (.6 + .4 * Math.sin(b / 260)), Math.sin(f * PI)); }
    },
  },
};
