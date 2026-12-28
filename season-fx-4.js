// Drawn profile effects for March's Seasonal Pass, in the same shape as the FX_DRAW entries in script.js. They use its
// helpers (fxClamp, fxEase, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
const OG = {
  D: 1, pics: {}, count: 0,
  hash: (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); },
  smooth: x => { x = fxClamp(x); return x * x * (3 - 2 * x); },
  // grows a little too big, then settles
  pop: x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; },
  unit: (w, h) => Math.max(.26, Math.min(1.2, Math.pow(Math.min(w, h) / 400, .72))),
  dot(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); },
  glow(c, x, y, r, al, col) { c.globalAlpha = al; c.drawImage(fxBlob(col || OG.GOLD, 96), x - r, y - r, 2 * r, 2 * r); },
  GOLD: [255, 205, 96],

  // ---------- small pictures, drawn once for each size and stamped many times ----------
  // name -> [left, top, width, height, draw(c, which one)], in their own units with 0 0 at the foot
  P: {},
  path: d => OG.P[d] || (OG.P[d] = new Path2D(d)),
  fill(c, d, col) { c.fillStyle = col; c.fill(OG.path(d)); },
  line(c, d, col, w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(OG.path(d)); },
  stamp(c, name, kind, x, y, turn, sx, sy = sx) {
    const [l, t, w, h, draw] = OG.ART[name], k = Math.max(.25, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) * OG.D * 5) / 5), key = name + kind + ':' + k;
    let s = OG.pics[key];
    if (!s) {
      if (++OG.count > 500) { OG.pics = {}; OG.count = 1; }
      s = OG.pics[key] = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k);
      const g = s.getContext('2d'); g.scale(k, k); g.translate(-l, -t); g.lineCap = g.lineJoin = 'round'; draw(g, kind);
    }
    c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(sx, sy); c.drawImage(s, l, t, w, h); c.restore();
  },
  GREEN: [['#6aa53f', '#4b8233', '#1f3a1c'], ['#4f8d36', '#336426', '#16300f'], ['#a5d160', '#6aa53f', '#2f5a26'], ['#2f5a26', '#1f4319', '#10240c']],
  FLOWER: [['#fff6e0', '#f3b7c0'], ['#ffe9b0', '#e9a93a'], ['#f9d3da', '#e58ea0']],
  petal: 'M0 0C-4.6-2.1-4.6-7 0-6.7 4.6-7 4.6-2.1 0 0z',
  ART: {
    ivy: [-10, -15, 20, 18, (c, k) => {
      const g = OG.GREEN[k];
      OG.fill(c, 'M0 0C-2 .8-5 1-6.4-.8-5.6-2.6-6-4-8.4-5.4-5.8-6-4.4-7-4-8.8-2.4-8.8-1-10 0-13.4 1-10 2.4-8.8 4-8.8 4.4-7 5.8-6 8.4-5.4 6-4 5.6-2.6 6.4-.8 5 1 2 .8 0 0z', g[0]);
      OG.fill(c, 'M0 0V-13.4C1-10 2.4-8.8 4-8.8 4.4-7 5.8-6 8.4-5.4 6-4 5.6-2.6 6.4-.8 5 1 2 .8 0 0z', g[1]);
      OG.line(c, 'M0 1.6V-10M0-3L-5.4-4.8M0-3L5.4-4.8M0-1L-3.8-.6M0-1L3.8-.6', g[2], .7);
    }],
    leaf: [-6, -15, 12, 18, (c, k) => {
      const g = OG.GREEN[k];
      OG.fill(c, 'M0 0C-5-2.6-5.4-8.6 0-14 5.4-8.6 5-2.6 0 0z', g[0]); OG.fill(c, 'M0 0V-14C5.4-8.6 5-2.6 0 0z', g[1]);
      OG.line(c, 'M0 2V-11M0-4.4L-2.6-6.6M0-4.4L2.6-6.6', g[2], .7);
    }],
    bud: [-4, -9, 8, 11, (c, k) => {
      OG.fill(c, 'M0 1C-3.4-1-3-5.5 0-8 3-5.5 3.4-1 0 1z', OG.FLOWER[k][0]); OG.fill(c, 'M0 1C1.6-1 1.6-5 0-8 3-5.5 3.4-1 0 1z', OG.FLOWER[k][1]);
      OG.fill(c, 'M0 1.6C-3.4 1-3.6-1.6-2.8-3.2-1.6-2.6-.8-1.8 0-.6.8-1.8 1.6-2.6 2.8-3.2 3.6-1.6 3.4 1 0 1.6z', '#4b8233');
    }],
    petal: [-5, -8, 10, 9, (c, k) => { OG.fill(c, OG.petal, OG.FLOWER[k][0]); OG.line(c, OG.petal, '#6b4a2a', .7); OG.fill(c, 'M0 0C-1.5-1.2-1.5-3.9 0-3.7 1.5-3.9 1.5-1.2 0 0z', OG.FLOWER[k][1]); }],
    heart: [-3, -3, 6, 6, c => { c.fillStyle = '#e9b949'; c.beginPath(); c.arc(0, 0, 1.9, 0, 7); c.fill(); c.fillStyle = '#ffe39a'; c.beginPath(); c.arc(-.6, -.6, .8, 0, 7); c.fill(); }],
    bloom: [-9, -9, 18, 18, (c, k) => { for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * 1.25664); OG.ART.petal[4](c, k); c.restore(); } OG.ART.heart[4](c); }],
    // mushrooms: 0 gold, 1 brown, 2 cream; the stem alone and the cap alone, so that they can grow one after the other
    stem: [-7, -25, 14, 27, c => {
      OG.fill(c, 'M-3.6 1C-1.8-6-2-16-2.6-24H2.6C2-16 1.8-6 3.8 1z', '#fff0d2'); OG.fill(c, 'M.6 1C.8-7 .8-16 1-24H2.6C2-16 1.8-6 3.8 1z', '#d3bd93');
      OG.line(c, 'M-2.4-18.5C-1-16.8 1-16.8 2.4-18.5', '#c9ae7c', 1.6);
    }],
    cap: [-15, -16, 30, 21, (c, k) => {
      const [a, b, d, s] = [['#e9b949', '#ffe39a', '#a86c18', '#fff6dc'], ['#c9773a', '#f0ab6a', '#7f3f1c', '#ffeccb'], ['#f1e3bd', '#fffaf0', '#b9a06c', '#e0a94a']][k];
      OG.fill(c, 'M-13 .6C-13-9-7.5-15 0-15S13-9 13 .6C9 3.4-9 3.4-13 .6z', a); OG.fill(c, 'M-13 .6C-13-9-7.5-15 0-15-5.6-11.5-8-6-7.8 2.2-10 1.9-12 1.4-13 .6z', b);
      OG.fill(c, 'M5.5-13.6C10.5-11.6 13-6 13 .6 11.5 1.7 9 2.3 6.5 2.5 9-3 8.6-9 5.5-13.6z', d); OG.fill(c, 'M-12.7 .6C-8-1.2 8-1.2 12.7 .6 8 3.3-8 3.3-12.7 .6z', '#7a4c18');
      OG.line(c, 'M-8 1.2L-5 .1M-4 1.9L-2.5 .2M0 2.1V.2M4 1.9L2.5 .2M8 1.2L5 .1', '#f6d38a', .8);
      c.fillStyle = s; [[-1.5, -10.5, 2.2], [5, -6.5, 1.7], [-6.5, -5, 1.6], [1, -4.3, 1.2], [9.3, -2.6, 1]].forEach(q => { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[2] * .8, 0, 0, 7); c.fill(); });
    }],
    snail: [-15, -17, 32, 19, c => {
      OG.fill(c, 'M-13 0C-9-2-6-4.5-1-5L7-4.5C9-5.5 9.5-8 11-9.5 13.5-10.5 15.5-8.5 15-6 14.5-2.5 12 0 8 0z', '#c9b27c'); OG.fill(c, 'M-13 0C-6-1.5 4-1 14.2-3 13-1 10.5 0 8 0z', '#a68c55'); OG.line(c, 'M12.3-9.5L11.5-13.5M14-9L15-12.8', '#c9b27c', 1);
      c.fillStyle = '#26301c'; c.beginPath(); OG.dot(c, 11.5, -13.7, 1); OG.dot(c, 15, -13, 1); c.fill();
      c.fillStyle = '#a4642a'; c.beginPath(); c.arc(-1, -8, 7.2, 0, 7); c.fill(); c.fillStyle = '#e0a552'; c.beginPath(); c.arc(-1.9, -8.9, 5.6, 0, 7); c.fill(); OG.line(c, 'M4.5-6C2-2.5-4.5-3-5.5-7.5-6-12 0-13.5 1.6-10 2.5-7.5-1-5.8-2-8', '#6d3b14', 1.3);
    }],
    wing: [-1, -10, 12, 16, c => { OG.fill(c, 'M0 0C1-7 6-10 10-8.5 11-5 8-1 4 .3 7 1 7 4.5 4.5 5.4 2 5.5 .5 3 0 0z', '#fff1c4'); OG.line(c, 'M0 0C1-7 6-10 10-8.5 11-5 8-1 4 .3 7 1 7 4.5 4.5 5.4 2 5.5 .5 3 0 0z', '#8a5c1c', .9); c.fillStyle = '#e9a93a'; c.beginPath(); OG.dot(c, 7, -6, 1.3); OG.dot(c, 3.8, 3, .9); c.fill(); }],
    fern: [-13, -46, 26, 48, (c, k) => {
      const g = OG.GREEN[k];
      for (const s of [-1, 1]) { c.fillStyle = g[s < 0 ? 0 : 1]; for (let i = 0; i < 13; i++) { const y = -6 - i * 3, l = 11 * Math.pow(Math.sin(Math.PI * (i + 2.5) / 16), .8); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * l * .5, y - 3.6, s * l, y - 3.2); c.quadraticCurveTo(s * l * .5, y + 1, 0, y + 1.5); c.fill(); } }
      OG.line(c, 'M0 1V-45', g[2], 1.3);
    }],
  },

  // ---------- vines ----------
  // points -> a smooth line of n + 1 evenly spaced points
  even(p, n) {
    const raw = [], at = (a, b, c, e, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t);
    for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; for (let j = 0; j < 14; j++) raw.push([at(a[0], b[0], c[0], e[0], j / 14), at(a[1], b[1], c[1], e[1], j / 14)]); }
    raw.push(p[p.length - 1]);
    const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const out = [], all = L[L.length - 1];
    for (let k = 0, i = 0; k <= n; k++) { const s = all * k / n; while (i < raw.length - 2 && L[i + 1] < s) i++; const q = (s - L[i]) / (L[i + 1] - L[i] || 1), a = raw[i], b = raw[i + 1]; out.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); }
    out.len = all;
    return out;
  },
  // A vine at one moment: v = { P, w, t0, dur, ph, sway, fix } -> its points moved by the wind, and how much of it has grown
  bend(v, t) {
    const g = fxClamp((t - v.t0) / v.dur), n = v.P.length - 1;
    return { g: g * (2 - g) * .5 + g * .5, X: v.P.map(([x, y], i) => { const s = i / n, k = v.sway * (v.free ? s : .35 + .65 * Math.sin(s * 3.1)), a = t / 1900 + v.ph + s * 2.6; return [x + Math.sin(a) * k, y + Math.cos(a * .83) * k * .5]; }) };
  },
  at(X, s) { const n = X.length - 1, q = Math.min(.9999, Math.max(0, s)) * n, i = Math.floor(q), a = X[i], b = X[i + 1], k = q - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])]; },
  // the stem: thin where it's still growing
  stem(c, v, b, col, lit) {
    if (b.g <= 0) return;
    const n = v.P.length - 1, last = Math.max(1, Math.ceil(b.g * n)), A = [], B = [];
    for (let i = 0; i <= last; i++) {
      const s = Math.min(b.g, i / n), [x, y, a] = OG.at(b.X, s), r = v.w * .5 * (1 - .72 * s) * Math.min(1, .12 + (b.g - s) / .22);
      A.push([x + Math.sin(a) * r, y - Math.cos(a) * r]); B.push([x - Math.sin(a) * r, y + Math.cos(a) * r]);
    }
    const go = L => L.forEach(p => c.lineTo(p[0], p[1]));
    c.beginPath(); go(A); go(B.slice().reverse()); c.closePath(); c.fillStyle = col; c.fill();
    if (lit) { c.beginPath(); go(A.map((p, i) => [p[0] * .7 + B[i][0] * .3, p[1] * .7 + B[i][1] * .3])); c.strokeStyle = lit; c.lineWidth = Math.max(.5, v.w * .16); c.stroke(); }
  },
  // leaves left and right of a vine, popping out behind its tip
  leaves(c, v, b, t, U) {
    v.L.forEach(l => {
      const o = OG.pop((b.g - l.s) / .055 * (v.dur / 2600)); if (o <= 0) return;
      const [x, y, a] = OG.at(b.X, l.s), z = l.z * U * o;
      OG.stamp(c, l.art || 'ivy', l.k, x, y, a + 1.5708 + l.d + .09 * Math.sin(t / 900 + l.p), z);
    });
  },
  // a flower: bud, then its petals turn outward one by one
  flower(c, k, x, y, turn, z, t) {
    if (t <= 0) return;
    const bud = OG.pop(t / 380), open = fxClamp((t - 420) / 900);
    if (open <= 0) { OG.stamp(c, 'bud', k, x, y, turn, z * bud); return; }
    if (open >= 1) { OG.stamp(c, 'bloom', k, x, y, turn, z); return; }
    for (let i = 0; i < 5; i++) { const e = OG.pop(open * 1.4 - i * .1); if (e > 0) OG.stamp(c, 'petal', k, x, y, turn + i * 1.25664 - (1 - e) * .8, z * (.35 + .65 * e), z * (.5 + .5 * e)); }
    OG.stamp(c, 'heart', 0, x, y, 0, z * OG.pop(open * 1.5));
  },
  row: (R, n, a, b, z0, z1, art) => Array.from({ length: n }, (_, i) => { const s = a + (b - a) * (i + .5) / n; return { s, d: (i % 2 ? 1 : -1) * (.95 + R() * .5), z: (z0 + (z1 - z0) * s) * (.85 + R() * .3), k: [0, 1, 0, 2, 1][Math.floor(R() * 5)], p: R() * 6.28, art }; }),
  // moss and grass along the bottom: grows from both corners to the middle (k: how far, 0 to 1)
  moss(c, w, h, U, k, tall, dark = 0) {
    if (k <= 0) return;
    const step = 7 * U, n = Math.ceil(w / step), cols = dark ? ['#13260f', '#1f3f19', '#3a6b2b'] : ['#23451c', '#3d7030', '#86b84c'], B = [[], [], []];
    for (let i = 0; i <= n; i++) {
      const side = Math.min(i, n - i) / n * 2, up = OG.pop((k * 1.3 - side) / .3); if (up <= 0) continue;
      const r = (5 + 4.5 * OG.hash(i, 3)) * U * up * (1 + tall * Math.pow(1 - side, 3)), x = i * step, y = h - r * .3 + U;
      B[0].push([x, y, r]); if (OG.hash(i, 5) > .25) B[1].push([x - r * .2, y - r * .25, r * .62]); if (OG.hash(i, 7) > .45) B[2].push([x - r * .3, y - r * .6, r * .2]);
    }
    c.globalAlpha = 1; B.forEach((L, j) => { c.fillStyle = cols[j]; c.beginPath(); L.forEach(q => OG.dot(c, ...q)); c.fill(); });
  },
  grass(c, w, h, U, t, k, n, tall, col, seed) {
    if (k <= 0) return;
    c.strokeStyle = col; c.lineWidth = 2 * U; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i < n; i++) { const e = OG.hash(i, seed), up = OG.smooth(k * 1.5 - .5 * OG.hash(i, seed + 1)), x = (i + e) / n * w, l = tall * U * (.45 + .75 * OG.hash(i, seed + 2)) * up, b = (OG.hash(i, seed + 3) - .5) * l * .7 + Math.sin(t / 1500 + x / w * 4 + e) * l * .1; if (l > 1) { c.moveTo(x, h + 2); c.quadraticCurveTo(x + b * .1, h - l * .6, x + b, h - l); } }
    c.stroke();
  },
  // fireflies: each wanders on its own round, and lights up and fades slowly (f: born, id)
  firefly(c, id, t, w, h, U, box, born, bright) {
    const a = t - born; if (a <= 0) return;
    const e = j => OG.hash(id, j), [x0, y0, x1, y1] = box, q = t / 1000, x = x0 + (x1 - x0) * (.5 + .5 * Math.sin(q * (.09 + .06 * e(1)) + e(2) * 6.28)) + 10 * U * Math.sin(q * .9 + e(3) * 6), y = y0 + (y1 - y0) * (.5 + .5 * Math.sin(q * (.11 + .07 * e(4)) + e(5) * 6.28)) + 7 * U * Math.sin(q * 1.3 + e(6) * 6);
    const lit = Math.min(1, a / 900) * (.12 + .88 * Math.max(bright || 0, Math.pow(.5 + .5 * Math.sin(q * (1 + .5 * e(7)) + e(8) * 6.28), 2)));
    OG.glow(c, x, y, (9 + 8 * e(9)) * U, lit * .85); c.globalAlpha = Math.min(1, lit * 1.3); c.fillStyle = '#fffbe0'; c.beginPath(); OG.dot(c, x, y, Math.max(.7, 1.3 * U)); c.fill();
    return [x, y, lit];
  },
};

export const FX = {
  // Overgrowth: two vines climb the sides from the bottom corners and meet along the top, thinner ones wind around them,
  // strands hang down, moss covers the bottom. Then the flowers open, and a butterfly goes from one to the next.
  'og-overgrowth': {
    intro: 5200, still: 11000,
    make: R => ({ R, size: '' }),
    lay(st, w, h, U) {
      const R = fxRand(5), n = Math.max(4, Math.round(h / U / 58)), side = (m, x0, amp, top, ph) => { const p = []; for (let i = 0; i <= n; i++) { const y = h + 8 * U - (h - top) * i / n; p.push([m(x0 + amp * Math.sin(i * 1.75 + ph)), y]); } return p; };
      const L = x => x * U, Q = x => w - x * U, V = [];
      const vine = (P, o) => { const v = { P: OG.even(P, Math.max(14, Math.min(64, Math.round(P.length * 6)))), ph: R() * 6, sway: 2.2 * U, ...o }; v.L = o.L(v.P.len / U); V.push(v); return v; };
      const lots = (gap, z0, z1) => len => OG.row(R, Math.max(4, Math.round(len / gap)), .03, .985, z0, z1);
      // the two big ones, up the sides and in along the top
      vine([...side(L, 14, 8, 44 * U, 0), [15 * U, 17 * U], [40 * U, 9 * U], [w * .2 + 24 * U, 15 * U], [w * .34, 7 * U], [w * .47, 14 * U]], { w: 10 * U, t0: 100, dur: 3400, L: lots(12.5, 1.45, .85), F: [.13, .3, .47, .66, .82, .97] });
      vine([...side(Q, 14, 8, 44 * U, 2), [w - 15 * U, 18 * U], [w - 42 * U, 8 * U], [w * .8 - 20 * U, 14 * U], [w * .68, 6 * U], [w * .55, 13 * U]], { w: 10 * U, t0: 380, dur: 3400, L: lots(12.5, 1.45, .85), F: [.08, .23, .4, .58, .75, .92] });
      // thinner ones around them
      vine(side(L, 17, -12, h * .34, .4), { w: 4 * U, t0: 700, dur: 2600, L: lots(17, .8, .5), F: [.36, .74], thin: 1 });
      vine(side(Q, 17, -12, h * .24, 1.6), { w: 4 * U, t0: 950, dur: 2600, L: lots(17, .8, .5), F: [.5, .85], thin: 1 });
      // strands that hang from the top
      [[.1, 50, 2350], [.235, 32, 2650], [.36, 22, 2900], [.64, 24, 3050], [.775, 36, 2750], [.905, 58, 2500]].forEach(([x, l, t0], i) => { const x0 = x * w, a = 5 * U * (i % 2 ? 1 : -1), d = Math.min(l * U, h * .3); vine([[x0, 8 * U], [x0 + a, 8 * U + d * .36], [x0 - a * .5, 8 * U + d * .7], [x0 + a * .6, 8 * U + d]], { w: 2.6 * U, t0, dur: 1300, sway: 5 * U, free: 1, L: lots(9, .72, .42), F: i % 2 ? [.98] : [.55], thin: 1 }); });
      V.forEach((v, i) => { v.B = v.F.map((s, j) => ({ s, at: v.t0 + v.dur * s * 1.05 + 420 + 90 * j, k: (i + j) % 4 === 3 ? 2 : (i + j) % 5 === 2 ? 1 : 0, z: (v.thin ? .9 : 1.6) * (.9 + R() * .25), turn: R() * 1.25 })); });
      // small curls that wind up at the end of their stalk
      st.C = [[0, .24, 1], [0, .55, 1], [1, .32, -1], [1, .67, -1]].map(([v, s, d]) => ({ v, s, d, at: 100 + 280 * v + 3400 * s + 500 }));
      // (where the butterfly may sit: the big vines' flowers)
      st.V = V; st.sit = [[0, 1], [1, 2], [0, 3], [1, 4], [0, 5], [1, 1]];
    },
    draw(c, st, t, w, h) {
      OG.D = c.getTransform().a || 1;
      const U = OG.unit(w, h);
      if (st.size !== w + 'x' + h) { st.size = w + 'x' + h; this.lay(st, w, h, U); }
      c.lineCap = c.lineJoin = 'round';
      const k = OG.smooth(t / 1600), g = c.createLinearGradient(0, h, 0, h - 120 * U); g.addColorStop(0, 'rgba(20,44,18,.8)'); g.addColorStop(1, 'rgba(20,44,18,0)');
      c.globalAlpha = k; c.fillStyle = g; c.fillRect(0, h - 120 * U, w, 120 * U);
      const b = st.V.map(v => OG.bend(v, t)), draw = i => { const v = st.V[i]; c.globalAlpha = 1; OG.stem(c, v, b[i], v.thin ? '#2f5a26' : '#3b4a22', v.thin ? '#6aa53f' : '#7f9a45'); OG.leaves(c, v, b[i], t, U); };
      for (let i = 2; i < st.V.length; i++) draw(i);
      st.C.forEach(q => {
        const e = OG.smooth((t - q.at) / 1100); if (e <= 0) return;
        const [x, y] = OG.at(b[q.v].X, q.s), r = 8.5 * U; c.globalAlpha = 1; c.strokeStyle = '#7fb547'; c.lineWidth = 1.5 * U; c.beginPath(); c.moveTo(x, y);
        for (let i = 1; i <= 34 * e; i++) { const p = i / 34, a = -1.57 + p * 9.5, z = r * (1 - p * .82); c.lineTo(x + q.d * (Math.min(1, p * 3) * 12 * U + Math.cos(a) * z), y - 9 * U * Math.min(1, p * 3) + Math.sin(a) * z + r); }
        c.stroke();
      });
      draw(0); draw(1);
      OG.moss(c, w, h, U, OG.smooth((t - 300) / 3000), 1.1);
      OG.grass(c, w, h, U, t, fxClamp((t - 900) / 2400), Math.round(w / U / 13), 17, '#4b8233', 11);
      st.V.forEach((v, i) => v.B.forEach(f => { const [x, y] = OG.at(b[i].X, f.s); c.globalAlpha = 1; OG.flower(c, f.k, x, y, f.turn + .06 * Math.sin(t / 1300 + f.s * 9), f.z * U, t - f.at); }));
      // small flowers in the moss
      for (let i = 0; i < 7; i++) { const x = w * (.06 + .88 * (i + .5 * OG.hash(i, 21)) / 6.5), at = 2700 + 260 * Math.abs(3 - i) + 200 * OG.hash(i, 22); OG.flower(c, i % 3 ? 0 : 1, x, h - (7 + 5 * OG.hash(i, 23)) * U, i, .72 * U, t - at); }
      for (let i = 0; i < 7; i++) OG.firefly(c, i, t, w, h, U, i % 2 ? [w * .72, h * .2, w * .97, h * .92] : [w * .03, h * .25, w * .28, h * .95], 4300 + 500 * i);
      // the butterfly: 5 seconds on a flower, then 2.6 on its way to the next
      const T = t - 5400;
      if (T > 0) {
        const cyc = T / 7600, m = Math.floor(cyc), q = (cyc - m) * 7.6, spot = j => { const [v, f] = st.sit[((j % 6) + 6) % 6], B = st.V[v].B[f], p = OG.at(b[v].X, B.s); return [p[0], p[1] - 3 * U]; }, B = spot(m), A = m ? spot(m - 1) : [w * .5, -20 * U], e = OG.smooth(q / 2.6), fly = q < 2.6;
        const x = A[0] + (B[0] - A[0]) * e + (fly ? Math.sin(q * 5) * 9 * U * Math.sin(e * 3.14) : 0), y = A[1] + (B[1] - A[1]) * e + (fly ? Math.sin(q * 7) * 8 * U * Math.sin(e * 3.14) + 26 * U * Math.sin(e * 3.14) : 0);
        const f = fly ? .2 + .8 * Math.abs(Math.sin(q * 13)) : .35 + .6 * Math.pow(.5 + .5 * Math.sin(T / 700), 2), z = 1.05 * U;
        c.globalAlpha = 1; OG.stamp(c, 'wing', 0, x, y, .25, z * f, z); OG.stamp(c, 'wing', 0, x, y, -.25, -z * f, z);
        c.strokeStyle = '#3a2a12'; c.lineWidth = 1.5 * U; c.beginPath(); c.moveTo(x, y - 3 * U); c.lineTo(x, y + 4 * U); c.stroke(); c.lineWidth = .7 * U; c.beginPath(); c.moveTo(x, y - 3 * U); c.lineTo(x - 2.5 * U, y - 7 * U); c.moveTo(x, y - 3 * U); c.lineTo(x + 2.5 * U, y - 7 * U); c.stroke();
      }
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Mushroom Ring: mushrooms come up one after another in a ring on the ground. The ring lights up, a light goes round it,
  // and spores rise. A snail crosses in front.
  'og-mushrooms': {
    intro: 3600, still: 12400,
    make: R => ({
      M: Array.from({ length: 15 }, (_, i) => ({ a: 1.57 + i / 15 * 6.2832 + (R() - .5) * .16, z: .85 + R() * .4, k: [0, 1, 0, 2, 0, 1][i % 6], tilt: (R() - .5) * .3, small: R() < .55 ? (R() < .5 ? -1 : 1) : 0, i })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a)),
      S: Array.from({ length: 46 }, () => ({ a: R() * 6.2832, d: R(), v: 9 + R() * 8, s: .7 + R() * 1.1, p: R() * 6.28 })),
    }),
    draw(c, st, t, w, h) {
      OG.D = c.getTransform().a || 1;
      const U = OG.unit(w, h), rx = Math.min(w * .43, 250 * U), ry = Math.min(30 * U, h * .13), cx = w / 2, cy = h - ry - 12 * U, k = OG.smooth(t / 1500), lit = OG.smooth((t - 2500) / 1300);
      c.lineCap = c.lineJoin = 'round';
      const g = c.createLinearGradient(0, h, 0, h * .3); g.addColorStop(0, 'rgba(12,30,16,.92)'); g.addColorStop(.45, 'rgba(14,36,18,.55)'); g.addColorStop(1, 'rgba(14,36,18,0)');
      c.globalAlpha = k; c.fillStyle = g; c.fillRect(0, h * .3, w, h * .7);
      const halo = fxBlob([240, 190, 80], 160); c.globalAlpha = .4 * lit * (.88 + .12 * Math.sin(t / 1300)); c.drawImage(halo, cx - rx * 1.35, cy - 95 * U, rx * 2.7, 190 * U);
      OG.grass(c, w, h - ry * 1.3, U, t, fxClamp((t - 100) / 1500), Math.round(w / U / 8), 24, '#2a5324', 31);
      // the ground
      c.globalAlpha = k; c.fillStyle = '#1a3516'; c.beginPath(); c.ellipse(cx, h + 14 * U, w * .75, ry * 2.4 + 26 * U, 0, 0, 7); c.fill(); c.fillStyle = '#24491d'; c.beginPath(); c.ellipse(cx, cy, rx * 1.2, ry * 1.42, 0, 0, 7); c.fill(); c.fillStyle = '#1d3d18'; c.beginPath(); c.ellipse(cx, cy, rx * .82, ry * .72, 0, 0, 7); c.fill();
      // the ring of light draws itself from the front to both sides
      if (lit > 0) [[10, .16], [5, .3], [1.6, .95]].forEach(([l, al]) => { c.globalAlpha = al * lit * (.8 + .2 * Math.sin(t / 1300)); c.strokeStyle = l < 2 ? '#fff0b8' : '#f3c14c'; c.lineWidth = l * U; c.beginPath(); c.ellipse(cx, cy, rx * .82, ry * .72, 0, 1.57 - 3.1416 * lit, 1.57 + 3.1416 * lit); c.stroke(); });
      const run = t / 2300;
      const one = (m, x, y, z, at, kind) => {
        const e = OG.pop((t - at) / 520), cap = OG.pop((t - at - 230) / 520); if (e <= 0) return;
        const b = lit * (.25 + .75 * Math.pow(Math.max(0, Math.cos((m.a - run) / 2)), 10)), tilt = m.tilt + .02 * Math.sin(t / 1500 + m.a * 3), H = 23 * z * e, tx = x + Math.sin(tilt) * H, ty = y - Math.cos(tilt) * H;
        c.globalAlpha = .35; c.fillStyle = '#0a170a'; c.beginPath(); c.ellipse(x, y + z, 10 * z * e, 3 * z * e, 0, 0, 7); c.fill();
        c.globalAlpha = 1; OG.stamp(c, 'stem', 0, x, y, tilt, z * (.5 + .5 * e), z * e);
        if (cap > 0) OG.stamp(c, 'cap', kind, tx, ty, tilt * 1.4, z * (.3 + .7 * cap), z * (.55 + .45 * cap));
        if (b > .02) { OG.glow(c, tx, ty + 3 * z, 24 * z, .55 * b); OG.glow(c, tx, ty - 3 * z, 15 * z, .5 * b, [255, 236, 170]); }
      };
      st.M.forEach(m => {
        const s = Math.sin(m.a), x = cx + Math.cos(m.a) * rx, y = cy + s * ry, z = U * m.z * (.78 + .34 * s), at = 350 + 125 * m.i;
        if (m.small) one({ ...m, tilt: m.small * .25 }, x + m.small * 13 * z, y + 2 * z, z * .48, at + 420, (m.k + 1) % 3);
        one(m, x, y, z, at, m.k);
        // a tuft of grass at its foot
        c.globalAlpha = 1; c.strokeStyle = s > 0 ? '#4b8233' : '#2f5a26'; c.lineWidth = 1.5 * z; c.beginPath(); for (let j = 0; j < 5; j++) { const l = (5 + 6 * OG.hash(m.i, j)) * z * OG.smooth((t - at) / 600), q = x + (j - 2) * 3.4 * z; if (l > .5) { c.moveTo(q, y + 2 * z); c.lineTo(q + (j - 2) * 1.3 * z, y + 2 * z - l); } } c.stroke();
      });
      // spores
      if (lit > 0) st.S.forEach(s => {
        const q = (t - 2600) / 1000 / s.v + s.d - 1; if (q < 0 && q < -s.d) return;
        const f = ((q % 1) + 1) % 1, x = cx + Math.cos(s.a) * rx * (1 - .1 * f) + Math.sin(t / 1700 + s.p) * 9 * U, y = cy + Math.sin(s.a) * ry - 12 * U - f * h * .62, al = lit * Math.min(1, f * 6) * Math.pow(1 - f, 1.3) * (.6 + .4 * Math.sin(t / 420 + s.p));
        OG.glow(c, x, y, 5 * s.s * U, al * .5); c.globalAlpha = al; c.fillStyle = '#fff3c0'; c.beginPath(); OG.dot(c, x, y, Math.max(.5, .9 * s.s * U)); c.fill();
      });
      // the snail: 80 seconds from one side to the other
      const sx = ((t / 80000 + .12) % 1) * (w + 60 * U) - 30 * U, sq = Math.sin(t / 420);
      c.globalAlpha = OG.smooth((t - 1800) / 900); OG.stamp(c, 'snail', 0, sx, h - 4 * U, 0, .92 * U * (1 + .035 * sq), .92 * U * (1 - .02 * sq));
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Rising Ruins: stones come up from the ground and stack into two pillars, wedges close the top, the keystone drops in
  // last. Runes light up from there down both sides, and the old stones turn green.
  'og-ruins': {
    intro: 5000, still: 12000,
    make: () => ({ size: '' }),
    lay(st, w, h, U) {
      const R = fxRand(9), S = [], W = 25 * U, T = 21 * U, rows = Math.max(3, Math.round((h - T) / (23 * U))), rh = (h - T) / rows, cols = Math.max(5, Math.round((w - 6 * U) / (33 * U)) | 1), cw = w / cols;
      for (let i = 0; i < rows; i++) for (const s of [-1, 1]) { const ww = W * (i % 2 ? .82 : 1.08) + R() * 3 * U; S.push({ x: s < 0 ? -2 * U : w - ww + 2 * U, y: h - (i + 1) * rh, w: ww, h: rh, at: 120 + i * (1700 / rows) + (s > 0 ? 90 : 0), from: 'up', s, i, rune: i % 2 === (rows % 2) && i < rows - 0 ? i : -1 }); }
      for (let i = 0; i < cols; i++) { const d = Math.abs(i - (cols - 1) / 2), key = d < .1; S.push({ x: i * cw - (key ? 3 * U : 0), y: -2 * U, w: cw + (key ? 6 * U : 0), h: T + (key ? 9 * U : (i % 2) * 2 * U), at: key ? 3050 : 1850 + ((cols - 1) / 2 - d) * (1000 / cols * 2), from: key ? 'down' : 'side', s: Math.sign(i - (cols - 1) / 2), i: 90 + i, key, rune: key ? 0 : -1 }); }
      S.forEach((q, j) => { q.pic = this.stone(q, j, U); });
      st.S = S; st.rows = rows; st.W = W; st.T = T;
      const V = (P, o) => { const v = { P: OG.even(P, 20), ph: R() * 6, sway: 4 * U, free: 1, w: 2.8 * U, ...o }; v.L = OG.row(R, Math.max(4, Math.round(v.P.len / U / 10)), .04, .98, .85, .45); return v; }, y0 = T - 3 * U;
      st.V = [[.17, 62, 3600], [.31, 30, 4000], [.7, 34, 3900], [.84, 72, 3500]].map(([x, l, t0], i) => { const a = (i % 2 ? 5 : -5) * U, d = Math.min(l * U, h * .32), x0 = x * w; return V([[x0, y0 - 6 * U], [x0 + a, y0 + d * .35], [x0 - a * .4, y0 + d * .7], [x0 + a * .6, y0 + d]], { t0, dur: 1700 }); });
      st.V.push(V([[W * .9, h - 4 * U], [W * .4, h - h * .12], [W * 1.02, h - h * .22], [W * .5, h - h * .32], [W * .95, h - h * .4]], { t0: 3300, dur: 2200, w: 4 * U, free: 0, sway: U }), V([[w - W * .8, h - 4 * U], [w - W * 1.05, h - h * .1], [w - W * .4, h - h * .19], [w - W, h - h * .28]], { t0: 3500, dur: 2100, w: 4 * U, free: 0, sway: U }));
    },
    // one stone, drawn once: knocked-off corners, a lit top edge, cracks and speckles
    stone(q, j, U) {
      const D = OG.D, s = document.createElement('canvas'), w = q.w, h = q.h, e = n => OG.hash(j + 1, n), m = Math.min(w, h) * .2; s.width = Math.ceil(w * D); s.height = Math.ceil(h * D);
      const c = s.getContext('2d'); c.scale(D, D); c.lineJoin = c.lineCap = 'round';
      const p = q.key ? [[0, 0], [w, 0], [w - 5 * U, h - m * .4], [w * .5, h - .5 * U], [5 * U, h - m * .4]] : [[m * e(1), .5 * U], [w - m * e(2), .5 * U], [w - .5 * U, m * e(3)], [w - .5 * U, h - m * e(4)], [w - m * e(5), h - .5 * U], [m * e(6), h - .5 * U], [.5 * U, h - m * e(7)], [.5 * U, m * e(8)]];
      const shape = () => { c.beginPath(); p.forEach(a => c.lineTo(a[0], a[1])); c.closePath(); }, tone = [['#6d7466', '#4a5145'], ['#7a8173', '#535a4d'], ['#626959', '#42493d']][Math.floor(e(9) * 3)], g = c.createLinearGradient(0, 0, w * .25, h); g.addColorStop(0, q.key ? '#939a86' : tone[0]); g.addColorStop(1, tone[1]);
      shape(); c.fillStyle = g; c.fill(); c.save(); shape(); c.clip();
      c.strokeStyle = '#b3baa2'; c.lineWidth = 1.8 * U; c.beginPath(); c.moveTo(0, h * .7); c.lineTo(1.2 * U, m * .5); c.lineTo(m * .6, 1.3 * U); c.lineTo(w - m * .6, 1.3 * U); c.globalAlpha = .75; c.stroke();
      c.strokeStyle = '#20281e'; c.lineWidth = 2.4 * U; c.beginPath(); c.moveTo(m, h - U); c.lineTo(w - m * .5, h - U); c.lineTo(w - U, h * .3); c.stroke(); c.globalAlpha = .5;
      c.fillStyle = '#2b3328'; c.beginPath(); for (let i = 0; i < 6; i++) OG.dot(c, w * e(20 + i), h * e(30 + i), (.4 + .5 * e(40 + i)) * U); c.fill();
      if (e(10) < .5) { let x = w * (.2 + .6 * e(11)), y = 0; c.globalAlpha = .8; c.strokeStyle = '#262e23'; c.lineWidth = U; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (e(12 + i) - .5) * 8 * U; y += h * .17; c.lineTo(x, y); } c.stroke(); }
      c.restore(); shape(); c.strokeStyle = '#141b13'; c.lineWidth = 1.3 * U; c.globalAlpha = 1; c.stroke();
      return s;
    },
    RUNES: ['M0-6V6M0-6L4.5-2M0-1.5L4.5 2.5', 'M-4-6L4-1-4 1 4 6', 'M-4-6V6M4-6V6M-4-2.5L4 2.5', 'M0-6V6M-4.5-5.5L0-1.5 4.5-5.5', 'M-4 6L0-6 4 6M-2.5 1H2.5', 'M0-6L4 0 0 6-4 0z', 'M-3.5-6L3.5 0-3.5 6'],
    draw(c, st, t, w, h) {
      const D = c.getTransform().a || 1, U = OG.unit(w, h);
      if (st.size !== w + 'x' + h + D) { OG.D = D; st.size = w + 'x' + h + D; this.lay(st, w, h, U); }
      OG.D = D; c.lineCap = c.lineJoin = 'round';
      const g = c.createLinearGradient(0, h, 0, h - 110 * U); g.addColorStop(0, 'rgba(16,34,18,.75)'); g.addColorStop(1, 'rgba(16,34,18,0)'); c.globalAlpha = OG.smooth(t / 1500); c.fillStyle = g; c.fillRect(0, h - 110 * U, w, 110 * U);
      // light that falls through the gate, and dust in it
      const on = OG.smooth((t - 3400) / 1800), hit = t - 3400;
      if (on > 0) {
        const r = c.createLinearGradient(0, 0, 0, h * .9); r.addColorStop(0, 'rgba(255,224,140,.3)'); r.addColorStop(1, 'rgba(255,224,140,0)'); c.fillStyle = r; c.globalAlpha = on * (.62 + .1 * Math.sin(t / 2100));
        c.globalAlpha *= .2; for (let i = 0; i < 6; i++) [[.36, .1, -.13], [.52, .15, .03], [.68, .07, .17]].forEach(([x, l, d]) => { l *= 1.5 - i * .24; c.beginPath(); c.moveTo((x - l * .4) * w, st.T); c.lineTo((x + l * .4) * w, st.T); c.lineTo((x + l + d) * w, h * .9); c.lineTo((x - l + d) * w, h * .9); c.fill(); });
        c.fillStyle = '#ffe9ac'; for (let i = 0; i < 26; i++) { const q = t / 1000 / (18 + 9 * OG.hash(i, 1)) + OG.hash(i, 2), f = q % 1, x = w * (.22 + .56 * OG.hash(i, 3 + Math.floor(q))) + Math.sin(t / 1800 + i) * 10 * U; c.globalAlpha = on * .55 * Math.sin(f * 3.14); c.beginPath(); OG.dot(c, x, st.T + f * h * .8, (.5 + .7 * OG.hash(i, 5)) * U); c.fill(); }
      }
      OG.grass(c, w, h, U, t, fxClamp((t - 1200) / 2200), Math.round(w / U / 9), 22, '#1f4319', 41);
      const shake = hit > 0 && hit < 420 ? Math.sin(hit / 22) * 1.5 * U * (1 - hit / 420) : 0;
      st.S.forEach((q, j) => {
        const a = (t - q.at) / (q.key ? 350 : 640); if (a <= 0) return;
        const e = q.key ? Math.min(1, a) * Math.min(1, a) : 1 - Math.pow(1 - Math.min(1, a), 3), off = 1 - e, set = a > 1 ? 0 : 1;
        const x = q.x + (q.from === 'side' ? q.s * off * w * .3 : q.from === 'up' ? -q.s * off * 26 * U : 0), y = q.y + (q.from === 'up' ? off * (h - q.y + 30 * U) : q.from === 'down' ? -off * 90 * U : -off * 60 * U) + (q.key ? 0 : shake * (OG.hash(j, 4) - .5));
        c.globalAlpha = 1; if (!set) c.drawImage(q.pic, x, y, q.w, q.h);
        else { c.save(); c.translate(x + q.w / 2, y + q.h / 2); c.rotate(off * (OG.hash(j, 8) - .5) * 1.8); c.drawImage(q.pic, -q.w / 2, -q.h / 2, q.w, q.h); c.restore(); }
        // dust where it lands
        const d = (a - 1) * (q.key ? 350 : 640), n = q.key ? 9 : 3; if (d > 0 && d < 900) for (let i = 0; i < n; i++) OG.glow(c, q.x + q.w * (i + .5) / n + (OG.hash(i, j) - .5) * (10 + d * .05) * U, q.y + q.h * .95 + (q.key ? 4 + d * .03 * OG.hash(j, i) : -d * .01) * U, (5 + d / 55) * U * (.7 + .6 * OG.hash(i, j + 2)), (q.key ? .5 : .3) * (1 - d / 900), [201, 207, 180]);
      });
      // the runes: gold, from the keystone down
      st.S.forEach(q => {
        if (q.rune < 0) return;
        const step = q.key ? 0 : st.rows - q.i, b = OG.smooth((t - 3500 - 130 * step) / 500); if (b <= 0) return;
        const wave = .55 + .45 * Math.pow(.5 + .5 * Math.cos(t / 1500 - step * .75), 3), x = q.x + q.w / 2, y = q.y + q.h / 2 - (q.key ? 2 * U : 0), z = U * (q.key ? 1.15 : .95), d = this.RUNES[q.key ? 5 : (q.i + (q.s > 0 ? 3 : 0)) % 7];
        OG.glow(c, x, y, 20 * z, .55 * b * wave); c.save(); c.translate(x, y); c.scale(z, z); c.globalAlpha = b * (.35 + .65 * wave); OG.line(c, d, '#f0a92e', 3.4); OG.line(c, d, '#fff0b4', 1.3); c.restore();
      });
      // green on top of it: moss on the ledges, ivy, a flower or two
      const m = OG.smooth((t - 3300) / 1700);
      if (m > 0) { c.globalAlpha = 1; [['#23451c', 3.6, 0], ['#3d7030', 2.3, -1], ['#86b84c', .8, -2.2]].forEach(([col, r, dy], n) => { c.fillStyle = col; c.beginPath(); st.S.forEach((q, j) => { if (OG.hash(j, 60) < .45) return; const l = q.w * (.35 + .5 * OG.hash(j, 61)) * m, x0 = q.x + (q.w - l) * OG.hash(j, 62), y = Math.max(q.y, 0) + 1.5 * U; for (let x = 0, i = 0; x < l; x += (n ? 4.5 : 3) * U, i++) OG.dot(c, x0 + x, y + dy * U + (OG.hash(i, j) - .5) * 2 * U, r * U * (.7 + .5 * OG.hash(i, j + 9)) * m); }); c.fill(); }); }
      st.V.forEach((v, i) => { const b = OG.bend(v, t); c.globalAlpha = 1; OG.stem(c, v, b, '#2f5a26', '#6aa53f'); OG.leaves(c, v, b, t, U); const s = [.98, .6, .98, .5, .7, .97][i], [x, y] = OG.at(b.X, s); OG.flower(c, i % 3 === 1 ? 1 : 0, x, y, i, (i > 3 ? 1.1 : .85) * U, t - v.t0 - v.dur - 100); });
      OG.moss(c, w, h, U, OG.smooth((t - 1500) / 2400), .7);
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Firefly Dusk: it gets dark, grass and ferns grow in, and fireflies come out one by one. Every 11 seconds they all light
  // up in a wave.
  'og-fireflies': {
    intro: 4200, still: 12900,
    make: R => ({
      F: Array.from({ length: 9 }, (_, i) => ({ x: [.02, .09, .17, .27, .5, .73, .83, .91, .98][i], z: [1.55, 1.1, 1.35, .8, .6, .85, 1.25, 1.5, 1.2][i], d: [.22, .3, -.15, .3, .1, -.3, .2, -.34, -.18][i], k: [1, 3, 0, 1, 3, 1, 3, 0, 1][i], p: R() * 6.28, at: 300 + R() * 900 })),
      stars: Array.from({ length: 30 }, () => ({ x: R(), y: Math.pow(R(), 1.5) * .55, s: .5 + R() * .7 })),
    }),
    draw(c, st, t, w, h) {
      OG.D = c.getTransform().a || 1;
      const U = OG.unit(w, h), k = OG.smooth(t / 1600), g = c.createLinearGradient(0, 0, 0, h);
      c.lineCap = c.lineJoin = 'round';
      g.addColorStop(0, 'rgba(5,14,16,.86)'); g.addColorStop(.55, 'rgba(9,28,20,.72)'); g.addColorStop(1, 'rgba(28,62,26,.95)'); c.globalAlpha = k; c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e9f0d0'; for (let j = 0; j < 2; j++) { c.globalAlpha = k * (.4 + .2 * Math.sin(t / 1700 + j * 2)); c.beginPath(); st.stars.forEach((s, i) => { if (i % 2 === j) c.rect(s.x * w, s.y * h, s.s * 1.3, s.s * 1.3); }); c.fill(); }
      // trees far away
      c.fillStyle = '#0a1c12'; c.globalAlpha = .8 * k; c.beginPath(); for (let i = 0; i < 9; i++) { const x = w * (i + .2 + .6 * OG.hash(i, 1)) / 9, l = (7 + 8 * OG.hash(i, 2)) * U; if (Math.abs(x / w - .5) < .2) continue; c.moveTo(x - l, h); c.quadraticCurveTo(x - l * .4, h - 30 * U, x - l * .4, 0); c.lineTo(x + l * .4, 0); c.quadraticCurveTo(x + l * .4, h - 30 * U, x + l, h); } c.fill();
      const n = Math.round(Math.max(16, Math.min(34, w * h / 9000 / U))), beat = (t - 7000) / 11000, bq = (beat - Math.floor(beat)) * 11000, back = [];
      const all = x => (beat < 0 ? 0 : Math.pow(OG.smooth(1 - Math.abs(bq - 900 - 900 * x / w) / 900), 1.5));
      const one = i => { const near = i % 3 === 0, x0 = w * OG.hash(i, 31), sp = w * (near ? .16 : .22), top = near ? .45 : i % 4 === 1 ? .06 : .3; return OG.firefly(c, i + 40, t, w, h, U * (near ? 1.25 : .8), [Math.max(0, x0 - sp), h * top, Math.min(w, x0 + sp), h - 14 * U], 900 + 3000 * i / n, all(x0)); };
      for (let i = 0; i < n; i++) if (i % 3) back.push(one(i));
      OG.grass(c, w, h, U, t, fxClamp((t - 200) / 2000), Math.round(w / U / 7), 40, '#17351a', 51);
      const up = f => OG.pop((t - f.at) / 1500), fern = f => { const e = up(f); if (e > 0) { c.globalAlpha = 1; OG.stamp(c, 'fern', f.k, f.x * w, h + 4 * U, f.d + .035 * Math.sin(t / 1700 + f.p) + (1 - e) * f.d * 2, f.z * U * (.4 + .6 * e), f.z * U * e); } };
      st.F.forEach((f, i) => { if (f.k === 3) fern(f); });
      OG.grass(c, w, h, U, t, fxClamp((t - 500) / 2100), Math.round(w / U / 9), 30, '#2a5a24', 61);
      st.F.forEach(f => { if (f.k !== 3) fern(f); });
      for (let i = 0; i < n; i += 3) one(i);
      OG.grass(c, w, h, U, t, fxClamp((t - 800) / 2200), Math.round(w / U / 12), 20, '#0d2110', 71);
      OG.moss(c, w, h, U, OG.smooth((t - 300) / 2200), .5, 1);
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
};
