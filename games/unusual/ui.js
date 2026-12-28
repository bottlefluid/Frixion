// Unusual Events: everything on the screen: health, bottlecaps, the bar with what can be used, the windows. The game
// (unusual.js) calls these; what a button does is in its UI object. Plain words, plain shapes.
import { LEVELS, LEVEL_NAMES } from '../ocrng/card.js';
import { FREE_ICON } from '../ocrng/freecam.js';
import { ITEMS, ITEM, SHOP, FLOORS, bonusOf, stop, signOf } from './rules.js';

const svg = (d, box = 40) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`, R = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`, O = (x, y, r, c, q = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${q}" fill="${c}"/>`, D = (d, c, s = 0, l = '') => `<path d="${d}" fill="${s ? 'none' : c}"${s ? ` stroke="${c}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"` : ''} ${l}/>`;
const CAP = svg(`${Array.from({ length: 14 }, (_, i) => O(20 + Math.cos(i / 14 * 6.283) * 15.5, 20 + Math.sin(i / 14 * 6.283) * 15.5, 3.4, '#b8362e')).join('')}${O(20, 20, 16, '#d8443a')}${O(20, 20, 10.5, '#fff3e0')}${D('M24.500 15.500a6.500 6.500 0 1 0 0 9', '#d8443a', 3.2)}`);
const PIC = {
  duck: O(19, 27, 13, '#f2c33c', 8.5) + O(25, 14, 7.5, '#f2c33c') + D('M31 13l7 2.500-7 3z', '#e8803a') + O(27, 12, 1.5, '#20242c') + D('M10 25c3 5 9 5 12 1', '#d9a528', 2), torch: R(5, 16, 18, 9, '#5b6472', 2) + D('M23 14l7-4v21l-7-4z', '#8d95a3') + D('M31 10l7-4v29l-7-4z', '#f6e39a') + R(11, 13.5, 5, 3, '#c8452f', 1),
  stopwatch: R(17, 3, 6, 5, '#5b6472', 1) + O(20, 22, 14, '#5b6472') + O(20, 22, 11, '#fbf5e8') + D('M20 22V14M20 22l5 3', '#c8452f', 2.4) + D('M31 9l3 3', '#5b6472', 3), umbrella: D('M4 20C5 9 13 5 20 5s15 4 16 15c-3-3-6-3-8 0-3-3-5-3-8 0-3-3-5-3-8 0-2-3-5-3-8 0z', '#5b8fd8') + D('M20 18v14c0 4 6 4 6 0', '#5a3c2a', 2.4),
  radio: D('M12 13L28 4', '#8d95a3', 2) + R(4, 13, 32, 21, '#c8793f', 3) + O(14, 23.5, 7, '#5a3c2a') + O(14, 23.5, 3, '#c8793f') + R(24, 18, 9, 4, '#fbf5e8', 1) + O(26, 28, 2, '#fbf5e8') + O(31, 28, 2, '#fbf5e8'), sneakers: D('M4 12l9 0 4 6 14 5c4 1 5 3 5 7H4z', '#e0574f') + R(3, 29, 34, 5, '#fbf5e8', 2) + D('M16 17l4-3M20 20l4-3', '#fbf5e8', 2),
  magnet: D('M9 6v14a11 11 0 0 0 22 0V6', '#d8443a', 8, 'style="stroke-linecap:butt"') + R(5, 4, 8, 7, '#c9ced6') + R(27, 4, 8, 7, '#c9ced6'), sweater: D('M13 6l-9 6 3 10 4-1v14h18V21l4 1 3-10-9-6c-3 4-11 4-14 0z', '#6fb36a') + R(11, 24, 18, 3, '#fbf5e8') + R(11, 30, 18, 2.4, '#fbf5e8'),
  sandwich: D('M4 27L20 8l16 19z', '#e8c48a') + D('M4 27h32l-2 3H6z', '#6fb36a') + R(5, 29.500, 30, 3, '#e0574f', 1) + R(4, 32, 32, 4, '#e8c48a', 1), cola: R(11, 6, 18, 30, '#c8452f', 3) + R(12, 4, 16, 3, '#c9ced6', 1) + R(12, 35, 16, 2, '#c9ced6', 1) + D('M11 24c6-6 12 3 18-4', '#fbf5e8', 4, 'style="stroke-linecap:butt"'),
  helmet: D('M6 26C6 13 13 7 20 7s14 6 14 19z', '#e8a13a') + R(3, 25, 34, 5, '#d18a25', 2) + R(17.5, 5, 5, 20, '#d18a25', 2), balloon: O(20, 15, 11, '#e0574f', 13) + D('M20 28l-3 4h6z', '#c8452f') + D('M20 32c3 2-3 4 0 7', '#8d95a3', 1.6), cocoa: R(7, 14, 21, 21, '#fbf5e8', 4) + D('M28 19c9-1 9 11 0 10', '#fbf5e8', 3.4) + O(17.5, 15, 9.5, '#7a4a2c', 3) + D('M13 9c2-2-2-3 0-6M21 9c2-2-2-3 0-6', '#c9ced6', 1.8),
  lucky: CAP.replace(/<\/?svg[^>]*>/g, '').replaceAll('#d8443a', '#4f9a4c').replaceAll('#b8362e', '#3d7a3b'), chance: D('M20 35C6 25 4 17 7 11c3-5 10-5 13 1 3-6 10-6 13-1 3 6 1 14-13 24z', '#e0574f') + D('M9 20h6l3-6 4 11 3-5h6', '#fbf5e8', 2.4), medkit: R(14, 5, 12, 6, '#8d95a3', 2) + R(4, 10, 32, 24, '#fbf5e8', 3) + R(17, 14, 6, 16, '#d8443a') + R(12, 19, 16, 6, '#d8443a'),
};
const MENU = [['shop', 'Shop', D('M8 14h24l-2 21H10z', '#f3e7cf') + D('M14 17V11a6 6 0 0 1 12 0v6', '#f3e7cf', 2.6)], ['items', 'Items', R(6, 13, 28, 21, '#f3e7cf', 3) + D('M14 12V9a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3', '#f3e7cf', 2.6) + R(17, 20, 6, 6, '#2a2f3a', 1)], ['settings', 'Settings', D('M7 12h26M7 20h26M7 28h26', '#f3e7cf', 2.8) + O(14, 12, 4, '#f3e7cf') + O(26, 20, 4, '#f3e7cf') + O(17, 28, 4, '#f3e7cf')], ['emotes', 'Emotes', O(20, 9, 5, '#f3e7cf') + D('M20 15v11M20 18l-9-5M20 18l9-5M20 26l-6 9M20 26l6 9', '#f3e7cf', 3)], ['freecam', 'Freecam', FREE_ICON, 24], ['leave', 'Leave', D('M17 7H8v26h9', '#f3e7cf', 2.8) + D('M16 20h17M27 13l7 7-7 7', '#f3e7cf', 2.8)]];
const BAR = ['torch', 'duck', 'sandwich', 'cola'], some = n => Math.floor(n).toLocaleString('en-US');
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createUi(g, UI) {
  const box = document.createElement('div'); box.className = 'ue-ui';
  box.innerHTML = `<nav class="ue-menu">${MENU.map(([id, name, d, size]) => `<button type="button" data-do="${id}" aria-label="${name}"${id === 'freecam' ? ` aria-pressed="false"${g.touch ? '' : ' title="Freecam (P)"'}` : ''}>${svg(d, size)}<span>${name}</span></button>`).join('')}</nav>
  <div class="ue-top"><div class="ue-hp" role="meter" aria-label="Health"><i></i><b></b></div><div class="ue-caps">${CAP}<b>0</b></div><div class="ue-have"></div></div>
  <div class="ue-mid"><b class="ue-title"></b><div class="ue-watch hidden"></div><div class="ue-next hidden"></div></div><div class="ue-paid"></div><div class="ue-dead hidden">You died</div><div class="ue-says" aria-live="polite"></div>
  <button type="button" class="ue-prompt hidden"><kbd>E</kbd><span></span></button><div class="ue-bar"></div><section class="ue-win hidden" role="dialog"><header><h2></h2><span class="ue-money">${CAP}<b>0</b></span><button type="button" class="ue-x" data-do="close" aria-label="Close">${svg(D('M11 11l18 18M29 11L11 29', '#f3e7cf', 3.4))}</button></header><div class="ue-body"></div></section>`; g.root.appendChild(box);
  const $ = s => box.querySelector(s), win = $('.ue-win'), body = $('.ue-body'), T = {}; let open = null, buying = '', shownCaps = null, loose = 0;
  const later = (k, f, ms) => { clearTimeout(T[k]); T[k] = setTimeout(f, ms); }, put = (el, v) => { if (el.textContent !== v) el.textContent = v; }, hide = (el, v) => el.classList.toggle('hidden', v);
  const pic = id => (UI.pic(id) ? `<img src="${UI.pic(id)}" alt="" draggable="false">` : svg(PIC[id]));   // (a drawing, should the pictures of the models be missing)
  const card = (it, right) => `<article class="ue-item"><div class="ue-pic">${pic(it.id)}</div><div class="ue-what"><b>${it.name}</b><p>${it.text}</p></div>${right}</article>`;
  function sell(it) {
    const s = g.save, have = UI.owns(it.id), n = s.bag[it.id] || 0, full = it.kind === 'use' ? n >= it.most : have; if (full) return card(it, `<span class="ue-own">${it.kind === 'use' ? 'Full' : 'Owned'}</span>`);
    return card(it, `<div class="ue-buy">${n ? `<small>You have ${n}</small>` : ''}<button type="button" data-buy="${it.id}"${s.caps < it.price || buying ? ' disabled' : ''}>${CAP}${some(it.price)}</button></div>`);
  }
  const slider = (k, name, a, b, step) => `<label class="ue-set"><span>${name}</span><input type="range" data-set="${k}" min="${a}" max="${b}" step="${step}" value="${g.settings[k]}"></label>`, flip = (k, name) => `<div class="ue-set"><span>${name}</span><button type="button" class="ue-switch" role="switch" aria-label="${name}" aria-checked="${!!g.settings[k]}" data-flip="${k}"><i></i></button></div>`;
  const PAGES = {
    shop: ['Shop', () => `<h3>Yours to keep</h3><div class="ue-list">${SHOP.filter(i => i.kind === 'keep').map(sell).join('')}</div><h3>Food and drinks</h3><div class="ue-list">${SHOP.filter(i => i.kind === 'use').map(sell).join('')}</div>`],
    stock: [() => (g.floor ? FLOORS[g.floor.id].name : 'Shop'), () => `<h3>Until you die or leave</h3><div class="ue-list">${UI.stock().map(sell).join('')}</div>`],
    items: ['Items', () => { const l = ITEMS.filter(i => (i.kind === 'use' ? g.save.bag[i.id] : UI.owns(i.id))), of = i => card(i, `<span class="ue-own">${i.kind === 'use' ? 'x' + g.save.bag[i.id] : i.kind === 'ride' ? 'Until you die' : ''}</span>`); return `${l.length ? `<div class="ue-list">${l.map(of).join('')}</div>` : '<p class="ue-hint">You have no items.</p>'}<dl class="ue-stats"><div><dt>Floors survived</dt><dd>${some(g.save.floors)}</dd></div><div><dt>Most in a row</dt><dd>${some(g.save.best)}</dd></div><div><dt>Bottlecaps earned</dt><dd>${some(g.save.total)}</dd></div></dl>`; }],
    settings: ['Settings', () => `${slider('sound', 'Sounds', 0, 1, 0.05)}${slider('music', 'Music', 0, 1, 0.05)}${slider('camera', 'Camera speed', 0.2, 3, 0.1)}<div class="ue-set"><span>Graphics</span><div class="ue-seg" role="radiogroup">${LEVELS.map(v => `<button type="button" role="radio" aria-checked="${g.settings.graphics === v}" data-gfx="${v}">${LEVEL_NAMES[v]}</button>`).join('')}</div></div>${flip('shake', 'Screen shake')}${flip('names', 'Names over players')}${g.touch ? '' : flip('shiftLock', 'Shift Lock')}`],
  };
  function draw() { if (!open || !g.save) return; const [name, make] = PAGES[open]; put($('.ue-win h2'), typeof name === 'function' ? name() : name); const y = body.scrollTop, h = make(); if (body.was !== h) { body.was = h; body.innerHTML = h; body.scrollTop = y; } win.dataset.page = open; }
  function bar() {
    const s = g.save; if (!s) return; const l = BAR.filter(id => (ITEM[id].kind === 'use' ? s.bag[id] > 0 : UI.owns(id))), h = l.map(id => `<button type="button" data-use="${id}" class="${id === 'torch' && g.torchOn !== false ? 'on' : ''}" aria-label="${ITEM[id].name}">${pic(id)}<kbd>${BAR.indexOf(id) + 1}</kbd>${ITEM[id].kind === 'use' ? `<b>${s.bag[id]}</b>` : ''}</button>`).join(''), el = $('.ue-bar'); if (el.was !== h) { el.was = h; el.innerHTML = h; }
    const t = s.temp.filter(id => id !== 'helmet' || g.armor > 0).map(id => `<span title="${ITEM[id].name}">${svg(PIC[id])}</span>`).join(''), e = $('.ue-have'); if (e.was !== t) { e.was = t; e.innerHTML = t; }
  }
  const ui = {
    get isOpen() { return open; },
    open(id) { if (!g.save || g.dead) return; const was = open; open = id; body.was = null; body.scrollTop = 0; hide(win, false); box.classList.add('is-open'); draw(); if (!was) UI.opened(); g.sfx.play('click'); }, close() { if (!open) return; open = null; hide(win, true); box.classList.remove('is-open'); if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur(); UI.closed(); }, toggle(id) { if (open === id) ui.close(); else ui.open(id); },
    show() { const s = g.save; if (!s) return; if (shownCaps !== s.caps) { const up = shownCaps !== null && s.caps > shownCaps; shownCaps = s.caps; for (const b of box.querySelectorAll('.ue-caps b, .ue-money b')) b.textContent = some(s.caps); if (up && !g.still) $('.ue-caps').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 320 }); } ui.health(); bar(); draw(); },
    health() { const m = UI.most(), v = Math.max(0, g.hp), k = v / m, el = $('.ue-hp i'); el.style.width = (k * 100).toFixed(1) + '%'; el.style.background = k > 0.5 ? '#57c25a' : k > 0.25 ? '#f0b83c' : '#e2483d'; put($('.ue-hp b'), String(Math.ceil(v))); $('.ue-hp').classList.toggle('low', k <= 0.25 && v > 0); },
    say(text, kind = '') { const p = document.createElement('p'); p.textContent = text; p.className = kind; const l = $('.ue-says'); l.append(p); while (l.children.length > 3) l.firstChild.remove(); setTimeout(() => { p.classList.add('gone'); setTimeout(() => p.remove(), 350); }, 3400); },
    title(name) { const t = $('.ue-title'); t.textContent = name; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); later('title', () => t.classList.remove('on'), 2300); loose = 0; },
    loose(n) { loose = n; },
    paid(name, caps, inside) { const p = $('.ue-paid'), k = bonusOf(g.save.streak); p.innerHTML = `<b>${name}</b><span>${CAP}+${some(caps)}</span>${inside ? '<small>You stayed in the elevator</small>' : k ? `<small>${g.save.streak} floors in a row: ${k}% more</small>` : ''}`; p.classList.add('on'); later('paid', () => p.classList.remove('on'), 3800); },
    fell() { hide($('.ue-dead'), false); $('.ue-paid').classList.remove('on'); $('.ue-title').classList.remove('on'); later('dead', () => hide($('.ue-dead'), true), 2400); },
    prompt(label, key = 'E') { const p = $('.ue-prompt'), use = g.root.querySelector('.ue-b-use'); if (label === p.is) return; p.is = label; hide(p, !label || g.touch); if (label) { put($('.ue-prompt span'), label); put($('.ue-prompt kbd'), key); } if (g.touch) { hide(use, !label); use.textContent = label || ''; } },
    // t: seconds since the doors opened (minus: until they do), or null in the lobby
    clock(t, secs) { const w = $('.ue-watch'), n = $('.ue-next'), a = t === null || !UI.owns('stopwatch'), b = t === null || !UI.owns('radio'); hide(w, a); hide(n, b); if (!a) put(w, t < 0 ? `Starts in ${mmss(Math.ceil(-t))}` : `Ends in ${mmss(Math.ceil(Math.max(0, secs - t)))}`); if (!b && g.stop) { const s = t < 0 ? g.stop : stop(g.stop.n + 1); put(n, `Next: ${FLOORS[s.id].name}`); } },
    slot(i) { if (box.querySelector(`.ue-bar [data-use="${BAR[i]}"]`)) UI.use(BAR[i]); },
    destroy() { for (const k in T) clearTimeout(T[k]); box.remove(); },
  };
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (!g.touch && !open) b.blur();
    if (b.classList.contains('ue-prompt')) UI.interact(); else if (d.do === 'close') ui.close(); else if (d.do === 'leave') UI.close(); else if (d.do === 'emotes') UI.ring(); else if (d.do === 'freecam') UI.freecam(); else if (d.do) ui.toggle(d.do); else if (d.use) UI.use(d.use);
    else if (d.buy && !buying) { buying = d.buy; draw(); try { await UI.buy(d.buy); } finally { buying = ''; draw(); } } else if (d.flip) { UI.setting(d.flip, !g.settings[d.flip]); b.setAttribute('aria-checked', String(g.settings[d.flip])); g.sfx.play('click'); } else if (d.gfx) { UI.setting('graphics', d.gfx); body.was = null; draw(); g.sfx.play('click'); }
  });
  box.addEventListener('input', e => { const k = e.target.dataset.set; if (k) UI.setting(k, +e.target.value); }); ui.show(); return ui;
}
