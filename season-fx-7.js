// Drawn profile effects for the seventh set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxRand, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-7.js?v=1';
const S = A.stamps(), PI = Math.PI;
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => Math.max(.3, Math.min(1.25, Math.pow(Math.min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 214, 110]) => { if (al <= 0) return; c.globalAlpha = Math.min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const begin = (c, w, h) => { S.D = c.getTransform().a || 1; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; return unit(w, h); };
const spark = (c, x, y, r, al) => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.fillStyle = '#fffbe6'; c.beginPath(); c.moveTo(x, y - r); for (let i = 0; i < 4; i++) { const a = -PI / 2 + i * PI / 2, b = a + PI / 4, d = a + PI / 2; c.quadraticCurveTo(x + Math.cos(b) * r * .2, y + Math.sin(b) * r * .2, x + Math.cos(d) * r, y + Math.sin(d) * r); } c.fill(); c.globalAlpha = 1; };
const dots = (c, col, r, list) => { c.fillStyle = col; for (const [x, y, k = 1] of list) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); } };

// ---------- the pictures ----------
const parts = svg => svg.match(/<(?:path|circle|ellipse)[^>]*>/g);
const scallop = (c, k, x, y, turn, s) => S.put(c, 'scallop' + k, [-20, -18, 40, 36], () => A.scallop(0, 0, 1, 0, k ? ['#e2fbf6', '#7cc6c4', '#fff'] : undefined), x, y, turn, s);
const star = (c, x, y, turn, s) => S.put(c, 'star', [-17, -17, 34, 36], () => A.starfish(0, 0), x, y, turn, s);
const spiral = (c, x, y, turn, s) => S.put(c, 'spiral', [-20, -16, 42, 32], () => A.spiral(0, 0), x, y, turn, s);
const pebble = (c, x, y, s) => S.put(c, 'pebble', [-8, -6, 16, 13], () => A.pebble(0, 0), x, y, 0, s);
const spade = (c, x, y, turn, s) => S.put(c, 'spade', [-15, -74, 30, 78], () => A.spade(0, 0), x, y, turn, s);
const pail = (c, x, y, turn, s) => S.put(c, 'pail', [-24, -60, 48, 66], () => A.bucket(0, 0), x, y, turn, s);
// a pail turned over, its rim at the bottom (0 0), without its handle
const mould = (c, x, y, turn, sx, sy) => S.put(c, 'mould', [-24, -38, 48, 44], () => `<g transform="rotate(180)translate(0 34)">${parts(A.bucket(0, 0, 1, 0, undefined, false)).slice(2).filter(p => !p.startsWith('<ellipse')).join('')}</g>`, x, y, turn, sx, sy);
// a tower or a roof out of sand. (Colours that run from left to right aren't known on a canvas, so its light and its shade are bands)
const bands = (a, b, h) => [[0, .09, '#cf9a55', .6], [.13, .3, '#fff1c9', .62], [.3, .42, '#fbe7b6', .4], [.64, .82, '#c68f4a', .55], [.82, 1, '#a87136', .75]].map(([p, q, col, o]) => `<path d="M${A.pt(-a + 2 * a * p, 0)}L${A.pt(-b + 2 * b * p, -h)}H${A.r1(-b + 2 * b * q)}L${A.pt(-a + 2 * a * q, 0)}z" fill="${col}" opacity="${o}"/>`).join('');
const inSand = svg => svg.replace(/url\(#z-t\)/g, '#ebc681').replace(/url\(#z-w\)/g, '#e6bd76');
function tower(c, x, y, w, h, o, sy = 1, U = 1) {
  S.put(c, `tower${w}.${h}.${o.teeth}`, [-w / 2 - 4, -h - 24, w + 8, h + 34], () => { const i = inSand(A.tower('z', 0, 0, w, h, o)), at = i.indexOf('/>') + 2; return i.slice(0, at) + bands(w / 2, w / 2 * (o.lean || .86), h) + i.slice(at); }, x, y, 0, U, U * sy);
}
const cone = (c, x, y, w, h, s) => S.put(c, `cone${w}.${h}`, [-w / 2 - 3, -h - 6, w + 6, h + 14], () => { const i = inSand(A.cone('z', 0, 0, w, h)), at = i.indexOf('/>') + 2, q = h * .5; return i.slice(0, at) + `<path d="M${A.pt(-w * .3, 2)}Q${A.pt(-w * .1, -q)} ${A.pt(-w * .03, -h)}L0 ${A.r1(-h)}Q${A.pt(-w * .02, -q)} ${A.pt(-w * .08, 3)}z" fill="#fff1c9" opacity=".6"/><path d="M${A.pt(w * .5, 0)}Q${A.pt(w * .12, -q)} ${A.pt(w * .05, -h)}L${A.pt(w * .01, -h)}Q${A.pt(w * .05, -q)} ${A.pt(w * .22, 3)}z" fill="#a87136" opacity=".7"/>` + i.slice(at); }, x, y, 0, s);
const wall = (c, x0, x1, y, h, k, U, cx) => S.put(c, `wall${x0}.${x1}`, [x0 - 2, -h * 1.3 - 2, x1 - x0 + 4, h * 1.3 + 4], () => inSand(A.wall('z', x0, x1, 0, h, { tooth: 8 })), cx, y, 0, U, U * k);
// a flag whose cloth moves with the wind
function flag(c, x, y, h, s, t, col = '#f0604c') {
  c.strokeStyle = '#6d4520'; c.lineWidth = 2.4 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.strokeStyle = '#d9a968'; c.lineWidth = 1 * s; c.beginPath(); c.moveTo(x - .4 * s, y); c.lineTo(x - .4 * s, y - h); c.stroke();
  const wave = (k, v) => [x + 26 * s * k, y - h + s * (v + (1 + 3 * k) * Math.sin(t / 330 - k * 4.4 + x))], N = 8, strip = (a, b, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(...wave(i / N, a)); for (let i = N; i >= 0; i--) c.lineTo(...wave(i / N, b)); c.fill(); };
  strip(0, 14, col); strip(5, 9, '#fff6e6'); dots(c, '#ffe39a', 2 * s, [[x, y - h]]);
}
// the beach at the bottom: its top edge is at y. (The same grains at the same places in every frame)
function beach(c, w, h, y, U, bump = 0) {
  const top = x => y + Math.sin(x / (46 * U) + 1) * 2.4 * U + Math.sin(x / (19 * U)) * 1 * U - bump * Math.exp(-Math.pow((x - w / 2) / (80 * U), 2));
  const path = d => { c.beginPath(); c.moveTo(-4, h + 4); for (let x = -4; x <= w + 8; x += 6) c.lineTo(x, top(x) + d); c.lineTo(w + 8, h + 4); c.closePath(); };
  const g = c.createLinearGradient(0, y - bump, 0, h); g.addColorStop(0, '#f1d196'); g.addColorStop(1, '#d2a05b');
  path(0); c.fillStyle = '#fff1c9'; c.fill(); path(2.2 * U); c.fillStyle = g; c.fill();
  const n = Math.round(w * (h - y + 6) / 190); for (let i = 0; i < n; i++) { const x = hash(i, 1) * w, q = top(x) + 5 * U + hash(i, 2) * (h - top(x)); c.globalAlpha = i % 3 ? .5 : .8; c.fillStyle = i % 3 ? '#96642f' : '#fff6dc'; c.fillRect(x, q, 1.3 * U, 1.3 * U); }
  c.globalAlpha = 1; return top;
}
// sand that flies up from one place: b ms after it started
function spray(c, x, y, b, U, k = 1, dir = 0, n = 12, seed = 1) {
  if (b < 0 || b > 900) return; const q = b / 1000, col = ['#f7dc9f', '#e9c27b', '#cb9651'];
  for (let i = 0; i < n; i++) { const vx = (hash(i, seed) - .5 + dir) * 130 * k, vy = -(70 + 110 * hash(i, seed + 5)) * k; c.globalAlpha = 1 - smooth((b - 600) / 300); dots(c, col[i % 3], (1.2 + 1.6 * hash(i, seed + 9)) * U, [[x + vx * q * U, y + (vy * q + 330 * q * q) * U]]); }
  c.globalAlpha = 1;
}

// ---------- a crab: its claws and legs move on their own ----------
const crabBits = () => { const p = parts(A.crab(0, 0)); return { legs: p[0], claw: p.slice(1, 4).join(''), body: p.slice(8).join('') }; };
function crab(c, x, y, s, walk, pinch, look = 0) {
  c.save(); c.translate(x, y - Math.abs(Math.sin(walk)) * 1.6 * s);
  for (const m of [1, -1]) {
    S.put(c, 'crablegs', [8, -16, 21, 20], () => crabBits().legs, m * Math.sin(walk + (m > 0 ? 0 : 1.6)) * 2.2 * s, 0, 0, m * s, s * (1 + .13 * Math.cos(walk + (m > 0 ? 0 : 1.6))));
    c.save(); c.translate(m * 12 * s, -14 * s); c.rotate(m * (pinch * .5 - .12)); S.put(c, 'crabclaw', [-3, -28, 30, 32], () => `<g transform="translate(-12 14)">${crabBits().claw}</g>`, 0, 0, 0, m * s, s); c.restore();
  }
  S.put(c, 'crab', [-22, -33, 44, 35], () => crabBits().body, 0, 0, look * .06, s); c.restore();
}
// ---------- a gull: its wings go up and down ----------
const wings = k => parts(A.gullFly(0, 0)).slice(...k).join('');
function gullFly(c, x, y, s, flip, beat, turn = 0) {
  const f = flip ? -1 : 1; c.save(); c.translate(x, y); c.rotate(turn * f); c.scale(f, 1);
  S.put(c, 'gwing2', [0, -48, 24, 48], () => wings([5, 6]), 0, -4 * s, 0, s, s * beat); S.put(c, 'gbody', [-34, -10, 68, 22], () => wings([0, 3]), 0, 0, 0, s); S.put(c, 'gwing1', [-48, -30, 60, 32], () => wings([3, 5]), 0, -3 * s, 0, s, s * beat);
  c.restore();
}
const gullUp = (c, x, y, s, flip, turn = 0) => S.put(c, 'gstand', [-32, -46, 68, 48], () => A.gull(0, 0), x, y, turn, flip ? -s : s, s);

export const FX = {
  // High Tide: one big wave runs up over the profile and back, what it brought stays; then small ones, and a bigger one at times
  'sc-tide': {
    intro: 6400, still: 7600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 17000, q = t - 6400, swell = (s, up, hold, down) => smooth((t - s) / up) * (1 - smooth((t - s - up - hold) / down)), j = Math.floor(q / LOOP), later = q > 0 ? Math.pow(Math.sin(fxClamp((q - j * LOOP - 8200) / 6200) * PI), 2) * .34 : 0;
      const edge = h + 40 * U - (40 * U + h * .13) * smooth(t / 1100) - h * .78 * swell(700, 2300, 250, 2700) - h * later - h * .022 * Math.sin(t / 1500);
      const line = (x, d = 0) => edge + d + Math.sin(x / (52 * U) + t / 1700) * 7 * U + Math.sin(x / (21 * U) - t / 1300) * 3 * U;
      // what the wave leaves behind, along both sides and the bottom
      const n = Math.max(9, Math.round(w / U / 26));
      for (let i = 0; i < n + 8; i++) {
        const side = i < 8, x = side ? (i % 2 ? w - (8 + 34 * hash(i, 1)) * U : (8 + 34 * hash(i, 1)) * U) : w * (i - 8 + .5 + .3 * (hash(i, 2) - .5)) / n, y = side ? h * (.3 + .06 * (i % 2) + .14 * (i >> 1) + .09 * hash(i, 3)) : h - (9 + 22 * hash(i, 3)) * U;
        const wet = fxClamp((y - line(x)) / (26 * U)), here = t > 3300 ? 1 : wet; if (here <= 0) continue;
        const turn = hash(i, 4) * 6.28 + Math.sin(t / 420 + i) * .16 * wet, s = (.52 + .24 * hash(i, 5)) * U, kind = i % 5; c.globalAlpha = here;
        c.save(); c.globalAlpha = here * .28; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + 1.5 * U, y + 4 * U, 12 * s, 9 * s, 0, 0, 7); c.fill(); c.restore();
        if (kind === 0) scallop(c, 0, x, y, turn, s); else if (kind === 1) star(c, x, y, turn, s); else if (kind === 2) scallop(c, 1, x, y, turn, s * .9); else if (kind === 3) spiral(c, x, y, turn, s); else pebble(c, x, y, s * 1.5);
        c.globalAlpha = 1;
      }
      // the water, see-through at its edge, with foam that lags behind it
      const shape = d => { c.beginPath(); c.moveTo(-6, h + 6); for (let x = -6; x <= w + 10; x += 5) c.lineTo(x, line(x, d)); c.lineTo(w + 10, h + 6); c.closePath(); }, g = c.createLinearGradient(0, edge, 0, Math.max(h, edge + 60 * U));
      g.addColorStop(0, 'rgba(142,230,223,.42)'); g.addColorStop(.35, 'rgba(53,185,200,.5)'); g.addColorStop(1, 'rgba(26,132,166,.66)'); shape(0); c.fillStyle = g; c.fill();
      const run = (d, lw, al, wob) => { c.globalAlpha = al; c.strokeStyle = '#fff'; c.lineWidth = lw * U; c.beginPath(); for (let x = -6; x <= w + 10; x += 5) c.lineTo(x, line(x, d) + Math.sin(x / (13 * U) + wob) * 1.6 * U); c.stroke(); c.globalAlpha = 1; };
      run(13 * U, 1.4, .5, t / 900); run(25 * U, 1.1, .3, 2 + t / 1100); run(44 * U, 1, .16, 4 + t / 1200); run(1.5 * U, 6, .55, t / 700); run(0, 3.4, 1, t / 700);
      const m = Math.round(w / U / 7); for (let i = 0; i < m; i++) { const x = (i + hash(i, 6)) / m * w, d = 2 + 17 * hash(i, 7) * hash(i, 8), r = (.8 + 1.9 * hash(i, 9)) * U; c.globalAlpha = .9 - d / 26; dots(c, '#fff', r, [[x + Math.sin(t / 800 + i) * 2 * U, line(x, d * U)]]); } c.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { const b = (t + i * 1500) % 4500, k = Math.floor((t + i * 1500) / 4500); if (t > 6000 && b < 900) spark(c, w * hash(k, i + 20), mix(line(0), h, .3 + .5 * hash(k, i + 30)), 7 * U * Math.sin(b / 900 * PI), 1); }
    },
  },
  // Built From Sand: a pail turns over and leaves a tower, again and again; then walls, roofs and flags
  'sc-castle': {
    intro: 8200, still: 9400, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), Y = h - 24 * U, X = w / 2, T = (x, y, wd, hg, at, teeth, lean = .88) => ({ x, y, wd, hg, at, teeth, lean }), rise = smooth(t / 700);
      const back = [T(0, 0, 66, 58, 1700, 0, .93), T(0, -58, 58, 44, 3300, 6, .93)], mid = [T(-50, 2, 38, 60, 2500, 5), T(50, 2, 38, 60, 2900, 5)], front = [T(-92, 9, 42, 38, 500, 5), T(92, 9, 42, 38, 1050, 5)];
      const each = p => { const b = t - p.at; if (b > 420) tower(c, X + p.x * U, Y + p.y * U, p.wd, p.hg, { teeth: p.teeth, lean: p.lean, seed: 3 }, 1 - .05 * Math.sin(fxClamp((b - 420) / 420) * PI), U); };
      const pails = p => { const b = t - p.at, down = smooth(b / 380), up = smooth((b - 620) / 620), sx = Math.max(p.wd / 41, .8) * U, sy = (p.hg + (p.teeth ? p.wd * .3 : 0)) / 33 * U; if (b < 0 || up >= 1) return; c.globalAlpha = fxClamp(b / 160) * (1 - smooth((up - .7) / .3)); mould(c, X + (p.x + 16 * up) * U, Y + (p.y + 3 - 120 * (1 - down) - 74 * up) * U + (b > 380 && b < 620 ? Math.sin((b - 380) / 240 * PI) * 2 * U : 0), .22 * up, sx, sy); c.globalAlpha = 1; };
      const wallAt = (x0, x1, y, hg, at) => { const k = pop((t - at) / 520); if (k > 0) wall(c, x0, x1, Y + y * U, hg, k, U, X); }, coneAt = (x, y, wd, hg, at) => { const k = smooth((t - at) / 420); if (k > 0) { c.globalAlpha = fxClamp((t - at) / 160); cone(c, X + x * U, Y + (y - 70 * (1 - k)) * U, wd, hg, U); c.globalAlpha = 1; } }, flagAt = (x, y, hg, s, at) => { const k = pop((t - at) / 480); if (k > 0) flag(c, X + x * U, Y + y * U, hg * k * U, s * U * Math.min(1, k), t); };
      const doorAt = (x, y, wd, hg, at) => { const k = pop((t - at) / 360); if (k > 0) S.put(c, `door${wd}`, [-wd, -hg - 2, wd * 2, hg + 4], () => A.door(0, 0, wd, hg), X + x * U, Y + y * U, 0, U * k); };
      c.globalAlpha = rise; back.forEach(each); flagAt(0, -150, 34, .8, 6900); coneAt(0, -101, 44, 46, 4900); doorAt(-13, -70, 9, 17, 5900); doorAt(13, -70, 9, 17, 6000);
      pails(back[0]); pails(back[1]); mid.forEach(each); coneAt(-50, -57, 32, 34, 5150); coneAt(50, -57, 32, 34, 5400); flagAt(-50, -90, 22, .56, 7100); flagAt(50, -90, 22, .56, 7250); doorAt(-50, -26, 8, 15, 6100); doorAt(50, -26, 8, 15, 6200); mid.forEach(pails);
      wallAt(-84, -14, 7, 28, 3900); wallAt(14, 84, 7, 28, 4100); wallAt(-17, 17, 9, 36, 4400); doorAt(0, 9, 19, 28, 5700); front.forEach(each); flagAt(-92, -30, 24, .56, 7400); flagAt(92, -30, 24, .56, 7550);
      { const k = pop((t - 6300) / 420); if (k > 0) scallop(c, 0, X, Y - 26 * U, 0, .42 * U * k); } front.forEach(pails); c.globalAlpha = 1;
      const top = beach(c, w, h, Y + 9 * U + 30 * U * (1 - rise), U);
      [...front, ...mid].forEach((p, i) => { spray(c, X + (p.x - p.wd / 2) * U, Y + 8 * U, t - p.at - 380, U, .5, -.35, 7, i); spray(c, X + (p.x + p.wd / 2) * U, Y + 8 * U, t - p.at - 380, U, .5, .35, 7, i + 9); });
      const k = pop((t - 7600) / 500); if (k > 0) { const l = Math.max(18 * U, X - 134 * U), r = Math.min(w - 18 * U, X + 134 * U); pail(c, l, top(l) + 9 * U, -.12, .5 * U * k); spade(c, r, top(r) + 10 * U, .3, .5 * U * k); star(c, X - 34 * U, Y + 18 * U, .3, .5 * U * k); scallop(c, 1, X + 44 * U, Y + 18 * U, -.2, .5 * U * k); }
      for (let i = 0; i < 3; i++) { const b = (t + i * 1700) % 5100, n = Math.floor((t + i * 1700) / 5100); if (t > 8000 && b < 850) spark(c, X + (hash(n, i) - .5) * 200 * U, Y - 110 * hash(n, i + 7) * U, 7 * U * Math.sin(b / 850 * PI), 1); }
    },
  },
  // Crab Walk: they dig themselves out, look around, walk sideways with their claws up, and dig themselves in again
  'sc-crabs': {
    intro: 3000, still: 5200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), Y = h - 46 * U + 50 * U * (1 - smooth(t / 700)), top = beach(c, w, h, Y, U), lanes = [13, 26, 40];
      scallop(c, 1, w * .3, Y + 12 * U, .3, .4 * U); star(c, w * .71, Y + 33 * U, .5, .42 * U); pebble(c, w * .52, Y + 20 * U, .8 * U); spiral(c, w * .08, Y + 32 * U, .2, .4 * U);
      const all = [[0, .16, 1, .74, 500, 0], [1, .82, -1, .9, 1100, 0], [0, .62, -1, .7, 2300, 0], [2, .3, 1, 1.02, 1900, 0], [1, .46, 1, .86, 4600, 1]];
      all.sort((a, b) => a[0] - b[0]).forEach(([lane, at, dir, size, from, seed], i) => {
        const LOOP = 17500, j = Math.floor(Math.max(0, t - from) / LOOP), b = t - from - j * LOOP; if (b < 0) return;
        const s = size * U, y = Y + lanes[lane] * U, x0 = (j % 2 ? 1 - at : at) * w, d = j % 2 ? -dir : dir, far = d > 0 ? w - 26 * s - x0 : x0 - 26 * s, len = Math.max(20 * U, Math.min(far, 170 * U)) * d;
        const out = smooth(b / 900), go = smooth(fxClamp((b - 2600) / 7600) * .999), stop = Math.sin(fxClamp((b - 2600) / 7600) * PI), inn = smooth((b - 11200) / 1000), x = x0 + len * go, up = out * (1 - inn), walking = b > 2600 && b < 10200;
        // the marks of its feet, fading
        if (b > 2600) for (let k = 1; k < 26; k++) { const q = x0 + len * k / 26; if (Math.abs(q - x0) < Math.abs(x - x0)) { c.globalAlpha = .55 * (1 - fxClamp((b - 2600 - 7600 * k / 26) / 5200)); dots(c, '#8a5a28', .9 * s, [[q - 14 * s, y + (k % 2) * 2 * s], [q + 14 * s, y + ((k + 1) % 2) * 2 * s]]); } } c.globalAlpha = 1;
        // the hole it comes out of, and the one it goes into
        for (const [hx, k] of [[x0, smooth(b / 300) * (1 - smooth((b - 5000) / 2500))], [x, smooth((b - 11000) / 300) * (1 - smooth((b - 12700) / 2500))]]) if (k > 0) { c.globalAlpha = k; c.fillStyle = '#8a5a28'; c.beginPath(); c.ellipse(hx, y, 25 * s, 6 * s, 0, 0, 7); c.fill(); c.strokeStyle = '#fff1c9'; c.lineWidth = 2.2 * s; c.beginPath(); c.ellipse(hx, y + 1.5 * s, 26 * s, 6.5 * s, 0, .2, PI - .2); c.stroke(); c.globalAlpha = 1; }
        if (up > 0) {
          if (up > .98) { c.globalAlpha = .3; c.fillStyle = '#6d4520'; c.beginPath(); c.ellipse(x, y + 1 * s, 24 * s, 4 * s, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
          c.save(); c.beginPath(); c.rect(x - 60 * s, y - 90 * s, 120 * s, 90 * s + (up > .98 ? 6 * s : 3 * s)); c.clip();
          const cl = b < 2600 ? Math.max(0, Math.sin((b - 1000) / 190)) * (b > 1000 ? 1 : 0) : b > 10200 && b < 11200 ? Math.max(0, Math.sin((b - 10200) / 160)) : .5 + .3 * Math.sin(b / 420);
          crab(c, x, y + 40 * s * (1 - up), s, walking ? b / 74 * Math.min(1, stop * 4 + .2) : 0, cl, b < 2600 ? Math.sin(b / 480) : 0); c.restore();
        }
        spray(c, x0, y, b - 120, U, .62 * size, 0, 11, i + seed); spray(c, x, y, b - 11250, U, .62 * size, 0, 11, i + 4);
      });
    },
  },
  // Seagulls: they glide by on the wind, and one comes down on an old post, looks around and leaves again
  'sc-gulls': {
    intro: 4200, still: 7600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h);
      // the wind
      for (let i = 0; i < 5; i++) { const P = 6400 + 2200 * hash(i, 1), b = (t + P * hash(i, 2)) % P, k = b / P, L = (60 + 50 * hash(i, 3)) * U, x = -L + (w + 2 * L) * k, y = h * (.08 + .8 * hash(i, 4)); c.globalAlpha = .3 * Math.sin(k * PI) * fxClamp(t / 1500); c.strokeStyle = '#e2fbf6'; c.lineWidth = 1.5 * U; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + L * .3, y - 7 * U, x + L * .6, y + 6 * U, x + L, y - 2 * U); c.stroke(); } c.globalAlpha = 1;
      const beatOf = (b, i) => { const f = (b + i * 900) % 3400; return f < 1300 ? .82 + .4 * Math.cos(f / 1300 * 4 * PI) * (1 - smooth((f - 1000) / 300)) + .1 * smooth((f - 1000) / 300) : .8 + .05 * Math.sin(b / 300); };
      for (let i = 0; i < 5; i++) {
        const P = 9500 + 3000 * hash(i, 5), b = t - 200 - i * 1100; if (b < 0) continue; const j = Math.floor(b / P), k = (b % P) / P, flip = (i + j) % 3 === 1, s = [.92, .6, .76, .5, .66][i] * U, x = mix(-50 * s, w + 50 * s, flip ? 1 - k : k), y = h * (.1 + .5 * hash(i, j + 11)) + Math.sin(b / 1500 + i) * 14 * U + (k - .5) * (hash(i, j + 3) - .5) * 90 * U;
        gullFly(c, x, y, s, flip, beatOf(b, i), Math.cos(b / 1500 + i) * .1);
      }
      // the post and the one that lands on it
      const px = w - 40 * U, py = h - 74 * U + 90 * U * (1 - pop(t / 900)), LOOP = 19000, a = Math.max(0, t - 1000), j = Math.floor(a / LOOP), q = a - j * LOOP, s = 1.02 * U;
      S.put(c, 'post', [-16, -8, 32, 110], () => '<path d="M-11-2V100H11V-2z" fill="#8a5a28"/><path d="M-11-2V100H-5V-2z" fill="#b98a55"/><path d="M5-2V100H11V-2z" fill="#6d4520"/><path d="M-2 8V40M2 24V70M-3 58V92" stroke="#6d4520" stroke-width="1.500"/><ellipse cy="-2" rx="11" ry="4" fill="#d9b483"/><ellipse cy="-2" rx="6" ry="2" fill="none" stroke="#a87a48" stroke-width="1.200"/><path d="M-12 20Q0 27 12 20M-12 26Q0 33 12 26M-12 32Q0 39 12 32" stroke="#6b5836" stroke-width="5.600" fill="none"/><path d="M-12 20Q0 27 12 20M-12 26Q0 33 12 26M-12 32Q0 39 12 32" stroke="#e2cda2" stroke-width="3.600" fill="none"/>', px, py, 0, U);
      if (t > 1000) {
        const land = smooth(q / 2600), away = smooth((q - 14200) / 2600), sit = q > 2560 && q < 14200;
        if (sit) { const face = q > 6200 && q < 10400, near = Math.min(Math.abs(q - 6200), Math.abs(q - 10400)), sx = Math.max(.2, fxClamp(near / 120)), call = q > 8000 && q < 9100 ? Math.sin((q - 8000) / 90) * .05 : 0, sink = 1 - .06 * Math.sin(fxClamp((q - 2560) / 320) * PI); c.save(); c.translate(px, py - 2 * U); c.scale(sx, sink); gullUp(c, 0, 0, s, !face, Math.sin(q / 1600) * .03 + call); c.restore(); }
        else if (q <= 2560) gullFly(c, mix(-70 * U, px, land), mix(h * .12, py - 15 * U, Math.pow(land, 1.8)) - Math.sin(land * PI) * 18 * U, s, false, q > 1500 ? .72 + .42 * Math.sin(q / 62) : .82, -.3 * smooth((q - 1700) / 500));
        else if (away < 1) gullFly(c, mix(px, -80 * U, away), mix(py - 15 * U, h * .06, Math.pow(away, .8)), s, true, .74 + .44 * Math.sin(q / 72), -.16);
      }
      // two feathers on their way down
      for (let i = 0; i < 2; i++) { const b = (t - 2500 - i * 4300) % 8600; if (t < 2500 + i * 4300) continue; const k = b / 8600, x = w * (.24 + .4 * i) + Math.sin(b / 900) * 22 * U, y = mix(-14 * U, h + 14 * U, k); S.put(c, 'feather', [-14, -6, 28, 12], () => '<path d="M-12 2C-6-5 6-5 12-2 6 4-4 5-12 2z" fill="#fffdf6"/><path d="M-13 2.500Q0 0 9-1.500" stroke="#b9c7d0" stroke-width="1" fill="none"/>', x, y, Math.cos(b / 900) * .7, .9 * U); }
    },
  },
  // Buried Treasure: three times with the spade, then the chest lies free, shakes and opens
  'sc-chest': {
    intro: 6600, still: 7600, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), Y = h - 30 * U + 40 * U * (1 - smooth(t / 600)), X = w / 2, s = .74 * U, digs = [900, 2000, 3100], done = digs.reduce((a, d) => a + smooth((t - d - 420) / 420), 0) / 3, foot = Y + 12 * U, op = pop((t - 5200) / 620), shake = t > 4300 && t < 5200 ? Math.sin(t / 24) * 1.7 * U * Math.sin((t - 4300) / 900 * PI) : 0;
      const [lid0, lid1, box] = (() => { const cut = v => { const k = v.indexOf('<path d="M22 58H158V110H22z"'); return [v.slice(0, k), v.slice(k)]; }, a = cut(A.chest(false)), b = cut(A.chest(true)); return [() => a[0], () => b[0], () => a[1]]; })();
      if (op > 0) { glow(c, X, foot - 66 * s, 120 * U * op, .5 + .1 * Math.sin(t / 700)); for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * .3 + Math.sin(t / 2600 + i) * .05, r = (96 + 18 * Math.sin(t / 900 + i * 2)) * U * Math.min(1, op), g = c.createLinearGradient(X, foot - 60 * s, X + Math.cos(a) * r, foot - 60 * s + Math.sin(a) * r); g.addColorStop(0, 'rgba(255,226,140,.34)'); g.addColorStop(1, 'rgba(255,226,140,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(X, foot - 60 * s); c.lineTo(X + Math.cos(a - .07) * r, foot - 60 * s + Math.sin(a - .07) * r); c.lineTo(X + Math.cos(a + .07) * r, foot - 60 * s + Math.sin(a + .07) * r); c.fill(); } }
      if (t > 1000) {
        const x = X + shake, y = foot - 110 * s, B = [0, 0, 180, 120], jump = Math.sin(fxClamp((t - 5200) / 300) * PI) * 3 * U;
        c.save(); c.translate(x, y - jump); c.translate(-90 * s, 0); if (op > 0) { c.save(); c.translate(0, 60 * s); S.put(c, 'lid1', [0, -60, 180, 62], () => `<g transform="translate(0 -60)">${lid1()}</g>`, 0, 0, 0, s, s * Math.max(.05, op)); c.restore(); } S.put(c, 'chest', B, box, 0, 0, 0, s); if (op <= 0) S.put(c, 'lid0', B, lid0, 0, 0, 0, s); c.restore();
      }
      // coins jump out when it opens, and one now and then
      const coin = (x, y, turn, f) => S.put(c, 'coin', [-9, -9, 18, 18], () => '<circle r="8" fill="#b97a1c"/><circle r="7" cx="-.5" cy="-.6" fill="#f4c245"/><circle r="4.600" cx="-.5" cy="-.6" fill="none" stroke="#d99a2b" stroke-width="1.300"/><path d="M-5-3A6 6 0 0 1-1-6.300" stroke="#fff3c4" stroke-width="1.500" fill="none"/>', x, y, turn, .92 * U * Math.max(.18, Math.abs(f)), .92 * U);
      for (let i = 0; i < 16; i++) { const again = i > 12, b = again ? (t - 8200 - i * 1400) % 6000 : t - 5350 - i * 40; if (b < 0 || (again && t < 8200 + i * 1400)) continue; const side = i % 2 ? 1 : -1, vx = side * (46 + 92 * hash(i, 2)), vy = -(190 + 110 * hash(i, 3)), g = 520, y0 = -54, fall = (-vy + Math.sqrt(vy * vy + 2 * g * (22 + 9 * hash(i, 6) - y0))) / g, q = Math.min(b / 1000, fall), lies = b / 1000 >= fall, x = Math.max(9 * U, Math.min(w - 9 * U, X + vx * q * U)), al = again ? 1 - smooth((b - 5200) / 700) : 1; c.globalAlpha = al; coin(x, Y + (y0 + vy * q + g * q * q / 2) * U, lies ? hash(i, 7) : b / 160, lies ? 1 : Math.cos(b / 90 + i)); c.globalAlpha = 1; }
      // the beach in front of it: a hill over the chest that gets lower, and two heaps beside it that grow
      const bump = 74 * U * smooth(t / 700) * (1 - done), top = beach(c, w, h, Y + 6 * U, U, bump);
      if (done > 0) for (const m of [1, -1]) S.put(c, 'heap', [-46, -30, 92, 34], () => '<path d="M-44 3C-34-4-20-24-4-27 10-29 24-10 44 3z" fill="#e2b569"/><path d="M-44 3C-34-4-20-24-4-27 0-20-14-6-16 3z" fill="#f7dc9f"/><path d="M12-20C24-12 32-2 44 3H22z" fill="#c68f4a"/><path d="M-20-8h.1M-8-18h.1M6-12h.1M14-4h.1M-2-6h.1M24-5h.1" stroke="#96642f" stroke-width="1.700"/>', X + m * 88 * U, Y + 13 * U, 0, m * U * (.4 + .6 * done), U * done);
      digs.forEach((d, i) => { const b = t - d; if (b < -500 || b > 1100) return; const m = i % 2 ? -1 : 1, inn = smooth((b + 200) / 420), up = smooth((b - 420) / 420), x = X + m * (10 + 46 * up) * U, y = top(X) + (-54 + 66 * inn - 74 * up) * U; c.globalAlpha = smooth((b + 500) / 260) * (1 - smooth((b - 820) / 260)); spade(c, x, y, m * (-.3 + .95 * up), .96 * U); c.globalAlpha = 1; spray(c, X + m * 14 * U, top(X), b - 430, U, 1.15, m * .6, 20, i + 2); });
      if (t > 5600) for (let i = 0; i < 4; i++) { const b = (t + i * 620) % 2480, n = Math.floor((t + i * 620) / 2480); if (b < 800) spark(c, X + (hash(n, i) - .5) * 100 * U, foot - (50 + 34 * hash(n, i + 5)) * s, 9 * U * Math.sin(b / 800 * PI), 1); }
    },
  },
};
