// The drawings of August's pass (Frixion's 1st Anniversary) and of the birthday event: cake, candles, balloons, tickets, the
// little sugar figures that stand for Frixion's first year, and F6 people. The page (season-anniversary.js, event-7-view.js),
// the effects (season-fx-10.js) and the items' generator (_cloud/season/year.mjs) all draw with these.
export { rnd, r1, pt, at, onCanvas, stamps } from './season-art-5.js?v=1';
export { ring, arcBand } from './season-art-6.js?v=1';
import { rnd, r1, pt, at } from './season-art-5.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join('');
// each: [the colour, darker, darkest, light]
export const BERRY = ['#ff6478', '#d93a52', '#93203a', '#ffc6cc'], CREAM = ['#fff4e1', '#f1d9b5', '#cda878', '#ffffff'], CHOC = ['#74412b', '#522a1b', '#30150d', '#a96d4c'], BLUE = ['#5d76ff', '#3b50da', '#2433a2', '#bcc8ff'],
  SUN = ['#ffcf4d', '#e59e1b', '#9b6210', '#fff2bf'], MINT = ['#6bd6b4', '#33a585', '#1a6a55', '#d3f8eb'], SKY = ['#6cc3ff', '#2f8fd6', '#1a5c94', '#d8f0ff'], PARTY = [BERRY, SUN, BLUE, MINT, CREAM];
const g = (x, y, s, inner, turn = 0, flip = false) => `<g${at(x, y, s, turn, flip)}>${inner}</g>`, cl = c => (c ? ` class="${c}"` : '');

// ---------- candles ----------
export const flame = (x, y, s = 1, cls = '') => g(x, y, s, `<g${cl(cls)}><path d="M0 1C-7 0-8-8-4-13-2-16-1-19 0-24 3-18 8-13 7-6 6-1 3 1 0 1z" fill="#ff9a2e"/><path d="M0 1C-4.500 0-5-6-2.500-9.500-1-12-.5-14 0-17 2-13 5-9 4.500-4.500 4-1 2 1 0 1z" fill="#ffd257"/><path d="M0 .500C-2.200 0-2.500-3-1-5.500L0-8 1.300-5C2.500-3 2 0 0 .500z" fill="#fffbe8"/></g>`);
// a candle of height h, standing on x y
export const candle = (x, y, h = 30, c = BERRY, lit = 1, s = 1, cls = '') => g(x, y, s, `<path d="M-3.500 0V${-h}H3.500V0Q0 1.800-3.500 0z" fill="${c[0]}"/><path d="M1.200 .700V${-h}H3.500V0z" fill="${c[1]}"/><path d="${n(Math.max(1, Math.floor(h / 8)), k => `M-3.500 ${r1(-2.500 - k * 8)}L3.500 ${r1(-6 - k * 8)}v2.600L-3.500 ${r1(.100 - k * 8)}z`)}" fill="#fff" opacity=".85"/><ellipse cy="${-h}" rx="3.500" ry="1.200" fill="${c[3]}"/><path d="M0 ${-h}V${-h - 4}" stroke="#4a2a1a" stroke-width="1.200"/>${lit ? flame(0, -h - 3, .56, cls) : ''}`);
// the big 1 (0 0 is the middle of its foot), as a candle or as a balloon
export const ONE = 'M-15 0V-13H-5V-41L-14-35V-49L-2-58H9V-13H17V0z';
export const one = (x, y, s = 1, c = BLUE, turn = 0, more = '') => g(x, y, s, `<path d="${ONE}" fill="${c[1]}" stroke="${c[2]}" stroke-width="3" stroke-linejoin="round" transform="translate(1.500 1.500)"/><path d="${ONE}" fill="${c[0]}" stroke="${c[0]}" stroke-width="2.500" stroke-linejoin="round"/><path d="M-11-3H13M2-15V-52M-12-38L-3-46" stroke="${c[3]}" stroke-width="2.200" stroke-linecap="round" fill="none" opacity=".9"/>${more}`, turn);

// ---------- on a cake ----------
export const rosette = (x, y, s = 1, c = CREAM) => g(x, y, s, `<path d="M-10 0C-12-5-8-8-5-8-6-12-2-13 0-17 2-13 6-12 5-8 8-8 12-5 10 0 6 3-6 3-10 0z" fill="${c[1]}"/><path d="M-9-1C-10-5-6-7-4-7-5-11-1-12 0-16 1-12 3-11 2-8-2-4-6-2-9-1z" fill="${c[3]}"/><path d="M-9-2C-4 0 4-1 9-4M-4.500-7.500C-1-6 3-7 5-9" stroke="${c[2]}" stroke-width="1" fill="none" opacity=".55" stroke-linecap="round"/>`);
export const strawberry = (x, y, s = 1, turn = 0) => g(x, y, s, '<path d="M0-9C7-14 14-8 12-1 10 7 4 12 0 14-4 12-10 7-12-1-14-8-7-14 0-9z" fill="#e23349"/><path d="M4-10C10-12 13-7 12-1 10 7 4 12 0 14 7 6 8-3 4-10z" fill="#ad1a34"/><path d="M-7-4l.6 1.800M-3 2l.6 1.800M3-3l-.4 1.800M7-3l-.6 1.800M-6 4l.6 1.500M4 5l-.6 1.500M0 8v1.600" stroke="#ffe08a" stroke-width="1.300" stroke-linecap="round"/><path d="M-9-9C-6-13-3-12 0-10 3-12 6-13 9-9 6-7 3-7 0-8-3-7-6-7-9-9z" fill="#4f9e3a"/><path d="M0-9C0-13 1-15 3-16" stroke="#3a7a2a" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M-9-3C-9-6-8-7-6-7" stroke="#ffb3bb" stroke-width="1.600" fill="none" stroke-linecap="round"/>', turn);
export const cherry = (x, y, s = 1) => g(x, y, s, '<path d="M0-6C1-12 5-15 9-16" stroke="#4d7a2c" stroke-width="1.600" fill="none" stroke-linecap="round"/><circle r="7" fill="#c71f3a"/><path d="M3-6.300A7 7 0 0 1-2 6.700C4 4 5-2 3-6.300z" fill="#86102a"/><path d="M-4-2C-4-4-3-5-1-5" stroke="#ffb3bb" stroke-width="1.500" fill="none" stroke-linecap="round"/>');
export const sprinkles = (seed, k, x0, y0, x1, y1, w = 2, len = 5, cols = [BERRY[0], SUN[0], BLUE[0], MINT[0], '#fff']) => { const R = rnd(seed * 71 + 9); R(); const d = cols.map(() => ''); for (let i = 0; i < k; i++) { const a = R() * Math.PI, x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); d[i % cols.length] += `M${pt(x, y)}l${pt(Math.cos(a) * len, Math.sin(a) * len)}`; } return d.map((v, i) => (v ? `<path d="${v}" stroke="${cols[i]}" stroke-width="${w}" stroke-linecap="round"/>` : '')).join(''); };
// one storey of a cake: x y is the middle of its floor, w its width, h its height. c: icing, o.drip: the colour that runs down
const flat = .16;
export function tier(x, y, w, h, c = CREAM, o = {}) {
  const a = w / 2, b = r1(a * flat), top = y - h, R = rnd((o.seed || 1) * 53 + 7); R();
  const side = (x0, x1, col, k = 1) => `<path d="M${pt(x + x0 * a, y + b * Math.sqrt(1 - x0 * x0))}V${r1(top + b * Math.sqrt(1 - x0 * x0))}A${r1(a)} ${b} 0 0 0 ${pt(x + x1 * a, top + b * Math.sqrt(1 - x1 * x1))}V${r1(y + b * Math.sqrt(1 - x1 * x1))}A${r1(a)} ${b} 0 0 1 ${pt(x + x0 * a, y + b * Math.sqrt(1 - x0 * x0))}z" fill="${col}"${k < 1 ? ` opacity="${k}"` : ''}/>`;
  let s = side(-1, 1, c[0]) + side(.38, 1, c[1], .55) + side(.74, 1, c[1]) + side(-.84, -.7, c[3], .7);
  if (o.sponge) s = side(-1, 1, '#e8bd7c') + side(.4, 1, '#c98f4d', .6) + `<path d="${n(Math.round(w / 9), () => { const q = R() * 1.900 - .95; return `M${pt(x + q * a, y - 3 - R() * (h - 6) + b * Math.sqrt(1 - q * q))}h1.200`; })}" stroke="#a86f34" stroke-width="1.500" stroke-linecap="round" opacity=".7"/>`;
  s += `<ellipse cx="${r1(x)}" cy="${r1(top)}" rx="${r1(a)}" ry="${b}" fill="${o.sponge ? '#f5d59c' : c[3] === '#ffffff' ? '#fffaf0' : c[3]}"/><ellipse cx="${r1(x)}" cy="${r1(top)}" rx="${r1(a * .93)}" ry="${r1(b * .88)}" fill="${o.sponge ? '#ecc88a' : c[0]}"/>`;
  if (o.drip) s += drip(x, top, w, h * .5, o.drip, o.seed || 1);
  return s;
}
// what runs down from the top edge
export function drip(x, top, w, most, c, seed = 1) {
  const a = w / 2, b = a * flat, R = rnd(seed * 37 + 3), k = Math.max(5, Math.round(w / 17)); R();
  const edge = q => [x + q * a, top + b * Math.sqrt(Math.max(0, 1 - q * q))]; let d = `M${pt(...edge(-1))}`, li = '';
  for (let i = 0; i < k; i++) { const q0 = -Math.cos(i / k * Math.PI), q1 = -Math.cos((i + 1) / k * Math.PI), qm = (q0 + q1) / 2, len = most * (.35 + R() * .65), [mx, my] = edge(qm), [ex, ey] = edge(q1), hw = (ex - edge(q0)[0]) * .3; d += `Q${pt(mx - hw * 1.500, my + 2)} ${pt(mx - hw, my + len * .6)}Q${pt(mx, my + len * 1.250)} ${pt(mx + hw, my + len * .6)}Q${pt(mx + hw * 1.500, my + 2)} ${pt(ex, ey)}`; if (i % 2 === 0 && i < k * .7) li += `M${pt(mx - hw * .3, my + len * .25)}v${r1(len * .3)}`; }
  return `<path d="${d}A${r1(a)} ${r1(b)} 0 0 0 ${pt(...edge(-1))}z" fill="${c[1]}" transform="translate(0 1.500)"/><path d="${d}A${r1(a)} ${r1(b)} 0 0 0 ${pt(...edge(-1))}z" fill="${c[0]}"/><path d="${li}" stroke="${c[3]}" stroke-width="1.800" stroke-linecap="round" opacity=".8"/><ellipse cx="${r1(x)}" cy="${r1(top)}" rx="${r1(a * .98)}" ry="${r1(b * .95)}" fill="${c[0]}"/><path d="M${pt(x - a * .8, top - b * .28)}A${r1(a * .92)} ${r1(b * .86)} 0 0 1 ${pt(x - a * .1, top - b * .84)}" stroke="${c[3]}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>`;
}
export const plate = (x, y, w, c = ['#f7f3ec', '#cfc6b8', '#9a8f80']) => `<ellipse cx="${x}" cy="${r1(y + 5)}" rx="${r1(w / 2)}" ry="${r1(w * .085)}" fill="${c[2]}"/><ellipse cx="${x}" cy="${y}" rx="${r1(w / 2)}" ry="${r1(w * .085)}" fill="${c[0]}"/><ellipse cx="${x}" cy="${r1(y - .500)}" rx="${r1(w * .45)}" ry="${r1(w * .07)}" fill="${c[1]}" opacity=".5"/>`;
// a slice, seen from the side: two sponges, jam, cream, a strawberry on top
export const slice = (x, y, s = 1, turn = 0, lit = 0, cls = '') => g(x, y, s, `<path d="M-26 0V-22L20-28 27-24V0L22 4H-20z" fill="#e8bd7c"/><path d="M20 4L27 0V-24L20-28z" fill="#c98f4d"/><path d="M-26-9L20-12 27-9V-14L20-17-26-14z" fill="${CREAM[3]}"/><path d="M-26-12L20-15 27-12V-14L20-17-26-14z" fill="#e23349"/><path d="M-27-21C-24-31 14-39 27-31 30-27 28-19 25-20 23-14 19-15 18-20 12-19 13-13 9-13 5-13 6-19 1-19-4-19-3-12-7-12-11-12-10-18-14-18-18-18-17-13-21-13-26-13-28-17-27-21z" fill="${BERRY[0]}"/><path d="M-22-23C-14-29 6-33 18-32" stroke="${BERRY[3]}" stroke-width="2.200" fill="none" stroke-linecap="round"/>${rosette(-9, -26, .72)}${lit ? candle(8, -29, 19, BLUE, 1, .9, cls) : strawberry(9, -35, .72, 8)}`, turn);
export const cupcake = (x, y, s = 1, c = BERRY, top = '', cup = BLUE) => g(x, y, s, `<path d="M-15-14H15L11 4Q0 7-11 4z" fill="${cup[0]}"/><path d="M6-14H15L11 4Q8 5.500 4 5.800z" fill="${cup[1]}"/><path d="M-10-13L-7.500 5M-4-13L-3 5.800M3-13L2.500 5.800M9.500-13L7.500 5" stroke="${cup[3]}" stroke-width="1.300" opacity=".75"/><path d="M-18-13C-21-20-15-23-12-23-13-30-7-32-4-32-3-37 1-39 2-42 5-38 6-35 5-32 10-32 14-28 12-23 17-23 21-18 18-13 10-9-10-9-18-13z" fill="${c[1]}"/><path d="M-16-14C-18-19-13-21-10-21-11-28-5-30-2-30-1-35 1-37 2-40 3-36 3-33 1-30 6-28 2-20-4-17-9-15-12-14-16-14z" fill="${c[0]}"/><path d="M-13-17C-6-15 6-16 14-20M-8-25C-2-23 5-24 9-27" stroke="${c[3]}" stroke-width="1.700" fill="none" stroke-linecap="round" opacity=".85"/>${top}`);

// ---------- the party ----------
export const balloon = (x, y, s = 1, c = BERRY, turn = 0, cls = '', len = 46) => g(x, y, s, `<g${cl(cls)}>${len ? `<path d="M0 24C5 ${24 + len * .3}-5 ${24 + len * .6} 1 ${24 + len}" stroke="#fff" stroke-width="1.100" opacity=".6" fill="none"/>` : ''}<path d="M-3.500 25L0 20 3.500 25z" fill="${c[1]}"/><path d="M0-24C13-24 18-14 18-4 18 9 8 21 0 22-8 21-18 9-18-4-18-14-13-24 0-24z" fill="${c[0]}"/><path d="M7-22.500C15-20 18-12 18-4 18 9 8 21 0 22 10 13 14-6 7-22.500z" fill="${c[1]}"/><path d="M-12-6C-12-13-9-17-5-19" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/><circle cx="-12" cy=".500" r="1.500" fill="#fff" opacity=".7"/></g>`, turn);
// a string of flags from one place to another, hanging down by d
export function bunting(x0, y0, x1, y1, d, k, s = 1, cols = PARTY, from = 0) {
  const p = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + d * 4 * t * (1 - t)], f = i => { const t = (i + .5) / k, [x, y] = p(t), [ax, ay] = p(t - .01), [bx, by] = p(t + .01), c = cols[(i + from) % cols.length]; return g(x, y, s, `<path d="M-9-.500H9L0 19z" fill="${c[0]}"/><path d="M2-.500H9L0 19z" fill="${c[1]}"/><path d="M-9-.500H9V2H-9z" fill="${c[3]}" opacity=".8"/>`, Math.atan2(by - ay, bx - ax) * 57.300); };
  return `<path d="M${pt(x0, y0)}Q${pt((x0 + x1) / 2, (y0 + y1) / 2 + d * 2)} ${pt(x1, y1)}" stroke="#fff" stroke-width="${r1(1.600 * s)}" fill="none" opacity=".75"/>` + n(k, f);
}
// a string of warm lamps; on: how many of them are lit
export function lamps(x0, y0, x1, y1, d, k, s = 1, on = k, cls = () => '') {
  const p = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + d * 4 * t * (1 - t)];
  return `<path d="M${pt(x0, y0)}Q${pt((x0 + x1) / 2, (y0 + y1) / 2 + d * 2)} ${pt(x1, y1)}" stroke="#1b0e14" stroke-width="${r1(1.800 * s)}" fill="none"/>` + n(k, i => { const [x, y] = p((i + .5) / k), l = i < on; return g(x, y, s, `${l ? `<circle cy="7" r="13" fill="#ffd98a" opacity=".16"/>` : ''}<path d="M-2-1H2V3H-2z" fill="#3a2a26"/><path${l ? cl(cls(i)) : ''} d="M0 2.500C5 2.500 5.500 7 4 9.500 3 11.500 1.500 13 0 13S-3 11.500-4 9.500C-5.500 7-5 2.500 0 2.500z" fill="${l ? '#ffe3a1' : '#6b5550'}"/>${l ? '<path d="M-1.500 5.500C-2.500 7-2 8.500-1.500 9.500" stroke="#fff" stroke-width="1.200" fill="none" stroke-linecap="round"/>' : ''}`); });
}
// a prize ticket, 60 x 30, with the notches at its ends
export const TICKET = 'M-30-15H30V-4.500A4.500 4.500 0 0 0 30 4.500V15H-30V4.500A4.500 4.500 0 0 0-30-4.500z';
export const ticket = (x, y, s = 1, turn = 0, c = SUN, mark = '') => g(x, y, s, `<path d="${TICKET}" fill="${c[2]}" transform="translate(0 1.800)"/><path d="${TICKET}" fill="${c[0]}"/><path d="M-22-11H22V11H-22z" fill="none" stroke="${c[2]}" stroke-width="1.300" stroke-dasharray="3 2.200" opacity=".75"/>${mark || `<path d="M-10-6.500H10A1.500 1.500 0 0 1 11.500-5V3A1.500 1.500 0 0 1 10 4.500H-1L-6 9V4.500H-10A1.500 1.500 0 0 1-11.500 3V-5A1.500 1.500 0 0 1-10-6.500z" fill="${c[2]}"/>`}<path d="M-26-12.500H26" stroke="${c[3]}" stroke-width="1.600" opacity=".8"/>`, turn);
export const gift = (x, y, w, h, c = BERRY, r = CREAM, turn = 0) => `<g${at(x, y, 1, turn)}><path d="M${r1(-w / 2)} ${r1(-h)}H${r1(w / 2)}V0H${r1(-w / 2)}z" fill="${c[0]}"/><path d="M${r1(w * .22)} ${r1(-h)}H${r1(w / 2)}V0H${r1(w * .22)}z" fill="${c[1]}"/><path d="M${r1(-w * .09)} ${r1(-h)}H${r1(w * .09)}V0H${r1(-w * .09)}z" fill="${r[0]}"/><path d="M${r1(-w * .56)} ${r1(-h - h * .2)}H${r1(w * .56)}V${r1(-h + 1)}H${r1(-w * .56)}z" fill="${c[3]}"/><path d="M${r1(-w * .56)} ${r1(-h - h * .2)}H${r1(w * .56)}V${r1(-h + 1)}H${r1(-w * .56)}z" fill="${c[0]}" opacity=".55"/><path d="M${r1(-w * .1)} ${r1(-h - h * .2)}H${r1(w * .1)}V${r1(-h + 1)}H${r1(-w * .1)}z" fill="${r[0]}"/>${g(0, -h * 1.200, w / 46, `<path d="M0 0C-6-14-20-13-17-4-15 1-6 1 0 0zM0 0C6-14 20-13 17-4 15 1 6 1 0 0z" fill="${r[0]}"/><path d="M-3-3C-8-9-14-9-13-5M3-3C8-9 14-9 13-5" stroke="${r[2]}" stroke-width="1.600" fill="none"/><ellipse cy="-1.500" rx="3.600" ry="3.200" fill="${r[1]}"/>`)}</g>`;
export const hat = (x, y, s = 1, c = BLUE, turn = 0, two = SUN) => g(x, y, s, `<path d="M0-30L13 0Q0 5-13 0z" fill="${c[0]}"/><path d="M0-30L13 0Q8 2.500 3 3z" fill="${c[1]}"/><path d="M-7.500-13L3.300-22.500 4.900-18.700-9.800-7.500zM-11.900-2.500L8.200-11.200 10-7-6 2z" fill="${two[0]}"/><path d="M0-36L1.700-32.500 5.500-32 2.700-29.300 3.400-25.500 0-27.300-3.400-25.500-2.700-29.300-5.500-32-1.700-32.500z" fill="${two[0]}"/><path d="${n(7, k => `M${r1(-12 + k * 4)} ${r1(1.500 + Math.sin(k / 6 * 3.140) * 1.800)}h.1`)}" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`, turn);
export const popper = (x, y, s = 1, turn = 0, c = BLUE) => g(x, y, s, `<path d="M-9-13L0 22 9-13z" fill="${c[0]}"/><path d="M2-13L0 22 9-13z" fill="${c[1]}"/><path d="M-6.500-3L6.500-3 5.300 2-5.300 2zM-3.800 7.500H3.800L2.600 12-2.600 12z" fill="${SUN[0]}"/><ellipse cy="-13" rx="9" ry="3" fill="${c[2]}"/><path d="M0 22L-1 28" stroke="#fff" stroke-width="1.300"/>`, turn);
// paper in the air: small squares, dots and curls
export function confetti(seed, k, x0, y0, x1, y1, s = 1, cols = [BERRY[0], SUN[0], BLUE[0], MINT[0], '#fff']) {
  const R = rnd(seed * 97 + 11); R(); const d = cols.map(() => ''), o = [];
  for (let i = 0; i < k; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), a = R() * 6.280, w = (2.200 + R() * 2.400) * s, h = w * (.4 + R() * .5), c = Math.cos(a), q = Math.sin(a), j = i % cols.length; if (i % 7 === 3) o.push(`<path d="M${pt(x, y)}q${pt(c * 5 * s - q * 4 * s, q * 5 * s + c * 4 * s)} ${pt(c * 8 * s, q * 8 * s)}t${pt(c * 8 * s, q * 8 * s)}" stroke="${cols[j]}" stroke-width="${r1(1.700 * s)}" fill="none" stroke-linecap="round"/>`); else d[j] += `M${pt(x - c * w + q * h, y - q * w - c * h)}l${pt(2 * c * w, 2 * q * w)}l${pt(-2 * q * h, 2 * c * h)}l${pt(-2 * c * w, -2 * q * w)}z`; }
  return d.map((v, i) => (v ? `<path d="${v}" fill="${cols[i]}"/>` : '')).join('') + o.join('');
}
export const streamer = (x, y, len, turn = 0, c = BERRY[0], w = 3) => `<g${at(x, y, 1, turn)}><path d="M0 0${n(Math.max(1, Math.round(len / 14)), k => `q${k % 2 ? -9 : 9} 3.500 0 7t0 7`)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/></g>`;
// Frixion's sign: the speech bubble
export const BUBBLE = 'M-20-17H20A4 4 0 0 1 24-13V9A4 4 0 0 1 20 13H-3L-13 22V13H-20A4 4 0 0 1-24 9V-13A4 4 0 0 1-20-17z';
export const bubble = (x, y, s = 1, c = CREAM, inner = '', turn = 0) => g(x, y, s, `<path d="${BUBBLE}" fill="${c[1]}" transform="translate(1.500 2)"/><path d="${BUBBLE}" fill="${c[0]}"/>${inner}`, turn);
const lines = c => `<path d="M-15-8H13M-15-1H6M-15 6H-2" stroke="${c}" stroke-width="3.400" stroke-linecap="round"/>`;

// ---------- F6 people (Frixion's avatar body: a round head, square arms and legs). x y: between the feet ----------
// c: shirt, o: { skin, legs, up: arms up, hold: what the right hand holds, hat: a colour, flip, cls, arm: a class for the raised arm }
export const SKIN = ['#f3c9a0', '#d9a06a', '#a86b42', '#7a4a2c', '#ffdcb8'];
export function person(x, y, s = 1, c = BLUE, o = {}) {
  const sk = o.skin || SKIN[0], dk = '#00000026', legs = o.legs || '#2c3048', arm = (m, up) => `<g transform="translate(${m * 12.500} -37)rotate(${up ? m * -162 : o.hold && m > 0 ? -62 : 0})"${''}><g${up && m > 0 ? cl(o.arm) : ''}><path d="M-3.500-1.500H3.500V12H-3.500z" fill="${c[m > 0 ? 1 : 0]}"/><path d="M-3.500 12H3.500V17.500H-3.500z" fill="${sk}"/>${o.hold && m > 0 ? `<g transform="translate(0 18)rotate(${up ? 162 : 62})">${o.hold}</g>` : ''}</g></g>`;
  return g(x, y, s, `${o.air ? '' : '<ellipse rx="15" ry="2.600" fill="#000" opacity=".3"/>'}<g${cl(o.cls)}><path d="M-8.500-19H-.500V0H-8.500zM.500-19H8.500V0H.500z" fill="${legs}"/><path d="M5-19H8.500V0H5zM-4-19H-.500V0H-4z" fill="${dk}"/>${arm(-1, o.up === 2)}<path d="M-9-39H9V-18.500H-9z" fill="${c[0]}"/><path d="M4-39H9V-18.500H4z" fill="${c[1]}"/>${o.mark ? `<g transform="translate(-1 -29)scale(.24)"><path d="${BUBBLE}" fill="#fff"/></g>` : ''}<path d="M-7.500-52C-7.500-55.500 7.500-55.500 7.500-52V-43C7.500-39.500-7.500-39.500-7.500-43z" fill="${sk}"/><path d="M4-54.200C6-53.800 7.500-53 7.500-52V-43C7.500-41.500 6-40.900 4-40.600z" fill="${dk}"/><path d="M-3.300-49.500v2.400M2.700-49.500v2.400" stroke="#1d1418" stroke-width="1.700" stroke-linecap="round"/><path d="M-3.300-44.800Q-.300-42.300 2.700-44.800" stroke="#1d1418" stroke-width="1.300" fill="none" stroke-linecap="round"/>${o.hair ? `<path d="M-8.300-47V-52.500C-8.500-58 8.500-58 8.300-52.500V-48L6.500-51.500H-6.500z" fill="${o.hair}"/>` : ''}${o.hat ? hat(0, -54.500, .52, o.hat, 0) : ''}${o.top ? `<g transform="translate(0 -54.500)">${o.top}</g>` : ''}${arm(1, !!o.up)}</g>`, 0, o.flip);
}

// a baker's hat (on the head), a piping bag (its tip is 0 0, it points down) and a ladder of height h
export const CHEF = '<path d="M-7 1V-4C-13-5-12-13-6-12-4-17 4-17 6-12 12-13 13-5 7-4V1Q0 3-7 1z" fill="#fff"/><path d="M3 2V-4C6-4 9-7 8-12 13-12 12-5 7-4V1z" fill="#d5dbe8"/><path d="M-7-3Q0-1 7-3" stroke="#c3cbdc" stroke-width="1.200" fill="none"/>';
export const bag = (c = BERRY) => `<path d="M-1.600 0L-2.500-4H2.500L1.600 0z" fill="#9aa3b8"/><path d="M-2.700-4L-7.500-19C-5-22 5-22 7.500-19L2.700-4z" fill="#fff"/><path d="M1-4L3-20C5-20.500 7-20 7.500-19L2.700-4z" fill="#d5dbe8"/><path d="M-5.500-13L5.500-13 3.600-7H-3.600z" fill="${c[0]}"/><path d="M-5-20.500C-6-25 6-25 5-20.500z" fill="#e9edf6"/>`;
export const ladder = (x, y, h, s = 1, turn = 0, c = ['#c98f4d', '#8c5a26']) => g(x, y, s, `<path d="M-8 0L-6 ${-h}M8 0L6 ${-h}" stroke="${c[1]}" stroke-width="3.600" stroke-linecap="round"/><path d="M-8 0L-6 ${-h}M8 0L6 ${-h}" stroke="${c[0]}" stroke-width="2.200" stroke-linecap="round"/><path d="${n(Math.floor(h / 10), k => `M${r1(-7.600 + k * .15)} ${-6 - k * 10}H${r1(7.600 - k * .15)}`)}" stroke="${c[0]}" stroke-width="2.200"/>`, turn);

// ============================================================
// THE FIRST YEAR IN SUGAR: one little figure for each big thing that came to Frixion, about 24 high, 0 0 in the middle
// ============================================================
const S = (inner, a = '#fff') => `<g stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
export const SUGAR = {
  // August and September 2026
  chat: S(`<g transform="scale(.5)">${bubble(0, 0, 1, ['#ffffff', '#c5cbe0'], lines(BLUE[0]))}</g>`),
  hash: S(`<path d="M-3-10L-6 10M7-10L4 10M-10-4H10.500M-11 4H9.500" stroke="${BLUE[2]}" stroke-width="4.600"/><path d="M-3-10L-6 10M7-10L4 10M-10-4H10.500M-11 4H9.500" stroke="#fff" stroke-width="2.800"/>`),
  heart: S(`<path d="M0 10C-7 5-12 0-11-6-10-11-3-11 0-6 3-11 10-11 11-6 12 0 7 5 0 10z" fill="${BERRY[0]}"/><path d="M6-9.500C9-9 11-8 11-6 12 0 7 5 0 10 6 2 8-4 6-9.500z" fill="${BERRY[1]}"/><path d="M-7.500-5C-7-7-6-7.500-4.500-7.500" stroke="#fff" stroke-width="2" fill="none"/>`),
  gif: S(`<path d="M-13-9H13V9H-13z" fill="${MINT[1]}"/><path d="M-13-9H13V7H-13z" fill="${MINT[0]}"/><path d="M-4.500-3.500C-6-5.500-10-5-10-.5S-6 4.500-4.500 2.500V0H-6.500M-.5-4.500V3.500M4 3.500V-4.500H9M4-.5H8" stroke="#fff" stroke-width="2.200" fill="none"/>`),
  friends: S(`<circle cx="-5" cy="-5" r="4.500" fill="${SUN[0]}"/><path d="M-13 10C-13-1 3-1 3 10z" fill="${SUN[0]}"/><circle cx="6" cy="-4" r="4" fill="${SUN[1]}"/><path d="M5 1.500C10 1 13.500 4 13.500 10H5C5 6 5 3.500 3 2z" fill="${SUN[1]}"/>`),
  orb: S('<circle r="10.500" fill="#1f8fb8"/><circle r="9.500" cx="-.6" cy="-.6" fill="#4fd0ee"/><circle r="6" cx="-1" cy="-1" fill="none" stroke="#c4f5ff" stroke-width="2"/><path d="M-6-5C-5-7-3-8-1-8" stroke="#fff" stroke-width="2.200" fill="none"/>'),
  poll: S('<path d="M-12-10H12V10H-12z" fill="#fff"/><path d="M-9-5.500H5M-9 0H9M-9 5.500H0" stroke="#ffb0ba" stroke-width="3.600"/><path d="M-9-5.500H1M-9 0H6M-9 5.500H-5" stroke="#d93a52" stroke-width="3.600"/>'),
  bot: S(`<path d="M0-13V-9M-13-1V4M13-1V4" stroke="#8f9ad8" stroke-width="2.200"/><circle cy="-13" r="2" fill="${BERRY[0]}"/><path d="M-10-9H10Q12-9 12-7V7Q12 9 10 9H-10Q-12 9-12 7V-7Q-12-9-10-9z" fill="${BLUE[1]}"/><path d="M-10-9H8Q10-9 10-7V5Q10 7 8 7H-10Q-12 7-12 5V-7Q-12-9-10-9z" fill="${BLUE[0]}"/><path d="M-5-3v2.500M4-3v2.500" stroke="#fff" stroke-width="3"/><path d="M-4 3.500H3" stroke="#fff" stroke-width="1.800"/>`),
  // October
  pad: S('<path d="M-8-7H8C14-7 15 8 11 9 8 9 7 4 5 4H-5C-7 4-8 9-11 9-15 8-14-7-8-7z" fill="#e9ecf5"/><path d="M8-7C14-7 15 8 11 9 8 9 7 4 5 4 9 3 10-3 8-7z" fill="#b8bfd2"/><path d="M-7-4V2M-10-1H-4" stroke="#3b4260" stroke-width="2.200"/><circle cx="5" cy="1" r="1.700" fill="#d93a52"/><circle cx="8" cy="-3" r="1.700" fill="#3b50da"/>'),
  sprout: S('<path d="M-9 3H9L6 11H-6z" fill="#b8623a"/><path d="M-10 1H10V4H-10z" fill="#d98250"/><path d="M0 1V-6" stroke="#3c832c" stroke-width="2.400"/><path d="M0-4C-10-3-11-11-10-13-3-13 0-9 0-4z" fill="#6fbf46"/><path d="M0-6C9-5 11-11 10-13 4-13 0-11 0-6z" fill="#4f9e3a"/>'),
  cookie: S('<circle r="11" fill="#a86a34"/><circle r="10" cx="-.6" cy="-.6" fill="#d99a55"/><path d="M-5-5h.1M3-6h.1M-1 1h.1M6 1h.1M-6 4h.1M2 7h.1" stroke="#54270f" stroke-width="3.800"/><path d="M-8-2C-8-5-6-7-4-8" stroke="#f3c48a" stroke-width="1.600" fill="none"/>'),
  note: S(`<path d="M-5 7V-9L9-12V4" stroke="${MINT[2]}" stroke-width="2.800" fill="none"/><path d="M-5-9L9-12V-7L-5-4z" fill="${MINT[1]}"/><ellipse cx="-8" cy="7.500" rx="4.400" ry="3.400" fill="${MINT[1]}"/><ellipse cx="6" cy="4.500" rx="4.400" ry="3.400" fill="${MINT[1]}"/>`),
  aura: S('<circle r="12" fill="none" stroke="#ffe08a" stroke-width="1.600" stroke-dasharray="2 3"/><circle r="6.500" fill="#ffcf4d"/><path d="M0-12L2-5 9-8 5-2 12 0 5 2 9 8 2 5 0 12-2 5-9 8-5 2-12 0-5-2-9-8-2-5z" fill="#ff9a2e"/><circle r="4" fill="#fffbe8"/>'),
  pumpkin: S('<path d="M0-7C1-11 3-12 5-12" stroke="#4d7a2c" stroke-width="2.600" fill="none"/><path d="M-4-7C-13-8-14 10-5 10H5C14 10 13-8 4-7 2-8-2-8-4-7z" fill="#e8791c"/><path d="M4-7C13-8 14 10 5 10H2C8 6 8-3 4-7z" fill="#b8530c"/><path d="M-7-1L-3-1-5-4zM3-1L7-1 5-4zM-7 3Q0 8 7 3L4 4 2.500 3 0 5-2.500 3-4 4z" fill="#3a1404"/>'),
  phone: S('<path d="M-7-12H7Q8-12 8-11V11Q8 12 7 12H-7Q-8 12-8 11V-11Q-8-12-7-12z" fill="#232840"/><path d="M-6-9H6V8H-6z" fill="#8fa2ff"/><g transform="translate(0 -1)scale(.2)"><path d="M-20-17H20A4 4 0 0 1 24-13V9A4 4 0 0 1 20 13H-3L-13 22V13H-20A4 4 0 0 1-24 9V-13A4 4 0 0 1-20-17z" fill="#fff"/></g><path d="M-2 10H2" stroke="#fff" stroke-width="1.300"/>'),
  // November
  chip: S(`<circle r="11.500" fill="#fff"/><circle r="11.500" fill="none"/><path d="M0-11.500V-7M0 11.500V7M-11.500 0H-7M11.500 0H7M-8-8L-5-5M8 8L5 5M8-8L5-5M-8 8L-5 5" stroke="${BERRY[1]}" stroke-width="4" stroke-linecap="butt"/><circle r="7" fill="${BERRY[1]}"/><circle r="5.400" fill="none" stroke="#fff" stroke-width="1.100" stroke-dasharray="1.500 1.500"/><path d="M0-3.500L3 0 0 3.500-3 0z" fill="#fff"/>`),
  die: S('<path d="M0-12L11-6 0 0-11-6z" fill="#fff"/><path d="M-11-6L0 0V12L-11 6z" fill="#e4dfe6"/><path d="M11-6L0 0V12L11 6z" fill="#b9b2c0"/><path d="M0-6h.1M-8-1h.1M-3 7h.1M3.500 5h.1M7.500 3h.1M5.500-.5h.1" stroke="#c71f3a" stroke-width="2.700"/>'),
  egg: S(`<path d="M0-12C6-12 9-3 9 2 9 8 5 11 0 11S-9 8-9 2C-9-3-6-12 0-12z" fill="${SUN[0]}"/><path d="M-8.500-1L-5-4-2-1 1-4 4-1 8-4.500 9 1 5 4 2 1-1 4-4 1-7 4-9 2z" fill="${BERRY[0]}"/><path d="M4-10C7.500-8 9-2 9 2 9 8 5 11 0 11 7 6 7-4 4-10z" fill="#00000022"/><path d="M-4-7C-3-9-2-9.500-1-9.500" stroke="#fff" stroke-width="1.700" fill="none"/>`),
  maze: S('<path d="M-11-11H11V11H-11z" fill="#eaf6f1"/><path d="M-11-11H11V11H-11zM-5.500-11V0H0M5.500-5.500V5.500H-5.500V11M0-5.500H5.500" stroke="#1a6a55" stroke-width="2.400" fill="none"/><path d="M8.500 8.500h.1" stroke="#e59e1b" stroke-width="4.500"/>'),
  hole: S('<ellipse rx="13" ry="4.500" fill="#ffb547" transform="rotate(-18)"/><circle r="8" fill="#ffe3ad"/><circle r="6.600" fill="#050308"/><path d="M-12.600 2.500C-6 6 8 2 12.600-4" stroke="#fffaf0" stroke-width="2" fill="none"/>'),
  screen: S(`<path d="M-13-10H13V6H-13z" fill="#232840"/><path d="M-11-8H11V4H-11z" fill="${SKY[0]}"/><path d="M-4-6L5-2-4 2z" fill="#fff"/><path d="M-5 11H5M0 6V11" stroke="#232840" stroke-width="2.600"/>`),
  // December
  card: S('<path d="M-14-9H14Q15-9 15-8V8Q15 9 14 9H-14Q-15 9-15 8V-8Q-15-9-14-9z" fill="#1d2540"/><path d="M4-9H14Q15-9 15-8V8Q15 9 14 9H-3z" fill="#2c3a66"/><path d="M-11-4H-5V1H-11z" fill="#ffcf4d"/><path d="M-11 5H-1M2 5H7" stroke="#fff" stroke-width="1.700"/><circle cx="10" cy="-4" r="2.600" fill="#ff6478"/>'),
  gem: S('<path d="M-11-4L-6-11H6L11-4 0 12z" fill="#2f6fe0"/><path d="M-11-4L-6-11-4-4 0 12z" fill="#6ca4ff"/><path d="M-4-4L0-11 4-4 0 12z" fill="#4a86f2"/><path d="M-6-11H0L-4-4z" fill="#c4dcff"/><path d="M0-11H6L4-4z" fill="#8fbaff"/><path d="M-11-4H11" stroke="#d8e8ff" stroke-width="1"/>'),
  knight: S('<path d="M-7 11H8V7H-7z" fill="#cbbfa9"/><path d="M-6 7C-6 1 0-1 0-4-3-1-7-2-8-1L-10-4C-7-8-4-11 1-12L2-14 5-11C10-7 9 1 7 7z" fill="#fff6e4"/><path d="M5-11C10-7 9 1 7 7H3C6 0 7-6 5-11z" fill="#d9c9ac"/><path d="M-3-7h.1" stroke="#3a2a1a" stroke-width="2"/>'),
  crown: S(`<path d="M-12 8L-14-7-6-1 0-11 6-1 14-7 12 8z" fill="${SUN[0]}"/><path d="M0-11L6-1 14-7 12 8H3z" fill="${SUN[1]}"/><path d="M-12 8H12V11H-12z" fill="${SUN[2]}"/><path d="M0 3h.1M-7 4h.1M7 4h.1" stroke="#d93a52" stroke-width="3.400"/>`),
  glove: S('<path d="M-6 11V4C-11 1-12-3-10-4-8-5-7-2-6-2V-9C-6-11-3-11-3-9V-11C-3-13 0-13 0-11V-10C0-12 3-12 3-10V-8C3-10 6-10 6-8V4L5 11z" fill="#ffcf4d"/><path d="M3-8C3-10 6-10 6-8V4L5 11H0C4 5 4-2 3-8z" fill="#e59e1b"/><path d="M-3-9V-3M0-10V-3M3-8V-3" stroke="#9b6210" stroke-width="1"/><path d="M-7 7H6V11H-7z" fill="#d93a52"/>'),
  call: S(`<path d="M-9-10C-6-13-3-9-2-6-1-4-4-3-4-2-3 1 0 4 3 5 4 5 5 2 7 3 10 4 13 7 10 10 3 16-15-2-9-10z" fill="${MINT[1]}"/><path d="M-9-10C-6-13-3-9-2-6L-5-4C-6-7-7-9-9-10z" fill="${MINT[3]}"/><path d="M2-7C5-6 7-4 8-1M3-12C8-11 12-7 13-2" stroke="${MINT[2]}" stroke-width="2.200" fill="none"/>`),
  hall: S('<path d="M-13-5L0-13 13-5z" fill="#fff2d6"/><path d="M0-13L13-5H3z" fill="#d9bd8a"/><path d="M-10-4V8M-3.500-4V8M3.500-4V8M10-4V8" stroke="#fff2d6" stroke-width="3.200" stroke-linecap="butt"/><path d="M-13 8H13V11.500H-13z" fill="#d9bd8a"/><path d="M0-9h.1" stroke="#d93a52" stroke-width="3"/>'),
  brief: S('<path d="M-4-6V-9H4V-6" stroke="#54301a" stroke-width="2.400" fill="none"/><path d="M-13-6H13V9H-13z" fill="#a9683a"/><path d="M5-6H13V9H5z" fill="#7d4722"/><path d="M-13 0H13" stroke="#54301a" stroke-width="1.600"/><path d="M-2-1.500H2V3H-2z" fill="#ffcf4d"/>'),
  // January to July 2027
  snow: S('<path d="M0-12V12M-10.400-6L10.400 6M-10.400 6L10.400-6M-3-10L0-7 3-10M-3 10L0 7 3 10M-10-2L-6.500-3.500-7.500-7.500M10 2L6.500 3.500 7.500 7.500M-10 2L-6.500 3.500-7.500 7.500M10-2L6.500-3.500 7.500-7.500" stroke="#3f9fd6" stroke-width="3.200" fill="none"/><path d="M0-12V12M-10.400-6L10.400 6M-10.400 6L10.400-6M-3-10L0-7 3-10M-3 10L0 7 3 10M-10-2L-6.500-3.500-7.500-7.500M10 2L6.500 3.500 7.500 7.500M-10 2L-6.500 3.500-7.500 7.500M10-2L6.500-3.500 7.500-7.500" stroke="#e9f8ff" stroke-width="1.700" fill="none"/>'),
  lantern: S('<path d="M0-13V-9" stroke="#a96c16" stroke-width="1.800"/><path d="M-6-8H6C12-5 12 5 6 8H-6C-12 5-12-5-6-8z" fill="#d8342f"/><path d="M6-8C12-5 12 5 6 8H2C6 4 6-4 2-8z" fill="#8c1a20"/><path d="M-5-9.500H5V-7H-5zM-5 7H5V9.500H-5z" fill="#ffcf4d"/><path d="M-4-7C-7-3-7 3-4 7M0-7V7" stroke="#ff8a6a" stroke-width="1.200" fill="none"/><path d="M0 9.500V14" stroke="#ffcf4d" stroke-width="2"/>'),
  leaf: S('<path d="M-9 10C-14-2-6-12 11-12 13 3 5 11-6 8z" fill="#4f9e3a"/><path d="M11-12C13 3 5 11-6 8 2 3 7-4 11-12z" fill="#2f6b26"/><path d="M-10 12C-5 4 1-3 7-8M-3 2V-4M1-2H7M-5 5H2" stroke="#cdeca4" stroke-width="1.400" fill="none"/>'),
  easter: S('<path d="M0-12C6-12 9-3 9 2 9 8 5 11 0 11S-9 8-9 2C-9-3-6-12 0-12z" fill="#8fd6f2"/><path d="M-8-3H8M-9 4H9" stroke="#fff" stroke-width="3"/><path d="M-5.500.5h.1M0 .5h.1M5.500.5h.1" stroke="#ff8fb1" stroke-width="3.200"/><path d="M4-10C7.500-8 9-2 9 2 9 8 5 11 0 11 7 6 7-4 4-10z" fill="#00000020"/>'),
  bar: S('<path d="M-14 7L-9-5H9L14 7z" fill="#f0b93a"/><path d="M-9-5L-6-9H12L9-5z" fill="#fff0bd"/><path d="M9-5L12-9 16 4 14 7z" fill="#a9741c"/><path d="M-6 3H6" stroke="#a9741c" stroke-width="1.800"/><path d="M-10 4L-7.500-2.500" stroke="#fff3cd" stroke-width="1.800"/>'),
  castle: S('<path d="M-12 11V-4H-9V-1H-6V-4H-3V-10H-1V-7H1V-10H3V-4H6V-1H9V-4H12V11z" fill="#f0cd8a"/><path d="M3-10V-4H6V-1H9V-4H12V11H4V-10z" fill="#cb9651"/><path d="M-3 11V6A3 3 0 0 1 3 6V11z" fill="#6d4520"/><path d="M0-10V-15L6-13 0-11" stroke="#6d4520" stroke-width="1.200" fill="#e8553f"/>'),
  planet: S('<circle r="7.500" fill="#e8a54a"/><path d="M-7-2.500Q0 0 7-2.500M-7.300 2Q0 4.500 7.300 2" stroke="#b8621a" stroke-width="1.800" fill="none"/><path d="M4-6.300A7.500 7.500 0 0 1 0 7.500C5 4 6-2 4-6.300z" fill="#00000030"/><path d="M-7.300-1.500C-15 2-15 5.500-9 5 0 4 13-1.500 13-4.500 13-6.500 9-6 6.500-4.500" stroke="#ffe3ad" stroke-width="1.900" fill="none"/>'),
};
export const sugar = (k, x, y, s = 1, turn = 0) => g(x, y, s, SUGAR[k], turn);

// ============================================================
// THE BIG CAKE: five storeys of 27 pieces, one piece for each of the pass's 135 levels. 0 0 is the middle of its floor
// ============================================================
// w, h: how wide and high. c: its coat, d: what runs down. on: the figures on its front, by: those on the ledge [name, x, up]
export const STOREYS = [
  { w: 300, h: 47, c: BLUE, d: CREAM, on: ['chat', 'hash', 'heart', 'friends', 'gif', 'orb', 'poll', 'bot'] },
  { w: 244, h: 43, c: CREAM, d: BERRY, on: ['pad', 'sprout', 'cookie', 'note', 'aura', 'pumpkin', 'phone'] },
  { w: 190, h: 39, c: BERRY, d: CHOC, on: ['chip', 'die', 'egg', 'maze', 'hole', 'screen'] },
  { w: 138, h: 36, c: CHOC, d: SUN, on: ['card', 'knight', 'glove', 'call', 'hall'] },
  { w: 90, h: 34, c: CREAM, d: BERRY, on: ['snow', 'lantern', 'leaf'], by: [['easter', -58, 0], ['bar', 58, 0], ['castle', -83, 36], ['planet', 83, 36]] },
];
export const CAKE_H = STOREYS.reduce((a, t) => a + t.h, 0), PER = 27;
const floorOf = k => -STOREYS.slice(0, k).reduce((a, t) => a + t.h, 0);
const fig = (k, x, y, s, q = 0) => `<g transform="translate(${pt(x, y)})scale(${r1(s * Math.sqrt(1 - q * q * .8) * 10) / 10} ${s})">${SUGAR[k]}</g>`;
// level: how far it is. o.each: k => the attributes for a storey's own group. o.fresh: a class for the piece that came last, o.lit: a class for the flame, o.few: only every nth figure and no border (for small pictures)
export function cake(level, o = {}) {
  let out = '';
  for (let k = 0; k < STOREYS.length && level > k * PER; k++) {
    if (o.each) out += `${k ? '</g>' : ''}<g${o.each(k)}>`;
    const t = STOREYS[k], step = Math.min(PER, level - k * PER), Y = floorOf(k), a = t.w / 2, b = a * flat, top = Y - t.h, F = t.on.length, by = t.by || [], last = (p, inner) => (o.fresh && level - k * PER === p ? `<g class="${o.fresh}">${inner}</g>` : inner);
    if (step < 6) { out += last(step, tier(0, Y, t.w - 6, t.h * step / 5, CREAM, { sponge: 1, seed: k + 1 })); continue; }
    // the coat: from the bottom up in three pieces
    if (step < 8) out += tier(0, Y, t.w - 6, t.h, CREAM, { sponge: 1, seed: k + 1 }) + last(step, tier(0, Y, t.w, t.h * (step - 5) / 3, t.c, { seed: k + 1 }).replace(/<ellipse[^>]*>/g, ''));
    else out += tier(0, Y, t.w, t.h, t.c, { seed: k + 1 }) + (step > 8 ? last(step < 12 ? step : 0, drip(0, top, t.w, t.h * [.2, .34, .5][Math.min(2, step - 9)], t.d, k + 2)) : '');
    for (let j = 0; j < F && step >= 12 + j; j++) { if (o.few && j % o.few) continue; const q = F > 1 ? (j / (F - 1) * 2 - 1) * (F > 4 ? .84 : .62) : 0; out += last(12 + j, fig(t.on[j], q * a, Y - t.h * .4 + b * Math.sqrt(1 - q * q), k === 0 ? 1.050 : k > 3 ? .82 : .95, q)); }
    const B = 12 + F; let bord = PER - (B - 1) - (k === 4 ? by.length + 2 : 0);
    // the piped border around its foot, from the middle outwards
    for (let j = 0; j < bord && step >= B + j; j++) { if (o.few) break; const m = Math.ceil(j / 2) * (j % 2 ? 1 : -1), q = m / Math.ceil((bord - 1) / 2) * .95; out += last(B + j, rosette(q * a, Y + 2 + b * Math.sqrt(1 - q * q), k < 2 ? .8 : k < 4 ? .66 : .52, j % 2 ? CREAM : k % 2 ? BERRY : CREAM)); }
    by.forEach(([name, x, up], j) => { if (step >= B + bord + j) out += last(B + bord + j, fig(name, x, Y + up - 9, .92)); });
    if (k === 4) {
      out += `<g>${step >= PER - 1 ? last(PER - 1, one(0, top + 2, .78, BLUE) + (step >= PER ? '' : `<path d="M2 ${r1(top - 45)}v-4" stroke="#4a2a1a" stroke-width="1.400"/>`)) : ''}${step >= PER ? last(PER, `<circle cx="2" cy="${r1(top - 56)}" r="26" fill="#ffd257" opacity=".16"/><circle cx="2" cy="${r1(top - 56)}" r="14" fill="#ffd257" opacity=".2"/>${flame(2, top - 46, .95, o.lit || '')}`) : ''}</g>`;
    }
  }
  return o.each && level > 0 ? out + '</g>' : out;
}
