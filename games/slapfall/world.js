// Slapfall: the places. Each one is built the first time it's needed (the lobby while the game loads, the others while
// you're in it), a piece at a time so the game keeps running, and only the one you're in is drawn.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Kit, U } from '../ocrng/kit.js';
import { createWalk } from '../ocrng/walk.js';

// BOT MODE is the Normal Arena itself, built once for both.
const SAME = { bots: 'normal' }, real = id => SAME[id] || id;
const FILE = { lobby: () => import('./lobby.js'), normal: () => import('./arena.js'), solo: () => import('./solo.js'), stage: () => import('./stage.js') };

// The server's clock as the places get it: seconds, from 7200 up, and back there every two hours. (The whole number is too
// big for the graphics chip to tell one frame from the next. Tournaments never run across the jump.)
export const placeTime = ms => 7200 + ms / 1000 % 7200;

export function createWorld(scene, { quality, still, gloveModel }) {
  const jobs = new Map(), done = new Map(); let now = null, over = false;

  // Kit.finish() takes a second for a whole place, so its slow parts (hidden faces, soft shade) are done one piece at a time here.
  async function finish(kit, breathe) {
    const all = kit.bufs;
    for (const bake of [false, true]) for (const [k, b] of all) { kit.bufs = new Map([[k, b]]); if (bake) kit.bake(); else if (!k.startsWith('detail')) kit.bury(b); await breathe(); }
    kit.bufs = all; kit.bury = kit.bake = () => {}; kit.finish(); delete kit.bury; delete kit.bake;
  }
  async function make(id, step) {
    let since = performance.now();
    const breathe = async () => { if (over) throw new Error('closed'); if (performance.now() - since < 9) return; await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 200); }); since = performance.now(); };
    const mod = await FILE[id](); step(0.2); since = 0; await breathe();
    const root = new THREE.Group(); root.name = id; root.visible = false; const kit = new Kit(root, quality), place = await mod.build(kit, { quality, still, gloveModel, breathe });
    step(0.6); since = 0; await breathe(); await finish(kit, breathe); step(1);
    const w = { id, place, kit, root, walk: createWalk(place.land, kit.solids), movers: (place.movers || []).map(m => ({ m, at: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 0 }, rim: (m.rim || []).map(r => ({ r, box: null })), box: null })) };
    scene.add(root); done.set(id, w); return w;
  }
  // a moving box: out of the grid and in again where it is now
  function put(w, box, x, y, z, b, ry) {
    if (box) w.kit.solids.remove(box); const t = b.ry || ry || 0;
    const o = t ? { x, z, hx: b.w / 2, hz: b.d / 2, ry: t, y0: y, y1: y + b.h } : { min: new THREE.Vector3(x - b.w / 2, y, z - b.d / 2), max: new THREE.Vector3(x + b.w / 2, y + b.h, z + b.d / 2) };
    if (b.cam === false) o.cam = false; return w.kit.solids.add(o);
  }
  function shift(w, t) {   // v.d: how far each one went
    for (const v of w.movers) {
      const q = v.m.at(t), d = v.d; d.x = q.x - v.at.x; d.y = q.y - v.at.y; d.z = q.z - v.at.z; v.at.x = q.x; v.at.y = q.y; v.at.z = q.z;
      if (v.box && !w.fresh && !d.x && !d.y && !d.z) continue;
      v.box = put(w, v.box, q.x, q.y - v.m.h, q.z, v.m, q.ry); for (const e of v.rim) e.box = put(w, e.box, q.x + e.r.x, q.y + (e.r.y || 0), q.z + e.r.z, e.r);
    }
  }
  // Is a place (dx, dy, dz away from the middle of its floor) on or over a mover? The bowl is round (r), and its wall and rim (up to top) belong to it
  const onto = (m, dx, dz, more) => (m.r ? Math.hypot(dx, dz) < m.r + more / 2 : Math.abs(dx) < m.w / 2 + more && Math.abs(dz) < m.d / 2 + more);
  const W = {
    get id() { return now && now.id; }, get place() { return now && now.place; }, get walk() { return now && now.walk; }, get movers() { return now ? now.movers : []; },
    has: id => done.has(real(id)), get: id => done.get(real(id)) || null,
    load(at, step = () => {}) { const id = real(at); if (!jobs.has(id)) { const j = make(id, step); j.catch(() => { if (!over) jobs.delete(id); }); jobs.set(id, j); } return jobs.get(id); },
    use(id) { if (now) now.root.visible = false; now = done.get(real(id)); now.root.visible = true; now.fresh = true; return now; },
    // Everything that moves goes to where it is at t. on: the one you stand on, and pos goes along with it.
    tick(t, on, pos) {
      if (!now) return; shift(now, t);
      if (on && !now.fresh && now.movers.includes(on)) { const d = on.d; pos.x += d.x; pos.y += d.y; pos.z += d.z; }   // (however far: the page may have been away for a minute)
      now.fresh = false;
    },
    tickAt(id, t) { const w = done.get(real(id)); if (w && w !== now) shift(w, t); },   // (the same in a place you aren't in)
    // the mover under someone's feet, or null
    under(p, w = now) { if (w) for (const v of w.movers) if (p.y - v.at.y > -0.2 && p.y - v.at.y < 0.2 + (v.m.top || 0) && onto(v.m, p.x - v.at.x, p.z - v.at.z, 0.7)) return v; return null; },
    // still over the mover you jumped from: you go along with it in the air too
    above: (v, p) => p.y > v.at.y - 0.2 && onto(v.m, p.x - v.at.x, p.z - v.at.z, 0.7),
    // Others are shown a moment late, but what they stand on isn't: how far it went since.
    since(o, t, ago, out) {
      out.x = out.y = out.z = 0; if (!now) return out;
      for (const v of now.movers) { if (Math.abs(o.x - v.at.x) > v.m.w / 2 + 8 || Math.abs(o.z - v.at.z) > v.m.d / 2 + 8) continue; const a = v.m.at(t - ago), y = a.y, x = a.x, z = a.z; if (o.y - y > -0.6 && o.y - y < 8 && onto(v.m, o.x - x, o.z - z, 0.7)) { out.x = v.at.x - x; out.y = v.at.y - y; out.z = v.at.z - z; return out; } }
      return out;
    },
    update(dt, t, env) { if (!now) return; if (now.place.update) now.place.update(dt, t, env); now.kit.update(dt, t, env); U.uTime.value = t; },
    dispose() {
      over = true; const mats = new Set();
      for (const w of done.values()) { scene.remove(w.root); w.root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => mats.add(m)); }); }
      for (const m of mats) { if (m.map && m.map.isCanvasTexture) m.map.dispose(); m.dispose(); } done.clear(); jobs.clear(); now = null;
    },
  };
  return W;
}
