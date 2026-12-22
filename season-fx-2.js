// Drawn profile effects for the New Years Event, party poppers and January's Seasonal Pass, in the same shape as the
// FX_DRAW entries in script.js. They use its helpers (fxRand, fxClamp, fxEase, fxRGBA, fxBlob, fxEdge) as globals.
// Every frame is worked out from t alone, so a still picture at any moment comes out the same.
const NYF = {
  TAU: 6.2832,
  party: [[255, 92, 158], [255, 207, 85], [80, 212, 255], [170, 126, 255], [122, 236, 166], [255, 250, 240]],
  // 0 to 1, always the same for the same two numbers
  hash: (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); },
  smooth: x => { x = fxClamp(x); return x * x * (3 - 2 * x); },
  // 1 near the card's edges, down to low over the text in the middle
  quiet: (x, y, w, h, low) => low + (1 - low) * fxClamp(1 - (Math.min(x / w, 1 - x / w, y / h, 1 - y / h) - .05) / .2),
  // a four-pointed glint, added to the current path
  glint(c, x, y, r) { c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); },
  // a round glow that fades out softly (two stamps, so it has no visible rim)
  glow(c, col, x, y, r, al) { const b = fxBlob(col, 128); c.globalAlpha = al * .42; c.drawImage(b, x - r, y - r, 2 * r, 2 * r); r *= .6; c.globalAlpha = al * .58; c.drawImage(b, x - r, y - r, 2 * r, 2 * r); },
  dot(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); },
  // one piece of confetti: flip (-1 to 1) is how far it has tumbled, and its back is darker
  bit(c, x, y, a, s, flip, col, al) {
    const ux = Math.cos(a) * s, uy = Math.sin(a) * s, vx = -Math.sin(a) * s * .62 * flip, vy = Math.cos(a) * s * .62 * flip, k = flip < 0 ? .68 : 1;
    c.globalAlpha = al; c.fillStyle = `rgb(${col[0] * k | 0},${col[1] * k | 0},${col[2] * k | 0})`;
    c.beginPath(); c.moveTo(x - ux - vx, y - uy - vy); c.lineTo(x + ux - vx, y + uy - vy); c.lineTo(x + ux + vx, y + uy + vy); c.lineTo(x - ux + vx, y - uy + vy); c.closePath(); c.fill();
  },
  // confetti that keeps falling from the top, starting (empty) at t0
  fall(c, bits, t, t0, w, h, s, low, most) {
    bits.forEach(b => {
      const q = (t - t0) / b.per + b.off, n = Math.floor(q), f = q - n;
      if (t < t0 || n < 1) return;
      const x = (NYF.hash(b.id, n) * 1.04 - .02 + .035 * Math.sin(t / 900 + b.p)) * w, y = (f * 1.1 - .05) * h;
      NYF.bit(c, x, y, b.p + t / 1300 * b.v, s * b.s, Math.cos(t / 420 * b.v + b.p), NYF.party[b.id % 6], most * NYF.quiet(x, y, w, h, low));
    });
  },
  bits: (R, n, per) => Array.from({ length: n }, (_, id) => ({ id, off: R(), per: per * (.75 + R() * .6), p: R() * 6.28, v: (R() < .5 ? -1 : 1) * (.7 + R() * .6), s: .7 + R() * .6 })),
  // number shapes in a 10 by 16 box
  digit(c, d, x, y, s) {
    if (d === 0) { c.moveTo(x, y + 11 * s); c.lineTo(x, y + 5 * s); c.arc(x + 5 * s, y + 5 * s, 5 * s, Math.PI, 0); c.lineTo(x + 10 * s, y + 11 * s); c.arc(x + 5 * s, y + 11 * s, 5 * s, 0, Math.PI); }
    else if (d === 2) { c.moveTo(x + .3 * s, y + 4.7 * s); c.arc(x + 5 * s, y + 4.7 * s, 4.7 * s, Math.PI, 0); c.bezierCurveTo(x + 9.7 * s, y + 9.1 * s, x + .3 * s, y + 10.7 * s, x + .3 * s, y + 16 * s); c.lineTo(x + 10 * s, y + 16 * s); }
    else { c.moveTo(x, y); c.lineTo(x + 10 * s, y); c.lineTo(x + 4 * s, y + 16 * s); }
  },
  // a mirror ball: rows of little tiles going round, some of them colored, each brighter as it turns to the light
  ball(c, x, y, r, spin) {
    const rows = r > 15 ? 7 : 5, cols = r > 15 ? 14 : 10, step = 6.2832 / cols, tint = [[255, 120, 190], [110, 222, 255], [255, 200, 90]];
    c.fillStyle = '#3a2a52'; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    for (let j = 0; j < rows; j++) {
      const a0 = -1.5708 + 3.1416 * (j + .07) / rows, a1 = -1.5708 + 3.1416 * (j + .93) / rows, am = (a0 + a1) / 2;
      for (let i = 0; i < cols; i++) {
        let b = (i * step + spin + (j % 2) * step / 2) % 6.2832; if (b > 3.1416) b -= 6.2832;
        if (Math.cos(b) < .06) continue;
        const b0 = Math.max(-1.5708, b - step * .44), b1 = Math.min(1.5708, b + step * .44);
        const lit = Math.max(0, Math.cos(am) * Math.cos(b) * .66 - Math.sin(am) * .5 - Math.cos(am) * Math.sin(b) * .42), wink = Math.pow(Math.max(0, Math.sin(b * 2.4 + i * 1.7 + j * 2.6)), 8);
        const col = tint[(i * 5 + j * 3) % 8] || [255, 232, 186], k = .28 + .72 * lit, m = Math.min(1, wink * .9 + (lit > .8 ? .35 : 0));
        c.fillStyle = `rgb(${col.map(v => (v * k * (1 - m) + 255 * m) | 0).join()})`;
        c.beginPath(); c.moveTo(x + r * Math.cos(a0) * Math.sin(b0), y + r * Math.sin(a0)); c.lineTo(x + r * Math.cos(a0) * Math.sin(b1), y + r * Math.sin(a0));
        c.lineTo(x + r * Math.cos(a1) * Math.sin(b1), y + r * Math.sin(a1)); c.lineTo(x + r * Math.cos(a1) * Math.sin(b0), y + r * Math.sin(a1)); c.closePath(); c.fill();
      }
    }
  },
  // one firework, a ms after it burst. kind: 0 peony, 1 willow, 2 ring, 3 crossette. Everything of one kind and color
  // goes down in one stroke or fill, so a burst costs about six calls.
  shell(c, kind, x, y, a, R, c1, c2, sd) {
    const LIFE = [1900, 2800, 1800, 1700][kind], q = a / LIFE;
    if (a < 0 || q >= 1) return;
    const fade = Math.pow(1 - q, 1.3), sec = a / 1000, lw = Math.max(.9, R * .016);
    NYF.glow(c, c1, x, y, R * 1.6, .34 * (1 - q) * Math.min(1, a / 90));
    if (a < 180) { const f = R * .34; c.globalAlpha = .7 * (1 - a / 180); c.drawImage(fxBlob([255, 250, 230], 64), x - f, y - f, 2 * f, 2 * f); }
    c.lineCap = 'round'; c.lineWidth = lw;
    const out = (ms, T, p) => 1 - Math.pow(1 - fxClamp(ms / T), p);
    if (kind === 0) {
      const s1 = out(a, 1000, 3), s0 = out(a - 130, 1000, 3), g = R * .2 * sec * sec;
      [0, 1].forEach(k => {
        const col = k ? c2 : c1;
        c.beginPath();
        for (let i = k; i < 34; i += 2) { const z = 1 - 2 * (i + .5) / 34, r = Math.sqrt(1 - z * z), th = i * 2.39996 + sd, dx = Math.cos(th) * r * R, dy = Math.sin(th) * r * R; c.moveTo(x + dx * s0, y + dy * s0 + g * .8); c.lineTo(x + dx * s1, y + dy * s1 + g); }
        c.strokeStyle = fxRGBA(col, 1); c.globalAlpha = .75 * fade; c.stroke();
        c.beginPath();
        for (let i = k; i < 34; i += 2) { const z = 1 - 2 * (i + .5) / 34, r = Math.sqrt(1 - z * z), th = i * 2.39996 + sd; NYF.dot(c, x + Math.cos(th) * r * R * s1, y + Math.sin(th) * r * R * s1 + g, lw * 1.5 * (1 - q * .5)); }
        c.fillStyle = a < 420 ? 'rgb(255,250,235)' : fxRGBA(col, 1); c.globalAlpha = fade; c.fill();
      });
    } else if (kind === 1) {
      const at = (i, ms) => { ms = Math.max(0, ms); const th = i / 22 * 6.2832 + sd, v = .55 + .45 * NYF.hash(i, sd), s = out(ms, 1500, 2.2) * v * R; return [x + Math.cos(th) * s, y + Math.sin(th) * s * .85 + R * .3 * (ms / 1000) * (ms / 1000)]; };
      [[0, 260, .95, 1.1], [260, 560, .55, 1], [560, 980, .24, .8]].forEach(([n0, n1, al, wd]) => {
        c.beginPath();
        for (let i = 0; i < 22; i++) { c.moveTo(...at(i, a - n0)); c.lineTo(...at(i, a - (n0 + n1) / 2)); c.lineTo(...at(i, a - n1)); }
        c.strokeStyle = fxRGBA(n0 ? [255, 176, 72] : [255, 222, 140], 1); c.lineWidth = lw * wd; c.globalAlpha = al * fade; c.stroke();
      });
    } else if (kind === 2) {
      const s1 = out(a, 900, 2.6), s0 = out(a - 100, 900, 2.6), g = R * .14 * sec * sec, ca = Math.cos(sd), sa = Math.sin(sd);
      c.beginPath();
      for (let i = 0; i < 26; i++) { const th = i / 26 * 6.2832, ex = Math.cos(th) * R, ey = Math.sin(th) * R * .42, dx = ex * ca - ey * sa, dy = ex * sa + ey * ca; c.moveTo(x + dx * s0, y + dy * s0 + g); c.lineTo(x + dx * s1, y + dy * s1 + g); }
      c.strokeStyle = fxRGBA(c1, 1); c.lineWidth = lw * 1.7; c.globalAlpha = fade; c.stroke();
      c.beginPath();
      for (let i = 0; i < 14; i++) { const th = i * 2.39996 + sd, r = Math.sqrt((i + .5) / 14) * R * .5; c.moveTo(x + Math.cos(th) * r * s0 * .8, y + Math.sin(th) * r * s0 * .8 + g); c.lineTo(x + Math.cos(th) * r * s1, y + Math.sin(th) * r * s1 + g); }
      c.strokeStyle = fxRGBA(c2, 1); c.lineWidth = lw * 1.2; c.stroke();
    } else {
      const m = out(Math.min(a, 560), 700, 2.2), g = R * .16 * sec * sec, b = fxClamp((a - 560) / 520), e = 1 - Math.pow(1 - b, 2.4);
      c.beginPath();
      for (let i = 0; i < 7; i++) {
        const th = i / 7 * 6.2832 + sd, px = x + Math.cos(th) * R * .72 * m, py = y + Math.sin(th) * R * .72 * m + g;
        if (a < 560) { const n = out(a - 170, 700, 2.2); c.moveTo(x + Math.cos(th) * R * .72 * n, y + Math.sin(th) * R * .72 * n + g); c.lineTo(px, py); }
        else for (let k = 0; k < 4; k++) { const t2 = th + .785 + k * 1.5708, d = R * .34; c.moveTo(px + Math.cos(t2) * d * Math.max(0, e - .4), py + Math.sin(t2) * d * Math.max(0, e - .4)); c.lineTo(px + Math.cos(t2) * d * e, py + Math.sin(t2) * d * e); }
      }
      c.strokeStyle = fxRGBA(a < 560 ? [255, 240, 205] : c1, 1); c.lineWidth = lw * 1.4; c.globalAlpha = fade; c.stroke();
    }
  },
  // frost for a card this size, grown one small step at a time: tips creep forward, put out side needles at 60 degrees and
  // stop where they meet another crystal. Gives every line in the order it grew (cuts: how many there are after each step).
  frost(seed, w, h) {
    const R = fxRand(seed), S = Math.min(w, h), u = Math.max(.8, Math.min(1.7, S / 270)), d = 3.1 * u, cell = 2.7 * u, gw = Math.ceil(w / cell) + 1, gh = Math.ceil(h / cell) + 1, grid = new Uint16Array(gw * gh), lines = [], cuts = [0], knots = [], big = S * .6 / d;
    let tips = [], id = 0;
    const put = (x, y, a, left, at, lv, up, turn) => tips.push({ x, y, a, left, n: 0, at, lv, up, turn, id: ++id % 65535 });
    [[0, 0, .785], [w, 0, 2.356], [w, h, -2.356], [0, h, -.785]].forEach(([x, y, a]) => {
      put(x, y, a + (R() - .5) * .3, big * (.8 + R() * .35), R() * 5, 0, 0, (R() < .5 ? -1 : 1) * (.006 + R() * .012));
      [-1, 1].forEach(s => put(x, y, a + s * (.5 + R() * .16), big * (.62 + R() * .3), 2 + R() * 9, 0, 0, s * (.004 + R() * .012)));
    });
    const many = Math.round(2 * (w + h) / (S * .125));
    for (let i = 0; i < many; i++) { const e = fxEdge((i + .2 + R() * .6) / many, w, h, 0), a = e[0] <= 0 ? 0 : e[0] >= w ? 3.1416 : e[1] <= 0 ? 1.5708 : -1.5708; put(e[0], e[1], a + (R() - .5) * 1, big * (.14 + R() * .3), 8 + R() * 40, 0, 0, (R() - .5) * .05); }
    for (let s = 0; s < 150 && tips.length; s++) {
      const now = tips; tips = [];
      for (const p of now) {
        if (s < p.at) { tips.push(p); continue; }
        const x = p.x + Math.cos(p.a) * d, y = p.y + Math.sin(p.a) * d, gx = Math.floor(x / cell), gy = Math.floor(y / cell), at = gx < 0 || gy < 0 || gx >= gw || gy >= gh ? -1 : gy * gw + gx, own = at < 0 ? 0 : grid[at];
        if (own && own !== p.id && own !== p.up) continue;
        if (at >= 0) grid[at] = p.id;
        lines.push([p.x, p.y, x, y, p.lv + (Math.min(x, w - x, y, h - y) > S * .11 ? 3 : 0)]);
        p.x = x; p.y = y; p.a += p.turn; p.n++; p.left--;
        if (p.lv < 2 && p.n > 1 && p.n % 2 === 0) {
          const L = p.lv ? Math.min(p.left * .55, 3.4) : Math.min(p.left * .6, 3 + p.n * .75);
          [-1, 1].forEach(k => { if (L > .6) put(x, y, p.a + k * 1.047, L * (.65 + R() * .55), s + 1, p.lv + 1, p.id, -k * .014); });
          if (!p.lv && R() < .16) knots.push([x, y]);
        }
        if (p.left > 0) tips.push(p);
      }
      cuts.push(lines.length);
    }
    return { u, lines, cuts, knots: knots.slice(0, 18) };
  },
};

export const FX = {
  // Ball Drop: a mirror ball slides down its pole at the side and lands, then 2027 lights up along the bottom with a
  // soft burst. After that the ball turns and glitters, and a little confetti comes down.
  'ny-balldrop': {
    intro: 2600, still: 6400,
    make: R => ({
      bits: NYF.bits(R, 26, 8500),
      burst: Array.from({ length: 36 }, () => ({ a: R() * 6.28, v: .3 + R() * .7, s: .6 + R() * .9 })),
      glints: Array.from({ length: 6 }, () => ({ a: R() * 6.28, d: Math.sqrt(R()) * .8, p: R() * 6.28, f: .6 + R() * .5 })),
    }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), LAND = 1600, r = Math.max(9, Math.min(38, S * .092)), px = w - Math.max(r * 1.6, w * .095), dh = Math.max(20, Math.min(76, S * .19)), ds = dh / 16, gap = 4.6 * ds;
      const gy = h - Math.max(7, S * .04), tw = 40 * ds + 3 * gap, x0 = Math.max(6, (px - r * 1.35 - tw) / 2), y0 = gy - dh, top = -r * 1.2, end = gy - Math.max(r, dh * .5), by = top + (end - top) * NYF.smooth(t / LAND), k = fxClamp(t / 350), lw = 3 * ds;
      NYF.fall(c, st.bits, t, LAND + 100, w, h, Math.max(2.2, S * .011), .4, .85);
      // the pole, with a row of small lights that come on as the ball goes by
      c.globalAlpha = .75 * k; c.fillStyle = '#6f7690'; c.fillRect(px - S * .006, 0, S * .012, gy); c.fillStyle = '#cfd6ea'; c.fillRect(px - S * .006, 0, S * .004, gy);
      c.fillStyle = '#4b4f66'; c.beginPath(); c.moveTo(px - r * .9, gy + 3); c.lineTo(px - r * .5, gy - S * .02); c.lineTo(px + r * .5, gy - S * .02); c.lineTo(px + r * .9, gy + 3); c.closePath(); c.fill();
      for (let i = 0; i < 12; i++) {
        const y = h * .03 + (end - h * .03) * i / 12, on = NYF.smooth((by - y) / (r * 2));
        c.globalAlpha = k * (.2 + on * (.5 + .2 * Math.sin(t / 800 - i * .7))); c.fillStyle = '#ffd98a';
        c.beginPath(); NYF.dot(c, px - S * .022, y, S * .0065); NYF.dot(c, px + S * .022, y, S * .0065); c.fill();
      }
      // the soft burst when it lands
      const q = (t - LAND) / 1300, mx = x0 + tw / 2, my = y0 + dh / 2;
      if (q > 0 && q < 1) {
        const f = S * (.35 + .45 * fxEase(q));
        c.globalAlpha = .4 * (1 - q) * Math.min(1, q * 8); c.drawImage(fxBlob([255, 196, 96], 128), mx - f * 1.3, my - f, f * 2.6, f * 2);
        [[255, 236, 180], [255, 190, 80], [255, 130, 180]].forEach((col, j) => {
          c.beginPath();
          st.burst.forEach((s, i) => { if (i % 3 !== j) return; const d = S * .52 * s.v * fxEase(q); NYF.glint(c, mx + Math.cos(s.a) * d * 1.25, my + Math.sin(s.a) * d + S * .1 * q * q, S * .032 * s.s * (1 - q * .6)); });
          c.fillStyle = fxRGBA(col, 1); c.globalAlpha = Math.pow(1 - q, 1.2); c.fill();
        });
      }
      // the year: dark tubes first, then each number lights up, with bulbs along it
      c.lineJoin = 'round'; c.lineCap = 'round';
      const dim = NYF.smooth((t - 900) / 600);
      [2, 0, 2, 7].forEach((d, i) => {
        const on = NYF.smooth((t - LAND - i * 140) / 380), x = x0 + i * (10 * ds + gap), glow = .82 + .18 * Math.sin(t / 1100 - i * .8);
        const path = () => { c.beginPath(); NYF.digit(c, d, x, y0, ds); };
        path(); c.globalAlpha = .5 * dim * (1 - on); c.strokeStyle = '#6a5a45'; c.lineWidth = lw; c.stroke();
        if (!on) return;
        c.globalAlpha = .16 * on * glow; c.strokeStyle = '#ffb347'; c.lineWidth = lw * 2.7; c.stroke();
        c.globalAlpha = .92 * on; c.strokeStyle = '#c9822a'; c.lineWidth = lw * 1.12; c.stroke();
        c.strokeStyle = '#ffcb62'; c.globalAlpha = on * glow; c.lineWidth = lw * .8; c.stroke();
        c.setLineDash([.01, lw * .95]); c.strokeStyle = '#fffbe8'; c.lineWidth = lw * .46; c.stroke(); c.setLineDash([]);
      });
      // the ball
      NYF.glow(c, [255, 200, 112], px, by, r * 3.3, k * (.56 + .07 * Math.sin(t / 900)));
      c.globalAlpha = 1; NYF.ball(c, px, by, r, t / 2600);
      st.glints.forEach(s => {
        const a = Math.pow(Math.max(0, Math.sin(t / 1000 * s.f * 2 + s.p)), 3), y = by + Math.sin(s.a) * s.d * r;
        if (a < .02) return;
        c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); NYF.glint(c, px + Math.cos(s.a) * s.d * r, y, r * (.24 + .36 * a)); c.fill();
      });
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Confetti Cannons: two little cannons roll in at the bottom corners and fire, and the confetti flutters down over the
  // card. Then a light fall goes on, and every few seconds one of them gives a small puff.
  'ny-cannons': {
    intro: 2300, still: 3000,
    make: R => {
      const shot = (n, lo, hi, far) => Array.from({ length: n }, (_, i) => ({ up: lo + R() * (hi - lo), far: .03 + Math.pow(R(), .8) * far, k: 2.1 + R() * .8, g: .13 + R() * .07, p: R() * 6.28, v: (R() < .5 ? -1 : 1) * (.7 + R() * .7), s: .8 + R() * .7, c: i % 6 }));
      return { shots: [shot(46, .3, .95, .66), shot(46, .3, .95, .66)], puff: shot(14, .16, .4, .3), bits: NYF.bits(R, 24, 9000) };
    },
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), L = Math.max(24, Math.min(84, S * .23)), size = Math.max(2.6, S * .0135), ANG = 1.02, roll = 1 - fxEase(t / 420);
      NYF.fall(c, st.bits, t, 1500, w, h, size * .85, .35, .8);
      // everything a shot throws: pushed out fast, slowed by the air, then drifting down
      const fire = (list, side, a, most) => {
        if (a < 0 || a > 6.2) return;
        const mx = L * .34 + Math.cos(ANG) * L * .95, my = h - L * .3 - Math.sin(ANG) * L * .95;
        list.forEach(p => {
          const e = 1 - Math.exp(-p.k * a), x0 = mx + p.far * w * e + Math.sin(a * 2.1 + p.p) * S * .02 * Math.min(1, a), y = my - p.up * h * e + p.g * h * Math.max(0, a - e / p.k);
          if (y > h + 8) return;
          const x = side ? w - x0 : x0;
          NYF.bit(c, x, y, p.p + a * 2.4 * p.v, size * p.s, Math.cos(a * 5 * p.v + p.p), NYF.party[p.c], fxClamp(a * 12) * fxClamp((6.2 - a) / 1.2) * most * (a < 1.2 ? 1 : NYF.quiet(x, y, w, h, 1 - .68 * fxClamp((a - 1.2) / 1.3))));
        });
      };
      const SHOT = [480, 700], cyc = 4600, n = Math.floor((t - 5600) / cyc), late = t - 5600 - n * cyc;
      SHOT.forEach((at, side) => fire(st.shots[side], side, (t - at) / 1000, .95));
      for (let k = Math.max(0, n - 1); k <= n; k++) fire(st.puff, k % 2, (t - 5600 - k * cyc) / 1000, .9);
      [0, 1].forEach(side => {
        const since = Math.min(t >= SHOT[side] ? t - SHOT[side] : 1e9, n >= 0 && n % 2 === side ? late : 1e9), big = t < 5600, kick = since < 420 ? Math.pow(1 - since / 420, 2) * L * (big ? .2 : .1) : 0;
        c.save();
        if (side) { c.translate(w, 0); c.scale(-1, 1); }
        // smoke at the mouth
        if (since < 900) { const q = since / 900; for (let i = 0; i < 4; i++) { const d = L * (1.05 + (.25 + i * .22) * fxEase(q)), f = L * (big ? .34 : .2) * (.5 + q) * (1 - i * .1); c.globalAlpha = .4 * (1 - q); c.drawImage(fxBlob([232, 226, 246], 64), L * .34 + Math.cos(ANG + (i % 2 ? .16 : -.1)) * d - f, h - L * .3 - Math.sin(ANG + (i % 2 ? .16 : -.1)) * d - f, 2 * f, 2 * f); } }
        c.globalAlpha = 1; c.translate(L * .34 - roll * L * 1.4, h - L * .3); c.save(); c.rotate(-ANG); c.translate(-kick, 0);
        const box = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0] * L, p[1] * L) : c.moveTo(p[0] * L, p[1] * L))); c.closePath(); c.fill(); };
        c.fillStyle = '#ffc94d'; c.beginPath(); c.arc(-.16 * L, 0, .15 * L, 0, 6.2832); c.fill();
        box([[-.16, -.16], [.82, -.21], [.82, .21], [-.16, .16]], side ? '#2f8fe8' : '#8a45ee');
        box([[.06, -.172], [.24, -.181], [.4, .189], [.22, .18]], '#ff5c9e'); box([[.42, -.19], [.6, -.199], [.76, .207], [.58, .198]], '#ff5c9e');
        box([[-.16, .05], [.82, .07], [.82, .21], [-.16, .16]], 'rgba(20,6,50,.28)'); box([[-.12, -.11], [.8, -.15], [.8, -.1], [-.12, -.07]], 'rgba(255,255,255,.4)');
        box([[.78, -.25], [.94, -.25], [.94, .25], [.78, .25]], '#ffc94d'); box([[.78, .08], [.94, .08], [.94, .25], [.78, .25]], '#c98a1e'); c.fillStyle = '#2a1440'; c.beginPath(); c.ellipse(.94 * L, 0, .05 * L, .2 * L, 0, 0, 6.2832); c.fill();
        c.restore();
        // the wheel
        c.fillStyle = '#4a2a86'; c.beginPath(); c.arc(0, L * .06, L * .23, 0, 6.2832); c.fill(); c.strokeStyle = '#ffc94d'; c.lineWidth = L * .05; c.stroke();
        c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 1.047 - roll * 5; c.moveTo(Math.cos(a) * L * .2, L * .06 + Math.sin(a) * L * .2); c.lineTo(-Math.cos(a) * L * .2, L * .06 - Math.sin(a) * L * .2); } c.lineWidth = L * .035; c.stroke();
        c.restore();
      });
      c.globalAlpha = 1;
    },
  },
  // Sparklers: two lights swoop in drawing loops, then settle on sparklers in the bottom corners that go on burning
  'ny-sparklers': {
    intro: 2500, still: 5200,
    make: R => ({ seed: 1 + Math.floor(R() * 900), sp: Array.from({ length: 58 }, () => ({ per: 460 + R() * 420, off: R() })), em: Array.from({ length: 9 }, () => ({ per: 1500 + R() * 1200, off: R(), vx: R() - .35, vy: .4 + R() * .6, s: .5 + R() * .7 })) }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), len = Math.max(30, S * .3), GO = 1950, z = Math.max(.75, Math.min(1.7, S / 280));
      c.lineCap = 'round'; c.lineJoin = 'round';
      [0, 1].forEach(side => {
        const X = x => (side ? w - x : x), tx = w * .05 + len * .4, ty = h - len * .86, A = [-.06 * w, .7 * h], B = [.3 * w, .05 * h], D = [.72 * w, .5 * h];
        // where the light is, u (0 to 1) of the way along: a long curve with two loops in it that ends on the sparkler
        const at = u => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, d = 3 * v * u * u, e = u * u * u, l = S * .15 * Math.sin(u * 3.1416), f = u * 12.5664 - 1.2; return [a * A[0] + b * B[0] + d * D[0] + e * tx + Math.cos(f) * l, a * A[1] + b * B[1] + d * D[1] + e * ty + Math.sin(f) * l * .9]; };
        const u1 = NYF.smooth(t / GO), u0 = NYF.smooth((t - 620) / GO), head = at(u1);
        // the stick fades in as its light arrives
        const k = NYF.smooth((t - GO * .72) / 500);
        if (k > 0) {
          const bx = w * .05 - len * .02, bb = h + 6, mx = bx + (tx - bx) * .42, my = bb + (ty - bb) * .42;
          c.globalAlpha = k; c.strokeStyle = '#a8a3b4'; c.lineWidth = 1.3 * z; c.beginPath(); c.moveTo(X(bx), bb); c.lineTo(X(mx), my); c.stroke();
          c.strokeStyle = '#57505f'; c.lineWidth = 2.8 * z; c.beginPath(); c.moveTo(X(mx), my); c.lineTo(X(tx), ty); c.stroke();
          c.strokeStyle = '#ff8b3a'; c.lineWidth = 2.4 * z; c.beginPath(); c.moveTo(X(tx - (tx - mx) * .16), ty + (my - ty) * .16); c.lineTo(X(tx), ty); c.stroke();
        }
        // the trail of light behind it, thinner and dimmer toward its end
        if (u1 - u0 > .004) for (let j = 0; j < 6; j++) {
          c.beginPath();
          for (let i = 0; i <= 5; i++) { const p = at(u0 + (u1 - u0) * (j + i / 5) / 6); i ? c.lineTo(X(p[0]), p[1]) : c.moveTo(X(p[0]), p[1]); }
          const f = (j + 1) / 6;
          c.strokeStyle = side ? '#ff7fc0' : '#ff9a3c'; c.lineWidth = (2 + 6 * f) * z; c.globalAlpha = .22 * f; c.stroke();
          c.strokeStyle = '#fff0c8'; c.lineWidth = (.6 + 1.7 * f) * z; c.globalAlpha = .95 * f; c.stroke();
        }
        // the glow, slowly breathing
        const lit = fxClamp(t / 200), gl = S * (.3 + .012 * Math.sin(t / 430 + side * 2)), co = S * .055;
        NYF.glow(c, [255, 152, 58], X(head[0]), head[1], gl * 1.25, .46 * lit);
        // sparks shoot out from where the light was when each one left it. Three strokes: fresh, cooling, nearly out
        const cr = [], paths = [[], [], []];
        st.sp.forEach((s, i) => {
          const q = t / s.per + s.off, n = Math.floor(q), f = q - n, born = t - f * s.per;
          if (born < 40) return;
          const o = born < GO ? at(NYF.smooth(born / GO)) : [tx, ty], a = NYF.hash(i + side * 61 + st.seed, n) * 6.2832, R = S * (.05 + .155 * NYF.hash(n + st.seed, i + side * 17)), d1 = R * fxEase(f * 1.1), d0 = Math.max(0, d1 - R * .5 * (1 - f)), g = S * .045 * f * f, x = X(o[0]);
          paths[f < .34 ? 0 : f < .68 ? 1 : 2].push(x + Math.cos(a) * d0, o[1] + Math.sin(a) * d0 + g * .7, x + Math.cos(a) * d1, o[1] + Math.sin(a) * d1 + g);
          if (i % 5 === 0 && f > .3) cr.push(x + Math.cos(a) * d1, o[1] + Math.sin(a) * d1 + g, S * .019 * Math.sin(f * 3.1416));
        });
        [['#fff6da', 1.5, .95], ['#ffcc6a', 1.2, .85], ['#ff9440', 1, .5]].forEach(([col, lw, al], j) => { const p = paths[j]; if (!p.length) return; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.strokeStyle = col; c.lineWidth = lw * z; c.globalAlpha = al; c.stroke(); });
        c.beginPath(); for (let i = 0; i < cr.length; i += 3) NYF.glint(c, cr[i], cr[i + 1], cr[i + 2]); c.fillStyle = '#fff1c4'; c.globalAlpha = .9; c.fill();
        c.globalAlpha = lit; c.drawImage(fxBlob([255, 248, 224], 64), X(head[0]) - co, head[1] - co, 2 * co, 2 * co);
        // a few embers drop off once it's burning in place
        c.beginPath();
        st.em.forEach(e => { const q = t / e.per + e.off, f = q - Math.floor(q); if (t - f * e.per < GO) return; NYF.dot(c, X(tx + e.vx * S * .2 * f), ty - e.vy * S * .1 * f + S * .3 * f * f, 1.5 * z * e.s * (1 - f)); });
        c.fillStyle = '#ffb04e'; c.globalAlpha = .9; c.fill();
      });
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Grand Finale: sparks fan up from the corners, a volley of different shells opens (peonies, a gold willow, rings and
  // crossettes), and then another rocket goes up high every couple of seconds
  'ny-finale': {
    intro: 2600, still: 2800,
    make: R => ({ seed: 1 + Math.floor(R() * 900), fan: Array.from({ length: 7 }, (_, i) => ({ a: .42 + i * .16 + R() * .08, v: .6 + R() * .4 })) }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), RISE = 640, P = NYF.party, base = Math.min(S * .3, 150);
      const one = (at, x, y, kind, R, a, b, sd) => {
        const age = t - at;
        if (age < 0) return;
        if (age < RISE) {   // on its way up, with a short tail
          const e = fxEase(age / RISE), y1 = h + 12 + (y - h - 12) * e, tail = S * .13 * (1 - e * .75), sx = x + (w / 2 - x) * .06 * (1 - e);
          c.lineCap = 'round'; c.strokeStyle = '#ffd48a'; c.lineWidth = Math.max(1.2, S * .007); c.globalAlpha = .85; c.beginPath(); c.moveTo(sx, y1); c.lineTo(sx, y1 + tail * .45); c.stroke();
          c.globalAlpha = .35; c.beginPath(); c.moveTo(sx, y1 + tail * .45); c.lineTo(sx, y1 + tail); c.stroke();
        } else NYF.shell(c, kind, x, y, age - RISE, R, a, b, sd);
      };
      if (t > 0 && t < 1500) {   // the fans
        const q = t / 1500;
        c.lineCap = 'round'; c.beginPath();
        [0, 1].forEach(side => st.fan.forEach(f => { const d1 = S * .85 * f.v * fxEase(q * 1.15), d0 = S * .85 * f.v * fxEase(q * 1.15 - .24), g = S * .2 * q * q, dx = Math.cos(f.a), dy = Math.sin(f.a), X = x => (side ? w - x : x); c.moveTo(X(dx * d0), h - dy * d0 + g); c.lineTo(X(dx * d1), h - dy * d1 + g); }));
        c.strokeStyle = '#ffd27a'; c.lineWidth = Math.max(1.2, S * .008); c.globalAlpha = Math.pow(1 - q, 1.2) * .95; c.stroke();
      }
      [[120, .22, .3, 0, 1, 0, 5], [420, .8, .2, 2, .9, 2, 1], [1180, .54, .15, 1, 1.25, 1, 1], [1000, .14, .12, 3, .9, 1, 3], [1460, .85, .36, 0, 1, 3, 2], [1620, .24, .24, 2, .95, 0, 1]].forEach(([at, x, y, kind, k, a, b], i) => one(at, x * w, y * h, kind, base * k, P[a], P[b], .5 + i * 1.3));
      const GAP = 2200, T0 = 3500;
      for (let k = Math.max(0, Math.floor((t - T0 - 3500) / GAP)); k <= Math.floor((t - T0) / GAP); k++) {
        const r = i => NYF.hash(st.seed + k, i), a = Math.floor(r(1) * 5);
        one(T0 + k * GAP + r(2) * 300, (.12 + .76 * r(3)) * w, (.08 + .16 * r(4)) * h, [0, 1, 2, 3, 0, 2, 1][k % 7], base * (.62 + .3 * r(5)), P[a], P[(a + 1 + Math.floor(r(6) * 4)) % 5], r(7) * 6.28);
      }
      c.globalAlpha = 1; c.lineCap = 'butt';
    },
  },
  // Streamer Storm: long paper ribbons unroll from the top, twisting as they go, and then sway there
  'ny-streamers': {
    intro: 2300, still: 5200,
    make: R => ({
      // where each hangs, how far down it reaches, and whether it's a coil (1) or a flat twisting band (0)
      rib: [[.018, .78, 1], [.07, .2, 0], [.125, .27, 1], [.2, .2, 0], [.285, .27, 1], [.4, .1, 0], [.52, .15, 1], [.64, .13, 0], [.735, .34, 1], [.81, .52, 0], [.88, .7, 1], [.935, .9, 0], [.985, .62, 1]].map(([x, len, coil], i) => ({ x: x + (R() - .5) * .012, len: len * (.9 + R() * .2), coil, d: .05 + R() * .45, p: R() * 6.28, tw: .8 + R() * .4, wd: .8 + R() * .4, c: (i * 5 + 1) % 6, al: x > .33 && x < .7 ? .6 : .95 })),
      curls: Array.from({ length: 6 }, (_, id) => ({ id, off: R(), per: 9000 + R() * 5000, p: R() * 6.28, c: Math.floor(R() * 6) })), bits: NYF.bits(R, 14, 9500),
    }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), W = Math.max(3, Math.min(11, S * .028));
      NYF.fall(c, st.bits, t, 900, w, h, Math.max(2.2, S * .011), .35, .8);
      const dark = v => `rgb(${v.map(n => n * .62 | 0).join()})`, lite = v => `rgb(${v.join()})`;
      // a ribbon along a line of points: the parts that face you, over the parts that show its back
      const ribbon = (pt, n, wide, col, al) => {
        const F = [], B = [];
        let a = pt(0);
        for (let i = 1; i <= n; i++) { const b = pt(i / n), m = (a[2] + b[2]) / 2; (m > 0 ? F : B).push(a, b); a = b; }
        [[B, dark(col)], [F, lite(col)]].forEach(([l, f]) => { if (!l.length) return; c.beginPath(); for (let i = 0; i < l.length; i += 2) { const p = l[i], q = l[i + 1], g = v => (Math.abs(v) < .16 ? .16 * (v < 0 ? -1 : 1) : v) * wide; c.moveTo(p[0] - g(p[2]), p[1] - .4); c.lineTo(p[0] + g(p[2]), p[1] - .4); c.lineTo(q[0] + g(q[2]), q[1] + .4); c.lineTo(q[0] - g(q[2]), q[1] + .4); c.closePath(); } c.fillStyle = f; c.globalAlpha = al; c.fill(); });
      };
      // a coiled one: every half turn is a slanted band, the front ones light and the ones behind dark
      const coil = (cx, L, wd, ph, col, al) => {
        const hp = wd * 1.75, H = wd * 1.25, n0 = Math.floor(ph), f = ph - n0, side = y => wd * 1.05 * fxClamp((L - y) / (hp * 1.6));
        [1, 0].forEach(back => {
          c.beginPath();
          for (let k = -3; (k + f) * hp < L; k++) {
            if ((((k - n0) % 2) + 2) % 2 !== back) continue;
            const y0 = (k + f) * hp, y1 = y0 + hp, m = back ? -1 : 1, x0 = cx(y0) - m * side(y0), x1 = cx(y1) + m * side(y1), g = H * (.35 + .65 * fxClamp((L - y0) / (hp * 2))), e = hp * .36;
            c.moveTo(x0, y0); c.bezierCurveTo(x0, y0 + e, x1, y1 - e, x1, y1); c.lineTo(x1, y1 + g); c.bezierCurveTo(x1, y1 + g - e, x0, y0 + g + e, x0, y0 + g); c.closePath();
          }
          c.fillStyle = back ? dark(col) : lite(col); c.globalAlpha = al; c.fill();
        });
      };
      st.rib.forEach(r => {
        const k = fxEase((t / 1000 - r.d) / 1.55), L = r.len * h * k, col = NYF.party[r.c], wd = W * r.wd;
        if (L < 1) return;
        const sway = v => (Math.sin(t / 1250 + r.p + v * 2.4) * .65 + Math.sin(t / 1900 + r.p * 2 + v * 4.1) * .35) * S * .05 * Math.pow(fxClamp(v), 1.3) * r.len / .7;
        if (r.coil) { coil(y => r.x * w + sway(y / L), L * (1 + .05 * Math.sin(t / 700 + r.p) * k * r.len), wd, t / 1500 * r.tw + r.p, col, r.al); return; }
        const pt = v => { const y = v * L; return [r.x * w + sway(v), y, Math.cos(y / (wd * 3.6) * r.tw + r.p + .5 * Math.sin(t / 1700 + r.p + v * 2))]; };
        ribbon(pt, Math.max(6, Math.round(L / (wd * 1.5))), wd, col, r.al);
        // the roll at its end, smaller the more of it has come off
        const e = pt(1), q = wd * (.95 + 1.9 * (1 - k)), cx = e[0] + q * .55, cy = e[1] + q * .5;
        c.globalAlpha = r.al; c.fillStyle = dark(col); c.beginPath(); c.arc(cx, cy, q, 0, 6.2832); c.fill();
        c.strokeStyle = lite(col); c.lineWidth = Math.max(1, q * .34); c.beginPath(); c.arc(cx, cy, q * .82, 0, 6.2832); c.moveTo(cx + q * .3, cy); c.arc(cx, cy, q * .3, 0, 4.4); c.stroke();
      });
      // loose curls that came off, tumbling down now and then
      st.curls.forEach(s => {
        const q = (t - 700) / s.per + s.off, n = Math.floor(q), f = q - n;
        if (t < 700 || n < 1) return;
        const x = (NYF.hash(s.id + 40, n) < .5 ? .04 + .24 * NYF.hash(s.id, n) : .72 + .24 * NYF.hash(s.id, n)) * w + Math.sin(t / 1000 + s.p) * S * .03, y = (f * 1.3 - .2) * h, a = Math.sin(t / 1500 + s.p) * .7 + .3, l = S * .16;
        ribbon(v => [x + Math.sin(a) * l * v + Math.sin(v * 9 + t / 600) * W * .5, y + Math.cos(a) * l * v, Math.cos(v * 11 + s.p + t / 700)], 10, W * .62, NYF.party[s.c], .85);
      });
      c.globalAlpha = 1;
    },
  },
  // Blizzard: a hard wind from the left. Snow streaks race past in gusts and clouds of it roll along, and it piles up
  // against the right side of the card, with more blowing off the top of the drift.
  'ic-blizzard': {
    intro: 2400, still: 7600,
    make: R => ({
      str: Array.from({ length: 104 }, (_, id) => ({ id, near: id % 3 === 0, off: R(), v: (id % 3 ? .6 : .85) + R() * .45, s: .6 + R() * .8 })),
      fl: Array.from({ length: 13 }, (_, i) => ({ id: i + 100, off: R(), v: .52 + R() * .2, p: R() * 6.28, s: .7 + R() * .7 })),
      gust: Array.from({ length: 5 }, (_, i) => ({ id: i + 200, off: R(), v: .17 + R() * .1 })),
      spin: Array.from({ length: 16 }, () => ({ off: R(), v: .42 + R() * .3, k: R(), j: R() < .5 ? 0 : 1 })),
      p: R() * 6.28,
    }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), T = t / 1000, z = Math.max(.7, Math.min(1.7, S / 280));
      // how far the air has come (never backwards) and how hard it's blowing right now
      const air = T + .4 * Math.sin(.9 * T) + .15 * Math.sin(1.73 * T + 1) - .12622, wind = 1 + .36 * Math.cos(.9 * T) + .26 * Math.cos(1.73 * T + 1);
      st.gust.forEach(g => {
        const q = g.off + g.v * air, n = Math.floor(q), f = q - n, r = NYF.hash(g.id, n), y = (r < .5 ? .02 + r * .36 : .5 + r * .5) * h;
        c.globalAlpha = .2 * Math.sin(f * 3.1416) * fxClamp(T / 1.2); c.drawImage(fxBlob([178, 204, 236], 128), (f * 2.1 - 1.05) * w, y - S * .2, w * 1.05, S * .4);
      });
      const bins = [[], [], [], [], [], []];
      st.str.forEach(s => {
        const q = s.off + s.v * air, n = Math.floor(q), f = q - n;
        if (n < 1) return;
        const x = (f * 1.4 - .1) * w, y = (NYF.hash(s.id, n) * 1.2 - .2) * h + f * w * .24 + Math.sin(T * 2.2 + s.id) * S * .006, L = 2 + s.v * s.s * wind * (30 + w * .055) * (s.near ? 1 : .75), k = NYF.quiet(x - L / 2, y, w, h, .22);
        bins[(s.near ? 3 : 0) + (k > .72 ? 2 : k > .4 ? 1 : 0)].push(x, y, L);
      });
      c.lineCap = 'round';
      bins.forEach((b, i) => {
        if (!b.length) return;
        c.beginPath(); for (let j = 0; j < b.length; j += 3) { c.moveTo(b[j] - b[j + 2], b[j + 1] - b[j + 2] * .17); c.lineTo(b[j], b[j + 1]); }
        c.strokeStyle = i < 3 ? '#a9c6e8' : '#f4f9ff'; c.lineWidth = (i < 3 ? 1 : 1.8) * z; c.globalAlpha = [.26, .45, .7, .28, .58, .92][i]; c.stroke();
      });
      st.fl.forEach(s => {
        const q = s.off + s.v * air, n = Math.floor(q), f = q - n;
        if (n < 1) return;
        const x = (f * 1.3 - .15) * w, y = (NYF.hash(s.id, n) * 1.1 - .15) * h + f * w * .2 + Math.sin(T * 1.7 + s.p) * S * .035, r = 4.6 * z * s.s;
        c.globalAlpha = .95 * NYF.quiet(x, y, w, h, .3); c.drawImage(fxBlob([240, 247, 255], 32), x - r, y - r, 2 * r, 2 * r);
      });
      // the drift: three banks, each steeper toward the side it's blown against
      const up = .84 * NYF.smooth((t - 350) / 2050) + .16 * (1 - Math.exp(-Math.max(0, t - 350) / 9000)), HI = Math.min(h * .52, S * .6);
      const bank = [[.3, 1, 2.3, .1], [.12, .68, 2.2, .072], [-.05, .38, 2.1, .045]], top = (j, x) => { const [x0, H, p, lo] = bank[j], v = fxClamp((x / w - x0) / (1 - x0)), u = x / w; return h - up * (S * lo * (1 + .4 * Math.sin(u * 6 + j * 2.1 + st.p)) + S * .011 * Math.sin(u * 19 + j * 1.7 + st.p) * (1 - v * .4) + HI * H * Math.pow(v, p) * (1 - .3 * Math.pow(v, 6))); };
      const run = (j, dy, x0) => { for (let i = 0; i <= 26; i++) { const x = (x0 + (1.02 - x0) * i / 26) * w; i ? c.lineTo(x, top(j, x) + dy) : c.moveTo(x, top(j, x) + dy); } };
      c.lineJoin = 'round';
      [['#5c7ca6', '#c2daf2'], ['#8fadd0', '#eaf4ff'], ['#c9dcef', '#ffffff']].forEach(([body, rim], j) => {
        c.beginPath(); run(j, 0, -.02); c.lineTo(w * 1.02, h + 4); c.lineTo(-w * .02, h + 4); c.closePath(); c.globalAlpha = [.86, .88, .9][j] * fxClamp(up * 6); c.fillStyle = body; c.fill();
        // wind ripples in the snow, then its lit edge
        c.beginPath(); run(j, S * .026 * (1 + j * .3) * up, .46 - j * .1); run(j, S * .058 * (1 + j * .2) * up, .62 - j * .1); c.globalAlpha = .3 * up; c.strokeStyle = ['#3d5d8a', '#6687b2', '#94b2d4'][j]; c.lineWidth = 1.3 * z; c.stroke();
        c.beginPath(); run(j, .4, -.02); c.globalAlpha = .9 * up; c.strokeStyle = rim; c.lineWidth = (1 + j * .35) * z; c.stroke();
      });
      // snow blowing up the bank and off its top
      const puff = [[], []];
      st.spin.forEach(s => {
        const q = s.off + s.v * air, f = q - Math.floor(q), x = w * (.36 + .66 * f), y = top(s.j, x) - S * (.012 + .07 * s.k * f), x2 = x - S * .075 * Math.sin(f * 3.1416) * (.6 + .4 * wind), y2 = top(s.j, x2) - S * (.012 + .07 * s.k * f);
        puff[f > .5 ? 1 : 0].push(x, y, x2, y2);
      });
      puff.forEach((p, i) => { c.beginPath(); for (let j = 0; j < p.length; j += 4) { c.moveTo(p[j], p[j + 1]); c.lineTo(p[j + 2], p[j + 3]); } c.globalAlpha = (i ? .85 : .5) * up; c.strokeStyle = '#fff'; c.lineWidth = 1.2 * z; c.stroke(); });
      c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    },
  },
  // Creeping Frost: ice ferns grow in from the corners and edges like on a cold window. They're drawn once onto a
  // spare canvas as they grow; after that it's one picture with a slow shine going over it and a few glints.
  'ic-creep': {
    intro: 2600, still: 6100,
    make: R => ({ seed: 1 + Math.floor(R() * 1e6), motes: Array.from({ length: 12 }, () => ({ x: R(), y: R(), p: R() * 6.28, v: .5 + R() * .6, s: .6 + R() * .7 })) }),
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), dpr = c.getTransform().a || 1;
      let f = st.frost;
      if (!f || f.w !== w || f.h !== h || f.dpr !== dpr) {
        f = st.frost = { w, h, dpr, done: 0, ...NYF.frost(st.seed, w, h), pic: document.createElement('canvas') };
        f.pic.width = Math.max(1, Math.ceil(w * dpr)); f.pic.height = Math.max(1, Math.ceil(h * dpr));
      }
      const g = f.pic.getContext('2d'), N = f.cuts.length - 1, q = fxClamp((t - 40) / 2560), step = Math.floor(N * (1 - Math.pow(1 - q, 1.7))), k = NYF.smooth(t / 1900);
      const pen = (p, a, b, wide, al) => { for (let s = 0; s < 6; s++) { p.beginPath(); for (let i = a; i < b; i++) { const l = f.lines[i]; if (l[4] === s) { p.moveTo(l[0], l[1]); p.lineTo(l[2], l[3]); } } p.lineCap = 'round'; p.strokeStyle = wide ? '#fff' : ['#f4fbff', '#cbe8ff', '#9ccdf2'][s % 3]; p.lineWidth = f.u * ([1.5, 1, .75][s % 3] + wide); p.globalAlpha = (s < 3 ? 1 : .6) * ([.95, .85, .75][s % 3]) * al; p.stroke(); } };
      if (step < f.done) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, f.pic.width, f.pic.height); f.done = 0; }
      if (step > f.done) { g.setTransform(dpr, 0, 0, dpr, 0, 0); pen(g, f.cuts[f.done], f.cuts[step], 0, 1); f.done = step; }
      // a cold haze behind it, thickest in the corners
      const haze = fxBlob([150, 198, 238], 128), m = S * .3;
      c.globalAlpha = .3 * k; c.drawImage(haze, -w * .2, -m * .62, w * 1.4, m * 1.2); c.drawImage(haze, -w * .2, h - m * .58, w * 1.4, m * 1.2); c.drawImage(haze, -m * .62, -h * .2, m * 1.2, h * 1.4); c.drawImage(haze, w - m * .58, -h * .2, m * 1.2, h * 1.4);
      c.globalAlpha = .34 * k; [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y]) => c.drawImage(haze, x - m * 1.3, y - m * 1.3, m * 2.6, m * 2.6));
      c.globalAlpha = .84 + .06 * Math.sin(t / 2100); c.drawImage(f.pic, 0, 0, w, h);
      if (q < 1) pen(c, f.cuts[Math.max(0, step - 5)], f.cuts[step], 1.1, .8 * Math.min(1, (1 - q) * 4));   // the growing tips shine
      // the shine: a slanted band where the frost is drawn a second time, brighter
      if (t > 2600) {
        const u = ((t - 2600) / 7600) % 1, x = -h * .4 - S * .5 + u * (w + h * .4 + S), kk = fxClamp((t - 2600) / 600);
        [.34, .2, .09].forEach(b => {
          c.save(); c.beginPath(); c.moveTo(x - S * b + h * .4, 0); c.lineTo(x + S * b + h * .4, 0); c.lineTo(x + S * b, h); c.lineTo(x - S * b, h); c.closePath(); c.clip();
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = .3 * kk; c.drawImage(f.pic, 0, 0, w, h); c.restore();
        });
      }
      c.fillStyle = '#fff';
      f.knots.forEach((p, i) => {
        const a = Math.pow(Math.max(0, Math.sin(t / 1000 * (.7 + (i % 5) * .13) + i * 2.4)), 5) * fxClamp((t - 1800) / 1200);
        if (a < .02) return;
        c.globalAlpha = a * .95; c.beginPath(); NYF.glint(c, p[0], p[1], f.u * (3.5 + 5 * a)); c.fill();
      });
      c.beginPath();
      st.motes.forEach(p => { const y = (((p.y + t / 60000 * p.v) % 1) + 1) % 1; NYF.dot(c, (p.x + .02 * Math.sin(t / 2600 * p.v + p.p)) * w, (y * 1.06 - .03) * h, f.u * .9 * p.s); });
      c.globalAlpha = .4 * NYF.smooth((t - 1400) / 1600); c.fillStyle = '#d8eeff'; c.fill();
      c.globalAlpha = 1;
    },
  },
  // Heart of Winter: ice shoots in from every side and freezes into a big cut heart low on the card. It glows with a
  // slow double beat while small shards circle it and light snow falls.
  'ic-heart': {
    intro: 2600, still: 5700,
    make: R => {
      const P = [[0, -.44, 0], [.27, -.8, 0], [.62, -.91, 0], [.92, -.67, 0], [1.01, -.27, 0], [.83, .15, 0], [.44, .61, 0], [0, 1.02, 0], [0, -.06, .5], [.47, -.5, .42], [.64, -.13, .46], [.34, .2, .56], [0, .5, .46]];
      const half = [[0, 1, 9], [1, 2, 9], [2, 3, 9], [3, 10, 9], [3, 4, 10], [4, 5, 10], [5, 11, 10], [5, 6, 11], [6, 12, 11], [6, 7, 12], [0, 9, 8], [8, 9, 10, 11], [8, 11, 12]], mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
      const facets = [];
      [1, -1].forEach(m => half.forEach(f => {
        const p = f.map(i => [P[i][0] * m, P[i][1], P[i][2]]), a = p[1].map((v, i) => v - p[0][i]), b = p[2].map((v, i) => v - p[0][i]);
        let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const l = Math.hypot(...n) * (n[2] < 0 ? -1 : 1); n = n.map(v => v / l);
        const lit = fxClamp((n[0] * -.5 + n[1] * -.62 + n[2] * .6 + .32) / 1.2), col = lit < .5 ? mix([18, 58, 142], [70, 158, 232], lit * 2) : mix([70, 158, 232], [236, 250, 255], lit * 2 - 1);
        facets.push({ p, col: `rgb(${col.join()})`, x: p.reduce((s, q) => s + q[0], 0) / p.length, y: p.reduce((s, q) => s + q[1], 0) / p.length });
      }));
      facets.sort((a, b) => b.y - a.y);
      return {
        facets, edge: [0, 1, 2, 3, 4, 5, 6, 7].map(i => P[i]).concat([6, 5, 4, 3, 2, 1].map(i => [-P[i][0], P[i][1]])),
        sh: Array.from({ length: 21 }, (_, i) => { const a = -3.45 + i / 20 * 3.76 + (R() - .5) * .14, k = Math.abs(Math.cos(a)), long = [1.5, .72, 1.12, .58, 1.3, .82][i % 6]; return { a, len: 1.02 + (.62 + 1.05 * k * k) * long + R() * .16, wd: (i % 2 ? .13 : .095) + R() * .055, at: 120 + R() * 460, c: i % 3, k, long }; }).sort((a, b) => b.long - a.long),
        base: Array.from({ length: 22 }, (_, i) => ({ x: (i + .15 + R() * .7) / 22, hi: .35 + R() * .65, lean: (R() - .5) * .5 })),
        orb: Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * 6.28 + R() * .4, v: .3 + R() * .08, r: .9 + R() * .3, y: (R() - .5) * .3, s: .6 + R() * .7, p: R() * 6.28 })),
        dust: Array.from({ length: 30 }, () => ({ a: R() * 6.28, v: .35 + R() * .65, s: .6 + R() * .8 })),
        snow: Array.from({ length: 26 }, (_, id) => ({ id, off: R(), per: 7000 + R() * 5000, p: R() * 6.28, s: .6 + R() * .8 })),
      };
    },
    draw(c, st, t, w, h) {
      const S = Math.min(w, h), r = Math.max(17, Math.min(78, S * .18)), cx = w / 2, cy = h - r * 1.4, z = Math.max(.7, Math.min(1.7, S / 280)), whole = NYF.smooth((t - 1900) / 500);
      // the beat: two soft swells, then a rest
      const p = Math.max(0, t - 2200) % 3200, bump = (at, wide) => { const x = (p - at) / wide; return x <= 0 || x >= 1 ? 0 : Math.pow(Math.sin(3.1416 * Math.pow(x, .62)), 2); }, beat = t < 2200 ? 0 : bump(0, 700) + .6 * bump(600, 900);
      const poly = (pts, col, al) => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.fillStyle = col; c.globalAlpha = al; c.fill(); };
      // light snow
      const fl = [[], []];
      st.snow.forEach(s => { const q = (t - 900) / s.per + s.off, n = Math.floor(q), f = q - n; if (t < 900 || n < 1) return; const x = (NYF.hash(s.id, n) + .03 * Math.sin(t / 1500 + s.p)) * w, y = (f * 1.06 - .03) * h; fl[NYF.quiet(x, y, w, h, 0) > .4 ? 1 : 0].push(x, y, 1.5 * z * s.s); });
      fl.forEach((b, i) => { c.beginPath(); for (let j = 0; j < b.length; j += 3) NYF.dot(c, b[j], b[j + 1], b[j + 2]); c.fillStyle = '#dcefff'; c.globalAlpha = i ? .8 : .35; c.fill(); });
      // the glow behind it
      NYF.glow(c, [58, 140, 255], cx, cy, r * (3.9 + .5 * beat), NYF.smooth((t - 700) / 1500) * (.5 + .34 * beat));
      // each beat sends out a faint heart-shaped wave
      if (t > 2200 && p < 1900) { const q = p / 1900, k = r * (1.08 + .95 * fxEase(q)); c.beginPath(); st.edge.forEach((e, i) => (i ? c.lineTo(cx + e[0] * k, cy + e[1] * k) : c.moveTo(cx + e[0] * k, cy + e[1] * k))); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = '#8fd0ff'; c.lineWidth = 1.6 * z; c.globalAlpha = .5 * Math.pow(1 - q, 1.6) * Math.min(1, q * 9); c.stroke(); }
      // spikes along the bottom, growing outward from the middle
      const half = [[], []];
      st.base.forEach(b => { const e = fxEase((t - 950 - Math.abs(b.x - .5) * 1500) / 520), H = S * .1 * b.hi * (.55 + .9 * Math.abs(b.x - .5)) * e, x = b.x * w, W = S * .021 * (.6 + .6 * b.hi); if (H < .5) return; const tx = x + (b.lean + (b.x - .5) * .7) * H; half[0].push(x - W, h + 1, tx, h - H, x + W * .1, h + 1); half[1].push(x + W * .1, h + 1, tx, h - H, x + W, h + 1); });
      half.forEach((b, i) => { c.beginPath(); for (let j = 0; j < b.length; j += 6) { c.moveTo(b[j], b[j + 1]); c.lineTo(b[j + 2], b[j + 3]); c.lineTo(b[j + 4], b[j + 5]); c.closePath(); } c.fillStyle = i ? '#2f73bd' : '#b9e4fb'; c.globalAlpha = .8; c.fill(); });
      // the ice that shot in, stuck fast behind the heart
      const far = Math.max(w, h), tail = [], ridge = [];
      st.sh.forEach(s => {
        const q = fxClamp((t - s.at) / 640), e = 1 - Math.pow(1 - q, 2.3), d = far * (1 - e), dx = Math.cos(s.a), dy = Math.sin(s.a), W = s.wd * r, L = s.len * r, al = .5 + .42 * s.k;
        if (q <= 0) return;
        const at = (l, n) => [cx + dx * (l + d) - dy * n, cy + r * .12 + dy * (l + d) + dx * n], b = at(r * .1, 0), tip = at(L, 0), lit = dy * .5 - dx * .62 > 0 ? 1 : -1, tone = [['#d6f3ff', '#4a93da'], ['#a5dcfa', '#2f73c4'], ['#ecfaff', '#5fa8e4']][s.c];
        poly([b, at(r * .5, W * lit), at(L * .74, W * lit), tip], tone[0], al); poly([b, at(r * .5, -W * lit), at(L * .74, -W * lit), tip], tone[1], al);
        ridge.push(b, tip); if (q < 1) tail.push(tip, at(L + far * .28 * (1 - q), 0));
      });
      const lines = (l, col, lw, al) => { if (!l.length) return; c.beginPath(); for (let i = 0; i < l.length; i += 2) { c.moveTo(l[i][0], l[i][1]); c.lineTo(l[i + 1][0], l[i + 1][1]); } c.strokeStyle = col; c.lineWidth = lw; c.globalAlpha = al; c.stroke(); };
      lines(ridge, '#fff', .7 * z, .55); lines(tail, '#bfe6ff', 1.4 * z, .5);
      // ice dust where they hit
      const hit = (t - 880) / 1100;
      if (hit > 0 && hit < 1) {
        c.beginPath(); st.dust.forEach(s => { const d = r * 2.9 * s.v * fxEase(hit); NYF.dot(c, cx + Math.cos(s.a) * d * 1.3, cy + Math.sin(s.a) * d + r * .5 * hit * hit, 1.7 * z * s.s * (1 - hit * .6)); });
        c.fillStyle = '#e6f6ff'; c.globalAlpha = .9 * (1 - hit); c.fill(); const f = r * (1.2 + 1.3 * fxEase(hit)); c.globalAlpha = .5 * (1 - hit) * Math.min(1, hit * 6); c.drawImage(fxBlob([190, 228, 255], 64), cx - f, cy - f, 2 * f, 2 * f);
      }
      // tiny shards going round it, half of the way behind
      const orbit = front => {
        const a = [[], []];
        st.orb.forEach(s => { const v = s.a + t / 1000 * s.v, sn = Math.sin(v); if ((sn > 0) !== front) return; const x0 = Math.cos(v) * r * 1.95 * s.r, y0 = sn * r * .5 * s.r + s.y * r, x = cx + x0 * .98 + y0 * .17, y = cy - x0 * .17 + y0, l = r * .13 * s.s * (1 + .3 * sn), g = s.p + t / 1400, ux = Math.cos(g) * l, uy = Math.sin(g) * l; a[0].push(x + ux, y + uy, x - uy * .42, y + ux * .42, x - ux, y - uy); a[1].push(x + ux, y + uy, x + uy * .42, y - ux * .42, x - ux, y - uy); });
        a.forEach((b, i) => { c.beginPath(); for (let j = 0; j < b.length; j += 6) { c.moveTo(b[j], b[j + 1]); c.lineTo(b[j + 2], b[j + 3]); c.lineTo(b[j + 4], b[j + 5]); c.closePath(); } c.fillStyle = i ? '#5fb2ee' : '#eefaff'; c.globalAlpha = (front ? .95 : .6) * NYF.smooth((t - 1900) / 700); c.fill(); });
      };
      orbit(false);
      // the heart, one cut face after another from the bottom up
      const big = r * (1 + .035 * beat);
      c.lineJoin = 'round';
      st.facets.forEach((f, i) => {
        const q = fxClamp((t - 1000 - i * 34) / 280);
        if (q <= 0) return;
        const e = fxEase(q), ox = cx + f.x * big * .9 * (1 - e), oy = cy + f.y * big * .9 * (1 - e), k = .45 + .55 * e;
        poly(f.p.map(v => [ox + (f.x + (v[0] - f.x) * k) * big, oy + (f.y + (v[1] - f.y) * k) * big]), f.col, .96 * q);
        c.strokeStyle = f.col; c.lineWidth = .8; c.stroke();
      });
      if (whole > 0) {
        c.beginPath(); st.facets.forEach(f => f.p.forEach((v, i) => (i ? c.lineTo(cx + v[0] * big, cy + v[1] * big) : c.moveTo(cx + v[0] * big, cy + v[1] * big)))); c.strokeStyle = '#eaf8ff'; c.lineWidth = .7 * z; c.globalAlpha = .34 * whole; c.stroke();
        c.beginPath(); st.edge.forEach((e, i) => (i ? c.lineTo(cx + e[0] * big, cy + e[1] * big) : c.moveTo(cx + e[0] * big, cy + e[1] * big))); c.closePath(); c.lineWidth = 1.5 * z; c.globalAlpha = .85 * whole; c.stroke();
        // the light inside it
        const g = r * (.92 + .1 * beat); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, .16 + .5 * beat) * whole; c.drawImage(fxBlob([86, 176, 255], 128), cx - g, cy - g * 1.02, 2 * g, 2 * g); c.globalCompositeOperation = 'source-over';
        const a = .55 + .45 * Math.sin(t / 1300); c.fillStyle = '#fff'; c.globalAlpha = whole * a; c.beginPath(); NYF.glint(c, cx - r * .5, cy - r * .62, r * (.2 + .16 * a)); NYF.glint(c, cx + r * .74, cy - r * .3, r * .16 * a); c.fill();
      }
      orbit(true);
      c.globalAlpha = 1; c.lineJoin = 'miter';
    },
  },
};
