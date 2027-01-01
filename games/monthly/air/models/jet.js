// A workshop for whole planes on top of kit.js: bodies with doors cut into them, wings with everything that moves, canopies, air
// intakes, nozzles, weapons, paint. The ten planes made for the game Squadron (p51, a10, f16, f14, f18, typhoon, su35, su57, b2, sr72)
// are each one short file that says what they look like; this one turns that into a model with the same switches as the F-22's:
//   userData: gear(k) canopy(k) flaps(k) brake(k) stick({ pitch, roll, yaw }) burn(k, seconds) lights(seconds) wheels(angle) sweep(k) (F-14) prop(angle) (P-51)
// A plan is in metres: s behind the tip of the nose, y up, z out from the middle; right side only, the left one is its mirror.
import { THREE, sin, cos, tan, min, max, abs, hypot, sqrt, round, PI, TAU, R, lerp, clamp, step, range, merge, V, grid, curve, foil, C, painter, uvOf, Yard, missile, fins, decal, SIGN, materials, signs, folding, embers, slices, wheel } from './kit.js';
import { tub, mainLeg, noseLeg } from './kit2.js'; import { screens } from './f22.js';
export { THREE, sin, cos, tan, min, max, abs, hypot, sqrt, PI, TAU, R, lerp, clamp, step, range, merge, V, grid, curve, foil, C, wheel, mainLeg, noseLeg };
export const cv = v => (typeof v === 'function' ? v : typeof v === 'number' ? () => v : curve(v));
const pw = (x, n) => Math.sign(x) * abs(x) ** (2 / n), cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// ================ bodies ================
// A cut through a body: yt, ym, yb its top, widest place and bottom, w half its width, nt / nb how boxy it is above / below (2: round), z: how far out its middle is.
// v goes from 0 (on top) over .5 (the side) to 1 (below), for engines on both sides on to 2 (round the inside)
export function oval({ yt, ym, yb, w, nt = 2, nb = 2, z = 0 }) { [yt, ym, yb, w, nt, nb, z] = [yt, ym, yb, w, nt, nb, z].map(cv); return (s, v) => { const c = cos(v * PI), q = sin(v * PI), n = c > 0 ? nt(s) : nb(s), m = ym(s); return [s, m + (c > 0 ? yt(s) - m : m - yb(s)) * pw(c, n), z(s) + w(s) * pw(q, n)]; }; }
// which picture a square of the skin belongs to: seen from above, from below or from the side
export function skin(y, name, n, out, o = {}) {
  const ok = o.pick || (() => true), K = n.slice(1).map((r, i) => r.slice(1).map((_, j) => { const a = n[i][j], b = n[i + 1][j + 1], c = n[i + 1][j], d = n[i][j + 1], m = cross(sub(b, a), sub(d, c)), l = hypot(...m) || 1, w = typeof out === 'function' ? out(a) : out, g = m[0] * w[0] + m[1] * w[1] + m[2] * w[2] > 0 ? 1 : -1; return abs(m[2] / l) > .76 ? 'side' : m[1] * g > 0 ? 'top' : 'bot'; }));
  for (const m of ['top', 'bot', 'side']) if (K.some((r, i) => r.some((k, j) => k === m && ok(i, j)))) y.net(name, 'skin', n, out, { ...o, map: m, pick: (i, j) => K[i][j] === m && ok(i, j) });
}
// at(s, v): its surface, S and V: where its net runs. holes: { door, s: [a, b], v: [a, b], hinge: 0 or 1 (the edge with the smaller or bigger v), deep: [s, y, z], open: angle, map }; bare: { s, v } only leaves the squares away
export function loft(y, { at, S, V: VV = range(0, 1, 20), name = 'body', holes = [], out, one, from, mid }) {
  const q0 = mid || (s => [0, (at(s, 0)[1] + at(s, VV.at(-1) > 1 ? 1 : VV.at(-1))[1]) / 2, at(s, 0)[2] && at(s, 0)[2]]); out ||= p => { const m = q0(p[0]); return [0, p[1] - m[1], p[2] - m[2]]; };
  const SS = merge(S, ...holes.map(h => h.s)), W = merge(VV, ...holes.map(h => h.v)), n = grid(SS, W, (s, v) => (from ? from(s, v) : at(s, v))), inside = (h, i, j) => SS[i] >= h.s[0] - 1e-5 && SS[i + 1] <= h.s[1] + 1e-5 && W[j] >= h.v[0] - 1e-5 && W[j + 1] <= h.v[1] + 1e-5;
  skin(y, name, n, out, { one, pick: (i, j) => !holes.some(h => inside(h, i, j)) });
  for (const h of holes) if (h.door || h.deep) {
    const pick = (i, j) => inside(h, i, j); if (h.deep) y.net(name, 'paint', n, out, { only: true, deep: h.deep, pick, one, backColor: h.color || [.74, .76, .74] });
    if (h.door) { const v = h.v[h.hinge ? 1 : 0], a = at(h.s[0], v), b = at(h.s[1], v), d = sub(b, a), l = hypot(...d); y.part(h.door, a.map((q, k) => (q + b[k]) / 2), d.map(q => q / l)); y.net(h.door, 'skin', n, out, { pick, one, map: h.map || 'side', thick: .03, backColor: [.72, .74, .74] }); y.doors[h.door] = h.open ?? (h.hinge ? 1.4 : -1.4); }
  }
  return at;
}
// where on a body's side a height lies: [s, y, z]
export const beside = (at, s, h, v0 = .02, v1 = .98) => { let a = v0, b = v1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (at(s, m)[1] > h) a = m; else b = m; } return at(s, (a + b) / 2); };

// ================ wings, tails, fins ================
// q: how far along it, from q0 to q1; le(q), te(q): its front and back edge (s); base: [y, z] at q = 0, dir: [y, z] which way it goes; thick: how thick for its depth.
// depth: { c, m }: what is cut off at c is m metres deep all along it, however deep the wing is there
// cuts: { name, q: [a, b], c: where it begins (part of the depth; negative: a slat that long at the front), mix: { p, r, y, f, b } } angles for pitch, roll, yaw, flaps, brake. turn: { name, at (part of the depth), mix }: all of it turns
export function plank(y, o) {
  const { q0, q1, base = [0, 0], dir = [0, 1], one, cuts = [], turn, map = 'top', n = 8, body = 'body', tip = .3, parent = null, depth } = o, rem = depth ? (c, q) => { const f = max(.25, 1 - depth.m / (te(q) - le(q))); return c < depth.c ? c / depth.c * f : f + (c - depth.c) / (1 - depth.c) * (1 - f); } : c => c, le = cv(o.le), te = cv(o.te), th = cv(o.thick ?? .045), bend = cv(o.bend ?? 0), N = [dir[1], -dir[0]], rim = o.round ?? .05;
  const Q = merge(range(q0, q1 - rim, n), [q1], ...(o.kinks ? [o.kinks] : []), ...cuts.map(c => c.q)), C0 = [0, .006, .02, .05, .1, .18, .28, .4, .52, .64, .76, .86, .94, 1], K = merge(C0, cuts.map(c => (c.c < 0 ? -c.c : c.c)));
  const on = (c, q, up) => { const a = le(q), d = te(q) - a, e = rem(c, q), h = (up ? 1 : -1) * foil(e) * d * th(q) * .5 * (q > q1 - rim + 1e-4 ? tip : 1) + bend(q); return [a + d * e, base[0] + dir[0] * q + N[0] * h, base[1] + dir[1] * q + N[1] * h]; }, up = [0, N[0], N[1]];
  const A = grid(K, Q, (c, q) => on(c, q, true)), B = grid(K, Q, (c, q) => on(c, q, false)), isIn = (t, i, j) => Q[j] >= t.q[0] - 1e-5 && Q[j + 1] <= t.q[1] + 1e-5 && (t.c < 0 ? K[i + 1] <= -t.c + 1e-5 : K[i] >= t.c - 1e-5), fin = map === 'fin' || map === 'fin2';
  const uv = fin ? p => [p[0], (p[1] - base[0]) * dir[0] + (p[2] - base[1]) * dir[1] + (o.lift || 0)] : undefined, main = turn ? turn.name : body, L = { one, map, map2: fin ? map : 'bot', uv, wallColor: o.wall || [.2, .21, .22] };
  if (turn) { const a = on(turn.at, q0, true), b = on(turn.at, q0, false); y.part(turn.name, a.map((v, k) => (v + b[k]) / 2), [turn.lean || 0, dir[0], dir[1]], parent); y.mix[turn.name] = turn.mix; }
  y.leaf(main, A, B, up, { ...L, pick: (i, j) => !cuts.some(t => isIn(t, i, j)) });
  for (const t of cuts) { const c = abs(t.c), P = q => on(c, q, true).map((v, k) => (v + on(c, q, false)[k]) / 2), a = P(t.q[0]), b = P(t.q[1]), d = sub(b, a), l = hypot(...d); y.part(t.name, a.map((v, k) => (v + b[k]) / 2), d.map(v => v / l), t.parent ?? (turn ? turn.name : parent)); y.mix[t.name] = t.mix; y.leaf(t.name, A, B, up, { ...L, pick: (i, j) => isIn(t, i, j) }); }
  y.planks.push({ map, le, te, q0, q1, cuts, off: fin ? (o.lift || 0) : base[1], k: fin ? 1 : dir[1], plain: o.plain, band: o.band ?? .1, rem }); return on;
}

// ================ cockpit ================
// s0, s1: front and back end of the glass; rail(s), half(s), top(s): its foot, half its width, its height; bow: where the windscreen ends; frames: more frames; shut: the part that opens ends here
export function bubble(y, { s0, s1, rail, half, top, bow, frames = [], p = 2.2, hinge, axis = [0, 0, 1], open = .7, slide, color = [.3, .32, .34], n = 22, fw = .035, lip = .9, parent = null }) {
  [rail, half, top] = [rail, half, top].map(cv); const S = merge(range(s0, s1, n), [bow - fw, bow + fw], ...frames.map(f => [f - fw, f + fw])), T = merge(range(0, 1, 12), [lip]), at = (s, v) => { const a = v * PI / 2; return [s, rail(s) + (top(s) - rail(s)) * pw(cos(a), p), half(s) * pw(sin(a), p)]; }, g = grid(S, T, at), out = q => [0, q[1] - rail(q[0]) + .05, q[2]], isF = (i, j) => T[j] >= lip - 1e-5 || i === 0 || [bow, ...frames].some(f => S[i] >= f - fw - 1e-5 && S[i + 1] <= f + fw + 1e-5), back = i => S[i] >= bow - 1e-5;
  y.part('canopy', hinge || [s1, rail(s1), 0], axis, parent); y.canopy = { open, slide };
  for (const [nm, w] of [['body', i => !back(i)], ['canopy', back]]) { y.net(nm, 'canopy', g, out, { pick: (i, j) => w(i) && !isF(i, j), color: [1, 1, 1] }); y.net(nm, 'paint', g, out, { pick: (i, j) => w(i) && isF(i, j), color, thick: .022, backColor: [.1, .105, .11] }); }
  return at;
}
// d: how far it stands from the F-22's place (s, y); v: where the body was cut open for it; from and to come from d
export const pit = (y, at, v, d, { pilot, start, end, second, ...o } = {}) => { const from = 4.31 + d[0], to = 5.74 + d[0]; tub(y, { d, from, to, start: start ?? from - .5, end: end ?? to + .4, floor: -.27 + d[1], rise: .12, sill: s => at(s, v)[1] - .006, half: s => max(.02, at(s, v)[2] - .004), pane: [4.14 + d[0], .52 + d[1], 4.3 + d[0], .9 + d[1]], pilot, ...o }); if (second && y.parts.has('pilot')) { y.parts.set('pilot2', y.parts.get('pilot')); y.parts.delete('pilot'); } };

// ================ air intakes, fans, nozzles ================
// lip: points round its mouth (a closed ring, or half of one with one: true); to: how far in it goes [s, y, z], k: how big it still is there
export function duct(y, lip, { to, k = .75, thick = .05, one, fan: r, name = 'body', edge = [.62, .65, .68], dark = [.055, .058, .06], n = 6 }) {
  const G = [0, 1, 2].map(i => lip.reduce((a, p) => a + p[i], 0) / lip.length); if (one) G[2] = 0; const inn = lip.map(p => { const d = sub(G, p), l = hypot(d[1], d[2]) || 1; return [p[0] + thick * .4, p[1] + d[1] / l * thick, one && abs(p[2]) < 1e-4 ? 0 : p[2] + d[2] / l * thick]; });
  const out = p => [0, G[1] - p[1], G[2] - p[2]]; y.net(name, 'paint', [lip, inn], [-1, 0, 0], { one: false, color: edge });
  const N = range(0, 1, n).map(q => inn.map(p => { const e = step(0, 1, q), c = [G[0] + to[0], G[1] + to[1], G[2] + to[2]], f = [c[0], c[1] + (p[1] - G[1]) * k, c[2] + (p[2] - G[2]) * k]; return [lerp(p[0], f[0], q), lerp(p[1], f[1], e), lerp(p[2], f[2], e)]; }));
  const s0 = min(...inn.map(p => p[0])); y.net(name, 'paint', N, out, { color: p => { const q = clamp((p[0] - s0) / to[0]); return edge.map((c, i) => lerp(c * .8, dark[i], step(0, .55, q))); } }); if (r) fan(y, [G[0] + to[0] - .05, G[1] + to[1], G[2] + to[2]], r, name, one); else y.net(name, 'paint', [N.at(-1), N.at(-1).map(() => [G[0] + to[0], G[1] + to[1], G[2] + to[2]])], [-1, 0, 0], { color: [.02, .02, .022] });
}
export function fan(y, [s, h, z], r, name = 'body', one = false, n = 20) { y.net(name, 'metal', grid([.22, .6, 1], range(0, TAU, n * 2), (q, a, i, j) => [s + (j % 2 ? .05 : 0), h + cos(a + q * .5) * r * q, z + sin(a + q * .5) * r * q]), [-1, 0, 0], { one, color: p => { const q = hypot(p[1] - h, p[2] - z) / r; return [.1 + .12 * q, .105 + .12 * q, .11 + .12 * q]; } }); y.lathe(name, 'metal', [s + .04, h, z], [-1, 0, 0], [[0, r * .24], [r * .2, r * .2], [r * .42, r * .1], [r * .5, 0]], '#5b6064', { one, n: 18 }); }
// c: the middle of its front ring, r0, r1: its width in front and at its end, L: its length, n: its petals. cold: no afterburner
export function nozzle(y, { c, r0, r1, L, n = 15, one = false, hot = ['#5d5650', '#6e665e'], cold, flame = 4.5, deep = .9, name = one ? 'noz' : 'noz*' }) {
  const [s, h, z] = c, A = range(0, TAU, n * 4), ring = (x, r) => (q, a, i, j) => { const e = j % 4 === 0 ? -.03 : 0; return [s + x(q, j), h + cos(a) * r(q) * (1 + e), z + sin(a) * r(q) * (1 + e)]; }, kc = hot.map(v => new THREE.Color(v).toArray()), end = j => (j % 4 === 0 ? -.05 : j % 4 === 2 ? .02 : 0) * r0 * 1.6;
  y.part(name, c, [0, 0, 1]); const O = grid([0, .2, .45, .75, 1], A, ring((q, j) => q * L + (q === 1 ? end(j) : 0), q => lerp(r0, r1, q ** 1.35))), I = grid([1, .6, .2, 0], A, ring((q, j) => lerp(-deep * .4, L, q) + (q === 1 ? end(j) : 0), q => (q === 1 ? r1 : lerp(r0 * .6, r1 * .95, q))));
  for (let j = 0; j < n; j++) y.net(name, 'metal', O, p => [0, p[1] - h, p[2] - z], { one, pick: (_, k) => (k >> 2) === j, color: kc[j % 2] }); y.net(name, 'metal', I, p => [0, h - p[1], z - p[2]], { one, color: p => { const q = clamp((p[0] - s) / L); return [.1 + .22 * q, .095 + .19 * q, .09 + .17 * q]; } });
  y.net(name, 'metal', grid([0, 1], A, (q, a) => [s - deep * .4, h + cos(a) * r0 * .62 * q, z + sin(a) * r0 * .62 * q]), [1, 0, 0], { one, color: [.05, .048, .046] });
  if (!cold) { embers(y, name, [s - deep * .4 + .02, h, z], r0 * .06, r0 * .6, { one }); const f = one ? 'flame' : 'flame*'; y.part(f, [s + L * .5, h, z], [0, 0, 1]); slices(y, f, s + L * .5, s + L + flame, q => { const r = r1 * .92 * lerp(1, .14, q ** .8) * (1 + .1 * sin(q * 16)); return [r, r]; }, h, z, { one }); }
  y.jets.push({ c: [s + L, h, z], r: r1, one, name });
}

// ================ more legs, and the hole in a wing above them ================
// a nose leg with two wheels side by side
export function twinNose(y, a, ax, R0, wide, gap = .17, rear = 1) {
  const w = C.white, L = 'noseGear', one = { one: true }, on = t => a.map((v, i) => lerp(v, ax[i], t)); y.part(L, a, [0, 0, 1]); y.rod(L, 'paint', on(-.03), on(.6), .075, w, { n: 20, ...one }); y.rod(L, 'paint', on(.53), on(.61), .09, w, { n: 20, ...one }); y.rod(L, 'metal', on(.58), on(.98), .05, '#d5d9db', { n: 18, ...one }); y.rod(L, 'metal', [ax[0], ax[1], 0], [ax[0], ax[1], gap + wide * .5], .04, '#8d9194', { n: 14 });
  y.rod(L, 'paint', on(.42), [a[0] + rear * (a[1] - ax[1]) * .55, a[1] - .03, .1], .03, w, { n: 10 }); y.rod(L, 'paint', [a[0], a[1], -.2], [a[0], a[1], .2], .05, '#b9bcb9', { n: 14, ...one }); const b = on(.55), c = on(.95), k = [b[0] + .22, (b[1] + c[1]) / 2, 0]; for (const [u, v] of [[b, k], [k, c]]) y.rod(L, 'paint', [u[0], u[1], .035], [v[0], v[1], .035], .018, w, { n: 8 });
  for (const t of [.26, .44]) { const q = on(t); y.lathe(L, 'paint', [q[0] - .07, q[1], 0], [-1, 0, 0], [[-.05, .02], [0, .06], [.05, .078], [.065, .078]], '#b9bcb9', { n: 20, ...one }); y.lathe(L, 'lamp', [q[0] - .07, q[1], 0], [-1, 0, 0], [[.055, .072], [.062, .04], [.064, 0]], '#ffffff', { n: 20, ...one }); }
  y.part('noseWheel', [ax[0], ax[1], 0], [0, 0, 1], L); wheel(y, 'noseWheel', [ax[0], ax[1], gap], R0, wide, 1);
}
// the open well on a wing's underside; only there while the wheels are out
export function well(y, on, [s0, s1], [q0, q1], le, te) { [le, te] = [cv(le), cv(te)]; if (!y.parts.has('wellR')) y.part('well*'); const P = (s, q, d) => { const c = (s - le(q)) / (te(q) - le(q)), p = on(clamp(c), q, false); return [p[0], p[1] - d, p[2]]; }; y.net('well*', 'paint', grid(range(s0, s1, 6), range(q0, q1, 6), (s, q) => P(s, q, .006)), [0, -1, 0], { color: [.07, .075, .08] }); for (let i = 1; i < 4; i++) y.net('well*', 'paint', grid([0, 1], range(q0 + .02, q1 - .02, 4), (k, q) => P(lerp(s0, s1, i / 4) + k * .04, q, .01)), [0, -1, 0], { color: [.3, .31, .31] }); }

// ================ weapons ================
// arm(y, 'aim9', 'arm1*', [s, y, z]): hangs one on both sides (or one: true in the middle); s is its tip
export function arm(y, kind, name, [s, h, z], one = false) {
  const at = [s, h, z], grey = '#c3c8ca', F = (pts, r, t, c = grey) => fins(y, name, at, pts, r, t, c, one), M = (L, r, bands, seeker) => missile(y, name, at, L, r, bands, seeker, one), cone = (a, b, r0, r1, c) => y.rod(name, 'paint', [s + a, h, z], [s + b, h, z], r0, c, { one, n: 16, r2: r1 }); y.part(name, at);
  if (kind === 'aim9') { M(3, .064, [[.55, '#3f4a52'], [1.25, '#c9a03a'], [2.2, '#6d5a33']], true); cone(0, .09, .012, .045, '#20252a'); F([[.62, 0], [.84, .15], [.94, .15], [.98, 0]], .064, PI / 4); F([[2.5, 0], [2.78, .2], [3, .2], [3, 0]], .064, PI / 4); }
  else if (kind === 'aim120' || kind === 'meteor') { M(3.66, .089, [[1, '#3f4a52'], [1.5, '#c9a03a'], [2.5, '#6d5a33']]); F(kind === 'meteor' ? [[3.3, 0], [3.42, .17], [3.6, .17], [3.64, 0]] : [[1.62, 0], [1.95, .17], [2.02, .17], [2.06, 0]], .089, PI / 4); if (kind === 'meteor') for (const q of [-1, 1]) y.box(name, 'paint', [s + 2.9, h - .09, z + q * .075], [1.5, .09, .07], '#b6bbbe', { one, b: .02 }); else F([[3.3, 0], [3.4, .17], [3.6, .17], [3.64, 0]], .089, PI / 4); }
  else if (kind === 'aim54') { M(4, .19, [[.95, '#8e9498'], [1.9, '#c9a03a'], [2.9, '#6d5a33']]); F([[1.55, 0], [2.7, .27], [2.86, .27], [2.9, 0]], .19, PI / 4); F([[3.5, 0], [3.64, .26], [3.9, .26], [3.96, 0]], .19, PI / 4); }
  else if (kind === 'r73') { M(2.9, .085, [[.5, '#4a5258'], [1.2, '#b5352b']], true); F([[.3, 0], [.4, .1], [.5, .1], [.52, 0]], .085, PI / 4); F([[.62, 0], [.86, .17], [.96, .17], [1, 0]], .085, PI / 4); F([[2.3, 0], [2.52, .21], [2.84, .21], [2.86, 0]], .085, PI / 4); }
  else if (kind === 'r77') { M(3.6, .1, [[1, '#4a5258'], [1.9, '#b5352b']]); F([[1.4, 0], [1.6, .1], [2.5, .1], [2.6, 0]], .1, PI / 4); for (let i = 0; i < 4; i++) y.box(name, 'paint', [s + 3.35, h + sin(PI / 4 + i * PI / 2) * .2, z + cos(PI / 4 + i * PI / 2) * .2], [.05, .2, .2], '#8d9498', { one, b: .002, turn: [PI / 4, 0, 0] }); }
  else if (kind === 'agm65') { M(2.5, .15, [[.8, '#4a5258'], [1.6, '#c9a03a']]); cone(0, .2, .06, .12, '#2a3036'); F([[.9, 0], [2.2, .2], [2.3, .2], [2.3, 0]], .15, PI / 4, '#dfe2e0'); F([[2.32, 0], [2.36, .2], [2.48, .2], [2.5, 0]], .15, PI / 4, '#dfe2e0'); }
  else if (kind === 'bomb') { y.lathe(name, 'paint', at, [1, 0, 0], [[0, 0], [.04, .03], [.25, .1], [.55, .137], [1.2, .137], [1.7, .1], [2.1, .05], [2.15, 0]], '#4d5a41', { one, n: 22 }); y.rod(name, 'paint', [s + .5, h, z], [s + .55, h, z], .139, '#c9a03a', { one, n: 22 }); F([[1.6, -.03], [1.85, .1], [2.2, .1], [2.2, -.05]], .09, PI / 4, '#4d5a41'); }
  else if (kind === 'tank') y.lathe(name, 'paint', at, [1, 0, 0], [[0, 0], [.12, .08], [.6, .22], [1.4, .32], [2.4, .34], [3.4, .31], [4.4, .18], [5, .05], [5.05, 0]], '#9aa1a6', { one, n: 26 });
  if (kind !== 'tank') y.arms.push({ name, kind, at, one });
}
// a pylon under the wing: pts [s, y] of its outline, between z - w and z + w; rail: a rail a missile slides off, at the wing's tip or under a pylon
export const pylon = (y, pts, z, w = .05, c = '#8b9298') => y.slab('body', 'paint', pts, z - w, z + w, c);
export const rail = (y, [s, h, z], L = 2.6, c = '#7d8489') => y.box('body', 'paint', [s + L / 2, h, z], [L, .09, .1], c, { b: .02 });

// ================ a propeller ================
export function propeller(y, [s, h, z], r, n, hub, c = '#1b1d1f') {
  y.part('prop', [s, h, z], [1, 0, 0]); y.lathe('prop', 'paint', [s, h, z], [-1, 0, 0], hub, y.spinner || '#b5352b', { one: true, n: 32 });
  for (let i = 0; i < n; i++) { const a = i / n * TAU, P = (q, e, f) => { const w = .05 + .115 * step(.05, .3, q) * (1 - .45 * step(.75, 1, q)), t = lerp(.95, .36, q), k = (e - .5) * 2 * w, d = (f ? 1 : -1) * .02 * (1 - q * .6) * (1 - (2 * e - 1) ** 2), u = k * cos(t) - d * sin(t), v = k * sin(t) + d * cos(t), b = q * r; return [s - .1 + v, h + cos(a) * b - sin(a) * u, z + sin(a) * b + cos(a) * u]; }, Q = range(.08, 1, 9), E = range(0, 1, 5), tipC = q => (hypot(q[1] - h, q[2] - z) > r * .9 ? [.78, .6, .1] : new THREE.Color(c).toArray());
    y.net('prop', 'paint', grid(Q, E, (q, e) => P(q, e, true)), [1, 0, 0], { one: true, color: tipC }); y.net('prop', 'paint', grid(Q, E, (q, e) => P(q, e, false)), [-1, 0, 0], { one: true, color: tipC }); }
}

// ================ paint ================
const layout = ({ len, half, side: [hi, lo], fin: [f0, f1, s0 = 0] }) => { const px = Math.floor(min(4060 / len, 4060 / (half * 2 + (hi - lo) + (f1 - f0) + .2))), g = .05 * px, a = half * px + g, b = a * 2, c = b + (hi - lo) * px + g; return { px, maps: { top: [0, 0, 0], bot: [0, a, 0], side: [0, b, -hi], fin: [-s0 * px, c, f0], noz: [4040 - 1, 4040, 0] } }; };
function pictures(sp, y, { px, maps }, detail) {
  const P = painter(detail, { px, maps, paint: sp.paint, sweep: tan((sp.sweep ?? 40) * R) }), { C: cx, at, line, fill, tint, soft, zig, door, grain, rnd } = P, { len, half, side: [hi, lo], fin: [f0, f1, s0 = 0] } = sp.map, pt = sp.paint, rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const wide = { top: [0, 0, len, half], bot: [0, 0, len, half], side: [0, -hi, len, -lo], fin: [s0, f0, len, f1] }; at('bot'); fill(rect(0, 0, len, half + .04), pt.under || pt.light);
  at('side'); if (pt.under) { const m = sp.line ?? 0, g = cx.createLinearGradient(0, -m - .18, 0, -m + .18); g.addColorStop(0, pt.light); g.addColorStop(1, pt.under); cx.fillStyle = g; cx.fillRect(0, -hi, len, hi - lo); }
  sp.camo?.(P, wide);
  for (const m in wide) { const [x0, y0, x1, y1] = wide[m], k = (x1 - x0) * (y1 - y0); at(m); grain(x0, x1, y0, y1, k * 9 * max(.4, detail)); for (let i = 0; i < k / 5; i++) soft(lerp(x0, x1, rnd()), lerp(y0, y1, rnd()), .4 + rnd() * 1.1, .12 + rnd() * .4, rnd() < .5 ? '#b9c0c4' : '#4a5158', .09); }
  for (const m in wide) { const [x0, y0, x1, y1] = wide[m]; at(m); if (m === 'fin') continue; for (const [s, a = .6] of y.frames) line([[s, m === 'side' ? y0 : 0], [s, m === 'side' ? y1 : sp.inner ?? 1.2]], .009, a); for (const b of (m === 'side' ? sp.belts?.side : sp.belts?.[m] || sp.belts?.top) || []) line([[b[0], b[2] ?? b[1]], [b[3] ?? len, b[1]]].map(([x, v]) => [x, m === 'side' ? -v : v]), .008, .45); for (let i = 0; i < (sp.hatches ?? 16); i++) { const x = lerp(x0 + 1.5, x1 - 2, rnd()), v = m === 'side' ? lerp(y0 + .3, y1 - .3, rnd()) : rnd() * (sp.inner ?? 1.2) * .8, w = .18 + rnd() * .45, h = .12 + rnd() * .2; door(x, x + w, v, v + h); } }
  for (const k of y.planks) {
    const { le, te, q0, q1, cuts, off, k: kk, map, plain, band, rem } = k, b = q => off + q * kk, X = (c, q) => lerp(le(q), te(q), rem(c, q)), run = (c, a, d, e = 0) => range(a, d, 8).map(q => [X(c, q) + e, b(q)]), inCut = (c, q) => cuts.some(t => q > t.q[0] + 1e-4 && q < t.q[1] - 1e-4 && (t.c < 0 ? c < -t.c : c > t.c));
    for (const m of map === 'top' ? ['top', 'bot'] : [map]) { at(m); if (band) { const e = pt.edge; if (e) { cx.globalAlpha = .8; fill([...run(0, q0, q1, -.03), ...range(q1, q0, 8).map(q => [le(q) + min(band, (te(q) - le(q)) * .12), b(q)])], e); cx.globalAlpha = 1; } line(range(q0, q1, 8).map(q => [le(q) + min(band, (te(q) - le(q)) * .12), b(q)]), .007, .4); }
      if (!plain) { for (const c of [.24, .46, .66]) { for (const [a, d] of (() => { const o = []; let s = null; for (const q of range(q0, q1, 40)) { const h = inCut(c, q); if (!h && s === null) s = q; if (h && s !== null) { o.push([s, q]); s = null; } } if (s !== null) o.push([s, q1]); return o; })()) if (d - a > .1) line(run(c, a, d), .008, .5); }
        const n = max(1, round((q1 - q0) / 1.05)); for (let i = 1; i < n; i++) { const q = lerp(q0, q1, i / n), lo2 = max(.02, ...cuts.filter(t => t.c < 0 && q > t.q[0] && q < t.q[1]).map(t => -t.c)), hi2 = min(.98, ...cuts.filter(t => t.c > 0 && q > t.q[0] && q < t.q[1]).map(t => t.c)); line(zig([X(lo2, q), b(q)], [X(hi2, q), b(q)], max(1, round((te(q) - le(q)) * .8)), .05), .008, .5); if (rnd() < .8) { const c = .3 + rnd() * .25, x = X(c, q + .2); door(x, x + .3, b(q + .12), b(q + .34)); } } }
      for (const t of cuts) { const c = abs(t.c), [a, d] = t.q; line(run(c, a, d), .018, .9); for (const q of [a, d]) line(t.c < 0 ? [[X(0, q), b(q)], [X(c, q), b(q)]] : [[X(c, q), b(q)], [X(1, q), b(q)]], .014, .85); tint([...run(c, a, d), ...run(t.c < 0 ? 0 : 1, a, d).reverse()], (rnd() - .5) * .1); } }
  }
  for (const j of y.jets) { const [s, h, z] = j.c; at('side'); soft(s - 1.3, -h, 1.2, j.r * 1.1, '#4a443e', .35); at('top'); soft(s - 1.2, z, 1.2, j.r * 1.2, '#4a443e', .3); at('bot'); soft(s - 1.2, z, 1.3, j.r * 1.2, '#4a443e', .35); }
  sp.draw?.(P, wide); { const c = cx.getTransform(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(P.N - 24, P.N - 24, 24, 24); cx.setTransform(c); } return P.done();
}
// patches of a second colour over the whole plane, soft or hard; each: [map, points] in metres of that picture
export const patches = (list, c, a = 1) => P => { for (const [m, p] of list) { P.at(m); P.fill(p, c, a); } };

// ================ words and signs ================
// on: 'side' (body, s and y), a wing's or fin's function from plank(); key: star, code, serial, rescue, intake, step
export function mark(y, key, on, [s, h], [w, t], o = {}) {
  const put = decal(y, SIGN), nm = o.name || 'body'; for (const g of o.one ? [1] : [1, -1]) { const d = -g;
    if (o.side) put(nm, 'sign', key, (a, b) => { const p = beside(o.side, s + a * d, h + b); return p; }, w, t, 6, 4, g, p => [0, .05, o.flip ? -1 : 1]);
    else { const { le, te, up = true, inv } = o, L = cv(le), E = cv(te), n = on(.5, h, true), m = on(.5, h, false), N = sub(up ? n : m, up ? m : n); put(nm, 'sign', key, (a, b) => { const q = o.stand ? h + b : h + a * (o.turn || 1), x = o.stand ? s + a * (inv ? -d : d) : s - b, c = (x - L(q)) / (E(q) - L(q)); return on(clamp(c, .001, .999), q, up); }, w, t, 6, 4, g, () => N); } }
}

// ================ put together ================
export function jet(sp) {
  return ({ detail = 1, pilot = true, code = sp.code || 'FX' } = {}) => {
    const lay = layout(sp.map), y = new Yard(sp.mid, uvOf(lay.maps, lay.px)); Object.assign(y, { mix: {}, planks: [], doors: {}, arms: [], jets: [], frames: (sp.frames || []).map(f => (Array.isArray(f) ? f : [f])), spinner: sp.spinner }); sp.build(y, { pilot });
    const { map, bump } = pictures(sp, y, lay, detail), sign = signs(code, detail, sp.unit || 'AF', sp.serial || '27-001', sp.ink || '#272d32', sp.own), shown = screens(), clock = { value: 0 }, heat = { value: 0 }, M = materials({ map, bump, sign, shown, clock, heat });
    M.canopy.color.set(sp.glass || '#5d6a70'); M.canopy.opacity = sp.clear ?? .34; if (!sp.glass) M.canopy.specularColor.set('#ffffff'); M.skin.metalness = sp.shine ?? .2; M.skin.roughness = sp.rough ?? .56;
    const [root, parts] = y.build(M); root.name = sp.name; const G = sp.gear || {}, st = { gear: 1, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0 }, W = ([s, h, z], g = 1) => new THREE.Vector3(z * g, h, s - sp.mid), turn = (n, a) => { for (const p of parts[n] ? [n] : [n + 'R', n + 'L']) parts[p]?.quaternion.setFromAxisAngle(parts[p].userData.axis, a); };
    const fold = G.main?.to && parts.wheelR ? folding(parts, W(G.main.to).toArray(), G.main.tilt || 0, G.main.spin || 0) : null, legs = ['gearR', 'gearL', 'noseGear', 'gear2R', 'gear2L', 'wellR', 'wellL'].filter(n => parts[n]), noseAt = parts.noseGear?.position.clone();
    const controls = () => { for (const k in y.mix) { const m = y.mix[k], two = k.endsWith('*'), nm = k.replace('*', ''); for (const [q, g] of two ? [['R', 1], ['L', -1]] : [['', 1]]) parts[nm + q].quaternion.setFromAxisAngle(parts[nm + q].userData.axis, clamp((m.p || 0) * st.pitch + (m.r || 0) * st.roll * g + (m.y || 0) * st.yaw * g + (m.f || 0) * st.flaps + (m.b || 0) * st.brake, -1.2, 1.2)); } };
    const U = Object.assign(root.userData, { parts, materials: M, mid: sp.mid, ground: sp.ground, sit: sp.sit || 0, stand: sp.sit ? -(sp.ground * cos(sp.sit) - (sp.legs - sp.mid) * sin(sp.sit)) : -sp.ground, size: sp.size, eye: W(sp.eye || [5, 1, 0]), engines: y.jets.flatMap(j => (j.one ? [1] : [1, -1]).map(g => W(j.c, g))), jets: y.jets.flatMap(j => (j.one ? [1] : [1, -1]).map(g => ({ at: W(j.c, g).toArray(), r: j.r, part: j.name.replace('*', g > 0 ? 'R' : 'L') }))), arms: y.arms.flatMap(a => (a.one ? [1] : [1, -1]).map(g => ({ part: a.name.replace('*', g > 0 ? 'R' : 'L'), kind: a.kind, at: W(a.at, g).toArray() }))), gun: W(sp.gun || [1, 0, 0]).toArray(), guns: sp.guns ? sp.guns.flatMap(q => [W(q).toArray(), W(q, -1).toArray()]) : null, mix: y.mix,
      gear(k) { st.gear = k = clamp(k); const d = step(0, .22, k), g = step(.2, 1, k); for (const n in y.doors) turn(n.replace('*', ''), y.doors[n] * d); if (fold) fold(1 - g); else if (G.main) { turn('gear', (1 - g) * G.main.swing); } if (parts.gear2R) turn('gear2', (1 - g) * (G.rear?.swing || 1.5)); if (parts.noseGear) { turn('noseGear', (1 - g) * (G.nose?.swing ?? 1.7)); parts.noseGear.position.copy(noseAt).add(V(...(G.nose?.lift || [0, 0, 0]).map(v => v * (1 - g)))); } for (const n of legs) parts[n].visible = k > .02 || !!G.keep?.includes(n); G.more?.(parts, k, turn); return this; },
      canopy(k) { const c = y.canopy; if (c && parts.canopy) { k = step(0, 1, k); if (c.slide) parts.canopy.position.copy(parts.canopy.userData.rest).add(V(...c.slide).multiplyScalar(k)); else turn('canopy', k * c.open); } return this; }, flaps(k) { st.flaps = clamp(k); controls(); return this; }, brake(k) { st.brake = clamp(k); controls(); return this; }, stick({ pitch = st.pitch, roll = st.roll, yaw = st.yaw } = {}) { Object.assign(st, { pitch, roll, yaw }); controls(); return this; },
      burn(k, seconds = 0) { heat.value = clamp(k); clock.value = seconds; M.glow.emissiveIntensity = k * 2.6; for (const n of ['flameR', 'flameL', 'flame']) if (parts[n]) { parts[n].visible = k > .01; parts[n].scale.z = .55 + .45 * k; } for (const n of ['nozR', 'nozL', 'noz']) parts[n]?.scale.set(1 + .1 * k, 1 + .1 * k, 1); return this; }, nozzles() { return this; }, bays() { return this; }, sidebays() { return this; }, wings() { return this; }, hook() { return this; },
      lights(seconds, on = true) { const f = seconds % 1.3; M.red.emissiveIntensity = M.green.emissiveIntensity = on ? 3 : 0; M.white.emissiveIntensity = on && (f < .07 || (f > .16 && f < .23)) ? 9 : 0; M.strip.emissiveIntensity = on ? .55 : 0; M.lamp.emissiveIntensity = on && st.gear > .5 ? 4 : 0; return this; }, wheels(a) { turn('wheel', a); turn('noseWheel', a); return this; }, prop(a) { turn('prop', a); return this; }, sweep(k) { sp.sweepTo?.(parts, clamp(k), turn); return this; },
      dispose() { root.traverse(o => o.geometry?.dispose()); for (const m of Object.values(M)) m.dispose(); for (const t of [map, bump, sign, shown]) t.dispose(); } });
    U.gear(1).canopy(0).stick().burn(0).sweep(0); return root;
  };
}
// a light on the skin
export const lamp = (y, m, [s, h, z], one = false, r = [.1, .03, .035], name = 'body') => { const c = { red: '#8a2b22', green: '#1d6b43', white: '#c8ccce' }; if (m === 'sides') for (const [g, k] of [[-1, 'red'], [1, 'green']]) y.put(name.replace('*', g > 0 ? 'R' : 'L'), k, new THREE.SphereGeometry(1, 12, 8).scale(...r), c[k], { at: [s, h, z * g], one: true }); else y.put(name, m, new THREE.SphereGeometry(1, 12, 8).scale(...r), c[m], { at: [s, h, z], one }); };
