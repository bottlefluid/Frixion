// The Easter Event in the Shop's tab: the picture at the top, the egg hunt, painted eggs to open, the Easter games, the
// collection and the quests. season-view.js loads this file when the event is on (F.eventView) and hands over its tools (K);
// shop-holiday.js puts hero() and box() on the page and calls mounted() afterwards. The styles are in event-5.css.
import { rnd, r1, pt, egg, shell, DESIGNS, TULIP, GREEN, tulip, daisy, blossom, daffodil, grass, tuft, FUR, rabbit, hopper, bunnyFace, chick, WINGS, butterfly, cloud, fence, blossomTree, eggBalloon, basket, bow, carrot } from './season-art-5.js?v=1';

const sec = v => Math.round(v * 100) / 100 + 's', from = (x, y) => `transform-origin:${r1(x)}px ${r1(y)}px`;
const eggSvg = (kind, id, cls = '') => `<svg class="${cls}" viewBox="-33 -43 66 86" aria-hidden="true">${egg(id, 0, 0, 41, DESIGNS[kind])}</svg>`;
const blank = `<svg class="ee-blank" viewBox="-33 -43 66 86" aria-hidden="true"><path d="${shell(31, 41)}"/></svg>`;

// ---------- the picture: the basket weaves itself, then the eggs you have collected drop in ----------
const BX = 1190, BY = 322, BW = 178, BH = 128, ROWS = 7, COLS = 15;
const half = v => BW * (.76 + .24 * v);          // how wide the basket is at that height (0 the foot, 1 the rim)
function weave() {
  const c = ['#d9a25e', '#b37a3a', '#f0c88c', '#8c5a26'], h = BH / ROWS; let out = '';
  for (let r = 0; r < ROWS; r++) {
    const y = BY - (r + .5) * h, W = half((r + .5) / ROWS), w = 2 * W / COLS; let back = '', front = '', lit = '';
    for (let k = 0; k < COLS; k++) {
      const x = BX - W + (k + .5) * w, over = (r + k) % 2;
      if (over) { front += `M${pt(x - w * .56, y)}Q${pt(x, y - h * .34)} ${pt(x + w * .56, y)}`; lit += `M${pt(x - w * .3, y - h * .32)}Q${pt(x, y - h * .5)} ${pt(x + w * .26, y - h * .33)}`; }
      else back += `M${pt(x, y - h * .62)}V${r1(y + h * .62)}`;
    }
    out += `<g class="ee-r${r % 2 ? ' is-b' : ''}" style="--a:${sec(.3 + r * .34)}"><path d="M${pt(BX - W, y - h / 2)}H${r1(BX + W)}L${pt(BX + half(r / ROWS), y + h / 2)}H${r1(BX - half(r / ROWS))}z" fill="${c[3]}"/><path d="${back}" stroke="${c[1]}" stroke-width="${r1(w * .46)}" stroke-linecap="butt"/><path d="${front}" stroke="${c[0]}" stroke-width="${r1(h * .86)}"/><path d="${lit}" stroke="${c[2]}" stroke-width="2.4" opacity=".85"/></g>`;
  }
  return out;
}
function rim() {
  const y = BY - BH, n = 24; let a = '', b = '';
  for (let k = 0; k < n; k++) { const x = BX - BW - 5 + (k + .5) * (2 * BW + 10) / n, s = (BW + 5) / n; a += `M${pt(x - s, y + 6)}Q${pt(x - s * .2, y - 11)} ${pt(x + s * 1.1, y - 4)}`; b += `M${pt(x - s * .7, y + 1)}Q${pt(x - s * .1, y - 8)} ${pt(x + s * .7, y - 5)}`; }
  return `<g class="ee-p" style="--a:2.8s;${from(BX, y)}"><path d="M${pt(BX - BW - 5, y)}H${BX + BW + 5}" stroke="#8c5a26" stroke-width="17"/><path d="${a}" stroke="#d9a25e" stroke-width="8"/><path d="${b}" stroke="#f0c88c" stroke-width="2.4"/></g>`;
}
// where eggs lie in the basket, the back ones first
const PILE = [[-118, -16, 34, -16], [-62, -26, 38, 8], [2, -30, 40, -5], [66, -27, 38, 12], [120, -15, 33, 20], [-92, -2, 36, 12], [-30, -8, 40, -10], [36, -8, 39, 9], [96, -1, 35, -12]];
function pile(kinds) {
  return PILE.map(([x, y, h, t], i) => { const k = kinds[i]; return k === undefined ? '' : `<g class="ee-drop" style="--a:${sec(3.4 + i * .24)}">${egg('sve-p' + i, BX + x, BY - BH + y, h, DESIGNS[k], t)}</g>`; }).join('');
}
const handle = () => { const y = BY - BH, d = `M${pt(BX - BW + 14, y)}C${pt(BX - BW - 4, y - 190)} ${pt(BX + BW + 4, y - 190)} ${pt(BX + BW - 14, y)}`; let t = ''; for (let k = 1; k < 26; k++) { const u = k / 26, v = 1 - u, q = (a, b, c, e) => v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * e; t += `M${pt(q(BX - BW + 14, BX - BW - 4, BX + BW + 4, BX + BW - 14) - 6, q(y, y - 190, y - 190, y) + 5)}l12-10`; }
  return `<g><path class="ee-s" pathLength="1" style="--a:3.1s;--b:1.1s" d="${d}" stroke="#8c5a26" stroke-width="17"/><path class="ee-s" pathLength="1" style="--a:3.15s;--b:1.1s" d="${d}" stroke="#d9a25e" stroke-width="12"/><path class="ee-p" style="--a:4s;${from(BX, y - 80)}" d="${t}" stroke="#a8702f" stroke-width="2.4"/><g class="ee-p" style="--a:4.4s;${from(BX - BW + 8, y - 34)}">${bow(BX - BW + 9, y - 40, 1.05)}</g></g>`; };

let opened = -1e9, seen = -1e9, lastPile = '';
function scene(kinds, collected) {
  const now = performance.now(), R = rnd(77), sig = kinds.join();
  if (now - seen > 600000 || sig !== lastPile && now - opened > 12000) opened = now;
  seen = now; lastPile = sig;
  const ago = (now - opened) / 1000, hill = (y0, a, b, c, d, f) => `<path d="M0 ${y0}C300 ${a} 620 ${b} 860 ${c}S1330 ${d} 1600 ${c}V340H0z" fill="${f}"/>`;
  const tul = [[930, 334, 62, 0, -5], [958, 337, 48, 1, 6], [984, 334, 66, 5, -3], [1408, 335, 60, 3, 5], [1436, 332, 74, 1, -4], [1466, 336, 54, 0, 5], [1494, 333, 70, 5, -6], [1524, 336, 56, 2, 4], [1552, 333, 76, 3, -3], [1582, 336, 58, 1, 5]]
    .map(([x, y, h, c, l], i) => `<g class="ee-w" style="${from(x, y)};animation-delay:-${sec(i * 1.7 % 6)}">${tulip(x, y, h, TULIP[c], l, .55)}</g>`).join('');
  const rays = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const a = .12 + k * .34, b = a + .14, L = 900; return `M1010 236L${pt(1010 + Math.cos(a) * L, 236 - Math.sin(a) * L)}L${pt(1010 + Math.cos(b) * L, 236 - Math.sin(b) * L)}z`; }).join('');
  return `<svg class="sv-scene" style="--og:${sec(ago)}" viewBox="${document.body.classList.contains('is-mobile') ? '966 0 450 340' : '0 0 1600 340'}" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="sve-k" x2="0" y2="1"><stop stop-color="#5b78c4"/><stop offset=".34" stop-color="#e89ab0"/><stop offset=".62" stop-color="#ffcf9a"/><stop offset=".8" stop-color="#fff0c2"/></linearGradient><linearGradient id="sve-g" x2="0" y2="1"><stop stop-color="#8cc552"/><stop offset="1" stop-color="#3f8a35"/></linearGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#sve-k)"/><path d="${rays}" fill="#fff6d6" opacity=".2"/><g class="ee-sun"><circle cx="1010" cy="236" r="64" fill="#fff3c4" opacity=".55"/><circle cx="1010" cy="236" r="44" fill="#ffe27e"/></g>
    <g class="ee-c">${cloud(800, 70, .85, ['#fff4f0', '#f3c3c4'])}</g><g class="ee-c is-b">${cloud(1420, 52, .7, ['#fff4f0', '#eab6c4'])}</g><g class="ee-c is-c">${cloud(620, 112, .55, ['#fff4f0', '#f6cdbb'])}</g>
    <g class="ee-fly">${eggBalloon('sve-b0', 1490, 176, 118, DESIGNS[0])}</g><g class="ee-fly is-b">${eggBalloon('sve-b1', 868, 176, 84, DESIGNS[9])}</g><g class="ee-fly is-c">${eggBalloon('sve-b2', 722, 128, 54, DESIGNS[11])}</g>
    ${hill(262, 232, 258, 240, 214, '#b9d98a')}${hill(284, 262, 290, 262, 250, '#8fca62')}${blossomTree(1560, 284, 168, 21)}${blossomTree(806, 282, 120, 5)}${fence(1386, 1620, 294, 44, 11)}${fence(840, 1010, 292, 40, 10)}
    ${hill(304, 292, 304, 290, 294, 'url(#sve-g)')}
    <g class="ee-run">${hopper(0, 0, .5, FUR.white)}</g><g class="ee-run is-b">${hopper(0, 0, .42, FUR.brown)}</g>
    <ellipse cx="${BX}" cy="326" rx="190" ry="13" fill="#1f5a2c" opacity=".45"/>
    <g class="ee-peek" style="--a:6.2s">${bunnyFace(BX + 2, BY - BH - 58, 1.02, FUR.white, 'ee-ear')}</g>
    <path class="ee-in" style="--a:2.3s" d="M${pt(BX - half(1) + 4, BY - BH)}H${r1(BX + half(1) - 4)}V${BY - BH + 34}H${r1(BX - half(1) + 4)}z" fill="#5e3b17"/>${pile(kinds)}${weave()}${rim()}${handle()}
    <g class="ee-p" style="--a:5s;${from(BX, BY - 50)}"><path d="M${BX - 70} ${BY - 78}Q${BX} ${BY - 86} ${BX + 70} ${BY - 78}L${BX + 66} ${BY - 34}Q${BX} ${BY - 42} ${BX - 66} ${BY - 34}z" fill="#fff8e8" stroke="#c9a26a" stroke-width="2.5"/><text x="${BX}" y="${BY - 50}" text-anchor="middle" fill="#7a4a1c" font-size="29" font-weight="800" font-family="Inter, sans-serif">${collected} / 24</text></g>
    ${rabbit(1006, 330, .62, FUR.brown, false, 'ee-ear')}${rabbit(1392, 330, .56, FUR.grey, true, 'ee-ear')}${chick(1050, 334, .52)}${chick(1078, 337, .42, true)}
    <path d="M0 326C260 316 520 330 800 324S1240 330 1600 324V340H0z" fill="#3c832c"/><path d="${grass(-4, 1604, 342, 25, 6, R)}" stroke="#2c6522" stroke-width="3"/>${tul}<path d="${grass(560, 1604, 343, 18, 9, R)}" stroke="#58a63c" stroke-width="2.4"/>
    ${[[1026, 336, 9], [1118, 339, 10], [1262, 339, 9], [1358, 337, 11], [900, 336, 9], [860, 338, 8]].map(([x, y, r], i) => (i % 2 ? daisy(x, y - 5, r, i * 17) : blossom(x, y - 5, r, i * 23))).join('')}${daffodil(1376, 336, 44, 4)}${daffodil(1012, 338, 34, -6)}</svg><div class="ee-wings" aria-hidden="true">${[0, 2, 1, 3].map(c => `<i><svg viewBox="-22 -20 44 40"><g class="ee-flap">${butterfly(0, 0, 1, WINGS[c])}</g></svg></i>`).join('')}</div>`;
}
const huntOf = K => { const s = K.F.state(); return (s && s.box && s.box.hunt) || null; };
export function hero(K, ev, n, note) {
  KIT = K;
  const h = huntOf(K), have = h ? h.kinds.map((k, i) => (k ? i : -1)).filter(i => i >= 0) : [];
  return `<div class="ev-hero is-easter">${scene(have.slice(-PILE.length), have.length)}<div class="ev-main"><h2>${K.esc(ev.name)}</h2><p>${n} limited items, daily and weekly deals, an egg hunt every day and 8 Easter games.</p><div class="ev-label">Ends in</div>${K.digits(ev.endsAt)}${note}</div></div>`;
}

// ---------- the parts under it ----------
const NEST = `<svg class="ee-nest" viewBox="0 0 90 34" aria-hidden="true" fill="none" stroke-linecap="round"><path d="M4 8C8 34 82 34 86 8 70 15 20 15 4 8z" fill="#8c5a26"/><path d="M5 9C20 20 66 20 85 9M8 16C26 28 62 28 82 16M14 23C32 33 58 33 76 23" stroke="#c98f4c" stroke-width="3"/><path d="M2 6l14 8M88 5L74 14M10 20l20 4M80 20l-20 5M30 12l16 7M62 12l-15 6" stroke="#e8bd7e" stroke-width="2.2"/></svg>`;
const NESTB = `<svg class="ee-nest is-back" viewBox="0 0 90 34" aria-hidden="true"><ellipse cx="45" cy="9" rx="41" ry="8.500" fill="#5e3b17"/></svg>`;
function huntHTML(K, b) {
  const h = b.hunt, got = h.today.filter(t => t.found).length, F = K.F;
  return `<section class="ev-box is-easter ee-hunt"><div class="ee-head"><div><h3>Egg Hunt</h3><p>${got === h.today.length ? 'You found all of today\'s eggs.' : 'Five eggs are hidden in Frixion every day. Click one to collect it. All five give 1 more.'}</p></div><div class="ev-wait">New eggs in <b data-fx-until="${h.endsAt}">${F.left(h.endsAt - F.now())}</b></div></div>
    <div class="ee-spots">${h.today.map((t, i) => `<div class="ee-spot${t.found ? ' is-found' : ''}"><div class="ee-spot-pic">${NESTB}${t.found ? eggSvg(t.kind, 'eeh' + i) : '<b>?</b>'}${NEST}</div><span>${K.esc(t.found ? DESIGN_NAMES[t.kind] || 'Found' : t.hint)}</span></div>`).join('')}</div></section>`;
}
let DESIGN_NAMES = [];
function openHTML(K, b) {
  const F = K.F, n = b.have, kinds = b.hunt ? b.hunt.kinds.map((k, i) => (k ? i : -1)).filter(i => i >= 0) : [], pool = kinds.length ? kinds : [0, 1, 2, 3, 4, 6, 7, 9, 14];
  const spots = [[-52, -8, 25, -14], [-18, -14, 28, 6], [18, -14, 28, -6], [52, -8, 25, 14], [-35, 2, 27, 8], [0, -1, 29, -4], [35, 2, 27, -10]], show = Math.min(spots.length, n);
  const art = `<svg class="ev-pile" viewBox="0 0 280 190" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="140" cy="180" rx="112" ry="9" fill="#000" opacity=".25"/>${basket('eeb', 140, 178, 96, 74, spots.slice(0, show).map(([x, y, h, t], i) => egg('eeo' + i, x, y - 74, h, DESIGNS[pool[i % pool.length]], t)).join(''), undefined, .6)}</svg>`;
  const btns = n ? `<button type="button" class="sp-btn" data-sv="open" data-kind="egg" data-n="1">Open one</button>${n > 1 ? `<button type="button" class="sp-btn is-quiet" data-sv="open" data-kind="egg" data-n="${Math.min(10, n)}">Open ${Math.min(10, n)}</button>` : ''}` : '';
  return `<section class="ev-box is-easter"><div class="ev-box-l">${art}<div class="ev-have"><b>${n.toLocaleString()}</b> ${n === 1 ? 'painted egg' : 'painted eggs'} to open</div><div class="ev-btns">${btns}</div>${b.nextItem ? `<div class="ev-luck">Limited item guaranteed in ${b.nextItem === 1 ? 'the next one' : `the next ${b.nextItem}`}</div>` : '<div class="ev-luck">You have every item from them</div>'}</div>
    <div class="ev-box-r"><h3>Painted eggs</h3><p>${b.earning ? `Get them from the hunt, the games and the quests. Open them any time until ${K.lastDay(b.openUntil)}.` : `The event is over, but you can open what you have until ${K.lastDay(b.openUntil)}.`}</p>${K.onlyTiles(b.items, 'Only in painted eggs')}</div></section>`;
}

// ---------- the games' pictures ----------
const art = (bg, inner) => `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0H160V100H0z" fill="${bg}"/>${inner}</svg>`;
const ground = (y, c = '#6bb548', d = '#4c9b3d') => `<path d="M0 ${y}C40 ${y - 8} 110 ${y + 6} 160 ${y - 3}V100H0z" fill="${c}"/><path d="M0 ${y + 14}C50 ${y + 8} 100 ${y + 20} 160 ${y + 12}V100H0z" fill="${d}"/>`;
const pot = (x, y, s, c = ['#d2703f', '#a9502a', '#eb9a6c']) => `<g transform="translate(${x} ${y})scale(${s})"><path d="M-17-34L-22 0H22L17-34z" fill="${c[0]}"/><path d="M6-34L9 0H22L17-34z" fill="${c[1]}"/><path d="M-24 0H24V9Q0 14-24 9z" fill="${c[0]}"/><path d="M8 0H24V9Q18 11 9 12z" fill="${c[1]}"/><path d="M-19 3H2" stroke="${c[2]}" stroke-width="2.5"/><path d="M-19-14l4.8-6 4.8 6 4.8-6 4.8 6 4.8-6 4.8 6 4.8-6 4.3 6" stroke="#ffe9c4" stroke-width="2.2"/><path d="M-17.5-26.500H17.7M-20-8.500H20.4" stroke="#ffe9c4" stroke-width="1.6"/></g>`;
export const POT = pot;
const GAMES = {
  shoot: ['Bunny Shooter', 'Shoot bunnies for carrots, buy guns, shoot more bunnies.', () => art('#8fd0ee', `${cloud(36, 24, .4)}${cloud(128, 18, .3)}${ground(62)}<g transform="translate(76 82)scale(.6)">${rabbit(0, 0, 1, FUR.brown)}</g>${rabbit(24, 74, .3, FUR.white)}${hopper(136, 74, .34, FUR.grey, true)}<g stroke="#e23d3d" stroke-width="2.6"><circle cx="82" cy="50" r="20"/><path d="M82 21v15M82 64v15M53 50h15M96 50h15"/></g><circle cx="82" cy="50" r="2.200" fill="#e23d3d"/>`)],
  catch: ['Egg Catch', 'Catch falling eggs in the basket.', () => art('#a9ddf5', `${cloud(122, 22, .42)}${ground(74)}${egg('eg1', 38, 20, 13, DESIGNS[4], -14)}${egg('eg2', 112, 38, 13, DESIGNS[6], 18)}${egg('eg3', 78, 14, 11, DESIGNS[23], 6)}${basket('eg4', 78, 92, 34, 26, egg('eg5', -12, -30, 12, DESIGNS[0], -9) + egg('eg6', 11, -30, 12, DESIGNS[9], 9), undefined, .5)}`)],
  hop: ['Bunny Hop', 'Jump over what\'s in the way and collect carrots.', () => art('#ffd9a8', `<circle cx="132" cy="24" r="12" fill="#fff0b0"/>${ground(72)}${fence(78, 104, 82, 26, 7)}${hopper(80, 46, .5, FUR.brown, false, -8)}${carrot(128, 58, .55, 14)}${carrot(146, 66, .5, 14)}${tulip(18, 84, 24, TULIP[0], -3)}${tulip(30, 86, 20, TULIP[1], 3)}`)],
  roll: ['Egg Roll', 'Steer the egg down the hill, past the stones.', () => art('#7fc65a', `<path d="M62 0C52 34 104 52 92 100H34C52 62 18 34 34 0z" fill="#d9bd86"/><path d="M62 0C52 34 104 52 92 100H84C94 58 44 38 55 0z" fill="#c2a269"/>${egg('eg7', 62, 52, 17, DESIGNS[19], 34)}<path d="M96 24c4-9 18-9 22 0 2 6-3 9-11 9s-13-3-11-9z" fill="#9aa3b0"/><path d="M99 22c3-5 8-6 11-5" stroke="#c9d0da" stroke-width="2.500"/>${daisy(18, 28, 7)}${daisy(128, 74, 8)}${blossom(142, 40, 6)}${blossom(14, 78, 6)}`)],
  garden: ['Carrot Garden', 'Pull the carrots before they\'re gone. Leave the moles.', () => art('#9fdaf2', `${ground(44, '#7a5232', '#64401f')}${[[34, 66], [82, 60], [128, 68]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 6}" rx="21" ry="7" fill="#4a2e16"/>`).join('')}<g transform="translate(34 66)scale(.9)"><path d="M0-4C-8-18-18-22-20-30-8-28-2-18 0-6-4-22-3-32 2-38 7-30 5-18 1-5 6-18 14-24 22-24 18-14 9-8 0-4z" fill="#58a63c"/></g>${carrot(82, 40, .72, 8)}<g transform="translate(128 70)"><path d="M-14 0C-15-20-8-27 0-27S15-20 14 0z" fill="#6b5a62"/><path d="M2-27C9-26 15-18 14 0H7C9-12 8-22 2-27z" fill="#52434b"/><ellipse cy="-12" rx="6" ry="4.500" fill="#f3a6a8"/><circle cx="-6" cy="-19" r="1.800" fill="#1d1418"/><circle cx="6" cy="-19" r="1.800" fill="#1d1418"/></g>`)],
  paint: ['Paint the Egg', 'Paint your egg like the one on the left.', () => art('#f6d6e4', `<path d="M0 78H160V100H0z" fill="#c98a4b"/><path d="M0 78H160V83H0z" fill="#e0ab70"/>${egg('eg8', 46, 46, 32, DESIGNS[0], 0)}${egg('eg9', 108, 46, 32, ['#fffaf0', DESIGNS[0][1].slice(0, 2)], 0)}<g transform="translate(134 40)rotate(28)"><path d="M0 0C-5-6-6-11-5-15H5C6-11 5-6 0 0z" fill="#8fce5a"/><path d="M-5-15H5L4-23H-4z" fill="#c3cddb"/><path d="M-4-23L-2-56Q0-60 2-56L4-23z" fill="#c98a4b"/></g>`)],
  pairs: ['Egg Pairs', 'Find two eggs that look the same.', () => art('#cfe8c0', [[28, 28, -1], [80, 28, 14], [132, 28, -1], [28, 72, 14], [80, 72, -1], [132, 72, 20]].map(([x, y, k], i) => `<rect x="${x - 21}" y="${y - 19}" width="42" height="38" rx="6" fill="${k < 0 ? '#3f8f5a' : '#fffaf0'}" stroke="${k < 0 ? '#2f7146' : '#d8cdb4'}" stroke-width="2"/>${k < 0 ? daisy(x, y, 11) : egg('egp' + i, x, y, 15, DESIGNS[k])}`).join(''))],
  pots: ['Which Pot', 'Watch the pots and pick the one with the egg.', () => art('#f7e2b8', `<path d="M0 76H160V100H0z" fill="#b9783f"/><path d="M0 76H160V81H0z" fill="#d79a5e"/>${pot(32, 74, 1)}${egg('egq', 80, 66, 14, DESIGNS[2])}<g transform="translate(0 -26)">${pot(84, 70, 1)}</g>${pot(132, 74, 1)}`)],
};
export const gameName = id => (GAMES[id] ? GAMES[id][0] : '');
const goal = (id, r) => { const n = r.tiers[0][0]; return id === 'shoot' ? `Hit ${n} bunnies` : id === 'paint' ? `Paint ${n} eggs` : id === 'pairs' ? `Find all ${n} pairs` : id === 'pots' ? `Be right ${n} times` : `Score ${n}`; };
function gamesHTML(K, b) {
  return `<section class="ev-box is-easter ee-games"><div class="ee-head"><div><h3>Easter games</h3><p>Reach a game's goal once a day for a painted egg. You can play as often as you like.</p></div><div class="ev-wait">${b.rounds.filter(r => r.got >= r.max).length} of ${b.rounds.length} today</div></div>
    <div class="ee-cards">${['shoot', ...b.rounds.map(r => r.id).filter(id => id !== 'shoot')].map(id => { const r = b.rounds.find(x => x.id === id), g = GAMES[id]; if (!r || !g) return ''; const done = r.got >= r.max; return `<button type="button" class="ee-card${id === 'shoot' ? ' is-big' : ''}${done ? ' is-done' : ''}" data-ee="play" data-id="${id}"><span class="ee-card-art">${g[2]()}</span><span class="ee-card-t"><b>${g[0]}</b><i>${g[1]}</i><span class="ee-goal">${done ? `${K.CHECK} Done today` : goal(id, r)}</span></span></button>`; }).join('')}</div></section>`;
}
function shelfHTML(K, b) {
  const h = b.hunt, n = h.kinds.filter(Boolean).length, t = K.itemOf(h.title);
  return `<section class="ev-box is-easter ee-shelf"><div class="ee-head"><div><h3>Your collection</h3><p>${n === h.kinds.length ? 'You have all 24 painted eggs.' : 'Every hidden egg is one of 24. Find them all for the title.'}</p></div><div class="ee-title${h.title.owned ? ' is-owned' : ''}">${t ? K.tileArt({ t: 'item', ...h.title }) : ''}<span>${n} of ${h.kinds.length}</span></div></div>
    <div class="ee-kinds">${h.kinds.map((k, i) => `<div class="ee-kind${k ? ' is-in' : ''}">${k ? eggSvg(i, 'eek' + i) : blank}<span>${k ? K.esc(k) : ''}</span></div>`).join('')}</div></section>`;
}
export function box(K, s) {
  const b = s.box, F = K.F, w = b.welcome; let out = '';
  if (b.hunt) DESIGN_NAMES = b.hunt.kinds;
  if (b.earning && w && !w.taken) out += `<section class="ev-box is-easter is-small ee-welcome"><div class="ev-box-l">${boxArt()}</div><div class="ev-box-r"><h3>Happy Easter</h3><p>${w.orbs.toLocaleString()} Orbs and ${K.plural(w.gives, 'painted egg', 'painted eggs')}${w.item ? ', and a badge only for people who are here on Easter Sunday' : ''}.</p><button type="button" class="sp-btn" data-sv="welcome">Open it</button></div></section>`;
  if (b.earning && b.hunt) out += huntHTML(K, b);
  out += openHTML(K, b);
  if (b.earning && b.rounds) out += gamesHTML(K, b);
  if (b.hunt) out += shelfHTML(K, b);
  if (b.earning) {
    const gm = b.games, done = gm.got >= gm.max;
    out += `<div class="ev-two"><section class="sp-card"><div class="sp-card-h"><h3>Easter quests</h3><span>${b.quests.filter(q => q.done).length} of ${b.quests.length} done</span></div>${K.boxQuests(b)}${b.allDone ? `<div class="ev-alldone${b.allDone.owned ? ' is-owned' : ''}">${K.tileArt({ t: 'item', ...b.allDone })}<span><b>All of them</b>${K.esc((K.itemOf(b.allDone) || { name: 'A limited item' }).name)}</span>${b.allDone.owned ? K.CHECK : ''}</div>` : ''}</section>
      <section class="sp-card"><div class="sp-card-h"><h3>More painted eggs</h3></div><div class="sp-q${done ? ' is-done' : ''}"><div class="sp-q-main"><span class="sp-q-txt">Earn Orbs from games. Every ${gm.per.toLocaleString()} is 1 painted egg</span><span class="sp-q-n">${done ? K.CHECK : `${gm.got} / ${gm.max}`}</span></div>${done ? '' : K.barHTML(gm.got, gm.max)}<span class="sp-q-xp">Up to ${gm.max} a day</span></div></section></div>`;
  }
  return out;
}

// the egg that is opened: the cap flies off
export function boxArt() {
  const w = 58, h = 76, crack = 'M-58 4L-46-8-34 6-20-8-6 6 8-8 22 6 36-8 48 6 58-4';
  return `<svg viewBox="-90 -105 180 195" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cy="80" rx="58" ry="8" fill="#000" opacity=".3"/><defs><clipPath id="eex-a"><path d="${crack}V90H-58z"/></clipPath><clipPath id="eex-b"><path d="${crack}V-100H-58z"/></clipPath></defs><g class="sv-box"><g clip-path="url(#eex-a)">${egg('eex-1', 0, 0, h, DESIGNS[2], 0, w)}</g></g><g class="sv-lid"><g clip-path="url(#eex-b)">${egg('eex-2', 0, 0, h, DESIGNS[2], 0, w)}</g><path d="M-55 2.500L-46-8-34 6-20-8-6 6 8-8 22 6 36-8 48 6 55-1" stroke="#fff" stroke-width="2.500" opacity=".6"/></g></svg>`;
}

// ---------- clicks ----------
let KIT = null, games = null;
export function mounted() {}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-ee="play"]');
  if (!b || b.disabled || !window.FxSeason) return;
  if (typeof bankGuardAction === 'function' && !bankGuardAction('play this')) return;
  b.disabled = true;
  try { games = games || await import('./event-5-games.js?v=1'); await games.play(KIT, b.dataset.id); }
  catch (err) { console.warn('Easter games:', err); if (typeof toast === 'function') toast((err && err.status && err.message) || 'The game didn\'t load. Check your connection and try again.', 'error'); }
  finally { b.disabled = false; }
});
