// How April's Seasonal Pass looks (Easter Meadow): the drawings. The styles are in season-meadow.css (.sp-meadow).
// season-view.js loads both when the server says this pass is on (season.look), and takes LOOK in place of its own:
//   scene()  the picture at the top       air  goes over it, in place of the snow
//   badge    the level's picture          ms   on top of a milestone's square
// The egg gets painted when the page opens: --a is when a piece starts, --b how long a stroke takes, --og how long ago the
// page was opened (it's drawn again after every claim, and then goes on from there).
import { rnd, r1, pt, at, shell, egg, DESIGNS, TULIP, GREEN, tulip, daisy, bloom, blossom, daffodil, grass, tuft, FUR, rabbit, hopper, chick, WINGS, butterfly, cloud, fence, blossomTree, windmill } from './season-art-5.js?v=1';

const sec = v => Math.round(v * 100) / 100 + 's';
const from = (x, y) => `transform-origin:${r1(x)}px ${r1(y)}px`;

// ---------- the big egg ----------
// Its rows, from the top down: where (part of its half height), how thick, the color. The brush goes along each one, first
// to the right and then back, and the pattern comes up on it afterwards. season-meadow.css has the brush's way (mdBrush).
const EW = 99, EH = 130, ROWS = [[-.72, .17, '#ffd95e'], [-.42, .1, '#ff8fb1'], [-.1, .32, '#5fc3ea'], [.27, .1, '#ff8fb1'], [.52, .2, '#8fce5a'], [.84, .2, '#c9a7f0']];
const wide = y => EW * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(y - .18) / (y > .18 ? .84 : 1.2), 2.1)));
const FIRST = .5, ONE = 1.05;     // when the first row starts, and how long each takes
const spot = (y, k) => { const W = wide(y), a = k * Math.PI / 2; return [Math.sin(a) * W, y * EH + Math.cos(a) * EH * .1, Math.cos(a)]; };
function bigEgg(x, y) {
  let rows = '', art = '';
  ROWS.forEach(([v, t, c], i) => {
    const W = wide(v) + 9, a = i % 2 ? W : -W;
    rows += `<path class="md-s" pathLength="1" style="--a:${sec(FIRST + i * ONE)};--b:${sec(ONE * .92)}" d="M${pt(a, v * EH)}Q0 ${r1(v * EH + EH * .2)} ${pt(-a, v * EH)}" stroke="${c}" stroke-width="${r1(t * EH)}" stroke-linecap="butt"/>`;
  });
  const pop = (v, n, off, when, draw) => { for (let k = 0; k < n; k++) { const u = (k + off) / n * 2 - 1, [px, py, w] = spot(v, u); art += `<g class="md-p" style="--a:${sec(when + k * .09)};${from(px, py)}">${draw(px, py, w, k)}</g>`; } };
  const oval = (px, py, w, r, c) => `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="${r1(r * Math.max(.25, w))}" ry="${r1(r)}" fill="${c}"/>`;
  pop(-.72, 5, .5, 2.2, (px, py, w) => oval(px, py, w, 6, '#fff'));
  pop(-.1, 5, .5, 4.2, (px, py, w) => `<g transform="translate(${pt(px, py)})scale(${r1(Math.max(.3, w))} 1)translate(${pt(-px, -py)})">${bloom(px, py, 17, 5, ['#ffffff', '#d5e9f7'], '#ffc93d')}</g>`);
  pop(-.1, 6, 0, 4.6, (px, py, w) => oval(px, py, w, 4.5, '#ffe27a'));
  pop(.84, 5, .5, 7.4, (px, py, w) => oval(px, py, w, 6, '#fff'));
  // two lines with a fine brush: waves on the pink rows, a zigzag on the green one
  const line = (v, n, amp, w, c, when) => { let d = ''; for (let k = 0; k <= n; k++) { const [px, py] = spot(v, k / n * 2 - 1); d += `${k ? 'L' : 'M'}${pt(px, py + (k % 2 ? -amp : amp))}`; } return `<path class="md-s" pathLength="1" style="--a:${sec(when)};--b:1.1s" d="${d}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`; };
  art += line(-.42, 18, 3.4, 3, '#fff', 3.3) + line(.27, 22, 3.4, 3, '#fff', 5.6) + line(.52, 14, 8, 5, '#fff6c9', 6.6);
  const p = shell(EW, EH);
  return `<g transform="translate(${x} ${y})rotate(-5)"><clipPath id="svm-e"><path d="${p}"/></clipPath><path d="${p}" fill="#fffaf0"/><g clip-path="url(#svm-e)">${rows}${art}<path d="M${pt(EW * .2, -EH * 1.05)}C${pt(EW * .95, -EH * .2)} ${pt(EW * .8, EH * .75)} ${pt(-EW * .6, EH * .98)}L${pt(EW * 1.2, EH * 1.1)}V${-EH}z" fill="#3b2a5c" opacity=".16"/><path class="md-shine" d="M-40-140L-6-140L60 140L26 140z" fill="#fff" opacity=".32"/></g><ellipse cx="${r1(-EW * .42)}" cy="${r1(-EH * .42)}" rx="${r1(EW * .13)}" ry="${r1(EH * .2)}" fill="#fff" opacity=".7" transform="rotate(24 ${r1(-EW * .42)} ${r1(-EH * .42)})"/>
    <g class="md-brush"><path d="M0 0C-7-9-9-16-7-22L7-22C9-16 7-9 0 0z" fill="#ff8fb1"/><path d="M-7-22L7-22 6-34-6-34z" fill="#c3cddb"/><path d="M-7-26H7" stroke="#8b98ab" stroke-width="2"/><path d="M-6-34L-3.5-96Q0-102 3.5-96L6-34z" fill="#c98a4b"/><path d="M1-34L1.5-98Q3-98 3.5-96L6-34z" fill="#9c6230"/></g></g>`;
}

let opened = -1e9, seen = -1e9;
function meadowScene() {
  const now = performance.now(), R = rnd(31);
  if (now - seen > 600000) opened = now;
  seen = now;
  const ago = (now - opened) / 1000, grow = ago < 12;
  const hill = (y0, a, b, c, d, f) => `<path d="M0 ${y0}C300 ${a} 620 ${b} 860 ${c}S1330 ${d} 1600 ${c}V340H0z" fill="${f}"/>`;
  // tulips in rows on the far hill, like a field
  let field = ''; for (let r = 0; r < 4; r++) for (let x = 1345 - r * 13; x < 1605; x += 11 - r * .5) field += `M${pt(x, 222 + r * 9 - (x - 1345) * .03)}m-2.5 0a2.5 3 0 1 0 5 0a2.5 3 0 1 0-5 0`;
  const beam = [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = -.35 + k * .34, b = a + .13, L = 620; return `M1500 40L${pt(1500 - Math.cos(a) * L, 40 + Math.sin(a) * L)}L${pt(1500 - Math.cos(b) * L, 40 + Math.sin(b) * L)}z`; }).join('');
  const tul = [[868, 330, 74, 0, -5], [896, 334, 58, 1, 6], [925, 331, 82, 3, -3], [956, 335, 62, 2, 7], [986, 333, 76, 5, -6], [1018, 336, 54, 4, 4], [1322, 335, 60, 1, -5], [1350, 332, 80, 0, 5], [1382, 335, 64, 5, -7], [1412, 331, 86, 3, 3], [1444, 335, 60, 2, 6], [1474, 332, 78, 1, -4], [1506, 335, 62, 0, 7], [1538, 332, 84, 4, -5], [1570, 335, 66, 5, 5]]
    .map(([x, y, h, c, l], i) => `<g class="md-t" style="--a:${sec(1.4 + (i * 7 % 15) * .36)};${from(x, y)}"><g class="md-w" style="${from(x, y)};animation-delay:-${sec(i * 1.7 % 6)}">${tulip(x, y, h, TULIP[c], l, .55)}</g></g>`).join('');
  const low = [[842, 337, 12, 'd'], [1046, 337, 13, 'd'], [1072, 339, 11, 'b'], [1296, 338, 12, 'd'], [1272, 339, 10, 'b'], [1400, 339, 10, 'd'], [1590, 338, 12, 'd'], [780, 334, 10, 'd'], [716, 336, 9, 'b'], [640, 335, 9, 'd']].map(([x, y, r, k], i) => `<g class="md-p" style="--a:${sec(2.4 + i * .5)};${from(x, y)}"><path d="M${x} ${y - 6}v14" stroke="${GREEN[1]}" stroke-width="2.2"/>${k === 'd' ? daisy(x, y - 8, r, i * 17) : blossom(x, y - 8, r, i * 23)}</g>`).join('');
  const hid = [[1105, 331, 17, 1, -14], [1262, 330, 19, 2, 16], [1238, 336, 14, 6, -20], [905, 338, 14, 3, 12]].map(([x, y, h, d, t], i) => `<g class="md-p" style="--a:${sec(7.4 + i * .35)};${from(x, y + 12)}">${egg('svm-h' + i, x, y, h, DESIGNS[d], t)}</g>`).join('');
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="svm-k" x2="0" y2="1"><stop stop-color="#5db4e6"/><stop offset=".5" stop-color="#a9ddf5"/><stop offset=".78" stop-color="#fdf3c4"/></linearGradient><linearGradient id="svm-g" x2="0" y2="1"><stop stop-color="#79c255"/><stop offset="1" stop-color="#3f8f3a"/></linearGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#svm-k)"/><path d="${beam}" fill="#fffbe0" opacity=".16"/><circle cx="1500" cy="40" r="46" fill="#fff6c2" opacity=".5"/><circle cx="1500" cy="40" r="33" fill="#ffe886"/>
    <g class="md-c">${cloud(1010, 78, .95)}</g><g class="md-c is-b">${cloud(1385, 108, .72)}</g><g class="md-c is-c">${cloud(820, 52, .6)}</g><g class="md-c is-b">${cloud(560, 96, .8)}</g>
    ${hill(262, 226, 262, 232, 206, '#a9dd8a')}<path d="${field}" fill="#ff8fa3"/>${windmill(1428, 226, 116, 'md-mill')}
    ${hill(286, 262, 292, 258, 248, '#84c960')}${blossomTree(900, 282, 176, 9)}${blossomTree(1585, 276, 158, 12)}${blossomTree(760, 280, 96, 17)}
    ${fence(1040, 1330, 288, 46, 11)}
    ${hill(306, 292, 304, 288, 292, 'url(#svm-g)')}
    <g class="md-run">${hopper(0, 0, .52, FUR.white)}</g>
    <ellipse cx="1186" cy="318" rx="98" ry="12" fill="#1f5a2c" opacity=".45"/>${bigEgg(1186, 190)}
    <path d="M1070 326c10-13 21-15 32-9 10-10 24-9 33 0 12-9 26-8 36 1 12-10 25-9 36 0 11-9 25-7 34 2 12-8 25-5 35 8V340H1070z" fill="#4c9b3d"/><path d="${grass(1066, 1310, 334, 24, 6, R)}" stroke="#68b548" stroke-width="2.6"/>
    ${rabbit(1080, 326, .6, FUR.brown, false, 'md-ear')}${rabbit(1302, 328, .66, FUR.grey, true, 'md-ear')}${chick(1140, 334, .5)}
    <path d="M0 326C260 316 520 330 800 324S1240 330 1600 324V340H0z" fill="#3c832c"/><path d="${grass(-4, 1604, 342, 25, 6, R)}" stroke="#2c6522" stroke-width="3"/>${tul}<path d="${grass(560, 1604, 343, 18, 9, R)}" stroke="#58a63c" stroke-width="2.4"/>${low}${hid}</svg>`;
}

// a painted egg; the level stands on its dark middle
const badge = `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="svm-b"><path transform="translate(50 50)" d="${shell(41, 48)}"/></clipPath><path transform="translate(50 50)" d="${shell(43.5, 49.5)}" fill="#0b2c22"/><g clip-path="url(#svm-b)"><path d="M0 0H100V100H0z" fill="#1f5a2c"/><path d="M0 0H100V12Q50 24 0 12z" fill="#ffd95e"/><path d="M0 12Q50 24 100 12V16Q50 28 0 16z" fill="#fff"/><path d="M0 75Q50 87 100 75V79Q50 91 0 79z" fill="#fff"/><path d="M0 79Q50 91 100 79V100H0z" fill="#ff8fb1"/>${[37, 50, 63].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 11.5 : 10}" r="2.6" fill="#fff"/>`).join('')}<path d="M62 0C92 20 96 70 40 100H100V0z" fill="#0b2c22" opacity=".18"/></g><ellipse cx="30" cy="34" rx="4.5" ry="8" fill="#fff" opacity=".45" transform="rotate(24 30 34)"/></svg>`;

// tulips on top of a milestone
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${tuft(27, 32, 12)}${tuft(78, 32, 12)}${tuft(45, 32, 11)}${tuft(60, 32, 11)}${tulip(38, 32, 14, TULIP[1], -5, .5, .46)}${tulip(66, 32, 14, TULIP[3], 5, .5, .46)}${tulip(52, 32, 17, TULIP[0], 0, .6, .52)}${daisy(26, 27, 4.6)}${daisy(78, 27, 4.6)}</svg>`;

const FLIES = [0, 1, 2, 4, 3, 0, 1];
// ---------- The Golden Hour: one hour a day in which all XP counts double ----------
// A stone sundial with 24 hours in your own time: the gold part is today's hour, the hand is now.
const onDial = (h, r) => { const a = h / 24 * Math.PI * 2 + Math.PI; return [50 + Math.sin(a) * r, 50 - Math.cos(a) * r]; };     // (noon is at the top)
const hourOf = ms => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60; };
const clockOf = ms => new Date(ms).toLocaleTimeString([], clockOpts({ hour: 'numeric', minute: '2-digit' }));
function dial(g, now) {
  const f = v => Math.round(v * 100) / 100, arc = (a, b, r0, r1) => { const p = [onDial(a, r1), onDial(b, r1), onDial(b, r0), onDial(a, r0)].map(q => q.map(f).join(' ')), big = b - a > 12 ? 1 : 0; return `M${p[0]}A${r1} ${r1} 0 ${big} 1 ${p[1]}L${p[2]}A${r0} ${r0} 0 ${big} 0 ${p[3]}z`; };
  const at = hourOf(g.from), h = hourOf(now), [hx, hy] = onDial(h, 27), [sx, sy] = onDial(at + .5, 36);
  let ticks = '', nums = '';
  for (let i = 0; i < 24; i++) { const a = onDial(i, 42.5), b = onDial(i, i % 6 ? 40 : 37.5); ticks += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }
  for (const [i, t] of [[0, '0'], [6, '6'], [12, '12'], [18, '18']]) { const [x, y] = onDial(i, 31.5); nums += `<text x="${f(x)}" y="${f(y + 2.2)}">${t}</text>`; }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="svm-ds" x2=".5" y2="1"><stop stop-color="#e9e2cf"/><stop offset="1" stop-color="#9c937c"/></linearGradient><linearGradient id="svm-dh" x2="1" y2="1"><stop stop-color="#fff3b8"/><stop offset="1" stop-color="#e0902a"/></linearGradient></defs>
    <ellipse cx="50" cy="53" rx="48" ry="46" fill="#0b2a12" opacity=".45"/><circle cx="50" cy="50" r="47" fill="url(#svm-ds)" stroke="#5e573f" stroke-width="1.500"/><circle cx="50" cy="50" r="43.500" fill="#f4eeda" stroke="#a39a80" stroke-width=".8"/><path d="${arc(18, 30, 26, 43)}" fill="#cfd6e6" opacity=".75"/>
    <path d="${arc(at, at + 1, 26, 46.5)}" fill="url(#svm-dh)" stroke="#a86c18" stroke-width=".8"/><path d="${ticks}" stroke="#6b6046" stroke-width="1.100" stroke-linecap="round"/><g font-size="6.500" font-weight="800" text-anchor="middle" fill="#5e573f">${nums}</g>
    <g class="gh-sun" style="transform-origin:${f(sx)}px ${f(sy)}px">${Array.from({ length: 8 }, (_, i) => `<path d="M${f(sx)} ${f(sy - 7.4)}l1.500 3h-3z" fill="#e0902a" transform="rotate(${i * 45} ${f(sx)} ${f(sy)})"/>`).join('')}<circle cx="${f(sx)}" cy="${f(sy)}" r="3.900" fill="#ffd95e" stroke="#c9781c" stroke-width=".7"/></g>
    <circle cx="50" cy="50" r="22" fill="#e4dcc4" stroke="#a39a80" stroke-width=".8"/><path d="M50 50L${f(hx)} ${f(hy)}" stroke="#3b3420" stroke-width="2.600" stroke-linecap="round" opacity=".25" transform="translate(1 1.500)"/><path d="M50 50L${f(hx)} ${f(hy)}" stroke="#7a5a1c" stroke-width="2.600" stroke-linecap="round"/><path d="M50 50L${f(hx)} ${f(hy)}" stroke="#f2c14e" stroke-width="1.100" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="#c9912e" stroke="#7a5a1c" stroke-width="1"/><circle cx="49" cy="49" r="1.300" fill="#fff3c9"/></svg>`;
}
const SUN = `<svg viewBox="0 0 40 40" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<path class="gh-ray" d="M20 1.500l3 7.500h-6z" transform="rotate(${i * 36} 20 20)"/>`).join('')}<circle class="gh-c" cx="20" cy="20" r="10.500"/><path d="M13.500 17a7.500 7.500 0 0 1 6-4.600" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>`;
function goldenHTML(s, K) {
  const g = s.golden, now = K.F.now(), goal = s.goal, today = g && new Date(g.from).toDateString() === new Date(now).toDateString();
  return `<section class="sp-own sp-gold${g && g.on ? ' is-on' : ''}" aria-label="Golden Hour"><div class="gh">${g ? `<div class="gh-dial">${dial(g, now)}</div>` : ''}
    <div class="gh-r"><div class="sp-own-h"><div><h3>Golden Hour</h3><p>For one hour a day, all Seasonal Pass XP counts double: from games and from quests.</p></div></div>
      ${g ? `<div class="gh-when"><b>${g.on ? 'On now' : `${today ? 'Today' : 'Tomorrow'}, ${clockOf(g.from)} to ${clockOf(g.until)}`}</b><span>${g.on ? 'Ends in' : 'Starts in'} <b data-fx-until="${g.on ? g.until : g.from}">${K.F.left((g.on ? g.until : g.from) - now)}</b></span></div>` : '<div class="gh-when"><b>The last one of this pass is over.</b></div>'}
      ${goal ? `<div class="gh-goals"><div class="gh-n">Golden Hours you were there for: <b>${goal.total}</b></div><div class="gh-row">${goal.steps.map((x, i) => {
        const lit = goal.total >= x.at, got = goal.got.includes(i + 1);
        return `<div class="gh-g${lit ? ' is-lit' : ''}"><div class="gh-i">${SUN}<b>${x.at}</b></div><div class="sp-own-r">${x.r.t === 'item' ? K.tileArt(x.r) : K.rewardArt(x.r, 34)}<span>${K.esc(K.rewardName(x.r))}</span></div>${lit && !got ? `<button type="button" class="sp-btn is-mini" data-sv="goal" data-n="${i + 1}"${K.busy() ? ' disabled' : ''}>Claim</button>` : got ? `<span class="gh-got">${K.CHECK} Claimed</span>` : ''}</div>`;
      }).join('')}</div></div>` : ''}</div></div></section>`;
}

export const LOOK = { scene: meadowScene, badge, ms, air: `<div class="sv-wings" aria-hidden="true">${FLIES.map(c => `<i><svg viewBox="-22 -20 44 40"><g class="md-flap">${butterfly(0, 0, 1, WINGS[c])}</g></svg></i>`).join('')}</div>`, extra: (s, K) => (s.golden || (s.goal && s.goal.of === 'golden') ? goldenHTML(s, K) : '') };
