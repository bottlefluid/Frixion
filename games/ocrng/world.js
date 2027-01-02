// Overcontrol RNG: the island. Every part of it is built from blocks, in code, in a file of its own: land.js (the
// ground, the river, the sea and what grows), trees.js, mountain.js, town.js (the plaza, the shops and the lake),
// tent.js (the Jester's), places.js (everything else) and sky.js. kit.js turns all of it into a few big meshes with
// the light already painted in. This file joins them and tells the game what is where. x is east, z is south.
import { camps } from './lend.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Kit, rng } from './kit.js';
import { createSky } from './sky.js';
import { createLand, createWater, plant, OUT, CREEK, SEA, POOL } from './land.js';
import { buildMountain, CAVE } from './mountain.js';
import { buildTown, FOUNTAIN } from './town.js';
import { buildTent } from './tent.js';
import { buildPlaces } from './places.js';
import { createWalk } from './walk.js';
export { potionModel } from './props.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const EDGE = { x0: -400, x1: 475, z0: -400, z1: 384 };   // how far out you can swim
// Nothing grows here: [x, z, radius]. (Around anything you can bump into, it keeps its distance by itself.)
const KEEP = [[0, 0, 43], [150, -24, 62], [-84, -6, 21], [-78, -80, 19], [-196, 58, 18], [-227, 32, 9], [-172, 188, 25], [192, 132, 45], [240, 160, 19], [96, 74, 25], [-96, 98, 40], [0, 98, 15], [-21, 96, 13], [23, 93, 11],
  [-152, -34, 23], [276, -284, 14], [-24, -90, 13], [6, -100, 15], [26, -94, 10], [250, 28, 13], [262, 78, 7], [256, 92, 7], [270, 70, 7], [284, 58, 9], [60, -9, 15], [55, 50, 13], [-10, -306, 15]];

// step(text, k): what the loading screen shows. It waits for the next picture, so the bar keeps moving.
export async function createWorld(scene, quality, step = async () => {}) {
  const root = new THREE.Group(), island = new THREE.Group(), isHere = p => p.x > EDGE.x0 - 60 && p.x < EDGE.x1 + 60 && p.z > EDGE.z0 - 60 && p.z < EDGE.z1 + 60; root.add(island); scene.add(root);
  // The island is only switched off near the rooms that are nowhere: the Null room, the jukebox, Limbo and the Commander's
  // arena. (Whoever flies out over the sea still sees it.)
  const ROOMS = [[0, 900], [0, 1100], [-1300, 0], [1400, 0]], shows = p => isHere(p) || !ROOMS.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 200);
  const kit = new Kit(island, quality, root, isHere, shows), solids = kit.solids;
  await step('Loading the land', 0.1);
  const sky = createSky(scene, quality), land = createLand(kit);
  await step('Loading the mountain', 0.22);
  const mt = buildMountain(kit, land);
  await step('Loading the plaza', 0.36);
  const town = buildTown(kit, land), tent = buildTent(kit, { x: 150, y: 2, z: -24 });
  await step('Loading the rest of the island', 0.48);
  const far = buildPlaces(kit, land, mt);
  land.build();
  const water = createWater(kit, land, quality);
  mt.water(water); water.pool(FOUNTAIN.x, 1.15, FOUNTAIN.z, 9.7);
  for (const line of [OUT, CREEK]) mouth(land, water, line);
  await step('Loading the trees', 0.6);
  const clear = (x, z, r) => { for (const [a, b, q] of KEEP) if (Math.hypot(x - a, z - b) < q + r) return false; return true; };
  const bare = (x, z, r, tall) => { const g = land.ground(x, z); let ok = true; solids.near(x - r, z - r, x + r, z + r, b => { if (b.max.y > g + 0.25 && b.min.y < g + tall) ok = false; }); return ok; };   // nothing standing within r
  const airy = (x, z, r) => { const g = land.ground(x, z), R = r + 5; let ok = true; solids.near(x - R, z - R, x + R, z + R, b => { const q = r + (b.pad || 0); if (!b.fine && b.max.y > g + 0.25 && b.min.y < g + 30 && b.max.x > x - q && b.min.x < x + q && b.max.z > z - q && b.min.z < z + q) ok = false; }); return ok; };   // the same for plants, which keep off a tree's whole crown but not its roots
  plant(kit, land, (x, z, r) => clear(x, z, r * 0.8) && mt.free(x, z, r) && airy(x, z, Math.max(0.6, r * 0.6)));
  const camp = camps(kit, land, (x, z, r) => clear(x, z, r) && mt.free(x, z, r) && bare(x, z, r, 9));
  await step('Loading the light', 0.76);
  kit.finish();
  const walk = createWalk(land, solids);

  // where things can lie on the ground for people to pick up: more of them near the plaza than far away
  const r = rng(77), itemSpots = [];
  const lying = (n, x0, x1, z0, z1, ok) => {
    for (let i = 0, m = 0; i < 900 && m < n; i++) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), g = land.ground(x, z), w = land.waterAt(x, z);
      if (w !== null && g < w + 0.5 || land.kind(x, z) === 7 || land.inland(x, z) < 6 || !mt.free(x, z, 4) || !ok(x, z) || !bare(x, z, 1.7, 7)) continue;
      if (itemSpots.some(s => Math.hypot(s.x - x, s.z - z) < 13)) continue;
      itemSpots.push(V3(x, g, z)); m++;
    }
  };
  lying(28, -130, 130, -100, 130, (x, z) => Math.hypot(x, z) > 19 && Math.hypot(x, z) < 135);
  lying(32, -300, 300, -290, 270, (x, z) => Math.hypot(x, z) > 130 && Math.hypot(x - far.arena.x, z - far.arena.z) > 40);
  const lay = (x, y, z) => itemSpots.push(V3(x, Math.max(y, walk.floor(x, y + 2, z, 0.5)), z));   // on top of the stones that lie there, not in them
  for (const k of [0.12, 0.27, 0.42, 0.57, 0.72, 0.87]) lay(...mt.trail[Math.floor(mt.trail.length * k)]);
  for (const p of [far.stellaCamp, far.live.parkourTop, V3(mt.summit.x + 5, mt.summit.y, mt.summit.z + 4), V3(-30.5, CAVE.floor, -160), V3(301, -1.84, 59.5)]) lay(p.x, p.y, p.z);

  const npcs = { ...town.npcs, ...far.npcs, jester: tent.jester }, moody = new Set(['ghost', 'jester']);   // (those two come and go by themselves)
  for (const [id, n] of Object.entries(npcs)) if (id !== 'ghost') { const p = n.root.position; n.body = kit.solid(p.x, p.y, p.z, 2.2, 5, 1.4, { ry: n.root.rotation.y || 0.01, cam: false }); if (moody.has(id) || id === 'jack' || id === 'hex') solids.remove(n.body); }   // people are in your way too (the Ghost isn't)
  let spooky = false;
  const all = Object.entries(npcs), look = V3(0, 0, 0), eye = V3(0, 0, 0);
  return { camp,
    root, solids, walk, land, water, kit, sky, npcs, itemSpots, quality,
    ground: land.ground, waterAt: land.waterAt,
    pools: water.pools,
    spawn: V3(0, 0.1, 14),
    places: { ...town.places, ...far.places, jester: { pos: tent.talk, r: 7, label: 'Talk to the Jester' } },
    eggs: { ...far.eggs, duck: far.eggs.duck || { pos: V3(27, 0, 128), r: 10, name: 'the rubber duck' } },
    // the chasm in the cave: fall in and you are back in the corridor
    pit: far.pit, stellaCamp: far.stellaCamp, caveMouth: far.caveMouth, nullRoom: far.nullRoom, arena: far.arena, rooms: far.rooms,
    summit: V3(mt.summit.x, mt.summit.y, mt.summit.z), trail: mt.trail, tentDoor: tent.door, parkour: far.live.parkour,
    setPortals: far.setPortals, setCards: far.setCards, setChest: far.setChest, setHalloween(on) { spooky = on; far.setHalloween(on); }, inLimbo: far.inLimbo,
    // Limbo and the Null room are black, whatever the weather is on the island.
    mood: p => (far.inLimbo(p) || Math.hypot(p.x - far.nullRoom.spawn.x, p.z - far.nullRoom.spawn.z) < 40 ? 'limbo' : null),
    ringBell: far.ring, setBoard: data => town.board.draw(data),
    // On the island (or in the sea around it), and not in one of the rooms that are nowhere?
    isHere,
    // Behind the title: slowly from side to side, south of the plaza, looking over the island at the mountain.
    titleCam(cam, t) { const a = Math.sin(t * 0.05) * 0.95; cam.position.copy(eye.set(Math.sin(a) * 215 + 8, 62 + Math.sin(t * 0.13) * 7, 28 + Math.cos(a) * 128)); cam.lookAt(look.set(Math.sin(a) * -34, 34, -96)); },
    update(dt, t, env) {
      for (const [id, n] of all) { const p = n.root.position, near = Math.hypot(p.x - env.camPos.x, p.z - env.camPos.z) < 210; if (near) n.update && id !== 'jester' && n.update(dt, t); if (!moody.has(id)) n.root.visible = near && (spooky || (id !== 'jack' && id !== 'hex')); if (n.body && near && n.root.visible !== solids.all.has(n.body)) { if (n.root.visible) solids.add(n.body); else solids.remove(n.body); } }
      sky.update(dt, t, env); water.update(dt, t, env, sky.cur); kit.update(dt, t, env);
    },
  };
}

// Where the river and the creek reach the sea, the water drops down to it.
function mouth(land, water, line) {
  const n = line.length, a = line[n - 2], b = line[n - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d;
  let last = null; for (let s = -40; s < d + 30; s += 1) { const x = a[0] + ux * s, z = a[1] + uz * s; if (land.waterAt(x, z) === POOL) last = [x, z]; }
  if (last) water.fall([[last[0] - ux * 0.5, POOL + 0.02, last[1] - uz * 0.5], [last[0] + ux * 1.6, POOL - 0.7, last[1] + uz * 1.6], [last[0] + ux * 2.6, SEA - 0.2, last[1] + uz * 2.6]], line[0] * 2.1, { nx: ux, nz: uz, mist: 0 });
}
