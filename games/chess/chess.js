// ============================================================
// Chess — the Frixion chess window.
//
// Two ways to play:
//   • Play Sapphire, the bot. The slider sets her Elo (500-2400).
//   • Queue for a live game. Matchmaking and moves use Supabase
//     Realtime Broadcast + Presence, so this needs no new tables and no
//     Realtime Database rules (the same approach as the Trip game).
//
// The board is drawn with the app's CSS variables (--accent, --bg-*,
// --text-*), so it changes with every Settings theme and every Shop theme.
// ============================================================

import {
  FILES, LEVELS, initialState, legalMoves, applyMove, gameStatus, moveToSan,
  findBestMove, findMove, idxToAlg, algToIdx, repetitionKey, toFen, uci, inCheck,
  findKing,
} from './engine.js?v=3';

const CSS_HREF = new URL('./chess.css?v=3', import.meta.url).href;
// The classic Cburnett chess set, the same pieces Wikipedia and Lichess show.
// They are unchanged SVG copies in ./pieces/; see pieces/ATTRIBUTION.txt (CC BY-SA 3.0).
const PIECE_BASE = new URL('./pieces/', import.meta.url);
const PIECE_SRC = {};
for (const c of ['w', 'b']) {
  for (const t of 'pnbrqk') PIECE_SRC[c + t] = new URL(`${c}${t.toUpperCase()}.svg?v=1`, PIECE_BASE).href;
}
const pieceSrcFor = (color, type) => PIECE_SRC[color + type] || '';
const pieceSrc = p => pieceSrcFor(colorOfPiece(p), p.toLowerCase());
const PIECE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const LEVEL_KEY = 'frx_chess_level';
const ELO_KEY = 'frx_chess_elo';

let G = null;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function injectCss() {
  if (document.querySelector('link[data-chess-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_HREF;
  link.dataset.chessCss = '1';
  document.head.append(link);
}

function readLevel() {
  try {
    const n = Number(localStorage.getItem(LEVEL_KEY));
    if (n >= 1 && n <= 10) return Math.round(n);
  } catch (_) {}
  return 3;
}

function levelInfo(n) {
  return LEVELS[Math.min(10, Math.max(1, Math.round(n))) - 1];
}

// The slider is a real Elo rating (500-1900). Sapphire's engine strength comes from the nearest level, but the
// number you pick and see is the Elo itself, so it reads the way chess players expect.
const ELO_MIN = 500, ELO_MAX = 1900, ELO_STEP = 50;
function clampElo(elo) {
  const n = Math.round(Number(elo) / ELO_STEP) * ELO_STEP;
  return Math.max(ELO_MIN, Math.min(ELO_MAX, Math.round(Number.isFinite(n) ? n : 800)));
}
function readElo() {
  try {
    const e = Number(localStorage.getItem(ELO_KEY));
    if (e >= ELO_MIN && e <= ELO_MAX) return clampElo(e);
  } catch (_) {}
  return levelInfo(readLevel()).elo;
}
function nearestLevelForElo(elo) {
  let best = 1, bestGap = Infinity;
  for (const L of LEVELS) {
    const gap = Math.abs(L.elo - elo);
    if (gap < bestGap) { bestGap = gap; best = L.level; }
  }
  return best;
}

function colorOfPiece(p) {
  return p ? (p === p.toUpperCase() ? 'w' : 'b') : '';
}

function hasOnline() {
  return !!(G && G.sb && typeof G.sb.channel === 'function');
}

export function open(stage, api = {}) {
  close();
  injectCss();
  const root = document.createElement('div');
  root.className = 'chess-app';
  stage.append(root);

  G = {
    stage, root, api,
    sb: api.sb || null,
    uid: String(api.uid || ''),
    name: api.name || 'You',
    toast: typeof api.toast === 'function' ? api.toast : () => {},
    mode: 'menu',
    level: nearestLevelForElo(readElo()),
    elo: readElo(),
    game: null,
    myColor: 'w',
    flip: false,
    selected: null,
    targets: [],
    last: null,
    history: [],
    uciHistory: [],
    reps: new Map(),
    ply: 0,
    over: false,
    resultText: '',
    thinking: false,
    pendingPromo: null,
    opponent: { uid: '', name: 'Opponent', present: false },
    roomId: null,
    roomChan: null,
    queueChan: null,
    roomTimer: 0,
    pairTimer: 0,
    leaveTimer: 0,
    stateTimer: 0,
    botTimer: 0,
    lastSyncAsk: 0,
    started: false,
  };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onInput);
  renderMenu();
}

export function close() {
  if (!G) return;
  const g = G;
  G = null;
  clearTimeout(g.botTimer);
  clearTimeout(g.pairTimer);
  clearTimeout(g.roomTimer);
  clearTimeout(g.leaveTimer);
  clearInterval(g.stateTimer);
  removeChannel(g.queueChan, g.sb);
  removeChannel(g.roomChan, g.sb);
  try { g.root.remove(); } catch (_) {}
}

// ---------- network cleanup ----------

function removeChannel(ch, sb = G && G.sb) {
  if (!ch || !sb) return;
  try { Promise.resolve(sb.removeChannel(ch)).catch(() => {}); } catch (_) {}
}

function stopTimers(...names) {
  for (const n of names) {
    if (n === 'stateTimer') { clearInterval(G.stateTimer); G.stateTimer = 0; }
    else { clearTimeout(G[n]); G[n] = 0; }
  }
}

function startStateTimer() {
  clearInterval(G.stateTimer);
  G.stateTimer = setInterval(() => {
    if (!G || G.mode !== 'online' || !G.game || G.over) return;
    sendState();
  }, 12000);
}

// ---------- menu ----------

function renderMenu() {
  if (!G) return;
  G.mode = 'menu';
  G.game = null;
  G.over = false;
  G.pendingPromo = null;
  G.selected = null;
  G.targets = [];
  const lv = { level: G.level, elo: clampElo(G.elo || levelInfo(G.level).elo) };
  const online = hasOnline();
  G.root.innerHTML = `
    <div class="chess-menu">
      <header class="chess-hero">
        <div class="chess-hero-mark" aria-hidden="true">♞</div>
        <div>
          <p class="chess-kicker">Frixion Games</p>
          <h1>Chess</h1>
          <p class="chess-lead">Play Sapphire, or queue for a live game with someone else.</p>
        </div>
      </header>
      <div class="chess-cards">
        <section class="chess-card">
          <div class="chess-card-body">
            <div class="chess-card-top">
              <span class="chess-card-ico bot" aria-hidden="true">S</span>
              <div class="chess-card-copy">
                <h2>Play Sapphire</h2>
                <p>The Frixion chess bot. Slide to set her strength.</p>
              </div>
            </div>
            <div class="chess-level-row">
              <span>Sapphire Elo</span>
              <b id="chess-level-label">${lv.elo} Elo</b>
            </div>
            <input class="chess-range" data-chess-level type="range" min="${ELO_MIN}" max="${ELO_MAX}" step="${ELO_STEP}" value="${lv.elo}"
              style="--fill:${((lv.elo - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100}%" aria-label="Sapphire Elo" aria-valuetext="${lv.elo} Elo">
            <div class="chess-range-marks"><span>500</span><span>1900</span></div>
          </div>
          <button type="button" class="chess-btn primary" data-chess-act="bot-start">Play vs Sapphire</button>
          <p class="chess-note">You play White. Sapphire answers in the same window.</p>
        </section>
        <section class="chess-card">
          <div class="chess-card-body">
            <div class="chess-card-top">
              <span class="chess-card-ico" aria-hidden="true">♟</span>
              <div class="chess-card-copy">
                <h2>Play online</h2>
                <p>Queue up and get matched with another person.</p>
              </div>
            </div>
            <div class="chess-online-info">
              <span class="chess-pill">Live</span>
              <span>Moves sync as you play. White moves first.</span>
            </div>
          </div>
          <button type="button" class="chess-btn primary" data-chess-act="online-start"${online ? '' : ' disabled'}>Find a game</button>
          <p class="chess-note">${online ? 'The queue matches two players. You can leave at any time.' : 'Online play needs a connection. Check your network and try again.'}</p>
        </section>
      </div>
      <p class="chess-theme-note">The board uses your theme colors. Classic pieces by <a href="https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces" target="_blank" rel="noopener">Cburnett</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>.</p>
    </div>`;
}

function onInput(ev) {
  if (!G) return;
  const range = ev.target.closest('[data-chess-level]');
  if (!range) return;
  const elo = clampElo(range.value);
  G.elo = elo;
  G.level = nearestLevelForElo(elo);
  try { localStorage.setItem(ELO_KEY, String(elo)); localStorage.setItem(LEVEL_KEY, String(G.level)); } catch (_) {}
  const label = G.root.querySelector('#chess-level-label');
  if (label) label.textContent = `${elo} Elo`;
  range.setAttribute('aria-valuetext', `${elo} Elo`);
  range.style.setProperty('--fill', `${((elo - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100}%`);
}

// ---------- bot game ----------

function startBotGame() {
  if (!G) return;
  stopTimers('botTimer', 'pairTimer', 'roomTimer', 'leaveTimer');
  clearInterval(G.stateTimer);
  G.stateTimer = 0;
  G.mode = 'bot';
  G.myColor = 'w';
  G.flip = false;
  G.opponent = { uid: '', name: 'Sapphire', present: true };
  G.thinking = false;
  G.over = false;
  G.resultText = '';
  newPosition();
  renderGame();
}

function newPosition() {
  G.game = initialState();
  G.history = [];
  G.uciHistory = [];
  G.last = null;
  G.reps = new Map([[repetitionKey(G.game), 1]]);
  G.ply = 0;
  G.selected = null;
  G.targets = [];
  G.pendingPromo = null;
  G.over = false;
  G.resultText = '';
}

function scheduleBot() {
  if (!G || G.mode !== 'bot' || G.over || !G.game || G.game.turn !== 'b') return;
  G.thinking = true;
  renderGame();
  clearTimeout(G.botTimer);
  G.botTimer = setTimeout(() => {
    if (!G || G.mode !== 'bot' || G.over) return;
    let move = null;
    try {
      move = findBestMove(G.game, G.level);
    } catch (err) {
      console.error('Sapphire could not move.', err);
    }
    if (!G || G.mode !== 'bot') return;
    G.thinking = false;
    if (!move || G.over) { renderGame(); return; }
    applyLocalMove(move);
    if (!G.over && G.game.turn === 'b') scheduleBot();
  }, 80);
}

// ---------- moving ----------

function applyLocalMove(move) {
  if (!G || !G.game) return;
  let san = '';
  try { san = moveToSan(G.game, move); } catch (_) {}
  G.game = applyMove(G.game, move);
  G.history.push(san);
  G.uciHistory.push(uci(move));
  G.last = { from: move.from, to: move.to };
  G.ply += 1;
  G.selected = null;
  G.targets = [];
  G.pendingPromo = null;
  const key = repetitionKey(G.game);
  const reps = (G.reps.get(key) || 0) + 1;
  G.reps.set(key, reps);
  const st = gameStatus(G.game, reps);
  if (st.over) {
    G.over = true;
    G.resultText = resultText(st);
    clearInterval(G.stateTimer);
    G.stateTimer = 0;
    clearTimeout(G.roomTimer);
    G.roomTimer = 0;
  }
  renderGame();
}

function resultText(st) {
  if (st.result === 'draw') {
    if (st.reason === 'stalemate') return 'Draw by stalemate.';
    if (st.reason === 'fifty') return 'Draw by the 50-move rule.';
    if (st.reason === 'repetition') return 'Draw by repetition.';
    return 'Draw by insufficient material.';
  }
  const you = G.mode === 'bot' ? 'w' : G.myColor;
  if (st.result === you) return 'You win by checkmate.';
  return G.mode === 'bot' ? 'Sapphire wins by checkmate.' : 'You lose by checkmate.';
}

function onSquare(i) {
  if (!G || !G.game || G.over || G.thinking || G.pendingPromo) return;
  if (G.mode === 'online' && G.game.turn !== G.myColor) return;

  const moves = G.targets.filter(m => m.to === i);
  if (G.selected != null && moves.length) {
    if (moves.some(m => m.promo)) {
      G.pendingPromo = { moves };
      renderGame();
    } else {
      playMove(moves[0]);
    }
    return;
  }

  const p = G.game.board[i];
  if (p && colorOfPiece(p) === G.game.turn) {
    G.selected = i;
    G.targets = legalMoves(G.game).filter(m => m.from === i);
    renderGame();
    return;
  }
  G.selected = null;
  G.targets = [];
  renderGame();
}

function playMove(move) {
  if (!G || !G.game || G.over) return;
  if (G.mode === 'online') {
    if (G.game.turn !== G.myColor) return;
    const prevPly = G.ply;
    applyLocalMove(move);
    const ch = G.roomChan;
    if (ch) {
      try {
        ch.send({
          type: 'broadcast',
          event: 'move',
          payload: { uid: G.uid, ply: prevPly, from: move.from, to: move.to, promo: move.promo || '' },
        }).catch(() => {});
      } catch (_) {}
    }
    sendState();   // a full history follows every move, so one lost move cannot freeze the game
    return;
  }
  applyLocalMove(move);
  if (!G.over) scheduleBot();
}

function choosePromo(kind) {
  if (!G || !G.pendingPromo) return;
  const move = G.pendingPromo.moves.find(m => m.promo === kind);
  G.pendingPromo = null;
  if (move) {
    playMove(move);
  } else {
    renderGame();
  }
}

// ---------- online ----------

function startQueue() {
  if (!G) return;
  if (!hasOnline()) {
    G.toast('Online chess needs a connection.', 'error');
    return;
  }
  leaveRoom();
  clearTimeout(G.pairTimer);
  G.mode = 'queue';
  G.game = null;
  G.over = false;
  G.started = false;
  G.opponent = { uid: '', name: 'Opponent', present: false };
  renderQueue();

  const sb = G.sb;
  const uid = G.uid;
  const ch = sb.channel('chess:queue:v1', {
    config: { presence: { key: uid }, broadcast: { self: false } },
  });
  G.queueChan = ch;

  ch.on('presence', { event: 'sync' }, () => {
    if (!G || G.queueChan !== ch || G.mode !== 'queue') return;
    schedulePair();
  })
    .on('broadcast', { event: 'invite' }, ({ payload }) => {
      if (!G || G.mode !== 'queue' || !payload) return;
      if (payload.to !== uid || !payload.room) return;
      if (Date.now() - (payload.t || 0) > 60000) return;
      joinRoom(payload.room, 'b', payload.name || 'Opponent', payload.from || '');
    })
    .subscribe(status => {
      if (!G || G.queueChan !== ch) return;
      if (status === 'SUBSCRIBED') {
        try { ch.track({ uid, name: G.name, joined: Date.now() }).catch(() => {}); } catch (_) {}
        schedulePair();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        if (G.mode === 'queue') G.toast('The chess queue could not connect. Try again.', 'error');
      }
    });
}

function schedulePair() {
  if (!G) return;
  clearTimeout(G.pairTimer);
  G.pairTimer = setTimeout(() => { tryPair().catch(() => {}); }, 500);
}

async function tryPair() {
  if (!G || G.mode !== 'queue' || !G.queueChan) return;
  const queue = G.queueChan;
  let state = {};
  try { state = queue.presenceState() || {}; } catch (_) {}
  const list = [{ uid: G.uid, name: G.name }];
  for (const [k, arr] of Object.entries(state)) {
    if (k === G.uid || !arr || !arr[0]) continue;
    list.push({ uid: k, name: arr[0].name || 'Player' });
  }
  list.sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  const at = list.findIndex(x => x.uid === G.uid);
  if (at < 0 || at % 2 !== 0) return;
  const opp = list[at + 1];
  if (!opp) return;
  const room = 'chess-' + [G.uid, opp.uid]
    .sort()
    .map(x => String(x).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20))
    .join('-') + '-' + Date.now().toString(36);
  const payload = { to: opp.uid, from: G.uid, name: G.name, room, t: Date.now() };
  // Wait for the invite to reach the channel before leaving the queue.
  try { await queue.send({ type: 'broadcast', event: 'invite', payload }); } catch (_) { return; }
  if (!G || G.mode !== 'queue' || G.queueChan !== queue) return;
  joinRoom(room, 'w', opp.name || 'Opponent', opp.uid);
}

function joinRoom(room, color, oppName, oppUid) {
  if (!G || !hasOnline()) return;
  const sb = G.sb;
  const uid = G.uid;
  const oldQueue = G.queueChan;
  G.queueChan = null;
  clearTimeout(G.pairTimer);
  G.pairTimer = 0;
  removeChannel(oldQueue, sb);

  leaveRoom();
  G.mode = 'online';
  G.myColor = color === 'b' ? 'b' : 'w';
  G.flip = G.myColor === 'b';
  G.roomId = room;
  G.started = false;
  G.over = false;
  G.resultText = '';
  G.thinking = false;
  G.game = null;
  G.opponent = { uid: oppUid || '', name: oppName || 'Opponent', present: false };
  renderWaiting();

  const ch = sb.channel('chess:room:' + room, {
    config: { presence: { key: uid }, broadcast: { self: false } },
  });
  G.roomChan = ch;

  ch.on('presence', { event: 'sync' }, () => onRoomPresence(ch))
    .on('broadcast', { event: 'move' }, ({ payload }) => onRemoteMove(ch, payload))
    .on('broadcast', { event: 'sync-req' }, ({ payload }) => {
      if (!G || G.roomChan !== ch || !G.game || !payload) return;
      if (payload.to && payload.to !== G.uid) return;
      if (G.opponent.uid && payload.uid !== G.opponent.uid) return;
      sendState(payload.from);
    })
    .on('broadcast', { event: 'state' }, ({ payload }) => onRemoteState(ch, payload))
    .on('broadcast', { event: 'resign' }, ({ payload }) => {
      if (!G || G.roomChan !== ch || !G.game || G.over) return;
      if (!payload || payload.uid === G.uid) return;
      if (G.opponent.uid && payload.uid !== G.opponent.uid) return;
      G.over = true;
      G.resultText = 'Your opponent resigned. You win.';
      clearInterval(G.stateTimer);
      G.stateTimer = 0;
      renderGame();
    })
    .subscribe(status => {
      if (!G || G.roomChan !== ch) return;
      if (status === 'SUBSCRIBED') {
        try { ch.track({ name: G.name, color: G.myColor }).catch(() => {}); } catch (_) {}
      }
    });

  G.roomTimer = setTimeout(() => {
    if (!G || G.roomChan !== ch || G.started) return;
    G.toast('No answer from the other player. Looking again…', 'warn');
    startQueue();
  }, 15000);
}

function onRoomPresence(ch) {
  if (!G || G.roomChan !== ch) return;
  let state = {};
  try { state = ch.presenceState() || {}; } catch (_) {}
  let count = 0, meta = null;
  for (const [k, arr] of Object.entries(state)) {
    if (k === G.uid || !arr || !arr[0]) continue;
    count += 1;
    meta = arr[0];
  }
  const was = G.opponent.present;
  G.opponent.present = count > 0;
  if (meta && meta.name) G.opponent.name = meta.name;

  if (G.game && !G.over) {
    if (count === 0) {
      if (!G.leaveTimer) {
        G.leaveTimer = setTimeout(() => {
          if (!G || G.roomChan !== ch || !G.game || G.over || G.opponent.present) return;
          G.over = true;
          G.resultText = 'Your opponent left. You win.';
          clearInterval(G.stateTimer);
          G.stateTimer = 0;
          renderGame();
        }, 5000);
      }
    } else if (G.leaveTimer) {
      clearTimeout(G.leaveTimer);
      G.leaveTimer = 0;
    }
  } else if (!G.game && count > 0) {
    beginOnlineGame();
    return;
  }
  if (was !== G.opponent.present) {
    if (G.game) renderGame();
    else if (G.mode === 'online') renderWaiting();
  }
}

function beginOnlineGame() {
  if (!G) return;
  clearTimeout(G.roomTimer);
  G.roomTimer = 0;
  G.started = true;
  newPosition();
  G.over = false;
  G.resultText = '';
  renderGame();
  startStateTimer();
  G.toast(`Game started. You are ${G.myColor === 'w' ? 'White' : 'Black'}.`, 'success');
}

function onRemoteMove(ch, payload) {
  if (!G || G.roomChan !== ch || !G.game || G.over || !payload) return;
  if (!payload.uid || payload.uid === G.uid) return;
  if (G.opponent.uid && payload.uid !== G.opponent.uid) return;
  if (G.game.turn === G.myColor) return;   // it is not the opponent's turn
  if (Number(payload.ply) !== G.ply) { requestSync(); return; }
  const move = findMove(G.game, Number(payload.from), Number(payload.to), String(payload.promo || ''));
  if (!move) { requestSync(); return; }
  applyLocalMove(move);
}

// Replay the move list from the start, so a state message can only ever
// describe a real, legal game.
function replayMoves(list) {
  let st = initialState();
  const sans = [];
  const reps = new Map([[repetitionKey(st), 1]]);
  let last = null;
  for (const u of list) {
    if (typeof u !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) return null;
    const from = algToIdx(u.slice(0, 2));
    const to = algToIdx(u.slice(2, 4));
    if (from == null || to == null) return null;
    const move = findMove(st, from, to, u.slice(4, 5));
    if (!move) return null;
    sans.push(moveToSan(st, move));
    st = applyMove(st, move);
    const key = repetitionKey(st);
    reps.set(key, (reps.get(key) || 0) + 1);
    last = { from, to };
  }
  return { st, sans, reps, last };
}

function onRemoteState(ch, payload) {
  if (!G || G.roomChan !== ch || !G.game || !payload || !payload.fen) return;
  if (payload.uid === G.uid) return;
  if (G.opponent.uid && payload.uid !== G.opponent.uid) return;
  if (payload.to && payload.to !== G.uid) return;
  if (!Array.isArray(payload.moves)) return;
  const replay = replayMoves(payload.moves);
  if (!replay) return;
  if (toFen(replay.st) !== String(payload.fen)) return;
  if (replay.sans.length < G.ply) return;
  for (let i = 0; i < G.ply; i++) {
    if (payload.moves[i] !== G.uciHistory[i]) return;   // not the same game we were already playing
  }
  if (toFen(replay.st) === toFen(G.game)) return;

  G.game = replay.st;
  G.ply = replay.sans.length;
  G.history = replay.sans;
  G.uciHistory = payload.moves.slice();
  G.reps = replay.reps;
  G.last = replay.last;
  G.selected = null;
  G.targets = [];
  G.pendingPromo = null;
  const st = gameStatus(G.game, G.reps.get(repetitionKey(G.game)) || 1);
  if (st.over) {
    G.over = true;
    G.resultText = resultText(st);
    clearInterval(G.stateTimer);
    G.stateTimer = 0;
  }
  renderGame();
}

function sendState(to) {
  if (!G || !G.game || !G.roomChan) return;
  try {
    G.roomChan.send({
      type: 'broadcast',
      event: 'state',
      payload: {
        uid: G.uid,
        to: to || undefined,
        ply: G.ply,
        fen: toFen(G.game),
        moves: G.uciHistory,
      },
    }).catch(() => {});
  } catch (_) {}
}

function requestSync() {
  if (!G || !G.roomChan || !G.game) return;
  const now = Date.now();
  if (now - G.lastSyncAsk < 2000) return;
  G.lastSyncAsk = now;
  try {
    G.roomChan.send({
      type: 'broadcast',
      event: 'sync-req',
      payload: { uid: G.uid, to: G.opponent.uid },
    }).catch(() => {});
  } catch (_) {}
}

function leaveRoom() {
  if (!G) return;
  stopTimers('roomTimer', 'leaveTimer');
  clearInterval(G.stateTimer);
  G.stateTimer = 0;
  const ch = G.roomChan;
  G.roomChan = null;
  removeChannel(ch);
  G.roomId = null;
  G.started = false;
  G.opponent.present = false;
}

function leaveOnline(backToMenu = true) {
  if (!G) return;
  const ch = G.roomChan;
  if (ch && G.game && !G.over) {
    try { ch.send({ type: 'broadcast', event: 'resign', payload: { uid: G.uid } }).catch(() => {}); } catch (_) {}
  }
  leaveRoom();
  clearTimeout(G.pairTimer);
  G.pairTimer = 0;
  const q = G.queueChan;
  G.queueChan = null;
  removeChannel(q);
  if (backToMenu) renderMenu();
}

// ---------- actions ----------

function onClick(ev) {
  if (!G) return;
  const actEl = ev.target.closest('[data-chess-act]');
  if (actEl) {
    const act = actEl.dataset.chessAct;
    if (act === 'bot-start') startBotGame();
    else if (act === 'online-start') startQueue();
    else if (act === 'queue-cancel') {
      if (G.mode === 'online') leaveOnline(true);
      else {
        clearTimeout(G.pairTimer);
        const q = G.queueChan;
        G.queueChan = null;
        removeChannel(q);
        renderMenu();
      }
    } else if (act === 'resign') renderResignMenu();
    else if (act === 'resign-confirm') doResign();
    else if (act === 'resign-cancel') renderGame();
    else if (act === 'again') startBotGame();
    else if (act === 'menu') {
      if (G.mode === 'online' && G.started && G.game && !G.over) {
        if (!window.confirm('Leave this game? It counts as a loss.')) return;
      }
      leaveOnline(true);
    } else if (act === 'promo-cancel') {
      G.pendingPromo = null;
      renderGame();
    }
    return;
  }
  const promoEl = ev.target.closest('[data-promo]');
  if (promoEl && G.pendingPromo) {
    choosePromo(promoEl.dataset.promo);
    return;
  }
  const sq = ev.target.closest('.chess-sq');
  if (sq) onSquare(Number(sq.dataset.i));
}

function renderResignMenu() {
  if (!G || !G.game || G.over) return;
  G.root.innerHTML = `
    <div class="chess-game">
      <div class="chess-game-head">
        <div>
          <p class="chess-kicker">${G.mode === 'bot' ? 'Practice' : 'Online'}</p>
          <h1>Chess</h1>
        </div>
        <button type="button" class="chess-btn ghost slim" data-chess-act="resign-cancel">Cancel</button>
      </div>
      <div class="chess-layout">
        <div class="chess-board-col">
          <div class="chess-board-frame">
            <div class="chess-board-players top">${playerCard({ name: G.mode === 'bot' ? 'Sapphire' : G.opponent.name, sub: G.mode === 'bot' ? `${clampElo(G.elo || levelInfo(G.level).elo)} Elo` : '', initial: (G.mode === 'bot' ? 'Sapphire' : G.opponent.name).slice(0, 1).toUpperCase() || '?', present: true, compact: true })}</div>
            <div class="chess-board" role="grid" aria-label="Chess board">${renderSquares()}</div>
            <div class="chess-board-players bottom">${playerCard({ name: G.name, sub: `You · ${G.myColor === 'w' ? 'White' : 'Black'}`, initial: G.name.slice(0, 1).toUpperCase() || '?', present: true, you: true, compact: true })}</div>
          </div>
          <div class="chess-status">Resign this game?</div>
        </div>
        <aside class="chess-side">
          <div class="chess-moves-wrap">
            <div class="chess-side-title">Moves</div>
            <div class="chess-moves" id="chess-moves">${movesHtml()}</div>
          </div>
          <div class="chess-actions">
            <button type="button" class="chess-btn danger" data-chess-act="resign-confirm">Resign</button>
            <button type="button" class="chess-btn ghost" data-chess-act="resign-cancel">Cancel</button>
          </div>
          <p class="chess-credit">Classic pieces by Cburnett · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></p>
        </aside>
      </div>
    </div>`;
}

function doResign() {
  if (!G || !G.game || G.over) return;
  if (G.mode === 'online' && G.roomChan) {
    try { G.roomChan.send({ type: 'broadcast', event: 'resign', payload: { uid: G.uid } }).catch(() => {}); } catch (_) {}
  }
  G.over = true;
  G.resultText = G.mode === 'bot' ? 'You resigned. Sapphire wins.' : 'You resigned.';
  clearInterval(G.stateTimer);
  G.stateTimer = 0;
  renderGame();
  // Leaving the room makes the loss survive even if the resign broadcast is dropped:
  // the other player then sees the normal "opponent left" win.
  if (G.mode === 'online' && G.started) {
    setTimeout(() => {
      if (!G || G.mode !== 'online' || !G.over) return;
      leaveRoom();
      renderGame();
    }, 600);
  }
}

// ---------- drawing ----------

function renderQueue() {
  if (!G) return;
  G.root.innerHTML = `
    <div class="chess-menu chess-center">
      <div class="chess-wait-card">
        <div class="chess-spinner" aria-hidden="true"></div>
        <h2>Finding an opponent…</h2>
        <p>Keep this window open. You will be matched with another player who is also waiting.</p>
        <button type="button" class="chess-btn ghost" data-chess-act="queue-cancel">Cancel</button>
      </div>
    </div>`;
}

function renderWaiting() {
  if (!G) return;
  G.root.innerHTML = `
    <div class="chess-menu chess-center">
      <div class="chess-wait-card">
        <div class="chess-spinner" aria-hidden="true"></div>
        <h2>Connecting to ${esc(G.opponent.name)}…</h2>
        <p>Your board will open as soon as the other player arrives.</p>
        <button type="button" class="chess-btn ghost" data-chess-act="queue-cancel">Cancel</button>
      </div>
    </div>`;
}

function playerCard(opts) {
  const dot = opts.present ? '<span class="chess-live" aria-label="Connected"></span>' : '<span class="chess-live off" aria-label="Waiting"></span>';
  return `<div class="chess-player${opts.you ? ' you' : ''}${opts.compact ? ' compact' : ''}">
    <span class="chess-avatar" aria-hidden="true">${esc(opts.initial)}</span>
    <span class="chess-player-copy"><b>${esc(opts.name)}</b><small>${esc(opts.sub)}</small></span>
    ${dot}
  </div>`;
}

function statusLine() {
  if (!G || !G.game) return '';
  if (G.over) return G.resultText;
  let text;
  if (G.mode === 'bot') {
    if (G.thinking) text = 'Sapphire is thinking…';
    else text = G.game.turn === 'w' ? 'Your move' : 'Sapphire to move';
  } else {
    text = G.game.turn === G.myColor ? 'Your move' : `${G.opponent.name} to move`;
  }
  if (inCheck(G.game, G.game.turn)) text += ' · Check';
  return text;
}

function renderGame() {
  if (!G || !G.game) { renderMenu(); return; }
  const whiteBottom = !G.flip;
  const targets = new Map();
  for (const m of G.targets) {
    targets.set(m.to, targets.has(m.to) ? true : !!(m.capture || m.ep));
  }
  const checkSq = inCheck(G.game, G.game.turn) ? findKing(G.game.board, G.game.turn) : -1;
  const myColor = G.mode === 'bot' ? 'w' : G.myColor;
  const oppColor = myColor === 'w' ? 'b' : 'w';
  const oppName = G.mode === 'bot' ? 'Sapphire' : G.opponent.name;
  const oppSub = G.mode === 'bot' ? `${clampElo(G.elo || levelInfo(G.level).elo)} Elo` : `${oppColor === 'w' ? 'White' : 'Black'}${G.opponent.present ? '' : ' · waiting'}`;

  const squares = renderSquares();
  const movesHtml = renderMoves();

  const promo = G.pendingPromo ? `
    <div class="chess-promo-backdrop">
      <div class="chess-promo-card" role="dialog" aria-label="Choose a promotion piece">
        <div class="chess-promo-title">Promote to</div>
        <div class="chess-promo-row">
          ${['q', 'r', 'b', 'n'].map(k => `<button type="button" class="chess-promo-btn" data-promo="${k}" aria-label="${PIECE_NAME[k]}"><img class="chess-piece-img" src="${pieceSrcFor(G.game.turn, k)}" alt="${PIECE_NAME[k]}"></button>`).join('')}
        </div>
        <button type="button" class="chess-btn ghost slim" data-chess-act="promo-cancel">Cancel</button>
      </div>
    </div>` : '';

  const resultActions = G.over
    ? `<div class="chess-result-actions">${G.mode === 'bot'
      ? '<button type="button" class="chess-btn primary" data-chess-act="again">Play again</button>'
      : '<button type="button" class="chess-btn primary" data-chess-act="online-start">Find another</button>'}
      <button type="button" class="chess-btn ghost" data-chess-act="menu">Menu</button></div>`
    : '';

  G.root.innerHTML = `<div class="chess-game">
    <div class="chess-game-head">
      <div>
        <p class="chess-kicker">${G.mode === 'bot' ? 'Practice' : 'Online'}</p>
        <h1>Chess</h1>
      </div>
      <button type="button" class="chess-btn ghost slim" data-chess-act="menu">Menu</button>
    </div>
    <div class="chess-layout">
      <div class="chess-board-col">
        <div class="chess-board-frame">
          <div class="chess-board-players top">${playerCard({ name: oppName, sub: oppSub, initial: oppName.slice(0, 1).toUpperCase() || '?', present: G.mode === 'bot' || G.opponent.present, compact: true })}</div>
          <div class="chess-board" role="grid" aria-label="Chess board">${squares}</div>
          <div class="chess-board-players bottom">${playerCard({ name: G.name, sub: `You · ${myColor === 'w' ? 'White' : 'Black'}`, initial: G.name.slice(0, 1).toUpperCase() || '?', present: true, you: true, compact: true })}</div>
          ${promo}
        </div>
        <div class="chess-status${G.over ? ' over' : ''}">${esc(statusLine())}</div>
      </div>
      <aside class="chess-side">
        <div class="chess-moves-wrap">
          <div class="chess-side-title">Moves</div>
          <div class="chess-moves" id="chess-moves">${movesHtml}</div>
        </div>
        ${G.over ? `<div class="chess-result">${esc(G.resultText)}</div>${resultActions}` : `
        <div class="chess-actions">
          <button type="button" class="chess-btn danger" data-chess-act="resign">Resign</button>
        </div>`}
        <p class="chess-credit">Classic pieces by Cburnett · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></p>
      </aside>
    </div>
  </div>`;

  const movesEl = G.root.querySelector('#chess-moves');
  if (movesEl) movesEl.scrollTop = movesEl.scrollHeight;
}

function renderSquares() {
  const whiteBottom = !G.flip;
  const targets = new Map();
  for (const m of G.targets) {
    targets.set(m.to, targets.has(m.to) ? true : !!(m.capture || m.ep));
  }
  const checkSq = inCheck(G.game, G.game.turn) ? findKing(G.game.board, G.game.turn) : -1;
  let squares = '';
  for (let vr = 0; vr < 8; vr++) {
    for (let vf = 0; vf < 8; vf++) {
      const r = whiteBottom ? vr : 7 - vr;
      const f = whiteBottom ? vf : 7 - vf;
      const i = r * 8 + f;
      const piece = G.game.board[i];
      const light = (r + f) % 2 === 0;
      const cls = ['chess-sq', light ? 'light' : 'dark'];
      if (G.selected === i) cls.push('sel');
      if (G.last && (G.last.from === i || G.last.to === i)) cls.push('last');
      if (targets.has(i)) cls.push(targets.get(i) ? 'target-cap' : 'target');
      if (checkSq === i) cls.push('check');
      const label = piece
        ? `${PIECE_NAME[piece.toLowerCase()]} on ${idxToAlg(i)}`
        : idxToAlg(i);
      let coord = '';
      if (vf === 0) coord += `<span class="chess-coord chess-coord-rank">${whiteBottom ? 8 - vr : vr + 1}</span>`;
      if (vr === 7) coord += `<span class="chess-coord chess-coord-file">${whiteBottom ? FILES[vf] : FILES[7 - vf]}</span>`;
      squares += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="${label}">${
        piece ? `<span class="chess-piece"><img class="chess-piece-img" src="${pieceSrc(piece)}" alt="" draggable="false"></span>` : ''
      }${coord}</button>`;
    }
  }
  return squares;
}

function renderMoves() {
  if (!G.history.length) return '<div class="chess-moves-empty">No moves yet.</div>';
  let out = '';
  for (let i = 0; i < G.history.length; i += 2) {
    out += `<div class="chess-move-row"><span class="chess-move-no">${i / 2 + 1}.</span><span>${esc(G.history[i] || '')}</span><span>${esc(G.history[i + 1] || '')}</span></div>`;
  }
  return out;
}
