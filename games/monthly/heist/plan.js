// Ten Vaults: from a plan (banks.js) to rooms, walls, openings and ways. No drawing in here, so that a script can look at a plan too.
// A plan is a grid of cells, 2 studs each. x goes to the right, z towards the street. Floors are LH studs apart.
//   size [W, D], lv: [{ rooms: [[id, kind, x, z, w, d, (x, z, w, d ...)]], open: [[kind, 'h' | 'v', x, z, length, more]], ... }]
//   'h': an opening in a wall that runs along x, on the line above row z. 'v': in a wall along z, on the line left of column x.
//   A room of kind 'void' is a hole: one looks (and falls) down to the floor below.
export const C = 2, H = 12, LH = 14, T = 0.8, DOOR = 8.4;
export function makePlan(B) {
  const [W, D] = B.size, X = x => (x - W / 2) * C, Z = z => (z - D / 2) * C, P = { W, D, X, Z, lv: [], doors: [] };
  B.lv.forEach((L, l) => {
    const cell = new Int16Array(W * D).fill(-1), rooms = L.rooms.map(([id, kind, ...r], i) => { const rects = []; for (let q = 0; q + 3 < r.length; q += 4) { rects.push(r.slice(q, q + 4)); for (let z = r[q + 1]; z < r[q + 1] + r[q + 3]; z++) for (let x = r[q]; x < r[q] + r[q + 2]; x++) if (x >= 0 && z >= 0 && x < W && z < D) cell[z * W + x] = i; } return { id, kind, i, rects, l }; });
    const at = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? -1 : cell[z * W + x]), open = (L.open || []).map(([kind, dir, x, z, len = 2, o = {}], i) => { const d = { kind, dir, x, z, len, l, id: `${l}.${i}`, ...o, X: dir === 'h' ? X(x + len / 2) : X(x), Z: dir === 'h' ? Z(z) : Z(z + len / 2), Y: l * LH, w: len * C }; d.a = dir === 'h' ? at(x, z - 1) : at(x - 1, z); d.b = at(x, z); if (d.a === d.b) console.warn(`${B.id}: opening ${d.id} ${kind} lies in no wall`); return d; });
    const hit = (dir, x, z) => open.find(o => o.dir === dir && (dir === 'h' ? o.z === z && x >= o.x && x < o.x + o.len : o.x === x && z >= o.z && z < o.z + o.len)), walls = [];
    // pieces of wall between two different rooms, as long as both stay the same and nothing opens them
    const line = (dir, fix, n, get) => { let w = null; for (let i = 0; i <= n; i++) { const q = i < n ? get(i) : null, ok = q && q[0] !== q[1] && !(q[0] < 0 && q[1] < 0), o = ok && hit(dir, dir === 'h' ? i : fix, dir === 'h' ? fix : i); if (w && (!ok || q[0] !== w.a || q[1] !== w.b || (o || null) !== w.o)) { walls.push(w); w = null; } if (ok) { if (!w) w = { dir, fix, from: i, to: i + 1, a: q[0], b: q[1], o: o || null, l }; else w.to = i + 1; } } };
    for (let z = 0; z <= D; z++) line('h', z, W, x => [at(x, z - 1), at(x, z)]); for (let x = 0; x <= W; x++) line('v', x, D, z => [at(x - 1, z), at(x, z)]);
    P.lv.push({ l, y: l * LH, cell, at, rooms, walls, open, src: L }); P.doors.push(...open);
  });
  P.roomAt = (x, y, z) => { const l = Math.max(0, Math.min(P.lv.length - 1, Math.floor((y + 2) / LH))), L = P.lv[l], i = L.at(Math.floor(x / C + W / 2), Math.floor(z / C + D / 2)); return i < 0 ? null : L.rooms[i]; };
  P.room = (id, l) => { for (const L of P.lv) if (l === undefined || l === L.l) for (const r of L.rooms) if (r.id === id) return r; return null; };
  return P;
}
// cells into few big rectangles: want(x, z) says which ones
export function rects(W, D, want) {
  const done = new Uint8Array(W * D), out = []; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { if (done[z * W + x] || !want(x, z)) continue; let w = 1, d = 1; while (x + w < W && want(x + w, z) && !done[z * W + x + w]) w++; const row = q => { for (let i = 0; i < w; i++) if (!want(x + i, q) || done[q * W + x + i]) return false; return true; }; while (z + d < D && row(z + d)) d++; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) done[(z + j) * W + x + i] = 1; out.push([x, z, w, d]); }
  return out;
}
// ---------------- ways ----------------
// free(l, x, z): may somebody stand in this cell. pass(l, x, z, nx, nz): may they go over to that one. Cells run past the building by EDGE.
export const EDGE = 10;
export function createWays(P, free, pass) {
  const W = P.W + EDGE * 2, D = P.D + EDGE * 2, n = W * D, ok = P.lv.map((L, l) => { const a = new Uint8Array(n); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) a[z * W + x] = free(l, x - EDGE, z - EDGE) ? 1 : 0; return a; }), from = new Int32Array(n), queue = new Int32Array(n), link = P.lv.map((L, l) => { const a = new Uint8Array(n); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x; if (!ok[l][i]) continue; if (x + 1 < W && ok[l][i + 1] && pass(l, x - EDGE, z - EDGE, x + 1 - EDGE, z - EDGE)) a[i] |= 1; if (z + 1 < D && ok[l][i + W] && pass(l, x - EDGE, z - EDGE, x - EDGE, z + 1 - EDGE)) a[i] |= 2; } return a; });
  const cx = x => Math.max(0, Math.min(W - 1, Math.floor(x / C + P.W / 2) + EDGE)), cz = z => Math.max(0, Math.min(D - 1, Math.floor(z / C + P.D / 2) + EDGE)), wx = i => (i % W - EDGE - P.W / 2 + 0.5) * C, wz = i => (Math.floor(i / W) - EDGE - P.D / 2 + 0.5) * C;
  const near = (l, x, z) => { const a = cx(x), b = cz(z); let best = -1, bd = 1e9; for (let r = 0; r < 5 && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const u = a + i, v = b + j; if (u < 0 || v < 0 || u >= W || v >= D || !ok[l][v * W + u]) continue; const q = v * W + u, d = Math.hypot(wx(q) - x, wz(q) - z); if (d < bd) { bd = d; best = q; } } return best; };
  const go = (l, i, k) => (k === 0 ? link[l][i] & 1 : k === 1 ? i % W > 0 && link[l][i - 1] & 1 : k === 2 ? link[l][i] & 2 : i >= W && link[l][i - W] & 2), STEP = [1, -1, W, -W];
  // straight ahead from cell to cell, without cutting a corner
  function straight(l, a, b) { let x = a % W + 0.5, z = Math.floor(a / W) + 0.5; const x1 = b % W + 0.5, z1 = Math.floor(b / W) + 0.5, s = Math.ceil(Math.hypot(x1 - x, z1 - z) * 4); let was = a; for (let i = 1; i <= s; i++) { const u = Math.floor(x + (x1 - x) * i / s), v = Math.floor(z + (z1 - z) * i / s), q = v * W + u; if (q === was) continue; const dx = u - was % W, dz = v - Math.floor(was / W); if (dx && dz) { const kx = dx > 0 ? 0 : 1, kz = dz > 0 ? 2 : 3; if (!(go(l, was, kx) && go(l, was + STEP[kx], kz) && go(l, was, kz) && go(l, was + STEP[kz], kx))) return false; } else if (!go(l, was, dx > 0 ? 0 : dx < 0 ? 1 : dz > 0 ? 2 : 3)) return false; was = q; } return true; }
  return {
    ok, near, wx, wz, W, D,
    // points from (x, z) to (tx, tz) on floor l, or null
    find(l, x, z, tx, tz) {
      const a = near(l, x, z), b = near(l, tx, tz); if (a < 0 || b < 0) return null; if (a === b) return [[tx, tz]]; from.fill(-1); from[b] = b; let h = 0, t = 0; queue[t++] = b; while (h < t && from[a] < 0) { const i = queue[h++]; for (let k = 0; k < 4; k++) if (go(l, i, k)) { const j = i + STEP[k]; if (from[j] < 0) { from[j] = i; queue[t++] = j; } } } if (from[a] < 0) return null;
      const cells = []; for (let i = a; i !== b; i = from[i]) cells.push(i); cells.push(b); const out = []; let i = 0; while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 26); while (j > i + 1 && !straight(l, cells[i], cells[j])) j--; out.push([wx(cells[j]), wz(cells[j])]); i = j; } return out;
    },
  };
}
