// Sapphire's thinking for Frixion Chess (v4.85, #126), off the page's main thread so the board never freezes.
// The page sends { id, fen, moves, mode, elo, timeMs, seed } and gets back { id, move, score, mate, depth, white, whiteMate }:
//   mode 'move': Sapphire's move at that Elo (its search, plus the mistakes a player of that rating makes);
//   mode 'eval': how the position stands, for the evaluation bar (full strength, no mistakes).
// Scores are centipawns; white / whiteMate are from White's side, the bar's.
import { START_FEN, replay, think, sapphireLevel, whiteScore, whiteMate } from './engine.js?v=1';

let rngState = 0;
const rng = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

self.onmessage = e => {
  const q = e.data || {};
  try {
    const r = replay(Array.isArray(q.moves) ? q.moves : [], q.fen || START_FEN);
    rngState = (Number(q.seed) >>> 0) || ((Math.random() * 4294967296) >>> 0);
    let out;
    if (q.mode === 'eval') out = think(r.s, { depth: 64, timeMs: Math.max(60, Math.min(2000, Number(q.timeMs) || 400)), history: r.hashes, evalOnly: true });
    else {
      const lv = sapphireLevel(q.elo);
      out = think(r.s, { ...lv, timeMs: Number(q.timeMs) > 0 ? Math.min(lv.timeMs, Number(q.timeMs)) : lv.timeMs, history: r.hashes, rng });
    }
    self.postMessage({ id: q.id, move: out.move, score: out.score, mate: out.mate, depth: out.depth, white: whiteScore(r.s, out), whiteMate: whiteMate(r.s, out) });
  } catch (err) {
    self.postMessage({ id: q.id, error: String(err && err.message || err) });
  }
};
