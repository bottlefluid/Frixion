// ============================================================
// Chess rules + Sapphire, the Frixion chess bot.
//
// No DOM here: the board, the move rules and the search are plain
// JavaScript, so they can be tested on their own (scripts/.chess-check.mjs)
// and the same code runs in the Chess window.
//
// Sapphire searches with iterative deepening, alpha-beta and a small
// quiescence step. The difficulty slider changes how deep she looks, how
// long she thinks, how wide a range of moves she will pick from, and how
// often she plays a random move on purpose at the lowest levels.
// ============================================================

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const FILES = 'abcdefgh';

const MATE = 100000;

export const LEVELS = [
  { level: 1,  name: 'First Steps',  depth: 1, ms: 90,   window: 1000, blunder: 0.45 },
  { level: 2,  name: 'Beginner',     depth: 1, ms: 120,  window: 800,  blunder: 0.35 },
  { level: 3,  name: 'Casual',       depth: 2, ms: 160,  window: 600,  blunder: 0.24 },
  { level: 4,  name: 'Learner',      depth: 2, ms: 220,  window: 450,  blunder: 0.14 },
  { level: 5,  name: 'Club Player',  depth: 3, ms: 300,  window: 320,  blunder: 0.07 },
  { level: 6,  name: 'Sharp',        depth: 3, ms: 400,  window: 220,  blunder: 0.03 },
  { level: 7,  name: 'Expert',       depth: 4, ms: 500,  window: 140,  blunder: 0 },
  { level: 8,  name: 'Master',       depth: 4, ms: 700,  window: 70,   blunder: 0 },
  { level: 9,  name: 'Grandmaster',  depth: 5, ms: 900,  window: 25,   blunder: 0 },
  { level: 10, name: 'Sapphire',     depth: 6, ms: 1300, window: 0,    blunder: 0 },
];

// ---------- board helpers ----------

const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

const PST = {
  p: [
      0,  0,  0,  0,  0,  0,  0,  0,
     50, 50, 50, 50, 50, 50, 50, 50,
     10, 10, 20, 30, 30, 20, 10, 10,
      5,  5, 10, 25, 25, 10,  5,  5,
      0,  0,  0, 20, 20,  0,  0,  0,
      5, -5,-10,  0,  0,-10, -5,  5,
      5, 10, 10,-20,-20, 10, 10,  5,
      0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
      0,  0,  0,  0,  0,  0,  0,  0,
      5, 10, 10, 10, 10, 10, 10,  5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
};
const KING_END = [
  -50,-40,-30,-20,-20,-30,-40,-50,
  -30,-20,-10,  0,  0,-10,-20,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-30,  0,  0,  0,  0,-30,-30,
  -50,-30,-30,-30,-30,-30,-30,-50,
];

const KNIGHT_STEPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING_STEPS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

const colorOf = p => (p ? (p === p.toUpperCase() ? 'w' : 'b') : '');
const isWhite = p => !!p && p === p.toUpperCase();
const other = c => (c === 'w' ? 'b' : 'w');
const onBoard = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

export function idxToAlg(i) {
  if (!Number.isInteger(i) || i < 0 || i > 63) return '';
  return FILES[i & 7] + String(8 - (i >> 3));
}

export function algToIdx(a) {
  const m = /^([a-h])([1-8])$/.exec(String(a || '').toLowerCase());
  if (!m) return null;
  return (8 - Number(m[2])) * 8 + FILES.indexOf(m[1]);
}

export function parseFen(fen) {
  const parts = String(fen || '').trim().split(/\s+/);
  if (parts.length < 4) throw new Error('Bad FEN');
  const board = new Array(64).fill('');
  let i = 0;
  for (const ch of parts[0]) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') i += Number(ch);
    else if (/[pnbrqkPNBRQK]/.test(ch)) board[i++] = ch;
    else throw new Error('Bad FEN');
  }
  if (i !== 64) throw new Error('Bad FEN');
  const castling = { K: false, Q: false, k: false, q: false };
  if (parts[2] !== '-') {
    for (const c of parts[2]) {
      if (!(c in castling)) throw new Error('Bad FEN');
      castling[c] = true;
    }
  }
  let ep = null;
  if (parts[3] !== '-') {
    ep = algToIdx(parts[3]);
    if (ep == null) throw new Error('Bad FEN');
  }
  return {
    board,
    turn: parts[1] === 'b' ? 'b' : 'w',
    castling,
    ep,
    half: Math.max(0, Number(parts[4]) || 0),
    full: Math.max(1, Number(parts[5]) || 1),
  };
}

export function toFen(st) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = st.board[r * 8 + f];
      if (!p) { empty++; continue; }
      if (empty) { out += empty; empty = 0; }
      out += p;
    }
    if (empty) out += empty;
    if (r < 7) out += '/';
  }
  const rights = ['K', 'Q', 'k', 'q'].filter(c => st.castling[c]).join('') || '-';
  return `${out} ${st.turn} ${rights} ${st.ep == null ? '-' : idxToAlg(st.ep)} ${st.half} ${st.full}`;
}

export function initialState() {
  return parseFen(START_FEN);
}

export function findKing(board, color) {
  const k = color === 'w' ? 'K' : 'k';
  for (let i = 0; i < 64; i++) if (board[i] === k) return i;
  return -1;
}

export function isAttacked(board, idx, by) {
  const r = idx >> 3, f = idx & 7;
  // pawns
  const pr = r + (by === 'w' ? 1 : -1);
  for (const df of [-1, 1]) {
    const ff = f + df;
    if (onBoard(pr, ff) && board[pr * 8 + ff] === (by === 'w' ? 'P' : 'p')) return true;
  }
  // knights
  for (const [dr, df] of KNIGHT_STEPS) {
    const rr = r + dr, ff = f + df;
    if (onBoard(rr, ff) && board[rr * 8 + ff] === (by === 'w' ? 'N' : 'n')) return true;
  }
  // king
  for (const [dr, df] of KING_STEPS) {
    const rr = r + dr, ff = f + df;
    if (onBoard(rr, ff) && board[rr * 8 + ff] === (by === 'w' ? 'K' : 'k')) return true;
  }
  // sliders
  for (const dirs of [ROOK_DIRS, BISHOP_DIRS]) {
    for (const [dr, df] of dirs) {
      let rr = r + dr, ff = f + df;
      while (onBoard(rr, ff)) {
        const p = board[rr * 8 + ff];
        if (p) {
          const c = colorOf(p);
          const t = p.toLowerCase();
          if (c === by) {
            if (dirs === ROOK_DIRS && (t === 'r' || t === 'q')) return true;
            if (dirs === BISHOP_DIRS && (t === 'b' || t === 'q')) return true;
          }
          break;
        }
        rr += dr; ff += df;
      }
    }
  }
  return false;
}

export function inCheck(st, color = st.turn) {
  const k = findKing(st.board, color);
  return k >= 0 && isAttacked(st.board, k, other(color));
}

function pushPawnMove(out, st, from, to, extra = {}) {
  const p = st.board[from];
  const rank = to >> 3;
  const promo = (p === 'P' && rank === 0) || (p === 'p' && rank === 7);
  if (promo) {
    for (const q of ['q', 'r', 'b', 'n']) out.push({ from, to, promo: q, capture: st.board[to] || '', ...extra });
  } else {
    out.push({ from, to, promo: '', capture: st.board[to] || '', ...extra });
  }
}

export function pseudoMoves(st) {
  const out = [];
  const b = st.board;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || colorOf(p) !== st.turn) continue;
    const r = i >> 3, f = i & 7;
    const t = p.toLowerCase();

    if (t === 'p') {
      const dir = st.turn === 'w' ? -8 : 8;
      const startRank = st.turn === 'w' ? 6 : 1;
      const one = i + dir;
      if (onBoard(r + (dir >> 3), f) && !b[one]) {
        pushPawnMove(out, st, i, one);
        const two = i + dir * 2;
        if (r === startRank && !b[two]) out.push({ from: i, to: two, promo: '', capture: '' });
      }
      for (const df of [-1, 1]) {
        const ff = f + df, rr = r + (dir >> 3);
        if (!onBoard(rr, ff)) continue;
        const j = rr * 8 + ff;
        if (b[j] && colorOf(b[j]) !== st.turn) pushPawnMove(out, st, i, j);
        else if (!b[j] && j === st.ep) out.push({ from: i, to: j, promo: '', capture: st.turn === 'w' ? 'p' : 'P', ep: true });
      }
    } else if (t === 'n') {
      for (const [dr, df] of KNIGHT_STEPS) {
        const rr = r + dr, ff = f + df;
        if (!onBoard(rr, ff)) continue;
        const j = rr * 8 + ff;
        if (b[j] && colorOf(b[j]) === st.turn) continue;
        out.push({ from: i, to: j, promo: '', capture: b[j] || '' });
      }
    } else if (t === 'k') {
      for (const [dr, df] of KING_STEPS) {
        const rr = r + dr, ff = f + df;
        if (!onBoard(rr, ff)) continue;
        const j = rr * 8 + ff;
        if (b[j] && colorOf(b[j]) === st.turn) continue;
        out.push({ from: i, to: j, promo: '', capture: b[j] || '' });
      }
      // castling: the king may not start, pass through, or land on an attacked square
      const them = other(st.turn);
      if (st.turn === 'w' && i === 60) {
        if (st.castling.K && !b[61] && !b[62] && b[63] === 'R' &&
            !isAttacked(b, 60, them) && !isAttacked(b, 61, them) && !isAttacked(b, 62, them)) {
          out.push({ from: 60, to: 62, promo: '', capture: '', castle: 'K' });
        }
        if (st.castling.Q && !b[59] && !b[58] && !b[57] && b[56] === 'R' &&
            !isAttacked(b, 60, them) && !isAttacked(b, 59, them) && !isAttacked(b, 58, them)) {
          out.push({ from: 60, to: 58, promo: '', capture: '', castle: 'Q' });
        }
      } else if (st.turn === 'b' && i === 4) {
        if (st.castling.k && !b[5] && !b[6] && b[7] === 'r' &&
            !isAttacked(b, 4, them) && !isAttacked(b, 5, them) && !isAttacked(b, 6, them)) {
          out.push({ from: 4, to: 6, promo: '', capture: '', castle: 'k' });
        }
        if (st.castling.q && !b[3] && !b[2] && !b[1] && b[0] === 'r' &&
            !isAttacked(b, 4, them) && !isAttacked(b, 3, them) && !isAttacked(b, 2, them)) {
          out.push({ from: 4, to: 2, promo: '', capture: '', castle: 'q' });
        }
      }
    } else {
      const dirs = t === 'r' ? ROOK_DIRS : t === 'b' ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS];
      for (const [dr, df] of dirs) {
        let rr = r + dr, ff = f + df;
        while (onBoard(rr, ff)) {
          const j = rr * 8 + ff;
          if (b[j]) {
            if (colorOf(b[j]) !== st.turn) out.push({ from: i, to: j, promo: '', capture: b[j] });
            break;
          }
          out.push({ from: i, to: j, promo: '', capture: '' });
          rr += dr; ff += df;
        }
      }
    }
  }
  return out;
}

export function applyMove(st, m) {
  const b = st.board.slice();
  const p = b[m.from];
  const turn = st.turn;
  b[m.from] = '';
  b[m.to] = p;
  let captured = m.capture || '';
  if (m.ep) {
    const capSq = m.to + (turn === 'w' ? 8 : -8);
    captured = b[capSq] || captured;
    b[capSq] = '';
  }
  if (m.castle) {
    if (m.castle === 'K') { b[61] = ''; b[63] = ''; b[61] = 'R'; }
    else if (m.castle === 'Q') { b[59] = ''; b[56] = ''; b[59] = 'R'; }
    else if (m.castle === 'k') { b[5] = ''; b[7] = ''; b[5] = 'r'; }
    else if (m.castle === 'q') { b[3] = ''; b[0] = ''; b[3] = 'r'; }
  }
  if (m.promo) b[m.to] = turn === 'w' ? m.promo.toUpperCase() : m.promo;

  const castling = { ...st.castling };
  if (p === 'K') { castling.K = false; castling.Q = false; }
  if (p === 'k') { castling.k = false; castling.q = false; }
  if (m.from === 63 || m.to === 63) castling.K = false;
  if (m.from === 56 || m.to === 56) castling.Q = false;
  if (m.from === 7 || m.to === 7) castling.k = false;
  if (m.from === 0 || m.to === 0) castling.q = false;

  let ep = null;
  if ((p === 'P' || p === 'p') && Math.abs(m.to - m.from) === 16) ep = (m.to + m.from) / 2;

  return {
    board: b,
    turn: other(turn),
    castling,
    ep,
    half: (p.toLowerCase() === 'p' || captured) ? 0 : st.half + 1,
    full: turn === 'b' ? st.full + 1 : st.full,
  };
}

export function legalMoves(st) {
  const out = [];
  const me = st.turn;
  for (const m of pseudoMoves(st)) {
    const ns = applyMove(st, m);
    const k = findKing(ns.board, me);
    if (k < 0 || !isAttacked(ns.board, k, other(me))) out.push(m);
  }
  return out;
}

export function insufficientMaterial(board) {
  const pieces = [];
  for (const p of board) if (p) pieces.push(p);
  if (pieces.some(p => p === 'P' || p === 'p' || p === 'R' || p === 'r' || p === 'Q' || p === 'q')) return false;
  const minors = pieces.filter(p => p === 'N' || p === 'n' || p === 'B' || p === 'b');
  if (minors.length <= 1) return true;
  if (minors.length === 2) {
    // two bishops on the same square colour cannot mate
    const bishops = [];
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (p === 'B' || p === 'b') bishops.push(((i >> 3) + (i & 7)) % 2);
    }
    if (bishops.length === 2 && bishops[0] === bishops[1]) return true;
  }
  return false;
}

export function repetitionKey(st) {
  return toFen(st).split(' ').slice(0, 4).join(' ');
}

// repetition: how many times this exact position has now appeared (3 = draw)
export function gameStatus(st, repetition = 1) {
  const check = inCheck(st, st.turn);
  const moves = legalMoves(st);
  if (!moves.length) {
    return {
      over: true,
      result: check ? other(st.turn) : 'draw',
      reason: check ? 'checkmate' : 'stalemate',
      check,
      moves,
    };
  }
  if (st.half >= 100) return { over: true, result: 'draw', reason: 'fifty', check, moves };
  if (repetition >= 3) return { over: true, result: 'draw', reason: 'repetition', check, moves };
  if (insufficientMaterial(st.board)) return { over: true, result: 'draw', reason: 'material', check, moves };
  return { over: false, result: null, reason: '', check, moves };
}

export function uci(m) {
  return idxToAlg(m.from) + idxToAlg(m.to) + (m.promo || '');
}

export function findMove(st, from, to, promo = '') {
  const want = (promo || '').toLowerCase();
  const all = legalMoves(st);
  for (const m of all) {
    if (m.from !== from || m.to !== to) continue;
    if ((m.promo || '') === want || (!want && !m.promo)) return m;
  }
  if (!want) {
    // a move that needs a promotion: default to a queen
    for (const m of all) {
      if (m.from === from && m.to === to && m.promo === 'q') return m;
    }
  }
  return null;
}

export function moveToSan(st, move, legal = null) {
  const all = legal || legalMoves(st);
  const p = st.board[move.from];
  let san;
  if (move.castle) {
    san = move.castle === 'K' || move.castle === 'k' ? 'O-O' : 'O-O-O';
  } else {
    const up = (p || '').toUpperCase();
    if (up === 'P') {
      san = (move.capture || move.ep) ? FILES[move.from & 7] + 'x' + idxToAlg(move.to) : idxToAlg(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    } else {
      let amb = '';
      const rivals = all.filter(x => x.to === move.to && x.from !== move.from && st.board[x.from] === p);
      if (rivals.length) {
        const sameFile = rivals.some(x => (x.from & 7) === (move.from & 7));
        const sameRank = rivals.some(x => (x.from >> 3) === (move.from >> 3));
        if (!sameFile) amb = FILES[move.from & 7];
        else if (!sameRank) amb = String(8 - (move.from >> 3));
        else amb = idxToAlg(move.from);
      }
      san = up + amb + (move.capture ? 'x' : '') + idxToAlg(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    }
  }
  const ns = applyMove(st, move);
  if (inCheck(ns, ns.turn)) san += legalMoves(ns).length ? '+' : '#';
  return san;
}

// ---------- evaluation ----------

export function evaluate(st) {
  const b = st.board;
  let score = 0;
  let material = 0;
  const bishops = { w: 0, b: 0 };
  const pawnFiles = { w: new Array(8).fill(0), b: new Array(8).fill(0) };

  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const white = isWhite(p);
    const t = p.toLowerCase();
    const idx = white ? i : (i ^ 56);
    const v = VAL[t];
    if (t !== 'p' && t !== 'k') material += VAL[t];
    if (t === 'b') bishops[white ? 'w' : 'b']++;
    if (t === 'p') pawnFiles[white ? 'w' : 'b'][i & 7]++;
    score += (white ? 1 : -1) * (v + PST[t][idx]);
  }

  // kings want the centre in the endgame and a corner in the middlegame
  const endgame = material <= 2600;
  if (endgame) {
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (p === 'K') score += KING_END[i] - PST.k[i];
      else if (p === 'k') score -= KING_END[i ^ 56] - PST.k[i ^ 56];
    }
  }

  if (bishops.w >= 2) score += 28;
  if (bishops.b >= 2) score -= 28;

  for (let f = 0; f < 8; f++) {
    if (pawnFiles.w[f] > 1) score -= 14 * (pawnFiles.w[f] - 1);
    if (pawnFiles.b[f] > 1) score += 14 * (pawnFiles.b[f] - 1);
  }

  return score;
}

// ---------- search ----------

function moveScore(st, m) {
  let s = 0;
  if (m.capture) s += 1000 + VAL[m.capture.toLowerCase()] * 10 - VAL[st.board[m.from].toLowerCase()];
  if (m.promo) s += 800 + VAL[m.promo] * 10;
  return s;
}

function ordered(st, moves) {
  return moves.slice().sort((a, b) => moveScore(st, b) - moveScore(st, a));
}

function quiesce(st, alpha, beta, ply, ctx, qd) {
  if (ctx.stop) return 0;
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && ctx.now() > ctx.deadline) { ctx.stop = true; return 0; }
  if (st.half >= 100) return 0;

  if (inCheck(st, st.turn)) {
    const moves = legalMoves(st);
    if (!moves.length) return -MATE + ply;
    if (qd >= 3) return 0;
    let best = -Infinity;
    for (const m of ordered(st, moves)) {
      const v = -quiesce(applyMove(st, m), -beta, -alpha, ply + 1, ctx, qd + 1);
      if (ctx.stop) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  const stand = st.turn === 'w' ? evaluate(st) : -evaluate(st);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (qd >= 2) return alpha;

  const caps = legalMoves(st).filter(m => m.capture || m.promo);
  for (const m of ordered(st, caps)) {
    const v = -quiesce(applyMove(st, m), -beta, -alpha, ply + 1, ctx, qd + 1);
    if (ctx.stop) return 0;
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

function negamax(st, depth, alpha, beta, ply, ctx) {
  if (ctx.stop) return 0;
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && ctx.now() > ctx.deadline) { ctx.stop = true; return 0; }
  if (st.half >= 100) return 0;

  const moves = legalMoves(st);
  if (!moves.length) return inCheck(st, st.turn) ? -MATE + ply : 0;
  if (depth <= 0) return quiesce(st, alpha, beta, ply, ctx, 0);

  let best = -Infinity;
  for (const m of ordered(st, moves)) {
    const v = -negamax(applyMove(st, m), depth - 1, -beta, -alpha, ply + 1, ctx);
    if (ctx.stop) return 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Pick a move for Sapphire.
 * @param {object} st position
 * @param {number} level 1..10
 * @param {object} [opts] { random, now, timeMs, maxDepth, window }
 */
export function findBestMove(st, level = 5, opts = {}) {
  const cfg = LEVELS[Math.min(10, Math.max(1, Math.round(Number(level) || 1))) - 1];
  const legal = legalMoves(st);
  if (!legal.length) return null;
  const rand = typeof opts.random === 'function' ? opts.random : Math.random;
  const now = typeof opts.now === 'function' ? opts.now : () => performance.now();

  if (cfg.blunder > 0 && rand() < cfg.blunder) {
    return legal[Math.floor(rand() * legal.length)];
  }

  const ctx = {
    now,
    deadline: now() + Math.max(20, Number(opts.timeMs) || cfg.ms),
    nodes: 0,
    stop: false,
  };

  let scored = legal.map(m => ({ m, score: -Infinity }));
  scored.sort((a, b) => moveScore(st, b.m) - moveScore(st, a.m));
  const maxDepth = Math.min(6, Math.max(1, Number(opts.maxDepth) || cfg.depth));
  let completed = 0;

  for (let d = 1; d <= maxDepth; d++) {
    const results = [];
    let aborted = false;
    for (const item of scored) {
      // Full window for each root move: every score is exact, which the
      // easier levels need to pick a move from a wide score range.
      const v = -negamax(applyMove(st, item.m), d - 1, -Infinity, Infinity, 1, ctx);
      if (ctx.stop) { aborted = true; break; }
      results.push({ m: item.m, score: v });
    }
    if (aborted || !results.length) break;
    scored = results.sort((a, b) => b.score - a.score);
    completed = d;
    if (scored[0].score > MATE - 1000) break;   // mate found: no deeper search needed
    if (now() > ctx.deadline) break;
  }

  if (!completed || !scored.length) {
    // the clock ran out before the first full pass: play a safe capture or a legal move
    const caps = legal.filter(m => m.capture);
    const pool = caps.length ? caps : legal;
    return pool[Math.floor(rand() * pool.length)];
  }

  const best = scored[0].score;
  const window = Math.max(0, Number(opts.window ?? cfg.window) || 0);
  const pool = scored.filter(x => x.score >= best - window);
  return (pool.length ? pool : scored)[Math.floor(rand() * pool.length)].m;
}

