// Sand Kingdom: what you hold in your hand, the pictures for the windows, and a castle that shows what is possible
import * as R from './rules.js';
import { N, at, ci, cj } from './shore.js';
import { CASTLE, KEEPS } from './castle.js';
import { BASE, HEAD } from './machines.js';
import { FOE } from './foes.js';
import { PROP } from './props.js';
const { PI } = Math, WD = { of: 'wood', two: '#8a6238', cut: 0.3, solid: false }, G = { of: 'gloss', solid: false };
export const HAND = {   // (they stand upright, the hand holds them at 0 0 0)
  spade: b => { b.cyl(0, 0.1, 0, 0.17, 2.6, '#c98f55', { ...WD, n: 9 }); b.cyl(0, 1.5, 0, 0.21, 0.5, '#c5452f', { ...G, n: 10 }); b.at(0, -1.9, 0, { rx: 0.12 }, q => { q.box(0, 0.35, 0, 1.25, 1.5, 0.16, '#d8573c', { of: 'gloss', cut: 0.3, solid: false }); q.box(0, 0.35, 0.09, 0.9, 1.1, 0.05, '#b9402a', { of: 'gloss', cut: 0.2, solid: false }); q.cyl(0, 1.2, 0.02, 0.24, 0.5, '#c5452f', { ...G, n: 10 }); q.box(0, -0.48, 0, 1.02, 0.26, 0.1, '#e9a08d', { of: 'gloss', cut: 0.3, solid: false }); }); },
  mold: b => { b.lathe(0, -0.7, 0, [[0, 0], [0.62, 0], [0.72, 0.1], [0.98, 1.5], [1.08, 1.52], [1.08, 1.66], [0.92, 1.66], [0.84, 1.5], [0.6, 0.2], [0, 0.2]], '#3f8fc0', { of: 'gloss', n: 14, solid: false }); for (let i = 0; i < 4; i++) b.at(0, 0, 0, { ry: i * PI / 2 }, q => q.box(0, -0.62, 0.74, 0.5, 0.3, 0.3, '#3f8fc0', { of: 'gloss', cut: 0.2, solid: false })); b.tube([[-1.0, 0.9, 0], [-0.8, 1.7, 0], [0, 2.1, 0], [0.8, 1.7, 0], [1.0, 0.9, 0]], 0.09, '#f2efe6', { of: 'gloss', solid: false }); },
  sling: b => { b.cyl(0, -0.5, 0, 0.2, 1.7, '#a8764a', { ...WD, n: 8 }); for (const s of [-1, 1]) { b.tube([[0, 0.25, 0], [s * 0.42, 0.75, 0], [s * 0.6, 1.5, 0]], 0.17, '#a8764a', WD); b.ring(s * 0.59, 1.28, 0, 0.19, '#5b3a22', { solid: false, t: 0.06, rx: PI / 2 }); b.tube([[s * 0.6, 1.28, 0.05], [s * 0.42, 1.15, 0.7], [s * 0.16, 1.05, 1.1]], 0.055, '#c5452f', { solid: false }); } b.box(0, 1.05, 1.15, 0.42, 0.34, 0.1, '#5b3a22', { cut: 0.4, solid: false }); b.ball(0, 1.06, 1.0, 0.2, 0.19, 0.2, '#b8b0a2', { of: 'stone', solid: false }); },
  balloon: b => { b.ball(0, 0, 0, 0.92, 0.98, 0.92, '#4b97c9', { of: 'gloss', n: 14, solid: false }); b.ball(-0.32, 0.4, 0.55, 0.2, 0.26, 0.12, '#dff2fb', { solid: false }); b.cyl(0, 1.0, 0, 0.13, 0.24, '#3f86b8', { of: 'gloss', r1: 0.24, solid: false }); },
};
// an animal for its picture: its parts stand still, a bird has its wings folded
const animal = k => b => { for (const p of FOE[k](null) || []) { const [x, y, z] = p.at || [0, 0, 0]; if (p.mode === 3) b.at(x, y, z, { rz: p.amp > 0 ? -1.3 : 1.3, s: 0.62 }, q => q.at(-x, -y, -z, {}, p.make)); else p.make(b); } };
export const PICS = {
  wall: b => { for (let i = -1; i < 2; i++) b.at(0, 0, i * 5, {}, q => CASTLE.wall_s(q, 0)); }, wall1: b => { for (let i = -1; i < 2; i++) b.at(0, 0, i * 5, {}, q => CASTLE.wall_s(q, 1)); }, tower: b => CASTLE.tower(b, 0), gate: b => { CASTLE.gate(b, 0); b.at(-1.24, 0, 0, { ry: 0.5 }, q => q.at(1.24, 0, 0, {}, e => CASTLE.door(e, 0))); }, steps: b => CASTLE.steps(b, 0), fence: b => { for (let i = 0; i < 2; i++) b.at(0, 0, i * 5, {}, q => CASTLE.fence_s(q, 0)); },
  ...Object.fromEntries(['shell', 'cottage', 'kitchen', 'store', 'lantern', 'flag', 'garden', 'statue', 'fountain'].map(k => [k, b => CASTLE[k](b, 0)])), wheel: b => { CASTLE.wheel(b, 0); b.at(0, 6.25, 0.9, {}, q => CASTLE.vanes(q, 0)); },
  ...Object.fromEntries(Object.keys(BASE).map(k => [k, b => { BASE[k](b, 0); if (HEAD[k]) b.at(0, 0.42, 0, {}, q => HEAD[k](q, 0)); if (k === 'sling') b.at(0, 3.17, 0, { rx: 0.25 }, q => HEAD.sling_arm(q, 0)); if (k === 'kite') b.at(1.5, 6.5, 1, { rx: -0.35, ry: 0.4, s: 0.8 }, q => HEAD.kite_fly(q, 0)); }])),
  ...Object.fromEntries(KEEPS.map((f, i) => ['keep' + i, f])), ...Object.fromEntries(Object.keys(FOE).filter(k => !k.startsWith('folk')).map(k => ['f_' + k, animal(k)])), folk: animal('folk0'),
  s_sand: b => { b.lathe(0, -0.2, 0, [[2.3, 0], [2.0, 0.35], [1.2, 1.2], [0.4, 1.75], [0, 1.8]], '#e6c48c', { of: 'sand', two: '#cfa468', n: 16, solid: false }); }, s_shell: b => PROP.shell0(b), s_wood: b => PROP.wood0(b), s_stone: b => PROP.stone0(b), s_glass: b => PROP.glass1(b),
  ...Object.fromEntries(Object.keys(HAND).map(k => ['h_' + k, HAND[k]])), h_fill: b => { PICS.s_sand(b); },
};
export const TURNS = { ...Object.fromEntries(Object.keys(FOE).map(k => ['f_' + k, [-0.5, 0.35]])), wall: [-0.9, 0.35], wall1: [-0.9, 0.35], fence: [-0.95, 0.3], gate: [-0.45, 0.25], h_spade: [-0.5, 0.2, -0.6], h_mold: [-0.5, 0.35], s_sand: [-0.5, 0.4], s_shell: [-0.4, 0.7], s_wood: [-0.4, 0.6], s_stone: [-0.4, 0.5], s_glass: [-0.4, 0.6], garden: [-0.5, 0.6], ...Object.fromEntries(KEEPS.map((_, i) => ['keep' + i, [-0.6, 0.28]])) };

// a whole castle around the keep. n: 0 (a few walls) to 3 (everything)
export function example(S, n = 3) {
  const { i, j } = S.keep, put = (k, a, q, o = {}) => { const x = i + a, z = j + q; if (x < 1 || z < 1 || x > N - 2 || z > N - 2) return; const c = at(x, z); if (S.P.has(c) || S.keepAt[c] || S.no[c] || S.H[c] < (k === 'fence' || k === 'shell' ? -3 : -0.4)) return; S.add(k, c, o); }, l = n > 2 ? 2 : n > 1 ? 1 : 0, M = n > 2 ? ['lens', 'peg', 'mortar', 'kite', 'sling', 'pistol', 'drum', 'peg'] : n > 1 ? ['peg', 'sling', 'kite', 'pistol', 'sling', 'pistol', 'sling', 'peg'] : ['sling', 'sling', 'pistol', 'sling', 'sling', 'sling', 'sling', 'sling'];
  const ring = (r, k, o, gap = [], corner) => { for (let a = -r; a <= r; a++) for (const [x, z] of [[a, r], [a, -r], [r, a], [-r, a]]) { if (gap.some(([p, q]) => p === x && q === z)) continue; if (corner && Math.abs(x) === r && Math.abs(z) === r) continue; put(k, x, z, o); } }, R1 = 5;
  [[R1, R1], [-R1, R1], [R1, -R1], [-R1, -R1], [2, R1], [-2, R1], [R1, 0], [-R1, 0]].forEach(([a, q], e) => { if (n < 1 && e > 1) return; put('tower', a, q, { l, m: [M[e], Math.max(0, l)] }); }); if (n > 0) put('gate', 0, R1, { dir: 0 }); ring(R1, 'wall', { l }, n < 1 ? Array.from({ length: 11 }, (_, e) => [e - 5, -R1]) : []);
  if (n > 0) for (const [k, a, q, d] of [['cottage', 3, 3, 3], ['cottage', -3, 3, 1], ['cottage', 3, -3, 3], ['store', -3, 0, 1], ['lantern', 1, 4, 0], ['lantern', -1, 4, 0], ['garden', 3, 0, 0], ['steps', 4, 2, 1], ['steps', -4, -2, 3], ['flag', 3, 4, 0], ['flag', -3, 4, 0]]) put(k, a, q, { dir: d }); if (n > 2) { put('wheel', -3, -3, { dir: 0 }); put('statue', 4, 0, { dir: 3 }); put('fountain', -4, 1); put('kitchen', -4, 3, { dir: 1 }); }
  if (n > 1) { for (let a = -8; a < 9; a++) if (Math.abs(a) > 1) put(a % 3 ? 'fence' : n > 2 ? 'shell' : 'fence', a, 8, { dir: 0 }); for (const a of [-4, 4]) put('lolly', a, 7, {}); for (let a = -7; a < 8; a++) { if (Math.abs(a) < 2) continue; const c = at(i + a, j + 7); if (!S.P.has(c) && S.H0[c] > 0) { S.D[c] = -2; S.H[c] = S.H0[c] - 1.6; } } }
}
void ci; void cj; void R;
