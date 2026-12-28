// Drawn profile effects for the sixth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxRand, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-6.js?v=1';
const S = A.stamps(), PI = Math.PI;
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 214, 110]) => { if (al <= 0) return; c.globalAlpha = Math.min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const begin = (c, w, h) => { S.D = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
const spark = (c, x, y, r, al) => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.fillStyle = '#fffbe6'; c.beginPath(); c.moveTo(x, y - r); for (let i = 0; i < 4; i++) { const a = -PI / 2 + i * PI / 2, b = a + PI / 4, d = a + PI / 2; c.quadraticCurveTo(x + Math.cos(b) * r * .2, y + Math.sin(b) * r * .2, x + Math.cos(d) * r, y + Math.sin(d) * r); } c.fill(); c.globalAlpha = 1; };

// ---------- the pictures ----------
const bill = (c, k, x, y, turn, s, sy) => S.put(c, 'bill' + k, [-22, -13, 44, 26], () => A.bill(0, 0, 1, 0, !!k), x, y, turn, s, sy);
const coin = (c, x, y, turn, s, sy) => S.put(c, 'coin', [-11, -11, 22, 22], () => A.coin(0, 0, 10), x, y, turn, s, sy);
const bundle = (c, x, y, turn, s) => S.put(c, 'bundle', [-18, -15, 38, 17], () => A.bundle(0, 0, 1), x, y, turn, s);
const bar = (c, x, y, turn, s) => S.put(c, 'bar', [-21, -19, 45, 21], () => A.bar(0, 0, 1), x, y, turn, s);
const box = (c, x, y, turn, s) => S.put(c, 'box', [-7, -10, 14, 12], () => A.emitter(0, 0), x, y, turn, s);
const head = (c, x, y, turn, s, flip) => S.put(c, 'cam', [-11, -12, 48, 24], () => A.camHead(), x, y, turn, flip ? -s : s, s);
const climber = (c, x, y, turn, s, flip) => S.put(c, 'climber', [-34, -50, 70, 92], () => A.climber(0, 0, 1, false, false), x, y, turn, flip * s, s);
const flat = v => v.replace(/url\(#v-a\)/g, '#a3b0aa').replace(/url\(#v-b\)/g, '#6f7d78').replace(/url\(#v-c\)/g, '#7f8d87');
const door = (c, x, y, s, sx) => S.put(c, 'door', [-66, -66, 132, 132], () => flat(A.vault('v', 0, 0, 60, `<path d="${A.arcBand(0, 0, 1, 41, 300, 372)}" fill="#b7c2bd" opacity=".5"/><path d="${A.arcBand(0, 0, 1, 41, 110, 200)}" fill="#3a4541" opacity=".45"/><path d="${A.arcBand(0, 0, 48, 58, 110, 210)}" fill="#3a4541" opacity=".4"/>`)), x, y, 0, sx, s);
const wheel = (c, x, y, turn, s, sx) => { c.save(); c.translate(x, y); c.scale(sx / s, 1); S.put(c, 'wheel', [-34, -34, 68, 68], () => A.wheel(28), 0, 0, turn, s); c.restore(); };
const line = (c, pts, col, w, al = 1) => { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.globalAlpha = 1; };
function rope(c, x0, y0, bend, x1, y1, U) { for (const [col, w, dash] of [['#5a4526', 4.2, 0], ['#c9a970', 3, 0], ['#7d6236', 3, 1]]) { c.strokeStyle = col; c.lineWidth = w * U; c.setLineDash(dash ? [1.6 * U, 4.4 * U] : []); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); c.stroke(); } c.setLineDash([]); }
// a laser from a to b, k is how much of it is there, al how bright
function beam(c, a, b, k, al, U) {
  if (k <= 0 || al <= 0) return; const e = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  line(c, [a, e], '#3dff90', 9 * U, .13 * al); line(c, [a, e], '#4dff9a', 4 * U, .34 * al); line(c, [a, e], '#e6fff0', 1.3 * U, .95 * al); glow(c, e[0], e[1], 11 * U, .55 * al, [93, 255, 155]);
}

export const FX = {
  // Laser Grid: boxes come out along the edges, their lasers switch on one after another and sweep slowly
  'hs-lasers': {
    intro: 4600, still: 7000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), L = [[0, .1, .3], [1, .2, .46], [0, .36, .12], [1, .52, .82], [0, .64, .95], [1, .76, .58], [0, .9, .7]];
      L.forEach(([m, y0, y1], i) => {
        const b = t - 300 - i * 380, out = pop(b / 500), a = [m ? w : 0, y0 * h], q = b - 600, off = Math.max(0, Math.sin(t / 2600 + i * 1.9) - .55) * 2.2;
        beam(c, [a[0] + (m ? -8 : 8) * U, a[1]], [m ? 0 : w, h * (y1 + .11 * Math.sin(Math.max(0, q) / 3400 + i * 1.3) * smooth(q / 1500))], smooth(q / 420), 1 - fxClamp(off), U);
        if (out > 0) box(c, a[0], a[1], m ? -PI / 2 : PI / 2, 1.5 * U * out);
      });
      const up = pop((t - 2900) / 700); if (up > 0) { const look = .55 + .42 * Math.sin(t / 1900); for (const m of [1, -1]) { const x = m > 0 ? 12 * U : w - 12 * U, y = 26 * U - 40 * U * (1 - up); line(c, [[x, -4], [x, y]], '#3d4844', 6 * U); line(c, [[x, -4], [x, y]], '#8a9691', 3 * U); head(c, x, y, m * look, 1.02 * U, m < 0); } }
    },
  },
  // Money Rain: banknotes turn over while they fall, coins between them, and a pile grows at the bottom
  'hs-money': {
    intro: 4200, still: 9000, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), n = Math.max(7, Math.round(w / U / 34)), fill = fxClamp((t - 1500) / 9000);
      for (let i = 0; i < n * 2; i++) { const r = i % 2, x = ((i >> 1) + .5 + (r ? .5 : 0)) / n * w, e = hash(i, 3), at = r * .45 + .4 * e, k = pop((fill - at * .8) / .06); if (k <= 0 || (r && x > w - 10 * U)) continue; const y = h - (r ? 10 * U : 0) + (1 - k) * 20 * U; if (e < .34) bar(c, x, y, 0, .9 * U); else if (e < .72) bundle(c, x, y, 0, 1.02 * U); else for (let q = 0; q < 3; q++) coin(c, x + (q - 1) * 10 * U, y - (4 + q % 2 * 3) * U, 0, .5 * U); }
      for (let i = 0; i < 30; i++) {
        const P = 7600 + 4200 * hash(i, 1), b = t - 100 - 6800 * hash(i, 2); if (b < 0) continue; const f = (b % P) / P, side = i % 4 === 3 ? 0 : 1, x0 = side ? (i % 2 ? .86 + .16 * hash(i, 4) : .14 - .16 * hash(i, 4)) : hash(i, 5), x = w * x0 + Math.sin(b / 900 + i) * 16 * U, y = -20 * U + (h + 16 * U) * f, turn = Math.sin(b / 1100 + i * 2) * .7 + i;
        c.globalAlpha = 1; const flip = Math.cos(b / (520 + 260 * hash(i, 6)) + i);
        if (i % 5 === 4) coin(c, x, y, turn * .3, .62 * U * Math.max(.16, Math.abs(flip)), .62 * U); else bill(c, flip > 0 ? 0 : 1, x, y, turn, (.82 + .3 * hash(i, 7)) * U, (.82 + .3 * hash(i, 7)) * U * Math.max(.12, Math.abs(flip)));
      }
      for (let i = 0; i < 5; i++) { const q = ((t + i * 700) % 3500) / 900; if (t > 5000 && q < 1) spark(c, w * (.08 + .84 * hash(i, Math.floor((t + i * 700) / 3500))), h - (10 + 12 * hash(i, 9)) * U, 7 * U * Math.sin(q * PI), 1); }
    },
  },
  // Down the Rope: a rope falls in, someone comes down it, stops, and shines a light to both sides
  'hs-rope': {
    intro: 6200, still: 8200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), s = 1.12 * U, x = w * .75, fall = smooth(t / 900), LOOP = 21000, q = Math.max(0, t - 900) % LOOP;
      const down = q < 3600 ? smooth(q / 3600) : q < 15500 ? 1 : 1 - smooth((q - 15500) / 3600), y = -60 * U + (h * .6 + 60 * U) * down, move = (q < 3600 || (q > 15500 && q < 19100)) ? 1 : 0, sway = Math.sin(t / 1300) * 5 * U + (move ? Math.sin(t / 240) * 1.5 * U : 0);
      const cx = x + sway, turnQ = (q - 5200) / 5200, face = turnQ > .5 && turnQ < 1.1 ? 1 : -1;
      // turning round: narrow for a moment
      const near = Math.min(Math.abs(turnQ - .5), Math.abs(turnQ - 1.1)), sx = Math.max(.14, fxClamp(near / .035)) * face;
      c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
      const on = smooth((q - 3700) / 500) * (1 - smooth((q - 15000) / 500));
      if (on > 0) {
        const hx = cx + 23 * s * sx, hy = y + 14 * s, a = (sx > 0 ? .62 : PI - .62) + .3 * Math.sin(t / 1500) * face, R = 230 * U, g = c.createRadialGradient(hx, hy, 0, hx, hy, R); g.addColorStop(0, 'rgba(255,246,201,.62)'); g.addColorStop(.35, 'rgba(255,240,180,.26)'); g.addColorStop(1, 'rgba(255,236,160,0)');
        c.globalAlpha = on * fxClamp(Math.abs(sx)); c.fillStyle = g; c.beginPath(); c.moveTo(hx, hy); c.arc(hx, hy, R, a - .27, a + .27); c.fill(); c.beginPath(); c.moveTo(hx, hy); c.arc(hx, hy, R * .8, a - .15, a + .15); c.fill(); c.globalAlpha = 1;
      }
      const end = (h * .96) * fall; rope(c, x, -4, 0, cx - .5 * s * sx, Math.max(-4, y - 42 * s), U); if (end > y + 6 * s) rope(c, cx, y + 6 * s, Math.sin(t / 900) * 10 * U, x + Math.sin(t / 1500) * 12 * U, end, U);
      climber(c, cx, y, Math.sin(t / 1300) * .03, s, sx); c.restore();
      const m = pop((t - 200) / 600); line(c, [[x - 26 * U, -2], [x + 26 * U, -2]], '#3d4844', 9 * U * m); line(c, [[x - 26 * U, -3], [x + 26 * U, -3]], '#8a9691', 5 * U * m);
      for (let i = 0; i < 2; i++) { const b = q - 6500 - i * 4200; if (b > 0 && b < 900 && t > 7000) spark(c, i ? w * .93 : w * .3, h * (.72 + .1 * i), 8 * U * Math.sin(b / 900 * PI), 1); }
    },
  },
  // Code Cracked: a big combination lock; its dial turns to three numbers, three lamps go green, and it opens
  'hs-code': {
    intro: 7600, still: 9000, make: R => ({ n: Math.floor(R() * 40) }),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), up = pop((t - 100) / 800), LOOP = 16000, j = Math.floor(Math.max(0, t - 900) / LOOP), q = Math.max(0, t - 900) - j * LOOP, x = w / 2, r = 46 * U, y = h - r - 14 * U + (1 - up) * 160 * U;
      if (up <= 0) return;
      const code = k => ((st.n + j * 13 + k * 17) % 40) / 40 * 2 * PI, T = [[300, 1500, -2 * PI - code(0)], [1900, 3000, 2 * PI - code(1)], [3400, 4400, -code(2)]]; let a = 0, lit = 0; T.forEach(([s, e, to]) => { a += (to - a) * smooth((q - s) / (e - s)); if (q > e) lit++; });
      const shut = 1 - smooth((q - 14600) / 700), open = pop((q - 5000) / 520) * shut, shake = q > 4400 && q < 4950 ? Math.sin(q / 26) * 1.6 * U : 0; if (q > 14900) lit = 0;
      c.save(); c.translate(x + shake, y); c.rotate(.03 * Math.sin(t / 1500));
      glow(c, 0, 0, r * 2.6, .4 * open + .1, open > .5 ? [93, 255, 155] : [255, 214, 110]);
      // the shackle: lifts and turns away
      c.save(); c.translate(0, -r * .55 - 17 * U * open); const f = 1 - .42 * Math.max(0, open); c.translate(-22 * U, 0); c.scale(f, 1); c.translate(22 * U, 0);
      for (const [col, lw] of [['#1c2622', 14], ['#a9b5b0', 10], ['#eef3f0', 3]]) { c.strokeStyle = col; c.lineWidth = lw * U; c.beginPath(); const o = lw === 3 ? 2.6 * U : 0; c.moveTo(-22 * U - o, 26 * U); c.lineTo(-22 * U - o, -12 * U); c.arc(0, -12 * U, 22 * U + o, PI, lw === 3 ? -PI / 2.4 : 0); if (lw !== 3) c.lineTo(22 * U, (4 + 8 * (1 - open)) * U); c.stroke(); }
      c.restore();
      S.put(c, 'body', [-52, -52, 104, 104], () => `<circle r="50" fill="#0a100d"/><circle r="48" fill="#c98a1e"/><circle r="46" fill="#f0b93a"/><path d="M-32-33A46 46 0 0 1 32-33L28-28A40 40 0 0 0-28-28z" fill="#fff0bd"/><path d="M32 33A46 46 0 0 1-32 33L-28 28A40 40 0 0 0 28 28z" fill="#8a5a14"/><circle r="38" fill="#0a100d"/>`, 0, 0, 0, r / 50);
      S.put(c, 'dial', [-40, -40, 80, 80], () => `<circle r="36.500" fill="#141c18"/><path d="${Array.from({ length: 40 }, (_, k) => { const p = A.ring(0, 0, 35, k * 9), z = A.ring(0, 0, k % 5 ? 31 : 27, k * 9); return `M${A.pt(...p)}L${A.pt(...z)}`; }).join('')}" stroke="#eef3f0" stroke-width="1.300"/><circle r="22" fill="#2b3833"/><circle r="20" fill="#6f7d78"/><path d="M-14-14A20 20 0 0 1 14-14L8-8A11 11 0 0 0-8-8z" fill="#c7d0cc"/><circle r="12" fill="#8a9691"/><path d="M-3-19H3V19H-3z" fill="#dfe6e2"/><path d="M0-19H3V19H0z" fill="#a9b5b0"/><path d="M0-26L4-19H-4z" fill="#ff5a4d"/>`, 0, 0, a, r / 50);
      c.fillStyle = '#ff5a4d'; c.strokeStyle = '#0a100d'; c.lineWidth = 1.5 * U; c.beginPath(); c.moveTo(0, -r * .7); c.lineTo(-5 * U, -r * .9); c.lineTo(5 * U, -r * .9); c.closePath(); c.fill(); c.stroke();
      c.restore();
      for (let k = 0; k < 3; k++) { const lx = x + (k - 1) * 20 * U + r * 1.9, ly = y + r * .72, z = pop((t - 500 - k * 120) / 500), on = lit > k; if (z <= 0) continue; for (const m of [1, -1]) { const X = m > 0 ? lx : 2 * x - lx; if (on) glow(c, X, ly, 17 * U, .7, [93, 255, 155]); c.fillStyle = '#0a100d'; c.beginPath(); c.arc(X, ly, 7.5 * U * z, 0, 7); c.fill(); c.fillStyle = on ? '#5dff9b' : '#4a5553'; c.beginPath(); c.arc(X, ly, 5.5 * U * z, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(X - 1.8 * U, ly - 1.8 * U, 1.5 * U * z, 0, 7); c.fill(); } }
      const b = q - 5000; if (b > 0) for (let i = 0; i < 16; i++) { const f = b / (1500 + 900 * hash(i, 1)), g = -PI / 2 + (hash(i, 2) - .5) * 2.4, v = (90 + 130 * hash(i, 3)) * U; if (f < 1) { const px = x + Math.cos(g) * v * f, py = y - r + Math.sin(g) * v * f + 150 * U * f * f; if (i % 2) coin(c, px, py, 0, .42 * U * Math.max(.2, Math.abs(Math.cos(b / 130 + i))), .42 * U); else spark(c, px, py, 8 * U * (1 - f), 1); } }
    },
  },
  // Open Vault: the wheel turns, the round door swings open, gold light and coins come out of it
  'hs-vault': {
    intro: 7000, still: 9500, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), R = 66 * U, up = smooth(t / 1100), x = w / 2, y = h - R - 8 * U + (1 - up) * 190 * U, LOOP = 22000, q = Math.max(0, t - 1200) % LOOP;
      const spin = smooth((q - 200) / 2400) - smooth((q - 18800) / 2200), open = smooth((q - 2700) / 2000) * (1 - smooth((q - 16800) / 1900)), turn = open * 1.24, sx = Math.cos(turn), deep = 15 * U * Math.sin(turn);
      // light over everything, in slow rays
      if (open > .05) {
        c.save(); c.translate(x, y); for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i - 4) * .36 + .07 * Math.sin(t / 2100 + i * 2), l = (210 + 60 * hash(i, 2)) * U, g = c.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l), al = open * (.2 + .1 * Math.sin(t / 1300 + i * 1.7)); g.addColorStop(0, `rgba(255,226,140,${Math.max(0, al)})`); g.addColorStop(1, 'rgba(255,210,100,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, l, a - .09, a + .09); c.fill(); }
        c.restore(); glow(c, x, y, R * 2.5, .55 * open);
      }
      // the wall around it and what's inside
      S.put(c, 'frame', [-84, -84, 168, 168], () => `<circle r="82" fill="#0a100d"/><circle r="80" fill="#4a5752"/><path d="${A.arcBand(0, 0, 70, 80, 290, 380)}" fill="#7d8a84"/><path d="${A.arcBand(0, 0, 70, 80, 110, 200)}" fill="#2b3632"/>${Array.from({ length: 12 }, (_, k) => { const [a, b] = A.ring(0, 0, 75, k * 30 + 15); return `<circle cx="${A.r1(a)}" cy="${A.r1(b)}" r="3" fill="#c7d0cc" stroke="#1c2622" stroke-width="1"/>`; }).join('')}<circle r="70" fill="#1c1607"/>`, x, y, 0, R / 78);
      if (open > 0) {
        c.save(); c.beginPath(); c.arc(x, y, R * .88, 0, 7); c.clip(); const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, '#fff4cf'); g.addColorStop(.45, '#f3bd45'); g.addColorStop(1, '#7a4f0e'); c.globalAlpha = Math.min(1, open * 1.6); c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R); c.globalAlpha = 1;
        for (const [n, k] of [[4, 0], [3, 1], [2, 2]]) for (let i = 0; i < n; i++) bar(c, x + (i - (n - 1) / 2) * 34 * U, y + R * .8 - k * 11.5 * U, 0, .86 * U); c.restore();
      }
      const k = R / 63, dx = x - R * .95 * (1 - sx);
      line(c, [[x - R * 1.02, y - R * .36], [dx - R * sx * .8, y - R * .36]], '#1c2622', 11 * U); line(c, [[x - R * 1.02, y + R * .36], [dx - R * sx * .8, y + R * .36]], '#1c2622', 11 * U);
      // (how thick the door is shows while it stands open)
      if (deep > .3) { for (const [o, col] of [[deep, '#0a100d'], [deep - 1.5 * U, '#39443f'], [deep * .45, '#56635d']]) { if (o <= 0) continue; const z = R * (col === '#0a100d' ? 1.015 : .985); c.fillStyle = col; c.beginPath(); c.moveTo(dx, y - z); c.lineTo(dx + o, y - z); c.ellipse(dx + o, y, z * sx, z, 0, -PI / 2, PI / 2); c.lineTo(dx, y + z); c.fill(); } }
      door(c, dx, y, k, k * sx); wheel(c, dx, y, spin * PI * 2.4, k * .98, k * .98 * sx);
      const b = q - 3600; if (b > 0 && open > .1) for (let i = 0; i < 22; i++) { const P = 2400 + 1400 * hash(i, 4), z = b - 3000 * hash(i, 5); if (z < 0) continue; const j = Math.floor(z / P), f = (z % P) / P, a = -PI / 2 + (hash(i, j + 6) - .5) * 2, v = (170 + 120 * hash(i, j + 7)) * U, px = x + Math.cos(a) * v * f * 1.2, py = y + Math.sin(a) * v * f * 1.7 + 330 * U * f * f; c.globalAlpha = open; if (i % 3) coin(c, px, py, 0, .5 * U * Math.max(.18, Math.abs(Math.cos(z / 170 + i))), .5 * U); else spark(c, px, py, 8 * U * (1 - f), open); c.globalAlpha = 1; }
    },
  },
};
