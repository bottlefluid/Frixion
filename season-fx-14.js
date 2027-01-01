// Drawn profile effects for the fourteenth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-14.js?v=1';
const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, floor, abs, exp, hypot, atan2 } = Math;
const hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => max(.3, min(1.25, Math.pow(min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 210, 122]) => { if (al <= 0 || r <= 0) return; c.globalAlpha = min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };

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
for (let k = 0; k < 5; k++) for (const two of [0, 1]) { const H = A.home(k, (k * 3 + 1) % 5, 42, 24, two); box(`h${k}${two}`, 34, 88, 5, H); box(`l${k}${two}`, 34, 88, 5, A.lit(k, 42, 24, two).replace(/<g class="gl-smoke">.*$/, '')); }
for (const [k, r, top] of [['spruce', 24, 68], ['clock', 24, 108], ['lamp', 10, 52], ['penguin', 14, 30], ['snowman', 21, 46], ['xmas', 28, 88], ['gifts', 20, 30]]) box(k, r, top, 5, A.MINI[k][3]());
pic('loco', -7, -28, 46, 32, A.LOCO.replace(/<g class="gl-puff">.*$/, ''));
const wagon = (c, more) => `<path d="M-20-16H20V-5H-20z" fill="${c[0]}"/><path d="M10-16H20V-5H10z" fill="${c[2]}"/><path d="M-20-16H20v1.800H-20z" fill="${c[1]}"/>${more}<path d="M20-7h8" stroke="${A.INK}" stroke-width="2"/>` + [-12, 12].map(x => `<circle cx="${x}" cy="-3.500" r="4" fill="${A.INK}"/><circle cx="${x}" cy="-3.500" r="2.400" fill="${A.RED[0]}"/>`).join('');
pic('w0', -22, -60, 52, 64, wagon(A.PINE, A.g(-10, -16, .62, A.MINI.gifts[3]()) + A.g(9, -16, .7, A.MINI.gifts[3](), 0, true)));
pic('w1', -22, -60, 52, 64, `<path d="M-19-36H19V-14H-19z" fill="${A.RED[0]}"/><path d="M10-36H19V-14H10z" fill="${A.RED[2]}"/>${[-15, -4, 7].map(x => `<path d="M${x - 1}-31h9v11h-9z" fill="#fff"/><path d="M${x}-30h7v9h-7z" fill="#ffd27a"/><path d="M${x}-30h7l-7 9z" fill="#fff3c9"/>`).join('')}<path d="M-22-36H22V-39H-22z" fill="${A.INK}"/><path d="M-22-38Q-21-44-14-44H14Q21-44 22-38z" fill="#fff"/>` + wagon(A.RED, ''));
pic('w2', -24, -60, 54, 64, `<path d="M-19-17L16-22 19-15H-19z" fill="${A.OAK[2]}"/>` + A.g(-19, -21, .56, A.MINI.spruce[3](), 84) + wagon(A.SLATE, ''));
// snow along the bottom: how high it lies at x (0 to 1)
const hill = (x, seed) => .62 + .13 * sin(x * 5.1 + seed) + .09 * sin(x * 11.7 + seed * 2.3) + .2 * Math.pow(abs(x - .5) * 2, 2);
function bank(c, w, h, top, seed, k, color, edge) {
  if (k <= 0) return; const line = () => { c.beginPath(); c.moveTo(-4, h + 4); for (let i = 0; i <= 40; i++) c.lineTo(w * i / 40, h - top * hill(i / 40, seed) * k); c.lineTo(w + 4, h + 4); c.closePath(); };
  c.fillStyle = color; line(); c.fill(); if (edge) { c.save(); line(); c.clip(); c.translate(0, top * .16); c.fillStyle = edge; c.globalAlpha = .55; line(); c.fill(); c.restore(); c.globalAlpha = 1; }
}
function flakes(c, w, h, U, T, count, seed, k = 1, wind = 0) {
  c.fillStyle = '#fff';
  for (let j = 0; j < count; j++) { const r = (1.3 + 2.5 * hash(j, seed)) * U, v = (.07 + .07 * hash(j, seed + 1)) * (.7 + r / (4 * U)), q = (hash(j, seed + 2) + T * v) % 1, in_ = fxClamp(T * 1.4 - hash(j, seed + 3) * 1.6); if (in_ <= 0) continue; const x = ((hash(j, seed + 4) + .03 * sin(T * .8 + j) + wind * q) % 1 + 1) % 1; c.globalAlpha = in_ * k * (.55 + .4 * hash(j, seed + 5)) * min(1, (1 - q) * 8); c.beginPath(); c.arc(x * w, q * (h + 10) - 5, r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}
function star(c, x, y, r, a) { if (r <= .2) return; c.globalAlpha = min(1, a); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i * PI / 4, d = i % 2 ? r * .22 : r; c.lineTo(x + cos(q) * d, y + sin(q) * d); } c.fill(); c.globalAlpha = 1; }

export const FX = {
  // snow falls and piles up, and every few seconds a penguin slides through it on its belly
  'gb-snow': {
    intro: 5200, still: 6300, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, k = smooth(T / 5), top = h * .17;
      flakes(c, w, h, U, T, 46, 3, .7);
      bank(c, w, h, top * 1.18, 1.4, k, '#b4cfe6');
      const e = T < 4 ? -1 : (T - 4) % 9, run = e / 3.6, back = T > 4 && floor((T - 4) / 9) % 2 === 1;
      bank(c, w, h, top, 4, k, '#e3eef8', '#ffffff');
      if (run > 0 && run < 1.06) {
        const s = 1.5 * U, p = back ? 1 - run : run, at = x => h - top * hill(x / w, 4) * k, x = mix(-50 * s, w + 50 * s, p), d = back ? -1 : 1, slope = atan2(at(x + 9) - at(x - 9), 18), y = at(x) + 3 * U;
        for (let j = 0; j < 16; j++) { const a = hash(j, 31), q = (run * 9 + a) % 1, X = x - d * (14 + q * 46 + a * 10) * s, Y = at(X) - sin(q * PI) * (10 + 18 * hash(j, 32)) * s; c.globalAlpha = .85 * (1 - q); c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, (2.4 + 3.4 * hash(j, 33)) * s * (1 - q * .5), 0, TAU); c.fill(); } c.globalAlpha = 1;
        c.save(); c.translate(x, y); c.rotate(slope); c.scale(d, 1); put(c, 'penguin', -14 * s, -8 * s + sin(T * 21) * .8 * s, PI / 2 - .12, s); c.restore();
      }
      bank(c, w, h, top * .52, 7.7, k, '#ffffff');
      flakes(c, w, h, U * 1.35, T, 26, 14, .95);
    },
  },
  // the toy train: it comes around again and again
  'gb-train': {
    intro: 1200, still: 3400, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, k = smooth(T / 1.4), top = h * .15, s = 1.62 * U, y = h - top * .5;
      flakes(c, w, h, U, T, 40, 5, .75);
      bank(c, w, h, top * 1.35, 2.2, k, '#a9c6df');
      for (let j = 0; j < 7; j++) { const x = [.05, .16, .3, .55, .69, .86, .96][j], q = pop((T - .3 - j * .12) / .6); put(c, 'spruce', x * w, h - top * 1.35 * hill(x, 2.2) * k + 5 * U, 0, (.8 + .5 * hash(j, 6)) * U * max(.01, q)); }
      bank(c, w, h, top, 5.1, k, '#dfeaf5');
      c.globalAlpha = k; c.strokeStyle = A.OAK[2]; c.lineWidth = 3.4 * s; c.setLineDash([3.4 * s, 4.6 * s]); c.beginPath(); c.moveTo(0, y + 2.4 * s); c.lineTo(w, y + 2.4 * s); c.stroke(); c.setLineDash([]); c.strokeStyle = A.SLATE[1]; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(0, y + .6 * s); c.lineTo(w, y + .6 * s); c.stroke(); c.globalAlpha = 1;
      const L = 46 * s, len = 3 * 48 * s + 40 * s, trip = 6.4, gap = 8.2, n = floor((T - .9) / gap), at = (T - .9) % gap, X = u => mix(-20 * s, w + len + 60 * s, u / trip);
      for (let j = 0; j < 40 && T > .9; j++) {     // smoke: each puff stays where it was made
        const born = j * .16, e = at - born; if (e < 0 || e > 2.6 || born > trip) continue; const q = e / 2.6, x = X(born) + 25 * s - q * 22 * s, r = (3.5 + 11 * q) * s; c.globalAlpha = .6 * (1 - q) * min(1, e * 8); c.fillStyle = hash(j, 3) > .5 ? '#fff' : '#d5e3f0'; c.beginPath(); c.arc(x + sin(j * 2.1) * 4 * s, y - (26 + 34 * Math.sqrt(q)) * s, r, 0, TAU); c.fill();
      } c.globalAlpha = 1;
      if (T > .9 && at < trip) { const x = X(at), b = j => abs(sin(T * 9 + j)) * -.7 * s; for (let j = 2; j >= 0; j--) put(c, 'w' + [0, 1, 2][j], x - (31 + j * 48) * s, y + b(j + 1), 0, s); put(c, 'loco', x, y + b(0), 0, s); glow(c, x + 33 * s, y - 11 * s, 26 * s, .5); }
      bank(c, w, h, top * .36, 8.3, k, '#ffffff');
      flakes(c, w, h, U * 1.3, T, 20, 17, .95);
    },
  },
  // ice flowers grow in from the four corners and along the edges
  'gb-frost': {
    intro: 5600, still: 5600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000;
      if (st.w !== w || st.h !== h) {
        st.w = w; st.h = h; const S = [], R = min(w, h * .8), stem = (x, y, a, len, d0, depth, seed) => {     // [x0, y0, x1, y1, when it starts, how long it takes, width]
          const N = max(4, floor(len / (11.5 * U))), q = len / N; let px = x, py = y, turn = (hash(seed, 2) - .5) * .09;
          for (let i = 0; i < N; i++) { a += turn + (hash(seed, i + 9) - .5) * .05; const X = px + cos(a) * q, Y = py + sin(a) * q, d = d0 + i * q; S.push([px, py, X, Y, d, q, (depth ? .8 : 1.5) + (1 - i / N) * (depth ? .8 : 1.6)]); px = X; py = Y; if (depth < 2 && i > 0 && i < N - 1 && !(depth && i % 2)) { const l = len * (depth ? .3 : .36) * (1 - i / N * .72) * (.75 + .5 * hash(seed, i + 40)); for (const sd of [-1, 1]) if (l > (depth ? 9 : 7) * U) stem(px, py, a + sd * (.92 + .12 * hash(seed, i)), l, d + q, depth + 1, seed * 7 + i * 3 + sd); } }
        };
        [[0, 0, .1], [w, 0, PI / 2 + .1], [w, h, PI + .1], [0, h, -PI / 2 + .1]].forEach(([x, y, a], j) => { for (let i = 0; i < 3; i++) stem(x, y, a + .12 + i * .62 + (hash(j, i) - .5) * .2, R * [.4, .5, .42][(i + j) % 3] * (.85 + .3 * hash(j, i + 5)), i * 24 * U, 0, j * 10 + i + 1); });
        for (let i = 0; i < 4; i++) { const left = i % 2, y = h * [.3, .47, .62, .78][i]; stem(left ? 0 : w, y, left ? -.25 + .5 * hash(i, 8) : PI + .25 - .5 * hash(i, 8), R * (.16 + .08 * hash(i, 9)), 150 * U + i * 20 * U, 0, 90 + i); }
        st.S = S; st.max = max(...S.map(s => s[4] + s[5])); st.tips = S.filter((s, i) => i % 23 === 7);
      }
      const k = smooth(T / 5.2) * st.max, near = smooth(T / 4);
      for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]]) glow(c, x, y, min(w, h) * .62 * near, .5 * near, [205, 232, 250]);
      for (const pass of [0, 1]) { c.strokeStyle = pass ? '#ffffff' : '#7cc0ea'; c.globalAlpha = pass ? .92 : .5; for (const wd of [0, 1, 2]) { c.lineWidth = ([.9, 1.7, 2.7][wd] + (pass ? 0 : 1.7)) * U; c.beginPath(); for (const s of st.S) { if ((s[6] < 1.3 ? 0 : s[6] < 2.1 ? 1 : 2) !== wd) continue; const q = fxClamp((k - s[4]) / s[5]); if (q <= 0) continue; c.moveTo(s[0], s[1]); c.lineTo(mix(s[0], s[2], q), mix(s[1], s[3], q)); } c.stroke(); } }
      c.globalAlpha = 1;
      st.tips.forEach((s, i) => { if (k < s[4] + s[5]) return; const q = (T * .33 + hash(i, 4)) % 1, a = q < .25 ? sin(q * 4 * PI) : 0; star(c, s[2], s[3], 9 * U * a, a); });
      flakes(c, w, h, U * .9, T, 16, 21, .8 * near);
    },
  },
  // a village comes up along the bottom, house after house. Then the windows light up
  'gb-town': {
    intro: 5600, still: 6400, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, k = smooth(T / 1.2), top = h * .1;
      flakes(c, w, h, U, T, 46, 9, .75);
      if (st.w !== w) { st.w = w; const L = []; let x = -6 * U, i = 0; const KIND = ['spruce', 'h01', 'h10', 'clock', 'h20', 'spruce', 'h31', 'h40', 'spruce', 'h11', 'h00', 'spruce', 'h21', 'h30', 'h41']; while (x < w + 20 * U) { const a = KIND[i % KIND.length], W = (a === 'spruce' ? 34 : a === 'clock' ? 44 : 54) * 1.18 * U; L.push([a, x + W / 2, (1.1 + .2 * hash(i, 3)) * U, hash(i, 5)]); x += W; i++; } st.L = L; st.order = L.map((_, j) => j).sort((a, b) => hash(a, 11) - hash(b, 11)); }
      const N = st.L.length, gap = 2.4 / N; bank(c, w, h, top * 1.7, 3.1, k, '#a9c6df');
      st.L.forEach(([a, x, s, r], j) => {
        const born = .5 + st.order.indexOf(j) * gap, q = pop((T - born) / .65), y = h - top * 1.7 * hill(x / w, 3.1) * k + 6 * U; if (q <= 0) return; put(c, a, x, y, 0, s * (.5 + .5 * q), s * q); if (a[0] !== 'h') { if (a === 'clock') { const on = fxClamp((T - 3.3) / .5); glow(c, x, y - 54 * s, 22 * s, .35 * on); } return; }
        const on = fxClamp((T - 3.5 - r * 1.6) / .3); if (on > 0) { c.globalAlpha = on; put(c, 'l' + a.slice(1), x, y, 0, s); c.globalAlpha = 1; glow(c, x, y - 15 * s, 42 * s, .34 * on * (.9 + .1 * sin(T * 2 + j))); }
        for (let i = 0; i < 4 && on >= 1; i++) { const e = (T * .22 + i / 4 + r) % 1, hi = a[2] === '1' ? 15 + 20 : 23.5; c.globalAlpha = .5 * sin(e * PI); c.fillStyle = '#eaf3fc'; c.beginPath(); c.arc(x + (11 + 9 * e + sin(e * 6 + j) * 2) * s, y - (24 + hi + 9 + e * 32) * s, (2 + 4.5 * e) * s, 0, TAU); c.fill(); } c.globalAlpha = 1;
      });
      bank(c, w, h, top, 6.2, k, '#e3eef8');
      for (let j = 0; j < 5; j++) { const a = ['lamp', 'snowman', 'lamp', 'gifts', 'lamp'][j], x = [.13, .31, .5, .7, .88][j] * w, q = pop((T - 2.6 - j * .14) / .6), y = h - top * hill(x / w, 6.2) * k + 5 * U, s = 1.25 * U; if (q <= 0) continue; put(c, a, x, y, 0, s * q); if (a === 'lamp') glow(c, x, y - 38 * s, 34 * s, .6 * fxClamp((T - 4) / .4)); }
      bank(c, w, h, top * .45, 9.4, k, '#ffffff');
      flakes(c, w, h, U * 1.35, T, 22, 23, .95);
    },
  },
};
