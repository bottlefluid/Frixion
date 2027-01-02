// ============================================================
// OVERCONTROL RNG — a 3D aura-rolling game inside Frixion, modelled on Sol's RNG on Roblox.
// One shared lobby for everyone (net.js) with a Roblox-style chat (chat.js), a big island to run, climb and swim around
// (world.js, and walk.js for how you move on it), blocky players and aura effects (avatar.js), aura moves (moves.js), music composed for every aura
// (music.js), and all the auras, potions, items, biomes and quests (data.js). Progress is saved to Firestore at
// rngSaves/{username}. The Frixion Owner has an Owner tab with every aura and endless potions, and still rolls like
// everyone else. The Owner and Co-Owners get an admin panel (biomes, time, the Jester, fly, and codes).
// ============================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {
  AURAS, AURA, auraKey, rollAura, numbersOf, threeOf, POTIONS, POTION, ITEMS, ITEM, WEATHERS, tierOf, tierIndex, STRANGE, POTION_RENAMES,
  timeOfDay, dayProgress, weatherAt, TIERS, weatherEndsAt, jesterHere, fmt, short, fmtTime, zalgo, movesFor, elementOf,
  FISH, FISHES, FISHING_SPOTS, catchFish, dailyStock, dayIndex, PICKUPS, DAILY_QUESTS, dailyQuests, SIDE_QUEST, BUILTIN_CODES,
  GEARS, GEAR, HEX_SHOP, isSpecial, MUTATIONS, ACHIEVEMENTS, CHEST_POOLS, SEASON, PASS_REWARDS, JACK_SHOP, mariDeals, MARI_SLOT_MS, RAID, loreOf, isHalloween, HALLOWEEN_BIOMES, WEATHER_SLOT_MS, WEATHER_LEN_MS,
} from './data.js';
import { createCrawler } from './raid.js';
import { createXFight } from './xfight.js';
import { createTurn } from './turn.js';
import { createFreecam, clearView, FREE_ICON, FLOOR, ROOF, REST } from './freecam.js';
import { createAuto, offerGame } from './auto.js';
import { createCmdFight, ARENA as CMD_ARENA, rocketSparks } from './cmdfight.js';
import { makeItem, makeShield, makeElytra, makeChestplate, FX as MCFX } from './xboss.js';
import { buildAvatar, AuraFX, shirtColorFor } from './avatar.js';
import { ITEMS as AVATAR_ITEMS, FREE_EMOTES, isFreeEmote, picOf, cleanLook, cleanItem, lookIds, lookHash } from '../avatar/items.js';
import { createEmoteRing } from '../avatar/ring.js';
import { freeShared } from '../avatar/f6.js';
import { createWorld, potionModel, EDGE } from './world.js';
import { createNet } from './net.js';
import { createChat } from './chat.js';
import { createPops, popsWanted, setPops, typingOver, shakeWanted } from './pops.js';
import { sorted, keep, own, forget, sortable } from './order.js';
import { wholeScreen } from './phone.js';
import { createMusic } from './music.js';
import { castFx, hitTest } from './moves.js';
import { createInvites } from './invites.js';
import { createEquinoxCinematic, EQUINOX_MERGE, EQUINOX_LENGTH } from './cinematics.js';
import { glowTex } from './avatar.js';
import { LEVELS, LEVEL_NAMES, why, LOWEST, isLow, lit, startLevel, levelPicked, begin, begun, each, tidy, makeGl, shadows, lowRatio, warm, onLost, gaveUp, leave } from './card.js';
import { IC, potionArt, gearArt, handGearArt, fishArt, coinArt, starArt, titleArt, titleInfo } from './icons.js';

const VERSION = '2.8';
const API = () => window.FrixionGameAPI;
const WALK = 28, JUMP = 24, GRAVITY = 72, STEP = 2, R = 0.6, H = 5;   // studs a second, and how high a step you walk up
const ROLL_ANIM_MS = 2600, ROLL_COOLDOWN_MS = 600;
const CAM_SENS = 0.021;   // radians per pixel at sensitivity 1 (and the default is 1.5): quick
let G = null;
const EMOTE_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.9" r="2.3"/><path d="M4.8 6.4l4.4 4.2h5.6l4.4-4.2M9.2 10.6v5.2h5.6v-5.2M10 15.8L8.6 21M14 15.8l1.4 5.2"/></g></svg>';

const $q = (sel, el) => (el || G.root).querySelector(sel);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const now = () => Date.now();
// The database's clock, for everything all games share (biomes, day and night, raids, the daily shop, codes). now() is for
// what only this screen times: cooldowns, animations.
let clockOff = 0;
const srvNow = () => Date.now() + clockOff;
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), ms))]);
// Something another player sent must never stop the picture: it is said once in the console, and the game goes on.
const told = new Set();
function guard(fn) { try { return fn(); } catch (e) { const k = String(e && e.message); if (!told.has(k)) { told.add(k); console.error(e); } } }
const x2 = v => (v >= 1000 ? short(v) : (Math.round(v * 100) / 100).toString());
// a number in a panel: short when it's big, and the mouse shows the whole one
const num = n => (n >= 10000 ? `<span title="${fmt(n)}">${short(n)}</span>` : fmt(n));

// ---------------- opening and closing ----------------
// join: a friend's name (v4.92, the Join button): no title screen, and once you're in you go to them.
export async function open({ join } = {}) {
  if (G) { if (join && G.playing) follow(join); return; }
  ensureCss();
  const api = API();
  const me = api.me();
  const rank = api.rank();
  const g = G = {
    me: { uid: me.uid, name: me.name, rank, owner: rank >= 3, staff: rank >= 2 },
    root: buildShell(), listeners: [], others: new Map(), looks: new Map(), input: { keys: {}, joy: { x: 0, y: 0 } },
    env: { time: 'day', weather: 'clear', jester: false, progress: 0 }, worldState: {}, effects: [], queued: [], rollBuffs: [],
    rolling: false, nextRollAt: 0, cam: { yaw: 0, pitch: 0.32, dist: 18, zoom: 18 }, turn: createTurn(), free: createFreecam({ far: 260, speed: 40, still: calmly, changed: freeChanged }), panel: null, closed: false, shiftLock: false,
    fxObjects: [], pickups: [], bubbles: new Map(), moveCd: {}, moves: [], konami: [],
  };
  const gone = () => !g || g.closed || G !== g;
  document.body.appendChild(g.root);
  if (api.playing) api.playing('Overcontrol RNG');   // (what your friends see you doing)
  document.body.classList.add('ocrng-open');
  if (isTouch()) g.unwhole = wholeScreen('#000');
  // Testing on your own computer only: lets a test script look inside the running game. Never on the live site.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ocrngDebug = { state: () => G, interact: () => interact(), admin: a => adminAction(a), panel: id => openPanel(id), cut: key => cutscene(auraKey(key)), move: k => useMove(k), chat: t => G.chat && G.chat.system(t), spawn: id => spawnPickup(id, true), equip: k => equip(k), hurt: (d, o) => hurtMe(d, o), potion: id => usePotion(id, true), tp: (x, y, z) => teleportTo(new THREE.Vector3(x, y, z), 'Test teleport.'), zoom: s => zoomBy(s) };
  try {
    setLoading('Loading the engine', 0.1);
    await sleep(60);
    if (gone()) return;
    const quality = qualityFor();
    g.quality = quality;
    begin('ocrng', quality); setupRenderer(quality);
    // (each part waits for a frame, so the bar moves; the timer is for a tab in the background, which draws none)
    g.world = await createWorld(g.scene, quality, async (text, k) => { setLoading(text, 0.1 + k * 0.5); await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 150); }); if (gone()) throw new Error('closed while loading'); });
    if (gone()) return;
    setLoading('Loading your auras', 0.62);
    await claimSession();
    if (gone()) return;
    await loadSave();
    if (gone()) return;
    setLoading('Joining', 0.66);
    buildPlayer();
    g.auto = createAuto(BODY); setupInput();
    refreshWorldFlags();
    const bad = await warm(g.renderer, g.scene, g.camera, { step: k => setLoading('Joining', 0.66 + k * 0.32), over: gone }); if (gone() || gaveUp(g.renderer)) return; if (bad && quality !== 'lowest') { g.lower('lowest'); return; }
    begun(); loop();
    setLoading('Ready', 1);
    await sleep(500);
    if (gone()) return;
    if (!join) { showTitle(); helldive(); return; }
    $q('.oc-loading').classList.add('gone');
    setTimeout(() => G === g && $q('.oc-loading').classList.add('hidden'), 600);
    play(); helldive();
    follow(join);
  } catch (e) {
    if (gone() || gaveUp(g.renderer)) return;   // closed mid-load (e.g. Quick Open toggled shut): cancel silently, never show an error toast
    console.error(e);
    api.toast(e && e.said ? e.message : `Overcontrol RNG could not load. Try again in a moment.${why(e)}`, 'error');
    close();
  }
}

export function close() {   // (each step on its own, Frixion back first: card.js)
  if (!G || G.closed) return;
  const g = G;
  g.closed = true; clearInterval(g.slowTimer); cancelAnimationFrame(g.raf);
  each([begun, () => { if (g.unoffer) g.unoffer(); }, () => { if (g.pops) g.pops.stop(); }, () => saveNow(), () => { const a = API(); if (a.playing) a.playing(''); }, () => { if (g.cmd) g.cmd.finish('left'); }, () => { if (g.sessionOff) g.sessionOff(); },
    () => { if (g.net) g.net.leave(); }, () => { if (g.chat) g.chat.destroy(); }, () => { if (g.music) g.music.dispose(); }, () => { if (g.sizes) g.sizes.disconnect(); },
    ...g.listeners.map(([t, ev, fn, o]) => () => t.removeEventListener(ev, fn, o)),
    () => { if (document.pointerLockElement) document.exitPointerLock(); }, () => { if (document.fullscreenElement && g.wentFullscreen) document.exitFullscreen().catch(() => {}); },
    () => { if (g.audio) g.audio.close().catch(() => {}); }, leave, () => g.root.remove(), () => { if (g.unwhole) g.unwhole(); }]);
  document.body.classList.remove('ocrng-open');
  G = null;
  tidy([() => { if (g.renderer) { freeShared(); g.renderer.dispose(); g.renderer.forceContextLoss(); } }]);
}
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); G.listeners.push([t, ev, fn, o]); };

function ensureCss() {
  if (!document.getElementById('ocrng-font')) {
    const f = document.createElement('link');
    f.id = 'ocrng-font'; f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&display=swap';
    document.head.appendChild(f);
  }
  const href = new URL('./ocrng.css?v=' + VERSION + '.9', import.meta.url).href;   // (.2: vh and vw follow the UI size. .3: the emote menu. .4: phones, to the edge of the screen. .5: short numbers, the chat has its own file)
  const old = document.getElementById('ocrng-css');
  if (old && old.href === href) return;
  if (old) old.remove();
  const l = document.createElement('link');
  l.id = 'ocrng-css'; l.rel = 'stylesheet'; l.href = href;
  document.head.appendChild(l);
}
function qualityFor() {
  const saved = (() => { try { return localStorage.getItem('ocrng.quality'); } catch (e) { return null; } })();
  return startLevel('ocrng', saved, !!saved, API().isMobile());
}

// ---------------- the page around the game ----------------
function buildShell() {
  const root = document.createElement('div');
  root.id = 'ocrng';
  root.innerHTML = `
  <canvas class="oc-canvas"></canvas>
  <div class="oc-loading">
    <div class="oc-load-mark"><span class="ring"></span><span class="orb w"></span><span class="orb b"></span></div>
    <div class="oc-logo"><span class="pre">OVERCONTROL'S</span><span class="big">RNG</span></div>
    <div class="oc-load-bar"><i></i></div>
    <div class="oc-load-step">Loading</div>
    <div class="oc-load-tip"></div>
  </div>
  <div class="oc-title hidden">
    <div class="oc-logo big-logo"><span class="pre">OVERCONTROL'S</span><span class="big">RNG</span></div>
    <div class="oc-title-btns">
      <button type="button" class="oc-btn primary oc-play">Play</button>
      <button type="button" class="oc-btn oc-title-exit">Back to Frixion</button>
    </div>
    <div class="oc-title-foot"><span class="oc-online"></span><span>v${VERSION}</span></div>
  </div>
  <div class="oc-hud hidden">
    <div class="oc-topleft"><button type="button" class="oc-sq oc-exit" title="Back to Frixion">${IC.close}</button><button type="button" class="oc-sq oc-chat-btn" title="Chat (/)">${IC.chat}</button><button type="button" class="oc-sq oc-emote-btn" title="Emotes (.)">${EMOTE_ICON}</button><button type="button" class="oc-sq oc-free-btn" title="Freecam (P)" aria-label="Freecam" aria-pressed="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${FREE_ICON}</svg></button><button type="button" class="oc-sq oc-admin-btn hidden" data-open="admin" title="Admin Panel">${IC.admin}</button></div>
    <div class="oc-menu">
      <button type="button" class="oc-sq" data-open="storage" title="Aura Storage" data-label="Auras">${IC.storage}</button>
      <button type="button" class="oc-sq" data-open="collection" title="Collection" data-label="Index">${IC.collection}</button>
      <button type="button" class="oc-sq" data-open="inventory" title="Inventory" data-label="Items">${IC.inventory}</button>
      <button type="button" class="oc-sq" data-open="quests" title="Quests" data-label="Quests">${IC.quests}<i class="oc-dot hidden"></i></button>
      <button type="button" class="oc-sq oc-set-btn" data-open="settings" title="Settings" data-label="Settings">${IC.settings}</button>
      <button type="button" class="oc-sq oc-menu-btn" title="Menu" data-label="Menu">${IC.menu}<i class="oc-dot hidden"></i></button>
      <div class="oc-more hidden">
        <button type="button" data-open="achievements">${IC.trophy}<span>Achievements</span><i class="oc-dot hidden"></i></button>
        <button type="button" data-open="pass">${IC.pass}<span>Season Pass</span><i class="oc-dot hidden"></i></button>
        <button type="button" data-open="stats">${IC.stats}<span>Stats</span></button>
        <button type="button" data-open="invite">${IC.invite}<span>Invite friends</span></button>
        <button type="button" data-open="settings">${IC.settings}<span>Settings</span></button>
      </div>
    </div>
    <div class="oc-raidbar hidden"><b>THE CRAWLER</b><div class="oc-raid-hp"><i></i><span></span></div><small></small></div>
    <div class="oc-bossbar hidden"><b class="oc-mcname">____X____</b><div class="oc-boss-hp"><i></i><u></u></div><small></small></div>
    <button type="button" class="oc-cmd-leave hidden">Leave the fight</button>
    <div class="oc-opfun hidden">OPFUN</div>
    <div class="oc-eqtags"></div>
    <div class="oc-hearts hidden"></div>
    <div class="oc-players"></div>
    <div class="oc-bl">
      <div class="oc-luckline"></div>
      <div class="oc-biome"></div>
      <div class="oc-daytime"></div>
      <div class="oc-money"></div>
    </div>
    <div class="oc-prompt hidden"></div>
    <div class="oc-rolltext hidden"><div class="oc-rt-name"></div><div class="oc-rt-sub"></div><div class="oc-rt-actions hidden"><button type="button" class="oc-btn ok" data-eq>Equip</button><button type="button" class="oc-btn bad" data-skip>Skip</button></div></div>
    <div class="oc-rollbar">
      <button type="button" class="oc-toggle oc-auto"><span>Auto Roll</span><b>OFF</b></button>
      <button type="button" class="oc-roll"><b>Roll</b><small class="oc-roll-count">0/10</small><span class="oc-roll-cd"></span></button>
      <button type="button" class="oc-toggle oc-quick"><span>Quick Roll</span><b>OFF</b></button>
    </div>
    <div class="oc-br">
      <div class="oc-buffs"></div>
      <div class="oc-hp hidden"><i></i><span>100</span></div>
      <div class="oc-abilities"></div>
    </div>
    <div class="oc-crosshair hidden"></div>
    <div class="oc-lockmark hidden">${IC.lock}</div>
    <div class="oc-joy hidden"><span class="knob"></span></div>
    <button type="button" class="oc-jump hidden">Jump</button>
    <button type="button" class="oc-down hidden">Down</button>
    <button type="button" class="oc-act hidden">E</button>
    <div class="oc-bubbles"></div>
    <div class="oc-batch hidden"></div>
    <div class="oc-tip hidden"></div>
    <div class="oc-lockon hidden"></div>
    <div class="oc-announce"></div>
    <div class="oc-toasts"></div>
  </div>
  <div class="oc-panel hidden"><div class="oc-panel-box"><div class="oc-panel-head"><h2></h2><button type="button" class="oc-sq oc-panel-x" title="Close">${IC.close}</button></div><div class="oc-panel-body"></div></div></div>
  <div class="oc-fishbar hidden"></div>
  <div class="oc-cut hidden"></div>
  <div class="oc-rotate hidden"><div class="oc-rotate-phone">${IC.phone}</div><b>Turn your phone sideways</b><span>Overcontrol RNG plays in landscape.</span></div>`;
  const tips = ['Every 10th roll is twice as lucky. Watch the counter on the Roll button.', 'Day and night swap every 10 minutes. Solar only appears by day, Lunar only at night.', 'The Jester visits every 4 hours. Bring 5 Void Coins.',
    'Stella brews potions in a cave inside the mountain.', 'Nova\'s daily shop changes every day at midnight.', 'Biomes make some auras easier. Glitched lets you roll them all.',
    'There are secrets all over the island.', 'Climb the mountain and ring the bell.', ...(isTouch() ? ['Two fingers zoom the camera.', 'Rare auras have moves. Their buttons are around Jump.'] : ['Press / to chat.', 'Press Period (.) for your emotes.', 'Rare auras have moves. Z, X, C and V attack, F moves you.'])];
  root.querySelector('.oc-load-tip').textContent = tips[Math.floor(Math.random() * tips.length)];
  return root;
}
function setLoading(text, p) {
  if (!G) return;
  $q('.oc-load-step').textContent = text;
  $q('.oc-load-bar i').style.width = Math.round(p * 100) + '%';
}

// ---------------- renderer, scene, camera ----------------
// (uiZoom: a bigger UI (ui-scale.js) makes the canvas smaller in page pixels, so the 3D keeps its real pixels)
// How big the picture is shown, in page pixels: the page says it, not the window. A phone that is being turned still gives
// the old width of its window for a moment and says nothing when it changes, and then everything was twice as wide.
const shownAs = () => { const r = G.root; return r.clientWidth && r.clientHeight ? [r.clientWidth, r.clientHeight] : [window.innerWidth, window.innerHeight]; };
// How many real pixels one page pixel gets at most: [this many; on a phone as many as make this many in all]. (A phone's
// screen is small and has three real ones for each.)
const SHARP = { lowest: [0, LOWEST], low: [1, 1.3e6], medium: [1.5, 2.2e6], high: [2, 3.5e6] };
const onPhone = () => Math.min(...shownAs()) < 600;
const maxRatio = quality => { const [each, all] = SHARP[quality] || SHARP.medium, [w, h] = shownAs(); if (!each) return lowRatio(w, h); return Math.min(window.devicePixelRatio || 1, Math.max(each * (window.uiZoom || 1), onPhone() ? Math.sqrt(all / (w * h)) : 0)); };
const isTouch = () => API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
function setupRenderer(quality) {
  const canvas = $q('.oc-canvas');
  const renderer = makeGl(canvas, quality, isTouch()), g = G;
  g.lower = onLost(renderer, 'ocrng', () => quality, { closed: () => g.closed, again: v => { close(); open(); if (v !== quality) API().toast(`Your graphics card stopped. The graphics are on ${LEVEL_NAMES[v]} now.`, 'warn'); }, end: t => { API().toast(t, 'error'); close(); } });
  renderer.setPixelRatio(maxRatio(quality));
  renderer.shadowMap.enabled = shadows(renderer, quality);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1200);
  G.renderer = renderer; G.scene = scene; G.camera = camera;
  const fit = G.fit = () => {
    const [w, h] = shownAs(); if (w === G.w && h === G.h && G.uiZoom === window.uiZoom) return false; const most = maxRatio(quality), pr = renderer.getPixelRatio(); G.w = w; G.h = h;
    renderer.setPixelRatio(G.uiZoom !== window.uiZoom || pr >= G.sharp - 0.01 ? most : Math.min(pr, most)); G.sharp = most; G.uiZoom = window.uiZoom;   // (one that was lowered for a slow computer stays low)
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); checkOrientation(); return true;
  };
  fit(); on(window, 'resize', fit);
  G.sizes = new ResizeObserver(() => { if (G && G.renderer === renderer && fit() && G.playing) renderer.render(scene, camera); }); G.sizes.observe(G.root);   // (drawn at once: a canvas with a new size is empty)
  on(window, 'pagehide', () => { const d = dirtySince; try { saveNow(); } catch (e) {} if (!document.hidden) dirtySince = d; });   // (closing the tab never called close(). The visibilitychange right after this sends it again, in a way that outlives the page)
  on(document, 'visibilitychange', () => { if (document.hidden && dirtySince) saveNow(); });   // (a phone may never say pagehide)
  if (screen.orientation) on(screen.orientation, 'change', fit);
}
// Phones play sideways. In portrait the game waits behind a "turn your phone" screen.
function checkOrientation() {
  if (!G) return;
  G.portraitBlock = isTouch() && G.h > G.w;
  $q('.oc-rotate').classList.toggle('hidden', !G.portraitBlock);
}

// ---------------- saving ----------------
const blankSave = () => ({
  v: 3, name: '', coins: 0, f: 0, void: 0, rolls: 0, auras: { common: 0 }, equipped: 'common', potions: {}, items: {}, fish: {}, quickRoll: false,
  settings: { auto: false, quick: false, autoEquip: true, cutscenes: 'all', pvp: false, bubbles: true, serverRolls: true, sens: 1.5, sensV2: true, vol: { music: 0.45, mine: 0.7, others: 0.5, sfx: 0.7 } },
  eggs: {}, effects: [], queued: [], rollBuffs: [], daily: { day: 0, bought: [] }, best: 'common', bestRarity: 2,
  quests: { day: 0, prog: {}, claimed: [], side: {} }, stats: { fish: 0, pickups: 0, potions: 0, kos: 0, moves: 0, playSecs: 0, raids: 0, crafted: 0, dailies: 0 }, found: {}, redeemed: {}, ownerGear: {},
  lastObby: 0, lastBell: 0, chest: false,
  // gears worn in each hand, and the ones you own; auras you locked; achievements, titles, the season pass
  gears: {}, hands: { left: null, right: null }, locked: {}, achievements: {}, titles: [], title: '', pass: { xp: 0, free: [], prem: [] },
  tokens: 0, keys: {}, biomes: {}, caught: {}, flags: {}, qblockDay: 0, bestTier: 0,
  batchLeft: 0,   // instant rolls that were still going when the game closed
  nums: null, late: 0,   // the server's numbers for your next rolls, and how many you rolled without them (see roll)
});
async function loadSave() {
  const api = API();
  G.saveRef = api.db.collection('rngSaves').doc(G.me.uid);
  let data = {};
  let ok = false, there = false;
  G.loadedAt = srvNow();
  for (let i = 0; i < 3 && !ok; i++) { try { const d = await G.saveRef.get(); there = d.exists; data = there ? d.data() : {}; ok = true; } catch (e) { await sleep(900); if (!G) return; } }
  if (!ok) { G.loadFailed = true; setTimeout(() => toast('Your save didn' + "'" + 't load, so this session won' + "'" + 't save over it. Reopen the game to try again.', 'warn'), 3000); }
  const b = blankSave(), s = { ...b, ...data };
  s.settings = { ...b.settings, ...(data.settings || {}), vol: { ...b.settings.vol, ...((data.settings || {}).vol || {}) } };
  if (data.settings && data.settings.sound === false) s.settings.vol.sfx = 0;
  s.quests = { ...b.quests, ...(data.quests || {}) }; s.quests.side = s.quests.side || {};
  s.stats = { ...b.stats, ...(data.stats || {}) };
  ['auras', 'fish', 'potions', 'items', 'eggs', 'found', 'redeemed', 'ownerGear', 'gears', 'locked', 'achievements', 'keys', 'biomes', 'caught', 'flags'].forEach(k => { s[k] = s[k] || {}; });
  s.hands = { left: null, right: null, ...(s.hands || {}) }; s.pass = { ...b.pass, ...(s.pass || {}) }; s.titles = s.titles || [];
  s.bestTier = Math.max(s.bestTier || 0, tierIndex(auraKey(s.best).rarity));
  s.daily = s.daily || { day: 0, bought: [] };
  // older versions: the balance auras merged, a few potions were renamed
  for (const [k, n] of Object.entries(s.auras)) { const nk = auraKey(k).key; if (nk !== k) { s.auras[nk] = (s.auras[nk] || 0) + n; delete s.auras[k]; } }
  for (const [id, n] of Object.entries(s.potions)) { if (!POTION[id]) { const to = POTION_RENAMES[id]; if (to) s.potions[to] = (s.potions[to] || 0) + n; delete s.potions[id]; } }
  s.equipped = auraKey(s.equipped).key; s.best = auraKey(s.best).key;
  for (const k of Object.keys(s.auras)) if (s.auras[k] > 0) s.found[auraKey(k).aura.id] = true;
  if (!s.flags.noEquinox) {   // once: every 『EQUINOX』 you had (mutations too) becomes 『LEGACY EQUINOX』
    let had = 0;
    for (const k of Object.keys(s.auras)) { const nk = toLegacy(k); if (nk === k) continue; had += s.auras[k]; s.auras[nk] = (s.auras[nk] || 0) + s.auras[k]; delete s.auras[k]; }
    if (!had && s.found.equinox) { s.auras.legacyequinox = 1; had = 1; }   // rolled it once, even if it was removed since
    s.equipped = toLegacy(s.equipped); s.best = toLegacy(s.best);
    if (had) { delete s.found.equinox; s.found.legacyequinox = true; G.equinoxTaken = had; setTimeout(() => markDirty(), 0); }
    s.flags.noEquinox = true;
  }
  G.save = s;
  G.effects = (s.effects || []).map(e => (e.left != null ? { ...e, until: now() + e.left } : e)).filter(e => e.until > now() && POTION[e.id]).map(({ left, ...e }) => e);
  G.queued = (s.queued || []).filter(id => POTION[id]);
  // Warp and Transcendent roll instantly now: their old leftover speed buffs turn back into potions
  for (const r of s.rollBuffs || []) if (POTION[r.id] && POTION[r.id].batch && !G.me.owner) s.potions[r.id] = (s.potions[r.id] || 0) + 1;
  G.rollBuffs = (s.rollBuffs || []).filter(r => (r.id === 'gem' || (POTION[r.id] && POTION[r.id].boost)) && r.left > 0);
  if (s.settings.serverRolls === undefined) s.settings.serverRolls = true;
  if (!s.settings.sensV2) { if (s.settings.sens === 1) s.settings.sens = 1.5; s.settings.sensV2 = true; }
  if (!s.auras[s.equipped] && !G.me.owner && s.equipped !== 'common') s.equipped = 'common';
  G.batchResume = Math.max(0, Math.min(1000000, Math.floor(+s.batchLeft || 0)));
  checkDay();
  // The save says which window has it from here on, so one that was asleep can't write its older one over it (saveNow).
  // (never before the one that is there: a computer whose clock was ahead may have written it)
  s.sess = G.sessionId; s.sessAt = Math.max(G.sessAt || srvNow(), (+data.sessAt || 0) + 1); G.loadedAt = Math.max(G.loadedAt, +data.wipedAt || 0);
  if (ok && there) G.saveRef.set({ sess: s.sess, sessAt: s.sessAt }, { merge: true }).catch(() => {});
  G.looked = ok && !!G.claimed;   // (it was just read, so the first save needn't look again)
  // Everyone can read a save (the leaderboard), so a code you used is kept as a fingerprint, not as the code
  for (const k of Object.keys(s.redeemed)) if (!/^[0-9a-f]{32}$/.test(k)) { const id = await codeId(k); if (id !== k) { s.redeemed[id] = s.redeemed[k]; delete s.redeemed[k]; setTimeout(() => markDirty(), 0); } }
}
// One game per account at a time, like Roblox. Opening Overcontrol RNG somewhere else makes this window save one last
// time and close, so two windows can never save over each other (that is how progress went backwards).
async function claimSession() {
  const g = G, myId = g.sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);   // kept here: G is gone once the game closes
  let ref; try { ref = API().rtdb.ref('ocrng/session/' + g.me.uid); } catch (e) { return; }
  const clock = API().rtdb.ref('.info/serverTimeOffset'), tick = s => { clockOff = s.val() || 0; };
  clock.on('value', tick); g.sessionOff = () => clock.off('value', tick);
  // (a lobby that can't be reached never answers: after 5 seconds the game starts without it, and every save looks first)
  let had = null;
  try { had = (await soon(ref.get(), 5000)).val(); } catch (e) {}
  if (G !== g) return;
  try { await soon(ref.set({ id: myId, t: srvNow() }), 5000); g.claimed = true; } catch (e) { if (e.message !== 'no answer') return; }
  g.sessAt = srvNow();
  if (g.claimed && had && had.id && srvNow() - (had.t || 0) < 12 * 3600000) await sleep(1600);   // let the other window save first
  if (G !== g) return;
  // (nobody has it: another device had it meanwhile and closed. While the lobby can't be reached nobody says so. Then a save looks first)
  const watch = s => { const v = s.val(); if (G !== g || g.kicked) return; if (!v) g.looked = false; else if (v.id && v.id !== myId) sessionTaken(); };
  const link = API().rtdb.ref('.info/connected'), linked = s => { g.linked = !!s.val(); g.looked = false; };
  ref.on('value', watch, () => {}); link.on('value', linked);
  g.sessionOff = () => { clock.off('value', tick); ref.off('value', watch); link.off('value', linked); ref.transaction(v => (v && v.id === myId ? null : v)).catch(() => {}); };
}
function sessionTaken() {
  if (G.save && !G.loadFailed) saveNow({ check: true });
  G.kicked = true;
  API().toast('Overcontrol RNG was opened somewhere else, so this window closed.', 'warn');
  close();
}
// Saved 3 s after the last change, but never more than 15 s after the first unsaved one: Auto Roll changes the save
// every roll, so a plain 3 s wait never came while it ran (2026-12-20). Leaving the page saves too (pagehide, below).
let saveTimer = 0, dirtySince = 0;
function markDirty() {
  if (!G) return;
  clearTimeout(saveTimer);
  const t = Date.now();
  if (!dirtySince) dirtySince = t;
  if (t - dirtySince >= 15000) { saveNow(); return; }
  saveTimer = setTimeout(() => saveNow(), 3000);
}
function packSave(g) {
  const s = g.save;
  s.effects = g.effects.filter(e => e.until > now()).map(e => ({ ...e, left: e.until - now() }));
  s.queued = g.queued; s.rollBuffs = g.rollBuffs;
  s.batchLeft = (g.batchQueue || 0) + (g.batchResume || 0);
  s.name = g.me.name; s.bestRarity = auraKey(s.best).rarity;
  return JSON.parse(JSON.stringify(s));
}
// Resolves true once it's in the database; if it didn't get there it tries again. One at a time, so an older one can't
// land last (not when the page is going away: then it goes at once).
function saveNow({ g = G, check = false } = {}) {
  if (g === G) { dirtySince = 0; clearTimeout(saveTimer); }
  if (!g || !g.saveRef || !g.save || g.wiped || g.kicked || g.loadFailed) return Promise.resolve(false);
  const go = () => (g.wiped ? false : writeSave(g, check));
  return g.saving = g.saving && !document.hidden ? soon(g.saving, 8000).catch(() => {}).then(go) : go();
}
// The first save, and any after this computer slept or lost its connection (or without the lobby, which tells windows about
// each other), looks at what is there first: a save from a window opened later, or a wipe, is newer than this one and stays.
async function writeSave(g, check) {
  const gifts = g.giftsIn || []; g.giftsIn = [];
  const look = check || !g.looked || !g.claimed || !g.linked || g.saveFails > 0 || (g.tickAt && Date.now() - g.tickAt > 10000);
  try {
    if (!look) await g.saveRef.set(packSave(g));
    else {
      await API().db.runTransaction(async tx => {
        const d = await tx.get(g.saveRef), v = d.exists ? d.data() : {}, wiped = (v.wipedAt || 0) > g.loadedAt;
        if (wiped || (v.sess && v.sess !== g.save.sess && (v.sessAt || 0) > g.save.sessAt)) throw Object.assign(new Error('a newer save is there'), { newer: wiped ? 'wiped' : 'played' });
        tx.set(g.saveRef, packSave(g));
      });
      g.looked = true;
    }
    g.saveFails = 0; gifts.forEach(done => done());
    return true;
  } catch (e) {
    g.giftsIn = gifts.concat(g.giftsIn);
    if (e && e.newer) {
      g.looked = false;
      if (G === g && !g.kicked && !g.wiped) { g.kicked = true; API().toast(e.newer === 'wiped' ? 'The Owner wiped your Overcontrol RNG data.' : 'You played somewhere else, so this window closed. Open the game again to go on.', 'warn'); close(); }
      return false;
    }
    g.saveFails = (g.saveFails || 0) + 1;
    if (G === g) {
      if (g.saveFails === 1) toast('Couldn\'t save. Trying again.', 'warn');
      if (!dirtySince) dirtySince = Date.now();
      clearTimeout(saveTimer); saveTimer = setTimeout(() => saveNow(), g.saveFails === 1 ? 5000 : 15000);
    } else if (g.saveFails < 6) setTimeout(() => writeSave(g, true), 5000);   // (closed meanwhile)
    return false;
  }
}

// What you have. The Owner also has the Owner tabs, with everything.
const isOwner = () => G.me.owner;
// OpFun, the Owner's fun mode: no cooldowns on anything (moves, rolling, the shield)
const opfun = () => !!(G && G.me && G.me.owner && G.save && G.save.settings.opfun);
const potionCount = id => G.save.potions[id] || 0;
const hasItem = id => !!G.save.items[id] || (isOwner() && !!G.save.ownerGear[id]);
const auraCount = key => G.save.auras[key] || 0;
const canAuto = () => isOwner() || API().premium();
const canQuick = () => isOwner() || G.save.quickRoll;
const vol = k => G.save.settings.vol[k] ?? 0.6;

// ---------------- the player ----------------
function buildPlayer() {
  const a = buildAvatar(G.me.name, shirtColorFor(G.me.name));
  G.scene.add(a.root);
  G.player = { avatar: a, pos: G.world.spawn.clone(), vel: new THREE.Vector3(), yaw: Math.PI, onGround: true, hp: 100, pvp: false, fly: false, noclip: false, fx: null, scale: 1, lag: 0, camLag: 0, airT: 0 };
  a.root.position.copy(G.player.pos);
  equip(G.save.equipped, true);
  dressMe();
}
// ---------------- avatars: everyone wears what they put on in Customize ----------------
// Frixion reads the looks (API().avatarOf) and the staff-made items (API().avatarItems), and both are checked again here.
// Without those two everyone has the standard body.
const BUILT_IN = new Map(AVATAR_ITEMS.map(i => [i.id, i])), NOTHING = lookHash(null);
// Puts a look on a player: colors and what is known already at once, the rest when it is there. still(): is this still the one to wear?
async function dress(o, look, still) {
  const items = new Map(), ask = [], put = () => { o.avatar.wear(look, items); o.worn = { look, items }; };
  for (const id of lookIds(look)) { const it = BUILT_IN.get(id) || (o.worn && o.worn.items.get(id)); if (it) items.set(id, it); else ask.push(id); }
  put();
  if (!ask.length || !API().avatarItems) return;
  const got = await API().avatarItems(ask); if (!got || !still()) return;
  for (const id of ask) { const it = cleanItem(id, got.get(id)); if (it) items.set(id, it); }
  put();
}
// Your own look, with only what you own in it. The others get a number for it, which changes when the look does.
function myLook() {
  const P = (API().me() || {}).profile || {}, own = new Set(Array.isArray(P.ownedAvatar) ? P.ownedAvatar : []), l = cleanLook(P.avatar);
  l.wear = l.wear.filter(id => own.has(id)); l.emotes = l.emotes.filter(id => own.has(id) || isFreeEmote(id)); for (const m in l.moves) if (!own.has(l.moves[m])) delete l.moves[m];
  return l;
}
// (once a second too: a look you changed on another device or in another tab goes on here)
function dressMe() {
  const g = G, p = G.player, look = myLook(), hash = lookHash(look); if (p.look === hash) return;
  p.look = hash; if (G.net) G.net.update({ look: hash });
  dress(p, look, () => G === g && p.look === hash).catch(() => {});
}
// Someone else's, when the number they send is a new one. Reads are limited each day and a number can change as often as
// its sender likes, so a player's look is read again after 5 seconds at the earliest, then 10, 20 and so on up to 10
// minutes (slowTick asks again). A read that failed is tried again only for the next number.
function dressOther(o) {
  const hash = o.data && o.data.look, g = G, n = now(), L = g.looks.get(o.uid);
  if (!Number.isInteger(hash) || hash === (o.look ?? NOTHING)) return;
  const put = (x, look) => { x.look = hash; dress(x, look, () => G === g && x.look === hash && g.others.get(x.uid) === x).catch(() => {}); };
  if (hash === NOTHING) { put(o, cleanLook(null)); return; }
  if (L && L.hash === hash) { if (L.look) put(o, L.look); return; }   // read already (or on its way, or it couldn't be)
  if (!API().avatarOf || (L && n < L.next)) return;
  const times = L && n < L.next + 600000 ? L.times + 1 : 0, read = { hash, times, next: n + Math.min(600000, 5000 * 2 ** times), look: null };
  g.looks.set(o.uid, read);
  (async () => { const l = cleanLook(await API().avatarOf(o.uid, hash)); if (G !== g || g.looks.get(o.uid) !== read) return; read.look = l; const x = g.others.get(o.uid); if (x) put(x, l); })().catch(() => {});
}
const drawMyTag = () => G.player.avatar.tag.userData.draw(G.me.name, G.save.equipped, G.player.pvp ? G.player.hp : null, { afk: G.afk });
function equip(key, silent) {
  const p = G.player;
  if (p.fx) p.fx.dispose();
  p.fx = new AuraFX(key, isLow(G.quality));
  p.avatar.fxHolder.add(p.fx.group);
  G.save.equipped = key;
  xTotemShow();
  drawMyTag();
  G.moves = movesFor(key);
  if (!G.moves.some(m => m.toggle)) p.flyToggle = false;
  const aid = auraKey(key).aura.id, xa = aid === 'xboss' || aid === 'commander';
  xGear(p.avatar, xa); if (xa) xHold(p.avatar, aid === 'commander' ? 'mace' : 'sword'); else { p.blocking = false; p.eating = null; }
  // the _________ aura wears his chestplate, or his elytra (F swaps them)
  if (aid !== 'commander') { p.glide = null; p.joust = null; p.emace = null; if (p.ely) { p.ely = false; if (G.net) G.net.update({ ely: null }); } }
  cmdGear(p.avatar, aid === 'commander', !!p.ely);
  renderAbilities();
  if (G.net) G.net.update({ aura: key });
  if (!silent) { toast(`Equipped ${auraKey(key).name}`); markDirty(); }
}

// ---------------- input: Roblox-style keyboard, mouse and touch ----------------
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
function setupInput() {
  const k = G.input.keys, cvs = $q('.oc-canvas');
  if (document.activeElement && document.activeElement.blur && !G.root.contains(document.activeElement)) document.activeElement.blur();
  const typing = e => e.target instanceof Node && G.root.contains(e.target) && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || (e.target.tagName === 'INPUT' && /^(text|search|number)$/.test(e.target.type)));
  on(window, 'keydown', e => {
    if (!G || !G.playing || typing(e) || over() || typingOver(e, G.root)) return;
    const key = e.key.toLowerCase();
    if (G.lockOn) { if (key === 'escape') pickLock(''); else if (/^[1-9]$/.test(key)) pickLock(key === '1' ? 'nearest' : ((G.lockOn.list[+key - 2] || {}).id || '')); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.key === 'Escape') { if (G.panel) closePanel(); else if (ringOpen()) closeEmotes(); else if (G.fishing) stopFishing(); e.stopImmediatePropagation(); return; }
    if (key === '.' || (ringOpen() && G.ring.key(e))) { if (key === '.' && !e.repeat) toggleEmotes(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    G.konami.push(key); if (G.konami.length > 10) G.konami.shift();
    if (G.konami.join() === KONAMI.join()) { G.konami = []; findEgg('konami'); }
    if (key === '/' && G.chat) { e.preventDefault(); e.stopImmediatePropagation(); G.chat.focus(); return; }
    if (key === 'p') { if (!e.repeat) freecam(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.code === 'Backquote') { if (!e.repeat) { if (G.panel === 'inventory') closePanel(); else openPanel('inventory'); } e.preventDefault(); e.stopImmediatePropagation(); return; }   // (the key of the backpack in Roblox)
    if (key === 'i' || key === 'o') { zoomBy(key === 'i' ? -1 : 1); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (key === 'tab') { e.preventDefault(); $q('.oc-players').classList.toggle('closed'); return; }
    if (e.repeat && ['e', 'r', 'f', 'z', 'x', 'c', 'v', 'shift'].includes(key)) return;
    k[key] = true; G.auto.key(key);
    if (key === 'e' && !G.free.on) { if (G.panel && G.near) closePanel(); interact(); }
    if (key === 'r' && !G.panel) rollOnce();
    if (['z', 'x', 'c', 'v', 'f'].includes(key) && !G.panel) useMove(key);
    if (key === 'shift' && !G.player.fly && !G.touch && !G.free.on) setShiftLock(!G.shiftLock); else grabMouse();
    if ([' ', 'w', 'a', 's', 'd', 'e', 'r', 'f', 'q', 'z', 'x', 'c', 'v', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  on(window, 'keyup', e => { if (!G) return; const kk = e.key.toLowerCase(); k[kk] = false; if (kk === 'z' && G.holdPtr == null) { eqBeamRelease(); zRelease(); } }, true);
  on(window, 'blur', () => { for (const x in k) k[x] = false; if (G && G.player && G.player.blocking) setBlock(false); eqBeamRelease(); zRelease(); });
  on(window, 'mousemove', e => { if (G) G.mouse = { x: e.clientX, y: e.clientY }; });
  on(document, 'mouseleave', () => { if (G) G.mouse = null; });
  // The camera turns as fast as the mouse moves: hold the right button (the cursor hides while you do), or drag with
  // the left one. Shift Lock and first person hold the mouse in the middle of the screen, like Roblox (grabMouse).
  let dragging = false;
  on(cvs, 'mousedown', e => {
    if (!G.playing) return;
    G.lockFree = false;
    // ____X____'s aura: the right button also raises the shield, like Minecraft (the camera still turns while you hold it)
    if (e.button === 2) { dragging = true; G.turning = true; if (xMoveOf('shield') && !G.panel && !G.free.on) setBlock(true); }
    grabMouse();
    if (e.button === 0) { if ((G.moves || []).some(m => m.key === 'm1') && !G.panel && !G.free.on) { useMove('m1'); return; } dragging = true; }
  });
  on(window, 'mouseup', e => { dragging = false; G.turning = false; if (e.button === 2 && G.shieldPtr == null && G.player && G.player.blocking) setBlock(false); if (!wantsMouse()) dropMouse(); });
  on(window, 'mousemove', e => {
    if (!G.playing || (G.panel && !G.turning) || ringOpen() || over()) return;
    const held = document.pointerLockElement === cvs;
    if (!(dragging || G.shiftLock || firstPerson() || held)) return;
    if (firstPerson() && !dragging && !held && !G.shiftLock) return;
    if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return;   // (Windows sometimes reports one huge jump)
    G.turn.mouse(e, CAM_SENS * (G.save.settings.sens || 1));
  });
  // Lost the mouse without letting go of it ourselves: that was Esc, so Shift Lock is off. Switching to another window
  // leaves it on, and the next click or key takes the mouse back.
  on(document, 'pointerlockchange', () => {
    if (!G) return;
    if (document.pointerLockElement === cvs) { if (!wantsMouse()) dropMouse(); return; }   // (it came after the button was let go)
    if (now() - (G.lockDrop || 0) < 600 || !document.hasFocus() || over()) return;
    if (G.shiftLock && !G.free.on) setShiftLock(false); else G.lockFree = true;
  });
  on(cvs, 'contextmenu', e => e.preventDefault());
  on(cvs, 'wheel', e => { zoomBy(Math.sign(e.deltaY)); e.preventDefault(); }, { passive: false });
  // touch: a joystick on the left, drag anywhere else to turn, pinch to zoom
  if (API().isMobile() || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0)) {
    G.touch = true;
    G.root.classList.add('oc-touch');
    ['.oc-joy', '.oc-jump', '.oc-act'].forEach(s => $q(s).classList.remove('hidden'));
    $q('.oc-players').classList.add('closed');
    const joy = $q('.oc-joy'), knob = joy.querySelector('.knob');
    let joyId = null, turnId = null, last = null, pinch = null;
    // (the fingers on the picture itself: the one on the joystick or a button is not part of a pinch)
    const free = e => [...e.touches].filter(t => t.target === cvs), apart = l => Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY), turns = t => { turnId = t.identifier; last = { x: t.clientX, y: t.clientY }; };
    const push = t => { const r = joy.getBoundingClientRect(); let dx = (t.clientX - r.left - r.width / 2) / (r.width / 2), dy = (t.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } G.input.joy = m < 0.12 ? { x: 0, y: 0 } : { x: dx, y: dy }; knob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`; };
    on(joy, 'touchstart', e => { const t = e.changedTouches[0]; joyId = t.identifier; push(t); e.preventDefault(); }, { passive: false });
    on(window, 'touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) push(t);
        else if (t.identifier === turnId && last) { const s = 0.022 * (G.save.settings.sens || 1); if (!pinch) G.turn.add((t.clientX - last.x) * s, (t.clientY - last.y) * s * 0.8); last = { x: t.clientX, y: t.clientY }; }
      }
      const l = pinch && !G.free.on && free(e); if (l && l.length > 1) { const z = Math.max(pinch.zoom, 3) * pinch.d / Math.max(20, apart(l)); G.cam.zoom = z < 3.5 ? 0 : Math.min(48, z); }
    }, { passive: true });
    on(cvs, 'touchstart', e => { const l = free(e); if (l.length > 1) pinch = { d: apart(l), zoom: G.cam.zoom }; else turns(e.changedTouches[0]); }, { passive: true });
    // (touchcancel: the phone took the fingers away, for a call or a swipe from the edge)
    const lift = e => {
      const l = free(e); for (const t of e.changedTouches) { if (t.identifier === joyId) { joyId = null; G.input.joy = { x: 0, y: 0 }; knob.style.transform = ''; } if (t.identifier === turnId) { turnId = null; last = null; } }
      if (l.length < 2) pinch = null; if (l.length === 1 && turnId === null) turns(l[0]);
    };
    on(window, 'touchend', lift); on(window, 'touchcancel', lift);
    for (const [s, key] of [['.oc-jump', ' '], ['.oc-down', 'q']]) {
      const b = $q(s); let off = 0; const up = () => { clearTimeout(off); off = setTimeout(() => { if (G) G.input.keys[key] = false; }, 90); };   // (a very short tap still counts)
      on(b, 'touchstart', e => { e.preventDefault(); clearTimeout(off); G.input.keys[key] = true; if (key === ' ' && G.player) { G.player.jumpWas = false; G.auto.key(key); } }, { passive: false }); on(b, 'touchend', up); on(b, 'touchcancel', up);
    }
    on($q('.oc-act'), 'click', () => interact());
    on($q('.oc-prompt'), 'click', () => interact());   // on phones the prompt itself is the button
  }
  // AFK: nothing pressed for 5 minutes
  const awake = () => { G.lastInput = now(); if (G.audio && G.audio.state !== 'running' && G.audio.state !== 'closed') G.audio.resume().catch(() => {}); if (G.afk) { G.afk = false; drawMyTag(); if (G.net) G.net.update({ afk: null }); } };
  ['keydown', 'mousedown', 'touchstart', 'touchend', 'wheel'].forEach(ev => on(window, ev, awake, { passive: true }));   // (touchend: only then does a phone let the sound go on after a call)
  G.lastInput = now();
  on($q('.oc-menu-btn'), 'click', () => $q('.oc-more').classList.toggle('hidden'));
  on($q('.oc-exit'), 'click', () => close());
  on($q('.oc-cmd-leave'), 'click', () => cmdLeaveAsk());
  on($q('.oc-title-exit'), 'click', () => close());
  on($q('.oc-play'), 'click', () => play());
  on($q('.oc-roll'), 'click', () => rollOnce());
  on($q('.oc-auto'), 'click', toggleAuto);
  on($q('.oc-quick'), 'click', toggleQuick);
  on($q('.oc-chat-btn'), 'click', () => G.chat && G.chat.focus());
  on($q('.oc-emote-btn'), 'click', toggleEmotes);
  on($q('.oc-free-btn'), 'click', e => { e.currentTarget.blur(); freecam(); });
  G.ring = createEmoteRing({ host: $q('.oc-hud'), corner: 3, touch: () => G.touch, onPick: e => { startEmote(e.id); grabMouse(); }, onClose: () => G.root.classList.remove('oc-ringed') });
  on(window, 'pointerdown', e => { if (G && ringOpen() && !(G.ring.has(e.target) || (e.target instanceof Element && e.target.closest('.oc-emote-btn')))) closeEmotes(); }, true);
  on($q('.oc-panel-x'), 'click', closePanel);
  on($q('.oc-panel'), 'click', e => { if (e.target.classList.contains('oc-panel')) closePanel(); });
  const beside = e => e.target.classList.contains('oc-panel'); on($q('.oc-panel'), 'mousedown', e => { if (e.button === 2 && beside(e)) dragging = G.turning = true; }); on($q('.oc-panel'), 'contextmenu', e => { if (beside(e)) e.preventDefault(); });   // (beside an open menu the right button still turns the camera)
  const abEl = $q('.oc-abilities'), moveOfBtn = b => b && shownMoves().find(m => m.key === b.dataset.move);
  // the shield button blocks for as long as it is held, by that finger (letting go of the joystick doesn't drop it)
  on(abEl, 'pointerdown', e => { const m = moveOfBtn(e.target.closest('[data-move]')); if (m && m.kind === 'shield') { e.preventDefault(); G.shieldPtr = e.pointerId; setBlock(true); } if (m && m.hold) { e.preventDefault(); G.holdPtr = e.pointerId; useMove(m.key); } });
  const shieldOff = e => { if (G && G.shieldPtr === e.pointerId) { G.shieldPtr = null; if (G.player && G.player.blocking) setBlock(false); } if (G && G.holdPtr === e.pointerId) { G.holdPtr = null; eqBeamRelease(); zRelease(); } };
  on(window, 'pointerup', shieldOff); on(window, 'pointercancel', shieldOff);
  on(abEl, 'click', e => { const b = e.target.closest('[data-move]'), m = moveOfBtn(b); if (b && !(m && (m.kind === 'shield' || m.hold))) useMove(b.dataset.move); });
  // potions: hover (or tap) one for what it does, and the + button shows them all
  const buffsEl = $q('.oc-buffs'), hideTip = () => { G.tipKey = null; $q('.oc-tip').classList.add('hidden'); };
  on(buffsEl, 'mouseover', e => { const c = e.target.closest('.oc-buff'); if (c && !G.touch) showBuffTip(c.dataset.k); });
  on(buffsEl, 'mouseleave', () => { if (!G.touch) hideTip(); });
  on(buffsEl, 'click', e => {
    if (e.target.closest('[data-more]')) { G.buffsOpen = !G.buffsOpen; hideTip(); updateHud(); return; }
    const c = e.target.closest('.oc-buff'); if (!c) return;
    if (G.tipKey === c.dataset.k) hideTip(); else showBuffTip(c.dataset.k);
  });
  const endOffer = () => { G.offer = null; $q('.oc-rt-actions').classList.add('hidden'); $q('.oc-rolltext').classList.add('hidden'); };
  on($q('[data-eq]'), 'click', () => { if (G.offer) equip(G.offer); endOffer(); });
  on($q('[data-skip]'), 'click', endOffer);
  G.root.querySelectorAll('[data-open]').forEach(b => on(b, 'click', () => { $q('.oc-more').classList.add('hidden'); openPanel(b.dataset.open); }));
}
// The mouse held in the middle of the screen, like Roblox: in Shift Lock, in first person, and while the right button
// turns the camera. Browsers only allow it soon after a click or a key, and Shift alone doesn't count, so when one says
// no, the next key or click asks again (and the loop does, now and then).
const over = () => document.body.classList.contains('ov-open');   // (Frixion's overlay is open: it has the keys and the mouse)
const wantsMouse = () => !!(G && G.playing && !G.touch && !G.panel && !ringOpen() && !G.cutting && !G.cine && !G.lockFree && (G.shiftLock || firstPerson() || G.turning || G.free.on) && !over());
function grabMouse() {
  if (!wantsMouse()) return;
  const cvs = $q('.oc-canvas');
  if (!cvs.requestPointerLock || document.pointerLockElement === cvs) return;
  try { const r = cvs.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
function dropMouse() { if (document.pointerLockElement) { G.lockDrop = now(); document.exitPointerLock(); } }
function setShiftLock(onOff) {
  G.shiftLock = onOff; G.lockFree = false;
  $q('.oc-lockmark').classList.toggle('hidden', !onOff);
  G.root.classList.toggle('oc-shiftlock', onOff);
  if (onOff) grabMouse(); else if (!wantsMouse()) dropMouse();
}
// Every frame: ask again when the mouse should be held and isn't. Where it can't be at all (an older version of the
// computer app), the camera keeps turning while the cursor is against the side of the screen, so you can still look around.
function mouseTick(dt, n) {
  if (!wantsMouse() || document.pointerLockElement === $q('.oc-canvas')) return;
  if (n > (G.lockTry || 0) && document.hasFocus()) { G.lockTry = n + 1200; grabMouse(); }
  if (G.shiftLock && G.mouse) { const w = G.w, side = G.mouse.x <= 3 ? 1 : G.mouse.x >= w - 4 ? -1 : 0; G.cam.yaw += side * dt * 2.8; }
}

// ---------------- title screen and joining ----------------
function showTitle() {
  $q('.oc-loading').classList.add('gone');
  setTimeout(() => G && $q('.oc-loading').classList.add('hidden'), 600);
  $q('.oc-title').classList.remove('hidden');
  G.titleCam = true;
  API().rtdb.ref('ocrng/roster').once('value').then(s => {
    if (!G) return;
    const n = s.numChildren();
    $q('.oc-online').textContent = n ? `${n} ${n === 1 ? 'player' : 'players'} in the lobby` : 'The lobby is empty.';
  }).catch(() => {});
}
function play() {
  if (G.playing) return;
  audio();
  if (G.touch) {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).then(() => { G && (G.wentFullscreen = true); return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); }).catch(() => {});
  }
  G.titleCam = false; G.playing = true;
  // take the mouse once and let go of it, while this click allows it: from then on Shift alone is enough for Shift Lock
  if (!G.touch) { const cvs = $q('.oc-canvas'); try { const r = cvs.requestPointerLock && cvs.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
  $q('.oc-title').classList.add('gone');
  setTimeout(() => G && $q('.oc-title').classList.add('hidden'), 500);
  $q('.oc-hud').classList.remove('hidden');
  G.pops = createPops(G.root, POPS); setTimeout(() => { if (G && G.pops) G.pops.enter(); });   // (the chat comes in with the rest)
  if (G.me.owner) $q('.oc-admin-btn').classList.remove('hidden');   // events and codes are the Frixion Owner's alone, not Co-Owners'
  G.cam.yaw = G.player.yaw + Math.PI;
  const api = API();
  G.chat = createChat({ host: $q('.oc-hud'), rtdb: api.rtdb, uid: G.me.uid, name: G.me.name, onMessage: (uid, name, text) => showBubble(uid, text), onCommand: chatCommand, touch: G.touch,
    welcome: `Welcome to Overcontrol RNG. ${G.touch ? 'Type' : 'Press / to chat, and type'} /help for commands.`,
    help: `/e and a name, like /e dance: emotes.${G.touch ? '' : ' The Period key shows them all.'} /freecam: fly around with the camera. /title: your titles. /clear: clear the chat.${G.touch ? '' : ' Press Tab for the player list.'}` });
  G.net = createNet(api.rtdb, api.firebase, G.me.uid, {
    // (people who were already here when you came in aren't announced: net.js says so with `already`)
    joined: (uid, d, already) => { named(uid, d); addOther(uid, d); if (!already) person(uid).then(x => G && G.chat && G.chat.system(`${x.name} joined the game.`, '#bdbdbd')); },
    changed: (uid, d) => { named(uid, d); updateOther(uid, d); },
    left: uid => { const o = G.others.get(uid); if (o) G.chat.system(`${(o.data && o.data.name) || uid} left the game.`, '#bdbdbd'); removeOther(uid); },
    pos: (uid, p) => { const o = G.others.get(uid); if (!o || ![p.r, p.t].every(Number.isFinite)) return; trackAdd(o, p); o.anim = p.a; o.hp = p.hp; o.bm = p.bm || null; o.bt = p.bt || null; o.gl = p.gl || 0; if (!o.placed) { o.pos.set(p.x, p.y, p.z); o.yaw = p.r; o.placed = true; } o.seen = now(); },
    posGone: uid => { const o = G.others.get(uid); if (o) { o.placed = false; o.track = null; } },
    hit: h => takeHit(h),
    fx: f => { if (!G) return; if (String(f.kind).startsWith('mc')) { mcFx(f, false); return; } if (/^eq(end|spin|clash|bolt|summon)$/.test(f.kind)) { eqFx(f); return; } if (f.kind === 'equinox') { remoteEquinox(f); return; } if (f.kind === 'death') { deathLine(f); return; } const fxo = castFx(G.scene, f); if (fxo) G.fxObjects.push(fxo); },
    announce: a => person(a.uid).then(x => { if (G) announce({ key: a.key, name: x.name }); }),
    world: w => { G.worldState = w; },
    raid: r => onRaid(r),
    xboss: v => G.xfight && guard(() => G.xfight.onState(v)),
    wiped: at => onWiped(at),
    gift: (g, done, key) => onGift(g, done, key),
    denied: () => {
      if (!G || G.netDenied) return;
      G.netDenied = true;
      toast(G.me.staff ? 'Multiplayer is off: the Realtime Database rules need an "ocrng" section. You can still play solo.' : 'The lobby is closed right now, so you\'re playing solo. Your progress still saves.', 'warn');
    },
  });
  G.xfight = createXFight({
    scene: G.scene, compile: g => G.renderer.compileAsync(g, G.camera, G.scene), net: G.net, uid: G.me.uid, arena: G.world.arena, walk: G.world.walk, land: G.world.land, solids: G.world.solids, floor: standAt,
    spawn: G.world.spawn, lunge: (x, y, z) => playLunge(Math.max(0, 1 - Math.hypot(x - G.player.pos.x, z - G.player.pos.z) / 90)),
    player: () => G.player, isDead: () => !!G.respawning, others: () => [...G.others.values()].filter(o => o.placed).map(o => ({ uid: o.uid, pos: o.pos })),
    hurtMe, addFx: f => G.fxObjects.push(f), sound, shake: k => { G.shake = Math.max(G.shake || 0, k); },
    chat: (text, color) => G.chat && G.chat.system(text, color), banner: (big, small) => bossBanner(big, small),
    busy: () => !!(G.crawler && !G.crawler.dying), onWin: xReward, onMobKill: m => { toast(`You defeated ${m.name}. ` + giveReward({ coins: m.gen ? 6000 : 1500 }), 'gold'); },
    loadNames: () => fetch(new URL('./nullnames.txt', import.meta.url)).then(r => r.text()),
    bots: () => (G.twins ? G.twins.list.map((b, i) => ({ i, pos: b.pos, dead: b.dead })).filter(b => !b.dead) : []), hurtBot: (i, d, src) => twinHurt(i, d, src),
    // where team null leaves you alone: The Edge (the tiny island out at sea), Limbo and every other room that isn't on the island
    safe: q => G.world.inLimbo(q) || !G.world.isHere(q) || Math.hypot(q.x - G.world.eggs.islet.pos.x, q.z - G.world.eggs.islet.pos.z) < 18,
  });
  // _________, the Commander: a fight on your own (see cmdfight.js) that only uses the database if an admin joins it
  G.cmd = createCmdFight({
    scene: G.scene, uid: G.me.uid, clock: srvNow, net: api.rtdb ? { ref: path => api.rtdb.ref(path) } : null,
    player: () => G.player, isDead: () => !!G.respawning, others: () => [...G.others.values()].filter(o => o.placed && !o.away).map(o => ({ uid: o.uid, pos: o.pos, act: o.act })),
    hurtMe, addFx: f => G.fxObjects.push(f), sound, shake: k => { G.shake = Math.max(G.shake || 0, k); },
    chat: (text, color) => G.chat && G.chat.system(text, color), banner: (big, small) => bossBanner(big, small),
    loadNames: () => fetch(new URL('./nullnames.txt', import.meta.url)).then(r => r.text()),
    onMobKill: m => { toast(`You defeated ${m.name}. ` + giveReward({ coins: m.gen ? 6000 : 1500 }), 'gold'); },
    onEnd: r => cmdEnded(r),
  });
  { const fx = G.net.fx; G.net.fx = f => { if (!cmdSolo()) fx(f); }; }   // alone with him, nothing you do goes out
  { const g = G, hit = g.net.hit; g.hitAt = new Map(); g.net.hit = (to, h) => { if (!h.ko) g.hitAt.set(to, now()); hit(to, h); }; }   // (who you hit, so only they can say you knocked them out)
  G.net.join({ name: G.me.name, aura: G.save.equipped, shirt: shirtColorFor(G.me.name), look: G.player.look, pvp: false, rolls: G.save.rolls, ...(G.save.title ? { title: G.save.title } : {}), ...(G.save.flags.totemSpent ? { tot: 1 } : {}) });
  G.music = G.audio ? createMusic(G.audio) : null;
  loadLunge();
  setTimeout(() => { if (G) sweepEquinox(); }, 6000);
  if (G.equinoxTaken) setTimeout(() => { if (G) toast('『EQUINOX』 is 1 in a trillion now. Yours became 『LEGACY EQUINOX』: it is in the Special tab of Aura Storage.', 'gold'); }, 4500);
  refreshToggles();
  updateHud();
  progress('none');
  if (G.batchResume) { toast(`${fmt(G.batchResume)} of your instant rolls were still waiting.`, 'gold'); const n = G.batchResume; G.batchResume = 0; queueBatch(n, 'Instant Rolls'); }
  askServer();
  G.slowTimer = setInterval(slowTick, 1000);
  if (isOwner()) toast('Owner: everything is in the Owner tabs of Aura Storage and the Inventory.', 'gold');
  sound('join');
}

// ---------------- the Join button (v4.92) ----------------
// To a friend, right beside them. A secret you haven't found stays one, and the climb up the mountain stays yours: then
// you start at the plaza, or at the foot of it.
async function follow(uid) {
  const g = G; let o = null;
  for (let i = 0; i < 100 && G === g && !((o = g.others.get(uid)) && (o.placed || (o.data && o.data.cmd))); i++) await sleep(100);
  if (G !== g) return;
  if (o && o.data && o.data.cmd) { toast(`${o.data.name || uid} is fighting _________ right now.`, 'warn'); return; }
  if (!o || !o.placed) { toast(`${(o && o.data && o.data.name) || uid} isn't in the game right now.`, 'warn'); return; }
  await sleep(500);   // (so you see the plaza before you leave it)
  if (G !== g || !g.others.get(uid) || g.respawning) return;
  const W = g.world, q = o.pos, name = (o.data && o.data.name) || uid, secret = Object.entries(W.eggs).some(([id, e]) => !g.save.eggs[id] && id !== 'summit' && inEgg(e, q, 6));
  if (!W.isHere(q) || secret) { toast(`${name} is in a place you haven't found yet.`, 'warn'); return; }
  const [fx, fy, fz] = W.trail[0], foot = new THREE.Vector3(fx, fy, fz);
  if (q.y > foot.y + 14 && Math.hypot(q.x - W.summit.x, q.z - W.summit.z) < 125) { teleportTo(besideSpot(foot, foot) || foot, `${name} is on the mountain. The trail starts here.`); }
  else {
    const spot = besideSpot(q, null, o.yaw);
    if (!spot) { toast(`${name} is out of reach right now.`, 'warn'); return; }
    teleportTo(spot, `You joined ${name}.`);
    g.player.yaw = Math.atan2(q.x - spot.x, q.z - spot.z); g.cam.yaw = g.player.yaw + Math.PI + 0.6;   // (a little from the side, so you see them both)
  }
  const api = API(); if (api.egg) api.egg('plusone');
}
const inEgg = (e, p, more = 0) => (e.box ? p.x > e.box.min.x - more && p.x < e.box.max.x + more && p.z > e.box.min.z - more && p.z < e.box.max.z + more && p.y > e.box.min.y - more && p.y < e.box.max.y + more
  : Math.hypot(p.x - e.pos.x, p.z - e.pos.z) < e.r + more && Math.abs(p.y - e.pos.y) < 4 + more);
// A free spot next to q: ground at about the same height with nothing in between. Under someone who flies, it's the ground.
function besideSpot(q, fallback, yaw = 0) {
  const W = G.world.walk, y0 = standAt(q.x, q.y + 1.5, q.z); if (y0 < -90) return fallback;
  for (const d of [5, 7, 3.5]) for (let i = 0; i < 8; i++) {
    const a = yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.785, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, y = standAt(x, y0 + 3, z);
    if (Math.abs(y - y0) > 2.6) continue;
    if (W.ray({ x: q.x, y: y0 + 3, z: q.z }, { x: (x - q.x) / d, y: 0, z: (z - q.z) / d }, d + 1) < d + 0.9) continue;
    return new THREE.Vector3(x, y + 0.1, z);
  }
  return new THREE.Vector3(q.x, y0 + 0.1, q.z);
}

// ---------------- other players ----------------
// Their name is the one on their account (script.js, personOf), not what their game says: anybody can send any name.
const people = new Map();
function person(uid) {
  if (G && uid === G.me.uid) return Promise.resolve({ name: G.me.name });
  if (!people.has(uid)) people.set(uid, soon(Promise.resolve(API().personOf ? API().personOf(uid) : null), 5000).catch(() => null).then(v => { if (!v) people.delete(uid); return v || { name: uid }; }).then(v => { if (v.name) names.set(uid, v.name); return v; }));
  return people.get(uid);
}
const names = new Map();
function named(uid, d) {
  d.name = names.get(uid) || uid;
  person(uid).then(x => { const o = G && G.others.get(uid); if (o && o.data && o.data.name !== x.name) { o.data.name = x.name; updateOther(uid, o.data); } });
}
// "Nova was crushed by The Crawler": their name, and only ways to die that the game has
const DEATHS = / (died|was (?:crushed|buried in sand|swept away|swallowed|blown away) by The Crawler|was (?:blown away|skewered|smashed|jousted|slain) by (?:____X____|_________)(?: using \[[A-Za-z ]{1,20}\])?|was slain by [\w ]{1,20})$/;
function deathLine(f) {
  const how = (DEATHS.exec(' ' + f.text) || [])[1] || 'died', clean = typeof window.applyMessageFilter === 'function' ? window.applyMessageFilter(how) : how;
  person(f.uid).then(x => { if (G && G.chat) G.chat.system(`${x.name} ${clean}`, '#ffffff'); });
}
function addOther(uid, d) {
  if (G.others.has(uid)) return updateOther(uid, d);
  const a = buildAvatar(d.name || uid, d.shirt || shirtColorFor(uid));
  a.root.visible = false;
  G.scene.add(a.root);
  const o = { uid, data: d, avatar: a, fx: null, key: null, pos: new THREE.Vector3(0, -50, 0), yaw: 0, track: null, placed: false, hp: 100 };
  G.others.set(uid, o);
  updateOther(uid, d);
}
function updateOther(uid, d) {
  const o = G.others.get(uid); if (!o) return addOther(uid, d);
  o.data = d;
  if (d.aura !== o.key) { if (o.fx) o.fx.dispose(); o.key = auraKey(d.aura || 'common').key; o.fx = new AuraFX(o.key, true); o.avatar.fxHolder.add(o.fx.group); }
  { const tt = o.fx && o.fx.group.getObjectByName('xtotem'); if (tt) tt.visible = !d.tot; }   // their totem is gone once it has saved them
  o.avatar.tag.userData.draw(d.name || uid, o.key, d.pvp ? (o.hp ?? 100) : null, { afk: d.afk });
  o.lastHp = o.hp;
  dressOther(o);
}
function removeOther(uid) {
  const o = G.others.get(uid); if (!o) return;
  eqRemoteGone(o);
  if (o.fx) o.fx.dispose(); G.scene.remove(o.avatar.root); o.avatar.dispose(); G.others.delete(uid);
  const b = G.bubbles.get(uid); if (b) { b.el.remove(); G.bubbles.delete(uid); }
}

// ---------------- the main loop ----------------
function loop(at) {   // at: the time this picture is for. (A clock read in here says when the computer got to it, up to 3 ms off.)
  if (!G) return;
  G.raf = requestAnimationFrame(loop);
  const raw = at && G.at ? Math.max(0, at - G.at) / 1000 : 0, dt = Math.min(0.05, raw), t = G.time = (G.time || 0) + raw, n = now(); G.at = at;
  adaptResolution(raw);
  const env = G.env, ws = G.worldState || {};
  const sn = srvNow(), time = timeOfDay(sn, ws), weather = weatherAt(sn, ws), jester = jesterHere(sn, ws);
  if (G.playing) {
    if (G.save) G.save.biomes[weather] = true;
    if (weather !== env.weather) announceWeather(weather, env.weather);
    if (jester && !env.jester) { G.chat && G.chat.system('[Server]: The Jester has arrived. His tent is to the east.', '#d6a8ff'); sound('jester'); }
    if (!jester && env.jester) G.chat && G.chat.system('[Server]: The Jester has left.', '#d6a8ff');
    if (time !== env.time) G.chat && G.chat.system(time === 'night' ? '[Server]: Night has fallen.' : '[Server]: The sun has risen.', time === 'night' ? '#9fb4ff' : '#ffe082');
  }
  env.time = time; env.weather = weather; env.jester = jester; env.progress = dayProgress(sn);
  if (G.free.on) { G.turn.tick(dt, G.free, FLOOR, ROOF); G.free.move(dt, G.input.keys, G.input.joy, !!(G.cine || (G.chat && G.chat.typing) || over())); } else G.turn.tick(dt, G.cam, -1.2, 1.35);
  if (G.playing && !G.portraitBlock) { movePlayer(dt); zTick(); updateOthers(dt, t); checkPlaces(); checkEggs(); updatePickups(dt, t); }
  mouseTick(dt, n);
  updateCamera(dt, t); if (!G.cine && !G.titleCam) freeView(dt); G.camera.updateMatrixWorld();   // (now, so chat bubbles are placed with this picture's camera)
  const p = G.player;
  p.avatar.root.position.copy(p.pos); p.avatar.root.position.y += p.lag;
  p.avatar.root.rotation.y = p.yaw;
  const big = G.effects.find(e => e.until > n && POTION[e.id] && POTION[e.id].size), want = p.sizeUntil > n ? p.sizeTo : big ? (POTION[big.id].size === 'min' ? 0.45 : 2.2) : 1; p.scale += (want - p.scale) * Math.min(1, dt * 4); p.avatar.root.scale.setScalar(p.scale);
  const tk = p.tpAt ? (n - p.tpAt) / 420 : 1;
  if (tk < 1) { const e = 1 - tk; p.avatar.root.scale.set(p.scale * (1 - 0.75 * e), p.scale * (1 + 1.4 * e), p.scale * (1 - 0.75 * e)); }
  p.fx && p.fx.update(dt, t); wings(p.avatar, dt);
  if (G.playing && !G.portraitBlock) eqTick(dt);   // (after the body and its suns are in place, or the beam starts where they were)
  G.world.update(dt, t, { ...env, weather: G.cmdColliders ? 'hell' : G.world.mood(p.pos) || env.weather, camPos: G.camera.position, player: G.free.focus(p.pos) });
  G.fxObjects = G.fxObjects.filter(f => guard(() => f.update(dt)));
  if (G.cine) G.cine.update(Math.min(0.25, raw));   // real time, so slow devices see it at the same pace as the music
  if (G.fishing) fishingTick(dt);
  if (G.crawler) guard(() => updateRaid(dt, t));
  if (G.xfight) guard(() => G.xfight.update(dt));
  if (G.cmd) G.cmd.update(dt);
  if (G.playing) {
    if (G.save.settings.auto && canAuto() && !G.rolling && !G.cutting && n >= G.nextRollAt) rollOnce();
    if (G.net && !cmdSolo()) G.net.sendPos({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.yaw, a: p.climb ? 2 : p.moving ? 1 : 0, hp: p.pvp ? p.hp : -1, ex: netExtras() });
    if ((G.hudTick = (G.hudTick || 0) + dt) > 0.25) { G.hudTick = 0; updateHud(); if (G.cmdColliders) renderBossBar(); }
    updateAbilityCds();
    const b = buffs();
    $q('.oc-roll-cd').style.transform = `scaleX(${G.rolling ? 1 : Math.max(0, Math.min(1, (G.nextRollAt - n) / (ROLL_COOLDOWN_MS / b.speed)))})`;
    updateBubbles();
  }
  if ((G.zalgoTick = (G.zalgoTick || 0) + dt) > 0.15) { G.zalgoTick = 0; G.root.querySelectorAll('.oc-tier.t-null').forEach(el => { el.textContent = zalgo('null'); }); }
  if (!G.cine && weather !== G.filterFor) { G.filterFor = weather; G.renderer.domElement.style.filter = weather === 'null' ? 'grayscale(.85) contrast(1.15)' : ''; }
  G.renderer.render(G.scene, G.camera);
}
// A slow computer or phone draws fewer pixels until the game runs smoothly, and goes back up when there is room. If a
// step down doesn't help, the screen is just capped (a 30 Hz phone), so it goes back and stops trying.
function adaptResolution(raw) {
  if (!G.playing || raw > 0.5 || document.hidden) return;
  const a = G.adapt || (G.adapt = { t: 0, n: 0, low: 0, tried: null, stuck: false, hold: 0 });
  a.t += raw; a.n++;
  if (a.t < 2) return;
  const fps = a.n / a.t, r = G.renderer, pr = r.getPixelRatio(), n = now();
  a.t = 0; a.n = 0;
  const max = maxRatio(G.quality), z = window.uiZoom || 1, low = G.quality === 'lowest' ? max * 0.7 : onPhone() ? Math.min(1.25, max * 0.6) : 0.75 * z;
  const set = v => { r.setPixelRatio(v); r.setSize(G.w, G.h, false); };
  if (a.tried) { if (fps < a.tried.fps * 1.12) { a.stuck = true; set(a.tried.pr); } a.tried = null; return; }
  if (fps < 40 && !a.stuck && pr > low) { if (++a.low >= 2) { a.low = 0; a.tried = { fps, pr }; a.hold = n + 20000; set(Math.max(low, pr * 0.82)); } return; }
  a.low = 0;
  if (fps > 57 && pr < max && n > a.hold) set(Math.min(max, pr * 1.1));
}
// Once a second: music, play time, the player list, the new day.
function slowTick() {
  if (!G || !G.playing) return;
  G.fit();
  G.save.stats.playSecs++;
  { const t = Date.now(); if (G.tickAt && t - G.tickAt > 10000) G.looked = false; G.tickAt = t; }   // (the computer slept: see saveNow)
  checkDay();
  pickMusic();
  renderPlayers();
  if (G.net && Math.abs((G.lastRollsSent || 0) - G.save.rolls) >= 25) { G.lastRollsSent = G.save.rolls; G.net.update({ rolls: G.save.rolls }); }
  if (Date.now() > G.askAt && ((G.save.late && usedUp(G.save)) || (G.board && G.board.failed))) askServer();
  if (G.raid) renderRaidBar();
  if (G.player.raidHp < 100 && !G.respawning && now() - (G.player.lastHurt || 0) > 4000) G.player.raidHp = Math.min(100, G.player.raidHp + 5);
  { const p = G.player, n = now();   // the golden apple: Regeneration, and golden hearts that wear off after 2 minutes
    if ((p.regenUntil || 0) > n) { p.hp = Math.min(100, p.hp + 5); if (p.raidHp !== undefined) p.raidHp = Math.min(100, p.raidHp + 5); if (p.pvp) drawMyTag(); }
    if (p.absorb && n > (p.absorbUntil || 0)) p.absorb = 0;
    if (p.absorb || (p.regenUntil || 0) > n - 1500) renderBossBar(); }
  if (G.crawler) renderAbilities();   // the Punch button comes and goes by the Pit (nothing is rebuilt unless it does)
  dressMe(); G.others.forEach(dressOther);
  // AFK after 5 minutes of nothing, like Roblox; a secret after 10
  const idle = now() - (G.lastInput || now());
  if (idle > 300000 && !G.afk) { G.afk = true; drawMyTag(); if (G.net) G.net.update({ afk: true }); }
  if (idle > 600000) findEgg('afk');
  if ((G.achTick = (G.achTick || 0) + 1) >= 4) { G.achTick = 0; checkAchievements(); }
  maybeStartRaid();
  if (G.xfight) G.xfight.tryScheduled();
  // watching someone else's fight with _________: it's over when they leave it (or the game)
  if (G.cmd && G.cmd.mode === 'guest' && G.cmdColliders) { const h = G.net && G.net.roster[G.cmd.id]; if (!h || h.cmd !== G.cmd.id) cmdLeave('The fight is over.'); }
}

function movePlayer(dt) {
  const p = G.player, { keys: k, joy: j } = G.auto.on ? G.auto.hold(dt, G.cam.yaw) : G.free.on ? REST : G.input, n = now(), from = WAS.copy(p.pos);
  { const e = Math.exp(-dt * 18), c = Math.exp(-dt * 14); p.lag *= e; p.camLag *= c; }
  const jumpPress = !!k[' '] && !p.jumpWas; p.jumpWas = !!k[' '];
  if (p.emote && (n > p.emoteUntil || k[' '] || p.xdive || p.joust || p.emace || p.glide)) endEmote();
  if (ringOpen() && (G.fishing || G.cutting || G.cine || G.lockOn)) closeEmotes(false);
  if (p.xdive) {
    diveTick(dt); p.lie = 0; if (!p.noclip) collide(p, from);
    if (p.xdive && (p.xdive.land || (p.xdive.stage >= 101 && p.onGround))) spearmaceHit(p.xdive);
    p.avatar.animate(dt, 0, true, null, null, { kind: p.xdive && p.xdive.stage === 100 ? 'lunge' : 'raise' });
    p.avatar.body.position.z = 0; keepInArena(p);
    return;
  }
  // the _________ aura in the air: the elytra spear, the elytra mace, or gliding
  if (p.joust || p.emace || p.glide) { flyTick(dt, jumpPress); return; }
  eatTick();
  let fx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + j.x;
  let fz = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0) + j.y;
  if (G.fishing || (G.chat && G.chat.typing && !G.auto.on) || G.cine) { fx = 0; fz = 0; }   // (an open menu doesn't stop you)
  const m = Math.min(1, Math.hypot(fx, fz));
  const yaw = G.cam.yaw;
  const dirX = fx * Math.cos(yaw) + fz * Math.sin(yaw), dirZ = -fx * Math.sin(yaw) + fz * Math.cos(yaw);
  const flying = !!(p.fly || p.flyUntil > n || p.flyToggle);
  if (G.touch && (flying || G.free.on) !== !!G.downShown) { G.downShown = flying || G.free.on; $q('.oc-down').classList.toggle('hidden', !G.downShown); G.input.keys.q = false; }
  wetTick(p, n, flying);
  const speed = WALK * (flying ? 2.2 : p.swim ? 0.62 : p.wade ? 0.75 : 1) * (p.blocking ? 0.35 : 1) * (p.eating ? 0.45 : 1) * (G.eqBeam ? 0.45 : 1);
  if (m > 0.05) { const len = Math.hypot(dirX, dirZ) || 1; p.vel.x = dirX / len * speed * m; p.vel.z = dirZ / len * speed * m; }
  else { p.vel.x = 0; p.vel.z = 0; }
  const want = G.shiftLock || firstPerson() ? yaw + Math.PI : m > 0.05 ? Math.atan2(p.vel.x, p.vel.z) : p.yaw;
  let d = want - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.held = G.shiftLock || firstPerson() ? Math.min(1, (p.held || 0) + dt * 8) : 0; p.yaw += d * Math.max(p.held, 1 - Math.exp(-dt * 38));   // (Shift Lock: turned in at once, then exactly with the camera)
  p.moving = m > 0.05;
  if (p.moving && p.emote) endEmote();
  if (p.knock) { p.vel.x += p.knock.x; p.vel.z += p.knock.z; p.knock.x *= Math.pow(0.02, dt); p.knock.z *= Math.pow(0.02, dt); if (Math.hypot(p.knock.x, p.knock.z) < 0.5) p.knock = null; }
  if (p.dash) { p.vel.x += p.dash.x; p.vel.z += p.dash.z; p.dash.t -= dt; if (p.dash.t <= 0) { if (p.dash.air && !p.onGround) p.carry = { x: p.dash.x * 0.6, z: p.dash.z * 0.6 }; p.dash = null; } }
  // a lunge from the air keeps going until you land, like Minecraft: the speed carries
  if (p.carry) { p.vel.x += p.carry.x; p.vel.z += p.carry.z; const kk = Math.pow(0.45, dt); p.carry.x *= kk; p.carry.z *= kk; if (p.onGround || Math.hypot(p.carry.x, p.carry.z) < 1) p.carry = null; }
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  if (flying) {
    p.vel.y = ((k[' '] ? 1 : 0) - (k.q ? 1 : 0)) * speed;
    p.pos.y += p.vel.y * dt;
  } else if (p.climb) {
    p.vel.y = 15; p.pos.y += p.vel.y * dt;
  } else if (p.swim) {
    // floating with your shoulders out, bobbing a little; from high up you go under first
    p.vel.y += ((p.wl - 3.3 + Math.sin(n / 520) * 0.1 - p.pos.y) * 14 - p.vel.y * 3.4) * dt;
    if (p.vel.y < -14) p.vel.y += (-14 - p.vel.y) * (1 - Math.exp(-9 * dt));
    if (k[' '] && p.pos.y > p.wl - 4.2) { p.vel.y = 30; p.swim = false; p.leapt = n + 350; sound('jump'); drops(p.pos.x, p.wl, p.pos.z, { n: 8, up: 7, out: 3 }); }
    p.pos.y += p.vel.y * dt;
  } else {
    if (k[' '] && (p.onGround || (p.airT < 0.08 && p.vel.y <= 0))) { p.vel.y = JUMP; p.onGround = false; p.airT = 1; sound('jump'); }   // (a moment off the edge still counts)
    else if (jumpPress && !p.onGround && p.ely && cmdAura()) startGlide();   // jump again in the air: the elytra opens
    p.vel.y -= GRAVITY * dt;
    p.pos.y += p.vel.y * dt;
  }
  const fast = p.vel.y;
  if (!p.noclip) { collide(p, from, flying); if (!flying) G.world.walk.unjam(p, dt, p.onGround || p.swim || !!p.climb, R, H, JUMP, GRAVITY); }
  // in the water, against the bank, a cliff or the dock: up you climb
  // (also on from a low ledge you just climbed onto)
  if (p.swim || p.wet) { p.wetAt = n; p.wetWl = p.wl; }
  if (!flying && m > 0.05 && p.bumped && (p.climb ? p.pos.y < p.climb.top : n - (p.wetAt || 0) < 1200 && p.pos.y < p.wetWl + 2.5)) p.climb = { top: p.climb ? p.climb.top : p.wetWl + 18, until: n + 150 };
  else if (p.climb && (flying || p.onGround || n > p.climb.until)) p.climb = null;
  keepInArena(p);
  p.apex = p.onGround || p.swim ? p.pos.y : Math.max(p.apex ?? p.pos.y, p.pos.y);   // where this fall started, for the mace
  p.airT = p.onGround || p.swim || p.climb ? 0 : p.airT + dt;
  if (p.onGround && fast < -30) drops(p.pos.x, p.pos.y + 0.2, p.pos.z, { n: 9, color: '#e9dfc8', size: 0.9, up: 2.5, out: 7, fall: 5, life: 0.5, opacity: 0.45 });
  outOfBounds(p, dt);
  xShieldUp(p.avatar, !!p.blocking);
  p.avatar.animate(dt, Math.hypot(p.vel.x, p.vel.z), p.airT > 0.05 && !flying, p.emote, p.climb ? 'climb' : p.swim ? 'swim' : floats(G.save.equipped) ? 'float' : null, xAct(p));
  getUp(p, dt);
}
const WAS = new THREE.Vector3(), AT = { x: 0, y: 0, z: 0 }, PRE = { x: 0, y: 0, z: 0 };
// How high the water is at (x, z) near height y, or null: the sea, the lake, the river, and the pools up the mountain.
function waterLevel(x, y, z) {
  if (!G.world.isHere({ x, z })) return null;
  for (const w of G.world.pools) if (Math.hypot(x - w.x, z - w.z) < w.R && Math.abs(y - w.y) < 9) return w.y;
  return G.world.waterAt(x, z);
}
// In deep water you swim, in shallow water you walk a little slower. Going in and swimming make drops and ripples.
function wetTick(p, n, flying) {
  const x = p.pos.x, z = p.pos.z, wl = flying ? null : waterLevel(x, p.pos.y, z), was = p.swim, y0 = p.wetY ?? p.pos.y;
  const deep = wl !== null && n > (p.leapt || 0) && G.world.walk.floor(x, p.pos.y + 0.05, z, R) < wl - 3.4;
  p.wl = wl; p.swim = deep && !p.climb && p.pos.y < wl - (was ? 1.2 : 2.6); p.wetY = p.pos.y;
  p.wet = !p.swim && wl !== null && p.onGround && wl - p.pos.y > 0.4; p.wade = p.wet && wl - p.pos.y > 1.5;
  if (wl !== null && y0 > wl && p.pos.y <= wl && p.vel.y < -10) { const v = Math.min(1, -p.vel.y / 50); sound('splash'); drops(x, wl, z, { n: 10 + Math.round(v * 16), up: 9 + v * 13, out: 3 + v * 5 }); ripple(x, wl, z, 4 + v * 5, 0.9); }
  if ((p.swim || (p.wade && p.moving)) && n > (p.ripT || 0)) { p.ripT = n + (p.moving ? 420 : 1300); ripple(x, wl, z, p.moving ? 3.2 : 2.4, p.moving ? 1 : 1.8); }
}
// The chasm in the cave, the current far out at sea, and the bottom of everything.
function outOfBounds(p, dt) {
  const W = G.world, pit = W.pit;
  if (p.pos.x > pit.min.x && p.pos.x < pit.max.x && p.pos.z > pit.min.z && p.pos.z < pit.max.z && p.pos.y < pit.max.y) { p.pos.copy(pit.back); p.vel.set(0, 0, 0); toast('You fell into the dark. Back to the corridor.'); }
  if (W.isHere(p.pos)) {
    if (p.onGround && !p.wade && !p.climb) (G.safe || (G.safe = new THREE.Vector3())).copy(p.pos);   // the last dry place you stood on
    const ox = Math.max(0, EDGE.x0 - p.pos.x) + Math.min(0, EDGE.x1 - p.pos.x), oz = Math.max(0, EDGE.z0 - p.pos.z) + Math.min(0, EDGE.z1 - p.pos.z);
    if (ox || oz) {
      if (p.swim) { const k = Math.min(1, dt * 1.1); p.pos.x += ox * k; p.pos.z += oz * k; }
      if (Math.hypot(ox, oz) > 40 && p.pos.y < 0) { p.pos.copy(G.safe || W.spawn); p.vel.set(0, 0, 0); p.climb = null; toast('The current carried you back to land.'); }
    }
  }
  if (p.pos.y < -60) { p.pos.copy(W.spawn); p.vel.set(0, 0, 0); toast('You fell out of the world. Back to spawn.'); }
}
// Drops of water (or dust) flying off from one spot, and a ring spreading on the water.
let RING = null;
function drops(x, y, z, { n = 10, color = '#eaf6ff', size = 0.42, up = 9, out = 4, fall = 34, life = 0.75, opacity = 0.9 } = {}) {
  if (!G || !G.scene) return;
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), V = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, o = out * (0.4 + Math.random() * 0.6); P[i * 3] = x + Math.cos(a) * 0.6; P[i * 3 + 1] = y; P[i * 3 + 2] = z + Math.sin(a) * 0.6; V.push([Math.cos(a) * o, up * (0.4 + Math.random() * 0.6), Math.sin(a) * o]); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color, size, transparent: true, depthWrite: false, opacity })); m.frustumCulled = false; G.scene.add(m);
  let t = 0;
  G.fxObjects.push({ update(dt) {
    t += dt;
    if (t >= life) { m.parent && m.parent.remove(m); g.dispose(); m.material.dispose(); return false; }
    for (let i = 0; i < n; i++) { const v = V[i]; v[1] -= fall * dt; P[i * 3] += v[0] * dt; P[i * 3 + 1] = Math.max(y - 0.1, P[i * 3 + 1] + v[1] * dt); P[i * 3 + 2] += v[2] * dt; }
    g.attributes.position.needsUpdate = true; m.material.opacity = opacity * Math.min(1, (life - t) / life * 1.6);
    return true;
  } });
}
function ripple(x, y, z, r, life) {
  if (!G || !G.scene) return;
  RING = RING || new THREE.RingGeometry(0.88, 1, 26);
  const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, opacity: 0.5 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.06, z); m.renderOrder = 3; G.scene.add(m);
  let t = 0;
  G.fxObjects.push({ update(dt) { t += dt; const k = t / life; if (k >= 1) { m.parent && m.parent.remove(m); m.material.dispose(); return false; } m.scale.setScalar(0.8 + (r - 0.8) * (1 - (1 - k) * (1 - k))); m.material.opacity = 0.5 * (1 - k); return true; } });
}
// ---------------- walking by itself, for HELLDIVE (auto.js, window.FxGame) ----------------
// The numbers movePlayer uses, and who it must not disturb: a key, a fight, dying, flying, fishing and a cutscene end it.
const SPARE = [];   // (secrets it keeps away from, so that it finds none by accident: the easter eggs, unless the way goes right there)
const BODY = {
  R, H, STEP, JUMP, air: 0, fall: 90, deep: 3.4, float: 3.3, gravity: () => GRAVITY, speed: () => WALK, walk: () => G.world.walk, water: waterLevel,
  me: () => { const p = G.player; BODY.now.pos = p.pos; BODY.now.ground = p.onGround; BODY.now.vy = p.vel.y; BODY.now.swim = !!(p.swim || p.climb); return BODY.now; }, now: {},
  world: () => (G.cmdColliders ? 'fight' : G.world.isHere(G.player.pos) ? 'island' : 'room'),
  cost: (x, y, z) => { for (const e of SPARE) if (e.box ? x > e.box.min.x && x < e.box.max.x && z > e.box.min.z && z < e.box.max.z : Math.hypot(x - e.pos.x, z - e.pos.z) < e.r + 1.5 && Math.abs(y - e.pos.y) < e.r + 5) return e.shut ? Infinity : 5; return 1; },
  keys: () => { const { keys: k, joy: j } = G.input; return !!(k.w || k.a || k.s || k.d || k[' '] || k.arrowup || k.arrowdown || k.arrowleft || k.arrowright || j.x || j.y); },
  rest: () => !!G.cine,
  // up and down the mountain by its trail, which takes the search far less than the whole mountain
  road(p, goal) {
    const T = G.world.trail, at = q => { let b = -1, d = 30; if (q.y > 16) T.forEach((t, i) => { const e = Math.hypot(t[0] - q.x, t[2] - q.z) + Math.abs(t[1] - q.y) * 1.5; if (e < d) { d = e; b = i; } }); return b; }, a = at(p), b = at(goal), l = []; if (a < 0 && b < 0) return l;
    const from = Math.max(0, a), to = Math.max(0, b), s = Math.sign(to - from), put = i => l.push({ x: T[i][0], y: T[i][1], z: T[i][2] }); if (a < 0) put(0); for (let i = from + s * 6; s && (to - i) * s > 3; i += s * 6) put(i); if (b < 0) put(0); return l;
  },
  off: () => {
    const p = G.player, n = now(); if (G.respawning) return 'The character died.'; if (G.free.on) return 'Freecam is on.'; if (G.fishing) return 'The character is fishing.';
    if (p.fly || p.flyUntil > n || p.flyToggle || p.glide || p.joust || p.emace || p.xdive) return 'The character is flying.'; if (p.knock || (p.pvp && p.hp < G.autoHp) || p.raidHp < G.autoRaid) return 'A fight started.'; return '';
  },
};
const fxPlaces = () => {
  const W = G.world, P = W.places, c = W.parkour, list = [], n = (x, z, y = 40) => ({ x, y: W.walk.floor(x, y, z, R), z });
  const add = (id, name, to, words, about, pos, o) => { list.push({ id, name, to, words, about, pos, ...o }); }, at = (id, name, to, words, about, o) => { if (P[id] && placeActive(id)) add(id, name, to, words, about, P[id].pos, { near: 1.2, reach: P[id].r * 0.8, ...o }); };
  if (!W.isHere(G.player.pos) || G.cmdColliders) return list;   // (from a room that is nowhere you can't walk anywhere)
  add('obby', 'Sky Parkour', 'the Sky Parkour', 'obby parkour obstacle course jumping course jump islands', 'Floating islands to jump up, south-west of the plaza. The top gives 30% more luck for a minute.', c.ground, { near: 2, course: () => { const was = G.save.lastObby || 0, early = now() - was < 180000; return { ...c, tries: 5, done: () => (G.save.lastObby || 0) !== was, says: early ? 'Reached the top of the Sky Parkour. It gives its luck once every 3 minutes' : 'Finished the Sky Parkour' }; } });
  add('plaza', 'Plaza', 'the plaza', 'spawn start middle center town home square', 'The middle of the island, where everybody starts.', W.spawn, { near: 2 });
  add('fountain', 'Fountain', 'the fountain', 'crystal water statue', 'The fountain with the big crystal on the plaza.', n(0, -8, 6), { near: 1.5 });
  at('questboard', 'Quest Board', 'the Quest Board', 'quests daily quests missions tasks board', 'The daily quests, on the plaza.');
  at('mari', 'Mari', 'Mari', 'potions potion shop gear shop merchant store', 'Sells potions and gear, west of the plaza.'); at('jake', 'Jake', 'Jake', 'gears workshop craft crafting make gears gloves blacksmith', 'Makes gears in his workshop, north-west of the plaza.');
  at('nova', 'Nova', 'Nova', 'daily shop deals store new items', 'The Daily Shop, near the plaza.'); at('finn', 'Old Finn', 'Old Finn', 'fishing supplies rod rods bait', 'Sells fishing supplies at the dock.'); at('marlin', 'Marlin', 'Marlin', 'sell fish fish market fishmonger', 'Buys fish at the dock.');
  at('fish_dock', 'Dock', 'the dock', 'fish fishing spot pier lake', 'A fishing spot at the lake, south of the plaza.'); at('fish_lagoon', 'Sunset Lagoon', 'the Sunset Lagoon', 'fish fishing spot pier sea ocean', 'A fishing spot on the pier in the east.');
  at('fish_creek', 'Tower Creek', 'the Tower Creek', 'fish fishing spot river stream', 'A fishing spot by the creek in the west.'); at('fish_falls', 'Waterfall Pool', 'the Waterfall Pool', 'fish fishing spot falls waterfall', 'A fishing spot under the waterfall.');
  add('beach', 'Beach', 'the beach', 'sand sea ocean towels swim', 'The beach in the east.', n(266, 84), { near: 2 }); add('lake', 'Lake', 'the lake', 'water shore swim', 'The lake south of the plaza.', n(36, 104, 4), { near: 2.5, reach: 8 });
  at('jester', 'Jester', 'the Jester', 'clown merchant void coins', 'In his tent in the east, now.', { leaves: true }); add('tent', "Jester's Tent", "the Jester's tent", 'jester tent circus big top', 'The big tent in the east. The Jester is there for a while every 4 hours.', n(W.tentDoor.x, W.tentDoor.z), { near: 2.5 });
  at('stella', 'Stella', 'Stella', 'cauldron brewer brew brewing crafting potions make potions witch', 'Brews potions deep in the cave of the mountain.'); add('cave', 'Cave', 'the cave', 'cavern entrance mine', 'The way into the mountain, on its south side.', n(8, -101, 6), { near: 2 });
  add('mountain', 'Mountain', 'the mountain trail', 'mountain trail foot hill path climb', 'Where the trail up the mountain starts.', { x: W.trail[0][0], y: W.trail[0][1], z: W.trail[0][2] }, { near: 2.5 }); at('bell', 'Bell', 'the bell on the mountain', 'summit peak top of the mountain up the mountain bell ring', 'On top of the mountain. Ringing it gives more luck for 2 minutes.');
  at('portal_stella', 'Portal to Stella', 'the portal to Stella', 'portal teleport', 'The short way to Stella, next to the mountain.'); at('portal_back', 'Portal Outside', 'the portal outside', 'portal teleport back exit', 'The short way out of the cave.');
  add('tower', 'Tower', 'the tower', 'watchtower old tower stairs', 'The old tower in the west.', n(-182, 51, 14), { near: 2.5 }); add('graveyard', 'Graveyard', 'the graveyard', 'cemetery graves tombs', 'In the south-west.', n(-165.5, 175.5, 9), { near: 2.5 }); at('ghost', 'Ghost', 'the Ghost', 'spirit locket', 'In the graveyard, only at night.', { near: 2, leaves: true });
  at('jack', 'Jack', 'Jack', 'pumpkin tokens halloween', 'Trades pumpkin tokens at the graveyard, on Halloween.'); at('hex', 'Hex', 'Hex', 'halloween auras', 'Has Halloween auras at the graveyard, on Halloween.');
  add('pit', 'Pit', 'the Pit', 'arena raid crawler sand fight', 'The sand arena in the south-east.', n(168, 120, 6), { near: 3 }); add('camp', 'Camp', 'the camp', 'campfire tents fire', 'A campfire with tents in the west.', n(-147, -31, 12), { near: 2.5 });
  add('oak', 'Sky Oak', 'the Sky Oak', 'tree big tree treehouse oak deck', 'The giant tree south-east of the plaza, with a deck high up in it.', n(75, 86, 8), { near: 2.5 }); return list;
};
// (the boss: HELLDIVE may not say that it's beaten while this stands there)
const fxBoss = () => { const r = G.raid; return r && !r.dead && !r.gone && r.until > srvNow() && G.crawler ? `The boss ${RAID.name} is alive in the Pit: ${Math.max(0, Math.round(r.hp)).toLocaleString()} of ${r.max.toLocaleString()} health, ${fmtTime(r.until - srvNow())} left.` : ''; };
function fxNow() {
  const q = G.player.pos, far = p => Math.hypot(p.pos.x - q.x, p.pos.y - q.y, p.pos.z - q.z), l = fxPlaces().sort((a, b) => far(a) - far(b))[0], e = G.env, w = WEATHERS[e.weather], p = G.player, f = l ? far(l) : 0;
  const top = G.world.places.obby.pos; return [!l ? 'The character is not on the island.' : Math.hypot(top.x - q.x, top.y - q.y, top.z - q.z) < 9 ? 'The character is on top of the Sky Parkour.' : f < 8 ? `The character is at ${l.to}.` : `The nearest place is ${l.to}, ${Math.round(f)} studs away.`, `It is ${e.time === 'night' ? 'night' : 'day'}${w ? `, and the biome is ${w.name}` : ''}.${e.jester ? ' The Jester is here.' : ''}`, fxBoss(), p.pvp || p.raidHp < 100 ? `Health: ${Math.round(Math.max(0, p.pvp ? p.hp : p.raidHp))} of 100.` : ''].filter(Boolean).join('\n');
}
function helldive() {
  const g = G;
  g.unoffer = offerGame(g.auto, {
    name: 'Overcontrol RNG', at: () => G.player.pos, list: fxPlaces, now: fxNow, plays: isOwner,
    ready(goal) { if (G !== g || g.respawning) return 'The character died a moment ago.'; if (g.portraitBlock) return 'The phone has to be turned sideways first.'; if (!g.playing) play(); return ''; },
    go(pos) {
      if (G.fishing) stopFishing(); if (G.free.on) freecam(false); G.autoHp = G.player.hp; G.autoRaid = G.player.raidHp; SPARE.length = 0;
      for (const [id, e] of Object.entries(G.world.eggs)) { const at = e.pos || { x: (e.box.min.x + e.box.max.x) / 2, y: 0, z: (e.box.min.z + e.box.max.z) / 2 }, there = Math.hypot(at.x - pos.x, at.z - pos.z) < (e.r || 12) + 1; if (!there && (id === 'glitch' || !G.save.eggs[id])) SPARE.push({ ...e, pos: at, shut: id === 'glitch' }); }
    },
    use() { if (!G.near || G.near === 'freecam' || G.portraitBlock) return null; const pl = G.world.places[G.near]; if (G.panel) closePanel(); interact(); return { ok: pl.label }; },
  });
}
// Where you would land at (x, z) coming down from height y: the land, anything you can stand on, or the water.
function groundUnder(x, y, z) {
  const g = G.world.walk.floor(x, y, z), w = waterLevel(x, y, z);
  return w !== null && w > g && y >= w - 4.5 ? w : g > -90 ? g : -Infinity;
}
// Where someone stands at (x, z) coming down from height y: in deep water that's swimming, up to the shoulders.
function standAt(x, y, z) {
  const g = G.world.walk.floor(x, y, z), w = waterLevel(x, y, z);
  return w !== null && g < w - 3.3 ? w - 3.3 : g;
}
// From where you were to where you're going, in small steps: land on what is under you, stop at walls, walk up low steps
// and down them without leaving the ground (walk.js has the rules). p.lag is how far behind you're drawn, so a step up
// or down looks like a slope and not a jump.
function collide(p, from, air) {   // air: flying, so the ground only stops you and doesn't hold you
  if (Math.hypot(p.pos.x - from.x, p.pos.z - from.z) > 12 || Math.abs(p.pos.y - from.y) > 16) from.copy(p.pos);   // (an ender pearl or a teleport: nothing in between counts)
  const W = G.world.walk, dx = p.pos.x - from.x, dy = p.pos.y - from.y, dz = p.pos.z - from.z, stood = p.onGround;
  const n = Math.min(14, Math.max(1, Math.ceil(Math.max(Math.hypot(dx, dz) / 0.9, Math.abs(dy) / 1.2))));
  let ground = stood, head = false; p.bumped = false;
  AT.x = from.x; AT.y = from.y; AT.z = from.z;
  for (let i = 0; i < n; i++) {
    PRE.x = AT.x; PRE.y = AT.y; PRE.z = AT.z;
    if (!head || dy < 0) AT.y += dy / n;
    if (p.vel.y <= 0) { const g = W.floor(PRE.x, PRE.y + 0.05, PRE.z, R); if (AT.y <= g) { AT.y = g; p.vel.y = 0; ground = true; } }
    AT.x += dx / n; AT.z += dz / n;
    const r = W.slide(AT, PRE, { r: R, h: H, step: ground || p.swim || p.climb ? STEP : Math.max(1.25, -dy / n + 0.05), lift: ground || p.swim || !!p.climb || p.vel.y <= 0, rise: p.vel.y > 0 });
    if (r.head) { head = true; p.vel.y = 0; }
    if (r.wall) p.bumped = true;
    if (r.up > 0 && p.climb) { p.climb = null; p.vel.y = 0; }   // over the top
    const g = W.floor(AT.x, AT.y + 0.05, AT.z, R);
    if (AT.y < g || (p.vel.y <= 0 && (AT.y - g < 0.05 || (ground && !air && AT.y - g <= STEP)))) { AT.y = g; ground = true; if (p.vel.y < 0) p.vel.y = 0; } else ground = false;
  }
  p.pos.set(AT.x, AT.y, AT.z); p.onGround = ground;
  const rose = AT.y - from.y;
  if (ground && (stood || rose > 0.02) && Math.abs(rose) < 4.5) { p.lag -= rose; p.camLag -= rose; }
}

// The camera sits exactly where it should every frame (no drifting behind), like Roblox. Only the zoom eases.
// Zoom in steps like Roblox (wheel, or I and O). All the way in is first person.
const firstPerson = () => !!(G && G.cam && G.cam.zoom < 0.5 && !G.cine);
function zoomBy(step) {
  if (G.free.on) { G.free.wheel(step); return; }
  const c = G.cam;
  if (step < 0) c.zoom = c.zoom <= 4 ? 0 : Math.max(4, c.zoom - 3);
  else c.zoom = c.zoom < 0.5 ? 4 : Math.min(48, c.zoom + 3);
  if (c.zoom < 0.5 && step < 0) { G.lockFree = false; grabMouse(); }
  if (!wantsMouse()) dropMouse();
}
const floats = key => !!(key && auraKey(key).aura.float);
function updateCamera(dt, t) {
  const cam = G.camera;
  if (G.cine) { G.cine.camera(cam); return; }
  if (G.titleCam) {
    G.world.titleCam(cam, t);
    return;
  }
  const at = G.player.pos, p = { x: at.x, y: at.y + G.player.camLag, z: at.z }, c = G.cam, s = G.player.scale;
  c.dist += (c.zoom * Math.max(0.6, s) - c.dist) * Math.min(1, dt * 18);
  const lift = floats(G.save.equipped) ? 1.5 : 0;
  const dir = new THREE.Vector3(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch));
  // first person: the camera is your eyes, and you don't see your own body
  const fp = c.zoom < 0.5 && c.dist < 1;
  G.player.avatar.root.visible = !fp;
  $q('.oc-crosshair').classList.toggle('hidden', !fp);
  if (fp) { const eye = new THREE.Vector3(p.x, p.y + (4.65 + lift) * s, p.z); cam.position.copy(eye); cam.lookAt(eye.sub(dir)); return; }
  const target = new THREE.Vector3(p.x, p.y + (4.5 + lift) * s, p.z);
  // in Shift Lock: over your right shoulder, as far as there is room
  const walk = G.world.walk, side = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), room = G.shiftLock ? Math.min(1.75, Math.max(0, walk.ray(target, side, 2.4) - 0.6)) : 0;
  c.side = (c.side || 0) + (room - (c.side || 0)) * (1 - Math.exp(-dt * 16)); target.addScaledVector(side, c.side);
  // like Roblox, the camera slides in when a wall is between it and you, and back out when it's gone. c.gap is how much
  // nearer that is: a spring that starts gently and never swings past, quick on the way in. (After a teleport: at once.)
  const want = c.dist - walk.ray(target, dir, c.dist);
  if (!c.at || c.at.distanceToSquared(target) > 144) { c.at = new THREE.Vector3(); c.gap = want; c.run = 0; } c.at.copy(target);
  { const q = c.gap - want, w = q < 0 ? 40 : 14, e = Math.exp(-w * dt), k = (c.run + w * q) * dt; c.run = (c.run - w * k) * e; c.gap = Math.max(0, want + (q + k) * e); }
  cam.position.copy(target).addScaledVector(dir, Math.max(1.2, (c.see = c.dist - c.gap) - 0.35));
  // a little over the land (one height for every 4 studs, so this comes and goes softly) and never under water
  { const q = cam.position, w = waterLevel(q.x, q.y, q.z), g = G.world.ground(q.x, q.z) + 0.6 - q.y; c.up = (c.up || 0) + ((g > 0 && g < 1.5 ? g : 0) - (c.up || 0)) * (1 - Math.exp(-dt * 20)); q.y += c.up; if (w !== null && q.y < w + 0.5) q.y = w + 0.5; }
  cam.lookAt(target); if ((waterLevel(cam.position.x, cam.position.y - 2, cam.position.z) ?? -99) < cam.position.y - 2) clearView(cam, walk.ray, cam.position.distanceTo(target));
  if (G.shake && !shakeWanted()) G.shake = 0;
  if (G.shake > 0.01) { cam.position.x += (Math.random() - 0.5) * G.shake; cam.position.y += (Math.random() - 0.5) * G.shake; G.shake *= Math.pow(0.02, dt); }
}

// Their place comes 10 times a second, with the time it was sent. They are shown a little late, on the line between two
// places they really were at, so they go as evenly as on their own screen. (Their clock may be wrong: only its steps count.)
function trackAdd(o, p) {
  const L = o.track || (o.track = []), q = L[L.length - 1], w = performance.now() - p.t + 110;
  if (q && p.t <= q.t && q.t - p.t < 1500) return;
  if (q && (p.t < q.t || Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 30)) L.length = 0;   // (a teleport, or their clock was set back: there at once)
  else if (q && p.t - q.t > 260) L.push({ ...q, t: p.t - 100 });   // (they stood still, and nothing was sent)
  L.push({ t: p.t, x: p.x, y: p.y, z: p.z, r: p.r, a: p.a }); if (L.length > 12) L.shift();
  o.late = o.late === undefined || Math.abs(w - o.late) > 1500 ? w : o.late + (w - o.late) * (w > o.late ? 0.35 : 0.04);
}
function trackAt(o) {
  const L = o.track, t = performance.now() - o.late; while (L.length > 2 && L[1].t <= t) L.shift();
  const a = L[0], b = L[1] || a, k = b === a ? 0 : Math.max(0, Math.min(b.a ? 1 + 120 / (b.t - a.t) : 1, (t - a.t) / (b.t - a.t)));
  o.pos.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  o.yaw = a.r + Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r)) * Math.min(1, k);
}
function updateOthers(dt, t) {
  const lobby = (G.cmdColliders && G.cmd && G.cmd.id) || '';
  for (const o of G.others.values()) guard(() => updateOne(o, dt, t, lobby));
}
function updateOne(o, dt, t, lobby) {
  o.away = ((o.data && o.data.cmd) || '') !== lobby;   // in a fight with _________ that you're not in (or you're in one): not here
  const visible = o.placed && G.net && G.net.streaming && !o.away;
  o.avatar.root.visible = visible;
  if (!visible) return;
  const before = o.pos.clone();
  trackAt(o);
  o.avatar.root.position.copy(o.pos); o.avatar.root.rotation.y = o.yaw;
  // (their place comes 10 times a second, so how fast they go is evened out, or a run would flicker between walking and running)
  const sp = o.sp = (o.sp || 0) + (Math.min(60, before.distanceTo(o.pos) / Math.max(dt, 0.001)) - (o.sp || 0)) * (1 - Math.exp(-dt * 5));
  const aid = o.key ? auraKey(o.key).aura.id : '', xa = aid === 'xboss' || aid === 'commander', ca = aid === 'commander';
  if (xa !== !!o.avatar.xgear) { xGear(o.avatar, xa); if (xa) xHold(o.avatar, ca ? 'mace' : 'sword'); }
  o.blocking = xa && !!(o.data && o.data.blk); if (xa) xShieldUp(o.avatar, o.blocking);
  const gl = ca && o.gl ? o.gl - 1 : null;   // gliding, and how far they lean
  cmdGear(o.avatar, ca, ca && !!(o.data && o.data.ely), gl !== null ? (gl > 2.3 ? 0.25 : 1) : 0); wings(o.avatar, dt);
  if (gl !== null) { o.lean = o.lie ? o.lean + (gl - o.lean) * (1 - Math.exp(-dt * 12)) : gl; o.lie = Math.min(1, (o.lie || 0) + dt * 5); o.avatar.animate(dt, 0, false, null, 'still', xAct(o)); glidePose(o.avatar, o.lean * o.lie * (2 - o.lie)); }
  else {
    const w = waterLevel(o.pos.x, o.pos.y, o.pos.z), fl = G.world.walk.floor(o.pos.x, o.pos.y + 1, o.pos.z), swim = w !== null && fl < w - 3.3 && o.pos.y < w - 1.6 && !floats(o.key);
    if (swim && t > (o.ripT || 0) && o.pos.distanceTo(G.player.pos) < 90) { o.ripT = t + (o.anim ? 0.5 : 1.5); ripple(o.pos.x, w, o.pos.z, 3, 1.1); }
    o.avatar.animate(dt, o.anim ? Math.max(sp, 8) : 0, !swim && o.pos.y - fl > 1.4, o.data && o.data.emote, o.anim === 2 ? 'climb' : swim ? 'swim' : floats(o.key) ? 'float' : null, xa ? xAct(o) : null); getUp(o, dt);
  }
  if (o.fx) o.fx.update(dt, t);
  eqRemote(o, dt);
  if (o.data && o.data.pvp && o.hp !== o.lastHp) { o.lastHp = o.hp; o.avatar.tag.userData.draw(o.data.name || o.uid, o.key, o.hp < 0 ? 100 : o.hp, { afk: o.data.afk }); }
}

// ---------------- chat bubbles over heads, and chat commands ----------------
function showBubble(uid, text) {
  if (!G || !G.save.settings.bubbles) return;
  let b = G.bubbles.get(uid);
  if (!b) { const el = document.createElement('div'); el.className = 'oc-bubble'; $q('.oc-bubbles').appendChild(el); b = { el }; G.bubbles.set(uid, b); }
  b.el.textContent = text; b.until = now() + 7000;
}
function updateBubbles() {
  if (!G.bubbles.size) return;
  const v = new THREE.Vector3(), w = G.w, h = G.h, n = now();
  for (const [uid, b] of G.bubbles) {
    if (b.until < n) { b.el.remove(); G.bubbles.delete(uid); continue; }
    const av = (uid === G.me.uid ? G.player : G.others.get(uid) || {}).avatar;
    if (!av || !av.root.visible) { b.el.style.display = 'none'; continue; }
    v.copy(av.root.position); v.y += (av.tag.position.y + 1.3) * (uid === G.me.uid ? G.player.scale : 1);   // (over the name, however high that is)
    const dist = v.distanceTo(G.camera.position);
    v.project(G.camera);
    if (v.z > 1 || dist > 90) { b.el.style.display = 'none'; continue; }
    b.el.style.display = '';
    b.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
  }
}
function chatCommand(cmd, args) {
  if (cmd === 'e' || cmd === 'emote') {
    const plain = s => s.toLowerCase().replace(/\s+/g, ''), want = plain(args.join('')), list = myEmotes(), e = want && list.find(x => plain(x.name) === want);
    if (e) startEmote(e.id); else G.chat.system('Emotes: ' + list.map(x => '/e ' + x.name.toLowerCase()).join(', '), '#bdbdbd');
    return true;
  }
  if (cmd === 'dance' || cmd === 'wave') { startEmote(cmd); return true; }
  if (cmd === 'freecam' || cmd === 'unfreecam') { freecam(cmd === 'freecam' && !G.free.on); return true; }
  if (cmd === 'sol') { G.chat.system('[???]: The sun remembers every roll.', '#ffca28'); findEgg('solchat'); return true; }
  if (cmd === 'title') { G.chat.system(G.save.titles.length ? 'Your titles: ' + G.save.titles.join(', ') + '. Pick one in Settings, Miscellaneous.' : 'No titles yet. Achievements give them.', '#bdbdbd'); return true; }
  return false;
}

// ---------------- freecam: P, the button or /freecam (freecam.js) ----------------
const calmly = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
function freecam(want = !G.free.on) {
  const g = G; if (!g.playing || want === g.free.on) return;
  if (!want) { g.free.stop(); return; }
  if (g.cine || g.portraitBlock || g.lockOn) return;
  if (g.fishing) stopFishing(); if (g.player.blocking) setBlock(false); eqBeamRelease(); zRelease();
  g.free.start(g.camera, g.player.pos, firstPerson() ? 9 : 0);
}
function freeChanged(on) {
  const g = G; if (!g) return; if (g.chat && g.chat.typing) document.activeElement.blur(); g.turn.stop(); g.lockFree = false; g.root.classList.toggle('oc-free', on); $q('.oc-free-btn').setAttribute('aria-pressed', String(on)); $q('.oc-jump').textContent = on ? 'Up' : 'Jump';
  sound('click'); if (wantsMouse()) grabMouse(); else dropMouse();
}
const overWater = q => { const w = waterLevel(q.x, q.y, q.z); return w === null ? -1e9 : w + 0.5; };
function freeView(dt) {
  const g = G, p = g.player; if (!g.free.view(dt, g.camera, p.pos, overWater)) return;
  p.avatar.root.visible = true; $q('.oc-crosshair').classList.add('hidden');
  if (p.emote === 'wave' && !g.selfie && g.free.faces(dt, p.pos, p.yaw) && API().egg) { g.selfie = true; API().egg('selfie'); }
}

// ---------------- emotes: /e in the chat, or the ring (the . key, and a button on phones) ----------------
// the ones in your ring, in its order (Dance and Wave until you change it)
const ringOpen = () => !!(G && G.ring && G.ring.isOpen);
const myEmotes = () => { const w = G.player.worn; return (w ? w.look.emotes : FREE_EMOTES.map(e => e.id)).map(id => FREE_EMOTES.find(e => e.id === id) || w.items.get(id)).filter(e => e && (!e.group || e.group === 'emote')); };
// A looping one runs for 20 seconds, another one for its own length (a wave: 6 seconds). Moving or jumping ends it.
function startEmote(id) {
  const p = G.player, e = myEmotes().find(x => x.id === id); if (!e) return;
  const loops = e.move ? e.move.loop : id === 'dance'; if (p.emote === id && !loops) return;   // (it is on already, and goes to its end)
  p.emote = id; p.emoteUntil = now() + (loops ? 20 : e.move ? e.move.len : 6) * 1000; if (G.net) G.net.update({ emote: id });
  const b = G.world.places.bell.pos; if (id === 'dance' && Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 12 && Math.abs(p.pos.y - b.y) < 5) findEgg('summitdance');
}
function endEmote() { const p = G.player; p.emote = null; p.emoteUntil = 0; if (G.net) G.net.update({ emote: null }); }
function toggleEmotes() {
  if (ringOpen()) { closeEmotes(); return; }
  if (!G.playing || G.panel || G.fishing || G.cutting || G.cine || G.lockOn || G.portraitBlock) return;
  G.ring.open(myEmotes().map(e => ({ id: e.id, name: e.name, pic: e.move ? e.pic : picOf(e.id) }))); G.root.classList.add('oc-ringed'); dropMouse();
}
function closeEmotes(grab = true) { if (!ringOpen()) return; G.ring.close(); if (grab) grabMouse(); }   // (Shift Lock was on: it still is)

// ---------------- places you can talk to, and the secrets ----------------
function placeActive(id) {
  const side = G.save.quests.side, env = G.env;
  if (id === 'jester') return env.jester;
  if (id === 'ghost') return env.time === 'night';
  if (id === 'portal_stella' || id === 'portal_back') return side.stella === 'done';
  if (id === 'chest') return !G.save.chest;
  if (id.startsWith('card')) return side.cards && side.cards.state === 'active' && !(side.cards.found || []).includes(id);
  if (id === 'jack' || id === 'hex') return isHalloween();
  return true;
}
function checkPlaces() {
  const p = G.player.pos;
  let near = null;
  for (const [id, pl] of Object.entries(G.world.places)) {
    if (Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) >= pl.r || Math.abs(p.y - pl.pos.y) >= 4 || !placeActive(id)) continue;
    if (pl.auto) {
      if (id === 'obby') finishObby();
      if (id === 'jukebox_exit') teleportOnce(G.world.rooms.tower, 'Back at the tower.');
      if (id === 'limbo_exit') teleportOnce(G.world.rooms.limboDoor, 'You found your way back.');
      continue;
    }
    near = id; break;
  }
  if (G.free.on) near = 'freecam';
  if (near !== G.near) {
    G.near = near;
    const el = $q('.oc-prompt');
    el.classList.toggle('hidden', !near);
    if (near) el.innerHTML = G.free.on ? '<kbd>P</kbd><span>Leave Freecam</span>' : `<kbd>E</kbd><span>${esc(G.world.places[near].label)}</span>`;
    $q('.oc-act').classList.toggle('ready', !!near);
    if ((!near || G.free.on) && G.fishing) stopFishing();
  }
}
function interact() {
  if (G.free.on) { freecam(false); return; }
  if (!G.near || G.near === 'freecam' || G.portraitBlock) return;
  const id = G.near, pl = G.world.places[id];
  if (pl.spot) { if (G.fishing) reelPress(); else startFishing(pl.spot); return; }
  if (id === 'bell') return ringBell();
  if (id === 'portal_stella') return teleportTo(G.world.stellaCamp, 'The portal takes you to Stella.');
  if (id === 'portal_back') return teleportTo(G.world.caveMouth, 'Back outside the mountain.');
  if (id === 'chest') return openChest();
  if (id.startsWith('card')) return pickCard(id);
  if (id === 'questboard') return openPanel('quests');
  if (id === 'towerdoor') return teleportTo(G.world.rooms.jukebox, 'A little room under the tower. Music is playing.');
  if (id === 'limbodoor') {
    if (!G.save.keys.void) { toast('The black door is locked. Something from the deepest water might open it.', 'warn'); sound('hurt'); return; }
    return teleportTo(G.world.rooms.limbo, 'The Void Key turns. You are in Limbo. Rolls here can find Limbo auras.');
  }
  if (id === 'qblock') return hitQBlock();
  openPanel(id);
}
const EGGS = ['duck', 'cave', 'tower', 'glitch', 'sun', 'summit', 'crystal', 'graveyard', 'moonsun', 'konami', 'devpc',
  'duck2', 'duck3', 'duck4', 'ducks', 'islet', 'jukebox', 'limbo', 'qblock', 'bellringer', 'summitdance', 'boots', 'unlucky', 'solchat', 'afk'];
const EGG_INFO = {
  duck: ['the rubber duck', { coins: 500 }], cave: ['the Dev Room', { coins: 1500 }], tower: ['the top of the tower', { coins: 2500 }], glitch: ['the glitch', { void: 1 }],
  sun: ['the sun statue', { coins: 1000 }], summit: ['the top of the mountain', { potions: { fortune2: 1 } }], crystal: ['the hidden crystal room', { coins: 3000 }],
  graveyard: ['the graveyard at night', { potions: { zombie: 1 } }], moonsun: ['the sun asleep at night', { potions: { fortune1: 2 } }], konami: ['an old cheat code', { potions: { lucky: 5 } }],
  devpc: ['secret.exe', { coins: 1337 }],
  duck2: ['a duck in the creek', { coins: 500 }], duck3: ['a duck behind Mari\'s shop', { coins: 500 }], duck4: ['a duck on the tiny island', { coins: 500 }],
  ducks: ['the whole duck family', { void: 1, potions: { chest2: 1 } }], islet: ['the edge of the world', { coins: 2500 }], jukebox: ['the room under the tower', { potions: { chest1: 2 } }],
  limbo: ['Limbo', { potions: { chest3: 1 } }], qblock: ['the ? block', { coins: 777 }], bellringer: ['a very loud bell (10 rings)', { potions: { haste2: 2 } }],
  summitdance: ['a dance on top of the world', { potions: { fortune3: 1 } }], boots: ['ten old boots', { potions: { diver: 2 } }], unlucky: ['ten Commons in a row', { potions: { heavenly1: 1 } }],
  solchat: ['a word to the sun', { potions: { lucky: 7 } }], afk: ['a very long nap', { potions: { chest1: 1 } }],
};
const DUCKS = ['duck', 'duck2', 'duck3', 'duck4'];
function findEgg(id) {
  if (!G || G.save.eggs[id]) return;
  G.save.eggs[id] = true;
  const [name, reward] = EGG_INFO[id];
  const got = giveReward(reward);
  toast(`Secret found: ${name} (${Object.keys(G.save.eggs).filter(e => EGGS.includes(e)).length}/${EGGS.length}). ${got}`, 'gold');
  sound(DUCKS.includes(id) ? 'quack' : 'secret');
  addXp(100);
  markDirty();
  if (DUCKS.includes(id) && DUCKS.every(d => G.save.eggs[d])) setTimeout(() => findEgg('ducks'), 1200);
}
function checkEggs() {
  const p = G.player.pos, eggs = G.world.eggs;
  if (G.inNull && now() - G.nullAt > 2000 && p.distanceTo(G.world.nullRoom.spawn) > 150) G.inNull = false;   // out another way (a portal, dying): the glitch works again
  for (const [id, e] of Object.entries(eggs)) {
    if (e.night && G.env.time !== 'night') continue;
    if (!inEgg(e, p)) continue;
    if (id === 'glitch' && !G.inNull) { G.inNull = true; G.nullAt = now(); glitchTo(G.world.nullRoom.spawn, 'You slipped through a glitch.'); }
    if (id === 'sun' && G.env.time === 'night') findEgg('moonsun');
    findEgg(id);
  }
  if (G.inNull && p.distanceTo(G.world.nullRoom.portal) < 3.5) { G.inNull = false; glitchTo(G.world.spawn, 'Back to reality.'); }
}
// for the automatic exits: only once, until you have walked away
// Portals and doors: you stretch into a beam of your aura's colour and step out of another one.
function teleportOnce(where, msg) { if (G.lastGlitch && now() - G.lastGlitch < 1500) return; G.lastGlitch = now(); teleportTo(where, msg); }
function teleportTo(where, msg) {
  const p = G.player, f = { kind: 'tp', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), x2: +where.x.toFixed(2), y2: +where.y.toFixed(2), z2: +where.z.toFixed(2), c: auraKey(G.save.equipped).aura.c || '#ffffff', tier: 0 };
  const fx = castFx(G.scene, f); if (fx) G.fxObjects.push(fx);
  if (G.net) G.net.fx(f);
  sound('teleport');
  p.pos.copy(where); p.vel.set(0, 0, 0); p.tpAt = now();
  toast(msg);
}
function glitchToOnce(where, msg) { if (G.lastGlitch && now() - G.lastGlitch < 1500) return; G.lastGlitch = now(); glitchTo(where, msg); }
function glitchTo(where, msg) {
  const el = G.root;
  el.classList.add('oc-glitching');
  sound('glitch');
  setTimeout(() => { if (!G) return; G.player.pos.copy(where); G.player.vel.set(0, 0, 0); toast(msg); }, 250);
  setTimeout(() => el.classList.remove('oc-glitching'), 700);
}
// Rewards: { coins, f, void, potions: { id: n }, items: [id] } -> "+2 Lucky Potion, +500 coins"
function giveReward(r, label = true) {
  const out = [], b = buffs();
  if (r.coins) { const c = Math.round(r.coins * b.coin); G.save.coins += c; out.push(`+${short(c)} ${c === 1 ? 'coin' : 'coins'}`); }
  if (r.f) { G.save.f += r.f; out.push(`+${short(r.f)} F`); }
  if (r.void) { G.save.void += r.void; out.push(`+${short(r.void)} Void Coin${r.void > 1 ? 's' : ''}`); }
  for (const [id, n] of Object.entries(r.potions || {})) if (POTION[id]) { G.save.potions[id] = potionCount(id) + n; out.push(`+${short(n)} ${POTION[id].name}`); }
  for (const id of r.items || []) if (ITEM[id]) { G.save.items[id] = true; out.push(ITEM[id].name); }
  for (const id of r.gears || []) if (GEAR[id]) { G.save.gears[id] = (G.save.gears[id] || 0) + 1; out.push(GEAR[id].name); }
  let gotAura = false;
  for (const [key, n0] of Object.entries(r.auras || {})) {   // auras, mutated ones too ("xboss:prismatic")
    const a = auraKey(key), n = Math.max(1, Math.min(1000000, Math.floor(+n0) || 1));
    if (a.key !== key) continue;
    G.save.auras[a.key] = auraCount(a.key) + n; G.save.found[a.aura.id] = true; gotAura = true;
    if (a.rarity > auraKey(G.save.best).rarity) G.save.best = a.key;
    G.save.bestTier = Math.max(G.save.bestTier || 0, tierIndex(a.rarity));
    out.push(`${n > 1 ? short(n) + 'x ' : ''}${a.name}`);
  }
  if (gotAura) checkAchievements();
  if (r.title && !G.save.titles.includes(r.title)) { G.save.titles.push(r.title); out.push(`the title ${r.title}`); }
  markDirty(); updateHud();
  return label ? out.join(', ') : out;
}

// ---------------- the Sky Parkour, the bell, the chest and the Jester's cards ----------------
function finishObby() {
  const n = now();
  if (n - (G.save.lastObby || 0) < 180000) return;
  G.save.lastObby = n;
  addEffect('parkour');
  progress('obby');
  const side = G.save.quests.side;
  if (side.parkour !== 'done') { side.parkour = 'done'; G.save.coins += 2500; toast('Side quest done: Head in the Clouds. +2,500 coins', 'gold'); }
  toast('You finished the Sky Parkour: +30% luck for 1 minute.', 'gold');
  sound('secret'); markDirty();
}
function ringBell() {
  const n = now();
  G.world.ringBell(); sound('bell');
  G.bellRings = [...(G.bellRings || []).filter(x => n - x < 20000), n];
  if (G.bellRings.length >= 10) findEgg('bellringer');
  if (G.chat) G.chat.system(`${G.me.name} rang the bell on the mountain.`, '#ffe082', 'server', 'bell');
  const side = G.save.quests.side;
  if (side.summit === 'active') { side.summit = 'done'; toast('Side quest done: The Bell at the Top. ' + giveReward({ potions: { fortune2: 3 } }), 'gold'); }
  progress('bell');
  if (n - (G.save.lastBell || 0) > 600000) { G.save.lastBell = n; addEffect('summit'); toast('Summit Blessing: +50% luck for 2 minutes.', 'gold'); }
  markDirty();
}
function openChest() {
  if (G.save.chest) return;
  G.save.chest = true; G.world.setChest(true);
  toast('The chest held a Heavenly Potion. ' + giveReward({ potions: { heavenly: 1 } }), 'gold');
  sound('secret');
}
function pickCard(id) {
  const c = G.save.quests.side.cards;
  if (!c || c.state !== 'active') return;
  c.found = [...new Set([...(c.found || []), id])];
  sound('secret');
  if (c.found.length >= 3) { c.state = 'done'; toast('All three cards found. The Jester gave you: ' + giveReward({ potions: { strange2: 1 }, void: 1 }), 'gold'); }
  else toast(`You found one of the Jester's cards (${c.found.length}/3).`, 'gold');
  refreshWorldFlags(); markDirty();
}
function refreshWorldFlags() {
  const side = G.save.quests.side, cards = side.cards || {};
  G.world.setHalloween(isHalloween());
  G.world.setPortals(side.stella === 'done');
  G.world.setChest(!!G.save.chest);
  const vis = {}; if (cards.state === 'active') ['card1', 'card2', 'card3'].forEach(id => { vis[id] = !(cards.found || []).includes(id); });
  G.world.setCards(vis);
}

// ---------------- things lying on the ground ----------------
function pickupKind(def) {
  if (def.kind === 'potion') return { model: () => potionModel(POTION[def.id].color, 1), color: POTION[def.id].color };
  if (def.kind === 'star') return { model: () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), lit({ color: '#e3f2ff', emissive: '#9fd0ff', emissiveIntensity: 1 })); return m; }, color: def.color };
  if (def.kind === 'token') return { model: () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), lit({ color: '#ff7a00', emissive: '#ff6d00', emissiveIntensity: 0.4 })); m.scale.y = 0.8; g.add(m); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), lit({ color: '#4e7a2a' })); s.position.y = 0.55; g.add(s); return g; }, color: def.color };
  return { model: () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 20), lit({ color: def.color, emissive: def.color, emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.3 })); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; }, color: def.color };
}
const TOKEN = { id: 'token', kind: 'token', w: 22, color: '#ff9800', name: 'Pumpkin Token' };
function spawnPickup(forceId, near) {
  const env = G.env, side = G.save.quests.side, all = [...PICKUPS, ...(isHalloween() ? [TOKEN] : [])];
  const pool = all.filter(d => (!d.weather || d.weather === env.weather) && (!d.night || env.time === 'night') && (d.id !== 'stellastar' || side.stella === 'active'));
  let def = forceId ? all.find(d => d.id === forceId) : null;
  if (!def) { let r = Math.random() * pool.reduce((s, d) => s + d.w, 0); def = pool.find(d => (r -= d.w) <= 0) || pool[0]; }
  const used = new Set(G.pickups.map(p => p.spot));
  const spots = G.world.itemSpots.map((s, i) => i).filter(i => !used.has(i));
  if (!spots.length) return;
  // half of them lie at one of the 25 places nearest to you: it's a big island
  spots.sort((a, b) => G.world.itemSpots[a].distanceTo(G.player.pos) - G.world.itemSpots[b].distanceTo(G.player.pos));
  const spot = near ? spots[0] : spots[Math.floor(Math.random() * (Math.random() < 0.5 ? Math.min(25, spots.length) : spots.length))];
  const at = G.world.itemSpots[spot];
  const k = pickupKind(def), obj = new THREE.Group(), model = k.model();
  obj.add(model);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: k.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  glow.scale.set(3.2, 3.2, 1); glow.position.y = 0.6; obj.add(glow);
  obj.position.set(at.x, at.y + 0.5, at.z);
  G.scene.add(obj);
  G.pickups.push({ def, spot, obj, model, base: at.y + 0.5, born: now() });
}
function updatePickups(dt, t) {
  G.pickupTimer = (G.pickupTimer || 0) - dt;
  if (G.pickupTimer <= 0) { G.pickupTimer = 9 + Math.random() * 6; if (G.pickups.length < 18) spawnPickup(); }
  const p = G.player.pos;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const it = G.pickups[i];
    it.model.rotation.y += dt * 2; it.obj.position.y = it.base + Math.sin(t * 2.4 + i) * 0.25;
    const expired = now() - it.born > 6 * 60000;
    if (!expired && (Math.hypot(p.x - it.obj.position.x, p.z - it.obj.position.z) > 2.4 || Math.abs(p.y - it.base) > 3.5)) continue;
    G.scene.remove(it.obj); it.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    G.pickups.splice(i, 1);
    if (!expired) collect(it.def);
  }
}
function collect(def) {
  if (def.kind === 'coins') { const c = Math.round((def.min + Math.random() * (def.max - def.min)) * buffs().coin); G.save.coins += c; toast(`+${short(c)} ${c === 1 ? 'coin' : 'coins'}`, 'gold'); sound('coin'); }
  else if (def.kind === 'potion') { G.save.potions[def.id] = potionCount(def.id) + 1; toast(`You picked up a ${POTION[def.id].name}.`, 'gold'); sound('potion'); }
  else if (def.kind === 'star') { const side = G.save.quests.side; if (side.stella === 'active') { side.stella = 'star'; toast('You found a Stella\'s Star. Bring it to Stella in the mountain cave.', 'gold'); sound('secret'); } }
  else if (def.kind === 'token') { const n = 1 + Math.floor(Math.random() * 3); G.save.tokens += n; toast(`+${n} Pumpkin Token${n > 1 ? 's' : ''}. Jack at the graveyard trades them.`, 'gold'); sound('coin'); }
  G.save.stats.pickups++; progress('pickups'); addXp(5); markDirty(); updateHud();
}

// ---------------- buffs: potions and gear added up ----------------
function activeEffects() { const n = now(); G.effects = G.effects.filter(e => e.until > n); return G.effects; }
function buffs() {
  const env = G.env, b = { luck: 1, speed: 1, gem: 1, coin: 1, mut: 1, fish: 1, fishLuck: 0, voidLuck: 1, rod: 1, anyWeather: [] };
  const add = x => {
    if (!x) return;
    if (x.luck && (!x.when || x.when === env.time)) b.luck += x.luck;
    if (x.speed) b.speed += x.speed;
    if (x.gem) b.gem = Math.max(b.gem, x.gem);
    if (x.coin) b.coin += x.coin;
    if (x.mut) b.mut += x.mut;
    if (x.fish) b.fish += x.fish;
    if (x.fishLuck) b.fishLuck += x.fishLuck;
    if (x.voidLuck) b.voidLuck += x.voidLuck;
    if (x.rod) b.rod = Math.max(b.rod, x.rod);
    if (x.universe) b.anyWeather.push('starfall');
    if (x.hellAnywhere) b.anyWeather.push('hell');
  };
  for (const e of activeEffects()) add(e.out || POTION[e.id]);
  for (const it of ITEMS) if (hasItem(it.id)) add(it);
  for (const r of G.rollBuffs) { const p = POTION[r.id]; if (!p) { if (r.luck) b.luck += r.luck; if (r.speed) b.speed += r.speed; continue; } if (p.rollSpeed) b.speed += p.rollSpeed.speed; }
  // gears in your hands
  let base = 1;
  for (const g of wornGears()) {
    add(g);
    if (g.wLuck && g.wLuck.w.includes(env.weather)) b.luck += g.wLuck.l;
    if (g.wSpeed && g.wSpeed.w.includes(env.weather)) b.speed += g.wSpeed.s;
    if (g.baseLuck) base *= g.baseLuck;
  }
  // +5% luck for every 10 achievements, like Sol's
  b.luck += 0.05 * Math.floor(Object.keys(G.save.achievements).length / 10);
  b.luck = Math.max(0.1, b.luck) * base; b.speed = Math.max(0.25, b.speed);
  const sl = (G.worldState || {}).luck; b.server = sl && sl.until > srvNow() ? sl.mult : 1;
  return b;
}
const hasGear = id => (G.save.gears[id] || 0) > 0 || isOwner();
const wornGears = () => [G.save.hands.left, G.save.hands.right].filter(id => id && GEAR[id] && hasGear(id)).map(id => GEAR[id]);
// the bonus roll: every 10th roll is 2x as lucky, unless a left-hand gear changes it
function bonusInfo() {
  const g = GEAR[G.save.hands.left], ok = g && hasGear(g.id);
  return { every: ok && g.bonusEvery || 10, mult: ok && g.bonusMult || 2, all: ok && g.bonusAll || 0, none: ok && !!g.noBonus };
}
const tenthRoll = () => { const bi = bonusInfo(); return bi.none ? false : bi.all ? true : (G.save.rolls + 1) % bi.every === 0; };
function luckNow(b = buffs()) {
  const bi = bonusInfo();
  let luck = b.luck * (tenthRoll() ? (bi.all || bi.mult) : 1);
  for (const r of G.rollBuffs) { const p = POTION[r.id]; if (p && p.boost) luck += p.boost.l; }
  return luck * b.server * (API().premium() ? 1.25 : 1);   // Frixion Plus and higher: 1.25x luck
}
function addEffect(id, out) {
  const p = POTION[id], cur = G.effects.find(e => e.id === id && !e.out);
  if (cur && !out) cur.until += p.secs * 1000; else G.effects.push({ id, until: now() + p.secs * 1000, ...(out ? { out } : {}) });
  updateHud();
}

// ---------------- quests ----------------
function checkDay() {
  const day = dayIndex(srvNow()), q = G.save.quests;
  if (q.day !== day) { q.day = day; q.prog = {}; q.claimed = []; }
  G.todays = dailyQuests(day);
}
function progress(stat, n = 1) {
  const q = G.save.quests;
  for (const d of G.todays || []) if (d.stat === stat && !q.claimed.includes(d.id)) q.prog[d.id] = Math.min(d.goal, (q.prog[d.id] || 0) + n);
  const ready = (G.todays || []).some(d => (q.prog[d.id] || 0) >= d.goal && !q.claimed.includes(d.id));
  const dot = $q('[data-open="quests"] .oc-dot'); if (dot) dot.classList.toggle('hidden', !ready);
}

// ---------------- achievements and titles ----------------
function achieveStats() {
  const s = G.save, st = s.stats, side = Object.values(s.quests.side);
  return {
    rolls: s.rolls, bestTier: s.bestTier || 0, found: s.found, foundCount: Object.keys(s.found).filter(id => AURA[id]).length, glitchMut: !!s.flags.glitchMut,
    biomes: s.biomes, eggs: s.eggs, playSecs: st.playSecs, fish: st.fish, caught: s.caught, secrets: Object.keys(s.eggs).filter(e => EGGS.includes(e)).length, secretsTotal: EGGS.length,
    sideDone: side.filter(v => v === 'done' || (v && v.state === 'done')).length, sideTotal: Object.keys(SIDE_QUEST).length, kos: st.kos, raids: st.raids || 0, crafted: st.crafted || 0,
    potions: st.potions, dailies: st.dailies || 0, passLevel: passLevel().level, xboss: st.xboss || 0, cmd: st.cmd || 0,
  };
}
function checkAchievements() {
  if (!G || !G.save) return;
  const s = achieveStats(), got = G.save.achievements;
  let any = false;
  for (const a of ACHIEVEMENTS) {
    if (got[a.id]) continue;
    let ok = false; try { ok = !!a.test(s); } catch (e) {}
    if (!ok) continue;
    got[a.id] = now(); any = true;
    const reward = giveReward({ ...a.reward, ...(a.title ? { title: a.title } : {}) });
    toast(`Achievement: ${a.name}. ${reward}`, 'gold');
    if (G.chat) G.chat.system(`[Achievement] ${a.name}: ${a.desc}`, '#ffd54f');
    addXp(50);
    sound('secret');
  }
  if (any) { markDirty(); dotFor('achievements', true); }
}
const dotFor = (panel, onOff) => { const d = $q(`[data-open="${panel}"] .oc-dot`); if (d) d.classList.toggle('hidden', !onOff); const m = $q('.oc-menu-btn .oc-dot'); if (m) m.classList.toggle('hidden', !G.root.querySelector('.oc-more .oc-dot:not(.hidden)')); };

// ---------------- the Season Pass ----------------
function passLevel() {
  let xp = G.save.pass.xp || 0, level = 0;
  while (level < SEASON.levels && xp >= SEASON.xpFor(level + 1)) { xp -= SEASON.xpFor(level + 1); level++; }
  return { level, xp, need: level < SEASON.levels ? SEASON.xpFor(level + 1) : 0 };
}
function addXp(n) {
  if (!G || !G.save) return;
  const before = passLevel().level;
  G.save.pass.xp = (G.save.pass.xp || 0) + n;
  const after = passLevel().level;
  if (after > before) { toast(`Season Pass: level ${after}! A reward is waiting.`, 'gold'); dotFor('pass', true); sound('secret'); }
}

// ---------------- the ? block on the tiny island: one prize a day ----------------
function hitQBlock() {
  const day = dayIndex(srvNow());
  findEgg('qblock');
  if (G.save.qblockDay === day) { toast('The ? block is empty. Come back tomorrow.'); return; }
  G.save.qblockDay = day;
  const r = Math.random();
  const prize = r < 0.02 ? { void: 1 } : r < 0.25 ? { potions: { chest1: 1 } } : r < 0.5 ? { potions: { fortune1: 1, haste1: 1 } } : { coins: 500 + Math.floor(Math.random() * 4500) };
  toast('? block: ' + giveReward(prize), 'gold'); sound('coin');
}

// ---------------- the raid: The Crawler ----------------
// The lobby's Realtime Database holds its health (ocrng/raid), so everyone fights the same worm. Each player's screen
// draws it and makes it attack them; hits from aura moves (and punches) go into the shared health.
function maybeStartRaid() {
  if (!G.net || G.netDenied) return;
  const n = srvNow(), r = G.raid, slot = Math.floor(n / WEATHER_SLOT_MS);
  if (G.env.weather !== 'sandstorm' || (r && !r.dead && !r.gone && r.until > n) || G.raidTriedSlot === slot || (G.xfight && G.xfight.live())) return;
  G.raidTriedSlot = slot;
  if (r && r.slot === slot) return;
  startRaid(slot);
}
function startRaid(slot, by) {
  const players = Math.max(1, G.net.count || 1), max = Math.min(100000, Math.max(RAID.hpMin, RAID.hpPer * players)), n = srvNow();
  G.net.raidStart({ boss: RAID.id, hp: max, max, start: n, until: n + RAID.mins * 60000, slot: slot ?? -1, by: by || 'the sand' }).catch(() => {});
}
// It only comes in a sandstorm, or when the Owner calls it: one that came without either is nobody's. (If a newer biome has
// begun since, or none is known, it can't be told any more, and it counts.)
function cameInSand({ slot, start }) {
  const w = (G.worldState || {}).weather;
  return slot < 0 || [start, start - 3000].some(t => weatherAt(t) === 'sandstorm') || !w || w.until - WEATHER_LEN_MS > start || (w.type === 'sandstorm' && w.until > start - 3000);
}
function onRaid(r) {
  const was = G.raid, n = srvNow();
  if (r && r.start !== G.raidSeen) { G.raidSeen = r.start; G.raidReal = cameInSand(r); }   // (looked at once, when it comes)
  G.raid = r && r.boss && G.raidReal ? r : null;
  const live = G.raid && !G.raid.dead && !G.raid.gone && G.raid.until > n;
  if (live && !G.crawler) {
    G.crawler = createCrawler(G.scene, G.world.arena, { solids: G.world.solids, ground: G.world.ground, quality: G.quality, sound, shake: k => { if (G) G.shake = Math.max(G.shake || 0, k); }, me: G.player.pos, eye: G.camera.position, land: crawlerHit, compile: g => G.renderer.compileAsync(g, G.camera, G.scene) });
    G.raidDmg = 0; G.raidStart = G.raid.start; G.player.raidHp = 100;
    if (G.chat) G.chat.system('[Server]: THE CRAWLER has burst out of the sand in the Pit, south-east of the plaza! Everyone, fight it!', '#f0c87a');
    sound('announce');
  }
  if (G.raid && G.raid.dead && G.crawler && !G.crawler.dying) { G.crawler.die(); G.crawler.dying = true; raidOver(true); }
  if (G.raid && G.raid.gone && G.crawler && !G.crawler.dying) { G.crawler.leave(); G.crawler.dying = true; raidOver(false); }
  if (!G.raid && G.crawler && !G.crawler.dying) { G.crawler.leave(); G.crawler.dying = true; }
  if (G.raid && G.raid.hp <= 0 && !G.raid.dead && G.raidDmg > 0) G.net.raidUpdate({ dead: true, killedAt: n });
  renderRaidBar();
  renderAbilities();
}
function raidOver(won) {
  if (G.chat) G.chat.system(won ? '[Server]: THE CRAWLER has been defeated!' : '[Server]: THE CRAWLER burrowed back under the sand.', won ? '#f0c87a' : '#bdbdbd');
  if (won && G.raidDmg > 0 && G.raidRewarded !== G.raidStart) {
    G.raidRewarded = G.raidStart;
    G.save.stats.raids = (G.save.stats.raids || 0) + 1;
    const extra = Math.random() < RAID.duneChance ? { dune: 1 } : {};
    toast(`You helped defeat The Crawler (${short(G.raidDmg)} damage). ` + giveReward({ ...RAID.reward, potions: { ...RAID.reward.potions, ...extra } }), 'gold');
    addXp(300); sound('secret'); checkAchievements();
  }
  G.raidDmg = 0;
}
function updateRaid(dt, t) {
  const n = srvNow(), r = G.raid, p = G.player, on = !!r && !r.dead && !r.gone && !G.crawler.dying;
  if (on && r.max) G.crawler.health = r.hp / r.max;   // below half it gets angry
  // it goes for you while you are around the Pit (only on your own screen: everyone dodges their own worm)
  const you = on && r.until > n && !G.portraitBlock && p.pos.distanceTo(G.world.arena) < 60 ? p.pos : null;
  if (!G.crawler.update(dt, t, you)) { G.crawler.dispose(); G.crawler = null; onRaid(G.raid); return; }   // (a new raid may have begun while it was still sinking)
  if (on && r.until < n) { if (G.raidDmg > 0) G.net.raidUpdate({ gone: true }); if (!G.crawler.dying) { G.crawler.leave(); G.crawler.dying = true; raidOver(false); } }   // (the update comes back through onRaid before it returns)
}
// Something of the worm came down: h says what, how hard, and who is in it (raid.js, land). Your reflections can be hit too.
const CRAWLER_HOW = { slam: 'was crushed', spit: 'was buried in sand', sweep: 'was swept away', dive: 'was swallowed', breach: 'was swallowed', arch: 'was crushed', roar: 'was blown away' };
function crawlerHit(h) {
  if (!G || !G.crawler || G.crawler.dying) return;
  const p = G.player, a = G.world.arena;
  if (h.dmg && G.twins) G.twins.list.forEach((b, i) => { if (!b.dead && h.in(b.pos, i + 1)) twinHurt(i, h.dmg, 'raid'); });
  if (!h.in(p.pos, 0)) return;
  // like every other hit: the golden hearts take it first, and ____X____'s totem can save you. A shield only stops the balls of sand.
  const [kx, kz] = h.push(p.pos);
  hurtMe(h.dmg, { src: 'raid', kx, kz, vy: h.vy, smash: !h.block, fx: a.x, fz: a.z, how: `${CRAWLER_HOW[h.kind]} by The Crawler`, toast: 'The Crawler got you. Back to spawn.' });
  if (h.dmg) renderRaidBar();
}
// How much of a move hits the worm. It is big, so it counts as a circle around where it stands.
function raidHitFrom(f, dmg) {
  if (!G.crawler || !G.raid || G.raid.dead || !dmg) return false;
  const a = G.world.arena;
  const ring = [[0, 0], [2.8, 0], [-2.8, 0], [0, 2.8], [0, -2.8]].map(([dx, dz]) => ({ uid: 'b', pos: { x: a.x + dx, z: a.z + dz } }));
  const pts = f.kind === 'punch' ? (Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z) < 12 ? 1 : 0) : hitTest(f, ring).length;
  if (!pts) return false;
  const total = Math.round(dmg * (f.kind === 'punch' ? 1 : 3));
  G.raidDmg = (G.raidDmg || 0) + total;
  G.crawler.flash();
  G.net.raidHit(total).catch(() => {});
  return true;
}
// Something in a raid hit you. Raid health is 10 hearts (100), like Minecraft; at 0 you die, go back to spawn, and
// (against ____X____) your damage counter starts over.
function hurtMe(dmg, o = {}) {
  const p = G.player;
  if (G.respawning || G.portraitBlock) return;
  if (dmg && !o.smash && blocks(o.fx, o.fz)) { shieldHit(o.axe); if (o.kx || o.kz) p.knock = { x: (o.kx || 0) * 0.25, z: (o.kz || 0) * 0.25 }; return; }
  const raw = dmg || 0;
  dmg = soak(raw);   // golden hearts (Absorption) take it first
  if (o.kx || o.kz) p.knock = { x: o.kx || 0, z: o.kz || 0 };
  if (o.vy) { p.vel.y = o.vy; p.onGround = false; }
  if (!raw) return;
  if (o.src) { twinsNote(o.src); if (((G.equilized || {})[o.src] || 0) > now()) eqReflect(o.src, raw); }
  p.raidHp = (p.raidHp ?? 100) - dmg; p.lastHurt = now();
  G.root.classList.remove('oc-hurt'); void G.root.offsetWidth; G.root.classList.add('oc-hurt');
  sound('hurt');
  if (p.raidHp <= 0 && !xTotemPop()) {
    const text = `${G.me.name} ${o.how || 'died'}`;
    if (G.chat) G.chat.system(text, '#ffffff');
    if (G.net) G.net.fx({ kind: 'death', text });
    if (G.cmd && G.cmd.live()) { cmdDied(); return; }   // one life against _________
    const xlive = !!(G.xfight && G.xfight.live());
    if (G.xfight) G.xfight.onMyDeath();
    toast(o.toast || (xlive ? 'You died! Your damage to ____X____ is back to 0.' : 'You died!'), 'warn');
    p.raidHp = 100; p.pos.copy(G.world.spawn); p.vel.set(0, 0, 0); p.knock = null;   // straight back at spawn, no waiting
    diedForReal();
  }
  renderBossBar();
}
// ____X____ is beaten: rewards by how much damage you did. The ____X____ aura goes to whoever did the most, as long as
// they never died and did at least 250 damage.
function xReward(r) {
  const s = G.save;
  s.stats.xboss = (s.stats.xboss || 0) + 1;
  const tiers = [{ void: 3, potions: { heavenly: 2, transcendent: 1, chest3: 2 } }, { void: 2, potions: { heavenly: 1, chest3: 1 } }, { void: 1, potions: { bound: 1, chest2: 2 } }];
  const top = tiers[r.rank - 1] || { potions: { chest2: 1 } };
  const got = giveReward({ coins: 15000, void: top.void || 0, potions: { lucky: 5, speed: 5, ...top.potions } });
  toast(`____X____ is defeated! You were #${r.rank} of ${r.players} with ${short(r.dmg)} damage. ${got}`, 'gold');
  if (r.aura) {
    s.auras.xboss = (s.auras.xboss || 0) + 1; s.found.xboss = true;
    const res = auraKey('xboss');
    if (res.rarity > auraKey(s.best).rarity) s.best = 'xboss';
    s.bestTier = Math.max(s.bestTier || 0, tierIndex(res.rarity));
    if (G.net) G.net.announce({ name: G.me.name, key: 'xboss', rarity: res.rarity });
    setTimeout(() => { if (G) cutscene(res).then(() => { if (G && s.settings.autoEquip && res.rarity > auraKey(s.equipped).rarity) equip('xboss'); }); }, 1500);
  } else if (r.rank === 1) toast(r.died ? 'You were #1, but you died, so no ____X____ aura this time.' : 'You were #1, but the ____X____ aura needs at least 250 damage.', 'warn');
  addXp(500); sound('secret'); checkAchievements(); markDirty();
}
// ---------------- _________, the Commander (see cmdfight.js) ----------------
// Through the Commander's Gate (east of the Pit) you fight him alone, in his arena far out at sea, with one life: die
// and you're back at the gate. Beat him and the _________ aura is yours. While you're in there nobody else sees you,
// and nothing you do goes to the database, unless an admin joins your fight from Admin, Events.
const cmdSolo = () => !!(G && G.cmd && G.cmd.live() && G.cmd.mode === 'host' && !G.cmd.hasGuests);
function renderCmdGate(body) {
  const won = G.save.stats.cmd || 0;
  body.innerHTML = `<div class="oc-cmdgate">
    <b class="oc-mcname big">_________</b>
    <p class="oc-cmd-lore">${esc(loreOf('commander'))}</p>
    <ul class="oc-cmd-rules">
      <li>You fight him alone, in his own arena.</li>
      <li>One life. If you die, you're back here and the fight is over.</li>
      <li>He has 5,000 health, a shield, a spear, a mace and an elytra. A red ring shows where his mace is coming down: get out of it.</li>
      <li>Team null comes through two portals in waves: 50 soldiers and 2 generals.</li>
      <li>Beat him for the _________ aura.</li>
    </ul>
    ${won ? `<p class="oc-cmd-won">You've beaten him ${won === 1 ? 'once' : short(won) + ' times'}.</p>` : ''}
    <div class="oc-cmd-btns"><button type="button" class="oc-btn bad" data-cmdgo>Fight him</button><button type="button" class="oc-btn" data-cmdno>Not yet</button></div>
  </div>`;
  body.querySelector('[data-cmdgo]').onclick = () => startCmd();
  body.querySelector('[data-cmdno]').onclick = () => closePanel();
}
function startCmd() {
  if (!G.cmd || G.cmdColliders || G.respawning) return;
  closePanel();
  const gate = G.world.places.cmdgate;
  G.cmdBack = gate ? new THREE.Vector3(gate.pos.x - 8, 0.2, gate.pos.z) : G.world.spawn.clone();
  enterArena(G.cmd.start(G.me.uid, 'host'), 'The Commander\'s arena. One life.');
  if (G.chat) G.chat.system('[Server]: You stepped through the Commander\'s Gate. One life. Good luck.', '#e0e0e0');
}
function enterArena(arena, msg) {
  const p = G.player;
  G.cmdColliders = arena.colliders; for (const b of arena.colliders) G.world.solids.add(b);
  p.raidHp = 100; p.knock = null; p.glide = null; p.joust = null; p.emace = null; p.xdive = null; p.carry = null;
  teleportTo(new THREE.Vector3(CMD_ARENA.x, 0.2, CMD_ARENA.z + 30), msg);
  p.yaw = Math.PI; G.cam.yaw = 0; G.turn.stop();   // facing where he comes down
  if (G.net) G.net.update({ cmd: G.cmd.id });
  $q('.oc-cmd-leave').classList.remove('hidden');
  renderBossBar(); pickMusic();
}
// back out to the gate (or, for an admin, wherever they joined from)
function leaveArena() {
  if (G.cmdColliders) { for (const b of G.cmdColliders) G.world.solids.remove(b); G.cmdColliders = null; }
  const p = G.player, b = $q('.oc-cmd-leave');
  p.glide = null; p.joust = null; p.emace = null; p.xdive = null; p.carry = null; p.knock = null; p.vel.set(0, 0, 0); p.raidHp = 100;
  if (cmdAura()) cmdGear(p.avatar, true, !!p.ely);
  p.pos.copy(G.cmdBack || G.world.spawn); p.tpAt = now();
  if (G.net) G.net.update({ cmd: null });
  b.classList.add('hidden'); b.textContent = 'Leave the fight'; b.classList.remove('armed');
  renderBossBar(); pickMusic();
}
function cmdLeave(msg) {
  if (!G.cmd || !G.cmdColliders) return;
  G.cmd.finish('left'); leaveArena();
  if (msg) toast(msg);
}
// The Leave button. Leaving gives up the fight, so it asks once more first.
function cmdLeaveAsk() {
  const b = $q('.oc-cmd-leave');
  if (!G.cmd || !G.cmdColliders) return;
  if (G.cmd.mode === 'guest' || !G.cmd.live()) { cmdLeave(G.cmd.mode === 'guest' ? 'You left the fight.' : ''); return; }
  if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = `Leave? It counts as a loss. ${G.touch ? 'Tap' : 'Click'} again.`; setTimeout(() => { if (G && b.classList.contains('armed')) { b.classList.remove('armed'); b.textContent = 'Leave the fight'; } }, 4000); return; }
  cmdLeave('You left the fight with _________.');
}
// How it ended (cmdfight.js says): you won, or (watching someone's fight) they did, or it just ended.
function cmdEnded(r) {
  const f = G.cmd.state(), same = () => G && G.cmdColliders && G.cmd.state() === f;   // (not the next fight, if you went straight back in)
  if (r === 'win') { cmdReward(); setTimeout(() => { if (same()) { G.cmd.finish('win'); leaveArena(); toast('Back at the Commander\'s Gate.'); } }, 7000); return; }
  toast(r === 'guest-win' ? '_________ is defeated!' : 'The fight is over.', r === 'guest-win' ? 'gold' : undefined);
  setTimeout(() => { if (same()) { G.cmd.finish('left'); leaveArena(); } }, 4000);
}
// one life: dying ends the fight, and you're back at the gate (an admin watching just leaves it)
function cmdDied() {
  const host = G.cmd.mode === 'host';
  G.cmd.finish(host ? 'lost' : 'left');
  leaveArena();
  toast(host ? 'You died and _________ won. You\'re back at the Commander\'s Gate.' : 'You died, so you left the fight.', 'warn');
  diedForReal();
}
function cmdReward() {
  const s = G.save;
  s.stats.cmd = (s.stats.cmd || 0) + 1;
  s.auras.commander = (s.auras.commander || 0) + 1; s.found.commander = true;
  const got = giveReward({ coins: 60000, void: 3, potions: { heavenly: 2, transcendent: 1, chest3: 2 } });
  toast(`_________ is defeated! ${got}`, 'gold');
  const res = auraKey('commander');
  if (res.rarity > auraKey(s.best).rarity) s.best = 'commander';
  s.bestTier = Math.max(s.bestTier || 0, tierIndex(res.rarity));
  if (G.net) G.net.announce({ name: G.me.name, key: 'commander', rarity: res.rarity });
  setTimeout(() => { if (G) cutscene(res).then(() => { if (G && s.settings.autoEquip && res.rarity > auraKey(s.equipped).rarity) equip('commander'); }); }, 1500);
  addXp(800); sound('secret'); checkAchievements(); markDirty();
}
// Admin, Events: the fights going on now, and joining one (it starts using the database from here)
function cmdFightTiles(tile) {
  const list = Object.entries((G.net && G.net.roster) || {}).filter(([u, d]) => d && d.cmd === u && u !== G.me.uid);
  return list.length ? list.map(([u, d]) => tile('cj:' + u, esc(d.name || u), 'Join their fight', !!(G.cmd && G.cmd.id === u), '#e0e0e0')).join('') : '<p class="oc-empty">No one is fighting him right now.</p>';
}
async function joinCmd(host) {
  if (!G.me.owner || !G.cmd || !G.net) return;
  if (G.cmdColliders) { toast('You\'re already in a fight.', 'warn'); return; }
  const r = G.net.roster[host];
  if (!r || r.cmd !== host) { toast('That fight is over.', 'warn'); return; }
  closePanel();
  G.cmdBack = G.player.pos.clone();
  try { const jr = API().rtdb.ref(`ocrng/cmd/${host}/join/${G.me.uid}`); jr.onDisconnect().remove().catch(() => {}); await jr.set({ name: G.me.name, t: srvNow() }); } catch (e) { toast('Could not join that fight.', 'warn'); return; }
  enterArena(G.cmd.start(host, 'guest'), `${r.name || host}'s fight with _________.`);
}
function bossBanner(big, small) {
  const el = $q('.oc-announce');
  el.innerHTML = `<b class="oc-mcname big">${esc(big)}</b><span>${esc(small)}</span>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
// The boss bar at the top, like Minecraft's, and your hearts while you are near a raid.
function renderBossBar() {
  if (!G || !G.player) return;
  const ci = G.cmdColliders && G.cmd ? G.cmd.info() : null, bar = $q('.oc-bossbar');
  const info = ci ? null : G.xfight && G.xfight.info(), near = !!(info && G.xfight.near(G.player.pos));
  bar.classList.toggle('hidden', !near && !ci);
  bar.querySelector('.oc-mcname').textContent = ci ? '_________' : '____X____'; bar.classList.toggle('cmd', !!ci);
  if (ci) {   // _________: his health, team null's waves and your damage
    bar.classList.remove('p2');
    bar.querySelector('i').style.width = (ci.dead ? 0 : Math.max(0, Math.min(1, ci.hp / ci.max)) * 100).toFixed(1) + '%';
    bar.querySelector('small').textContent = ci.dead ? 'Defeated' : `${short(Math.max(0, Math.ceil(ci.hp)))} / ${short(ci.max)}   Team null: wave ${Math.max(1, Math.min(ci.wave, ci.waves))} of ${ci.waves}, ${ci.mobs} here   Your damage: ${short(Math.round(ci.myDmg))}`;
  } else if (near) {
    bar.classList.toggle('p2', info.phase === 2);
    bar.querySelector('i').style.width = (info.dead ? 0 : Math.max(0, Math.min(1, info.hp / info.max)) * 100).toFixed(1) + '%';
    bar.querySelector('small').textContent = info.dead ? 'Defeated' : `${short(Math.max(0, Math.ceil(info.hp)))} / ${short(info.max)}${info.phase === 2 ? '   Phase 2' : ''}${info.mobsTotal ? `   Team null: ${info.mobs} left` : ''}   Your damage: ${short(info.myDmg)}${info.rank ? ` (#${info.rank})` : ''}   ${fmtTime(Math.max(0, info.left))}`;
  }
  const p = G.player, raid = near || !!ci || (G.crawler && !G.crawler.dying && p.pos.distanceTo(G.world.arena) < 70);
  const show = raid || p.pvp || p.absorb > 0 || (p.regenUntil || 0) > now() || !!p.eating;
  const hearts = $q('.oc-hearts');
  hearts.classList.toggle('hidden', !show);
  if (show) {
    // 10 red hearts, and the golden ones (Absorption) in a row above them, like Minecraft
    const hp = Math.max(0, raid ? p.raidHp ?? 100 : p.hp), ab = Math.max(0, Math.ceil(p.absorb || 0));
    const gold = ab > 0 ? `<div class="gold">${Array.from({ length: Math.ceil(ab / 10) }, (_, i) => `<i class="${ab - i * 10 >= 10 ? 'g' : 'gh'}"></i>`).join('')}</div>` : '';
    const html = gold + `<div>${Array.from({ length: 10 }, (_, i) => { const v = hp - i * 10; return `<i class="${v >= 10 ? 'f' : v >= 5 ? 'h' : 'e'}"></i>`; }).join('')}</div>`;
    if (hearts.dataset.h !== html) { hearts.innerHTML = html; hearts.dataset.h = html; hearts.classList.toggle('low', hp <= 30); }
  }
}
function renderRaidBar() {
  const bar = $q('.oc-raidbar'), r = G.raid, live = r && !r.dead && !r.gone && r.until > srvNow() && G.crawler;
  bar.classList.toggle('hidden', !live);
  if (!live) return;
  bar.querySelector('i').style.width = Math.max(0, r.hp / r.max * 100) + '%';
  bar.querySelector('.oc-raid-hp span').textContent = `${short(Math.max(0, r.hp))} / ${short(r.max)}`;
  bar.querySelector('small').textContent = `Your HP ${Math.max(0, Math.round(G.player.raidHp ?? 100))}  |  ${fmtTime(r.until - srvNow())} left`;
}

// ---------------- rolling ----------------
// The numbers of your rolls come from the server, for a few minutes ahead, and it counts them for the Top Players board.
// Nobody waits for them: a roll without any (offline, or the next ones aren't here yet) takes its own, and the server
// hears how many those were (late) the next time.
const usedUp = s => !s.nums || s.nums.used >= s.nums.n;
function roll(luck, weather, opts) {
  const s = G.save, a = s.nums;
  if (usedUp(s)) { s.late++; return rollAura(luck, G.env.time, weather, opts); }
  if (!G.rand) { G.rand = numbersOf(a.seed); for (let i = 0; i < a.used * 3; i++) G.rand(); }   // (on from where the last game stopped)
  a.used++;
  return rollAura(luck, G.env.time, weather, opts, threeOf(G.rand));
}
const server = async (action, body) => soon(API().ocrngCall(action, body), 20000);
// Gets the lists for the board, and once your numbers are used up the next ones: about 3 minutes of rolls. (askAt: when it
// may ask by itself again)
function askServer() {
  const g = G, s = g.save, a = s.nums, next = usedUp(s);
  if (g.asking) return g.asking;
  g.askAt = Date.now() + 120000;
  const each = (ROLL_COOLDOWN_MS + (s.settings.quick && canQuick() ? 0 : ROLL_ANIM_MS)) / buffs().speed;
  return g.asking = (async () => {
    try {
      const r = await server(next ? 'rolls' : 'state', next ? { n: Math.min(20000, Math.ceil(180000 / each)), after: a && a.seed, late: s.late } : {});
      if (next) { s.nums = { seed: r.seed, n: r.n, used: 0 }; s.late = Math.max(0, s.late - r.took); g.rand = null; if (G === g) markDirty(); }
      if (G === g) await showBoard(r.top);
    } catch (e) { g.board = g.board || { failed: true }; }
    g.asking = null;
  })();
}
async function rollOnce() {
  if (!G || !G.playing || G.rolling || G.cutting || G.portraitBlock || (!opfun() && now() < G.nextRollAt)) return;
  G.rolling = true;
  const b = buffs();
  let luck = luckNow(b), used = null;
  if (G.queued.length) { used = G.queued.shift(); luck += POTION[used].oneRoll; }
  G.rollBuffs.forEach(r => { r.left--; }); G.rollBuffs = G.rollBuffs.filter(r => r.left > 0);
  // in Limbo you roll Limbo's auras; the Tide Gauntlet lets bonus rolls find Rainy auras anywhere
  const worn = wornGears(), bonus = tenthRoll();
  const anyWeather = [...b.anyWeather, ...(bonus && worn.some(g => g.tide) ? ['rain'] : [])];
  const rollWeather = G.world.inLimbo(G.player.pos) ? 'limbo' : G.env.weather;
  const res = roll(luck, rollWeather, { gem: b.gem, mut: b.mut, anyWeather });
  const s = G.save;
  s.rolls++;
  s.bestTier = Math.max(s.bestTier || 0, tierIndex(res.rarity));
  if (res.mut && res.mut.id === 'glitched') s.flags.glitchMut = true;
  s.flags.commonRow = res.aura.id === 'common' ? (s.flags.commonRow || 0) + 1 : 0;
  if (s.flags.commonRow >= 10) findEgg('unlucky');
  if (res.aura.id === 'jackpot' && worn.some(g => g.jackpotCoins)) { s.coins += 77; toast('Jackpot Gauntlet: +77 coins', 'gold'); }
  if (s.rolls % 10 === 0 && worn.some(g => g.gem)) {   // the Gemstone Gauntlet: a gem lights up for the next 10 rolls
    const luckGem = Math.random() < 0.5, amt = Math.round(Math.random() * 30) / 100;
    G.rollBuffs.push({ id: 'gem', left: 10, ...(luckGem ? { luck: amt } : { speed: amt }) });
    toast(`Gemstone Gauntlet: +${Math.round(amt * 100)}% ${luckGem ? 'luck' : 'roll speed'} for 10 rolls.`);
  }
  addXp(1);
  s.auras[res.key] = (s.auras[res.key] || 0) + 1;
  s.found[res.aura.id] = true;
  if (Math.random() < 1 / 1500) { s.void++; toast('Your roll dropped a Void Coin.', 'gold'); }
  if (res.rarity > auraKey(s.best).rarity) s.best = res.key;
  progress('rolls');
  if (G.env.weather !== 'clear') progress('biomeRolls');
  if (res.rarity >= 1000) progress('rare');
  if (res.rarity >= 10000) progress('anom');
  const quick = s.settings.quick && canQuick();
  if (used) toast(`${POTION[used].name} was used on this roll.`);
  markDirty();
  try {
    const t = tierIndex(res.rarity), cut = s.settings.cutscenes;
    if (cut !== 'off' && t >= (cut === 'rare' ? 5 : 4)) await cutscene(res);
    else if (!quick && !opfun()) await rollAnimation(res, b.speed);
    if (G && !quick) showResult(res, quick);
  } finally {
    if (G) {
      const rarer = res.rarity > auraKey(s.equipped).rarity;
      if (rarer && s.settings.autoEquip) equip(res.key, true);
      else if (rarer && !s.settings.auto && !quick) offerEquip(res.key);
      if (res.rarity >= 100000 && G.net) G.net.announce({ name: G.me.name, key: res.key, rarity: res.rarity });
      checkAchievements();
      G.nextRollAt = opfun() ? 0 : now() + ROLL_COOLDOWN_MS / b.speed;
      G.rolling = false;
      updateHud();
    }
  }
}
// Warp and Transcendent, like Sol's: thousands of rolls at once. Everything lands in your storage and counts as rolls,
// the rarest finds are listed on screen, and the rarest of all gets its cutscene.
function queueBatch(n, name) {
  G.batchQueue = (G.batchQueue || 0) + n; G.batchTotal = (G.batchTotal || 0) + n;
  G.batchLabel = G.batching && G.batchLabel !== name ? 'Instant Rolls' : name;
  if (!G.batching) runBatch();
}
async function runBatch() {
  G.batching = true;
  while (G && (G.rolling || G.cutting)) await sleep(100);
  if (!G) return;
  G.rolling = true;
  const g0 = G, s = G.save, got = new Map();
  let done = 0, best = null, voids = 0;
  showBatch(0, got, false);
  // (what each part found is yours at once, and what is left of the queue is saved: closing the game loses nothing)
  while (G === g0 && G.batchQueue > 0) {
    const counts = { rare: 0, anom: 0, jackpot: 0, voids: 0 };
    const chunk = Math.min(4000, G.batchQueue); G.batchQueue -= chunk;
    const b = buffs(), bi = bonusInfo(), prem = API().premium() ? 1.25 : 1, worn = wornGears(), tide = worn.some(g => g.tide), jack = worn.some(g => g.jackpotCoins);
    const weather = G.world.inLimbo(G.player.pos) ? 'limbo' : G.env.weather;
    for (let i = 0; i < chunk; i++) {
      const bonus = tenthRoll();
      const res = roll(b.luck * (bonus ? (bi.all || bi.mult) : 1) * b.server * prem, weather, { gem: b.gem, mut: b.mut, anyWeather: bonus && tide ? [...b.anyWeather, 'rain'] : b.anyWeather });
      s.rolls++;
      s.auras[res.key] = (s.auras[res.key] || 0) + 1;
      s.found[res.aura.id] = true;
      if (res.mut && res.mut.id === 'glitched') s.flags.glitchMut = true;
      if (res.rarity >= 1000) counts.rare++;
      if (res.rarity >= 10000) counts.anom++;
      if (jack && res.aura.id === 'jackpot') counts.jackpot++;
      if (Math.random() < 1 / 1500) counts.voids++;
      const g = got.get(res.key); if (g) g.n++; else got.set(res.key, { res, n: 1 });
      if (!best || res.rarity > best.rarity) best = res;
    }
    done += chunk; voids += counts.voids;
    if (best.rarity > auraKey(s.best).rarity) s.best = best.key;
    s.bestTier = Math.max(s.bestTier || 0, tierIndex(best.rarity));
    s.coins += 77 * counts.jackpot; s.void += counts.voids;
    progress('rolls', chunk);
    if (G.env.weather !== 'clear') progress('biomeRolls', chunk);
    if (counts.rare) progress('rare', counts.rare);
    if (counts.anom) progress('anom', counts.anom);
    addXp(Math.floor(done / 20) - Math.floor((done - chunk) / 20));
    markDirty();
    showBatch(done, got, false);
    await sleep(16);
  }
  if (G !== g0 || !best) return;
  if (voids) toast(`Your rolls dropped ${short(voids)} Void Coin${voids > 1 ? 's' : ''}.`, 'gold');
  showBatch(done, got, true);
  G.batching = false; G.batchTotal = 0;
  markDirty();
  try {
    const cut = s.settings.cutscenes, tier = tierIndex(best.rarity);
    if (cut !== 'off' && tier >= (cut === 'rare' ? 5 : 4)) await cutscene(best);
  } finally {
    if (G) {
      if (best.rarity > auraKey(s.equipped).rarity && s.settings.autoEquip) equip(best.key, true);
      if (best.rarity >= 100000 && G.net) G.net.announce({ name: G.me.name, key: best.key, rarity: best.rarity });
      checkAchievements();
      G.rolling = false;
      updateHud();
      clearTimeout(G.batchHide); G.batchHide = setTimeout(() => { if (G && !G.batching) $q('.oc-batch').classList.add('hidden'); }, 8000);   // after any cutscene, so the list gets seen
    }
  }
}
// what a batch found: the six rarest, with how many of each
function showBatch(done, got, finished) {
  const el = $q('.oc-batch'), total = Math.max(done, G.batchTotal || done);
  el.classList.remove('hidden');
  const top = [...got.values()].sort((a, b) => b.res.rarity - a.res.rarity).slice(0, 6);
  el.innerHTML = `<div class="oc-batch-head"><b>${esc(G.batchLabel || 'Instant Rolls')}</b><span>${finished ? `${short(done)} ${done === 1 ? 'roll' : 'rolls'}` : `Rolling ${short(done)} / ${short(total)}`}</span></div>
    <div class="oc-batch-bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>
    ${top.map(x => `<div class="oc-batch-row"><span class="nm"></span><span class="oc-tier t-${tierOf(x.res.rarity).id}">${tierOf(x.res.rarity).label}</span><b>x${short(x.n)}</b></div>`).join('')}`;
  el.querySelectorAll('.oc-batch-row .nm').forEach((n, i) => paintName(n, top[i].res.name, top[i].res, 'nm'));
  clearTimeout(G.batchHide);
  if (finished) el.onclick = () => el.classList.add('hidden');
}
function offerEquip(key) {
  G.offer = key;
  $q('.oc-rt-actions').classList.remove('hidden');
  clearTimeout(G.offerHide); G.offerHide = setTimeout(() => { if (G && G.offer === key) { G.offer = null; $q('.oc-rt-actions').classList.add('hidden'); $q('.oc-rolltext').classList.add('hidden'); } }, 6000);
}
// Names flicker past, slowing down, then the real one lands.
async function rollAnimation(res, speed) {
  const box = $q('.oc-rolltext'), nameEl = $q('.oc-rt-name'), sub = $q('.oc-rt-sub');
  box.className = 'oc-rolltext rolling';
  const total = ROLL_ANIM_MS / Math.max(1, speed), frames = 11;
  for (let i = 0; i < frames; i++) {
    const a = randomFlicker(i / frames);
    paintName(nameEl, a.name, { aura: a });
    sub.innerHTML = tierLine(a.rarity);
    sound('tick', 300 + i * 40);
    await sleep(total * (0.35 * Math.pow(1.32, i)) / 30);
    if (!G) return;
  }
}
function randomFlicker(progress) {
  const pool = AURAS.filter(a => !a.only).sort((a, b) => a.rarity - b.rarity);
  return Math.random() < 0.08 + progress * 0.1 ? pool[Math.floor(Math.random() * pool.length)] : pool[Math.floor(Math.random() * 16)];
}
// The aura's name in its own style.
function paintName(el, text, res, base = 'oc-rt-name') {
  const aura = res.aura || res;
  el.textContent = text;
  const t = aura.title || {};
  el.className = base + (t.bw ? ' bw' : t.rainbow ? ' rainbow' : t.gold ? ' gold' : t.violet ? ' violet' : '');
  el.style.color = t.bw || t.rainbow || t.gold || t.violet ? '' : (res.mut ? res.mut.color : aura.c);
}
// "1 in 2,048  Shadowed" with the tier in its colour (null is red and black, and glitches).
function tierLine(rarity, mut) {
  const tier = tierOf(rarity);
  return `<span>1 in ${fmt(rarity)}</span><span class="oc-tier t-${tier.id}">${tier.label}</span>${mut ? `<span class="oc-mut" style="color:${mut.color}">${mut.name}</span>` : ''}`;
}
function showResult(res, quick) {
  const box = $q('.oc-rolltext'), nameEl = $q('.oc-rt-name'), sub = $q('.oc-rt-sub');
  box.className = 'oc-rolltext land';
  paintName(nameEl, res.name, res);
  sub.innerHTML = tierLine(res.rarity, res.mut);
  sound('land', tierIndex(res.rarity));
  clearTimeout(G.rollHide);
  G.rollHide = setTimeout(() => { if (G && !G.offer) box.classList.add('hidden'); }, quick ? 1300 : 2600);
}
// The big reveal for very rare auras. 『EQUINOX』: a white ball and a black ball circle each other, then merge.
async function cutscene(res) {
  const cut = $q('.oc-cut'), tier = tierOf(res.rarity), bw = res.aura.title && res.aura.title.bw;
  G.cutting = true; G.cutKey = res.aura.id;
  dropMouse();
  pickMusic();
  if (G.music) G.music.sting(48 + tierIndex(res.rarity), tierIndex(res.rarity) >= 6);
  if (res.aura.id === 'equinox' && !G.cine) { await equinoxCutscene(res, cut); return; }
  cut.className = `oc-cut t-${tier.id}${bw ? ' bw' : ''}`;
  cut.style.setProperty('--c', res.mut ? res.mut.color : res.aura.c);
  cut.innerHTML = `<div class="cut-bg"></div><div class="cut-rays"></div>${bw ? '<div class="cut-orb w"></div><div class="cut-orb b"></div>' : '<div class="cut-star"></div>'}
    <div class="cut-flash"></div><div class="cut-name"></div>${res.aura.sub ? `<div class="cut-subtitle">${esc(res.aura.sub)}</div>` : ''}<div class="cut-sub">${tierLine(res.rarity, res.mut)}</div><button type="button" class="cut-skip">Skip</button>`;
  paintName(cut.querySelector('.cut-name'), res.name, res, 'oc-rt-name cut-name');
  sound('cut', tierIndex(res.rarity));
  const dur = bw ? 7000 : tierIndex(res.rarity) >= 6 ? 5200 : 4000;
  await new Promise(resolve => {
    const done = () => { clearTimeout(tm); resolve(); };
    const tm = setTimeout(done, dur);
    cut.querySelector('.cut-skip').onclick = done;
  });
  if (!G) return;
  cut.classList.add('out');
  setTimeout(() => { if (G) { cut.className = 'oc-cut hidden'; cut.innerHTML = ''; } }, 450);
  G.cutting = false; G.cutKey = null;
  pickMusic();
}
// 『EQUINOX』 plays out in the world, like Sol's: the camera rises over you, a white sun and a black sun circle in
// closer and faster until they meet in an eight-pointed star, then the world turns black and white and the name lands.
function remoteEquinox(f) {
  const c = createEquinoxCinematic(G.scene, new THREE.Vector3(f.x, f.y, f.z), G.camera.position.clone());
  G.fxObjects.push({ update(dt) { const alive = c.update(dt); if (!alive) c.dispose(); return alive; } });
}
async function equinoxCutscene(res, cut) {
  const cvs = G.renderer.domElement;
  G.cine = createEquinoxCinematic(G.scene, G.player.pos.clone(), G.camera.position.clone());
  G.player.avatar.root.visible = true; $q('.oc-crosshair').classList.add('hidden');
  G.root.classList.add('oc-cine');
  if (G.net) G.net.fx({ kind: 'equinox', x: G.player.pos.x, y: G.player.pos.y, z: G.player.pos.z });
  cut.className = 'oc-cut cine bw';
  cut.style.setProperty('--c', '#ffffff');
  cut.innerHTML = `<div class="cut-flash"></div><div class="cut-name"></div><div class="cut-subtitle">${esc(res.aura.sub || '')}</div><div class="cut-sub">${tierLine(res.rarity, res.mut)}</div><button type="button" class="cut-skip">Skip</button>`;
  paintName(cut.querySelector('.cut-name'), res.name, res, 'oc-rt-name cut-name');
  sound('cut', tierIndex(res.rarity));
  let skip = false;
  cut.querySelector('.cut-skip').onclick = () => { skip = true; };
  await new Promise(resolve => {
    const tick = () => {
      if (!G || !G.cine || skip || G.cine.t >= EQUINOX_LENGTH) { resolve(); return; }
      if (G.cine.t >= EQUINOX_MERGE && !cut.classList.contains('show')) { cut.classList.add('show'); cvs.style.filter = 'grayscale(1) contrast(1.25)'; sound('slam'); }
      setTimeout(tick, 30);
    };
    tick();
  });
  if (!G) return;
  if (G.cine) { G.cine.dispose(); G.cine = null; }
  G.filterFor = null;   // the loop puts the biome's own filter back
  G.root.classList.remove('oc-cine');
  cut.classList.add('out');
  setTimeout(() => { if (G) { cut.className = 'oc-cut hidden'; cut.innerHTML = ''; } }, 450);
  G.cutting = false; G.cutKey = null;
  pickMusic();
}
function toggleAuto() {
  if (!canAuto()) { toast('Auto Roll comes with Frixion Plus and higher.', 'warn'); return; }
  G.save.settings.auto = !G.save.settings.auto; refreshToggles(); markDirty();
}
async function toggleQuick() {
  if (!canQuick()) {
    const g = G;
    if (g.buying) return;
    if (g.loadFailed) { toast('Your save didn\'t load, so nothing can be bought now. Reopen the game to try again.', 'warn'); return; }
    if ((API().orbs() || 0) < 5000) { toast('Quick Roll costs 5,000 Orbs. Play Frixion games to earn more.', 'warn'); return; }
    g.buying = true;
    const ok = await API().spendOrbs(5000).catch(() => false).finally(() => { g.buying = false; });
    if (ok) g.save.quickRoll = true;
    if (G !== g) { if (ok) g.saveRef.set({ quickRoll: true }, { merge: true }).catch(() => {}); return; }   // (closed while it was paid: it is still yours)
    if (!ok) { toast('Not enough Orbs for Quick Roll.', 'warn'); return; }
    toast('Quick Roll unlocked. Rolls skip the animation while it is on.', 'gold'); sound('secret'); saveNow();
  }
  G.save.settings.quick = !G.save.settings.quick; refreshToggles(); markDirty();
}
function refreshToggles() {
  const set = (el, ok, onNow, lockText) => { el.classList.toggle('on', ok && onNow); el.classList.toggle('locked', !ok); el.querySelector('b').textContent = !ok ? lockText : onNow ? 'ON' : 'OFF'; };
  set($q('.oc-auto'), canAuto(), !!G.save.settings.auto, 'Plus');
  set($q('.oc-quick'), canQuick(), !!G.save.settings.quick, '5,000 Orbs');
}

// ---------------- small pieces of UI ----------------
const amountHtml = max => `<div class="oc-amt"><button type="button" data-amt="-1">-</button><input type="number" inputmode="numeric" min="1" max="${max}" value="1"><button type="button" data-amt="1">+</button><button type="button" data-amt="max">Max</button></div>`;
const amountOf = (el, max) => { const i = el.querySelector('.oc-amt input'); return Math.max(1, Math.min(max, Math.floor(+(i && i.value) || 1))); };
function wireAmount(el, max) {
  const i = el.querySelector('.oc-amt input'); if (!i) return;
  i.onkeydown = e => e.stopPropagation();
  el.querySelectorAll('[data-amt]').forEach(b => b.onclick = () => { i.value = b.dataset.amt === 'max' ? max : Math.max(1, Math.min(max, (Math.floor(+i.value) || 1) + +b.dataset.amt)); });
}
function confirmBox(text, ok = 'Yes') {
  return new Promise(res => {
    const box = document.createElement('div'); box.className = 'oc-confirm';
    box.innerHTML = `<div class="oc-confirm-card"><p>${esc(text)}</p><div><button type="button" class="oc-btn bad" data-y>${esc(ok)}</button><button type="button" class="oc-btn" data-n>Cancel</button></div></div>`;
    $q('.oc-panel').appendChild(box);
    const done = v => { box.remove(); res(v); };
    box.querySelector('[data-y]').onclick = () => done(true); box.querySelector('[data-n]').onclick = () => done(false);
    box.onclick = e => { if (e.target === box) done(false); };
  });
}
// ---------------- the HUD ----------------
const BUFF_ROW = 6;   // potions shown before the expand button
// "237h 0m", "12m 5s", "40s", like Sol's
function buffTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
const pct = v => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
function effectText(o) { return [o.luck ? `${pct(o.luck)} luck` : '', o.speed ? `${pct(o.speed)} roll speed` : ''].filter(Boolean).join(', ') || 'Something strange.'; }
// the little card over a potion: its name, what it does and how long it has left
function showBuffTip(k) {
  const tip = $q('.oc-tip'), t = G.buffTips && G.buffTips[k], el = t && G.root.querySelector(`.oc-buff[data-k="${CSS.escape(k)}"]`);
  if (!el) { tip.classList.add('hidden'); G.tipKey = null; return; }
  G.tipKey = k;
  tip.innerHTML = `<b style="color:${t.color}">${esc(t.name)}</b><span>${esc(t.text || '')}</span><small>${esc(t.left)}</small>`;
  tip.classList.remove('hidden');
  const r = el.getBoundingClientRect(), box = G.root.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(6, Math.min(box.width - w - 6, r.left - box.left + r.width / 2 - w / 2)) + 'px';
  tip.style.top = Math.max(6, r.top - box.top - h - 8) + 'px';
}
function updateHud() {
  if (!G || !G.save) return;
  const s = G.save, env = G.env, n = now(), sn = srvNow(), b = buffs(), ws = G.worldState || {};
  const luck = luckNow(b);
  // bottom left, like Sol's: the biome in brackets, the time of day, then money
  const limbo = G.world.inLimbo(G.player.pos), w = limbo ? WEATHERS.limbo : WEATHERS[env.weather] || WEATHERS.clear;
  const left = env.weather !== 'clear' && !limbo ? weatherEndsAt(sn, ws) - sn : 0;
  $q('.oc-biome').innerHTML = `<span style="color:${w.color}">[ ${w.name.toUpperCase()} ]</span>${left > 0 ? `<small>${fmtTime(left)}</small>` : ''}`;
  $q('.oc-daytime').textContent = env.time === 'day' ? 'DAYTIME' : 'NIGHTTIME';
  const sl = ws.luck && ws.luck.until > sn ? ws.luck : null;
  $q('.oc-luckline').innerHTML = `Luck <b>${x2(luck)}x</b><span class="sep"></span>Speed <b>${x2(b.speed)}x</b>${sl ? `<span class="sep"></span><b class="oc-server">SERVER LUCK x${sl.mult} ${fmtTime(sl.until - sn)}</b>` : ''}`;
  $q('.oc-money').innerHTML = `<span class="oc-pill coin">$ ${short(s.coins)}</span><span class="oc-pill f">F ${short(s.f)}</span>${s.void ? `<span class="oc-pill void">V ${short(s.void)}</span>` : ''}`;
  // potions at work, bottom right like Sol's: one icon per potion (with a count), hover or tap one to see what it does,
  // and only the first row until you press the expand button
  const chips = [];
  const chip = (k, p, label, tip, next) => chips.push({ k, tip, html: `<div class="oc-buff${next ? ' next' : ''}" data-k="${esc(k)}">${potionArt(p)}<b>${label}</b></div>` });
  activeEffects().filter((e, i, arr) => arr.findIndex(x => x.id === e.id && !x.out === !e.out) === i).forEach(e => {
    const p = POTION[e.id];
    chip('e:' + e.id + (e.out ? ':o' : ''), p, buffTime(e.until - n), { name: p.name + (e.out ? ': ' + e.out.name : ''), color: p.color, text: e.out ? effectText(e.out) : p.desc, left: 'Ends in ' + buffTime(e.until - n) });
  });
  const queued = new Map(), perRoll = new Map();
  G.queued.forEach(id => queued.set(id, (queued.get(id) || 0) + 1));
  G.rollBuffs.forEach(r => perRoll.set(r.id, (perRoll.get(r.id) || 0) + r.left));
  queued.forEach((c, id) => chip('q:' + id, POTION[id], c > 1 ? 'x' + short(c) : 'next', { name: POTION[id].name, color: POTION[id].color, text: POTION[id].desc, left: c > 1 ? `${short(c)} waiting, one per roll` : 'Works on your next roll' }, true));
  perRoll.forEach((left, id) => { const p = POTION[id] || { name: 'Gemstone Gauntlet', color: '#ff6ec7', shape: 'gem', desc: 'A gem lit up: extra luck or roll speed.' }; chip('r:' + id, p, short(left), { name: p.name, color: p.color, text: p.desc, left: `${short(left)} ${left === 1 ? 'roll' : 'rolls'} left` }, true); });
  G.buffTips = Object.fromEntries(chips.map(c => [c.k, c.tip]));
  const shown = G.buffsOpen ? chips : chips.slice(0, BUFF_ROW);
  let html = shown.map(c => c.html).join('');
  if (chips.length > BUFF_ROW) html += `<button type="button" class="oc-buff-more" data-more title="${G.buffsOpen ? 'Show less' : 'Show all'}">${G.buffsOpen ? IC.close : '+' + (chips.length - BUFF_ROW)}</button>`;
  const buffsEl = $q('.oc-buffs');
  if (buffsEl.dataset.h !== html) { buffsEl.innerHTML = html; buffsEl.dataset.h = html; }
  if (G.tipKey) showBuffTip(G.tipKey);
  renderBossBar();
  $q('.oc-opfun').classList.toggle('hidden', !opfun());
  // the Roll button counts towards the bonus roll: 9/10 means the next one is twice as lucky (gears can change it)
  const bi = bonusInfo(), c = s.rolls % bi.every;
  $q('.oc-roll-count').textContent = bi.none ? 'No bonus roll' : bi.all ? `Every roll x${bi.all}` : `${c}/${bi.every}${bi.mult !== 2 ? ` (x${bi.mult})` : ''}`;
  $q('.oc-roll').classList.toggle('bonus', !bi.none && !bi.all && c === bi.every - 1);
}
function renderPlayers() {
  const el = $q('.oc-players');
  const rows = [];
  const roster = G.net && G.net.roster ? G.net.roster : {};
  const list = Object.entries(roster).map(([uid, d]) => ({ uid, name: d.name || uid, rolls: uid === G.me.uid ? G.save.rolls : d.rolls || 0, aura: uid === G.me.uid ? G.save.equipped : d.aura, title: uid === G.me.uid ? G.save.title : d.title }));
  if (!list.some(r => r.uid === G.me.uid)) list.push({ uid: G.me.uid, name: G.me.name, rolls: G.save.rolls, aura: G.save.equipped, title: G.save.title });
  list.sort((a, b) => b.rolls - a.rolls);
  for (const r of list.slice(0, 12)) {
    const a = auraKey(r.aura || 'common');
    // like Sol's, your leaderboard title sits under your name with its little picture
    const ttl = r.title ? `<span class="t">${titleArt(r.title, 'oc-ttl')}<small style="color:${titleInfo(r.title).color}">${esc(r.title)}</small></span>` : '';
    rows.push(`<div class="oc-pl-row${r.uid === G.me.uid ? ' me' : ''}"><span class="n"><span class="nm">${esc(r.name)}</span>${ttl}</span><span class="r">${num(r.rolls)}</span><span class="a" style="color:${a.mut ? a.mut.color : a.aura.c}">${esc(a.name)}</span></div>`);
  }
  const html = `<div class="oc-pl-head"><span class="n">Players (${list.length})</span><span class="r">Rolls</span><span class="a">Aura</span></div>${rows.join('')}`;
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
}
function toast(text, kind) {
  if (!G) return;
  const box = $q('.oc-toasts');
  const el = document.createElement('div');
  el.className = 'oc-toast ' + (kind || '');
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 3800);
  setTimeout(() => el.remove(), 4300);
}
// Someone in the lobby rolled something very rare.
// Rare rolls from everyone, in the chat's Server tab (Settings, Miscellaneous can turn them off).
function announce(a) {
  if (G.save.settings.serverRolls === false) return;
  const { aura, mut, name, rarity } = auraKey(a.key);
  if (rarity < 100000) return;   // (only these are ever announced)
  if (G.chat) G.chat.system(`[Server]: ${a.name} HAS FOUND ${name.toUpperCase()}, CHANCE OF 1 IN ${short(rarity).toUpperCase()}`, mut ? mut.color : aura.c === '#ffffff' ? '#e0e0e0' : aura.c, 'server');
  if (tierIndex(rarity) < 4) return;
  const el = $q('.oc-announce');
  el.innerHTML = `<span>${esc(a.name)} HAS FOUND</span><b class="oc-ann-name"></b><span>1 IN ${short(rarity).toUpperCase()}</span>`;
  paintName(el.querySelector('.oc-ann-name'), name, { aura, mut }, 'oc-rt-name oc-ann-name');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  sound('announce');
}
function announceWeather(w, was) {
  const W = WEATHERS[w] || WEATHERS.clear;
  if (G.chat) {
    if (w === 'clear') G.chat.system(`[Server]: The ${(WEATHERS[was] || W).name.toUpperCase()} biome has ended.`, '#bdbdbd');
    else G.chat.system(`[Server]: A ${W.name.toUpperCase()} biome has started! ${W.desc}`, W.color);
  }
  if (w !== 'clear') { sound('weather'); pickMusic(); }
}

// ---------------- music: your aura's theme, a rarer one nearby, or the biome's ----------------
function pickMusic() {
  if (!G || !G.music) return;
  const n = now();
  let id, v;
  if (G.cutting && G.cutKey) { id = 'aura:' + G.cutKey; v = Math.max(vol('mine'), 0.6); }
  else if (G.jukebox && G.player.pos.distanceTo(G.world.rooms.jukebox) < 30) { id = G.jukebox; v = Math.max(vol('music'), 0.5); }
  else if (G.cmdColliders || (G.xfight && G.xfight.near(G.player.pos))) { id = 'biome:xboss'; v = Math.max(vol('music'), 0.5); }
  else if (G.crawler && !G.crawler.dying && G.player.pos.distanceTo(G.world.arena) < 70) { id = 'biome:raid'; v = Math.max(vol('music'), 0.45); }
  else if (G.world.inLimbo(G.player.pos)) { id = 'biome:limbo'; v = Math.max(vol('music'), 0.4); }
  else {
    let best = null;
    const mine = auraKey(G.save.equipped);
    if (vol('mine') > 0 && tierIndex(mine.aura.rarity) >= 1) best = { id: mine.aura.id, r: mine.aura.rarity, v: vol('mine') };
    if (vol('others') > 0) for (const o of G.others.values()) {
      if (!o.placed || !o.key) continue;
      const a = auraKey(o.key).aura, d = o.pos.distanceTo(G.player.pos);
      if (d < 30 && tierIndex(a.rarity) >= 1 && (!best || a.rarity > best.r)) best = { id: a.id, r: a.rarity, v: vol('others') * Math.max(0.3, 1 - d / 30) };
    }
    if (best) { id = 'aura:' + best.id; v = best.v; }
    else { id = 'biome:' + (G.env.weather === 'clear' ? 'clear-' + G.env.time : G.env.weather); v = vol('music'); }
  }
  G.music.play(id, v);
}

// ---------------- aura moves: Z X C V attack, F moves you ----------------
// near The Crawler, anyone without a Z move can punch it
const PUNCH = { key: 'z', kind: 'punch', name: 'Punch', cd: 0.55, dmg: 6, color: '#ffffff', tier: 0 };
function shownMoves() { const near = G.crawler && !G.crawler.dying && G.player.pos.distanceTo(G.world.arena) < 60; return near && !G.moves.some(m => m.key === 'z') ? [PUNCH, ...G.moves] : G.moves; }
function renderAbilities() {
  const el = $q('.oc-abilities');
  if (!el) return;
  const list = shownMoves(); G.nearArena = list !== G.moves;
  // rebuilt only when the moves change, so the buttons (and their cooldowns) never blink
  const sig = list.map(m => `${m.key}:${m.name}:${m.color}`).join('|');
  if (el.dataset.sig !== sig || !G.abBtns) {
    el.dataset.sig = sig;
    el.innerHTML = list.map(m => `<button type="button" class="oc-ab" data-move="${m.key}" style="--c:${m.color}"><kbd>${m.key.toUpperCase()}</kbd><span>${esc(m.name)}</span><i class="cd"></i><b class="cdn"></b></button>`).join('');
    G.abBtns = list.map((m, i) => { const b = el.children[i]; return { m, b, cd: b.querySelector('.cd'), cdn: b.querySelector('.cdn'), k: -1, t: null, on: null }; });
  }
  el.classList.toggle('hidden', !list.length);
  updateAbilityCds();
}
// Every frame: a dark bar that drains, with the seconds left on top of it. The shield's counts down while an axe has
// knocked it out of your hands, and it lights up while you hold it up.
function updateAbilityCds() {
  const n = now(), p = G.player;
  for (const a of G.abBtns || []) {
    const m = a.m, shield = m.kind === 'shield', B = m.kind === 'eqbeam' ? G.eqBeam : null;
    let left = shield ? (opfun() ? 0 : Math.max(0, (p.shieldOffUntil || 0) - n)) : Math.max(0, (G.moveCd[m.key] || 0) - n), full = shield ? 5000 : m.cd * 1000;
    if (B) { left = Math.max(0, B.phase === 'charge' ? B.fireAt - n : B.fireAt + EQ.fire - n); full = B.phase === 'charge' ? EQ.charge : EQ.fire; }
    const k = full > 0 ? Math.min(1, left / full) : 0, state = B ? (B.phase === 'charge' ? 'chg' : 'firing') : left > 0 ? 'cooling' : '';
    const txt = left <= 0 ? '' : left >= 10000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1);
    if (a.k !== k) { a.k = k; a.cd.style.transform = `scaleY(${k})`; }
    if (a.t !== txt) { a.t = txt; a.cdn.textContent = txt; }
    if (a.s !== state) { a.s = state; ['cooling', 'chg', 'firing'].forEach(c => a.b.classList.toggle(c, c === state)); }
    const on = (shield && !!p.blocking) || !!B;
    if (a.on !== on) { a.on = on; a.b.classList.toggle('on', on); }
  }
}
function useMove(key) {
  if (!G || !G.playing || G.portraitBlock || G.free.on) return;
  const m = shownMoves().find(x => x.key === key);
  if (!m) return;
  const n = now();
  if (!opfun() && (G.moveCd[key] || 0) > n) return;
  if (CMDKINDS.has(m.kind)) { cmdMove(m, n); return; }
  if (XKINDS.has(m.kind)) { xMove(m, n); return; }
  if (EQKINDS.has(m.kind)) { eqMove(m, n); return; }
  G.moveCd[key] = opfun() ? 0 : n + m.cd * 1000;
  G.player.act = { kind: 'cast', t0: n, dur: 260 };   // team null puts its shields up when you go for them
  const p = G.player, aim = (m.kind === 'beam' || m.kind === 'vortex') && /^(legacyequinox|equinox)$/.test(auraKey(G.save.equipped).aura.id) ? aimPoint() : null;
  const yaw = aim ? Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z) : p.yaw, d = { x: Math.sin(yaw), z: Math.cos(yaw) };
  if (aim) { p.yaw = yaw; p.avatar.root.rotation.y = yaw; }   // the old 『EQUINOX』 aims at the mouse
  const f = { kind: m.kind === 'punch' ? 'burst' : m.kind, r: m.kind === 'punch' ? 2.4 : m.r, x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +yaw.toFixed(3), c: m.color, tier: m.tier, len: m.len, w: m.w, dist: m.dist, n: m.n, range: m.range, dur: m.dur, seed: Math.floor(Math.random() * 1e6) };
  if (aim && m.kind === 'vortex') f.dist = +Math.max(4, Math.min(40, Math.hypot(aim.x - p.pos.x, aim.z - p.pos.z))).toFixed(2);
  if (m.kind === 'dash') { p.dash = { x: d.x * m.dist * 4, z: d.z * m.dist * 4, t: 0.22 }; Object.assign(f, { x2: p.pos.x + d.x * m.dist, y2: p.pos.y, z2: p.pos.z + d.z * m.dist }); }
  if (m.kind === 'blink') { const to = p.pos.clone().add(new THREE.Vector3(d.x * m.dist, 0.5, d.z * m.dist)); Object.assign(f, { x2: to.x, y2: to.y, z2: to.z }); p.pos.copy(to); p.vel.set(0, 0, 0); p.tpAt = n; sound('teleport'); }
  if (m.kind === 'leap') { p.vel.y = Math.sqrt(2 * GRAVITY * m.h); p.onGround = false; p.dash = { x: d.x * m.dist * 1.6, z: d.z * m.dist * 1.6, t: 0.6 }; Object.assign(f, { x2: p.pos.x + d.x * m.dist, y2: p.pos.y + m.h, z2: p.pos.z + d.z * m.dist }); }
  if (m.kind === 'flight' && m.toggle) { p.flyToggle = !p.flyToggle; p.flyUntil = 0; f.dur = 0.8; toast(p.flyToggle ? `${m.name}: flight on. ${G.touch ? 'Jump goes up, Down goes down. Tap the move again to land.' : 'Space goes up, Q goes down. Press F again to land.'}` : `${m.name}: flight off.`); }
  else if (m.kind === 'flight') { p.flyUntil = n + m.dur * 1000; toast(`${m.name}: you can fly for ${m.dur} seconds. ${G.touch ? 'Jump goes up, Down goes down.' : 'Space goes up, Q goes down.'}`); }
  Object.keys(f).forEach(k => { if (f[k] === undefined || Number.isNaN(f[k])) delete f[k]; });   // the database refuses empty values
  const fx = castFx(G.scene, f); if (fx) G.fxObjects.push(fx);
  if (G.net) {
    G.net.fx(f);
    if (p.pvp && m.dmg) for (const h of hitTest(f, pvpTargets())) { sendHit(h.uid, { dmg: m.dmg, kx: h.kx, kz: h.kz, by: G.me.name, aura: auraKey(G.save.equipped).name, move: m.name }); twinsNote('p:' + String(h.uid).split('#')[0]); }
  }
  if (raidHitFrom(m.kind === 'punch' ? { kind: 'punch' } : f, m.dmg)) twinsNote('raid');
  { const ids = bossHit(m.kind === 'punch' ? { kind: 'punch' } : f, m.dmg); if (ids.length) twinsNote(ids[0]); }
  if (G.twins) twinsMirror(m, f);
  G.save.stats.moves++; progress('moves');
  sound('attack', m.tier);
  updateAbilityCds();
}
function togglePvp() {
  const p = G.player;
  p.pvp = !p.pvp; p.hp = 100;
  renderBossBar();
  drawMyTag();
  if (G.net) G.net.update({ pvp: p.pvp });
  toast(p.pvp ? 'PvP on. Your aura\'s moves hit other players who have PvP on.' : 'PvP off. Other players can\'t hit you.');
}
function updateHp() { const p = G.player; $q('.oc-hp i').style.width = Math.max(0, p.hp) + '%'; $q('.oc-hp span').textContent = Math.max(0, Math.round(p.hp)); }
// What another player's game says it did to you. Their page could say anything, so: only from somebody who is here with PvP
// on and near enough (the longest move reaches about 140 studs), with numbers a move can have, and under their real name.
// A knockout only counts if you did hit them.
function cleanHit(h) {
  const who = G.net && G.net.roster[h.from], o = G.others.get(h.from), p = G.player;
  if (!who || !o || !o.placed) return null;
  const num = (v, max) => (Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0), text = v => { const t = String(v || '').slice(0, 40); return typeof window.applyMessageFilter === 'function' ? window.applyMessageFilter(t) : t; };
  const by = who.name || h.from;
  if (h.ko) { const at = G.hitAt && G.hitAt.get(h.from); if (!at || now() - at > 10000) return null; G.hitAt.delete(h.from); return { ko: true, by, from: h.from }; }
  if (!who.pvp || Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) > 170) return null;
  return { from: h.from, by: /'s Reflection$/.test(h.by) ? by + "'s Reflection" : by, dmg: Math.max(0, num(h.dmg, 300)), kx: num(h.kx, 80), kz: num(h.kz, 80), vy: Math.max(0, num(h.vy, 60)), aura: text(h.aura), move: text(h.move),
    ...(Number.isFinite(h.fx) && Number.isFinite(h.fz) ? { fx: h.fx, fz: h.fz } : {}), ...(h.bot === 0 || h.bot === 1 ? { bot: h.bot } : {}), axe: !!h.axe, smash: !!h.smash, eq: !!h.eq, reflect: !!h.reflect };
}
function takeHit(raw) {
  const p = G.player, h = cleanHit(raw);
  if (!h) return;
  if (h.ko) {   // you knocked someone out
    G.save.stats.kos++;
    const g = G.save.quests.side.gladiator;
    if (g && g.state === 'active') { g.ko = (g.ko || 0) + 1; if (g.ko >= 5) { g.state = 'done'; toast('Side quest done: Gladiator. ' + giveReward({ potions: { gladiator: 3 } }), 'gold'); } }
    toast(`You knocked out ${h.by}.`, 'gold'); markDirty(); return;
  }
  if (!p.pvp) return;
  if (h.bot !== undefined) { twinHurt(+h.bot, h.dmg || 0, 'p:' + h.from); return; }   // they hit one of your reflections
  const from = h.fx !== undefined ? [h.fx, h.fz] : [p.pos.x - (h.kx || 0), p.pos.z - (h.kz || 0)];
  if (!h.smash && blocks(from[0], from[1])) { shieldHit(h.axe); p.knock = { x: (h.kx || 0) * 0.25, z: (h.kz || 0) * 0.25 }; return; }
  if (h.from && h.dmg > 0) { twinsNote('p:' + h.from); if (!h.reflect && ((G.equilized || {})['p:' + h.from] || 0) > now() && G.net) G.net.hit(h.from, { dmg: Math.max(1, Math.round(h.dmg * EQ.reflect)), by: G.me.name, aura: '『EQUINOX』', move: 'Equilized', reflect: 1 }); }
  if (h.eq) setEffect('equilized', EQ.eqFor);   // their beam Equilized you
  p.hp -= soak(h.dmg || 0);
  p.knock = { x: h.kx || 0, z: h.kz || 0 }; p.vel.y = h.vy || 12; p.onGround = false;
  if (h.dmg > 0) { G.root.classList.remove('oc-hurt'); void G.root.offsetWidth; G.root.classList.add('oc-hurt'); sound('hurt'); }
  if (p.hp <= 0 && !xTotemPop()) {
    toast(`${h.by || 'Someone'} knocked you out with ${h.move || h.aura || 'their aura'}.`, 'warn');
    if (G.net && h.from) G.net.hit(h.from, { ko: true, by: G.me.name });
    p.hp = 100; p.pos.copy(G.world.spawn); p.vel.set(0, 0, 0); p.knock = null;
    diedForReal();
  }
  renderBossBar();
  drawMyTag();
}

// ---------------- ____X____'s aura: fight like him ----------------
// M1 swings his sword. M2 (the right mouse button) raises his shield for as long as it is held: it stops hits from the
// front, and an axe knocks it down for 5 seconds, like Minecraft. Z: a tap throws a wind charge at your feet that
// launches you up; held, it pearl-catches (up to 3). X swings his axe. C eats an enchanted golden apple: Regeneration
// until you are full, and 8 golden hearts on top that take damage first and never heal back (Absorption). V asks who
// to lock on to, then wind charge, pearl, wind charge, pearl: very high, across to them in spear lunges, and down on
// them with the mace. F is a spear lunge, which goes further from the air. His sword is in your right hand and his shield on your left arm, for you and for everyone who sees you.
const XKINDS = new Set(['sword', 'axe', 'shield', 'wind', 'egap', 'spearmace', 'lunge']);
const xMoveOf = kind => (G.moves || []).find(m => m.kind === kind);
function xMove(m, n) {
  const p = G.player;
  if (p.xdive) return;
  if (m.kind === 'shield') { setBlock(true); return; }
  if (p.eating) return;
  if (m.kind === 'spearmace') { openLockOn(m); return; }
  if (p.blocking && (m.kind === 'sword' || m.kind === 'axe' || m.kind === 'egap')) {   // like Minecraft: no swinging or eating behind the shield
    if (n - (p.blockHint || 0) > 4000) { p.blockHint = n; toast('Let go of the shield (right mouse button) to swing or eat.'); }
    return;
  }
  G.moveCd[m.key] = opfun() ? 0 : n + m.cd * 1000;
  if (m.kind === 'sword' || m.kind === 'axe') xMelee(m);
  else if (m.kind === 'egap') { p.eating = { until: n + 1600 }; xHold(p.avatar, 'apple'); }
  else if (m.kind === 'lunge') xLunge();
  else if (m.kind === 'wind') zStart(m);
  G.save.stats.moves++; progress('moves'); updateAbilityCds();
}
// the sword (or axe) in the right hand, and the shield, which hangs at the side and comes round in front to block
function xGear(av, on) {
  if (!on) { if (av.xgear) { av.xgear.items.forEach(it => it.parent && it.parent.remove(it)); av.xgear.shield.parent && av.xgear.shield.parent.remove(av.xgear.shield); av.xgear = null; } return; }
  if (av.xgear) return;
  const shield = makeShield(0.62), side = new THREE.Group(), front = new THREE.Group();
  side.position.set(0.72, -1.55, 0.2); side.rotation.y = Math.PI / 2 - 0.3; av.leftArm.add(side);
  front.position.set(0.3, 3.05, 1.2); front.rotation.y = -0.18; av.body.add(front);
  side.add(shield);
  av.xgear = { shield, side, front, items: new Map(), held: null };
}
function xHold(av, id) {
  const g = av.xgear; if (!g || g.held === id) return;
  g.held = id;
  g.items.forEach(it => { it.visible = false; });
  let it = g.items.get(id);
  if (!it) {
    const small = id === 'apple' || id === 'pearl' || id === 'wind';
    it = makeItem(id, small ? 0.9 : 1.7, !small);
    if (id === 'spear') { it.scale.setScalar(0.62); it.rotation.x = Math.PI / 2; it.position.set(0, -1.9, -0.25); }
    else { it.rotation.set(0, Math.PI / 2, -Math.PI / 4); it.position.set(0, -1.95, 0.32); }
    av.rightArm.add(it); g.items.set(id, it);
  }
  it.visible = true;
}
const xShieldUp = (av, up) => { const g = av.xgear; if (!g) return; const to = up ? g.front : g.side; if (g.shield.parent !== to) to.add(g.shield); };
// what the body is doing right now (a swing, eating, the shield up), for the animation
function xAct(who) {
  const n = now(), a = who.act && n - who.act.t0 < who.act.dur ? { kind: who.act.kind, k: (n - who.act.t0) / who.act.dur } : null;
  const act = a || (who.eating ? { kind: 'eat' } : null);
  return who.blocking ? { ...(act || {}), block: true } : act;
}

// ---- the shield ----
function setBlock(on) {
  const p = G.player, n = now();
  if (on && !opfun() && (p.shieldOffUntil || 0) > n) { if (n - (p.blockWarned || 0) > 1500) { p.blockWarned = n; toast(`Your shield is down for ${Math.ceil((p.shieldOffUntil - n) / 1000)} more seconds.`, 'warn'); } return; }
  if (on && (!xMoveOf('shield') || p.xdive)) return;
  if (!!p.blocking === !!on) return;
  p.blocking = !!on;
  if (on) sound('shieldup');
  if (G.net) G.net.update({ blk: on ? 1 : null });
  updateAbilityCds();
}
// is a hit from (fx, fz) in front of you while your shield is up?
function blocks(fx, fz) {
  const p = G.player;
  if (!p.blocking || fx === undefined || fx === null) return false;
  const dx = fx - p.pos.x, dz = fz - p.pos.z, d = Math.hypot(dx, dz) || 1;
  return (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d > 0.15;
}
function shieldHit(axe) {
  const p = G.player;
  sound('block');
  if (!axe || opfun()) return;
  p.blocking = false; p.shieldOffUntil = now() + 5000;
  sound('shieldbreak'); toast('An axe knocked your shield down for 5 seconds.', 'warn');
  if (G.net) G.net.update({ blk: null });
}
// Absorption, the golden hearts: they take damage first
function soak(dmg) { const p = G.player; if (!p.absorb || dmg <= 0) return dmg; const a = Math.min(p.absorb, dmg); p.absorb -= a; return dmg - a; }

// ---- the sword and the axe ----
function xMelee(m) {
  const p = G.player, axe = m.kind === 'axe', yaw = p.yaw, d = { x: Math.sin(yaw), z: Math.cos(yaw) }, reach = axe ? 5.6 : 5;
  p.act = { kind: axe ? 'axe' : 'swing', t0: now(), dur: axe ? 550 : 360 };
  xHold(p.avatar, axe ? 'axe' : 'sword');
  const f = { kind: 'mcsweep', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +yaw.toFixed(3), axe: axe ? 1 : 0 };
  mcFx(f, true); if (G.net) G.net.fx(f);
  if (G.net && p.pvp) for (const o of G.others.values()) {
    if (!o.placed || o.away || !o.data || !o.data.pvp) continue;
    const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, dist = Math.hypot(dx, dz);
    if (dist > reach || Math.abs(o.pos.y - p.pos.y) > 4 || (dx * d.x + dz * d.z) / (dist || 1) < 0.2) continue;
    G.net.hit(o.uid, { dmg: m.dmg, kx: d.x * 16, kz: d.z * 16, fx: f.x, fz: f.z, by: G.me.name, aura: '____X____', move: m.name, axe: axe ? 1 : 0 });
  }
  bossHit({ kind: 'melee', r: reach, x: p.pos.x, z: p.pos.z, yaw, axe: axe ? 1 : 0 }, m.dmg);
  raidHitFrom({ kind: 'punch' }, m.dmg);
}

// ---- the enchanted golden apple: 1.6 seconds of eating, then Regeneration and 8 golden hearts ----
function eatTick() {
  const p = G.player, n = now();
  if (!p.eating) return;
  if ((p.eating.chew || 0) < n) { p.eating.chew = n + 240; sound('eat'); G.fxObjects.push(MCFX.crumbs(G.scene, p.pos.x + Math.sin(p.yaw) * 0.7, p.pos.y + 4.4, p.pos.z + Math.cos(p.yaw) * 0.7)); }
  if (n < p.eating.until) return;
  p.eating = null;
  p.regenUntil = n + 20000; p.absorb = 80; p.absorbUntil = n + 120000;
  const f = { kind: 'mcheal', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  toast('Enchanted Golden Apple: Regeneration, and 8 golden hearts.', 'gold');
  xHold(p.avatar, 'sword');
  renderBossBar();
}

// ---- the spear-mace: pick who, then up and down on them ----
function lockTargets() {
  const p = G.player, out = [];
  for (const t of bossTargets()) out.push({ ...t, kind: 'boss' });
  const r = G.raid, a = G.world.arena;   // The Crawler, while it's up
  if (G.crawler && !G.crawler.dying && r && !r.dead && !r.gone && r.until > srvNow()) out.push({ id: 'crawler', name: 'The Crawler', pos: new THREE.Vector3(a.x, 0, a.z), kind: 'raid' });
  if (p.pvp) for (const o of G.others.values()) if (o.placed && !o.away && o.data && o.data.pvp) out.push({ id: 'p:' + o.uid, uid: o.uid, name: o.data.name || o.uid, pos: o.pos, kind: 'player' });
  for (const t of out) t.d = t.pos.distanceTo(p.pos);
  return out.filter(t => t.d < 220).sort((a, b) => a.d - b.d);
}
function openLockOn(m) {
  const list = lockTargets();
  if (!list.length) { toast('No target to lock on to. Turn PvP on in Settings, or find ____X____, _________ or The Crawler.', 'warn'); return; }
  const el = $q('.oc-lockon');
  el.innerHTML = `<div class="oc-lockon-card"><b>${esc(m.name)}: who?</b><button type="button" data-lock="nearest"><kbd>1</kbd><span>Nearest</span><small>${esc(list[0].name)}, ${Math.round(list[0].d)} studs</small></button>${list.slice(0, 8).map((t, i) => `<button type="button" data-lock="${esc(t.id)}"><kbd>${i + 2}</kbd><span>${esc(t.name)}</span><small>${Math.round(t.d)} studs</small></button>`).join('')}<button type="button" class="cancel" data-lock="">Cancel <small>(Esc)</small></button></div>`;
  el.classList.remove('hidden');
  G.lockOn = { m, list };
  el.querySelectorAll('[data-lock]').forEach(b => b.onclick = () => pickLock(b.dataset.lock));
}
function pickLock(id) {
  const L = G.lockOn; $q('.oc-lockon').classList.add('hidden'); G.lockOn = null;
  if (!L || !id) return;
  const t = id === 'nearest' ? L.list[0] : L.list.find(x => x.id === id);
  if (!t) return;
  if (t.kind === 'raid') { const dx = G.player.pos.x - t.pos.x, dz = G.player.pos.z - t.pos.z, d = Math.hypot(dx, dz) || 1; t.land = new THREE.Vector3(t.pos.x + dx / d * 4, 0, t.pos.z + dz / d * 4); }   // beside the worm, not inside it
  G.moveCd[L.m.key] = opfun() ? 0 : now() + L.m.cd * 1000; updateAbilityCds();
  const p = G.player;
  setBlock(false); p.eating = null;
  if (L.m.kind === 'ejoust') { startJoust(L.m, t); return; }
  if (L.m.kind === 'emace') { startEmace(L.m, t); return; }
  // more pearl catches (higher up) the further away they are: 2 close by, up to 6 from across the map
  const far = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z), catches = Math.max(2, Math.min(6, 2 + Math.floor((far - 30) / 25)));
  p.xdive = { m: L.m, t, t0: now(), stage: 0, peak: p.pos.y, start: p.pos.y, catches, diveAt: catches * 0.5 + 0.05 };
  G.save.stats.moves++; progress('moves');
}
const lockPos = t => { if (t.kind === 'player') { const o = G.others.get(t.uid); return o && o.placed ? o.pos : null; } if (t.kind === 'raid') return G.crawler && !G.crawler.dying ? t.land : null; const cur = bossTargets().find(x => x.id === t.id); return cur ? cur.pos : null; };
// every frame of the spear-mace (instead of walking): a wind charge and a pearl catch, again and again (more of them
// the further away they are), then down on them, homing all the way
function diveTick(dt) {
  const p = G.player, D = p.xdive, t = (now() - D.t0) / 1000;
  const at = () => ({ x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) });
  const send = f => { mcFx(f, true); if (G.net) G.net.fx(f); };
  const step = k => (D.stage < k ? ((D.stage = k), true) : false);
  for (let c = 0; c < D.catches; c++) {
    const t0 = c * 0.5;
    if (t >= t0 && step(c * 3 + 1)) { xHold(p.avatar, 'wind'); send({ kind: 'mcgust', ...at() }); p.vel.set(0, c ? 40 : 46, 0); p.onGround = false; }
    if (t >= t0 + 0.22 && step(c * 3 + 2)) { xHold(p.avatar, 'pearl'); send({ kind: 'mcthrow', ...at() }); }
    if (t >= t0 + 0.42 && step(c * 3 + 3)) { const from = at(); p.pos.y += 14; send({ kind: 'mcpearl', ...from, y2: +p.pos.y.toFixed(2) }); p.vel.y = Math.max(p.vel.y, 8); }
  }
  D.peak = Math.max(D.peak, p.pos.y);
  if (t < D.diveAt) { p.vel.x = 0; p.vel.z = 0; p.vel.y -= GRAVITY * dt; p.pos.y += p.vel.y * dt; return; }
  // then across to them in spear lunges, as many as it takes (each as far as an F lunge from the air), staying up
  // high, and down on them with the mace from above, faster from higher up
  const tp = lockPos(D.t) || D.last || p.pos;
  D.last = new THREE.Vector3(tp.x, tp.y, tp.z);
  const hx = tp.x - p.pos.x, hz = tp.z - p.pos.z, hd = Math.hypot(hx, hz) || 1;
  if (D.stage <= 100 && hd > 8 && (D.lunges || 0) < 40 && t < D.diveAt + 14) {
    step(100);
    if (D.lungeAt === undefined || t - D.lungeAt >= 0.3) {
      D.lungeAt = t; D.lunges = (D.lunges || 0) + 1; xHold(p.avatar, 'spear'); p.yaw = Math.atan2(hx, hz);
      send({ kind: 'mclunge', ...at(), yaw: +p.yaw.toFixed(3) });
    }
    const sp = t - D.lungeAt < 0.24 ? 96 : 10;
    p.vel.set(hx / hd * sp, 0, hz / hd * sp);
    p.pos.addScaledVector(p.vel, dt);
    return;
  }
  if (step(101)) { xHold(p.avatar, 'mace'); playLunge(1); }
  const dx = tp.x - p.pos.x, dy = tp.y + 1 - p.pos.y, dz = tp.z - p.pos.z, len = Math.hypot(dx, dy, dz) || 1;
  const sp = 78 + Math.min(60, (D.peak - D.start) * 0.3);
  p.vel.set(dx / len * sp, dy / len * sp, dz / len * sp);
  p.yaw = Math.atan2(dx, dz);
  p.pos.addScaledVector(p.vel, dt);
  if ((Math.hypot(dx, dz) < 2.5 && Math.abs(dy) < 4) || t > D.diveAt + 20) D.land = true;
}
// Like the mace, it hits harder the further you fall: 1.5 damage a stud, and never less than 80.
function spearmaceHit(D) {
  const p = G.player, m = D.m, R = 7.5;   // a big hitbox
  p.xdive = null; p.vel.set(0, 0, 0);
  const fall = Math.max(0, D.peak - p.pos.y), dmg = Math.max(m.dmg, Math.round(fall * 1.5));
  const f = { kind: 'mcsmash', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), power: Math.min(2.4, 0.8 + fall / 40) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  if (G.net && p.pvp) for (const o of G.others.values()) {
    if (!o.placed || o.away || !o.data || !o.data.pvp) continue;
    const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, dist = Math.hypot(dx, dz);
    if (dist > R || Math.abs(o.pos.y - p.pos.y) > 6) continue;
    G.net.hit(o.uid, { dmg, kx: dx / (dist || 1) * 20, kz: dz / (dist || 1) * 20, fx: f.x, fz: f.z, by: G.me.name, aura: '____X____', move: 'Spearmace', smash: 1 });
  }
  bossHit({ kind: 'smash', x: p.pos.x, z: p.pos.z, r: R }, dmg);
  raidHitFrom({ kind: 'burst', x: p.pos.x, z: p.pos.z, yaw: 0, r: R }, dmg);
  xHold(p.avatar, 'sword');
  toast(`Spearmace: ${Math.round(fall)} studs down, ${dmg} damage.`, dmg > 80 ? 'gold' : undefined);
}

// ---- the wind charge: thrown down at your feet, it bursts and launches you up (and anyone right next to you) ----
// Like Minecraft, it needs something under you to burst on: from high in the air it lands too far below to lift you.
function xWind() {
  const p = G.player, g = groundUnder(p.pos.x, p.pos.y + 0.05, p.pos.z), below = p.pos.y - g;
  xHold(p.avatar, 'wind');
  p.act = { kind: 'throw', t0: now(), dur: 300 };
  const f = { kind: 'mcwind', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), y2: +(Number.isFinite(g) ? Math.max(g, p.pos.y - 40) : p.pos.y - 40).toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  setTimeout(() => { if (G && G.player === p && !p.xdive && !p.eating) xHold(p.avatar, cmdAura() ? 'mace' : 'sword'); }, 450);
  if (!(below < 9)) return;
  p.vel.y = 48; p.onGround = false;
  if (G.net && p.pvp) for (const o of G.others.values()) {
    if (!o.placed || o.away || !o.data || !o.data.pvp) continue;
    const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 4.5 || Math.abs(o.pos.y - g) > 4) continue;
    G.net.hit(o.uid, { dmg: 0, kx: dx / (dist || 1) * 10, kz: dz / (dist || 1) * 10, vy: 30, fx: f.x, fz: f.z, by: G.me.name, aura: '____X____', move: 'Wind Charge', smash: 1 });
  }
}

// ---- ____X____'s totem: the hit that would kill you pops it instead, like Minecraft. Full health and a row of golden
// hearts, and the totem over your head is gone until you really die; then it comes back.
function xTotemPop() {
  const p = G.player, s = G.save, n = now();
  if (auraKey(s.equipped).aura.id !== 'xboss' || s.flags.totemSpent) return false;
  s.flags.totemSpent = true; markDirty();
  p.raidHp = 100; p.hp = 100; p.knock = null;
  p.absorb = Math.max(p.absorb || 0, 100); p.absorbUntil = n + 120000; p.regenUntil = Math.max(p.regenUntil || 0, n + 10000);
  const f = { kind: 'mctotem', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true);
  if (G.net) { G.net.fx(f); G.net.update({ tot: 1 }); }
  xTotemShow();
  if (G.chat) G.chat.system(`${G.me.name} used a Totem of Undying`, '#ffff55');
  toast('Your Totem of Undying popped: full health and a row of golden hearts. It comes back the next time you die.', 'gold');
  return true;
}
const xTotemShow = () => { const t = G.player.fx && G.player.fx.group.getObjectByName('xtotem'); if (t) t.visible = !G.save.flags.totemSpent; };
// a real death: the totem comes back, and the apple's (and the totem's) effects end, like Minecraft
function diedForReal() {
  const p = G.player, s = G.save;
  if (G.eqBeam) eqBeamEnd(false);
  p.absorb = 0; p.regenUntil = 0; p.eating = null; p.xdive = null; p.shieldOffUntil = 0;
  if (p.blocking) setBlock(false);
  if (s.flags.totemSpent) {
    s.flags.totemSpent = false; markDirty(); xTotemShow();
    if (G.net) G.net.update({ tot: null });
    if (auraKey(s.equipped).aura.id === 'xboss') setTimeout(() => { if (G) toast('Your Totem of Undying is back.', 'gold'); }, 1500);
  }
  renderBossBar();
}

// ---- the spear lunge: no damage, once a second ----
function xLunge() {
  const p = G.player, d = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) }, air = !p.onGround, sp = air ? 96 : 64;   // further from the air
  p.dash = { x: d.x * sp, z: d.z * sp, t: 0.24, air };
  p.act = { kind: 'lunge', t0: now(), dur: 380 };
  xHold(p.avatar, 'spear');
  const f = { kind: 'mclunge', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3) };
  mcFx(f, true); if (G.net) G.net.fx(f);
}

// ---- hitting the bosses: ____X____'s fight and _________'s (each only takes hits near it) ----
const bossFights = () => [G.xfight, G.cmd && G.cmd.live() ? G.cmd : null].filter(Boolean);
const bossHit = (f, dmg) => bossFights().flatMap(B => B.hitFrom(f, dmg, hitTest));
const bossTargets = () => bossFights().flatMap(B => B.targets());
const bossDamage = (id, d) => { if (String(id).startsWith('cmd')) { if (G.cmd) G.cmd.damage(id, d); } else if (G.xfight) G.xfight.damage(id, d); };
// in his arena there's no way out but the Leave button (or winning, or dying)
function keepInArena(p) {
  if (!G.cmdColliders) return;
  const h = CMD_ARENA.half - 1.5;
  p.pos.x = Math.max(CMD_ARENA.x - h, Math.min(CMD_ARENA.x + h, p.pos.x)); p.pos.z = Math.max(CMD_ARENA.z - h, Math.min(CMD_ARENA.z + h, p.pos.z));
  if (p.pos.y > 130) { p.pos.y = 130; p.vel.y = Math.min(p.vel.y, 0); }
}

// ---- Z held: pearl catches, up to 3 (a wind charge up, then an ender pearl that takes you higher still) ----
// The ____X____ aura: a tap of Z is just a wind charge; held a moment, it pearl-catches instead. The _________ aura
// pearl-catches straight away. Letting go stops after the catch in progress. 4 seconds to cool down after catching.
const ZCATCH = { tap: 250, gap: 500, most: 3, cd: 4000 };
function zStart(m) {
  if (G.zHold) return;
  G.zHold = { m, t0: now(), at: 0, catches: 0, stage: 0, released: false, cmd: m.kind === 'pearlup' };
  if (G.zHold.cmd) zCatch(G.zHold);
}
const zCatch = Z => { Z.catches++; Z.at = now(); Z.stage = 0; };
const zRelease = () => {
  const Z = G && G.zHold;
  if (!Z) return;
  Z.released = true;
  if (!Z.cmd && !Z.catches) { G.zHold = null; xWind(); }   // a tap: just a wind charge
};
function zTick() {
  const Z = G.zHold, p = G.player, n = now();
  if (!Z) return;
  if (!Z.catches) { if (n - Z.t0 < ZCATCH.tap) return; zCatch(Z); }   // still deciding between a tap and a hold
  const t = (n - Z.at) / 1000, at = () => ({ x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) }), send = f => { mcFx(f, true); if (G.net) G.net.fx(f); };
  if (Z.stage < 1) { Z.stage = 1; xHold(p.avatar, 'wind'); send({ kind: 'mcgust', ...at() }); p.vel.y = Z.catches > 1 ? 40 : 46; p.onGround = false; }
  if (t >= 0.22 && Z.stage < 2) { Z.stage = 2; xHold(p.avatar, 'pearl'); send({ kind: 'mcthrow', ...at() }); }
  if (t >= 0.42 && Z.stage < 3) { Z.stage = 3; const from = at(); p.pos.y += 14; send({ kind: 'mcpearl', ...from, y2: +p.pos.y.toFixed(2) }); p.vel.y = Math.max(p.vel.y, 8); }
  if (t < ZCATCH.gap / 1000) return;
  if (!Z.released && (G.input.keys.z || G.holdPtr != null) && Z.catches < ZCATCH.most) { zCatch(Z); return; }
  G.zHold = null;
  G.moveCd[Z.m.key] = opfun() ? 0 : n + ZCATCH.cd;
  xHold(p.avatar, Z.cmd ? 'mace' : 'sword'); updateAbilityCds();
}

// ---------------- the _________ aura: fight like the Commander ----------------
// M1: his mace. 5 damage on the ground, and 4.5 more for every stud you've fallen (three times the 1.5 of ____X____'s
//   Spearmace) once you've fallen more than a block and a half, like Minecraft. A hit from a fall throws you back up
//   about three players high (Wind Burst) for another. A big reach, so it's easy to land.
// M2: his shield, like ____X____'s. Z (hold): pearl catches, up to 3. X: a firework rocket while you glide (3 seconds
//   of boost), otherwise a wind charge. C: Elytra Spear: pick who, then straight at them with the spear lowered (80).
//   V: Elytra Mace: pick who, rocket up over them and dive on them with the mace, 16 times over (250 at the very
//   least, all told). F: swaps your chestplate for your elytra and back.
// With the elytra on, jump, then jump again in the air to glide, Minecraft's way: you fly where you look and keep
// going forward, faster the steeper you dive, and looking up trades speed for height. Jump again, or land, to stop.
const CMDKINDS = new Set(['cmace', 'pearlup', 'rocket', 'ejoust', 'emace', 'elytra']);
const BLOCK = 2.4;   // studs in a Minecraft block, for the mace's falls and the elytra's speeds
const cmdAura = () => !!(G && G.save && auraKey(G.save.equipped).aura.id === 'commander');
const smashes = fall => fall / BLOCK > 1.5;   // a fall big enough for the mace to count it
const maceDamage = (fall, base = 5) => Math.round(base + (smashes(fall) ? 4.5 * fall : 0));
function cmdMove(m, n) {
  const p = G.player;
  if (p.xdive || p.joust || p.emace) return;
  if (m.kind === 'ejoust' || m.kind === 'emace') { openLockOn(m); return; }
  if (m.kind === 'pearlup') { zStart(m); return; }
  if (p.blocking && m.kind === 'cmace') { if (n - (p.blockHint || 0) > 4000) { p.blockHint = n; toast('Let go of the shield (right mouse button) to swing.'); } return; }
  G.moveCd[m.key] = opfun() ? 0 : n + m.cd * 1000;
  if (m.kind === 'cmace') cmdMace(m);
  else if (m.kind === 'rocket') cmdRocket();
  else if (m.kind === 'elytra') cmdToggleElytra();
  G.save.stats.moves++; progress('moves'); updateAbilityCds();
}
function cmdMace(m) {
  const p = G.player, n = now(), yaw = p.yaw, d = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const fall = p.onGround ? 0 : Math.max(0, (p.apex ?? p.pos.y) - p.pos.y), smash = smashes(fall), dmg = maceDamage(fall, m.dmg || 5), R = smash ? 6.5 : 7.5;
  if (p.glide) endGlide();
  p.act = { kind: 'swing', t0: n, dur: 360 };
  xHold(p.avatar, 'mace');
  const f = { kind: smash ? 'mcsmash' : 'mcsweep', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +yaw.toFixed(3), w: 'mace', power: +Math.min(2.2, 0.7 + fall / 30).toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  // who it hits: the nearest one in front of you, or (from a fall) everyone close by
  let hit = 0;
  if (G.net && p.pvp) {
    const near = [...G.others.values()].filter(o => o.placed && !o.away && o.data && o.data.pvp).map(o => ({ o, dx: o.pos.x - p.pos.x, dz: o.pos.z - p.pos.z })).map(c => ({ ...c, dist: Math.hypot(c.dx, c.dz) }))
      .filter(c => c.dist <= R && Math.abs(c.o.pos.y - p.pos.y) < 6 && (smash || (c.dx * d.x + c.dz * d.z) / (c.dist || 1) > -0.3)).sort((a, b) => a.dist - b.dist);
    for (const c of smash ? near : near.slice(0, 1)) {
      hit++; twinsNote('p:' + c.o.uid);
      G.net.hit(c.o.uid, { dmg, kx: c.dx / (c.dist || 1) * (smash ? 20 : 14), kz: c.dz / (c.dist || 1) * (smash ? 20 : 14), fx: f.x, fz: f.z, by: G.me.name, aura: '_________', move: 'Mace', smash: smash ? 1 : 0 });
    }
  }
  const ids = bossHit(smash ? { kind: 'smash', x: p.pos.x, z: p.pos.z, r: R } : { kind: 'melee', r: R, x: p.pos.x, z: p.pos.z, yaw }, dmg);
  if (ids.length) { hit += ids.length; twinsNote(ids[0]); }
  if (raidHitFrom(smash ? { kind: 'burst', x: p.pos.x, z: p.pos.z, yaw: 0, r: R } : { kind: 'punch' }, dmg)) hit++;
  // Wind Burst: a smash that lands throws you back up for another
  if (smash && hit) { p.vel.y = 48; p.onGround = false; p.apex = p.pos.y; const g = { kind: 'mcgust', x: f.x, y: f.y, z: f.z }; mcFx(g, true); if (G.net) G.net.fx(g); }
}
// X: a rocket while gliding (3 seconds of boost), a wind charge otherwise
function cmdRocket() {
  const p = G.player;
  if (!p.glide) { xWind(); return; }
  p.glide.boostUntil = now() + 3000;
  const f = { kind: 'mcrocket', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
}
// F: the chestplate or the elytra (they're worn in the same place, like Minecraft)
function cmdToggleElytra() {
  const p = G.player;
  p.ely = !p.ely;
  if (!p.ely && p.glide) endGlide();
  cmdGear(p.avatar, true, p.ely);
  sound('shieldup');
  if (G.net) G.net.update({ ely: p.ely ? 1 : null });
  if (p.ely && !G.save.flags.elyHint) { G.save.flags.elyHint = true; markDirty(); toast('Elytra on. Jump, then jump again in the air to glide, and look where you want to go. X fires a rocket while you glide.', 'gold'); }
}
// The Commander's armour on a player: his chestplate, or his elytra instead. spread: how far the wings are open.
function cmdGear(av, on, ely, spread = 0) {
  let g = av.cmdgear;
  if (!on) { if (g) { [g.chest.torso, g.chest.armR, g.chest.armL, g.ely.group].forEach(o => o.parent && o.parent.remove(o)); g.chest.dispose(); g.ely.dispose(); av.cmdgear = null; } return; }
  if (!g) {
    const chest = makeChestplate('white'), e = makeElytra(0.25, 0.18);
    chest.torso.position.y = 3; av.body.add(chest.torso);
    chest.armR.position.y = -1; av.rightArm.add(chest.armR);
    chest.armL.position.y = -1; av.leftArm.add(chest.armL);
    e.group.position.set(0, 4, -0.5); av.body.add(e.group);
    g = av.cmdgear = { chest, ely: e, at: 0 };
  }
  g.ely.group.visible = !!ely; g.to = ely ? spread : 0;
  g.chest.torso.visible = g.chest.armR.visible = g.chest.armL.visible = !ely;
}
// every frame: the wings open and fold in about a quarter of a second
function wings(av, dt) {
  const g = av.cmdgear; if (!g || g.at === g.to) return;
  g.at = Math.abs(g.to - g.at) < 0.004 ? g.to : g.at + (g.to - g.at) * (1 - Math.exp(-dt * 14)); g.ely.spread(g.at);
}
// Flying, Minecraft's way: lying along the flight, turned about the middle of the body, arms back, head up.
// pitch: 0 upright, PI/2 flat, PI head first straight down.
function glidePose(av, pitch) {
  const b = av.body, c = 2.6;
  b.rotation.x = pitch; b.position.set(0, c - c * Math.cos(pitch), -c * Math.sin(pitch));
  av.head.rotation.x = -Math.min(1.1, pitch * 0.7);
}
// for the network: how you lean while flying (0 when you aren't)
function netExtras() {
  const ex = { ...(eqNetState() || {}) }, p = G.player;
  if ((p.glide || p.joust || p.emace) && p.glidePitch) ex.gl = +(1 + p.glidePitch).toFixed(2);
  return Object.keys(ex).length ? ex : undefined;
}
// upright again after a flight, in a sixth of a second (you, and everyone else)
function getUp(p, dt) { if (p.lie > 0) { p.lie = Math.max(0, p.lie - dt * 6); glidePose(p.avatar, p.lean * p.lie * (2 - p.lie)); } }
function startGlide() {
  const p = G.player;
  p.glide = { boostUntil: 0 }; p.carry = null; p.dash = null;
  sound('windthrow');
}
function endGlide() {
  const p = G.player;
  p.glide = null; p.glidePitch = null;
  cmdGear(p.avatar, cmdAura(), !!p.ely);
}
// every frame in the air with the elytra (instead of walking)
function flyTick(dt, jumpPress) {
  const p = G.player, from = WAS.copy(p.pos);
  if (p.joust) joustTick(dt);
  else if (p.emace) emaceTick(dt);
  else if (jumpPress || !p.ely || !cmdAura() || G.cine) { endGlide(); return; }
  else glideTick(dt);
  if (!p.noclip) collide(p, from);
  keepInArena(p); p.swim = false; p.climb = null; p.airT = 1;
  if (p.emace && p.emace.phase === 'dive' && p.onGround) emaceHit(p.emace);
  if (p.glide && p.onGround) { endGlide(); return; }
  // into the water, or out of the world: the usual rules take over
  const wl = waterLevel(p.pos.x, p.pos.y, p.pos.z);
  if ((wl !== null && p.pos.y < wl - 0.5 && G.world.walk.floor(p.pos.x, p.pos.y + 0.05, p.pos.z) < wl - 3.4) || p.pos.y < -60) { p.wetY = wl === null ? p.pos.y : wl + 1; p.glide = null; p.joust = null; p.emace = null; cmdGear(p.avatar, cmdAura(), !!p.ely); return; }
  if (!p.glide && !p.joust && !p.emace) return;
  const hs = Math.hypot(p.vel.x, p.vel.z), vl = p.vel.length() || 1;
  p.glidePitch = Math.max(0.1, Math.min(Math.PI - 0.1, Math.PI / 2 - Math.atan2(p.vel.y, hs || 0.001)));
  if (hs > 1) { const d = Math.atan2(p.vel.x, p.vel.z) - p.yaw; p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.max(p.lie || 0, 1 - Math.exp(-dt * 14)); }
  p.moving = true;
  const chest = !!(p.emace && p.emace.chest);
  cmdGear(p.avatar, true, !chest, p.vel.y < 0 ? 1 - Math.pow(Math.min(1, -p.vel.y / vl), 1.5) : 1);
  p.avatar.animate(dt, 0, false, null, 'still', p.joust ? { kind: 'lunge' } : p.emace ? { kind: 'raise' } : null);
  if (chest && p.emace.phase !== 'dive') { p.avatar.body.position.z = 0; getUp(p, dt); return; }   // the chestplate's on: just falling
  p.lie = Math.min(1, (p.lie || 0) + dt * 5); p.lean = p.glidePitch; glidePose(p.avatar, p.lean * p.lie * (2 - p.lie));   // (over from standing in 0.2 seconds)
}
// Minecraft's elytra, tick for tick (its numbers are in blocks a tick, 20 ticks a second)
function glideTick(dt) {
  const p = G.player, Gl = p.glide, T = dt * 20, B = BLOCK * 20, c = G.cam, { keys: kk, joy } = G.free.on ? REST : G.input;
  // A and D (or the joystick) turn you too, for phones and anyone not turning the camera
  const turn = ((kk.a || kk.arrowleft ? 1 : 0) - (kk.d || kk.arrowright ? 1 : 0)) - joy.x;
  if (turn) c.yaw += turn * 1.7 * dt;
  const cp = c.pitch, cy = c.yaw, lx = -Math.sin(cy) * Math.cos(cp), ly = -Math.sin(cp), lz = -Math.cos(cy) * Math.cos(cp);
  let vx = p.vel.x / B, vy = p.vel.y / B, vz = p.vel.z / B;
  const hl = Math.hypot(lx, lz), hs = Math.hypot(vx, vz), f = Math.cos(cp) ** 2;
  vy += (-0.08 + f * 0.06) * T;
  if (vy < 0 && hl > 0) { const d = vy * -0.1 * f * T; vx += lx * d / hl; vy += d; vz += lz * d / hl; }
  if (cp < 0 && hl > 0) { const d = hs * -Math.sin(cp) * 0.04 * T; vx -= lx * d / hl; vy += d * 3.2; vz -= lz * d / hl; }
  if (hl > 0) { const k = 1 - Math.pow(0.9, T); vx += (lx / hl * hs - vx) * k; vz += (lz / hl * hs - vz) * k; }
  if (now() < Gl.boostUntil) { const k = 1 - Math.pow(0.5, T); vx += lx * 0.1 * T + (lx * 1.5 - vx) * k; vy += ly * 0.1 * T + (ly * 1.5 - vy) * k; vz += lz * 0.1 * T + (lz * 1.5 - vz) * k; }
  vx *= Math.pow(0.99, T); vy *= Math.pow(0.98, T); vz *= Math.pow(0.99, T);
  p.vel.set(vx * B, vy * B, vz * B);
  if (p.vel.length() > 150) p.vel.setLength(150);
  p.pos.addScaledVector(p.vel, dt);
  // like Minecraft, a fall only counts while you dive steeply: that's what makes an elytra mace work
  p.apex = p.vel.y > -24 ? p.pos.y + BLOCK : Math.max(p.apex ?? p.pos.y, p.pos.y);
}

// ---- C: the Elytra Spear: a rocket up, then straight at them with the spear lowered ----
function startJoust(m, t) {
  const p = G.player;
  if (!p.ely) { p.ely = true; if (G.net) G.net.update({ ely: 1 }); }
  p.glide = null;
  p.joust = { m, t, t0: now(), last: null };
  xHold(p.avatar, 'spear');
  const f = { kind: 'mcrocket', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  G.save.stats.moves++; progress('moves');
}
function joustTick(dt) {
  const p = G.player, J = p.joust, t = (now() - J.t0) / 1000;
  if (t < 0.35) { p.vel.set(0, 30, 0); p.pos.addScaledVector(p.vel, dt); return; }   // up off the ground first
  const tp = lockPos(J.t);
  if (tp) J.last = new THREE.Vector3(tp.x, tp.y || 0, tp.z);
  if (!J.last || t > 4) { endJoust(); return; }
  const dx = J.last.x - p.pos.x, dy = J.last.y + 2 - p.pos.y, dz = J.last.z - p.pos.z, len = Math.hypot(dx, dy, dz) || 1;
  if (len < 3.6) { joustHit(J); return; }
  p.vel.set(dx / len * 95, dy / len * 95, dz / len * 95);
  p.pos.addScaledVector(p.vel, Math.min(dt, len / 95));
}
function joustHit(J) {
  const p = G.player, t = J.t, dmg = J.m.dmg || 80;
  const f = { kind: 'mcjoust', x: +p.pos.x.toFixed(2), y: +(p.pos.y + 2).toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  if (t.kind === 'player') { if (G.net && p.pvp) { G.net.hit(t.uid, { dmg, kx: p.vel.x * 0.25, kz: p.vel.z * 0.25, fx: +p.pos.x.toFixed(2), fz: +p.pos.z.toFixed(2), by: G.me.name, aura: '_________', move: 'Elytra Spear' }); twinsNote('p:' + t.uid); } }
  else if (t.kind === 'boss') { bossDamage(t.id, dmg); twinsNote(t.id); }
  else if (t.kind === 'raid') raidHitFrom({ kind: 'punch' }, dmg);
  endJoust();
  p.vel.set(p.vel.x * 0.2, 24, p.vel.z * 0.2);   // and off them, still gliding
}
function endJoust() { const p = G.player; p.joust = null; p.glide = { boostUntil: 0 }; xHold(p.avatar, 'mace'); }

// ---- V: the Elytra Mace: up over them on a rocket, then dive after dive with the mace, bouncing off each hit ----
// The way PvP players do it: elytra on to dive fast, chestplate on at the top and right before the hit (so the fall
// counts), and the mace's Wind Burst throws you back up for the next. 16 hits, 250 damage at the very least.
const EMACE = { hits: 16, least: 250 };
function startEmace(m, t) {
  const p = G.player;
  if (!p.ely) { p.ely = true; if (G.net) G.net.update({ ely: 1 }); }
  p.glide = null;
  p.emace = { m, t, t0: now(), hits: 0, total: 0, phase: 'up', pt: 0, peak: p.pos.y, chest: false, last: null };
  xHold(p.avatar, 'mace');
  const f = { kind: 'mcrocket', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  G.save.stats.moves++; progress('moves');
}
function emaceTick(dt) {
  const p = G.player, E = p.emace, tp = lockPos(E.t);
  if (tp && E.last && tp.distanceTo(E.last) > 40) { endEmace(); return; }   // they got away (or died and went back to spawn)
  if (tp) E.last = new THREE.Vector3(tp.x, tp.y || 0, tp.z);
  if (!E.last || now() - E.t0 > 22000) { endEmace(); return; }
  E.pt += dt;
  const hx = E.last.x - p.pos.x, hz = E.last.z - p.pos.z, hd = Math.hypot(hx, hz) || 1;
  if (E.phase === 'up') {   // the rocket: up and over them
    E.chest = false; const k = Math.min(1, hd / 30);
    p.vel.set(hx / hd * 45 * k, 75, hz / hd * 45 * k);
    if (E.pt > 0.65) { E.phase = 'peak'; E.pt = 0; }
  } else if (E.phase === 'bounce') {   // thrown up off the last hit, the chestplate on
    E.chest = true; p.vel.x = hx * 2; p.vel.z = hz * 2; p.vel.y -= GRAVITY * 1.6 * dt;
    if (p.vel.y <= 0) { E.phase = 'peak'; E.pt = 0; }
  } else if (E.phase === 'peak') {   // the chestplate on at the top, looking down at them
    E.chest = true; p.vel.multiplyScalar(0.8); p.vel.y = Math.min(p.vel.y, 0);
    if (E.pt > 0.12) { E.phase = 'dive'; E.pt = 0; E.peak = p.pos.y; }
  } else {   // the elytra again, and down on them fast; the chestplate goes back on right before the hit
    const aim = new THREE.Vector3(E.last.x, E.last.y + 1, E.last.z).sub(p.pos), dl = aim.length() || 1;
    E.chest = dl < 5;
    p.vel.copy(aim.multiplyScalar(130 / dl));
    if (dl < 2.6 || E.pt > 2.5) { emaceHit(E); return; }
  }
  p.pos.addScaledVector(p.vel, dt);
}
function emaceHit(E) {
  const p = G.player, fall = Math.max(0, E.peak - p.pos.y), t = E.t;
  let dmg = maceDamage(fall, 5);
  if (E.hits === EMACE.hits - 1) dmg = Math.max(dmg, EMACE.least - E.total);   // the last one makes sure of the 250
  E.hits++; E.total += dmg;
  const f = { kind: 'mcsmash', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), power: +Math.min(2.2, 0.8 + fall / 30).toFixed(2) };
  mcFx(f, true); if (G.net) G.net.fx(f);
  if (t.kind === 'player') { if (G.net && p.pvp) { G.net.hit(t.uid, { dmg, vy: 20, fx: f.x, fz: f.z, by: G.me.name, aura: '_________', move: 'Elytra Mace', smash: 1 }); twinsNote('p:' + t.uid); } }
  else if (t.kind === 'boss') { bossDamage(t.id, dmg); twinsNote(t.id); }
  else if (t.kind === 'raid') raidHitFrom({ kind: 'punch' }, dmg);
  if (E.hits >= EMACE.hits) { toast(`Elytra Mace: ${EMACE.hits} hits, ${short(E.total)} damage.`, 'gold'); endEmace(); p.vel.set(0, 30, 0); return; }
  const g = { kind: 'mcgust', x: f.x, y: f.y, z: f.z }; mcFx(g, true); if (G.net) G.net.fx(g);
  p.vel.set(0, 55, 0); E.phase = 'bounce'; E.pt = 0; E.chest = true;   // Wind Burst: up for the next one
}
function endEmace() { const p = G.player; p.emace = null; p.glide = null; p.glidePitch = null; cmdGear(p.avatar, cmdAura(), !!p.ely); xHold(p.avatar, 'mace'); }

// ---------------- 『EQUINOX』, reworked: the white sun and the black sun fight for you ----------------
// Z (hold it): Liminal Beam. The suns come round in front of you and charge for 3 seconds, then fire wherever your
//   mouse points for as long as you hold Z (5 seconds at most): 50 damage a second, an explosion where it ends, and
//   whatever it hits is Equilized (when it hurts you, 10% of the damage goes back to it). Held to the end it finishes
//   in a burst; let go early and it just fizzles out.
// X: Eclipse. The suns spin round you faster and faster and smash together: 100 damage to everything near you.
// C: Equilibrium, the old V. V: Reflections, two copies of you (100 HP each) for 30 seconds. They stay at your sides,
//   go after whoever you hit or whoever hits you, and copy your moves at a third of the damage. F: flight, as before.
const EQKINDS = new Set(['eqbeam', 'eqeclipse', 'eqtwins']);
const EQ = { charge: 3000, fire: 5000, tick: 200, perTick: 10, eqFor: 15000, reflect: 0.1, twinsFor: 30000, bolt: 8 };
const isEquinox = () => auraKey(G.save.equipped).aura.id === 'equinox';
function eqMove(m, n) {
  if (G.player.xdive || G.eqBeam) return;
  if (m.kind === 'eqbeam') { eqBeamStart(m); return; }
  G.moveCd[m.key] = opfun() ? 0 : n + m.cd * 1000;
  if (m.kind === 'eqeclipse') eqEclipse(m);
  else if (m.kind === 'eqtwins') twinsSummon();
  G.save.stats.moves++; progress('moves'); updateAbilityCds();
}

// ---- aiming with the mouse: the enemy under it, else the ground under it, else far out along it. In first person,
// in Shift Lock, while turning the camera and on phones it's the middle of the screen. ----
const _aimRay = new THREE.Raycaster(), _aimNdc = new THREE.Vector2();
function aimTargets() {
  const out = [], p = G.player, r = G.raid;
  for (const t of bossTargets()) out.push({ id: t.id, pos: new THREE.Vector3(t.pos.x, (t.pos.y || 0) + 3, t.pos.z), r: t.id === 'x' || t.id === 'cmd' ? 4.5 : 3 });
  if (G.crawler && !G.crawler.dying && r && !r.dead && !r.gone) out.push({ id: 'raid', pos: G.crawler.headPos ? G.crawler.headPos.clone() : new THREE.Vector3(G.world.arena.x, 8, G.world.arena.z), r: 7 });
  if (p.pvp) for (const o of G.others.values()) if (o.placed && !o.away && o.data && o.data.pvp) out.push({ id: 'p:' + o.uid, pos: new THREE.Vector3(o.pos.x, o.pos.y + 2.5, o.pos.z), r: 3 });
  return out;
}
function aimPoint(maxDist = 90) {
  const cvs = $q('.oc-canvas'), rc = cvs.getBoundingClientRect(), p = G.player.pos;
  const mid = G.touch || !G.mouse || document.pointerLockElement === cvs || firstPerson() || G.shiftLock;
  const mx = mid ? rc.left + rc.width / 2 : G.mouse.x, my = mid ? rc.top + rc.height / 2 : G.mouse.y;
  _aimNdc.set((mx - rc.left) / rc.width * 2 - 1, -((my - rc.top) / rc.height) * 2 + 1);
  _aimRay.setFromCamera(_aimNdc, G.camera);
  const o = _aimRay.ray.origin, d = _aimRay.ray.direction;
  let best = null;
  for (const t of aimTargets()) {
    const v = t.pos.clone().sub(o), along = v.dot(d);
    if (along <= 0) continue;
    if (v.addScaledVector(d, -along).length() < t.r * (G.touch ? 1.6 : 1) && (!best || along < best.along)) best = { along, pos: t.pos };
  }
  if (best && best.pos.distanceTo(p) < maxDist * 1.5) return best.pos.clone();
  const gy = groundUnder(p.x, p.y + 0.05, p.z), floor = Number.isFinite(gy) ? gy : p.y;
  if (d.y < -0.02) { const k = (floor - o.y) / d.y; if (k > 0) { const g = o.clone().addScaledVector(d, k); if (g.distanceTo(p) < maxDist) return g; } }
  return o.clone().addScaledVector(d, o.distanceTo(p) + maxDist * 0.7);
}

// ---- hitting things: players with PvP on (and their reflections), ____X____ and team null, and The Crawler ----
function pvpTargets() {
  const out = [];
  for (const o of G.others.values()) {
    if (!o.placed || o.away || !o.data || !o.data.pvp) continue;
    out.push(o);
    if (o.eqT) o.eqT.forEach((t, i) => { if (t) out.push({ uid: o.uid + '#' + i, pos: t.pos }); });
  }
  return out;
}
const sendHit = (uid, h) => { const [u, bot] = String(uid).split('#'); G.net.hit(u, bot === undefined ? h : { ...h, bot: +bot }); };
// Returns who it hit ('p:uid', 'x', 'm3', 'raid'), for Equilized and for the reflections to go after.
function hitEverything(f, dmg, o = {}) {
  const ids = [];
  if (G.net && G.player.pvp) for (const h of hitTest(f, pvpTargets())) {
    sendHit(h.uid, { dmg, kx: h.kx, kz: h.kz, fx: +f.x.toFixed(2), fz: +f.z.toFixed(2), by: o.by || G.me.name, aura: '『EQUINOX』', move: o.move || 'Equinox', ...(o.eq ? { eq: 1 } : {}) });
    if (!String(h.uid).includes('#')) ids.push('p:' + h.uid);
  }
  ids.push(...bossHit(f, dmg));
  if (raidHitFrom(f, dmg)) ids.push('raid');
  return ids;
}
// Equilized: when it hurts you, 10% of the damage goes back to it
function eqReflect(src, dmg) {
  const d = Math.max(1, Math.round(dmg * EQ.reflect));
  if (src === 'raid') { if (G.crawler && G.raid && !G.raid.dead) { G.raidDmg = (G.raidDmg || 0) + d; G.crawler.flash(); G.net.raidHit(d).catch(() => {}); } }
  else bossDamage(src, d);
}
function setEffect(id, ms) {
  const cur = G.effects.find(e => e.id === id && !e.out);
  if (cur) cur.until = Math.max(cur.until, now() + ms); else G.effects.push({ id, until: now() + ms });
  updateHud();
}
// "EQUILIZED" over everything you've Equilized, with how long it has left
function updateEqTags() {
  const box = $q('.oc-eqtags'), E = G.equilized, n = now();
  if (!box) return;
  const live = E ? Object.entries(E).filter(([, u]) => u > n) : [];
  if (!live.length) { if (box.childElementCount) box.innerHTML = ''; return; }
  const at = new Map(aimTargets().map(t => [t.id, t.pos])), rc = $q('.oc-canvas').getBoundingClientRect(), br = box.getBoundingClientRect(), v = new THREE.Vector3(), seen = new Set();
  for (const [id, until] of live) {
    const q = at.get(id); if (!q) continue;
    v.set(q.x, q.y + (id === 'x' ? 5 : id === 'raid' ? 5 : 3), q.z).project(G.camera);
    if (v.z > 1) continue;
    let el = box.querySelector(`[data-eq="${CSS.escape(id)}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'oc-eqtag'; el.dataset.eq = id; el.innerHTML = '<i></i>EQUILIZED<small></small>'; box.appendChild(el); }
    el.style.transform = `translate(${(rc.left - br.left + (v.x + 1) / 2 * rc.width).toFixed(1)}px, ${(rc.top - br.top + (1 - v.y) / 2 * rc.height).toFixed(1)}px) translate(-50%, -100%)`;
    el.lastChild.textContent = Math.ceil((until - n) / 1000) + 's';
    seen.add(id);
  }
  box.querySelectorAll('.oc-eqtag').forEach(el => { if (!seen.has(el.dataset.eq)) el.remove(); });
}

// ---- the look of it ----
const eqGlow = (color, scale, opacity = 1, blend = THREE.AdditiveBlending) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, depthWrite: false, blending: blend })); s.scale.set(scale, scale, 1); return s; };
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();
function placeBeam(mesh, a, b) { _dir.subVectors(b, a); const len = _dir.length() || 0.01; mesh.position.copy(a).addScaledVector(_dir, 0.5); mesh.quaternion.setFromUnitVectors(_up, _dir.multiplyScalar(1 / len)); mesh.scale.y = len; }
const dropFx = g => { G.scene.remove(g); g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material) o.material.dispose(); }); };
// where someone's two suns are (in front of them while they beam)
function sunsOf(fx, pos, yaw) {
  if (fx) { fx._eqW = fx._eqW || fx.group.getObjectByName('eqW'); fx._eqB = fx._eqB || fx.group.getObjectByName('eqB'); }
  if (fx && fx._eqW && fx._eqB) return [fx._eqW.getWorldPosition(new THREE.Vector3()), fx._eqB.getWorldPosition(new THREE.Vector3())];
  const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), r = new THREE.Vector3(-f.z, 0, f.x), c = pos.clone().setY(pos.y + 3.2).addScaledVector(f, 2.6);
  return [c.clone().addScaledVector(r, 1.8), c.clone().addScaledVector(r, -1.8)];
}
// The beam as everyone sees it: a white beam and a black one from the two suns to where it ends, a bright knot there,
// and the suns glowing brighter and brighter while it charges. thin: a reflection's beam.
function makeEqBeam(thin) {
  const sc = G.scene, g = new THREE.Group(), s = thin ? 0.45 : 1; sc.add(g);
  const cyl = (rad, color, opacity, blend, side) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * s, rad * s, 1, 14, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: blend || THREE.NormalBlending, side: side || THREE.FrontSide })); m.visible = false; g.add(m); return m; };
  const beams = [{ core: cyl(0.34, '#ffffff', 1), glow: cyl(0.95, '#ffffff', 0.3, THREE.AdditiveBlending) }, { core: cyl(0.34, '#050505', 1), glow: cyl(0.6, '#ffffff', 0.3, THREE.NormalBlending, THREE.BackSide) }];
  const knot = new THREE.Mesh(new THREE.SphereGeometry(1.3 * s, 18, 14), new THREE.MeshBasicMaterial({ color: '#ffffff' })); knot.visible = false; g.add(knot);
  knot.add(new THREE.Mesh(new THREE.SphereGeometry(1.6 * s, 18, 14), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.55, side: THREE.BackSide, depthWrite: false })));
  knot.add(eqGlow('#ffffff', 9 * s, 0.8));
  const charges = [eqGlow('#ffffff', 1, 0.95), eqGlow('#9d8cff', 1, 0.7)]; charges.forEach(c => { c.visible = false; g.add(c); });
  const st = { from: [new THREE.Vector3(), new THREE.Vector3()], to: new THREE.Vector3(), phase: 'charge', k: 0, w: 0, t: 0, ending: null };
  const obj = {
    set(phase, k, a, b, to) { st.phase = phase; st.k = k; st.from[0].copy(a); st.from[1].copy(b); st.to.copy(to); },
    finish(full) { if (!st.ending) st.ending = { full, t: 0 }; },
    update(dt) {
      st.t += dt;
      const firing = st.phase === 'fire' && !st.ending;
      st.w += ((firing ? 1 : 0) - st.w) * Math.min(1, dt * (firing ? 14 : 10));
      if (st.ending) { st.ending.t += dt; st.w = Math.max(0, 1 - st.ending.t / (st.ending.full ? 0.15 : 0.3)); }
      beams.forEach((b, i) => {
        const on = st.w > 0.02; b.core.visible = b.glow.visible = on;
        if (!on) return;
        placeBeam(b.core, st.from[i], st.to); placeBeam(b.glow, st.from[i], st.to);
        const r = st.w * (1 + Math.sin(st.t * 40 + i * 1.7) * 0.12);
        b.core.scale.x = b.core.scale.z = r; b.glow.scale.x = b.glow.scale.z = r * (1.1 + Math.sin(st.t * 23 + i * 2) * 0.15);
      });
      knot.visible = st.w > 0.02; knot.position.copy(st.to); knot.scale.setScalar(st.w * (1 + Math.sin(st.t * 30) * 0.15));
      charges.forEach((c, i) => { const on = st.phase === 'charge' && !st.ending; c.visible = on; if (on) { c.position.copy(st.from[i]); const z = (2 + st.k * 8 + Math.sin(st.t * 18) * 0.6) * s; c.scale.set(z, z, 1); } });
      if (st.ending && st.ending.t > 0.35) { dropFx(g); return false; }
      return true;
    },
  };
  G.fxObjects.push(obj);
  return obj;
}
// little squares, black and white, Minecraft style
let eqCube = null;
function eqBits(g, n, speed, size) {
  if (!eqCube) { eqCube = new THREE.BoxGeometry(0.35, 0.35, 0.35); eqCube.userData.shared = true; }
  return Array.from({ length: n }, (_, i) => {
    const m = new THREE.Mesh(eqCube, new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffffff' : '#000000' })), a = Math.random() * Math.PI * 2, e = Math.random() * 1.2;
    m.scale.setScalar(size); m.userData.v = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) + 0.3, Math.sin(a) * Math.cos(e)).multiplyScalar(speed * (0.6 + Math.random() * 0.8)); g.add(m); return m;
  });
}
// an explosion: a flash, a black ring and the squares
function eqBlast(x, y, z, size = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); G.scene.add(g);
  const flash = eqGlow('#ffffff', 1, 1), ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; g.add(flash, ring);
  const bits = eqBits(g, Math.round(8 * size), 9 * size, Math.min(2, size));
  let t = 0; const life = 0.55 * Math.sqrt(size);
  G.fxObjects.push({ update(dt) {
    t += dt; const k = Math.min(1, t / life);
    flash.scale.setScalar((2 + k * 7) * size); flash.material.opacity = 1 - k;
    ring.scale.setScalar((1 + k * 9) * size); ring.material.opacity = 0.8 * (1 - k);
    bits.forEach(b => { b.position.addScaledVector(b.userData.v, dt); b.userData.v.y -= 30 * dt; b.scale.setScalar(Math.min(2, size) * (1 - k)); });
    if (k >= 1) { dropFx(g); return false; }
    return true;
  } });
}
// a full beam's ending: the light where it ended swells into a white ball in a black shell, a black shockwave runs out
// along the ground, and the screen flashes white
function eqFinale(x, y, z, near) {
  eqBlast(x, y, z, 2.6);
  const g = new THREE.Group(); g.position.set(x, y, z); G.scene.add(g);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.12, 28, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.75, side: THREE.BackSide, depthWrite: false }));
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const wave2 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const gy = groundUnder(x, y + 0.1, z); wave.rotation.x = wave2.rotation.x = -Math.PI / 2; wave.position.y = wave2.position.y = (Number.isFinite(gy) ? gy : y) - y + 0.25;
  const halo = eqGlow('#ffffff', 1, 1); g.add(core, shell, wave, wave2, halo);
  sound('eqboom');
  if (near > 0) { G.shake = Math.max(G.shake || 0, 0.6 + near); G.root.classList.remove('oc-eqflash'); void G.root.offsetWidth; G.root.classList.add('oc-eqflash'); }
  let t = 0;
  G.fxObjects.push({ update(dt) {
    t += dt;
    const grow = Math.min(1, t / 0.35), fade = Math.max(0, (t - 0.35) / 0.6), R = 7 * (1 - Math.pow(1 - grow, 3));
    core.scale.setScalar(Math.max(0.01, R * (1 - fade * 0.9))); core.material.opacity = 1 - fade;
    shell.scale.setScalar(Math.max(0.01, R)); shell.material.opacity = 0.75 * (1 - fade);
    wave.scale.setScalar(2 + t * 42); wave.material.opacity = Math.max(0, 1 - t / 0.95);
    wave2.scale.setScalar(1 + t * 30); wave2.material.opacity = Math.max(0, 0.8 - t / 0.95);
    halo.scale.setScalar(Math.max(0.01, R * 3)); halo.material.opacity = 1 - fade;
    if (t > 0.95) { dropFx(g); return false; }
    return true;
  } });
}
// let go early: it just fizzles out
function eqFizzle(x, y, z) { eqBlast(x, y, z, 0.6); sound('eqfizzle'); }
// charging: specks of light and dark fly into the suns
function eqSpark(at, white) {
  const s = eqGlow(white ? '#ffffff' : '#2a2a2a', 0.9, 1, white ? THREE.AdditiveBlending : THREE.NormalBlending);
  const off = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(3 + Math.random() * 2);
  G.scene.add(s); let t = 0;
  G.fxObjects.push({ update(dt) { t += dt; const k = Math.min(1, t / 0.35); s.position.copy(at()).addScaledVector(off, 1 - k); s.material.opacity = k < 0.8 ? 1 : (1 - k) * 5; if (k >= 1) { G.scene.remove(s); s.material.dispose(); return false; } return true; } });
}
// Eclipse: the suns smash together; a flash and a white and a black ring racing out along the ground
function eqClashFx(x, y, z, small, near) {
  const s = small ? 0.55 : 1;
  eqBlast(x, y + 3, z, 1.8 * s);
  const g = new THREE.Group(); g.position.set(x, y + 0.3, z); G.scene.add(g);
  const rings = ['#ffffff', '#000000'].map(c => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 64), new THREE.MeshBasicMaterial({ color: c, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; g.add(m); return m; });
  sound('eqclash');
  if (near > 0) G.shake = Math.max(G.shake || 0, near * (small ? 0.5 : 1.1));
  let t = 0;
  G.fxObjects.push({ update(dt) { t += dt; rings.forEach((m, i) => { m.scale.setScalar((1 + t * (i ? 26 : 34)) * s); m.material.opacity = Math.max(0, 1 - t / 0.6); }); if (t > 0.6) { dropFx(g); return false; } return true; } });
}
// a reflection's bolt
function eqBolt(from, to, dark) {
  const s = eqGlow(dark ? '#1b1b1b' : '#ffffff', 2.2, 1, dark ? THREE.NormalBlending : THREE.AdditiveBlending), ring = eqGlow(dark ? '#ffffff' : '#9d8cff', 3, 0.35);
  G.scene.add(s, ring); let t = 0;
  G.fxObjects.push({ update(dt) { t += dt; const k = Math.min(1, t / 0.25); s.position.lerpVectors(from, to, k); ring.position.copy(s.position); if (k >= 1) { G.scene.remove(s, ring); s.material.dispose(); ring.material.dispose(); eqBlast(to.x, to.y, to.z, 0.45); return false; } return true; } });
  sound('eqbolt');
}
// someone else's Equinox moves, as they arrive
function eqFx(f) {
  const o = f.uid ? G.others.get(f.uid) : null, near = Math.max(0, 1 - Math.hypot(f.x - G.player.pos.x, f.z - G.player.pos.z) / 90);
  if (f.kind === 'eqend') { if (f.full) eqFinale(f.x, f.y, f.z, near); else eqFizzle(f.x, f.y, f.z); }
  else if (f.kind === 'eqspin') { if (o && o.fx) o.fx.eq = { ...(o.fx.eq || {}), spin: { t0: now(), dur: 900 } }; sound('eqspin'); setTimeout(() => { if (!G) return; const q = o && o.placed ? o.pos : f; eqClashFx(q.x, q.y, q.z, false, near); }, 900); }
  else if (f.kind === 'eqclash') eqClashFx(f.x, f.y, f.z, !!f.small, near * 0.6);
  else if (f.kind === 'eqbolt') eqBolt(new THREE.Vector3(f.x, f.y, f.z), new THREE.Vector3(f.x2, f.y2, f.z2), !!f.dark);
  else if (f.kind === 'eqsummon') { eqBlast(f.x, f.y + 3, f.z, 1.2); sound('eqsummon'); }
}

// ---- Z: Liminal Beam ----
function eqBeamStart(m) {
  const p = G.player, n = now();
  if (p.blocking) setBlock(false);
  G.eqBeam = { m, t0: n, fireAt: n + EQ.charge, phase: 'charge', aim: aimPoint(), tickAt: 0, sparkAt: 0, humAt: 0, ticks: 0, vis: makeEqBeam(false) };
  if (p.fx) p.fx.eq = { ...(p.fx.eq || {}), beam: { phase: 'charge', t0: n } };
  updateAbilityCds();
}
const eqBeamRelease = () => { if (G && G.eqBeam) eqBeamEnd(false); };
function eqBeamEnd(full) {
  const B = G.eqBeam, p = G.player;
  if (!B) return;
  G.eqBeam = null;
  const fired = B.phase === 'fire', e = B.aim;
  G.moveCd[B.m.key] = opfun() ? 0 : now() + (fired ? B.m.cd * 1000 : 1500);
  if (p.fx && p.fx.eq) p.fx.eq.beam = { phase: 'back', t0: now() };
  B.vis.finish(full);
  const at = fired ? e : sunsOf(p.fx, p.pos, p.yaw)[0];
  const f = { kind: 'eqend', x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2), full: full ? 1 : 0 };
  if (full) eqFinale(f.x, f.y, f.z, 1); else eqFizzle(f.x, f.y, f.z);
  if (G.net) G.net.fx(f);
  if (G.twins) for (const b of G.twins.list) if (b.beam) { b.beam.finish(full); b.beam = null; }
  updateAbilityCds();
}
function eqBeamHit(B) {
  const p = G.player, e = B.aim, gy = groundUnder(e.x, e.y + 0.5, e.z);
  // it explodes where it ends, unless that's up in the sky
  const f = { kind: 'eqbeam', x: p.pos.x, y: p.pos.y + 3.2, z: p.pos.z, x2: e.x, y2: e.y, z2: e.z, w: 1.8, r: !Number.isFinite(gy) || e.y - gy < 8 ? 4.5 : 0, tier: 12 };
  const ids = hitEverything(f, EQ.perTick, { move: 'Liminal Beam', eq: true });
  G.equilized = G.equilized || {};
  for (const id of ids) G.equilized[id] = now() + EQ.eqFor;
  if (ids.length) twinsNote(ids[0]);
  eqBlast(e.x, e.y, e.z, 0.7);
  if (B.ticks++ % 2 === 0) sound('eqfire');
  // the reflections fire too, a third as hard
  if (G.twins) for (const b of G.twins.list) {
    if (b.dead) continue;
    b.acc = (b.acc || 0) + EQ.perTick / 3; const d = Math.floor(b.acc); b.acc -= d;
    if (d) { const ids2 = hitEverything({ ...f, x: b.pos.x, y: b.pos.y + 3, z: b.pos.z, w: 1.2, r: f.r ? 2.5 : 0 }, d, { move: 'Liminal Beam', by: `${G.me.name}'s Reflection` }); for (const id of ids2) G.equilized[id] = now() + EQ.eqFor; }
  }
}
// every frame: the beam (aim, charge, fire), Eclipse's clash, the reflections and the Equilized tags
function eqTick(dt) {
  const p = G.player, n = now(), B = G.eqBeam;
  if (B && (!isEquinox() || G.panel)) eqBeamEnd(false);
  else if (B) {
    B.aim.lerp(aimPoint(), 1 - Math.exp(-dt * 16));
    p.yaw = Math.atan2(B.aim.x - p.pos.x, B.aim.z - p.pos.z); p.avatar.root.rotation.y = p.yaw;
    if (B.phase === 'charge' && n >= B.fireAt) { B.phase = 'fire'; B.tickAt = n; if (p.fx && p.fx.eq && p.fx.eq.beam) p.fx.eq.beam.phase = 'fire'; G.save.stats.moves++; progress('moves'); }
    const [a, b] = sunsOf(p.fx, p.pos, p.yaw);
    B.vis.set(B.phase, Math.min(1, (n - B.t0) / EQ.charge), a, b, B.aim);
    if (B.phase === 'charge') {
      if (n > B.sparkAt) { B.sparkAt = n + 70; eqSpark(() => sunsOf(p.fx, p.pos, p.yaw)[0], true); eqSpark(() => sunsOf(p.fx, p.pos, p.yaw)[1], false); }
      if (n > B.humAt) { B.humAt = n + 500; sound('eqcharge', Math.floor((n - B.t0) / 500)); }
    } else {
      const stop = B.fireAt + EQ.fire;
      while (n >= B.tickAt && B.tickAt < stop) { B.tickAt += EQ.tick; eqBeamHit(B); }
      if (n >= stop) eqBeamEnd(true);
    }
  }
  if (G.eqSpin && n - G.eqSpin.t0 >= 900) { const s = G.eqSpin; G.eqSpin = null; eqClash(p.pos.x, p.pos.y, p.pos.z, s.m.dmg, s.m.r || 14, false); }
  twinsTick(dt);
  updateEqTags();
}

// ---- X: Eclipse ----
function eqEclipse(m) {
  const p = G.player, n = now();
  G.eqSpin = { t0: n, m };
  if (p.fx) p.fx.eq = { ...(p.fx.eq || {}), spin: { t0: n, dur: 900 } };
  sound('eqspin');
  if (G.net) G.net.fx({ kind: 'eqspin', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) });
  twinsMirror(m);
}
function eqClash(x, y, z, dmg, r, small) {
  eqClashFx(x, y, z, small, 1);
  const ids = hitEverything({ kind: 'burst', x, y, z, r, yaw: 0, tier: 12 }, dmg, { move: 'Eclipse', ...(small ? { by: `${G.me.name}'s Reflection` } : {}) });
  if (ids.length) twinsNote(ids[0]);
}

// ---- V: Reflections ----
function twinsSummon() {
  twinsClear(false);
  const p = G.player;
  G.twins = { until: now() + EQ.twinsFor, target: null, list: [-1, 1].map(side => makeTwin(side)) };
  for (const b of G.twins.list) eqBlast(b.pos.x, b.pos.y + 3, b.pos.z, 1.2);
  sound('eqsummon');
  if (G.net) G.net.fx({ kind: 'eqsummon', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) });
  toast('Reflections: two copies of you fight at your side for 30 seconds.', 'gold');
}
// a reflection: you, all in white (on your left) or all in black (on your right), with a sun over its head
function twinAvatar(name, dark, worn) {
  const a = buildAvatar(name, dark ? '#141414' : '#f2f2f2', worn && worn.look, worn && worn.items);
  const tint = m0 => { const m = m0.clone(); if (m.color) m.color.set(dark ? '#161616' : '#f4f4f4'); m.map = null; m.emissiveMap = null; m.vertexColors = false; if (m.emissive) m.emissive.set(dark ? '#000000' : '#5a5a5a'); m.emissiveIntensity = 1; m.userData.twin = true; m.needsUpdate = true; return m; };
  const paint = () => a.body.traverse(o => { if (o.isMesh && !o.material.userData.twin) o.material = tint(o.material); });
  paint(); { const fit = a.f6.loaded; a.f6.loaded = () => { fit(); paint(); }; }   // (a model in the look can come later)
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: dark ? '#050505' : '#ffffff' }));
  sun.position.y = a.tag.position.y + 0.5; sun.add(eqGlow(dark ? '#ffffff' : '#ffffff', dark ? 2.2 : 3.4, dark ? 0.35 : 0.8)); a.root.add(sun);
  G.scene.add(a.root);
  return a;
}
function makeTwin(side) {
  const p = G.player, dark = side > 0, right = new THREE.Vector3(-Math.cos(p.yaw), 0, Math.sin(p.yaw));
  const a = twinAvatar(`${G.me.name}'s Reflection`, dark, p.worn), pos = p.pos.clone().addScaledVector(right, 4.5 * side);
  a.root.position.copy(pos);
  a.tag.userData.draw(`${G.me.name}'s Reflection`, 'equinox', 100, {});
  return { side, dark, pos, yaw: p.yaw, hp: 100, avatar: a, atkAt: now() + 900, acc: 0, act: null, beam: null };
}
const twinsNote = id => { if (G.twins && id) G.twins.target = { id, at: now() }; };
// who they're after: whoever you hit last or whoever hit you last (for 20 seconds), while it's still there
function twinTarget() {
  const T = G.twins, t = T && T.target;
  if (!t || now() - t.at > 20000) return null;
  const id = t.id, r = G.raid;
  if (id === 'raid') return G.crawler && !G.crawler.dying && r && !r.dead && !r.gone ? { id, pos: new THREE.Vector3(G.world.arena.x, 0, G.world.arena.z) } : null;
  if (id.startsWith('p:')) { const o = G.others.get(id.slice(2)); return o && o.placed && o.data && o.data.pvp && G.player.pvp ? { id, pos: o.pos, uid: o.uid } : null; }
  const x = bossTargets().find(q => q.id === id);
  return x ? { id, pos: x.pos } : null;
}
function twinsTick(dt) {
  const T = G.twins;
  if (!T) return;
  const n = now(), p = G.player;
  if (n > T.until || T.list.every(b => b.dead) || !isEquinox()) { twinsClear(true); return; }
  const tg = twinTarget(), fwd = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x), flying = !!(p.flyToggle || (p.flyUntil || 0) > n || p.fly);
  for (const b of T.list) {
    if (b.dead) continue;
    let want;
    if (tg) { const dx = b.pos.x - tg.pos.x, dz = b.pos.z - tg.pos.z, d = Math.hypot(dx, dz) || 1; want = new THREE.Vector3(tg.pos.x + dx / d * 7, 0, tg.pos.z + dz / d * 7); }
    else want = p.pos.clone().addScaledVector(right, 4.5 * b.side).addScaledVector(fwd, -1.2);
    const dx = want.x - b.pos.x, dz = want.z - b.pos.z, d = Math.hypot(dx, dz);
    let sp = 0;
    if (d > 90) b.pos.set(want.x, p.pos.y, want.z);
    else if (d > 0.05) { sp = Math.min(70, d * 6); b.pos.x += dx / d * sp * dt; b.pos.z += dz / d * sp * dt; }
    const gy = groundUnder(b.pos.x, Math.max(b.pos.y, p.pos.y) + 3, b.pos.z), wy = flying || !Number.isFinite(gy) ? p.pos.y : gy;
    b.pos.y += (wy - b.pos.y) * Math.min(1, dt * 8);
    const face = tg ? tg.pos : sp > 2 ? want : null;
    if (face) b.yaw = Math.atan2(face.x - b.pos.x, face.z - b.pos.z);
    else { let r = p.yaw - b.yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); b.yaw += r * Math.min(1, dt * 8); }
    b.avatar.root.position.copy(b.pos); b.avatar.root.rotation.y = b.yaw;
    const act = b.act && n - b.act.t0 < b.act.dur ? { kind: b.act.kind, k: (n - b.act.t0) / b.act.dur } : null;
    b.avatar.animate(dt, sp > 2 ? Math.max(sp, 8) : 0, false, null, 'float', act);
    if (tg && n > b.atkAt && tg.pos.distanceTo(b.pos) < 40) { b.atkAt = n + 1400; twinBolt(b, tg); }
    // your beam: theirs, thinner, to the same place
    const B = G.eqBeam;
    if (B && B.phase === 'fire') { if (!b.beam) b.beam = makeEqBeam(true); const c = b.pos.clone().setY(b.pos.y + 3); b.beam.set('fire', 1, c, c, B.aim); }
    else if (b.beam && !B) { b.beam.finish(false); b.beam = null; }
  }
}
function twinBolt(b, tg) {
  const from = b.pos.clone().setY(b.pos.y + 3), to = new THREE.Vector3(tg.pos.x, (tg.pos.y || 0) + (tg.id === 'raid' ? 6 : 2.5), tg.pos.z);
  b.act = { kind: 'throw', t0: now(), dur: 320 };
  eqBolt(from, to, b.dark);
  if (G.net) G.net.fx({ kind: 'eqbolt', x: +from.x.toFixed(1), y: +from.y.toFixed(1), z: +from.z.toFixed(1), x2: +to.x.toFixed(1), y2: +to.y.toFixed(1), z2: +to.z.toFixed(1), dark: b.dark ? 1 : 0 });
  setTimeout(() => {
    if (!G) return;
    if (tg.id === 'raid') { if (G.crawler && G.raid && !G.raid.dead) { G.raidDmg = (G.raidDmg || 0) + EQ.bolt; G.crawler.flash(); G.net.raidHit(EQ.bolt).catch(() => {}); } }
    else if (tg.id.startsWith('p:')) { if (G.net && G.player.pvp) G.net.hit(tg.uid, { dmg: EQ.bolt, fx: +from.x.toFixed(2), fz: +from.z.toFixed(2), by: `${G.me.name}'s Reflection`, aura: '『EQUINOX』', move: 'Reflection' }); }
    else bossDamage(tg.id, EQ.bolt);
  }, 250);
}
// your moves, copied by the reflections a third as hard (the beam is in eqBeamHit)
function twinsMirror(m, f) {
  const T = G.twins;
  if (!T) return;
  for (const b of T.list) {
    if (b.dead) continue;
    if (m.kind === 'eqeclipse') setTimeout(() => { if (!G || !G.twins || b.dead) return; eqClash(b.pos.x, b.pos.y, b.pos.z, Math.round(m.dmg / 3), 10, true); if (G.net) G.net.fx({ kind: 'eqclash', x: +b.pos.x.toFixed(2), y: +b.pos.y.toFixed(2), z: +b.pos.z.toFixed(2), small: 1 }); }, 900);
    else if (f && m.dmg) {
      const g = { ...f, x: +b.pos.x.toFixed(2), y: +b.pos.y.toFixed(2), z: +b.pos.z.toFixed(2), seed: Math.floor(Math.random() * 1e6) };
      if (m.kind === 'dash' || m.kind === 'blink' || m.kind === 'leap' || m.kind === 'flight') continue;
      const fx = castFx(G.scene, g); if (fx) G.fxObjects.push(fx);
      if (G.net) G.net.fx(g);
      const ids = hitEverything(g, Math.max(1, Math.round(m.dmg / 3)), { move: m.name, by: `${G.me.name}'s Reflection` });
      if (ids.length) twinsNote(ids[0]);
    }
  }
}
// something hit one of them
function twinHurt(i, dmg, src) {
  const T = G.twins, b = T && T.list[i];
  if (!b || b.dead || !(dmg > 0)) return;
  b.hp -= dmg; twinsNote(src);
  b.avatar.tag.userData.draw(`${G.me.name}'s Reflection`, 'equinox', Math.max(0, Math.round(b.hp)), {});
  if (b.hp > 0) return;
  b.dead = true;
  eqBlast(b.pos.x, b.pos.y + 3, b.pos.z, 1);
  G.scene.remove(b.avatar.root); b.avatar.dispose();
  if (b.beam) { b.beam.finish(false); b.beam = null; }
  toast('One of your reflections shattered.', 'warn');
}
function twinsClear(faded) {
  const T = G.twins;
  if (!T) return;
  G.twins = null;
  for (const b of T.list) { if (b.beam) b.beam.finish(false); if (b.dead) continue; eqBlast(b.pos.x, b.pos.y + 3, b.pos.z, 0.8); G.scene.remove(b.avatar.root); b.avatar.dispose(); }
  if (faded) toast('Your reflections faded.');
}
// for the network: your beam (where it points, charging or firing) and your reflections
function eqNetState() {
  const B = G.eqBeam, T = G.twins;
  if (!B && !T) return undefined;
  const ex = {};
  if (B) ex.bm = [+B.aim.x.toFixed(1), +B.aim.y.toFixed(1), +B.aim.z.toFixed(1), B.phase === 'fire' ? 2 : 1];
  if (T) ex.bt = T.list.flatMap(b => [+b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1), +b.yaw.toFixed(2), b.dead ? 0 : Math.max(1, Math.round(b.hp))]);
  return ex;
}
// someone else's beam and reflections, every frame
function eqRemote(o, dt) {
  const n = now(), bm = o.bm;
  if (bm && o.fx) {
    const phase = bm[3] === 2 ? 'fire' : 'charge';
    if (!o.eqB) o.eqB = { vis: makeEqBeam(false), aim: new THREE.Vector3(bm[0], bm[1], bm[2]), t0: n, blastAt: 0 };
    const E = o.eqB;
    o.fx.eq = { ...(o.fx.eq || {}), beam: { phase, t0: E.t0 } };
    E.aim.lerp(new THREE.Vector3(bm[0], bm[1], bm[2]), 1 - Math.exp(-dt * 12));
    const [a, b] = sunsOf(o.fx, o.pos, o.yaw);
    E.vis.set(phase, Math.min(1, (n - E.t0) / EQ.charge), a, b, E.aim);
    if (phase === 'fire' && n > E.blastAt) { E.blastAt = n + 200; eqBlast(E.aim.x, E.aim.y, E.aim.z, 0.7); }
  } else if (o.eqB) { o.eqB.vis.finish(false); o.eqB = null; if (o.fx && o.fx.eq) o.fx.eq.beam = { phase: 'back', t0: n }; }
  const bt = o.bt;
  if (!bt && !o.eqT) return;
  o.eqT = o.eqT || [null, null];
  for (let i = 0; i < 2; i++) {
    const v = bt ? bt.slice(i * 5, i * 5 + 5) : [], cur = o.eqT[i];
    if (v.length < 5 || !v[4]) { if (cur) { eqBlast(cur.pos.x, cur.pos.y + 3, cur.pos.z, 0.8); G.scene.remove(cur.avatar.root); cur.avatar.dispose(); if (cur.beam) cur.beam.finish(false); o.eqT[i] = null; } continue; }
    let t = cur;
    if (!t) { t = o.eqT[i] = { avatar: twinAvatar(`${(o.data && o.data.name) || 'Someone'}'s Reflection`, i === 1, o.worn), pos: new THREE.Vector3(v[0], v[1], v[2]), yaw: v[3], hp: null, beam: null }; t.avatar.root.position.copy(t.pos); }
    const before = t.pos.clone();
    t.pos.lerp(new THREE.Vector3(v[0], v[1], v[2]), 1 - Math.exp(-dt * 12));
    let r = v[3] - t.yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); t.yaw += r * Math.min(1, dt * 12);
    t.avatar.root.position.copy(t.pos); t.avatar.root.rotation.y = t.yaw;
    t.avatar.animate(dt, before.distanceTo(t.pos) / Math.max(dt, 0.001) > 2 ? 12 : 0, false, null, 'float', null);
    if (t.hp !== v[4]) { t.hp = v[4]; t.avatar.tag.userData.draw(`${(o.data && o.data.name) || 'Someone'}'s Reflection`, 'equinox', v[4], {}); }
    if (o.eqB && bm && bm[3] === 2) { if (!t.beam) t.beam = makeEqBeam(true); const c = t.pos.clone().setY(t.pos.y + 3); t.beam.set('fire', 1, c, c, o.eqB.aim); }
    else if (t.beam) { t.beam.finish(false); t.beam = null; }
  }
  if (!bt) o.eqT = null;
}
function eqRemoteGone(o) {
  if (o.eqB) { o.eqB.vis.finish(false); o.eqB = null; }
  if (o.eqT) { for (const t of o.eqT) if (t) { G.scene.remove(t.avatar.root); t.avatar.dispose(); if (t.beam) t.beam.finish(false); } o.eqT = null; }
}

// Minecraft-style effects from the aura, for whoever used it and everyone watching
function mcFx(f, mine) {
  const sc = G.scene, add = o => o && G.fxObjects.push(o), o = !mine && f.uid ? G.others.get(f.uid) : null;
  const near = Math.max(0, 1 - Math.hypot(f.x - G.player.pos.x, f.z - G.player.pos.z) / 90);
  switch (f.kind) {
    case 'mcsweep': add(MCFX.sweep(sc, f.x, f.y - 1.4, f.z, f.yaw)); if (near > 0) sound(f.axe ? 'axe' : 'sword'); if (o) { o.act = { kind: f.axe ? 'axe' : 'swing', t0: now(), dur: f.axe ? 550 : 360 }; xHold(o.avatar, f.w || (f.axe ? 'axe' : 'sword')); } break;
    case 'mcgust': add(MCFX.gust(sc, f.x, f.y, f.z)); if (near > 0) sound('gust'); if (o) xHold(o.avatar, 'wind'); break;
    case 'mcthrow': add(MCFX.throw(sc, 'pearl', new THREE.Vector3(f.x, f.y + 4, f.z), new THREE.Vector3(f.x, f.y + 18, f.z), 0.25, 0)); if (near > 0) sound('throw'); if (o) xHold(o.avatar, 'pearl'); break;
    case 'mcpearl': add(MCFX.portal(sc, f.x, f.y, f.z)); add(MCFX.portal(sc, f.x, f.y2, f.z)); if (near > 0) sound('pearl'); break;
    case 'mcsmash': add(MCFX.smash(sc, f.x, f.y, f.z, f.power || 1)); add(MCFX.crit(sc, f.x, f.y, f.z)); if (near > 0) { sound('smash'); G.shake = Math.max(G.shake || 0, near * 1.2); } if (o) xHold(o.avatar, 'mace'); break;
    case 'mclunge': if (mine) playLunge(1); else playLunge(near); add(castFx(sc, { kind: 'dash', x: f.x, y: f.y, z: f.z, x2: f.x + Math.sin(f.yaw) * 15, y2: f.y, z2: f.z + Math.cos(f.yaw) * 15, c: '#b388ff' })); if (o) { o.act = { kind: 'lunge', t0: now(), dur: 380 }; xHold(o.avatar, 'spear'); } break;
    case 'mcheal': add(MCFX.heal(sc, f.x, f.y - 1.5, f.z)); if (near > 0) sound('burp'); if (o) xHold(o.avatar, 'sword'); break;
    case 'mcwind': {   // a wind charge thrown down, and its burst where it lands
      const dur = Math.min(0.35, Math.max(0.08, (f.y - f.y2) / 70));
      add(MCFX.throw(sc, 'wind', new THREE.Vector3(f.x, f.y + 3.2, f.z), new THREE.Vector3(f.x, f.y2 + 0.4, f.z), dur, 0)); if (near > 0) sound('windthrow');
      setTimeout(() => { if (G) { G.fxObjects.push(MCFX.gust(G.scene, f.x, f.y2, f.z)); if (near > 0) sound('gust'); } }, dur * 1000);
      if (o) { o.act = { kind: 'throw', t0: now(), dur: 300 }; xHold(o.avatar, 'wind'); }
      break;
    }
    case 'mcrocket': add(rocketSparks(sc, f.x, f.y, f.z)); if (near > 0) sound('windthrow'); break;
    case 'mcjoust': add(MCFX.crit(sc, f.x, f.y, f.z)); if (near > 0) sound('axe'); if (o) xHold(o.avatar, 'spear'); break;
    case 'mctotem': add(MCFX.totem(sc, f.x, f.y, f.z)); if (near > 0) { sound('totem'); if (mine) G.shake = Math.max(G.shake || 0, 0.5); } break;
  }
}

// The spear lunge sound, a recording, for every lunge in the game (yours, other players', and X's)
let lungeBuf = null, lungeLoad = null;
function loadLunge() {
  if (lungeBuf || lungeLoad || !G || !G.audio) return;
  const get = name => fetch(new URL('./sfx/' + name, import.meta.url)).then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then(b => G.audio.decodeAudioData(b));
  lungeLoad = get('spear_lunge.ogg').catch(() => get('spear_lunge.wav')).then(b => { lungeBuf = b; }).catch(() => {});
}
function playLunge(v = 1) {
  if (!G || !G.audio) return;
  if (!lungeBuf) { loadLunge(); return; }
  const gain = v * vol('sfx'); if (gain < 0.02) return;
  const src = G.audio.createBufferSource(), g = G.audio.createGain();
  src.buffer = lungeBuf; src.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = gain;
  src.connect(g); g.connect(G.audio.destination); src.start();
}

// ---------------- how things come and go (pops.js) ----------------
const POPS = [
  { s: '.oc-panel', on: '.oc-panel-box', move: 'window', page: e => { const t = e.querySelector('.oc-tabs .on'); return e.dataset.panel + (t ? t.dataset.tab : ''); }, body: '.oc-panel-body', items: '.oc-grid > *' },
  { s: '.oc-confirm', on: '.oc-confirm-card', move: 'small' }, { s: '.oc-lockon', on: '.oc-lockon-card', move: 'small' }, { s: '.oc-more', move: 'down' }, { s: '.oc-prompt', move: 'small' }, { s: '.oc-tip', move: 'small' }, { s: '.oc-batch', move: 'up' },
  { s: '.oc-fishbar', move: 'up' }, { s: '.oc-raidbar', move: 'down' }, { s: '.oc-bossbar', move: 'down' }, { s: '.oc-hearts', move: 'up' }, { s: '.oc-rt-actions', move: 'up' }, { s: '.oc-apick-pop', move: 'small' }, { s: '.oc-cmd-leave', move: 'down' }, { s: '.oc-opfun', move: 'left' }, { s: '.oc-toast', in: false, out: false },
  { s: '.oc-topleft', move: 'left', hud: true }, { s: '.oc-menu', move: 'left', hud: true }, { s: '.oc-players', move: 'right', hud: true }, { s: '.oc-rollbar', move: 'bottom', hud: true }, { s: '.oc-bl', move: 'bottom', hud: true }, { s: '.oc-br', move: 'bottom', hud: true }, { s: '.oc-chat', move: 'left', hud: true },
];

// ---------------- panels ----------------
const TITLES = { storage: 'Aura Storage', collection: 'Collection', inventory: 'Inventory', quests: 'Quests', stats: 'Stats', settings: 'Settings', admin: 'Admin',
  mari: 'Mari', jester: 'The Jester', finn: 'Old Finn', marlin: 'Marlin\'s Fish Market', nova: 'Nova\'s Daily Shop', stella: 'Stella', ghost: 'The Ghost', devpc: 'Terminal',
  cmdgate: 'The Commander\'s Gate', jake: 'Jake\'s Workshop', jack: 'Jack the Pumpkin', hex: 'Hex' + "'" + 's Halloween Auras', achievements: 'Achievements', pass: 'Season Pass', invite: 'Invite friends', jukebox: 'Jukebox' };
function openPanel(id) {
  if (G.fishing) stopFishing();
  closeEmotes(false);
  dropMouse();
  G.panel = id;
  const box = $q('.oc-panel'), body = box.querySelector('.oc-panel-body');
  box.classList.remove('hidden');
  box.dataset.panel = id;
  box.querySelector('h2').textContent = TITLES[id] || '';
  body.scrollTop = 0;
  ({ storage: renderStorage, collection: renderCollection, inventory: renderInventory, quests: renderQuests, stats: renderStats, settings: renderSettings, admin: renderAdmin,
    mari: () => renderShop('mari'), jester: () => renderShop('jester'), finn: () => renderShop('finn'), marlin: renderMarlin, nova: renderDaily, stella: renderStella, ghost: renderGhost, devpc: renderTerminal,
    cmdgate: renderCmdGate, jake: renderJake, jack: renderJack, hex: renderHex, achievements: renderAchievements, pass: renderPass, invite: renderInvite, jukebox: renderJukebox })[id](body);
  if (id === 'achievements' || id === 'pass') dotFor(id, false);
}
function renderInvite(body) {
  const g = G; g.inv ||= createInvites({ api: API(), game: 'ocrng', btn: 'oc-btn', skip: uid => G === g && g.others.has(uid), say: (t, k) => toast(t, k === 'bad' ? 'warn' : k), sfx: () => { if (G === g) sound('click'); } });
  g.inv.hold(); body.innerHTML = '<div data-invites></div>'; g.inv.into(body.firstChild);
}
function closePanel() {
  if (!G) return;
  G.panel = null; if (G.sorter) { G.sorter.stop(); G.sorter = null; }
  $q('.oc-panel').classList.add('hidden');
  grabMouse();   // Shift Lock was on: it still is
}
const rerender = () => { if (G && G.panel && !(G.sorter && G.sorter.on)) openPanel(G.panel); };
const priceText = pr => pr.coins ? `$ ${short(pr.coins, true)}` : pr.f ? `F ${short(pr.f, true)}` : `V ${short(pr.void, true)}`;
const priceClass = pr => pr.coins ? 'coin' : pr.f ? 'f' : 'void';
const moneyRow = () => `<div class="oc-money-row"><span class="oc-pill coin">$ ${num(G.save.coins)}</span><span class="oc-pill f">F ${num(G.save.f)}</span><span class="oc-pill void">V ${num(G.save.void)}</span></div>`;
const tabsHtml = (tabs, cur) => `<div class="oc-tabs">${tabs.map(([id, label]) => `<button type="button" data-tab="${id}" class="${cur === id ? 'on' : ''}">${label}</button>`).join('')}</div>`;
const onlyText = a => { const o = a.only; if (!o) return a.native ? `${WEATHERS[a.native].name}: ${WEATHERS[a.native].bt}x as likely` : ''; if (o.legacy) return 'Only for players who had 『EQUINOX』 before it changed'; if (o.boss && a.id === 'commander') return 'Only from beating _________ (the Commander) alone, with one life'; if (o.boss) return 'Only from beating ____X____: most damage, no deaths, 250 damage or more'; if (o.time) return o.time === 'day' ? 'Only during the day' : 'Only at night'; if (o.weather === 'halloween') return 'Only during the Halloween event (or from Hex)'; const w = WEATHERS[o.weather]; return w ? `Only in ${w.name}` : ''; };

// The Sol's-style storage screen: information on the left, a grid of tiles on the right.
// order: the name under which this list keeps the order you dragged it into (order.js)
function storageLayout(body, { tabs, tab, tiles, info, onTab, after, order, search = true }) {
  if (G.sorter) { G.sorter.stop(); G.sorter = null; }
  const at = order && `frixion_order_ocrng_${G.me.uid}_${order}`, plain = tiles; if (at) tiles = sorted(at, plain, t => t.id);
  body.innerHTML = `<div class="oc-store"><div class="oc-info"><div class="oc-info-title">[ Information ]</div><div class="oc-info-body"></div></div>
    <div class="oc-store-main"><div class="oc-store-top">${search ? '<label class="oc-search">' + IC.search + '<input type="search" placeholder="Search"></label>' : ''}${tabs ? tabsHtml(tabs, tab) : ''}${at ? `<button type="button" class="oc-btn oc-unsort"${own(at) ? '' : ' hidden'}>Reset order</button>` : ''}</div><div class="oc-grid"></div></div></div>`;
  const grid = body.querySelector('.oc-grid'), infoEl = body.querySelector('.oc-info-body');
  const scrollKey = (G.panel || '') + ':' + (tab || ''), keepScroll = G.gridScroll && G.gridScroll.k === scrollKey ? G.gridScroll.y : 0;
  grid.onscroll = () => { G.gridScroll = { k: scrollKey, y: grid.scrollTop }; };
  let sel = G.sel && tiles.find(t => t.id === G.sel) ? G.sel : tiles[0] && tiles[0].id;
  const draw = (q = '') => {
    const list = tiles.filter(t => !q || t.search.includes(q.toLowerCase()));
    grid.innerHTML = list.length ? list.map(t => `<button type="button" class="oc-tile${t.id === sel ? ' sel' : ''}${t.eq ? ' eq' : ''}${t.locked ? ' locked' : ''}${t.dim ? ' dim' : ''}${t.fav ? ' fav' : ''}" data-id="${esc(t.id)}">${t.html}${t.count != null ? `<b class="oc-tile-n">${t.count}</b>` : ''}</button>`).join('') : '<p class="oc-empty">Nothing here yet.</p>';
    grid.querySelectorAll('.oc-tile').forEach(b => b.onclick = () => { sel = G.sel = b.dataset.id; grid.querySelectorAll('.oc-tile').forEach(x => x.classList.toggle('sel', x === b)); showInfo(); });
    if (after) after(grid);
  };
  const showInfo = () => { const t = tiles.find(x => x.id === sel); infoEl.innerHTML = ''; if (t) info(t, infoEl); else infoEl.innerHTML = '<p class="oc-empty">Pick something on the right.</p>'; };
  draw(); showInfo(); grid.scrollTop = keepScroll;
  const s = body.querySelector('.oc-search input'), words = () => (s ? s.value.trim() : ''); if (s) s.oninput = () => draw(words());
  if (at) { const undo = body.querySelector('.oc-unsort'); undo.onclick = () => { forget(at); tiles = sorted(at, plain, t => t.id); undo.hidden = true; draw(words()); }; G.sorter = sortable(grid, { item: '.oc-tile', key: b => b.dataset.id, moved: keys => { keep(at, keys); tiles = sorted(at, plain, t => t.id); undo.hidden = false; } }); }
  body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { G.sel = null; onTab(b.dataset.tab); });
}
function auraTile(key, opts = {}) {
  const r = auraKey(key);
  return { id: r.key, search: r.name.toLowerCase(), eq: G.save.equipped === r.key, fav: !!G.save.locked[r.key], count: opts.count, locked: opts.locked, dim: opts.dim, html: `<span class="oc-tile-name" data-paint="${esc(r.key)}"${opts.locked ? ' data-hide="1"' : ''}></span>`, r };
}
function paintTiles(grid) {
  grid.querySelectorAll('[data-paint]').forEach(el => { const r = auraKey(el.dataset.paint); paintName(el, el.dataset.hide ? '???' : r.name, r, 'oc-tile-name'); });
}
function auraInfo(t, el, { owner } = {}) {
  const r = t.r, a = r.aura, moves = movesFor(r.key);
  const hidden = t.locked;
  el.innerHTML = `<div class="oc-info-name"></div><div class="oc-info-line">${tierLine(r.rarity, r.mut)}</div>
    ${a.sub && !hidden ? `<div class="oc-info-line dim">${esc(a.sub)}</div>` : ''}
    ${onlyText(a) ? `<div class="oc-info-line dim">${esc(onlyText(a))}</div>` : ''}
    ${!owner && !hidden ? `<div class="oc-info-line">Owned: <b>${num(auraCount(r.key))}</b></div>` : ''}
    ${!hidden ? `<div class="oc-info-line dim lore">${esc(loreOf(a.id))}</div>` : ''}
    ${moves.length && !hidden ? `<div class="oc-moves">${moves.map(m => `<div><kbd>${m.key.toUpperCase()}</kbd>${esc(m.name)}${m.dmg ? `<small>${m.dmg} dmg</small>` : '<small>move</small>'}</div>`).join('')}</div>` : ''}
    <div class="oc-info-actions"></div>`;
  paintName(el.querySelector('.oc-info-name'), hidden ? '???' : r.name, r, 'oc-info-name');
  const actions = el.querySelector('.oc-info-actions');
  if ((auraCount(r.key) > 0 || owner) && !hidden) {
    const eq = G.save.equipped === r.key, locked = !!G.save.locked[r.key];
    actions.innerHTML = `<button type="button" class="oc-btn ${eq ? 'bad' : 'ok'}" data-eq>${eq ? 'Unequip' : 'Equip'}</button>`
      + (owner ? '' : `<button type="button" class="oc-btn" data-lock>${locked ? 'Unlock' : 'Lock'}</button>`);
    const canRm = owner || locked ? 0 : auraCount(r.key) - (eq ? 1 : 0);
    if (!owner) actions.insertAdjacentHTML('afterend', `${canRm > 0 ? amountHtml(canRm) : ''}<div class="oc-info-actions"><button type="button" class="oc-btn bad" data-rm ${canRm > 0 ? '' : 'disabled'}>${locked ? 'Locked' : eq && canRm < 1 ? 'Equipped' : 'Remove'}</button></div>`);
    actions.querySelector('[data-eq]').onclick = () => { equip(eq ? 'common' : r.key); rerender(); };
    const lk = actions.querySelector('[data-lock]'); if (lk) lk.onclick = () => { if (locked) delete G.save.locked[r.key]; else G.save.locked[r.key] = true; toast(locked ? 'Unlocked. It can be removed or used in crafting.' : 'Locked. It can\'t be removed or used in crafting.'); markDirty(); rerender(); };
    const rm = el.querySelector('[data-rm]');
    if (rm && canRm > 0) { wireAmount(el, canRm); rm.onclick = async () => {
      if (G.save.locked[r.key]) return;
      const n = amountOf(el, canRm);
      if (!(await confirmBox(`Remove ${fmt(n)} ${r.name}? You can't get ${n > 1 ? 'them' : 'it'} back.`, 'Remove'))) return;
      G.save.auras[r.key] = auraCount(r.key) - n; if (G.save.auras[r.key] <= 0) delete G.save.auras[r.key];
      toast(`Removed ${fmt(n)} ${r.name}.`); markDirty(); rerender();
    }; }
  }
}
function renderStorage(body, tab = G.storeTab || 'storage') {
  G.storeTab = tab;
  const tabs = [['storage', 'Storage'], ['special', 'Special'], ...(isOwner() ? [['owner', 'Owner']] : [])];
  if (tab === 'owner' && !isOwner()) tab = 'storage';
  const keys = tab === 'owner' ? AURAS.map(a => a.id) : tab === 'special' ? AURAS.filter(isSpecial).map(a => a.id) : Object.keys(G.save.auras).filter(k => G.save.auras[k] > 0);
  const tiles = keys.map(k => auraTile(k, { count: tab === 'owner' ? null : num(auraCount(k)), dim: tab === 'special' && !auraCount(k) && !isOwner() })).sort((a, b) => b.r.rarity - a.r.rarity);
  storageLayout(body, { tabs, tab, tiles, after: paintTiles, order: 'auras_' + tab, info: (t, el) => auraInfo(t, el, { owner: tab === 'owner' }), onTab: tb => renderStorage(body, tb) });
  if (tab === 'storage') body.querySelector('.oc-store-top').insertAdjacentHTML('beforeend', `<div class="oc-found">Storage [${num(Object.values(G.save.auras).reduce((a, b) => a + b, 0))}]</div>`);
  if (tab === 'special') body.querySelector('.oc-store-top').insertAdjacentHTML('beforeend', '<div class="oc-found">Limited and boss auras</div>');
}
function renderCollection(body) {
  const found = G.save.found;
  const tiles = [...AURAS].sort((a, b) => b.rarity - a.rarity).map(a => auraTile(a.id, { locked: !found[a.id] }));
  storageLayout(body, { tiles, after: paintTiles, info: (t, el) => auraInfo(t, el, {}), onTab: () => {} });
  body.querySelector('.oc-store-top').insertAdjacentHTML('beforeend', `<div class="oc-found">Found ${Object.keys(found).filter(id => AURA[id]).length}/${AURAS.length}</div>`);
}
function renderInventory(body, tab = G.invTab || 'items') {
  if (tab === 'potions') tab = 'items'; if (tab === 'gear') tab = 'gears';
  if (tab === 'owner' && !isOwner()) tab = 'items';
  G.invTab = tab;
  const tabs = [['items', 'Items'], ['gears', 'Gears'], ['fish', 'Fish']];
  if (isOwner()) tabs.push(['owner', 'Owner']);
  const potionTile = (p, free) => ({ id: 'p:' + p.id, search: p.name.toLowerCase(), count: free ? '∞' : num(potionCount(p.id)), html: potionArt(p, 'oc-tile-art'), p });
  const gearTile = (g, free) => ({ id: 'gear:' + g.id, search: g.name.toLowerCase(), eq: G.save.hands[g.hand] === g.id, count: free ? null : num(G.save.gears[g.id] || 0), html: handGearArt(g, 'oc-tile-art'), gear: g });
  const charmTile = (i, free) => ({ id: 'g:' + i.id, search: i.name.toLowerCase(), eq: free && !!G.save.ownerGear[i.id], html: gearArt(i, 'oc-tile-art'), g: i });
  // a potion: how many to use, and deleting some (with a confirmation)
  const potionInfo = (p, free, el) => {
    const verb = p.chest ? 'Open' : 'Use', owned = potionCount(p.id), max = p.biome ? 1 : free ? 100 : owned;
    el.innerHTML = `${potionArt(p, 'oc-info-art')}<div class="oc-info-title2">${esc(p.name)}</div><div class="oc-info-line dim">${esc(p.desc)}</div>
      ${free ? '' : `<div class="oc-info-line">Owned: <b>${num(owned)}</b></div>`}${max > 0 ? amountHtml(max) : ''}<div class="oc-info-actions"><button type="button" class="oc-btn ok" data-use ${max > 0 ? '' : 'disabled'}>${verb}</button>${free ? '' : `<button type="button" class="oc-btn bad" data-del ${owned > 0 ? '' : 'disabled'}>Delete</button>`}</div>`;
    wireAmount(el, max);
    el.querySelector('[data-use]').onclick = () => { const n = amountOf(el, max); for (let i = 0; i < n; i++) if (!usePotion(p.id, free)) break; rerender(); };
    const del = el.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      const n = amountOf(el, owned);
      if (!(await confirmBox(`Delete ${fmt(n)} ${p.name}? You can't get ${n > 1 ? 'them' : 'it'} back.`, 'Delete'))) return;
      G.save.potions[p.id] = potionCount(p.id) - n; if (G.save.potions[p.id] <= 0) delete G.save.potions[p.id];
      toast(`Deleted ${fmt(n)} ${p.name}.`); markDirty(); rerender();
    };
  };
  const gearInfo = (g, free, el) => {
    const worn = G.save.hands[g.hand] === g.id;
    el.innerHTML = `${handGearArt(g, 'oc-info-art')}<div class="oc-info-title2">${esc(g.name)}</div><div class="oc-info-line dim">${g.hand === 'left' ? 'Left hand' : 'Right hand'}</div><div class="oc-info-line dim">${esc(g.desc)}</div>
      ${free ? '' : `<div class="oc-info-line">Owned: <b>${num(G.save.gears[g.id] || 0)}</b></div>`}<div class="oc-info-actions"><button type="button" class="oc-btn ${worn ? 'bad' : 'ok'}">${worn ? 'Unequip' : 'Equip'}</button></div>`;
    el.querySelector('button').onclick = () => { G.save.hands[g.hand] = worn ? null : g.id; toast(worn ? `Took off ${g.name}.` : `${g.name} is on your ${g.hand} hand.`); markDirty(); updateHud(); rerender(); };
  };
  const charmInfo = (i, free, el) => {
    const onNow = !!G.save.ownerGear[i.id];
    el.innerHTML = `${gearArt(i, 'oc-info-art')}<div class="oc-info-title2">${esc(i.name)}</div><div class="oc-info-line dim">Charm</div><div class="oc-info-line dim">${esc(i.desc)}</div>${free ? `<div class="oc-info-actions"><button type="button" class="oc-btn ${onNow ? 'bad' : 'ok'}">${onNow ? 'Unequip' : 'Equip'}</button></div>` : '<div class="oc-info-line ok">Works while you own it</div>'}`;
    const b = el.querySelector('button'); if (b) b.onclick = () => { G.save.ownerGear[i.id] = !onNow; markDirty(); updateHud(); rerender(); };
  };
  let tiles = [];
  if (tab === 'items') tiles = POTIONS.filter(p => !p.hidden && potionCount(p.id) > 0).map(p => potionTile(p, false));
  else if (tab === 'gears') tiles = [...GEARS.filter(g => (G.save.gears[g.id] || 0) > 0).map(g => gearTile(g, false)), ...ITEMS.filter(i => G.save.items[i.id]).map(i => charmTile(i, false))];
  else if (tab === 'owner') tiles = [...POTIONS.filter(p => !p.hidden).map(p => potionTile(p, true)), ...GEARS.map(g => gearTile(g, true)), ...ITEMS.map(i => charmTile(i, true))];
  else tiles = FISH.filter(f => (G.save.fish[f.id] || 0) > 0).map(f => ({ id: 'f:' + f.id, search: f.name.toLowerCase(), count: num(G.save.fish[f.id]), html: fishArt(f.color, 'oc-tile-art'), f }));
  const free = tab === 'owner';
  const info = (t, el) => {
    if (t.p) return potionInfo(t.p, free, el);
    if (t.gear) return gearInfo(t.gear, free, el);
    if (t.g) return charmInfo(t.g, free, el);
    el.innerHTML = `${fishArt(t.f.color, 'oc-info-art')}<div class="oc-info-title2">${esc(t.f.name)}</div><div class="oc-info-line dim">${t.f.junk ? 'Worth nothing. Marlin takes it anyway.' : `Marlin pays ${t.f.value} F each.`}</div><div class="oc-info-line">Owned: <b>${num(G.save.fish[t.f.id])}</b></div>`;
  };
  storageLayout(body, { tabs, tab, tiles, info, order: tab, onTab: tb => renderInventory(body, tb) });
  if (tab === 'gears' || tab === 'owner') {
    const name = id => (id && GEAR[id] ? GEAR[id].name : 'empty');
    body.querySelector('.oc-store-top').insertAdjacentHTML('beforeend', `<div class="oc-found">Left hand: <b>${esc(name(G.save.hands.left))}</b>  |  Right hand: <b>${esc(name(G.save.hands.right))}</b></div>`);
  }
}
// Using a potion. free: the Owner tab (nothing is used up).
function usePotion(id, free = false) {
  let p = POTION[id];
  if (!p || (!free && potionCount(id) < 1)) return false;
  if (p.group) {
    const other = activeEffects().find(e => POTION[e.id].group === p.group && e.id !== id);
    if (other) { toast(`${POTION[other.id].name} is already working. Only one at a time.`, 'warn'); return false; }
  }
  if (p.biome) return useBiomeItem(p, free);
  if (p.batch && (G.batchQueue || 0) >= 1000000) { toast('Wait for your current rolls to finish.', 'warn'); return false; }
  if (!free) G.save.potions[id] = potionCount(id) - 1;
  if (p.chest) {   // a potion chest: a handful of random potions
    const c = CHEST_POOLS[p.chest], got = {};
    for (let i = 0; i < c.n; i++) { let r = Math.random() * c.pool.reduce((s2, x) => s2 + x[1], 0); const pick = c.pool.find(x => (r -= x[1]) <= 0) || c.pool[0]; got[pick[0]] = (got[pick[0]] || 0) + 1; }
    toast(`${p.name}: ` + giveReward({ potions: got }), 'gold'); sound('secret'); markDirty(); updateHud();
    return true;
  }
  if (p.mystery) {   // ???: anything can happen
    const roll = Math.random();
    if (roll < 0.4) { G.queued.push('heavenly'); toast('??? turned into a Heavenly Potion for your next roll.', 'gold'); }
    else if (roll < 0.7) { addEffect('xyz', { name: 'Overclocked', luck: 3, speed: 1 }); toast('???: Overclocked. +300% luck and +100% roll speed for 5 minutes.', 'gold'); }
    else { G.player.sizeTo = Math.random() < 0.5 ? 0.4 : 2.4; G.player.sizeUntil = now() + 120000; toast('??? did something to your body.', 'gold'); }
  } else if (p.strange) {
    const pool = STRANGE[p.strange]; let r = Math.random() * pool.reduce((s, o) => s + o.w, 0);
    const out = pool.find(o => (r -= o.w) <= 0) || pool[0];
    addEffect(id, out);
    toast(`${p.name}: ${out.name}.`, out.luck < 0 || out.speed < 0 ? 'warn' : 'gold');
  } else if (p.size) { G.player.sizeUntil = 0; addEffect(id); toast(`${p.name} is working.`, 'gold'); }
  else if (p.oneRoll) { G.queued.push(id); toast(`${p.name} is ready for your next roll.`, 'gold'); }
  else if (p.batch) queueBatch(p.batch, p.name);
  else if (p.boost) { G.rollBuffs.push({ id, left: p.boost.n }); toast(`${p.name} works on your next ${short(p.boost.n, true)} rolls.`, 'gold'); }
  else { addEffect(id); toast(`${p.name} is working.`, 'gold'); }
  G.save.stats.potions++; progress('potions');
  sound('potion'); markDirty(); updateHud();
  return true;
}

// ---------------- shops and people ----------------
const SHOPS = {
  mari: { intro: 'Hello, dear. Potions for luck and speed, and charms that last. My special deals change every 15 minutes.', potions: ['lucky', 'luckl', 'luckxl', 'speed', 'speedl', 'speedxl', 'spoid1', 'spoid2', 'spoid3', 'mixed'], items: ['gloves', 'boots', 'solarlens', 'moonlocket'], rotating: true },
  finn: { intro: 'Rods and a brew for divers. I only take F.', potions: ['diver'], items: ['goldrod', 'voidlantern'], quest: 'summit' },
  jester: { intro: 'Strange things for strange people. Five Void Coins, and I will give you something... oblivious.', potions: ['strange1', 'strange2', 'bound', 'heavenly', 'oblivion', 'controller', 'rune_wind', 'rune_frost', 'rune_rain', 'rune_sand', 'rune_hell', 'rune_galaxy', 'rune_corruption', 'rune_nothing'], items: [], quest: 'cards' },
};
const canAfford = pr => (pr.coins ? G.save.coins >= pr.coins : pr.f ? G.save.f >= pr.f : G.save.void >= pr.void);
function shopRow(thing, isItem, price, button) {
  return `<div class="oc-row">${isItem ? gearArt(thing) : potionArt(thing)}<div class="oc-row-text"><b>${esc(thing.name)}</b><span>${esc(thing.desc)}</span></div>
    <span class="oc-price ${priceClass(price)} ${canAfford(price) ? '' : 'no'}">${priceText(price)}</span>${button}</div>`;
}
function pay(pr) { if (pr.coins) G.save.coins -= pr.coins; else if (pr.f) G.save.f -= pr.f; else G.save.void -= pr.void; }
function buy(kind, id, price) {
  const thing = kind === 'item' ? ITEM[id] : POTION[id], pr = price || thing.price;
  if (!canAfford(pr)) { toast('You can\'t afford that.', 'warn'); return false; }
  pay(pr);
  if (kind === 'item') G.save.items[id] = true; else G.save.potions[id] = potionCount(id) + 1;
  toast(`You got ${thing.name}.`, 'gold'); sound('coin'); markDirty(); updateHud();
  return true;
}
// A side quest card at the top of an NPC's panel: start it, see how it is going, or hand it in.
function questCard(id) {
  const q = SIDE_QUEST[id], st = G.save.quests.side[id];
  const state = typeof st === 'object' && st ? st.state : st;
  let status = '', button = '';
  if (!state) button = `<button type="button" class="oc-btn ok" data-q-start="${id}">Accept</button>`;
  else if (state === 'done') status = '<span class="oc-q-done">Done</span>';
  else {
    if (id === 'cards') status = `Cards found: ${(st.found || []).length}/3`;
    if (id === 'gladiator') status = `Knockouts: ${st.ko || 0}/5`;
    if (id === 'koi') { const has = (G.save.fish.koi || 0) > 0 && (G.save.fish.jelly || 0) > 0; status = has ? 'You have both fish.' : 'Bring a Spirit Koi and a Moon Jelly.'; if (has) button = '<button type="button" class="oc-btn ok" data-q-turn="koi">Hand them over</button>'; }
    if (id === 'ghost') { status = st.locket ? 'You found the locket.' : 'Fish in Tower Creek at night.'; if (st.locket) button = '<button type="button" class="oc-btn ok" data-q-turn="ghost">Give back the locket</button>'; }
    if (id === 'stella') { status = state === 'star' ? 'You have a Stella\'s Star.' : 'Find a Stella\'s Star during Starfall.'; if (state === 'star') button = '<button type="button" class="oc-btn ok" data-q-turn="stella">Give her the star</button>'; }
    if (id === 'summit') status = 'Climb the mountain and ring the bell.';
  }
  return `<div class="oc-quest-card"><div class="oc-q-title">${IC.quests}<b>${esc(q.title)}</b>${status ? `<span class="oc-q-status">${status}</span>` : ''}</div><p>${esc(q.text)}</p><div class="oc-q-foot"><span>Reward: ${esc(q.reward)}</span>${button}</div></div>`;
}
function wireQuestCards(body) {
  body.querySelectorAll('[data-q-start]').forEach(b => b.onclick = () => {
    const id = b.dataset.qStart, side = G.save.quests.side;
    side[id] = id === 'cards' ? { state: 'active', found: [] } : id === 'gladiator' ? { state: 'active', ko: 0 } : id === 'ghost' ? { state: 'active' } : id === 'koi' ? { state: 'active' } : 'active';
    toast(`Quest started: ${SIDE_QUEST[id].title}`, 'gold'); sound('secret'); refreshWorldFlags(); markDirty(); rerender();
  });
  body.querySelectorAll('[data-q-turn]').forEach(b => b.onclick = () => {
    const id = b.dataset.qTurn, side = G.save.quests.side;
    if (id === 'koi') { G.save.fish.koi--; G.save.fish.jelly--; side.koi = { state: 'done' }; toast('Marlin is amazed. ' + giveReward({ items: ['goldrod'] }), 'gold'); }
    if (id === 'ghost') { side.ghost = { state: 'done' }; toast('The ghost smiles and fades. ' + giveReward({ items: ['moonlocket'], coins: 5000 }), 'gold'); }
    if (id === 'stella') { side.stella = 'done'; toast('Stella can brew again. A portal now links her camp and the cave mouth, and her cauldron is open.', 'gold'); }
    sound('secret'); refreshWorldFlags(); markDirty(); rerender();
  });
}
function renderShop(id, body = $q('.oc-panel-body')) {
  if (id === 'jester' && !G.env.jester) { body.innerHTML = '<p class="oc-empty">The Jester has left. He comes back every 4 hours.</p>'; return; }
  const sh = SHOPS[id];
  const row = (thing, isItem) => { const owned = isItem && G.save.items[thing.id]; return shopRow(thing, isItem, thing.price, `<button type="button" class="oc-btn sm" data-buy="${isItem ? 'item' : 'potion'}:${thing.id}" ${owned || !canAfford(thing.price) ? 'disabled' : ''}>${owned ? 'Owned' : thing.price.void ? 'Trade' : 'Buy'}</button>`); };
  body.innerHTML = `<p class="oc-intro">${esc(sh.intro)}</p>${sh.quest ? questCard(sh.quest) : ''}${moneyRow()}
    ${sh.rotating ? mariDealsHtml() : ''}<div class="oc-list">${sh.potions.map(p => row(POTION[p], false)).join('')}${sh.items.map(i => row(ITEM[i], true)).join('')}</div>`;
  body.querySelectorAll('[data-deal]').forEach(b => b.onclick = () => buyDeal(+b.dataset.deal, () => renderShop(id, body)));
  body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const [kind, tid] = b.dataset.buy.split(':'); buy(kind, tid); renderShop(id, body); });
  wireQuestCards(body);
}
// Mari's specials: three deals that change every 15 minutes, one of each per player
function mariDealsHtml() {
  const n = srvNow(), slot = Math.floor(n / MARI_SLOT_MS), deals = mariDeals(n), bought = G.save.mariSlot === slot ? G.save.mariBought || [] : [];
  return `<h3>Special deals <small>new ones in ${fmtTime(MARI_SLOT_MS - (n % MARI_SLOT_MS))}</small></h3><div class="oc-list">${deals.map((o, i) => {
    const thing = o.kind === 'void' ? { name: 'Void Coin', desc: 'Trade 5 with the Jester for an Oblivion Potion.', price: o.price } : POTION[o.id], price = o.price || thing.price, sold = bought.includes(i);
    const btn = `<button type="button" class="oc-btn sm" data-deal="${i}" ${sold || !canAfford(price) ? 'disabled' : ''}>${sold ? 'Sold out' : 'Buy'}</button>`;
    return o.kind === 'void' ? `<div class="oc-row">${coinArt('void')}<div class="oc-row-text"><b>Void Coin</b><span>${thing.desc}</span></div><span class="oc-price ${priceClass(price)}">${priceText(price)}</span>${btn}</div>` : shopRow(thing, false, price, btn);
  }).join('')}</div><h3>Always in stock</h3>`;
}
function buyDeal(i, after) {
  const n = srvNow(), slot = Math.floor(n / MARI_SLOT_MS), o = mariDeals(n)[i];
  if (G.save.mariSlot !== slot) { G.save.mariSlot = slot; G.save.mariBought = []; }
  if (!o || G.save.mariBought.includes(i)) return;
  const price = o.price || POTION[o.id].price;
  if (!canAfford(price)) { toast('You can\'t afford that.', 'warn'); return; }
  pay(price);
  if (o.kind === 'void') G.save.void++; else G.save.potions[o.id] = potionCount(o.id) + 1;
  G.save.mariBought.push(i); toast(`You got ${o.kind === 'void' ? 'a Void Coin' : POTION[o.id].name}.`, 'gold'); sound('coin'); markDirty(); updateHud(); after();
}
// Nova: five deals a day, one of each per player. Changes at midnight UTC.
function renderDaily(body) {
  const day = dayIndex(srvNow());
  if (G.save.daily.day !== day) G.save.daily = { day, bought: [] };
  const stock = dailyStock(day);
  const left = 86400000 - (srvNow() % 86400000);
  body.innerHTML = `<p class="oc-intro">New deals every day. You can buy one of each. Next deals in <b>${fmtTime(left)}</b>.</p>${questCard('gladiator')}${moneyRow()}
    <div class="oc-list">${stock.map((o, i) => {
      const sold = G.save.daily.bought.includes(i) || (o.kind === 'item' && G.save.items[o.id]);
      const btn = `<button type="button" class="oc-btn sm" data-d="${i}" ${sold || !canAfford(o.price) ? 'disabled' : ''}>${sold ? 'Sold out' : 'Buy'}</button>`;
      if (o.kind === 'void') return `<div class="oc-row">${coinArt('void')}<div class="oc-row-text"><b>Void Coin</b><span>Trade 5 with the Jester for an Oblivion Potion.</span></div><span class="oc-price ${priceClass(o.price)} ${canAfford(o.price) ? '' : 'no'}">${priceText(o.price)}</span>${btn}</div>`;
      return shopRow(o.kind === 'item' ? ITEM[o.id] : POTION[o.id], o.kind === 'item', o.price, btn);
    }).join('')}</div>`;
  body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
    const i = +b.dataset.d, o = stock[i];
    if (o.kind === 'void') { if (!canAfford(o.price)) return; pay(o.price); G.save.void++; toast('You got a Void Coin.', 'gold'); sound('coin'); }
    else if (!buy(o.kind, o.id, o.price)) return;
    G.save.daily.bought.push(i); markDirty(); updateHud(); renderDaily(body);
  });
  wireQuestCards(body);
}
// Marlin buys fish for F.
function renderMarlin(body) {
  const fish = FISH.filter(f => (G.save.fish[f.id] || 0) > 0);
  const total = fish.reduce((s, f) => s + f.value * G.save.fish[f.id], 0);
  body.innerHTML = `<p class="oc-intro">Fresh fish, fair prices. I pay in F.</p>${questCard('koi')}
    ${fish.length ? `<div class="oc-list">${fish.map(f => `<div class="oc-row">${fishArt(f.color)}<div class="oc-row-text"><b>${esc(f.name)}</b><span>x${num(G.save.fish[f.id])} at ${f.value} F each</span></div><span class="oc-price f">F ${num(f.value * G.save.fish[f.id])}</span><button type="button" class="oc-btn sm" data-sell="${f.id}">Sell</button></div>`).join('')}</div>
    <button type="button" class="oc-btn wide ok" data-sellall>Sell all for F ${num(total)}</button>` : '<p class="oc-empty">You have no fish. Fish at any glowing ring by the water, then come back.</p>'}`;
  const sell = ids => { let got = 0; ids.forEach(id => { got += FISHES[id].value * (G.save.fish[id] || 0); G.save.fish[id] = 0; }); G.save.f += got; toast(`Sold for ${short(got)} F.`, 'gold'); sound('coin'); markDirty(); updateHud(); renderMarlin(body); };
  body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => sell([b.dataset.sell]));
  const all = body.querySelector('[data-sellall]'); if (all) all.onclick = () => sell(fish.map(f => f.id));
  wireQuestCards(body);
}
// Stella: her quest, then her cauldron. Recipes use potions and auras from your storage.
function renderStella(body) {
  const side = G.save.quests.side, open = side.stella === 'done';
  const recipes = POTIONS.filter(p => p.recipe);
  const have = haveFor;   // (locked auras are never used)
  const parts = p => Object.entries(p.recipe).flatMap(([kind, list]) => Object.entries(list).map(([id, n]) => ({ kind, id, n, name: kind === 'auras' ? AURA[id].name : POTION[id].name, ok: have(kind, id) >= n })));
  body.innerHTML = `<p class="oc-intro">${open ? 'Ah, a fellow brewer. Bring me what a recipe needs and I will brew it for you.' : 'My cauldron has gone cold. I need one Stella\'s Star to light it again. They only fall during Starfall.'}</p>${questCard('stella')}
    ${open ? `<div class="oc-list">${recipes.map(p => { const ps = parts(p), ok = ps.every(x => x.ok); return `<div class="oc-row recipe">${potionArt(p)}<div class="oc-row-text"><b>${esc(p.name)}</b><span>${esc(p.desc)}</span><span class="oc-need">${ps.map(x => `<i class="${x.ok ? 'ok' : 'no'}">${x.n} ${esc(x.name)}${x.kind === 'auras' ? (G.save.locked[x.id] ? ' (aura, locked)' : ' (aura)') : ''}</i>`).join('')}</span></div><button type="button" class="oc-btn sm ok" data-craft="${p.id}" ${ok ? '' : 'disabled'}>Brew</button></div>`; }).join('')}</div>` : ''}`;
  body.querySelectorAll('[data-craft]').forEach(b => b.onclick = () => {
    const p = POTION[b.dataset.craft], ps = parts(p);
    if (!ps.every(x => x.ok)) return;
    for (const x of ps) { if (x.kind === 'auras') { G.save.auras[x.id] -= x.n; if (G.save.auras[x.id] <= 0) { delete G.save.auras[x.id]; if (G.save.equipped === x.id) equip('common', true); } } else G.save.potions[x.id] -= x.n; }
    G.save.potions[p.id] = potionCount(p.id) + 1;
    toast(`Stella brewed a ${p.name}.`, 'gold'); sound('potion'); markDirty(); renderStella(body);
  });
  wireQuestCards(body);
}
function renderGhost(body) {
  body.innerHTML = `<p class="oc-intro">Oh... you can see me? I lost my locket in the creek by the tower, long ago. Could you fish it out for me?</p>${questCard('ghost')}`;
  wireQuestCards(body);
}
// The computer in the Dev Room.
function renderTerminal(body) {
  const lines = ['OVERCONTROL RNG dev console', `build ${VERSION}`, '', '> list auras', `  ${AURAS.length} auras loaded. The rarest is 1 in ${fmt(AURAS[AURAS.length - 1].rarity)}.`, '> whoami', `  ${G.me.name}`, '> cat notes.txt', '  remember: the code OVERCONTROL still works.', '  also FRIXION. codes are case-sensitive.', '  todo: stop the duck from escaping the pond', ''];
  body.innerHTML = `<pre class="oc-term">${esc(lines.join('\n'))}<span class="oc-caret">_</span></pre><div class="oc-info-actions"><button type="button" class="oc-btn" data-run>Run secret.exe</button></div>`;
  body.querySelector('[data-run]').onclick = () => { findEgg('devpc'); body.querySelector('.oc-term').insertAdjacentText('beforeend', '\n> secret.exe\n  access granted. thanks for playing.\n'); };
}

// ---------------- runes and biome changers: start a biome for everyone ----------------
const NATURAL_BIOMES = ['windy', 'rain', 'snow', 'sandstorm', 'hell', 'starfall', 'heaven', 'corruption', 'null'];
function useBiomeItem(p, free) {
  if (!G.net || G.netDenied) { toast('Biome items need the lobby. Try again when you are online.', 'warn'); return false; }
  const ws = G.worldState || {}, n = srvNow();
  if (ws.weather && ws.weather.until > n) { toast(`A biome someone started is still going (${fmtTime(ws.weather.until - n)} left).`, 'warn'); return false; }
  let type = p.biome;
  if (type === 'random') type = NATURAL_BIOMES[Math.floor(Math.random() * NATURAL_BIOMES.length)];
  if (type === 'strange') type = Math.random() < 0.1 ? 'glitched' : NATURAL_BIOMES[Math.floor(Math.random() * NATURAL_BIOMES.length)];
  if (!free) G.save.potions[p.id] = potionCount(p.id) - 1;
  const g = G;
  g.net.setWorld({ weather: { type, until: n + 5 * 60000, by: g.me.name } }).then(() => { if (G !== g) return; toast(`${p.name}: ${WEATHERS[type].name} is starting for everyone.`, 'gold'); sound('weather'); },
    () => { if (!free) g.save.potions[p.id] = (g.save.potions[p.id] || 0) + 1; if (G !== g) { saveNow({ g }); return; } toast(`The biome couldn't start, so you still have your ${p.name}.`, 'warn'); markDirty(); });
  markDirty();
  return true;
}

// ---------------- Jake's Workshop: craft gears from auras (locked auras are never used) ----------------
function haveFor(kind, id) {
  if (kind === 'auras') return G.save.locked[id] ? 0 : auraCount(id);
  if (kind === 'gears') return (G.save.gears[id] || 0) - (G.save.hands.left === id || G.save.hands.right === id ? 1 : 0);
  return potionCount(id);
}
const nameFor = (kind, id) => (kind === 'auras' ? AURA[id].name : kind === 'gears' ? GEAR[id].name : POTION[id].name);
function recipeParts(recipe) {
  return Object.entries(recipe).flatMap(([kind, list]) => Object.entries(list).map(([id, n]) => ({ kind, id, n, have: haveFor(kind, id), name: nameFor(kind, id) })));
}
function renderJake(body, hand = G.jakeHand || 'right') {
  G.jakeHand = hand;
  const list = GEARS.filter(g => g.recipe && g.hand === hand);
  body.innerHTML = `<p class="oc-intro">Bring me auras and I'll build you something for your hands. One gear in each hand. Locked auras stay safe.</p>
    ${tabsHtml([['right', 'Right hand: luck and speed'], ['left', 'Left hand: the bonus roll']], hand)}
    <div class="oc-list">${list.map(g => {
      const parts = recipeParts(g.recipe), ok = parts.every(x => x.have >= x.n), owned = G.save.gears[g.id] || 0;
      return `<div class="oc-row recipe">${handGearArt(g)}<div class="oc-row-text"><b>${esc(g.name)}${owned ? ` <small class="oc-owned">x${num(owned)}</small>` : ''}</b><span>${esc(g.desc)}</span>
        <span class="oc-need">${parts.map(x => `<i class="${x.have >= x.n ? 'ok' : 'no'}">${short(Math.min(x.have, x.n))}/${short(x.n, true)} ${esc(x.name)}</i>`).join('')}</span></div>
        <button type="button" class="oc-btn sm ok" data-craft="${g.id}" ${ok ? '' : 'disabled'}>Craft</button></div>`;
    }).join('')}</div>`;
  body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => renderJake(body, b.dataset.tab));
  body.querySelectorAll('[data-craft]').forEach(b => b.onclick = () => {
    const g = GEAR[b.dataset.craft], parts = recipeParts(g.recipe);
    if (!parts.every(x => x.have >= x.n)) return;
    for (const x of parts) {
      if (x.kind === 'auras') { G.save.auras[x.id] -= x.n; if (G.save.auras[x.id] <= 0) { delete G.save.auras[x.id]; if (G.save.equipped === x.id) equip('common', true); } }
      else if (x.kind === 'gears') G.save.gears[x.id] -= x.n;
      else G.save.potions[x.id] -= x.n;
    }
    G.save.gears[g.id] = (G.save.gears[g.id] || 0) + 1;
    if (!G.save.hands[g.hand]) G.save.hands[g.hand] = g.id;
    G.save.stats.crafted = (G.save.stats.crafted || 0) + 1;
    toast(`Jake made you a ${g.name}.${G.save.hands[g.hand] === g.id ? ' It is on your ' + g.hand + ' hand.' : ' Equip it in the Inventory, under Gears.'}`, 'gold');
    sound('anvil'); markDirty(); checkAchievements(); updateHud(); renderJake(body, hand);
  });
}

// ---------------- Jack the Pumpkin (Halloween): Pumpkin Tokens for spooky things ----------------
// Hex sells Halloween auras for coins (the crown of the season also takes Pumpkin Tokens), only during the event.
function renderHex(body) {
  const keep = body.scrollTop, s = G.save;
  body.innerHTML = `<p class="oc-intro">Once a year, darling, and never again until next October. Coins, please. For 『HALLOWED』, Pumpkin Tokens too.</p>
    <div class="oc-money-row"><span class="oc-pill coin">$ ${num(s.coins)}</span><span class="oc-pill token">Tokens ${num(s.tokens)}</span></div>
    <div class="oc-list">${HEX_SHOP.map((o, i) => { const a = auraKey(o.aura), can = s.coins >= o.coins && s.tokens >= (o.tokens || 0);
      return `<div class="oc-row"><div class="oc-row-text"><b data-hexname="${i}"></b><span>1 in ${num(a.rarity)} ${tierOf(a.rarity).label}  |  Owned: ${num(auraCount(a.key))}</span></div><span class="oc-price ${can ? '' : 'no'}">$ ${short(o.coins, true)}${o.tokens ? ` + ${o.tokens} tokens` : ''}</span><button type="button" class="oc-btn sm ok" data-hex="${i}" ${can ? '' : 'disabled'}>Buy</button></div>`; }).join('')}</div>`;
  body.querySelectorAll('[data-hexname]').forEach(el => { const a = auraKey(HEX_SHOP[+el.dataset.hexname].aura); paintName(el, a.name, a, 'oc-row-aura'); });
  body.querySelectorAll('[data-hex]').forEach(b => b.onclick = () => {
    const o = HEX_SHOP[+b.dataset.hex], a = auraKey(o.aura);
    if (s.coins < o.coins || s.tokens < (o.tokens || 0)) return;
    s.coins -= o.coins; s.tokens -= o.tokens || 0; s.auras[a.key] = auraCount(a.key) + 1; s.found[a.aura.id] = true;
    toast(`Bought ${a.name} from Hex.`, 'gold'); sound('secret'); markDirty(); updateHud(); checkAchievements(); renderHex(body);
  });
  body.scrollTop = keep;
}
function renderJack(body) {
  if (!isHalloween()) { body.innerHTML = '<p class="oc-empty">Jack only comes out for Halloween.</p>'; return; }
  body.innerHTML = `<p class="oc-intro">Heh heh. Pumpkin Tokens fall all over the island this time of year. Bring them to me.</p>
    <div class="oc-money-row"><span class="oc-pill token">Tokens ${num(G.save.tokens)}</span></div>
    <div class="oc-list">${JACK_SHOP.map((o, i) => {
      const thing = o.kind === 'potion' ? POTION[o.id] : o.kind === 'gear' ? GEAR[o.id] : { name: `Title: ${o.id}`, desc: 'Wear it under your name.' };
      const art = o.kind === 'potion' ? potionArt(thing) : o.kind === 'gear' ? handGearArt(thing) : `<span class="oc-titleart">T</span>`;
      const done = o.kind === 'title' && G.save.titles.includes(o.id);
      return `<div class="oc-row">${art}<div class="oc-row-text"><b>${esc(thing.name)}</b><span>${esc(thing.desc)}</span></div><span class="oc-price token ${G.save.tokens >= o.tokens ? '' : 'no'}">${o.tokens} tokens</span><button type="button" class="oc-btn sm" data-j="${i}" ${G.save.tokens >= o.tokens && !done ? '' : 'disabled'}>${done ? 'Owned' : 'Trade'}</button></div>`;
    }).join('')}</div>`;
  body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
    const o = JACK_SHOP[+b.dataset.j]; if (G.save.tokens < o.tokens) return;
    G.save.tokens -= o.tokens;
    const got = o.kind === 'potion' ? giveReward({ potions: { [o.id]: 1 } }) : o.kind === 'gear' ? giveReward({ gears: [o.id] }) : giveReward({ title: o.id });
    toast('Jack: ' + got, 'gold'); sound('coin'); renderJack(body);
  });
}

// ---------------- achievements and the season pass ----------------
function renderAchievements(body) {
  const got = G.save.achievements, done = Object.keys(got).length;
  const rewardText = r => [r.coins ? `$ ${short(r.coins, true)}` : '', r.void ? `${r.void} Void Coin${r.void > 1 ? 's' : ''}` : '', ...Object.entries(r.potions || {}).map(([id, n]) => `${n} ${POTION[id].name}`)].filter(Boolean).join(', ');
  body.innerHTML = `<p class="oc-intro">${done}/${ACHIEVEMENTS.length} done. Every 10 achievements give +5% luck permanently (you have +${5 * Math.floor(done / 10)}%).</p>
    <div class="oc-list">${ACHIEVEMENTS.map(a => `<div class="oc-quest${got[a.id] ? ' got' : ''}"><div class="oc-q-text"><b>${esc(a.name)}${a.title ? ` <small class="oc-titletag">Title: ${esc(a.title)}</small>` : ''}</b><span>${esc(a.desc)}</span><span>Reward: ${esc(rewardText(a.reward))}</span></div><span class="oc-q-state ${got[a.id] ? 'ok' : ''}">${got[a.id] ? 'Done' : 'Locked'}</span></div>`).join('')}</div>`;
}
function renderPass(body) {
  const keep = body.scrollTop, keepX = (body.querySelector('.oc-pass') || {}).scrollLeft || 0;
  const lv = passLevel(), prem = API().premium(), P = G.save.pass;
  const open = PASS_REWARDS.filter(r => lv.level >= r.level && (!P.free.includes(r.level) || (prem && !P.prem.includes(r.level)))).length;
  const rewardText = r => [r.coins ? `$ ${short(r.coins, true)}` : '', r.void ? `${r.void} Void` : '', ...Object.entries(r.potions || {}).map(([id, n]) => `${n} ${POTION[id].name}`), ...(r.gears || []).map(id => GEAR[id].name + ' (gear)')].filter(Boolean).join(', ');
  body.innerHTML = `<div class="oc-pass-head"><b>${esc(SEASON.name)}</b><span>Level ${lv.level}/${SEASON.levels}</span></div>
    <div class="oc-bar big"><i style="width:${lv.need ? Math.round(lv.xp / lv.need * 100) : 100}%"></i><em>${lv.need ? `${num(lv.xp)} / ${num(lv.need)} XP` : 'Max level'}</em></div>
    <div class="oc-pass-tools"><p class="oc-empty">XP comes from rolling, fishing, picking up items, quests, secrets, achievements and raids. The second row is for Frixion Plus and higher.</p><button type="button" class="oc-btn ok" data-claimall ${open ? '' : 'disabled'}>Claim all${open ? ` (${open})` : ''}</button></div>
    <div class="oc-pass">${PASS_REWARDS.map(r => {
      const reached = lv.level >= r.level, gotF = P.free.includes(r.level), gotP = P.prem.includes(r.level);
      return `<div class="oc-pass-lv${reached ? ' reached' : ''}"><b>${r.level}</b>
        <div class="oc-pass-cell">${esc(rewardText(r.free))}<button type="button" class="oc-btn sm ok" data-pf="${r.level}" ${reached && !gotF ? '' : 'disabled'}>${gotF ? 'Claimed' : 'Claim'}</button></div>
        <div class="oc-pass-cell prem">${esc(rewardText(r.prem))}<button type="button" class="oc-btn sm" data-pp="${r.level}" ${reached && !gotP && prem ? '' : 'disabled'}>${gotP ? 'Claimed' : prem ? 'Claim' : 'Plus'}</button></div></div>`;
    }).join('')}</div>`;
  const claim = (row, level, quiet) => {
    const r = PASS_REWARDS[level - 1]; if (!r || passLevel().level < level || P[row].includes(level)) return false;
    if (row === 'prem' && !API().premium()) return false;
    P[row].push(level);
    const got = giveReward(row === 'free' ? r.free : r.prem);
    if (!quiet) { toast(`Season Pass level ${level}: ` + got, 'gold'); sound('secret'); markDirty(); renderPass(body); }
    return true;
  };
  body.querySelector('[data-claimall]').onclick = () => {
    let n = 0;
    for (const r of PASS_REWARDS) { if (claim('free', r.level, true)) n++; if (prem && claim('prem', r.level, true)) n++; }
    if (n) { toast(`Season Pass: claimed ${n} reward${n > 1 ? 's' : ''}.`, 'gold'); sound('secret'); markDirty(); }
    renderPass(body);
  };
  body.scrollTop = keep; body.querySelector('.oc-pass').scrollLeft = keepX;
  body.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => claim('free', +b.dataset.pf));
  body.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => claim('prem', +b.dataset.pp));
}
// The jukebox under the tower: play the theme of any aura you have found.
function renderJukebox(body) {
  const found = AURAS.filter(a => G.save.found[a.id] && tierIndex(a.rarity) >= 1).sort((a, b) => b.rarity - a.rarity);
  const biomes = ['clear-day', 'clear-night', ...Object.keys(WEATHERS).filter(w => w !== 'clear' && !WEATHERS[w].hidden)];
  body.innerHTML = `<p class="oc-intro">Every aura from Shadowed up has a song. Pick one. ${G.jukebox ? '<button type="button" class="oc-btn sm bad" data-stop>Stop</button>' : ''}</p>
    <h3>Auras you have found</h3><div class="oc-chips">${found.length ? found.map(a => `<button type="button" class="oc-chip${G.jukebox === 'aura:' + a.id ? ' on' : ''}" data-song="aura:${a.id}" style="color:${a.c}">${esc(a.name)}</button>`).join('') : '<p class="oc-empty">Roll a Shadowed aura or rarer first.</p>'}</div>
    <h3>Biomes</h3><div class="oc-chips">${biomes.map(b => `<button type="button" class="oc-chip${G.jukebox === 'biome:' + b ? ' on' : ''}" data-song="biome:${b}">${esc(b === 'clear-day' ? 'Normal (day)' : b === 'clear-night' ? 'Normal (night)' : WEATHERS[b].name)}</button>`).join('')}</div>`;
  body.querySelectorAll('[data-song]').forEach(b => b.onclick = () => { G.jukebox = b.dataset.song; pickMusic(); renderJukebox(body); });
  const s = body.querySelector('[data-stop]'); if (s) s.onclick = () => { G.jukebox = null; pickMusic(); renderJukebox(body); };
}

// ---------------- quests, stats ----------------
function renderQuests(body) {
  checkDay();
  const q = G.save.quests, left = 86400000 - (srvNow() % 86400000);
  const daily = G.todays.map(d => {
    const n = q.prog[d.id] || 0, done = n >= d.goal, claimed = q.claimed.includes(d.id);
    const reward = [d.reward.coins ? `$ ${short(d.reward.coins, true)}` : '', ...Object.entries(d.reward.potions || {}).map(([id, k]) => `${k} ${POTION[id].name}`)].filter(Boolean).join(', ');
    return `<div class="oc-quest${claimed ? ' claimed' : ''}"><div class="oc-q-text"><b>${esc(d.text)}</b><span>Reward: ${esc(reward)}</span><div class="oc-bar"><i style="width:${Math.round(n / d.goal * 100)}%"></i><em>${short(n)}/${short(d.goal, true)}</em></div></div>
      <button type="button" class="oc-btn sm ok" data-claim="${d.id}" ${done && !claimed ? '' : 'disabled'}>${claimed ? 'Claimed' : 'Claim'}</button></div>`;
  }).join('');
  const side = Object.values(SIDE_QUEST).map(sq => {
    const st = q.side[sq.id], state = typeof st === 'object' && st ? st.state : st;
    return `<div class="oc-quest side"><div class="oc-q-text"><b>${esc(sq.title)}</b><span>${esc(sq.giver)}, ${esc(sq.where)}</span></div><span class="oc-q-state ${state === 'done' ? 'ok' : state ? 'on' : ''}">${state === 'done' ? 'Done' : state ? 'In progress' : 'Not started'}</span></div>`;
  }).join('');
  body.innerHTML = `<h3>Daily quests <small>New ones in ${fmtTime(left)}</small></h3><div class="oc-list">${daily}</div><h3>Side quests <small>Talk to people around the island</small></h3><div class="oc-list">${side}</div>`;
  body.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
    const d = DAILY_QUESTS.find(x => x.id === b.dataset.claim);
    if (!d || q.claimed.includes(d.id) || (q.prog[d.id] || 0) < d.goal) return;
    q.claimed.push(d.id); G.save.stats.dailies = (G.save.stats.dailies || 0) + 1; addXp(150);
    toast('Quest done: ' + giveReward(d.reward), 'gold'); sound('secret'); progress('none'); renderQuests(body);
  });
}
// The lists the server keeps (askServer), with the names on the accounts
async function showBoard(top) {
  const g = G, rolls = x => ({ value: short(x.n), full: fmt(x.n) }), aura = x => { const a = auraKey(x.best); return { value: a.name, color: a.mut ? a.mut.color : a.aura.c }; };
  const rows = (l, more) => Promise.all(l.map(async x => ({ name: (await person(x.name)).name, ...more(x) })));
  const board = { since: new Date(top.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }), rolls: await rows(top.rolls, rolls), rare: await rows(top.rare, aura), old: await rows(top.old, aura) };
  if (g && G === g) { g.board = board; g.world.setBoard(board); }
}
function renderStats(body, tab = G.statsTab || 'you', fresh = false) {
  G.statsTab = tab;
  const s = G.save, st = s.stats, best = auraKey(s.best), top = G.board || {};
  const row = (label, value) => `<div class="oc-stat"><span>${label}</span><b>${value}</b></div>`;
  const both = (n, sign = '') => (n >= 10000 ? `<small>${fmt(n)}</small>${sign}${short(n)}` : sign + fmt(n));   // (short, and the whole number beside it)
  const list = (rows, from = 1) => rows && rows.length ? rows.map((r, i) => `<div class="oc-stat"><span>${from + i}. ${esc(r.name)}</span><b style="${r.color ? 'color:' + r.color : ''}"${r.full ? ` title="${r.full}"` : ''}>${esc(r.value)}</b></div>`).join('') : `<p class="oc-empty">${rows ? 'Nobody yet.' : top.failed ? 'Could not load this. Try again later.' : 'Loading...'}</p>`;
  body.innerHTML = tabsHtml([['you', 'You'], ['top', 'Top Players']], tab) + (tab === 'you' ? `<div class="oc-stats-grid">
    ${row('Rolls', both(s.rolls))}${row('Best aura', '<span class="oc-best"></span>')}${row('Auras found', `${Object.keys(s.found).filter(id => AURA[id]).length}/${AURAS.length}`)}
    ${row('Fish caught', both(st.fish))}${row('Items picked up', both(st.pickups))}${row('Potions used', both(st.potions))}
    ${row('Moves used', both(st.moves))}${row('PvP knockouts', both(st.kos))}${row('Secrets', `${Object.keys(s.eggs).filter(e => EGGS.includes(e)).length}/${EGGS.length}`)}
    ${row('Time played', fmtTime(st.playSecs * 1000))}${row('Coins', both(s.coins, '$ '))}${row('Side quests done', `${Object.values(s.quests.side).filter(v => v === 'done' || (v && v.state === 'done')).length}/${Object.keys(SIDE_QUEST).length}`)}</div>`
    : `<div class="oc-two"><div><h3>Most rolls</h3>${list(top.rolls)}</div><div><h3>Rarest aura</h3>${list(top.rare)}</div></div>${top.since ? `
    <p class="oc-empty">Since ${top.since}, rolls count at normal luck, up to 144,000 a day.</p>` : ''}${top.old && top.old.length ? `
    <h3>Rarest aura before ${top.since}</h3><div class="oc-two">${[0, 4].map(i => `<div>${top.old[i] ? list(top.old.slice(i, i + 4), i + 1) : ''}</div>`).join('')}</div>` : ''}`);
  const bestEl = body.querySelector('.oc-best'); if (bestEl) paintName(bestEl, best.name, best, 'oc-best');
  body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => renderStats(body, b.dataset.tab));
  if (tab === 'top' && !fresh && (!top.since || Date.now() > G.askAt)) askServer().then(() => { if (G && G.panel === 'stats' && G.statsTab === 'top') renderStats(body, 'top', true); });
}

// ---------------- settings, like Sol's: tabs along the top, and Redeem Code under Misc ----------------
function renderSettings(body, tab = G.setTab || 'rolling') {
  G.setTab = tab;
  const s = G.save.settings;
  const check = (key, label) => `<label class="oc-check"><input type="checkbox" data-s="${key}" ${s[key] ? 'checked' : ''}><span></span>${label}</label>`;
  const slider = (key, label) => `<label class="oc-slider"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round(vol(key) * 100)}" data-v="${key}"><b>${Math.round(vol(key) * 100)}</b></label>`;
  let html = '';
  if (tab === 'rolling') html = `${check('autoEquip', 'Auto Equip: wear rarer auras as soon as you roll them')}
    <div class="oc-set-row"><b>Cutscenes</b>${[['all', 'Eldritch and up'], ['rare', 'Cataclysmic and up'], ['off', 'Off']].map(([v, l]) => `<button type="button" class="oc-btn sm ${s.cutscenes === v ? 'ok' : ''}" data-cut="${v}">${l}</button>`).join('')}</div>`;
  if (tab === 'sound') html = `${slider('music', 'Background Music')}${slider('mine', 'My Aura BGM')}${slider('others', 'Others\' Aura BGM')}${slider('sfx', 'Sound Effects')}`;
  if (tab === 'controls') html = `<label class="oc-slider"><span>Camera Sensitivity</span><input type="range" min="25" max="800" step="5" value="${Math.round((s.sens || 1) * 100)}" data-sens><b>${(s.sens || 1).toFixed(2)}x</b></label>
    ${G.touch ? '<div class="oc-keys"><b>Controls</b><span>Left circle: move. A finger anywhere else: turn the camera. Two fingers: zoom.</span><span>The camera at the top: Freecam. Up, Down and the left circle fly it.</span><span>To talk, fish or use something, tap its name on the screen.</span></div>' : `<div class="oc-keys"><b>Keys</b><span>WASD: move. Space: jump. Hold right mouse: turn the camera. Wheel: zoom. Shift: Shift Lock.</span><span>R: roll. E: talk, fish, use. Z X C V: aura moves. F: mobility move. /: chat. Period: emotes. Tab: player list.</span><span>P: Freecam. In it, WASD, Space and Q fly the camera, Shift is faster, the wheel sets the speed.</span></div>`}`;
  if (tab === 'misc') html = `<div class="oc-set-row"><b>PvP</b><button type="button" class="oc-btn sm ${G.player.pvp ? 'bad' : ''}" data-pvp>${G.player.pvp ? 'On' : 'Off'}</button><small class="oc-dim">With PvP on, your aura's moves hit other players who have it on too, and theirs hit you.</small></div>
    ${check('bubbles', 'Chat bubbles over heads')}
    <label class="oc-check"><input type="checkbox" data-pops ${popsWanted() ? 'checked' : ''}><span></span>Menu animations</label>
    ${check('serverRolls', 'Server roll messages: rare finds from everyone, in the chat\'s Server tab')}
    <div class="oc-set-row"><b>Graphics</b>${LEVELS.map(q => `<button type="button" class="oc-btn sm ${q === G.quality ? 'ok' : ''}" data-q="${q}">${LEVEL_NAMES[q]}</button>`).join('')}</div>
    <p class="oc-empty">Graphics changes apply the next time you open the game.</p>
    <div class="oc-set-row"><b>Redeem Code</b><button type="button" class="oc-btn sm" data-code>Open</button></div>
    <div class="oc-code hidden"><input type="text" maxlength="32" placeholder="Enter Code" spellcheck="false" autocomplete="off"><button type="button" class="oc-btn ok sm" data-redeem>Redeem</button></div><div class="oc-code-got hidden"></div>`;
  if (tab === 'titles') html = `<p class="oc-empty">Your title shows next to your name on the leaderboard, with its picture. Achievements give titles.</p>
    <div class="oc-titles">${[''].concat(G.save.titles).map(x => `<button type="button" class="oc-title-card${(G.save.title || '') === x ? ' on' : ''}" data-ttl="${esc(x)}">${x ? titleArt(x, 'oc-ttl big') : '<i class="oc-ttl big none"></i>'}<b style="color:${x ? titleInfo(x).color : '#bdbdbd'}">${x ? esc(x) : 'No title'}</b>${(G.save.title || '') === x ? '<small>Equipped</small>' : ''}</button>`).join('')}</div>`;
  body.innerHTML = tabsHtml([['rolling', 'Rolling'], ['sound', 'Sound'], ['controls', 'Controls'], ['titles', 'Leaderboard Titles'], ['misc', 'Miscellaneous']], tab) + `<div class="oc-set">${html}</div>`;
  body.querySelectorAll('[data-ttl]').forEach(b => b.onclick = () => { G.save.title = b.dataset.ttl; if (G.net) G.net.update({ title: b.dataset.ttl || null }); markDirty(); renderPlayers(); renderSettings(body); });
  body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => renderSettings(body, b.dataset.tab));
  body.querySelectorAll('[data-s]').forEach(c => c.onchange = () => { s[c.dataset.s] = c.checked; markDirty(); });
  const an = body.querySelector('[data-pops]'); if (an) an.onchange = () => setPops(an.checked);
  body.querySelectorAll('[data-cut]').forEach(b => b.onclick = () => { s.cutscenes = b.dataset.cut; markDirty(); renderSettings(body); });
  body.querySelectorAll('[data-v]').forEach(r => r.oninput = () => { s.vol[r.dataset.v] = r.value / 100; r.nextElementSibling.textContent = r.value; if (r.dataset.v === 'sfx') sound('tick', 600); pickMusic(); markDirty(); });
  const sens = body.querySelector('[data-sens]'); if (sens) sens.oninput = () => { s.sens = sens.value / 100; sens.nextElementSibling.textContent = s.sens.toFixed(2) + 'x'; markDirty(); };
  const pvp = body.querySelector('[data-pvp]'); if (pvp) pvp.onclick = () => { togglePvp(); renderSettings(body); };
  body.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { try { localStorage.setItem('ocrng.quality', b.dataset.q); } catch (e) {} levelPicked('ocrng'); body.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('ok', x === b)); });
  const ts = body.querySelector('[data-title]'); if (ts) ts.onchange = () => { G.save.title = ts.value; drawMyTag(); if (G.net) G.net.update({ title: ts.value || null }); markDirty(); };
  const codeBtn = body.querySelector('[data-code]');
  if (codeBtn) codeBtn.onclick = () => { const box = body.querySelector('.oc-code'); box.classList.toggle('hidden'); box.querySelector('input').focus(); };
  const red = body.querySelector('[data-redeem]');
  if (red) {
    const input = body.querySelector('.oc-code input');
    const got = body.querySelector('.oc-code-got');
    const go = () => { const code = input.value.trim(); redeemCode(code).then(r => { if (!r) return; input.value = ''; got.innerHTML = `<b>Redeemed ${esc(code)}</b><div class="oc-rws">${fromReward(r).map(e => rewardChip(e)).join('')}</div>`; got.classList.remove('hidden'); }); };
    red.onclick = go; input.onkeydown = e => { if (e.key === 'Enter') go(); e.stopPropagation(); };
  }
}
// Codes: a few built in, and the ones the Owner and Co-Owners make in the Admin panel (Firestore: rngCodes/{code}).
async function codeId(code) {
  if (!window.crypto || !crypto.subtle) return code;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ocrng:' + code));
  return [...new Uint8Array(h)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
}
async function redeemCode(code) {
  const g = G;
  if (!code || g.redeeming) return false;
  if (g.loadFailed) { toast('Your save didn\'t load, so codes can\'t be used now. Reopen the game to try again.', 'warn'); return false; }
  g.redeeming = true;
  try { return await useCode(g, code); } finally { g.redeeming = false; }
}
async function useCode(g, code) {
  const id = await codeId(code);
  if (G !== g) return false;
  if (Object.hasOwn(g.save.redeemed, id)) { toast('You already redeemed that code.', 'warn'); return false; }
  let reward = Object.hasOwn(BUILTIN_CODES, code) ? BUILTIN_CODES[code] : null;
  if (!reward) {
    try {
      const ref = API().db.collection('rngCodes').doc(code), d = await ref.get();
      if (G !== g) return false;
      if (!d.exists) { toast('That code doesn\'t exist. Codes are case-sensitive.', 'warn'); return false; }
      const c = d.data();
      if (c.expires && c.expires < srvNow()) { toast('That code has expired.', 'warn'); return false; }
      if (c.maxUses && (c.uses || 0) >= c.maxUses) { toast('That code has been used up.', 'warn'); return false; }
      reward = c.reward || {};
      await ref.update({ uses: API().FieldValue.increment(1) });
      if (G !== g) return false;
    } catch (e) { if (G === g) toast(e && e.code === 'permission-denied' ? 'You used that code before, or it was just used up.' : 'Couldn\'t check that code. Try again.', 'warn'); return false; }
  }
  G.save.redeemed[id] = srvNow();
  toast('Code redeemed: ' + giveReward(reward), 'gold'); sound('secret'); saveNow();
  return reward;
}

// The Owner and Co-Owners: start biomes, change the time, summon the Jester, fly and noclip, and make codes.
// The Owner's admin panel, laid out like Sol's: tabs along the top and big outlined tiles, each in its own colour. An
// active tile is filled in. Events and codes are for the Frixion Owner only.
function renderAdmin(body, tab = G.adminTab || 'biomes') {
  if (!G.me.owner) { body.innerHTML = ''; return; }
  G.adminTab = tab;
  const ws = G.worldState || {}, n = srvNow();
  const tile = (act, label, sub, onNow, color, cls = '') => `<button type="button" class="oc-adm-tile${onNow ? ' on' : ''}${cls ? ' ' + cls : ''}" data-a="${act}" style="--c:${color || '#ffffff'}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}${onNow ? '<i>ACTIVE</i>' : ''}</button>`;
  let html = '';
  if (tab === 'biomes') html = `<h3>[ Biomes ] <small>5 minutes, for everyone</small></h3><div class="oc-adm-grid">${Object.values(WEATHERS).filter(w => w.id !== 'clear' && !w.hidden).map(w => tile('w:' + w.id, `[ ${w.name.toUpperCase()} ]`, w.event ? 'Halloween' : '', ws.weather && ws.weather.type === w.id && ws.weather.until > n, w.color)).join('')}${tile('w:stop', 'NORMAL', 'End the biome', false, '#9e9e9e', 'stop')}</div>`;
  if (tab === 'events') html = `
    <h3>[ Raids ] <small>in the Pit, south-east of the plaza</small></h3><div class="oc-adm-grid">${tile('x:boss', '____X____', 'Summon him', G.xfight && G.xfight.live(), '#b388ff')}${tile('x:bossoff', 'SEND X AWAY', 'Ends his fight', false, '#9e9e9e', 'stop')}${tile('r:start', 'THE CRAWLER', 'Summon the worm', G.crawler && !G.crawler.dying, '#f0c87a')}${tile('r:stop', 'SEND IT AWAY', 'Ends the worm', false, '#9e9e9e', 'stop')}</div>
    <h3>[ _________ ] <small>fights going on now: join one to watch and help</small></h3><div class="oc-adm-grid">${cmdFightTiles(tile)}</div>
    <h3>[ Server Luck ] <small>10 minutes, for everyone</small></h3><div class="oc-adm-grid">${[2, 3, 10].map(m => tile('l:' + m, `LUCK x${m}`, 'Everyone rolls luckier', ws.luck && ws.luck.mult === m && ws.luck.until > n, '#ffd54f')).join('')}${tile('l:stop', 'NORMAL', 'End server luck', false, '#9e9e9e', 'stop')}</div>
    <h3>[ Time ] <small>10 minutes</small></h3><div class="oc-adm-grid">${tile('t:day', 'DAYTIME', 'Force day', ws.time && ws.time.mode === 'day' && ws.time.until > n, '#ffe082')}${tile('t:night', 'NIGHTTIME', 'Force night', ws.time && ws.time.mode === 'night' && ws.time.until > n, '#9fb4ff')}${tile('t:stop', 'NORMAL', 'Day and night as usual', false, '#9e9e9e', 'stop')}</div>
    <h3>[ The Jester ] <small>15 minutes</small></h3><div class="oc-adm-grid">${tile('j:on', 'SUMMON', 'The Jester arrives', ws.jesterUntil > n, '#d6a8ff')}${tile('j:off', 'SEND AWAY', 'The Jester leaves', false, '#9e9e9e', 'stop')}</div>
    <h3>[ Everything ]</h3><div class="oc-adm-grid">${tile('x:clear', 'END EVERY EVENT', 'Biome, time, luck and the Jester', false, '#ff6b6b', 'stop')}</div>`;
  if (tab === 'players') {
    const online = Object.entries((G.net && G.net.roster) || {}).filter(([u]) => u !== G.me.uid);
    html = `<h3>[ Find a Player ] <small>give them auras, set their rolls, or wipe everything they have (Me finds you)</small></h3>
      <div class="oc-adm-find"><input type="text" data-wn maxlength="40" placeholder="Username" spellcheck="false" autocomplete="off"><button type="button" class="oc-adm-btn" data-wf>Find</button><button type="button" class="oc-adm-btn" data-me>Me</button></div>
      ${online.length ? `<div class="oc-adm-online"><small>In the lobby:</small>${online.map(([u, d]) => `<button type="button" class="oc-adm-chip" data-pick="${esc(u)}">${esc(d.name || u)}</button>`).join('')}</div>` : ''}
      <div class="oc-adm-card hidden" data-wc></div>
      <h3>[ Give Everyone Online ] <small>${online.length + 1} in the lobby, you included</small></h3><div class="oc-adm-give" data-gall>${auraPicker()}<button type="button" class="oc-adm-btn ok" data-giveall>Give everyone</button></div>`;
  }
  if (tab === 'codes') html = codesHtml();
  if (tab === 'me') html = `<h3>[ OpFun ] <small>the Owner's fun mode</small></h3><div class="oc-adm-grid">${tile('m:opfun', 'OPFUN', 'No cooldowns on anything', G.save.settings.opfun, '#ff4fd8')}</div>
    <h3>[ Equip Any Aura ] <small>with any mutation</small></h3><div class="oc-adm-give">${auraPicker({ key: G.save.equipped, amount: false })}<button type="button" class="oc-adm-btn ok" data-eqgo>Equip</button></div>
    <h3>[ Movement ] <small>just you</small></h3><div class="oc-adm-grid">${tile('m:fly', 'FLY', 'Space up, Q down', G.player.fly, '#80d8ff')}${tile('m:noclip', 'NOCLIP', 'Walk through walls', G.player.noclip, '#80d8ff')}</div>
    <h3>[ Teleport ]</h3><div class="oc-adm-grid">${tile('m:spawn', 'SPAWN', 'The plaza', false, '#ffffff')}${tile('m:pit', 'THE PIT', 'Where raids happen', false, '#b388ff')}${tile('m:summit', 'MOUNTAIN TOP', 'The bell', false, '#ffffff')}${tile('m:stella', 'STELLA', 'Her cave', false, '#ffffff')}${tile('m:cmdgate', 'COMMANDER\'S GATE', 'East of the Pit', false, '#e0e0e0')}</div>`;
  body.innerHTML = tabsHtml([['biomes', 'Biomes'], ['events', 'Events'], ['players', 'Players'], ['codes', 'Codes'], ['me', 'Me']], tab) + `<div class="oc-admin">${html}</div>`;
  body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => renderAdmin(body, b.dataset.tab));
  body.querySelectorAll('.oc-apick').forEach(wirePicker);
  body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { adminAction(b.dataset.a); setTimeout(() => G && G.panel === 'admin' && renderAdmin(body), 300); });
  const eqGo = body.querySelector('[data-eqgo]');
  if (eqGo) eqGo.onclick = () => { equip(readPick(eqGo.parentElement).key); renderAdmin(body, 'me'); };
  if (tab === 'players') {
    const input = body.querySelector('[data-wn]'), card = body.querySelector('[data-wc]');
    const find = async () => {
      const q = input.value.trim(); if (!q) return;
      card.classList.remove('hidden'); card.innerHTML = '<p class="oc-empty">Looking...</p>';
      const found = await findSave(q);
      if (!G || G.panel !== 'admin') return;
      if (!found) { card.innerHTML = `<p class="oc-empty">No player named ${esc(q)} has Overcontrol RNG data.</p>`; return; }
      const d = found.data, best = auraKey(d.best || 'common');
      card.innerHTML = `<b>${esc(d.name || found.id)}</b><span>${fmt(d.rolls || 0)} ${d.rolls === 1 ? 'roll' : 'rolls'}  |  rarest: ${esc(best.name)}  |  ${Object.keys(d.auras || {}).length} kinds of aura</span><div class="oc-adm-find"><input type="number" inputmode="numeric" min="0" data-rolls value="${d.rolls || 0}"><button type="button" class="oc-adm-btn ok" data-setrolls>Set rolls</button></div><div class="oc-adm-give"><small>Give an aura</small>${auraPicker()}<button type="button" class="oc-adm-btn ok" data-give>Give</button></div><button type="button" class="oc-adm-btn bad" data-wipe>Wipe ALL data</button>`;
      const ri = card.querySelector('[data-rolls]'); ri.onkeydown = e => e.stopPropagation();
      card.querySelector('[data-setrolls]').onclick = () => setRolls(found.id, d.name || found.id, Math.max(0, Math.floor(+ri.value || 0)));
      card.querySelectorAll('.oc-apick').forEach(wirePicker);
      card.querySelector('[data-give]').onclick = () => { const g = readPick(card); giveAura(found.id, d.name || found.id, g.key, g.n); };
      let armed = 0;
      card.querySelector('[data-wipe]').onclick = e => {
        const b = e.currentTarget;
        if (Date.now() - armed > 4000) { armed = Date.now(); b.textContent = `Click again to permanently wipe ${d.name || found.id}`; return; }
        wipeSave(found.id, d.name || found.id).then(() => { card.innerHTML = `<p class="oc-empty">${esc(d.name || found.id)}'s data was wiped.</p>`; });
      };
    };
    body.querySelector('[data-wf]').onclick = find;
    body.querySelector('[data-me]').onclick = () => { input.value = G.me.name; find(); };
    body.querySelector('[data-giveall]').onclick = async () => {
      const g = readPick(body.querySelector('[data-gall]')), r = auraKey(g.key), roster = Object.entries((G.net && G.net.roster) || {}).filter(([u]) => u !== G.me.uid);
      applyGift(r.key, g.n, G.me.name, true);
      for (const [u] of roster) await G.net.gift(u, { key: r.key, n: g.n, by: G.me.name }).catch(() => {});
      toast(`Gave everyone in the lobby (${roster.length + 1}) ${g.n > 1 ? short(g.n) + 'x ' : ''}${r.name}.`, 'gold');
      if (G.chat && roster.length) G.chat.system(`[Admin]: ${G.me.name} gave everyone ${g.n > 1 ? short(g.n) + 'x ' : ''}${r.name}!`, '#ffd54f', 'server');
    };
    input.onkeydown = e => { if (e.key === 'Enter') find(); e.stopPropagation(); };
    body.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { input.value = b.dataset.pick; find(); });
  }
  if (tab === 'codes') wireCodes(body);
}
const changeBoard = x => server('owner', x).then(r => showBoard(r.top)).catch(e => toast(`Could not change the Top Players board. ${e.message}`, 'warn'));
// Put a player's roll count back (or change it). Your own changes at once; someone playing right now gets it through the
// gift inbox, or their next save would put the old number back.
async function setRolls(id, name, n) {
  changeBoard({ who: id, what: 'rolls', n });
  if (id === G.me.uid) { Object.assign(G.save, { rolls: n, nums: null, late: 0 }); markDirty(); saveNow(); renderPlayers(); toast(`Your rolls are ${fmt(n)} now.`, 'gold'); return; }
  try {
    if (G.net && G.net.roster[id]) await G.net.gift(id, { rolls: n, by: G.me.name }); else await API().db.collection('rngSaves').doc(id).update({ rolls: n, nums: null, late: 0 });
    toast(`${name} has ${fmt(n)} ${n === 1 ? 'roll' : 'rolls'} now.`, 'gold');
  } catch (e) { toast('Could not change their rolls.', 'warn'); }
}
// 『EQUINOX』 (and its mutations) as 『LEGACY EQUINOX』
const toLegacy = k => { const r = auraKey(k); return r.aura.id === 'equinox' ? 'legacyequinox' + (r.mut ? ':' + r.mut.id : '') : k; };
// Swap 『EQUINOX』 for 『LEGACY EQUINOX』 in every save, once, from the Owner's game, so players who don't come back
// get it too (everyone else got it when they loaded).
async function sweepEquinox() {
  if (!G || !G.me.owner || !G.net) return;
  const api = API(), flag = api.rtdb.ref('ocrng/sweeps/equinox1');
  try { if ((await flag.get()).val()) return; } catch (e) { return; }
  const col = api.db.collection('rngSaves'), FP = api.firebase.firestore.FieldPath, FV = api.FieldValue;
  const keys = ['equinox', ...Object.keys(MUTATIONS).map(m => 'equinox:' + m)], found = new Map();
  for (const k of keys) { try { (await col.where(new FP('auras', k), '>', 0).get()).docs.forEach(d => found.set(d.id, d)); } catch (e) {} }
  try { (await col.where('best', 'in', keys).get()).docs.forEach(d => found.set(d.id, d)); } catch (e) {}
  try { (await col.where(new FP('found', 'equinox'), '==', true).get()).docs.forEach(d => found.set(d.id, d)); } catch (e) {}
  let n = 0;
  for (const [id, d] of found) {
    if (id === G.me.uid) continue;
    const s = d.data(), auras = s.auras || {}, args = [], legacy = {};
    if ((s.flags || {}).noEquinox) continue;   // they have played since, and got theirs then
    for (const k of Object.keys(auras)) { const nk = toLegacy(k); if (nk !== k) { args.push(new FP('auras', k), FV.delete()); legacy[nk] = (legacy[nk] || auras[nk] || 0) + auras[k]; } }
    if (!Object.keys(legacy).length) legacy.legacyequinox = (auras.legacyequinox || 0) + 1;
    for (const [nk, c] of Object.entries(legacy)) args.push(new FP('auras', nk), c);
    const best = toLegacy(s.best || 'common');
    args.push('best', best, 'bestRarity', auraKey(best).rarity, new FP('found', 'equinox'), FV.delete(), new FP('found', 'legacyequinox'), true, new FP('flags', 'noEquinox'), true);
    if (s.equipped) args.push('equipped', toLegacy(s.equipped));
    try { await d.ref.update(...args); n++; } catch (e) {}
  }
  try { await flag.set({ at: Date.now(), players: n }); } catch (e) {}
  if (n) toast(`Gave 『LEGACY EQUINOX』 to ${n} player${n > 1 ? 's' : ''} who had 『EQUINOX』 and haven't played since.`, 'gold');
}
// Giving auras, like Sol's admins: any aura, any mutation, any amount. To yourself it goes straight in; to anyone else it
// waits in their gift inbox until their game takes it (right away if they are playing), so their own save never
// writes over it.
// The aura picker: the chosen aura in its own colours with its odds, mutation chips, an amount, and a list you can search
// and filter by tier (arrow keys and Enter work too).
function auraPicker(o = {}) {
  const cur = auraKey(o.key || 'common');
  return `<div class="oc-apick" data-aura="${cur.aura.id}" data-mut="${cur.mut ? cur.mut.id : ''}">
    <button type="button" class="oc-apick-sel" data-ap-open><span class="oc-apick-name"></span><span class="oc-apick-meta"></span><i class="oc-apick-caret"></i></button>
    <div class="oc-apick-muts"><button type="button" data-ap-mut="" class="${cur.mut ? '' : 'on'}">No mutation</button>${Object.values(MUTATIONS).map(m => `<button type="button" data-ap-mut="${m.id}" class="${cur.mut && cur.mut.id === m.id ? 'on' : ''}${m.rainbow ? ' rb' : ''}" style="--m:${m.color}">${m.name}<small>x${m.mult}</small></button>`).join('')}</div>
    ${o.amount === false ? '' : '<div class="oc-amt oc-apick-amt"><button type="button" data-amt="-1">-</button><input type="number" inputmode="numeric" data-gn min="1" max="1000000" value="1" title="How many"><button type="button" data-amt="1">+</button><button type="button" data-amt="10">+10</button><button type="button" data-amt="100">+100</button></div>'}
    <div class="oc-apick-pop hidden"><label class="oc-search">${IC.search}<input type="search" data-ap-q placeholder="Search ${AURAS.length} auras" spellcheck="false" autocomplete="off"></label><div class="oc-apick-tiers"></div><div class="oc-apick-list"></div></div>
  </div>`;
}
function wirePicker(el) {
  const pop = el.querySelector('.oc-apick-pop'), list = el.querySelector('.oc-apick-list'), q = el.querySelector('[data-ap-q]'), tiersEl = el.querySelector('.oc-apick-tiers');
  let tierF = 'all', hi = 0, rows = [], offOutside = null;
  const show = () => {
    const r = auraKey(el.dataset.aura + (el.dataset.mut ? ':' + el.dataset.mut : ''));
    paintName(el.querySelector('.oc-apick-name'), r.name, r, 'oc-apick-name');
    el.querySelector('.oc-apick-meta').innerHTML = tierLine(r.rarity);
  };
  tiersEl.innerHTML = [['all', 'All'], ['special', 'Special'], ...[...TIERS].reverse().map(t => [t.id, t.id === 'null' ? 'null' : t.label])]
    .map(([id, label]) => `<button type="button" data-ap-tier="${id}" class="${id === 'all' ? 'on' : ''}" style="--t:${(TIERS.find(t => t.id === id) || { color: '#ffffff' }).color}">${esc(label)}</button>`).join('');
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    rows = [...AURAS].filter(a => (tierF === 'all' || (tierF === 'special' ? isSpecial(a) : tierOf(a.rarity).id === tierF)) && (!s || a.name.toLowerCase().includes(s) || a.id.includes(s)))
      .sort((a, b) => b.rarity - a.rarity);
    hi = Math.max(0, Math.min(hi, rows.length - 1));
    list.innerHTML = rows.length ? rows.map((a, i) => `<button type="button" class="oc-apick-row${a.id === el.dataset.aura ? ' sel' : ''}${i === hi ? ' hi' : ''}" data-ap-id="${a.id}"><i style="background:${a.c}"></i><span class="nm"></span>${isSpecial(a) ? '<em>SPECIAL</em>' : ''}<span class="oc-tier t-${tierOf(a.rarity).id}">${tierOf(a.rarity).label}</span><small>1 in ${short(a.rarity)}</small></button>`).join('') : '<p class="oc-empty">No aura matches.</p>';
    list.querySelectorAll('.oc-apick-row').forEach((b, i) => paintName(b.querySelector('.nm'), rows[i].name, rows[i], 'nm'));
  };
  const open = on => {
    pop.classList.toggle('hidden', !on); el.classList.toggle('open', on);
    if (offOutside) { document.removeEventListener('pointerdown', offOutside, true); offOutside = null; }
    if (!on) return;
    q.value = ''; hi = 0; draw();
    hi = Math.max(0, rows.findIndex(a => a.id === el.dataset.aura)); draw();
    const sel = list.querySelector('.sel'); if (sel) sel.scrollIntoView({ block: 'center' });
    q.focus();
    offOutside = e => { if (!el.contains(e.target)) open(false); };
    document.addEventListener('pointerdown', offOutside, true);
  };
  const choose = id => { el.dataset.aura = id; show(); open(false); sound('tick', 700); };
  el.querySelector('[data-ap-open]').onclick = () => open(pop.classList.contains('hidden'));
  q.oninput = () => { hi = 0; draw(); };
  q.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, Math.min(rows.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1))); draw(); const h = list.querySelector('.hi'); if (h) h.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && rows[hi]) choose(rows[hi].id);
    else if (e.key === 'Escape') open(false);
  };
  tiersEl.onclick = e => { const b = e.target.closest('[data-ap-tier]'); if (!b) return; tierF = b.dataset.apTier; tiersEl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); hi = 0; draw(); q.focus(); };
  list.onclick = e => { const b = e.target.closest('[data-ap-id]'); if (b) choose(b.dataset.apId); };
  el.querySelector('.oc-apick-muts').onclick = e => { const b = e.target.closest('[data-ap-mut]'); if (!b) return; el.dataset.mut = b.dataset.apMut; el.querySelectorAll('[data-ap-mut]').forEach(x => x.classList.toggle('on', x === b)); show(); };
  const amt = el.querySelector('[data-gn]');
  if (amt) { amt.onkeydown = e => e.stopPropagation(); el.querySelectorAll('.oc-apick-amt [data-amt]').forEach(b => b.onclick = () => { amt.value = Math.max(1, Math.min(1000000, (Math.floor(+amt.value) || 1) + +b.dataset.amt)); }); }
  show();
}
function readPick(el) {
  const p = el.classList.contains('oc-apick') ? el : el.querySelector('.oc-apick'), amt = p.querySelector('[data-gn]');
  return { key: p.dataset.mut ? `${p.dataset.aura}:${p.dataset.mut}` : p.dataset.aura, n: amt ? Math.max(1, Math.min(1000000, Math.floor(+amt.value || 1))) : 1 };
}
async function giveAura(to, name, key, n) {
  const r = auraKey(key), what = `${n > 1 ? short(n) + 'x ' : ''}${r.name}`;
  if (to === G.me.uid) { applyGift(r.key, n, G.me.name, true); return; }
  try { await G.net.gift(to, { key: r.key, n, by: G.me.name }); toast(`Gave ${name} ${what}. ${G.net.roster[to] ? 'They have it now.' : 'They get it the next time they play.'}`, 'gold'); }
  catch (e) { toast('Could not send that.', 'warn'); }
}
function applyGift(key, n, by, self) {
  const s = G.save, r = auraKey(key), what = `${n > 1 ? short(n) + 'x ' : ''}${r.name}`;
  s.auras[r.key] = auraCount(r.key) + n; s.found[r.aura.id] = true;
  if (r.rarity > auraKey(s.best).rarity) s.best = r.key;
  s.bestTier = Math.max(s.bestTier || 0, tierIndex(r.rarity));
  if (self) toast(`Added ${what} to your Aura Storage.`, 'gold');
  else { toast(`${by} gave you ${what}!`, 'gold'); if (G.chat) G.chat.system(`[Admin]: ${by} gave you ${what}.`, '#ffd54f'); }
  sound('secret'); checkAchievements(); markDirty();
}
// a gift arrived: take it, save, then clear it from the inbox (a game that couldn't load its save leaves it for later)
function onGift(g, done, key) {
  if (!G || !G.save || G.loadFailed || G.wiped) return;
  const had = G.save.gotGifts || (G.save.gotGifts = []);
  if (key && had.includes(key)) { done(); return; }   // (saved before, but the inbox wasn't cleared)
  if (key) { had.push(key); if (had.length > 30) had.shift(); }
  if (Number.isFinite(g.rolls) && g.rolls >= 0) { Object.assign(G.save, { rolls: Math.floor(g.rolls), nums: null, late: 0 }); renderPlayers(); updateHud(); }
  const n = Math.floor(+g.n || 0), r = auraKey(g.key);
  if (g.key && n >= 1 && n <= 1000000 && r.key === String(g.key)) applyGift(r.key, n, String(g.by || 'The Owner').slice(0, 40));
  (G.giftsIn || (G.giftsIn = [])).push(done); saveNow();   // (cleared from the inbox once the save has it)
}
// A save by username, or by the name it was saved under.
async function findSave(q) {
  // yourself: always found (any capitalisation), straight from the game you have open
  if ([G.me.uid, G.me.name].some(x => String(x).toLowerCase() === q.toLowerCase())) return { id: G.me.uid, data: G.save };
  const col = API().db.collection('rngSaves');
  try {
    const d = await col.doc(q).get();
    if (d.exists) return { id: d.id, data: d.data() };
    const s = await col.where('name', '==', q).limit(1).get();
    if (!s.empty) return { id: s.docs[0].id, data: s.docs[0].data() };
  } catch (e) {}
  return null;
}
// Wipe: the save becomes empty, and a game they have open hears about it, stops saving and closes.
async function wipeSave(id, name) {
  try {
    await API().db.collection('rngSaves').doc(id).set({ name, wipedAt: srvNow(), wipedBy: G.me.name });
    if (G.net) G.net.wipe(id).catch(() => {});
    changeBoard({ who: id, what: 'wipe' });
    toast(`Wiped ${name}'s Overcontrol RNG data.`, 'gold');
    if (G.chat) G.chat.system(`[Admin]: ${name}'s data was wiped.`, '#ff8a80');
  } catch (e) { toast('Couldn\'t wipe that save.', 'warn'); }
}
function onWiped(at) {
  if (!G) return;
  if (G.wipeBase === undefined && !(at > G.loadedAt)) { G.wipeBase = at || 0; return; }   // the first value is from before you joined (unless it came after your save was read, on the title screen)
  if (!at || at === G.wipeBase) return;
  G.wiped = true;
  API().toast('The Owner wiped your Overcontrol RNG data.', 'warn');
  close();
}
// ---- Admin, Codes: a code gives any mix of money, potions, gear and auras (with mutations), as many as you like ----
// What can go in a code, by category, with how much one click adds.
function codeCatalog(cat) {
  if (cat === 'money') return [
    { kind: 'coins', id: 'coins', name: 'Coins', c: '#ffd54f', def: 1000, sub: 'For the shops' },
    { kind: 'f', id: 'f', name: 'F', c: '#4fc3f7', def: 100, sub: 'The blue coins' },
    { kind: 'void', id: 'void', name: 'Void Coins', c: '#b388ff', def: 1, sub: 'For the Void shop' }];
  if (cat === 'potions') return POTIONS.filter(p => !p.hidden).map(p => ({ kind: 'potion', id: p.id, name: p.name, c: p.color, def: 1, sub: p.desc }));
  if (cat === 'gear') return [...GEARS.map(g => ({ kind: 'gear', id: g.id, name: g.name, c: g.color, def: 1, sub: 'Gear. ' + g.desc })),
    ...ITEMS.map(i => ({ kind: 'item', id: i.id, name: i.name, c: i.color, def: 1, sub: 'Permanent item. ' + i.desc, once: true }))];
  return [];
}
const CODE_CAT_OF = { coins: 'money', f: 'money', void: 'money', potion: 'potions', gear: 'gear', item: 'gear' };
// a code's reward as a list of { kind, id, n }, and back
function fromReward(r) {
  const gears = {}; for (const id of r.gears || []) gears[id] = (gears[id] || 0) + 1;
  return [...['coins', 'f', 'void'].filter(k => r[k]).map(k => ({ kind: k, id: k, n: r[k] })),
    ...Object.entries(r.potions || {}).map(([id, n]) => ({ kind: 'potion', id, n })),
    ...Object.entries(gears).map(([id, n]) => ({ kind: 'gear', id, n })),
    ...(r.items || []).map(id => ({ kind: 'item', id, n: 1 })),
    ...Object.entries(r.auras || {}).map(([id, n]) => ({ kind: 'aura', id, n })),
    ...(r.title ? [{ kind: 'title', id: r.title, n: 1 }] : [])];
}
function toReward(list) {
  const r = {};
  for (const e of list) {
    if (CODE_CAT_OF[e.kind] === 'money') r[e.kind] = (r[e.kind] || 0) + e.n;
    else if (e.kind === 'potion') { r.potions = r.potions || {}; r.potions[e.id] = (r.potions[e.id] || 0) + e.n; }
    else if (e.kind === 'gear') { r.gears = r.gears || []; for (let i = 0; i < Math.min(100, e.n); i++) r.gears.push(e.id); }
    else if (e.kind === 'item') { r.items = r.items || []; if (!r.items.includes(e.id)) r.items.push(e.id); }
    else if (e.kind === 'aura') { r.auras = r.auras || {}; r.auras[e.id] = (r.auras[e.id] || 0) + e.n; }
    else if (e.kind === 'title') r.title = e.id;
  }
  return r;
}
function rewardInfo(e) {
  if (e.kind === 'aura') { const r = auraKey(e.id); return { name: r.name, c: r.mut ? r.mut.color : r.aura.c, aura: r }; }
  if (e.kind === 'title') return { name: 'the title ' + e.id, c: '#ffd54f', once: true };
  const it = codeCatalog(CODE_CAT_OF[e.kind]).find(x => x.kind === e.kind && x.id === e.id) || { name: e.id, c: '#ffffff' };
  return { name: it.name, c: it.c, once: it.once };
}
// One reward as a chip in its colour ("5,000 Coins", "____X____ Prismatic"). In the code maker (i given) it has an
// amount box and a remove button.
function rewardChip(e, i) {
  const info = rewardInfo(e), edit = i !== undefined, t = info.aura ? info.aura.aura.title || {} : {};
  const fx = t.bw ? ' bw' : t.rainbow ? ' rainbow' : t.gold ? ' gold' : t.violet ? ' violet' : '';
  const name = `<b class="nm${fx}"${info.aura && !fx ? ` style="color:${info.c}"` : ''}>${esc(info.name)}</b>`;
  if (edit) return `<span class="oc-rw" style="--c:${info.c}">${name}${info.once ? '' : `<input type="number" inputmode="numeric" min="1" max="1000000000" value="${e.n}" data-rw-n="${i}" title="How many">`}<button type="button" data-rw-x="${i}" title="Remove">${IC.close}</button></span>`;
  return `<span class="oc-rw" style="--c:${info.c}">${info.once || (e.n === 1 && !CODE_CAT_OF[e.kind]) ? '' : `<small>${fmt(e.n)}</small>`}${name}</span>`;
}
const codeState = c => (c.expires && c.expires < srvNow() ? 'expired' : c.maxUses && (c.uses || 0) >= c.maxUses ? 'used up' : 'live');
const CODE_RE = /^[A-Za-z0-9_-]{3,24}$/;
function codesHtml() {
  return `<h3>[ Make a Code ] <small>players redeem them in Settings, Miscellaneous</small></h3>
    <div class="oc-cb">
      <div class="oc-cb-editing hidden"></div>
      <div class="oc-cb-top">
        <label class="oc-cb-name"><small>Code</small><span><input type="text" data-c="code" maxlength="24" placeholder="SUMMER-2026" spellcheck="false" autocomplete="off"><button type="button" class="oc-adm-btn" data-c-rand>Random</button></span></label>
        <label><small>Max uses</small><input type="number" inputmode="numeric" data-c="uses" min="0" value="0"></label>
        <label><small>Lasts (hours)</small><input type="number" inputmode="numeric" data-c="hours" min="0" value="0"></label>
      </div>
      <div class="oc-cb-sec"><b>Rewards</b><small data-c-count></small></div>
      <div class="oc-cb-rewards"></div>
      <div class="oc-cb-sec"><b>Add a reward</b><small>click to add, click again for more</small></div>
      <div class="oc-cb-cats" data-c-cats>${[['money', 'Money'], ['potions', 'Potions'], ['gear', 'Gear and Items'], ['auras', 'Auras']].map(([id, l]) => `<button type="button" data-c-cat="${id}">${l}</button>`).join('')}</div>
      <label class="oc-search" data-c-search>${IC.search}<input type="search" data-c-q placeholder="Search" spellcheck="false" autocomplete="off"></label>
      <div class="oc-cb-grid"></div>
      <div class="oc-cb-aura hidden"><div class="oc-adm-give">${auraPicker({})}<button type="button" class="oc-adm-btn ok" data-c-addaura>Add aura</button></div></div>
      <div class="oc-cb-foot"><span>Max uses 0: no limit. Hours 0: it never ends.</span><button type="button" class="oc-adm-btn" data-c-clear>Clear</button><button type="button" class="oc-adm-btn ok" data-mk>Make code</button></div>
    </div>
    <h3>[ Codes ] <small data-codes-count></small></h3>
    <div class="oc-cl-bar"><label class="oc-search">${IC.search}<input type="search" data-codes-q placeholder="Search codes, rewards or who made them" spellcheck="false" autocomplete="off"></label><div class="oc-cb-cats" data-codes-f>${[['all', 'All'], ['live', 'Live'], ['ended', 'Ended']].map(([id, l]) => `<button type="button" data-f="${id}">${l}</button>`).join('')}</div></div>
    <div class="oc-list oc-codes"><p class="oc-empty">Loading codes...</p></div>`;
}
function wireCodes(body) {
  const F = G.codeForm = G.codeForm || { code: '', uses: 0, hours: 0, list: [], cat: 'money', q: '', edit: null, listQ: '', listF: 'all' };
  const $ = s => body.querySelector(s), inp = k => $(`[data-c="${k}"]`);
  const drawFoot = () => {
    const ed = F.edit, mk = $('[data-mk]'), same = !!(ed && ed.id === F.code);
    mk.textContent = same ? 'Save changes' : 'Make code';
    mk.disabled = !F.list.length || !CODE_RE.test(F.code);
    const bar = $('.oc-cb-editing'); bar.classList.toggle('hidden', !ed);
    if (ed) bar.innerHTML = same ? `Editing <b>${esc(ed.id)}</b>. Saving keeps its uses (${fmt(ed.uses || 0)}).` : `Editing <b>${esc(ed.id)}</b>, but the name changed: saving makes a new code.`;
  };
  const drawList = () => {
    const box = $('.oc-cb-rewards');
    box.innerHTML = F.list.length ? F.list.map((e, i) => rewardChip(e, i)).join('') : '<p class="oc-empty">No rewards yet. Add some below. A code can have any number of rewards.</p>';
    box.querySelectorAll('[data-rw-n]').forEach(x => x.oninput = () => { F.list[+x.dataset.rwN].n = Math.max(1, Math.min(1e9, Math.floor(+x.value || 1))); });
    box.querySelectorAll('[data-rw-x]').forEach(b => b.onclick = () => { F.list.splice(+b.dataset.rwX, 1); drawList(); });
    $('[data-c-count]').textContent = F.list.length ? `${F.list.length} reward${F.list.length > 1 ? 's' : ''}` : '';
    drawFoot();
  };
  const add = e => { const same = F.list.find(x => x.kind === e.kind && x.id === e.id); if (same) { if (!rewardInfo(e).once) same.n += e.n; } else F.list.push({ ...e }); sound('tick', 700); drawList(); };
  const drawGrid = () => {
    body.querySelectorAll('[data-c-cat]').forEach(b => b.classList.toggle('on', b.dataset.cCat === F.cat));
    const aura = F.cat === 'auras';
    $('.oc-cb-aura').classList.toggle('hidden', !aura); $('[data-c-search]').classList.toggle('hidden', aura); $('.oc-cb-grid').classList.toggle('hidden', aura);
    if (aura) return;
    const q = F.q.toLowerCase(), items = codeCatalog(F.cat).filter(it => !q || it.name.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q));
    $('.oc-cb-grid').innerHTML = items.length ? items.map(it => `<button type="button" class="oc-cb-item" data-add="${it.kind}:${it.id}" style="--c:${it.c}"><b>${esc(it.name)}</b><span>${it.once ? 'Add' : '+' + fmt(it.def)}</span><small>${esc(it.sub)}</small></button>`).join('') : '<p class="oc-empty">Nothing matches.</p>';
  };
  inp('code').value = F.code; inp('uses').value = F.uses; inp('hours').value = F.hours;
  inp('code').oninput = () => { F.code = inp('code').value.trim(); drawFoot(); };
  ['uses', 'hours'].forEach(k => { inp(k).oninput = () => { F[k] = Math.max(0, Math.floor(+inp(k).value || 0)); }; });
  $('[data-c-rand]').onclick = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; F.code = Array.from({ length: 8 }, () => A[Math.floor(Math.random() * A.length)]).join(''); inp('code').value = F.code; drawFoot(); };
  body.querySelectorAll('[data-c-cat]').forEach(b => b.onclick = () => { F.cat = b.dataset.cCat; F.q = ''; $('[data-c-q]').value = ''; drawGrid(); });
  $('[data-c-q]').oninput = e => { F.q = e.target.value.trim(); drawGrid(); };
  $('.oc-cb-grid').onclick = e => { const b = e.target.closest('[data-add]'); if (!b) return; const [kind, id] = b.dataset.add.split(':'), it = codeCatalog(F.cat).find(x => x.kind === kind && x.id === id); if (it) add({ kind, id, n: it.def }); };
  wirePicker($('.oc-cb-aura .oc-apick'));
  $('[data-c-addaura]').onclick = () => { const g = readPick($('.oc-cb-aura')); add({ kind: 'aura', id: g.key, n: g.n }); };
  $('[data-c-clear]').onclick = () => { Object.assign(F, { code: '', uses: 0, hours: 0, list: [], edit: null }); inp('code').value = ''; inp('uses').value = 0; inp('hours').value = 0; drawList(); };
  $('[data-mk]').onclick = () => saveCode(body);
  drawList(); drawGrid();
  // the list: search it, and show the live ones or the ended ones
  const lq = $('[data-codes-q]'); lq.value = F.listQ; lq.oninput = () => { F.listQ = lq.value.trim(); drawCodes(body); };
  body.querySelectorAll('[data-codes-f] [data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === F.listF); b.onclick = () => { F.listF = b.dataset.f; body.querySelectorAll('[data-codes-f] [data-f]').forEach(x => x.classList.toggle('on', x === b)); drawCodes(body); }; });
  loadCodes(body);
}
async function saveCode(body) {
  const F = G.codeForm, code = F.code, editing = !!(F.edit && F.edit.id === code);
  if (!CODE_RE.test(code)) { toast('Codes are 3 to 24 letters, numbers, - or _.', 'warn'); return; }
  if (!F.list.length) { toast('Add at least one reward.', 'warn'); return; }
  const ref = API().db.collection('rngCodes').doc(code);
  try {
    if (!editing && (await ref.get()).exists) { toast(`${code} already exists. Press Edit on it in the list to change it.`, 'warn'); return; }
    const d = { reward: toReward(F.list), maxUses: F.uses, expires: F.hours ? srvNow() + F.hours * 3600000 : 0 };
    if (editing) await ref.update({ ...d, edited: srvNow() });   // (how often it was used isn't touched: people may be using it right now)
    else await ref.set({ ...d, uses: 0, by: G.me.name, made: srvNow() });
    toast(editing ? `Saved ${code}.` : `Code ${code} is live.`, 'gold'); sound('secret');
    Object.assign(F, { code: '', uses: 0, hours: 0, list: [], edit: null });
    renderAdmin(body, 'codes');
  } catch (e) { toast('Couldn\'t save that code.', 'warn'); }
}
async function loadCodes(body) {
  const box = body.querySelector('.oc-codes'); if (!box) return;
  try {
    const snap = await API().db.collection('rngCodes').orderBy('made', 'desc').limit(200).get();
    if (!G || G.panel !== 'admin' || !box.isConnected) return;
    G.codesList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    drawCodes(body);
  } catch (e) { box.innerHTML = '<p class="oc-empty">Couldn\'t load codes.</p>'; }
}
function drawCodes(body) {
  const box = body.querySelector('.oc-codes'), F = G.codeForm, list = G.codesList || [];
  if (!box) return;
  const q = F.listQ.toLowerCase();
  const rows = list.filter(c => {
    const st = codeState(c);
    if ((F.listF === 'live' && st !== 'live') || (F.listF === 'ended' && st === 'live')) return false;
    return !q || [c.id, c.by || '', ...fromReward(c.reward || {}).map(e => rewardInfo(e).name)].join(' ').toLowerCase().includes(q);
  });
  body.querySelector('[data-codes-count]').textContent = `${list.length} code${list.length === 1 ? '' : 's'}, ${list.filter(c => codeState(c) === 'live').length} live`;
  box.innerHTML = rows.length ? rows.map(c => {
    const st = codeState(c);
    return `<div class="oc-coderow${st === 'live' ? '' : ' ended'}">
      <div class="oc-coderow-top"><b class="oc-codename">${esc(c.id)}</b><em class="st-${st === 'live' ? 'live' : 'ended'}">${st.toUpperCase()}</em><span class="grow"></span><button type="button" class="oc-adm-btn sm" data-copy="${esc(c.id)}">Copy</button><button type="button" class="oc-adm-btn sm" data-edit="${esc(c.id)}">Edit</button><button type="button" class="oc-adm-btn sm bad" data-del="${esc(c.id)}">Delete</button></div>
      <div class="oc-rws">${fromReward(c.reward || {}).map(e => rewardChip(e)).join('') || '<small>No rewards</small>'}</div>
      <small class="oc-coderow-info">Used ${fmt(c.uses || 0)}${c.maxUses ? ' of ' + fmt(c.maxUses) : ', no limit'} · ${c.expires ? (c.expires < srvNow() ? 'ended ' + fmtTime(srvNow() - c.expires) + ' ago' : 'ends in ' + fmtTime(c.expires - srvNow())) : 'never ends'} · by ${esc(c.by || '?')}</small>
    </div>`;
  }).join('') : `<p class="oc-empty">${list.length ? 'No code matches.' : 'No codes yet.'}</p>`;
  box.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { const code = b.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast(`Copied ${code}.`)).catch(() => toast(`The code is ${code}.`)); });
  box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const c = list.find(x => x.id === b.dataset.edit); if (!c) return;
    Object.assign(F, { code: c.id, uses: c.maxUses || 0, hours: c.expires && c.expires > srvNow() ? Math.ceil((c.expires - srvNow()) / 3600000) : 0, list: fromReward(c.reward || {}),
      edit: { id: c.id, uses: c.uses || 0, made: c.made, by: c.by } });
    renderAdmin(body, 'codes'); body.scrollTop = 0;
  });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {   // twice to be sure
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = 'Delete'; } }, 3000); return; }
    API().db.collection('rngCodes').doc(b.dataset.del).delete().then(() => { toast(`Deleted ${b.dataset.del}.`); loadCodes(body); }).catch(() => toast('Couldn\'t delete that code.', 'warn'));
  });
}
function adminAction(a) {
  const [k, v] = a.split(':'), n = srvNow(), net = G.net;
  if (!G.me.owner) return;
  if (k === 'm') {
    if (v === 'fly') { G.player.fly = !G.player.fly; G.player.vel.y = 0; if (G.player.fly && G.shiftLock) setShiftLock(false); toast(G.player.fly ? 'Fly on.' : 'Fly off.'); }
    if (v === 'noclip') { G.player.noclip = !G.player.noclip; toast(G.player.noclip ? 'Noclip on.' : 'Noclip off.'); }
    if (v === 'spawn') { G.player.pos.copy(G.world.spawn); G.player.vel.set(0, 0, 0); }
    if (v === 'summit') { const b = G.world.places.bell.pos; G.player.pos.set(b.x, b.y + 0.5, b.z + 2); G.player.vel.set(0, 0, 0); }
    if (v === 'stella') { G.player.pos.copy(G.world.stellaCamp); G.player.vel.set(0, 0, 0); }
    if (v === 'opfun') { const st = G.save.settings; st.opfun = !st.opfun; if (st.opfun) G.moveCd = {}; toast(st.opfun ? 'OpFun on: no cooldowns on anything.' : 'OpFun off.', st.opfun ? 'gold' : undefined); markDirty(); renderAbilities(); updateHud(); }
    if (v === 'pit') { const a = G.world.arena; G.player.pos.set(a.x - 24, 0.5, a.z); G.player.vel.set(0, 0, 0); }
    if (v === 'cmdgate') { const g = G.world.places.cmdgate.pos; G.player.pos.set(g.x - 8, 0.2, g.z); G.player.vel.set(0, 0, 0); }
    return;
  }
  if (!net) return;
  if (k === 'cj') { joinCmd(v); return; }
  if (k === 'w') { net.setWorld({ weather: v === 'stop' ? null : { type: v, until: n + 5 * 60000, by: G.me.name } }); toast(v === 'stop' ? 'Biome stopped.' : `${WEATHERS[v].name} started for everyone.`); }
  if (k === 't') { net.setWorld({ time: v === 'stop' ? null : { mode: v, until: n + 10 * 60000, by: G.me.name } }); toast(v === 'stop' ? 'Time is back to normal.' : `It is ${v} for everyone now.`); }
  if (k === 'j') { net.setWorld({ jesterUntil: v === 'on' ? n + 15 * 60000 : 0 }); toast(v === 'on' ? 'The Jester has been summoned.' : 'The Jester has gone.'); }
  if (k === 'x' && v === 'clear') { net.clearWorld(); toast('Every event ended.'); }
  if (k === 'x' && v === 'boss' && G.xfight) { if (G.xfight.live()) toast('____X____ is already here.', 'warn'); else G.xfight.start(G.me.name).then(r => toast(r && r.committed ? '____X____ is coming to the Pit.' : 'Could not summon him right now.', r && r.committed ? 'gold' : 'warn')); }
  if (k === 'x' && v === 'bossoff' && G.xfight) { G.xfight.stop(); toast('____X____ was sent away.'); }
  if (k === 'r') { if (v === 'start') { startRaid(-1, G.me.name); toast('The Crawler is coming up in the Pit.'); } else { net.raidUpdate({ gone: true }); toast('The Crawler was sent away.'); } }
  if (k === 'l') { net.setWorld({ luck: v === 'stop' ? null : { mult: +v, until: n + 10 * 60000, by: G.me.name } }); toast(v === 'stop' ? 'Server luck is back to normal.' : `Server luck x${v} for 10 minutes, for everyone.`); if (G.chat && v !== 'stop') G.chat.system(`[Server]: SERVER LUCK x${v} for 10 minutes!`, '#ffd54f'); }
}

// ---------------- fishing: cast, wait for a bite, then reel ----------------
// The reel: a marker slides along a bar; press Reel (or E) while it is inside the green zone. Three hits land the fish,
// two misses and it gets away. Better rods widen the zone; rarer fish move the marker faster.
function startFishing(spot) {
  const b = buffs();
  G.fishing = { spot, state: 'wait', t: 0, wait: (2.2 + Math.random() * 4) / b.fish, hits: 0, misses: 0, pos: 0, dir: 1 };
  G.player.vel.set(0, G.player.vel.y, 0);
  renderFishBar();
  sound('cast');
}
function stopFishing() { G.fishing = null; $q('.oc-fishbar').classList.add('hidden'); }
function fishingTick(dt) {
  const f = G.fishing; f.t += dt;
  if (f.state === 'wait' && f.t > f.wait) {
    const b = buffs(), ghost = G.save.quests.side.ghost;
    const voidChance = (f.spot === 'void' ? 1 / 6 : 1 / 40) * b.voidLuck;
    if (ghost && ghost.state === 'active' && !ghost.locket && f.spot === 'creek' && G.env.time === 'night' && Math.random() < 0.3) f.catch = { locket: true, name: 'Old Locket', value: 300, color: '#cfd8dc' };
    else if (f.spot === 'void' && !G.save.keys.void && Math.random() < 0.12) f.catch = { key: true, name: 'Void Key', value: 999, color: '#7c4dff' };
    else f.catch = Math.random() < voidChance ? { void: true, name: 'Void Coin', speed: 1.6 } : catchFish(f.spot, G.env.time, G.env.weather, b.fishLuck);
    const val = f.catch.void ? 200 : f.catch.value;
    f.speed = 0.8 + Math.min(1.6, Math.log10(1 + val) * 0.55);
    f.zone = Math.min(0.42, 0.16 + (b.rod - 1) * 0.08);
    f.zoneAt = 0.15 + Math.random() * (0.85 - f.zone - 0.15);
    f.state = 'reel'; f.t = 0;
    sound('bite');
    renderFishBar();
  } else if (f.state === 'reel') {
    f.pos += f.dir * f.speed * dt;
    if (f.pos > 1) { f.pos = 1; f.dir = -1; } if (f.pos < 0) { f.pos = 0; f.dir = 1; }
    const m = $q('.oc-fb-marker'); if (m) m.style.left = (f.pos * 100) + '%';
    if (f.t > 9) { toast('It got away.'); renderFishResult(null); }
  }
}
function reelPress() {
  const f = G.fishing;
  if (!f) return;
  if (f.state === 'done') { startFishing(f.spot); return; }
  if (f.state !== 'reel') return;
  const inZone = f.pos >= f.zoneAt && f.pos <= f.zoneAt + f.zone;
  if (inZone) { f.hits++; sound('tick', 700 + f.hits * 120); f.zoneAt = 0.1 + Math.random() * (0.9 - f.zone - 0.1); }
  else { f.misses++; sound('hurt'); }
  if (f.hits >= 3) {
    const c = f.catch;
    if (c.void) G.save.void++;
    else if (c.locket) { G.save.quests.side.ghost.locket = true; toast('The ghost\'s locket! Bring it to the graveyard at night.', 'gold'); }
    else if (c.key) { G.save.keys.void = true; toast('A Void Key! It must open something dark.', 'gold'); }
    else {
      G.save.fish[c.id] = (G.save.fish[c.id] || 0) + 1; G.save.caught[c.id] = true;
      if (c.id === 'boot') { G.save.flags.boots = (G.save.flags.boots || 0) + 1; if (G.save.flags.boots >= 10) findEgg('boots'); }
    }
    G.save.stats.fish++; progress('fish'); addXp(10);
    markDirty(); updateHud();
    renderFishResult(c);
    sound(c.void || c.locket || c.value >= 50 ? 'secret' : 'coin');
  } else if (f.misses >= 2) { renderFishResult(null); }
  else renderFishBar();
}
function renderFishBar() {
  const f = G.fishing, el = $q('.oc-fishbar');
  el.classList.remove('hidden');
  const spot = FISHING_SPOTS[f.spot].name;
  if (f.state === 'wait') {
    el.innerHTML = `<div class="oc-fb-title">${IC.fish}<span>${esc(spot)}</span></div><div class="oc-fb-msg">Waiting for a bite<span class="dots"></span></div><div class="oc-fb-row"><button type="button" class="oc-btn sm" data-stop>Stop</button></div>`;
  } else if (f.state === 'reel') {
    el.innerHTML = `<div class="oc-fb-title">${IC.fish}<span>Reel it in</span></div>
      <div class="oc-fb-bar"><span class="oc-fb-zone" style="left:${f.zoneAt * 100}%;width:${f.zone * 100}%"></span><span class="oc-fb-marker" style="left:${f.pos * 100}%"></span></div>
      <div class="oc-fb-pips">${[0, 1, 2].map(i => `<i class="${i < f.hits ? 'on' : ''}"></i>`).join('')}<span class="miss">${f.misses ? 'Missed ' + f.misses + '/2' : ''}</span></div>
      <div class="oc-fb-row"><button type="button" class="oc-btn primary" data-reel>Reel</button></div>`;
  }
  const r = el.querySelector('[data-reel]'); if (r) r.onclick = reelPress;
  const s = el.querySelector('[data-stop]'); if (s) s.onclick = stopFishing;
}
function renderFishResult(c) {
  const f = G.fishing, el = $q('.oc-fishbar');
  if (!f) return;
  f.state = 'done';
  el.innerHTML = c
    ? `<div class="oc-fb-title">${c.void ? coinArt('void') : fishArt(c.color)}<span>${c.void ? 'A Void Coin' : esc(c.name)}</span></div><div class="oc-fb-msg">${c.void ? 'Rare catch. Trade 5 with the Jester.' : c.key ? 'Cold and heavy. Somewhere there is a black door.' : c.locket ? 'It glows faintly. Someone is missing this.' : c.junk ? 'Worth nothing. Still counts.' : `Marlin pays ${c.value} F for it.`}</div>`
    : `<div class="oc-fb-title">${IC.fish}<span>It got away</span></div><div class="oc-fb-msg">Try again.</div>`;
  el.innerHTML += `<div class="oc-fb-row"><button type="button" class="oc-btn primary" data-again>Cast again</button><button type="button" class="oc-btn sm" data-stop>Done</button></div>`;
  el.querySelector('[data-again]').onclick = () => startFishing(f.spot);
  el.querySelector('[data-stop]').onclick = stopFishing;
}

// ---------------- sound: little synth blips, no files to download ----------------
function audio() {
  if (G.audio) return G.audio;
  try { G.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { G.audio = null; }
  return G.audio;
}
function sound(kind, n = 0) {
  if (!G || !G.save) return;
  const ctx = G.audio, v0 = vol('sfx'); if (!ctx || v0 <= 0) return;
  const noise = (d, v, delay = 0, f = 1200) => {
    const len = Math.max(1, Math.floor(ctx.sampleRate * d)), buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + delay;
    src.buffer = buf; flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = 0.8; g.gain.value = v * v0 * 1.6;
    src.connect(flt); flt.connect(g); g.connect(ctx.destination); src.start(t0);
  };
  const tone = (f, d, type = 'sine', v = 0.08, delay = 0, slide) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(v * v0 * 1.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
  };
  const chord = (base, notes, d, type, v) => notes.forEach((s, i) => tone(base * Math.pow(2, s / 12), d, type, v, i * 0.06));
  switch (kind) {
    case 'tick': tone(n || 400, 0.05, 'square', 0.03); break;
    case 'land': chord(330 + n * 40, n >= 3 ? [0, 4, 7, 12] : [0, 7], 0.5, 'triangle', 0.07); break;
    case 'cut': chord(110, [0, 7, 12, 19, 24], 2.5, 'sawtooth', 0.04); chord(220 + n * 20, [0, 4, 7, 11, 14], 3, 'sine', 0.05); break;
    case 'coin': tone(988, 0.08, 'square', 0.04); tone(1319, 0.2, 'square', 0.04, 0.08); break;
    case 'potion': tone(300, 0.3, 'sine', 0.06, 0, 900); break;
    case 'quack': tone(500, 0.12, 'sawtooth', 0.06, 0, 300); tone(520, 0.12, 'sawtooth', 0.06, 0.16, 310); break;
    case 'secret': chord(523, [0, 4, 7, 12, 16], 0.6, 'triangle', 0.06); break;
    case 'teleport': tone(300, 0.35, 'sine', 0.05, 0, 1400); tone(1800, 0.3, 'triangle', 0.03, 0.12, 500); break;
    case 'glitch': for (let i = 0; i < 6; i++) tone(100 + Math.random() * 900, 0.05, 'square', 0.05, i * 0.04); break;
    case 'jump': tone(400, 0.12, 'sine', 0.03, 0, 650); break;
    case 'cast': tone(800, 0.25, 'sine', 0.04, 0, 200); break;
    // 『EQUINOX』
    case 'eqcharge': tone(150 + n * 60, 0.48, 'sine', 0.05, 0, 210 + n * 80); tone(75 + n * 30, 0.48, 'triangle', 0.03); break;
    case 'eqfire': noise(0.24, 0.06, 0, 1100); tone(95, 0.22, 'sawtooth', 0.03); break;
    case 'eqboom': noise(1.3, 0.3, 0, 260); tone(48, 1.3, 'sawtooth', 0.16, 0, 22); chord(523, [0, 7, 12, 19], 1.6, 'triangle', 0.05); break;
    case 'eqfizzle': tone(700, 0.35, 'sine', 0.05, 0, 140); noise(0.2, 0.05, 0, 2400); break;
    case 'eqspin': tone(260, 0.9, 'sine', 0.05, 0, 1500); tone(130, 0.9, 'triangle', 0.03, 0, 760); break;
    case 'eqclash': noise(0.9, 0.26, 0, 480); tone(70, 0.7, 'square', 0.1, 0, 36); tone(1760, 0.6, 'triangle', 0.04, 0.04, 440); break;
    case 'eqsummon': chord(392, [0, 7, 12, 19], 0.9, 'triangle', 0.06); tone(220, 0.7, 'sine', 0.05, 0, 880); break;
    case 'eqbolt': tone(900, 0.15, 'sine', 0.03, 0, 300); break;
    case 'bite': tone(660, 0.1, 'square', 0.06); tone(660, 0.1, 'square', 0.06, 0.15); break;
    case 'attack': tone(160 + n * 30, 0.35, 'sawtooth', 0.07, 0, 60); tone(900 + n * 60, 0.15, 'triangle', 0.04, 0, 400); break;
    case 'hurt': tone(220, 0.2, 'square', 0.06, 0, 110); break;
    case 'jester': chord(392, [0, 3, 7, 10], 0.5, 'square', 0.04); break;
    case 'weather': chord(262, [0, 5, 9], 0.8, 'sine', 0.05); break;
    case 'announce': chord(196, [0, 7, 12, 16, 19], 1.6, 'triangle', 0.05); break;
    case 'join': chord(392, [0, 4, 7, 12], 0.4, 'triangle', 0.05); break;
    case 'bell': chord(880, [0, 12, 19, 24], 2.6, 'sine', 0.07); chord(440, [0, 7], 2.2, 'triangle', 0.05); break;
    case 'splash': for (let i = 0; i < 5; i++) tone(300 + Math.random() * 500, 0.18, 'sine', 0.04, i * 0.03, 120); break;
    case 'slam': tone(70, 0.5, 'sawtooth', 0.12, 0, 35); tone(140, 0.3, 'square', 0.05); break;
    // The Crawler: under the ground, breaking out of it, and its roar (n = 1: its last cry)
    case 'rumble': noise(1.5, 0.2, 0, 90); tone(36, 1.5, 'sawtooth', 0.09, 0, 50); tone(58, 1.1, 'sine', 0.08, 0.15, 40); break;
    case 'sandburst': noise(1, 0.26, 0, 480); noise(1.7, 0.09, 0.12, 2600); tone(56, 0.9, 'sawtooth', 0.14, 0, 24); break;
    case 'wormroar': tone(62, 0.3, 'sawtooth', 0.08, 0, 112); [[112, 0.11], [118, 0.1], [170, 0.05], [71, 0.11]].forEach(([f, v]) => tone(f * (n ? 1.3 : 1), n ? 2.6 : 1.9, 'sawtooth', v, 0.22, f * (n ? 0.25 : 0.5))); noise(1.8, 0.2, 0.1, 620); noise(1.2, 0.08, 0.25, 2000); break;
    // ____X____ and team null
    case 'sword': noise(0.12, 0.09, 0, 2600); tone(520, 0.08, 'triangle', 0.03, 0, 300); break;
    case 'axe': noise(0.18, 0.12, 0, 900); tone(160, 0.2, 'square', 0.05, 0, 70); break;
    case 'lunge': noise(0.25, 0.07, 0, 3800); tone(300, 0.2, 'sawtooth', 0.025, 0, 900); break;
    case 'smash': noise(0.7, 0.22, 0, 420); tone(60, 0.7, 'sawtooth', 0.14, 0, 28); tone(120, 0.4, 'square', 0.06, 0.02, 50); break;
    case 'gust': noise(0.5, 0.12, 0, 1600); tone(220, 0.45, 'sine', 0.05, 0, 900); break;
    case 'windthrow': noise(0.2, 0.05, 0, 2400); break;
    case 'throw': tone(700, 0.15, 'sine', 0.03, 0, 300); break;
    case 'pearl': tone(1400, 0.3, 'sine', 0.05, 0, 300); tone(300, 0.35, 'triangle', 0.04, 0.05, 1200); noise(0.25, 0.04, 0, 5000); break;
    case 'totem': for (let i = 0; i < 6; i++) tone(500 + i * 160, 0.5, 'sine', 0.05, i * 0.06); noise(0.8, 0.06, 0, 6000); break;
    case 'eat': noise(0.07, 0.06, 0, 1200 + Math.random() * 800); break;
    case 'burp': tone(140, 0.35, 'sawtooth', 0.06, 0, 90); tone(180, 0.3, 'square', 0.03, 0.03, 120); break;
    case 'block': tone(240, 0.12, 'square', 0.06, 0, 180); noise(0.1, 0.07, 0, 700); break;
    case 'bosshurt': tone(170, 0.18, 'sawtooth', 0.05, 0, 120); noise(0.12, 0.06, 0, 1100); break;
    case 'mobhurt': tone(260, 0.15, 'sawtooth', 0.04, 0, 180); break;
    case 'bossdie': tone(200, 1.2, 'sawtooth', 0.08, 0, 50); tone(400, 0.9, 'square', 0.04, 0.1, 80); break;
    case 'portal': tone(110, 1.4, 'sine', 0.05, 0, 160); tone(220, 1.2, 'triangle', 0.025, 0.2, 260); break;
    case 'glass': for (let i = 0; i < 5; i++) noise(0.15, 0.08, i * 0.05, 3000 + i * 600); break;
    case 'xspawn': tone(55, 2, 'sawtooth', 0.08, 0, 45); tone(82, 1.8, 'square', 0.04, 0.2, 70); noise(1.2, 0.05, 0, 600); break;
    case 'shieldup': tone(330, 0.12, 'triangle', 0.04, 0, 260); noise(0.08, 0.05, 0, 900); break;
    case 'shieldbreak': noise(0.35, 0.14, 0, 700); tone(180, 0.4, 'sawtooth', 0.06, 0, 70); break;
    case 'anvil': tone(1600, 0.25, 'triangle', 0.06); tone(2400, 0.4, 'sine', 0.04, 0.05); tone(1600, 0.25, 'triangle', 0.05, 0.3); break;
  }
}
