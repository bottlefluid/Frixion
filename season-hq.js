// September's Seasonal Pass (Frixion HQ): the drawings of its page and the list of air raids, loaded by season-view.js only once
// the server says that September's pass is on. The raids themselves are played in games/hq. The colours are in season-hq.css.
import { rnd, r1, pt, STEEL, GUN, OLIVE, AMBER, RED, CYAN, jet, flame, windows, skyline, DAY, FAR, tower, gun, radar, launcher, searchlight, beam, cloud, net, hazard, wings } from './season-art-11.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), sec = v => Math.round(v * 100) / 100 + 's';
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// ============================================================
// THE CITY: Frixion HQ with its tower. Every ten levels something new stands on the roofs, the light on the tower's edges climbs
// with every level, and the bad weather goes away. At the last level the shield is whole, the sky is clear and five jets fly by
// ============================================================
const CX = 1106, FOOT = 300, K = 1.34, LAST = 125, ROOF = -189.6;
let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
const house = (x, w, top, seed, c = DAY) => { const [a, b] = windows(x + 5, top + 9, w - 28, FOOT - top - 14, 9, 11, seed, .4); return `<path d="M${x} ${FOOT}V${top}H${x + w}V${FOOT}z" fill="${c[0]}"/><path d="M${x + w - 20} ${FOOT}V${top}H${x + w}V${FOOT}z" fill="${c[1]}"/><path d="${b}" fill="${c[2]}"/><path d="${a}" fill="${c[3]}"/><path d="M${x - 3} ${top - 5}H${x + w + 3}V${top + 2}H${x - 3}z" fill="${STEEL[3]}"/><path d="M${x - 3} ${top}H${x + w + 3}V${top + 2}H${x - 3}z" fill="${STEEL[0]}"/>`; };
const on = (x, y, s, inner) => `<g transform="translate(${r1(x)} ${r1(y)})scale(${s})">${inner}</g>`, emitter = (x, y) => `<path d="M${x - 9} ${y}H${x + 9}V${y - 4}H${x - 9}z" fill="${GUN[2]}"/><path d="M${x - 5} ${y - 4}L${x - 3} ${y - 20}H${x + 3}L${x + 5} ${y - 4}z" fill="${STEEL[0]}"/><path d="M${x} ${y - 4}L${x} ${y - 20}H${x + 3}L${x + 5} ${y - 4}z" fill="${STEEL[1]}"/><circle class="hq-l" cx="${x}" cy="${y - 25}" r="6" fill="${CYAN[0]}"/><circle cx="${x}" cy="${y - 25}" r="3" fill="#fff"/><path d="M${x - 7} ${y - 19}C${x - 11} ${y - 26} ${x - 8} ${y - 33} ${x} ${y - 34} ${x + 8} ${y - 33} ${x + 11} ${y - 26} ${x + 7} ${y - 19}" stroke="${STEEL[1]}" stroke-width="2"/>`;
const flag = (x, d) => `<path d="M${x} ${ROOF}V${ROOF - 25}" stroke="${STEEL[3]}" stroke-width="1"/><g transform="translate(${x} ${ROOF - 25})"><g class="hq-f" style="animation-delay:-${d}s"><path d="M0 0C5-2 9 2 15 0V9C9 11 5 7 0 9z" fill="${RED[0]}"/><path d="M0 3.600C5 1.600 9 5.600 15 3.600V5.600C9 7.600 5 3.600 0 5.600z" fill="#fff"/></g></g>`;
// what comes at which level, the drawing and where it stands (t: on the tower's roof, in the tower's own units)
const PARTS = [
  [1, 't', () => `<g class="hq-g" style="transform-origin:-2px ${ROOF - 9}px">${gun(-2, ROOF, .42, -32)}</g>`],
  [10, 't', () => radar(11, ROOF, .42, 'hq-d')],
  [20, 't', s => [-1, 1].map(m => `<g class="hq-s" style="transform-origin:${m * 19}px ${ROOF - 6}px;animation-delay:-${m + 1.5}s">${beam('hq-b' + (m + 1), m * 19, ROOF - 7, 150, 46, m * 22, '#fff8dc', .2 + .5 * (1 - s.p))}${searchlight(m * 19, ROOF, .32, m * 22)}</g>`).join('')],
  [30, 't', () => launcher(-14, ROOF, .3, -26, true) + launcher(20, ROOF, .26, -26)],
  [40, '', () => `<g class="hq-g is-b" style="transform-origin:948px 176px">${gun(948, 187, .82, -36, true)}</g>`],
  [50, '', () => launcher(1276, 175, .92, -28)],
  [60, '', () => radar(782, 211, 1.100, 'hq-d')],
  [70, '', () => `<path d="M1400 203H1478" stroke="${AMBER[0]}" stroke-width="2.600" stroke-dasharray="7 5"/><g class="hq-v"><path d="M1409 181L1404 202H1420L1415 181zM1448 180L1446 202H1458L1454 180z" fill="#fff" opacity=".35"/>${jet('f35bh-side', 1438, 171, .84)}</g>`],
  [80, 'w', () => `<g class="hq-b"><path d="M812 326H914L902 338H824z" fill="${GUN[0]}"/><path d="M812 326H914L911 329H815z" fill="${STEEL[3]}"/><path d="M842 326V314H874L880 326z" fill="${STEEL[3]}"/><path d="M864 314H874L880 326H870z" fill="${STEEL[0]}"/><path d="M847 317H862V321H847z" fill="#2b4a60"/><path d="M858 314V303" stroke="${GUN[1]}" stroke-width="1.600"/>${gun(892, 327, .24, -24)}<path d="M800 338C812 333 822 338 834 338M912 338C900 333 890 338 878 338" stroke="#fff" stroke-width="2.200" opacity=".7"/></g>`],
  [90, '', () => `<g class="hq-s" style="transform-origin:918px 180px;animation-delay:-2s">${beam('hq-b5', 918, 176, 190, 62, -24, '#fff8dc', .24)}${searchlight(918, 187, .6, -24)}</g><g class="hq-s" style="transform-origin:1306px 168px">${beam('hq-b6', 1306, 164, 190, 62, 24, '#fff8dc', .24)}${searchlight(1306, 175, .6, 24)}</g>`],
  [100, '', () => emitter(984, 187) + emitter(1236, 175)],
];
// (all jets in the picture fly away from the tower, never towards it)
const FLYBY = [['#e84a36', 0, 0], ['#ffffff', -34, 17], ['#3fa4dc', -34, -17], ['#ffffff', -68, 34], ['#e84a36', -68, -34]];
function city(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level);
  if (now - seen > 600000) { opened = now; from0 = 0; } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the new pieces land)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, grow = ago < 4.5, done = lv >= LAST, p = lv / LAST, st = { p }, R = rnd(8); let k = 0;
  const piece = where => PARTS.filter(([at, w]) => at <= lv && w === where).map(([at, , f]) => { const fresh = grow && at > from0; return `<g${fresh ? ` class="hq-n" style="--a:${sec(.3 + k++ * .14)}"` : ''}>${f(st)}</g>`; }).join('');
  const grey = (a, b) => mix(a, b, p ** .8), cl = grey('#5d6a76', '#ffffff'), cl2 = grey('#48545f', '#c9dcea'), far = FAR.map((c, i) => grey(['#5e6c79', '#54616e', '#4b5865', '#8d98a0'][i], c)), near = DAY.map((c, i) => grey(['#7d8891', '#68737d', '#4f5a65', '#ffd58a'][i], c));
  const edge = m => `M${m * 33}-12V-74H${m * 28}V-136H${m * 23.500}V-186`, half = lv < 120 && lv >= 110;
  const shield = lv < 110 ? '' : `<g${grow && from0 < (half ? 110 : 120) ? ` class="hq-u"` : ''}><clipPath id="hq-c"><path d="${half ? `M${CX} 306V-6A262 312 0 0 0 ${CX - 262} 306z` : `M${CX - 262} 306A262 312 0 0 1 ${CX + 262} 306z`}"/></clipPath><g clip-path="url(#hq-c)"><path d="M${CX - 262} -6H${CX + 262}V306H${CX - 262}z" fill="url(#hq-d)"/><path class="hq-o" d="${net(CX - 270, -10, 540, 320, 20)}" stroke="${CYAN[3]}" stroke-width="1.300"/></g><path d="${half ? `M${CX} -6A262 312 0 0 0 ${CX - 262} 306` : `M${CX - 262} 306A262 312 0 0 1 ${CX + 262} 306`}" stroke="#fff" stroke-width="2" opacity=".75"/></g>`;
  const trees = [[1024, 8], [1042, 6], [1172, 7], [1190, 9], [866, 7], [882, 9], [1346, 8], [1364, 6], [700, 8], [1510, 9], [1528, 7]].map(([x, q], i) => `<path d="M${x} 302v-${q}" stroke="#5a4632" stroke-width="2.500"/><circle cx="${x}" cy="${297 - q}" r="${q + 1}" fill="${i % 2 ? '#4c7f42' : '#3f6f3a'}"/><circle cx="${x - 2.5}" cy="${294 - q}" r="${r1(q * .55)}" fill="#69a357"/>`).join('');
  const shimmer = n(36, () => `M${pt(R() * 1590, 316 + R() * 22)}h${r1(10 + R() * 26)}`);
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}${done ? ' is-done' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="hq-y" x2="0" y2="1"><stop stop-color="${grey('#2f3b47', '#3a80c4')}"/><stop offset=".72" stop-color="${grey('#7b868d', '#a4cfec')}"/><stop offset="1" stop-color="${grey('#b79a82', '#e9f3f7')}"/></linearGradient><radialGradient id="hq-m"><stop stop-color="#fff6d6" stop-opacity=".95"/><stop offset=".3" stop-color="#fff0c4" stop-opacity=".45"/><stop offset="1" stop-color="#fff0c4" stop-opacity="0"/></radialGradient><radialGradient id="hq-d" cx=".5" cy="1" r="1"><stop offset=".5" stop-color="${CYAN[0]}" stop-opacity=".02"/><stop offset="1" stop-color="${CYAN[0]}" stop-opacity=".34"/></radialGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#hq-y)"/><circle cx="1372" cy="62" r="${r1(60 + 90 * p)}" fill="url(#hq-m)" opacity="${r1(.15 + .85 * p)}"/>${p > .5 ? `<circle cx="1372" cy="62" r="19" fill="#fffbe6" opacity="${r1(Math.min(1, (p - .5) * 2.4))}"/>` : ''}
    <g class="hq-c">${cloud(720, 60, 1.900, cl, .95, cl2)}${cloud(1290, 96, 1.300, cl, .9, cl2)}${cloud(1520, 44, 1.700, cl, .95, cl2)}${p < .7 ? cloud(960, 34, 2.300, cl, .9, cl2) + cloud(1420, 22, 2.300, cl2, .8) : ''}</g><g class="hq-c is-b">${cloud(860, 108, 1.200, cl, .85, cl2)}${cloud(1590, 118, 1.300, cl, .85, cl2)}${p < .4 ? cloud(1180, 20, 2.500, cl2, .8) + cloud(640, 24, 2.400, cl2, .85) : ''}</g>
    ${done ? `<g class="hq-y"><g transform="rotate(169)">${FLYBY.map(([c, x, y], i) => `<linearGradient id="hq-t${i}" gradientUnits="userSpaceOnUse" x1="${x - 330}" y1="0" x2="${x - 24}" y2="0"><stop stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}" stop-opacity=".9"/></linearGradient><path d="M${x - 24} ${y - 2.500}L${x - 330} ${y - 7}V${y + 7}L${x - 24} ${y + 2.500}z" fill="url(#hq-t${i})"/>${flame(x - 20, y, .4)}<g transform="rotate(90 ${x} ${y})">${jet(i ? 'f22-top' : 'f47-top', x, y, i ? .4 : .5)}</g>`).join('')}</g></g>` : `<g class="hq-j">${jet('f22-side', 0, 0, .34, { tones: 'dusk', flip: true, turn: -9 })}${jet('f22-side', 52, -8, .34, { tones: 'dusk', flip: true, turn: -9 })}</g><g class="hq-j is-b">${jet('f117-f34', 0, 0, .4, { tones: 'night' })}</g>`}
    ${skyline(-6, 560, 276, 36, 96, 32, 56, 31, far, .3, .9)}${skyline(560, 1612, 276, 40, 118, 30, 54, 12, far, .3, .9)}${skyline(-6, 552, 300, 24, 58, 34, 58, 27, near, .45)}${skyline(552, 1000, 300, 26, 62, 32, 56, 8, near, .45)}${skyline(1196, 1612, 300, 26, 66, 32, 56, 21, near, .45)}
    ${house(742, 82, 216, 5, near)}${house(898, 104, 192, 9, near)}${house(1222, 104, 180, 14, near)}${house(1394, 90, 208, 17, near)}
    <path d="M0 298H1600V314H0z" fill="#8c8a83"/><path d="M0 298H1600V301H0z" fill="#a9a79e"/><path d="M${CX - 92} 298H${CX + 92}L${CX + 108} 314H${CX - 108}z" fill="#b7b4a8"/>${trees}
    <g transform="translate(${CX} ${FOOT})scale(${K})">${tower(0, 0, 1, { on: 0, lit: .34 })}<path d="${edge(-1)}${edge(1)}" stroke="#24405a" stroke-width="2.600" stroke-linecap="butt" stroke-linejoin="miter"/>${[-1, 1].map(m => `<path class="hq-e" d="${edge(m)}" pathLength="100" stroke-dasharray="${r1(Math.max(1.500, p * 100))} 200" stroke="#ffc24d" stroke-width="2.600" stroke-linecap="butt" stroke-linejoin="miter"/>`).join('')}${done ? flag(-21, 0) + flag(21, .5) : ''}${piece('t')}</g>
    ${piece('')}
    <path d="M0 313H1600V340H0z" fill="${grey('#4a6272', '#3f86b0')}"/><path d="M0 313H1600V316H0z" fill="#6b6860"/><path class="hq-w" d="${shimmer}" stroke="${grey('#8fa3ad', '#cfeaf6')}" stroke-width="1.800" opacity=".6"/>${piece('w')}${shield}
    <circle class="hq-l" cx="${CX}" cy="${r1(FOOT + K * (ROOF - 2))}" r="3" fill="${RED[0]}"/></svg>`;
}

// ---------- the level: a shield of steel with golden edges ----------
const badge = `<svg class="hq-lv" viewBox="0 0 100 112" aria-hidden="true"><path d="M50 2L94 15V56C94 84 75 101 50 110 25 101 6 84 6 56V15z" fill="${AMBER[2]}"/><path d="M50 2L94 15V54C94 82 75 98 50 107 25 98 6 82 6 54V15z" fill="${AMBER[0]}"/><path d="M50 10L87 21V54C87 78 71 92 50 100 29 92 13 78 13 54V21z" fill="#16293c"/><path d="M50 10L87 21V54C87 78 71 92 50 100z" fill="#1f3a54"/><path d="M36 88L50 81 64 88M41 95.500L50 91 59 95.500" stroke="${AMBER[0]}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 27C30 23 40 20 50 17" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".35"/></svg>`;
// a milestone: pilot wings sit on its edge
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true"><g transform="translate(52 16.500)scale(4.200 2.700)">${wings}</g></svg>`;

// ============================================================
// AIR RAIDS: thirteen of them, each opens at its level. Won ones can be played again
// ============================================================
const SKY = { day: ['#3f83c4', '#cfe5f2'], morning: ['#6f97c6', '#fbe0b8'], sunset: ['#463f70', '#ffb068'], sunrise: ['#41589a', '#ffce92'], rain: ['#46525d', '#8f9aa1'], night: ['#070d1c', '#2a3a60'] }, WHEN = { day: 'Day', morning: 'Morning', sunset: 'Evening', sunrise: 'Sunrise', rain: 'Rain', night: 'Night' };
const NAMES = { f35a: 'F-35A', f35b: 'F-35B', f22: 'F-22', f117: 'F-117N', f47: 'F-47' }, KIND = { f35a: 'f35a-f34', f35b: 'f35bh-f34', f22: 'f22-f34', f117: 'f117-f34', f47: 'f47-f34' };
const jets = `<svg class="rz-defs" width="0" height="0" aria-hidden="true"><defs>${Object.keys(KIND).map(k => `<g id="hqj-${k}">${jet(KIND[k], 0, 0)}</g>`).join('')}<g id="hqj-c"><path d="M0 0V-12H12V-19H24V-9H36V-25H50V-13H60V-32H63V-40H77V-32H80V-10H92V-21H106V-8H118V-16H132V-27H143V-12H160V0z"/></g></defs></svg>`;
// where the leaders fly on a picture: [x, y, how big], by how many there are
const SPOT = { 1: [[80, 36, .92]], 2: [[54, 30, .64], [108, 44, .64]], 3: [[40, 28, .5], [84, 42, .54], [126, 28, .5]], 5: [[80, 24, .62], [32, 22, .36], [130, 22, .36], [44, 47, .4], [116, 47, .4]] };
const WIDE = [[80, 32, .84], [-26, 28, .54], [186, 28, .54], [22, 50, .5], [140, 50, .5]];     // (the last one's picture is twice as wide)
const LEAD = { 5: ['f47', 'f35a', 'f35b', 'f22', 'f117'] };
function sky(r, id, wide) {
  const [a, b] = SKY[r.sky], dark = r.sky === 'night', R = rnd(r.n * 7 + 3), at = wide ? WIDE : SPOT[r.boss.length] || SPOT[1], who = LEAD[r.boss.length] || r.boss, city = dark ? '#0a1224' : r.sky === 'rain' ? '#39444e' : r.sky === 'day' ? '#6f8494' : '#5b4356';
  return `<svg viewBox="${wide ? '-86 0 332 84' : '0 0 160 84'}" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M-160 0H320V84H-160z" fill="url(#${id})"/>${dark ? `<path d="${n(16, () => `M${pt(R() * 160, R() * 56)}h.1`)}" stroke="#fff" stroke-width="1.100" stroke-linecap="round" opacity=".8"/><circle cx="138" cy="14" r="6" fill="#f3efd8"/>` : r.sky === 'rain' ? `<path d="${n(30, () => `M${pt(R() * 170, R() * 84)}l-2 8`)}" stroke="#dfe8ec" stroke-width=".8" opacity=".5"/>` : `<circle cx="${r.sky === 'day' ? 136 : 118}" cy="${r.sky === 'day' ? 15 : 62}" r="${r.sky === 'day' ? 7 : 13}" fill="#fff4cf" opacity=".95"/>`}${dark ? '' : cloud(30, 16, .42, r.sky === 'rain' ? '#6b7780' : '#fff', .7) + cloud(142, 34, .34, r.sky === 'rain' ? '#6b7780' : '#fff', .6)}<use href="#hqj-c" y="84" fill="${city}"/><use href="#hqj-c" x="-160" y="84" fill="${city}"/><use href="#hqj-c" x="160" y="84" fill="${city}"/>${at.map(([x, y, s], i) => `<use href="#hqj-${who[i]}" transform="translate(${x} ${y})scale(${s})"/>`).join('')}</svg>`;
}
const leaders = r => { const k = [...new Set(r.boss)]; return k.length > 2 ? 'All five jets' : r.boss.length > k.length ? `${r.boss.length} ${NAMES[k[0]]}` : k.map(x => NAMES[x]).join(' and '); };
function raidsHTML(s, K) {
  const L = s.raids.list, own = K.own(), won = L.filter(r => r.won).length, next = L.find(r => r.open && !r.won) || L.find(r => !r.won) || L[L.length - 1];
  if (!L.some(r => r.n === own.raid)) own.raid = next.n;
  const r = L[own.raid - 1], it = K.itemOf(r.r), off = r.won && K.wearing(r.r);
  const tile = x => { const st = x.won ? 'won' : x.open ? 'open' : 'shut'; return `<button type="button" class="rz-i is-${st}${x.n === r.n ? ' is-sel' : ''}${x.n === L.length ? ' is-last' : ''}" data-rz="${x.n}" aria-pressed="${x.n === r.n}" aria-label="Air raid ${x.n}, ${K.esc(x.name)}, ${x.won ? 'won' : x.open ? 'open' : 'opens at level ' + x.level}">${sky(x, 'rz-s' + x.n, x.n === L.length)}<span class="rz-n">${K.esc(x.name)}</span><span class="rz-l">${x.won ? K.CHECK + 'Won' : x.open ? 'Open' : K.LOCK + 'Level ' + x.level}</span></button>`; };
  const go = !r.open ? `<div class="sp-stage-need">${K.LOCK} ${K.plural(r.level - s.xp.level, 'level')} to go</div>` : `<button type="button" class="sp-btn" data-raid="${r.n}">${r.won ? 'Play again' : 'Start'}</button>`;
  return `<section class="sp-own rz" aria-label="Air Raids">${jets}<div class="sp-own-h"><div><h3>Air Raids</h3><p>${won < L.length ? 'Shoot the jets down from the gun on the roof, before the shield breaks. Every raid you win gives a limited item.' : 'You won every air raid. You can play all of them again.'}</p></div><div class="sp-own-n"><b>${won} of ${L.length}</b><span>won${s.raids.down ? `, ${K.plural(s.raids.down, 'jet')} shot down` : ''}</span></div></div>
    <div class="rz-b"><div class="rz-g">${L.map(tile).join('')}</div>
      <aside class="rz-d" aria-live="polite"><div class="rz-p">${sky(r, 'rz-big')}</div><h4>${K.esc(r.name)}</h4><dl><div><dt>Leader</dt><dd>${leaders(r)}</dd></div><div><dt>Attack</dt><dd>${K.plural(r.jets, 'jet')}, ${K.plural(r.waves, 'wave')}</dd></div><div><dt>Sky</dt><dd>${WHEN[r.sky]}</dd></div></dl>
        <div class="rz-r">${K.tileArt(r.r)}<div><b>${K.esc(it ? it.name : '')}</b><span>${K.esc(K.kindOf(r.r.cat))}${r.won ? ', yours' : ''}</span></div>${r.won ? `<button type="button" class="sp-btn is-quiet is-mini" data-sv="wear" data-cat="${K.esc(r.r.cat)}" data-id="${K.esc(r.r.id)}" data-off="${off ? 1 : ''}">${off ? 'Unequip' : 'Equip'}</button>` : ''}</div>
        ${r.lost && r.open && !r.won ? '<p class="rz-e">Easier now, because you lost it before.</p>' : ''}${go}</aside></div></section>`;
}
function wireRaids(el, s, K) {
  const own = K.own(), redraw = sel => { const now = document.querySelector('.sp-own.rz'), st = K.F.state(); if (!now || !st || !st.raids) return; now.insertAdjacentHTML('afterend', raidsHTML(st, K)); const next = now.nextElementSibling; now.remove(); K.stills(next); wireRaids(next, st, K); const f = next.querySelector(sel); if (f) f.focus({ preventScroll: true }); return next; };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-rz], [data-raid]'); if (!b) return;
    if (b.dataset.rz) { own.raid = Number(b.dataset.rz); const next = redraw('.rz-i.is-sel'), d = next && next.querySelector('.rz-d'); if (d && matchMedia('(max-width: 860px)').matches) d.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' }); return; }
    if (own.loading) return; own.loading = true; b.disabled = true;
    import('./games/hq/raid.js?v=1').then(m => m.open(K, Number(b.dataset.raid))).catch(err => { console.warn(err); K.say('The air raid could not load. Try again in a moment.', 'error'); }).finally(() => { own.loading = false; b.disabled = false; });
  });
}

export const LOOK = {
  scene: city, air: '', badge, ms, extra: (s, K) => (s.raids ? raidsHTML(s, K) : ''), wire: (el, s, K) => { if (s.raids) wireRaids(el, s, K); },
  // next to the Claim button, as long as a raid is open that isn't won yet: down to the list
  more: s => (s.raids && s.raids.list.some(r => r.open && !r.won) ? { text: 'Air Raids', to: '.sp-own.rz' } : null),
};
