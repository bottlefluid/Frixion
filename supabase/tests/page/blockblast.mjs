// Block Blast with a real mouse or a real finger: node blockblast.mjs desk|up|phone (in a copy of Frixion, see _cloud/test.md)
import { launch, sleep } from './browsers.mjs';
const kind = process.argv[2] || 'desk', touch = kind !== 'desk', skip = process.argv[3] || '';
const X = await launch(touch ? 9491 : 9492, process.env.WHO || 'Tester', touch ? { phone: kind === 'up' ? 'up' : true } : { size: process.env.SIZE || '1280,800' });
const { ev, J, send, shot } = X, pic = n => shot('bb-' + kind + (process.env.TAG || '') + '-' + n);
let bad = 0; const check = (what, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + JSON.stringify(info))); };
setTimeout(() => { console.log('OUT OF TIME'); X.close().then(() => process.exit(2)); }, 105000);
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const down = (x, y) => touch ? X.touch('touchStart', [[x, y]]) : mouse('mousePressed', x, y), move = (x, y) => touch ? X.touch('touchMove', [[x, y]]) : mouse('mouseMoved', x, y), up = (x, y) => touch ? X.touch('touchEnd', []) : mouse('mouseReleased', x, y);
// Where a pointer has to go (window pixels) so that the held piece sits exactly on row r, column c
const aim = (i, r, c) => J(`(() => { const s = bbState, p = s.tray[i], a = bbSlot(i), R = s.cv.getBoundingClientRect(), C = s.cell, w = p.sh.w * C, h = p.sh.h * C, z = window.uiZoom || 1, X = s.pad + c * C, Y = s.pad + r * C;
  const px = ${touch} ? a.x + (X - (a.x - w / 2)) / 1.3 : X + w / 2, py = ${touch} ? a.y + (Y - (a.y - (s.wide ? .5 : 1) * C - h)) / 1.35 : Y + h / 2;
  return [[(R.left + a.x) * z, (R.top + a.y) * z], [(R.left + px) * z, (R.top + py) * z]]; })()`.replace(/\bi\b(?=\]|\))/g, i).replace('+ r *', '+ ' + r + ' *').replace('+ c *', '+ ' + c + ' *'));
async function drag(i, r, c, { hold } = {}) {
  const [[x0, y0], [x1, y1]] = await aim(i, r, c);
  await down(x0, y0); for (let k = 1; k <= 6; k++) { await move(x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6); await sleep(24); }
  if (hold) await hold(); await up(x1, y1); await sleep(60);
}
console.log(await X.login());
await ev(`setGameApi(); ${process.env.PRE || ''}; localStorage.removeItem(bbKey()); UC.blastScore = ${process.env.BEST || 0}; openGame('blockblast'); await zz(700); return 1`);
await pic('build'); await sleep(2600); await pic('start');
const fit = await J("(() => { const g = document.getElementById('game-stage'), w = document.querySelector('.bb-wrap').getBoundingClientRect(); return { over: g.scrollHeight - g.clientHeight, side: g.scrollWidth - g.clientWidth, cell: bbState.cell, wide: bbState.wide, w: w.width, h: w.height, dpr: bbState.dpr }; })()"); console.log(JSON.stringify(fit));
check('the whole game fits without scrolling', fit.over <= 0 && fit.side <= 0, fit);
const b = await J("(() => { const r = document.querySelector('.bb-home .ts-btn').getBoundingClientRect(), z = window.uiZoom || 1; return [(r.left + r.width / 2) * z, (r.top + r.height / 2) * z]; })()");
if (touch) { await X.touch('touchStart', [b]); await X.touch('touchEnd', []); } else await X.click(...b);
await sleep(900); check('Play starts a game with three pieces', await ev('return bbState.running && bbState.tray.every(Boolean) && bbState.score === 0') === true); await pic('dealt');
// a set position: bottom row full but for its last 4, and a column that ends in the same corner
const set = (board, tray, more = '') => ev(`const s = bbState; s.board = ${JSON.stringify(board)}.join('').split('').map(Number); s.tray = ${JSON.stringify(tray)}.map((t, i) => t && { sh: BB_SHAPES.find(h => h.cells.map(c => c.join('')).join() === t), co: i * 2 + 1 }); s.land.fill(0); s.words = []; ${more}; bbWake(); await zz(120); return s.tray.map(t => !!t).join()`);
const L4 = '00,10,20,30', B4 = '00,01,02,03', SQ = '00,01,10,11';
await set(['00000000', '00000000', '00000000', '00300000', '00330000', '00000000', '02200000', '11110000'], [B4, SQ, L4]);
await drag(0, 7, 4, { hold: () => pic('hover') });
let s = await J('({ score: bbState.score, lines: bbState.lines, combo: bbState.combo, row: bbState.board.slice(56).join(""), tray: bbState.tray.map(p => !!p) })');
check('a row clears: 4 cells + 34 points, 1 line, combo 1', s.score === 38 && s.lines === 1 && s.combo === 1 && s.row === '00000000' && s.tray.join() === 'false,true,true', s);
await sleep(60); await pic('clear'); await sleep(900);
await drag(1, 0, 6); s = await J('({ score: bbState.score, miss: bbState.miss, combo: bbState.combo, at: [6, 7, 14, 15].map(i => bbState.board[i]).join("") })');
check('a piece without a clear: only its cells count, the combo stays', s.score === 42 && s.miss === 1 && s.combo === 1 && s.at === '3333', s);
await drag(2, 0, 7); s = await J('({ score: bbState.score, held: bbState.held.hidden, tray: bbState.tray.map(p => !!p) })'); await sleep(300);
check('where it does not fit, the piece goes back to the tray', s.score === 42 && s.tray[2] === true && await ev('return bbState.held.hidden && !bbState.fly') === true, s);
await set(['11110111', '11110111', '11110111', '00002000', '00000000', '00000000', '00000000', '00000000'].map((r, i) => i === 3 ? '00000000' : r), ['00,10,20', SQ, B4], 's.combo = 3; s.miss = 0; s.score = 500; s.shown = 500');
await drag(0, 0, 4, { hold: () => pic('hover3') }); await sleep(100); await pic('clear3a'); await sleep(200); await pic('clear3b'); await sleep(250); await pic('clear3c');
s = await J('({ score: bbState.score, combo: bbState.combo, empty: bbState.board.every(v => !v) })');
check('three rows at once with a combo of 4 on an empty board: 3 + 34 x 3 x 4 + 300', s.score === 500 + 3 + 408 + 300 && s.combo === 4 && s.empty, s);
await sleep(1200);
await ev("closeGame(); await zz(300); return 1"); check('closing pays the Orbs for the lines and saves the best score', await ev('return UC.blastScore') === s.score && await ev('return !bbState && !document.querySelector(".bb-held")') === true, await J('[UC.blastScore, !!bbState]'));
await ev("openGame('blockblast'); await zz(700); return 1"); await pic('kept');
check('the game goes on where it was', await ev('return bbState.kept && bbState.score') === s.score && /Continue/.test(await ev("return document.querySelector('.bb-home').textContent")));
await ev('bbResume(); await zz(700); return 1'); check('Continue brings the pieces back', await ev('return bbState.running && bbState.tray.filter(Boolean).length') === 2);
// a move that leaves no room for the last piece
await set(['10111111', '10111111', '01111111', '11111110', '11111101', '11011111', '11101111', '11110111'], ['00,10', '00,01,02,10,11,12,20,21,22', null], 's.score = 4210; s.shown = 4210; s.lines = 57; s.combo = 0');
await drag(0, 0, 1); await sleep(500); await pic('over1'); await sleep(800); await pic('over2'); await sleep(1000); await pic('over3');
check('no piece fits: the game is over and the result shows', await ev("return bbState.over && !bbState.running && !!document.querySelector('.bb-end')") === true, await J('({ o: bbState.over, b: bbState.board.join(""), t: bbState.tray.map(p => !!p) })'));
check('a finished game is not kept', await ev('return localStorage.getItem(bbKey())') === null);
await ev("document.querySelector('.bb-end .ts-btn').click(); await zz(900); return 1"); check('Play Again starts from nothing', await ev("return bbState.running && bbState.score === 0 && !bbState.board.some(v => v) && document.getElementById('bb-overlay').style.display === 'none'") === true);
await ev("document.querySelector('.bb-gear').click(); await zz(400); return 1"); await pic('menu'); await ev("document.getElementById('bb-go').click(); return 1");
if (touch) {   // a tap never places a piece, and a turned phone gets the right size
  const taps = await ev("const s = bbState; s.tray = [{ sh: BB_SHAPES.find(h => h.h === 4 && h.w === 1), co: 1 }, { sh: BB_SHAPES.find(h => h.big), co: 2 }, { sh: BB_SHAPES.find(h => h.h === 5), co: 3 }]; await zz(100); return 1");
  for (const i of [0, 1, 2]) for (const dy of [-1, 0, .6]) { const [x, y] = await J(`(() => { const a = bbSlot(${i}), R = bbState.cv.getBoundingClientRect(); return [R.left + a.x, R.top + a.y + ${dy} * bbState.cell]; })()`); await down(x, y); await sleep(40); await up(x, y); await sleep(30); }
  check('tapping the pieces places none', taps === 1 && await ev('return bbState.tray.every(Boolean) && !bbState.board.some(v => v)') === true);
  const turn = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 3, mobile: true }); await sleep(700); return J("(() => { const g = document.getElementById('game-stage'), R = bbState.cv.getBoundingClientRect(); return { cell: bbState.cell, wide: bbState.wide, over: g.scrollHeight - g.clientHeight, side: g.scrollWidth - g.clientWidth, dpr: bbState.dpr, in: R.top > 0 && R.bottom <= innerHeight && R.left >= 0 && R.right <= innerWidth }; })()"); };
  for (const [w, h, wide, cell] of [[844, 390, true, 33], [390, 844, false, 39], [568, 320, true, 24], [320, 568, false, 31], [390, 664, false, 39]]) { const g = await turn(w, h); check(`turned to ${w} x ${h}: it fits`, g.wide === wide && g.cell >= cell && g.over <= 0 && g.side <= 0 && g.in, g); await pic('turn' + w); }
  for (const [w, h] of [[844, 340], [375, 553], [390, 844]]) for (const [score, best] of [[99999, 99999], [123456, 234567], [28875000, 28875000]]) {   // long numbers, and the card at the end
    await turn(w, h); const g = await J(`(() => { const s = bbState; s.shown = s.score = ${score}; s.best0 = ${best}; s.lines = 61; bbHud(); const R = e => document.querySelector(e).getBoundingClientRect(), a = R('.bb-score'), b = R('.bb-bestbox'), c = R('.bb-gear'), W = R('.bb-wrap'); return { gap: s.wide ? 9 : Math.min(a.left - b.right, c.left - a.right), in: a.left >= W.left && a.right <= W.right && b.left >= W.left && b.right <= (s.wide ? R('.bb-canvas').left : W.right) }; })()`);
    check(`${score} points with a best of ${best} on ${w} x ${h}: nothing overlaps`, g.gap >= 4 && g.in, g); if (score === 28875000) await pic('long' + w);
  }
  await turn(...(kind === 'up' ? [390, 844] : [844, 390]));
}
// BOT
await ev("gameBotSet(true); return 1"); await sleep(4000); s = await J('({ on: gameBotOn, lines: bbState.lines, score: bbState.score, over: bbState.over })'); await pic('bot'); check('BOT plays and clears lines', s.on && s.lines >= 5 && !s.over, s);
await ev("gameBotSet(false); closeGame(); return 1");
if (X.errs.length) { bad++; console.log(X.errs.join('\n')); }
console.log(bad ? bad + ' FAILED' : 'all passed'); await X.close(); process.exit(bad ? 1 : 0);
