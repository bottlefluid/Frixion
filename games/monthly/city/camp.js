// Lost City: the camp at the river with its tents, the boat and the open tent where your finds stand, and the nine fires.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { THING, TREASURE } from './things.js';
import { somebody } from './folk.js';
import { RIVER } from './map.js';
import * as R from './rules.js';
import { CAMP, OLD, TENTS, MARKET, place } from './more.js';
const { PI, sin, cos, min } = Math, H = PI / 2;
export const HOME = { museum: [-34, 336, 0.55], table: [-16, 346, 0.3], mara: [-13, 350.5, 2.6], ruben: [9, 372, -2.4], boat: [10.5, 407, -H] };
export function createCamp(g, k, map, scene) {
  const land = map.land, S = map.solids, made = [], hit = (x, y, z, ry, solid) => { const c = cos(ry), s = sin(ry); for (const [bx, by, bz, w, h, d] of solid || []) S.add({ x: x + bx * c + bz * s, z: z - bx * s + bz * c, hx: w / 2, hz: d / 2, ry: ry || 1e-6, y0: y + by, y1: y + by + h, cam: h > 3 ? undefined : false }); }, put = (fn, x, z, ry, solid, o = {}) => { const m = k.moving(fn, { fine: g.low ? 0.9 : 0.4 }), y = o.y ?? land.ground(x, z) + (o.up || 0); m.removeFromParent(); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); made.push(m); hit(x, y, z, ry, solid); return m; };
  const tent = [[-3.2, 0, 0, 1, 2.6, 8], [3.2, 0, 0, 1, 2.6, 8], [0, 0, -4, 7, 5, 0.6]]; put(THING.tent, 34, 336, -0.9, tent); put(THING.tent, 40, 356, -H - 0.2, tent); put(THING.tent, -40, 362, H + 0.3, tent);
  put(THING.crates, 24, 360, 0.4, [[1, 0, 0, 6, 2.4, 3], [0.6, 2.4, 0, 2.2, 1.7, 1.9], [-2.6, 0, 0.8, 2, 2.4, 2]]); put(THING.crates, -26, 356, 2.2, [[1, 0, 0, 6, 2.4, 3], [0.6, 2.4, 0, 2.2, 1.7, 1.9], [-2.6, 0, 0.8, 2, 2.4, 2]]); put(THING.crate, 13, 377, 0.2, [[0, 0, 0, 3, 2.4, 2.4]]);
  put(THING.table, HOME.table[0], HOME.table[1], HOME.table[2], [[0, 0, 0, 6.4, 2.76, 3.6]]); for (const [x, z, ry] of [[-6, 330, 0], [22, 330, PI], [-7, 366, 0.4], [7, 382, PI]]) put(THING.lamp, x, z, ry, [[0, 0, 0, 0.5, 6.6, 0.5]]); put(THING.flag, -20, 326, 0.2, [[0, 0, 0, 0.6, 10, 0.6]]);
  // benches of tree trunks around the fire
  const F0 = map.fires[0], bench = b => { b.at(0, 0.85, 0, { rz: H }, q => q.cyl(0, -2.6, 0, 0.8, 5.2, '#7c5a3c', { of: 'wood', n: 9 })); for (const q of [-1, 1]) b.at(q * 2.62, 0.85, 0, { rz: -q * H }, z => z.cyl(0, 0, 0, 0.74, 0.04, '#c79f6b', { n: 9, solid: false })); }; for (const a of [0.4, 2.3, 4.3]) put(bench, F0.x + sin(a) * 6.6, F0.z + cos(a) * 6.6, a, [[0, 0, 0, 5.2, 1.65, 1.5]]);
  for (const f of map.fires) put(THING.campfire, f.x, f.z, f.i, [[0, -0.5, 0, 3.4, 1.1, 3.4]], { y: f.y });
  const [mx, mz, mr] = HOME.museum, my = land.ground(mx, mz); put(THING.museum, mx, mz, mr, [[0, 0, -0.6, 17.6, 1.7, 5.4], [0, 1.7, -1.5, 17.6, 1.3, 3.6], [0, 3, -2.4, 17.6, 1.4, 1.8]], { y: my });
  const boat = put(THING.boat, HOME.boat[0], HOME.boat[1], HOME.boat[2], [[0, -1.5, 0, 5, 1.6, 18]], { y: RIVER.y + 1.1 }), by = boat.position.y;
  // the finds: one model each. It lies out in the city until you have it, then it stands here
  const shelf = i => { const row = i < 7 ? 0 : i < 14 ? 1 : 2, n = row === 2 ? 6 : 7, j = i - row * 7, x = (j - (n - 1) / 2) * 2.45, [y, z] = [[1.7, 1.2], [3, -0.6], [4.3, -2.4]][row], c = cos(mr), s = sin(mr); return { x: mx + x * c + z * s, y: my + y, z: mz - x * s + z * c, ry: mr }; };
  const relics = R.RELICS.map((r, i) => { const m = k.moving(TREASURE[r.id], { fine: 0.3 }); m.removeFromParent(); const h = new THREE.Group(); h.add(m); scene.add(h); return { i, h, home: shelf(i), out: map.relics[i] }; });
  const people = [somebody(g, k, scene, 'mara', { x: HOME.mara[0], y: land.ground(HOME.mara[0], HOME.mara[1]), z: HOME.mara[1], ry: HOME.mara[2] }), somebody(g, k, scene, 'ruben', { x: HOME.ruben[0], y: land.ground(HOME.ruben[0], HOME.ruben[1]), z: HOME.ruben[1], ry: HOME.ruben[2] })];
  // the rest of the camp, and what the people of Solmira left standing at the market: each on a free, level spot, never in a way, at a door or on a find
  const keep = [[F0.x, F0.z, 7], [mx, mz + 3, 12], [HOME.table[0], HOME.table[1], 6.5], ...people.map((p, i) => [[HOME.mara, HOME.ruben][i][0], [HOME.mara, HOME.ruben][i][1], 6]), ...map.fires.map(f => [f.x, f.z, 8]), ...map.papers.filter(q => !q.temple).map(q => [q.x, q.z, 3]), ...map.seeds.map(q => [q.x, q.z, 3]), ...map.relics.map(q => [q.x, q.z, 4]), ...map.watchers.map(q => [q.x, q.z, 5])]; for (let z = 52; z < 390; z += 6) keep.push([0, z, z > 300 ? 9 : 12]);
  const once = new Map(), stand = (L, id, x, z, ry, hw, hd) => { const at = place(S, land.ground, x, z, ry, hw, hd, { keep, far: L === OLD ? 22 : 26 }); if (!at) return; const bump = []; let m; const fn = b => { const q = Object.create(b); q.solid = (...a) => bump.push(a); L[id](q); }; if (once.has(id)) { const o = once.get(id); m = o.m.clone(); scene.add(m); made.push(m); m.position.set(at[0], at[1], at[2]); m.rotation.y = ry; hit(at[0], at[1], at[2], ry, o.bump); } else { m = put(fn, at[0], at[2], ry, null, { y: at[1] }); hit(at[0], at[1], at[2], ry, bump); once.set(id, { m, bump }); } }; for (const a of TENTS) stand(CAMP, ...a); for (const a of MARKET) stand(OLD, ...a);
  return {
    people, relics, museum: { x: mx, y: my, z: mz }, made,
    // has: which relics you have
    set(has) { for (const r of relics) { const on = has.includes(r.i), q = on ? r.home : r.out; r.on = on; r.h.position.set(q.x, q.y, q.z); r.h.rotation.y = q.ry || 0; r.h.scale.setScalar(on ? 0.62 : 1.15); } },
    tick(dt, t, at) { for (const p of people) p.tick(dt, t); boat.position.y = by + (g.still ? 0 : sin(t * 0.9) * 0.12); boat.rotation.z = g.still ? 0 : sin(t * 0.7) * 0.02; for (const r of relics) { r.h.visible = Math.hypot(r.h.position.x - at.x, r.h.position.z - at.z) < (g.low ? 90 : 170); if (!r.on && r.h.visible && !g.still) { r.h.position.y = r.out.y + 0.25 + sin(t * 1.6 + r.i) * 0.16; r.h.rotation.y = t * 0.7 + r.i; } } void min; },
    dispose() { for (const m of made) m.removeFromParent(); for (const p of people) p.p.dispose(); },
  };
}
