// The Lunar New Year Event in the Shop's tab: a night market street that changes in four parts, the stalls' games, the lantern
// riddles, the zodiac animals, lucky envelopes and the quests. season-view.js loads this file when the event is on (F.eventView)
// and hands over its tools (K); shop-holiday.js puts hero() and box() on the page. The styles are in event-6.css.
import { n, rnd, r1, pt, RED, GOLD, JADE, AMBER, SKY, PLUM, lantern, tube, garland, roof, stall, gate, knotMark, house, pagoda, person, dumpling, bun, steamer, steam, ingot, coin, envelope, teapot, cup, drum, kite, lotus, goat, lionHead, dragonHead, pearl, crane } from './season-art-8.js?v=1';
import { tanSvg, FIGURES } from './event-6-tans.js?v=1';

const DAY = 86400000, EST = 5 * 3600000, sec = v => r1(v) + 's', from = (x, y) => `transform-origin:${r1(x)}px ${r1(y)}px`;
const evOf = K => K.F.viewEvent() || {}, dayOf = (K, ev) => Math.max(1, Math.min(28, Math.floor((K.F.now() - ev.from) / DAY) + 1));
const when = ms => new Date(ms - EST).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const partOf = (K, ev) => Math.max(0, (ev.parts || []).filter(p => K.F.now() >= p[1]).length - 1);

// ---------- the street ----------
// the moon as it stands that night: new on the 6th, full on the 20th
function moonAt(x, y, r, day) {
  const a = ((day - 6 + 29.5) % 29.5) / 29.5, lit = (1 - Math.cos(a * 2 * Math.PI)) / 2, grow = a < .5, e = Math.cos(a * 2 * Math.PI) * r;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#2b2148"/>${lit > .02 ? `<circle cx="${x}" cy="${y}" r="${r1(r * 1.7)}" fill="#ffe9b8" opacity="${r1(lit * .14 * 10) / 10}"/><path d="M${x} ${y - r}A${r} ${r} 0 0 ${grow ? 1 : 0} ${x} ${y + r}A${r1(Math.abs(e))} ${r} 0 0 ${(e > 0) === grow ? 0 : 1} ${x} ${y - r}z" fill="#ffefc4"/>` : ''}`;
}
const MARKET = [   // where the stalls stand, and what's on them
  { id: 'dumpling', x: 742, s: 1.06, cloth: RED, sign: dumpling(0, 9, .32), goods: steamer(-30, -40, .56, dumpling(-14, -23, .6) + dumpling(15, -22, .6)) + steamer(20, -40, .56, bun(0, -20, .8)) + dumpling(48, -44, .36) + steam(-30, -58, .5, 'lf-steam') },
  { id: 'tangram', x: 916, s: 1.06, cloth: SKY, tiles: ['#3a2a5c', '#5d4a8c', '#241a3d'], sign: `<g transform="translate(-8 -1)scale(.9)"><path d="M0 0H16V16H0z" fill="#ffd35c"/><path d="M0 0L8 8 0 16z" fill="#e0564a"/><path d="M0 0H16L8 8z" fill="#3b7fd0"/></g>`, goods: `<path d="M-50-38L-34-62-18-38z" fill="#e0564a"/><path d="M-12-38V-58L8-38z" fill="#3b7fd0"/><path d="M12-38H30V-56H12z" fill="#ffd35c"/><path d="M34-38L44-52 54-38z" fill="#4fb07a"/><path d="M-34-62L-18-38H-30z" fill="#8c1420" opacity=".4"/>` },
  { id: 'tiles', x: 1080, s: .98, cloth: JADE, tiles: ['#5c2a1c', '#8c4a2c', '#3a1810'], sign: `<path d="M-7-1H5V14H-7z" fill="#fff8e6" stroke="#2f8f6b" stroke-width="2"/><circle cx="-1" cy="6.500" r="3" fill="${RED[0]}"/>`, goods: [-46, -30, -14, 2, 18, 34].map((X, i) => `<path d="M${X}-60h13v22h-13z" fill="#fff8e6"/><path d="M${X} -41h13v3h-13z" fill="#2f8f6b"/>${i % 3 ? `<circle cx="${X + 6.5}" cy="-51" r="3.600" fill="${i % 2 ? RED[0] : '#2d5fa8'}"/>` : `<path d="M${X + 6.5}-56v9" stroke="#2f8f6b" stroke-width="2.600"/>`}`).join('') },
  { id: 'lion', x: 1462, s: 1.02, cloth: AMBER, tiles: ['#6b1a1c', '#a83a34', '#3f0c10'], sign: `<g transform="translate(0 8)scale(.12)">${lionHead(0, 0, 1, .4)}</g>`, goods: `<g transform="translate(-24 -52)scale(.32)">${lionHead(0, 0, 1, .5)}</g>${drum(28, -39, .62)}` },
  { id: 'riddles', x: 1580, s: .8, cloth: PLUM, sign: `<text y="13" text-anchor="middle" fill="${GOLD[0]}" font-size="16" font-weight="800" font-family="Inter, sans-serif">?</text>`, goods: lantern(-34, -84, .72, RED) + lantern(0, -84, .72, JADE) + lantern(34, -84, .72, AMBER) },
];
const crate = (x, y, s) => `<g transform="translate(${x} ${y})scale(${s})"><path d="M-17-24H17V0H-17z" fill="#a8713a"/><path d="M-17-16H17M-17-8H17" stroke="#7a4c1a" stroke-width="1.700"/><path d="M-17-24H-11V0H-17zM11-24H17V0H11z" fill="#c98f4c"/><path d="M-17-24H17V0H-17z" stroke="#6d4520" stroke-width="1.800"/></g>`;
const ladder = (x, y, h) => `<path d="M${x} ${y}L${x + 16} ${y - h}M${x + 15} ${y}L${x + 31} ${y - h}" stroke="#c98f4c" stroke-width="4"/><path d="${n(Math.floor(h / 15), i => { const u = (i + .6) * 15 / h; return `M${r1(x + 16 * u)} ${r1(y - h * u)}h15`; })}" stroke="#a8713a" stroke-width="3"/>`;
const burst = (x, y, r, c, t, d) => `<g class="lf-fire" style="--t:${t}s;--d:${d}s;${from(x, y)}"><path d="${n(14, i => { const a = i / 14 * 2 * Math.PI; return `M${pt(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3)}L${pt(x + Math.cos(a) * r, y + Math.sin(a) * r)}`; })}" stroke="${c}" stroke-width="2.600"/><path d="${n(14, i => { const a = (i + .5) / 14 * 2 * Math.PI; return `M${pt(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72)}h.1`; })}" stroke="#fff3cf" stroke-width="4"/></g>`;
// the dragon dance: people carry it on poles past the gate
function dancers() {
  const k = 9, P = Array.from({ length: k }, (_, i) => [-46 - i * 34, -66 - Math.sin(i * .95 + .6) * 13]); let d = `M-14-72`; P.forEach(([x, y]) => { d += `L${pt(x, y)}`; });
  return `<g class="lf-dance"><g>${P.map(([x, y], i) => `<path d="M${pt(x, y + 6)}V-26" stroke="#7a4c1a" stroke-width="2.600"/>${person(x, 0, .78, i % 2 ? '#c9282d' : '#d9a23a', { scarf: '#fff3cf' })}`).join('')}<g class="lf-wave"><path d="${d}" stroke="#8c1a1c" stroke-width="25"/><path d="${d}" stroke="#d0382c" stroke-width="21"/><path d="${d}" stroke="#f0b636" stroke-width="21" stroke-dasharray="3 9" stroke-linecap="butt"/><path d="${d}" transform="translate(0 -11)" stroke="#ffe9b0" stroke-width="6" stroke-dasharray="2 7"/>${dragonHead(14, -74, .62)}</g>${person(0, 0, .78, '#c9282d', { scarf: '#fff3cf' })}<path d="M2-58V-26" stroke="#7a4c1a" stroke-width="2.600"/><path d="M92-60V-24" stroke="#7a4c1a" stroke-width="2.600"/>${person(92, 0, .78, '#2f8f6b')}${pearl(92, -72, .62)}</g></g>`;
}
let opened = -1e9, seen = -1e9;
function scene(K, ev) {
  const now = performance.now(), day = dayOf(K, ev), part = partOf(K, ev), t = K.F.now(), R = rnd(77);
  if (now - seen > 600000) opened = now; seen = now;
  const ago = (now - opened) / 1000, phone = document.body.classList.contains('is-mobile'), sky = [['#1a1038', '#4a2350', '#a8503f'], ['#150a30', '#5a1f4a', '#c4513a'], ['#0d0a2a', '#2f2158', '#7a4a6a'], ['#0e1230', '#263560', '#5f6a8c']][part];
  // how many lanterns are lit: more every night until all of them on the 20th, then they come down again
  const all = 26, lit = day <= 20 ? Math.max(3, Math.round(all * day / 20)) : Math.max(8, all - (day - 20) * 2), rows = [[560, 64, 1052, 78, 22, 8, .62], [1330, 78, 1640, 58, 20, 6, .62], [600, 118, 1044, 132, 16, 7, .5], [1336, 128, 1640, 112, 14, 5, .5]];
  let left = lit; const strings = rows.map(([x0, y0, x1, y1, d, k, s], i) => { const on = Math.max(0, Math.min(k, left)); left -= k; return garland(x0, y0, x1, y1, d, k, s, { shift: i, lit: on, cls: j => `lf-sway lf-${(i + j) % 4}` }); }).join('');
  const stalls = MARKET.map((m, i) => { const open = t >= ((ev.stalls || {})[m.id] || 0); return `<g class="lf-up" style="--a:${sec(.4 + i * .28)};${from(m.x, 318)}">${stall(m.x, 318, m.s, { ...m, open })}${open ? '' : crate(m.x - 40, 322, .9) + crate(m.x + 34, 324, .8) + (part === 0 ? ladder(m.x + 46, 322, 104) : '')}</g>`; }).join('');
  const walk = [[846, '#2f6f8f', { hand: 1, bun: 1 }, .9], [1012, '#a83244', {}, .92], [1034, '#d9a23a', {}, .64], [1398, '#4d7a4a', { hand: 1, flip: true, lamp: AMBER }, .92], [1368, '#6a4a9a', { flip: true, bun: 1 }, .88], [670, '#c08a2e', { flip: true }, .9]].slice(0, part === 0 ? 3 : part === 3 ? 4 : 6);
  const extra = part === 1 ? burst(1180, 52, 44, '#ffd35c', 4.6, 0) + burst(1340, 40, 34, '#ff7a6e', 5.4, 1.4) + burst(1060, 40, 30, '#8fe0c0', 6, 2.6) + burst(820, 34, 28, '#ff9ad0', 5.8, 3.7)
    : part === 2 ? n(9, i => `<g class="lf-rise" style="--t:${sec(16 + R() * 12)};--d:-${sec(R() * 26)}"><g transform="translate(${r1(640 + R() * 900)} 250)scale(${r1(.5 + R() * .5)})"><path d="M-12-26C-14-34 14-34 12-26L9 0H-9z" fill="#ffb45e"/><path d="M-5-30C-6-10-4 0-4 0H4C4 0 6-10 5-30z" fill="#ffe9b0"/><path d="M-9 0H9" stroke="#8f4d0d" stroke-width="2.400"/></g></g>`)
    : part === 3 ? crate(1008, 330, 1) + crate(1032, 332, .8) + crate(1018, 308, .74) + `<g transform="translate(1366 330)"><path d="M-34-22H30L24-6H-28z" fill="#8c4a2c"/><path d="M30-22L52-34" stroke="#6d4520" stroke-width="4"/><circle cx="-6" cy="-3" r="11" stroke="#6d4520" stroke-width="4"/><path d="M-17-3H5M-6-14V8" stroke="#6d4520" stroke-width="2"/>${lantern(-18, -52, .5, RED, false)}${lantern(8, -50, .5, AMBER, false)}</g>` : '';
  return `<svg class="sv-scene" style="--og:${sec(ago)}" viewBox="${phone ? '966 0 450 340' : '0 0 1600 340'}" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="lfs-k" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset=".9" stop-color="${sky[2]}"/></linearGradient><linearGradient id="lfs-g" x2="0" y2="1"><stop stop-color="#6b3a3c"/><stop offset="1" stop-color="#2c1826"/></linearGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#lfs-k)"/>${n(46, i => `<circle${i % 4 ? '' : ` class="lf-tw lf-${i / 4 % 4}"`} cx="${r1(560 + R() * 1040)}" cy="${r1(R() * 130)}" r="${r1(.7 + R())}" fill="#fff" opacity="${r1(.4 + R() * .5)}"/>`)}${moonAt(1300, 46, 22, day)}${extra && part < 3 ? extra : ''}
    ${pagoda(1240, 284, 1.02)}${house(640, 286, 1.05, 66, 84, 3)}${house(816, 288, 1, 60, 104, 8)}${house(990, 286, 1, 62, 78, 5)}${house(1372, 288, 1, 58, 92, 12)}${house(1530, 288, 1.05, 74, 108, 9)}
    <path d="M0 284H1600V340H0z" fill="url(#lfs-g)"/><path d="M0 285H1600" stroke="#ffb45e" stroke-width="2" opacity=".35"/><path d="M600 300H700M820 308H940M1010 298H1120M1260 306H1350M1420 300H1520M640 330H760M1130 332H1250M1480 334H1580M900 334H990" stroke="#8a5250" stroke-width="3" opacity=".55"/>
    ${stalls}${strings}<g class="lf-up" style="--a:.1s;${from(1192, 326)}">${gate(1192, 326, 1.14, day > 1)}</g>${part === 3 ? extra : ''}
    ${walk.map(([x, c, o, s], i) => `<g class="lf-walk lf-${i % 4}">${person(x, 333, s, c, o)}</g>`).join('')}${part === 1 || part === 2 ? `<g transform="translate(0 337)">${dancers()}</g>` : ''}${part === 1 ? n(40, i => `<path d="M${pt(600 + R() * 1000, 316 + R() * 22)}l3 2" stroke="${i % 3 ? '#d8342f' : '#ffd35c'}" stroke-width="2.600"/>`) : ''}</svg>`;
}
export function hero(K, ev, count, note) {
  KIT = K; const p = partOf(K, ev);
  return `<div class="ev-hero is-lunarfest">${scene(K, ev)}<div class="ev-main"><h2>${K.esc(ev.name)}</h2><p>${count} limited items, daily and weekly deals, six stalls with games and riddles, and Red Envelopes in chat.</p><div class="ev-label">Ends in</div>${K.digits(ev.endsAt)}${note}
    <ol class="lf-parts">${(ev.parts || []).map(([name, at], i) => `<li class="${i === p ? 'is-now' : i < p ? 'is-past' : ''}"${i === p ? ' aria-current="step"' : ''}><b>${K.esc(name)}</b><span>${when(at)}</span></li>`).join('')}</ol></div></div>`;
}

// ---------- the stalls' cards ----------
const art = (bg, inner) => `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0H160V100H0z" fill="${bg}"/>${inner}</svg>`;
export const tile = (x, y, s, inner, lift = 0) => `<g transform="translate(${x} ${y})scale(${s})"><path d="M-17-19Q-17-22-14-22H18Q21-22 21-19V24Q21 27 18 27H-14Q-17 27-17 24z" fill="#1f6b4c"/><path d="M-18-22Q-18-25-15-25H15Q18-25 18-22V21Q18 24 15 24H-15Q-18 24-18 21z" fill="${lift ? '#fff3c4' : '#fffaf0'}" stroke="#d8cba6" stroke-width="1.200"/>${inner}</g>`;
export const TILES = [() => dumpling(0, 6, .46), () => teapot(0, 6, .4), () => lantern(0, -22, .66, RED, true), () => envelope(0, 0, .58), () => ingot(0, 1, .46), () => coin(0, 0, .95), () => kite(0, -3, .3), () => drum(0, 16, .46), () => lotus(0, 6, .42, ['#e0709a', '#ffc4d6', '#a83a68']), () => cup(0, 10, .95), () => bun(0, 9, .72), () => `<g transform="translate(-1 17)scale(.31)">${goat(-4, 0, 1)}</g>`];
const GAMES = {
  dragon: ['Dragon Dance', 'Lead the dragon through the old town and catch pearls. It gets longer with every pearl.', () => art('#1b1238', `${n(16, i => `<circle cx="${r1(5 + i * 10.1)}" cy="${26 + i * 17 % 26}" r=".5" fill="#fff"/>`)}${house(22, 74, .3, 60, 60, 3)}${house(56, 74, .28, 50, 84, 6)}${house(142, 74, .3, 56, 74, 9)}<path d="M0 73H160V100H0z" fill="#4a2a34"/><path d="M-8 66C6 40 24 42 34 56S58 74 68 52" stroke="#8c1a1c" stroke-width="13"/><path d="M-8 66C6 40 24 42 34 56S58 74 68 52" stroke="#d0382c" stroke-width="10"/><path d="M-8 66C6 40 24 42 34 56S58 74 68 52" stroke="#f0b636" stroke-width="10" stroke-dasharray="1.700 5" stroke-linecap="butt"/>${dragonHead(78, 45, .34)}${pearl(116, 39, .34)}`)],
  dumpling: ['Dumpling Folding', 'Press at the right moment. Three good folds make a dumpling.', () => art('#6b3a1c', `<path d="M0 60H160V100H0z" fill="#a8652e"/><path d="M0 60H160" stroke="#d99a56" stroke-width="2"/>${steamer(52, 88, .95, dumpling(-16, -24, .6) + dumpling(16, -23, .6))}${dumpling(122, 84, .72, -6)}<g transform="translate(118 34)"><ellipse rx="27" ry="22" fill="#fff4dc" stroke="#c9a468" stroke-width="1.600"/><ellipse rx="13" ry="10" fill="#b5703c"/><path d="M-5-3h.1M4 2h.1M6-5h.1M-3 5h.1" stroke="#5fa04a" stroke-width="3.600"/></g>${steam(52, 58, .7, 'lf-steam')}`)],
  tangram: ['Zodiac Tangram', 'Lay a zodiac animal with seven pieces. A new one comes every second day.', () => art('#f3e3bd', `<path d="M14 14H74V86H14z" fill="#e6cf9a"/><g transform="translate(44 50)">${tanSvg(7, 52, true)}</g><path d="M96 20L126 50 96 80z" fill="#e0564a"/><path d="M100 14H150L125 40z" fill="#3b7fd0"/><path d="M132 58H152V78H132z" fill="#ffc23d"/><path d="M106 86L122 70 138 86z" fill="#4fb07a"/>`)],
  tiles: ['Tile Match', 'Clear the table: take two of the same that lie free.', () => art('#1f5f4c', `${tile(34, 36, .86, TILES[3]())}${tile(72, 36, .86, TILES[0]())}${tile(110, 36, .86, TILES[2]())}${tile(52, 74, .86, TILES[5]())}${tile(91, 70, .86, TILES[0](), 1)}${tile(130, 74, .86, TILES[8]())}`)],
  lion: ['Lion Dance', 'Hit the drum on the beat and the lion dances.', () => art('#7a1a24', `<circle cx="80" cy="44" r="52" fill="#a82a30"/><circle cx="80" cy="44" r="36" fill="#c9443a"/>${lionHead(80, 46, .56, .8)}${drum(22, 96, .62)}${drum(138, 96, .62)}`)],
};
export const gameName = id => (GAMES[id] ? GAMES[id][0] : ''), ORDER = ['dragon', 'dumpling', 'tangram', 'tiles', 'lion'];
const goal = (id, r) => { const k = r.tiers[0][0]; return id === 'dragon' ? `Catch ${k} pearls` : id === 'dumpling' ? `Fold ${k} dumplings` : id === 'tiles' ? `Find all ${k} pairs` : id === 'tangram' ? 'Each new animal gives one' : `Score ${k}`; };
function gamesHTML(K, b) {
  const now = K.F.now();
  return `<section class="ev-box is-lunarfest lf-games"><div class="lf-head"><div><h3>The stalls</h3><p>Reach a game's goal once a day for a lucky envelope. You can play as often as you like.</p></div></div><div class="lf-cards">${ORDER.map(id => {
    const r = b.rounds.find(x => x.id === id), g = GAMES[id]; if (!r) return '';
    const shut = now < r.from, done = r.got >= r.max, tan = id === 'tangram' && b.animals, fresh = tan ? b.animals.open - b.animals.solved.length : 0;
    const line = shut ? `Opens ${when(r.from)}` : tan ? (fresh > 0 ? `${K.plural(fresh, 'new animal', 'new animals')}` : `${K.CHECK} ${b.animals.solved.length} of 12 laid`) : done ? `${K.CHECK} Done today` : goal(id, r);
    return `<button type="button" class="lf-card${id === 'dragon' ? ' is-big' : ''}${shut ? ' is-shut' : ''}${done || (tan && fresh <= 0) ? ' is-done' : ''}" data-lf="play" data-id="${id}"${shut ? ' disabled' : ''}><span class="lf-card-art">${g[2]()}</span><span class="lf-card-t"><b>${g[0]}</b><i>${g[1]}</i><span class="lf-goal">${line}</span>${r.best ? `<span class="lf-best">Best ${r.best}</span>` : ''}</span></button>`; }).join('')}</div></section>`;
}

// ---------- three riddles a day, each on a slip under a lantern ----------
function riddlesHTML(K, b) {
  const r = b.riddles, F = K.F; if (!r) return '';
  if (F.now() < r.from) return `<section class="ev-box is-lunarfest lf-riddles"><div class="lf-head"><div><h3>Lantern Riddles</h3><p>Three new riddles every day, starting ${when(r.from)}. Each right answer is a lucky envelope.</p></div></div></section>`;
  if (!r.today.length) return '';
  const cols = [RED, JADE, AMBER];
  return `<section class="ev-box is-lunarfest lf-riddles"><div class="lf-head"><div><h3>Lantern Riddles</h3><p>One try each. Every right answer is a lucky envelope.</p></div><div class="ev-wait">New riddles in <b data-fx-until="${r.endsAt}">${F.left(r.endsAt - F.now())}</b></div></div><div class="lf-slips">${r.today.map((q, i) => { const done = Number.isInteger(q.picked), good = done && q.picked === q.right;
    return `<div class="lf-slip${done ? good ? ' is-right' : ' is-wrong' : ''}"><svg class="lf-slip-l" viewBox="-34 -2 68 74" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${lantern(0, 0, 1, cols[i], !done || good, 'lf-sway lf-' + i)}</svg><p>${K.esc(q.text)}</p><div class="lf-answers">${q.answers.map((a, k) => `<button type="button" data-lf="riddle" data-i="${i}" data-pick="${k}"${done ? ' disabled' : ''} class="${done && k === q.right ? 'is-right' : done && k === q.picked ? 'is-wrong' : ''}">${K.esc(a)}</button>`).join('')}</div>${done ? `<span class="lf-slip-end">${good ? `${K.CHECK} Right, +1 lucky envelope` : 'Not this time'}</span>` : ''}</div>`; }).join('')}</div></section>`;
}
function animalsHTML(K, b) {
  const a = b.animals; if (!a) return ''; const t = K.itemOf(a.title), k = a.solved.length;
  return `<section class="ev-box is-lunarfest lf-animals"><div class="lf-head"><div><h3>Zodiac animals</h3><p>${k === 12 ? 'You laid all 12 animals.' : `Lay all 12 in Zodiac Tangram for the title.${a.next ? ` The next one comes ${when(a.next)}.` : ''}`}</p></div><div class="lf-title${a.title.owned ? ' is-owned' : ''}">${t ? K.tileArt({ t: 'item', ...a.title }) : ''}<span>${k} of 12</span></div></div>
    <div class="lf-kinds">${a.names.map((name, i) => { const done = a.solved.includes(i), out = i < a.open; return `<button type="button" class="lf-kind${done ? ' is-in' : out ? '' : ' is-shut'}" ${out && b.earning ? `data-lf="play" data-id="tangram" data-at="${i}"` : 'disabled'}><svg viewBox="-50 -50 100 100" aria-hidden="true">${out ? tanSvg(i, 86, !done) : '<text y="14" text-anchor="middle" font-size="40" font-weight="800" fill="currentColor" font-family="Inter, sans-serif">?</text>'}</svg><span>${name}</span></button>`; }).join('')}</div></section>`;
}
function openHTML(K, b) {
  const F = K.F, k = b.have, show = Math.min(7, k), P = [[-64, 6, -20], [64, 6, 20], [-34, -4, -10], [34, -4, 10], [-14, 4, -4], [14, 2, 6], [0, 10, 0]];
  const pile = `<svg class="ev-pile" viewBox="0 0 280 190" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="140" cy="176" rx="116" ry="9" fill="#000" opacity=".28"/>${n(show, i => envelope(140 + P[i][0], 110 + P[i][1], 1.7, P[i][2], i % 3 === 1 ? ['#e0902c', '#ffd277', '#8f4d0d'] : RED))}${show ? ingot(66, 164, .7, -8) + coin(208, 168, .9, 14) + coin(230, 170, .74) : `<path d="M100 60h80v112h-80z" stroke="#fff" stroke-width="2.500" stroke-dasharray="8 7" opacity=".3"/>`}</svg>`;
  const btns = k ? `<button type="button" class="sp-btn" data-sv="open" data-kind="envelope" data-n="1">Open one</button>${k > 1 ? `<button type="button" class="sp-btn is-quiet" data-sv="open" data-kind="envelope" data-n="${Math.min(10, k)}">Open ${Math.min(10, k)}</button>` : ''}` : '';
  return `<section class="ev-box is-lunarfest"><div class="ev-box-l">${pile}<div class="ev-have"><b>${k.toLocaleString()}</b> ${k === 1 ? 'lucky envelope' : 'lucky envelopes'} to open</div><div class="ev-btns">${btns}</div>${b.nextItem ? `<div class="ev-luck">Limited item guaranteed in ${b.nextItem === 1 ? 'the next one' : `the next ${b.nextItem}`}</div>` : '<div class="ev-luck">You have every item from them</div>'}</div>
    <div class="ev-box-r"><h3>Lucky envelopes</h3><p>${b.earning ? `Get them from the stalls, the riddles and the quests. Open them any time until ${K.lastDay(b.openUntil)}.` : `The event is over, but you can open what you have until ${K.lastDay(b.openUntil)}.`}</p>${K.onlyTiles(b.items, 'Only in lucky envelopes')}</div></section>`;
}
const gift = (title, text, btn, pic) => `<section class="ev-box is-lunarfest is-small lf-welcome"><div class="ev-box-l">${pic}</div><div class="ev-box-r"><h3>${title}</h3><p>${text}</p>${btn}</div></section>`;
export function box(K, s) {
  KIT = K; const b = s.box, w = b.welcome, y = b.newyear; let out = '';
  if (y && !y.taken) out += gift('Happy New Year', `Today is New Year's Day, and the Year of the Goat begins. ${y.orbs.toLocaleString()} Orbs, ${K.plural(y.gives, 'lucky envelope', 'lucky envelopes')} and a badge only for people who are here today.`, '<button type="button" class="sp-btn" data-lf="newyear">Open it</button>', `<svg viewBox="-60 -84 120 100" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${n(12, i => `<path d="M0-40L${pt(Math.cos(i * Math.PI / 6) * 58, -40 + Math.sin(i * Math.PI / 6) * 58)}" stroke="${GOLD[0]}" stroke-width="1.500" opacity=".5"/>`)}${goat(-4, 6, .92, GOLD[1], '#8c1420')}</svg>`);
  if (b.earning && w && !w.taken) out += gift('Welcome to the night market', `${w.orbs.toLocaleString()} Orbs and ${K.plural(w.gives, 'lucky envelope', 'lucky envelopes')}.`, '<button type="button" class="sp-btn" data-sv="welcome">Open it</button>', boxArt());
  if (b.earning) out += riddlesHTML(K, b);
  if (b.earning && b.rounds) out += gamesHTML(K, b);
  out += openHTML(K, b) + animalsHTML(K, b);
  if (b.earning) {
    const gm = b.games, done = gm.got >= gm.max;
    out += `<div class="ev-two"><section class="sp-card"><div class="sp-card-h"><h3>Lunar New Year quests</h3><span>${b.quests.filter(q => q.done).length} of ${b.quests.length} done</span></div>${K.boxQuests(b)}${b.allDone ? `<div class="ev-alldone${b.allDone.owned ? ' is-owned' : ''}">${K.tileArt({ t: 'item', ...b.allDone })}<span><b>All of them</b>${K.esc((K.itemOf(b.allDone) || { name: 'A limited item' }).name)}</span>${b.allDone.owned ? K.CHECK : ''}</div>` : ''}</section>
      <div class="lf-side"><section class="sp-card"><div class="sp-card-h"><h3>More lucky envelopes</h3></div><div class="sp-q${done ? ' is-done' : ''}"><div class="sp-q-main"><span class="sp-q-txt">Earn Orbs from games. Every ${gm.per.toLocaleString()} is 1 lucky envelope</span><span class="sp-q-n">${done ? K.CHECK : `${gm.got} / ${gm.max}`}</span></div>${done ? '' : K.barHTML(gm.got, gm.max)}<span class="sp-q-xp">Up to ${gm.max} a day</span></div></section>
      <section class="sp-card lf-red"><div class="sp-card-h"><h3>Red Envelopes</h3></div><div class="lf-red-in"><svg viewBox="-26 -36 52 72" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${envelope(0, 0, 1, -6)}</svg><p>Give Orbs away in a chat: press the plus next to the message box and pick Red Envelope. Everybody who opens it gets a random share.</p></div></section></div></div>`;
  }
  return out;
}

// the envelope that is opened: the flap goes up
export function boxArt() {
  return `<svg viewBox="-90 -105 180 195" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cy="80" rx="58" ry="8" fill="#000" opacity=".3"/><g class="sv-box"><path d="M-48-58H48V74Q48 78 44 78H-44Q-48 78-48 74z" fill="${RED[2]}"/><path d="M-36-50H36V20H-36z" fill="#fff3cf"/>${coin(0, -18, 1.6)}<path d="M-48-30Q0 22 48-30V74Q48 78 44 78H-44Q-48 78-48 74z" fill="${RED[0]}"/><path d="M-48-30Q0 22 48-30" stroke="${GOLD[0]}" stroke-width="3"/><path d="M-39 69H39V28M-39 28V69" stroke="${GOLD[0]}" stroke-width="2" opacity=".8"/>${knotMark(0, 42, 1.3)}</g><g class="sv-lid"><path d="M-48-54Q-48-60-42-60H42Q48-60 48-54V-32Q0 20-48-32z" fill="#a81c26"/><path d="M-48-32Q0 20 48-32" stroke="${GOLD[0]}" stroke-width="3.400"/><circle cy="-12" r="15" fill="${GOLD[0]}"/><circle cy="-13" r="11" stroke="${GOLD[2]}" stroke-width="2"/><path d="M-4-17H4V-9H-4z" fill="${RED[2]}"/></g></svg>`;
}

// ---------- clicks ----------
let KIT = null, games = null;
export function mounted() {}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-lf]');
  if (!b || b.disabled || !window.FxSeason || !KIT) return;
  const act = b.dataset.lf, F = KIT.F; if (!['play', 'riddle', 'newyear'].includes(act)) return;
  if (typeof bankGuardAction === 'function' && !bankGuardAction('play this')) return;
  b.disabled = true;
  try {
    if (act === 'play' && b.dataset.id === 'dragon') { const m = await import('./games/dragon/dragon.js?v=2'); await m.open(KIT); }
    else if (act === 'play') { games = games || await import('./event-6-games.js?v=4'); await games.play(KIT, b.dataset.id, b.dataset.at === undefined ? undefined : Number(b.dataset.at)); }
    else if (act === 'riddle') { b.classList.add('is-busy'); await F.call('riddle', { i: Number(b.dataset.i), pick: Number(b.dataset.pick) }); }
    else { const j = await F.call('newyear'), w = j.welcomed; KIT.markOwned([w.item]); KIT.showGot([{ t: 'item', ...w.item }, { t: 'orbs', n: w.orbs }], 'Happy New Year'); if (typeof toast === 'function') toast(`${w.gives} lucky envelopes added too.`); }
  } catch (err) { console.warn('Night market:', err); if (typeof toast === 'function') toast((err && err.status && err.message) || 'That didn\'t load. Check your connection and try again.', 'error'); }
  finally { b.disabled = false; b.classList.remove('is-busy'); }
});
