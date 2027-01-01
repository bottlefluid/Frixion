// Drawn profile effects for the twelfth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-12.js?v=1';
const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, floor, abs, exp, hypot, atan2 } = Math;
const hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => max(.3, min(1.25, Math.pow(min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 176, 82]) => { if (al <= 0 || r <= 0) return; c.globalAlpha = min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };

// ---------- the pictures: the browser draws each one once, then it is stamped ----------
const PIC = {}; let SC = 1, made = 0;
const pic = (key, x, y, w, h, svg) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`); PIC[key] = { i, box: [x, y, w, h], at: {} }; return i.decode().catch(() => { }); };
// part: [from, to] of the picture's height, from 0 (top) to 1
function put(c, key, x, y, turn, sx, sy = sx, part) {
  const p = PIC[key]; if (!p || !p.i.naturalWidth) return; const [bx, by, bw, bh] = p.box, k = max(.15, Math.ceil(max(abs(sx), abs(sy)) * SC * 4) / 4); let s = p.at[k];
  if (!s) { if (++made > 160) { for (const q in PIC) PIC[q].at = {}; made = 1; } s = p.at[k] = document.createElement('canvas'); s.width = max(1, Math.ceil(bw * k)); s.height = max(1, Math.ceil(bh * k)); s.getContext('2d').drawImage(p.i, 0, 0, s.width, s.height); }
  c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(sx, sy);
  if (part) { const [a, b] = part; c.drawImage(s, 0, s.height * a, s.width, max(.5, s.height * (b - a)), bx, by + bh * a, bw, bh * (b - a)); } else c.drawImage(s, bx, by, bw, bh);
  c.restore();
}
const begin = (c, w, h) => { SC = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
const box = (key, r, top, low, svg) => pic(key, -r, -top, 2 * r, top + low, svg);
for (let k = 0; k < 4; k++) box('leaf' + k, 11, 11, 11, A.leaf(0, 0, 1, 0, k));
box('bat', 38, 24, 22, A.bat(0, 0, 1, 0, ['#574a7a', '#9a8ac4'])); box('spider', 20, 20, 20, A.spider(0, 0, .8, 0, true, ['#3b3152', '#6b5d8a']));
for (let k = 0; k < 3; k++) { box('ghost' + k, 42, 70, 12, A.ghost(0, 0, 1, k)); } box('hand', 26, 62, 6, `<path d="M-8 6L-6-12H6L8 6z" fill="${A.BONE[1]}"/>` + A.boneHand(0, -8, 1.2)); box('handb', 26, 62, 6, `<path d="M-8 6L-6-12H6L8 6z" fill="${A.BONE[1]}"/>` + A.boneHand(0, -8, 1.2, 0, true));
for (const h of [0, 1]) { pic('dark' + h, -362, -300, 680, 306, A.manor('x', 0, 0, 1, { h, lit: 0 })); pic('lit' + h, -362, -300, 680, 306, A.manor('x', 0, 0, 1, { h, lit: 105 })); }
box('cat', 40, 66, 6, A.cat(0, 0, 1, false, { c: ['#3b3152', '#6b5d8a'] })); box('cat1', 46, 70, 6, A.cat(0, 0, 1, true, { c: ['#2b2440', '#54467c'] })); box('pumpkin', 36, 62, 6, A.pumpkin(0, 0, 1, true, 0)); box('pumpkin0', 36, 62, 6, A.pumpkin(0, 0, 1, false, 0, { leaf: 1 }));
// a candle on a brass plate, without its flame. The flame is drawn by itself, so that it can bend
[46, 66, 34, 84, 52, 72, 40].forEach((t, k) => pic('wax' + k, -16, -t - 8, 32, t + 14, `<path d="M-5 4H5L8 6H-8z" fill="${A.GOLD[2]}"/><ellipse cy="1" rx="13" ry="3.600" fill="${A.GOLD[0]}"/><path d="M-12 0C-8 2 8 2 12 0" stroke="${A.GOLD[1]}" stroke-width="1"/><path d="M-6 0V${-t}C-4 ${-t + 2} 4 ${-t + 2} 6 ${-t}V0C3 2-3 2-6 0z" fill="#f6ecd2"/><path d="M2 1V${-t + 1}L6 ${-t}V0z" fill="#d9c79c"/><path d="M-6 ${-t}C-8 ${-t + 9}-7 ${-t + 15}-5 ${-t + 15}S-3.500 ${-t + 8}-3 ${-t + 5}zM6 ${-t}C7.500 ${-t + 14} 5 ${-t + 20} 3.500 ${-t + 20}S2 ${-t + 9} 1.500 ${-t + 4}z" fill="#fffbe8"/><ellipse cy="${-t}" rx="6" ry="1.800" fill="#fffbe8"/><path d="M0 ${-t}V${-t - 5}" stroke="#2a1a10" stroke-width="1.400"/>`));
const TALL = [46, 66, 34, 84, 52, 72, 40], HOT = [['#ff9a2e', '#ffd76a', '#fffbe0'], ['#2fbf78', '#7dffb4', '#f0fff6']], GLOW = [[255, 176, 82], [70, 235, 150]];
// one flame: its foot at x y, s: how big, b: how far it bends
function flame(c, x, y, s, b, t, h) { if (s <= .02) return; const f = s * (1 + .1 * sin(t * 13) + .07 * sin(t * 21)); glow(c, x, y - 7 * s, 30 * s * (1 + .06 * sin(t * 9)), .5, GLOW[h]); [[1, 0], [.66, 1], [.34, 2]].forEach(([k, j]) => { const H = 21 * f * k, W = 5.6 * s * k, q = b * H; c.fillStyle = HOT[h][j]; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - W * 1.5, y - H * .12, x - W + q * .3, y - H * .5, x + q, y - H); c.bezierCurveTo(x + W * .8 + q * .5, y - H * .55, x + W * 1.5, y - H * .14, x, y); c.fill(); }); }
// the front door, 92 wide and 150 high: the frame with its steps, and the door itself (drawn closed, hinges on the left)
const DOOR = [['#6b432b', '#8f6140', '#46291a', '#d8cbb0', '#b0a184', '#77717c'], ['#2f3a4a', '#465569', '#1c2531', '#7f93a8', '#5a6c80', '#3d4a5c']];
for (const h of [0, 1]) { const d = DOOR[h];
  pic('frame' + h, -74, -172, 148, 180, `<path d="M-72 8V0H72V8zM-62 0V-7H62V0z" fill="${d[5]}"/><path d="M-72 0H72V2H-72zM-62-7H62V-5H-62z" fill="#fff" opacity=".25"/><path fill-rule="evenodd" d="M-52-7V-118C-52-158 52-158 52-118V-7H38V-116C38-142-38-142-38-116V-7z" fill="${d[3]}"/><path d="M38-7V-116C38-130 18-138 0-136V-148C28-148 52-140 52-118V-7z" fill="${d[4]}" opacity=".7"/><path d="M-58-112H-32V-106H-58zM32-112H58V-106H32zM-58-14H-32V-7H-58zM32-14H58V-7H32z" fill="${d[3]}"/><path d="M-9-150L-6-134H6L9-150 0-158z" fill="${d[4]}"/><g transform="translate(64 -74)">${A.lantern(0, 0, .62, !!h)}</g><g transform="translate(-64 -74)">${A.lantern(0, 0, .62, !!h)}</g>`);
  pic('leafd' + h, 0, -142, 78, 138, `<path d="M0-7V-116C0-142 76-142 76-116V-7z" fill="${d[0]}"/><path d="M0-7V-116C0-142 76-142 76-116V-7H70V-114C70-134 6-134 6-114V-7z" fill="${d[2]}"/><path d="M13-98C13-122 34-126 34-122V-74H13zM42-122C42-126 63-122 63-98V-74H42zM13-64H34V-18H13zM42-64H63V-18H42z" fill="${d[2]}"/><path d="M16-96C16-116 31-120 31-117V-77H16zM45-117C45-120 60-116 60-96V-77H45zM16-61H31V-21H16zM45-61H60V-21H45z" fill="${d[1]}"/><path d="M34-88C34-94 42-94 42-88 46-80 42-74 38-74S30-80 34-88z" fill="${A.GOLD[2]}"/><circle cx="38" cy="-80" r="5" stroke="${A.GOLD[0]}" stroke-width="2.400"/><circle cx="67" cy="-58" r="3.400" fill="${A.GOLD[0]}"/>`); }
pic('hole', -38, -142, 76, 138, '<path d="M-38-7V-116C-38-142 38-142 38-116V-7z" fill="#0b0708"/>');
// leaves that lie along the bottom, more of them in the corners
function pile(c, w, h, U, k, seed) { for (let j = 0; j < 46; j++) { const a = hash(j, seed), q = a * a * .5, x = (j % 2 ? 1 - q : q) * w, y = h - (2 + 16 * (1 - min(x, w - x) / (w * .5)) * hash(j, seed + 1)) * U, s = pop((k - hash(j, seed + 2) * .8) * 5); if (s > 0) put(c, 'leaf' + j % 4, x, y, hash(j, seed + 3) * TAU, (.8 + .5 * hash(j, seed + 4)) * U * s); } }

export const FX = {
  // a gust takes the leaves across the profile, then they come down one by one and lie at the bottom
  'ka-wind': {
    intro: 4600, still: 1900, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000;
      pile(c, w, h, U, (T - 1.2) / 3, 3);
      for (let k = 0; k < 46; k++) { const s0 = hash(k, 1) * 1.9, e = T - s0, D = 1.5 + .9 * hash(k, 2); if (e < 0 || e > D) continue; const z = e / D, r = (12 + 34 * hash(k, 3)) * U, tw = z * (5 + 4 * hash(k, 4)) + k, x = mix(-40 * U, w + 40 * U, z) + r * cos(tw), y = h * (1.05 - .95 * hash(k, 5) * (.4 + .6 * z)) - h * .18 * sin(z * PI) + r * .7 * sin(tw), s = (1 + 1.1 * hash(k, 6)) * U; put(c, 'leaf' + k % 4, x, y, tw * 1.4, s * cos(tw * 1.7), s); }
      for (let k = 0; k < 7; k++) { const P = 8 + 5 * hash(k, 11), e0 = T - 3.4 - k * 1.3; if (e0 < 0) continue; const n = floor(e0 / P), z = (e0 % P) / P, x = w * (.06 + .88 * hash(k + n * 7, 12)) + sin(z * 9 + k) * 20 * U, y = mix(-20 * U, h - 6 * U, z), s = (1 + .7 * hash(k, 13)) * U; put(c, 'leaf' + (k + n) % 4, x, y, z * 7 + k, s * cos(z * 11 + k), s); }
    },
  },
  // a swarm of bats comes up from below and is gone; later one or two fly by
  'kb-wind': {
    intro: 4600, still: 1500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, bat = (x, y, s, a, k, col) => put(c, 'bat', x, y, a, s * (.86 + .14 * sin(T * 19 + k)), s * (.78 + .26 * sin(T * 19 + k)));
      for (let k = 0; k < 34; k++) { const s0 = .1 + hash(k, 1) * 1.7, D = 1.7 + .8 * hash(k, 2), z = (T - s0) / D; if (z < 0 || z > 1) continue; const L = k % 2 ? 1 : -1, x0 = w * (.5 - L * .2 * hash(k, 3)), x = x0 + L * (w * .62 + 40 * U) * (1 - cos(z * (1.4 + hash(k, 4)))) + sin(z * 8 + k) * 14 * U, y = h + 30 * U - (h + 80 * U) * (z ** (.75 + .5 * hash(k, 5))), s = (.62 + .85 * hash(k, 6)) * U * (1 - .2 * z); bat(x, y, s, L * .3 * sin(z * 3), k); }
      for (let k = 0; k < 3; k++) { const P = 7.5 + 2 * k, e0 = T - 3.8 - k * 2.6; if (e0 < 0) continue; const n = floor(e0 / P), e = e0 % P, D = 4.6, L = hash(n, k) > .5 ? 1 : -1, z = e / D; if (z > 1) continue; const y = h * (.12 + .7 * hash(n, k + 5)) + sin(z * 9 + k) * 22 * U; bat(L > 0 ? mix(-40 * U, w + 40 * U, z) : mix(w + 40 * U, -40 * U, z), y - h * .14 * z, (.75 + .5 * hash(n, k + 9)) * U, L * .12, k * 2); }
      const g = smooth((T - 3) / 1.5); [[.09, .965, 0], [.9, .955, 2.2], [.2, .985, 4.1]].forEach(([x, y, d]) => { const o = (T + d) % 6.2, b = min(1, max(0, abs(o - 3.1) * 9 - .2)); c.globalAlpha = g; c.fillStyle = '#ffd24a'; for (const m of [-1, 1]) { c.beginPath(); c.ellipse(x * w + m * 6 * U, y * h, 4 * U, 3 * U * b, m * .35, 0, TAU); c.fill(); } c.globalAlpha = 1; });
    },
  },
  ...Object.fromEntries([0, 1].map(H => [H ? 'kb-windows' : 'ka-windows', {
    // the house at the bottom: one window after another lights up. After dark ghosts come out of them
    intro: 5200, still: H ? 5600 : 4700, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = min(w / 690, h * .42 / 300), X = w / 2 + 22 * S, up = smooth(T / .9), Y = h + (1 - up) * 300 * S;
      const lit = A.WINDOWS.map((_, k) => T - 1 - (H ? k * .012 : k * .034));
      glow(c, X, h - 60 * S, 230 * S, .34 * fxClamp((T - 1.2) / 3), GLOW[H]);
      put(c, 'dark' + H, X, Y, 0, S);
      c.save(); c.beginPath(); A.WINDOWS.forEach(([k, x, y, ww, hh], j) => { if (lit[j] > 0 && !(k !== 'D' && (T * 1.7 + j * 7.3) % 31 < .12)) c.rect(X + (x - ww / 2 - 1.5) * S, Y + (y - (k === 'r' ? hh / 2 : hh) - 2) * S, (ww + 3) * S, (hh + 3) * S); }); c.clip(); put(c, 'lit' + H, X, Y, 0, S); c.restore();
      if (!H) { A.WINDOWS.forEach(([, x, y, , hh], j) => { const e = lit[j]; if (e > 0 && e < .5) glow(c, X + x * S, Y + (y - hh / 2) * S, 26 * S, .8 * (1 - e * 2)); }); return; }
      for (let k = 0; k < 9; k++) { const P = 9, e0 = T - 1.8 - k * .42; if (e0 < 0) continue; const n = floor(e0 / P), e = e0 % P, D = 5.4 + hash(k, 4) * 1.6, z = e / D; if (z > 1) continue; const [, x, y, , hh] = A.WINDOWS[floor(hash(k, n + 21) * 100)], L = hash(k, n + 3) > .5 ? 1 : -1, s = mix(.14 * S / U, .5 + .34 * hash(k, 8), smooth(z * 2.4)) * U, x1 = w * (.12 + .76 * hash(k + n * 9, 6)); c.globalAlpha = min(1, z * 9) * (1 - smooth((z - .74) / .26)) * .94; put(c, 'ghost' + k % 3, mix(X + x * S, x1, smooth(z * 1.5)) + sin(e * 2 + k) * 12 * U * min(1, z * 4), mix(Y + (y - hh * .2) * S, h * (.1 + .3 * hash(k, 7)), smooth(z * .9 + .05)), .12 * sin(e * 2.3 + k), s * L, s); c.globalAlpha = 1; }
    },
  }])),
  ...Object.fromEntries([0, 1].map(H => [H ? 'kb-candles' : 'ka-candles', {
    // seven candles light up, a draught bends their flames. After dark they burn green and hands come up between them
    intro: 4800, still: H ? 6900 : 4300, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = min(1.05 * U, w / 330), G = w / 7.3, wind = T > 5 ? exp(-3 * (((T - 5) % 9) - 1.2) ** 2) : 0;
      if (H) for (let k = 0; k < 6; k++) { const P = 7.4, e0 = T - 3.4 - k * .55; if (e0 < 0) continue; const n = floor(e0 / P), e = e0 % P, r = smooth(e / 1.1) * (1 - smooth((e - 4.4) / .8)), x = w / 2 + (k - 2.5) * G, y = h + (70 - 66 * r) * S * (1 + .25 * hash(k, n)); put(c, k % 2 ? 'hand' : 'handb', x + sin(e * 2 + k) * 3 * U, y, .16 * sin(e * 2.6 + k * 2), S * (.95 + .3 * hash(k, 3))); }
      for (let k = 0; k < 7; k++) { const x = w / 2 + (k - 3) * G, rise = pop((T - .1 - .09 * abs(k - 3)) / .7), y = h - 6 * S + (1 - rise) * 120 * S; put(c, 'wax' + k, x, y, 0, S); }
      for (let k = 0; k < 7; k++) { const x = w / 2 + (k - 3) * G, e = T - 1.1 - k * .28, y = h - 6 * S - (TALL[k] + 4) * S; if (e <= 0) continue; flame(c, x, y, pop(e / .5) * 1.15 * S * (1 - .45 * wind * (.5 + .5 * hash(k, 2))), .12 * sin(T * 2.3 + k) + .8 * wind, T + k * 3, H); if (e < .6) for (let j = 0; j < 5; j++) { const a = -PI / 2 + (hash(k, j) - .5) * 2.6, v = 46 * e * U; glow(c, x + cos(a) * v, y + sin(a) * v + 40 * e * e * U, 3.2 * U, .9 * (1 - e / .6), GLOW[H]); } }
      for (let k = 0; k < 14; k++) { const P = 4 + 3 * hash(k, 31), e0 = T - 3 - k * .3; if (e0 < 0) continue; const z = (e0 % P) / P, n = floor(e0 / P); glow(c, w * hash(k + n * 14, 32) + sin(z * 6 + k) * 10 * U, h - 60 * S - z * h * .5, 2.4 * U, .8 * sin(z * PI), GLOW[H]); }
    },
  }])),
  ...Object.fromEntries([0, 1].map(H => [H ? 'kb-door' : 'ka-door', {
    // somebody knocks, the door opens: a cat, or a pumpkin. After dark a ghost flies right out at you
    intro: 6400, still: H ? 3900 : 3600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = min(.98 * U * 1.1, w / 190), P = 11, n = floor(T / P), e = T % P, in0 = n ? 1 : pop(T / .7), X = w / 2, Y = h - 4 * S + (1 - in0) * 190 * S;
      const knock = [1.1, 1.38, 1.66].reduce((a, k) => a + (e > k && e < k + .16 ? sin((e - k) * 90) * (1 - (e - k) / .16) : 0), 0), open = smooth((e - 2.2) / (H ? .5 : 1.1)) * (1 - smooth((e - 8.6) / (H ? .16 : 1))), ang = open * 1.28;
      if (e > 1.05 && e < 2) for (const k of [1.1, 1.38, 1.66]) { const q = (e - k) / .4; if (q > 0 && q < 1) { c.globalAlpha = (1 - q) * .8; c.strokeStyle = H ? '#aef5cf' : '#ffe2a0'; c.lineWidth = 2 * U; for (const m of [-1, 1]) { c.beginPath(); c.arc(X, Y - 80 * S, (54 + 26 * q) * S, m > 0 ? -.5 : PI - .5, m > 0 ? .5 : PI + .5); c.stroke(); } c.globalAlpha = 1; } }
      glow(c, X, Y - 74 * S, 150 * S, .55 * open, GLOW[H]); put(c, 'hole', X, Y, 0, S);
      c.save(); c.beginPath(); c.rect(X - 38 * S, Y - 142 * S, 76 * S, 135 * S); c.clip(); glow(c, X, Y - 50 * S, 120 * S, .95 * open, GLOW[H]);
      const who = smooth((e - 3.1) / 1.1) * (1 - smooth((e - 7.6) / .8)); if (!H && who > 0) put(c, n % 2 ? 'pumpkin0' : 'cat', X + 10 * S, Y - 7 * S + (1 - who) * 60 * S, 0, .98 * S); else if (H && n % 2 && who > 0) put(c, 'cat1', X + 8 * S, Y - 7 * S + (1 - who) * 60 * S, 0, .9 * S); c.restore();
      put(c, 'frame' + H, X, Y, 0, S);
      put(c, 'leafd' + H, X - 38 * S + knock * 1.6 * S, Y, 0, S * max(.06, cos(ang)), S);
      if (!H) { for (let k = 0; k < 9; k++) { const z = (e - 2.6 - k * .12) / 3.2; if (z < 0 || z > 1) continue; const L = k % 2 ? 1 : -1; put(c, 'leaf' + k % 4, X + L * z * w * .55 * (.4 + .6 * hash(k, n)), Y - 20 * S - sin(z * PI) * (60 + 60 * hash(k, 2)) * S + 20 * z * S, z * 9 + k, U * (1 + .5 * hash(k, 3)) * cos(z * 12 + k), U * (1 + .5 * hash(k, 3))); } return; }
      if (!(n % 2)) { const z = (e - 2.7) / 2.9; if (z > 0 && z < 1) { const q = z * z, s = mix(.55 * S, h / 92, q); c.globalAlpha = min(1, z * 8) * (1 - smooth((z - .62) / .38)) * .92; put(c, 'ghost1', X + sin(z * 7) * 16 * U, mix(Y - 10 * S, h * .9, smooth(z * 1.1)), .1 * sin(z * 9), s); c.globalAlpha = 1; } }
      for (let k = 0; k < 12; k++) { const z = (e - 2.5 - k * .16) / 3.4; if (z < 0 || z > 1) continue; glow(c, X + (hash(k, n) - .5) * 120 * S * (.5 + z), Y - 30 * S - z * h * .55, 4 * U, .7 * sin(z * PI), GLOW[1]); }
    },
  }])),
};
