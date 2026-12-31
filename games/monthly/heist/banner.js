// Ten Vaults' picture on the Games page: a photo from the vault of the Central Reserve at night that comes slowly closer. A torch
// wanders over it, dust floats in its light, a beam goes up and down and the gold shines now and then. The page asks for this file
// when the banner is on screen (script.js, monthly games). It rests in Epilepsy mode, with reduced motion, in a hidden window and
// off screen.
const W = 1800, H = 620, AT = [0.6, 0.6];   // (that picture's size, and what stays in view)
const PATH = [[0.615, 0.5], [0.3, 0.66], [0.41, 0.42], [0.53, 0.5], [0.76, 0.52], [0.92, 0.5], [0.89, 0.84], [0.7, 0.42]], GOLD = [[0.233, 0.655], [0.345, 0.63], [0.392, 0.665], [0.9, 0.79], [0.955, 0.86]];
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const src = btn.dataset.art, still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches, R = Math.random, { sin, cos, PI, max, min } = Math, TAU = PI * 2;
  const cam = document.createElement('span'), c = document.createElement('canvas'), shade = document.createElement('span'); shade.className = 'mgb-shade';
  cam.style.cssText = 'position:absolute;inset:0;transform-origin:62% 58%'; cam.style.background = `url("${src}") ${AT[0] * 100}% ${AT[1] * 100}% / cover no-repeat`; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; cam.append(c); art.append(cam, shade);
  const dust = Array.from({ length: 70 }, () => ({ x: R(), y: R(), v: 0.004 + R() * 0.008, a: R() * 6.3, s: 0.7 + R() * 1.5 })), pic = new Image(), lit = document.createElement('canvas'); let ready = false; pic.onload = () => { ready = true; bright(); if (w) draw(0); }; pic.src = src;
  let w = 0, h = 0, px = 0, py = 0, pk = 1, on = false, id = 0, last = 0, t = 0, z = 1, leg = 0, k = 0, from = PATH[0], to = PATH[0]; const x = c.getContext('2d');
  function size() { const r = art.getBoundingClientRect(); z = min(devicePixelRatio || 1, 2); if (!r.width) return; w = art.clientWidth; h = art.clientHeight; c.width = Math.round(w * z); c.height = Math.round(h * z); pk = max(w / W, h / H); px = (w - W * pk) * AT[0]; py = (h - H * pk) * AT[1]; bright(); }
  // the same photo with the light on: the torch shows a round piece of it
  function bright() { if (!ready || !w) return; lit.width = c.width; lit.height = c.height; const q = lit.getContext('2d'); q.setTransform(z, 0, 0, z, 0, 0); q.drawImage(pic, px, py, W * pk, H * pk); q.globalCompositeOperation = 'lighter'; q.globalAlpha = 0.95; q.drawImage(pic, px, py, W * pk, H * pk); }
  function draw(dt) {
    t += dt; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.width, c.height); const at = (a, b) => [px + a * W * pk, py + b * H * pk];
    k += dt / 5.2; if (k >= 1.35) { k = 0; from = to; leg = (leg + 1) % PATH.length; to = PATH[leg]; } const m = min(1, k), e = m * m * (3 - 2 * m), fx = from[0] + (to[0] - from[0]) * e + sin(t * 0.9) * 0.006, fy = from[1] + (to[1] - from[1]) * e + sin(t * 1.3 + 1) * 0.012, [X, Y] = at(fx, fy), r = 0.29 * H * pk * (1 + 0.03 * sin(t * 0.7));
    x.setTransform(z, 0, 0, z, 0, 0); const g = x.createRadialGradient(X, Y, 0, X, Y, r * 1.35); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(0.74, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - r * 1.4, Y - r * 1.4, r * 2.8, r * 2.8);
    if (ready) { x.globalCompositeOperation = 'source-in'; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(lit, 0, 0); x.setTransform(z, 0, 0, z, 0, 0); } else x.clearRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter'; const warm = x.createRadialGradient(X, Y, 0, X, Y, r * 1.2); warm.addColorStop(0, 'rgba(255,226,160,.1)'); warm.addColorStop(1, 'rgba(255,226,160,0)'); x.fillStyle = warm; x.fillRect(X - r * 1.3, Y - r * 1.3, r * 2.6, r * 2.6);
    for (const p of dust) { p.y -= p.v * dt; p.x += sin(t * 0.3 + p.a) * 0.003 * dt; if (p.y < -0.02) { p.y = 1.02; p.x = R(); } const [a, b] = at(p.x, p.y), d = Math.hypot(a - X, b - Y) / r; if (d > 1.05) continue; x.fillStyle = `rgba(255,240,205,${(0.4 * (1.05 - d)).toFixed(3)})`; x.beginPath(); x.arc(a, b, p.s * pk * 1.3, 0, TAU); x.fill(); }
    // two beams across the floor, one of them goes up and down
    for (const [y0, amp, ph] of [[0.79, 0.055, 0], [0.9, 0, 1]]) { const b = y0 + amp * sin(t * 0.55 + ph), [x0, q0] = at(-0.02, b + 0.035), [x1, q1] = at(1.02, b - 0.01); for (const [wide, col] of [[7, 'rgba(230,50,40,.10)'], [3, 'rgba(240,70,55,.28)'], [1.2, 'rgba(255,170,150,.75)']]) { x.strokeStyle = col; x.lineWidth = wide * pk * 1.5; x.beginPath(); x.moveTo(x0, q0); x.lineTo(x1, q1); x.stroke(); } }
    GOLD.forEach(([a, b], i) => { const [gx, gy] = at(a, b), v = max(0, sin(t * 0.8 + i * 1.9)) ** 10 * (Math.hypot(gx - X, gy - Y) < r * 1.2 ? 1 : 0.45), s = 15 * pk * v; if (s < 0.6) return; x.fillStyle = `rgba(255,236,170,${(0.85 * v).toFixed(3)})`; x.beginPath(); for (let j = 0; j < 8; j++) { const q = j / 8 * TAU, l = j % 2 ? s * 0.12 : s; x.lineTo(gx + cos(q) * l, gy + sin(q) * l); } x.fill(); });
    x.globalCompositeOperation = 'source-over'; const f = 0.5 - 0.5 * cos(t * 0.085); cam.style.transform = `scale(${(1 + 0.045 * f).toFixed(5)})`;
  }
  function frame(now) { id = 0; if (!on || !btn.isConnected || document.hidden || still()) return; const dt = (now - last) / 1000; if (dt >= 0.028) { last = now; draw(min(dt, 0.1)); } id = requestAnimationFrame(frame); }
  const go = () => { if (!w) size(); if (on && !id && !document.hidden && w) { last = performance.now(); if (still()) draw(0); else id = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); if (w) draw(0); go(); }).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; go(); }).observe(btn); document.addEventListener('visibilitychange', go);
  new MutationObserver(go).observe(document.documentElement, { attributes: true, attributeFilter: ['data-epilepsy'] });
}
