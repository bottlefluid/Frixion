// An F-22 Raptor, in metres, made for a game that isn't written yet. Nothing uses this file, and it stays out of Frixion.
//   const jet = f22({ detail: 1, pilot: true, code: 'FX' }); scene.add(jet);      detail: 1, .5 or .25 (size of its pictures)
// Its nose points to -z, up is y, its right wing is at +x; the origin is where it balances. The ground is at jet.userData.ground.
// What moves (all from 0 to 1 unless it says otherwise), through jet.userData:
//   gear(k) bays(k) sideBays(k) canopy(k) flaps(k) brake(k)   stick({ pitch, roll, yaw }) from -1 to 1   nozzles(up) from -1 to 1
//   pitch 1: nose up, roll 1: right wing down, yaw 1: nose right, nozzles 1: flames point up, brake: the rear edges spread, as it has no air brake
//   burn(k) the engines' glow and flames   lights(seconds) blinking   wheels(angle)   parts: every piece by its name (aim120_1 to 6, aim9_1 and 2, pilot ...)
import { embers, slices, folding, office, bezel, THREE, sin, cos, tan, min, max, abs, hypot, sqrt, floor, PI, TAU, R, lerp, clamp, step, range, merge, curve, V, grid, r4, foil, saw, C, painter, uvOf, Yard, wheel, missile, fins, decal, seat, pilotIn, materials, signs, SIGN } from './kit.js';

// ================ its shape ================
// s: metres behind the tip of the nose, y: up, z: out from the middle. Lockheed's numbers: 18.92 long, 13.56 wide, tail 8.84 wide, 5.08 high,
// wing 78 square metres with its front edge swept back 42 degrees and its rear edge forward 17; every other edge runs along with those.
const MID = 10.7, SWEEP = tan(42 * R), BACK = tan(17 * R), HALF = 6.78, LE = z => 5.95 + z * SWEEP, TE = z => 15.79 - z * BACK, ROOT = 2.1;
const YT = curve([[0, -.16], [.35, -.065], [1, .09], [2, .27], [3, .42], [3.5, .71], [4.1, 1.03], [4.7, 1.18], [5.4, 1.19], [6, 1.13], [6.55, 1.04], [8, .9], [10, .76], [12, .61], [14, .47], [15.2, .39], [16.1, .33]]);   // top, canopy included
const YA = curve([[0, -.16], [.35, -.065], [1, .09], [2, .27], [3, .42], [4, .53], [5, .6], [6.5, .66], [8, .64], [10, .6], [12, .53], [14, .44], [16.1, .33]]);   // top without canopy and spine
const YC = curve([[0, -.16], [1, -.12], [2, -.06], [3, -.01], [4.5, .04], [5.5, .07], [6.5, .11], [7.5, .16], [8.5, .24], [10, .31], [12, .32], [14, .28], [15.5, .24], [17.35, .06]]);   // the edge along the nose, later the deck over the engines
const ZC = curve([[0, .004], [.06, .045], [.3, .135], [1, .35], [2, .59], [3, .78], [4, .92], [5, 1.01], [6, 1.07], [7.5, 1.12], [11.5, 1.12], [15.3, 1.4], [17.4, 1.4]]);
const WH = curve([[3, 0], [3.2, .17], [3.6, .36], [4.2, .52], [4.9, .57], [5.6, .54], [6.55, .43], [7.5, .52], [9, .72], [12, 1], [16.1, 1.1]]);   // half the canopy's width, then the spine's
const YB = curve([[0, -.16], [.35, -.25], [1, -.37], [2, -.53], [3, -.66], [4.5, -.81], [6, -.92], [7.6, -.98], [10, -1], [12, -.97], [13.5, -.87], [15, -.69], [16.1, -.52], [17.35, -.16]]);
const ZI = curve([[7.6, .92], [11.5, .92], [15.3, 1.4], [17.4, 1.4]]), YI = curve([[5.3, -.86], [6.2, -.87], [7.6, -.98], [10, -1], [12, -.97], [13.5, -.87], [15, -.69], [16.1, -.52], [17.35, -.16]]);
const ZL = curve([[6, 1.55], [8, 1.6], [12, 1.62], [15, 1.72], [17.35, 1.8]]), YL = curve([[6, -.86], [8, -.95], [10, -.975], [12, -.94], [13.5, -.83], [15, -.63], [16.1, -.44], [17.35, -.13]]), ZE = curve([[6, 2], [7.84, ROOT], [15.15, ROOT], [16.2, 2.06], [17.35, 1.97]]);
const arch = (s, z) => { const t = clamp(z / ZC(s)), a = 1 - t ** 1.9, b = (1 - t * t) ** 2; return YC(s) + (YA(s) - YC(s)) * lerp(a, b, step(5.2, 7.4, s)); };
const top = (s, z) => { const a = arch(s, z), w = WH(s); if (s <= 3 || z >= w) return a; const f = arch(s, w), e = f + (YT(s) - f) * sqrt(max(0, 1 - (z / w) ** 2.15)), q = a + (YT(s) - YA(s)) * (1 - (z / w) ** 2) ** 2; return lerp(e, q, step(6.55, 8.2, s)); };
// under the nose: v from 0 (the edge) over .5 (its corner) to 1 (the middle); further back it turns into a flat belly
const under = (s, v) => { const yc = YC(s), yb = YB(s), zc = ZC(s), th = v * PI / 2, a = [zc * cos(th) ** .72, yc - (yc - yb) * sin(th) ** 1.75], zi = ZI(s), b = v < .5 ? [lerp(zc, zi, v * 2), lerp(yc, yb, v * 2)] : [zi * (2 - v * 2), yb], k = step(5.9, 7.6, s); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
// how thick a wing is along its depth c, half of it
const wingY = z => .05 - max(0, z - ROOT) * .0568;
const TIP = z => LE(z) + max(0, z - 6.3) / .48 * .22;
const wing = (s, z, up) => { const l = TIP(z), d = TE(z) - l, c = (s - l) / d; return wingY(z) + (up ? .56 : -.44) * foil(c) * d * lerp(.046, .04, (z - ROOT) / (HALF - ROOT)); };
const edgeY = (s, up) => (s > LE(ROOT) && s < TE(ROOT) ? wing(s, ROOT, up) : s <= LE(ROOT) ? lerp(.09, .05, step(6, LE(ROOT), s)) : lerp(.05, -.02, step(15.15, 17.35, s)));
// from the edge (0) round the corner (.5) to the flat belly (1), on the engine's side
const side = (s, v) => {
  const e = [ZE(s), edgeY(s, false)], l = [ZL(s), YL(s)], i = [ZI(s), YI(s)], r = .24, d1 = hypot(e[0] - l[0], e[1] - l[1]), d2 = hypot(i[0] - l[0], i[1] - l[1]), k1 = min(.45, r / d1), k2 = min(.45, r / d2), a = [lerp(l[0], e[0], k1), lerp(l[1], e[1], k1)], b = [lerp(l[0], i[0], k2), lerp(l[1], i[1], k2)];
  if (v < .4) return [lerp(e[0], a[0], v / .4), lerp(e[1], a[1], v / .4)]; if (v > .6) return [lerp(b[0], i[0], (v - .6) / .4), lerp(b[1], i[1], (v - .6) / .4)];
  const t = (v - .4) / .2, u = 1 - t; return [u * u * a[0] + 2 * u * t * l[0] + t * t * b[0], u * u * a[1] + 2 * u * t * l[1] + t * t * b[1]];
};
// The air intake's mouth: a leaning parallelogram. In: where it stands next to the nose
const INZ = 1.21, lipTop = z => 5.35 + (z - INZ) * SWEEP, LIP = { ui: [5.35, .085, INZ], uo: [6.061, .089, 2], lo: [6.72, -.885, 1.56], li: [6.15, -.87, .93] };
const lipSide = v => (v < .5 ? lerp(LIP.uo[0], LIP.lo[0], v / .5) : lerp(LIP.lo[0], LIP.li[0], (v - .5) / .5));

// ================ pictures: paint, panel lines ================
const PX = 216, MAPS = { top: [0, 0, 0], bot: [0, 1490, 0], side: [0, 2980, -.3], fin: [0, 3456, -.1], noz: [960, 3456, 0] };   // [x, y in the picture, first metre across]
const PAINT = { light: '#868d92', dark: '#626a71', edge: '#999fa2', line: '#454b50' };
const FIN = { root: 4.08, tip: 1.62, h: 2.9, le: h => h * tan(22.9 * R), te: h => 4.08 - h * tan(22.9 * R) };
const STAB = { zs: [2.08, 2.74, 4.02, 4.42], le: z => 15.17 + (z - 2.08) * SWEEP, te: z => (z < 2.74 ? 18.32 + (z - 2.08) * SWEEP : 18.92 - (z - 2.74) * BACK) };
const BAY = { s0: 7.78, s1: 11.6, z0: .05, z1: .9, mid: .475 }, SIDE = { s0: 7.3, s1: 10.08, v0: .1, v1: .36 }, WELL = { s0: 10.3, s1: 12.05, v0: .06, v1: .8 }, NOSE = { s0: 3.62, s1: 5.42 };
const bayS0 = z => BAY.s0 + saw(z, BAY.z0, BAY.z1, 2, -.17), bayS1 = z => BAY.s1 + saw(z, BAY.z0, BAY.z1, 2, .17), noseS0 = z => NOSE.s0 - .16 * (1 - clamp(z / .36)), noseS1 = z => NOSE.s1 + .16 * (1 - clamp(z / .36));

const tri = (x, a, b) => max(0, 1 - abs(2 * (x - a) / (b - a) - 1));
const sideShift = (s, v) => { const p = tri(v, SIDE.v0, SIDE.v1), q = tri(v, WELL.v0, WELL.v1); if (s < 7.05 || s > 12.5) return 0; if (s <= 7.3) return -.1 * p * (s - 7.05) / .25; if (s <= 10.08) return -.1 * p; if (s <= 10.25) return -.1 * p * (10.25 - s) / .17; if (s <= 10.3) return .08 * q * (s - 10.25) / .05; if (s <= 12.05) return lerp(.08, .14, (s - 10.3) / 1.75) * q; return .14 * q * (12.5 - s) / .45; };
const canopyEnd = k => 6.55 + .15 * (1 - k);   // k: 0 in the middle, 1 at its side

function pictures(detail) {
  const P = painter(detail, { px: PX, maps: MAPS, paint: PAINT, sweep: SWEEP }), { C, B, at, path, line, fill, tint, soft, patch, clip, zig, door, grain, rnd } = P;
  const gaps = low => { for (const [q, w] of [[SIDE, .016], [WELL, .018]]) { const P = (a, v) => { const x = a + sideShift(a, v), [z, y] = side(x, v); return low ? [x, z] : [x, -y]; }, vs = range(q.v0, q.v1, 40).filter(v => (low ? v >= .49 : v <= .51)); if (!vs.length) continue; line(vs.map(v => P(q.s0, v)), w, .85); line(vs.map(v => P(q.s1, v)), w, .85); if (!low) line(range(q.s0, q.s1, 24).map(a => P(a, q.v0)), w, .85); if (low ? q === WELL : q === SIDE) line(range(q.s0, q.s1, 24).map(a => P(a, q.v1)), w, .85); if (q === SIDE) line(range(q.s0, q.s1, 24).map(a => P(a, .23)), .011, .7); } };
  const planform = [[LE(ROOT), ROOT], [LE(6.3), 6.3], [LE(HALF) + .22, HALF], [TE(HALF), HALF], [TE(ROOT), ROOT]], stab = [[STAB.le(2.08), 2.08], [STAB.le(4.02), 4.02], [STAB.le(4.42) + .2, 4.42], [STAB.te(4.42), 4.42], [18.92, 2.74], [STAB.te(2.08), 2.08]];
  const along = (f, z0, z1, d = 0) => [[f(z0) + d, z0], [f(z1) + d, z1]];

  for (const m of ['top', 'bot']) {
    const up = m === 'top'; at(m);
    // two greys, sprayed with soft borders
    if (up) { patch([[9.9, 2.35], [10.6, 3.1], [11.35, 4.05], [12.35, 5.45], [12.95, 5.65], [13.2, 5.1], [12.85, 4.35], [13.55, 3.6], [13.95, 2.75], [13.4, 2.2], [11.7, 2.35]]); patch([[10.4, -.5], [10.5, .45], [11.1, 1.05], [11.7, 1.75], [12.7, 1.95], [13.6, 1.6], [14.7, 1.55], [15.8, 1.25], [16.6, 1.2], [16.6, -.5]]); patch([[6.75, -.4], [6.85, .42], [7.4, .72], [8, 1.25], [8.7, 1.7], [9.45, 1.6], [9.5, 1.05], [9, .55], [9.2, -.4]]); patch([[16.05, 2.5], [16.75, 3.35], [17.35, 3.95], [17.85, 3.75], [18.05, 3.1], [17.65, 2.55], [16.9, 2.25]]); patch([[3.9, .78], [4.7, .78], [5.6, .92], [6.2, 1.45], [6.75, 1.65], [6.8, 1.2], [6.1, .8], [5.2, .7], [4.3, .66]], .8); }
    else { patch([[10, 2.6], [10.9, 3.35], [12.3, 5.25], [12.95, 5.2], [12.8, 4.2], [13.7, 3], [13.2, 2.4], [11.4, 2.3]], .7); patch([[7.2, -.4], [7.3, .8], [8, 1.5], [10, 1.4], [11.9, 1.5], [13.4, 1.2], [15.4, 1.3], [15.8, -.4]], .7); patch([[2.9, -.4], [3.1, .35], [4.3, .6], [5.6, .7], [5.9, -.4]], .7); patch([[16.05, 2.5], [16.75, 3.35], [17.35, 3.95], [17.85, 3.75], [18.05, 3.1], [17.65, 2.55], [16.9, 2.25]], .7); }
    grain(.4, 18.6, 0, 6.8, 900 * max(.4, detail));
    if (up) { soft(16.2, .75, 1.1, .85, '#3f4145', .55); soft(15.6, .75, .9, .7, '#57524c', .5); }
    // panels of the wing: along its edges, with zigzags where they meet
    tint([[LE(2.1) + .5, 2.1], [LE(3.4) + .5, 3.4], [TE(3.4) - 1.2, 3.4], [TE(2.1) - 1.2, 2.1]], -.035); tint([[LE(4.55) + .5, 4.55], [LE(5.6) + .5, 5.6], [TE(5.6) - .8, 5.6], [TE(4.55) - .8, 4.55]], .035);
    line(along(LE, 2.55, 6.3, .52)); line([[LE(2.55), 2.55], [LE(2.55) + .52, 2.55]]); line([[LE(6.3), 6.3], [LE(6.3) + .52, 6.3]]); line([[LE(4.42), 4.42], [LE(4.42) + .52, 4.42]], .008, .5);
    line(along(TE, 2.3, 4.5, -1.18)); line(along(TE, 4.5, 6.55, -.78)); for (const z of [2.3, 4.5, 6.55]) line([[TE(z) - (z > 5 ? .78 : 1.18), z], [TE(z), z]]);
    line(zig([LE(3.4) + .52, 3.4], [TE(3.4) - 1.18, 3.4], 5, .07), .009, .55); line(zig([LE(5.6) + .52, 5.6], [TE(5.6) - .78, 5.6], 2, .06), .009, .55); line(along(z => LE(z) + 2.1 - (z - 2.1) * .25, 2.1, 5.6), .008, .45); if (!up) line(along(z => LE(z) + 3.6 - (z - 2.1) * .75, 2.1, 4.5), .008, .4);
    door(10.2, 10.75, 2.45, 2.8); door(11.9, 12.3, 3.75, 4.05); door(12.75, 13.1, 5, 5.25); if (up) door(9.55, 10, 2.25, 2.5);
    // lighter edges
    const E = PAINT.edge; fill([...along(LE, ROOT, 6.3, -.02), ...along(LE, ROOT, 6.3, .15).reverse()], E); fill([[LE(6.3) - .02, 6.3], [LE(HALF) + .2, HALF + .02], [TE(HALF) + .02, HALF + .02], [TE(HALF) + .02, HALF - .13], [LE(HALF) + .3, HALF - .13], [LE(6.3) + .15, 6.2]], E); fill([...along(TE, ROOT, HALF, .02), ...along(TE, ROOT, HALF, -.1).reverse()], E); line(along(LE, ROOT, 6.25, .15), .008, .45); line(along(TE, ROOT, HALF - .1, -.1), .008, .4);
    // tail
    clip(stab, () => { fill([...along(STAB.le, 2, 4.5, -.02), ...along(STAB.le, 2, 4.5, .15).reverse()], E); fill([[18.95, 2.74], [STAB.te(4.5), 4.5], [STAB.te(4.5) - .13, 4.5], [18.78, 2.74], [STAB.te(2.05) - .13, 2.05], [STAB.te(2.05) + .02, 2.05]], E); fill([[16, 4.3], [19, 4.3], [19, 4.45], [16, 4.45]], E); });
    line(along(STAB.le, 2.08, 4.1, .15), .008, .45); line([[STAB.te(2.08) - .13, 2.08], [18.78, 2.74], [STAB.te(4.3) - .13, 4.3]], .008, .4); line(zig([STAB.le(2.9) + .15, 2.9], [STAB.te(2.9) - .13, 2.9], 3, .06), .008, .45); door(16.35, 16.85, 2.16, 2.5);
    // nose: the radar's cover with its zigzag, bands along the edge
    const edge = (a, b, w) => fill([...range(a, b, 30).map(s => [s, ZC(s) + .03]), ...range(a, b, 30).reverse().map(s => [s, max(0, ZC(s) - w * .6 * (1 - step(b - 1.6, b, s)))])], E);
    if (up) {
      edge(0, 5.6, .1); soft(.6, 0, 1.5, .5, '#9aa1a5', .8); line(zig([2.28, 0], [2.28, .64], 2, .16), .012, .7); 
      fill([...range(3, 6.55, 40).map(s => [s, WH(s) + .075]), [6.72, .44], [6.9, 0], [2.86, 0]], E); line([[2.86, 0], ...range(3.02, 6.55, 40).map(s => [s, WH(s) + .075]), [6.72, .44], [6.9, 0]], .01, .6); line(range(3.05, 6.5, 40).map(s => [s, WH(s) + .004]), .012, .8); line(range(0, 1, 10).map(k => [canopyEnd(k), k * WH(6.55)]), .014, .85);
      door(2.5, 2.85, .3, .52); door(5.2, 5.75, .68, .92); door(3.3, 3.75, .5, .7); fill([[1.62, .3], [1.74, .27], [1.8, .33], [1.7, .37]], '#15181b'); fill([[5.92, .72], [6.08, .7], [6.12, .8], [5.97, .82]], '#15181b');
      // over the intakes and the engines
      fill([[5.33, INZ - .01], [6.07, 2.03], [6.26, 2.03], [5.52, INZ - .01]], E); line([[5.52, INZ], [6.26, 2.02]], .009, .55); fill([[6.05, 1.92], [7.9, 2.02], [7.9, 2.12], [6.05, 2.04]], E);
      line(zig([7.05, .9], [7.05, 2.08], 3, .12), .01, .6); line(zig([9.4, 0], [9.4, 2.1], 5, .13), .01, .6); line(zig([11.75, 0], [11.75, 2.1], 5, .13), .01, .6); line(zig([14.1, 0], [14.1, 1.35], 3, .13), .01, .6); line([[7.2, .62], [9.3, .85], [11.7, 1.1], [15.9, 1.36]], .009, .5); line([[12, .06], [16.05, .06]], .009, .5); line([[15.55, 0], [15.55, 1.4]], .009, .55); line(range(7.3, 15.1, 8).map(s => [s, 2.09]), .009, .5);
      door(7.35, 7.85, .75, 1.05); door(8.6, 9.2, .3, .62); door(10, 10.7, .25, .6); door(10.1, 10.65, 1.2, 1.6); door(12.2, 13.1, .3, .95); door(13.25, 13.95, .3, .95); door(14.3, 15.2, .35, 1.1); door(11.9, 12.4, 1.55, 1.95);
      // grilles that let the air of the intakes out again
      for (const [a, b, c, d] of [[7.55, 8.35, 1.3, 1.9], [8.55, 9.05, 1.38, 1.86]]) { const p = [[a + .12, c], [b, c], [b - .12, d], [a, d]]; fill(p, '#22262a'); line(p, .012, .8, true); C.save(); path(C, p, true); C.clip(); C.fillStyle = '#6a7177'; B.fillStyle = '#000'; for (let x = a; x < b; x += .055) C.fillRect(x, c, .02, d - c); C.restore(); }
      // the filler neck for refuelling in the air
      const f = [[8, 0], [8.12, .13], [8.62, .13], [8.74, 0]]; fill(f, '#7c8489'); line(f, .011, .75); line([[7.86, 0], [8.02, .24], [8.74, .24], [8.9, 0]], .012, .3); line([[8.36, 0], [8.36, .13]], .009, .7);
    } else {
      edge(0, 5.4, .1); soft(.6, 0, 1.4, .5, '#9aa1a5', .8); line(zig([2.28, 0], [2.28, .64], 2, .16), .012, .7);
      const B0 = range(BAY.z0, BAY.z1, 16); line([...B0.map(z => [bayS0(z), z]), ...B0.slice().reverse().map(z => [bayS1(z), z])], .02, .9, true); line([[bayS0(.475), .475], [bayS1(.475), .475]], .012, .7); line([...range(0, .4, 8).map(z => [noseS0(z), z]), ...range(0, .4, 8).reverse().map(z => [noseS1(z), z])], .014, .8);
      fill([[LIP.li[0] - .04, .9], [LIP.lo[0] - .04, 1.6], [LIP.lo[0] + .16, 1.6], [LIP.li[0] + .15, .9]], E); line([[LIP.li[0] + .15, .93], [LIP.lo[0] + .16, 1.56]], .009, .5); line(zig([7.1, .92], [7.1, 1.6], 2, .1), .009, .55);
      gaps(true); line(zig([12.6, 0], [12.6, 1.6], 4, .13), .01, .6); line(zig([14.4, 0], [14.4, 1.7], 4, .13), .01, .6); line([[12.4, .1], [16.05, .12]], .009, .5); line([[15.6, 0], [15.6, 1.4]], .009, .5); door(12.7, 13.7, .3, 1.15); door(14.75, 15.4, .4, 1.1); door(5.65, 6.2, .1, .42); door(2.6, 3.2, .1, .35); door(12.55, 13, 1.25, 1.5); door(7.3, 7.6, .2, .6); soft(15.9, .75, .9, .8, '#4a4a4c', .5);
      for (const [x, y] of [[1.7, .22], [6.5, .3]]) fill([[x, y], [x + .11, y - .04], [x + .17, y + .03], [x + .06, y + .07]], '#15181b');
    }
  }
  // the sides
  at('side'); { patch([[7.3, .25], [7.6, .95], [9.5, 1.15], [12, 1.15], [14.5, .8], [15.4, .3], [13.5, -.02], [10, .06]], .85); patch([[3, .3], [3.6, .8], [5.6, 1.1], [6.1, .5], [5.2, .16], [4, .1]], .8); grain(.4, 17.5, -.8, .95, 260 * max(.4, detail));
    fill([[LIP.uo[0] - .03, -.12], [LIP.lo[0] - .03, .95], [LIP.lo[0] + .16, .95], [LIP.uo[0] + .16, -.12]], PAINT.edge); line([[LIP.uo[0] + .16, -.1], [LIP.lo[0] + .16, .93]], .009, .5); 
    gaps(false); line(zig([12.6, -.1], [12.6, 1], 2, .12), .01, .6); line(zig([14.4, -.1], [14.4, .9], 2, .12), .01, .6); door(12.8, 13.6, .2, .62); door(14.75, 15.4, .12, .45); door(3, 3.5, .22, .45); door(4.7, 5.05, .3, .55); line(zig([2.28, 0], [2.28, .6], 2, .1), .01, .6);
  }
  // tail fins: s from the root's front corner, h up along the fin
  at('fin'); { const all = [[0, 0], [FIN.le(2.9), 2.9], [FIN.te(2.9), 2.9], [FIN.root, 0]]; patch([[.75, .12], [1.15, 1.05], [1.6, 2.1], [2.05, 2.55], [2.6, 2.4], [2.55, 1.75], [3.05, 1.15], [3.25, .3], [2.4, -.1]]); grain(0, 4.1, 0, 2.9, 160); clip([[-.2, -.1], ...all.slice(1, 3).map(([a, b]) => [a, b + .1]), [4.3, -.1]], () => { fill([[-.1, -.1], [FIN.le(3) - .02, 3], [FIN.le(3) + .16, 3], [.12, -.1]], PAINT.edge); fill([[4.2, -.1], [FIN.te(3), 3], [FIN.te(3) - .13, 3], [3.95, -.1]], PAINT.edge); fill([[0, 2.74], [4, 2.74], [4, 3], [0, 3]], PAINT.edge); });
    line([[.14, 0], [FIN.le(2.74) + .15, 2.74], [FIN.te(2.74) - .1, 2.74]], .009, .5); line([[FIN.te(.14) - 1.1, .14], [FIN.te(2.62) - .62, 2.62], [FIN.te(2.62), 2.62]], .014, .8); line([[FIN.te(.14) - 1.1, .14], [FIN.te(.14), .14]], .014, .8); line(zig([.45, .8], [2.6, .8], 4, .08), .009, .5); line(zig([.9, 1.9], [2.1, 1.9], 2, .07), .009, .5); door(1.2, 1.7, .2, .5) }
  // nozzles: burnt metal and ceramic
  at('noz'); { C.fillStyle = '#4b4a49'; C.fillRect(-.1, -.05, 3, 3); for (let i = 0; i < 70; i++) soft(rnd() * 1.6, rnd() * 1.4, .1 + rnd() * .3, .04 + rnd() * .1, ['#2c2b2c', '#6b625a', '#57595e', '#3b3532'][i % 4], .35); for (const y of [.31, .63, .95]) line([[0, y], [1.5, y]], .012, .8); line([[.12, 0], [.12, 1.3]], .014, .9); line(zig([.75, 0], [.75, 1.26], 4, .08), .009, .6); }
  return P.done();
}

const W = ([s, y, z], g = 1) => [z * g, y, s - MID];   // from the plan to the world, g: right (1) or left (-1) side

// ================ the plane ================
const back = z => (z <= 4.5 ? 1.18 : .78), midY = (s, z) => (wing(s, z, true) + wing(s, z, false)) / 2;
const GROUND = -2.27, FS = 12.75, FC = cos(28 * R), FN = sin(28 * R), FZ = 1.62, FY = .2;

function shape(y) {
  // ---- rows along the plane, shared by everything that touches, so that no crack opens
  const zoneA = [0, .025, .09, .22, .5, 1], zoneB = range(0, 1, 9).slice(1), zoneC = range(0, 1, 4).slice(1), A0 = zoneA.length - 1, B0 = A0 + zoneB.length, RW = B0 + zoneC.length;
  const chord = (i, z) => { const l = TIP(z), t = TE(z), h = t - back(z); return r4(i <= A0 ? l + .52 * zoneA[i] : i <= B0 ? lerp(l + .52, h, zoneB[i - A0 - 1]) : lerp(h, t, zoneC[i - B0 - 1])); };
  let sf0 = 5.2; for (let i = 0; i < 20; i++) sf0 = lipTop(ZC(sf0)); sf0 = r4(sf0);
  const front = t => { let s = 5.6; for (let i = 0; i < 24; i++) s = lipTop(lerp(ZC(s), ZE(s), t)); return s; };
  const S = merge(range(0, .35, 5), range(.35, 3, 12), range(3, 4.2, 10), range(4.2, 6.55, 14), range(6.55, 7.84, 5), Array.from({ length: RW + 1 }, (_, i) => chord(i, ROOT)), range(chord(RW, ROOT), 16.1, 4), [sf0, 3.62, 5.42, 7.05, 7.3, 7.6, 7.78, 10.08, 10.25, 10.3, 11.6, 12.05, 12.5]).filter((s, i, a) => !i || s - a[i - 1] > .0005);
  const from = (a, b, l = S) => l.filter(s => s >= a - 1e-6 && s <= b + 1e-6), at = (l, v) => l.findIndex(s => abs(s - v) < 1e-3);
  y.part('body');
  // ---- upper side: nose, canopy's surroundings, spine
  { const rows = from(0, 16.1), i0 = at(rows, 3), i1 = at(rows, 6.55), k = [0, .16, .32, .47, .61, .73, .83, .91, .965, 1], o = range(0, 1, 7).slice(1), cut = s => { const h = YT(s) - arch(s, WH(s)); return h < .06 ? 0 : WH(s) * (1 - (.05 / h) ** 2) ** (1 / 2.15); };
    const bend = (s, q) => (s > 6.2 && s < 6.9 ? s + (canopyEnd(q) - 6.55) * (s <= 6.55 ? (s - 6.2) / .35 : (6.9 - s) / .35) : s);
    const n = grid(rows, [...k, ...o.map(v => 1 + v)], (s, q) => { if (q <= 1) { const x = bend(s, q), z = q * WH(x); return [x, top(x, z), z]; } const w = WH(s), z = lerp(w, ZC(s), q - 1); return [s, top(s, z), z]; });
    y.net('body', 'skin', n, [0, 1, 0], { map: 'top', pick: (i, j) => j >= k.length - 1 || i < i0 || i >= i1 });
    // the canopy: one piece of tinted glass in a slim frame, hinged behind the pilot
    y.part('canopy', [6.62, .62, 0], [0, 0, 1]); const f = [0, .16, .32, .47, .61, .73, .83, .91, .965, 1], end = i1 - i0, C1 = grid(rows.slice(i0, i1 + 1), f, (s, q) => { const x = bend(s, q), z = q * cut(x); return [x, top(x, z), z]; }), last = q => { const x = canopyEnd(q) - .06, z = q * cut(x); return [x, top(x, z), z]; };
    const G = C1.map((r, i) => (i === end ? f.map(last) : r)); y.net('canopy', 'canopy', G, p => [0, p[1] - .4, p[2]], {});
    y.net('canopy', 'paint', grid(rows.slice(i0, i1 + 1), [0, .5, 1], (s, e, i) => { const x = i === end ? canopyEnd(1) - .06 : bend(s, 1), z = lerp(cut(x), WH(x), e); return [x, top(x, z) + (e === 1 ? .004 : 0), z + (e === 1 ? .002 : 0)]; }), [0, .6, 1], { color: new THREE.Color('#7d8488').toArray(), thick: .022, backColor: [.05, .05, .055] });
    y.net('canopy', 'paint', [f.map(last), f.map(q => { const x = canopyEnd(q) - .008, z = q * WH(x); return [x, top(x, z) + .002, z]; })], [0, 1, 0], { color: new THREE.Color('#7d8488').toArray(), thick: .022, backColor: [.05, .05, .055] }); }
  // ---- over the intakes, along the wing, out to the tail
  const tI = (INZ - ZC(5.35)) / (ZE(5.35) - ZC(5.35)), T = [0, tI / 2, tI, ...range(tI, 1, 7).slice(1)], shift = (b, t) => (front(t) - sf0) * max(0, 1 - (b - sf0) / (7.3 - sf0)), rowsD = [...from(sf0, 16.1), 16.5, 16.95, 17.35];
  const deckY = (s, t) => lerp(YC(s), edgeY(s, true), t * t * (3 - 2 * t)), deck = (b, t) => { const s = b + shift(b, t); return [s, deckY(s, t), lerp(ZC(s), ZE(s), t)]; }, deckAt = (s, z) => deckY(s, clamp((z - ZC(s)) / (ZE(s) - ZC(s))));
  y.net('body', 'skin', grid(rowsD, T, deck), [0, 1, 0], { map: 'top' });
  // ---- under the nose, with the hole for the front wheel
  const zw = s => min(.36, .44 * ZC(s)), vAt = (s, z) => { let a = .5, b = 1; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; under(s, m)[0] > z ? (a = m) : (b = m); } return (a + b) / 2; }, nw = s => (s <= 3 || s >= 6 ? 0 : s <= 3.62 ? -.16 * (s - 3) / .62 : s <= 5.42 ? lerp(-.16, .16, (s - 3.62) / 1.8) : .16 * (6 - s) / .58);
  { const rows = from(0, 7.6), cols = [...range(0, .5, 8).map(v => [0, v]), ...range(0, 1, 4).slice(1).map(v => [1, v]), ...range(0, 1, 4).slice(1).map(v => [2, v])], n = grid(rows, cols, (s, [c, v]) => { const x = c === 2 ? s + nw(s) * v : s, w = c === 0 ? v : c === 1 ? lerp(.5, vAt(x, zw(x)), v) : vAt(x, zw(x) * (1 - v)), [z, h] = under(x, w); return [x, h, c === 2 ? zw(x) * (1 - v) : z]; });
    const i0 = at(rows, 3.62), i1 = at(rows, 5.42), hole = (i, j) => j >= 12 && i >= i0 && i < i1, out = p => [0, p[1] - .1, p[2]];
    y.net('body', 'skin', n.map(r => r.slice(0, 9)), out, { map: 'side' }); y.net('body', 'skin', n.map(r => r.slice(8)), out, { map: 'bot', pick: (i, j) => !hole(i, j + 8) });
    y.net('body', 'paint', n, [0, -1, 0], { pick: hole, only: true, deep: [0, .33, 0], backColor: [.6, .61, .6] });
    for (const x of [3.95, 4.3, 4.65]) y.rod('body', 'paint', [x, YB(x) + .33 - .035, 0], [x, YB(x) + .33 - .035, .35], .026, '#8b8e8b', { n: 6 }); for (const z of [.12, .2]) y.rod('body', 'paint', [3.7, YB(3.7) + .27, z], [5.3, YB(5.3) + .27, z], .013, '#70757a', { n: 6 });
    y.part('noseDoor*', [4.5, YB(4.5) + .1, .36], [1, .03, 0]); y.net('noseDoor*', 'skin', n, [0, -1, 0], { map: 'bot', pick: hole, thick: .02, backColor: [.62, .63, .62] }); }
  // ---- belly with the two main weapon bays
  { const rows = from(7.6, 16.1), cols = [0, .05, .15625, .2625, .36875, .475, .58125, .6875, .79375, .9, 1], bw = (s, z) => { const p = saw(z, BAY.z0, BAY.z1, 2, .17); return z <= BAY.z0 || z >= BAY.z1 || s <= 7.6 ? 0 : s <= 7.78 ? -p : s <= 11.6 ? lerp(-p, p, (s - 7.78) / 3.82) : s < 12.5 ? p * (12.5 - s) / .9 : 0; };
    const n = grid(rows, cols, (s, z) => { if (z === 1) return [s, YB(s), ZI(s)]; const x = s + bw(s, z); return [x, YB(x), z]; }), i0 = at(rows, 7.78), i1 = at(rows, 11.6), hole = (i, j) => i >= i0 && i < i1 && j >= 1 && j < 9;
    y.net('body', 'skin', n, [0, -1, 0], { map: 'bot', pick: (i, j) => !hole(i, j) }); y.net('body', 'paint', n, [0, -1, 0], { pick: hole, only: true, deep: [0, .54, 0], backColor: [.74, .75, .73] });
    y.part('bayIn*', [9.7, YB(9.7) + .012, .055], [1, 0, 0]); y.part('bayOut*', [9.7, YB(9.7) + .012, .895], [1, 0, 0]); const o = { map: 'bot', thick: .028, backColor: [.76, .77, .75] };
    y.net('bayIn*', 'skin', n, [0, -1, 0], { ...o, pick: (i, j) => hole(i, j) && j < 5 }); y.net('bayOut*', 'skin', n, [0, -1, 0], { ...o, pick: (i, j) => hole(i, j) && j >= 5 });
    // ribs inside the bay, and pipes along its roof
    for (const s of range(8.1, 11.3, 5)) { y.box('body', 'paint', [s, -.47, .475], [.05, .04, .83], '#b4b7b2'); y.box('body', 'paint', [s, -.7, .885], [.045, .46, .03], '#b4b7b2'); y.box('body', 'paint', [s, -.7, .065], [.045, .46, .03], '#b4b7b2'); }
    y.rod('body', 'metal', [7.9, -.5, .3], [11.5, -.5, .3], .014, '#8d9194', { n: 8 }); y.rod('body', 'paint', [7.9, -.495, .66], [11.5, -.495, .66], .02, '#7a7d72', { n: 8 }); }
  // ---- the engine's side with its bay for short missiles and the main wheel's well
  const sideRow = (b, v) => { const e = b + shift(b, 1), x = e + (lipSide(v) - lipSide(0)) * max(0, 1 - (b - sf0) / (7.05 - sf0)), s = x + sideShift(b, v), [z, h] = side(s, v); return [s, h, z]; };
  { const V0 = [0, .06, .1, .165, .23, .295, .36, .4, .43, .46, .5], V1 = [.5, .54, .57, .6, .7, .8, .9, 1], out = p => [0, p[1] + .35, p[2] - 1.35], all = [...V0, ...V1.slice(1)], n = grid(rowsD, all, sideRow), i0 = at(rowsD, 7.3), i1 = at(rowsD, 10.08), w0 = at(rowsD, 10.3), w1 = at(rowsD, 12.05), v = q => all.findIndex(x => abs(x - q) < 1e-6);
    const bay = (i, j) => i >= i0 && i < i1 && j >= v(.1) && j < v(.36), well = (i, j) => i >= w0 && i < w1 && j >= v(.06) && j < v(.8), solidAt = (i, j) => !bay(i, j) && !well(i, j), J = V0.length - 1;
    const two = (name, pick, o) => { y.net(name, 'skin', n.map(r => r.slice(0, J + 1)), out, { ...o, map: 'side', pick }); y.net(name, 'skin', n.map(r => r.slice(J)), out, { ...o, map: 'bot', pick: (i, j) => pick(i, j + J) }); };
    two('body', solidAt, {}); y.net('body', 'paint', n, out, { pick: bay, only: true, deep: [0, .02, -.3], backColor: [.74, .75, .73] }); y.net('body', 'paint', n, out, { pick: well, only: true, deep: [0, .3, -.34], backColor: [.72, .73, .71] });
    const P = (b, q) => sideRow(b, q), o = { thick: .022, backColor: [.76, .77, .75] }; { const a = P(8, .1), b = P(9.6, .1); y.part('sideUp*', a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); } { const a = P(8, .36), b = P(9.6, .36); y.part('sideLow*', a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); } { const a = P(10.6, .06), b = P(11.8, .06); y.part('gearDoor*', a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }
    two('sideUp*', (i, j) => bay(i, j) && j < v(.23), o); two('sideLow*', (i, j) => bay(i, j) && j >= v(.23), o); y.net('gearDoor*', 'skin', n.map(r => r.slice(0, J + 1)), out, { ...o, map: 'side', pick: well }); y.net('gearDoor*', 'skin', n.map(r => r.slice(J)), out, { ...o, map: 'bot', pick: (i, j) => well(i, j + J) });
    for (const b of [10.62, 11.02, 11.42, 11.78]) { const q = [.08, .3, .46, .58, .74].map(v => { const r = P(b, v); return [r[0], r[1] + .275, r[2] - .305]; }); for (let i = 0; i < 4; i++) y.rod('body', 'paint', q[i], q[i + 1], .03, '#8b8e8b', { n: 6 }); }
    for (const [v, c, r] of [[.2, '#6f7468', .016], [.26, '#a8823a', .012], [.66, '#70757a', .02]]) { const q = [10.45, 11.1, 11.9].map(b => { const z = P(b, v); return [z[0], z[1] + .26, z[2] - .29]; }); for (let i = 0; i < 2; i++) y.rod('body', 'paint', q[i], q[i + 1], r, c, { n: 6 }); }
    for (const b of [10.8, 11.6]) { const h = P(b, .06), d = P(b, .43), dy = d[1] - h[1], dz = d[2] - h[2] - .03, c = cos(1.02), n = sin(1.02), e = [d[0], h[1] + dz * n + dy * c, h[2] + dz * c - dy * n], t = P(b, .5); y.part('doorStay*', [t[0], t[1] + .1, t[2] - .28]); y.rod('doorStay*', 'metal', [t[0], t[1] + .1, t[2] - .28], e, .022, '#c6cacc', { n: 8 }); y.rod('doorStay*', 'paint', [t[0], t[1] + .1, t[2] - .28], [lerp(t[0], e[0], .45), lerp(t[1] + .1, e[1], .45), lerp(t[2] - .28, e[2], .45)], .034, '#c9ccc9', { n: 10 }); }
    // the tail's beams, seen from the engines
    const rows = [16, 16.1, 16.5, 16.95, 17.35]; y.net('body', 'paint', grid(rows, [0, 1], (s, q) => [s, q ? YI(s) : YC(s), 1.4]), [0, 0, -1], { color: [.13, .13, .135] }); const e = [1, .5, 0].map(t => { const s = 17.35; return [s, deckY(s, t), lerp(ZC(s), ZE(s), t)]; }), f = [0, .5, 1].map(q => { const [z, h] = side(17.35, q); return [17.35, h, z]; }); y.net('body', 'paint', [e, f], [1, 0, 0], { color: [.3, .32, .34] }); }
  // ---- intakes: a gap to the nose, sharp lips, a duct that bends out of sight
  { const b7 = [0, .25, .5, .75, 1], wall = (r, v) => { const a = [lerp(LIP.ui[0], LIP.li[0], v), 0, lerp(LIP.ui[2], LIP.li[2], v)], s = lerp(a[0], 7.62, r), z = lerp(a[2], lerp(1.13, .925, v), r); return [s, lerp(deckAt(s, z) - .004, r ? YI(s) : lerp(LIP.li[1], YI(s), 1), v), z]; };
    y.net('body', 'paint', grid(b7, [0, .25, .5, .75, 1], wall), [0, 0, -1], { color: new THREE.Color(PAINT.light).toArray() });
    y.net('body', 'paint', grid(range(0, 1, 6), [0, 1], (r, q) => { const s = lerp(q ? 5.35 : sf0, 7.6, r), z = q ? lerp(INZ, 1.13, r) : ZC(s) - .01; return [s, deckAt(s, z) - .012, z]; }), [0, -1, 0], { color: [.3, .32, .34] });
    const loop = [...T.filter(t => t >= tI - 1e-9).map(t => deck(sf0, t)), ...[.06, .1, .165, .23, .295, .36, .4, .43, .46, .5, .54, .57, .6, .7, .8, .9, 1].map(v => sideRow(sf0, v)), ...range(1, 0, 6).slice(1).map(v => wall(0, v))]; loop.push(loop[0]);
    const mid = loop.reduce((a, p) => a.map((q, i) => q + p[i] / loop.length), [0, 0, 0]), inner = loop.map(p => { const d = [mid[1] - p[1], mid[2] - p[2]], l = hypot(...d); return [p[0] + .02, p[1] + d[0] / l * .035, p[2] + d[1] / l * .035]; });
    y.net('body', 'paint', [loop, inner], [-1, 0, 0], { color: new THREE.Color(PAINT.edge).toArray() });
    const q = [0, .06, .14, .22, .31, .4, .5, .6, .7, .8, .9, 1], shade = p => { const k = clamp((p[0] - 5.4) / 2.6); return [.62, .64, .65].map(c => c * (1 - k) ** 1.7 + .012); };
    y.net('body', 'paint', grid(q, inner, (u, p) => { const s = lerp(p[0], 9.8, u), e = step(7.9, 9.75, s), a = atan(p[1] - mid[1], p[2] - mid[2]); return [s, lerp(p[1], -.12 + .32 * sin(a), step(6.8, 8.2, s)), min(lerp(p[2] + (p[2] < 1.3 ? .14 * step(6.6, 7.8, s) : 0), .76 + .32 * cos(a), e), lerp(2.05, 1.5 + .4 * (p[1] + .3), step(6.2, 7.25, s)))]; }), p => [0, lerp(mid[1], -.12, step(6.8, 8.2, p[0])) - p[1], lerp(1.3, .76, step(7.9, 9.75, p[0])) - p[2]], { color: shade });
    y.lathe('body', 'paint', [9.75, -.12, .76], [-1, 0, 0], [[-.02, .36], [0, .16], [.1, .1], [.2, 0]], '#0b0b0c'); }
  // ---- wings
  { const Z = [ROOT, 2.3, 2.55, 3.1, 3.7, 4.1, 4.5, 4.503, 5.2, 5.8, 6.3, 6.55, HALF], I = Array.from({ length: RW + 1 }, (_, i) => i), up = grid(I, Z, (i, z) => { const s = chord(i, z); return [s, wing(s, z, true), z]; }), dn = grid(I, Z, (i, z) => { const s = chord(i, z); return [s, wing(s, z, false), z]; });
    const z = v => Z.indexOf(v), slat = (i, j) => i < A0 && j >= z(2.55) && j < z(6.3), flap = (i, j) => i >= B0 && j >= z(2.3) && j < z(4.5), ail = (i, j) => i >= B0 && j >= z(4.503) && j < z(6.55), gap = (i, j) => i >= B0 && j === z(4.5), wallColor = p => (p[2] > 6.75 ? [.36, .39, .41] : [.12, .125, .13]);
    y.leaf('body', up, dn, [0, 1, 0], { pick: (i, j) => !slat(i, j) && !flap(i, j) && !ail(i, j) && !gap(i, j), wallColor });
    const hinge = (name, f, a, b) => { const p = [f(a), midY(f(a), a), a], q = [f(b), midY(f(b), b), b]; y.part(name, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); const r = (s, w) => (wing(s, w, true) - wing(s, w, false)) / 2 - .003; y.rod(name, 'paint', [p[0], p[1], a + .004], [q[0], q[1], b - .004], r(p[0], a), '#5b6166', { r2: r(q[0], b), n: 20 }); };
    hinge('slat*', v => LE(v) + .52, 2.55, 6.3); hinge('flap*', v => TE(v) - 1.18, 2.3, 4.5); hinge('aileron*', v => TE(v) - .78, 4.503, 6.55); y.leaf('slat*', up, dn, [0, 1, 0], { pick: slat, wallColor }); y.leaf('flap*', up, dn, [0, 1, 0], { pick: flap, wallColor }); y.leaf('aileron*', up, dn, [0, 1, 0], { pick: ail, wallColor }); }
  // ---- leaning fins with their rudders
  { const H = [-.3, .14, .8, 1.5, 2.2, 2.62, 2.74, FIN.h], cs = [0, .02, .08, .2, .4, .62], rs = [0, .35, .7, 1], le = h => FIN.le(max(h, -.1)) + max(0, h - 2.62) * .75, te = h => FIN.te(max(h, -.1)), hs = h => te(h) - lerp(1.1, .62, clamp((h - .14) / 2.48)), rows = [...cs.map(c => h => lerp(le(h), hs(h), c / .62)), ...rs.slice(1).map(c => h => lerp(hs(h), te(h), c))];
    const thick = (h, x) => foil((x - le(h)) / (te(h) - le(h))) * (te(h) - le(h)) * .021, pt = (h, x, n) => [FS + x, FY + h * FC - n * FN, FZ + h * FN + n * FC], a = grid(rows, H, (f, h) => pt(h, f(h), thick(h, f(h)))), b = grid(rows, H, (f, h) => pt(h, f(h), -thick(h, f(h)))), uv = p => [p[0] - FS, max(-.08, (p[1] - FY) * FC + (p[2] - FZ) * FN)], rud = (i, j) => i >= 5 && j >= 1 && j < 5, o = { map: 'fin', uv, wallColor: p => (p[1] > 2.4 ? [.36, .39, .41] : [.12, .125, .13]) };
    y.leaf('body', a, b, [0, -FN, FC], { ...o, pick: (i, j) => !rud(i, j) }); const p = pt(.14, hs(.14), 0), q = pt(2.62, hs(2.62), 0); y.part('rudder*', p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); y.leaf('rudder*', a, b, [0, -FN, FC], { ...o, pick: rud }); y.rod('rudder*', 'paint', pt(.145, hs(.145), 0), pt(2.615, hs(2.615), 0), thick(.14, hs(.14)) - .003, '#5b6166', { r2: thick(2.62, hs(2.62)) - .003, n: 20 }); }
  // ---- tailplanes, each turning in one piece
  { const Z = [2.08, 2.4, 2.74, 3.4, 4.02, 4.42], cs = [0, .02, .07, .18, .36, .55, .75, .92, 1], le = z => STAB.le(z) + max(0, z - 4.02) * .5, th = (z, c) => foil(c) * (STAB.te(z) - le(z)) * .018, n = up => grid(cs, Z, (c, z) => [lerp(le(z), STAB.te(z), c), -.03 + (up ? 1 : -1) * th(z, c), z]);
    y.part('tail*', [16.95, -.03, 2.08], [0, 0, 1]); y.leaf('tail*', n(true), n(false), [0, 1, 0], { wallColor: p => (p[2] > 4.4 ? [.36, .39, .41] : [.2, .21, .22]) }); y.rod('tail*', 'metal', [16.95, -.03, 1.93], [16.95, -.03, 2.12], .034, '#8d9194', { n: 16 }); }
}
const atan = Math.atan2;

// Engines: flat nozzles whose upper and lower flap swing up and down, burnt metal inside
export function engines(y, end = t => 17.2 + .4 * (1 - abs(2 * t - 1))) {
  const a = .075, b = 1.345, S0 = 16.02, tz = range(0, 1, 12), z = t => lerp(a + .012, b - .012, t), topY = t => top(S0, z(t)) - .016, botY = () => YB(S0) + .016, burnt = p => { const k = clamp((p[0] - 14.6) / 1.6); return [.02 + .2 * k, .018 + .175 * k, .017 + .155 * k]; };
  for (const [n, y0, y1] of [['nozzleUp*', topY, .125], ['nozzleLow*', botY, -.295]]) { const up = y1 > 0; y.part(n, [S0 + .06, up ? .24 : -.45, .71], [0, 0, 1]); y.net(n, 'skin', grid(range(0, 1, 6), tz, (r, t) => [lerp(S0, end(t), r), lerp(y0(t), y1, r ** 1.15), z(t)]), [0, up ? 1 : -1, 0], { map: 'noz', uv: p => [max(0, p[0] - 16.02), p[2] - a], thick: .038, backColor: [.2, .17, .15] }); }
  // cheeks between which they move
  for (const [z0, z1] of [[a - .03, a + .008], [b - .008, b + .03]]) y.slab('body', 'paint', [[15.9, .3], [16.6, .235], [17.02, .1], [17.16, -.085], [17.02, -.27], [16.6, -.41], [15.9, -.5]], z0, z1, '#4a4a4b');
  y.net('body', 'paint', grid([15.95, 16.4, 16.9], [0, 1], (s, q) => { const k = (s - 15.95) / .95; return [s, lerp(q ? -.52 : .335, -.09, k), 0]; }).map(r => [[...r[0].slice(0, 2), .045], [...r[1].slice(0, 2), .045]]), [0, 0, 1], { color: [.2, .2, .205] }); y.net('body', 'paint', grid([15.95, 16.4, 16.9], [0, 1], (s, e) => [s, lerp(.335, -.09, (s - 15.95) / .95), e * .045]), [0, 1, 0], { color: [.24, .245, .25] }); y.net('body', 'paint', grid([15.95, 16.4, 16.9], [0, 1], (s, e) => [s, lerp(-.52, -.09, (s - 15.95) / .95), e * .045]), [0, -1, 0], { color: [.24, .245, .25] });
  // inside: from the flat mouth to the round engine with its flame rings
  const cy = -.12, cz = .71, box = [...tz.map(t => [.27, z(t)]), ...range(.27, -.47, 4).slice(1).map(v => [v, b - .01]), ...tz.slice().reverse().slice(1).map(t => [-.47, z(t)]), ...range(-.47, .27, 4).slice(1).map(v => [v, a + .01])]; box[box.length - 1] = box[0];
  y.net('body', 'metal', grid([0, .2, .45, .7, 1], box, (q, [h, w]) => { const e = step(0, .8, q), g = atan(h - cy, w - cz); return [lerp(16.1, 14.6, q), lerp(h, cy + .4 * sin(g), e), lerp(w, cz + .4 * cos(g), e)]; }), p => [0, cy - p[1], cz - p[2]], { color: burnt });
  y.lathe('body', 'metal', [14.62, cy, cz], [1, 0, 0], [[0, .41], [0, .2], [.12, .15], [.3, .05], [.33, 0]], '#1d1b1a', { n: 24 }); embers(y, 'body', [14.66, cy, cz], .17, .39); for (const r of [.2, .31]) y.put('body', 'glow', new THREE.TorusGeometry(r, .016, 6, 28), '#ffc98a', { turn: [0, PI / 2, 0], at: [14.8, cy, cz] }); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; y.rod('body', 'glow', [14.8, cy + cos(t) * .1, cz + sin(t) * .1], [14.8, cy + cos(t) * .41, cz + sin(t) * .41], .009, '#ff9a4a', { n: 5 }); }
  // its light on the walls inside, from the ring to the mouth
  y.net('body', 'warm', grid([14.68, 14.9, 15.1, 15.42, 15.8, 16.1, 16.5, 16.85, 17.15], box, (s, [h, w]) => { const q = max(0, (16.1 - s) / 1.5), e = step(0, .8, q), g = atan(h - cy, w - cz), r = clamp((s - 16.1) / 1.05), H = lerp(h, lerp(-.235, .065, (h + .47) / .74), r ** .8); return [s, cy + (lerp(H, cy + .4 * sin(g), e) - cy) * .925, cz + (lerp(w, cz + .4 * cos(g), e) - cz) * .97]; }), p => [0, cy - p[1], cz - p[2]], { color: p => [clamp((p[0] - 14.68) / 2.47), 0, 0] });
  // the flames of the afterburner: two shells, one in the other, and slices for the look from behind
  y.part('flame*', [16.2, -.085, .71]); for (const [w, h, l, c] of [[.51, .17, 4.8, .55], [.34, .1, 3, 1]]) { const n = grid(range(0, 1, 12), range(0, 1, 20), (u, v) => { const g = v * TAU, p = sqrt(max(0, 1 - u ** 1.6)) * (1 - .25 * u), e = lerp(.35, .9, u); return [16.85 + u * l, -.085 + sgn(sin(g)) * abs(sin(g)) ** e * h * p, .71 + sgn(cos(g)) * abs(cos(g)) ** e * w * p]; }); y.net('flame*', 'flame', n, p => [0, p[1] + .085, p[2] - .71], { map: 'noz', uv: p => [0, 0], color: p => [(p[0] - 16.85) / l, c, 0] }); } slices(y, 'flame*', 14.95, 19.4, e => [e < .45 ? .4 : lerp(.44, .26, (e - .45) / .55), lerp(.38, .15, step(0, .5, e))], -.085, .71);
}
const sgn = v => (v < 0 ? -1 : 1);

// What the cockpit's screens show, in cells of a small picture: [column, row, size of a cell]
export const SCREENS = [[0, 0, .5], [2, 0, .25], [3, 0, .25], [2, 1, .25], [3, 1, .25], [3, 1, .25]];
export function screens() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), G = '#3fe27a', B = '#5fc8ff', Y = '#ffd34d', ln = (col, w, ...p) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, ring = (x, y, r, col, w = 2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }, tx = (s, x, y, col, z = 14) => { g.fillStyle = col; g.font = `700 ${z}px Arial, sans-serif`; g.fillText(s, x, y); };
  g.fillStyle = '#04100c'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#000'; g.fillRect(0, 256, 512, 256); g.textAlign = 'center';
  // the map: rings, the way ahead, friends and strangers
  for (const r of [42, 84, 118]) ring(128, 150, r, '#1f6b46', 2); ln('#1f6b46', 2, [128, 20], [128, 236]); ln('#1f6b46', 2, [10, 150], [246, 150]); ln(B, 3, [128, 150], [150, 96], [196, 70], [214, 32]); for (const [x, y] of [[150, 96], [196, 70], [214, 32]]) ring(x, y, 6, B, 3); ln(G, 3, [128, 138], [120, 160], [128, 155], [136, 160], [128, 138]); for (const [x, y, k] of [[76, 92, '#ff5a4a'], [98, 66, '#ff5a4a'], [182, 176, G], [70, 184, G]]) ln(k, 3, [x, y - 9], [x + 8, y + 5], [x - 8, y + 5], [x, y - 9]); tx('40', 30, 30, G, 18); tx('NAV', 222, 236, B, 16); tx('360', 128, 16, G, 14);
  // left: the plane with its missiles; right: engines
  g.fillStyle = '#06131a'; g.fillRect(256, 0, 128, 128); ln(B, 2, [320, 14], [328, 50], [366, 82], [366, 92], [330, 88], [336, 112], [304, 112], [310, 88], [274, 92], [274, 82], [312, 50], [320, 14]); for (const x of [308, 316, 324, 332]) ln(G, 3, [x, 56], [x, 80]); tx('6  A120', 290, 28, G, 12); tx('480', 352, 120, Y, 12);
  g.fillStyle = '#06131a'; g.fillRect(384, 0, 128, 128); for (const x of [416, 480]) { ring(x, 40, 22, '#2b7f9d', 3); g.strokeStyle = G; g.lineWidth = 4; g.beginPath(); g.arc(x, 40, 22, PI * .75, PI * 1.7); g.stroke(); ln(G, 3, [x, 40], [x + 15, 27]); g.fillStyle = '#123'; g.fillRect(x - 8, 72, 16, 42); g.fillStyle = B; g.fillRect(x - 8, 86, 16, 28); } tx('RPM', 448, 70, B, 11);
  // below: how the plane lies in the air; above: short numbers
  g.fillStyle = '#2a6fc0'; g.fillRect(256, 128, 128, 64); g.fillStyle = '#6b4a2a'; g.fillRect(256, 192, 128, 64); ln('#fff', 3, [256, 192], [384, 192]); for (const [w, d] of [[14, 18], [24, 36], [14, 54]]) for (const k of [-1, 1]) ln('#fff', 2, [320 - w, 192 + d * k], [320 + w, 192 + d * k]); ln(Y, 5, [282, 192], [306, 192], [312, 200]); ln(Y, 5, [358, 192], [334, 192], [328, 200]); g.fillStyle = '#04100c'; g.fillRect(384, 128, 128, 128); tx('305.000', 448, 178, G, 26); tx('24500', 448, 214, G, 26);
  // on the glass in front of the pilot: a ladder, the plane's sign (its right half; the left one mirrors it)
  const H = '#46ff8a'; ln(H, 4, [256, 384], [276, 384]); g.strokeStyle = H; g.beginPath(); g.arc(256, 384, 9, 0, TAU); g.stroke(); for (const d of [-78, -39, 39, 78]) { ln(H, 3, [284, 384 + d], [326, 384 + d], [326, 384 + d + (d < 0 ? 9 : -9)]); } ln(H, 3, [350, 330], [350, 438]); for (let i = 0; i < 7; i++) ln(H, 3, [350, 330 + i * 18], [i % 2 ? 358 : 364, 330 + i * 18]);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function cockpit(y, pilot, sill = s => arch(s, WH(s)) - .004) {
  const half = s => WH(s), dark = [.045, .047, .05], floorY = -.24, one = { one: true };
  // tub: walls and floor; a hood over the instruments in front, the shelf behind the seat
  y.net('body', 'paint', grid(range(4.16, 5.72, 8), [0, .12, .5, 1], (s, v) => [s, lerp(sill(s), floorY, v), lerp(half(s), .4, min(1, v * 1.6))]), p => [0, 0, -p[2]], { color: [.17, .18, .185] });
  y.net('body', 'paint', grid([4.05, 5, 5.72], [0, 1], (s, v) => [s, floorY, v * .43]), [0, 1, 0], { color: [.09, .09, .095] });
  y.net('body', 'paint', grid([...range(3.02, 3.9, 7), 4.06, 4.2, 4.26], [0, .35, .65, .85, 1], (s, t) => { const w = half(s), k = step(3.3, 4, s) * (1 - step(4.18, 4.3, s) * .25); return [s, sill(s) + k * .16 * (1 - t ** 4), w * t]; }), [0, 1, 0], { color: dark });
  y.net('body', 'paint', grid([0, .3, 1], [0, .35, .65, .85, 1], (v, t) => [4.255 - v * .06, lerp(sill(4.255) + .12 * (1 - t ** 4), floorY - .01, v), half(4.255) * t]), [1, 0, 0], { color: [.075, .078, .082] });
  y.net('body', 'paint', grid([5.7, 5.76, ...range(5.9, 6.68, 5)], [0, .5, .85, 1], (s, t) => [s, sill(s) + .1 * step(5.7, 6, s) * (1 - t ** 3), half(min(s, 6.64)) * t]), [0, 1, 0], { color: dark }); y.net('body', 'paint', grid([0, 1], [0, .5, .85, 1], (v, t) => [5.7, lerp(sill(5.7), floorY, v), half(5.7) * t]), [-1, 0, 0], { color: [.14, .15, .155] });
  for (const s of [5.98, 6.26]) y.box('body', 'paint', [s, sill(s) + .115, .12], [.2, .09, .16], '#26292b', { b: .015 });
  // screens: a big one, one to each side, one below, the keys above, their frames
  const scr = (z, h, w, t, kind) => { y.box('body', 'paint', [4.265, h, z], [.03, t + .05, w + .05], '#15171a', { b: .008, one: !z }); for (const g of z ? [1, -1] : [1]) { const [cx, cy, l] = SCREENS[g < 0 ? kind + 1 : kind], m = z * g, P = [[h - t / 2, m + w / 2], [h - t / 2, m - w / 2], [h + t / 2, m - w / 2], [h + t / 2, m + w / 2]].map(([a, b]) => W([4.283, a, b])), Q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [(cx + 1 - u) * l, 1 - (cy + 1 - v) * l]), B = y.bin('body', 'screen', 1); for (const T of [[0, 2, 1], [0, 3, 2]]) y.tri(B, T.map(i => P[i]), T.map(i => Q[i]), [1, 1, 1]); } };
  scr(0, .3, .205, .205, 0); scr(.245, .32, .16, .16, 1); scr(0, .08, .16, .16, 3); scr(.125, .47, .1, .07, 4); y.box('body', 'paint', [4.275, .5, 0], [.05, .1, .13], '#1d2023', one); for (let i = 0; i < 12; i++) y.box('body', 'paint', [4.302, .525 - floor(i / 4) * .026, -.045 + (i % 4) * .03], [.01, .018, .02], '#5f666b', { one: true, b: .002 });
  // head-up display: projector and a leaning pane of glass in its frame
  { const b = sill(4.12) + .135; y.box('body', 'paint', [4.12, b + .02, 0], [.22, .09, .2], '#141619', one); y.box('body', 'paint', [4.06, b + .075, 0], [.08, .05, .13], '#101214', one); y.net('body', 'hud', grid([0, 1], [0, 1], (v, t) => [lerp(4.1, 4.27, v), lerp(b + .06, .93, v), t * .088]), [1, .2, 0], {}); y.net('body', 'lines', grid([0, 1], [0, 1], (v, t) => [lerp(4.106, 4.276, v), lerp(b + .06, .93, v), t * .084]), [1, .2, 0], { map: 'hud' }); y.rod('body', 'paint', [4.1, b + .05, .09], [4.27, .93, .086], .0045, '#16181a', { n: 6 }); y.rod('body', 'paint', [4.27, .93, 0], [4.27, .93, .086], .004, '#16181a', { n: 6 }); }
  // buttons round the screens; the side panels, stick, throttle, pedals and walls
  bezel(y, [4.283, .3, 0], .205, .205, 5, 0); bezel(y, [4.283, .32, .245], .16, .16, 0, 4); bezel(y, [4.283, .08, 0], .16, .16, 4, 0);
  office(y, { from: 4.31, to: 5.56, top: .25, z: .335, grip: 4.74, fl: floorY, vent: [.13, .185], face: h => 4.255 - .06 * clamp((sill(4.255) - h) / (sill(4.255) - floorY)), wall: (s, v) => [lerp(sill(s), floorY, v), lerp(half(s), .4, min(1, v * 1.6))] });
  seat(y); if (pilot) pilotIn(y);
}

export function gear(y) {
  const w = C.white, m = 'metal', p = 'paint';
  // main leg: a stout white cylinder, a bright piston, scissors, a stay, the wheel outside of it
  { const R0 = .47, ax = [11.02, GROUND + R0, 1.42], a = [11.02, -.84, 1.14]; y.part('gear*', a, [1, 0, 0]); const L = 'gear*', on = t => a.map((v, i) => lerp(v, ax[i], t)); y.rod(L, p, on(-.06), on(.62), .1, w, { n: 20 }); y.rod(L, p, on(.55), on(.63), .117, w, { n: 20 }); y.rod(L, p, on(.02), on(.12), .125, '#bfc2bf', { n: 20 }); y.rod(L, m, on(.6), on(.93), .07, '#d5d9db', { n: 20 }); y.rod(L, p, [ax[0], ax[1], ax[2] - .1], [ax[0], ax[1], ax[2] + .2], .078, w, { n: 18 }); y.rod(L, p, on(.9), on(1.03), .102, w, { n: 18 });
    y.rod(L, p, [a[0] - .3, a[1] + .02, a[2] - .02], [a[0] + .3, a[1] + .02, a[2] - .02], .068, '#b9bcb9', { n: 16 }); y.rod(L, p, on(.45), [a[0] + .48, a[1] - .02, a[2] + .02], .046, w, { n: 12 }); y.rod(L, p, on(.3), [a[0] - .34, a[1] + .02, a[2] + .02], .04, w, { n: 12 }); y.rod(L, m, on(.4), [a[0] + .1, a[1] + .04, a[2] - .24], .036, '#c6cacc', { n: 10 });
    const b = on(.56), c = on(.96), k = [b[0] + .3, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2]; for (const q of [-.045, .045]) { y.rod(L, p, [b[0] + .09, b[1], b[2] + q], [k[0], k[1], k[2] + q * .4], .025, w, { n: 8 }); y.rod(L, p, [k[0], k[1], k[2] + q * .4], [c[0] + .07, c[1], c[2] + q], .025, w, { n: 8 }); } y.rod(L, m, [k[0], k[1], k[2] - .05], [k[0], k[1], k[2] + .05], .024, '#8d9194', { n: 10 });
    const hose = [on(.1), [a[0] - .125, a[1] - .3, a[2] + .1], [a[0] - .14, a[1] - .62, a[2] + .2], [ax[0] - .1, ax[1] + .08, ax[2] + .02]]; for (let i = 0; i < 3; i++) y.rod(L, 'rubber', hose[i], hose[i + 1], .013, '#1c1d1e', { n: 6 }); y.lathe(L, m, [ax[0], ax[1], 1.47], [0, 0, 1], [[-.02, 0], [-.02, .2], [.03, .21], [.03, 0]], '#54575a', { n: 24 }); y.part('wheel*', [ax[0], ax[1], 1.63], [0, 0, 1], 'gear*'); wheel(y, 'wheel*', [ax[0], ax[1], 1.63], R0, .29); }
  // nose leg, folding forward, with two lamps
  { const R0 = .298, ax = [4.98, GROUND + R0, 0], a = [5.2, -.58, 0], L = 'noseGear', one = { one: true }; y.part(L, a, [0, 0, 1]); const on = t => a.map((v, i) => lerp(v, ax[i], t)); y.rod(L, p, on(-.02), on(.56), .062, w, { n: 20, ...one }); y.rod(L, p, on(.5), on(.57), .075, w, { n: 20, ...one }); y.rod(L, m, on(.54), on(.82), .044, '#d5d9db', { n: 18, ...one }); y.rod(L, p, on(.7), on(.79), .066, w, { n: 18, ...one }); y.rod(L, p, [a[0], a[1], -.2], [a[0], a[1], .2], .042, '#b9bcb9', { n: 14, ...one }); y.rod(L, p, on(.36), [4.62, -.55, .1], .024, w, { n: 10 });
    for (const g of [.145]) { const f = on(.78); y.rod(L, p, [f[0], f[1], .02], [f[0], f[1], g], .04, w, { n: 12 }); y.rod(L, p, [f[0], f[1], g], [ax[0], ax[1], g], .036, w, { n: 12 }); y.rod(L, m, [ax[0], ax[1], 0], [ax[0], ax[1], g + .03], .032, '#8d9194', { n: 14 }); } const b = on(.5), c = on(.76), k = [b[0] + .2, (b[1] + c[1]) / 2 - .02, 0]; for (const [u, v] of [[b, k], [k, c]]) y.rod(L, p, [u[0], u[1], .03], [v[0], v[1], .03], .016, w, { n: 8 });
    for (const [h, r] of [[.3, .085], [.5, .06]]) { const q = on(h); y.lathe(L, p, [q[0] - .06, q[1], h > .4 ? 0 : .0], [-1, 0, 0], [[-.05, .02], [0, r * .8], [.05, r], [.065, r]], '#b9bcb9', { n: 20, ...one }); y.lathe(L, 'lamp', [q[0] - .06, q[1], 0], [-1, 0, 0], [[.055, r * .93], [.062, r * .5], [.064, 0]], '#ffffff', { n: 20, ...one }); }
    y.part('noseWheel', ax, [0, 0, 1], L); wheel(y, 'noseWheel', ax, R0, .19, 1, one); }
}

function weapons(y) {
  // six AIM-120 in the belly, one AIM-9 in each side bay, on their launchers
  [[7.95, -.74, .2], [7.86, -.8, .475], [7.95, -.74, .75]].forEach((q, i) => { for (const g of [1, -1]) { const n = 'aim120_' + (i + 1 + (g < 0 ? 3 : 0)), at = [q[0], q[1], q[2] * g]; y.part(n, at); missile(y, n, at, 3.6, .089, [[1.05, '#b99a35'], [2.05, '#7a4a2b']]); fins(y, n, at, [[1.72, 0], [1.98, .115], [2.06, .115], [2.1, 0]], .089, PI / 4, '#aab0b3'); fins(y, n, at, [[3.24, 0], [3.4, .125], [3.55, .125], [3.55, 0]], .089, PI / 4, '#aab0b3'); }
    y.box('body', 'paint', [9.75, (q[1] - .37) / 2, q[2]], [2.2, -.455 - q[1] - .085, .075], '#8e938f', { b: .012 }); for (const s of [9.1, 10.3]) y.box('body', 'metal', [s, q[1] + .1, q[2]], [.1, .05, .09], '#6b6f72', { b: .008 }); });
  for (const g of [1, -1]) { const n = 'aim9_' + (g > 0 ? 1 : 2), at = [7.42, -.3, 1.72 * g]; y.part(n, at, [0, 0, 1]); missile(y, n, at, 2.62, .0635, [[.62, '#b99a35'], [1.35, '#7a4a2b']], true); y.put(n, 'visor', new THREE.SphereGeometry(.036, 14, 10), '#ffffff', { at: [at[0] + .012, at[1], at[2]], one: true }); fins(y, n, at, [[.42, 0], [.5, .075], [.56, .075], [.58, 0]], .0635, PI / 4, '#aab0b3'); fins(y, n, at, [[2.36, 0], [2.44, .078], [2.6, .078], [2.6, 0]], .0635, PI / 4, '#aab0b3'); }
  y.part('rail*', [8.7, -.3, 1.64], [1, 0, 0]); y.box('rail*', 'paint', [8.75, -.3, 1.635], [1.9, .075, .05], '#8e938f', { b: .01 }); for (const s of [8.1, 9.35]) y.box('rail*', 'metal', [s, -.3, 1.6], [.16, .05, .09], '#6b6f72', { b: .008 });
}

function markings(y) {
  const put = decal(y, SIGN);
  // on the right side a word starts towards the tail, on the left towards the nose; from above the left wing it reads with the nose up
  const up = [0, 1, 0], dn = [0, -1, 0], S1 = s => [s, 0], v0 = (s, y0) => { let a = 0, b = .5; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; side(s, m)[1] > y0 ? (a = m) : (b = m); } return side(s, a); }, nose = (s, h) => { let a = 0, b = .5; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; under(s, m)[1] > h ? (a = m) : (b = m); } return under(s, a); }; void S1;
  put('body', 'sign', 'star', (a, b) => { const s = 11.35 - b, z = 4.15 - a; return [s, wing(s, z, true), z]; }, 1.55, .69, 8, 4, -1, () => up); put('body', 'sign', 'star', (a, b) => { const s = 11.35 - b, z = 4.15 - a; return [s, wing(s, z, false), z]; }, 1.55, .69, 8, 4, 1, () => dn);
  const pt = (x, h, n) => [FS + x, FY + h * FC - n * FN, FZ + h * FN + n * FC], thick = (h, x) => { const l = FIN.le(h), c = FIN.te(h) - l; return foil((x - l) / c) * c * .021; };
  for (const g of [1, -1]) { const d = -g; put('body', 'sign', 'code', (a, b) => { const h = 1.52 + b, x = 1.72 + a * d; return pt(x, h, thick(h, x)); }, .98, .42, 5, 3, g, () => [0, -FN, FC]); put('body', 'sign', 'serial', (a, b) => { const h = 1.12 + b, x = 1.72 + a * d; return pt(x, h, thick(h, x)); }, .92, .19, 5, 2, g, () => [0, -FN, FC]);
    put('body', 'sign', 'star', (a, b) => { const s = 11.9 + .75 + a * d, [z, h] = v0(s, -.38 + b); return [s, h, z]; }, .78, .35, 5, 3, g, () => [0, -.25, 1]); put('body', 'sign', 'rescue', (a, b) => { const s = 5.05 + a * d, [z, h] = nose(s, -.06 + b); return [s, h, z]; }, .42, .095, 4, 2, g, () => [0, -.25, 1]); put('body', 'sign', 'intake', (a, b) => { const s = 6.8 + a * d, [z, h] = v0(s, -.35 + b); return [s, h, z]; }, .26, .23, 3, 3, g, () => [0, -.2, 1]);
    put('body', 'sign', 'step', (a, b) => { const s = TE(3) - 1.4 - b, z = 3 + a * g; return [s, wing(s, z, true), z]; }, .42, .11, 3, 1, g, () => up);
    // light strips for flying side by side in the dark
    for (const [s, h0, w, h] of [[2.2, -.1, .62, .05], [9.1, -.02, 1, .05]]) put('body', 'strip', 'strip', (a, b) => { const x = s + a * d, [z, k] = s < 5 ? nose(x, h0 + b) : v0(x, h0 + b); return [x, k, z]; }, w, h, 5, 1, g, () => [0, -.3, 1]);
    put('body', 'strip', 'strip', (a, b) => { const h = 2.35 + b, x = lerp(FIN.le(h), FIN.te(h), .4) + a * d; return pt(x, h, thick(h, x)); }, .7, .05, 4, 1, g, () => [0, -FN, FC]); }
}

// ================ put together ================
export function f22({ detail = 1, pilot = true, code = 'FX' } = {}) {
  const y = new Yard(MID, uvOf(MAPS, PX)), { map, bump } = pictures(detail), sign = signs(code, detail), shown = screens(), clock = { value: 0 }, heat = { value: 0 }, M = materials({ map, bump, sign, shown, clock, heat });
  shape(y); engines(y); cockpit(y, pilot); gear(y); weapons(y); markings(y);
  // lamps: red on the left wing, green on the right one, white ones that blink
  for (const [g, m, c] of [[-1, 'red', '#8a2b22'], [1, 'green', '#1d6b43']]) { const B = new THREE.SphereGeometry(1, 14, 8); B.scale(.11, .022, .03); y.put('body', m, B, c, { at: [TIP(6.7) + .16, wingY(6.7) + .012, 6.7 * g], one: true }); const D = new THREE.SphereGeometry(1, 14, 8); D.scale(.09, .035, .02); y.put('body', m, D, c, { at: [6.55, -.2, side(6.55, .2)[0] * g], one: true }); }
  y.put('body', 'white', new THREE.SphereGeometry(1, 14, 8).scale(.07, .03, .035), '#c8ccce', { at: [...(h => [FS + FIN.te(h) - .1, FY + h * FC, FZ + h * FN])(2.8)] }); y.put('body', 'white', new THREE.SphereGeometry(1, 14, 8).scale(.08, .025, .035), '#c8ccce', { at: [9.6, YT(9.6) + .004, 0], one: true });
  // small tubes at the nose that feel the air
  for (const [s, h] of [[1.05, -.16], [1.35, .02]]) { const [z, k] = h > 0 ? [ZC(s) * .8, top(s, ZC(s) * .8)] : under(s, .45), d = h > 0 ? .06 : -.05; y.rod('body', 'paint', [s + .05, k, z], [s, k + d, z + .055], .011, '#7f868b', { n: 8 }); y.rod('body', 'metal', [s + .02, k + d, z + .055], [s - .13, k + d, z + .055], .0085, '#b9bdbf', { n: 8, r2: .005 }); }
  // the gun's door over the right wing root
  { const s = 9.35, z = 1.86, e = edgeY(s, true) + .006, h = deckGun(s, z); void e; y.box('body', 'paint', [s, h - .002, z], [.56, .012, .11], '#08090a', { one: true, b: .002 }); y.part('gunDoor', [s + .32, h + .004, z], [0, 0, 1]); y.box('gunDoor', 'paint', [s, h + .007, z], [.62, .012, .15], PAINT.dark, { one: true, b: .003 }); }
  const [root, parts] = y.build(M); root.name = 'F-22';
  // ---- what moves
  const turn = (n, a) => { for (const p of parts[n] ? [n] : [n + 'R', n + 'L']) parts[p].quaternion.setFromAxisAngle(parts[p].userData.axis, a); }, U = root.userData, state = { gear: 1, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0, up: 0 };
  const noseY = parts.noseGear.position.y, fold = folding(parts, [1.65, -.45, .6], -.6, -2.18);
  const controls = () => { const { flaps: f, brake: b, pitch: p, roll: r, yaw: w } = state; turn('slat', -(f * .5 + clamp(p) * .3) * .6); for (const [q, g] of [['R', 1], ['L', -1]]) { turn('flap' + q, clamp(f * .55 + b * .6 - r * g * .3, -.5, .8)); turn('aileron' + q, clamp(f * .3 - b * .55 - r * g * .42, -.6, .5)); turn('tail' + q, clamp(-p * .4 - r * g * .16, -.52, .42)); turn('rudder' + q, clamp(w * .45 * g + b * .45, -.52, .52)); } };
  Object.assign(U, {
    parts, materials: M, ground: GROUND, size: { length: 18.92, span: 13.56, height: 5.08 }, gun: new THREE.Vector3(...W([9, .3, 1.86])), eye: new THREE.Vector3(...W([5.17, .9, 0])), engines: [1, -1].map(g => new THREE.Vector3(...W([17.4, -.085, .71], g))),
    gear(k) { state.gear = k = clamp(k); const d = step(0, .35, k), g = step(.28, 1, k); turn('gearDoor', d * 1.02); turn('noseDoor', d * 1.5); fold(1 - g); turn('noseGear', (1 - g) * 1.72); parts.noseGear.position.y = noseY - .27 * (1 - g); for (const n of ['gearR', 'gearL', 'noseGear']) parts[n].visible = k > .02; const s = step(.72, 1, k); for (const n of ['doorStayR', 'doorStayL']) { parts[n].visible = s > .01; parts[n].scale.setScalar(max(s, .01)); } return this; },
    bays(k) { k = clamp(k); turn('bayIn', -k * 1.62); turn('bayOut', k * 1.62); return this; },
    sideBays(k) { k = clamp(k); const d = step(0, .5, k), o = step(.4, 1, k); turn('sideUp', d * 1.5); turn('sideLow', -d * 1.5); for (const [n, g] of [['aim9_1', 1], ['aim9_2', -1], ['railR', 1], ['railL', -1]]) if (parts[n]) parts[n].position.copy(parts[n].userData.rest).add(V(o * .42 * g, -o * .06, 0)); return this; },
    canopy(k) { k = step(0, 1, k); turn('canopy', k * .72); return this; }, flaps(k) { state.flaps = clamp(k); controls(); return this; }, brake(k) { state.brake = clamp(k); controls(); return this; }, stick({ pitch = state.pitch, roll = state.roll, yaw = state.yaw } = {}) { Object.assign(state, { pitch, roll, yaw }); controls(); return this; },
    nozzles(up, open = heat.value) { const a = -clamp(up, -1, 1) * .35; turn('nozzleUp', a - open * .05); turn('nozzleLow', a + open * .05); for (const n of ['flameR', 'flameL']) parts[n].rotation.x = a; return this; },
    burn(k, seconds = 0) { heat.value = clamp(k); clock.value = seconds; M.glow.emissiveIntensity = k * 2.6; M.warm.visible = k > .01; for (const n of ['flameR', 'flameL']) { parts[n].visible = k > .01; parts[n].scale.z = .55 + .45 * k; } return this; },
    lights(seconds, on = true) { const f = seconds % 1.3; M.red.emissiveIntensity = M.green.emissiveIntensity = on ? 3 : 0; M.white.emissiveIntensity = on && (f < .07 || (f > .16 && f < .23)) ? 9 : 0; M.strip.emissiveIntensity = on ? .55 : 0; M.lamp.emissiveIntensity = on && state.gear > .5 ? 4 : 0; return this; },
    wheels(a) { turn('wheel', a); turn('noseWheel', a); return this; }, gunDoor(k) { turn('gunDoor', clamp(k) * .45); return this; },
    dispose() { root.traverse(o => o.geometry?.dispose()); for (const m of Object.values(M)) m.dispose(); for (const t of [map, bump, sign, shown]) t.dispose(); },
  });
  U.gear(1).bays(0).sideBays(0).canopy(0).stick().burn(0).nozzles(0); return root;
}
const deckGun = (s, z) => { const t = clamp((z - ZC(s)) / (ZE(s) - ZC(s))); return lerp(YC(s), edgeY(s, true), t * t * (3 - 2 * t)); };
