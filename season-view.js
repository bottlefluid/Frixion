// The pages of the Seasonal Pass and the events (asked 2026-12-21): the pass with its two rows, claiming, quests; the
// events' drawn scenes and countdowns; opening gifts and party poppers; the 30-second catching game. season-pass.js
// loads this (with season.css) the first time the Seasonal Pass or the Shop's event tab is opened, and shop-holiday.js
// puts the event parts into the tab. What anything costs, gives or counts is the server's answer (FxSeason.state()):
// functions/_lib/frixion-season.js. script.js's functions and consts are reached by name.
const F = window.FxSeason;
const uid = () => (typeof myUid !== 'undefined' && myUid ? String(myUid) : '');
const num = v => Number(v) || 0;
const plural = (n, one, many) => `${num(n).toLocaleString()} ${n === 1 ? one : many || one + 's'}`;
const dayText = ms => new Date(ms).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
const lastDay = ms => dayText(ms - 60000);     // (things end at midnight: say the day before)
const say = (m, t) => toast(m, t);

// ============================================================
// DRAWINGS
// ============================================================
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const r1 = v => Math.round(v * 10) / 10;
const scene = inner => `<svg class="sv-scene" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">${inner}</svg>`;
function stars(seed, n, top, bottom, x0 = 0, x1 = 1600) {
  const R = rnd(seed);
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle${i % 5 ? '' : ' class="tw"'} cx="${r1(x0 + R() * (x1 - x0))}" cy="${r1(top + R() * (bottom - top))}" r="${r1(.6 + R() * 1.1)}" fill="#fff" opacity="${r1(.35 + R() * .6)}"/>`;
  return out;
}
// a snowy pine: three layers, a lit side, snow on the tips
function pine(x, y, h, a = '#0f3b33', b = '#1a5646', snow = '#dbeafe') {
  let out = `<rect x="${r1(x - h * .035)}" y="${r1(y - h * .12)}" width="${r1(h * .07)}" height="${r1(h * .12)}" fill="#3b2a22"/>`;
  for (let i = 0; i < 3; i++) {
    const w = h * (.27 - i * .062), t = y - h * (.48 + i * .26), b2 = y - h * (.1 + i * .24);
    out += `<path d="M${r1(x)} ${r1(t)}L${r1(x + w)} ${r1(b2)}Q${r1(x)} ${r1(b2 + h * .05)} ${r1(x - w)} ${r1(b2)}Z" fill="${a}"/><path d="M${r1(x)} ${r1(t)}L${r1(x + w)} ${r1(b2)}Q${r1(x + w * .4)} ${r1(b2 + h * .035)} ${r1(x + w * .1)} ${r1(b2 + h * .02)}Z" fill="${b}"/>`
      + `<path d="M${r1(x)} ${r1(t)}L${r1(x + w * .42)} ${r1(t + (b2 - t) * .42)}Q${r1(x + w * .16)} ${r1(t + (b2 - t) * .32)} ${r1(x + w * .05)} ${r1(t + (b2 - t) * .5)}Q${r1(x - w * .15)} ${r1(t + (b2 - t) * .3)} ${r1(x - w * .42)} ${r1(t + (b2 - t) * .42)}Z" fill="${snow}" opacity=".9"/>`;
  }
  return out;
}
// a little house with a snowy roof, lit windows and smoke
function cabin(x, y, w, wall = '#5b3426', dark = '#3f231a', lights = 2) {
  const h = w * .52, rh = w * .42, win = (wx, wy, s) => `<rect x="${r1(wx - s * .16)}" y="${r1(wy - s * .16)}" width="${r1(s * 1.32)}" height="${r1(s * 1.32)}" fill="#2b1610"/><rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(s)}" height="${r1(s)}" fill="#ffd27a"/><path d="M${r1(wx + s / 2)} ${r1(wy)}v${r1(s)}M${r1(wx)} ${r1(wy + s / 2)}h${r1(s)}" stroke="#8a4b1e" stroke-width="${r1(s * .12)}"/>`;
  return `<path d="M${r1(x + w * .74)} ${r1(y - h - rh * .95)}h${r1(w * .11)}v${r1(rh * .75)}h${r1(-w * .11)}z" fill="#6b3a2a"/><rect x="${r1(x + w * .72)}" y="${r1(y - h - rh * 1.03)}" width="${r1(w * .15)}" height="${r1(w * .045)}" rx="${r1(w * .02)}" fill="#f1f7ff"/>`
    + `<path d="M${r1(x + w * .8)} ${r1(y - h - rh * 1.1)}q${r1(-w * .09)} ${r1(-w * .12)} 0 ${r1(-w * .22)}t0 ${r1(-w * .2)}" fill="none" stroke="#dbe7f5" stroke-width="${r1(w * .05)}" stroke-linecap="round" opacity=".28"/>`
    + `<rect x="${r1(x)}" y="${r1(y - h)}" width="${r1(w)}" height="${r1(h)}" fill="${wall}"/><rect x="${r1(x + w * .62)}" y="${r1(y - h)}" width="${r1(w * .38)}" height="${r1(h)}" fill="${dark}"/>`
    + `<path d="M${r1(x + w * .02)} ${r1(y - h)}L${r1(x + w / 2)} ${r1(y - h - rh)}L${r1(x + w * .98)} ${r1(y - h)}Z" fill="${wall}"/>`
    + `<path d="M${r1(x - w * .1)} ${r1(y - h + w * .05)}L${r1(x + w / 2)} ${r1(y - h - rh - w * .04)}L${r1(x + w * 1.1)} ${r1(y - h + w * .05)}q${r1(-w * .05)} ${r1(w * .06)} ${r1(-w * .11)} ${r1(w * .01)}L${r1(x + w / 2)} ${r1(y - h - rh + w * .11)}L${r1(x + w * .01)} ${r1(y - h + w * .06)}q${r1(-w * .07)} ${r1(w * .05)} ${r1(-w * .11)} ${r1(-w * .01)}z" fill="#f1f7ff"/>`
    + `<path d="M${r1(x + w * .41)} ${r1(y)}v${r1(-h * .56)}q${r1(w * .09)} ${r1(-w * .08)} ${r1(w * .18)} 0v${r1(h * .56)}z" fill="#7d2130"/><circle cx="${r1(x + w * .545)}" cy="${r1(y - h * .27)}" r="${r1(w * .014)}" fill="#f7d27e"/>`
    + win(x + w * .12, y - h * .7, w * .16) + (lights > 1 ? win(x + w * .72, y - h * .7, w * .16) : '') + win(x + w * .42, y - h - rh * .42, w * .13);
}
function gift(x, y, w, h, c = '#c62f45', d = '#96202f', r = '#f6cf6b') {
  return `<rect x="${r1(x)}" y="${r1(y - h)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(w * .05)}" fill="${c}"/><rect x="${r1(x + w * .6)}" y="${r1(y - h)}" width="${r1(w * .4)}" height="${r1(h)}" rx="${r1(w * .05)}" fill="${d}"/>`
    + `<rect x="${r1(x - w * .05)}" y="${r1(y - h - h * .04)}" width="${r1(w * 1.1)}" height="${r1(h * .24)}" rx="${r1(w * .05)}" fill="${c}"/><rect x="${r1(x + w * .6)}" y="${r1(y - h - h * .04)}" width="${r1(w * .45)}" height="${r1(h * .24)}" rx="${r1(w * .05)}" fill="${d}" opacity=".7"/>`
    + `<rect x="${r1(x + w * .42)}" y="${r1(y - h - h * .04)}" width="${r1(w * .16)}" height="${r1(h * 1.04)}" fill="${r}"/><path d="M${r1(x + w / 2)} ${r1(y - h - h * .04)}q${r1(-w * .34)} ${r1(-h * .4)} ${r1(-w * .36)} ${r1(-h * .1)}q0 ${r1(h * .14)} ${r1(w * .36)} ${r1(h * .1)}q${r1(w * .34)} ${r1(-h * .4)} ${r1(w * .36)} ${r1(-h * .1)}q0 ${r1(h * .14)} ${r1(-w * .36)} ${r1(h * .1)}z" fill="${r}"/>`;
}
// the big decorated tree
function bigTree(x, y, h, id) {
  const R = rnd(id.length * 977 + Math.round(h)), tiers = 5, cols = ['#ff5d6c', '#ffd166', '#6fd3ff', '#c084fc', '#7ee787'];
  let out = `<defs><linearGradient id="${id}-t" x1="0" x2="1"><stop offset="0" stop-color="#0d3b2e"/><stop offset=".55" stop-color="#17634a"/><stop offset="1" stop-color="#1f8562"/></linearGradient><radialGradient id="${id}-g"><stop offset="0" stop-color="#ffe9ad" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9ad" stop-opacity="0"/></radialGradient></defs>`
    + `<ellipse cx="${x}" cy="${r1(y - h * .45)}" rx="${r1(h * .62)}" ry="${r1(h * .68)}" fill="url(#${id}-g)" opacity=".5"/><rect x="${r1(x - h * .04)}" y="${r1(y - h * .13)}" width="${r1(h * .08)}" height="${r1(h * .13)}" fill="#4a2c1e"/>`;
  const at = [];
  for (let i = 0; i < tiers; i++) {
    const top = y - h * (.36 + i * .145), bot = y - h * (.09 + i * .155), w = h * (.36 - i * .062), k = 7 - i;
    let edge = '';
    for (let j = 0; j < k; j++) { const a = x + w - (2 * w * j) / k, b = x + w - (2 * w * (j + 1)) / k; edge += `Q${r1((a + b) / 2)} ${r1(bot + h * .042)} ${r1(b)} ${r1(bot)}`; }
    out += `<path d="M${r1(x)} ${r1(top - h * .02)}Q${r1(x + w * .45)} ${r1(bot - h * .09)} ${r1(x + w)} ${r1(bot)}${edge}Q${r1(x - w * .45)} ${r1(bot - h * .09)} ${r1(x)} ${r1(top - h * .02)}Z" fill="url(#${id}-t)"/>`
      + `<path d="M${r1(x + w)} ${r1(bot)}${edge}" fill="none" stroke="#e7f3ff" stroke-width="${r1(h * .012)}" stroke-linecap="round" opacity=".8"/>`
      + `<path d="M${r1(x - w * .66)} ${r1(bot - h * .045)}Q${r1(x + w * .1)} ${r1(bot + h * .03)} ${r1(x + w * .52)} ${r1(bot - h * .085)}" fill="none" stroke="#f6cf6b" stroke-width="${r1(h * .011)}" opacity=".9"/>`;
    for (let j = 0; j < 5 - Math.floor(i / 2); j++) at.push([x + (R() * 1.5 - .75) * w * .86, bot - h * (.012 + R() * .05)]);
  }
  at.forEach(([cx, cy], i) => { const c = cols[i % cols.length], r = h * (.014 + R() * .008); out += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 2.3)}" fill="${c}" opacity=".22"/><circle class="tw" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${c}"/><circle cx="${r1(cx - r * .3)}" cy="${r1(cy - r * .35)}" r="${r1(r * .3)}" fill="#fff" opacity=".85"/>`; });
  const sy = y - h * .985, sr = h * .06, pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? sr * .45 : sr; pts.push(`${r1(x + Math.cos(a) * q)},${r1(sy + Math.sin(a) * q)}`); }
  return out + `<circle cx="${x}" cy="${r1(sy)}" r="${r1(h * .16)}" fill="url(#${id}-g)"/><polygon points="${pts.join(' ')}" fill="#ffdf7e" stroke="#fff3c9" stroke-width="1"/>`;
}
function snowman(x, y, s) {
  return `<ellipse cx="${x}" cy="${y}" rx="${r1(s * .62)}" ry="${r1(s * .1)}" fill="#0b1c38" opacity=".25"/><circle cx="${x}" cy="${r1(y - s * .42)}" r="${r1(s * .46)}" fill="#eaf4ff"/><circle cx="${x}" cy="${r1(y - s * 1.06)}" r="${r1(s * .34)}" fill="#f5faff"/><circle cx="${x}" cy="${r1(y - s * 1.56)}" r="${r1(s * .25)}" fill="#fff"/>`
    + `<path d="M${r1(x + s * .1)} ${r1(y - s * .03)}a${r1(s * .46)} ${r1(s * .46)} 0 0 0 ${r1(s * .3)} ${r1(-s * .62)}a${r1(s * .6)} ${r1(s * .6)} 0 0 1 ${r1(-s * .3)} ${r1(s * .62)}z" fill="#b9d2ee"/>`
    + `<path d="M${r1(x - s * .25)} ${r1(y - s * 1.36)}q${r1(s * .25)} ${r1(s * .12)} ${r1(s * .5)} 0l${r1(-s * .02)} ${r1(s * .11)}q${r1(-s * .23)} ${r1(s * .1)} ${r1(-s * .46)} 0zM${r1(x + s * .1)} ${r1(y - s * 1.25)}l${r1(s * .06)} ${r1(s * .34)}h${r1(s * .11)}l${r1(-s * .03)} ${r1(-s * .36)}z" fill="#c62f45"/>`
    + `<rect x="${r1(x - s * .27)}" y="${r1(y - s * 1.79)}" width="${r1(s * .54)}" height="${r1(s * .07)}" rx="${r1(s * .03)}" fill="#1f2937"/><rect x="${r1(x - s * .17)}" y="${r1(y - s * 2.05)}" width="${r1(s * .34)}" height="${r1(s * .28)}" fill="#1f2937"/><rect x="${r1(x - s * .17)}" y="${r1(y - s * 1.85)}" width="${r1(s * .34)}" height="${r1(s * .06)}" fill="#c62f45"/>`
    + `<circle cx="${r1(x - s * .09)}" cy="${r1(y - s * 1.6)}" r="${r1(s * .03)}" fill="#1f2937"/><circle cx="${r1(x + s * .09)}" cy="${r1(y - s * 1.6)}" r="${r1(s * .03)}" fill="#1f2937"/><path d="M${r1(x)} ${r1(y - s * 1.55)}l${r1(-s * .22)} ${r1(s * .06)}l${r1(s * .22)} ${r1(s * .01)}z" fill="#f59e42"/>`
    + `<path d="M${r1(x + s * .3)} ${r1(y - s * 1.1)}l${r1(s * .36)} ${r1(-s * .24)}m${r1(-s * .1)} ${r1(s * .06)}l${r1(s * .02)} ${r1(-s * .14)}M${r1(x - s * .3)} ${r1(y - s * 1.1)}l${r1(-s * .36)} ${r1(-s * .1)}" stroke="#5b3426" stroke-width="${r1(s * .05)}" stroke-linecap="round" fill="none"/>`;
}
const lamp = (x, y, h) => `<circle cx="${x}" cy="${r1(y - h * .9)}" r="${r1(h * .5)}" fill="#ffd27a" opacity=".13"/><rect x="${r1(x - h * .02)}" y="${r1(y - h * .82)}" width="${r1(h * .04)}" height="${r1(h * .82)}" fill="#1b2434"/><path d="M${r1(x - h * .09)} ${r1(y - h * .82)}l${r1(h * .02)} ${r1(-h * .16)}h${r1(h * .14)}l${r1(h * .02)} ${r1(h * .16)}z" fill="#ffdf94"/><path d="M${r1(x - h * .1)} ${r1(y - h * .97)}h${r1(h * .2)}l${r1(-h * .1)} ${r1(-h * .09)}z" fill="#eaf4ff"/>`;

function villageScene() {
  let pines = '';
  const R = rnd(31);
  for (let i = 0; i < 26; i++) pines += pine(r1(20 + i * 62 + R() * 26), r1(262 + Math.sin(i * .9) * 8), r1(46 + R() * 34), '#12344a', '#1b4a63', '#a9c8e6');
  return scene(`<defs><linearGradient id="svv-s" x2="0" y2="1"><stop stop-color="#081024"/><stop offset=".55" stop-color="#142c55"/><stop offset="1" stop-color="#35588a"/></linearGradient><radialGradient id="svv-m"><stop offset="0" stop-color="#eaf2ff" stop-opacity=".5"/><stop offset="1" stop-color="#eaf2ff" stop-opacity="0"/></radialGradient><linearGradient id="svv-h" x2="0" y2="1"><stop stop-color="#dcebfb"/><stop offset="1" stop-color="#8fb2d8"/></linearGradient><linearGradient id="svv-f" x2="0" y2="1"><stop stop-color="#f7fbff"/><stop offset="1" stop-color="#b9d2ee"/></linearGradient></defs>
    <rect width="1600" height="340" fill="url(#svv-s)"/>${stars(5, 120, 0, 190)}
    <circle cx="1130" cy="92" r="92" fill="url(#svv-m)"/><circle cx="1130" cy="92" r="28" fill="#f3f7ff"/><g fill="#d5e1f6"><circle cx="1121" cy="84" r="6.5"/><circle cx="1138" cy="98" r="8.500"/><circle cx="1139" cy="79" r="4"/><circle cx="1121" cy="103" r="3.500"/></g>
    <path d="M0 262Q180 206 380 246T760 232T1120 250T1600 214V340H0Z" fill="#48709f"/>${pines}
    <path d="M0 292Q240 246 520 278T1010 262T1600 270V340H0Z" fill="url(#svv-h)"/>
    <path d="M968 268h30v-46h-30z" fill="#6b4a3a"/><path d="M962 224l21-52 21 52z" fill="#f1f7ff"/><path d="M983 172v-16m-6 6h12" stroke="#f6cf6b" stroke-width="3"/><path d="M978 268v-18q5-7 10 0v18zM979 236q4-6 8 0v7h-8z" fill="#ffd27a"/>
    ${cabin(1010, 276, 78)}${cabin(1112, 270, 62, '#4b3a55', '#352a3e', 1)}${cabin(1196, 280, 88, '#6b3b2c', '#4a271c')}
    ${lamp(1105, 292, 58)}${lamp(1312, 304, 66)}
    ${bigTree(1448, 306, 214, 'svv-tr')}
    <path d="M0 318Q300 286 640 308T1180 296T1600 306V340H0Z" fill="url(#svv-f)"/>
    ${gift(1386, 318, 30, 24)}${gift(1420, 322, 24, 32, '#2f8f6b', '#1f6b4e', '#f3f7ff')}${gift(1470, 321, 36, 22, '#3d6fd6', '#2a4fa0', '#f6cf6b')}${gift(1512, 318, 24, 27, '#8d4bd1', '#6a35a3', '#ffd9e0')}
    ${snowman(1338, 318, 34)}`);
}

// 0, 2, 6, 7 as a 5 x 7 board of light bulbs
const BULBS = { 0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'] };
function bulbSign(text, x, y, d, on) {
  const w = text.length * 6 * d - d, pad = d * 1.1;
  let out = `<rect x="${r1(x - pad)}" y="${r1(y - pad)}" width="${r1(w - d + pad * 2)}" height="${r1(6 * d + pad * 2)}" rx="${r1(d * .7)}" fill="#0b1020" stroke="${on ? '#f6cf6b' : '#39415c'}" stroke-width="2"/>`, dim = '', lit = '';
  [...text].forEach((ch, k) => BULBS[ch].forEach((row, j) => [...row].forEach((b, i) => {
    const cx = r1(x + (k * 6 + i) * d), cy = r1(y + j * d);
    if (b === '1' && on) lit += `<circle${(i + j * 3 + k) % 4 ? '' : ' class="tw"'} cx="${cx}" cy="${cy}" r="${r1(d * .36)}"/>`; else dim += `<circle cx="${cx}" cy="${cy}" r="${r1(d * .2)}"/>`;
  })));
  return out + `<g fill="#2a3150">${dim}</g>${lit ? `<g fill="#ffe9a8">${lit}</g>` : ''}`;
}
function skyline(seed, base, lo, hi, fill, win, x0 = -20, x1 = 1620) {
  const R = rnd(seed);
  let x = x0, d = '', w1 = '', tops = '';
  while (x < x1) {
    const w = 34 + Math.floor(R() * 44), h = lo + R() * (hi - lo), t = base - h;
    d += `M${r1(x)} ${base}V${r1(t)}h${w}V${base}z`;
    if (R() < .3) d += `M${r1(x + w * .25)} ${r1(t)}v-10h${r1(w * .5)}v10z`;
    if (R() < .22) tops += `M${r1(x + w / 2)} ${r1(t - 8)}v-18`;
    if (win) for (let yy = t + 9; yy < base - 8; yy += 11) for (let xx = x + 6; xx < x + w - 7; xx += 9) if (R() < .42) w1 += `M${r1(xx)} ${r1(yy)}h4v5h-4z`;
    x += w + Math.floor(R() * 5);
  }
  return `<path d="${d}" fill="${fill}"/>${tops ? `<path d="${tops}" stroke="${fill}" stroke-width="2.5"/>` : ''}${w1 ? `<path d="${w1}" fill="${win}"/>` : ''}`;
}
function timesBall(cx, cy, r) {
  let lines = '';
  for (const k of [.92, .62, .25]) lines += `<ellipse cx="${cx}" cy="${cy}" rx="${r1(r * k)}" ry="${r}"/>`;
  for (const k of [-.66, -.33, 0, .33, .66]) { const w = r * Math.sqrt(1 - k * k); lines += `<path d="M${r1(cx - w)} ${r1(cy + k * r)}Q${cx} ${r1(cy + k * r + r * .14)} ${r1(cx + w)} ${r1(cy + k * r)}"/>`; }
  let sp = '';
  [[-.45, -.5], [.3, -.62], [.55, -.1], [-.1, -.12], [-.62, .12], [.18, .4], [-.32, .55], [.6, .42]].forEach(([a, b], i) => { sp += `<path class="tw" d="M${r1(cx + a * r)} ${r1(cy + b * r - r * .13)}l${r1(r * .04)} ${r1(r * .09)}l${r1(r * .09)} ${r1(r * .04)}l${r1(-r * .09)} ${r1(r * .04)}l${r1(-r * .04)} ${r1(r * .09)}l${r1(-r * .04)} ${r1(-r * .09)}l${r1(-r * .09)} ${r1(-r * .04)}l${r1(r * .09)} ${r1(-r * .04)}z" fill="${['#fff', '#ffe9a8', '#c8f1ff', '#ffd1f0'][i % 4]}"/>`; });
  return `<circle cx="${cx}" cy="${cy}" r="${r1(r * 2.4)}" fill="url(#svb-g)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#svb-b)"/><g fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1">${lines}</g>${sp}`;
}
function cityScene(party) {
  return scene(`<defs><linearGradient id="svb-s" x2="0" y2="1"><stop stop-color="#050716"/><stop offset=".6" stop-color="${party ? '#2a1546' : '#131a3f'}"/><stop offset="1" stop-color="${party ? '#7a2f5e' : '#3a3470'}"/></linearGradient><radialGradient id="svb-g"><stop offset="0" stop-color="#bfe6ff" stop-opacity=".55"/><stop offset="1" stop-color="#bfe6ff" stop-opacity="0"/></radialGradient><radialGradient id="svb-b" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#a9dcff"/><stop offset=".65" stop-color="#6b7cf0"/><stop offset="1" stop-color="#4a2f9e"/></radialGradient><linearGradient id="svb-w" x2="0" y2="1"><stop stop-color="#1b2242"/><stop offset="1" stop-color="#0c1026"/></linearGradient></defs>
    <rect width="1600" height="340" fill="url(#svb-s)"/>${stars(11, 90, 0, 170)}
    <g opacity=".55">${skyline(7, 340, 70, 150, party ? '#4a2458' : '#252b5c', party ? '#ffd9a0' : '#8f9be0')}</g>
    ${skyline(19, 340, 40, 118, '#10142f', '#ffd98a', -20, 1250)}
    <path d="M1262 340V214h34v-20h184v20h34v126z" fill="url(#svb-w)"/><path d="M1296 194h184v5h-184z" fill="#2c3563"/>
    <path d="M1385 194V44h6v150z" fill="#8b96c9"/><path d="M1388 44v-12" stroke="#c7d0f5" stroke-width="2"/><path d="M1372 194l16-40 16 40z" fill="none" stroke="#5a659c" stroke-width="2.5"/>
    ${party ? '' : '<g class="sv-ball">' + timesBall(1388, 62, 25) + '</g>'}
    ${bulbSign('2027', 1280 + 8, 232, 9.4, party)}
    ${skyline(43, 340, 16, 44, '#0a0d22', '', 1240, 1640)}
    ${party ? '<g class="sv-ball">' + timesBall(1388, 168, 25) + '</g>' : ''}`);
}
function treeRoomScene() {
  let orn = '';
  [[520, 40, '#c62f45'], [610, 66, '#f6cf6b'], [700, 34, '#2f8f6b'], [820, 58, '#6fa8ff'], [1240, 44, '#f6cf6b'], [1330, 74, '#c62f45'], [1430, 38, '#2f8f6b'], [1520, 62, '#f3f7ff']].forEach(([x, l, c]) => {
    orn += `<path d="M${x} 0v${l}" stroke="#d9b45c" stroke-width="1.5" opacity=".7"/><rect x="${x - 4}" y="${l}" width="8" height="6" rx="1.5" fill="#d9b45c"/><circle cx="${x}" cy="${l + 18}" r="13" fill="${c}"/><path d="M${x - 12} ${l + 22}q12 9 24 0a13 13 0 0 1-24 0z" fill="#000" opacity=".18"/><circle cx="${x - 5}" cy="${l + 13}" r="3" fill="#fff" opacity=".7"/>`;
  });
  return scene(`<defs><linearGradient id="svt-s" x2="0" y2="1"><stop stop-color="#1a0712"/><stop offset=".6" stop-color="#4a1022"/><stop offset="1" stop-color="#7a1c2c"/></linearGradient><radialGradient id="svt-g"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient><linearGradient id="svt-f" x2="0" y2="1"><stop stop-color="#f7fbff"/><stop offset="1" stop-color="#c3cfe6"/></linearGradient></defs>
    <rect width="1600" height="340" fill="url(#svt-s)"/>${stars(23, 70, 0, 200)}
    <ellipse cx="1030" cy="230" rx="430" ry="210" fill="url(#svt-g)"/>
    ${pine(640, 306, 120, '#2c1a2a', '#40243a', '#c9b7cf')}${pine(716, 310, 88, '#2c1a2a', '#40243a', '#c9b7cf')}${pine(1330, 308, 130, '#2c1a2a', '#40243a', '#c9b7cf')}${pine(1452, 312, 96, '#2c1a2a', '#40243a', '#c9b7cf')}${pine(1540, 308, 120, '#2c1a2a', '#40243a', '#c9b7cf')}
    ${orn}${bigTree(1030, 312, 246, 'svt-tr')}
    <path d="M0 318Q260 288 600 308T1150 304T1600 298V340H0Z" fill="url(#svt-f)"/>
    ${gift(902, 322, 44, 34)}${gift(934, 326, 30, 44, '#2f8f6b', '#1f6b4e', '#f6cf6b')}${gift(1072, 325, 50, 30, '#f3f0ea', '#d4cdc2', '#c62f45')}${gift(1128, 322, 32, 40, '#c62f45', '#96202f', '#f3f7ff')}${gift(1166, 325, 26, 24, '#d9a93c', '#ad8326', '#96202f')}${gift(866, 325, 30, 24, '#d9a93c', '#ad8326', '#96202f')}`);
}
function iceScene() {
  const R = rnd(77);
  const peak = (x, y, w, h, a, b, c) => `<path d="M${r1(x - w)} ${y}L${r1(x - w * .42)} ${r1(y - h * .5)}L${r1(x - w * .3)} ${r1(y - h * .44)}L${x} ${r1(y - h)}L${r1(x + w * .28)} ${r1(y - h * .52)}L${r1(x + w * .4)} ${r1(y - h * .58)}L${r1(x + w)} ${y}Z" fill="${a}"/><path d="M${x} ${r1(y - h)}L${r1(x + w * .28)} ${r1(y - h * .52)}L${r1(x + w * .4)} ${r1(y - h * .58)}L${r1(x + w)} ${y}H${r1(x + w * .1)}L${r1(x - w * .08)} ${r1(y - h * .4)}L${r1(x + w * .06)} ${r1(y - h * .6)}Z" fill="${b}"/><path d="M${x} ${r1(y - h)}L${r1(x + w * .15)} ${r1(y - h * .74)}L${r1(x + w * .03)} ${r1(y - h * .66)}L${r1(x - w * .06)} ${r1(y - h * .76)}L${r1(x - w * .17)} ${r1(y - h * .7)}Z" fill="${c}"/>`;
  let ice = '', streak = '', spikes = '';
  for (let x = -10; x < 1610;) { const w = 14 + R() * 30, h = 16 + R() * R() * 78; ice += `M${r1(x)} 0h${r1(w)}L${r1(x + w * .55)} ${r1(h)}z`; x += w * (.8 + R() * .5); }
  for (let i = 0; i < 46; i++) { const x = R() * 1600, y = R() * 300, l = 40 + R() * 110; streak += `M${r1(x)} ${r1(y)}l${r1(-l)} ${r1(l * .22)}`; }
  for (let x = 380; x < 1640;) { const w = 26 + R() * 40, h = 20 + R() * 74, k = (R() - .35) * 26; spikes += `<path d="M${r1(x)} 340L${r1(x + w * .5 + k)} ${r1(334 - h)}L${r1(x + w)} 340Z" fill="#a8e4ff"/><path d="M${r1(x + w * .5 + k)} ${r1(334 - h)}L${r1(x + w)} 340H${r1(x + w * .45)}Z" fill="#4c9fd0"/><path d="M${r1(x + w * .5 + k)} ${r1(334 - h)}L${r1(x + w * .36)} 340h${r1(w * .07)}Z" fill="#fff" opacity=".7"/>`; x += w * (.9 + R() * 1.1); }
  return scene(`<defs><linearGradient id="svi-s" x2="0" y2="1"><stop stop-color="#02060f"/><stop offset=".55" stop-color="#0c2744"/><stop offset="1" stop-color="#2f6f99"/></linearGradient><linearGradient id="svi-i" x2="0" y2="1"><stop stop-color="#e2f7ff" stop-opacity=".95"/><stop offset="1" stop-color="#5fb8e6" stop-opacity=".75"/></linearGradient><radialGradient id="svi-m"><stop offset="0" stop-color="#d6f3ff" stop-opacity=".65"/><stop offset=".4" stop-color="#9fdcff" stop-opacity=".18"/><stop offset="1" stop-color="#9fdcff" stop-opacity="0"/></radialGradient></defs>
    <rect width="1600" height="340" fill="url(#svi-s)"/>${stars(41, 50, 0, 150)}
    <circle cx="1010" cy="96" r="150" fill="url(#svi-m)"/><circle cx="1010" cy="96" r="30" fill="#e6f8ff"/>
    ${peak(620, 340, 250, 170, '#1a4568', '#123450', '#9fd4ef')}${peak(1380, 340, 300, 236, '#1f5178', '#153c5d', '#c4ebfb')}${peak(1000, 340, 230, 196, '#2b6a95', '#1b4c70', '#e6f9ff')}${peak(1190, 340, 170, 132, '#357ba8', '#235a80', '#e6f9ff')}
    <path d="${streak}" stroke="#e6f8ff" stroke-width="1.6" stroke-linecap="round" opacity=".3"/>${spikes}
    <path d="${ice}" fill="url(#svi-i)"/>`);
}

// ---------- Small art: Orbs, GubbyCoin, XP ----------
const orbBall = (x, y, r) => `<g transform="translate(${r1(x - r * 1.132)} ${r1(y - r * 1.132)}) scale(${(r / 10.6).toFixed(3)})" color="#f0b232"><path fill="currentColor" fill-rule="evenodd" d="M2.82 17.3A10.6 10.6 0 0 1 19.88 4.91A11.81 11.81 0 0 0 2.82 17.3zM21.18 6.7A10.6 10.6 0 0 1 4.12 19.09A11.81 11.81 0 0 0 21.18 6.7zM6.1 12a5.9 5.9 0 1 0 11.8 0a5.9 5.9 0 1 0-11.8 0zM8.49 12.49A3.54 3.54 0 0 1 12.49 8.49A6.2 6.2 0 0 0 8.49 12.49z"/></g>`;
function rewardArt(r, size) {
  const svg = inner => `<svg class="sv-art" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
  if (!r) return '';
  if (r.t === 'gubby') return svg('<circle cx="24" cy="24" r="17" fill="#0f766e"/><circle cx="24" cy="24" r="17" fill="none" stroke="#5eead4" stroke-width="2.4"/><circle cx="24" cy="24" r="12.500" fill="#134e4a"/><path d="M29.500 19.500A7.200 7.200 0 1 0 31 25h-6.200" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 17a14 14 0 0 1 8-6.500" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>');
  if (r.t === 'xp') return svg('<path d="M24 5l5.300 11.300 12.200 1.500-9 8.400 2.300 12.200L24 32.400 13.200 38.400l2.300-12.200-9-8.400 12.200-1.500z" fill="#8b9cff"/><path d="M24 5l5.300 11.300 12.200 1.500-9 8.400 2.300 12.200L24 32.400z" fill="#5b6ee8"/>');
  const n = num(r.n);
  if (n >= 3000) return svg(orbBall(16, 30, 11) + orbBall(33, 31, 10) + orbBall(25, 16, 11.5));
  if (n >= 1200) return svg(orbBall(17, 27, 12) + orbBall(33, 21, 10));
  return svg(orbBall(24, 24, 14.5));
}
const CHECK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.5A1.500 1.500 0 0 1 19 11.500v7a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500v-7A1.500 1.500 0 0 1 6.500 10H7zm2.200 0h5.600V7.500a2.800 2.800 0 0 0-5.600 0V10z"/></svg>';

const itemOf = r => (r && r.id ? winterItemOf(r.cat, r.id) : null);
const kindOf = cat => SHOP_KIND_LABELS[cat] || 'Item';
function rewardName(r) {
  if (!r) return '';
  if (r.t === 'orbs') return `${fmtOrbs(r.n)} Orbs`;
  if (r.t === 'gubby') return gubbySay(gubbyUnitsFrom(r.n));
  if (r.t === 'pick') return '1 of 3 limited items';
  const it = itemOf(r);
  return it ? it.name : 'Limited item';
}
const wearing = r => { const def = SHOP_CATEGORY_DEFS[r.cat]; return !!def && (r.cat === 'badges' ? equippedBadgesOf(myProfile).includes(r.id) : r.cat === 'avatar' ? itemWorn(r.cat, r.id) : myProfile[def.equipField] === r.id); };
const tileArt = r => { const it = itemOf(r); return it ? `<span class="bnd-art">${bundleTileArt(r.cat, it)}</span>` : `<span class="bnd-art sv-wait">${LOCK}</span>`; };
// The server put these on your account; the page's own copy catches up through the live profile, and this is right away
function markOwned(list) {
  (list || []).forEach(({ cat, id }) => { const def = SHOP_CATEGORY_DEFS[cat]; if (!def || !myProfile) return; const l = Array.isArray(myProfile[def.ownedField]) ? myProfile[def.ownedField] : []; if (!l.includes(id)) myProfile[def.ownedField] = [...l, id]; });
}

// ============================================================
// THE SEASONAL PASS
// ============================================================
const P = { el: null, sel: null, look: 0, run: null, busy: '', season: '', own: {} };     // (look: which of three you're looking at. own: a month's own part keeps its state there)
const passShown = () => !!P.el && P.el.isConnected && !P.el.classList.contains('hidden');
const levelsOf = s => s.season.levels, lastOf = s => levelsOf(s).length - 1;
// Rows: 'f' (free), 'p' (Seasonal Pass+) and 'e' (the endless Orbs after everything). The title for finishing the pass is
// on the free row, one past the last level.
const rewardAt = (s, row, lv) => (row === 'e' ? { t: 'orbs', n: s.season.endless.orbs } : row === 'f' && lv === lastOf(s) + 1 ? s.season.end : (levelsOf(s)[lv] || {})[row]) || null;
// Choose 1 of 3 (May): what you took at a level, and the pair you left there, which comes back with an endless reward
const isPick = r => !!r && r.t === 'pick', isItem = r => !!r && (r.t === 'item' || r.t === 'pick');
const pickLevels = s => levelsOf(s).map((l, lv) => lv).filter(lv => isPick(levelsOf(s)[lv].f));
const tookAt = (s, lv) => { const r = rewardAt(s, 'f', lv), id = s.claimed.m[lv]; return isPick(r) && id ? r.of.find(x => x.id === id) || null : null; };
const leftWith = (s, k) => { const lv = pickLevels(s)[k - 1], took = lv && tookAt(s, lv); return took ? { lv, of: rewardAt(s, 'f', lv).of.filter(x => x !== took) } : null; };
const endlessLeft = s => Math.max(0, num(s.xp.endless) - num(s.claimed.e));
// 'claimed', 'ready', 'plus' (needs Frixion Pro) or 'locked' (a higher level)
function stateOf(s, row, lv) {
  if (row === 'e') return endlessLeft(s) ? 'ready' : 'locked';
  if (s.claimed[row].includes(lv)) return 'claimed';
  if (row === 'p' && !s.plan.plus) return 'plus';
  return lv <= s.xp.level + (s.xp.level >= lastOf(s) ? 1 : 0) ? 'ready' : 'locked';
}
// What the big card shows until you pick something: something to claim, else the next limited item
function pickReward(s) {
  const all = [];
  const add = (row, lv) => { const r = rewardAt(s, row, lv); if (r) all.push({ row, lv, r, st: stateOf(s, row, lv) }); };
  levelsOf(s).forEach((l, lv) => { add('f', lv); add('p', lv); });
  add('f', lastOf(s) + 1); add('e', 0);
  const hit = all.find(x => x.st === 'ready' && isItem(x.r)) || all.find(x => x.st === 'ready')
    || all.find(x => isItem(x.r) && x.st === 'locked') || all[all.length - 1];
  return { row: hit.row, lv: hit.lv };
}
function stageHTML(s) {
  const { row, lv } = P.sel, whole = rewardAt(s, row, lv), three = isPick(whole), took = three ? tookAt(s, lv) : null, r = three ? whole.of[P.look] || whole.of[0] : whole;
  const it = itemOf(r), st = stateOf(s, row, lv), item = r && r.t === 'item', last = lastOf(s), more = row === 'e', en = s.season.endless, back = more ? leftWith(s, num(s.claimed.e) + 1) : null;
  const at = three ? pickLevels(s).indexOf(lv) + 1 : 0, later = took && r !== took && num(s.claimed.e) < at;     // (one you left, not back yet)
  let xpLeft = more ? en.xp : 0;
  for (let i = s.xp.level + 1; i <= Math.min(more ? last : lv, last); i++) xpLeft += levelsOf(s)[i].need;
  xpLeft = Math.max(0, xpLeft - s.xp.into);
  let btn;
  if (P.busy) btn = '<button type="button" class="sp-btn" disabled>Please wait...</button>';
  else if (st === 'ready' && three) btn = `<button type="button" class="sp-btn" data-sv="claim" data-pick="${esc(r.id)}"${it ? '' : ' disabled'}>Choose ${esc(rewardName(r))}</button>`;
  else if (later) btn = `<div class="sp-stage-need">${LOCK} Comes back after level ${last}, Infinity ${at}</div>`;
  else if (st === 'ready') btn = `<button type="button" class="sp-btn" data-sv="claim">${more ? `Claim ${fmtOrbs(endlessLeft(s) * en.orbs)} Orbs` : 'Claim'}</button>`;
  else if (st === 'plus') btn = '<button type="button" class="sp-btn is-plus" data-sv="plans">Get it with Frixion Pro</button>';
  else if (st === 'locked') btn = `<div class="sp-stage-need">${LOCK} ${xpLeft.toLocaleString()} XP to go</div>`;
  else if (item && it) { const on = wearing(r); btn = `<button type="button" class="sp-btn is-quiet" data-sv="wear" data-cat="${esc(r.cat)}" data-id="${esc(r.id)}" data-off="${on ? 1 : ''}">${on ? 'Unequip' : 'Equip'}</button>`; }
  else btn = `<div class="sp-stage-need is-done">${CHECK} Claimed</div>`;
  const tabs = !three ? '' : `<div class="sp-three" role="group" aria-label="Choose 1 of 3">${whole.of.map((x, i) => `<button type="button" class="sp-three-i${x === r ? ' is-on' : ''}${x === took ? ' is-took' : ''}" data-sv="three" data-i="${i}" aria-pressed="${x === r}" aria-label="${esc(rewardName(x))}">${tileArt(x)}${x === took ? `<span class="sp-mark is-check">${CHECK}</span>` : ''}</button>`).join('')}</div>`;
  return `<div class="sp-stage-top"><span>${more ? 'Infinity' : lv > last ? `After level ${last}` : lv ? `Level ${lv}` : 'Instant'}</span><span class="sp-stage-row${row === 'p' ? ' is-plus' : ''}">${row === 'p' ? 'Seasonal Pass+' : 'Free'}</span></div>
    <div class="sp-stage-art${item ? ` is-${esc(r.cat)}` : ''}">${it ? shopItemPreviewHTML(r.cat, it) : rewardArt(r, 84)}</div>
    ${tabs}<div class="sp-stage-name">${esc(rewardName(r))}</div>
    <div class="sp-stage-desc">${item ? `<b>Limited ${esc(kindOf(r.cat))}.</b> ${esc(it ? it.desc : '')}` : more ? `After level ${last}, every ${en.xp} XP gives ${fmtOrbs(en.orbs)} more Orbs${back ? ` and the 2 items you left at level ${back.lv}` : ''}. There is no limit.` : r.t === 'orbs' ? 'Orbs for the Shop, games and the Bank.' : 'GubbyCoin added to your wallet.'}</div>${btn}`;
}
const BOW = '<svg class="sp-bow" viewBox="0 0 60 30" width="58" height="29" aria-hidden="true"><path d="M30 20C18 2 4 2 5 13s16 11 25 7z" fill="#ffd970"/><path d="M30 20C42 2 56 2 55 13s-16 11-25 7z" fill="#f0b93a"/><path d="M12 13q6-5 14 5M48 13q-6-5-14 5" stroke="#a8741a" stroke-width="1.600" fill="none"/><rect x="24.500" y="13" width="11" height="11" rx="3" fill="#ffe9a3"/><path d="M27 23l-7 7h7l3-5 3 5h7l-7-7z" fill="#e0a52c"/></svg>';
const SHARDS = '<svg class="sp-bow" viewBox="0 0 90 34" width="88" height="33" aria-hidden="true"><path d="M8 34L16 14l10 20zM64 34l12-22 8 22z" fill="#5fb8e6"/><path d="M22 34L34 6l12 28zM48 34l12-24 8 24z" fill="#a8e4ff"/><path d="M34 6l12 28H34zM60 10l8 24h-9z" fill="#4c9fd0"/><path d="M36 34L46 0l12 34z" fill="#e6f9ff"/><path d="M46 0l12 34H45z" fill="#8fd4f5"/></svg>';
// How each month's pass looks: the picture at the top (scene), what goes over it (air), the picture behind your level
// (badge) and what sits on a milestone's square (ms). A later month brings its own files: season.look, from the server.
const LOOKS = {
  christmas: {
    scene: treeRoomScene, air: '<div class="sv-snow" aria-hidden="true"></div>', ms: BOW,
    badge: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="41" y="0" width="18" height="13" rx="3" fill="#d9a93c"/><circle cx="50" cy="55" r="44" fill="#f6cf6b"/><circle cx="50" cy="55" r="39" fill="#b3223a"/><path d="M50 16a39 39 0 0 1 0 78 52 52 0 0 0 0-78z" fill="#871428"/><path d="M22 38a33 33 0 0 1 17-15" stroke="#ff9aa8" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
  },
  ice: {
    scene: iceScene, air: '<div class="sv-snow is-storm" aria-hidden="true"></div>', ms: SHARDS,
    badge: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2l40 22 6 44-32 30H30L4 66l8-42z" fill="#e6f9ff"/><path d="M50 9l34 19 5 37-27 25H34L11 64l7-36z" fill="#12507a"/><path d="M50 9l34 19 5 37-27 25-12-8z" fill="#0b3557"/><path d="M50 9L18 28l-7 36z" fill="#2b84b5"/></svg>',
  },
};
const lookName = se => (LOOKS[se.theme] ? se.theme : 'christmas');
const lookLoads = new Map();     // theme -> 'loading', or 'failed' (then December's look stands in until the pass is opened again)
let lookTry = 0;                 // (another address each time: some browsers remember a failed import)
// Whether the page can be drawn now. If the month's own look isn't here yet, this gets it and draws the page after that.
function lookReady(se) {
  if (LOOKS[se.theme] || !se.look || lookLoads.get(se.theme) === 'failed') return true;
  if (!lookLoads.has(se.theme)) {
    lookLoads.set(se.theme, 'loading');
    const css = new Promise((ok, no) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = se.look.css; l.onload = ok; l.onerror = () => { l.remove(); no(new Error('no styles')); };
      document.head.appendChild(l);
    });
    const items = Promise.race([loadSeasonMonth(se.id), new Promise(ok => setTimeout(ok, 4000))]);   // (the page is drawn anyway if they take longer)
    Promise.all([import(se.look.js + (lookTry++ ? '&try=' + lookTry : '')), css, items]).then(([m]) => { LOOKS[se.theme] = m.LOOK; }, e => { console.warn('Seasonal Pass look:', e && e.message); lookLoads.set(se.theme, 'failed'); }).then(paintPass);
  }
  return false;
}
function cellHTML(s, row, lv, look) {
  const r = rewardAt(s, row, lv), three = isPick(r), ms = three || s.season.milestones.includes(lv), took = three ? tookAt(s, lv) : null;
  if (!r) return '<div class="sp-cell is-none"><span>Start</span></div>';
  const st = stateOf(s, row, lv), item = r.t === 'item' || !!took, one = took || r, sel = P.sel && P.sel.row === row && P.sel.lv === lv;
  if (three && !took) return pickCell(s, r, lv, st, sel, look);
  const label = item ? esc(rewardName(one)) : r.t === 'orbs' ? fmtOrbs(r.n) : esc(gubbyExact ? 'GubbyCoin' : gubbyText(gubbyUnitsFrom(r.n)));
  return `<button type="button" class="sp-cell is-${st}${item ? ' is-item' : ''}${ms ? ' is-ms' : ''}${sel ? ' is-sel' : ''}${three ? ' is-took' : ''}" data-sv="cell" data-row="${row}" data-lv="${lv}" aria-label="Level ${lv}, ${row === 'p' ? 'Seasonal Pass+' : 'free'}: ${esc(rewardName(one))}${st === 'claimed' ? ', claimed' : st === 'ready' ? ', ready to claim' : ''}">`
    + `${ms ? look.ms : ''}<span class="sp-cell-in"><span class="sp-cell-art">${item ? tileArt(one) : rewardArt(r, ms ? 50 : 40)}</span><span class="sp-cell-txt">${label}</span>${item ? `<span class="sp-cell-kind">${esc(kindOf(one.cat))}</span>` : ''}</span>`
    + `${st === 'claimed' ? `<span class="sp-mark is-check">${CHECK}</span>` : st === 'plus' ? `<span class="sp-mark">${LOCK}</span>` : st === 'ready' ? '<span class="sp-go" data-sv="claim-here">Claim</span>' : ''}</button>`;
}
// A level where you choose: its three items side by side, until one is taken
const pickCell = (s, r, lv, st, sel, look) => `<button type="button" class="sp-cell is-${st} is-item is-ms is-pick${sel ? ' is-sel' : ''}" data-sv="cell" data-row="f" data-lv="${lv}" aria-label="Level ${lv}, free: choose 1 of 3, ${esc(r.of.map(rewardName).join(', '))}${st === 'ready' ? ', ready to choose' : ''}">${look.pick || look.ms}<span class="sp-cell-in"><span class="sp-pick">${r.of.map(x => `<span>${tileArt(x).replace('>The ', '>')}</span>`).join('')}</span><span class="sp-cell-txt">Choose 1 of 3</span><span class="sp-cell-kind">${esc(kindOf(r.of[0].cat))}</span></span>${st === 'ready' ? '<span class="sp-go" data-sv="choose">Choose</span>' : ''}</button>`;
// After the last level: the pass's title, then the endless Orbs. Everyone who finishes gets both.
function endHTML(s) {
  const last = lastOf(s), done = s.xp.level >= last, en = s.season.endless, cell = (row, lv, cls, label, inner) => {
    const st = stateOf(s, row, lv), sel = P.sel && P.sel.row === row && P.sel.lv === lv;
    return `<button type="button" class="sp-cell is-tall is-${st} ${cls}${sel ? ' is-sel' : ''}" data-sv="cell" data-row="${row}" data-lv="${lv}" aria-label="${esc(label)}${st === 'claimed' ? ', claimed' : st === 'ready' ? ', ready to claim' : ''}"><span class="sp-cell-in">${inner}</span>`
      + `${st === 'claimed' ? `<span class="sp-mark is-check">${CHECK}</span>` : st === 'ready' ? '<span class="sp-go" data-sv="claim-here">Claim</span>' : ''}</button>`;
  };
  const t = s.season.end, it = itemOf(t);
  return (t ? `<div class="sp-col is-end" data-col="${last + 1}">${cell('f', last + 1, 'is-item', `After level ${last}: the title ${rewardName(t)}`, `<span class="sp-tall-h">Finish the pass</span><span class="sp-end-t">${it ? titleChipHTML(it) : LOCK}</span><span class="sp-cell-kind">Title</span>`)}</div>` : '')
    + `<div class="sp-col is-inf" data-col="inf"><span class="sp-inf-h">Infinity</span>${cell('e', 0, 'is-inf', `Infinity: ${en.orbs} Orbs for every ${en.xp} XP`, `${rewardArt({ t: 'orbs', n: 1e6 }, 72)}<span class="sp-cell-txt">${fmtOrbs(en.orbs)}</span><span class="sp-cell-kind">Every ${en.xp} XP</span><span class="sp-inf-n">&infin;${(num(s.claimed.e) + 1).toLocaleString()}</span>${done ? barHTML(s.xp.into, s.xp.need) : ''}`)}</div>`;
}
function trackHTML(s) {
  const look = LOOKS[lookName(s.season)], at = s.xp.level, last = lastOf(s), part = s.xp.need ? s.xp.into / s.xp.need : 0;
  const pct = v => Math.round(Math.max(0, Math.min(1, v)) * 100) + '%';
  const cols = levelsOf(s).map((l, lv) => {
    const fillL = lv <= at ? 1 : lv === at + 1 ? part * 2 - 1 : 0, fillR = lv < at ? 1 : lv === at ? part * 2 : 0;
    return `<div class="sp-col${s.season.milestones.includes(lv) || isPick(l.f) ? ' is-ms' : ''}${lv <= at ? ' is-reached' : ''}${lv === last ? ' is-last' : ''}" data-col="${lv}"><div class="sp-slot is-free">${cellHTML(s, 'f', lv, look)}</div><div class="sp-step" style="--l:${pct(fillL)};--r:${pct(fillR)}"><b>${lv}</b></div><div class="sp-slot is-plus">${cellHTML(s, 'p', lv, look)}</div></div>`;
  }).join('') + endHTML(s);
  return `<section class="sp-track-box" aria-label="Rewards">
    <button type="button" class="sp-arrow is-l" data-sv="left" aria-label="Back"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="sp-rows" aria-hidden="true"><span>Free</span><span class="is-plus">${s.plan.plus ? '' : LOCK} Seasonal Pass+</span></div>
    <div class="sp-track"><div class="sp-cols">${cols}</div></div>
    <button type="button" class="sp-arrow is-r" data-sv="right" aria-label="Forward"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
  </section>`;
}
const barHTML = (have, need) => `<div class="sp-bar"><i style="width:${Math.round(Math.min(1, need ? have / need : 1) * 100)}%"></i></div>`;
function questsHTML(title, set, note) {
  const rows = set.quests.map(q => `<div class="sp-q${q.done ? ' is-done' : ''}"><div class="sp-q-main"><span class="sp-q-txt">${esc(q.text)}</span><span class="sp-q-n">${q.done ? CHECK : `${num(q.have).toLocaleString()} / ${q.need.toLocaleString()}`}</span></div>${q.need > 1 && !q.done ? barHTML(q.have, q.need) : ''}<span class="sp-q-xp">+${Math.floor(q.xp)} XP</span></div>`).join('');
  return `<section class="sp-card"><div class="sp-card-h"><h3>${title}</h3><span>${note} <b data-fx-until="${set.endsAt}">${F.left(set.endsAt - F.now())}</b></span></div>${rows}</section>`;
}
function passHTML(s) {
  const se = s.season, x = s.xp, look = LOOKS[lookName(se)], plan = s.plan;
  const chips = [`<span class="sp-chip">Ends in <b data-fx-until="${se.endsAt}">${F.left(se.endsAt - F.now())}</b></span>`];
  if (se.boost > 1) chips.push(`<span class="sp-chip is-boost" title="${esc(se.boostWhy)}"><b>${se.boost}x XP</b> for everyone</span>`);
  if (plan.mult > 1) chips.push(`<span class="sp-chip is-boost"><b>${plan.mult}x XP</b> with ${esc(plan.name)}</span>`);
  if (plan.plus) chips.push(`<span class="sp-chip is-plus">${CHECK} Seasonal Pass+</span>`);
  const last = lastOf(s), next = x.level < last, en = se.endless, choose = num(s.choose), all = num(s.ready) - choose, gold = s.golden, more = look.more ? look.more(s) : null;
  if (gold && gold.on) chips.push(`<span class="sp-chip is-boost is-gold"><b>2x XP</b> for <b data-fx-until="${gold.until}">${F.left(gold.until - F.now())}</b></span>`);
  return `<div class="sp-page sp-${lookName(se)}${look.dark && nightNow() ? ' is-dark' : ''}">
    <header class="sp-hero">${look.scene(s)}${look.air}
      <div class="sp-hero-l">
        <h2 class="sp-title">${esc(se.name)}</h2><p class="sp-blurb">${esc(se.month)} Seasonal Pass. ${esc(se.blurb)}</p><div class="sp-chips">${chips.join('')}</div>
        <div class="sp-lvl"><div class="sp-lvl-b">${look.badge}<span><i>Level</i><b>${x.level}</b></span></div>
          <div class="sp-lvl-t"><div class="sp-lvl-n">${next ? `<b>${x.into.toLocaleString()}</b> / ${x.need.toLocaleString()} XP to level ${x.level + 1}` : `Pass finished. <b>${x.into.toLocaleString()}</b> / ${x.need.toLocaleString()} XP to ${fmtOrbs(en.orbs)} more Orbs`}</div>${barHTML(x.into, x.need)}
          ${s.ready || more ? `<div class="sp-lvl-go">${all ? `<button type="button" class="sp-btn" data-sv="claim-all"${P.busy ? ' disabled' : ''}>${all === 1 ? 'Claim 1 reward' : `Claim all ${all.toLocaleString()} rewards`}</button>` : ''}${choose ? `<button type="button" class="sp-btn${all ? ' is-quiet' : ''}" data-sv="choose">${choose === 1 ? 'Choose 1 reward' : `Choose ${choose} rewards`}</button>` : ''}${more ? `<button type="button" class="sp-btn${all || choose ? ' is-quiet' : ''}" data-sv="to" data-to="${more.to}">${esc(more.text)}</button>` : ''}</div>` : ''}</div></div>
      </div>
      <aside class="sp-stage" aria-live="polite">${stageHTML(s)}</aside>
    </header>
    ${prevHTML(s)}
    ${trackHTML(s)}
    ${look.extra ? look.extra(s, OWN) : ''}
    ${plan.plus ? '' : `<section class="sp-plus"><div><b>Seasonal Pass+</b><span>A second row of rewards, with ${esc(rewardName(rewardAt(s, 'p', 0)))} unlocked instantly. Included with Frixion Pro, Ultra and Max. Get it later and you still get everything up to your level.</span></div><button type="button" class="sp-btn is-plus" data-sv="plans">See the plans</button></section>`}
    <div class="sp-cards">${questsHTML('Today', s.daily, 'New ones in')}${questsHTML('This week', s.weekly, 'New ones in')}
      <section class="sp-card"><div class="sp-card-h"><h3>How to get XP</h3></div>
        <div class="sp-how"><b>Play games.</b> Every 1,000 Orbs you earn from games gives ${Math.round(1000 / x.perOrbs)} XP. Today: ${Math.floor(x.games).toLocaleString()} of ${Math.floor(x.gamesMax).toLocaleString()} XP.</div>${barHTML(x.games, x.gamesMax)}
        <div class="sp-how"><b>Do quests.</b> They're tracked automatically, and the XP is added when one is done.</div>
        <div class="sp-how"><b>Have Frixion Ultra or Max.</b> Ultra gets 1.5x XP and Max gets 2x.</div>
        <div class="sp-how"><b>Keep going after level ${last}.</b> Every ${en.xp} XP after that gives ${fmtOrbs(en.orbs)} Orbs, with no limit.${pickLevels(s).length ? ` The first ${pickLevels(s).length} also bring back the 2 items you left at each choice.` : ''}</div>
        ${se.boost > 1 ? `<div class="sp-how">${esc(se.boostWhy)}</div>` : ''}
        <div class="sp-how is-faint">You keep limited items permanently. Rewards you reached can still be claimed for a week after the pass ends.</div></section></div>
  </div>`;
}
// A look with a page for after dark (LOOK.dark) says which one is drawn: true, false, or null for the clock of whoever looks
const inLight = (s, f) => { const look = s && s.season && LOOKS[lookName(s.season)], v = look && look.dark ? look.dark(P.own) : null; return typeof nightView === 'function' ? nightView(v, f) : f(); };
const prevHTML = s => (s.prev ? `<section class="sp-prev"><span>You still have ${plural(s.prev.ready, 'reward')} from ${esc(s.prev.month)}'s pass. You can claim ${s.prev.ready === 1 ? 'it' : 'them'} until ${lastDay(s.prev.until)}.</span><button type="button" class="sp-btn" data-sv="claim-prev">Claim ${s.prev.ready === 1 ? 'it' : 'them'}</button></section>` : '');

function stopRun() { if (P.run) { P.run.stop(); P.run = null; } }
function runStage() {
  stopRun();
  const cv = P.el && P.el.querySelector('.sp-stage canvas[data-fx]');
  if (cv) P.run = fxRun(cv, cv.dataset.fx, { seed: 7 });
}
const LOADING = '<div class="hol-loading"><span class="hol-spin" aria-hidden="true"></span>Loading the Seasonal Pass...</div>';
function paintPass() {
  if (!P.el || !P.el.isConnected) return;
  const s = F.state(), old = P.el.querySelector('.sp-track'), top = P.el.scrollTop, keep = old && P.season === (s && s.season && s.season.id) ? old.scrollLeft : null;
  stopRun();
  if (!uid()) { P.el.innerHTML = '<div class="shop-empty-state"><b>Sign in first</b><span>Your Seasonal Pass is tied to your account.</span></div>'; return; }
  if (!s) {
    P.el.innerHTML = F.error() && !F.loading() ? `<div class="shop-empty-state"><b>The Seasonal Pass didn't load</b><span>${esc(F.error())}</span><button type="button" class="btn-accent-inline slim" data-sv="retry">Try Again</button></div>`
      : LOADING;
    return;
  }
  if (!s.season) { P.el.innerHTML = `<div class="sp-page">${prevHTML(s)}<div class="shop-empty-state"><b>No Seasonal Pass right now</b><span>Check back later for the next one.</span></div></div>`; P.season = ''; return; }
  if (!lookReady(s.season)) { P.el.innerHTML = LOADING; return; }
  if (P.season !== s.season.id) { P.season = s.season.id; P.sel = null; P.own = {}; }
  if (!P.sel) { P.sel = pickReward(s); P.look = 0; }
  P.el.innerHTML = inLight(s, () => passHTML(s));
  P.el.scrollTop = top;
  const track = P.el.querySelector('.sp-track');
  if (keep != null) track.scrollLeft = keep; else { toLevel(P.sel.row === 'e' ? 'inf' : Math.max(P.sel.lv && stateOf(s, P.sel.row, P.sel.lv) === 'ready' ? P.sel.lv : 0, s.xp.level), false); const e = edges(track); track.scrollLeft = Math.max(e.l, Math.min(e.r, track.scrollLeft)); }
  wireTrack(track);
  if (P.slide && Date.now() - P.slide.at < 900) toLevel(P.slide.lv);   // (painted anew while it was on its way)
  wireFxPreviews(P.el.querySelector('.sp-cols'));
  runStage();
  const own = P.el.querySelector('.sp-own'), look = LOOKS[lookName(s.season)];
  if (own) wireFxPreviews(own);
  if (own && look.wire) look.wire(own, s, OWN);
}
// Brings a level to the middle. Whatever is clicked slides there (the user, 2027-01-01: "if I click ice cube it slides and
// goes to the middle"), also the first and the last ones: the row has room for it at both ends (.sp-cols in season.css).
function toLevel(lv, smooth = true) {
  const track = P.el.querySelector('.sp-track'), col = track && track.querySelector(`[data-col="${lv}"]`);
  if (!col) return;
  track.scrollTo({ left: col.offsetLeft - (track.clientWidth - col.clientWidth) / 2, behavior: smooth && !fxStill() ? 'smooth' : 'auto' });
}
const slideTo = lv => { P.slide = { lv, at: Date.now() }; toLevel(lv); };
// How far the row goes without showing that room: where it opens, and where the arrows end
function edges(track) {
  const box = track.firstElementChild, css = getComputedStyle(box), side = track.parentElement.querySelector('.sp-rows');
  return { l: Math.max(0, parseFloat(css.paddingLeft) - side.offsetWidth - 12), r: Math.min(track.scrollWidth - track.clientWidth, box.offsetWidth - parseFloat(css.paddingRight) + 56 - track.clientWidth) };
}
// Drag the track with the mouse (a finger scrolls it by itself)
function wireTrack(track) {
  const arrows = () => { const a = P.el.querySelectorAll('.sp-arrow'); if (a.length < 2) return; const e = edges(track); a[0].disabled = track.scrollLeft < e.l + 4; a[1].disabled = track.scrollLeft > e.r - 4; };
  track.addEventListener('scroll', arrows, { passive: true });
  arrows();
  let from = null;
  track.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: track.scrollLeft, moved: false }; });
  track.addEventListener('pointermove', e => {
    if (!from) return;
    const d = e.clientX - from.x;
    if (!from.moved && Math.abs(d) < 6) return;
    if (!from.moved) { from.moved = true; track.setPointerCapture(e.pointerId); track.classList.add('is-drag'); }
    track.scrollLeft = from.left - d / (window.uiZoom || 1);
  });
  for (const ev of ['wheel', 'touchstart', 'pointerdown']) track.addEventListener(ev, () => { P.slide = null; }, { passive: true });   // (moving it by hand wins)
  const end = () => { if (from && from.moved) { track.__dragged = Date.now(); track.classList.remove('is-drag'); } from = null; };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
}
function pick(row, lv, i = 0) {
  P.sel = { row, lv }; P.look = i;
  const took = row === 'f' ? tookAt(F.state(), lv) : null;
  if (took && !i) P.look = rewardAt(F.state(), 'f', lv).of.indexOf(took);
  P.el.querySelectorAll('.sp-cell.is-sel').forEach(c => c.classList.remove('is-sel'));
  const c = P.el.querySelector(`.sp-cell[data-row="${row}"][data-lv="${lv}"]`), st = P.el.querySelector('.sp-stage');
  if (c) c.classList.add('is-sel');
  st.innerHTML = inLight(F.state(), () => stageHTML(F.state()));
  runStage();
}
// The server said no: it may have been claimed or opened on another device, so ask what's true now
const behind = e => { if (e.status) F.load(); };
async function claim(body) {
  if (P.busy) return;
  P.busy = '1'; paintPass();
  try {
    const j = await F.call(body.action, body);
    P.busy = '';
    markOwned(j.got.items);
    const list = j.got.items.map(i => ({ t: 'item', ...i }));
    if (j.got.orbs) list.push({ t: 'orbs', n: j.got.orbs });
    if (j.got.gubby) list.push({ t: 'gubby', n: j.got.gubby });
    if (list.some(r => r.t === 'item')) showGot(list, list.length > 1 ? 'You got' : 'New limited item');
    else say(`Claimed ${listWords(list.map(rewardName))}.`);
    if (body.action !== 'claim') P.sel = null;
  } catch (e) { P.busy = ''; say(e.message, 'error'); behind(e); }
  paintPass();
}
const listWords = a => (a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
// The next level where something is waiting to be chosen, up on the big card
function chooseNext(lv) {
  const s = F.state(), at = lv === undefined ? pickLevels(s).find(l => stateOf(s, 'f', l) === 'ready') : lv;
  if (at === undefined) return;
  pick('f', at); slideTo(at);
  P.el.querySelector('.sp-stage').scrollIntoView({ block: 'nearest', behavior: fxStill() ? 'auto' : 'smooth' });
}
// What a month's own part (LOOK.extra and LOOK.wire in its file) works with: the element is .sp-own, own() its memory
const OWN = {
  F, num, plural, say, once: (b, f) => once(b, f), esc: v => esc(v), orbs: n => fmtOrbs(n), rewardArt, rewardName, tileArt, itemOf, kindOf, CHECK, LOCK, still: () => fxStill(), stills: el => wireFxPreviews(el), own: () => P.own, wearing, big: r => { const it = itemOf(r); return it ? shopItemPreviewHTML(r.cat, it) : LOCK; }, light: (v, f) => nightView(v, f), dark: () => nightNow(), fx: (cv, seed = 7) => fxRun(cv, cv.dataset.fx, { seed }), me: () => displayNameOf(myProfile), face: (size, deco) => avatarHTML(size, myProfile.avatarColor, initials(myProfile.username), null, myProfile.avatarUrl, deco), busy: () => !!P.busy, paint: () => paintPass(), pickLevels, tookAt, stateOf, rewardAt,
  claim, call: async (action, body) => { const j = await F.call(action, body); if (j.got) markOwned(j.got.items); return j; }, behind,
  got: (g, title) => { const list = g.items.map(i => ({ t: 'item', ...i })); if (g.orbs) list.push({ t: 'orbs', n: g.orbs }); if (g.gubby) list.push({ t: 'gubby', n: g.gubby }); showGot(list, title); },
};
export function openPass(el) { lookLoads.forEach((v, k) => { if (v === 'failed') lookLoads.delete(k); }); P.el = el; P.el.classList.add('sp-view'); P.sel = null; P.season = ''; P.own = {}; paintPass(); }

// ============================================================
// REWARDS ON SCREEN: what you just claimed, and opening gifts and poppers
// ============================================================
let over = null;
function closeOver() { if (over) { if (over.stop) over.stop(); over.el.remove(); over = null; document.removeEventListener('keydown', overKey, true); } }
function overKey(e) { if (e.key === 'Escape' && over && !over.locked) { e.stopPropagation(); closeOver(); } }
function openOver(cls, label, html) {
  closeOver();
  const el = document.createElement('div');
  el.className = 'sv-over ' + cls;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  el.innerHTML = html;
  document.body.appendChild(el);
  over = { el, stop: null, locked: false };
  document.addEventListener('keydown', overKey, true);
  return el;
}
const themeNow = () => { const s = F.state(), p = F.phase(), e = F.viewEvent(); return e ? e.id : p === 'newyears' || p === 'balldrop' ? 'party' : s && s.season ? lookName(s.season) : 'christmas'; };
function rewardCard(r, i) {
  const it = itemOf(r), item = r.t === 'item';
  return `<div class="sv-card${item ? ' is-item' : ''}" style="--i:${i}"><div class="sv-card-art${item ? ` is-${esc(r.cat)}` : ''}">${it ? shopItemPreviewHTML(r.cat, it) : item ? LOCK : rewardArt(r, 72)}</div><b>${r.t === 'xp' ? `${num(r.n).toLocaleString()} XP` : esc(rewardName(r))}</b><span>${item ? `Limited ${esc(kindOf(r.cat))}` : r.t === 'xp' ? 'Seasonal Pass' : r.t === 'orbs' ? 'Orbs' : 'Added to your wallet'}</span>${item && it ? `<button type="button" class="sp-btn is-quiet" data-sv="wear" data-cat="${esc(r.cat)}" data-id="${esc(r.id)}">Equip</button>` : ''}</div>`;
}
function showGot(list, title) {
  const el = openOver('is-got is-' + themeNow(), title, `<div class="sv-rays" aria-hidden="true"></div><div class="sv-over-in"><h2>${esc(title)}</h2><div class="sv-cards">${list.map(rewardCard).join('')}</div><div class="sv-over-foot"><button type="button" class="sp-btn" data-sv="close">Done</button></div></div>`);
  wireFxPreviews(el);
  el.querySelector('.sv-over-foot .sp-btn').focus({ preventScroll: true });   // (a long list starts at its first reward)
}
const GIFT_ART = `<svg viewBox="0 0 200 190" aria-hidden="true"><ellipse cx="100" cy="178" rx="78" ry="9" fill="#000" opacity=".3"/><g class="sv-box"><rect x="34" y="84" width="132" height="92" rx="7" fill="#c62f45"/><path d="M118 84h41a7 7 0 0 1 7 7v78a7 7 0 0 1-7 7h-41z" fill="#96202f"/><rect x="88" y="84" width="24" height="92" fill="#f6cf6b"/><path d="M104 84h8v92h-8z" fill="#d9a93c"/></g><g class="sv-lid"><rect x="24" y="58" width="152" height="32" rx="7" fill="#d83a52"/><path d="M122 58h47a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7h-47z" fill="#a82638"/><rect x="86" y="58" width="28" height="32" fill="#ffdf8a"/><path d="M100 58C70 14 34 22 40 44s40 20 60 14z" fill="#ffd970"/><path d="M100 58c30-44 66-36 60-14s-40 20-60 14z" fill="#f0b93a"/><path d="M54 42q18-8 40 12M146 42q-18-8-40 12" stroke="#b27c1c" stroke-width="3" fill="none"/><rect x="88" y="42" width="24" height="22" rx="6" fill="#ffe9a3"/></g></svg>`;
const POPPER_ART = `<svg viewBox="0 0 200 190" aria-hidden="true"><g class="sv-box"><path d="M38 172L92 62l58 58z" fill="#7c3aed"/><path d="M38 172l72-92 40 40z" fill="#5b21b6"/><path d="M58 131l35 24-16 9-27-17zM76 95l58 37-17 9-51-29z" fill="#f6cf6b"/><path d="M92 62c8-8 26-2 42 15s22 35 16 43-26 2-42-15-22-35-16-43z" fill="#2e1065"/></g><g class="sv-lid"><path d="M96 66c8-6 22 0 36 14s20 28 15 35-24 0-37-14-20-28-14-35z" fill="#f9d976"/><path d="M121 90q14-30 6-52M128 98q30-14 48-6M114 82q-8-24 6-44" stroke="#ff7ab6" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="160" cy="56" r="6" fill="#6fd3ff"/><circle cx="142" cy="30" r="5" fill="#ffd166"/><circle cx="178" cy="112" r="5" fill="#7ee787"/><path d="M160 28l9 4-7 8zM184 74l6 9-10 2z" fill="#ff5d6c"/></g></svg>`;
// Opens n of what you have: a shake, the lid goes, then what was inside
const kindView = kind => { const e = F.viewEvent(), v = e && e.kind === kind ? F.eventView() : null; return v ? { cls: e.id, boxArt: v.boxArt } : null; };
async function openBoxes(kind, n) {
  if (over && over.locked) return;
  const popper = kind === 'popper', word = F.boxName(kind, n), own = kindView(kind);   // (own: another event's file has its picture)
  const el = openOver(`is-open is-${own ? own.cls : popper ? 'party' : 'christmas'}`, `Opening ${word}`, `<div class="sv-rays" aria-hidden="true"></div><canvas class="sv-confetti" aria-hidden="true"></canvas><div class="sv-over-in"><div class="sv-unbox is-shake">${own ? own.boxArt() : popper ? POPPER_ART : GIFT_ART}</div><div class="sv-cards"></div><div class="sv-over-foot"></div></div>`);
  over.locked = true;
  const began = Date.now(), still = fxStill();
  // (a dead connection can take minutes to give up: after 8 seconds this can be closed)
  const slow = setTimeout(() => { if (!el.isConnected) return; over.locked = false; el.querySelector('.sv-over-foot').innerHTML = '<button type="button" class="sp-btn is-quiet" data-sv="close">Close</button>'; }, 8000);
  try {
    const j = await F.call('open', { kind, n });
    clearTimeout(slow);
    if (!el.isConnected) { say('What was inside is on your account now.'); return; }   // (closed while it took so long)
    const list = j.opened.map(o => (o.item ? { t: 'item', ...o.item } : o.orbs ? { t: 'orbs', n: o.orbs } : o.gubby ? { t: 'gubby', n: o.gubby } : { t: 'xp', n: o.xp }));
    markOwned(list.filter(r => r.t === 'item'));
    await wait(still ? 0 : Math.max(0, 850 - (Date.now() - began)));
    if (!el.isConnected) return;
    const box = el.querySelector('.sv-unbox');
    box.classList.remove('is-shake'); box.classList.add('is-gone');
    if (!still) over.stop = confetti(el.querySelector('.sv-confetti'), popper ? 130 : 70);
    await wait(still ? 0 : 420);
    if (!el.isConnected) return;
    box.remove();
    el.classList.add('is-shown');
    el.querySelector('.sv-cards').innerHTML = list.map(rewardCard).join('');
    wireFxPreviews(el.querySelector('.sv-cards'));
    const more = kind === (F.state().box || {}).kind ? F.state().box.have : ((F.state().leftover || {}).kind === kind ? F.state().leftover.have : 0);
    el.querySelector('.sv-over-foot').innerHTML = `${more ? `<button type="button" class="sp-btn" data-sv="open" data-kind="${kind}" data-n="1">Open another (${more} left)</button>` : ''}<button type="button" class="sp-btn ${more ? 'is-quiet' : ''}" data-sv="close">Done</button>`;
    over.locked = false;
    el.querySelector('.sp-btn').focus();
  } catch (e) { clearTimeout(slow); if (el.isConnected) closeOver(); say(e.message, 'error'); behind(e); }
}
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const PARTY = ['#ff5d6c', '#ffd166', '#6fd3ff', '#c084fc', '#7ee787', '#ffffff'];
// Falling paper from the middle of the screen; returns a function that stops it
function confetti(cv, n) {
  const c = cv.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr; c.scale(dpr, dpr);
  const bits = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 5 + Math.random() * 11; return { x: w / 2, y: h * .52, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .3, s: 5 + Math.random() * 6, c: PARTY[i % PARTY.length] }; });
  let raf = 0, last = 0;
  const step = t => {
    const k = last ? Math.min(3, (t - last) / 16.7) : 1; last = t;
    c.clearRect(0, 0, w, h);
    let live = 0;
    for (const b of bits) {
      b.vy += .2 * k; b.vx *= 1 - .014 * k; b.vy *= 1 - .012 * k; b.x += b.vx * k; b.y += b.vy * k; b.r += b.vr * k;
      if (b.y > h + 20) continue;
      live++;
      c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.scale(1, Math.abs(Math.cos(b.r * 1.7)) * .8 + .2); c.fillStyle = b.c; c.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); c.restore();
    }
    if (live) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

// ============================================================
// THE CATCHING GAME: 30 seconds, move with the mouse, a finger or the arrow keys
// ============================================================
const GAMES = {
  gifts: { name: 'Gift Catch', how: 'Catch the gifts in your sack. Golden ones count for 3. Coal takes 2 away.', won: 'gift' },
  confetti: { name: 'Confetti Catch', how: 'Catch the confetti in your hat. Stars count for 3. Burnt sparklers take 2 away.', won: 'popper' },
};
function giftBit(c, x, y, s, col, rib) {
  c.fillStyle = col; c.fillRect(x - s / 2, y - s / 2, s, s); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + s * .12, y - s / 2, s * .38, s);
  c.fillStyle = rib; c.fillRect(x - s * .09, y - s / 2, s * .18, s); c.fillRect(x - s / 2, y - s * .12, s, s * .18);
  c.beginPath(); c.ellipse(x - s * .2, y - s * .62, s * .2, s * .13, .5, 0, 7); c.ellipse(x + s * .2, y - s * .62, s * .2, s * .13, -.5, 0, 7); c.fill();
}
function starBit(c, x, y, r, col, rot) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
async function playGame() {
  const b = (F.state() || {}).box;
  if (!b || !b.earning || (over && over.locked)) return;
  if (typeof bankGuardAction === 'function' && !bankGuardAction('play this')) return;
  const kind = b.round.game, g = GAMES[kind], tiers = b.round.tiers, top = tiers[tiers.length - 1][0], party = kind === 'confetti';
  const el = openOver(`is-game is-${party ? 'party' : 'christmas'}`, g.name, `<div class="sv-game"><div class="sv-game-top"><b>${g.name}</b><span class="sv-game-score">0</span><span class="sv-game-time">30</span><button type="button" class="sv-game-x" data-sv="close" aria-label="Close">${'<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</button></div>
    <div class="sv-game-goal"><i></i>${tiers.map(([n, k]) => `<span style="left:${Math.round(n / top * 100)}%">${plural(k, g.won)}</span>`).join('')}</div><canvas tabindex="0"></canvas><div class="sv-game-msg"><p>${g.how}</p><button type="button" class="sp-btn" data-sv="game-go">Start</button></div></div>`);
  const cv = el.querySelector('canvas'), c = cv.getContext('2d'), msg = el.querySelector('.sv-game-msg');
  const dpr = Math.min(1.5 * (window.uiZoom || 1), window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = { x: W / 2, to: W / 2, key: 0, bits: [], pops: [], score: 0, next: 0, on: false, raf: 0, t0: 0, last: 0, shake: 0 };
  const flakes = Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, .8 + Math.random() * 1.8]);
  const cw = Math.max(74, Math.min(110, W * .17));
  const paint = t => {
    c.clearRect(0, 0, W, H);
    c.fillStyle = party ? 'rgba(255,217,160,.35)' : 'rgba(255,255,255,.55)';
    for (const f of flakes) { f[1] = (f[1] + f[2] * .4) % H; c.fillRect(f[0], f[1], f[2], f[2]); }
    for (const o of st.bits) {
      if (o.k === 'bad') {
        if (party) { c.strokeStyle = '#6b7280'; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x - 9, o.y + 16); c.lineTo(o.x + 5, o.y - 8); c.stroke(); c.fillStyle = '#1f2937'; c.beginPath(); c.arc(o.x + 6, o.y - 11, 8, 0, 7); c.fill(); }
        else { c.fillStyle = '#0b0f19'; c.beginPath(); c.moveTo(o.x - 15, o.y + 4); c.lineTo(o.x - 8, o.y - 12); c.lineTo(o.x + 7, o.y - 13); c.lineTo(o.x + 15, o.y); c.lineTo(o.x + 7, o.y + 13); c.lineTo(o.x - 9, o.y + 12); c.fill(); c.fillStyle = '#4b5563'; c.beginPath(); c.moveTo(o.x - 8, o.y - 10); c.lineTo(o.x + 4, o.y - 11); c.lineTo(o.x - 2, o.y - 2); c.fill(); }
      } else if (party) {
        if (o.k === 'gold') starBit(c, o.x, o.y, 17, '#ffd970', o.r + t / 600);
        else { c.save(); c.translate(o.x, o.y); c.rotate(o.r + t / 400); c.fillStyle = o.c; if (o.shape) { c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); } else c.fillRect(-11, -6, 22, 12); c.restore(); }
      } else giftBit(c, o.x, o.y, o.k === 'gold' ? 32 : 28, o.k === 'gold' ? '#f0b93a' : o.c, o.k === 'gold' ? '#fff3c9' : '#fff');
    }
    const x = st.x + (st.shake > 0 ? Math.sin(t / 18) * 4 : 0), y = H - 12;
    if (party) {   // a top hat, upside down
      c.fillStyle = '#111827'; c.beginPath(); c.moveTo(x - cw * .36, y - 52); c.lineTo(x + cw * .36, y - 52); c.lineTo(x + cw * .3, y); c.lineTo(x - cw * .3, y); c.fill();
      c.fillStyle = '#7c3aed'; c.fillRect(x - cw * .345, y - 40, cw * .69, 11); c.fillStyle = '#1f2937'; c.beginPath(); c.ellipse(x, y - 52, cw * .52, 9, 0, 0, 7); c.fill(); c.fillStyle = '#030712'; c.beginPath(); c.ellipse(x, y - 52, cw * .34, 5.5, 0, 0, 7); c.fill();
    } else {      // the sack
      c.fillStyle = '#a82638'; c.beginPath(); c.moveTo(x - cw * .4, y - 54); c.quadraticCurveTo(x - cw * .62, y - 14, x - cw * .4, y); c.lineTo(x + cw * .4, y); c.quadraticCurveTo(x + cw * .62, y - 14, x + cw * .4, y - 54); c.fill();
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x + cw * .12, y - 54); c.quadraticCurveTo(x + cw * .3, y - 14, x + cw * .18, y); c.lineTo(x + cw * .4, y); c.quadraticCurveTo(x + cw * .62, y - 14, x + cw * .4, y - 54); c.fill();
      c.fillStyle = '#4a0f1a'; c.beginPath(); c.ellipse(x, y - 54, cw * .42, 8, 0, 0, 7); c.fill(); c.strokeStyle = '#f7fbff'; c.lineWidth = 9; c.beginPath(); c.ellipse(x, y - 54, cw * .44, 9, 0, 0, Math.PI); c.stroke();
    }
    c.textAlign = 'center'; c.font = '800 20px Inter, sans-serif';
    for (const p of st.pops) { c.globalAlpha = Math.max(0, 1 - p.t / 700); c.fillStyle = p.n < 0 ? '#ff8a94' : p.n > 1 ? '#ffe08a' : '#fff'; c.fillText(p.n > 0 ? '+' + p.n : p.n, p.x, p.y - p.t * .05); }
    c.globalAlpha = 1;
  };
  const move = e => { const r = cv.getBoundingClientRect(); st.to = Math.max(cw * .45, Math.min(W - cw * .45, (e.clientX - r.left) / r.width * W)); st.key = 0; };
  el.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
  const keys = e => { const d = e.key === 'ArrowLeft' || e.key === 'a' ? -1 : e.key === 'ArrowRight' || e.key === 'd' ? 1 : 0; if (!d || !st.on) return; e.preventDefault(); e.stopPropagation(); if (e.type === 'keydown') st.key = d; else if (st.key === d) st.key = 0; };
  document.addEventListener('keydown', keys, true); document.addEventListener('keyup', keys, true);
  const stop = () => { st.on = false; cancelAnimationFrame(st.raf); document.removeEventListener('keydown', keys, true); document.removeEventListener('keyup', keys, true); };
  over.stop = stop;
  const goal = el.querySelector('.sv-game-goal i'), scoreEl = el.querySelector('.sv-game-score'), timeEl = el.querySelector('.sv-game-time');
  paint(0);
  over.go = async () => {
    msg.classList.add('hidden');
    let round, ms;
    try { const j = await F.call('round_start'); round = j.round; ms = j.ms; } catch (e) { closeOver(); say(e.message, 'error'); return; }
    if (!el.isConnected) return;
    Object.assign(st, { on: true, score: 0, bits: [], pops: [], next: 0, t0: performance.now(), last: performance.now(), key: 0 });
    scoreEl.textContent = '0'; goal.style.width = '0'; cv.focus({ preventScroll: true });
    const tick = t => {
      if (!st.on) return;
      const dt = Math.min(60, t - st.last), at = t - st.t0, k = at / ms;
      st.last = t;
      if (st.key) st.to = Math.max(cw * .45, Math.min(W - cw * .45, st.to + st.key * dt * W * .0011));
      st.x += (st.to - st.x) * Math.min(1, dt * .022); st.shake -= dt;
      if (at >= st.next && at < ms - 900) {
        const roll = Math.random();
        st.bits.push({ x: 26 + Math.random() * (W - 52), y: -24, v: H * (.00030 + .00026 * k) * (.85 + Math.random() * .3), k: roll < .2 ? 'bad' : roll < .31 ? 'gold' : 'ok', c: party ? PARTY[Math.floor(Math.random() * 5)] : ['#c62f45', '#2f8f6b', '#3d6fd6', '#8d4bd1'][Math.floor(Math.random() * 4)], r: Math.random() * 6, shape: Math.random() < .4 });
        st.next = at + 640 - 270 * k;
      }
      st.bits = st.bits.filter(o => {
        o.y += o.v * dt;
        if (o.y > H - 74 && o.y < H - 34 && Math.abs(o.x - st.x) < cw * .55) {
          const n = o.k === 'bad' ? -2 : o.k === 'gold' ? 3 : 1;
          st.score = Math.max(0, st.score + n); st.pops.push({ x: o.x, y: H - 84, n, t: 0 });
          if (n < 0) st.shake = 260;
          scoreEl.textContent = st.score; goal.style.width = Math.min(100, st.score / top * 100) + '%';
          return false;
        }
        return o.y < H + 30;
      });
      st.pops = st.pops.filter(p => (p.t += dt) < 700);
      timeEl.textContent = Math.max(0, Math.ceil((ms - at) / 1000));
      paint(t);
      if (at >= ms) { end(round); return; }
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  };
  async function end(round) {
    st.on = false;
    let line;
    try {
      const j = await F.call('round_end', { round, score: st.score }), r = (j.box || {}).round || { got: 0, max: 0 }, togo = Math.max(0, r.max - r.got);
      line = j.gave ? `<h3>You got ${plural(j.gave, F.boxName(party ? 'popper' : 'gift', 1), F.boxName(party ? 'popper' : 'gift', 2))}</h3><p>You scored ${st.score}. ${togo ? `${plural(togo, 'more round')} can win a reward${r.daily ? ' today' : ''}.` : `That was the last round that counts${r.daily ? ' today' : ''}, but you can keep playing.`}</p>`
        : `<h3>You scored ${st.score}</h3><p>${j.late ? 'That round took too long, so it doesn\'t count.' : togo ? `Get ${tiers[0][0]} for ${plural(tiers[0][1], F.boxName(party ? 'popper' : 'gift', 1))}${tiers.length > 1 ? `, or ${top} for ${tiers[tiers.length - 1][1]}` : ''}.` : 'You already won every reward from this game' + (r.daily ? ' today.' : '.')}</p>`;
    } catch (e) { line = `<h3>You scored ${st.score}</h3><p>${esc(e.message)}</p>`; }
    if (!el.isConnected) return;
    msg.innerHTML = `${line}<div class="sv-over-foot"><button type="button" class="sp-btn" data-sv="game-go">Play again</button><button type="button" class="sp-btn is-quiet" data-sv="close">Done</button></div>`;
    msg.classList.remove('hidden');
  }
}

// ============================================================
// THE EVENTS (the Shop's event tab puts these in: shop-holiday.js)
// ============================================================
const D = () => window.FxHolidayData;
const digits = (until, words) => `<div class="ev-digits" data-fx-count="${until}" role="timer">${[['d', 'days'], ['h', 'hours'], ['m', 'minutes'], ['s', 'seconds']].map(([u, w]) => `<div><b data-u="${u}">0</b><i>${w}</i></div>`).join('')}</div>${words || ''}`;
// The big picture at the top, with the countdowns
export function heroHTML(phase, note) {
  const d = D(), ev = F.eventNow(), n = d ? d.limitedShop(F.now()).length : 0;
  if (ev && ev.view) { const v = F.eventView(); return v ? v.hero(KIT, ev, n, note || '') : `<div class="ev-hero is-${esc(ev.id)}"><div class="ev-main"><h2>${esc(ev.name)}</h2><p>Please wait...</p></div></div>`; }
  if (!ev) return `<div class="ev-hero is-none">${villageScene()}<div class="ev-main"><h2>No event right now</h2><p>The next event will appear here. You keep everything you got.</p>${note || ''}</div></div>`;
  let cls = 'is-christmas', art = villageScene(), title, sub, label, until, more = '';
  if (phase === 'balldrop') {
    cls = 'is-balldrop'; art = cityScene(false); title = 'Frixion Ball Drop'; label = 'The ball drops in'; until = d.NEW_YEAR_AT;
    sub = 'December 27 to 31. One party popper a day and a few daily deals. The New Years Event starts when the ball lands.';
  } else if (phase === 'newyears') {
    cls = 'is-newyears'; art = cityScene(true); title = 'New Years Event'; label = 'Ends in'; until = ev.endsAt;
    sub = `${n} limited items, daily and weekly deals, resolutions and party poppers.`;
  } else {
    const day = phase === 'christmas-day', after = F.now() >= d.CHRISTMAS_DAY_END;
    title = day ? 'Merry Christmas' : 'Christmas Event';
    label = day ? 'Gifts can be earned for' : after ? 'The event ends in' : 'Christmas in'; until = day ? d.CHRISTMAS_DAY_END : after ? ev.endsAt : d.CHRISTMAS_AT;
    sub = day ? 'Earn gifts from quests and games today, then open them for Orbs, XP and items that only come in gifts.' : after ? 'The event ends tonight. Gifts you still have can be opened for a few more weeks.'
      : `${n} limited items, daily and weekly deals, and gifts to earn on Christmas Day. Ends ${lastDay(ev.endsAt)}.`;
    more = `<div class="ev-also"><span>New Years in <b data-fx-until="${d.NEW_YEAR_AT}">${F.left(d.NEW_YEAR_AT - F.now())}</b></span>${day ? `<span>Event ends in <b data-fx-until="${ev.endsAt}">${F.left(ev.endsAt - F.now())}</b></span>` : ''}</div>`;
  }
  return `<div class="ev-hero ${cls}">${art}${cls === 'is-christmas' ? `<div class="sv-snow" aria-hidden="true"></div><div class="hol-lights" aria-hidden="true">${'<i></i>'.repeat(40)}</div>` : ''}${cls === 'is-newyears' ? '<canvas class="ev-fireworks" aria-hidden="true"></canvas>' : ''}
    <div class="ev-main"><h2>${title}</h2><p>${sub}</p><div class="ev-label">${label}</div>${digits(until)}${more}${note || ''}</div></div>`;
}
const onlyTiles = (items, title) => `<div class="ev-only"><div class="ev-only-h">${title}</div><div class="ev-only-row">${items.map(i => { const it = itemOf(i); return `<div class="ev-tile${i.owned ? ' is-owned' : ''}" title="${esc(it ? it.name : '')}">${tileArt({ t: 'item', ...i })}<span>${esc(it ? it.name : 'Loading')}</span>${i.owned ? `<span class="sp-mark is-check">${CHECK}</span>` : ''}</div>`; }).join('')}</div></div>`;
function boxQuests(b) {
  const won = n => `+${plural(n, F.boxName(b.kind, 1), F.boxName(b.kind, 2))}`;
  return b.quests.map(q => `<div class="sp-q${q.done ? ' is-done' : ''}"><div class="sp-q-main"><span class="sp-q-txt">${esc(q.text)}</span><span class="sp-q-n">${q.done ? CHECK : `${num(q.have).toLocaleString()} / ${q.need.toLocaleString()}`}</span></div>${q.need > 1 && !q.done ? barHTML(q.have, q.need) : ''}<span class="sp-q-xp">${won(q.gives)}${q.orbs ? ` and ${fmtOrbs(q.orbs)} Orbs` : ''}</span></div>`).join('');
}
function pileArt(n, popper) {
  const show = Math.min(7, n), cols = [['#c62f45', '#96202f', '#f6cf6b'], ['#2f8f6b', '#1f6b4e', '#f3f7ff'], ['#3d6fd6', '#2a4fa0', '#f6cf6b'], ['#8d4bd1', '#6a35a3', '#ffd9e0'], ['#d9a93c', '#ad8326', '#96202f'], ['#f3f0ea', '#d4cdc2', '#c62f45'], ['#c62f45', '#96202f', '#f3f7ff']];
  const spots = [[104, 168, 66, 54], [38, 170, 56, 44], [182, 170, 52, 50], [70, 124, 52, 42], [134, 118, 48, 40], [18, 172, 30, 26], [232, 172, 34, 30]];
  if (popper) return `<div class="ev-pile is-popper">${n ? POPPER_ART : ''}</div>`;
  return `<svg class="ev-pile" viewBox="0 0 280 180" aria-hidden="true"><ellipse cx="140" cy="170" rx="130" ry="9" fill="#000" opacity=".25"/>${spots.slice(0, show).map(([x, y, w, h], i) => gift(x, y, w, h, ...cols[i])).reverse().join('')}</svg>`;
}
// Christmas Day's gifts and New Years' party poppers: what you have, how to get more, and the game
export function boxHTML(phase) {
  const s = F.state(), d = D();
  if (!d || !uid()) return '';
  if (phase === 'christmas' && F.now() < d.CHRISTMAS_AT) {
    const items = d.LIMITED_ITEMS.filter(i => i.from === 'gift').map(i => ({ cat: i.cat, id: i.id }));
    return `<section class="ev-box is-christmas is-wait"><div class="ev-box-l">${pileArt(7)}</div><div class="ev-box-r"><h3>Christmas Day gifts</h3><p>On December 25 you earn gifts from quests and games, then open them for Orbs, GubbyCoin, Seasonal Pass XP and items that only come in gifts.</p><div class="ev-wait">${LOCK} Opens in <b data-fx-until="${d.CHRISTMAS_AT}">${F.left(d.CHRISTMAS_AT - F.now())}</b></div>${onlyTiles(items, 'Only in gifts')}</div></section>`;
  }
  if (!s) return `<section class="ev-box is-wait"><div class="hol-loading">${F.error() && !F.loading() ? `${esc(F.error())} <button type="button" class="btn-accent-inline slim" data-sv="retry">Try Again</button>` : '<span class="hol-spin" aria-hidden="true"></span>Loading...'}</div></section>`;
  let out = '';
  // (an event with its own page: with boxes to open, or with a state of its own, like Frixion's birthday)
  const own = (s.box || s.birthday) && F.viewEvent();
  if (own && own.kind === (s.box ? s.box.kind : 'birthday')) { const v = F.eventView(); return v ? v.box(KIT, s) : '<section class="ev-box is-wait"><div class="hol-loading"><span class="hol-spin" aria-hidden="true"></span>Loading...</div></section>'; }
  if (s.popper) {
    out += `<section class="ev-box is-party is-small"><div class="ev-box-l"><div class="ev-pile is-popper">${POPPER_ART}</div></div><div class="ev-box-r"><h3>Today's party popper</h3><p>One a day until the ball drops. Gives Orbs and Seasonal Pass XP.</p>${s.popper.ready ? '<button type="button" class="sp-btn" data-sv="pop">Pop it</button>' : `<div class="ev-wait">${CHECK} Popped. The next one is ready in <b data-fx-until="${s.popper.nextAt}">${F.left(s.popper.nextAt - F.now())}</b></div>`}</div></section>`;
  }
  const b = s.box && s.box.round ? s.box : null;   // (without rounds it belongs to an event with its own page that has just ended: nothing until the new answer is here)
  if (b) {
    const popper = b.kind === 'popper', one = F.boxName(b.kind, 1), many = F.boxName(b.kind, 2), w = b.welcome, r = b.round, g = GAMES[r.game], togo = Math.max(0, r.max - r.got);
    const openBtns = b.have ? `<button type="button" class="sp-btn" data-sv="open" data-kind="${b.kind}" data-n="1">${popper ? 'Pop one' : 'Open one'}</button>${b.have > 1 ? `<button type="button" class="sp-btn is-quiet" data-sv="open" data-kind="${b.kind}" data-n="${Math.min(10, b.have)}">${popper ? 'Pop' : 'Open'} ${Math.min(10, b.have)}</button>` : ''}` : '';
    if (w && !w.taken) out += `<section class="ev-box is-party is-welcome"><div class="ev-box-l"><div class="ev-pile is-popper">${GIFT_ART}</div></div><div class="ev-box-r"><h3>Happy New Year from Frixion</h3><p>${fmtOrbs(w.orbs)} Orbs, ${plural(w.gives, one, many)}${w.item ? ', and a badge only for people who were here on January 1' : ''}.</p><button type="button" class="sp-btn" data-sv="welcome">Open it</button></div></section>`;
    out += `<section class="ev-box ${popper ? 'is-party' : 'is-christmas'}"><div class="ev-box-l">${pileArt(b.have, popper)}<div class="ev-have"><b>${b.have}</b> ${b.have === 1 ? one : many} to ${popper ? 'pop' : 'open'}</div><div class="ev-btns">${openBtns}</div>${b.nextItem ? `<div class="ev-luck">Limited item guaranteed in ${b.nextItem === 1 ? `the next one` : `the next ${b.nextItem}`}</div>` : '<div class="ev-luck">You have every item that comes in these</div>'}</div>
      <div class="ev-box-r"><h3>${popper ? 'Party poppers' : 'Christmas gifts'}</h3><p>${b.earning ? `Get them from the quests and games below${popper ? ' every day' : ' until midnight Eastern'}. Open them any time until ${lastDay(b.openUntil)}.` : `Christmas Day is over, but you can open what you have until ${lastDay(b.openUntil)}.`}</p>${onlyTiles(b.items, `Only in ${many}`)}</div></section>`;
    if (b.earning) {
      const gm = b.games;
      out += `<div class="ev-two"><section class="sp-card"><div class="sp-card-h"><h3>${popper ? 'Resolutions' : 'Gift quests'}</h3><span>${b.quests.filter(q => q.done).length} of ${b.quests.length} done</span></div>${boxQuests(b)}${b.allDone ? `<div class="ev-alldone${b.allDone.owned ? ' is-owned' : ''}">${tileArt({ t: 'item', ...b.allDone })}<span><b>Keep them all</b>${esc((itemOf(b.allDone) || { name: 'A limited item' }).name)}, a limited ${esc(kindOf(b.allDone.cat).toLowerCase())}</span></div>` : ''}</section>
        <section class="sp-card"><div class="sp-card-h"><h3>${popper ? 'More poppers' : 'More gifts'}</h3></div>
          <div class="sp-q${gm.got >= gm.max ? ' is-done' : ''}"><div class="sp-q-main"><span class="sp-q-txt">Earn Orbs from games. Every ${fmtOrbs(gm.per)} is 1 ${one}</span><span class="sp-q-n">${gm.got >= gm.max ? CHECK : `${gm.got} / ${gm.max}`}</span></div>${gm.got >= gm.max ? '' : barHTML(gm.got, gm.max)}<span class="sp-q-xp">Up to ${gm.max}${gm.daily ? ' a day' : ''}</span></div>
          <button type="button" class="ev-play" data-sv="play"><span class="ev-play-art">${popper ? '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M14 30h32l-3 24H17z" fill="#111827"/><path d="M15 36h30l-.8 7H15.800z" fill="#7c3aed"/><ellipse cx="30" cy="30" rx="24" ry="5" fill="#1f2937"/><path d="M12 8l8 3-5 6zM38 4l8 5-8 5z" fill="#ff7ab6"/><circle cx="30" cy="14" r="4" fill="#ffd166"/><circle cx="49" cy="20" r="3.500" fill="#6fd3ff"/></svg>' : `<svg viewBox="0 0 60 60" aria-hidden="true">${gift(8, 20, 14, 12, '#2f8f6b', '#1f6b4e', '#fff')}${gift(36, 16, 13, 11, '#3d6fd6', '#2a4fa0', '#fff')}<path d="M14 32q-8 14 0 24h32q8-10 0-24z" fill="#a82638"/><ellipse cx="30" cy="32" rx="18" ry="5" fill="#4a0f1a"/><path d="M12 33q18 9 36 0" stroke="#f7fbff" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`}</span><span><b>Play ${g.name}</b><i>30 seconds. Score ${r.tiers[0][0]}${r.tiers[1] ? '' : ' or more'} for ${plural(r.tiers[0][1], one, many)}${r.tiers[1] ? `, ${r.tiers[1][0]} for ${r.tiers[1][1]}` : ''}. ${togo ? `${plural(togo, 'round')} left that ${togo === 1 ? 'counts' : 'count'}${r.daily ? ' today' : ''}.` : 'No more rounds that count' + (r.daily ? ' today.' : '.')}</i></span></button></section></div>`;
    }
  }
  const l = s.leftover;
  if (l) out += `<section class="ev-box is-christmas is-small"><div class="ev-box-l">${pileArt(l.have)}</div><div class="ev-box-r"><h3>You still have ${plural(l.have, F.boxName(l.kind, 1), F.boxName(l.kind, 2))} to open</h3><p>They're from Christmas Day. You can open them until ${lastDay(l.openUntil)}.</p><div class="ev-btns"><button type="button" class="sp-btn" data-sv="open" data-kind="${l.kind}" data-n="1">Open one</button>${l.have > 1 ? `<button type="button" class="sp-btn is-quiet" data-sv="open" data-kind="${l.kind}" data-n="${Math.min(10, l.have)}">Open ${Math.min(10, l.have)}</button>` : ''}</div></div></section>`;
  return out;
}

// The New Years sky: rockets that go up and burst, on the hero's canvas
let sky = null;
function runSky(cv) {
  if (sky && sky.cv === cv) return;
  if (sky) sky.stop();
  const c = cv.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1), bits = [], rockets = [];
  const COL = [[255, 214, 110], [255, 122, 150], [122, 208, 255], [190, 150, 255], [140, 235, 170], [255, 250, 235]];
  let w = 0, h = 0, raf = 0, last = 0, next = 0, off = false;
  const fit = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const burst = (x, y, size) => { const col = COL[Math.floor(Math.random() * COL.length)], two = COL[Math.floor(Math.random() * COL.length)], n = 34 + Math.floor(Math.random() * 16); for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = size * (i % 2 ? 1 : .62) * (.92 + Math.random() * .16); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1100 + Math.random() * 600, c: i % 2 ? col : two }); } };
  const draw = dt => {
    c.clearRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const r of rockets) { r.y += r.vy * dt; c.strokeStyle = 'rgba(255,225,160,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x, r.y + 16); c.stroke(); }
    for (let i = rockets.length - 1; i >= 0; i--) if (rockets[i].y <= rockets[i].to) { burst(rockets[i].x, rockets[i].y, rockets[i].s); rockets.splice(i, 1); }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt;
      if (b.t > b.life) { bits.splice(i, 1); continue; }
      const k = 1 - .0016 * dt; b.vx *= k; b.vy = b.vy * k + .000055 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const f = 1 - b.t / b.life; c.strokeStyle = `rgba(${b.c[0]},${b.c[1]},${b.c[2]},${(f * .9).toFixed(2)})`; c.lineWidth = 1 + f * 1.3; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 60, b.y - b.vy * 60); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  };
  fit();
  const stop = () => { off = true; cancelAnimationFrame(raf); };
  sky = { cv, stop };
  if (fxStill()) { [[.42, .3, .11], [.62, .22, .14], [.78, .4, .1], [.92, .24, .12]].forEach(([x, y, s]) => burst(w * x, h * y, s)); for (let i = 0; i < 22; i++) draw(24); return; }
  const tick = t => {
    if (off) return;
    if (!cv.isConnected) { stop(); sky = null; return; }
    raf = requestAnimationFrame(tick);
    if (t - last < 30) return;
    const dt = Math.min(60, t - (last || t)); last = t;
    if (cv.clientWidth !== w || cv.clientHeight !== h) fit();
    if (!w || document.hidden) return;
    if (t > next) { rockets.push({ x: w * (.34 + Math.random() * .62), y: h, vy: -(.26 + Math.random() * .1), to: h * (.12 + Math.random() * .34), s: .08 + Math.random() * .08 }); next = t + 420 + Math.random() * 900; }
    draw(dt);
  };
  raf = requestAnimationFrame(tick);
}
// The ball: it creeps down the pole for days, and really drops in the last minute
function moveBall(root) {
  const el = root.querySelector('.is-balldrop .sv-ball'), d = D();
  if (!el || !d) return;
  const leftMs = d.NEW_YEAR_AT - F.now(), all = d.NEW_YEAR_AT - d.EVENTS.find(e => e.id === 'balldrop').from;
  const y = leftMs > 60000 ? 34 * (1 - leftMs / all) : 34 + 72 * (1 - Math.max(0, leftMs) / 60000);
  el.style.transform = `translateY(${r1(y)}px)`;
}
// After shop-holiday.js put the parts in (el: the tab)
export function mounted(el) {
  F.paintClocks(el);
  const cv = el.querySelector('.ev-fireworks');
  if (cv) runSky(cv); else if (sky) { sky.stop(); sky = null; }
  moveBall(el);
  const v = F.eventView();
  if (v && v.mounted) v.mounted(el);
  el.querySelectorAll('.ev-box').forEach(b => wireFxPreviews(b));
}

// ============================================================
// CLICKS, AND KEEPING UP
// ============================================================
// What an event's own file gets to work with (event-5-view.js)
export const KIT = { F, esc, num, rewardArt, rewardName, wearing, plural, digits, lastDay, barHTML, tileArt, itemOf, kindOf, onlyTiles, boxQuests, CHECK, LOCK, openOver, closeOver, showGot, markOwned, confetti, once: (b, f) => once(b, f), over: () => over, behind };

let working = false;
async function once(btn, run) {
  if (working) return;
  working = true; if (btn) btn.disabled = true;
  try { await run(); } catch (e) { say(e.message, 'error'); behind(e); } finally { working = false; if (btn && btn.isConnected) btn.disabled = false; }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-sv]');
  if (!b || b.disabled) return;
  const act = b.dataset.sv, track = b.closest('.sp-track');
  if (track && Date.now() - (track.__dragged || 0) < 250) return;   // (that was a drag)
  if (act === 'cell') { pick(b.dataset.row, num(b.dataset.lv)); slideTo(b.dataset.row === 'e' ? 'inf' : num(b.dataset.lv)); }
  else if (act === 'three') { P.look = num(b.dataset.i); P.el.querySelector('.sp-stage').innerHTML = stageHTML(F.state()); runStage(); const on = P.el.querySelector('.sp-three-i.is-on'); if (on) on.focus({ preventScroll: true }); }
  else if (act === 'choose') { const c = b.closest('[data-lv]'); chooseNext(c ? num(c.dataset.lv) : undefined); }
  else if (act === 'goal') claim({ action: 'claim', season: P.season, row: 'g', level: num(b.dataset.n) });
  else if (act === 'claim-here') { const c = b.closest('.sp-cell'); P.sel = { row: c.dataset.row, lv: num(c.dataset.lv) }; slideTo(c.dataset.row === 'e' ? 'inf' : num(c.dataset.lv)); claim({ action: 'claim', season: P.season, row: c.dataset.row, level: num(c.dataset.lv) }); }
  else if (act === 'claim') claim({ action: 'claim', season: P.season, row: P.sel.row, level: P.sel.lv, ...(b.dataset.pick ? { pick: b.dataset.pick } : {}) });
  else if (act === 'to') { const to = P.el.querySelector(b.dataset.to); if (to) to.scrollIntoView({ behavior: fxStill() ? 'auto' : 'smooth', block: to.offsetHeight > P.el.clientHeight ? 'start' : 'center' }); }
  else if (act === 'claim-all') claim({ action: 'claim_all', season: P.season });
  else if (act === 'claim-prev') claim({ action: 'claim_all', season: F.state().prev.id });
  else if (act === 'plans') openPremiumModal();
  else if (act === 'left' || act === 'right') { const t = P.el.querySelector('.sp-track'), e = edges(t); P.slide = null; t.scrollTo({ left: act === 'left' ? Math.max(e.l, t.scrollLeft - t.clientWidth * .75) : Math.min(e.r, t.scrollLeft + t.clientWidth * .75), behavior: fxStill() ? 'auto' : 'smooth' }); }
  else if (act === 'wear') once(b, async () => { await equipShopItem(b.dataset.cat, b.dataset.id, !!b.dataset.off); if (over && over.el.contains(b)) { if (wearing({ cat: b.dataset.cat, id: b.dataset.id })) { b.textContent = 'Equipped'; b.dataset.sv = ''; } } else if (passShown() && b.closest('.sp-own')) paintPass(); else if (passShown() && P.sel) pick(P.sel.row, P.sel.lv, P.look); });
  else if (act === 'close') closeOver();
  else if (act === 'open') openBoxes(b.dataset.kind, num(b.dataset.n) || 1);
  else if (act === 'play') playGame();
  else if (act === 'game-go') { if (over && over.go) over.go(); }
  else if (act === 'retry') F.load();
  else if (act === 'pop') once(b, async () => { const j = await F.call('pop'); const list = [{ t: 'orbs', n: j.popped.orbs }]; if (j.popped.xp) list.push({ t: 'xp', n: j.popped.xp }); showGot(list, 'Pop!'); if (!fxStill()) { const cv = document.createElement('canvas'); cv.className = 'sv-confetti'; over.el.prepend(cv); over.stop = confetti(cv, 110); } });
  else if (act === 'welcome') once(b, async () => { const j = await F.call('welcome'), w = j.welcomed, list = []; if (w.item) { markOwned([w.item]); list.push({ t: 'item', ...w.item }); } list.push({ t: 'orbs', n: w.orbs }); const ev = F.viewEvent(); showGot(list, ev ? ev.greeting || ev.name : 'Happy New Year'); say(`${plural(w.gives, F.boxName((F.state().box || {}).kind, 1), F.boxName((F.state().box || {}).kind, 2))} added too.`); if (!fxStill()) { const cv = document.createElement('canvas'); cv.className = 'sv-confetti'; over.el.prepend(cv); over.stop = confetti(cv, 130); } });
});
F.onChange(() => { if (passShown()) paintPass(); });
F.onTick(() => {
  if (P.run && !passShown()) stopRun();
  const tab = document.querySelector('#shop-pane-holiday .is-balldrop');
  if (tab) moveBall(tab.parentElement);
});
