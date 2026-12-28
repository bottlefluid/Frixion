// How March's Seasonal Pass looks (Overgrown): the drawings. The styles are in season-overgrown.css (.sp-overgrown).
// season-view.js loads both when the server says this pass is on (season.look), and takes LOOK in place of its own:
//   scene()  the picture at the top       air  goes over it, in place of the snow
//   badge    the level's picture          ms   on top of a milestone's square
// The gate grows over when the page opens: --a is when a piece starts, --b how long a vine takes, --og how long ago the
// page was opened (it's drawn again after every claim, and then goes on from there).
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const r1 = v => Math.round(v * 10) / 10;
const pt = (x, y) => r1(x) + ' ' + r1(y);
const sec = v => Math.round(v * 100) / 100 + 's';

// ---------- lines ----------
function smooth(p) {
  let d = 'M' + pt(...p[0]);
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; d += `C${pt(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} ${pt(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} ${pt(...c)}`; }
  return d;
}
// n points spread evenly over that line, each with the direction it runs in
function along(p, n) {
  const raw = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; for (let j = 0; j < 20; j++) { const t = j / 20, q = t * t, k = q * t; raw.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * q + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * k))); } }
  raw.push(p[p.length - 1]);
  const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const out = [], all = L[L.length - 1];
  for (let k = 0, i = 0; k < n; k++) { const s = n === 1 ? all / 2 : all * k / (n - 1); while (i < raw.length - 2 && L[i + 1] < s) i++; const t = (s - L[i]) / (L[i + 1] - L[i] || 1), a = raw[i], b = raw[i + 1]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  return out;
}

// ---------- plants ----------
const ivy = (id, a, b) => `<g id="${id}"><path d="M0 0C-2 .8-5 1-6.4-.8-5.6-2.6-6-4-8.4-5.4-5.8-6-4.4-7-4-8.8-2.4-8.8-1-10 0-13.4 1-10 2.4-8.8 4-8.8 4.4-7 5.8-6 8.4-5.4 6-4 5.6-2.6 6.4-.8 5 1 2 .8 0 0z" fill="${a}"/><path d="M0 0V-13.4C1-10 2.4-8.8 4-8.8 4.4-7 5.8-6 8.4-5.4 6-4 5.6-2.6 6.4-.8 5 1 2 .8 0 0z" fill="${b}"/><path d="M0 1.6V-10M0-3L-5.4-4.8M0-3L5.4-4.8M0-1L-3.8-.6M0-1L3.8-.6" stroke="#1f3a1c" stroke-width=".7" fill="none"/></g>`;
const PETAL = 'M0 0C-4.6-2.1-4.6-7 0-6.7 4.6-7 4.6-2.1 0 0z';
const flower = (id, a, b) => { let p = '', q = ''; for (let i = 0; i < 5; i++) { p += `<path d="${PETAL}" transform="rotate(${i * 72})"/>`; q += `<path d="M0 0C-1.5-1.2-1.5-3.9 0-3.7 1.5-3.9 1.5-1.2 0 0z" transform="rotate(${i * 72})"/>`; } return `<g id="${id}"><g fill="${a}" stroke="#6b4a2a" stroke-width=".8">${p}</g><g fill="${b}">${q}</g><circle r="1.9" fill="#e9b949"/><circle cx="-.6" cy="-.6" r=".7" fill="#ffe39a"/></g>`; };
const FERN = (() => { let a = '', b = ''; for (let i = 0; i < 13; i++) { const y = -6 - i * 3, l = 11 * Math.pow(Math.sin(Math.PI * (i + 2.5) / 16), .8); a += `M0 ${y}Q${r1(-l / 2)} ${r1(y - 3.6)} ${r1(-l)} ${r1(y - 3.2)}Q${r1(-l / 2)} ${y + 1} 0 ${y + 1.5}z`; b += `M0 ${y}Q${r1(l / 2)} ${r1(y - 3.6)} ${r1(l)} ${r1(y - 3.2)}Q${r1(l / 2)} ${y + 1} 0 ${y + 1.5}z`; } return [a, b]; })();
const fern = (id, a, b, v) => `<g id="${id}"><path d="${FERN[0]}" fill="${a}"/><path d="${FERN[1]}" fill="${b}"/><path d="M0 1V-45" stroke="${v}" stroke-width="1.3" fill="none"/></g>`;
// something that pops up at (x, y) at second a
const pop = (id, x, y, turn, s, a) => `<g transform="translate(${pt(x, y)})rotate(${Math.round(turn)})scale(${Math.round(s * 100) / 100})"><use href="#${id}" class="og-l" style="--a:${sec(a)}"/></g>`;
// a vine that starts at second at and takes dur seconds; a flower in place of every nth leaf
function vine(p, { n = 8, s0 = 1, s1 = .5, seed = 3, w = 3, every = 0, fs = .8, at = 0, dur = 2, cls = '' }) {
  const R = rnd(seed), P = along(p, n + 2).slice(1), d = smooth(p);
  let leaves = '', bloom = '';
  P.forEach(([x, y, a], i) => {
    const k = i / (P.length - 1), s = s0 + (s1 - s0) * k, side = i === P.length - 1 ? 0 : i % 2 ? 1 : -1, when = at + dur * k * .95;
    if (every && i % every === every - 1) bloom += pop(i % (every * 2) < every ? 'svo-f' : 'svo-g', x, y, R() * 72, fs * (1 - k * .25), when + 1.1 + R() * .8);
    else leaves += pop('svo-' + 'abca'[i % 4], x, y, a * 57.3 + 90 + side * (58 + (R() - .5) * 20), s * (.85 + R() * .3), when);
  });
  return `<g class="og-v ${cls}" style="--b:${sec(dur)}"><path class="og-s" pathLength="1" style="--a:${sec(at)}" d="${d}" stroke="#2f4a20" stroke-width="${w}"/><path class="og-s" pathLength="1" style="--a:${sec(at)}" d="${d}" stroke="#6d8f3c" stroke-width="${r1(w * .3)}"/>${leaves}${bloom}</g>`;
}
// moss along a line, as rows of round dots; it spreads from its first point
function moss(p, th, seed, at = 0, c = ['#2b5122', '#477c31', '#9ccc58']) {
  const R = rnd(seed), up = h => { const P = along(p, p.length); return smooth(P.map(([x, y, a]) => [x + Math.sin(a) * h, y - Math.cos(a) * h])); }, dash = (m, l) => Array.from({ length: l }, () => `0 ${r1(m * (.7 + R() * .7))}`).join(' ');
  return `<g class="og-m" style="--a:${sec(at)};transform-origin:${r1(p[0][0])}px ${r1(p[0][1])}px"><path d="${smooth(p)}" stroke="${c[0]}" stroke-width="${r1(th * 1.3)}"/><path d="${up(th * .55)}" stroke="${c[0]}" stroke-width="${r1(th * 1.5)}" stroke-dasharray="${dash(th * 1.15, 5)}"/><path d="${up(th * .85)}" stroke="${c[1]}" stroke-width="${r1(th * .85)}" stroke-dasharray="${dash(th * 1.5, 5)}"/><path d="${up(th * 1.05)}" stroke="${c[2]}" stroke-width="${r1(th * .36)}" stroke-dasharray="${dash(th * 1.7, 6)}"/></g>`;
}
const grass = (x0, x1, y, h, step, R) => { let d = ''; for (let x = x0; x < x1; x += step * (.6 + R() * .8)) { const l = h * (.5 + R() * .7), k = (R() - .5) * h * .7; d += `M${pt(x, y)}q${pt(k * .1, -l * .6)} ${pt(k, -l)}`; } return d; };
const trunk = (x, y, w, top, lean, R) => { const q = () => (R() - .5) * w * .2; return `M${pt(x - w * 1.5, y)}C${pt(x - w * .7, y - w * .4)} ${pt(x - w * .52, y - w * 1.4)} ${pt(x - w * .46 + q(), y - w * 3)}S${pt(x - w * .4 + lean, y - (y - top) * .6)} ${pt(x - w * .36 + lean, top)}H${r1(x + w * .36 + lean)}C${pt(x + w * .4 + lean, y - (y - top) * .6)} ${pt(x + w * .5 + q(), y - w * 3)} ${pt(x + w * .5, y - w * 1.5)}S${pt(x + w * .8, y - w * .3)} ${pt(x + w * 1.6, y)}z`; };

// ---------- stone ----------
const STONE = ['#6d7466', '#7b8273', '#5c6356'];
function block(x, y, w, h, R) {
  const j = Math.min(w, h) * .16, q = () => j * (.3 + R()), a = q(), b = q(), e = q(), g = q();
  return { d: `M${pt(x + a, y + R())}L${pt(x + w - b, y + R())}L${pt(x + w - R(), y + b)}L${pt(x + w - R(), y + h - e)}L${pt(x + w - e, y + h - R())}L${pt(x + g, y + h - R())}L${pt(x + R(), y + h - g)}L${pt(x + R(), y + a)}z`, top: `M${pt(x + a, y + 1)}L${pt(x + w - b - 1, y + 1)}M${pt(x + 1, y + a)}V${r1(y + h * .7)}`, low: `M${pt(x + g + 1, y + h - 1)}H${r1(x + w - e)}L${pt(x + w - 1, y + h - e)}V${r1(y + b + h * .2)}` };
}
const crack = (x, y, l, a, R) => { let d = `M${pt(x, y)}`; for (let i = 0; i < 3; i++) { a += (R() - .5) * 1.5; x += Math.cos(a) * l / 3; y += Math.sin(a) * l / 3; d += `L${pt(x, y)}`; } return d; };
// many stones as five paths
function pile(R) {
  const g = ['', '', '']; let hi = '', lo = '', all = '';
  return { add(d, top, low) { g[Math.floor(R() * 3)] += d; all += d; hi += top; lo += low; }, svg: () => `<path d="${all}" fill="#141b13" stroke="#141b13" stroke-width="2.4"/>${g.map((d, i) => `<path d="${d}" fill="${STONE[i]}"/>`).join('')}<path d="${hi}" stroke="#aeb59e" stroke-width="1.1"/><path d="${lo}" stroke="#2d342b" stroke-width="1"/>` };
}
// an arch with its floor at 0 0: ri inside, th thick, posts ph high, n wedges
function arch(ri, th, ph, n, rows, seed) {
  const R = rnd(seed), S = pile(R), cy = -ph, ro = ri + th, P = (r, a) => pt(Math.sin(a) * r, cy - Math.cos(a) * r);
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { const h = ph / rows, y = -(i + 1) * h, j = () => (R() - .5) * th * .12, x = s < 0 ? -ro + j() : ri + j(), w = th + j(), b = block(x, y + .4, w, h - .8, R); S.add(b.d, b.top, b.low + (R() < .4 ? crack(x + w * (.3 + R() * .4), y + 1, h * .7, 1.3, R) : '')); }
  for (let i = 0; i < n; i++) { const g = Math.PI / n, a = -Math.PI / 2 + i * g + .012, b = a + g - .024, key = i === (n - 1) / 2, o = ro + (key ? th * .28 : (R() - .3) * th * .14), q = ri - (key ? th * .14 : R() * th * .05), m = (a + b) / 2; S.add(`M${P(q, a)}L${P(o * .985, a)}L${P(o, a + .03)}L${P(o, m)}L${P(o, b - .03)}L${P(o * .985, b)}L${P(q, b)}L${P(q, m)}z`, `M${P(o - 1.4, a + .04)}L${P(o - 1.4, m)}L${P(o - 1.4, b - .04)}`, `M${P(q + 1.2, a + .04)}L${P(q + 1.2, m)}L${P(q + 1.2, b - .04)}`); }
  return S.svg();
}
// what's left of a wall: tops = how many rows stand, from left to right
function wall(x0, y0, bw, bh, tops, seed) {
  const R = rnd(seed), S = pile(R);
  for (let r = 0; r < Math.max(...tops); r++) for (let i = 0; i < tops.length; i++) { if (tops[i] <= r) continue; const off = r % 2 ? bw * .5 : 0, w = bw * (.92 + R() * .06), b = block(x0 + i * bw + (tops[i + 1] > r || !off ? off : 0), y0 - (r + 1) * bh, w, bh - 1, R); S.add(b.d, b.top, b.low + (R() < .22 ? crack(x0 + i * bw + off + w * .5, y0 - (r + 1) * bh + 1, bh * .8, 1.3, R) : '')); }
  return S.svg();
}
// a broken column, its foot at (x, y)
const column = (x, y, w, h) => { let fl = ''; for (let i = 1; i < 6; i++) fl += `M${r1(x - w / 2 + i * w / 6)} ${y - 12}V${r1(y - h + 4 + (i % 2) * 5)}`; return `<path d="M${x - w / 2 - 9} ${y}v-7h4v-6h${w + 10}v6h4v7z" fill="#5c6356" stroke="#141b13" stroke-width="1.8"/><path d="M${x - w / 2} ${y - 12}V${y - h + 8}l${r1(w * .2)}-7 ${r1(w * .15)} 6 ${r1(w * .25)}-9 ${r1(w * .2)} 5 ${r1(w * .2)}-3V${y - 12}z" fill="#767d6e" stroke="#141b13" stroke-width="1.8"/><path d="M${r1(x + w * .18)} ${y - 12}V${y - h + 2}L${r1(x + w / 2)} ${y - h}V${y - 12}z" fill="#4b5247"/><path d="${fl}" stroke="#3a4137" stroke-width="2"/><path d="M${r1(x - w / 2 + 2)} ${y - 14}V${y - h + 10}M${x - w / 2 - 3} ${y - 12}h${w * .6}" stroke="#b3baa2" stroke-width="1.4"/>`; };

let opened = -1e9, seen = -1e9;
function gateScene() {
  const now = performance.now(), R = rnd(29);
  if (now - seen > 600000) opened = now;
  seen = now;
  const ago = (now - opened) / 1000, grow = ago < 11;
  const far = [[640, 20], [716, 28], [800, 18], [880, 26], [944, 16], [1012, 22], [1360, 20], [1432, 26], [1500, 18]].map(([x, w]) => trunk(x, 296, w, -4, (R() - .5) * 26, R)).join(''), dim = [[60, 22], [170, 30], [290, 20], [400, 27], [520, 22]].map(([x, w]) => trunk(x, 300, w, -4, (R() - .5) * 26, R)).join('');
  const rays = [[1010, 40], [1100, 34], [1190, 46], [1280, 30], [1370, 40]].map(([x, w]) => `M${x - w * .5}-4L${x + w * .5}-4L${r1((x - 1180) * 1.9 + 1180 + w)} 320L${r1((x - 1180) * 1.9 + 1180 - w)} 320z`).join('');
  let steps = ''; for (let k = 0; k < 3; k++) { const w = 92 + k * 26, y = k * 6.5; steps += `<path d="M${-w / 2} ${y}h${w}l5 6.5h${-w - 10}z" fill="${['#656c5a', '#727a66', '#7f8772'][k]}" stroke="#141b13" stroke-width="1"/><path d="M${2 - w / 2} ${y + 1.2}h${w - 4}" stroke="#c3cbae" stroke-width=".9" opacity="${.35 + k * .15}"/>`; }
  let bark = ''; for (let i = 0; i < 13; i++) { const u = (i + .5) / 13 - .5, a = 300 - R() * 200, l = 40 + R() * 80; bark += `M${pt(1546 + u * 66, a)}q${pt((R() - .5) * 16, -l / 2)} ${pt(-3, -l)}`; }
  const V = (p, o) => vine(p, o);
  // the gate, in units of its own (0 0 is the middle of its floor)
  const gate = `<g transform="translate(1180 300)scale(1.94)"><path d="M-39 0V-66a39 39 0 0 1 78 0V0z" fill="url(#svo-s)"/><path d="M-39 0V-34c9-9 17-3 23-10 8-10 20-4 26-12 8-8 20-3 29-6V0z" fill="#b9bb62" opacity=".85"/><path d="M-39 0v-19c12-7 25 2 38-4s27-8 40-3V0z" fill="#6f9143"/><path d="M-7 0c1-12 6-18 10-25 2 9 7 15 9 25z" fill="#f8ebb8"/><path d="M-27-19v-6M20-19v-8M29-18v-5" stroke="#4a3a1e" stroke-width="1.6"/><path d="M-32-28a5 5 0 1 1 10 0 4 4 0 0 1-3 4h-4a4 4 0 0 1-3-4zM14-31a6 6 0 1 1 12 0 5 5 0 0 1-4 5h-4a5 5 0 0 1-4-5zM25-25a4 4 0 1 1 8 0 3 3 0 0 1-2 3h-4a3 3 0 0 1-2-3z" fill="#557a2f"/><path d="M-30-30a3.5 3.5 0 0 1 5-2M16-33a4 4 0 0 1 6-3M27-27a3 3 0 0 1 4-1" stroke="#8db04c" stroke-width="1.6"/><g class="og-g"><path d="M-39 0V-66a39 39 0 0 1 78 0V0z" fill="url(#svo-l)"/></g>${steps}${arch(39, 21, 66, 9, 5, 5)}<path d="M0-120.5l4.2 6.5-4.2 6.5-4.2-6.5z" fill="none" stroke="#3a4137" stroke-width="1.6"/><g class="og-r"><circle cy="-114" r="15" fill="url(#svo-h)"/><path d="M0-120.5l4.2 6.5-4.2 6.5-4.2-6.5z" fill="none" stroke="#f0a92e" stroke-width="2.6"/><path d="M0-120.5l4.2 6.5-4.2 6.5-4.2-6.5z" fill="none" stroke="#fff3c0" stroke-width="1"/></g>`
    + moss([[-59, -52], [-56, -82], [-40, -107], [-16, -122]], 3.6, 4, 2.2) + moss([[40, -66], [50, -66.5], [60, -66]], 2.6, 14, 2.8) + moss([[-62, 0], [-50, -1], [-38, 0]], 4, 9, 1) + moss([[38, 0], [50, -1], [63, 0]], 4, 19, 1.2)
    + V([[70, 2], [62, -20], [66, -44], [58, -66], [54, -86], [38, -108], [16, -122], [-6, -125], [-28, -116]], { n: 28, s0: 1.05, s1: .6, seed: 8, w: 3.4, every: 6, fs: .85, at: .3, dur: 4.4 })
    + V([[-66, 2], [-58, -14], [-63, -30], [-56, -44], [-62, -60], [-56, -80], [-42, -100]], { n: 18, s0: .95, s1: .5, seed: 11, w: 2.8, every: 6, fs: .75, at: .7, dur: 3.6 })
    + V([[30, -112], [33, -98], [28, -84], [32, -70]], { n: 8, s0: .75, s1: .4, seed: 4, w: 1.6, every: 4, fs: .6, at: 3.4, dur: 1.4 }) + V([[-22, -107], [-25, -92], [-21, -80]], { n: 6, s0: .7, s1: .4, seed: 14, w: 1.6, at: 4.2, dur: 1.2 }) + '</g>';
  // an owl that sleeps on the wall and opens its eyes now and then
  const owl = `<g transform="translate(1036 235)scale(1.15)"><path d="M-9 0C-13-8-12-20-8.5-24L-9.5-29-4.5-26.5Q0-28 4.5-26.5L9.5-29 8.5-24C12-20 13-8 9 0z" fill="#6b5232" stroke="#1a140a" stroke-width="1.5"/><path d="M-5-1C-7-7-6-13 0-14 6-13 7-7 5-1z" fill="#c9a970"/><path d="M-2.5-9l2.5 1.5L2.5-9M-3.5-5.5l3.5 1.8 3.5-1.8" stroke="#6b5232" stroke-width="1"/><circle cx="-4" cy="-19" r="4.3" fill="#d9bf8c"/><circle cx="4" cy="-19" r="4.3" fill="#d9bf8c"/><path d="M-1.5-17L0-14 1.5-17z" fill="#e9b949"/><path d="M-6.5-18.5q2.5 2 5 0M1.5-18.5q2.5 2 5 0" stroke="#1a140a" stroke-width="1.3"/><g class="og-o"><circle cx="-4" cy="-19" r="3.2" fill="#ffd35c"/><circle cx="4" cy="-19" r="3.2" fill="#ffd35c"/><circle cx="-4" cy="-19" r="1.6" fill="#1a140a"/><circle cx="4" cy="-19" r="1.6" fill="#1a140a"/></g><path d="M-4 0v3M-1.5 0v3M2 0v3M4.5 0v3" stroke="#e9b949" stroke-width="1.5"/></g>`;
  const ferns = [[846, 330, 1.3, -14, 1.1], [872, 334, 1.7, 10, .8], [1010, 332, 1.2, -18, 1.4], [1036, 335, 1.5, 12, 1], [1330, 334, 1.4, -10, 1.2], [1356, 336, 1.1, 20, 1.6], [1452, 338, 1.8, -16, .9], [1486, 338, 1.4, 14, 1.3]].map(([x, y, s, a, w], i) => pop(i % 3 ? 'svo-n' : 'svo-m', x, y, a, s, w)).join('');
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs>${ivy('svo-a', '#6aa53f', '#4b8233')}${ivy('svo-b', '#4f8d36', '#336426')}${ivy('svo-c', '#a5d160', '#6aa53f')}${flower('svo-f', '#fff6e0', '#f3b7c0')}${flower('svo-g', '#ffe9b0', '#e9a93a')}${fern('svo-m', '#5f9a3a', '#3f7a2e', '#1c3a16')}${fern('svo-n', '#3a6b2b', '#274f1f', '#132a0f')}
    <linearGradient id="svo-k" x2="0" y2="1"><stop stop-color="#0b1a14"/><stop offset=".6" stop-color="#1d4029"/><stop offset="1" stop-color="#39613a"/></linearGradient><radialGradient id="svo-w"><stop stop-color="#ffe08a" stop-opacity=".8"/><stop offset=".45" stop-color="#c9b45a" stop-opacity=".34"/><stop offset="1" stop-color="#7fa04a" stop-opacity="0"/></radialGradient><linearGradient id="svo-s" x2="0" y2="1"><stop stop-color="#f3dd95"/><stop offset="1" stop-color="#e3c76f"/></linearGradient><radialGradient id="svo-l" cy=".45"><stop stop-color="#fffbe0"/><stop offset="1" stop-color="#ffe39a" stop-opacity="0"/></radialGradient><radialGradient id="svo-h"><stop stop-color="#ffcf5c" stop-opacity=".85"/><stop offset="1" stop-color="#f0a92e" stop-opacity="0"/></radialGradient><linearGradient id="svo-r" x2="0" y2="1"><stop stop-color="#fff0b8" stop-opacity=".26"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient><linearGradient id="svo-t" x2="1"><stop stop-color="#33281a"/><stop offset=".4" stop-color="#4a3a24"/><stop offset="1" stop-color="#1d160d"/></linearGradient></defs>
    <path d="M0 0H1600V340H0z" fill="url(#svo-k)"/><ellipse cx="1180" cy="190" rx="360" ry="240" fill="url(#svo-w)"/><path d="${dim}" fill="#10271a"/><path d="${far}" fill="#173422"/><path d="${rays}" fill="url(#svo-r)"/>
    <path d="M0 296C200 280 420 300 640 290S1000 282 1180 292 1460 284 1600 292V340H0z" fill="#1d3b21"/>
    ${wall(1300, 306, 34, 18, [5, 5, 4, 5, 3, 2], 17)}${wall(962, 306, 32, 18, [1, 2, 4, 3], 27)}${column(912, 312, 36, 132)}
    <path d="M1010 322c-2-12 6-19 17-19s20 7 20 19z" fill="#5c6356" stroke="#141b13" stroke-width="1.8"/><path d="M1016 312c3-5 9-7 15-6" stroke="#aeb59e" stroke-width="1.5"/>
    ${gate}${owl}
    ${moss([[1300, 217], [1336, 215], [1366, 217]], 4, 21, 2)}${moss([[1370, 234], [1398, 232], [1430, 236]], 3.5, 23, 2.4)}${moss([[1438, 254], [1468, 252], [1500, 271]], 3.5, 25, 2.8)}${moss([[962, 288], [992, 286], [1000, 270], [1026, 268]], 3.5, 27, 1.8)}${moss([[1030, 235], [1056, 233]], 3.5, 31, 2.6)}${moss([[896, 188], [912, 182], [928, 188]], 3, 33, 3)}
    ${V([[930, 312], [922, 284], [902, 262], [922, 238], [904, 212], [918, 184]], { n: 16, s0: 1.7, s1: 1, seed: 41, w: 4.5, every: 5, fs: 1.3, at: .5, dur: 3.4 })}${V([[1346, 308], [1352, 280], [1340, 254], [1350, 228], [1338, 206]], { n: 13, s0: 1.7, s1: 1, seed: 45, w: 4.5, every: 6, fs: 1.3, at: .9, dur: 3 })}${V([[1462, 306], [1470, 284], [1456, 262], [1464, 244]], { n: 9, s0: 1.6, s1: .9, seed: 47, w: 4, every: 5, fs: 1.2, at: 1.4, dur: 2.4 })}
    <path d="${trunk(1546, 322, 72, -6, -6, R)}M1530 40C1470 26 1420 44 1350 18 1330 10 1310 12 1290 2L1306-6C1370 6 1440 8 1530-6z" fill="#140f08" stroke="#140f08" stroke-width="4"/><path d="${trunk(1546, 322, 72, -6, -6, R)}M1530 40C1470 26 1420 44 1350 18 1330 10 1310 12 1290 2L1306-6C1370 6 1440 8 1530-6z" fill="url(#svo-t)"/><path d="${bark}" stroke="#6b5636" stroke-width="2.2" opacity=".7"/>${moss([[1514, 180], [1518, 236], [1500, 284], [1446, 318]], 6, 51, 1)}${moss([[1520, 18], [1450, 16], [1390, 14], [1336, 6]], 5, 53, 1.6)}
    ${[[1330, 14, 62, 3.2, 1], [1392, 26, 92, 2.8, 0], [1452, 34, 70, 2.4, 1]].map(([x, y, l, at, e], i) => `<g class="og-h" style="transform-origin:${x}px ${y}px;animation-delay:-${i * 2.3}s">${V([[x, y], [x + 7, y + l * .35], [x - 5, y + l * .7], [x + 4, y + l]], { n: Math.round(l / 9), s0: 1.5, s1: .8, seed: 61 + i, w: 3, every: 4 + e, fs: 1.1, at, dur: 1.8 })}</g>`).join('')}${V([[1580, 330], [1540, 290], [1566, 240], [1530, 190], [1556, 140], [1528, 92]], { n: 20, s0: 2, s1: 1.2, seed: 71, w: 5.5, every: 6, fs: 1.5, at: .2, dur: 4 })}
    ${ferns}<path d="M0 322C260 310 520 326 800 318S1240 324 1600 318V340H0z" fill="#13291a"/><path d="${grass(-4, 1604, 341, 26, 6, R)}" stroke="#0e2013" stroke-width="3"/><path d="${grass(760, 1604, 342, 17, 10, R)}" stroke="#3f7a2e" stroke-width="2.2"/>
    ${[[826, 326, 1.2], [902, 330, 1], [968, 328, 1.3], [1082, 331, 1.1], [1284, 330, 1.3], [1406, 331, 1.1], [1430, 328, .9], [1520, 330, 1.3]].map(([x, y, s], i) => `<path class="og-l" style="--a:${sec(3 + i * .3)};transform-origin:${x}px 342px" d="M${x} ${y}v14" stroke="#3f7a2e" stroke-width="2"/>` + pop(i % 3 ? 'svo-f' : 'svo-g', x, y, i * 19, s, 3.4 + i * .3)).join('')}</svg>`;
}

// a round stone with a wreath of leaves around it; the level stands in the middle
const badge = (() => {
  let leaves = '', R = rnd(7);
  for (let i = 0; i < 22; i++) { const g = 200 + i * 320 / 21 - 180, a = g * Math.PI / 180, side = i < 11 ? -1 : 1; leaves += `<use href="#svo-bl${i % 3 ? '' : 'd'}" transform="translate(${pt(50 + Math.sin(a) * 41, 50 - Math.cos(a) * 41)})rotate(${Math.round(g + side * -1 * (52 + R() * 26) + 180 * 0)})scale(${r1(.75 + R() * .3)})"/>`; }
  const leaf = (id, a, b) => `<g id="${id}"><path d="M0 0C-5-2.6-5.4-8.6 0-14 5.4-8.6 5-2.6 0 0z" fill="${a}"/><path d="M0 0V-14C5.4-8.6 5-2.6 0 0z" fill="${b}"/><path d="M0 1V-11" stroke="#1f3a1c" stroke-width=".7" fill="none"/></g>`;
  const f = (x, y, s) => `<g transform="translate(${x} ${y})scale(${s})">${[0, 1, 2, 3, 4].map(i => `<path d="${PETAL}" transform="rotate(${i * 72})" fill="#fff6e0" stroke="#6b4a2a" stroke-width=".8"/>`).join('')}<circle r="2" fill="#e9b949"/></g>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>${leaf('svo-bl', '#8dc449', '#5f9a3a')}${leaf('svo-bld', '#4b8233', '#2f5a26')}<linearGradient id="svo-bs" x2=".4" y2="1"><stop stop-color="#a9b09a"/><stop offset="1" stop-color="#4f5649"/></linearGradient></defs><circle cx="50" cy="50" r="42" fill="url(#svo-bs)" stroke="#141b13" stroke-width="2.5"/><path d="M50 9v7M50 84v7M9 50h7M84 50h7M21 21l5 5M74 74l5 5M79 21l-5 5M26 74l-5 5" stroke="#2d342b" stroke-width="2"/><circle cx="50" cy="50" r="34" fill="#16261a" stroke="#141b13" stroke-width="2"/><circle cx="50" cy="50" r="32" fill="none" stroke="#e9b949" stroke-width="1.6"/><path d="M27 41a25 25 0 0 1 20-16" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="3" stroke-linecap="round"/>${leaves}${f(50, 90, 1.25)}${f(38, 88, .85)}${f(62, 88, .85)}</svg>`;
})();

// a sprig with a flower in its middle
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${[1, -1].map(s => `<g transform="translate(52 18)scale(${s * .88} .95)"><path d="M0 2C12-6 28-8 46 3" fill="none" stroke="#141b13" stroke-width="4" stroke-linecap="round"/><path d="M0 2C12-6 28-8 46 3" fill="none" stroke="#5f7a34" stroke-width="2" stroke-linecap="round"/>${[[9, -3, 20, 1], [17, -5, 150, .9], [23, -6, 38, 1], [31, -5, 160, .85], [37, -3, 60, .95], [46, 3, 108, .9]].map(([x, y, a, z], i) => `<g transform="translate(${x} ${y})rotate(${a})scale(${z})"><path d="M0 0C-5-2.6-5.4-8.6 0-14 5.4-8.6 5-2.6 0 0z" fill="${i % 2 ? '#4b8233' : '#8dc449'}" stroke="#141b13" stroke-width="1"/><path d="M0 0V-14C5.4-8.6 5-2.6 0 0z" fill="#12240f" opacity=".3"/></g>`).join('')}</g>`).join('')}<g transform="translate(52 16)scale(1.65)">${[0, 1, 2, 3, 4].map(i => `<g transform="rotate(${i * 72})"><path d="${PETAL}" fill="#fff6e0" stroke="#3a2a12" stroke-width=".9"/><path d="M0 0C-1.5-1.2-1.5-3.9 0-3.7 1.5-3.9 1.5-1.2 0 0z" fill="#f3b7c0"/></g>`).join('')}<circle r="2.1" fill="#e9b949"/><circle cx="-.6" cy="-.6" r=".8" fill="#ffe39a"/></g></svg>`;

// ---------- The hidden path: ten steps beside the levels, each closed by a puzzle ----------
// The puzzle comes from the server, which also plays the solution through (functions/_lib/frixion-season-extra.js). What's here
// is only the board: K.own().p = { step, kind, n, t: how it lies now, a: what has been done, k: how far each stone is turned }.
const RUNES = ['M12 3V21M12 7L18 4M12 12L18 9', 'M7 3V21M7 4L17 10 7 14 17 21', 'M12 3V21M6 8L12 3 18 8', 'M7 21V3L17 12V3M17 12V21', 'M12 3L19 12 12 21 5 12zM12 9V15', 'M6 4L18 20M18 4L6 20M12 3V21', 'M8 3V21M8 5H16L12 11 17 16V21', 'M12 3V21M5 9L12 14 19 9', 'M6 21V8L12 3 18 8V21M6 14H18', 'M12 2V22M4 7L20 17M20 7L4 17'];
const SLABS = ['M10 22L30 9 62 7 84 18 88 44 74 62 38 66 12 56 5 38z', 'M8 30L22 11 56 6 82 14 90 36 80 58 50 66 20 62 6 48z', 'M12 16L40 6 74 10 89 30 84 54 60 66 26 64 7 50 5 32z'];
const leafAt = (x, y, a, z, dark) => `<use href="#svo-tl${dark ? 'd' : ''}" transform="translate(${pt(x, y)})rotate(${a})scale(${z})"/>`;
function slab(i, st) {     // st: done, open or shut
  const R = rnd(i * 71 + 5), d = SLABS[i % 3], done = st === 'done', shut = st === 'shut';
  let cover = '';
  if (shut) for (let k = 0; k < 15; k++) cover += leafAt(12 + R() * 70, 16 + R() * 46, Math.round(R() * 360), r1(.75 + R() * .5), R() < .55);
  else if (!done) for (const [x, y, a] of [[12, 26, 200], [9, 44, 170], [83, 22, 130], [86, 46, 80], [30, 63, 10]]) cover += leafAt(x, y, a, .8, a > 150);
  return `<svg viewBox="0 0 95 76" aria-hidden="true"><path d="${d}" transform="translate(0 7)" fill="#141b13"/><path d="${d}" transform="translate(0 4)" fill="${shut ? '#2d332a' : '#565c50'}"/><path d="${d}" fill="${shut ? '#3a4236' : done ? '#8a917c' : '#a4a996'}"/><path d="${d}" fill="url(#svo-ts)" opacity=".5"/>`
    + `<path d="${['M62 8L56 22 64 30M12 52L26 48', 'M20 60L26 48 20 40M80 16L70 24', 'M84 52L72 46 70 36M30 9L34 20'][i % 3]}" fill="none" stroke="#22271f" stroke-width="1.600" stroke-linecap="round" opacity=".6"/>`
    + `<g transform="translate(47 36)scale(1.500)translate(-12 -12)" fill="none" stroke-linecap="round" stroke-linejoin="round">${shut ? '' : `<path d="${RUNES[i]}" transform="translate(0 1)" stroke="#fff" stroke-width="2.400" opacity=".25"/><path class="tr-rune" d="${RUNES[i]}" stroke="${done ? '#ffd970' : '#2d342b'}" stroke-width="2.400"/>`}</g>${cover}</svg>`;
}
const DEFS = `<svg class="tr-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="svo-ts" x2=".3" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0c130c" stop-opacity=".7"/></linearGradient>${[['svo-tl', '#8dc449', '#5f9a3a'], ['svo-tld', '#4b8233', '#2f5a26']].map(([id, a, b]) => `<g id="${id}"><path d="M0 0C-6-3-6.500-10 0-16 6.500-10 6-3 0 0z" fill="${a}"/><path d="M0 0V-16C6.500-10 6-3 0 0z" fill="${b}"/><path d="M0 1V-12" stroke="#1f3a1c" stroke-width=".8"/></g>`).join('')}
  <symbol id="svo-owl" viewBox="0 0 300 300"><rect width="300" height="300" fill="#16261a"/><circle cx="222" cy="74" r="44" fill="#ffe9ad"/><circle cx="222" cy="74" r="60" fill="#ffe9ad" opacity=".14"/><circle cx="236" cy="62" r="8" fill="#e5c777" opacity=".7"/><circle cx="212" cy="88" r="11" fill="#e5c777" opacity=".6"/><path d="M0 0H300V26C250 44 210 18 160 34S60 60 0 30z" fill="#0c170e"/>
    <path d="M0 232C60 214 200 214 300 238V300H0z" fill="#3b2a1a"/><path d="M0 232C60 214 200 214 300 238" fill="none" stroke="#6b5636" stroke-width="7"/><path d="M20 254C90 240 180 244 280 262M60 280C130 268 200 272 260 286" fill="none" stroke="#241a10" stroke-width="4" stroke-linecap="round"/>
    <path d="M88 96C74 68 78 48 84 36 98 50 112 58 128 60H168C184 58 198 50 212 36 220 48 224 70 208 98 222 130 220 186 196 220 178 238 120 238 102 220 76 186 74 130 88 96z" fill="#8a917c"/><path d="M148 60H168C184 58 198 50 212 36 220 48 224 70 208 98 222 130 220 186 196 220 184 232 166 234 148 234z" fill="#5d6453"/>
    <path d="M108 138C116 128 128 128 134 138 142 128 156 128 162 138 168 128 182 128 188 138M104 162C112 152 126 152 132 162 140 152 156 152 164 162 170 152 184 152 192 162M112 186C120 176 132 176 138 186 144 176 154 176 160 186 166 176 178 176 184 186M124 208C130 200 140 200 146 208 152 200 164 200 170 208" fill="none" stroke="#2d342b" stroke-width="5" stroke-linecap="round"/>
    <circle cx="118" cy="98" r="29" fill="#c3c8b4"/><circle cx="178" cy="98" r="29" fill="#a4a996"/><circle cx="118" cy="98" r="20" fill="#e9b949"/><circle cx="178" cy="98" r="20" fill="#e9b949"/><circle cx="118" cy="98" r="10" fill="#141b13"/><circle cx="178" cy="98" r="10" fill="#141b13"/><circle cx="113" cy="92" r="4" fill="#fff"/><circle cx="173" cy="92" r="4" fill="#fff"/><path d="M148 104L136 116 148 134 160 116z" fill="#e9b949"/><path d="M148 104L160 116 148 134z" fill="#9a6a1c"/>
    <path d="M122 228V244M134 230V246M162 230V246M174 228V244" stroke="#e9b949" stroke-width="8" stroke-linecap="round"/>
    <path d="M0 60C30 70 40 100 28 130S44 180 30 214" fill="none" stroke="#5f7a34" stroke-width="6" stroke-linecap="round"/>${[[28, 78, 60], [40, 104, 110], [28, 128, 250], [38, 156, 70], [36, 184, 280], [14, 64, 20]].map(([x, y, a]) => `<use href="#svo-tl" transform="translate(${x} ${y})rotate(${a})scale(2.100)"/>`).join('')}
    ${[[250, 268, -50], [258, 264, -20], [268, 262, 10], [278, 266, 40], [246, 276, -80], [286, 274, 70]].map(([x, y, a]) => `<use href="#svo-tld" transform="translate(${x} ${y})rotate(${a})scale(2.600)"/>`).join('')}${[[56, 262], [80, 270], [206, 252]].map(([x, y]) => `<path d="M${x} ${y}v16" stroke="#fff0d2" stroke-width="7" stroke-linecap="round"/><path d="M${x - 14} ${y}C${x - 12} ${y - 16} ${x + 12} ${y - 16} ${x + 14} ${y}z" fill="#d98b2c"/>`).join('')}</symbol></defs></svg>`;
const HOW = { runes: 'Press a stone to change it and the ones next to it. Make all of them glow.', vines: 'Turn the stones until water from the spring reaches every vine.', slide: 'Slide the stones until the picture is whole.' };
const near = (n, i) => [...(i >= n ? [i - n] : []), ...(i < n * n - n ? [i + n] : []), ...(i % n ? [i - 1] : []), ...(i % n < n - 1 ? [i + 1] : [])];
const turn = (m, k) => { let v = m; for (let i = 0; i < k % 4; i++) v = ((v << 1) & 15) | (v >> 3); return v; };
function wet(p) {     // the stones the water reaches
  const seen = new Set([p.src]), todo = [p.src], t = p.t.map((m, i) => turn(m, p.k[i]));
  while (todo.length) { const i = todo.pop(); for (const [out, into, d, ok] of [[1, 4, -p.n, i >= p.n], [2, 8, 1, i % p.n < p.n - 1], [4, 1, p.n, i < p.n * (p.n - 1)], [8, 2, -1, i % p.n > 0]]) if (ok && !seen.has(i + d) && t[i] & out && t[i + d] & into) { seen.add(i + d); todo.push(i + d); } }
  return seen;
}
const won = p => (p.kind === 'runes' ? p.t.every(v => v) : p.kind === 'slide' ? p.t.every((v, i) => v === (i + 1) % p.t.length) : wet(p).size === p.t.length);
const ARM = 'M30 30C26 22 34 12 30-1', armLeaf = '<use href="#svo-tl" transform="translate(29 16)rotate(68)scale(.62)"/>';
function vineStone(m, src) {
  const arms = [1, 2, 4, 8].map((b, k) => (m & b ? k : -1)).filter(k => k >= 0), end = arms.length === 1;
  return `<svg viewBox="0 0 60 60" aria-hidden="true">${arms.map(k => `<g transform="rotate(${k * 90} 30 30)"><path class="vn-b" d="${ARM}"/><path class="vn-a" d="${ARM}"/>${armLeaf}</g>`).join('')}${src ? '<circle cx="30" cy="30" r="15" fill="#565c50" stroke="#141b13" stroke-width="2"/><circle cx="30" cy="30" r="10.500" fill="#2f8fb8"/><path d="M23 29q3.500-3 7 0t7 0" fill="none" stroke="#bfeaff" stroke-width="1.800" stroke-linecap="round"/>' : end ? `<g class="vn-f">${[0, 1, 2, 3, 4].map(i => `<ellipse cx="30" cy="21" rx="5.400" ry="8" transform="rotate(${i * 72} 30 30)"/>`).join('')}<circle cx="30" cy="30" r="4.600"/></g>` : '<circle class="vn-k" cx="30" cy="30" r="5.500"/>'}</svg>`;
}
function boardHTML(p) {
  const cell = (i, inner, cls, label) => `<button type="button" class="pz-c ${cls}" data-i="${i}" aria-label="${label}">${inner}</button>`, at = i => `row ${Math.floor(i / p.n) + 1}, column ${i % p.n + 1}`;
  if (p.kind === 'runes') return p.t.map((v, i) => cell(i, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${RUNES[(i * 3 + p.step) % 10]}"/></svg>`, v ? 'is-on' : '', `${at(i)}, ${v ? 'glows' : 'dark'}`)).join('');
  if (p.kind === 'slide') return p.t.map((v, i) => (v ? cell(i, `<svg viewBox="${(v - 1) % p.n * 300 / p.n} ${Math.floor((v - 1) / p.n) * 300 / p.n} ${300 / p.n} ${300 / p.n}" aria-hidden="true"><use href="#svo-owl" width="300" height="300"/></svg>`, '', `piece ${v}, ${at(i)}`) : '<span class="pz-gap"></span>')).join('');
  const w = wet(p);
  return p.t.map((m, i) => cell(i, `<span style="transform:rotate(${p.k[i] * 90}deg)">${vineStone(m, i === p.src)}</span>`, w.has(i) ? 'is-wet' : '', `${at(i)}, ${w.has(i) ? 'has water' : 'dry'}`)).join('');
}
const fresh = (step, z) => ({ step, kind: z.kind, n: z.n, src: z.src, from: z.t, t: z.t.slice(), a: [], k: z.t.map(() => 0) });
function pathHTML(s, K) {
  const w = s.path, own = K.own(), next = w.done + 1, z = w.puzzle;
  if (own.p && (!z || own.p.step !== next)) own.p = null;
  const p = own.p, r = w.steps[next - 1] && w.steps[next - 1].r;
  return `<section class="sp-own sp-trail" aria-label="Hidden Path">${DEFS}<div class="sp-own-h"><div><h3>Hidden Path</h3><p>${w.done >= w.steps.length ? 'Every step of the path is open.' : `One more step can be opened at every 10th level. Solve its puzzle to get what's on it.`}</p></div><div class="sp-own-n"><b>${w.done} / ${w.steps.length}</b><span>steps open</span></div></div>
    <div class="tr-row">${w.steps.map((x, i) => {
      const n = i + 1, st = n <= w.done ? 'done' : n === next && z ? 'open' : 'shut';
      return `<div class="tr is-${st}" style="--i:${i}">${st === 'open' ? `<button type="button" class="tr-s" data-tr="open" aria-label="Step ${n}: open the puzzle">${slab(i, st)}</button>` : `<div class="tr-s">${slab(i, st)}</div>`}<b>${st === 'done' ? K.CHECK : st === 'open' ? 'Open' : `Level ${x.level}`}</b><div class="sp-own-r">${x.r.t === 'item' ? K.tileArt(x.r) : K.rewardArt(x.r, 34)}<span>${K.esc(K.rewardName(x.r))}</span></div></div>`;
    }).join('')}</div>
    ${p ? `<div class="pz"><div class="pz-top"><b>Step ${next}</b><span>${HOW[p.kind]}</span></div><div class="pz-b is-${p.kind}" style="--n:${p.n}">${boardHTML(p)}</div><div class="pz-foot"><button type="button" class="sp-btn is-quiet is-mini" data-tr="again">Start Over</button><button type="button" class="sp-btn is-quiet is-mini" data-tr="close">Close</button></div></div>`
      : z ? `<div class="pz-go"><button type="button" class="sp-btn" data-tr="open">Open the Puzzle</button><span>Step ${next}: ${K.esc(K.rewardName(r))}</span></div>` : ''}</section>`;
}
function wirePath(el, s, K) {
  const own = K.own(), box = () => el.querySelector('.pz-b');
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-tr], .pz-c');
    if (!b || own.busy) return;
    const act = b.dataset.tr, p = own.p;
    if (act === 'open') { own.p = own.p || fresh(s.path.done + 1, s.path.puzzle); K.paint(); const pz = document.querySelector('.sp-trail .pz'); if (pz) pz.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' }); return; }
    if (act === 'close') { own.p = null; K.paint(); return; }
    if (act === 'again') { own.p = fresh(p.step, { ...p, t: p.from }); box().innerHTML = boardHTML(own.p); return; }
    const i = Number(b.dataset.i);
    if (p.kind === 'runes') { [i, ...near(p.n, i)].forEach(j => { p.t[j] ^= 1; }); const at = p.a.indexOf(i); if (at < 0) p.a.push(i); else p.a.splice(at, 1); }
    else if (p.kind === 'vines') p.k[i]++;
    else {
      const gap = p.t.indexOf(0);
      if (!near(p.n, gap).includes(i)) return;
      p.t[gap] = p.t[i]; p.t[i] = 0;
      if (p.a.length && p.last === i) { p.a.pop(); p.last = p.gaps.pop(); } else { p.a.push(i); (p.gaps = p.gaps || []).push(p.last); p.last = gap; }     // (going straight back takes the last move away)
    }
    const cells = [...box().children], w = p.kind === 'vines' ? wet(p) : null;
    if (p.kind === 'slide') { box().innerHTML = boardHTML(p); const g = box().children[p.t.indexOf(0)], c = near(p.n, p.t.indexOf(0)).map(j => box().children[j]).find(x => x && x !== g); if (e.detail === 0 && c) c.focus({ preventScroll: true }); }
    else cells.forEach((c, j) => { if (w) { c.classList.toggle('is-wet', w.has(j)); if (j === i) c.firstChild.style.transform = `rotate(${p.k[j] * 90}deg)`; } else c.classList.toggle('is-on', !!p.t[j]); });
    if (!won(p)) return;
    own.busy = true;
    box().classList.add('is-won');
    if (!K.still()) await new Promise(ok => setTimeout(ok, 1100));
    try { const j = await K.call('solve', { step: p.step, answer: p.kind === 'vines' ? p.k.map(k => k % 4) : p.a }); own.p = null; K.got(j.got, `Step ${p.step} is open`); }
    catch (x) { K.say(x.message, 'error'); K.behind(x); }
    own.busy = false; K.paint();
  });
}

export const LOOK = { scene: gateScene, air: `<div class="sv-flies" aria-hidden="true">${'<i></i>'.repeat(12)}</div>`, badge, ms, extra: (s, K) => (s.path ? pathHTML(s, K) : ''), wire: wirePath };
