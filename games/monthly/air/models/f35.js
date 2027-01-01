// The F-35A and F-35B Lightning II, in metres, made for a game that isn't written yet. Nothing uses this file, and it stays out of Frixion.
//   const jet = f35({ type: 'A', detail: 1, pilot: true, code: 'FX' }); scene.add(jet);      type: 'A' or 'B', detail: 1, .5 or .25 (size of its pictures)
// Its nose points to -z, up is y, its right wing is at +x; the origin is where it balances. The ground is at jet.userData.ground.
// What moves (all from 0 to 1 unless it says otherwise), through jet.userData:
//   gear(k) bays(k) canopy(k) flaps(k) brake(k)   stick({ pitch, roll, yaw }) from -1 to 1   nozzle(open)   burn(k, seconds)   lights(seconds)   wheels(angle)
//   A only: gunDoor(k)
//   B only: stovl(k) turns it from flying to hovering: doors first, then the rear nozzle swings down      swivel(degrees 0 to 95, sideways -12 to 12)
//           vanes(degrees) 0: the lift fan blows straight down, 40: backwards, -14: forwards      fan(angle) turns the lift fan      posts(right, left) 0 to 1
// parts: every piece by its name (bomb_1 and 2, aim120_1 and 2, pilot ...)
import { embers, slices, folding, office, THREE, sin, cos, tan, min, max, abs, hypot, sqrt, floor, PI, TAU, R, atan2, lerp, clamp, step, range, merge, curve, V, grid, r4, foil, saw, C, painter, uvOf, Yard, wheel, missile, fins, decal, seat, pilotIn, materials, signs, SIGN } from './kit.js';

// ================ its shape ================
// s: metres behind the tip of the nose, y: up, z: out from the middle. Lockheed's numbers: 15.67 long (B 15.61), 10.67 wide, tail 6.86 wide (B 6.65), 4.38 high (B 4.36),
// wing 42.7 square metres. Its front edges are swept back 34 degrees, its rear edges forward 13; wheels 4.34 apart, 6.02 behind the nose wheel.
const MID = 9.2, SWEEP = tan(34.1 * R), BACK = tan(13 * R), HALF = 5.335, LE = z => 6.4 + z * SWEEP, TE = z => 12.93 - z * BACK, ROOT = 1.72, END = 13.62, NB = 6.85, ER = .68;
const YC = curve([[0, -.3], [1, -.235], [2, -.15], [3, -.06], [4, .02], [4.6, .065], [5.5, .15], [6.5, .24], [8, .33], [10, .36], [12, .33], [END, .25]]);   // the edge along the nose, later the shoulder
const ZC = curve([[0, .004], [.05, .055], [.25, .175], [1, .445], [2, .715], [3, .885], [4, .985], [4.6, 1.02], [6, 1.05], [8, 1.07], [11, 1.05], [END, 1]]);
const YA = curve([[0, -.3], [.3, -.18], [1, .06], [2, .33], [3, .49], [4, .59], [5, .71], [6, .82], [7, .87], [8, .86], [10, .78], [12, .7], [END, .66]]);   // top without the canopy and the spine
const YB = curve([[0, -.3], [.3, -.435], [1, -.625], [2, -.815], [3, -.93], [4.2, -1.01], [5.2, -1.05], [7, -1.09], [9.5, -1.09], [11, -1.03], [12, -.91], [13, -.755], [END, -.67]]);
const ZI = curve([[2.6, .52], [4, .73], [5.15, .84], [6.6, .93], [9, 1.02], [11, 1], [12.3, .87], [END, .8]]);
const ZL = curve([[5, 1.28], [7, 1.37], [10, 1.42], [11.5, 1.36], [12.6, 1.2], [END, 1]]), YL = curve([[5, -.85], [7, -.92], [10, -.93], [11.5, -.85], [12.6, -.7], [END, -.5]]), ZE = curve([[4.9, 1.61], [6, 1.67], [LE(ROOT), ROOT], [12.55, ROOT], [END, 1.3]]);
const forms = b => ({
  s0: 2.35, s1: b ? 4.95 : 5.35,
  YT: curve(b ? [[0, -.3], [.3, -.18], [1, .06], [2, .33], [2.35, .4], [2.9, .75], [3.5, 1.06], [4.1, 1.22], [4.7, 1.26], [5.3, 1.29], [6, 1.29], [6.85, 1.23], [8.2, 1.06], [9.5, .92], [11, .82], [12.5, .73], [END, .68]]
    : [[0, -.3], [.3, -.18], [1, .06], [2, .33], [2.35, .4], [2.9, .75], [3.5, 1.06], [4.1, 1.22], [4.7, 1.25], [5.35, 1.21], [6.2, 1.13], [7.5, 1.04], [9, .94], [11, .82], [12.5, .73], [END, .68]]),
  WH: curve(b ? [[2.35, 0], [2.5, .17], [2.9, .37], [3.5, .505], [4.2, .54], [4.95, .5], [5.3, .62], [6.85, .66], [8.2, .68], [11, .9], [END, .9]] : [[2.35, 0], [2.5, .17], [2.9, .37], [3.5, .505], [4.2, .54], [4.9, .5], [5.35, .44], [6.4, .58], [8, .76], [11, .92], [END, .9]]),
});
// how thick a wing is along its depth c, half of it; the clipped tip
const wingY = z => .085 - max(0, z - ROOT) * .0175, TIP = z => LE(z) + max(0, z - 4.98) / .355 * .16;
const wing = (s, z, up) => { const l = TIP(z), d = TE(z) - l, c = (s - l) / d; return wingY(z) + (up ? .58 : -.42) * foil(c) * d * lerp(.052, .042, (z - ROOT) / (HALF - ROOT)); };
const edgeY = (s, up) => (s > LE(ROOT) && s < TE(ROOT) ? wing(s, ROOT, up) : s <= LE(ROOT) ? lerp(.075, .085, step(4.9, LE(ROOT), s)) : lerp(.085, 0, step(TE(ROOT), END, s)));
// at the rear the body narrows to the round engine
const aft = p => { const k = step(12.45, END, p[0]); if (!k) return p; const r = hypot(p[1], p[2]), q = lerp(r, ER, k) / (r || 1); return [p[0], p[1] * q, p[2] * q]; };
// The bump in front of the intakes, which pushes the slow air next to the skin aside
const bump = (s, v) => (v >= .5 ? 0 : .15 * sin(TAU * v) ** 2 * Math.exp(-(((s - 4.98) / .46) ** 2)));
// under the nose: v from 0 (the edge) over .5 (its corner) to 1 (the middle)
const under = (s, v) => { const yc = YC(s), yb = YB(s), zc = ZC(s), th = v * PI / 2, a = [zc * cos(th) ** .8, yc - (yc - yb) * sin(th) ** 1.6], zi = ZI(s), h = v * 2, b = v < .5 ? [lerp(zc, zi, h ** 1.12), lerp(yc, yb, h ** .94)] : [zi * (2 - v * 2), yb - .012 * sin((v - .5) * TAU) ** 2], k = step(2.4, 4.9, s) * .94 + .06 * step(4, 5.2, s); return [lerp(a[0], b[0], k) + bump(s, v), lerp(a[1], b[1], k)]; };
// from the edge (0) round the corner (.5) to the flat belly (1), on the engine's side
const side = (s, v) => {
  const e = [ZE(s), edgeY(s, false)], l = [ZL(s), YL(s)], i = [ZI(s), YB(s)], r = .22, d1 = hypot(e[0] - l[0], e[1] - l[1]), d2 = hypot(i[0] - l[0], i[1] - l[1]), k1 = min(.45, r / d1), k2 = min(.45, r / d2), a = [lerp(l[0], e[0], k1), lerp(l[1], e[1], k1)], b = [lerp(l[0], i[0], k2), lerp(l[1], i[1], k2)];
  if (v < .4) return [lerp(e[0], a[0], v / .4), lerp(e[1], a[1], v / .4)]; if (v > .6) return [lerp(b[0], i[0], (v - .6) / .4), lerp(b[1], i[1], (v - .6) / .4)];
  const t = (v - .4) / .2, u = 1 - t; return [u * u * a[0] + 2 * u * t * l[0] + t * t * b[0], u * u * a[1] + 2 * u * t * l[1] + t * t * b[1]];
};
// The mouth of the air intakes: upper inner and outer corner, lower outer and inner one
const lipTop = z => 4.5 + (z - 1) * SWEEP, LIP = { uo: [4.92, .075, 1.61], lo: [5.42, -.86, 1.3], li: [5.15, -.967, .84] }, lipSide = v => (v < .5 ? lerp(LIP.uo[0], LIP.lo[0], v / .5) : lerp(LIP.lo[0], LIP.li[0], (v - .5) / .5));

// ================ pictures: paint, panel lines ================
const PX = 250, MAPS = { top: [0, 0, 0], bot: [0, 1360, 0], side: [0, 2720, -.2], fin: [0, 3130, -.1], noz: [900, 3130, 0] };   // [x, y in the picture, first metre across]
const PAINT = { light: '#686f74', dark: '#5b6267', edge: '#7b8287', line: '#3c4247', tape: '#777e83' };
const FIN = { root: 3.12, h: 2.08, le: h => h * tan(36 * R), te: h => 3.12 - h * tan(11 * R) }, FS = 10.98, CANT = 19 * R, FC = cos(CANT), FN = sin(CANT), FZ = 1.38, FY = .27;
const stab = b => { const t = b ? 3.325 : 3.43; return { t, le: z => 12.72 + (z - 1.66) * SWEEP + max(0, z - t + .2) * .6, te: z => (z < 1.9 ? lerp(15.42, 15.67, (z - 1.66) / .24) : 15.67 - (z - 1.9) * BACK) - (b ? .06 : 0) }; };
const NOSE = { s0: 2.62, s1: 4.3, w: .3 }, WELL = { s0: 8.12, s1: 10.42, v0: .07, v1: .8 }, FAN = { s0: 5.3, s1: 6.8, s: 6.05, r: .6 }, AUX = { s0: 6.95, s1: 8.2 }, SWING = { s0: 12.05 };
const bayOf = b => ({ s0: b ? 7.2 : 6.98, s1: b ? 10.75 : 11.02, z0: .12, z1: .94, mid: .37 });
const bw0 = (Y, z) => Y.s0 + saw(z, Y.z0, Y.z1, 3, -.13), bw1 = (Y, z) => Y.s1 + saw(z, Y.z0, Y.z1, 3, .13), noseS0 = z => NOSE.s0 - .14 * (1 - clamp(z / NOSE.w)), noseS1 = z => NOSE.s1 + .14 * (1 - clamp(z / NOSE.w));
const tri = (x, a, b) => max(0, 1 - abs(2 * (x - a) / (b - a) - 1));
const sideShift = (s, v) => { const p = tri(v, WELL.v0, WELL.v1); if (s < 7.75 || s > 10.8) return 0; if (s <= WELL.s0) return -.17 * p * (s - 7.75) / .37; if (s <= WELL.s1) return lerp(-.17, .17, (s - WELL.s0) / (WELL.s1 - WELL.s0)) * p; return .17 * p * (10.8 - s) / .38; };

function pictures(detail, b, F) {
  const P = painter(detail, { px: PX, maps: MAPS, paint: PAINT, sweep: SWEEP }), { C, B, at, path, line, fill, tint, soft, patch, clip, zig, door, grain, rnd } = P, Y = bayOf(b), T = stab(b), E = PAINT.edge;
  // the light strips of coating that cover the joints, the look the F-35 is known for
  const tape = (p, w = .05, shut = false) => { C.save(); C.lineJoin = 'miter'; for (const [c, l, a] of [['#3a4045', w + .016, .5], [PAINT.tape, w, .85]]) { C.globalAlpha = a; C.strokeStyle = c; C.lineWidth = l; path(C, p, shut); C.stroke(); } C.restore(); };
  const along = (f, z0, z1, d = 0) => [[f(z0) + d, z0], [f(z1) + d, z1]], box = (a, b2, c, d) => [[a, c], [b2, c], [b2, d], [a, d]];
  const hex = (x, y, w, h) => [[x - w, y], [x - w * .5, y - h], [x + w * .5, y - h], [x + w, y], [x + w * .5, y + h], [x - w * .5, y + h]];
  for (const m of ['top', 'bot']) {
    const up = m === 'top'; at(m);
    grain(.3, 15.6, 0, 5.35, 800 * max(.4, detail));
    for (let i = 0; i < 26; i++) soft(1 + rnd() * 13.5, rnd() * 3.4, .3 + rnd() * .7, .15 + rnd() * .4, rnd() < .6 ? '#565d62' : '#737a7f', .1);
    if (up) { soft(13.2, .3, 1.2, .8, '#46484b', .5); soft(13.7, .4, .5, .7, '#3a3a3b', .5); } else { soft(13, .3, 1.3, .8, '#43464a', .5); soft(10.6, 1.2, 1.5, .25, '#4b5156', .35); }
    // the wing: strips along its edges, zigzags where panels meet
    const hinge = z => TE(z) - back(z);
    fill([...along(LE, ROOT, 5, -.03), ...along(LE, ROOT, 5, .13).reverse()], E); fill([[LE(5) - .03, 5], [TIP(HALF) - .03, HALF + .03], [TE(HALF) + .03, HALF + .03], [TE(HALF) + .03, HALF - .11], [TIP(HALF) + .1, HALF - .11], [LE(5) + .13, 4.93]], E); fill([...along(TE, ROOT, HALF, .03), ...along(TE, ROOT, HALF, -.09).reverse()], E); line(along(LE, ROOT, 4.95, .13), .008, .4); line(along(TE, ROOT, HALF - .1, -.09), .008, .4);
    line(along(LE, 1.95, 4.98, .44), .014, .8); for (const z of [1.95, 4.98]) line([[LE(z), z], [LE(z) + .44, z]], .012, .8); line(along(hinge, 1.95, 4.18), .014, .85); for (const z of [1.95, 4.18]) line([[hinge(z), z], [TE(z), z]], .014, .85);
    tape(along(z => LE(z) + .56, 1.85, 5)); tape(along(z => hinge(z) - .1, 1.85, 4.35)); tape([[LE(2.62) + .56, 2.62], [hinge(2.62) - .1, 2.62]]); tape([[LE(4.35) + .56, 4.35], [TE(4.35) - .09, 4.35]]); tape(zig([LE(3.5) + .56, 3.5], [hinge(3.5) - .1, 3.5], 5, .07), .04); tape(along(z => LE(z) + 1.75 - (z - 1.9) * .3, 1.85, 4.35), .04);
    if (!up) { tape(along(z => LE(z) + 2.75 - (z - 1.9) * .75, 1.85, 3.5), .04); for (const [x, z] of [[10.3, 2.75], [10.72, 3.95]]) { line(box(x - .55, x + .55, z - .05, z + .05), .009, .6, true); fill(box(x - .55, x + .55, z - .05, z + .05), '#5b6166', .5); } }
    door(9.35, 9.8, 2.8, 3.1); door(10.5, 10.85, 3.65, 3.9); if (up) door(9, 9.4, 2.05, 2.3);
    // tail
    { const all = [[T.le(1.66), 1.66], [T.le(T.t - .2), T.t - .2], [T.le(T.t), T.t], [T.te(T.t), T.t], [T.te(1.9), 1.9], [T.te(1.66), 1.66]]; clip(all.map(([a, q]) => [a, q]), () => { fill([...along(T.le, 1.6, T.t, -.05), ...along(T.le, 1.6, T.t, .13).reverse()], E); fill([[15.8, 1.9], [T.te(T.t) + .05, T.t], [T.te(T.t) - .1, T.t], [T.te(1.9) - .11, 1.9], [T.te(1.66) - .11, 1.6], [15.8, 1.6]], E); fill(box(13, 15.8, T.t - .1, T.t + .1), E); }); line(along(T.le, 1.66, T.t - .2, .13), .008, .4); line([[T.te(1.66) - .11, 1.66], [T.te(1.9) - .11, 1.9], [T.te(T.t) - .1, T.t - .1]], .008, .4); tape(zig([T.le(2.35) + .13, 2.35], [T.te(2.35) - .11, 2.35], 4, .06), .035); tape(along(z => T.le(z) + .75, 1.66, T.t - .15), .035); }
    // nose: the radar's cover with its zigzag, strips along the edge
    fill([...range(0, 5, 30).map(s => [s, ZC(s) + .05]), ...range(0, 5, 30).reverse().map(s => [s, max(0, ZC(s) - .07 * step(.1, .8, s))])], E); line(range(.6, 4.5, 20).map(s => [s, ZC(s) - .07]), .008, .35); soft(.5, 0, 1.3, .5, '#6f767b', .7); tape(zig([1.72, 0], [1.72, .58], 2, .15), .055);
    if (up) {
      const w = s => F.WH(s) + .07; fill([...range(F.s0, F.s1, 40).map(s => [s, w(s)]), [F.s1 + .15, w(F.s1) * .7], [F.s1 + .2, 0], [F.s0 - .13, 0]], E); line([[F.s0 - .13, 0], ...range(F.s0 + .02, F.s1, 40).map(s => [s, w(s)]), [F.s1 + .15, w(F.s1) * .7], [F.s1 + .2, 0]], .01, .6); line(range(F.s0 + .05, F.s1 - .02, 40).map(s => [s, F.WH(s) + .004]), .012, .8);
      door(1.95, 2.2, .3, .5); door(3.9, 4.35, .66, .9); tape(range(4.62, 6.8, 14).map(s => [s, .98]), .04);
      // over the intakes and along the body
      fill([[lipTop(1) - .04, .98], [lipTop(1.62) - .04, 1.64], [lipTop(1.62) + .13, 1.64], [lipTop(1) + .13, .98]], E); line([[lipTop(1) + .13, 1], [lipTop(1.62) + .13, 1.62]], .009, .5); fill(range(4.95, 7.6, 14).map(s => [s, ZE(s) + .05]).concat(range(4.95, 7.6, 14).reverse().map(s => [s, ZE(s) - .07])), E);
      const z0 = b ? .73 : .12; for (const [x, a] of [[5.75, b ? .8 : .1], [7.05, z0], [8.62, .1], [10.2, .1], [11.7, .1]]) tape(zig([x, a], [x, x < 11 ? 1.66 : 1.7], x > 7 && a < .2 ? 5 : 3, .12), .05); tape([[8.62, .52], [10.2, .56], [11.7, .52], [13.3, .4]], .045); tape([[5.95, 1.32], [7.05, 1.34], [8.62, 1.36], [10.95, 1.36]], .045);
      door(6.1, 6.55, 1.08, 1.26); door(7.4, 7.95, 1.42, 1.62); door(8.95, 9.5, .62, .95); door(8.95, 9.4, 1.44, 1.66); door(10.5, 11.2, .16, .42); door(10.5, 11, .75, 1.05); door(12, 12.6, .15, .4);
      if (b) {   // the big door over the lift fan, the two doors behind it
        const f = [[FAN.s0 - .06, 0], [FAN.s0 - .06, F.WH(5.3) + .02], [FAN.s1 + .05, F.WH(6.8) + .02], [FAN.s1 + .05, 0]]; tape(f, .06); line([[AUX.s0, 0], [AUX.s0, .57], [AUX.s1, .57], [AUX.s1, 0]], .016, .85); line([[AUX.s0, .006], [AUX.s1, .006]], .014, .8); tape([[AUX.s0 - .05, 0], [AUX.s0 - .05, .62], [AUX.s1 + .06, .62], [AUX.s1 + .06, 0]], .045); tape(zig([5.5, .3], [6.7, .3], 4, .06), .035);
      } else {   // the filler neck for refuelling in the air
        const f = [[6.35, 0], [6.46, .12], [6.95, .12], [7.06, 0]]; fill(f, '#6f767b'); line(f, .011, .75); tape([[6.2, 0], [6.36, .21], [7.05, .21], [7.2, 0]], .035);
      }
    } else {
      const n = range(0, NOSE.w, 8); line([...n.map(z => [noseS0(z), z]), ...n.slice().reverse().map(z => [noseS1(z), z])], .014, .85); tape([...n.map(z => [noseS0(z) - .06, z]), [NOSE.s0, NOSE.w + .05], [NOSE.s1, NOSE.w + .05], ...n.slice().reverse().map(z => [noseS1(z) + .06, z])], .04);
      const q = range(Y.z0, Y.z1, 24); line([...q.map(z => [bw0(Y, z), z]), ...q.slice().reverse().map(z => [bw1(Y, z), z])], .02, .9, true); line([[bw0(Y, Y.mid), Y.mid], [bw1(Y, Y.mid), Y.mid]], .013, .8); tape([[Y.s0 - .22, .05], [Y.s0 - .22, 1.02], [Y.s1 + .22, 1.02], [Y.s1 + .22, .05]], .045); tape(zig([Y.s0 + .3, .65], [Y.s1 - .3, .65], 9, .05), .03);
      fill([[LIP.li[0] - .04, .8], [LIP.lo[0] - .04, 1.34], [LIP.lo[0] + .14, 1.34], [LIP.li[0] + .13, .8]], E); { const V0 = v => { const w = WELL, sv = x => { const X = x + sideShift(x, v); return [X, side(X, v)[0]]; }; return [sv(w.s0), sv(w.s1)]; }, vs = range(.5, WELL.v1, 14); line(vs.map(v => V0(v)[0]), .018, .85); line(vs.map(v => V0(v)[1]), .018, .85); line(range(WELL.s0, WELL.s1, 20).map(x => [x, side(x, WELL.v1)[0]]), .018, .85); }
      tape(zig([11.55, .05], [11.55, 1.3], 4, .11), .05); door(11.75, 12.2, .66, .95); door(4.55, 5, .1, .4); door(5.45, 6.1, 1, 1.18); soft(12.9, .3, .9, .6, '#3d3f42', .4);
      if (b) { line([[FAN.s0, 0], [FAN.s0, .62], [FAN.s1, .62], [FAN.s1, 0]], .018, .9); tape([[FAN.s0 - .06, 0], [FAN.s0 - .06, .69], [FAN.s1 + .06, .69], [FAN.s1 + .06, 0]], .045); line([[FAN.s0, .006], [FAN.s1, .006]], .014, .8); line([[SWING.s0, 0], [SWING.s0, .6], [13.6, .45]], .018, .9); line([[SWING.s0, .006], [13.6, .006]], .014, .8); line(box(10.86, 11.24, 2.12, 2.42), .014, .9, true); tape(box(10.8, 11.3, 2.06, 2.48), .035, true); }
      else { line([[11.9, .02], [12.3, .16], [13.5, .16]], .012, .7); door(5.5, 6.3, .1, .5); }
    }
  }
  // the sides
  at('side'); { grain(.3, 14, -.6, 1, 220 * max(.4, detail)); fill([[LIP.uo[0] - .04, -.12], [LIP.lo[0] - .04, .93], [LIP.lo[0] + .13, .93], [LIP.uo[0] + .13, -.12]], E); line([[LIP.uo[0] + .13, -.1], [LIP.lo[0] + .13, .9]], .009, .5); fill([...range(0, 5, 24).map(s => [s, -YC(s) - .04]), ...range(0, 5, 24).reverse().map(s => [s, -YC(s) + .06])], E); tape(zig([1.72, .13], [1.72, .7], 2, .12), .055);
    const S = (x, v) => { const X = x + sideShift(x, v), [, h] = side(X, v); return [X, -h]; }, vs = range(WELL.v0, .5, 16); line(vs.map(v => S(WELL.s0, v)), .018, .85); line(vs.map(v => S(WELL.s1, v)), .018, .85); line(range(WELL.s0, WELL.s1, 20).map(x => S(x, WELL.v0)), .018, .85);
    tape(zig([6.6, -.05], [6.6, .9], 3, .1), .045); tape(zig([11.55, -.05], [11.55, .8], 3, .1), .045); door(5.7, 6.25, .25, .6); door(6.95, 7.5, .3, .65); door(10.85, 11.3, .2, .5); door(2.75, 3.15, .3, .52); door(3.5, 4, .15, .4); if (b) { line([[2.05, .05], [3.45, -.02], [3.45, .1], [2.05, .17]], .011, .75, true); } }
  // tail fins: s from the root's front corner, h up along the fin
  at('fin'); { grain(0, 3.2, 0, 2.1, 130); clip([[-.2, -.1], [FIN.le(2.2) - .02, 2.2], [FIN.te(2.2) + .1, 2.2], [3.4, -.1]], () => { fill([[-.1, -.1], [FIN.le(2.2) - .02, 2.2], [FIN.le(2.2) + .12, 2.2], [.07, -.1]], E); fill([[3.3, -.1], [FIN.te(2.2) + .05, 2.2], [FIN.te(2.2) - .1, 2.2], [3.04, -.1]], E); fill(box(0, 3.3, FIN.h - .11, 2.3), E); });
    const h0 = .2, h1 = 1.86; line([[.1, 0], [FIN.le(1.97) + .12, 1.97], [FIN.te(1.97) - .1, 1.97]], .008, .45); line([[FIN.te(h0) - .92, h0], [FIN.te(h1) - .5, h1], [FIN.te(h1), h1]], .014, .85); line([[FIN.te(h0) - .92, h0], [FIN.te(h0), h0]], .014, .85); tape(zig([.52, .62], [2.05, .62], 4, .07), .04); tape(zig([1.12, 1.4], [2.28, 1.4], 3, .06), .04); tape([[FIN.te(h0) - 1.02, .05], [FIN.te(h1) - .6, 1.94]], .04); door(.95, 1.4, .15, .42); }
  return P.done();
}
const back = z => lerp(1.12, .7, (z - 1.95) / 2.23);

// ================ the plane ================
const midY = (s, z) => (wing(s, z, true) + wing(s, z, false)) / 2, GROUND = -2.02, col = c => new THREE.Color(c).toArray();
function shape(y, b, F) {
  const { YT, WH, s0: K0, s1: K1 } = F, Y = bayOf(b);
  const arch = (s, z) => { const t = clamp(z / ZC(s)), a = 1 - t ** 1.9, c = (1 - t ** 2.2) ** 1.45; return YC(s) + (YA(s) - YC(s)) * lerp(a, c, step(4.4, 6.6, s)); };
  const top = (s, z) => { const a = arch(s, z), w = WH(s); if (s <= K0 || z >= w) return a; const f = arch(s, w), e = f + (YT(s) - f) * sqrt(max(0, 1 - (z / w) ** 2.15)), q = a + (YT(s) - YA(s)) * (1 - (z / w) ** 2) ** (b ? lerp(1.15, 2, step(6.6, 9, s)) : 1.8); return lerp(e, q, step(K1, K1 + (b ? .3 : 1.5), s)); };
  F.arch = arch; F.top = top;
  // ---- rows along the plane, shared by everything that touches, so that no crack opens
  const zoneA = [0, .025, .09, .22, .5, 1], zoneB = range(0, 1, 9).slice(1), zoneC = range(0, 1, 4).slice(1), A0 = zoneA.length - 1, B0 = A0 + zoneB.length, RW = B0 + zoneC.length;
  const chord = (i, z) => { const l = TIP(z), t = TE(z), h = t - back(z); return r4(i <= A0 ? l + .44 * zoneA[i] : i <= B0 ? lerp(l + .44, h, zoneB[i - A0 - 1]) : lerp(h, t, zoneC[i - B0 - 1])); };
  let sf0 = 4.5; for (let i = 0; i < 20; i++) sf0 = lipTop(ZC(sf0)); sf0 = r4(sf0); const front = t => { let s = 4.7; for (let i = 0; i < 24; i++) s = lipTop(lerp(ZC(s), ZE(max(4.9, s)), t)); return s; };
  const S = merge(range(0, .3, 5), range(.3, K0, 11), range(K0, 3.4, 10), range(3.4, K1, 13), range(K1, 7.5, 9), Array.from({ length: RW + 1 }, (_, i) => chord(i, ROOT)), range(TE(ROOT), END, 6), [sf0, NOSE.s0, NOSE.s1, 5.15, NB, Y.s0, Y.s1, 7.75, WELL.s0, WELL.s1, 10.8, 6.95, b ? 5.3 : NB, b ? 6.8 : NB, b ? 8.2 : NB, SWING.s0]).filter((s, i, a) => !i || s - a[i - 1] > .0005);
  const from = (a, c, l = S) => l.filter(s => s >= a - 1e-6 && s <= c + 1e-6), at = (l, v) => l.findIndex(s => abs(s - v) < 1e-3), dark = [.055, .057, .06], well = [.62, .63, .62];
  y.part('body');
  // ---- upper side: nose, what surrounds the canopy, spine
  { const rows = from(0, END), i0 = at(rows, K0), i1 = at(rows, K1), k = [0, .16, .32, .47, .61, .73, .84, .92, .97, 1], o = range(0, 1, 7).slice(1), J = k.length - 1, cut = s => { const h = YT(s) - arch(s, WH(s)); return h < .06 ? 0 : WH(s) * (1 - (.05 / h) ** 2) ** (1 / 2.15); };
    const n = grid(rows, [...k, ...o.map(v => 1 + v)], (s, q) => { const z = q <= 1 ? q * WH(s) : lerp(WH(s), ZC(s), q - 1); return aft([s, top(s, z), z]); }), hole = (i, j) => b && ((i >= at(rows, 5.3) && i < at(rows, 6.8) && j < J) || (i >= at(rows, 6.95) && i < at(rows, 8.2) && j < 6));
    y.net('body', 'skin', n, [0, 1, 0], { map: 'top', pick: (i, j) => (j >= J || i < i0 || i >= i1) && !hole(i, j) });
    // the canopy: one piece of tinted glass, hinged in front, with the bow that holds it inside
    y.part('canopy', [K0 + .06, arch(K0, 0) + .02, 0], [0, 0, 1]); const rc = rows.slice(i0, i1 + 1), L = i1 - i0, frame = col('#5d6469'), bk = [.05, .05, .055], G = grid(rc, k, (s, q, i) => { const x = i === L ? K1 - .05 : s, z = q * cut(x); return [x, top(x, z), z]; });
    y.net('canopy', 'canopy', G, p => [0, p[1] - .3, p[2]], {}); y.net('canopy', 'paint', grid(rc, [0, .5, 1], (s, e, i) => { const x = i === L ? K1 - .05 : s, z = lerp(cut(x), WH(x), e); return [x, top(x, z) + (e === 1 ? .004 : 0), z + (e === 1 ? .002 : 0)]; }), [0, .6, 1], { color: frame, thick: .022, backColor: bk });
    y.net('canopy', 'paint', [G[L], k.map(q => { const z = q * WH(K1); return [K1 - .004, top(K1, z) + .002, z]; })], [0, 1, 0], { color: frame, thick: .022, backColor: bk });
    { const x = 3.02, w = q => cut(x) * q, ring = d => [...k, 1].map((q, i) => { const z = i === k.length ? WH(x) : w(q); return [x, top(x, z) - d, z - d * (q > .9 ? 1 : 0)]; }), a = ring(.006), c = ring(.05); y.net('canopy', 'paint', [a.map(p => [p[0] - .045, p[1] - .012, p[2]]), c.map(p => [p[0] - .045, p[1], p[2]])], [-1, 0, 0], { color: dark }); y.net('canopy', 'paint', [a.map(p => [p[0] + .045, p[1] + .004, p[2]]), c.map(p => [p[0] + .045, p[1], p[2]])], [1, 0, 0], { color: dark }); y.net('canopy', 'paint', [c.map(p => [p[0] - .045, p[1], p[2]]), c.map(p => [p[0] + .045, p[1], p[2]])], p => [0, .3 - p[1], -p[2]], { color: dark }); }
    if (b) {   // the lift fan's door is one piece, hinged at its rear edge; behind it two doors that open to the sides
      const f0 = at(rows, 5.3), f1 = at(rows, 6.8), a0 = at(rows, 6.95), a1 = at(rows, 8.2), o2 = { map: 'top', thick: .035, backColor: [.7, .71, .7] };
      y.part('fanDoor', [6.8, YT(6.8) - .03, 0], [0, 0, 1]); y.net('fanDoor', 'skin', n, [0, 1, 0], { ...o2, pick: (i, j) => i >= f0 && i < f1 && j < J }); for (const s of [5.65, 6.1, 6.5]) y.net('fanDoor', 'paint', [k.map(q => [s, top(s, q * WH(s) * .96) - .035, q * WH(s) * .96]), k.map(q => [s, top(s, q * WH(s) * .96) - .1, q * WH(s) * .92])], [-1, 0, 0], { color: [.6, .61, .6], thick: .02, backColor: [.6, .61, .6] });
      const h = 7.6, hz = k[6] * WH(h); y.part('auxDoor*', [h, top(h, hz), hz], [1.25, top(8.2, k[6] * WH(8.2)) - top(6.95, k[6] * WH(6.95)), .01]); y.net('auxDoor*', 'skin', n, [0, 1, 0], { ...o2, thick: .025, pick: (i, j) => i >= a0 && i < a1 && j < 6 });
      y.net('body', 'paint', n, [0, 1, 0], { pick: (i, j) => i >= a0 && i < a1 && j < 6, only: true, deep: [0, -.5, 0], backColor: [.4, .41, .41] }); for (const z of [.12, .3, .46]) y.rod('body', 'paint', [6.98, .82, z], [8.17, .66, z], .02, '#3a3e41', { n: 6 }); for (const s of [7.35, 7.8]) y.rod('body', 'paint', [s, .78, 0], [s, .74, .54], .022, '#3a3e41', { n: 6 });
      for (const s of [5.7, 6.4]) { const z = WH(s) - .03; y.rod('fanDoor', 'metal', [s, top(s, z * .9) - .06, z * .9], [s + .25, top(s, z * .9) - .11, z * .86], .018, '#9ea2a5', { n: 6 }); }
    } }
  // ---- over the intakes, along the wing, back to the engine
  const T = range(0, 1, 9), rowsD = from(sf0, END), shift = (q, t) => (front(t) - sf0) * max(0, 1 - (q - sf0) / (6.5 - sf0)), Ze = s => ZE(max(4.9, s));
  const deckY = (s, t) => lerp(YC(s), edgeY(s, true), t * t * (3 - 2 * t)), deck = (q, t) => { const s = q + shift(q, t); return aft([s, deckY(s, t), lerp(ZC(s), Ze(s), t)]); }; F.deckAt = (s, z) => deckY(s, clamp((z - ZC(s)) / (Ze(s) - ZC(s))));
  y.net('body', 'skin', grid(rowsD, T, deck), [0, 1, 0], { map: 'top' });
  // ---- under the nose, with the hole for the front wheel, and the lift fan's
  const FL = 5.6, zw = s => lerp(min(NOSE.w, .45 * ZC(s)), .62, step(4.6, 5.25, s)), vAt = (s, z) => { let a = .5, c = 1; for (let i = 0; i < 26; i++) { const m = (a + c) / 2; under(s, m)[0] > z ? (a = m) : (c = m); } return (a + c) / 2; }, nw = s => (s <= 2.1 || s >= 4.9 ? 0 : s <= NOSE.s0 ? -.14 * (s - 2.1) / (NOSE.s0 - 2.1) : s <= NOSE.s1 ? lerp(-.14, .14, (s - NOSE.s0) / (NOSE.s1 - NOSE.s0)) : .14 * (4.9 - s) / .6);
  F.belly = (s, z) => under(s, vAt(s, z))[1];
  { const rows = from(0, NB), cols = [...range(0, .5, 10).map(v => [0, v]), ...range(0, 1, 4).slice(1).map(v => [1, v]), ...range(0, 1, 4).slice(1).map(v => [2, v])], n = grid(rows, cols, (s, [c, v]) => { const x = c === 2 ? s + nw(s) * v : s, w = c === 0 ? v : c === 1 ? lerp(.5, vAt(x, zw(x)), v) : vAt(x, zw(x) * (1 - v)), [z, h] = under(x, w); return [x, h, c === 2 ? zw(x) * (1 - v) : z]; });
    const i0 = at(rows, NOSE.s0), i1 = at(rows, NOSE.s1), hole = (i, j) => j >= 14 && i >= i0 && i < i1, fan = (i, j) => b && j >= 14 && i >= at(rows, 5.3) && i < at(rows, 6.8), out = p => [0, p[1] - .1, p[2]], iF = rows.findIndex(s => s >= FL);
    y.net('body', 'skin', n.map(r => r.slice(0, 11)), out, { map: 'side', pick: i => i < iF }); y.net('body', 'skin', n.map(r => r.slice(10)), out, { map: 'bot', pick: (i, j) => !hole(i, j + 10) && !fan(i, j + 10) }); F.flank = rows[iF];
    y.net('body', 'paint', n, [0, -1, 0], { pick: hole, only: true, deep: [0, .4, 0], backColor: well }); for (const x of [2.95, 3.35, 3.75, 4.1]) y.rod('body', 'paint', [x, YB(x) + .365, 0], [x, YB(x) + .365, .29], .024, '#8b8e8b', { n: 6 }); for (const [z, r, c] of [[.12, .013, '#70757a'], [.2, .016, '#6f7468']]) y.rod('body', 'paint', [2.7, YB(2.7) + .34, z], [4.25, YB(4.25) + .34, z], r, c, { n: 6 });
    y.part('noseDoor*', [3.46, YB(3.46) + .02, NOSE.w], [1.68, YB(4.3) - YB(2.62), 0]); y.net('noseDoor*', 'skin', n, [0, -1, 0], { map: 'bot', pick: hole, thick: .02, backColor: well });
    if (b) { y.part('fanLow*', [6.05, YB(6.05) + .02, .62], [1.5, YB(6.8) - YB(5.3), 0]); y.net('fanLow*', 'skin', n, [0, -1, 0], { map: 'bot', pick: fan, thick: .028, backColor: [.7, .71, .7] }); } }
  // ---- belly with the two weapon bays
  { const rows = from(NB, END), cols = [0, .06, .12, .245, .37, .5125, .655, .7975, .94, 1], f = s => min(1, ZI(s) / .98), bw = (s, z) => { const p = saw(z, Y.z0, Y.z1, 3, .13); return z <= Y.z0 || z >= Y.z1 || s <= NB ? 0 : s <= Y.s0 ? -p * (s - NB) / (Y.s0 - NB) : s <= Y.s1 ? lerp(-p, p, (s - Y.s0) / (Y.s1 - Y.s0)) : s < 11.8 ? p * (11.8 - s) / (11.8 - Y.s1) : 0; };
    const Z1 = merge(cols, range(Y.z0, Y.z1, 12)), n = grid(rows, Z1, (s, z) => { if (z === 1) return aft([s, YB(s), ZI(s)]); const x = s + bw(s, z); return aft([x, YB(x), z * f(x)]); }), i0 = at(rows, Y.s0), i1 = at(rows, Y.s1), j0 = at(Z1, Y.z0), j1 = at(Z1, Y.z1), jm = at(Z1, Y.mid) > 0 ? at(Z1, Y.mid) : Z1.findIndex(z => z > Y.mid), hole = (i, j) => i >= i0 && i < i1 && j >= j0 && j < j1, q0 = at(rows, SWING.s0), jq = Z1.length - 1, sw = (i, j) => b && i >= q0 && j < jq;
    y.net('body', 'skin', n, [0, -1, 0], { map: 'bot', pick: (i, j) => !hole(i, j) && !sw(i, j) }); y.net('body', 'paint', n, [0, -1, 0], { pick: hole, only: true, deep: [0, .66, 0], backColor: [.74, .75, .73] });
    const zm = Z1[jm], sm = (Y.s0 + Y.s1) / 2, o = { map: 'bot', thick: .028, backColor: [.76, .77, .75] }; y.part('bayIn*', [sm, YB(sm) + .012, Y.z0 + .004], [1, 0, 0]); y.part('bayOut*', [sm, YB(sm) + .012, Y.z1 - .004], [1, 0, 0]); F.zm = zm;
    y.net('bayIn*', 'skin', n, [0, -1, 0], { ...o, pick: (i, j) => hole(i, j) && j < jm }); y.net('bayOut*', 'skin', n, [0, -1, 0], { ...o, pick: (i, j) => hole(i, j) && j >= jm });
    for (const s of range(Y.s0 + .3, Y.s1 - .3, 5)) { y.box('body', 'paint', [s, -.385, .53], [.05, .05, .8], '#b4b7b2'); y.box('body', 'paint', [s, -.68, .925], [.045, .6, .03], '#b4b7b2'); y.box('body', 'paint', [s, -.68, .135], [.045, .6, .03], '#b4b7b2'); } y.rod('body', 'metal', [Y.s0 + .1, -.4, .3], [Y.s1 - .1, -.4, .3], .014, '#8d9194', { n: 8 }); y.rod('body', 'paint', [Y.s0 + .1, -.395, .86], [Y.s1 - .1, -.395, .86], .02, '#7a7d72', { n: 8 });
    if (b) { F.edge = s => aft([s, YB(s), ZI(s) + .12 * step(12.6, END, s)]); const a = n[q0][jq], e = n[rows.length - 1][jq]; y.part('swingDoor*', a, [e[0] - a[0], e[1] - a[1], e[2] - a[2]]); y.net('swingDoor*', 'skin', n, [0, -1, 0], { map: 'bot', pick: sw, thick: .026, backColor: [.55, .55, .54] }); } }
  // ---- the engine's side with the main wheel's well
  const sideRow = (q, v) => { const x = q + shift(q, 1) + (lipSide(v) - lipSide(0)) * max(0, 1 - (q - sf0) / (6.5 - sf0)), s = x + sideShift(q, v), [z, h] = side(s, v); return aft([s, h, z]); };
  { const V0 = [0, .07, .15, .24, .32, .4, .43, .46, .5], V1 = [.5, .54, .57, .6, .7, .8, .9, 1], out = p => [0, p[1] + .35, p[2] - 1.1], all = [...V0, ...V1.slice(1)], n = grid(rowsD, all, sideRow), w0 = at(rowsD, WELL.s0), w1 = at(rowsD, WELL.s1), v = q => all.findIndex(x => abs(x - q) < 1e-6), J = V0.length - 1, hole = (i, j) => i >= w0 && i < w1 && j >= v(WELL.v0) && j < v(WELL.v1);
    const two = (name, pick, o) => { y.net(name, 'skin', n.map(r => r.slice(0, J + 1)), out, { ...o, map: 'side', pick, more: (i, j) => j === J && pick(i, j) }); y.net(name, 'skin', n.map(r => r.slice(J)), out, { ...o, map: 'bot', pick: (i, j) => pick(i, j + J), more: (i, j) => j < 0 && pick(i, j + J) }); };
    two('body', (i, j) => !hole(i, j), {}); y.net('body', 'paint', n, out, { pick: hole, only: true, deep: [0, .24, -.37], backColor: [.72, .73, .71] }); const P = sideRow, o = { thick: .022, backColor: [.76, .77, .75] };
    { const a = P(8.5, .07), c = P(10.1, .07); y.part('gearDoor*', a, [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); two('gearDoor*', hole, o); }
    for (const q of [8.55, 9.1, 9.6, 10.1]) { const u = [.09, .3, .46, .58, .74].map(w => { const r = P(q, w); return [r[0], r[1] + .215, r[2] - .33]; }); for (let i = 0; i < 4; i++) y.rod('body', 'paint', u[i], u[i + 1], .03, '#8b8e8b', { n: 6 }); }
    for (const [w, c, r] of [[.2, '#6f7468', .016], [.28, '#a8823a', .012], [.66, '#70757a', .02]]) { const u = [8.3, 9.1, 9.7, 10.25].map(q => { const z = P(q, w); return [z[0], z[1] + .2, z[2] - .315]; }); for (let i = 0; i < 3; i++) y.rod('body', 'paint', u[i], u[i + 1], r, c, { n: 6 }); }
    const DA = 1.18; F.door = DA; for (const q of [8.75, 9.85]) { const h = P(q, .07), d = P(q, .43), dy = d[1] - h[1], dz = d[2] - h[2] - .03, c = cos(DA), m = sin(DA), e = [d[0], h[1] + dz * m + dy * c, h[2] + dz * c - dy * m], t = P(q, .3), g = [t[0], t[1] + .1, t[2] - .3]; y.part('doorStay*', g); y.rod('doorStay*', 'metal', g, e, .02, '#c6cacc', { n: 8 }); y.rod('doorStay*', 'paint', g, g.map((x, i) => lerp(x, e[i], .45)), .032, '#c9ccc9', { n: 10 }); } }
  // the ring round the engine
  y.net('body', 'paint', [range(0, 1, 24).map(t => [END, ER * cos(t * PI), ER * sin(t * PI)]), range(0, 1, 24).map(t => [END + .01, (ER - .05) * cos(t * PI), (ER - .05) * sin(t * PI)]), range(0, 1, 24).map(t => [END - .3, (ER - .06) * cos(t * PI), (ER - .06) * sin(t * PI)])], p => [.3, -p[1], -p[2]], { color: [.2, .205, .21] });
  // ---- the beams beside the engine that hold the tail
  { const zi = curve([[11.4, 1.1], [12.5, 1.02], [13.6, 1.08], [14.42, 1.36]]), zo = curve([[11.4, 1.5], [12.4, 1.62], [13.4, 1.635], [14.42, 1.6]]), yt = curve([[11.4, .3], [12.2, .335], [13.3, .29], [14, .19], [14.42, .06]]), yb = curve([[11.4, -.5], [12.4, -.46], [13.3, -.34], [14, -.17], [14.42, -.04]]), rows = [11.4, 11.9, 12.4, 12.8, 13.2, 13.6, 14, 14.25, 14.42];
    const ring = (s, a) => { const c = cos(a), d = sin(a), e = .62, zm = (zi(s) + zo(s)) / 2, ym = (yt(s) + yb(s)) / 2; return [s, ym + sgn(d) * abs(d) ** e * (yt(s) - yb(s)) / 2, zm + sgn(c) * abs(c) ** e * (zo(s) - zi(s)) / 2]; }, half = u => range(0, 1, 14).map(t => (u ? t : t + 1) * PI);
    for (const u of [true, false]) y.net('body', 'skin', grid(rows, half(u), ring), [0, u ? 1 : -1, 0], { map: u ? 'top' : 'bot' }); y.net('body', 'paint', [half(true).map(a => ring(14.42, a)), half(false).reverse().map(a => ring(14.42, a))], [1, 0, 0], { color: [.36, .38, .4] }); }
  // ---- intakes: no gap to the nose, only the bump; sharp lips, a duct that bends out of sight
  { const li = LIP.li[0], flank = v => { const s = lerp(sf0, li, v), [z, h] = under(s, v * .5); return [s, h, z]; }, nF = 10, loop = [...T.map(t => deck(sf0, t)), ...[.07, .15, .24, .32, .4, .43, .46, .5, .54, .57, .6, .7, .8, .9, 1].map(v => sideRow(sf0, v)), ...range(1, 0, nF).slice(1).map(flank)], jF = loop.length - 1 - nF; loop[loop.length - 1] = loop[0];
    const mid = [5, -.42, 1.2], inner = loop.map((p, j) => { if (j >= jF || !j) return p; const d = [mid[1] - p[1], mid[2] - p[2]], l = hypot(...d); return [p[0] + .02, p[1] + d[0] / l * .03, p[2] + d[1] / l * .03]; });
    y.net('body', 'paint', [loop, inner], [-1, 0, 0], { color: col(PAINT.edge), pick: (i, j) => j < jF }); const FS2 = F.flank, u = [0, .07, .14, .22, .3, .39, .5, .6, .7, .8, .9, 1], shade = p => { const k = clamp((p[0] - 4.8) / 2.4); return [.42, .44, .455].map(c => c * (1 - k) ** 1.6 + .012); };
    // before the row FL the nose's own side is the duct's inner wall
    y.net('body', 'paint', grid(u, inner, (w, p, _, j) => { const isF = j >= jF || !j, v = isF ? (j ? 1 - (j - jF) / nF : 0) * .5 : 0, s0 = isF ? FS2 : p[0], s = lerp(s0, 9.6, w), e = step(7.2, 9.4, s), h = isF ? under(FS2, v) : [p[2], p[1]], a = atan2(h[1] + .42, h[0] - 1.2), up = step(5.5, 6.75, s); return [s, lerp(lerp(h[1], max(h[1], -.32), up), .02 + .5 * sin(a), e), lerp(min(h[0], lerp(2, 1.5, up)), .5 + .48 * cos(a), e)]; }), p => [0, lerp(-.42, .02, step(7.2, 9.4, p[0])) - p[1], lerp(1.2, .5, step(7.2, 9.4, p[0])) - p[2]], { color: shade });
    y.lathe('body', 'paint', [9.55, .02, .5], [-1, 0, 0], [[-.02, .56], [0, .16], [.1, .1], [.2, 0]], '#0b0b0c'); }
  // ---- wings
  { const Z = [ROOT, 1.95, 2.3, 2.9, 3.5, 3.9, 4.18, 4.6, 4.98, 5.15, HALF], I = Array.from({ length: RW + 1 }, (_, i) => i), up = grid(I, Z, (i, z) => { const s = chord(i, z); return [s, wing(s, z, true), z]; }), dn = grid(I, Z, (i, z) => { const s = chord(i, z); return [s, wing(s, z, false), z]; });
    const z = v => Z.indexOf(v), slat = (i, j) => i < A0 && j >= z(1.95) && j < z(4.98), flap = (i, j) => i >= B0 && j >= z(1.95) && j < z(4.18), wallColor = p => (p[2] > 5.3 ? [.3, .32, .34] : [.12, .125, .13]);
    y.leaf('body', up, dn, [0, 1, 0], { pick: (i, j) => !slat(i, j) && !flap(i, j), wallColor });
    const hinge = (name, f, a, c) => { const p = [f(a), midY(f(a), a), a], q = [f(c), midY(f(c), c), c]; y.part(name, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); const r = (s, w) => (wing(s, w, true) - wing(s, w, false)) / 2 - .003; y.rod(name, 'paint', [p[0], p[1], a + .004], [q[0], q[1], c - .004], r(p[0], a), '#4b5156', { r2: r(q[0], c), n: 20 }); };
    hinge('slat*', v => LE(v) + .44, 1.95, 4.98); hinge('flap*', v => TE(v) - back(v), 1.95, 4.18); y.leaf('slat*', up, dn, [0, 1, 0], { pick: slat, wallColor }); y.leaf('flap*', up, dn, [0, 1, 0], { pick: flap, wallColor });
    // the covers over what moves the flaps
    for (const [s, w] of [[10.3, 2.75], [10.72, 3.95]]) y.net('body', 'skin', grid(range(-.55, .55, 10), range(0, 1, 6), (d, t) => { const a = t * PI, k = max(0, 1 - (d / .55) ** 2) ** .7; return [s + d, wing(s + d, w, false) + .01 - sin(a) * .062 * k, w - cos(a) * .055 * k]; }), [0, -1, 0], { map: 'bot' }); }
  // ---- leaning fins with their rudders
  { const H = [-.25, .2, .7, 1.2, 1.6, 1.86, 1.96, FIN.h], cs = [0, .02, .08, .2, .4, .62], rs = [0, .35, .7, 1], le = h => FIN.le(max(h, -.1)) + max(0, h - 1.86) * .7, te = h => FIN.te(max(h, -.1)), hs = h => te(h) - lerp(.92, .5, clamp((h - .2) / 1.66)), rows = [...cs.map(c => h => lerp(le(h), hs(h), c / .62)), ...rs.slice(1).map(c => h => lerp(hs(h), te(h), c))];
    const thick = (h, x) => foil((x - le(h)) / (te(h) - le(h))) * (te(h) - le(h)) * .023, pt = (h, x, n) => [FS + x, FY + h * FC - n * FN, FZ + h * FN + n * FC], a = grid(rows, H, (f, h) => pt(h, f(h), thick(h, f(h)))), c = grid(rows, H, (f, h) => pt(h, f(h), -thick(h, f(h)))), uv = p => [p[0] - FS, max(-.08, (p[1] - FY) * FC + (p[2] - FZ) * FN)], rud = (i, j) => i >= 5 && j >= 1 && j < 5, o = { map: 'fin', uv, wallColor: p => (p[1] > 1.9 ? [.3, .32, .34] : [.12, .125, .13]) }; F.fin = (x, h, n = 0) => pt(h, x, n + thick(h, x)); F.finTe = te;
    y.leaf('body', a, c, [0, -FN, FC], { ...o, pick: (i, j) => !rud(i, j) }); const p = pt(.2, hs(.2), 0), q = pt(1.86, hs(1.86), 0); y.part('rudder*', p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); y.leaf('rudder*', a, c, [0, -FN, FC], { ...o, pick: rud }); y.rod('rudder*', 'paint', pt(.205, hs(.205), 0), pt(1.855, hs(1.855), 0), thick(.2, hs(.2)) - .003, '#4b5156', { r2: thick(1.86, hs(1.86)) - .003, n: 20 }); }
  // ---- tailplanes, each turning in one piece
  { const Q = stab(b), Z = [1.66, 1.78, 1.9, 2.4, 2.9, Q.t - .2, Q.t], cs = [0, .02, .07, .18, .36, .55, .75, .92, 1], th = (z, c) => foil(c) * (Q.te(z) - Q.le(z)) * .019, n = up => grid(cs, Z, (c, z) => [lerp(Q.le(z), Q.te(z), c), .01 + (up ? 1 : -1) * th(z, c), z]);
    y.part('tail*', [13.95, .01, 1.66], [0, 0, 1]); y.leaf('tail*', n(true), n(false), [0, 1, 0], { wallColor: p => (p[2] > 3.3 ? [.3, .32, .34] : [.17, .18, .19]) }); y.rod('tail*', 'metal', [13.95, .01, 1.5], [13.95, .01, 1.7], .04, '#8d9194', { n: 16 }); }
}
const sgn = v => (v < 0 ? -1 : 1);

// ================ engine ================
// a tube of rings [s, r]: `inside` turns its skin to the middle; tilt: ring by ring how far it leans (s changes with y)
const tube = (y, name, mat, rings, color, o = {}) => y.net(name, mat, grid(rings, range(0, 1, o.n || 32), ([s, r, k = 0, w = 1], t) => { const a = t * TAU; return [s + k * r * cos(a), r * cos(a), r * w * sin(a)]; }), p => (o.inside ? [0, -p[1], -p[2]] : [0, p[1], p[2]]), { color, one: true, ...o.net });
// 15 flaps with their sawtooth ends; they open by a morph, so that they stay one piece
function nozzle(y, name, s0, s1, r0, r1) {
  const N = 15, A = []; for (let i = 0; i < N; i++) for (const f of [.02, .26, .5, .74, .98]) A.push([(i + f) / N * TAU, f, i]); A.push([TAU + .02 / N * TAU, .02, 0]);
  const U = [0, .06, .2, .45, .72, 1], end = f => s1 - .075 + .15 * (1 - abs(2 * f - 1)), tone = i => .92 + .16 * ((i * 7) % 5) / 5, at = (s, r, a) => [s, r * cos(a), r * sin(a)], gap = j => A[j][1] > .9;
  y.net(name, 'paint', grid(U, A, (u, [a, f]) => at(lerp(s0, end(f), u), lerp(r0, r1, u ** 1.25) - (f < .1 || f > .9 ? .006 : 0), a)), p => [0, p[1], p[2]], { one: true, color: p => { const u = clamp((p[0] - s0) / (s1 - s0)), i = floor(((atan2(p[2], p[1]) + TAU) % TAU) / TAU * N), k = tone(i) * lerp(.235, .13, u ** 2); return [k, k * .97, k * .93]; }, pick: (i, j) => !gap(j) });
  y.net(name, 'paint', grid(U, A, (u, [a, f]) => at(lerp(s0, end(f), u), lerp(r0, r1, u ** 1.25) - .014, a)), p => [0, p[1], p[2]], { one: true, color: [.07, .065, .06], pick: (i, j) => gap(j) });
  y.net(name, 'paint', [A.map(([a, f]) => at(end(f), r1, a)), A.map(([a, f]) => at(end(f) - .004, r1 - .022, a))], [1, 0, 0], { one: true, color: [.13, .12, .11] });
  y.net(name, 'paint', grid([0, .3, .62, 1], A, (u, [a, f]) => at(lerp(end(f) - .004, s0 + .12, u), lerp(r1 - .022, r1 * .8, u) - (u && (f < .1 || f > .9) ? .008 : 0), a)), p => [0, -p[1], -p[2]], { one: true, color: p => { const k = clamp((s1 - p[0]) / (s1 - s0)); return [.085 - .05 * k, .07 - .045 * k, .06 - .04 * k]; } });
  y.net(name, 'paint', grid([0, 1], A, (u, [a]) => at(lerp(s0 + .12, s0 - .12, u), lerp(r1 * .8, r0 - .07, u), a)), p => [0, -p[1], -p[2]], { one: true, color: [.07, .062, .057] });
}
const HOT = p => { const k = clamp((p[0] - 11.8) / 1.6); return [.02 + .1 * k, .018 + .085 * k, .017 + .075 * k]; };
const DUCT = { a: 23.75 * R, c1: 12.42, c2: 13.02, c3: 13.56, r: .5, s0: 13.84, s1: 14.68 };
function engine(y, b) {
  const D = DUCT, burner = (n, s, r) => { y.lathe(n, 'metal', [s, 0, 0], [1, 0, 0], [[0, r], [0, .24], [.14, .19], [.36, .06], [.4, 0]], '#1d1b1a', { n: 28, one: true }); embers(y, n, [s + .03, 0, 0], .2, r * .96, { one: true }); for (const q of [.26, .39]) y.put(n, 'glow', new THREE.TorusGeometry(q, .017, 6, 32), '#ffc98a', { turn: [0, PI / 2, 0], at: [s + .2, 0, 0], one: true }); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; y.rod(n, 'glow', [s + .2, cos(t) * .15, sin(t) * .15], [s + .2, cos(t) * r * .97, sin(t) * r * .97], .009, '#ff9a4a', { n: 5, one: true }); } };
  if (!b) {
    y.part('petals', [13.5, 0, 0]); nozzle(y, 'petals', 13.5, 14.9, .612, .53); tube(y, 'body', 'metal', [[12, .5], [12.6, .53], [13.5, .55]], HOT, { inside: true }); burner('body', 12, .5); y.net('body', 'paint', [range(0, 1, 32).map(t => [13.4, .63 * cos(t * TAU), .63 * sin(t * TAU)]), range(0, 1, 32).map(t => [13.4, .5 * cos(t * TAU), .5 * sin(t * TAU)])], [1, 0, 0], { one: true, color: [.05, .05, .052] });
    y.part('flame', [13.6, 0, 0]);
  } else {
    // three pieces of duct whose joints lean against each other: turning them against each other bends the whole by up to 95 degrees
    const k = tan(D.a), n1 = [cos(D.a), -sin(D.a), 0], n2 = [cos(D.a), sin(D.a), 0], steel = [.36, .345, .325], ringed = (n, c, kk, w) => tube(y, n, 'metal', [[c - w, D.r, kk], [c - w, D.r + .03, kk], [c + w, D.r + .03, kk], [c + w, D.r, kk]], [.25, .245, .235]);
    y.part('duct1', [D.c1, 0, 0], [1, 0, 0]); tube(y, 'duct1', 'metal', [[12.04, D.r], [12.55, D.r], [D.c2 - .012, D.r, k]], steel); tube(y, 'duct1', 'metal', [[12.04, D.r - .02], [D.c2, D.r - .02, k]], HOT, { inside: true }); ringed('duct1', D.c1, 0, .03); ringed('duct1', D.c2 - .045, k, .028); burner('duct1', 12.14, .47);
    y.part('duct2', [D.c2, 0, 0], n1, 'duct1'); tube(y, 'duct2', 'metal', [[D.c2 - .012, D.r, k], [D.c3 - .012, D.r, -k]], steel); tube(y, 'duct2', 'metal', [[D.c2 - .02, D.r - .02, k], [D.c3, D.r - .02, -k]], HOT, { inside: true }); ringed('duct2', D.c2 + .045, k, .028); ringed('duct2', D.c3 - .045, -k, .028);
    y.part('duct3', [D.c3, 0, 0], n2, 'duct2'); tube(y, 'duct3', 'metal', [[D.c3 - .012, D.r, -k], [D.s0 + .06, D.r + .03]], steel); tube(y, 'duct3', 'metal', [[D.c3 - .02, D.r - .02, -k], [D.s0 + .06, D.r - .02]], HOT, { inside: true }); ringed('duct3', D.c3 + .045, -k, .028);
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, c = cos(a), d = sin(a); y.rod('duct3', 'metal', [D.s0 - .03, (D.r + .02) * c, (D.r + .02) * d], [D.s0 + .16, (D.r + .05) * c, (D.r + .05) * d], .022, '#8d9194', { n: 8, one: true }); }
    y.part('petals', [D.s0, 0, 0], [1, 0, 0], 'duct3'); nozzle(y, 'petals', D.s0, D.s1, .545, .475); y.part('flame', [D.s0 + .1, 0, 0], [1, 0, 0], 'duct3');
  }
  // its light on the walls inside; the flame, and slices of it for the look from behind
  const light = (n, rings, a, e) => tube(y, n, 'warm', rings, p => [clamp((p[0] - a) / (e - a)), 0, 0], { inside: true });
  if (!b) light('body', [[12.05, .47], [12.8, .5], [13.38, .5], [13.62, .41], [14.2, .45], [14.82, .49]], 12.05, 14.95); else { light('duct1', [[12.2, .455], [DUCT.c2, .455, tan(DUCT.a)]], 12.1, 14.75); light('duct2', [[DUCT.c2, .455, tan(DUCT.a)], [DUCT.c3, .455, -tan(DUCT.a)]], 12.1, 14.75); light('duct3', [[DUCT.c3, .455, -tan(DUCT.a)], [DUCT.s0 - .02, .44]], 12.1, 14.75); light('petals', [[DUCT.s0 + .02, .4], [DUCT.s0 + .15, .365], [DUCT.s1 - .06, .435]], 12.1, 14.75); }
  slices(y, 'flame', b ? 13.75 : 12.5, b ? 17.4 : 17.6, b ? e => [lerp(.4, .3, e), lerp(.4, .3, e)] : e => { const q = e < .3 ? .46 : lerp(.46, .3, (e - .3) / .7); return [q, q]; }, 0, 0, { one: true });
  const s0 = b ? D.s1 - .15 : 14.72, r = b ? .45 : .5; for (const [w, l, c] of [[r, 6, .3], [r * .62, 3.8, .62]]) { const n = grid(range(0, 1, 14), range(0, 1, 24), (u, v) => { const g = v * TAU, p = sqrt(max(0, 1 - u ** 1.6)) * (1 - .25 * u); return [s0 + u * l, sin(g) * w * p, cos(g) * w * p]; }); y.net('flame', 'flame', n, p => [0, p[1], p[2]], { map: 'noz', uv: () => [0, 0], color: p => [(p[0] - s0) / l, c, 0], one: true }); }
}

// ================ the F-35B's lift system ================
function lift(y, F) {
  const { s: S0, r: R0 } = FAN, { top, WH } = F, grey = [.5, .51, .51], dk = [.2, .205, .21], out = (a, w, h) => { const c = cos(a), d = sin(a), m = min(w / max(1e-6, abs(c)), h / max(1e-6, abs(d))); return [c * m, d * m]; }, A = merge(range(0, PI, 28), [atan2(.62, .75), PI - atan2(.62, .75)]), yp = .56;
  // above: walls round the opening, a plate with the round mouth of the fan, its shaft down to the vanes
  for (const [s, n] of [[5.3, 1], [6.8, -1]]) y.net('body', 'paint', grid([0, .04, 1], range(0, 1, 8), (v, q) => { const z = q * WH(s); return [s, lerp(top(s, z) - .03, yp, v), z]; }), [n, 0, 0], { color: grey });
  y.net('body', 'paint', grid(range(5.3, 6.8, 6), [0, .3, 1], (s, v) => [s, lerp(top(s, WH(s)) - .002, yp, v), WH(s) - .004 * v]), [0, 0, -1], { color: p => (p[1] > yp + .03 ? [.24, .25, .25] : grey) });
  y.net('body', 'paint', [A.map(a => { const [c, d] = out(a, .75, 1); const s = S0 + c; return [s, yp, min(d, WH(s))]; }).map((p, i) => { const a = A[i], w = WH(S0), [c, d] = out(a, .75, w); return [S0 + c, yp, min(d, WH(S0 + c))]; }), A.map(a => [S0 + cos(a) * (R0 + .03), yp, sin(a) * (R0 + .03)])], [0, 1, 0], { color: grey });
  y.net('body', 'metal', grid([[yp, .03], [yp - .03, .012], [yp - .09, 0], [.1, 0], [-.52, 0]], A, ([h, d], a) => [S0 + cos(a) * (R0 + d), h, sin(a) * (R0 + d)]), p => [S0 - p[0], 0, -p[2]], { color: p => { const k = clamp((yp - p[1]) / 1.1); return [.42 - .3 * k, .425 - .3 * k, .43 - .3 * k]; } });
  // below: the round duct turns into a box with seven vanes that steer the air
  { const w = .7, h = .585, y1 = -.52, y2 = -.7; y.net('body', 'metal', [A.map(a => [S0 + cos(a) * R0, y1, sin(a) * R0]), A.map(a => { const [c, d] = out(a, w, h); return [S0 + c, y2, d]; })], p => [S0 - p[0], -.2, -p[2]], { color: dk }); y.net('body', 'metal', [A.map(a => { const [c, d] = out(a, w, h); return [S0 + c, y2, d]; }), A.map(a => { const [c, d] = out(a, w, h); return [S0 + c, -.962, d]; })], p => [S0 - p[0], 0, -p[2]], { color: dk });
    y.net('body', 'paint', [A.map(a => { const [c, d] = out(a, w, h); return [S0 + c, -.962, d]; }), A.map(a => { const [c, d] = out(a, .75, .62); return [S0 + c, F.belly(S0 + c, d) + .004, d]; })], [0, -1, 0], { color: [.42, .43, .43] });
    for (let i = 0; i < 7; i++) { const s = S0 + (i - 3) * .19, n = 'vane_' + (i + 1); y.part(n, [s, -.85, 0], [0, 0, 1]); y.net(n, 'metal', grid([0, .15, .5, 1], [0, 1], (u, q) => [s - .02 * sin(u * PI) - .008, -.77 - u * .18, q * .575]), [-1, 0, 0], { color: [.42, .425, .43], thick: .02, backColor: [.4, .405, .41] }); y.rod(n, 'metal', [s, -.85, 0], [s, -.85, .586], .014, '#8d9194', { n: 8 }); } }
  // two rows of blades that turn against each other, struts under them, the shaft from the engine
  for (const [n, h, N, dir] of [['fan1', .4, 18, 1], ['fan2', .16, 22, -1]]) { y.part(n, [S0, h, 0], [0, 1, 0]); for (let i = 0; i < N; i++) { const a = i / N * TAU; y.net(n, 'metal', grid([0, .5, 1], [0, .33, .66, 1], (c, q) => { const r = lerp(.17, R0 - .008, q), tw = lerp(58, 30, q) * R, l = lerp(.13, .19, q), x = (c - .5) * l * cos(tw) * dir, v = -(c - .5) * l * sin(tw) + .012 * sin(c * PI), t = a + x / r; return [S0 + cos(t) * r, h + v, sin(t) * r]; }), [0, 1, 0], { color: [.5, .51, .53], thick: .008, back: 'metal', backColor: [.36, .37, .38], one: true }); } y.lathe(n, 'metal', [S0, h - .1, 0], [0, 1, 0], [[0, .175], [.2, .17], ...(dir > 0 ? [[.27, .14], [.33, .08], [.35, 0]] : [])], '#74787b', { n: 28, one: true }); }
  y.lathe('body', 'metal', [S0, -.42, 0], [0, 1, 0], [[0, 0], [.02, .1], [.16, .17], [.5, .17]], '#5b5f62', { n: 24, one: true }); for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU, c = cos(a), d = sin(a); y.box('body', 'metal', [S0 + c * .385, -.18, d * .385], [.44, .2, .018], '#5b5f62', { one: true, turn: [0, -a, 0], b: .006 }); }
  // the two small nozzles under the wings that hold it level
  { const s = 11.05, z = 2.27, h = q => wing(q, z, false); y.lathe('body', 'metal', [s, h(s) - .002, z], [0, -1, 0], [[0, .001], [.001, .1], [.006, .13], [.004, .14], [-.01, .14]], '#2a2c2e', { n: 24 }); y.lathe('body', 'metal', [s, h(s) - .006, z], [0, -1, 0], [[0, 0], [0, .095]], '#0c0c0d', { n: 24 }); for (const d of [-.05, 0, .05]) y.box('body', 'metal', [s + d, h(s) - .009, z], [.008, .008, .16], '#6e7275', { b: .002 }); y.part('rollDoor*', [s, h(s) - .008, z + .15], [1, 0, 0]); y.net('rollDoor*', 'skin', grid([10.87, 11.05, 11.23], [2.12, 2.27, 2.42], (a, q) => [a, wing(a, q, false) - .018, q]), [0, -1, 0], { map: 'bot', thick: .01, backColor: [.6, .61, .6] }); }
  // the hollow the rear nozzle swings through
  { const rows = [12.05, 12.4, 12.8, 13.2, 13.6], B = range(0, 1, 16), line = s => { const p = F.edge(s); return B.map(t => { if (t < .15) { const q = t / .15; return [s, lerp(p[1] + .01, -.42, q), lerp(p[2] - .012, min(.66, p[2] + .06), q)]; } const a = lerp(-.57, PI / 2, (t - .15) / .85); return [s, .66 * .985 * sin(a), .64 * cos(a)]; }); }; y.net('body', 'paint', rows.map(line), p => [0, -p[1], -p[2]], { color: p => { const k = clamp((-p[1] + .1) / .8); return [.1 + .3 * k, .1 + .3 * k, .1 + .29 * k]; } });
    const f = line(12.05); y.net('body', 'paint', [f, f.map((p, i) => { const a = lerp(-PI / 2, PI / 2, i / 16); return [12.05, .45 * sin(a), .45 * cos(a)]; })], [1, 0, 0], { color: [.2, .2, .2] }); }
  // the probe for refuelling in the air, on the right side of the nose
  { const a = [3.3, .02, .86], n = 'probe'; y.part(n, a, [0, 0, 1]); y.rod(n, 'paint', a, [2.5, .1, 1.02], .045, '#c9ccc9', { n: 14, one: true }); y.rod(n, 'metal', [2.5, .1, 1.02], [2.12, .13, 1.06], .032, '#b9bdbf', { n: 14, one: true }); y.lathe(n, 'metal', [2.12, .13, 1.06], [-.38, .03, .04], [[0, .032], [.03, .055], [.1, .055], [.16, .02], [.17, 0]], '#8d9194', { n: 16, one: true }); }
}

// ================ cockpit ================
// The one wide screen: map, engine, weapons and how the plane lies in the air
function screens(b) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), G = '#3fe27a', B = '#5fc8ff', Y = '#ffd34d', ln = (col, w, ...p) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, ring = (x, y, r, col, w = 2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }, tx = (s, x, y, col, z = 16) => { g.fillStyle = col; g.font = `700 ${z}px Arial, sans-serif`; g.fillText(s, x, y); }, bx = (x, y, w, h, c1) => { g.fillStyle = c1; g.fillRect(x, y, w, h); };
  bx(0, 0, 1024, 512, '#02080a'); g.textAlign = 'center'; bx(0, 0, 1024, 40, '#07141a'); ['ENG', 'FUEL', 'ICAWS', 'SMS', 'COM', 'NAV', 'TFLIR', 'DAS'].forEach((s, i) => { ln('#1d4f63', 2, [i * 128, 4], [i * 128, 36]); tx(s, i * 128 + 64, 27, i % 3 ? B : G, 18); });
  bx(6, 48, 500, 356, '#04100c'); for (const r of [70, 140, 210]) ring(256, 270, r, '#1f6b46', 2); ln('#1f6b46', 2, [256, 52], [256, 400]); ln('#1f6b46', 2, [10, 270], [502, 270]); ln(B, 4, [256, 270], [300, 180], [380, 130], [420, 70]); for (const [x, y] of [[300, 180], [380, 130], [420, 70]]) ring(x, y, 9, B, 4); ln(G, 4, [256, 250], [243, 288], [256, 279], [269, 288], [256, 250]); for (const [x, y, k] of [[150, 150, '#ff5a4a'], [196, 104, '#ff5a4a'], [360, 320, G], [130, 330, G]]) ln(k, 4, [x, y - 13], [x + 12, y + 8], [x - 12, y + 8], [x, y - 13]); tx('40', 60, 80, G, 24); tx('TSD', 460, 392, B, 20);
  bx(514, 48, 248, 356, '#06131a'); ln(B, 3, [638, 74], [650, 140], [728, 196], [728, 212], [660, 206], [672, 252], [604, 252], [616, 206], [548, 212], [548, 196], [626, 140], [638, 74]); for (const x of [616, 660]) ln(G, 5, [x, 150], [x, 196]); for (const x of [628, 648]) ln(Y, 4, [x, 158], [x, 188]); tx('2  A120', 580, 86, G, 18); tx(b ? '2  G32' : '2  G31', 700, 86, G, 18); g.fillStyle = '#2a6fc0'; g.fillRect(530, 270, 216, 60); g.fillStyle = '#6b4a2a'; g.fillRect(530, 330, 216, 60); ln('#fff', 3, [530, 330], [746, 330]); ln(Y, 6, [580, 330], [620, 330], [628, 342]); ln(Y, 6, [696, 330], [656, 330], [648, 342]);
  bx(770, 48, 248, 356, '#06131a'); ring(830, 130, 46, '#2b7f9d', 5); g.strokeStyle = G; g.lineWidth = 7; g.beginPath(); g.arc(830, 130, 46, PI * .75, PI * 1.7); g.stroke(); ln(G, 5, [830, 130], [861, 104]); tx('RPM', 830, 204, B, 18); ring(950, 130, 46, '#2b7f9d', 5); g.strokeStyle = Y; g.beginPath(); g.arc(950, 130, 46, PI * .75, PI * 1.5); g.stroke(); ln(Y, 5, [950, 130], [950, 88]); tx('EGT', 950, 204, B, 18); bx(800, 236, 34, 140, '#123'); bx(800, 280, 34, 96, B); bx(850, 236, 34, 140, '#123'); bx(850, 268, 34, 108, B); tx(b ? '13.2' : '18.1', 945, 300, G, 34); tx('FUEL', 945, 334, B, 18);
  bx(0, 412, 1024, 100, '#07141a'); ['450', '1.0G', '24500', '090', '0.92'].forEach((s, i) => tx(s, 102 + i * 205, 476, G, 40));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const EYE = [3.97, .955, 0];
function cockpit(y, F, pilot) {
  const { arch, WH } = F, sill = s => arch(s, WH(s)) - .004, half = s => WH(s), fl = -.19, one = { one: true }, dark = [.045, .047, .05], e1 = F.s1 - .02;
  y.net('body', 'paint', grid(range(2.94, 4.52, 8), [0, .12, .5, 1], (s, v) => [s, lerp(sill(s), fl, v), lerp(half(s), .39, min(1, v * 1.6))]), p => [0, 0, -p[2]], { color: [.17, .18, .185] }); y.net('body', 'paint', grid([2.86, 3.7, 4.52], [0, 1], (s, v) => [s, fl, v * .42]), [0, 1, 0], { color: [.09, .09, .095] });
  // the hood over the screen, the panel under it, the shelf behind the seat
  y.net('body', 'paint', grid([...range(2.37, 2.86, 6), 2.95, 3.03, 3.07], [0, .35, .65, .85, 1], (s, t) => { const w = half(s), k = step(2.4, 2.9, s) * (1 - step(3, 3.1, s) * .2); return [s, sill(s) + k * .16 * (1 - t ** 5), w * t]; }), [0, 1, 0], { color: dark }); y.net('body', 'paint', grid([0, .3, 1], [0, .35, .65, .85, 1], (v, t) => [3.066 - v * .05, lerp(sill(3.066) + .13 * (1 - t ** 5), fl - .01, v), half(3.066) * t]), [1, 0, 0], { color: [.075, .078, .082] });
  y.net('body', 'paint', grid([4.5, 4.56, ...range(4.7, e1, 4)], [0, .5, .85, 1], (s, t) => [s, sill(s) + (F.s1 > 5 ? .1 : .16) * step(4.5, 4.75, s) * (1 - t ** 3), half(s) * t]), [0, 1, 0], { color: dark }); y.net('body', 'paint', grid([0, 1], [0, .5, .85, 1], (v, t) => [4.5, lerp(sill(4.5), fl, v), half(4.5) * t]), [-1, 0, 0], { color: [.14, .15, .155] }); y.net('body', 'paint', [[0, .5, .85, 1].map(t => [e1, sill(e1) + (F.s1 > 5 ? .1 : .16) * (1 - t ** 3), half(e1) * t]), [0, .5, .85, 1].map(t => { const z = half(e1) * t; return [e1 + .01, F.top(e1, z) - .02, z]; })], [-1, 0, 0], { color: dark });
  for (const s of [4.74, ...(F.s1 > 5 ? [5.05] : [])]) y.box('body', 'paint', [s, sill(s) + .13, .12], [.18, .09, .16], '#26292b', { b: .015 });
  // 50 by 20 centimetres of screen in one frame, a small panel with switches under it
  { const h = .375, w = .508, t = .21; y.box('body', 'paint', [3.074, h, 0], [.035, t + .045, w + .05], '#15171a', { b: .008, one: true }); const P = [[h - t / 2, w / 2], [h - t / 2, -w / 2], [h + t / 2, -w / 2], [h + t / 2, w / 2]].map(([a, z]) => y.W([3.094, a, z])), Q = [[1, 0], [0, 0], [0, 1], [1, 1]], B = y.bin('body', 'screen', 1); for (const T of [[0, 2, 1], [0, 3, 2]]) y.tri(B, T.map(i => P[i]), T.map(i => Q[i]), [1, 1, 1]);
    y.box('body', 'paint', [3.06, .19, 0], [.085, .1, .3], '#1d2023', one); for (let i = 0; i < 10; i++) y.box('body', 'paint', [3.103, .21 - floor(i / 5) * .042, -.11 + (i % 5) * .055], [.012, .026, .034], '#5f666b', { one: true, b: .003 }); }
  // the side panels, stick, throttle, pedals and walls
  office(y, { from: 3.13, to: 4.37, top: .3, z: .325, grip: 3.54, fl, vent: [.13, .2], face: h => 3.066 - .05 * clamp((sill(3.066) - h) / (sill(3.066) - fl)), wall: (s, v) => [lerp(sill(s), fl, v), lerp(half(s), .39, min(1, v * 1.6))] });
  y.move = [-1.2, .05]; seat(y); if (pilot) { pilotIn(y); y.box('pilot', 'paint', [5.27, 1.03, 0], [.13, .035, .15], '#6d7478', { one: true, b: .012 }); } y.move = [0, 0];
}

// ================ wheels ================
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], LEG = { a: [9.9, -.33, 1.6], ax: [10.03, GROUND + .438, 1.98], r: .438 };
function gear(y) {
  const w = C.white, m = 'metal', p = 'paint';
  { const { a, ax, r: R0 } = LEG, L = 'gear*', on = t => a.map((v, i) => lerp(v, ax[i], t)); y.part(L, a); y.rod(L, p, on(-.06), on(.62), .095, w, { n: 20 }); y.rod(L, p, on(.55), on(.63), .112, w, { n: 20 }); y.rod(L, p, on(.02), on(.12), .12, '#bfc2bf', { n: 20 }); y.rod(L, m, on(.6), on(.93), .066, '#d5d9db', { n: 20 }); y.rod(L, p, [ax[0], ax[1], ax[2] - .09], [ax[0], ax[1], ax[2] + .15], .074, w, { n: 18 }); y.rod(L, p, on(.9), on(1.03), .096, w, { n: 18 });
    y.rod(L, p, [a[0] - .26, a[1] + .02, a[2] - .02], [a[0] + .26, a[1] + .02, a[2] - .02], .064, '#b9bcb9', { n: 16 }); y.rod(L, p, on(.45), [a[0] - .44, a[1] - .01, a[2] - .02], .044, w, { n: 12 }); y.rod(L, p, on(.3), [a[0] + .28, a[1] + .02, a[2] - .02], .038, w, { n: 12 }); y.rod(L, m, on(.4), [a[0] + .1, a[1] + .04, a[2] - .24], .034, '#c6cacc', { n: 10 });
    const b = on(.56), c = on(.96), k = [b[0] + .28, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2]; for (const q of [-.045, .045]) { y.rod(L, p, [b[0] + .085, b[1], b[2] + q], [k[0], k[1], k[2] + q * .4], .024, w, { n: 8 }); y.rod(L, p, [k[0], k[1], k[2] + q * .4], [c[0] + .065, c[1], c[2] + q], .024, w, { n: 8 }); } y.rod(L, m, [k[0], k[1], k[2] - .05], [k[0], k[1], k[2] + .05], .023, '#8d9194', { n: 10 });
    const hose = [on(.1), [a[0] - .115, a[1] - .26, a[2] + .1], [a[0] - .1, a[1] - .6, a[2] + .22], [ax[0] - .09, ax[1] + .08, ax[2] + .02]]; for (let i = 0; i < 3; i++) y.rod(L, 'rubber', hose[i], hose[i + 1], .013, '#1c1d1e', { n: 6 }); y.lathe(L, m, [ax[0], ax[1], ax[2] + .03], [0, 0, 1], [[-.02, 0], [-.02, .19], [.03, .2], [.03, 0]], '#54575a', { n: 24 }); y.part('wheel*', [ax[0], ax[1], ax[2] + .17], [0, 0, 1], 'gear*'); wheel(y, 'wheel*', [ax[0], ax[1], ax[2] + .17], R0, .25); }
  // nose leg, folding forward, with two lamps
  { const R0 = .298, ax = [4.01, GROUND + R0, 0], a = [4.13, -.6, 0], L = 'noseGear', one = { one: true }; y.part(L, a, [0, 0, 1]); const on = t => a.map((v, i) => lerp(v, ax[i], t)); y.rod(L, p, on(-.02), on(.56), .06, w, { n: 20, ...one }); y.rod(L, p, on(.5), on(.57), .073, w, { n: 20, ...one }); y.rod(L, m, on(.54), on(.82), .043, '#d5d9db', { n: 18, ...one }); y.rod(L, p, on(.7), on(.79), .064, w, { n: 18, ...one }); y.rod(L, p, [a[0], a[1], -.26], [a[0], a[1], .26], .04, '#b9bcb9', { n: 14, ...one }); y.rod(L, p, on(.36), [3.52, -.55, .1], .024, w, { n: 10 });
    { const g = .14, f = on(.78); y.rod(L, p, [f[0], f[1], .02], [f[0], f[1], g], .04, w, { n: 12 }); y.rod(L, p, [f[0], f[1], g], [ax[0], ax[1], g], .035, w, { n: 12 }); y.rod(L, m, [ax[0], ax[1], 0], [ax[0], ax[1], g + .03], .032, '#8d9194', { n: 14 }); } const b = on(.5), c = on(.76), k = [b[0] + .19, (b[1] + c[1]) / 2 - .02, 0]; for (const [u, v] of [[b, k], [k, c]]) y.rod(L, p, [u[0], u[1], .03], [v[0], v[1], .03], .016, w, { n: 8 }); y.rod(L, m, [k[0], k[1], -.04], [k[0], k[1], .04], .018, '#8d9194', { n: 8, ...one });
    for (const [h, r] of [[.3, .085], [.5, .06]]) { const q = on(h); y.lathe(L, p, [q[0] - .06, q[1], 0], [-1, 0, 0], [[-.05, .02], [0, r * .8], [.05, r], [.065, r]], '#b9bcb9', { n: 20, ...one }); y.lathe(L, 'lamp', [q[0] - .06, q[1], 0], [-1, 0, 0], [[.055, r * .93], [.062, r * .5], [.064, 0]], '#ffffff', { n: 20, ...one }); }
    y.part('noseWheel', ax, [0, 0, 1], L); wheel(y, 'noseWheel', ax, R0, .19, one); }
}

// ================ weapons ================
function weapons(y, b) {
  const Y = bayOf(b), roof = YB(9) + .66, sm = (Y.s0 + Y.s1) / 2;
  for (const g of [1, -1]) {
    // a guided bomb (A: 900 kg, B: 450 kg) and an AIM-120 in each bay, on their racks
    const i = g > 0 ? 1 : 2, r = b ? .178 : .229, L = b ? 3.04 : 3.86, n = 'bomb_' + i, z = b ? .66 : .655, h = roof - .1 - r, at = [sm - L / 2 - .02, h, z * g], green = '#6f7562', k = L - .72; y.part(n, at);
    y.lathe(n, 'paint', at, [1, 0, 0], [[0, 0], [.004, .035], [.06, .045], [.16, r * .42], [.36, r * .72], [.62, r * .94], [.85, r], [k * .8, r], [k, r * .86], [k + .02, r * .86]], green, { n: 24, one: true }); y.lathe(n, 'paint', [at[0] + k, h, z * g], [1, 0, 0], [[0, r * .87], [.1, r * .8], [.6, r * .62], [.72, r * .56], [.72, 0]], '#8d9399', { n: 24, one: true }); y.rod(n, 'paint', [at[0] + .74, h, z * g], [at[0] + .78, h, z * g], r + .0015, '#c9a431', { n: 24, one: true });
    fins(y, n, at, [[k + .2, -.03], [k + .36, r * .75], [k + .62, r * .75], [k + .66, -.06]], r * .72, PI / 4, '#8d9399'); fins(y, n, at, [[.95, 0], [1.2, .055], [k * .78, .055], [k * .8, 0]], r, PI / 4, '#7d8478');
    y.box('body', 'paint', [sm, roof - .05, z * g], [1.5, .12, .12], '#8e938f', { b: .012, one: true }); for (const s of [-.38, .38]) y.box('body', 'metal', [sm + s, roof - .105, z * g], [.1, .05, .16], '#6b6f72', { b: .008, one: true });
    const m = 'aim120_' + i, q = [sm - 1.83, -.79, .285 * g]; y.part(m, q); missile(y, m, q, 3.66, .089, [[1.05, '#b99a35'], [2.05, '#7a4a2b']]); fins(y, m, q, [[1.72, 0], [1.98, .115], [2.06, .115], [2.1, 0]], .089, PI / 4, '#aab0b3'); fins(y, m, q, [[3.28, 0], [3.44, .125], [3.59, .125], [3.59, 0]], .089, PI / 4, '#aab0b3');
    y.box('body', 'paint', [sm, (roof + q[1]) / 2 + .04, q[2]], [2, roof - q[1] - .08, .07], '#8e938f', { b: .012, one: true }); for (const s of [-.6, .6]) y.box('body', 'metal', [sm + s, q[1] + .1, q[2]], [.1, .05, .09], '#6b6f72', { b: .008, one: true });
  }
}

// ================ small things on its skin ================
function details(y, b, F) {
  const { belly, top, deckAt } = F;
  // the faceted glass under the nose, through which its infrared camera looks
  { const H = [[1.8, 0], [1.93, .225], [2.27, .225], [2.42, 0]], ring = (k, d) => H.map(([s, z]) => { const x = lerp(2.11, s, k), w = z * k; return [x, belly(x, w) + .004 - d, w]; }), a = ring(1, 0), c = ring(.95, .035), e = ring(.55, .085); y.net('body', 'paint', [a, c], p => [p[0] - 2.11, -.1, p[2]], { color: [.25, .26, .27] }); y.net('body', 'amber', [c, e], p => [p[0] - 2.11, -.3, p[2]], { color: [1, 1, 1] }); y.net('body', 'amber', [e, e.map(p => [p[0], e[0][1], 0])], [0, -1, 0], { color: [1, 1, 1] }); for (let i = 0; i < 4; i++) { y.rod('body', 'paint', c[i], e[i], .006, '#2b2e30', { n: 5 }); if (i < 3) y.rod('body', 'paint', e[i], e[i + 1], .006, '#2b2e30', { n: 5 }); } }
  // six small windows all around, through which it sees in every direction
  const win = (at, n, one) => { const u = [1, 0, 0], d = V(...n).normalize(), v = V(...u).cross(d).normalize(), pt = (a, q, h) => [at[0] + a, at[1] + v.y * q + d.y * h, at[2] + v.z * q + d.z * h], O = [[-.11, 0], [-.055, .075], [.055, .075], [.11, 0], [.055, -.075], [-.055, -.075], [-.11, 0]], o = { one }; y.net('body', 'paint', [O.map(([a, q]) => pt(a * 1.18, q * 1.18, -.004)), O.map(([a, q]) => pt(a, q, .01))], n, { color: [.24, .25, .26], ...o }); y.net('body', 'amber', [O.map(([a, q]) => pt(a, q, .01)), O.map(() => pt(0, 0, .013))], n, { color: [1, 1, 1], ...o }); };
  win([2.02, top(2.02, 0) + .002, 0], [-.12, 1, 0], true); { const s = 2.75, [z, h] = under(s, .2); win([s, h, z], [0, -.5, 1]); } win([b ? 8.55 : 5.95, top(b ? 8.55 : 5.95, 0) + .002, 0], [0, 1, 0], true); win([4.75, belly(4.75, 0) - .002, 0], [0, -1, 0], true); win([11.55, YB(11.55) - .002, 0], [0, -1, 0], true);
  // lamps: red on the left wing, green on the right one, white ones that blink
  for (const [g, m, c] of [[-1, 'red', '#8a2b22'], [1, 'green', '#1d6b43']]) { const B = new THREE.SphereGeometry(1, 14, 8); B.scale(.1, .02, .028); y.put('body', m, B, c, { at: [TIP(5.26) + .13, wingY(5.26) + .01, 5.26 * g], one: true }); const D = new THREE.SphereGeometry(1, 14, 8); D.scale(.08, .032, .018); y.put('body', m, D, c, { at: [5.75, -.18, side(5.75, .2)[0] * g], one: true }); }
  y.put('body', 'white', new THREE.SphereGeometry(1, 14, 8).scale(.06, .028, .03), '#c8ccce', { at: F.fin(F.finTe(2) - .08, 2, -.02) }); y.put('body', 'white', new THREE.SphereGeometry(1, 14, 8).scale(.07, .022, .032), '#c8ccce', { at: [8.75, top(8.75, 0) + .003, 0], one: true }); y.put('body', 'white', new THREE.SphereGeometry(1, 14, 8).scale(.07, .022, .032), '#c8ccce', { at: [6.93, YB(6.93) - .003, 0], one: true });
  // tubes at the nose that feel the air
  for (const [s, v] of [[1.15, .12], [1.45, .42]]) { const [z, h] = under(s, v); y.rod('body', 'paint', [s + .05, h, z], [s, h - .02, z + .07], .011, '#7f868b', { n: 8 }); y.rod('body', 'metal', [s + .02, h - .02, z + .07], [s - .13, h - .02, z + .07], .0085, '#b9bdbf', { n: 8, r2: .005 }); }
  if (!b) {   // the A's gun: a bulge over the left intake, its muzzle behind a small door
    const c0 = 5.55, c1 = 9.1, zc = -1.38, n = grid(range(0, 1, 26), range(0, 1, 12), (u, t) => { const s = lerp(c0, c1, u), k = sin(PI * min(1, u ** .62)) ** .75, a = t * PI, z = zc - cos(a) * .19 * k; return [s, deckAt(s, abs(z)) - .012 + sin(a) * .175 * k, z]; }); y.net('body', 'skin', n, [0, 1, 0], { map: 'top', uv: p => [p[0], -p[2]], one: true });
    const s = 5.98, h = deckAt(s, 1.4) + .115; y.rod('body', 'metal', [s - .1, h - .02, zc], [s + .3, h - .01, zc], .05, '#0b0c0d', { n: 14, one: true }); for (let i = 0; i < 4; i++) { const t = (i + .5) / 4 * TAU; y.rod('body', 'metal', [s - .11, h - .02 + cos(t) * .024, zc + sin(t) * .024], [s + .2, h - .01 + cos(t) * .024, zc + sin(t) * .024], .013, '#4a4d50', { n: 8, one: true }); }
    y.part('gunDoor', [s + .16, h + .055, zc], [0, 0, 1]); y.net('gunDoor', 'paint', grid(range(-.2, .16, 5), range(0, 1, 6), (d, t) => { const a = t * PI; return [s + d, h - .035 + sin(a) * (.06 + .06 * step(-.2, .1, d)), zc - cos(a) * (.075 + .02 * step(-.2, .1, d))]; }), [0, 1, 0], { color: col('#5b6267'), thick: .006, backColor: [.3, .31, .32], one: true });
    // the filler neck's lamp and the hook's cover
    y.net('body', 'skin', grid(range(11.7, 13.35, 10), range(0, 1, 6), (s, t) => { const k = sin(PI * clamp((s - 11.7) / 1.65)) ** .5, a = t * PI; return aft([s, YB(s) + .012 - sin(a) * .05 * k, -cos(a) * .11 * (.4 + .6 * k)]); }), [0, -1, 0], { map: 'bot', uv: p => [p[0], abs(p[2])], one: true });
  }
}
function markings(y, b, F) {
  const put = decal(y, SIGN), up = [0, 1, 0], dn = [0, -1, 0], v0 = (s, y0, f = side) => { let a = 0, c = .5; for (let i = 0; i < 22; i++) { const m = (a + c) / 2; f(s, m)[1] > y0 ? (a = m) : (c = m); } return f(s, a); };
  put('body', 'sign', 'star', (a, c) => { const s = 10.05 - c, z = 3.4 - a; return [s, wing(s, z, true), z]; }, 1.2, .535, 8, 4, -1, () => up); put('body', 'sign', 'star', (a, c) => { const s = 10.05 - c, z = 3.4 - a; return [s, wing(s, z, false), z]; }, 1.2, .535, 8, 4, 1, () => dn);
  for (const g of [1, -1]) { const d = -g, fin = (x, h) => F.fin(x, h), nf = () => [0, -FN, FC]; put('body', 'sign', 'code', (a, c) => fin(1.72 + a * d, 1.08 + c), .74, .32, 5, 3, g, nf); put('body', 'sign', 'serial', (a, c) => fin(1.6 + a * d, .74 + c), .72, .148, 5, 2, g, nf);
    put('body', 'sign', 'star', (a, c) => { const s = 7.05 + a * d, [z, h] = v0(s, -.42 + c); return [s, h, z]; }, .7, .31, 5, 3, g, () => [0, -.3, 1]); put('body', 'sign', 'rescue', (a, c) => { const s = 3.55 + a * d, [z, h] = v0(s, -.2 + c, under); return [s, h, z]; }, .36, .08, 4, 2, g, () => [0, -.4, 1]); put('body', 'sign', 'intake', (a, c) => { const s = 5.95 + a * d, [z, h] = v0(s, -.38 + c); return [s, h, z]; }, .24, .21, 3, 3, g, () => [0, -.3, 1]);
    put('body', 'sign', 'step', (a, c) => { const s = TE(2.6) - 1.32 - c, z = 2.6 + a * g; return [s, wing(s, z, true), z]; }, .38, .1, 3, 1, g, () => up);
    for (const [s, h0, w, h] of [[1.95, -.33, .5, .045], [6.6, -.1, .8, .045]]) put('body', 'strip', 'strip', (a, c) => { const x = s + a * d, [z, k] = v0(x, h0 + c, s < 5 ? under : side); return [x, k, z]; }, w, h, 5, 1, g, () => [0, -.4, 1]); put('body', 'strip', 'strip', (a, c) => fin(1.95 + a * d, 1.62 + c), .55, .045, 4, 1, g, nf); }
}

// How far the rear nozzle's joints have to turn for a wanted angle: [first joint, second and third joint]
const SWIVEL = (() => {
  const ax = [[0, 0, 1], [0, -sin(DUCT.a), cos(DUCT.a)], [0, sin(DUCT.a), cos(DUCT.a)]].map(a => new THREE.Vector3(...a)), q = new THREE.Quaternion(), exit = f => { const v = V(0, 0, 1).applyQuaternion(q.setFromAxisAngle(ax[2], -f)).applyQuaternion(q.setFromAxisAngle(ax[1], f)); return [Math.acos(clamp(v.z, -1, 1)), atan2(v.x, -v.y)]; };
  return deg => { const want = clamp(deg, 0, 95) * R; if (want < .002) return [0, 0]; let a = 0, b = PI; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; exit(m)[0] < want ? (a = m) : (b = m); } return [-exit(a)[1], a]; };
})();

export function f35({ type = 'A', detail = 1, pilot = true, code = 'FX' } = {}) {
  const b = type === 'B', F = forms(b), y = new Yard(MID, uvOf(MAPS, PX)), { map, bump: relief } = pictures(detail, b, F), sign = signs(code, detail, b ? 'MARINES' : 'AF', b ? '170035' : '26-035'), shown = screens(b), clock = { value: 0 }, heat = { value: 0 }, M = materials({ map, bump: relief, sign, shown, clock, heat });
  M.canopy.color.set('#6f5b34'); M.canopy.opacity = .42; shape(y, b, F); engine(y, b); if (b) lift(y, F); cockpit(y, F, pilot); gear(y); weapons(y, b); details(y, b, F); markings(y, b, F);
  const [root, parts] = y.build(M); root.name = 'F-35' + type;
  // the nozzle's flaps open around their front edge
  parts.petals.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, m = p.clone(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), h = p.getY(i), z = p.getZ(i), r = hypot(x, h) || 1, k = max(0, z) * .1 / r; m.setXYZ(i, x + x * k, h + h * k, z); } o.geometry.morphAttributes.position = [m]; o.updateMorphTargets(); });
  // ---- what moves
  const turn = (n, a) => { for (const p of parts[n] ? [n] : [n + 'R', n + 'L']) parts[p].quaternion.setFromAxisAngle(parts[p].userData.axis, a); }, U = root.userData, state = { gear: 1, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0, bays: 0, lift: 0 }, W = p => new THREE.Vector3(...y.W(p)), sight = (n, v) => { for (const p of parts[n] ? [n] : [n + 'R', n + 'L']) parts[p].visible = v; };
  const noseY = parts.noseGear.position.y, fold = folding(parts, [1.35, -.45, -.46], -.35, 1.66);
  const controls = () => { const { flaps: f, brake: q, pitch: p, roll: r, yaw: w } = state; turn('slat', -(f * .5 + clamp(p) * .35) * .7); for (const [k, g] of [['R', 1], ['L', -1]]) { turn('flap' + k, clamp(f * .5 - q * .4 - r * g * .36, -.52, .7)); turn('tail' + k, clamp(-p * .42 - r * g * .2, -.52, .45)); turn('rudder' + k, clamp(w * .45 * g + q * .5, -.52, .52)); } }, doors = () => { turn('bayIn', -max(state.bays, state.lift) * 1.62); turn('bayOut', state.bays * 1.62); };
  Object.assign(U, {
    parts, materials: M, ground: GROUND, mid: MID, type, size: { length: b ? 15.61 : 15.67, span: 10.67, height: b ? 4.36 : 4.38 }, eye: W(EYE), engines: [W([b ? DUCT.s1 : 14.9, 0, 0])], wheelAt: { main: W([LEG.ax[0], GROUND, LEG.ax[2] + .17]), nose: W([4.01, GROUND, 0]) },
    gear(k) { state.gear = k = clamp(k); const d = step(0, .35, k), g = step(.28, 1, k), s = step(.72, 1, k); turn('gearDoor', d * F.door); turn('noseDoor', d * 1.5); fold(1 - g); turn('noseGear', (1 - g) * 1.66); parts.noseGear.position.y = noseY - .14 * (1 - g); for (const n of ['gear', 'noseGear']) sight(n, k > .02); sight('doorStay', s > .01); for (const n of ['doorStayR', 'doorStayL']) parts[n].scale.setScalar(max(s, .01)); return this; },
    bays(k) { state.bays = clamp(k); doors(); return this; }, canopy(k) { turn('canopy', -step(0, 1, k) * .62); return this; }, flaps(k) { state.flaps = clamp(k); controls(); return this; }, brake(k) { state.brake = clamp(k); controls(); return this; }, stick({ pitch = state.pitch, roll = state.roll, yaw = state.yaw } = {}) { Object.assign(state, { pitch, roll, yaw }); controls(); return this; },
    nozzle(open) { parts.petals.traverse(o => { if (o.isMesh) o.morphTargetInfluences[0] = clamp(open); }); return this; },
    burn(k, seconds = 0) { heat.value = clamp(k); clock.value = seconds; M.glow.emissiveIntensity = k * 2.6; M.warm.visible = k > .01; parts.flame.visible = k > .01; parts.flame.scale.z = .55 + .45 * k; return this; },
    lights(seconds, on = true) { const f = seconds % 1.3; M.red.emissiveIntensity = M.green.emissiveIntensity = on ? 3 : 0; M.white.emissiveIntensity = on && (f < .07 || (f > .16 && f < .23)) ? 9 : 0; M.strip.emissiveIntensity = on ? .55 : 0; M.lamp.emissiveIntensity = on && state.gear > .5 ? 4 : 0; return this; },
    wheels(a) { turn('wheel', a); turn('noseWheel', a); return this; },
    dispose() { root.traverse(o => o.geometry?.dispose()); for (const m of Object.values(M)) m.dispose(); for (const t of [map, relief, sign, shown]) t.dispose(); },
  });
  if (!b) U.gunDoor = function (k) { turn('gunDoor', clamp(k) * .8); return this; };
  else Object.assign(U, {
    fanAt: W([FAN.s, -.95, 0]), postsAt: W([11.05, wing(11.05, 2.27, false), 2.27]),
    stovl(k) { k = clamp(k); const d = state.lift = step(0, .42, k), s = step(.36, 1, k); turn('fanDoor', d * 1.13); turn('auxDoor', -d * 1.2); turn('fanLow', d * 1.5); turn('swingDoor', d * 1.95); turn('rollDoor', d * 1.5); doors(); this.swivel(95 * s).vanes(lerp(40, 0, s)); return this; },
    swivel(deg, sideways = 0) { const [a, f] = SWIVEL(deg); turn('duct1', a + clamp(sideways, -12, 12) * R * step(20, 60, deg)); turn('duct2', f); turn('duct3', -f); return this; },
    vanes(deg) { for (let i = 1; i < 8; i++) turn('vane_' + i, clamp(deg, -14, 45) * R); return this; }, fan(a) { turn('fan1', a); turn('fan2', -a); return this; }, posts(r, l) { turn('rollDoorR', state.lift * (1.1 + .4 * r)); turn('rollDoorL', state.lift * (1.1 + .4 * l)); return this; },
    probe(k) { k = step(0, 1, k); parts.probe.visible = k > .01; parts.probe.position.copy(parts.probe.userData.rest).add(V(-.3 * (1 - k), 0, .3 * (1 - k))); return this; },
  });
  U.gear(1).bays(0).canopy(0).stick().burn(0).nozzle(0); if (b) U.stovl(0).probe(0); return root;
}
