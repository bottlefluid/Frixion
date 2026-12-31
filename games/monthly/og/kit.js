// Small things every part of OG Frixion uses: icons, sounds, windows. K is filled by game.js.
export const K = { S: null, c: 0, api: null, root: null, still: false };
export const $ = (q, el) => (el || K.root).querySelector(q), $$ = (q, el) => [...(el || K.root).querySelectorAll(q)], { min, max, floor, round, abs, sin, cos, PI, hypot, random } = Math;
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => max(a, min(b, v)), pick = a => a[floor(random() * a.length)], num = n => Math.floor(n).toLocaleString('en-US');
export const mix = a => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, seeded = n => { let s = n >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }, clock = s => `${floor(s / 60)}:${String(floor(s % 60)).padStart(2, '0')}`;
const P = {
  check: 'M5 12.500l4.500 4.500L19 7',
  crown: 'M4 18V8l4 3.500L12 5l4 6.500L20 8v10z',
  shield: 'M12 3l7.500 3v5.500c0 5-3.500 8-7.500 9.500-4-1.500-7.500-4.500-7.500-9.500V6z',
  x: 'M6 6l12 12M18 6L6 18',
  gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C9 9 7.500 7.500 8 5.800 8.600 4 11.500 5 12 9zM12 9c3 0 4.500-1.500 4-3.200C15.400 4 12.500 5 12 9z',
  book: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 16.500h6',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  back: 'M14 6l-6 6 6 6',
};
export const line = (n, s = 20) => `<svg class="og-i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`, ic = line;
export const orb = (s = 16) => `<svg class="og-orb" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f0b232"/><circle cx="12" cy="12" r="10" fill="none" stroke="#a5700d" stroke-width="1.600"/><path d="M12 5.500l1.900 4.600 4.600 1.900-4.600 1.900L12 18.500l-1.900-4.600L5.500 12l4.600-1.900z" fill="#fff1c9"/></svg>`;
export const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M5 6h14v9.500h-8L7.500 19v-3.500H5z"/></svg>';
// ---------- sounds: short tones, made here ----------
let ac = null, out = null; const heard = {};
function tone(f, d, { type = 'sine', v = 0.12, to = f, at = 0, a = 0.004 } = {}) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.03); }
const FX = { click: () => tone(620, 0.05, { type: 'triangle', v: 0.06, to: 480 }), pop: () => tone(420, 0.09, { v: 0.1, to: 760 }), send: () => tone(520, 0.08, { v: 0.05, to: 700 }), ping: () => { tone(880, 0.16, { v: 0.09 }); tone(1174, 0.22, { v: 0.08, at: 0.09 }); }, good: () => { tone(660, 0.12, { v: 0.09 }); tone(880, 0.12, { v: 0.09, at: 0.08 }); tone(1320, 0.2, { v: 0.07, at: 0.16 }); }, bad: () => { tone(210, 0.16, { type: 'triangle', v: 0.14, to: 150 }); }, tick: () => tone(1250, 0.03, { type: 'square', v: 0.018 }), turn: () => tone(300, 0.07, { type: 'triangle', v: 0.09, to: 420 }), up: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { v: 0.08, at: i * 0.09 })), coin: () => { tone(988, 0.07, { type: 'square', v: 0.03 }); tone(1318, 0.18, { type: 'square', v: 0.03, at: 0.06 }); }, crack: () => { tone(1900, 0.06, { type: 'triangle', v: 0.07, to: 900 }); tone(2600, 0.1, { v: 0.04, to: 1200, at: 0.03 }); }, card: () => tone(900, 0.04, { type: 'triangle', v: 0.05, to: 500 }) };
export const sfx = (n, gap = 0.04) => { const now = performance.now() / 1000; if (!ac || !K.S || K.S.sound === false || now - (heard[n] || 0) < gap) return; heard[n] = now; FX[n](); }, audio = () => ({ ac, out, tone });
export function sound() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { ac = null; } }
export function quiet() { if (ac) { ac.close().catch(() => {}); ac = out = null; } }
// ---------- windows ----------
let open = null;
export const shown = () => open;
export function shut(now) { const w = open; if (!w) return; open = null; if (w.end) w.end(); w.box.classList.add('out'); const gone = () => w.box.remove(); if (now || K.still) gone(); else setTimeout(gone, 170); if (K.after) K.after(); }
// title, html: what stands in it. cls: a class of its own. Returns { box, body, foot }; end: called when it closes
export function win(title, html = '', { cls = '', foot = '', end = null, sub = '' } = {}) {
  shut(true); const box = el(`<div class="og-over ${cls}"><div class="og-win" role="dialog" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button type="button" class="og-x" data-og="shut" aria-label="Close">${ic('x', 20)}</button></header>${sub ? `<p class="og-sub">${esc(sub)}</p>` : ''}<div class="og-body2">${html}</div>${foot ? `<footer>${foot}</footer>` : ''}</div></div>`);
  $('.og-page').append(box); box.addEventListener('pointerdown', e => { if (e.target === box) box._down = 1; }); box.addEventListener('click', e => { if (e.target === box && box._down && !box.querySelector('.keep')) shut(); box._down = 0; }); const w = { box, body: box.querySelector('.og-body2'), foot: box.querySelector('footer'), end }; open = w; sfx('pop'); return w;
}
export const btn = (text, act, cls = '') => `<button type="button" class="og-b ${cls}" data-og="${act}">${text}</button>`;
let toasts = 0;
export function toast(text, kind = '') { const box = $('.og-toasts'); if (!box) return; const t = el(`<div class="og-toast ${kind}">${kind === 'good' ? line('check', 18) : ''}<span>${esc(text)}</span></div>`); while (box.children.length > 3) box.firstChild.remove(); box.append(t); toasts++; setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, 2600 + text.length * 28); }
// a loop that ends with its window
export function loop(w, f) { let last = performance.now(), t = 0; const go = n => { if (open !== w) return; const dt = min(0.05, (n - last) / 1000); last = n; t += dt; if (f(dt, t) !== false) requestAnimationFrame(go); }; requestAnimationFrame(go); }
export function burst(x, y, n = 26, colors = ['#5865f2', '#23a55a', '#f0b232', '#eb459e', '#fff']) { if (K.still) return; const r = K.root.getBoundingClientRect(); for (let i = 0; i < n; i++) { const e = el('<i class="og-bit"></i>'), a = random() * PI * 2, d = 60 + random() * 150; e.style.cssText = `left:${x - r.left}px;top:${y - r.top}px;background:${pick(colors)};width:${4 + random() * 6}px;height:${6 + random() * 8}px`; K.root.append(e); e.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${cos(a) * d}px,${sin(a) * d - 40}px) rotate(${random() * 400}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${cos(a) * d * 1.15}px,${sin(a) * d + 130}px) rotate(${random() * 700}deg)`, opacity: 0 }], { duration: 900 + random() * 700, easing: 'cubic-bezier(.2,.7,.5,1)' }).onfinish = () => e.remove(); } }
