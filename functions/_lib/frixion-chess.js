// Frixion Chess online (v4.85, #126; Orb bets v4.86; v4.87: every game 5 minutes, bets chosen after pairing): challenges,
// the public queue and every move of an online game. Each move is checked here with the same rules file the page plays
// with (games/chess/engine.js), and the clocks and the endings (checkmate, time, resigning, draws) are decided here too,
// so nobody can play an illegal move, move for the other side or stop their clock (the real Owner alone may, see edit).
// chessGames/{id} (supabase/sql/021) is written only by this; the players can read it.
//   POST /api/admin/chess { token, action, ... }
//     queue               join the public queue, or keep your place (the page asks again every few seconds while
//                         waiting); pairs you with whoever is waiting, closest rating first (they get a notice too)
//     unqueue             leave it (answers { game } instead when someone was paired with you first)
//     challenge { to, color, rated }   challenge someone (they get a notice: chessIn on their profile)
//     accept / decline { id }   (who was challenged)      cancel { id }   (who sent it)
//     ready { id, orbs }  while choosing bets: put in that many Orbs (0 for none) and say you're ready
//     move { id, uci, ply }    ply: how many moves the game had, so a move sent twice is only played once
//     edit { id, fen, ply }    the real Owner only: the board as they changed it (put, take off or move any piece,
//                              switch the turn); it goes in the move list as '@' + FEN
//     resign / abort / flag / draw { id, answer: offer | accept | decline }      list: your challenges and games
// Every new game is 5 minutes a side (older games keep their own clock).
// Ratings: users.chess = { pts, games, wins, losses, draws }, pts being the rating minus 1200, so a first game adds to
// nothing. Games called off before both sides moved (aborted) don't count.
// Orb bets (v4.87): a paired game starts in status 'bets'. Each player types how many Orbs they put in (any whole number,
// 0 for none) and says ready; you have to put in at least half of what the other player puts in (raising yours past
// that makes them say ready again, with more). When both are ready the game starts, and the stakes come off the Orbs
// balance in that same commit (pot 'held'). The winner gets the whole pot (both amounts); a draw or a called-off game
// gives each side back exactly what was taken (pot 'paid'). So a pot is paid exactly once, and never through the daily
// earn cap. Infinite-Orbs accounts have nothing taken and nothing added, but what they put in still counts in the pot.
// Nobody ready within BETS_MS: the game is called off. (v4.86 games, one equal bet for both, pay out as they did.)
// Sapphire games (in the page) never have bets: the page could fake those.
import { START_FEN, fromFen, toFen, findMove, make, gameStatus, repKey, isEdit, editFen } from '../../games/chess/engine.js';

const TC = 5;                  // minutes a side, every new game (2026-12-21: "Make it so ALL games at 5 minutes")
const BETS_MS = 90000;         // time to choose the bets once paired
const BET_MAX = 1e300;         // (like the Casino and Orb gifts: no cap but what you have; 2 x this still isn't Infinity)
const NO_CLOCK_MOVE_MS = 3 * 86400000;
const FIRST_MOVE_MS = 60000;   // (a clock game: each side gets a minute for its first move, or the game is called off)
const LAG_MS = 300;            // (each move's trip over the network isn't taken off your clock)
const QUEUE_STALE_MS = 30000;
const OPEN_MAX = 10;
const CHALLENGE_MS = 7 * 86400000;
const MAX_PLIES = 1200;
const ELO_BASE = 1200, ELO_K = 32, PTS_FLOOR = 100 - ELO_BASE;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const GAME_ID = /^g[a-z0-9]{8,40}$/;
const START_REP = repKey(fromFen(START_FEN));
const GUEST = 'Guest';

export const chessElo = u => Math.max(100, ELO_BASE + Math.round(Number(u && u.chess && u.chess.pts) || 0));
// Newest first: fx_query lists by id, so an id that counts DOWN with time puts new games and challenges at the top of
// every list (a player with hundreds of old ones still sees the new ones).
const ID_TOP = 36 ** 9 - 1;
const newId = () => 'g' + (ID_TOP - Date.now()).toString(36).padStart(9, '0') + [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join('');
const queueId = name => 'q_' + name;
const sideOf = (d, name) => (d.white === name ? 'w' : d.black === name ? 'b' : null);
// Whose turn: the board's own (the Owner's edits can give a side two turns in a row), else by the number of moves.
const toMove = d => { const t = typeof d.fen === 'string' ? d.fen.split(' ')[1] : ''; return t === 'w' || t === 'b' ? t : (d.moves || []).length % 2 ? 'b' : 'w'; };
// Moves really played: the Owner's edits ('@' + FEN) don't count toward "both sides have moved".
const played = d => (d.moves || []).filter(u => !isEdit(u)).length;
const betsOf = d => ({ w: Math.max(0, Number(d.bets && d.bets.w) || 0), b: Math.max(0, Number(d.bets && d.bets.b) || 0) });
const blockList = doc => new Set(doc && doc.data && Array.isArray(doc.data.list) ? doc.data.list : []);
const gone = t => !t || t.terminated === true || !!(t.terminated && t.terminated.mode === 'real');
const orbsOf = u => (u && typeof u.orbs === 'number' ? u.orbs : 0);   // (never Number(): a string must not pass)

// A bet from the page: 0 when there's none, else a whole number of Orbs (checked again against the balance later).
function betIn(x, fail) {
  if (x === undefined || x === null || x === '' || x === 0 || x === '0') return 0;
  const n = typeof x === 'number' ? x : Number(String(x).replace(/[,\s]/g, ''));
  if (!Number.isInteger(n) || n < 1 || n > BET_MAX) fail(400, 'Put in a whole number of Orbs (0 for none).');
  return n;
}

// How long the side to move has left right now, and whether that's run out. Before both sides' first moves nobody's
// clock runs, but each first move has to come within a minute; with no clock, every move within 3 days.
export function timeState(d, now) {
  if (d.status === 'bets') return { left: Infinity, up: now > (Number(d.betsUntil) || 0) };
  const n = played(d), since = Number(d.turnSince) || now;
  if (!(d.tc > 0)) return { left: Infinity, up: now - since > NO_CLOCK_MOVE_MS };
  if (n < 2) return { left: Infinity, up: now - since > FIRST_MOVE_MS };
  const left = (Number(d.clock && d.clock[toMove(d)]) || 0) - Math.max(0, now - since - LAG_MS);
  return { left, up: left <= 0 };
}
// Whether `side` can never checkmate, whatever both players do (FIDE: running out of time against that is a draw).
// Helpmates count: K+N can mate a king that has a pawn, rook, bishop or knight to block with (K+B vs K+N is mate in the
// corner), but not one with only queens, which can always take the knight. Bishops that all stand on one square color
// can't mate unless the other side has a pawn, a knight or a bishop off that color (rooks and queens can always step in).
export function cantMate(fen, side) {
  const mine = [], theirs = [];
  let r = 0, f = 0;
  for (const ch of String(fen).split(' ')[0]) {
    if (ch === '/') { r++; f = 0; continue; }
    if (ch >= '1' && ch <= '8') { f += Number(ch); continue; }
    const white = ch === ch.toUpperCase(), p = ch.toLowerCase();
    if (p !== 'k') (white === (side === 'w') ? mine : theirs).push({ p, sq: (r + f) % 2 });
    f++;
  }
  if (!mine.length) return true;                                        // a lone king
  if (mine.some(x => x.p === 'p' || x.p === 'q' || x.p === 'r')) return false;
  if (mine.length === 1 && mine[0].p === 'n') return !theirs.some(x => x.p !== 'q');   // K+N
  if (mine.every(x => x.p === 'b' && x.sq === mine[0].sq)) return !theirs.some(x => x.p === 'p' || x.p === 'n' || (x.p === 'b' && x.sq !== mine[0].sq));
  return false;                                                          // two knights, N+B, bishops on both colors
}
// What each side gets back from a bet game's pot: the winner what was taken from them plus the loser's whole amount
// (the whole pot when theirs was taken; an infinite-Orbs loser had nothing taken, but the winner still wins what they
// put in, and a winner who had infinite Orbs at the start never gets back what was never taken), or on a draw or a
// called-off game exactly what was taken.
function potOut(d, result) {
  if (d.pot !== 'held') return null;
  const st = { w: Math.max(0, Number(d.stakes && d.stakes.w) || 0), b: Math.max(0, Number(d.stakes && d.stakes.b) || 0) };
  const win = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
  if (d.bets && typeof d.bets === 'object') {   // (v4.87: each side its own amount)
    const bt = betsOf(d), pot = bt.w + bt.b;
    if (!(pot > 0)) return null;
    if (!win) return st;
    const lose = win === 'w' ? 'b' : 'w';
    return { w: win === 'w' ? st.w + bt[lose] : 0, b: win === 'b' ? st.b + bt[lose] : 0 };
  }
  const bet = Math.max(0, Math.floor(Number(d.bet) || 0));   // (v4.86: one bet, the same for both)
  if (!(bet > 0)) return null;
  return win ? { w: win === 'w' ? st.w + bet : 0, b: win === 'b' ? st.b + bet : 0 } : st;
}
// what one side put in (as putIn in games/chess/chess.js)
function putIn(d, side) { return d.bets && typeof d.bets === 'object' ? betsOf(d)[side] : Math.max(0, Math.floor(Number(d.bet) || 0)); }
function finish(d, result, reason, now) {
  const out = { status: 'over', result, reason, endedAt: now, drawOffer: null };
  if (d.rated !== false && result) {
    const rw = Number(d.ratings && d.ratings.w) || ELO_BASE, rb = Number(d.ratings && d.ratings.b) || ELO_BASE;
    const expect = 1 / (1 + Math.pow(10, (rb - rw) / 400)), score = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
    const dw = Math.round(ELO_K * (score - expect));
    out.delta = { w: dw, b: -dw };
  }
  const payout = potOut(d, result);
  if (payout) { out.pot = 'paid'; out.payout = payout; }
  return out;
}
// The side to move ran out of time (or never made its first move; or, choosing bets, nobody was ready in time)
function timeoutEnd(d, now) {
  if (d.status === 'bets') return finish(d, null, 'bets', now);
  if (played(d) < 2) return finish(d, null, 'abort', now);
  const loser = toMove(d), winner = loser === 'w' ? 'b' : 'w';
  return cantMate(d.fen, winner) ? finish(d, '1/2-1/2', 'timeout', now) : finish(d, winner === 'w' ? '1-0' : '0-1', 'timeout', now);
}
// A new game: 5 minutes a side, and first both players choose their bets (status 'bets'; see ready).
function startGame(base, now) {
  return { kind: 'game', ...base, status: 'bets', tc: TC, bets: { w: 0, b: 0 }, ready: { w: false, b: false }, betsUntil: now + BETS_MS,
    stakes: null, pot: null, moves: [], fen: START_FEN, reps: [START_REP], clock: { w: TC * 60000, b: TC * 60000 },
    turnSince: now, moveAt: now, startedAt: now, drawOffer: null, drawNext: null, result: null, reason: null, delta: null, payout: null };
}
const shown = (id, d) => ({ id, ...d });

// Writes shared by the route and by chessAccountGone.
function kit(env, deps) {
  const { fsGetMany, docName, enc, encAny, infinite } = deps;
  const fieldsOf = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, encAny(v)]));
  const create = (id, d) => ({ update: { name: docName(env, `chessGames/${id}`), fields: fieldsOf(d) }, currentDocument: { exists: false } });
  const set = (id, fields, updateTime) => ({ update: { name: docName(env, `chessGames/${id}`), fields: fieldsOf(fields) },
    updateMask: { fieldPaths: Object.keys(fields).filter(k => fields[k] !== undefined) }, currentDocument: { updateTime } });
  const notice = (name, n) => ({ update: { name: docName(env, `users/${name}`), fields: { chessIn: encAny(n) } }, updateMask: { fieldPaths: ['chessIn'] }, currentDocument: { exists: true } });
  // A stake: off the Orbs balance, only if the profile is exactly as it was read (that's what stops an overdraft). With
  // a notice for the same person it has to be ONE write: a second write to one profile in a commit can never pass an
  // updateTime check (fx_commit restamps the row on every write).
  const take = (name, n, updateTime, note) => (note
    ? { update: { name: docName(env, `users/${name}`), fields: { chessIn: encAny(note) } }, updateMask: { fieldPaths: ['chessIn'] },
        updateTransforms: [{ fieldPath: 'orbs', increment: enc(-n) }], currentDocument: { updateTime } }
    : { transform: { document: docName(env, `users/${name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(-n) }] }, currentDocument: { updateTime } });
  // A finished game's rating changes and pot, one write per player whose profile is still theirs (a profile that's gone,
  // or a name someone new has taken since, gets nothing: no stub profiles, no inherited pots).
  const endWrites = async (d, fin) => {
    const pay = fin.payout || null;
    if (!fin.delta && !(pay && (pay.w > 0 || pay.b > 0))) return [];
    const [pw, pb] = await fsGetMany(env, [`users/${d.white}`, `users/${d.black}`]);
    const out = [];
    for (const [side, p, name] of [['w', pw, d.white], ['b', pb, d.black]]) {
      if (!p || !p.data) continue;
      if (d.auth && d.auth[side] && p.data.authUid !== d.auth[side]) continue;
      const tf = [];
      const orbs = pay ? Math.max(0, Number(pay[side]) || 0) : 0;
      if (orbs > 0 && !infinite(p.data)) tf.push({ fieldPath: 'orbs', increment: enc(orbs) });
      if (fin.delta) {
        const won = fin.result === (side === 'w' ? '1-0' : '0-1'), lost = fin.result === (side === 'w' ? '0-1' : '1-0');
        const pts = Number(p.data.chess && p.data.chess.pts) || 0;
        const delta = Math.max(Number(fin.delta[side]) || 0, PTS_FLOOR - pts);   // (the 100 rating floor is real)
        tf.push({ fieldPath: 'chess.pts', increment: enc(delta) }, { fieldPath: 'chess.games', increment: enc(1) },
          { fieldPath: `chess.${won ? 'wins' : lost ? 'losses' : 'draws'}`, increment: enc(1) });
      }
      if (tf.length) out.push({ transform: { document: docName(env, `users/${name}`), fieldTransforms: tf }, currentDocument: { exists: true } });
      // (the All In easter egg: won with a bet of 10,000 or more)
      if (d.pot === 'held' && putIn(d, side) >= 10000 && fin.result === (side === 'w' ? '1-0' : '0-1') && deps.eggEarned) out.push(...deps.eggEarned(env, name, 'allin'));
    }
    return out;
  };
  return { create, set, notice, take, endWrites };
}

export async function chessRoute(env, b, deps) {
  const { caller, mine, fsGetMany, fsCommit, fsQuery, fsQueryArrayContains, fail, slowDown, rankOf, USERNAME, jailCheck, hackPath,
    infinite, bannedNow, walletPath, fmtOrbsNum, brickCheck, brickedNow, jailedNow } = deps;
  const isOwner = typeof deps.isOwner === 'function' ? deps.isOwner : () => false;   // (the real Owner: edits, either side's moves)
  const { create, set, notice, take, endWrites } = kit(env, deps);
  const canPay = (u, bet) => infinite(u) || orbsOf(u) >= bet;
  // The caller, before a bet: throws (their own page may show the bricked or jailed state that comes with it).
  const checkMyBet = (u, wDoc, hk, bet) => {
    brickCheck(u, wDoc);
    jailCheck(hk, u, me.name, 'bet Orbs on chess');
    if (!canPay(u, bet)) fail(402, `You don't have ${fmtOrbsNum(bet)} Orbs to bet.`);
  };
  // The other player, before a bet: only true/false, so none of their flags reach the caller's page.
  const theyCanBet = (t, wDoc, hk, name) => !gone(t) && !bannedNow(t) && !brickedNow(t, wDoc) && !jailedNow(hk, t, name);
  const authOf = (w, bl) => (typeof w === 'string' && w && typeof bl === 'string' && bl ? { w, b: bl } : undefined);

  const me = await caller(env, b.token);
  const action = String(b.action || '');
  slowDown('chess:' + me.name, 150);
  const now = Date.now();
  const online = () => { if (me.name === GUEST) fail(403, 'Make your own account to play chess online.'); };

  if (action === 'list') {
    const [prof] = await fsGetMany(env, [`users/${me.name}`]);
    mine(prof, me);
    const rows = await fsQueryArrayContains(env, 'chessGames', 'players', me.name, 300);
    const games = rows.filter(r => r.data && r.data.kind === 'game' && GAME_ID.test(r.id)).map(r => shown(r.id, r.data));
    const playing = g => g.status === 'active' || g.status === 'bets';
    const live = games.filter(g => playing(g) || (g.status === 'challenge' && now - (Number(g.at) || 0) < CHALLENGE_MS));
    const past = games.filter(g => g.status === 'over').sort((a, c) => (Number(c.endedAt) || 0) - (Number(a.endedAt) || 0)).slice(0, 10);
    return { ok: true, now, games: [...live.map(g => (playing(g) ? { ...g, timeUp: timeState(g, now).up } : g)), ...past] };
  }

  if (action === 'queue' || action === 'unqueue') {
    const qid = queueId(me.name);
    if (action === 'queue') online();
    let [prof, q, hk] = await fsGetMany(env, [`users/${me.name}`, `chessGames/${qid}`, hackPath(me.name)]);
    let u = mine(prof, me);
    if (action === 'unqueue') {
      // (a pairing may have beaten the leave: then the game is yours, and your place is closed either way so the next
      // queue doesn't hand that game back)
      for (let i = 0; i < 3; i++) {
        if (!q || (q.data.status !== 'queue' && q.data.status !== 'matched')) return { ok: true, now };
        const game = q.data.status === 'matched' && q.data.game ? q.data.game : null;
        if (await fsCommit(env, [set(qid, { status: 'left', at: now }, q.updateTime)])) return game ? { ok: true, now, game } : { ok: true, now };
        [q] = await fsGetMany(env, [`chessGames/${qid}`]);
      }
      fail(409, 'Frixion is busy. Try again.');
    }
    jailCheck(hk, u, me.name, 'play chess');
    if (q && q.data.status === 'matched' && q.data.game) {   // (someone was paired with you since you last asked)
      await fsCommit(env, [set(qid, { status: 'left', at: now }, q.updateTime)]);
      return { ok: true, now, game: q.data.game };
    }
    const myElo = chessElo(u);
    const found = await fsQuery(env, 'chessGames', [['status', 'queue']], 50);
    // Places nobody has asked about for a while (a closed tab) are cleared out here, so they can't crowd the list.
    const stale = found.filter(x => x.id !== qid && x.data.kind === 'queue' && now - (Number(x.data.at) || 0) >= QUEUE_STALE_MS).slice(0, 10);
    if (stale.length) await fsCommit(env, stale.map(x => set(x.id, { status: 'left', at: now }, x.updateTime))).catch(() => {});
    const waiting = found
      .filter(x => x.id !== qid && x.data.kind === 'queue' && now - (Number(x.data.at) || 0) < QUEUE_STALE_MS
        && Array.isArray(x.data.players) && typeof x.data.players[0] === 'string' && USERNAME.test(x.data.players[0]) && x.data.players[0] !== me.name)
      .sort((a, c) => Math.abs((Number(a.data.rating) || ELO_BASE) - myElo) - Math.abs((Number(c.data.rating) || ELO_BASE) - myElo) || (Number(a.data.at) || 0) - (Number(c.data.at) || 0));
    if (waiting.length) {
      const [myBlocks] = await fsGetMany(env, [`users/${me.name}/meta/blocks`]);
      const iBlock = blockList(myBlocks);
      for (const w of waiting.slice(0, 4)) {
        const them = w.data.players[0];
        if (iBlock.has(them)) continue;
        const [tp, tb] = await fsGetMany(env, [`users/${them}`, `users/${them}/meta/blocks`]);
        if (!tp || gone(tp.data) || blockList(tb).has(me.name)) continue;
        const id = newId(), meWhite = crypto.getRandomValues(new Uint8Array(1))[0] < 128;
        const white = meWhite ? me.name : them, black = meWhite ? them : me.name;
        const g = startGame({ players: [white, black], white, black, rated: true, via: 'queue', at: now,
          ratings: { w: meWhite ? myElo : chessElo(tp.data), b: meWhite ? chessElo(tp.data) : myElo },
          auth: authOf(meWhite ? u.authUid : tp.data.authUid, meWhite ? tp.data.authUid : u.authUid) }, now);
        const left = { status: 'left', game: id, at: now };
        const writes = [create(id, g), set(w.id, { status: 'matched', game: id, at: now }, w.updateTime),
          notice(them, { at: now, from: me.name, kind: 'matched', id }),   // (they may have just left the chess window)
          // (my own place always, with a precondition, so two requests at once can't start two games)
          q ? set(qid, left, q.updateTime) : create(qid, { kind: 'queue', players: [me.name], tc: TC, rating: myElo, ...left })];
        if (await fsCommit(env, writes)) return { ok: true, now, game: id, data: shown(id, g) };
        // (they were just paired with someone else, or someone paired with you: look again)
        [prof, q] = await fsGetMany(env, [`users/${me.name}`, `chessGames/${qid}`]);
        if (q && q.data.status === 'matched' && q.data.game) return { ok: true, now, game: q.data.game };
        u = mine(prof, me);
      }
    }
    const entry = { kind: 'queue', players: [me.name], status: 'queue', tc: TC, at: now, rating: myElo, game: null };
    if (await fsCommit(env, [q ? set(qid, entry, q.updateTime) : create(qid, entry)])) return { ok: true, now, queued: true };
    const [again] = await fsGetMany(env, [`chessGames/${qid}`]);
    if (again && again.data.status === 'matched' && again.data.game) return { ok: true, now, game: again.data.game };
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'challenge') {
    online();
    const to = String(b.to || '').trim();
    if (!USERNAME.test(to) || to === me.name) fail(400, 'Pick someone to play.');
    if (to === GUEST) fail(400, 'Guest can\'t play online chess.');
    const color = ['white', 'black', 'random'].includes(b.color) ? b.color : 'random';
    const [prof, them, theirBlocks, myBlocks, hk] = await fsGetMany(env, [`users/${me.name}`, `users/${to}`, `users/${to}/meta/blocks`,
      `users/${me.name}/meta/blocks`, hackPath(me.name)]);
    const u = mine(prof, me);
    jailCheck(hk, u, me.name, 'play chess');
    if (!them || gone(them.data)) fail(404, 'No account has that username.');
    if (blockList(myBlocks).has(to)) fail(403, 'You blocked them. Unblock them first.');
    if (blockList(theirBlocks).has(me.name) && rankOf(u) <= rankOf(them.data)) fail(403, 'You can\'t challenge them.');
    // (newest first, so a pile of old ones can't hide the live ones)
    const sent = await fsQuery(env, 'chessGames', [['from', me.name], ['status', 'challenge']], OPEN_MAX + 5);
    const open = sent.filter(x => now - (Number(x.data.at) || 0) < CHALLENGE_MS);
    const old = sent.filter(x => !open.includes(x)).slice(0, 10);   // (ran out: marked so they stop being counted)
    if (old.length) await fsCommit(env, old.map(x => set(x.id, { status: 'expired', decidedAt: now }, x.updateTime))).catch(() => {});
    if (open.some(x => x.data.to === to)) fail(409, 'You already challenged them. Wait for an answer.');
    if (open.length >= OPEN_MAX) fail(429, `You already have ${OPEN_MAX} pending challenges. Cancel one first.`);
    slowDown('chessto:' + me.name + '>' + to, 8);   // (challenge + take back, over and over, would spam their notices)
    const id = newId();
    const d = { kind: 'game', status: 'challenge', players: [me.name, to], from: me.name, to, tc: TC, color, rated: b.rated !== false, at: now };
    if (!await fsCommit(env, [create(id, d), notice(to, { at: now, from: me.name, kind: 'challenge', id, tc: TC })])) fail(409, 'Frixion is busy. Try again.');
    return { ok: true, now, id, data: shown(id, d) };
  }

  const id = String(b.id || '');
  if (!GAME_ID.test(id)) fail(404, 'Game not found.');
  if (action === 'accept') online();
  for (let i = 0; i < 4; i++) {
    const [g, prof] = await fsGetMany(env, [`chessGames/${id}`, `users/${me.name}`]);
    const u = mine(prof, me);
    const d = g && g.data;
    if (!d || d.kind !== 'game' || !Array.isArray(d.players) || !d.players.includes(me.name)) fail(404, 'Game not found.');
    // (v4.87: a new account made with a deleted player's username isn't that player: it can't bet, move or end their game)
    { const sd = sideOf(d, me.name); if (sd && d.auth && d.auth[sd] && u.authUid !== d.auth[sd]) fail(404, 'Game not found.'); }
    let fields = null, extra = [], fin = null, late = null;
    if (action === 'accept' || action === 'decline' || action === 'cancel') {
      if (d.status !== 'challenge') fail(409, d.status === 'cancelled' ? 'They cancelled that challenge.' : 'That challenge was already answered.');
      if (now - (Number(d.at) || 0) >= CHALLENGE_MS) fail(409, 'That challenge expired.');
      if (action === 'cancel') {
        if (d.from !== me.name) fail(403, 'Only the sender can cancel it.');
        fields = { status: 'cancelled', decidedAt: now };
      } else {
        if (d.to !== me.name) fail(403, 'Only the challenged player can answer it.');
        if (action === 'decline') {
          fields = { status: 'declined', decidedAt: now };
          const [from] = await fsGetMany(env, [`users/${d.from}`]);
          if (from) extra.push(notice(d.from, { at: now, from: me.name, kind: 'declined', id }));   // (no notice to a deleted account)
        } else {
          const [from, hk, fromBlocks, myBlocks] = await fsGetMany(env, [`users/${d.from}`, hackPath(me.name),
            `users/${d.from}/meta/blocks`, `users/${me.name}/meta/blocks`]);
          jailCheck(hk, u, me.name, 'play chess');
          if (!from || gone(from.data)) fail(404, 'They no longer have an account.');
          if (blockList(myBlocks).has(d.from)) fail(403, 'You blocked them. Unblock them first.');
          if (blockList(fromBlocks).has(me.name) && rankOf(u) <= rankOf(from.data)) fail(403, 'You can\'t play them.');
          const fromWhite = d.color === 'white' ? true : d.color === 'black' ? false : crypto.getRandomValues(new Uint8Array(1))[0] < 128;
          const white = fromWhite ? d.from : d.to, black = fromWhite ? d.to : d.from;
          const prof2 = name => (name === me.name ? u : from.data);
          // (a v4.86 challenge's bet goes: like every game now, the bets are chosen once it starts)
          fields = { ...startGame({ white, black, rated: d.rated !== false, ratings: { w: chessElo(prof2(white)), b: chessElo(prof2(black)) },
            auth: authOf(prof2(white).authUid, prof2(black).authUid) }, now), bet: 0, decidedAt: now };
          extra.push(notice(d.from, { at: now, from: me.name, kind: 'accepted', id }));
          // (both had asked for a rematch: my own challenge to them is answered too, or it would block the next one)
          const mineToo = (await fsQuery(env, 'chessGames', [['from', me.name], ['status', 'challenge']], OPEN_MAX + 5)).filter(x => x.data.to === d.from);
          extra.push(...mineToo.map(x => set(x.id, { status: 'cancelled', decidedAt: now }, x.updateTime)));
        }
      }
    } else if (d.status === 'bets') {
      // Choosing bets: each says how many Orbs they put in (ready); the game starts when both are ready.
      const mySide = sideOf(d, me.name), other = mySide === 'w' ? 'b' : 'w';
      if (timeState(d, now).up) { fin = timeoutEnd(d, now); if (action !== 'flag' && action !== 'abort' && action !== 'resign') late = 'Time ran out to choose bets.'; }
      else if (action === 'abort' || action === 'resign') fin = finish(d, null, 'abort', now);
      else if (action === 'flag') return { ok: true, now, notYet: true, data: shown(id, d) };
      else if (action === 'ready') {
        const amt = betIn(b.orbs, fail);
        const bets = betsOf(d), ready = { w: !!(d.ready && d.ready.w), b: !!(d.ready && d.ready.b) };
        // (the page says what it showed for theirs: if they lowered it since, nobody locks in on a pot they didn't see)
        const saw = b.theirs == null || b.theirs === '' ? null : Math.floor(Number(b.theirs));
        if (Number.isFinite(saw) && bets[other] < saw) fail(409, 'They lowered their bet. Check the new amount.');
        const need = Math.ceil(bets[other] / 2);
        if (amt < need) fail(400, `Put in at least ${fmtOrbsNum(need)} Orbs (half of theirs).`);
        if (amt > 0) {
          const [hk, wDoc] = await fsGetMany(env, [hackPath(me.name), walletPath(me.name)]);
          checkMyBet(u, wDoc, hk, amt);
        }
        const nb = { ...bets, [mySide]: amt }, nr = { ...ready, [mySide]: true };
        // (they look again when theirs is now under half of yours, or when you lowered yours: they agreed to more)
        if (nb[other] < Math.ceil(amt / 2) || amt < bets[mySide]) nr[other] = false;
        fields = { bets: nb, ready: nr };
        if (nr.w && nr.b) {
          const theirName = other === 'w' ? d.white : d.black, theirAmt = nb[other];
          const [tp, tw, thk] = await fsGetMany(env, [`users/${theirName}`, walletPath(theirName), hackPath(theirName)]);
          if (!tp || gone(tp.data) || (d.auth && d.auth[other] && tp.data.authUid !== d.auth[other])) fin = finish(d, null, 'abort', now);
          else if (theirAmt > 0 && !(theyCanBet(tp.data, tw, thk, theirName) && canPay(tp.data, theirAmt))) fields.ready = { ...nr, [other]: false };   // (they pick again)
          else {
            // Both ready: the stakes come off both balances in the commit that starts the clocks.
            const stakes = { [mySide]: amt > 0 && !infinite(u) ? amt : 0, [other]: theirAmt > 0 && !infinite(tp.data) ? theirAmt : 0 };
            fields = { ...fields, status: 'active', stakes, pot: nb.w + nb.b > 0 ? 'held' : null, turnSince: now, moveAt: now, startedAt: now };
            if (stakes[mySide]) extra.push(take(me.name, stakes[mySide], prof.updateTime));
            if (stakes[other]) extra.push(take(theirName, stakes[other], tp.updateTime));
          }
        }
      } else fail(409, action === 'move' || action === 'edit' ? 'Choose your bet first.' : 'That isn\'t a chess action.');
      if (fin) { fields = { ...(fields || {}), ...fin }; extra = await endWrites(d, fin); }
    } else {
      if (d.status !== 'active') fail(409, 'That game is over.');
      const mySide = sideOf(d, me.name);
      if (!mySide) fail(403, 'You aren\'t playing in that game.');
      const ply = (d.moves || []).length, n = played(d), ts = timeState(d, now), other = mySide === 'w' ? 'b' : 'w';
      const owner = isOwner(u);
      // (the clock ran out before this came: the game ends on time instead; called off when nobody had moved yet)
      if (ts.up && action !== 'move' && action !== 'edit' && action !== 'flag') { fin = timeoutEnd(d, now); if (fin.reason !== 'abort') late = 'Time ran out.'; }
      else if (action === 'move') {
        if (Number(b.ply) !== ply) fail(409, 'The game has moved on. Check the board again.');
        const side = toMove(d);   // (the real Owner may move the other side's pieces too)
        if (side !== mySide && !owner) fail(409, 'It isn\'t your turn.');
        const uci = String(b.uci || '');
        if (!UCI.test(uci)) fail(400, 'That move isn\'t legal.');
        if (ts.up) { fin = timeoutEnd(d, now); if (fin.reason !== 'abort') late = 'Time ran out.'; }   // (too late: the clock ran out first)
        else {
          const s = fromFen(d.fen), m = findMove(s, uci);
          if (m == null) fail(400, 'That move isn\'t legal.');
          make(s, m); s.undo.length = 0;
          const moves = [...d.moves, uci], rep = repKey(s);
          const reps = s.half === 0 ? [rep] : [...(Array.isArray(d.reps) ? d.reps : []), rep];
          const clock = d.tc > 0 ? { ...d.clock, ...(n >= 2 ? { [side]: Math.max(0, Math.round(ts.left)) } : {}) } : null;
          // Moving turns down the other side's draw offer (they wait two moves to offer again); your own offer stays up.
          const mover = side === 'w' ? d.white : d.black, after = side === 'w' ? 'b' : 'w';
          const theirs = d.drawOffer && d.drawOffer !== mover;
          fields = { moves, fen: toFen(s), reps, clock, turnSince: now, moveAt: now, drawOffer: theirs ? null : d.drawOffer || null,
            ...(theirs ? { drawNext: { ...(d.drawNext || {}), [after]: n + 2 } } : {}) };
          const st = gameStatus(s, reps);
          if (st.over) fin = finish(d, st.result, st.reason, now);
          else if (moves.length >= MAX_PLIES) fin = finish(d, '1/2-1/2', 'length', now);
        }
      } else if (action === 'edit' && owner) {
        // The real Owner's board edit (put, take off or move any piece, switch the turn): the page sends the new board,
        // editFen checks it. It counts like a move: it can end the game, and switching the turn stops that side's clock.
        if (Number(b.ply) !== ply) fail(409, 'The game has moved on. Check the board again.');
        if (ts.up) { fin = timeoutEnd(d, now); if (fin.reason !== 'abort') late = 'Time ran out.'; }
        else {
          const ed = editFen(d.fen, String(b.fen || ''));
          if (ed.error) fail(400, ed.error);
          const s = fromFen(ed.fen), before = toMove(d), after = s.turn ? 'b' : 'w';
          const moves = [...d.moves, '@' + ed.fen], reps = [repKey(s)];
          const clock = d.tc > 0 ? { ...d.clock, ...(after !== before && n >= 2 ? { [before]: Math.max(0, Math.round(ts.left)) } : {}) } : null;
          fields = { moves, fen: ed.fen, reps, clock, moveAt: now, ...(after !== before ? { turnSince: now } : {}) };
          const st = gameStatus(s, reps);
          if (st.over) fin = finish(d, st.result, st.reason, now);
          else if (moves.length >= MAX_PLIES) fin = finish(d, '1/2-1/2', 'length', now);
        }
      } else if (action === 'resign') {
        fin = n < 2 ? finish(d, null, 'abort', now) : finish(d, mySide === 'w' ? '0-1' : '1-0', 'resign', now);
      } else if (action === 'abort') {
        if (n >= 2) fail(409, 'Both sides have moved. Resign instead.');
        fin = finish(d, null, 'abort', now);
      } else if (action === 'flag') {
        if (!ts.up) return { ok: true, now, notYet: true, data: shown(id, d) };
        fin = timeoutEnd(d, now);
      } else if (action === 'draw') {
        const answer = String(b.answer || 'offer');
        if (n < 2) fail(409, 'Play a move first.');
        if (answer === 'offer') {
          if (d.drawOffer === me.name) fail(409, 'You already offered a draw.');
          if (d.drawOffer) fin = finish(d, '1/2-1/2', 'agreement', now);   // (they had offered one too)
          else if (n < (Number(d.drawNext && d.drawNext[mySide]) || 0)) fail(409, 'Wait a couple of moves before offering again.');
          else fields = { drawOffer: me.name, drawAt: now };
        } else if (answer === 'accept' || answer === 'decline') {
          if (!d.drawOffer || d.drawOffer === me.name) fail(409, 'There\'s no draw offer to answer.');
          if (answer === 'accept') fin = finish(d, '1/2-1/2', 'agreement', now);
          else fields = { drawOffer: null, drawNext: { ...(d.drawNext || {}), [other]: n + 2 } };
        } else fail(400, 'That isn\'t a draw answer.');
      } else fail(400, 'That isn\'t a chess action.');
      if (fin) { fields = { ...(fields || {}), ...fin }; extra = await endWrites(d, fin); }
    }
    if (await fsCommit(env, [set(id, fields, g.updateTime), ...extra])) {
      if (late) fail(409, late);
      return { ok: true, now, id, data: shown(id, { ...d, ...fields }) };
    }
  }
  fail(409, 'Frixion is busy. Try again.');
}

// A deleted account's chess (terminateAccount calls this once the profile is gone): its challenges are taken back, its
// queue place is left, and its games end with the other player winning (bet included; called off if nobody had moved
// yet), so whoever registers the name next inherits nothing. Best effort: it never throws.
export async function chessAccountGone(env, name, deps) {
  try {
    const { set, endWrites } = kit(env, deps);
    const rows = await deps.fsQueryArrayContains(env, 'chessGames', 'players', name, 300);
    const now = Date.now();
    for (const r of rows) {
      const d = r.data;
      if (!d) continue;
      try {
        let fields = null, extra = [];
        if (d.kind === 'queue' && d.status === 'queue') fields = { status: 'left', at: now };
        else if (d.kind === 'game' && d.status === 'challenge') fields = { status: 'cancelled', decidedAt: now };
        else if (d.kind === 'game' && (d.status === 'active' || d.status === 'bets')) {
          const side = sideOf(d, name);
          if (!side) continue;
          fields = d.status === 'bets' || played(d) < 2 ? finish(d, null, 'abort', now) : finish(d, side === 'w' ? '0-1' : '1-0', 'gone', now);
          extra = await endWrites(d, fields);
        } else continue;
        await deps.fsCommit(env, [set(r.id, fields, r.updateTime), ...extra]);
      } catch (e) { console.error('chess cleanup', r.id, e && e.message); }
    }
  } catch (e) { console.error('chess cleanup for', name, e && e.message); }
}
