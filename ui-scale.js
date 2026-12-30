// Bigger UI in big windows (v4.88). The page's size is set from the window (CSS zoom on <html>), so a 2560x1440 or 4K
// screen gets bigger text and buttons instead of tiny ones. Loaded first in <head>, so nothing jumps.
// Everything else can keep working in its own pixels: while the page is zoomed, pointer positions, getBoundingClientRect,
// innerWidth and so on are divided by the size, so they match the pixels that styles use. At 100% nothing is touched.
// In CSS, write vh/vw as calc(100vh / var(--ui-zoom, 1)). In JS, window.uiZoom is the size now (1 = normal): real pixels
// (screen.width, movementX) are the only numbers that need it.
// Ctrl + and Ctrl - change it by 10%, like Discord, and a small bubble says the new size.
(function () {
  'use strict';
  window.uiZoom = 1;
  const KEY = 'frixion_ui_size', BIG = KEY + '_big', root = document.documentElement;
  const native = k => { const d = Object.getOwnPropertyDescriptor(window, k); return d && d.get ? () => d.get.call(window) : () => window[k]; };
  const realW = native('innerWidth'), realH = native('innerHeight'), realMatch = window.matchMedia.bind(window);

  // The phone in the Main Hall shows this site in a frame of its own (games/hall/ui.js), always in the phone layout, also on
  // a computer. touch: is it a real phone around it? Only Frixion itself can be the page around (another site's is null here).
  const framed = (() => { try { const f = window.parent !== window && window.frameElement; return !!f && f.classList.contains('mh-frixion'); } catch (e) { return false; } })();
  window.frxPhone = framed ? { touch: realMatch('(hover: none) and (pointer: coarse)').matches } : null;

  // Phones and small touch screens keep their own layout, and so does the app's see-through overlay window.
  const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (realMatch('(hover: none) and (pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
  const off = phone || framed || new URLSearchParams(location.search).get('overlay') === '1';

  const MIN = 50, MAX = 200;       // (percent)
  const steps = n => Math.floor(n * 20 + 1e-6) / 20;
  // Auto grows with the window. (outerWidth doesn't change with the browser's own zoom: someone who zoomed out keeps the
  // smaller page they asked for)
  const auto = () => { const w = realW(); return Math.max(1, Math.min(2.75, steps(Math.min(w, window.outerWidth || w) / 1760), steps(realH() / 990))); };
  // A picked size counts for windows like the one it was picked in, big ones (fullscreen on a big screen) or normal ones: 100%
  // in a small window doesn't make fullscreen tiny. (Before 2026-12-29 there was one for both: 100% or less stays with the normal ones.)
  const big = () => auto() >= 1.2;
  const picked = () => { try { const own = big() && localStorage.getItem(BIG), n = Number(own || localStorage.getItem(KEY)); return n >= MIN && n <= MAX && !(big() && !own && n <= 100) ? n / 100 : 0; } catch (e) { return 0; } };
  // The biggest size this window has room for: it always leaves about 940x540 (the app's smallest window) to work with.
  const room = () => Math.max(1, Math.min(MAX / 100, Math.floor(Math.min(realW() / 940, realH() / 540) * 10 + 1e-6) / 10));
  function wanted() {
    if (off) return 1;
    if (realW() < 200 || realH() < 150) return window.uiZoom;       // (minimized)
    const p = picked();
    return p ? Math.min(p, room()) : auto();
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
    root.appendChild(d); const got = d.getBoundingClientRect().width; d.remove();
    rectsReal = Math.abs(got - 100 * uiZoom) < Math.abs(got - 100);
  }

  // ---------- (max-width: ...) rules count page pixels too ----------
  // (and in the Hall's phone, the rules for a touch screen count)
  const asPhone = q => (framed ? q.replace(/\(\s*(?:any-)?(?:hover|pointer)\s*:\s*(\w+)\s*\)/g, (m, v) => (v === 'none' || v === 'coarse' ? '(min-width: 0px)' : '(max-width: 0px)')) : q);
  if (framed) window.matchMedia = q => realMatch(asPhone(String(q)));
  const media = q => asPhone(String(q)).replace(/((?:min|max)-(?:width|height)\s*:\s*)([\d.]+)px/g, (m, a, n) => a + +(n * uiZoom).toFixed(3) + 'px');
  const mediaWas = new Map();
  function mediaRules(list) {
    for (const r of list) {
      if (r.media && r.cssRules) {
        const was = mediaWas.get(r) || r.media.mediaText;
        if (/(width|height)\s*:/.test(was) || (framed && /(hover|pointer)\s*:/.test(was))) { mediaWas.set(r, was); const now = media(was); if (r.media.mediaText !== now) r.media.mediaText = now; }
      }
      if (r.cssRules && r.cssRules.length) mediaRules(r.cssRules);
    }
  }
  function mediaAll() {
    if (uiZoom === 1 && !mediaWas.size && !framed) return;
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
  // When a window starts to fill the screen, outerWidth can still be the old one while `resize` runs (in the computer app about
  // every second time): the page stayed at 100%, tiny. So it looks again a few times.
  let again = [];
  const settle = () => { again.forEach(clearTimeout); again = [0, 40, 150, 500, 1500].map(ms => setTimeout(applyNow, ms)); };
  // (first in line for resize, so everyone else's resize code already sees the new size)
  window.addEventListener('resize', e => { apply(); if (e.isTrusted) settle(); }, true);
  window.addEventListener('focus', settle); document.addEventListener('visibilitychange', settle);
  settle();
  document.addEventListener('fullscreenchange', applyNow);
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === BIG) applyNow(); });
  document.addEventListener('load', e => { if (e.target.nodeName === 'LINK' && (uiZoom !== 1 || framed)) mediaAll(); }, true);

  // ---------- the 2D games ----------
  // Sizes a game's canvas to w x h page pixels, with as many real pixels behind it as the bigger UI shows, so it stays
  // sharp. The game keeps drawing in w x h.
  window.sharpCanvas = function (cv, w, h) {
    cv.width = w; cv.height = h;
    if (uiZoom <= 1) return;
    const cs = getComputedStyle(cv), cw = cs.width, ch = cs.height;
    cv.width = Math.round(w * uiZoom); cv.height = Math.round(h * uiZoom);
    if (cs.width !== cw) cv.style.width = cw;      // (a canvas with no size in the CSS would grow)
    if (cs.height !== ch) cv.style.height = ch;
    cv.getContext('2d').scale(cv.width / w, cv.height / h);
  };

  // ---------- Ctrl + and Ctrl - (10% at a time), Ctrl 0 (100%) ----------
  const percent = () => Math.round(uiZoom * 100), MOD = /^Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl';
  const save = v => { try { const k = big() ? BIG : KEY; if (v) localStorage.setItem(k, String(v)); else if (k === BIG && localStorage.getItem(KEY)) localStorage.setItem(k, 'auto'); else localStorage.removeItem(k); } catch (e) {} applyNow(); };
  // by: 1 bigger, -1 smaller, 0 back to 100%, 'auto' lets the window decide again
  function change(by) {
    const now = percent(), most = Math.round(room() * 100);
    let note = '';
    if (by === 'auto') save(0);
    else if (by === 0) save(auto() === 1 ? 0 : 100);     // (100% is what Auto picks in a normal window, so it can stay on Auto)
    else {
      const to = Math.max(MIN, Math.min(most, now + by * 10));
      if (to !== now) { save(to); if (window.eggCount) eggCount('resizer', 10, 8000); }   // (an easter egg, script.js)
      if (by > 0 && to === most) note = most === MAX ? "This is the biggest size." : "This is the biggest size that fits this window.";
      if (by < 0 && to === MIN) note = "This is the smallest size.";
    }
    bubble(note);
  }
  window.addEventListener('keydown', e => {
    if (off || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const by = e.key === '+' || e.key === '=' ? 1 : e.key === '-' || e.key === '_' ? -1 : e.key === '0' ? 0 : null;
    if (by === null) return;
    e.preventDefault();       // (not the browser's own zoom on top)
    change(by);
  }, true);

  // The bubble that says the size. It keeps one size itself, so its buttons don't move away from the mouse.
  let pop = null, popT = 0;
  const popSoon = ms => { clearTimeout(popT); popT = setTimeout(() => { if (pop && pop.matches(':hover')) popSoon(900); else if (pop) pop.classList.remove('on'); }, ms); };
  function bubble(note) {
    if (!document.body) return;
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ui-size-pop'; pop.setAttribute('role', 'status');
      pop.innerHTML = '<div class="usp-row"><button type="button" data-by="-1" aria-label="Smaller">&minus;</button><b></b><button type="button" data-by="1" aria-label="Bigger">+</button><button type="button" class="usp-auto" data-by="auto">Auto</button></div><span class="usp-note"></span>';
      pop.addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b) change(b.dataset.by === 'auto' ? 'auto' : Number(b.dataset.by)); });
      pop.addEventListener('mousedown', e => e.preventDefault());     // (what you're typing in keeps the cursor)
    }
    const full = document.fullscreenElement, home = full && !/^(VIDEO|CANVAS|IFRAME)$/.test(full.nodeName) ? full : document.body;
    if (pop.parentNode !== home) { home.appendChild(pop); pop.offsetWidth; }
    pop.style.zoom = auto() / uiZoom;
    pop.querySelector('b').textContent = percent() + '%';
    pop.querySelector('.usp-auto').classList.toggle('hidden', !picked());
    pop.querySelector('.usp-note').textContent = note;
    pop.classList.add('on');
    popSoon(note ? 2600 : 1800);
  }

  // ---------- Settings > Accessibility > UI size ----------
  function showRow() {
    const sel = document.getElementById('a11y-ui-size'), desc = document.getElementById('a11y-ui-size-desc');
    if (!sel || !desc) return;
    const p = Math.round(picked() * 100), now = percent() + '%';
    if (p && ![...sel.options].some(o => o.value === String(p))) {      // (a size that isn't in the list, like 145%)
      const o = new Option(p + '%', p), after = [...sel.options].find(x => Number(x.value) > p);
      sel.insertBefore(o, after || null);
    }
    sel.value = p ? String(p) : 'auto';
    desc.textContent = `Size of everything on this device. Auto makes it bigger in big windows. A size you pick is kept for ${big() ? 'big windows' : 'normal windows'} like this one. ${MOD} + and ${MOD} - change it by 10%, and ${MOD} 0 resets it to 100%. `
      + (p > percent() ? `This window only has room for ${now}.` : `Currently ${now}.`);
  }
  document.addEventListener('DOMContentLoaded', () => {
    mediaAll();
    const row = document.getElementById('a11y-ui-size-row'), sel = document.getElementById('a11y-ui-size');
    if (!row || !sel) return;
    row.classList.toggle('hidden', off);
    sel.addEventListener('change', () => save(sel.value === 'auto' ? 0 : sel.value));
    showRow();
  });
})();
