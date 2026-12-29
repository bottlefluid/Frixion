// June's Seasonal Pass (Sandcastle): the drawings of its page and Treasure Dig, loaded by season-view.js only once the server
// says that June's pass is on. The colours are in season-sandcastle.css.
import { rnd, r1, pt, at, SAND, SEA, CORAL, grads, tower, cone, door, flag, scallop, starfish, spiral, pebble, weed, crab, bucket, spade, ball, shade, gullFly, palm, boat, FINDS } from './season-art-7.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), sec = v => Math.round(v * 100) / 100 + 's';

// ============================================================
// THE CASTLE: 115 pieces, one for each level, in the order they are built. z: what stands behind (small) and in front (big)
// ============================================================
const CX = 1185, I = 'svc';
let built = null;
function castle() {
  if (built) return built;
  const P = [], put = (z, svg) => P.push({ z, svg }), drum = (x, y, w, h, o = {}) => tower(I, x, y, w, h, { teeth: 0, lean: .96, rings: [.5], seed: x % 17 + y % 13, ...o }), crown = (x, y, w, k = 5, seed = 2) => tower(I, x, y, w, 7, { teeth: k, lean: .98, rings: [], seed });
  // a piece of wall: tooth, gap, tooth, gap (from the middle of the castle outwards on both sides)
  const block = (x, w, y, h, seed, m = 1) => { const c = w / 4, X = k => x + m * k * c, th = c * .95; return `<path d="M${pt(X(0), y)}V${r1(y - h - th)}H${r1(X(1))}V${r1(y - h)}H${r1(X(2))}V${r1(y - h - th)}H${r1(X(3))}V${r1(y - h)}H${r1(X(4))}V${y}z" fill="url(#${I}-w)"/><path d="M${pt(X(.1), y - h - th + 1)}H${r1(X(.9))}M${pt(X(2.100), y - h - th + 1)}H${r1(X(2.900))}" stroke="#fff6dc" stroke-width="1.800"/><path d="M${pt(X(1), y - h + .6)}H${r1(X(2))}M${pt(X(3), y - h + .6)}H${r1(X(4))}" stroke="#a06a30" stroke-width="1.500" opacity=".6"/><path d="M${pt(X(0), y - h * .5)}H${r1(X(4))}" stroke="#8a5a28" stroke-width="1.300" opacity=".42"/><path d="M${pt(X(0), y - h * .5 + 1.5)}H${r1(X(4))}" stroke="#fff6dc" stroke-width="1" opacity=".5"/>${(() => { const R = rnd(seed * 41 + 3); return `<path d="${n(9, () => `M${pt(X(R() * 4), y - 2 - R() * (h - 4))}h.1`)}" stroke="#8a5a28" stroke-width="1.100" opacity=".5"/>`; })()}`; };
  const both = f => { f(-1); f(1); };
  // 1 to 23: the ground, the outer wall, its towers
  put(0, `<path d="M1002 306C1012 262 1080 238 1185 236S1358 262 1368 306C1330 322 1040 322 1002 306z" fill="#cb9651"/><path d="M1008 303C1022 264 1086 242 1185 240 1262 241 1320 256 1346 278 1300 258 1240 254 1180 256 1100 258 1040 276 1008 303z" fill="#efcf91"/>`);
  for (let k = 0; k < 4; k++) both(m => put(60, block(CX + m * (24 + k * 26), 26, 304, 34, k + 4 + m, m)));
  both(m => { for (let k = 0; k < 3; k++) put(70, drum(CX + m * 145, 308 - k * 20, 46 - k * 1.500, 21)); put(71, crown(CX + m * 145, 248, 41.500, 5)); });
  both(m => { put(66, drum(CX + m * 86, 306, 34, 26)); put(66, drum(CX + m * 86, 281, 32.500, 24)); put(67, crown(CX + m * 86, 258, 31, 4)); });
  // 24 to 46: the gate, the moat, the bridge out of popsicle sticks
  both(m => { put(76, drum(CX + m * 27, 309, 30, 30)); put(76, drum(CX + m * 27, 280, 28.500, 28)); put(77, crown(CX + m * 27, 253, 27, 4)); });
  put(74, `<path d="M1172 306V262H1177V257H1182V262H1188V257H1193V262H1198V306z" fill="#d8a75f"/><path d="M1172 262H1198" stroke="#fff6dc" stroke-width="1.200" opacity=".7"/>`);
  put(75, `${door(CX, 306, 22, 34, '#3d2410')}<path d="M1178 304V280M1182 305V275M1188 305V275M1192 304V280" stroke="#8a5a28" stroke-width="2.600"/><path d="M1176 288H1194M1176 298H1194" stroke="#4c2d14" stroke-width="1.600"/><circle cx="1190" cy="293" r="1.300" fill="#ffd977"/>`);
  const trench = (a, b) => `<path d="M${pt(a, 313)}Q${pt((a + b) / 2, 316)} ${pt(b, 313)}V326Q${pt((a + b) / 2, 330)} ${pt(a, 326)}z" fill="#8a5a28"/><path d="M${pt(a, 313)}Q${pt((a + b) / 2, 316)} ${pt(b, 313)}V317Q${pt((a + b) / 2, 320)} ${pt(a, 317)}z" fill="#5c3817"/><path d="M${pt(a, 326)}Q${pt((a + b) / 2, 330)} ${pt(b, 326)}" stroke="#f7dc9f" stroke-width="2" fill="none"/>`;
  both(m => { put(80, trench(...[CX + m * 16, CX + m * 96].sort((p, q) => p - q))); put(80, trench(...[CX + m * 94, CX + m * 176].sort((p, q) => p - q))); });
  for (let k = 0; k < 8; k++) { const y = 309 + k * 3.300, w = 13 + k * 1.300; put(90 + k * .1, `<path d="M${pt(CX - w, y)}H${r1(CX + w)}" stroke="#6f4420" stroke-width="3.800"/><path d="M${pt(CX - w, y - .6)}H${r1(CX + w)}" stroke="${['#e9bd80', '#dca765', '#f0cb94'][k % 3]}" stroke-width="2.500"/>`); }
  both(m => put(92, scallop(CX + m * 33, 330, .52, m * 12, m < 0 ? undefined : ['#e2fbf6', '#7cc6c4', '#fff'])));
  put(78, scallop(CX, 264, .5));
  // 47 to 69: the inner wall and its four towers
  for (let k = 0; k < 3; k++) both(m => put(40, block(CX + m * k * 34, 34, 282, 58, k + 20 + m, m)));
  both(m => { for (let k = 0; k < 4; k++) put(44, drum(CX + m * 106, 284 - k * 26, 40 - k * 1.300, 27)); put(45, crown(CX + m * 106, 181, 35.500, 5)); });
  both(m => { for (let k = 0; k < 2; k++) put(42, drum(CX + m * 62, 270 - k * 30, 32 - k * 1.200, 31)); put(43, crown(CX + m * 62, 211, 30, 4)); });
  put(46, [-1, 1].map(m => n(3, k => pebble(CX + m * (84 - k * 13), 240 + k % 2 * 3, .5, k % 2 ? ['#a9d6d2', '#5f9a9a'] : undefined))).join(''));
  // 70 to 92: the keep, two turrets on it, a balcony, a small tower on top
  for (let k = 0; k < 8; k++) put(20, drum(CX, 238 - k * 19, 82 - k * 1.600, 20));
  put(21, crown(CX, 87, 70, 6));
  both(m => { put(24, `<path d="M${CX + m * 26} 170L${CX + m * 38} 188 ${CX + m * 52} 170z" fill="${m < 0 ? '#e2b569' : '#b98142'}"/>${drum(CX + m * 39, 172, 26, 21)}`); put(24, drum(CX + m * 39, 152, 25, 20)); put(24, drum(CX + m * 39, 133, 24, 19)); put(25, crown(CX + m * 39, 115, 23.500, 4)); });
  put(26, `<path d="M1167 176H1203L1199 184H1171z" fill="#b98142"/><path d="M1164 170Q1185 177 1206 170V176Q1185 184 1164 176z" fill="#f0cf91"/><path d="M1167 171V163M1174 173V165M1181 174V166M1189 174V166M1196 173V165M1203 171V163" stroke="#e9c27b" stroke-width="3"/><path d="M1165 162.500Q1185 170 1205 162.500" stroke="#fff1c9" stroke-width="3" fill="none"/>${door(CX, 169, 13, 22)}`);
  put(27, drum(CX, 84, 44, 13)); put(27, drum(CX, 72, 42, 12)); put(28, crown(CX, 61, 40, 5));
  both(m => put(29, scallop(CX + m * 16, 104, .34, m * 8) + scallop(CX + m * 30, 100, .3, m * 14)));
  // 93 to 115: roofs, windows, flags, and at last the tide
  both(m => put(72, cone(I, CX + m * 145, 243, 37, 38, 5 + m)));
  both(m => put(47, cone(I, CX + m * 106, 176, 32, 36, 8 + m)));
  both(m => put(30, cone(I, CX + m * 39, 111, 21, 26, 12 + m)));
  put(31, cone(I, CX, 56, 35, 34, 3));
  put(32, door(CX - 21, 148, 8, 16)); put(32, door(CX, 134, 9, 18)); put(32, door(CX + 21, 148, 8, 16));
  both(m => put(48, door(CX + m * 106, 238, 9, 19)));
  both(m => put(73, door(CX + m * 145, 288, 10, 20)));
  both(m => put(72.500, flag(CX + m * 145, 205, 17, CORAL, .62, 'sc-flag')));
  both(m => put(47.500, flag(CX + m * 106, 140, 16, CORAL, .6, 'sc-flag is-b')));
  both(m => put(30.500, flag(CX + m * 39, 85, 14, CORAL, .5, 'sc-flag')));
  put(33, starfish(CX, 208, 1.050, 8));
  put(34, `<path d="M1172 180V206L1178.500 200 1185 207 1191.500 200 1198 206V180Q1185 185 1172 180z" fill="#f0604c" transform="translate(0 -1)"/><path d="M1176 183V199M1194 183V199" stroke="#fff6e6" stroke-width="2"/>${scallop(CX, 190, .34)}`);
  put(35, flag(CX, 23, 17, CORAL, .74, 'sc-flag is-b'));
  return built = P;
}

let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
function beachScene(s) {
  const now = performance.now(), lv = Math.min(115, s.xp.level), all = castle();
  if (now - seen > 600000) { opened = now; from0 = 0; } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the new pieces land)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, k = lv - from0, step = Math.min(.3, 4.200 / Math.max(1, k)), grow = ago < k * step + 1.500, done = lv >= 115;
  const pieces = all.slice(0, lv).map((p, i) => ({ ...p, i })).sort((a, b) => a.z - b.z || a.i - b.i).map(p => (grow && p.i >= from0 ? `<g class="sc-p" style="--a:${sec(.3 + (p.i - from0) * step)}">${p.svg}</g>` : p.svg)).join('');
  const wave = (y, a, w, H) => { let d = `M-40 ${y}`; for (let x = -40, j = 0; x < 1660; x += w, j++) d += `q${r1(w / 2)} ${j % 2 ? a : -a} ${w} 0`; return H ? d + `V${H}H-40z` : d; };
  const R = rnd(77), dots = (m, y0, y1) => n(m, () => `M${pt(520 + R() * 1080, y0 + R() * (y1 - y0))}h.1`);
  const cloud = (x, y, z, c) => `<g class="sc-c ${c}"><path transform="translate(${x} ${y})scale(${z})" d="M-44 0C-56-2-56-17-43-19-43-32-25-38-15-29-7-42 18-40 21-25 33-31 47-22 41-10 50-8 49 0 41 0z" fill="#fff" opacity=".88"/></g>`;
  const moat = done ? `<clipPath id="svc-m"><path d="M1009 313Q1050 317 1169 315.500V328Q1060 330 1009 326zM1201 315.500Q1310 317 1361 313V326Q1300 330 1201 328z"/></clipPath><g clip-path="url(#svc-m)"><path d="M990 306H1380V336H990z" fill="#2fb3c4"/><g class="sc-moat"><path d="M980 318q8-3 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0" stroke="#d9fbf7" stroke-width="1.700" fill="none" opacity=".85"/><path d="M986 324q8-2.500 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0" stroke="#8ee6df" stroke-width="1.400" fill="none"/></g></g>` : '';
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="svc-k" x2="0" y2="1"><stop stop-color="#2f9fcb"/><stop offset=".45" stop-color="#8bd8e6"/><stop offset=".64" stop-color="#e2fbf6"/></linearGradient><linearGradient id="svc-s" x2="0" y2="1"><stop stop-color="#167a9c"/><stop offset=".6" stop-color="#35b9c8"/><stop offset="1" stop-color="#9febe2"/></linearGradient><linearGradient id="svc-b" x2="0" y2="1"><stop stop-color="#fbe7b6"/><stop offset=".5" stop-color="#f0cf91"/><stop offset="1" stop-color="#d9a75f"/></linearGradient><radialGradient id="svc-u"><stop stop-color="#fffbe6" stop-opacity=".9"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".4"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>${grads(I)}
    <path d="M0 0H1600V230H0z" fill="url(#svc-k)"/><circle cx="1395" cy="44" r="96" fill="url(#svc-u)"/><circle cx="1395" cy="44" r="25" fill="#fffbe6"/>${cloud(1060, 62, .92, '')}${cloud(1330, 104, .66, 'is-b')}${cloud(860, 40, .7, 'is-b')}${cloud(1516, 74, .9, '')}${cloud(640, 84, .8, '')}
    <path d="M0 184H1600V262H0z" fill="url(#svc-s)"/><path d="M560 192h60M700 198h90M860 190h70M960 201h60M1290 194h80M1400 202h90M1500 192h70M620 210h70M800 212h50M1330 212h60M1452 214h70" stroke="#e2fbf6" stroke-width="1.700" opacity=".5"/><g class="sc-boat">${boat(964, 194, .5)}</g><g class="sc-boat" style="animation-delay:-2.500s">${boat(1462, 190, .34, true, ['', '', '#ffc23d'])}</g>
    <g class="sc-tide"><path d="${wave(230, 5, 46, 262)}" fill="#fff"/></g><g class="sc-tide is-b"><path d="${wave(235, 5, 58, 270)}" fill="#fff" opacity=".55"/></g><path d="${wave(241, 4, 74, 340)}" fill="#d7a864"/><path d="${wave(246, 4, 74, 340)}" fill="url(#svc-b)"/><path d="${dots(150, 254, 338)}" stroke="#a8713a" stroke-width="1.500" opacity=".45"/><path d="${dots(80, 254, 338)}" stroke="#fff" stroke-width="1.500" opacity=".7"/>
    ${palm(1512, 292, 168, true)}${shade(1420, 300, .98, -10)}<g transform="translate(1448 304)"><path d="M-38 0L-22-13H34L22 0z" fill="#fff6e6"/><path d="M-30 0L-14-13H-6L-21 0zM-12 0L3-13H11L-3 0zM7 0L20-13H28L15 0z" fill="#35b9c8"/></g>${ball(1392, 304, 11, 18)}
    <g transform="translate(-50 0)"><ellipse cx="${CX}" cy="314" rx="186" ry="15" fill="#a8713a" opacity=".35"/>${pieces}${moat}
    ${bucket(980, 318, .8, -5)}${spade(1009, 324, .74, 16)}</g>${spiral(882, 326, .6, 10)}${starfish(1390, 328, .7, 14)}${pebble(930, 332, .8)}${weed(846, 312, .8, 8)}${scallop(1552, 326, .7, -10)}<g class="sc-crab">${crab(800, 330, .5, false, 'sc-claw')}</g>
    <g class="sc-gull">${gullFly(900, 104, .5, false, 'sc-wing')}</g><g class="sc-gull" style="animation-delay:-14s">${gullFly(1296, 52, .36, false, 'sc-wing')}</g></svg>`.replace(/(\.\d)00/g, '$1');
}

// ---------- the level: a big shell ----------
const badge = '<svg viewBox="0 0 100 96" aria-hidden="true"><path d="M33 80H67L74 94Q50 98 26 94z" fill="#d8644f"/><path d="M50 88C22 82 2 60 3 38 4 27 11 23 16 25 15 14 24 9 32 13 34 4 45 2 50 8 55 2 66 4 68 13 76 9 85 14 84 25 89 23 96 27 97 38 98 60 78 82 50 88z" fill="#ffc4b2"/><path d="M50 88C78 82 98 60 97 38 96 27 89 23 84 25 82 52 68 76 50 88z" fill="#f2937d" opacity=".75"/><path d="M46 85L14 29M48 85L31 17M50 85V12M52 85L69 17M54 85L86 29" stroke="#ee7f68" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".55"/><path d="M8 38C8 31 12 28 17 30M36 14C39 9 45 8 48 12" stroke="#fff6ef" stroke-width="3.500" fill="none" stroke-linecap="round"/></svg>';
// a milestone: two flags on the tower's corners and a shell between them
const pole = (x, m) => `<g transform="translate(${x} 31)scale(${m} 1)"><path d="M0 0V-29" stroke="#4c2d14" stroke-width="3"/><path d="M0 0V-29" stroke="#d9a968" stroke-width="1.200"/><path d="M1-28C7-31 11-25 19-28L16-22.500 19-17C11-14 7-20 1-17z" fill="#f0604c"/><path d="M1.500-24.300C7-27 11-21.500 17-24L16-22.500 17-21C11-18.500 7-24 1.500-20.800z" fill="#fff6e6"/></g>`;
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${pole(9, 1)}${pole(95, -1)}${scallop(52, 21, .74)}</svg>`;

// ============================================================
// TREASURE DIG: a field of 23 x 5 squares, one dig for each level. The server says what was under a square only once it's dug up
// ============================================================
const U = 60, FX = 10, FY = 12;
// a square of dry sand: ragged edges that reach under its neighbours, so together they look like one beach. All of it, the small
// things on top too, comes from the square's number alone and says nothing about what's below
const patches = new Map();
function patch(i, w, h) {
  if (patches.has(i)) return patches.get(i);
  const c = i % w, r = Math.floor(i / w), R = rnd(i * 97 + 13), x = FX + c * U, y = FY + r * U, j = () => R() * 3.500 - .8;
  const L = c ? j : () => 12, T = r ? j : () => 14, G = c < w - 1 ? j : () => 12, B = r < h - 1 ? j : () => 14, q = [];
  for (const t of [0, .33, .67]) q.push([x + t * U - (t ? 0 : L()), y - T()]); for (const t of [0, .33, .67]) q.push([x + U + G(), y + t * U - (t ? 0 : T())]);
  for (const t of [1, .67, .33]) q.push([x + t * U + (t < 1 ? 0 : G()), y + U + B()]); for (const t of [1, .67, .33]) q.push([x - L(), y + t * U + (t < 1 ? 0 : B())]);
  const d = 'M' + q.map(p => pt(...p)).join('L') + 'z', dots = m => n(m, () => `M${pt(x + 4 + R() * 52, y + 4 + R() * 52)}h.1`), X = x + 16 + R() * 28, Y = y + 16 + R() * 28, a = R() * 360, k = Math.floor(R() * 22);
  const on = [() => scallop(X, Y, .5, a), () => starfish(X, Y, .5, a), () => pebble(X, Y, .9), () => spiral(X, Y, .44, a), () => weed(X, Y, .7, a), () => pebble(X, Y, .7, ['#a9d6d2', '#5f9a9a']) + pebble(X + 9, Y + 5, .5)][k];
  const o = { d, top: `<path d="${dots(7)}" stroke="#a8713a" stroke-width="1.800" opacity=".5"/><path d="${dots(4)}" stroke="#fff" stroke-width="1.800" opacity=".8"/>${k > 5 && k < 11 ? `<path d="M${pt(x + 12, y + 20 + R() * 20)}q9-5 18 0t18 0" stroke="#c99a5e" stroke-width="2" opacity=".55"/>` : ''}${on ? on() : ''}` };
  patches.set(i, o); return o;
}
const SPADE = `<svg viewBox="0 0 60 60" fill="none" stroke-linecap="round" stroke-linejoin="round">${n(7, i => `<circle class="dg-bit" style="--i:${i};--x:${[-26, 24, -16, 30, -34, 14, -8][i]}px;--y:${[-24, -28, -36, -12, -8, -38, -30][i]}px" cx="${28 + i % 3 * 3}" cy="52" r="${2 + i % 3}" fill="${SAND[i % 3 + 1]}"/>`)}<g class="dg-spade">${spade(30, 60, .92)}</g></svg>`;
const findArt = (id, W = 0) => { const [w, h, f] = FINDS[id] || [60, 60, () => '']; return `<svg viewBox="0 0 ${w} ${h}" ${W ? `width="${W}" height="${r1(W * h / w)}" ` : ''}fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${f()}</svg>`; };

// What's dug up already, and what the shovel is still working on (its answer may be here, but the sand is still flying)
function digState(s, K) {
  const own = K.own(), g = s.dig, busy = own.digging || [], dug = g.dug.filter(x => !busy.includes(x.i)), now = performance.now();
  if (own.known) { const news = dug.filter(x => !own.known.has(x.i)).map(x => x.i); if (news.length) own.fresh = { at: news, t: now }; }
  own.known = new Set(dug.map(x => x.i));
  if (own.fresh && now - own.fresh.t > 1200) own.fresh = null;
  return { g, own, dug, busy, left: Math.max(0, g.left - (own.queue || []).length - (g.dug.length === dug.length ? busy.length : 0)), fresh: own.fresh ? own.fresh.at : [] };
}
function fieldHTML(s, K) {
  const { g, own, dug, busy, left, fresh } = digState(s, K), { w, h } = g, under = new Map(dug.map(x => [x.i, x])), wait = [...busy, ...(own.queue || [])], closed = [], going = [];
  for (let i = 0; i < w * h; i++) if (!under.has(i)) closed.push(i); else if (fresh.includes(i)) going.push(i);
  // a find is drawn whole as soon as one of its squares is open: the sand on top hides the rest
  const seenAt = new Map(); dug.forEach(x => { if (x.k !== undefined && !seenAt.has(x.k)) seenAt.set(x.k, x.i - x.x - x.y * w); });
  const finds = [...seenAt].map(([k, i]) => { const f = g.finds[k], whole = f.have >= f.w * f.h, now = whole && fresh.some(j => (under.get(j) || {}).k === k); return `<g${now ? ' class="dg-find is-whole"' : ''} transform="translate(${FX + i % w * U} ${FY + Math.floor(i / w) * U})"><g opacity=".32" transform="translate(3 5)" style="filter:brightness(0)">${FINDS[f.id][2]()}</g>${FINDS[f.id][2]()}</g>`; }).join('');
  const R = rnd(5), W = FX * 2 + w * U, H = FY * 2 + h * U, all = l => l.map(i => patch(i, w, h).d).join('');
  const lines = [...Array.from({ length: w + 1 }, (_, c) => [FX + c * U, 0, FX + c * U, H]), ...Array.from({ length: h + 1 }, (_, r) => [0, FY + r * U, W, FY + r * U])];
  const sand = list => `<g fill="#9a6a34" stroke="#9a6a34" stroke-width="5">${list.map(i => `<path d="${patch(i, w, h).d}" transform="translate(0 4)"/>`).join('')}</g><g fill="#f1d196" stroke="#f1d196" stroke-width="5">${list.map(i => `<path d="${patch(i, w, h).d}"/>`).join('')}</g><g>${list.map(i => patch(i, w, h).top).join('')}</g>`;
  const svg = `<svg viewBox="0 0 ${W} ${H}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><linearGradient id="dg-u" x2="0" y2="1"><stop stop-color="#7a5530"/><stop offset="1" stop-color="#8d643a"/></linearGradient></defs><path d="M0 0H${W}V${H}H0z" fill="url(#dg-u)"/><path d="${n(230, () => `M${pt(R() * W, R() * H)}h.1`)}" stroke="#5c3b1c" stroke-width="2.400" opacity=".6"/><path d="${n(120, () => `M${pt(R() * W, R() * H)}h.1`)}" stroke="#b98d58" stroke-width="2.200" opacity=".6"/>${finds}
    ${closed.length ? `<path d="${all(closed)}" fill="#2b1706" stroke="#2b1706" stroke-width="7" opacity=".34" transform="translate(0 9)"/>${sand(closed)}` : ''}${going.map(i => `<g class="dg-q is-go">${sand([i])}</g>`).join('')}
    <path d="${lines.map(([a, b, c, d]) => `M${a} ${b + 2.500}L${c} ${d + 2.500}`).join('')}" stroke="#5c3b1c" stroke-width="1.600" opacity=".28"/><path d="${lines.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')}" stroke="#fffaf0" stroke-width="1.500" opacity=".85"/>${lines.slice(1, w).map(([x]) => [5, H - 5].map(y => `<circle cx="${x}" cy="${y + 1.500}" r="3.800" fill="#5c3b1c" opacity=".5"/><circle cx="${x}" cy="${y}" r="3.500" fill="#b67a42"/><circle cx="${x - .8}" cy="${y - .9}" r="1.400" fill="#f0cb94"/>`).join('')).join('')}</svg>`;
  const at0 = own.at !== undefined && !under.has(own.at) ? own.at : closed[0];
  const cells = Array.from({ length: w * h }, (_, i) => {
    const x = under.get(i), isNew = fresh.includes(i) ? ' is-new' : '';
    if (!x) return `<button type="button" class="dg-c${wait.includes(i) ? ' is-next' : ''}" data-dig="${i}" tabindex="${i === at0 ? 0 : -1}" aria-label="Row ${Math.floor(i / w) + 1}, square ${i % w + 1}"></button>`;
    return `<span class="dg-c${isNew}">${x.r ? `<span class="dg-r" title="${K.esc(K.rewardName(x.r))}">${x.r.t === 'item' ? K.tileArt(x.r) : K.rewardArt(x.r, 26)}${x.r.t === 'orbs' ? K.orbs(x.r.n) : ''}</span>` : ''}</span>`;
  }).join('');
  const shovels = busy.map(i => `<div class="dg-s" style="left:${r1((FX + (i % w + .5) * U) / W * 100)}%;top:${r1((FY + (Math.floor(i / w) + .78) * U) / H * 100)}%;width:${r1(56 / W * 100)}%;height:${r1(56 / H * 100)}%">${SPADE}</div>`).join('');
  return `<div class="dg-f${left ? ' can-dig' : ''}">${svg}<div class="dg-g" role="group" aria-label="The field" style="--w:${w};--h:${h}">${cells}</div>${shovels}</div>`;
}
function digHTML(s, K) {
  const g = s.dig, { left, dug } = digState(s, K), size = g.w * g.h, many = Math.min(10, left);
  const field = fieldHTML(s, K), have = k => dug.filter(x => x.k === k).length;
  return `<section class="sp-own sp-dig" aria-label="Treasure Dig"><div class="sp-own-h"><div><h3>Treasure Dig</h3><p>${dug.length >= size ? 'You dug up everything on this beach.' : `Every level gives you 1 dig. Pick a square to dig up what's under it. At level ${size} you have found everything.`}</p></div><div class="sp-own-n"><b>${dug.length} / ${size}</b><span>dug up</span></div></div>
    ${dug.length >= size ? '' : `<div class="dg-go"><span>${left ? `You have ${K.plural(left, 'dig')} left.` : 'No digs left. You get the next one with your next level.'}</span>${many > 1 ? `<button type="button" class="sp-btn is-mini" data-digs="${many}">Dig ${many} squares</button>` : ''}</div>`}
    <div class="dg-w">${field}</div>
    <div class="dg-l">${g.finds.map((f, k) => { const m = have(k), whole = m >= f.w * f.h; return `<div class="dg-i${m ? ' has-any' : ''}${whole ? ' is-whole' : ''}"><div class="dg-p">${findArt(f.id, Math.min(108, FINDS[f.id] ? FINDS[f.id][0] * .62 : 60))}</div><b>${K.esc(f.name)}</b><i>${whole ? 'Found' : `${m} of ${f.w * f.h}`}</i><div class="sp-own-r">${K.tileArt(f.r)}<span>${K.esc(K.rewardName(f.r))}</span></div></div>`; }).join('')}</div></section>`;
}
function wireDig(el, s, K) {
  const own = K.own(), box = el.querySelector('.dg-w');
  own.queue = own.queue || [];
  if (own.left) box.scrollLeft = own.left;
  box.addEventListener('scroll', () => { own.left = box.scrollLeft; }, { passive: true });
  if (own.focus) { const b = el.querySelector('.dg-c[tabindex="0"]'); if (b) b.focus({ preventScroll: true }); }
  // only this part again: the rest of the page stays as it is
  const redraw = () => { const now = document.querySelector('.sp-dig'), st = K.F.state(); if (!now || !st || !st.dig) return; now.insertAdjacentHTML('afterend', digHTML(st, K)); const next = now.nextElementSibling; now.remove(); K.stills(next); wireDig(next, st, K); };
  async function run() {
    if (own.run) return;
    own.run = true;
    while (own.queue.length) {
      const list = own.queue.splice(0, 10), many = list.length > 3;
      own.digging = list; redraw();
      let j = null;
      try { [j] = await Promise.all([K.call('dig', { at: list }), new Promise(ok => setTimeout(ok, K.still() ? 0 : 900))]); }
      catch (e) { own.queue = []; own.digging = null; redraw(); K.say(e.message, 'error'); K.behind(e); break; }
      own.digging = null; redraw();
      if (j.got.items.length || many) { if (!K.still()) await new Promise(ok => setTimeout(ok, 750)); K.got(j.got, 'You dug up'); }
    }
    own.run = false;
  }
  const dig = list => { own.queue.push(...list); if (own.run) redraw(); else run(); };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-dig], [data-digs]');
    if (!b) return;
    const st = K.F.state(), wait = [...(own.digging || []), ...own.queue], left = st.dig.left - own.queue.length - (own.digging && !st.dig.dug.some(x => own.digging.includes(x.i)) ? own.digging.length : 0);
    if (b.dataset.digs) {
      const open = Array.from({ length: st.dig.w * st.dig.h }, (_, i) => i).filter(i => !wait.includes(i) && !st.dig.dug.some(x => x.i === i)), list = [];
      while (list.length < Math.min(10, left) && open.length) list.push(...open.splice(Math.floor(Math.random() * open.length), 1));
      if (list.length) dig(list);
      return;
    }
    const i = Number(b.dataset.dig);
    own.at = i; own.focus = e.detail === 0;     // (pressed with the keyboard: the next square has the focus afterwards)
    if (wait.includes(i)) return;
    if (left < 1) { K.say('No digs left. You get the next one with your next level.'); return; }
    dig([i]);
  });
  el.addEventListener('keydown', e => {
    const b = e.target.closest('[data-dig]'), g = s.dig, go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!b || !go) return;
    e.preventDefault();
    for (let x = Number(b.dataset.dig) % g.w + go[0], y = Math.floor(Number(b.dataset.dig) / g.w) + go[1]; x >= 0 && y >= 0 && x < g.w && y < g.h; x += go[0], y += go[1]) {
      const to = el.querySelector(`[data-dig="${y * g.w + x}"]`);
      if (to) { b.tabIndex = -1; to.tabIndex = 0; own.at = y * g.w + x; to.focus(); return; }
    }
  });
}
export const LOOK = {
  scene: beachScene, air: '', badge, ms, extra: (s, K) => (s.dig ? digHTML(s, K) : ''), wire: (el, s, K) => { if (s.dig) wireDig(el, s, K); },
  // next to the Claim button, when digs are left: down to the field
  more: s => (s.dig && s.dig.left ? { text: `Dig ${s.dig.left === 1 ? '1 square' : `${s.dig.left.toLocaleString()} squares`}`, to: '.sp-dig' } : null),
};
