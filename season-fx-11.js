// Drawn profile effects for the eleventh set of limited items, in the same shape as the FX_DRAW entries in script.js. They use
// its helpers (fxClamp, fxBlob) as globals. Every frame is worked out from t alone, so a still picture at any moment
// comes out the same. Loaded with that month's items (loadSeasonMonth in script.js).
import * as A from './season-art-11.js?v=1';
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
for (const [k] of [['f22-top'], ['f35a-top'], ['f47-top'], ['f22-side'], ['f35b-side'], ['f117-f34']]) pic(k, -56, -56, 112, 112, A.jet(k, 0, 0)); pic('dark', -56, -56, 112, 112, A.jet('f117-f34', 0, 0, 1, { tones: 'night' }));
pic('missile', -40, -14, 74, 28, A.missile(0, 0, 1, 0, false)); pic('burst', -46, -46, 92, 92, A.burst(0, 0, 1, 5)); pic('chute', -24, -40, 48, 54, A.chute(0, 0)); pic('light', -16, -34, 32, 38, A.searchlight(0, 0, 1, 0));
pic('tower', -42, -192, 84, 194, A.tower(0, 0, 1, { on: 0, lit: .5 })); pic('gun', -34, -56, 90, 60, A.gun(0, 0, .8)); pic('radar', -26, -56, 52, 60, A.radar(0, 0, .9)); pic('city', 0, -70, 640, 72, A.skyline(0, 640, 0, 14, 62, 24, 44, 27, A.NIGHT, .45, .8));
pic('wing', -14, -10, 28, 20, '<path d="M-12 6L4-8 12-6 2 7z" fill="#67737d"/><path d="M-12 6L4-8 6-7.600-6 6.600z" fill="#aab5bd"/>'); pic('tail', -10, -10, 20, 20, '<path d="M-7 8L0-9 6-7 7 8z" fill="#3b444c"/><path d="M-7 8L0-9 2-8.500-2 8z" fill="#8d99a2"/>');

// smoke along a path: every puff stays where the jet was, grows and goes out. at: seconds -> [x, y], from T0 to T1
function smoke(c, at, t, T0, T1, life, U, col, r0 = 2.6, r1 = 13, al = .5, gap = .03) { for (let e = Math.ceil(max(T0, t - life) / gap) * gap; e <= min(t, T1); e += gap) { const [x, y] = at(e), q = (t - e) / life, j = floor(e / gap); glow(c, x + (hash(j, 3) - .5) * 5 * q * U, y + (hash(j, 5) - .5) * 5 * q * U, mix(r0, r1, Math.sqrt(q)) * U * (.8 + .4 * hash(j, 7)), al * (1 - q) * min(1, (t - e) / .04), col); } }
const dir = (at, e) => { const [a, b] = at(e - .02), [x, y] = at(e + .02); return atan2(y - b, x - a); };
// the fire behind a jet: x y is the end of the engine, turn: where the jet flies to
function fire(c, x, y, turn, s, t, l = 1) { const f = 1 + .14 * sin(t * 71) + .08 * sin(t * 113); c.save(); c.translate(x, y); c.rotate(turn); glow(c, -5 * s, 0, 11 * s, .5); for (const [k, col] of [[1, '#ff7a24'], [.68, '#ffc35a'], [.36, '#fff6d8']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -2 * s * k); c.quadraticCurveTo(-8 * s * k * l, -2.4 * s * k, -17 * s * k * f * l, 0); c.quadraticCurveTo(-8 * s * k * l, 2.4 * s * k, 0, 2 * s * k); c.fill(); } c.restore(); }
function beam(c, x, y, a, l, w0, w1, al, col = '225,238,255') { if (al <= 0) return; c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(-w0, 0); c.lineTo(-w1, -l); c.lineTo(w1, -l); c.lineTo(w0, 0); c.fill(); c.restore(); }
function hex(c, x, y, r) { c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + r * sin(k * PI / 3), y - r * cos(k * PI / 3)); c.closePath(); }

const SMOKE = [[232, 74, 54], [250, 250, 250], [80, 170, 235], [250, 250, 250], [232, 74, 54]];
export const FX = {
  // five jets in a V go up over the profile, each with smoke of its own colour. Later one more crosses, high up
  'za-flyover': {
    intro: 5200, still: 1750, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, S = .62 * U, X = w / 2, D = min(66 * U, w * .17), V = (h + 330 * U) / 2.2, at = k => e => { const o = k - 2, q = e - .35; return [X + o * D + o * abs(o) * max(0, q - 1.3) ** 2 * 26 * U, h + (60 + abs(o) * 44) * U - q * V * (1 + .1 * q)]; };
      for (const k of [0, 4, 1, 3, 2]) smoke(c, at(k), T, .2, 3, 2.9, U, SMOKE[k], 3.4, 21, .44, .014);
      for (const k of [0, 4, 1, 3, 2]) { const [x, y] = at(k)(T); if (y < -80 * U || y > h + 80 * U) continue; const a = dir(at(k), T); for (const m of [-1, 1]) fire(c, x - cos(a) * 45 * S - sin(a) * m * 3.6 * S, y - sin(a) * 45 * S + cos(a) * m * 3.6 * S, a, S * 1.1, T + k); put(c, k === 2 ? 'f47-top' : k % 2 ? 'f22-top' : 'f35a-top', x, y, a + PI / 2, S * (k === 2 ? 1.2 : 1)); }
      if (T > 5.5) { const P = 11, n = floor((T - 5.5) / P), e = (T - 5.5) % P, L = n % 2 ? -1 : 1, y0 = h * (.16 + .5 * hash(n, 2)), y1 = y0 - h * (.08 + .16 * hash(n, 3)), p = q => { const z = q / 6.5; return [L > 0 ? mix(-60 * U, w + 90 * U, z) : mix(w + 60 * U, -90 * U, z), mix(y0, y1, z)]; }; smoke(c, p, e, 0, 7, 3.4, U, SMOKE[n % 3], 1.8, 9, .42, .028); const [x, y] = p(e), a = dir(p, e); if (e < 7) put(c, ['f22-top', 'f35a-top', 'f47-top'][n % 3], x, y, a + PI / 2, .36 * U); }
    },
  },
  // the lights look around until all of them have found the jet, then they follow it
  'za-searchlights': {
    intro: 3000, still: 6200, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 15000, T = (t % LOOP) / 1000, n = floor(t / LOOP), up = smooth(t / 900), g0 = c.createLinearGradient(0, h, 0, h * .1); g0.addColorStop(0, `rgba(5,9,20,${.72 * up})`); g0.addColorStop(1, 'rgba(5,9,20,0)'); c.fillStyle = g0; c.fillRect(0, 0, w, h);
      const L = n % 2 ? -1 : 1, p = e => { const z = (e - 1.5) / 11.5; return [L > 0 ? mix(-50 * U, w + 50 * U, z) : mix(w + 50 * U, -50 * U, z), h * .42 - sin(z * PI) * h * .2 + sin(e * 1.6) * 5 * U]; }, [jx, jy] = p(T), k = max(3, min(6, Math.round(w / (120 * U)))), G = h - 10 * U; let lit = 0;
      for (let i = 0; i < k; i++) { const x = w * (i + .5) / k, y = G - 24 * U * up, on = smooth((T - 3.9 - i * .45) / .7) * (1 - smooth((T - 11.6 - i * .2) / .8)), free = sin(T * (.55 + .3 * hash(i, 4)) + i * 2.3) * .62, a = mix(free, atan2(jx - x, y - jy), on), l = mix(h * .95, hypot(jx - x, jy - y) * 1.35, on); lit += on; beam(c, x, y - 12 * U, a, l, 6 * U, mix(38, 26, on) * U * l / (h * .8), (.42 + .16 * on) * up); }
      lit /= k; if (lit > .02) glow(c, jx, jy, 66 * U, .34 * lit, [225, 238, 255]);
      const s = .74 * U; c.save(); if (L < 0) { c.translate(jx, 0); c.scale(-1, 1); c.translate(-jx, 0); } const a = sin(T * 1.6 + .8) * .05; put(c, 'dark', jx, jy, a, s); if (lit > .02) { c.globalAlpha = lit; put(c, 'f117-f34', jx, jy, a, s); c.globalAlpha = 1; } c.restore();
      for (let i = 0; i < k; i++) { const x = w * (i + .5) / k, y = G - 24 * U * up; put(c, 'light', x, y + 7 * U, 0, .8 * U); glow(c, x, y - 12 * U, 20 * U, .8 * up, [255, 250, 225]); }
      const cw = max(w, 460 * U), cs = cw / 640; put(c, 'city', (w - cw) / 2, h + 2 + (1 - up) * 70 * U, 0, cs, cs * 1.05);
    },
  },
  // floor by floor the tower goes up, then the gun, the radar and the shield. Later the shield takes a hit now and then
  'za-tower': {
    intro: 7600, still: 9400, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), T = t / 1000, K = min(1.25 * U, (h - 40 * U) / 262), X = w / 2, G = h - 2 * U, N = 22, STEP = .17, H = 192 * K, cw = max(w, 460 * U), cs = cw / 640, up = smooth(T / .8);
      if (T > 5.4) glow(c, X, G - H * .55, 210 * K * smooth((T - 5.4) / 1.4), .3, [120, 200, 255]);
      put(c, 'city', (w - cw) / 2, h + 2 + (1 - up) * 70 * U, 0, cs, cs * .8);
      for (let i = 0; i < N; i++) { const q = (T - .5 - i * STEP) / .42; if (q <= 0) continue; const b = 1 - i / N, a = 1 - (i + 1) / N, z = q < 1 ? 1 - q * q : 0, bump = q > 1 ? exp(-(q - 1) * 3) * sin((q - 1) * 9) * 1.6 * K : 0; c.globalAlpha = min(1, q * 3); put(c, 'tower', X, G + 2 * K - z * (90 + i * 4) * K + bump, 0, K, K, [max(0, a), min(1, b + .004)]); c.globalAlpha = 1; if (q > 1 && q < 1.9) for (const m of [-1, 1]) glow(c, X + m * mix(33, 22, i / N) * K, G - (i + .1) / N * H, (5 + 9 * (q - 1)) * K, .4 * (1.9 - q), [230, 226, 215]); }
      const done = .5 + N * STEP + .45, g = pop((T - done) / .45), r = pop((T - done - .35) / .45), top = G - 187 * K; if (g > 0) put(c, 'gun', X - 7 * K, top, 0, .4 * K * g); if (r > 0) { c.save(); c.translate(X + 12 * K, top); c.scale(cos(T * 1.3) * .75 + .25 || .1, 1); put(c, 'radar', 0, 0, 0, .42 * K * r); c.restore(); }
      // the shield: a dome of hexagons that grows from its top downwards, each one lights up for a moment
      const s0 = done + .9, q = (T - s0) / 1.7, rx = min(112 * K, w * .47), ry = 224 * K, R = 15 * K; if (q > 0) {
        const HIT = []; for (let n = 0; n < 2; n++) { const P = 5.2, e = T - s0 - 3.6 - n * 2.6; if (e < 0) continue; const m = floor(e / P), z = e - m * P, a = (hash(m * 2 + n, 8) - .5) * 1.9; HIT.push([X + sin(a) * rx, G - cos(a) * ry, z, a]); }
        c.save(); c.beginPath(); c.ellipse(X, G, rx, ry, 0, PI, TAU); c.closePath(); c.clip(); const g1 = c.createRadialGradient(X, G, rx * .5, X, G, ry); g1.addColorStop(0, 'rgba(120,205,255,0)'); g1.addColorStop(1, 'rgba(120,205,255,.26)'); c.fillStyle = g1; c.globalAlpha = smooth(q); c.fillRect(X - rx, G - ry, 2 * rx, ry); c.lineWidth = 1.1 * K;
        const dx = R * Math.sqrt(3); for (let j = 0; j * R * 1.5 < ry + R; j++) for (let i = -floor(rx / dx) - 1; i <= rx / dx + 1; i++) { const x = X + (i + (j % 2) / 2) * dx, y = G - ry + j * R * 1.5, v = (y - G + ry) / ry, on = (q - v * .75) / .25; if (on <= 0) continue; const edge = min(1, hypot((x - X) / rx, (y - G) / ry)); let f = max(0, 1 - on * .9) * .8; for (const [hx, hy, z] of HIT) if (z > .9 && z < 2.6) { const d = hypot(x - hx, y - hy) / (120 * K), w0 = (z - .9) * 1.5; f = max(f, (1 - abs(d - w0) * 5) * (1 - (z - .9) / 1.7)); } c.globalAlpha = min(1, on) * (.1 + .42 * edge ** 3); c.strokeStyle = '#a5defc'; hex(c, x, y, R); c.stroke(); if (f > .02) { c.globalAlpha = min(.75, f); c.fillStyle = '#d6f1ff'; hex(c, x, y, R * .92); c.fill(); } }
        c.restore(); c.globalAlpha = .85 * smooth((q - .3) / .6); c.strokeStyle = '#d3efff'; c.lineWidth = 1.8 * K; c.beginPath(); c.ellipse(X, G, rx, ry, 0, PI, TAU); c.stroke(); c.globalAlpha = 1;
        for (const [hx, hy, z, a] of HIT) { if (z < .9) { const l = (1 - z / .9) * h * 1.05, at = e => { const d = (1 - e / .9) * h * 1.05; return [hx + sin(a * .8) * d, hy - cos(a * .8) * d]; }, [x, y] = at(z); smoke(c, at, z, 0, .9, .5, U, [225, 228, 232], 1.6, 5, .45, .006); put(c, 'missile', x, y, atan2(cos(a * .8), -sin(a * .8)), .42 * U); if (!l) break; } else if (z < 1.7) { const e = (z - .9) / .8; glow(c, hx, hy, 54 * K * (.4 + e), .9 * (1 - e), [255, 206, 120]); c.globalAlpha = 1 - e; put(c, 'burst', hx, hy, a, (.35 + .45 * Math.sqrt(e)) * K); c.globalAlpha = 1; } }
      }
    },
  },
  // seen from above: a jet turns hard and drops flares behind it, each one burns and falls
  'za-flares': {
    intro: 6000, still: 2700, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 9, T = t / 1000, m = floor(T / LOOP), S = .74 * U;
      for (const n of [m - 1, m]) {
        if (n < 0) continue; const e = T - n * LOOP, L = n % 2 ? -1 : 1, X0 = L > 0 ? -.12 * w : 1.12 * w, p = q => { const z = q / 3.6, a = smooth(z) * 1.9 - .35, R = h * .52; return [X0 + L * (w * .95 * z + sin(z * 3) * 22 * U), h * .8 - z * h * .12 - (1 - cos(max(0, a))) * R * 1.3 * max(.15, z)]; };
        smoke(c, p, e, 0, 4.2, 1.6, U, [240, 246, 250], 1.8, 7, .24, .016);
        for (let i = 0; i < 16; i++) { const b = .75 + i * .13, q = e - b; if (q <= 0 || q > 4.6) continue; const [x0, y0] = p(b), a = dir(p, b), s = i % 2 ? 1 : -1, v = (54 + 40 * hash(i, 2)) * U, k = 1 - exp(-q * 1.5), F = z => { const g = 1 - exp(-z * 1.5); return [x0 + (cos(a) * 60 * U - sin(a) * s * v) * g, y0 + (sin(a) * 60 * U + cos(a) * s * v) * g + 15 * z * z * U + 10 * z * U]; }, [x, y] = F(q), al = 1 - smooth((q - 3.2) / 1.4); if (!k) continue; smoke(c, F, q, 0, 4, 1.15, U, [235, 225, 214], 2, 8, .24 * al, .036); const f = .85 + .25 * sin(t / 23 + i * 5) + .1 * sin(t / 41 + i); glow(c, x, y, 25 * U * f, .75 * al, [255, 150, 60]); glow(c, x, y, 10 * U * f, al, [255, 244, 214]); }
        if (e < 4.4) { const [x, y] = p(e), a = dir(p, e), bank = 1 - .32 * smooth((e - .7) / .7) * (1 - smooth((e - 2.9) / .7)); for (const g of [-1, 1]) fire(c, x - cos(a) * 45 * S - sin(a) * g * 3.4 * S, y - sin(a) * 45 * S + cos(a) * g * 3.4 * S, a, S * 1.1, T + n, 1.2); put(c, n % 3 === 1 ? 'f35a-top' : 'f22-top', x, y, a + PI / 2, S * bank, S); }
      }
    },
  },
  // a missile catches up with a jet, the pieces fall and the pilot comes down on a parachute
  'za-intercept': {
    intro: 5000, still: 2950, make: () => ({}),
    draw(c, st, t, w, h) {
      const U = begin(c, w, h), LOOP = 16, T = t / 1000, n = floor(T / LOOP), e = T - n * LOOP, L = n % 2 ? -1 : 1, HIT = 2.9, X = x => (L > 0 ? x : w - x), jet = q => { const z = q / HIT; return [X(mix(w + 70 * U, w * .4, z)), h * .3 - sin(z * 2.6) * h * .07 + z * z * h * .02]; }, [hx, hy] = jet(HIT);
      const mis = q => { const z = fxClamp((q - .9) / (HIT - .9)), [tx, ty] = jet(HIT), a = 1 - z, sx = X(w * .1), sy = h + 34 * U, mx = X(w * .02), my = h * .28; return [a * a * a * sx + 3 * a * a * z * sx + 3 * a * z * z * mx + z * z * z * tx, a * a * a * sy + 3 * a * a * z * (h * .62) + 3 * a * z * z * my + z * z * z * ty]; };
      smoke(c, jet, e, 0, HIT, 1.9, U, [245, 248, 250], 1.3, 6, .4, .035); smoke(c, mis, e, .9, HIT, 1.7, U, [224, 226, 230], 2, 11, .62, .02);
      if (e < HIT) {
        const [x, y] = jet(e), a = dir(jet, e), s = .72 * U; c.save(); c.translate(x, y); if (L > 0) { c.scale(1, -1); c.rotate(-a); } else c.rotate(a); fire(c, -47 * s, -1 * s, 0, s * 1.2, T); put(c, n % 3 === 2 ? 'f35b-side' : 'f22-side', 0, 0, 0, s, s); c.restore();
        if (e > .9) { const [q, r] = mis(e), b = dir(mis, min(e, HIT - .03)); fire(c, q - cos(b) * 18 * U, r - sin(b) * 18 * U, b, U, T, 1.2); put(c, 'missile', q, r, b, .62 * U); }
        const lock = smooth((e - 1.1) / .3); if (lock > 0) { const r = mix(64, 38, lock) * U; c.globalAlpha = lock * (e > 1.9 ? (floor(e * 9) % 2 ? .95 : .5) : .85); c.strokeStyle = '#ff5b45'; c.lineWidth = 2 * U; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(x + i * r, y + j * r * .55); c.lineTo(x + i * r, y + j * r * .8); c.lineTo(x + i * r * .75, y + j * r * .8); c.stroke(); } c.globalAlpha = 1; }
      } else {
        const q = e - HIT, V = -L * 74 * U;
        for (let i = 0; i < 6; i++) { const vx = V * (.5 + .9 * hash(i, 1)) + (hash(i, 2) - .5) * 90 * U, vy = -(20 + 70 * hash(i, 3)) * U, F = z => [hx + vx * z, hy + vy * z + 78 * U * z * z], [x, y] = F(q); if (y > h + 60 * U) continue; smoke(c, F, q, 0, 5, .8, U, [112, 109, 112], 2, 8, .4, .025); if (q < 1.6) glow(c, x, y, 11 * U, .7 * (1 - q / 1.6), [255, 140, 50]); put(c, i % 3 ? 'wing' : 'tail', x, y, q * (3 + 5 * hash(i, 5)) * (i % 2 ? 1 : -1) + i, (.6 + .4 * hash(i, 6)) * U); }
        for (let i = 0; i < 11; i++) { const a = i * 2.4, r = (14 + 30 * hash(i, 7)) * U * (1 - exp(-q * 2.4)), al = .75 * (1 - q / 3.4); glow(c, hx + V * .3 * q + cos(a) * r, hy + sin(a) * r * .8 - 7 * q * U, (17 + 15 * q) * U, al, [48, 47, 50]); }
        if (q < 1) { glow(c, hx, hy, 130 * U * (.4 + q), .95 * (1 - q), [255, 190, 96]); c.globalAlpha = 1 - q; put(c, 'burst', hx, hy, 0, (.5 + 1.1 * Math.sqrt(q)) * U); c.globalAlpha = 1; }
        const z = q - .55; if (z > 0) { const y = hy - 34 * U * (1 - exp(-z * 3)) + 24 * U * max(0, z - .5) * min(1, z), x = hx + V * .22 * (1 - exp(-z)) + sin(z * .9) * 12 * U; if (y < h + 50 * U) { const o = pop((z - .35) / .5); if (o <= 0) { c.fillStyle = '#4a5546'; c.fillRect(x - 2 * U, y - 5 * U, 4 * U, 10 * U); } else put(c, 'chute', x, y, sin(z * 1.7) * .16, .95 * U * max(.25, o), .95 * U); } }
      }
    },
  },
};
