// The Easter games of the Shop's event tab. event-5-view.js loads this file when one is opened: play(K, id), K are
// season-view.js's tools. Each game is a function that gets the frame (x: canvas, size, stamps, add(points)...) and gives back
// { how, start, tick(dt, k), paint(t), down, move, up, key }. The server starts and ends the round and decides what it's worth;
// Bunny Shooter is a 3D game of its own in games/bunny/.
import { rnd, pt, egg, shell, DESIGNS, TULIP, FUR, tulip, daisy, blossom, grass, rabbit, hopper, chick, butterfly, WINGS, cloud, fence, blossomTree, basket, carrot, windmill, onCanvas, stamps } from './season-art-5.js?v=1';
import { gameName, POT } from './event-5-view.js?v=3';

const PI2 = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, any = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const outBack = k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2), smooth = k => k * k * (3 - 2 * k);
const eggPic = k => () => egg('g' + k, 0, 0, 41, DESIGNS[k]), EGG = [-33, -43, 66, 86], ROTTEN = ['#8a9a5b', [['spots', 23, 30, '#5f6d3c'], ['band', .1, .07, '#74834a']]];
const X_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SOUND_ICON = on => `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/>${on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;

// ---------- sounds, made here ----------
let ac = null, loud = true; try { loud = localStorage.getItem('frixion_easter_sound') !== '0'; } catch (e) {}
export function note(f, at = 0, len = .12, type = 'sine', vol = .12, to = f) {
  if (!loud) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
  } catch (e) {}
}
const SOUND = {
  good: () => { note(660, 0, .1, 'triangle', .13); note(990, .05, .14, 'triangle', .1); }, gold: () => [784, 988, 1175, 1568].forEach((f, i) => note(f, i * .055, .18, 'triangle', .11)),
  bad: () => { note(190, 0, .22, 'square', .05, 95); note(140, .05, .24, 'sawtooth', .04, 70); }, hop: () => note(300, 0, .16, 'sine', .12, 620), pop: () => note(420, 0, .08, 'sine', .14, 720),
  flip: () => note(520, 0, .05, 'triangle', .08, 400), slide: () => note(150, 0, .1, 'triangle', .07, 210), splash: () => { note(240, 0, .14, 'sine', .1, 90); note(900, .02, .06, 'sine', .03, 300); },
  tick: () => note(880, 0, .05, 'square', .03), win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .32, 'triangle', .12)), end: () => { note(523, 0, .18, 'triangle', .1); note(392, .14, .3, 'triangle', .1); },
};

// ============================================================
// THE FRAME: the window, the clock, the points, the server's part
// ============================================================
export async function play(K, id) {
  if (id === 'shoot') { const r = ((K.F.state() || {}).box || {}); if (!r.earning) return; const m = await import('./games/bunny/bunny.js?v=3'); return m.open(K); }
  return frame(K, id, { make: GAMES[id], name: gameName(id), cls: 'is-easter', one: 'painted egg', many: 'painted eggs', short: 'egg', pic: () => `<svg viewBox="-33 -43 66 86" aria-hidden="true">${egg('egw', 0, 0, 41, any(DESIGNS))}</svg>` });
}
// o: make(x) the game, its name, the event's class, what a round gives (one, many, short, pic); free: no clock is shown;
// more(x): what else the server gets at the end; end(j, x): other words at the end; again: the button's text then
export async function frame(K, id, o) {
  const { F } = K, view = () => ((F.state() || {}).box || {}), info = () => (view().rounds || []).find(r => r.id === id);
  if (!info() || !view().earning) return;
  const { make, name } = o, goal = info().tiers[0][0];
  const el = K.openOver('is-eg ' + o.cls, name, `<div class="eg${o.free ? ' is-free' : ''}"><div class="eg-top"><b>${name}</b><span class="eg-num"><b>0</b> / ${goal}</span><span class="eg-time">${info().ms / 1000}</span><button type="button" class="eg-x" data-eg="sound" aria-label="Sound" aria-pressed="${loud}">${SOUND_ICON(loud)}</button><button type="button" class="eg-x" data-sv="close" aria-label="Close">${X_ICON}</button></div>
    <div class="eg-bar"><i></i></div><div class="eg-stage"><canvas tabindex="0"></canvas><div class="eg-msg"></div></div></div>`);
  const q = s => el.querySelector(s), stage = q('.eg-stage'), cv = q('canvas'), c = cv.getContext('2d'), msg = q('.eg-msg'), over = K.over();
  const W = stage.clientWidth, H = stage.clientHeight, D = clamp((window.devicePixelRatio || 1) * (window.uiZoom || 1), 1, 2);
  cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  const S = stamps(), pops = [], bits = [], still = typeof fxStill === 'function' && fxStill(), calm = still || document.documentElement.hasAttribute('data-no-shake');
  S.D = D;
  const x = {
    c, W, H, S, still, u: Math.min(W / 760, H / 520), score: 0, on: false, sound: SOUND, left: 1,
    // a picture that stays the same, drawn once
    pic(w, h, draw) { const p = document.createElement('canvas'); p.width = Math.ceil(w * D); p.height = Math.ceil(h * D); const g = p.getContext('2d'); g.scale(D, D); draw(g); return at => c.drawImage(p, (at && at[0]) || 0, (at && at[1]) || 0, w, h); },
    add(n, px, py, quiet) {
      if (!x.on) return;
      x.score = Math.max(0, x.score + n); pops.push({ x: px, y: py, n, t: 0 });
      if (!quiet) (n < 0 ? SOUND.bad : n > 1 ? SOUND.gold : SOUND.good)();
      if (n > 0) x.burst(px, py, n > 1 ? 14 : 7, n > 1 ? ['#ffdc63', '#fff3b0'] : ['#fff', '#ffc7d9', '#a9e2ff']);
      if (n < 0) x.shake = 240;
      show();
    },
    burst(px, py, n, cols) { if (still) return; for (let i = 0; i < n; i++) { const a = Math.random() * PI2, v = .06 + Math.random() * .16; bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .08, t: 0, r: 1.6 + Math.random() * 2.6, c: any(cols) }); } },
    finish: () => end(),
  };
  const show = () => { q('.eg-num b').textContent = x.score; q('.eg-bar i').style.width = Math.min(100, x.score / goal * 100) + '%'; };
  let g = make(x); if (g.bare) cv.style.cursor = 'none';
  let round = '', ms = info().ms, t0 = 0, last = 0, raf = 0, lastSec = 0;

  const paint = t => {
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.save();
    if (x.shake > 0 && !calm) c.translate(Math.sin(t / 17) * 4 * x.shake / 240, 0);
    g.paint(t);
    for (const b of bits) { c.globalAlpha = 1 - b.t / 650; c.fillStyle = b.c; c.beginPath(); c.arc(b.x, b.y, b.r, 0, PI2); c.fill(); }
    c.globalAlpha = 1; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const p of pops) { const k = p.t / 800; c.globalAlpha = Math.min(1, (1 - k) * 2); c.font = `800 ${Math.round((p.n > 1 ? 27 : 22) * (k < .15 ? outBack(k / .15) : 1))}px Inter, sans-serif`; const s = p.n > 0 ? '+' + p.n : String(p.n); c.strokeStyle = 'rgba(20,40,20,.75)'; c.lineWidth = 4; c.strokeText(s, p.x, p.y - k * 40); c.fillStyle = p.n < 0 ? '#ff9a8a' : p.n > 1 ? '#ffdc63' : '#fff'; c.fillText(s, p.x, p.y - k * 40); }
    c.globalAlpha = 1; c.restore();
  };
  const tick = t => {
    if (!x.on) return;
    if (!el.isConnected) { stop(); return; }
    const dt = Math.min(50, t - last), at = t - t0; last = t;
    x.shake = Math.max(0, (x.shake || 0) - dt); x.left = Math.max(0, 1 - at / ms);
    g.tick(dt, Math.min(1, at / ms), at);
    for (const b of bits) { b.t += dt; b.vy += .0005 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } for (const p of pops) p.t += dt;
    for (const [a, m] of [[bits, 650], [pops, 800]]) for (let i = a.length - 1; i >= 0; i--) if (a[i].t > m) a.splice(i, 1);
    const sec = Math.max(0, Math.ceil((ms - at) / 1000)), te = q('.eg-time');
    if (sec !== lastSec) { lastSec = sec; te.textContent = sec; te.classList.toggle('is-low', sec <= 5); if (sec <= 5 && sec > 0) SOUND.tick(); }
    paint(t);
    if (!x.on) return;
    if (at >= ms) { end(); return; }
    raf = requestAnimationFrame(tick);
  };
  // the mouse or a finger, in the picture's own pixels; keys as they come
  const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const move = e => { if (x.on && g.move) g.move(...spot(e)); };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (x.on) { if (g.move) g.move(...spot(e)); if (g.down) g.down(...spot(e)); } });
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', () => { if (x.on && g.up) g.up(); }); el.addEventListener('pointercancel', () => { if (x.on && g.up) g.up(); });
  const keys = e => { if (!x.on || !g.key || e.repeat || e.ctrlKey || e.metaKey) return; if (g.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, e.type === 'keydown')) { e.preventDefault(); e.stopPropagation(); } };
  document.addEventListener('keydown', keys, true); document.addEventListener('keyup', keys, true);
  const stop = () => { x.on = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', keys, true); document.removeEventListener('keyup', keys, true); };
  over.stop = stop;
  el.addEventListener('click', e => { if (!e.target.closest('[data-eg="sound"]')) return; loud = !loud; try { localStorage.setItem('frixion_easter_sound', loud ? '1' : '0'); } catch (err) {} const b = q('[data-eg="sound"]'); b.innerHTML = SOUND_ICON(loud); b.setAttribute('aria-pressed', loud); if (loud) SOUND.good(); });

  const say = html => { msg.innerHTML = html; msg.classList.remove('hidden'); const b = msg.querySelector('.sp-btn'); if (b) b.focus({ preventScroll: true }); };
  say(`<p>${g.how}</p><div class="eg-btns"><button type="button" class="sp-btn" data-sv="game-go">Start</button></div>`);
  paint(0);
  over.go = async () => {
    if (x.on || over.busy) return;
    over.busy = true;
    try { const j = await F.call('round_start', { game: id }); round = j.round; ms = j.ms; } catch (e) { over.busy = false; if (el.isConnected) K.closeOver(); if (typeof toast === 'function') toast(e.message, 'error'); return; }
    over.busy = false;
    if (!el.isConnected) return;
    msg.classList.add('hidden'); x.score = 0; pops.length = bits.length = 0; x.shake = 0; g = make(x); if (g.start) g.start();
    show(); lastSec = 0; x.on = true; t0 = last = performance.now(); cv.focus({ preventScroll: true });
    raf = requestAnimationFrame(tick);
  };
  async function end() {
    if (!x.on) return;
    x.on = false; cancelAnimationFrame(raf); paint(performance.now());
    const score = x.score, hit = score >= goal; (hit ? SOUND.win : SOUND.end)();
    let head = `You scored ${score}`, text = '', pic = '';
    try {
      const j = await F.call('round_end', { round, score, ...(o.more ? o.more(x) : {}) }), r = ((j.box || {}).rounds || []).find(q => q.id === id) || info() || { got: 0, max: 1 };
      if (j.gave) { head = `You got ${K.plural(j.gave, o.one, o.many)}`; text = `You scored ${score}. That was today's ${o.short} from this game, but you can keep playing.`; pic = `<div class="eg-msg-art">${o.pic()}</div>`; }
      else text = j.late ? 'That round took too long, so it doesn\'t count.' : r.got >= r.max ? `You already have today's ${o.short} from this game.` : `${g.aim || `Score ${goal}`} for a ${o.one}.`;
      if (j.best) head = `New best: ${score}`;
      const w = o.end && o.end(j, x); if (w) { head = w[0]; text = w[1]; }
    } catch (e) { text = K.esc(e.message); }
    if (!el.isConnected) return;
    say(`${pic}<h3>${head}</h3><p>${text}</p><div class="eg-btns"><button type="button" class="sp-btn" data-sv="game-go">${o.again ? o.again(x) : 'Play again'}</button><button type="button" class="sp-btn is-quiet" data-sv="close">Done</button></div>`);
  }
}

// ---------- pieces that several games use ----------
const sky = (c, W, H, a, b, d = H) => { const g = c.createLinearGradient(0, 0, 0, d); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const svgOn = (c, svg) => onCanvas(svg)(c);
const hills = (W, y, h, col, seed) => { const R = rnd(seed); let d = `M0 ${y}`, x = 0; while (x < W) { const w = W * (.22 + R() * .2), u = h * (.5 + R()); d += `C${pt(x + w * .3, y - u)} ${pt(x + w * .7, y - u)} ${pt(x + w, y)}`; x += w; } return `<path d="${d}V${y + 400}H0z" fill="${col}"/>`; };

// ============================================================
// EGG CATCH
// ============================================================
function catching(x) {
  const { c, W, H, S } = x, u = Math.max(.72, x.u), bw = 58 * u, floor = H - 26 * u, R = rnd(5);
  const back = x.pic(W, H, g => {
    sky(g, W, H, '#6cbdec', '#e6f6ff'); let s = hills(W, H * .8, 60 * u, '#a5d987', 3) + hills(W, H * .88, 46 * u, '#7cc45c', 8);
    s += cloud(W * .2, H * .2, .9 * u) + cloud(W * .78, H * .3, .7 * u);
    s += `<path d="M0 ${floor - 22 * u}C${pt(W * .3, floor - 40 * u)} ${pt(W * .7, floor - 6 * u)} ${pt(W, floor - 28 * u)}V${H}H0z" fill="#4c9b3d"/><path d="${grass(-4, W + 4, H + 2, 26 * u, 7 * u, R)}" stroke="#2f7527" stroke-width="3"/>`;
    for (let i = 0; i < 7; i++) s += (i % 2 ? daisy : blossom)(W * (.06 + i * .15), H - (4 + i * 5 % 9) * u, 8 * u, i * 20);
    // the branch the eggs hang on
    s += `<path d="M-10 ${pt(10, 18 * u).split(' ')[1]}C${pt(W * .3, 40 * u)} ${pt(W * .7, 4 * u)} ${pt(W + 10, 30 * u)}" stroke="#7a5232" stroke-width="${11 * u}"/><path d="M-10 ${15 * u}C${pt(W * .3, 36 * u)} ${pt(W * .7, 0)} ${pt(W + 10, 26 * u)}" stroke="#a87a4e" stroke-width="${3 * u}"/>`;
    for (let i = 0; i < 26; i++) s += blossom(W * i / 25 + R() * 14, 10 * u + R() * 34 * u, (8 + R() * 6) * u, R() * 70);
    svgOn(g, s);
  });
  const st = { x: W / 2, to: W / 2, key: 0, eggs: [], splats: [], next: 200, held: [], tilt: 0, boing: 0 };
  return {
    bare: true, how: 'Catch the eggs in your basket. Golden eggs count for 3. Rotten green ones take 2 away.', aim: 'Score 20',
    move(px) { st.to = clamp(px, bw, W - bw); st.key = 0; },
    key(k, on) { const d = k === 'ArrowLeft' || k === 'a' ? -1 : k === 'ArrowRight' || k === 'd' ? 1 : 0; if (!d) return false; if (on) st.key = d; else if (st.key === d) st.key = 0; return true; },
    tick(dt, k, at) {
      if (st.key) st.to = clamp(st.to + st.key * dt * W * .0011, bw, W - bw);
      const v = (st.to - st.x) * Math.min(1, dt * .02); st.x += v; st.tilt += (clamp(v * .012, -.16, .16) - st.tilt) * .2; st.boing = Math.max(0, st.boing - dt);
      if (at >= st.next && k < .965) { const r = Math.random(); st.eggs.push({ x: bw * .7 + Math.random() * (W - bw * 1.4), y: 34 * u, hang: 260, v: 0, top: H * (.00034 + .00026 * k), k: r < .17 ? -1 : r < .28 ? 23 : Math.floor(Math.random() * 23), a: 0, va: (Math.random() - .5) * .006 }); st.next = at + 610 - 270 * k; }
      st.eggs = st.eggs.filter(e => {
        if (e.hang > 0) { e.hang -= dt; e.a = Math.sin(e.hang / 26) * .16; return true; }
        e.v = Math.min(e.top, e.v + .0011 * dt); const was = e.y; e.y += e.v * dt; e.a += e.va * dt;
        const rim = floor - 48 * u;
        if (was <= rim && e.y > rim && Math.abs(e.x - st.x) < bw * .92) { x.add(e.k === -1 ? -2 : e.k === 23 ? 3 : 1, e.x, rim - 16 * u); st.boing = 180; if (e.k >= 0) { st.held.push([e.k, clamp((e.x - st.x) / bw, -.62, .62), e.a]); if (st.held.length > 7) st.held.shift(); } return false; }
        if (e.y > floor - 4 * u) { st.splats.push({ x: e.x, y: floor - 2 * u, t: 0, bad: e.k === -1 }); x.sound.splash(); return false; }
        return true;
      });
      st.splats = st.splats.filter(s => (s.t += dt) < 1500);
    },
    paint(t) {
      back();
      for (const s of st.splats) { c.globalAlpha = Math.min(1, (1500 - s.t) / 500); const k = Math.min(1, s.t / 90) * u; c.fillStyle = s.bad ? '#8a9a5b' : '#fff'; c.beginPath(); c.ellipse(s.x, s.y, 21 * k, 7 * k, 0, 0, PI2); c.ellipse(s.x - 17 * k, s.y + 3 * k, 7 * k, 3 * k, 0, 0, PI2); c.ellipse(s.x + 19 * k, s.y + 2 * k, 6 * k, 3 * k, 0, 0, PI2); c.fill(); c.fillStyle = s.bad ? '#5f6d3c' : '#ffc93d'; c.beginPath(); c.ellipse(s.x + 2 * k, s.y - 1.5 * k, 8 * k, 4.4 * k, 0, 0, PI2); c.fill(); c.globalAlpha = 1; }
      for (const e of st.eggs) { const s = .66 * u; if (e.k === 23 && !x.still) { c.globalAlpha = .28 + Math.sin(t / 130) * .1; c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(e.x, e.y, 34 * u, 0, PI2); c.fill(); c.globalAlpha = 1; } S.put(c, 'e' + e.k, EGG, e.k === -1 ? () => egg('gr', 0, 0, 41, ROTTEN) : eggPic(e.k), e.x, e.y, e.a, s); if (e.k === -1) { c.strokeStyle = 'rgba(90,110,50,.75)'; c.lineWidth = 2 * u; c.beginPath(); for (const o of [-9, 3]) { c.moveTo(e.x + o * u, e.y - 32 * u); c.quadraticCurveTo(e.x + (o + 7) * u, e.y - 40 * u, e.x + o * u, e.y - 48 * u); } c.stroke(); } }
      const sq = st.boing ? Math.sin(st.boing / 180 * Math.PI) * .09 : 0;
      c.fillStyle = 'rgba(20,50,20,.35)'; c.beginPath(); c.ellipse(st.x, floor + 3 * u, bw * .95, 7 * u, 0, 0, PI2); c.fill();
      c.save(); c.translate(st.x, floor); c.rotate(st.tilt); c.scale(1 + sq, 1 - sq);
      S.put(c, 'bk', [-70, -130, 140, 134], () => basket('gb', 0, 0, 58, 48, '@').replace('@', ''), 0, 0, 0, u);
      c.save(); c.beginPath(); c.rect(-bw, -110 * u, bw * 2, 66 * u); c.clip(); st.held.forEach(([k, px, a], i) => S.put(c, 'e' + k, EGG, eggPic(k), px * bw, (-47 - i % 2 * 5) * u, a * .3, .4 * u)); c.restore();
      c.restore();
    },
  };
}

// ============================================================
// BUNNY HOP
// ============================================================
function hopping(x) {
  const { c, W, H, S } = x, tall = H > W * 1.2, u = tall ? .98 : Math.max(.74, x.u * 1.22), gy = H - (tall ? H * .26 : 78 * u), deep = H - gy + 4, bx = Math.max(74, W * .2), LAYERS = [], tile = Math.ceil(Math.max(W, 700) / 100) * 100;
  const back = x.pic(W, H, g => { sky(g, W, H, '#74c3ee', '#fff0cf', gy); g.fillStyle = '#fff0b0'; g.beginPath(); g.arc(W * .76, gy * .56, 34 * u, 0, PI2); g.fill(); g.globalAlpha = .35; g.beginPath(); g.arc(W * .76, gy * .56, 52 * u, 0, PI2); g.fill(); });
  // three rows that slide by at their own speed; each fits onto itself
  const layer = (speed, top, h, draw) => LAYERS.push([speed, top, x.pic(tile, h, g => svgOn(g, draw()))]);
  const wave = (w, y, a, n, col, h) => { let d = `M0 ${y}`; const s = w / n; for (let i = 0; i < n; i++) d += `C${pt(s * i + s * .3, y - a)} ${pt(s * i + s * .7, y + a)} ${pt(s * (i + 1), y)}`; return `<path d="${d}V${h}H0z" fill="${col}"/>`; };
  layer(.05, gy - 150 * u, 160 * u, () => wave(tile, 74 * u, 40 * u, 2, '#b9cf8e', 160 * u) + windmill(tile * .32, 78 * u, 74 * u) + blossomTree(tile * .74, 84 * u, 66 * u, 4));
  layer(.13, gy - 110 * u, 130 * u, () => wave(tile, 74 * u, 24 * u, 3, '#8fc05f', 130 * u) + blossomTree(tile * .16, 84 * u, 84 * u, 7) + blossomTree(tile * .55, 80 * u, 72 * u, 12, ['#fff', '#eef3e2', '#ffffff', '#d9e4c8']) + rabbit(tile * .8, 92 * u, .2 * u, FUR.white) + rabbit(tile * .86, 94 * u, .17 * u, FUR.grey, true));
  layer(1, gy, deep, () => { const R = rnd(9); let s = `<path d="M0 0H${tile}V${deep}H0z" fill="#57a543"/><path d="M0 ${15 * u}H${tile}V${deep}H0z" fill="#8a5d38"/><path d="M0 ${40 * u}H${tile}V${deep}H0z" fill="#744b2b"/>`; if (deep > 110 * u) s += `<path d="M0 ${105 * u}H${tile}V${deep}H0z" fill="#5f3c22"/>`; for (let i = 0; i < 26 * deep / 80 / u; i++) s += `<ellipse cx="${R() * tile}" cy="${26 * u + R() * (deep - 34 * u)}" rx="${(3 + R() * 6) * u}" ry="${(2 + R() * 3) * u}" fill="${R() > .5 ? '#5d3a20' : '#a8794f'}"/>`; let d = ''; for (let q = 0; q < tile; q += 11 * u) d += `M${pt(q, 13 * u)}l${pt(5.5 * u, 9 * u)}l${pt(5.5 * u, -9 * u)}z`; return s + `<path d="${d}" fill="#57a543"/><path d="M0 0H${tile}v${4 * u}H0z" fill="#8bd05f"/>`; });
  const st = { y: 0, vy: 0, hold: false, things: [], next: 500, dist: 0, hurt: 0, duck: 0, cheer: 0, dust: [], wantJump: 0 };
  const THINGS = {
    fence: { w: 40, h: 34, box: [-40, -46, 80, 50], art: () => fence(-26, 26, 0, 36, 9) }, log: { w: 34, h: 26, box: [-36, -36, 72, 42], art: () => `<path d="M-28-24H20V0H-28C-34-6-34-18-28-24z" fill="#8a5d38"/><path d="M-28-8H20V0H-28z" fill="#6b4425"/><path d="M-20-19H6M-14-13H14" stroke="#a87a4e" stroke-width="2"/><ellipse cx="20" cy="-12" rx="9" ry="12" fill="#e0b985"/><ellipse cx="20" cy="-12" rx="5" ry="7" stroke="#b98a55" stroke-width="2"/><path d="M-10-24c2-9 9-9 10-2" fill="#58a63c"/>` },
    bush: { w: 40, h: 38, box: [-40, -50, 80, 54], art: () => `<path d="M-32 0C-40-14-30-26-20-24-18-40 4-46 12-32 28-34 38-16 30 0z" fill="#3c832c"/><path d="M-28-4C-34-14-26-22-18-20-14-34 2-38 9-28 0-30-6-24-8-14-16-18-26-12-28-4z" fill="#58a63c"/>${blossom(-14, -14, 6)}${blossom(8, -24, 6, 30)}${blossom(18, -10, 6, 60)}` },
    pond: { w: 64, h: 6, box: [-52, -10, 104, 22], art: () => '<ellipse cy="2" rx="46" ry="8" fill="#3c832c"/><ellipse cy="2" rx="42" ry="6" fill="#5fb8e8"/><path d="M-24 1h18M6 4h16" stroke="#d5f1ff" stroke-width="2"/>' },
  };
  const jump = () => { if (st.y <= 0) { st.vy = .72; st.hold = true; x.sound.hop(); for (let i = 0; i < 5; i++) st.dust.push({ x: bx - 10 * u, y: gy, vx: -.05 - Math.random() * .1, vy: -.02 - Math.random() * .06, t: 0 }); } else st.wantJump = 130; };
  return {
    how: 'Click, tap or press Space to jump, longer for a higher jump. Collect the carrots. Hitting something takes 2 away.', aim: 'Score 20',
    down: jump, up() { st.hold = false; },
    key(k, on) { if (k !== ' ' && k !== 'ArrowUp' && k !== 'w') return false; if (on) jump(); else st.hold = false; return true; },
    tick(dt, k, at) {
      const v = (.27 + .14 * k) * u * (st.hurt > 500 ? .55 : 1); st.dist += v * dt;
      st.wantJump -= dt; st.hurt = Math.max(0, st.hurt - dt);
      st.y += st.vy * dt * u; st.vy -= (st.hold && st.vy > 0 ? .00172 : .0031) * dt;
      if (st.y <= 0) { if (st.vy < -.2) for (let i = 0; i < 4; i++) st.dust.push({ x: bx, y: gy, vx: (Math.random() - .6) * .16, vy: -.03 - Math.random() * .04, t: 0 }); st.y = 0; st.vy = 0; if (st.wantJump > 0) { st.wantJump = 0; jump(); } }
      if (at > st.next && k < .95) {
        const kind = any(['fence', 'log', 'bush', 'pond']), far = W + 70, gold = Math.random() < .16; st.things.push({ kind, x: far });
        // carrots in an arc over it, or in a row behind it
        for (let i = 0; i < 3; i++) st.things.push({ kind: 'carrot', gold: gold && i === 1, x: far + (i - 1) * 58 * u, h: (i === 1 ? 104 : 76) * u });
        if (Math.random() < .6) st.things.push({ kind: 'carrot', x: far + 178 * u, h: 22 * u });
        st.next = at + (1180 - 330 * k) + Math.random() * 380;
      }
      const by = gy - st.y;
      st.things = st.things.filter(o => {
        o.x -= v * dt;
        if (o.kind === 'carrot') { if (!o.got && Math.abs(o.x - bx) < 32 * u && Math.abs(gy - o.h - (by - 24 * u)) < 36 * u) { x.add(o.gold ? 3 : 1, o.x, gy - o.h - 10); return false; } }
        else { const d = THINGS[o.kind]; if (!o.hit && st.hurt <= 0 && Math.abs(o.x - bx) < (d.w / 2 + 11) * u && st.y < d.h * u * .82) { o.hit = true; st.hurt = 900; if (o.kind === 'pond') x.sound.splash(); x.add(-2, bx, by - 50 * u); } }
        return o.x > -90;
      });
      st.dust = st.dust.filter(d => { d.t += dt; d.x += (d.vx - v * .3) * dt; d.y += d.vy * dt; return d.t < 420; });
    },
    paint(t) {
      back();
      for (const [sp, top, draw] of LAYERS) { const o = -((st.dist * sp) % tile); for (let q = o; q < W; q += tile) draw([Math.floor(q), top]); }
      for (const o of st.things) if (o.kind !== 'carrot') { const d = THINGS[o.kind]; S.put(c, o.kind, d.box, d.art, o.x, gy + (o.kind === 'pond' ? 4 : 3) * u, o.hit && o.kind !== 'pond' ? .18 : 0, u); }
      for (const o of st.things) if (o.kind === 'carrot') { const s = .62 * u, bob = x.still ? 0 : Math.sin(t / 240 + o.x * .01) * 4 * u; if (o.gold) { c.globalAlpha = .35; c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(o.x, gy - o.h + bob, 26 * u, 0, PI2); c.fill(); c.globalAlpha = 1; } S.put(c, o.gold ? 'cg' : 'cr', [-26, -54, 52, 82], () => (o.gold ? carrot(0, 0, 1).replace('#ff8b2e', '#ffd23d').replace('#dc6a17', '#e3a51f').replace('#b9520d', '#a8741a').replace('#ffc48a', '#fff6c9') : carrot(0, 0, 1)), o.x, gy - o.h + 12 * u + bob, .35, s); }
      c.fillStyle = '#e8dcc0'; for (const d of st.dust) { c.globalAlpha = .7 * (1 - d.t / 420); c.beginPath(); c.arc(d.x, d.y, (3 + d.t / 90) * u, 0, PI2); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = 'rgba(30,60,25,.35)'; c.beginPath(); c.ellipse(bx, gy + 5 * u, Math.max(8, 30 - st.y * .09) * u, 5 * u, 0, 0, PI2); c.fill();
      if (st.hurt && !x.still && Math.floor(st.hurt / 90) % 2) c.globalAlpha = .45;
      const run = st.dist / (34 * u), up = st.y > 0, lift = up ? 0 : Math.abs(Math.sin(run)) * 13 * u, tilt = up ? clamp(-st.vy * .55, -.42, .42) : Math.cos(run) * .13;
      S.put(c, 'hb', [-78, -84, 150, 92], () => hopper(0, 0, 1, FUR.brown), bx, gy + 4 * u - st.y - lift, tilt, .66 * u); c.globalAlpha = 1;
    },
  };
}

// ============================================================
// EGG ROLL
// ============================================================
function rolling(x) {
  const { c, W, H, S } = x, u = Math.max(.74, x.u), ey = H * .76, road = Math.min(W * .62, 400 * u), tileH = Math.ceil(H / 100) * 100 + 200, R = rnd(41);
  const mid = d => W / 2 + (Math.sin(d / 310) * .62 + Math.sin(d / 137 + 1) * .38) * (W - road) * .36;
  const grassPic = x.pic(W, tileH, g => { let s = `<path d="M0 0H${W}V${tileH}H0z" fill="#69b84a"/>`; for (let i = 0; i < 90; i++) { const a = R() * W, b = 14 + R() * (tileH - 28), h = (8 + R() * 9) * u; s += `<path d="M${pt(a, b)}q${pt(-h * .2, -h * .6)} ${pt(-h * .5, -h)}M${pt(a, b)}q0 ${-h * .6} ${pt(h * .1, -h * 1.1)}M${pt(a, b)}q${pt(h * .2, -h * .5)} ${pt(h * .6, -h * .9)}" stroke="${R() > .5 ? '#4f9d38' : '#86cf62'}" stroke-width="${2.2 * u}"/>`; } for (let i = 0; i < 16; i++) s += (i % 2 ? daisy : blossom)(R() * W, 14 + R() * (tileH - 28), (6 + R() * 4) * u, R() * 60); svgOn(g, s); });
  const ROCK = '<path d="M-26 6C-32-8-20-22-4-23 14-25 28-14 27 2 27 12 14 16 0 16S-22 15-26 6z" fill="#8b95a5"/><path d="M27 2C27 12 14 16 0 16 8 12 14 2 10-10 20-12 27-6 27 2z" fill="#6d7687"/><path d="M-20-4C-18-13-9-18 1-17" stroke="#c3cad6" stroke-width="3.500"/><path d="M-6 2l7 4 3 6" stroke="#6d7687" stroke-width="2"/>';
  const MUD = '<path d="M-34 0C-32-13-12-16 2-13 20-17 37-9 34 3 30 14 12 13-2 14-18 17-36 12-34 0z" fill="#6b4425"/><path d="M-26-1C-22-9-6-10 4-8" stroke="#8a5d38" stroke-width="3"/>';
  const st = { x: W / 2, vx: 0, to: W / 2, key: 0, d: 0, roll: 0, hurt: 0, slow: 0, things: [], next: 260, spin: 0, track: [] };
  return {
    how: 'Move the mouse or your finger to steer, or use the arrow keys. Collect the flowers, golden ones count for 3. Stones take 2 away, and mud slows you down.', aim: 'Score 20',
    start() { st.x = st.to = mid(0); },
    move(px) { st.to = px; st.key = 0; },
    key(k, on) { const d = k === 'ArrowLeft' || k === 'a' ? -1 : k === 'ArrowRight' || k === 'd' ? 1 : 0; if (!d) return false; if (on) st.key = d; else if (st.key === d) st.key = 0; return true; },
    tick(dt, k) {
      st.hurt = Math.max(0, st.hurt - dt); st.slow = Math.max(0, st.slow - dt);
      const v = (.25 + .17 * k) * u * (st.slow ? .5 : 1) * (st.hurt > 450 ? .4 : 1); st.d += v * dt; st.roll += v * dt / (24 * u);
      if (st.key) st.to = clamp(st.x + st.key * 120 * u, 0, W);
      st.vx += ((st.to - st.x) * .012 - st.vx) * Math.min(1, dt * .012); st.vx = clamp(st.vx, -.62 * u, .62 * u); st.x += st.vx * dt;
      const m = mid(st.d), side = road / 2 - 22 * u; if (Math.abs(st.x - m) > side) { st.x = m + Math.sign(st.x - m) * side; st.vx *= -.25; }
      st.spin += (clamp(st.vx * 1.1 / u, -.6, .6) - st.spin) * .15;
      while (st.next < st.d + H * 1.1) {
        const y = st.next, w = road / 2 - 34 * u, r = Math.random(), p = (Math.random() * 2 - 1) * w;
        if (r < .42) st.things.push({ k: 'rock', d: y, x: mid(y) + p }, { k: 'fl', d: y, x: mid(y) + (p > 0 ? p - w : p + w) }); else if (r < .56) st.things.push({ k: 'mud', d: y, x: mid(y) + p }, { k: 'fl', d: y + 40 * u, x: mid(y) - p * .8 });
        else { const n = 3; for (let i = 0; i < n; i++) st.things.push({ k: r > .93 && i === 2 ? 'gold' : 'fl', d: y + i * 46 * u, x: mid(y + i * 46 * u) + p }); }
        st.next += (r >= .56 ? 210 : 128) * u;
      }
      st.things = st.things.filter(o => {
        const y = o.d - st.d, dx = o.x - st.x;
        if (Math.abs(y) < 26 * u) {
          if ((o.k === 'fl' || o.k === 'gold') && Math.abs(dx) < 34 * u) { x.add(o.k === 'gold' ? 3 : 1, o.x, ey - y - 10); return false; }
          if (o.k === 'rock' && !o.hit && !st.hurt && Math.abs(dx) < 36 * u) { o.hit = true; st.hurt = 800; st.vx = -Math.sign(dx || 1) * .4 * u; st.to = clamp(st.x - Math.sign(dx || 1) * 60, 0, W); x.add(-2, st.x, ey - 40 * u); }
          if (o.k === 'mud' && !o.hit && Math.abs(dx) < 40 * u) { o.hit = true; st.slow = 700; x.sound.splash(); }
        }
        return y > -H * .3;
      });
      st.track.push([st.x, st.d]); if (st.track.length > 60) st.track.shift();
    },
    paint(t) {
      const o = st.d % tileH; grassPic([0, Math.floor(o - tileH)]); grassPic([0, Math.floor(o)]);
      const edge = (off, col) => { c.fillStyle = col; c.beginPath(); for (let y = -20; y <= H + 20; y += 16) c.lineTo(mid(st.d + ey - y) - road / 2 - off + Math.sin((st.d + ey - y) / 23) * 3, y); for (let y = H + 20; y >= -20; y -= 16) c.lineTo(mid(st.d + ey - y) + road / 2 + off + Math.cos((st.d + ey - y) / 19) * 3, y); c.fill(); };
      edge(7 * u, '#4c8f35'); edge(0, '#c9a56c'); edge(-13 * u, '#dcbd88');
      c.fillStyle = '#c2a06a'; for (let i = Math.floor((st.d - H * .3) / 34); i < (st.d + H) / 34; i++) { const q = Math.sin(i * 91.7) * .5, y = ey - (i * 34 - st.d); c.beginPath(); c.ellipse(mid(i * 34) + q * road * .8, y, 5 * u, 2.6 * u, 0, 0, PI2); c.fill(); }
      c.strokeStyle = 'rgba(150,115,65,.55)'; c.lineWidth = 15 * u; c.lineCap = 'round'; c.beginPath(); for (const [a, b] of st.track) c.lineTo(a, ey - (b - st.d) + 8 * u); c.stroke();
      for (const a of st.things) {
        const y = ey - (a.d - st.d); if (y < -60 || y > H + 60) continue;
        if (a.k === 'rock') { c.fillStyle = 'rgba(80,60,30,.35)'; c.beginPath(); c.ellipse(a.x + 4 * u, y + 12 * u, 29 * u, 10 * u, 0, 0, PI2); c.fill(); S.put(c, 'rk', [-34, -28, 68, 48], () => ROCK, a.x, y, 0, u); } else if (a.k === 'mud') S.put(c, 'md', [-40, -20, 80, 40], () => MUD, a.x, y, 0, u * 1.1);
        else { const g = a.k === 'gold', s = (g ? 1.4 : 1.2) * u * (x.still ? 1 : 1 + Math.sin(t / 220 + a.d) * .06); S.put(c, g ? 'fg' : 'f' + (Math.round(a.d) % 3), [-20, -20, 40, 40], () => (g ? blossom(0, 0, 14, 0, ['#ffdc3d', '#d99a1c']) : [daisy(0, 0, 14), blossom(0, 0, 14), blossom(0, 0, 14, 0, ['#b79af0', '#7d5fc4'])][Math.round(a.d) % 3]), a.x, y, a.d * .01, s); }
      }
      // the egg lies on its side: its rings stay, the dots go round with it
      if (st.hurt && !x.still && Math.floor(st.hurt / 80) % 2) c.globalAlpha = .5;
      const h = 27 * u, w = h * .765, hop = st.hurt > 450 ? Math.sin((st.hurt - 450) / 350 * Math.PI) * 16 * u : 0;
      c.fillStyle = 'rgba(80,60,30,.4)'; c.beginPath(); c.ellipse(st.x + 3 * u, ey + 17 * u, h * 1.02, 8 * u, 0, 0, PI2); c.fill();
      c.save(); c.translate(st.x, ey - hop); c.rotate(Math.PI / 2 + st.spin); const p = new Path2D(shell(w, h)); c.fillStyle = '#ffd95e'; c.fill(p); c.save(); c.clip(p);
      for (const [v, k, col] of [[-.5, .16, '#ff8fb1'], [-.08, .3, '#5fc3ea'], [.42, .18, '#8fce5a'], [.8, .2, '#c9a7f0']]) { c.fillStyle = col; c.fillRect(-w, (v - k / 2) * h, w * 2, k * h); }
      for (const [v, n, r, col] of [[-.08, 6, .1, '#fff'], [.42, 5, .07, '#fff6c9'], [-.5, 5, .06, '#fff']]) for (let i = 0; i < n; i++) { const a = st.roll + i / n * PI2; if (Math.cos(a) <= 0) continue; c.fillStyle = col; c.beginPath(); c.ellipse(-Math.sin(a) * w * .96, v * h, r * h * Math.max(.25, Math.cos(a)), r * h, 0, 0, PI2); c.fill(); }
      c.fillStyle = 'rgba(59,42,92,.18)'; c.fillRect(w * .28, -h, w, h * 2); c.restore(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-w * .45, -h * .3, w * .13, h * .2, .3, 0, PI2); c.fill(); c.restore(); c.globalAlpha = 1;
    },
  };
}

// ============================================================
// CARROT GARDEN
// ============================================================
function garden(x) {
  const { c, W, H, S } = x, cols = W < 520 ? 3 : 4, rows = 3, top = H * .25, cw = W / cols, rh = (H - top - 14) / rows, u = Math.min(1.25, cw / 165, rh / 112);
  const at = i => [cw * (i % cols + .5), top + rh * (Math.floor(i / cols) + .72)];
  const back = x.pic(W, H, g => {
    sky(g, W, H, '#7cc6ec', '#e2f5fd', top); let s = cloud(W * .22, top * .4, .55) + cloud(W * .7, top * .34, .42) + hills(W, top, 34, '#8bcb68', 6) + blossomTree(W * .9, top + 6, top * .95, 3) + fence(-4, W * .72, top + 8, 34, 9) + `<path d="M0 ${top + 4}H${W}V${H}H0z" fill="#7a5232"/>`;
    const R = rnd(8); for (let r = 0; r < rows; r++) { const y = top + rh * (r + .72); s += `<path d="M0 ${y - rh * .36}C${pt(W * .3, y - rh * .46)} ${pt(W * .7, y - rh * .28)} ${pt(W, y - rh * .38)}V${y + rh * .26}H0z" fill="#8f6440"/><path d="M0 ${y + rh * .16}C${pt(W * .3, y + rh * .08)} ${pt(W * .7, y + rh * .24)} ${pt(W, y + rh * .14)}V${y + rh * .34}H0z" fill="#64401f"/>`; for (let i = 0; i < 22; i++) s += `<ellipse cx="${R() * W}" cy="${y - rh * .3 + R() * rh * .5}" rx="${2 + R() * 5}" ry="${1.5 + R() * 2}" fill="${R() > .5 ? '#a97b52' : '#6b4526'}"/>`; }
    for (let i = 0; i < cols * rows; i++) { const [a, b] = at(i); s += `<ellipse cx="${a}" cy="${b}" rx="${46 * u}" ry="${15 * u}" fill="#a97b52"/><ellipse cx="${a}" cy="${b + 1}" rx="${38 * u}" ry="${11 * u}" fill="#3a2210"/>`; }
    svgOn(g, s);
  });
  const lip = (a, b) => { c.fillStyle = '#a97b52'; c.beginPath(); c.ellipse(a, b, 46 * u, 15 * u, 0, 0, Math.PI); c.ellipse(a, b + 1, 38 * u, 11 * u, 0, Math.PI, 0, true); c.fill(); };
  const MOLE = '<path d="M-26 34V-6C-26-28-14-36 0-36S26-28 26-6V34z" fill="#6b5a62"/><path d="M6-35C18-32 26-24 26-6V34H12C18 8 17-20 6-35z" fill="#52434b"/><path d="M-13 34C-14 14-9 6 0 6S14 14 13 34z" fill="#9c8a92"/><ellipse cy="-9" rx="11" ry="8" fill="#e9c9cf"/><ellipse cy="-13" rx="5.500" ry="4" fill="#f0828f"/><circle cx="-10" cy="-21" r="3" fill="#1d1418"/><circle cx="10" cy="-21" r="3" fill="#1d1418"/><circle cx="-9" cy="-22" r="1" fill="#fff"/><circle cx="11" cy="-22" r="1" fill="#fff"/><path d="M-3-3h6v5h-6z" fill="#fff"/><path d="M-27 12C-36 8-38 18-32 22M27 12C36 8 38 18 32 22" stroke="#e9c9cf" stroke-width="7"/>';
  const TOP = gold => `<path d="M0 2C-10-14-22-18-25-30-10-28-3-17 0-5-5-24-4-36 2-43 8-35 6-18 1-4 8-19 17-26 27-26 21-14 11-7 0 2z" fill="${gold ? '#d9a21c' : '#4c9b3d'}"/><path d="M0 2C-2-14 0-30 2-38 5-30 4-14 0 2z" fill="${gold ? '#ffe27a' : '#8dcf57'}"/>`;
  const BODY = gold => `<path d="M0 62C-14 44-22 20-20 4-16-6 16-6 20 4 22 20 14 44 0 62z" fill="${gold ? '#ffd23d' : '#ff8a35'}"/><path d="M0 62C8 40 12 18 9-2 15-1 19 1 20 4 22 20 14 44 0 62z" fill="${gold ? '#e3a51f' : '#e06a1c'}"/><path d="M-18 14h13M-14 28h9M2 21h12M1 38h8" stroke="${gold ? '#b9801a' : '#c45a14'}" stroke-width="2.600"/><path d="M-14 6C-14 16-11 28-7 36" stroke="${gold ? '#fff3b0' : '#ffc08a'}" stroke-width="3.500"/>${TOP(gold)}`;
  const st = { up: Array(cols * rows).fill(null), fly: [], next: 250, hand: null };
  const FULL = 210;
  return {
    how: 'Click or tap the carrots to pull them out before they\'re gone. Golden ones count for 3. Leave the moles alone, they take 2 away.', aim: 'Score 20',
    move(a, b) { st.hand = [a, b]; },
    down(a, b) {
      let best = -1, near = 62 * u; st.up.forEach((o, i) => { if (!o || o.out) return; const [px, py] = at(i), d = Math.hypot(a - px, (b - py + 16 * u) * .9); if (d < near) { near = d; best = i; } });
      if (best < 0) return;
      const o = st.up[best], [px, py] = at(best);
      if (o.k === 'mole') { o.out = 1; o.t = o.live; x.add(-2, px, py - 60 * u); }
      else { x.add(o.k === 'gold' ? 3 : 1, px, py - 66 * u); x.burst(px, py, 9, ['#6b4526', '#a97b52', '#8f6440']); st.fly.push({ x: px, y: py, t: 0, k: o.k, s: Math.random() < .5 ? -1 : 1 }); st.up[best] = null; }
    },
    tick(dt, k, now) {
      if (now > st.next && k < .97) { const free = st.up.map((o, i) => (o ? -1 : i)).filter(i => i >= 0); if (free.length > 2) { const r = Math.random(); st.up[any(free)] = { k: r < .22 ? 'mole' : r < .33 ? 'gold' : 'c', t: 0, live: 1500 - 620 * k }; } st.next = now + 620 - 300 * k; }
      st.up.forEach((o, i) => { if (!o) return; o.t += dt; if (o.t > o.live + FULL) st.up[i] = null; });
      st.fly = st.fly.filter(f => (f.t += dt) < 620);
    },
    paint(t) {
      back();
      st.up.forEach((o, i) => {
        const [px, py] = at(i);
        if (!o) return;
        const k = o.t < FULL ? outBack(o.t / FULL) : o.t > o.live ? 1 - (o.t - o.live) / FULL : 1, wig = x.still ? 0 : Math.sin(t / 95 + i) * (o.live - o.t < 420 ? .11 : .04);
        c.save(); c.beginPath(); c.rect(px - cw / 2, py - rh * 1.2, cw, rh * 1.2); c.ellipse(px, py + 1, 38 * u, 11 * u, 0, 0, Math.PI); c.clip();
        if (o.k === 'mole') S.put(c, 'ml', [-42, -40, 84, 78], () => MOLE, px, py + (44 - 50 * k) * u, wig * .5, u); else S.put(c, o.k === 'gold' ? 'kg' : 'kc', [-30, -48, 60, 114], () => BODY(o.k === 'gold'), px, py + (44 - 48 * k) * u, wig, u * 1.05);
        c.restore(); lip(px, py);
      });
      for (const f of st.fly) { const k = f.t / 620; c.globalAlpha = k > .7 ? (1 - k) / .3 : 1; S.put(c, f.k === 'gold' ? 'kg' : 'kc', [-30, -48, 60, 114], () => BODY(f.k === 'gold'), f.x + f.s * k * 44 * u, f.y - (30 + Math.sin(k * 2.4) * 92) * u, f.s * k * 1.6, u * 1.05); c.globalAlpha = 1; }
    },
  };
}

// ============================================================
// PAINT THE EGG
// ============================================================
function painting(x) {
  const { c, W, H, S } = x, wide = W > 540, COL = ['#ef5a6f', '#ffb02e', '#ffe14d', '#6cc24a', '#46a9ea', '#a479e6'], table = H - (wide ? 106 : 118);
  const eh = Math.min(table * .38, W * (wide ? .19 : .235)), ew = eh * .765, ay = table * .5, L = [W * (wide ? .29 : .26), ay], Q = [W * (wide ? .69 : .72), ay];
  const potR = Math.min(30, W / 15), pots = COL.map((_, i) => [W / 2 + (i - 2.5) * Math.min(96, W / 6.4), table + (H - table) * .56]);
  const back = x.pic(W, H, g => {
    sky(g, W, table, '#fbe3ec', '#f6cfe0', table); let s = ''; for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) s += blossom(W * (i + (j % 2 ? .5 : 0)) / 8, table * (j + .5) / 5, 6, i * 13 + j * 29, ['#ffffff', '#f3b9d0']); g.globalAlpha = .4; svgOn(g, s); g.globalAlpha = 1;
    s = `<path d="M0 ${table}H${W}V${H}H0z" fill="#c08850"/>`; const R = rnd(4); for (let i = 0; i < 14; i++) { const y = table + 8 + R() * (H - table), a = R() * W; s += `<path d="M${pt(a, y)}c60-5 120 6 ${pt(120 + R() * 160, R() * 5)}" stroke="${R() > .5 ? '#a8713d' : '#d29d64'}" stroke-width="${1.500 + R() * 2}"/>`; }
    s += `<path d="M0 ${table}H${W}v6H0z" fill="#dcae78"/>`; for (const [a] of [L, Q]) s += `<ellipse cx="${a}" cy="${ay + eh * 1.02}" rx="${ew * .9}" ry="${eh * .1}" fill="#a5527a" opacity=".28"/><path d="M${pt(a - ew * .42, ay + eh * .9)}L${pt(a - ew * .52, ay + eh * 1.16)}H${a + ew * .52}L${pt(a + ew * .42, ay + eh * .9)}Q${pt(a, ay + eh * 1.06)} ${pt(a - ew * .42, ay + eh * .9)}z" fill="#fff"/><path d="M${pt(a + ew * .1, ay + eh * .97)}L${pt(a + ew * .16, ay + eh * 1.16)}H${a + ew * .52}L${pt(a + ew * .42, ay + eh * .9)}Q${pt(a + ew * .3, ay + eh * .97)} ${pt(a + ew * .1, ay + eh * .97)}z" fill="#dfe6f0"/>`;
    svgOn(g, s); g.fillStyle = '#7a3f5c'; g.font = '700 14px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Like this', L[0], Math.max(18, ay - eh - 13)); g.fillText('Yours', Q[0], Math.max(18, ay - eh - 13));
  });
  const st = { col: 0, want: [], has: [], fx: [], n: 3, hand: [Q[0], ay], done: 0, came: 0, deco: 0 };
  const fresh = () => { st.n = x.score < 2 ? 3 : x.score < 5 ? 4 : 5; let last = -1; st.want = Array.from({ length: st.n }, () => { let k; do k = Math.floor(Math.random() * 6); while (k === last); last = k; return k; }); st.has = Array(st.n).fill(-1); st.fx = Array(st.n).fill(null); st.came = 0; st.done = 0; st.deco = Math.floor(Math.random() * 3); };
  const bandOf = y => Math.floor((y - (ay - eh)) / (eh * 2) * st.n);
  const drawEgg = (px, py, cols, fx, sx = 1) => {
    c.save(); c.translate(px, py); c.scale(sx, 1); const p = new Path2D(shell(ew, eh)); c.fillStyle = '#fffaf0'; c.fill(p); c.save(); c.clip(p); const h = eh * 2 / st.n;
    const path = i => { const y = -eh + i * h, q = new Path2D(), d = eh * .09; q.moveTo(-ew, y); q.quadraticCurveTo(0, y + d * 2, ew, y); q.lineTo(ew, y + h + 1); q.quadraticCurveTo(0, y + h + d * 2 + 1, -ew, y + h + 1); return q; };
    for (let i = 0; i < st.n; i++) { if (i === 0) { c.fillStyle = cols[0] < 0 ? '#fffaf0' : COL[cols[0]]; if (!fx || !fx[0]) c.fillRect(-ew, -eh * 1.1, ew * 2, eh * .4); } const f = fx && fx[i]; if (f) { if (f.from >= 0) { c.fillStyle = COL[f.from]; c.fill(path(i)); } c.save(); c.clip(path(i)); c.fillStyle = COL[cols[i]]; const k = Math.min(1, f.t / 230); c.beginPath(); c.moveTo(-ew * 1.2, -eh * 1.2); for (let q = 0; q <= 8; q++) c.lineTo(mix(-ew * 1.2, ew * 1.4, k) + (q % 2 ? 9 : -5), -eh * 1.2 + q * eh * .32); c.lineTo(-ew * 1.2, eh * 1.4); c.fill(); c.restore(); } else if (cols[i] >= 0) { c.fillStyle = COL[cols[i]]; c.fill(path(i)); } }
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(2, eh * .03); for (let i = 1; i < st.n; i++) { const y = -eh + i * h, d = eh * .09; c.beginPath(); c.moveTo(-ew, y); c.quadraticCurveTo(0, y + d * 2, ew, y); c.stroke(); }
    c.fillStyle = 'rgba(59,42,92,.15)'; c.beginPath(); c.moveTo(ew * .2, -eh); c.bezierCurveTo(ew * .95, -eh * .2, ew * .8, eh * .75, -ew * .6, eh); c.lineTo(ew * 1.3, eh * 1.1); c.lineTo(ew * 1.3, -eh); c.fill(); c.restore();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-ew * .42, -eh * .42, ew * .12, eh * .16, .35, 0, PI2); c.fill(); c.restore();
  };
  const paintBand = i => { if (st.done || i < 0 || i >= st.n || st.has[i] === st.col) return; st.fx[i] = { t: 0, from: st.has[i] }; st.has[i] = st.col; x.sound.slide(); if (st.has.every((v, q) => v === st.want[q])) { st.done = 1; x.add(1, Q[0], ay - eh * .4); x.burst(Q[0], ay, 16, COL); } };
  fresh();
  return {
    bare: true, how: 'Pick a color, then click a stripe of your egg. Make it look like the one on the left. Keys 1 to 6 pick a color too.', aim: 'Paint 5 eggs',
    move(a, b) { st.hand = [a, b]; },
    down(a, b) { const p = pots.findIndex(([px, py]) => Math.abs(a - px) < potR + 9 && Math.abs(b - py) < potR + 16); if (p >= 0) { st.col = p; x.sound.pop(); return; } if (b > ay - eh && b < ay + eh && Math.abs(a - Q[0]) < ew * 1.06) paintBand(bandOf(b)); },
    key(k, on) { const n = '123456'.indexOf(k); if (n < 0) return false; if (on) { st.col = n; x.sound.pop(); } return true; },
    tick(dt) { st.came += dt; st.fx.forEach((f, i) => { if (f && (f.t += dt) > 240) st.fx[i] = null; }); if (st.done && (st.done += dt) > 640) fresh(); },
    paint(t) {
      back(); const inn = smooth(Math.min(1, st.came / 260)), go = st.done > 280 ? smooth(Math.min(1, (st.done - 280) / 340)) : 0;
      const slide = x.still ? 0 : (1 - inn) * -W * .4 + go * W * .5;
      c.save(); c.beginPath(); c.rect(0, 0, W / 2, table); c.clip(); drawEgg(L[0] + (x.still ? 0 : (inn - 1) * W * .4), ay, st.want); c.restore();
      c.save(); c.beginPath(); c.rect(W / 2, 0, W / 2, table); c.clip(); drawEgg(Q[0] + (x.still ? 0 : go * W * .5 - (inn - 1) * W * .4), ay - (st.done && !x.still ? Math.abs(Math.sin(Math.min(280, st.done) / 280 * Math.PI)) * 16 : 0), st.has, st.fx); c.restore();
      if (!st.done && Math.abs(st.hand[0] - Q[0]) < ew && Math.abs(st.hand[1] - ay) < eh) { const i = bandOf(st.hand[1]), h = eh * 2 / st.n, y = ay - eh + i * h, d = eh * .09; c.save(); c.translate(Q[0], ay); c.clip(new Path2D(shell(ew, eh))); c.translate(-Q[0], -ay); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(Q[0] - ew, y); c.quadraticCurveTo(Q[0], y + d * 2, Q[0] + ew, y); c.lineTo(Q[0] + ew, y + h); c.quadraticCurveTo(Q[0], y + h + d * 2, Q[0] - ew, y + h); c.fill(); c.restore(); }
      pots.forEach(([px, py], i) => { const on = i === st.col, y = py - (on ? 7 : 0), r = potR; c.fillStyle = 'rgba(70,40,15,.3)'; c.beginPath(); c.ellipse(px, py + r * .86, r * 1.02, r * .26, 0, 0, PI2); c.fill(); c.fillStyle = '#eef2f7'; c.beginPath(); c.moveTo(px - r, y - r * .5); c.lineTo(px - r * .84, y + r * .74); c.quadraticCurveTo(px, y + r * 1.04, px + r * .84, y + r * .74); c.lineTo(px + r, y - r * .5); c.fill(); c.fillStyle = '#cbd5e3'; c.beginPath(); c.moveTo(px + r * .3, y - r * .3); c.lineTo(px + r * .3, y + r * .9); c.quadraticCurveTo(px + r * .7, y + r * .86, px + r * .84, y + r * .74); c.lineTo(px + r, y - r * .5); c.fill(); c.beginPath(); c.fillStyle = '#fff'; c.ellipse(px, y - r * .5, r, r * .34, 0, 0, PI2); c.fill(); c.fillStyle = COL[i]; c.beginPath(); c.ellipse(px, y - r * .5, r * .84, r * .25, 0, 0, PI2); c.fill(); c.beginPath(); c.moveTo(px - r * .6, y - r * .4); c.lineTo(px - r * .56, y + r * .12); c.quadraticCurveTo(px - r * .44, y + r * .34, px - r * .34, y + r * .1); c.lineTo(px - r * .3, y - r * .3); c.fill(); if (on) { c.strokeStyle = '#7a3f5c'; c.lineWidth = 3; c.beginPath(); c.ellipse(px, y - r * .5, r + 2, r * .34 + 2, 0, 0, PI2); c.stroke(); } });
      const [hx, hy] = st.hand; if (x.on && hx > 4) { c.save(); c.translate(hx, hy); c.rotate(.5); const b = eh * .011 + .5; c.scale(b, b); c.fillStyle = COL[st.col]; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-7, -9, -9, -16, -7, -23); c.lineTo(7, -23); c.bezierCurveTo(9, -16, 7, -9, 0, 0); c.fill(); c.fillStyle = '#c3cddb'; c.fillRect(-7, -36, 14, 13); c.fillStyle = '#8b98ab'; c.fillRect(-7, -30, 14, 2); c.fillStyle = '#c98a4b'; c.beginPath(); c.moveTo(-6, -36); c.lineTo(-3, -98); c.quadraticCurveTo(0, -103, 3, -98); c.lineTo(6, -36); c.fill(); c.fillStyle = '#9c6230'; c.beginPath(); c.moveTo(1, -36); c.lineTo(1.4, -99); c.quadraticCurveTo(3, -99, 3, -98); c.lineTo(6, -36); c.fill(); c.restore(); }
    },
  };
}

// ============================================================
// EGG PAIRS
// ============================================================
function pairs(x) {
  const { c, W, H, S } = x, cols = 4, rows = 4, pad = 12, gap = Math.min(12, W * .02), side = Math.min(26, W * .03), cw = Math.min((W - side * 2 - gap * (cols - 1)) / cols, 150), ch = Math.min((H - pad * 2 - gap * (rows - 1)) / rows, cw * 1.05), x0 = (W - cw * cols - gap * (cols - 1)) / 2, y0 = (H - ch * rows - gap * (rows - 1)) / 2;
  const back = x.pic(W, H, g => { sky(g, W, H, '#9ed67e', '#6bb548'); const R = rnd(12); let s = ''; for (let i = 0; i < 60; i++) s += `<path d="${grass(R() * W, R() * W + 1, R() * H, 13, 5, R)}" stroke="#58a63c" stroke-width="2"/>`; for (let i = 0; i < 24; i++) s += (i % 2 ? daisy : blossom)(R() * W, R() * H, 5 + R() * 5, R() * 60); svgOn(g, s); });
  const rr = (g, a, b, w, h, r) => { g.beginPath(); g.roundRect(a, b, w, h, r); };
  const hide = x.pic(cw + 4, ch + 6, g => { g.fillStyle = 'rgba(20,50,20,.4)'; rr(g, 2, 6, cw, ch, 11); g.fill(); g.fillStyle = '#2f7f55'; rr(g, 2, 2, cw, ch, 11); g.fill(); g.strokeStyle = '#a9e2b8'; g.lineWidth = 2; rr(g, 8, 8, cw - 12, ch - 12, 7); g.stroke(); let s = ''; for (const [a, b] of [[.27, .3], [.73, .3], [.27, .7], [.73, .7]]) s += blossom(2 + cw * a, 2 + ch * b, Math.min(cw, ch) * .1, 0, ['#5fb383', '#3f9468']); svgOn(g, s + `<path transform="translate(${2 + cw / 2} ${2 + ch / 2})" d="${shell(ch * .15, ch * .2)}" fill="#ffdc63"/>`); });
  const face = x.pic(cw + 4, ch + 6, g => { g.fillStyle = 'rgba(20,50,20,.4)'; rr(g, 2, 6, cw, ch, 11); g.fill(); g.fillStyle = '#fffaf0'; rr(g, 2, 2, cw, ch, 11); g.fill(); g.strokeStyle = '#ead9b8'; g.lineWidth = 2; rr(g, 6, 6, cw - 8, ch - 8, 8); g.stroke(); });
  const kinds = shuffle([...DESIGNS.keys()].filter(i => ![5, 16].includes(i))).slice(0, 8), cards = shuffle([...kinds, ...kinds]).map((k, i) => ({ k, i, f: 0, up: false, got: 0, bad: 0 }));
  const st = { open: [], wait: 0, hot: -1, peek: 0 };
  const which = (a, b) => cards.findIndex(q => { const px = x0 + (q.i % cols) * (cw + gap), py = y0 + Math.floor(q.i / cols) * (ch + gap); return a > px && a < px + cw && b > py && b < py + ch; });
  return {
    how: 'Turn over two cards at a time and find the 8 pairs. You see all of them for a moment first.', aim: 'Find all 8 pairs',
    start() { st.peek = 1500; cards.forEach(q => { q.up = true; }); },
    move(a, b) { st.hot = which(a, b); },
    down(a, b) {
      const q = cards[which(a, b)]; if (!q || q.up || q.got || st.peek > 0 || st.open.length === 2) return;
      q.up = true; st.open.push(q); x.sound.flip();
      if (st.open.length === 2) st.wait = st.open[0].k === st.open[1].k ? 300 : 760;
    },
    tick(dt) {
      if (st.peek > 0 && (st.peek -= dt) <= 0) { cards.forEach(q => { q.up = false; }); x.sound.flip(); }
      for (const q of cards) { q.f = clamp(q.f + (q.up ? 1 : -1) * dt / 170, 0, 1); if (q.got) q.got += dt; q.bad = Math.max(0, q.bad - dt); }
      if (st.wait > 0 && (st.wait -= dt) <= 0) { const [a, b] = st.open; st.open = []; if (a.k === b.k) { a.got = b.got = 1; const p = q => [x0 + (q.i % cols + .5) * (cw + gap) - gap / 2, y0 + (Math.floor(q.i / cols) + .5) * (ch + gap)]; x.burst(...p(a), 8, ['#ffdc63', '#fff']); x.add(1, ...p(b)); if (cards.every(q => q.got)) setTimeout(() => x.finish(), 750); } else { a.up = b.up = false; } }
    },
    paint(t) {
      back();
      for (const q of cards) {
        const px = x0 + (q.i % cols) * (cw + gap), py = y0 + Math.floor(q.i / cols) * (ch + gap), f = q.f, sx = Math.abs(Math.cos(f * Math.PI)), up = f > .5, hop = q.got ? Math.sin(Math.min(1, q.got / 320) * Math.PI) * 9 : 0;
        c.save(); c.translate(px + cw / 2, py + ch / 2 - hop - (st.hot === q.i && !q.up && x.on ? 3 : 0)); c.scale(Math.max(.02, sx), 1); c.translate(-cw / 2 - 2, -ch / 2 - 2); if (q.got > 320) c.globalAlpha = .62;
        (up ? face : hide)([0, 0]); if (up) { const s = ch * .0098 * .92; S.put(c, 'e' + q.k, EGG, eggPic(q.k), cw / 2 + 2, ch / 2 + 2, 0, s); } c.restore();
      }
    },
  };
}

// ============================================================
// WHICH POT
// ============================================================
function potGame(x) {
  const { c, W, H, S } = x, table = H * .7, st = { n: 3, at: [], egg: 0, phase: 'wait', t: 0, swaps: 0, move: null, speed: 420, pick: -1, hot: -1, kind: 0, round: 0, ok: false };
  const s = Math.min(3.1, W / 175, H / 200), px = i => W / 2 + (i - (st.n - 1) / 2) * Math.min(W / (st.n + .25), 200 * Math.max(.7, x.u * 1.05));
  const back = x.pic(W, H, g => {
    sky(g, W, H, '#8fcfee', '#eaf7ec', table); let q = cloud(W * .18, H * .14, .8) + cloud(W * .82, H * .2, .6) + hills(W, table, H * .2, '#a5d987', 2) + blossomTree(W * .08, table, H * .46, 6) + blossomTree(W * .95, table, H * .4, 9) + hills(W, table, H * .06, '#7cc45c', 15); const R = rnd(3), hh = H - table;
    q += `<path d="M0 ${table}H${W}V${H}H0z" fill="#b9783f"/>`; for (let i = 0; i < 4; i++) q += `<path d="M0 ${table + hh * (i + 1) / 4}H${W}" stroke="#8f5628" stroke-width="3"/>`; for (let i = 0; i < 26; i++) { const a = R() * W, b = table + R() * hh; q += `<path d="M${pt(a, b)}c30-3 60 3 ${pt(60 + R() * 90, R() * 4)}" stroke="${R() > .5 ? '#a4672f' : '#cc8d52'}" stroke-width="${1.500 + R() * 1.5}"/>`; }
    svgOn(g, q + `<path d="M0 ${table}H${W}v7H0z" fill="#d79a5e"/>`);
  });
  const next = () => { st.round++; st.n = x.score >= 4 && W > 420 ? 4 : 3; st.at = Array.from({ length: st.n }, (_, i) => i); st.egg = Math.floor(Math.random() * st.n); st.kind = Math.floor(Math.random() * 24); st.phase = 'show'; st.t = 0; st.pick = -1; st.move = null; st.swaps = 3 + Math.min(4, Math.floor(x.score / 2)); st.speed = Math.max(230, 430 - x.score * 28); };
  // at[pot] = the place it stands in; two of them change places in an arc
  const swap = () => { const a = Math.floor(Math.random() * st.n); let b; do b = Math.floor(Math.random() * st.n); while (b === a); st.move = [a, b, 0]; x.sound.slide(); };
  const choose = i => { if (st.phase !== 'pick' || i < 0 || i >= st.n) return; st.pick = st.at.indexOf(i); st.ok = st.pick === st.egg; st.phase = 'open'; st.t = 0; const y = table - 40 * s; if (st.ok) x.add(1, px(i), y - 10); else { x.sound.bad(); x.shake = 200; } };
  const where = (a, b) => (b > table - 62 * s && b < H - 4 ? st.at.map((_, i) => i).find(i => Math.abs(a - px(i)) < 30 * s) ?? -1 : -1);
  return {
    how: 'See which pot the egg goes under, follow it, then click that pot. Keys 1 to 4 work too.', aim: 'Be right 5 times',
    start: next, move(a, b) { st.hot = st.phase === 'pick' ? where(a, b) : -1; }, down(a, b) { choose(where(a, b)); },
    key(k, on) { const n = '1234'.indexOf(k); if (n < 0) return false; if (on) choose(n); return true; },
    tick(dt) {
      st.t += dt;
      if (st.phase === 'show' && st.t > 1050) { st.phase = 'mix'; st.t = 0; }
      if (st.phase === 'mix') { if (!st.move) { if (st.swaps-- > 0) swap(); else { st.phase = 'pick'; st.t = 0; } } else if ((st.move[2] += dt / st.speed) >= 1) { const [a, b] = st.move; [st.at[a], st.at[b]] = [st.at[b], st.at[a]]; st.move = null; } }
      if (st.phase === 'open' && st.t > (st.ok ? 780 : 1250)) next();
    },
    paint(t) {
      back(); const foot = table + (H - table) * .4, list = [];
      if (!st.at.length) { for (let i = 0; i < 3; i++) list.push({ i, x: px(i), y: foot, lift: 0 }); }
      st.at.forEach((p, i) => {
        let a = px(p), y = foot, front = 0;
        if (st.move && (st.move[0] === i || st.move[1] === i)) { const k = smooth(st.move[2]), to = px(st.at[st.move[0] === i ? st.move[1] : st.move[0]]); a = mix(px(p), to, k); front = Math.sin(k * Math.PI) * (st.move[0] === i ? 1 : -1); y += front * (H - table) * .2; }
        let lift = 0; if (st.phase === 'show' && i === st.egg) lift = st.t < 650 ? 1 : Math.max(0, 1 - (st.t - 650) / 260); if (st.phase === 'open') { const k = outBack(Math.min(1, st.t / 240)); if (i === st.pick) lift = k; else if (i === st.egg && st.t > 380) lift = outBack(Math.min(1, (st.t - 380) / 240)); }
        list.push({ i, x: a, y, lift, front });
      });
      list.sort((a, b) => a.y - b.y);
      for (const o of list) {
        c.fillStyle = 'rgba(70,40,15,.35)'; c.beginPath(); c.ellipse(o.x, o.y + 3, 25 * s, 5 * s, 0, 0, PI2); c.fill();
        if (o.i === st.egg && o.lift > 0 && st.at.length) S.put(c, 'e' + st.kind, EGG, eggPic(st.kind), o.x, o.y - 14 * s, 0, .36 * s);
        const hot = st.phase === 'pick' && st.hot === st.at[o.i];
        S.put(c, hot ? 'ph' : 'pt', [-28, -38, 56, 52], () => POT(0, 0, 1, hot ? ['#e58450', '#bb5c33', '#ffc09a'] : undefined), o.x, o.y - 6 * s - o.lift * 34 * s - (hot ? 3 : 0), o.lift * .16, s);
      }
      if (st.phase === 'pick') { c.fillStyle = 'rgba(20,48,28,.82)'; c.font = '700 15px Inter, sans-serif'; c.textAlign = 'center'; const m = 'Which pot has the egg?', w = c.measureText(m).width + 26; c.beginPath(); c.roundRect(W / 2 - w / 2, 14, w, 32, 8); c.fill(); c.fillStyle = '#fff'; c.fillText(m, W / 2, 35); }
    },
  };
}
const GAMES = { catch: catching, hop: hopping, roll: rolling, garden, paint: painting, pairs, pots: potGame };
