// ============================================================
// BUNNY SHOOTER, a game of the Easter Event: shoot bunnies, get carrots, buy guns, shoot more bunnies. This file is the game
// itself: opening and closing, keys, mouse and touch, walking, shooting, the round and the menu between two rounds.
//   arms.js     what each gun can do            guns-a.js, guns-b.js  the ten models, made with gunkit.js
//   moves.js    hands, firing, reloading        sparks.js             flash, smoke and cases
//   rabbits.js  the bunnies                     field.js, scene.js    the meadow and its light
//   bits.js     fluff, carrots, explosions      sfx.js                every sound
// Carrots and guns are the server's (functions/_lib/frixion-easter.js): a round never brings more than the best gun you own allows.
// Opened by event-5-games.js: open(K), K is what the event's page gives its games (season-view.js).
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { LEVEL_NAMES, why, LOWEST, startLevel, levelPicked, begin, begun, each, tidy, makeGl, lowRatio, warm, onLost, gaveUp, leave, plain } from '../ocrng/card.js';
import { createPops, popsWanted, setPops, typingOver, shakeWanted } from '../ocrng/pops.js';
import { createTurn } from '../ocrng/turn.js';
import { wholeScreen } from '../ocrng/phone.js';
import { createWorld, SUN } from './scene.js';
import { createField, TABLE } from './field.js';
import { createRabbits } from './rabbits.js';
import { forgetMaterial } from './gunkit.js';
import * as A from './guns-a.js';
import * as B from './guns-b.js';
import { Held } from './moves.js';
import { Sparks } from './sparks.js';
import { Bits } from './bits.js';
import { createSfx } from './sfx.js';
import { ARMS, ORDER, bars, HERD, draw, HOLD, worth } from './arms.js';

const { sin, cos, tan, min, max, abs, hypot, exp, PI, random, round, ceil, floor } = Math, RAD = PI / 180, TURN = .0022, TALL = 1.62, GUNFOV = 52, V3 = (...a) => new THREE.Vector3(...a);
const BUILD = { ...A, ...B }, api = () => window.FrixionGameAPI, sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => max(a, min(b, v)), near = (a, b, r, dt) => a + (b - a) * (1 - exp(-dt * r)), soft = t => t * t * (3 - 2 * t), num = n => Number(n || 0).toLocaleString('en-US');
let G = null;
const $q = (s, el) => (el || G.root).querySelector(s), on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };
const epilepsy = () => document.documentElement.hasAttribute('data-epilepsy'), still = () => epilepsy() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = () => api().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0), over = () => document.body.classList.contains('ov-open');   // (Frixion's overlay has the keys and the mouse)
const QUIET = { play() {}, motor() {}, far() {}, ready() {}, set() {}, resume() {}, dispose() {} };

const CARROT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#58a744" d="M15 9.200c-.5-2.200.1-4.500 1.900-6 .6 1.100.8 2.300.5 3.500 1.100-1 2.600-1.400 4.100-1.200-.6 2-2.200 3.400-4.200 3.800 1.100 0 2.100.4 2.900 1.200-1.600 1-3.600.8-4.900-.5z"/><path fill="#f0832a" d="M3.300 21.300c1.200-4 4.300-9.500 7.300-12.300 1.600-1.500 3.700-1.500 5 -.2s1.200 3.500-.3 5.100c-2.700 2.900-8 6.200-12 7.400z"/><path fill="none" stroke="#c9601a" stroke-width="1" stroke-linecap="round" d="M9.200 12.600l1.900 1.800M7 16.200l1.500 1.400M12.700 10.300l1.500 1.400"/></svg>';
const BUNNY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.300 10.300C6.500 7 6.200 3.300 7.600 2.500c1.600-.8 3.300 2.700 3.800 6.500h1.200c.5-3.800 2.200-7.300 3.800-6.500 1.400.8 1.100 4.500-.7 7.800 1.700 1.200 2.800 3.100 2.800 5.200 0 3.800-2.900 6.200-6.500 6.200s-6.500-2.400-6.500-6.200c0-2.100 1.100-4 2.800-5.200z"/></svg>';
const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const X = I('<path d="M6 6l12 12M18 6L6 18"/>'), GEAR = I('<circle cx="12" cy="12" r="3.200"/><path d="M12 3.500v2.300M12 18.200v2.300M3.500 12h2.300M18.200 12h2.300M6 6l1.600 1.600M16.400 16.400L18 18M18 6l-1.600 1.600M7.600 16.400L6 18"/>'), PAUSE = I('<path d="M9 6v12M15 6v12"/>');

// ---------------- opening and closing ----------------
export async function open(K) {
  if (G) return; if (!api() && typeof window.setGameApi === 'function') window.setGameApi(); if (typeof window.close3dGames === 'function') window.close3dGames();
  if (!document.getElementById('bn-css')) { const l = document.createElement('link'); l.id = 'bn-css'; l.rel = 'stylesheet'; l.href = new URL('./bunny.css?v=5', import.meta.url).href; const there = new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 6000); }); document.head.appendChild(l); await there; if (G) return; }
  const g = G = { K, root: shell(), listeners: [], settings: readSettings(), still: still(), calm: epilepsy(), touch: isTouch(), sfx: QUIET, closed: false, mode: 'load', keys: {}, joy: { x: 0, y: 0 }, turn: createTurn(), cam: { yaw: 0, pitch: 0 }, guns: new Map(), pick: 'glock17', first: 'glock17', show: { a: -.5, b: .12, va: 0, held: false, k: 1 },
    p: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, air: false, step: 0 }, kick: { p: 0, r: 0, vp: 0, vr: 0, up: 0, side: 0 }, score: 0, carrots: 0, streak: 0, hold: 0, aim: 0, bloom: 0, cool: 0, press: 0, spawn: 0, fly: 1, herd: 0 };
  const gone = () => g.closed || G !== g;
  document.body.appendChild(g.root); document.body.classList.add('bunny-open'); if (g.touch) { g.root.classList.add('is-touch'); g.unwhole = wholeScreen('#14381d'); } window.closeEventGame = close;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__bunny = { state: () => G, ARMS, THREE, start, equip };   // (for test scripts on your own computer)
  try {
    await sleep(30); if (gone()) return; begin('bunny', g.settings.graphics); renderer(); try { g.sfx = createSfx(); g.sfx.set(g.settings.sound); } catch (e) {}   // (without sound the game still runs)
    const level = g.settings.graphics; g.world = createWorld(g.gl, level); await sleep(0); if (gone()) return; g.field = createField(g.world.scene, { level, still: g.still }); await sleep(0); if (gone()) return;
    g.rabbits = createRabbits(g.world.scene, { cap: 48, level, still: g.still, field: g.field, on: (what, b) => { if (what === 'dig' && g.mode === 'round') g.sfx.play('dig', { ...from(b), volume: .3 * far(b) }); } }); await sleep(0); if (gone()) return;
    g.bits = new Bits(g.world.scene, { level, calm: g.calm, field: g.field, onCarrot: () => { bump('.bn-carrots'); if (performance.now() - (g.ping || 0) > 55) { g.ping = performance.now(); g.sfx.play('carrot', { volume: .4, pitch: .94 + random() * .14 }); } } });
    front(); arms(); g.first = g.pick = best(); await gun(g.pick); if (gone()) return; input(); menu(); g.fit(); graze(); look(0, 0); g.world.camera.updateMatrixWorld(); g.world.follow(g.world.camera);
    const bad = await warm(g.gl, g.world.scene, g.world.camera, { over: gone }) || !gone() && await warm(g.gl, g.near.scene, g.near.camera, { over: gone }); if (gone() || gaveUp(g.gl)) return; if (bad && level !== 'lowest') { g.lower('lowest'); return; }
    begun(); g.pops = createPops(g.root, POPS); g.mode = 'menu'; g.at = performance.now(); g.raf = requestAnimationFrame(loop); $q('.bn-menu').classList.remove('hidden'); seen(); $q('.bn-load').classList.add('gone'); setTimeout(() => { if (!gone()) $q('.bn-load').remove(); }, 500);
    g.sfx.ready(['pick', 'click', 'carrot', 'poof', ...mine()]); g.sfx.far(.5); others();
  } catch (e) { if (gone() || gaveUp(g.gl)) return; console.error(e); api().toast(e && e.said ? e.message : `Bunny Shooter could not load. Try again in a moment.${why(e)}`, 'error'); close(); }
}
export function close() {   // (each step on its own, Frixion back first: card.js)
  const g = G; if (!g || g.closed) return; g.closed = true; cancelAnimationFrame(g.raf);
  each([begun, () => { if (g.pops) g.pops.stop(); }, () => { if (g.sizes) g.sizes.disconnect(); }, ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)), () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFull) document.exitFullscreen().catch(() => {}); }, () => g.sfx.dispose(), leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]);
  document.body.classList.remove('bunny-open'); if (window.closeEventGame === close) window.closeEventGame = null; G = null;
  tidy([() => { if (g.gl) { forgetMaterial(); g.gl.dispose(); g.gl.forceContextLoss(); } }, ...['bits', 'rabbits', 'field'].map(k => () => { if (g[k]) g[k].dispose(); }), () => { if (g.near) { g.near.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); g.near.sun.shadow.dispose(); } }, () => { if (g.world) g.world.dispose(); }]);
}
function readSettings() { let s = {}, off = false; try { s = JSON.parse(localStorage.getItem('bunny.settings')) || {}; off = localStorage.getItem('frixion_easter_sound') === '0'; } catch (e) {} s = { sound: .7, camera: 1, shake: true, picked: false, ...s }; if (off) s.sound = 0; return { ...s, graphics: startLevel('bunny', s.graphics, s.picked, api().isMobile()) }; }
function setting(k, v) {
  const g = G; g.settings[k] = v; if (k === 'graphics') { g.settings.picked = true; levelPicked('bunny'); } try { localStorage.setItem('bunny.settings', JSON.stringify({ ...g.settings, graphics: g.settings.picked ? g.settings.graphics : undefined })); if (k === 'sound') localStorage.setItem('frixion_easter_sound', v ? '1' : '0'); } catch (e) {}
  if (k === 'sound') g.sfx.set(v); if (k === 'graphics') { const K = g.K; close(); open(K); }
}
function shell() {
  const r = document.createElement('div'); r.id = 'bunny'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-label', 'Bunny Shooter'); r.innerHTML = `<canvas class="bn-gl"></canvas><div class="bn-scope"></div>
  <div class="bn-hud hidden"><div class="bn-carrots">${CARROT}<b>0</b></div><div class="bn-mid"><b class="bn-clock">60</b><div class="bn-goal">${BUNNY}<b>0</b><span></span><i><em></em></i></div></div>
  <div class="bn-streak"><b></b><span></span><i><em></em></i></div><div class="bn-cross"><i></i><i></i><i></i><i></i><u></u></div><div class="bn-hit"></div><div class="bn-pops"></div><div class="bn-say"></div>
  <div class="bn-ammo"><em></em><div><b></b><span></span></div></div><div class="bn-slots"></div></div>
  <div class="bn-pad hidden"><div class="bn-stick"><i></i></div><button type="button" class="bn-b is-fire" aria-label="Shoot">${I('<circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>')}</button><button type="button" class="bn-b is-aim">Aim</button><button type="button" class="bn-b is-load">Reload</button><button type="button" class="bn-b is-jump">Jump</button><button type="button" class="bn-b is-stop" aria-label="Pause menu">${PAUSE}</button></div>
  <div class="bn-menu hidden"></div><div class="bn-box hidden"></div>
  <div class="bn-load"><div class="bn-hop">${BUNNY}</div><b>Bunny Shooter</b></div>
  <div class="bn-turn hidden"><b>Turn your phone sideways</b><button type="button">Leave</button></div>`; return r;
}

// ---------------- the picture ----------------
const SHARP = { lowest: [0, LOWEST], low: [1.25, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] }, shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
const maxRatio = () => { const [each, all] = SHARP[G.settings.graphics] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return min(window.devicePixelRatio || 1, max(each * (window.uiZoom || 1), min(w, h) < 600 ? Math.sqrt(all / (w * h)) : 0)); };
function renderer() {
  const g = G, q = g.settings.graphics, gl = g.gl = makeGl($q('.bn-gl'), q, g.touch), K = g.K; gl.autoClear = false;
  g.lower = onLost(gl, 'bunny', () => g.settings.graphics, { closed: () => g.closed, again: v => { close(); open(K); if (v !== q) api().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { api().toast(t, 'error'); close(); } });
  g.fit = () => {
    const [w, h] = shownAs(); if (w === g.w && h === g.h && g.zoomed === window.uiZoom) return false; g.w = w; g.h = h; g.zoomed = window.uiZoom; g.sharp = maxRatio(); gl.setPixelRatio(g.sharp); gl.setSize(w, h, false); for (const c of [g.world, g.near]) if (c) { c.camera.aspect = w / h; c.camera.updateProjectionMatrix(); }
    g.sideways = g.touch && h > w; $q('.bn-turn').classList.toggle('hidden', !g.sideways); if (g.sideways && g.mode === 'round') { g.fire = g.aiming = false; } return true;
  };
  on(window, 'resize', () => g.fit()); if (screen.orientation) on(screen.orientation, 'change', () => g.fit()); g.sizes = new ResizeObserver(() => { if (G === g && g.fit() && g.raf) { if (g.mode === 'menu' && g.shown) { g.near.turn.remove(g.shown.model); toMenu(g.shown.id); } paint(); } }); g.sizes.observe(g.root); on($q('.bn-turn'), 'click', e => { if (e.target.closest('button')) close(); else { g.asked = false; full(); } });
}
// What is right in front of your eyes (hands, gun, smoke, cases) is a picture of its own, drawn over the meadow: with light and shadows for things a hand wide
function front() {
  const g = G, low = plain(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(GUNFOV, 1, .02, 60), sun = new THREE.DirectionalLight('#fff1da', low ? 2.6 : 2.9), sky = new THREE.HemisphereLight('#dfeaff', '#93a464', low ? 1.7 : .35), fill = new THREE.DirectionalLight('#fff6e6', .55);
  scene.environment = g.world.env; camera.rotation.order = 'YXZ'; sun.castShadow = true; sun.shadow.mapSize.setScalar(g.settings.graphics === 'high' ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -.95, right: .95, top: .95, bottom: -.95, near: .1, far: 6 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .003; fill.position.set(.3, .5, 1); camera.add(fill, fill.target); fill.target.position.set(0, 0, -1); scene.add(camera, sun, sun.target, sky);
  // in the menu: the gun over the table, and its shadow on it
  const stand = new THREE.Group(), turn = new THREE.Group(), top = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .66).rotateX(-PI / 2), new THREE.ShadowMaterial({ opacity: .34 })); stand.position.set(TABLE.x, g.field.top, TABLE.z); stand.rotation.y = TABLE.turn; top.position.y = .004; top.receiveShadow = true; top.visible = !low; stand.add(top, turn); scene.add(stand); g.near = { scene, camera, sun, stand, turn, top };
}
function paint() {
  const g = G, gl = g.gl, w = g.world, n = g.near; gl.toneMappingExposure = plain() ? .95 : .9; gl.clear(); gl.render(w.scene, w.camera); if (g.hidden) return;
  n.sun.target.position.copy(g.mode === 'round' || g.mode === 'end' ? n.camera.position : TMP.copy(n.stand.position).setY(n.stand.position.y + .2)); if (g.mode === 'round' || g.mode === 'end') n.sun.target.position.addScaledVector(DIR.set(0, 0, -1).applyQuaternion(n.camera.quaternion), .45); n.sun.position.copy(n.sun.target.position).addScaledVector(SUN, 3); n.sun.target.updateMatrixWorld();
  gl.toneMappingExposure = plain() ? .9 : .84; gl.clearDepth(); gl.render(n.scene, n.camera);
}
const TMP = V3(), DIR = V3(), O = V3(), Q = new THREE.Quaternion(), P1 = V3(), P2 = V3();
// A slow computer draws fewer pixels, down to two thirds, and goes back up when there is room.
function adapt(raw) {
  const g = G, a = g.adapt || (g.adapt = { t: 0, n: 0, low: 0, rest: 0 }); if (document.hidden || raw > .5 || g.mode === 'load') { a.t = a.n = 0; return; } a.t += raw; a.n++; if (a.t < 2) return; const fps = a.n / a.t, pr = g.gl.getPixelRatio(), n = Date.now(); a.t = a.n = 0;
  const set = v => { g.gl.setPixelRatio(v); g.gl.setSize(g.w, g.h, false); }; if (fps < 45) { if (++a.low >= 2 && pr > g.sharp * .66) { a.low = 0; a.rest = n + 90000; set(max(g.sharp * .65, pr * .82)); } } else { a.low = 0; if (fps > 57 && pr < g.sharp - .01 && n > a.rest) { a.rest = n + 60000; set(min(g.sharp, pr * 1.12)); } }
}

// ---------------- your guns ----------------
const box = () => (G.K.F.state() || {}).box || {}, arms = () => (G.arms = box().arms || G.arms || { carrots: 0, guns: [] }), info = () => (box().rounds || []).find(r => r.id === 'shoot') || { tiers: [[30, 1]], got: 0, max: 1, ms: 60000 };
const mine = () => { const own = new Set(arms().guns.filter(x => x.owned).map(x => x.id)); own.add('glock17'); return ORDER.filter(id => own.has(id)); }, best = () => mine().pop(), rank = () => ORDER.indexOf(best());
const colors = () => { const c = (((api().me() || {}).profile || {}).avatar || {}).colors || {}, hex = v => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null); return { skin: hex(c.armR) || '#d9a47e', sleeve: hex(c.torso) || '#8c2028' }; };   // (your avatar's hands and shirt)
// The model of a gun with its hands, made once: h.held to shoot with, h.model to look at in the menu
async function gun(id) {
  const g = G, had = g.guns.get(id); if (had) return had; const h = { id, model: BUILD[id]() }; g.guns.set(id, h); const b = new THREE.Box3().setFromObject(h.model), s = b.getSize(V3()); h.mid = b.getCenter(V3()); h.long = s.x / 1000; h.high = s.y / 1000;
  const held = h.held = new Held(id, h.model, colors()); held.still = g.still; held.root.scale.setScalar(.001); held.root.visible = false; g.near.camera.add(held.root); held.on = (what, q) => heard(what, h, q); h.fx = new Sparks(g.near.scene, held, { size: .001, calm: g.calm, plain: plain() }); held.update(0, {}); h.ammo = ARMS[id].mag; return h;
}
// (the others are made one after the other while you look at the menu)
async function others() { const g = G; for (const id of [...mine().reverse(), ...ORDER]) { if (g.guns.has(id)) continue; await sleep(160); while (G === g && !g.closed && g.mode !== 'menu') await sleep(400); if (G !== g || g.closed) return; await gun(id); } }
// how long a gun may be in the menu, so that it fits between the two sides
const room = () => { const f = $q('.bn-foot'); return f && f.clientWidth ? f.clientWidth / G.w * 1.17 * (G.w / G.h) * .77 : 1; };
function toMenu(id) { const g = G, h = g.guns.get(id), n = g.near; if (!h) return; for (const o of g.guns.values()) o.held.root.visible = false; for (const c of [...n.turn.children]) if (c !== h.model) { const o = [...g.guns.values()].find(q => q.model === c); toHand(o); } if (h.model.parent !== n.turn) { const s = .001 * min(clamp((.42 + (h.long - .2) * .44) / h.long, .6, 2.1), room() / h.long); n.turn.add(h.model); h.model.scale.setScalar(s); h.model.position.copy(h.mid).multiplyScalar(-s); g.show.k = 0; h.size = s; } g.shown = h; }
function toHand(h) { if (!h || h.model.parent === h.held.mount) return; h.held.mount.add(h.model); h.model.scale.setScalar(1); h.model.position.copy(h.held.pivot).negate(); }

// ---------------- the menu ----------------
const pic = id => `<i class="bn-pic" style="background-position:0 ${ORDER.indexOf(id) / (ORDER.length - 1) * 100}%"></i>`;
function menu() {
  const g = G, a = arms(); $q('.bn-menu').innerHTML = `<div class="bn-top"><h2>Bunny Shooter</h2><div class="bn-have">${CARROT}<b>${num(a.carrots)}</b></div><button type="button" class="bn-x" data-bn="settings" aria-label="Settings">${GEAR}</button><button type="button" class="bn-x" data-bn="close" aria-label="Close">${X}</button></div>
  <div class="bn-list" role="listbox" aria-label="Guns"></div><div class="bn-card"></div><div class="bn-foot"><div class="bn-got hidden"></div><p></p><button type="button" class="bn-play" data-bn="play">Play</button></div>`; list(); card();
}
function list() {
  const g = G, el = $q('.bn-list'), at = el.scrollTop, own = new Set(mine()); el.innerHTML = ORDER.map(id => { const q = arms().guns.find(x => x.id === id) || { price: 0 }; return `<button type="button" role="option" data-gun="${id}" aria-selected="${g.pick === id}" class="${own.has(id) ? 'is-own' : ''}">${pic(id)}<span><b>${ARMS[id].name}</b>${own.has(id) ? `<em>${g.first === id ? 'Equipped' : 'Owned'}</em>` : `<em class="bn-price">${CARROT}${num(q.price)}</em>`}</span></button>`; }).join(''); el.scrollTop = at;
}
const seen = () => { const b = $q(`[data-gun="${G.pick}"]`); if (b) b.scrollIntoView({ block: 'nearest' }); };
function card() {
  const g = G, id = g.pick, a = ARMS[id], q = arms().guns.find(x => x.id === id) || { price: 0 }, own = mine().includes(id), miss = q.price - arms().carrots, i = info(), goal = i.tiers[0][0], el = $q('.bn-card');
  el.innerHTML = `<h3>${a.name}</h3><p>${a.kind}</p><dl>${bars(id).map(([n, v, t]) => `<dt>${n}</dt><dd><i><em style="width:${round(clamp(v, .03, 1) * 100)}%"></em></i><span>${t}</span></dd>`).join('')}</dl>${a.pay ? `<p class="bn-tip">${a.pay}x carrots per bunny</p>` : ''}${own ? `<button type="button" class="bn-do" data-bn="equip" ${g.first === id ? 'disabled' : ''}>${g.first === id ? 'Equipped' : 'Equip'}</button>` : `<button type="button" class="bn-do is-buy" data-bn="buy" ${miss > 0 ? 'disabled' : ''}>${CARROT}${miss > 0 ? `${num(miss)} more needed` : `Buy for ${num(q.price)}`}</button>`}`;
  $q('.bn-foot p').textContent = i.got >= i.max ? 'You have today\'s painted egg from this game.' : `Hit ${goal} bunnies in one round for a painted egg.`; $q('.bn-have b').textContent = num(arms().carrots);
}
async function choose(id) { const g = G; if (g.pick === id && g.shown && g.shown.id === id) return; g.pick = id; g.root.querySelectorAll('[data-gun]').forEach(b => b.setAttribute('aria-selected', b.dataset.gun === id)); card(); g.sfx.play('pick', { volume: .6 }); await gun(id); if (G === g && g.pick === id && g.mode === 'menu') { toMenu(id); g.show.va = g.still ? 0 : 1.6; } }
function equip(id) { const g = G; if (!mine().includes(id)) return; g.first = id; g.sfx.play('magin', { volume: .7 }); list(); card(); }
async function buy(id) { const g = G; if (g.busy) return; g.busy = true; try { await g.K.F.call('gun', { id }); if (G !== g) return; arms(); g.first = id; g.sfx.play('buy'); list(); card(); bump('.bn-have'); g.show.va = g.still ? 0 : 9; } catch (e) { if (G === g) { g.sfx.play('no'); api().toast(e.message, 'error'); } } finally { g.busy = false; } }
const LEVELS = ['lowest', 'low', 'medium', 'high'];
// how things come and go (../ocrng/pops.js)
const POPS = [{ s: '.bn-menu', move: 'fade' }, { s: '.bn-box', on: '.bn-sheet', move: 'window' }, { s: '.bn-got', move: 'up' }, { s: '.bn-hud', move: 'fade' }, { s: '.bn-carrots', move: 'left' }, { s: '.bn-top', move: 'top' }, { s: '.bn-list', move: 'left' }, { s: '.bn-foot', move: 'bottom' }];
// settings, and in a round also the way out of it
function panel(kind) {
  const g = G, s = g.settings, el = $q('.bn-box'), round = kind === 'pause'; g.box = kind; el.classList.remove('hidden');
  el.innerHTML = `<div class="bn-sheet" role="dialog" aria-label="${round ? 'Pause menu' : 'Settings'}"><div class="bn-sheet-top"><h3>${round ? 'The round goes on' : 'Settings'}</h3>${round ? '' : `<button type="button" class="bn-x" data-bn="box-close" aria-label="Close">${X}</button>`}</div>${round ? '<div class="bn-two"><button type="button" class="bn-play" data-bn="on">Keep playing</button><button type="button" class="bn-do" data-bn="quit">End round</button></div>' : ''}
  <label class="bn-set"><span>Sound</span><input type="range" min="0" max="100" value="${floor(s.sound * 100)}" data-set="sound"></label><label class="bn-set"><span>Camera speed</span><input type="range" min="30" max="200" value="${floor(s.camera * 100)}" data-set="camera"></label>
  ${shakeWanted() ? `<div class="bn-set"><span>Screen shake</span><button type="button" class="bn-switch" role="switch" aria-checked="${s.shake}" aria-label="Screen shake" data-bn="shake"><i></i></button></div>` : ''}<div class="bn-set"><span>Menu animations</span><button type="button" class="bn-switch" role="switch" aria-checked="${popsWanted()}" aria-label="Menu animations" data-bn="pops"><i></i></button></div>${round ? '' : `<div class="bn-set is-wide"><span>Graphics</span><div class="bn-seg">${LEVELS.map(l => `<button type="button" data-level="${l}" aria-pressed="${s.graphics === l}">${LEVEL_NAMES[l]}</button>`).join('')}</div></div>`}</div>`;
}
function unpanel() { const g = G; g.box = null; $q('.bn-box').classList.add('hidden'); if (g.mode === 'round') grab(); }
function clicks(e) {
  const g = G, t = e.target.closest('[data-bn], [data-gun], [data-level]'); if (!t || !g.root.contains(t) || t.disabled) return; g.sfx.resume(); if (t.dataset.gun) { choose(t.dataset.gun); return; } if (t.dataset.level) { if (t.dataset.level !== g.settings.graphics) setting('graphics', t.dataset.level); return; }
  const b = t.dataset.bn; if (b === 'play') start(); if (b === 'close') close(); if (b === 'equip') equip(g.pick); if (b === 'buy') buy(g.pick); if (b === 'settings') { g.sfx.play('click'); panel('settings'); } if (b === 'box-close' || b === 'on') unpanel(); if (b === 'quit') { unpanel(); finish(true); } if (b === 'pops') { setPops(!popsWanted()); t.setAttribute('aria-checked', popsWanted()); g.sfx.play('click'); } if (b === 'shake') { setting('shake', !g.settings.shake); t.setAttribute('aria-checked', g.settings.shake); g.sfx.play('click'); }
}

// ---------------- a round ----------------
async function start() {
  const g = G; if (g.busy || g.mode !== 'menu') return; g.busy = true; const btn = $q('.bn-play'); btn.disabled = true; g.wants = true; full(); grab(); g.sfx.resume(); g.sfx.play('click');
  try { const got = g.K.F.call('round_start', { game: 'shoot' }); got.catch(() => {}); for (const id of mine()) await gun(id); const j = await got; if (G !== g) return; g.id = j.round; g.ms = j.ms; } catch (e) { if (G === g) { g.wants = false; drop(); btn.disabled = false; api().toast(e.message, 'error'); } return; } finally { g.busy = false; }
  btn.disabled = false; g.mode = 'round'; Object.assign(g, { score: 0, carrots: 0, streak: 0, most: 0, hold: 0, aim: 0, bloom: 0, cool: .2, press: 0, fire: false, aiming: false, fly: 0, begun: false, ended: false, egg: false, spawn: 0, lastSec: 0, top: max(0, ...arms().guns.filter(x => x.owned && x.top).map(x => x.top)) || Infinity }); g.p = { x: -.6, y: 0, z: 2.2, vx: 0, vy: 0, vz: 0, air: false, step: 0 }; g.p.y = g.field.height(g.p.x, g.p.z); g.cam.yaw = .35; g.cam.pitch = .03; g.turn.stop(); g.kick = { p: 0, r: 0, vp: 0, vr: 0, up: 0, side: 0 };
  for (const h of g.guns.values()) { h.ammo = ARMS[h.id].mag; h.held.empty = false; h.held.act = null; h.loading = false; } toHand(g.shown); g.shown = null; g.near.stand.visible = false; g.from = { p: g.world.camera.position.clone(), q: g.world.camera.quaternion.clone(), f: g.world.camera.fov }; g.start = performance.now() + (g.still ? 500 : 1500); g.endAt = g.start + g.ms;
  $q('.bn-menu').classList.add('hidden'); $q('.bn-hud').classList.remove('hidden'); if (g.touch) $q('.bn-pad').classList.remove('hidden'); slots(); wield(g.first, true); scatter(); show(); g.sfx.ready([...mine(), 'case', 'chip', 'dirt', 'crack', 'gold', 'streak', ...(mine().includes('rpg7') ? ['boom'] : [])]);
}
// Bunnies that sit there already, most of them in front of you
function scatter() { const g = G, R = g.rabbits; R.clear(); for (let i = 0, n = 0; i < 400 && n < HERD[rank()] * .7; i++) { const a = -g.cam.yaw - PI / 2 + (random() - .5) * (n % 3 ? 2 : 6), d = 5.5 + random() * 13, x = g.p.x + cos(a) * d, z = g.p.z + sin(a) * d; if (!g.field.inside(x, z) || !g.field.free(x, z, .5)) continue; R.add(draw(rank(), 0), x, z, {}); n++; } }
// In the menu a few graze behind the table
function graze() { const g = G, R = g.rabbits; R.clear(); for (let i = 0, n = 0; i < 200 && n < 11; i++) { const a = PI + .7 + (random() - .5) * 1.5, d = 2.6 + random() * 9, x = TABLE.x + cos(a) * d, z = TABLE.z - sin(a) * d * -1; if (!g.field.inside(x, z) || !g.field.free(x, z, .5)) continue; R.add(['brown', 'white', 'brown', 'grey', 'white', 'chocolate', 'brown', 'golden'][n % 8], x, z, { life: 1e9 }); n++; } }
async function finish(quit) {
  const g = G; if (g.mode !== 'round') return; g.mode = 'end'; g.fire = g.aiming = false; g.wants = false; g.sfx.motor(0); g.sfx.play('over'); say('Time'); if (g.box) unpanel(); const id = g.id, score = g.score, carrots = min(g.carrots, g.top); let j = null, err = '';
  const saved = quit === true ? Promise.resolve() : (async () => { for (let i = 0; i < 4; i++) { try { j = await g.K.F.call('round_end', { round: id, score, carrots }); return; } catch (e) { err = e.message; if (e.status && e.status < 500 && e.status !== 429) return; await sleep(1500 * (i + 1)); } } })();
  if (quit === true) say('Round ended'); await Promise.all([saved, sleep(quit === true ? 500 : 1300)]); if (G !== g) return; drop(); $q('.bn-hud').classList.add('hidden'); $q('.bn-pad').classList.add('hidden'); $q('.bn-scope').classList.remove('on'); g.hidden = false; for (const h of g.guns.values()) h.held.root.visible = false;
  g.mode = 'menu'; g.fly = 0; g.from = { p: g.world.camera.position.clone(), q: g.world.camera.quaternion.clone(), f: g.world.camera.fov }; g.near.stand.visible = true; arms(); g.pick = g.first; $q('.bn-menu').classList.remove('hidden'); toMenu(g.pick); list(); card(); graze(); seen(); const el = $q('.bn-got'); if (quit === true) { el.classList.add('hidden'); return; }
  const n = g.K.plural(score, 'bunny', 'bunnies'), i = info(), egg = j && j.gave; el.classList.remove('hidden'); if (egg) g.sfx.play('win'); el.innerHTML = j ? `<b>${n}</b><span>${CARROT}${num(j.carrots ?? carrots)}</span>${j.late ? '<p>That round took too long, so it doesn\'t count.</p>' : egg ? '<p>You got a painted egg.</p>' : i.got < i.max && score < i.tiers[0][0] ? `<p>${i.tiers[0][0] - score} more for a painted egg.</p>` : ''}` : `<b>${n}</b><p></p>`; if (!j) el.lastChild.textContent = `The round wasn't saved. ${err}`; bump('.bn-have');
}

// ---------------- what's on the screen in a round ----------------
const bump = s => { const el = $q(s); if (el && el.animate && !G.still) el.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 180 }); };
const put = (s, v) => { const el = $q(s); if (el && el.textContent !== String(v)) el.textContent = v; };
function show() {
  const g = G, i = info(), goal = i.tiers[0][0], h = g.guns.get(g.gun), x = worth(g.streak); put('.bn-carrots b', num(min(g.carrots, g.top))); put('.bn-goal b', g.score); put('.bn-goal span', i.got >= i.max ? '' : `/ ${goal}`); $q('.bn-goal').classList.toggle('is-done', i.got >= i.max || g.score >= goal); $q('.bn-goal em').style.width = min(100, g.score / goal * 100) + '%';
  if (h) { put('.bn-ammo b', h.ammo); put('.bn-ammo span', ARMS[h.id].mag); put('.bn-ammo em', ARMS[h.id].name); $q('.bn-ammo').classList.toggle('is-low', h.ammo <= ARMS[h.id].mag * .25); } const st = $q('.bn-streak'); st.classList.toggle('on', x > 1); if (x > 1) { put('.bn-streak b', `${x}x`); put('.bn-streak span', `${g.streak} in a row`); }
}
function slots() { const g = G, l = mine(); $q('.bn-slots').innerHTML = l.length < 2 ? '' : l.map((id, i) => `<button type="button" data-slot="${id}" aria-label="${ARMS[id].name}">${pic(id)}<kbd>${(i + 1) % 10}</kbd></button>`).join(''); }
function say(t) { const el = $q('.bn-say'); el.textContent = t; el.getAnimations && el.getAnimations().forEach(a => a.cancel()); if (el.animate) el.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: .12 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: .8 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 1500, fill: 'forwards' }); }
function pop(n, gold) { const el = $q('.bn-pops'); if (el.childElementCount > 7) el.firstChild.remove(); const s = document.createElement('b'); s.textContent = '+' + n; if (gold) s.className = 'is-gold'; s.style.left = (random() * 44 - 22) + 'px'; el.appendChild(s); const a = s.animate([{ opacity: 1, transform: 'translate(-50%, 0) scale(.7)' }, { opacity: 1, transform: 'translate(-50%, -14px) scale(1)', offset: .18 }, { opacity: 0, transform: 'translate(-50%, -46px) scale(1)' }], { duration: 760, easing: 'ease-out' }); a.onfinish = () => s.remove(); }
function mark(dead) { const el = $q('.bn-hit'); el.classList.toggle('is-dead', dead); if (el.animate) el.animate([{ opacity: 1, transform: `scale(${dead ? 1.35 : 1})` }, { opacity: 0, transform: 'scale(.9)' }], { duration: dead ? 300 : 170 }); }

// ---------------- shooting ----------------
const from = b => { const g = G, dx = b.x - g.p.x, dz = b.z - g.p.z, d = hypot(dx, dz) || 1; return { pan: clamp((dx * cos(g.cam.yaw) - dz * sin(g.cam.yaw)) / d * .7, -1, 1) }; }, far = b => 1 / (1 + hypot(b.x - G.p.x, b.z - G.p.z) * .09);
function wield(id, first) {
  const g = G; if (g.gun === id && !first) return; const old = g.guns.get(g.gun); if (old) { old.loading = false; old.held.act = null; old.held.root.visible = false; } g.last = g.gun; g.gun = id; const h = g.guns.get(id); toHand(h); h.held.root.visible = true; h.held.draw(!!first); g.cool = first ? .3 : .1; g.aiming = false; g.press = 0; g.bloom = 0; g.sfx.motor(0); if (!first) g.sfx.play('pick', { volume: .5 });
  g.root.querySelectorAll('[data-slot]').forEach(b => { const me = b.dataset.slot === id; b.classList.toggle('is-on', me); if (me) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); $q('.bn-scope').innerHTML = SCOPE[ARMS[id].scope] || ''; $q('.bn-b.is-aim').classList.toggle('hidden', id === 'minigun'); show();
}
const step = d => { const l = mine(), i = l.indexOf(G.gun); wield(l[(i + d + l.length) % l.length]); };
function load() { const g = G, h = g.guns.get(g.gun), a = ARMS[g.gun]; if (!h || h.loading || h.ammo >= a.mag || h.held.busy) return; h.loading = true; h.held.reload(h.ammo === 0, a.mag - h.ammo, a.rate); }
// what a gun's own movements say
function heard(what, h) {
  const g = G, a = ARMS[h.id]; if (what === 'case') { if (random() < (a.auto ? .3 : 1)) setTimeout(() => { if (G === g) g.sfx.play('case', { volume: .5, pan: .3 }); }, 380); return; }
  if (what === 'shell') h.ammo = min(a.mag, h.ammo + 1); if (what === 'magin' && h.loading && h.id !== 'r870') h.ammo = a.mag; if (what === 'done') h.loading = false; const s = { cover2: 'cover', pump2: '', shot: '', done: '', spin: '', rocket: '' }[what] ?? what; if (s) g.sfx.play(s, { volume: .75, pan: .15 }); show();
}
function trigger(dt) {
  const g = G, h = g.guns.get(g.gun), a = ARMS[g.gun], held = h.held; g.cool -= dt; g.press = max(0, g.press - dt); g.bloom = max(0, g.bloom - dt * 5); const want = a.auto ? g.fire : g.press > 0 || g.touch && g.fire; if (g.cool < -.05) g.cool = 0; g.sfx.motor(g.gun === 'minigun' ? held.spun || 0 : 0);
  if (h.ammo === 0 && !held.busy && held.fired > .28) { load(); return; } if (!want) return; if (h.loading && h.id === 'r870' && h.ammo > 0) { held.enough(); g.press = .2; return; } if (held.busy || h.ammo <= 0 || (g.gun === 'minigun' && (held.spun || 0) < .7)) return;
  let n = 0; while (g.cool <= 0 && h.ammo > 0 && n < 5) { h.ammo--; n++; g.cool += a.gap; shot(h, a, n === 1); } if (n) { g.press = 0; show(); }
}
function shot(h, a, loud) {
  const g = G, cam = g.world.camera, aim = h.held.s.aim > .75 && !h.held.g.noAim, k = g.still || !g.settings.shake || !shakeWanted() ? .35 : 1; if (loud) { h.held.shoot(h.ammo === 0); g.sfx.play(h.id); } g.kick.up += a.up * RAD * (aim ? .7 : 1) * k * (.85 + random() * .3); g.kick.side += (random() - .5) * a.up * RAD * .7 * k; g.shots = (g.shots || 0) + 1;
  const wide = spread(a, aim); cam.updateMatrixWorld(); O.copy(cam.position); g.bloom = min(1, g.bloom + (a.auto ? .16 : .5)); const muzzle = muzzleAt(h);
  if (a.blast) { DIR.set(0, 0, -1).applyQuaternion(cam.quaternion); const hit = g.rabbits.ray(O, DIR, 120, .05), w = g.field.ray(O, DIR, 120), t = hit && hit.t < w.t ? hit.t : w.t; g.bits.rocket(h.held.parts.rocket, muzzle, P2.copy(O).addScaledVector(DIR, t).clone(), p => boom(p, a)); g.rabbits.scare(g.p.x, g.p.z, 7); return; }
  for (let i = 0; i < (a.shots || 1); i++) { const r = Math.sqrt(random()) * wide, f = random() * PI * 2; DIR.set(cos(f) * tan(r), sin(f) * tan(r), -1).normalize().applyQuaternion(cam.quaternion); bullet(a, DIR, muzzle, i); }
}
const spread = (a, aim) => a.wide * (aim ? a.eyes : 1) * (1 + (a.shots ? 0 : G.bloom * .8) + min(1, hypot(G.p.vx, G.p.vz) / 8) * .5 + (G.p.air ? .7 : 0));
// Where the muzzle is in the meadow's picture (hands and gun have a picture of their own, with another angle)
function muzzleAt(h) { const g = G, n = g.near.camera, c = g.world.camera, k = tan(c.fov * RAD / 2) / tan(n.fov * RAD / 2), p = V3(); h.held.muzzle.getWorldPosition(p); n.worldToLocal(p); p.x *= k; p.y *= k; return p.applyMatrix4(c.matrixWorld); }
function bullet(a, d, muzzle, i) {
  const g = G, w = g.field.ray(O, d, 120), skip = new Set(), fat = (a.fat || .02) + (g.touch ? .06 : 0), wide = g.touch ? .009 : .0025; let left = a.through || 1, end = w.t, stopped = false;
  while (left-- > 0) { const r = g.rabbits.ray(O, d, w.t, fat, wide, skip); if (!r) break; skip.add(r.b); P1.copy(O).addScaledVector(d, r.t); if (!hurt(r.b, a.dmg * (r.part > 1 ? 2 : 1), d, P1)) { end = r.t; stopped = true; break; } if (left === 0) { end = r.t + .4; stopped = true; } }
  P2.copy(O).addScaledVector(d, end); if (i < 4 && (!a.auto || random() < .6)) g.bits.line(muzzle, P2); if (stopped) return; g.bits.hit(w.kind, w.x, w.y, w.z, d, a.dmg > 60 ? 1.8 : 1); if (i < 2 && w.kind !== 'air') { const at = { x: w.x, z: w.z }; g.sfx.play({ ground: 'dirt', wood: 'wood', egg: 'egg', hay: 'hay' }[w.kind], { ...from(at), volume: .55 * far(at), pitch: .9 + random() * .2 }); } if (i === 0) g.rabbits.scare(w.x, w.z, 3.2);
}
function hurt(b, n, d, at) {
  const g = G, dead = g.rabbits.hurt(b, n); g.marked = max(g.marked || 0, dead ? 2 : 1); if (dead) { kill(b, d); return true; } const c = b.K.colors[0], v = { ...from(b), volume: .5 * far(b) }; if (b.K.look) { g.bits.hit('wood', at.x, at.y, at.z, d, .8); g.sfx.play('chip', v); } else { g.bits.poof(at, c, d, .4); g.sfx.play('poof', { ...v, pitch: 1.5 }); } return false;
}
function kill(b, d) {
  const g = G, K = b.K, p = P1.set(b.x, b.y + b.up + .2 * b.size, b.z).clone(), c = K.colors[floor(random() * K.colors.length)], v = { ...from(b), volume: .4 + .6 * far(b), pitch: .9 + random() * .25 }; g.rabbits.drop(b); if (K.look) { g.bits.shatter(p, c, d, K.look === 2); g.sfx.play('crack', v); } else { g.bits.poof(p, c, d, b.size); g.sfx.play('poof', v); }
  const was = worth(g.streak); g.streak++; g.most = max(g.most, g.streak); g.hold = HOLD; const x = worth(g.streak), n = K.carrots * x * (ARMS[g.gun].pay || 1); if (x > was) g.sfx.play('streak', { volume: .5, pitch: 1 + x * .06 }); if (K.look === 2) g.sfx.play('gold', { volume: .5 }); g.score++; g.carrots += n; pop(n, K.look === 2); g.bits.carrots(p, min(8, K.carrots)); g.rabbits.scare(p.x, p.z, 4.5); const i = info(); if (!g.egg && i.got < i.max && g.score >= i.tiers[0][0]) { g.egg = true; say('Painted egg'); g.sfx.play('win', { volume: .6 }); } show();
}
function boom(p, a) {
  const g = G; g.bits.boom(p, 1); const d = hypot(p.x - g.p.x, p.z - g.p.z); g.sfx.play('boom', { ...from(p), volume: clamp(1.25 - d / 60, .35, 1) }); shake(clamp(2.4 - d * .09, .3, 2.2)); let any = false;
  for (const b of g.rabbits.list) { if (!b.on || b.up < -.3) continue; const q = hypot(b.x - p.x, b.z - p.z); if (q < a.blast) { any = true; hurt(b, a.dmg * (1 - q / a.blast) + 30, P2.set(b.x - p.x, 0, b.z - p.z).normalize().clone(), V3(b.x, b.y + .3, b.z)); } } if (any) mark(true); g.rabbits.scare(p.x, p.z, 14);
}
function shake(k) { const g = G, c = g.kick; if (g.still || !g.settings.shake || !shakeWanted()) return; c.vp -= .32 * k; c.vr += (random() - .5) * .6 * k; }
const SCOPE = {
  mil: `<svg viewBox="-100 -100 200 200"><path d="M-100 0H-46M46 0H100M0 100V46M0 -100V-46" stroke="#000" stroke-width="2.200"/><path d="M-46 0H46M0 -46V46" stroke="#000" stroke-width=".42"/>${[-4, -3, -2, -1, 1, 2, 3, 4].map(i => `<ellipse cx="${i * 9.500}" cy="0" rx=".85" ry=".6"/><ellipse cy="${i * 9.500}" cx="0" ry=".85" rx=".6"/>`).join('')}</svg>`,
  pgo: `<svg viewBox="-100 -100 200 200"><path d="M-52 0H52M0 -14V60" stroke="#000" stroke-width=".6"/>${[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map(i => `<path d="M${i * 9.500} 0v${i % 5 ? 3 : 5}" stroke="#000" stroke-width=".6"/>`).join('')}${[1, 2, 3, 4].map(i => `<path d="M-${11 - i * 1.500} ${i * 13}H${11 - i * 1.500}" stroke="#000" stroke-width=".6"/><text x="13" y="${i * 13 + 1.800}">${i + 1}</text>`).join('')}<path d="M-78 44H-44M-78 30C-66 38 -56 41 -44 42" fill="none" stroke="#000" stroke-width=".6"/>${[2, 3, 4, 5].map((n, i) => `<text x="${-78 + i * 9}" y="${27 + i * 3.600}">${n}</text>`).join('')}</svg>`,
};

// ---------------- keys, mouse and touch ----------------
function input() {
  const g = G, k = g.keys, cvs = $q('.bn-gl'), NAME = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: ' ' }, name = e => (e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.code && e.code.startsWith('Digit') ? e.code.slice(5) : NAME[e.code] || (e.key || '').toLowerCase()); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  on(window, 'keydown', e => {
    if (over() || typingOver(e, g.root) || e.ctrlKey || e.metaKey || e.altKey) return; const key = name(e), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (key === 'escape') { eat(); if (g.box) unpanel(); else if (g.mode === 'round') { drop(); panel('pause'); } else if (g.mode === 'menu') close(); return; } if (g.mode !== 'round' || g.box) { if (!['tab', 'enter', ' ', 'w', 'a', 's', 'd'].includes(key) && !(e.target.closest && e.target.closest('input'))) e.stopImmediatePropagation(); return; }
    if (/^[0-9]$/.test(key)) { const id = mine()[(+key + 9) % 10]; if (id && !e.repeat) wield(id); eat(); return; } if (!['w', 'a', 's', 'd', ' ', 'shift', 'r', 'q'].includes(key)) { e.stopImmediatePropagation(); return; } if (!e.repeat) { if (key === ' ') g.jump = true; if (key === 'r') load(); if (key === 'q' && g.last && mine().includes(g.last)) wield(g.last); } k[key] = true; eat();
  }, true);
  on(window, 'keyup', e => { k[name(e)] = false; }, true); on(window, 'blur', () => { for (const x in k) k[x] = false; g.fire = g.aiming = false; }); on(g.root, 'click', clicks); on(g.root, 'contextmenu', e => e.preventDefault()); on(g.root, 'input', e => { const s = e.target.dataset && e.target.dataset.set; if (s) setting(s, e.target.value / 100); });
  on($q('.bn-slots'), 'pointerdown', e => { const b = e.target.closest('[data-slot]'); if (b && g.mode === 'round') { e.preventDefault(); wield(b.dataset.slot); } });
  // in the menu the gun is turned by dragging; in a round the mouse is yours only while it's held in the middle
  on(cvs, 'pointerdown', e => { g.sfx.resume(); if (g.mode === 'menu') { g.show.held = true; g.show.x = e.clientX; g.show.y = e.clientY; try { cvs.setPointerCapture(e.pointerId); } catch (q) {} } });
  on(cvs, 'pointermove', e => { const s = g.show; if (!s.held) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; s.x = e.clientX; s.y = e.clientY; s.a += dx * .009; s.va = dx * .35; s.b = clamp(s.b + dy * .006, -.9, .9); }); for (const ev of ['pointerup', 'pointercancel']) on(cvs, ev, () => { g.show.held = false; });
  if (g.touch) { touch(cvs); return; } const locked = () => document.pointerLockElement === cvs;
  on(window, 'mousedown', e => { if (g.mode !== 'round' || g.box || over()) return; if (!locked()) { if (e.target === cvs) grab(); if (!g.nolock) return; } if (e.button === 0) { g.fire = true; g.press = .16; } if (e.button === 2) g.aiming = true; e.preventDefault(); }); on(window, 'mouseup', e => { if (e.button === 0) g.fire = false; if (e.button === 2) g.aiming = false; });
  on(window, 'mousemove', e => { if (g.mode !== 'round' || g.box || over() || !(locked() || g.nolock) || abs(e.movementX) > 500 || abs(e.movementY) > 500) return; g.turn.mouse(e, TURN * g.settings.camera * g.world.camera.fov / 70); }); on(cvs, 'wheel', e => { e.preventDefault(); if (g.mode !== 'round' || g.box || performance.now() - (g.rolled || 0) < 130) return; g.rolled = performance.now(); step(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  on(document, 'pointerlockchange', () => { if (locked()) { g.locked = true; if (!g.wants) drop(); return; } if (!g.locked) return; g.locked = false; g.fire = g.aiming = false; if (g.mode === 'round' && !g.box && performance.now() - (g.dropped || 0) > 400 && !over()) panel('pause'); });
}
// a stick on the left, buttons on the right; a finger anywhere else, and the one that shoots, turns you
function touch(cvs) {
  const g = G, st = $q('.bn-stick'), knob = $q('i', st), fire = $q('.bn-b.is-fire'); let sid = null, tid = null, last = null;
  const push = t => { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = hypot(x, y); g.sprint = m > 1.25; if (m > 1) { x /= m; y /= m; } g.joy = m < .12 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  on(st, 'touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; push(t); g.sfx.resume(); e.preventDefault(); }, { passive: false }); const turns = t => { tid = t.identifier; last = { x: t.clientX, y: t.clientY }; };
  on(window, 'touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) push(t); else if (t.identifier === tid && last) { const s = g.settings.camera * g.world.camera.fov / 70; if (g.mode === 'round') g.turn.add((t.clientX - last.x) * .0062 * s, (t.clientY - last.y) * .0053 * s); last = { x: t.clientX, y: t.clientY }; } }, { passive: true });
  on(cvs, 'touchstart', e => { g.sfx.resume(); full(); if (tid === null) turns(e.changedTouches[0]); }, { passive: true }); on(fire, 'touchstart', e => { e.preventDefault(); g.sfx.resume(); fire.classList.add('down'); g.fire = true; g.press = .16; if (tid === null) turns(e.changedTouches[0]); g.fid = e.changedTouches[0].identifier; }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; g.sprint = false; g.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === tid) { tid = null; last = null; } if (t.identifier === g.fid) { g.fid = null; g.fire = false; fire.classList.remove('down'); } } }; on(window, 'touchend', end); on(window, 'touchcancel', end);
  const key = (s, f) => { const b = $q(s); on(b, 'touchstart', e => { e.preventDefault(); b.classList.add('down'); if (g.mode === 'round') f(); }, { passive: false }); for (const ev of ['touchend', 'touchcancel']) on(b, ev, () => b.classList.remove('down')); }; key('.bn-b.is-aim', () => { g.aiming = !g.aiming; }); key('.bn-b.is-load', load); key('.bn-b.is-jump', () => { g.jump = true; }); key('.bn-b.is-stop', () => panel('pause'));
}
function full() { const g = G, el = document.documentElement; if (!g.touch || g.asked || !el.requestFullscreen || document.fullscreenElement) return; g.asked = true; el.requestFullscreen({ navigationUI: 'hide' }).then(() => { g.wentFull = true; return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {}); }
function grab() { const g = G, c = $q('.bn-gl'); if (g.touch || !g.wants || g.box || !c.requestPointerLock || document.pointerLockElement === c) return; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function drop() { if (document.pointerLockElement) { G.dropped = performance.now(); document.exitPointerLock(); } }

// ---------------- every picture ----------------
function loop(at) {
  const g = G; if (!g) return; g.raf = requestAnimationFrame(loop); const raw = max(0, at - g.at) / 1000, dt = min(raw, .1), t = at / 1000 % 9000; g.at = at; adapt(raw); if (document.getElementById('slapfall') || document.getElementById('ocrng') || document.getElementById('unusual')) { close(); return; }   // (one 3D game at a time)
  if (g.mode === 'round') { clock(at); walk(dt); } look(dt, t); if (g.mode === 'round' && g.begun && !g.sideways) { g.marked = 0; trigger(dt); if (g.marked) mark(g.marked > 1); herd(dt); }
  const c = g.world.camera; P2.set(g.mode === 'menu' ? 99 : g.p.x, 0, g.mode === 'menu' ? 99 : g.p.z); g.rabbits.update(dt, P2, t); g.field.update(dt, t, c.position); g.goal ||= V3(); g.goal.set(-.9, .84, .5).unproject(c).sub(c.position).normalize().multiplyScalar(2).add(c.position); g.bits.update(dt, c, g.goal); g.world.follow(c); paint();
}
function clock(at) {
  const g = G, left = g.endAt - at; if (!g.begun && at >= g.start) { g.begun = true; g.sfx.play('go'); say('Go'); } const s = clamp(ceil(left / 1000), 0, round(g.ms / 1000)); if (s !== g.lastSec) { g.lastSec = s; put('.bn-clock', s); $q('.bn-clock').classList.toggle('is-last', s <= 10); if (s <= 5 && s > 0) g.sfx.play('tick'); }
  if (left <= 0) { finish(); return; } if (g.streak) { g.hold -= g.dt || .016; $q('.bn-streak em').style.width = clamp(g.hold / HOLD, 0, 1) * 100 + '%'; if (g.hold <= 0) { g.streak = 0; show(); } }
}
function herd(dt) { const g = G, n = HERD[rank()]; g.spawn -= dt; if (g.rabbits.count >= n || g.spawn > 0) return; g.spawn = .06 + random() * .12; const l = g.field.holes.map(h => { const d = hypot(h.x - g.p.x, h.z - g.p.z); return { h, k: random() * (d < 4 ? .05 : d > 22 ? .3 : 1) * ((h.x - g.p.x) * -sin(g.cam.yaw) + (h.z - g.p.z) * -cos(g.cam.yaw) > 0 ? 1.7 : 1) * (g.field.usedAt && g.field.usedAt === h ? .2 : 1) }; }).sort((a, b) => b.k - a.k), h = l[0].h; g.field.usedAt = h; g.rabbits.add(draw(rank()), h.x, h.z, { hole: h }); }
function walk(dt) {
  const g = G, p = g.p, k = g.keys, blocked = g.box || !g.begun || g.sideways; g.dt = dt; let x = blocked ? 0 : (k.d ? 1 : 0) - (k.a ? 1 : 0) + g.joy.x, z = blocked ? 0 : (k.s ? 1 : 0) - (k.w ? 1 : 0) + g.joy.y; const m = hypot(x, z); if (m > 1) { x /= m; z /= m; } g.running = (k.shift || g.sprint) && m > .1 && z < .2 && !g.aiming; const v = g.running ? 8.2 : g.aiming ? 3.4 : 5.4, y = g.cam.yaw, tx = (x * cos(y) + z * sin(y)) * v, tz = (-x * sin(y) + z * cos(y)) * v, q = p.air ? 2.5 : 13;
  p.vx = near(p.vx, tx, q, dt); p.vz = near(p.vz, tz, q, dt); p.x += p.vx * dt; p.z += p.vz * dt; const bx = p.x, bz = p.z; g.field.push(p, .34); if (p.x !== bx || p.z !== bz) { const nx = p.x - bx, nz = p.z - bz, l = hypot(nx, nz) || 1, into = (p.vx * nx + p.vz * nz) / l; if (into < 0) { p.vx -= nx / l * into; p.vz -= nz / l * into; } } const gy = g.field.height(p.x, p.z);
  if (g.jump && !p.air && !blocked) { p.vy = 5.4; p.air = true; } g.jump = false; if (p.air) { p.vy -= 15 * dt; p.y += p.vy * dt; if (p.y <= gy) { g.dip = min(.12, -p.vy * .016); p.y = gy; p.vy = 0; p.air = false; g.sfx.play('land', { volume: .5 }); } } else p.y = near(p.y, gy, 22, dt); const s = hypot(p.vx, p.vz); g.speed = s; if (!p.air && s > 1) { p.step += dt * s / (g.running ? 2.6 : 2.1); if (p.step > 1) { p.step -= 1; g.sfx.play('step', { volume: .22 + s * .02, pitch: .9 + random() * .2, pan: (g.foot = -(g.foot || .1)) }); } }
}
// where you look from: in a round your eyes, in the menu a place behind the table
const MENU = { p: V3(), q: new THREE.Quaternion() }, E = new THREE.Euler(0, 0, 0, 'YXZ'), LOOK = new THREE.Matrix4(), UP = V3(0, 1, 0);
function look(dt, t = 0) {
  const g = G, c = g.world.camera, n = g.near.camera, menu = g.mode !== 'round' && g.mode !== 'end'; g.fly = g.still ? 1 : min(1, g.fly + dt / (menu ? 1.1 : 1.3)); const u = soft(g.fly);
  if (menu) {
    const a = TABLE.turn, sway = g.still ? 0 : sin(t * .23) * .05, wide = c.aspect < 1.5, back = (g.touch ? 1.55 : 1.42) + (wide ? .3 : 0), s = g.stand ||= {}; s.x = sin(a + sway) * back; s.z = cos(a + sway) * back; MENU.p.set(TABLE.x + s.x, g.field.top + .6 + (g.still ? 0 : sin(t * .31) * .012), TABLE.z + s.z); LOOK.lookAt(MENU.p, TMP.set(TABLE.x, g.field.top + .3, TABLE.z), UP); MENU.q.setFromRotationMatrix(LOOK); c.position.copy(MENU.p); c.quaternion.copy(MENU.q); let f = 44; if (u < 1 && g.from) { c.position.lerpVectors(g.from.p, MENU.p, u); c.position.y += sin(u * PI) * .8; c.quaternion.slerpQuaternions(g.from.q, MENU.q, u); f = g.from.f + (44 - g.from.f) * u; } lens(c, f); n.position.copy(c.position); n.quaternion.copy(c.quaternion); lens(n, c.fov);
    const w = g.show, h = g.shown; if (!h && g.mode !== 'load') toMenu(g.pick); if (h) { w.k = g.still ? 1 : min(1, w.k + dt * 3.4); if (!w.held) { w.va = near(w.va, g.still ? 0 : .32, 2.2, dt); w.a += w.va * dt; w.b = near(w.b, .12, .8, dt); } const r = g.near.turn, e = soft(w.k); r.position.y = .3 + (g.still ? 0 : sin(t * 1.1) * .008) - (1 - e) * .16; r.rotation.set(0, 0, 0); r.rotation.order = 'XYZ'; E.set(w.b, 0, 0); r.quaternion.setFromEuler(E); r.rotateY(w.a); r.scale.setScalar(.72 + e * .28); } g.hidden = !h; return;
  }
  // recoil: a push up that comes back most of the way, and shakes
  const k = g.kick, y0 = g.cam.yaw, p0 = g.cam.pitch, r = 1 - exp(-dt * 24), up = k.up * r, si = k.side * r; g.turn.tick(dt, g.cam, -1.45, 1.4); k.up -= up; k.side -= si; g.cam.pitch = clamp(g.cam.pitch - up, -1.45, 1.4); g.cam.yaw += si; k.back = (k.back || 0) + up * .72; const b = k.back * (1 - exp(-dt * (g.fire ? 2.2 : 6))); k.back -= b; g.cam.pitch += b;
  for (let left = dt; left > 0; left -= .008) { const h = min(left, .008); k.vp += (-k.p * 420 - k.vp * 26) * h; k.vr += (-k.r * 420 - k.vr * 26) * h; k.p += k.vp * h; k.r += k.vr * h; } g.dip = near(g.dip || 0, 0, 9, dt); const h = g.guns.get(g.gun), a = ARMS[g.gun], held = h.held, bob = g.still || !g.settings.shake || !shakeWanted() ? 0 : min(1, g.speed / 6) * (g.p.air ? 0 : 1); g.bob = near(g.bob || 0, bob, 8, dt); const st = g.p.step * PI;
  E.set(-g.cam.pitch + k.p, g.cam.yaw, k.r); MENU.q.setFromEuler(E); MENU.p.set(g.p.x, g.p.y + TALL - g.dip + abs(sin(st)) * .035 * g.bob, g.p.z); c.position.copy(MENU.p); c.quaternion.copy(MENU.q);
  const aim = g.aiming && !g.box && !held.busy && !g.running && g.begun ? 1 : 0, eye = held.g.noAim ? aim : soft(clamp(held.s.aim, 0, 1)); let f = 70 + (a.zoom - 70) * (held.g.noAim ? (g.zoomK = near(g.zoomK || 0, eye, 9, dt)) : a.scope ? (held.s.aim > .86 ? 1 : eye * .3) : eye); if (g.running) g.wideK = near(g.wideK || 0, 5, 7, dt); else g.wideK = near(g.wideK || 0, 0, 7, dt); f += g.wideK;
  if (u < 1 && g.from) { c.position.lerpVectors(g.from.p, MENU.p, u); c.position.y += sin(u * PI) * .8; c.quaternion.slerpQuaternions(g.from.q, MENU.q, u); f = g.from.f + (f - g.from.f) * u; } lens(c, f); n.position.copy(c.position); n.quaternion.copy(c.quaternion); lens(n, GUNFOV);
  const scoped = !!a.scope && held.s.aim > .86; g.hidden = scoped; $q('.bn-scope').classList.toggle('on', scoped); held.update(dt, { aim, walk: min(1, g.speed / 5.4), run: g.running ? 1 : 0, turn: [-(g.cam.yaw - y0), -(g.cam.pitch - p0)], hold: g.fire && g.begun && g.mode === 'round' && !g.box, air: g.p.air }); n.updateMatrixWorld(true); for (const o of g.guns.values()) if (o === h || o.fx.t < 3) { o.fx.floor = g.p.y; o.fx.update(dt); }
  // the crosshair is as wide as shots stray
  const cr = $q('.bn-cross'), no = aim && !held.g.noAim || g.mode === 'end'; cr.style.opacity = no ? 0 : 1; const px = tan(spread(a, false)) / tan(c.fov * RAD / 2) * g.h / 2; if (abs((g.px || 0) - px) > .4) { g.px = px; cr.style.setProperty('--r', (5 + px).toFixed(1) + 'px'); }
}
const lens = (c, f) => { if (abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } };
