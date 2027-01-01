// October's Seasonal Pass (Hollow Manor): the drawings of its page and the Night Items, loaded by season-view.js only once the
// server says that October's pass is on. The page has two looks: the evening, and from 7 PM to 6 AM the night. K.dark() says which
// one is drawn right now (LOOK.dark: what somebody chose with the switch, else the clock). The colours are in season-manor.css.
import { rnd, r1, pt, GOLD, LIT, STONE, GHOST, ECTO, LEAF, glow, moon, stars, streaks, fog, ghost, bat, pumpkin, tree, fence, gate, tomb, cat, raven, leaf, candle, lantern, WINDOWS, manor, hill } from './season-art-12.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), sec = v => Math.round(v * 100) / 100 + 's';
const dark = () => typeof nightNow === 'function' && nightNow();

// ============================================================
// THE HOUSE: a hill, the moon behind it, and a window that lights up with every level. The garden fills up on the way. After dark
// there are stars, fog and ghosts, and somebody stands at the windows. At the last level the door opens
// ============================================================
const X = 1106, Y = 290, K = .84, LAST = 105;
let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
// what comes at which level (h: after dark)
const PARTS = [
  [8, h => pumpkin(1060, 296, .3, h, 0) + pumpkin(1154, 296, .27, h, 2)],
  [16, () => fence(804, 1004, 326, 22) + fence(1216, 1606, 326, 22)],
  [25, h => tomb(1368, 314, .62, 0) + tomb(1408, 318, .7, 1) + tomb(1452, 316, .6, 2)],
  [34, h => gate(1110, 336, .52, .25, undefined, h ? ECTO[1] : LIT[0], 'mng')],
  [44, h => pumpkin(1012, 334, .5, h, 1) + pumpkin(988, 336, .36, h, 3) + pumpkin(1214, 335, .44, h, 0)],
  [54, h => lantern(1046, 320, .44, h) + lantern(1174, 320, .44, h)],
  [64, h => cat(1262, 306, .42, h)],
  [74, h => raven(1008, 112, .34, h) + raven(1196, 120, .3, h, {}) + raven(1322, 205, .32, h)],
  [84, h => pumpkin(1302, 332, .58, h, 2) + pumpkin(1338, 335, .4, h, 1) + pumpkin(884, 332, .46, h, 0)],
  [94, h => n(6, i => `<g transform="translate(${1086 + (i % 2) * 44} ${300 + i * 4.6})scale(.3)">${candle(0, 0, 1, 20 + (i % 3) * 7, h, 'mn-f')}</g>`)],
];
const tuft = (x0, x1, y, k, seed, c) => { const R = rnd(seed); R(); return `<path d="${n(k, () => { const x = x0 + R() * (x1 - x0), t = 4 + R() * 7; return `M${pt(x, y)}l${pt(-t * .3, -t)}M${pt(x + 2, y)}l${pt(t * .14, -t * 1.2)}M${pt(x + 4, y)}l${pt(t * .5, -t * .8)}`; })}" stroke="${c}" stroke-width="1.700"/>`; };
function house(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level), h = dark();
  if (now - seen > 600000) { opened = now; from0 = Math.max(0, lv - 14); } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the newest windows light up)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, grow = ago < 5, done = lv >= LAST, R = rnd(12);
  // the windows that are new light up one after another: a dark pane goes away, and a bit of light with it
  const first = Math.max(from0, lv - 24), fresh = grow ? WINDOWS.slice(first, lv).map(([k, x, y, w, t], i) => (k === 'd' && !t ? '' : `<circle class="mn-on" style="--a:${sec(.5 + i * (2.4 / Math.max(4, lv - first)))}" cx="${x}" cy="${r1(y - t / 2)}" r="${r1(Math.max(w, t) * .95)}" fill="${LIT[1]}"/>`)).join('') : '';
  const garden = PARTS.filter(([at]) => at <= lv).map(([at, f], i) => `<g${grow && at > from0 ? ` class="mn-n" style="--a:${sec(.3 + i * .12)}"` : ''}>${f(h)}</g>`).join('');
  const c = h ? { a: '#070b1c', b: '#18234c', d: '#3c4a7c', far: '#1a2347', mid: '#131a36', near: '#0d1226', turf: '#1b2547', path: '#39456e', bare: ['#0b0f21', '#151b36'] } : { a: '#2e2340', b: '#8a4557', d: '#f0a060', far: '#7b4358', mid: '#4f3046', near: '#2c1f2e', turf: '#4b3a36', path: '#8a6a58', bare: ['#2a1b26', '#4a3040'] };
  const woods = (x0, x1, y, seed, k, hi, col) => { const Q = rnd(seed); Q(); return n(k, i => tree(x0 + (x1 - x0) * (i + .5 + (Q() - .5) * .6) / k, y + Q() * 6, hi * (.7 + Q() * .5), seed + i, [col, col], { deep: 3 })); };
  const fallen = h ? '' : `<path d="${n(26, () => `M${pt(790 + R() * 800, 322 + R() * 16)}h.1`)}" stroke="${LEAF[0]}" stroke-width="4"/><path d="${n(20, () => `M${pt(790 + R() * 800, 324 + R() * 14)}h.1`)}" stroke="${LEAF[1]}" stroke-width="3.200"/>`;
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}${h ? ' is-night' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="mn-y" x2="0" y2="1"><stop stop-color="${c.a}"/><stop offset=".5" stop-color="${c.b}"/><stop offset=".96" stop-color="${c.d}"/></linearGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#mn-y)"/>${h ? `<g class="mn-s">${stars(7, 130, 1600, 210)}</g>` : ''}${moon('mn', 1236, 92, h ? 78 : 74, h ? ['#fbf6d8', '#e6deb0', '#c9c08e'] : ['#ffe9c0', '#f6cf98', '#dca873'], h ? .5 : .4)}
    <g class="mn-c">${streaks(1196, 62, 1.500, h ? '#2a3866' : '#a8596a', .75)}${streaks(860, 50, 1.700, h ? '#26335e' : '#a8596a', .6, true)}${streaks(1470, 120, 1.600, h ? '#2f3f70' : '#c87464', .7)}</g><g class="mn-c is-b">${streaks(1310, 118, 1.300, h ? '#33447a' : '#d98a66', .75, true)}${streaks(520, 110, 1.900, h ? '#2a3866' : '#b76668', .55)}${streaks(1020, 118, 1.400, h ? '#2c3b6b' : '#c87464', .5)}</g>
    ${[[930, 66, .5, 3], [966, 88, .36, 5], [1342, 46, .44, 4], [1386, 72, .32, 6]].map(([x, y, q, d], i) => (h || i % 2 ? `<g class="mn-b" style="--d:${d}s">${bat(x, y, h ? q * 1.500 : q, 0, h ? ['#0b0f21', '#232c52'] : ['#2a1b26', '#4a3040'], 'mn-w')}</g>` : '')).join('')}
    <path d="M0 262C150 236 280 244 420 252 600 232 760 220 900 240 1120 226 1330 226 1600 218V340H0z" fill="${c.far}"/><g opacity=".8">${woods(20, 800, 262, 5, 13, 74, c.far)}${woods(1380, 1600, 234, 9, 4, 84, c.far)}</g>
    ${hill(560, 1680, X - 300, X + 292, Y, 30, c.mid, 340)}<path d="M0 306C240 286 420 292 620 308L900 340H0z" fill="${c.mid}"/>
    ${tree(806, 300, 150, 4, c.bare, h ? { lean: 6 } : { leaf: LEAF, lean: 6 })}${tree(1432, 300, 170, 9, c.bare, h ? { lean: -7 } : { leaf: LEAF, lean: -7 })}
    ${done ? glow('mn', 'd', X, Y - 20, 120, LIT[0], .55) : ''}${manor('mn', X, Y, K, { lit: lv, h, vane: 'mn-v', flick: k => (lv > 6 ? `mn-l${k}` : '') })}<g transform="translate(${X} ${Y})scale(${K})">${fresh}</g>
    <path d="M${X - 22} 297H${X + 22}C${X + 26} 312 ${X + 40} 326 ${X + 62} 340H${X - 62}C${X - 40} 326 ${X - 26} 312 ${X - 22} 297z" fill="${c.path}"/><path d="M${X - 14} 306h12M${X + 4} 312h14M${X - 26} 320h16M${X + 2} 326h20M${X - 34} 333h18" stroke="${c.mid}" stroke-width="2" opacity=".6"/>${done ? `<path d="M${X - 20} 297H${X + 20}L${X + 54} 340H${X - 54}z" fill="${LIT[0]}" opacity="${h ? .3 : .34}"/>` : ''}
    ${tuft(800, X - 50, 322, 34, 3, c.turf)}${tuft(X + 60, 1600, 322, 46, 6, c.turf)}${garden}${fallen}
    ${h ? `<g class="mn-m">${fog(560, 1660, 330, 38, '#8fa6cf', .2, 4)}</g><g class="mn-m is-b">${fog(500, 1660, 338, 30, '#b9cbe6', .22, 9)}</g>${[[920, 214, .5, 0, 0], [1306, 176, .42, 1, 4], [1010, 96, .36, 2, 8]].slice(0, 1 + Math.floor(lv / 30)).map(([x, y, q, p, d]) => `<g class="mn-g" style="--d:-${d}s">${ghost(x, y, q, p, { o: .88 })}</g>`).join('')}<path class="mn-e" d="M842 312h.1M849 312h.1M1516 306h.1M1523 306h.1" stroke="#ffe27a" stroke-width="3.400"/>` : n(7, i => `<g class="mn-a" style="--d:-${sec(i * 2.3)};--x:${r1(820 + i * 116)}px"><g>${leaf(0, 0, .7 + (i % 3) * .2, i * 50, i)}</g></g>`)}</svg>`;
}

// ---------- the level: a window of the house ----------
const badge = `<svg class="mn-lv" viewBox="0 0 100 112" aria-hidden="true"><path d="M50 1C76 14 92 36 93 62V104H7V62C8 36 24 14 50 1z" fill="${GOLD[2]}"/><path d="M50 4C74 17 89 38 90 62V102H10V62C11 38 26 17 50 4z" fill="${GOLD[0]}"/><path class="mn-lg" d="M50 15C70 27 81 44 81 64V96H19V64C19 44 30 27 50 15z"/><path d="M50 15V33M50 15C42 24 36 33 34 42M50 15C58 24 64 33 66 42" stroke="${GOLD[0]}" stroke-width="2.600" fill="none"/><path d="M50 4C26 17 11 38 10 62V66C12 42 27 22 50 9 73 22 88 42 90 66V62C89 38 74 17 50 4z" fill="${GOLD[1]}"/><path d="M2 100H98V110H2z" fill="${STONE[1]}"/><path d="M2 106H98V110H2z" fill="${STONE[2]}"/></svg>`;
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${bat(52, 18, 1.450, 0, ['#1b1420', '#4a3a52'])}</svg>`;

// ============================================================
// NIGHT ITEMS: one item, by day and after dark, next to each other, and the switch that shows the whole page after dark
// ============================================================
const SUN = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1.500V4M12 20v2.500M1.500 12H4M20 12h2.500M4.600 4.600l1.800 1.800M17.600 17.600l1.800 1.800M4.600 19.400l1.800-1.800M17.600 6.400l1.800-1.800" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20.500 14.500A9 9 0 0 1 9.500 3.500a9 9 0 1 0 11 11z" fill="currentColor"/></svg>';
const list = s => { const out = [], add = (r, lv, row) => { if (r && r.t === 'item') out.push({ r, lv, row }); }; s.season.levels.forEach((l, lv) => { add(l.f, lv, 'Free'); add(l.p, lv, 'Seasonal Pass+'); }); add(s.season.end, LAST, 'Free'); return out; };
const where = x => (x.lv ? (x.r.id.endsWith('_keeper') ? 'After level 105' : `Level ${x.lv}`) : 'Instant') + `, ${x.row}`;
function pairHTML(s, K) {
  const L = list(s), own = K.own(), at = L.find(x => x.r.id === own.at) || L.find(x => x.lv >= s.xp.level) || L[0];
  const side = v => K.light(v, () => { const it = K.itemOf(at.r); return `<figure class="ni-c is-${v ? 'night' : 'day'} is-${K.esc(at.r.cat)}"><div class="ni-p">${K.big(at.r)}</div><figcaption>${v ? MOON : SUN}<span><b>${K.esc(it ? it.name : K.rewardName(at.r))}</b><i>${v ? 'After dark' : 'By day'}</i></span></figcaption></figure>`; });
  return { at, html: `<div class="ni-two">${side(false)}${side(true)}</div><p class="ni-w">${K.esc(K.kindOf(at.r.cat))}. ${where(at)}</p>` };
}
function nightHTML(s, K) {
  const h = K.dark(), { at } = pairHTML(s, K);
  return `<section class="sp-own ni" id="ni"><div class="sp-own-h"><div><h3>Night Items</h3><p>Every item of this pass has a second look. It changes by itself from 7 PM to 6 AM, on the clock of whoever sees it.</p></div>
    <label class="ni-s"><span>Show the pass at night</span><span class="toggle-switch"><input type="checkbox" data-ni="dark"${h ? ' checked' : ''}><span class="toggle-slider"></span></span></label></div>
    <div class="ni-d"></div>
    <div class="ni-l" role="group" aria-label="All items of this pass">${list(s).map(x => `<button type="button" class="ni-i is-${K.esc(x.r.cat)}${x.r.id === at.r.id ? ' is-on' : ''}" data-ni="${K.esc(x.r.id)}" aria-pressed="${x.r.id === at.r.id}" title="${K.esc(K.rewardName(x.r))}">${K.tileArt(x.r)}</button>`).join('')}</div></section>`;
}
let runs = [];
function wireNight(el, s, K) {
  const own = K.own(), strip = el.querySelector('.ni-l');
  const play = () => { runs.forEach(r => r && r.stop()); runs = [...el.querySelectorAll('.ni-p canvas[data-fx]')].map(cv => K.fx(cv)); };
  el.querySelector('.ni-d').innerHTML = pairHTML(s, K).html; play(); if (own.x) strip.scrollLeft = own.x;
  strip.addEventListener('scroll', () => { own.x = strip.scrollLeft; }, { passive: true });
  strip.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.shiftKey) { e.preventDefault(); strip.scrollLeft += e.deltaY; } }, { passive: false });
  el.addEventListener('click', e => {
    const b = e.target.closest('.ni-i'); if (!b) return;
    own.at = b.dataset.ni; strip.querySelectorAll('.ni-i').forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
    el.querySelector('.ni-d').innerHTML = pairHTML(K.F.state(), K).html; play();
  });
  el.addEventListener('change', e => {
    if (e.target.dataset.ni !== 'dark') return;
    own.night = e.target.checked; K.paint();
    const page = document.querySelector('.sp-page.sp-manor'); if (page) { page.classList.add('is-turn'); const sw = page.querySelector('[data-ni="dark"]'); if (sw) sw.focus({ preventScroll: true }); }
  });
}

export const LOOK = {
  scene: house, air: '', badge, ms, dark: own => (own.night === undefined ? null : own.night), extra: nightHTML, wire: wireNight, more: () => ({ text: 'Night Items', to: '.sp-own.ni' }),
};
