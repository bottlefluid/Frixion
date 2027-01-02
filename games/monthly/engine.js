// ============================================================
// THE MONTHLY GAMES (2027, one every month): everything they share. Opening and closing, the title screen, saving, playing
// together, keys, mouse and touch, the camera, walking, the other people, chat, emotes, freecam and the Owner's panel.
//   world.js   land, sky, snow, trees by the hundred, fire     hand.js   what people hold       sound.js   sounds made in code
//   room.js    playing together                                ui.js     bars, menus, windows   icons.js   drawn signs
// Each game has a folder of its own and hands in a "spec":
//   id, name, short (one line about it), friends (0 or 5), look (its colors), css, sounds, models, hold, uses, pages, bars, keys, how
//   build(g)            makes the place: returns { walk, solids, dispose }
//   title(g, dt, t)     moves the camera behind the title screen
//   start(g, data, as)  data: the saved world or null, as: 'own' (alone, or others may come) or 'guest'
//   tick(g, dt, t)      every picture while somebody plays       after(g, dt, t)   the same, once you have moved
//   pack(g)             what is saved                            stop(g)           the game goes away
//   lobby               a second spec (Object.create of the first) for a place you walk around in before you play, in place of the title
//                       screen: its own build, start, tick, near and so on. It is there first, the game's place is built behind it.
//                       Both builds then return root (a THREE.Group), and friends meet there in rooms of their own (id + '-lobby')
//   slots(g)            what you carry: { id, k, name, pic or icon, n or t, on }; pack.js keeps its order, the key ` opens the inventory.
//                       pick(g, i) uses number i of that list, fixed(g): the bar is something else right now and stays as the game gives it,
//                       digit(g, i): a number key the game wants for itself (true: it took it)
//   use(g), near(g), tell(g), joined, left, event, state, owner, move(g, IN, dt), camera(g, dt)
// Frixion's server (functions/_lib/frixion-monthly.js) keeps the saves, says when a game is open and counts what counts.
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { freeShapes, LOOK } from '../unusual/build.js';
import { AIR, tickAir, createPuffs, pictures, freeWeather } from './world.js';
import { createCloset, createHand } from './hand.js';
import { createSound } from './sound.js';
import { createRoom } from './room.js';
import { createUi, POPS } from './ui.js';
import { createPops, popsWanted, setPops, typingOver, shakeWanted } from '../ocrng/pops.js';
import { createPerson, createRunner, createTrack, dress, cleanLook } from '../slapfall/player.js';
import { FREE_EMOTES, isFreeEmote, lookHash } from '../avatar/items.js';
import { freeShared } from '../avatar/f6.js';
import { LEVEL_NAMES, why, LOWEST, isLow, startLevel, levelPicked, begin, begun, each, tidy, tidied, makeGl, setLevel, shadows, lowRatio, warm, drawOnce, onLost, gaveUp, leave } from '../ocrng/card.js';
import { createEmoteRing } from '../avatar/ring.js';
import { createTurn } from '../ocrng/turn.js';
import { createFreecam, clearView, FLOOR, ROOF, REST } from '../ocrng/freecam.js';
import { createChat } from '../ocrng/chat.js';
import { wholeScreen } from '../ocrng/phone.js';

const API = () => window.FrixionGameAPI, TURN = 0.0315;
let G = null;
export const sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $q = (s, el) => (el || G.root).querySelector(s), now = () => (G && G.room ? G.room.now() : Date.now());
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };
const calm = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = () => API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
const frames = n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); setTimeout(r, 400); });
const QUIET = { play() {}, loop() {}, listen() {}, set() {}, resume() {}, dispose() {} };
const css = (id, href) => { if (document.getElementById(id)) return null; const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = href; const p = new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 4000); }); document.head.appendChild(l); return p; };

// ---------------- opening and closing ----------------
// early: the Owner's Early Access, with a save of its own. join: a friend's name, straight into their game
export async function play(spec, { early = false, join: friend = null, base } = {}) {
  if (G) { if (friend && !early && !G.early && G.spec && (G.game || G.spec).id === spec.id) follow(friend); return; } tidied(); const api = API(), me = api.me(), styles = [css('mg-css', new URL('./monthly.css', import.meta.url).href), spec.css && css('mg-css-' + spec.id, new URL(spec.css, base).href), spec.font && css('mg-font-' + spec.id, spec.font)];
  const g = G = {
    spec, early, base, me: { uid: me.uid, name: me.name }, root: shell(spec), listeners: [], others: new Map(), looks: new Map(), keys: {}, joy: { x: 0, y: 0 }, press: false, still: calm(), sfx: QUIET, closed: false, bubbles: new Map(), mode: 'load', dirty: false, savedAt: 0, clock: 0, at: 0, t: 0,
    cam: { yaw: 0, pitch: 0.3, zoom: 19, dist: 19, side: 0, kp: 0, kr: 0, vp: 0, vr: 0, up: 4.4 }, turn: createTurn(), free: createFreecam({ far: spec.far || 160, speed: 34, still: () => !!(G && G.still), changed: freeChanged }), veil: { is: 0, to: 0 }, own: { safe: false, fly: false, speed: 1, jump: 1, size: 1 }, owner: false, held: null, pace: 1, rooted: false, size: 1, used: 0,
    now, on, say: (t, k) => g.ui && g.ui.say(t, k), kick, bubble, emote, endEmote, hold, saveSoon: () => { g.dirty = true; }, save, ask, close: () => stop(), clamp, grab, drop, freecam, playAs, toTitle, setting, talk: path => { if (path) chat(path); else if (g.chat) { g.chat.destroy(); g.chat = null; } }, letGo: uid => remove(uid), saved: () => { const l = lastSave(); return l ? l.w : null; }, count: 0, pointer, middle, ground: (x, z) => g.world.land ? g.world.land.ground(x, z) : 0, send: (type, data, to) => g.room.send(type, data, to), get host() { return g.room.isHost; }, get low() { return isLow(g.settings.graphics); }, get size1() { return g.room.size; },
  };
  g.settings = readSettings(spec, api); const gone = () => g.closed || G !== g, step = (v, t) => { const b = $q('.mg-load i b'); if (b) b.style.width = Math.round(v * 100) + '%'; };
  if (early) g.root.dataset.early = ''; if (friend && spec.friends) g.coming = friend; document.body.appendChild(g.root); document.body.classList.add('monthly-open'); if (isTouch()) g.unwhole = wholeScreen(spec.look.back || '#10141c');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__mgDebug = { state: () => G, THREE };   // (for test scripts on your own computer)
  try {
    await Promise.all(styles.filter(Boolean)); await sleep(30); if (gone()) return;
    const L = spec.lobby, hooks = which => ({
      ...(api.personOf ? { nameOf: uid => api.personOf(uid).then(p => p && p.name) } : {}),
      joined: (uid, d) => { if (g.room.host === g.me.uid && !g.room.isAll && !friendly(uid)) { g.room.kick(uid); return; } add(uid, d); if (!g.lobby && now() - g.joinedAt > 2500) tellAll(`${d.name || uid} joined the game.`); if (g.spec.joined) g.spec.joined(g, uid); g.ui.show(); }, changed: update,
      left: uid => { const o = g.others.get(uid); if (!o) return; if (!g.lobby) tellAll(`${o.data.name || uid} left the game.`); remove(uid); if (g.spec.left) g.spec.left(g, uid); g.ui.show(); },
      pos: heard, event: (from, type, data) => { if (g.mode === 'play') g.spec.event(g, from, type, data); }, state: (key, data) => { if (g.mode === 'play') g.spec.state(g, key, data); else (g.early1 ||= new Map()).set(key, data); },
      // (only the room you're in counts. When it ends while the game is still loading, playAs() looks at it afterwards)
      over: why2 => { if (g.room !== g.rooms[which]) return; if (g.mode === 'going') { if (!L || which === 'game') g.lost1 = why2; return; } if (g.mode !== 'play') return; if (g.lobby) { g.spec.over(g, why2); return; } if (g.host) { goOn(why2); return; } const t = overText(g, why2); toTitle(false); g.ui.say(t, 'bad'); },
    }); g.rooms = { game: createRoom(api.rtdb, api.firebase, g.me.uid, spec.id, hooks('game')) }; if (L) { g.rooms.lobby = createRoom(api.rtdb, api.firebase, g.me.uid, spec.id + '-lobby', hooks('lobby')); g.game = spec; g.spec = L; g.lobby = true; g.places = {}; } g.room = g.rooms.lobby || g.rooms.game;
    begin(spec.id, g.settings.graphics); renderer(); LOOK.uGlow.value = 1; LOOK.uLamp.value = 1; const state = ask('state'); state.catch(() => {}); step(0.08);
    try { g.sfx = createSound(spec.sounds); g.sfx.set({ sound: g.settings.sound }); } catch (e) {}
    g.puffs = createPuffs(g.scene, g.still, g.low); g.world = await g.spec.build(g, v => { if (gone()) throw new Error('left'); step(0.08 + v * 0.6); return sleep(0); }); if (gone()) return; if (L) g.places.lobby = g.world;
    g.closet = createCloset(spec.models || {}, spec.hold || {}, spec.uses || {}, { still: g.still, low: g.low }); g.pics = {}; step(0.7);
    let S = null; try { S = await state; } catch (e) { if (e && e.status === 403) throw e; g.offline = true; } if (gone()) return; if (S) { g.save1 = S; g.readAt = performance.now(); g.owner = !!S.owner; g.skew = (+S.now || Date.now()) - Date.now(); }
    g.p = createPerson(g.scene, { name: g.me.name, glove: null, still: g.still, low: g.low, mine: true }); g.hand = createHand(g.closet, g.p, { still: g.still }); g.p.root.visible = false; g.run = createRunner(HOOKS); g.touch = isTouch(); g.ui = createUi(g, UI); input(); g.pops = createPops(g.root, [...POPS, ...(spec.pops || [])]); if (!spec.own) dressMe();
    if (g.world.walk) { g.run.enter({ walk: g.world.walk, place: g.world }); g.run.put(0, g.ground(0, 0) + 0.1, 0, 0); }
    g.ring = createEmoteRing({ host: g.root, corner: 12, touch: () => g.touch, still: () => g.still, onPick: e => { emote(e.id); grab(); } }); on(window, 'pointerdown', e => { if (ringOpen() && !g.ring.has(e.target)) closeRing(); }, true);
    if (L) L.start(g); else spec.title(g, 0, 0); const bad = await warm(g.gl, g.scene, g.camera, { over: gone, step: v => step(0.7 + v * 0.3) }); if (gone() || gaveUp(g.gl)) return; if (bad && g.settings.graphics !== 'lowest') { g.lower('lowest'); return; }
    begun(); g.at = performance.now(); g.mode = L ? 'play' : 'title'; if (L) { g.p.root.visible = true; g.savedAt = g.at; } g.raf = requestAnimationFrame(loop); await frames(3); if (gone()) return; step(1); on(document, 'visibilitychange', () => { if (document.hidden) save(true); unseen(); }); on(window, 'pagehide', () => save(true));
    if (!early && api.playing) api.playing(spec.name); await sleep(60); if (gone()) return; if (L) { await drawOnce(g.scene, [g.scene], { next: () => frames(1), over: gone, most: () => [8e6, 80] }); if (gone()) return; } $q('.mg-load').classList.add('gone'); setTimeout(() => { if (!gone()) $q('.mg-load').remove(); }, 700); if (L) { g.ui.play(); g.ui.show(); } else g.ui.title(true); g.pops.enter(); if (spec.pics) drawPics(g, gone); if (L) { g.ready = later(g, gone); g.ready.catch(() => {}); if (g.offline) g.ui.say('The server can\'t be reached. Your game is saved in this browser until it can.', 'bad'); }
    if (!L) g.ready = enough(g, stock(g, spec, [g.scene], gone, v => { g.done = v; }));
    if (g.coming) follow(g.coming);
  } catch (e) {
    if (gone() || gaveUp(g.gl)) return; console.error(e); api.toast(e && e.said ? e.message : `${spec.name} could not load. Try again in a moment.${why(e)}`, 'error'); stop();
  }
}
export function stop() {
  const g = G; if (!g || g.closed) return; each([() => { if (g.mode === 'play') save(true); }]); g.closed = true; cancelAnimationFrame(g.raf);
  each([begun, () => { if (g.sizes) g.sizes.disconnect(); }, ...Object.values(g.rooms || {}).map(r => () => r.end()), () => { if (!g.early && API().playing) API().playing(''); }, () => { if (g.pops) g.pops.stop(); }, () => { if (g.unseen) g.unseen(); }, ...['chat', 'ui', 'ring'].map(k => () => { if (g[k]) (g[k].destroy || g[k].dispose)(); }),
    ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)), () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFull) document.exitFullscreen().catch(() => {}); },
    () => { if (g.world) g.spec.stop(g); }, () => { if (g.lobby) g.game.stop(g); else if (g.game) g.game.lobby.stop(g); }, () => g.sfx.dispose(), leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]);
  document.body.classList.remove('monthly-open'); G = null;
  // (Frixion is back. The graphics card lets go of everything at once, so the rest is only this page's own memory)
  const places = (g.places ? Object.values(g.places) : [g.world]).filter(w => w && w.dispose);
  tidy([() => { if (g.gl) { freeShared(); freeShapes(); freeWeather(); g.gl.dispose(); g.gl.forceContextLoss(); } }, ...[...g.others.values()].flatMap(o => [() => o.hand.dispose(), () => o.p.dispose()]), ...['hand', 'p', 'closet'].map(k => () => { if (g[k]) g[k].dispose(); }), ...places.flatMap(w => w.parts ? w.parts() : [() => w.dispose()]), () => { if (g.puffs) g.puffs.dispose(); }]);
}
export const isOpen = () => !!G;
function readSettings(spec, api) { let s = {}; try { s = JSON.parse(localStorage.getItem('monthly.settings')) || {}; } catch (e) {} return { sound: 0.7, shake: true, camera: 1, names: true, shiftLock: true, picked: false, ...s, pops: popsWanted(), graphics: startLevel(spec.id, s.graphics, s.picked, api.isMobile()) }; }
function setting(k, v) {
  const g = G; g.settings[k] = v; if (k === 'pops') { setPops(v); return; } if (k === 'graphics') { g.settings.picked = true; levelPicked(g.spec.id); } try { localStorage.setItem('monthly.settings', JSON.stringify({ ...g.settings, graphics: g.settings.picked ? g.settings.graphics : undefined })); } catch (e) {}
  g.sfx.set({ sound: g.settings.sound }); if (k === 'graphics') { setLevel(g.gl, v); g.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); g.w = 0; g.fit(); if (g.spec.graphics) g.spec.graphics(g); } if (k === 'shiftLock' && !v) setLock(false);
}
function shell(spec) {
  const r = document.createElement('div'); r.id = 'monthly'; r.dataset.game = spec.id; for (const k in spec.look) r.style.setProperty('--' + k, spec.look[k]);
  r.innerHTML = `<canvas class="mg-canvas"></canvas><div class="mg-edge"></div><div class="mg-red"></div><div class="mg-bubbles"></div>
  <div class="mg-pad hidden"><div class="mg-stick"><i></i></div><button type="button" class="mg-b mg-b-use hidden"></button><button type="button" class="mg-b mg-b-item hidden" aria-label="Use"></button><button type="button" class="mg-b mg-b-more hidden"></button><button type="button" class="mg-b mg-b-run hidden" aria-label="Sprint"><svg viewBox="0 0 48 48"><path d="M12 14l10 10-10 10M25 14l10 10-10 10"/></svg></button><button type="button" class="mg-b mg-b-jump" aria-label="Jump"><svg viewBox="0 0 48 48"><path d="M13 27L24 15l11 12M24 16v21"/></svg></button><button type="button" class="mg-b mg-b-down" aria-label="Down"><svg viewBox="0 0 48 48"><path d="M13 21l11 12 11-12M24 32V11"/></svg></button></div>
  <div class="mg-lock hidden"></div><div class="mg-veil"></div><div class="mg-wait hidden"><i></i></div><div class="mg-load"><b>${spec.name}</b><i><b></b></i></div>
  <div class="mg-turn hidden"><b>Turn your phone sideways</b><button type="button" class="mg-out">Leave</button></div>`; return r;
}

// ---------------- the server ----------------
let queue = Promise.resolve();
function ask(action, body = {}, o) { const g = G, p = queue.then(() => API().monthlyCall(action, { ...body, game: g.spec.id, early: g.early || undefined }, o)); queue = p.catch(() => {}).then(() => sleep(170)); return p.then(a => { if (G === g && a && a.me && action !== 'board') { g.save1 = { ...(g.save1 || {}), me: a.me }; if (g.ui) g.ui.show(); } return a; }, e => { e.said = true; throw e; }); }
// The world is written down every two minutes when something has changed, and when you go. A copy stays in this browser, in case the server can't be reached.
const PAGE = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);   // this page, for the server
const kept = () => `monthly.${G.spec.id}${G.early ? '.e' : ''}.${G.me.uid}`;
function save(now1) {
  const g = G; if (g && now1 && g.mode === 'play' && !g.lobby && !g.host && g.spec.parting) g.spec.parting(g); if (!g || g.mode !== 'play' || g.lobby || !g.dirty || !g.host) return; let blob; try { blob = JSON.stringify({ v: 1, t: Date.now() + (g.skew || 0), w: g.spec.pack(g) }); } catch (e) { console.error(e); return; } g.dirty = false; g.savedAt = performance.now(); try { localStorage.setItem(kept(), blob); } catch (e) {}
  g.wrote = blob; const q = { blob, sum: g.spec.sum ? g.spec.sum(g) : '', since: (g.save1 && g.save1.wiped) || 0, page: PAGE, saw: g.saw || 0, ...(g.claim ? { claim: true } : {}) }; if (g.saving) g.unsent = q;
  if (now1) { API().monthlyCall('save', { game: g.spec.id, early: g.early || undefined, ...q }, blob.length < 60000 ? { keepalive: true } : undefined).catch(() => {}); return; } if (!g.saving) put(g, q);
}
// (one save at a time. What came while it was on its way is sent right after it, also when you're back in the lobby by then)
function put(g, q) {
  const more = () => { const u = g.unsent; g.saving = false; g.unsent = null; if (u && u.since === ((g.save1 && g.save1.wiped) || 0)) { g.dirty = false; put(g, u); } }; g.saving = true;
  ask('save', q).then(a => { if (G !== g) return; if (a && a.gone) { g.saving = false; g.unsent = null; reset(a.wiped); return; } if (a && a.moved) { g.saving = false; g.unsent = null; elsewhere(g); return; } g.offline = false; if (q.claim) g.claim = false; if (g.save1) { g.save1.blob = q.blob; g.save1.sum = q.sum; } more(); }, () => { if (G !== g) return; g.dirty = true; g.savedAt = performance.now() - 60000; more(); });
}
// The Owner has reset you while you were playing: back to the title screen, and nothing of the old world is kept.
function reset(wiped) { const g = G; g.save1 = { ...(g.save1 || {}), blob: null, sum: '', wiped }; try { localStorage.removeItem(kept()); } catch (e) {} toTitle(false); if (!g.game) g.ui.title(true); g.ui.say('Your progress in this game was reset.', 'bad'); ask('play').catch(() => {}); }
// This account has started the game on another device or in another window: that one goes on, and its save is the one that counts. Nothing of this page is written over it
async function elsewhere(g, t = overText(g, 'elsewhere')) { g.dirty = false; try { if (localStorage.getItem(kept()) === g.wrote) localStorage.removeItem(kept()); } catch (e) {} toTitle(false); g.ui.say(t, 'bad'); await fresh1(g); }
// the save as the server has it now (from the title or the lobby, where the page may have been open for hours)
const wrote1 = blob => +(/^\{"v":1,"t":(\d+)/.exec(blob || '') || [])[1] || 0;
async function fresh1(g) { const S = await Promise.race([ask('state').catch(() => null), sleep(4000)]); if (G !== g || !S) return false; g.save1 = { ...(g.save1 || {}), ...S }; g.readAt = performance.now(); return true; }
// what was saved last: the server's or this browser's
function lastSave() { const g = G, l = []; for (const b of [g.save1 && g.save1.blob, (() => { try { return localStorage.getItem(kept()); } catch (e) { return null; } })()]) { try { const v = b && JSON.parse(b); if (v && v.w) l.push(v); } catch (e) {} } const gone = (g.save1 && g.save1.wiped) || 0; return l.filter(v => v.t > gone).sort((a, b) => b.t - a.t)[0] || null; }

// ---------------- from the title screen into the game and back ----------------
// To a friend (the Join button next to them, or their invite): into the game they're in, or beside them in the lobby. They may only
// just be opening it, so it's tried for a while
async function follow(uid) {
  const g = G, spec = g.game || g.spec; g.coming = uid; const off = () => G !== g || g.closed || g.coming !== uid; let why = null;
  try {
    for (let i = 0; i < 12 && g.mode !== 'play' && g.mode !== 'title' && !off(); i++) await sleep(500);
    for (let i = 0; i < 6 && !off(); i++) {
      if (i) await sleep(1400); if (off()) return; if (!g.lobby && g.others.has(uid)) return; const at = await g.rooms.game.find(uid); if (off()) return; if (at) { await playAs({ room: at }); return; }
      if (!spec.lobby) continue; const b = g.lobby && g.others.has(uid) ? g.room.host : await g.rooms.lobby.find(uid); if (off()) return; if (!b) continue;
      if (!g.lobby) { toTitle(); for (let k = 0; k < 60 && !(g.lobby && g.mode === 'play') && !off(); k++) await sleep(100); } if (off()) return; try { if (await g.spec.come(uid, b)) return; } catch (e) { why = e; }
    }
    if (off()) return; const p = API().personOf ? await API().personOf(uid).catch(() => null) : null; if (!off()) g.ui.say(why && why.said ? why.message : `${(p && p.name) || uid} isn't in ${spec.name} right now.`, 'bad');
  } catch (e) { if (!off()) g.ui.say((e && e.message) || 'That did not work. Try again.', 'bad'); } finally { if (g.coming === uid) g.coming = null; }
}
// (party: who started with you from the lobby. They may come in, friends or not)
const friends = { list: new Set(), at: 0 }, friendly = uid => friends.list.has(uid) || !!(G.party && G.party.has(uid)), welcome = () => [...friends.list, ...(G.party || [])];
// The items' pictures are drawn while the title is up already, a few in a frame, so nobody waits for them. What is on the screen comes first.
function drawPics(g, gone) {
  const want = new Set(); g.pics = new Proxy({}, { get(o, k) { if (!(k in o) && typeof k === 'string') want.add(k); return o[k]; } }); for (const k of g.spec.picFirst || []) want.add(k); let n = 0, owed = 0, since = performance.now(), long = 16;
  pictures(g.spec.pics, g.spec.picTurn, { size: isTouch() ? 120 : 150, into: g.pics, want, gone, wait: async () => { const t = performance.now(); const due = [...want].filter(k => g.spec.pics[k] && !Object.hasOwn(g.pics, k)).length; if ((++n % 8 === 0 || owed && !due) && !gone()) g.ui.draw(); owed = due; if (t - since < Math.max(9, long * 0.5)) return; await frames(1); since = performance.now(); long = Math.min(80, since - t); } }).then(() => { if (!gone()) g.ui.draw(); }).catch(e => console.warn(e));
}
// ---------------- a lobby in place of the title screen ----------------
// The game's own place is built while you walk around in the lobby already, a little in every picture
async function later(g, gone) {
  const spec = g.game; let W; try { W = await spec.build(g, v => { if (gone()) throw new Error('left'); g.done = v * 0.7; return frames(1); }); if (gone()) { try { W.dispose(); } catch (e) {} return; } W.root.visible = false; g.places.game = W; } catch (e) { if (gone()) return; console.error(e); throw Object.assign(new Error(`${spec.name} could not load. Close it and try again.`), { said: true }); }
  const bad = await warm(g.gl, g.scene, g.camera, { root: W.root, over: gone, piece: 7, step: v => { g.done = 0.7 + v * 0.15; } }); if (gone() || gaveUp(g.gl)) return; if (bad && g.settings.graphics !== 'lowest') { g.lower('lowest'); return; } await enough(g, stock(g, spec, [W.root], gone, v => { g.done = 0.85 + v * 0.15; }));
}
// What comes up later (things, animals, buildings) is made, gets its programs and is drawn once before it's needed: each would stop the picture for a moment
// in the middle of the game otherwise. spec.stock(g): an iterator of objects to get ready on top of spec.models. Quicker when somebody waits for it, and a slow
// card doesn't keep them waiting: after 3 seconds the game starts, and the rest goes on in small bites
const enough = (g, all) => new Promise(ok => { const t = setInterval(() => { if (g.hurry) { g.hurryAt ||= performance.now(); if (performance.now() - g.hurryAt > 3000) end(); } }, 100), end = () => { clearInterval(t); g.done = 1; ok(); }; all.then(end, end); });
async function stock(g, spec, roots, gone, step) {
  const P = new THREE.Group(), playing = () => g.mode === 'play' && !g.lobby, piece = () => (playing() ? 2 : g.hurry ? 40 : 6), most = () => (playing() ? [2.5e5, 4] : g.hurry ? [6e6, 60] : [1.2e6, 20]); let since = performance.now(); const next = async () => { while (document.hidden && !gone()) await sleep(250); await frames(1); }, rest = async () => { if (performance.now() - since > piece()) { await frames(1); since = performance.now(); } return gone(); };
  try {
    for (const id of Object.keys(spec.models || {})) { P.add(g.closet.copy(id)); if (await rest()) return; } if (spec.stock) for (const o of spec.stock(g)) { if (o) for (const x of [].concat(o)) P.add(x.parent ? x.clone() : x); if (await rest()) return; }
    await warm(g.gl, g.scene, g.camera, { root: P, over: gone, piece: piece() }); if (gone()) return; await drawOnce(g.scene, [...roots, P], { next, over: gone, most, step });
  } catch (e) { console.warn(e); }
}
async function waitReady() { const g = G, el = $q('.mg-wait'); g.hurry = true; while (!g.ready) { await sleep(40); if (G !== g || g.closed) return; } if (g.done !== 1) { const t = setInterval(() => { if (G !== g) { clearInterval(t); return; } el.classList.remove('hidden'); el.firstChild.style.width = Math.round((g.done || 0) * 100) + '%'; }, 200); try { await g.ready; } finally { clearInterval(t); el.classList.add('hidden'); } } else await g.ready; }
function place(home) { const g = G, P = g.places; g.lobby = home; g.spec = home ? g.game.lobby : g.game; g.room = home ? g.rooms.lobby : g.rooms.game; g.world = home ? P.lobby : P.game; P.lobby.root.visible = home; if (P.game) P.game.root.visible = !home; for (const l of g.lamps) l.intensity = 0; g.focus = null; g.cam.near = undefined; g.run.enter({ walk: g.world.walk, place: g.world }); }
function home() { const g = G; place(true); g.party = null; g.hostName = ''; g.mode = 'play'; g.p.root.visible = true; g.spec.start(g); g.ui.play(); g.ui.show(); }
async function back() { const g = G; g.mode = 'going'; g.veil.to = 1; await sleep(g.still ? 60 : 380); if (G !== g || g.closed) return; end(); g.game.idle(g); home(); await frames(3); if (G === g) { g.veil.to = 0; g.lockFree = false; } }
// group: who comes along from the lobby. wait: the one who leads is only just opening it. open: friends may come in from the start
async function playAs({ fresh = false, room = null, group = null, wait = false, open = false } = {}) {
  const g = G; if (g.mode === 'going') return; const was = g.mode; g.mode = 'going'; g.sfx.resume(); g.veil.to = 1; g.ui.close(); await sleep(g.still ? 60 : 380); if (G !== g || g.closed) return;
  try {
    if (was === 'play') { g.mode = 'play'; save(true); end(); g.mode = 'going'; } if (g.game) { g.room = g.rooms.game; g.party = group && group.length ? new Set(group) : null; } if (API().friends) { const l = await API().friends().catch(() => []); friends.list = new Set(l.map(f => f.uid)); }
    g.joinedAt = now(); g.early1 = new Map(); g.lost1 = null; if (room) { for (let i = 0; ; i++) try { await g.room.join(room, { name: g.me.name, look: g.look || 0 }); break; } catch (e) { if (!wait || i > 14 || G !== g) throw e; await sleep(900); } g.hostName = (g.room.roster[room] || {}).name || room; for (let i = 0; i < 40 && !g.early1.size && !g.lost1; i++) await sleep(100); }
    if ((g.party || open) && !room) await openRoom(false).catch(() => {}); await waitReady(); if (G !== g || g.closed) return; if (room && g.lost1) throw Object.assign(new Error(overText(g, g.lost1)), { said: true }); if (g.game) place(false);
    if (fresh) { g.unsent = null; const f = await ask('fresh').catch(() => null); if (g.save1) { g.save1.blob = null; g.save1.wiped = (f && f.wiped) || Date.now() + (g.skew || 0); } try { localStorage.removeItem(kept()); } catch (e) {} } if (G !== g || g.closed) return; if (!room && !fresh && !(performance.now() - g.readAt < 20000)) { await fresh1(g); if (G !== g || g.closed) return; } const data = room || fresh ? null : lastSave(); if (!room) { g.saw = Math.max(wrote1(g.save1 && g.save1.blob), (data && data.t) || 0); g.claim = performance.now() - g.readAt < 30000; }
    g.mode = 'play'; g.p.root.visible = !g.spec.own; g.cam.near = undefined; g.dirty = !room; g.savedAt = performance.now() - (room ? 0 : 116000); g.spec.start(g, data && data.w, room ? 'guest' : 'own'); if (room) for (const [k, d] of g.early1) g.spec.state(g, k, d); g.early1 = null; if (room) chat(`monthly/rooms/${room}/chat`); else if (g.room.on && g.spec.opened) g.spec.opened(g); if (g.game) g.ui.play(); else g.ui.title(false); g.ui.show(); ask('play', room ? { host: room } : {}).catch(() => {}); if (!room && g.lost1) goOn(g.lost1);
  } catch (e) { if (G !== g || g.closed) return; console.error(e); g.room.leave(); if (g.chat) { g.chat.destroy(); g.chat = null; } for (const uid of [...g.others.keys()]) remove(uid); g.veil.to = 0; if (g.game) home(); else { g.mode = 'title'; g.ui.title(true); } throw e; }
  await frames(3); if (G === g) { g.veil.to = 0; g.lockFree = false; }
}
function end() { const g = G; g.spec.leave && g.spec.leave(g); g.free.stop(true); for (const uid of [...g.others.keys()]) remove(uid); if (g.chat) { g.chat.destroy(); g.chat = null; } g.room.leave(); hold(null); endEmote(); setLock(false); g.p.root.visible = false; }
function toTitle(saves = true) { const g = G; if (g.mode !== 'play' || g.lobby) return; if (saves) save(); g.ui.close(); if (g.game) { back(); return; } end(); g.mode = 'title'; if (g.spec.idle) g.spec.idle(g); g.ui.title(true); }
const overText = (g, why) => (why === 'elsewhere' ? 'You opened this game somewhere else.' : why === 'lost' ? 'The connection was lost.' : why === 'out' ? 'You were taken out of this game.' : `${g.hostName || 'The host'} closed the game.`);
// everybody who was in your game is gone, and the game has to know it too (who rides, sleeps or drags something lets go of it)
function alone() { const g = G; for (const uid of [...g.others.keys()]) { remove(uid); if (g.spec.left) g.spec.left(g, uid); } if (g.chat) { g.chat.destroy(); g.chat = null; } }
// The host's room is gone, but the world is in this page: it's written down and you play on. After a lost connection the room opens again the way it was.
// If this account has taken it on another page that one goes on, and this one goes back to the title (nothing of it is saved over the other)
async function goOn(why) {
  const g = G, all = g.room.isAll; if (why === 'elsewhere') { g.room.leave(true); elsewhere(g); return; } save(); alone(); g.room.leave(true); g.ui.show();
  try { await openRoom(all, true); } catch (e) { if (G !== g || g.mode !== 'play' || g.lobby) return; if (e && e.taken) elsewhere(g); else g.ui.say('The connection was lost. You play alone now.', 'bad'); }
}
// again: see room.js. (What you hold and your size are only told when they change, so they come along)
async function openRoom(all, again) {
  const g = G, R = g.room; if (R.on || R.opening || g.early) return; const l = API().friends ? await API().friends().catch(() => []) : []; if (G !== g || g.room !== R || R.on || R.opening || g.mode === 'title') return; friends.list = new Set(l.map(f => f.uid)); g.joinedAt = now();
  try { await R.open({ name: g.me.name, look: g.look || 0, ...(g.held ? { hold: g.held } : {}), ...(g.own.size && g.own.size !== 1 ? { size: g.own.size } : {}) }, { name: g.me.name, all, ok: welcome(), again }); } catch (e) { if (e && e.left) return; throw e; } chat(g.room.chatPath()); if (g.mode === 'play' && g.spec.opened) g.spec.opened(g); }
const tellAll = t => { if (G.chat) G.chat.system(t, '#bdbdbd'); else G.ui.say(t); };

const UI = {
  api: API, ask, openRoom, closeRoom: () => { alone(); G.room.leave(); }, playAs, toTitle, setting, close: () => stop(), freecam: () => freecam(), ring: () => toggleRing(), opened: () => { closeRing(); drop(); }, closed: () => grab(), hasSave: () => !!lastSave(), sum: () => { const l = lastSave(); return l && G.spec.sumOf ? G.spec.sumOf(l.w) : ''; }, interact: () => interact(), more: () => second(), friendly,
  power(k, v) { const g = G; g.own[k] = v; if (k === 'size') g.room.update({ size: v }); }, slot: i => G.spec.pick && G.mode === 'play' && !G.free.on && G.spec.pick(G, i),
};

// ---------------- drawing ----------------
const shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
const SHARP = { lowest: [0, LOWEST], low: [1.25, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] }, onPhone = () => Math.min(...shownAs()) < 600;
const maxRatio = () => { const [each, all] = SHARP[G.settings.graphics] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return Math.min(window.devicePixelRatio || 1, Math.max(each * (window.uiZoom || 1), onPhone() ? Math.sqrt(all / (w * h)) : 0)); };
function renderer() {
  const g = G, q = g.settings.graphics, gl = g.gl = makeGl($q('.mg-canvas'), q, isTouch()), early = g.early, spec = g.spec;
  g.lower = onLost(gl, spec.id, () => g.settings.graphics, { closed: () => g.closed, again: v => { stop(); play(spec, { early, base: g.base }); if (v !== q) API().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { API().toast(t, 'error'); stop(); } });
  gl.setPixelRatio(maxRatio()); gl.shadowMap.enabled = shadows(gl, q); gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace; g.scene = new THREE.Scene(); g.camera = new THREE.PerspectiveCamera(70, 1, 0.12, 2400); g.scene.add(g.camera);
  g.hemi = new THREE.HemisphereLight('#dfe9f7', '#8d97a8', 1.3); g.sun = new THREE.DirectionalLight('#ffffff', 1.8); g.sun.castShadow = true; g.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024); const w = spec.shade || 56; Object.assign(g.sun.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 260 }); g.sun.shadow.bias = -0.0007; g.sun.shadow.normalBias = 0.06; g.scene.add(g.hemi, g.sun, g.sun.target); g.sunAt = new THREE.Vector3(0.45, 1, 0.55).normalize();
  g.lamps = []; for (let i = 0; i < (spec.lamps ?? 2); i++) { const l = new THREE.PointLight('#ffffff', 0, 60, 1.3); l.position.set(0, -80, 0); g.scene.add(l); g.lamps.push(l); }   // (always there: a light that comes or goes makes every material new, and the picture stands still)
  g.scene.fog = new THREE.Fog('#c9d8e8', 60, 900);
  g.fit = () => { const [w1, h] = shownAs(); if (w1 === g.w && h === g.h && g.zoomed === window.uiZoom) return false; g.w = w1; g.h = h; g.zoomed = window.uiZoom; g.root.style.setProperty('--big', g.touch ? 1 : clamp(innerHeight / (window.uiZoom || 1) / 860, 1, 1.5).toFixed(3)); g.sharp = maxRatio(); gl.setPixelRatio(g.sharp); gl.setSize(w1, h, false); g.camera.aspect = w1 / h; g.camera.updateProjectionMatrix(); g.sideways = isTouch() && h > w1; $q('.mg-turn').classList.toggle('hidden', !g.sideways); return true; };
  g.fit(); on(window, 'resize', g.fit); if (screen.orientation) on(screen.orientation, 'change', g.fit); g.sizes = new ResizeObserver(() => { if (G === g && g.fit() && g.mode !== 'load') gl.render(g.scene, g.camera); }); g.sizes.observe(g.root); on($q('.mg-turn'), 'click', e => { if (e.target.closest('.mg-out')) stop(); else { g.asked1 = false; full(); } });
}
function adapt(raw) {
  const g = G, a = g.adapt || (g.adapt = { t: 0, n: 0, low: 0, rest: 0 }); if (g.mode === 'load' || document.hidden || raw > 0.5) { a.t = a.n = 0; return; } a.t += raw; a.n++; if (a.t < 2) return; const fps = a.n / a.t, pr = g.gl.getPixelRatio(), n = performance.now(); a.t = a.n = 0; g.fps = fps;
  const set = v => { g.gl.setPixelRatio(v); g.gl.setSize(g.w, g.h, false); }; if (fps < 45) { if (++a.low >= 2 && pr > g.sharp * 0.66) { a.low = 0; a.rest = n + 90000; set(Math.max(g.sharp * 0.65, pr * 0.82)); } } else { a.low = 0; if (fps > 57 && pr < g.sharp - 0.01 && n > a.rest) { a.rest = n + 60000; set(Math.min(g.sharp, pr * 1.12)); } }
}

// ---------------- you ----------------
const HOOKS = {
  jump() { const g = G; g.run.vel.y *= g.own.jump; g.sfx.play('jump', { volume: 0.6 }); endEmote(); if (g.spec.jump) g.spec.jump(g); }, land(speed) { const g = G; g.p.squash = Math.min(0.3, speed / 190); g.sfx.play('land', { at: g.run.pos, volume: clamp(speed / 60, 0.25, 1) }); if (g.spec.land) g.spec.land(g, speed); }, wall() {}, step() { const g = G; if (g.spec.step) g.spec.step(g); else g.sfx.play('step', { at: g.run.pos, volume: 0.35, pitch: 0.9 + Math.random() * 0.2 }); },
};
function myLook() { const P = (API().me() || {}).profile || {}, own = new Set(Array.isArray(P.ownedAvatar) ? P.ownedAvatar : []), l = cleanLook(P.avatar); l.wear = l.wear.filter(id => own.has(id)); l.emotes = l.emotes.filter(id => own.has(id) || isFreeEmote(id)); for (const m in l.moves) if (!own.has(l.moves[m])) delete l.moves[m]; return l; }
function dressMe() { const g = G, look = g.myLook = myLook(); g.look = lookHash(look); dress(g.p, look, API().avatarItems, () => G === g).then(items => { if (G === g) { g.items = items; if (g.spec.dressed) g.spec.dressed(g); } }).catch(() => {}); }
function hold(id) { const g = G; if (id === g.held) return; g.held = id; if (g.hand) g.hand.set(id); if (id) endEmote(); clearTimeout(g.tellT); g.tellT = setTimeout(() => { if (G === g && !g.closed) g.room.update({ hold: g.held }); }, 250); if (g.ui) g.ui.show(); }
export const swing = () => { const g = G; g.hand.play(); g.used = g.used % 999 + 1; };
// running: Shift held, on a phone the button (spec.sprint says how much faster, 0: not now)
function sprint(dt, goes) { const g = G, S = g.spec.sprint; if (!S) return 1; if (!goes && g.touch && g.running && (g.restT = (g.restT || 0) + dt) > 2.5) g.running = false; if (goes) g.restT = 0; const v = goes && !g.ride && !g.rooted && (g.touch ? g.running : g.keys.shift) ? S(g) : 0; g.sprinting = v > 1; const b = g.root.querySelector('.mg-b-run'); if (b && b.classList.contains('on') !== !!g.running) b.classList.toggle('on', !!g.running); g.fast = (g.fast || 0) + ((g.sprinting ? 1 : 0) - (g.fast || 0)) * (1 - Math.exp(-dt * 7)); return 1 + (g.sprinting ? v - 1 : 0); }
const IN = { x: 0, y: 0, z: 0, jump: false, press: false, face: null, lock: false };
function you(dt, t) {
  const g = G, p = g.run, { keys: k, joy } = g.free.on ? REST : g; if (g.free.on) g.press = false; let dx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + joy.x, dz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + joy.y; if (g.chat && g.chat.typing || g.rooted) dx = dz = 0; const m = Math.hypot(dx, dz), y = g.cam.yaw, s = (m > 1 ? 1 / m : 1) * 0.86 * g.pace * g.own.speed * sprint(dt, m > 0.05 && !g.free.on);
  IN.dx = dx; IN.dz = dz; IN.x = (dx * Math.cos(y) + dz * Math.sin(y)) * s; IN.z = (-dx * Math.sin(y) + dz * Math.cos(y)) * s; IN.jump = !!k[' '] && !g.rooted; IN.press = g.press && !g.rooted; IN.lock = !!g.lock; IN.face = g.lock || (g.turning && m > 0.05) ? y + Math.PI : g.face1 ?? null; g.press = false; IN.y = 0; if (m > 0.05) endEmote(); if (g.emote1 && now() > g.emoteEnds) endEmote();
  if (g.ride) { g.ride.drive(dt, IN); } else {
    const fly = g.own.fly && !g.rooted; if (fly !== !!p.free) { p.float(fly, { x: 0, z: 0, r: 1200, low: -60, high: 400 }); if (!fly) p.airT = 1; } if (fly) { IN.y = (IN.jump ? 1 : 0) + dz * Math.sin(g.cam.pitch) * s; const c = 1 - Math.abs(dz) * (1 - Math.cos(g.cam.pitch)); IN.x *= c; IN.z *= c; }
    if (g.spec.move) g.spec.move(g, IN, dt); if (!g.still1) p.move(dt, IN);
    // Out of the world (that should never happen): back to where you last stood.
    const w = g.firm; if (!w || w.world !== g.world || Math.abs(p.pos.x - w.lx) + Math.abs(p.pos.y - w.ly) + Math.abs(p.pos.z - w.lz) > 40) g.firm = { world: g.world, x: p.pos.x, y: p.pos.y, z: p.pos.z }; else if (p.ground && !p.free) { w.x = p.pos.x; w.y = p.pos.y; w.z = p.pos.z; } else if (!p.free && p.pos.y < w.y - 240) { p.put(w.x, w.y + 0.2, w.z, p.yaw); }
    g.firm.lx = p.pos.x; g.firm.ly = p.pos.y; g.firm.lz = p.pos.z;
  }
  const run = Math.hypot(p.vel.x, p.vel.z), act = g.pose ?? p.act, size = g.own.size * g.size, sc = g.p.root.scale; sc.setScalar(sc.x + (size - sc.x) * (1 - Math.exp(-dt * 8))); g.act = act;
  g.p.animate(dt, t, { speed: !g.ride && p.moving ? run : 0, act: g.ride ? 0 : act, emote: g.ride ? null : g.emote1 || null, lean: p.moving && !g.ride ? run / 24 * 0.07 : 0, tilt: clamp(-p.turn * 0.012, -0.12, 0.12) * (p.moving ? 1 : 0), ground: p.ground ? 0 : 1 }); if (g.ride) g.ride.sit(g.p, dt); g.hand.tick(dt, !!g.emote1 || !!g.ride); g.p.place(p.pos, p.yaw, p.lag, g.camera.position);
  if (g.room.on && !g.room.alone) { const f = v => Math.round(v * 20) / 20, q = p.pos; g.room.pos([f(q.x), f(q.y), f(q.z), Math.round(p.yaw * 100) / 100, g.ride ? 0 : act, Math.round(g.hp ?? 100), g.used, ...(g.spec.tell ? g.spec.tell(g) : [])].join(',')); }
}

// ---------------- the camera ----------------
const D = new THREE.Vector3(), AT = new THREE.Vector3(), W = new THREE.Vector3();
function camera(dt) {
  const g = G, c = g.cam, cam = g.camera, p = g.run, walk = g.world.walk, small = g.p.root.scale.x, far = c.zoom * (g.ride ? g.ride.far || 1.3 : 1); c.dist += (far - c.dist) * (1 - Math.exp(-dt * (g.ride ? 5 : 16))); if (g.spec.camera && g.spec.camera(g, dt)) { shake(dt); return; }
  D.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); AT.set(p.pos.x, p.pos.y + c.up * small + p.camLag, p.pos.z);
  W.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); const to = (g.lock || g.spec.side) && c.dist > 4 && !g.ride ? clamp((walk.ray(AT, W, 4) - 0.6) * 0.5, 0, 1.75) : 0; c.side += (to - c.side) * (1 - Math.exp(-dt * 14)); if (c.side > 0.001) AT.addScaledVector(W, c.side);
  const reach = Math.min(c.dist, Math.max(0, walk.ray(AT, D, c.dist + 0.8) - 0.8)); c.near = c.near === undefined || reach < c.near ? reach : c.near + (reach - c.near) * (1 - Math.exp(-dt * 6)); cam.position.copy(AT).addScaledVector(D, Math.max(1, Math.min(c.near, c.dist) - 0.4)); if (g.world.land) cam.position.y = Math.max(cam.position.y, g.ground(cam.position.x, cam.position.z) + 0.6); cam.lookAt(AT); clearView(cam, walk.ray, cam.position.distanceTo(AT)); const body = cam.position.distanceTo(AT) > 2.7 * small; if (g.p.root.visible !== body) g.p.root.visible = body; shake(dt);
}
function shake(dt) { const g = G, c = g.cam, cam = g.camera; if (!(c.kp || c.kr)) return; for (let l = Math.min(dt, 0.1); l > 0; l -= 0.008) { const h = Math.min(l, 0.008); c.vp += (-c.kp * 420 - c.vp * 26) * h; c.vr += (-c.kr * 420 - c.vr * 26) * h; c.kp += c.vp * h; c.kr += c.vr * h; } if (Math.abs(c.kp) + Math.abs(c.kr) + Math.abs(c.vp) + Math.abs(c.vr) < 0.002) c.kp = c.kr = c.vp = c.vr = 0; cam.rotateX(c.kp); cam.rotateZ(c.kr); }
function kick(k) { const g = G, c = g.cam; if (g.still || !g.settings.shake || !shakeWanted()) return; c.vp -= 0.7 * k; c.vr += (Math.random() - 0.5) * 1.4 * k; c.kp ||= 1e-5; }
// where the mouse (or with Shift Lock and on a phone the middle of the picture) points: { from, way }. While the right button turns the
// camera the mouse is held too, but stays where it was. (Its place is in page pixels: ui-scale.js has already divided it by uiZoom.)
const middle = () => { const g = G; return g.lock || g.touch || !g.mouse || !!document.pointerLockElement && !(g.turning && !g.spec.aim && !g.free.on); };
const PR = { from: new THREE.Vector3(), way: new THREE.Vector3() };
function pointer() { const g = G, c = g.camera, m = g.mouse, mid = middle(); PR.from.copy(c.position); PR.way.set(mid ? 0 : m.x / g.w * 2 - 1, mid ? 0 : 1 - m.y / g.h * 2, 0.5).unproject(c).sub(c.position).normalize(); return PR; }

// ---------------- the loop ----------------
// one step of the world, without what is only to be seen
function step1(dt, t) { const g = G, S = g.spec; try { S.tick(g, dt, t); } catch (e) { if ((g.slips = (g.slips || 0) + 1) < 6) console.error(e); } if (!S.own && !g.sideways) you(dt, t); if (S.after) S.after(g, dt, t); everyone(dt, t); }
// The host looks at another tab: a page that isn't seen draws nothing, and the world hangs on the loop below, so it would stand still for everybody in it. With
// spec.goesOn it takes its steps from a clock in a Worker then (a hidden page's own clock slows down to one a minute). A phone stops the whole page, nothing helps there
function unseen() {
  const g = G; if (g.unseen) { g.unseen(); g.unseen = null; } if (!document.hidden || !(g.game || g.spec).goesOn) return; let last = performance.now(), W = null, url = '', id = 0;
  const go = () => {
    const n = performance.now(); let s = Math.min((n - last) / 1000, 2); last = n; if (G !== g || g.mode !== 'play' || g.lobby || !g.room.on || !g.host || g.room.alone) return;
    for (; s > 0.001; s -= 0.1) { const dt = Math.min(s, 0.1); g.t += dt; step1(dt, g.t); if (G !== g || g.mode !== 'play') return; } if (g.dirty && n - g.savedAt > 120000) save();
  };
  try { url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'], { type: 'text/javascript' })); W = new Worker(url); W.onmessage = go; } catch (e) { id = setInterval(go, 200); }
  g.unseen = () => { if (W) W.terminate(); if (url) URL.revokeObjectURL(url); clearInterval(id); };
}
function loop(at) {
  const g = G; if (!g) return; g.raf = requestAnimationFrame(loop); const raw = Math.max(0, at - g.at) / 1000, dt = Math.min(raw, 0.1), S = g.spec; g.at = at; g.t += dt; const t = g.t; adapt(raw); tickAir(t, g.still);
  if (g.mode === 'play') {
    if (g.free.on) { g.turn.tick(dt, g.free, FLOOR, ROOF); g.free.move(dt, g.keys, g.joy, !!(g.chat && g.chat.typing) || over()); } else g.turn.tick(dt, g.cam, S.low ?? -1.1, S.high ?? 1.35);
    if (g.room.on && g.room.isHost && !g.room.isAll && API().friends && at - friends.at > 30000) { friends.at = at; API().friends().then(l => { if (G !== g) return; friends.list = new Set(l.map(f => f.uid)); g.room.allow(welcome()); }).catch(() => {}); }
    step1(dt, t); mouseTick(dt); if (g.pressing && !g.free.on && !g.ui.isOpen && S.use) S.use(g, false); camera(dt); g.free.view(dt, g.camera, g.run.pos); prompt(dt);
    if (g.dirty && performance.now() - g.savedAt > 120000) save();
  } else if (g.mode !== 'load') S.title(g, dt, t);
  if (G !== g) return; const q = g.free.on ? g.free.focus(g.run.pos) : g.focus || g.run.pos; g.sun.target.position.set(q.x, q.y || 0, q.z); g.sun.position.copy(g.sun.target.position).addScaledVector(g.sunAt, 130); if (S.draw) S.draw(g, dt, t); g.puffs.update(dt, g.camera, g.h * g.gl.getPixelRatio()); g.sfx.listen(g.mode === 'play' ? g.run.pos : g.camera.position, g.cam.yaw); bubbles(); g.ui.tick(dt, t);
  { const v = g.veil; v.is += clamp(v.to - v.is, -dt * 2.2, dt * 4); const key = v.is.toFixed(2); if (key !== v.shown) { v.shown = key; const el = $q('.mg-veil'); el.style.opacity = key; el.style.visibility = v.is < 0.01 ? 'hidden' : ''; } } g.gl.render(g.scene, g.camera);
}

// ---------------- what you can use ----------------
// near(g) gives { label, run, hold (seconds, or none), key } or null
// more(g): a second thing for the key F, { label, run }
const second = () => { const g = G, m = g.more; if (m && !g.ui.isOpen && !g.free.on && now() - (g.used2 || 0) > 140) { g.used2 = now(); m.run(); } };
function prompt(dt) {
  const g = G; if (g.free.on) { g.use = g.more = null; g.ui.more(null); g.ui.prompt(g.touch ? 'Leave' : 'Leave Freecam', 'P'); return; } const u = g.ui.isOpen || g.rooted && !g.ride && !(g.world && g.world.me && g.world.me.sleep) ? null : g.spec.near(g), same = u && g.use && u.id === g.use.id && u.label === g.use.label; if (!same) g.holding = 0; g.use = u;
  if (u && u.hold && (g.keys.e || g.pressE)) { if (!g.wasE) { g.holding = (g.holding || 0) + dt; if (g.spec.holding) g.spec.holding(g, u, dt); if (g.holding >= u.hold) { g.holding = 0; g.wasE = true; g.used1 = now(); u.run(); } } } else { g.holding = 0; g.wasE = false; } g.ui.prompt(u && (u.own && !g.touch ? '' : u.label), 'E', u && u.hold ? g.holding / u.hold : 0, u && u.sub); g.more = g.ui.isOpen || g.rooted && !g.ride || !g.spec.more ? null : g.spec.more(g); g.ui.more(g.more);
}
function interact() { const g = G; if (g.free.on) { freecam(false); return; } if (g.ui.isOpen) return; const u = g.use; if (u && !u.hold && now() - (g.used1 || 0) > 220) { g.used1 = now(); g.wasE = true; u.run(); } }

// ---------------- freecam ----------------
function freecam(want = !G.free.on) { const g = G; if (g.mode !== 'play' || want === g.free.on) return; if (!want) { g.free.stop(); return; } if (g.sideways) return; g.ui.close(); g.press = false; g.free.start(g.camera, g.run.pos); }
function freeChanged(v) { const g = G; if (!g) return; if (g.chat && g.chat.typing) document.activeElement.blur(); g.turn.stop(); g.lockFree = false; g.root.classList.toggle('mg-free', v); const b = $q('.mg-menu [data-do=freecam]'); if (b) b.setAttribute('aria-pressed', String(v)); g.sfx.play('click'); if (wants()) grab(); else drop(); }

// ---------------- keys, mouse and touch ----------------
function input() {
  const g = G, k = g.keys, cvs = $q('.mg-canvas'); if (document.activeElement && document.activeElement.blur && !g.root.contains(document.activeElement)) document.activeElement.blur();
  const typing = e => e.target instanceof Element && g.root.contains(e.target) && !!e.target.closest('textarea, select, input:not([type=range]):not([type=checkbox]):not([type=button])');
  const NAME = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: ' ' }, name = e => (e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : /^Digit\d$/.test(e.code) && e.key !== '/' ? e.code[5] : NAME[e.code] || e.shiftKey && { Slash: e.key === '?' && '/', Period: '.' }[e.code] || (e.key || '').toLowerCase()), MOVE = new Set(['w', 'a', 's', 'd', ' ', 'e', 'shift', ...(g.spec.held || [])]);
  on(window, 'keydown', e => {
    if (over() || document.querySelector('#card-pay-modal:not(.hidden), #confirm-modal:not(.hidden)') || typing(e) || typingOver(e, g.root) || e.ctrlKey && !g.spec.sprint || e.metaKey || e.altKey || e.target.type === 'range' && /^Arrow/.test(e.code)) return; const key = name(e), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (key === 'control') { if (!g.spec.sprint) return; k.control = true; g.ctrlAt = now(); if (!e.repeat && g.mode === 'play' && !g.ui.isOpen && !ringOpen() && !g.free.on) lockKey(); return; } if (e.ctrlKey && !'wasdef '.includes(key) && key !== 'shift') return;   // (with Ctrl down walking goes on, and the browser keeps its own shortcuts)
    if (key === 'escape') { if (g.ui && g.ui.isOpen) { g.ui.close(); eat(); } else if (ringOpen()) closeRing(); else if (g.spec.esc && g.mode === 'play' && g.spec.esc(g)) eat(); else if (g.mode === 'play' && !e.repeat) { if (g.free.on) freecam(false); else g.ui.open('menu'); eat(); } e.stopImmediatePropagation(); return; } if (g.mode !== 'play') { if (key === 'tab' || key === 'enter' || key === ' ') return; e.stopImmediatePropagation(); return; } wake();
    if (key === '.' || (ringOpen() && g.ring.key(e))) { if (key === '.' && !e.repeat) toggleRing(); eat(); return; } if (key === '/') { eat(); if (g.chat) g.chat.focus(); else g.ui.say('Chat is there when somebody plays with you.'); return; } if (/^[0-9]$/.test(key)) { if (!e.repeat && !(g.spec.digit && g.spec.digit(g, (+key + 9) % 10))) g.ui.slot((+key + 9) % 10); eat(); return; } if (e.code === 'Backquote' && !e.shiftKey && g.spec.slots && !g.lobby) { if (!e.repeat && !g.free.on) g.ui.toggle('pack'); eat(); return; } if (key === 'p') { if (!e.repeat) freecam(); eat(); return; }
    if (key === 'f' && (g.more || g.spec.keepF && k.f)) { if (g.spec.keepF) k.f = true; if (!e.repeat || !g.spec.keepF) second(); eat(); return; } const page = g.spec.keys && g.spec.keys[key]; if (page) { if (!e.repeat) { if (typeof page === 'function') page(g); else g.ui.toggle(page); } eat(); return; } if (!MOVE.has(key) && !(key === 'q' && g.free.on)) return; if (g.ui.isOpen && key === ' ' && g.root.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (!e.repeat && !g.free.on) { if (key === ' ') g.press = true; if (key === 'e') { g.wasE = false; interact(); } if (key === 'shift' && !g.spec.sprint) lockKey(); if (g.spec.down) g.spec.down(g, key); } else if (g.free.on && key === 'e' && !e.repeat) interact(); k[key] = true; if (key !== 'shift') grab(); eat();
  }, true);
  on(window, 'keyup', e => { k[name(e)] = false; }, true); if (g.spec.sprint) { on(window, 'beforeunload', e => { if (G === g && g.mode === 'play' && k.control && now() - g.ctrlAt < 20) { e.preventDefault(); e.returnValue = ''; } }); }   // (Ctrl and W together would close the tab: the browser asks first)
  on(window, 'blur', () => { for (const x in k) k[x] = false; g.turning = g.pressing = false; });
  on(cvs, 'mousedown', e => { if (g.mode !== 'play') return; wake(); g.lockFree = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (e.button === 2) g.turning = true; else if (e.button === 0 && !g.touch && !ringOpen() && !g.free.on) { if (g.ui.isOpen) g.ui.close(); else { g.pressing = true; if (g.spec.use) g.spec.use(g, true); } } grab(); }); on(window, 'mouseup', e => { if (e.button === 2) g.turning = false; else if (g.pressing) { g.pressing = false; if (g.spec.unuse) g.spec.unuse(g); } if (!wants()) drop(); });
  on(window, 'mousemove', e => { g.mouse = { x: e.clientX, y: e.clientY, sx: e.clientX }; const held = document.pointerLockElement === cvs; if (g.mode !== 'play' || ringOpen() || over() || !(g.turning || !g.ui.isOpen && (g.lock || held)) || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; g.turn.mouse(e, TURN * g.settings.camera); });
  on(document, 'pointerlockchange', () => { if (document.pointerLockElement === cvs) { g.locked = true; if (!wants()) drop(); return; } if (!g.locked) return; g.locked = false; if (performance.now() - (g.dropped || 0) < 600 || !document.hasFocus() || over()) return; if (g.lock && !g.free.on) setLock(false); else g.lockFree = true; if (g.mode === 'play' && !g.ui.isOpen && !ringOpen() && !g.free.on && !(g.spec.esc && g.spec.esc(g))) g.ui.open('menu'); });   // (with the mouse held the browser keeps Esc to itself, so losing it is what we see)
  on(cvs, 'contextmenu', e => e.preventDefault()); on(cvs, 'wheel', e => { if (g.free.on) g.free.wheel(Math.sign(e.deltaY)); else g.cam.zoom = clamp(g.cam.zoom + Math.sign(e.deltaY) * 2.5, g.spec.near1 || 7, g.spec.far1 || 40); e.preventDefault(); }, { passive: false }); if (g.touch) touch(cvs);
}
function touch(cvs) {
  const g = G; g.root.classList.add('mg-touch'); const st = $q('.mg-stick'), knob = $q('i', st); let sid = null, tid = null, last = null, pinch = null;
  const push = t => { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } g.joy = m < 0.12 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const free = e => [...e.touches].filter(t => t.target === cvs), apart = l => Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY), turns = t => { tid = t.identifier; last = { x: t.clientX, y: t.clientY }; };
  on(st, 'touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; push(t); wake(); e.preventDefault(); }, { passive: false });
  on(window, 'touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) push(t); else if (t.identifier === tid && last) { if (!pinch) g.turn.add((t.clientX - last.x) * 0.0062 * g.settings.camera, (t.clientY - last.y) * 0.0053 * g.settings.camera); last = { x: t.clientX, y: t.clientY }; } const l = pinch && !g.free.on && free(e); if (l && l.length > 1) g.cam.zoom = clamp(pinch.zoom * pinch.d / Math.max(20, apart(l)), g.spec.near1 || 7, g.spec.far1 || 40); }, { passive: true });
  on(cvs, 'touchstart', e => { wake(); full(); const l = free(e); if (l.length > 1) pinch = { d: apart(l), zoom: g.cam.zoom }; else turns(e.changedTouches[0]); }, { passive: true });
  const end1 = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; g.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === tid) { tid = null; last = null; } } const l = free(e); if (l.length < 2) pinch = null; if (l.length === 1 && tid === null) turns(l[0]); }; on(window, 'touchend', end1); on(window, 'touchcancel', end1); on(window, 'touchend', wake);
  let tap = null; on(cvs, 'touchstart', e => { const t = e.changedTouches[0]; tap = free(e).length === 1 ? { id: t.identifier, x: t.clientX, y: t.clientY, at: performance.now() } : null; }, { passive: true }); on(cvs, 'touchend', e => { const t = e.changedTouches[0], q = tap; tap = null; if (q && t.identifier === q.id && performance.now() - q.at < 220 && Math.hypot(t.clientX - q.x, t.clientY - q.y) < 9 && g.mode === 'play' && !ringOpen()) { if (g.ui.isOpen) g.ui.close(); else { g.mouse = { x: t.clientX, y: t.clientY }; if (g.spec.use) g.spec.use(g, true); if (g.spec.unuse) g.spec.unuse(g); } } });
  const key = (s, down, up) => { const b = $q(s); on(b, 'touchstart', e => { e.preventDefault(); wake(); b.classList.add('down'); if (g.mode === 'play') down(); }, { passive: false }); const off = () => { b.classList.remove('down'); if (up) up(); }; on(b, 'touchend', off); on(b, 'touchcancel', off); };
  key('.mg-b-use', () => { g.wasE = false; g.pressE = true; interact(); }, () => { g.pressE = false; }); key('.mg-b-item', () => { g.pressing = true; if (g.spec.use) g.spec.use(g, true); }, () => { g.pressing = false; if (g.spec.unuse) g.spec.unuse(g); }); key('.mg-b-more', () => { if (g.spec.keepF) g.keys.f = true; second(); }, () => { if (g.spec.keepF) g.keys.f = false; }); if (g.spec.sprint) { $q('.mg-b-run').classList.remove('hidden'); key('.mg-b-run', () => { g.running = !g.running; }); } key('.mg-b-jump', () => { g.press = !g.free.on; g.keys[' '] = true; }, () => { g.keys[' '] = false; }); key('.mg-b-down', () => { g.keys.q = true; }, () => { g.keys.q = false; });
}
function full() { const g = G, el = document.documentElement; if (g.asked1 || !el.requestFullscreen || document.fullscreenElement) return; g.asked1 = true; el.requestFullscreen({ navigationUI: 'hide' }).then(() => { g.wentFull = true; return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {}); }
const lockKey = () => { const g = G; if (!g.touch && g.settings.shiftLock && !g.spec.own && !g.ride) setLock(!g.lock); };
const wake = () => G.sfx.resume(), over = () => document.body.classList.contains('ov-open');
const wants = () => !!(G && G.mode === 'play' && !G.touch && !G.ui.isOpen && !ringOpen() && !G.lockFree && (G.lock || G.turning || G.free.on || G.spec.aim) && !over());
function grab() { const c = $q('.mg-canvas'); if (!wants() || !c.requestPointerLock || document.pointerLockElement === c) return; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function drop() { if (document.pointerLockElement) { G.dropped = performance.now(); document.exitPointerLock(); } }
function setLock(v) { const g = G; g.lock = v; g.lockFree = false; $q('.mg-lock').classList.toggle('hidden', !v); if (v) grab(); else if (!wants()) drop(); }
function mouseTick(dt) { const g = G, n = performance.now(); if (!wants() || document.pointerLockElement === $q('.mg-canvas')) return; if (n > (g.lockTry || 0) && document.hasFocus()) { g.lockTry = n + 1200; grab(); } if (g.lock && g.mouse) g.cam.yaw += (g.mouse.sx <= 3 ? 1 : g.mouse.x >= g.w - 4 ? -1 : 0) * dt * 2.8; }

// ---------------- everyone else ----------------
function add(uid, d) { const g = G; if (g.others.has(uid)) return update(uid, d); const o = { uid, data: d, p: createPerson(g.scene, { name: d.name || uid, glove: null, still: g.still, low: g.low }), track: createTrack(), speed: 0, more: [], hp: 100, pos: new THREE.Vector3(0, -99, 0) }; o.hand = createHand(g.closet, o.p, { still: g.still }); g.others.set(uid, o); update(uid, d); }
function update(uid, d) { const o = G.others.get(uid); if (!o || !d) return; o.data = d; dressOther(o); o.hand.set(d.hold || null); if (G.spec.changed) G.spec.changed(G, o); if (G.ui) G.ui.show(); }
function remove(uid) { const o = G.others.get(uid); if (!o) return; if (o.gone) o.gone(); o.hand.dispose(); o.p.dispose(); G.others.delete(uid); const b = G.bubbles.get(uid); if (b) { b.el.remove(); G.bubbles.delete(uid); } }
function heard(uid, text) { const o = G.others.get(uid), v = text.split(','); if (!o || v.length < 8) return; const n = v.slice(0, 8).map(Number); if (!n.every(Number.isFinite) || Math.max(Math.abs(n[1]), Math.abs(n[2]), Math.abs(n[3])) > 60000) return; o.track.add({ t: n[0], x: n[1], y: n[2], z: n[3], r: n[4], a: n[5], hp: n[6] }, now()); if (o.uses !== undefined && n[7] !== o.uses) { o.hand.play(); if (G.spec.used) G.spec.used(G, o); } o.uses = n[7]; o.hp = n[6]; o.more = v.slice(8); }
const NOTHING = lookHash(null);
function dressOther(o) {
  const g = G, hash = o.data.look, n = now(), L = g.looks.get(o.uid); if (!Number.isInteger(hash) || hash === (o.look ?? NOTHING)) return; const put = (x, l) => { x.look = hash; dress(x.p, l, API().avatarItems, () => G === g && x.look === hash && g.others.get(x.uid) === x).catch(() => {}); };
  if (hash === NOTHING) { put(o, cleanLook(null)); return; } if (L && L.hash === hash) { if (L.look) put(o, L.look); return; } if (!API().avatarOf || (L && n < L.next)) return; const times = L && n < L.next + 600000 ? L.times + 1 : 0, read = { hash, times, next: n + Math.min(600000, 5000 * 2 ** times), look: null }; g.looks.set(o.uid, read);
  (async () => { const l = cleanLook(await API().avatarOf(o.uid, hash)); if (G !== g || g.looks.get(o.uid) !== read) return; read.look = l; const x = g.others.get(o.uid); if (x) put(x, l); })().catch(() => {});
}
function everyone(dt, t) {
  const g = G; if (!g.others.size) return; const walk = g.world.walk, floor = (x, y, z) => walk.floor(x, y, z), ms = now();
  for (const o of g.others.values()) {
    const p = o.p, s = o.track.last && o.track.update(dt, ms, floor); if (!s) { p.root.visible = false; continue; } const sp = Math.min(60, Math.hypot(s.vx, s.vz)), em = typeof o.data.emote === 'string' ? o.data.emote : null; o.speed += (sp - o.speed) * (1 - Math.exp(-dt * 12)); o.pos.set(s.x, s.y, s.z); o.yaw = s.r; o.act = s.a; p.root.visible = true; p.tag.visible = g.settings.names;
    p.tag.draw(o.data.name || o.uid, null, Math.max(0, Math.min(100, s.hp))); const rides = g.spec.rides && g.spec.rides(g, o, dt, s); p.animate(dt, t, { speed: s.a === 1 && !rides ? Math.max(o.speed, 9) : 0, act: rides ? 0 : s.a, emote: em, lean: s.a === 1 ? 0.07 : 0, tilt: 0, ground: 0 }); if (rides) rides.sit(p, dt); o.hand.tick(dt, !!em || !!rides); { const k = clamp(+o.data.size || 1, 0.3, 4), q = p.root.scale; q.setScalar(q.x + (k - q.x) * (1 - Math.exp(-dt * 8))); } p.place(rides ? rides.at || s : s, rides ? rides.yaw ?? s.r : s.r, 0, g.camera.position);
  }
}

// ---------------- chat, bubbles and emotes ----------------
function chat(path) {
  const g = G, api = API(); if (g.chat) g.chat.destroy(); g.chat = createChat({ host: g.root, rtdb: api.rtdb, uid: g.me.uid, name: g.me.name, path, onMessage: (uid, name, text) => bubble(uid, text), touch: g.touch, onCommand: (cmd, args) => { if (cmd === 'e' || cmd === 'emote') { const plain = s => s.toLowerCase().replace(/\s+/g, ''), l = ringList().filter(Boolean), x = l.find(q => plain(q.name) === plain(args.join(''))); if (x) emote(x.id); else g.chat.system('Emotes: ' + l.map(q => '/e ' + q.name.toLowerCase()).join(', '), '#bdbdbd'); return true; } if (cmd === 'dance' || cmd === 'wave') { emote(cmd); return true; } if (cmd === 'freecam' || cmd === 'unfreecam') { freecam(cmd === 'freecam' && !g.free.on); return true; } return false; },
    welcome: `${g.touch ? 'Type' : 'Press / to chat, and type'} /help for commands.`, help: `/e and a name, like /e dance: emotes.${g.touch ? '' : ' The Period key shows them all.'} /freecam: fly around with the camera, and again to go back. /clear: clear the chat.` });
}
function bubble(key, text, who, ms = 4600) { const g = G; let b = g.bubbles.get(key); if (!b) { const el = document.createElement('div'); el.className = 'oc-bubble'; $q('.mg-bubbles').appendChild(el); b = { el }; g.bubbles.set(key, b); } b.el.textContent = text; b.who = who; b.until = now() + (who ? ms : 7000); }
function bubbles() {
  const g = G; for (const [key, b] of g.bubbles) {
    const o = b.who ? null : key === g.me.uid ? g : g.others.get(key), r = b.who ? b.who.root : o && o.p.root; if (b.until < now() || !r || !r.parent) { b.el.remove(); g.bubbles.delete(key); continue; } if (!r.visible) { b.el.style.display = 'none'; continue; }
    W.copy(r.position); W.y += b.who ? b.who.top + 0.6 : o === g ? 5.8 : o.p.tag.position.y + 1.6; const d = W.distanceTo(g.camera.position); W.project(g.camera); if (W.z > 1 || d > 110) { b.el.style.display = 'none'; continue; } b.el.style.display = ''; b.el.style.transform = `translate(${((W.x * 0.5 + 0.5) * g.w).toFixed(1)}px, ${((-W.y * 0.5 + 0.5) * g.h).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
const ringOpen = () => !!(G && G.ring && G.ring.isOpen), ringList = () => { const e = API().emotes ? API().emotes() : { all: FREE_EMOTES, ring: FREE_EMOTES.map(x => x.id) }; return e.ring.map(id => e.all.find(x => x.id === id) || null); };
function toggleRing() { const g = G; if (ringOpen()) { closeRing(); return; } if (g.rooted || g.ride || g.spec.own) return; g.ui.close(); g.ring.open(ringList()); drop(); }
function closeRing() { if (ringOpen()) { G.ring.close(); grab(); } }
function emote(id) { const g = G, it = g.items && g.items.get(id); if (g.mode !== 'play' || g.rooted || g.ride || (!isFreeEmote(id) && !(it && it.move))) return; const loops = it ? it.move.loop : id === 'dance'; g.emote1 = id; if (g.held) hold(null); g.emoteEnds = now() + (loops ? 20 : it ? it.move.len : 6) * 1000; g.room.update({ emote: id }); }
function endEmote() { const g = G; if (!g.emote1) return; g.emote1 = null; g.room.update({ emote: null }); }
