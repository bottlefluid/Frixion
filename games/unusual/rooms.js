// Unusual Events: what several floors share. A room, the dark spots under falling things, skies and small sums.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { onWall, beside, panels, skirting, cornice, portal } from './things.js';

export const DAY = { top: '#5fa8dc', bottom: '#cfe8f2', fog: [120, 420], sun: 1.9, hemi: 1.45 }, INDOOR = { top: '#2a2f3a', bottom: '#2a2f3a', sun: 0.95, hemi: 1.35 };
export const between = (r, a, b) => a + r() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const lattice = (r, x0, x1, z0, z1, n, y = 0) => Array.from({ length: n }, () => [between(r, x0, x1), y, between(r, z0, z1)]);
// A room in front of the elevator's door: w wide, d deep, h high. wall, floor, ceil: { c: color, of: surface, two, size }. wood: panels on its
// walls { c, h, each }, skirt: a board along the floor, top: the color of the moulding under the ceiling
export function room(k, { w, d, h, wall, floor, ceil = { c: '#f0e6d2' }, wood, skirt, top, door = {} }) {
  const R = [-w / 2, -d, w / 2, -0.35], look = o => ({ of: o.of, two: o.two, size: o.size }); if (floor) k.ground(R[0], R[1], R[2], 0, 0, floor.c, look(floor)); k.walls(...R, 0, h, wall.c, { ...look(wall), holes: [{ side: 's', from: -5.5, to: 5.5, h: 9.5 }] }); k.ceil(...R, h, ceil.c, look(ceil));
  for (const s of 'nswe') onWall(k, R, s, (q, l) => { for (const [a, b] of s === 's' ? beside(l, -6.55, 6.55) : [[-l / 2, l / 2]]) { if (wood) panels(q, a, b, wood.h || 4, wood.c, wood); else if (skirt) skirting(q, a, b, skirt.h || 1, skirt.c); } if (top) cornice(q, -l / 2, l / 2, h, top.c || top, top.s || 1); if (s === 's' && door) portal(q, door); }); return R;
}
// a dark round spot on the ground, for what is about to land there
export function spots(k, n) {
  const geo = k.keep(new THREE.CircleGeometry(1, 28)), l = []; geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < n; i++) { const m = k.live(new THREE.Mesh(geo, k.keep(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false })))); m.visible = false; m.renderOrder = 2; l.push({ off() { m.visible = false; }, at(x, z, r, o, y = 0.08) { m.visible = true; m.position.set(x, y, z); m.scale.set(r, 1, r); m.material.opacity = o; } }); } return l;
}
