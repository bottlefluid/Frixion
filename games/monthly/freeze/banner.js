// The Long Freeze's picture on the Games page: a photo from the game that comes slowly closer, with snow in the wind and the fire's
// light on it. The page asks for this file when the banner is on screen (script.js, monthly games). It rests in Epilepsy mode, with
// reduced motion, in a hidden window and off screen.
const FIRE = [0.667, 0.72], W = 1800, H = 620;   // (where the fire burns in banner.webp, and that picture's size)
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const src = btn.dataset.art, still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = document.createElement('span'), glow = document.createElement('span'), c = document.createElement('canvas'), shade = document.createElement('span'); shade.className = 'mgb-shade';
  cam.style.cssText = 'position:absolute;inset:0;transform-origin:73% 60%'; cam.style.background = `url("${src}") 74% 58% / cover no-repeat`; glow.style.cssText = 'position:absolute;width:46%;aspect-ratio:1;translate:-50% -50%;opacity:.3;mix-blend-mode:screen;background:radial-gradient(closest-side, rgba(255,170,80,.75), rgba(255,130,50,.28) 45%, rgba(255,120,40,0))';
  c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; cam.append(glow); art.append(cam, c, shade);
  const flakes = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: Math.random(), d: 0.25 + 0.75 * (i / 90) ** 1.6, a: Math.random() * 6.3 }));
  let w = 0, h = 0, on = false, id = 0, last = 0, t = 0; const x = c.getContext('2d');
  function size() { const r = art.getBoundingClientRect(), z = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; w = art.clientWidth; h = art.clientHeight; c.width = Math.round(w * z); c.height = Math.round(h * z); x.setTransform(z, 0, 0, z, 0, 0); const k = Math.max(w / W, h / H); glow.style.left = (w - W * k) * 0.74 + W * k * FIRE[0] + 'px'; glow.style.top = (h - H * k) * 0.58 + H * k * FIRE[1] + 'px'; }
  function draw(dt) {
    t += dt; const gust = 0.055 + 0.04 * Math.sin(t * 0.31) + 0.02 * Math.sin(t * 0.83); x.clearRect(0, 0, w, h); x.fillStyle = '#fff';
    for (const f of flakes) { f.x -= dt * gust * f.d * Math.max(0.6, h / w * 3); f.y += dt * (0.05 + 0.11 * f.d); if (f.y > 1.03) { f.y = -0.03; f.x = Math.random() * 1.2; } if (f.x < -0.03) f.x += 1.06; const X = (f.x + Math.sin(t * 0.7 + f.a) * 0.006) * w, Y = f.y * h, r = 0.7 + f.d * 1.7; x.globalAlpha = 0.25 + f.d * 0.55; x.beginPath(); x.arc(X, Y, r, 0, 6.3); x.fill(); }
    glow.style.opacity = (0.3 + 0.05 * Math.sin(t * 2.1) + 0.035 * Math.sin(t * 3.7 + 1)).toFixed(3); const z = 1 + 0.045 * (0.5 - 0.5 * Math.cos(t * 0.09)); cam.style.transform = `scale(${z.toFixed(5)}) translateX(${(-0.9 * (0.5 - 0.5 * Math.cos(t * 0.09))).toFixed(3)}%)`;
  }
  function frame(now) { id = 0; if (!on || !btn.isConnected || document.hidden || still()) return; const dt = (now - last) / 1000; if (dt >= 0.028) { last = now; draw(Math.min(dt, 0.1)); } id = requestAnimationFrame(frame); }
  const go = () => { if (!w) size(); if (on && !id && !document.hidden && w) { last = performance.now(); if (still()) draw(0); else id = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); if (w) draw(0); go(); }).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting; go(); }).observe(btn); document.addEventListener('visibilitychange', go);
  new MutationObserver(go).observe(document.documentElement, { attributes: true, attributeFilter: ['data-epilepsy'] });
}
