// Drawn profile effects for the thirteenth set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-13.js?v=1';
const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, floor, abs, exp, hypot, atan2 } = Math;
const hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
const smooth = x => { x = fxClamp(x); return x * x * (3 - 2 * x); };
const pop = x => { x = fxClamp(x); const y = x - 1; return x ? 1 + 2.4 * y * y * y + 1.4 * y * y : 0; };     // a little too big, then settles
const mix = (a, b, k) => a + (b - a) * k;
const unit = (w, h) => max(.3, min(1.25, Math.pow(min(w, h) / 400, .72)));
const glow = (c, x, y, r, al, col = [255, 206, 92]) => { if (al <= 0 || r <= 0) return; c.globalAlpha = min(1, al); c.drawImage(fxBlob(col, 96), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };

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
const sprite = (key, k) => { const [w, h] = A.SIZE[k]; box(key, w / 2 + 12, h + 18, 5, A.thing(k, 0, 0, 1)); };
const KINDS = ['box', 'mine', 'small', 'tall', 'bear', 'box', 'duck', 'tv', 'small', 'pizza', 'box', 'boom', 'gum', 'mine', 'trophy', 'small', 'tires', 'sack', 'box', 'cactus', 'small', 'pig', 'tall', 'lava', 'wash']; for (const k of new Set([...KINDS, 'sack'])) sprite(k, k);
box('coin', 12, 12, 12, A.coin(0, 0, 11)); box('flat', 12, 7, 7, `<ellipse cy="1.400" rx="11" ry="5" fill="${A.GOLD[2]}"/><ellipse rx="11" ry="4.600" fill="${A.GOLD[0]}"/><path d="M-7-1Q0-4.400 7-1" stroke="${A.GOLD[1]}" stroke-width="1.700"/>`);
for (let k = 0; k < 4; k++) box('gem' + k, 13, 20, 3, A.gem(0, 0, 1, A.GEMS[k])); pic('peek', -46, -42, 92, 52, A.peek(0, 0, 1, { up: 14, crown: 1, face: 'grin' }));
pic('run', -62, -176, 124, 182, A.noob(0, 0, 1, { arms: [-164, -164], face: 'grin', crown: 1, look: [2, 0], back: true }).replace('</g></g></g>', `</g></g>${''}</g>`) + A.thing('sack', 0, -121, 1.15)); pic('back', -62, -128, 124, 134, A.noob(0, 0, 1, { arms: [64, 64], face: 'shock', crown: 1, look: [2, 2] })); pic('fists', -62, -128, 124, 134, A.noob(0, 0, 1, { arms: [120, 120], face: 'angry', crown: 1 }));
// the coins that lie at the bottom: how high they are at x (0 to 1)
const hill = (x, seed) => .56 + .11 * sin(x * 7.3 + seed) + .08 * sin(x * 15.1 + seed * 2.7) + .36 * Math.pow(abs(x - .5) * 2, 2);
function heapUp(c, w, h, U, top, k, seed) {
  if (k <= 0) return; const r = 13 * U, N = Math.ceil(w / (r * 1.3)), rows = Math.ceil(top / (r * .62)); c.fillStyle = A.GOLD[2]; c.beginPath(); c.moveTo(0, h + 2); for (let i = 0; i <= 24; i++) c.lineTo(w * i / 24, h - max(0, top * hill(i / 24, seed) * k - r * .3)); c.lineTo(w, h + 2); c.fill();
  for (let j = rows + 3; j >= 0; j--) for (let i = 0; i <= N; i++) { const a = i * 31 + j * 7, x = (i + (j % 2) * .5 + (hash(a, seed) - .5) * .6) * w / N, lift = j * r * .62, H = top * hill(x / w, seed), on = (H * k - lift) / (r * 1.2); if (lift > H || on <= 0) continue; const s = U * (1.16 + .2 * hash(a, 6)) * min(1, on); put(c, 'flat', x, h - lift + 2 * U, (hash(a, 5) - .5) * .5, s); }
}

function star(c, x, y, r, a) { if (r <= .2) return; c.globalAlpha = min(1, a); c.fillStyle = '#fffbe2'; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i * PI / 4, d = i % 2 ? r * .3 : r; c.lineTo(x + cos(q) * d, y + sin(q) * d); } c.fill(); c.globalAlpha = 1; }
function dust(c, x, y, e, S, dir) { c.fillStyle = '#fff'; for (let j = 0; j < 5; j++) { const q = (e * 2.4 + j * .2) % 1; c.globalAlpha = .34 * (1 - q); c.beginPath(); c.arc(x - dir * q * 52 * S, y - (3 + 12 * q) * S, (4 + 8 * q) * S, 0, TAU); c.fill(); } c.globalAlpha = 1; }
// the big safe: a ring with bolts, the door that fits into it, its wheel, its other side, and what is inside
{ const D = (r, c, x = '') => `<circle r="${r}" fill="${c}"${x}/>`, at = (r, a) => A.pt(cos(a) * r, sin(a) * r), dots = (k, r, w, c) => `<path d="${A.n(k, j => `M${at(r, (j + .5) * TAU / k)}h.1`)}" stroke="${c}" stroke-width="${w}"/>`;
  box('ring', 96, 96, 96, D(94, '#26323e') + D(92, '#4d5c6d') + `<path d="M-65-65A92 92 0 0 1 65-65" stroke="#8a9cb0" stroke-width="4"/>` + D(80, '#26323e') + dots(16, 86, 7, '#26323e') + dots(16, 86, 4, '#aebccb'));
  box('door', 80, 80, 80, D(78, '#33404e') + D(75, '#7f93a8') + D(60, '#5f7084') + D(57, '#6d8096') + '<path d="M-51-27A57.500 57.500 0 0 1 51-27L45-24A51 51 0 0 0-45-24z" fill="#9fb2c6"/>' + dots(12, 67.5, 8, '#4d5c6d') + dots(12, 67.5, 4.5, '#c3cdd6') + `<path d="M-72-30H-60V-18H-72zM-72 18H-60V30H-72z" fill="${A.GOLD[2]}"/>`);
  box('wheel', 42, 42, 42, `<path d="${A.n(5, j => `M0 0L${at(36, j * TAU / 5)}`)}" stroke="${A.GOLD[3]}" stroke-width="10"/><circle r="27" stroke="${A.GOLD[3]}" stroke-width="10"/><circle r="27" stroke="${A.GOLD[0]}" stroke-width="6"/><path d="${A.n(5, j => `M0 0L${at(36, j * TAU / 5)}`)}" stroke="${A.GOLD[0]}" stroke-width="6"/><path d="M-19-19A27 27 0 0 1 19-19" stroke="${A.GOLD[1]}" stroke-width="2.400"/>${D(11, A.GOLD[2])}${D(8, A.GOLD[0])}`);
  box('inner', 80, 80, 80, D(78, '#26323e') + D(74, '#5b6876') + D(50, '#46535f') + A.n(6, j => `<path transform="rotate(${j * 60})" d="M40-7H70V7H40z" fill="#aebccb"/><path transform="rotate(${j * 60})" d="M40 1H70V7H40z" fill="#7f8d9a"/>`) + D(22, '#33404e') + D(15, A.GOLD[2]));
  box('inside', 78, 78, 78, D(77, '#3d2606') + D(77, '#8a5a0c', ' opacity=".5"') + `<path d="M-70-24H70V-18H-70z" fill="#5a3a0a"/>${A.bars(-36, -24, .7, 2)}${A.bars(0, -24, .7, 3)}${A.bars(37, -24, .7, 2)}`);
  pic('vgold', -84, -44, 168, 50, A.heap(0, 4, 164, 40, 9, { r: 8 }) + A.gem(-34, -18, .9, A.GEMS[1], -14) + A.gem(40, -16, 1, A.GEMS[0], 12)); pic('vin', -60, -150, 120, 156, A.noob(0, 0, 1, { face: 'money', crown: 2, chain: 1, arms: [128, 128] })); pic('vmad', -60, -150, 120, 156, A.noob(0, 0, 1, { face: 'angry', crown: 2, chain: 1, arms: [30, 30] })); }

export const FX = {
  // coins fall over the whole profile, more and more of them, and what comes down piles up at the bottom
  'qa-rain': {
    intro: 5200, still: 4200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, k = smooth((T - .9) / 4.4), top = h * .2;
      for (let j = 0; j < 64; j++) { const D = 1.1 + .5 * hash(j, 2), s0 = hash(j, 1) * 4.6, calm = T > 6, P = calm ? 5.5 : D + .25, e0 = T - s0 * (calm ? 1 : .8); if (e0 < 0 || (calm && j > 17)) continue; const n = floor(e0 / P), e = (e0 % P) / D; if (e > 1) continue; const x = w * hash(j + n * 64, 3), y1 = h - top * hill(x / w, 2) * k, y = mix(-20 * U, y1, e * (.45 + .55 * e)), a = e * (9 + 6 * hash(j, 4)) + j, s = (.62 + .5 * hash(j, 6)) * U; put(c, 'coin', x + sin(e * 5 + j) * 6 * U, y, .35 * sin(a * .6), s * max(.14, abs(cos(a))), s); }
      heapUp(c, w, h, U, top, k, 2);
      for (let j = 0; j < 5; j++) { const x = [.09, .9, .76, .24, .97][j], e = T - 3.4 - j * .35, s = pop(e / .5) * U; if (s > 0) put(c, 'gem' + j % 4, x * w, h - top * hill(x, 2) * k * .72, (hash(j, 8) - .5) * .8, s * 1.15); }
      for (let j = 0; j < 7; j++) { const e = (T - 4 + j * .9) % 6.3; if (T < 4 || e > .8 || e < 0) continue; const x = w * hash(j + floor(T / 6.3) * 7, 9), q = sin(e / .8 * PI); star(c, x, h - top * hill(x / w, 2) * k * .8, 8 * U * q, q); }
    },
  },
  // boxes, bears and everything else fall in until the profile is half full. Then he looks over the top of it
  'qa-boxes': {
    intro: 5600, still: 6200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = .92 * U;
      if (st.w !== w || st.h !== h) {     // where everything ends up: each thing goes to the lowest place there is
        st.w = w; st.h = h; const C = Math.ceil(w / (4 * S)), sky = new Float32Array(C), L = []; for (let i = 0; i < 90; i++) { const k = KINDS[floor(hash(i, 4) * KINDS.length)], [bw, bh] = A.SIZE[k], n = max(2, Math.ceil(bw * .88 / 4)); let best = 1e9, at = 0; for (let x = 0; x + n <= C; x++) { let y = 0; for (let j = 0; j < n; j++) y = max(y, sky[x + j]); const v = y + hash(x, i) * 9; if (v < best) { best = v; at = x; } } let y = 0; for (let j = 0; j < n; j++) y = max(y, sky[at + j]); if (y * S > h * .36) break; for (let j = 0; j < n; j++) sky[at + j] = y + bh - 1.5; L.push([k, (at + n / 2) * 4 * S, h - y * S, (hash(i, 7) - .5) * .09, hash(i, 8) > .5 || !'bear duck pig cactus'.includes(k) ? 1 : -1]); }
        st.L = L; let m = 0, x = C / 2; for (let j = floor(C * .2); j < C * .8; j++) { let q = 0; for (let d = -8; d < 8; d++) q += sky[min(C - 1, max(0, j + d))]; if (q > m) { m = q; x = j; } } st.x = x * 4 * S; st.y = h - max(...sky.slice(max(0, x - 9), x + 9)) * S;
      }
      const L = st.L, gap = 3.9 / L.length, last = .3 + L.length * gap + .5, up = T - last;
      if (up > 0) { const q = up < 9 ? pop(up / .5) : pop(((up % 9) + .0) / .5) * (1 - smooth(((up % 9) - 8.4) / .5)), q1 = up < 9 ? q * (1 - smooth((up - 8.4) / .5)) : q; put(c, 'peek', st.x, st.y + (1 - q1) * 44 * S, .05 * sin(T * 1.7), S * 1.1); }
      L.forEach(([k, x, y, a, f], i) => { const e = T - .3 - i * gap, D = .5; if (e < 0) return; const z = min(1, e / D), b = e - D, hop = b > 0 && b < .26 ? sin(b / .26 * PI) * 5 * U : 0, sq = b > 0 && b < .16 ? 1 - .14 * sin(b / .16 * PI) : 1; put(c, k, x, mix(-60 * U, y, z * z) - hop, a + (1 - z) * f * .7, S * f * (2 - sq), S * sq); });
    },
  },
  // he runs across with a sack full of coins and loses them on the way, then he comes back and picks up every single one
  'qa-thief': {
    intro: 7600, still: 2300, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = min(1.15 * U, h / 190), P = 12.5, n = floor(T / P), e = T % P, dir = n % 2 ? -1 : 1, A0 = -70 * S, A1 = w + 70 * S, W = A1 - A0, way = z => (dir > 0 ? A0 + W * z : A1 - W * z), go = (e - .3) / 3.1, back = (e - 4.7) / 3.4, Y = h - 6 * U;
      for (let j = 0; j < 22; j++) { const p = (j + .8) / 23, e0 = e - .3 - p * 3.1; if (e0 < 0) continue; const gone = back > 0 && back > 1 - p; if (gone) { const q = (back - (1 - p)) * 3.4 / .3; if (q < 1) { c.globalAlpha = 1 - q; put(c, 'coin', way(p), Y - 30 * S - q * 40 * S, 0, .8 * U * (1 - q * .3)); c.globalAlpha = 1; } continue; } const a = .9 + .35 * hash(j + n, 1), f = 150 * S, x = way(p) - dir * 26 * S + (hash(j + n, 2) - .5) * 30 * S; let y, s = 1; if (e0 < a * .62) { const q = e0 / (a * .62); y = -f * (1 - q * q); } else { const b = (e0 - a * .62) / (.45 * a); y = b < 1 ? -34 * S * 4 * b * (1 - b) : 0; s = b < 1 ? 1 : 0; } const spin = cos(e0 * 15 + j), r = (.72 + .2 * hash(j, 5)) * U; if (s) put(c, 'coin', x, Y - 9 * r + y, 0, r * max(.16, abs(spin)), r); else put(c, 'flat', x, Y - 4 * r, 0, r); }
      const hop = z => abs(sin(z * 27)), lean = z => .12 * sin(z * 27 + .6);
      if (go > 0 && go < 1) { dust(c, way(go) - dir * 30 * S, Y, e, S, dir); put(c, 'run', way(go), Y - 13 * S * hop(go), dir * .1 + lean(go), S * dir, S); }
      if (back > 0 && back < 1) put(c, 'back', way(1 - back), Y - 9 * S * hop(back), -dir * .16 + lean(back), -S * dir, S);
      const q = (e - 8.5) / 2.6; if (q > 0 && q < 1) put(c, 'fists', w * (dir > 0 ? .16 : .84), Y + (1 - pop(q * 5) * (1 - smooth((q - .82) * 6))) * 130 * S - 5 * S * abs(sin(e * 11)), .05 * sin(e * 22), S);
    },
  },
  // a round safe door rolls in, its wheel turns, and it swings open: gold, and him in the middle of it. He closes it again
  'qa-vault': {
    intro: 7200, still: 5200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = min(w / 250, h / 300, 1.5 * U), P = 14, n = floor(T / P), e = T % P, R = 92 * S, X = w / 2, Y = h - R - 12 * S, roll = n ? 1 : smooth(T / 1.1), x = mix(-R * 1.4, X, roll), turn = (roll - 1) * (X + R * 1.4) / R;
      const spin = smooth((e - 1.3) / 1.5) * 5.2 - smooth((e - 11.6) / 1.2) * 5.2, open = smooth((e - 2.9) / 1.1) * (1 - smooth((e - 10.3) / .8)), ang = open * 2.02, k = cos(ang);
      if (open > 0) { c.save(); c.globalAlpha = .2 * open; c.fillStyle = '#ffe28a'; for (let j = 0; j < 11; j++) { const a = j * TAU / 11 + T * .11, d = .1 + .05 * sin(j * 2.3); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + cos(a - d) * (w + h), Y + sin(a - d) * (w + h)); c.lineTo(X + cos(a + d) * (w + h), Y + sin(a + d) * (w + h)); c.fill(); } c.restore(); glow(c, X, Y, R * 2.1, .7 * open); }
      put(c, 'ring', x, Y, turn, S);
      if (roll >= 1 && open > 0) {
        c.save(); c.beginPath(); c.arc(X, Y, 76 * S, 0, TAU); c.clip(); put(c, 'inside', X, Y, 0, S); const up = pop((e - 4.3) / .6) * (1 - smooth((e - 9.9) / .5)); if (up > 0) put(c, e > 8.6 ? 'vmad' : 'vin', X, Y + 72 * S + (1 - up) * 110 * S, .04 * sin(e * 3), 1.12 * S); put(c, 'vgold', X, Y + 78 * S, 0, S); c.restore();
      }
      if (k >= 0) { put(c, 'door', x - 78 * S * (roll >= 1 ? 1 - max(.04, k) : 0), Y, turn, S * (roll >= 1 ? max(.04, k) : 1), S); if (k > .05) { c.save(); c.translate(x - 78 * S * (roll >= 1 ? 1 - k : 0), Y); c.scale(roll >= 1 ? k : 1, 1); put(c, 'wheel', 0, 0, turn + spin, S); c.restore(); } } else put(c, 'inner', X - 78 * S * (1 - k), Y, 0, -S * k, S);
      for (let j = 0; j < 34; j++) { const s0 = 3.3 + hash(j, 1) * 1.9 + n * 0, z = e - s0, D = 1.5 + .7 * hash(j, 2); if (z < 0 || z > D) continue; const a = -PI / 2 + (hash(j + n, 3) - .5) * 2.5, v = (150 + 190 * hash(j, 4)) * S, px = X + cos(a) * v * z, py = Y + sin(a) * v * z * 1.2 + 190 * S * z * z, r = (.6 + .5 * hash(j, 5)) * U, q = cos(z * 12 + j); if (j % 6 === 5) put(c, 'gem' + j % 4, px, py, z * 4, r * 1.1); else put(c, 'coin', px, py, 0, r * max(.15, abs(q)), r); }
      if (open > .5) for (let j = 0; j < 6; j++) { const q = ((T * .8 + j * .37) % 1.9) / .7; if (q < 1) star(c, X + (hash(j + floor(T), 6) - .5) * 120 * S, Y + (20 + 40 * hash(j, 7)) * S, 7 * S * sin(q * PI), sin(q * PI)); }
    },
  },
};
