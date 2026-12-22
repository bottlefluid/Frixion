// Drawn profile effects for February's Seasonal Pass, in the same shape as the FX_DRAW entries in script.js. They use its
// helpers (fxClamp, fxEase, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
const LNA = {
  // pictures drawn once and stamped many times
  pics: {},
  canvas(key) { if (Object.keys(LNA.pics).length > 400) LNA.pics = {}; return (LNA.pics[key] = document.createElement('canvas')); },
  hash: (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); },
  smooth: x => { x = fxClamp(x); return x * x * (3 - 2 * x); },
  mix: (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  css: (v, k = 1) => `rgb(${v.map(n => Math.min(255, n * k) | 0).join()})`,
  dot(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); },
  glow(c, col, x, y, r, al) { const b = fxBlob(col, 128); c.globalAlpha = al * .42; c.drawImage(b, x - r, y - r, 2 * r, 2 * r); r *= .55; c.globalAlpha = al * .58; c.drawImage(b, x - r, y - r, 2 * r, 2 * r); },
  // a closed smooth shape led by its points
  loop(c, p) { const n = p.length; c.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2); for (let i = 0; i < n; i++) { const b = p[i], q = p[(i + 1) % n]; c.quadraticCurveTo(b[0], b[1], (b[0] + q[0]) / 2, (b[1] + q[1]) / 2); } c.closePath(); },
  // a line that thins out from w0 to w1, as one filled shape
  taper(c, p, w0, w1) {
    const n = p.length - 1, L = [], Q = [];
    p.forEach((a, i) => { const f = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], dx = b[0] - f[0], dy = b[1] - f[1], l = Math.hypot(dx, dy) || 1, r = (w0 + (w1 - w0) * i / n) / 2; L.push([a[0] - dy / l * r, a[1] + dx / l * r]); Q.unshift([a[0] + dy / l * r, a[1] - dx / l * r]); });
    const go = l => { for (let i = 1; i < n; i++) c.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); c.lineTo(...l[n]); };
    c.moveTo(...L[0]); go(L); c.lineTo(...Q[0]); go(Q); const [[x0, y0], [x1, y1]] = p, cap = w0 * .8 / (Math.hypot(x1 - x0, y1 - y0) || 1); c.quadraticCurveTo(x0 + (x0 - x1) * cap, y0 + (y0 - y1) * cap, ...L[0]); c.closePath();
  },
  // a curved flame: from a to b along its foot, tip at p, both sides bent by k
  flame(c, a, b, p, k) { const nx = -(p[1] - a[1]) * k, ny = (p[0] - a[0]) * k; c.moveTo(...a); c.quadraticCurveTo((a[0] + p[0]) / 2 + nx, (a[1] + p[1]) / 2 + ny, ...p); c.quadraticCurveTo((b[0] + p[0]) / 2 + nx * .6, (b[1] + p[1]) / 2 + ny * .6, ...b); c.closePath(); },

  // The dragon's way round a card: in from outside, then a wavy closed ring near the edges, two laps long so the second
  // lap waves the other way. Points are evenly spaced, so a distance is just an index.
  track(w, h) {
    const U = Math.max(.26, Math.min(1.2, Math.pow(Math.min(w, h) / 400, .72))), x0 = 46 * U, y0 = 80 * U, a = (w - 106 * U) / 2, b = (h - 144 * U) / 2, cx = x0 + a, cy = y0 + b, f = v => Math.sign(v) * Math.pow(Math.abs(v), .56);
    const M = 720, raw = [], rx = [], ry = [];
    let L = 0;
    for (let i = 0; i <= 1200; i++) { const q = i / 1200 * 6.283185 - .25, x = cx - a * f(Math.sin(q)), y = cy - b * f(Math.cos(q)), p = raw[i - 1]; if (p) L += Math.hypot(x - p[1], y - p[2]); raw.push([L, x, y]); }
    for (let i = 0, j = 0; i < M; i++) { const d = i / M * L; while (raw[j + 1][0] < d) j++; const p = raw[j], q = raw[j + 1], k = (d - p[0]) / (q[0] - p[0] || 1); rx.push(p[1] + (q[1] - p[1]) * k); ry.push(p[2] + (q[2] - p[2]) * k); }
    const nw = Math.max(2, Math.round(L / (205 * U) - .5)) + .5, uA = -.74, uB = uA + .26, X = [], Y = [];
    const at = u => {
      const q = ((u % 1) + 1) % 1 * M, i = Math.floor(q), k = q - i, g = j => [rx[(j + M) % M], ry[(j + M) % M]], p0 = g(i), p1 = g(i + 1), m0 = g(i - 9), m1 = g(i + 10), dx = m1[0] - m0[0], dy = m1[1] - m0[1], l = Math.hypot(dx, dy) || 1;
      const o = 184 * U * (1 - LNA.smooth((u - uA) / (uB - uA))) + (24 - 10 * LNA.smooth((cx - p0[0]) / a * 3 - 1.6)) * U * Math.sin(6.283185 * nw * u - 1.15);
      return [p0[0] + (p1[0] - p0[0]) * k - dy / l * o, p0[1] + (p1[1] - p0[1]) * k + dx / l * o];
    };
    const ds = 3 * U, N = 2600;
    let s = 0, prev = at(uA), next = 0, sA = 0, sTop = 0, sB = 0, sE = 0;
    for (let i = 0; i <= N; i++) {
      const u = uA + (uB + 2 - uA) * i / N, p = at(u), d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      while (next <= s + d) { const k = d ? (next - s) / d : 0; X.push(prev[0] + (p[0] - prev[0]) * k); Y.push(prev[1] + (p[1] - prev[1]) * k); next += ds; }
      s += d; prev = p; if (u <= 0) sTop = s; if (u <= uB) sB = s; sE = s;
    }
    return { w, h, U, ds, X, Y, sTop, sB, two: sE - sB };
  },
  where(g, s) {
    if (s < 0) return [-1e4, -1e4];   // (not on its way yet)
    if (s >= g.sB + g.two) s = g.sB + (s - g.sB) % g.two;
    const q = s / g.ds, n = g.X.length, i = Math.max(0, Math.min(n - 2, Math.floor(q))), k = q - i;
    return [g.X[i] + (g.X[i + 1] - g.X[i]) * k, g.Y[i] + (g.Y[i + 1] - g.Y[i]) * k];
  },

  // One ring of the dragon's body, its front to the right and its back up: a row of scales, belly plates and a fin,
  // turned j of 24 steps from "seen from above" to "seen from the side". Drawn once each, K pixels to the radius.
  ring(K, j, odd) {
    const key = 'ring' + K + ':' + j + ':' + odd;
    if (LNA.pics[key]) return LNA.pics[key];
    const s = LNA.canvas(key), f = j / 24 * Math.PI / 2, sf = Math.sin(f), cf = Math.cos(f), D = Math.PI / 180;
    s.width = Math.ceil(3 * K); s.height = Math.ceil(3.8 * K);
    const g = s.getContext('2d'), v = b => -Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, b)));
    g.scale(K, K); g.translate(1.95, 2.5); g.lineJoin = 'round';
    // the dark skin between the scales
    g.fillStyle = '#3d0b0c'; g.beginPath(); g.moveTo(.75, -1.08); g.lineTo(-.45, -1.08); g.quadraticCurveTo(-1.02, 0, -.45, 1.08); g.lineTo(.75, 1.08); g.closePath(); g.fill();
    // scales, the ones at the rim first
    const row = (odd ? [18, 54, 90] : [0, 36, 72, 108]).flatMap(q => (q ? [q, -q] : [0])).map(q => [q, f + q * D]).filter(q => Math.cos(q[1]) > -.2).sort((p, q) => Math.cos(p[1]) - Math.cos(q[1]));
    row.forEach(([q, b]) => {
      const a0 = v(b + 16.5 * D), a1 = v(b - 16.5 * D), m = v(b), lit = .5 + .5 * Math.max(0, Math.cos(b)) + .1 * Math.sin(b), aq = Math.abs(q);
      const col = aq < 40 ? LNA.mix([214, 48, 32], [236, 134, 30], aq / 40) : LNA.mix([236, 134, 30], [246, 176, 52], (aq - 40) / 60);
      const u = (k, x1, x2) => { const p0 = m + (a0 - m) * k, p1 = m + (a1 - m) * k; g.beginPath(); g.moveTo(.75, p0); g.lineTo(x1, p0); g.quadraticCurveTo(x2 + .1, p0, x2, m); g.quadraticCurveTo(x2 + .1, p1, x1, p1); g.lineTo(.75, p1); };
      u(1, -.3, -.98); g.fillStyle = LNA.css(col, lit); g.fill();
      u(.62, -.35, -.8); g.fillStyle = LNA.css(LNA.mix(col, [255, 214, 104], .62), lit); g.fill();
      u(1, -.3, -.98); g.strokeStyle = LNA.css([255, 224, 128], lit); g.lineWidth = .075; g.stroke();
    });
    // belly plates, once they come into view
    const e = f - 112 * D;
    if (e > -Math.PI / 2) {
      const y0 = v(e), y1 = 1.03;
      g.beginPath(); g.moveTo(.75, y0); g.lineTo(-.42, y0); g.quadraticCurveTo(-.72, (y0 + y1) / 2, -.42, y1); g.lineTo(.75, y1); g.closePath();
      g.fillStyle = '#ffdf9e'; g.fill(); g.strokeStyle = '#8a1a16'; g.lineWidth = .1; g.stroke();
      g.beginPath(); g.moveTo(-.36, y0 + .08); g.quadraticCurveTo(-.6, (y0 + y1) / 2, -.36, y1 - .05); g.strokeStyle = '#fff0c4'; g.lineWidth = .1; g.stroke();
    }
    // the shadow the next row throws on this one, and the round of the body
    let gr = g.createLinearGradient(.45, 0, -.35, 0); gr.addColorStop(0, 'rgba(60,8,6,.62)'); gr.addColorStop(1, 'rgba(60,8,6,0)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(-1.95, -1.2, 3, 2.4);
    gr = g.createLinearGradient(0, -1.05, 0, 1.05); gr.addColorStop(0, 'rgba(50,4,6,.5)'); gr.addColorStop(.2, 'rgba(255,226,130,.06)'); gr.addColorStop(.34, 'rgba(255,240,170,.24)'); gr.addColorStop(.5, 'rgba(120,14,6,0)'); gr.addColorStop(.72, 'rgba(120,14,10,.16)'); gr.addColorStop(1, 'rgba(60,4,10,.5)');
    g.fillStyle = gr; g.fillRect(-1.95, -1.2, 3, 2.4); g.globalCompositeOperation = 'source-over';
    // the fin on its back
    const r = -.94 * sf, F = odd ? 1.02 : 1.3, th = .17 * cf + .03;
    const fin = (k, col) => { g.beginPath(); g.moveTo(.5 * k, r - th * k); g.bezierCurveTo(.1, r - (F * .62 * sf + th) * k, -.65, r - (F * .75 * sf + th * .8) * k, -1.5 * k, r - F * sf * k); g.bezierCurveTo(-1.05 * k, r - F * .5 * sf * k + th * .3, -.72 * k, r - .18 * sf * k + th * k, -.5 * k, r + th * k); g.closePath(); g.fillStyle = col; g.fill(); };
    fin(1, '#5a0a12'); fin(.92, '#c9232b'); g.save(); g.translate(-.02, 0); fin(.55, '#ff7a35'); g.restore();
    return s;
  },

  // The dragon's head, in its own units: x to the nose, y up its back, z to its sides. Skull and jaw are rows of
  // [x, top, bottom, half width]. sf is how far it's turned: 1 seen from the side, 0 from above, -1 from the other side.
  HEAD: [[-1, .8, -.8, .8], [-.3, 1.1, -1, 1.05], [.45, 1.3, -.9, 1.22], [1.05, 1.46, -.52, 1.14], [1.5, 1.12, -.26, .88], [2.05, .68, -.16, .66], [2.6, .72, -.2, .62], [3.1, 1.08, -.16, .78], [3.6, 1.12, .02, .74], [3.98, .72, .2, .4]],
  JAW: [[.2, -.3, -1, 1], [1, -.36, -1.02, .9], [1.7, -.38, -.86, .66], [2.4, -.36, -.76, .52], [2.95, -.16, -.62, .42], [3.35, .12, -.26, .22]],
  head(c, sf, T, open) {
    const cf = Math.sqrt(Math.max(0, 1 - sf * sf)), sg = sf < 0 ? -1 : 1, as = Math.abs(sf), P = (x, y, z) => [x, -(y * sf + z * cf)], near = (y, z) => LNA.smooth((y * cf - z * sf + .1) / .5), sides = [sg, -sg];   // the far side first
    const drop = x => -open * Math.max(0, x - .6), fill = (f, al = 1) => { c.globalAlpha = al; c.fillStyle = f; c.fill(); }, line = (f, wd, al = 1) => { c.globalAlpha = al; c.strokeStyle = f; c.lineWidth = wd; c.stroke(); };
    const INK = '#36080c', sway = (i, a) => a * Math.sin(T * 3.1 + i);
    const strip = (rows, from, to, dy) => { const up = [], dn = []; rows.forEach(([x, a, b, z]) => { const d = dy ? dy(x) : 0, m = -((a + b) / 2 + d) * sf, r = Math.hypot((a - b) / 2 * sf, z * cf); up.push([x, m - sg * r * to]); dn.unshift([x, m - sg * r * from]); }); c.beginPath(); LNA.loop(c, up.concat(dn)); };
    c.lineJoin = c.lineCap = 'round';
    // a fan of n flames, roots at x0 (further back at the rims), k their length, each one round at its root and waving
    const mane = (n, x0, k, wide, thick, seed) => {
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1) * 2 - 1, back = .5 - .5 * q * sg * as, L = (1.7 + 1.2 * back + .8 * LNA.hash(i, seed)) * k, rx = x0 - q * q * .6, ry = q * 1.1, h0 = thick / n, m = q < 0 ? -1 : 1;
        const tx = rx - L, ty = q * wide + (sway(i * 1.7 + seed, .2) - .12 * m) * k, bx = rx - L * .55, by = ty + m * .42 * k + sway(i * 1.7 + seed - .8, .1) * k;
        c.moveTo(rx, ry - h0); c.bezierCurveTo(rx - L * .25, ry - h0, bx, by - h0 * 1.1, tx, ty); c.bezierCurveTo(bx + L * .1, by + h0 * .7, rx - L * .22, ry + h0 * 1.1, rx, ry + h0); c.quadraticCurveTo(rx + h0 * 1.5, ry, rx, ry - h0); c.closePath();
      }
    };
    mane(9, .1, 1.2, 2.5, 3.6, 1); line(INK, .2); fill('#a5121d'); mane(8, .1, 1.02, 2.1, 2.7, 2); fill('#e2342b'); mane(7, .1, .85, 1.7, 1.3, 3); fill('#ff9a3d');
    // whiskers: one each side of the head whichever way it's turned
    const whisker = z => { const p = []; for (let i = 0; i <= 10; i++) { const q = i / 10; p.push([3.5 + .55 * Math.sin(q * 3.14) * (1 - q) - q * q * 5.6, -.34 * sf * (1 - q) - z * (.5 * cf + (2.1 * Math.pow(q, .8)) * (.85 + .15 * cf)) + Math.sin(q * 6.5 - T * 2.4 + z) * .3 * q]); } c.beginPath(); LNA.taper(c, p, .2, .03); line(INK, .1); fill('#ffd975'); };
    whisker(sg);
    const horns = z => { const q = l => l.map(v => P(v[0], v[1], v[2] * z)); c.beginPath(); LNA.taper(c, q([[.3, 1, .5], [-.1, 1.65, .62], [-.8, 2.1, .85], [-1.7, 2.25, 1.1], [-2.6, 2.05, 1.5]]), .48, .08); LNA.taper(c, q([[-.45, 1.9, .75], [-.5, 2.5, .9], [-.95, 2.95, 1.1]]), .3, .06); LNA.taper(c, q([[-1.35, 2.18, 1], [-1.9, 2.6, 1.2], [-2.5, 2.75, 1.5]]), .24, .05); };
    const ear = z => { c.beginPath(); LNA.flame(c, P(.1, .95, z), P(-.05, .35, 1.12 * z), P(-1.6 + sway(1, .06), .85, 2.15 * z), -.18 * z * sg); };
    const hornUp = z => LNA.smooth((1.6 * cf - .7 * z * sf + .15) / .25);
    sides.forEach(z => { if (near(.6, z) < .99) { ear(z); line(INK, .18); fill('#f0a02c'); } if (hornUp(z) < .99) { horns(z); line(INK, .2); fill('#ffe9b8'); } });
    // the lower jaw with its beard
    c.beginPath();
    [[2.85, .85], [2.35, 1.3], [1.8, 1.15], [1.25, .9]].forEach(([x, l], i) => { const y = -.7 + drop(x); LNA.flame(c, P(x + .3, y, 0), P(x - .3, y, 0), P(x - .85 * l - .2, y - l + sway(i, .08), 0), .22 * sg); });
    line(INK, .16, as); fill('#e2342b', as);
    strip(LNA.JAW, -1, 1, drop); line(INK, .22); fill('#f0a62e'); strip(LNA.JAW, -1.05, -.05, drop); fill('#b8451c', .75);
    // the open mouth, tongue and teeth
    const lip = x => { for (let i = 1; i < LNA.HEAD.length; i++) if (LNA.HEAD[i][0] >= x) { const a = LNA.HEAD[i - 1], b = LNA.HEAD[i], k = (x - a[0]) / (b[0] - a[0]); return [a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; } return [0, 0]; };
    c.beginPath(); c.moveTo(...P(.95, -.42, 0)); [1.6, 2.2, 2.8, 3.4, 3.7].forEach(x => c.lineTo(...P(x, lip(x)[0] + .25, 0))); [[3.25, 0], [2.8, -.28], [2, -.42], [1.4, -.42]].forEach(([x, y]) => c.lineTo(...P(x, y + drop(x), 0))); c.closePath(); fill('#4a0711');
    c.beginPath(); LNA.taper(c, [[1.2, -.44], [1.9, -.56], [2.6, -.42 + sway(0, .03)], [3.2, -.3 + sway(1, .06)], [3.75, -.5 + sway(2, .1)]].map(([x, y]) => P(x, y + drop(x) * .62, 0)), .44, .08); fill('#f4606a', as);
    c.beginPath();
    sides.forEach(z => { [[3.66, .36], [3.08, .62], [2.45, .32], [1.95, .3]].forEach(([x, l]) => { const [y, wd] = lip(x); c.moveTo(...P(x + .14, y + .08, z * wd * .8)); c.lineTo(...P(x - .14, y + .08, z * wd * .8)); c.lineTo(...P(x - .1, y - l, z * wd * .8)); c.closePath(); }); [[3, .48], [2.4, .28], [1.9, .24]].forEach(([x, l]) => { const y = -.32 + drop(x); c.moveTo(...P(x + .12, y, z * .36)); c.lineTo(...P(x - .12, y, z * .36)); c.lineTo(...P(x - .02, y + l, z * .36)); c.closePath(); }); });
    fill('#fff6dc', as);
    // the skull and snout: gold, with a shadow below and light along the top
    strip(LNA.HEAD, -1, 1); line(INK, .22); fill('#f0a62e');
    strip(LNA.HEAD, -1.02, -.3); fill('#b8451c', .3 + .4 * as); strip(LNA.HEAD, .74, 1.02); fill('#b8451c', .4 * (1 - as));
    strip(LNA.HEAD.slice(3, 9), .1, .6); fill('#ffd46a', .9);
    // folds across the nose
    c.beginPath(); [1.78, 2.12, 2.46, 2.8].forEach(x => { const r = LNA.HEAD.findIndex(v => v[0] >= x), a = LNA.HEAD[r - 1], b = LNA.HEAD[r], k = (x - a[0]) / (b[0] - a[0]), m = a.map((v, i) => v + (b[i] - v) * k); for (let i = 0; i <= 4; i++) { const e = (i - 2) * .42; c[i ? 'lineTo' : 'moveTo'](...P(x + .13 * Math.cos(e * 1.6), (m[1] + m[2]) / 2 + (m[1] - m[2]) / 2 * Math.cos(e), m[3] * Math.sin(e))); } }); line('#a63c16', .075, .85);
    // the red lip, nostrils and the shine on the nose
    sides.forEach(z => {
      const al = near(-.2, .8 * z), U = [], W = [];
      if (al > .02) { [.95, 1.5, 2.1, 2.7, 3.25, 3.7, 3.92].forEach((x, i) => { const [y, wd] = lip(x), q = [.02, .2, .24, .26, .3, .3, .12][i]; U.push(P(x, y + q, z * wd * .97)); W.unshift(P(x, y - .06, z * wd * .97)); }); c.beginPath(); LNA.loop(c, U.concat(W)); fill('#d3262f', al); }
      const [x, y] = P(3.52, .62, .6 * z); c.beginPath(); c.ellipse(x, y, .22, .14, -.35 * sg, 0, 6.2832); fill('#4a0711', near(.45, .6 * z));
    });
    { const [x, y] = P(3.3, 1, 0); c.beginPath(); c.ellipse(x, y + .1 * sg * as, .32, .12, .1 * sg, 0, 6.2832); fill('#fff6cf', .9); }
    // the front of the mane, over the back of the skull
    mane(7, .5, .8, 1.75, 2.5, 4); line(INK, .18); fill('#d3262f'); mane(7, .42, .62, 1.62, .9, 4); fill('#ff9a3d');
    // the mirror on its forehead
    if (cf > .08) { const [x, y] = P(.86, 1.3, 0); c.beginPath(); c.ellipse(x, y, .36, .36 * cf, 0, 0, 6.2832); fill('#c8202f'); c.beginPath(); c.ellipse(x, y, .24, .24 * cf, 0, 0, 6.2832); fill('#fff3c4'); }
    // ears, horns, eyes and brows on the sides you can see
    sides.forEach(z => {
      const a1 = hornUp(z), a2 = near(.6, z), ab = near(1.2, .8 * z), fe = .45 * cf - .89 * z * sf;   // (fe: how much this eye looks at you)
      if (a2 > .02) { ear(z); line(INK, .16, a2); fill('#f0a02c', a2); }
      if (a1 > .02) { horns(z); line(INK, .2, a1); fill('#ffe9b8', a1); }
      if (fe > .04) {
        const [x, y] = P(1.36, .66, .88 * z), al = Math.min(1, fe * 5), ry = Math.min(1, fe * 1.15);
        [[.56, 0, INK], [.46, 0, '#ffcf55'], [.38, .02, '#fffdf0'], [.22, .12, '#1a0508']].forEach(([r, d, f]) => { c.beginPath(); c.ellipse(x + d, y, r, r * ry, 0, 0, 6.2832); fill(f, al); });
        c.beginPath(); c.ellipse(x + .19, y - .09 * ry, .07, .07 * ry, 0, 0, 6.2832); fill('#fff', al);
      }
      if (ab > .02) {
        const q = [[2.12, .72, .6], [1.62, 1.2, .84], [1, 1.5, .98], [.2, 1.8, 1.2], [-.75, 1.95, 1.7], [-.1, 1.54, 1.35], [-.6, 1.32, 1.76], [.3, 1.2, 1.25], [.9, 1.12, 1.12], [1.5, 1, 1]].map(v => P(v[0], v[1], v[2] * z));
        c.beginPath(); c.moveTo(...q[0]); c.quadraticCurveTo(...q[1], ...q[2]); c.quadraticCurveTo(...q[3], ...q[4]); c.lineTo(...q[5]); c.lineTo(...q[6]); c.quadraticCurveTo(...q[7], ...q[8]); c.quadraticCurveTo(...q[9], ...q[0]); c.closePath(); line(INK, .16, ab); fill('#2f9e7a', ab);
        c.beginPath(); LNA.taper(c, [[1.7, 1.02, .78], [1.1, 1.36, .96], [.4, 1.58, 1.14], [-.3, 1.76, 1.46]].map(v => P(v[0], v[1], v[2] * z)), .14, .03); fill('#8fe0bd', ab * .8);
      }
    });
    whisker(-sg);
    c.globalAlpha = 1;
  },
  // the pearl: a warm glow, tongues of flame blowing back from it (a is the way it flies) and a shiny ball; k0 fades it in
  pearl(c, x, y, r, a, T, k0) {
    LNA.glow(c, [255, 150, 60], x, y, r * 6, .5 * k0); LNA.glow(c, [255, 226, 150], x, y, r * 3.2, .8 * k0);
    [[1, '#e2342b'], [.72, '#ff9a3d'], [.45, '#ffe39a']].forEach(([k, col], n) => {
      c.beginPath();
      for (let i = 0; i < 7; i++) { const q = (i - 3) / 3, b = a + 3.1416 + q * 1.5 + .12 * Math.sin(T * 4 + i * 2 + n), l = r * (1 + (2.1 - 1 * q * q + .35 * Math.sin(T * 5.2 + i * 2.4)) * k), e = b - q * .55, dx = Math.cos(b), dy = Math.sin(b), w = r * .42; LNA.flame(c, [x + dx * r * .7 - dy * w, y + dy * r * .7 + dx * w], [x + dx * r * .7 + dy * w, y + dy * r * .7 - dx * w], [x + Math.cos(e) * l, y + Math.sin(e) * l], .2 * (q < 0 ? 1 : -1)); }
      c.globalAlpha = .92 * k0; c.fillStyle = col; c.fill();
    });
    c.globalAlpha = k0;
    [[1, 0, '#ffb84d'], [.92, .06, '#ffe2a0'], [.66, .16, '#fff6dc']].forEach(([k, d, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x - r * d, y - r * d, r * k, 0, 6.2832); c.fill(); });
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * .34, y - r * .4, r * .26, r * .17, -.7, 0, 6.2832); c.fill(); c.globalAlpha = 1;
  },
  cloud(K, n) {
    const key = 'cloud' + K + n;
    if (LNA.pics[key]) return LNA.pics[key];
    const s = LNA.canvas(key), g = s.getContext('2d'), P = [[[34, 50, 17], [62, 36, 24], [97, 44, 20], [124, 54, 13]], [[30, 54, 13], [54, 46, 18], [88, 34, 25], [120, 50, 16]]][n];
    s.width = Math.ceil(160 * K); s.height = Math.ceil(84 * K); g.scale(K, K); g.lineCap = g.lineJoin = 'round';
    const body = new Path2D(); body.moveTo(2, 70); body.quadraticCurveTo(16, 68, P[0][0] - P[0][2], P[0][1]); P.forEach(([x, y, r], i) => { const a0 = i ? Math.atan2(P[i - 1][1] - y, P[i - 1][0] - x) + .55 : 3.14, b = P[i + 1], a1 = b ? Math.atan2(b[1] - y, b[0] - x) - .55 : 0; body.arc(x, y, r, a0, a1 < a0 ? a1 + 6.2832 : a1); }); body.quadraticCurveTo(144, 68, 158, 70); body.closePath();
    const gr = g.createLinearGradient(0, 10, 0, 74); gr.addColorStop(0, 'rgba(196,36,34,.95)'); gr.addColorStop(.55, 'rgba(128,18,24,.8)'); gr.addColorStop(1, 'rgba(70,6,14,0)'); g.fillStyle = gr; g.fill(body);
    const ed = g.createLinearGradient(0, 8, 0, 72); ed.addColorStop(0, '#ffe39a'); ed.addColorStop(.6, '#e8a53a'); ed.addColorStop(1, 'rgba(200,120,30,0)'); g.strokeStyle = ed; g.lineWidth = 1.9; g.stroke(body);
    g.lineWidth = 1.7; P.forEach(([x, y, r], i) => { g.beginPath(); const d = i % 2 ? 1 : -1; for (let k = 0; k <= 26; k++) { const q = k / 26, a = -1.9 - d * .4 + d * q * 7.2, rr = r * (.74 - .58 * q); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.stroke(); });
    return s;
  },
  // one firecracker, 11 by 32, hanging from its fuse at the top middle
  cracker(g) {
    let gr = g.createLinearGradient(-4.6, 0, 4.6, 0); gr.addColorStop(0, '#7c0e18'); gr.addColorStop(.3, '#f2503c'); gr.addColorStop(.55, '#d3262f'); gr.addColorStop(1, '#6d0b16');
    g.strokeStyle = '#8a6a3c'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 6); g.stroke();
    g.fillStyle = '#4a0711'; g.fillRect(-5.2, 4.2, 10.4, 25); g.fillStyle = gr; g.beginPath(); g.rect(-4.5, 5, 9, 23.4); g.fill();
    gr = g.createLinearGradient(-4.6, 0, 4.6, 0); gr.addColorStop(0, '#9a6a14'); gr.addColorStop(.32, '#fff0b8'); gr.addColorStop(.6, '#f2c14e'); gr.addColorStop(1, '#8a5a12'); g.fillStyle = gr; g.fillRect(-4.6, 7, 9.2, 3.2); g.fillRect(-4.6, 23, 9.2, 3.2);
    g.fillStyle = '#f7d27a'; g.beginPath(); g.moveTo(0, 13.4); g.lineTo(2.1, 16.6); g.lineTo(0, 19.8); g.lineTo(-2.1, 16.6); g.fill();
    g.fillStyle = '#e9b04a'; g.beginPath(); g.ellipse(0, 28.6, 4.6, 1.5, 0, 0, 6.2832); g.fill();
  },
  // a bunch of them on a piece of cord, 64 by 46; the cord runs down the middle from 32,6
  bunch(K, odd) {
    const key = 'bunch' + K + odd;
    if (LNA.pics[key]) return LNA.pics[key];
    const s = LNA.canvas(key), g = s.getContext('2d'); s.width = Math.ceil(64 * K); s.height = Math.ceil(46 * K); g.scale(K, K); g.translate(32, 6);
    (odd ? [[-.98, .9], [.98, .9], [-.42, 1], [.42, 1]] : [[.86, .94], [-.86, .94], [.02, 1.04]]).forEach(([a, z]) => { g.save(); g.rotate(a); g.scale(z, z); LNA.cracker(g); g.restore(); });
    g.strokeStyle = '#5a0a12'; g.lineWidth = 4.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 5); g.stroke(); g.strokeStyle = '#f2c14e'; g.lineWidth = 2.6; g.stroke();
    return s;
  },
  // what they hang from: a cord, a red lozenge with a gold coin in it and a gold cap, 64 by 84, the cord at 32
  hanger(K) {
    const key = 'hanger' + K;
    if (LNA.pics[key]) return LNA.pics[key];
    const s = LNA.canvas(key), g = s.getContext('2d'), dia = (r, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(32, 38 - r); g.lineTo(32 + r, 38); g.lineTo(32, 38 + r); g.lineTo(32 - r, 38); g.closePath(); g.fill(); };
    s.width = Math.ceil(64 * K); s.height = Math.ceil(84 * K); g.scale(K, K);
    g.fillStyle = '#5a0a12'; g.fillRect(30, 0, 4, 84); g.fillStyle = '#f2c14e'; g.fillRect(30.8, 0, 2.4, 84);
    dia(29.5, '#3d070e'); dia(27.6, '#f2c14e'); dia(24.6, '#8a1220'); dia(23.4, '#d3262f'); g.strokeStyle = '#ffe39a'; g.lineWidth = .9; g.beginPath(); g.moveTo(32, 19.4); g.lineTo(50.6, 38); g.lineTo(32, 56.6); g.lineTo(13.4, 38); g.closePath(); g.stroke();
    [[10.6, '#8a5a12'], [9.6, '#ffe39a'], [8.4, '#f2b63e']].forEach(([r, f]) => { g.fillStyle = f; g.beginPath(); g.arc(32, 38, r, 0, 6.2832); g.fill(); }); g.fillStyle = '#8a1220'; g.fillRect(28.8, 34.8, 6.4, 6.4);
    g.fillStyle = '#8a5a12'; g.beginPath(); g.moveTo(25, 78); g.lineTo(28, 67); g.lineTo(36, 67); g.lineTo(39, 78); g.closePath(); g.fill(); g.fillStyle = '#ffd766'; g.beginPath(); g.moveTo(26.4, 77); g.lineTo(28.8, 68); g.lineTo(33, 68); g.lineTo(33.4, 77); g.closePath(); g.fill();
    return s;
  },
  // a scrap of paper, tumbling: flip goes from 1 (its face) to -1 (its back)
  scrap(c, x, y, a, s, flip) { const ux = Math.cos(a) * s, uy = Math.sin(a) * s, vx = -Math.sin(a) * s * .7 * flip, vy = Math.cos(a) * s * .7 * flip; c.moveTo(x - ux - vx * .8, y - uy - vy * .8); c.lineTo(x + ux * .8 - vx, y + uy * .8 - vy); c.lineTo(x + ux + vx * .7, y + uy + vy * .7); c.lineTo(x - ux * .7 + vx, y - uy * .7 + vy); c.closePath(); },
  // a soft box, stamped with destination-out to thin the picture behind a card's text
  veil() {
    if (LNA.pics.veil) return LNA.pics.veil;
    const s = LNA.canvas('veil'), g = s.getContext('2d'); s.width = s.height = 128;
    [0, 1].forEach(i => { const gr = g.createLinearGradient(0, 0, i ? 0 : 128, i ? 128 : 0); [[0, 0], [.1, .16], [.24, .8], [.34, 1], [.66, 1], [.76, .8], [.9, .16], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(0,0,0,${a})`)); g.globalCompositeOperation = i ? 'destination-in' : 'source-over'; g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    return s;
  },
};


const LNB = {
  // 0 to 1, always the same for the same two numbers
  hash: (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); },
  smooth: x => { x = fxClamp(x); return x * x * (3 - 2 * x); },
  pop: p => { p = fxClamp(p) - 1; return p <= -1 ? 0 : 1 + 2.4 * p * p * p + 1.4 * p * p; },   // grows a bit too big, then right
  // how big to draw things: about 1.3 on a profile card, smaller in a Shop preview
  unit: (w, h) => Math.max(.42, Math.min(1.5, Math.min(w, h) / 320)),
  dot(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); },
  stops: (gr, list) => { list.forEach(([p, col]) => gr.addColorStop(p, col)); return gr; },
  keep: {},
  // paints a picture once and keeps it
  once(key, w, h, k, paint) {
    if (!LNB.keep[key]) {
      const s = LNB.keep[key] = document.createElement('canvas');
      s.width = Math.ceil(w * k); s.height = Math.ceil(h * k);
      const g = s.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; paint(g);
    }
    return LNB.keep[key];
  },
  // Stamps one of the PICS below, held at x,y, turned and scaled. It's painted at about the size it shows at (size: units to
  // pixels when it's done growing; D: the canvas's own pixels), or its thin lines would shimmer as it moves.
  D: 1,
  put(c, name, args, size, x, y, rot, sx, sy, ax, ay) {
    const [w, h, px, py, paint] = LNB.PICS[name], need = size * LNB.D, k = [.18, .25, .35, .5, .7, 1, 1.4, 2, 2.8].find(v => v >= need) || 4;
    const pic = LNB.once(name + args + '@' + k, w, h, k, g => paint(g, ...args));
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.drawImage(pic, -(ax || px), -(ay === undefined ? py : ay), pic.width / k, pic.height / k); c.restore();
  },
  // a wide glow that fades out softly
  halo: (r, g, b) => LNB.once('halo' + [r, g, b], 128, 128, 1, x => {
    x.fillStyle = LNB.stops(x.createRadialGradient(64, 64, 0, 64, 64, 64), Array.from({ length: 11 }, (_, i) => [i / 10, 'rgba(' + [r, g, b, Math.pow(1 - i / 10, 2.4).toFixed(3)] + ')']));
    x.fillRect(0, 0, 128, 128);
  }),
  // the night: dark above, with the town's light along the bottom
  night: () => LNB.once('night', 4, 96, 1, g => { g.fillStyle = LNB.stops(g.createLinearGradient(0, 0, 0, 96), [[0, 'rgba(8,7,28,.5)'], [.45, 'rgba(18,7,22,.42)'], [.8, 'rgba(70,14,20,.4)'], [1, 'rgba(190,64,26,.55)']]); g.fillRect(0, 0, 4, 96); }),
  // a tiled roof with turned-up corners, r wide each way and h tall, added to the path
  roof(c, x, y, r, h) { c.moveTo(x - r, y - h * .34); c.quadraticCurveTo(x - r * .58, y - h * .36, x - r * .36, y - h); c.lineTo(x + r * .36, y - h); c.quadraticCurveTo(x + r * .58, y - h * .36, x + r, y - h * .34); c.quadraticCurveTo(x + r * .86, y + h * .06, x + r * .7, y); c.lineTo(x - r * .7, y); c.quadraticCurveTo(x - r * .86, y + h * .06, x - r, y - h * .34); c.closePath(); },
  // the town: where along the bottom, how wide, how many floors
  TOWN: [[.6, 17, 3], [.08, 9, 1], [.16, 13, 1], [.24, 9, 1], [.45, 12, 1], [.525, 9, 1], [.7, 13, 1], [.77, 9, 1]],
  // how far a lantern's paper reaches out on its way from the crown to the opening: a round one, a tall one and a full one
  FORMS: [[25, 45, 19, 46, 74, 32, 98, 26], [20, 37, 14, 38, 70, 28, 98, 23], [30, 43, 10, 40, 80, 37, 104, 30]],
  PAPER: [
    [[0, '#fffbe4'], [.12, '#ffe79a'], [.3, '#ffad45'], [.54, '#ee4f2c'], [.8, '#c2202c'], [1, '#861024']],
    [[0, '#fffdf0'], [.14, '#fff2ba'], [.36, '#ffd063'], [.62, '#f59a32'], [.85, '#cf6420'], [1, '#93381a']],
    [[0, '#fff6d0'], [.1, '#ffd67e'], [.26, '#ff8a3a'], [.48, '#d42f2a'], [.76, '#981526'], [1, '#5c0a1c']],
    [[0, '#ffd992'], [.1, '#ffab50'], [.26, '#e65c28'], [.5, '#a42620'], [.78, '#64121e'], [1, '#3c0a16']],
  ],
  body(form) {
    const [p, a, q, ys, r, u, v, b] = LNB.FORMS[form], P = new Path2D();
    P.moveTo(50, 4); P.bezierCurveTo(50 + p, 4, 50 + a, q, 50 + a, ys); P.bezierCurveTo(50 + a, r, 50 + u, v, 50 + b, 118); P.quadraticCurveTo(50, 124, 50 - b, 118); P.bezierCurveTo(50 - u, v, 50 - a, r, 50 - a, ys); P.bezierCurveTo(50 - a, q, 50 - p, 4, 50, 4); P.closePath();
    return P;
  },
  // what's painted on the front of a lantern: 1 a plum blossom, 2 an old coin, 3 a curling cloud, 4 a goat's head
  mark(g, n, ink, on) {
    const five = (r, s) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; LNB.dot(g, Math.cos(a) * r, Math.sin(a) * r, s); } };
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = 2.4; g.beginPath();
    if (n === 1) { five(9.4, 6.4); LNB.dot(g, 0, 0, 5); g.fill(); g.fillStyle = on; g.beginPath(); LNB.dot(g, 0, 0, 2.6); five(6, 1); g.fill(); }
    else if (n === 2) { LNB.dot(g, 0, 0, 14.5); g.rect(-4.6, -4.6, 9.2, 9.2); g.fill('evenodd'); g.strokeStyle = on; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 11, 0, 6.2832); g.stroke(); }
    else if (n === 3) {
      g.moveTo(-17, 8); g.lineTo(17, 8); g.moveTo(-17, 8); g.bezierCurveTo(-23, -2, -11, -7, -9, -1); g.bezierCurveTo(-8, 4, -15, 3, -13.5, -.4);
      g.moveTo(-9, -3); g.bezierCurveTo(-8, -17, 11, -17, 8.5, -4.5); g.bezierCurveTo(7, 3, -2, .5, 1, -5); g.moveTo(17, 8); g.bezierCurveTo(23, -2, 12, -7, 9.6, -1.6); g.stroke();
    } else {
      g.lineWidth = 3; [-1, 1].forEach(d => { g.moveTo(d * 2.4, -9); g.bezierCurveTo(d * 4, -20, d * 17.6, -20, d * 17.4, -8.6); g.bezierCurveTo(d * 17, -2.4, d * 9.6, -2.6, d * 10.4, -8.4); }); g.stroke();
      g.beginPath(); g.moveTo(-5.4, -9); g.quadraticCurveTo(0, -11.4, 5.4, -9); g.bezierCurveTo(7.6, -4, 6, 2, 5, 5.6); g.quadraticCurveTo(3.6, 9.6, 0, 9.6); g.quadraticCurveTo(-3.6, 9.6, -5, 5.6); g.bezierCurveTo(-6, 2, -7.6, -4, -5.4, -9); LNB.dot(g, -2.9, -3, 1.2); LNB.dot(g, 2.9, -3, 1.2); g.fill('evenodd');
      g.beginPath(); [-1, 1].forEach(d => { g.moveTo(d * 6.6, -2.4); g.bezierCurveTo(d * 10, -1.4, d * 13.6, 1, d * 14, 4.4); g.bezierCurveTo(d * 10.4, 5, d * 7.4, 3.4, d * 6.2, 1); g.closePath(); }); g.moveTo(-3, 11); g.lineTo(3, 11); g.quadraticCurveTo(2, 15.6, 0, 18); g.quadraticCurveTo(-2, 15.6, -3, 11); g.fill();
    }
  },
  // flower colors: a petal's rim, its middle, its base, its back
  BLOOM: [['#ffdde3', '#f88fa8', '#c62c5c', '#ff9fb4'], ['#fb7a72', '#d8243e', '#780a2a', '#e8464f'], ['#fff6ec', '#ffd9d2', '#e87a90', '#ffc9c2']],
  // puts what's painted so far in the branch's shadow
  shade(g) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(92,0,36,.48)'; g.fillRect(0, 0, 600, 600); g.restore(); },
  petal(g, kind, back) {
    const [rim, mid, deep, bk] = LNB.BLOOM[kind], p = new Path2D('M0 0C-7-7-21-15-21-29C-21-41-11-47 0-46C11-47 21-41 21-29C21-15 7-7 0 0Z');
    g.fillStyle = back ? bk : LNB.stops(g.createRadialGradient(0, 0, 4, 0, -4, 46), [[0, deep], [.36, mid], [.9, rim], [1, rim]]); g.fill(p);
    g.fillStyle = LNB.stops(g.createLinearGradient(-21, -30, 21, -18), [[0, back ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.3)'], [.42, 'rgba(255,255,255,0)'], [.6, 'rgba(110,0,40,0)'], [1, 'rgba(110,0,40,.32)']]); g.fill(p);
    g.strokeStyle = 'rgba(255,214,142,.9)'; g.lineWidth = 1.5; g.stroke(p);
  },
  stamens(g, kind) {
    const each = f => { for (let i = 0; i < 15; i++) { const a = i * .4189 + .1; f(Math.cos(a), Math.sin(a), i % 2 ? 13 : 19); } };
    g.strokeStyle = kind === 1 ? '#ffd9a0' : '#fff3da'; g.lineWidth = 1.1; g.beginPath(); each((x, y, r) => { g.moveTo(x * 4, y * 4); g.lineTo(x * r, y * r); }); g.stroke();
    [['#a8641a', .6], ['#ffd65e', 0]].forEach(([col, o]) => { g.fillStyle = col; g.beginPath(); each((x, y, r) => LNB.dot(g, x * r + o, y * r + o, 2)); g.fill(); });
    g.fillStyle = '#7d1230'; g.beginPath(); LNB.dot(g, 0, 0, 5); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); LNB.dot(g, -.8, -.8, 2.6); g.fill();
  },
  calyx(g, x, y) { g.strokeStyle = '#4a1c1e'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 11); g.stroke(); g.fillStyle = '#5d1a26'; g.beginPath(); g.moveTo(x - 9, y - 7); g.quadraticCurveTo(x - 5, y - 3, x - 3, y - 9); g.quadraticCurveTo(x, y - 3, x + 3, y - 9); g.quadraticCurveTo(x + 5, y - 3, x + 9, y - 7); g.quadraticCurveTo(x + 7, y + 4, x, y + 5); g.quadraticCurveTo(x - 7, y + 4, x - 9, y - 7); g.fill(); },
  // every picture: its width and height in units, the point it's held at, and how to paint it
  PICS: {
    // a sky lantern. kind: 0 red, 1 gold, 2 deep red, 3 a dim one for behind the text. mark: see above, 0 for none
    lantern: [100, 134, 50, 118, (g, kind, form, mark) => {
      const [p, a, q, ys, r, u, v, b] = LNB.FORMS[form], body = LNB.body(form), dim = kind === 3, gold = al => 'rgba(255,216,130,' + al + ')';
      const seam = (m, dx) => { g.moveTo(50 + dx, 4); g.bezierCurveTo(50 + p * m + dx, 4, 50 + a * m + dx, q, 50 + a * m + dx, ys); g.bezierCurveTo(50 + a * m + dx, r, 50 + u * m + dx, v, 50 + b * m + dx, 118); };
      g.fillStyle = LNB.stops(g.createRadialGradient(50, 112, 3, 50, 84, 88), LNB.PAPER[kind]); g.fill(body);
      g.save(); g.clip(body);
      // it turns away at the sides
      g.fillStyle = LNB.stops(g.createLinearGradient(50 - a, 0, 50 + a, 0), [[0, 'rgba(58,0,16,.5)'], [.17, 'rgba(58,0,16,.12)'], [.36, 'rgba(58,0,16,0)'], [.62, 'rgba(58,0,16,0)'], [.82, 'rgba(58,0,16,.2)'], [1, 'rgba(58,0,16,.58)']]); g.fillRect(0, 0, 100, 134);
      // the seams between the sheets of paper
      g.lineWidth = 1.5; g.strokeStyle = 'rgba(110,8,20,.5)'; g.beginPath(); [-.56, .56, -.92, .92].forEach(m => seam(m, 0)); g.stroke();
      g.lineWidth = .8; g.strokeStyle = gold(dim ? .16 : .45); g.beginPath(); [-.56, .56].forEach(m => seam(m, -1.3)); g.stroke();
      if (mark) { g.translate(50, 55); LNB.mark(g, mark, kind === 1 ? 'rgba(186,24,36,.8)' : gold(dim ? .4 : .88), kind === 1 ? gold(.8) : 'rgba(176,24,34,.75)'); }
      g.restore();
      // light along the paper's edge
      g.strokeStyle = LNB.stops(g.createLinearGradient(0, 4, 0, 118), [[0, 'rgba(255,120,84,.4)'], [.55, 'rgba(255,160,96,.55)'], [1, 'rgba(255,240,186,.95)']]); g.globalAlpha = dim ? .35 : 1; g.lineWidth = 1.3; g.stroke(body); g.globalAlpha = 1;
      // the opening, its bamboo ring, and the flame on its wire
      g.fillStyle = dim ? '#ffc068' : '#ffeeb4'; g.beginPath(); g.ellipse(50, 118, b, 5, 0, 0, 6.2832); g.fill();
      g.strokeStyle = '#7c3212'; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = gold(dim ? .4 : .9); g.lineWidth = .9; g.beginPath(); g.ellipse(50, 117.4, b, 5, 0, .3, 2.84); g.stroke();
      g.strokeStyle = '#5a2410'; g.lineWidth = 1; g.beginPath(); g.moveTo(50 - b * .8, 120.6); g.lineTo(50, 126); g.lineTo(50 + b * .8, 120.6); g.stroke();
      g.fillStyle = '#3a160c'; g.beginPath(); g.ellipse(50, 126, 5.4, 2.2, 0, 0, 6.2832); g.fill();
      g.fillStyle = '#ffb63e'; g.beginPath(); g.moveTo(50, 126); g.bezierCurveTo(41, 120, 45, 111, 50, 102); g.bezierCurveTo(55, 111, 59, 120, 50, 126); g.fill();
      g.fillStyle = '#fffdf0'; g.beginPath(); g.moveTo(50, 125); g.bezierCurveTo(45, 120, 47, 114, 50, 108); g.bezierCurveTo(53, 114, 55, 120, 50, 125); g.fill();
    }],
    // a lantern farther off, with its glow in the same picture
    lamp: [200, 234, 100, 168, (g, kind, form) => { g.globalAlpha = kind === 3 ? .24 : .55; g.drawImage(LNB.halo(255, 138, 54), 0, 30, 200, 200); g.globalAlpha = 1; g.translate(50, 50); LNB.PICS.lantern[4](g, kind, form, 0); }],
    // the light inside, laid over the paper more or less as the flame flickers
    hot: [100, 134, 50, 118, (g, form) => { g.clip(LNB.body(form)); g.fillStyle = LNB.stops(g.createRadialGradient(50, 112, 2, 50, 100, 74), [[0, 'rgba(255,250,222,.95)'], [.3, 'rgba(255,224,140,.6)'], [.65, 'rgba(255,160,70,.24)'], [1, 'rgba(255,110,50,0)']]); g.fillRect(0, 0, 100, 134); }],
    // a blank slip of red paper on a thread
    slip: [24, 60, 12, 0, g => {
      g.strokeStyle = 'rgba(255,206,130,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(12, 0); g.lineTo(12, 22); g.stroke();
      g.fillStyle = LNB.stops(g.createLinearGradient(0, 21, 0, 58), [[0, '#ff7a4a'], [.4, '#d2302c'], [1, '#8a1424']]); g.beginPath(); g.moveTo(5, 22); g.lineTo(19, 22); g.lineTo(19, 58); g.lineTo(12, 53); g.lineTo(5, 58); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,208,112,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(7.4, 24.6); g.lineTo(16.6, 24.6); g.lineTo(16.6, 53); g.lineTo(12, 49.8); g.lineTo(7.4, 53); g.closePath(); g.stroke(); g.fillStyle = '#ffd877'; g.beginPath(); LNB.dot(g, 12, 22, 2.4); g.fill();
    }],
    // one petal (side: 0 its front, 1 its back, 2 its front in the shade), and an open flower and its middle (back: in the shade)
    petal: [48, 52, 24, 49, (g, kind, side) => { g.translate(24, 49); LNB.petal(g, kind, side === 1); if (side === 2) LNB.shade(g); }],
    bloom: [100, 100, 50, 50, (g, kind, back) => { g.translate(50, 50); for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * 1.2566); LNB.petal(g, kind, false); g.restore(); } LNB.stamens(g, kind); if (back) LNB.shade(g); }],
    middle: [44, 44, 22, 22, (g, kind, back) => { g.translate(22, 22); LNB.stamens(g, kind); if (back) LNB.shade(g); }],
    // half open, seen from the side, on its stalk
    half: [60, 66, 30, 62, (g, kind) => { [[-.82, .66, 1], [.82, .66, 1], [-.36, .84, 0], [.38, .84, 0], [0, .8, 0]].forEach(([r, s, bk]) => { g.save(); g.translate(30, 52); g.rotate(r); g.scale(s, s); LNB.petal(g, kind, bk); g.restore(); }); LNB.calyx(g, 30, 52); }],
    bud: [36, 44, 18, 40, (g, kind, back) => {
      const [rim, mid, deep] = LNB.BLOOM[kind];
      g.fillStyle = LNB.stops(g.createRadialGradient(13, 13, 1, 18, 19, 14), [[0, rim], [.45, mid], [1, deep]]); g.beginPath(); LNB.dot(g, 18, 19, 12); g.fill();
      g.strokeStyle = 'rgba(255,214,142,.8)'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(11, 9.6); g.quadraticCurveTo(24, 14, 21, 30); g.stroke();
      LNB.calyx(g, 18, 31); if (back) LNB.shade(g);
    }],
  },
  // The branch. Two limbs start in the top right corner: one goes left along the top (how far from the right edge, as part of
  // the width, and how far down in units), the other down the right side (units in from the right, part of the height).
  LIMBS: [
    { w: 12.5, p: [[-.03, -12], [.08, 15], [.17, 27], [.27, 20], [.37, 33], [.47, 27], [.57, 38], [.67, 33], [.76, 43]] },
    { w: 11.5, p: [[-10, -.02], [19, .07], [13, .16], [31, .25], [23, .34], [38, .43], [27, .52], [35, .6], [28, .68]] },
  ],
  // the twigs: what each grows from (0 and 1 are the limbs, 2 is the first twig), where on it, which way (degrees, 90 is
  // down), how long and how thick
  TWIGS: [
    [0, .22, 122, 44, 4.6], [0, .43, 108, 52, 4.6], [0, .62, 146, 40, 4], [0, .34, 212, 26, 3.4], [0, .8, 112, 30, 3],
    [1, .2, 158, 48, 4.6], [1, .42, 138, 58, 4.6], [1, .62, 168, 40, 4], [1, .8, 126, 38, 3.4], [1, .53, 52, 24, 3],
    [2, .52, 78, 22, 2.4], [3, .5, 146, 26, 2.6], [4, .55, 104, 20, 2.2], [7, .5, 196, 24, 2.6], [8, .46, 96, 26, 2.6], [8, .74, 176, 20, 2.2], [9, .55, 214, 20, 2.2],
  ],
  // the flowers: on what, where, how far to its side (less than 0: behind it), how big, color, 0 open 1 half open 2 bud, then
  // how flat an open one looks, or which way the others point (degrees)
  FLOWERS: [
    [0, .13, 7, 42, 1, 0, .92], [0, .2, -9, 34, 0, 0, .8], [0, .31, 4, 40, 0, 0, .96], [0, .4, -8, 32, 2, 0, .8], [0, .5, 6, 38, 1, 0, .9], [0, .57, -8, 30, 0, 0, .75], [0, .7, 3, 36, 0, 0, .94], [0, .79, -5, 26, 2, 1, -20], [0, .9, 2, 26, 1, 1, -70], [0, 1, 0, 17, 1, 2, -80],
    [1, .15, 8, 38, 0, 0, .94], [1, .24, -8, 34, 2, 0, .78], [1, .33, 5, 42, 1, 0, .95], [1, .45, -6, 34, 0, 0, .85], [1, .56, 4, 38, 0, 0, .95], [1, .68, -5, 32, 1, 0, .8], [1, .78, 4, 32, 2, 0, .9], [1, .9, 0, 26, 0, 1, 170], [1, 1, 0, 17, 0, 2, 175],
    [2, .6, 3, 30, 2, 0, .85], [2, 1, 0, 24, 0, 1, -140], [3, .42, -3, 34, 0, 0, .9], [3, .75, 3, 26, 1, 1, -110], [3, 1, 0, 16, 1, 2, 190], [4, .6, 2, 28, 1, 0, .82], [4, 1, 0, 15, 0, 2, -110], [5, 1, 0, 26, 0, 1, -30], [6, .5, 3, 26, 1, 1, 200], [6, 1, 0, 14, 0, 2, 200],
    [7, .45, -3, 34, 1, 0, .9], [7, .8, 3, 27, 0, 1, -100], [7, 1, 0, 15, 0, 2, -95], [8, .36, 3, 36, 0, 0, .94], [8, .7, -3, 28, 2, 0, .8], [8, 1, 0, 15, 1, 2, -130], [9, .5, 2, 30, 0, 0, .86], [9, 1, 0, 15, 2, 2, -90], [10, .5, 3, 27, 1, 1, -80], [10, 1, 0, 14, 1, 2, -145], [11, 1, 0, 24, 1, 0, .8],
    [12, 1, 0, 15, 0, 2, 170], [13, 1, 0, 15, 1, 2, -120], [14, 1, 0, 13, 0, 2, 190], [15, 1, 0, 15, 1, 2, -60], [16, 1, 0, 15, 0, 2, 185], [17, 1, 0, 13, 1, 2, -90], [18, 1, 0, 14, 0, 2, -50],
  ],
  // when a growing branch reaches s (0 to 1) of its length: fast at first, then slower
  when: (l, s) => l.t0 + l.dur * (1 - Math.sqrt(1 - Math.min(.999, s))),
  // every branch at this moment as points from its base to its tip, moved a little by the wind (0: hanging still)
  branches(t, w, h, U, wind) {
    const lines = LNB.LIMBS.map((l, i) => ({ w: l.w, t0: i * 90, dur: 1450, P: l.p.map(([a, b], j) => {
      const s = j / 8, m = Math.pow(s, 1.7) * U * wind;
      return i ? [w - a * U + 6 * m * Math.sin(t / 1900 + 1 - s), b * h + 1.2 * m * Math.sin(t / 2500)] : [w - a * w + 1.5 * m * Math.sin(t / 2300), b * U + 7 * m * Math.sin(t / 1700 - s)];
    }) }));
    LNB.TWIGS.forEach(([b, s, deg, len, wd], i) => {
      const l = lines[b], [x, y] = LNB.at(l, s), a = deg * .01745 + .04 * wind * Math.sin(t / 1500 + i * 1.7), L = len * U, z = i % 2 ? 1 : -1, ca = Math.cos(a), sa = Math.sin(a);
      lines.push({ w: wd, t0: LNB.when(l, s) - 40, dur: 300 + len * 9, P: [[0, 0], [.24, .07 * z], [.5, -.03 * z], [.76, .05 * z], [1, -.02 * z]].map(([u, v]) => [x + (ca * u - sa * v) * L, y + (sa * u + ca * v) * L]) });
    });
    return lines;
  },
  // the point s of the way along a branch, on a smooth line through its points
  at(l, s) {
    const n = l.P.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(s * n))), f = s * n - i, p = l.P[i], q = l.P[i + 1], a = l.P[i - 1] || p, b = l.P[i + 2] || q;
    return [0, 1].map(d => .5 * (2 * p[d] + (q[d] - a[d]) * f + (2 * a[d] - 5 * p[d] + 4 * q[d] - b[d]) * f * f + (3 * p[d] - a[d] - 3 * q[d] + b[d]) * f * f * f));
  },
  // that point, and the way across the branch there
  across(l, s) { const [x, y] = LNB.at(l, s), [x2, y2] = LNB.at(l, Math.min(1, s + .02)), [x1, y1] = LNB.at(l, Math.max(0, s - .02)), d = Math.hypot(x2 - x1, y2 - y1) || 1; return [x, y, (y1 - y2) / d, (x2 - x1) / d]; },
};


export const FX = {
  // Dragon Dance: a pearl of light races in and round the card with a festival dragon after it, and the two never stop.
  // The body is a row of small pictures (rings of scales) following the head's own path; each ring is turned so the back
  // stays up, and seen from above on the way up and down. The head is worked out from points in three directions, so it
  // turns the same way.
  'ln-dragon': {
    intro: 2600, still: 5200,
    make: R => ({ em: Array.from({ length: 54 }, (_, id) => ({ id, off: R(), per: 2100 + R() * 1900, b: R(), vx: R() - .5, vy: R(), s: .6 + R() * .8 })) }),
    draw(c, st, t, w, h) {
      let g = st.g;
      if (!g || g.w !== w || g.h !== h) g = st.g = LNA.track(w, h);
      const U = g.U, R0 = 18 * U, lap = g.two / 2, LAP = 25000, STILL = 5200;
      const T = t / 1000, inn = fxClamp(t / 400), run = tt => { const e = 1 - Math.pow(1 - fxClamp(tt / 2600), 2.4); return (g.sTop - lap * STILL / LAP) * e + lap * tt / LAP; };
      const s = run(t), D = c.getTransform().a || 1, K = Math.max(6, Math.min(56, Math.round(R0 * D * .7) * 2));
      const dir = (q, d) => { q = Math.max(d, q); const a = LNA.where(g, q - d), b = LNA.where(g, q + d); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
      const roll = a => { const q = Math.cos(a); return q * (1.5 - .5 * q * q); };   // 1: its back is up, 0: seen from above, -1: its back is down (so it gets flipped)
      // the body, from the tail up to the neck, over a warm light
      const N = 66, body = [];
      for (let i = 0, d = 0; i < N; i++) { const q = i / (N - 1), r = (.8 + .2 * LNA.smooth(q / .14)) * (1 - .84 * Math.pow(fxClamp((q - .3) / .7), 1.4)), l = .5 + .5 * r; body.push([s - d * U, r, l]); d += 14.4 * l; }
      // a bank of clouds along the bottom, some behind the dragon and some in front, drifting slowly
      const CK = Math.max(.5, Math.round(U * D * 10) / 10) * 1.3, up = 118 * U * (1 - fxEase((t - 100) / 1500)), cloud = ([x, y, z, v, n, al]) => { const q = ((x + t * v) % 1.7 + 1.7) % 1.7 - .35, W = 160 * U * z; c.globalAlpha = al; c.drawImage(LNA.cloud(CK, n), q * w - W / 2, h - (y + 42 * z) * U + up * z, W, 84 * U * z); };
      [[.42, 46, .85, 9e-6, 1, .5], [1, 56, 1, 9e-6, 0, .55], [1.58, 42, .75, 9e-6, 1, .5]].forEach(cloud);
      [0, 13, 28, 44].forEach((i, n) => { const [x, y] = LNA.where(g, body[i][0] + (n ? 0 : 40 * U)), r = [128, 100, 90, 76][n] * U; c.globalAlpha = [.34, .24, .2, .16][n] * inn; c.drawImage(fxBlob([206, 44, 26], 128), x - r, y - r, 2 * r, 2 * r); });
      // the pearl's place, a little ahead and never quite still
      const lead = tt => (126 + 9 * Math.sin(tt / 830) + 12 * Math.sin(tt / 2170) + 80 * Math.pow(1 - fxClamp(tt / 2600), 2)) * U, ball = tt => { const q = LNA.where(g, run(tt) + lead(tt)); return [q[0] + 4 * U * Math.sin(tt / 610), q[1] + 6 * U * Math.sin(tt / 470)]; }, [px, py] = ball(t);
      // sparks off the pearl and off the dragon's back, up and away (behind it, so none cross its face)
      const sp = [[], []];
      st.em.forEach(e => {
        const q = t / e.per + e.off, f = q - Math.floor(q), tb = t - f * e.per;
        if (tb < 0) return;
        const own = e.id % 3 === 0, [bx, by] = own ? ball(tb) : LNA.where(g, run(tb) - e.b * 560 * U);
        sp[own ? 0 : 1].push(bx + (e.vx * (own ? 34 : 96) * f) * U, by - (own ? 6 : 26 + 52 * e.vy) * f * U + (own ? 16 * e.vx * U : 0), (own ? 2.7 : 2.4) * U * e.s * Math.sin(3.1416 * Math.pow(f, .6)) + .25);
      });
      sp.forEach((l, i) => [[2.6, .2], [1, .95]].forEach(([k, al], n) => { c.beginPath(); for (let j = 0; j < l.length; j += 3) LNA.dot(c, l[j], l[j + 1], l[j + 2] * k); c.globalAlpha = al; c.fillStyle = n ? (i ? '#ffc863' : '#fff3c9') : '#ff7a2e'; c.fill(); }));
      c.globalAlpha = 1;
      {
        const q = body[N - 1][0], [x, y] = LNA.where(g, q), a = dir(q, 9 * U), sf = roll(dir(q, 14 * U));
        c.save(); c.translate(x, y); c.rotate(a); c.scale(U, U); c.lineJoin = 'round';
        [[1, '#5a0a12'], [.9, '#d3262f'], [.55, '#ff9a3d']].forEach(([m, col]) => { c.beginPath(); for (let i = 0; i < 5; i++) { const e = (i - 2) / 2, l = (46 - 14 * Math.abs(e - .3 * sf)) * m, ty = (e * 21 - 5 * sf) * m + 4 * Math.sin(T * 3.4 + i); LNA.flame(c, [6, e * 2.5 - 3.4 * m], [6, e * 2.5 + 3.4 * m], [6 - l, ty], (e < 0 ? .3 : -.3) + .08 * Math.sin(T * 3.4 + i)); } c.fillStyle = col; c.fill(); });
        c.restore();
      }
      for (let i = N - 1; i >= 0; i--) {
        const [q, r, l] = body[i], [x, y] = LNA.where(g, q);
        if (x < -60 * U || y < -60 * U || x > w + 60 * U || y > h + 60 * U) continue;
        const a = dir(q, 6 * U), sf = roll(dir(q, 14 * U)), j = Math.round(Math.asin(Math.min(1, Math.abs(sf))) / (Math.PI / 2) * 24), pic = LNA.ring(K, j, i % 2), z = R0 / K;
        c.save(); c.translate(x, y); c.rotate(a); c.scale(z * l, z * r * (sf < 0 ? -1 : 1)); c.drawImage(pic, -1.95 * K, -2.5 * K); c.restore();
      }
      [[.55, 12, 1.2, -16e-6, 0, .95], [1.14, 4, 1, -16e-6, 1, .95], [1.66, 14, 1.3, -16e-6, 1, .95]].forEach(cloud); c.globalAlpha = 1;
      // the head, looking where the pearl goes
      const [hx, hy] = LNA.where(g, s), p1 = LNA.where(g, Math.max(0, s - 6 * U)), p2 = LNA.where(g, s + 52 * U), ha = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) + .05 * Math.sin(t / 640), k = 21.5 * U;
      c.save(); c.translate(hx, hy); c.rotate(ha); c.scale(k, k); LNA.head(c, roll(ha), T, .3 + .3 * LNA.smooth((140 - lead(t) / U) / 34) + .04 * Math.sin(t / 420)); c.restore();
      LNA.pearl(c, px, py, 12.5 * U, dir(s + lead(t), 8 * U), T, inn);
      // thinner behind the text
      const thin = .62 * fxClamp((h - 220) / 120);
      if (thin) { c.globalCompositeOperation = 'destination-out'; c.globalAlpha = thin; c.drawImage(LNA.veil(), -w * .22, h * .13, w * 1.12, h * .81); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Firecrackers: a string of them drops in on each side and goes off from the bottom up. Every bunch that pops leaves a
  // soft spark, a puff of smoke and scraps of red paper that flutter down onto a growing heap. A new pair drops in every
  // 9 seconds. There's one spark a second on each side, half a second apart, so nothing blinks fast.
  'ln-crackers': {
    intro: 2400, still: 11100,
    make: R => ({
      seed: 1 + Math.floor(R() * 900),
      heap: Array.from({ length: 120 }, (_, i) => ({ side: i % 2, q: R(), y: R(), a: R() * 6.28, f: (R() < .5 ? -1 : 1) * (.4 + R() * .6), s: .8 + R() * .6, at: R(), c: R() < .1 ? 2 : R() < .6 ? 0 : 1 })).sort((a, b) => b.y - a.y),
      fall: Array.from({ length: 16 }, (_, id) => ({ id, off: R(), per: 8000 + R() * 5000, p: R() * 6.28, v: R() < .5 ? -1 : 1, s: .8 + R() * .5 })),
    }),
    draw(c, st, t, w, h) {
      const U = Math.max(.32, Math.min(1.15, Math.pow(Math.min(w, h) / 400, .62))), small = h < 220, D = c.getTransform().a || 1, K = Math.max(.6, Math.round(U * D * (small ? 21 : 13)) / 10), CY = 9000, H = LNA.hash;
      const Z = small ? .72 : 1, Y0 = 74 * U * Z, n = small ? 5 : Math.max(5, Math.round((h * .6 - Y0) / (20 * U))), gap = small ? (h * .84 - Y0) / 5 : 20 * U, sec = Math.ceil(n / 5.7), X = side => (side ? w : 0) + (side ? -1 : 1) * (small ? w * .15 : 31 * U);
      // a bunch goes off every 1000 / sec ms, and one of them each second with a spark; the right side is half a second behind
      const begin = (side, k) => k * CY + side * 500, when = (side, k, j) => { const i = n - 1 - j; return begin(side, k) + 950 + i * 1000 / sec + (i % sec ? (H(j + side * 40, k + st.seed) - .5) * 400 / sec : 0); };
      const sway = (side, y) => Math.pow(Math.max(0, y) / h, 1.3) * 13 * U * Math.sin(t / 1250 + side * 2.2);
      const bits = [[], [], []], dots = [], rays = [];
      c.lineCap = 'round';
      [0, 1].forEach(side => {
        const inn = side ? -1 : 1, k1 = Math.floor((t - side * 500) / CY);
        for (let k = Math.max(0, k1 - 1); k <= k1; k++) for (let j = 0; j < n; j++) {
          const a = t - when(side, k, j), y0 = Y0 + (j + .9) * gap, x0 = X(side) + sway(side, y0), last = j === 0 ? 1.6 : 1, id = j * 13 + side * 250;
          if (a < 0 || a > 7600) continue;
          if (a < 2300) for (let i = 0; i < 2; i++) { const q = a / 2300, u = H(id + i, k + 5), v = H(id + i, k + 6), r = (9 + (20 + 16 * v) * fxEase(q)) * U * last; c.globalAlpha = .17 * Math.pow(1 - q, 1.2) * Math.min(1, a / 130); c.drawImage(fxBlob([206, 172, 160], 64), x0 + (inn * 14 + (u - .5) * 74) * U * fxEase(q) - r, y0 + (8 - (24 + 30 * v) * q + (i ? 14 : 0) * (1 - q)) * U - r, 2 * r, 2 * r); }
          if (a < 560 && (n - 1 - j) % sec === 0) rays.push([x0, y0, a / 560, id + k * 7, last]);
          for (let i = 0; i < (j ? 8 : 18); i++) {
            const r = z => H(id + i, k * 9 + z + st.seed), life = 4600 + 2800 * r(1);
            if (a < 480 && i < 6) { const q = a / 480, d = (12 + 34 * r(2)) * U * last * fxEase(q), e = r(3) * 6.28; dots.push(x0 + Math.cos(e) * d, y0 + Math.sin(e) * d + 16 * U * q * q, 2.1 * U * (1 - q)); }
            if (a > life) continue;
            const e = -2.9 + 2.6 * r(4), d = (20 + 96 * r(5) * r(12)) * U * last * (1 - Math.exp(-a / 210)), vt = (58 + 46 * r(6)) * U / 1000, fy = h - (2 + 9 * r(7)) * U, y = Math.min(fy, y0 + Math.sin(e) * d * .9 + vt * (a - 420 * (1 - Math.exp(-a / 420)))), down = y >= fy, tip = Math.cos(a / 230 + r(8) * 6);
            bits[r(9) < .12 ? 2 : tip > 0 ? 0 : 1].push(x0 + (Math.cos(e) * .8 + inn * .45) * d + (down ? 0 : Math.sin(a / 560 + r(8) * 6) * 9 * U), y, r(10) * 6.28 + (down ? 0 : a / 700 * (r(8) - .5) * 2.4), (3.3 + 2.4 * r(11)) * U * fxClamp((life - a) / 700) * Math.min(1, a / 60), down ? .5 : tip);
          }
        }
        // the string: what's left of it hangs there, bounces when it drops in and jumps a little with each pop
        const q = (t - begin(side, k1)) / 1000;
        if (k1 < 0 || q > 8) return;
        let left = n; while (left > 0 && t >= when(side, k1, left - 1)) left--;
        const last = left < n ? t - when(side, k1, left) : 1e6, drop = q < .6 ? -(Y0 + n * gap + 40 * U) * (1 - q * q / .36) : 13 * U * Math.exp(-4.6 * (q - .6)) * Math.sin(15 * (q - .6)), dy = drop - 4 * U * Math.exp(-last / 130) * Math.cos(last / 60) - (q > 7 ? 130 * U * Math.pow(q - 7, 2) : 0), x = X(side), z = 1.1 * gap / 20 / K * (small ? .92 : 1);
        c.globalAlpha = 1;
        for (let j = left - 1; j >= 0; j--) { const y = Y0 + j * gap + dy; c.save(); c.translate(x + sway(side, y), y); c.rotate((sway(side, y) - sway(side, y + 30 * U)) / (30 * U) + .06 * Math.sin(j * 2.4 + t / 900) + .1 * Math.exp(-last / 200) * Math.sin(last / 45 + j)); c.scale(z, z); c.drawImage(LNA.bunch(K, j % 2), -32 * K, -6 * K); c.restore(); }
        c.drawImage(LNA.hanger(K), x - 32 * U * Z, Y0 - 79 * U * Z + dy, 64 * U * Z, 84 * U * Z);
        // the burning end
        if (q > .7 && left > 0) { const y = Y0 + left * gap + 13 * U + dy, r = (17 + 2.5 * Math.sin(t / 260)) * U; c.globalAlpha = .8 * fxClamp((q - .7) * 4); c.drawImage(fxBlob([255, 160, 62], 64), x + sway(side, y) - r, y - r, 2 * r, 2 * r); }
      });
      // the heap: a mound in each corner that grows for a while, with loose paper all over it
      const grow = 1 - Math.pow(1 - fxClamp((t - 2200) / 15000), 2.5), wd = Math.min(w * .44, 185 * U), top = d => 34 * U * grow * Math.pow(fxClamp(1 - d / wd), 1.7) * (1 + .16 * Math.sin(d / U / 7) + .1 * Math.sin(d / U / 3.1));
      if (grow > 0) { c.beginPath(); [0, 1].forEach(side => { const X1 = d => (side ? w - d : d); c.moveTo(X1(-2), h + 2); for (let i = 0; i <= 14; i++) { const d = wd * i / 14; c.lineTo(X1(d), h - top(d)); } c.lineTo(X1(wd), h + 2); c.closePath(); }); c.globalAlpha = 1; c.fillStyle = '#6d0f19'; c.fill(); }
      st.heap.forEach(p => { const d = p.q * p.q * wd * 1.12, a = fxClamp((grow - .03 - p.at * .6) * 14); if (a > 0) bits[p.c].push(p.side ? w - d : d, h - top(d) * (.1 + .98 * p.y) - 1.5 * U, p.a, 4.8 * U * p.s * a, p.f); });
      // paper that keeps drifting down
      st.fall.forEach(s => { const q = (t - 1800) / s.per + s.off, k = Math.floor(q), f = q - k; if (t < 1800 || k < 1) return; const u = H(s.id, k + st.seed), e = Math.cos(t / 330 * s.v + s.p); bits[s.id % 7 === 0 ? 2 : e > 0 ? 0 : 1].push((u < .5 ? u * .62 : 1 - (1 - u) * .62) * w + Math.sin(t / 900 + s.p) * 12 * U, (f * 1.08 - .04) * h, s.p + t / 900 * s.v, 4.4 * U * s.s, e); });
      ['#a01622', '#e2323b', '#f2c14e'].forEach((col, n) => { const l = bits[[1, 0, 2][n]]; c.beginPath(); for (let j = 0; j < l.length; j += 5) LNA.scrap(c, l[j], l[j + 1], l[j + 2], l[j + 3], l[j + 4]); c.globalAlpha = 1; c.fillStyle = col; c.fill(); });
      // the pops
      c.beginPath(); for (let i = 0; i < dots.length; i += 3) LNA.dot(c, dots[i], dots[i + 1], dots[i + 2]); c.globalAlpha = .95; c.fillStyle = '#ffb648'; c.fill();
      rays.forEach(([x, y, q, sd, z]) => {
        const r = 46 * U * z * (.7 + .5 * q), e = fxEase(q), al = Math.pow(1 - q, 1.3) * Math.min(1, q * 7);
        c.globalAlpha = .55 * al; c.drawImage(fxBlob([255, 178, 84], 64), x - r, y - r, 2 * r, 2 * r);
        [[0, '#ffc25c', 1.6], [1, '#fff3cf', 1.3]].forEach(([o, col, lw]) => { c.beginPath(); for (let i = o; i < 18; i += 2) { const a = i * .349 + sd, l = (o ? 15 + 12 * H(i, sd) : 24 + 22 * H(i, sd)) * U * z; c.moveTo(x + Math.cos(a) * l * e * .55, y + Math.sin(a) * l * e * .55); c.lineTo(x + Math.cos(a) * l * (.3 + .7 * e), y + Math.sin(a) * l * (.3 + .7 * e)); } c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = lw * U * z; c.stroke(); });
      });
      const thin = .52 * fxClamp((h - 220) / 120);
      if (thin) { c.globalCompositeOperation = 'destination-out'; c.globalAlpha = thin; c.drawImage(LNA.veil(), -w * .2, h * .17, w * 1.1, h * .76); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineCap = 'butt';
    },
  },
  // Sky Lanterns: the town's light comes up behind the hills and paper lanterns lift off one after another. They keep
  // rising: a long trail of far ones like sparks, and big ones close by at the sides, each with its flame going softly.
  'ln-sky': {
    intro: 2600, still: 12600,
    make: R => ({
      near: Array.from({ length: 6 }, (_, i) => ({ id: i, d: .03 + i / 6 + R() * .03, s: 80 + R() * 24, p: R() * 6.28, f: .85 + R() * .3 })),
      mid: Array.from({ length: 9 }, (_, i) => ({ id: i + 20, d: .06 + i / 9 + R() * .05, s: 30 + R() * 14, p: R() * 6.28, f: .9 + R() * .5, v: 27 + R() * 5 })),
      small: Array.from({ length: 24 }, (_, i) => ({ id: i + 40, d: .02 + i / 24 + R() * .03, s: 10 + R() * 8, p: R() * 6.28, f: 1 + R() * .5, v: 36 + R() * 8 })),
      far: Array.from({ length: 120 }, (_, i) => ({ d: i / 120 + R() * .008, s: .55 + R() * .6, p: R() * 6.28, v: 52 + R() * 8, o: (R() + R() + R()) / 1.5 - 1 })),
      stars: Array.from({ length: 26 }, () => ({ x: R(), y: Math.pow(R(), 1.4) * .6, s: .5 + R() * .7 })),
    }),
    draw(c, st, t, w, h) {
      LNB.D = c.getTransform().a || 1;
      // how far up something is (0 to 1, then it starts over from the bottom): a quick rise at first, then v seconds each way
      const U = LNB.unit(w, h), k = LNB.smooth(t / 900), up = (v, d) => t / 1000 / v + .8 * (1 - (1 + t / 850) * Math.exp(-t / 850)) - d;
      const flame = s => .5 + .3 * Math.sin(t / 640 * s.f + s.p) + .2 * Math.sin(t / 1130 * s.f + s.p * 2.3), tilt = s => Math.sin(t / 2700 * s.f + s.p + 1.2) * .075, halo = LNB.halo(255, 138, 54);
      // 1 along the top, the right side and the bottom, 0 over the profile's text (on the left and in the middle)
      const clear = (x, y) => fxClamp(1 - (Math.min(1 - x / w, y / h * .8, (1 - y / h) * 1.1) - .11) / .16);
      c.globalAlpha = k; c.drawImage(LNB.night(), 0, 0, w, h);
      c.globalAlpha = .55 * k; c.drawImage(halo, w * .62 - w * .8, h - h * .22, w * 1.6, h * .44);
      c.fillStyle = '#dfe4ff';
      for (let j = 0; j < 2; j++) { c.globalAlpha = k * (.5 + .2 * Math.sin(t / 1500 + j * 2)); c.beginPath(); st.stars.forEach((s, i) => { if (i % 2 === j) c.rect(s.x * w, s.y * h, s.s * 1.2, s.s * 1.2); }); c.fill(); }
      // where the wind takes the far ones: up past the text, then over it to the left, getting small
      const trail = q => w * (.58 + .27 * Math.sin(q * 2.9) - .46 * Math.pow(q, 2.4)), wide = q => w * (.24 - .15 * q), lots = Array.from({ length: 8 }, () => []);
      st.far.forEach(s => { let q = up(s.v, s.d); if (q < 0) return; q %= 1; const x = trail(q) + s.o * wide(q) + Math.sin(t / 2600 + s.p) * 4 * U, y = h * (.985 - .96 * Math.pow(q, .86)); lots[Math.round(7 * clear(x, y))].push(x, y, Math.max(.35, s.s * U * (1.5 - .8 * q)) * Math.min(1, q * 14, (1 - q) * 7)); });
      lots.forEach((L, j) => { if (!L.length) return; c.fillStyle = 'rgb(' + [232 + j * 3, 104 + j * 12, 42 + j * 9] + ')'; c.globalAlpha = k * (.42 + .075 * j); c.beginPath(); for (let i = 0; i < L.length; i += 3) LNB.dot(c, L[i], L[i + 1], L[i + 2]); c.fill(); });
      // a lantern some way off: the dim one, and the bright one over it (b: how much of it, less where there's text)
      const lamp = (kind, form, size, x, y, H, rot, al, b) => {
        const z = H / 118;
        if (b < .985) { c.globalAlpha = al; LNB.put(c, 'lamp', [3, form], size, x, y, rot, z, z); }
        if (b > .02) { c.globalAlpha = al * b; LNB.put(c, 'lamp', [kind, form], size, x, y, rot, z, z); }
      };
      st.small.forEach(s => {
        let q = up(s.v, s.d); if (q < 0) return;
        const n = Math.floor(q); q -= n;
        const H = s.s * U * (1.2 - .45 * q), x = trail(q * .92) + (LNB.hash(s.id, n) * 2 - 1) * w * (.34 - .1 * q) + Math.sin(t / 2300 * s.f + s.p) * H * .3, y = h * (1.02 - 1.06 * q) + H;
        lamp(s.id % 3 ? 0 : 1, s.id % 2, s.s * U / 118, x, y, H, tilt(s), k * Math.min(1, (1 - q) * 8), (.3 + .7 * clear(x, y - H / 2)) * (.78 + .2 * flame(s)));
      });
      // the hills, and a pagoda and some roofs in front of the light
      const rise = (x, i) => U * k * (i ? 12 + 5 * Math.sin(x * 5.1 + 3.4) + 2 * Math.sin(x * 11.3 + 6.8) : 25 + 8 * Math.sin(x * 5.1 + .6) + 3 * Math.sin(x * 11.3 + 1.2));
      const hill = i => { c.beginPath(); c.moveTo(0, h + 2); for (let j = 0; j <= 24; j++) c.lineTo(j / 24 * w, h - rise(j / 24, i)); c.lineTo(w, h + 2); c.closePath(); };
      hill(0); c.fillStyle = '#4a1520'; c.globalAlpha = .75 * k; c.fill();
      hill(1);
      const town = LNB.TOWN.map(([u, r, n]) => [u * w, h - rise(u, 1) + 2 * U, r * U * k, n, r]);
      town.forEach(([x, y, r, n]) => {
        for (let i = 0; i < n; i++) { const q = r * (1 - i * .2), z = y - i * r * .62; c.rect(x - q * .5, z - r * .42, q, r * .46); LNB.roof(c, x, z - r * .36, q, r * .3); }
        c.rect(x - r * .03, y - n * r * .62 - r * .4, r * .06, r * .5);
      });
      c.fillStyle = '#12060a'; c.globalAlpha = .94 * k; c.fill();
      c.fillStyle = '#ffb84e'; c.globalAlpha = k * (.75 + .1 * Math.sin(t / 1700)); c.beginPath();
      town.forEach(([x, y, r, n, big]) => { for (let i = 0; i < n; i++) (big > 11 ? [-.2, .2] : [0]).forEach(d => c.rect(x + d * r - r * .07, y - i * r * .62 - r * .27, r * .14, r * .17)); }); c.fill();
      st.mid.forEach(s => {
        let q = up(s.v, s.d); if (q < 0) return;
        const n = Math.floor(q); q -= n;
        const e = LNB.hash(s.id, n), form = s.id % 3, H = s.s * U * (1.08 - .2 * q), z = H / 118, x = w * (form === 0 ? .05 + .28 * e : form === 1 ? .6 + .3 * e : .38 + .5 * e) - U * 20 * q + Math.sin(t / 2500 * s.f + s.p) * H * .22, y = h + H * 1.1 - q * (h + H * 2.4);
        const b = clear(x, y - H / 2);
        lamp(s.id % 5 === 1 ? 1 : s.id % 2 ? 0 : 2, form, s.s * U / 118, x, y, H, tilt(s), k, b);
        c.globalAlpha = k * (.06 + .5 * flame(s)) * (.2 + .8 * b); LNB.put(c, 'hot', [form], s.s * U / 118, x, y, tilt(s), z, z);
      });
      // the ones close enough to see well
      st.near.forEach(s => {
        let q = up(24, s.d); if (q < 0) return;
        const n = Math.floor(q); q -= n;
        const e = LNB.hash(s.id, n + 7), left = s.id % 2, H = s.s * U * (left ? .84 : 1), z = H / 118, mark = 1 + (s.id + n) % 4, form = mark % 3, f = flame(s), rot = tilt(s);
        const x = (left ? U * (-10 + 16 * e) : w - U * (30 + 26 * e)) + Math.sin(t / 2700 * s.f + s.p) * H * .1, y = h + H * 1.1 - q * (h + H * 2.7), b = clear(x, y - H / 2);
        const paper = (name, args, al) => { c.globalAlpha = k * al; LNB.put(c, name, args, z, x, y, rot, z, z); };
        c.globalAlpha = k * Math.min(1, q * 16) * (.44 + .2 * f) * (.3 + .7 * b); c.drawImage(halo, x - H * 1.5, y - H * 1.85, H * 3, H * 3);
        c.globalAlpha = k * (.5 + .5 * b); LNB.put(c, 'slip', [], z * .72, x - Math.sin(rot) * H * .07, y + H * .06, -rot * 1.6 + .12 * Math.sin(t / 1050 * s.f + s.p), z * .72, z * .72);
        if (b < .985) paper('lantern', [3, form, mark], 1);
        if (b > .02) paper('lantern', [left ? 2 : s.id === 2 ? 1 : 0, form, mark], b);
        paper('hot', [form], (.12 + .56 * f) * (.15 + .85 * b));
      });
      c.globalAlpha = 1;
    },
  },
  // Plum Blossoms: a dark branch grows out of the top right corner, along the top and down the side, and its buds open one
  // after another. Then it sways a little while single petals come loose and drift down to the left.
  'ln-blossom': {
    intro: 2700, still: 10400,
    make: R => ({
      F: LNB.FLOWERS.map(([b, s, off, size, col, view, last]) => ({ b, s, off, size, col, view, back: off < 0 ? 1 : 0, dir: view ? last * .01745 : R() * 6.28, flat: last, tip: R() * 3.14, wait: R() * 420, p: R() * 6.28 })),
      fall: Array.from({ length: 20 }, (_, id) => ({ id, off: R(), per: 10500 + R() * 5500, p: R() * 6.28, v: .75 + R() * .5, s: 12 + R() * 5 })),
      size: '', rest: [],
    }),
    draw(c, st, t, w, h) {
      LNB.D = c.getTransform().a || 1;
      const U = LNB.unit(w, h), wind = .8 + .2 * Math.sin(t / 5200), lines = LNB.branches(t, w, h, U, wind), G = Math.min(w, h);
      const spot = (f, L) => { const [x, y, nx, ny] = LNB.across(L[f.b], Math.min(.999, f.s)); return [x + nx * f.off * U, y + ny * f.off * U]; };
      // (where each flower hangs without wind, for the petals that have left it)
      if (st.size !== w + 'x' + h) { st.size = w + 'x' + h; const L = LNB.branches(0, w, h, U, 0); st.rest = st.F.map(f => spot(f, L)); }
      c.globalAlpha = .62 * LNB.smooth(t / 1400); c.drawImage(LNB.halo(150, 18, 52), w - G * 1.05, -G * 1.02, G * 2.1, G * 2.1);
      const spots = st.F.map((f, i) => { const born = LNB.when(lines[f.b], f.s) + 120, [x, y] = spot(f, lines); return { f, i, x, y, bud: LNB.pop((t - born) / 340), open: f.view === 2 ? 0 : fxClamp((t - born - 260 - f.wait) / 640) }; });
      const flower = ({ f, x, y, bud, open }) => {
        if (!bud) return;
        const rock = .05 * wind * Math.sin(t / 1300 + f.p), z = f.size * U, turn = f.dir + rock;
        c.globalAlpha = 1;
        if (f.view === 2) { LNB.put(c, 'bud', [f.col, f.back], z / 24, x, y, turn, z / 24 * bud, z / 24 * bud); return; }
        if (f.view === 1) {   // it fills out from a bud
          const q = z / 60, e = q * (.5 + .5 * LNB.pop(open));
          if (open < .3) LNB.put(c, 'bud', [f.col, f.back], q * .8, x, y, turn, q * bud * .8, q * bud * .8);
          if (open > 0) { c.globalAlpha = Math.min(1, open * 5); LNB.put(c, 'half', [f.col], q, x, y, turn, e * (.6 + .4 * open), e); }
          return;
        }
        if (open < .86) { const q = z / 58 * bud * (1 - open); LNB.put(c, 'bud', [f.col, f.back], z / 58, x, y, f.tip - 1.57, q, q, 18, 22); }
        if (!open) return;
        // (flat: seen a bit from one side)
        c.save(); c.translate(x, y); c.rotate(f.tip); c.scale(z / 100, z / 100 * f.flat); c.rotate(turn - f.tip);
        if (open === 1) LNB.put(c, 'bloom', [f.col, f.back], z / 100, 0, 0, 0, 1, 1);
        else {   // its petals turn outward one by one
          for (let i = 0; i < 5; i++) { const e = LNB.pop(open * 1.25 - i * .05), q = (.25 + .75 * e) * Math.min(1, open * 7); if (e > 0) LNB.put(c, 'petal', [f.col, f.back * 2], z / 100, 0, 0, i * 1.2566 - (1 - e) * .7, q * (.5 + .5 * e), q); }
          if (open > .45) { const q = LNB.pop((open - .45) / .55); LNB.put(c, 'middle', [f.col, f.back], z / 100, 0, 0, 0, q, q); }
        }
        c.restore();
      };
      spots.forEach(s => { if (s.f.back) flower(s); });
      // the wood: every branch in one go, then its lit side, then a thin gold edge
      const wood = lines.map(l => {
        const q = fxClamp((t - l.t0) / l.dur), g = 1.3 * q * (2 - q), top = Math.min(.9999, g), n = l.P.length * 3, out = [];
        if (g > 0) for (let i = 0; i <= n && (!i || (i - 1) / n < top); i++) {
          const s = Math.min(top, i / n), [x, y, nx, ny] = LNB.across(l, s), knot = 1 + .3 * Math.pow(Math.max(0, Math.cos(s * (l.P.length - 1) * 6.2832)), 6);
          const hw = l.w * U * .5 * (1 - .8 * Math.pow(s, .9)) * LNB.smooth((g - s) / .3) * knot;
          out.push([x, y, nx * hw, ny * hw]);
        }
        return out;
      });
      const line = (L, a) => L.forEach(([x, y, nx, ny], i) => { c[i ? 'lineTo' : 'moveTo'](x + nx * a, y + ny * a); });
      const band = (a, b) => { c.beginPath(); wood.forEach(L => { if (!L.length) return; line(L, a); for (let i = L.length - 1; i >= 0; i--) c.lineTo(L[i][0] + L[i][2] * b, L[i][1] + L[i][3] * b); c.closePath(); }); };
      c.globalAlpha = 1; c.lineJoin = 'round'; c.fillStyle = '#2c1417'; band(-1, 1); c.fill(); c.strokeStyle = '#12070a'; c.lineWidth = .8 * U; c.stroke();
      c.fillStyle = '#6b3530'; band(.25, .95); c.fill();
      c.strokeStyle = '#e9b765'; c.globalAlpha = .8; c.lineWidth = Math.max(.6, .8 * U); c.beginPath(); wood.forEach(L => line(L, 1)); c.stroke();
      spots.forEach(s => { if (!s.f.back) flower(s); });
      // petals that come loose from an open flower, and lie at the bottom for a moment
      const open = spots.filter(s => s.f.view === 0);
      st.fall.forEach(p => {
        const q = (t - 2300) / p.per + p.off, n = Math.floor(q), f = q - n;
        if (t < 2300 || n < 1) return;
        const from = open[Math.floor(LNB.hash(p.id, n) * open.length)], a = f * p.per / 1000, held = 1 - LNB.smooth(a / 1.2), [rx, ry] = st.rest[from.i], x0 = rx + (from.x - rx) * held, y0 = ry + (from.y - ry) * held;
        const go = fxClamp(f / .8), F = (go - .09 * (1 - Math.exp(-go / .09))) / .91, down = LNB.smooth((go - .9) / .1), swing = Math.min(1, a / 1.5) * (1 - down), land = h - U * (3 + 5 * LNB.hash(p.id + 9, n));
        const x = x0 - w * (.12 + .5 * LNB.hash(p.id + 3, n)) * F + U * 15 * swing * Math.sin(a * 1.9 * p.v + p.p), y = y0 + (land - y0) * F + U * 4 * swing * Math.cos(a * 3.8 * p.v + 2 * p.p);
        // it turns over as it falls and settles on one side, and is a bit see-through where the text is
        const last = .72 * p.per / 1000 * 1.5 * p.v + p.p, flip = Math.cos(Math.min(a * 1.5 * p.v + p.p, last) + (Math.round(last / Math.PI) * Math.PI - last) * down), z = p.s * U / 46, over = fxClamp((Math.min(x / w, 1 - x / w, y / h, 1 - y / h) - .06) / .2);
        c.globalAlpha = Math.min(1, a * 3) * (1 - LNB.smooth((f - .88) / .12)) * (1 - .32 * over);
        LNB.put(c, 'petal', [from.f.col, flip < 0 ? 1 : 0], z, x, y, p.p + .8 * swing * Math.sin(a * 1.9 * p.v + p.p + .9) + F * 2.4 * p.v, z * Math.max(.2, Math.abs(flip)), z * (1 - .45 * down), 24, 26);
      });
      c.globalAlpha = 1; c.lineJoin = 'miter';
    },
  },
};
