// Slapfall's arena: six small islands close together in the sky, the bridges between them, the Castle high above, and a
// bowl that flies around them all. Each island is in a file of its own; what they are made of is in arena-ground.js.
import { createLand } from './land.js';
import { TAU, CLOTH, soft } from './arena-ground.js';
import { OAK, meadow, butterflies } from './arena-meadow.js';
import { palmIsland } from './arena-palm.js';
import { windmillHill } from './arena-mill.js';
import { frozenPond } from './arena-frost.js';
import { ruins } from './arena-ruins.js';
import { geyserTerraces } from './arena-geyser.js';
import { castle } from './arena-castle.js';
import { plankBridge, stoneBridge, ropeBridge, trunkBridge, bobbingStones, islets, bowl } from './arena-paths.js';

const D = Math.PI / 180;

export async function build(kit0, o) {
  const rest = o.breathe || (() => {});   // (lets the game draw a frame between two islands)
  const kit = soft(kit0), land = createLand(192), still = o.still, back = a => a + Math.PI, A = { palm: 27 * D, mill: -45 * D, geyser: 99 * D, ruins: 171 * D, frost: -117 * D, chain: 8 * D };   // the angles of the bridges, seen from the meadow (chain: from the pond)
  const M = meadow(kit, land, [[A.palm, 0.5], [A.mill, 2], [A.geyser, 0], [A.ruins, 1.5], [A.frost, 2.5]]);
  await rest();
  const P = palmIsland(kit, land, { x: 99, z: 50, R: 33, y: -2.6, ways: [[back(A.palm), -1.5]], still });
  await rest();
  const W = windmillHill(kit, land, { x: 80, z: -80, R: 35, y: 5, ways: [[back(A.mill), 5], [back(A.chain), 5]], still });
  await rest();
  const F = frozenPond(kit, land, { x: -50, z: -98, R: 34, y: 7.5, ways: [[back(A.frost), 7], [A.chain, 7.2]] });
  await rest();
  const Q = ruins(kit, land, { x: -114.6, z: 18, R: 36, y: 3, ways: [[back(A.ruins), 3]] });
  await rest();
  const G = geyserTerraces(kit, land, { x: -18, z: 116, R: 35, y: -1, ways: [[back(A.geyser), -1]] });
  await rest();
  const C = castle(kit, { x: -128, z: 116, y: 80, R: 36, face: Math.atan2(-116, 128), still });   // (no bridge and no spawn: only the bowl and SPECTATOR get there)
  await rest();
  plankBridge(kit, M, P, A.palm); stoneBridge(kit, M, W, A.mill); ropeBridge(kit, M, Q, A.ruins); trunkBridge(kit, M, F, A.frost); islets(kit, land, F, W, A.chain); const stones = bobbingStones(kit, M, G, A.geyser);
  await rest();
  const B = bowl(kit, [[M, 56 * D, 0, 1, 0, 1, true], [P, 346 * D, 1, 0, 3, -1], [W, 4 * D, 1, 0, 0, -1], [F, -158 * D, -1, 0, 0, 1], [Q, 178 * D, -1, 0, 0, 1], [C, 178 * D, -1, 0, 0, 1], [G, 8 * D, 1, 0, 0, -1]],
    [[[42, 1, 64], [78, 5, 92], [120, 8, 100], [146, 5, 76]], [[146, 9, 8], [140, 12, -28]], [[122, 15, -120], [84, 23, -146], [20, 27, -156], [-48, 22, -156], [-84, 13, -141]], [[-118, 15, -78], [-148, 11, -42]], [[-182, 20, 56], [-194, 46, 86]],
      [[-176, 88, 152], [-140, 74, 186], [-92, 44, 196], [-40, 18, 190], [6, 4, 170]], [[25, 0, 98], [17.5, -0.5, 82], [20.5, -0.8, 70]]], still);
  butterflies(kit, [[-20, 5, 24, 7, CLOTH.mustard], [-26, 4.5, 14, 5, CLOTH.cream], [-14, 6, 30, 8, '#7fb4d8'], [24, 4.6, 18, 6, CLOTH.brick], [30, 5, -24, 6, CLOTH.cream], [-34, 5, -18, 7, CLOTH.mustard]]);
  // where people come in: around the oak, further out, facing it, and one on every other island
  const spawns = [], put = (I, x, z, tx, tz) => { let ok = I.inside(x, z, 5); kit.solids.near(x - 2.5, z - 2.5, x + 2.5, z + 2.5, b => { if (b.max.y > I.h(x, z) + 0.6 && b.min.y < I.h(x, z) + 7) ok = false; }); if (ok) spawns.push({ x, y: Math.max(land.ground(x, z), I.h(x, z)) + 0.05, z, ry: Math.atan2(tx - x, tz - z) }); return ok; };
  put(M, -30, 20, OAK.x, OAK.z); for (let i = 0; i < 11; i++) for (let k = 0; k < 6; k++) { const a = 2.45 + (i + 0.5) / 11 * TAU * 0.96 + k * 0.05, d = [34, 42, 30, 38, 46, 26][(i * 2 + k) % 6]; if (put(M, OAK.x + Math.cos(a) * d, OAK.z + Math.sin(a) * d, OAK.x, OAK.z)) break; }
  for (const I of [P, W, F, Q, G]) for (let k = 0, n = 0; k < 24 && n < 1; k++) { const a = Math.atan2(-I.z, -I.x) + 0.45 + k * 0.23, d = I.R - 6.5; if (put(I, I.x + Math.cos(a) * d, I.z + Math.sin(a) * d, I.x, I.z)) n++; }
  return { land, spawns, kill: -70, sky: 'normal', update() {}, movers: [M.swing, ...W.movers, ...stones, B], slip: F.slip, targets: W.targets, palms: P.palms, dropNut: P.dropNut, geysers: G.geysers, castle: { x: C.x, z: C.z, y: 80, R: 36, throne: C.throne }, cannon: C.cannon };
}
