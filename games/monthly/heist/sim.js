// Ten Vaults: the night. It runs on one page, the host's: guards, cameras, the alarm, what is open and what is gone.
// Everyone asks it with ask(who, type, data); it answers with V.one(who, type, data) and V.all(type, data). Where the guards are goes
// out eight times a second (V.out), what is open and gone as two strings whenever it changes.
import { BANKS, NIGHT, totalOf } from './rules.js';
import { C, LH } from './plan.js';
import { part, spot } from '../wash.js';
const { sin, cos, atan2, hypot, PI, max, min, round, floor, abs, random } = Math, near = (a, b) => atan2(sin(b - a), cos(b - a)), f1 = v => round(v * 10) / 10;
export const EYE = 4.4, CONE = 0.58, SEE = 36, CAMCONE = 0.4, CAMSEE = 32, WALK = 6.6, RUN = 17.6;
// what a thing is worth, and what it weighs
export const WORTH = { till: [2, 0.5], drawer: [1, 0.5], atm: [3, 1], cash: [3, 1], sack: [4, 2], gold: [9, 3], jewel: [6, 0.5], box: [4, 1], paint: [10, 3], treasure: [0, 4], card: [0, 0] };
export const LOOTS = new Set(Object.keys(WORTH).filter(k => k !== 'card'));
export function values(W, i, n, tw) { let s = 0; for (const u of W.uses) s += LOOTS.has(u.kind) ? WORTH[u.kind][0] : 0; const total = totalOf(i, n, tw), unit = total / max(1, s); return { total, worth: u => (WORTH[u.kind] ? WORTH[u.kind][0] * unit : 0), weigh: u => (WORTH[u.kind] ? WORTH[u.kind][1] : 0) }; }
// the numbers of a keypad: the same on every page
export const codeOf = (seed, id) => { let s = (seed * 131 + [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) >>> 0; const l = []; while (l.length < 4) { s = (Math.imul(s ^ (s >>> 13), 1274126177) + 0x9e3779b9) >>> 0; const d = s % 9 + 1; if (!l.includes(d)) l.push(d); } return l.join(''); };

export function createSim(g, V) {
  let W = null, J = null, guards = [], val = null, outT = 0, hearT = 0, ids = 1, still = 0, hunt = 0, was = new Map(), leaveT = 0, calm = 0; const inVan = new Set(), A = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 };
  const all = (t, d) => V.all(t, d), one = (who, t, d) => V.one(who, t, d);
  // everybody in the building: bits 1 crouching, 2 hidden, 4 in cuffs, 8 out of it
  const people = () => { const l = [], add = (id, p, more) => { const b = +(more && more[0]) || 0; l.push({ id, x: p.x, y: p.y, z: p.z, low: !!(b & 1), hid: !!(b & 2), held: !!(b & 4), out: !!(b & 8), loud: +(more && more[1]) || 0, l: max(0, min(W.P.lv.length - 1, floor((p.y + 2) / LH))) }); }; add(g.me.uid, g.run.pos, V.mine()); for (const o of g.others.values()) if (o.pos.y > -90) add(o.uid, o.pos, o.more); return l; };
  const dim = p => { const r = W.P.roomAt(p.x, p.y, p.z); return J.cut > 0 || (r && r.dark) || (J.tw || []).includes('dark') ? 0.55 : r ? 1 : 0.7; };
  function load(W1, j, saved) {
    W = W1; J = V.J = { alarm: 0, left: 0, cut: 0, cam: 0, off: 0, van: 0, tre: 0, bags: [], q: [], o: [], nums: {}, seen: 0, t: 0, over: 0, gone: {}, ...j }; val = values(W, J.i, J.n, J.tw); J.total = val.total; J.q = W.uses.map(() => 0); J.o = [...W.doors.values()].map(d => (d.lock ? 0 : 1)); was.clear(); inVan.clear(); hunt = leaveT = still = 0; calm = 2;
    if (saved) { const { q, o, a, ...more } = saved; Object.assign(J, { cut: more.cut || 0, cam: more.cam || 0, off: more.off || 0, van: more.van || 0, tre: more.tre || 0, bags: more.bags || [], nums: more.nums || {}, alarm: a || 0, left: max(25, more.left || 0) }); if (typeof q === 'string' && q.length === J.q.length) J.q = [...q].map(Number); if (typeof o === 'string' && o.length === J.o.length) J.o = [...o].map(Number); ids = 1 + J.bags.reduce((m, b) => max(m, b.id), 0); }
    guards = []; const B = W.B, extra = (J.tw || []).includes('more') ? 3 : 0, put = (l, q, at) => { const [x, z] = at[0], s = guards.length; guards.push({ i: s, l, x: W.P.X(x), z: W.P.Z(z), yaw: random() * 6, pts: at.map(([a, b]) => [W.P.X(a), W.P.Z(b)]), k: 0, path: null, mode: 'walk', t: random() * 2, m: {}, to: null, card: q.card !== false, call: 0, sp: 0, look: 0, base: 0, stay: q.stay || 0, still: at.length < 2 }); };
    for (const L of W.P.lv) for (const q of L.src.guards || []) if ((q.night || 0) <= J.n) put(L.l, q, q.at); for (let i = 0; i < extra; i++) { const o = guards[i % guards.length], l = o.pts.map(p => [p[0] / C + W.P.W / 2, p[1] / C + W.P.D / 2]); l.push(...l.splice(0, floor(l.length / 2) + i)); put(o.l, {}, l); }
    for (const q of guards) { if (q.pts.length > 1) { q.k = 1; } } push('*');
  }
  const push = k => { V.push(k); };
  const doorL = () => [...W.doors.values()];
  // is there nothing between a and b? Glass doesn't count
  function clear(x, y, z, x1, y1, z1) { D.x = x1 - x; D.y = y1 - y; D.z = z1 - z; const d = hypot(D.x, D.y, D.z); if (d < 0.5) return true; D.x /= d; D.y /= d; D.z /= d; A.x = x; A.y = y; A.z = z; for (const s of J.smoke || []) { const t = max(0, min(d, (s.x - x) * D.x + (s.y + 3 - y) * D.y + (s.z - z) * D.z)); if (hypot(x + D.x * t - s.x, y + D.y * t - s.y - 3, z + D.z * t - s.z) < 7) return false; } return W.walk.ray(A, D, d) >= d - 0.9; }
  const sees = (x, y, z, p) => clear(x, y, z, p.x, p.y + (p.low ? 2.3 : 4.3), p.z) || (!p.low && clear(x, y, z, p.x, p.y + 2.7, p.z));
  // ---------------- guards ----------------
  function walkTo(q, x, z, fast) { q.path = W.ways.find(q.l, q.x, q.z, x, z); q.fast = fast; q.goal = [x, z]; q.stuck = 0; return !!q.path; }
  function step(q, dt) {
    if (!q.path || !q.path.length) { q.sp += (0 - q.sp) * min(1, dt * 8); return true; } const [x, z] = q.path[0], dx = x - q.x, dz = z - q.z, d = hypot(dx, dz), v = (q.fast ? RUN : q.mode === 'go' ? 10.5 : WALK) * (V.slow ? V.slow() : 1), to = atan2(dx, dz), turn = near(q.yaw, to); q.yaw += turn * min(1, dt * (q.fast ? 9 : 5.5));
    for (const D1 of W.doors.values()) if (D1.l === q.l && D1.want < 0.5 && D1.kind !== 'vault' && D1.kind !== 'roll' && hypot(D1.x - q.x, D1.z - q.z) < 3.4 && abs(near(atan2(D1.x - q.x, D1.z - q.z), to)) < 1.3) { door(D1, 2, 'guard'); D1.shut = 2.6; }
    const s = v * (abs(turn) > 1.2 ? 0.35 : 1); q.sp += (s - q.sp) * min(1, dt * 7); const m = min(d, q.sp * dt); if (d > 0.01) { q.x += dx / d * m; q.z += dz / d * m; } if (d - m < 0.25) q.path.shift(); return !q.path.length;
  }
  const say = (q, k) => all('guard', { i: q.i, k, x: f1(q.x), y: q.l * LH, z: f1(q.z) });
  function set(q, mode, t = 0) { q.mode = mode; q.t = t; }
  function hear(x, y, z, r, who) { if (still > 0) return; r *= W.hush(x, y, z); const l = max(0, floor((y + 2) / LH)); for (const q of guards) { if (q.mode === 'sleep' || q.mode === 'chase' || q.l !== l) continue; const d = hypot(q.x - x, q.z - z); if (d > r || (d > r * 0.6 && !clear(q.x, l * LH + EYE, q.z, x, y + 2, z))) continue; q.ear = (q.ear || 0) + 1; q.earT = 5; if (q.mode !== 'go' && (r >= 20 || q.ear >= 3)) { if (q.mode !== 'go') say(q, 'what'); walkTo(q, x, z, false); set(q, 'go', 12); q.ear = 0; } else if (q.mode === 'go') { if (r >= 20) walkTo(q, x, z, false); } else { set(q, 'look', 2.4); q.path = null; q.face = atan2(x - q.x, z - q.z); if (!q.hm || J.t - q.hm > 6) { say(q, 'hm'); q.hm = J.t; } } } void who; }
  function guard(q, dt, P) {
    q.t -= dt; if ((q.earT = (q.earT || 0) - dt) < 0) q.ear = 0; const y = q.l * LH + EYE;
    if (q.mode === 'sleep') { q.sp = 0; if (q.t < 0) { set(q, 'look', 4); say(q, 'what'); } return; }
    // who does this one see
    let best = null, bd = 1e9; const range = SEE * NIGHT[J.n].sees * ((J.tw || []).includes('sharp') ? 1.25 : 1); q.top = 0;
    for (const p of P) { const m0 = q.m[p.id] || 0; let on = false; if (!p.hid && !p.held && !p.out && abs(p.y - q.l * LH) < 7 && !V.unseen(p.id)) { const dx = p.x - q.x, dz = p.z - q.z, d = hypot(dx, dz), a = abs(near(q.yaw + (q.look || 0), atan2(dx, dz))), far = range * dim(p) * (p.low ? 0.8 : 1) * (q.mode === 'chase' ? 1.4 : 1); on = (d < far && a < CONE * (q.mode === 'chase' ? 1.7 : 1) || d < 5.5 && a < 1.9 && !p.low) && sees(q.x, y, q.z, p); if (on) { const f = d / far; q.m[p.id] = min(1, m0 + dt / (0.3 + 1.7 * f * f + (p.low ? 0.35 : 0)) * (calm > 0 ? 0.3 : 1)); if (d < bd) { bd = d; best = p; } } } if (!on && m0 > 0) q.m[p.id] = max(0, m0 - dt * 0.3); q.top = max(q.top, q.m[p.id] || 0); }
    if (best) { q.last = [best.x, best.z]; q.who = best.id; const m = q.m[best.id]; if (q.mode !== 'chase' && m >= 1) { set(q, 'chase'); q.call = 0; q.rep = 0; say(q, 'hey'); J.seen++; V.saw(best.id); } else if (q.mode !== 'chase' && m > 0.4 && q.mode !== 'stare') { q.back = q.mode; set(q, 'stare', 1.4); q.path = null; say(q, 'hm'); } }
    if (q.mode === 'chase') {
      const p = P.find(p => p.id === q.who), lost = !best; if (best) { q.gone = 0; q.call += dt; if (q.call > 3.6 && !J.alarm) alarm('guard', q); } else q.gone = (q.gone || 0) + dt;
      if ((q.rep -= dt) < 0 && q.last && !(lost && q.gone > 1.2)) { q.rep = 0.3; if (p && !lost) q.last = [p.x, p.z]; walkTo(q, q.last[0], q.last[1], true); } const end = step(q, dt); q.look = 0;
      if (p && !p.held && !p.out && hypot(p.x - q.x, p.z - q.z) < 3.3 && abs(p.y - q.l * LH) < 5 && (!p.hid || q.gone < 1.5) && !V.unseen(p.id)) { caught(p, q); return; } if (lost && q.gone > 2 && end) { set(q, 'look', 5); q.face = q.yaw; say(q, 'lost'); } return;
    }
    if (q.mode === 'stare') { q.sp *= 0.8; if (q.last) q.yaw += near(q.yaw, atan2(q.last[0] - q.x, q.last[1] - q.z)) * min(1, dt * 5); q.look = 0; if (q.t < 0) { if (q.top > 0.2 && q.last) { walkTo(q, q.last[0], q.last[1], false); set(q, 'go', 10); say(q, 'what'); } else set(q, 'walk'); } return; }
    if (q.mode === 'go') { const end = step(q, dt); q.look = sin(J.t * 2 + q.i) * 0.3; if (end || q.t < 0) { set(q, 'look', 4); q.face = q.yaw; } return; }
    if (q.mode === 'look') { q.sp *= 0.8; const f = q.face ?? q.yaw; q.yaw += near(q.yaw, f + sin((4 - q.t) * 1.6) * 0.9) * min(1, dt * 3); q.look = 0; if (q.t < 0) { set(q, 'walk'); q.path = null; } return; }
    if (q.mode === 'haul') { q.sp *= 0.8; if (q.t < 0) { set(q, 'walk'); q.path = null; } return; }
    // his round: from point to point, a moment at each
    if (q.wait > 0) { q.wait -= dt; q.sp *= 0.8; q.look = sin((q.wait0 - q.wait) * 1.7) * 0.75; if (q.still && q.wait <= 0) { q.wait = q.wait0 = 4 + random() * 3; q.yaw += (random() - 0.5) * 1.6; } return; } q.look *= 1 - min(1, dt * 4);
    if (q.still) { if (hypot(q.x - q.pts[0][0], q.z - q.pts[0][1]) > 1) { if (!q.path) walkTo(q, ...q.pts[0], false); if (!step(q, dt)) return; q.path = null; } q.wait = q.wait0 = 4; return; } if (!q.path && !walkTo(q, ...q.pts[q.k], false)) { q.k = (q.k + 1) % q.pts.length; q.wait = q.wait0 = 1; return; } if (step(q, dt)) { q.path = null; q.k = (q.k + 1) % q.pts.length; q.wait = q.wait0 = q.stay || 1 + random() * 2.2; }
  }
  function caught(p, q) { for (const o of guards) { delete o.m[p.id]; if (o.who === p.id && o.mode === 'chase') set(o, 'haul', o === q ? 3 : 1); } one(p.id, 'caught', { x: q.x, z: q.z }); all('news', { who: p.id, k: 'caught' }); if (!J.alarm && J.n > 0 && random() < 0.35) alarm('guard', q); }
  // ---------------- doors, the alarm ----------------
  function door(d, v, who) { const i = doorL().indexOf(d); if (J.o[i] === v) return; d.old = d.old ?? J.o[i]; J.o[i] = v; if (who !== 'guard') { d.old = undefined; d.shut = 0; } W.setDoor(d.id, v === 2 ? 1 : 0); all('door', { id: d.id, v, who: who === 'guard' ? '' : who }); push('o'); }
  function alarm(why, at) { if (J.alarm || J.over || still > 0) return; const left = V.quick ? V.quick() : 0; J.alarm = 1; J.left = max(20, ((J.tw || []).includes('quick') ? 40 : BANKS[J.i].police - J.n * 5) + left); all('alarm', { why, left: J.left, x: at && f1(at.x), z: at && f1(at.z) }); hunt = 0; push('a'); }
  function finish(how) { if (J.over) return; J.over = 1; all('fin', { how, took: round(J.van), tre: J.tre, alarm: J.alarm, total: J.total, t: round(J.t) }); }
  const taken = (i, v) => { J.q[i] = v; push('q'); };
  // ---------------- what people ask for ----------------
  const DO = {
    open(who, d) { const q = W.doors.get(d.id); if (!q) return; const v = J.o[doorL().indexOf(q)]; if (v === 0 && !d.lock) return; door(q, v === 2 ? 1 : 2, who); if (d.loud) hear(q.x, q.y, q.z, d.loud, who); },
    done(who, d) { const u = Number.isInteger(d.i) && W.uses[d.i]; if (!u || J.q[d.i]) return; taken(d.i, 1); all('used', { i: d.i, who }); if (d.loud) hear(u.x, u.y, u.z, d.loud, who); if (u.kind === 'fuse') { J.cut = 26; all('cut', { who }); push('a'); setTimeout(() => { if (J && !J.over) taken(d.i, 0); }, 60000); } if (u.kind === 'screens') { J.off = 1; push('a'); } if (u.kind === 'lever' && u.opens) { const q = [...W.doors.values()].find(o => o.o.tag === u.opens); if (q) door(q, 2, who); } if (u.kind === 'vent') { const o = W.uses.find(x => x.kind === 'vent' && x !== u && x.pair === u.pair); if (o && !J.q[o.i]) taken(o.i, 1); } },
    take(who, d) { const u = Number.isInteger(d.i) && W.uses[d.i]; if (!u || J.q[d.i] === 2) return; const box = u.within !== undefined ? W.uses[u.within] : null; if (box && !J.q[box.i]) return; if (['box', 'paint'].includes(u.kind) && u.kind === 'box' && !J.q[d.i]) return; taken(d.i, 2); one(who, 'got', { i: d.i }); },
    bank(who, d) { let s = 0, tre = 0; for (const i of Array.isArray(d.l) ? d.l : []) { const u = W.uses[i]; if (!u || J.q[i] !== 2 || inVan.has(i)) continue; inVan.add(i); s += val.worth(u); if (u.kind === 'treasure') tre = 1; } J.van = min(val.total, J.van + s); if (abs(J.van - val.total) < 5) J.van = val.total; if (tre) J.tre = 1; all('van', { who, n: round(s), tre, sum: round(J.van) }); push('a'); },
    drop(who, d) { const l = (Array.isArray(d.l) ? d.l : []).filter(i => W.uses[i] && J.q[i] === 2); if (!l.length || !spot(d.x, d.y, d.z) || J.bags.length > 40) return; const b = { id: ids++, x: f1(d.x), y: f1(d.y), z: f1(d.z), l }; J.bags.push(b); push('b'); }, pick(who, d) { const i = J.bags.findIndex(b => b.id === d.id); if (i < 0) return; const [b] = J.bags.splice(i, 1); push('b'); one(who, 'bag', { l: b.l }); },
    noise(who, d) { if (spot(d.x, d.y, d.z)) hear(d.x, d.y, d.z, part(d.r, 80), who); }, coin(who, d) { if (!spot(d.x1, d.y1, d.z1)) return; all('coin', { ...d, who }); setTimeout(() => { if (J && !J.over) hear(d.x1, d.y1, d.z1, 26, who); }, 620); }, smoke(who, d) { if (!spot(d.x, d.y, d.z) || (J.smoke || []).length > 8) return; (J.smoke ||= []).push({ x: d.x, y: d.y, z: d.z, t: 9 }); all('smoke', d); }, jam(who, d) { const s = part(d.s, 60); J.cam = max(J.cam, s); all('jam', { who, s }); push('a'); },
    dart(who, d) { const q = guards[d.i]; if (!q) return; set(q, 'sleep', 60); q.path = null; q.m = {}; q.top = 0; all('dart', { ...d, who }); }, card(who, d) { const q = guards[d.i]; if (!q || !q.card) return; q.card = false; one(who, 'got', { card: 1 }); }, trip(who, d) { if (!J.cut) alarm('laser', d); }, bad(who, d) { alarm('code', d); },
    loose(who) { all('news', { who, k: 'loose' }); }, free(who, d) { one(d.who, 'freed', { who }); }, out(who) { J.gone[who] = 1; all('news', { who, k: 'out' }); if (people().every(p => J.gone[p.id])) finish('caught'); },
    go(who) { const P = people().filter(p => !J.gone[p.id]), away = P.filter(p => hypot(p.x - W.van.bx, p.z - W.van.bz) > 22); if (!away.length || leaveT > 0 && leaveT < 14) { finish('drove'); return; } leaveT = 15; all('leaving', { who, n: away.length }); }, ring(who) { alarm('owner', { x: g.run.pos.x, z: g.run.pos.z }); void who; },
    num(who, d) { if (Object.keys(J.nums).length > 60) return; J.nums[d.id] = 1; all('num', d); }, ghost(who, d) { V.ghost(who, !!d.on); },
  };
  function ask(who, type, d = {}) { if (!J || J.over || !DO[type]) return; DO[type](who, d); }
  // ---------------- each frame ----------------
  function tick(dt) {
    if (!J || J.over) return; J.t += dt; calm -= dt; const P = people(); if (still > 0) still -= dt; if (leaveT > 0 && (leaveT -= dt) <= 0) finish('drove');
    if (J.cut > 0 && (J.cut -= dt) <= 0) { J.cut = 0; push('a'); all('light'); } if (J.cam > 0 && (J.cam -= dt) <= 0) { J.cam = 0; push('a'); } if (J.smoke) { for (const s of J.smoke) s.t -= dt; J.smoke = J.smoke.filter(s => s.t > 0); }
    if (still <= 0) { for (const q of guards) guard(q, dt, P); }
    // doors that a guard opened close behind him
    for (const d of W.doors.values()) if (d.shut > 0 && (d.shut -= dt) <= 0) { if (P.some(p => hypot(p.x - d.x, p.z - d.z) < 2.6 && abs(p.y - d.y) < 5) || guards.some(q => q.l === d.l && hypot(q.x - d.x, q.z - d.z) < 2.6)) { d.shut = 0.6; continue; } const v = d.old ?? 1; d.old = undefined; door(d, v, 'guard'); d.old = undefined; }
    // steps
    if ((hearT -= dt) < 0) { hearT = 0.3; for (const p of P) if (p.loud > 1 && !p.held && !p.out && W.P.roomAt(p.x, p.y, p.z)) hear(p.x, p.y, p.z, p.loud, p.id); }
    // cameras
    const blind = J.off || J.cut > 0 || J.cam > 0 || still > 0; for (const c of W.cams) { c.off = blind ? 1 : 0; c.m ||= {}; let top = 0; const a = c.a + sin(J.t * c.speed + c.ph) * c.sweep; c.now = a; for (const p of P) { const m0 = c.m[p.id] || 0; let on = false; if (!blind && !p.hid && !p.held && !p.out && p.l === c.l && !V.unseen(p.id)) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), dy = p.y + 2.5 - c.y; on = d < CAMSEE * dim(p) && d > 1 && abs(near(a, atan2(dx, dz))) < CAMCONE && abs(atan2(-dy, d) - 0.42) < 0.5 && sees(c.x, c.y - 0.3, c.z, p); if (on) c.m[p.id] = min(1, m0 + dt / (0.7 + d / CAMSEE * 1.3 + (p.low ? 0.4 : 0))); } if (!on && m0) c.m[p.id] = max(0, m0 - dt * 0.35); top = max(top, c.m[p.id] || 0); } c.top = top; if (top >= 1 && !J.alarm) alarm('camera', c); }
    // after the alarm they come for you
    if (J.alarm) { J.left -= dt; if ((hunt -= dt) < 0) { hunt = 3; for (const q of guards) { if (q.mode === 'sleep' || q.mode === 'chase' || q.mode === 'haul') continue; let b = null, s = 60; for (const p of P) { if (p.out || p.held || p.hid || p.l !== q.l || !W.P.roomAt(p.x, p.y, p.z)) continue; const d = hypot(p.x - q.x, p.z - q.z); if (d < s) { s = d; b = p; } } if (b) { walkTo(q, b.x + (random() - 0.5) * 12, b.z + (random() - 0.5) * 12, false); set(q, 'go', 8); } } } if (J.left <= 0) { finish('police'); return; } }
    if ((outT -= dt) < 0) { outT = 0.12; V.out(); }
  }
  const pieces = { G: () => guards.map(q => [f1(q.x), q.l, f1(q.z), round((q.yaw + (q.look || 0)) * 100) / 100, f1(q.sp), q.mode === 'sleep' ? 9 : q.mode === 'chase' ? 3 : q.mode === 'go' || q.mode === 'stare' || q.mode === 'look' ? 2 : 1, round((q.top || 0) * 100) / 100, q.card ? 1 : 0]), C: () => W.cams.map(c => [round((c.now || 0) * 100) / 100, c.off, round((c.top || 0) * 100) / 100]), left: () => (J.alarm ? round(J.left) : 0) };
  return { load, ask, tick, pieces, alarm, hear, get J() { return J; }, get guards() { return guards; }, get val() { return val; }, calm(s) { calm = s; }, freeze(s) { still = s; }, sleep(s) { for (const q of guards) { set(q, 'sleep', s); q.m = {}; q.top = 0; q.path = null; } }, end: finish, drop() { J = null; W = null; guards = []; V.J = null; }, left(uid) { if (J && !J.over) { J.gone[uid] = 1; if (people().every(p => p.id === uid || J.gone[p.id])) finish('caught'); } }, state: () => J && { i: J.i, n: J.n, tw: J.tw, seed: J.seed, job: J.job, q: J.q.join(''), o: J.o.join(''), a: J.alarm, left: round(J.left), cut: round(J.cut), cam: round(J.cam), off: J.off, van: round(J.van), tre: J.tre, bags: J.bags, nums: J.nums, total: J.total } };
}
