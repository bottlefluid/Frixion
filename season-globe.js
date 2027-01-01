// December 2027's Seasonal Pass (Snow Globe): the drawings of its page, loaded by season-view.js only once the server says that
// this pass is on. The colours are in season-globe.css, Your Globe is in season-globe-view.js (profiles use it too).
import { n, r1, PINE, RED, BRASS, OAK, village, ground, lowStand, glass } from './season-art-14.js?v=1';
import { dress, edit } from './season-globe-view.js?v=1';
await dress();
const sec = v => Math.round(v * 100) / 100 + 's';

// ============================================================
// THE GLOBE on a windowsill at night: with every level one more thing, in the glass or around it, 145 in all
// ============================================================
const X = 1098, Y = 142, R = 132, LAST = 145;
let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
const hill = (y, c, q, up) => `<path d="M0 ${y}${n(11, i => `q72 ${r1(-up * (.5 + ((i * q) % 7) / 9))} 145.500 0`)}V340H0z" fill="${c}"/>`;
// (a town far away: dark houses with a light or two)
const far = n(17, i => { const x = 640 + i * 61, w = 17 + (i * 7) % 12, h = 10 + (i * 5) % 9, y = 268 - (i * 11) % 13; return `<path d="M${x} ${y}v${-h}l${w / 2} ${-w * .45} ${w / 2} ${w * .45}v${h}z" fill="#173650"/><path d="M${r1(x - 2)} ${y - h}l${r1(w / 2 + 2)} ${r1(-w * .52)} ${r1(w / 2 + 2)} ${r1(w * .52)}z" fill="#86a9c2"/>${i % 3 ? `<path d="M${r1(x + w * .3)} ${y - h * .7}h3.500v4h-3.500z" fill="#ffd27a"/>` : ''}`; });
const dots = (k, seed, r) => n(k, i => `<circle cx="${r1((i * 161.8 * seed) % 1600)}" cy="${r1((i * 73.3 * seed + 17) % 300)}" r="${r1(r + (i * .37) % r)}"/>`);
const PANE = [622, 860, 1336, 1574], ice = (x, y, sx, sy) => `<g transform="translate(${x} ${y})scale(${sx} ${sy})"><path d="M0 0H92Q58 9 42 26T22 60Q14 76 0 96z" fill="#dff1fb" opacity=".3"/><path d="M0 0H58Q34 8 24 20T10 44Q6 52 0 60z" fill="#f2faff" opacity=".45"/></g>`;
const room = `<path d="M0 0H1600V340H0z" fill="url(#gp-n)"/><g fill="#dcecf7" opacity=".8">${dots(60, 1.3, .6)}</g>${hill(252, '#1b3f5b', 3, 46)}${hill(272, '#28557a', 5, 26)}${far}${hill(288, '#7ea4c0', 4, 16)}
  <g class="gp-out" fill="#fff" opacity=".7"><g>${dots(46, 1, 1)}</g><g transform="translate(0 -300)">${dots(46, 1, 1)}</g></g>
  ${[...PANE, 1098].map(x => ice(x + 8, 290, .62, -.5) + ice(x - 8, 290, -.62, -.5)).join('')}
  <path d="M0 118H1600V132H0z" fill="#3b2415"/><path d="M0 118H1600V121H0z" fill="#6b4529"/>${[...PANE, 1098].map(x => `<path d="M${x - 8} 0h16v304h-16z" fill="#462b19"/><path d="M${x - 8} 0h4v304h-4z" fill="#734b2d"/><path d="M${x + 5} 0h3v304h-3z" fill="#2c190d"/>`).join('')}
  <path d="M0 286Q60 282 120 287T300 286T520 288T740 286T960 288T1200 286T1420 288T1600 286V300H0z" fill="#eef6fc"/>
  <path d="M0 298H1600V340H0z" fill="${OAK[0]}"/><path d="M0 298H1600V302H0z" fill="${OAK[1]}"/><path d="M0 326H1600V340H0z" fill="${OAK[2]}"/><path d="M60 309q90-4 180 0t210-1M520 315q120-5 240 0M1240 310q90-5 190 0M1330 318q100-4 200 0" stroke="${OAK[2]}" stroke-width="1.500" opacity=".55"/>`;
const inSnow = n(20, i => `<g class="gp-f" style="--t:${r1(10 + (i * 3.7) % 7)}s;--d:-${r1((i * 5.3) % 17)}s;--w:${i % 2 ? 8 : -8}px;--y:${r1((i * 67) % 210)}px"><circle cx="${r1(X - 122 + (i * 83.7) % 244)}" cy="${r1(Y - R + (i * 11) % 24)}" r="${r1(1 + (i * .6) % 1.1)}" fill="#fff"/></g>`);
function scene(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level);
  if (now - seen > 600000) { opened = now; from0 = Math.max(0, lv - 12); } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the newest things come in)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, grow = ago < 6, first = Math.max(from0, lv - 20), gap = 2.6 / Math.max(5, lv - first), pop = l => (grow && l > first ? ['gl-n', `--a:${sec(.4 + (l - 1 - first) * gap)}`] : null);
  const [inside, sill] = village(lv, pop);
  return `<svg class="sv-scene" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="gp-n" x2="0" y2="1"><stop stop-color="#0c1f31"/><stop offset=".8" stop-color="#245072"/><stop offset="1" stop-color="#3d7193"/></linearGradient><linearGradient id="gp-s" x2="0" y2="1"><stop stop-color="#12304e"/><stop offset=".6" stop-color="#3a739f"/><stop offset="1" stop-color="#8fbcd8"/></linearGradient><clipPath id="gp-c"><circle cx="${X}" cy="${Y}" r="${R - 1}"/></clipPath></defs>${room}${sill}
    <ellipse cx="${X}" cy="318" rx="126" ry="7" fill="#1d0f06" opacity=".5"/><g transform="translate(${X} ${Y})translate(-150 -138)">${lowStand}</g>
    <g clip-path="url(#gp-c)"><path d="M${X - R} ${Y - R}h${R * 2}v${R * 2}h-${R * 2}z" fill="url(#gp-s)"/><g transform="translate(${X} ${Y})"><path d="M-132 8L-104-18-84-4-50-40-22-8 4-24 40-52 74-10 96-22 132 2V40H-132z" fill="#44789f"/><path d="M-50-40L-34-21-42-23-47-16-54-23-62-20-67-22zM40-52L57-31 48-33 42-25 35-32 27-28 20-37z" fill="#c3dbea"/>${ground}${inside}</g>${inSnow}</g>${glass('gp', X, Y, R)}</svg>`;
}

// ---------- the level: a round brass plate with a snowflake ----------
const badge = `<svg class="gl-lv" viewBox="0 0 100 100" aria-hidden="true" fill="none"><circle cx="50" cy="52" r="47" fill="#5d3a0d"/><circle cx="50" cy="49" r="47" fill="${BRASS[2]}"/><circle cx="50" cy="49" r="43.500" fill="${BRASS[0]}"/><path d="M14 37A38 38 0 0 1 62 13" stroke="${BRASS[1]}" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="49" r="34" fill="#12304a"/><path d="M50 15A34 34 0 0 1 50 83 38 38 0 0 0 50 15z" fill="#0c2236"/>${n(8, i => { const a = i * .7854 + .39; return `<circle cx="${r1(50 + Math.cos(a) * 39)}" cy="${r1(49 + Math.sin(a) * 39)}" r="1.700" fill="#8a5f18"/>`; })}</svg>`;
// (over a milestone: a sprig of holly)
const leaf = (x, y, a, c) => `<path transform="translate(${x} ${y})rotate(${a})" d="M0 0Q5-9 10-6 15-11 20-7 26-11 32 0 26 11 20 7 15 11 10 6 5 9 0 0z" fill="${c}"/>`;
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${leaf(50, 20, 186, PINE[2])}${leaf(54, 20, -6, PINE[2])}${leaf(50, 19, 206, PINE[0])}${leaf(54, 19, -26, PINE[0])}<circle cx="46" cy="19" r="5.500" fill="${RED[0]}"/><circle cx="57" cy="20" r="5.500" fill="${RED[2]}"/><circle cx="52" cy="13" r="5.500" fill="${RED[0]}"/><circle cx="50.500" cy="11.500" r="1.600" fill="${RED[1]}"/></svg>`;

export const LOOK = {
  scene, air: '', badge, ms,
  extra: s => (s.globe ? '<section class="sp-own yg" id="your-globe" aria-label="Your Globe"><div class="sp-own-h"><div><h3>Your Globe</h3><p>Every third level brings something new for it. Others see it on your profile and can shake it.</p></div></div><div class="gv-ed"></div></section>' : ''),
  wire: (el, s) => { if (s.globe) edit(el.querySelector('.gv-ed')); },
};

