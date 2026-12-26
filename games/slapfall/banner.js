// The Slapfall banner on the Games page: the lobby on its stone hand, and the five gloves taking turns at slapping someone
// off it. The pictures in banner/ were made from the game's own lobby, gloves and avatars: sky, clouds and hand are 440
// high and drift apart a little; stand.webp and fly.webp have a row for each of three people (standing, and turning over
// in the air), and glove-<id>.webp is one swing from the right to the left.
// script.js's watchBanner() loads this file and calls start(button). script.js's functions are reached by name.
import { GLOVES, slotAt, startOf } from './rules.js';

const DIR = new URL('./banner/', import.meta.url).href, H = 440, TAU = Math.PI * 2;
// in the hand picture's own pixels: its width, where the person stands, one stud there. Then how the two strips are cut.
const WIDE = 3040, FEET = [2400, 397.7], STUD = 32.27, MAN = { px: 240, fly: 128, n: 12, studs: 6.6 }, SWAT = { px: 288, n: 9, studs: 9 };
const SKY = [-591, -268];   // the open sky between thumb and finger, seen from the person's feet: that's where everyone ends up
const WAIT = 2.5, HIT = 0.13, STOP = 0.07;   // seconds: until the swing, from its start to the slap, how long the slap stands still
// how long it takes to get there (in seconds), how high the way there goes, and what flies off
const THROW = { default: [1.35, 95, 'dust'], twin: [1.15, 110, 'dust'], frostbite: [1.2, 100, 'snow'], phantom: [1.2, 90, 'dark'], underkill: [1.25, 80, 'ice'], flex: [1.05, 85, 'gold'], overkill: [0.6, 30, 'ember'] };
const SWING = ['slaps', 'badge', 'paid'].flatMap(k => GLOVES.filter(g => g.kind === k && THROW[g.id]));   // Default first (SPECTATOR doesn't slap)
const COLORS = { dust: ['#fff7e6', '#e9dcc0', '#d9c7a2'], snow: ['#ffffff', '#cfeaff', '#9fd3f5'], ice: ['#8cc8ff', '#2b7de8', '#123f9a'], dark: ['#5a1420', '#2a0d14', '#8a2434'], gold: ['#ffd45e', '#e79a1c', '#fff0b8'], ember: ['#ff5a48', '#e2121a', '#5a0508'] };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => 1 - Math.pow(1 - clamp(x), 3), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const still = () => (typeof fxStill === 'function' ? fxStill() : matchMedia('(prefers-reduced-motion: reduce)').matches);
const clock = () => (typeof serverNow === 'function' ? serverNow() : Date.now());

const pics = new Map();
function pic(name) {
  if (!pics.has(name)) pics.set(name, new Promise((ok, bad) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => { pics.delete(name); bad(new Error(name)); }; i.src = `${DIR}${name}.webp`; }));
  return pics.get(name);
}

export function start(btn) {
  if (btn._slBanner) return; btn._slBanner = true;
  const art = btn.querySelector('.fgb-art'), nowEl = btn.querySelector('.fgb-now');
  art.innerHTML = '<span class="fgb-stage"></span><canvas class="fgb-top"></canvas><span class="fgb-tag"><b></b><i></i></span><span class="fgb-shade"></span>';
  const stage = art.querySelector('.fgb-stage'), cv = art.querySelector('.fgb-top'), g = cv.getContext('2d'), tag = art.querySelector('.fgb-tag'), tagName = tag.querySelector('b'), tagText = tag.querySelector('i');
  let w = 0, h = 0, dpr = 1, seen = false, frame = 0, last = 0, tick = 0, T = 0, calm = still(), layers = null, stands = null, flies = null, coming = false, mx = 0, my = 0, tx = 0, ty = 0, tagW = 0;
  let turn = -1, t0 = 0, who = 0, glove = null, swat = null, landed = false, struck = false, bits = [], puffs = [], flown = [];

  function size() {
    if (!art.clientWidth) return;
    w = art.clientWidth; h = art.clientHeight; dpr = Math.min(2, (window.devicePixelRatio || 1) * (art.getBoundingClientRect().width / w || 1));   // (Frixion can be scaled up)
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); place(); if (calm) draw(0);
  }
  // Where everything stands. The person is at 79% of the width, or further right where the hand would end too soon; the sky is centred.
  function geo() {
    const s = h / H, s0 = Math.max(s, (w + 50) / 2200), d = calm ? 0 : Math.sin(T * 0.12) * h / 216;
    return { s, s0, x: Math.max(w * (w / h > 2.6 ? 0.79 : 0.66), w + 26 - (WIDE - FEET[0]) * s) + d * 9 + mx * 11, y: FEET[1] * s + my * 3, sky: (w - 2200 * s0) / 2 + d * 2.5 + mx * 3, clouds: (w - 2200 * s0) / 2 + d * 5 + mx * 6 + (calm ? 0 : Math.sin(T * 0.05) * 10), top: (h - H * s0) / 2 };
  }
  // The hand comes up out of the mist when the banner first shows. After that everything only drifts. (The fingers go on
  // above the picture, so the mist hides its upper edge until the edge is at the top.)
  const rise = () => (calm ? 0 : 1 - ease((T - layers.t0 - 0.2) / 2.6));
  function place() {
    if (!layers || !w) return; const q = geo(), r = rise(), up = r * h * 0.8, mist = r > 0.002 ? `linear-gradient(to top, #000 ${(100 - 96 * Math.sqrt(r)).toFixed(1)}%, transparent ${(100 - 20 * r).toFixed(1)}%)` : 'none';
    if (layers.mist !== mist) { layers.mist = mist; layers.hand.style.webkitMaskImage = layers.hand.style.maskImage = mist; }
    const set = (el, x, y, width, a) => { el.style.width = `${width.toFixed(1)}px`; el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`; el.style.opacity = a; };
    set(layers.sky, q.sky, q.top, 2200 * q.s0, 1); set(layers.clouds, q.clouds, q.top + my, 2200 * q.s0, 1); set(layers.hand, q.x - FEET[0] * q.s, my * 3 + up, WIDE * q.s, 1);
  }
  async function load() {
    if (layers || coming) return; coming = true;
    try {
      const [sky, clouds, hand, one, two] = await Promise.all(['sky', 'clouds', 'hand', 'stand', 'fly'].map(pic));
      const add = im => { const l = document.createElement('span'), i = new Image(); l.className = 'fgb-l'; i.src = im.src; i.alt = ''; i.draggable = false; l.appendChild(i); stage.appendChild(l); return l; };
      layers = { sky: add(sky), clouds: add(clouds), hand: add(hand), t0: T }; stands = one; flies = two; btn.classList.add('fgb-on'); size(); await next(calm ? 0 : 2.1);
      if (calm) draw(0);
    } catch (e) { coming = false; }
  }
  // the next glove. (Its picture may still be on its way: until then the person just stands there.)
  async function next(wait = 0) {
    turn++; glove = SWING[turn % SWING.length]; who = turn % 3; t0 = T + wait; landed = struck = false; swat = null; const mine = glove;
    try { const p = await pic('glove-' + mine.id); if (glove === mine) { swat = p; t0 = Math.max(t0, T - 1); } } catch (e) { if (glove === mine) setTimeout(() => { if (glove === mine && !swat && btn.isConnected) next(0.2); }, 5000); }   // (it didn't load: the next glove in 5 seconds)
    pic('glove-' + SWING[(turn + 1) % SWING.length].id).catch(() => {});
  }
  function say(on) {
    tag.classList.toggle('on', !!on); if (!on || tagName.textContent === glove.name) return;
    tagName.textContent = glove.name; tagText.textContent = glove.kind === 'paid' ? 'In the Shop' : glove.kind === 'badge' ? 'Badge' : glove.cost ? `${glove.cost.toLocaleString('en-US')} slaps` : 'Free'; tagW = tag.offsetWidth;
  }

  // ---- one frame. Lengths below are in the pictures' pixels, u turns them into the canvas's ----
  const sprite = (im, n, row, px, x, y, len, a = 1, turned = 0) => { if (a <= 0) return; g.globalAlpha = a; g.setTransform(1, 0, 0, 1, x, y); if (turned) g.rotate(turned); g.drawImage(im, n * px, row * px, px, px, -len / 2, -len / 2, len, len); g.setTransform(1, 0, 0, 1, 0, 0); };
  function burst(x, y, kind, n, speed) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = speed * rnd(0.3, 1); bits.push({ x, y, vx: Math.cos(a) * v - speed * 0.25, vy: Math.sin(a) * v - 60, r: rnd(2, kind === 'dust' ? 8 : 5), c: COLORS[kind][i % 3], kind, t: 0, max: rnd(0.5, 1.1), a }); } }
  function drawBits(dt, u, X, Y) {
    bits = bits.filter(b => (b.t += dt) < b.max);
    for (const b of bits) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.2 * dt; b.vy = b.vy * (1 - 2.2 * dt) + (b.kind === 'ember' ? -70 : 150) * dt; const k = b.t / b.max, x = X + b.x * u, y = Y + b.y * u, r = b.r * u * (b.kind === 'dust' ? 0.6 + k * 1.1 : 1 - k * 0.6);
      g.globalAlpha = (1 - k) * 0.95; g.fillStyle = b.c;
      if (b.kind === 'snow') { g.strokeStyle = b.c; g.lineWidth = Math.max(1, r * 0.35); g.beginPath(); for (let i = 0; i < 3; i++) { const a = b.a + k * 2 + i * TAU / 6; g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); }
      else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    // where someone went into the clouds
    puffs = puffs.filter(p => (p.t += dt) < 1.5);
    for (const p of puffs) {
      if (p.glint) {   // (OVERKILL throws so far that only a glint is left)
        const k = Math.sin(clamp(p.t / 0.8) * Math.PI), r = 46 * k * u, x = X + p.x * u, y = Y + p.y * u, a = p.t * 1.4; g.globalAlpha = k; g.fillStyle = '#fffdf2'; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.12 : i % 4 ? r * 0.6 : r; g.lineTo(x + Math.cos(a + i * TAU / 8) * q, y + Math.sin(a + i * TAU / 8) * q); } g.closePath(); g.fill(); continue;
      }
      const k = ease(p.t / 0.9), a = 1 - soft((p.t - 0.5) / 1); for (const [i, q] of p.balls.entries()) { const r = q[2] * k * u * p.s, x = X + p.x * u + q[0] * k * u * p.s, y = Y + p.y * u + q[1] * k * u * p.s; g.globalAlpha = a * 0.95; const f = g.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r); f.addColorStop(0, '#ffffff'); f.addColorStop(0.7, i % 2 ? '#f3f0ec' : '#fbf6ee'); f.addColorStop(1, 'rgba(214,224,240,.25)'); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  function draw(dt) {
    if (!layers || !flies || !w) return;
    const q = geo(), u = q.s * dpr, X = q.x * dpr, Y = q.y * dpr, S = STUD, up = rise() * h * 0.8 * dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height);
    const man = (x, y, k) => sprite(stands, 0, who, MAN.px, X + x * u, Y + (y - 2.9 * S * k) * u, MAN.studs * S * k * u);
    const flying = (row, n, x, y, k) => sprite(flies, n, row, MAN.fly, X + x * u, Y + y * u, MAN.studs * S * k * u);
    const shadow = (x, k, a) => { g.globalAlpha = 0.26 * a; g.fillStyle = '#1b1a22'; g.beginPath(); g.ellipse(X + x * u, Y, 34 * k * u, 7.5 * k * u, 0, 0, TAU); g.fill(); g.globalAlpha = 1; };
    if (calm) {   // (the still version: right after the slap)
      if (!swat) return; shadow(0, 1, 0.5); bits = []; flying(who, 5, -170, -230, 0.7); sprite(swat, 6, 0, SWAT.px, X + 0.2 * S * u, Y - 3.5 * S * u, SWAT.studs * S * u); return;
    }
    const t = T - t0, [long, high, kind] = THROW[glove.id] || THROW.default, hitAt = WAIT + HIT, fly = t - hitAt - STOP, shy = glove.id === 'phantom';
    if (t < 0) { drawBits(dt, u, X, Y); return; }
    // the person: hops down, stands, is gone
    if (!struck) {
      const a = clamp(t / 0.42), y = -(1 - a * a) * 300; shadow(0, 0.6 + a * 0.4, a); const sq = t > 0.42 && t < 0.62 ? Math.sin((t - 0.42) / 0.2 * Math.PI) * 0.07 : 0;
      if (t > 0.42 && !landed) { landed = true; for (let i = 0; i < 9; i++) bits.push({ x: rnd(-22, 22), y: -2, vx: rnd(-90, 90), vy: rnd(-46, -8), r: rnd(3, 7), c: COLORS.dust[i % 3], kind: 'dust', t: 0, max: rnd(0.35, 0.7), a: 0 }); }
      man(0, y + up / u, 1 - sq + (t > 0.7 ? Math.sin(T * 1.9) * 0.004 : 0));
    } else flown = flown.filter(f => {   // away into the sky, smaller and smaller, and gone in a little cloud
      const s = T - f.t; if (s < 0) { flying(f.who, 0, -10 + rnd(-2, 2), -2.9 * S, 1); shadow(0, 1, 1); return true; }
      const p = Math.min(1, s / f.long), q = 1 - Math.pow(1 - p, 1.7), k = 1 / (1 + p * p * 8 + p * 1.6), x = f.to[0] * q, y = -2.9 * S + (f.to[1] + 2.9 * S) * q - f.high * 4 * p * (1 - p);
      if (Math.random() < dt * 34 * (1 - p * 0.6)) bits.push({ x: x + rnd(-12, 12) * k, y: y + rnd(-16, 16) * k, vx: rnd(-14, 14), vy: rnd(-12, 12) - (f.kind === 'ember' ? 0 : 30), r: rnd(2, 6) * (0.25 + k * 0.75), c: COLORS[f.kind][Math.random() * 3 | 0], kind: f.kind, t: 0, max: rnd(0.35, 0.8), a: rnd(0, TAU) });
      if (p >= 1) { puffs.push({ x, y, t: 0, s: 0.3, glint: f.kind === 'ember', balls: Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return [Math.cos(a) * rnd(24, 44), Math.sin(a) * rnd(10, 24), rnd(20, 34)]; }) }); return false; }
      flying(f.who, Math.floor(s * 1.7 % 1 * MAN.n), x, y, k); if (s < 0.25) shadow(x, 1 - s * 3, 1 - s * 4); return true;
    });
    // the glove: glides in, winds up, slaps, swings through, glides out again
    if (swat) {
      const inn = ease((t - 0.8) / 0.9), wind = soft((t - WAIT + 0.42) / 0.36), out = soft((fly - 0.75) / 0.8), bob = Math.sin(T * 2.1) * 5; let k, x, y;
      if (t < WAIT) { k = wind * 0.3; x = 176 + wind * 30 + (1 - inn) * 330; y = -146 - wind * 14 + bob * (1 - wind); }
      else if (t < hitAt) { const p = (t - WAIT) / HIT; k = 0.3 + p * p * 0.25; x = 206 - p * p * 158; y = -160 + p * 38; }
      else { const p = ease(fly / 0.3); k = 0.55 + p * 0.45 * (1 - out); x = 48 - p * 92 + out * 560; y = -122 - p * 16 - out * 30; }
      if (t > 0.8 && x < 520) {
        const a = shy ? (t < WAIT ? 0.16 + 0.05 * Math.sin(T * 3) : t < hitAt ? 0.16 + 0.84 * (t - WAIT) / HIT : 1 - out) : 1, n = Math.round(clamp(k) * (SWAT.n - 1));
        if (t > WAIT && fly < 0.16) { g.globalAlpha = 0.5 * (1 - clamp(fly / 0.16)); g.strokeStyle = shy ? '#d86a78' : '#fffaf0'; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.lineWidth = (7 - i * 1.4) * u; g.beginPath(); g.moveTo(X + (x + 26) * u, Y + (y - 58 + i * 34) * u); g.quadraticCurveTo(X + (x + 90) * u, Y + (y - 72 + i * 36) * u, X + (x + 150 - i * 18) * u, Y + (y - 60 + i * 30) * u); g.stroke(); } g.globalAlpha = 1; }
        sprite(swat, n, 0, SWAT.px, X + x * u, Y + y * u + up, SWAT.studs * S * u, a);
        if (kind === 'ember' && Math.random() < dt * 16) bits.push({ x: x + rnd(-40, 40), y: y + rnd(-50, 30), vx: rnd(-12, 12), vy: rnd(-50, -20), r: rnd(1.2, 2.8), c: COLORS.ember[Math.random() * 3 | 0], kind, t: 0, max: rnd(0.6, 1.2), a: 0 });
      }
      say(t > 1 && t < WAIT + 0.05); tag.style.transform = `translate(${Math.min(q.x + x * q.s, w - tagW / 2 - 10).toFixed(1)}px,${(q.y + (y - 128) * q.s).toFixed(1)}px) translate(-50%,-100%)`;
      if (t >= hitAt && !struck) { struck = true; flown.push({ t: T + STOP, who, long, high, kind, to: [Math.max(SKY[0], 60 - q.x / q.s) + rnd(-34, 34), SKY[1] + rnd(-26, 26)] }); burst(-6, -106, kind, kind === 'ember' ? 34 : 20, kind === 'ember' ? 420 : 300); if (glove.id === 'twin') setTimeout(() => burst(-24, -98, 'dust', 14, 260), 90); }
      if (fly > 2.4 && !flown.length) next(0.2);
    }
    drawBits(dt, u, X, Y);
  }

  // ---- running only while someone can see it ----
  function loop(ts) {
    frame = 0; if (!seen || document.hidden || !btn.isConnected) return;
    frame = requestAnimationFrame(loop);
    if (ts - last < 15) return; const dt = Math.min(0.05, (ts - last) / 1000); last = ts; T += dt;
    if (ts - tick > 500) {
      tick = ts; const now = clock(), left = Math.max(0, Math.ceil((startOf(slotAt(now) + 1) - now) / 1000)), text = `Next tournament in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (nowEl.textContent !== text) nowEl.textContent = text;
      const c = still(); if (c !== calm) { calm = c; mx = my = tx = ty = 0; bits = []; puffs = []; flown = []; say(false); t0 = T; landed = struck = false; size(); } load();
    }
    if (calm || !layers) return;
    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05; place(); draw(dt);
  }
  const wake = () => { if (seen && !document.hidden && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) { size(); wake(); } }).observe(btn);
  new ResizeObserver(size).observe(art);
  document.addEventListener('visibilitychange', wake);
  btn.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calm) return; const r = btn.getBoundingClientRect(); tx = clamp(1 - (e.clientX - r.left) / r.width * 2, -1, 1); ty = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1); });
  btn.addEventListener('pointerleave', () => { tx = ty = 0; });
}
