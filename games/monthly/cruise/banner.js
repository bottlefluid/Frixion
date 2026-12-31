// The Jade Empress's picture on the Games page: a photo from the game that comes slowly closer, with the light of the dragon's fire,
// embers in the wind and the evening sun on the water. The page asks for this file when the banner is on screen (script.js, monthly
// games). It rests in Epilepsy mode, with reduced motion, in a hidden window and off screen.
const FIRE = [0.524, 0.47], W = 1800, H = 620, AT = [0.62, 0.45];   // (where the fire is in banner.webp, that picture's size, and what stays in view)
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const src = btn.dataset.art, still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = document.createElement('span'), glow = document.createElement('span'), c = document.createElement('canvas'), shade = document.createElement('span'); shade.className = 'mgb-shade';
  cam.style.cssText = 'position:absolute;inset:0;transform-origin:60% 45%'; cam.style.background = `url("${src}") 62% 45% / cover no-repeat`; glow.style.cssText = 'position:absolute;width:34%;aspect-ratio:1;translate:-50% -50%;opacity:.3;mix-blend-mode:screen;background:radial-gradient(closest-side, rgba(255,170,80,.75), rgba(255,130,50,.28) 45%, rgba(255,120,40,0))';
  c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; cam.append(glow); art.append(cam, c, shade);
  const embers = Array.from({ length: 46 }, (_, i) => ({ t: Math.random() * 6, s: 3.5 + Math.random() * 4, a: Math.random() * 6.3, v: 0.5 + Math.random(), r: 0.7 + 1.5 * (i / 46) ** 2 })), glints = Array.from({ length: 70 }, () => ({ x: Math.random() ** 1.7 * 0.42, y: 0.55 + Math.random() * 0.44, a: Math.random() * 6.3, v: 0.8 + Math.random() * 1.6 }));
  let w = 0, h = 0, fx = 0, fy = 0, px = 0, py = 0, pk = 1, on = false, id = 0, last = 0, t = 0; const x = c.getContext('2d');
  function size() { const r = art.getBoundingClientRect(), z = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; w = art.clientWidth; h = art.clientHeight; c.width = Math.round(w * z); c.height = Math.round(h * z); x.setTransform(z, 0, 0, z, 0, 0); const k = Math.max(w / W, h / H); fx = (w - W * k) * AT[0] + W * k * FIRE[0]; fy = (h - H * k) * AT[1] + H * k * FIRE[1]; px = (w - W * k) * AT[0]; py = (h - H * k) * AT[1]; pk = k; glow.style.left = fx + 'px'; glow.style.top = fy + 'px'; }
  function draw(dt) {
    t += dt; x.clearRect(0, 0, w, h); x.fillStyle = '#ffe2b0';
    for (const g of glints) { const a = Math.sin(t * g.v + g.a) ** 6; if (a < 0.05) continue; x.globalAlpha = a * 0.55; const X = px + g.x * W * pk, Y = py + g.y * H * pk, l = (2 + 7 * (g.y - 0.5)) * pk * 1.6; x.fillRect(X - l, Y, l * 2, Math.max(1, pk * 1.1)); }
    for (const e of embers) { e.t += dt; const f = e.t / e.s; if (f > 1) { e.t = 0; e.a = Math.random() * 6.3; continue; } const X = fx + (Math.cos(e.a) * 14 - f * 150 * e.v + Math.sin(t * 1.3 + e.a) * 9 * f) * pk * 1.4, Y = fy + (26 - f * f * 170 * e.v + Math.sin(e.a) * 12) * pk * 1.4; x.globalAlpha = Math.min(1, f * 6) * (1 - f); x.fillStyle = f < 0.4 ? '#ffd27a' : '#ff8a3c'; x.beginPath(); x.arc(X, Y, e.r * (1 - f * 0.5) * Math.max(1, pk * 1.2), 0, 6.3); x.fill(); }
    glow.style.opacity = (0.34 + 0.07 * Math.sin(t * 2.6) + 0.05 * Math.sin(t * 5.1 + 1)).toFixed(3); const z = 1 + 0.045 * (0.5 - 0.5 * Math.cos(t * 0.09)); cam.style.transform = `scale(${z.toFixed(5)}) translateX(${(-0.9 * (0.5 - 0.5 * Math.cos(t * 0.09))).toFixed(3)}%)`;
  }
  function frame(now) { id = 0; if (!on || !btn.isConnected || document.hidden || still()) return; const dt = (now - last) / 1000; if (dt >= 0.028) { last = now; draw(Math.min(dt, 0.1)); } id = requestAnimationFrame(frame); }
  const go = () => { if (!w) size(); if (on && !id && !document.hidden && w) { last = performance.now(); if (still()) draw(0); else id = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); if (w) draw(0); go(); }).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; go(); }).observe(btn); document.addEventListener('visibilitychange', go);
  new MutationObserver(go).observe(document.documentElement, { attributes: true, attributeFilter: ['data-epilepsy'] });
}
