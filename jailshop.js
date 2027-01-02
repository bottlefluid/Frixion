// ============================================================
// FRIXION JAIL /shop: THE COMMISSARY (#128)
// window.FxJail = { open(), close(), power(), handlePointerDown(ev, windowEl, sendClicks), isWindowOpen(),
//   onSummary(summary) }, plus isOverdrive(), isOpen() and refresh().
// script.js opens it when a jailed player sends exactly /shop from a message box. It's a movable, corner-resizable
// window like the secret Black Market's: the 11 jail items with prices, Buy (the Black Market's payment picker: the
// Orbs balance or one of your cards), Equip / Unequip (one tool at a time), Use (Strength Shot, C4) and your clean
// Orbs. The server decides everything (the hack route's jailshop_status / jailshop_buy / jailshop_equip /
// jailshop_use); this file only shows it and asks.
// It also runs the Laser Cutter on the barred window. hacker.js owns that window and sends the clicks
// (jail_window_click { delta, od }): while the window is held this hands it 10 hits a second, and 5 s of holding
// turns on Overdrive (x5 click power for 5 s, then 5 s before it can start again).
// State comes from the hack summary: hacker.js calls FxJail.onSummary() and sends the 'fx-hack-summary' event.
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const fmtExact = n => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US');
const fmtBal = n => (Number(n) === Infinity ? '∞' : typeof fmtOrbs === 'function' ? fmtOrbs(Number(n) || 0) : fmtExact(n));
const fmtMult = x => String(Math.round((Number(x) || 0) * 10) / 10);
function fmtSecs(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function say(msg, type) { if (typeof toast === 'function') toast(msg, type || ''); }

// The Laser Cutter's numbers. summary.jailShop.rules (frixion-jail.js) has the server's copy, which wins when it's there.
const SEND_MS = 250;         // hits are handed to hacker.js about every 0.25 s
const DEF = {
  laserHitsPerSec: 10,       // a hit every 0.1 s while the window is held
  odHoldMs: 5000,            // 5 s of holding starts Overdrive...
  odOnMs: 5000,              // ...which lasts 5 s...
  odCooldownMs: 5000,        // ...and then needs 5 s before it can start again
  odMult: 5,
};
const SHOT_MAX = 7.5;        // Strength Shots stack 1.5, 3, 4.5 ... up to x7.5
function rule(k, lo, hi) {
  const r = S.js && S.js.rules;
  const n = r && r[k] != null ? Number(r[k]) : NaN;
  return Number.isFinite(n) && n >= lo && n <= hi ? n : DEF[k];
}
const HIT_MS = () => 1000 / rule('laserHitsPerSec', 1, 30);
const OD_CHARGE_MS = () => rule('odHoldMs', 500, 60000);
const OD_MS = () => rule('odOnMs', 500, 60000);
const OD_COOL_MS = () => rule('odCooldownMs', 0, 60000);
const OD_MULT = () => rule('odMult', 1, 20);

// The 11 items (ids as in functions/_lib/frixion-jail.js JAIL_ITEMS). Prices here are only a fallback: the server's
// jailShop.items win. kind: equip (one at a time) | use (max 1 held) | passive | pass.
const ITEMS = [
  { id: 'spoon', group: 'tools', kind: 'equip', name: 'Metal Spoon', cost: 10000, power: 1, tag: '+1 POWER',
    specs: ['+1 click power on the window'] },
  { id: 'crowbar', group: 'tools', kind: 'equip', name: 'Crowbar', cost: 125000, power: 3, tag: '+3 POWER',
    specs: ['+3 click power on the window'] },
  { id: 'laser', group: 'tools', kind: 'equip', name: 'Laser Cutter', cost: 300000, power: 0, tag: 'HOLD',
    specs: ['Hold the window instead of clicking: 10 hits a second', 'Hold 5s straight for Overdrive: x5 power for 5s', 'Then 5s before Overdrive can start again'] },
  { id: 'shot', group: 'use', kind: 'use', name: 'Strength Shot', cost: 50000, max: 1, tag: 'x1.5 BOOST',
    specs: ['x1.5 click power for 30s', 'Use more to stack it: x3, x4.5, up to x7.5', 'Time left is kept if you get out and come back'] },
  { id: 'c4', group: 'use', kind: 'use', name: 'C4', cost: 625000, max: 1, tag: 'BREAKOUT',
    specs: ['Blows the window open so you can escape', 'Breaking out still makes you Wanted'] },
  { id: 'bailTicket', group: 'passive', kind: 'passive', name: 'Bail Ticket', cost: 1000000, tag: 'AUTO BAIL',
    specs: ['Pays your bail automatically when your sentence has bail', "Does nothing when it doesn't"] },
  { id: 'cleanTicket', group: 'passive', kind: 'passive', name: 'Clean Ticket', cost: 25000000, max: 1, tag: 'ANY SENTENCE',
    specs: ['A free bail for any sentence, even no-bail ones', "10% chance to break each time it's used", 'Your Bail Ticket is used first when there is bail'] },
  { id: 'smooth', group: 'passive', kind: 'passive', name: 'Smooth Criminal', cost: 10000000, tag: 'OPEN WINDOW',
    specs: ["The window's always open", "One click to escape", 'Breaking out still makes you Wanted'] },
  { id: 'shopPass', group: 'pass', kind: 'pass', name: 'Shop and Codes Access', cost: 5000000, tag: 'SHOP + CODES',
    specs: ['The Shop, music, and decorating your avatar and profile', 'Take off the white theme', 'Codes and the Seasonal Pass'] },
  { id: 'gamesPass', group: 'pass', kind: 'pass', name: 'Games and Friends Access', cost: 5000000, tag: 'GAMES + FRIENDS',
    specs: ["Play games again (they don't pay Orbs in here)", 'The Friends tab'] },
  { id: 'chatPass', group: 'pass', kind: 'pass', name: 'Chatterbox Pass Unlimited', cost: 7500000, tag: 'UNLIMITED TEXTS',
    specs: ['No text limit', 'Chat in servers again'] },
];
const CAT = Object.fromEntries(ITEMS.map(it => [it.id, it]));
const GROUPS = [
  { id: 'tools', name: 'Tools', sub: 'Permanent. One equipped at a time.' },
  { id: 'use', name: 'One use', sub: 'Hold one of each. Gone once you use it.' },
  { id: 'passive', name: 'Passive', sub: 'They work automatically.' },
  { id: 'pass', name: 'Access', sub: 'Permanent. Restores what jail takes away.' },
];
// (summary.jailShop's own flags, used when its items list doesn't say)
const FLAG_OF = { bailTicket: js => js.bailTicket, cleanTicket: js => js.cleanTicket, smooth: js => js.smooth,
  shopPass: js => js.passes && js.passes.shop, gamesPass: js => js.passes && js.passes.games, chatPass: js => js.passes && js.passes.chat };

const ICON_SVG = `<svg class="fxj-icon" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
  <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="#f59e0b" stroke-width="2"/>
  <path d="M8.5 4.5v15M12 4.5v15M15.5 4.5v15" stroke="#fbbf24" stroke-width="1.7"/>
</svg>`;

const S = {
  uid: null,
  js: null,          // the last summary.jailShop
  jsObj: null,       // (that same object, to tell a new one from one handed over again)
  jail: null,        // the last summary.jail
  shotLeft: 0,       // Strength Shot ms left when the jailShop block came in...
  shotAt: 0,         // ...and when that was (it only runs down while jailed)
  shotPaused: false,
  cleanOrbs: null,   // the server's count (the Orbs balance) from the last answer that had one...
  cleanOrbsAt: 0,    // ...and when (for a few seconds it's fresher than the profile; then the live profile wins)
  open: false,
  loading: false,
  err: '',
  busy: '',          // 'buy:spoon' etc. while a call is out (one at a time)
  c4Arm: 0,          // C4's "Sure?" lasts until this time
  boostOn: false,
  ticker: 0,
  lastHtml: '',
  renderQueued: false,
};
// Laser Cutter: Overdrive's timeline and the hold going on now
const L = { odStart: 0, odUntil: 0, odCoolUntil: 0, lastHitAt: -Infinity };
let hold = null;     // { el, pid, send, start, nextHitAt, runN, runOd, lastSendAt, timer, offs }
let hudTimer = 0;
let hudSoon = 0;
const wiredBoxes = new WeakSet();

function curUid() { return typeof myUid !== 'undefined' ? myUid : null; }
function jailed() {
  if (typeof window.isJailedClient === 'function') {
    try { return !!window.isJailedClient(); } catch (_) {}
  }
  const j = S.jail;
  return !!(j && j.active && Number(j.until) > Date.now());
}

// ---- the server's word on each item ----
function serverItem(id) {
  const items = S.js && S.js.items;
  if (Array.isArray(items)) return items.find(it => it && (it.id === id || it.key === id)) || null;
  if (items && typeof items === 'object' && items[id] && typeof items[id] === 'object') return items[id];
  return null;
}
function itemState(id) {
  const it = CAT[id];
  const js = S.js || {};
  const srv = serverItem(id);
  const ownedMap = js.owned && typeof js.owned === 'object' ? js.owned : {};
  let count = 0;
  if (srv && srv.count != null) count = Math.max(0, Number(srv.count) || 0);
  else if (typeof ownedMap[id] === 'number') count = Math.max(0, ownedMap[id]);
  else if (ownedMap[id]) count = 1;
  let owned;
  if (it.kind === 'use') owned = count > 0;   // (a one-use item you've used up isn't yours any more)
  else owned = !!((srv && srv.owned) || ownedMap[id] || count > 0 || (FLAG_OF[id] && FLAG_OF[id](js)));
  if (owned && count < 1) count = 1;
  const equipped = it.kind === 'equip' && owned && (js.equipped === id || (js.equipped === undefined && !!(srv && srv.equipped)));
  const costN = Number(srv && (srv.cost != null ? srv.cost : srv.price));
  const cost = Number.isFinite(costN) && costN > 0 ? costN : it.cost;
  return { owned, count, equipped, cost };
}
function equippedId() {
  const js = S.js;
  if (!js) return null;
  if (js.equipped !== undefined) return js.equipped && CAT[js.equipped] && CAT[js.equipped].kind === 'equip' ? js.equipped : null;
  const hit = ITEMS.find(it => it.kind === 'equip' && serverItem(it.id) && serverItem(it.id).equipped);
  return hit ? hit.id : null;
}
function laserOn() {
  const js = S.js;
  if (!js) return false;
  if (js.equipped !== undefined) return js.equipped === 'laser';
  return !!js.laser;
}
function equipPower(id) {
  const it = CAT[id];
  if (!it || it.kind !== 'equip') return 0;
  const srv = serverItem(id);
  const n = srv && srv.power != null ? Number(srv.power) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : (it.power || 0);
}

// ---- Strength Shot (counts down only while jailed, like on the server; a paused one waits for the next hit there) ----
function shotLeft(now = Date.now()) {
  if (!(S.shotLeft > 0)) return 0;
  if (S.shotPaused || !jailed()) return S.shotLeft;
  return Math.max(0, S.shotLeft - Math.max(0, now - S.shotAt));
}
function shotMultRaw() {
  const m = Number(S.js && S.js.shot && S.js.shot.mult);
  return Number.isFinite(m) && m > 1 ? m : 1;
}
function shotMax() {
  const m = Number(S.js && S.js.shot && S.js.shot.maxMult);
  return Number.isFinite(m) && m > 1 ? m : SHOT_MAX;
}
function shotMult(now = Date.now()) { return shotLeft(now) > 0 ? shotMultRaw() : 1; }

// ---- Overdrive ----
function odActive(now = Date.now()) { return now >= L.odStart && now < L.odUntil; }
function isOverdrive() { return laserOn() && jailed() && odActive(); }
function resetLaser() {
  L.odStart = 0; L.odUntil = 0; L.odCoolUntil = 0; L.lastHitAt = -Infinity;
}

// The click power the barred window gets right now: (1 + the tool's bonus) x the Strength Shot boost, x5 in Overdrive.
function power(now = Date.now()) {
  scheduleHud();   // (hacker.js asks this whenever it paints the window, so the Laser Cutter's readout comes along)
  if (!S.js) return 1;
  const eq = equippedId();
  let p = (1 + (eq ? equipPower(eq) : 0)) * shotMult(now);
  if (eq === 'laser' && odActive(now)) p *= OD_MULT();
  return Math.max(1, Math.round(p * 100) / 100);
}

function isWindowOpen() {
  const js = S.js;
  if (!js || !jailed()) return false;
  return !!(js.smooth || itemState('smooth').owned);
}

// ============================================================
// The Laser Cutter's hold on the barred window
// ============================================================
function handlePointerDown(ev, windowEl, sendClicks) {
  if (!windowEl || typeof sendClicks !== 'function') return false;
  if (!laserOn() || !jailed() || isWindowOpen()) return false;
  if (ev && ev.pointerType === 'mouse' && ev.button !== 0) return false;
  if (hold) return true;   // (another finger: the hold that's going keeps going)
  const now = Date.now();
  const pid = ev && ev.pointerId != null ? ev.pointerId : null;
  hold = { el: windowEl, pid, send: sendClicks, start: now, nextHitAt: Math.max(now, L.lastHitAt + HIT_MS()),
    runN: 0, runOd: false, lastSendAt: now, timer: 0, offs: [] };
  const h = hold;
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); h.offs.push(() => target.removeEventListener(type, fn, opts)); };
  const end = x => { if (hold === h && (h.pid == null || x.pointerId == null || x.pointerId === h.pid)) stopHold(true); };
  listen(windowEl, 'pointerup', end);
  listen(windowEl, 'pointercancel', end);
  listen(windowEl, 'pointerleave', end);
  listen(window, 'pointerup', end);
  listen(window, 'blur', () => { if (hold === h) stopHold(true); });
  listen(document, 'visibilitychange', () => { if (document.hidden && hold === h) stopHold(true); });
  wireBox(windowEl);
  advanceHold(now);   // (the first hit lands right away)
  h.timer = setInterval(tickHold, 50);
  syncHud(now);
  return true;
}

// Hits since the last tick, each one marked Overdrive or not. Overdrive starts once the window's been held 5 s
// straight, counted from when it was last off cooldown.
function advanceHold(now) {
  const h = hold;
  if (!h) return;
  if (now >= L.odCoolUntil && now >= L.odUntil) {
    const from = Math.max(h.start, L.odCoolUntil);
    if (now - from >= OD_CHARGE_MS()) {
      L.odStart = from + OD_CHARGE_MS();
      L.odUntil = L.odStart + OD_MS();
      L.odCoolUntil = L.odUntil + OD_COOL_MS();
    }
  }
  if (now - h.nextHitAt > 1500) h.nextHitAt = now - 1500;   // (a stalled page doesn't pile hits up)
  while (h.nextHitAt <= now) {
    const od = odActive(h.nextHitAt);
    if (h.runN > 0 && od !== h.runOd) flushRun(now);   // (one batch, one Overdrive flag)
    h.runOd = od;
    h.runN += 1;
    L.lastHitAt = h.nextHitAt;
    h.nextHitAt += HIT_MS();
  }
}
function flushRun(now = Date.now()) {
  const h = hold;
  if (!h) return;
  const n = h.runN, od = h.runOd;
  h.runN = 0;
  h.lastSendAt = now;
  if (n > 0) { try { h.send(n, od); } catch (_) {} }
}
function tickHold() {
  const h = hold;
  if (!h) return;
  if (!laserOn() || !jailed() || !h.el.isConnected || isWindowOpen()) { stopHold(false); return; }
  const now = Date.now();
  advanceHold(now);
  if (now - h.lastSendAt >= SEND_MS) flushRun(now);
  syncHud(now);
}
// Ends the hold: with final, the hits up to now still count and go out.
function stopHold(final) {
  const h = hold;
  if (!h) return;
  if (final && laserOn() && jailed() && h.el.isConnected) advanceHold(Date.now());
  if (final) flushRun();
  clearInterval(h.timer);
  h.offs.forEach(off => { try { off(); } catch (_) {} });
  hold = null;
  try { h.el.classList.remove('fxj-holding'); } catch (_) {}
  syncHud();
}

// ---- the readout on the barred window ----
function wireBox(box) {
  if (!box || wiredBoxes.has(box)) return;
  wiredBoxes.add(box);
  box.addEventListener('contextmenu', ev => { if (laserOn() && jailed()) ev.preventDefault(); });   // (a long press)
}
function hudView(now) {
  if (odActive(now)) return { mode: 'od', text: `OVERDRIVE x${OD_MULT()} · ${fmtSecs(L.odUntil - now)}`, pct: (L.odUntil - now) / OD_MS() };
  if (now < L.odCoolUntil) return { mode: 'cool', text: `Overdrive back in ${fmtSecs(L.odCoolUntil - now)}`, pct: 1 - (L.odCoolUntil - now) / Math.max(1, OD_COOL_MS()) };
  if (hold) {
    const held = now - Math.max(hold.start, L.odCoolUntil);
    return { mode: 'charge', text: `Overdrive in ${fmtSecs(OD_CHARGE_MS() - held)}`, pct: held / OD_CHARGE_MS() };
  }
  return { mode: 'idle', text: 'Hold to cut', pct: 0 };
}
function syncHud(now = Date.now()) {
  const box = hold && hold.el && hold.el.isConnected ? hold.el : $('jail-window-box');
  const on = !!box && laserOn() && jailed() && !isWindowOpen();
  let hud = box ? box.querySelector('.fxj-hud') : null;
  if (!on) {
    if (hud) hud.remove();
    if (box) box.classList.remove('fxj-laser', 'fxj-od', 'fxj-holding');
    loopHud();
    return;
  }
  if (!hud) {
    hud = document.createElement('span');   // (spans: the window is a button)
    hud.className = 'fxj-hud';
    hud.innerHTML = '<span class="fxj-hud-t"></span><span class="fxj-hud-bar"><i></i></span>';
    box.appendChild(hud);
  }
  wireBox(box);
  const v = hudView(now);
  box.classList.add('fxj-laser');
  box.classList.toggle('fxj-od', v.mode === 'od');
  box.classList.toggle('fxj-holding', !!hold);
  if (hud.dataset.mode !== v.mode) hud.dataset.mode = v.mode;
  const t = hud.querySelector('.fxj-hud-t');
  if (t && t.textContent !== v.text) t.textContent = v.text;
  const bar = hud.querySelector('.fxj-hud-bar i');
  if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, v.pct)) * 100) + '%';
  loopHud(now);
}
// While Overdrive or its cooldown runs with nothing held, the readout keeps counting by itself.
function loopHud(now = Date.now()) {
  const want = !hold && laserOn() && jailed() && now < Math.max(L.odUntil, L.odCoolUntil) && !!$('jail-window-box');
  if (want && !hudTimer) hudTimer = setInterval(() => syncHud(), 200);
  else if (!want && hudTimer) { clearInterval(hudTimer); hudTimer = 0; }
}
function scheduleHud() {
  if (hudSoon) return;
  hudSoon = setTimeout(() => { hudSoon = 0; syncHud(); }, 0);
}

// ============================================================
// Talking to the server (hacker.js's hack calls when it has them)
// ============================================================
async function call(action, body = {}) {
  if (typeof window.hackCall === 'function') return await window.hackCall(action, body);
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) { return 'UTC'; } })();
  if (typeof orbsCall === 'function') return await orbsCall('hack', { action, tz, ...body });
  throw new Error('Frixion is still loading. Try again in a second.');
}
// Buys go through the Black Market's payment picker: the Orbs balance first, or a card when it asks for one.
async function payCall(action, body, title, amount) {
  if (typeof window.hackPayCall === 'function') return await window.hackPayCall(action, body, { title, amount });
  if (typeof window.bankWithPayment === 'function') {
    return await window.bankWithPayment(title, amount, extra => call(action, { ...body, ...(extra || {}) }));
  }
  return await call(action, body);
}

function eggsFrom(res) {
  if (!res || typeof eggFind !== 'function') return;
  const ids = [];
  if (typeof res.egg === 'string' && res.egg) ids.push(res.egg);
  if (Array.isArray(res.eggs)) res.eggs.forEach(id => { if (typeof id === 'string' && id) ids.push(id); });
  // (one after another, so two eggs' scenes don't run over each other)
  [...new Set(ids)].reduce((p, id) => p.then(() => eggFind(id)).catch(() => {}), Promise.resolve());
}

// An answer from a jailshop_* call: our state, its eggs, and hacker.js gets it too (the jail window, the passes,
// auto bail). Without hacker.js's hackApplyState, sync asks it for a fresh status instead.
function take(res, sync) {
  if (!res || typeof res !== 'object') return;
  if (res.cleanOrbs !== undefined) {   // (null: infinite Orbs)
    const n = res.cleanOrbs === null ? NaN : Number(res.cleanOrbs);
    S.cleanOrbs = Number.isFinite(n) ? n : null;
    S.cleanOrbsAt = Date.now();
  }
  onSummary(res);
  eggsFrom(res);
  if (typeof window.hackApplyState === 'function') {
    try { window.hackApplyState(res); } catch (_) {}
  } else if (sync && typeof window.refreshHackStatus === 'function') {
    window.refreshHackStatus();
  }
  if (typeof window.hackRenderChatHooks === 'function') { try { window.hackRenderChatHooks(); } catch (_) {} }
}

// ============================================================
// The Commissary window
// ============================================================
function ensureWin() {
  let w = $('fxj-win');
  if (w) return w;
  w = document.createElement('div');
  w.id = 'fxj-win';
  w.className = 'hack-win hack-skin-market fxj-win hidden';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Commissary');
  w.tabIndex = -1;
  w.innerHTML = `
    <div class="hack-titlebar fxj-titlebar">
      <div class="hack-title-left">${ICON_SVG}<span>Commissary</span></div>
      <div class="hack-title-right">
        <button type="button" class="hack-win-btn" data-fxj-min title="Minimize" aria-label="Minimize">—</button>
        <button type="button" class="hack-win-btn" data-fxj-close title="Close" aria-label="Close">✕</button>
      </div>
    </div>
    <div class="hack-body fxj-body"></div>`;
  document.body.appendChild(w);
  w.querySelector('[data-fxj-close]').addEventListener('click', close);
  w.querySelector('[data-fxj-min]').addEventListener('click', () => w.classList.toggle('is-minimized'));
  w.querySelector('.fxj-body').addEventListener('click', ev => {
    const b = ev.target.closest('[data-fxj]');
    if (!b || b.disabled) return;
    if (b.dataset.fxj === 'retry') loadStatus();
    else act(b.dataset.fxj, b.dataset.id);
  });

  // Drag it by the title bar (mouse and touch), kept on screen like the Black Market's
  const bar = w.querySelector('.fxj-titlebar');
  let drag = null;
  bar.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    const r = w.getBoundingClientRect();
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, left: r.left, top: r.top };
    try { bar.setPointerCapture(ev.pointerId); } catch (_) {}
    ev.preventDefault();
  });
  bar.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const x = Math.max(8, Math.min(window.innerWidth - 180, drag.left + (ev.clientX - drag.x)));
    const y = Math.max(8, Math.min(window.innerHeight - 60, drag.top + (ev.clientY - drag.y)));
    w.style.left = x + 'px';
    w.style.top = y + 'px';
    w.style.right = 'auto';
    w.style.bottom = 'auto';
  });
  const endDrag = ev => { if (drag && ev.pointerId === drag.id) drag = null; };
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', endDrag);
  return w;
}

// Clean Orbs = your Orbs balance (the server's word right after an answer, then the live profile). Stolen Orbs sit in
// the console stash and never count.
function cleanText() {
  const p = typeof myProfile !== 'undefined' ? myProfile : null;
  const srv = Number.isFinite(S.cleanOrbs);
  if (srv && (!p || Date.now() - S.cleanOrbsAt < 5000)) return fmtBal(S.cleanOrbs);
  if (!p) return '0';
  if (typeof orbsLabel === 'function') return orbsLabel(p);
  return fmtBal(p.orbs);
}
function liveVals(now = Date.now()) {
  const left = shotLeft(now);
  const eq = equippedId();
  return {
    clean: cleanText(),
    power: 'x' + fmtMult(power(now)),
    tool: eq ? CAT[eq].name : 'None',
    boost: left > 0 && shotMultRaw() > 1 ? `x${fmtMult(shotMultRaw())} · ${fmtSecs(left)} left` : '',
  };
}
function updateLive() {
  const w = $('fxj-win');
  if (!w || !S.open) return;
  const v = liveVals();
  w.querySelectorAll('[data-fxj-live]').forEach(el => {
    const t = v[el.dataset.fxjLive];
    if (t != null && el.textContent !== t) el.textContent = t;
  });
  w.querySelectorAll('[data-fxj-boost]').forEach(el => el.classList.toggle('hidden', !v.boost));
}

function busyLabel(kind) {
  return { buy: 'Buying...', equip: 'Equipping...', unequip: 'Unequipping...', use: 'Using...' }[kind] || 'Please wait...';
}
function btn(kind, id, label, cls, extraDisabled, title) {
  const mine = S.busy === `${kind}:${id}`;
  const dis = !!S.busy || !!extraDisabled;
  return `<button type="button" class="${cls} slim" data-fxj="${kind}" data-id="${e(id)}"${dis ? ' disabled' : ''}${title ? ` title="${e(title)}"` : ''}>${e(mine ? busyLabel(kind) : label)}</button>`;
}
function cardHtml(it) {
  const s = itemState(it.id);
  const now = Date.now();
  const cls = ['bm-card', 'fxj-card', s.equipped ? 'is-equipped' : s.owned ? 'is-owned' : ''].filter(Boolean).join(' ');
  let state = '';
  if (it.kind === 'equip') state = s.equipped ? 'Equipped' : s.owned ? 'Owned' : '';
  else if (it.kind === 'use') state = s.count > 0 ? `You have ${s.count}` : '';
  else state = s.owned ? (it.kind === 'pass' ? 'Unlocked' : 'Owned') : '';
  const notes = [];
  if (it.id === 'bailTicket' && !s.owned && S.jail && S.jail.active && S.jail.bailEligible === false) {
    notes.push("This sentence has no bail, so it wouldn't help right now.");
  }
  if (it.id === 'cleanTicket' && S.jail && S.jail.active && S.jail.self) notes.push("You put yourself in here, so it doesn't work this time.");
  let acts = '';
  const buyLabel = `Buy (${fmtExact(s.cost)})`;
  if (it.kind === 'equip') {
    if (!s.owned) acts = btn('buy', it.id, buyLabel, 'btn-accent-inline');
    else if (s.equipped) acts = btn('unequip', it.id, 'Unequip', 'btn-secondary');
    else acts = btn('equip', it.id, 'Equip', 'btn-accent-inline');
  } else if (it.kind === 'use') {
    if (s.count > 0) {
      if (it.id === 'shot') {
        // (at the top boost another one only puts the 30s back)
        const maxed = shotLeft(now) > 0 && shotMultRaw() >= shotMax();
        acts = btn('use', it.id, maxed ? 'Use (back to 30s)' : 'Use', 'btn-accent-inline', false, maxed ? `The maximum boost is x${fmtMult(shotMax())}.` : '');
      } else {
        const open = isWindowOpen();
        const broken = !open && (Number(S.jail && S.jail.clicks) || 0) >= 1000000;
        const armed = S.c4Arm > now;
        acts = btn('use', it.id, open ? "Window's open" : broken ? 'Already broken' : armed ? 'Confirm C4' : 'Use',
          armed ? 'btn-accent-inline fxj-arm' : 'btn-accent-inline', open || broken);
      }
    } else {
      acts = btn('buy', it.id, buyLabel, 'btn-accent-inline');
    }
  } else if (!s.owned) {
    acts = btn('buy', it.id, buyLabel, 'btn-accent-inline');
  }
  const boostLine = it.id === 'shot'
    ? `<div class="fxj-boost-line" data-fxj-boost>Boost now: <b data-fxj-live="boost"></b></div>`
    : '';
  return `<div class="${cls}" data-fxj-item="${e(it.id)}">
    <div class="bm-tier-row"><span class="bm-tier-badge">${e(it.tag)}</span><span class="bm-cost">${e(fmtExact(s.cost))} Orbs</span></div>
    <div class="bm-name">${e(it.name)}</div>
    <ul class="bm-specs">${it.specs.map(x => `<li>${e(x)}</li>`).join('')}</ul>
    ${notes.map(x => `<div class="fxj-note-line">${e(x)}</div>`).join('')}
    ${boostLine}
    ${state ? `<div class="fxj-state">${e(state)}</div>` : ''}
    ${acts ? `<div class="bm-act fxj-act">${acts}</div>` : ''}
  </div>`;
}
function bodyHtml() {
  if (!S.js) {
    return S.err
      ? `<div class="fxj-empty"><div>${e(S.err)}</div><button type="button" class="btn-secondary slim" data-fxj="retry">Try Again</button></div>`
      : '<div class="fxj-empty">Opening the Commissary...</div>';
  }
  const head = `<div class="fxj-head">
    <div class="fxj-stats">
      <div class="fxj-stat"><span>Clean Orbs</span><b data-fxj-live="clean"></b></div>
      <div class="fxj-stat"><span>Click power</span><b data-fxj-live="power"></b></div>
      <div class="fxj-stat"><span>Tool</span><b data-fxj-live="tool"></b></div>
      <div class="fxj-stat is-boost" data-fxj-boost><span>Strength Shot</span><b data-fxj-live="boost"></b></div>
    </div>
    <div class="fxj-note">You pay with your own Orbs or your own cards. Stolen Orbs and stolen cards don't work in here.</div>
  </div>`;
  return head + GROUPS.map(g => `<div class="fxj-sec">${e(g.name)} <small>${e(g.sub)}</small></div>
    <div class="bm-grid fxj-grid">${ITEMS.filter(it => it.group === g.id).map(cardHtml).join('')}</div>`).join('');
}
function render() {
  const w = $('fxj-win');
  if (!w || !S.open) return;
  const body = w.querySelector('.fxj-body');
  const html = bodyHtml();
  if (html !== S.lastHtml || !body.firstChild) {   // (nothing changed: leave the buttons alone)
    body.innerHTML = html;
    S.lastHtml = html;
  }
  updateLive();
}
function scheduleRender() {
  if (S.renderQueued) return;
  S.renderQueued = true;
  Promise.resolve().then(() => { S.renderQueued = false; render(); });
}

function startTicker() {
  if (S.ticker) return;
  S.ticker = setInterval(() => {
    if (!S.open) { stopTicker(); return; }
    if (!jailed()) { close(); return; }
    const boostOn = shotLeft() > 0;
    if (boostOn !== S.boostOn) { S.boostOn = boostOn; render(); }   // (the boost ran out: Use comes back)
    else updateLive();
  }, 1000);
}
function stopTicker() {
  if (S.ticker) { clearInterval(S.ticker); S.ticker = 0; }
}

async function loadStatus() {
  if (S.loading) return;
  S.loading = true;
  if (!S.js) { S.err = ''; render(); }
  try {
    const res = await call('jailshop_status');
    S.err = '';
    take(res, false);
  } catch (err) {
    if (!S.js) S.err = (err && err.message) || "Could not open the Commissary.";
    else say((err && err.message) || "Could not load the Commissary.", 'error');
  } finally {
    S.loading = false;
    render();
  }
}

async function open() {
  if (!jailed()) {
    say('The Commissary only opens while you\'re in jail.', 'error');
    return false;
  }
  if (curUid() !== S.uid) resetAll();
  const w = ensureWin();
  S.open = true;
  S.c4Arm = 0;
  w.classList.remove('hidden', 'is-minimized');
  document.body.classList.add('fxj-open');
  S.lastHtml = '';
  render();
  startTicker();
  try { w.focus({ preventScroll: true }); } catch (_) {}
  await loadStatus();
  return true;
}
function close() {
  S.open = false;
  S.c4Arm = 0;
  const w = $('fxj-win');
  if (w) w.classList.add('hidden');
  document.body.classList.remove('fxj-open');
  stopTicker();
}

async function act(kind, id) {
  const it = CAT[id];
  if (!it || S.busy) return;
  if (!jailed()) { close(); return; }
  if (kind === 'use' && id === 'c4' && !(S.c4Arm > Date.now())) {   // C4 asks once more first
    S.c4Arm = Date.now() + 3000;
    render();
    setTimeout(render, 3050);
    return;
  }
  S.c4Arm = 0;
  S.busy = `${kind}:${id}`;
  render();
  try {
    if (kind === 'buy') {
      // (a tool goes on as soon as it's bought, and a ticket that covers this sentence gets you out in the same go:
      // hacker.js says so from the answer's autoBail)
      const res = await payCall('jailshop_buy', { item: id }, `Buy ${it.name}`, itemState(id).cost);
      take(res, true);
      if (!res || !res.autoBail) {   // (hacker.js already said the ticket got you out)
        say(it.kind === 'pass' ? `${it.name} unlocked.`
          : it.kind === 'equip' && equippedId() === id ? `You got the ${it.name}. It's equipped.`
          : `You got the ${it.name}.`, 'success');
      }
    } else if (kind === 'equip' || kind === 'unequip') {
      const res = await call('jailshop_equip', { item: kind === 'equip' ? id : null });
      take(res, false);
      say(kind === 'equip' ? `${it.name} equipped.` : `${it.name} unequipped.`, 'success');
    } else if (kind === 'use') {
      const res = await call('jailshop_use', { item: id });
      take(res, id === 'c4');
      if (id === 'shot') {
        const left = shotLeft();
        say(left > 0 ? `Strength Shot used: x${fmtMult(shotMultRaw())} boost for ${fmtSecs(left)}.` : 'Strength Shot used.', 'success');
      } else if (id === 'c4') {
        // The window's gone (the server put all the hits in): walk out through it.
        if (typeof window.hackJailEscape === 'function') {
          await window.hackJailEscape();
        } else {
          const r2 = await call('jail_escape');
          take(r2, true);
          say('You blew the window open. The FBI wants you now.', 'error');
        }
      }
    }
  } catch (err) {
    if (!(err && err.cancelled)) say((err && err.message) || "That didn't go through.", 'error');
  } finally {
    S.busy = '';
    if (!jailed()) close();   // (C4, or a ticket that bailed you out)
    else render();
  }
}

// ============================================================
// The hack summary
// ============================================================
function resetAll() {
  stopHold(false);
  resetLaser();
  S.js = null; S.jsObj = null; S.jail = null;
  S.shotLeft = 0; S.shotAt = 0; S.shotPaused = false; S.cleanOrbs = null; S.cleanOrbsAt = 0;
  S.err = ''; S.busy = ''; S.c4Arm = 0; S.lastHtml = '';
  S.uid = curUid();
  if (S.open) close();
}
function onSummary(sum) {
  if (curUid() !== S.uid) resetAll();
  if (!sum || typeof sum !== 'object') return;
  if (sum.jail && typeof sum.jail === 'object') S.jail = sum.jail;
  const js = sum.jailShop;
  if (js && typeof js === 'object' && js !== S.jsObj) {
    S.jsObj = js;
    S.js = js;
    const sh = js.shot && typeof js.shot === 'object' ? js.shot : {};
    S.shotLeft = Math.max(0, Number(sh.leftMs) || 0);
    S.shotAt = Date.now();
    S.shotPaused = sh.paused === true;
    S.boostOn = shotLeft() > 0;
  }
  if (!jailed()) {
    stopHold(false);
    resetLaser();
    if (S.open && !S.busy) close();
  } else if (!laserOn() || isWindowOpen()) {
    stopHold(false);
  }
  if (S.open) scheduleRender();
  scheduleHud();
}

document.addEventListener('fx-hack-summary', ev => onSummary(ev && ev.detail));
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape' || !S.open) return;
  // (a payment box or a confirm on top goes first)
  if (['card-pay-modal', 'confirm-modal'].some(id => { const m = $(id); return m && !m.classList.contains('hidden'); })) return;
  close();
});

window.FxJail = {
  open,
  close,
  power,
  handlePointerDown,
  isWindowOpen,
  onSummary,
  isOverdrive,
  isOpen: () => S.open,
  refresh: () => (S.open ? loadStatus() : Promise.resolve()),
};
if (window.fxHackSummary) onSummary(window.fxHackSummary);
})();
