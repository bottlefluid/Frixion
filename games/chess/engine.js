// Frixion Chess (v4.85, #126): the rules, the notation, and Sapphire, the chess bot.
// One file for three places: the page (games/chess/chess.js), Sapphire's worker (games/chess/worker.js) and the server
// (functions/_lib/frixion-chess.js checks every online move with it), so they can never disagree about what's legal.
//
// The board is 0x88: square = rank * 16 + file, a1 = 0, h1 = 7, a8 = 112, h8 = 119. A piece is its type (1 pawn,
// 2 knight, 3 bishop, 4 rook, 5 queen, 6 king) plus 8 when it's black. A move is one number:
// from | to << 8 | promotion type << 16 | flags << 20.

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6, BLACK = 8;
const F_CAP = 1, F_DOUBLE = 2, F_EP = 4, F_CASTLE = 8;
const N_OFF = [-33, -31, -18, -14, 14, 18, 31, 33];
const B_OFF = [-17, -15, 15, 17];
const R_OFF = [-16, -1, 1, 16];
const K_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];
const PROMOS = [QUEEN, ROOK, BISHOP, KNIGHT];
const LETTERS = ' pnbrqk';
const FILES = 'abcdefgh';

const enc = (from, to, promo, flags) => from | (to << 8) | (promo << 16) | (flags << 20);
export const moveFrom = m => m & 255;
export const moveTo = m => (m >> 8) & 255;
export const movePromo = m => (m >> 16) & 15;
const flagsOf = m => m >> 20;
export const isCapture = m => !!(flagsOf(m) & F_CAP);
export const isCastle = m => !!(flagsOf(m) & F_CASTLE);
export const algebraic = i => FILES[i & 7] + ((i >> 4) + 1);
export const squareOf = a => (typeof a === 'string' && /^[a-h][1-8]$/.test(a) ? (a.charCodeAt(1) - 49) * 16 + (a.charCodeAt(0) - 97) : -1);
export const uciOf = m => algebraic(moveFrom(m)) + algebraic(moveTo(m)) + (movePromo(m) ? LETTERS[movePromo(m)] : '');
// What's on a square, as 'wP', 'bK'... or '' when it's empty.
export const pieceAt = (s, i) => { const p = s.b[i]; return p ? (p & BLACK ? 'b' : 'w') + ' PNBRQK'[p & 7] : ''; };
export const turnOf = s => (s.turn ? 'b' : 'w');

// ---------- Zobrist keys (the same on every device: a fixed seed) ----------
let seed = 0x2f6b1a37;
const rand32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
const Z_P = new Uint32Array(16 * 128).map(() => rand32());
const Z_C = new Uint32Array(16).map(() => rand32());
const Z_EP = new Uint32Array(8).map(() => rand32());
const Z_SIDE = rand32();
// Castling rights a move from or to each square takes away (1 K, 2 Q, 4 k, 8 q).
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0] = 13; CASTLE_MASK[7] = 14; CASTLE_MASK[4] = 12;
CASTLE_MASK[112] = 7; CASTLE_MASK[119] = 11; CASTLE_MASK[116] = 3;

function hashOf(s) {
  let h = 0;
  for (let i = 0; i < 128; i++) { if (i & 0x88) { i += 7; continue; } if (s.b[i]) h ^= Z_P[s.b[i] * 128 + i]; }
  h ^= Z_C[s.castle];
  if (s.ep >= 0) h ^= Z_EP[s.ep & 7];
  if (s.turn) h ^= Z_SIDE;
  return h >>> 0;
}

// ---------- positions ----------
export function fromFen(fen = START_FEN) {
  const parts = String(fen).trim().split(/\s+/);
  if (parts.length < 4) throw new Error('Bad position.');
  const rows = parts[0].split('/');
  if (rows.length !== 8) throw new Error('Bad position.');
  const b = new Int8Array(128), kings = [-1, -1];
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') { f += ch.charCodeAt(0) - 48; continue; }
      const t = LETTERS.indexOf(ch.toLowerCase());
      if (t < 1 || f > 7) throw new Error('Bad position.');
      const i = (7 - r) * 16 + f, p = t | (ch === ch.toLowerCase() ? BLACK : 0);
      if (t === KING) { if (kings[p & BLACK ? 1 : 0] >= 0) throw new Error('Bad position.'); kings[p & BLACK ? 1 : 0] = i; }
      b[i] = p; f++;
    }
    if (f !== 8) throw new Error('Bad position.');
  }
  if (kings[0] < 0 || kings[1] < 0) throw new Error('Bad position.');
  let castle = 0;
  if (parts[2] !== '-') for (const ch of parts[2]) castle |= ch === 'K' ? 1 : ch === 'Q' ? 2 : ch === 'k' ? 4 : ch === 'q' ? 8 : 0;
  const s = { b, turn: parts[1] === 'b' ? BLACK : 0, castle, ep: parts[3] === '-' ? -1 : squareOf(parts[3]),
    half: Math.max(0, parseInt(parts[4], 10) || 0), full: Math.max(1, parseInt(parts[5], 10) || 1), kings, hash: 0, undo: [] };
  s.hash = hashOf(s);
  return s;
}
export function toFen(s) {
  const rows = [];
  for (let r = 7; r >= 0; r--) {
    let row = '', empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.b[r * 16 + f];
      if (!p) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      const ch = LETTERS[p & 7];
      row += p & BLACK ? ch : ch.toUpperCase();
    }
    rows.push(row + (empty || ''));
  }
  const c = (s.castle & 1 ? 'K' : '') + (s.castle & 2 ? 'Q' : '') + (s.castle & 4 ? 'k' : '') + (s.castle & 8 ? 'q' : '');
  return `${rows.join('/')} ${s.turn ? 'b' : 'w'} ${c || '-'} ${s.ep >= 0 ? algebraic(s.ep) : '-'} ${s.half} ${s.full}`;
}
export const clone = s => ({ b: Int8Array.from(s.b), turn: s.turn, castle: s.castle, ep: s.ep, half: s.half, full: s.full, kings: s.kings.slice(), hash: s.hash, undo: [] });

// Is square x attacked by color `by` (0 white, 8 black)?
function attacked(s, x, by) {
  const b = s.b;
  if (by === 0) { if (!((x - 15) & 0x88) && b[x - 15] === PAWN) return true; if (!((x - 17) & 0x88) && b[x - 17] === PAWN) return true; }
  else { if (!((x + 15) & 0x88) && b[x + 15] === (PAWN | BLACK)) return true; if (!((x + 17) & 0x88) && b[x + 17] === (PAWN | BLACK)) return true; }
  for (let k = 0; k < 8; k++) { const y = x + N_OFF[k]; if (!(y & 0x88) && b[y] === (KNIGHT | by)) return true; }
  for (let k = 0; k < 8; k++) { const y = x + K_OFF[k]; if (!(y & 0x88) && b[y] === (KING | by)) return true; }
  for (let k = 0; k < 4; k++) {
    const d = B_OFF[k];
    for (let y = x + d; !(y & 0x88); y += d) { const q = b[y]; if (q) { if (q === (BISHOP | by) || q === (QUEEN | by)) return true; break; } }
  }
  for (let k = 0; k < 4; k++) {
    const d = R_OFF[k];
    for (let y = x + d; !(y & 0x88); y += d) { const q = b[y]; if (q) { if (q === (ROOK | by) || q === (QUEEN | by)) return true; break; } }
  }
  return false;
}
export const inCheck = s => attacked(s, s.kings[s.turn ? 1 : 0], s.turn ^ BLACK);

// Every move the side to move could make, before checking it leaves their own king safe. capsOnly: captures and
// queen promotions (for the quiet-position search).
function genMoves(s, out, capsOnly) {
  const b = s.b, us = s.turn, them = us ^ BLACK;
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) { i += 7; continue; }
    const p = b[i];
    if (!p || (p & BLACK) !== us) continue;
    const t = p & 7;
    if (t === PAWN) {
      const dir = us ? -16 : 16, startRank = us ? 6 : 1, promoRank = us ? 0 : 7, one = i + dir;
      if (!(one & 0x88) && !b[one]) {
        if ((one >> 4) === promoRank) { if (capsOnly) out.push(enc(i, one, QUEEN, 0)); else for (const pr of PROMOS) out.push(enc(i, one, pr, 0)); }
        else if (!capsOnly) {
          out.push(enc(i, one, 0, 0));
          const two = one + dir;
          if ((i >> 4) === startRank && !b[two]) out.push(enc(i, two, 0, F_DOUBLE));
        }
      }
      for (const d of [dir - 1, dir + 1]) {
        const to = i + d;
        if (to & 0x88) continue;
        const q = b[to];
        if (q && (q & BLACK) === them) {
          if ((to >> 4) === promoRank) { if (capsOnly) out.push(enc(i, to, QUEEN, F_CAP)); else for (const pr of PROMOS) out.push(enc(i, to, pr, F_CAP)); }
          else out.push(enc(i, to, 0, F_CAP));
        } else if (to === s.ep && !q) out.push(enc(i, to, 0, F_EP | F_CAP));
      }
    } else if (t === KNIGHT || t === KING) {
      const offs = t === KNIGHT ? N_OFF : K_OFF;
      for (let k = 0; k < 8; k++) {
        const to = i + offs[k];
        if (to & 0x88) continue;
        const q = b[to];
        if (!q) { if (!capsOnly) out.push(enc(i, to, 0, 0)); }
        else if ((q & BLACK) === them) out.push(enc(i, to, 0, F_CAP));
      }
      if (t === KING && !capsOnly) {
        if (us === 0 && i === 4) {
          if ((s.castle & 1) && !b[5] && !b[6] && b[7] === ROOK && !attacked(s, 4, them) && !attacked(s, 5, them) && !attacked(s, 6, them)) out.push(enc(4, 6, 0, F_CASTLE));
          if ((s.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !attacked(s, 4, them) && !attacked(s, 3, them) && !attacked(s, 2, them)) out.push(enc(4, 2, 0, F_CASTLE));
        } else if (us === BLACK && i === 116) {
          if ((s.castle & 4) && !b[117] && !b[118] && b[119] === (ROOK | BLACK) && !attacked(s, 116, them) && !attacked(s, 117, them) && !attacked(s, 118, them)) out.push(enc(116, 118, 0, F_CASTLE));
          if ((s.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | BLACK) && !attacked(s, 116, them) && !attacked(s, 115, them) && !attacked(s, 114, them)) out.push(enc(116, 114, 0, F_CASTLE));
        }
      }
    } else {
      const offs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
      for (const d of offs) {
        for (let to = i + d; !(to & 0x88); to += d) {
          const q = b[to];
          if (!q) { if (!capsOnly) out.push(enc(i, to, 0, 0)); continue; }
          if ((q & BLACK) === them) out.push(enc(i, to, 0, F_CAP));
          break;
        }
      }
    }
  }
}

function rookCastleSquares(to) { return to === 6 ? [7, 5] : to === 2 ? [0, 3] : to === 118 ? [119, 117] : [112, 115]; }
export function make(s, m) {
  const from = m & 255, to = (m >> 8) & 255, promo = (m >> 16) & 15, fl = m >> 20;
  const b = s.b, p = b[from], us = s.turn;
  let cap = b[to], capSq = to;
  if (fl & F_EP) { capSq = to + (us ? 16 : -16); cap = b[capSq]; }
  s.undo.push({ m, cap, castle: s.castle, ep: s.ep, half: s.half, hash: s.hash });
  let h = s.hash ^ Z_P[p * 128 + from];
  b[from] = 0;
  if (cap) { h ^= Z_P[cap * 128 + capSq]; b[capSq] = 0; }
  const placed = promo ? (promo | us) : p;
  b[to] = placed; h ^= Z_P[placed * 128 + to];
  if ((p & 7) === KING) {
    s.kings[us ? 1 : 0] = to;
    if (fl & F_CASTLE) { const [rf, rt] = rookCastleSquares(to), r = b[rf]; b[rf] = 0; b[rt] = r; h ^= Z_P[r * 128 + rf] ^ Z_P[r * 128 + rt]; }
  }
  h ^= Z_C[s.castle]; s.castle &= CASTLE_MASK[from] & CASTLE_MASK[to]; h ^= Z_C[s.castle];
  if (s.ep >= 0) h ^= Z_EP[s.ep & 7];
  s.ep = fl & F_DOUBLE ? (from + to) >> 1 : -1;
  if (s.ep >= 0) h ^= Z_EP[s.ep & 7];
  s.half = (p & 7) === PAWN || cap ? 0 : s.half + 1;
  if (us) s.full++;
  s.turn = us ^ BLACK;
  s.hash = (h ^ Z_SIDE) >>> 0;
}
export function unmake(s) {
  const u = s.undo.pop(), m = u.m;
  const from = m & 255, to = (m >> 8) & 255, promo = (m >> 16) & 15, fl = m >> 20, b = s.b;
  s.turn ^= BLACK;
  const us = s.turn, p = promo ? (PAWN | us) : b[to];
  b[from] = p; b[to] = 0;
  if (fl & F_EP) b[to + (us ? 16 : -16)] = u.cap; else if (u.cap) b[to] = u.cap;
  if ((p & 7) === KING) {
    s.kings[us ? 1 : 0] = from;
    if (fl & F_CASTLE) { const [rf, rt] = rookCastleSquares(to); b[rf] = b[rt]; b[rt] = 0; }
  }
  s.castle = u.castle; s.ep = u.ep; s.half = u.half; s.hash = u.hash;
  if (us) s.full--;
}
// A null move (for the search): the other side moves twice.
function makeNull(s) {
  s.undo.push({ m: -1, ep: s.ep, hash: s.hash, half: s.half });
  let h = s.hash;
  if (s.ep >= 0) h ^= Z_EP[s.ep & 7];
  s.ep = -1; s.turn ^= BLACK; s.half++;
  s.hash = (h ^ Z_SIDE) >>> 0;
}
function unmakeNull(s) { const u = s.undo.pop(); s.turn ^= BLACK; s.ep = u.ep; s.hash = u.hash; s.half = u.half; }

export function legalMoves(s) {
  const out = [], res = [], us = s.turn;
  genMoves(s, out, false);
  for (const m of out) { make(s, m); if (!attacked(s, s.kings[us ? 1 : 0], s.turn)) res.push(m); unmake(s); }
  return res;
}
// A new position after move m (the one given isn't changed).
export function play(s, m) { const n = clone(s); make(n, m); n.undo.length = 0; return n; }
export const findMove = (s, uci, legal = legalMoves(s)) => legal.find(m => uciOf(m) === uci);

// Standard notation: Nf3, exd5, O-O, e8=Q+, Qh7#...
export function san(s, m, legal = legalMoves(s)) {
  const from = m & 255, to = (m >> 8) & 255, promo = (m >> 16) & 15, fl = m >> 20, p = s.b[from], t = p & 7;
  let out;
  if (fl & F_CASTLE) out = (to & 7) === 6 ? 'O-O' : 'O-O-O';
  else if (t === PAWN) out = (fl & F_CAP ? FILES[from & 7] + 'x' : '') + algebraic(to) + (promo ? '=' + ' PNBRQ'[promo] : '');
  else {
    const others = legal.filter(x => x !== m && ((x >> 8) & 255) === to && s.b[x & 255] === p);
    let dis = '';
    if (others.length) {
      const sameFile = others.some(x => (x & 7) === (from & 7)), sameRank = others.some(x => ((x & 255) >> 4) === (from >> 4));
      dis = !sameFile ? FILES[from & 7] : !sameRank ? String((from >> 4) + 1) : algebraic(from);
    }
    out = ' PNBRQK'[t] + dis + (fl & F_CAP ? 'x' : '') + algebraic(to);
  }
  make(s, m);
  const check = inCheck(s), mate = check && legalMoves(s).length === 0;
  unmake(s);
  return out + (mate ? '#' : check ? '+' : '');
}

// Can the side to move take en passant right now? The same test legalMoves() makes, but only for the one or two pawns
// next to the square, so repKey() stays cheap (it runs after every move, on the server too).
function canTakeEnPassant(s) {
  if (s.ep < 0 || s.b[s.ep]) return false;   // (genMoves only takes en passant onto an empty square)
  const us = s.turn, pawn = PAWN | us, back = us ? 16 : -16;
  for (const from of [s.ep + back - 1, s.ep + back + 1]) {
    if ((from & 0x88) || s.b[from] !== pawn) continue;
    make(s, enc(from, s.ep, 0, F_EP | F_CAP));
    const safe = !attacked(s, s.kings[us ? 1 : 0], s.turn);
    unmake(s);
    if (safe) return true;
  }
  return false;
}
// The part of the position that counts for threefold repetition. Like FIDE, the en passant square only counts when a
// capture there is really legal: a pawn next to it that's pinned, or that would leave its king in check, changes nothing.
export function repKey(s) {
  const f = toFen(s).split(' ');
  return `${f[0]} ${f[1]} ${f[2]} ${canTakeEnPassant(s) ? f[3] : '-'}`;
}
function insufficient(s) {
  const minors = [];
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) { i += 7; continue; }
    const p = s.b[i];
    if (!p || (p & 7) === KING) continue;
    const t = p & 7;
    if (t === PAWN || t === ROOK || t === QUEEN) return false;
    minors.push({ t, light: ((i >> 4) + (i & 7)) & 1 });
  }
  if (minors.length <= 1) return true;
  return minors.every(x => x.t === BISHOP && x.light === minors[0].light);
}
export const insufficientMaterial = insufficient;
// Is the game over? keys: the repetition keys of every position so far, this one included.
export function gameStatus(s, keys) {
  const legal = legalMoves(s), check = inCheck(s);
  if (!legal.length) return check ? { over: true, result: s.turn ? '1-0' : '0-1', reason: 'checkmate', check } : { over: true, result: '1/2-1/2', reason: 'stalemate', check };
  if (insufficient(s)) return { over: true, result: '1/2-1/2', reason: 'material', check };
  if (s.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty', check };
  if (Array.isArray(keys) && keys.length) {
    const k = keys[keys.length - 1];
    if (keys.filter(x => x === k).length >= 3) return { over: true, result: '1/2-1/2', reason: 'repetition', check };
  }
  return { over: false, check, legal };
}
// Plays a list of moves (UCI) from a start position. Throws on an illegal one, so the server can trust the result.
// An edit ('@' + FEN, see editFen) puts that position on the board instead: its move is null, its SAN 'Edit', and
// positions from before it never count as repeats of the ones after (each edit gives the keys after it a new ' ~n').
export function replay(moves, fen = START_FEN) {
  let s = fromFen(fen), hashes = [s.hash], edits = 0;
  const keys = [repKey(s)], sans = [], list = [];
  for (const u of moves || []) {
    if (isEdit(u)) {
      s = fromFen(u.slice(1));
      edits++;
      sans.push('Edit'); list.push(null);
      keys.push(repKey(s) + ' ~' + edits); hashes = [s.hash];
      continue;
    }
    const legal = legalMoves(s), m = findMove(s, u, legal);
    if (m == null) throw new Error('That move isn\'t legal.');
    sans.push(san(s, m, legal)); list.push(m);
    make(s, m); s.undo.length = 0;
    keys.push(edits ? repKey(s) + ' ~' + edits : repKey(s)); hashes.push(s.hash);
  }
  return { s, keys, sans, moves: list, hashes };
}

// ---------- the Owner's board edits (games list them as '@' + FEN) ----------
// The Owner can put, take off or move any piece and switch whose turn it is, against Sapphire or in an online game
// (the server only lets the Owner). The position after an edit goes in the move list as '@' + its FEN.
export const isEdit = u => typeof u === 'string' && u.charAt(0) === '@';
const HOME = { K: 4, k: 116 };
// Checks an edited position against the one before it (both FENs) and returns { fen } as the game keeps it, or { error }.
// Only the board and whose turn it is come from `fen`: castling can only be lost (a king or rook off its square), en
// passant goes, the fifty-move count starts over and the move number goes on. The game needs one king a side, no pawn
// on the first or last row, and the side that isn't moving can't be in check (its king could be taken).
export function editFen(prevFen, fen) {
  let p, s;
  try { p = fromFen(prevFen); } catch { return { error: 'That game\'s board is broken.' }; }
  const parts = String(fen || '').trim().split(/\s+/);
  if (parts.length < 2 || (parts[1] !== 'w' && parts[1] !== 'b') || !/^[1-8pnbrqkPNBRQK/]+$/.test(parts[0])) return { error: 'That isn\'t a board.' };
  if ((parts[0].match(/K/g) || []).length !== 1 || (parts[0].match(/k/g) || []).length !== 1) return { error: 'Each side needs exactly one king.' };
  try { s = fromFen(`${parts[0]} ${parts[1]} - - 0 1`); } catch { return { error: 'That isn\'t a board.' }; }
  for (let f = 0; f < 8; f++) if ((s.b[f] & 7) === PAWN || (s.b[112 + f] & 7) === PAWN) return { error: 'Pawns can\'t stand on the first or last row.' };
  if (attacked(s, s.kings[s.turn ? 0 : 1], s.turn)) return { error: `${s.turn ? 'White' : 'Black'}'s king can't be in check on ${s.turn ? 'Black' : 'White'}'s turn.` };
  let castle = 0;
  if (s.b[HOME.K] === KING) castle |= (s.b[7] === ROOK ? 1 : 0) | (s.b[0] === ROOK ? 2 : 0);
  if (s.b[HOME.k] === (KING | BLACK)) castle |= (s.b[119] === (ROOK | BLACK) ? 4 : 0) | (s.b[112] === (ROOK | BLACK) ? 8 : 0);
  s.castle = castle & p.castle;
  s.ep = -1; s.half = 0;
  s.full = p.full + (p.turn && !s.turn ? 1 : 0);
  s.hash = hashOf(s);
  const out = toFen(s);
  if (out.split(' ').slice(0, 2).join(' ') === String(prevFen).trim().split(/\s+/).slice(0, 2).join(' ')) return { error: 'Nothing changed.' };
  return { fen: out };
}
// One edit on the board `fen`, then editFen's checks. op: { t: 'put', sq, code } puts a piece ('wQ', 'bN'...; a side's
// king moves there instead of making a second one), { t: 'del', sq } takes one off, { t: 'move', from, to } moves any
// piece anywhere (taking what's there; a pawn reaching its last row becomes a queen) and gives the turn to the other
// color, { t: 'turn' } switches whose turn it is. Returns { fen }, { error } or { none: true } (nothing to do).
export function editBoard(fen, op) {
  let s;
  try { s = fromFen(fen); } catch { return { error: 'That game\'s board is broken.' }; }
  const o = op || {}, n = clone(s), on = sq => Number.isInteger(sq) && sq >= 0 && sq < 128 && !(sq & 0x88);
  if (o.t === 'put') {
    const code = String(o.code || ''), t = ' PNBRQK'.indexOf(code.charAt(1)), black = code.charAt(0) === 'b';
    if (!on(o.sq) || code.length !== 2 || t < 1 || (!black && code.charAt(0) !== 'w')) return { error: 'Pick a piece first.' };
    const pc = t | (black ? BLACK : 0), there = n.b[o.sq];
    if (there === pc) return { none: true };
    if ((there & 7) === KING) return { error: 'Each side needs a king. Move it instead.' };
    if (t === KING) n.b[n.kings[black ? 1 : 0]] = 0;
    n.b[o.sq] = pc;
  } else if (o.t === 'del') {
    if (!on(o.sq) || !n.b[o.sq]) return { none: true };
    if ((n.b[o.sq] & 7) === KING) return { error: 'Each side needs a king.' };
    n.b[o.sq] = 0;
  } else if (o.t === 'move') {
    if (!on(o.from) || !on(o.to) || o.from === o.to || !n.b[o.from]) return { none: true };
    const pc = n.b[o.from];
    if ((n.b[o.to] & 7) === KING && n.b[o.to] !== pc) return { error: 'Each side needs a king.' };
    n.b[o.to] = (pc & 7) === PAWN && (o.to >> 4) === (pc & BLACK ? 0 : 7) ? QUEEN | (pc & BLACK) : pc;
    n.b[o.from] = 0;
    n.turn = (pc & BLACK) ^ BLACK;
  } else if (o.t === 'turn') n.turn ^= BLACK;
  else return { error: 'That isn\'t an edit.' };
  return editFen(fen, toFen(n));
}

// ---------- evaluation (centipawns, for the side to move) ----------
const VAL = [0, 100, 320, 330, 500, 900, 0];
// Tables from White's side, rank 8 first.
const T = {
  1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
const PAWN_END = [0, 10, 15, 25, 40, 65, 100, 0];   // by how far a pawn has come (its rank for White)
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const centerDist = i => Math.max(3 - Math.min(i & 7, 7 - (i & 7)), 3 - Math.min(i >> 4, 7 - (i >> 4)));
export function evaluate(s) {
  const b = s.b;
  let mg = 0, eg = 0, phase = 0, wB = 0, bB = 0, wMat = 0, bMat = 0;
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) { i += 7; continue; }
    const p = b[i];
    if (!p) continue;
    const t = p & 7, black = p & BLACK, f = i & 7, r = i >> 4;
    const idx = black ? r * 8 + f : (7 - r) * 8 + f, sign = black ? -1 : 1;
    phase += PHASE[t];
    if (t === BISHOP) { if (black) bB++; else wB++; }
    if (black) bMat += VAL[t]; else wMat += VAL[t];
    if (t === KING) { mg += sign * T[6][idx]; eg += sign * KING_END[idx]; continue; }
    const v = VAL[t] + T[t][idx];
    mg += sign * v;
    eg += sign * (t === PAWN ? VAL[t] + PAWN_END[black ? 7 - r : r] : v);
  }
  if (wB >= 2) { mg += 30; eg += 40; }
  if (bB >= 2) { mg -= 30; eg -= 40; }
  // Winning an ending: push the losing king to the edge and bring yours closer, so Sapphire actually finishes the job.
  if (phase <= 6 && Math.abs(wMat - bMat) >= 300) {
    const winW = wMat > bMat, kw = s.kings[0], kb = s.kings[1], lose = winW ? kb : kw;
    const kd = Math.max(Math.abs((kw & 7) - (kb & 7)), Math.abs((kw >> 4) - (kb >> 4)));
    const mop = centerDist(lose) * 12 + (7 - kd) * 6;
    eg += winW ? mop : -mop;
  }
  const ph = Math.min(24, phase);
  const score = Math.round((mg * ph + eg * (24 - ph)) / 24);
  return s.turn ? -score : score;
}

// ---------- Sapphire: the search ----------
export const MATE = 1000000;
const INF = 2000000;
// How Sapphire plays at a given Elo (250 to 2500, the slider in the page).
export function sapphireLevel(elo) {
  const n = Number(elo), e = Math.max(250, Math.min(2500, Math.round(Number.isFinite(n) ? n : 1200)));
  return {
    elo: e,
    depth: e < 700 ? 1 : e < 1100 ? 2 : e < 1500 ? 3 : e < 1900 ? 4 : e < 2200 ? 5 : 7,
    timeMs: e < 1100 ? 500 : e < 1900 ? 1000 : e < 2200 ? 1600 : 2500,
    noise: Math.max(0, Math.round((2200 - e) * 0.22)),   // how far off its judgment can be, in centipawns
    randomChance: Math.max(0, (900 - e) / 1800),        // a beginner's random move
  };
}
const MVV = [0, 1, 3, 3, 5, 9, 20];
function gauss(rng) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// Finds a move (or, with evalOnly, just the score) for position s. history: the Zobrist hashes of the game's positions
// so far, oldest first and this one last (replay()'s hashes), so repeating one counts as a draw. Returns { move, score, mate, depth, nodes } with score
// for the side to move and mate in moves (+ for the side to move, - against it).
export function think(rootState, { depth = 4, timeMs = 1000, noise = 0, randomChance = 0, history = [], rng = Math.random, evalOnly = false } = {}) {
  const s = clone(rootState), deadline = Date.now() + Math.max(50, timeMs);
  const path = history.slice(-120);
  const tt = new Map(), killers = [], hist = new Int32Array(128 * 128);
  let nodes = 0, stop = false;
  const rootLegal = legalMoves(s);
  if (!rootLegal.length) return { move: null, score: inCheck(s) ? -MATE : 0, mate: inCheck(s) ? 0 : null, depth: 0, nodes: 0 };
  if (!evalOnly && randomChance > 0 && rng() < randomChance) {
    const m = rootLegal[Math.floor(rng() * rootLegal.length)];
    return { move: uciOf(m), score: 0, mate: null, depth: 0, nodes: 0, random: true };
  }
  const timeUp = () => { if ((++nodes & 1023) === 0 && Date.now() > deadline) stop = true; return stop; };
  const order = (list, ttMove, ply) => {
    const k = killers[ply] || [];
    const sc = list.map(m => {
      if (m === ttMove) return 1e9;
      if ((m >> 20) & F_CAP) { const victim = s.b[(m >> 8) & 255] & 7 || PAWN, att = s.b[m & 255] & 7; return 1e8 + MVV[victim] * 100 - MVV[att]; }
      if ((m >> 16) & 15) return 9e7;
      if (m === k[0]) return 8e7;
      if (m === k[1]) return 7e7;
      return hist[(m & 255) * 128 + ((m >> 8) & 255)];
    });
    const idx = list.map((_, i) => i).sort((a, c) => sc[c] - sc[a]);
    return idx.map(i => list[i]);
  };
  const ourKing = () => s.kings[s.turn ? 0 : 1];   // (after make: the side that just moved)
  function quiesce(alpha, beta, ply) {
    if (timeUp()) return 0;
    const stand = evaluate(s);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const list = []; genMoves(s, list, true);
    for (const m of order(list, 0, ply)) {
      const gain = VAL[s.b[(m >> 8) & 255] & 7] || 100;   // (en passant: the square is empty, the prize a pawn)
      if (!((m >> 16) & 15) && stand + gain + 200 < alpha) continue;   // can't help even winning the piece
      make(s, m);
      if (attacked(s, ourKing(), s.turn)) { unmake(s); continue; }
      const v = -quiesce(-beta, -alpha, ply + 1);
      unmake(s);
      if (stop) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function hasPieces() { const us = s.turn; for (let i = 0; i < 128; i++) { if (i & 0x88) { i += 7; continue; } const p = s.b[i]; if (p && (p & BLACK) === us && (p & 7) > PAWN && (p & 7) < KING) return true; } return false; }
  function negamax(d, alpha, beta, ply, allowNull) {
    if (timeUp()) return 0;
    const chk = inCheck(s);
    if (chk) d++;
    if (ply > 0) {
      if (s.half >= 100) return chk && !legalMoves(s).length ? -MATE + ply : 0;   // (checkmate counts before the 50-move draw)
      for (let n = 2; n <= s.half && path.length - 1 - n >= 0; n += 2) if (path[path.length - 1 - n] === s.hash) return 0;   // (path ends with this position)
      alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply);
      if (alpha >= beta) return alpha;
    }
    if (d <= 0) return quiesce(alpha, beta, ply);
    const key = s.hash, e = tt.get(key);
    let ttMove = 0;
    if (e) {
      ttMove = e.m;
      if (e.d >= d && ply > 0) {
        const v = e.v > MATE - 1000 ? e.v - ply : e.v < -MATE + 1000 ? e.v + ply : e.v;
        if (e.f === 0 || (e.f === 1 && v >= beta) || (e.f === 2 && v <= alpha)) return v;
      }
    }
    if (allowNull && !chk && d >= 3 && ply > 0 && beta < MATE - 1000 && hasPieces() && evaluate(s) >= beta) {
      makeNull(s); path.push(s.hash);
      const v = -negamax(d - 3, -beta, -beta + 1, ply + 1, false);
      path.pop(); unmakeNull(s);
      if (stop) return 0;
      if (v >= beta) return beta;
    }
    const list = []; genMoves(s, list, false);
    let best = -INF, bestM = 0, legal = 0;
    const a0 = alpha;
    for (const m of order(list, ttMove, ply)) {
      make(s, m);
      if (attacked(s, ourKing(), s.turn)) { unmake(s); continue; }
      legal++;
      path.push(s.hash);
      let v;
      if (legal === 1) v = -negamax(d - 1, -beta, -alpha, ply + 1, true);
      else {
        v = -negamax(d - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta && !stop) v = -negamax(d - 1, -beta, -alpha, ply + 1, true);
      }
      path.pop(); unmake(s);
      if (stop) return 0;
      if (v > best) { best = v; bestM = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (!((m >> 20) & F_CAP)) {
          const k = killers[ply] || (killers[ply] = [0, 0]);
          if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
          hist[(m & 255) * 128 + ((m >> 8) & 255)] += d * d;
        }
        break;
      }
    }
    if (!legal) return chk ? -MATE + ply : 0;
    const store = best > MATE - 1000 ? best + ply : best < -MATE + 1000 ? best - ply : best;
    tt.set(key, { d, v: store, f: best <= a0 ? 2 : best >= beta ? 1 : 0, m: bestM });
    if (tt.size > 400000) tt.clear();
    return best;
  }
  // Iterative deepening at the root. With noise every root move gets an exact score (so a weaker Sapphire can pick a
  // slightly worse one); without, the usual narrow-window search.
  let ranked = order(rootLegal, 0, 0).map(m => ({ m, v: 0 })), done = 0;
  for (let d = 1; d <= depth; d++) {
    const iter = [];
    let alpha = -INF;
    for (const r of ranked) {
      make(s, r.m); path.push(s.hash);
      let v;
      if (noise > 0 || !iter.length) v = -negamax(d - 1, -INF, noise > 0 ? INF : -alpha, 1, true);
      else {
        v = -negamax(d - 1, -alpha - 1, -alpha, 1, true);
        if (v > alpha && !stop) v = -negamax(d - 1, -INF, -alpha, 1, true);
      }
      path.pop(); unmake(s);
      if (stop) break;
      iter.push({ m: r.m, v });
      if (v > alpha) alpha = v;
    }
    if (stop && iter.length < ranked.length) {
      // Out of time partway: keep this depth's answer only if its best beat the last full depth's best move.
      if (done && iter.length) {
        const best = iter.reduce((a, c) => (c.v > a.v ? c : a));
        if (best.m !== ranked[0].m && best.v > ranked[0].v) ranked = [best, ...ranked.filter(r => r.m !== best.m)];
      }
      break;
    }
    iter.sort((a, c) => c.v - a.v);
    ranked = iter; done = d;
    if (Math.abs(ranked[0].v) > MATE - 1000 && !noise) break;   // a forced mate found: no need to look deeper
    if (Date.now() > deadline) break;
  }
  let pick = ranked[0];
  if (noise > 0 && !evalOnly) {
    let best = -Infinity;
    for (const r of ranked) {
      const v = Math.abs(r.v) > MATE - 1000 ? r.v : r.v + gauss(rng) * noise;
      if (v > best) { best = v; pick = r; }
    }
  }
  const top = ranked[0].v;
  const mate = Math.abs(top) > MATE - 1000 ? Math.sign(top) * Math.ceil((MATE - Math.abs(top)) / 2) : null;
  return { move: uciOf(pick.m), score: top, mate, depth: done, nodes };
}
// The score from White's side, for the evaluation bar.
export const whiteScore = (s, r) => (s.turn ? -1 : 1) * r.score;
export const whiteMate = (s, r) => (r.mate == null ? null : (s.turn ? -1 : 1) * r.mate);
