// Tests for games/chess/engine.js (v4.85, #126): the rules (perft move counts on the standard test positions),
// notation, how games end, and Sapphire. No database needed: run it with plain node.
// DEEP=1 also runs the long perft counts (a few million positions each).
import * as C from '../../games/chess/engine.js';
import { cantMate } from '../../functions/_lib/frixion-chess.js';

let pass = 0, fail = 0;
const section = t => console.log('\n' + t);
const check = (label, ok, info) => {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { fail++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 400) : '')); }
};

function perft(s, d) {
  if (d === 0) return 1;
  const list = C.legalMoves(s);
  if (d === 1) return list.length;
  let n = 0;
  for (const m of list) { C.make(s, m); n += perft(s, d - 1); C.unmake(s); }
  return n;
}
// Every position two moves deep: the hash kept up move by move must match one made from scratch.
function hashesAgree(s, d) {
  if (C.fromFen(C.toFen(s)).hash !== s.hash) return false;
  if (d === 0) return true;
  for (const m of C.legalMoves(s)) { C.make(s, m); const ok = hashesAgree(s, d - 1); C.unmake(s); if (!ok) return false; }
  return true;
}

const POS = {
  start: C.START_FEN,
  kiwipete: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  pos3: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  pos4: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
  pos4b: 'r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1',
  pos5: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
  pos6: 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
};
const PERFT = [
  ['start', [20, 400, 8902, 197281], 4865609],
  ['kiwipete', [48, 2039, 97862], 4085603],
  ['pos3', [14, 191, 2812, 43238, 674624], 11030083],
  ['pos4', [6, 264, 9467], 422333],
  ['pos4b', [6, 264, 9467], 422333],
  ['pos5', [44, 1486, 62379], 2103487],
  ['pos6', [46, 2079, 89890], 3894594],
];

section('1. Move generation (perft)');
for (const [name, counts, deep] of PERFT) {
  const s = C.fromFen(POS[name]);
  const got = counts.map((_, i) => perft(s, i + 1));
  check(`${name}: ${counts.join(', ')}`, got.every((n, i) => n === counts[i]), got);
  check(`${name}: the position is back as it was`, C.toFen(s) === POS[name] && s.hash === C.fromFen(POS[name]).hash, C.toFen(s));
  if (process.env.DEEP) { const t = Date.now(), n = perft(s, counts.length + 1); check(`${name}: depth ${counts.length + 1} = ${deep} (${Date.now() - t} ms)`, n === deep, n); }
}
check('Hashes agree two moves deep (kiwipete)', hashesAgree(C.fromFen(POS.kiwipete), 2));
check('Hashes agree two moves deep (pos4, castling + promotions)', hashesAgree(C.fromFen(POS.pos4), 2));
check('Hashes agree after en passant', hashesAgree(C.fromFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), 2));

section('2. Positions and notation');
for (const f of Object.values(POS)) check(`FEN round trip: ${f.split(' ')[0].slice(0, 24)}...`, C.toFen(C.fromFen(f)) === f, C.toFen(C.fromFen(f)));
for (const bad of ['', 'nonsense', '8/8/8/8/8/8/8/8 w - - 0 1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP w KQkq - 0 1', 'kk6/8/8/8/8/8/8/K7 w - - 0 1']) {
  let threw = false; try { C.fromFen(bad); } catch { threw = true; }
  check(`Refuses a bad position: "${bad.slice(0, 30)}"`, threw);
}
const sanOf = (fen, uci) => { const s = C.fromFen(fen); return C.san(s, C.findMove(s, uci)); };
check('e4', sanOf(C.START_FEN, 'e2e4') === 'e4');
check('Nf3', sanOf(C.START_FEN, 'g1f3') === 'Nf3');
check('Rad1 / Rfd1 (same rank)', sanOf('4k3/8/8/8/8/8/8/R4RK1 w - - 0 1', 'a1d1') === 'Rad1' && sanOf('4k3/8/8/8/8/8/8/R4RK1 w - - 0 1', 'f1d1') === 'Rfd1');
check('R1a2 / R4a2 (same file)', sanOf('4k3/8/8/8/R7/8/8/R3K3 w - - 0 1', 'a1a2') === 'R1a2' && sanOf('4k3/8/8/8/R7/8/8/R3K3 w - - 0 1', 'a4a2') === 'R4a2');
check('Nbd2', sanOf('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1', 'b1d2') === 'Nbd2');
check('O-O and O-O-O', sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1') === 'O-O' && sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1c1') === 'O-O-O');
check('e8=Q+ and e8=N', sanOf('k7/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7e8q') === 'e8=Q+' && sanOf('k7/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7e8n') === 'e8=N');
check('exd6 (en passant)', sanOf('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6') === 'exd6');
check('Can\'t castle through check', !C.findMove(C.fromFen('r3k2r/8/8/8/8/8/5r2/R3K2R w KQkq - 0 1'), 'e1g1'));
check('Can\'t castle out of check', !C.findMove(C.fromFen('r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1'), 'e1c1'));
check('Can castle when only b1 is attacked', !!C.findMove(C.fromFen('r3k2r/8/8/8/8/8/1r6/R3K2R w KQkq - 0 1'), 'e1c1'));
check('A pinned piece can\'t move', !C.findMove(C.fromFen('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1'), 'e2c3'));
check('Promotes to all four pieces', C.legalMoves(C.fromFen('k7/4P3/8/8/8/8/8/4K3 w - - 0 1')).filter(m => C.movePromo(m)).length === 4);

section('3. How games end');
let r = C.replay(['f2f3', 'e7e5', 'g2g4', 'd8h4']);
let st = C.gameStatus(r.s, r.keys);
check('Fool\'s mate: Qh4#, 0-1 by checkmate', r.sans[3] === 'Qh4#' && st.over && st.result === '0-1' && st.reason === 'checkmate', { sans: r.sans, st });
st = C.gameStatus(C.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'));
check('Stalemate', st.over && st.reason === 'stalemate' && st.result === '1/2-1/2', st);
check('King vs king is a draw', C.gameStatus(C.fromFen('8/8/8/8/8/8/8/K1k5 w - - 0 1')).reason === 'material');
check('King and bishop vs king is a draw', C.gameStatus(C.fromFen('8/8/8/8/8/8/8/KB2k3 w - - 0 1')).reason === 'material');
check('Bishops on the same color: a draw', C.gameStatus(C.fromFen('8/8/8/8/8/8/2b5/KB2k3 w - - 0 1')).reason === 'material');
// Running out of time against someone who can never checkmate is a draw. White has the pieces named first.
const never = (mine, theirs) => cantMate(`4k3/${theirs}/8/8/8/8/8/${mine}`, 'w');
check('Out of time: a lone king, a knight against queens, and one-color bishops against rooks, queens or their own color can\'t win',
  never('4K3', 'q7') && never('1N2K3', '8') && never('1N2K3', 'qq6') && never('1B2K3', '8') && never('1B2K3', 'q7') && never('1B2K3', 'r7') && never('1B2K3', '1b6'));
check('...but these can',
  ['r7', 'b7', 'n7', 'p7'].every(t => !never('1N2K3', t)) && ['b7', 'n7', 'p7'].every(t => !never('1B2K3', t)) && !never('1NN1K3', '8') && !never('1BN1K3', '8') && !never('1BB1K3', '8') && !never('R3K3', '8') && !never('4K2P', '8'));
check('Two knights can still play on', !C.gameStatus(C.fromFen('4k3/8/8/8/8/8/8/1NN1K3 w - - 0 1')).over);
r = C.replay(['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1']);
check('Twice isn\'t a repetition yet', !C.gameStatus(r.s, r.keys).over);
r = C.replay(['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']);
st = C.gameStatus(r.s, r.keys);
check('Threefold repetition', st.over && st.reason === 'repetition', st);
r = C.replay(['a1a2'], '4k3/8/8/8/8/8/8/R3K3 w - - 99 80');
check('Fifty moves without a capture or pawn move', C.gameStatus(r.s, r.keys).reason === 'fifty');
let threw = false; try { C.replay(['e2e5']); } catch { threw = true; }
check('replay() refuses an illegal move', threw);
// En passant and repetition: like FIDE, the square only makes a position different when the capture is really legal.
const sameKey = (fen, ep) => C.repKey(C.fromFen(fen)) === C.repKey(C.fromFen(fen.replace(` ${ep} `, ' - ')));
check('En passant pinned along the rank: same repetition key as without it', sameKey('4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1', 'd6'));
check('En passant pinned on a diagonal: same key', sameKey('4k3/6b1/8/3pP3/8/2K5/8/8 w - d6 0 1', 'd6'));
check('En passant that leaves the king in check: same key', sameKey('2b4k/8/8/3pP3/6K1/8/8/8 w - d6 0 1', 'd6'));
check('En passant pinned, Black to move: same key', sameKey('8/8/8/8/k2Pp2R/8/8/4K3 b - d3 0 1', 'd3'));
check('A legal en passant: a different key (both colors)', !sameKey('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'd6') && !sameKey('4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1', 'd3'));
check('En passant that gets the king out of check: a different key', !sameKey('4k3/8/8/3Pp3/5K2/8/8/8 w - e6 0 1', 'e6'));
check('One pawn pinned, the other free: a different key', !sameKey('4k3/6b1/8/2PpP3/8/2K5/8/8 w - d6 0 1', 'd6'));
// Right after ...d7-d5 the en passant can't be played (the rook on h5 would give check), so the kings walking away
// and back twice makes three times: a draw. With a real en passant chance that first position is a different one.
const shuffle = ['a5a4', 'e8e7', 'a4a5', 'e7e8'];
r = C.replay(shuffle, '4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1');
check('Back once after an en passant that can\'t be played: not a repetition yet', !C.gameStatus(r.s, r.keys).over);
r = C.replay([...shuffle, ...shuffle], '4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1');
st = C.gameStatus(r.s, r.keys);
check('Back twice: threefold repetition (it counts the first position)', st.over && st.reason === 'repetition', st);
r = C.replay([...shuffle, ...shuffle], '4k3/8/8/K2pP3/8/8/8/8 w - d6 0 1');
st = C.gameStatus(r.s, r.keys);
check('Same, but the en passant was legal: not a repetition', !st.over, st);
// Every position in a tree full of en passant chances, legal and not (pos3 has the rook pins): repKey keeps the square
// exactly when legalMoves() has the capture, and leaves the position as it was.
{
  const seen = { legal: 0, notLegal: 0 }, wrong = [];
  const walk = (s, d) => {
    const fen = C.toFen(s), hash = s.hash, kept = C.repKey(s).split(' ')[3] !== '-';
    const can = s.ep >= 0 && C.legalMoves(s).some(m => C.isCapture(m) && C.moveTo(m) === s.ep);
    if (s.ep >= 0) seen[can ? 'legal' : 'notLegal']++;
    if (kept !== can || C.toFen(s) !== fen || s.hash !== hash) wrong.push(fen);
    if (d) for (const m of C.legalMoves(s)) { C.make(s, m); walk(s, d - 1); C.unmake(s); }
  };
  walk(C.fromFen(POS.pos3), 4); walk(C.fromFen(POS.kiwipete), 2);
  check(`repKey matches the legal moves (${seen.legal} positions with a legal en passant, ${seen.notLegal} without)`, !wrong.length && seen.legal > 0 && seen.notLegal > 0, wrong.slice(0, 3));
}

section('4. Sapphire');
let res = C.think(C.fromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), { depth: 2, timeMs: 2000 });
check('Finds mate in 1 (Rd8#)', res.move === 'd1d8' && res.mate === 1, res);
res = C.think(C.fromFen('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1'), { depth: 5, timeMs: 4000 });
check('Finds mate in 2 (two rooks)', res.mate === 2, res);
res = C.think(C.fromFen('4k3/8/8/8/3q4/8/8/3RK3 w - - 0 1'), { depth: 3, timeMs: 2000 });
check('Takes a free queen', res.move === 'd1d4', res);
res = C.think(C.fromFen('4k3/8/8/8/8/8/3q4/4K3 w - - 0 1'), { depth: 3, timeMs: 2000 });
check('Takes the queen next to its king', res.move === 'e1d2', res);
res = C.think(C.fromFen('7k/8/8/8/8/8/R7/1R4K1 b - - 0 1'), { depth: 5, timeMs: 4000 });
check('Sees it is getting mated (black, mate against it)', res.mate != null && res.mate < 0 || res.score < -400, res);
const t0 = Date.now();
res = C.think(C.fromFen(POS.kiwipete), { depth: 30, timeMs: 300 });
check(`Stops on time (asked 300 ms, took ${Date.now() - t0} ms)`, Date.now() - t0 < 700 && !!C.findMove(C.fromFen(POS.kiwipete), res.move), res);
const s0 = C.fromFen(C.START_FEN);
check('The start position is level', C.evaluate(s0) === 0);
let seed = 7;
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const lv = C.sapphireLevel(250);
let legalAll = true;
for (let i = 0; i < 20; i++) { const x = C.think(s0, { ...lv, timeMs: 100, rng }); if (!C.findMove(s0, x.move)) legalAll = false; }
check('At 250 every move is still legal', legalAll);
check('Levels: 250 is depth 1, 2500 is depth 7', C.sapphireLevel(0).depth === 1 && C.sapphireLevel(9999).depth === 7 && C.sapphireLevel(9999).elo === 2500);
check('Levels: no mistakes added at 2200 and up', C.sapphireLevel(2200).noise === 0 && C.sapphireLevel(2500).randomChance === 0);
res = C.think(C.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), { depth: 3 });
check('No moves: no move and a level score (stalemate)', res.move === null && res.score === 0);
// A whole game, Sapphire against itself (fast settings): every move legal, and it ends.
{
  let s = C.fromFen(C.START_FEN), keys = [C.repKey(s)], hashes = [s.hash], plies = 0, end = null, bad = null;
  while (plies < 300) {
    st = C.gameStatus(s, keys);
    if (st.over) { end = st; break; }
    const lvl = C.sapphireLevel(plies % 2 ? 1400 : 2000);
    const x = C.think(s, { ...lvl, timeMs: 40, history: hashes, rng });
    const m = C.findMove(s, x.move);
    if (!m) { bad = x; break; }
    s = C.play(s, m); keys.push(C.repKey(s)); hashes.push(s.hash); plies++;
  }
  check(`Self-play: ${plies} legal moves${end ? ', ended by ' + end.reason + ' ' + end.result : ' (move cap)'}`, !bad, bad);
}

section('5. The Owner\'s board edits (v4.87)');
{
  const after = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';   // (1. e4 e5)
  let e = C.editFen(after, 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w');
  check('editFen: queen taken off, castling kept, en passant gone, move 2, the fifty-move count starts over',
    e.fen === 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', e);
  e = C.editFen(after, 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b');
  check('editFen: switching to Black keeps the move number; Black moving then makes it 3',
    e.fen === 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2' && C.toFen(C.play(C.fromFen(e.fen), C.findMove(C.fromFen(e.fen), 'b8c6'))).endsWith(' w KQkq - 1 3'), e);
  check('editFen: a rook off its square loses that castling right for good',
    C.editFen(after, 'rnbqkbn1/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w').fen.split(' ')[2] === 'KQq'
    && C.editFen('rnbqkbn1/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQq - 0 2', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w').fen.split(' ')[2] === 'KQq');
  check('editFen refuses: no or two kings, a pawn on the first or last row, the waiting side in check, no change, junk',
    /one king/.test(C.editFen(after, '8/8/8/8/8/8/8/4K3 w').error) && /one king/.test(C.editFen(after, 'k6k/8/8/8/8/8/8/4K3 w').error)
    && /last row/.test(C.editFen(after, 'k6P/8/8/8/8/8/8/4K3 w').error) && /last row/.test(C.editFen(after, 'k7/8/8/8/8/8/8/p3K3 w').error)
    && /in check/.test(C.editFen(after, 'k7/8/8/8/8/8/8/R3K3 w').error) && /Nothing changed/.test(C.editFen(after, after).error)
    && !!C.editFen(after, 'hello w').error && !!C.editFen(after, 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR x').error);
  const b = C.fromFen(after), sq = n => (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97;
  check('editBoard put: a white queen on d5; a king put elsewhere moves there; a king can\'t be covered',
    C.editBoard(after, { t: 'put', sq: sq('d5'), code: 'wQ' }).fen.startsWith('rnbqkbnr/pppp1ppp/8/3Qp3/')
    && C.editBoard(after, { t: 'put', sq: sq('e3'), code: 'wK' }).fen.startsWith('rnbqkbnr/pppp1ppp/8/4p3/4P3/4K3/PPPP1PPP/RNBQ1BNR w kq ')
    && /king/.test(C.editBoard(after, { t: 'put', sq: sq('e8'), code: 'wQ' }).error) && !!b);
  check('editBoard move: any piece anywhere (checking the side that moves next is fine), the turn goes to the other color, a pawn on its last row becomes a queen',
    C.editBoard(after, { t: 'move', from: sq('d8'), to: sq('d2') }).fen === 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPq1PPP/RNBQKBNR w KQkq - 0 2'
    && C.editBoard(after, { t: 'move', from: sq('g8'), to: sq('f3') }).fen === 'rnbqkb1r/pppp1ppp/8/4p3/4P3/5n2/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    && C.editBoard('k7/4P3/8/8/8/8/8/4K3 w - - 0 1', { t: 'move', from: sq('e7'), to: sq('e8') }).fen === 'k3Q3/8/8/8/8/8/8/4K3 b - - 0 1');
  check('editBoard move: uncovering your own king, so it could be taken, is refused',
    /in check/.test(C.editBoard('4k3/4r3/8/8/8/8/8/4R1K1 w - - 0 1', { t: 'move', from: sq('e7'), to: sq('a7') }).error || ''));
  check('editBoard del and turn: a king can\'t be taken off; an empty square is no change',
    /king/.test(C.editBoard(after, { t: 'del', sq: sq('e1') }).error) && C.editBoard(after, { t: 'del', sq: sq('e3') }).none === true
    && C.editBoard(after, { t: 'del', sq: sq('e4') }).fen.startsWith('rnbqkbnr/pppp1ppp/8/4p3/8/8/') && C.editBoard(after, { t: 'turn' }).fen.split(' ')[1] === 'b');
  r = C.replay(['e2e4', 'e7e5', '@rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'g1f3']);
  check('replay plays through an edit (an Edit entry with no move) and keys after it are new positions',
    r.sans.join() === 'e4,e5,Edit,Nf3' && r.moves[2] === null && r.keys[3].endsWith(' ~1') && r.keys[4].endsWith(' ~1')
    && C.toFen(r.s) === 'rnb1kbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', r.sans);
}

process.exit(summary() ? 1 : 0);
function summary() { console.log(`\n${pass} passed, ${fail} failed`); return fail; }
