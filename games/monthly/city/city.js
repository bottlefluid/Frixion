// March 2027: Lost City. You look for Solmira's five temples, the discs and the Keeper's heart, and for everything the
// people of the city have left behind. Alone, everything runs in this browser; Frixion's server only counts what was found.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { play as open, stop as close, isOpen, swing } from '../engine.js';
import { ICON } from '../icons.js';
import { createKit } from '../../unusual/build.js';
import { Solids } from '../../ocrng/solids.js';
import { createFlame, createMany } from '../world.js';
import * as R from './rules.js';
import { buildMap, areaAt, AREAS, LIFTS } from './map.js';
import { createAir } from './view.js';
import { createMoves } from './moves.js';
import { createCamp } from './camp.js';
import { createWatchers, createRubble } from './folk.js';
import { TOOL, THING, DISC, TREASURE } from './things.js';
import { WAKE, freeCity } from './nature.js';
import { createTemples } from './temples.js';
import { pages, link, SIGN } from './windows.js';
const { PI, sin, cos, min, max, abs, hypot, atan2, exp, floor, round, random } = Math, TAU = PI * 2, A = new THREE.Vector3(), B = new THREE.Vector3(), near1 = (a, b) => atan2(sin(b - a), cos(b - a)), clamp = (v, a, b) => max(a, min(b, v)), num = n => Number(n).toLocaleString('en-US');

let g = null, k = null, map = null, air = null, camp = null, M = null, folk = null, rubble = null, temples = null, w = null, pl = null, T = null, outside = [], frogs = [], papers = [], seeds = [], rungs = null, beam = null, discs = [], flames = new Map(), sparks = [];
let hurtAt = -99, area = '', areaT = 0, cutT = 0, run = null, sendT = 6, sending = false, dead = 0, chirp = 4, tick2 = 0, markT = 0, hint = null, hot = 0, going = false, gateY = 0, ends = null, fireAt = null;
export const world = () => ({ g, w, map, pl, T, camp, folk, M, air, temples });

const freshWorld = () => ({ v: 1, c: 110, at: null, hp: R.HP, tools: [], hold: '', frog: [], page: [], relic: [], flower: [], trial: [], gold: [], best: {}, open: [], fires: [0], rest: 0, temples: 0, t: {}, end: 0, talk: [], q: [], tq: [], seen: [], n: 0 });
export const maxHp = () => R.HP + (w ? w.flower.length : 0) * R.FLOWER_HP, maxBreath = () => R.BREATH + (w ? w.gold.length : 0) * R.SEED_BREATH, has = id => !!w && w.tools.includes(id);
export const day = () => (w.c / R.CYCLE) % 1, isNight = () => { const u = day(); return u > 0.81 && u < 0.985; };
const dirty = () => { g.dirty = true; };

// ---------------- sounds ----------------
const fx = {
  leaf: (T, o, p) => { T(0, { f: 2600 * p, g: 900, t: 0.12, v: 0.2, n: true, q: 0.5 }); T(0.05, { f: 3800 * p, g: 1800, t: 0.09, v: 0.12, n: true }); }, cloth: (T, o, p) => { T(0, { f: 420 * p, g: 1300 * p, t: 0.24, v: 0.34, n: true, a: 0.04, q: 0.5 }); T(0.08, { f: 160, g: 90, t: 0.14, v: 0.2 }); },
  clank: T => { T(0, { f: 1760, g: 1500, t: 0.4, v: 0.14, type: 'triangle' }); T(0, { f: 2640, g: 2300, t: 0.26, v: 0.1 }); T(0, { f: 3000, g: 900, t: 0.06, v: 0.3, n: true }); }, chip: (T, o, p) => { T(0, { f: 1900 * p, g: 700, t: 0.07, v: 0.42, n: true }); T(0, { f: 430 * p, g: 190, t: 0.12, v: 0.3, type: 'triangle' }); T(0.05, { f: 2600, g: 1200, t: 0.08, v: 0.1, n: true }); },
  stone: (T, o, p) => { T(0, { f: 190 * p, g: 90, t: 0.7, v: 0.5, n: 'lowpass', a: 0.08 }); T(0.1, { f: 480 * p, g: 220, t: 0.5, v: 0.2, n: true, a: 0.1, q: 2 }); }, stomp: (T, o, p) => { T(0, { f: 95 * p, g: 40, t: 0.24, v: 0.6 }); T(0, { f: 420 * p, g: 120, t: 0.12, v: 0.3, n: 'lowpass' }); }, crumble: T => { for (let i = 0; i < 9; i++) T(i * 0.05 + random() * 0.03, { f: 900 - i * 60, g: 200, t: 0.16, v: 0.3, n: true }); T(0, { f: 130, g: 36, t: 0.7, v: 0.7 }); },
  rumble: T => { T(0, { f: 240, g: 70, t: 2.2, v: 0.7, n: 'lowpass', a: 0.2, hold: 1.2 }); T(0.1, { f: 52, g: 38, t: 2, v: 0.5, a: 0.2, hold: 1 }); }, burn: T => { T(0, { f: 700, g: 2200, t: 0.5, v: 0.34, n: true, a: 0.1, q: 0.4 }); for (let i = 0; i < 6; i++) T(0.1 + i * 0.1, { f: 2600, g: 700, t: 0.04, v: 0.3, n: true }); },
  frog: (T, o, p) => { for (let i = 0; i < 3; i++) T(i * 0.09, { f: 520 * p + i * 160, g: 780 * p + i * 160, t: 0.09, v: 0.16, type: 'square' }); T(0.28, { f: 1568 * p, t: 0.5, v: 0.12, type: 'triangle' }); T(0.34, { f: 2093 * p, t: 0.6, v: 0.1, type: 'triangle' }); }, page: T => { T(0, { f: 3200, g: 1400, t: 0.16, v: 0.22, n: true, q: 0.6 }); T(0.14, { f: 2400, g: 3600, t: 0.14, v: 0.16, n: true, q: 0.6 }); }, ring: (T, o, p) => { T(0, { f: 988 * p, t: 0.34, v: 0.16, type: 'triangle' }); T(0.05, { f: 1480 * p, t: 0.4, v: 0.1 }); },
  find: T => [0, 5, 9, 12, 17].forEach((n, i) => { T(i * 0.11, { f: 440 * 2 ** (n / 12), t: 0.6, v: 0.13, type: 'triangle' }); T(i * 0.11, { f: 880 * 2 ** (n / 12), t: 0.3, v: 0.05 }); }), gong: T => { for (const [f, v] of [[98, 0.5], [147, 0.3], [208, 0.2], [311, 0.12], [466, 0.06]]) T(0, { f, g: f * 0.985, t: 3.2, v, vib: 0.004, vf: 4 }); }, plate: T => { T(0, { f: 210, g: 90, t: 0.16, v: 0.5 }); T(0, { f: 900, g: 300, t: 0.08, v: 0.3, n: true }); }, lever: T => { T(0, { f: 300, g: 160, t: 0.12, v: 0.3, type: 'square' }); T(0.14, { f: 150, g: 70, t: 0.2, v: 0.5 }); }, dart: (T, o, p) => T(0, { f: 3400 * p, g: 1200, t: 0.13, v: 0.26, n: true, q: 1.4 }),
  drag: T => T(0, { f: 260, g: 180, t: 0.55, v: 0.5, n: 'lowpass', a: 0.06, hold: 0.3 }), snap: T => { T(0, { f: 1600, g: 300, t: 0.07, v: 0.4, n: true }); T(0.02, { f: 260, g: 110, t: 0.2, v: 0.3, type: 'triangle' }); }, hum: T => { T(0, { f: 660, g: 990, t: 0.8, v: 0.12, a: 0.2 }); T(0.1, { f: 990, g: 1320, t: 0.8, v: 0.08, a: 0.2 }); }, spike: T => { T(0, { f: 2600, g: 1800, t: 0.12, v: 0.2, type: 'sawtooth' }); T(0, { f: 1200, g: 500, t: 0.07, v: 0.3, n: true }); }, bat: (T, o, p) => T(0, { f: 5200 * p, g: 4200, t: 0.05, v: 0.12 }), bird1: (T, o, p) => { for (let i = 0; i < 3; i++) T(i * 0.15, { f: 2300 * p, g: 3100 * p, t: 0.11, v: 0.1 }); }, bird2: (T, o, p) => { T(0, { f: 1500 * p, g: 900 * p, t: 0.34, v: 0.12, vib: 0.05, vf: 18 }); T(0.4, { f: 1500 * p, g: 800 * p, t: 0.5, v: 0.12, vib: 0.05, vf: 18 }); }, bird3: (T, o, p) => { for (let i = 0; i < 5; i++) T(i * 0.09, { f: 3400 * p - i * 200, t: 0.05, v: 0.08 }); }, croak: (T, o, p) => { for (let i = 0; i < 2; i++) T(i * 0.2, { f: 170 * p, g: 230 * p, t: 0.14, v: 0.16, type: 'sawtooth', vib: 0.2, vf: 40 }); }, howl: T => { T(0, { f: 260, g: 390, t: 1.4, v: 0.14, a: 0.3, vib: 0.03 }); T(1.2, { f: 390, g: 210, t: 1.4, v: 0.12, a: 0.2, vib: 0.03 }); },
};
const loops = { cicada: { soft: true, f: 4600, q: 4, sway: 0.5 }, river: { soft: true, f: 760, q: 0.35, sway: 0.15 }, beam: { type: 'sine', tones: [440, 660, 662], f: 1600 }, sand: { soft: true, f: 1900, q: 0.5 } };

// ---------------- your health ----------------
export function hurt(n, from) {
  if (!w || g.own.safe || dead || !n || w.end === 2) return; if (g.t - hurtAt < 0.35) return; hurtAt = g.t; w.hp = max(0, w.hp - n); g.ui.hit(0.3 + n / 80); g.sfx.play('hurt'); g.kick(0.5); if (from && from.x !== undefined && M.mode !== 'climb') { const dx = g.run.pos.x - from.x, dz = g.run.pos.z - from.z, d = hypot(dx, dz) || 1; g.run.vel.x += dx / d * 15; g.run.vel.z += dz / d * 15; g.run.vel.y = max(g.run.vel.y, 13); g.run.ground = false; } if (w.hp <= 0) die();
}
export const heal = n => { const b = w.hp; w.hp = min(maxHp(), w.hp + n); if (w.hp > b + 4) g.sfx.play('heal', { gap: 400 }); };
function die() { if (dead) return; dead = 1; g.sfx.play('die'); M.drop(); g.pose = 4; g.rooted = true; stopRun(); g.ui.big('You passed out', T ? 'You wake up at the last door.' : 'You wake up at the last fire.', 'bad'); setTimeout(() => { if (g && g.mode === 'play') g.veil.to = 1; }, 1100); setTimeout(() => { if (!g || g.mode !== 'play' || !w) return; w.hp = maxHp(); back(); g.pose = undefined; g.rooted = false; dead = 0; M.full(); g.veil.to = 0; dirty(); }, 1900); }
function back() { if (T) { const s = T.spot(); g.run.put(s.x, s.y + 0.1, s.z, s.ry || 0); g.cam.yaw = (s.ry || 0) + PI; folk.clear(); T.again(); } else { const f = map.fires[w.rest] || map.fires[0]; stand(f); for (const o of folk.all) if (o.mode !== 'dead') { Object.assign(o, o.h, { mode: 'sleep', hp: o.T.hp }); } } }
function stand(f) { const a = f.i === 0 ? 0 : 0.6, x = f.x + sin(a) * 5.4, z = f.z + cos(a) * 5.4; g.run.put(x, map.walk.floor(x, f.y + 5, z, 0.7) + 0.1, z, a + PI); g.cam.yaw = f.i === 0 ? 0.25 : a; g.cam.pitch = 0.3; g.cam.near = undefined; }

// ---------------- what you found: into your world, and to the server ----------------
const KIND = { frog: 'Golden Frog', page: 'Diary page', relic: 'Treasure', flower: 'Sun Flower', trial: 'Run' };
export function found(kind, i, quiet) {
  if (w[kind].includes(i)) return false; w[kind].push(i); w.q.push([kind, i]); dirty(); sendT = min(sendT, 2.5); const n = w[kind].length;
  if (!quiet) { if (kind === 'frog') { g.sfx.play('frog', { pitch: 0.9 + random() * 0.3 }); feed(`Golden Frog ${n} of ${R.FROGS}`); if (n === R.FROGS) g.ui.big('All 60 Golden Frogs', '', 'good'); } else if (kind === 'page') { g.sfx.play('page'); g.ui.open('page', i); } else if (kind === 'relic') { g.sfx.play('find'); g.ui.big(R.RELICS[i].name, R.RELICS[i].text, 'good'); if (n === 20) g.ui.big('All 20 treasures', 'They stand in the open tent at the camp.', 'good'); } else if (kind === 'flower') { g.sfx.play('great'); w.hp = maxHp(); g.ui.big('Sun Flower', `Your health goes up to ${maxHp()}.`, 'good'); } } g.ui.show(); return true;
}
const feed = t => g.ui.say(t, 'good');
const inList = (s, i) => String(s || '').split(',').includes(String(i));
function send(dt) {
  if ((sendT -= dt) > 0 || sending || !(w.q.length || w.tq.length)) return; sendT = 9; sending = true; const W = w, prize = a => { if (a && a.orbs) g.ui.say(`${num(a.orbs)} Orbs for what you found`, 'good'); };
  (async () => {
    if (W.q.length) { const l = W.q.slice(0, 40); try { const a = await g.ask('find', { l }), me = (a && a.me) || {}; prize(a); W.q = W.q.filter(q => !inList(me[q[0]], q[1])); } catch (e) { if (e.status === 400) W.q = W.q.filter(q => !l.includes(q)); sendT = 24; } }
    if (W.tq.length) { const q = W.tq[0]; try { const a = q === 'end' ? await g.ask('end') : await g.ask('temple', { i: q }); prize(a); W.tq.shift(); } catch (e) { if (e.status === 400) W.tq.shift(); sendT = 24; } }
  })().finally(() => { sending = false; if (g) g.dirty = true; });
}
const alarm = p => { if (folk.alarm(p, 52, 2)) g.ui.say('A Watcher has woken up.', 'bad'); };

// ---------------- in and out of the temples ----------------
const show = v => { for (const o of outside) { if (v) { o.visible = o.userData.was !== false; } else { o.userData.was = o.visible; o.visible = false; } } };
export async function enter(id, quiet) {
  if (going || T) return; going = true; g.rooted = true; g.veil.to = 1; if (!quiet) g.sfx.play('rumble'); g.ui.close(); stopRun(); M.drop(); await wait(g.still ? 80 : 420); if (!g || g.mode !== 'play') { going = false; return; }
  try { rubble.clear(); w.back = [round(g.run.pos.x * 10) / 10, round(g.run.pos.y * 10) / 10, round(g.run.pos.z * 10) / 10, round(g.run.yaw * 100) / 100]; show(false); T = await temples.make(id, w.t[id] ||= {}); w.in = id; pl = T; g.world.walk = T.walk; g.world.land = T.land; g.run.enter({ walk: T.walk, place: g.world }); M.enter(T); folk.keep = folk.all.splice(0); folk.enter(T); T.begin(); const s = T.spot(); g.run.put(s.x, s.y + 0.1, s.z, s.ry || 0); g.cam.yaw = (s.ry || 0) + PI; g.cam.pitch = 0.28; g.cam.near = undefined; g.focus = null; const q = R.TEMPLE[id]; g.ui.big(id === 'end' ? 'The Great Pyramid' : q.name, T.text || ''); dirty(); } catch (e) { console.error(e); g.ui.say('The temple could not be opened.', 'bad'); going = false; g.rooted = false; leave(true); return; }
  await wait(60); g.veil.to = 0; g.rooted = false; going = false;
}
export async function leave(quiet) {
  if (going) return; going = true; g.rooted = true; g.veil.to = 1; M.drop(); await wait(g.still || quiet ? 40 : 420); if (!g) return; const id = w && w.in; closeTemple(); if (w) { w.in = ''; const d = id && (id === 'end' ? map.gateDoor : map.doors[id]); if (d) { const x = d.x + sin(d.ry) * 9, z = d.z + cos(d.ry) * 9; g.run.put(x, map.walk.floor(x, d.y + 6, z, 0.7) + 0.1, z, d.ry); g.cam.yaw = d.ry + PI; } dirty(); } await wait(60); if (!g) return; g.veil.to = 0; g.rooted = false; going = false; if (id) goalText();
}
function closeTemple() { if (T) { T.dispose(); T = null; folk.clear(); folk.all.push(...(folk.keep || [])); folk.keep = null; rubble.clear(); show(true); } pl = map; g.world.walk = map.walk; g.world.land = map.land; g.run.enter({ walk: map.walk, place: g.world }); M.enter(map); folk.enter(map); g.focus = null; }
const wait = ms => new Promise(r => setTimeout(r, ms));
// a temple is done: its tool, its disc
export function won(id) {
  const q = R.TEMPLE[id]; if (id === 'end') { finish(); return; } if (w.temples <= q.i) { w.temples = q.i + 1; w.tq.push(q.i); sendT = min(sendT, 2); } if (q.gift !== 'heart' && !w.tools.includes(q.gift)) { w.tools.push(q.gift); g.hold(q.gift === 'glider' ? null : q.gift); w.hold = g.held || ''; } g.sfx.play('great'); g.ui.big(q.gift === 'heart' ? q.disc : R.TOOLS[q.gift].name, q.gift === 'heart' ? 'All five discs. Bring them to the Great Pyramid.' : R.TOOLS[q.gift].text, 'good'); dirty(); g.ui.show(); goalText();
}
// What the server knows and this save doesn't (a gift of the Owner). base: what it knew when this save began, that belongs to an older one
function known(anew) {
  const s = (g.save1 && g.save1.me) || {}, base = w.base || {}; if (!anew && w.base) {
    for (const k of ['frog', 'page', 'relic', 'flower']) for (const i of String(s[k] || '').split(',').filter(Boolean).map(Number)) if (!inList(base[k], i) && !w[k].includes(i)) w[k].push(i);
    if ((s.temples || 0) > max(base.temples || 0, w.temples)) { w.temples = s.temples; for (const t of R.TEMPLES) if (t.i < w.temples && t.gift !== 'heart' && !w.tools.includes(t.gift)) w.tools.push(t.gift); if (w.temples && !w.tools.includes('machete')) w.tools.unshift('machete'); }
  }
  w.base = { frog: s.frog || '', page: s.page || '', relic: s.relic || '', flower: s.flower || '', temples: s.temples || 0 };
}
function finish() { if (w.end) return; w.end = 1; w.tq.push('end'); sendT = 2; dirty(); g.ui.big('Solmira is awake', 'The heart beats again.', 'good'); }

// ---------------- where to go next ----------------
export function goal() {
  if (!has('machete')) return { t: 'Talk to Mara at the camp', at: camp.people[0], up: 7 }; if (T) return T.goal ? T.goal() : null;
  if (w.temples < 5) { const q = R.TEMPLES[w.temples], d = map.doors[q.id]; return { t: `Find the ${q.name}`, at: d, up: 9, id: q.id }; }
  if (!w.end) return { t: 'Bring the five discs to the Great Pyramid', at: map.gateDoor, up: 10 }; return null;
}
function goalText() { if (g && w && !T) { const q = goal(); if (q && q.id) g.ui.say(R.TEMPLE[q.id].text); } }
function marks() {
  const p = g.run.pos, L = [], q = goal(); if (run) { const r = run.rings[run.i]; if (r) L.push({ k: 'run', x: r.x, y: r.y, z: r.z, icon: SIGN.ring, text: '' }); } else if (q && q.at && hypot(p.x - q.at.x, p.z - q.at.z) > 9) L.push({ k: 'goal', x: q.at.x, y: q.at.y + (q.up || 7), z: q.at.z, icon: ICON.star || SIGN.sun, text: '' });
  if (!T && hint && !w.frog.includes(hint.i)) L.push({ k: 'hint', x: hint.x, y: hint.y + 3, z: hint.z, icon: SIGN.frog, text: '' }); else hint = null; if (M.target && !M.mode) L.push({ k: 'ring', x: M.target.x, y: M.target.y + 0.4, z: M.target.z, icon: SIGN.hook, text: '' }); g.ui.marks(L);
}

// ---------------- runs against the clock ----------------
export const clock = s => `${floor(s / 60)}:${String(floor(s % 60)).padStart(2, '0')}.${floor(s * 10 % 10)}`;
export function startRun(id) { const q = map.runs[id], r = R.TRIAL[id]; if (T) return; stopRun(); if (r.needs && !has(r.needs)) { g.ui.say(`This run needs the ${R.TOOLS[r.needs].name}.`, 'bad'); return; } run = { id, i: 0, t: 0, rings: q.rings, wait: 1.6 }; g.ui.big(r.name, `Gold ${r.gold} seconds, silver ${r.silver} seconds`); g.sfx.play('gong'); g.ui.close(); }
function stopRun() { if (run) { run = null; g.ui.top(''); rungs.forEach(m => (m.visible = false)); } }
function runTick(dt, t) {
  if (!run) return; const p = g.run.pos; if (run.wait > 0) { run.wait -= dt; if (run.wait <= 0) g.sfx.play('ring', { pitch: 1.4 }); } else run.t += dt; const r = R.TRIAL[run.id]; if (tick2 <= 0) g.ui.top(`<div class="ci-run"><b>${clock(run.t)}</b><span>${run.i} / ${run.rings.length}</span></div>`);
  rungs.forEach((m, j) => { const q = run.rings[run.i + j]; m.visible = !!q; if (!q) return; const n = run.rings[run.i + j + 1], b = run.i + j ? run.rings[run.i + j - 1] : map.runs[run.id].from; m.position.set(q.x, q.y, q.z); m.rotation.y = n ? atan2(n.x - b.x, n.z - b.z) : atan2(q.x - b.x, q.z - b.z); m.scale.setScalar((j ? 0.66 : 1) * (1 + (g.still ? 0 : sin(t * 5) * 0.04))); }); const q = run.rings[run.i]; if (hypot(p.x - q.x, p.z - q.z) < 5.2 && abs(p.y + 2.6 - q.y) < 5.6) { run.i++; g.sfx.play('ring', { pitch: 1 + run.i * 0.07 }); g.puffs.burst(A.set(q.x, q.y, q.z), '#ffe08a', 12, 12, 0.3); if (run.i >= run.rings.length) { const s = run.t, id = run.id, i = r.i, was = w.best[id]; stopRun(); if (!was || s < was) w.best[id] = round(s * 100) / 100; const gold = s <= r.gold, silver = s <= r.silver; if (silver) found('trial', i, true); if (gold && !w.gold.includes(i)) { w.gold.push(i); g.ui.big('Gold', `${clock(s)}. Your breath goes up to ${maxBreath()}.`, 'good'); g.sfx.play('great'); } else { g.ui.big(gold ? 'Gold' : silver ? 'Silver' : clock(s), silver ? clock(s) : `Silver is ${r.silver} seconds.`, silver ? 'good' : ''); g.sfx.play(silver ? 'good' : 'take'); } dirty(); return; } }
  if (run && run.t > 180) { g.ui.say('The run is over.', 'bad'); stopRun(); }
}

// ---------------- tools ----------------
const facing = (q, r, wide = 1.1) => { const p = g.run.pos, dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); return d < r && (d < 2.4 || abs(near1(g.run.yaw, atan2(dx, dz))) < wide); };
const lockAt = (kind, r = 6.5) => (T ? T.locks : map.locks).find(l => !l.open && (!kind || l.kind === kind) && abs(l.y - g.run.pos.y) < 6 && facing(l, r));
export function hold(id) { if (id && !has(id)) return; g.hold(id === 'glider' ? null : id || null); w.hold = g.held || ''; g.ui.show(); }
function use(g1, first) {
  if (!w || dead || M.mode || g.rooted) return; const id = g.held;
  if (id === 'machete' && g.t > cutT) { cutT = g.t + 0.44; swing(); g.sfx.play('whoosh', { volume: 0.5, pitch: 1.3 }); const y = g.lock ? g.cam.yaw + PI : g.run.yaw; setTimeout(() => { if (g && g.mode === 'play' && w && !dead) chop(y); }, 190); }
  else if (first && id === 'torch' && g.t > cutT) { cutT = g.t + 0.5; swing(); const l = lockAt('roots'); if (l) burn(l); else if (T && T.torch) T.torch(); }
  else if (first && id === 'hook') { cutT = g.t + 0.4; if (!M.shoot()) g.ui.say('Look at a bronze ring.'); }
  else if (first && !id && T && T.press) T.press();
}
function chop(yaw) {
  const p = g.run.pos; if (folk.strike(p, yaw, g.own.kill ? 99 : 1)) return; if (T && T.chop && T.chop(yaw)) return; const l = lockAt('vines'); if (l) { l.heat++; g.sfx.play('leaf', { at: l, pitch: 0.8 }); g.sfx.play('chip', { at: l, volume: 0.25, pitch: 1.6 }); g.puffs.burst(A.set(l.x + l.nx, p.y + 3, l.z + l.nz), '#7fa347', 9, 9, 0.4); l.shake = 1; if (l.heat >= 3 || g.own.kill) openLock(l); }
}
function burn(l) { if (l.burn) return; l.burn = 0.01; const h = new THREE.Group(); h.position.set(l.x + l.nx * 0.8, l.y + 0.4, l.z + l.nz * 0.8); g.scene.add(h); const f = createFlame(h, { w: 6.4, h: 9, still: g.still }); flames.set(l, { h, f }); g.sfx.play('burn', { at: l }); }
export function openLock(l, quiet) {
  if (l.open) return; l.open = true; (T ? T.solids : map.solids).remove(l.solid); if (!T && !w.open.includes(l.id)) { w.open.push(l.id); dirty(); } if (T && T.opened) T.opened(l); if (quiet) { l.mesh.visible = false; return; } l.go = 0.001; g.sfx.play(l.kind === 'eye' ? 'rumble' : 'leaf', { at: l }); if (l.kind === 'vines') { g.sfx.play('good', { volume: 0.5 }); g.puffs.burst(A.set(l.x, l.y + 4, l.z), '#8fb352', 26, 12, 0.6); } if (l.kind === 'eye') { g.sfx.play('gong', { volume: 0.5 }); g.kick(0.3); }
}
function lockTick(dt) {
  for (const l of T ? T.locks : map.locks) {
    if (l.shake > 0) { l.shake = max(0, l.shake - dt * 4); l.mesh.rotation.z = g.still ? 0 : sin(l.shake * 24) * 0.02 * l.shake; }
    if (l.burn) { l.burn += dt; const f = flames.get(l), e = min(1, l.burn / 2); if (f) { f.f.set && f.f.set(min(1, l.burn * 2) * (1 - max(0, l.burn - 1.9) / 1.1)); f.f.update && f.f.update(dt, g.t, g.camera); } l.mesh.scale.set(1, max(0.02, 1 - e * 0.98), 1); if (l.burn > 1.9 && !l.open) openLock(l); if (l.burn > 3) { l.burn = 0; if (f) { f.f.dispose(); f.h.removeFromParent(); flames.delete(l); } } }
    if (l.go) { l.go += dt; const e = l.kind === 'eye' ? min(1, l.go / 1.7) : min(1, l.go / 0.7); if (l.kind === 'eye') l.mesh.position.y = l.y - e * 9; else if (l.kind === 'vines') { l.mesh.scale.y = 1 - e * e * 0.96; l.mesh.position.y = l.y; } if (e >= 1) { l.mesh.visible = false; l.go = 0; } }
    if (l.kind === 'eye' && !l.open && l.heat > 0 && !l.lit) l.heat = max(0, l.heat - dt * 1.5); l.lit = false;
  }
}
// the mirror throws the sunlight where you look, as long as you hold it up in the sun
const sunlit = () => { const p = g.run.pos; if (T) return T.lit ? T.lit(p) : false; if (day() > 0.79 || isNight()) return false; A.set(p.x, p.y + 5.4, p.z); return map.walk.ray(A, g.sunAt, 150) >= 149; };
let noSun = 0;
function mirror(dt) {
  const on = g.held === 'mirror' && (g.pressing || g.keys.f) && !dead && !M.mode && !g.free.on; g.hand.raise && g.hand.raise(on ? 0.25 : 0); if (!on) { beam.visible = false; g.sfx.loop('beam', 0); noSun = 0; return; } const lit = sunlit(); if (!lit) { beam.visible = false; g.sfx.loop('beam', 0); if (!noSun) { noSun = 1; g.ui.say(T ? 'Stand in a ray of sunlight.' : isNight() || day() > 0.79 ? 'The sun is down. Rest at a fire until morning.' : 'There is no sunlight in the shade.'); } return; }
  const q = g.pointer(), p = g.run.pos; A.set(p.x + sin(g.run.yaw) * 1.6, p.y + 4.6, p.z + cos(g.run.yaw) * 1.6); let far = pl.walk.ray(q.from, q.way, 160); const cd = q.from.distanceTo(A); far = max(far, cd + 2); const near2 = T && T.aim ? T.aim(q.from, q.way) : 0; if (near2) far = min(far, near2); B.copy(q.from).addScaledVector(q.way, far).sub(A); const want = B.length(); B.divideScalar(want); const d = pl.walk.ray(A, B, min(150, want + 3)); g.face1 = atan2(B.x, B.z); beam.visible = true; beam.position.copy(A).addScaledVector(B, d / 2); beam.scale.set(1, d, 1); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B); g.sfx.loop('beam', 0.05); const hit = { x: A.x + B.x * d, y: A.y + B.y * d, z: A.z + B.z * d }; if (random() < dt * 20) g.puffs.burst(hit, '#fff2b0', 1, 4, 0.2);
  for (const l of T ? T.locks : map.locks) if (l.kind === 'eye' && !l.open && hypot(l.x - hit.x, l.y + 4.2 - hit.y, l.z - hit.z) < 5) { l.lit = true; l.heat += dt; if (random() < dt * 8) g.sfx.play('ring', { volume: 0.2, pitch: 0.8 + l.heat * 0.5, gap: 180 }); if (l.heat > 1.5) openLock(l); } if (T && T.beam) T.beam(hit, dt, A, B, d); hot = 0.2;
}

// ---------------- what lies around you ----------------
const near = g1 => {
  if (!w || dead || M.mode || going) return null; const p = g.run.pos; if (T) { const q = T.near(); if (q) return q; } else {
    for (const o of camp.people) if (hypot(o.x - p.x, o.z - p.z) < 6.5) return { id: o.id, label: `Talk to ${o.name}`, run: () => g.ui.open('talk', o.id) };
    for (const f of map.fires) if (hypot(f.x - p.x, f.z - p.z) < 6.6 && abs(f.y - p.y) < 5) { const on = w.fires.includes(f.i); return { id: 'fire' + f.i, label: on ? 'Rest' : 'Light the fire', sub: f.name, run: () => (on ? rest(f) : light(f)) }; }
    for (const r of camp.relics) if (!r.on && hypot(r.out.x - p.x, r.out.z - p.z) < 5.5 && abs(r.out.y - p.y) < 6 && !(r.out.lock && !w.open.includes('k' + r.i))) return { id: 'relic' + r.i, label: 'Take', sub: R.RELICS[r.i].name, hold: 0.5, run() { if (found('relic', r.i)) { camp.set(w.relic); alarm(r.out); } } };
    for (const o of papers) if (!w.page.includes(o.i) && hypot(o.x - p.x, o.z - p.z) < 5 && abs(o.y - p.y) < 5) return { id: 'page' + o.i, label: 'Read', sub: 'Diary page', run() { found('page', o.i); } };
    for (const o of seeds) if (!w.flower.includes(o.i) && hypot(o.x - p.x, o.z - p.z) < 6 && abs(o.y - p.y) < 6) return { id: 'flower' + o.i, label: 'Pick', sub: 'Sun Flower', hold: 1, run() { found('flower', o.i); o.go = 0.001; } };
    for (const t of R.TRIALS) { const s = map.runs[t.id].from; if (hypot(s.x - p.x, s.z - p.z) < 6 && abs(s.y - p.y) < 6) return run && run.id === t.id ? { id: 'run', label: 'Stop the run', run: stopRun } : { id: 'run' + t.id, label: 'Start the run', sub: t.name, run: () => startRun(t.id) }; }
    for (const q of R.TEMPLES) { const d = map.doors[q.id]; if (hypot(d.x - p.x, d.z - p.z) < 8 && abs(d.y - p.y) < 6) { const l = map.locks.find(l1 => l1.id === q.id); if (l && !l.open) break; if (q.i > w.temples) return { id: 'no' + q.id, label: 'The door is shut', sub: `The ${R.TEMPLES[w.temples].name} comes first`, run: () => g.sfx.play('no') }; return { id: 'in' + q.id, label: q.i < w.temples ? 'Go in again' : 'Go in', sub: q.name, run: () => enter(q.id) }; } }
    { const d = map.gateDoor; if (hypot(d.x - p.x, d.z - p.z) < 10 && abs(d.y - p.y) < 6) { if (w.temples < 5) return { id: 'gate', label: 'The door is shut', sub: `${w.temples} of 5 discs`, run: () => g.sfx.play('no') }; return w.gate ? { id: 'gate2', label: 'Go in', sub: 'The Great Pyramid', run: () => enter('end') } : { id: 'gate1', label: 'Put in the discs', hold: 1.2, run: putDiscs }; } }
  }
  const l = lockAt(null, 6); if (l) { if (l.kind === 'vines') return { id: 'cut' + l.id, label: 'Cut', sub: has('machete') ? 'Machete' : 'You need a machete', run() { if (!has('machete')) return g.sfx.play('no'); if (g.held !== 'machete') hold('machete'); use(g, true); } }; if (l.kind === 'roots') { if (!l.burn) return { id: 'burn' + l.id, label: has('torch') ? 'Burn the roots' : 'Dry roots', sub: has('torch') ? 'Torch' : 'They would burn well', run() { if (!has('torch')) return g.sfx.play('no'); hold('torch'); swing(); burn(l); } }; } else if (has('mirror')) { if (g.held !== 'mirror') return { id: 'eye' + l.id, label: 'Hold the Sun Mirror', sub: 'Its eye wants sunlight', run: () => hold('mirror') }; } else return { id: 'eye' + l.id, label: 'A stone sun', sub: 'Its eyes are dark', run: () => g.sfx.play('no') }; }
  if (M.target) return { id: 'hook' + M.target.i, label: 'Hook', run: () => { M.shoot(); } }; return null;
};
function light(f) { w.fires.push(f.i); w.rest = f.i; g.sfx.play('burn', { at: f }); g.ui.big(f.name, 'You can rest here and travel to the other fires.', 'good'); heal(999); dirty(); }
function rest(f) { w.rest = f.i; heal(999); M.full(); dirty(); fireAt = f.i; g.ui.open('rest'); }
// until: 0.02 the morning, 0.8 the evening
export function sleep(until) { g.ui.close(); g.rooted = true; g.veil.to = 1; setTimeout(() => { if (!g || !w) return; const d = floor(w.c / R.CYCLE); let c = (d + until) * R.CYCLE; if (c <= w.c) c += R.CYCLE; w.c = c; w.n++; for (const o of folk.all) if (o.mode !== 'dead') Object.assign(o, o.h, { mode: 'sleep' }); g.veil.to = 0; g.rooted = false; dirty(); }, 700); }
export function travel(i) { const f = map.fires[i]; g.ui.close(); g.rooted = true; g.veil.to = 1; g.sfx.play('whoosh'); setTimeout(() => { if (!g || !w) return; w.rest = i; stand(f); g.veil.to = 0; g.rooted = false; dirty(); }, 480); }
function putDiscs() { w.gate = 1; dirty(); g.sfx.play('gong'); let i = 0; const next = () => { if (!g || !w) return; if (i < 5) { discs[i].visible = true; g.sfx.play('plate', { at: map.gateDoor }); g.kick(0.2); i++; setTimeout(next, 420); } else { g.sfx.play('rumble'); g.ui.big('The door opens', ''); setTimeout(() => { if (g && w && !T) enter('end', true); }, 1500); } }; next(); }
export function frogHint() { let q = null, d = 1e9; for (const f of map.frogs) { if (w.frog.includes(f.i)) continue; const n = hypot(f.x - g.run.pos.x, f.z - g.run.pos.z); if (n < d) { d = n; q = f; } } hint = q; return q; }
export const giveMachete = () => { if (has('machete')) return; w.tools.push('machete'); hold('machete'); g.sfx.play('find'); g.ui.big('Machete', R.TOOLS.machete.text, 'good'); dirty(); setTimeout(goalText, 3200); };

// ---------------- every picture ----------------
let frogI = [];
function lying(dt, t) {
  const p = g.run.pos; if ((markT -= dt) < 0) { markT = 0.35; frogI = map.frogs.filter(f => !w.frog.includes(f.i)).map(f => [hypot(f.x - p.x, f.y - p.y, f.z - p.z), f]).filter(q => q[0] < (g.low ? 110 : 190)).sort((a, b) => a[0] - b[0]).slice(0, frogs.length).map(q => q[1]); }
  frogs.forEach((m, j) => { const f = frogI[j]; m.visible = !!f && !w.frog.includes(f.i); if (!m.visible) return; const hop = g.still ? 0 : max(0, sin(t * 2.2 + f.i * 1.7)) ** 6; m.position.set(f.x, f.y + hop * 1.1, f.z); m.rotation.y = f.i * 2.4 + floor(t / 2.86 + f.i * 0.27) * 1.1; m.scale.set(1 + hop * 0.05, 1 - hop * 0.08, 1 + hop * 0.05); if (hypot(f.x - p.x, f.z - p.z) < 2.9 && f.y > p.y - 3.4 && f.y < p.y + 6.4) { found('frog', f.i); g.puffs.burst(A.set(f.x, f.y + 1, f.z), '#ffd35a', 14, 9, 0.3); } });
  for (const o of papers) { o.m.visible = !w.page.includes(o.i) && hypot(o.x - p.x, o.z - p.z) < 130; if (o.m.visible) { o.m.position.y = o.y + 0.9 + (g.still ? 0 : sin(t * 1.9 + o.i) * 0.2); o.m.rotation.y = t * 0.6 + o.i; } }
  for (const o of seeds) { const on = !w.flower.includes(o.i) || o.go; o.m.visible = on && hypot(o.x - p.x, o.z - p.z) < 260; if (o.go) { o.go += dt; o.m.position.y = o.y + o.go * 5; o.m.scale.setScalar(max(0.01, 1 - o.go)); if (o.go > 1) o.go = 0; } }
}
function tick(g1, dt, t) {
  if (!w) return; const p = g.run.pos; tick2 = tick2 <= 0 ? 0.1 : tick2 - dt; w.c += dt * (g.own.time ? 0 : 1); if (dead || g.t - hurtAt > 7 && w.hp < maxHp() / 2) { if (!dead) w.hp = min(maxHp() / 2, w.hp + dt * 2.4); } hot -= dt; g.face1 = null; g.moves = M;
  if (T) T.tick(dt, t); else { runTick(dt, t); lying(dt, t); camp.tick(dt, t, p); map.gate; }
  folk.tick(dt); rubble.tick(dt); lockTick(dt); mirror(dt); send(dt); g.ui.bar('hp', w.hp, maxHp()); g.ui.bar('breath', M.breath, maxBreath());
  if (tick2 <= 0) { marks(); const q = goal(), l = []; if (q) l.push({ k: 'goal', t: q.t }); else if (w.end) { for (const [n, k1, of] of [['Golden Frogs', 'frog', R.FROGS], ['Treasures', 'relic', 20], ['Diary pages', 'page', 12], ['Sun Flowers', 'flower', 8], ['Runs in silver', 'trial', 8]]) if (w[k1].length < of) l.push({ k: k1, t: n, n: w[k1].length, of }); } g.ui.goals(l); g.ui.edge(w.hp < 30 ? (1 - w.hp / 30) * 0.7 : 0); }
  if (!T) { const a = areaAt(p.x, p.z); if (a !== area) { areaT += dt; if (areaT > 0.8) { area = a; areaT = 0; if (!w.seen.includes(a)) { w.seen.push(a); g.ui.big(a); } else g.ui.name(a); } } else areaT = 0; }
  // the sounds of the place
  const nt = isNight(), jungle = T ? 0 : 1; g.sfx.loop('cicada', jungle * (nt ? 0.05 : 0.022)); g.sfx.loop('wind', T ? 0.05 : 0.05 + clamp(p.y / 70, 0, 1) * 0.2 + (M.up ? 0.28 : 0)); { const d = T ? 99 : min(max(0, 386 - p.z), p.x < -160 && p.x > -340 && p.z > -80 && p.z < 150 ? 8 : 99); g.sfx.loop('river', max(0, 1 - d / 60) * 0.16); } { let d = 99; if (!T) for (const f of map.fires) if (w.fires.includes(f.i)) d = min(d, hypot(f.x - p.x, f.z - p.z)); g.sfx.loop('fire', max(0, 1 - d / 34) * 0.3 + (g.held === 'torch' ? 0.06 : 0)); }
  if (!T && (chirp -= dt) < 0) { chirp = 2.5 + random() * 6; const a = random() * TAU, d = 26 + random() * 30; g.sfx.play(nt ? (random() < 0.75 ? 'croak' : 'howl') : ['bird1', 'bird2', 'bird3'][floor(random() * 3)], { at: { x: p.x + cos(a) * d, y: p.y + 16, z: p.z + sin(a) * d }, volume: 0.6, pitch: 0.8 + random() * 0.5 }); }
  // awake: the city comes back
  if (WAKE) { const to = w.end ? 1 : 0; WAKE.uWake.value += (to - WAKE.uWake.value) * min(1, dt * 0.5); }
}
const FARS = { lowest: 210, low: 300, medium: 460, high: 700 };
function draw(g1, dt, t) {
  if (g.mode !== 'play' || !w) return; const L = g.lamps, p = g.run.pos; if (T) { T.light(dt, t); torchLight(t); if (T.root) T.look && T.look(g.camera.position); return; }
  air.tick(dt, t, w, g.free.on ? g.camera.position : p, { lifts: has('glider') || g.own.fly }); map.look(g.camera.position, FARS[g.settings.graphics] || 400); for (const f of air.fires) { const on = w.fires.includes(f.i); if (f.on !== on) { f.on = on; f.h.scale.setScalar(on ? 1 : 0.001); } }
  // the lamps: the torch, and the two fires next to you
  const q = map.fires.filter(f => w.fires.includes(f.i)).map(f => [hypot(f.x - p.x, f.z - p.z), f]).sort((a, b) => a[0] - b[0]); for (let i = 1; i < L.length; i++) { const f = q[i - 1]; if (f && f[0] < 120) { L[i].position.set(f[1].x, f[1].y + 4, f[1].z); L[i].color.set('#ffa04a'); L[i].distance = 46; L[i].intensity = (0.35 + air.out.night * 1.5) * 34 * (g.still ? 1 : 0.92 + sin(t * 9 + i) * 0.05 + sin(t * 23) * 0.03); } else L[i].intensity = 0; } torchLight(t);
}
function torchLight(t) { const L = g.lamps[0], on = g.held === 'torch' && !dead, dark = T ? 1 : 0.25 + air.out.night; if (on) { const p = g.run.pos; L.position.set(p.x + sin(g.run.yaw) * 2, p.y + 5.4, p.z + cos(g.run.yaw) * 2); L.color.set('#ffb060'); L.distance = T ? 46 : 40; L.intensity = 46 * dark * (g.still ? 1 : 0.93 + sin(t * 11) * 0.05 + sin(t * 27) * 0.03); } else L.intensity = 0; if (torchF) { torchF.h.visible = on && g.p.root.visible; if (on) { const h = g.hand.thing; if (h) { h.updateWorldMatrix(true, false); A.set(0, 1.9, 0).applyMatrix4(h.matrixWorld); torchF.h.position.copy(A); } torchF.f.update && torchF.f.update(0.016, t, g.camera); } } }
let torchF = null;
function after(g1, dt) { if (!w) return; if (!dead) M.after(dt); }

// ---------------- the title: a slow flight over the city ----------------
const WAY = [[0, 34, 420, 0, 14, 268], [60, 46, 250, 0, 16, 120], [120, 70, 60, 0, 40, -70], [70, 96, -190, 210, 40, -190], [-90, 88, -230, -230, 56, -230], [-190, 60, -60, -250, 12, 30], [-150, 40, 150, -30, 20, 190], [-40, 22, 330, 0, 16, 268]], demo = { c: 330 };
const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function title(g1, dt, t) { const u = t / 17 % WAY.length, i = floor(u), f = u - i, q = j => WAY[(i + j + WAY.length) % WAY.length], v = n => cat(q(-1)[n], q(0)[n], q(1)[n], q(2)[n], f), c = window.__cam; if (c) { g.camera.position.set(...c.slice(0, 3)); g.camera.lookAt(...c.slice(3, 6)); } else { g.camera.position.set(v(0), max(v(1), map.land.ground(v(0), v(2)) + 7), v(2)); g.camera.lookAt(v(3), v(4), v(5)); } g.camera.getWorldDirection(A); g.focus = c ? { x: c[3], y: c[4], z: c[5] } : { x: g.camera.position.x + A.x * 60, y: 6, z: g.camera.position.z + A.z * 60 }; demo.c = window.__c ?? demo.c; air.tick(dt, t, demo, g.focus, { lifts: false }); map.look(g.camera.position, FARS[g.settings.graphics] || 400); camp.tick(dt, t, g.camera.position); for (const f of air.fires) if (f.on !== true) { f.on = true; f.h.scale.setScalar(1); } }

// ---------------- the Owner ----------------
const all = (kind, n) => { for (let i = 0; i < n; i++) if (!w[kind].includes(i)) { w[kind].push(i); w.q.push([kind, i]); } dirty(); g.ui.show(); };
const FX = [
  { id: 'tools', name: 'All tools', run() { for (const id in R.TOOLS) if (!w.tools.includes(id)) w.tools.push(id); g.ui.show(); dirty(); } }, { id: 'fires', name: 'Light every fire', run() { w.fires = map.fires.map(f => f.i); dirty(); } }, { id: 'heal', name: 'Full health', run() { w.hp = maxHp(); M.full(); } },
  { id: 'morning', name: 'Morning', run() { w.c = (floor(w.c / R.CYCLE) + 1.03) * R.CYCLE; } }, { id: 'evening', name: 'Evening', run() { w.c = (floor(w.c / R.CYCLE) + 0.76) * R.CYCLE; } }, { id: 'night', name: 'Night', run() { w.c = (floor(w.c / R.CYCLE) + 0.84) * R.CYCLE; } },
  { id: 'wake', name: 'Wake every Watcher', run() { for (const o of folk.all) folk.wake(o, true); g.sfx.play('stone'); } }, { id: 'giant', name: 'A Great Watcher here', run() { const p = g.run.pos, x = p.x + sin(g.run.yaw) * 24, z = p.z + cos(g.run.yaw) * 24; folk.add({ x, y: pl.walk.floor(x, p.y + 8, z, 1), z, big: 1, ry: g.run.yaw + PI, awake: 1 }, 99); g.sfx.play('rumble'); } }, { id: 'army', name: 'Ten Watchers around you', run() { const p = g.run.pos; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = p.x + sin(a) * 26, z = p.z + cos(a) * 26; folk.add({ x, y: pl.walk.floor(x, p.y + 8, z, 1), z, big: 0, ry: a + PI, awake: 1 }, 99); } g.sfx.play('rumble'); } }, { id: 'fall', name: 'Break every Watcher', run() { for (const o of folk.all) if (o.mode !== 'dead') folk.fall(o); } },
  { id: 'open', name: 'Open everything', run() { for (const l of (T ? T.locks : map.locks)) if (!l.open) openLock(l); if (T && T.solve) T.solve(); } }, { id: 'room', name: 'Next room of the temple', run() { if (T) T.next(); else g.ui.say('You are not in a temple.', 'bad'); } },
  ...R.TEMPLES.map(q => ({ id: 'go' + q.id, name: q.name, run() { for (const id in R.TOOLS) if (!w.tools.includes(id)) w.tools.push(id); if (T) return g.ui.say('Leave this temple first.', 'bad'); enter(q.id); } })), { id: 'goend', name: 'Into the Great Pyramid', run() { for (const id in R.TOOLS) if (!w.tools.includes(id)) w.tools.push(id); if (T) return g.ui.say('Leave this temple first.', 'bad'); enter('end'); } }, { id: 'leave', name: 'Leave the temple', run() { if (T) leave(); } },
  { id: 'all', name: 'Find everything', run() { all('frog', R.FROGS); all('page', 12); all('relic', 20); all('flower', 8); camp.set(w.relic); g.sfx.play('great'); } }, { id: 'awake', name: 'Wake the city', on: () => !!w && !!w.end, run() { w.end = w.end ? 0 : 1; dirty(); } }, { id: 'gate', name: 'All five discs', run() { w.temples = 5; w.tq.push(0, 1, 2, 3, 4); dirty(); } },
  { id: 'jump', name: 'Up into the sky', run() { g.run.vel.y = 150; g.run.ground = false; g.run.airT = 0.3; g.sfx.play('whoosh'); } }, { id: 'storm', name: 'Rain of golden frogs', run() { const p = g.run.pos; for (let i = 0; i < 40; i++) setTimeout(() => { if (!g || !g.scene) return; const m = frogs[0].clone(); m.visible = true; m.scale.setScalar(1); const a = random() * TAU, d = random() * 26; g.scene.add(m); sparks.push({ m, x: p.x + cos(a) * d, y: p.y + 40, z: p.z + sin(a) * d, v: 0, t: 0 }); g.sfx.play('frog', { volume: 0.25, pitch: 0.7 + random() }); }, i * 90); } },
];
const owner = { give: [...Object.entries(R.TOOLS).map(([id, t]) => ({ id, name: t.name })), { id: 'frog', name: 'Golden Frogs' }, { id: 'relic', name: 'Treasures' }], lasting: [{ id: 'temples', name: 'Temples' }, { id: 'frog', name: 'Golden Frogs' }, { id: 'relic', name: 'Treasures' }, { id: 'flower', name: 'Sun Flowers' }], fx: FX, you: [{ id: 'kill', name: 'One hit is enough' }, { id: 'breath', name: 'Endless breath' }, { id: 'time', name: 'Stop the time of day' }], run(g1, id) { const f = FX.find(q => q.id === id); if (f && w) f.run(); }, gift(g1, to, id, n) { if (R.TOOLS[id]) { if (!w.tools.includes(id)) w.tools.push(id); g.ui.show(); } else { let c = n; for (let i = 0; i < (id === 'frog' ? R.FROGS : 20) && c > 0; i++) if (!w[id].includes(i)) { found(id, i, true); c--; } camp.set(w.relic); } dirty(); } };
function sparkTick(dt) { for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; s.v -= 60 * dt; s.y += s.v * dt; const f = pl.walk.floor(s.x, s.y + 2, s.z, 0.3); if (s.y < f) { s.y = f; s.v = abs(s.v) > 8 ? -s.v * 0.5 : 14; } s.m.position.set(s.x, s.y, s.z); s.m.rotation.y += dt * 3; if (s.t > 9) { s.m.removeFromParent(); sparks.splice(i, 1); } } }

// ---------------- the game, for the engine ----------------
const H1 = (s, at, turn, arm, u, o) => ({ s, at, turn, arm, use: u, ...o }), hold1 = { machete: H1(1, [0, 0, 0], [PI / 2, 0, 0], -1.05, 'chop'), torch: H1(0.95, [0, 0, 0], [PI / 2 + 0.25, 0, 0], -1.35, 'chop'), hook: H1(0.8, [0, 0, 0], [PI / 2, 0, 0], -1.05, 'shoot'), mirror: H1(0.95, [0, 0, 0], [PI / 2, 0, 0], -1.35, 'press') };
const spec = {
  id: 'city', name: 'Lost City', short: 'Solmira, a city the jungle has kept for four hundred years.', friends: 0, css: './city.css?v=1', shade: 70, lamps: 5, near1: 7, far1: 34, low: -1.25,
  look: { back: '#1d2a20', plate: 'rgba(28, 38, 28, 0.86)', solid: '#202c22', panel: '#2c3a2c', over: '#3a4b38', text: '#f5eeda', soft: '#bcc4a8', main: '#e2a83c', onmain: '#241703', hot: '#c4512f', good: '#a5d67a', edge: '#141b13' },
  sounds: { fx, loops }, models: { ...TOOL }, hold: hold1, pics: { ...TOOL, ...Object.fromEntries(Object.entries(TREASURE).map(([id, f]) => ['r_' + id, f])), ...Object.fromEntries(Object.entries(DISC).map(([id, f]) => ['d_' + id, f])), goldfrog: THING.goldfrog }, picTurn: { machete: [0.5, 0.2, -0.6], torch: [0.4, 0.2, -0.5], hook: [0.5, 0.2, -0.4], glider: [0.4, 0.2, -0.7], mirror: [0.35, 0.1, 0], goldfrog: [0.5, 0.25] },
  bars: [{ id: 'hp', icon: ICON.heart, color: '#d9574a' }, { id: 'breath', icon: SIGN.breath, color: '#8fcbd0' }], pages, titlePages: [], keys: { m: 'map', j: 'journal' }, held: ['f'], owner,
  board: { text: 'Points for everything found in Solmira. All games in March count together.', show: v => `${num(+v || 0)} ${+v === 1 ? 'point' : 'points'}` },
  how: [['The city', 'Five temples stand in Solmira. Each of them has a tool and a disc. With all five discs the Great Pyramid opens.'], ['Climbing', 'Walk against vines with yellow flowers. Jump and forward: a leap up. Jump alone: off the wall. It costs breath.'], ['Tools', 'Pick one from the bar and click. The machete cuts vines and breaks Watchers, the torch burns dry roots, the mirror throws sunlight on stone suns.'], ['Grappling Hook', 'Look at a bronze ring and use it.'], ['Glider', 'Hold jump while you fall. Columns of warm air lift you up.'], ['Watchers', 'Stone figures wake up when you take a treasure, and at night. Break them with the machete or climb away.'], ['Fires', 'Resting heals you, and you can travel between the fires you have lit. When you pass out, you wake up at the last one.'], ['Things to find', '60 Golden Frogs, 20 treasures, 12 pages of an old diary, 8 Sun Flowers and 8 runs. A Sun Flower gives you more health, gold in a run more breath.']],
  async build(g1, step) {
    g = g1; const before = new Set(g.scene.children); k = createKit({ still: g.still, low: g.low, coarse: 14 }); const solids = new Solids(); g.scene.add(k.root); let n = 0; map = await buildMap(k, g.scene, solids, { low: g.low, still: g.still, wait: () => step(min(0.8, (n += 0.017))) }); pl = map; g.world = { walk: map.walk, solids, land: map.land }; air = createAir(g, map, g.scene); await step(0.82); camp = createCamp(g, k, map, g.scene); await step(0.86);
    const fr = k.moving(THING.goldfrog, { fine: 0.4 }); fr.removeFromParent(); frogs = Array.from({ length: 9 }, () => { const m = new THREE.Group(); m.add(fr.clone()); m.visible = false; g.scene.add(m); return m; }); const pg = k.moving(THING.page, { fine: 0.3 }); pg.removeFromParent(); papers = map.papers.filter(q => !q.temple).map(q => { const m = new THREE.Group(), a = pg.clone(); m.add(a); a.scale.setScalar(1.15); m.position.set(q.x, q.y + 0.9, q.z); g.scene.add(m); return { ...q, m }; }); seeds = map.seeds.map(q => { const m = map.flowerM.clone(); m.position.set(q.x, q.y, q.z); g.scene.add(m); return { ...q, m }; });
    const rg = k.moving(THING.rung, { fine: 0.4 }); rg.removeFromParent(); rungs = [0, 1].map(() => { const m = new THREE.Group(); m.add(rg.clone()); m.visible = false; g.scene.add(m); return m; }); { const d = map.gateDoor; discs = R.TEMPLES.map((q, i) => { const m = k.moving(DISC[q.id], { fine: 0.4 }), a = PI / 2 + i / 5 * TAU; m.removeFromParent(); const h = new THREE.Group(); h.add(m); h.position.set(d.x + cos(a) * 3.4, d.y + 8 + sin(a) * 3.4, d.z + 0.6); h.visible = false; g.scene.add(h); return h; }); }
    rubble = createRubble(k, g.scene); folk = createWatchers(g, k, g.scene, { hurt, free: () => !!w && !!w.end && !T, night: () => (T ? 0 : isNight() ? 1 : 0), fell(o) { if (random() < 0.75) heal(o.big ? 30 : 12); } }, rubble); folk.enter(map); folk.set(map.watchers); await step(0.92);
    outside = g.scene.children.filter(o => !before.has(o)); beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.visible = false; beam.frustumCulled = false; g.scene.add(beam); { const h = new THREE.Group(); g.scene.add(h); h.visible = false; torchF = { h, f: createFlame(h, { w: 1.3, h: 2.4, still: g.still }) }; }
    M = createMoves(g, k, g.scene, { has, max: maxBreath }); M.enter(map); temples = createTemples(g, k, { folk, rubble, hurt, heal, won, leave, has, found, world, hold }); camp.set([]); await step(1);
    return { walk: map.walk, solids, land: map.land, map, air, camp, folk, M, get w() { return w; }, get T() { return T; }, get run() { return run; }, enter, leave, found, travel, startRun, openLock, hold, hurt, near, dispose() { closeAll(); map.dispose(); air.dispose(); camp.dispose(); M.dispose(); k.dispose(); beam.geometry.dispose(); beam.material.dispose(); torchF.f.dispose(); freeCity(); torchF = null; } };
  },
  title, tick, draw, after, near, use, move(g1, IN, dt) { if (!w) return; M.move(dead ? 0 : dt, IN); if (T && T.move) T.move(dt, IN); sparkTick(dt); },
  start(g1, data) {
    w = data && data.v === 1 ? { ...freshWorld(), ...data } : freshWorld(); known(!data); dead = 0; going = false; run = null; hint = null; area = ''; sendT = 5; sending = false; hurtAt = -99; g.focus = null; g.rooted = false; g.pose = undefined; for (const l of map.locks) { const on = w.open.includes(l.id); if (l.open !== on) { if (on) openLock(l, true); else { l.open = false; map.solids.add(l.solid); } } l.mesh.visible = !on; l.mesh.scale.set(1, 1, 1); l.mesh.position.y = l.y; l.heat = 0; } folk.set(map.watchers); camp.set(w.relic); discs.forEach(d => { d.visible = !!w.gate; }); for (const o of seeds) { o.go = 0; o.m.scale.setScalar(1); o.m.position.y = o.y; } if (WAKE) WAKE.uWake.value = w.end ? 1 : 0; M.enter(map); M.full(); w.hp = max(20, min(w.hp, maxHp())); g.hold(w.hold && has(w.hold) ? w.hold : null);
    if (w.in) { const id = w.in; w.in = ''; stand(map.fires[w.rest] || map.fires[0]); enter(id, true); } else if (w.at) { g.run.put(w.at[0], max(w.at[1], map.land.ground(w.at[0], w.at[2])) + 0.2, w.at[2], w.at[3] || 0); g.cam.yaw = (w.at[3] || 0) + PI; g.cam.pitch = 0.28; } else { g.run.put(0, map.walk.floor(0, 12, 392, 0.7) + 0.1, 392, PI); g.cam.yaw = 0; g.cam.pitch = 0.26; setTimeout(() => { if (g && w && g.mode === 'play' && !w.at) g.ui.big('Solmira', 'March 1. The boat has brought you to the end of the map.'); }, 900); }
  },
  pack() { const p = g.run.pos; if (!T) w.at = [round(p.x * 10) / 10, round(p.y * 10) / 10, round(p.z * 10) / 10, round(g.run.yaw * 100) / 100]; return w; },
  sum: () => (w ? sumOf(w) : ''), sumOf: s => sumOf(s),
  slots: () => (w ? ['machete', 'torch', 'hook', 'glider', 'mirror'].map(id => (has(id) ? { id, name: R.TOOLS[id].name, pic: g.pics[id], on: id === 'glider' ? M.up : g.held === id } : null)) : []),
  pick(g1, i) { const id = ['machete', 'torch', 'hook', 'glider', 'mirror'][i]; if (!id || !w || !has(id)) return; if (id === 'glider') { g.ui.say('Hold jump while you fall.'); return; } hold(g.held === id ? null : id); g.sfx.play('click'); },
  counts: () => (w ? [{ id: 'frog', icon: SIGN.frog, t: `${w.frog.length} / ${R.FROGS}` }, { id: 'relic', icon: SIGN.gem, t: `${w.relic.length} / 20` }, { id: 'day', icon: isNight() ? ICON.moon : ICON.sun, t: isNight() ? 'Night' : day() > 0.68 ? 'Evening' : 'Day' }] : []),
  step() { const p = g.run.pos; g.sfx.play('step', { at: p, volume: 0.32, pitch: (T || p.y > map.land.ground(p.x, p.z) + 0.4 ? 1.35 : 0.85) + random() * 0.2 }); }, land(g1, v) { if (v > 74 && !M.wet && !M.glided && !g.own.safe) hurt(round((v - 74) * 1.15), null); },
  esc: () => false, leave() { stopRun(); if (T) closeTemple(); M.drop(); g.face1 = null; g.pace = 1; g.still1 = false; beam.visible = false; if (torchF) torchF.h.visible = false; for (const f of flames.values()) { f.f.dispose(); f.h.removeFromParent(); } flames.clear(); for (const s of sparks) s.m.removeFromParent(); sparks.length = 0; g.veil.to = 0; for (const l of g.lamps) l.intensity = 0; for (const m of frogs) m.visible = false; }, idle() { w = null; g.focus = null; g.ui.top(''); g.ui.goals([]); g.ui.marks([]); g.ui.edge(0); camp.set([]); }, stop() {},
};
const sumOf = s => (s.end ? 'The city is awake' : s.temples ? `${s.temples} of 5 temples` : s.tools && s.tools.length ? 'On the way to the first temple' : 'At the camp') + `, ${(s.frog || []).length} frogs`;
function closeAll() { if (T) { T.dispose(); T = null; } }
link(() => ({ g, w, map, camp, T, has, maxHp, maxBreath, day, isNight, travel, sleep, goal, frogHint, giveMachete, startRun, fireAt, clock, AREAS, LIFTS, enter, leave }));
export function play(o = {}) { return open(spec, { ...o, base: import.meta.url }); }
export { close as stop, isOpen };
