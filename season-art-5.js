// Drawings that April's Seasonal Pass and its event share: eggs, flowers, animals. Each one is a function that gives back a
// piece of SVG with its foot at (x, y); i is what its ids start with. Loaded only by season-meadow.js and event-5.js.
export const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
export const pt = (x, y) => r1(x) + ' ' + r1(y);
export const at = (x, y, s = 1, turn = 0, flip = false) => ` transform="translate(${pt(x, y)})${turn ? `rotate(${r1(turn)})` : ''}scale(${flip ? r2(-s) + ' ' + r2(s) : r2(s)})"`;

// ---------- eggs: 0 0 is the middle, w and h are half their width and height ----------
export const shell = (w, h) => `M0 ${r1(-h)}C${pt(w * .6, -h)} ${pt(w, -h * .2)} ${pt(w, h * .26)}C${pt(w, h * .72)} ${pt(w * .56, h)} 0 ${r1(h)}S${pt(-w, h * .72)} ${pt(-w, h * .26)}C${pt(-w, -h * .2)} ${pt(-w * .6, -h)} 0 ${r1(-h)}z`;
const wideAt = (w, h, y) => { const k = y / h; return w * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(k - .18) / (k > .18 ? .84 : 1.2), 2.1))); };
// places on a row around the egg: [x, y, how wide it looks there]
const round = (w, h, y, n, off = 0) => { const W = wideAt(w, h, y * h), out = []; for (let k = 0; k < n; k++) { const a = ((k + off) / n) * Math.PI - Math.PI / 2; out.push([Math.sin(a) * W, y * h + Math.cos(a) * h * .1, Math.cos(a)]); } return out; };
const arc = (w, h, y) => { const W = wideAt(w, h, y * h) + 1; return `M${pt(-W, y * h)}Q0 ${r1(y * h + h * .2)} ${pt(W, y * h)}`; };
const ROWS = {
  band: (w, h, [, y, t, c]) => `<path d="${arc(w, h, y)}" stroke="${c}" stroke-width="${r1(t * h)}" fill="none"/>`,
  zig: (w, h, [, y, a, c, n = 9]) => `<path d="M${round(w, h, y, n, .5).map(([x, q], k) => pt(x, q + (k % 2 ? -1 : 1) * a * h)).join('L')}" stroke="${c}" stroke-width="${r1(h * .07)}" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`,
  wave: (w, h, [, y, a, c, n = 9]) => { const P = round(w, h, y, n, .5); let d = 'M' + pt(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) d += `Q${pt((P[k][0] + P[k - 1][0]) / 2, (P[k][1] + P[k - 1][1]) / 2 + (k % 2 ? -1 : 1) * a * h * 2)} ${pt(P[k][0], P[k][1])}`; return `<path d="${d}" stroke="${c}" stroke-width="${r1(h * .07)}" stroke-linecap="round" fill="none"/>`; },
  dots: (w, h, [, y, r, c, n = 7]) => `<path d="${round(w, h, y, n, .5).map(([x, q, k]) => `M${pt(x - r * h * k, q)}a${r2(r * h * k)} ${r2(r * h)} 0 1 0 ${r2(2 * r * h * k)} 0a${r2(r * h * k)} ${r2(r * h)} 0 1 0 ${r2(-2 * r * h * k)} 0`).join('')}" fill="${c}"/>`,
  tri: (w, h, [, y, a, c, n = 8]) => `<path d="${round(w, h, y, n, .5).map(([x, q, k]) => `M${pt(x - a * h * k * .8, q + a * h * .5)}L${pt(x, q - a * h * .6)}L${pt(x + a * h * k * .8, q + a * h * .5)}z`).join('')}" fill="${c}"/>`,
  flower: (w, h, [, y, r, c, n = 5, m = '#fff6c9']) => round(w, h, y, n, .5).map(([x, q, k]) => `<g transform="translate(${pt(x, q)})scale(${r2(k)} 1)"><path d="${[0, 1, 2, 3, 4].map(j => { const a = j * 1.2566 - 1.57, R = r * h * .62; return `M${pt(Math.cos(a) * R - R * .72, Math.sin(a) * R)}a${r2(R * .72)} ${r2(R * .72)} 0 1 0 ${r2(R * 1.44)} 0a${r2(R * .72)} ${r2(R * .72)} 0 1 0 ${r2(-R * 1.44)} 0`; }).join('')}" fill="${c}"/><circle r="${r2(r * h * .34)}" fill="${m}"/></g>`).join(''),
  star: (w, h, [, y, r, c, n = 5]) => `<path d="${round(w, h, y, n, .5).map(([x, q, k]) => 'M' + Array.from({ length: 10 }, (_, j) => { const a = j * Math.PI / 5 - 1.57, R = r * h * (j % 2 ? .45 : 1); return pt(x + Math.cos(a) * R * k, q + Math.sin(a) * R); }).join('L') + 'z').join('')}" fill="${c}"/>`,
  heart: (w, h, [, y, r, c, n = 5]) => `<path d="${round(w, h, y, n, .5).map(([x, q, k]) => { const a = r * h * k, b = r * h; return `M${pt(x, q + b)}C${pt(x - a * 1.7, q - b * .1)} ${pt(x - a * .9, q - b * 1.2)} ${pt(x, q - b * .35)}C${pt(x + a * .9, q - b * 1.2)} ${pt(x + a * 1.7, q - b * .1)} ${pt(x, q + b)}z`; }).join('')}" fill="${c}"/>`,
  leaf: (w, h, [, y, r, c, n = 8]) => `<path d="${round(w, h, y, n, .5).map(([x, q, k], j) => { const s = j % 2 ? 1 : -1, a = r * h * k; return `M${pt(x - a, q + s * r * h * .5)}Q${pt(x - a * .2, q - r * h)} ${pt(x + a, q - s * r * h * .5)}Q${pt(x + a * .2, q + r * h)} ${pt(x - a, q + s * r * h * .5)}z`; }).join('')}" fill="${c}"/>`,
  spots: (w, h, [, seed, n, c]) => { const R = rnd(seed); let d = ''; for (let k = 0; k < n; k++) { const y = -.86 + R() * 1.75, x = (R() * 2 - 1) * wideAt(w, h, y * h) * .94, a = h * (.02 + R() * .045); d += `M${pt(x - a, y * h)}q${pt(a * .3, -a * 1.1)} ${pt(a, -a * .7)}t${pt(a, a * .9)}q${pt(-a * .6, a)} ${pt(-a * 1.2, a * .6)}z`; } return `<path d="${d}" fill="${c}"/>`; },
};
// one painted egg. d: [its color, its rows], from the top down (DESIGNS below)
export function egg(i, x, y, h, d, turn = 0, w = h * .765) {
  const [base, rows] = d, p = shell(w, h);
  return `<g${at(x, y, 1, turn)}><clipPath id="${i}"><path d="${p}"/></clipPath><path d="${p}" fill="${base}"/><g clip-path="url(#${i})">${rows.map(r => ROWS[r[0]](w, h, r)).join('')}<path d="M${pt(w * .2, -h * 1.05)}C${pt(w * .95, -h * .2)} ${pt(w * .8, h * .75)} ${pt(-w * .6, h * .98)}L${pt(w * 1.2, h * 1.1)}V${r1(-h)}z" fill="#3b2a5c" opacity=".2"/></g><ellipse cx="${r1(-w * .4)}" cy="${r1(-h * .4)}" rx="${r1(w * .17)}" ry="${r1(h * .23)}" transform="rotate(24 ${pt(-w * .4, -h * .4)})" fill="#fff" opacity=".62"/></g>`;
}
// The 24 eggs of the hunt: [color, rows]. Their names are on the server, in the same order.
export const DESIGNS = [
  ['#ffd95e', [['band', -.5, .13, '#ff8fb1'], ['band', -.12, .13, '#fff'], ['band', .26, .13, '#5fc3ea'], ['band', .62, .13, '#8fce5a']]],
  ['#8fd3f4', [['dots', -.56, .07, '#fff', 5], ['dots', -.2, .09, '#fff', 6], ['dots', .2, .1, '#fff', 7], ['dots', .58, .08, '#fff', 6]]],
  ['#ff9fbe', [['zig', -.42, .09, '#fff'], ['zig', -.05, .1, '#ffe27a'], ['zig', .34, .1, '#fff'], ['dots', .68, .06, '#ffe27a', 6]]],
  ['#a4db74', [['flower', -.32, .14, '#fff', 4, '#ffc93d'], ['flower', .16, .17, '#fff', 5, '#ffc93d'], ['flower', .62, .13, '#fff', 5, '#ffc93d']]],
  ['#c9a7f0', [['band', -.36, .3, '#f3e9ff'], ['heart', -.36, .11, '#ff7aa2', 5], ['band', .3, .3, '#f3e9ff'], ['heart', .3, .12, '#ff7aa2', 6]]],
  ['#fff3d6', [['spots', 91, 46, '#b98a55']]],
  ['#ff8a5c', [['wave', -.44, .06, '#ffe27a'], ['wave', -.12, .07, '#fff'], ['wave', .22, .07, '#ffe27a'], ['wave', .56, .06, '#fff']]],
  ['#5fbfae', [['tri', -.46, .16, '#fff', 6], ['band', -.2, .06, '#ffe27a'], ['tri', .1, .2, '#fff', 7], ['band', .4, .06, '#ffe27a'], ['tri', .64, .15, '#fff', 7]]],
  ['#f7f7ff', [['band', -.46, .16, '#ff9fbe'], ['dots', -.12, .08, '#5fc3ea', 7], ['band', .22, .16, '#ffd95e'], ['dots', .56, .07, '#8fce5a', 7]]],
  ['#6fa8ef', [['star', -.42, .13, '#ffe27a', 4], ['star', .02, .16, '#fff', 5], ['star', .5, .14, '#ffe27a', 5]]],
  ['#ffe9a8', [['leaf', -.42, .13, '#6db24b', 6], ['flower', -.02, .15, '#ff8fb1', 5], ['leaf', .4, .15, '#6db24b', 7]]],
  ['#ef6f7e', [['band', -.3, .09, '#fff'], ['zig', 0, .1, '#ffd95e', 11], ['band', .3, .09, '#fff'], ['dots', -.58, .06, '#fff', 5], ['dots', .62, .07, '#fff', 7]]],
  ['#7a4a2b', [['wave', -.4, .06, '#ffe9c4'], ['wave', -.08, .08, '#ffe9c4'], ['wave', .28, .08, '#ffe9c4'], ['dots', .62, .06, '#ff9fbe', 7]]],
  ['#dff2ff', [['band', -.44, .1, '#6fa8ef'], ['band', -.2, .1, '#a4c8f7'], ['band', .04, .1, '#6fa8ef'], ['band', .28, .1, '#a4c8f7'], ['band', .52, .1, '#6fa8ef']]],
  ['#ffc2d4', [['dots', -.5, .05, '#fff', 6], ['flower', -.08, .2, '#fff', 4, '#ff7aa2'], ['dots', .3, .05, '#fff', 8], ['flower', .64, .13, '#fff', 5, '#ff7aa2']]],
  ['#3f8f6b', [['band', -.34, .12, '#ffe27a'], ['heart', .06, .15, '#fff', 5], ['band', .46, .12, '#ffe27a']]],
  ['#b7e3d0', [['spots', 47, 40, '#4f8f85']]],
  ['#ffb347', [['tri', -.4, .18, '#fff3d6', 5], ['wave', 0, .07, '#d9572b'], ['tri', .36, .2, '#fff3d6', 7]]],
  ['#9b7fe0', [['star', -.5, .1, '#fff', 4], ['zig', -.16, .09, '#ffd95e', 9], ['star', .16, .13, '#fff', 5], ['zig', .54, .09, '#ffd95e', 9]]],
  ['#ffffff', [['band', -.5, .1, '#ef6f7e'], ['band', -.28, .1, '#ffb347'], ['band', -.06, .1, '#ffd95e'], ['band', .16, .1, '#8fce5a'], ['band', .38, .1, '#6fa8ef'], ['band', .6, .1, '#c9a7f0']]],
  ['#35506b', [['dots', -.5, .04, '#fff6c9', 5], ['star', -.2, .13, '#ffe27a', 4], ['dots', .1, .05, '#fff6c9', 7], ['star', .4, .12, '#ffe27a', 5], ['dots', .72, .04, '#fff6c9', 6]]],
  ['#f2a7c9', [['leaf', -.36, .13, '#fff', 6], ['band', -.06, .22, '#9b4f86'], ['dots', -.06, .06, '#ffd95e', 7], ['leaf', .34, .15, '#fff', 7]]],
  ['#cfeef7', [['wave', -.3, .05, '#fff'], ['flower', .02, .17, '#ff8a5c', 4, '#fff3d6'], ['wave', .4, .06, '#fff'], ['dots', .68, .06, '#ff8a5c', 6]]],
  ['#f0b93a', [['band', -.42, .08, '#fff0bd'], ['leaf', -.1, .16, '#fff0bd', 6], ['band', .22, .08, '#fff0bd'], ['zig', .54, .08, '#a86c18', 11]]],
];
// shell pieces: the lower half with a cracked rim, and the cap
const crackRim = (w, y, a, n) => { let d = ''; for (let k = 1; k <= n; k++) d += `L${pt(-w + 2 * w * k / n, y + (k % 2 ? -a : a * .5) * (k === n ? 0 : 1))}`; return d; };
export function halfShell(x, y, h, base, dark, turn = 0) {
  const w = h * .765, y0 = -h * .06;
  return `<g${at(x, y, 1, turn)}><path d="M${pt(-w * .98, y0)}${crackRim(w * .98, y0, h * .16, 8)}C${pt(w * 1.05, h * .72)} ${pt(w * .56, h)} 0 ${r1(h)}S${pt(-w * 1.05, h * .72)} ${pt(-w * .98, y0)}z" fill="${base}"/><path d="M${pt(w * .98, y0)}C${pt(w * 1.05, h * .72)} ${pt(w * .56, h)} 0 ${r1(h)}C${pt(-w * .2, h)} ${pt(-w * .4, h * .96)} ${pt(-w * .55, h * .86)}C${pt(w * .2, h * .84)} ${pt(w * .6, h * .5)} ${pt(w * .62, y0)}z" fill="${dark}"/></g>`;
}
export function capShell(x, y, h, base, dark, turn = 0) {
  const w = h * .765, y0 = -h * .06;
  return `<g${at(x, y, 1, turn)}><path d="M${pt(-w * .98, y0)}${crackRim(w * .98, y0, h * .16, 8)}C${pt(w * .96, -h * .56)} ${pt(w * .5, -h)} 0 ${r1(-h)}S${pt(-w * .96, -h * .56)} ${pt(-w * .98, y0)}z" fill="${base}"/><path d="M${pt(w * .98, y0)}C${pt(w * .96, -h * .56)} ${pt(w * .5, -h)} ${pt(w * .1, -h)}C${pt(w * .5, -h * .7)} ${pt(w * .7, -h * .4)} ${pt(w * .7, y0)}z" fill="${dark}"/></g>`;
}

// ---------- flowers ----------
export const TULIP = [['#ff6f86', '#d9455f', '#ffa9b6'], ['#ffcf3f', '#e39a1c', '#ffec9c'], ['#ff9a4d', '#e0702a', '#ffc793'], ['#c58af0', '#9a5cc9', '#e6c8ff'], ['#fff2f4', '#e8bfcb', '#ffffff'], ['#f2559a', '#bd2f73', '#ff9cc8']];
export const GREEN = ['#58a63c', '#3c832c', '#8dcf57'];
export const tulipHead = (c, open = .5) => { const o = open; return `<path d="M0 0C${pt(-9 - o * 3, -1)} ${pt(-11 - o * 6, -11)} ${pt(-8 - o * 8, -20 + o * 2)}C${pt(-5 - o * 3, -17)} -3-15 0-12 3-15 ${pt(5 + o * 3, -17)} ${pt(8 + o * 8, -20 + o * 2)}C${pt(11 + o * 6, -11)} ${pt(9 + o * 3, -1)} 0 0z" fill="${c[1]}"/><path d="M0 0C-8-2-8.500-14 0-23 8.500-14 8-2 0 0z" fill="${c[0]}"/><path d="M0 0C${pt(-9 - o * 3, -1)} ${pt(-11 - o * 6, -11)} ${pt(-8 - o * 8, -20 + o * 2)}C${pt(-5 - o * 4, -14)} -3-7 0 0z" fill="${c[0]}"/><path d="M-1.500-3C-6-8-5-14-1-19-2.500-13-2.500-8-1.500-3z" fill="${c[2]}"/><path d="M0 0C${pt(9 + o * 3, -1)} ${pt(11 + o * 6, -11)} ${pt(8 + o * 8, -20 + o * 2)}C${pt(5 + o * 4, -14)} 3-7 0 0z" fill="${c[1]}" opacity=".75"/>`; };
export function tulip(x, y, h, c, lean = 0, open = .4, s = h / 60, g = GREEN) {
  const l = lean * s;
  return `<g><path d="M${pt(x, y)}Q${pt(x + l * .1, y - h * .5)} ${pt(x + l, y - h)}" stroke="${g[0]}" stroke-width="${r1(3 * s)}" fill="none" stroke-linecap="round"/><path d="M${pt(x, y)}C${pt(x - 5 * s, y - 12 * s)} ${pt(x - 15 * s, y - 20 * s)} ${pt(x - 17 * s, y - 38 * s)}C${pt(x - 6 * s, y - 30 * s)} ${pt(x - 1 * s, y - 16 * s)} ${pt(x, y)}z" fill="${g[0]}"/><path d="M${pt(x, y)}C${pt(x + 3 * s, y - 14 * s)} ${pt(x + 9 * s, y - 24 * s)} ${pt(x + 15 * s, y - 32 * s)}C${pt(x + 14 * s, y - 16 * s)} ${pt(x + 7 * s, y - 5 * s)} ${pt(x, y)}z" fill="${g[1]}"/><g${at(x + l, y - h + s, s, lean * .5)}>${tulipHead(c, open)}</g></g>`;
}
export const bloom = (x, y, r, n, c, mid = '#ffc93d', turn = 0) => `<g${at(x, y, r / 10, turn)}><path d="${Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832, b = Math.PI / n * .92, q = (R, o) => pt(Math.cos(a + o) * R, Math.sin(a + o) * R); return `M0 0C${q(6, -b)} ${q(10.500, -b * .8)} ${q(10, 0)}C${q(10.500, b * .8)} ${q(6, b)} 0 0z`; }).join('')}" fill="${c[0]}"/><path d="${Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832; return `M${pt(Math.cos(a) * 3, Math.sin(a) * 3)}L${pt(Math.cos(a) * 6.500, Math.sin(a) * 6.500)}`; }).join('')}" stroke="${c[1]}" stroke-width="1" stroke-linecap="round"/><circle r="3" fill="${mid}"/><circle cx="-.8" cy="-.8" r="1.200" fill="#fff" opacity=".5"/></g>`;
export const daisy = (x, y, r, turn = 0) => bloom(x, y, r, 11, ['#ffffff', '#d5e3f0'], '#ffc93d', turn);
export const blossom = (x, y, r, turn = 0, c = ['#ffc7d9', '#f08fb0']) => bloom(x, y, r, 5, c, '#fff0b8', turn);
export function daffodil(x, y, h, turn = 0, s = h / 50) {
  return `<path d="M${pt(x, y)}q${pt(-2 * s, -h * .5)} 0 ${r1(-h)}" stroke="${GREEN[0]}" stroke-width="${r1(2.600 * s)}" fill="none"/><path d="M${pt(x, y)}q${pt(-9 * s, -20 * s)} ${pt(-7 * s, -36 * s)}q${pt(8 * s, 14 * s)} ${pt(7 * s, 36 * s)}z" fill="${GREEN[1]}"/><g${at(x, y - h, s, turn)}>${bloomRaw(6, '#ffe25e', '#f3bd2c')}<circle r="4.800" fill="#ff9d2e"/><circle r="4.800" fill="none" stroke="#ffd98a" stroke-width="1" stroke-dasharray="1.500 1"/><circle r="2.400" fill="#c96a12"/></g>`;
}
const bloomRaw = (n, a, b) => `<path d="${Array.from({ length: n }, (_, k) => { const g = k / n * 6.2832, q = (R, o) => pt(Math.cos(g + o) * R, Math.sin(g + o) * R); return `M0 0C${q(7, -.5)} ${q(12, -.3)} ${q(13, 0)}C${q(12, .3)} ${q(7, .5)} 0 0z`; }).join('')}" fill="${a}" stroke="${b}" stroke-width=".7"/>`;
export const grass = (x0, x1, y, h, step, R, bend = .7) => { let d = ''; for (let x = x0; x < x1; x += step * (.6 + R() * .8)) { const l = h * (.5 + R() * .7), k = (R() - .5) * h * bend; d += `M${pt(x, y)}q${pt(k * .1, -l * .6)} ${pt(k, -l)}`; } return d; };
export const tuft = (x, y, h, c = GREEN) => `<path d="M${pt(x, y)}q${pt(-h * .1, -h * .6)} ${pt(-h * .5, -h * .8)}q${pt(h * .2, h * .4)} ${pt(h * .28, h * .8)}zM${pt(x + h * .1, y)}q${pt(h * .05, -h * .7)} ${pt(h * .1, -h)}q${pt(h * .1, h * .5)} ${pt(h * .08, h)}zM${pt(x + h * .24, y)}q${pt(h * .1, -h * .5)} ${pt(h * .5, -h * .72)}q${pt(-h * .16, h * .4)} ${pt(-h * .28, h * .72)}z" fill="${c[0]}"/><path d="M${pt(x, y)}q${pt(-h * .1, -h * .6)} ${pt(-h * .5, -h * .8)}q${pt(h * .26, h * .3)} ${pt(h * .36, h * .8)}z" fill="${c[2]}" opacity=".7"/>`;

// ---------- animals ----------
export const FUR = { brown: ['#c9966a', '#a87448', '#e8c39c', '#fff2e2', '#f3a6a8'], white: ['#fffdf8', '#dcd7e6', '#ffffff', '#ffffff', '#ffb3c4'], grey: ['#a9b0bd', '#838b9b', '#ccd2dc', '#f1f4f8', '#eeaebb'], choco: ['#7a4527', '#582e17', '#a0643c', '#8c5431', '#583018'], gold: ['#f0b93a', '#bf8420', '#ffe39a', '#ffd970', '#c78a22'] };
// sitting, from the side, looking to the right; about 80 wide and 118 high at s = 1. p: its colors
export function rabbit(x, y, s, p = FUR.brown, flip = false, cls = '') {
  const [a, b, l, w, k] = p;
  return `<g${at(x, y, s, 0, flip)}><circle cx="-38" cy="-17" r="9.500" fill="${w}"/><g${cls ? ` class="${cls}"` : ''}><path d="M10-76C-2-90-12-108-5-116 6-119 17-98 20-79z" fill="${b}"/></g><path d="M-33 0C-45-20-38-50-12-56 6-60 20-52 26-40 32-26 31-10 27 0z" fill="${a}"/><path d="M8-46C18-44 27-36 28-26 30-14 28-6 26 0H14C18-14 16-32 8-46z" fill="${w}" opacity=".85"/><path d="M-37-24C-36-42-26-53-8-56-20-48-28-38-29-20-29-10-31-6-33 0-36-7-38-15-37-24z" fill="${l}" opacity=".8"/>
<path d="M12-30C19-22 21-12 20-6L31-5C35-3 34 0 31 0H11C12-10 10-20 8-27z" fill="${a}"/><path d="M12-30C19-22 21-12 20-6L31-5C33-4 34-2.500 33.500-1.500 28-3 20-2 16-2 17-12 16-22 12-30z" fill="${b}" opacity=".55"/><ellipse cx="-12" cy="-19" rx="19" ry="17.500" fill="${b}" opacity=".45"/><ellipse cx="-13.500" cy="-20.500" rx="18" ry="16.500" fill="${a}"/><path d="M-24 0C-27-9-14-10 3-9 12-8 15-4 13 0z" fill="${a}"/><path d="M-24 0C-24-3-10-3 13.500-2.500 13.500-1.500 13.500-.7 13 0z" fill="${b}"/>
<path d="M4-62C3-77 15-86 27-82 38-78 46-70 45-61 43-52 32-48 21-49 11-50 5-55 4-62z" fill="${a}"/><path d="M45-61C43-52 32-48 21-49 14-49.500 9-52 6.500-55.500 18-52 26-58 36-62 40-63.500 43-63 45-61z" fill="${w}"/><g${cls ? ` class="${cls}"` : ''}><path d="M14-78C0-92-6-112 2-121 14-122 26-100 27-81z" fill="${a}"/><path d="M16-82C6-94 1-109 4-115 12-113 20-98 22-83z" fill="${k}"/></g><path d="M45.500-62.500C44-65 41-65.500 40-64 40.500-61.500 43-60 45-60.500z" fill="#d9607a"/><circle cx="31" cy="-69" r="3.300" fill="#2b1c1c"/><circle cx="32.200" cy="-70.300" r="1.100" fill="#fff"/><path d="M40-59C39-56 36-55 34-56" stroke="${b}" stroke-width="1.200" fill="none" stroke-linecap="round"/><ellipse cx="27" cy="-60" rx="4" ry="2.600" fill="#f6a0a8" opacity=".55"/></g>`;
}
// in the air, stretched out, going to the right; about 120 wide. 0 0 is under its middle
export function hopper(x, y, s, p = FUR.brown, flip = false, turn = 0) {
  const [a, b, l, w, k] = p;
  return `<g${at(x, y, s, turn, flip)}><path d="M-40-20C-56-10-66-4-72-2-70 4-62 5-54 1L-30-12zM30-16C42-8 52-6 60-8 62-4 58 0 52 0 40 0 30-4 22-10z" fill="${b}"/><circle cx="-46" cy="-36" r="9" fill="${w}"/><path d="M-46-26C-44-46-20-54 6-50 26-47 40-40 42-28 40-14 20-8-4-8-24-8-44-10-46-26z" fill="${a}"/><path d="M42-28C40-14 20-8-4-8-20-8-34-9-41-15-20-14 10-14 42-28z" fill="${w}" opacity=".85"/><path d="M-46-26C-44-46-20-54 6-50-16-46-32-36-46-26z" fill="${l}" opacity=".8"/><path d="M-38-20C-30-32-12-30-10-18-14-8-34-6-44-4-58 0-66 6-74 6-78 2-74-2-68-4-56-8-46-12-38-20z" fill="${a}"/><path d="M26-22C38-14 48-10 60-14 66-14 67-9 63-7 50-2 34-4 22-12z" fill="${a}"/>
<path d="M36-56C22-64 4-72 0-66 0-56 20-46 34-46z" fill="${b}"/><path d="M26-46C28-60 42-66 52-60 62-56 68-48 66-40 62-32 48-30 38-32 30-34 25-38 26-46z" fill="${a}"/><path d="M66-40C62-32 48-30 38-32 34-33 31-34.500 29-37 40-34 50-40 58-42 62-43 65-42.500 66-40z" fill="${w}"/><path d="M40-59C26-72 6-80 1-73 2-63 24-50 38-50z" fill="${a}"/><path d="M36-58C26-67 12-73 7-70 10-63 26-54 36-53z" fill="${k}"/><path d="M67-42C65.500-44.500 62.500-44.500 61.500-43 62-41 65-39.500 66.500-40z" fill="#d9607a"/><circle cx="52" cy="-48" r="3.200" fill="#2b1c1c"/><circle cx="53.200" cy="-49.200" r="1.100" fill="#fff"/></g>`;
}
// a face from the front: 0 0 is the middle of the head, 60 wide, the ears reach up to -70
export function bunnyFace(x, y, s, p = FUR.white, cls = '') {
  const [a, b, , w, k] = p, ear = m => `<g transform="scale(${m} 1)"><g${cls ? ` class="${cls}"` : ''}><path d="M6-20C2-42 6-68 17-71 28-68 28-40 21-17z" fill="${b}"/><path d="M5-20C1-42 5-67 15-70 25-68 26-40 19-17z" fill="${a}"/><path d="M9-22C7-40 10-59 15-62 21-58 21-38 17-21z" fill="${k}"/></g></g>`;
  return `<g${at(x, y, s)}>${ear(-1)}${ear(1)}<path d="M0-26C20-26 31-12 31 3 31 18 18 26 0 26S-31 18-31 3C-31-12-20-26 0-26z" fill="${a}"/><path d="M0-26C20-26 31-12 31 3 31 18 18 26 0 26 16 20 22 6 19-8 17-18 9-24 0-26z" fill="${b}" opacity=".5"/><ellipse cx="-7" cy="11" rx="8.500" ry="7.500" fill="${w}"/><ellipse cx="7" cy="11" rx="8.500" ry="7.500" fill="${w}"/><path d="M-3 17.500h6v6.500c-2 1-4 1-6 0z" fill="#fff"/><path d="M0 18v6" stroke="#cbbfcf" stroke-width=".8"/><path d="M-4.500 3.500C-3 2 3 2 4.500 3.500 4 6.500 1.500 8 0 8.500-1.500 8-4 6.500-4.500 3.500z" fill="#ee7f96"/><path d="M0 8.500v4M0 12.500C-2 16-7 16-9 13.500M0 12.500C2 16 7 16 9 13.500" stroke="#8d6a72" stroke-width="1.300" fill="none" stroke-linecap="round"/><ellipse cx="-13" cy="-3" rx="4" ry="5.200" fill="#2b1c1c"/><ellipse cx="13" cy="-3" rx="4" ry="5.200" fill="#2b1c1c"/><circle cx="-11.600" cy="-5" r="1.500" fill="#fff"/><circle cx="14.400" cy="-5" r="1.500" fill="#fff"/><ellipse cx="-20" cy="6" rx="5" ry="3.200" fill="#ff9fb2" opacity=".55"/><ellipse cx="20" cy="6" rx="5" ry="3.200" fill="#ff9fb2" opacity=".55"/></g>`;
}
// a chick, looking to the right; about 44 wide and 46 high
export function chick(x, y, s, flip = false, cls = '') {
  return `<g${at(x, y, s, 0, flip)}><path d="M-6-3v3.500M-6 .5h-4M-6 .5l3.500 1M6-3v3.500M6 .5l4 .4M6 .5l-3 1.200" stroke="#e8822a" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M-23-20C-27-24-28-29-26-32-22-31-19-28-18-25z" fill="#f2b52e"/><path d="M-22-16C-22-26-14-28-8-32-7-41 0-46 8-46 17-46 23-39 22-31 21-26 21-22 20-16 18-6 10-2 0-2S-21-7-22-16z" fill="#ffd94a"/><path d="M22-31C21-26 21-22 20-16 18-6 10-2 0-2-8-2-14-4-18-8-4-6 8-9 12-20 14-26 18-30 22-31z" fill="#f2b52e"/><path d="M-5-33C-3-40 2-43 8-43 2-40-1-36-1-30z" fill="#fff0a3"/><path d="M4-47C3-51 5-53 7-53 7-51 8-51 10-52 10-49 9-47 7-46z" fill="#ffd94a"/><g${cls ? ` class="${cls}"` : ''}><path d="M-14-20C-8-25 2-23 4-17 2-10-8-8-15-12-17-14-17-18-14-20z" fill="#f2b52e"/><path d="M-13-19C-8-23 0-22 3-17-3-18-8-18-13-16z" fill="#ffe88a"/></g><path d="M21-36L30-33 21-30C20-32 20-34 21-36z" fill="#f08a2c"/><path d="M20.500-33L30-33 21-30z" fill="#cf6a18"/><circle cx="14" cy="-36" r="2.700" fill="#2b1c1c"/><circle cx="15" cy="-37" r=".9" fill="#fff"/><ellipse cx="11" cy="-30" rx="3" ry="2" fill="#ff9a6b" opacity=".6"/></g>`;
}
// a lamb, looking to the right; about 74 wide and 62 high
export function lamb(x, y, s, flip = false) {
  const wool = [[-22, -34, 11], [-10, -42, 12], [5, -42, 12], [17, -35, 10], [-26, -24, 10], [20, -25, 9], [-16, -17, 10], [0, -16, 11], [13, -18, 9], [-4, -30, 15]];
  const c = (d, f, o = 0) => `<path d="${wool.map(([a, b, r]) => `M${pt(a - r + o, b)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join('')}" fill="${f}"${d}/>`;
  return `<g${at(x, y, s, 0, flip)}><path d="M-18-14V0h5v-14zM-6-12V0h5v-12zM6-12V0h5v-12zM15-14V0h5v-14z" fill="#5b4a52"/><path d="M-18-2h5v2h-5zM-6-2h5v2h-5zM6-2h5v2h-5zM15-2h5v2h-5z" fill="#33272e"/>${c(' transform="translate(1.500 2)"', '#d7d3e2')}${c('', '#fffefa')}<path d="M-26-30q4-5 8-1M-10-42q5-5 9 0M8-34q5-4 8 1M-14-24q5-4 8 1M2-24q5-4 8 1" stroke="#dcd8e6" stroke-width="1.600" stroke-linecap="round" fill="none"/><path d="M22-50C32-52 42-44 43-34 42-26 34-24 27-27 20-32 18-42 22-50z" fill="#6b5862"/><path d="M43-34C42-26 34-24 27-27 34-28 38-34 38-42 41-40 43-37 43-34z" fill="#4d3e47"/><path d="M22-46C15-48 10-45 9-41 14-38 20-39 24-42z" fill="#6b5862"/><path d="M21-45C16-46 13-44 12-42 16-40.500 19-41 22-43z" fill="#e6a3ae"/><path d="M18-50a6 6 0 0 1 6-6 6 6 0 0 1 8 0 5 5 0 0 1 3 7c-3 3-13 5-17-1z" fill="#fffefa"/><circle cx="33" cy="-41" r="2.300" fill="#1c1418"/><circle cx="33.800" cy="-41.800" r=".8" fill="#fff"/><path d="M41-31q-2 2-4 1" stroke="#2b1f26" stroke-width="1.100" fill="none" stroke-linecap="round"/></g>`;
}
// a butterfly from above, 40 wide; cls goes on each wing side (to flap)
export const WINGS = [['#ffb03b', '#e0702a', '#fff3c4'], ['#7cc6f7', '#3f86d1', '#eaf7ff'], ['#ff9ec4', '#d9558c', '#fff0f6'], ['#c9a2f2', '#8d5fc4', '#f6ecff'], ['#fff0a0', '#e7b93c', '#fffbe0']];
export function butterfly(x, y, s, c = WINGS[0], turn = 0, cls = '') {
  const half = m => `<g transform="scale(${m} 1)"><g${cls ? ` class="${cls}"` : ''}><path d="M1-1C4-14 14-19 19-15 22-9 15 0 2 2z" fill="${c[1]}"/><path d="M2-1.500C5-12 13-16.500 17-13.500 19-9 13-1.500 3 .8z" fill="${c[0]}"/><path d="M1 1C9 0 15 4 14 10 11 16 4 13 1 4z" fill="${c[1]}"/><path d="M2 2C8 1.500 12.500 5 12 9 9.500 13 5 11 2 4z" fill="${c[0]}"/><circle cx="13.500" cy="-10.500" r="2.200" fill="${c[2]}"/><circle cx="9" cy="8" r="1.700" fill="${c[2]}"/></g></g>`;
  return `<g${at(x, y, s, turn)}>${half(-1)}${half(1)}<path d="M0-7C1.600-5 1.600 6 0 10-1.600 6-1.600-5 0-7z" fill="#4a3040"/><path d="M0-6Q-2-11-5-13M0-6Q2-11 5-13" stroke="#4a3040" stroke-width=".9" fill="none" stroke-linecap="round"/></g>`;
}
export const bee = (x, y, s, flip = false, cls = '') => `<g${at(x, y, s, 0, flip)}><g${cls ? ` class="${cls}"` : ''}><path d="M-1-4C-7-15 1-19 3-13 4-9 2-6 1-4z" fill="#eaf6ff" opacity=".9"/><path d="M3-4C2-15 10-16 10-10 9-7 6-5 4-4z" fill="#d3eafb" opacity=".9"/></g><path d="M-10 0C-9-6-3-7 3-6 9-5 11-2 10 1 8 6 0 6-5 5-8 4-10 3-10 0z" fill="#ffcb3a"/><path d="M-5-5.200C-7-1-6 3-4 5.200L-1 5.600C-3 2-3-3-1-6.200zM3-6C1-2 2 3 3 5.500L6 4.600C5 1 5-3 6-5.500z" fill="#3a2a22"/><circle cx="8" cy="-1.500" r="1.100" fill="#1c1418"/><path d="M-10 0l-3 .6 3 .8z" fill="#3a2a22"/></g>`;
export const ladybug = (x, y, s, turn = 0) => `<g${at(x, y, s, turn)}><circle cx="8" r="4" fill="#2b1c1c"/><ellipse rx="9" ry="7.500" fill="#e23d3d"/><path d="M-9 0H9" stroke="#2b1c1c" stroke-width="1.200"/><circle cx="-3" cy="-3.500" r="1.700" fill="#2b1c1c"/><circle cx="3.500" cy="3.400" r="1.700" fill="#2b1c1c"/><circle cx="-4" cy="3.800" r="1.400" fill="#2b1c1c"/><circle cx="3.500" cy="-4" r="1.400" fill="#2b1c1c"/></g>`;

// ---------- things ----------
// a woven basket: 0 0 is the middle of its foot, w its half width at the rim, h its height. what: what lies in it (drawn in between)
export function basket(i, x, y, w, h, what = '', c = ['#d9a25e', '#b37a3a', '#f0c88c', '#8c5a26'], handle = 1) {
  const n = 5, m = 9; let weave = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < m; k++) { const y0 = -h + (r + .5) * h / n, W = w * (1 - .2 * (r + .5) / n), x0 = -W + (k + .5) * 2 * W / m; weave += (r + k) % 2 ? `M${pt(x0 - W / m * .92, y0)}q${pt(W / m * .92, -h / n * .5)} ${pt(W / m * 1.84, 0)}` : ''; }
  const hd = `M${pt(-w * .9, -h)}C${pt(-w * .95, -h - w * 1.75 * handle)} ${pt(w * .95, -h - w * 1.75 * handle)} ${pt(w * .9, -h)}`;
  return `<g${at(x, y)}>${handle ? `<path d="${hd}" stroke="${c[3]}" stroke-width="${r1(w * .15)}" fill="none"/><path d="${hd}" stroke="${c[0]}" stroke-width="${r1(w * .1)}" fill="none"/><path d="${hd}" stroke="${c[2]}" stroke-width="${r1(w * .1)}" stroke-dasharray="${r1(w * .05)} ${r1(w * .11)}" fill="none"/>` : ''}<ellipse cy="${r1(-h)}" rx="${r1(w)}" ry="${r1(w * .2)}" fill="${c[3]}"/>${what}<path d="M${pt(-w, -h)}Q0 ${r1(-h + w * .36)} ${pt(w, -h)}L${pt(w * .8, -h * .06)}Q0 ${r1(h * .16)} ${pt(-w * .8, -h * .06)}z" fill="${c[1]}"/><path d="${weave}" stroke="${c[0]}" stroke-width="${r1(h / n * .82)}" fill="none" stroke-linecap="round"/><path d="${weave}" stroke="${c[2]}" stroke-width="${r1(h / n * .2)}" fill="none" stroke-linecap="round" transform="translate(0 ${r1(-h / n * .2)})" opacity=".8"/><path d="M${pt(w * .45, -h + w * .14)}Q${pt(w * .8, -h + w * .1)} ${pt(w, -h)}L${pt(w * .8, -h * .06)}Q${pt(w * .6, h * .05)} ${pt(w * .3, h * .04)}z" fill="${c[3]}" opacity=".35"/><path d="M${pt(-w * 1.03, -h)}Q0 ${r1(-h + w * .4)} ${pt(w * 1.03, -h)}" stroke="${c[3]}" stroke-width="${r1(w * .17)}" fill="none" stroke-linecap="round"/><path d="M${pt(-w * 1.03, -h)}Q0 ${r1(-h + w * .4)} ${pt(w * 1.03, -h)}" stroke="${c[2]}" stroke-width="${r1(w * .11)}" fill="none" stroke-linecap="round" stroke-dasharray="${r1(w * .09)} ${r1(w * .1)}"/></g>`;
}
export const bow = (x, y, s, c = ['#ff8fb1', '#d9557f', '#ffc7d9'], turn = 0) => `<g${at(x, y, s, turn)}><path d="M-2 2C-8 10-14 18-20 22L-12 23-10 29C-4 22 0 12 2 4zM2 2C8 10 14 18 20 22L12 23 10 29C4 22 0 12-2 4z" fill="${c[1]}"/><path d="M0 0C-8-12-24-16-28-8-30 2-24 12-16 11-8 9-3 5 0 0z" fill="${c[0]}"/><path d="M0 0C8-12 24-16 28-8 30 2 24 12 16 11 8 9 3 5 0 0z" fill="${c[0]}"/><path d="M0 0C-8-4-18-6-24-2-22 5-10 5 0 0zM0 0C8-4 18-6 24-2 22 5 10 5 0 0z" fill="${c[1]}"/><path d="M-26-8C-22-13-14-11-8-7M26-8C22-13 14-11 8-7" stroke="${c[2]}" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="-5" y="-5.500" width="10" height="11" rx="3.500" fill="${c[0]}"/><path d="M-3-3.500C-1-4.500 1-4.500 3-3.500" stroke="${c[2]}" stroke-width="1.500" fill="none" stroke-linecap="round"/></g>`;
export const carrot = (x, y, s, turn = 0) => `<g${at(x, y, s, turn)}><path d="M0-22C-6-34-14-36-16-42-8-42-3-34 0-26-3-38-2-46 2-50 6-44 4-34 1-25 5-34 11-38 17-37 14-30 7-26 0-22z" fill="#58a63c"/><path d="M0-22C-2-34-1-44 2-50 6-44 4-34 0-22z" fill="#8dcf57"/><path d="M-10-20C-6-26 6-26 10-20 11-8 5 10 0 24-5 10-11-8-10-20z" fill="#ff8b2e"/><path d="M4-24C8-23.500 9.500-21.500 10-20 11-8 5 10 0 24 0 8 5-8 4-24z" fill="#dc6a17"/><path d="M-9-13q5 2 8 0M9-6q-5 2-7 0M-6 0q4 1.500 6 0" stroke="#b9520d" stroke-width="1.400" fill="none" stroke-linecap="round"/><path d="M-7-19C-6-21-4-22-2-22" stroke="#ffc48a" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
export const cloud = (x, y, s, c = ['#ffffff', '#dcecf7']) => `<g${at(x, y, s)}><path d="M-46 0C-58-2-58-18-44-20-44-34-24-40-14-30-6-44 20-42 22-26 36-32 50-22 44-12 56-10 54 0 44 0z" fill="${c[1]}"/><path d="M-46-3C-55-5-54-17-43-18-43-32-24-37-14-28-6-41 18-40 21-24 34-29 47-21 42-11 50-9 50-4 42-3 14-7-20-6-46-3z" fill="${c[0]}"/></g>`;
// a picket fence from x0 to x1 with its foot at y
export function fence(x0, x1, y, h, w = h * .2, c = ['#ffffff', '#cfdbe8', '#a9bacb']) {
  let a = '', b = ''; const step = w * 1.55;
  for (let x = x0; x < x1; x += step) { a += `M${pt(x, y)}V${r1(y - h * .86)}L${pt(x + w / 2, y - h)}L${pt(x + w, y - h * .86)}V${r1(y)}z`; b += `M${pt(x + w * .66, y)}V${r1(y - h * .95)}L${pt(x + w, y - h * .86)}V${r1(y)}z`; }
  return `<path d="M${pt(x0 - w, y - h * .66)}H${r1(x1)}v${r1(h * .1)}H${r1(x0 - w)}zM${pt(x0 - w, y - h * .3)}H${r1(x1)}v${r1(h * .1)}H${r1(x0 - w)}z" fill="${c[2]}"/><path d="${a}" fill="${c[0]}"/><path d="${b}" fill="${c[1]}"/>`;
}
// a tree in bloom: its foot at (x, y)
export function blossomTree(x, y, h, seed = 5, c = ['#ffb7cd', '#ff9dba', '#ffd9e4', '#e87a9e'], cls = '') {
  const R = rnd(seed), puffs = [], n = 13; for (let k = 0; k < n; k++) { const a = k / n * 6.2832 + R() * .3, q = k < 4 ? .12 : .24 + R() * .06; puffs.push([x + Math.cos(a) * h * q * 1.25, y - h * .68 + Math.sin(a) * h * q * .82, h * (.13 + R() * .05)]); }
  puffs.push([x, y - h * .7, h * .17]);
  const P = (o, k, f) => `<path d="${puffs.map(([a, b, r]) => { const q = r * k; return `M${pt(a - q + o * r, b + o * r)}a${r1(q)} ${r1(q)} 0 1 0 ${r1(2 * q)} 0a${r1(q)} ${r1(q)} 0 1 0 ${r1(-2 * q)} 0`; }).join('')}" fill="${f}"/>`;
  let dots = '', lit = ''; for (let k = 0; k < 46; k++) { const [a, b, r] = puffs[Math.floor(R() * n)], g = R() * 6.28, q = R() * r * .9, z = h * (.007 + R() * .008); const s = `M${pt(a + Math.cos(g) * q - z, b + Math.sin(g) * q)}a${r2(z)} ${r2(z)} 0 1 0 ${r2(2 * z)} 0a${r2(z)} ${r2(z)} 0 1 0 ${r2(-2 * z)} 0`; if (k % 2) dots += s; else lit += s; }
  return `<path d="M${pt(x - h * .06, y)}C${pt(x - h * .02, y - h * .12)} ${pt(x - h * .03, y - h * .28)} ${pt(x - h * .1, y - h * .5)}L${pt(x - h * .06, y - h * .52)}C${pt(x - h * .02, y - h * .42)} ${pt(x, y - h * .38)} ${pt(x + h * .005, y - h * .36)}C${pt(x + h * .02, y - h * .44)} ${pt(x + h * .08, y - h * .5)} ${pt(x + h * .12, y - h * .56)}L${pt(x + h * .15, y - h * .53)}C${pt(x + h * .08, y - h * .42)} ${pt(x + h * .045, y - h * .3)} ${pt(x + h * .04, y - h * .2)}C${pt(x + h * .04, y - h * .1)} ${pt(x + h * .06, y - h * .04)} ${pt(x + h * .08, y)}z" fill="#8a5a43"/><path d="M${pt(x + h * .01, y)}C${pt(x + h * .02, y - h * .14)} ${pt(x + h * .02, y - h * .24)} ${pt(x + h * .04, y - h * .34)}L${pt(x + h * .055, y - h * .31)}C${pt(x + h * .03, y - h * .18)} ${pt(x + h * .05, y - h * .06)} ${pt(x + h * .08, y)}z" fill="#653d2c"/><g${cls ? ` class="${cls}"` : ''}>${P(.16, 1, c[3])}${P(0, 1, c[1])}${P(-.14, .82, c[0])}${P(-.34, .42, c[2])}<path d="${dots}" fill="${c[3]}"/><path d="${lit}" fill="#fff"/></g>`;
}
// a hot air balloon that is a painted egg: 0 0 is the foot of its basket
export function eggBalloon(i, x, y, h, d, cls = '') {
  const b = h * .13;
  return `<g${at(x, y)}><g${cls ? ` class="${cls}"` : ''}><path d="M${pt(-b * .8, -b)}L${pt(-h * .2, -h * .42)}M${pt(b * .8, -b)}L${pt(h * .2, -h * .42)}M${pt(-b * .3, -b)}L${pt(-h * .07, -h * .36)}M${pt(b * .3, -b)}L${pt(h * .07, -h * .36)}" stroke="#7d5a3a" stroke-width="${r1(Math.max(.6, h * .008))}"/>${egg(i, 0, -h * .67, h * .33, d)}<path d="M${pt(-b, -b)}h${r1(b * 2)}l${pt(-b * .18, b)}h${r1(-b * 1.64)}z" fill="#c08848"/><path d="M${pt(b * .3, -b)}h${r1(b * .7)}l${pt(-b * .18, b)}h${r1(-b * .6)}z" fill="#8c5a26"/><path d="M${pt(-b * 1.1, -b)}h${r1(b * 2.2)}" stroke="#f0c88c" stroke-width="${r1(b * .24)}" stroke-linecap="round"/><path d="M${pt(-b * .9, -b * .55)}h${r1(b * 1.8)}" stroke="#8c5a26" stroke-width="${r1(b * .1)}"/></g></g>`;
}
export function windmill(x, y, h, cls = '') {
  const w = h * .17, sail = k => `<g transform="rotate(${k * 90 + 20})"><path d="M${pt(-h * .012, 0)}L${pt(-h * .008, -h * .46)}H${r1(h * .008)}L${pt(h * .012, 0)}z" fill="#7d5a3a"/><path d="M${pt(h * .008, -h * .1)}H${r1(h * .1)}V${r1(-h * .45)}H${r1(h * .008)}z" fill="#fff8ea"/><path d="M${pt(h * .008, -h * .1)}H${r1(h * .1)}M${pt(h * .008, -h * .19)}H${r1(h * .1)}M${pt(h * .008, -h * .28)}H${r1(h * .1)}M${pt(h * .008, -h * .37)}H${r1(h * .1)}M${pt(h * .008, -h * .45)}H${r1(h * .1)}V${r1(-h * .1)}M${pt(h * .054, -h * .1)}V${r1(-h * .45)}" stroke="#c9a77c" stroke-width="${r1(h * .008)}" fill="none"/></g>`;
  return `<g${at(x, y)}><path d="M${pt(-w, 0)}L${pt(-w * .62, -h * .62)}H${r1(w * .62)}L${pt(w, 0)}z" fill="#fff4e0"/><path d="M${pt(w * .3, 0)}L${pt(w * .18, -h * .62)}H${r1(w * .62)}L${pt(w, 0)}z" fill="#dcc7a6"/><path d="M${pt(-w * .76, -h * .6)}C${pt(-w * .6, -h * .8)} ${pt(w * .6, -h * .8)} ${pt(w * .76, -h * .6)}z" fill="#d9574f"/><path d="M${pt(w * .2, -h * .745)}C${pt(w * .5, -h * .72)} ${pt(w * .68, -h * .66)} ${pt(w * .76, -h * .6)}H${r1(w * .24)}z" fill="#a83c38"/><path d="M${pt(-w * .86, -h * .3)}H${r1(w * .86)}" stroke="#c9a77c" stroke-width="${r1(h * .02)}"/><path d="M${pt(-w * .28, 0)}v${r1(-h * .15)}a${r1(w * .28)} ${r1(w * .28)} 0 0 1 ${r1(w * .56)} 0v${r1(h * .15)}z" fill="#8a5a36"/><path d="M${pt(-w * .2, -h * .4)}h${r1(w * .4)}v${r1(-h * .09)}h${r1(-w * .4)}z" fill="#5f86a8"/><path d="M0 ${r1(-h * .4)}v${r1(-h * .09)}M${pt(-w * .2, -h * .445)}h${r1(w * .4)}" stroke="#fff8ea" stroke-width="${r1(h * .008)}"/><g transform="translate(0 ${r1(-h * .64)})"><g${cls ? ` class="${cls}"` : ''}>${[0, 1, 2, 3].map(sail).join('')}</g><circle r="${r1(h * .022)}" fill="#5b3d26"/></g></g>`;
}

// ---------- the same drawings on a canvas ----------
// A drawing as a function draw(c). Knows the parts used above: g, path, circle, ellipse, rect, clipPath.
export function onCanvas(svg) {
  const root = { k: [] }, st = [root], clip = {};
  for (const m of svg.matchAll(/<(\/?)(\w+)((?:\s[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (m[1]) { st.pop(); continue; }
    const a = {}; for (const q of m[3].matchAll(/([\w:-]+)="([^"]*)"/g)) a[q[1]] = q[2];
    const e = { t: m[2], a, k: [] }, n = (x, d = 0) => a[x] === undefined ? d : +a[x];
    if (e.t === 'path') e.p = new Path2D(a.d);
    else if (e.t === 'circle' || e.t === 'ellipse') { e.p = new Path2D(); e.p.ellipse(n('cx'), n('cy'), n('r', n('rx')), n('r', n('ry')), 0, 0, 6.2832); }
    else if (e.t === 'rect') { e.p = new Path2D(); if (a.rx) e.p.roundRect(n('x'), n('y'), n('width'), n('height'), +a.rx); else e.p.rect(n('x'), n('y'), n('width'), n('height')); }
    if (a.transform) e.m = [...a.transform.matchAll(/(\w+)\(([^)]*)\)/g)].map(q => [q[1], q[2].trim().split(/[\s,]+/).map(Number)]);
    st[st.length - 1].k.push(e); if (e.t === 'clipPath') clip[a.id] = e; if (!m[4]) st.push(e);
  }
  const go = (c, e, s) => {
    if (e.t === 'clipPath' || e.t === 'defs') return;
    const a = e.a || {}; c.save();
    (e.m || []).forEach(([f, v]) => { if (f === 'translate') c.translate(v[0], v[1] || 0); else if (f === 'scale') c.scale(v[0], v.length > 1 ? v[1] : v[0]); else if (f === 'matrix') c.transform(...v); else if (f === 'rotate') { c.translate(v[1] || 0, v[2] || 0); c.rotate(v[0] * Math.PI / 180); c.translate(-(v[1] || 0), -(v[2] || 0)); } });
    if (a.opacity) c.globalAlpha *= +a.opacity;
    const id = /url\(#([^)]+)\)/.exec(a['clip-path'] || ''); if (id && clip[id[1]]) c.clip(clip[id[1]].k[0].p);
    const S = { fill: a.fill || s.fill, stroke: a.stroke || s.stroke, w: a['stroke-width'] ? +a['stroke-width'] : s.w };
    if (e.p) {
      if (S.fill !== 'none') { c.fillStyle = S.fill; c.fill(e.p); }
      if (S.stroke !== 'none') { c.strokeStyle = S.stroke; c.lineWidth = S.w; c.setLineDash(a['stroke-dasharray'] ? a['stroke-dasharray'].split(' ').map(Number) : []); c.stroke(e.p); }
    }
    e.k.forEach(k => go(c, k, S)); c.restore();
  };
  return c => { c.lineCap = c.lineJoin = 'round'; root.k.forEach(k => go(c, k, { fill: 'none', stroke: 'none', w: 1 })); };
}
// Pictures drawn once for each size and stamped many times. put(c, key, [left, top, width, height], () => svg, x, y, turn, sx, sy)
export function stamps() {
  let pics = {}, count = 0;
  const S = {
    D: 1,
    put(c, key, box, svg, x, y, turn, sx, sy = sx) {
      const k = Math.max(.2, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) * S.D * 4) / 4), id = key + ':' + k; let s = pics[id];
      if (!s) {
        if (++count > 400) { pics = {}; count = 1; }
        s = pics[id] = document.createElement('canvas'); s.width = Math.max(1, Math.ceil(box[2] * k)); s.height = Math.max(1, Math.ceil(box[3] * k));
        const g = s.getContext('2d'); g.scale(k, k); g.translate(-box[0], -box[1]); onCanvas(svg())(g);
      }
      c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(sx, sy); c.drawImage(s, ...box); c.restore();
    },
  };
  return S;
}
