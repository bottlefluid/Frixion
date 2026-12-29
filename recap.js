// The plugin Yearly Overviews (/overview 2026; until 2026-12-28 this was Your 2026, asked 2026-12-23): one card for each
// thing you did on Frixion in a year. Every card is a building that puts
// itself together while the day goes by, and the last card is the whole town at midnight. season-pass.js loads this file
// and recap.css the first time it's opened. The numbers are the server's: functions/_lib/frixion-recap.js.
// script.js's functions and consts are reached by name.
const num = v => Math.max(0, Math.floor(Number(v) || 0));
const say = n => num(n).toLocaleString();
const many = (n, one, more) => `${say(n)} ${num(n) === 1 ? one : more || one + 's'}`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// ============================================================
// DRAWINGS: a square of 400 x 400 with the ground at 360, much wider land around it. Plain attributes only, so the saved
// picture can use them too. The classes only say how a part arrives (recap.css); without them everything just stands there.
// ============================================================
const G = 360, NIGHT = [11, 20, 48], GLASS = '#2e4a66', LAMP = '#ffd683';
let dusk = 0, lit = false, turn = 0, whole = false;   // how dark it is, whether windows are lit, the next part's turn, no parts (the town)
const r1 = v => Math.round(v * 10) / 10;
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (c, to, k) => hex(rgb(c).map((v, i) => v + (to[i] - v) * k));
const C = c => mix(c, NIGHT, dusk);                      // a color at this hour
const dim = (c, k = .17) => mix(c, [12, 16, 34], k);     // the side away from the light
const pale = (c, k = .22) => mix(c, [255, 255, 255], k);
const okColor = (c, or) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toLowerCase() : or);
const rect = (x, y, w, h, c, rx = 0) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${r1(rx)}"` : ''} fill="${C(c)}"/>`;
const circ = (x, y, r, c) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${C(c)}"/>`;
const oval = (x, y, rx, ry, c) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${C(c)}"/>`;
const shape = (d, c) => `<path d="${d}" fill="${C(c)}"/>`;
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${C(c)}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const text = (x, y, s, c, t, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(s)}" font-weight="${o.w || 800}" text-anchor="${o.a || 'middle'}" fill="${o.raw ? c : C(c)}">${esc(t)}</text>`;
const part = (cls, body, i = turn++) => (whole ? body : `<g class="${cls}" style="--i:${i}">${body}</g>`);
const lights = body => `<g class="lt" style="--i:${turn++}">${body}</g>`;
const place = (x, y, s, body) => `<g transform="translate(${r1(x - 200 * s)} ${r1(y - G * s)}) scale(${s})">${body}</g>`;
const deg = (a, r, cx, cy) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

// snow on an edge, hanging over a little
function snow(x, y, w, t = 5) {
  const n = Math.max(2, Math.round(w / 15));
  let d = `M${r1(x)} ${r1(y + t * .4)}Q${r1(x)} ${r1(y - t)} ${r1(x + t)} ${r1(y - t)}H${r1(x + w - t)}Q${r1(x + w)} ${r1(y - t)} ${r1(x + w)} ${r1(y + t * .4)}`;
  for (let i = n; i > 0; i--) d += `Q${r1(x + w * (i - .5) / n)} ${r1(y + t * (.9 + ((i * 7) % 5) / 6))} ${r1(x + w * (i - 1) / n)} ${r1(y + t * .4)}`;
  return shape(d + 'Z', '#ffffff');
}
// a window: dark glass by day, lit in the evening
function win(x, y, w, h, frame = '#f4efe6', r = 0) {
  const b = Math.max(1, Math.min(w, h) * .13);
  return rect(x - b, y - b, w + 2 * b, h + 2 * b, frame, r ? r + b : .8) + rect(x, y, w, h, GLASS, r)
    + (lit ? lights(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${r ? ` rx="${r1(r)}"` : ''} fill="${LAMP}"/>`) : `<path d="M${r1(x + w * .1)} ${r1(y + h * .62)}L${r1(x + w * .62)} ${r1(y + h * .1)}h${r1(w * .22)}L${r1(x + w * .1)} ${r1(y + h * .86)}z" fill="#fff" opacity=".16"/>`)
    + (w > 9 && !r ? line(`M${r1(x + w / 2)} ${r1(y)}v${r1(h)}M${r1(x)} ${r1(y + h / 2)}h${r1(w)}`, frame, b * .8) : '');
}
function door(x, y, w, h, c, knob = 1) {   // (y: the ground)
  return `<path d="M${r1(x)} ${r1(y)}v${r1(-h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0v${r1(h - w / 2)}z" fill="${C(dim(c, .5))}"/><path d="M${r1(x + w * .1)} ${r1(y)}v${r1(-h + w * .55)}a${r1(w * .4)} ${r1(w * .4)} 0 0 1 ${r1(w * .8)} 0v${r1(h - w * .55)}z" fill="${C(c)}"/>`
    + line(`M${r1(x + w / 2)} ${r1(y)}v${r1(-h + w * .16)}`, dim(c, .3), w * .05) + (knob ? circ(x + w * .74, y - h * .42, w * .06, '#f3d27a') : '');
}
// a wreath with a bow
const wreath = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${C('#2f7a4d')}" stroke-width="${r1(r * .62)}"/>${[0, 1, 2, 3, 4].map(i => { const [a, b] = deg(i * 1.26 - .9, r, x, y); return circ(a, b, r * .17, '#d6394b'); }).join('')}`
  + shape(`M${r1(x)} ${r1(y + r)}l${r1(-r * .7)} ${r1(-r * .4)}v${r1(r * .8)}zl${r1(r * .7)} ${r1(-r * .4)}v${r1(r * .8)}z`, '#d6394b');

function pine(x, y, h) {
  let out = rect(x - h * .035, y - h * .12, h * .07, h * .12, '#5b4333');
  for (let i = 0; i < 3; i++) {
    const w = h * (.27 - i * .062), t = y - h * (.48 + i * .26), b = y - h * (.1 + i * .24);
    out += shape(`M${r1(x)} ${r1(t)}L${r1(x + w)} ${r1(b)}Q${r1(x)} ${r1(b + h * .05)} ${r1(x - w)} ${r1(b)}Z`, '#2c6a55') + shape(`M${r1(x)} ${r1(t)}L${r1(x + w)} ${r1(b)}Q${r1(x + w * .4)} ${r1(b + h * .035)} ${r1(x + w * .1)} ${r1(b + h * .02)}Z`, '#23574a')
      + shape(`M${r1(x)} ${r1(t)}L${r1(x + w * .46)} ${r1(t + (b - t) * .46)}Q${r1(x + w * .2)} ${r1(t + (b - t) * .34)} ${r1(x + w * .04)} ${r1(t + (b - t) * .54)}Q${r1(x - w * .2)} ${r1(t + (b - t) * .32)} ${r1(x - w * .46)} ${r1(t + (b - t) * .46)}Z`, '#ffffff');
  }
  return out;
}
function lamppost(x, y, h) {
  const t = y - h;
  return rect(x - h * .06, y - h * .05, h * .12, h * .05, '#39465a', 1) + rect(x - h * .018, t + h * .16, h * .036, h * .8, '#39465a') + shape(`M${r1(x - h * .07)} ${r1(t)}h${r1(h * .14)}l${r1(-h * .025)} ${r1(h * .17)}h${r1(-h * .09)}z`, GLASS)
    + (lit ? lights(`<circle cx="${r1(x)}" cy="${r1(t + h * .08)}" r="${r1(h * .19)}" fill="${LAMP}" opacity=".2"/><path d="M${r1(x - h * .07)} ${r1(t)}h${r1(h * .14)}l${r1(-h * .025)} ${r1(h * .17)}h${r1(-h * .09)}z" fill="${LAMP}"/>`) : '') + snow(x - h * .085, t, h * .17, h * .03);
}
const X0 = -1500, X1 = 1900;
const ridge = (y, a, l, s) => { let d = `M${X0} 1400V${y}`; for (let x = X0; x <= X1; x += 25) d += `L${x} ${r1(y + Math.sin(x / l + s) * a + Math.sin(x / (l * .37) + s * 2) * a * .3)}`; return d + 'V1400Z'; };
// two hills with pines, and the flat snow the buildings stand on. o: { high, on } a higher hill with something on it
function land(seed, o) {
  const R = rnd(seed * 7919); let far = '', close = '';
  for (let x = X0; x < X1; x += 40 + R() * 62) far += pine(x, r1(300 + Math.sin(x / 190 + seed) * 14 + 4), r1(20 + R() * 24));
  for (let x = X0; x < X1; x += 90 + R() * 150) if (x < 4 || x > 396) close += pine(x, r1(345 + R() * 6), r1(52 + R() * 40));
  return (o ? shape(ridge(o.high, 5, 88, 4), '#b9d0e2') + o.on : '') + shape(ridge(300, 14, 190, seed), '#c3d8e8') + far + shape(ridge(334, 5, 150, seed + 2), '#dce9f2') + close + shape(ridge(357, 1.2, 90, seed), '#f3f8fc') + shape(`M${X0} 384H${X1}V398H${X0}Z`, '#d9e5ee');
}
const steps = (x, y, n, dx) => Array.from({ length: n }, (_, i) => oval(x + i * dx, y + (i % 2 ? 2.4 : -2.4), 2.4, 1.3, '#cbdae6')).join('');

// ---------- 1. the year, built of blocks ----------
const DIGIT = { 0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], 2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'] };
const WALL = ['#d2604c', '#e3aa45', '#4c8fb5', '#59a07a'];
function yearHouse(year) {
  const s = 20, x0 = 78, D = String(year).split('').map(d => DIGIT[d] || DIGIT[0]), R = rnd(77);
  const cells = [], yOf = (n, r) => G - 4 - (n < 2 ? 7 * s + 13 : 0) - (7 - r) * s;
  for (const [a, b] of [[2, 3], [0, 1]]) for (let r = 6; r >= 0; r--) for (const n of [a, b]) for (let c = 0; c < 5; c++) if (D[n][r][c] === '1') cells.push([n, r, c]);
  const split = cells.findIndex(q => q[0] < 2), last = cells.length - 1;
  let out = part('up', rect(x0 - 10, G - 4, 11 * s + 20, 5, '#aab6c4', 1), 0), hook = '';
  // the crane, behind the blocks
  const mx = 342, jy = 34;
  let mast = '';
  for (let y = G - 8; y > jy + 8; y -= 16) mast += `M${mx - 7} ${y}L${mx + 7} ${y - 16}M${mx + 7} ${y}L${mx - 7} ${y - 16}`;
  let jib = '';
  for (let x = 196; x < 392; x += 12) jib += `M${x} ${jy}l6 -9l6 9`;
  out += part('up', rect(mx - 18, G - 9, 36, 9, '#7d8896', 1) + line(mast + `M${mx - 7} ${G - 8}V${jy}M${mx + 7} ${G - 8}V${jy}`, '#e0a02c', 2.2), 1)
    + part('fade', line(`${jib}M196 ${jy}H392M196 ${jy}l6 -9H386`, '#e0a02c', 1.8) + line(`M${mx} ${jy - 28}L206 ${jy - 7}M${mx} ${jy - 28}L384 ${jy - 7}M${mx} ${jy - 28}V${jy}`, '#8b95a3', 1) + rect(374, jy, 17, 19, '#8b95a3', 1) + rect(mx - 9, jy + 1, 19, 17, '#e0a02c', 2) + rect(mx - 6, jy + 4, 8, 8, GLASS, 1), 8);
  cells.forEach(([n, r, c], i) => {
    if (i === split) out += part('up', rect(x0 - 8, G - 4 - 7 * s - 13, 11 * s + 16, 13, '#8e9aab', 1) + rect(x0 - 8, G - 4 - 7 * s - 4, 11 * s + 16, 4, '#74808f', 1) + snow(x0 - 8, G - 4 - 7 * s - 13, 11 * s + 16, 3), i);
    const x = x0 + (n % 2 * 6 + c) * s, y = yOf(n, r), w = WALL[n], open = r === 0 || D[n][r - 1][c] !== '1', k = R();
    const body = rect(x, y, s + .3, s + .3, w) + rect(x + s * .82, y, s * .18 + .3, s + .3, dim(w)) + line(`M${r1(x)} ${r1(y + s)}h${s}`, dim(w, .28), .8)
      + win(x + s * .27, y + s * .24, s * .4, s * .46, pale(w, .5)) + (k < .16 ? rect(x + s * .2, y + s * .76, s * .54, s * .1, '#7a5238', .6) + circ(x + s * .32, y + s * .72, 1.5, '#d6394b') + circ(x + s * .48, y + s * .71, 1.6, '#d6394b') + circ(x + s * .63, y + s * .72, 1.5, '#d6394b') : '')
      + (open ? snow(x - .5, y, s + 1, 2.6) : '');
    out += part(i === last ? 'low' : 'dn', body, i);
    if (i === last) hook = part('hook', line(`M${r1(x + s / 2)} ${jy - 60}V${r1(y - 9)}`, '#5d6877', 1.1) + line(`M${r1(x + s / 2)} ${r1(y - 9)}l-7 8M${r1(x + s / 2)} ${r1(y - 9)}l7 8`, '#5d6877', 1), i);
  });
  // (only what hangs under the arm is seen of the rope)
  return { back: '', out: out + `<svg x="0" y="${jy}" width="400" height="${G - jy}" viewBox="0 ${jy} 400 ${G - jy}">${hook}</svg>` + part('up', lamppost(38, G + 6, 92), last - 6) + part('up', pine(20, G + 10, 58), last - 4), step: 34 };
}

// ---------- 2. messages: a floor for every month ----------
const face = (x, y, r, c) => circ(x, y, r, c) + `<circle cx="${r1(x - r * .33)}" cy="${r1(y - r * .1)}" r="${r1(r * .14)}" fill="#fff"/><circle cx="${r1(x + r * .33)}" cy="${r1(y - r * .1)}" r="${r1(r * .14)}" fill="#fff"/><path d="M${r1(x - r * .36)} ${r1(y + r * .3)}q${r1(r * .36)} ${r1(r * .34)} ${r1(r * .72)} 0" fill="none" stroke="#fff" stroke-width="${r1(r * .14)}" stroke-linecap="round"/>`;
function chatTower(floors, me) {
  const n = floors.length, fh = Math.min(50, 246 / n), top = Math.max(1, ...floors.map(f => f.n)), who = ['#e0823d', '#4aa06d', '#c14f7a', '#4c8fb5', '#b08a2e'];
  let out = part('up', rect(136, G - 36, 128, 36, '#8f7a66') + rect(238, G - 36, 26, 36, '#7a6655') + rect(130, G - 40, 140, 6, '#a8937e', 1) + rect(128, G - 3, 144, 4, '#c2ccd6', 1))
    + part('pop', door(188, G, 24, 31, '#a23b3b') + win(150, G - 27, 20, 15) + win(230, G - 27, 20, 15));
  let y = G - 40;
  floors.forEach((f, i) => {
    const mine = i % 2 === 0, w = floors.some(q => q.n) ? 124 + 140 * Math.sqrt(f.n / top) : 176, h = fh - 6, x = 200 - w / 2 + (mine ? -6 : 6), c = mine ? '#3f7ee8' : '#ffffff', ink = mine ? '#ffffff' : '#24303e', r = Math.min(9, h * .32);
    y -= fh;
    const tail = mine ? `H${r1(x + w - r)}q${r1(r + 9)} 2 ${r1(r + 12)} -1q-9 -4 -12 ${r1(-r - 3)}V${r1(y + r)}` : `H${r1(x + w - r)}q${r1(r)} 0 ${r1(r)} ${r1(-r)}V${r1(y + r)}`;
    const body = `M${r1(x + r)} ${r1(y + h)}${tail}q0 ${r1(-r)} ${r1(-r)} ${r1(-r)}H${r1(x + r)}q${r1(-r)} 0 ${r1(-r)} ${r1(r)}V${r1(y + h - r)}${mine ? `q0 ${r1(r)} ${r1(r)} ${r1(r)}` : `q-3 ${r1(r - 1)} -12 ${r1(r + 1)}q3 3 ${r1(12 + r)} -1`}Z`;
    const fs = clamp(h * .4, 9, 15), ty = y + h / 2 + fs * .35;
    out += part(mine ? 'fr' : 'fl', rect(172, y + h - 1, 9, 9, '#a8937e') + rect(219, y + h - 1, 9, 9, '#a8937e') + shape(body, c) + `<path d="M${r1(x + 1)} ${r1(y + h - 3)}H${r1(x + w - 1)}" stroke="${C(dim(c, .13))}" stroke-width="3" fill="none"/>`
      + (f.name ? text(x + 14, ty, fs, ink, f.name, { a: 'start' }) + (f.n ? text(x + w - 14, ty, fs, ink, say(f.n), { a: 'end' }) : '') : rect(x + 16, y + h * .3, w * .56, h * .14, dim(c, .2), 2) + rect(x + 16, y + h * .56, w * .36, h * .14, dim(c, .2), 2))
      + face(mine ? x + w + 21 : x - 21, y + h - 8, Math.min(11, h * .36), mine ? me : who[i % who.length]) + (i === n - 1 ? snow(x + 3, y, w - 6, 4) : ''));
  });
  // the mast with its flag: a letter
  out += part('up', rect(198.6, y - 56, 2.8, 54, '#7d8896') + circ(200, y - 57, 3, '#d6394b')) + part('fade', `<g class="flag">${shape(`M201 ${y - 53}q12 -5 22 0t22 0v26q-11 5 -22 0t-22 0z`, '#ffffff')}${line(`M205 ${y - 48}l17 11l18 -11`, '#d6394b', 2)}</g>`);
  const fly = (x, yy, s, c) => `<g class="plane ${c}"><g transform="translate(${x} ${yy}) scale(${s})">${shape('M0 0L-34 -13L-25 0L-34 11Z', '#ffffff')}${shape('M0 0L-25 0L-27 8L-19 2Z', '#c9d8e6')}</g></g>`;
  return { back: whole ? '' : fly(58, 96, 1, 'a') + fly(330, 60, .7, 'b'), out: out + part('up', lamppost(62, G + 6, 84), 3), step: 95 };
}

// ---------- 3. friends: two houses, lights between them, and one more house on the hill for each friend ----------
function house(x, y, w, wall, o = {}) {
  const h = w * .58, rh = w * .46, d = dim(wall), R = o.roof || '#6b4438', a = x + w / 2;
  let planks = ''; for (let i = 1; i < 6; i++) planks += `M${r1(x)} ${r1(y - h * i / 6)}h${r1(w)}`;
  return part('up', rect(x - w * .03, y - w * .03, w * 1.06, w * .035, '#aab6c4', 1) + rect(x, y - h, w, h - w * .02, wall) + rect(x + w * .66, y - h, w * .34, h - w * .02, d) + `<path d="${planks}" stroke="${C(dim(wall, .24))}" stroke-width=".8" opacity=".6"/>`)
    + part('up', shape(`M${r1(x)} ${r1(y - h + .4)}L${r1(a)} ${r1(y - h - rh)}L${r1(x + w)} ${r1(y - h + .4)}Z`, wall) + shape(`M${r1(x + w * .66)} ${r1(y - h + .4)}L${r1(x + w * .66)} ${r1(y - h - rh * .68)}L${r1(x + w)} ${r1(y - h + .4)}Z`, d))
    + part('dn', rect(x + w * .72, y - h - rh * .98, w * .12, rh * .7, '#8b5a4a') + rect(x + w * .705, y - h - rh * 1.03, w * .15, w * .035, '#9c6a58', 1) + snow(x + w * .7, y - h - rh * 1.03, w * .16, w * .03))
    + part('dn', shape(`M${r1(x - w * .1)} ${r1(y - h + w * .075)}L${r1(a)} ${r1(y - h - rh - w * .045)}L${r1(x + w * 1.1)} ${r1(y - h + w * .075)}L${r1(x + w * 1.1)} ${r1(y - h + w * .005)}L${r1(a)} ${r1(y - h - rh - w * .125)}L${r1(x - w * .1)} ${r1(y - h + w * .005)}Z`, R))
    + part('fade', shape(`M${r1(x - w * .11)} ${r1(y - h + w * .02)}Q${r1(x - w * .08)} ${r1(y - h - w * .02)} ${r1(x - w * .04)} ${r1(y - h - w * .05)}L${r1(a - w * .02)} ${r1(y - h - rh - w * .15)}Q${r1(a)} ${r1(y - h - rh - w * .165)} ${r1(a + w * .02)} ${r1(y - h - rh - w * .15)}L${r1(x + w * 1.04)} ${r1(y - h - w * .05)}Q${r1(x + w * 1.08)} ${r1(y - h - w * .02)} ${r1(x + w * 1.11)} ${r1(y - h + w * .02)}q${r1(-w * .05)} ${r1(w * .05)} ${r1(-w * .1)} ${r1(-w * .035)}L${r1(a + w * .26)} ${r1(y - h - rh * .46)}q${r1(-w * .04)} ${r1(w * .035)} ${r1(-w * .08)} ${r1(-w * .05)}L${r1(a)} ${r1(y - h - rh - w * .055)}L${r1(a - w * .2)} ${r1(y - h - rh * .58)}q${r1(-w * .05)} ${r1(w * .08)} ${r1(-w * .09)} ${r1(w * .075)}L${r1(x)} ${r1(y - h + w * .01)}q${r1(-w * .06)} ${r1(w * .06)} ${r1(-w * .11)} ${r1(w * .01)}Z`, '#ffffff'))
    + part('pop', door(x + w * .4, y - w * .012, w * .2, h * .64, o.door || '#7d2f3a') + wreath(a, y - h * .43, w * .035))
    + part('pop', win(x + w * .11, y - h * .68, w * .17, w * .17) + win(x + w * .72, y - h * .68, w * .17, w * .17) + win(a - w * .055, y - h - rh * .5, w * .11, w * .11, '#f4efe6', w * .055));
}
const smoke = (x, y, s) => (whole ? '' : `<g class="smoke">${[0, 1, 2].map(i => `<circle class="puff" style="--k:${i}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(s)}" fill="${C('#e3eaf1')}"/>`).join('')}</g>`);
function cat(x, y, s, c = '#2c3442') {
  return `<g class="tail" style="transform-origin:${r1(x + s * .5)}px ${r1(y - s * .15)}px">${line(`M${r1(x + s * .45)} ${r1(y - s * .15)}q${r1(s * .7)} ${r1(-s * .1)} ${r1(s * .55)} ${r1(-s * .75)}`, c, s * .16)}</g>` + oval(x + s * .1, y - s * .38, s * .42, s * .42, c) + circ(x - s * .16, y - s * .88, s * .31, c)
    + shape(`M${r1(x - s * .44)} ${r1(y - s * .98)}l${r1(s * .03)} ${r1(-s * .38)}l${r1(s * .24)} ${r1(s * .16)}zM${r1(x + s * .12)} ${r1(y - s * .98)}l${r1(-s * .03)} ${r1(-s * .38)}l${r1(-s * .24)} ${r1(s * .16)}z`, c)
    + `<circle cx="${r1(x - s * .27)}" cy="${r1(y - s * .9)}" r="${r1(s * .05)}" fill="#f0c94a"/><circle cx="${r1(x - s * .06)}" cy="${r1(y - s * .9)}" r="${r1(s * .05)}" fill="#f0c94a"/>`;
}
function snowman(x, y, s) {
  return oval(x, y, s * .62, s * .1, '#cbdae6') + circ(x, y - s * .42, s * .46, '#fbfdff') + circ(x, y - s * 1.06, s * .34, '#fbfdff') + circ(x, y - s * 1.56, s * .25, '#fbfdff') + shape(`M${r1(x + s * .16)} ${r1(y - s * .03)}a${r1(s * .46)} ${r1(s * .46)} 0 0 0 ${r1(s * .24)} ${r1(-s * .62)}a${r1(s * .7)} ${r1(s * .7)} 0 0 1 ${r1(-s * .24)} ${r1(s * .62)}z`, '#cfdeea')
    + shape(`M${r1(x - s * .25)} ${r1(y - s * 1.36)}q${r1(s * .25)} ${r1(s * .12)} ${r1(s * .5)} 0l${r1(-s * .02)} ${r1(s * .11)}q${r1(-s * .23)} ${r1(s * .1)} ${r1(-s * .46)} 0zM${r1(x + s * .1)} ${r1(y - s * 1.25)}l${r1(s * .06)} ${r1(s * .34)}h${r1(s * .11)}l${r1(-s * .03)} ${r1(-s * .36)}z`, '#c62f45')
    + rect(x - s * .27, y - s * 1.79, s * .54, s * .07, '#2a3345', s * .03) + rect(x - s * .17, y - s * 2.05, s * .34, s * .28, '#2a3345') + rect(x - s * .17, y - s * 1.85, s * .34, s * .06, '#c62f45')
    + circ(x - s * .09, y - s * 1.6, s * .03, '#2a3345') + circ(x + s * .09, y - s * 1.6, s * .03, '#2a3345') + shape(`M${r1(x)} ${r1(y - s * 1.55)}l${r1(-s * .22)} ${r1(s * .06)}l${r1(s * .22)} ${r1(s * .01)}z`, '#ee8f35')
    + line(`M${r1(x + s * .3)} ${r1(y - s * 1.1)}l${r1(s * .36)} ${r1(-s * .24)}m${r1(-s * .1)} ${r1(s * .06)}l${r1(s * .02)} ${r1(-s * .14)}M${r1(x - s * .3)} ${r1(y - s * 1.1)}l${r1(-s * .36)} ${r1(-s * .1)}`, '#6b4a34', s * .05);
}
const BULB = ['#ff5d6c', '#ffd166', '#5cc8ff', '#7ee787', '#ff9f5c'];
function friendHouses(n, mine, theirs) {
  let hill = '';
  const small = Math.min(n - 1, 14), wall = ['#c9744f', '#5b8fb0', '#d3a24a', '#6d9c74', '#a56a86'];
  for (let i = 0; i < small && !whole; i++) {   // the friends' houses, nearest the middle first
    const x = 200 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 27, w = 19, y = 236 + Math.sin(x / 88 + 4) * 5 + Math.sin(x / 32.6 + 8) * 1.5 + 2, c = wall[i % 5];
    hill += part('up', rect(x - w / 2, y - w * .6, w, w * .6, c) + shape(`M${r1(x - w * .62)} ${r1(y - w * .58)}L${r1(x)} ${r1(y - w * 1.12)}L${r1(x + w * .62)} ${r1(y - w * .58)}Z`, '#ffffff') + win(x - w * .16, y - w * .44, w * .32, w * .26), 22 + i);
  }
  const x1 = 111, y1 = G - 118 * .58 - 118 * .3, x2 = 289, bulbs = [];
  let out = house(52, G, 118, mine) + house(230, G, 118, theirs, { roof: '#4d5a70', door: '#2f6a58' });
  for (let i = 1; i < 12; i++) { const t = i / 12, x = x1 + 59 + (x2 - x1 - 118) * t, y = y1 + 34 + Math.sin(Math.PI * t) * 17; bulbs.push([x, y, BULB[i % 5]]); }
  out += part('fade', line(`M${x1 + 59} ${r1(y1 + 34)}` + bulbs.map(b => `L${r1(b[0])} ${r1(b[1])}`).join('') + `L${x2 - 59} ${r1(y1 + 34)}`, '#3a4656', 1.1))
    + bulbs.map(([x, y, c]) => part('pop', `<g class="bulb">${rect(x - 1, y - .5, 2, 2.4, '#3a4656')}<path d="M${r1(x)} ${r1(y + 1.500)}q3.400 3.200 0 7.600q-3.400 -4.400 0 -7.600z" fill="${c}"/></g>`)).join('');
  return { hill: { high: 236, on: hill }, back: '', out: out + part('fade', cat(101, G - 118 * 1.17, 15)) + smoke(52 + 118 * .78, G - 118 * 1.15, 4) + smoke(230 + 118 * .78, G - 118 * 1.15, 4) + part('up', snowman(200, G + 8, 19)), step: 80 };
}

// ---------- 4. time: a clock with all 24 hours ----------
function clockTower(o) {
  const cx = 200, cy = 158, R = 56, stone = '#c3b096', top = Math.max(1, ...(o.hours || [1]));
  const R2 = rnd(5); let bricks = '';
  for (let i = 0; i < 20; i++) bricks += rect(168 + R2() * 48, 226 + R2() * 120, 7 + R2() * 5, 3.6, i % 3 ? dim(stone, .1) : pale(stone, .2), .8);
  let out = part('up', rect(146, G - 10, 108, 10, '#a08d75', 1) + rect(150, G - 14, 100, 5, '#b5a288', 1) + shape(`M158 ${G - 13}L166 214H234L242 ${G - 13}Z`, stone) + shape(`M216 214H234L242 ${G - 13}H220Z`, dim(stone)) + bricks)
    + part('pop', door(187, G - 13, 26, 46, '#6d4a33') + win(195, 284, 10, 20, '#a08d75', 5) + win(195, 246, 10, 20, '#a08d75', 5))
    + part('up', rect(154, 206, 92, 10, '#a08d75', 1) + snow(154, 206, 92, 4));
  if (o.now) out += part('up', shape(`M${cx - 50} ${cy - 40}L${cx} ${cy - 122}L${cx + 50} ${cy - 40}Z`, '#53637c') + shape(`M${cx + 14} ${cy - 40}L${cx} ${cy - 122}L${cx + 50} ${cy - 40}Z`, '#445269') + shape(`M${cx - 24} ${cy - 83}L${cx} ${cy - 124}L${cx + 24} ${cy - 83}q-7 8 -13 1q-7 10 -14 2q-9 6 -21 -3z`, '#ffffff'));
  out += part('pop', circ(cx, cy, R + 8, '#8a7359') + circ(cx, cy, R + 2.5, '#6f5b45') + circ(cx, cy, R, '#fdf7ea'));
  let marks = '';
  const n = o.now ? 12 : 24;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, big = i % (n / 4) === 0, [x, y] = deg(a, R - 3, cx, cy), [u, v] = deg(a, R - (big ? 9 : 6), cx, cy); marks += `M${r1(x)} ${r1(y)}L${r1(u)} ${r1(v)}`; }
  out += part('fade', line(marks, '#6f5b45', 1.6) + (o.now ? '' : o.names.map((t, i) => { const [x, y] = deg(i * Math.PI / 2 - Math.PI / 2, i % 2 ? 33 : 37, cx, cy); return text(x, y + 3.2, 9, '#4a3b2b', t, { w: 700 }); }).join('')));
  if (o.now) {
    const m = o.now.getMinutes(), h = o.now.getHours() % 12 + m / 60, hand = (a, l, w) => { const [x, y] = deg(a - Math.PI / 2, l, cx, cy); return line(`M${cx} ${cy}L${r1(x)} ${r1(y)}`, '#2f2a26', w); };
    return { back: '', out: out + `<g data-clock="1">${hand(h / 12 * Math.PI * 2, 29, 5)}${hand(m / 60 * Math.PI * 2, 43, 3.4)}</g>` + circ(cx, cy, 4, '#c0392b'), step: 60 };
  }
  // how much was written in each hour, around the dial
  o.hours.forEach((v, h) => {
    const len = 4 + 38 * v / top;
    out += `<g transform="rotate(${h * 15} ${cx} ${cy})">${part('up', rect(cx - 4.6, cy - R - 12 - len, 9.2, len, h === o.peak ? '#f0b232' : '#5b8cc0', 2.4), 12 + h)}</g>`;
  });
  const a = o.peak * 15;
  out += `<g class="hand" style="transform:rotate(${a}deg);transform-origin:${cx}px ${cy}px">${shape(`M${cx - 3.4} ${cy + 9}L${cx - 1.6} ${cy - 27}L${cx} ${cy - 33}L${cx + 1.6} ${cy - 27}L${cx + 3.4} ${cy + 9}Z`, '#2f2a26')}</g>` + circ(cx, cy, 4.6, '#c0392b');
  const bird = (x, y, c, k) => `<g class="${k}">${oval(x, y - 4.4, 5, 3.6, c)}${circ(x + 4, y - 8.6, 2.6, c)}${shape(`M${x + 6} ${y - 9}l3.400 .9l-3.400 1z`, '#ee8f35')}${shape(`M${x - 4} ${y - 5.500}l-5.500 .4l5 2z`, dim(c, .3))}${line(`M${x - 1} ${y - 1}v2.500M${x + 1.500} ${y - 1}v2.500`, '#ee8f35', .8)}</g>`;
  return { back: '', out: out + part('fade', bird(153, G - 15, '#6f7f96', 'hop') + bird(243, G - 15, '#8d6f5d', '')), step: 55 };
}

// ---------- 5. easter eggs: a henhouse with a nest for every egg ----------
const TIER = { e: '#fbeed5', m: '#7cc0ea', h: '#79c98a', v: '#ee8790', l: '#f3bd3e' };
const egg = (x, y, s, c, t) => `<path d="M${r1(x)} ${r1(y - s)}C${r1(x + s * .62)} ${r1(y - s)} ${r1(x + s * .86)} ${r1(y + s * .1)} ${r1(x + s * .72)} ${r1(y + s * .5)}C${r1(x + s * .55)} ${r1(y + s * .92)} ${r1(x - s * .55)} ${r1(y + s * .92)} ${r1(x - s * .72)} ${r1(y + s * .5)}C${r1(x - s * .86)} ${r1(y + s * .1)} ${r1(x - s * .62)} ${r1(y - s)} ${r1(x)} ${r1(y - s)}Z" fill="${C(c)}"/>`
  + (t === 'v' ? line(`M${r1(x - s * .7)} ${r1(y + s * .1)}l${r1(s * .35)} ${r1(-s * .3)}l${r1(s * .35)} ${r1(s * .3)}l${r1(s * .35)} ${r1(-s * .3)}l${r1(s * .35)} ${r1(s * .3)}`, '#ffffff', s * .16) : t === 'l' ? shape(`M${r1(x)} ${r1(y - s * .42)}l${r1(s * .13)} ${r1(s * .28)}l${r1(s * .3)} ${r1(s * .03)}l${r1(-s * .22)} ${r1(s * .2)}l${r1(s * .06)} ${r1(s * .3)}l${r1(-s * .27)} ${r1(-s * .15)}l${r1(-s * .27)} ${r1(s * .15)}l${r1(s * .06)} ${r1(-s * .3)}l${r1(-s * .22)} ${r1(-s * .2)}l${r1(s * .3)} ${r1(-s * .03)}z`, '#ffffff') : t === 'h' ? circ(x - s * .28, y + s * .22, s * .13, '#ffffff') + circ(x + s * .26, y - s * .12, s * .13, '#ffffff') + circ(x + s * .1, y + s * .46, s * .11, '#ffffff') : t === 'm' ? line(`M${r1(x - s * .66)} ${r1(y + s * .2)}h${r1(s * 1.32)}`, '#ffffff', s * .15) : `<ellipse cx="${r1(x - s * .24)}" cy="${r1(y - s * .38)}" rx="${r1(s * .13)}" ry="${r1(s * .2)}" fill="#fff" opacity=".8"/>`);
function hen(x, y, s, c = '#f7f1e6') {
  return line(`M${r1(x - s * .1)} ${r1(y - s * .3)}v${r1(s * .3)}h${r1(s * .12)}M${r1(x + s * .12)} ${r1(y - s * .3)}v${r1(s * .3)}h${r1(s * .12)}`, '#e39a35', s * .06) + shape(`M${r1(x - s * .72)} ${r1(y - s * .98)}q${r1(-s * .1)} ${r1(s * .8)} ${r1(s * .62)} ${r1(s * .78)}q${r1(s * .56)} 0 ${r1(s * .6)} ${r1(-s * .62)}q${r1(s * .02)} ${r1(-s * .5)} ${r1(-s * .16)} ${r1(-s * .52)}q${r1(-s * .24)} 0 ${r1(-s * .24)} ${r1(s * .36)}q${r1(-s * .36)} ${r1(s * .2)} ${r1(-s * .58)} ${r1(s * .06)}z`, c)
    + shape(`M${r1(x - s * .34)} ${r1(y - s * .62)}q${r1(s * .3)} ${r1(s * .42)} ${r1(s * .5)} ${r1(-s * .04)}z`, dim(c, .14)) + shape(`M${r1(x + s * .2)} ${r1(y - s * 1.3)}q0 ${r1(-s * .22)} ${r1(s * .1)} ${r1(-s * .08)}q${r1(s * .06)} ${r1(-s * .2)} ${r1(s * .12)} 0q${r1(s * .14)} ${r1(-s * .08)} ${r1(s * .06)} ${r1(s * .14)}z`, '#d6394b')
    + shape(`M${r1(x + s * .5)} ${r1(y - s * 1.16)}l${r1(s * .2)} ${r1(s * .08)}l${r1(-s * .2)} ${r1(s * .06)}z`, '#ee9a35') + circ(x + s * .37, y - s * 1.16, s * .045, '#24303e');
}
function henHouse(e, totals) {
  const all = Math.max(1, totals.reduce((a, t) => a + t[1], 0)), cols = Math.max(8, Math.ceil(Math.sqrt(all * 2.35))), rows = Math.ceil(all / cols), x0 = 44, w = 312, cw = (w - 16) / cols, rh = Math.min(20, 152 / rows), h = rows * rh + 34, y0 = G - h, red = '#b3473d';
  let boards = ''; for (let x = x0 + 13; x < x0 + w; x += 13) boards += `M${x} ${r1(y0)}v${r1(h)}`;
  let out = part('up', rect(x0 - 4, G - 5, w + 8, 6, '#aab6c4', 1) + rect(x0, y0, w, h - 4, red) + `<path d="${boards}" stroke="${C(dim(red, .22))}" stroke-width="1"/>`, 0)
    + part('up', shape(`M${x0} ${r1(y0 + .5)}L${x0 + 34} ${r1(y0 - 54)}L200 ${r1(y0 - 92)}L${x0 + w - 34} ${r1(y0 - 54)}L${x0 + w} ${r1(y0 + .5)}Z`, red) + `<path d="M${x0 + 34} ${r1(y0 - 54)}H${x0 + w - 34}" stroke="${C(dim(red, .22))}" stroke-width="1"/>`, 1)
    + part('pop', rect(172, y0 - 52, 56, 42, '#f4efe6', 1) + rect(176, y0 - 48, 48, 38, '#5a2c27') + line(`M176 ${r1(y0 - 48)}l48 38M224 ${r1(y0 - 48)}l-48 38`, '#f4efe6', 3), 3)
    + part('dn', shape(`M${x0 - 14} ${r1(y0 + 7)}L${x0 + 26} ${r1(y0 - 58)}L200 ${r1(y0 - 98)}L${x0 + w - 26} ${r1(y0 - 58)}L${x0 + w + 14} ${r1(y0 + 7)}l-10 5L${x0 + w - 33} ${r1(y0 - 49)}L200 ${r1(y0 - 87)}L${x0 + 33} ${r1(y0 - 49)}L${x0 - 4} ${r1(y0 + 12)}Z`, '#5a4a4a')
      + shape(`M${x0 - 14} ${r1(y0 + 4)}L${x0 + 25} ${r1(y0 - 61)}L200 ${r1(y0 - 102)}L${x0 + w - 25} ${r1(y0 - 61)}L${x0 + w + 14} ${r1(y0 + 4)}q-9 3 -13 -5L${x0 + w - 32} ${r1(y0 - 53)}L200 ${r1(y0 - 92)}L${x0 + 32} ${r1(y0 - 53)}L${x0 + 2} ${r1(y0 - 2)}q-6 9 -16 6z`, '#ffffff'), 2)
    + part('fade', rect(x0 + 4, y0 + 8, w - 8, rows * rh + 6, '#6b2c26', 3), 3);
  let i = 0, holes = '', eggs = '', k = 6;
  for (const [t, total] of totals) for (let j = 0; j < total; j++, i++) {
    const x = x0 + 8 + (i % cols + .5) * cw, y = y0 + 11 + (Math.floor(i / cols) + .5) * rh, s = Math.min(cw, rh) * .39, got = j < num((e.tiers || {})[t]);
    holes += rect(x - cw * .43, y - rh * .43, cw * .86, rh * .86, '#401a17', 2) + `<path d="M${r1(x - cw * .36)} ${r1(y + rh * .3)}q${r1(cw * .36)} ${r1(rh * .16)} ${r1(cw * .72)} 0" fill="none" stroke="${C('#d6b15e')}" stroke-width="${r1(rh * .13)}" stroke-linecap="round"/>`;
    if (got) eggs += part('pop', egg(x, y, s, TIER[t], t), k += .35);
  }
  out += part('fade', holes, 4) + eggs;
  return { back: '', out: out + part('up', `<g class="peck" style="transform-origin:26px ${G + 12}px">${hen(24, G + 12, 24)}</g>`, 5) + part('up', hen(378, G + 6, 19, '#c98a52'), 7) + part('up', shape(`M196 ${r1(y0 - 98)}v-13h8v13z`, '#7d8896') + `<g class="vane" style="transform-origin:200px ${r1(y0 - 114)}px">${line(`M182 ${r1(y0 - 114)}h36`, '#39465a', 2) + shape(`M218 ${r1(y0 - 118)}l9 4l-9 4z`, '#39465a')}</g>`, 6), step: 55 };
}

// ---------- 6. Slapfall: an island with a glove on it ----------
// a glove of Slapfall: a hand on a stick, held at 0,0
function glove(c, s = 1) {
  const f = (x, y, h) => rect(x, y, 8, h, c, 4) + rect(x + 5.4, y + 4, 2.6, h - 8, dim(c, .16), 1.300);
  return `<g transform="scale(${s})">${rect(-2.6, -40, 5.2, 52, '#8a5c37', 1.5)}${rect(.9, -40, 1.7, 52, '#6f4829', .8)}${f(-17, -88, 26)}${f(-8.3, -93, 30)}${f(.4, -91, 28)}${f(9.1, -85, 24)}${rect(-17, -70, 34.2, 32, c, 7)}${rect(9, -68, 8.2, 28, dim(c, .16), 5)}<g transform="rotate(-38 -15 -50)">${rect(-24, -66, 9, 24, c, 4.5)}</g>${rect(-11, -42, 22, 7, dim(c, .3), 2)}${line('M-10 -54q10 5 20 -1M-11 -61q9 -4 14 1', dim(c, .22), 1.4)}</g>`;
}
const GLOVE_LOOK = { default: '#f0c39a', twin: '#f3c93f', frostbite: '#9adcf2', phantom: '#b9c0cf', underkill: '#2b6bf0', spectator: '#c9cdd6', flex: '#f2b02c', overkill: '#e2202c' };
// a player: a head, a body, legs; the arms are drawn where they're needed
function player(x, y, s, c, o = {}) {
  const X = v => x + v * s, Y = v => y + v * s, skin = o.skin || '#f2c9a0';
  return rect(X(-11), Y(-22), 10 * s, 22 * s, '#33425e', s) + rect(X(1), Y(-22), 10 * s, 22 * s, '#2a3750', s) + rect(X(-12), Y(-47), 24 * s, 26 * s, c, 2 * s) + rect(X(5), Y(-47), 7 * s, 26 * s, dim(c), 2 * s)
    + rect(X(-9), Y(-65), 18 * s, 17 * s, skin, 4 * s) + circ(X(-3.4), Y(-58), 1.3 * s, '#24303e') + circ(X(3.4), Y(-58), 1.3 * s, '#24303e') + line(o.hit ? `M${r1(X(-2))} ${r1(Y(-52.500))}q${r1(2 * s)} ${r1(-2.4 * s)} ${r1(4 * s)} 0` : `M${r1(X(-3))} ${r1(Y(-54))}q${r1(3 * s)} ${r1(2.6 * s)} ${r1(6 * s)} 0`, '#24303e', 1.1 * s);
}
function slapIsland(o) {
  const c = GLOVE_LOOK[o.glove] || GLOVE_LOOK.default, y = 236;
  const rock = shape(`M44 ${y}Q52 ${y + 34} 92 ${y + 46}L118 ${y + 74}L150 ${y + 80}L176 ${y + 112}L204 ${y + 88}L236 ${y + 86}L262 ${y + 58}Q318 ${y + 48} 330 ${y}Z`, '#8a7a72') + shape(`M204 ${y}L204 ${y + 88}L236 ${y + 86}L262 ${y + 58}Q318 ${y + 48} 330 ${y}Z`, '#75665f')
    + line(`M92 ${y + 46}L122 ${y + 26}M150 ${y + 80}L158 ${y + 40}M236 ${y + 86}L226 ${y + 44}M262 ${y + 58}L282 ${y + 26}`, '#645650', 1.6);
  const top = shape(`M40 ${y}Q40 ${y - 15} 120 ${y - 17}T250 ${y - 18}Q334 ${y - 16} 334 ${y}Q330 ${y + 15} 268 ${y + 12}Q240 ${y + 22} 206 ${y + 13}Q170 ${y + 24} 134 ${y + 13}Q96 ${y + 22} 74 ${y + 11}Q44 ${y + 12} 40 ${y}Z`, '#6aa85f') + shape(`M46 ${y - 3}Q50 ${y - 15} 120 ${y - 17}T250 ${y - 18}Q326 ${y - 16} 328 ${y - 3}Q250 ${y + 7} 190 ${y + 3}T46 ${y - 3}Z`, '#f6fafd');
  const arm = `<g class="slap" style="transform-origin:166px ${y - 50}px">${line(`M166 ${y - 50}L186 ${y - 62}`, dim(o.me, .1), 9)}<g transform="translate(188 ${y - 63}) rotate(24)">${glove(c)}</g>${o.glove === 'twin' ? `<g transform="translate(136 ${y - 52}) rotate(-30)">${glove(c)}</g>` : ''}</g>`;
  const isle = part('up', rock, 0) + part('fade', top, 3) + part('pop', shape(`M70 ${y - 8}v-46q0 -20 20 -20t20 20v46z`, '#7a7f8e') + shape(`M76 ${y - 8}v-45q0 -15 14 -15t14 15v45z`, '#4cc3c9') + `<g class="tw">${line(`M80 ${y - 28}q10 -12 20 0M82 ${y - 42}q8 -9 16 0`, '#ffffff', 1.6)}</g>` + snow(69, y - 73, 42, 3), 5) + part('up', player(150, y - 4, 1, o.me), 8) + part('pop', arm, 11);
  return { back: '', out: (whole ? '' : part('fade', oval(196, G + 14, 104, 8, '#cbdae6'), 2)) + `<g class="bob">${isle}</g>` + (whole ? '' : `<g class="fly">${`<g class="roll" style="transform-origin:300px 170px">${player(300, 200, .62, '#4aa06d', { hit: 1, skin: '#d9a273' })}${line('M292 172l-11 -9M308 172l11 -9', '#4aa06d', 5)}</g>`}</g>`), step: 110 };
}

// ---------- 7. Overcontrol RNG: a tent, with the best roll's odds over the door ----------
function tent(o) {
  const c = okColor(o.color, '#f0b232'), n = 10;
  let rays = '';
  for (let i = 0; i < 14; i++) { const [a, b] = deg(i / 14 * Math.PI * 2, 205, 200, 190), [u, v] = deg((i + .5) / 14 * Math.PI * 2, 205, 200, 190); rays += `M200 190L${r1(a)} ${r1(b)}L${r1(u)} ${r1(v)}Z`; }
  let out = part('up', rect(72, G - 5, 256, 6, '#aab6c4', 1), 0), roof = '', hem = '';
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, col = i % 2 ? '#f8f3ea' : '#c8433c', X = (t, y) => (y > 300 ? 80 + 240 * t : 90 + 220 * t);
    out += part('up', shape(`M${r1(X(a, 400))} ${G - 4}L${r1(X(a, 0))} 262H${r1(X(b, 0) + .4)}L${r1(X(b, 400) + .4)} ${G - 4}Z`, i > 6 ? dim(col, .13) : col), 1 + i * .5);
    roof += part('dn', shape(`M${r1(66 + 268 * a)} 266Q${r1(200 + (66 + 268 * a - 200) * .42)} 226 200 146Q${r1(200 + (66 + 268 * b - 200) * .42)} 226 ${r1(66 + 268 * b + .4)} 266Z`, i > 6 ? dim(col, .13) : col), 8 + i * .5);
    hem += shape(`M${r1(66 + 268 * a)} 264h${r1(268 / n + .3)}v7q${r1(-134 / n)} 14 ${r1(-268 / n)} 0z`, i % 2 ? '#c8433c' : '#f8f3ea');
  }
  out += part('pop', shape(`M200 284L166 ${G - 4}H234Z`, '#33231f') + (lit ? lights(`<path d="M200 296L178 ${G - 4}H222Z" fill="${LAMP}"/>`) : '') + shape(`M200 280Q186 330 156 ${G - 4}H176Q196 326 200 284Q204 326 224 ${G - 4}H244Q214 330 200 280Z`, '#a83430') + circ(178, 322, 3, '#f3d27a') + circ(222, 322, 3, '#f3d27a'), 7)
    + roof + part('fade', hem + shape('M147 224Q176 200 200 143Q224 200 253 224Q240 234 230 222Q216 238 202 224Q186 240 174 224Q160 236 147 224Z', '#ffffff'), 14)
    + part('up', rect(198.6, 104, 2.8, 44, '#7d8896'), 15) + part('fade', `<g class="flag">${shape('M201 105q12 -5 24 0t22 0l-8 8l8 8q-10 5 -22 0t-24 0z', c)}</g>`, 16)
    + (o.sign ? part('pop', rect(200 - o.sign.length * 4.4 - 12, 236, o.sign.length * 8.8 + 24, 26, '#5b3a2a', 5) + rect(200 - o.sign.length * 4.4 - 9, 239, o.sign.length * 8.8 + 18, 20, '#fdf6e6', 3) + text(200, 253.6, 13.5, '#3a2a20', o.sign), 17) : '');
  // a die on the snow in front
  out += part('dn', `<g transform="rotate(-9 322 ${G + 2})">${rect(306, G - 18, 28, 28, '#ffffff', 6) + rect(327, G - 14, 7, 20, '#d5e0ea', 3) + [[314, -10], [326, -10], [320, -4], [314, 2], [326, 2]].map(q => circ(q[0], G + q[1], 2.2, '#c8433c')).join('')}</g>`, 19);
  return { sky: `<g class="spin" style="transform-origin:200px 190px" opacity=".34"><path d="${rays}" fill="${c}"/></g>`, back: '', out: out + part('up', lamppost(48, G + 6, 86), 6), step: 80 };
}

// ---------- 8. games: an arcade machine ----------
function arcade(o) {
  const x = o.chess ? 122 : 140, w = 124, top = 92, c = '#3d6fc4', d = dim(c, .25), sx = x + 14, sy = top + 58, sw = w - 28, sh = 78;
  let out = part('up', rect(x - 4, G - 8, w + 22, 9, '#39465a', 2), 0) + part('up', shape(`M${x + w} ${top + 4}L${x + w + 18} ${top + 16}V${G - 8}H${x + w}Z`, d) + rect(x, top + 164, w, G - 8 - top - 164, c) + rect(x + 10, top + 176, w - 20, G - 28 - top - 164, dim(c, .1), 3), 1)
    + part('up', rect(x, top + 40, w, 126, c) + rect(sx - 6, sy - 7, sw + 12, sh + 14, '#1c2636', 5) + rect(sx, sy, sw, sh, '#0d1520', 3), 2)
    + part('up', rect(x - 3, top, w + 6, 42, '#e8b53c', 4) + rect(x + 3, top + 6, w - 6, 30, '#24303e', 3) + text(x + w / 2, top + 28, 19, '#ffe39a', 'GAMES', { raw: 1 }) + snow(x - 4, top, w + 8, 5), 3);
  // the machine's own game: a snake on its way to an apple
  const cell = 6, g = (a, b) => [sx + 5 + a * cell, sy + 7 + b * cell], way = [[1, 9], [6, 9], [6, 4], [2, 4], [2, 1], [13, 1], [13, 6], [9, 6], [9, 9], [13, 9]].map(q => g(q[0], q[1])), [ax, ay] = g(13, 9);
  out += part('fade', `<path class="snake" d="M${way.map(q => `${r1(q[0])} ${r1(q[1])}`).join('L')}" pathLength="100" fill="none" stroke="#67d17a" stroke-width="5" stroke-linejoin="round" stroke-dasharray="26 100" stroke-dashoffset="-58"/><circle class="apple" cx="${r1(ax)}" cy="${r1(ay)}" r="3" fill="#ff5d6c"/>`, 5);
  const py = top + 152;
  out += part('pop', shape(`M${x - 5} ${py + 14}L${x + 6} ${py - 2}H${x + w - 6}L${x + w + 5} ${py + 14}V${py + 22}H${x - 5}Z`, '#2c3a52') + shape(`M${x - 5} ${py + 14}L${x + 6} ${py - 2}H${x + w - 6}L${x + w + 5} ${py + 14}Z`, '#3a4b69') + rect(x + 27, py - 13, 3.4, 18, '#aab6c4', 1) + circ(x + 28.700, py - 15, 6, '#d6394b') + oval(x + 28.700, py + 5, 8, 2.6, '#24303e')
    + oval(x + 72, py + 3, 6, 3.4, '#f0b232') + oval(x + 88, py + 7, 6, 3.4, '#67d17a') + oval(x + 102, py + 2, 6, 3.4, '#ff5d6c'), 6)
    + part('pop', rect(x + w / 2 - 17, G - 66, 34, 40, '#24303e', 3) + rect(x + w / 2 - 13, G - 62, 12, 18, '#39465a', 1.5) + rect(x + w / 2 + 1, G - 62, 12, 18, '#39465a', 1.500) + rect(x + w / 2 - 8.6, G - 57, 3.2, 8, '#ff9f5c', 1) + rect(x + w / 2 + 5.4, G - 57, 3.2, 8, '#ff9f5c', 1), 7);
  if (o.chess) {   // a knight on a stone
    const k = 300, b = G - 22;
    out += part('up', rect(k - 34, G - 12, 68, 13, '#8e9aab', 2) + rect(k - 28, G - 22, 56, 11, '#a3aebd', 2), 8)
      + part('dn', shape(`M${k - 22} ${b}q-2 -10 6 -12q4 -14 -2 -20q14 -10 14 -26q-8 6 -12 4q-6 6 -12 4q-6 -4 -2 -12q8 -10 14 -22l2 -10l8 7q26 6 28 40q2 22 -6 35q8 4 6 12z`, '#fbf7ee') + shape(`M${k + 6} ${b - 80}q18 14 14 46q-2 14 -8 22q8 4 6 12h4q2 -8 -6 -12q8 -13 6 -35q-2 -28 -16 -33z`, dim('#fbf7ee', .14)) + circ(k - 8, b - 66, 2.3, '#24303e') + line(`M${k + 8} ${b - 78}q10 14 8 34`, dim('#fbf7ee', .3), 2) + rect(k - 25, b - 4, 50, 5, '#e6dcc8', 2), 9);
  }
  return { back: '', out: out + part('up', pine(o.chess ? 72 : 88, G + 4, 84), 4) + part('up', pine(o.chess ? 372 : 322, G + 6, 60), 6), step: 170 };
}

// ---------- 9. the Shop ----------
function shopFront(o) {
  const x = 62, w = 276, h = 168, y = G - h, wall = '#4f8f86', n = 12, sw = (w + 20) / n;
  let boards = ''; for (let i = 1; i < 9; i++) boards += `M${x} ${r1(y + h * i / 9)}h${w}`;
  let out = part('up', rect(x - 5, G - 6, w + 10, 7, '#aab6c4', 1) + rect(x, y, w, h - 5, wall) + rect(x + w * .82, y, w * .18, h - 5, dim(wall, .13)) + `<path d="${boards}" stroke="${C(dim(wall, .2))}" stroke-width=".9" opacity=".7"/>`, 0)
    + part('up', rect(x - 6, y - 8, w + 12, 10, '#f4efe6', 1) + snow(x - 6, y - 8, w + 12, 5), 1)
    + part('dn', line('M160 152v18M240 152v18', '#5b6675', 3) + rect(122, y - 52, 156, 38, '#f4efe6', 5) + rect(126, y - 48, 148, 30, '#b33a44', 4) + text(200, y - 26, 21, lit ? '#ffe9b8' : '#fff6e6', 'SHOP', { raw: lit }) + snow(121, y - 52, 158, 4), 3)
    + part('pop', rect(x + 12, y + 50, 164, 92, '#f4efe6', 2) + rect(x + 17, y + 55, 154, 82, '#1f3347') + (lit ? lights(`<rect x="${x + 17}" y="${y + 55}" width="154" height="82" fill="${LAMP}"/>`) : '') + rect(x + 17, y + 92, 154, 4, '#8a6b4d') + rect(x + 17, y + 133, 154, 4, '#8a6b4d') + rect(x + 8, y + 141, 172, 7, '#e3dccd', 1) + snow(x + 8, y + 141, 172, 2.4), 2);
  // what's in the window: small things on the upper shelf, a gift for each one you gave below
  const things = [(a, b) => rect(a - 7, b - 15, 14, 15, '#e3863c', 2) + rect(a - 7, b - 9, 14, 3, '#fff3dc'), (a, b) => circ(a, b - 8, 8, '#5b8fd6') + circ(a - 2.500, b - 10.500, 2.2, '#cfe2fb'), (a, b) => shape(`M${a} ${b - 17}l3 6.500l7 .7l-5.300 4.700l1.600 7l-6.300 -3.700l-6.300 3.700l1.600 -7l-5.300 -4.700l7 -.7z`, '#f3bd3e'), (a, b) => shape(`M${a - 8} ${b}l2 -13h12l2 13z`, '#c2587f') + line(`M${a - 4} ${b - 12}q4 -8 8 0`, '#8f3c5a', 1.6), (a, b) => rect(a - 2, b - 5, 4, 5, '#8a6b4d') + oval(a, b - 11, 8, 7, '#59a07a'), (a, b) => rect(a - 9, b - 12, 18, 12, '#39465a', 2) + rect(a - 6.500, b - 9.500, 13, 7, '#7fd4e6', 1)];
  for (let i = 0; i < Math.min(6, Math.max(o.items ? 1 : 0, Math.ceil(o.items / 8))); i++) out += part('pop', things[i](x + 33 + i * 24.500, y + 92), 6 + i);
  const cols = [['#c62f45', '#f6cf6b'], ['#2f8f6b', '#f3f7ff'], ['#3d6fd6', '#f6cf6b'], ['#e08a2f', '#fff3dc'], ['#7a4fb5', '#ffd9e0'], ['#2c8ea6', '#fff3dc']];
  for (let i = 0; i < Math.min(6, o.gifts); i++) { const a = x + 33 + i * 24.5, b = y + 133, s = 9 + (i * 5) % 3; out += part('dn', rect(a - s, b - s * 1.5, s * 2, s * 1.5, cols[i][0], 1) + rect(a - 2, b - s * 1.5, 4, s * 1.5, cols[i][1]) + rect(a - s - 1, b - s * 1.5 - 2, s * 2 + 2, 4, cols[i][0], 1) + line(`M${r1(a)} ${r1(b - s * 1.5 - 2)}q-7 -7 -6 -1q1 2 6 1q7 -7 6 -1q-1 2 -6 1`, cols[i][1], 1.6), 12 + i); }
  out += part('pop', door(x + 200, G - 5, 48, 104, '#7a4a35', 0) + win(x + 209, G - 92, 30, 44, '#7a4a35', 3) + circ(x + 240, G - 46, 2.6, '#f3d27a') + `<g class="sway" style="transform-origin:${x + 224}px ${G - 82}px">${line(`M${x + 224} ${G - 82}l-9 9M${x + 224} ${G - 82}l9 9`, '#5b6675', 1)}${rect(x + 209, G - 73, 30, 13, '#fdf6e6', 2)}${text(x + 224, G - 63.4, 9, '#b33a44', 'OPEN')}</g>`, 4);
  let awn = '';
  for (let i = 0; i < n; i++) { const a = x - 10 + i * sw, col = i % 2 ? '#f8f3ea' : '#d2503f'; awn += part('dn', shape(`M${r1(x + 2 + i * (w - 4) / n)} ${y + 10}h${r1((w - 4) / n + .3)}L${r1(a + sw + .3)} ${y + 40}v5q${r1(-sw / 2)} 11 ${r1(-sw)} 0v-5z`, i > 9 ? dim(col, .12) : col), 5 + i * .6); }
  return { back: '', out: out + awn + part('fade', snow(x, y + 11, w, 4), 14) + part('up', lamppost(30, G + 8, 104), 6) + part('up', pine(372, G + 8, 74), 8), step: 105 };
}

// ---------- 10. the whole town at midnight ----------
function duck(x, y, s) {   // (with a party hat)
  return line(`M${r1(x - s * .1)} ${r1(y - s * .22)}v${r1(s * .2)}h${r1(s * .16)}M${r1(x + s * .2)} ${r1(y - s * .22)}v${r1(s * .2)}h${r1(s * .16)}`, '#ee8f35', s * .08) + shape(`M${r1(x - s * .78)} ${r1(y - s * .74)}q${r1(s * .02)} ${r1(s * .6)} ${r1(s * .8)} ${r1(s * .56)}q${r1(s * .52)} ${r1(-s * .04)} ${r1(s * .52)} ${r1(-s * .52)}q${r1(-s * .4)} ${r1(-s * .2)} ${r1(-s * .74)} ${r1(-s * .02)}q${r1(-s * .4)} ${r1(s * .16)} ${r1(-s * .58)} ${r1(-s * .02)}z`, '#ffffff') + shape(`M${r1(x - s * .32)} ${r1(y - s * .58)}q${r1(s * .34)} ${r1(s * .34)} ${r1(s * .6)} ${r1(-s * .06)}z`, '#d3deea')
    + circ(x + s * .4, y - s * .98, s * .27, '#ffffff') + shape(`M${r1(x + s * .6)} ${r1(y - s * 1.04)}q${r1(s * .3)} 0 ${r1(s * .34)} ${r1(s * .12)}q${r1(-s * .2)} ${r1(s * .08)} ${r1(-s * .36)} ${r1(s * .02)}z`, '#f3a13a') + circ(x + s * .47, y - s * 1.04, s * .045, '#1b2434') + shape(`M${r1(x + s * .18)} ${r1(y - s * 1.18)}L${r1(x + s * .34)} ${r1(y - s * 1.72)}L${r1(x + s * .56)} ${r1(y - s * 1.24)}Z`, '#e2525f') + circ(x + s * .34, y - s * 1.74, s * .07, '#ffd166');
}
const BURST = [[62, 64, 32, '#ff7a86'], [318, 56, 38, '#ffd166'], [196, 44, 29, '#6fd3ff'], [122, 38, 22, '#7ee787'], [264, 92, 24, '#ffb27a']];
const burst = (x, y, r, c, i) => `<g class="burst" style="--k:${i};transform-origin:${x}px ${y}px">${Array.from({ length: 14 }, (_, k) => { const a = k / 14 * Math.PI * 2, [u, v] = deg(a, r, x, y), [p, q] = deg(a, r * .5, x, y); return `<circle cx="${r1(u)}" cy="${r1(v)}" r="1.9" fill="${c}"/><circle cx="${r1(p)}" cy="${r1(q)}" r="1.2" fill="${c}" opacity=".75"/>`; }).join('')}</g>`;
let townYear = 2026;   // the number on the town's year house
function town(P) {
  const was = whole, up = (x, y, s, one, i) => { whole = true; const q = one(); whole = false; return `<g class="up" style="--i:${i}">${place(x, y, s, q.out)}</g>`; };
  const hill = (y, a, s, c) => shape(ridge(y, a, 170, s), c), has = k => P.some(p => p.k === k), of = k => P.find(p => p.k === k).draw;
  turn = 14;
  const spot = (k, x, y, s, i) => (has(k) ? up(x, y, s, of(k), i) : part('up', pine(x - 12, y + 2, 300 * s * .62) + pine(x + 16, y + 4, 300 * s * .48), i));
  let R = rnd(41), far = '';
  for (let x = X0; x < X1; x += 34 + R() * 60) if (x < 6 || x > 330) far += pine(x, 196 + Math.sin(x / 170 + 1) * 6 + 4, 24 + R() * 22);
  let out = `<g class="bursts">${BURST.map((b, i) => burst(...b, i)).join('')}</g>` + hill(196, 6, 1, '#bcd2e4') + far + spot('messages', 63, 206, .39, 3) + spot('time', 149, 202, .42, 4) + up(243, 204, .42, () => yearHouse(townYear), 5);
  if (has('slap')) out += up(354, 196, .34, of('slap'), 10);
  out += hill(276, 4, 2.4, '#d3e2ee') + spot('eggs', 74, 286, .31, 6) + spot('games', 172, 286, .34, 7) + spot('rng', 254, 286, .34, 8);
  R = rnd(9); let near = '';
  for (let x = X0; x < X1; x += 70 + R() * 120) if (x < -4 || x > 404) near += pine(x, 352 + R() * 8, 46 + R() * 40);
  out += hill(350, 3, 4, '#e8f1f7') + near + spot('friends', 104, 364, .47, 9) + spot('shop', 312, 364, .44, 11) + part('up', lamppost(203, 372, 52), 12) + part('up', pine(226, 372, 40), 12) + part('up', lamppost(12, 376, 50), 12) + part('up', lamppost(392, 376, 50), 13);
  whole = was;
  return { back: '', out: out + shape(`M${X0} 374H${X1}V392H${X0}Z`, '#b9cad8') + `<g class="walk"><g class="waddle" style="transform-origin:200px 388px">${duck(200, 388, 13)}</g></g>`, step: 42, flat: true };
}

// ============================================================
// THE DAY: the sky's color, the sun and the moon (0 = morning, 1 = midnight)
// ============================================================
const SKY = [[0, '#f8d6b4'], [.13, '#d3e9f5'], [.26, '#aad6f2'], [.42, '#8ac6ec'], [.55, '#a3cee2'], [.67, '#f4bb8d'], [.78, '#e7947c'], [.87, '#2e3f72'], [1, '#0d1738']];
const skyAt = t => { const i = Math.max(1, SKY.findIndex(s => s[0] >= t)), [a, ca] = SKY[i - 1], [b, cb] = SKY[i]; return mix(ca, rgb(cb), clamp((t - a) / (b - a))); };
const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const duskAt = t => clamp((t - .56) / .44) * .56;
function drawAt(t, one, seed) {
  dusk = duskAt(t); lit = t > .62; turn = 0; whole = false;
  const q = one();
  return `<svg class="rc-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden="true" focusable="false" style="--step:${q.step}ms">${q.sky || ''}${q.flat ? '' : land(seed, q.hill)}${q.back}${q.out}</svg>`;
}
const STARS = (() => { const R = rnd(12); return `<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">${Array.from({ length: 130 }, (_, i) => `<circle${i % 6 ? '' : ' class="tw"'} cx="${r1(R() * 1000)}" cy="${r1(R() ** 1.4 * 520)}" r="${r1(.6 + R() * 1.2)}" fill="#fff" opacity="${r1(.35 + R() * .6)}"/>`).join('')}</svg>`; })();

// ============================================================
// THE CARDS: what's on them. big: the number, unit: what it counts, rows: [label, value]
// ============================================================
const monthName = (m, l = 'long') => new Date(2026, m, 1).toLocaleDateString(undefined, { month: l });
const dayName = d => { const p = String(d).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }); };
const hourName = h => new Date(2026, 0, 1, h).toLocaleTimeString([], clockOpts({ hour: 'numeric' }));
const shortNum = n => (n < 10000 ? say(n) : n < 1e6 ? `${r1(n / 1e3)}k` : n < 1e9 ? `${r1(n / 1e6)}m` : n < 1e12 ? `${r1(n / 1e9)}b` : `${r1(n / 1e12)}t`);
async function cardsOf(d) {
  const me = typeof myProfile !== 'undefined' && myProfile ? myProfile : {}, mine = okColor(me.avatarColor, '#5b8fd6'), t = d.talk, out = [];
  const add = (k, draw, big, unit, rows, short) => out.push({ k, draw, big, unit, rows: rows.filter(r => r && r[1]), short });
  add('year', () => yearHouse(d.year), 0, '', [['On Frixion since', d.since ? new Date(d.since).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : ''], [`Days in ${d.year}`, d.days ? say(d.days) : '']]);
  if (d.messages) {
    const m = t && t.total ? t.months.map(num) : [], first = m.findIndex(v => v), last = m.length ? new Date(Math.min(d.now, Date.UTC(d.year, 11, 31, 12))).getMonth() : -1, best = m.indexOf(Math.max(0, ...m));
    const floors = first >= 0 ? m.slice(first, Math.max(last, first) + 1).map((n, i) => ({ n, name: monthName(first + i, 'short') })) : Array.from({ length: 5 }, () => ({ n: 0, name: '' }));
    add('messages', () => chatTower(floors, mine), d.messages, d.messages === 1 ? 'message' : 'messages', [['Per day', d.days > 1 && d.messages >= d.days ? say(Math.round(d.messages / d.days)) : ''], ['Busiest month', first >= 0 && floors.length > 1 ? monthName(best) : ''], ['Reactions given', d.reactions ? say(d.reactions) : '']], 'messages');
  }
  if (d.friends) {
    const f = t && t.dm, p = f && typeof profileCache !== 'undefined' && profileCache[f.name];
    const other = okColor(p && p.avatarColor, '#4c8fb5');
    add('friends', () => friendHouses(d.friends, mine, other === mine ? '#d0774e' : other), d.friends, d.friends === 1 ? 'friend' : 'friends', [['Most messages to', f && f.n ? displayNameOf(p) || f.name : ''], ['Messages to them', f && f.n ? say(f.n) : ''], ['Most active server', t && t.server ? t.server.name : '']], 'friends');
  }
  if (t && t.total >= 24) {
    const h = t.hours.map(num), peak = h.indexOf(Math.max(...h)), night = h.slice(0, 5).reduce((a, b) => a + b, 0);
    add('time', () => clockTower({ hours: h, peak, names: [0, 6, 12, 18].map(hourName) }), 0, 'Your most active hour', [['Messages in that hour', say(h[peak])], ['Busiest day', t.day && t.day.d ? dayName(t.day.d) : ''], ['Messages that day', t.day ? say(t.day.n) : ''], [`From ${hourName(0)} to ${hourName(5)}`, night ? `${Math.max(1, Math.round(night / t.total * 100))}%` : '']]);
    out[out.length - 1].title = hourName(peak);
  }
  if (d.eggs && d.eggs.total) {
    const list = typeof EGGS !== 'undefined' ? EGGS : [], totals = ['e', 'm', 'h', 'v', 'l'].map(k => [k, list.filter(e => e.t === k).length || num(d.eggs.tiers[k])]).filter(x => x[1]), top = d.eggs.n && list.find(e => e.id === d.eggs.top);
    add('eggs', () => henHouse(d.eggs, totals), d.eggs.n, `of ${say(d.eggs.total)} easter eggs`, [...totals.map(([k, n]) => [EGG_TIERS[k].name, `${say(num(d.eggs.tiers[k]))} of ${say(n)}`, k]), ['Hardest one found', top ? top.name : '']], 'easter eggs');
  }
  if (d.slap && d.slap.total) {
    const g = await import('./games/slapfall/rules.js').then(m => ({ all: m.GLOVES.length, name: (m.GLOVE[d.slap.glove] || {}).name })).catch(() => ({}));
    add('slap', () => slapIsland({ glove: d.slap.glove, me: mine }), d.slap.total, d.slap.total === 1 ? 'slap in Slapfall' : 'slaps in Slapfall', [['Glove', g.name || ''], ['Gloves unlocked', d.slap.gloves ? `${say(d.slap.gloves)}${g.all ? ` of ${g.all}` : ''}` : '']], 'slaps');
  }
  if (d.rng && d.rng.rolls) {
    const a = await import('./games/ocrng/data.js').then(m => ({ ...m.auraKey(d.rng.best), all: m.AURAS.length })).catch(() => null), color = a && a.aura && /^#[0-9a-f]{6}$/i.test(a.aura.color) ? a.aura.color : '#f0b232', odds = a ? `1 in ${shortNum(Math.round(a.rarity))}` : '';
    add('rng', () => tent({ color, sign: odds }), d.rng.rolls, d.rng.rolls === 1 ? 'roll in Overcontrol RNG' : 'rolls in Overcontrol RNG', [['Best aura', a ? a.name : ''], ['Chance', odds], ['Auras found', d.rng.found ? `${say(d.rng.found)}${a ? ` of ${a.all}` : ''}` : '']], 'rolls');
  }
  if (d.minutes >= 60 || d.chess) {
    const h = Math.floor(d.minutes / 60), c = d.chess;
    add('games', () => arcade({ chess: !!c }), h || (c ? c.games : 0), h ? `${h === 1 ? 'hour' : 'hours'} in games${d.year === 2026 ? ' since December 14' : ''}` : c.games === 1 ? 'chess game' : 'chess games', [['Chess games', h && c ? say(c.games) : ''], ['Chess wins', c ? say(c.wins) : ''], ['Chess rating', c ? say(c.elo) : '']], h ? 'hours in games' : 'chess games');
  }
  if (d.items) add('shop', () => shopFront({ items: d.items, gifts: d.gifts }), d.items, d.items === 1 ? 'item from the Shop' : 'items from the Shop', [['Gifts given', d.gifts ? say(d.gifts) : ''], ['December Seasonal Pass', d.pass ? `Level ${say(d.pass)}` : '']], 'items');
  townYear = d.year;
  const parts = [...out, { k: 'time', draw: () => clockTower({ now: new Date() }) }].filter((p, i, a) => p.k !== 'time' || i === a.length - 1);   // (the town's clock shows the time it is)
  out.push({ k: 'town', draw: () => town(parts), title: `${displayNameOf(me)}'s town`, big: 0, unit: '', rows: [], grid: out.filter(c => c.short).map(c => [c.k === 'eggs' ? say(d.eggs.n) : shortNum(c.big), c.big === 1 ? c.short.replace(/s$/, '').replace(/^hours/, 'hour') : c.short]) });
  out[0].title = 'Your year on Frixion';
  return out;
}

// ============================================================
// THE WINDOW
// ============================================================
const X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let W = null;   // { box, cards, at, still, ... } while it's open
const still = () => typeof fxStill === 'function' && fxStill();

export async function open(year) {
  close();
  const root = el('div', 'rc'), box = el('div', 'rc-box');
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', `Your ${year}`);
  root.appendChild(box); document.body.appendChild(root);
  const w = W = { root, box, year, cards: [], at: -1, back: document.activeElement, gone: false };
  root.addEventListener('pointerdown', e => { if (e.target === root) close(); });
  document.addEventListener('keydown', keys, true);
  await load(w);
}
async function load(w) {
  w.box.innerHTML = `<button type="button" class="rc-x" aria-label="Close">${X}</button><div class="rc-wait"><span class="hol-spin" aria-hidden="true"></span>Loading your ${w.year}...</div>`;
  w.box.querySelector('.rc-x').onclick = close;
  let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  try { start(w, await orbsCall('recap', { tz: zone, year: w.year })); } catch (e) {
    if (w.gone) return;
    if (e && e.status === 404) { close(); toast(e.message, 'error'); return; }   // (they weren't here that year, or it isn't out)
    console.warn('Yearly Overviews:', e);
    w.box.querySelector('.rc-wait').innerHTML = `<b>Your ${w.year} didn't load</b><span>${esc((e && e.message) || 'Check your connection, then try again.')}</span><button type="button" class="rc-btn">Try Again</button>`;
    w.box.querySelector('.rc-wait .rc-btn').onclick = () => load(w);
  }
}
export async function start(w, d) {
  w = w || W;
  const cards = await cardsOf(d);
  if (w.gone) return;
  w.cards = cards; w.d = d; w.at = -1; w.still = still();
  w.box.innerHTML = `<div class="rc-sky"><div class="rc-stars">${STARS}</div></div><div class="rc-art"><div class="rc-sun"></div><div class="rc-moon"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#f4f1e2"/><g fill="#dcd8c4"><circle cx="20" cy="22" r="5"/><circle cx="38" cy="34" r="7"/><circle cx="36" cy="16" r="3.500"/><circle cx="22" cy="42" r="4"/></g></svg></div></div><div class="rc-snow" aria-hidden="true"></div>
    <div class="rc-text"></div>
    <div class="rc-top"><div class="rc-segs">${cards.map((c, i) => `<button type="button" class="rc-seg" data-i="${i}" aria-label="Card ${i + 1} of ${cards.length}"><i></i></button>`).join('')}</div><button type="button" class="rc-x" aria-label="Close">${X}</button></div>
    <div class="rc-foot"><button type="button" class="rc-btn is-quiet" data-go="-1">Back</button><button type="button" class="rc-btn" data-go="1">Next</button></div>`;
  w.box.classList.toggle('is-still', w.still);
  const q = s => w.box.querySelector(s);
  Object.assign(w, { sky: q('.rc-sky'), art: q('.rc-art'), text: q('.rc-text'), foot: q('.rc-foot'), sun: q('.rc-sun'), moon: q('.rc-moon') });
  q('.rc-x').onclick = close;
  w.box.querySelectorAll('.rc-seg').forEach(b => { b.onclick = () => go(Number(b.dataset.i)); });
  w.foot.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(w.at + Number(b.dataset.go)); else if (b.dataset.act === 'again') go(0); else if (b.dataset.act === 'save') save(w); };
  // a click on the card itself: the left third goes back, the rest goes on. A swipe does too.
  let from = null;
  w.box.onpointerdown = e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; };
  w.box.onpointercancel = () => { from = null; };
  w.box.onpointerup = e => {
    if (!from || e.button > 0) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1], r = w.box.getBoundingClientRect(); from = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(w.at + (dx < 0 ? 1 : -1));
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && !String(getSelection())) go(w.at + (e.clientX < r.left + r.width * .3 ? -1 : 1));
  };
  go(0);
}
function keys(e) {
  const w = W; if (!w) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
  if (e.key === 'Tab') {   // (stays inside the window)
    const b = [...w.box.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled); if (!b.length) return;
    const i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); return;
  }
  if (!w.cards.length || e.ctrlKey || e.metaKey || e.altKey) return;
  const d = e.key === 'ArrowRight' || (e.key === ' ' && e.target.tagName !== 'BUTTON') ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  e.stopPropagation();
  if (d) { e.preventDefault(); go(w.at + d); }
}
function close() {
  const w = W; if (!w) return;
  W = null; w.gone = true; clearInterval(w.clock); cancelAnimationFrame(w.raf);
  document.removeEventListener('keydown', keys, true);
  w.root.remove();
  if (w.back && w.back.isConnected && w.back.focus) w.back.focus({ preventScroll: true });
}
function rowsHTML(c) {
  return `${c.rows.map(([l, v, tier], i) => `<div class="rc-row" style="--i:${i}"><span>${tier ? `<svg viewBox="-12 -13 24 25" width="20" height="21" aria-hidden="true"><rect x="-12" y="-13" width="24" height="25" rx="4" fill="#401a17"/>${(dusk = 0, egg(0, -.5, 9, TIER[tier], tier))}</svg>` : ''}${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}`;
}
function go(i) {
  const w = W; if (!w || i < 0 || i >= w.cards.length || i === w.at) return;
  const c = w.cards[i], n = w.cards.length, t = n > 1 ? i / (n - 1) : 0, dir = i > w.at ? 1 : -1, first = w.at < 0, last = i === n - 1;
  const sky = skyAt(t), light = lum(sky) < .19;
  w.at = i;
  w.box.style.setProperty('--sky', sky); w.box.classList.toggle('is-night', light); w.box.classList.toggle('is-town', c.k === 'town'); w.box.dataset.card = c.k;
  // the sun goes over the building from left to right, then the moon comes up
  const s = clamp(t / .8), m = clamp((t - .78) / .22);
  w.sun.style.transform = `translate(${r1(5 + s * 90)}%, ${r1(66 - Math.sin(Math.PI * clamp(.06 + s * .97)) * 60 + (t > .82 ? 40 : 0))}%)`;
  w.moon.style.transform = `translate(${r1(4 + m * 74)}%, ${r1(t > .78 ? 40 - m * 36 : 92)}%)`;
  // walk along the street: the old card leaves on one side, the new one comes from the other
  const old = w.svg, hold = el('div', 'rc-scene' + (w.still ? '' : ' is-live'), drawAt(t, c.draw, i + 3));
  hold.style.setProperty('--wait', first || w.still ? '150ms' : '480ms');
  w.svg = hold; w.art.appendChild(hold);
  if (old) {
    if (w.still || !hold.animate) old.remove();
    else {
      const far = w.box.clientWidth * 1.05 * dir, o = { duration: 800, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both' };
      hold.animate([{ transform: `translateX(${far}px)` }, { transform: 'translateX(0)' }], { ...o, fill: 'backwards' });
      old.classList.add('is-gone');
      old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-far}px)` }], o).onfinish = () => old.remove();
      setTimeout(() => old.remove(), 1200);   // (a hidden tab doesn't finish it)
    }
  }
  w.box.querySelectorAll('.rc-seg').forEach((b, k) => { b.classList.toggle('is-on', k <= i); if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  const head = c.title ? `<h2 class="rc-title">${esc(c.title)}</h2>${c.unit ? `<p class="rc-unit">${esc(c.unit)}</p>` : ''}` : `<h2 class="rc-num" aria-label="${esc(say(c.big))} ${esc(c.unit)}"><span class="rc-big" aria-hidden="true">${say(c.big)}</span><span class="rc-unit" aria-hidden="true">${esc(c.unit)}</span></h2>`;
  w.text.innerHTML = `<div class="rc-in">${head}${c.grid ? `<div class="rc-grid">${c.grid.map(([v, l], k) => `<div style="--i:${k}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : rowsHTML(c)}${i === 0 && w.d.early ? '<p class="rc-note">Only you can see this until December 31.</p>' : ''}</div>`;
  w.text.setAttribute('aria-live', 'polite');
  w.foot.innerHTML = last ? '<button type="button" class="rc-btn is-quiet" data-act="again">Watch Again</button><button type="button" class="rc-btn" data-act="save">Save Picture</button>' : `${i ? '<button type="button" class="rc-btn is-quiet" data-go="-1">Back</button>' : ''}<button type="button" class="rc-btn" data-go="1">Next</button>`;
  const b = w.foot.querySelector('.rc-btn:last-child'); if (b) b.focus({ preventScroll: true });
  count(w, c);
  clearInterval(w.clock);
  if (last) { w.clock = setInterval(() => { const g = w.svg.querySelector('[data-clock]'); if (g) { dusk = duskAt(1); lit = true; whole = true; const m2 = /<g data-clock="1">(.*?)<\/g>/.exec(clockTower({ now: new Date() }).out); whole = false; if (m2) g.innerHTML = m2[1]; } }, 15000); w.pic = w.pic || picture(w).catch(e => { console.warn('Yearly Overviews:', e); return null; }); }
}
// the number counts up while the building goes up
function count(w, c) {
  cancelAnimationFrame(w.raf);
  const e = w.text.querySelector('.rc-big');
  if (!e || w.still || c.big < 2) return;
  const t0 = performance.now() + 350, len = 1700;
  e.style.minWidth = e.offsetWidth + 'px';
  const f = now => { const k = clamp((now - t0) / len); e.textContent = say(Math.round(c.big * (1 - (1 - k) ** 3))); if (k < 1 && !w.gone) w.raf = requestAnimationFrame(f); };
  e.textContent = '0'; w.raf = requestAnimationFrame(f);
}

// ============================================================
// THE PICTURE: the town and the numbers, 1080 x 1350
// ============================================================
async function picture(w) {
  const c = w.cards[w.cards.length - 1], F = 'system-ui, -apple-system, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif';
  dusk = duskAt(1); lit = true; turn = 0; whole = false;
  const art = c.draw().out, cols = c.grid.length > 6 ? 4 : c.grid.length > 4 ? 3 : 2, cw = 936 / cols;
  let name = c.title; const size = name.length > 26 ? 50 : name.length > 18 ? 60 : 72;
  if (name.length > 40) name = name.slice(0, 39) + '…';
  const cells = c.grid.map(([v, l], i) => { const x = 72 + (i % cols) * cw, y = 262 + Math.floor(i / cols) * 104; return `<text x="${r1(x)}" y="${y}" font-size="50" font-weight="800" fill="#fff">${esc(v)}</text><text x="${r1(x)}" y="${y + 34}" font-size="26" font-weight="600" fill="#c7d2ea">${esc(l)}</text>`; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" font-family="${F}"><rect width="1080" height="1350" fill="${skyAt(1)}"/>${STARS.replace('<svg ', '<svg width="1080" height="700" ')}`
    + `<svg x="60" y="390" width="960" height="960" viewBox="0 0 400 400" overflow="visible">${art}</svg><text x="72" y="142" font-size="${size}" font-weight="800" fill="#fff">${esc(name)}</text><text x="72" y="186" font-size="28" font-weight="600" fill="#c7d2ea">Frixion, ${w.d.year}</text>${cells}</svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; cv.getContext('2d').drawImage(img, 0, 0, 1080, 1350);
  return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
async function save(w) {
  let b = await w.pic;
  if (!b) b = await (w.pic = picture(w)).catch(() => null);
  if (!b) { w.pic = null; toast('Could not make the picture.', 'error'); return; }
  const name = `frixion-${w.d.year}.png`, file = typeof File === 'function' ? new File([b], name, { type: 'image/png' }) : null;
  if (file && isMobile() && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
