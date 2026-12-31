// OG Frixion's picture on the Games page: pictures of the real old pages from 1.0 to today, one behind the other. Every few seconds the one in
// front sinks out of the picture and the next version comes forward. banner.webp is this very scene standing still, panes.webp holds the eight
// windows. The page asks for this file when the banner is on screen (script.js, monthly games). It rests in Epilepsy mode, with reduced
// motion, in a hidden window and off screen.
const W = 1800, H = 620, AT = [0.75, 0.5], N = 8, PW = 800, PH = 500, STAY = 3.4, MOVE = 1.7;   // (the picture's size, what stays in view, the windows, seconds)
const ease = k => k * k * (3 - 2 * k), clamp = v => Math.max(0, Math.min(1, v));
// where a window stands: d = 0 in front, higher numbers further back, below 0 on its way out
function place(d) {
  if (d < 0) { const k = -d; return { x: 760 - k * 90, y: 58 + k * 640, z: k * 60, r: 24 - k * 6, t: -k * 9, o: 1, b: 1 }; }
  const n = Math.min(d, 1); return { x: 760 + d * 214, y: 58 - d * 9, z: -d * 190, r: 24 + n * 8, t: 0, o: clamp((N - 1 - d) * 2), b: 1 - Math.min(0.42, d * 0.075) };
}
export function scene(src) {
  const stage = document.createElement('span'), floor = document.createElement('span'); stage.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;perspective:1700px;perspective-origin:52% 44%;background:linear-gradient(100deg,#121316 0 34%,#23252b 70%,#33363e)`;
  floor.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:120px;background:linear-gradient(#0000,#0b0c0e 85%)`; stage.append(floor);
  const panes = Array.from({ length: N }, (_, i) => { const p = document.createElement('span'); p.style.cssText = `position:absolute;left:0;top:0;width:${PW}px;height:${PH}px;border-radius:12px;background:url("${src}") ${-(i % 2) * PW}px ${-(i >> 1) * PH}px / ${PW * 2}px ${PH * 4}px no-repeat;box-shadow:0 30px 60px #000a,0 0 0 1px #ffffff14;transform-origin:50% 60%;will-change:transform,opacity`; stage.append(p); return p; });
  return { stage, set(t) { const s = Math.floor(t / (STAY + MOVE)), k = s + ease(clamp((t % (STAY + MOVE) - STAY) / MOVE)); panes.forEach((p, i) => { let d = ((i - k) % N + N) % N; if (d > N - 1) d -= N; const q = place(d); p.style.transform = `translate3d(${q.x.toFixed(1)}px,${(q.y + Math.sin(t * 0.7 + i * 1.3) * 3).toFixed(1)}px,${q.z.toFixed(1)}px) rotateY(${q.r.toFixed(2)}deg) rotateZ(${q.t.toFixed(2)}deg)`; p.style.opacity = q.o.toFixed(3); p.style.filter = q.b < 1 ? `brightness(${q.b.toFixed(3)})` : 'none'; p.style.zIndex = d < 0 ? N + 1 : N - Math.round(d); }); } };
}
export function start(btn) {
  const art = btn.querySelector('.fgb-art'); if (!art || art.childElementCount) return;
  const still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches, src = btn.dataset.art, panes = new URL('./panes.webp?v=2', import.meta.url).href;
  const cam = document.createElement('span'), shade = document.createElement('span'); shade.className = 'mgb-shade'; cam.style.cssText = `position:absolute;inset:0;background:url("${src}") ${AT[0] * 100}% ${AT[1] * 100}% / cover no-repeat`; art.append(cam, shade);
  let s = null, on = false, id = 0, last = 0, t = 0;
  function size() { const w = art.clientWidth, h = art.clientHeight; if (!s || !w) return; const k = Math.max(w / W, h / H); s.stage.style.transform = `translate(${((w - W * k) * AT[0]).toFixed(1)}px,${((h - H * k) * AT[1]).toFixed(1)}px) scale(${k.toFixed(4)})`; }
  function loop(now) { if (!on || still() || !btn.isConnected) { id = 0; return; } id = requestAnimationFrame(loop); if (now - last < 30) return; t += Math.min(0.06, (now - last) / 1000); last = now; s.set(t); }
  function go() { if (still()) { if (s) { t = 0; s.set(0); } return; } if (on && s && !id) { last = performance.now(); id = requestAnimationFrame(loop); } }
  const pic = new Image(); pic.onload = () => { s = scene(panes); s.set(0); size(); cam.append(s.stage); go(); }; if (!still()) pic.src = panes;
  new ResizeObserver(size).observe(art); new IntersectionObserver(l => { on = l[l.length - 1].isIntersecting && !document.hidden; go(); }).observe(btn);
  document.addEventListener('visibilitychange', () => { on = !document.hidden && btn.isConnected; go(); });
}
