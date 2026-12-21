Stockfish for the Owner's game BOT in Frixion Chess (v4.87)

- Files: `stockfish-19-lite-single.js` and `stockfish-19-lite-single.wasm`, the "lite, single-threaded" build of
  Stockfish.js 19 (needs no cross-origin isolation, runs as a plain Web Worker). Unchanged from the npm package
  `stockfish@19.0.2` (https://www.npmjs.com/package/stockfish), downloaded from unpkg on 2026-12-21. Their sha256
  matched the package's published integrity values.
- Source code: https://github.com/nmrugg/stockfish.js (engine: https://github.com/official-stockfish/Stockfish).
- License: GPL v3, in `Copying.txt` next to them.
- Used by `games/chess/chess.js` (stockfishMove) only while the game BOT is on, which only the real Owner can turn on.
  If it can't load, the BOT plays Sapphire at full strength instead.
