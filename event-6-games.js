// The night market's small games: Dumpling Folding, Lion Dance, Tile Match and Zodiac Tangram. The window, the clock and the server's
// part are the Easter games' (frame in event-5-games.js); Dragon Dance is a 3D game of its own in games/dragon/.
import { frame, note } from './event-5-games.js?v=6';
import { rnd, onCanvas, n as many, RED, GOLD, lantern, dumpling, steamer, drum, lionHead, envelope, garland } from './season-art-8.js?v=1';
import { gameName, tile, TILES } from './event-6-view.js?v=3';
import { FIGURES, COLORS, SHAPES, corners } from './event-6-tans.js?v=1';

const PI = Math.PI, Q2 = Math.SQRT2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const grad = (c, W, H, ...st) => { const g = c.createLinearGradient(0, 0, 0, H); st.forEach(([o, v]) => g.addColorStop(o, v)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

const tap = () => (document.body.classList.contains('is-mobile') ? 'Tap' : 'Click');

// ============================================================
// DUMPLING FOLDING: a hand of the gauge swings, press while it's in the bright part. Three folds are a dumpling
// ============================================================
function folding(x) {
  const { c, W, H, S } = x, u = Math.min(W / 640, H / 470, 1.5), cx = W * (W > 620 ? .42 : .5), cy = H * (W > 620 ? .58 : .5), R = 92 * u, sx = W > 620 ? W * .8 : W * .5, sy = W > 620 ? H * .78 : H * .88;
  const back = x.pic(W, H, g => { const Q = rnd(9); grad(g, W, H, [0, '#b8753a'], [1, '#8a4f22']); g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? 'rgba(80,42,14,.35)' : 'rgba(255,214,150,.18)'; const y = H * (i + .5) / 9; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y + Q() * 14 - 7, W * .7, y + Q() * 14 - 7, W, y); g.stroke(); }
    g.fillStyle = 'rgba(255,250,235,.10)'; g.beginPath(); g.ellipse(cx, cy + 8 * u, R * 1.75, R * 1.35, 0, 0, 2 * PI); g.fill(); g.fillStyle = 'rgba(255,250,235,.5)'; for (let i = 0; i < 90; i++) { const a = Q() * 2 * PI, d = R * (1.05 + Q() * .8); g.beginPath(); g.arc(cx + Math.cos(a) * d * 1.15, cy + 8 * u + Math.sin(a) * d * .85, (.6 + Q() * 1.5) * u, 0, 2 * PI); g.fill(); }
    if (W > 620) onCanvas(`<g transform="translate(${W * .12} ${H * .72})rotate(-62)scale(${u})"><path d="M-64-13H64V13H-64z" fill="#e0b276"/><path d="M-64 4H64V13H-64z" fill="#b88448"/><path d="M-64-8H64" stroke="#f6d8a8" stroke-width="3"/><path d="M-92-6H-64V6H-92zM64-6H92V6H64z" fill="#c98f4c"/></g>`)(g); });
  let hand = 0, dir = 1, zone = [.4, .22], fold = 0, open = 0, stop = 0, fly = null, come = 0, made = [], shake = 0;
  const next = () => { fold = 0; open = 0; come = 1; aim(); }, aim = () => { const w = clamp(.25 - x.score * .006, .15, .25), old = zone[0]; do { zone = [.06 + Math.random() * (.88 - w), w]; } while (Math.abs(zone[0] - old) < .16); };
  const press = () => {
    if (stop > 0 || fly || come > .4) return;
    if (hand >= zone[0] - .012 && hand <= zone[0] + zone[1] + .012) { fold++; note(360 + fold * 120, 0, .1, 'triangle', .13); if (fold >= 3) { fly = { t: 0, turn: Math.random() * .3 - .15 }; } else aim(); }
    else { stop = 700; shake = 1; note(150, 0, .2, 'square', .05, 80); }
  };
  const gx = cx, gy = cy - R * .2, gr = R * 1.62, ang = k => PI * (1.17 + k * .66);
  return {
    how: 'Press while the hand is in the bright part of the arc. Three folds make a dumpling.', aim: 'Fold 9 dumplings', start: () => { made = []; next(); come = 0; },
    tick(dt) {
      stop = Math.max(0, stop - dt); shake = Math.max(0, shake - dt / 300); come = Math.max(0, come - dt / 260); open += (fold / 3 - open) * Math.min(1, dt / 70);
      if (!stop && !fly) { hand += dir * dt / clamp(900 - x.score * 22, 560, 900); if (hand > 1) { hand = 1; dir = -1; } if (hand < 0) { hand = 0; dir = 1; } }
      if (fly) { fly.t += dt / 420; if (fly.t >= 1) { const i = made.length % 6; if (!i) made = []; made.push([[-19, -23], [17, -24], [-2, -18], [-26, -15], [25, -16], [4, -29]][i]); x.add(1, sx, sy - 60 * u); fly = null; next(); } }
    },
    paint(t) {
      back();
      const st = u * 1.35; S.put(c, 'steam' + made.map(m => m[0]).join('.'), [-46, -56, 92, 70], () => steamer(0, 0, 1, made.map(m => dumpling(m[0], m[1], .5)).join('') || '<path/>'), sx, sy, 0, st);
      const dx = come * -W * .5 + Math.sin(t / 22) * 5 * shake, X = cx + dx;
      if (!fly || fly.t < .12) {
        const f = open, lip = mix(-1, .72, f);      // the upper edge comes down over the filling
        c.fillStyle = 'rgba(60,28,8,.3)'; c.beginPath(); c.ellipse(X + 4 * u, cy + 9 * u, R * 1.04, R * mix(.98, .62, f), 0, 0, 2 * PI); c.fill();
        c.fillStyle = '#f7e7c4'; c.strokeStyle = '#cfae78'; c.lineWidth = 2 * u; c.beginPath(); c.ellipse(X, cy, R, R * .94, 0, 0, PI); c.bezierCurveTo(X - R, cy + lip * R * .5, X - R * .6, cy + lip * R * .98 - (1 - f) * 2, X, cy + lip * R * .94); c.bezierCurveTo(X + R * .6, cy + lip * R * .98, X + R, cy + lip * R * .5, X + R, cy); c.fill('nonzero'); c.stroke();
        if (f < .75) { c.globalAlpha = clamp((.75 - f) * 4, 0, 1); c.fillStyle = '#a8602f'; c.beginPath(); c.ellipse(X, cy + R * .1, R * .46, R * .36, 0, 0, 2 * PI); c.fill(); const Q = rnd(4); for (let i = 0; i < 26; i++) { const a = Q() * 2 * PI, d = Math.sqrt(Q()) * R * .4; c.fillStyle = ['#5fa04a', '#e08a4e', '#7a3f1a', '#a5d67a'][i % 4]; c.beginPath(); c.arc(X + Math.cos(a) * d, cy + R * .1 + Math.sin(a) * d * .78, 3.6 * u, 0, 2 * PI); c.fill(); } c.globalAlpha = 1; }
        if (f > .04) { c.fillStyle = '#fff6e0'; c.beginPath(); c.moveTo(X - R, cy); c.bezierCurveTo(X - R, cy + lip * R * .5 - R * .06, X - R * .6, cy + lip * R * .98, X, cy + lip * R * .94); c.bezierCurveTo(X + R * .6, cy + lip * R * .98, X + R, cy + lip * R * .5 - R * .06, X + R, cy); c.bezierCurveTo(X + R * .9, cy - R * .5 * (1 - f * .3), X - R * .9, cy - R * .5 * (1 - f * .3), X - R, cy); if (f > .3) c.fill(); }
        for (let i = 0; i < fold; i++) for (const m of [-1, 1]) { const a = PI * (.5 + m * (.09 + i * .13)); c.strokeStyle = '#c9a468'; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + Math.cos(a) * R * .96, cy + Math.sin(a) * R * .9); c.quadraticCurveTo(X + Math.cos(a) * R * .84, cy + Math.sin(a) * R * .78, X + Math.cos(a - m * .06) * R * .72, cy + Math.sin(a) * R * .68); c.stroke(); }
      }
      if (fly) { const k = smooth(fly.t), px = mix(cx, sx, k), py = mix(cy, sy - 30 * u, k) - Math.sin(k * PI) * 90 * u; S.put(c, 'dump', [-36, -24, 72, 42], () => dumpling(0, 0, 1), px, py, fly.turn + k * 6.2, mix(2.9, .68, k) * u); }
      c.lineCap = 'round'; c.strokeStyle = 'rgba(48,20,6,.62)'; c.lineWidth = 24 * u; c.beginPath(); c.arc(gx, gy, gr, ang(0), ang(1)); c.stroke();
      c.strokeStyle = '#e8c98c'; c.lineWidth = 15 * u; c.beginPath(); c.arc(gx, gy, gr, ang(0), ang(1)); c.stroke();
      c.lineCap = 'butt'; c.strokeStyle = '#e0402f'; c.lineWidth = 15 * u; c.beginPath(); c.arc(gx, gy, gr, ang(zone[0]), ang(zone[0] + zone[1])); c.stroke(); c.strokeStyle = '#ffd35c'; c.lineWidth = 5 * u; c.beginPath(); c.arc(gx, gy, gr, ang(zone[0]), ang(zone[0] + zone[1])); c.stroke(); c.lineCap = 'round';
      const a = ang(hand), hx = gx + Math.cos(a) * gr, hy = gy + Math.sin(a) * gr; c.strokeStyle = stop ? '#8c1420' : '#2a120a'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(hx - Math.cos(a) * 17 * u, hy - Math.sin(a) * 17 * u); c.lineTo(hx + Math.cos(a) * 17 * u, hy + Math.sin(a) * 17 * u); c.stroke();
      for (let i = 0; i < 3; i++) { c.fillStyle = i < fold ? '#ffd35c' : 'rgba(48,20,6,.5)'; c.beginPath(); c.arc(cx + (i - 1) * 22 * u, cy + R * 1.28, 6.5 * u, 0, 2 * PI); c.fill(); }
    },
    down: press, key(k, on) { if (k !== ' ' && k !== 'Enter' && k !== 'ArrowDown') return false; if (on) press(); return true; },
  };
}

// ============================================================
// LION DANCE: two drums, hit them when the beat reaches the ring. The lion moves with it
// ============================================================
function lion(x) {
  const { c, W, H, S } = x, u = Math.min(W / 620, H / 480, 1.5), hitY = H * .8, lane = [W / 2 - Math.min(W * .27, 190 * u), W / 2 + Math.min(W * .27, 190 * u)], FALL = 1500;
  const back = x.pic(W, H, g => { grad(g, W, H, [0, '#3f0c18'], [.6, '#7a1a24'], [1, '#4a1016']); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? 'rgba(255,200,110,.07)' : 'rgba(0,0,0,.06)'; g.beginPath(); g.moveTo(W / 2, H * .34); const a = i / 14 * 2 * PI, b = a + PI / 14; g.lineTo(W / 2 + Math.cos(a) * W, H * .34 + Math.sin(a) * W); g.lineTo(W / 2 + Math.cos(b) * W, H * .34 + Math.sin(b) * W); g.fill(); } onCanvas(garland(-10, 6, W + 10, 6, 26 * u, Math.max(4, Math.round(W / 110)), .72 * u, { kinds: false, cols: [RED, ['#e08a24', '#ffd277', '#8f4d0d']] }))(g); for (const X of lane) { g.fillStyle = 'rgba(20,4,8,.34)'; g.fillRect(X - 34 * u, H * .1, 68 * u, H * .7); g.strokeStyle = 'rgba(240,182,54,.35)'; g.lineWidth = 2; g.strokeRect(X - 34 * u, H * .1, 68 * u, H * .7); } });
  let beats = [], at = 0, hop = 0, mouth = 0, blink = 0, kick = [0, 0], word = null, row = 0;
  const plan = () => { beats = []; let t = 1900; const end = 43600; while (t < end) { const hard = t / end, two = Math.random(); const side = Math.random() < .5 ? 0 : 1; beats.push({ t, side }); if (two < .1 + hard * .14) beats.push({ t, side: 1 - side }); const r = Math.random(); t += r < .16 + hard * .22 ? 300 : r < .84 ? 600 : 900; } };
  const boom = side => { note(side ? 150 : 105, 0, .26, 'sine', .3, side ? 82 : 48); note(side ? 900 : 420, 0, .03, 'square', .035); };
  const hit = side => {
    kick[side] = 1; boom(side);
    const b = beats.filter(q => !q.done && q.side === side && Math.abs(q.t - at) < 170).sort((p, q) => Math.abs(p.t - at) - Math.abs(q.t - at))[0]; if (!b) { row = 0; return; }
    const off = Math.abs(b.t - at), great = off < 75; b.done = true; row++; hop = 1; mouth = 1; x.add(great ? 2 : 1, lane[side], hitY - 60 * u, true); x.burst(lane[side], hitY, great ? 12 : 6, great ? ['#ffd35c', '#fff3cf'] : ['#fff', '#ff9a78']); word = { s: great ? 'Great' : 'Good', t: 0 };
  };
  return {
    how: 'Hit the left and the right drum when a beat reaches its ring. ' + (tap() === 'Tap' ? 'Tap the left or the right side.' : 'Click the sides, or use the left and right arrow keys.'), aim: 'Score 90', start: () => { plan(); at = 0; row = 0; },
    tick(dt, k, now) { at = now; hop = Math.max(0, hop - dt / 340); mouth = Math.max(0, mouth - dt / 420); blink = (now % 3400) < 170 ? 1 : 0; kick = kick.map(v => Math.max(0, v - dt / 170)); if (word) { word.t += dt / 600; if (word.t > 1) word = null; } for (const b of beats) if (!b.done && b.t < now - 170) { b.done = b.miss = true; row = 0; } },
    paint(t) {
      back();
      const sway = Math.sin(at / 300 * PI / 2), ly = H * .4 - Math.sin(hop * PI) * 26 * u + Math.abs(sway) * 4 * u, m = Math.round(mouth * 3) / 3, ls = 1.32 * u; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(W / 2, H * .66, (74 - 20 * Math.sin(hop * PI)) * u, 11 * u, 0, 0, 2 * PI); c.fill();
      // its cloth body behind the head
      c.lineCap = 'round'; for (let i = 5; i >= 1; i--) { const bx = W / 2 + sway * i * 7 * u, by = ly + (34 + i * 9) * u; c.fillStyle = ['#d42f2c', '#ffcf3f'][i % 2]; c.beginPath(); c.ellipse(bx, by, (62 - i * 4) * u, 30 * u, 0, 0, 2 * PI); c.fill(); }
      S.put(c, `lion${m}${blink}`, [-78, -96, 156, 170], () => lionHead(0, 0, 1, .12 + m * .88, undefined, '', blink ? .9 : 0), W / 2, ly, sway * .07 + (hop ? Math.sin(hop * PI * 2) * .05 : 0), ls);
      for (let s = 0; s < 2; s++) {
        const X = lane[s], q = 1 + kick[s] * .1; S.put(c, 'drum', [-38, -52, 76, 62], () => drum(0, 0, 1), X, hitY + 46 * u, 0, 1.5 * u * q, 1.5 * u * (2 - q));
        c.strokeStyle = kick[s] ? '#fff3cf' : 'rgba(255,214,120,.85)'; c.lineWidth = 4 * u; c.beginPath(); c.arc(X, hitY, (25 + kick[s] * 5) * u, 0, 2 * PI); c.stroke();
        for (const b of beats) { if (b.side !== s || b.done && !b.miss) continue; const k = (at - (b.t - FALL)) / FALL; if (k < 0 || k > 1.2) continue; const y = mix(H * .1, hitY, k), r = 21 * u; c.globalAlpha = b.miss ? .3 : Math.min(1, k * 6); c.fillStyle = s ? '#1d6f7a' : '#c9282d'; c.beginPath(); c.arc(X, y, r, 0, 2 * PI); c.fill(); c.strokeStyle = '#f0b636'; c.lineWidth = 3.4 * u; c.beginPath(); c.arc(X, y, r - 3 * u, 0, 2 * PI); c.stroke(); c.fillStyle = '#ffe39a'; c.beginPath(); c.arc(X, y, 6 * u, 0, 2 * PI); c.fill(); c.globalAlpha = 1; }
      }
      c.textAlign = 'center'; c.lineJoin = 'round';
      if (word) { c.globalAlpha = 1 - word.t; c.font = `800 ${Math.round(27 * u)}px Inter, sans-serif`; c.strokeStyle = 'rgba(40,6,10,.8)'; c.lineWidth = 5; c.strokeText(word.s, W / 2, H * .74 - word.t * 12 * u); c.fillStyle = word.s === 'Great' ? '#ffd35c' : '#fff'; c.fillText(word.s, W / 2, H * .74 - word.t * 12 * u); c.globalAlpha = 1; }
      if (row > 4) { c.font = `700 ${Math.round(15 * u)}px Inter, sans-serif`; c.fillStyle = '#ffe39a'; c.fillText(`${row} in a row`, W / 2, H * .95); }
    },
    down: px => hit(px < W / 2 ? 0 : 1), key(k, on) { const s = ['ArrowLeft', 'a', 'f'].includes(k) ? 0 : ['ArrowRight', 'd', 'j'].includes(k) ? 1 : -1; if (s < 0) return false; if (on) hit(s); return true; },
  };
}

// ============================================================
// TILE MATCH: 48 tiles in three layers; one is free when nothing lies on it and its left or right side is open
// ============================================================
function tiles(x) {
  const { c, W, H, S } = x, tall = H > W * 1.2, [cols, lines] = tall ? [4, 8] : [8, 4], SPOTS = [], lay = (q0, q1, r0, r1, z) => { for (let r = r0; r < r1; r++) for (let q = q0; q < q1; q++) SPOTS.push([q, r, z]); };
  lay(0, cols, 0, lines, 0); if (tall) { lay(1, 3, 1, 7, 1); lay(1, 3, 3, 5, 2); } else { lay(1, 7, 1, 3, 1); lay(3, 5, 1, 3, 2); }      // on a phone the table stands upright
  const s = Math.min(W / (cols * 38 + 34), H / (lines * 50 + 36), 2.1), tw = 38 * s, th = 50 * s, X = p => W / 2 + (p[0] - (cols - 1) / 2) * tw - p[2] * 4 * s, Y = p => H / 2 + (p[1] - (lines - 1) / 2) * th - p[2] * 5 * s + 3 * s;
  const back = x.pic(W, H, g => { grad(g, W, H, [0, '#2a7a5e'], [1, '#174a3a']); g.strokeStyle = 'rgba(240,182,54,.5)'; g.lineWidth = 3; round(g, 10, 10, W - 20, H - 20, 14); g.stroke(); onCanvas([[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]].map(([a, b]) => `<g transform="translate(${a} ${b})"><path d="M0-15L15 0 0 15-15 0zM-7.500-7.500L7.500 7.500M7.500-7.500L-7.500 7.500" stroke="#f0b636" stroke-width="2.500" opacity=".6"/></g>`).join(''))(g); });
  let list = [], sel = -1, gone = [], hint = 0;
  const free = (L, i) => { const [q, r, z] = L[i].p; let l = false, m = false; for (const o of L) { if (!o || o.out || o === L[i]) continue; const [a, b, d] = o.p; if (b === r && a === q && d === z + 1) return false; if (b === r && d === z) { if (a === q - 1) l = true; if (a === q + 1) m = true; } } return !(l && m); };
  // kinds are dealt by taking the table away pair by pair, so it can always be cleared
  const deal = spots => { for (let go = 0; go < 200; go++) { const L = spots.map(p => ({ p, k: -1, out: false })), kinds = shuffle(Array.from({ length: spots.length / 2 }, (_, i) => i % 12)); let ok = true; for (const k of kinds) { const f = L.map((_, i) => i).filter(i => !L[i].out && free(L, i)); if (f.length < 2) { ok = false; break; } shuffle(f); for (const i of f.slice(0, 2)) { L[i].k = k; L[i].out = true; } } if (ok) return L.map(o => ({ ...o, out: false })); } return null; };
  const stuck = () => { const f = list.map((_, i) => i).filter(i => !list[i].out && free(list, i)); return f.every(i => !f.some(j => j !== i && list[j].k === list[i].k)); };
  // nothing free fits any more: the kinds are mixed anew; where that can't help (two tiles on top of each other), the rest is laid out flat
  const mixUp = () => {
    const left = list.filter(o => !o.out), kinds = left.map(o => o.k); let go = 0; do { shuffle(kinds); left.forEach((o, i) => { o.k = kinds[i]; }); } while (stuck() && ++go < 60);
    if (stuck()) { const flat = deal(SPOTS.slice(8, 8 + left.length)), pairs = [...kinds].sort((a, b) => a - b), seen = {}; flat.forEach((o, i) => { (seen[o.k] = seen[o.k] || []).push(i); }); const order = Object.values(seen).flat(); order.forEach((at, i) => { left[at].p = flat[at].p; left[at].k = pairs[i]; }); }
    note(500, 0, .2, 'triangle', .08, 250); hint = 1;
  };
  const draw = (o, i, up) => S.put(c, `t${o.k}${up ? 'u' : ''}`, [-20, -27, 43, 56], () => tile(0, 0, 1, TILES[o.k](), up), X(o.p), Y(o.p) - (up ? 4 * s : 0), 0, s);
  return {
    how: tap() + ' two tiles with the same picture. A tile is free when nothing lies on it and its left or right side is open.', aim: 'Find all 24 pairs', start: () => { list = deal(SPOTS); sel = -1; gone = []; },
    tick(dt) { hint = Math.max(0, hint - dt / 1500); for (const g of gone) g.t += dt / 380; gone = gone.filter(g => g.t < 1); },
    paint() {
      back(); if (!list || !list.length) { SPOTS.forEach((p, i) => draw({ p, k: (i * 7) % 12 }, i, false)); return; }
      list.forEach((o, i) => { if (o.out) return; draw(o, i, i === sel); if (!free(list, i)) { c.fillStyle = 'rgba(18,40,32,.34)'; round(c, X(o.p) - 18 * s, Y(o.p) - 25 * s, 36 * s, 49 * s, 4 * s); c.fill(); } });
      for (const g of gone) { c.globalAlpha = 1 - g.t; const k = smooth(g.t); S.put(c, `t${g.k}u`, [-20, -27, 43, 56], () => tile(0, 0, 1, TILES[g.k](), 1), mix(g.x, g.mx, k), mix(g.y, g.my, k) - 14 * s * k, 0, s * (1 + .25 * k)); c.globalAlpha = 1; }
      if (hint) { c.globalAlpha = Math.min(1, hint * 2); c.font = `800 ${Math.round(17 * s)}px Inter, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,30,24,.85)'; c.lineWidth = 6; c.strokeText('No pair was free, so the tiles were mixed', W / 2, H * .1); c.fillStyle = '#ffe39a'; c.fillText('No pair was free, so the tiles were mixed', W / 2, H * .1); c.globalAlpha = 1; }
    },
    down(px, py) {
      let at = -1; list.forEach((o, i) => { if (!o.out && Math.abs(px - X(o.p)) < 19 * s && Math.abs(py - Y(o.p)) < 26 * s && (at < 0 || o.p[2] >= list[at].p[2])) at = i; });
      if (at < 0) { sel = -1; return; } if (!free(list, at)) { note(170, 0, .1, 'square', .035); return; }
      if (sel === at) { sel = -1; return; } if (sel < 0 || list[sel].k !== list[at].k) { sel = at; note(520, 0, .05, 'triangle', .08); return; }
      const a = list[sel], b = list[at], mx = (X(a.p) + X(b.p)) / 2, my = (Y(a.p) + Y(b.p)) / 2; for (const o of [a, b]) { o.out = true; gone.push({ k: o.k, x: X(o.p), y: Y(o.p), mx, my, t: 0 }); }
      sel = -1; x.add(1, mx, my); if (list.every(o => o.out)) { x.finish(); return; } if (stuck()) mixUp();
    },
  };
}

// ============================================================
// ZODIAC TANGRAM: seven pieces onto the animal's shape. Drag to move, click to turn
// ============================================================
const mid = P => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
const within = (P, x, y) => { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [q, d] = P[(i + 1) % P.length], z = (q - a) * (y - b) - (d - b) * (x - a); if (Math.abs(z) < 1e-9) continue; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false; } return true; };
const fits = (A, B, tol) => A.every(p => B.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));
const tangram = who => x => {
  const { c, W, H } = x, wide = W > H * 1.05, f = FIGURES[who()], area = wide ? [0, 0, W * .62, H] : [0, 0, W, H * .56], tray = wide ? [area[2] + 16, 18, W - area[2] - 32, H - 82] : [16, area[3] + 16, W - 32, H - area[3] - 80],
    rows = wide ? ['LL', 'MQS', 'PS'] : ['LLM', 'QSSP'], k = Math.min(area[2] * .86 / f.w, area[3] * .8 / f.h, tray[2] / (wide ? 4.3 : 5.9), tray[3] / (wide ? 4.8 : 3.3), 78), ox = area[0] + area[2] / 2, oy = area[1] + area[3] / 2;
  const slots = f.parts.map(p => ({ kind: p.kind, P: corners(p.kind, p.turn, p.x, p.y, p.flip) })), dots = []; for (let a = -f.w / 2; a < f.w / 2; a += .11) for (let b = -f.h / 2; b < f.h / 2; b += .11) if (slots.some(s => within(s.P, a, b))) dots.push([a, b]);
  const back = x.pic(W, H, g => { grad(g, W, H, [0, '#f1dfb4'], [1, '#e2c88e']); g.fillStyle = 'rgba(120,80,30,.13)'; const Q = rnd(6); for (let i = 0; i < 160; i++) g.fillRect(Q() * W, Q() * H, 1 + Q() * 16, 1); g.fillStyle = '#b88a4e'; if (wide) g.fillRect(area[2], 0, W - area[2], H); else g.fillRect(0, area[3], W, H - area[3]); g.fillStyle = '#d0a566'; if (wide) round(g, area[2] + 10, 10, W - area[2] - 20, H - 20, 12); else round(g, 10, area[3] + 10, W - 20, H - area[3] - 20, 12); g.fill(); });
  const n = {};
  let pieces = [], held = null, sel = -1, done = 0, over = null;
  const P = p => corners(p.kind, p.turn, p.x, p.y, p.flip), home = () => {
    const high = rows.map(r => (r.includes('L') ? 2 : r.includes('M') ? Q2 : 1)), gapY = (tray[3] / k - high.reduce((a, b) => a + b, 0)) / rows.length; let y = (tray[1] - oy) / k + gapY / 2; pieces = []; for (const q of Object.keys(n)) delete n[q];
    rows.forEach((r, i) => {
      const list = shuffle([...r]), wide1 = c => ({ L: 2, M: Q2, P: 2 }[c] || 1), gap = (tray[2] / k - list.reduce((a, c) => a + wide1(c), 0)) / list.length; let at = (tray[0] - ox) / k + gap / 2;
      for (const kind of list) { const u = (n[kind] = (n[kind] || 0) + 1) - 1, p = { kind, turn: kind === 'P' ? 4 * Math.floor(Math.random() * 2) : 2 * Math.floor(Math.random() * 4), flip: kind === 'P' && Math.random() < .5 ? 1 : 0, x: 0, y: 0, col: COLORS[kind][u % COLORS[kind].length] }, A = P(p), x0 = Math.min(...A.map(q => q[0])), y0 = Math.min(...A.map(q => q[1])), y1 = Math.max(...A.map(q => q[1])); p.x = at - x0; p.y = y + (high[i] - (y1 - y0)) / 2 - y0; pieces.push(p); at += wide1(kind) + gap; }
      y += high[i] + gapY;
    });
  };
  const spin = (p, by) => { const m = mid(P(p)); if (by === 'flip') p.flip = p.flip ? 0 : 1; else p.turn = (p.turn + 1) % 8; const q = mid(P(p)); p.x += m[0] - q[0]; p.y += m[1] - q[1]; note(380, 0, .06, 'triangle', .09, 480); };
  const settle = p => {
    const A = P(p), a = mid(A); let best = null;
    for (const s of slots) { if (s.kind !== p.kind) continue; const b = mid(s.P), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); if (l < .5 && fits(A.map(q => [q[0] + d[0], q[1] + d[1]]), s.P, .02) && (!best || l < best[0])) best = [l, d]; }
    if (!best) for (const q of A) for (const s of [...slots.map(o => o.P), ...pieces.filter(o => o !== p).map(P)]) for (const r of s) { const d = [r[0] - q[0], r[1] - q[1]], l = Math.hypot(...d); if (l < .26 && (!best || l < best[0])) best = [l, d]; }
    if (best) { p.x += best[1][0]; p.y += best[1][1]; note(620, 0, .05, 'triangle', .1); }
    const all = pieces.map(P); let on = 0; for (const [q, r] of dots) if (all.some(s => within(s, q, r))) on++;
    if (on / dots.length > .972) { done = 1; sel = -1; x.add(1, ox, oy); }
  };
  const BTN = () => { const w = Math.min(112, tray[2] / 2 - 6), y = wide ? H - 56 : H - 56; return [['Turn', tray[0] + tray[2] / 2 - w - 4, y, w, 38], ['Flip', tray[0] + tray[2] / 2 + 4, y, w, 38]]; };
  home();
  return {
    how: `Drag the seven pieces onto the shape. ${tap()} a piece to turn it, ${tap() === 'Tap' ? 'and press Flip to turn it over' : 'press F to flip it'}.`, start: home,
    tick(dt) { if (done) { done += dt; if (done > 1500) x.finish(); } },
    paint(t) {
      back(); c.save(); c.translate(ox, oy); c.lineJoin = 'round';
      const path = Q => { c.beginPath(); Q.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0] * k, q[1] * k)); c.closePath(); };
      c.fillStyle = c.strokeStyle = '#5a3420'; c.lineWidth = 1.4; for (const s of slots) { path(s.P); c.fill(); c.stroke(); }
      pieces.forEach((p, i) => { const up = held && held.p === p, j = done ? Math.sin(clamp((done - i * 70) / 420, 0, 1) * PI) * -13 : 0; c.save(); c.translate(0, j - (up ? 4 : 0)); const Q = P(p); if (up) { c.save(); c.translate(5, 9); c.fillStyle = 'rgba(40,20,5,.35)'; path(Q); c.fill(); c.restore(); } c.fillStyle = p.col; path(Q); c.fill(); c.strokeStyle = i === sel ? '#fff' : 'rgba(255,246,226,.75)'; c.lineWidth = i === sel ? 3 : 1.6; c.stroke(); const m = mid(Q); c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.moveTo(Q[0][0] * k, Q[0][1] * k); c.lineTo(Q[1][0] * k, Q[1][1] * k); c.lineTo(m[0] * k, m[1] * k); c.fill(); c.restore(); });
      c.restore(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 15px Inter, sans-serif';
      for (const [name, bx, by, bw, bh] of BTN()) { const off = sel < 0; c.globalAlpha = off ? .5 : 1; c.fillStyle = '#7a4c1a'; round(c, bx, by, bw, bh, 8); c.fill(); c.fillStyle = '#fff3cf'; c.fillText(name, bx + bw / 2, by + bh / 2 + 1); c.globalAlpha = 1; } c.textBaseline = 'alphabetic';
    },
    down(px, py) {
      if (done) return; for (const [name, bx, by, bw, bh] of BTN()) if (px > bx && px < bx + bw && py > by && py < by + bh) { if (sel >= 0) { spin(pieces[sel], name === 'Flip' ? 'flip' : 1); settle(pieces[sel]); } return; }
      const a = (px - ox) / k, b = (py - oy) / k; let hit = -1; pieces.forEach((p, i) => { if (within(P(p), a, b)) hit = i; }); if (hit < 0) pieces.forEach((p, i) => { const m = mid(P(p)); if (hit < 0 && Math.hypot(m[0] - a, m[1] - b) * k < 22) hit = i; });
      if (hit < 0) { sel = -1; return; } const p = pieces.splice(hit, 1)[0]; pieces.push(p); sel = pieces.length - 1; held = { p, a: a - p.x, b: b - p.y, px, py, moved: false };
    },
    move(px, py) { if (!held) return; if (Math.hypot(px - held.px, py - held.py) > 5) held.moved = true; if (held.moved) { held.p.x = clamp((px - ox) / k, -ox / k, (W - ox) / k) - held.a; held.p.y = clamp((py - oy) / k, -oy / k, (H - oy) / k) - held.b; } },
    up() { if (!held) return; const h = held; held = null; if (!h.moved) spin(h.p, 1); settle(h.p); },
    key(q, on) { if (sel < 0 || done || !['f', 'r', ' '].includes(q)) return false; if (on) { spin(pieces[sel], q === 'f' ? 'flip' : 1); settle(pieces[sel]); } return true; },
  };
};

// ---------- opened from the page ----------
const PIC = () => `<svg viewBox="-26 -36 52 72" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${envelope(0, 0, 1)}</svg>`;
export function play(K, id, at) {
  const o = { name: gameName(id), cls: 'is-lunarfest', one: 'lucky envelope', many: 'lucky envelopes', short: 'envelope', pic: PIC };
  if (id !== 'tangram') return frame(K, id, { ...o, make: { dumpling: folding, lion, tiles }[id] });
  const box = () => ((K.F.state() || {}).box || {}).animals || { open: 1, solved: [], names: [] }, first = () => { const a = box(); for (let i = 0; i < a.open; i++) if (!a.solved.includes(i)) return i; return Math.floor(Math.random() * a.open); };
  let now = Number.isInteger(at) ? at : first(), seen = now;
  return frame(K, id, { ...o, make: tangram(() => now), free: true, more: () => ({ at: now }), again: () => (box().solved.length < box().open ? 'Next animal' : 'Lay another'),
    end: (j, x) => { seen = now; const name = box().names[seen] || 'animal'; if (!x.score) return ['Not finished', 'The pieces go back for the next try.']; now = first(); return j.gave ? [`The ${name}`, `You got 1 lucky envelope. ${box().solved.length} of 12 animals laid.`] : [`The ${name}`, 'You already laid that one, so it doesn\'t give another envelope.']; } });
}
