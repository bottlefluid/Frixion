// ============================================================
// THE MAIN HALL: a grand old shopping hall in 3D. This file is the place itself: opening and closing, keys, mouse and touch,
// the camera, what's in your hand, who else is here and handing Orbs over.
//   arch.js    the hall            shops.js, rooms.js   the 16 shops, inside and out     goods.js   what's drawn for sale only here
//   carry.js   things in the hand  ui.js                the windows, the phone, the bar  rules.js   shops, prices, limits
// The money is the server's (functions/_lib/frixion-hall.js): cash, loans, buying, handing over. What the Shop, the Bank and
// the chats of Frixion know comes through FrixionGameAPI.hall (script.js). While nobody else is here nothing is sent.
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OPEN, SHOPS } from './rules.js';
import { buildHall } from './arch.js';
import { inHall, buildShops, placeOf } from './shops.js';
import { createCarry, isHeld } from './carry.js';
import { createUi, POPS } from './ui.js';
import { createPops, popsWanted, setPops, typingOver } from '../ocrng/pops.js';
import { freeShapes, LOOK } from '../unusual/build.js';
import { createSound } from '../unusual/sound.js';
import { createNet } from '../unusual/net.js';
import { createPerson, createRunner, createTrack, dress, cleanLook, RUN, JUMP, R, H, STEP } from '../slapfall/player.js';
import { GRAVITY } from '../slapfall/rules.js';
import { createAuto, runner, offerGame } from '../ocrng/auto.js';
import { FREE_EMOTES, isFreeEmote, lookHash } from '../avatar/items.js';
import { freeShared } from '../avatar/f6.js';
import { LEVEL_NAMES, why, LOWEST, isLow, startLevel, levelPicked, begin, begun, each, tidy, makeGl, setLevel, shadows, lowRatio, warm, onLost, gaveUp, leave } from '../ocrng/card.js';
import { Solids } from '../ocrng/solids.js';
import { createEmoteRing } from '../avatar/ring.js';
import { createTurn } from '../ocrng/turn.js';
import { createFreecam, clearView, FLOOR, ROOF, REST } from '../ocrng/freecam.js';
import { createChat } from '../ocrng/chat.js';
import { wholeScreen } from '../ocrng/phone.js';

const API = () => window.FrixionGameAPI, TURN = 0.0315, DOOR = { x: 0, z: 60 }, WELL = { x: 0, z: 12 }, STORES = SHOPS.filter(s => s.cat).length, VISIT = 'hall.visit';
let G = null;
const $q = (s, el) => (el || G.root).querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => (G && G.net ? G.net.now() : Date.now());   // the server's clock
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };
const calm = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = () => API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
const frames = n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); setTimeout(r, 400); });
const QUIET = { play() {}, listen() {}, set() {}, resume() {}, dispose() {} };
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, store = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// ---------------- opening and closing ----------------
export async function open({ join: friend } = {}) {
  if (G) { if (friend && G.playing) follow(friend); return; } const api = API(), me = api.me();
  if (!document.getElementById('mh-css')) { const l = document.createElement('link'); l.id = 'mh-css'; l.rel = 'stylesheet'; l.href = new URL('./hall.css', import.meta.url).href; document.head.appendChild(l); }
  const g = G = {
    me: { uid: me.uid, name: me.name }, root: shell(), listeners: [], others: new Map(), looks: new Map(), keys: {}, joy: { x: 0, y: 0 }, press: false, settings: readSettings(api), still: calm(), sfx: QUIET, closed: false, bubbles: new Map(),
    cam: { yaw: 0, pitch: 0.2, zoom: 16, dist: 16, side: 0, shift: 0 }, turn: createTurn(), free: createFreecam({ far: 120, speed: 30, still: () => !!(G && G.still), changed: freeChanged }), veil: { is: 1, to: 1 },
    sid: 'v' + Math.random().toString(36).slice(2, 12), money: null, held: null, bar: stored('hall.bar.' + me.uid, []), bought: [], offer: null, asks: new Map(), seen: new Set(), coins: 0, inShop: null, trying: null, goal: null, stream: 0,
  };
  const gone = () => g.closed || G !== g;
  document.body.appendChild(g.root); document.body.classList.add('hall-open'); if (isTouch()) g.unwhole = wholeScreen('#17201c');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__hallDebug = { state: () => G, ask, hold, things, goTo, SHOPS, inHall, open: id => G.ui.open(id) };   // (for test scripts on your own computer)
  try {
    await sleep(30); if (gone()) return;
    g.net = createNet(api.rtdb, api.firebase, g.me.uid, {
      ...(api.personOf ? { nameOf: uid => api.personOf(uid).then(p => p && p.name) } : {}),
      joined: (uid, d) => { add(uid, d); g.chat && g.chat.system(`${d.name || uid} came in.`, '#c9c2b0'); }, changed: update, left: uid => { const o = g.others.get(uid); if (o && g.chat) g.chat.system(`${o.data.name || uid} left.`, '#c9c2b0'); remove(uid); },
      pos: (uid, v) => { const o = g.others.get(uid); if (!o || !v || ![v.x, v.y, v.z, v.r, v.t].every(Number.isFinite) || Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 500) return; o.track.add(v, now()); },
      posGone: uid => { const o = g.others.get(uid); if (o) o.track.clear(); },
      elsewhere: () => { api.toast('The Main Hall was opened somewhere else, so this window closed.', 'warn'); g.taken = true; close(); }, denied: () => { g.denied = true; },
    }, 'hall'); g.net.clock();
    begin('hall', g.settings.graphics); renderer(); const came = Promise.all([ask('state', { sid: g.sid }).then(() => visit()), api.hall.load()]); came.catch(() => {});
    try { g.sfx = createSound(); g.sfx.set({ sound: g.settings.sound }); } catch (e) {}   // (without sound it still works)
    const o = { still: g.still, low: isLow(g.settings.graphics), solids: g.solids = new Solids() }, part = v => { $q('.mh-load i').style.width = Math.round(v * 100) + '%'; };
    g.hall = buildHall(o); g.scene.add(g.hall.root); g.walk = g.hall.kits[0].walk; part(0.25); await sleep(0); if (gone()) return;
    g.shops = buildShops(o); g.scene.add(g.shops.root); for (const all = g.shops.left(); g.shops.left();) { g.shops.step(); part(0.25 + 0.65 * (1 - g.shops.left() / all)); await sleep(0); if (gone()) return; } g.spots = g.shops.spots(); g.places = g.shops.list.map(t => ({ ...placeOf(t.s), s: t.s, t }));
    await came; if (gone()) return;
    g.p = createPerson(g.scene, { name: g.me.name, glove: null, still: g.still, low: o.low, mine: true }); g.carry = createCarry(g.p, o); g.run = createRunner(HOOKS); g.auto = createAuto(BODY); input(); g.ui = createUi(g, UI); chat(); g.pops = createPops(g.root, POPS); dressMe();
    g.ring = createEmoteRing({ host: g.root, corner: 14, touch: () => g.touch, still: () => g.still, onPick: e => { emote(e.id); grab(); } }); on(window, 'pointerdown', e => { if (ringOpen() && !g.ring.has(e.target)) closeRing(); }, true);
    place('wallet', 0); place('phone', 1); g.run.enter({ walk: g.walk, place: {} }); goTo(0, 52, Math.PI); sky(byHour()); const bad = await warm(g.gl, g.scene, g.camera, { over: gone }); part(1); if (gone() || gaveUp(g.gl)) return; if (bad && g.settings.graphics !== 'lowest') { g.lower('lowest'); return; } begun(); g.at = performance.now(); g.raf = requestAnimationFrame(loop); await frames(3); if (gone()) return;
    g.net.join({ name: g.me.name, m: 'hall', look: g.look }); g.playing = true; helldive(); if (OPEN && api.playing) api.playing('The Main Hall');
    g.beat = setInterval(visit, 20000); on(window, 'pagehide', () => { if (G === g && !g.taken) goodbye(true); });
    await sleep(400); if (gone()) return; $q('.mh-load').classList.add('gone'); g.pops.enter(); g.veil.to = 0; setTimeout(() => { if (!gone()) $q('.mh-load').remove(); }, 600);
    if (friend) follow(friend);
  } catch (e) {
    if (gone() || gaveUp(g.gl)) return; console.error(e); api.toast(e && e.said ? e.message : `The Main Hall could not load. Try again in a moment.${why(e)}`, 'error'); close();
  }
}
const visit = () => { const g = G; if (g && !g.taken) store(VISIT, { sid: g.sid, uid: g.me.uid, at: Date.now() }); };
// The cash goes back to the cards it came from. Frixion asks again at its next start if this doesn't get through (script.js).
function goodbye(quick) { const g = G; if (g.byes || !g.money) return; g.byes = true; const s = g.sid; send('leave', { sid: s }, quick ? { keepalive: true } : undefined).then(a => { const v = stored(VISIT, null); if (a && v && v.sid === s) store(VISIT, null); return API().hall.refresh(); }).catch(() => {}); }
export function close() {   // (each step on its own, Frixion back first: card.js)
  const g = G; if (!g || g.closed) return; g.closed = true; clearInterval(g.beat); cancelAnimationFrame(g.raf);
  each([begun, () => { if (g.unoffer) g.unoffer(); }, () => { if (g.sizes) g.sizes.disconnect(); }, () => { if (!g.taken) goodbye(); }, () => { if (g.net) g.net.leave(!!g.taken); }, () => { if (OPEN && g.playing && API().playing) API().playing('', !!g.taken); }, () => { if (g.pops) g.pops.stop(); }, ...['chat', 'ui', 'ring'].map(k => () => { if (g[k]) (g[k].destroy || g[k].dispose)(); }),
    ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)), () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFull) document.exitFullscreen().catch(() => {}); },
    () => g.sfx.dispose(), leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]); document.body.classList.remove('hall-open'); G = null;
  tidy([() => { if (g.gl) { freeShared(); freeShapes(); g.gl.dispose(); g.gl.forceContextLoss(); } }, ...[...g.others.values()].flatMap(o => [() => o.carry.dispose(), () => o.p.dispose()]), ...['carry', 'p', 'shops', 'hall'].map(k => () => { if (g[k]) g[k].dispose(); })]);
}
function readSettings(api) { const s = stored('hall.settings', {}); return { sound: 0.7, camera: 1, names: true, shiftLock: true, picked: false, ...s, pops: popsWanted(), graphics: startLevel('hall', s.graphics, s.picked, api.isMobile()) }; }
function shell() {
  const r = document.createElement('div'); r.id = 'mainhall'; r.innerHTML = `<canvas class="mh-canvas"></canvas><div class="mh-bubbles"></div><div class="mh-goal hidden"><i></i><b></b></div>
  <div class="mh-pad hidden"><div class="mh-stick"><i></i></div><button type="button" class="mh-b mh-b-use hidden"></button><button type="button" class="mh-b mh-b-jump" aria-label="Jump"><svg viewBox="0 0 48 48"><path d="M13 27L24 15l11 12M24 16v21"/></svg></button><button type="button" class="mh-b mh-b-down" aria-label="Down"><svg viewBox="0 0 48 48"><path d="M13 21l11 12 11-12M24 32V11"/></svg></button></div>
  <div class="mh-lock hidden"></div><div class="mh-veil"></div><div class="mh-load"><svg viewBox="0 0 200 120" aria-hidden="true"><path class="arch" d="M20 112V60a80 52 0 0 1 160 0v52M44 112V62a56 38 0 0 1 112 0v50M100 8v16M46 24l10 16M154 24l-10 16M22 52l22 8M178 52l-22 8M8 112h184"/><circle cx="100" cy="66" r="17"/><path class="hand" d="M100 66V53"/><path class="hand slow" d="M100 66h8"/></svg><b>The Main Hall</b><div><i></i></div></div>
  <div class="mh-turn hidden"><b>Turn your phone sideways</b><button type="button" class="mh-out">Leave</button></div>`; return r;
}

// ---------------- drawing ----------------
// The page says how big the picture is, not the window (a phone being turned gives the old size for a moment).
const shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
const SHARP = { lowest: [0, LOWEST], low: [1.25, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] }, onPhone = () => Math.min(...shownAs()) < 600;
const maxRatio = () => { const [each, all] = SHARP[G.settings.graphics] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return Math.min(window.devicePixelRatio || 1, Math.max(each * (window.uiZoom || 1), onPhone() ? Math.sqrt(all / (w * h)) : 0)); };
function renderer() {
  const g = G, q = g.settings.graphics, gl = g.gl = makeGl($q('.mh-canvas'), q, isTouch());
  g.lower = onLost(gl, 'hall', () => g.settings.graphics, { closed: () => g.closed, again: v => { close(); open(); if (v !== q) API().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { API().toast(t, 'error'); close(); } });
  gl.setPixelRatio(maxRatio()); gl.shadowMap.enabled = shadows(gl, q); gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace; gl.localClippingEnabled = true; g.scene = new THREE.Scene(); g.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 900); g.scene.add(g.camera);
  g.hemi = new THREE.HemisphereLight('#ffffff', '#cbc5ba', 1.5); g.sun = new THREE.DirectionalLight('#ffffff', 1.6); g.sun.castShadow = true; g.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024); Object.assign(g.sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); g.sun.shadow.bias = -0.0006; g.sun.shadow.normalBias = 0.05; g.scene.add(g.hemi, g.sun, g.sun.target);
  { const s = new THREE.SphereGeometry(600, 24, 12), c = new Float32Array(s.attributes.position.count * 3); s.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.dome = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); g.dome.renderOrder = -1; g.dome.frustumCulled = false; g.scene.add(g.dome); }
  g.fit = () => {
    const [w, h] = shownAs(); if (w === g.w && h === g.h && g.zoomed === window.uiZoom) return false; g.w = w; g.h = h; g.zoomed = window.uiZoom; g.sharp = maxRatio(); gl.setPixelRatio(g.sharp); gl.setSize(w, h, false); g.camera.aspect = w / h; g.shifted = null; g.camera.clearViewOffset(); g.camera.updateProjectionMatrix(); g.sideways = isTouch() && h > w; $q('.mh-turn').classList.toggle('hidden', !g.sideways); return true;
  };
  g.fit(); on(window, 'resize', g.fit); if (screen.orientation) on(screen.orientation, 'change', g.fit); g.sizes = new ResizeObserver(() => { if (G === g && g.fit() && g.playing) gl.render(g.scene, g.camera); }); g.sizes.observe(g.root); on($q('.mh-turn'), 'click', e => { if (e.target.closest('.mh-out')) close(); else { g.asked1 = false; full(); } });
}
// A slow computer draws fewer pixels, down to two thirds, and goes back up when there is room.
function adapt(raw) {
  const g = G, a = g.adapt || (g.adapt = { t: 0, n: 0, low: 0, rest: 0 }); if (!g.playing || document.hidden || raw > 0.5) { a.t = a.n = 0; return; } a.t += raw; a.n++; if (a.t < 2) return; const fps = a.n / a.t, pr = g.gl.getPixelRatio(), n = now(); a.t = a.n = 0;
  const set = v => { g.gl.setPixelRatio(v); g.gl.setSize(g.w, g.h, false); }; if (fps < 45) { if (++a.low >= 2 && pr > g.sharp * 0.66) { a.low = 0; a.rest = n + 90000; set(Math.max(g.sharp * 0.65, pr * 0.82)); } } else { a.low = 0; if (fps > 57 && pr < g.sharp - 0.01 && n > a.rest) { a.rest = n + 60000; set(Math.min(g.sharp, pr * 1.12)); } }
}
// What stands over the glass roof is the time of day where you are
const DAY = { top: '#8fc0de', bottom: '#dfeaea', sun: 1.5, hemi: 1.45, from: [0.5, 1, 0.3], air: '#fff6e6' }, DUSK = { top: '#54648f', bottom: '#eeb285', sun: 1.15, sunColor: '#ffcf9a', hemi: 1.2, from: [0.95, 0.75, 0.25], air: '#ffe2c0' }, NIGHT = { top: '#0f1730', bottom: '#2b3654', sun: 0.4, sunColor: '#b7c6ee', hemi: 0.92, from: [-0.4, 1, 0.5], air: '#ffdca8' };
const byHour = (h = new Date().getHours()) => (h >= 8 && h < 17 ? DAY : h >= 20 || h < 6 ? NIGHT : DUSK), A = new THREE.Color(), B = new THREE.Color(), CC = new THREE.Color();
function sky(s) {
  const g = G; if (g.skyIs === s) return; g.skyIs = s; const c = g.dome.geometry.attributes.color, p = g.dome.geometry.attributes.position; A.set(s.top); B.set(s.bottom); for (let i = 0; i < c.count; i++) { CC.copy(B).lerp(A, clamp(p.getY(i) / 330, 0, 1) ** 0.7); c.setXYZ(i, CC.r, CC.g, CC.b); } c.needsUpdate = true;
  g.sun.intensity = s.sun; g.sun.color.set(s.sunColor || '#ffffff'); g.hemi.intensity = s.hemi; g.sunAt = s.from; LOOK.uAir.value.set(s.air);
}

// ---------------- the server ----------------
let queue = Promise.resolve();
const send = (action, body = {}, o) => API().hall.call(action, body, o);
function ask(action, body) {   // one at a time, a moment apart
  const p = queue.then(() => send(action, body)); queue = p.catch(() => {}).then(() => sleep(150));
  return p.then(a => { const g = G; if (g && a && a.me) money(a.me); return a; }, e => { e.said = true; throw e; });
}
function money(m) {
  const g = G, was = g.money ? g.money.cash : 0; g.money = m; if (m.cash > 0 && was <= 0) place('cash', 2); if (!m.cash && g.held === 'cash') hold(null); else if (g.held === 'cash' && m.cash !== was) { g.held = null; hold('cash'); } if (g.ui) g.ui.show();
}

// ---------------- what you have with you ----------------
// The wallet, the phone, cash, the cards of the wallet, and what you bought here. key: what the ten slots remember
function things() {
  const g = G, l = [{ key: 'wallet', kind: 'wallet', name: 'Wallet', as: 'wallet' }, { key: 'phone', kind: 'phone', name: 'Phone', as: 'phone' }]; if (g.money && g.money.cash > 0) l.push({ key: 'cash', kind: 'cash', name: 'Cash', n: g.money.cash, as: 'cash:' + Math.min(9999999, g.money.cash) });
  for (const c of API().hall.cards()) l.push({ key: 'card:' + c.id, kind: 'card', name: c.name, card: c, as: `card:${c.colors[0]},${c.colors[1]}` });
  const seen = new Set(); for (const b of [...g.bought, ...API().hall.mine()]) { const key = `bag:${b.cat}:${b.id}`; if (seen.has(key)) continue; seen.add(key); const s = SHOPS.find(q => (q.mine || []).some(m => m[0] === b.id)) || SHOPS.find(q => q.cat === b.cat || q.also === b.cat); l.push({ key, kind: 'bag', name: b.name, item: b, shop: s && s.id, as: 'bag:' + (s ? s.id : '') }); }
  return l;
}
const thing = key => things().find(t => t.key === key);
// into a slot of the bar: the one that's asked for if it's free, else the first free one. Things that are gone make room
function place(key, want = 2) { const g = G, have = new Set(things().map(t => t.key)), bar = g.bar; for (let i = 0; i < 10; i++) { const k = bar[i]; if (k && k !== 'cash' && !have.has(k)) bar[i] = null; else bar[i] ||= null; } if (bar.includes(key)) return; const i = !bar[want] ? want : bar.findIndex(k => !k); if (i >= 0) bar[i] = key; store('hall.bar.' + g.me.uid, bar); }
function hold(key) {
  const g = G; if (!g.p) return; const t = key && thing(key); g.held = t ? key : null; const as = t && isHeld(t.as) ? t.as : null; if (as !== g.as) { g.as = as; g.carry.set(as); g.net.update({ hold: as }); g.sfx.play(t && t.kind === 'bag' ? 'paper' : 'click', { volume: 0.6 }); } g.heldAt = now(); if (g.ui) g.ui.show();
}

// ---------------- what the windows can do ----------------
const UI = {
  api: API, close: () => close(), things, thing, hold, freecam: () => freecam(), ring: () => toggleRing(), opened: () => { closeRing(); drop(); }, closed: () => { G.lookBack = null; grab(); }, interact: () => interact(), ask, people: () => near(30), nameOf: uid => (G.others.get(uid) ? G.others.get(uid).data.name || uid : uid),
  slot(i) { const g = G, k = g.bar[i]; if (!g.playing || g.free.on) return; if (!k || !thing(k)) { hold(null); return; } hold(g.held === k ? null : k); },
  put(key, i) { const g = G, b = g.bar, was = b.indexOf(key), there = b[i] || null; if (was >= 0) b[was] = there; b[i] = key; for (let k = 0; k < 10; k++) b[k] ||= null; store('hall.bar.' + g.me.uid, b); g.ui.show(); }, clear(i) { G.bar[i] = null; store('hall.bar.' + G.me.uid, G.bar); G.ui.show(); },
  use: key => use(key),
  goal(id) { const g = G; g.goal = id ? g.places.find(p => p.s.id === id) : null; }, where: () => ({ x: G.run.pos.x, y: G.run.pos.y, z: G.run.pos.z, r: G.run.yaw }), going: () => (G.goal ? G.goal.s.id : null),
  setting(k, v) { const g = G; g.settings[k] = v; if (k === 'pops') { setPops(v); return; } if (k === 'graphics') { g.settings.picked = true; levelPicked('hall'); } store('hall.settings', { ...g.settings, graphics: g.settings.picked ? g.settings.graphics : undefined }); g.sfx.set({ sound: g.settings.sound }); if (k === 'graphics') { setLevel(g.gl, v); g.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); g.w = 0; g.fit(); } if (k === 'shiftLock' && !v) setLock(false); },
  // bought: it's in a paper bag in your hand
  got(item, shop) { const g = G; g.bought.unshift(item); const key = `bag:${item.cat}:${item.id}`; place(key, 3); hold(key); g.sfx.play('till'); const t = g.shops.list.find(q => q.s.id === shop); if (t) t.keeper.wave = 1.6; if (g.trying) tryOn(null); },
  tryOn: id => tryOn(id), trying: () => G.trying, dress: () => dressMe(),
  offer, cancel, answer,
};
function use(key) {
  const g = G, t = thing(key); if (!t) return; if (g.held !== key) hold(key); if (t.kind === 'bag') g.sfx.play('paper'); g.ui.open(t.kind === 'bag' ? 'bag' : t.kind === 'cash' ? 'cash' : t.kind === 'card' ? 'wallet' : t.kind, { key });
}
// something from an avatar shop, on you until you take it off or walk out. Nobody else sees it
function tryOn(id) { const g = G; g.trying = id; dressMe(); if (id) { g.lookBack = { yaw: g.run.yaw + 0.25, until: now() + 1400 }; } if (g.ui) g.ui.show(); }

// ---------------- handing Orbs over: cash, or two phones with Frixion Cash ----------------
// The server holds the offer. The other one hears of it through your entry in the list of who's here (net.js), and you hear
// their answer through theirs. What really happened is asked from the server afterwards.
async function offer(kind, to, n, cardId) {
  const g = G, r = await ask('offer', { kind, to, n, ...(cardId ? { cardId } : {}) }); if (G !== g) return; g.offer = r.offer; g.net.update({ oTo: to, oId: r.offer.id, oN: n, oK: kind }); face(to); g.ui.show(); clearTimeout(g.offerEnds); g.offerEnds = setTimeout(() => { if (G === g && g.offer && g.offer.id === r.offer.id) { over(false); g.ui.say(`${UI.nameOf(to)} didn't answer.`); } }, Math.max(1000, r.offer.until - now()));
  function face(uid) { const o = g.others.get(uid); if (o) g.run.yaw = Math.atan2(o.p.root.position.x - g.run.pos.x, o.p.root.position.z - g.run.pos.z); }
}
function over(tell = true) { const g = G; g.offer = null; clearTimeout(g.offerEnds); g.net.update({ oTo: null, oId: null, oN: null, oK: null }); if (tell) send('cancel').catch(() => {}); g.ui.show(); }
function cancel() { if (G.offer) over(); }
function offered(uid, d) {   // somebody's entry changed: is there an offer for you in it, or an answer to yours?
  const g = G, a = g.asks.get(uid); if (d.oTo === g.me.uid && typeof d.oId === 'string' && Number.isSafeInteger(d.oN) && d.oN > 0) { if (!a || a.id !== d.oId) { g.asks.set(uid, { uid, id: d.oId, n: d.oN, kind: d.oK === 'app' ? 'app' : 'cash', until: now() + 58000 }); g.sfx.play('ding'); g.ui.show(); } } else if (a) { g.asks.delete(uid); g.ui.show(); }
  const o = g.offer; if (o && d.aTo === g.me.uid && d.aId === o.id && o.to === uid) (async () => {
    g.offer = null; clearTimeout(g.offerEnds); g.net.update({ oTo: null, oId: null, oN: null, oK: null }); if (d.aOk !== true) { g.ui.say(`${UI.nameOf(uid)} said no.`, 'bad'); g.ui.show(); return; }
    const r = await ask('state', { sid: g.sid }).catch(() => null); if (G !== g) return; API().hall.refresh().catch(() => {}); if (r && r.me.offer === o.id) { send('cancel').catch(() => {}); g.ui.show(); return; } touchPhones(uid, o.kind); g.ui.say(`${UI.nameOf(uid)} got ${API().hall.fmt(o.n)} Orbs.`, 'good'); g.ui.show();
  })();
}
async function answer(uid, yes) {
  const g = G, a = g.asks.get(uid); if (!a || a.busy) return; a.busy = true; g.ui.show();
  try { const r = await ask(yes ? 'accept' : 'decline', { from: uid, id: a.id, ...(yes ? { n: a.n } : {}) }); if (G !== g) return; g.net.update({ aTo: uid, aId: a.id, aOk: !!yes }); if (yes) { touchPhones(uid, a.kind); g.ui.say(`You got ${API().hall.fmt(r.got)} Orbs from ${UI.nameOf(uid)}.`, 'good'); API().hall.refresh().catch(() => {}); } } catch (e) { if (G === g) { g.sfx.play('no'); g.ui.say(e.message || 'That did not work. Try again.', 'bad'); } }
  if (G === g) { g.asks.delete(uid); g.ui.show(); }
}
function touchPhones(uid, kind) { const g = G, o = g.others.get(uid); if (o) { g.run.yaw = Math.atan2(o.p.root.position.x - g.run.pos.x, o.p.root.position.z - g.run.pos.z); if (kind === 'app') { o.carry.set('phone'); setTimeout(() => { if (G === g && g.others.get(uid) === o) o.carry.set(isHeld(o.data.hold) ? o.data.hold : null); }, 2600); } o.carry.tap(); } if (kind === 'app' && g.held !== 'phone') hold('phone'); g.carry.tap(); g.sfx.play(kind === 'app' ? 'tap' : 'pay'); }
// who's near you, nearest first
function near(far) { const g = G, l = []; for (const o of g.others.values()) { if (!o.p.root.visible) continue; const d = o.p.root.position.distanceTo(g.p.root.position); if (d < far) l.push({ uid: o.uid, name: o.data.name || o.uid, d }); } return l.sort((a, b) => a.d - b.d); }

// ---------------- you ----------------
const HOOKS = {
  jump() { G.sfx.play('jump', { volume: 0.6 }); endEmote(); }, wall() {}, step() { G.sfx.play('step', { at: G.run.pos, volume: 0.35, pitch: 1.15 + Math.random() * 0.25 }); },
  land(speed) { const g = G; g.p.squash = Math.min(0.3, speed / 190); g.sfx.play('land', { at: g.run.pos, volume: clamp(speed / 60, 0.25, 1) }); },
};
// beside a friend (the Join button next to them, or their invite)
async function follow(uid) {
  const g = G; for (let i = 0; i < 40 && G === g && !(g.others.get(uid) || {}).track; i++) await sleep(100); if (G !== g) return; if (!g.others.has(uid)) { g.ui.say("They aren't in the Main Hall right now.", 'bad'); return; }
  for (let i = 0; i < 20 && G === g && !(g.others.get(uid) && g.others.get(uid).track.last); i++) await sleep(100); await sleep(300); const f = G === g && g.others.get(uid), q = f && f.track.last; if (!q) return; if (g.ui.isOpen) g.ui.close(); const x = q.x + 2.5, z = q.z + 2.5; g.run.put(x, q.y + 0.1, z, Math.atan2(q.x - x, q.z - z)); g.cam.yaw = g.run.yaw + Math.PI + 0.6;   // (a little from the side, so you see them both)
}
const goTo = (x, z, yaw, y = 0.05) => { const g = G; g.run.put(x, y, z, yaw); g.cam.yaw = yaw + Math.PI; };
function myLook() { const P = (API().me() || {}).profile || {}, own = new Set(Array.isArray(P.ownedAvatar) ? P.ownedAvatar : []), l = cleanLook(P.avatar); l.wear = l.wear.filter(id => own.has(id)); l.emotes = l.emotes.filter(id => own.has(id) || isFreeEmote(id)); for (const m in l.moves) if (!own.has(l.moves[m])) delete l.moves[m]; return l; }
function dressMe() { const g = G, look = g.myLook = myLook(), h = lookHash(look), on = g.trying ? API().hall.lookWith(look, g.trying) : look; if (h !== g.look) { g.look = h; if (g.playing) g.net.update({ look: h }); } g.wearing = lookHash(on); dress(g.p, on, API().avatarItems, () => G === g).then(items => { if (G === g) g.items = items; }).catch(() => {}); }

// ---------------- keys, mouse and touch ----------------
function input() {
  const g = G, k = g.keys, cvs = $q('.mh-canvas'); g.touch = isTouch(); if (document.activeElement && document.activeElement.blur && !g.root.contains(document.activeElement)) document.activeElement.blur();
  const typing = e => e.target instanceof Element && g.root.contains(e.target) && !!e.target.closest('textarea, select, input:not([type=range]):not([type=checkbox]):not([type=button])');
  const NAME = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: ' ' }, name = e => (e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : NAME[e.code] || (e.key || '').toLowerCase());
  on(window, 'keydown', e => {
    if (over3() || document.querySelector('#card-pay-modal:not(.hidden), #confirm-modal:not(.hidden)') || typingOver(e, g.root)) return; const key = name(e), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (typing(e)) { if (key === 'escape') { if (g.chat && g.chat.typing) e.target.value = ''; e.target.blur(); eat(); } return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (key === 'escape') { if (g.ui && g.ui.isOpen) { g.ui.back(); eat(); } else if (ringOpen()) closeRing(); e.stopImmediatePropagation(); return; } if (!g.playing) return; wake();
    if (key === '.' || (ringOpen() && g.ring.key(e))) { if (key === '.' && !e.repeat) toggleRing(); eat(); return; } if (key === '/') { eat(); g.chat.focus(); return; } if (/^[0-9]$/.test(key)) { if (!e.repeat) UI.slot((+key + 9) % 10); eat(); return; }
    if ((key === 'y' || key === 'n') && g.asks.size) { if (!e.repeat) answer([...g.asks.keys()][0], key === 'y'); eat(); return; } if ((key === 'e' || e.code === 'Backquote') && !g.free.on) { if (!e.repeat) g.ui.toggle('backpack'); eat(); return; } if (key === 'm') { if (!e.repeat) g.ui.toggle('map'); eat(); return; } if (key === 'p') { if (!e.repeat) freecam(); eat(); return; } if (!['w', 'a', 's', 'd', ' ', 'f', 'shift'].includes(key) && !(['q', 'e'].includes(key) && g.free.on)) return; if (g.ui.isOpen && key === ' ' && g.root.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (!e.repeat) { if (key === 'f') interact(); if (!g.free.on) { if (key === ' ') g.press = true; if (key === 'shift' && !g.touch && g.settings.shiftLock) setLock(!g.lock); } } k[key] = true; g.auto.key(key); if (key !== 'shift') grab(); eat();
  }, true);
  on(window, 'keyup', e => { k[name(e)] = false; }, true); on(window, 'blur', () => { for (const x in k) k[x] = false; g.turning = false; }); let down = null;
  on(cvs, 'mousedown', e => { if (!g.playing) return; wake(); g.lockFree = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (e.button === 2) g.turning = true; if (e.button === 0) down = { x: e.clientX, y: e.clientY, t: now() }; grab(); });
  on(window, 'mouseup', e => { if (e.button === 2) g.turning = false; if (e.button === 0 && down) { const q = down; down = null; if (g.playing && !g.free.on && !g.ui.isOpen && !ringOpen() && e.target === cvs && now() - q.t < 300 && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 6 && g.held) use(g.held); } if (!wants()) drop(); });
  on(window, 'mousemove', e => { g.mouse = { x: e.clientX }; const held = document.pointerLockElement === cvs; if (!g.playing || ringOpen() || over3() || !(g.turning || !g.ui.isOpen && (g.lock || held)) || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; g.turn.mouse(e, TURN * g.settings.camera); });
  on(document, 'pointerlockchange', () => { if (document.pointerLockElement === cvs) { g.locked = true; if (!wants()) drop(); return; } if (!g.locked) return; g.locked = false; if (now() - (g.dropped || 0) < 600 || !document.hasFocus() || over3()) return; if (g.lock && !g.free.on) setLock(false); else g.lockFree = true; });   // (Esc: Shift Lock is off)
  on(cvs, 'contextmenu', e => e.preventDefault()); on(cvs, 'wheel', e => { if (g.free.on) g.free.wheel(Math.sign(e.deltaY)); else g.cam.zoom = clamp(g.cam.zoom + Math.sign(e.deltaY) * 2.5, 6, 34); e.preventDefault(); }, { passive: false }); if (g.touch) touch(cvs);
}
// a stick on the left, buttons on the right, a finger anywhere else turns the camera, two zoom
function touch(cvs) {
  const g = G; g.root.classList.add('mh-touch'); $q('.mh-pad').classList.remove('hidden'); const st = $q('.mh-stick'), knob = $q('i', st); let sid = null, tid = null, last = null, pinch = null;
  const push = t => { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } g.joy = m < 0.12 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const free = e => [...e.touches].filter(t => t.target === cvs), apart = l => Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY), turns = t => { tid = t.identifier; last = { x: t.clientX, y: t.clientY }; };
  on(st, 'touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; push(t); wake(); e.preventDefault(); }, { passive: false });
  on(window, 'touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) push(t); else if (t.identifier === tid && last) { if (!pinch) g.turn.add((t.clientX - last.x) * 0.0062 * g.settings.camera, (t.clientY - last.y) * 0.0053 * g.settings.camera); last = { x: t.clientX, y: t.clientY }; } const l = pinch && !g.free.on && free(e); if (l && l.length > 1) g.cam.zoom = clamp(pinch.zoom * pinch.d / Math.max(20, apart(l)), 6, 34); }, { passive: true });
  on(cvs, 'touchstart', e => { wake(); full(); const l = free(e); if (l.length > 1) pinch = { d: apart(l), zoom: g.cam.zoom }; else turns(e.changedTouches[0]); }, { passive: true });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; g.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === tid) { tid = null; last = null; } } const l = free(e); if (l.length < 2) pinch = null; if (l.length === 1 && tid === null) turns(l[0]); }; on(window, 'touchend', end); on(window, 'touchcancel', end); on(window, 'touchend', wake);
  const key = (s, down, up) => { const b = $q(s); on(b, 'touchstart', e => { e.preventDefault(); wake(); b.classList.add('down'); if (g.playing) down(); }, { passive: false }); const off = () => { b.classList.remove('down'); if (up) up(); }; on(b, 'touchend', off); on(b, 'touchcancel', off); }; key('.mh-b-use', () => interact()); key('.mh-b-jump', () => { g.auto.key(' '); g.press = !g.free.on; g.keys[' '] = true; }, () => { g.keys[' '] = false; }); key('.mh-b-down', () => { g.keys.q = true; }, () => { g.keys.q = false; });
}
function full() { const g = G, el = document.documentElement; if (g.asked1 || !el.requestFullscreen || document.fullscreenElement) return; g.asked1 = true; el.requestFullscreen({ navigationUI: 'hide' }).then(() => { g.wentFull = true; return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {}); }
const wake = () => G.sfx.resume(), over3 = () => document.body.classList.contains('ov-open');   // (Frixion's overlay has the keys and the mouse)
const wants = () => !!(G && G.playing && !G.touch && !G.ui.isOpen && !ringOpen() && !G.lockFree && (G.lock || G.turning || G.free.on) && !over3());
function grab() { const c = $q('.mh-canvas'); if (!wants() || !c.requestPointerLock || document.pointerLockElement === c) return; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function drop() { if (document.pointerLockElement) { G.dropped = now(); document.exitPointerLock(); } }
function setLock(v) { const g = G; g.lock = v; g.lockFree = false; $q('.mh-lock').classList.toggle('hidden', !v); if (v) grab(); else if (!wants()) drop(); }
function mouseTick(dt) { const g = G, n = now(); if (!wants() || document.pointerLockElement === $q('.mh-canvas')) return; if (n > (g.lockTry || 0) && document.hasFocus()) { g.lockTry = n + 1200; grab(); } if (g.lock && g.mouse) g.cam.yaw += (g.mouse.x <= 3 ? 1 : g.mouse.x >= g.w - 4 ? -1 : 0) * dt * 2.8; }

// ---------------- the camera ----------------
const D = new THREE.Vector3(), AT = new THREE.Vector3(), W = new THREE.Vector3();
function camera(dt) {
  const g = G, c = g.cam, cam = g.camera, p = g.run, walk = g.walk; c.dist += ((g.trying && g.ui.isOpen ? Math.min(c.zoom, 11) : c.zoom) - c.dist) * (1 - Math.exp(-dt * (g.trying ? 4 : 16)));
  if (g.lookBack) { if (now() > g.lookBack.until || g.turning) g.lookBack = null; else { const a = Math.atan2(Math.sin(g.lookBack.yaw - c.yaw), Math.cos(g.lookBack.yaw - c.yaw)), k = g.still ? 1 : 1 - Math.exp(-dt * 5); c.yaw += a * k; c.pitch += (0.12 - c.pitch) * k; } }
  D.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); AT.set(p.pos.x, p.pos.y + 4.4 + p.camLag, p.pos.z);
  W.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); const to = g.lock && c.dist > 4 ? clamp((walk.ray(AT, W, 4) - 0.6) * 0.5, 0, 1.75) : 0; c.side += (to - c.side) * (1 - Math.exp(-dt * 14)); if (c.side > 0.001) AT.addScaledVector(W, c.side);
  const reach = Math.min(c.dist, Math.max(0, walk.ray(AT, D, c.dist + 0.8) - 0.8)); c.near = c.near === undefined || reach < c.near ? reach : c.near + (reach - c.near) * (1 - Math.exp(-dt * 6)); cam.position.copy(AT).addScaledVector(D, Math.max(1, Math.min(c.near, c.dist) - 0.4)); if (cam.position.y < 0.5 && p.pos.y > -1) cam.position.y = 0.5; cam.lookAt(AT); clearView(cam, walk.ray, cam.position.distanceTo(AT));
  // (a window at the side: the picture moves over, so that you still see yourself)
  const want = g.ui.side && !g.free.on ? g.ui.free : 0;   // (you stand in the middle of what the window leaves free)
  c.shift += (want - c.shift) * (g.still ? 1 : 1 - Math.exp(-dt * 7)); const px = Math.abs(c.shift) < 0.002 ? 0 : Math.round(c.shift * g.w); if (px !== (g.shifted || 0)) { g.shifted = px; if (px) cam.setViewOffset(g.w, g.h, px, 0, g.w, g.h); else cam.clearViewOffset(); }
}

// ---------------- the loop ----------------
const IN = { x: 0, z: 0, jump: false, press: false, face: null };
function loop(at) {   // at: the time this picture is for. The server's clock comes in whole milliseconds, so it's followed softly
  const g = G; if (!g) return; g.raf = requestAnimationFrame(loop); const raw = Math.max(0, at - g.at) / 1000, dt = Math.min(raw, 0.25), off = now() - at; g.at = at; g.clock = Math.abs(off - g.clock) < 200 ? g.clock + (off - g.clock) * 0.02 : off; const ms = at + g.clock, t = ms / 1000 % 9000; adapt(raw);
  if (g.free.on) { g.turn.tick(dt, g.free, FLOOR, ROOF); g.free.move(dt, g.keys, g.joy, !!(g.chat && g.chat.typing) || over3()); } else g.turn.tick(dt, g.cam, -1.1, 1.35);
  if (!g.sideways) you(dt, t); everyone(dt, t, ms); mouseTick(dt); camera(dt); g.free.view(dt, g.camera, g.run.pos); const q = g.free.focus(g.run.pos); g.hall.update(t); g.shops.update(t, dt, q); if (g.playing) { prompt(); goalTick(); g.ui.tick(ms); }
  g.sun.target.position.set(q.x, 0, q.z); g.sun.position.set(q.x + g.sunAt[0] * 90, g.sunAt[1] * 90, q.z + g.sunAt[2] * 90); g.dome.position.copy(g.camera.position); g.sfx.listen(g.run.pos); if (t > g.stream || t < g.stream - 5) { g.stream = t + 1.1; g.sfx.play('stream', { at: { x: 0, y: 2, z: 12 } }); const d = new Date(), m = d.getMinutes(); if (g.minute !== m) { if (m === 0 && g.minute !== undefined && g.playing) strike(d.getHours() % 12 || 12); g.minute = m; sky(byHour()); } } bubbles();
  { const v = g.veil; v.is += clamp(v.to - v.is, -dt * 3, dt * 6); const key = v.is.toFixed(2); if (key !== v.shown) { v.shown = key; const el = $q('.mh-veil'); el.style.opacity = key; el.style.visibility = v.is < 0.01 ? 'hidden' : ''; } } g.gl.render(g.scene, g.camera);
}
function you(dt, t) {
  const g = G, p = g.run, { keys: k, joy } = g.auto.on ? g.auto.hold(dt, g.cam.yaw) : g.free.on ? REST : g, n = now(); if (g.free.on) g.press = false; let fx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + joy.x, fz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + joy.y; if (g.chat && g.chat.typing && !g.auto.on) fx = fz = 0; const m = Math.hypot(fx, fz);
  const s = (m > 1 ? 1 / m : 1) * 0.9, y = g.cam.yaw; IN.x = (fx * Math.cos(y) + fz * Math.sin(y)) * s; IN.z = (-fx * Math.sin(y) + fz * Math.cos(y)) * s; IN.jump = !!k[' ']; IN.press = g.press; IN.lock = !!g.lock; IN.face = g.lock || (g.turning && m > 0.05) ? y + Math.PI : null; g.press = false; if (m > 0.05) g.lookBack = null;
  p.move(dt, IN); if (p.pos.y < -15) goTo(0, 52, Math.PI); if (p.moving && g.emote) endEmote(); if (g.emote && n > g.emoteEnds) endEmote(); const run = Math.hypot(p.vel.x, p.vel.z);
  g.p.animate(dt, t, { speed: p.moving ? run : 0, act: p.act, emote: g.emote, lean: p.moving ? run / 24 * 0.07 : 0, tilt: clamp(-p.turn * 0.012, -0.12, 0.12) * (p.moving ? 1 : 0), ground: p.ground ? 0 : 1 }); g.carry.arm(dt, !!g.emote); g.p.place(p.pos, p.yaw, p.lag, g.camera.position); if (g.net && g.playing) g.net.sendPos({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.yaw, a: p.act, hp: 100 });
  // which shop you're in: its bell rings, whoever sells there waves, and what you tried on stays there
  const q = p.pos, w = g.places.find(a => { const dx = q.x - a.x, dz = q.z - a.z, lx = dx * Math.cos(a.ry) - dz * Math.sin(a.ry), lz = dx * Math.sin(a.ry) + dz * Math.cos(a.ry); return Math.abs(lx) < 13 && lz < (g.inShop === a ? 0.6 : -1.2) && lz > -22 && Math.abs(q.y - a.y) < 9; }) || null;
  if (w !== g.inShop) { g.inShop = w; if (w) { g.ui.title(w.s.name); g.sfx.play('bell', { volume: 0.8 }); w.t.keeper.wave = 1.5; if (g.goal === w) g.goal = null; if (w.s.cat && !g.bought.length && g.seen.size < g.seen.add(w.s.id).size && g.seen.size === STORES) egg('justlooking'); } else { if (g.trying) tryOn(null); g.ui.left(); } }
}
// what you can use from where you stand
function nearest(alone) {   // (alone: without the other people)
  const g = G, q = g.run.pos; let best = null, far = 99; const look = (x, y, z, r, label, run, more = 0) => { const d = Math.hypot(q.x - x, q.z - z) - more; if (d < r && d < far && Math.abs(q.y - y) < 5) { far = d; best = { label, run }; } };
  for (const s of g.spots) { const n = s.shop.name; look(s.x, s.y, s.z, s.r, s.kind === 'atm' ? 'Use ATM' : s.shop.id === 'bank' ? 'Ask for a Loan' : `Shop at ${n}`, () => { const t = g.shops.list.find(x => x.s === s.shop); if (s.kind === 'counter') t.keeper.wave = 1.2; g.ui.open(s.kind === 'atm' ? 'atm' : s.shop.id === 'bank' ? 'atm' : 'shop', { shop: s.shop.id, tab: s.shop.id === 'bank' && s.kind !== 'atm' ? 'loan' : undefined }); }); }
  look(DOOR.x, 0, DOOR.z, 3.4, 'Leave the Main Hall', () => close()); if (!g.held) look(WELL.x, 0, WELL.z, 11.4, 'Throw a Coin', toss); const ready = g.held === 'phone' || g.held === 'cash';
  if (!alone) for (const o of g.others.values()) if (o.p.root.visible) { const r = o.p.root.position, name = o.data.name || o.uid; look(r.x, r.y, r.z, 6, g.held === 'phone' ? `Frixion Cash with ${name}` : g.held === 'cash' ? `Give Cash to ${name}` : name, () => g.ui.open(g.held === 'phone' ? 'pay' : g.held === 'cash' ? 'pay' : 'person', { uid: o.uid, kind: g.held === 'cash' ? 'cash' : 'app' }), ready ? 6 : 0); }
  return best;
}
const HAND = { wallet: 'Open Wallet', phone: 'Use Phone', card: 'Show Card', bag: 'Open Bag', cash: 'Count Cash' };
function prompt() {
  const g = G; if (g.free.on) { g.ui.prompt(g.touch ? 'Leave' : 'Leave Freecam', 'P'); return; } if (g.ui.isOpen) { g.ui.prompt(null); return; } const u = nearest(); if (u) { g.ui.prompt(u.label); return; }
  const t = g.held && (g.touch || now() - g.heldAt < 3500) ? thing(g.held) : null; g.ui.prompt(t ? HAND[t.kind] : null);
}
function interact() { const g = G; if (g.free.on) { freecam(false); return; } if (g.ui.isOpen) { g.ui.close(); return; } if (now() - (g.used || 0) < 250) return; g.used = now(); const u = nearest(); if (u) u.run(); else if (g.held) use(g.held); }
// ---------------- walking by itself, for HELLDIVE (ocrng/auto.js, window.FxGame) ----------------
const BODY = runner(() => G, { RUN, JUMP, GRAVITY, R, H, STEP, speed: () => RUN * 0.9, world: () => 'hall', off: () => (G.free.on ? 'Freecam is on.' : G.sideways ? 'The phone has to be turned sideways first.' : '') });
const WORDS = { bank: 'money cash loan credit', hats: 'hat hair head', clothes: 'shirts pants clothing tailor', bags: 'bag backpack umbrella', optics: 'glasses faces masks', titles: 'titles title engraving', badges: 'badges badge medals', decorations: 'avatar decorations decoration masks crown', banners: 'banners banner', nameplates: 'nameplates nameplate', frames: 'profile frames frame', effects: 'profile effects effect', themes: 'themes theme paint', fonts: 'fonts font letters', music: 'music songs records', pings: 'pings ping sounds bells' };
const SELLS = { hats: 'hats and hair', clothes: 'shirts and pants', bags: 'bags and backpacks', optics: 'glasses and faces', titles: 'titles', badges: 'badges', decorations: 'avatar decorations', banners: 'banners', nameplates: 'nameplates', frames: 'profile frames', effects: 'profile effects', themes: 'themes', fonts: 'fonts', music: 'music', pings: 'ping sounds' };
function hallPlaces() {
  const g = G, q = g.run.pos, n = (x, z, y) => ({ x, y: g.walk.floor(x, y, z, R), z }), by = a => Math.hypot(a.x - q.x, a.y - q.y, a.z - q.z), atm = g.spots.filter(s => s.kind === 'atm').sort((a, b) => by(a) - by(b))[0], l = [];
  for (const s of g.spots) if (s.kind === 'counter') { const m = s.shop; l.push({ id: m.id, name: m.name, to: m.name.replace(/^The /, 'the '), words: `${(WORDS[m.id] || '').split(' ').map(w => `${w} ${w} shop`).join(' ')} shop store ${m.keeper}`, about: `${m.id === 'bank' ? 'Cash, cards and loans' : `Sells ${SELLS[m.id] || 'many things'}`}, on the ${m.up ? 'upper' : 'ground'} floor. ${m.keeper} works here.`, pos: { x: s.x, y: s.y, z: s.z }, near: 2.8, reach: 4.6 }); }
  if (atm) l.push({ id: 'atm', name: 'ATM', to: 'the ATM', words: 'atms cash machine money withdraw deposit', about: 'The nearest cash machine, in the bank.', pos: { x: atm.x, y: atm.y, z: atm.z }, near: 1.4, reach: 2.8 });
  l.push({ id: 'fountain', name: 'Fountain', to: 'the fountain', words: 'well water coin middle', about: 'The fountain in the middle of the ground floor.', pos: n(0, 22.5, 2), near: 1.6 }, { id: 'stairs', name: 'Stairs', to: 'the stairs', words: 'staircase steps', about: 'The wide stairs to the upper floor.', pos: n(0, -31, 2), near: 2 },
    { id: 'clock', name: 'Big Clock', to: 'the big clock', words: 'time landing', about: 'On the north wall, seen from the landing of the stairs.', pos: n(0, -50, 9), near: 2 }, { id: 'upstairs', name: 'Upper Floor', to: 'the upper floor', words: 'upstairs second floor gallery balcony up', about: 'The galleries with eight more shops.', pos: n(Math.sign(q.x) * 27 || 27, -28, 18), near: 2.5 },
    { id: 'downstairs', name: 'Ground Floor', to: 'the ground floor', words: 'downstairs first floor down', about: 'The hall with the fountain and eight shops.', pos: n(0, -26, 2), near: 2.5 }, { id: 'entrance', name: 'Entrance', to: 'the entrance', words: 'door exit spawn start', about: 'The big doors where you came in.', pos: n(0, 53, 2), near: 2 }); return l;
}
function helldive() {
  const g = G; g.unoffer = offerGame(g.auto, {
    name: 'The Main Hall', at: () => g.run.pos, list: hallPlaces, ready: () => (G !== g || !g.playing ? 'The Main Hall is not open yet.' : g.sideways ? 'The phone has to be turned sideways first.' : ''), go() { if (g.free.on) freecam(false); },
    now() { const q = g.run.pos, by = p => Math.hypot(p.pos.x - q.x, p.pos.y - q.y, p.pos.z - q.z), l = hallPlaces().sort((a, b) => by(a) - by(b))[0], f = by(l); return `${g.inShop ? `The character is in ${g.inShop.s.name}.` : f < 7 ? `The character is at ${l.to}.` : `The nearest place is ${l.to}, ${Math.round(f)} studs away.`}\nIt is on the ${q.y > 12 ? 'upper' : 'ground'} floor.`; },
    use() { const u = nearest(true); if (!u) return null; if (g.ui.isOpen) g.ui.close(); g.used = now(); u.run(); return { ok: u.label }; },
  });
}
// ---------------- the fountain and the big clock ----------------
const egg = id => { if (API().egg) API().egg(id); };
// A coin for the water, from nobody's money. The others see it too (coin: when, in your entry of net.js). (an easter egg: the third one)
function toss() { const g = G, n = now(), q = g.run.pos; if (n - (g.tossed || 0) < 700) return; g.tossed = n; if (g.emote) endEmote(); g.run.yaw = Math.atan2(WELL.x - q.x, WELL.z - q.z); g.net.update({ coin: Math.round(n) }); throwCoin(g.carry, q, () => { if (++g.coins === 3) egg('threecoins'); }); }
function throwCoin(carry, q, done) { const g = G, at = { x: q.x, y: 2, z: q.z }; carry.toss(); g.sfx.play('whoosh', { at, volume: 0.25 }); g.hall.toss(q.x, q.y + 4, q.z, () => { if (G !== g) return; g.sfx.play('plop', { at }); if (done) done(); }); }
// A full hour: as many strokes as the clock shows. (an easter egg: being there)
function strike(n) { const g = G; for (let i = 0; i < n; i++) setTimeout(() => { if (G === g) g.sfx.play('toll', { volume: 0.8 }); }, i * 2200); egg('onthedot'); }
// the sign that shows where the shop from the map is
function goalTick() {
  const g = G, el = $q('.mh-goal'), p = g.goal; if (!p || g.free.on) { if (!g.goalOff) { g.goalOff = true; el.classList.add('hidden'); } return; } if (g.goalOff !== false) { g.goalOff = false; el.classList.remove('hidden'); } const up = p.s.up && g.run.pos.y < 9, down = !p.s.up && g.run.pos.y > 9;
  W.set(p.x, p.y + 10.5, p.z); const d = Math.hypot(p.x - g.run.pos.x, p.z - g.run.pos.z); W.project(g.camera); const back = W.z > 1; let x = back ? -W.x : W.x, y = back ? -1 : W.y; const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.74); if (back || m > 1) { x /= m || 1; y /= m || 1; }
  el.style.transform = `translate(${((x * 0.5 + 0.5) * g.w).toFixed(1)}px, ${((-y * 0.5 + 0.5) * g.h).toFixed(1)}px) translate(-50%, -50%)`; $q('i', el).style.transform = `rotate(${(back || m > 1 ? Math.atan2(x, y) : Math.PI).toFixed(2)}rad)`; const text = p.s.name + (up ? ', upstairs' : down ? ', downstairs' : ''); if ($q('b', el).textContent !== text) $q('b', el).textContent = text; el.style.opacity = clamp((d - 8) / 8, 0, 1).toFixed(2);
}

// ---------------- freecam: P, the button or /freecam (ocrng/freecam.js) ----------------
function freecam(want = !G.free.on) { const g = G; if (!g.playing || want === g.free.on) return; if (!want) { g.free.stop(); return; } if (g.sideways) return; if (g.ui.isOpen) g.ui.close(); g.press = false; g.free.start(g.camera, g.run.pos); }
function freeChanged(on) { const g = G; if (!g) return; if (g.chat && g.chat.typing) document.activeElement.blur(); g.turn.stop(); g.lockFree = false; g.root.classList.toggle('mh-free', on); const b = $q('.mh-menu [data-do=freecam]'); if (b) b.setAttribute('aria-pressed', String(on)); g.sfx.play('click'); if (wants()) grab(); else drop(); }

// ---------------- everyone else ----------------
function add(uid, d) { const g = G; if (g.others.has(uid)) return update(uid, d); const p = createPerson(g.scene, { name: d.name || uid, glove: null, still: g.still, low: isLow(g.settings.graphics) }); g.others.set(uid, { uid, data: d, p, carry: createCarry(p, { still: g.still, low: isLow(g.settings.graphics) }), track: createTrack(), speed: 0 }); update(uid, d); }
function update(uid, d) { const g = G, o = g.others.get(uid); if (!o) return add(uid, d); if (!d) return; o.data = d; dressOther(o); if (Number.isFinite(d.coin) && d.coin !== o.coin) { o.coin = d.coin; const n = now(); if (g.playing && o.p.root.visible && Math.abs(n - d.coin) < 5000 && n - (o.tossed || 0) > 500) { o.tossed = n; throwCoin(o.carry, o.p.root.position); } } o.carry.set(isHeld(d.hold) ? d.hold : null); if (g.ui) { offered(uid, d); g.ui.show(); } }
function remove(uid) { const g = G, o = g.others.get(uid); if (!o) return; o.carry.dispose(); o.p.dispose(); g.others.delete(uid); g.asks.delete(uid); const b = g.bubbles.get(uid); if (b) { b.el.remove(); g.bubbles.delete(uid); } if (g.offer && g.offer.to === uid) over(); g.ui && g.ui.show(); }
const NOTHING = lookHash(null);
function dressOther(o) {   // (their look, when the number they send is a new one; the same player again after 5 seconds at the earliest, then 10, 20 and so on)
  const g = G, hash = o.data.look, n = now(), L = g.looks.get(o.uid); if (!Number.isInteger(hash) || hash === (o.look ?? NOTHING)) return; const put = (x, l) => { x.look = hash; dress(x.p, l, API().avatarItems, () => G === g && x.look === hash && g.others.get(x.uid) === x).catch(() => {}); };
  if (hash === NOTHING) { put(o, cleanLook(null)); return; } if (L && L.hash === hash) { if (L.look) put(o, L.look); return; } if (!API().avatarOf || (L && n < L.next)) return; const times = L && n < L.next + 600000 ? L.times + 1 : 0, read = { hash, times, next: n + Math.min(600000, 5000 * 2 ** times), look: null }; g.looks.set(o.uid, read);
  (async () => { const l = cleanLook(await API().avatarOf(o.uid, hash)); if (G !== g || g.looks.get(o.uid) !== read) return; read.look = l; const x = g.others.get(o.uid); if (x) put(x, l); })().catch(() => {});
}
function everyone(dt, t, ms) {
  const g = G, floor = (x, y, z) => g.walk.floor(x, y, z);
  for (const o of g.others.values()) {
    const p = o.p, s = o.track.last ? o.track.update(dt, ms, floor) : null; if (!s) { p.root.visible = false; continue; } const sp = Math.min(40, Math.hypot(s.vx, s.vz)), e = typeof o.data.emote === 'string' ? o.data.emote : null; o.speed += (sp - o.speed) * (1 - Math.exp(-dt * 12)); p.root.visible = true; p.tag.visible = g.settings.names;
    p.tag.draw(o.data.name || o.uid, null); p.animate(dt, t, { speed: s.a === 1 ? Math.max(o.speed, 9) : 0, act: s.a, emote: e, lean: s.a === 1 ? 0.07 : 0, tilt: 0, ground: 0 }); o.carry.arm(dt, !!e); p.place(s, s.r, 0, g.camera.position);
  }
}

// ---------------- chat, bubbles and emotes ----------------
function chat() {
  const g = G, api = API(); g.chat = createChat({ host: g.root, rtdb: api.rtdb, uid: g.me.uid, name: g.me.name, path: 'hall/chat', onMessage: (uid, name, text) => bubble(uid, text), touch: g.touch, onCommand: (cmd, args) => { if (cmd === 'e' || cmd === 'emote') { const plain = s => s.toLowerCase().replace(/\s+/g, ''), l = ringList().filter(Boolean), x = l.find(q => plain(q.name) === plain(args.join(''))); if (x) emote(x.id); else g.chat.system('Emotes: ' + l.map(q => '/e ' + q.name.toLowerCase()).join(', '), '#c9c2b0'); return true; } if (cmd === 'dance' || cmd === 'wave') { emote(cmd); return true; } if (cmd === 'freecam' || cmd === 'unfreecam') { freecam(cmd === 'freecam' && !g.free.on); return true; } return false; },
    welcome: `Welcome to the Main Hall. ${g.touch ? 'Type' : 'Press / to chat, and type'} /help for commands.`, help: `/e and a name, like /e dance: emotes.${g.touch ? '' : ' The Period key shows them all.'} /freecam: fly around with the camera${g.touch ? '' : ' (WASD, Space, Q)'}, and again to go back. /clear: clear the chat.` });
}
function bubble(uid, text) { const g = G; let b = g.bubbles.get(uid); if (!b) { const el = document.createElement('div'); el.className = 'oc-bubble'; $q('.mh-bubbles').appendChild(el); b = { el }; g.bubbles.set(uid, b); } b.el.textContent = text; b.until = now() + 7000; }
function bubbles() {
  const g = G; for (const [key, b] of g.bubbles) {
    const o = key === g.me.uid ? g : g.others.get(key), r = o && o.p.root; if (b.until < now()) { b.el.remove(); g.bubbles.delete(key); continue; } if (!r || !r.visible) { b.el.style.display = 'none'; continue; }
    W.copy(r.position); W.y += o === g ? 5.8 : o.p.tag.position.y + 1.2; const d = W.distanceTo(g.camera.position); W.project(g.camera); if (W.z > 1 || d > 90) { b.el.style.display = 'none'; continue; } b.el.style.display = ''; b.el.style.transform = `translate(${((W.x * 0.5 + 0.5) * g.w).toFixed(1)}px, ${((-W.y * 0.5 + 0.5) * g.h).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
const ringOpen = () => !!(G && G.ring && G.ring.isOpen), ringList = () => { const e = API().emotes ? API().emotes() : { all: FREE_EMOTES, ring: FREE_EMOTES.map(x => x.id) }; return e.ring.map(id => e.all.find(x => x.id === id) || null); };
function toggleRing() { const g = G; if (ringOpen()) { closeRing(); return; } if (g.ui.isOpen) g.ui.close(); g.ring.open(ringList()); drop(); }
function closeRing() { if (ringOpen()) { G.ring.close(); grab(); } }
function emote(id) { const g = G, it = g.items && g.items.get(id); if (!isFreeEmote(id) && !(it && it.move)) return; const loops = it ? it.move.loop : id === 'dance'; g.emote = id; g.emoteEnds = now() + (loops ? 20 : it ? it.move.len : 6) * 1000; g.net.update({ emote: id }); }
function endEmote() { const g = G; if (!g.emote) return; g.emote = null; g.net.update({ emote: null }); }
