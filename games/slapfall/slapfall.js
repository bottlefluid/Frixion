// ============================================================
// SLAPFALL: slap people off islands in the sky. This file is the game itself: opening and closing, keys, mouse and touch,
// the camera, slaps and abilities, the other players, tournaments and coconuts.
//   rules.js   every number (the server uses the same)     world.js   the places: lobby.js, arena.js, solo.js, stage.js
//   player.js  bodies and how they move                    net.js     everyone else, over Firebase
//   gloves.js, fx.js, sky.js, sfx.js   what you see and hear            ui.js   the menus and everything on the screen
//   cannon.js   the Castle's cannon: aiming it, its shots and the red circle
//   bot.js, ways.js   the bots (the Owner's, and BOT MODE's) and how they find their way
// Slaps, Shards and gloves are Frixion's server's to give (functions/_lib/frixion-slapfall.js). Being slapped is worked
// out by the game of the one who was hit: it checks the slap, throws you, and tells the server who it was.
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLOVE, GLOVES, isGlove, waitOf, slapsPerHit, COLD, HP, REACH, HIGH, GUN, launch, FROZEN, BACK, BADGES, PALMS, ONE_NUT, TOUR, slotAt, startOf, prizeOf, gloveIn, placeOf, AREAS, BOTS, botsOpen, botGlove, knocksOut, outFor, GRAVITY } from './rules.js';
import { createWorld, placeTime } from './world.js';
import { createPerson, createRunner, createTrack, dress, cleanLook, HIT_AT, FREEZE, RUN, JUMP, R, H, STEP } from './player.js';
import { createAuto, runner, offerGame } from '../ocrng/auto.js';
import { createNet, botsOf, botWord } from './net.js';
import { createSky } from './sky.js';
import { createFx } from './fx.js';
import { createCannon } from './cannon.js';
import { gloveModel } from './gloves.js';
import { createUi, POPS } from './ui.js';
import { createPops, popsWanted, setPops, typingOver, shakeWanted } from '../ocrng/pops.js';
import { FREE_EMOTES, isFreeEmote, lookHash } from '../avatar/items.js';
import { freeShared } from '../avatar/f6.js';
import { LEVEL_NAMES, why, isLow, startLevel, levelPicked, begin, begun, each, tidy, makeGl, setLevel, shadows, lowRatio, LOWEST, warm, onLost, gaveUp, leave } from '../ocrng/card.js';
import { createEmoteRing } from '../avatar/ring.js';
import { createTurn } from '../ocrng/turn.js';
import { createFreecam, clearView, FLOOR, ROOF, REST } from '../ocrng/freecam.js';
import { createChat } from '../ocrng/chat.js';
import { wholeScreen } from '../ocrng/phone.js';

const API = () => window.FrixionGameAPI;
const TURN = 0.0315;   // radians a pixel at camera speed 1, as in Overcontrol RNG
const NEW = 2000;     // how long after coming in nobody can slap you
const BOT = '#bot';   // a bot is in g.others under the name of whose game it runs in, this and its number
let G = null;

const $q = (s, el) => (el || G.root).querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const now = () => (G && G.net ? G.net.now() : Date.now());   // the server's clock
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };
const calm = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const QUIET = { play() {}, loop: () => ({ stop() {}, move() {} }), music() {}, listen() {}, set() {}, resume() {}, dispose() {} };

// ---------------- opening and closing ----------------
export async function open({ join: friend } = {}) {   // friend: whose Join button you pressed (v4.92)
  if (G) { if (friend && G.playing) follow(friend); return; }
  css();
  const api = API(), me = api.me();
  const g = G = {
    me: { uid: me.uid, name: me.name }, root: shell(), listeners: [], others: new Map(), looks: new Map(), keys: {}, joy: { x: 0, y: 0 }, press: false,
    settings: readSettings(api), still: calm(), sfx: QUIET, closed: false, area: '', inAt: 0, cam: { yaw: 0, pitch: 0.3, zoom: 17, dist: 17, see: 17, off: new THREE.Vector3(), was: new THREE.Vector3(), fov: 70, kp: 0, kr: 0, vp: 0, vr: 0 }, turn: createTurn(), free: createFreecam({ far: 180, speed: 34, still: () => !!(G && G.still), changed: freeChanged }),
    save: null, top: [], orbs: { left: 0, cap: 0, resetsAt: 0 }, gubby: '0', owner: false, pending: [], got: {}, synced: 0, pause: 0, wait: 0, trip: 0, slapped: new Map(), lastHitBy: new Map(), strikes: [], nextSlap: 0, hold: 0, hp: HP, ghost: false, frozen: 0, outUntil: 0, cools: {}, get cool() { return g.cools[held()] || null; }, owns: Object.create(null), bots: Object.create(null), crew: [], room: '', telling: false, crewTold: 0, beaten: 0, asks: new Map(), colds: new Set(), toldCold: new Set(), doused: new Map(),
    joined: 0, tour: null, palms: Array.from({ length: PALMS.n }, () => ({ t: 0, golden: false })), bubbles: new Map(), veil: { is: 1, to: 1 },
  };
  const gone = () => g.closed || G !== g;
  document.body.appendChild(g.root); document.body.classList.add('slapfall-open'); if (isTouch()) g.unwhole = wholeScreen('#1D2740');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__slapDebug = { state: () => G, slap, ability, go, aimGun, hit: takeHit, follow, freeze };   // (for test scripts on your own computer)
  try {
    loading(0.04); await sleep(40); if (gone()) return;
    begin('slapfall', g.settings.graphics); renderer();
    const save = call('state').then(a => { if (!gone()) take(a); });
    save.catch(() => {});
    import('./sfx.js').then(m => { if (gone()) return; g.sfx = m.createSfx(); g.sfx.set({ sound: g.settings.sound, music: g.settings.music }); g.sfx.music('lobby'); }, () => {});   // (without sound the game still runs)
    import('./lobby-hand.js').then(m => m.ready(isLow(g.settings.graphics))).catch(() => {});   // (its file is on its way while the sky is made)
    g.sky = createSky(g.scene, { quality: g.settings.graphics, still: g.still }); g.fx = createFx(g.scene, { still: g.still, quality: g.settings.graphics });
    g.world = createWorld(g.scene, { quality: g.settings.graphics, still: g.still, gloveModel });
    await g.world.load('lobby', k => { if (!gone()) loading(0.08 + k * 0.42); }); if (gone()) return;
    await save; if (gone() || gaveUp(g.gl)) return;
    body(); input(); menus(); g.pops = createPops(g.root, POPS); dressMe(); enter('lobby');
    const bad = await warm(g.gl, g.scene, g.camera, { step: k => loading(0.52 + k * 0.4), over: gone }); if (gone()) return; if (bad && g.settings.graphics !== 'lowest') { g.lower('lowest'); return; }
    g.at = performance.now(); g.raf = requestAnimationFrame(loop);
    await frames(3); if (gone()) return;
    begun(); loading(1); join(); g.playing = true; helldive(); if (api.playing) api.playing('Slapfall');   // (your friends see it)
    g.slow = setInterval(slow, 250);
    if (friend) { await follow(friend); if (gone()) return; } else await sleep(260); if (gone()) return;   // (you come out of the loading screen next to them)
    $q('.sf-load').classList.add('gone'); g.pops.enter(); g.veil.to = 0; g.sfx.play('spawn'); g.fx.spawn(g.run.pos);
    setTimeout(() => { if (!gone()) $q('.sf-load').remove(); }, 700);
    fill(g);
  } catch (e) {
    if (gone() || gaveUp(g.gl)) return;
    console.error(e); api.toast(e && e.said ? e.message : `Slapfall could not load. Try again in a moment.${why(e)}`, 'error'); close();
  }
}
export function close() {   // (each step on its own, Frixion back first: card.js)
  const g = G; if (!g || g.closed) return;
  each([() => { if (!g.save) return; const slot = g.tour ? g.tour.on && !g.tour.over && g.tour.slot : g.joined; if (slot) send('tour', { out: slot, up: standing(slot) }).catch(() => {}); sync(true); }]);
  g.closed = true; cancelAnimationFrame(g.raf); clearInterval(g.slow);
  each([begun, () => { if (g.unoffer) g.unoffer(); }, () => { if (g.pops) g.pops.stop(); }, () => { if (g.sizes) g.sizes.disconnect(); }, () => { if (g.net) g.net.leave(!!g.taken); }, () => { if (g.playing && API().playing) API().playing('', !!g.taken); },   // (taken: another window of yours goes on playing)
    ...['chat', 'ui', 'ring'].map(k => () => { if (g[k]) (g[k].destroy || g[k].dispose)(); }), ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)),
    () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFull) document.exitFullscreen().catch(() => {}); }, () => { if (g.sfx && g.sfx.dispose) g.sfx.dispose(); }, leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]);
  document.body.classList.remove('slapfall-open'); G = null;
  tidy([() => { if (g.gl) { freeShared(); g.gl.dispose(); g.gl.forceContextLoss(); } }, ...[...g.others.values()].map(o => () => o.p.dispose()), () => { if (g.p) g.p.dispose(); }, ...['gun', 'world', 'fx', 'sky'].map(k => () => { if (g[k] && g[k].dispose) g[k].dispose(); })]);
}
// The other places are built while you're in one. (One that couldn't be is asked for again when you go there.)
async function fill(g) {
  const w = g.world, off = () => G !== g || g.world !== w; g.built = false;
  for (const id of ['lobby', 'normal', 'solo']) { await sleep(300); if (off()) return; await w.load(id).then(p => warm(g.gl, g.scene, g.camera, { root: p.root, over: off })).catch(e => { if (!off()) console.error(e); }); }
  if (!off()) g.built = true;
}
const frames = n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); setTimeout(r, 400); });
function css() {
  for (const f of ['slapfall.css', 'play.css']) { const id = 'sf-' + f; if (document.getElementById(id)) continue; const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = new URL('./' + f, import.meta.url).href; document.head.appendChild(l); }
}
function readSettings(api) {
  let s = {}; try { s = JSON.parse(localStorage.getItem('slapfall.settings')) || {}; } catch (e) {}
  return { sound: 0.7, music: 0.35, shake: true, camera: 1, names: true, shiftLock: true, picked: false, ...s, pops: popsWanted(), graphics: startLevel('slapfall', s.graphics, s.picked, api.isMobile()) };
}

// ---------------- the page around the game ----------------
// The name is cut from felt and sewn onto a banner: every letter is one line, drawn wide, with stitches along its middle.
const WORD = [['#C8452F', 'M49 26C44 14 16 14 14 32C12 52 50 46 50 68C50 88 18 90 11 76', 0, -3], ['#2F8F86', 'M10 8V84', 66, 2], ['#E0A526', 'M46 42V84M46 62A18 20 0 1 1 10 62A18 20 0 1 1 46 62', 88, -2], ['#1D2740', 'M10 42V110M10 62A18 20 0 1 1 46 62A18 20 0 1 1 10 62', 150, 3],
  ['#C8452F', 'M40 16C24 6 18 18 18 32V84M4 46H34', 212, -3], ['#2F8F86', 'M46 42V84M46 62A18 20 0 1 1 10 62A18 20 0 1 1 46 62', 256, 2], ['#E0A526', 'M10 8V84', 318, -2], ['#1D2740', 'M10 8V84', 342, 4]];
function shell() {
  const root = document.createElement('div'); root.id = 'slapfall';
  const word = WORD.map(([c, d, x, r]) => `<g transform="translate(${x} 0) rotate(${r} 28 50)"><path class="sh" d="${d}"/><path class="ft" d="${d}" stroke="${c}"/><path class="st" d="${d}"/></g>`).join('');
  const seam = 'M4 12C60 2 96 22 150 12S250 2 300 12S392 22 446 12';
  root.innerHTML = `
  <canvas class="sf-canvas"></canvas>
  <div class="sf-dark"></div><div class="sf-frost"></div>
  <div class="sf-bubbles"></div>
  <div class="sf-pad hidden"><div class="sf-stick"><i></i></div>
    <button type="button" class="sf-b sf-b-act" aria-label="Ability"><svg viewBox="0 0 48 48"><path d="M8 30c9-2 12-16 23-18M10 39c8-1 14-10 26-13M31 6l6 6-7 5M35 20l6 5-7 5"/></svg><svg class="alt" viewBox="0 0 48 48"><path d="M7 41C10 22 20 11 33 11M27 5l7 6-6 7M35 26a4 4 0 1 0 .1 0M35 34v5M29 43l6-4 6 4"/></svg></button>
    <button type="button" class="sf-b sf-b-jump" aria-label="Jump"><svg viewBox="0 0 48 48"><path d="M13 23L24 11l11 12M24 12v17M12 38h24"/></svg><svg class="alt" viewBox="0 0 48 48"><path d="M20 8H9v32h11M20 24h20M32 16l8 8-8 8"/></svg></button>
    <button type="button" class="sf-b sf-b-down" aria-label="Down"><svg viewBox="0 0 48 48"><path d="M13 25l11 12 11-12M24 36V19M12 10h24"/></svg></button>
    <button type="button" class="sf-b sf-b-slap" aria-label="Slap"><svg viewBox="0 0 48 48"><path d="M15 27V13a3 3 0 0 1 6 0v9V9a3 3 0 0 1 6 0v13V12a3 3 0 0 1 6 0v16c0 8-4 13-11 13-6 0-8-3-11-9l-4-7c-1-3 3-5 5-2l3 4M17 41h13"/></svg><svg class="alt" viewBox="0 0 48 48"><circle cx="24" cy="24" r="8"/><path d="M24 5v8M24 35v8M5 24h8M35 24h8"/></svg></button></div>
  <div class="sf-lock hidden"><svg viewBox="0 0 24 24"><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/></svg></div>
  <div class="sf-veil"><span class="hidden">Loading</span></div>
  <div class="sf-load">
    <div class="sf-hang"><svg class="sf-word" viewBox="-14 -6 402 128" role="img" aria-label="Slapfall">${word}</svg></div>
    <svg class="sf-seam" viewBox="0 0 450 24" aria-hidden="true"><path class="mark" d="${seam}"/><path class="thread" pathLength="100" d="${seam}"/><g class="needle"><path d="M0 0L34 -3L36 0L34 3Z"/><path class="eye" d="M4 0H11"/></g></svg>
  </div>
  <div class="sf-turn hidden"><svg viewBox="0 0 64 64"><rect x="20" y="8" width="24" height="44" rx="4"/><path d="M29 46h6M52 34c6 8 5 19-3 25M56 61l-8-1 1-8"/></svg><b>Turn your phone sideways</b><button type="button" class="sf-out">Leave</button></div>`;
  return root;
}
function loading(k) {
  const s = G && $q('.sf-seam'); if (!s) return;
  const th = $q('.thread', s), L = th.getTotalLength(), p = th.getPointAtLength(L * k), q = th.getPointAtLength(Math.max(0, L * k - 3));
  th.style.strokeDashoffset = 100 - k * 100; $q('.needle', s).setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${k ? Math.atan2(p.y - q.y, p.x - q.x) * 57.3 : 0})`);
}

// ---------------- drawing ----------------
// (uiZoom: a bigger UI (ui-scale.js) makes the canvas smaller in page pixels, so the 3D keeps its real pixels)
// How big the picture is shown, in page pixels: the page says it, not the window. A phone that is being turned still gives
// the old width of its window for a moment and says nothing when it changes, and then everything was twice as wide.
const shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
// How many real pixels one page pixel gets at most: [this many; on a phone as many as make this many in all]. (A phone's
// screen is small and has three real ones for each.)
const SHARP = { lowest: [0, LOWEST], low: [1.25, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] };
const onPhone = () => Math.min(...shownAs()) < 600;
const maxRatio = () => { const [each, all] = SHARP[G.settings.graphics] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return Math.min(window.devicePixelRatio || 1, Math.max(each * (window.uiZoom || 1), onPhone() ? Math.sqrt(all / (w * h)) : 0)); };
function renderer() {
  const q = G.settings.graphics, gl = G.gl = makeGl($q('.sf-canvas'), q, isTouch());
  gl.setPixelRatio(maxRatio()); gl.shadowMap.enabled = shadows(gl, q); gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  { const g = G; g.lower = onLost(gl, 'slapfall', () => g.settings.graphics, { closed: () => g.closed, again: v => { close(); open(); if (v !== q) API().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { API().toast(t, 'error'); close(); } }); }
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2400);
  G.fit = () => {
    const [w, h] = shownAs(); if (w === G.w && h === G.h && G.zoomed === window.uiZoom) return false; const most = maxRatio(), pr = gl.getPixelRatio(); G.w = w; G.h = h;
    gl.setPixelRatio(G.zoomed !== window.uiZoom || pr >= G.sharp - 0.01 ? most : Math.min(pr, most)); G.sharp = most; G.zoomed = window.uiZoom;   // (one that was lowered for a slow computer stays low)
    gl.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix();
    G.sideways = isTouch() && h > w; $q('.sf-turn').classList.toggle('hidden', !G.sideways); return true;   // (phones play sideways)
  };
  G.fit(); on(window, 'resize', G.fit); if (screen.orientation) on(screen.orientation, 'change', G.fit);
  G.sizes = new ResizeObserver(() => { if (G && G.gl === gl && G.fit() && G.playing) gl.render(G.scene, G.camera); }); G.sizes.observe(G.root);   // (drawn at once: a canvas with a new size is empty)
  on($q('.sf-turn'), 'click', e => { if (e.target.closest('.sf-out')) close(); else { G.asked1 = false; full(); } });   // (a tap turns the screen, where the browser can)
  on(window, 'pagehide', () => { sync(true); });
}
const isTouch = () => API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
// A slow computer draws fewer pixels until the game runs smoothly. It gets them back when there is room, but a number
// that was too slow is only tried again after two minutes, then after four, eight and so on. If fewer pixels don't help,
// something else is slow or the screen is just capped (a 30 Hz phone), so they come back and it rests a while.
// A big screen may go down to 0.6 of its size, a smaller one to 0.75, a phone to 0.6 of what it had.
function adapt(raw) {
  const g = G, a = g.adapt || (g.adapt = { t: 0, n: 0, low: 0, tried: null, from: 0, rose: false, hold: 0, top: Infinity, again: 0, wait: 120000, rest: 0, calm: 15000, area: '' });
  if (!g.playing || !g.built || g.going || document.hidden || a.area !== g.area) { a.area = g.area; a.t = a.n = a.low = a.from = 0; a.tried = null; return; }
  if (raw > 0.5) return; a.t += raw; a.n++; if (a.t < 2) return;
  const fps = a.n / a.t, pr = g.gl.getPixelRatio(), n = now(), z = window.uiZoom || 1, least = g.settings.graphics === 'lowest' ? maxRatio() * 0.7 : onPhone() ? Math.min(1.25, maxRatio() * 0.6) : (g.w * g.h * z * z > 2.5e6 ? 0.6 : 0.75) * z, most = maxRatio(), was = a.tried, from = a.from, set = v => { g.gl.setPixelRatio(v); g.gl.setSize(g.w, g.h, false); }, later = () => { a.again = n + a.wait; if (a.rose) { a.rose = false; a.wait = Math.min(900000, a.wait * 2); } };   // (longer each time it went up for nothing)
  a.t = a.n = a.from = 0; a.tried = null;
  if (was) { if (fps < was.fps * 1.1) { a.rest = n + a.calm; a.calm = Math.min(900000, a.calm * 2); set(was.pr); } else { a.top = was.pr; later(); a.hold = n + 10000; } return; }
  if (from && fps < 55) { a.top = pr; later(); set(from); return; }
  if (fps < 48) { if (pr > least + 0.01 && n > a.rest && ++a.low >= 2) { a.low = 0; a.tried = { fps, pr }; set(Math.max(least, pr * 0.82)); } return; }
  a.low = 0; const up = Math.min(most, pr * 1.1); if (fps > 57 && up > pr + 0.01 && n > a.hold && (up < a.top - 0.01 || n > a.again)) { a.from = pr; a.rose = true; set(up); }
}
// Graphics was changed: everything is built again at the new level, where you are (after a trip or a tournament).
async function rebuild() {
  const g = G, id = g.area; if (g.redo = !!(g.going || g.tour)) return; const trip = ++g.trip; g.going = true; g.veil.to = 1; await sleep(220); if (G !== g) return; if (g.trip !== trip || g.tour) { g.redo = true; return; }
  const q = g.settings.graphics; for (const o of g.others.values()) stopTrail(o); stopTrail(g);
  offGun(); g.gun.clear(); g.world.dispose(); g.sky.dispose(); g.fx.dispose(); setLevel(g.gl, q); g.gl.setPixelRatio(g.sharp = maxRatio()); g.adapt = null;
  g.sky = createSky(g.scene, { quality: q, still: g.still }); g.fx = createFx(g.scene, { still: g.still, quality: q }); g.world = createWorld(g.scene, { quality: q, still: g.still, gloveModel });
  $q('.sf-veil span').classList.remove('hidden');
  try { await g.world.load(id); } catch (e) { if (G === g && !gaveUp(g.gl)) { console.error(e); API().toast('Slapfall could not load. Try again in a moment.', 'error'); close(); } return; }
  if (G !== g) return; if (g.trip !== trip) { fill(g); return; }   // (a tournament took you along)
  g.going = false; g.world.use(id); wire(id); g.run.enter(g.world); g.sky.use(g.world.place.sky, true);
  g.gl.setSize(g.w, g.h, false); await frames(3); if (G !== g) return; if (g.trip === trip) { $q('.sf-veil span').classList.add('hidden'); g.veil.to = 0; }
  if (g.redo && !g.going && !g.tour) { rebuild(); return; }   // (changed again in the meantime)
  fill(g);
}

// ---------------- the server ----------------
// One request at a time, a moment apart: the server turns down two at once.
const LATE = 11000;   // by then whoever you slapped has told the server
let queue = Promise.resolve();
const send = (action, body = {}, o) => API().slapCall(action, body, o);
function call(action, body = {}) {
  const p = queue.then(async () => { const at = now(), a = await send(action, body); if (a) a.asked = at; return a; }); queue = p.catch(() => {}).then(() => sleep(170));
  return p.catch(e => { e.said = true; throw e; });
}
function take(a) {
  const g = G; if (!g || !a) return a;
  if (a.top) g.top = a.top; if (a.orbs) g.orbs = a.orbs; if (a.gubby !== undefined) g.gubby = String(a.gubby); if (a.owner !== undefined) g.owner = !!a.owner;
  if (a.me) {
    const was = g.save, s = g.save = a.me; s.badges ||= {}; g.heard = now();
    if (was) {
      if (s.hits > was.hits) g.pending.splice(0, s.hits - was.hits);
      while (g.pending.length && g.pending[0].t < a.asked - LATE) g.pending.shift();   // (it has heard about them, and they don't count)
      const fresh = BADGES.filter(b => s.badges[b.id] && !was.badges[b.id]); for (const b of fresh) { g.ui.badge(b); g.sfx.play('unlock'); news(`${g.me.name} HAS EARNED THE BADGE ${b.name.toUpperCase()}`, '#8CCBEE', 'server'); }
      for (const id of s.gloves) if (!was.gloves.includes(id) && GLOVE[id].kind === 'slaps') { g.ui.say(`You unlocked ${GLOVE[id].name}.`, 'good'); g.sfx.play('unlock'); }
      if (s.glove !== was.glove && s.glove !== g.wants) hold(s.glove);
    }
    pedestals(); if (g.net && s.total !== g.told) { if (was) progress(g.me.name, was.total, s.total); g.told = s.total; g.net.update({ slaps: s.total }); }
  }
  if (a.top && g.world) for (const w of ['lobby']) { const l = g.world.get(w); if (l && l.place.board) l.place.board(g.top); }
  show(true); return a;
}
const ask = async (action, body) => take(await call(action, body));
// The gloves the others really have, the server says (g.owns). It's asked about everyone who wears one it hasn't said yes
// to, about the same one again after a minute. Until it says yes, they slap like Default (takeHit).
const has = (uid, id) => id === 'default' || (G.owns[uid] || []).includes(id);
const asksOf = o => {   // (the same for the bots somebody says they have outside of BOT MODE)
  if (o.bot) return []; const real = G.bots[o.uid], all = botsOf(o.data).filter(b => b.m !== 'bots'), odd = all.some(b => !real || real[b.i] !== b.glove);
  return [isGlove(o.data.glove) && !has(o.uid, o.data.glove) && o.uid + '/' + o.data.glove, odd && o.uid + BOT + (real ? all.map(b => b.i + b.glove) : '')].filter(Boolean);
};
const unsure = n => [...G.others.values()].filter(o => asksOf(o).some(k => n - (G.asks.get(k) || 0) > (G.bots[o.uid] ? 3000 : 60000))).slice(0, 40);   // (sooner for the Owner, who can have another bot at any time)
const shown = o => { const id = o.data.glove; return isGlove(id) && (o.bot || !G.owns[o.uid] || has(o.uid, id)) ? id : 'default'; };   // (what you see on their hand)
// Who slapped you since the last time, at most every 8 seconds, and right away when you go somewhere else or leave. It's
// also how you learn which of your own slaps counted. A server that doesn't answer is asked again, later each time.
function sync(leaving) {
  const g = G, n = now(); if (!g || !g.save || (!leaving && n < g.pause)) return; const got = g.got, any = Object.keys(got).length, colds = [...g.colds], mine = g.pending[0], who = leaving ? [] : unsure(n);
  if (!any && !who.length && (leaving || !((mine && n - mine.t > LATE + 1000) || (g.net && !g.net.alone && n - g.heard > 240000)))) return;   // (nothing while you're alone)
  g.got = {}; g.colds.clear(); g.synced = n; const body = { area: g.gotIn || g.area, ...(any ? { got } : {}), ...(any && colds.length ? { cold: colds } : {}), ...(who.length ? { who: who.map(o => o.uid) } : {}) }, keys = who.flatMap(asksOf); for (const k of keys) g.asks.set(k, n);
  if (leaving) { try { send('sync', body, { keepalive: true }).catch(() => {}); } catch (e) {} return; }
  ask('sync', body).then(a => { g.wait = 0; if (G !== g || !a || !a.owns) return; for (const c of colds) g.toldCold.add(c); Object.assign(g.owns, a.owns); for (const o of who) g.bots[o.uid] = (a.bots || {})[o.uid]; for (const o of [...g.others.values()]) if (!o.bot) update(o.uid, o.data); }, e => {
    if (e.status && e.status < 500 && e.status !== 409 && e.status !== 429) { g.heard = now(); return; }   // (that was its answer)
    g.wait = Math.min(300000, (g.wait || 4000) * 2); g.pause = now() + g.wait; for (const k of keys) g.asks.delete(k); for (const c of colds) g.colds.add(c); for (const k in got) g.got[k] = (g.got[k] || 0) + got[k];
  });
}

// ---------------- you ----------------
const HOOKS = {
  jump() { G.sfx.play('jump', { volume: 0.7 }); endEmote(); },
  land(speed, thrown) { const g = G, at = g.run.pos; if (!g.frozen) g.p.squash = Math.min(0.34, speed / 190); g.sfx.play('land', { at, volume: clamp(speed / 60, 0.25, 1) }); if (speed > 24 || thrown) g.fx.land(at, speed); if (thrown) { stopTrail(g); kick(0, 0, 0.35); } if (g.dead && !g.run.down) g.run.down = 1; },
  wall(speed) { const g = G, q = g.run.pos; g.sfx.play('land', { at: q, volume: 1, pitch: 0.8 }); g.fx.land({ x: q.x, y: q.y + 2.4, z: q.z }, speed); kick(0, 0, 0.5); },
  step() { if (!G.ghost) G.sfx.play('step', { at: G.run.pos, volume: 0.35, kind: ground(G.run.pos) }); },
};
function body() {
  const g = G; g.p = createPerson(g.scene, { name: g.me.name, glove: inHand('lobby', g.save.glove), still: g.still, low: isLow(g.settings.graphics), mine: true });
  g.run = createRunner(HOOKS); g.auto = createAuto(BODY); g.wants = g.save.glove; const sees = () => G === g;
  g.gun = createCannon({ scene: g.scene, still: g.still, now, place: () => g.world.place, walk: () => g.world.walk, sfx: (n, at) => { if (sees()) g.sfx.play(n, { at }); }, fx: { muzzle: (...a) => g.fx.muzzle(...a), boom: at => { g.fx.boom(at); const d = Math.hypot(at.x - g.camera.position.x, at.y - g.camera.position.y, at.z - g.camera.position.z); if (d < 110) kick(0, 0, 0.9 * (1 - d / 110)); }, wisp: at => g.fx.wisp(at) }, hit: blasted });
}
// what is under someone's feet, for the sound of steps
function ground(q) {
  const w = G.world.place; if (w.kind) return w.kind(q.x, q.z); if (w.slip && w.slip(q.x, q.z) > 0.2) return 'snow';
  return G.area === 'solo' ? 'sand' : G.area === 'normal' || G.area === 'bots' ? 'grass' : 'stone';
}
// the glove that counts now: Default in some places, and while OVERKILL is out
const isOut = () => G.outUntil > now();
const doused = () => isOut() && gloveIn(G.area, G.wants) === 'overkill';   // (then it slaps like Default, and E does nothing)
const held = () => (doused() ? 'default' : gloveIn(G.area, G.wants));
const inHand = (area, id) => (area === 'lobby' ? null : gloveIn(area, id));   // (in the lobby a glove is only equipped: nobody holds one there)
const spectating = () => G.area !== 'lobby' && held() === 'spectator';   // (nobody can slap you, and you can't slap anyone)
function hold(id) {
  const g = G; g.wants = id; ghostOff(); g.p.hand.set(inHand(g.area, id)); g.p.spirit(spectating()); if (g.run.free && !spectating()) g.run.float(false); if (id === 'overkill') g.p.hand.lit(!isOut()); if (g.net) g.net.update({ glove: id }); pedestals(); show(true);
}
async function wear(id) {
  const g = G, was = g.wants; if (id === was) return; if (!g.save.gloves.includes(id)) throw new Error(`You don't have ${GLOVE[id].name} yet.`);
  if ((id === 'spectator' || was === 'spectator') && (g.area === 'normal' || g.area === 'bots')) throw new Error('You can only change to or from SPECTATOR in the Lobby.');   // (not in the middle of a fight)
  hold(id); try { await ask('wear', { glove: id }); } catch (e) { if (G === g && g.wants === id) hold(was); throw e; }
}
function myLook() {   // only what you own; the others get a number for it, which changes when the look does
  const P = (API().me() || {}).profile || {}, own = new Set(Array.isArray(P.ownedAvatar) ? P.ownedAvatar : []), l = cleanLook(P.avatar);
  l.wear = l.wear.filter(id => own.has(id)); l.emotes = l.emotes.filter(id => own.has(id) || isFreeEmote(id)); for (const m in l.moves) if (!own.has(l.moves[m])) delete l.moves[m]; return l;
}
function dressMe() {
  const g = G, look = myLook(), hash = lookHash(look); if (g.look === hash) return; g.look = hash; g.emotes = look.emotes; if (g.net) g.net.update({ look: hash });
  dress(g.p, look, API().avatarItems, () => G === g && g.look === hash).then(items => { if (G === g && g.look === hash) g.items = items; }).catch(() => {});
}

// ---------------- going somewhere ----------------
function spawnAt(place) {   // the spot furthest from everyone
  const L = place.spawns, from = Math.floor(Math.random() * L.length); let best = L[from], far = -1;
  for (let i = 0; i < L.length; i++) { const s = L[(from + i) % L.length]; let d = 999; for (const o of G.others.values()) if (o.here) d = Math.min(d, Math.hypot(o.track.out.x - s.x, o.track.out.z - s.z)); if (d > far + 1) { far = d; best = s; } } return best;
}
function wire(id) {   // what the game tells a place, after it was built
  const p = G.world.place; if (id === 'lobby') { if (p.board) p.board(G.top); G.stood = ''; pedestals(); }
  if (id === 'stage') { p.on = (what, x, y, z) => G && G.sfx.play(what, { at: { x, y, z } }); if (G.tour) p.round(G.tour.slot, placeTime(startOf(G.tour.slot))); }
  if (id === 'normal' || id === 'bots') G.palms.forEach(q => { q.shown = ''; });
}
function enter(id, spot, room = '') {   // room: whose BOT MODE
  const g = G; if (g.area !== id || g.room !== room) { dismiss(g.crew.filter(inMode)); g.beaten = 0; g.last = null; g.telling = false; } g.free.stop(true); const w = g.world.use(id), s = spot || spawnAt(w.place); g.area = id; g.room = room; g.root.classList.toggle('sf-inlobby', id === 'lobby'); g.p.gold(false); thaw(true); if (!Object.keys(g.got).length) g.gotIn = id; wire(id);
  g.geyser = []; offGun(); g.gun.clear(); g.run.enter(g.world); g.run.put(s.x, s.y, s.z, s.ry || 0); g.cam.yaw = (s.ry || 0) + Math.PI; g.cam.pitch = 0.26; g.cam.off.set(0, 0, 0); g.cam.was.copy(g.run.pos); g.cam.see = g.cam.dist = g.cam.zoom;
  g.turn.stop(); Object.assign(g.cam, { base: null, out: [0, 0], pop: [0, 0], lift: 0, side: 0, tow: 0, rush: 3, flew: false });
  g.sky.use(w.place.sky || id, true); g.inAt = now(); g.hp = HP; g.dead = 0; g.hold = 0; g.strikes.length = 0; g.p.hand.set(inHand(id, g.wants)); g.p.spirit(spectating()); stopTrail(g); for (const o of [...g.others.values()]) if (!o.bot) botsFrom(o.uid, o.data); show(true);
}
// Through white cloud to another place (or back to the start of the lobby). Only a tournament cuts in on a trip that is
// still under way, and then the older one goes no further.
async function go(id, { spot, sound, to, room } = {}) {   // to: the friend you want to stand next to. room: whose BOT MODE, your own without it
  const g = G; if (g.going) return; if (id === 'bots' && !botsOpen(now())) { g.ui.say('BOT MODE is over.'); return; } const trip = ++g.trip, off = () => G !== g || g.trip !== trip; g.going = true; g.veil.to = 1; if (sound) g.sfx.play(sound); endEmote(); ghostOff(); if (g.ui.isOpen) g.ui.close(); closeRing();
  if (id !== g.area) sync(); await sleep(g.veil.is > 0.9 ? 60 : 230); if (off()) return;
  try {
    if (!g.world.has(id)) { $q('.sf-veil span').classList.remove('hidden'); await g.world.load(id); if (off()) return; }
  } catch (e) { if (off()) return; console.error(e); g.ui.say(`${AREAS[id]} could not load. Try again in a moment.`, 'bad'); id = 'lobby'; }
  $q('.sf-veil span').classList.add('hidden'); const other = id !== g.area; enter(id, spot, id === 'bots' ? room || g.me.uid : ''); g.net.update({ m: id, room: g.room || null, nap: null }); g.net.sendPos(mine(), true);
  if (id === 'bots' && hostOf() === g.me.uid) { await fillRoom(); if (off()) return; }
  if (to) { await standNextTo(to, off); if (off()) return; }
  if (other) g.sfx.music(id === 'lobby' ? 'lobby' : id === 'stage' ? 'stage' : 'arena');
  await frames(3); if (off()) return; g.going = false; g.veil.to = 0; g.sfx.play('spawn', { volume: 0.7 }); g.fx.spawn(g.run.pos);
  if (g.redo && !g.tour) rebuild();
}
// The Join button (v4.92): to the place a friend is in, right beside them. Nobody gets on the stage in the middle of a round.
async function follow(uid) {
  const g = G; let o; for (let i = 0; i < 60 && G === g && !(o = g.others.get(uid)); i++) await sleep(100);
  if (G !== g || g.tour) return; const name = (o && o.data.name) || uid; if (!o) { g.ui.say(`${name} isn't in Slapfall right now.`); return; }
  for (let i = 0; i < 25 && G === g && !g.net.fresh(uid); i++) await sleep(100); if (G !== g || g.tour) return;   // (they were alone: their game is only now telling where they are)
  for (let i = 0; i < 20 && G === g && g.going; i++) await sleep(100); if (G !== g || g.tour) return;
  const m = o.data.m; if (m === 'stage' || !Object.hasOwn(AREAS, m)) { g.ui.say(`${name} is in the tournament. They come back here after it.`); return; }
  await go(m, { to: uid, room: o.data.room }); if (G !== g || g.area !== m) return; g.ui.say(`You joined ${name}.`, 'good'); if (API().egg) API().egg('plusone');
}
async function standNextTo(uid, off) {   // (they start sending where they are once somebody else is there; someone invisible stays it)
  const g = G; let o; for (let i = 0; i < 40; i++) { o = g.others.get(uid); if (!o || o.data.m !== g.area || o.data.ghost) return; if (o.here && o.track.out.y > (g.world.place.kill ?? -70) + 20 && (i > 8 || !(o.track.last.a > 1))) break; await sleep(80); if (off()) return; }
  if (!o || !o.here) return; const q = o.track.out, W = g.world.walk, y0 = W.floor(q.x, q.y + 0.5, q.z); if (q.y - y0 > 40 || (g.world.place.castle && q.y > HIGH)) return;   // (nobody gets up to the Castle this way)
  for (const d of [6, 8, 4]) for (let i = 0; i < 8; i++) {
    const a = (q.r || 0) + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.785, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, y = W.floor(x, y0 + 2.5, z, 0.8); if (Math.abs(y - y0) > 2) continue;
    if (W.ray({ x: q.x, y: y0 + 3, z: q.z }, { x: (x - q.x) / d, y: 0, z: (z - q.z) / d }, d + 1) < d + 0.9) continue;
    const yaw = Math.atan2(q.x - x, q.z - z); g.run.put(x, y + 0.05, z, yaw); g.cam.yaw = yaw + Math.PI + 0.6; g.cam.was.copy(g.run.pos); g.net.sendPos(mine(), true); return;
  }
}
const mine = () => { const r = G.run; return { x: r.pos.x, y: r.pos.y, z: r.pos.z, r: r.yaw, a: r.act, hp: G.hp }; };
function fell() {
  const g = G, q = g.run.pos; if (g.outUntil) relight(); g.sfx.play('fall'); g.fx.fall(q);
  if (g.tour && g.tour.on) { out(); return; }
  go('lobby');
}

// ---------------- slaps ----------------
// In the lobby a glove is only put on: nobody slaps there, and no ability works.
const able = () => G.playing && !G.going && !G.dead && !G.frozen && !G.run.fly && !G.run.down && !G.sideways && !(G.tour && !G.tour.on);
function slap() {
  const g = G; if (g.free.on) return; if (g.gun.on) { shoot(false); return; } if (g.area === 'lobby') g.again = false; if (g.area === 'lobby' || !able() || spectating()) return; const t = performance.now();
  if (t < g.nextSlap) { g.again = g.nextSlap - t < 140; return; }   // (a click just before you can counts for when you can)
  g.again = false; g.nextSlap = t + waitOf(held()); endEmote();
  // someone right next to you, but a little to the side: you turn to them
  if (!g.lock) { const q = g.run.pos; let best = REACH.far; for (const o of g.others.values()) { if (!o.here) continue; const dx = o.track.out.x - q.x, dz = o.track.out.z - q.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (d < best && Math.abs(o.track.out.y - q.y) < REACH.high && Math.abs(turned(a, g.run.yaw)) < 1.9) { best = d; g.aim = { a, t: 0.25 }; } } }
  g.p.slap(); g.sfx.play('whiff', { at: g.run.pos, volume: 0.55 }); if (!g.ghost) g.net.fx({ k: 'swing' });
  g.strikes.push({ left: HIT_AT, id: held() });
}
const turned = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function strike(id) {
  const g = G, q = g.run.pos, yaw = g.aim ? g.aim.a : g.run.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), pw = GLOVE[id].power, side = REACH.side * Math.PI / 180; let any = false;
  const within = (x, y, z, r = 0, high = REACH.high) => { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); return d - r <= REACH.far && Math.abs(y - q.y) <= high && (d < 1.6 + r || Math.abs(turned(Math.atan2(dx, dz), yaw)) <= side) ? [dx / (d || 1), dz / (d || 1)] : null; };
  for (const o of g.others.values()) {
    const s = o.track.out, d = o.near && within(s.x, s.y, s.z); if (!d || !open2(o)) continue;
    let dx = fx * 0.55 + d[0] * 0.45, dz = fz * 0.55 + d[1] * 0.45; const l = Math.hypot(dx, dz) || 1; land(o, id, dx / l, dz / l, false); any = true;
  }
  const P = g.world.place;
  (P.targets || []).forEach((T, i) => { const d = within(T.x, T.y, T.z, T.r, REACH.high + 3); if (!d) return; any = true; target(i, fx, fz, pw); g.net.fx({ k: 'target', i, dx: fx, dz: fz, g: id }); kick(fx, fz, 0.5); });
  (P.palms || []).forEach(p => { const d = within(p.x, p.y, p.z, p.r || 1); if (!d) return; any = true; slapPalm(p.i); });
  if (!any) g.fx.whiff({ x: q.x + fx * 3, y: q.y + 3.2, z: q.z + fz * 3 }, { x: fx, y: 0, z: fz });
}
function target(i, dx, dz, pw) { const T = (G.world.place.targets || [])[i]; if (!T) return; const s = T.hit(dx, dz, Math.min(pw, 400)); if (s) G.sfx.play(s, { at: T }); G.fx.slap({ x: T.x - dx * T.r * 0.7, y: T.y, z: T.z - dz * T.r * 0.7 }, { x: dx, y: 0, z: dz }, Math.min(Math.abs(pw), 60), G.save.effect); }
const wears = o => gloveIn(o.data.m, shown(o));   // (the glove that counts on them)
const iced = o => { const left = (o.data.ice || 0) - now(); return left > 0 && left < FROZEN + 1000; };
const open2 = o => now() - (o.since || 0) > NEW && !(o.downUntil > now()) && !iced(o) && wears(o) !== 'spectator';   // (someone who can be slapped)
// Your slap reached someone, or your bot's did (b): you see, hear and feel it now, and their game decides (takeHit).
function land(o, id, dx, dz, touch, b) {
  const g = G, pw = Math.abs(GLOVE[id].power), s = o.track.out, L = launch(GLOVE[id].power), at = { x: s.x - dx * 0.7, y: s.y + 3.4, z: s.z - dz * 0.7 }, q = (b || g).run.pos, m = (b || g).area, k = (b ? 'bot' + b.i : o.bot ? 'onbot' + o.i : '') + (touch ? 'touch' : ''), on = wears(o);
  if (m === g.area) {
    impact(at, dx, dz, id, b ? null : g.save.effect); (b ? b.o : g).p.freeze = o.p.freeze = FREEZE; o.p.spin = Math.random() < 0.5 ? -1 : 1; o.trailPower = pw; o.track.throwOff(g.world, dx, dz, L.up, L.out);
  }
  if (!b) { kick(dx, dz, touch ? 0.7 : clamp(0.45 + pw / 130, 0.5, 1.3)); g.hold = FREEZE; g.slapped.set(o.uid, now()); if (o.bot && m === 'bots') { g.beaten++; g.ui.hit(1); show(true); } }
  if (knocksOut(id)) o.downUntil = now() + outFor(id) + 600; if (id === 'flex') o.goldUntil = o.downUntil; if (id === 'frostbite') o.cold = now() + COLD.ms;
  if (id === 'frostbite' && !b && !o.bot && on === 'overkill' && !(o.data.out > now())) g.doused.set(o.uid, now());   // (for the badge: counted)
  if (o.mine) botHit(o.mine, id, dx, dz); else g.net.hit(o.bot || o.uid, { g: id, m, dx: +dx.toFixed(3), dz: +dz.toFixed(3), x: +q.x.toFixed(2), z: +q.z.toFixed(2), ...(k ? { k } : {}) });
  g.net.fx({ k: 'slap', v: o.uid, g: id, x: +at.x.toFixed(1), y: +at.y.toFixed(1), z: +at.z.toFixed(1), dx: +dx.toFixed(2), dz: +dz.toFixed(2), ...(b ? { b: b.i + 1 } : {}) }, b && den(b)); if (!b) ghostOff();
  if (on === 'underkill') bounce(-dx, -dz, b); if (id === 'underkill') { if (b) iceBot(b); else freeze(); }
}
function impact(at, dx, dz, id, effect) {
  const g = G, pw = Math.abs(GLOVE[id].power); g.fx.slap(at, { x: dx, y: 0.35, z: dz }, Math.min(pw, 400), effect || null); if (id === 'flex') { g.fx.gild(at); g.sfx.play('flex', { at }); return; }   // (its sound has a slap of its own in it)
  g.sfx.play(pw > 100 ? 'slapbig' : 'slap', { at });
  if (id === 'overkill') { g.fx.burn(at); g.sfx.play('overkill', { at }); } else if (id === 'frostbite' || id === 'underkill') { g.fx.snow(at); g.sfx.play('cold', { at, volume: 0.7 }); }
}
// Someone's game says it slapped you, or (k) its bot did, or it slapped your bot. Only what can be true counts.
const KIND = /^(on)?(?:bot(\d\d?))?(touch)?$/;
function takeHit(h) {
  const g = G, K = KIND.exec(String(h.k || '')); if (!g.playing || !K || (K[1] && !K[2])) return;
  const by = !K[1] && !!K[2], b = K[1] ? g.crew.find(x => x.i === +K[2]) : null, o = g.others.get(by ? h.from + BOT + +K[2] : h.from), t = now(), q = (b || g).run.pos, m = (b || g).area; if (!o || (K[1] && !b) || h.m !== m || !isGlove(h.g)) return;
  if (b ? b.dead || b.away || b.o.data.ice > t || t - b.o.since < NEW : g.frozen > t || g.going || g.dead || g.area === 'lobby' || t - g.inAt < NEW || (g.tour && !g.tour.on) || spectating()) return;
  if (m === 'bots' && placeOf(o.data) !== placeOf(den(b || g))) return;   // (somebody else's BOT MODE)
  const real = by ? o.data.glove : gloveIn(m, isGlove(o.data.glove) && has(h.from, o.data.glove) ? o.data.glove : 'default'), id = real === 'overkill' && o.data.out > t ? 'default' : h.g === real ? real : 'default'; if (id === 'spectator') return;
  if (![h.x, h.z, h.dx, h.dz].every(Number.isFinite) || Math.hypot(h.x - q.x, h.z - q.z) > REACH.far + 8) return;
  const s = o.track.last; if (!s || s.m !== m || Math.hypot(h.x - s.x, h.z - s.z) > 30) return;   // (they aren't here, or not where they say)
  if (o.stiff > t && t - o.stiffAt > 250) return; const back = (b ? b.held : held()) === 'underkill'; if (id === 'underkill' || back) { o.stiffAt = t; o.stiff = t + (id === 'underkill' ? FROZEN - 500 : 600); }   // (they have to be frozen, or in the air, right now)
  const who = o.uid + (b ? '>' + b.i : ''), was = g.lastHitBy.get(who) || 0; if (now() - was < waitOf(id) - 150) return; g.lastHitBy.set(who, now());
  const l = Math.hypot(h.dx, h.dz) || 1, dx = h.dx / l, dz = h.dz / l, L = launch(GLOVE[id].power), at = { x: q.x - dx * 0.7, y: q.y + 3.4, z: q.z - dz * 0.7 };
  if (b) { if (m === g.area) { impact(at, dx, dz, id, o.data.fx); b.o.p.freeze = o.p.freeze = FREEZE; b.o.trailPower = Math.abs(GLOVE[id].power); b.o.p.spin = dx > 0 ? 1 : -1; } botHit(b, id, dx, dz); return; }
  if (!by && g.area !== 'bots') { g.net.ok(h.from); g.got[h.from] = (g.got[h.from] || 0) + 1; g.gotIn = g.area; } endEmote();   // (a bot's slaps count for nobody, and nothing counts in BOT MODE)
  impact(at, dx, dz, id, o.data.fx); kick(dx, dz, 1.5); g.hold = FREEZE; g.p.freeze = FREEZE; o.p.freeze = FREEZE; g.p.spin = Math.random() < 0.5 ? -1 : 1; g.strikes.length = 0;
  if (id === 'frostbite') { g.run.slow = COLD.ms / 1000; if (held() === 'overkill') { putOut(); if (!by && g.area !== 'bots' && !g.toldCold.has(h.from)) { g.colds.add(h.from); setTimeout(() => { if (G === g) sync(); }, 60); } } }   // (the server hears it at once: their badge)
  if (knocksOut(id)) { g.hp = 0; g.dead = now() + outFor(id); g.p.gold(id === 'flex'); }
  g.run.launch(dx, dz, L.up, L.out); startTrail(g, g.p.root, GLOVE[id].power);
  g.sendSoon = true; g.wasHit = now(); show(true); return true;
}
// ---------------- frozen ----------------
// Cold Touch: UNDERKILL freezes itself when it slaps someone, and nobody can slap it until it thaws.
function freeze() {
  const g = G; g.frozen = now() + FROZEN; g.strikes.length = 0; g.again = false; g.aim = g.run.dash = null; endEmote(); ghostOff(); g.p.ice(true); icy(chest(g.run.pos), true); g.root.classList.add('sf-iced');
  g.net.update({ ice: Math.round(g.frozen) }); g.sendSoon = true; show(true);
}
function thaw(quiet) { const g = G; if (!g.frozen) return; g.frozen = 0; g.p.ice(false); g.root.classList.remove('sf-iced'); if (!quiet) icy(chest(g.run.pos), false); g.net.update({ ice: null }); show(true); }
// Whoever slaps UNDERKILL is thrown back, and their OVERKILL goes out: you, or your bot (b).
function bounce(dx, dz, b) {
  const g = G, L = launch(BACK), q = (b || g).run.pos; if ((b || g).area === g.area) { g.fx.snow(chest(q)); g.sfx.play('cold', { at: q, volume: 0.7 }); }
  if (b) { if (b.held === 'overkill') botOut(b); b.knock(dx, dz, L); b.o.trailPower = BACK; b.o.p.spin = 1; return; }
  if (held() === 'overkill') putOut(); g.strikes.length = 0; g.again = false; g.aim = null; endEmote(); g.p.spin = Math.random() < 0.5 ? -1 : 1; g.run.launch(dx, dz, L.up, L.out); startTrail(g, g.p.root, BACK); g.sendSoon = true;
}
function icy(at, on) { const g = G; if (on) { g.fx.snow(at); g.sfx.play('cold', { at }); } else { g.fx.shatter(at); g.sfx.play('shatter', { at }); } }

// ---------------- bots ----------------
// A bot runs in one player's game (bot.js, g.crew): the Owner's in theirs, BOT MODE's in that of whoever has opened it. In the
// others' games the Owner's are there once Frixion's server says so (sync: bots), and what a bot does is checked like a
// player's (takeHit). Slaps by them and on them count for nobody.
const inMode = b => b.i >= BOTS.own, den = b => ({ m: b.area, room: b.room }), botName = i => (i >= BOTS.own ? `Bot ${i - BOTS.own + 1}` : i ? `Bot ${i + 1}` : 'Bot');
const tellBot = b => { if (inMode(b) ? G.telling : G.crewTold === 2) G.net.update({ ['b' + b.i]: botWord(b.o.data) }); };   // (alone nobody has to know: roomTick, tellCrew)
function recruit(M, i, glove, area, spot) {
  const g = G, w = g.world.get(area), here = () => b.area === g.area, tell = f => g.net.fx({ ...f, b: i + 1 }, den(b)), at = () => chest(b.run.pos), play = (n, o) => { if (here()) g.sfx.play(n, { at: b.run.pos, ...o }); };
  const b = M.createBot({
    now, under: (p, v) => g.world.under(p, v), above: (v, p) => g.world.above(v, p),
    swing() { b.o.p.slap(); if (b.o.here) play('whiff', { volume: 0.4 }); if (!b.ghost) tell({ k: 'swing' }); },
    land(p, id, dx, dz, touch) {
      if (p.o) { land(p.o, id, dx, dz, touch, b); return; } const q = g.run.pos, f = v => +v.toFixed(2), at = [f(q.x), f(q.y + 3.4), f(q.z)], back = held() === 'underkill';   // (you)
      if (!takeHit({ from: g.me.uid, g: id, m: b.area, dx, dz, x: b.run.pos.x, z: b.run.pos.z, k: 'bot' + i + (touch ? 'touch' : '') })) return;
      tell({ k: 'slap', v: g.me.uid, g: id, x: at[0], y: at[1], z: at[2], dx: f(dx), dz: f(dz) }); if (back) bounce(-dx, -dz, b); if (id === 'underkill') iceBot(b);
    },
    dash(x, z) { const q = b.run.pos; if (here()) blast({ x: q.x - x, y: q.y + 2.2, z: q.z - z }, x, z, false); tell({ k: 'dash', dx: +x.toFixed(2), dz: +z.toFixed(2), i: 0 }); },
    ghost(on) { b.o.data.ghost = on; if (here()) g.fx[on ? 'vanish' : 'appear'](at()); play(on ? 'ghostin' : 'ghostout', { volume: 0.5 }); tellBot(b); tell({ k: on ? 'vanish' : 'appear' }); },
    gone() { stopTrail(b.o); },
    back() {
      Object.assign(b.o, { gone: false, downUntil: 0, goldUntil: 0, cold: 0, stiff: 0, since: now() }); if (here()) { g.fx.spawn(b.run.pos); play('spawn', { volume: 0.4 }); } if (!inMode(b) && !b.o.data.ice && !b.outUntil) return;
      b.outUntil = b.o.data.out = b.o.data.ice = 0; if (inMode(b)) { b.wear(botGlove(Math.random())); b.o.data.glove = b.glove; b.o.p.hand.set(b.glove); } if (b.glove === 'overkill') b.o.p.hand.lit(true); tellBot(b);   // (in BOT MODE with another glove each time)
    },
  });
  Object.assign(b, { i, area, room: area === 'bots' ? g.room : '', glove, keen: inMode({ i }) && i % 2 ? 0.45 : 0 }); b.put(spot || (!inMode(b) && beside(area, w)) || openSpawn(w, inMode(b) && i < BOTS.own + 3), NEW);   // (keen: every second bot of BOT MODE goes for players rather than for other bots)
  b.o = addBot(g.me.uid, i, { name: botName(i), glove, ...den(b), ghost: false, out: 0, ice: 0 }, b); g.crew.push(b); if (here() && g.veil.is < 0.5) { g.fx.spawn(b.run.pos); play('spawn', { volume: 0.6 }); } tellBot(b); return b;
}
// they go
function dismiss(list) { const g = G, part = {}; if (!list.length) return; g.crew = g.crew.filter(b => !list.includes(b)); for (const b of list) { remove(b.o.uid); if (!inMode(b) || g.telling) part['b' + b.i] = null; } if (Object.keys(part).length) g.net.update(part); show(true); }
// a free spot a few steps in front of you, where you see it come
function beside(area, w) {
  const g = G, q = g.run.pos; if (g.area !== area || !g.run.ground) return null;
  for (const d of [13, 9, 17, 6]) for (const a of [0, 0.4, -0.4, 0.9, -0.9, 1.6, -1.6, 3.1]) { const y = g.cam.yaw + Math.PI + a, x = q.x + Math.sin(y) * d, z = q.z + Math.cos(y) * d, f = w.walk.floor(x, q.y + 2, z, 1), s = { x, y: f, z }; if (Math.abs(f - q.y) > 3.5 || g.crew.some(b => b.area === area && Math.hypot(b.run.pos.x - x, b.run.pos.z - z) < 3.5) || w.walk.slide(s, { x, y: f, z }, { r: 1.2, h: 5, step: 0.6, lift: false, rise: false }).wall) continue; return { x, y: f + 0.05, z, ry: y + Math.PI }; }
  return null;
}
// one of the spots people come in at where no bot is
function openSpawn(w, close) { const g = G, L = w.place.spawns, ok = L.filter(s => !g.crew.some(b => g.world.get(b.area) === w && Math.hypot(b.run.pos.x - s.x, b.run.pos.z - s.z) < 9) && (g.world.place !== w.place || Math.hypot(g.run.pos.x - s.x, g.run.pos.z - s.z) > 12)), l = ok.length ? ok : L, far = s => Math.hypot(g.run.pos.x - s.x, g.run.pos.z - s.z); return close ? [...l].sort((a, b) => far(a) - far(b))[0] : l[Math.floor(Math.random() * l.length)]; }
function addBot(owner, i, data, mine) {
  const g = G, uid = owner + BOT + i, o = { uid, bot: owner, i, mine: mine || null, data, p: createPerson(g.scene, { name: data.name, glove: data.glove, still: g.still, low: isLow(g.settings.graphics) }), track: mine ? mine.track : createTrack(), m: mine ? data.m : '', here: false, speed: 0, stride: 0, since: now(), area: placeOf(data) };
  g.others.set(uid, o); import('./bot.js').then(M => { if (G === g && g.others.get(uid) === o) o.turn = M.doll(o.p, g.still, i); }, () => {}); return o;
}
// The bots somebody says they have: the Owner's are there if the server says so too, those of BOT MODE for whoever is in there with them.
function botsFrom(uid, d) {
  const g = G, real = g.bots[uid] || [], here = new Set();
  for (const b of d ? botsOf(d) : []) {
    if (!isGlove(b.glove) || b.glove === 'spectator' || !['normal', 'solo', 'bots'].includes(b.m)) continue;
    if (b.m === 'bots' ? b.i < BOTS.own || b.i >= BOTS.own + BOTS.n || d.m !== 'bots' || d.nap || placeOf(b) !== placeOf(den(g)) : b.i >= BOTS.own || real[b.i] !== b.glove) continue;
    const id = uid + BOT + b.i, data = { ...b, name: botName(b.i) }, q = g.others.get(id) || addBot(uid, b.i, data), at = placeOf(data); here.add(id); if (q.area !== at) { q.area = at; q.since = now(); q.gone = false; q.track.clear(); }
    if (q.data.glove !== data.glove) q.since = Math.max(q.since, now() - NEW + 500); q.data = data; q.p.hand.set(b.glove); if (b.glove === 'overkill') q.p.hand.lit(!(b.out > now()));
  }
  for (const o of [...g.others.values()]) if (o.bot === uid && !o.mine && !here.has(o.uid)) remove(o.uid);
}
function botHit(b, id, dx, dz) {   // yours was slapped
  if (!G.crew.includes(b) || b.dead || b.away || b.o.data.ice > now()) return;
  if (id === 'frostbite') { b.run.slow = COLD.ms / 1000; b.o.cold = now() + COLD.ms; if (b.held === 'overkill') botOut(b); }
  if (id === 'flex') b.o.goldUntil = now() + outFor(id) + 600; b.hit(id, dx, dz); G.sendSoon = true;
}
function botOut(b) { const g = G; b.outUntil = b.o.data.out = Math.round(now() + COLD.out); b.o.p.hand.lit(false); if (b.area === g.area) { g.fx.out(chest(b.run.pos)); g.sfx.play('out', { at: b.run.pos }); } tellBot(b); g.net.fx({ k: 'out', b: b.i + 1 }, den(b)); }
function iceBot(b) { b.freeze(b.o.data.ice = Math.round(now() + FROZEN)); tellBot(b); }
function botsTick(dt, t, ms) {
  const g = G; if (!g.crew.length) return; const lists = new Map(), moved = new Set();
  for (const b of g.crew) {
    const w = g.world.get(b.area); if (!w) continue; const first = !moved.has(w); if (first) { moved.add(w); g.world.tickAt(b.area, t); }
    let list = lists.get(b.area); if (!list) lists.set(b.area, list = whoIsIn(b.area, w, dt, ms));
    b.o.m = b.area; b.tick(dt, t, w, list.filter(p => p.id !== b.o.uid), first); if (b.outUntil && now() > b.outUntil) { b.outUntil = b.o.data.out = 0; b.o.p.hand.lit(true); tellBot(b); }
    if (b.o.data.ice && now() > b.o.data.ice) { b.o.data.ice = 0; tellBot(b); }
  }
  if (g.sideways || (g.tour && !g.tour.on)) g.net.sendPos(null, false, crewAt());   // (you aren't sent then: you)
}
const crewAt = () => G.crew.map(b => { const v = b.at(); return v && { ...v, i: b.i, room: b.room }; }).filter(Boolean);
// Everyone a bot can go after there: the players, and in BOT MODE the other bots too.
function whoIsIn(area, w, dt, ms) {
  const g = G, same = area === g.area, list = [];
  if (same && !g.going && !g.dead && !g.frozen && now() - g.inAt > NEW && !spectating()) { const { pos: q, vel: v, act } = g.run; list.push({ id: g.me.uid, x: q.x, y: q.y, z: q.z, vx: v.x, vz: v.z, act, hidden: g.ghost }); }
  for (const o of g.others.values()) {
    if (o.bot ? area !== 'bots' || !o.mine || !inMode(o.mine) || o.mine.dead : o.m !== area || o.data.m !== area) continue; if (!o.track.last || o.gone || (same && !o.near)) continue; const s = o.track.out;
    if (!same) { o.track.update(dt, ms, (x, y, z) => w.walk.floor(x, y, z)); if (s.y < (w.place.kill ?? -70) + 4) { o.gone = true; o.track.clear(); continue; } }
    if (open2(o) && (o.mine || ms - (o.heard || 0) < 8000)) list.push({ id: o.uid, o, x: s.x, y: s.y, z: s.z, vx: s.vx, vz: s.vz, act: s.a, hidden: !!o.data.ghost });   // (someone who hasn't been heard of for a while is away)
  }
  return list;
}
// The Owner's: n more of them with this glove ('random': each with another one), beside them or in the Normal Arena.
const gloves10 = more => Array.from({ length: BOTS.own }, (_, i) => { const b = more.find(x => x.i === i) || G.crew.find(x => x.i === i); return b ? b.glove : null; });
async function summon(glove, n = 1) {
  const g = G, free = Array.from({ length: BOTS.own }, (_, i) => i).filter(i => !g.crew.some(b => b.i === i)).slice(0, n); if (!free.length) throw new Error(`You can have ${BOTS.own} bots at the same time.`);
  const add = free.map(i => ({ i, glove: glove === 'random' ? botGlove(Math.random()) : glove })), area = g.area === 'solo' ? 'solo' : 'normal';
  if (g.net.alone) g.crewTold = 0; else { await ask('owner', { what: 'bots', bots: gloves10(add) }); g.crewTold = 2; } const [M] = await Promise.all([import('./bot.js'), g.world.load(area)]);
  for (const b of add) { if (G !== g) return; if (!g.crew.some(x => x.i === b.i)) recruit(M, b.i, b.glove, area); await sleep(90); } show(true);
}
// You're alone: your bots are only in your own game. Once somebody else comes, the server hears about them, and then the others.
async function tellCrew() {
  const g = G, own = () => g.crew.filter(b => !inMode(b)); if (g.crewTold || g.net.alone || !own().length || now() < (g.crewWait || 0)) return; g.crewTold = 1;
  try { await ask('owner', { what: 'bots', bots: gloves10([]) }); if (G !== g) return; g.crewTold = 2; g.net.update(Object.fromEntries(own().map(b => ['b' + b.i, botWord(b.o.data)]))); } catch (e) { g.crewTold = 0; g.crewWait = now() + 5000; }
}
async function unsummon(i) { const g = G; dismiss(g.crew.filter(b => !inMode(b) && (i === undefined || b.i === i))); if (g.net.alone) { g.crewTold = 0; return; } await ask('owner', { what: 'bots', bots: gloves10([]) }).catch(() => {}); }   // (all of them without a number)

// ---------------- BOT MODE ----------------
// The Normal Arena full of bots, in your own game: nothing is sent while you're alone in there. When a friend comes along (the
// Join button: follow), your game tells theirs what the bots do, over the same database as everything else. Whose room it
// is runs them. While that one is away it's the first of the others by name, and the bots go on from where they were.
const roommates = () => [...G.others.values()].filter(o => !o.bot && placeOf(o.data) === placeOf(den(G)));
function hostOf() { const g = G, all = roommates().filter(o => !o.data.nap).map(o => o.uid); if (!document.hidden) all.push(g.me.uid); return all.includes(g.room) ? g.room : all.sort()[0]; }
async function fillRoom() {
  const g = G, room = g.room; if (g.filling) return; g.filling = true;
  try {
    const [M] = await Promise.all([import('./bot.js'), g.world.load('bots')]), n = g.touch || isLow(g.settings.graphics) ? BOTS.few : BOTS.n, was = g.last && now() - g.last.at < 4000 ? g.last.list : [];
    for (let i = BOTS.own; i < BOTS.own + n; i++) {
      if (G !== g || g.area !== 'bots' || g.room !== room) return; if (g.crew.some(b => b.i === i)) continue;
      const s = was.find(x => x.i === i); recruit(M, i, s ? s.glove : botGlove(Math.random()), 'bots', s); await frames(1);
    }
  } finally { g.filling = false; }
}
function roomTick() {
  const g = G; if (g.area !== 'bots' || g.going || g.tour) return; if (!botsOpen(now())) { g.ui.say('BOT MODE is over.'); go('lobby'); return; }
  const host = hostOf(), mine = g.crew.filter(inMode); if (!host) return;
  if (host !== g.me.uid) {
    dismiss(mine); g.telling = false; const list = [...g.others.values()].filter(o => o.bot === host && o.near && o.track.out.y > (g.world.place.kill ?? -70) + 40).map(({ i, data, track: { out: s } }) => ({ i, glove: data.glove, x: s.x, y: s.y + 0.1, z: s.z, ry: s.r }));
    if (list.length) g.last = { at: now(), list }; return;
  }
  if (mine.length < BOTS.few) fillRoom();
  const seen = g.net.with(den(g)); if (seen !== g.telling) { g.telling = seen; g.net.update(Object.fromEntries(mine.map(b => ['b' + b.i, seen ? botWord(b.o.data) : null]))); }
}

const relight = () => { const g = G; g.outUntil = 0; g.p.hand.lit(true); g.net.update({ out: null }); };   // (after 12 seconds, or when you died)
function putOut() { const g = G; g.outUntil = now() + COLD.out; g.p.hand.lit(false); g.sfx.play('out', { at: g.run.pos }); g.fx.out({ x: g.run.pos.x, y: g.run.pos.y + 2.4, z: g.run.pos.z }); g.net.update({ out: Math.round(now() + COLD.out) }); g.net.fx({ k: 'out' }); }
function startTrail(o, obj, pw) { stopTrail(o); o.trail = G.fx.trail(obj, Math.min(Math.abs(pw || 50), 400)); }
function stopTrail(o) { if (o.trail) { o.trail(); o.trail = null; } }

// ---------------- abilities ----------------
const waiting = () => (G.cool && G.cool.id === held() ? Math.max(0, G.cool.until - now()) : 0);
function ability() {
  const g = G, id = held(); if (g.free.on) return; if (g.gun.on) { shoot(true); return; } if (g.near && !g.near.done) { g.near.go(); return; }
  if (g.area === 'lobby' || !able()) return; if (id === 'spectator') { fly(); return; } if (GLOVE[id].passive || doused()) return;
  if (waiting()) { g.sfx.play('no', { volume: 0.5 }); return; }
  if (id === 'phantom') { if (g.ghost) ghostOff(); else ghostOn(); return; }
  if (g.run.dash) return;
  const x = -Math.sin(g.cam.yaw), z = -Math.cos(g.cam.yaw), air = !g.run.ground, q = g.run.pos; endEmote();
  g.run.blast(x, z); g.run.yaw = Math.atan2(x, z); wait(id); blast({ x: q.x - x, y: q.y + 2.2, z: q.z - z }, x, z, air); g.net.fx({ k: 'dash', dx: +x.toFixed(2), dz: +z.toFixed(2), i: air ? 1 : 0 });
}
// SPECTATOR: E lifts you off, and E again lets you down. You stay over the islands and above the clouds, and the Castle is
// within reach from every island.
function fly() {
  const g = G, p = g.run, up = !p.free; p.float(up, { x: 0, z: 0, r: 260, low: (g.world.place.kill ?? -70) + 34, high: 130 }); endEmote(); g.fx[up ? 'vanish' : 'appear'](chest(p.pos)); g.sfx.play(up ? 'ghostin' : 'ghostout', { volume: 0.5 }); g.sendSoon = true; show(true);
}
function blast(at, x, z, air) { G.fx.fart(at, { x, y: 0, z }, air ? 1.5 : 1); G.sfx.play('fart', { at, pitch: air ? 0.92 : 1 }); }
function wait(id) { const of = GLOVE[id].cooldown * 1000; G.cools[id] = { id, until: now() + of, of }; show(true); }   // (each glove has its own)
function ghostOn() {
  const g = G, at = chest(g.run.pos); g.ghost = true; g.p.ghost(true); g.fx.vanish(at); g.sfx.play('ghostin'); g.moan = g.sfx.loop('ghost', {}); g.root.classList.add('sf-ghosted'); g.net.fx({ k: 'vanish' }); g.net.update({ ghost: true }); stopTrail(g); show(true);
}
function ghostOff() {
  const g = G; if (!g.ghost) return; const at = chest(g.run.pos); g.ghost = false; g.p.ghost(false); g.fx.appear(at); g.sfx.play('ghostout'); if (g.moan) g.moan.stop(); g.moan = null; g.root.classList.remove('sf-ghosted'); g.net.update({ ghost: null }); g.net.fx({ k: 'appear' }); wait('phantom');
}
const chest = q => ({ x: q.x, y: q.y + 2.8, z: q.z });

// ---------------- coconuts, geysers, pedestals and portals ----------------
async function slapPalm(i) {
  const g = G, p = g.world.place.palms.find(x => x.i === i), s = g.palms[i], q = g.run.pos; p.shake(); g.sfx.play('palm', { at: p }); kick(Math.sin(g.run.yaw), Math.cos(g.run.yaw), 0.4); g.net.fx({ k: 'palm', i }); if (g.area === 'bots') return;   // (no coconuts in BOT MODE)
  if (now() < (s.until || 0) || s.busy) return; const full = now() - s.t >= PALMS.again;   // (when it was picked is what the players say, and only for the look: the server knows)
  if (now() - (g.nutAt || 0) < PALMS.wait) { if (full) g.ui.say(ONE_NUT); return; }
  s.busy = true;
  try { const a = await ask('nut', { palm: i }); if (G !== g) return; s.t = g.nutAt = now(); s.until = s.t + PALMS.again; s.golden = false; g.net.palm(i, a.golden); dropNut(i, a.golden, q.x, q.z); if (a.golden && API().egg) API().egg('goldencoco'); setTimeout(() => { if (G === g) g.ui.say(`${a.golden ? 'Golden coconut' : 'Coconut'}: ${a.slaps} slaps`, 'good'); }, 900); }
  catch (e) { if (G === g) { s.until = now() + 15000; if (full) g.ui.say(e.message, 'bad'); } } finally { s.busy = false; }
}
function dropNut(i, golden, x, z) {
  const g = G, P = g.world.place; if (g.area !== 'normal' || !P) return; const p = P.palms.find(k => k.i === i); if (!p) return;
  g.sfx.play('nut', { at: p }); P.dropNut(i, { golden: !!golden }, x, z); setTimeout(() => { if (G === g && g.area === 'normal') { g.sfx.play('nutopen', { at: p }); g.fx.nut({ x: p.x, y: p.y + 1, z: p.z }, !!golden); } }, 850);
}
function palmTick() {
  const P = G.world.place; if (!P.palms) return; const t = now(); if (G.area === 'bots') { for (const p of P.palms) { const s = G.palms[p.i]; if (s && s.shown !== 'none') { s.shown = 'none'; p.set('none', false, 0); } } return; }
  for (const p of P.palms) { const s = G.palms[p.i]; if (!s) continue; const k = (t - s.t) / PALMS.again, st = k >= 1 ? 'grown' : k < 0.3 ? 'none' : 'growing', key = st === 'growing' ? st + Math.floor(k * 60) : st; if (key === s.shown) continue; s.shown = key; p.set(st, false, clamp((k - 0.3) / 0.7, 0, 1)); }
}
function geysers(t) {
  const g = G, L = g.world.place.geysers; if (!L) return;
  L.forEach((v, i) => {
    const s = g.geyser[i] || (g.geyser[i] = { up: -1, said: -1 }), n = Math.floor((t - v.first) / v.every), ph = t - v.first - n * v.every, far = Math.hypot(g.run.pos.x - v.x, g.run.pos.z - v.z), at = { x: v.x, y: v.y, z: v.z };
    if (ph > v.every - 3 && s.said !== n) { s.said = n; if (far < 120) g.sfx.play('bubble', { at }); }
    if (ph >= 1.1) return; if (s.blew !== n) { s.blew = n; if (far < 160) { g.sfx.play('geyser', { at, volume: v.up > 60 ? 1 : 0.6 }); g.fx.steam(at); } }
    if (s.up !== n && far < v.r + 0.6 && g.run.pos.y - v.y < 9 && g.run.pos.y > v.y - 3 && !g.run.down && !g.run.free) { s.up = n; const a = far > 0.4 ? Math.atan2(g.run.pos.x - v.x, g.run.pos.z - v.z) : g.run.yaw; g.run.launch(Math.sin(a), Math.cos(a), v.up, v.out || 0); g.p.spin = 1; startTrail(g, g.p.root, 40); kick(0, 0, 0.8); g.sendSoon = true; }
  });
}
function pedestals() {
  const w = G.world && G.world.get('lobby'), s = G.save; if (!w || !w.place.pedestals || !s) return; const key = s.gloves.join() + G.wants; if (key === G.stood) return; G.stood = key;
  for (const p of w.place.pedestals) p.setState(p.id === G.wants ? 'worn' : s.gloves.includes(p.id) ? 'open' : 'locked');
}
// The gong in the lobby: its mallet strikes from the side you stand on. (an easter egg: 5 times within 10 seconds)
function ring(dx, dz) { const g = G, T = g.world.place.gong; T.ring(dx, dz, () => { if (G === g && g.area === 'lobby') g.sfx.play('gong', { at: T }); }); }
function gong() {
  const g = G, T = g.world.place.gong, q = g.run.pos, t = now(), l = Math.hypot(T.x - q.x, T.z - q.z) || 1, dx = +((T.x - q.x) / l).toFixed(2), dz = +((T.z - q.z) / l).toFixed(2); if (t - (g.rang || 0) < 700) return; g.rang = t;
  ring(dx, dz); g.net.fx({ k: 'target', i: T.i, dx, dz, g: 'default' }); g.rings = [...(g.rings || []).filter(x => t - x < 10000), t]; if (g.rings.length > 4) { g.rings = []; if (API().egg) API().egg('dinnerbell'); }
}
// What E does right here, with its words over the ability.
function nearby() {
  const g = G, q = g.run.pos, P = g.world.place; let near = null;
  if (P.pedestals && !g.dead) {
    let best = 5.5; for (const p of P.pedestals) { const d = Math.hypot(p.x - q.x, p.z - q.z) - (p.r || 2); if (d < best && Math.abs(p.y - q.y) < 7) { best = d; near = p; } }
    if (near) {
      const id = near.id, v = GLOVE[id], have = g.save.gloves.includes(id), left = v.cost - g.save.slaps;
      near = g.wants === id ? { key: '', text: 'Equipped', done: true } : have ? { key: 'E', text: 'Equip ' + v.name, go: () => { g.sfx.play('equip'); wear(id).catch(e => g.ui.say(e.message, 'bad')); } } : v.kind === 'paid' ? { key: 'E', text: 'Open the Shop', go: () => panel('shop') } : v.kind === 'badge' ? { key: 'E', text: 'Open Badges', go: () => panel('inventory', 'badges') }
        : { key: '', text: left > 0 ? `${left.toLocaleString('en-US')} more ${left === 1 ? 'slap' : 'slaps'}` : 'Locked', done: true };
    }
  }
  if (!near && P.gong && !g.dead && Math.hypot(P.gong.x - q.x, P.gong.z - q.z) < 8 && Math.abs(P.gong.y - q.y) < 9) near = { key: 'E', text: 'Ring the gong', go: gong };
  if (!near && P.cannon && able() && !spectating() && Math.hypot(P.cannon.x - q.x, P.cannon.z - q.z) < GUN.near && Math.abs(P.cannon.y - q.y) < 5) { const who = gunner(); near = who ? { key: '', text: `${who.data.name || who.uid} is aiming`, done: true } : { key: 'E', text: 'Aim the cannon', go: aimGun }; }
  if (g.free.on) near = { key: 'P', text: 'Leave Freecam', done: true };
  g.near = near; const key = near ? near.key + near.text : ''; if (key !== g.asked) { g.asked = key; g.ui.prompt(near ? { key: near.key, text: near.text } : null); if (g.touch) $q('.sf-b-act').classList.toggle('on', !!(near && near.key)); }
  if (P.portals && !g.going && !g.dead) for (const p of P.portals) if ((p.to !== 'bots' || botsOpen(now())) && Math.hypot(p.x - q.x, p.z - q.z) < p.r && Math.abs(p.y - q.y) < 9) { g.fx.portal(chest(q)); go(p.to, { sound: 'portal' }); break; }
}

// ---------------- the Castle's cannon ----------------
// One at a time stands at it (roster: gun, and shot: when they last fired, so everybody waits the same 10 seconds). A shot
// is one message (fx: gun), and each game sees for itself whether the ball came down on you or on one of its bots.
const samePlace = o => o.m === G.area && placeOf(o.data) === placeOf(den(G)), atGun = (o, far = 14) => { const c = G.world.place && G.world.place.cannon, l = o.track.last; return !!c && !!l && Math.hypot(l.x - c.x, l.z - c.z) < far && Math.abs(l.y - c.y) < 8; };
const gunner = () => [...G.others.values()].find(o => !o.bot && o.data.gun && samePlace(o) && atGun(o));
function aimGun() {
  const g = G; if (g.gun.on || !g.world.place.cannon || !able()) return; for (const o of g.others.values()) if (!o.bot && samePlace(o) && o.data.shot < now() + 1000) g.gun.last = Math.max(g.gun.last, o.data.shot);
  ghostOff(); endEmote(); g.strikes.length = 0; g.again = false; g.aim = g.run.dash = null; g.turn.stop(); g.keys[' '] = false; g.press = false; g.gun.take(); g.root.classList.add('sf-aiming'); g.net.update({ gun: true }); g.sendSoon = true; g.sfx.play('equip', { volume: 0.6 }); if (!g.touch) grab(); g.gunAt = now();
}
function offGun() { const g = G; if (!g.gun || !g.gun.on) return; const y = g.gun.cam.yaw; g.gun.leave(); g.cam.yaw = y; g.cam.pitch = 0.3; g.turn.stop(); g.press = false; g.keys[' '] = false; g.root.classList.remove('sf-aiming'); g.asked = null; g.ui.prompt(null); g.net.update({ gun: null }); g.sendSoon = true; if (!wants()) drop(); }
function shoot(self) {
  const g = G, s = g.gun.fire(self); if (!s) { if (!g.gun.climbing && !(g.gun.left > 0 && g.gun.left < 250)) g.sfx.play('no', { volume: 0.5 }); return; }
  g.gunAt = now(); if (self) { g.gun.from(g.run.pos); g.sfx.play('jump', { volume: 0.7 }); g.sendSoon = true; } else fired(s);
}
function fired(s) { const g = G, at = Math.round(now()); g.shotAt = s.self ? 0 : at; g.gun.shot({ by: g.me.uid, at, ...s }); g.net.update({ shot: at }); g.net.fx({ k: 'gun', x: s.x, y: s.y, z: s.z, ...(s.self ? { me: 1 } : {}) }); kick(0, 0, 0.8); if (s.self && API().egg) API().egg('humancannon'); }
// Every frame at the cannon. true: it moves you
function gunTick(dt, fx, fz) {
  const g = G, c = g.gun, p = g.run; if (!c.on) return false; const other = gunner();
  if (IN.press && !c.climbing || p.fly || p.down || g.dead || g.frozen || g.going || g.tour || (other && other.uid < g.me.uid) || now() - g.gunAt > 60000) { offGun(); IN.press = IN.jump = false; return false; }   // (away for a minute: somebody else gets a turn)
  if (fx || fz || c.cam.yaw !== g.gunYaw) { g.gunAt = now(); g.gunYaw = c.cam.yaw; } c.steer(dt, fx, fz); const at = c.flight, to = c.at;
  if (c.stand(dt, p)) {   // in the barrel: off you go
    const { v, m, yaw } = at; offGun(); fired({ x: +to.x.toFixed(1), y: +to.y.toFixed(1), z: +to.z.toFixed(1), self: true }); p.pos.set(m.x, m.y, m.z); p.vel.set(0, 0, 0); p.launch(v.x, v.z, v.y, Math.hypot(v.x, v.z), true); p.yaw = yaw; g.p.spin = 1; startTrail(g, g.p.root, 90); g.cam.was.copy(p.pos); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.32; g.sendSoon = true; return false;
  }
  const left = Math.ceil(c.left / 1000), ask = c.climbing ? [] : [...(left ? [['', `Ready in ${left}`]] : g.touch ? [] : [['Click', 'Fire'], ['E', 'Shoot yourself']]), ...(g.touch ? [] : [['Space', 'Step away']])], key = 'gun' + JSON.stringify(ask);
  if (key !== g.asked) { g.asked = key; g.near = null; g.ui.prompt(ask.length ? { keys: ask } : null); g.root.classList.toggle('sf-loaded', !left); } return true;
}
// A cannonball came down
function blasted(s) {
  const g = G, L = launch(GUN.power), v = Math.hypot(s.v.x, s.v.z) || 1, off = p => { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); return d < GUN.reach && Math.abs(p.y - s.y) < 8 ? d > 0.6 ? [dx / d, dz / d] : [s.v.x / v, s.v.z / v] : null; }, me = s.by !== g.me.uid && off(g.run.pos);
  if (me && !g.frozen && !g.dead && !g.going && !g.tour && !spectating() && now() - g.inAt > NEW) {
    ghostOff(); endEmote(); offGun(); g.strikes.length = 0; g.aim = null; g.p.spin = Math.random() < 0.5 ? -1 : 1; g.run.launch(me[0], me[1], L.up, L.out); startTrail(g, g.p.root, GUN.power); kick(me[0], me[1], 1.3); g.wasHit = now(); g.sendSoon = true;
    if (g.area !== 'bots') { g.net.ok(s.by); g.got[s.by] = (g.got[s.by] || 0) + 1; g.gotIn = g.area; }
  }
  for (const b of g.crew) { const d = placeOf(den(b)) === placeOf(den(g)) && !b.dead && !b.away && !(b.o.data.ice > now()) && now() - b.o.since > NEW && off(b.run.pos); if (!d) continue; if (s.by === g.me.uid) reached(b.o); b.knock(d[0], d[1], L); b.o.trailPower = GUN.power; b.o.p.spin = Math.random() < 0.5 ? -1 : 1; g.sendSoon = true; }
  if (s.by === g.me.uid) for (const o of g.others.values()) if (!o.mine && o.near && (o.bot ? open2(o) && off(o.track.out) : Math.hypot(o.track.out.x - s.x, o.track.out.z - s.z) < GUN.reach + 25)) reached(o);   // (a player's own game says whether it hit them, and it may already have thrown them)
}
function reached(o) { const g = G; g.slapped.set(o.uid, now()); if (o.bot && g.area === 'bots') { g.beaten++; g.ui.hit(1); show(true); } }

// ---------------- tournaments ----------------
const inTour = slot => Object.keys(G.net.tour.in).filter(k => G.net.tour.in[k] === slot && G.net.roster[k]).sort();
// Someone is on the stage while their place keeps coming and they had something under their feet a moment ago.
const there = k => { const o = G.others.get(k), n = now(); return !!o && o.m === 'stage' && !o.gone && n - (o.heard || 0) < 8000 && n - (o.stood || 0) < 9000; };
const alive = slot => inTour(slot).filter(k => G.net.tour.out[k] !== slot && (k === G.me.uid ? G.tour && G.tour.on : now() - startOf(slot) < 15000 || (G.net.roster[k].m === 'stage' && there(k))));
const standing = slot => alive(slot).filter(k => k !== G.me.uid && there(k));   // (the others you see on it: what the server is told)
async function joinTour(yes) {
  const g = G; if (g.tour) { if (!yes) leaveTour(); return; }
  const slot = slotAt(now()) + 1; if (startOf(slot) - now() > TOUR.soon) throw new Error('You can join in the last minute before it starts.');
  if (yes) { await ask('tour', { join: slot }); if (G !== g) return; g.joined = slot; g.net.tourIn(slot); g.world.load('stage').catch(() => {}); } else { g.joined = 0; g.net.tourIn(0); ask('tour', { out: slot }).catch(() => {}); }
  tourTick();
}
function tourTick() {
  const g = G, n = now(), slot = slotAt(n), left = startOf(slot + 1) - n, T = g.tour; let info = null;
  if (!T && g.joined && g.joined <= slot) {   // it starts
    const all = inTour(g.joined), s = g.joined; g.joined = 0;
    if (s === slot && all.length >= TOUR.min && n - startOf(slot) < 10000) startTour(slot, all); else { g.net.tourIn(0); if (s === slot) { g.ui.say(all.length >= TOUR.min ? 'The tournament started without you.' : 'Nobody else joined the tournament.'); ask('tour', { out: slot }).catch(() => {}); } }
  } else if (T) {
    for (const o of g.others.values()) if (o.near && o.act < 2) { const q = o.track.out; if (q.y - g.world.walk.floor(q.x, q.y + 0.5, q.z) < 3) o.stood = n; }
    const up = alive(T.slot), since = n - startOf(T.slot); if (T.left !== up.length) { T.left = up.length; T.at = n; } if (up.length === 1 && since > 12500) T.last = up[0]; info = T.over ? { phase: 'over', winner: T.winner || '', prize: prizeOf(T.slot) } : { phase: 'on', left: up.length, prize: prizeOf(T.slot), me: T.on ? 'in' : 'out' };
    if (T.on && n - T.told > 10000) { T.told = n; ask('tour', { here: T.slot, up: standing(T.slot) }).catch(() => {}); }
    if (T.on && !T.over && up.length === 1 && since > 12500 && n > (T.next || 0)) { T.next = n + 3500; claim(T); }
    // You're out and watch: the last one left has won if they're still there two seconds later, or went home without falling. (The last two often fall together: then nobody has.)
    if (!T.on && !T.over && ((up.length < 2 && n - T.at > 2000 && (!up.length || since > 13500)) || since > TOUR.max + 5000)) { const w = T.last && g.net.tour.out[T.last] !== T.slot ? T.last : ''; T.over = true; T.winner = w && ((g.net.roster[w] || {}).name || w); setTimeout(() => { if (G === g && g.tour === T) leaveTour(); }, 3500); }
  } else if (left <= TOUR.soon && left > 0) {
    info = { phase: 'soon', startsAt: startOf(slot + 1), prize: prizeOf(slot + 1), joined: inTour(slot + 1).length, me: g.joined === slot + 1 ? 'in' : 'none' };
    const s = Math.ceil(left / 1000); if (g.net && g.soon !== slot + 1 && s > 3) { g.soon = slot + 1; news(`A tournament starts in ${s > 55 ? '1 minute' : s + ' seconds'}. Prize: ${info.prize.slaps} Slaps and ${info.prize.shards} Shards.`, '#FFD54F'); }
    if (g.joined && s <= 5 && s !== g.ticked) { g.ticked = s; g.sfx.play('tick'); }
  }
  g.ui.tour(info);
}
function startTour(slot, all) {
  const g = G; g.tour = { slot, on: true, of: all.length, told: now() - 7000, over: false }; g.sfx.play('horn'); g.world.load('stage').then(w => {
    if (G !== g || !g.tour) return; const s = w.place.spawns, wasGoing = g.going; g.going = false; if (wasGoing) g.veil.is = 1; go('stage', { spot: s[Math.max(0, all.indexOf(g.me.uid)) * Math.max(1, Math.floor(s.length / all.length)) % s.length] });
  }, () => { if (G === g) leaveTour(); });
}
async function claim(T) {
  const g = G; try { const a = await ask('tour', { won: T.slot }); if (G !== g || g.tour !== T) return; T.over = true; T.winner = g.me.name; if (!T.on) g.net.tourOut(0); g.net.update({ won: T.slot }); wonBy(g.me.name, T.slot); const p = a.prize || prizeOf(T.slot); g.sfx.music('win'); g.sfx.play('win'); g.fx.win(chest(g.run.pos)); g.ui.say(`You won ${p.slaps} Slaps and ${p.shards} Shards.`, 'good'); setTimeout(() => { if (G === g && g.tour === T) leaveTour(); }, 6000); } catch (e) {}   // (not yet: asked again in a moment)
}
function out() {   // you fell: you watch the rest from above
  const g = G, T = g.tour; if (T.over) { leaveTour(); return; } T.on = false; g.net.tourOut(T.slot); g.net.hidePos(); g.p.root.visible = false; stopTrail(g); g.sfx.play('lose'); ask('tour', { out: T.slot, up: standing(T.slot) }).catch(() => {}); g.veil.to = 0; g.cam.yaw = 0.6; tourTick();
}
function leaveTour() {
  const g = G, T = g.tour; if (!T) return; g.tour = null; if (T.on && !T.over) { g.net.tourOut(T.slot); ask('tour', { out: T.slot, up: standing(T.slot) }).catch(() => {}); } g.net.tourIn(0); const w = g.world.get('stage'); if (w) w.place.round(0, null); g.p.root.visible = true; g.going = false; go('lobby'); tourTick();
}

// ---------------- keys, mouse and touch ----------------
function input() {
  const g = G, k = g.keys, cvs = $q('.sf-canvas'); g.touch = isTouch();
  if (document.activeElement && document.activeElement.blur && !g.root.contains(document.activeElement)) document.activeElement.blur();
  const typing = e => e.target instanceof Element && g.root.contains(e.target) && !!e.target.closest('textarea, select, input:not([type=range]):not([type=checkbox]):not([type=button])');
  const NAME = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: ' ' }, name = e => (e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : NAME[e.code] || (e.key || '').toLowerCase());
  on(window, 'keydown', e => {
    if (over() || document.querySelector('#card-pay-modal:not(.hidden), #confirm-modal:not(.hidden)')) return;   // (one of Frixion's own windows is open over the game)
    if (typing(e) || typingOver(e, g.root) || e.ctrlKey || e.metaKey || e.altKey) return; const key = name(e), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'Backquote') { if (g.playing && !e.repeat) { if (g.gun.on) offGun(); if (g.ui.name === 'inventory') g.ui.close(); else { g.ui.close(); g.ui.open('inventory'); } } eat(); return; }   // (the key of the backpack in Roblox, again: it closes)
    if (g.ui.isOpen && (!['w', 'a', 's', 'd', ' '].includes(key) || (e.key.startsWith('Arrow') && e.target.type === 'range') || (key === ' ' && g.ui.tabbed))) return;   // (you can walk while a menu is open; the other keys are the menu's: ui.js)
    if (key === 'escape') { if (g.gun.on) offGun(); else if (ringOpen()) closeRing(); else if ($q('.sfu-drop:not([hidden])')) return; e.stopImmediatePropagation(); return; }
    if (!g.playing) return; wake();
    if (key === '.' || (ringOpen() && g.ring.key(e))) { if (key === '.' && !e.repeat) toggleRing(); eat(); return; }
    if (key === '/') { eat(); g.chat.focus(); return; }
    if (key === 'p') { if (!e.repeat) freecam(); eat(); return; }
    if (!['w', 'a', 's', 'd', ' ', 'e', 'shift'].includes(key) && !(key === 'q' && g.free.on)) return;
    if (!e.repeat && !g.free.on) { if (key === ' ') g.press = true; if (key === 'e') ability(); if (key === 'shift' && !g.touch && g.settings.shiftLock) setLock(!g.lock); }
    k[key] = true; g.auto.key(key); if (key !== 'shift') grab(); eat();
  }, true);
  on(window, 'keyup', e => { k[name(e)] = false; }, true);
  on(window, 'blur', () => { for (const x in k) k[x] = false; g.turning = false; });
  on(cvs, 'mousedown', e => {
    if (!g.playing) return; wake(); g.lockFree = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (e.button === 2) g.turning = true; grab(); if (e.button === 0) slap();
  });
  on(window, 'mouseup', e => { if (e.button === 2) g.turning = false; if (!wants()) drop(); });
  on(window, 'mousemove', e => {
    g.mouse = { x: e.clientX }; const held = document.pointerLockElement === cvs; if (!g.playing || ringOpen() || over() || !(g.turning || !g.ui.isOpen && (g.lock || held || g.gun.on))) return;
    if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return;   // (Windows sometimes reports one huge jump)
    g.turn.mouse(e, TURN * g.settings.camera * (g.gun.on ? 0.45 : 1));
  });
  // Lost the mouse without letting go of it ourselves: that was Esc, so Shift Lock is off. Switching to another window
  // leaves it on, and the next click or key takes the mouse back.
  on(document, 'pointerlockchange', () => { if (document.pointerLockElement === cvs) { g.locked = true; if (!wants()) drop(); return; } if (!g.locked) return; g.locked = false; if (now() - (g.dropped || 0) < 600 || !document.hasFocus() || over()) return; if (g.gun.on) offGun(); else if (g.lock && !g.free.on) setLock(false); else g.lockFree = true; });
  on(document, 'visibilitychange', () => { if (g.net && g.area === 'bots') g.net.update({ nap: document.hidden || null }); });   // (somebody else runs the bots until you're back: hostOf)
  on(cvs, 'contextmenu', e => e.preventDefault());
  on(cvs, 'wheel', e => { if (g.free.on) g.free.wheel(Math.sign(e.deltaY)); else g.cam.zoom = clamp(g.cam.zoom + Math.sign(e.deltaY) * 2.5, 7, 42); e.preventDefault(); }, { passive: false });
  if (g.touch) touch(cvs);
}
const look = (x, y, s) => { if (G.gun.on) s *= 0.5; G.turn.add(x * s * G.settings.camera, y * s * G.settings.camera); };   // (a finger)
// a stick on the left, the buttons on the right, a finger anywhere else turns the camera, two zoom
function touch(cvs) {
  const g = G; g.root.classList.add('sf-touch'); $q('.sf-pad').classList.remove('hidden'); const st = $q('.sf-stick'), knob = $q('i', st); let sid = null, tid = null, last = null, pinch = null;
  const push = t => { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } g.joy = m < 0.12 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const free = e => [...e.touches].filter(t => t.target === cvs), apart = l => Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY), turns = t => { tid = t.identifier; last = { x: t.clientX, y: t.clientY }; };   // (free: the fingers on the picture itself)
  on(st, 'touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; push(t); wake(); e.preventDefault(); }, { passive: false });
  on(window, 'touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === sid) push(t); else if (t.identifier === tid && last) { if (!pinch) look(t.clientX - last.x, (t.clientY - last.y) * 0.85, 0.0062); last = { x: t.clientX, y: t.clientY }; }
    const l = pinch && !g.free.on && free(e); if (l && l.length > 1) g.cam.zoom = clamp(pinch.zoom * pinch.d / Math.max(20, apart(l)), 7, 42);
  }, { passive: true });
  on(cvs, 'touchstart', e => {
    wake(); full(); const l = free(e); if (l.length > 1) pinch = { d: apart(l), zoom: g.cam.zoom }; else turns(e.changedTouches[0]);
  }, { passive: true });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; g.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === tid) { tid = null; last = null; } } const l = free(e); if (l.length < 2) pinch = null; if (l.length === 1 && tid === null) turns(l[0]); };   // (the finger left over after a pinch turns the camera)
  on(window, 'touchend', end); on(window, 'touchcancel', end); on(window, 'touchend', wake);   // (only when a finger lifts does a phone let the sound start, or go on after a call)
  const key = (s, down, up) => { const b = $q(s); on(b, 'touchstart', e => { e.preventDefault(); wake(); b.classList.add('down'); if (g.playing) down(); }, { passive: false }); const off = () => { b.classList.remove('down'); if (up) up(); }; on(b, 'touchend', off); on(b, 'touchcancel', off); };
  key('.sf-b-slap', slap); key('.sf-b-act', ability); key('.sf-b-jump', () => { g.auto.key(' '); g.press = !g.free.on; g.keys[' '] = true; }, () => { g.keys[' '] = false; }); key('.sf-b-down', () => { g.keys.q = true; }, () => { g.keys.q = false; });
}
function full() { const g = G, el = document.documentElement; if (g.asked1 || !el.requestFullscreen || document.fullscreenElement) return; g.asked1 = true; el.requestFullscreen({ navigationUI: 'hide' }).then(() => { g.wentFull = true; return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {}); }
const wake = () => { G.sfx.resume(); G.lastInput = now(); };
// The mouse is held in the middle of the screen in Shift Lock and while the right button turns the camera. Browsers only
// allow it soon after a click or a key, and Shift alone doesn't count, so the next one asks again (and the loop, now and then).
const over = () => document.body.classList.contains('ov-open');   // (Frixion's overlay is open: it has the keys and the mouse)
const wants = () => !!(G && G.playing && !G.touch && !G.ui.isOpen && !ringOpen() && !G.lockFree && (G.lock || G.turning || G.gun.on || G.free.on) && !over());
function grab() { const c = $q('.sf-canvas'); if (!wants() || !c.requestPointerLock || document.pointerLockElement === c) return; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function drop() { if (document.pointerLockElement) { G.dropped = now(); document.exitPointerLock(); } }
function setLock(v) { const g = G; g.lock = v; g.lockFree = false; $q('.sf-lock').classList.toggle('hidden', !v); if (v) grab(); else if (!wants()) drop(); }
function mouseTick(dt) {   // (where the mouse can't be held at all, the camera turns while it's against the side of the screen)
  const g = G, n = now(); if (!wants() || document.pointerLockElement === $q('.sf-canvas')) return;
  if (n > (g.lockTry || 0) && document.hasFocus()) { g.lockTry = n + 1200; grab(); }
  if ((g.lock || g.gun.on) && g.mouse) (g.gun.on ? g.gun.cam : g.cam).yaw += (g.mouse.x <= 3 ? 1 : g.mouse.x >= g.w - 4 ? -1 : 0) * dt * 2.8;
}

// ---------------- the camera ----------------
// Right behind you, exactly, with only the zoom easing. While you're thrown it stays behind a little, so you see yourself
// go. Walls bring it closer, and it starts coming closer before they do, so it never jumps.
const D = new THREE.Vector3(), AT = new THREE.Vector3(), OFF = new THREE.Vector3(), W = new THREE.Vector3();
// x towards 0 without a jump in its speed (a spring that doesn't swing), exact for any length of frame. S: [how far, how fast]
const ease = (S, w, dt) => { const e = Math.exp(-w * dt), u = (S[1] + w * S[0]) * dt; S[0] = (S[0] + u) * e; S[1] = (S[1] - w * u) * e; return S[0]; };
function camera(dt) {
  const g = G, c = g.cam, cam = g.camera, p = g.run, flying = !!p.fly || g.dead > 0;
  c.dist += (c.zoom - c.dist) * (1 - Math.exp(-dt * 16)); c.bend = (c.bend || 0) + ((p.fly ? 1 : p.dash ? 0.5 : 0) - (c.bend || 0)) * (1 - Math.exp(-dt * 5));
  c.rush += (clamp(Math.hypot(p.vel.x, p.vel.y * 0.6, p.vel.z) / 7, 3, 13) - c.rush) * (1 - Math.exp(-dt * 8)); const fov = 70 + (g.still || g.free.on ? 0 : c.bend * c.rush); if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  D.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch));
  if (g.tour && !g.tour.on) { if (!g.still) c.yaw += dt * 0.05; D.set(Math.sin(c.yaw) * 0.75, 0.66, Math.cos(c.yaw) * 0.75); cam.position.copy(D).multiplyScalar(118); cam.lookAt(0, -6, 0); return; }
  W.copy(p.pos).sub(c.was); c.was.copy(p.pos); c.tow = flying ? 1 : c.tow * Math.exp(-dt * 6); if (!flying && !c.flew) W.y = 0; c.flew = flying; if (c.tow > 0.01 && W.length() < 20) c.off.addScaledVector(W, -c.tow); c.off.multiplyScalar(Math.exp(-dt * (10 - 3 * c.tow))); if (c.off.length() > 14) c.off.setLength(14);
  const walk = g.world.walk; AT.set(p.pos.x, p.pos.y + 4.4 + p.camLag, p.pos.z);
  OFF.copy(c.off); const near = OFF.dot(D); if (near < 0) OFF.addScaledVector(D, -near - 4 * Math.tanh(-near / 4));   // (thrown at the camera: it backs away in time)
  const l = OFF.length(); if (l > 0.01) { W.copy(OFF).divideScalar(l); AT.addScaledVector(W, Math.min(l, Math.max(0, walk.ray(AT, W, l + 0.6) - 0.6))); }
  { W.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); const to = g.lock && c.dist > 4 ? clamp((walk.ray(AT, W, 4) - 0.6) * 0.5, 0, 1.75) : 0; c.side += (to - c.side) * (1 - Math.exp(-dt * 14)); if (c.side > 0.001) AT.addScaledVector(W, c.side); }
  let reach = walk.ray(AT, D, c.dist);
  for (const a of [-0.3, -0.15, 0.15, 0.3]) { W.set(Math.sin(c.yaw + a) * Math.cos(c.pitch), D.y, Math.cos(c.yaw + a) * Math.cos(c.pitch)); const r = walk.ray(AT, W, c.dist); reach = Math.min(reach, r + (c.dist - r) * Math.min(1, Math.abs(a) / 0.34)); }
  { const from = c.base ?? reach; if (reach < from) { c.base = reach; c.out[1] = 0; } else { c.out[0] = from - reach; c.base = reach + ease(c.out, 11, dt); }   // (out again softly)
    c.pop[0] += Math.max(0, from - c.base - 30 * dt); c.see = Math.min(c.dist, c.base + ease(c.pop, 28, dt)); }   // (what comes between you and the camera at once brings it in within a tenth of a second, not in one frame)
  cam.position.copy(AT).addScaledVector(D, Math.max(1, c.see - 0.4)); const low = walk.land.ground(cam.position.x, cam.position.z) + 0.6 - cam.position.y; c.lift += ((low > 0 && low < 4 ? low : 0) - c.lift) * (1 - Math.exp(-dt * 14)); cam.position.y += c.lift;
  cam.lookAt(AT); clearView(cam, walk.ray, cam.position.distanceTo(AT));
  if (c.kp || c.kr) {   // a hit pushes the camera and it swings back
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { const h = Math.min(left, 0.008); c.vp += (-c.kp * 420 - c.vp * 26) * h; c.vr += (-c.kr * 420 - c.vr * 26) * h; c.kp += c.vp * h; c.kr += c.vr * h; }
    if (Math.abs(c.kp) + Math.abs(c.kr) + Math.abs(c.vp) + Math.abs(c.vr) < 0.002) c.kp = c.kr = c.vp = c.vr = 0; cam.rotateX(c.kp); cam.rotateZ(c.kr);
  }
}
function kick(dx, dz, k) { const g = G, c = g.cam; if (g.still || !g.settings.shake || !shakeWanted()) return; const side = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw), ahead = -dx * Math.sin(c.yaw) - dz * Math.cos(c.yaw); c.vp -= (0.55 + 0.35 * Math.abs(ahead)) * k; c.vr -= side * 1.1 * k; c.kp ||= 1e-5; }

// ---------------- the loop ----------------
const ENV = { camPos: null, focus: null, now: 0 }, IN = { x: 0, z: 0, jump: false, press: false, face: null };
function loop(at) {   // at: the time this picture is for. (A clock read in here says when the computer got to it.) The server's clock comes in whole milliseconds, so it's followed softly.
  const g = G; if (!g) return; g.raf = requestAnimationFrame(loop);
  const raw = Math.max(0, at - g.at) / 1000, dt = Math.min(raw, 0.25), off = now() - at; g.at = at; g.clock = Math.abs(off - g.clock) < 200 ? g.clock + (off - g.clock) * 0.02 : off; const ms = at + g.clock, t = placeTime(ms); if (!g.world.place) { veil(dt); return; }   // (everything is being built again)
  adapt(raw); if (g.free.on && g.dead) g.free.stop(); if (g.free.on) { g.turn.tick(dt, g.free, FLOOR, ROOF); g.free.move(dt, g.keys, g.joy, !!(g.chat && g.chat.typing) || over()); } else if (g.gun.on) g.turn.tick(dt, g.gun.cam, 0.27, 1.02); else g.turn.tick(dt, g.cam, -1.15, 1.35);
  g.world.tick(t, g.run.on, g.run.pos);
  if (g.playing) botsTick(dt, t, ms); if (!g.sideways) you(dt, t);
  everyone(dt, t, ms); g.gun.tick(dt, ms); mouseTick(dt); camera(dt); g.gun.view(dt, g.camera); freeView(dt);
  ENV.camPos = g.camera.position; ENV.focus = g.tour && !g.tour.on ? W.set(0, 0, 0) : g.free.focus(g.run.pos); ENV.now = ms;
  g.world.update(dt, t, ENV); g.sky.update(dt, t, ENV); g.fx.update(dt, t, g.camera);
  g.camera.getWorldDirection(D); g.sfx.listen(g.camera.position, D); bubbles();
  veil(dt); g.gl.render(g.scene, g.camera);
}
function you(dt, t) {
  const g = G, p = g.run, { keys: k, joy } = g.auto.on ? g.auto.hold(dt, g.cam.yaw) : g.free.on ? REST : g, f = Math.min(g.hold, dt), md = dt - f; g.hold -= f; if (g.free.on) g.press = false;
  if (g.frozen && now() > g.frozen) thaw(); const stiff = g.frozen > 0;
  let fx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + joy.x, fz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + joy.y; if (g.chat && g.chat.typing && !g.auto.on || (g.tour && !g.tour.on) || g.dead || stiff) fx = fz = 0;
  const m = Math.hypot(fx, fz), s = m > 1 ? 1 / m : 1, y = g.cam.yaw; IN.x = (fx * Math.cos(y) + fz * Math.sin(y)) * s; IN.z = (-fx * Math.sin(y) + fz * Math.cos(y)) * s;
  if (g.aim && (g.aim.t -= dt) <= 0) g.aim = null;
  IN.jump = !!k[' '] && !stiff; IN.press = g.press && !stiff; IN.lock = !!g.lock; IN.face = stiff ? null : g.lock || g.turning && m > 0.05 ? y + Math.PI : g.aim ? g.aim.a : null; if (md > 0) g.press = false;
  if (p.free) {   // flying: forward is where the camera looks, level while it looks about straight ahead; jump goes up
    const c = g.cam.pitch, a = c > 0.5 ? c - 0.5 : c < 0.05 ? c - 0.05 : 0, h = Math.cos(a); IN.x = (fx * Math.cos(y) + fz * h * Math.sin(y)) * s; IN.z = (-fx * Math.sin(y) + fz * h * Math.cos(y)) * s; IN.y = clamp(fz * s * Math.sin(a) + (IN.jump ? 0.7 : 0), -1, 1);
  }
  if (!(g.tour && !g.tour.on) && !(g.going && g.veil.is > 0.95)) {
    if (gunTick(dt, fx * s, fz * s)) p.on = null; else if (md > 0) { p.move(md, IN); p.on = p.ground ? g.world.under(p.pos) : p.on && g.world.above(p.on, p.pos) ? p.on : null; }
    for (const q of g.strikes) if ((q.left -= md) <= 0) { q.done = true; strike(q.id); } if (g.strikes.length) g.strikes = g.strikes.filter(q => !q.done);
    if (g.playing && !g.going) { geysers(t); if (!g.gun.on) nearby(); touching(); if (p.pos.y < (g.world.place.kill ?? -70)) fell(); }
    if (g.again && performance.now() >= g.nextSlap) slap();
  }
  if (g.dead) { if (!g.p.isGold && (g.ember = (g.ember || 0) - dt) < 0) { g.ember = 0.22; g.fx.burn(chest(p.pos)); } if (now() > g.dead && !g.going) { g.dead = now() + 9e6; if (g.outUntil) relight(); go('lobby'); } }
  if (p.moving && g.emote) endEmote(); if (g.emote && now() > g.emoteEnds) endEmote();
  const run = Math.hypot(p.vel.x, p.vel.z); g.p.cold(p.slow > 0);
  g.p.animate(dt, t, { speed: p.moving || p.free ? run : 0, act: p.dash ? 2 : p.act, emote: g.emote, lean: p.dash ? 0.5 : p.moving ? run / 24 * 0.07 : 0, tilt: clamp(-p.turn * 0.012, -0.12, 0.12) * (p.moving ? 1 : 0), ground: p.ground ? 0 : p.pos.y - g.world.walk.floor(p.pos.x, p.pos.y, p.pos.z) });
  g.p.place(p.pos, p.yaw, p.lag, g.camera.position); crumbs(g.p, p.pos);
  if (g.net && g.playing && !(g.tour && !g.tour.on)) { g.net.sendPos(mine(), g.sendSoon || p.act !== g.sentAct, crewAt()); g.sendSoon = false; g.sentAct = p.act; }
}
// ---------------- walking by itself, for HELLDIVE (ocrng/auto.js, window.FxGame) ----------------
const BODY = runner(() => G, {
  RUN, JUMP, GRAVITY, R, H, STEP, world: () => G.area + G.room, cost: (x, y, z) => { for (const v of G.world.place.geysers || []) if (Math.hypot(x - v.x, z - v.z) < v.r + 2.2 && Math.abs(y - v.y) < 9) return 14; return 1; },   // (not over a geyser)
  off(goal) {
    const g = G, p = g.run; if (g.going) return goal.through ? '' : 'The character is on its way somewhere else.'; if (g.dead) return 'The character is out.'; if (g.free.on) return 'Freecam is on.'; if (g.frozen) return 'The character is frozen.'; if (g.tour) return 'A tournament is on.';
    return p.fly || p.down ? 'The character was hit.' : p.free ? 'The character is flying.' : p.dash || g.gun.on ? 'You took over.' : '';
  },
});
const ISLES = [['meadow', 'Meadow', 'the meadow', 'middle center tree oak grass', 'The island in the middle, with the big oak.', 0, 0], ['palm', 'Palm Island', 'Palm Island', 'palms beach sand coconuts', 'Sand and palms.', 99, 50], ['mill', 'Windmill Hill', 'Windmill Hill', 'windmill mill hill', 'The hill with the windmill.', 80, -80], ['pond', 'Frozen Pond', 'the frozen pond', 'ice snow winter slippery', 'An island of snow with slippery ice.', -50, -98], ['ruins', 'Ruins', 'the ruins', 'temple stones old', 'An island with old ruins.', -114.6, 18], ['geysers', 'Geyser Terraces', 'the geyser terraces', 'geyser hot water steam', 'Hot water that throws people up.', -18, 116]];
function slapPlaces() {
  const g = G, P = g.world.place, l = []; if (g.going || g.tour) return l;
  if (g.area === 'lobby') {
    for (const p of P.portals || []) if (p.to !== 'bots' || botsOpen(now())) l.push({ id: p.to, name: AREAS[p.to] === 'BOT MODE' ? 'BOT MODE' : AREAS[p.to], to: p.to === 'bots' ? 'BOT MODE' : `the ${AREAS[p.to]}`, words: { normal: 'portal arena play fight battle', solo: 'default only solo', bots: 'bots bot practice' }[p.to], about: { normal: 'The portal to the arena with every glove.', solo: 'The portal to the arena where everybody has the Default glove.', bots: 'The portal to an arena full of bots.' }[p.to], pos: { x: p.x, y: p.y, z: p.z }, near: 2, reach: p.r, through: true });
    for (const p of P.pedestals || []) { const v = GLOVE[p.id]; l.push({ id: 'glove_' + p.id, name: v.name, to: `the glove ${v.name}`, words: 'glove stand pedestal equip', about: `Its stand in the lobby. ${v.kind === 'paid' ? 'For GubbyCoin.' : v.kind === 'badge' ? 'Needs a badge.' : v.cost ? `Needs ${v.cost.toLocaleString('en-US')} slaps.` : 'Everybody has it.'}`, pos: { x: p.x, y: p.y, z: p.z }, near: (p.r || 2) + 2.6, reach: (p.r || 2) + 4.5, up: 5 }); }
    const s = P.spawns[0]; if (s) l.push({ id: 'start', name: 'Start', to: 'the start', words: 'spawn beginning', about: 'Where everybody comes in.', pos: { x: 0, y: g.world.walk.floor(0, s.y + 3, 46, R), z: 46 }, near: 2.5 });
  } else if (P.geysers) for (const [id, name, to, words, about, x, z] of ISLES) { const s = P.spawns.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (s && Math.hypot(s.x - x, s.z - z) < 36) l.push({ id, name, to, words: words + ' island', about, pos: { x: s.x, y: s.y, z: s.z }, mid: { x, z }, near: 2.5, reach: 6 }); }
  return l;
}
function helldive() {
  const g = G; g.unoffer = offerGame(g.auto, {
    name: 'Slapfall', at: () => g.run.pos, list: slapPlaces, ready: () => (G !== g || !g.playing ? 'Slapfall is not open yet.' : g.sideways ? 'The phone has to be turned sideways first.' : g.going ? 'The character is on its way somewhere else.' : g.dead ? 'The character is out.' : g.tour ? 'A tournament is on.' : ''), go() { if (g.free.on) freecam(false); },
    now() {
      const q = g.run.pos, by = p => Math.hypot((p.mid || p.pos).x - q.x, (p.mid || p.pos).z - q.z), l = slapPlaces().sort((a, b) => by(a) - by(b))[0], f = l ? by(l) : 0, on = l && g.area !== 'lobby' ? f < 40 : f < 9;
      return [`The character is in the ${AREAS[g.area] || 'arena'}${l ? on ? g.area === 'lobby' ? `, at ${l.to}` : `, on ${l.to}` : `. The nearest place is ${l.to}, ${Math.round(f)} studs away` : ''}.`.replace('in the BOT', 'in BOT'), `Glove: ${GLOVE[g.wants] ? GLOVE[g.wants].name : 'none'}. Slaps: ${Number(g.save.slaps || 0).toLocaleString('en-US')}.`, g.area === 'lobby' ? '' : g.dead ? 'The character is out.' : g.frozen ? 'The character is frozen.' : `Health: ${Math.round(Math.max(0, g.hp))} of ${HP}.`].filter(Boolean).join('\n');
    },
    use() { const u = g.near; if (!u || g.free.on) return null; if (u.done) return { miss: g.area === 'lobby' ? `${u.text}.` : 'Somebody else is using it.' }; if (g.ui.isOpen) g.ui.close(); u.go(); return { ok: u.text }; },
  });
}
// someone of gold has just gone to pieces
function crumbs(p, at) { if (!p.broke) return; p.broke = false; G.fx.riches(chest(at)); G.sfx.play('riches', { at }); }
// OVERKILL doesn't need a slap: whoever you touch is out
function touching() { const g = G; if (g.area === 'lobby' || g.dead || held() !== 'overkill' || now() - g.inAt < NEW) return; const q = g.run.pos; for (const o of g.others.values()) { if (!o.near || !open2(o)) continue; const s = o.track.out, dx = s.x - q.x, dz = s.z - q.z, d = Math.hypot(dx, dz); if (d < REACH.touch && Math.abs(s.y - q.y) < 4.6) land(o, 'overkill', dx / (d || 1), dz / (d || 1), true); if (g.run.fly) return; } }
function veil(dt) {
  const g = G, v = g.veil, p = g.run, kill = (g.world.place || {}).kill ?? -70, deep = g.playing && !(g.tour && !g.tour.on) ? clamp((-p.pos.y - (-kill - 26)) / 22, 0, 1) : 0, to = Math.max(v.to, deep);
  v.is += clamp(to - v.is, -dt * 2.6, dt * (deep ? 9 : 5.5)); const key = v.is.toFixed(2); if (key !== v.shown) { v.shown = key; const el = $q('.sf-veil'); el.style.opacity = key; el.style.visibility = v.is < 0.01 ? 'hidden' : ''; }
}

// ---------------- everyone else ----------------
function join() {
  const g = G, api = API();
  g.net = createNet(api.rtdb, api.firebase, g.me.uid, {
    ...(api.personOf ? { nameOf: uid => api.personOf(uid).then(p => p && p.name) } : {}),
    joined: (uid, d, already) => { add(uid, d); if (!already) Promise.resolve(api.personOf ? api.personOf(uid).catch(() => null) : d).then(p => { if (G === g) g.chat.system(`${(p && p.name) || uid} joined the game.`, '#bdbdbd'); }); },
    changed: (uid, d) => update(uid, d), left: uid => { const o = g.others.get(uid); if (o) g.chat.system(`${o.data.name || uid} left the game.`, '#bdbdbd'); remove(uid); botsFrom(uid, null); },
    pos: function pos(uid, v) {
      for (const k in v || {}) if (/^b\d\d?$/.test(k) && typeof v[k] === 'string') { const [m, x, y, z, r, a, hp] = v[k].split(','); pos(uid + BOT + k.slice(1), { m, x: +x, y: +y, z: +z, r: +r, a: +a, hp: +hp, t: v.t }); }   // (their bots)
      const o = g.others.get(uid); if (!o || !v || ![v.x, v.y, v.z, v.r, v.t].every(Number.isFinite) || Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 5000) return;   // (nobody can be that far away)
      if (v.m !== o.m) { o.m = v.m; o.gone = false; o.track.clear(); o.downUntil = o.goldUntil = 0; }
      if (o.gone) { if (v.y < ((g.world.place || {}).kill ?? -70) + 10) return; o.gone = false; o.track.clear(); }   // (still falling, or up again)
      o.heard = now(); o.track.add(v, o.heard);
    },
    posGone: uid => { for (const o of g.others.values()) if (o.uid === uid || (o.bot === uid && !o.mine)) o.track.clear(); },
    hit: takeHit, ok: counted, fx: seen,
    palm: (i, v) => { const s = g.palms[i]; if (!s || !Number.isFinite(v.t) || v.t <= s.t) return; s.t = Math.min(v.t, now()); if (v.by !== g.me.uid && now() - v.t < 2500) { const o = g.others.get(v.by), q = o && o.here ? o.track.out : (g.area === 'normal' && g.world.place && g.world.place.palms[i]) || { x: 0, z: 0 }; dropNut(i, v.golden, q.x, q.z); } },
    elsewhere: () => { api.toast('Slapfall was opened somewhere else, so this window closed.', 'warn'); g.taken = true; close(); },
    denied: () => { if (!g.denied) { g.denied = true; g.ui.say('Nobody else can be shown right now. You can still look around.', 'bad'); } },
  });
  g.chat = createChat({ host: g.root, rtdb: api.rtdb, uid: g.me.uid, name: g.me.name, path: 'slapfall/chat', onMessage: bubble, onCommand: chatCommand, touch: g.touch,
    welcome: `Welcome to Slapfall. ${g.touch ? 'Type' : 'Press / to chat, and type'} /help for commands.`, help: `/e and a name, like /e dance: emotes.${g.touch ? '' : ' The Period key shows them all.'} /freecam: fly around with the camera${g.touch ? '' : ' (WASD, Space, Q)'}, and again to go back. /clear: clear the chat.` });
  g.net.join({ name: g.me.name, glove: g.wants, slaps: g.save.total, m: g.area, look: g.look, ...(g.save.effect ? { fx: g.save.effect } : {}) }); g.told = g.save.total; g.inAt = now();
}
// Somebody says your slap counted, and you didn't slap them: that's the Owner's game, which changed something of yours.
// So look at your numbers again, at most every 5 seconds, and say what is different.
function lookAgain() {
  const g = G; if (g.looking) return;
  g.looking = setTimeout(async () => {
    const was = g.save; try { if (G === g && was) await ask('state'); } catch (e) {} g.looking = 0; g.looked = now(); if (G !== g || !was) return; const s = g.save, n = s.slaps - was.slaps, some = x => x.toLocaleString('en-US') + (x === 1 ? ' Slap' : ' Slaps');
    if (!s.total && !s.hits && was.total) { g.ui.say('Your Slapfall progress was reset.'); return; }
    for (const id of s.gloves) if (!was.gloves.includes(id) && (GLOVE[id].kind === 'paid' || (GLOVE[id].kind === 'badge' && !s.badges[GLOVE[id].badge]))) { g.ui.say(`You got ${GLOVE[id].name}.`, 'good'); g.sfx.play('unlock'); }
    for (const id of was.gloves) if (!s.gloves.includes(id)) g.ui.say(`You don't have ${GLOVE[id].name} anymore.`);
    if (n && s.hits === was.hits) g.ui.say(n > 0 ? `You got ${some(n)}.` : `You have ${some(s.slaps)} now.`, n > 0 ? 'good' : undefined);
  }, Math.max(300, (g.looked || 0) + 5000 - now()));
}
// You put somebody's OVERKILL out, and their game has just told the server: it's asked for your badge.
async function badgeSoon() { const g = G; if (g.badging) return; g.badging = true; for (const wait of [1500, 3000, 6000]) { await sleep(wait); if (G !== g || g.save.badges.frost) break; await ask('state').catch(() => {}); } g.badging = false; }
function counted(h) {   // your slap counted
  const g = G; if (now() - (g.slapped.get(h.by) || 0) > 6000 && now() - (g.shotAt || 0) > 8000) { lookAgain(); return; } if (!g.save.badges.frost && now() - (g.doused.get(h.by) || 0) < 6000) badgeSoon(); const n = slapsPerHit(held(), !!g.save.x2); g.pending.push({ n, t: now() }); g.sfx.play('count', { volume: 0.6 }); g.ui.hit(n); show(true);
}
function add(uid, d) {
  const g = G; if (g.others.has(uid)) return update(uid, d);
  g.others.set(uid, { uid, data: d, p: createPerson(g.scene, { name: d.name || uid, glove: 'default', still: g.still, low: isLow(g.settings.graphics) }), track: createTrack(), m: '', here: false, speed: 0, stride: 0, since: 0, area: placeOf(d) }); update(uid, d);
}
function update(uid, d) {
  const g = G, o = g.others.get(uid); if (!o) return add(uid, d); if (!d) return; const at = placeOf(d); if (at !== o.area) { o.area = at; o.since = now(); o.gone = false; o.stiff = 0; o.track.clear(); }
  if (o.data !== d) { progress(d.name || uid, o.data.slaps || 0, d.slaps || 0); if (d.won && d.won !== o.data.won && d.won === slotAt(now()) && g.net) wonBy(d.name || uid, d.won); } o.data = d;
  const id = shown(o); o.p.hand.set(inHand(d.m, id)); if (id === 'overkill') o.p.hand.lit(!(d.out > now())); o.p.spirit(inHand(d.m, id) === 'spectator'); dressOther(o); botsFrom(uid, d); show(true);
}
function remove(uid) { const g = G, o = g.others.get(uid); if (!o) return; stopTrail(o); o.p.dispose(); g.others.delete(uid); const b = g.bubbles.get(uid); if (b) { b.el.remove(); g.bubbles.delete(uid); } show(true); }
// Someone's look, when the number they send is a new one. Reads are limited each day and a number can change as often as
// its sender likes, so the same player is read again after 5 seconds at the earliest, then 10, 20 and so on up to 10 minutes.
const NOTHING = lookHash(null);
function dressOther(o) {
  const g = G, hash = o.data.look, n = now(), L = g.looks.get(o.uid); if (!Number.isInteger(hash) || hash === (o.look ?? NOTHING)) return;
  const put = (x, l) => { x.look = hash; dress(x.p, l, API().avatarItems, () => G === g && x.look === hash && g.others.get(x.uid) === x).catch(() => {}); };
  if (hash === NOTHING) { put(o, cleanLook(null)); return; } if (L && L.hash === hash) { if (L.look) put(o, L.look); return; }
  if (!API().avatarOf || (L && n < L.next)) return; const times = L && n < L.next + 600000 ? L.times + 1 : 0, read = { hash, times, next: n + Math.min(600000, 5000 * 2 ** times), look: null }; g.looks.set(o.uid, read);
  (async () => { const l = cleanLook(await API().avatarOf(o.uid, hash)); if (G !== g || g.looks.get(o.uid) !== read) return; read.look = l; const x = g.others.get(o.uid); if (x) put(x, l); })().catch(() => {});
}
const MOVED = { x: 0, y: 0, z: 0 };
function everyone(dt, t, ms) {
  const g = G, floor = (x, y, z) => g.world.walk.floor(x, y, z), many = g.others.size > 7, spot = placeOf(den(g)), clock = now();
  for (const o of g.others.values()) {
    const p = o.p; o.near = !!(g.net && (o.mine || g.net.streaming) && o.m === g.area && placeOf(o.data) === spot && o.track.last && !o.gone); o.here = o.near && !o.data.ghost;
    p.gold(o.goldUntil > clock); if (!o.near) { p.root.visible = false; stopTrail(o); continue; }
    const s = o.track.update(dt - Math.min(p.freeze, dt), ms, floor), was = o.act; if (!s) { p.root.visible = false; continue; }
    { const q = o.moved || (o.moved = { x: 0, y: 0, z: 0 }), e = 1 - Math.exp(-dt * 10); if (o.track.guessing) MOVED.x = MOVED.y = MOVED.z = 0; else g.world.since(s, t, o.track.delay / 1000, MOVED); for (const n of ['x', 'y', 'z']) s[n] += q[n] += (MOVED[n] - q[n]) * e; }
    const act = o.act = !o.mine && o.downUntil > now() && !o.track.guessing ? 4 : s.a, at = s, sp = Math.min(40, Math.hypot(s.vx, s.vz)), far = Math.hypot(s.x - g.run.pos.x, s.z - g.run.pos.z); o.speed += (sp - o.speed) * (1 - Math.exp(-dt * 12));
    const yaw = Math.atan2(Math.sin(s.r), Math.cos(s.r)), turn = dt > 0 ? turned(yaw, o.yaw ?? yaw) / dt : 0; o.yaw = yaw; p.root.visible = o.here; p.tag.visible = g.settings.names; p.tag.draw(o.data.name || o.uid, o.bot ? null : o.data.slaps || 0, act === 4 ? 0 : s.hp ?? HP); p.cold(o.cold > clock); { const left = (o.data.ice || 0) - clock, iced = left > 0 && left < FROZEN + 1000; if (iced !== p.isIced) { p.ice(iced); if (o.here) icy(chest(s), iced); } } if (o.turn) o.turn(dt, act === 1 ? o.speed : 0);
    p.hand.lite = many || far > 60 || g.settings.graphics === 'lowest'; if (o.data.gun && !g.gun.on && atGun(o)) g.world.place.cannon.aim(s.r, 0.55);
    p.animate(dt, t, { speed: act === 1 ? Math.max(o.speed, 9) : 0, act, emote: o.data.emote || null, lean: act === 1 ? 0.07 : 0, tilt: act === 1 ? clamp(-turn * 0.012, -0.12, 0.12) : 0, ground: act >= 2 ? Math.max(0, s.y - floor(s.x, s.y + 0.3, s.z)) : 0 });
    p.place(at, yaw, 0, g.camera.position); if (o.here) crumbs(p, s);
    if (act !== was && o.here) {   // what they just did, to hear and see
      if (act === 3) startTrail(o, p.root, o.trailPower); else stopTrail(o);
      if (act === 2 && was <= 1 && s.vy > 5 && wears(o) !== 'spectator') g.sfx.play('jump', { at, volume: 0.45 }); if (act <= 1 && (was === 2 || was === 3)) { g.sfx.play('land', { at, volume: was === 3 ? 0.8 : 0.3 }); p.squash = was === 3 ? 0.25 : 0.12; if (was === 3) g.fx.land(at, 40); }
    }
    if (act === 1 && o.here && far < 50 && (o.stride += sp * dt) > 6.6) { o.stride = 0; g.sfx.play('step', { at, volume: 0.25, kind: ground(s) }); }
    if (act === 4 && !p.isGold && (o.ember = (o.ember || 0) - dt) < 0) { o.ember = 0.22; g.fx.burn(chest(s)); }
    if (s.y < (g.world.place.kill ?? -70) + 4) { if (o.here) { g.fx.fall(at); g.sfx.play('fall', { at, volume: 0.5 }); } o.gone = true; o.stiff = 0; o.track.clear(); stopTrail(o); p.root.visible = false; }
  }
}
// What someone else did, as their game says it.
function seen(f) {
  const g = G, o = g.others.get(f.b ? f.uid + BOT + (f.b - 1) : f.uid); if (!o || f.m !== g.area || (f.m === 'bots' && f.room !== g.room) || !g.world.place) return; const s = o.track.last ? o.track.out : null, way = [f.dx, f.dz].every(v => Number.isFinite(v) && Math.abs(v) < 1.1); if (!s || (!way && ['slap', 'dash', 'target'].includes(f.k))) return; const at = chest(s), P = g.world.place;
  if (g.area === 'lobby') { if (f.k === 'target' && P.gong && f.i === P.gong.i) ring(f.dx, f.dz); return; }
  if (f.k === 'swing') { if (o.here) { o.p.slap(); g.sfx.play('whiff', { at, volume: 0.4 }); } }
  else if (f.k === 'slap') {
    if (f.v === g.me.uid || !isGlove(f.g) || ![f.x, f.y, f.z].every(Number.isFinite)) return; const v = g.others.get(f.v); if (!v || !v.near || v.mine) return; const q = v.track.out;
    impact({ x: q.x - f.dx * 0.7, y: q.y + 3.4, z: q.z - f.dz * 0.7 }, f.dx, f.dz, f.g, o.data.fx); o.p.freeze = v.p.freeze = FREEZE; v.trailPower = Math.abs(GLOVE[f.g].power); v.p.spin = f.dx > 0 ? 1 : -1; if (f.g === 'frostbite') v.cold = now() + COLD.ms; if (f.g === 'flex' && wears(o) === 'flex') v.goldUntil = now() + outFor('flex') + 600;
  } else if (f.k === 'dash') blast({ x: s.x - f.dx, y: s.y + 2.2, z: s.z - f.dz }, f.dx, f.dz, f.i === 1);
  else if (f.k === 'vanish') { g.fx.vanish(at); g.sfx.play('ghostin', { at, volume: 0.5 }); } else if (f.k === 'appear') { g.fx.appear(at); g.sfx.play('ghostout', { at, volume: 0.5 }); }
  else if (f.k === 'out') { g.fx.out(at); g.sfx.play('out', { at }); o.p.hand.lit(false); }
  else if (f.k === 'target') { if (isGlove(f.g) && Number.isInteger(f.i)) target(f.i, f.dx, f.dz, GLOVE[f.g].power); }
  else if (f.k === 'gun') {   // (only from who stands there, not sooner than it can be, and onto the ground)
    const C = P.cannon; if (C && !f.b && [f.x, f.y, f.z].every(Number.isFinite) && Math.hypot(f.x - C.x, f.z - C.z) < 450 && atGun(o, f.me ? 45 : 14) && f.t - g.gun.last > GUN.every - 1500 && Math.abs(g.world.walk.floor(f.x, f.y + 1, f.z) - f.y) < 3) g.gun.shot({ by: f.uid, at: f.t, x: f.x, y: f.y, z: f.z, self: f.me === 1 });
  } else if (f.k === 'palm') { const p = (g.world.place.palms || []).find(x => x.i === f.i); if (p) { p.shake(); g.sfx.play('palm', { at: p }); } }
}

// ---------------- chat, bubbles and emotes ----------------
// The game's own news, written like Overcontrol RNG's: in General what is going on, in Server who got what.
const news = (text, color, ch) => { if (G && G.chat) G.chat.system(`[Server]: ${text}`, color, ch); };
const ROUND = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
function progress(name, was, is) {   // someone's slaps went from was to is
  if (!(is > was)) return;
  for (const v of GLOVES) if (v.kind !== 'paid' && v.cost > was && v.cost <= is) news(`${name} HAS UNLOCKED ${v.name.toUpperCase()}, ${v.cost.toLocaleString('en-US')} SLAPS`, '#F1C865', 'server');
  const r = ROUND.filter(x => x > was && x <= is).pop(); if (r) news(`${name} HAS REACHED ${r.toLocaleString('en-US')} SLAPS`, '#9ED8C6', 'server');
}
const wonBy = (name, slot) => { const p = prizeOf(slot); news(`${name} HAS WON THE TOURNAMENT: ${p.slaps} SLAPS AND ${p.shards} SHARDS`, '#FFD54F', 'server'); };
function bubble(uid, name, text) {
  const g = G; let b = g.bubbles.get(uid); if (!b) { const el = document.createElement('div'); el.className = 'oc-bubble'; $q('.sf-bubbles').appendChild(el); b = { el }; g.bubbles.set(uid, b); } b.el.textContent = text; b.until = now() + 7000;
}
function bubbles() {
  const g = G; for (const [uid, b] of g.bubbles) {
    if (b.until < now()) { b.el.remove(); g.bubbles.delete(uid); continue; } const o = uid === g.me.uid ? g : g.others.get(uid), r = o && o.p.root; if (!r || !r.visible) { b.el.style.display = 'none'; continue; }
    W.copy(r.position); W.y += (o === g ? 5.8 : o.p.tag.position.y + o.p.tag.scale.y + 0.1); const d = W.distanceTo(g.camera.position); W.project(g.camera); if (W.z > 1 || d > 90) { b.el.style.display = 'none'; continue; }
    b.el.style.display = ''; b.el.style.transform = `translate(${((W.x * 0.5 + 0.5) * g.w).toFixed(1)}px, ${((-W.y * 0.5 + 0.5) * g.h).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
function chatCommand(cmd, args) {
  if (cmd === 'e' || cmd === 'emote') { const plain = s => s.toLowerCase().replace(/\s+/g, ''), l = ringList().filter(Boolean), e = l.find(x => plain(x.name) === plain(args.join(''))); if (e) emote(e.id); else G.chat.system('Emotes: ' + l.map(x => '/e ' + x.name.toLowerCase()).join(', '), '#bdbdbd'); return true; }
  if (cmd === 'dance' || cmd === 'wave') { emote(cmd); return true; }
  if (cmd === 'freecam' || cmd === 'unfreecam') { freecam(cmd === 'freecam' && !G.free.on); return true; }
  return false;
}
// ---------------- freecam: P, the button or /freecam (ocrng/freecam.js) ----------------
const MIDDLE = new THREE.Vector3();
function freecam(want = !G.free.on) {
  const g = G; if (!g.playing || want === g.free.on) return; if (!want) { g.free.stop(); return; }
  if (g.going || g.dead || g.sideways) return; if (g.ui.isOpen) g.ui.close(); offGun(); g.again = false; g.aim = null; g.press = false; g.free.start(g.camera, stand());
}
const stand = () => (G.tour && !G.tour.on ? MIDDLE : G.run.pos);   // (out of a tournament you have no body: around the middle of the stage)
function freeChanged(on) {
  const g = G; if (!g) return; if (g.chat && g.chat.typing) document.activeElement.blur(); g.turn.stop(); g.lockFree = false; g.root.classList.toggle('sf-free', on); const b = $q('.sfu-cam'); if (b) b.setAttribute('aria-pressed', String(on));
  g.asked = null; g.near = null; if (g.ui) g.ui.prompt(null); g.sfx.play('click'); if (wants()) grab(); else drop();
}
function freeView(dt) {
  const g = G; if (!g.free.view(dt, g.camera, stand())) return;
  if (g.emote === 'wave' && !g.selfie && g.free.faces(dt, g.run.pos, g.run.yaw) && API().egg) { g.selfie = true; API().egg('selfie'); }
}
const ringOpen = () => !!(G && G.ring && G.ring.isOpen);
const ringList = () => { const e = API().emotes ? API().emotes() : { all: FREE_EMOTES, ring: FREE_EMOTES.map(x => x.id) }; return e.ring.map(id => e.all.find(x => x.id === id) || null); };
function toggleRing() { const g = G; if (ringOpen()) { closeRing(); return; } if (!able()) return; if (g.ui.isOpen) g.ui.close(); g.ring.open(ringList()); drop(); }
function closeRing() { if (ringOpen()) { G.ring.close(); grab(); } }
// one that repeats goes on for 20 seconds, another one for its own length; moving or jumping ends it
function emote(id) { const g = G, it = g.items && g.items.get(id); if (!able() || (!isFreeEmote(id) && !(it && it.move))) return; const loops = it ? it.move.loop : id === 'dance'; if (g.emote === id && !loops) return; g.emote = id; g.emoteEnds = now() + (loops ? 20 : it ? it.move.len : 6) * 1000; g.net.update({ emote: id }); if (id === 'wave' && g.area === 'lobby' && g.run.ground && Math.hypot(g.run.pos.x, g.run.pos.z) < 10 && API().egg) API().egg('highfive'); }   // (0, 0 is the middle of the hand)
function endEmote() { const g = G; if (!g.emote) return; g.emote = null; g.net.update({ emote: null }); }

// ---------------- the menus ----------------
function panel(name, tab) { const g = G; closeRing(); show(true); g.ui.open(name, tab); drop(); }
function menus() {
  const g = G, api = API(), set = async (a, b) => ask(a, b);
  const act = {
    wear, effect: async id => { const a = await set('effect', { id }); g.net.update({ fx: id || null }); return a; }, buy: id => set('buy', { id }), crate: () => set('crate'), daily: () => set('daily'), convert: n => set('convert', { n }),
    friends: () => api.friends(), invite: to => api.invite(to, 'slapfall'), emotes: () => api.emotes(), buyEmote: id => api.buyEmote(id), saveRing: ids => api.saveRing(ids), emoteRing: toggleRing, setting,
    lobby: () => { if (g.tour) leaveTour(); else go('lobby'); }, follow, egg: id => { if (API().egg) API().egg(id); }, leave: () => close(), joinTour, chat: () => { if (g.chat) g.chat.focus(); }, freecam: () => freecam(),
    owner: { find: async who => (await set('owner', { who, what: 'find' })).who, do: async (who, what, v) => { const them = (await set('owner', { who, what, ...(what === 'giveGlove' || what === 'takeGlove' ? { glove: v } : { n: v }) })).who; if (G === g && g.net && them && them.name !== g.me.name && g.net.roster[them.name]) g.net.ok(them.name); return them; }, summon, unsummon },   // (their game looks again: lookAgain)
  };
  g.ui = createUi({ root: g.root, act, still: g.still, touch: g.touch, now, sound: n => g.sfx.play(n) });
  const beside = e => e.target.classList && e.target.classList.contains('sfu-veil'); on(g.ui.el, 'mousedown', e => { if (e.button === 2 && beside(e)) g.turning = true; }); on(g.ui.el, 'contextmenu', e => { if (beside(e)) e.preventDefault(); });   // (beside an open menu the right button turns the camera too)
  g.ring = createEmoteRing({ host: g.root, corner: 14, touch: () => g.touch, still: () => g.still, onPick: e => { emote(e.id); grab(); } });
  on(window, 'pointerdown', e => { if (ringOpen() && !g.ring.has(e.target)) closeRing(); }, true); on(g.root, 'click', e => { if (g.free.on && e.target instanceof Element && e.target.closest('.sfu-prompt')) freecam(false); }, true); show(true);
}
function setting(key, v) {
  const g = G, s = g.settings; if (!(key in s) || s[key] === v) return; s[key] = v; if (key === 'pops') { setPops(v); show(true); return; } if (key === 'graphics') { s.picked = true; levelPicked('slapfall'); }
  try { localStorage.setItem('slapfall.settings', JSON.stringify({ ...s, graphics: s.picked ? s.graphics : undefined })); } catch (e) {}
  if (key === 'sound' || key === 'music') g.sfx.set({ [key]: v }); if (key === 'graphics') rebuild(); if (key === 'shiftLock' && !v && g.lock) setLock(false); show(true);
}
// What the screen shows, a few times a second and at once when something happened.
function show(soon) {
  const g = G; if (!g || !g.ui || !g.save) return; if (soon) { if (g.showing) return; g.showing = true; Promise.resolve().then(() => { g.showing = false; if (G === g && !g.closed) show(); }); return; }
  const s = g.save, id = held(), v = GLOVE[id], pending = g.pending.reduce((a, b) => a + b.n, 0), cool = g.cool && g.cool.id === id && g.cool.until > now() ? g.cool : null;
  const players = [{ uid: g.me.uid, name: g.me.name, slaps: s.total + pending, glove: gloveIn(g.area, g.wants), area: g.area, room: g.room }]; for (const o of g.others.values()) if (!o.bot) players.push({ uid: o.uid, name: o.data.name || o.uid, slaps: o.data.slaps || 0, glove: gloveIn(o.data.m, shown(o)), area: o.data.m, room: o.data.room || '' });
  g.ui.set({ me: g.me, slaps: s.slaps, pending, total: s.total, shards: s.shards, gloves: s.gloves, glove: g.wants, outUntil: isOut() && g.area !== 'lobby' ? g.outUntil : 0, x2: s.x2, effects: s.effects, effect: s.effect, daily: s.daily, badges: s.badges, orbs: g.orbs, gubby: g.gubby, top: g.top, area: g.area, players,
    ability: g.area === 'lobby' ? null : { name: v.ability, passive: !!v.passive, until: cool ? cool.until : 0, of: cool ? cool.of : (v.cooldown || 0) * 1000, second: v.second || '', on: g.ghost || g.run.free, frozen: g.frozen }, hp: g.hp, owner: g.owner, bots: g.crew.filter(b => !inMode(b)).map(b => ({ i: b.i, name: botName(b.i), glove: b.glove, area: b.area })), room: g.area === 'bots' ? { of: g.room, beaten: g.beaten } : null, settings: { ...g.settings } });
}
// Four times a second.
// (an easter egg: 15 seconds on the Frozen Pond's ice without a step)
function chill(n) { const g = G, S = g.world.place.slip, q = g.run.pos, v = g.run.vel; if (!S || !g.run.ground || g.going || g.frozen || S(q.x, q.z) < 0.5 || Math.hypot(v.x, v.z) > 0.4) g.chill = 0; else if (!g.chill) g.chill = n; else if (n - g.chill > 15000) { g.chill = Infinity; if (API().egg) API().egg('coldfeet'); } }
// (an easter egg: standing still on the Castle's throne)
function reign(n) { const g = G, C = g.world.place.castle, q = g.run.pos, v = g.run.vel; if (!C || !g.run.ground || g.going || Math.hypot(q.x - C.throne.x, q.z - C.throne.z) > 1.8 || Math.abs(q.y - C.throne.y) > 1.5 || Math.hypot(v.x, v.z) > 0.4) g.reign = 0; else if (!g.reign) g.reign = n; else if (n - g.reign > 10000) { g.reign = Infinity; if (API().egg) API().egg('ownthrone'); } }
function slow() {
  const g = G; if (!g || !g.playing) return; const n = now(), T = g.tour; g.beat = (g.beat || 0) + 1;
  if (T && T.on && !T.over) { T.away = document.hidden || g.sideways ? T.away || n : 0; if (T.away && n - T.away > 5000) { out(); g.ui.say('You were away, so you are out of the tournament.'); } }
  g.fit(); tourTick(); if (!g.world.place) return; palmTick(); roomTick(); tellCrew(); chill(n); reign(n); show();
  if (g.outUntil && n > g.outUntil) relight();
  if (g.beat % 4) return;
  for (const o of g.others.values()) { if (!o.bot) dressOther(o); if (o.data.glove === 'overkill') o.p.hand.lit(!(o.data.out > now())); } dressMe();
  if (n - g.synced >= 8000 || unsure(n).length) sync();
  if (g.beat % 240 === 0 && !document.hidden && g.area === 'lobby' && !g.net.alone) ask('state').catch(() => {});   // (the board, once a minute at most)
  // a new day: the daily reward is ready, and the Orbs you can get start over
  const due = Math.min(g.orbs.resetsAt || Infinity, g.save.daily.ready ? Infinity : g.save.daily.nextAt); if (n > due + 1000 && n > (g.dayAsked || 0) && !document.hidden) { g.dayAsked = n + 30000; ask('state').catch(() => {}); }
}
