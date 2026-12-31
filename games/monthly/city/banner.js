// Lost City's picture on the Games page: a photo from the game that comes slowly closer, with parrots crossing the evening sky,
// fireflies over the grass, a campfire and light on the canal. The page asks for this file when the banner is on screen (script.js,
// monthly games). It rests in Epilepsy mode, with reduced motion, in a hidden window and off screen.
const FIRE = [0.5056, 0.825], W = 1800, H = 620, AT = [0.6, 0.6];   // (where the campfire is in banner.webp, that picture's size, and what stays in view)
const WATER = [[0.085, 0.86, 0.22, 0.99], [0.12, 0.8, 0.215, 0.87], [0.375, 0.8, 0.43, 0.95], [0.4, 0.9, 0.49, 0.99]];
const COLORS = [['#d8442f', '#f2b733'], ['#2f6fd0', '#f2c13a'], ['#2f9a56', '#d8442f'], ['#e08a2a', '#2f6fd0']];
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const src = btn.dataset.art, still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches, R = Math.random;
  const cam = document.createElement('span'), glow = document.createElement('span'), c = document.createElement('canvas'), shade = document.createElement('span'); shade.className = 'mgb-shade';
  cam.style.cssText = 'position:absolute;inset:0;transform-origin:54% 52%'; cam.style.background = `url("${src}") ${AT[0] * 100}% ${AT[1] * 100}% / cover no-repeat`; glow.style.cssText = 'position:absolute;width:16%;aspect-ratio:1;translate:-50% -50%;opacity:.3;mix-blend-mode:screen;background:radial-gradient(closest-side, rgba(255,180,90,.8), rgba(255,140,50,.25) 45%, rgba(255,120,40,0))';
  c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; cam.append(glow, c); art.append(cam, shade);
  const glints = Array.from({ length: 64 }, (_, i) => { const q = WATER[i % WATER.length]; return { x: q[0] + R() * (q[2] - q[0]), y: q[1] + R() * (q[3] - q[1]), a: R() * 6.3, v: 0.7 + R() * 1.5 }; });
  const flies = Array.from({ length: 34 }, () => ({ x: 0.2 + R() * 0.72, y: 0.62 + R() * 0.32, a: R() * 6.3, v: 0.25 + R() * 0.4, d: 6 + R() * 16, r: 0.8 + R() * 0.9 })), sparks = Array.from({ length: 12 }, () => ({ t: R() * 3, s: 1.6 + R() * 1.8, a: R() * 6.3 }));
  const flock = side => { const y = 0.06 + R() * 0.2, k = 0.6 + R() * 0.7, n = 2 + Math.floor(R() * 3), col = COLORS[Math.floor(R() * COLORS.length)]; return { t: 0, side, y, k, v: (0.032 + R() * 0.014) * k, birds: Array.from({ length: n }, (_, i) => ({ x: -i * (0.018 + R() * 0.008), y: (i % 2 ? 1 : -1) * i * 0.012 + R() * 0.01, a: R() * 6.3, col })), wait: 1.5 + R() * 5 }; };
  let birds = [flock(1), flock(-1)]; birds[0].wait = 0; birds[0].t = 9; let w = 0, h = 0, px = 0, py = 0, pk = 1, on = false, id = 0, last = 0, t = 0; const x = c.getContext('2d');
  function size() { const r = art.getBoundingClientRect(), z = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; w = art.clientWidth; h = art.clientHeight; c.width = Math.round(w * z); c.height = Math.round(h * z); x.setTransform(z, 0, 0, z, 0, 0); pk = Math.max(w / W, h / H); px = (w - W * pk) * AT[0]; py = (h - H * pk) * AT[1]; glow.style.left = px + FIRE[0] * W * pk + 'px'; glow.style.top = py + FIRE[1] * H * pk + 'px'; }
  // one parrot: body, tail and two wings that beat
  function bird(X, Y, s, side, beat, col) {
    x.save(); x.translate(X, Y); x.scale(s * side, s); const up = Math.sin(beat); x.fillStyle = col[1]; x.beginPath(); x.moveTo(-4, 0); x.lineTo(-13, 1.6); x.lineTo(-12, -0.6); x.lineTo(-4, -1.4); x.fill();
    x.fillStyle = col[0]; x.beginPath(); x.ellipse(0, 0, 5.6, 1.9, -0.06, 0, 6.3); x.fill(); x.beginPath(); x.arc(5, -0.9, 1.9, 0, 6.3); x.fill(); x.fillStyle = '#2a2118'; x.beginPath(); x.moveTo(6.4, -1.4); x.lineTo(8.6, -0.3); x.lineTo(6.4, 0.2); x.fill();
    for (const z of [0.72, 1]) { x.fillStyle = z === 1 ? col[0] : col[1]; x.beginPath(); x.moveTo(2.4, -0.8); x.lineTo(-2.6, -0.8); x.lineTo(-5.4, -up * 11 * z - 1); x.lineTo(-0.6, -up * 9.4 * z - 1); x.fill(); } x.restore();
  }
  function draw(dt) {
    t += dt; x.clearRect(0, 0, w, h); const at = (a, b) => [px + a * W * pk, py + b * H * pk]; x.fillStyle = '#fff0c4';
    for (const g of glints) { const a = Math.sin(t * g.v + g.a) ** 6; if (a < 0.05) continue; const [X, Y] = at(g.x, g.y), l = (3 + 9 * (g.y - 0.75)) * pk * 1.5; x.globalAlpha = a * 0.6; x.fillRect(X - l, Y, l * 2, Math.max(1, pk * 1.2)); }
    for (const f of flies) { const [X, Y] = at(f.x, f.y), a = 0.5 + 0.5 * Math.sin(t * (0.9 + f.v) + f.a * 3), X1 = X + Math.sin(t * f.v + f.a) * f.d * pk * 1.6, Y1 = Y + Math.cos(t * f.v * 1.4 + f.a) * f.d * 0.6 * pk; if (a < 0.08) continue; const r = f.r * Math.max(1, pk * 1.3); x.globalAlpha = a * 0.16; x.fillStyle = '#e6f08a'; x.beginPath(); x.arc(X1, Y1, r * 3.6, 0, 6.3); x.fill(); x.globalAlpha = a * 0.95; x.fillStyle = '#fbffd2'; x.beginPath(); x.arc(X1, Y1, r, 0, 6.3); x.fill(); }
    const [fx, fy] = at(FIRE[0], FIRE[1]); for (const e of sparks) { e.t += dt; const f = e.t / e.s; if (f > 1) { e.t = 0; e.a = R() * 6.3; continue; } x.globalAlpha = Math.min(1, f * 6) * (1 - f); x.fillStyle = f < 0.4 ? '#ffd98a' : '#ff9440'; x.beginPath(); x.arc(fx + (Math.cos(e.a) * 5 + Math.sin(t * 1.6 + e.a) * 8 * f) * pk, fy - (6 + f * 62) * pk, Math.max(0.8, pk * 1.3) * (1 - f * 0.5), 0, 6.3); x.fill(); }
    x.globalAlpha = 1; birds = birds.map((b, i) => { if ((b.wait -= dt) > 0) return b; b.t += dt; const X0 = b.side > 0 ? -0.06 + b.t * b.v : 1.06 - b.t * b.v; if (X0 < -0.16 || X0 > 1.16) return flock(i ? -1 : 1); for (const q of b.birds) { const [X, Y] = at(X0 + q.x * b.side, b.y + q.y + Math.sin(t * 0.5 + b.y * 40) * 0.012); const g = Math.sin(t * 0.7 + q.a) > 0.75 ? 0.25 : 1; bird(X, Y, b.k * pk * 1.55, b.side, g < 1 ? 0.35 + Math.sin(t) * 0.1 : t * (8.5 - b.k * 2) + q.a, q.col); } return b; });
    glow.style.opacity = (0.36 + 0.07 * Math.sin(t * 2.9) + 0.05 * Math.sin(t * 5.3 + 1)).toFixed(3); const e = 0.5 - 0.5 * Math.cos(t * 0.085); cam.style.transform = `scale(${(1 + 0.05 * e).toFixed(5)}) translateX(${(0.8 * e).toFixed(3)}%)`;
  }
  function frame(now) { id = 0; if (!on || !btn.isConnected || document.hidden || still()) return; const dt = (now - last) / 1000; if (dt >= 0.028) { last = now; draw(Math.min(dt, 0.1)); } id = requestAnimationFrame(frame); }
  const go = () => { if (!w) size(); if (on && !id && !document.hidden && w) { last = performance.now(); if (still()) draw(0); else id = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); if (w) draw(0); go(); }).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; go(); }).observe(btn); document.addEventListener('visibilitychange', go);
  new MutationObserver(go).observe(document.documentElement, { attributes: true, attributeFilter: ['data-epilepsy'] });
}
