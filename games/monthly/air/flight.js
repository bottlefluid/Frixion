// Squadron: one flight, from the runway until somebody is back. It steers the plane, runs the fight and the mission (the host's page for everybody), moves
// the camera and passes on what the others have to know.
//   const L = createFlight(X);  L.enter(d, {type}), L.drive(dt), L.camera(dt), L.draw(dt, t), L.leave({home}), L.st
// X: { g, W, V, H, me(), seen(), own() (the plane one sees), people() -> the uids in the flight, done(result), isHost() }
// Everybody flies their own plane and decides what hits it. Hits on enemies go to the host ('x'), missiles and bombs to everybody ('p'), what the enemies
// shoot at friends comes from the host ('m'). The enemies come five times a second (state 'z'), the mission with them (state 's').
import { sit } from './planes.js';
import { createFight, sub, dist, mix, SHOT, REACH } from './fight.js';
import { createMission } from './mission.js';
import { chase, clamp, lerp, norm, add, dot, turn, len, mul, AIRCRAFT } from './fly.js';
import { U, RUN, HOME, ISLES } from './map.js';
import { washed } from '../wash.js';
import * as R from './rules.js';
const { PI, sin, cos, min, max, abs, hypot, round, floor, random } = Math, D = PI / 180, r1 = x => round(x * 10) / 10, V = a => ({ x: a[0] * U, y: a[1] * U, z: a[2] * U });
// which planes and ships a mission needs
export const needs = i => { const S = R.MISSIONS[i]; if (!S) return i === R.PATROL ? ['f16', 'su35', 'typhoon', 'su57'] : []; const L = new Set(); for (const w of [...S.waves, S.with || '', S.ships || '', S.targets || '', S.escort || '']) for (const x of String(w).split(' ')) { const t = x.split('*')[0]; if (AIRCRAFT[t] || t === 'zum') L.add(t); if (t === 'parked') L.add('su35'); } if (S.boss) L.add(S.boss === 'null' ? 'b2' : S.boss); if (S.boss === 'null') L.add('su57'); if (S.guard === 'ship' || S.place === 'ship') L.add('indy'); return [...L]; };

export function createFlight(X) {
  const { g, W, V: view, H } = X; let st = null, out = { x: [], p: [], m: [] }, outT = 0, packT = 0, sumT = 0, sumKey = '', looks = 0; const cur = { x: 0, y: 0 };
  const play = (n, o) => g.sfx.play(n, o), from = (n, at, volume = 1, far = 5200) => g.sfx.play(n, { at: V(at), volume, far }), alone = () => !g.others.size || !!(st && st.free), flat = p => hypot(p[0] - RUN.x, p[2]) < 760 && abs(p[0] - RUN.x) < 420, low = () => g.settings.graphics === 'lowest';

  // ---------------- what happens in the fight ----------------
  const names = { empty: 'No missiles loaded', lock: 'Nothing is locked', ground: 'Only for targets on the ground' };
  function happen(what, d) {
    if (!st) return; const u = st.F.me; if (what !== 'tell') view.on(what, d);
    switch (what) {
      case 'shot': if (d.me) play(d.big ? 'gunBig' : 'gun', { volume: .55, gap: d.big ? .05 : .065 }); else if (d.drone) play('gun2', { volume: .4, gap: .08 }); else if (d.at) g.sfx.play(d.u.kind === 'jet' ? 'gunFar' : 'aaa', { at: V(d.at), volume: .8, far: 3600, gap: .09 }); break;
      case 'launch': { const m = d.m; if (d.me) { play(m.kind === 'rocket' ? 'rocket' : m.kind === 'guided' ? 'guided' : 'launch', { volume: .8 }); if (g.others.size) out.p.push(['l', { k: m.kind, t: m.target && m.target.id !== undefined ? m.target.id : null, p: m.pos.map(r1), d: m.dir.map(x => round(x * 1000) / 1000), v: round(m.top) }]); } else { from('launchFar', m.pos, .8); if (X.isHost() && m.side === 1 && !alone() && m.target) out.m.push(['l', { u: m.by.id, t: m.target.me ? g.me.uid : m.target.uid || null, n: m.target.id ?? null, p: m.pos.map(r1), d: m.dir.map(x => round(x * 1000) / 1000), h: round(m.dmg), a: round(m.turn / D) }]); } break; }
      case 'boom': { const k = d.size || 1; from(d.water ? 'boomWet' : k > 2.5 ? 'boomBig' : 'boom', d.at, clamp(.4 + k * .25), 4200 + k * 1800); if (u && dist(d.at, u.pos) < 90 * k) st.ch.shake = max(st.ch.shake, (g.settings.shake ? 1 : 0) * clamp(1 - dist(d.at, u.pos) / (90 * k)) * 1.1); break; }
      case 'hit': play('hitm', { volume: .5, gap: .07 }); H.mark(1); break;
      case 'no': play('hitno', { volume: .5, gap: .1 }); break;
      case 'hurt': if (d.dmg <= 0) break; play(d.how === 'gun' ? 'hurt' : 'hurtBig', { volume: clamp(.35 + d.dmg / 40), gap: .07 }); g.ui.hit(clamp(.12 + d.dmg / 60)); if (g.settings.shake) st.ch.shake = max(st.ch.shake, clamp(d.dmg / 26) * .9); break;
      case 'kill': { const q = d.u; if (q.type === 'balloon') from('balloon', q.pos, 1, 3600); if (q.side !== 1) { if (q.mate) H.feed(`${q.name} is down`, '#ffb3a0'); break; } if (d.mine) { H.mark(2); play('kill', { volume: .7 }); H.feed(q.boss && q.name ? `${q.name} is shot down` : q.kind === 'jet' ? `${q.name} shot down` : `${q.name} destroyed`); } else if (d.by && d.by.pal) H.feed(`${d.by.name}: ${q.name}`, '#8fe3b4'); break; }
      case 'track': play('track', { volume: .5 }); break; case 'lock': play('lock', { volume: .6 }); break; case 'nolock': play('nolock', { volume: .5 }); H.feed(names[d.why] || names.lock); break;
      case 'warn': if (d.w === 1) play('warn1', { volume: .5, gap: 3 }); st.beep = 0; break;
      case 'flare': if (d.u === u) { play('flare', { volume: .6 }); if (g.others.size) out.p.push(['f', 1]); } break;
      case 'bomb': play('bomb', { volume: .7 }); if (g.others.size) { const b = st.F.bombs.at(-1); out.p.push(['b', { p: b.pos.map(r1), v: b.vel.map(r1), r: b.r }]); } break;
      case 'cobra': play('cobra'); break; case 'drones': play('drones'); break; case 'ready': play('ready', { volume: .4 }); break; case 'missed': H.feed('Missed you', '#8fe3b4'); break;
      case 'phase': from('phase', d.u.pos, 1, 6000); break;
      case 'tell': out.x.push(['hit', [d.id, d.dmg, d.how]]); break;
      case 'down': down(d.how); break;
    }
  }
  const SAY = { good: 'good', bad: 'bad' }; function told(text, kind = '') { if (!st || !text) return; if (X.isHost() && !alone()) out.m.push(['say', [text, kind]]); if (kind === 'big') { g.ui.big(text); play('good', { volume: .6 }); return; } if (kind) play(kind === 'bad' ? 'bad' : 'good', { volume: .5 }); g.ui.say(text, SAY[kind]); }

  // ---------------- in and out ----------------
  // the mission as a friend sees it: everything in it comes from the host
  const far1 = d => { const S = R.MISSIONS[d.i] || { n: d.i === R.PATROL ? 'Patrol' : 'Free flight', kind: d.i === R.PATROL ? 'patrol' : 'free', light: 'day' }, ring = a => ({ pos: a.slice(0, 3), dir: a.slice(3, 6), r: a[6], done: false }); return { i: d.i, S, state: 'fly', lost: '', time: 0, ring: 0, rings: (d.r || []).map(ring), gates: (d.q || []).map(ring), spots: [], targets: [], boss: [], lives: d.n || 3, done: 0, at: d.at || [0, 500, -1400], G: [], K: [], x: false, guest: true, goals() { return this.G; }, marks() { return this.K; }, extra() { return this.x; }, entry() { return d.e || { pos: [0, 700, -1000], heading: 0, far: false }; }, tick() {}, start() {} }; };
  const place = () => { const l = X.people(), k = max(0, l.indexOf(g.me.uid)); return { k, n: l.length }; };
  function join(where) {
    const { F, m } = st, { k, n } = place(); let u; if (where === 'air') { const e = m.entry(), s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 70; u = F.join(st.type, { pos: [e.pos[0] + cos(e.heading) * s, e.pos[1], e.pos[2] + sin(e.heading) * s], heading: e.heading, speed: AIRCRAFT[st.type].top * .86, v: X.me() }); st.thr = .85; } else { u = F.join(st.type, { pos: [RUN.x + (n > 1 ? (k % 2 ? 11 : -11) : 0), HOME.y, 560 + floor(k / 2) * 34], heading: 0, speed: 0, v: X.me() }); st.thr = 0; }
    st.ch = chase(u.p, { far: st.far }); cur.x = 0; cur.y = where === 'air' ? 0 : .02; st.hov = false; st.fall = null; st.gone = false; st.was = { burn: 0, down: u.p.down, gear: u.p.wantGear, fast: false }; st.hp = u.hp;
  }
  // d: { id, i } and for a friend's mission { r rings, q gates, e the way in, at, n planes left }
  function enter(d, { type }) { shownG = '-';
    const host = X.isHost(), F = createFight({ map: W.map, on: happen, host }); out = { x: [], p: [], m: [] }; sumKey = ''; F.clear(); F.ringed = n => play(n > 0 ? 'ring' : 'found', { volume: .6 });
    const m = host ? createMission(F, d.i, { men: max(1, X.people().length), say: told }) : far1(d); m.lives = host ? 3 + (X.people().length - 1) * 2 : m.lives;
    st = { id: d.id, i: d.i, F, m, type, host, t: 0, far: type === 'b2' ? 46 : type === 'sr72' ? 34 : 24, free: d.i === R.FREE, least: 1, zoom: 0, hit: {}, state: 'fly', wonAt: 0, endT: 0, over: false, beep: 0, aired: false, hint: null, jumped: false, home: false, seen: X.seen(), kills: 0 };
    join('home'); view.start(F, m); g.hp = 100; return st;
  }
  // host: what the friends need to know to fly along
  const invite = () => { const { m } = st, q = a => [...a.pos.map(round), ...(a.dir || [0, 0, -1]).map(x => round(x * 100) / 100), a.r || 40], e = m.entry(); return { id: st.id, i: st.i, r: (m.rings || []).map(q), q: (m.gates || []).map(q), e: { pos: e.pos.map(round), heading: round(e.heading * 100) / 100, far: e.far }, at: m.at.map(round), n: m.lives }; };
  function leave(o = {}) { if (!st || st.over) return; st.over = true; const { F, m } = st, won = m.state === 'won'; flush(1, true); X.done({ id: st.id, i: st.i, won, home: won && !!(o.home || st.home), whole: won && st.least >= .5, extra: won && !!m.extra(), kills: F.mine || 0, credits: F.credits || 0, wave: m.done || 0, t: m.time || 0, why: m.state === 'lost' ? m.lost || 'You lost all planes.' : '', free: st.free }); }
  function drop() { if (!st) return; view.clear(); st.F.clear(); st = null; H.draw(0, null); }
  const jump = () => { if (!st || st.jumped || st.over) return; st.jumped = true; g.veil.to = 1; const s = st; setTimeout(() => { if (st !== s || s.over) return; if (!s.F.me.dead) { const { hp, heat } = { hp: s.F.me.hp, heat: s.F.me.p.heat }; join('air'); s.F.me.hp = hp; s.F.me.p.heat = heat; W.ground.tick(s.F.me.pos[0], s.F.me.pos[2], true); } g.veil.to = 0; }, 420); };

  // ---------------- shot down ----------------
  function down(how) {
    const u = st.F.me, p = u.p; st.least = 0; st.deadT = 0; g.ride && (g.ride.far = 1); st.fall = { v: [...p.vel], spin: [(random() - .5) * 1.6, (random() - .5) * .9, (random() < .5 ? -1 : 1) * (2 + random() * 2.4)] }; st.ch.shake = g.settings.shake ? 1.2 : 0; play(how === 'water' ? 'splash' : 'down'); if (how === 'water' || how === 'ground') { st.gone = true; view.boom([p.pos[0], max(.5, p.pos[1]), p.pos[2]], how === 'water' ? 2 : 2.6, { water: how === 'water' }); }
    if (!st.free) { if (X.isHost()) lose1(); else out.x.push(['down', 1]); } g.ui.big(how === 'water' ? 'Into the sea' : how === 'ground' ? 'Crashed' : 'Shot down', st.free || st.m.state === 'won' ? '' : left1(X.isHost() ? st.m.lives : max(0, st.m.lives - 1)));
  }
  const left1 = n => (n > 0 ? `${n} ${n === 1 ? 'plane' : 'planes'} left` : 'No planes left');
  const lose1 = () => { const m = st.m; if (m.state === 'won') return; m.lives = max(0, m.lives - 1); if (!m.lives && X.isHost() && m.state !== 'lost') { m.out = true; } };
  function dead(dt) {
    const u = st.F.me, f = st.fall; st.deadT += dt; if (f && !st.gone) { f.v[1] -= 15 * dt; u.pos = u.p.pos = add(u.p.pos, f.v, dt); u.vel = u.p.vel = f.v; const q = mul(u.p.quat, [f.spin[0] * dt / 2, f.spin[1] * dt / 2, f.spin[2] * dt / 2, 1]), l = hypot(...q); u.quat = u.p.quat = q.map(x => x / l); const y = W.map.ground(u.pos[0], u.pos[2]); if (u.pos[1] <= y + 1) { st.gone = true; const wet = W.map.water(u.pos[0], u.pos[2]); view.boom([u.pos[0], max(y, .5), u.pos[2]], 2.6, { water: wet }); from(wet ? 'boomWet' : 'boomBig', u.pos, 1, 6000); } }
    if (st.over || st.m.state === 'lost') return; const wait = alone() ? 3.3 : 5; if (st.deadT < wait) { if (st.deadT > wait - .45 && (st.free || st.m.state === 'won' || st.m.lives > 0)) g.veil.to = 1; return; } if (st.m.state === 'won') { leave(); return; }
    if (!st.free && st.m.lives <= 0) { g.veil.to = 0; return; } const air = st.m.state === 'on' || st.jumped; join(air ? 'air' : 'home'); W.ground.tick(st.F.me.pos[0], st.F.me.pos[2], true); g.veil.to = 0;
  }
  const lost = why => { const m = st.m; if (m.state === 'lost' || m.state === 'won') return; if (m.lose) m.lose(why); else { m.state = 'lost'; m.lost = why; } };

  // ---------------- steering ----------------
  const wide = () => g.w / g.h, aimAt = (x, y) => { cur.x = clamp(x, -wide() * .94, wide() * .94); cur.y = clamp(y, -.92, .92); };
  // the mouse: with the pointer held the cursor is the game's own, without it lies where the pointer is
  function mouse(e) { if (!st || g.touch || g.ui.isOpen || g.free.on) return; if (document.pointerLockElement) { if (abs(e.movementX) > 500 || abs(e.movementY) > 500) return; const k = 2.5 * g.settings.camera / g.h; aimAt(cur.x + e.movementX * k, cur.y - e.movementY * k); } else { const z = window.uiZoom || 1, r = g.gl.domElement.getBoundingClientRect(); aimAt(((e.clientX - r.left) / r.width * 2 - 1) * wide(), 1 - (e.clientY - r.top) / r.height * 2); void z; } }
  function key(k) { if (!st || st.F.me.dead) return false; const p = st.F.me.p; if (k === 'e') st.hit.missile = true; else if (k === 'r') st.hit.special = true; else if (k === 'q') st.hit.flare = true; else if (k === 'g') { if (!p.down) { st.gear = !p.wantGear; } } else if (k === 'h') { if (p.P.v) { st.hov = !st.hov; play('hover'); } } else return false; return true; }
  function control(dt) {
    const k = g.keys, u = st.F.me, p = u.p, busy = g.ui.isOpen || g.free.on || !!(g.chat && g.chat.typing), pad = H.pad, c = {}; const taps = g.touch ? H.take() : {};
    if (busy) { cur.x = lerp(cur.x, 0, min(1, dt * 5)); cur.y = lerp(cur.y, .04, min(1, dt * 5)); } else if (g.touch) { const a = min(1, dt * 10); cur.x = lerp(cur.x, g.joy.x * min(1.25, wide() * .7), a); cur.y = lerp(cur.y, -g.joy.y * .82, a); }
    if (taps.hover && p.P.v) { st.hov = !st.hov; play('hover'); } const hov = p.hover > .5;
    if (g.touch) { if (p.down) st.thr = pad.boost ? 1 : pad.brake ? 0 : st.aired ? 0 : st.thr * (p.speed > 8 && !st.aired ? 1 : 0); else st.thr = pad.brake ? 0 : .86; } else if (!hov) { if (k.w) st.thr = min(1, st.thr + dt * .9); if (k.s) st.thr = max(0, st.thr - dt * 1.1); }
    c.throttle = st.thr; c.boost = g.touch ? pad.boost && !hov : !!k.shift && !hov; c.brake = g.touch ? pad.brake && !hov : !!k[' '] && !hov; c.turn = g.touch ? 0 : (k.d ? 1 : 0) - (k.a ? 1 : 0);
    if (hov) { c.ahead = g.touch ? -g.joy.y : (k.w ? 1 : 0) - (k.s ? 1 : 0); c.slide = c.turn; c.lift = g.touch ? (pad.boost ? 1 : pad.brake ? -1 : 0) : (k[' '] ? 1 : 0) - (k.shift ? 1 : 0); if (g.touch) cur.y = 0; } if (p.P.v) c.hover = st.hov; if (p.P.v && st.hov && !p.wantHover && p.hover < .05 && p.speed > p.P.lift * 2.1) { st.hov = false; H.feed('Slow down first'); }
    if (st.gear !== undefined) { c.gear = st.gear; st.gear = undefined; } if (!busy) { c.fire = g.touch ? pad.fire : g.pressing; c.missile = st.hit.missile || taps.missile; c.flare = st.hit.flare || taps.flare; const X1 = u.arm.extra, hold = X1 && (X1.id === 'rocket' || X1.id === 'bomb'); c.special = st.hit.special || taps.special || (hold && !g.touch && k.r); } st.hit = {}; c.touch = g.touch; c.aim = st.ch.aim; c.up = st.ch.up; u.aim = st.ch.aim; u.touch = g.touch;
    if (st.god) { p.heat = 1; p.tired = false; } if (st.all) { u.m = max(u.m, u.arm.msl.n || 0); if (u.arm.extra) u.x = max(u.x, u.arm.extra.n); u.fl = max(u.fl, u.flMax); } return c;
  }

  // ---------------- every picture ----------------
  function drive(dt) {
    if (!st) return; const { F, m, ch } = st, u = F.me, p = u.p; if (st.over) { look(dt); return; } if (g.free.on && alone()) { g.run.pos.x = p.pos[0] * U; g.run.pos.y = p.pos[1] * U; g.run.pos.z = p.pos[2] * U; return; } st.t += dt; pals(dt);
    if (u.dead) { F.step(dt, {}); dead(dt); if (!st || st.over) return; } else { const c = control(dt); F.step(dt, c); if (F.me !== u) return; feel(dt, c); }
    if (st.host) m.tick(dt); if (m.out && m.state !== 'won' && m.state !== 'lost' && (m.outT = (m.outT || 0) + dt) > 2.4) lost('You lost all planes.'); if (m.state !== st.state) changed(m.state); if (st.m.state === 'won') st.wonT = (st.wonT || 0) + dt; if (st.endT > 0 && (st.endT -= dt) <= 0) { leave(); return; } const me = F.me; st.least = min(st.least, me.least); g.hp = round(clamp(me.hp / me.max) * 100);
    if (!me.dead && me.p.down && me.p.speed < 9 && st.aired && flat(me.pos)) { st.stood = (st.stood || 0) + dt; if (st.m.state === 'won' && st.stood > .7) { st.home = true; play('win', { volume: .5 }); leave({ home: true }); return; } } else st.stood = 0;
    look(dt); flush(dt);
  }
  function changed(s) {
    st.state = s; if (s === 'won') { play('win'); g.ui.big(st.i === R.PATROL ? 'Patrol' : 'Mission complete', !st.F.me.dead ? 'Land at home for a quarter more credits' : ''); } else if (s === 'lost') { play('lost'); g.ui.big('Mission failed', st.m.lost || ''); st.endT = 4.2; } else if (s === 'on') { st.jumped = true; }
  }
  // what one feels and hears of the plane
  function feel(dt, c) {
    const u = st.F.me, p = u.p, w = st.was; if (p.burn > .5 && !w.burn) play(u.type === 'p51' ? 'pass' : 'burner', { volume: .5 }); w.burn = p.burn > .5; if (p.wantGear !== w.gear && p.time > .2) play('gear', { volume: .6 }); w.gear = p.wantGear; if (p.down && !w.down) { play('tyres', { volume: clamp(.3 + (p.touch || 2) / 9) }); if (g.settings.shake) st.ch.shake = max(st.ch.shake, .3); } w.down = p.down; if (!p.down && p.height > 12) { st.aired = true; }
    const quick = p.speed > 316; if (quick && !w.fast && !st.still) play('boom1', { volume: .5, gap: 9 }); w.fast = quick && p.speed > 308; if (u.warn === 2) { st.beep -= dt; if (st.beep <= 0) { st.beep = clamp(u.warnD / 1500, .13, .45); play('warn2', { volume: .5 }); } } if (u.pull) play('pullup', { volume: .5, gap: .7 });
    for (const q of st.F.units) if (q.kind === 'jet' && !q.dead && q.side === 1) { const d = dist(q.pos, u.pos); if (d < 130 && !(q.passT > st.t) && len(sub(q.vel, u.vel)) > 150) { q.passT = st.t + 4; from('pass', q.pos, .9, 1400); } } void c;
  }
  const pose = () => { const p = st.F.me.p, a = st.F.me.dead ? p : p.now(); return { pos: a.pos, quat: a.quat }; };
  // the camera behind the plane; it takes the pose between two steps, so nothing shakes at any frame rate
  function look(dt) {
    const u = st.F.me, p = u.p, q = pose(), s = Object.create(p), T = st.ch; if (u.dead) { st.zoom = lerp(st.zoom, 0, min(1, dt * 6)); const C = T.pos, to = norm(sub(q.pos, C)), f = turn(T.quat, [0, 0, -1]); const a = Math.acos(clamp(dot(f, to), -1, 1)); if (a > .001 && !st.gone) { const ax = norm([f[1] * to[2] - f[2] * to[1], f[2] * to[0] - f[0] * to[2], f[0] * to[1] - f[1] * to[0]]), h = a * min(1, dt * 3) / 2, r = mul([ax[0] * sin(h), ax[1] * sin(h), ax[2] * sin(h), cos(h)], T.quat), l = hypot(...r); T.quat = r.map(x => x / l); } const v = mix([0, 0, 0], p.vel || [0, 0, 0], st.gone ? 0 : max(0, .8 - st.deadT * .5)); T.pos = add(T.pos, v, dt); T.pos[1] = max(T.pos[1], W.map.ground(T.pos[0], T.pos[2]) + 5); } else {
      s.pos = q.pos; s.quat = q.quat; s.axes = () => ({ f: turn(q.quat, [0, 0, -1]), u: turn(q.quat, [0, 1, 0]), r: turn(q.quat, [1, 0, 0]) }); st.zoom = lerp(st.zoom, g.turning && !g.ui.isOpen && !g.touch ? 1 : 0, min(1, dt * 9)); T.far = st.far * clamp(g.cam.zoom / 19, .62, 1.9) * (1 - st.zoom * .25); T.step(dt, s, { x: cur.x, y: cur.y, zoom: st.zoom, still: g.still }); const y = W.map.ground(T.pos[0], T.pos[2]) + 2.4; if (T.pos[1] < y) T.pos = [T.pos[0], y, T.pos[2]]; }
    const r = g.run; r.pos.x = q.pos[0] * U; r.pos.y = q.pos[1] * U; r.pos.z = q.pos[2] * U; if (r.vel) { r.vel.x = r.vel.y = r.vel.z = 0; } const f = turn(T.quat, [0, 0, -1]); g.cam.yaw = Math.atan2(-f[0], -f[2]); r.yaw = g.cam.yaw; (g.focus ||= { x: 0, y: 0, z: 0 }); g.focus.x = r.pos.x; g.focus.y = r.pos.y; g.focus.z = r.pos.z; st.pose = q;
  }
  function camera() {
    if (!st) return false; const c = g.camera, T = st.ch, p = st.F.me.p; let pos = T.pos, q = T.quat; if (g.keys.c && !st.F.me.dead && !g.ui.isOpen && !(g.chat && g.chat.typing)) { const f = turn(q, [0, 0, -1]), u = turn(q, [0, 1, 0]); pos = add(add(st.pose.pos, f, T.far), u, 5.2); q = mul(q, [0, 1, 0, 0]); st.back = true; } else st.back = false; void p; c.position.set(pos[0] * U, pos[1] * U, pos[2] * U); c.quaternion.set(...q); if (abs(c.fov - T.fov) > .02 || c.near !== 1 || c.far !== 60000) { c.fov = T.fov; c.near = 1; c.far = 60000; c.updateProjectionMatrix(); } return true;
  }
  // the pixels of the cursor
  const dot2 = () => [(cur.x / wide() + 1) / 2 * g.w, (1 - cur.y) / 2 * g.h];
  // one line that says what to do next, only while somebody hasn't done it yet
  // a hint goes away by itself after 9 seconds and comes back with the next flight
  function calm(h, dt) { if (!h) return null; const k = h[1]; if (!st.aired || st.m.state === 'won') return h; const n = st.told ||= {}; n[k] = (n[k] || 0) + dt; return n[k] > 9 ? null : h; }
  function hint() {
    const u = st.F.me, p = u.p, s = st.seen, t = g.touch; if (u.dead || st.over) return null; if (!st.aired) { if (p.speed < p.P.lift * .82) return st.thr > .9 ? null : t ? ['', 'Hold the upper button to take off'] : ['W', 'Full throttle']; return p.down ? ['', t ? 'Pull the stick up' : 'Move the mouse up'] : null; }
    if (st.m.state === 'won' || st.free) { const d = hypot(p.pos[0] - RUN.x, p.pos[2]); if (st.m.state === 'won' && d < 2600 && !p.down) return p.speed > p.P.lift * 1.7 ? [t ? '' : 'S', t ? 'Brake to land on the runway' : 'Slow down and land on the runway'] : ['', 'Land on the runway']; if (p.down) return st.m.state === 'won' && flat(p.pos) ? [t ? '' : 'Space', 'Stop'] : null; }
    if (p.P.v && st.m.state === 'on') { const k = st.m.S && st.m.S.kind === 'hover' && st.m.marks()[0], d = k ? hypot(k.pos[0] - p.pos[0], k.pos[2] - p.pos[2]) : 1e9; if (p.hover > .5) { if (p.down) return null; return d < 45 ? [t ? '' : 'Shift', t ? 'Hold the lower button to go down' : 'Down'] : !s.ahead && k ? (p.speed > 14 && st.t - (st.hovT ||= st.t) > 4 ? (s.ahead = 1, g.dirty = true, null) : [t ? '' : 'W', t ? 'Push the stick ahead' : 'Ahead']) : null; } if (k && d < 1300) return p.speed > p.P.lift * 2.1 ? [t ? '' : 'S', 'Slow down'] : [t ? '' : 'H', t ? 'Press the hover button' : 'Hover']; }
    if (!s.burn) { if (p.burn > .6) { s.burn = 1; g.dirty = true; } else if (st.t > 14 && p.height > 60 && st.m.state !== 'won') return [t ? '' : 'Shift', t ? 'Hold the upper button for the afterburner' : 'Afterburner']; }
    if (u.lock && u.lockT >= 1 && !s.msl && u.m > 0) { if (st.F.msls.some(m => m.by === u)) { s.msl = 1; g.dirty = true; } else return t ? ['', 'Locked: fire a missile'] : ['E', 'Missile']; }
    if (!s.gun && u.lock && dist(u.lock.pos, u.pos) < 900) { if (u.shooting) { s.gun = 1; g.dirty = true; } else return t ? null : ['Left click', 'Gun']; } return null;
  }
  let shownG = '';
  function draw(dt, t) {
    if (!st) return; const { F, m } = st, u = F.me, p = u.p, q = st.pose || pose(), own = X.own(); if (own) { own.root.visible = !st.gone; own.show({ ...sit(st.type, p.down ? clamp(1 - p.speed / 33) : 0, q.pos, q.quat), stick: p.stick, gear: p.gear, burn: u.dead ? 0 : p.burn, rpm: u.dead ? .1 : p.rpm, brake: p.brake, hover: p.hover, wheel: p.wheel, speed: p.speed, canopy: 0 }, dt, t); own.soot(u.dead ? 1 : clamp((1 - u.hp / u.max) * .7)); }
    view.tick(g.free.on && alone() ? 0 : dt, t, { friends: [...F.pals.values()], pose: q }); const marks = st.over ? [] : m.state === 'won' ? [{ pos: [RUN.x, HOME.y + 20, 0], k: 'go' }] : m.marks();
    H.draw(dt, st.over ? null : { F, m, cur: dot2(), thr: st.thr, on: !g.free.on && !st.back, marks, pals: [...F.pals.values()], hint: g.ui.isOpen ? null : calm(hint(), dt), text: null });
    const G = st.over ? [] : m.state === 'won' ? [{ t: u.dead ? '' : 'Land at home', k: 'home' }] : m.goals(), L = G.filter(x => x.t).map(x => (x.pc ? { t: `${x.t}, ${x.n} percent`, n: 0, of: 0, k: x.t } : { t: x.t, n: x.n || 0, of: x.of || 0, k: x.t })), k = JSON.stringify(L); if (k !== shownG) { shownG = k; g.ui.goals(L); } g.ui.bar('hp', max(0, u.hp), u.max); g.ui.bar('burn', p.heat * 100, 100);
  }
  // a second thing to do (the key F): the way there can be skipped, and after the mission the way back
  const more = () => { if (!st || st.over || st.F.me.dead) return null; const { m } = st, p = st.F.me.p; if (m.state === 'won' && !st.free) return { label: 'Back to the hangar', run: () => leave() }; if (st.free) return { label: 'Back to the hangar', run: () => leave(), known: st.t > 20 && !(p.down && st.aired) }; if (m.state === 'fly' && !st.jumped && st.aired && !p.down && p.height > 40 && m.entry().far) return { label: 'Skip the way there', run: jump }; return null; };

  // ---------------- together ----------------
  const who = id => (id === g.me.uid ? st.F.me : st.F.pals.get(id) || null);
  // what goes along with the own place, eight times a second
  function tell() { if (!st || st.over) return ['b']; const u = st.F.me, p = u.p, q = p.quat; return ['f', st.id, st.type, ...p.pos.map(r1), ...q.map(x => round(x * 999)), ...p.vel.map(round), (u.shooting && !u.dead ? 1 : 0) + (u.dead ? 2 : 0) + (p.down ? 4 : 0) + (p.burn > .4 ? 8 : 0) + (u.touch ? 16 : 0), X.paint()]; }
  function pals(dt) {
    const F = st.F; for (const [uid, o] of g.others) {
      const v = o.more || []; if (v[0] !== 'f' || +v[1] !== st.id || !AIRCRAFT[v[2]]) { F.pals.delete(uid); continue; } let q = F.pals.get(uid);
      if (!q || q.raw !== v) { const n = v.slice(3, 13).map(Number); if (!n.every(x => isFinite(x) && abs(x) < 4e4)) continue; const l = hypot(n[3], n[4], n[5], n[6]) || 1, to = { pos: n.slice(0, 3), quat: n.slice(3, 7).map(x => x / l), vel: n.slice(7, 10) }, f = +v[13] || 0; if (!q || q.type !== v[2]) F.pals.set(uid, q = { id: uid, uid, pal: true, side: 0, kind: 'jet', type: v[2], name: o.data.name || uid, arm: R.ARMS[v[2]], size: AIRCRAFT[v[2]].size, pos: to.pos, quat: to.quat, vel: to.vel, dead: false, t: 0, hp: 1, max: 1 }); q.raw = v; to.pos = add(to.pos, to.vel, .1); q.to = to; q.firing = !!(f & 1); q.dead = !!(f & 2); q.down = !!(f & 4); q.burn = f & 8 ? 1 : 0; q.touch = !!(f & 16); q.paint = X.hue(v[14]); q.rpm = .8; }
      q.t += dt; q.to.pos = add(q.to.pos, q.to.vel, dt); q.pos = add(q.pos, q.vel, dt); q.pos = mix(q.pos, q.to.pos, dist(q.pos, q.to.pos) > 260 ? 1 : clamp(dt * 5)); q.vel = mix(q.vel, q.to.vel, clamp(dt * 6)); let b = q.to.quat; if (q.quat[0] * b[0] + q.quat[1] * b[1] + q.quat[2] * b[2] + q.quat[3] * b[3] < 0) b = b.map(x => -x); const z = q.quat.map((x, i) => lerp(x, b[i], clamp(dt * 9))), l = hypot(...z) || 1; q.quat = z.map(x => x / l);
      if (q.firing && !q.dead) { const G = q.arm.gun; q.gun = (q.gun || 0) - dt; while (q.gun <= 0) { q.gun += 1 / min(20, G.rate); const f = turn(q.quat, [0, 0, -1]), at = add(q.pos, f, q.size); F.bullets.push({ pos: at, was: [...at], vel: add(q.vel, f, SHOT), life: REACH / SHOT, side: 0, by: q, dmg: 0, big: G.dmg > 12, show: true }); g.sfx.play('gunFar', { at: V(q.pos), volume: .6, far: 2600, gap: .1 }); } } else q.gun = 0;
    } for (const id of F.pals.keys()) if (!g.others.has(id)) F.pals.delete(id);
  }
  // messages in a bundle every tenth of a second, the enemies five times a second, the mission when it changes
  function flush(dt, now = false) {
    if (!g.others.size || !g.room || !g.room.on) { out.x.length = out.p.length = out.m.length = 0; return; } if ((outT -= dt) <= 0 || now) { outT = .1; for (const k of ['x', 'p', 'm']) if (out[k].length) { const l = out[k].splice(0); if (k === 'x') { const H1 = new Map(), rest = []; for (const q of l) { if (q[0] !== 'hit') { rest.push(q); continue; } const [id, d, how] = q[1], e = H1.get(id + how); if (e) e[1] = r1(e[1] + d); else H1.set(id + how, [id, r1(d), how]); } const all = [...rest, ...[...H1.values()].map(h => ['hit', h])]; if (!X.isHost()) g.send('x', [st.id, all], g.room.host); } else g.send(k, [st.id, l.slice(0, 40)]); } }
    if (!X.isHost() || !st || st.free) return; const m = st.m; if ((packT -= dt) <= 0 || now) { packT = .2; g.room.state('z', [st.id, st.F.pack(u => (u ? (u.me ? g.me.uid : u.uid || '') : ''))]); } if ((sumT -= dt) <= 0 || now || m.state !== looks) { sumT = .4; looks = m.state; const s = { id: st.id, s: m.state, l: m.lost || '', g: m.goals(), k: m.marks().slice(0, 16).map(k => ({ ...k, pos: k.pos.map(round), ...(k.v !== undefined ? { v: round(k.v * 100) / 100 } : {}) })), r: m.ring, x: m.extra(), d: m.done || 0, n: m.lives, t: round(m.time) }, key = JSON.stringify(s); if (key !== sumKey) { sumKey = key; g.room.state('s', s); } }
  }
  // what comes in
  function event(from1, type, data) {
    if (!st || st.over || !Array.isArray(data) || data[0] !== st.id) return; const F = st.F, at = a => Array.isArray(a) && a.length === 3 && a.every(x => typeof x === 'number' && abs(x) < 3e4), pal = F.pals.get(from1);
    if (type === 'x' && X.isHost()) washed(data[1], (t, d) => { if (t === 'hit' && Array.isArray(d)) { const u = F.by(+d[0]); if (u && !u.dead && u.side === 1 && u.type !== 'base' && pal) F.hurt(u, clamp(+d[1] || 0, 0, 900), pal, ['gun', 'missile', 'bomb', 'ram'].includes(d[2]) ? d[2] : 'gun'); } else if (t === 'down') lose1(); });
    else if (type === 'p' && pal) washed(data[1], (t, d) => { if (t === 'l' && d && at(d.p) && at(d.d)) { const m = F.launch({ ...pal, me: false }, d.t === null ? null : F.by(d.t) || null, { dir: norm(d.d), dmg: 0, top: clamp(+d.v || 500, 100, 1200), kind: ['missile', 'rocket', 'guided', 'spear'].includes(d.k) ? d.k : 'missile', show: true }); m.pos = d.p; } else if (t === 'b' && d && at(d.p) && at(d.v)) F.bombs.push({ pos: d.p, vel: d.v, side: 0, by: pal, show: true, dmg: 0, r: clamp(+d.r || 30, 5, 80) }); else if (t === 'f') F.flare(pal); });
    else if (type === 'm' && from1 === g.room.host) washed(data[1], (t, d) => { if (t === 'say' && Array.isArray(d)) told(String(d[0] || '').slice(0, 90), d[1]); else if (t === 'l' && d && at(d.p) && at(d.d)) { const by = F.by(d.u), u = d.t ? who(d.t) : F.by(d.n); if (!u) return; const m = F.launch(by || { id: 'x', side: 1, pos: d.p, vel: [0, 0, 0], quat: [0, 0, 0, 1] }, u, { dir: norm(d.d), dmg: clamp(+d.h || 30, 0, 80), turn: clamp(+d.a || 40, 5, 90), show: u !== F.me }); m.pos = d.p; } });
  }
  function state(key1, d) {
    if (!st || st.over || X.isHost()) return; const m = st.m; if (key1 === 'z' && Array.isArray(d) && d[0] === st.id) st.F.unpack(String(d[1] || ''), who); else if (key1 === 's' && d && d.id === st.id) { m.state = m.state === 'won' ? 'won' : d.s; m.lost = d.l; m.G = d.g || []; m.K = (d.k || []).filter(k => Array.isArray(k.pos)); for (let i = m.ring; i < d.r; i++) { const q = (m.gates.length ? m.gates : m.rings)[i]; if (q) q.done = true; play('ring', { volume: .5 }); } m.ring = d.r || 0; m.x = !!d.x; m.done = d.d || 0; m.lives = d.n; m.time = d.t; }
  }
  const api = { enter, leave, drop, drive, camera, draw, more, mouse, key, tell, event, state, invite, join, lost, get st() { return st; }, cur, aimAt, pose: () => st && st.pose, over: () => !st || st.over };
  return api;
}
void ISLES;
