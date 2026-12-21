// Frixion Chess (v4.85, #126): the chess window inside the Games window.
// Play Sapphire, Frixion's AI (its Elo goes from 250 to 2500 on a slider, and it makes the kind of mistakes a player
// of that rating makes), or play people: challenges by username with a clock, and a public queue. script.js loads
// this file when Chess is opened and passes `api` (see open()). The rules are in engine.js (the server uses the same
// file, so the two always agree on what's legal), Sapphire thinks in worker.js (off the main thread, so the board
// never freezes), and online games are run by the server (functions/_lib/frixion-chess.js): it checks every move,
// keeps the clocks and decides how a game ends. This file shows all of that and sends the player's moves.
import {
  START_FEN, fromFen, legalMoves, play, findMove, san, uciOf, moveFrom, moveTo, movePromo, isCapture, isCastle,
  pieceAt, turnOf, inCheck, repKey, gameStatus, replay, think, sapphireLevel, whiteScore, whiteMate,
} from './engine.js?v=1';

// ---------- constants ----------
const CSS_HREF = new URL('./chess.css?v=1', import.meta.url).href;
const WORKER_URL = new URL('./worker.js?v=1', import.meta.url);
const PIECE_CODES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
const START_COUNT = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
const PROMO_NAME = { Q: 'Queen', N: 'Knight', R: 'Rook', B: 'Bishop' };
const ROOK_HOP = { 6: [7, 5], 2: [0, 3], 118: [119, 117], 114: [112, 115] };   // castling: where the rook goes
const QUEUE_TCS = [3, 5, 10, 30];
const CHALLENGE_TCS = [0, 3, 5, 10, 30];
const QUEUE_BETS = [0, 100, 1000, 10000, 100000];   // same list as the server
const BET_LABEL = { 0: 'No bet', 100: '100', 1000: '1K', 10000: '10K', 100000: '100K' };
const COLORS = ['white', 'random', 'black'];
const PREFS_KEY = 'frixion_chess_prefs';
// The server's timing rules (frixion-chess.js), so the page knows when to claim a timeout.
const FIRST_MOVE_MS = 60000, LAG_MS = 300, NO_CLOCK_MOVE_MS = 3 * 86400000;
// Layout sizes in px. chess.css uses the same numbers.
const BAR_H = 44, ROW_GAP = 8, EVAL_W = 22, EVAL_GAP = 8, SIDE_W = 320, SIDE_GAP = 20, MIN_BOARD = 256, MAX_W = 1400;
const NARROW_MQ = '(max-width: 819.98px)';
const CANCELLED = new Error('cancelled');

const svgIcon = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: svgIcon('M15 18l-6-6 6-6'),
  gear: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M19.3 9.8L22 10L22 14L19.3 14.2L18.7 15.5L20.5 17.6L17.6 20.5L15.5 18.7L14.2 19.3L14 22L10 22L9.8 19.3L8.5 18.7L6.4 20.5L3.5 17.6L5.3 15.5L4.7 14.2L2 14L2 10L4.7 9.8L5.3 8.5L3.5 6.4L6.4 3.5L8.5 5.3L9.8 4.7L10 2L14 2L14.2 4.7L15.5 5.3L17.6 3.5L20.5 6.4L18.7 8.5Z"/><circle cx="12" cy="12" r="3.2"/></svg>',
  first: svgIcon('M6 5v14M18 18l-7-6 7-6'),
  prev: svgIcon('M15 18l-6-6 6-6'),
  next: svgIcon('M9 6l6 6-6 6'),
  last: svgIcon('M18 5v14M6 6l7 6-7 6'),
  x: svgIcon('M6 6l12 12M18 6L6 18'),
};

// ---------- module state ----------
let api = null;            // what script.js gave open()
let stage = null;          // the Games window's #game-stage
let root = null;           // this window's own element (.chs)
let sess = 0;              // goes up on every open/close, so late answers from an old session are dropped
let view = 'none';         // 'lobby' or 'game'
let prefs = defaultPrefs();
let botOn = false;         // the Owner's / Co-Owner's game BOT
let game = null;           // the game on screen (startBotGame / openOnline)
let ui = null;             // the game view's elements
let lobby = null;          // the lobby's own state
let queue = null;          // the public queue while waiting
let pieces = new Map();    // board square -> { el, code }: the piece pictures
let sel = -1;              // the selected square
let drag = null;           // a piece being dragged
let promo = null;          // the promotion picker while it's open
let pendingIntent = null;  // openGame() / challenge() called just before open()
let myRating = null;       // my rating after a rated game ended here (a cached profile can lag behind)
let ratingFor = '';        // whose account myRating belongs to
let cssReady = null;
let preloaded = null;
const timers = new Set();  // this session's timers
const gTimers = new Set(); // the game view's timers, cleared when it's left
const flagged = new Set(); // games the lobby already claimed a timeout in
let offs = [];             // removes this session's listeners
let ro = null;             // watches the stage's size
let people = new Map();    // username -> Promise of { user, name, rating, avatar(size) }
// Sapphire's two workers: one for its moves, one for the evaluation bar (a worker does one search at a time).
let mw = null, mwJob = null, ew = null, ewJob = null, ewNext = null, workersBroken = false, reqSeq = 0;
let actx = null, noiseBuf = null;                     // sounds
let timeOffset = 0, timeRtt = Infinity, timeAt = 0;   // the server's clock minus ours

// ---------- small helpers ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const me = () => { try { return String((api && api.me()) || ''); } catch { return ''; } };
const other = side => (side === 'w' ? 'b' : 'w');
const clampElo = v => { const n = Math.round((Number(v) || 1200) / 50) * 50; return Math.max(250, Math.min(2500, n)); };
const reward = elo => Math.round(20 + elo / 20);
const tcLabel = tc => (Number(tc) > 0 ? `${Number(tc)} min` : 'No clock');
const isNarrow = () => !!(window.matchMedia && window.matchMedia(NARROW_MQ).matches);
const isTouch = () => { try { return !!(api && api.isTouch && api.isTouch()); } catch { return false; } };
const serverNow = () => Date.now() + timeOffset;
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const fmtCountdown = ms => mmss(Math.max(0, Math.ceil(ms / 1000)));
const fmtElapsed = ms => mmss(Math.max(0, Math.floor(ms / 1000)));
const sqDist = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)));
const isEp = (s, m) => isCapture(m) && !pieceAt(s, moveTo(m)) && pieceAt(s, moveFrom(m)).charAt(1) === 'P';
const cssEsc = s => (window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/[^\w-]/g, '\\$&'));
const sapphireAvatar = () => { try { return String((typeof api.sapphireAvatar === 'function' ? api.sapphireAvatar() : api.sapphireAvatar) || ''); } catch { return ''; } };
const toast = (text, kind) => { try { api.toast(text, kind); } catch { /* no toasts: nothing to do */ } };
const fmtN = n => { try { if (api && api.fmtOrbs) return String(api.fmtOrbs(n)); } catch { /* fall back */ } return Number(n).toLocaleString('en-US'); };
const betOf = g => { const b = Math.floor(Number(g && g.bet) || 0); return b > 0 ? b : 0; };
const betTxt = g => (betOf(g) ? `${fmtN(betOf(g))} Orbs bet` : '');
const betSpan = g => (betOf(g) ? `, <span class="chs-bet">${esc(betTxt(g))}</span>` : '');
const myOrbs = () => { try { const n = Number(api.orbs()); return Number.isNaN(n) ? 0 : n; } catch { return 0; } };
// What a finished bet game paid me: net Orbs (payout - stake), or 0 for a bet that came back.
// (an infinite-Orbs player puts nothing in, so they win or lose nothing: they just see the bet)
const staked = (g, side) => Number(g.stakes && g.stakes[side]) > 0;
const betNet = (g, side) => { const p = g.payout && Number(g.payout[side]), st = g.stakes && Number(g.stakes[side]); return Number.isFinite(p) ? p - (Number.isFinite(st) ? st : 0) : 0; };
const egg = id => { try { api.egg(id); } catch { /* eggs are a bonus */ } };

function fmtClock(ms) {
  if (ms == null || !Number.isFinite(ms)) return '';
  ms = Math.max(0, ms);
  if (ms < 20000) { const t = Math.floor(ms / 100); return `0:${String(Math.floor(t / 10)).padStart(2, '0')}.${t % 10}`; }
  return mmss(Math.floor(ms / 1000));
}
function readJSON(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or off */ } }
function removeKey(key) { try { localStorage.removeItem(key); } catch { /* storage off */ } }
const saveKey = () => 'frixion_chess_game_' + me();

function defaultPrefs() { return { elo: 1200, color: 'white', tc: 5, bet: 0, evalBar: true, dots: true, sounds: true }; }
function loadPrefs() {
  const p = readJSON(PREFS_KEY) || {}, d = defaultPrefs();
  return {
    elo: p.elo == null ? d.elo : clampElo(p.elo),
    color: COLORS.includes(p.color) ? p.color : d.color,
    tc: QUEUE_TCS.includes(Number(p.tc)) ? Number(p.tc) : d.tc,
    bet: QUEUE_BETS.includes(Number(p.bet)) ? Number(p.bet) : 0,
    evalBar: p.evalBar !== false, dots: p.dots !== false, sounds: p.sounds !== false,
  };
}
const savePrefs = () => writeJSON(PREFS_KEY, prefs);

// Timers that are cleared together: `gTimers` when the game view is left, `timers` when the window closes.
function after(ms, fn, set = gTimers) { const id = setTimeout(() => { set.delete(id); fn(); }, ms); set.add(id); return id; }
function every(ms, fn, set = gTimers) { const id = setInterval(fn, ms); set.add(id); return id; }
function cancel(id) { if (!id) return; clearTimeout(id); clearInterval(id); gTimers.delete(id); timers.delete(id); }
function clearSet(set) { for (const id of set) { clearTimeout(id); clearInterval(id); } set.clear(); }
function listen(target, type, fn, opt) { target.addEventListener(type, fn, opt); offs.push(() => target.removeEventListener(type, fn, opt)); }

// The chess route, keeping track of the server's clock from each answer's `now` (the quickest round trip wins).
async function call(action, body) {
  const t0 = Date.now();
  const ans = await api.call(action, body || {});
  const t1 = Date.now(), now = Number(ans && ans.now);
  if (Number.isFinite(now) && now > 0) {
    const rtt = t1 - t0;
    if (rtt <= timeRtt || t1 - timeAt > 60000) { timeRtt = rtt; timeOffset = now - (t0 + t1) / 2; timeAt = t1; }
  }
  return ans || {};
}

// Someone's name, rating and avatar (profiles are cached by script.js too).
function person(name) {
  name = String(name || '');
  let p = people.get(name);
  if (!p) {
    p = Promise.resolve().then(() => api.profile(name)).catch(() => null).then(prof => {
      let shown = name, rating = null;
      try { if (prof) shown = api.displayName(prof) || name; } catch { /* keep the username */ }
      try { if (prof) rating = api.ratingOf(prof); } catch { /* no rating */ }
      const avatar = size => {
        let h = '';
        try { if (prof) h = api.avatarHTML(name, size) || ''; } catch { h = ''; }
        return h || `<span class="chs-letter" style="width:${size}px;height:${size}px">${esc((shown || '?').charAt(0).toUpperCase())}</span>`;
      };
      return { user: name, name: shown, rating, avatar };
    });
    people.set(name, p);
  }
  return p;
}

function loadCss() {
  if (cssReady && document.querySelector('link[data-chs-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_HREF;
  link.setAttribute('data-chs-css', '');
  const p = new Promise(res => { link.onload = link.onerror = () => res(); setTimeout(res, 2500); });
  p.done = false;
  p.then(() => { p.done = true; });
  cssReady = p;
  document.head.appendChild(link);
}
function preloadPieces() {
  if (preloaded) return;
  preloaded = PIECE_CODES.map(c => { const im = new Image(); im.src = new URL(`./pieces/${c}.svg`, import.meta.url).href; return im; });
}

// =====================================================================================================================
// The contract with script.js
// =====================================================================================================================
export function open(stageEl, frixion) {
  close();
  if (!stageEl || !frixion) return;
  api = frixion;
  stage = stageEl;
  sess++;
  prefs = loadPrefs();
  if (ratingFor !== me()) { myRating = null; ratingFor = me(); people = new Map(); flagged.clear(); }
  loadCss();
  preloadPieces();
  stage.classList.add('chs-stage');
  root = document.createElement('div');
  root.className = 'chs';
  if (!cssReady.done) {   // (no unstyled flash the first time)
    root.style.visibility = 'hidden';
    const my = sess;
    cssReady.then(() => { if (my === sess && root) root.style.visibility = ''; });
  }
  stage.appendChild(root);
  listen(root, 'click', onClick);
  listen(root, 'input', onInput);
  listen(root, 'submit', onSubmit);
  listen(window, 'keydown', onEscape, true);
  listen(window, 'keydown', onKey);
  listen(document, 'pointerdown', onDocDown, true);
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => layout()); ro.observe(stage); }
  else listen(window, 'resize', layout);
  showLobby();
  const intent = pendingIntent;
  pendingIntent = null;
  if (intent && Date.now() - intent.at < 5000) intent.run();
}

export function close() {
  sess++;
  if (queue) stopQueue(true);
  leaveGame();
  clearSet(timers);
  clearSet(gTimers);
  for (const off of offs) { try { off(); } catch { /* already gone */ } }
  offs = [];
  if (ro) { try { ro.disconnect(); } catch { /* fine */ } ro = null; }
  killMoveWorker();
  killEvalWorker();
  if (actx) { try { const p = actx.close(); if (p && p.catch) p.catch(() => {}); } catch { /* fine */ } actx = null; noiseBuf = null; }
  if (stage) stage.classList.remove('chs-stage');
  if (root) root.remove();
  root = null; stage = null; view = 'none'; lobby = null; botOn = false;
  people = new Map();
}

export function setBot(on) {
  botOn = !!on;
  if (!root) return;
  const g = game;
  if (botOn) {
    closeMenu(); closePop();
    if (promo) closePromo(true);
    if (drag) cancelDrag();
    sel = -1;
    if (view === 'lobby') { startBotGame(prefs.elo, prefs.color); return; }
    if (g && g.mode === 'bot') {
      if (g.over) scheduleBotRematch(g);
      else { if (!isLive()) setView(g.line.moves.length); nextBotTurn(); }
    }
  } else if (g && g.mode === 'bot') {
    cancel(g.botTimer);
    g.botTimer = 0;
    if (g.searchFor === 'bot') { stopSearch(); g.searchFor = null; }
  }
  if (ui && game) { drawHighlights(); drawStatus(); drawActions(); }
}

export function notice(n) {
  if (!root || !n || typeof n !== 'object') return;
  if (view === 'lobby') refreshLists();
  const g = game;
  if (n.kind === 'accepted' && n.id && (view === 'lobby' || (g && isOver(g)))) { sound('start'); openOnline(String(n.id)); return; }
  if (g && g.mode === 'online' && g.doc && isOver(g) && n.from === g.oppUser) {
    if (n.kind === 'challenge' && n.id) { g.offer = { id: String(n.id), bet: Number(n.bet) || 0 }; drawBanner(); }
    if (n.kind === 'declined' && n.id && n.id === g.rematchSent) { g.rematchSent = null; g.rematchNo = true; drawBanner(); drawActions(); }
  }
}

export function openGame(id) {
  if (!id) return;
  if (!root) { pendingIntent = { at: Date.now(), run: () => openGame(id) }; return; }
  openOnline(String(id));   // (a challenge that's still waiting shows the lobby with it highlighted)
}

export function challenge(username) {
  if (!root) { pendingIntent = { at: Date.now(), run: () => challenge(username) }; return; }
  if (queue) stopQueue(true);
  showLobby({ prefill: String(username || '').replace(/^@/, '') });
}

// (for tests: where things stand)
export const _peek = () => ({
  view, mode: game ? game.mode : null, id: game && game.id ? game.id : null, myColor: game ? game.myColor : null,
  moves: game && game.line ? game.line.ucis.slice() : [], viewPly: game ? game.viewPly : 0, over: !!(game && isOver(game)),
  pending: !!(game && game.pending), thinking: game ? game.searchFor || null : null, botOn, queued: !!queue, sel,
  board: ui ? ui.size : 0,
});

// =====================================================================================================================
// Lobby
// =====================================================================================================================
function showLobby(opts = {}) {
  if (!root) return;
  leaveGame();
  view = 'lobby';
  root.innerHTML = lobbyHTML(loadSaved());
  if (stage && !opts.prefill && !opts.highlight) stage.scrollTop = 0;
  lobby = { highlight: opts.highlight || null, seq: 0 };
  syncElo();
  renderQueueFoot();
  syncBets();
  fillMyCard();
  refreshLists();
  if (opts.prefill) {
    const input = root.querySelector('.chs-form input[name="to"]');
    if (input) {
      input.value = opts.prefill;
      try { input.form.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* old browsers */ }
      if (!isTouch() && !botOn) { try { input.focus({ preventScroll: true }); } catch { /* fine */ } }
    }
  }
  if (botOn) after(250, () => { if (botOn && view === 'lobby') startBotGame(prefs.elo, prefs.color); });
}

function lobbyHTML(saved) {
  const elo = prefs.elo;
  const colorBtn = c => {
    const pic = c === 'random'
      ? '<span class="chs-king chs-king-half"><span data-p="wK"></span><span data-p="bK"></span></span>'
      : `<span class="chs-king" data-p="${c === 'white' ? 'wK' : 'bK'}"></span>`;
    const on = prefs.color === c;
    return `<button type="button" class="chs-color${on ? ' on' : ''}" data-act="color" data-v="${c}" aria-pressed="${on}">${pic}<span>${c === 'white' ? 'White' : c === 'black' ? 'Black' : 'Random'}</span></button>`;
  };
  let friends = [];
  try { friends = (api.friends() || []).map(String); } catch { friends = []; }
  const friendOpts = [...new Set(friends)].slice(0, 400).map(f => `<option value="${esc(f)}"></option>`).join('');
  const tcOpts = CHALLENGE_TCS.map(t => `<option value="${t}"${t === prefs.tc ? ' selected' : ''}>${tcLabel(t)}</option>`).join('');
  return `<div class="chs-lobby">
  <div class="chs-two">
    <section class="chs-card">
      <h2 class="chs-card-title">Play Sapphire</h2>
      <div class="chs-hero">
        <img class="chs-hero-av" src="${esc(sapphireAvatar())}" alt="">
        <div class="chs-hero-text">
          <div class="chs-hero-name">Sapphire</div>
          <div class="chs-hero-num"><b class="chs-elo-num">${elo}</b><span>Elo</span></div>
        </div>
      </div>
      <div class="chs-slider">
        <input type="range" class="chs-range" min="250" max="2500" step="50" value="${elo}" data-act="elo" aria-label="Sapphire's Elo">
        <div class="chs-scale"><span>250</span><span>2500</span></div>
      </div>
      <div class="chs-field">
        <div class="chs-field-label">Your pieces</div>
        <div class="chs-colors" role="group" aria-label="Your pieces">${COLORS.map(colorBtn).join('')}</div>
      </div>
      <div class="chs-reward">Win for <b class="chs-reward-n">${reward(elo)}</b> Orbs <span class="chs-muted">(a draw pays <span class="chs-reward-d">${Math.round(reward(elo) / 3)}</span>)</span></div>
      <div class="chs-foot">
        ${saved ? `<button type="button" class="chs-btn chs-wide" data-act="continue">Continue game vs Sapphire (${saved.elo})</button>` : ''}
        <button type="button" class="chs-btn chs-main chs-big" data-act="play">Play</button>
      </div>
    </section>
    <section class="chs-card">
      <h2 class="chs-card-title">Play online</h2>
      <div class="chs-hero">
        <div class="chs-hero-av chs-my-av"></div>
        <div class="chs-hero-text">
          <div class="chs-hero-name chs-my-name">${esc(me())}</div>
          <div class="chs-hero-num"><b class="chs-my-rating">${myRating != null ? myRating : '...'}</b><span>Rating</span></div>
        </div>
      </div>
      <div class="chs-field">
        <div class="chs-field-label">Clock</div>
        <div class="chs-pills" role="group" aria-label="Clock">${QUEUE_TCS.map(t => `<button type="button" class="chs-pill${t === prefs.tc ? ' on' : ''}" data-act="tc" data-v="${t}" aria-pressed="${t === prefs.tc}">${t} min</button>`).join('')}</div>
      </div>
      <div class="chs-field">
        <div class="chs-field-label">Bet</div>
        <div class="chs-pills chs-bets" role="group" aria-label="Bet">${QUEUE_BETS.map(b => `<button type="button" class="chs-pill" data-act="bet" data-v="${b}" aria-pressed="false" aria-label="${b ? fmtN(b) + ' Orbs' : 'No bet'}">${BET_LABEL[b]}</button>`).join('')}</div>
        <div class="chs-muted chs-orbs-have"></div>
      </div>
      <p class="chs-note">You'll get someone close to your rating. Queue games are rated.<span class="chs-bet-note"></span></p>
      <div class="chs-foot chs-queue-foot"></div>
    </section>
  </div>
  <section class="chs-card">
    <h2 class="chs-card-title">Challenges and games</h2>
    <form class="chs-form" data-form="challenge" autocomplete="off">
      <input class="chs-input" name="to" list="chs-friend-list" placeholder="Username" maxlength="40" aria-label="Who to challenge" spellcheck="false" autocapitalize="off" autocorrect="off">
      <datalist id="chs-friend-list">${friendOpts}</datalist>
      <select class="chs-select" name="tc" aria-label="Clock">${tcOpts}</select>
      <select class="chs-select" name="color" aria-label="Your pieces"><option value="random">Random</option><option value="white">White</option><option value="black">Black</option></select>
      <input class="chs-input chs-bet-in" name="bet" inputmode="numeric" placeholder="Bet (Orbs)" aria-label="Bet in Orbs" autocomplete="off">
      <label class="chs-check"><input type="checkbox" name="rated" checked> Rated</label>
      <button type="submit" class="chs-btn chs-main">Send</button>
    </form>
    <div class="chs-lists"><div class="chs-empty">Loading your games...</div></div>
  </section>
</div>`;
}

function syncElo() {
  if (!root) return;
  const elo = prefs.elo, n = reward(elo);
  const q = s => root.querySelector(s);
  const range = q('.chs-range');
  if (range) { if (Number(range.value) !== elo) range.value = String(elo); range.style.setProperty('--p', `${((elo - 250) / 2250) * 100}%`); }
  if (q('.chs-elo-num')) q('.chs-elo-num').textContent = String(elo);
  if (q('.chs-reward-n')) q('.chs-reward-n').textContent = String(n);
  if (q('.chs-reward-d')) q('.chs-reward-d').textContent = String(Math.round(n / 3));
}
function syncColors() {
  if (!root) return;
  for (const b of root.querySelectorAll('.chs-color')) { const on = b.dataset.v === prefs.color; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
}
function syncPills() {
  if (!root) return;
  for (const b of root.querySelectorAll('.chs-pill[data-act="tc"]')) {
    const on = Number(b.dataset.v) === (queue ? queue.tc : prefs.tc);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !!queue;
  }
  syncBets();
}
function syncBets() {
  if (!root) return;
  const have = myOrbs(), cur = queue ? queue.bet : prefs.bet;
  for (const b of root.querySelectorAll('.chs-pill[data-act="bet"]')) {
    const v = Number(b.dataset.v), on = v === cur, short = v > have;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    b.disabled = !!queue || short;
    if (short) b.title = 'You don\'t have enough Orbs'; else b.removeAttribute('title');
  }
  const h = root.querySelector('.chs-orbs-have');
  if (h) h.textContent = have === Infinity ? 'You have infinite Orbs' : `You have ${fmtN(have)} Orbs`;
  const n = root.querySelector('.chs-bet-note');
  if (n) n.textContent = cur ? ' You both put in the bet. The winner takes it all.' : '';
}
function fillMyCard() {
  const my = sess;
  person(me()).then(p => {
    if (my !== sess || view !== 'lobby' || !root) return;
    const av = root.querySelector('.chs-my-av'), nm = root.querySelector('.chs-my-name'), rt = root.querySelector('.chs-my-rating');
    if (av) av.innerHTML = p.avatar(64);
    if (nm) nm.textContent = p.name;
    if (rt) rt.textContent = String(myRating != null ? myRating : p.rating != null ? p.rating : 1200);
  });
}
// Avatars and display names in the lobby's lists, filled in as the profiles come.
function fillPeople(box) {
  const my = sess;
  for (const el of box.querySelectorAll('[data-av]')) {
    person(el.dataset.av).then(p => { if (my === sess && el.isConnected) el.innerHTML = p.avatar(32); });
  }
  for (const el of box.querySelectorAll('[data-name]')) {
    person(el.dataset.name).then(p => { if (my === sess && el.isConnected) el.textContent = p.name; });
  }
}

// ---------- the public queue ----------
function renderQueueFoot() {
  const foot = root && root.querySelector('.chs-queue-foot');
  if (!foot) return;
  foot.innerHTML = queue
    ? `<div class="chs-wait"><span class="chs-spin" aria-hidden="true"></span><span class="chs-wait-text">Looking for a ${esc(tcLabel(queue.tc))} game${queue.bet ? `, ${esc(fmtN(queue.bet))} Orbs bet` : ''}... <b class="chs-wait-time">${fmtElapsed(Date.now() - queue.startedAt)}</b></span><button type="button" class="chs-btn" data-act="unqueue">Cancel</button></div>`
    : '<button type="button" class="chs-btn chs-main chs-big" data-act="find">Find a game</button>';
  syncPills();
}
function startQueue() {
  if (queue || !root) return;
  const q = { tc: prefs.tc, bet: prefs.bet, early: null, startedAt: Date.now(), busy: false, ready: false, fails: 0, opening: false, stale: new Set(), iv: 0, tick: 0, unsub: null };
  queue = q;
  q.iv = setInterval(() => queueAsk(q), 8000);
  q.tick = setInterval(() => {
    const el = root && root.querySelector('.chs-wait-time');
    if (el && queue === q) el.textContent = fmtElapsed(Date.now() - q.startedAt);
  }, 1000);
  // The other player's request can make the game: our place turns 'matched', so open it right away.
  try { q.unsub = api.listen('q_' + me(), d => { q.early = d; queueDoc(q, d); }, () => {}); } catch { q.unsub = null; }
  renderQueueFoot();
  queueAsk(q);
}
function stopQueue(tellServer) {
  const q = queue;
  if (!q) return;
  queue = null;
  clearInterval(q.iv);
  clearInterval(q.tick);
  if (q.unsub) { try { q.unsub(); } catch { /* gone */ } }
  if (tellServer && api) {
    const my = sess;
    // (a match can win the race with Cancel: then the server hands back the game)
    call('unqueue').then(ans => { if (ans && ans.game && my === sess && root && !queue && view === 'lobby') { sound('start'); openOnline(String(ans.game)); } }).catch(() => {});
  }
  renderQueueFoot();
}
function queueAsk(q) {
  if (queue !== q || q.busy) return;
  q.busy = true;
  call('queue', { tc: q.tc, bet: q.bet }).then(ans => {
    q.busy = false;
    if (queue !== q) return;
    q.fails = 0;
    if (ans.game) { queueFound(q, String(ans.game), ans.data || null, Number(ans.now) || serverNow()); return; }
    q.ready = true;
    if (q.early) queueDoc(q, q.early);   // (a pairing that came in before this answer)
  }).catch(err => {
    q.busy = false;
    if (queue !== q) return;
    q.fails++;
    if (err && err.status === 402 || !q.ready || q.fails >= 3) {   // (one dropped request while waiting isn't worth stopping for)
      stopQueue(false);
      toast(err.message || 'Couldn\'t join the queue. Try again.', 'error');
    }
  });
}
// The server paired us. An old pairing nobody picked up (the game was never started) is finished off quietly and
// the search goes on.
async function queueFound(q, id, data, now) {
  let d = data;
  if (!d) { try { d = await api.getGame(id); } catch { d = null; } }
  if (queue !== q) return;
  const started = !!d && (d.moves || []).length >= 2;   // (a game already under way is an old pairing, not a new one)
  const fresh = !!d && d.status === 'active' && Array.isArray(d.players) && d.players.includes(me())
    && !started && now - (Number(d.turnSince) || 0) <= FIRST_MOVE_MS - 5000;
  if (fresh) { stopQueue(false); sound('start'); openOnline(id, d); return; }
  q.stale.add(id);
  if (d && d.status === 'active' && !started) call('flag', { id }).catch(() => {});
  q.ready = true;
  queueAsk(q);
}
function queueDoc(q, d) {
  if (queue !== q || !q.ready || q.opening || !d || d.status !== 'matched' || !d.game) return;
  const id = String(d.game);
  if (q.stale.has(id)) return;
  q.opening = true;
  queueFound(q, id, null, serverNow()).finally(() => { q.opening = false; });
}

// ---------- challenges and games ----------
function refreshLists() {
  if (!root || view !== 'lobby' || !lobby) return;
  const seq = ++lobby.seq, my = sess;
  call('list').then(ans => {
    if (my !== sess || view !== 'lobby' || !lobby || seq !== lobby.seq) return;
    renderLists(Array.isArray(ans.games) ? ans.games : []);
  }).catch(err => {
    if (my !== sess || view !== 'lobby' || !lobby || seq !== lobby.seq) return;
    const box = root.querySelector('.chs-lists');
    if (box) box.innerHTML = `<div class="chs-empty">${esc(err.message || 'Couldn\'t load your games.')}</div>`;
  });
}
function renderLists(games) {
  const box = root && root.querySelector('.chs-lists');
  if (!box) return;
  const myName = me(), toMe = [], sent = [], live = [], past = [];
  for (const g of games) {
    if (!g || !g.id) continue;
    if (g.status === 'challenge') (g.to === myName ? toMe : sent).push(g);
    else if (g.status === 'active') live.push(g);
    else if (g.status === 'over') past.push(g);
  }
  // A game whose clock ran out stays "active" until someone claims it: do that once, quietly.
  for (const g of live) {
    if (!g.timeUp || flagged.has(g.id)) continue;
    flagged.add(g.id);
    call('flag', { id: g.id }).then(a => { if (a && a.data && a.data.status === 'over') refreshLists(); }).catch(() => {});
  }
  const section = (title, rows) => `<div class="chs-list"><h3 class="chs-list-title">${title}</h3>${rows.join('')}</div>`;
  const parts = [];
  if (toMe.length) parts.push(section('Challenges to you', toMe.map(g => challengeRow(g, true))));
  if (sent.length) parts.push(section('Challenges you sent', sent.map(g => challengeRow(g, false))));
  if (live.length) parts.push(section('Games in progress', live.map(liveRow)));
  if (past.length) parts.push(section('Recent results', past.map(pastRow)));
  box.innerHTML = parts.length ? parts.join('') : '<div class="chs-empty">No challenges or games yet. Challenge someone above, or find a game.</div>';
  fillPeople(box);
  if (lobby && lobby.highlight) {
    const row = box.querySelector(`.chs-row[data-id="${cssEsc(lobby.highlight)}"]`);
    if (row) { row.classList.add('hl'); try { row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* fine */ } }
  }
}
const oppOf = g => (Array.isArray(g.players) ? g.players.find(p => p !== me()) : '') || '';
const smallBtn = (act, id, label, main) => `<button type="button" class="chs-btn chs-sm${main ? ' chs-main' : ''}" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
function row(g, opp, sub, btns) {
  return `<div class="chs-row" data-id="${esc(g.id)}">
    <button type="button" class="chs-row-av" data-act="profile" data-u="${esc(opp)}" data-av="${esc(opp)}" aria-label="Open ${esc(opp)}'s profile"></button>
    <div class="chs-row-main"><div class="chs-row-name" data-name="${esc(opp)}">${esc(opp)}</div><div class="chs-row-sub">${sub}</div></div>
    <div class="chs-row-btns">${btns}</div>
  </div>`;
}
function challengeRow(g, toMe) {
  const opp = toMe ? g.from : g.to;
  // g.color is the challenger's pieces
  const mine = g.color === 'random' ? '' : toMe ? (g.color === 'white' ? 'Black' : 'White') : (g.color === 'white' ? 'White' : 'Black');
  const sub = `${tcLabel(g.tc)}, ${g.rated !== false ? 'rated' : 'casual'}, ${mine ? `you're ${mine}` : 'random colors'}`;
  const btns = toMe ? smallBtn('accept', g.id, 'Accept', true) + smallBtn('decline', g.id, 'Decline') : smallBtn('cancel', g.id, 'Cancel');
  return row(g, opp || '', esc(sub) + betSpan(g), btns);
}
function liveRow(g) {
  const myTurn = ((g.moves || []).length % 2 ? g.black : g.white) === me();
  const sub = esc(`${tcLabel(g.tc)}, ${g.rated !== false ? 'rated' : 'casual'}`) + betSpan(g) + (myTurn ? ' <span class="chs-tag">Your turn</span>' : '');
  return row(g, oppOf(g), sub, smallBtn('open', g.id, 'Open', true));
}
function pastRow(g) {
  const side = g.white === me() ? 'w' : 'b', res = g.result;
  const won = res === (side === 'w' ? '1-0' : '0-1');
  const text = !res ? 'Called off' : res === '1/2-1/2' ? 'Draw' : won ? 'Won' : 'Lost';
  const cls = !res || res === '1/2-1/2' ? '' : won ? ' chs-won' : ' chs-lost';
  const dl = g.delta && Number.isFinite(Number(g.delta[side])) ? Number(g.delta[side]) : null;
  let orbs = '';
  if (betOf(g)) {
    const net = betNet(g, side);
    orbs = g.pot !== 'paid' || !staked(g, side) ? betSpan(g) : net > 0 ? `, <span class="chs-res chs-won">+${esc(fmtN(net))} Orbs</span>` : net < 0 ? `, <span class="chs-res chs-lost">-${esc(fmtN(-net))} Orbs</span>` : ', <span class="chs-bet">Bet back</span>';
  }
  const sub = `<span class="chs-res${cls}">${text}</span>${dl != null ? `, ${dl >= 0 ? '+' : ''}${dl}` : ''}, ${esc(tcLabel(g.tc))}${orbs}`;
  return row(g, oppOf(g), sub, smallBtn('view', g.id, 'View'));
}
function answerChallenge(action, id, btn) {
  if (!id) return;
  if (btn) btn.disabled = true;
  call(action, { id }).then(ans => {
    if (action === 'accept' && ans.data && ans.data.status === 'active') { sound('start'); openOnline(id, ans.data); return; }
    refreshLists();
  }).catch(err => { toast(err.message || 'That didn\'t work. Try again.', 'error'); refreshLists(); });
}
function sendChallenge(form) {
  const f = form.elements;
  const to = String(f.namedItem('to').value || '').trim().replace(/^@/, '');
  if (!to) { toast('Type a username first.', 'error'); return; }
  const rawBet = String(f.namedItem('bet').value || '').replace(/[,\s]/g, '');
  if (rawBet && !/^\d+$/.test(rawBet)) { toast('Bet a whole number of Orbs.', 'error'); return; }
  const bet = rawBet ? Number(rawBet) : 0;
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  call('challenge', { to, tc: Number(f.namedItem('tc').value) || 0, color: f.namedItem('color').value, rated: !!f.namedItem('rated').checked, bet })
    .then(() => { toast(`Challenge sent to ${to}${bet > 0 ? ` (${fmtN(bet)} Orbs bet)` : ''}.`); if (form.isConnected) f.namedItem('to').value = ''; refreshLists(); })
    .catch(err => toast(err.message || 'Couldn\'t send that challenge.', 'error'))
    .finally(() => { if (btn) btn.disabled = false; });
}

// =====================================================================================================================
// The game view (shared by Sapphire games and online games)
// =====================================================================================================================
// A game's moves with every position along the way, so any earlier move can be looked at again.
function newLine(fen) {
  const s = fromFen(fen);
  return { startFen: fen, states: [s], moves: [], ucis: [], sans: [], keys: [repKey(s)] };
}
function linePush(line, m, legal) {
  const s = line.states[line.states.length - 1];
  line.sans.push(san(s, m, legal || legalMoves(s)));
  const n = play(s, m);
  line.states.push(n);
  line.moves.push(m);
  line.ucis.push(uciOf(m));
  line.keys.push(repKey(n));
}
function lineTruncate(line, n) {
  line.states.length = n + 1; line.keys.length = n + 1;
  line.moves.length = n; line.ucis.length = n; line.sans.length = n;
}
function lineFrom(fen, ucis) {
  try {
    const line = newLine(fen || START_FEN);
    for (const u of ucis || []) {
      const s = line.states[line.states.length - 1], legal = legalMoves(s), m = findMove(s, String(u), legal);
      if (m == null) return null;
      linePush(line, m, legal);
    }
    return line;
  } catch { return null; }
}

const shownState = () => game.line.states[game.viewPly];
const liveState = () => game.line.states[game.line.states.length - 1];
const isLive = () => !!(game && game.line && game.viewPly === game.line.moves.length);
const isOver = g => !!g && (g.mode === 'bot' ? !!g.over : !!(g.doc && g.doc.status === 'over'));
const resultOf = g => (g.mode === 'bot' ? g.over && g.over.result : g.doc && g.doc.result) || null;
// Board square <-> where it's drawn (x, y from the top left). Your own color is always at the bottom.
const dispOf = sq => (game.myColor === 'b' ? [7 - (sq & 7), sq >> 4] : [sq & 7, 7 - (sq >> 4)]);
const sqAt = (x, y, color) => (color === 'b' ? y * 16 + (7 - x) : (7 - y) * 16 + x);

function liveLegal() {
  const g = game, s = liveState(), key = `${g.line.moves.length}:${s.hash}`;
  if (g.legalKey !== key) { g.legalKey = key; g.legal = legalMoves(s); }
  return g.legal;
}
// Can the player move a piece right now?
function canMove() {
  const g = game;
  if (!g || !ui || !g.line || botOn || promo || isOver(g) || !isLive()) return false;
  if (turnOf(liveState()) !== g.myColor) return false;
  if (g.mode === 'online') return !!(g.doc && g.doc.status === 'active' && !g.pending);
  return !g.searchFor;
}
function targetsOf(from) {
  const map = new Map();
  if (from < 0 || !canMove()) return map;
  for (const m of liveLegal()) {
    if (moveFrom(m) !== from) continue;
    const to = moveTo(m);
    if (!map.has(to)) map.set(to, []);
    map.get(to).push(m);
  }
  return map;
}

function gameHTML(color) {
  const nav = (v, label, icon) => `<button type="button" class="chs-navbtn" data-act="nav" data-v="${v}" aria-label="${label}" title="${label}">${icon}</button>`;
  const bar = '<button type="button" class="chs-pav" data-act="profile" disabled></button><div class="chs-pmeta"><div class="chs-pname"><span class="chs-pn"></span><span class="chs-pr"></span></div><div class="chs-caps"></div></div><div class="chs-clock" hidden></div>';
  let squares = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sq = sqAt(x, y, color), f = sq & 7, r = sq >> 4;
      let co = '';
      if (x === 0) co += `<span class="chs-co chs-co-r">${r + 1}</span>`;
      if (y === 7) co += `<span class="chs-co chs-co-f">${'abcdefgh'[f]}</span>`;
      squares += `<div class="chs-sq ${(f + r) % 2 ? 'l' : 'd'}" data-sq="${sq}">${co}</div>`;
    }
  }
  return `<div class="chs-game">
  <div class="chs-col">
    <div class="chs-pbar chs-pbar-top">${bar}</div>
    <div class="chs-evalbar" aria-hidden="true"><div class="chs-eval-w"></div><span class="chs-eval-lbl"></span></div>
    <div class="chs-board-wrap">
      <div class="chs-board">${squares}</div>
      <div class="chs-pieces"></div>
      <div class="chs-promo" data-act="promo-cancel" hidden></div>
      <div class="chs-result" role="dialog" aria-label="Game over" hidden></div>
    </div>
    <div class="chs-pbar chs-pbar-bot">${bar}</div>
  </div>
  <aside class="chs-side">
    <div class="chs-side-head">
      <button type="button" class="chs-iconbtn" data-act="lobby" aria-label="Back to the lobby" title="Back to the lobby">${ICON.back}</button>
      <div class="chs-side-title"></div>
      <button type="button" class="chs-iconbtn chs-gear" data-act="menu" aria-label="Settings" title="Settings" aria-haspopup="true" aria-expanded="false">${ICON.gear}</button>
      <div class="chs-menu" role="menu" hidden></div>
    </div>
    <div class="chs-status" aria-live="polite"></div>
    <div class="chs-banner" hidden></div>
    <div class="chs-moves"></div>
    <div class="chs-nav">${nav('first', 'First move', ICON.first)}${nav('prev', 'Back', ICON.prev)}${nav('next', 'Forward', ICON.next)}${nav('last', 'Last move', ICON.last)}</div>
    <div class="chs-actions-wrap"><div class="chs-actions"></div></div>
  </aside>
</div>`;
}

function buildGameView() {
  const g = game;
  view = 'game';
  root.innerHTML = gameHTML(g.myColor);
  if (stage) stage.scrollTop = 0;   // (the lobby may have been scrolled down)
  const q = s => root.querySelector(s);
  const barRefs = el => ({ el, av: el.querySelector('.chs-pav'), name: el.querySelector('.chs-pn'), rating: el.querySelector('.chs-pr'), caps: el.querySelector('.chs-caps'), clock: el.querySelector('.chs-clock'), capsHTML: '', clockText: '' });
  ui = {
    col: q('.chs-col'), wrap: q('.chs-board-wrap'), layer: q('.chs-pieces'), promo: q('.chs-promo'), result: q('.chs-result'),
    evalbar: q('.chs-evalbar'), evalW: q('.chs-eval-w'), evalLbl: q('.chs-eval-lbl'),
    top: barRefs(q('.chs-pbar-top')), bot: barRefs(q('.chs-pbar-bot')),
    title: q('.chs-side-title'), menu: q('.chs-menu'), gear: q('.chs-gear'), status: q('.chs-status'), banner: q('.chs-banner'),
    moves: q('.chs-moves'), nav: q('.chs-nav'), actions: q('.chs-actions'), actWrap: q('.chs-actions-wrap'),
    sqList: [...q('.chs-board').children],
    size: 0, hover: -1, noSlide: null, pop: null, popAnchor: null, menuOpen: false, evalOn: null, evalTimer: 0,
    statusText: null, bannerHTML: null, actionsHTML: null, movesKey: null, titleText: null,
  };
  for (const el of ui.sqList) { el._sq = Number(el.dataset.sq); el._base = el.className; }
  ui.evalbar.classList.toggle('flip', g.myColor === 'b');
  const w = ui.wrap;
  w.addEventListener('pointerdown', onDown);
  w.addEventListener('pointermove', onMove);
  w.addEventListener('pointerup', onUp);
  w.addEventListener('pointercancel', onCancel);
  w.addEventListener('lostpointercapture', onCancel);
  w.addEventListener('contextmenu', e => { e.preventDefault(); if (drag) cancelDrag(); if (sel >= 0) { sel = -1; drawHighlights(); } });
  pieces = new Map(); sel = -1; drag = null; promo = null;
  layout();
  syncPieces(shownState(), null, false);
  fillBars();
  drawAll();
}

// Leaves whatever game is on screen (it carries on: a Sapphire game stays saved, an online one on the server).
function leaveGame() {
  const g = game;
  if (g) {
    if (g.searchFor) { stopSearch(); g.searchFor = null; }
    if (g.unsub) { try { g.unsub(); } catch { /* gone */ } g.unsub = null; }
  }
  clearSet(gTimers);
  game = null; ui = null; pieces = new Map(); sel = -1; drag = null; promo = null;
}

// The board as big as fits: from the stage's real free space, a multiple of 8 px. On a computer the board and both
// player bars fit without scrolling; on a narrow screen the side panel goes under the board.
function layout() {
  if (!root || !stage || view !== 'game' || !ui) return;
  const cs = getComputedStyle(stage);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const W = Math.min(MAX_W, stage.clientWidth - padX), H = stage.clientHeight - padY;
  const ev = evalShown() ? EVAL_W + EVAL_GAP : 0;
  const maxW = Math.floor((isNarrow() ? W - ev : W - ev - SIDE_W - SIDE_GAP) / 8) * 8;
  let size = Math.floor(Math.min(maxW, H - 2 * (BAR_H + ROW_GAP) - 2) / 8) * 8;
  size = Math.max(size, Math.min(MIN_BOARD, maxW), 64);
  if (size !== ui.size) { ui.size = size; root.style.setProperty('--chs-board', `${size}px`); }
}

// ---------- pieces ----------
function place(p, sq) {
  const [x, y] = dispOf(sq), t = `translate(${x * 100}%, ${y * 100}%)`;
  if (ui && p.el === ui.noSlide) {   // a piece dropped by hand lands where it was let go, no slide
    p.el.style.transition = 'none';
    p.el.style.transform = t;
    void p.el.offsetWidth;
    p.el.style.transition = '';
  } else p.el.style.transform = t;
}
function makePiece(code, sq, fadeIn) {
  const el = document.createElement('div');
  el.className = fadeIn ? 'chs-pc enter' : 'chs-pc';
  el.dataset.p = code;
  const [x, y] = dispOf(sq);
  el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  ui.layer.appendChild(el);
  if (fadeIn) { void el.offsetWidth; el.classList.remove('enter'); }
  return { el, code };
}
function fadeOut(p) {
  const el = p.el;
  el.classList.add('gone');
  after(220, () => el.remove(), timers);
}
// Makes the pictures show position s. hint: the move that got here (or is being taken back), so the right piece
// slides (and a capture of the same kind of piece can't swap pictures); anything else is matched up afterwards.
function syncPieces(s, hint, animate) {
  if (!ui) return;
  const layer = ui.layer;
  if (!animate) layer.classList.add('chs-instant');
  if (hint) {
    for (const sq of hint.removes) { const p = pieces.get(sq); if (p) { fadeOut(p); pieces.delete(sq); } }
    const movers = hint.moves.map(([a, b, code]) => ({ p: pieces.get(a), a, b, code }));
    for (const mv of movers) if (mv.p) pieces.delete(mv.a);
    for (const { p, b, code } of movers) {
      if (!p) continue;
      const victim = pieces.get(b);
      if (victim && victim !== p) fadeOut(victim);
      pieces.set(b, p);
      if (code && code !== p.code) { p.code = code; p.el.dataset.p = code; }   // (a promotion swaps the picture)
      place(p, b);
    }
  }
  const next = new Map(), missing = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f, c = pieceAt(s, sq);
      if (!c) continue;
      const p = pieces.get(sq);
      if (p && p.code === c) { next.set(sq, p); pieces.delete(sq); } else missing.push([sq, c]);
    }
  }
  const spare = [...pieces.entries()].map(([sq, p]) => ({ sq, p }));
  for (const [sq, c] of missing) {
    let best = null, bd = Infinity;
    for (const sp of spare) if (sp.p && sp.p.code === c) { const d = sqDist(sp.sq, sq); if (d < bd) { bd = d; best = sp; } }
    if (best) { next.set(sq, best.p); place(best.p, sq); best.p = null; }
    else next.set(sq, makePiece(c, sq, animate));
  }
  for (const sp of spare) if (sp.p) fadeOut(sp.p);
  pieces = next;
  if (!animate) { void layer.offsetWidth; layer.classList.remove('chs-instant'); }
}
function fwdHint(s, m) {
  const from = moveFrom(m), to = moveTo(m), code = pieceAt(s, from), pr = movePromo(m);
  const hint = { removes: [], moves: [] };
  if (isEp(s, m)) hint.removes.push(to + (code.charAt(0) === 'w' ? -16 : 16));
  else if (pieceAt(s, to)) hint.removes.push(to);
  hint.moves.push([from, to, pr ? code.charAt(0) + ' PNBRQK'[pr] : code]);
  if (isCastle(m) && ROOK_HOP[to]) hint.moves.push([ROOK_HOP[to][0], ROOK_HOP[to][1], code.charAt(0) + 'R']);
  return hint;
}
// s: the position before m. The piece goes back (a promoted one as its pawn); what it took comes back afterwards.
function backHint(s, m) {
  const from = moveFrom(m), to = moveTo(m), code = pieceAt(s, from);
  const hint = { removes: [], moves: [[to, from, code]] };
  if (isCastle(m) && ROOK_HOP[to]) hint.moves.push([ROOK_HOP[to][1], ROOK_HOP[to][0], code.charAt(0) + 'R']);
  return hint;
}
function drawPosition(hint, animate) {
  if (!ui || !game) return;
  syncPieces(shownState(), hint, animate);
  drawHighlights();
}
// Shows the position after `ply` moves (looking back through the game).
function setView(ply) {
  const g = game;
  if (!g || !g.line || !ui) return;
  const n = g.line.moves.length;
  ply = Math.max(0, Math.min(n, Math.round(Number(ply)) || 0));
  if (ply === g.viewPly) return;
  const from = g.viewPly;
  let hint = null;
  if (ply === from + 1) hint = fwdHint(g.line.states[from], g.line.moves[from]);
  else if (ply === from - 1) hint = backHint(g.line.states[ply], g.line.moves[ply]);
  g.viewPly = ply;
  sel = -1;
  if (drag) cancelDrag();
  if (promo) closePromo(true);
  drawPosition(hint, true);
  if (ply === from + 1) { const m = g.line.moves[from]; sound(inCheck(g.line.states[ply]) ? 'check' : isCapture(m) ? 'capture' : 'move'); }
  renderMoves();
  drawBars(); drawNav(); drawStatus(); drawEval();
}
function nav(k) {
  const g = game;
  if (!g || !g.line || !ui) return;
  const n = g.line.moves.length;
  setView(k === 'first' ? 0 : k === 'prev' ? g.viewPly - 1 : k === 'next' ? g.viewPly + 1 : n);
}

// ---------- highlights ----------
function drawHighlights() {
  if (!ui || !game || !game.line) return;
  const g = game, s = shownState();
  const last = g.viewPly > 0 ? g.line.moves[g.viewPly - 1] : null;
  const lf = last == null ? -1 : moveFrom(last), lt = last == null ? -1 : moveTo(last);
  const chk = inCheck(s) ? s.kings[s.turn ? 1 : 0] : -1;
  const movable = canMove();
  const targets = movable && sel >= 0 && prefs.dots ? targetsOf(sel) : null;
  const can = movable ? new Set(liveLegal().map(moveFrom)) : null;
  for (const el of ui.sqList) {
    const sq = el._sq;
    let c = el._base;
    if (sq === lf || sq === lt) c += ' last';
    if (movable && sq === sel) c += ' sel';
    if (targets && targets.has(sq)) c += isCapture(targets.get(sq)[0]) ? ' ring' : ' dot';
    if (sq === chk) c += ' chk';
    if (can && can.has(sq)) c += ' can';
    if (sq === ui.hover) c += ' hov';
    if (el.className !== c) el.className = c;
  }
}

// ---------- moving pieces by hand: click a piece then a square, or drag it ----------
function sqFromPoint(x, y) {
  const r = ui.wrap.getBoundingClientRect();
  if (!r.width) return -1;
  const cx = Math.floor(((x - r.left) / r.width) * 8), cy = Math.floor(((y - r.top) / r.height) * 8);
  if (cx < 0 || cx > 7 || cy < 0 || cy > 7) return -1;
  return sqAt(cx, cy, game.myColor);
}
function onDown(e) {
  if (!ui || !game || !game.line) return;
  if (e.target.closest && e.target.closest('.chs-result, .chs-promo')) return;
  if (e.button === 2) { if (sel >= 0) { sel = -1; drawHighlights(); } return; }
  if (e.button !== 0 || drag) return;
  const sq = sqFromPoint(e.clientX, e.clientY);
  if (sq < 0) return;
  if (!canMove()) { if (sel >= 0) { sel = -1; drawHighlights(); } return; }
  if (sel >= 0 && sq !== sel && targetsOf(sel).has(sq)) { e.preventDefault(); tryMove(sel, sq, null); return; }
  const code = pieceAt(liveState(), sq);
  if (code && code.charAt(0) === game.myColor) {
    e.preventDefault();
    const wasSel = sel === sq;
    sel = sq;
    drawHighlights();
    drag = { id: e.pointerId, from: sq, p: pieces.get(sq) || null, x0: e.clientX, y0: e.clientY, moved: false, wasSel, touch: e.pointerType === 'touch' };
    try { ui.wrap.setPointerCapture(e.pointerId); } catch { /* fine */ }
    return;
  }
  if (sel >= 0) { sel = -1; drawHighlights(); }
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id || !ui) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (drag.touch ? 6 : 3)) return;
    drag.moved = true;
    if (drag.p) drag.p.el.classList.add('drag');
    ui.wrap.classList.add('dragging');
  }
  const r = ui.wrap.getBoundingClientRect(), half = r.width / 16;
  if (drag.p) drag.p.el.style.transform = `translate(${e.clientX - r.left - half}px, ${e.clientY - r.top - half}px) scale(1.12)`;
  const sq = sqFromPoint(e.clientX, e.clientY);
  const hov = sq >= 0 && sq !== drag.from && targetsOf(drag.from).has(sq) ? sq : -1;
  if (hov !== ui.hover) { ui.hover = hov; drawHighlights(); }
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id || !ui) return;
  const d = drag;
  drag = null;
  try { ui.wrap.releasePointerCapture(e.pointerId); } catch { /* fine */ }
  ui.wrap.classList.remove('dragging');
  ui.hover = -1;
  if (d.p) d.p.el.classList.remove('drag');
  if (!d.moved) {   // a click: clicking the selected piece again lets go of it
    if (d.wasSel) sel = -1;
    drawHighlights();
    return;
  }
  const sq = sqFromPoint(e.clientX, e.clientY);
  if (sq >= 0 && sq !== d.from && targetsOf(d.from).has(sq)) { tryMove(d.from, sq, d.p); return; }
  if (d.p && pieces.get(d.from) === d.p) place(d.p, d.from);   // dropped somewhere else: it slides back
  if (sq !== d.from) sel = -1;
  drawHighlights();
}
function onCancel(e) {
  if (!drag || (e && e.pointerId != null && e.pointerId !== drag.id)) return;
  cancelDrag();
}
function cancelDrag() {
  const d = drag;
  drag = null;
  if (!d || !ui) return;
  ui.wrap.classList.remove('dragging');
  ui.hover = -1;
  if (d.p) { d.p.el.classList.remove('drag'); if (pieces.get(d.from) === d.p) place(d.p, d.from); }
  drawHighlights();
}
function tryMove(from, to, dropped) {
  const list = targetsOf(from).get(to);
  if (!list || !list.length) { if (dropped && pieces.get(from) === dropped) place(dropped, from); return; }
  if (list.length > 1 || movePromo(list[0])) { openPromo(from, to, list, dropped); return; }
  commit(list[0], dropped);
}
function commit(m, dropped) {
  const g = game;
  if (!g || !ui) return;
  sel = -1;
  if (dropped) ui.noSlide = dropped.el;
  if (g.mode === 'bot') botMove(m, true);
  else onlineMove(m);
  if (ui) ui.noSlide = null;
}

// ---------- promotion picker ----------
function openPromo(from, to, list, dropped) {
  const g = game;
  promo = { from, to, list, dropped, at: Date.now() };
  if (dropped) { ui.noSlide = dropped.el; place(dropped, to); ui.noSlide = null; }
  const [x, y] = dispOf(to), top = y < 4;
  const order = top ? ['Q', 'N', 'R', 'B'] : ['B', 'R', 'N', 'Q'];
  ui.promo.innerHTML = `<div class="chs-promo-col" style="left:${x * 12.5}%;${top ? 'top:0' : 'bottom:0'}">${order.map(t =>
    `<button type="button" class="chs-promo-btn" data-act="promo" data-v="${t}" data-p="${g.myColor}${t}" aria-label="${PROMO_NAME[t]}" title="${PROMO_NAME[t]}"></button>`).join('')}</div>`;
  ui.promo.hidden = false;
  drawHighlights();
}
function closePromo(cancelled) {
  const pr = promo;
  promo = null;
  if (ui) { ui.promo.hidden = true; ui.promo.innerHTML = ''; }
  if (!cancelled || !ui) return;
  if (pr && pr.dropped && pieces.get(pr.from) === pr.dropped) place(pr.dropped, pr.from);
  sel = -1;
  drawHighlights();
}
function choosePromo(t) {
  const pr = promo;
  if (!pr) return;
  const m = pr.list.find(x => ' PNBRQK'[movePromo(x)] === t);
  closePromo(false);
  if (m != null && canMove() && liveLegal().includes(m)) commit(m, pr.dropped);
  else { if (pr.dropped && pieces.get(pr.from) === pr.dropped) place(pr.dropped, pr.from); drawHighlights(); }
}

// Puts move m at the end of the game and on the board (it slides), plays its sound, and says how the game stands.
function pushAndShow(m, byMe) {
  const g = game, before = liveState(), legal = liveLegal();
  const hint = fwdHint(before, m), ep = isEp(before, m), cap = isCapture(m);
  const atEnd = g.viewPly === g.line.moves.length;
  linePush(g.line, m, legal);
  g.viewPly = g.line.moves.length;
  sel = -1;
  hideResult();
  drawPosition(atEnd ? hint : null, true);
  const st = gameStatus(liveState(), g.line.keys);
  sound(st.check && !st.over ? 'check' : cap ? 'capture' : 'move');
  if (byMe && ep && !(g.mode === 'bot' && g.tookBack)) egg('holyhell');
  renderMoves();
  drawBars(); drawNav(); drawEval();
  return st;
}

// ---------- player bars ----------
function fillBars() {
  const g = game, u = ui, mine = g.myColor, opp = other(mine);
  const set = (bar, info) => {
    bar.name.textContent = info.name;
    bar.rating.textContent = info.rating != null ? ` (${info.rating})` : '';
    bar.av.innerHTML = info.av;
    if (info.user) { bar.av.dataset.u = info.user; bar.av.disabled = false; bar.av.title = `${info.name}'s profile`; }
    else { delete bar.av.dataset.u; bar.av.disabled = true; bar.av.removeAttribute('title'); }
  };
  const fill = (bar, user, rating) => {
    set(bar, { name: user, rating, av: '', user });
    person(user).then(p => { if (ui === u) set(bar, { name: p.name, rating: rating != null ? rating : p.rating, av: p.avatar(36), user }); });
  };
  if (g.mode === 'bot') {
    set(ui.top, { name: 'Sapphire', rating: g.elo, av: `<img class="chs-sapph-av" src="${esc(sapphireAvatar())}" alt="">`, user: '' });
    fill(ui.bot, me(), null);
  } else {
    const d = g.doc, r = d.ratings || {};
    fill(ui.top, g.oppUser, Number.isFinite(Number(r[opp])) && r[opp] != null ? Number(r[opp]) : null);
    fill(ui.bot, me(), Number.isFinite(Number(r[mine])) && r[mine] != null ? Number(r[mine]) : null);
  }
}
// Captured pieces (the other side's pieces that are gone, sorted by value) and "+N" for whoever is ahead.
function drawBars() {
  if (!ui || !game || !game.line) return;
  const s = shownState(), cnt = { w: { P: 0, N: 0, B: 0, R: 0, Q: 0 }, b: { P: 0, N: 0, B: 0, R: 0, Q: 0 } };
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const c = pieceAt(s, r * 16 + f); if (c && c.charAt(1) !== 'K') cnt[c.charAt(0)][c.charAt(1)]++; }
  const worth = side => Object.keys(VALUE).reduce((a, t) => a + VALUE[t] * cnt[side][t], 0);
  const diff = worth('w') - worth('b');
  const capsFor = side => {
    const theirs = cnt[other(side)], gone = {};
    let promoted = 0;   // (a promoted pawn shows up as an extra queen, rook...: it isn't a captured pawn)
    for (const t of ['N', 'B', 'R', 'Q']) { const d = START_COUNT[t] - theirs[t]; gone[t] = Math.max(0, d); if (d < 0) promoted -= d; }
    gone.P = Math.max(0, START_COUNT.P - theirs.P - promoted);
    let h = '';
    for (const t of ['P', 'N', 'B', 'R', 'Q']) if (gone[t]) h += `<span class="chs-capg">${`<span class="chs-cap" data-p="${other(side)}${t}"></span>`.repeat(gone[t])}</span>`;
    const adv = side === 'w' ? diff : -diff;
    if (adv > 0) h += `<span class="chs-adv">+${adv}</span>`;
    return h;
  };
  for (const [bar, side] of [[ui.top, other(game.myColor)], [ui.bot, game.myColor]]) {
    const h = capsFor(side);
    if (h !== bar.capsHTML) { bar.capsHTML = h; bar.caps.innerHTML = h; }
  }
  drawClocks();
}

// ---------- the side panel ----------
function drawAll() {
  if (!ui || !game || !game.line) return;
  drawTitle(); drawHighlights(); drawBars(); renderMoves(); drawNav(); drawStatus(); drawBanner(); drawActions(); drawEval();
}
function drawTitle() {
  const g = game;
  let t = '';
  if (g.mode === 'bot') t = `vs Sapphire (${g.elo})`;
  else if (g.doc) { const d = g.doc, rated = d.rated !== false; t = Number(d.tc) > 0 ? `${rated ? 'Rated' : 'Casual'} ${Number(d.tc)} min` : rated ? 'Rated, no clock' : 'Casual, no clock'; if (betOf(d)) t += `, ${betTxt(d)}`; }
  if (t !== ui.titleText) { ui.titleText = t; ui.title.textContent = t; }
}
function drawStatus() {
  if (!ui || !game || !game.line) return;
  const t = game.mode === 'bot' ? botStatus(game) : onlineStatus(game);
  if (t !== ui.statusText) { ui.statusText = t; ui.status.textContent = t; }
}
function botStatus(g) {
  if (g.over) return sentenceFor(g);
  if (!isLive()) return 'Looking at an earlier move';
  if (turnOf(liveState()) !== g.myColor) return 'Sapphire is thinking...';
  if (botOn) return 'BOT is thinking...';
  return inCheck(liveState()) ? 'Your turn. You\'re in check.' : 'Your turn';
}
function onlineStatus(g) {
  const d = g.doc;
  if (!d) return '';
  if (d.status === 'over') return sentenceFor(g);
  if (!isLive()) return 'Looking at an earlier move';
  const opp = g.oppName || g.oppUser || 'them';
  if (g.pending) return `Waiting for ${opp}`;
  const myTurn = turnOf(liveState()) === g.myColor;
  if (Number(d.tc) > 0 && (d.moves || []).length < 2) {
    const left = FIRST_MOVE_MS - (serverNow() - (Number(d.turnSince) || serverNow()));
    return myTurn ? `You have ${fmtCountdown(left)} to make your first move` : `${opp} has ${fmtCountdown(left)} to make their first move`;
  }
  if (myTurn) return inCheck(liveState()) ? 'Your turn. You\'re in check.' : 'Your turn';
  return `Waiting for ${opp}`;
}
function renderMoves() {
  if (!ui || !game || !game.line) return;
  const sans = game.line.sans, key = sans.join(' ');
  const changed = key !== ui.movesKey, mv = ui.moves, atEnd = mv.scrollHeight - mv.scrollTop - mv.clientHeight < 40;
  if (changed) {
    ui.movesKey = key;
    if (!sans.length) ui.moves.innerHTML = '<div class="chs-moves-empty">No moves yet</div>';
    else {
      let h = '';
      for (let i = 0; i < sans.length; i += 2) {
        h += `<div class="chs-mrow"><span class="chs-mnum">${i / 2 + 1}.</span><button type="button" class="chs-mv" data-act="mv" data-ply="${i + 1}">${esc(sans[i])}</button>`
          + (i + 1 < sans.length ? `<button type="button" class="chs-mv" data-act="mv" data-ply="${i + 2}">${esc(sans[i + 1])}</button>` : '<span></span>') + '</div>';
      }
      ui.moves.innerHTML = h;
    }
  }
  const old = ui.moves.querySelector('.chs-mv.on');
  const cur = game.viewPly > 0 ? ui.moves.querySelector(`.chs-mv[data-ply="${game.viewPly}"]`) : null;
  if (old && old !== cur) old.classList.remove('on');
  if (cur) cur.classList.add('on');
  if (isLive()) { if (changed && atEnd) ui.moves.scrollTop = ui.moves.scrollHeight; }   // a new move: follow it, unless they scrolled up
  else if (cur) {
    const box = ui.moves, top = cur.offsetTop, bottom = top + cur.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top - 6;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 6;
  }
}
function drawNav() {
  if (!ui || !game || !game.line) return;
  const n = game.line.moves.length, p = game.viewPly;
  for (const b of ui.nav.querySelectorAll('button')) b.disabled = b.dataset.v === 'first' || b.dataset.v === 'prev' ? p <= 0 : p >= n;
}
function drawBanner() {
  if (!ui || !game) return;
  const g = game;
  let h = '';
  if (g.mode === 'online' && g.doc) {
    const d = g.doc, opp = esc(g.oppName || g.oppUser);
    if (d.status === 'active' && d.drawOffer && d.drawOffer !== me()) {
      h = `<span class="chs-banner-text">${opp} offers a draw</span><span class="chs-banner-btns"><button type="button" class="chs-btn chs-sm chs-main" data-act="draw-accept">Accept</button><button type="button" class="chs-btn chs-sm" data-act="draw-decline">Decline</button></span>`;
    } else if (d.status === 'over' && g.offer) {
      h = `<span class="chs-banner-text">${opp} wants a rematch${betOf(g.offer) ? ` (${esc(betTxt(g.offer))})` : ''}</span><span class="chs-banner-btns"><button type="button" class="chs-btn chs-sm chs-main" data-act="rm-accept">Accept</button><button type="button" class="chs-btn chs-sm" data-act="rm-decline">Decline</button></span>`;
    } else if (d.status === 'over' && g.rematchSent) {
      h = `<span class="chs-banner-text">Rematch sent. Waiting for ${opp}.</span><span class="chs-banner-btns"><button type="button" class="chs-btn chs-sm" data-act="rm-cancel">Cancel</button></span>`;
    } else if (d.status === 'over' && g.rematchNo) {
      h = `<span class="chs-banner-text">${opp} said no to a rematch.</span>`;
    }
  }
  if (h !== ui.bannerHTML) { ui.bannerHTML = h; ui.banner.innerHTML = h; ui.banner.hidden = !h; }
}
function drawActions() {
  if (!ui || !game) return;
  const g = game;
  const b = (act, label, o = {}) => `<button type="button" class="chs-btn${o.main ? ' chs-main' : ''}" data-act="${act}"${o.off ? ' disabled' : ''}>${label}</button>`;
  let h = '';
  if (g.mode === 'bot') {
    h = b('undo', 'Undo', { off: !canUndo(g) }) + (g.over ? b('rematch', 'Rematch', { main: true }) : b('resign', 'Resign')) + b('newgame', 'New game');
  } else if (g.doc) {
    const d = g.doc;
    if (d.status === 'active') {
      const n = (d.moves || []).length, mine = d.drawOffer === me();
      h = b('draw', mine ? 'Draw offered' : 'Offer draw', { off: mine || n < 2 }) + (n < 2 ? b('abort', 'Abort') : b('resign', 'Resign'));
    } else {
      h = b('rematch', g.rematchSent ? 'Rematch sent' : 'Rematch', { main: true, off: !!g.rematchSent || !!g.rematchBusy }) + b('newgame', 'New game');
    }
  }
  if (h !== ui.actionsHTML) { ui.actionsHTML = h; ui.actions.innerHTML = h; }
}

// ---------- settings menu ----------
function menuHTML() {
  const opts = [];
  if (game && game.mode === 'bot') opts.push(['evalBar', 'Evaluation bar']);
  opts.push(['dots', 'Show legal moves'], ['sounds', 'Sounds']);
  return opts.map(([k, label]) => `<button type="button" class="chs-opt${prefs[k] ? ' on' : ''}" data-act="opt" data-k="${k}" role="menuitemcheckbox" aria-checked="${!!prefs[k]}"><span>${label}</span><span class="chs-switch" aria-hidden="true"></span></button>`).join('');
}
function toggleMenu() { if (ui && ui.menuOpen) closeMenu(); else openMenu(); }
function openMenu() {
  if (!ui) return;
  closePop();
  ui.menu.innerHTML = menuHTML();
  ui.menu.hidden = false;
  ui.menuOpen = true;
  ui.gear.setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  if (!ui || !ui.menuOpen) return;
  ui.menu.hidden = true;
  ui.menuOpen = false;
  ui.gear.setAttribute('aria-expanded', 'false');
}
function toggleOpt(k) {
  if (!(k in prefs) || typeof prefs[k] !== 'boolean') return;
  prefs[k] = !prefs[k];
  savePrefs();
  if (ui && ui.menuOpen) ui.menu.innerHTML = menuHTML();
  if (k === 'evalBar') drawEval();
  if (k === 'dots') drawHighlights();
}

// ---------- the confirm popover for Resign / Abort (never the browser's confirm) ----------
function openPop(kind, anchor) {
  if (!ui) return;
  closePop();
  closeMenu();
  const pop = document.createElement('div');
  pop.className = 'chs-pop';
  pop.setAttribute('role', 'dialog');
  const abort = kind === 'abort';
  pop.innerHTML = `<div class="chs-pop-q">${abort ? 'Abort this game?' : 'Resign this game?'}</div><div class="chs-pop-btns"><button type="button" class="chs-btn chs-sm chs-danger" data-act="pop-yes" data-k="${abort ? 'abort' : 'resign'}">${abort ? 'Abort' : 'Resign'}</button><button type="button" class="chs-btn chs-sm" data-act="pop-no">Keep playing</button></div>`;
  ui.actWrap.appendChild(pop);
  // centred over its button, kept inside the panel
  const wr = ui.actWrap.getBoundingClientRect(), br = anchor.getBoundingClientRect(), pw = pop.offsetWidth;
  pop.style.left = `${Math.max(0, Math.min(wr.width - pw, br.left - wr.left + br.width / 2 - pw / 2))}px`;
  ui.pop = pop;
  ui.popAnchor = anchor;
}
function closePop() {
  if (!ui || !ui.pop) return;
  ui.pop.remove();
  ui.pop = null;
  ui.popAnchor = null;
}

// ---------- the result card over the board ----------
function showResult({ kind, title, why, extra }) {
  if (!ui) return;
  ui.result.innerHTML = `<button type="button" class="chs-x" data-act="res-close" aria-label="Close" title="Close">${ICON.x}</button>
    <div class="chs-res-title chs-res-${kind}">${esc(title)}</div>
    <div class="chs-res-why">${esc(why)}</div>
    ${(extra || []).map(x => `<div class="chs-res-extra">${x}</div>`).join('')}
    <div class="chs-res-btns"><button type="button" class="chs-btn chs-main" data-act="rematch">Rematch</button><button type="button" class="chs-btn" data-act="newgame">New game</button></div>`;
  ui.result.hidden = false;
  ui.resultAt = Date.now();
}
function hideResult() {
  if (!ui || ui.result.hidden) return;
  ui.result.hidden = true;
  ui.result.innerHTML = '';
}

// How a game ended, as a sentence ("You" for the player).
function sentenceFor(g) {
  let result, reason, toMove;
  if (g.mode === 'bot') {
    if (!g.over) return '';
    ({ result, reason } = g.over);
    toMove = turnOf(liveState());
  } else {
    const d = g.doc;
    if (!d || d.status !== 'over') return '';
    result = d.result; reason = d.reason; toMove = (d.moves || []).length % 2 ? 'b' : 'w';
  }
  const name = side => (g.mode === 'bot' ? 'Sapphire' : g.oppName || g.oppUser || 'They');
  const lead = side => (side === g.myColor ? 'You' : name(side));
  const mid = side => (side === g.myColor ? 'you' : name(side));
  const win = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
  switch (reason) {
    case 'checkmate': return win ? `${lead(win)} won by checkmate.` : 'Checkmate.';
    case 'resign': return win ? `${lead(win)} won. ${lead(other(win))} resigned.` : 'Game over.';
    case 'timeout': return win ? `${lead(win)} won on time.` : `Draw. Time ran out, but ${mid(other(toMove))} can't checkmate.`;
    case 'stalemate': return 'Draw by stalemate.';
    case 'repetition': return 'Draw by repetition.';
    case 'fifty': return 'Draw by the 50-move rule.';
    case 'material': return 'Draw. Neither side can checkmate.';
    case 'agreement': return 'Draw by agreement.';
    case 'abort': return 'Game called off.';
    case 'gone': return win ? `${lead(win)} won. ${other(win) === g.myColor ? 'Your' : `${name(other(win))}'s`} account was deleted.` : 'Game over.';
    case 'length': return 'Draw. The game went too long.';
    default: return result === '1/2-1/2' ? 'Draw.' : win ? `${lead(win)} won.` : 'Game over.';
  }
}

// ---------- the evaluation bar ----------
// vs Sapphire it's on unless turned off in the menu; online it only shows once the game is over (no help mid-game).
function evalShown() {
  const g = game;
  if (!g || !g.line) return false;
  return g.mode === 'bot' ? prefs.evalBar : isOver(g);
}
const evalKey = (g, ply) => `${ply}:${g.line.states[ply].hash}`;
function drawEval() {
  if (!ui || !game || !game.line) return;
  const on = evalShown();
  if (on !== ui.evalOn) { ui.evalOn = on; ui.col.classList.toggle('chs-noeval', !on); layout(); }
  if (!on) return;
  cancel(ui.evalTimer);
  const g = game, ply = g.viewPly;
  const fixed = fixedEval(g, ply);
  if (fixed) { setBar(fixed.white, fixed.label); return; }
  const hit = g.evals.get(evalKey(g, ply));
  if (hit) { showEval(hit); return; }
  ui.evalTimer = after(120, () => { if (game === g && ui && g.viewPly === ply) requestEval(g, ply); });   // (debounced)
}
// A finished game's last position shows the result; checkmate or a draw by the rules shows that too.
function fixedEval(g, ply) {
  const of = r => (r === '1-0' ? { white: 1, label: '1-0' } : r === '0-1' ? { white: 0, label: '0-1' } : r === '1/2-1/2' ? { white: 0.5, label: '½-½' } : null);
  if (ply === g.line.moves.length && isOver(g)) { const f = of(resultOf(g)); if (f) return f; }
  const st = gameStatus(g.line.states[ply], g.line.keys.slice(0, ply + 1));
  return st.over ? of(st.result) : null;
}
function showEval(v) {
  if (v.whiteMate != null && v.whiteMate !== 0) { setBar(v.whiteMate > 0 ? 1 : 0, `M${Math.abs(v.whiteMate)}`); return; }
  const cp = Number(v.white) || 0, p = cp / 100, a = Math.abs(p);
  const label = (p >= 0.05 ? '+' : p <= -0.05 ? '-' : '') + (a >= 10 ? String(Math.round(a)) : a.toFixed(1));
  setBar(Math.max(0.04, Math.min(0.96, 1 / (1 + Math.exp(-cp / 300)))), label);
}
function setBar(white, label) {
  if (!ui) return;
  ui.evalW.style.height = `${(white * 100).toFixed(2)}%`;
  ui.evalLbl.textContent = label;
  const whiteAhead = white >= 0.5, atBottom = whiteAhead !== (game.myColor === 'b');   // (the end of the side ahead)
  ui.evalLbl.className = `chs-eval-lbl ${whiteAhead ? 'on-w' : 'on-b'} ${atBottom ? 'at-bottom' : 'at-top'}`;
}
function requestEval(g, ply) {
  const job = { g, ply, key: evalKey(g, ply), fen: g.line.startFen, moves: g.line.ucis.slice(0, ply) };
  if (ewJob) { ewNext = job; return; }   // (one search at a time: only the newest waiting one is kept)
  runEval(job);
}
function runEval(job) {
  if (!ew && !workersBroken) {
    try { ew = new Worker(WORKER_URL, { type: 'module' }); ew.onmessage = onEvalMsg; ew.onerror = onEvalErr; }
    catch { ew = null; workersBroken = true; }
  }
  if (!ew) {   // no workers here: a short look on the page itself
    ewJob = { id: 0, job };
    after(30, () => {
      ewJob = null;
      try {
        const r = replay(job.moves, job.fen), out = think(r.s, { depth: 64, timeMs: 150, history: r.hashes, evalOnly: true });
        gotEval(job, { white: whiteScore(r.s, out), whiteMate: whiteMate(r.s, out) });
      } catch { /* no evaluation this time */ }
      nextEval();
    }, timers);
    return;
  }
  ewJob = { id: ++reqSeq, job };
  ew.postMessage({ id: ewJob.id, fen: job.fen, moves: job.moves, mode: 'eval', timeMs: 400 });
}
function onEvalMsg(e) {
  const d = e.data || {};
  if (!ewJob || d.id !== ewJob.id) return;
  const { job } = ewJob;
  ewJob = null;
  if (!d.error) gotEval(job, d);
  nextEval();
}
function onEvalErr(e) {   // (the worker couldn't load, e.g. an old browser: work on the page from now on)
  if (e && e.preventDefault) e.preventDefault();
  workersBroken = true;
  const j = ewJob;
  ewJob = null;
  if (ew) { try { ew.terminate(); } catch { /* fine */ } ew = null; }
  if (j) runEval(j.job);
}
function nextEval() {
  const n = ewNext;
  ewNext = null;
  if (n && game === n.g && ui && n.g.viewPly === n.ply && n.g.line.states[n.ply] && evalKey(n.g, n.ply) === n.key && !n.g.evals.has(n.key)) runEval(n);
}
function gotEval(job, d) {
  const v = { white: Number(d.white) || 0, whiteMate: d.whiteMate == null ? null : Number(d.whiteMate) };
  job.g.evals.set(job.key, v);
  const g = job.g;
  if (game === g && ui && evalShown() && g.viewPly === job.ply && g.line.states[job.ply] && evalKey(g, job.ply) === job.key && !fixedEval(g, job.ply)) showEval(v);
}
function killEvalWorker() {
  if (ew) { try { ew.terminate(); } catch { /* fine */ } ew = null; }
  ewJob = null;
  ewNext = null;
}

// =====================================================================================================================
// Playing Sapphire
// =====================================================================================================================
function loadSaved() {
  const s = readJSON(saveKey());
  if (!s || !Array.isArray(s.moves) || (s.color !== 'w' && s.color !== 'b')) return null;
  return {
    fen: typeof s.fen === 'string' && s.fen ? s.fen : START_FEN, moves: s.moves.map(String).slice(0, 1200), elo: clampElo(s.elo), color: s.color,
    choice: COLORS.includes(s.choice) ? s.choice : s.color === 'w' ? 'white' : 'black', tookBack: !!s.tookBack,
  };
}
function saveBot() {
  const g = game;
  if (!g || g.mode !== 'bot' || g.over) return;
  writeJSON(saveKey(), { v: 1, fen: g.line.startFen, moves: g.line.ucis, elo: g.elo, color: g.myColor, choice: g.choice, tookBack: g.tookBack, at: Date.now() });
}
function continueSaved() {
  const sv = loadSaved();
  if (!sv) { showLobby(); return; }
  const line = lineFrom(sv.fen, sv.moves);
  if (!line || gameStatus(line.states[line.states.length - 1], line.keys).over) {
    removeKey(saveKey());
    toast('That saved game couldn\'t be opened, so it was cleared.', 'error');
    showLobby();
    return;
  }
  startBotGame(sv.elo, sv.choice, { line, color: sv.color, tookBack: sv.tookBack });
}
function startBotGame(elo, choice, resume) {
  if (!root) return;
  if (queue) stopQueue(true);
  leaveGame();
  elo = clampElo(elo);
  choice = COLORS.includes(choice) ? choice : 'white';
  const myColor = resume ? resume.color : choice === 'white' ? 'w' : choice === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
  const line = resume ? resume.line : newLine(START_FEN);
  if (!resume) removeKey(saveKey());   // (a new game replaces the saved one)
  game = { mode: 'bot', elo, choice, myColor, line, viewPly: line.moves.length, tookBack: !!(resume && resume.tookBack), over: null,
    searchFor: null, paid: false, egged: false, evals: new Map(), botTimer: 0, legal: null, legalKey: '' };
  buildGameView();
  nextBotTurn();
}
function nextBotTurn() {
  const g = game;
  if (!g || g.mode !== 'bot' || g.over || g.searchFor) return;
  if (turnOf(liveState()) !== g.myColor) sapphireTurn();
  else if (botOn) botTurn();
  drawStatus(); drawActions(); drawHighlights();
}
// A move in a Sapphire game, by the player (or their BOT) or by Sapphire.
function botMove(m, byMe) {
  const g = game;
  if (!g || g.mode !== 'bot' || g.over) return;
  const st = pushAndShow(m, byMe);
  if (st.over) { endBotGame(st.result, st.reason); return; }
  saveBot();
  nextBotTurn();
}
function sapphireTurn() {
  const g = game;
  if (!g || g.mode !== 'bot' || g.over || g.searchFor) return;
  const ply = g.line.moves.length, t0 = Date.now(), wait = 400 + Math.random() * 600;   // (never feels instant)
  g.searchFor = 'sapphire';
  const still = () => game === g && g.searchFor === 'sapphire' && !g.over && g.line.moves.length === ply;
  askMove({ fen: g.line.startFen, moves: g.line.ucis.slice(), mode: 'move', elo: g.elo }).then(ans => {
    if (!still()) return;
    after(Math.max(0, wait - (Date.now() - t0)), () => {
      if (!still()) return;
      g.searchFor = null;
      const s = liveState(), legal = liveLegal();
      const m = (ans && ans.move && findMove(s, ans.move, legal)) || legal[Math.floor(Math.random() * legal.length)];
      if (m != null) botMove(m, false);
    });
  }).catch(err => {
    if (err === CANCELLED || !still()) return;
    g.searchFor = null;
    // Something went wrong in the search: a quick move on the page keeps the game going.
    const s = liveState(), legal = liveLegal();
    let m;
    try { const r = think(s, { depth: 2, timeMs: 200, history: g.line.states.map(x => x.hash) }); m = r.move && findMove(s, r.move, legal); } catch { m = null; }
    if (m == null) m = legal[Math.floor(Math.random() * legal.length)];
    if (m != null) botMove(m, false);
  });
  drawStatus(); drawActions(); drawHighlights();
}
// The game BOT plays the player's side at full strength (Owner / Co-Owner only; script.js decides that).
function botTurn() {
  const g = game;
  if (!botOn || !g || g.mode !== 'bot' || g.over || g.searchFor || turnOf(liveState()) !== g.myColor) return;
  if (!isLive()) setView(g.line.moves.length);
  const ply = g.line.moves.length;
  g.searchFor = 'bot';
  const still = () => botOn && game === g && g.searchFor === 'bot' && !g.over && g.line.moves.length === ply;
  askMove({ fen: g.line.startFen, moves: g.line.ucis.slice(), mode: 'move', elo: 2500, timeMs: 700 }).then(ans => {
    if (!still()) return;
    after(150, () => {
      if (!still()) return;
      g.searchFor = null;
      const s = liveState(), legal = liveLegal();
      const m = (ans && ans.move && findMove(s, ans.move, legal)) || legal[0];
      if (m != null) botMove(m, true);
    });
  }).catch(() => { if (game === g && g.searchFor === 'bot') g.searchFor = null; });
  drawStatus();
}
function scheduleBotRematch(g) {
  cancel(g.botTimer);
  g.botTimer = after(2000, () => { if (botOn && game === g && g.over) startBotGame(g.elo, g.choice); });
}
function endBotGame(result, reason) {
  const g = game;
  if (!g || g.mode !== 'bot' || g.over) return;
  if (g.searchFor) { stopSearch(); g.searchFor = null; }
  g.over = { result, reason };
  removeKey(saveKey());
  closePop();
  if (promo) closePromo(true);
  const won = result === (g.myColor === 'w' ? '1-0' : '0-1'), draw = result === '1/2-1/2';
  const n = reward(g.elo), orbs = g.tookBack ? 0 : won ? n : draw ? Math.round(n / 3) : 0;
  if (orbs > 0 && !g.paid) { g.paid = true; try { api.pay(orbs); } catch { /* the payout failed: nothing to show */ } }
  if (won && !g.tookBack && !g.egged) { g.egged = true; egg('checkmatesapphire'); if (g.elo >= 2500) egg('grandmaster'); }
  after(160, () => sound('end'), timers);
  const extra = [];
  if (g.tookBack && (won || draw)) extra.push('No Orbs this time: you took a move back.');
  else if (g.tookBack) extra.push('You took a move back in this game.');
  else if (orbs > 0) extra.push(`<span class="orb-ic"></span><b>+${orbs}</b> Orbs`);
  showResult({ kind: won ? 'win' : draw ? 'draw' : 'loss', title: won ? 'You won' : draw ? 'Draw' : 'You lost', why: sentenceFor(g), extra });
  drawAll();
  if (botOn) scheduleBotRematch(g);
}
// Undo: takes back your last move and Sapphire's reply (or just your move while it's thinking). Any takeback means
// the game pays no Orbs and finds no eggs. A win stays a win, and resigning is final.
function canUndo(g) {
  if (!g || g.mode !== 'bot' || botOn) return false;
  if (g.over && (g.over.reason === 'resign' || g.over.result === (g.myColor === 'w' ? '1-0' : '0-1'))) return false;
  return g.line.moves.length >= (g.myColor === 'w' ? 1 : 2);
}
function undo() {
  const g = game;
  if (!canUndo(g)) return;
  if (promo) closePromo(true);   // (a promotion picked before the takeback would land on the wrong position)
  if (drag) cancelDrag();
  if (g.searchFor) { stopSearch(); g.searchFor = null; }
  cancel(g.botTimer);
  g.botTimer = 0;
  let n = g.line.moves.length, mine = false;
  while (n > 0) {
    n--;
    if (turnOf(g.line.states[n]) === g.myColor) mine = true;   // (move n was made from states[n])
    if (mine && turnOf(g.line.states[n]) === g.myColor) break;
  }
  if (!mine) return;
  const from = g.viewPly, oneBack = from === g.line.moves.length && n === from - 1;
  const hint = oneBack ? backHint(g.line.states[n], g.line.moves[n]) : null;
  lineTruncate(g.line, n);
  g.tookBack = true;
  g.over = null;
  g.viewPly = n;
  hideResult();
  sel = -1;
  drawPosition(hint, true);
  sound('move');
  saveBot();
  drawAll();
  nextBotTurn();
}
function resign() {
  const g = game;
  if (!g || isOver(g)) return;
  if (g.mode === 'bot') endBotGame(g.myColor === 'w' ? '0-1' : '1-0', 'resign');
  else onlineCall('resign');
}

// ---------- Sapphire's worker ----------
// One search at a time. A search that's no longer wanted (undo, new game, leaving) ends the worker; the next search
// starts a fresh one.
function askMove(payload) {
  return new Promise((resolve, reject) => {
    const job = { payload, resolve, reject, id: 0 };
    if (!mw && !workersBroken) {
      try { mw = new Worker(WORKER_URL, { type: 'module' }); mw.onmessage = onMoveMsg; mw.onerror = onMoveErr; }
      catch { mw = null; workersBroken = true; }
    }
    if (!mw) { thinkOnPage(job); return; }
    job.id = ++reqSeq;
    mwJob = job;
    mw.postMessage({ id: job.id, ...payload, seed: (Math.random() * 4294967296) >>> 0 });
  });
}
function onMoveMsg(e) {
  const d = e.data || {}, job = mwJob;
  if (!job || d.id !== job.id) return;
  mwJob = null;
  if (d.error) job.reject(new Error(d.error));
  else job.resolve(d);
}
function onMoveErr(e) {   // (the worker couldn't load: think on the page from now on)
  if (e && e.preventDefault) e.preventDefault();
  workersBroken = true;
  const job = mwJob;
  mwJob = null;
  killMoveWorker();
  if (job) thinkOnPage(job);
}
// Without workers Sapphire thinks on the page itself, for less time, so the board doesn't stall for long.
function thinkOnPage(job) {
  after(40, () => {
    try {
      const q = job.payload, r = replay(q.moves, q.fen), lv = sapphireLevel(q.elo);
      const out = think(r.s, { ...lv, timeMs: Math.min(lv.timeMs, Number(q.timeMs) || lv.timeMs, 700), history: r.hashes });
      job.resolve({ move: out.move, white: whiteScore(r.s, out), whiteMate: whiteMate(r.s, out) });
    } catch (err) { job.reject(err); }
  }, timers);
}
function stopSearch() {
  const job = mwJob;
  if (!job) return;
  mwJob = null;
  killMoveWorker();
  job.reject(CANCELLED);
}
function killMoveWorker() {
  if (mw) { try { mw.terminate(); } catch { /* fine */ } mw = null; }
}

// =====================================================================================================================
// Online games
// =====================================================================================================================
function openOnline(id, data) {
  if (!root || !id) return;
  if (queue) stopQueue(true);
  leaveGame();
  const g = { mode: 'online', id, doc: null, line: null, myColor: null, oppUser: '', oppName: '', viewPly: 0, pending: null,
    evals: new Map(), lastFlag: 0, seenActive: false, ended: false, unsub: null, legal: null, legalKey: '',
    offer: null, rematchSent: null, rematchBusy: false, rematchNo: false };
  game = g;
  view = 'game';
  root.innerHTML = '<div class="chs-loading"><span class="chs-spin" aria-hidden="true"></span><div>Loading the game...</div><button type="button" class="chs-btn" data-act="lobby">Back to the lobby</button></div>';
  if (data) applyDoc(data, 'answer');
  if (game !== g) return;   // (it was a challenge: the lobby is showing)
  try { g.unsub = api.listen(id, d => { if (game === g) applyDoc(d, 'listen'); }, () => {}); } catch { g.unsub = null; }
  api.getGame(id).then(d => { if (game === g) applyDoc(d, 'get'); }).catch(() => {
    if (game === g && !g.doc) { toast('That game couldn\'t be loaded.', 'error'); showLobby(); }
  });
  // In case live updates drop: look again every few seconds while the game is on.
  every(6000, () => {
    if (game !== g || !g.doc || g.doc.status !== 'active') return;
    api.getGame(id).then(d => { if (game === g) applyDoc(d, 'get'); }).catch(() => {});
  });
  every(100, () => { if (game === g) onlineTick(); });
}
// A copy of the game from the server (live update, poll or answer). New moves at the end slide in, anything else
// rebuilds; your own move that's still on its way is never rolled back because an older copy arrived.
function applyDoc(d, src, force) {
  const g = game;
  if (!g || g.mode !== 'online' || !root) return;
  if (!d) {
    if (src === 'get' && !g.doc) { toast('That game isn\'t there.', 'error'); showLobby(); }
    return;
  }
  if (d.id && d.id !== g.id) return;
  const myName = me();
  if (!Array.isArray(d.players) || !d.players.includes(myName)) {
    if (!g.doc) { toast('That game isn\'t yours.', 'error'); showLobby(); }
    return;
  }
  if (d.status === 'challenge') { if (!g.doc) showLobby({ highlight: g.id }); return; }
  if (d.status === 'declined' || d.status === 'cancelled') {
    if (!g.doc) { toast(d.status === 'declined' ? 'That challenge was turned down.' : 'That challenge was taken back.'); showLobby(); }
    return;
  }
  if (d.status !== 'active' && d.status !== 'over') return;
  const moves = Array.isArray(d.moves) ? d.moves.map(String) : [];
  const cur = g.doc;
  if (cur && !force) {
    const cn = Array.isArray(cur.moves) ? cur.moves.length : 0;
    if (moves.length < cn || (cur.status === 'over' && d.status !== 'over')) return;   // an older copy
  }
  g.doc = d;
  if (!g.line) {
    g.myColor = d.white === myName ? 'w' : 'b';
    g.oppUser = String((g.myColor === 'w' ? d.black : d.white) || '');
    g.oppName = g.oppUser;
    g.line = lineFrom(START_FEN, moves) || newLine(START_FEN);
    g.viewPly = g.line.moves.length;
    buildGameView();
    person(g.oppUser).then(p => { if (game === g && ui) { g.oppName = p.name; drawStatus(); drawBanner(); } });
  } else {
    if (g.pending) {
      if (moves[g.pending.ply] === g.pending.uci) g.pending = null;                        // it went in
      else if (moves.length > g.pending.ply || d.status !== 'active') g.pending = null;    // something else came first
    }
    if (!g.pending) syncLine(moves);
  }
  if (d.status === 'active') g.seenActive = true;
  if (d.status === 'over' && !g.ended) {
    g.ended = true;
    if (g.seenActive) onlineEnded();   // (a game opened after it ended shows no card, just the result line)
  }
  drawAll();
}
function syncLine(moves) {
  const g = game, local = g.line.ucis;
  let prefix = local.length <= moves.length;
  for (let i = 0; prefix && i < local.length; i++) if (local[i] !== moves[i]) prefix = false;
  if (!prefix) { rebuildLine(moves); return; }
  if (moves.length === local.length) return;
  const wasLive = isLive(), added = moves.length - local.length;
  let before = null, m = null;
  for (let i = local.length; i < moves.length; i++) {
    before = liveState();
    const legal = liveLegal();
    m = findMove(before, moves[i], legal);
    if (m == null) { rebuildLine(moves); return; }
    linePush(g.line, m, legal);
  }
  if (wasLive) {   // (someone looking back through the game stays where they are)
    g.viewPly = g.line.moves.length;
    sel = -1;
    if (drag) cancelDrag();
    if (promo) closePromo(true);
    drawPosition(added === 1 ? fwdHint(before, m) : null, true);
    sound(inCheck(liveState()) ? 'check' : isCapture(m) ? 'capture' : 'move');
  }
  renderMoves();
}
function rebuildLine(moves) {
  const g = game;
  g.line = lineFrom(START_FEN, moves) || newLine(START_FEN);
  g.viewPly = g.line.moves.length;
  sel = -1;
  if (drag) cancelDrag();
  if (promo) closePromo(true);
  drawPosition(null, true);
}
function onlineMove(m) {
  const g = game, d = g && g.doc;
  if (!d || d.status !== 'active' || g.pending) return;
  const ply = g.line.moves.length, uci = uciOf(m);
  g.pending = { uci, ply, left: clockLeft(g, g.myColor) };   // (shown at once; the server has the last word)
  pushAndShow(m, true);
  drawStatus(); drawActions(); drawHighlights();
  call('move', { id: g.id, uci, ply }).then(ans => {
    if (game === g && ans.data) applyDoc(ans.data, 'answer');
  }).catch(err => {
    if (game !== g) return;
    if (g.pending && g.pending.ply === ply) g.pending = null;
    toast(err.message || 'That move didn\'t go through.', 'error');
    if (g.doc) applyDoc(g.doc, 'local', true);   // back to the server's position
    api.getGame(g.id).then(x => { if (game === g && x) applyDoc(x, 'get'); }).catch(() => {});
  });
}
function onlineCall(action, body) {
  const g = game;
  if (!g || g.mode !== 'online' || !g.doc) return;
  call(action, { id: g.id, ...(body || {}) }).then(ans => { if (game === g && ans.data) applyDoc(ans.data, 'answer'); })
    .catch(err => {
      toast(err.message || 'That didn\'t work. Try again.', 'error');
      if (err.status === 409 && /Time ran out/i.test(err.message || '')) api.getGame(g.id).then(x => { if (game === g && x) applyDoc(x, 'get'); }).catch(() => {});   // (the game shows the timeout)
    });
}
function onlineEnded() {
  const g = game, d = g.doc;
  closePop();
  if (promo) closePromo(true);
  if (drag) cancelDrag();
  sel = -1;
  after(120, () => sound('end'), timers);
  const res = d.result, mine = g.myColor;
  const won = res === (mine === 'w' ? '1-0' : '0-1'), draw = res === '1/2-1/2';
  const extra = [];
  if (res && d.rated !== false && d.delta && d.ratings) {
    const before = Number(d.ratings[mine]) || 1200, dl = Number(d.delta[mine]) || 0, now = Math.max(100, before + dl);
    myRating = now;
    extra.push(`Rating <b>${now}</b> (${dl >= 0 ? '+' : ''}${dl})`);
  }
  if (betOf(d) && staked(d, mine)) {
    const net = betNet(d, mine);
    if (net > 0) extra.push(`<span class="orb-ic"></span><b>+${esc(fmtN(net))}</b> Orbs`);
    else if (net < 0) extra.push(`<b>-${esc(fmtN(-net))}</b> Orbs`);
    else extra.push(`Your ${esc(fmtN(betOf(d)))} Orbs came back.`);
  }
  if (won && betOf(d) >= 10000) egg('allin');
  showResult({ kind: !res ? 'abort' : won ? 'win' : draw ? 'draw' : 'loss', title: !res ? 'Game called off' : won ? 'You won' : draw ? 'Draw' : 'You lost',
    why: !res ? 'It ended before both sides moved, so it doesn\'t count.' : sentenceFor(g), extra });
}
// Time left for a side as of now. Nobody's clock runs before both sides have made their first move; after the game
// it's frozen where it ended.
function clockLeft(g, side) {
  const d = g.doc;
  if (!d || !(Number(d.tc) > 0) || !d.clock) return null;
  const base = Number(d.clock[side]) || 0, n = (d.moves || []).length, mover = n % 2 ? 'b' : 'w';
  if (n < 2 || side !== mover) return base;
  const since = Number(d.turnSince) || serverNow();
  if (d.status === 'over') return d.reason === 'timeout' ? 0 : Math.max(0, base - Math.max(0, (Number(d.endedAt) || serverNow()) - since - LAG_MS));
  if (g.pending) return g.pending.left != null ? g.pending.left : base;
  return Math.max(0, base - Math.max(0, serverNow() - since - LAG_MS));
}
function drawClocks() {
  const g = game;
  if (!ui || !g || g.mode !== 'online' || !g.doc) return;
  const d = g.doc, has = Number(d.tc) > 0 && !!d.clock, n = (d.moves || []).length;
  for (const [bar, side] of [[ui.top, other(g.myColor)], [ui.bot, g.myColor]]) {
    if (bar.clock.hidden === has) bar.clock.hidden = !has;
    if (!has) continue;
    const ms = clockLeft(g, side), t = fmtClock(ms);
    if (t !== bar.clockText) { bar.clockText = t; bar.clock.textContent = t; }
    const run = d.status === 'active' && !g.pending && n >= 2 && side === (n % 2 ? 'b' : 'w');
    bar.clock.classList.toggle('run', run);
    bar.clock.classList.toggle('low', ms < 20000);
  }
}
// Every 100 ms while an online game is open: clocks, the first-move countdown, and claiming a timeout when the side
// to move has run out (either player's page may claim it; the server decides).
function onlineTick() {
  const g = game;
  if (!g || !g.doc || !ui) return;
  drawClocks();
  drawStatus();
  const d = g.doc;
  if (d.status !== 'active' || g.pending || Date.now() - g.lastFlag < 2000) return;
  const now = serverNow(), n = (d.moves || []).length, since = Number(d.turnSince) || now;
  let up;
  if (!(Number(d.tc) > 0)) up = now - since > NO_CLOCK_MOVE_MS;
  else if (n < 2) up = now - since > FIRST_MOVE_MS + 250;
  else up = (Number(d.clock && d.clock[n % 2 ? 'b' : 'w']) || 0) - Math.max(0, now - since - LAG_MS) <= 0;
  if (!up) return;
  g.lastFlag = Date.now();
  call('flag', { id: g.id }).then(ans => { if (game === g && ans.data) applyDoc(ans.data, 'answer'); }).catch(() => {});
}
function rematch() {
  const g = game;
  if (!g) return;
  if (g.mode === 'bot') { startBotGame(g.elo, g.choice); return; }
  const d = g.doc;
  if (!d || g.rematchSent || g.rematchBusy || !g.oppUser) return;
  g.rematchBusy = true;
  drawActions();
  // the same clock and rated setting, colors swapped (color: the challenger's pieces)
  call('challenge', { to: g.oppUser, tc: Number(d.tc) || 0, color: g.myColor === 'w' ? 'black' : 'white', rated: d.rated !== false, bet: betOf(d) })
    .then(ans => {
      if (game !== g) return;
      g.rematchSent = ans.id ? String(ans.id) : 'sent';
      g.rematchNo = false;
      hideResult();
      toast(`Rematch sent to ${g.oppName || g.oppUser}.`);
    })
    .catch(err => toast(err.message || 'Couldn\'t send a rematch.', 'error'))
    .finally(() => { if (game === g) { g.rematchBusy = false; drawActions(); drawBanner(); } });
}
function acceptRematch() {
  const g = game, o = g && g.offer;
  if (!o) return;
  g.offer = null;
  drawBanner();
  call('accept', { id: o.id }).then(ans => {
    if (ans.data && ans.data.status === 'active') { sound('start'); openOnline(o.id, ans.data); }
  }).catch(err => {
    toast(err.message || 'Couldn\'t start the rematch.', 'error');
    if (game === g && !g.offer && err.status !== 404 && err.status !== 410) { g.offer = o; drawBanner(); }   // (the banner stays, so they can try again)
  });
}
function declineRematch() {
  const g = game, o = g && g.offer;
  if (!o) return;
  g.offer = null;
  drawBanner();
  call('decline', { id: o.id }).catch(() => {});
}
function cancelRematch() {
  const g = game;
  if (!g || !g.rematchSent) return;
  const id = g.rematchSent;
  g.rematchSent = null;
  drawBanner(); drawActions();
  if (id !== 'sent') call('cancel', { id }).catch(() => {});
}

// =====================================================================================================================
// Events
// =====================================================================================================================
function onClick(e) {
  if (!root) return;
  const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el || !root.contains(el) || el.disabled) return;
  const act = el.dataset.act;
  // (on phones the tap that opened the picker or the result card also clicks whatever is now under the finger)
  if ((act === 'promo' || act === 'promo-cancel') && promo && Date.now() - promo.at < 350) return;
  if (ui && ui.resultAt && Date.now() - ui.resultAt < 350 && el.closest('.chs-result')) return;
  if (promo && ['undo', 'nav', 'mv', 'newgame', 'lobby', 'resign', 'abort', 'pop-yes', 'rematch', 'draw', 'draw-accept'].includes(act)) closePromo(true);
  switch (act) {
    // lobby
    case 'color': if (COLORS.includes(el.dataset.v)) { prefs.color = el.dataset.v; savePrefs(); syncColors(); } break;
    case 'play': startBotGame(prefs.elo, prefs.color); break;
    case 'continue': continueSaved(); break;
    case 'tc': if (!queue && QUEUE_TCS.includes(Number(el.dataset.v))) { prefs.tc = Number(el.dataset.v); savePrefs(); syncPills(); } break;
    case 'bet': if (!queue && QUEUE_BETS.includes(Number(el.dataset.v))) { prefs.bet = Number(el.dataset.v); savePrefs(); syncBets(); } break;
    case 'find': startQueue(); break;
    case 'unqueue': stopQueue(true); break;
    case 'accept': case 'decline': case 'cancel': answerChallenge(act, el.dataset.id, el); break;
    case 'open': case 'view': if (el.dataset.id) openOnline(el.dataset.id); break;
    case 'profile': if (el.dataset.u) { try { api.openProfile(el.dataset.u); } catch { /* no profile card */ } } break;
    // game
    case 'lobby': case 'newgame': showLobby(); break;
    case 'menu': toggleMenu(); break;
    case 'opt': toggleOpt(el.dataset.k); break;
    case 'nav': nav(el.dataset.v); break;
    case 'mv': setView(Number(el.dataset.ply)); break;
    case 'undo': undo(); break;
    case 'resign': case 'abort': openPop(act, el); break;
    case 'pop-yes': { const k = el.dataset.k; closePop(); if (k === 'abort') onlineCall('abort'); else resign(); break; }
    case 'pop-no': closePop(); break;
    case 'draw': onlineCall('draw', { answer: 'offer' }); break;
    case 'draw-accept': onlineCall('draw', { answer: 'accept' }); break;
    case 'draw-decline': onlineCall('draw', { answer: 'decline' }); break;
    case 'rematch': rematch(); break;
    case 'res-close': hideResult(); break;
    case 'promo': choosePromo(el.dataset.v); break;
    case 'promo-cancel': closePromo(true); break;
    case 'rm-accept': acceptRematch(); break;
    case 'rm-decline': declineRematch(); break;
    case 'rm-cancel': cancelRematch(); break;
    default: break;
  }
}
function onInput(e) {
  const el = e.target;
  if (el && el.dataset && el.dataset.act === 'elo') { prefs.elo = clampElo(el.value); savePrefs(); syncElo(); }
}
function onSubmit(e) {
  const form = e.target;
  if (!form || !form.matches || !form.matches('form[data-form="challenge"]')) return;
  e.preventDefault();
  sendChallenge(form);
}
// Escape closes the promotion picker, the resign popover, the settings menu or the selection first (and the Games
// window stays open); with nothing to close it goes through and closes the window as usual.
function onEscape(e) {
  if (e.key !== 'Escape' || !root || !root.isConnected) return;
  if (document.querySelector('.modal-overlay[data-over-game]:not(.hidden)')) return;   // (a profile card over the game gets Escape first)
  let closed = true;
  if (promo) closePromo(true);
  else if (ui && ui.pop) closePop();
  else if (ui && ui.menuOpen) closeMenu();
  else if (ui && (sel >= 0 || drag)) { if (drag) cancelDrag(); sel = -1; drawHighlights(); }
  else closed = false;
  if (closed) { e.preventDefault(); e.stopPropagation(); }
}
// Left / Right / Home / End look through the game's moves.
function onKey(e) {
  if (!root || !root.isConnected || view !== 'game' || !ui || !game || !game.line) return;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && t.closest && t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
  const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last' }[e.key];
  if (!k) return;
  e.preventDefault();
  nav(k);
}
// A click anywhere else closes the settings menu and the popover.
function onDocDown(e) {
  if (!ui) return;
  const t = e.target;
  if (ui.menuOpen && !ui.menu.contains(t) && !ui.gear.contains(t)) closeMenu();
  if (ui.pop && !ui.pop.contains(t) && !(ui.popAnchor && ui.popAnchor.isConnected && ui.popAnchor.contains(t))) closePop();
}

// =====================================================================================================================
// Sounds: short, quiet clicks made with Web Audio (no sound files)
// =====================================================================================================================
function sound(kind) {
  if (!prefs.sounds || !kind) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') { const p = actx.resume(); if (p && p.catch) p.catch(() => {}); }
    const t = actx.currentTime + 0.01, out = actx.createGain();
    out.gain.value = 0.2;
    out.connect(actx.destination);
    if (kind === 'move') { tap(out, t, 1700, 0.5); thud(out, t, 340, 0.08, 0.45); }
    else if (kind === 'capture') { tap(out, t, 900, 0.8); thud(out, t, 210, 0.12, 0.6); }
    else if (kind === 'check') { tone(out, t, 740, 0.1, 0.3); tone(out, t + 0.08, 988, 0.14, 0.26); }
    else if (kind === 'end') { tone(out, t, 523, 0.32, 0.26); tone(out, t + 0.11, 659, 0.32, 0.24); tone(out, t + 0.22, 784, 0.5, 0.22); }
    else if (kind === 'start') { tone(out, t, 659, 0.16, 0.24); tone(out, t + 0.1, 880, 0.24, 0.22); }
  } catch { /* no sound this time */ }
}
// a burst of filtered noise: the click of a piece landing
function tap(out, t, freq, vol) {
  if (!noiseBuf) {
    const len = Math.floor(actx.sampleRate * 0.05);
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t); src.stop(t + 0.06);
}
// a soft low knock under the click
function thud(out, t, freq, dur, vol) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function tone(out, t, freq, dur, vol) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
