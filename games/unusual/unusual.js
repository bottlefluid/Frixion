// ============================================================
// UNUSUAL EVENTS: an elevator that stops at floor after floor, and every floor is an event. This file is the game itself:
// opening and closing, keys, mouse and touch, the camera, the ride, health, bottlecaps and the other players.
//   rules.js   every number and the timetable (the server uses the same)   build.js   what every model is made with
//   things.js  furniture, plants, food, lamps   rooms.js   rooms   items.js   the bottlecap and what the shops sell
//   cabin.js   the elevator and the lobby       riders.js  the characters
//   floors.js  the floors, with floors-dark.js, floors-loud.js and floors-calm.js
//   ui.js      the menus and the screen        sound.js   every sound                     net.js      everyone else
// Where the elevator is comes from the clock (rules.js, stopAt), so everybody is at the same floor without a word sent.
// Bottlecaps and items are Frixion's server's to give (functions/_lib/frixion-unusual.js).
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OPEN, FLOORS, RIDE, HP, HEAL, SELF, LATE, ITEMS, ITEM, FX, stop, stopAt, signOf, mix, rng, stockOf, payOf } from './rules.js';
import { createKit, createWork, freeShapes, LOOK } from './build.js';
import { buildCabin, buildLobby, inCabin, SPOTS, CABIN } from './cabin.js';
import { createRider, ridersAt, linesOf, CREW } from './riders.js';
import { BUILD } from './floors.js';
import { MODEL, pictures } from './items.js';
import { createCloset, createHand, isHeld, useTime } from './hand.js';
import { createSound } from './sound.js';
import { createNet } from './net.js';
import { createUi, POPS } from './ui.js';
import { createPops, popsWanted, setPops, typingOver, shakeWanted } from '../ocrng/pops.js';
import { createPerson, createRunner, createTrack, dress, cleanLook, RUN, JUMP, R, H, STEP } from '../slapfall/player.js';
import { GRAVITY } from '../slapfall/rules.js';
import { createAuto, runner, offerGame } from '../ocrng/auto.js';
import { FREE_EMOTES, isFreeEmote, lookHash } from '../avatar/items.js';
import { freeShared } from '../avatar/f6.js';
import { LEVEL_NAMES, why, LOWEST, isLow, startLevel, levelPicked, begin, begun, each, tidy, makeGl, setLevel, shadows, lowRatio, warm, onLost, gaveUp, leave } from '../ocrng/card.js';
import { createEmoteRing } from '../avatar/ring.js';
import { createTurn } from '../ocrng/turn.js';
import { createFreecam, clearView, FLOOR, ROOF, REST } from '../ocrng/freecam.js';
import { createChat } from '../ocrng/chat.js';
import { wholeScreen } from '../ocrng/phone.js';

const API = () => window.FrixionGameAPI, TURN = 0.0315;   // (radians a pixel at camera speed 1, as in the other 3D games)
let G = null;
const $q = (s, el) => (el || G.root).querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const real = () => (G && G.net ? G.net.now() : Date.now()), now = () => real() + (G ? G.fx.shift : 0);   // the server's clock, and the timetable's: the Owner can move that one on
const fx = id => G.fx.on[id] > real();   // is this effect of the Owner's on for everyone?
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };
const calm = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = () => API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
const frames = n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); setTimeout(r, 400); });
const QUIET = { play() {}, listen() {}, set() {}, resume() {}, dispose() {} };

// ---------------- opening and closing ----------------
export async function open({ join: friend } = {}) {
  if (G) { if (friend && G.playing) follow(friend); return; } const api = API(), me = api.me();
  if (!document.getElementById('ue-css')) { const l = document.createElement('link'); l.id = 'ue-css'; l.rel = 'stylesheet'; l.href = new URL('./unusual.css', import.meta.url).href; document.head.appendChild(l); }
  const g = G = {
    me: { uid: me.uid, name: me.name }, root: shell(), listeners: [], others: new Map(), looks: new Map(), keys: {}, joy: { x: 0, y: 0 }, press: false, settings: readSettings(api), still: calm(), sfx: QUIET, closed: false, bubbles: new Map(),
    area: '', cam: { yaw: 0, pitch: 0.3, zoom: 17, dist: 17, side: 0, kp: 0, kr: 0, vp: 0, vr: 0 }, turn: createTurn(), free: createFreecam({ far: 110, speed: 30, still: () => !!(G && G.still), changed: freeChanged }), save: null, hp: HP, armor: 0, dead: 0, going: false, veil: { is: 1, to: 1 }, effects: {}, fx: { shift: 0, on: {} }, owner: false, told1: new Set(), own: { safe: false, fly: false, speed: 1, jump: 1, size: 1 }, held: null, bar: stored('unusual.bar.' + me.uid), off: {}, cool: {}, used: 0, riders: new Map(), resting: new Map(), work: createWork(), floor: null, stop: null, trip: null, wave: 0, last: 0,
  };
  const gone = () => g.closed || G !== g;
  document.body.appendChild(g.root); document.body.classList.add('unusual-open'); if (isTouch()) g.unwhole = wholeScreen('#14171d');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ueDebug = { state: () => G, ask, owns, go, hurt, die, hold, useHeld, emote, stop, stopAt, now, FLOORS };   // (for test scripts on your own computer)
  try {
    await sleep(30); if (gone()) return;
    g.net = createNet(api.rtdb, api.firebase, g.me.uid, {
      ...(api.personOf ? { nameOf: uid => api.personOf(uid).then(p => p && p.name) } : {}),
      joined: (uid, d) => { add(uid, d); g.chat && g.chat.system(`${d.name || uid} joined the game.`, '#bdbdbd'); }, changed: update, left: uid => { const o = g.others.get(uid); if (o) g.chat.system(`${o.data.name || uid} left the game.`, '#bdbdbd'); remove(uid); },
      pos: (uid, v) => { const o = g.others.get(uid); if (!o || !v || ![v.x, v.y, v.z, v.r, v.t].every(Number.isFinite) || Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 5000) return; if (v.m !== o.m) { o.m = v.m; o.track.clear(); } o.track.add(v, now()); },
      posGone: uid => { const o = g.others.get(uid); if (o) o.track.clear(); },
      elsewhere: () => { api.toast('Unusual Events was opened somewhere else, so this window closed.', 'warn'); g.taken = true; close(); }, denied: () => { g.denied = true; },
    }); g.net.clock();
    begin('unusual', g.settings.graphics); renderer(); LOOK.uGlow.value = 1; const save = ask('state'); save.catch(() => {});
    try { g.sfx = createSound(); g.sfx.set({ sound: g.settings.sound }); } catch (e) {}   // (without sound the game still runs)
    const o = { still: g.still, low: isLow(g.settings.graphics) }; g.cabin = buildCabin(o); await sleep(0); g.lobby = buildLobby(o); g.scene.add(g.cabin.k.root, g.lobby.k.root, g.cabin.light); g.puffs = createPuffs(g.scene, g.still); g.capShape = capMesh();
    g.keeper = createRider(g.scene, 'moe', o); g.keeper.put(g.lobby.keeper[0], g.lobby.keeper[3], g.lobby.keeper[1], g.lobby.keeper[2]);
    g.closet = createCloset(o); for (const id of g.closet.ids) g.closet.parts(id); await sleep(0); if (gone()) return;
    g.pics = await pictures(160, () => sleep(0), gone).catch(e => { console.warn(e); return null; }); await save; if (gone()) return;
    g.p = createPerson(g.scene, { name: g.me.name, glove: null, still: g.still, low: o.low, mine: true }); g.hand = createHand(g.closet, g.p, { still: g.still }); g.run = createRunner(HOOKS); g.auto = createAuto(BODY); input(); g.ui = createUi(g, UI); sort(); chat(); g.pops = createPops(g.root, POPS); dressMe();
    g.ring = createEmoteRing({ host: g.root, corner: 14, touch: () => g.touch, still: () => g.still, onPick: e => { emote(e.id); grab(); } }); on(window, 'pointerdown', e => { if (ringOpen() && !g.ring.has(e.target)) closeRing(); }, true);
    enter('lobby'); const bad = await warm(g.gl, g.scene, g.camera, { over: gone }); if (gone() || gaveUp(g.gl)) return; if (bad && g.settings.graphics !== 'lowest') { g.lower('lowest'); return; } keep(); begun(); g.at = performance.now(); g.raf = requestAnimationFrame(loop); await frames(3); if (gone()) return;
    g.net.join({ name: g.me.name, m: 'lobby', look: g.look }); g.playing = true; helldive(); if (OPEN && api.playing) api.playing('Unusual Events');   // (friends don't see a game that isn't open yet)
    await sleep(500); if (gone()) return; $q('.ue-load').classList.add('gone'); g.pops.enter(); g.veil.to = 0; setTimeout(() => { if (!gone()) $q('.ue-load').remove(); }, 600);
    if (friend) follow(friend);
  } catch (e) {
    if (gone() || gaveUp(g.gl)) return; console.error(e); api.toast(e && e.said ? e.message : `Unusual Events could not load. Try again in a moment.${why(e)}`, 'error'); close();
  }
}
export function close() {   // (each step on its own, Frixion back first: card.js)
  const g = G; if (!g || g.closed) return; each([() => { if (g.claim) g.claim(); }]); g.closed = true; cancelAnimationFrame(g.raf);
  each([begun, () => { if (g.unoffer) g.unoffer(); }, () => { if (g.sizes) g.sizes.disconnect(); }, () => { if (g.net) g.net.leave(!!g.taken); }, () => { if (OPEN && g.playing && API().playing) API().playing('', !!g.taken); }, () => { if (g.pops) g.pops.stop(); }, ...['chat', 'ui', 'ring'].map(k => () => { if (g[k]) (g[k].destroy || g[k].dispose)(); }),
    ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)), () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFull) document.exitFullscreen().catch(() => {}); },
    () => dropFloor(), () => g.sfx.dispose(), leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]); document.body.classList.remove('unusual-open'); G = null;
  tidy([() => { if (g.gl) { freeShared(); freeShapes(); g.gl.dispose(); g.gl.forceContextLoss(); } }, ...[...g.others.values()].flatMap(o => [() => o.hand.dispose(), () => o.p.dispose()]), ...[...g.riders.values(), ...g.resting.values()].map(r => () => r.dispose()),
    ...['keeper', 'hand', 'p', 'closet'].map(k => () => { if (g[k]) g[k].dispose(); }), () => { if (g.cabin) { g.cabin.shed(null); g.cabin.k.dispose(); } }, () => { if (g.lobby) g.lobby.k.dispose(); }]);
}
function stored(k) { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v.slice(0, 10) : []; } catch (e) { return []; } }
function readSettings(api) { let s = {}; try { s = JSON.parse(localStorage.getItem('unusual.settings')) || {}; } catch (e) {} return { sound: 0.7, shake: true, camera: 1, names: true, shiftLock: true, picked: false, ...s, pops: popsWanted(), graphics: startLevel('unusual', s.graphics, s.picked, api.isMobile()) }; }
function shell() {
  const r = document.createElement('div'); r.id = 'unusual'; r.innerHTML = `<canvas class="ue-canvas"></canvas><div class="ue-red"></div><div class="ue-bubbles"></div>
  <div class="ue-pad hidden"><div class="ue-stick"><i></i></div><button type="button" class="ue-b ue-b-use hidden"></button><button type="button" class="ue-b ue-b-item hidden" aria-label="Use"></button><button type="button" class="ue-b ue-b-jump" aria-label="Jump"><svg viewBox="0 0 48 48"><path d="M13 27L24 15l11 12M24 16v21"/></svg></button><button type="button" class="ue-b ue-b-down" aria-label="Down"><svg viewBox="0 0 48 48"><path d="M13 21l11 12 11-12M24 32V11"/></svg></button></div>
  <div class="ue-lock hidden"></div><div class="ue-veil"></div><div class="ue-load"><div class="ue-lift"><i></i><i></i></div><b>Unusual Events</b></div>
  <div class="ue-turn hidden"><b>Turn your phone sideways</b><button type="button" class="ue-out">Leave</button></div>`; return r;
}

// ---------------- drawing ----------------
// The page says how big the picture is, not the window (a phone being turned gives the old size for a moment).
const shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
const SHARP = { lowest: [0, LOWEST], low: [1.25, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] }, onPhone = () => Math.min(...shownAs()) < 600;
const maxRatio = () => { const [each, all] = SHARP[G.settings.graphics] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return Math.min(window.devicePixelRatio || 1, Math.max(each * (window.uiZoom || 1), onPhone() ? Math.sqrt(all / (w * h)) : 0)); };
function renderer() {
  const g = G, q = g.settings.graphics, gl = g.gl = makeGl($q('.ue-canvas'), q, isTouch());
  g.lower = onLost(gl, 'unusual', () => g.settings.graphics, { closed: () => g.closed, again: v => { close(); open(); if (v !== q) API().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { API().toast(t, 'error'); close(); } });
  gl.setPixelRatio(maxRatio()); gl.shadowMap.enabled = shadows(gl, q); gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace; gl.localClippingEnabled = true; g.scene = new THREE.Scene(); g.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 900); g.scene.add(g.camera);
  g.hemi = new THREE.HemisphereLight('#ffffff', '#cbc5ba', 1.5); g.sun = new THREE.DirectionalLight('#ffffff', 1.6); g.sun.castShadow = true; g.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024); Object.assign(g.sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); g.sun.shadow.bias = -0.0006; g.sun.shadow.normalBias = 0.05; g.scene.add(g.hemi, g.sun, g.sun.target);
  g.torch = new THREE.SpotLight('#fff2cf', 0, 70, 0.5, 0.55, 1); g.scene.add(g.torch, g.torch.target);
  g.spare = isLow(q) ? null : new THREE.PointLight('#ffffff', 0, 26, 1.3); if (g.spare) { g.spare.position.set(0, -60, 0); g.scene.add(g.spare); }   // (one light more for whoever walks around with one. It is always there: a light that comes or goes makes every material new, and the picture stands still)
  { const s = new THREE.SphereGeometry(600, 24, 12), c = new Float32Array(s.attributes.position.count * 3); s.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.dome = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); g.dome.renderOrder = -1; g.dome.frustumCulled = false; g.scene.add(g.dome); }
  g.fit = () => {
    const [w, h] = shownAs(); if (w === g.w && h === g.h && g.zoomed === window.uiZoom) return false; g.w = w; g.h = h; g.zoomed = window.uiZoom; g.sharp = maxRatio(); gl.setPixelRatio(g.sharp); gl.setSize(w, h, false); g.camera.aspect = w / h; g.camera.updateProjectionMatrix(); g.sideways = isTouch() && h > w; $q('.ue-turn').classList.toggle('hidden', !g.sideways); return true;
  };
  g.fit(); on(window, 'resize', g.fit); if (screen.orientation) on(screen.orientation, 'change', g.fit); g.sizes = new ResizeObserver(() => { if (G === g && g.fit() && g.playing) gl.render(g.scene, g.camera); }); g.sizes.observe(g.root); on($q('.ue-turn'), 'click', e => { if (e.target.closest('.ue-out')) close(); else { g.asked1 = false; full(); } });
}
// A slow computer draws fewer pixels, down to two thirds, and goes back up when there is room.
function adapt(raw) {
  const g = G, a = g.adapt || (g.adapt = { t: 0, n: 0, low: 0, rest: 0 }); if (!g.playing || g.going || document.hidden || raw > 0.5) { a.t = a.n = 0; return; } a.t += raw; a.n++; if (a.t < 2) return; const fps = a.n / a.t, pr = g.gl.getPixelRatio(), n = now(); a.t = a.n = 0;
  const set = v => { g.gl.setPixelRatio(v); g.gl.setSize(g.w, g.h, false); }; if (fps < 45) { if (++a.low >= 2 && pr > g.sharp * 0.66) { a.low = 0; a.rest = n + 90000; set(Math.max(g.sharp * 0.65, pr * 0.82)); } } else { a.low = 0; if (fps > 57 && pr < g.sharp - 0.01 && n > a.rest) { a.rest = n + 60000; set(Math.min(g.sharp, pr * 1.12)); } }
}
const SHAFT = { top: '#171a21', bottom: '#171a21', sun: 1.1, hemi: 1.3 }, A = new THREE.Color(), B = new THREE.Color(), CC = new THREE.Color();
// s: { top, bottom, fog: [near, far] or none, sun, sunColor, hemi, dark }
function sky(s) {
  const g = G, k = fx('dark') ? 0.05 : 1; if (g.skyIs === s && g.lamps === k) return; g.skyIs = s; g.lamps = k; LOOK.uGlow.value = k < 1 ? 0.12 : 1; if (g.area === 'lobby') LOOK.uLamp.value = k; const c = g.dome.geometry.attributes.color, p = g.dome.geometry.attributes.position; A.set(s.top); B.set(s.bottom); for (let i = 0; i < c.count; i++) { CC.copy(B).lerp(A, clamp(p.getY(i) / 330, 0, 1) ** 0.7).multiplyScalar(k); c.setXYZ(i, CC.r, CC.g, CC.b); } c.needsUpdate = true;
  { const f = g.scene.fog || (g.scene.fog = new THREE.Fog('#000000', 1, 2)); f.color.set(s.bottom).multiplyScalar(k); [f.near, f.far] = s.fog || [1e5, 1e6]; }   // (always there: with and without it are two different programs for the card)
  g.sun.intensity = (s.sun ?? 1.6) * k; g.sun.color.set(s.sunColor || '#ffffff'); g.hemi.intensity = (s.hemi ?? 1.5) * k; g.sunAt = s.from || [0.45, 1, 0.55];
}

// ---------------- the server ----------------
let queue = Promise.resolve();
const send = (action, body = {}, o) => API().unusualCall(action, body, o);
function ask(action, body) {   // one at a time, a moment apart
  const p = queue.then(() => send(action, body)); queue = p.catch(() => {}).then(() => sleep(170));
  return p.then(a => { const g = G; if (g && a && a.fx) world(a, action === 'state'); if (g && a && a.me) { g.save = a.me; if (g.ui) { sort(); wearItems(); g.ui.show(); } } return a; }, e => { e.said = true; throw e; });
}
// What the Owner has turned on comes with every answer. When the Owner does something, their page says so with a number, and
// the others ask the server: what a page says itself is never believed.
function world(a, first) {
  const g = G, was = g.fx; g.owner = !!a.owner; g.fx = { shift: Math.max(was.shift, a.fx.shift), on: a.fx.on }; if (!first && g.ui) for (const id in a.fx.on) if (!was.on[id] && FX[id]) { g.ui.say(FX[id]); g.sfx.play('take'); }
  for (const x of a.fx.one) if (!g.told1.has(x.k)) { g.told1.add(x.k); if (!first && g.playing) DONE[x.id](); }
}
function news() { const g = G; if (g.newsT) return; g.newsT = setTimeout(() => { g.newsT = 0; if (G !== g || g.closed) return; g.newsAt = real(); ask('news').catch(() => {}); }, Math.max(Math.random() * 300, 3000 - (real() - (g.newsAt || 0)))); }
const DONE = {   // what the Owner did to you
  heal() { heal(999); }, kill() { die(); }, lobby() { if (G.area === 'lift' && !G.dead) go('lobby'); }, freeze() { effect('ice', 8); G.sfx.play('drop'); },
  launch() { const g = G, a = Math.random() * 6.283; if (g.dead || g.going) return; hold(null); g.run.launch(Math.sin(a), Math.cos(a), inCabin(g.run.pos) && g.area === 'lift' ? 34 : 80, 24); g.sfx.play('jolt'); },
};
const owns = id => { const s = G.save; return !!s && (s.items.includes(id) || s.temp.includes(id)); }, most = () => HP + (owns('sweater') ? 25 : 0);
const UI = {
  api: API, freecam: () => freecam(), item: ITEM, pic: id => G.pics && G.pics[id], owns, most, close: () => close(), stock: () => (G.floor && FLOORS[G.floor.id].shop ? stockOf(G.floor.n) : []),
  async buy(id) { const g = G, it = ITEM[id]; try { await ask('buy', it.kind === 'ride' ? { id, n: g.floor && g.floor.n } : { id }); } catch (e) { if (G === g) { g.sfx.play('no'); g.ui.say(e.message || 'That did not work. Try again.', 'bad'); } return; } if (G !== g) return; g.sfx.play('buy'); if (id === 'helmet') g.armor = 60; if (id === 'sweater') g.hp = Math.min(most(), g.hp + 25); wearItems(); g.ui.show(); },
  // the Owner's panel
  async owner(what, more) { const g = G, a = await ask('owner', { what, ...more }); if (G === g && what !== 'find') g.net.update({ tell: (g.tells = (g.tells || 0) + 1) }); return a; },
  power(k, v) { const g = G; g.own[k] = v; if (k === 'size') { clearTimeout(g.sizeT); g.sizeT = setTimeout(() => { if (G === g && !g.closed) g.net.update({ size: v }); }, 300); } }, fx, real,
  caps() { const F = G.area === 'lift' && G.floor; if (F) F.caps.forEach(c => { c.pull = true; }); }, people: () => [{ id: G.me.name, name: G.me.name }, ...[...G.others.values()].map(o => ({ id: o.uid, name: o.data.name || o.uid }))],
  hold: id => hold(id), has: id => has(id), now, use: () => useHeld(), shows: id => holds(id) || (!!g0(id) && owns(id)),
  slot(i) { const g = G, id = g.bar[i]; if (!g.playing || g.free.on || g.dead) return; hold(id && has(id) && g.held !== id ? id : null); },
  put(id, i) { const g = G, b = g.bar, was = b.indexOf(id), there = b[i] || null; if (was >= 0) b[was] = there; b[i] = id; keepBar(); g.ui.show(); }, clear(i) { G.bar[i] = null; keepBar(); G.ui.show(); },
  setting(k, v) { const g = G; g.settings[k] = v; if (k === 'pops') { setPops(v); return; } if (k === 'graphics') { g.settings.picked = true; levelPicked('unusual'); } try { localStorage.setItem('unusual.settings', JSON.stringify({ ...g.settings, graphics: g.settings.picked ? g.settings.graphics : undefined })); } catch (e) {} g.sfx.set({ sound: g.settings.sound }); if (k === 'graphics') { setLevel(g.gl, v); g.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); g.w = 0; g.fit(); } if (k === 'shiftLock' && !v) setLock(false); },
  ring: () => toggleRing(), opened: () => { closeRing(); drop(); }, closed: () => grab(), interact: () => interact(),
};

// ---------------- the bar and what's in your hand ----------------
// The bar has ten places. A new item takes the first free one, a thing you've run out of keeps its place for the next one.
const has = id => (ITEM[id].kind === 'use' ? !!G.save && G.save.bag[id] > 0 : owns(id)), holds = id => G.held === id && !G.dead, g0 = id => G.settings.pins && G.settings.pins[id];
function keepBar() { const g = G; for (let i = 0; i < 10; i++) g.bar[i] ||= null; try { localStorage.setItem('unusual.bar.' + g.me.uid, JSON.stringify(g.bar)); } catch (e) {} }
function sort() {
  const g = G, b = g.bar, was = b.join(); g.had ||= new Set(b.filter(Boolean)); for (let i = 0; i < 10; i++) { if (!isHeld(b[i]) || b.indexOf(b[i]) !== i) b[i] = null; }
  for (const it of ITEMS) { if (!it.hand || !has(it.id)) { if (it.hand) g.had.delete(it.id); continue; } if (b.includes(it.id) || g.had.has(it.id)) { g.had.add(it.id); continue; } g.had.add(it.id); let i = b.findIndex(x => !x); if (i < 0) i = b.findIndex(x => !has(x)); if (i >= 0) b[i] = it.id; }
  if (b.join() !== was) keepBar(); if (g.held && !has(g.held) && !g.hand.busy) hold(null);
}
function hold(id) {
  const g = G; if (id === g.held || (id && (!isHeld(id) || !has(id) || g.dead || g.free.on)) || g.using) return; g.held = id; g.hand.set(id, !g.off[id]); if (id) { endEmote(); g.sfx.play('take'); g.ui.name(ITEM[id].name); } tellHand(); g.ui.show();
}
// the others see it too. Clicking fast tells them at most twice a second
function tellHand(used) { const g = G; if (used) g.used2 = (g.used2 || 0) % 999 + 1; if (!g.net) return; clearTimeout(g.tell); g.tell = setTimeout(() => { if (G === g && !g.closed) g.net.update({ hold: g.held ? g.held + (g.off[g.held] ? ':0' : '') : null, use: g.used2 || 0 }); }, Math.max(0, 500 - (now() - (g.told || 0)))); g.told = now(); }
const CLICK = {
  duck() { const g = G; if (now() - (g.quacked || 0) < 250) return false; g.quacked = now(); g.sfx.play('quack', { at: g.run.pos, pitch: 0.9 + Math.random() * 0.3 }); if (g.swims) egg('bathtoy'); },
  torch: () => flip('torch', 'click'), umbrella: () => flip('umbrella', 'flap'), stopwatch: () => pin('stopwatch', 'tick'), radio: () => pin('radio', 'tune'),
  magnet() { G.pull = now() + 900; G.sfx.play('hum'); },
  balloon() { const g = G; if (g.run.ground || g.run.fly || g.hopped) return false; g.hopped = true; g.run.vel.y = Math.max(g.run.vel.y, 0) + 44; g.sfx.play('jump', { pitch: 1.3 }); },
  cocoa() { if (healthy()) return false; G.sfx.play('sip'); later('cocoa', () => heal(ITEM.cocoa.heal)); },
};
const healthy = () => { if (G.hp < most() - 0.5) return false; G.ui.say('Your health is full.'); return true; };
function flip(id, sound) { const g = G; g.off[id] = !g.off[id]; g.hand.set(id, !g.off[id]); g.sfx.play(sound); }
function pin(id, sound) { const g = G; UI.setting('pins', { ...g.settings.pins, [id]: !g0(id) }); g.sfx.play(sound); }
function later(id, f) { const g = G; setTimeout(() => { if (G === g && !g.dead && g.playing) f(); }, useTime(id) * 700); }
async function useHeld() {
  const g = G, id = g.held, it = id && ITEM[id]; if (!it || !g.playing || g.dead || g.going || g.using || g.hand.busy || g.free.on || !has(id) || now() < (g.cool[id] || 0)) return;
  if (CLICK[id]) { if (CLICK[id]() === false) return; if (it.wait) { g.cool[id] = now() + it.wait * 1000; setTimeout(() => { if (G === g) g.ui.show(); }, it.wait * 1000 + 30); } endEmote(); g.hand.play(); tellHand(true); g.ui.show(); return; }
  // food, drinks and the Medkit: gone when the server says so
  if (it.heal && healthy()) return; endEmote(); g.using = true; g.hand.play(); tellHand(true); g.sfx.play({ sandwich: 'crunch', soup: 'slurp', cola: 'sip' }[id] || 'wrap'); const least = sleep(useTime(id) * 1000);
  try { const a = ask('use', { id }); a.catch(() => {}); await least; await a; if (G !== g) return; g.using = false; if (!g.dead) { if (it.over) { g.sip = it.heal / it.over; effect('soup', it.over); g.sfx.play('heal'); } else if (it.heal) heal(it.heal); else effect('fast', 20); } } catch (e) { if (G === g) g.ui.say(e.message || 'That did not work. Try again.', 'bad'); } finally { g.using = false; if (G === g) { if (g.held && !has(g.held)) hold(null); g.ui.show(); } }
}

// ---------------- you ----------------
const HOOKS = {
  jump() { const g = G; if (g.effects.jumpy || holds('balloon')) g.run.vel.y *= 1.24; g.run.vel.y *= G.own.jump * (fx('jump') ? 1.7 : 1); g.sfx.play('jump', { volume: 0.7 }); endEmote(); },
  land(speed) { const g = G; g.p.squash = Math.min(0.3, speed / 190); g.sfx.play('land', { at: g.run.pos, volume: clamp(speed / 60, 0.25, 1) }); }, wall() {}, step() { G.sfx.play('step', { at: G.run.pos, volume: 0.35, pitch: 0.9 + Math.random() * 0.2 }); },
};
function myLook() { const P = (API().me() || {}).profile || {}, own = new Set(Array.isArray(P.ownedAvatar) ? P.ownedAvatar : []), l = cleanLook(P.avatar); l.wear = l.wear.filter(id => own.has(id)); l.emotes = l.emotes.filter(id => own.has(id) || isFreeEmote(id)); for (const m in l.moves) if (!own.has(l.moves[m])) delete l.moves[m]; return l; }
function dressMe() { const g = G, look = g.myLook = myLook(); g.look = lookHash(look); dress(g.p, look, API().avatarItems, () => G === g).then(items => { if (G === g) { g.items = items; wearItems(); } }).catch(() => {}); wearItems(); }
// what you wear: the Helmet and the Sneakers
function wearItems() {
  const g = G, J = g.p.a.joints, w = g.worn ||= {}, on = (k, yes, id, parent, y) => { if (yes && !w[k]) { w[k] = g.closet.copy(id); parent.add(w[k]); } if (w[k]) { w[k].visible = yes; w[k].position.y = y; } };
  on('helmet', owns('helmet') && g.armor > 0, 'helmet', J.head, g.p.a.top() - J.head.position.y - 0.34); for (const l of ['legL', 'legR']) on(l, owns('sneakers'), 'shoe', J[l], -2);
}
function heal(n) { const g = G; if (g.dead) return; g.hp = Math.min(most(), g.hp + n); g.sfx.play('heal'); g.ui.show(); }
function effect(id, secs) { G.effects[id] = now() + secs * 1000; if (id === 'tiny') G.sfx.play('drop'); }
// n: how much. o: { x, z, up, out } throws you that way. falling: the Umbrella helps
function hurt(n, o = {}) {
  const g = G; if (!g.playing || g.dead || g.going) return; if (g.own.safe || fx('safe')) { if (o.up) g.run.launch(o.x || 0, o.z || 0, o.up, o.out || 0); return; } if (o.falling && holds('umbrella') && !g.off.umbrella) n /= 2; if (g.armor > 0) { const a = Math.min(g.armor, n); g.armor -= a; n -= a; if (g.armor <= 0) { g.ui.say('Your Helmet broke.'); wearItems(); ask('use', { id: 'helmet' }).catch(() => {}); } }
  g.hp -= n; g.sfx.play('hurt'); if (n >= 4) { $q('.ue-red').animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 420 }); kick(0.4 + n / 90); } if (o.up) g.run.launch(o.x || 0, o.z || 0, o.up, o.out || 0); endEmote(); if (g.hp <= 0) die(); else g.ui.show();
}
function die() {
  const g = G; if (g.dead) return; const at = g.run.pos;
  if (owns('chance') && !g.chanced) { g.chanced = true; ask('use', { id: 'chance' }).catch(() => {}).then(() => { g.chanced = false; }); g.hp = most(); putInside(); g.ui.say('Second Chance saved you.', 'good'); g.sfx.play('heal'); return; }
  g.using = false; hold(null); g.hp = 0; g.dead = now() + 2300; g.sfx.play('die'); g.p.root.visible = false; for (const c of g.colors()) g.puffs.burst({ x: at.x, y: at.y + 2.6, z: at.z }, c, 3, 15, 0.95); g.ui.show(); g.ui.fell(); g.armor = 0; g.net.sendPos({ x: at.x, y: at.y, z: at.z, r: g.run.yaw, a: 0, hp: 0 }, true); ask('die').catch(() => {}); if (g.ui.isOpen) g.ui.close();
}
function putInside() { const g = G; g.run.put(-4 + Math.random() * 8, 0.04, 6 + Math.random() * 6, Math.PI); g.sfx.play('drop', { volume: 0.5 }); }

// ---------------- going somewhere ----------------
function enter(area) {
  const g = G; g.free.stop(true); g.area = area; const lobby = area === 'lobby'; g.lobby.k.root.visible = lobby; g.keeper.root.visible = lobby; g.cabin.k.root.visible = !lobby; if (g.floor) g.floor.place.k.root.visible = !lobby; for (const r of g.riders.values()) r.root.visible = !lobby;
  g.dead = 0; g.hp = most(); g.effects = {}; g.cool = {}; g.p.root.visible = true; g.p.root.scale.setScalar(1); g.trip = lobby ? null : { at: now(), n: 0 }; g.colors = () => { const s = g.p.a.skins || {}; return Object.values(s).slice(0, 5).map(m => '#' + m.color.getHexString()); };
  if (lobby) { LOOK.uLamp.value = 1; g.cabin.light.intensity = 0; const s = g.lobby.spawn; g.run.enter({ walk: g.lobby.k.walk, place: {} }); g.run.put(s.x + (Math.random() - 0.5) * 10, s.y, s.z + Math.random() * 6, s.ry); g.cam.yaw = 0; sky(g.lobby.sky); } else { dropFloor(); visit(stopAt(now())); g.run.put((Math.random() - 0.5) * 9, 0.04, 8 + Math.random() * 5, Math.PI); g.cam.yaw = 0; }
  g.cam.pitch = 0.26; g.cam.dist = g.cam.zoom; g.turn.stop(); wearItems(); g.ui.show();
}
// The server has to know that you're in, or it pays nothing. Without an answer it's asked again.
function board(n = 0) { const g = G, trip = g.trip; ask('board').catch(e => { if (G !== g || g.trip !== trip) return; if (!n) g.ui.say(e.message || 'The server can\'t be reached.', 'bad'); if (n < 20 && (e.offline || e.status >= 429)) setTimeout(() => { if (G === g && g.trip === trip) board(n + 1); }, Math.min(30000, 3000 * (n + 1))); }); }
// To a friend (the Join button next to them, or their invite): into the elevator if they ride it. Out of it nobody is taken, because
// what was found on the way would be gone
async function follow(uid) {
  const g = G; for (let i = 0; i < 50 && G === g && !g.others.has(uid); i++) await sleep(100); if (G !== g) return; const f = g.others.get(uid); if (!f) { g.ui.say("They aren't in Unusual Events right now.", 'bad'); return; }
  if (f.data.m === 'lift') { if (g.area !== 'lift' && !g.dead) go('lift'); } else if (g.area === 'lift') g.ui.say(`${f.data.name || uid} is in the lobby.`);
}
async function go(area) {
  const g = G; if (g.going) return; g.going = true; g.veil.to = 1; endEmote(); if (g.ui.isOpen) g.ui.close(); await sleep(230); if (G !== g) return; enter(area); if (area === 'lift') board(); g.net.update({ m: area }); await frames(3); for (let i = 0; i < 300 && G === g && area === 'lift' && !(g.floor && g.floor.ready); i++) await frames(1); if (G !== g) return; g.going = false; g.veil.to = 0;
}

// ---------------- the ride ----------------
function dropFloor() { const g = G; if (!g.floor) return; if (g.spare) g.spare.intensity = 0; if (g.floor.show) free(g.floor.show, 0); if (g.floor.place.dispose) g.floor.place.dispose(); g.floor.place.k.dispose(); g.floor = null; }
// The floor of stop s is built (again) in front of the doors.
function visit(s) {
  const g = G; if (g.floor && g.floor.n === s.n) return; dropFloor(); const F = FLOORS[s.id], k = createKit({ still: g.still, low: isLow(g.settings.graphics), work: g.work }), place = BUILD[s.id](k, { r: rng(s.seed), seed: s.seed, secs: F.secs, n: s.n, scene: g.scene, spare: g.spare, still: g.still, low: isLow(g.settings.graphics) }); place.k = k; k.finish(place.lim, place.cell); g.scene.add(k.root); k.root.visible = g.area === 'lift';
  // one place to walk in: the elevator's things and the floor's
  g.cabin.into(k.solids); if (place.shed) { k.solid(0, CABIN.h, -0.35, 27, 30, 0.7, { cam: false }); k.solid(0, CABIN.h, CABIN.z / 2 + 0.5, CABIN.x * 2 + 5, 8, CABIN.z + 3); }   // outdoors: nobody gets onto the elevator's roof, and the camera not into it
  const caps = (place.loose || []).slice(0, F.loose).map(q => { const m = g.capShape.clone(); m.position.set(...(typeof q === 'function' ? q(0) : q)); k.root.add(m); return { m, q, got: false }; });
  g.floor = { n: s.n, id: s.id, place, caps, got: 0, out: 0, was: -99, ready: false, dark: g.veil.to > 0 }; g.run.enter({ walk: k.walk, place }); g.cabin.shed(place.shed || null, g.work); seat(s, false);
}
// The next floor is made behind the shut doors, a few milliseconds of every picture. Then the card gets it, part by part, so it doesn't have
// to stop for it when the doors open. On a page that was put away meanwhile, all of it happens at once.
function prepare(dt, t) {
  const g = G, F = g.floor; if (!F || F.ready) { if (!g.work.done) g.work.step(3); return; } const late = !F.dark && t > -0.9;
  if (!F.built) { if (!g.work.step(late ? 1e6 : F.dark ? 14 : t < -8 ? 3.5 : t < -4 ? 6 : 10)) return; F.built = true; warm(g.gl, g.scene, g.camera, { root: F.place.k.root, over: () => G !== g || g.floor !== F || F.ready, piece: 4 }).then(() => { F.warmed = true; if (G === g) keep(); }); }
  if (late) { free(F.show || [], 0); F.ready = true; return; } if (!F.warmed) return;
  if (!F.show) { const had = new Set(); F.show = []; F.left = []; for (const root of [F.place.k.root, ...[...g.riders.values()].map(r => r.root)]) root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.attributes.position && !had.has(o.geometry)) { had.add(o.geometry); F.left.push(o); } }); }
  // drawn once far below the elevator, where nobody sees it
  let n = 0, size = 0; while (F.left.length && n < 6 && size < 7e5) { const o = F.left.pop(); let p = F.show[n]; if (!p) { p = new THREE.Mesh(o.geometry, o.material); p.frustumCulled = false; p.position.y = -900; p.scale.setScalar(0.001); g.scene.add(p); F.show.push(p); } p.geometry = o.geometry; p.material = o.material; n++; for (const a of Object.values(o.geometry.attributes)) size += a.array.byteLength; }
  free(F.show, n); if (!n) F.ready = true;
}
const free = (list, n) => { for (const p of list.splice(n)) p.removeFromParent(); };
// A program nothing uses any more would be thrown away by three.js and made again for the next floor.
function keep() { for (const p of G.gl.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } }
// a character: the one that got off some floors ago, or a new one
function rested(id) { const g = G, low = isLow(g.settings.graphics); let r = g.resting.get(id); g.resting.delete(id); if (r && r.low !== low) { r.dispose(); r = null; } if (!r) { r = createRider(g.scene, id, { still: g.still, low, work: g.work }); r.low = low; } return r; }
// Who rides along: they get off when the doors open, and the next ones wait outside and come in before they shut.
function seat(s, late) {
  const g = G, here = ridersAt(s.n), next = ridersAt(s.n + 1), outside = g.floor.place.out || [[-9, -7, 0], [9, -7, 0], [-12, -10, 0]];
  for (const [id, r] of g.riders) if (!(id in here) && !(id in next)) { r.root.visible = false; g.resting.set(id, r); g.riders.delete(id); }
  for (const id of new Set([...Object.keys(here), ...Object.keys(next)])) {
    let r = g.riders.get(id); const inside = id in here; if (!r) { r = rested(id); r.root.visible = g.area === 'lift'; r.line = mix(s.n, id.length) % 4; g.riders.set(id, r); r.put(0, -50, 0); }
    if (inside) { const [x, z] = SPOTS[here[id]]; if (r.pos.y < -1 || !inCabin(r.pos)) r.put(x, 0, z, Math.PI); else r.go(x, z); r.stays = id in next; r.waits = false; } else { const q = outside[next[id] % outside.length]; r.put(q[0], q[3] || 0, q[1], q[2] || 0); r.waits = true; r.stays = true; }
    r.off = false; r.seat = SPOTS[(id in next ? next : here)[id]]; r.exit = outside[(here[id] || 0) % outside.length]; r.gave = false;
  }
}
const EVENTS = { lights: [-11, -5.5], light: [-12, -3.5], jolt: [-9, -8.4] };   // what can happen during a ride, and when
const rideEvent = s => { const r = ridersAt(s.n), k = mix(s.n, 41) % 100; return r.nib !== undefined && k < 70 ? (k < 45 ? 'lights' : 'jolt') : k < 16 ? 'lights' : k < 32 ? 'light' : k < 42 ? 'jolt' : null; };
// while the doors are shut nobody is outside, or in the doorway
function keepIn(shut) { const g = G, q = g.run.pos; if (shut && g.free.on && !inCabin(g.free.pos)) g.free.stop(true); if (shut && !g.dead && !g.going && (q.z < 0.8 || !inCabin(q))) { putInside(); g.run.vel.set(0, 0, 0); g.run.fly = null; } }
function ride(dt, ms) {
  const g = G, s = stopAt(ms); let F = g.floor;
  if (g.stop && s.n !== g.stop.n) left(g.stop, s); g.stop = s; const t = (ms - s.open) / 1000, secs = FLOORS[s.id].secs;
  // the doors shut on the old floor, then the new one is there
  if (F.n !== s.n) { if (t > -RIDE + 1.1) { visit(s); F = g.floor; } else { const old = (ms - s.from) / 1000; g.cabin.doors.set(1 - old / 0.85); keepIn(true); tickFloor(dt, FLOORS[F.id].secs + old); cabinLook(-RIDE, s, 0.2); return -RIDE; } }
  g.cabin.doors.set(t < 0 ? 0 : t < secs ? t / 0.9 : 1); const ev = rideEvent(s), span = EVENTS[ev], during = span && t > span[0] && t < span[1]; if (t < -0.05) g.cabin.gate(true); else g.cabin.gate(false);
  keepIn(t < 0);
  if (F.was < 0 && t >= 0) { g.ui.title(FLOORS[s.id].name); g.sfx.play('ding'); g.sfx.play('door', { volume: 0.7 }); if (g.trip && !g.trip.n) g.trip.n = s.n; }
  for (const w of [3, 2, 1]) if (F.was < secs - w && t >= secs - w) g.sfx.play('tick'); if (span && F.was < span[0] && t >= span[0]) { g.sfx.play(ev === 'jolt' ? 'jolt' : ev === 'lights' ? 'flick' : 'whoosh'); if (ev === 'jolt' && t < span[0] + 1) { kick(1.4); if (g.run.ground) { g.run.vel.y = 26; g.run.ground = false; } } }
  g.floaty = during && ev === 'light'; prepare(dt, t); tickFloor(dt, t); riders(dt, ms / 1000 % 9000, s, t, secs); cabinLook(t, s, during && ev === 'lights' ? (g.still ? 0.15 : 0.12 + 0.1 * Math.random()) : 1); F.was = t; return t;
}
function cabinLook(t, s, lit) {
  const g = G, c = g.cabin, place = g.floor.place, open = c.doors.open > 0.02, own = open ? place.lit ?? 1 : 1; sky(open ? place.sky : SHAFT); lit *= g.lamps * own; if (own !== (g.own1 ?? 1)) { g.own1 = own; if (open) { g.hemi.intensity = (place.sky.hemi ?? 1.5) * g.lamps * own; g.sun.intensity = (place.sky.sun ?? 1.6) * g.lamps * own; LOOK.uGlow.value = (g.lamps < 1 ? 0.12 : 1) * (0.25 + 0.75 * own); } else g.skyIs = null; } c.lights(lit, open && place.sky.dark); if (!open && (lit < 1 || g.dim)) { g.dim = lit < 1; g.hemi.intensity = SHAFT.hemi * lit; g.sun.intensity = SHAFT.sun * lit; }
  c.sign.draw(String(signOf(t < -RIDE * 0.55 ? s.n - 1 : s.n))); c.press(t < 0 ? (s.n * 3) % 8 : -1); if (g.area === 'lift') { place.k.root.visible = open; for (const r of g.riders.values()) r.root.visible = open || !r.waits; }
}
function tickFloor(dt, t) {
  const g = G, F = g.floor, p = F.place, q = g.run.pos; ME.inside = inCabin(q); ME.alive = !g.dead && !g.going; if (p.update) p.update(t, dt, ME);
  const live = t >= 0 && t < FLOORS[F.id].secs && !g.dead; if (live && (p.away ? p.away(q) : q.z < -3)) F.out += dt;   // (nothing can happen to you on the doorstep, so it doesn't count)
  F.caps.forEach((c, i) => {
    if (c.got) return; const w = typeof c.q === 'function' ? c.q(t) : c.q; if (!c.pull) c.m.position.set(w[0], w[1] + 1.3 + (g.still ? 0 : Math.sin(t * 2.4 + i) * 0.16), w[2]); c.m.rotation.y = g.still ? i : t * 1.6 + i; c.m.visible = t > -1; if (!live) return;
    const dx = q.x - c.m.position.x, dy = q.y + 2.4 - c.m.position.y, dz = q.z - c.m.position.z, d = Math.hypot(dx, dy, dz); if (holds('magnet') && d < (now() < (g.pull || 0) ? 48 : 15)) c.pull = true; if (c.pull) { const s = Math.min(1, dt * (34 + d) / Math.max(d, 0.1)); c.m.position.x += dx * s; c.m.position.y += dy * s; c.m.position.z += dz * s; }
    if (d < 3) { c.got = true; c.m.visible = false; F.got++; g.sfx.play('cap', { pitch: 1 + F.got * 0.03 }); g.puffs.burst(c.m.position, '#f2bc49', 5, 7, 0.22); g.ui.loose(F.got); }
  });
}
// The doors have shut on stop s. Whoever is still up is in the elevator again and gets paid.
function left(s, next) {
  const g = G, F = g.floor; if (g.dead) return; const q = g.run.pos, f = FLOORS[s.id], never = F.was < 0; if (!inCabin(q)) putInside(); g.run.vel.set(0, 0, 0); if (g.run.fly) { g.run.fly = null; } g.sfx.play('door'); if (g.ui.isOpen === 'stock') g.ui.close();
  if (!g.trip || F.n !== s.n || f.shop || never) return; const inside = f.level > 0 && F.out < f.secs * (F.place.part || 0.5), late = g.trip.at > s.open + LATE, got = F.got; if (late || now() > s.shut + 55000) return;
  const claim = n => { g.claim = null; ask('floor', { n: s.n, got, inside }).then(a => { if (G !== g || !a.paid) return; if (a.out && g.trip) board(); if (a.paid.caps || !a.out) g.ui.paid(f.name, a.paid.caps, inside); if (a.paid.caps) g.sfx.play('pay'); }, e => { if (G !== g) return; if (n < 4 && (e.offline || e.status >= 429)) { setTimeout(() => claim(n + 1), 5000); return; } if (g.area === 'lift') g.ui.say(e.message || 'The server can\'t be reached.', 'bad'); }); };
  g.claim = () => claim(0); setTimeout(() => { if (g.claim) g.claim(); }, 700 + Math.random() * 500);   // (not everybody at the same moment. Leaving before that sends it at once)
}
function riders(dt, t, s, at, secs) {
  const g = G, me = g.run.pos; for (const r of g.riders.values()) {
    if (!r.stays && !r.off && at > 1.1) { r.off = true; r.say = ['This is my floor.', 'Goodbye.', 'Here I am.'][mix(s.n, 3) % 3]; r.path = [[r.pos.x * 0.4, 4], [0, -3], r.exit]; bubble('r:' + r.id, r.say, r); } if (r.waits && at > secs - 6.5) { r.waits = false; r.path = [[0, -3], [0, 4], r.seat]; }
    if (r.path && !r.walking) { const q = r.path.shift(); if (q) r.go(q[0], q[1], r.path.length ? undefined : q[2]); else r.path = null; } r.update(dt, t, me, false);
  }
  if (at < -9.5 && at > -11 && g.said !== s.n) { g.said = s.n; const l = [...g.riders.values()].filter(r => !r.waits); if (l.length) talk(l[mix(s.n, 8) % l.length]); }
}
function talk(r) { const l = linesOf(r.id); bubble('r:' + r.id, l[r.line % l.length], r); r.line = (r.line || 0) + 1; r.hop(); G.sfx.play('squeak', { at: r.pos, pitch: 0.5 + (r.id.charCodeAt(1) % 9) / 10 }); }
const egg = id => { const g = G, l = g.eggs || (g.eggs = new Set()); if (l.has(id)) return; l.add(id); if (API().egg) API().egg(id); };   // an easter egg (script.js, EGGS), once per visit
// what a floor may do with you
const ME = {
  inside: true, alive: true, get pos() { return G.run.pos; }, get vel() { return G.run.vel; }, get ground() { return G.run.ground; }, get uid() { return G.me.uid; }, get still() { return Math.hypot(G.run.vel.x, G.run.vel.z) < 2.5 && G.run.ground; }, get body() { return G.p; }, get yaw() { return G.run.yaw; }, get look() { return G.myLook; }, get name() { return G.me.name; }, get act() { return G.run.act; }, get emote() { return G.emote; }, get speed() { return Math.hypot(G.run.vel.x, G.run.vel.z); }, get dead() { return G.dead; }, get hp() { return G.hp; },
  get hold() { return G.held; }, get holdOn() { return !G.off[G.held]; }, get uses() { return G.used2 || 0; }, hurt, heal, effect, inCabin, sfx: (n, o) => G.sfx.play(n, o), puff: (...a) => G.puffs.burst(...a), kick: k => kick(k), inside2: () => putInside(), say: (t, k) => G.ui.say(t, k), bubble: (key, text, who, ms) => bubble(key, text, who, ms), talk: r => talk(r), shop: () => G.ui.open('stock'), get camera() { return G.camera; }, get free() { return G.free.on; }, egg: id => egg(id),
  spot: (x, y, z, ry) => G.run.put(x, y, z, ry), cloneOf: scene => { const p = createPerson(scene, { name: G.me.name, glove: null, still: G.still, low: true, mine: true }); p.hand2 = createHand(G.closet, p, { still: G.still }); dress(p, G.myLook, API().avatarItems, () => true).catch(() => {}); return p; },
};

// ---------------- small squares that fly apart, and the bottlecap ----------------
function createPuffs(scene, still) {
  const N = 220, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), N), L = [], X = new THREE.Object3D(), c = new THREE.Color(); m.frustumCulled = false; m.count = 0; scene.add(m); m.setColorAt(0, c);
  return {
    burst(at, color, n = 8, speed = 10, size = 0.4) { if (still) n = Math.min(n, 3); c.set(color); for (let i = 0; i < n; i++) { if (L.length >= N) L.shift(); const a = Math.random() * 6.28; L.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * speed * Math.random(), vy: speed * (0.5 + Math.random() * 0.8), vz: Math.sin(a) * speed * Math.random(), s: size * (0.7 + Math.random() * 0.6), t: 0, r: Math.random() * 6, c: c.getHex() }); } },
    update(dt) { for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; q.vy -= 42 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.t > 1.5) L.splice(i, 1); } m.count = L.length; L.forEach((q, i) => { X.position.set(q.x, q.y, q.z); X.rotation.set(q.r + q.t * 5, q.r, q.t * 4); X.scale.setScalar(q.s * Math.min(1, (1.5 - q.t) * 2.5)); X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, c.set(q.c)); }); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; },
  };
}
function capMesh() { const k = createKit(), m = k.moving(b => b.at(0, 0, 0, { s: 0.92 }, MODEL.cap), { shadow: false }); m.removeFromParent(); return m; }

// ---------------- keys, mouse and touch ----------------
function input() {
  const g = G, k = g.keys, cvs = $q('.ue-canvas'); g.touch = isTouch(); if (document.activeElement && document.activeElement.blur && !g.root.contains(document.activeElement)) document.activeElement.blur();
  const typing = e => e.target instanceof Element && g.root.contains(e.target) && !!e.target.closest('textarea, select, input:not([type=range]):not([type=checkbox]):not([type=button])');
  const NAME = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: ' ' }, name = e => (e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : NAME[e.code] || (e.key || '').toLowerCase());
  on(window, 'keydown', e => {
    if (over() || document.querySelector('#card-pay-modal:not(.hidden), #confirm-modal:not(.hidden)') || typing(e) || typingOver(e, g.root) || e.ctrlKey || e.metaKey || e.altKey) return; const key = name(e), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (key === 'escape') { if (g.ui && g.ui.isOpen) { g.ui.close(); eat(); } else if (ringOpen()) closeRing(); e.stopImmediatePropagation(); return; } if (!g.playing) return; wake();
    if (key === '.' || (ringOpen() && g.ring.key(e))) { if (key === '.' && !e.repeat) toggleRing(); eat(); return; } if (key === '/') { eat(); g.chat.focus(); return; } if (/^[0-9]$/.test(key)) { if (!e.repeat) UI.slot((+key + 9) % 10); eat(); return; }
    if (key === 'b' || key === 'i' || e.code === 'Backquote') { if (!e.repeat) g.ui.toggle(key === 'b' ? 'shop' : 'items'); eat(); return; } if (key === 'p') { if (!e.repeat) freecam(); eat(); return; } if (!['w', 'a', 's', 'd', ' ', 'e', 'shift'].includes(key) && !(key === 'q' && g.free.on)) return; if (g.ui.isOpen && key === ' ' && g.root.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (!e.repeat && !g.free.on) { if (key === ' ') g.press = true; if (key === 'e') interact(); if (key === 'shift' && !g.touch && g.settings.shiftLock) setLock(!g.lock); } k[key] = true; g.auto.key(key); if (key !== 'shift') grab(); eat();
  }, true);
  on(window, 'keyup', e => { k[name(e)] = false; }, true); on(window, 'blur', () => { for (const x in k) k[x] = false; g.turning = false; });
  on(cvs, 'mousedown', e => { if (!g.playing) return; wake(); g.lockFree = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (e.button === 2) g.turning = true; else if (e.button === 0 && !g.touch && !g.ui.isOpen && !ringOpen()) useHeld(); grab(); }); on(window, 'mouseup', e => { if (e.button === 2) g.turning = false; if (!wants()) drop(); });
  on(window, 'mousemove', e => { g.mouse = { x: e.clientX }; const held = document.pointerLockElement === cvs; if (!g.playing || ringOpen() || over() || !(g.turning || !g.ui.isOpen && (g.lock || held)) || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; g.turn.mouse(e, TURN * g.settings.camera); });
  on(document, 'pointerlockchange', () => { if (document.pointerLockElement === cvs) { g.locked = true; if (!wants()) drop(); return; } if (!g.locked) return; g.locked = false; if (now() - (g.dropped || 0) < 600 || !document.hasFocus() || over()) return; if (g.lock && !g.free.on) setLock(false); else g.lockFree = true; });   // (Esc: Shift Lock is off)
  on(cvs, 'contextmenu', e => e.preventDefault()); on(cvs, 'wheel', e => { if (g.free.on) g.free.wheel(Math.sign(e.deltaY)); else g.cam.zoom = clamp(g.cam.zoom + Math.sign(e.deltaY) * 2.5, 7, 36); e.preventDefault(); }, { passive: false }); if (g.touch) touch(cvs);
}
// a stick on the left, buttons on the right, a finger anywhere else turns the camera, two zoom
function touch(cvs) {
  const g = G; g.root.classList.add('ue-touch'); $q('.ue-pad').classList.remove('hidden'); const st = $q('.ue-stick'), knob = $q('i', st); let sid = null, tid = null, last = null, pinch = null;
  const push = t => { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } g.joy = m < 0.12 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const free = e => [...e.touches].filter(t => t.target === cvs), apart = l => Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY), turns = t => { tid = t.identifier; last = { x: t.clientX, y: t.clientY }; };
  on(st, 'touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; push(t); wake(); e.preventDefault(); }, { passive: false });
  on(window, 'touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) push(t); else if (t.identifier === tid && last) { if (!pinch) g.turn.add((t.clientX - last.x) * 0.0062 * g.settings.camera, (t.clientY - last.y) * 0.0053 * g.settings.camera); last = { x: t.clientX, y: t.clientY }; } const l = pinch && !g.free.on && free(e); if (l && l.length > 1) g.cam.zoom = clamp(pinch.zoom * pinch.d / Math.max(20, apart(l)), 7, 36); }, { passive: true });
  on(cvs, 'touchstart', e => { wake(); full(); const l = free(e); if (l.length > 1) pinch = { d: apart(l), zoom: g.cam.zoom }; else turns(e.changedTouches[0]); }, { passive: true });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; g.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === tid) { tid = null; last = null; } } const l = free(e); if (l.length < 2) pinch = null; if (l.length === 1 && tid === null) turns(l[0]); }; on(window, 'touchend', end); on(window, 'touchcancel', end); on(window, 'touchend', wake);
  // a short tap on the picture uses what's in your hand, like a click
  let tap = null; on(cvs, 'touchstart', e => { const t = e.changedTouches[0]; tap = free(e).length === 1 ? { id: t.identifier, x: t.clientX, y: t.clientY, at: performance.now() } : null; }, { passive: true }); on(cvs, 'touchend', e => { const t = e.changedTouches[0], q = tap; tap = null; if (q && t.identifier === q.id && performance.now() - q.at < 220 && Math.hypot(t.clientX - q.x, t.clientY - q.y) < 9 && !g.ui.isOpen && !ringOpen()) useHeld(); });
  const key = (s, down, up) => { const b = $q(s); on(b, 'touchstart', e => { e.preventDefault(); wake(); b.classList.add('down'); if (g.playing) down(); }, { passive: false }); const off = () => { b.classList.remove('down'); if (up) up(); }; on(b, 'touchend', off); on(b, 'touchcancel', off); }; key('.ue-b-use', () => interact()); key('.ue-b-item', () => useHeld()); key('.ue-b-jump', () => { g.auto.key(' '); g.press = !g.free.on; g.keys[' '] = true; }, () => { g.keys[' '] = false; }); key('.ue-b-down', () => { g.keys.q = true; }, () => { g.keys.q = false; });
}
function full() { const g = G, el = document.documentElement; if (g.asked1 || !el.requestFullscreen || document.fullscreenElement) return; g.asked1 = true; el.requestFullscreen({ navigationUI: 'hide' }).then(() => { g.wentFull = true; return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {}); }
const wake = () => G.sfx.resume(), over = () => document.body.classList.contains('ov-open');   // (Frixion's overlay has the keys and the mouse)
const wants = () => !!(G && G.playing && !G.touch && !G.ui.isOpen && !ringOpen() && !G.lockFree && (G.lock || G.turning || G.free.on) && !over());
function grab() { const c = $q('.ue-canvas'); if (!wants() || !c.requestPointerLock || document.pointerLockElement === c) return; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function drop() { if (document.pointerLockElement) { G.dropped = now(); document.exitPointerLock(); } }
function setLock(v) { const g = G; g.lock = v; g.lockFree = false; $q('.ue-lock').classList.toggle('hidden', !v); if (v) grab(); else if (!wants()) drop(); }
function mouseTick(dt) { const g = G, n = now(); if (!wants() || document.pointerLockElement === $q('.ue-canvas')) return; if (n > (g.lockTry || 0) && document.hasFocus()) { g.lockTry = n + 1200; grab(); } if (g.lock && g.mouse) g.cam.yaw += (g.mouse.x <= 3 ? 1 : g.mouse.x >= g.w - 4 ? -1 : 0) * dt * 2.8; }

// ---------------- the camera ----------------
const D = new THREE.Vector3(), AT = new THREE.Vector3(), W = new THREE.Vector3();
function camera(dt) {
  const g = G, c = g.cam, cam = g.camera, p = g.run, walk = g.area === 'lobby' ? g.lobby.k.walk : g.floor.place.k.walk, small = g.p.root.scale.x; c.dist += (c.zoom - c.dist) * (1 - Math.exp(-dt * 16));
  D.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); AT.set(p.pos.x, p.pos.y + 4.4 * small + p.camLag, p.pos.z);
  W.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); const to = g.lock && c.dist > 4 ? clamp((walk.ray(AT, W, 4) - 0.6) * 0.5, 0, 1.75) : 0; c.side += (to - c.side) * (1 - Math.exp(-dt * 14)); if (c.side > 0.001) AT.addScaledVector(W, c.side);
  const reach = Math.min(c.dist, Math.max(0, walk.ray(AT, D, c.dist + 0.8) - 0.8)); c.near = c.near === undefined || reach < c.near ? reach : c.near + (reach - c.near) * (1 - Math.exp(-dt * 6)); cam.position.copy(AT).addScaledVector(D, Math.max(1, Math.min(c.near, c.dist) - 0.4)); if (cam.position.y < 0.5 && p.pos.y > -1) cam.position.y = 0.5; cam.lookAt(AT); clearView(cam, walk.ray, cam.position.distanceTo(AT));
  if (c.kp || c.kr) { for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { const h = Math.min(left, 0.008); c.vp += (-c.kp * 420 - c.vp * 26) * h; c.vr += (-c.kr * 420 - c.vr * 26) * h; c.kp += c.vp * h; c.kr += c.vr * h; } if (Math.abs(c.kp) + Math.abs(c.kr) + Math.abs(c.vp) + Math.abs(c.vr) < 0.002) c.kp = c.kr = c.vp = c.vr = 0; cam.rotateX(c.kp); cam.rotateZ(c.kr); }
}
function kick(k) { const g = G, c = g.cam; if (g.still || !g.settings.shake || !shakeWanted()) return; c.vp -= 0.7 * k; c.vr += (Math.random() - 0.5) * 1.4 * k; c.kp ||= 1e-5; }

// ---------------- the loop ----------------
const IN = { x: 0, z: 0, jump: false, press: false, face: null };
function loop(at) {   // at: the time this picture is for. The server's clock comes in whole milliseconds, so it's followed softly
  const g = G; if (!g) return; g.raf = requestAnimationFrame(loop); const raw = Math.max(0, at - g.at) / 1000, dt = Math.min(raw, 0.25), off = now() - at; g.at = at; g.clock = Math.abs(off - g.clock) < 200 ? g.clock + (off - g.clock) * 0.02 : off; const ms = at + g.clock, t = ms / 1000 % 9000; adapt(raw); if (g.free.on && g.dead) g.free.stop(); if (g.free.on) { g.turn.tick(dt, g.free, FLOOR, ROOF); g.free.move(dt, g.keys, g.joy, !!(g.chat && g.chat.typing) || over()); } else g.turn.tick(dt, g.cam, -1.1, 1.35);
  const s = stopAt(ms); if (g.area === 'lift') g.t = ride(dt, ms); else { g.stop = s; g.t = (ms - s.open) / 1000; sky(g.lobby.sky); g.lobby.sign.draw('Floor ' + signOf(g.t < 0 ? s.n - 1 : s.n)); g.lobby.doors.set(1); g.keeper.update(dt, t, g.run.pos); if (g.work.step(3) && g.playing) { const id = CREW.find(q => !g.resting.has(q) && !g.riders.has(q)); if (id) { const r = rested(id); r.root.visible = false; g.resting.set(id, r); } } }   // (the characters are made while you're in the lobby)
  quake(dt); if (!g.sideways) you(dt, t); everyone(dt, t, ms - g.fx.shift); mouseTick(dt); camera(dt); g.free.view(dt, g.camera, g.run.pos); if (g.playing) { prompt(); g.ui.clock(g.area === 'lift' ? g.t : null, g.stop ? FLOORS[g.stop.id].secs : 0); }
  const q = g.free.focus(g.run.pos); g.sun.target.position.set(q.x, 0, q.z); g.sun.position.set(q.x + g.sunAt[0] * 90, g.sunAt[1] * 90, q.z + g.sunAt[2] * 90); g.dome.position.copy(g.camera.position); torch(); g.puffs.update(dt); g.sfx.listen(g.run.pos); bubbles();
  { const v = g.veil; v.is += clamp(v.to - v.is, -dt * 3, dt * 6); const key = v.is.toFixed(2); if (key !== v.shown) { v.shown = key; const el = $q('.ue-veil'); el.style.opacity = key; el.style.visibility = v.is < 0.01 ? 'hidden' : ''; } } g.gl.render(g.scene, g.camera);
}
function torch() { const g = G, on = holds('torch') && !g.off.torch, dark = fx('dark') || g.area === 'lift' && g.floor && g.floor.place.sky.dark; g.torch.intensity = on ? (dark ? 160 : 60) : 0; if (!on) return; const q = g.run.pos, y = g.run.yaw; g.torch.position.set(q.x + Math.sin(y) * 2.6 - Math.cos(y) * 1.5, q.y + 3.8, q.z + Math.cos(y) * 2.6 + Math.sin(y) * 1.5); g.torch.target.position.set(q.x + Math.sin(y) * 20, q.y + 1, q.z + Math.cos(y) * 20); }
function you(dt, t) {
  const g = G, p = g.run, { keys: k, joy } = g.auto.on ? g.auto.hold(dt, g.cam.yaw) : g.free.on ? REST : g, F = g.area === 'lift' ? g.floor : null, n = now(); if (g.free.on) g.press = false; if (g.dead) { if (n > g.dead && !g.going) { g.dead = n + 9e6; go('lobby'); } return; }
  let dx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + joy.x, dz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + joy.y; if (g.chat && g.chat.typing && !g.auto.on || g.going || n < g.effects.ice) dx = dz = 0; const m = Math.hypot(dx, dz), fast = n < (g.effects.fast || 0), tiny = n < (g.effects.tiny || 0), e = g.effects; for (const id in e) if (n > e[id]) delete e[id];
  const water = F && F.place.water && !inCabin(p.pos) ? F.place.water(g.t, p.pos) : -99, deep = water - p.pos.y, swim = g.swims = deep > 2.3; const s = (m > 1 ? 1 / m : 1) * (g.pace = (owns('sneakers') ? 1.12 : 1) * (fast ? 1.3 : 1) * (deep > 1 ? 0.62 : 0.86) * g.own.speed * (fx('fast') ? 1.8 : 1)), y = g.cam.yaw; IN.x = (dx * Math.cos(y) + dz * Math.sin(y)) * s; IN.z = (-dx * Math.sin(y) + dz * Math.cos(y)) * s; const ice = n < (e.ice || 0); g.p.ice(ice); if (ice !== !!g.iced) { g.iced = ice; g.net.update({ ice }); }
  IN.jump = !!k[' '] && !g.going && !ice; IN.press = g.press && !ice; IN.lock = !!g.lock; IN.face = g.lock || (g.turning && m > 0.05) ? y + Math.PI : null; g.press = false;
  // what you stand on takes you along
  const on = p.on; if (on && F) { p.pos.x += on.dx; p.pos.y += on.dy; p.pos.z += on.dz; } if (F && F.place.wind && p.pos.z < 0) { const w = F.place.wind(p.pos, g.t); if (w && p.ground && !on) { p.pos.x += w[0] * dt; p.pos.z += w[1] * dt; } }
  if (swim) { const up = clamp((deep - 2.3) * 7, -6, 12) * (holds('duck') ? 1.4 : 1); p.vel.y += (up - p.vel.y) * (1 - Math.exp(-dt * 9)) + 90 * dt; if (IN.press || (IN.jump && deep < 3)) { p.vel.y = 30; g.sfx.play('splash', { volume: 0.5 }); } }
  // the Owner flies: forward goes where the camera looks, Space (or Jump) up
  { const fly = g.own.fly && !g.going; if (fly !== !!p.free) { p.float(fly, { x: 0, z: 0, r: 500, low: -20, high: 220 }); if (!fly) p.airT = 1; } IN.y = fly ? (IN.jump ? 1 : 0) + dz * Math.sin(g.cam.pitch) * s : 0; if (fly) { const c = 1 - Math.abs(dz) * (1 - Math.cos(g.cam.pitch)); IN.x *= c; IN.z *= c; } }
  if (g.floaty || (F && F.place.light && !inCabin(p.pos)) || (fx('light') && !p.free)) p.vel.y += 62 * dt; p.move(dt, IN); if (!p.ground && !p.fly && (holds('balloon') || n < (e.jumpy || 0)) && p.vel.y < -15) p.vel.y = -15; p.on = F && p.ground ? under(F.place.k.movers, p.pos) : null;
  if (F && p.pos.y < (F.place.kill ?? -24)) { putInside(); hurt(F.place.fall ?? 40); if (F.place.fell) F.place.fell(ME); } if (g.area === 'lobby') { if (g.playing && !g.going && g.lobby.enter(p.pos)) go('lift'); if (p.pos.y < -20) enter('lobby'); }
  if (p.ground) g.hopped = false;
  // health comes back slowly, but only up to 50
  { const was = g.hp; if (g.hp < SELF) g.hp = Math.min(SELF, g.hp + HEAL * dt); if (n < (e.soup || 0)) g.hp = Math.min(most(), g.hp + g.sip * dt); if (g.hp !== was) g.ui.health(); }
  if (p.moving && g.emote) endEmote(); if (g.emote && n > g.emoteEnds) endEmote(); const run = Math.hypot(p.vel.x, p.vel.z), size = (tiny ? 0.5 : 1) * g.own.size * grown(); g.p.root.scale.setScalar(g.p.root.scale.x + (size - g.p.root.scale.x) * (1 - Math.exp(-dt * 8)));
  g.p.animate(dt, t, { speed: p.moving ? run : 0, act: p.act, emote: g.emote, lean: p.moving ? run / 24 * 0.07 : 0, tilt: clamp(-p.turn * 0.012, -0.12, 0.12) * (p.moving ? 1 : 0), ground: p.ground ? 0 : 1 }); g.hand.tick(dt, !!g.emote, [g.run.vel.x, g.run.vel.z]); g.p.place(p.pos, p.yaw, p.lag, g.camera.position); if (g.net && g.playing) g.net.sendPos({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.yaw, a: p.act, hp: g.hp });
}
const grown = () => (fx('giant') ? 2.4 : fx('tiny') ? 0.4 : 1);
// an earthquake shakes the picture and throws everyone up now and then
function quake(dt) { const g = G; if (!g.playing || !fx('quake')) return; kick(dt * 7); g.next1 = (g.next1 ?? 0.4) - dt; if (g.next1 > 0) return; g.next1 = 1.3 + Math.random() * 1.8; g.sfx.play('jolt'); kick(0.9); if (g.run.ground && !g.dead && !g.going && !g.own.fly) { g.run.vel.y = 18 + Math.random() * 12; g.run.ground = false; } }
function under(movers, p) { for (const v of movers) if (Math.abs(p.y - v.y - v.h) < 0.25 && Math.abs(p.x - v.x) < v.w / 2 + 0.7 && Math.abs(p.z - v.z) < v.d / 2 + 0.7) return v; return null; }
// what you can use: a character near you, or something of the floor
function nearest() {
  const g = G, q = g.run.pos; let best = null, far = 6; if (g.dead || g.going) return null; const look = (x, y, z, r, label, run) => { const d = Math.hypot(q.x - x, q.z - z); if (d < Math.min(far, r) + (r > 6 ? r - 6 : 0) && Math.abs(q.y - y) < 6) { far = Math.min(far, d); best = { label, run }; } };
  if (g.area === 'lobby') { const d = g.lobby.desk; look(d.x, 0, d.z, d.r, 'Shop', () => { g.ui.open('shop'); g.keeper.hop(); }); return best; }
  for (const u of g.floor.place.uses || []) if (g.t > 0 && (!u.ok || u.ok())) look(u.x, u.y || 0, u.z, u.r || 5, u.label, () => u.run(ME)); for (const r of g.riders.values()) look(r.pos.x, r.pos.y, r.pos.z, 4.6, r.id === 'nana' && !r.gave ? 'Candy' : 'Talk', () => { if (r.id === 'nana' && !r.gave) { r.gave = true; bubble('r:nana', 'Here you go, dear.', r); r.hop(); heal(20); } else talk(r); }); return best;
}
function prompt() { const g = G; if (g.free.on) { g.use = null; g.ui.prompt(g.touch ? 'Leave' : 'Leave Freecam', 'P'); return; } const u = g.ui.isOpen ? null : nearest(); g.use = u; g.ui.prompt(u && u.label); }
function interact() { const g = G; if (g.free.on) { freecam(false); return; } if (g.ui.isOpen) { g.ui.close(); return; } const u = nearest(); if (u && now() - (g.used || 0) > 250) { g.used = now(); u.run(); } }

// ---------------- walking by itself, for HELLDIVE (ocrng/auto.js, window.FxGame) ----------------
const light = () => G.floaty || (G.area === 'lift' && G.floor && G.floor.place.light && !inCabin(G.run.pos)) || fx('light');
const BODY = runner(() => G, {
  RUN, JUMP, GRAVITY, R, H, STEP, deep: 2.5, float: 2.3, bank: 4, gravity: () => (light() ? GRAVITY - 62 : GRAVITY), speed: () => RUN * (G.pace || 0.86), world: () => G.area + (G.floor && G.area === 'lift' ? G.floor.n : ''),
  water: (x, y, z) => { const F = G.area === 'lift' && G.floor, w = F && F.place.water && z < -0.2 ? F.place.water(G.t, { x, y, z }) : -99; return w > -90 ? w : null; },
  off(goal) { const g = G, p = g.run; return g.going ? goal.through ? '' : 'The character is on its way somewhere else.' : g.dead ? 'The character is out.' : g.free.on ? 'Freecam is on.' : p.fly || p.down ? 'The character was hit.' : p.free ? 'The character is flying.' : now() < (g.effects.ice || 0) ? 'The character is frozen.' : ''; },
});
function liftPlaces() {
  const g = G, q = g.run.pos, l = [], by = a => Math.hypot(a.x - q.x, (a.y || 0) - q.y, a.z - q.z); if (g.going || g.dead) return l; const n = (x, z, y = 2) => ({ x, y: g.run.walk.floor(x, y, z, R), z });
  if (g.area === 'lobby') { const d = g.lobby.desk; return [{ id: 'elevator', name: 'Elevator', to: 'the elevator', words: 'lift doors play start go in', about: 'Walking in takes you to the floor where everybody is.', pos: { x: 0, y: 0, z: -29.4 }, near: 1.6, reach: 3, through: true }, { id: 'shop', name: 'Shop', to: 'the shop', words: 'desk store buy items bottlecaps keeper', about: 'The desk in the lobby, for bottlecaps.', pos: { x: d.x - 1.5, y: 0, z: d.z }, near: 1.5, reach: d.r - 2 }, { id: 'start', name: 'Lobby', to: 'the middle of the lobby', words: 'spawn start middle', about: 'Where everybody comes in.', pos: { x: 0, y: 0, z: 9 }, near: 2 }]; }
  const F = g.floor, P = F && F.place, out = F && g.t > 0 && g.t < FLOORS[F.id].secs - 1; if (!F) return l;
  l.push({ id: 'elevator', name: 'Elevator', to: 'the elevator', words: 'lift cabin inside back safe doors', about: 'Back inside. The doors shut by themselves.', pos: { x: 0, y: 0, z: 9 }, near: 2, reach: 5 });
  for (const r of g.riders.values()) if (!r.walking && (out || inCabin(r.pos))) l.push({ id: 'rider_' + r.id, name: r.name, to: r.name, words: 'character talk person', about: 'A character of the elevator. You can talk to them.', leaves: true, pos: { x: r.pos.x, y: r.pos.y, z: r.pos.z }, near: 3.2, reach: 4.4 });
  if (!out) return l;
  const o = (P.out || [])[0]; if (o) l.push({ id: 'floor', name: FLOORS[F.id].name, to: 'the floor', words: 'outside out leave floor', about: 'Out of the elevator, onto this floor.', pos: n(o[0], o[1], 3), near: 2, reach: 6 });
  const seen = new Set(); for (const u of (P.uses || []).filter(u => !u.ok || u.ok()).sort((a, b) => by(a) - by(b))) if (/^(Shop|Drink)$/.test(u.label) && !seen.has(u.label)) { seen.add(u.label); l.push({ id: u.label.toLowerCase(), name: u.label === 'Shop' ? 'Shop' : 'Tea', to: u.label === 'Shop' ? 'the shop' : 'the tea', words: u.label === 'Shop' ? 'store buy vending machine items' : 'drink cup table', about: u.label === 'Shop' ? 'The items of this floor, for bottlecaps.' : 'A cup of tea to drink.', pos: { x: u.x, y: u.y || 0, z: u.z }, near: Math.max(1.5, (u.r || 5) - 2.5), reach: (u.r || 5) - 0.6 }); }
  const c = F.caps.filter(c => !c.got && !c.pull && c.m.visible).map(c => c.m.position).sort((a, b) => by(a) - by(b))[0]; if (c) l.push({ id: 'cap', name: 'Bottlecap', to: 'the nearest bottlecap', words: 'bottlecaps cap caps coin money collect', about: 'The nearest one that lies around on this floor.', pos: { x: c.x, y: g.run.walk.floor(c.x, c.y, c.z, R), z: c.z }, near: 1.4, reach: 2 }); return l;
}
function helldive() {
  const g = G; g.unoffer = offerGame(g.auto, {
    name: 'Unusual Events', at: () => g.run.pos, list: liftPlaces, ready: () => (G !== g || !g.playing ? 'Unusual Events is not open yet.' : g.sideways ? 'The phone has to be turned sideways first.' : g.going ? 'The character is on its way somewhere else.' : g.dead ? 'The character is out.' : ''), go() { if (g.free.on) freecam(false); },
    now() { const s = g.stop, f = s && FLOORS[s.id], left = f ? Math.ceil(f.secs - g.t) : 0; return [g.area === 'lobby' ? 'The character is in the lobby.' : inCabin(g.run.pos) ? 'The character is in the elevator.' : 'The character is out on the floor.', f ? g.t < 0 ? `The elevator opens in ${Math.ceil(-g.t)} ${Math.ceil(-g.t) === 1 ? 'second' : 'seconds'}.` : g.area === 'lobby' ? `The elevator is at ${f.name}.` : `Floor: ${f.name}. The doors shut in ${Math.max(0, left)} ${left === 1 ? 'second' : 'seconds'}.` : '', g.dead ? 'The character is out.' : `Health: ${Math.round(Math.max(0, g.hp))} of ${most()}.`].filter(Boolean).join('\n'); },
    use() { const u = g.free.on ? null : nearest(); if (!u) return null; if (g.ui.isOpen) g.ui.close(); g.used = now(); u.run(); return { ok: u.label }; },
  });
}

// ---------------- freecam: P, the button or /freecam (ocrng/freecam.js) ----------------
// While the doors are shut there is nothing outside the elevator, so the camera is back inside by then (keepIn).
function freecam(want = !G.free.on) {
  const g = G; if (!g.playing || want === g.free.on) return; if (!want) { g.free.stop(); return; }
  if (g.going || g.dead || g.sideways) return; if (g.ui.isOpen) g.ui.close(); g.press = false; g.free.start(g.camera, g.run.pos);
}
function freeChanged(on) { const g = G; if (!g) return; if (g.chat && g.chat.typing) document.activeElement.blur(); g.turn.stop(); g.lockFree = false; g.root.classList.toggle('ue-free', on); const b = $q('.ue-menu [data-do=freecam]'); if (b) b.setAttribute('aria-pressed', String(on)); g.sfx.play('click'); if (wants()) grab(); else drop(); }

// ---------------- everyone else ----------------
function add(uid, d) { const g = G; if (g.others.has(uid)) return update(uid, d); g.others.set(uid, { uid, data: d, p: createPerson(g.scene, { name: d.name || uid, glove: null, still: g.still, low: isLow(g.settings.graphics) }), track: createTrack(), m: '', speed: 0 }); { const o = g.others.get(uid); o.hand = createHand(g.closet, o.p, { still: g.still }); o.uses = d.use || 0; } update(uid, d); }
function update(uid, d) { const o = G.others.get(uid); if (!o) return add(uid, d); if (!d) return; if (d.m !== o.data.m) o.track.clear(); o.data = d; if (d.tell && d.tell !== o.tell) { if (o.tell !== undefined || !G.owner) news(); o.tell = d.tell; } dressOther(o); { const [id, off] = String(d.hold || '').split(':'); o.hand.set(isHeld(id) ? id : null, off !== '0'); const u = d.use || 0; if (u !== o.uses) { o.uses = u; o.hand.play(); if (id === 'duck' && o.p.root.visible) G.sfx.play('quack', { at: o.p.root.position, pitch: 0.8 + Math.random() * 0.3 }); } } G.ui && G.ui.show(); }
function remove(uid) { const o = G.others.get(uid); if (!o) return; o.hand.dispose(); o.p.dispose(); G.others.delete(uid); const b = G.bubbles.get(uid); if (b) { b.el.remove(); G.bubbles.delete(uid); } G.ui && G.ui.show(); }
const NOTHING = lookHash(null);
function dressOther(o) {   // (their look, when the number they send is a new one; the same player again after 5 seconds at the earliest, then 10, 20 and so on)
  const g = G, hash = o.data.look, n = now(), L = g.looks.get(o.uid); if (!Number.isInteger(hash) || hash === (o.look ?? NOTHING)) return; const put = (x, l) => { x.look = hash; dress(x.p, l, API().avatarItems, () => G === g && x.look === hash && g.others.get(x.uid) === x).catch(() => {}); };
  if (hash === NOTHING) { put(o, cleanLook(null)); return; } if (L && L.hash === hash) { if (L.look) put(o, L.look); return; } if (!API().avatarOf || (L && n < L.next)) return; const times = L && n < L.next + 600000 ? L.times + 1 : 0, read = { hash, times, next: n + Math.min(600000, 5000 * 2 ** times), look: null }; g.looks.set(o.uid, read);
  (async () => { const l = cleanLook(await API().avatarOf(o.uid, hash)); if (G !== g || g.looks.get(o.uid) !== read) return; read.look = l; const x = g.others.get(o.uid); if (x) put(x, l); })().catch(() => {});
}
function everyone(dt, t, ms) {
  const g = G, walk = g.area === 'lobby' ? g.lobby.k.walk : g.floor.place.k.walk, floor = (x, y, z) => walk.floor(x, y, z);
  for (const o of g.others.values()) {
    const p = o.p, near = o.m === g.area && o.data.m === g.area && o.track.last; if (!near) { p.root.visible = false; continue; } const s = o.track.update(dt, ms, floor); if (!s || !(s.hp > 0)) { if (s && p.root.visible) g.puffs.burst({ x: s.x, y: s.y + 2.6, z: s.z }, '#c9ced6', 12, 14, 0.9); p.root.visible = false; continue; }
    const sp = Math.min(40, Math.hypot(s.vx, s.vz)); o.speed += (sp - o.speed) * (1 - Math.exp(-dt * 12)); p.root.visible = true; p.tag.visible = g.settings.names; p.tag.draw(o.data.name || o.uid, null, Math.min(HP, s.hp)); p.animate(dt, t, { speed: s.a === 1 ? Math.max(o.speed, 9) : 0, act: s.a, emote: typeof o.data.emote === 'string' ? o.data.emote : null, lean: s.a === 1 ? 0.07 : 0, tilt: 0, ground: 0 }); o.hand.tick(dt, typeof o.data.emote === 'string', [s.vx, s.vz]); { const k = clamp(+o.data.size || 1, 0.3, 4) * grown(), q = p.root.scale; q.setScalar(q.x + (k - q.x) * (1 - Math.exp(-dt * 8))); } p.ice(!!o.data.ice); p.place(s, s.r, 0, g.camera.position);
  }
}

// ---------------- chat, bubbles and emotes ----------------
function chat() {
  const g = G, api = API(); g.chat = createChat({ host: g.root, rtdb: api.rtdb, uid: g.me.uid, name: g.me.name, path: 'unusual/chat', onMessage: (uid, name, text) => bubble(uid, text), touch: g.touch, onCommand: (cmd, args) => { if (cmd === 'e' || cmd === 'emote') { const plain = s => s.toLowerCase().replace(/\s+/g, ''), l = ringList().filter(Boolean), x = l.find(q => plain(q.name) === plain(args.join(''))); if (x) emote(x.id); else g.chat.system('Emotes: ' + l.map(q => '/e ' + q.name.toLowerCase()).join(', '), '#bdbdbd'); return true; } if (cmd === 'dance' || cmd === 'wave') { emote(cmd); return true; } if (cmd === 'freecam' || cmd === 'unfreecam') { freecam(cmd === 'freecam' && !g.free.on); return true; } return false; },
    welcome: `Welcome to Unusual Events. ${g.touch ? 'Type' : 'Press / to chat, and type'} /help for commands.`, help: `/e and a name, like /e dance: emotes.${g.touch ? '' : ' The Period key shows them all.'} /freecam: fly around with the camera${g.touch ? '' : ' (WASD, Space, Q)'}, and again to go back. /clear: clear the chat.` });
}
function bubble(key, text, who, ms = 4600) { const g = G; let b = g.bubbles.get(key); if (!b) { const el = document.createElement('div'); el.className = 'oc-bubble'; $q('.ue-bubbles').appendChild(el); b = { el }; g.bubbles.set(key, b); } b.el.textContent = text; b.who = who; b.until = now() + (who ? ms : 7000); }
function bubbles() {
  const g = G; for (const [key, b] of g.bubbles) {
    const o = b.who ? null : key === g.me.uid ? g : g.others.get(key), r = b.who ? b.who.root : o && o.p.root; if (b.until < now() || (b.who && !b.who.root.parent)) { b.el.remove(); g.bubbles.delete(key); continue; } if (!r || !r.visible) { b.el.style.display = 'none'; continue; }
    W.copy(b.who ? b.who.pos : r.position); W.y += b.who ? b.who.top + 0.6 : o === g ? 5.8 : o.p.tag.position.y + 1.6; const d = W.distanceTo(g.camera.position); W.project(g.camera); if (W.z > 1 || d > 90) { b.el.style.display = 'none'; continue; } b.el.style.display = ''; b.el.style.transform = `translate(${((W.x * 0.5 + 0.5) * g.w).toFixed(1)}px, ${((-W.y * 0.5 + 0.5) * g.h).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
const ringOpen = () => !!(G && G.ring && G.ring.isOpen), ringList = () => { const e = API().emotes ? API().emotes() : { all: FREE_EMOTES, ring: FREE_EMOTES.map(x => x.id) }; return e.ring.map(id => e.all.find(x => x.id === id) || null); };
function toggleRing() { const g = G; if (ringOpen()) { closeRing(); return; } if (g.dead || g.going) return; if (g.ui.isOpen) g.ui.close(); g.ring.open(ringList()); drop(); }
function closeRing() { if (ringOpen()) { G.ring.close(); grab(); } }
function emote(id) { const g = G, it = g.items && g.items.get(id); if (g.dead || g.going || (!isFreeEmote(id) && !(it && it.move))) return; const loops = it ? it.move.loop : id === 'dance'; g.emote = id; if (g.held) hold(null); g.emoteEnds = now() + (loops ? 20 : it ? it.move.len : 6) * 1000; g.net.update({ emote: id }); }
function endEmote() { const g = G; if (!g.emote) return; g.emote = null; g.net.update({ emote: null }); }
