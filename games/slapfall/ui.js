// Slapfall: everything flat on the screen. The menus are cloth hung from a rod, the buttons are patches sewn on.
//   const ui = createUi({ root, act, still, touch, now, sound })
//     still, touch: a value or a function · now(): the server's clock in ms (Date.now without it) · sound(name): plays one of sfx.js's
//   ui.set(state)            the whole state or only what changed (its shape: below)
//   ui.say(text, kind)       a line on a ribbon. kind: 'bad' (a refusal), 'good', or nothing
//   ui.prompt({ key, text }) what E does here, or { keys: [[key, text], ...] } for several; null takes it away
//   ui.open(name)            shop · inventory · settings · daily · convert · invite · emotes · owner (the same one again: it closes)
//   ui.close(), ui.isOpen, ui.hit(n), ui.dispose()
//   ui.tour({ phase: 'soon' | 'on' | 'over', startsAt, prize: { slaps, shards }, joined, me: 'none' | 'in' | 'out', left, winner })   or null
// state = { me: { uid, name }, slaps, pending, total, shards, gloves: [ids], glove, outUntil, x2: null | 'pass' | 'plan', effects: [ids], effect,
//   daily: { day, ready, nextAt }, orbs: { left, cap, resetsAt }, gubby: '0.0001', area, players: [{ uid, name, slaps, area, room }],
//   ability: { name, passive, second, until, of, on, frozen } | null, hp, owner, bots: [{ i, name, glove, area }] (the Owner's),
//   room: { of, beaten } | null (in BOT MODE: whose, and how many bots you slapped),
//   settings: { sound: 0..1, music: 0..1, shake, camera: 0.2..3, graphics: 'lowest' | 'low' | 'medium' | 'high', names, shiftLock } }      (times in ms)
// Menus open with their buttons only, never with a number key (the Owner's word, 2027-01-01). While one is open it keeps Esc and Tab. You can still walk and jump (slapfall.js).
import { goOut, typingOver, shakeWanted } from '../ocrng/pops.js';
import { sorted, keep, own as reordered, forget, sortable } from '../ocrng/order.js';
import { LEVELS, LEVEL_NAMES } from '../ocrng/card.js';
import { FREE_ICON } from '../ocrng/freecam.js';
import { GLOVES, GLOVE, KINDS, BADGES, BADGE, SHOP, ITEM, EFFECTS, EFFECT, CRATE, DAILY, HP, TOUR, AREAS, BOTS, FROZEN, slapsPerHit, gloveIn } from './rules.js';
import { createEmoteRing, RING_PLACES } from '../avatar/ring.js';

const PICS = new URL('./pics/', import.meta.url).href;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Math.max(0, Math.floor(n || 0)).toLocaleString('en-US');
const many = (n, one) => `${num(n)} ${one}${Math.floor(n) === 1 ? '' : 's'}`;
const lim = v => (v === Infinity ? 'No limit' : String(v));
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = v => String(v).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
const sum = p => [p.slaps && many(p.slaps, 'Slap'), p.shards && many(p.shards, 'Shard')].filter(Boolean);
const svg = (w, h, inner, cls = '') => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;

// ---------- drawn things ----------
const SKIN = { default: ['#E3A97E', '#93553A', '#B9854E'], twin: ['#3FA08F', '#17595C', '#C79E63'], frostbite: ['#8CCBEE', '#33709C', '#9FB0BB'], phantom: ['#77729A', '#33304A', '#4D4A58'], underkill: ['#2B7DE8', '#0B2F78', '#232B3A'], spectator: ['#A9B3BA', '#EEF3F5', '#87929A'], overkill: ['#F21212', '#7F0608', '#2E2020'], flex: ['#F6B62E', '#8A4E08', '#D9921C'], cream: ['#F3EAD7', '#1D2740', '#E0A526'] };   // the hand, its lines, the stick
const HAND = [[35, 54, 30, 20], [48, 52, 48, 12], [61, 54, 66, 18], [73, 62, 82, 34], [31, 76, 11, 53]];
function handArt(id) {   // a hand on a stick, palm to you, 100 x 116
  const [c, d, wood] = SKIN[id] || SKIN.default, lines = (w, s) => HAND.map(([a, b, x, y]) => `<path d="M${a} ${b}L${x} ${y}" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`).join(''), palm = 'M26 50Q50 40 80 56Q84 74 70 87Q62 93 61 98H45Q44 93 37 88Q21 72 26 50Z', stick = 'M50 76L45 111';
  return `<g fill="none"><path d="${stick}" stroke="${d}" stroke-width="12" stroke-linecap="round"/><path d="${stick}" stroke="${wood}" stroke-width="7.500" stroke-linecap="round"/><g transform="translate(9 -3) scale(.82)">${lines(19, d)}<path d="${palm}" fill="${d}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>${lines(14, c)}<path d="${palm}" fill="${c}"/>
    <path d="M40 57Q41 50 41 44M54 55Q55 50 55 44M67 60Q69 54 70 49" stroke="${d}" stroke-width="1.8" stroke-linecap="round" opacity=".8"/><path d="M34 76Q43 62 68 68M44 85Q48 72 66 74" stroke="${d}" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>
    <path d="M43.500 79H57M42.500 84.500H56M42 90H55" stroke="${d}" stroke-width="6.500" stroke-linecap="round"/><path d="M43.500 79H57M42.500 84.500H56M42 90H55" stroke="${id === 'cream' ? '#C8452F' : '#F3EAD7'}" stroke-width="3.600" stroke-linecap="round"/></g>`;
}
const SHARD = '<path d="M20 10Q14 2 20 1Q27 1 22 11" fill="none" stroke="#C9A24A" stroke-width="2" stroke-linecap="round"/><path d="M14 9L29 7L36 20L30 37L17 41L7 27Z" fill="#2F8F86" stroke="#17544F" stroke-width="2" stroke-linejoin="round"/><path d="M14 9L29 7L25 19L12 22Z" fill="#7CC9BF"/><path d="M25 19L36 20L30 37L20 31Z" fill="#247369"/><path d="M12 22L25 19L20 31L17 41L7 27Z" fill="#46A79C"/><circle cx="20.500" cy="12.500" r="2.300" fill="#123F3B"/>';
const ORB = '<g transform="translate(1.500 1.500) scale(1.625)" color="#f0b232"><path fill="currentColor" fill-rule="evenodd" d="M2.82 17.3A10.6 10.6 0 0 1 19.88 4.91A11.81 11.81 0 0 0 2.82 17.3zM21.18 6.7A10.6 10.6 0 0 1 4.12 19.09A11.81 11.81 0 0 0 21.18 6.7zM6.1 12a5.9 5.9 0 1 0 11.8 0a5.9 5.9 0 1 0-11.8 0zM8.49 12.49A3.54 3.54 0 0 1 12.49 8.49A6.2 6.2 0 0 0 8.49 12.49z"/></g>';
const GUBBY = '<circle cx="24" cy="24" r="18" fill="#0f766e" stroke="#5eead4" stroke-width="2.4"/><circle cx="24" cy="24" r="13" fill="#134e4a"/><path d="M29.500 19.500A7.200 7.200 0 1 0 31 25h-6.200" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
const shardIc = svg(42, 42, SHARD, 'sfu-ic'), orbIc = svg(42, 42, ORB, 'sfu-ic'), gubbyIc = svg(48, 48, GUBBY, 'sfu-ic'), slapIc = svg(100, 116, handArt('cream'), 'sfu-ic');
const seam = (d, c, w = 1.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="3.200 2.400" stroke-linecap="round"/>`;
// The side buttons' pictures: felt cut out and sewn on, 48 x 48
const ICONS = {
  shop: ['#B23A26', `<path d="M17 19V14Q17 7 24 7Q31 7 31 14V19" fill="none" stroke="#E0A526" stroke-width="3" stroke-linecap="round"/><path d="M10 17L38 16L41 40L8 41Z" fill="#F3EAD7"/>${seam('M12.500 20L36 19L38.300 37.700L10.700 38.500Z', '#1D2740')}<path d="M24 24.500l2 4 4.400.6-3.200 3 .8 4.300-4-2-4 2 .8-4.300-3.200-3 4.400-.6z" fill="#C8452F"/>`],
  inventory: ['#24746C', `<g transform="translate(5 1.500) scale(.385)">${handArt('cream')}</g>`],
  settings: ['#8A7B63', `<path d="M21 6h6l1 5 4 1.700 4.200-2.900 4.200 4.300-2.800 4.100 1.700 4 5 1v6l-5 .9-1.700 4 2.800 4.200-4.200 4.200-4.200-2.800-4 1.700-1 5h-6l-1-5-4-1.700-4.200 2.800-4.200-4.200 2.800-4.200-1.700-4-5-.9v-6l5-1 1.700-4-2.800-4.100 4.200-4.300 4.200 2.900 4-1.700z" transform="translate(2.100 1.900) scale(.91)" fill="#F3EAD7"/><circle cx="24" cy="24" r="8" fill="#C8452F"/><circle cx="24" cy="24" r="5.600" fill="none" stroke="#7A2417" stroke-width="1"/><g fill="#1D2740"><circle cx="22" cy="22" r="1.300"/><circle cx="26" cy="22" r="1.300"/><circle cx="22" cy="26" r="1.300"/><circle cx="26" cy="26" r="1.300"/></g>`],
  daily: ['#C98C14', `<path d="M15 16Q10 7 14 5Q19 9 24 5Q29 9 34 5Q38 7 33 16Z" fill="#F3EAD7"/><path d="M14 17Q3 31 10 39Q24 46 38 39Q45 31 34 17Z" fill="#F3EAD7"/><path d="M14 17Q24 21 34 17" fill="none" stroke="#C8452F" stroke-width="3" stroke-linecap="round"/><path d="M29 18Q36 21 34 27" fill="none" stroke="#C8452F" stroke-width="2" stroke-linecap="round"/><circle cx="23" cy="31" r="6.500" fill="#1D2740"/>${seam('M23 27.500a3.500 3.500 0 1 1-.1 0', '#E0A526', 1.400)}`],
  convert: ['#1D2740', `<path d="M8 27A16.500 16.500 0 0 1 35 12" fill="none" stroke="#F3EAD7" stroke-width="4" stroke-linecap="round"/><path d="M40 21A16.500 16.500 0 0 1 13 36" fill="none" stroke="#F3EAD7" stroke-width="4" stroke-linecap="round"/><path d="M31 5.500L39.500 15.500L27.500 17Z" fill="#F3EAD7"/><path d="M17 42.500L8.500 32.500L20.500 31Z" fill="#F3EAD7"/><g transform="translate(14.200 14.200) scale(.465)">${ORB}</g>`],
  invite: ['#5D7738', `<circle cx="17" cy="16" r="7" fill="#F3EAD7"/><path d="M5 40Q5 26 17 26Q29 26 29 40Z" fill="#F3EAD7"/>${seam('M8.500 37.200Q9.500 29 17 29Q24.500 29 25.500 37.200', '#1D2740')}<path d="M36.500 15V29M29.500 22H43.500" stroke="#E0A526" stroke-width="4.600" stroke-linecap="round"/>`],
  emotes: ['#BF5F32', `<circle cx="25" cy="9.500" r="6" fill="#F3EAD7"/><path d="M18.500 19H31.500L30 32H20Z" fill="#F3EAD7" stroke="#F3EAD7" stroke-width="4" stroke-linejoin="round"/><path d="M18.500 20.500L9 25L6 14M31.500 20.500L41 14L43 4.500M21.500 32L19 43.500H14M28.500 32L38 36L36 43.500" fill="none" stroke="#F3EAD7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${seam('M20.500 26.500H29.800', '#C8452F', 2)}`],
  owner: ['#4A3340', `<path d="M7 38L5 14L16 23L24 8L32 23L43 14L41 38Z" fill="#E0A526"/>${seam('M10.500 34.500L9.200 21.500M37.500 34.500L38.800 21.500M10.500 34.500H37.500', '#6B430A')}<circle cx="24" cy="27" r="3.600" fill="#C8452F"/>`],
};
const MENUS = [['shop', 'Shop'], ['inventory', 'Inventory'], ['settings', 'Settings'], ['daily', 'Daily Rewards', 'Daily'], ['convert', 'Convert'], ['invite', 'Invite'], ['emotes', 'Emotes'], ['owner', 'Owner']];
// a scrap of felt cut with pinking shears: n teeth a side, none two alike
function scrap(i, s = 64, n = 11) {
  let r = i * 7919 + 13; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647 - .5), a = 3.5, L = s - 2 * a, p = [];
  for (let side = 0; side < 4; side++) for (let k = 0; k < n * 2; k++) { const u = a + L * k / (n * 2) + rnd() * .7, v = (k % 2 ? 0 : 2.7) + a - 2.7 + rnd() * .8; p.push([[u, v], [s - v, u], [s - u, s - v], [v, s - u]][side].map(x => x.toFixed(1)).join(' ')); }
  return 'M' + p.join('L') + 'Z';
}
const patch = (id, i) => svg(64, 64, `<path d="${scrap(i)}" fill="#000" opacity=".34" transform="translate(0 2.200)"/><path d="${scrap(i)}" fill="${ICONS[id][0]}"/><path d="${scrap(i)}" fill="url(#sfu-felt)"/><rect x="7.500" y="7.500" width="49" height="49" rx="5" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.800" stroke-dasharray="4.400 2.800" transform="translate(0 .9)"/><rect x="7.500" y="7.500" width="49" height="49" rx="5" fill="none" stroke="#F3EAD7" stroke-opacity=".9" stroke-width="1.700" stroke-dasharray="4.400 2.800"/><g transform="translate(10.500 11.500) scale(.9)"><g transform="translate(0 1.400)" opacity=".28" filter="url(#sfu-flat)">${ICONS[id][1]}</g>${ICONS[id][1]}</g>`, 'sfu-patch');
function pouch(c, d, open, shards) {   // a bag with a drawstring, 120 x 134
  const what = shards ? [[38, 14, -18], [62, 6, 8], [80, 18, 24]].map(([x, y, a]) => `<g transform="translate(${x - 18} ${y}) rotate(${a} 21 21) scale(.86)">${SHARD}</g>`).join('') : `<g transform="translate(20 5) rotate(-12 30 40) scale(.52)">${handArt('default')}</g><g transform="translate(52 6) rotate(14 30 40) scale(.48)">${handArt('twin')}</g>`;
  return svg(120, 134, `${open ? `<path d="M20 52Q14 34 22 28Q60 18 98 28Q106 34 100 52Z" fill="${d}"/>${what}` : `<path d="M29 53Q18 32 25 24Q35 31 42 21Q52 29 60 20Q68 29 78 21Q85 31 95 24Q102 32 91 53Z" fill="${c}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/><path d="M42 24Q45 40 44 50M60 24V51M78 24Q75 40 76 50" fill="none" stroke="${d}" stroke-width="1.600" opacity=".7"/>`}
    <path d="M${open ? '17 50Q60 66 103 50' : '28 53Q60 60 92 53'}C116 78 118 124 60 125C2 124 4 78 ${open ? '17 50' : '28 53'}Z" fill="${c}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M36 60Q26 78 25 94M50 62Q46 74 46 84M84 60Q95 78 96 94M70 62Q74 74 74 82" fill="none" stroke="${d}" stroke-width="1.600" stroke-linecap="round" opacity=".6"/><path d="M96 74Q106 114 62 121Q98 108 90 70Z" fill="${d}" opacity=".25"/>
    <path d="M${open ? '18 52Q60 69 102 52' : '29 54Q60 62 91 54'}" fill="none" stroke="#F3EAD7" stroke-width="3.400" stroke-linecap="round"/><path d="M${open ? '18 52Q60 69 102 52' : '29 54Q60 62 91 54'}" fill="none" stroke="#A8865A" stroke-width="3.400" stroke-dasharray="1.500 3"/>
    ${open ? '' : '<path d="M60 59Q46 46 42 58Q44 66 60 59Q74 46 78 58Q76 66 60 59M60 59Q54 72 49 76M60 59Q66 72 72 75" fill="none" stroke="#F3EAD7" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>'}
    <path d="M44 86L77 84L79 111L45 113Z" fill="#F3EAD7"/>${seam('M47 89L74.500 87.500L76 108.500L48 110Z', '#1D2740', 1.300)}<g transform="translate(51.500 ${shards ? 88.500 : 88}) scale(${shards ? .48 : .185})">${shards ? SHARD : handArt('default')}</g>`, 'sfu-pouch');
}
function crate() {   // 260 x 240: tied up, with a lid that lifts
  const wood = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.500" fill="${c}"/><path d="M${x + 6} ${y + h * .3}Q${x + w * .4} ${y + h * .18} ${x + w - 8} ${y + h * .34}M${x + 14} ${y + h * .66}Q${x + w * .55} ${y + h * .8} ${x + w - 16} ${y + h * .62}" fill="none" stroke="#5A3B20" stroke-width="1.300" opacity=".45"/><path d="M${x} ${y + h - 1}H${x + w}" stroke="#3B2413" stroke-width="2" opacity=".75"/><path d="M${x} ${y + 1}H${x + w}" stroke="#E9C894" stroke-width="1.400" opacity=".55"/>`;
  const rope = (d, cls) => `<g class="${cls}" fill="none" stroke-linecap="round"><path d="${d}" stroke="#4A3018" stroke-width="8.500" opacity=".35" transform="translate(1.500 2.500)"/><path d="${d}" stroke="#D9BC84" stroke-width="7"/><path d="${d}" stroke="#A07C44" stroke-width="7" stroke-dasharray="1.800 4.200"/></g>`;
  const post = x => `<rect x="${x}" y="86" width="22" height="122" rx="1.500" fill="#9A6B3C"/><path d="M${x + 7} 90Q${x + 5} 140 ${x + 8} 204M${x + 15} 92Q${x + 17} 150 ${x + 14} 202" fill="none" stroke="#5A3B20" stroke-width="1.200" opacity=".5"/><path d="M${x + 1} 86V208" stroke="#E9C894" stroke-width="1.400" opacity=".5"/><path d="M${x + 21} 86V208" stroke="#3B2413" stroke-width="1.800" opacity=".6"/>${[98, 146, 196].map(y => `<circle cx="${x + 11}" cy="${y}" r="2.600" fill="#3E3A38"/><circle cx="${x + 10.200}" cy="${y - .8}" r="1" fill="#B9B2A8"/>`).join('')}`;
  return svg(260, 240, `<ellipse cx="130" cy="212" rx="112" ry="11" fill="#000" opacity=".28"/><path d="M38 88L70 60H190L222 88Z" fill="#1E130B"/><path d="M70 60H190L186 70H74Z" fill="#4A3018"/>
    ${wood(38, 86, 184, 39, '#B98350')}${wood(38, 126, 184, 40, '#A9743F')}${wood(38, 167, 184, 41, '#B27C48')}<g transform="translate(101 116) scale(.58)" opacity=".34" filter="url(#sfu-flat)">${handArt('default')}</g>${post(36)}${post(202)}
    ${rope('M130 92V206', 'c-rope')}${rope('M36 148H224', 'c-rope c-rope2')}
    <g class="c-lid"><path d="M28 82L64 50H196L232 82Z" fill="#C2905A"/><path d="M52 60.500H208M40 71H220" stroke="#5A3B20" stroke-width="1.600" opacity=".55"/><path d="M70 54Q120 57 186 54M60 66Q130 64 196 67M44 77Q130 74 214 77" fill="none" stroke="#5A3B20" stroke-width="1" opacity=".4"/>${wood(28, 82, 204, 17, '#A9743F')}<circle cx="40" cy="90" r="2.600" fill="#3E3A38"/><circle cx="220" cy="90" r="2.600" fill="#3E3A38"/></g>
    ${rope('M130 51V98', 'c-rope c-top')}<g class="c-bow" fill="none" stroke-linecap="round" stroke-linejoin="round"><path pathLength="100" d="M130 88Q106 62 97 82Q96 100 130 88Q156 62 164 82Q164 100 130 88M130 88Q120 108 107 115M130 88Q142 108 156 113" stroke="#4A3018" stroke-width="7.500" opacity=".3" transform="translate(1.500 2.500)"/><path pathLength="100" d="M130 88Q106 62 97 82Q96 100 130 88Q156 62 164 82Q164 100 130 88M130 88Q120 108 107 115M130 88Q142 108 156 113" stroke="#D9BC84" stroke-width="6"/><circle cx="130" cy="88" r="5.500" fill="#B08C52" stroke="none"/></g>`, 'sfu-crate');
}

// ---------- a slap effect on a flat canvas ----------
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
const blob = (g, r) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
const leaf = (g, r, w) => { g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * w, r, 0); g.quadraticCurveTo(0, r * w, -r, 0); g.fill(); };
// n pieces, their colours and size, how fast they leave, what pulls them down, how much they slow, and how one is drawn (k: 0 to 1, its life)
const FX = {
  dust: { n: 26, c: ['#CDBFA6', '#A89A84', '#E4D8C0'], r: [15, 32], v: [70, 350], g: -8, drag: 2.6, draw(g, p, k) { g.globalAlpha = (1 - k) * .55; blob(g, p.r * (.5 + k)); } },
  feathers: { n: 15, c: ['#FBF6EA', '#DDE5E8', '#E9DCC3'], r: [16, 26], v: [70, 240], g: 34, drag: 2.4, sway: 30, draw(g, p) { leaf(g, p.r, .55); g.strokeStyle = '#8C8474'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-p.r * 1.25, 0); g.lineTo(p.r * .8, 0); for (let i = -2; i < 3; i++) { g.moveTo(i * p.r * .25, 0); g.lineTo(i * p.r * .25 + 5, i % 2 ? 4 : -4); } g.stroke(); } },
  leaves: { n: 20, c: ['#6E8B45', '#E0A526', '#B9562F', '#8FA85A'], r: [10, 17], v: [80, 270], g: 70, drag: 2, sway: 22, draw(g, p) { g.scale(1, .45 + .55 * Math.abs(Math.cos(p.a * 1.3))); leaf(g, p.r, .95); g.strokeStyle = 'rgba(40,30,10,.5)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-p.r * 1.35, 0); g.lineTo(p.r * .7, 0); g.stroke(); } },
  bubbles: { n: 22, c: ['#8FD0CC'], r: [6, 21], v: [60, 350], g: -60, drag: 2.2, sway: 12, draw(g, p, k) { g.globalAlpha = Math.min(1, (1 - k) * 2.4) * .9; g.rotate(-p.a); g.lineWidth = 2; g.strokeStyle = '#3E9D97'; g.fillStyle = 'rgba(170,225,222,.28)'; g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, p.r * .66, 3.5, 4.5); g.stroke(); } },
  confetti: { n: 54, c: ['#C8452F', '#2F8F86', '#E0A526', '#1D2740', '#F3EAD7', '#6E8B45'], r: [5, 9], v: [130, 420], g: 190, drag: 2.2, draw(g, p) { g.scale(1, Math.cos(p.a * 2.1)); g.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1); } },
  sparks: { n: 38, c: ['#FFD56B', '#F2992E', '#E8622A'], r: [2, 3.6], v: [170, 470], g: 260, drag: 1.7, draw(g, p, k) { g.rotate(Math.atan2(p.vy, p.vx) - p.a); g.globalAlpha = 1 - k; g.lineCap = 'round'; g.strokeStyle = g.fillStyle; g.lineWidth = p.r; g.beginPath(); g.moveTo(0, 0); g.lineTo(-Math.hypot(p.vx, p.vy) * .1 - 3, 0); g.stroke(); } },
  petals: { n: 26, c: ['#E9A7A2', '#F4CFC6', '#D98383'], r: [8, 14], v: [60, 230], g: 36, drag: 2.1, sway: 28, draw(g, p) { g.scale(1, .5 + .5 * Math.abs(Math.sin(p.a))); g.beginPath(); g.moveTo(-p.r, 0); g.bezierCurveTo(-p.r * .4, -p.r, p.r * .9, -p.r * .9, p.r * .7, 0); g.bezierCurveTo(p.r * .9, p.r * .9, -p.r * .4, p.r, -p.r, 0); g.fill(); } },
  ink: { n: 24, c: ['#1D2740', '#27355A', '#141B2E'], r: [6, 22], v: [90, 420], g: 40, drag: 6, draw(g, p, k) { g.globalAlpha = Math.min(1, (1 - k) * 3); g.rotate(-p.a); blob(g, p.r); g.fillRect(-p.r * .22, 0, p.r * .44, p.r * (1 + k * 2.6)); g.translate(0, p.r * (1 + k * 2.6)); blob(g, p.r * .27); } },
  thunder: { n: 9, c: ['#E0A526', '#F6D67A'], r: [70, 128], v: [0, 1], g: 0, drag: 0, life: 1.4, draw(g, p, k) { const n = 6, m = Math.min(1, k * 5) * n; g.rotate(p.i / 9 * TAU + p.s * .3 - p.a); g.globalAlpha = Math.min(1, (1 - k) * 1.6); g.lineJoin = 'miter'; for (const [c, w] of [['#1D2740', 9], [g.fillStyle, 5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(14, 0); for (let i = 1; i <= m; i++) g.lineTo(14 + p.r * i / n, i === n ? 0 : (i % 2 ? 1 : -1) * (13 - i * 1.4)); g.stroke(); } } },
  meteor: { n: 34, c: ['#E8622A', '#F2992E', '#5B4A44', '#3A3130'], r: [4, 12], v: [140, 430], g: 330, drag: 1.3, wait: .42, draw(g, p, k) { g.globalAlpha = Math.min(1, (1 - k) * 2); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.05) * p.r * (i % 2 ? 1 : .72), Math.sin(i * 1.05) * p.r); g.fill(); },
    over(g, t) { const k = Math.min(1, t / .42); if (k < 1) { const x = (1 - k) * 170, y = -(1 - k) * 210; for (let i = 14; i >= 0; i--) { g.fillStyle = i ? any(['#E8622A', '#F2992E', '#C8452F']) : '#4A3B37'; g.globalAlpha = i ? (1 - i / 15) * .7 : 1; g.beginPath(); g.arc(x + i * 8, y - i * 10, 24 - i * 1.3, 0, TAU); g.fill(); } } else { const q = Math.min(1, (t - .42) / .8); g.globalAlpha = 1 - q; g.lineWidth = 9 * (1 - q); g.strokeStyle = '#E8622A'; g.beginPath(); g.ellipse(0, 12, 30 + 130 * q, 12 + 46 * q, 0, 0, TAU); g.stroke(); } } },
};
// plays it in the middle of a canvas; at: only that moment, standing still
function burst(cv, id, at, grow = 1) {
  const f = FX[id] || FX.dust, W = cv.clientWidth || cv.width, H = cv.clientHeight || cv.height, z = Math.min(2, (window.devicePixelRatio || 1)), life = f.life || 2, wait = f.wait || 0; cv.width = W * z; cv.height = H * z;
  const g = cv.getContext('2d'), size = Math.min(W, H) / 300 * grow, ps = Array.from({ length: f.n }, (_, i) => { const a = rnd(0, TAU), v = rnd(...f.v); return { i, x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .85 - (f.g > 100 ? 90 : 0), r: rnd(...f.r), c: any(f.c), a: f.life ? 0 : rnd(0, TAU), w: f.life ? 0 : rnd(-3, 3), s: Math.random(), end: rnd(.65, 1) * life }; });
  let t = 0, raf = 0, last = performance.now();
  const step = dt => { t += dt; if (t > wait) for (const p of ps) { const d = Math.exp(-f.drag * dt); p.vx *= d; p.vy = p.vy * d + f.g * dt; p.x += (p.vx + Math.sin(t * 2.4 + p.s * 9) * (f.sway || 0)) * dt; p.y += p.vy * dt; p.a += p.w * dt; } };
  const draw = () => { g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(size, size); if (t > wait) for (const p of ps) { const k = (t - wait) / p.end; if (k >= 1) continue; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.globalAlpha = Math.min(1, (1 - k) * 2.5); f.draw(g, p, k); g.restore(); } if (f.over) { g.save(); f.over(g, t); g.restore(); } };
  if (at) { while (t < at + wait) step(1 / 60); draw(); return () => {}; }
  const loop = n => { step(Math.min(.05, (n - last) / 1000)); last = n; draw(); if (t < wait + life && cv.isConnected) raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}
const fxPics = {};   // (when an effect has no picture of its own yet)
function fxArt(id) { if (!fxPics[id]) { const c = document.createElement('canvas'); c.width = c.height = 160; try { burst(c, id, .5, id === 'thunder' ? 1.1 : 1.4); fxPics[id] = c.toDataURL('image/webp', .8); } catch (e) { fxPics[id] = ' '; } } return `<img class="sfu-pic" src="${fxPics[id]}" alt="" draggable="false">`; }

// ---------- pictures, with a drawn one for when the file can't be loaded ----------
const missing = new Set();
const pile = n => svg(140, 116, [[20, 0, -8], [2, 14, -30], [44, 12, 22], [10, 26, -60], [40, 30, 50]].slice(0, n).reverse().map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a} 50 58) scale(.86)">${handArt(n > 3 ? 'default' : a < 0 ? 'default' : 'twin')}</g>`).join(''), 'sfu-pic');
const drawn = { 'badge-frost': () => svg(100, 100, '<circle cx="50" cy="50" r="47" fill="#1D2740" stroke="#6DB0D8" stroke-width="6" stroke-dasharray="3 1.500"/><path d="M31 23L42 17L59 16L71 23L74 38L72 58L73 73L66 82L50 85L35 83L27 73L29 55L27 38Z" fill="#6DB0D8" stroke="#ECFAFF" stroke-width="1.500"/><path d="M50 27Q64 42 60 55Q57 66 50 66Q40 65 40 53Q40 47 45 43Q46 49 49 49Q53 42 50 27Z" fill="#F21212"/>', 'sfu-pic'), shard: () => svg(42, 42, SHARD, 'sfu-pic'), slaps1: () => pile(1), slaps2: () => pile(3), slaps3: () => pile(5), slaps4: () => pile(5), x2: () => svg(100, 116, `<g transform="translate(-9 2) rotate(-10 50 58)">${handArt('twin')}</g><g transform="translate(9 4) rotate(12 50 58)">${handArt('default')}</g>`, 'sfu-pic') };
function pic(name, alt = '') {
  if (!missing.has(name)) return `<img class="sfu-pic" src="${PICS}${name}.webp" alt="${esc(alt)}" data-pic="${name}" draggable="false">`;
  return drawn[name] ? drawn[name]() : name.startsWith('fx-') ? fxArt(name.slice(3)) : svg(100, 116, handArt(name), 'sfu-pic');
}

// ---------- small pieces ----------
const btn = (label, go, o = {}) => `<button type="button" class="sfu-btn ${o.cls || ''}" data-do="${go}" ${o.v !== undefined ? `data-v="${esc(o.v)}"` : ''} ${o.off ? 'disabled' : ''} ${o.name ? `aria-label="${esc(o.name)}"` : ''}><span>${label}</span></button>`;
const flip = (on, go, name, v) => `<button type="button" class="sfu-switch" role="switch" aria-checked="${!!on}" aria-label="${esc(name)}" data-do="${go}" ${v !== undefined ? `data-v="${esc(v)}"` : ''}><i></i></button>`;
const slide = (key, min, max, step, v, name, cls = '', off) => `<input type="range" ${off ? 'disabled' : ''} class="sfu-range ${cls}" data-in="${key}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${esc(name)}" style="--p:${((v - min) / Math.max(1e-9, max - min) * 100).toFixed(2)}%">`;
const find = (key, v, hint) => `<label class="sfu-find">${svg(24, 24, '<circle cx="10" cy="10" r="6.500" fill="none" stroke="currentColor" stroke-width="2.600"/><path d="M15 15L21 21" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>', 'sfu-ic')}<input type="text" data-in="${key}" value="${esc(v)}" placeholder="${hint}" aria-label="${hint}" maxlength="40" autocomplete="off" spellcheck="false"></label>`;
const day = at => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const label = (ic, text, title) => `<span class="sfu-label" title="${title}">${ic}<b>${text}</b></span>`;
const until = (at, before = '') => `<span data-until="${at || 0}" data-before="${before}"></span>`;
const none = text => `<p class="sfu-none">${text}</p>`;
const stat = (name, v, most) => `<div class="sfu-stat"><span>${name}</span><b>${lim(v)}</b><i style="--p:${v === Infinity ? 100 : Math.min(100, Math.abs(v) / most * 100)}%"></i></div>`;
// Makes the page like the new one while leaving everything that's the same alone: focus, scrolling, typing, pictures
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.nodeType === 1 && a.dataset.k !== b.dataset.k)) { a.replaceWith(b); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.dataset.own !== undefined) return;
  for (const t of [...a.attributes]) if (!b.hasAttribute(t.name)) a.removeAttribute(t.name);
  for (const t of b.attributes) if (a.getAttribute(t.name) !== t.value) { a.setAttribute(t.name, t.value); if (t.name === 'value' && a.nodeName === 'INPUT' && (a !== document.activeElement || a.type === 'range')) a.value = t.value; }
  if (a.nodeName === 'INPUT') { if (a !== document.activeElement && a.value !== b.value) a.value = b.value; return; }
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => { if (x[i]) morph(x[i], n); else a.append(n); });
  x.slice(y.length).forEach(n => n.remove());
}

// how things come and go (../ocrng/pops.js). A menu's own way in is in slapfall.css, its way out in close()
export const POPS = [
  { s: '.sfu-veil', in: false, out: false },
  { s: '.sfu-hang', in: false, out: false, page: e => { const t = e.querySelector('[role=tab][aria-selected=true]'); return t ? t.dataset.v : ''; }, body: '.sfu-board' }, { s: '.sfu-over', on: '.sfu-ticket', move: 'small', out: false },
  { s: '.sfu-drop', move: 'down' }, { s: '.sfu-tour', move: 'down' }, { s: '.sfu-prompt', move: 'small' }, { s: '.sfu-ability', move: 'up' }, { s: '.sfu-say', in: false, out: false }, { s: '.sfu-award', in: false, out: false },
  { s: '.sfu-corner', move: 'left', hud: true }, { s: '.sfu-side', move: 'left', hud: true }, { s: '.sfu-list', move: 'right', hud: true }, { s: '.sfu-count', move: 'right', hud: true }, { s: '.oc-chat', move: 'left', hud: true },
];

export function createUi({ root, act, still = false, touch = false, now = Date.now, sound = () => {} }) {
  if (!document.querySelector('link[href*="slapfall/slapfall.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./slapfall.css', import.meta.url).href; document.head.append(l); }
  if (typeof window.loadShopFonts === 'function') try { window.loadShopFonts(['nunito']); } catch (e) {}   // (Frixion's own; without it: Inter)
  const val = f => !!(typeof f === 'function' ? f() : f), calm = () => val(still) || document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let S = { me: {}, slaps: 0, pending: 0, shards: 0, gloves: ['default'], glove: 'default', effects: [], effect: null, x2: null, daily: null, orbs: null, gubby: '0', players: [], ability: null, hp: HP, settings: {} };
  let tabbed = false, menu = null, V = {}, info = null, asked = null, dead = false, before = null, stopFx = null, off = [];
  const el = document.createElement('div'); el.className = 'sfu';
  el.innerHTML = `<svg class="sfu-defs" aria-hidden="true"><defs>
      <filter id="sfu-cut" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".021" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>
      <filter id="sfu-flat"><feColorMatrix values="0 0 0 0 .06  0 0 0 0 .06  0 0 0 0 .1  0 0 0 1 0"/></filter>
      <filter id="sfu-fuzz" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.62"/></filter>
      <pattern id="sfu-felt" width="64" height="64" patternUnits="userSpaceOnUse"><rect width="64" height="64" filter="url(#sfu-fuzz)"/></pattern></defs></svg>
    <div class="sfu-hud">
      <div class="sfu-corner"><button type="button" class="sfu-menubtn" data-do="corner" aria-expanded="false" aria-haspopup="true" aria-label="Menu"><i></i><span>Menu</span></button><button type="button" class="sfu-menubtn sfu-talk" data-do="talk" aria-label="Chat"${val(touch) ? '' : ' title="Chat (/)"'}>${svg(24, 24, '<path d="M4 5.500h16v10H10l-4.500 3.500v-3.500H4z"/>')}</button><button type="button" class="sfu-menubtn sfu-talk sfu-cam" data-do="freecam" aria-label="Freecam" aria-pressed="false"${val(touch) ? '' : ' title="Freecam (P)"'}>${svg(24, 24, FREE_ICON)}</button><div class="sfu-drop" hidden>${btn('Back to the Lobby', 'lobby', { cls: 'plain' })}${btn('Leave Slapfall', 'leave', { cls: 'brick' })}</div></div>
      <nav class="sfu-side" aria-label="Menus"><button type="button" class="sfu-fold" data-do="fold" aria-label="Menus"><i></i></button><div class="sfu-patches">${MENUS.map(([id, name, short], i) => `<button type="button" data-do="open" data-v="${id}" aria-label="${name}" class="sfu-one is-${id}" style="--i:${i}">${patch(id, i + 1)}${id === 'daily' ? '<b class="sfu-pin" hidden></b>' : ''}<span>${short || name}</span></button>`).join('')}</div></nav>
      <div class="sfu-tour" hidden></div><ol class="sfu-list" aria-label="Players here"></ol>
      <div class="sfu-low"><div class="sfu-prompt" hidden></div><div class="sfu-hp" role="img" hidden><i></i></div><div class="sfu-ability" hidden></div></div>
      <div class="sfu-count"><div class="sfu-hand"></div><div class="sfu-nums"><b></b><span hidden></span></div></div>
    </div><div class="sfu-room" hidden></div><div class="sfu-says" role="status" aria-live="polite"></div><div class="sfu-awards" role="status" aria-live="polite"></div>`;
  root.append(el);
  const q = s => el.querySelector(s), room = q('.sfu-room'), says = q('.sfu-says'), was = {};
  const put = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v); } };
  const show = (node, on) => put(node.className.split(' ')[0] + '-on', on, () => { node.hidden = !on; });
  let folded; try { folded = localStorage.getItem('slapfall.side'); } catch (e) {} folded = folded === null || folded === undefined ? val(touch) : folded === '1';

  // ---------- on the screen while you play ----------
  const slaps = () => (S.slaps || 0) + (S.pending || 0), glove = () => gloveIn(S.area, S.glove) || 'default', times = () => slapsPerHit(glove(), S.x2);
  function hud() {
    el.classList.toggle('is-touch', val(touch)); el.classList.toggle('is-still', calm()); el.classList.toggle('is-folded', folded); el.classList.toggle('is-owner', !!S.owner);
    q('.sfu-fold').setAttribute('aria-expanded', String(!folded));
    const R = S.room; put('hand', pic(glove()), v => { q('.sfu-hand').innerHTML = v; }); put('n', num(R ? R.beaten : slaps()), v => { q('.sfu-nums b').textContent = v; q('.sfu-count').setAttribute('aria-label', v + (R ? ' bots slapped' : ' slaps')); });
    put('x', R ? 'Bots slapped' : times() < 2 ? '' : 'x' + times(), v => { const s = q('.sfu-nums span'); s.hidden = !v; s.textContent = v; });
    put('pin', !!(S.daily && S.daily.ready), v => { q('.sfu-pin').hidden = !v; });
    const hp = Math.max(0, Math.min(HP, S.hp ?? HP)); show(q('.sfu-hp'), hp < HP); put('hp', hp, v => { const h = q('.sfu-hp'); h.style.setProperty('--p', v / HP * 100 + '%'); h.setAttribute('aria-label', `Health ${Math.round(v)}`); });
    const here = (S.players || []).filter(p => !p.area || !S.area || (p.area === S.area && (!R || p.room === R.of))).sort((a, b) => b.slaps - a.slaps), most = val(touch) ? 4 : 8;
    put('list', here.slice(0, most).map(p => `<li class="${p.uid === S.me.uid ? 'is-me' : ''}"><span>${esc(p.name)}</span><b>${num(p.slaps)}</b></li>`).join('') + (here.length > most ? `<li class="is-more">${here.length - most} more</li>` : ''), v => { q('.sfu-list').innerHTML = v; });
    tick();
  }
  const THREAD = `<svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7H198" stroke="#000" stroke-opacity=".4" stroke-width="3" stroke-dasharray="9 5" transform="translate(0 1.500)"/><path d="M2 7H198" stroke="currentColor" stroke-width="3" stroke-dasharray="9 5"/></svg>`;
  const NEEDLE = svg(58, 26, '<path d="M2 13C8 3 14 23 21 12C24 8 26 9 29 12" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/><path d="M27 14.500L55 11.200" stroke="#0E1424" stroke-width="4.600" stroke-linecap="round" opacity=".5"/><path d="M27 14L55 11" stroke="#E8E6DF" stroke-width="2.800" stroke-linecap="round"/><path d="M29 13.700L34 13.200" stroke="#59606E" stroke-width="1.200" stroke-linecap="round"/>', 'sfu-needle');
  function tick() {
    if (dead) return; const t = now(), a = S.ability, box = q('.sfu-ability'), ice = !!a && a.frozen > t, cold = ice || (glove() === 'overkill' && S.outUntil > t), rest = ice ? a.frozen - t : cold ? S.outUntil - t : a && a.until > t ? a.until - t : 0, name = ice ? 'Frozen' : cold ? 'OVERKILL is out' : a ? a.name : '';
    let of = ice ? FROZEN : cold ? 12000 : (a && a.of) || 1; if (of < 1000) of *= 1000;
    show(box, !!a || cold);
    if (a || cold) {
      put('ab', [name, rest > 0, !!(a && a.on), cold].join('|'), () => { box.className = 'sfu-ability' + (cold ? ' is-cold' : '') + (rest > 0 ? ' is-waiting' : '') + (a && a.on ? ' is-on' : ''); box.innerHTML = `<div class="sfu-abname">${cold || val(touch) || (a && a.passive) ? '' : '<kbd>E</kbd>'}<span>${esc(name)}</span><b></b></div>${!cold && a.second ? `<div class="sfu-abname is-second">${val(touch) ? '' : '<kbd>E</kbd>'}<span>${esc(a.second)}</span></div>` : ''}<div class="sfu-thread">${THREAD}${NEEDLE}</div>`; });
      put('abn', rest > 0 ? String(Math.ceil(rest / 1000)) : '', v => { box.querySelector('b').textContent = v; }); if (rest > 0) box.style.setProperty('--p', Math.min(100, rest / of * 100).toFixed(1) + '%');
    }
    for (const n of el.querySelectorAll('[data-until]')) { const s = n.dataset.before + clock(n.dataset.until - t); if (n.textContent !== s) n.textContent = s; }
  }
  function band() {
    const box = q('.sfu-tour'), i = info; show(box, !!i); if (!i) return;
    const p = i.prize ? sum(i.prize) : [], prize = p.length ? `<span class="sfu-prize">${i.prize.slaps ? `${slapIc}<b>${num(i.prize.slaps)}</b>` : ''}${i.prize.shards ? `${shardIc}<b>${num(i.prize.shards)}</b>` : ''}</span>` : '';
    const html = i.phase === 'over' ? `<div><b>${i.winner ? esc(i.winner) + ' won the tournament' : 'Nobody won the tournament'}</b></div>${i.winner ? prize : ''}`
      : i.phase === 'on' ? `<div><b>Tournament</b><small>${num(i.left)} ${i.left === 1 ? 'player' : 'players'} left</small></div>${prize}${i.me === 'in' ? '' : btn('Leave', 'tourOff', { cls: 'plain small' })}`
        : `<div><b>Tournament in ${until(i.startsAt)}</b><small>${num(i.joined || 0)} joined${(i.joined || 0) < TOUR.min ? `, ${TOUR.min} needed` : ''}</small></div>${prize}${i.me === 'in' ? btn('Joined', 'tourOff', { cls: 'moss small', name: 'Joined. Leave the tournament' }) : btn('Join', 'tourOn', { cls: 'small' })}`;
    put('tour', html, v => { const n = document.createElement('div'); n.className = box.className; n.innerHTML = v; morph(box, n); box.hidden = false; }); tick();
  }
  function say(text, kind) {
    if (!text || dead) return; const old = [...says.children].find(n => n.dataset.t === String(text)); if (old) old.remove();
    while (says.children.length > (menu ? 0 : 2)) says.firstChild.remove();
    const n = document.createElement('div'); n.className = 'sfu-say' + (kind ? ' is-' + kind : ''); n.dataset.t = text; n.innerHTML = `<span>${esc(text)}</span>`; says.append(n);
    setTimeout(() => { n.classList.add('is-going'); setTimeout(() => n.remove(), calm() ? 0 : 260); }, 2600 + String(text).length * 35);
  }
  // a badge you just got: its patch falls onto a strip of cloth, and the strip rolls up again
  function badge(b) {
    if (dead) return; const n = document.createElement('div'); n.className = 'sfu-award'; n.innerHTML = `<div class="sfu-awardcloth"><small>Badge earned</small><b>${esc(b.name)}</b>${b.glove ? `<span>You unlocked ${esc(GLOVE[b.glove].name)}.</span>` : ''}</div><div class="sfu-awardpic">${pic('badge-' + b.id)}</div>`;
    q('.sfu-awards').append(n); setTimeout(() => { n.classList.add('is-going'); setTimeout(() => n.remove(), calm() ? 0 : 420); }, 7000);
  }
  function hit(n = 1) {
    const box = q('.sfu-count'); if (calm()) return;
    const t = document.createElement('i'); t.className = 'sfu-plus'; t.textContent = '+' + n; t.style.setProperty('--x', rnd(-16, 16).toFixed(0) + 'px'); box.append(t); setTimeout(() => t.remove(), 900);
    const h = q('.sfu-hand'); h.classList.remove('is-hit'); void h.offsetWidth; h.classList.add('is-hit');
  }
  function prompt(p) {
    asked = p; const box = q('.sfu-prompt'); show(box, !!p); if (!p) return;
    put('prompt', (p.keys || [[p.key, p.text]]).map(([k, t]) => `${val(touch) || !k ? '' : `<kbd>${esc(k)}</kbd>`}<span>${esc(t)}</span>`).join(''), v => { box.innerHTML = v; });
  }

  // ---------- the menus ----------
  const has = id => (S.gloves || []).includes(id), hasFx = id => (S.effects || []).includes(id), enough = price => Number(String(S.gubby || 0).replace(/,/g, '')) >= Number(price), busy = k => V.busy === k;
  const coin = v => (window.gubbyText ? gubbyText(gubbyUnitsFrom(v)).replace(/ Gubbys$/, '') : String(v));   // (in dollars, or the exact amount: a switch in Frixion's settings)
  const price = i => btn(`${gubbyIc}${esc(coin(i.gubby))}`, 'buy', { v: i.id, cls: 'brick price', name: `Buy ${i.name} for ${coin(i.gubby)} in Gubbycoin` });
  const clasp = text => `<div class="sfu-clasp"><i></i><span>${text}</span></div>`;
  const VIEWS = {
    shop() {
      const o = ITEM.overkill, x = ITEM.x2, gh = ITEM.spectator, G = GLOVE.spectator, packs = SHOP.filter(i => i.slaps);
      return { tags: label(slapIc, num(slaps()), 'Slaps'), body: `
        <section class="sfu-part"><div class="sfu-parthead"><h3>Gubbycoin</h3>${label(gubbyIc, esc(coin(S.gubby || '0')), 'Your Gubbycoin')}</div><div class="sfu-paid">
          <article class="sfu-hide"><div class="sfu-big">${pic('overkill', 'OVERKILL')}</div><div class="sfu-hidetext"><h4>OVERKILL</h4><p>${esc(GLOVE.overkill.text)}</p><dl><div><dt>Power</dt><dd>${lim(GLOVE.overkill.power)}</dd></div><div><dt>Speed</dt><dd>${lim(GLOVE.overkill.speed)}</dd></div><div><dt>Ability</dt><dd>${esc(GLOVE.overkill.ability)}</dd></div></dl>${has('overkill') ? '<div class="sfu-have">Owned</div>' : price(o)}</div></article>
          <article class="sfu-wool"><div class="sfu-mid">${pic('x2', 'x2 Slaps')}</div><div><h4>${esc(x.name)}</h4><p>${esc(x.text)}</p>${S.x2 === 'pass' ? '<div class="sfu-have">Owned</div>' : S.x2 === 'plan' ? '<div class="sfu-have">Included in your plan</div>' : price(x)}</div></article>
          <article class="sfu-wool sfu-mist"><div class="sfu-mid">${pic('spectator', 'SPECTATOR')}</div><div><h4>SPECTATOR</h4><p>${esc(words(G))}</p><dl><div><dt>Power</dt><dd>${lim(G.power)}</dd></div><div><dt>Speed</dt><dd>${lim(G.speed)}</dd></div><div><dt>Abilities</dt><dd>${esc(G.ability)}, ${esc(G.second)}</dd></div></dl>${has('spectator') ? '<div class="sfu-have">Owned</div>' : price(gh)}</div></article>
          <div class="sfu-shelf">${packs.map((p, i) => `<article class="is-${i + 1}"><div>${pic('slaps' + (i + 1), p.name)}</div><h4>${esc(p.name)}</h4>${price(p)}</article>`).join('')}<i class="sfu-plank"></i></div>
        </div></section>
        <section class="sfu-part is-shards"><div class="sfu-parthead"><h3>Shards</h3>${label(shardIc, num(S.shards), 'Your Shards')}</div><div class="sfu-cratebox">
          <div class="sfu-buycrate">${crate()}<h4>${CRATE.name}</h4>${btn(busy('crate') ? 'Opening' : `Open ${shardIc}${CRATE.price}`, 'crate', { cls: 'cream', name: `Open for ${CRATE.price} Shards` })}<p>One slap effect. If you already have it, you get ${CRATE.again} Shards back.</p></div>
          <ul class="sfu-odds">${EFFECTS.map(e => `<li class="${hasFx(e.id) ? 'is-mine' : ''}">${pic('fx-' + e.id)}<div><b>${e.name}</b><small class="t-${e.tier}">${e.tier}${hasFx(e.id) ? ', owned' : ''}</small></div><strong>${e.odds}%</strong></li>`).join('')}</ul></div></section>` };
    },
    // (every tab keeps the order its things were dragged into)
    inventory() {
      const tab = V.tab || 'gloves', mineAt = orderAt(tab), inOrder = (list, k) => sorted(mineAt, list, x => k + x.id), s = (V.find || '').trim().toLowerCase(), hit = n => !s || n.toLowerCase().includes(s), W = V.look;
      if (W && W.tab === tab) return { back: true, tags: label(slapIc, num(slaps()), 'Slaps'), body: tab === 'gloves' ? bigGlove(GLOVE[W.id]) : bigFx(EFFECT[W.id]) };
      const tabs = `<div class="sfu-tools"><div class="sfu-tabs" role="tablist">${[['gloves', 'Gloves'], ['badges', 'Badges'], ['effects', 'Effects'], ['emotes', 'Emotes']].map(([id, n]) => `<button type="button" role="tab" aria-selected="${tab === id}" data-do="tab" data-v="${id}">${n}</button>`).join('')}</div>${find('find', V.find || '', 'Search')}${reordered(mineAt) ? btn('Reset order', 'unsort', { cls: 'plain is-unsort' }) : ''}</div>`;
      let cards = '';
      if (tab === 'gloves') cards = inOrder(GLOVES, 'g-').filter(g => hit(g.name) || hit(g.ability) || hit(KINDS[g.kind])).map(g => `<article class="sfu-swatch g-${g.id} ${has(g.id) ? '' : 'is-locked'} ${S.glove === g.id ? 'is-worn' : ''}" data-k="g-${g.id}"><button type="button" class="sfu-face" data-do="look" data-v="${g.id}" aria-label="${esc(g.name)}"><small>${KINDS[g.kind]}</small><div class="sfu-mid">${pic(g.id)}</div><h4>${esc(g.name)}</h4><p><span>Power <b>${lim(g.power)}</b></span><span>Speed <b>${lim(g.speed)}</b></span></p><em>${esc(g.ability)}</em></button>${wear(g)}</article>`).join('');
      else if (tab === 'badges') cards = inOrder(BADGES, 'd-').filter(b => hit(b.name) || hit(b.text)).map(b => { const at = (S.badges || {})[b.id]; return `<article class="sfu-swatch is-badge ${at ? '' : 'is-locked'}" data-k="d-${b.id}"><div class="sfu-face"><div class="sfu-mid">${pic('badge-' + b.id)}</div><div><h4>${esc(b.name)}</h4><p>${esc(b.text)}</p>${b.glove ? `<em>Comes with ${esc(GLOVE[b.glove].name)}</em>` : ''}</div></div>${at ? `<div class="sfu-have">Earned ${day(at)}</div>` : clasp('Locked')}</article>`; }).join('');
      else if (tab === 'effects') cards = inOrder(EFFECTS, 'e-').filter(e => hit(e.name) || hit(e.tier)).map(e => `<article class="sfu-swatch is-fx t-${e.tier} ${hasFx(e.id) ? '' : 'is-locked'} ${S.effect === e.id ? 'is-worn' : ''}" data-k="e-${e.id}"><button type="button" class="sfu-face" data-do="look" data-v="${e.id}" aria-label="${e.name}"><small>${e.tier}</small><div class="sfu-mid">${pic('fx-' + e.id)}</div><h4>${e.name}</h4></button>${useFx(e)}</article>`).join('');
      else {
        const m = emotes(); if (!m) return { body: tabs + (V.emoteBad ? retry('emotesAgain', V.emoteBad) : none('Loading emotes')) };
        cards = inOrder(m.all, 'm-').filter(e => (e.owned || e.free) && hit(e.name)).map(e => { const on = m.ring.includes(e.id); return `<article class="sfu-swatch is-emote" data-k="m-${esc(e.id)}"><div class="sfu-face"><div class="sfu-mid">${emotePic(e)}</div><h4>${esc(e.name)}</h4></div><label class="sfu-inring">In the ring${flip(on, 'ring', `${e.name} in the ring`, e.id)}</label></article>`; }).join('');
      }
      return { tags: label(slapIc, num(slaps()), 'Slaps') + (tab === 'effects' ? label(shardIc, num(S.shards), 'Shards') : ''), body: tabs + (cards ? `<div class="sfu-board is-${tab}">${cards}</div>` : none(s ? 'Nothing found' : 'No emotes yet')) };
    },
    settings() {
      const s = { sound: .8, music: .5, shake: true, camera: 1, graphics: 'medium', names: true, shiftLock: true, ...S.settings }, row = (name, c) => `<div class="sfu-row"><span>${name}</span>${c}</div>`, pct = v => `<output>${Math.round(v * 100)}%</output>`;
      return { body: `<div class="sfu-rows">${row('Sound', slide('set:sound', 0, 1, .05, s.sound, 'Sound') + pct(s.sound))}${row('Music', slide('set:music', 0, 1, .05, s.music, 'Music') + pct(s.music))}${row('Camera Speed', slide('set:camera', .2, 3, .1, s.camera, 'Camera Speed') + pct(s.camera))}
        ${row('Graphics', `<div class="sfu-pick" role="radiogroup" aria-label="Graphics">${LEVELS.map(v => `<button type="button" role="radio" aria-checked="${s.graphics === v}" data-do="graphics" data-v="${v}">${LEVEL_NAMES[v]}</button>`).join('')}</div>`)}
        ${shakeWanted() ? row('Screen Shake', flip(s.shake, 'set', 'Screen Shake', 'shake')) : ''}${row('Show Names', flip(s.names, 'set', 'Show Names', 'names'))}${row('Shift Lock', flip(s.shiftLock, 'set', 'Shift Lock', 'shiftLock'))}${row('Menu Animations', flip(s.pops, 'set', 'Menu Animations', 'pops'))}</div>` };
    },
    daily() {
      const d = S.daily || { day: 0, ready: false, nextAt: 0 }, done = d.ready || d.day || !S.daily ? d.day : DAILY.length, C = [['#C8452F', '#7F2618'], ['#2F8F86', '#195650'], ['#D9A02B', '#8D6110'], ['#6E8B45', '#435828'], ['#33446E', '#17213A']];
      return { body: `<div class="sfu-string"><svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5Q500 71 1000 5" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="4" vector-effect="non-scaling-stroke" transform="translate(0 4)"/><path d="M0 5Q500 71 1000 5" fill="none" stroke="#C9AE7C" stroke-width="4" vector-effect="non-scaling-stroke"/><path d="M0 5Q500 71 1000 5" fill="none" stroke="#8A6B3C" stroke-width="4" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/></svg>
        ${DAILY.map((r, i) => { const got = i < done, today = i === done && d.ready; return `<div class="sfu-day ${got ? 'is-got' : ''} ${today ? 'is-today' : ''}" style="--i:${i};--y:${[13, 27, 33, 27, 13][i]}px"><i class="sfu-peg"></i><div class="sfu-bag">${pouch(...C[i % 5], today, !r.slaps)}${got ? '<b class="sfu-stamp">Collected</b>' : ''}</div><h4>Day ${i + 1}</h4><p>${sum(r).join('<br>')}</p>${today ? btn(busy('daily') ? 'Collecting' : 'Collect', 'daily', {}) : ''}</div>`; }).join('')}</div>
        ${d.ready ? '' : `<p class="sfu-next">Next reward in ${until(d.nextAt)}</p>`}` };
    },
    convert() {
      const o = S.orbs || { left: 0, cap: 0, resetsAt: 0 }, most = Math.max(0, Math.min(S.slaps || 0, o.left)), n = Math.min(most, V.n ?? Math.min(most, 100));
      return { body: `<p class="sfu-rate">1 Slap = 1 Orb</p><div class="sfu-swap"><div class="is-from">${pic('default')}<b>${num(n)}</b><span>${Math.floor(n) === 1 ? 'Slap' : 'Slaps'}</span></div><svg viewBox="0 0 120 60" class="sfu-stretch" aria-hidden="true"><path d="M0 22H120M0 38H120" stroke="#1D2740" stroke-width="3" stroke-dasharray="9 6" stroke-linecap="round"/></svg><div class="is-to">${svg(42, 42, ORB, 'sfu-pic')}<b>${num(n)}</b><span>${Math.floor(n) === 1 ? 'Orb' : 'Orbs'}</span></div></div>
        ${slide('n', 0, Math.max(1, most), 1, n, 'Slaps to convert', 'is-tape', !most)}<div class="sfu-amount"><input type="text" inputmode="numeric" data-in="ntext" value="${n}" maxlength="9" aria-label="Slaps to convert" ${most ? '' : 'disabled'}>${btn('Max', 'max', { cls: 'plain', off: !most })}${btn(busy('convert') ? 'Converting' : 'Convert', 'convert', { off: !n })}</div>
        <dl class="sfu-facts"><div><dt>Your slaps</dt><dd>${num(S.slaps)}</dd></div><div><dt>Orbs left today</dt><dd>${num(o.left)} of ${num(o.cap)}</dd></div>${o.left ? '' : `<div><dt>Limit resets in</dt><dd>${until(o.resetsAt)}</dd></div>`}</dl><p class="sfu-note">Gloves you unlocked stay unlocked.</p>` };
    },
    invite() {
      const s = (V.find || '').trim().toLowerCase(), l = V.friends && V.friends.filter(f => !s || f.name.toLowerCase().includes(s)).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
      return { body: find('find', V.find || '', 'Search friends') + (!l ? (V.friendsBad ? retry('friendsAgain', V.friendsBad) : none('Loading friends')) : !l.length ? none(s ? 'Nothing found' : 'No friends yet') : `<ul class="sfu-friends">${l.map(f => { const sent = (invited.get(f.uid) || 0) > now(); const at = (S.players || []).find(p => p.uid === f.uid), room = at && at.area === 'bots' && !(S.room && S.room.of === at.room); return `<li data-k="f-${esc(f.uid)}" class="${f.online ? 'is-online' : ''}">${face(f)}<div><b>${esc(f.name)}</b><small>${at ? AREAS[at.area] || 'Online' : f.online ? 'Online' : 'Offline'}</small></div>${room ? btn('Join', 'joinRoom', { v: f.uid, cls: 'small', name: `Join ${f.name}'s BOT MODE` }) : ''}${btn(sent ? 'Invited' : busy('i-' + f.uid) ? 'Inviting' : 'Invite', 'invite', { v: f.uid, cls: sent ? 'moss small' : 'small', off: sent, name: `Invite ${f.name}` })}</li>`; }).join('')}</ul>`) };
    },
    emotes() {
      const m = emotes(); if (!m) return { body: V.emoteBad ? retry('emotesAgain', V.emoteBad) : none('Loading emotes') };
      const at = V.at !== undefined && m.ring[V.at] ? m.all.find(e => e.id === m.ring[V.at]) || { name: m.ring[V.at], id: m.ring[V.at] } : null, mine = m.all.filter(e => e.owned || e.free), buy = m.all.filter(e => !e.owned && !e.free);
      return { body: `<div class="sfu-emotes"><div class="sfu-ringside"><div class="sfu-ring"><div data-own class="sfu-ringhost"></div><div class="sfu-hub">${at ? `<b>${esc(at.name)}</b>${btn('Remove', 'unring', { cls: 'brick small' })}` : `<b class="is-n">${m.ring.length} of ${RING_PLACES}</b>`}</div></div>${act.emoteRing ? btn(`Open the Ring${val(touch) ? '' : ' <kbd>.</kbd>'}`, 'playRing', { cls: 'plain' }) : ''}</div>
        <div class="sfu-emotelist"><h3>Your Emotes</h3>${mine.length ? `<div class="sfu-chips">${mine.map(e => { const on = m.ring.includes(e.id); return `<button type="button" class="sfu-chip ${on ? 'is-on' : ''}" data-k="c-${esc(e.id)}" data-do="ring" data-v="${esc(e.id)}" aria-pressed="${on}">${emotePic(e)}<span>${esc(e.name)}</span>${on ? `<b>${(m.ring.indexOf(e.id) + 1) % 10}</b>` : ''}</button>`; }).join('')}</div>` : none('No emotes yet')}
        ${buy.length ? `<h3>Buy with Orbs</h3><div class="sfu-chips">${buy.map(e => `<button type="button" class="sfu-chip is-buy" data-k="b-${esc(e.id)}" data-do="buyEmote" data-v="${esc(e.id)}" aria-label="${e.coming ? `${esc(e.name)} is on its way` : `Buy ${esc(e.name)} for ${num(e.price)} Orbs`}" ${e.coming ? 'disabled' : ''}>${emotePic(e)}<span>${esc(e.name)}</span><em>${e.coming ? 'On its way' : orbIc + num(e.price)}</em></button>`).join('')}</div>` : ''}</div></div>` };
    },
    owner() {
      const p = V.who, here = (S.players || []).slice(0, 12), n = Math.floor(Number(V.amount) || 0), bots = S.bots || [], bot = V.bot || 'default', how = V.bots || 1;
      return { body: `<form class="sfu-tools" data-form="find">${find('who', V.whoText || '', 'Username')}<button type="submit" class="sfu-btn"><span>${busy('find') ? 'Finding' : 'Find'}</span></button></form>
        ${here.length ? `<div class="sfu-here">${here.map(x => `<button type="button" data-do="who" data-v="${esc(x.uid)}" class="${p && p.name === x.uid ? 'is-on' : ''}">${esc(x.name)}</button>`).join('')}</div>` : ''}
        ${p ? `<div class="sfu-person" data-k="p-${esc(p.name)}"><div class="sfu-personhead"><h3>${esc(p.name)}</h3>${label(slapIc, num(p.slaps), 'Slaps')}${label(shardIc, num(p.shards), 'Shards')}</div>
          <div class="sfu-ownslaps"><b>Slaps</b><input type="text" inputmode="numeric" data-in="amount" value="${esc(V.amount || '')}" placeholder="0" maxlength="16" aria-label="Slaps">${btn('Give', 'own', { v: 'giveSlaps', off: !n })}${btn('Remove', 'own', { v: 'removeSlaps', off: !n, cls: 'brick' })}${btn('Set', 'own', { v: 'setSlaps', off: !/^\d+$/.test(V.amount || ''), cls: 'plain' })}</div>
          <ul class="sfu-owngloves">${GLOVES.map(g => `<li>${pic(g.id)}<span>${esc(g.name)}</span>${g.cost || g.kind !== 'slaps' ? flip((p.gloves || []).includes(g.id), 'ownGlove', `${g.name} for ${p.name}`, g.id) : '<small>Always</small>'}</li>`).join('')}</ul>
          <div class="sfu-reset"><b>Reset progress</b>${V.reset === undefined ? btn('Reset', 'askReset', { cls: 'brick' }) : `<label>Type ${esc(p.name)} to reset all of their progress.<input type="text" data-in="reset" value="${esc(V.reset)}" autocomplete="off" spellcheck="false" maxlength="40"></label>${btn('Cancel', 'noReset', { cls: 'plain' })}${btn('Reset', 'own', { v: 'reset', cls: 'brick', off: V.reset.trim().toLowerCase() !== p.name.toLowerCase() })}`}</div></div>` : ''}
        ${act.owner && act.owner.summon ? `<div class="sfu-bot" data-k="bot"><div class="sfu-bothead"><div><h3>Bots</h3><p>They attack whoever is closest to them. ${bots.length} of ${BOTS.own} are out.</p></div><div class="sfu-pick" role="radiogroup" aria-label="How many bots">${[1, 2, 3, 5, 10].map(v => `<button type="button" role="radio" aria-checked="${v === how}" data-do="botN" data-v="${v}">${v}</button>`).join('')}</div>${btn(busy('bot') ? 'Summoning' : 'Summon', 'botOn', { off: bots.length >= BOTS.own, name: `Summon ${how} ${how === 1 ? 'bot' : 'bots'}` })}</div>
          <div class="sfu-chips" role="radiogroup" aria-label="The bots' glove">${[{ id: 'random', name: 'Random' }, ...GLOVES.filter(g => g.speed)].map(g => `<button type="button" role="radio" class="sfu-chip ${g.id === bot ? 'is-on' : ''}" data-k="bot-${g.id}" data-do="botGlove" data-v="${g.id}" aria-checked="${g.id === bot}">${g.id === 'random' ? DICE : pic(g.id)}<span>${esc(g.name)}</span></button>`).join('')}</div>
          ${bots.length ? `<ul class="sfu-owngloves">${bots.map(b => `<li data-k="b-${b.i}">${pic(b.glove)}<span>${esc(b.name)}<small>${esc(AREAS[b.area])}</small></span>${btn('Remove', 'botOff', { v: b.i, cls: 'plain small', name: `Remove ${b.name}` })}</li>`).join('')}</ul>${bots.length > 1 ? btn('Remove All', 'botsOff', { cls: 'brick' }) : ''}` : ''}</div>` : ''}` };
    },
  };
  const retry = (go, text) => `<div class="sfu-none">${esc(text)}${btn('Try Again', go, { cls: 'plain small' })}</div>`;
  const face = f => (f.pic ? `<img class="sfu-face1" src="${esc(f.pic)}" alt="">` : `<i class="sfu-face1" style="--h:${['#B23A26', '#24746C', '#1D2740', '#5D7738', '#9A6A10'][[...f.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]}">${esc([...f.name][0] || '')}</i>`);
  const DICE = svg(48, 48, '<rect x="8" y="8" width="32" height="32" rx="7" fill="none" stroke="currentColor" stroke-width="4"/><g fill="currentColor"><circle cx="17" cy="17" r="3.4"/><circle cx="31" cy="17" r="3.4"/><circle cx="24" cy="24" r="3.4"/><circle cx="17" cy="31" r="3.4"/><circle cx="31" cy="31" r="3.4"/></g>', 'sfu-pic');
  const FIG = svg(48, 48, '<circle cx="24" cy="11" r="6"/><path d="M24 18V30M24 21L12 13M24 21L35 28M24 30L16 43M24 30L33 42"/>', 'sfu-pic sfu-fig'), emotePic = e => (e.pic && !missing.has(e.pic) ? `<img class="sfu-pic" src="${esc(e.pic)}" alt="" data-pic="${esc(e.pic)}" draggable="false">` : FIG);
  const wear = g => (S.glove === g.id ? '<div class="sfu-have">Equipped</div>' : has(g.id) ? btn('Equip', 'wear', { v: g.id, name: `Equip ${g.name}` }) : g.kind === 'paid' ? btn('In the Shop', 'open', { v: 'shop', cls: 'brick', name: `${g.name} in the Shop` }) : g.kind === 'badge' ? btn('See the Badge', 'tab', { v: 'badges', cls: 'plain', name: `See the badge for ${g.name}` }) : clasp(slaps() < g.cost ? `${num(g.cost - slaps())} more ${g.cost - slaps() === 1 ? 'slap' : 'slaps'}` : 'Locked'));
  const useFx = e => (S.effect === e.id ? btn('In Use', 'effect', { v: '', cls: 'moss', name: `Stop using ${e.name}` }) : hasFx(e.id) ? btn('Use', 'effect', { v: e.id, name: `Use ${e.name}` }) : clasp(CRATE.name));
  const words = g => (val(touch) ? g.text.replace('press E again', 'press it again').replace(/\b([Pp])ress E\b/g, '$1ress the green button') : g.text);
  const bigGlove = g => `<div class="sfu-large" data-k="big-${g.id}"><div class="sfu-hoop g-${g.id}">${pic(g.id, g.name)}</div><div class="sfu-about"><small>${KINDS[g.kind]}</small><h3>${esc(g.name)}</h3>${stat('Power', g.power, 100)}${stat('Speed', g.speed, 32)}<dl class="sfu-facts"><div><dt>Slaps a second</dt><dd>${g.speed === Infinity ? 'No limit' : g.speed / 10}</dd></div><div><dt>${g.kind === 'badge' ? 'Badge' : 'Costs'}</dt><dd>${g.kind === 'badge' ? esc(BADGE[g.badge].name) : g.kind === 'paid' ? ITEM[g.item].gubby + ' Gubbycoin' : g.cost ? many(g.cost, 'slap') : 'Free'}</dd></div><div><dt>${g.passive ? 'Passive ability' : 'Ability'}</dt><dd>${esc(g.ability)}</dd></div>${g.second ? `<div><dt>Second ability</dt><dd>${esc(g.second)}</dd></div>` : ''}${g.cooldown ? `<div><dt>Cooldown</dt><dd>${g.cooldown} seconds</dd></div>` : ''}</dl><p>${esc(words(g))}</p>${wear(g)}</div></div>`;
  const bigFx = e => `<div class="sfu-large" data-k="big-${e.id}"><div class="sfu-hoop is-fx"><canvas data-own data-fx="${e.id}"></canvas></div><div class="sfu-about"><small class="t-${e.tier}">${e.tier}</small><h3>${e.name}</h3><dl class="sfu-facts"><div><dt>From</dt><dd>${CRATE.name}</dd></div><div><dt>Chance</dt><dd>${e.odds}%</dd></div></dl><p>Flies off whoever you slap.</p><div class="sfu-pair">${btn('Play', 'playFx', { cls: 'plain' })}${useFx(e)}</div></div></div>`;
  const askBox = a => `<div class="sfu-over" data-k="ask"><div class="sfu-ticket" role="alertdialog" aria-label="${esc(a.title)}"><i class="sfu-eyelet"></i><h3>${esc(a.title)}</h3><p>${a.html}</p>${a.short ? '<p class="is-short">You don\'t have enough Gubbycoin.</p>' : ''}<div class="sfu-pair">${btn('Cancel', 'noAsk', { cls: 'plain', off: busy('buy') })}${btn(busy('buy') ? 'Buying' : 'Buy', 'yes', { cls: 'brick', off: a.short })}</div></div></div>`;
  const crateBox = c => { const e = EFFECT[c.effect]; return `<div class="sfu-over is-crate ${c.done ? 'is-done' : ''} ${c.still ? 'is-calm' : ''}" data-k="crate${c.n}" data-do="skip"><div class="sfu-scene" role="alertdialog" aria-label="${e.name}"><canvas data-own data-crate></canvas>${crate()}<div class="sfu-won">${pic('fx-' + e.id)}</div></div><div class="sfu-result"><small class="t-${e.tier}">${e.tier}</small><h3>${e.name}</h3>${c.again ? `<p>You already have this. ${CRATE.again} Shards back.</p>` : ''}<div class="sfu-pair">${btn('Done', 'crateDone', { cls: 'plain' })}${btn(`Open ${shardIc}${CRATE.price}`, 'crate', { cls: 'cream', off: S.shards < CRATE.price, name: `Open another for ${CRATE.price} Shards` })}${S.effect === e.id ? '<div class="sfu-have">In Use</div>' : btn('Use', 'effect', { v: e.id })}</div></div></div>`; };

  let last = '', ring = null, ringOf = '', sorter = null;
  const orderAt = tab => `frixion_order_slapfall_${(S.me || {}).uid || ''}_${tab}`;
  function draw() {
    if (!menu || dead || (sorter && sorter.on)) return; const [, title] = MENUS.find(m => m[0] === menu), v = VIEWS[menu]();
    const html = `<div class="sfu-veil" data-do="shut"></div><div class="sfu-hang is-${menu}" data-k="${menu}" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1"><i class="sfu-cord"></i><i class="sfu-cord is-r"></i><div class="sfu-rod">${'<b></b>'.repeat(5)}</div>
      <div class="sfu-panel"><header>${v.back ? `<button type="button" class="sfu-back" data-do="back" aria-label="Back">${svg(24, 24, '<path d="M15 4L7 12L15 20" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>')}</button>` : ''}<h2>${title}</h2><div class="sfu-tags">${v.tags || ''}</div><button type="button" class="sfu-x" data-do="shut" aria-label="Close"></button></header><div class="sfu-body" data-k="${menu + (V.tab || '') + (V.look ? V.look.id : '')}" ${V.ask || V.crate ? 'inert' : ''}>${v.body}</div>${V.ask ? askBox(V.ask) : V.crate ? crateBox(V.crate) : ''}<i class="sfu-fringe"></i></div></div>`;
    if (html !== last) {
      last = html; const n = document.createElement('div'); n.className = room.className; n.innerHTML = html; morph(room, n); room.hidden = false;
      if (!room.contains(document.activeElement)) { const h = room.querySelector('.sfu-ticket .sfu-btn:not(:disabled), .is-done .sfu-btn:not(:disabled)') || room.querySelector('.sfu-hang'); if (h) h.focus({ preventScroll: true }); }
    }
    const host = room.querySelector('.sfu-ringhost'); if (host) putRing(host); else if (ring) { ring.dispose(); ring = null; ringOf = ''; }
    const cv = room.querySelector('canvas[data-fx]'); if (cv && !cv.dataset.on) { cv.dataset.on = 1; playFx(cv, cv.dataset.fx); }
    tick();
  }
  const playFx = (cv, id) => { if (stopFx) stopFx(); stopFx = burst(cv, id, calm() ? .32 : 0); };
  // the same ring as in play; here a click chooses a place, and a second place swaps the two
  function putRing(host) {
    const m = V.emotes; if (!ring) { ring = createEmoteRing({ host, onPick() {}, still: () => ringOf !== '' || calm(), touch: () => val(touch) }); ringOf = '';
      host.addEventListener('click', e => { e.stopPropagation(); const g = e.target.closest && e.target.closest('.er-place'); if (g) place([...g.parentNode.children].indexOf(g)); }, true); }
    const k = JSON.stringify([m.ring, V.at]); if (k === ringOf) return; const f = document.activeElement && host.contains(document.activeElement) ? document.activeElement.dataset.place : null;
    ring.open(m.ring.map(id => m.all.find(e => e.id === id) || { id, name: id })); ringOf = k;
    host.querySelectorAll('[data-place]').forEach((g, i) => { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.classList.toggle('is-on', i === V.at); if (String(i) === f) g.focus({ preventScroll: true }); });
  }
  function place(i) { const m = V.emotes; if (!m) return; if (!m.ring[i]) V.at = undefined; else if (V.at === undefined || V.at === i) V.at = V.at === i ? undefined : i; else { const r = [...m.ring]; [r[i], r[V.at]] = [r[V.at], r[i]]; V.at = undefined; saveRing(r); } sound('click'); draw(); }
  let ringT = 0;
  function saveRing(r) { const m = V.emotes, old = ringWas || m.ring; ringWas = old; m.ring = r; draw(); clearTimeout(ringT); ringT = setTimeout(sendRing, 500); }
  let ringWas = null, kept = null;
  async function sendRing() { clearTimeout(ringT); ringT = 0; if (!ringWas || !kept) return; const old = ringWas, m = kept; ringWas = null; try { await act.saveRing([...m.ring]); } catch (e) { if (!ringWas) m.ring = old; bad(e); draw(); } }
  function emotes() { if (!V.emotes && !V.emoteBad && !V.getting) { V.getting = true; const v = V; Promise.resolve().then(() => act.emotes()).then(r => { v.emotes = kept = { all: r.all || [], ring: [...(r.ring || [])] }; }, e => { v.emoteBad = e.message || 'Emotes could not be loaded.'; }).then(() => { v.getting = false; if (v === V) draw(); }); } return V.emotes; }
  const invited = new Map();
  function friends() { const v = V; v.friendsBad = null; Promise.resolve().then(() => act.friends()).then(l => { v.friends = [...(l || [])]; }, e => { v.friendsBad = e.message || 'Friends could not be loaded.'; }).then(() => { if (v === V) draw(); }); }
  const bad = e => { sound('no'); say((e && e.message) || 'Something went wrong. Try again.', 'bad'); };
  // one thing at a time: the buttons wait until the answer is there
  async function run(k, f, done) { if (V.busy) return; const v = V; v.busy = k; draw(); let r, ok = false; try { r = await f(); ok = true; } catch (e) { bad(e); } v.busy = null; if (dead) return; if (ok && v === V) { if (done) done(r); } else if (ok && r && EFFECT[r.effect]) say(r.again ? `You already have ${EFFECT[r.effect].name}. ${CRATE.again} Shards back.` : `${EFFECT[r.effect].name} added.`, 'good'); else if (ok && r && ITEM[r.bought]) say(`${ITEM[r.bought].name} added.`, 'good'); draw(); }
  function openCrate() {
    run('crate', () => act.crate(), r => {
      if (!r || !EFFECT[r.effect]) return; const c = V.crate = { effect: r.effect, again: r.again, n: (V.crate ? V.crate.n : 0) + 1, still: calm(), done: calm() }; draw(); room.querySelector('.sfu-hang').focus({ preventScroll: true });
      const cv = room.querySelector('[data-crate]'); if (c.still) { playFx(cv, r.effect); sound('crateopen'); return; }
      sound('crate'); c.t = [setTimeout(() => { sound('crateopen'); if (V.crate === c) playFx(cv, r.effect); }, 1500), setTimeout(() => { if (V.crate === c) { c.done = true; draw(); } }, 2300)];
    });
  }
  const setting = (k, v) => { S = { ...S, settings: { ...S.settings, [k]: v } }; draw(); Promise.resolve().then(() => act.setting(k, v)).catch(bad); };
  const own = (what, v, done) => run('own', () => act.owner.do(V.who.name, what, v), r => { const p = r && (r.player || r); if (p && typeof p === 'object' && 'slaps' in p) V.who = { ...V.who, ...p, name: p.name || V.who.name }; else lookUp(V.who.name); if (done) done(); say('Saved', 'good'); });
  const lookUp = name => { name = String(name || '').trim(); if (!name) return; V.whoText = name; run('find', () => act.owner.find(name), r => { const p = r && (r.player || r); V.who = p && typeof p === 'object' ? { gloves: [], ...p, name: p.name || name } : null; V.amount = ''; V.reset = undefined; if (!V.who) say('No player with that name.', 'bad'); }); };
  const DO = {
    open(v) { toggle(v); }, shut(v, at) { const b = at && document.elementsFromPoint(at.clientX, at.clientY).map(x => x.closest('.sfu-hud [data-do=open]')).find(Boolean); if (b) toggle(b.dataset.v); else close(); },   // (small screens: the buttons lie under the dark layer, and still work)
    back() { V.look = null; if (stopFx) stopFx(); draw(); }, corner() { corner(q('.sfu-drop').hidden); },
    fold() { folded = !folded; try { localStorage.setItem('slapfall.side', folded ? '1' : '0'); } catch (e) {} sound('click'); hud(); },
    talk() { corner(false); if (act.chat) act.chat(); }, freecam() { corner(false); if (act.freecam) act.freecam(); },
    lobby() { corner(false); Promise.resolve().then(() => act.lobby()).catch(bad); }, leave() { corner(false); Promise.resolve().then(() => act.leave()).catch(bad); },
    tourOn() { Promise.resolve().then(() => act.joinTour(true)).catch(bad); }, tourOff() { Promise.resolve().then(() => act.joinTour(false)).catch(bad); },
    tab(v) { V.tab = v; V.look = null; V.find = ''; const f = room.querySelector('.sfu-find input'); if (f) f.value = ''; draw(); }, look(v) { V.look = { tab: V.tab || 'gloves', id: v }; draw(); room.querySelector('.sfu-hang').focus({ preventScroll: true }); },
    unsort() { forget(orderAt(V.tab || 'gloves')); sound('click'); draw(); },
    wear(v) { run('wear', () => act.wear(v), () => sound('equip')); }, effect(v) { run('fx', () => act.effect(v || null), () => sound('equip')); }, playFx() { const c = room.querySelector('canvas[data-fx]'); if (c) playFx(c, c.dataset.fx); },
    buy(v) { const i = ITEM[v]; V.ask = { id: v, title: 'Buy ' + i.name, short: !enough(i.gubby), html: `<span class="sfu-exact">${gubbyIc}<b>${esc(coin(i.gubby))}</b></span> in Gubbycoin from your Main Card.` }; draw(); const b = room.querySelector('.sfu-ticket .sfu-btn'); if (b) b.focus({ preventScroll: true }); },
    noAsk() { if (busy('buy')) return; V.ask = null; draw(); }, yes() { const i = ITEM[V.ask.id]; run('buy', () => act.buy(i.id), () => { V.ask = null; sound('buy'); say(`${i.name} added.`, 'good'); }); },
    crate() { const left = CRATE.price - (S.shards || 0); if (left > 0) { bad(new Error(`${num(left)} more ${left === 1 ? 'Shard' : 'Shards'} needed.`)); return; } openCrate(); },
    skip() { const c = V.crate; if (c && !c.done) { c.t.forEach(clearTimeout); c.done = true; playFx(room.querySelector('[data-crate]'), c.effect); draw(); } }, crateDone() { if (stopFx) stopFx(); V.crate = null; draw(); },
    daily() { const r = DAILY[(S.daily || {}).day || 0]; run('daily', () => act.daily(), () => { sound('daily'); say(`${sum(r).join(' and ')} collected.`, 'good'); }); },
    max() { V.n = Math.max(0, Math.min(S.slaps || 0, (S.orbs || {}).left || 0)); draw(); }, convert() { const n = Number(room.querySelector('[data-in="n"]').value); run('convert', () => act.convert(n), () => { V.n = undefined; sound('convert'); say(`${many(n, 'Orb')} added.`, 'good'); }); },
    friendsAgain() { friends(); draw(); }, emotesAgain() { V.emoteBad = null; draw(); },
    joinRoom(v) { close(); act.follow(v); },
    invite(v) { run('i-' + v, () => act.invite(v), () => { invited.set(v, now() + 30000); setTimeout(() => { if (menu === 'invite') draw(); }, 30100); }); },
    ring(v) { const m = V.emotes; if (!m) return; if (m.ring.includes(v)) { V.at = undefined; saveRing(m.ring.filter(x => x !== v)); } else if (V.at !== undefined) { const r = [...m.ring]; r[V.at] = v; V.at = undefined; saveRing(r); } else if (m.ring.length >= RING_PLACES) bad(new Error('The ring is full. Remove an emote first.')); else saveRing([...m.ring, v]); },
    unring() { const r = [...V.emotes.ring]; r.splice(V.at, 1); V.at = undefined; saveRing(r); }, playRing() { close(); act.emoteRing(); },
    buyEmote(v) { run('emote', () => act.buyEmote(v), async ok => { if (!ok) return; const e = V.emotes.all.find(x => x.id === v); if (ok === 'coming') { if (e) e.coming = true; sound('buy'); return; } if (e) e.owned = true; sound('buy'); if (V.emotes.ring.length < RING_PLACES) saveRing([...V.emotes.ring, v]); }); },
    graphics(v) { setting('graphics', v); }, set(v) { setting(v, !({ shake: true, names: true, shiftLock: true, pops: true, ...S.settings })[v]); },
    who(v) { lookUp(v); }, own(v) { const n = Math.floor(Number(V.amount) || 0); own(v, v === 'reset' ? undefined : n, () => { V.amount = ''; V.reset = undefined; }); }, ownGlove(v) { own((V.who.gloves || []).includes(v) ? 'takeGlove' : 'giveGlove', v); }, askReset() { V.reset = ''; draw(); }, noReset() { V.reset = undefined; draw(); },
    botGlove(v) { V.bot = v; sound('click'); draw(); }, botN(v) { V.bots = Number(v); sound('click'); draw(); }, botOff(v) { run('bot', () => act.owner.unsummon(Number(v))); }, botsOff() { run('bot', () => act.owner.unsummon()); },
    botOn() { run('bot', () => act.owner.summon(V.bot || 'default', V.bots || 1), () => { const b = (S.bots || []).at(-1); if (!b) return; if (b.area === S.area) close(); else say(`${S.bots.length === 1 ? 'The bot is' : 'The bots are'} in the ${AREAS[b.area]}.`, 'good'); }); },   // (you see them come)
  };
  function corner(on) { const d = q('.sfu-drop'); if (d.hidden === !on) return; d.hidden = !on; q('.sfu-menubtn').setAttribute('aria-expanded', String(on)); sound('click'); }
  let flaps = [];   // (an easter egg: Daily Rewards opened and closed 5 times in 10 seconds)
  const toggle = name => { const shut = name === menu; if (shut) close(); else open(name); if (name === 'daily') { flaps = [...flaps.filter(t => now() - t < 10000), now()]; if (shut && flaps.length > 9) { flaps = []; if (act.egg) act.egg('openshut'); } } };   // (a menu's own button or key closes it again)
  function open(name, tab) {
    if (tab && name === menu) DO.tab(tab); if (dead || !VIEWS[name] || name === menu || (name === 'owner' && !S.owner)) return; if (!menu) before = document.activeElement; sendRing(); if (V.crate && V.crate.t) V.crate.t.forEach(clearTimeout);
    corner(false); menu = name; tabbed = false; V = tab ? { tab } : {}; last = ''; el.classList.add('is-open'); sound('open'); if (name === 'invite') friends(); draw(); room.querySelector('.sfu-hang').focus({ preventScroll: true }); if (val(touch) && !folded) { folded = true; hud(); }
  }
  function close() {
    if (!menu) return; sendRing(); if (V.crate && V.crate.t) V.crate.t.forEach(clearTimeout); if (stopFx) stopFx(); if (ring) { ring.dispose(); ring = null; ringOf = ''; }
    menu = null; V = {}; last = ''; { const old = document.createElement('div'), at = [...room.querySelectorAll('*')].filter(e => e.scrollTop).map(e => [e, e.scrollTop]); old.className = 'sfu-room sfu-old'; old.append(...room.childNodes); room.after(old); at.forEach(([e, y]) => { e.scrollTop = y; }); goOut(old, { on: '.sfu-hang', move: 'hang' }); } room.hidden = true; el.classList.remove('is-open'); sound('close');
    if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur(); if (before && before.isConnected && !el.contains(before) && before !== document.body) before.focus({ preventScroll: true }); before = null;
  }

  // ---------- mouse, touch and keys ----------
  const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); off.push(() => t.removeEventListener(ev, f, o)); };
  on(el, 'click', e => { const b = e.target.closest && e.target.closest('[data-do]'); if (b && !b.disabled && DO[b.dataset.do]) DO[b.dataset.do](b.dataset.v, b.classList.contains('sfu-veil') ? e : null); if (b && b.closest('.sfu-hud') && e.detail) b.blur(); e.stopPropagation(); });
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'dblclick']) on(el, ev, e => e.stopPropagation(), { passive: true });
  on(el, 'submit', e => { e.preventDefault(); if (e.target.dataset.form === 'find') lookUp(room.querySelector('[data-in="who"]').value); });
  on(el, 'input', e => {
    const k = e.target.dataset.in, t = e.target; if (!k) return;
    if (k.startsWith('set:')) return setting(k.slice(4), Number(t.value));
    if (k === 'n') V.n = Math.floor(Number(t.value)); else if (k === 'ntext') { t.value = t.value.replace(/\D/g, ''); V.n = Math.min(Number(t.value) || 0, S.slaps || 0, (S.orbs || {}).left || 0); if (Number(t.value) > V.n) t.value = String(V.n); }
    else if (k === 'amount') { t.value = t.value.replace(/\D/g, ''); V.amount = t.value; } else if (k === 'who') V.whoText = t.value; else V[k] = t.value;
    draw();
  });
  on(el, 'focusout', e => { if (e.target.dataset.in === 'ntext') { last = ''; requestAnimationFrame(draw); } });
  on(el, 'error', e => { const p = e.target.dataset && e.target.dataset.pic; if (!p || missing.has(p)) return; missing.add(p); requestAnimationFrame(() => { hud(); draw(); }); }, true);
  on(room, 'keydown', e => { if (e.target.classList && e.target.classList.contains('er-place') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); place(+e.target.dataset.place); } if (!(e.ctrlKey || e.metaKey || e.altKey)) e.stopPropagation(); });
  on(document, 'keydown', e => {
    if (document.querySelector('body.ov-open, #card-pay-modal:not(.hidden), #confirm-modal:not(.hidden)') || typingOver(e, el.parentNode || el)) return;   // (one of Frixion's own windows is open over the game)
    if (!menu) { if (e.key === 'Escape' && !q('.sfu-drop').hidden) { corner(false); e.stopPropagation(); e.preventDefault(); } return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (V.crate) (V.crate.done ? DO.crateDone : DO.skip)(); else if (V.ask) DO.noAsk(); else if (V.look) DO.back(); else close(); return; }
    if (e.key === 'Tab') { tabbed = true;
      const l = [...room.querySelectorAll('button, input, [tabindex="0"]')].filter(n => !n.disabled && !n.closest('[inert]') && n.getClientRects().length), i = l.indexOf(document.activeElement); if (!l.length) return;
      if (e.shiftKey ? i <= 0 : i === l.length - 1 || !room.contains(document.activeElement)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } e.stopPropagation(); return;
    }
  }, true);
  on(document, 'pointerdown', e => { tabbed = false; if (!q('.sfu-drop').hidden && !(e.target instanceof Element && e.target.closest('.sfu-corner'))) corner(false); }, true);
  sorter = sortable(room, { item: '.sfu-hang.is-inventory .sfu-swatch', key: e => e.dataset.k, moved(keys) { keep(orderAt(V.tab || 'gloves'), keys); sound('click'); }, done() { last = ''; draw(); } }); off.push(() => sorter.stop());
  const timer = setInterval(tick, 100); hud();
  return {
    set(s) { S = { ...S, ...s, me: s.me || S.me, settings: { ...S.settings, ...s.settings } }; if (menu === 'owner' && !S.owner) close(); hud(); draw(); },
    say, badge, prompt, open, close, hit, tour(i) { const fresh = i && i.phase === 'soon' && i.me !== 'in' && !(info && info.phase === 'soon'); info = i; band(); if (fresh && menu) say(`A tournament starts in ${clock(i.startsAt - now())}.`); }, get isOpen() { return !!menu; }, get name() { return menu; }, get tabbed() { return tabbed; }, el,
    dispose() { if (dead) return; close(); dead = true; clearInterval(timer); clearTimeout(ringT); off.forEach(f => f()); el.remove(); },
  };
}
