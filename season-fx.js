// Drawn profile effects for the Christmas Event, Christmas Day gifts and December's Seasonal Pass: season-items.js points
// at them with `fx`. Each one plays an intro and then a calm loop, the same way as FX_DRAW in script.js, and uses that
// file's effect helpers (fxRand, fxClamp, fxEase, fxRGBA, fxBlob), which are globals.
const SN_TAU = Math.PI * 2;
// how big to draw things: about 1 on a phone's profile card, smaller in a Shop preview
const snUnit = (w, h) => Math.max(.42, Math.min(1.5, Math.min(w, h) / 320));
const snSpring = p => (p <= 0 ? 0 : 1 - Math.exp(-5 * p) * Math.cos(8.5 * p));                   // drops, bounces, settles
const snPop = p => { p = fxClamp(p) - 1; return p <= -1 ? 0 : 1 + 2.7 * p * p * p + 1.7 * p * p; };   // grows a bit too big, then right
const snMix = (a, b, k) => a + (b - a) * k;
// Draws something once, k times its size, and keeps the picture to stamp
const snPics = {};
function snPic(key, w, h, k, paint) {
  if (!snPics[key]) {
    const s = snPics[key] = document.createElement('canvas');
    s.width = Math.ceil(w * k); s.height = Math.ceil(h * k);
    const g = s.getContext('2d');
    g.scale(k, k); g.lineCap = g.lineJoin = 'round'; paint(g);
  }
  return snPics[key];
}
const snDot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, SN_TAU); };
const snGlow = (c, col, x, y, r, a) => { c.globalAlpha = a; c.drawImage(fxBlob(col, 64), x - r, y - r, 2 * r, 2 * r); };
// a four-pointed sparkle
const snSpark = (c, x, y, r) => { const q = r * .12; c.moveTo(x, y - r); c.lineTo(x + q, y - q); c.lineTo(x + r, y); c.lineTo(x + q, y + q); c.lineTo(x, y + r); c.lineTo(x - q, y + q); c.lineTo(x - r, y); c.lineTo(x - q, y - q); c.closePath(); };
// light snow, drawn as two batches (far and near)
const snFlakes = (R, n) => Array.from({ length: n }, () => ({ x: R() * 1.1 - .05, y: R(), v: (.6 + R() * .7) / 11000, s: .8 + R() * .9, f: .7 + R() * .8, p: R() * SN_TAU }));
function snSnow(c, list, t, w, h, U, a) {
  c.fillStyle = '#fff';
  for (let near = 0; near < 2; near++) {
    c.globalAlpha = a * (near ? .8 : .4); c.beginPath();
    for (let i = near; i < list.length; i += 2) {
      const f = list[i], y = ((f.y + t * f.v * (near ? 1.25 : .8)) % 1) * (h + 14) - 7;
      snDot(c, f.x * w + Math.sin(t / 1700 * f.f + f.p) * 9 * U, y, f.s * (near ? 1.3 : .8) * Math.max(.7, U));
    }
    c.fill();
  }
  c.globalAlpha = 1;
}
// a wrapped present, 28 by 30, standing on its bottom edge
const SN_WRAPS = [['#d8334a', '#ffd76a'], ['#2f8f63', '#fff1dc'], ['#3a6fc4', '#ffd76a'], ['#f0e2cc', '#d8334a'], ['#7a4fb8', '#ffe39a'], ['#e08a2e', '#fff1dc']];
const snGift = i => snPic('gift' + i % 6, 28, 30, 4, g => {
  const [box, rib] = SN_WRAPS[i % 6], r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  r(box, 2, 11, 24, 19); r('rgba(255,255,255,.22)', 3.8, 17, 2, 11); r('rgba(12,4,28,.24)', 17, 11, 9, 19); r(rib, 11.4, 11, 5.2, 19);
  r(box, .8, 9, 26.4, 5.8); r('rgba(255,255,255,.24)', .8, 9, 26.4, 5.8); r(rib, 11.4, 9, 5.2, 5.8); r('rgba(12,4,28,.24)', 2, 14.8, 24, 1.5);
  g.strokeStyle = rib; g.lineWidth = 2.5; g.beginPath();
  [-1, 1].forEach(d => { g.moveTo(14, 8.4); g.bezierCurveTo(14 + d * 4, -1, 14 + d * 12, 1, 14 + d * 10, 5.4); g.bezierCurveTo(14 + d * 8.5, 8.6, 14 + d * 3, 8.4, 14, 8.4); });
  g.stroke(); g.fillStyle = rib; g.beginPath(); snDot(g, 14, 8.2, 2.5); g.fill();
});
// a tiny parachute with its lines, 40 by 42: the lines meet at 20,41
const snChute = i => snPic('chute' + i % 3, 40, 42, 4, g => {
  const cols = [['#e2384d', '#fff4e6'], ['#2f9a68', '#fff4e6'], ['#3f7fd6', '#ffe08a']][i % 3], xs = [2, 8, 15.4, 24.6, 32, 38], side = x => [x + (20 - x) * .1, 3.4];
  g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = .8; g.beginPath(); xs.forEach(x => { g.moveTo(x, 17.6); g.lineTo(20, 41); }); g.stroke();
  for (let k = 0; k < 5; k++) {
    g.fillStyle = cols[k % 2]; g.beginPath(); g.moveTo(20, 1.6); g.quadraticCurveTo(...side(xs[k]), xs[k], 18);
    g.quadraticCurveTo((xs[k] + xs[k + 1]) / 2, 14.2, xs[k + 1], 18); g.quadraticCurveTo(...side(xs[k + 1]), 20, 1.6); g.fill();
  }
  g.fillStyle = 'rgba(12,4,28,.2)'; g.beginPath(); g.moveTo(20, 1.6); g.quadraticCurveTo(...side(38), 38, 18); g.quadraticCurveTo(35, 14.2, 32, 18); g.quadraticCurveTo(31, 5, 20, 1.6); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(6, 10); g.quadraticCurveTo(8.4, 5.6, 13, 4); g.stroke();
});
// a glass ornament, 40 by 54, hanging from its ring at 20,3; the ball's middle is 20,30 and its radius 17
const SN_GLASS = [[222, 44, 66], [243, 178, 48], [36, 150, 98], [58, 126, 222], [200, 208, 226]];
const snBall = (i, kind) => snPic('ball' + i % 5 + kind, 40, 54, 4, g => {
  const col = SN_GLASS[i % 5], dark = col.map(v => Math.round(v * .36)), light = col.map(v => Math.round(v + (255 - v) * .65)), body = new Path2D();
  g.strokeStyle = '#ffe6a0'; g.lineWidth = 1.6; g.beginPath(); snDot(g, 20, 5, 3); g.stroke();
  g.fillStyle = '#d9a23c'; g.fillRect(15.4, 8, 9.2, 7); g.fillStyle = '#fff0b8'; g.fillRect(16.6, 8, 2.2, 7);
  if (kind === 1) { body.moveTo(20, 13); body.bezierCurveTo(35, 13, 42, 31, 27, 41); body.quadraticCurveTo(21.4, 45, 20, 53); body.quadraticCurveTo(18.6, 45, 13, 41); body.bezierCurveTo(-2, 31, 5, 13, 20, 13); } else body.arc(20, 30, 17, 0, SN_TAU);
  const gr = g.createRadialGradient(14, 22, 1.5, 19, 29, 21);
  gr.addColorStop(0, fxRGBA(light, 1)); gr.addColorStop(.42, fxRGBA(col, 1)); gr.addColorStop(1, fxRGBA(dark, 1));
  g.fillStyle = gr; g.fill(body);
  g.save(); g.clip(body);
  g.strokeStyle = i % 5 === 4 ? 'rgba(206,44,66,.85)' : 'rgba(255,244,206,.85)'; g.lineWidth = 1.5; g.beginPath();
  if (kind === 0) {   // a zigzag band
    const y = x => 4 * (1 - ((x - 20) / 17) ** 2);
    g.moveTo(2, 25); g.quadraticCurveTo(20, 33, 38, 25); g.moveTo(2, 35); g.quadraticCurveTo(20, 43, 38, 35);
    for (let k = 0; k <= 10; k++) { const x = 2 + k * 3.6; g[k ? 'lineTo' : 'moveTo'](x, (k % 2 ? 33.6 : 27) + y(x)); }
  } else if (kind === 1) for (const q of [-13, -6.5, 0, 6.5, 13]) { g.moveTo(20, 13); g.bezierCurveTo(20 + q * 1.3, 18, 20 + q * 1.3, 34, 20, 46); }   // ribs
  else for (let k = 0; k < 6; k++) {   // a snowflake
    const a = k * SN_TAU / 6 - .26, x = Math.cos(a), y = Math.sin(a);
    g.moveTo(21, 31); g.lineTo(21 + x * 9.4, 31 + y * 9.4); g.moveTo(21 + x * 6 - y * 3 + x * 2, 31 + y * 6 + x * 3 + y * 2); g.lineTo(21 + x * 5, 31 + y * 5); g.lineTo(21 + x * 6 + y * 3 + x * 2, 31 + y * 6 - x * 3 + y * 2);
  }
  g.stroke(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 1.5; g.beginPath(); g.arc(20, 29.6, 14.2, .25, 1.15); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.ellipse(13.2, 21.4, 4.6, 2.7, -.75, 0, SN_TAU); g.fill();
});
// a gold star in light and dark halves
const snStar = () => snPic('star', 44, 44, 5, g => {
  const P = Array.from({ length: 10 }, (_, i) => { const a = -SN_TAU / 4 + i * SN_TAU / 10, r = i % 2 ? 8.6 : 20; return [22 + Math.cos(a) * r, 23 + Math.sin(a) * r]; });
  P.forEach((q, i) => { const n = P[(i + 1) % 10]; g.fillStyle = g.strokeStyle = i % 2 ? '#fff0a6' : '#f2ab24'; g.lineWidth = .4; g.beginPath(); g.moveTo(22, 23); g.lineTo(...q); g.lineTo(...n); g.closePath(); g.fill(); g.stroke(); });
});

export const FX = {
  // Light Show: strings of bulbs drop in across the top and unroll down both sides, switch on, then the colors take
  // turns glowing, and after a while the light runs along the strings instead
  'sn-lightshow': {
    intro: 2400, still: 6100,
    make: R => ({ tilt: Array.from({ length: 120 }, () => R() - .5) }),
    draw(c, st, t, w, h) {
      const U = snUnit(w, h), gap = Math.max(25 * U, (w + h) / 34), cols = [[255, 82, 82], [255, 194, 62], [66, 220, 136], [84, 172, 255]], B = [];
      const n = Math.max(2, Math.round(w / (118 * U))), sw = w / n, wire = new Path2D();
      const add = (x, y, a, pos) => B.push([x, y, a + st.tilt[B.length % 120] * .35, B.length % 4, pos]);
      // two strings of swags across the top, the front one hanging lower
      [[.5, 15, 0], [0, 31, 160]].forEach(([shift, sag, late]) => {
        const s = sag * U, y0 = -(s + 30 * U) * (1 - snSpring((t - late) / 1000)) - 2, m = Math.max(2, Math.round(sw / gap / 1.1));
        for (let i = -1; i <= n; i++) {
          const x0 = (i + shift) * sw;
          wire.moveTo(x0, y0); wire.quadraticCurveTo(x0 + sw / 2, y0 + 2 * s + 2 * U * Math.sin(t / 1900 + i), x0 + sw, y0);
          for (let j = 0; j < m; j++) { const u = (j + .5) / m, x = x0 + sw * u; if (x > 4 && x < w - 4) add(x, y0 + 4 * s * u * (1 - u), Math.sin(t / 1500 + x) * .08, x / w); }
        }
      });
      // one string down each side, unrolling from the top
      const len = (h - 16 * U) * fxEase((t - 350) / 1500);
      [0, 1].forEach(sd => {
        const X = y => { const x = 15 * U + 4 * U * Math.sin(y / (21 * U) + sd * 2) + 2.4 * U * Math.sin(t / 1800 + sd * 2) * y / h; return sd ? w - x : x; };
        for (let y = 0; y <= len; y += 9 * U) wire[y ? 'lineTo' : 'moveTo'](X(y), y);
        for (let j = 1; j * gap <= len; j++) add(X(j * gap), j * gap, (j % 2 ? 1 : -1) * .75, 1 + j * gap / h);
      });
      c.strokeStyle = '#2c6a4b'; c.lineWidth = Math.max(1, 1.5 * U); c.stroke(wire);
      // whose turn it is: by color, then as a wave along the strings, and back
      const run = fxClamp(.5 + 1.6 * Math.sin(t / 24000 * SN_TAU)), wave = k => Math.pow(.5 + .5 * Math.cos((t / 3400 - k) * SN_TAU), 1.7);
      cols.forEach((col, i) => { const r = Math.max(w, h) * .34; snGlow(c, col, i % 2 ? w : 0, i < 2 ? 0 : h, r, .13 * wave(i / 4) * fxClamp((t - 1500) / 900)); });
      const lit = B.map(b => (.14 + .86 * snMix(wave(b[3] / 4), wave(b[4] * 1.5), run)) * fxClamp((t - 1300 - b[4] * 450) / 260));
      B.forEach((b, i) => { if (lit[i] > .16) { const r = (9 + 13 * lit[i]) * U; snGlow(c, cols[b[3]], b[0] + Math.sin(b[2]) * 7 * U, b[1] + Math.cos(b[2]) * 7 * U, r, .75 * lit[i]); } });
      const sock = new Path2D(), shine = new Path2D();
      c.globalAlpha = 1;
      B.forEach(([x, y, a, k], i) => {
        const sx = Math.sin(a) * U, cy = Math.cos(a) * U, P = (along, out) => [x + sx * along + cy * out, y + cy * along - sx * out], b = lit[i];
        c.fillStyle = `rgb(${cols[k].map(v => Math.round(snMix(v * .36, v + (255 - v) * .3, b))).join()})`;
        c.beginPath(); c.moveTo(...P(1.6, -1.8)); c.bezierCurveTo(...P(4, -5.2), ...P(9.6, -4), ...P(13, 0)); c.bezierCurveTo(...P(9.6, 4), ...P(4, 5.2), ...P(1.6, 1.8)); c.fill();
        sock.moveTo(...P(-1.4, 0)); sock.lineTo(...P(2, 0)); shine.moveTo(...P(4.6, -1.9)); shine.lineTo(...P(8, -1.7));
      });
      c.lineCap = 'butt'; c.strokeStyle = '#1c4a34'; c.lineWidth = 3.8 * U; c.stroke(sock);
      c.lineCap = 'round'; c.globalAlpha = .75; c.strokeStyle = '#fff'; c.lineWidth = 1.2 * U; c.stroke(shine);
      c.globalAlpha = 1;
    },
  },

  // Santa Flyover: light snow, and a sleigh with four reindeer that crosses the top of the card now and then, one way and
  // then the other, dropping sparkles that drift down behind it
  'sn-flyover': {
    intro: 2400, still: 3250,
    make: R => ({
      seed: Math.floor(R() * 1e6), snow: snFlakes(R, 46), stars: Array.from({ length: 16 }, () => [R(), R() * .42, R() * 6.28]),
      bits: Array.from({ length: 48 }, () => ({ x: R() - .5, y: R() - .5, s: .6 + R() * .8, life: 1500 + R() * 1500, p: R() * 6.28 })),
      deer: new Path2D('M-10-1.4C-8.4-4.6-2-4.1 2-4.1 4.6-4.3 6.2-7 7.8-10.2 8.6-12.4 9.6-13.6 11.2-13.4L12.6-12.6 16.6-10.2C17.6-9.4 17-8.2 15.8-8.3L12.6-8.5C11.4-5.8 10.8-2.6 9.2.2 7 2.7 1 2.1-3 1.7-5.8 2.2-8.4 3.6-10.2 2-11.2 1-11-.4-10-1.4Z'),
      horns: new Path2D('M10-13C8-15.6 7.8-18 9-21M8.6-16.4L5.4-18M11.4-13.2C11.6-16 13.6-17.4 13.8-20.6M12.2-16L15.8-17.4'),
      sleigh: new Path2D('M-14-10.5C-15-5-13 1.5-7 1.5L8 1.5C13 1.5 15.2-2.6 14.4-6.6 13.8-9 11.2-8.4 11.6-6.4 11.9-4.4 9.8-3.6 7.4-3.8L1-4C-5-4-8.4-6-9.6-10.8-10.2-13-13.6-12.8-14-10.5Z'),
      runner: new Path2D('M-15 5.4H12C16.6 5.4 18.8 2 17-1.2M-7 1.5V5.4M6 1.5V5.4'),
      sack: new Path2D('M-8.5-4C-12.5-10-10-16-5-15.6-3.6-17.4-1.4-16.6-1.8-14.6.8-12.6 1-7.6-1-4Z'),
      coat: new Path2D('M-.6-3.4C-1-9 1.4-11.6 4.4-11.4 7-11 7.8-7 7.2-3.4ZM1.8-14.2C2.4-18.4 5.6-18.8 7.8-14.8L6-14.4ZM2.6-16.8C.8-18.2-1-17.6-1.6-15.6L-.2-15.2C.6-16.2 1.6-16 2.4-15Z'),
    }),
    draw(c, st, t, w, h) {
      const U = snUnit(w, h), q = 1.12 * U, EVERY = 12500, FLY = 5400, k = Math.floor(t / EVERY), age = t - k * EVERY - 120, dir = k % 2 ? -1 : 1, fade = fxClamp(t / 1300);
      c.fillStyle = '#e6eeff';
      st.stars.forEach(([x, y, p]) => { c.globalAlpha = fade * (.28 + .22 * Math.sin(t / 1400 + p)); const s = Math.max(1, 1.5 * U); c.fillRect(x * w, y * h, s, s); });
      snSnow(c, st.snow, t, w, h, U, .75 * fade);
      if (age <= 0 || age > FLY + 3000) return;
      // the way across: a low arch over the top of the card (measured from the side they come in on)
      const r = fxRand(st.seed + k * 77), low = Math.min(h * .3, 128) * (.92 + r() * .2) + 6 * U, arch = low * .34;
      const Y = x => low - arch * Math.sin(fxClamp(x / w * .84 + .08) * Math.PI), at = a => -150 * q + (w + 200 * q) * a / FLY, X = x => (dir > 0 ? x : w - x), me = at(age);
      // sparkles left behind, sinking slowly
      const tail = me - 18 * q;
      if (age < FLY + 200) {
        c.strokeStyle = '#ffdf8e'; c.lineCap = 'round';
        for (let i = 0; i < 4; i++) { c.globalAlpha = .2 - i * .045; c.lineWidth = (6 - i) * q; c.beginPath(); for (let j = 0; j <= 3; j++) { const x = tail - (i * 3 + j) * 9 * q; c[j ? 'lineTo' : 'moveTo'](X(x), Y(x) + 3 * q); } c.stroke(); }
      }
      const cross = new Path2D();
      st.bits.forEach((b, i) => {
        const born = i / 48 * FLY, a = age - born;
        if (a <= 0 || a >= b.life) return;
        const p = a / b.life, x0 = at(born) - 20 * q, x = X(x0 + b.x * 16 * q), y = Y(x0) + b.y * 12 * q + p * (16 + 14 * b.s) * U, s = b.s * (1.2 - p * .6) * 4.6 * U;
        snGlow(c, i % 3 ? [255, 214, 110] : [255, 250, 225], x, y, s, (1 - p) * (.75 + .25 * Math.sin(t / 260 + b.p)));
        if (i % 4 === 0) snSpark(cross, x, y, s * 1.5 * (1 - p));
      });
      c.globalAlpha = .9; c.fillStyle = '#fff6d6'; c.fill(cross); c.globalAlpha = 1;
      if (age > FLY) return;
      // the team follows the arch one by one, so it bends as it flies
      const put = (x, bob, paint) => { const y = Y(x) + bob, sl = (Y(x + 4) - Y(x - 4)) / 8; c.save(); c.translate(X(x), y); c.scale(dir * q, q); c.rotate(Math.atan(sl)); paint(); c.restore(); return [X(x), y]; };
      const bob = i => Math.sin(t / 190 - i * .9) * 1.1 * q, line = [];
      c.lineCap = c.lineJoin = 'round';
      line.push(put(me, bob(0) * .6, () => {
        c.fillStyle = '#8c5d38'; c.fill(st.sack); c.fillStyle = '#e8394b'; c.fill(st.coat);
        c.fillStyle = '#ffdcc0'; c.beginPath(); snDot(c, 5.2, -12.8, 2.9); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(5, -10.4, 2.9, 1.9, .25, 0, SN_TAU); c.fill(); c.beginPath(); snDot(c, -1.2, -15.4, 1.4); c.rect(1.8, -15.9, 6.2, 1.6); c.rect(8.4, -8.4, 1.8, 1.8); c.fill();
        c.fillStyle = '#e8394b'; c.fillRect(4, -8.4, 4.6, 1.8);
        c.fillStyle = '#c9243a'; c.fill(st.sleigh); c.strokeStyle = '#ff8f8c'; c.lineWidth = 1; c.beginPath(); c.moveTo(-11.6, -5); c.quadraticCurveTo(-10, -.6, -5, -.6); c.lineTo(8, -.6); c.stroke();
        c.strokeStyle = '#ffd061'; c.lineWidth = 1.5; c.stroke(st.runner);
      }));
      for (let i = 1; i <= 4; i++) {
        line.push(put(me + (10 + i * 25) * q, bob(i), () => {
          // legs at a gallop
          const ph = t / 150 - i * 1.1, L = (hx, hy, a, b) => { const x = hx + Math.sin(a) * 5.2, y = hy + Math.cos(a) * 5.2; c.moveTo(hx, hy); c.lineTo(x, y); c.lineTo(x + Math.sin(b) * 5, y + Math.cos(b) * 5); };
          c.strokeStyle = '#a06f42'; c.lineWidth = 1.7; c.beginPath();
          [0, .9].forEach(o => { const s = Math.sin(ph + o), s2 = Math.sin(ph + o + 1.7); L(6.6, .8, .75 + .5 * s, -.2 + .6 * s); L(-8, 1, -.65 + .5 * s2, -1.05 + .4 * s2); });
          c.moveTo(-10, -1); c.lineTo(-12.6, -2.8); c.stroke();
          c.fillStyle = '#b98553'; c.fill(st.deer); c.strokeStyle = '#ecd2a6'; c.lineWidth = 1.35; c.stroke(st.horns);
          c.fillStyle = '#e8394b'; c.fillRect(6.6, -7.2, 4.6, 1.7);
        }));
      }
      c.strokeStyle = '#ffd98a'; c.lineWidth = Math.max(.8, .8 * q); c.globalAlpha = .8; c.beginPath();
      line.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + dir * 8 * q, y - 6.6 * q)); c.stroke();
      // the one in front has the nose
      const lead = line[4], nx = lead[0] + dir * 16.8 * q, ny = lead[1] - 9 * q;
      snGlow(c, [255, 70, 60], nx, ny, 9 * q, .7); c.globalAlpha = 1; c.fillStyle = '#ff5348'; c.beginPath(); snDot(c, nx, ny, 1.7 * q); c.fill();
    },
  },

  // Snow Globe: the card gets a good shake, the snow whirls round, then it settles into a drift at the bottom with a tiny
  // house in it. Every so often it gets a gentle turn, and the snow lifts again
  'sn-snowglobe': {
    intro: 2600, still: 6400,
    make: R => ({ flakes: Array.from({ length: 96 }, () => ({ x: R(), y: R(), v: (.55 + R() * .7) / 9500, s: .8 + R() * 1.25, a: R() * SN_TAU, r: .25 + R() * .75, p: R() * SN_TAU })) }),
    draw(c, st, t, w, h) {
      const U = snUnit(w, h), show = fxClamp(t / 320), turn = Math.max(0, (t - 2600) % 16000 - 12800) / 3200, S = Math.min(w, h);
      // how hard the snow is whirling: all of it at first, then a softer lift now and then
      const E = t < 2600 ? 1 - Math.pow(fxClamp((t - 900) / 1700), .8) * (2 - Math.pow(fxClamp((t - 900) / 1700), .8)) : .42 * Math.pow(Math.sin(turn * Math.PI), 2);
      const shake = fxClamp(t / 120) * (1 - fxClamp((t - 750) / 500)), grow = .45 + .55 * fxEase((t - 900) / 1700);
      c.save();
      c.translate(w / 2 + Math.sin(t / 34) * 7 * U * shake, h); c.rotate(Math.sin(t / 41 + 1) * .022 * shake); c.translate(-w / 2, 0);
      const D = 29 * U, drift = x => -D * grow * (.72 + .2 * Math.sin(x / w * 5.2 + .7) + .13 * Math.sin(x / w * 11.6 + 2)), hx = w * .74, q = Math.min(1.5 * U, S / 190);
      // the house and its trees stand in the drift
      c.globalAlpha = show;
      const house = snPic('globe', 120, 84, 5, g => {
        const P = (col, ...a) => { g.fillStyle = col; g.beginPath(); a.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.fill(); };
        const tree = (x, y, s) => { [0, 1, 2].forEach(i => { const b = y - (2 - i) * 11 * s, a = (8 + (i) * 3.6) * s; P('#1f6a52', [x, b - 19 * s], [x + a, b], [x - a, b]); P('#134838', [x, b - 19 * s], [x + a, b], [x, b]); g.strokeStyle = '#f4faff'; g.lineWidth = 2.1 * s; g.beginPath(); g.moveTo(x - a * .92, b - .6 * s); g.lineTo(x - a * .3, b - 12 * s); g.stroke(); }); };
        tree(16, 80, 1.15); tree(104, 80, .95);
        P('#7c4538', [73, 20], [80, 20], [80, 40], [73, 40]); P('#c7584a', [36, 82], [36, 50], [54, 30], [72, 50], [72, 82]); P('#8c3a38', [72, 82], [72, 50], [94, 50], [94, 82]);
        P('#d3e2f6', [54, 26], [80, 26], [99, 52], [73, 52]); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(31, 53); g.lineTo(54, 27.6); g.lineTo(75, 52); g.moveTo(72, 19); g.lineTo(81, 19); g.stroke();
        P('#5a2a30', [48, 82], [48, 62], [60, 62], [60, 82]); g.fillStyle = '#ffd873'; [[78, 58, 5.4, 9], [86.6, 58, 5.4, 9]].forEach(r => g.fillRect(...r)); g.beginPath(); snDot(g, 54, 45, 3.8); g.fill(); snDot(g, 58, 73, .9); g.fill();
        g.strokeStyle = '#2f8f58'; g.lineWidth = 2; g.beginPath(); snDot(g, 54, 67.4, 2.6); g.stroke();
      });
      const hy = drift(hx) + 7 * U, W = 60 * q;
      for (let i = 0; i < 4; i++) { const p = (t / 5200 + i / 4) % 1; snGlow(c, [226, 236, 250], hx + 9 * q + Math.sin(p * 5 + i) * 3 * q + p * 6 * q, hy - 32 * q - p * 34 * q, (3 + p * 6) * q, .34 * Math.sin(p * Math.PI) * grow * show); }
      snGlow(c, [255, 200, 110], hx + 6 * q, hy - 9 * q, 30 * q, .3 * show); c.globalAlpha = show; c.drawImage(house, hx - W / 2, hy - W * .7, W, W * .7);
      // the drift itself
      const g = c.createLinearGradient(0, -D * 1.1, 0, 0);
      g.addColorStop(0, '#f6faff'); g.addColorStop(1, '#a9c4ea'); c.fillStyle = g; c.globalAlpha = .94 * show;
      c.beginPath(); c.moveTo(-12, 20); for (let x = -12; x <= w + 24; x += 12) c.lineTo(x, drift(x)); c.lineTo(w + 24, 20); c.closePath(); c.fill();
      c.globalAlpha = .4 * show; c.fillStyle = '#ffd58a'; c.beginPath(); c.ellipse(hx + 1 * q, hy - 2 * U, 15 * q, 2.4 * q, 0, 0, SN_TAU); c.fill();
      c.restore();
      // the snow: falling on its own, or carried round the middle while it whirls
      c.fillStyle = '#fff';
      for (let b = 0; b < 3; b++) {
        c.globalAlpha = show * [.4, .65, .9][b]; c.beginPath();
        for (let i = b; i < st.flakes.length; i += 3) {
          const f = st.flakes[i], y = (f.y + t * f.v) % 1, edge = fxClamp(Math.min(y, 1 - y) * 14), a = f.a + t / 1000 * (3.4 - f.r * 1.6);
          const x0 = f.x * w + Math.sin(t / 1500 + f.p) * 8 * U, y0 = y * (h - D * .5), sx = w * (.5 + .52 * f.r * Math.cos(a)), sy = h * (.48 + .47 * f.r * Math.sin(a + f.p * .12));
          snDot(c, snMix(x0, sx, E), snMix(y0, sy, E), f.s * (.7 + .28 * b) * Math.max(.72, U) * edge);
        }
        c.fill();
      }
      // light on the glass
      c.strokeStyle = '#fff'; c.lineCap = 'round';
      [[3.5, 4.05, 4.5, .17], [4.16, 4.24, 4.5, .17], [.35, .95, 2.4, .1]].forEach(([a, b, lw, o]) => { c.globalAlpha = o * show; c.lineWidth = lw * U; c.beginPath(); c.ellipse(w / 2, h / 2, w * .465, h * .465, 0, a, b); c.stroke(); });
      c.globalAlpha = 1;
    },
  },

  // Raining Gifts: presents float down on tiny parachutes and land in two piles in the bottom corners. Later the ones on
  // top pop open in a puff of sparkles, one at a time, and a new present comes down to take the place
  'sn-gifts': {
    intro: 2600, still: 11800,
    make: R => {
      // where each present lands: side (0 left, 1 right), steps in from the pile's middle, and which layer
      const spots = [[1, 0, 0], [1, 1, 0], [0, 0, 0], [1, -1, 0], [0, 1, 0], [1, -2, 0], [1, .5, 1], [0, -1, 0], [1, -.5, 1], [0, .4, 1], [1, 1.45, 1], [1, -1.5, 1], [1, 0, 2]];
      return { gifts: spots.map(([side, u, lv], i) => ({ side, lv, u: u + (R() - .5) * .12, rot: (R() - .5) * .12, wrap: (i * 5 + 1) % 6, p: R() * SN_TAU, land: i < 9 ? 1300 + i * 150 : 5900 + (i - 9) * 2300, fall: i < 9 ? 1280 : 5600, turn: { 9: 0, 10: 1, 11: 2, 12: 3 }[i] })), bits: Array.from({ length: 14 }, () => [R() * SN_TAU, .5 + R() * .5]) };
    },
    draw(c, st, t, w, h) {
      const U = snUnit(w, h) * 1.08, B = 25 * U, FROM = 17000, EACH = 3600, LOOP = EACH * 4;
      const order = st.gifts.slice().sort((a, b) => a.lv - b.lv), air = [];
      c.globalAlpha = .28 * fxClamp((t - 700) / 900); c.fillStyle = '#05060f'; c.beginPath(); c.ellipse(w - 54 * U, h, 78 * U, 7 * U, 0, 0, SN_TAU); c.ellipse(44 * U, h, 56 * U, 6 * U, 0, 0, SN_TAU); c.fill();
      const stamp = (g, x, y, rot, s, a, chute) => {
        c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a;
        if (chute > 0) { c.globalAlpha = a * chute; c.drawImage(snChute(g.wrap), -20 * U * (.6 + .4 * chute), -(27 + 40 * chute) * U, 40 * U * (.6 + .4 * chute), 42 * U * chute); c.globalAlpha = a; }
        c.drawImage(snGift(g.wrap), -14 * U * s, -30 * U * s, 28 * U * s, 30 * U * s); c.restore();
      };
      order.forEach(g => {
        const x = (g.side ? w - 54 * U : 44 * U) + g.u * B, y = h + 1 - g.lv * 20.4 * U;
        let land = g.land, fall = g.fall;
        if (g.turn !== undefined && t >= FROM + g.turn * EACH) {   // on top: opens, then a new one is on its way
          const pop = FROM + g.turn * EACH + Math.floor((t - FROM - g.turn * EACH) / LOOP) * LOOP, a = t - pop;
          if (a < 1100) {
            const k = a / 1100;
            if (a < 260) stamp(g, x, y, g.rot, 1 + a / 260 * .22, 1 - a / 260, 0);
            st.bits.forEach(([an, d], i) => snGlow(c, i % 2 ? [255, 214, 100] : [255, 250, 230], x + Math.cos(an) * d * 34 * U * fxEase(k), y - 16 * U + Math.sin(an) * d * 28 * U * fxEase(k) + k * k * 14 * U, 4.6 * U * (1 - k * .6), 1 - k));
            return;
          }
          land = pop + 700 + 6200; fall = 5600;
        }
        const p = 1 - (land - t) / fall;
        if (p <= 0) return;
        if (p < 1) { air.push([g, x, y, p]); return; }
        const a = t - land;   // landed: a small bounce, and the parachute folds up
        stamp(g, x, y - Math.abs(Math.sin(fxClamp(a / 420) * Math.PI)) * 3 * U * (1 - fxClamp(a / 420)), g.rot * fxClamp(a / 200), 1, 1, 1 - fxEase(a / 520));
      });
      // the ones still in the air go in front
      air.forEach(([g, x, y, p]) => {
        const e = p < .9 ? p * 1.045 : .9405 + (1 - Math.pow(1 - (p - .9) / .1, 1.75)) * .0595, sway = 1 - Math.pow(p, 5);
        stamp(g, Math.max(21 * U, Math.min(w - 21 * U, x + Math.sin(p * 5.4 + g.p) * 15 * U * sway * (1 - p))), -10 * U + (y + 10 * U) * e, Math.sin(t / 640 + g.p) * .15 * sway, 1, 1, 1);
      });
      c.globalAlpha = 1;
    },
  },

  // Hanging Ornaments: a pine garland slides in along the top, glass ornaments drop from it on strings (long ones at the
  // sides, short ones in the middle), bounce, and keep swinging a little while glints pass over them
  'sn-ornaments': {
    intro: 2300, still: 5200,
    make: R => ({ o: Array.from({ length: 12 }, (_, i) => ({ jx: R() - .5, jl: R(), r: R(), p: R() * SN_TAU, gl: R(), col: [0, 1, 3, 4, 2][(i * 2 + Math.floor(R() * 2)) % 5], kind: i % 3, wait: R() * 620 })) }),
    draw(c, st, t, w, h) {
      const U = snUnit(w, h), n = Math.max(5, Math.min(11, Math.round(w / (46 * U)))), glints = new Path2D();
      const top = -26 * U * (1 - fxEase(t / 650)), edge = x => top + 3 * U + 3.4 * U * Math.sin(x / w * SN_TAU * 1.5 + .6), list = [];
      c.strokeStyle = '#f0d592'; c.lineWidth = Math.max(.8, 1.1 * U); c.beginPath();
      for (let i = 0; i < n; i++) {
        const o = st.o[i], u = (i + .5) / n + o.jx * .4 / n, side = Math.abs(u - .5) * 2, a0 = Math.max(0, t - 420 - o.wait);
        const r = (9 + 4.5 * o.r + 4 * side) * U, x = Math.max(r + 9 * U, Math.min(w - r - 9 * U, u * w)), L = Math.max(r * 2.2, h * (.07 + .36 * Math.pow(side, 1.5) + .09 * o.jl) * (i % 2 ? .66 : 1)), drop = snSpring(a0 / 1050);
        const ang = .034 * Math.sin(t / 1500 + o.p) + .2 * Math.exp(-a0 / 1300) * Math.sin(a0 / 280 + o.p) * fxClamp(a0 / 200), y0 = edge(x), len = -r * 3.6 + (L + r * 3.6) * drop;
        const ox = x + Math.sin(ang) * len, oy = y0 + Math.cos(ang) * len;
        if (len > 0) { c.moveTo(x, y0); c.lineTo(ox, oy); }
        if (a0 > 0) list.push([o, ox, oy, ang, r]);
      }
      c.globalAlpha = .8; c.stroke();
      list.forEach(([o, x, y, ang, r]) => {
        const k = r / 17;
        c.save(); c.translate(x, y); c.rotate(-ang * 1.4);
        snGlow(c, SN_GLASS[o.col], 0, 27 * k, r * 1.9, .2); c.globalAlpha = 1;
        c.drawImage(snBall(o.col, o.kind), -20 * k, -3 * k, 40 * k, 54 * k);
        // a band of light slides across the glass, with a glint where it starts
        const per = 6200 + o.gl * 3600, q = ((t / per + o.gl) % 1) * per / 1000;
        if (q < 1 && t > 1500) {
          c.beginPath(); c.arc(0, 27 * k, r * .97, 0, SN_TAU); c.clip();
          const s = (q * 3.2 - 1.6) * r; c.globalAlpha = .5 * Math.sin(q * Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(s, 8 * k); c.lineTo(s + r * .5, 8 * k); c.lineTo(s - r * .1, 46 * k); c.lineTo(s - r * .6, 46 * k); c.closePath(); c.fill();
          snSpark(glints, x - r * .4, y + 21 * k, r * .95 * Math.sin(q * Math.PI));
        }
        c.restore();
      });
      c.globalAlpha = .95; c.fillStyle = '#fff'; c.fill(glints); c.globalAlpha = 1;
      // the garland they hang from: needles are thick dashed lines on top of each other
      const G = new Path2D(); for (let x = -8; x <= w + 12; x += 12) G[x < 0 ? 'moveTo' : 'lineTo'](x, edge(x));
      c.lineCap = 'butt'; c.strokeStyle = '#0f3b24'; c.lineWidth = 9 * U; c.stroke(G);
      [['#22713f', 15, 1.5, 1.8], ['#3f9b57', 10, 1.3, 3.2], ['#8fd08c', 5, 1, 5.6]].forEach(([col, lw, a, b], i) => { c.strokeStyle = col; c.lineWidth = lw * U; c.setLineDash([a * U, b * U]); c.lineDashOffset = i * U; c.stroke(G); });
      c.setLineDash([]); c.lineDashOffset = 0;
      c.fillStyle = '#e4364a'; c.beginPath(); for (let i = 0; i < n * 2; i++) { const x = (i + .3) / (n * 2) * w; snDot(c, x, edge(x) + (i % 2 ? 2.4 : -.4) * U, 2.3 * U); snDot(c, x + 4 * U, edge(x) + 2.6 * U, 2.1 * U); } c.fill();
    },
  },

  // O Christmas Tree: a tall tree grows up the right side of the card, branch by branch, its lights and ornaments pop on
  // from the bottom up, and the star lights last. Then it twinkles in light snow, and now and then a wave of light climbs it
  'sn-tree': {
    intro: 2600, still: 5000,
    make: R => {
      const lights = [], n = [1, 2, 3, 3, 4, 4, 5, 5], cols = [[255, 66, 66], [255, 188, 46], [74, 156, 255], [255, 92, 190], [255, 232, 176]];
      for (let j = 7; j >= 0; j--) for (let i = 0; i < n[j]; i++) { const u = (((j % 2 ? i : n[j] - 1 - i) + .5) / n[j] * 2 - 1) * .84; lights.push({ j, u: u + (R() - .5) * .12, v: (R() - .5) * 17, col: cols[(i + j * 2) % 5], p: R() * SN_TAU, f: .7 + R() * .7 }); }
      return { lights, balls: [[6, -.7, 0], [6, .06, 1], [6, .62, 3], [5, -.3, 4], [5, .4, 0], [4, -.62, 3], [4, .1, 0], [3, .54, 1], [3, -.32, 4], [2, .24, 3], [1, -.3, 1]], snow: snFlakes(R, 34) };
    },
    draw(c, st, t, w, h) {
      const U = snUnit(w, h), ky = h * .93 / 340, kx = Math.min(ky, Math.max(w * .56 / 198, ky * .58)), K = Math.min(kx * 1.15, ky), cx = w - 80 * kx, base = h + 1;
      // the tree is 340 high with its foot at 0: branch layer j (0 at the top) spans yb(j) and half(j)
      const half = j => 22 + j * 11, yb = j => 262 - j * 34, sway = y => Math.sin(t / 2400) * 1.6 * (y / 300) * (y / 300) * kx, XY = (x, y) => [cx + x * kx + sway(y), base - y * ky];
      const spot = (j, u) => XY(u * half(j), yb(j) + 9 - (1 - u * u) * 9 + u * 6 * (j % 2 ? 1 : -1));
      snGlow(c, [255, 186, 104], cx, base - 150 * ky, 190 * ky, .2 * fxEase((t - 900) / 1500));
      // snow on the ground, the trunk, and the branches springing out from the bottom up
      const up = fxEase(t / 700);
      c.globalAlpha = 1; c.fillStyle = '#6b4226'; c.fillRect(cx - 8 * kx, base - 40 * ky * up, 16 * kx, 40 * ky * up); c.fillStyle = 'rgba(20,8,6,.4)'; c.fillRect(cx, base - 40 * ky * up, 8 * kx, 40 * ky * up);
      for (let j = 7; j >= 0; j--) {
        const W = half(j), H = 62 + j * 3, p = snPop((t - 90 - (7 - j) * 130) / 520);
        if (p <= 0) continue;
        const pic = snPic('bough' + j, 2 * W + 24, H + 24, 3, g => {
          const R = fxRand(91 + j), X = W + 12, N = 170 + j * 62, tone = [[13, 58, 40], [22, 88, 58], [34, 118, 76], [62, 152, 98]];
          const low = u => H + 8 - Math.abs(Math.sin(u * (2.6 + j * .55) * Math.PI)) * 6 + (1 - u * u) * 4;
          g.fillStyle = '#0c3626'; g.beginPath(); g.moveTo(X, 4); for (let i = 0; i <= 40; i++) { const u = 1 - i / 20; g.lineTo(X + u * W * .97, low(u) - 5); } g.closePath(); g.fill();
          for (let i = 0; i < N; i++) {   // needles, from the trunk out to the tips
            const s = Math.sqrt(i / N), u = R() * 2 - 1, x = X + u * W * s * .97, y = 6 + (low(u) - 8) * s, a = Math.atan2(1, u * 1.5) + (R() - .5) * .7, l = 7 + R() * 6;
            const k = Math.max(0, Math.min(3, Math.floor(s * 2.2 + R() * 1.4 - (u > .1 ? .9 : 0)))), snowy = s > .88 && R() < .15;
            g.strokeStyle = snowy ? 'rgba(226,241,252,.8)' : `rgb(${tone[k].join()})`; g.lineWidth = snowy ? 1.7 : 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
          }
        });
        const [x, y] = XY(0, yb(j)), pw = (2 * W + 24) * kx * p, ph = (H + 24) * ky * p;
        c.globalAlpha = fxClamp(p * 2); c.drawImage(pic, x - pw / 2, y + 16 * ky - ph, pw, ph);
      }
      // strings of beads between the lights
      c.globalAlpha = .55 * fxClamp((t - 1300) / 700); c.strokeStyle = '#ffe2a0'; c.lineCap = 'round'; c.lineWidth = 1.7 * K; c.setLineDash([.1, 4.4 * K]); c.beginPath();
      for (let j = 7; j > 0; j--) for (let i = 0; i <= 8; i++) c[i ? 'lineTo' : 'moveTo'](...spot(j, (i / 4 - 1) * .84));
      c.stroke(); c.setLineDash([]);
      st.balls.forEach(([j, u, col], i) => {
        const p = snPop((t - 1250 - i * 75) / 380); if (p <= 0) return;
        const [x, y] = spot(j, u), r = 8.4 * K * p, k = r / 17;
        c.globalAlpha = 1; c.drawImage(snBall(col, i % 3 === 1 ? 2 : 0), x - 20 * k + Math.sin(t / 1300 + i) * .8 * K, y + 2 * K, 40 * k, 54 * k);
      });
      // the lights: on one by one, then twinkling, with a wave of light climbing now and then
      const climb = ((t - 2600) % 10000 - 5200) / 1900, wave = t > 2600 ? climb : -9, cores = [];
      st.lights.forEach((l, i) => {
        const p = snPop((t - 1050 - i * 40) / 300); if (p <= 0) return;
        const [x, y0] = spot(l.j, l.u), y = y0 - l.v * ky, near = Math.exp(-Math.pow(((7.5 - l.j) / 8 - wave) * 5, 2)), b = Math.min(1.25, .62 + .3 * Math.sin(t / 1000 * l.f * 2 + l.p) + .6 * near);
        snGlow(c, l.col, x, y, (8 + 7 * b) * K * p, .95 * Math.min(1, b)); cores.push([l.col, x, y, 3.1 * K * p, b]);
      });
      cores.forEach(([col, x, y, r, b]) => { c.globalAlpha = Math.min(1, .55 + .45 * b); c.fillStyle = `rgb(${col.map(v => Math.round(v + (255 - v) * .5)).join()})`; c.beginPath(); c.arc(x, y, r, 0, SN_TAU); c.fill(); });
      // the star: it lands, then it lights
      const p = snPop((t - 1950) / 380);
      if (p > 0) {
        const [x, y] = XY(0, 316), on = fxClamp((t - 2250) / 350), beat = 1 + .1 * Math.sin(t / 900) + .35 * Math.exp(-Math.pow((wave - 1.08) * 5, 2)), R = 20 * K, burst = fxClamp((t - 2250) / 900);
        snGlow(c, [255, 212, 104], x, y, R * 3 * beat, .62 * on); snGlow(c, [255, 250, 220], x, y, R * 1.25 * beat, .6 * on);
        c.save(); c.translate(x, y); c.rotate(t / 9000); c.fillStyle = '#fff2b4'; c.globalAlpha = .42 * on; c.beginPath();
        for (let i = 0; i < 8; i++) { const a = i / 8 * SN_TAU, l = R * (i % 2 ? 1.9 : 2.7) * beat * (1 + .5 * Math.sin(burst * Math.PI)); c.moveTo(Math.cos(a - .07) * R * .5, Math.sin(a - .07) * R * .5); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.lineTo(Math.cos(a + .07) * R * .5, Math.sin(a + .07) * R * .5); }
        c.fill(); c.restore();
        if (burst > 0 && burst < 1) { c.globalAlpha = .5 * (1 - burst); c.strokeStyle = '#ffe9a0'; c.lineWidth = 2.4 * K * (1 - burst); c.beginPath(); c.arc(x, y, R * (1 + 2.6 * fxEase(burst)), 0, SN_TAU); c.stroke(); }
        const s = R * 1.1 * p * (1 + .04 * (beat - 1)); c.globalAlpha = .55 + .45 * Math.max(on, 0); c.drawImage(snStar(), x - s * 1.1, y - s * 1.15, s * 2.2, s * 2.2);
      }
      // presents and a bank of snow at its foot
      [[-84, 0, 1.25, 1500], [-52, 4, 1.05, 1620], [44, 2, 1.15, 1740]].forEach(([x, wr, s, at]) => { const q = snPop((t - at) / 360); if (q > 0) { const k = 1.15 * s * K * q; c.globalAlpha = 1; c.drawImage(snGift(wr), cx + x * kx - 14 * k, base - 4 * ky - 30 * k, 28 * k, 30 * k); } });
      c.globalAlpha = .92 * up; c.fillStyle = '#e9f3ff'; c.beginPath(); c.moveTo(cx - 170 * kx, base + 2); c.quadraticCurveTo(cx - 60 * kx, base - 17 * ky * up, w + 20, base - 11 * ky * up); c.lineTo(w + 20, base + 2); c.closePath(); c.fill();
      snSnow(c, st.snow, t, w, h, U, .7 * fxClamp((t - 1200) / 1400));
      c.globalAlpha = 1;
    },
  },
};
