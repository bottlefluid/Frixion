// Bigger UI in big windows (v4.88). The page's size is set from the window (CSS zoom on <html>), so a 2560x1440 or 4K
// screen gets bigger text and buttons instead of tiny ones. Loaded first in <head>, so nothing jumps.
// Everything else can keep working in its own pixels: while the page is zoomed, pointer positions, getBoundingClientRect,
// innerWidth and so on are divided by the size, so they match the pixels that styles use. At 100% nothing is touched.
// In CSS, write vh/vw as calc(100vh / var(--ui-zoom, 1)). In JS, window.uiZoom is the size now (1 = normal): real pixels
// (screen.width, movementX) are the only numbers that need it.
(function () {
  'use strict';
  window.uiZoom = 1;
  const KEY = 'frixion_ui_size', root = document.documentElement;
  const native = k => { const d = Object.getOwnPropertyDescriptor(window, k); return d && d.get ? () => d.get.call(window) : () => window[k]; };
  const realW = native('innerWidth'), realH = native('innerHeight'), realMatch = window.matchMedia.bind(window);

  // Phones and small touch screens keep their own layout, and so does the app's see-through overlay window.
  const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (realMatch('(hover: none) and (pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
  const off = phone || new URLSearchParams(location.search).get('overlay') === '1';

  const picked = () => { try { const n = Number(localStorage.getItem(KEY)); return n >= 100 && n <= 200 ? n / 100 : 0; } catch (e) { return 0; } };
  const steps = n => Math.floor(n * 20 + 1e-6) / 20;
  // Auto grows with the window. A picked size never leaves less than about 1000x600 to work with.
  function wanted() {
    if (off) return 1;
    const w = realW(), h = realH(), p = picked();
    if (w < 200 || h < 150) return window.uiZoom;       // (minimized)
    if (p) return Math.max(1, Math.min(p, steps(Math.min(w / 1000, h / 600))));
    // (outerWidth doesn't change with the browser's own zoom: someone who zoomed out keeps the smaller page they asked for)
    return Math.max(1, Math.min(2.75, steps(Math.min(w, window.outerWidth || w) / 1760), steps(h / 990)));
  }

  // ---------- the same pixels for code and styles ----------
  let undo = null, rectsReal = null;
  function patch(obj, key, make) {
    const d = obj && Object.getOwnPropertyDescriptor(obj, key);
    if (!d || !d.configurable) return;
    Object.defineProperty(obj, key, d.get ? { ...d, get: make(d.get) } : { ...d, value: make(d.value) });
    undo.push(() => Object.defineProperty(obj, key, d));
  }
  const shrink = r => new DOMRect(r.x / uiZoom, r.y / uiZoom, r.width / uiZoom, r.height / uiZoom);
  function patchAll() {
    undo = [];
    // (an event made by our own code already carries page pixels)
    const point = get => function () { const v = get.call(this); return this.isTrusted === false ? v : v / uiZoom; };
    for (const C of [window.MouseEvent, window.PointerEvent, window.Touch]) for (const k of ['clientX', 'clientY', 'pageX', 'pageY', 'x', 'y']) if (C) patch(C.prototype, k, point);
    if (rectsReal) for (const C of [Element, Range]) {
      patch(C.prototype, 'getBoundingClientRect', f => function () { return shrink(f.call(this)); });
      patch(C.prototype, 'getClientRects', f => function () { const l = [...f.call(this)].map(shrink); l.item = i => l[i] || null; return l; });
    }
    const size = get => function () { return Math.floor(get.call(this) / uiZoom); }, part = get => function () { return get.call(this) / uiZoom; };
    patch(window, 'innerWidth', size); patch(window, 'innerHeight', size);
    patch(window, 'devicePixelRatio', get => function () { return get.call(this) * uiZoom; });
    if (window.VisualViewport) for (const k of ['width', 'height', 'offsetLeft', 'offsetTop', 'pageLeft', 'pageTop']) patch(VisualViewport.prototype, k, part);
    for (const k of ['elementFromPoint', 'elementsFromPoint']) patch(Document.prototype, k, f => function (x, y) { return f.call(this, x * uiZoom, y * uiZoom); });
    patch(window, 'matchMedia', f => function (q) { return f.call(window, media(q)); });
  }
  // Does this browser give rects in real pixels while the page is zoomed? (new Chromium and Firefox do, older ones don't)
  function probe() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:1px;visibility:hidden';
    root.appendChild(d); rectsReal = d.getBoundingClientRect().width > 100 * (1 + uiZoom) / 2; d.remove();
  }

  // ---------- (max-width: ...) rules count page pixels too ----------
  const media = q => String(q).replace(/((?:min|max)-(?:width|height)\s*:\s*)([\d.]+)px/g, (m, a, n) => a + +(n * uiZoom).toFixed(3) + 'px');
  const mediaWas = new Map();
  function mediaRules(list) {
    for (const r of list) {
      if (r.media && r.cssRules) {
        const was = mediaWas.get(r) || r.media.mediaText;
        if (/(width|height)\s*:/.test(was)) { mediaWas.set(r, was); const now = media(was); if (r.media.mediaText !== now) r.media.mediaText = now; }
      }
      if (r.cssRules && r.cssRules.length) mediaRules(r.cssRules);
    }
  }
  function mediaAll() {
    if (uiZoom === 1 && !mediaWas.size) return;
    for (const s of document.styleSheets) { try { mediaRules(s.cssRules); } catch (e) {} }   // (another site's sheet can't be read)
  }

  // ---------- setting it ----------
  function apply() {
    const z = wanted();
    if (z !== uiZoom) {
      window.uiZoom = z;
      if (z === 1) { root.style.removeProperty('zoom'); root.style.removeProperty('--ui-zoom'); if (undo) undo.forEach(f => f()); undo = null; }
      else {
        root.style.zoom = z; root.style.setProperty('--ui-zoom', z);
        if (rectsReal === null) probe();
        if (!undo) patchAll();
      }
      mediaAll();
      showRow();
      return true;
    }
    showRow();
    return false;
  }
  const applyNow = () => { if (apply()) window.dispatchEvent(new Event('resize')); };
  apply();
  // (first in line for resize, so everyone else's resize code already sees the new size)
  window.addEventListener('resize', apply, true);
  document.addEventListener('fullscreenchange', applyNow);
  window.addEventListener('storage', e => { if (e.key === KEY) applyNow(); });
  document.addEventListener('load', e => { if (e.target.nodeName === 'LINK' && uiZoom !== 1) mediaAll(); }, true);

  // ---------- the 2D games ----------
  // Sizes a game's canvas to w x h page pixels, with as many real pixels behind it as the bigger UI shows, so it stays
  // sharp. The game keeps drawing in w x h.
  window.sharpCanvas = function (cv, w, h) {
    cv.width = w; cv.height = h;
    if (uiZoom === 1) return;
    const cs = getComputedStyle(cv), cw = cs.width, ch = cs.height;
    cv.width = Math.round(w * uiZoom); cv.height = Math.round(h * uiZoom);
    if (cs.width !== cw) cv.style.width = cw;      // (a canvas with no size in the CSS would grow)
    if (cs.height !== ch) cv.style.height = ch;
    cv.getContext('2d').scale(cv.width / w, cv.height / h);
  };

  // ---------- Settings > Accessibility > UI size ----------
  function showRow() {
    const sel = document.getElementById('a11y-ui-size'), desc = document.getElementById('a11y-ui-size-desc');
    if (!sel || !desc) return;
    const p = picked(), now = Math.round(uiZoom * 100) + '%';
    sel.value = p ? String(Math.round(p * 100)) : 'auto';
    if (sel.selectedIndex < 0) sel.value = 'auto';
    desc.textContent = 'How big everything is on this device. Auto makes it bigger in big windows. ' + (p > uiZoom ? `This window only has room for ${now}.` : `It's ${now} right now.`);
  }
  document.addEventListener('DOMContentLoaded', () => {
    mediaAll();
    const row = document.getElementById('a11y-ui-size-row'), sel = document.getElementById('a11y-ui-size');
    if (!row || !sel) return;
    row.classList.toggle('hidden', off);
    sel.addEventListener('change', () => { try { if (sel.value === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, sel.value); } catch (e) {} applyNow(); });
    showRow();
  });
})();
