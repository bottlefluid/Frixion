// What the F-117N and others can share on top of kit.js: wheels on their legs, a cockpit with everything in it, and flat pieces cut with holes for doors.
import { THREE, sin, cos, min, max, abs, hypot, floor, PI, R, lerp, clamp, step, range, V, grid, C, wheel, office, bezel, seat, pilotIn } from './kit.js';
import { SCREENS } from './f22.js';

// ---- legs. a: where the leg turns, ax: the middle of its tyre (both on the plan, right side)
export function mainLeg(y, a, ax, R0, wide) {
  const w = C.white, m = 'metal', p = 'paint', L = 'gear*', z0 = ax[2] - wide / 2 - .1, c0 = [ax[0], ax[1], z0], on = t => a.map((v, i) => lerp(v, c0[i], t)); y.part(L, a, [0, 0, 1]);
  y.rod(L, p, on(-.05), on(.6), .092, w, { n: 20 }); y.rod(L, p, on(.53), on(.61), .108, w, { n: 20 }); y.rod(L, p, on(.03), on(.12), .116, '#bfc2bf', { n: 20 }); y.rod(L, m, on(.58), on(.94), .064, '#d5d9db', { n: 20 }); y.rod(L, p, on(.9), on(1.04), .094, w, { n: 18 }); y.rod(L, p, [c0[0], c0[1], z0 - .08], [c0[0], c0[1], ax[2] - wide * .3], .07, w, { n: 18 });
  y.rod(L, p, [a[0], a[1], a[2] - .4], [a[0], a[1], a[2] + .3], .06, '#b9bcb9', { n: 16 }); y.rod(L, p, on(.42), [a[0] - .52, a[1] - .06, a[2]], .04, w, { n: 12 }); y.rod(L, m, on(.4), [a[0] + .22, a[1] - .02, a[2]], .034, '#c6cacc', { n: 10 });
  const b = on(.52), c = on(.95), k = [b[0] + .27, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2]; for (const q of [-.045, .045]) { y.rod(L, p, [b[0] + .08, b[1], b[2] + q], [k[0], k[1], k[2] + q * .4], .023, w, { n: 8 }); y.rod(L, p, [k[0], k[1], k[2] + q * .4], [c[0] + .07, c[1], c[2] + q], .023, w, { n: 8 }); } y.rod(L, m, [k[0], k[1], k[2] - .05], [k[0], k[1], k[2] + .05], .022, '#8d9194', { n: 10 });
  const h = [on(.1), [b[0] - .13, lerp(a[1], b[1], .6), b[2]], [b[0] - .12, b[1] - .06, b[2]], [c0[0] - .09, c0[1] + .08, z0 + .02]]; for (let i = 0; i < 3; i++) y.rod(L, 'rubber', h[i], h[i + 1], .012, '#1c1d1e', { n: 6 });
  y.lathe(L, m, [ax[0], ax[1], ax[2] - wide / 2 - .03], [0, 0, 1], [[-.02, 0], [-.02, R0 * .43], [.03, R0 * .45], [.03, 0]], '#54575a', { n: 24 }); y.part('wheel*', ax, [0, 0, 1], L); wheel(y, 'wheel*', ax, R0, wide);
}
export function noseLeg(y, a, ax, R0, wide, stay = -1, half = .18) {
  const w = C.white, m = 'metal', p = 'paint', L = 'noseGear', one = { one: true }, on = t => a.map((v, i) => lerp(v, ax[i], t)), g = wide / 2 + .045; y.part(L, a, [0, 0, 1]);
  y.rod(L, p, on(-.02), on(.54), .058, w, { n: 20, ...one }); y.rod(L, p, on(.47), on(.55), .07, w, { n: 20, ...one }); y.rod(L, m, on(.52), on(.8), .042, '#d5d9db', { n: 18, ...one }); y.rod(L, p, on(.68), on(.77), .062, w, { n: 18, ...one }); y.rod(L, p, [a[0], a[1], -half], [a[0], a[1], half], .04, '#b9bcb9', { n: 14, ...one }); y.rod(L, p, on(.36), [a[0] + stay * .42, a[1] - .02, .09], .022, w, { n: 10 });
  { const f = on(.74); y.rod(L, p, [f[0], f[1], .02], [f[0], f[1], g], .036, w, { n: 12 }); y.rod(L, p, [f[0], f[1], g], [ax[0], ax[1], g], .032, w, { n: 12 }); y.rod(L, m, [ax[0], ax[1], 0], [ax[0], ax[1], g + .03], .03, '#8d9194', { n: 14 }); }
  const b = on(.48), c = on(.74), k = [b[0] + .19, (b[1] + c[1]) / 2 - .02, 0]; for (const [u, v] of [[b, k], [k, c]]) y.rod(L, p, [u[0], u[1], .03], [v[0], v[1], .03], .015, w, { n: 8 });
  for (const [t, r] of [[.28, .08], [.46, .058]]) { const q = on(t); y.lathe(L, p, [q[0] - .055, q[1], 0], [-1, 0, 0], [[-.05, .02], [0, r * .8], [.05, r], [.065, r]], '#b9bcb9', { n: 20, ...one }); y.lathe(L, 'lamp', [q[0] - .055, q[1], 0], [-1, 0, 0], [[.055, r * .93], [.062, r * .5], [.064, 0]], '#ffffff', { n: 20, ...one }); }
  y.part('noseWheel', ax, [0, 0, 1], L); wheel(y, 'noseWheel', ax, R0, wide, 1, one);
}

// ---- a cockpit. d: how far it all stands from the F-22's place [s, y]; from, to: the tub; sill(s), half(s): its rail; hood(s): [where its front begins, how high over the rail]; pane: the head-up display [foot s, foot y, top s, top y]
export function tub(y, { d = [0, 0], from, to, end, sill, half, start, rise = .16, floor: fl, pane, pilot }) {
  const o1 = { one: true }, p = 'paint', B = 'body', dash = from - .045, narrow = .4, wallAt = (s, v) => [lerp(sill(s), fl, v), lerp(half(s), narrow, min(1, v * 1.6))], T = [0, .35, .65, .85, 1];
  y.net(B, p, grid(range(from - .1, to, 8), [0, .12, .5, 1], (s, v) => [s, ...wallAt(s, v)]), q => [0, 0, -q[2]], { color: [.17, .18, .185] }); y.net(B, p, grid([from - .25, (from + to) / 2, to], [0, 1], (s, v) => [s, fl, v * (narrow + .03)]), [0, 1, 0], { color: [.09, .09, .095] });
  y.net(B, p, grid([...range(start, dash - .06, 7), dash + .01], T, (s, t) => [s, sill(s) - .004 + step(start, start + (dash - start) * .7, s) * rise * (1 - t ** 4), half(s) * t]), [0, 1, 0], { color: [.045, .047, .05] }); y.net(B, p, grid([0, .3, 1], T, (v, t) => [dash - v * .06, lerp(sill(dash) + rise * (1 - t ** 4), fl - .01, v), half(dash) * t]), [1, 0, 0], { color: [.075, .078, .082] });
  y.net(B, p, grid([to, to + .06, ...range(to + .16, end, 4)], [0, .5, .85, 1], (s, t) => [s, sill(s) - .004 + .1 * step(to, to + .3, s) * (1 - step(end - .25, end, s)) * (1 - t ** 3), half(s) * t]), [0, 1, 0], { color: [.045, .047, .05] }); y.net(B, p, grid([0, 1], [0, .5, .85, 1], (v, t) => [to, lerp(sill(to) + .02, fl, v), half(to) * t]), [-1, 0, 0], { color: [.14, .15, .155] });
  // screens in their frames
  const m0 = sill(dash), S = dash + .0268, scr = (z, h, w, t, kind) => { y.box(B, p, [dash + .01, h, z], [.03, t + .05, w + .05], '#15171a', { b: .008, one: !z }); for (const g of z ? [1, -1] : [1]) { const [cx, cy, l] = SCREENS[g < 0 ? kind + 1 : kind], m = z * g, P = [[h - t / 2, m + w / 2], [h - t / 2, m - w / 2], [h + t / 2, m - w / 2], [h + t / 2, m + w / 2]].map(([a, b]) => y.W([S, a, b])), Q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [(cx + 1 - u) * l, 1 - (cy + 1 - v) * l]), K = y.bin(B, 'screen', 1); for (const I of [[0, 2, 1], [0, 3, 2]]) y.tri(K, I.map(i => P[i]), I.map(i => Q[i]), [1, 1, 1]); } };
  scr(0, m0 - .1, .205, .205, 0); scr(.225, m0 - .1, .16, .16, 1); scr(0, m0 - .32, .16, .16, 3); bezel(y, [S, m0 - .1, 0], .205, .205, 5, 0); bezel(y, [S, m0 - .1, .225], .16, .16, 0, 4); bezel(y, [S, m0 - .32, 0], .16, .16, 4, 0); for (const [h, t, r] of [[m0 - .1, .205, .1025], [m0 - .32, .16, .08]]) for (const q of [-1, 1]) { y.rod(B, p, [S - .001, h + q * t / 2, 0], [S - .001, h + q * t / 2, r], .0035, '#2b2f33', { n: 6 }); if (q > 0) y.rod(B, p, [S - .001, h - t / 2, r], [S - .001, h + t / 2, r], .0035, '#2b2f33', { n: 6 }); } y.box(B, p, [dash + .02, m0 + .085, 0], [.05, .08, .13], '#1d2023', o1); for (let i = 0; i < 12; i++) y.box(B, p, [dash + .047, m0 + .108 - floor(i / 4) * .024, -.045 + (i % 4) * .03], [.01, .016, .02], '#5f666b', { one: true, b: .002 });
  y.box(B, p, [dash - .035, m0 - .2, 0], [.09, .4, .56], '#141618', { b: .006, one: true });
  if (pane) { const [s0, h0, s1, h1] = pane; y.box(B, p, [s0 + .02, h0 - .06, 0], [.22, .14, .2], '#141619', o1); y.net(B, 'hud', grid([0, 1], [0, 1], (v, t) => [lerp(s0, s1, v), lerp(h0, h1, v), t * .088]), [1, .2, 0], {}); y.net(B, 'lines', grid([0, 1], [0, 1], (v, t) => [lerp(s0 + .006, s1 + .006, v), lerp(h0, h1, v), t * .084]), [1, .2, 0], { map: 'hud', uv: null }); y.rod(B, p, [s0, h0 - .01, .09], [s1, h1, .086], .0045, '#16181a', { n: 6 }); y.rod(B, p, [s1, h1, 0], [s1, h1, .086], .004, '#16181a', { n: 6 }); }
  office(y, { from, to: to - .16, top: .25 + d[1], z: .335, grip: 4.74 + d[0], fl, vent: [m0 - .3, .2], face: h => dash - .06 * clamp((m0 - h) / (m0 - fl)), wall: wallAt }); y.move = d; seat(y); if (pilot) pilotIn(y); y.move = [0, 0];
}

// ---- flat pieces. Points [s, y, z]; cutting works on the plan (s and z), the height follows
const side = (a, b, p) => (b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function half2(P, a, b, k) { const out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = side(a, b, p) * k, v = side(a, b, q) * k; if (u >= -1e-9) out.push(p); if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) { const t = u / (u - v); out.push(p.map((c, j) => lerp(c, q[j], t))); } } return out.length > 2 ? out : []; }
const turnOf = H => (H.reduce((a, [x, y], i) => { const [u, v] = H[(i + 1) % H.length]; return a + x * v - u * y; }, 0) > 0 ? 1 : -1);
// what of a flat piece lies inside a hole [[s, z] ...] without dents, and what is left around it
export function cut(P, H) { const k = turnOf(H), rest = []; let now = P; for (let i = 0; i < H.length && now.length; i++) { const a = H[i], b = H[(i + 1) % H.length], o = half2(now, a, b, -k); if (o.length) rest.push(o); now = half2(now, a, b, k); } return [now, rest]; }
export const fan = P => P.slice(2).map((_, i) => [P[0], P[i + 1], P[i + 2]]);
export function flat(y, name, mat, P, out, { uv = null, color = [1, 1, 1], one = 0 } = {}) {
  for (const g of one ? [one] : [1, -1]) { const B = y.bin(name, mat, g), O = [out[2] * g, out[1], out[0]]; for (const T of fan(P)) { const Q = T.map(p => y.W(p, g)), a = Q[1].map((v, i) => v - Q[0][i]), b = Q[2].map((v, i) => v - Q[0][i]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; if (hypot(...n) < 1e-7) continue; const f = n[0] * O[0] + n[1] * O[1] + n[2] * O[2] < 0, I = f ? [0, 2, 1] : [0, 1, 2]; y.tri(B, I.map(i => Q[i]), uv && I.map(i => uv(T[i])), color); } }
}
// a door out of the pieces that lie in its hole: outside, inside, rim
export function door(y, name, pieces, H, out, uv, thick = .035, inside = [.72, .74, .74]) {
  const inn = p => [p[0], p[1] - out[1] * thick, p[2]]; for (const P of pieces) { flat(y, name, 'skin', P, out, { uv }); flat(y, name, 'paint', P.map(inn), out.map(v => -v), { color: inside }); }
  rim(y, name, pieces, H, (p, q, n) => flat(y, name, 'paint', [p, q, inn(q), inn(p)], n, { color: inside }));
}
// walk along a hole's edge over the pieces in it
export function rim(y, name, pieces, H, fn) { const k = turnOf(H); for (const P of pieces) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; for (let j = 0; j < H.length; j++) { const a = H[j], b = H[(j + 1) % H.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (abs(side(a, b, p)) < 1e-5 * l && abs(side(a, b, q)) < 1e-5 * l) { fn(p, q, [(b[1] - a[1]) * k, 0, -(b[0] - a[0]) * k]); break; } } } }
// a well over a hole: its walls, its roof, ribs. top: how high, or bands along the plane [[from, to, height] ...]
export function well(y, pieces, H, top, color = [.74, .76, .74]) {
  const bands = Array.isArray(top) ? top : [[-99, 99, top]], z0 = min(...H.map(h => h[1])), z1 = max(...H.map(h => h[1])), dark = color.map(c => c * .9);
  bands.forEach(([a, b, t], i) => {
    const strip = [[a, z0 - 1], [b, z0 - 1], [b, z1 + 1], [a, z1 + 1]], [roof] = cut(H.map(([s, z]) => [s, t, z]), strip), P = pieces.map(p => cut(p, strip)[0]).filter(p => p.length), low = pieces[0][0][1] < t; rim(y, 'body', P, H, (p, q, n) => abs(p[2]) + abs(q[2]) > 1e-5 && flat(y, 'body', 'paint', [p, q, [q[0], t, q[2]], [p[0], t, p[2]]], n.map(v => -v), { color })); flat(y, 'body', 'paint', roof, [0, low ? -1 : 1, 0], { color: dark });
    const next = bands[i + 1]; if (next) flat(y, 'body', 'paint', [[b, t, z0], [b, t, z1], [b, next[2], z1], [b, next[2], z0]], [t > next[2] === low ? -1 : 1, 0, 0], { color });
    const s0 = max(a, min(...H.map(h => h[0]))), s1 = min(b, max(...H.map(h => h[0]))); for (let s = s0 + .3; s < s1 - .2; s += .42) y.box('body', 'paint', [s, t + (low ? -.02 : .02), (z0 + z1) / 2], [.045, .05, z1 - z0 - .04], '#a9adab', { b: .006 });
  });
}
// hinges along a door's edge at z: half on the plane, half on the door. edgeAt: how high that edge is at s
export function edgeAt(pieces, z, s) { for (const P of pieces) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if (abs(p[2] - z) < 1e-4 && abs(q[2] - z) < 1e-4 && (p[0] - s) * (q[0] - s) <= 0) return lerp(p[1], q[1], (s - p[0]) / (q[0] - p[0] || 1)); } return null; }
export function hinges(y, name, pieces, z, at) { for (const s of at) { const h = edgeAt(pieces, z, s); if (h === null) continue; y.box('body', 'metal', [s, h + .012, z], [.14, .034, .03], '#8d9194', { b: .004 }); y.rod(name, 'metal', [s - .11, h + .012, z], [s + .11, h + .012, z], .02, '#c6cacc', { n: 8 }); } }
