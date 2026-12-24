// Overcontrol RNG: the one shared lobby, on Firebase's Realtime Database.
//   ocrng/roster/{name}  who is in the lobby: name, aura, shirt colour, PvP, look (the number of their avatar's look: a new
//                        one means it has to be read again) and emote (its id). Small, and only written when it changes.
//   ocrng/pos/{name}     where each player is, and a: 1 while they move, 2 while they climb. Only sent while at least 2
//                        people are in, so playing alone costs nothing.
//   ocrng/hits/{name}    aura attacks aimed at someone (applied only if both of you have PvP on).
//   ocrng/fx             attack effects for everyone to see. Each one deletes itself after a few seconds.
//   ocrng/announce       "X HAS FOUND EQUINOX" for very rare rolls.
//   ocrng/world          biomes, day or night, the Jester and server luck: from the admin panel, runes and Biome Randomizers.
//   ocrng/raid           the raid boss everyone is fighting: its health, and when it gave up or died.
//   ocrng/chat           chat messages (chat.js), each one deleted after 20 seconds.
//   ocrng/xboss          ____X____: his health (life), what the host game sees him do (s), everyone's damage, team null.
//   ocrng/wipe/{name}    when the Owner wiped this player's data, so a game they have open stops saving and closes.
//   ocrng/gifts/{name}   auras the Owner gave this player, waiting until their game picks them up (right away if they
//                        are playing), so their own save can never write over a gift.
// Everyone leaves the roster automatically when they disconnect.
import { WEATHERS, RAID } from './data.js';
import { lately } from './lately.js';
// What other players send can hold anything (their page can be changed), so only what the game uses comes in, and nothing
// that could stop the game or be drawn a million times.
const fin = Number.isFinite, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const WHO = { name: 'string', aura: 'string', shirt: 'string', title: 'string', emote: 'string', cmd: 'string', look: 'number', rolls: 'number', pvp: 1, afk: 1, tot: 1, blk: 1, ely: 1 };
export function cleanWho(d) {
  const out = {};
  for (const [k, t] of Object.entries(WHO)) { const v = d && d[k]; if (t === 1 ? v === true || fin(v) : t === 'number' ? fin(v) : typeof v === 'string') out[k] = t === 'string' ? v.slice(0, 80) : v; }
  if (out.shirt && !/^#[0-9a-f]{3,8}$/i.test(out.shirt)) delete out.shirt;
  return out;
}
export function cleanPos(v) {
  if (!v || ![v.x, v.y, v.z].every(n => fin(n) && Math.abs(n) < 1e4)) return null;
  const list = (a, min, max) => (Array.isArray(a) && a.length >= min && a.length <= max && a.every(n => fin(n) && Math.abs(n) < 1e4) ? a : null);
  return { x: v.x, y: v.y, z: v.z, r: v.r, t: v.t, a: v.a, hp: fin(v.hp) ? Math.min(100, v.hp) : 100, gl: fin(v.gl) ? clamp(v.gl, -3, 5) : 0, bm: list(v.bm, 4, 4), bt: list(v.bt, 5, 10) };
}
const FX_KINDS = /^(burst|orbs|beam|meteor|vortex|storm|nova|blink|tp|dash|leap|flight|equinox|death|mc(sweep|gust|throw|pearl|smash|lunge|heal|wind|rocket|joust|totem)|eq(end|spin|clash|bolt|summon))$/;
const FX_MOST = { r: 60, w: 30, len: 120, range: 120, dist: 120, n: 12, dur: 10, power: 3, tier: 10, seed: 1e6 };
export function cleanFx(f) {
  if (!f || typeof f.kind !== 'string' || !FX_KINDS.test(f.kind)) return null;
  const out = { kind: f.kind, uid: String(f.uid) };
  if (f.kind === 'death') { out.text = String(f.text || '').slice(0, 160); return out; }
  for (const [k, v] of Object.entries(f)) if (fin(v)) out[k] = Object.hasOwn(FX_MOST, k) ? clamp(v, 0, FX_MOST[k]) : clamp(v, -1e4, 1e4);
  if (![out.x, out.y, out.z].every(fin)) return null;
  for (const k of ['x', 'y', 'z']) if (!fin(out[k + '2'])) out[k + '2'] = out[k];
  if (/^(sword|axe|mace|spear)$/.test(f.w)) out.w = f.w;
  if (typeof f.c === 'string' && /^#[0-9a-f]{3,8}$/i.test(f.c)) out.c = f.c;
  if (!fin(out.yaw)) out.yaw = 0;
  return out;
}
export function cleanWorld(w, n) {
  const out = {}, on = v => v && fin(v.until);
  if (!w || typeof w !== 'object') return out;
  if (on(w.weather) && Object.hasOwn(WEATHERS, String(w.weather.type)) && !WEATHERS[w.weather.type].hidden) out.weather = { type: String(w.weather.type), until: Math.min(w.weather.until, n + 310000) };   // (a biome lasts 5 minutes)
  if (on(w.time) && (w.time.mode === 'day' || w.time.mode === 'night')) out.time = { mode: w.time.mode, until: w.time.until };
  if (on(w.luck) && fin(w.luck.mult)) out.luck = { mult: w.luck.mult, until: w.luck.until };
  if (fin(w.jesterUntil)) out.jesterUntil = w.jesterUntil;
  return out;
}
// (a raid that says it goes on for longer than a raid can is nobody's raid)
export function cleanRaid(r, n) {
  if (!r || r.boss !== RAID.id || ![r.hp, r.max, r.start, r.until].every(fin) || r.max <= 0 || r.until > n + (RAID.mins + 1) * 60000) return null;
  return { boss: r.boss, hp: clamp(r.hp, 0, r.max), max: r.max, start: r.start, until: r.until, slot: fin(r.slot) ? r.slot : -1, dead: !!r.dead, gone: !!r.gone };
}
// ____X____'s fight, the same way: he and his soldiers do what their own moves can do, at most as hard as xfight.js makes them.
const X_ACT = /^(spawn|chase|sword|axe|lunge|spam|pearl|charge|eat|block|totem|air|smash|dead|swing)$/, X_HOLD = /^(sword|axe|spear|pearl|wind|apple|mace|totem)$/;
const X_EV = /^(sweep|axe|mob|lgo|lunge|gust|smash|throw|pearl|totem|heal|xdie|poof|join|leave|portalbreak)$/;
const X_MOST = { r: 8, r1: 6, r2: 10, w: 5, kb: 25, vy: 40, power: 2.5, dur: 3, arc: 10, dmg: 1e4 }, X_DMG = { sweep: 13, axe: 22, mob: 12, lunge: 15, gust: 3 };
const near = q => fin(q) && Math.abs(q) < 1e4, list0 = o => (o && typeof o === 'object' ? o : {}), table = (o, fn) => Object.fromEntries(Object.entries(list0(o)).map(([k, v]) => [k, fn(v)]).filter(([, v]) => v));
const xBody = b => (b && Array.isArray(b.p) && b.p.length === 3 && b.p.every(near) && near(b.r) && X_ACT.test(b.a)
  ? { p: b.p, r: b.r, a: b.a, k: fin(b.k) ? b.k : 0, w: X_HOLD.test(b.w) ? b.w : 'sword', up: b.up ? 1 : 0, ring: Array.isArray(b.ring) && b.ring.length === 2 && b.ring.every(near) ? b.ring : 0 } : null);
function xEvent(e) {
  if (!e || !X_EV.test(e.k) || !(e.id >= 0 && e.id <= 1e6)) return null;
  const out = { k: String(e.k), id: e.id, yaw: 0 };
  for (const [k, v] of Object.entries(e)) if (k !== 'id' && k !== 't' && fin(v)) out[k] = Object.hasOwn(X_MOST, k) ? clamp(v, 0, X_MOST[k]) : clamp(v, -1e4, 1e4);
  if (!/^(leave|portalbreak)$/.test(out.k) && ![out.x, out.y, out.z].every(fin)) return null;
  for (const k of ['x', 'y', 'z']) if (!fin(out[k + '2'])) out[k + '2'] = out[k];
  if (Object.hasOwn(X_DMG, out.k)) out.dmg = Math.min(out.dmg || 0, X_DMG[out.k]);
  if (out.k === 'throw') { out.kind = e.kind === 'pearl' ? 'pearl' : 'wind'; out.dur = Math.max(0.1, out.dur || 0.3); out.arc = out.arc || 0; }
  return out;
}
export function cleanXboss(v, n) {
  const L = v && v.life;
  if (!L || ![v.id, v.until, v.hb, L.hp, L.max, L.phase].every(fin) || v.until > n + 13 * 60000) return null;   // (he stays for 12 minutes)
  const s = v.s || {}, x = xBody(s.x), num = q => (fin(q) ? q : 0), P = v.portal;
  return {
    id: v.id, slot: v.slot, until: v.until, host: String(v.host), hb: v.hb, gone: !!v.gone, gaps: num(v.gaps),
    life: { hp: L.hp, max: L.max, phase: L.phase, dead: !!L.dead, inv: num(L.inv), deadAt: num(L.deadAt), shieldOff: num(L.shieldOff) },
    mobs: table(v.mobs, m => m && fin(m.hp) && fin(m.at) && { name: String(m.name).replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'null', gen: !!m.gen, hp: m.hp, max: num(m.max), dead: !!m.dead, by: String(m.by || ''), at: m.at, shieldOff: num(m.shieldOff) }),
    portal: P && [P.x, P.z, P.yaw].every(near) && fin(P.at) && fin(P.breakAt) ? P : null,
    dmg: table(v.dmg, num), died: table(v.died, num),
    s: x && { x, m: table(s.m, xBody), ev: Object.values(list0(s.ev)).slice(0, 16).map(xEvent).filter(Boolean) },
  };
}
export function createNet(rtdb, firebase, uid, on) {
  const ref = p => rtdb.ref('ocrng/' + p);
  const roster = {}, offs = [];
  const myRoster = ref('roster/' + uid), myPos = ref('pos/' + uid);
  let streaming = false, posOff = null, lastSent = 0, lastKey = '', joinedAt = Date.now(), offset = 0;
  // the database's clock, so every game agrees when things happen (a computer's own can be minutes off)
  const now = () => Date.now() + offset;
  const listen = (r, ev, fn) => { r.on(ev, fn); offs.push(() => r.off(ev, fn)); };

  function startStreaming() {
    if (streaming) return;
    streaming = true;
    const pr = ref('pos');
    const add = s => { const v = s.key !== uid && cleanPos(s.val()); if (v) on.pos(s.key, v); };
    const rem = s => on.posGone(s.key);
    pr.on('child_added', add); pr.on('child_changed', add); pr.on('child_removed', rem);
    posOff = () => { pr.off('child_added', add); pr.off('child_changed', add); pr.off('child_removed', rem); };
    lastKey = '';
  }
  function stopStreaming() {
    if (!streaming) return;
    streaming = false;
    if (posOff) posOff(); posOff = null;
    myPos.remove().catch(() => {});
  }
  const checkStreaming = () => (Object.keys(roster).length >= 2 ? startStreaming() : stopStreaming());

  return {
    get streaming() { return streaming; },
    get count() { return Object.keys(roster).length; },
    roster,
    join(info) {
      joinedAt = Date.now();
      listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { offset = s.val() || 0; });
      myRoster.onDisconnect().remove(); myPos.onDisconnect().remove();
      ref('hits/' + uid).onDisconnect().remove();
      ref('hits/' + uid).remove().catch(() => {});
      // Refused means the database rules don't have the ocrng section yet: the game then plays solo.
      myRoster.set({ ...info, t: firebase.database.ServerValue.TIMESTAMP }).catch(err => { if (on.denied) on.denied(err); });
      const rr = ref('roster');
      // The first batch is everyone already in the lobby when you come in: they get added quietly (already = true),
      // so your chat doesn't say they "joined". The database sends a ref's value event after its first child events.
      let settled = false;
      listen(rr, 'child_added', s => { const d = roster[s.key] = cleanWho(s.val()); if (s.key !== uid) on.joined(s.key, d, !settled); checkStreaming(); });
      rr.once('value', () => { settled = true; }).catch(() => { settled = true; });
      listen(rr, 'child_changed', s => { const d = roster[s.key] = cleanWho(s.val()); if (s.key !== uid) on.changed(s.key, d); });
      listen(rr, 'child_removed', s => { delete roster[s.key]; if (s.key !== uid) on.left(s.key); checkStreaming(); });
      listen(ref('hits/' + uid), 'child_added', s => { const h = s.val(); s.ref.remove().catch(() => {}); if (h && Math.abs(now() - (h.t || 0)) < 5000) on.hit(h); });
      offs.push(lately(rtdb, ref('fx'), s => { const v = s.val(), f = v && v.uid !== uid && Math.abs(now() - (v.t || 0)) < 4000 && cleanFx(v); if (f) on.fx(f); }));
      offs.push(lately(rtdb, ref('announce'), s => { const a = s.val(); if (a && (a.t || 0) - offset > joinedAt - 15000) on.announce(a); }));
      listen(ref('world'), 'value', s => on.world(cleanWorld(s.val(), now())));
      listen(ref('xboss'), 'value', s => on.xboss && on.xboss(cleanXboss(s.val(), now())));
      listen(ref('wipe/' + uid), 'value', s => on.wiped && on.wiped(s.val()));
      listen(ref('gifts/' + uid), 'child_added', s => { const g = s.val(); if (g && on.gift) on.gift(g, () => s.ref.remove().catch(() => {}), s.key); });
      listen(ref('raid'), 'value', s => on.raid && on.raid(cleanRaid(s.val(), now())));
      // once: the announcements that piled up before they cleared themselves out after a minute
      ref('sweeps/announce1').transaction(v => (v ? undefined : Date.now())).then(r => { if (r && r.committed) ref('announce').remove().catch(() => {}); }).catch(() => {});
    },
    update(partial) { myRoster.update(partial).catch(() => {}); },
    // Where you are, at most 10 times a second, and only when something changed.
    sendPos(p) {
      if (!streaming) return;
      const t = Date.now();
      if (t - lastSent < 100) return;
      const ex = p.ex ? JSON.stringify(p.ex) : '';
      const key = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)},${p.r.toFixed(2)},${p.a},${p.hp},${ex}`;
      if (key === lastKey && t - lastSent < 3000) return;
      lastSent = t; lastKey = key;
      myPos.set({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), r: +p.r.toFixed(3), a: p.a, hp: p.hp, t, ...(p.ex || {}) }).catch(() => {});
    },
    hit(target, h) { ref('hits/' + target).push({ ...h, from: uid, t: now() }).catch(() => {}); },
    fx(f) { const r = ref('fx').push({ ...f, uid, t: now() }); setTimeout(() => r.remove().catch(() => {}), 4000); },
    announce(a) { const r = ref('announce').push({ ...a, uid, t: now() }); r.catch(() => {}); r.onDisconnect().remove(); setTimeout(() => { r.remove().catch(() => {}); r.onDisconnect().cancel(); }, 60000); },
    setWorld(partial) { return ref('world').update(partial); },
    // only starts if nothing is being fought already (or the last fight is over)
    raidStart(state) { return ref('raid').transaction(cur => (!cur || cur.dead || cur.gone || !cleanRaid(cur, now()) || cur.until < now() ? state : undefined)); },
    raidHit(dmg) { return ref('raid/hp').transaction(hp => (typeof hp === 'number' ? Math.max(0, hp - dmg) : hp)); },
    raidUpdate(fields) { return ref('raid').update(fields).catch(() => {}); },
    raidClear() { return ref('raid').remove().catch(() => {}); },
    clearWorld() { return ref('world').remove(); },
    serverNow: now,
    // (false: only once the database has said which game runs him does that game begin. Two that both began at once would
    // leave one of them alone with a fight of its own)
    xStart(state) { const n = Date.now() + offset; return ref('xboss').transaction(cur => (!cur || cur.gone || (cur.life && cur.life.dead) || !cleanXboss(cur, n) || cur.until < n ? state : undefined), undefined, false); },
    xSet(fields) { return ref('xboss').update(fields).catch(() => {}); },
    xLife(fn) { return ref('xboss/life').transaction(fn); },
    xMob(i, fn) { return ref('xboss/mobs/' + i).transaction(fn); },
    xDmg(n) { return ref('xboss/dmg/' + uid).set(n).catch(() => {}); },
    xDied() { return ref('xboss/died/' + uid).transaction(n => (n || 0) + 1).catch(() => {}); },
    xHost(me) { const n = Date.now() + offset; return ref('xboss').transaction(cur => (cur && !cur.gone && !(cur.life && cur.life.dead) && (cur.hb || 0) < n - 3500 ? { ...cur, host: me, hb: n } : undefined), undefined, false); },
    wipe(name) { return ref('wipe/' + name).set(Date.now() + offset); },
    gift(to, g) { return ref('gifts/' + to).push({ ...g, t: Date.now() + offset }); },
    leave() {
      offs.forEach(f => f()); offs.length = 0;
      stopStreaming();
      myRoster.remove().catch(() => {}); myPos.remove().catch(() => {});
      myRoster.onDisconnect().cancel(); myPos.onDisconnect().cancel();
    },
  };
}
