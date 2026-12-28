// How February's Seasonal Pass looks (Lunar New Year): the drawings. The styles are in season-lunar.css (.sp-lunar).
// season-view.js loads both when the server says this pass is on (season.look), and takes LOOK in place of its own:
//   scene()  the picture at the top       air  goes over it, in place of the snow
//   badge    the level's picture          ms   on top of a milestone's square
// rnd, r1 and scene are the same as season-view.js's.
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const r1 = v => Math.round(v * 10) / 10;
const scene = inner => `<svg class="sv-scene" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">${inner}</svg>`;

// a round paper lantern hanging from (x, y); s is its width
const lantern = (x, y, s, glow = .5) => `<circle cx="${r1(x)}" cy="${r1(y + s * .6)}" r="${r1(s * 1.25)}" fill="url(#svl-g)" opacity="${glow}"/><use href="#svl-l" transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s) / 40})"/>`;
// a sagging cord with n lanterns on it
function garland(x1, y1, x2, y2, sag, n, size) {
  let out = `<path d="M${x1} ${y1}Q${r1((x1 + x2) / 2)} ${r1((y1 + y2) / 2 + sag * 2)} ${x2} ${y2}" fill="none" stroke="#9a6a2a" stroke-width="1.8"/>`;
  for (let i = 1; i <= n; i++) { const t = (i - .5) / n; out += lantern(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t), size * (i % 2 ? 1 : .84)); }
  return out;
}
// a tiled roof with raised corners: w from corner to corner, h up to the ridge (top: the ridge's share of w)
function roof(cx, y, w, h, top, base, line, trim) {
  const a = w / 2, r = a * top, tip = h * .46, m = a - r;
  const under = `C${r1(cx + a * .9)} ${r1(y - tip * .3)} ${r1(cx + a * .78)} ${r1(y)} ${r1(cx + a * .56)} ${r1(y)}H${r1(cx - a * .56)}C${r1(cx - a * .78)} ${r1(y)} ${r1(cx - a * .9)} ${r1(y - tip * .3)} ${r1(cx - a)} ${r1(y - tip)}`;
  const shape = `M${r1(cx - r)} ${r1(y - h)}H${r1(cx + r)}C${r1(cx + r + m * .16)} ${r1(y - h * .5)} ${r1(cx + r + m * .5)} ${r1(y - h * .3)} ${r1(cx + a)} ${r1(y - tip)}${under}C${r1(cx - r - m * .5)} ${r1(y - h * .3)} ${r1(cx - r - m * .16)} ${r1(y - h * .5)} ${r1(cx - r)} ${r1(y - h)}Z`;
  if (!trim) return shape;
  let tiles = '';
  const n = Math.round(w / 11);
  for (let i = 1; i < n; i++) { const t = i / n * 2 - 1, q = Math.max(0, Math.abs(t) - .56) / .44; tiles += `M${r1(cx + r * t)} ${r1(y - h + 2)}Q${r1(cx + (r + m * .3) * t)} ${r1(y - h * .4)} ${r1(cx + a * .97 * t)} ${r1(y - tip * q * q * .9 - 1)}`; }
  return `<path d="${shape}" fill="${base}"/><path d="${tiles}" fill="none" stroke="${line}" stroke-width="2.2"/><path d="M${r1(cx + a)} ${r1(y - tip)}${under}" fill="none" stroke="${trim}" stroke-width="3.4" stroke-linecap="round"/><path d="M${r1(cx - r - 7)} ${r1(y - h - 9)}q3 8 11 8H${r1(cx + r - 4)}q8 0 11-8" fill="none" stroke="${trim}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
}
// houses far off, with the same kind of roof (no lit windows on the left: the words are there)
function town(seed, x0, x1, base, lo, hi, wall, tiles, win) {
  const R = rnd(seed);
  let walls = '', roofs = '', lit = '';
  for (let x = x0; x < x1;) {
    const w = 62 + R() * 60, up = lo + R() * (hi - lo), y = base - up, two = R() < .3;
    walls += `M${r1(x + w * .12)} ${base}V${r1(y - 4)}H${r1(x + w * .88)}V${base}z`; roofs += roof(x + w / 2, y, w * 1.12, w * .2, .5);
    if (two) { walls += `M${r1(x + w * .26)} ${r1(y - w * .16)}v${r1(-w * .22)}h${r1(w * .48)}v${r1(w * .22)}z`; roofs += roof(x + w / 2, y - w * .34, w * .78, w * .17, .46); }
    for (let i = 0; i < 4; i++) if (R() < .55 && x > 760) lit += `M${r1(x + w * (.21 + i * .16))} ${r1(y + 7)}h${r1(w * .08)}v${r1(Math.min(10, up * .42))}h${r1(-w * .08)}z`;
    x += w * (.96 + R() * .22);
  }
  return `<path d="${walls}" fill="${wall}"/><path d="${lit}" fill="${win}"/><path d="${roofs}" fill="${tiles}"/>`;
}
// a firework far off: rays of small dots
function burst(cx, cy, r, n, c1, c2, o) {
  const d = ['', ''];
  for (let i = 0; i < n; i++) { const k = i / n * 6.283, q = i % 2 ? r : r * .74; d[i % 2] += `M${r1(cx + Math.cos(k) * q * .3)} ${r1(cy + Math.sin(k) * q * .3)}L${r1(cx + Math.cos(k) * q)} ${r1(cy + Math.sin(k) * q + r * .05)}`; }
  return `<g fill="none" stroke-linecap="round" opacity="${o}"><path d="${d[1]}" stroke="${c1}" stroke-width="2.4" stroke-dasharray=".1 ${r1(r * .13)}"/><path d="${d[0]}" stroke="${c2}" stroke-width="2" stroke-dasharray=".1 ${r1(r * .11)}"/></g>`;
}
// a flat curled cloud, w wide, its base at (x, y)
const cloud = (x, y, w, fill, line) => `<g transform="translate(${x} ${y}) scale(${r1(w) / 100})"><path d="M6 0C-6 0-4-15 9-14 9-26 25-29 31-20 36-35 57-35 61-22 70-29 84-23 82-12 97-14 104 0 90 0Z" fill="${fill}"/><path d="M4-5C9-3 14-5 13-9 12-12 8-11 9-8M27-6C36-3 45-8 43-16 41-23 32-21 34-15M58-5C66-3 73-7 71-13 69-18 62-16 64-12M80-4C86-3 91-5 90-8" fill="none" stroke="${line}" stroke-width="1.8" stroke-linecap="round"/></g>`;

// ---------- the paper dragon ----------
// points along a smooth curve, evenly spaced, each with the direction that is "up" there
function curve(pts, gap) {
  const raw = [], out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
    for (let j = 0; j < 24; j++) { const t = j / 24, q = t * t, k = q * t; raw.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * q + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * k))); }
  }
  let run = 0, next = 0;
  for (let i = 1; i < raw.length; i++) {
    const [x, y] = raw[i - 1], dx = raw[i][0] - x, dy = raw[i][1] - y, l = Math.hypot(dx, dy) || 1;
    while (next <= run + l) { const t = (next - run) / l; out.push([x + dx * t, y + dy * t, dy / l, -dx / l]); next += gap; }
    run += l;
  }
  return out;
}
function dragonBody(pts, w) {
  const P = curve(pts, 2), n = P.length, at = (s, o) => { const p = P[Math.max(0, Math.min(n - 1, Math.round(s / 2)))]; return `${r1(p[0] + p[2] * o)} ${r1(p[1] + p[3] * o)}`; };
  const len = (n - 1) * 2, h = w / 2, row = (w - 10) / 2.6, band = (o1, o2) => { let a = '', b = ''; for (let s = 0; s <= len; s += 9) { a += `${s ? 'L' : 'M'}${at(s, o1)}`; b = `L${at(s, o2)}${b}`; } return a + b + 'Z'; };
  let fin = '', fringe = '', scales = '', rings = '';
  for (let s = 4; s < len; s += 13) fin += `M${at(s, h - 2)}Q${at(s + 3, h + 11)} ${at(s + 21, h + 15)}Q${at(s + 13, h + 6)} ${at(s + 15, h - 2)}Z`;
  for (let s = 2; s < len; s += 9) fringe += `M${at(s, -h + 3)}Q${at(s + 1, -h - 7)} ${at(s + 6, -h - 7)}Q${at(s + 11, -h - 6)} ${at(s + 11, -h + 3)}Z`;
  for (let s = 6, i = 0; s < len; s += 6.5, i++) for (let j = i % 2 ? -.5 : 0; j < 3; j++) { const t = h - 4 - j * row, b = t - row; if (b > -h + 1) scales += `M${at(s, t)}Q${at(s + 9, (t + b) / 2)} ${at(s, b)}`; }
  for (let s = 58; s < len; s += 62) rings += `M${at(s, h - 1)}L${at(s, -h + 1)}`;
  return `<path d="${fin}" fill="#d3222f" stroke="#4a0a10" stroke-width="1.6" stroke-linejoin="round"/><path d="${fringe}" fill="#e2333a" stroke="#4a0a10" stroke-width="1.4" stroke-linejoin="round"/>`
    + `<path d="${band(h, -h)}" fill="#efb83d" stroke="#4a0a10" stroke-width="3.4" stroke-linejoin="round"/><path d="${band(-h * .16, -h)}" fill="#c4811f"/><path d="${band(h * .86, h * .5)}" fill="#ffe39a"/>`
    + `<path d="${scales}" fill="none" stroke="#8a4a10" stroke-width="1.3"/><path d="${rings}" stroke="#d3222f" stroke-width="6"/><path d="${rings}" stroke="#ffe39a" stroke-width="1.4"/>`;
}
// a lock of hair or a flame from (x, y), pointing at a degrees, l long, w wide
function flame(x, y, a, l, w, bend = 0) {
  const k = a * Math.PI / 180, c = Math.cos(k), s = Math.sin(k), p = (u, v) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`;
  return `M${p(0, -w / 2)}C${p(l * .3, -w * .8)} ${p(l * .62, bend * .5 - w * .28)} ${p(l, bend)}C${p(l * .66, bend * .5 + w * .24)} ${p(l * .34, w * .72)} ${p(0, w / 2)}Z`;
}
// the head, looking left, in a box of about 200 x 170
function dragonHead() {
  const o = (w = 3.4) => `stroke="#3d080e" stroke-width="${w}" stroke-linejoin="round"`, gold = '#efb83d', shade = '#c4811f', cream = '#fff0cf';
  const hair = (list, fill) => `<path d="${list.map(f => flame(...f)).join('')}" fill="${fill}" ${o()}/>`;
  const horn = 'M118 34C126 10 142-8 170-20 160-8 156 0 154 8 164 4 174 4 184 0 176 14 162 22 150 22 142 30 138 36 136 46Z';
  return hair([[150, 44, -34, 62, 26, -8], [156, 60, -12, 66, 26, -6], [158, 78, 8, 64, 26, 4], [152, 96, 30, 58, 24, 8], [140, 112, 50, 46, 22, 8]], '#9c1220')
    + `<path d="${horn}" transform="translate(-22 5) rotate(-10 118 34)" fill="#d9a441" ${o()}/>`
    + hair([[142, 44, -46, 44, 22, -8], [150, 56, -22, 48, 22, -6], [152, 76, 0, 50, 22, 4], [146, 94, 22, 46, 20, 6]], '#e2333a')
    + `<path d="M40 104C62 98 100 94 122 104L146 98C146 122 118 138 88 138 60 138 40 128 38 112Z" fill="#5a0b14" ${o()}/>`
    + `<path d="M118 108C102 102 84 104 72 110 60 116 48 110 40 100 40 116 56 124 74 122 94 122 112 120 118 108Z" fill="#ff6a5c"/>`
    + `<path d="M46 126l5-17 8 15 5-11 8 12 5-11 8 11 5-11 9 9 4-9 9 6-6 12z" fill="#fff6e0" ${o(2)}/>`
    + hair([[56, 136, 72, 34, 16, -8], [74, 140, 66, 40, 18, -10], [94, 142, 58, 42, 18, -11], [114, 139, 48, 38, 18, -10], [132, 130, 38, 34, 16, -8]], cream)
    + `<path d="M36 108C34 120 42 128 54 126 62 124 72 128 86 128 108 128 122 120 128 104L152 96C154 118 142 134 116 142 88 148 54 146 40 132 32 124 32 114 36 108Z" fill="${gold}" ${o()}/><path d="M44 134C60 146 92 146 116 138 134 132 146 120 150 106 146 124 132 128 116 132 90 140 62 140 44 134Z" fill="${shade}"/>`
    + `<path d="M24 90C8 86 2 66 16 56 24 50 36 50 44 56 50 60 56 56 60 48 66 34 82 26 98 26 124 24 148 34 158 56 166 74 164 98 150 112 140 120 126 116 120 106 112 98 98 96 86 98 74 100 62 104 50 102 38 102 30 98 24 90Z" fill="${gold}" ${o()}/>`
    + `<path d="M22 88C30 94 40 96 50 94 64 94 76 90 88 90 104 90 118 94 126 104 134 112 146 108 152 98 160 86 162 72 158 58 164 78 162 100 150 112 140 120 126 116 120 106 112 98 98 96 86 98 74 100 62 104 50 102 38 102 28 98 22 88Z" fill="${shade}"/>`
    + `<path d="M52 101l5 17 8-19 5 12 7-14 6 12 7-13 6 10 7-9 8 12 4-7" fill="#fff6e0" ${o(2)}/><path d="M28 97l3 20 11-15z" fill="#fff6e0" ${o(2.4)}/>`
    + `<path d="M24 91C32 99 42 100 52 98 66 98 76 94 88 94 102 94 114 98 121 106" fill="none" stroke="#d3222f" stroke-width="6" stroke-linecap="round"/>`
    + `<path d="M17 62C24 54 36 54 43 60M66 40C74 32 86 30 98 30 112 30 124 32 134 38" fill="none" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M16 74C14 64 26 60 31 67 35 74 25 80 21 74" fill="none" stroke="#8a4a10" stroke-width="4" stroke-linecap="round"/><path d="M42 80c6-6 14-5 16 0M132 86c-10 0-12-12-3-15s15 8 7 13" fill="none" stroke="#8a4a10" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M108 80q8 2 9 10M120 60q8 2 10 9M136 58q7 3 8 10M142 76q5 4 4 11" fill="none" stroke="#a8650f" stroke-width="2.4" stroke-linecap="round"/>`
    + `<circle cx="86" cy="60" r="20" fill="#d3222f" ${o()}/><circle cx="84" cy="61" r="14.5" fill="#fff8e8"/><circle cx="78" cy="63" r="8" fill="#26060a"/><circle cx="75.5" cy="60" r="2.8" fill="#fff"/>`
    + `<path d="M62 56C62 38 84 32 102 44 110 40 118 42 124 46 118 46 114 48 112 52 120 52 126 56 128 62 118 58 108 58 102 58 92 48 76 48 62 56Z" fill="#2f9e7a" ${o()}/><path d="M68 49C78 41 92 42 101 50" fill="none" stroke="#8fe3c4" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="${horn}" fill="#ffe9b4" ${o()}/><path d="M124 38C132 16 146 2 164-12 152 6 148 16 140 24 136 30 134 36 134 42Z" fill="#d9a441"/>`
    + `<path d="M138 50C148 40 164 38 178 42 172 54 158 62 146 62Z" fill="${gold}" ${o()}/><path d="M146 53C154 47 164 45 170 46 164 53 156 57 149 57Z" fill="#b51a28"/>`
    + `<g fill="#e2333a" ${o(2.4)}><circle cx="62" cy="36" r="7"/><circle cx="84" cy="24" r="8"/><circle cx="108" cy="22" r="7"/></g><g fill="#ff9a8c"><circle cx="60" cy="34" r="2"/><circle cx="82" cy="21" r="2.4"/><circle cx="106" cy="20" r="2"/></g>`
    + `<path d="M22 60C4 54-12 62-22 48-28 38-18 30-10 34M34 54C26 38 10 36 6 22" fill="none" stroke="#ffe39a" stroke-width="3" stroke-linecap="round"/><g fill="#e2333a" ${o(2)}><circle cx="-8" cy="34" r="5.5"/><circle cx="6" cy="20" r="5.5"/></g>`;
}
// someone holding a pole up, in silhouette: feet at (x, y), legs a and b wide, hands at x + lean
function dancer(x, y, a, b, lean) {
  const p = (u, v) => `${r1(x + u)} ${r1(y + v)}`;
  return `<g fill="none" stroke="#25060a" stroke-linecap="round" stroke-linejoin="round"><path d="M${p(0, -34)}L${p(-a * .9, -18)}L${p(-a, -1)}h-4M${p(0, -34)}L${p(b * .6, -21)}L${p(b, -1)}h4" stroke-width="8.5"/><path d="M${p(0, -36)}L${p(lean * .3, -52)}" stroke-width="14"/><path d="M${p(lean * .2 - 3, -54)}L${p(lean * .5 - 9, -64)}L${p(lean, -76)}M${p(lean * .4 + 3, -54)}L${p(lean * .7 + 9, -62)}L${p(lean, -68)}" stroke-width="5.5"/><path d="M${p(lean * .4, -63)}v-1" stroke-width="12.5"/><path d="M${p(-5, -37)}h10" stroke="#f2c14e" stroke-width="3.5"/></g>`;
}

function lunarScene() {
  const R = rnd(29);
  let dots = '', heads = '', lamps = '';
  for (let i = 0; i < 44; i++) dots += `<circle${i % 5 ? '' : ' class="tw"'} cx="${r1(R() * 1180)}" cy="${r1(R() * 150)}" r="${r1(.6 + R())}" fill="#ffe2b8" opacity="${r1(.25 + R() * .5)}"/>`;
  for (let x = 850; x < 1610; x += 13 + R() * 11) {
    const h = 13 + R() * 11 + Math.min(0, (x - 1000) * .06), r = 4.6 + R() * 1.5;
    heads += `M${r1(x - r * 2.1)} 341q0-${r1(h * .72)} ${r1(r * 2.1)}-${r1(h * .72)}t${r1(r * 2.1)} ${r1(h * .72)}zM${r1(x - r)} ${r1(340 - h)}a${r1(r)} ${r1(r)} 0 1 1 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 1 ${r1(-r * 2)} 0z`;
    if (R() < .16 && x > 960) lamps += lantern(x + 9, 340 - h - 20, 11, .6);
  }
  const body = [[1150, 190], [1182, 172], [1218, 176], [1250, 208], [1286, 232], [1326, 214], [1360, 182], [1404, 184], [1440, 222], [1484, 240], [1530, 212], [1570, 184], [1640, 200]];
  const poles = [[1009, 186, 258], [1118, 226, 258], [1184, 186, 258], [1286, 240, 262]].map(([x, a, b]) => `M${x} ${a}V${b}`).join('');
  return scene(`<defs><linearGradient id="svl-s" x2="0" y2="1"><stop stop-color="#0b0305"/><stop offset=".5" stop-color="#2a070c"/><stop offset=".85" stop-color="#5a1014"/><stop offset="1" stop-color="#6e1716"/></linearGradient><radialGradient id="svl-h"><stop stop-color="#ffb14a" stop-opacity=".95"/><stop offset=".5" stop-color="#e8622a" stop-opacity=".45"/><stop offset="1" stop-color="#e8622a" stop-opacity="0"/></radialGradient><radialGradient id="svl-g"><stop stop-color="#ff7a3c" stop-opacity=".7"/><stop offset="1" stop-color="#ff4a2a" stop-opacity="0"/></radialGradient><linearGradient id="svl-w" x2="0" y2="1"><stop stop-color="#1e0609"/><stop offset=".3" stop-color="#430c12"/><stop offset="1" stop-color="#8a1c1e"/></linearGradient>
    <g id="svl-l"><path d="M0 0v8" stroke="#f2c14e" stroke-width="2.4"/><path d="M0 40v6M-4 46v13M0 46v16M4 46v13" stroke="#f2c14e" stroke-width="2"/><ellipse cy="24" rx="20" ry="16.5" fill="#d3222f"/><path d="M0 7.5A20 16.5 0 0 1 0 40.5 10 16.5 0 0 0 0 7.5z" fill="#96101d"/><path d="M-4 9.5Q-19 24-4 38.5 5 24-4 9.5z" fill="#ff7a45" opacity=".85"/><path d="M0 7.5A20 16.5 0 0 0 0 40.5M0 7.5A11 16.5 0 0 0 0 40.5 11 16.5 0 0 0 0 7.5z" fill="none" stroke="#7a0c18" stroke-width="1.4"/><path d="M-8 6.5H8v4H-8zM-8 37.5H8v4H-8z" fill="#f2c14e"/></g></defs>
    <rect width="1600" height="340" fill="url(#svl-s)"/>${dots}
    ${cloud(560, 74, 170, '#25070c', '#45101a')}${cloud(742, 132, 130, '#2c080e', '#4e131c')}${cloud(300, 128, 150, '#22060b', '#3e0e17')}
    ${burst(884, 172, 34, 22, '#ff8a5c', '#ffd36b', .6)}${burst(640, 190, 24, 18, '#ffd36b', '#ff7a5c', .5)}${burst(1096, 108, 22, 18, '#ffd36b', '#ff8a5c', .75)}
    <ellipse cx="1130" cy="326" rx="470" ry="128" fill="url(#svl-h)"/>
    ${town(13, 470, 940, 320, 30, 58, '#5a1416', '#3f0b10', '#ffb45a')}${town(57, 430, 930, 334, 18, 32, '#2f080c', '#1b0508', '#ff9a45')}
    <path d="M1236 30h300v44h-300z" fill="#4a0d14"/><path d="M1252 40h22v26h-22zM1284 40h22v26h-22zM1316 40h22v26h-22zM1430 40h22v26h-22zM1462 40h22v26h-22zM1494 40h22v26h-22z" fill="#ffb648"/><path d="M1252 53h264M1263 40v26M1295 40v26M1327 40v26M1441 40v26M1473 40v26M1505 40v26" stroke="#5a0f16" stroke-width="2.4"/><path d="M1240 34v40M1279 34v40M1346 34v40M1424 34v40M1489 34v40M1530 34v40" stroke="#c02733" stroke-width="7"/><path d="M1356 38h58v28h-58z" fill="#143a38" stroke="#e0a63a" stroke-width="3"/>
    <path d="M1204 102h362v232h-362z" fill="url(#svl-w)"/><path d="M1232 146h56v188h-56zM1318 138h134v196h-134zM1482 146h56v188h-56z" fill="#1e0609"/><path d="M1238 152h44v84h-44zM1488 152h44v84h-44z" fill="#a34a1c"/><path d="M1238 169h44M1238 186h44M1238 203h44M1238 220h44M1249 152v84M1260 152v84M1271 152v84M1488 169h44M1488 186h44M1488 203h44M1488 220h44M1499 152v84M1510 152v84M1521 152v84" stroke="#1e0609" stroke-width="3"/><path d="M1326 146h118v188h-118z" fill="#a8501f"/>
    <path d="M1216 110v224M1303 110v224M1467 110v224M1554 110v224" stroke="#a51a27" stroke-width="14"/><path d="M1211 110v224M1298 110v224M1462 110v224M1549 110v224" stroke="#d8404a" stroke-width="3"/><path d="M1204 114h362" stroke="#2f7a66" stroke-width="9" stroke-dasharray="9 5"/><path d="M1204 123h362" stroke="#f2c14e" stroke-width="3"/>
    ${roof(1385, 108, 452, 44, .62, '#143a38', '#23605a', '#e0a63a')}${roof(1385, 36, 336, 44, .5, '#143a38', '#23605a', '#e0a63a')}
    ${garland(1000, -16, 1219, 16, 40, 5, 30)}${lantern(1184, 97, 23)}${lantern(1258, 109, 25)}${lantern(1385, 111, 30)}${lantern(1512, 109, 25)}${lantern(1586, 97, 23)}
    <path d="M0 330H1600V340H0z" fill="#1b0508"/>
    <path d="${poles}" stroke="#2b070c" stroke-width="5"/><path d="${poles}" stroke="#d9a441" stroke-width="2"/>
    ${dancer(1011, 330, 13, 17, -2)}${dancer(1108, 330, 18, 12, 10)}${dancer(1187, 330, 12, 17, -3)}${dancer(1294, 331, 17, 14, -8)}
    ${dragonBody(body, 38)}<g transform="translate(1058 142) scale(.56)">${dragonHead()}</g>
    <g transform="translate(1009 176)"><circle r="32" fill="url(#svl-g)"/><path d="M-12 8C-19-3-15-15-6-22-7-15-4-12 0-12-1-21 5-30 14-35 11-27 13-22 17-19 19-25 25-29 32-30 26-22 28-13 21-3 17 6 9 14 0 14-6 14-10 12-12 8Z" fill="#e8402c" stroke="#4a0a10" stroke-width="1.6" stroke-linejoin="round"/><path d="M-8 6C-13-3-10-11-5-16-5-10-2-9 1-9 1-15 5-21 10-25 9-18 11-14 15-13 17-17 20-20 25-21 20-14 21-9 16-2 12 5 6 10 0 10-4 10-7 9-8 6Z" fill="#ffb648"/><circle r="12.5" fill="#ffe9b4" stroke="#4a0a10" stroke-width="2"/><path d="M0-11.5a11.5 11.5 0 0 1 0 23 14 14 0 0 0 0-23z" fill="#efb83d"/><circle cx="-4.5" cy="-4.5" r="3" fill="#fff"/><path d="M-8 14H8v5H-8z" fill="#d3222f"/></g>
    ${lamps}<path d="${heads}" fill="#120406"/>`);
}

// a gold cloud with a jade bead and two red tassels (flat colors: it's on the page several times)
const HALF = '<path d="M3 15v4" stroke="#8a5a14" stroke-width="2"/><path d="M1.5 18h3l1.5 12h-6z" fill="#ff4a48" stroke="#3d080e" stroke-width="1"/><path d="M52 8C44 0 34 2 32 9 27 4 19 5 18 11 10 8 2 11 2 16 2 21 9 22 13 20 17 25 26 25 29 21 34 27 46 27 52 22z" fill="#f2c14e" stroke="#3d080e" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 17C5 21 10 21 13 19 17 24 26 24 29 20 34 26 46 26 52 21V17C46 22 36 22 30 16 27 21 18 21 14 16 11 19 6 19 3 17z" fill="#b97a1c"/><path d="M7 16C6 13 11 12 12 15M23 17C18 17 18 10 23 10 27 10 28 14 25 14.5M42 19C34 19 34 8 41 8 47 8 48 14 44 14.5" fill="none" stroke="#7a4a0c" stroke-width="1.5" stroke-linecap="round"/><path d="M19 9.5C21 6.5 26 6 29 8.5M33.5 7C36 3.5 43 3 47 6" fill="none" stroke="#fff0c0" stroke-width="1.4" stroke-linecap="round"/>';
const LUNAR_MS = `<svg class="sp-bow" viewBox="0 0 104 32" width="104" height="32" aria-hidden="true">${HALF}<g transform="matrix(-1 0 0 1 104 0)">${HALF}</g><circle cx="52" cy="14" r="11" fill="#f2c14e" stroke="#3d080e" stroke-width="1.6"/><circle cx="52" cy="14" r="7.5" fill="#2f9e7a" stroke="#7a4a0c" stroke-width="1.2"/><path d="M52 6.5a7.5 7.5 0 0 1 0 15 9 9 0 0 0 0-15z" fill="#1c6b54"/><circle cx="49.5" cy="11.5" r="2" fill="#c9f5e4"/></svg>`;

// a round red lantern, the level's number sits in the middle
const LUNAR_BADGE = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0v8M50 88v6M44 93v7M50 93v7M56 93v7" stroke="#f2c14e" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="49" rx="48" ry="37" fill="#c8202f"/><path d="M50 12a48 37 0 0 1 0 74 26 37 0 0 0 0-74z" fill="#8f1220"/><path d="M34 15.5Q-10 49 34 82.5 14 49 34 15.5z" fill="#e2403f"/><path d="M50 12a34 37 0 0 0 0 74M50 12a34 37 0 0 1 0 74" fill="none" stroke="#7a0c18" stroke-width="1.6" opacity=".55"/><path d="M23 18H77L82 22H18zM23 80H77L82 76H18z" fill="#f2c14e"/><path d="M50 18H77L82 22H50zM50 80H77L82 76H50z" fill="#c4811f"/><path d="M33 6h34v9H33zM33 83h34v9H33z" fill="#f2c14e"/><path d="M50 6h17v9H50zM50 83h17v9H50z" fill="#c4811f"/></svg>';

// sky lanterns rising in front of the scene; page.css draws and moves them
const LUNAR_AIR = `<div class="sv-lanterns" aria-hidden="true">${'<i></i>'.repeat(7)}</div>`;

// ---------- Lanterns for Everyone: all players' levels are added up, and every goal lights a lantern ----------
const RIBS = [-34, -22.5, -11, 0, 11, 22.5, 34].map(x => `M50 34C${50 + x * 1.3} 40 ${50 + x * 1.3} 96 50 102`).join('');
function bigLantern(i, lit) {
  const id = 'svl-b' + i, body = 'M33 34C13 42 8 56 8 68S13 94 33 102H67C87 94 92 80 92 68S87 42 67 34z';
  return `<svg viewBox="0 0 100 150" aria-hidden="true"><defs><radialGradient id="${id}" cy=".52" r=".62">${lit ? '<stop stop-color="#fff3b8"/><stop offset=".3" stop-color="#ffb43d"/><stop offset=".68" stop-color="#ee3a2a"/><stop offset="1" stop-color="#a3101d"/>' : '<stop stop-color="#7a2026"/><stop offset=".7" stop-color="#561218"/><stop offset="1" stop-color="#360a10"/>'}</radialGradient></defs>`
    + `<path d="M50 0V22" stroke="#9a6a2a" stroke-width="2"/><path d="${body}" fill="url(#${id})"/><path d="${RIBS}" fill="none" stroke="${lit ? '#ffd27a' : '#8a3a34'}" stroke-width="1.3" opacity="${lit ? .55 : .5}"/><path d="M24 40C15 48 13 58 13 68S15 88 24 96" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="${lit ? .35 : .1}"/>`
    + `<rect x="31" y="21" width="38" height="14" rx="3" fill="${lit ? '#f2c14e' : '#8a682c'}"/><path d="M31 30h38v2a3 3 0 0 1-3 3H34a3 3 0 0 1-3-3z" fill="#7a4d12" opacity=".6"/><path d="M36 21V17a4 4 0 0 1 4-4H60a4 4 0 0 1 4 4V21z" fill="none" stroke="${lit ? '#f2c14e' : '#8a682c'}" stroke-width="3"/>`
    + `<rect x="33" y="101" width="34" height="11" rx="3" fill="${lit ? '#f2c14e' : '#8a682c'}"/><path d="M33 108h34v1a3 3 0 0 1-3 3H36a3 3 0 0 1-3-3z" fill="#7a4d12" opacity=".6"/>`
    + `<g class="ln-tassel"><path d="M50 112V121" stroke="#c98f2c" stroke-width="2.500"/><circle cx="50" cy="122" r="4.500" fill="${lit ? '#f2c14e' : '#8a682c'}"/><path d="M45 125C44 134 42 141 41 148M48 126C47.500 135 47 142 46.500 149M52 126C52.500 135 53 142 53.500 149M55 125C56 134 58 141 59 148" fill="none" stroke="${lit ? '#e23a34' : '#6b1c20'}" stroke-width="2.800" stroke-linecap="round"/></g></svg>`;
}
function goalHTML(s, K) {
  const g = s.goal, next = g.steps.find(x => x.at > g.total), before = next ? (g.steps[g.steps.indexOf(next) - 1] || { at: 0 }).at : 0, mine = s.xp.level;
  return `<section class="sp-own sp-lamps" aria-label="Lanterns for Everyone"><div class="sp-own-h"><div><h3>Lanterns for Everyone</h3><p>The levels of all players are added up. When a lantern lights up, everyone gets its reward.</p></div>
      <div class="sp-own-n"><b>${K.num(g.total).toLocaleString()}</b><span>levels by everyone, ${mine} by you</span></div></div>
    <div class="ln-row"><svg class="ln-cord" viewBox="0 0 600 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4Q300 34 600 4" fill="none" stroke="#9a6a2a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>${g.steps.map((x, i) => {
      const lit = g.total >= x.at, got = g.got.includes(i + 1), ready = lit && !got && mine > 0;
      return `<div class="ln${lit ? ' is-lit' : x === next ? ' is-next' : ''}" style="--i:${i};--y:${Math.round(Math.sin((i + .5) / g.steps.length * Math.PI) * 15)}px"><div class="ln-pic">${bigLantern(i, lit)}<b>${x.at.toLocaleString()}</b></div>
        <div class="sp-own-r">${x.r.t === 'item' ? K.tileArt(x.r) : K.rewardArt(x.r, 40)}<span>${K.esc(K.rewardName(x.r))}</span></div>
        ${ready ? `<button type="button" class="sp-btn is-mini" data-sv="goal" data-n="${i + 1}"${K.busy() ? ' disabled' : ''}>Claim</button>` : got ? `<span class="ln-got">${K.CHECK} Claimed</span>` : lit ? '<span class="ln-got is-wait">Reach level 1</span>' : ''}</div>`;
    }).join('')}</div>
    ${next ? `<div class="ln-to"><div class="sp-bar"><i style="width:${Math.round((g.total - before) / (next.at - before) * 100)}%"></i></div><span>${(next.at - g.total).toLocaleString()} more ${next.at - g.total === 1 ? 'level' : 'levels'} until the next lantern</span></div>` : '<div class="ln-to"><span>Every lantern is lit.</span></div>'}</section>`;
}

export const LOOK = { scene: lunarScene, air: LUNAR_AIR, badge: LUNAR_BADGE, ms: LUNAR_MS, extra: (s, K) => (s.goal ? goalHTML(s, K) : '') };
