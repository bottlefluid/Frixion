// Chess online in the page (2026-12-21): the evaluation bar in games between players, and the Owner's BOT playing them.
// Tester (the Owner) is on the page; Sumi plays through the server route with a token of their own.
const { check, wait, until } = T;
const E = await import('/games/chess/engine.js?v=3');
const $q = s => document.querySelector('.chs ' + s), peek = () => chessLive._peek();
const click = s => { const e = $q(s); if (e) e.click(); return !!e; };
const bot = on => { const b = $('fg-bot-btn'); if (/ON/.test(b.textContent) !== on) b.click(); };
const label = () => $q('.chs-eval-lbl').textContent, tall = () => parseFloat($q('.chs-eval-w').style.height), barShown = () => $q('.chs-evalbar').getBoundingClientRect().width > 0;
const says = () => $q('.chs-status').textContent;
const signIn = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: authEmail('Sumi'), password: authPass('pass1'), returnSecureToken: true }) });
const sumiToken = (await signIn.json()).idToken;
const sumi = async (action, body) => (await fetch(ADMIN_API + '/chess', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ token: sumiToken, action, ...body }) })).json();
const made = [], run = Date.now().toString(36);
const START = E.START_FEN, OPEN = { moves: ['e2e4', 'e7e5'], fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' };
// a game already under way (straight into the database), opened in the window
async function begin(more = {}) {
  const id = `gpage${run}${made.length}x`, now = Date.now();
  made.push(id);
  await T.put('chessGames/' + id, { kind: 'game', status: 'active', players: ['Tester', 'Sumi'], from: 'Tester', to: 'Sumi', white: 'Tester', black: 'Sumi', tc: 5, color: 'white', rated: false, at: now,
    reps: [], clock: { w: 300000, b: 300000 }, turnSince: now, moveAt: now, ratings: { w: 1200, b: 1200 }, bets: { w: 0, b: 0 }, ready: { w: true, b: true }, moves: [], fen: START, ...more });
  chessLive.openGame(id);
  await until(() => peek().id === id && peek().board > 0);
  return id;
}
const reply = async id => { const d = await T.doc('chessGames/' + id); if (d.status !== 'active' || d.fen.split(' ')[1] !== (d.white === 'Sumi' ? 'w' : 'b')) return; const L = E.legalMoves(E.fromFen(d.fen)); await sumi('move', { id, uci: E.uciOf(L[Math.floor(L.length / 2)]), ply: d.moves.length }); };
const prefs = localStorage.getItem('frixion_chess_prefs'), realCall = window.orbsCall;
try {
  localStorage.removeItem('frixion_chess_prefs');
  check('Tester logs in', await T.login('Tester'));
  document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
  await T.patch('users/Tester', { chessIn: null });   // (an old "accepted" would open that game)
  await wait(500);
  openGame('chess');
  check('chess opens on its lobby', !!await until(() => chessLive && peek().view === 'lobby'), chessLive && peek());
  check('the Owner has the BOT switch', !$('fg-bot-btn').classList.contains('hidden'));

  let id = await begin(OPEN);
  check('the evaluation bar shows in an online game', barShown() && !!await until(() => /^[+-]?\d/.test(label()) && tall() > 0), { shown: barShown(), label: label() });
  bot(true);
  check('BOT plays the Owner\'s move by itself', !!await until(() => peek().moves.length >= 3 && !peek().pending, 9000), peek());
  check('...and leaves the other side\'s to them', (await wait(500), peek().moves.length === 3 && /Waiting for/.test(says())), says());
  await reply(id);
  check('...and answers the next one', !!await until(() => peek().moves.length >= 5, 6000), peek());
  click('.chs-mv');
  await reply(id);
  check('looking back at earlier moves stays put while BOT plays on', !!await until(() => peek().moves.length >= 7, 6000) && peek().viewPly === 1 && /earlier move/.test(says()), peek());
  click('[data-act="nav"][data-v="last"]');
  check('little clock used', parseInt($q('.chs-pbar-bot .chs-clock').textContent, 10) >= 4, $q('.chs-pbar-bot .chs-clock').textContent);

  click('[data-act="menu"]'); click('[data-k="evalBar"]');
  check('the menu turns the bar off', !barShown());
  chessLive.openGame(id);
  check('...and it stays off when the game is opened again', !!await until(() => peek().board > 0 && peek().moves.length >= 7) && !barShown());
  click('[data-act="menu"]'); click('[data-k="evalBar"]'); click('[data-act="menu"]');
  check('...and on again', barShown());

  bot(false);
  await until(() => !peek().pending);
  await reply(id);
  check('BOT off: the Owner can move by hand', !!await until(() => /Your turn/.test(says()) && $q('.chs-sq.can'), 6000), says());

  let sent = 0;
  window.orbsCall = async (route, body) => { if (route === 'chess' && body.action === 'move') { sent++; throw Object.assign(new Error('Refused for a test.'), { status: 409 }); } return realCall(route, body); };
  bot(true);
  await until(() => sent > 0, 5000);
  await wait(1500);
  check('a refused move isn\'t sent again in a tight loop', sent === 1, sent);
  window.orbsCall = realCall;
  T.errorToasts.splice(0);   // (the one it was meant to show)
  check('...and BOT goes on afterwards', !!await until(() => { const n = peek().moves.length; return n % 2 === 1 && !peek().pending; }, 7000), peek());
  await reply(id);
  await sumi('resign', { id });
  check('the other side resigns: the bar shows the result and BOT stops', !!await until(() => peek().over && label() === '1-0' && !peek().thinking, 5000), { label: label(), p: peek() });

  bot(false);
  id = await begin({ white: 'Sumi', black: 'Tester', fen: '1r4k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', moves: ['@1r4k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1'] });
  check('Black sees the bar the other way up, with mate as M1', $q('.chs-evalbar').classList.contains('flip') && !!await until(() => label() === 'M1' && tall() === 0), { label: label(), tall: tall() });
  bot(true);
  check('BOT plays the mate', !!await until(() => peek().over && label() === '0-1', 6000), { label: label(), p: peek() });

  await wait(450);   // (the result card ignores clicks for its first moment)
  click('[data-act="newgame"]');
  await wait(600);
  check('New game with BOT on: the lobby is there to use', peek().view === 'lobby' && peek().botOn && !!$q('[data-act="find"]'), peek());
  bot(false);
  click('[data-act="find"]');
  await until(() => peek().queued);
  bot(true);
  await wait(500);
  check('BOT turned on in the queue waits for the game', peek().view === 'lobby' && peek().queued, peek());
  bot(false);
  click('[data-act="unqueue"]');
  closeGame();
  check('closing the window ends everything', peek().view === 'none' && peek().stockfish === 'off' && !peek().botOn, peek());
  await wait(400);
  check('Sumi logs in', await T.login('Sumi'));
  openGame('chess');
  check('Sumi has no BOT switch', $('fg-bot-btn').classList.contains('hidden'));
  closeGame();
} finally {
  window.orbsCall = realCall;
  if (prefs == null) localStorage.removeItem('frixion_chess_prefs'); else localStorage.setItem('frixion_chess_prefs', prefs);
  for (const id of made) await T.patch('chessGames/' + id, { status: 'cancelled', players: [] }).catch(() => {});
}
return T.report();
