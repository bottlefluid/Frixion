// Overcontrol RNG: models from the newer kit (games/unusual/build.js) set into this game's island, as plain coloured shapes like everything else here, and the camps along the ways that are made of them.
import { createKit } from '../unusual/build.js';
import { CAMP, OLD } from '../monthly/outdoor.js';
import { rng } from './kit.js';
const { sin, cos, hypot, atan2, PI } = Math, TAU = PI * 2;
// make(b): the model. It stands at x, y, z and is turned by ry.
export function lend(kit, from, make, x, y, z, ry = 0, s = 1) {
  const bump = [], m = from.moving(b => { const q = Object.create(b); q.solid = (...a) => bump.push(a); make(q); }, { fine: 9, shadow: false }), g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, F = g.attributes.fx.array, I = g.index.array, c = cos(ry), n = sin(ry), b = kit.buf('base', x, z), v0 = b.nv, k = [0, 0, 0]; m.removeFromParent();
  for (let i = 0, e = P.length / 3; i < e; i++) { const i3 = i * 3, i4 = i * 4, u = P[i3] * s, w = P[i3 + 2] * s, a = N[i4] / 127, d = N[i4 + 2] / 127; k[0] = C[i4]; k[1] = C[i4 + 1]; k[2] = C[i4 + 2]; b.vert(x + u * c + w * n, y + P[i3 + 1] * s, z - u * n + w * c, a * c + d * n, N[i4 + 1] / 127, d * c - a * n, 0, 0, k, 1, 0, F[i4 + 1] / 255, 0); }
  for (let i = 0; i < I.length; i += 3) b.tri(v0 + I[i], v0 + I[i + 1], v0 + I[i + 2]); g.dispose(); (b.keep || (b.keep = [])).push(v0, b.nv);
  for (const [bx, by, bz, w, h, d] of bump) { const X = x + (bx * c + bz * n) * s, Z = z + (bz * c - bx * n) * s; kit.solid(X, y + by * s, Z, w * s, h * s, d * s, { ry, cam: h > 5 }); kit.occ.box(X, y + (by + h / 2) * s, Z, Math.max(.6, w / 2 * s - .4), h / 2 * s, Math.max(.6, d / 2 * s - .4), null); }
}
const HERE = { ...CAMP, ...OLD };
// what stands together: [model, x, z, turned] around the middle; r: how much room it takes
const GROUPS = [
  { r: 13, n: 2, of: [['cook', 0, 0, .3], ['logs', -9, -4, .5], ['water', 8, -6, -.6], ['clean', 3, 9, 3]] },
  { r: 9, n: 2, of: [['study', 0, 0, 0]] },
  { r: 8, n: 2, of: [['cart', 0, 0, .3]] },
  { r: 6, n: 2, of: [['well', 0, 0, 0]] },
  { r: 9, n: 1, of: [['dig', 0, 0, 0], ['sieve', -8, 2, .8]] },
  { r: 8, n: 2, of: [['pots', 0, 0, 0]] },
  { r: 4, n: 2, of: [['photo', 0, 0, 0]] },
  { r: 4, n: 3, of: [['post', 0, 0, 0]] },
  { r: 9, n: 2, of: [['canoe', 0, 0, 0]], water: true },
  { r: 8, n: 1, of: [['dyes', 0, 0, 0], ['loom', 0, 9, PI]] },
];
// free(x, z, r): nothing stands there and nothing may be closed. The camps look at the nearest way.
export function camps(kit, land, free) {
  const r = rng(4242), from = createKit({ still: true, low: true }), L = []; from.lean(true);
  for (const g of GROUPS) for (let i = 0, t = 0; i < g.n && t < 12000; t++) {
    const x = -300 + r() * 600, z = -310 + r() * 580; if (hypot(x, z) < 70 || land.inland(x, z) < 14) continue; const w = land.pathDist(x, z), kind = land.kind(x, z); if (w < g.r + 1.5 || (g.water ? w > 90 : w > g.r + (g.r > 7 ? 46 : 16)) || (kind !== 1 && kind !== 5)) continue;
    const h = land.ground(x, z); let ok = free(x, z, g.r), wet = false; for (let k = 0; ok && k < 12; k++) { const a = k * TAU / 12, y = land.ground(x + cos(a) * g.r, z + sin(a) * g.r); if (Math.abs(y - h) > (g.r > 7 ? 1.9 : 1.3)) ok = false; if (g.water) for (const d of [14, 19]) { const q = land.waterAt(x + cos(a) * d, z + sin(a) * d); if (q !== null && land.ground(x + cos(a) * d, z + sin(a) * d) < q) wet = true; } } if (!ok || (g.water && !wet) || L.some(o => hypot(o[0] - x, o[1] - z) < 60)) continue;
    let ry = 0, d = 1e9; for (let k = 0; k < 16; k++) { const a = k * TAU / 16, e = land.pathDist(x + sin(a) * 8, z + cos(a) * 8); if (e < d) { d = e; ry = a; } } L.push([x, z, g.of[0][0], ry]); i++;
    const c = cos(ry), n = sin(ry); for (const [id, a, b, q] of g.of) { const X = x + a * c + b * n, Z = z - a * n + b * c; lend(kit, from, HERE[id], X, Math.min(h, land.ground(X, Z)) - .05, Z, ry + q); }
  }
  from.lean(false); return L;
}
