// Egg Roll's picture on the Games page: a photo from the game that comes slowly closer. Blossom drifts over the meadow, butterflies
// cross it, and now and then an egg rolls by with the chicks running after it. The page asks for this file when the banner is on
// screen (script.js, monthly games). It rests in Epilepsy mode, with reduced motion, in a hidden window and off screen.
const W = 1800, H = 620, AT = [0.62, 0.72];   // (that picture's size, and what stays in view)
const EGGS = [['#e2574c', '#f2c23a', '#fbf3e4'], ['#4b97c9', '#fbf3e4', '#f2c23a'], ['#6cae4f', '#fbf3e4', '#e88fb0'], ['#e88fb0', '#fbf3e4', '#8a6bc4']], WINGS = ['#f6f0e4', '#f2c23a', '#8fc3e8', '#ef9a5a'];
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const src = btn.dataset.art, still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches, R = Math.random, { sin, cos, PI, max, min, abs } = Math, TAU = PI * 2;
  const cam = document.createElement('span'), c = document.createElement('canvas'), shade = document.createElement('span'); shade.className = 'mgb-shade';
  cam.style.cssText = 'position:absolute;inset:0;transform-origin:58% 70%'; cam.style.background = `url("${src}") ${AT[0] * 100}% ${AT[1] * 100}% / cover no-repeat`; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; cam.append(c); art.append(cam, shade);
  const petals = Array.from({ length: 30 }, () => ({ x: R(), y: R(), v: 0.012 + R() * 0.02, f: 0.03 + R() * 0.035, a: R() * 6.3, s: 2.4 + R() * 3, c: R() < 0.6 ? '#f7c4d4' : '#fff1f4' }));
  const flies = Array.from({ length: 5 }, (_, i) => ({ x: R(), y: 0.42 + R() * 0.4, a: R() * 6.3, v: 0.018 + R() * 0.016, side: i % 2 ? 1 : -1, k: 0.8 + R() * 0.5, c: WINGS[i % WINGS.length] }));
  const roller = wait => ({ wait, x: 1.08, v: 0.075 + R() * 0.03, r: 24 + R() * 9, y: 0.93 + R() * 0.02, n: 2 + (R() * 3 | 0), c: EGGS[R() * EGGS.length | 0], tilt: (R() - 0.5) * 0.3 }); let egg = roller(2);
  let w = 0, h = 0, px = 0, py = 0, pk = 1, on = false, id = 0, last = 0, t = 0; const x = c.getContext('2d');
  function size() { const r = art.getBoundingClientRect(), z = min(devicePixelRatio || 1, 2); if (!r.width) return; w = art.clientWidth; h = art.clientHeight; c.width = Math.round(w * z); c.height = Math.round(h * z); x.setTransform(z, 0, 0, z, 0, 0); pk = max(w / W, h / H); px = (w - W * pk) * AT[0]; py = (h - H * pk) * AT[1]; }
  // an egg from the side: its bands go round with it
  function shell(X, Y, r, turn, col, tilt) {
    x.save(); x.translate(X, Y); x.fillStyle = 'rgba(20,34,8,.3)'; x.beginPath(); x.ellipse(r * 0.3, r * 0.94, r * 1.25, r * 0.2, 0, 0, TAU); x.fill(); x.rotate(tilt); x.beginPath(); x.ellipse(0, 0, r * 1.26, r, 0, 0, TAU); x.save(); x.clip(); x.fillStyle = col[2]; x.fillRect(-r * 1.4, -r, r * 2.8, r * 2);
    for (const [i, u] of [-0.78, -0.4, 0, 0.4, 0.78].entries()) { x.fillStyle = col[i % 2]; const q = r * Math.sqrt(max(0, 1 - u * u)); x.beginPath(); x.ellipse(u * r * 1.26, 0, r * 0.13 + q * 0.1, q * 1.05, 0, 0, TAU); x.fill(); for (let k = 0; k < 5; k++) { const a = turn + k * TAU / 5 + i, y = sin(a) * q; if (cos(a) < 0.05) continue; x.fillStyle = col[2]; x.beginPath(); x.ellipse(u * r * 1.26 + r * 0.02, y, r * 0.075, r * 0.1 * cos(a) + 0.5, 0, 0, TAU); x.fill(); } }
    const g = x.createRadialGradient(-r * 0.3, -r * 0.55, r * 0.1, 0, 0, r * 1.5); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,24,10,.5)'); x.fillStyle = g; x.fillRect(-r * 1.4, -r, r * 2.8, r * 2); x.restore(); x.restore();
  }
  // a chick that runs to the left
  function chick(X, Y, s, a) {
    const up = abs(sin(a)) * s * 0.7, sw = sin(a) * s * 0.6; x.fillStyle = 'rgba(20,34,8,.28)'; x.beginPath(); x.ellipse(X, Y + s * 1.25, s * 1.1, s * 0.2, 0, 0, TAU); x.fill(); x.save(); x.translate(X, Y - up); x.strokeStyle = '#d9822b'; x.lineWidth = max(1, s * 0.18); x.beginPath(); x.moveTo(-s * 0.2, s * 0.7); x.lineTo(-s * 0.2 - sw, s * 1.2); x.moveTo(s * 0.3, s * 0.7); x.lineTo(s * 0.3 + sw, s * 1.2); x.stroke();
    x.fillStyle = '#f4c531'; x.beginPath(); x.ellipse(s * 0.15, s * 0.15, s * 1.02, s * 0.82, 0.12, 0, TAU); x.fill(); x.beginPath(); x.moveTo(s * 0.9, -s * 0.1); x.lineTo(s * 1.5, -s * 0.5); x.lineTo(s * 1.1, s * 0.35); x.fill(); x.fillStyle = '#ffd84e'; x.beginPath(); x.arc(-s * 0.55, -s * 0.65, s * 0.66, 0, TAU); x.fill(); x.fillStyle = '#e0ab1f'; x.beginPath(); x.ellipse(s * 0.3, s * 0.1 - abs(sin(a * 2)) * s * 0.15, s * 0.5, s * 0.36, 0.3, 0, TAU); x.fill(); x.fillStyle = '#e8852c'; x.beginPath(); x.moveTo(-s * 1.12, -s * 0.78); x.lineTo(-s * 1.6, -s * 0.55); x.lineTo(-s * 1.1, -s * 0.42); x.fill(); x.fillStyle = '#2a2118'; x.beginPath(); x.arc(-s * 0.72, -s * 0.78, s * 0.11, 0, TAU); x.fill(); x.restore();
  }
  function draw(dt) {
    t += dt; x.clearRect(0, 0, w, h); const at = (a, b) => [px + a * W * pk, py + b * H * pk];
    for (const f of flies) { f.x += f.v * f.side * dt; if (f.x > 1.05) f.x = -0.05; if (f.x < -0.05) f.x = 1.05; const [X, Y] = at(f.x + sin(t * 0.9 + f.a) * 0.012, f.y + sin(t * 1.7 + f.a) * 0.03 + sin(t * 0.5 + f.a * 2) * 0.05), b = abs(sin(t * 9 + f.a)) * 0.85 + 0.15, s = 7 * f.k * pk * 1.5; x.save(); x.translate(X, Y); x.rotate(sin(t * 1.1 + f.a) * 0.3); x.fillStyle = f.c; for (const e of [-1, 1]) { x.beginPath(); x.ellipse(e * s * 0.5 * b, -s * 0.28, s * 0.55 * b, s * 0.5, e * 0.5, 0, TAU); x.fill(); x.beginPath(); x.ellipse(e * s * 0.36 * b, s * 0.3, s * 0.38 * b, s * 0.34, -e * 0.4, 0, TAU); x.fill(); } x.fillStyle = '#3a2f1c'; x.fillRect(-s * 0.07, -s * 0.5, s * 0.14, s); x.restore(); }
    if ((egg.wait -= dt) <= 0) { egg.x -= egg.v * dt; const r = egg.r * pk, d = (1.08 - egg.x) * W; for (let i = 0; i < egg.n; i++) { const [X, Y] = at(egg.x + 0.045 + i * 0.027 + sin(t * 1.3 + i * 2) * 0.004, egg.y + 0.018 + (i % 2) * 0.012); chick(X, Y, 9.5 * pk, t * 11 + i * 1.7); } const [X, Y] = at(egg.x, egg.y - abs(sin(d * 0.011)) * 0.012); shell(X, Y, r, -d / egg.r, egg.c, egg.tilt + sin(d * 0.011) * 0.06); if (egg.x < -0.28) egg = roller(5 + R() * 7); }
    for (const p of petals) { p.y += p.f * dt; p.x -= (p.v + sin(t * 0.6 + p.a) * 0.008) * dt; if (p.y > 1.03) { p.y = -0.03; p.x = R() * 1.1; } if (p.x < -0.03) p.x = 1.03; const [X, Y] = at(p.x, p.y); x.save(); x.translate(X, Y); x.rotate(t * 0.8 + p.a); x.globalAlpha = 0.9; x.fillStyle = p.c; x.beginPath(); x.ellipse(0, 0, p.s * pk * 1.5, p.s * pk * 0.9 * (0.25 + 0.75 * abs(sin(t * 1.4 + p.a))), 0, 0, TAU); x.fill(); x.restore(); }
    const e = 0.5 - 0.5 * cos(t * 0.085); cam.style.transform = `scale(${(1 + 0.045 * e).toFixed(5)})`;
  }
  function frame(now) { id = 0; if (!on || !btn.isConnected || document.hidden || still()) return; const dt = (now - last) / 1000; if (dt >= 0.028) { last = now; draw(min(dt, 0.1)); } id = requestAnimationFrame(frame); }
  const go = () => { if (!w) size(); if (on && !id && !document.hidden && w) { last = performance.now(); if (still()) draw(0); else id = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); if (w) draw(0); go(); }).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; go(); }).observe(btn); document.addEventListener('visibilitychange', go);
  new MutationObserver(go).observe(document.documentElement, { attributes: true, attributeFilter: ['data-epilepsy'] });
}
