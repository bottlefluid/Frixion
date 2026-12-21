// Frixion Chess online (v4.85, #126; Orb bets v4.86): challenges, the public queue and every move of an online game.
// Each move is checked here with the same rules file the page plays with (games/chess/engine.js), and the clocks and the
// endings (checkmate, time, resigning, draws) are decided here too, so nobody can play an illegal move, move for the
// other side or stop their clock. chessGames/{id} (supabase/sql/021) is written only by this; the players can read it.
//   POST /api/admin/chess { token, action, ... }
//     queue { tc, bet }   join the public queue for that clock and bet, or keep your place (the page asks again every few
//                         seconds while waiting); pairs you with someone waiting for the same clock and bet
//     unqueue             leave it (answers { game } instead when someone was paired with you first)
//     challenge { to, tc, color, rated, bet }   challenge someone (they get a notice: chessIn on their profile)
//     accept / decline { id }   (who was challenged)      cancel { id }   (who sent it)
//     move { id, uci, ply }    ply: how many moves the game had, so a move sent twice is only played once
//     resign / abort / flag / draw { id, answer: offer | accept | decline }      list: your challenges and games
// Ratings: users.chess = { pts, games, wins, losses, draws }, pts being the rating minus 1200, so a first game adds to
// nothing. Games called off before both sides moved (aborted) don't count.
// Orb bets: both players put in the same whole number of Orbs (bet). The stakes come only from the Orbs balance and are
// taken in the same commit that starts the game (pot 'held'); the commit that ends it pays the winner both stakes, or
// gives each side back what was taken on a draw or a called-off game (pot 'paid'). So a pot is paid exactly once, and
// never through the daily earn cap. Infinite-Orbs accounts put nothing in and get nothing added. Sapphire games (in the
// page) never have bets: the page could fake those.
import { START_FEN, fromFen, toFen, findMove, make, gameStatus, repKey } from '../../games/chess/engine.js';

export const CHESS_TCS = [0, 3, 5, 10, 30];   // minutes (0: no clock, 3 days a move)
export const QUEUE_BETS = [0, 100, 1000, 10000, 100000];
const QUEUE_TCS = [3, 5, 10, 30];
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
const toMove = d => ((d.moves || []).length % 2 ? 'b' : 'w');
const blockList = doc => new Set(doc && doc.data && Array.isArray(doc.data.list) ? doc.data.list : []);
const gone = t => !t || t.terminated === true || !!(t.terminated && t.terminated.mode === 'real');
const orbsOf = u => (u && typeof u.orbs === 'number' ? u.orbs : 0);   // (never Number(): a string must not pass)

// A bet from the page: 0 when there's none, else a whole number of Orbs (checked again against the balance later).
function betIn(x, fail) {
  if (x === undefined || x === null || x === '' || x === 0 || x === '0') return 0;
  const n = typeof x === 'number' ? x : Number(String(x).replace(/[,\s]/g, ''));
  if (!Number.isInteger(n) || n < 1 || n > BET_MAX) fail(400, 'Bet a whole number of Orbs, at least 1.');
  return n;
}

// How long the side to move has left right now, and whether that's run out. Before both sides' first moves nobody's
// clock runs, but each first move has to come within a minute; with no clock, every move within 3 days.
export function timeState(d, now) {
  const n = (d.moves || []).length, since = Number(d.turnSince) || now;
  if (!(d.tc > 0)) return { left: Infinity, up: now - since > NO_CLOCK_MOVE_MS };
  if (n < 2) return { left: Infinity, up: now - since > FIRST_MOVE_MS };
  const left = (Number(d.clock && d.clock[toMove(d)]) || 0) - Math.max(0, now - since - LAG_MS);
  return { left, up: left <= 0 };
}
// Whether `side` can never checkmate, whatever both players do (FIDE: running out of time against that is a draw).
// Helpmates count: K+N can mate a king that has any other man to block with (K+B vs K+N is mate in the corner), and
// bishops that all stand on one square color can't mate unless the other side has something off that color.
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
  if (mine.length === 1 && mine[0].p === 'n') return !theirs.length;    // K+N: only against a bare king
  if (mine.every(x => x.p === 'b' && x.sq === mine[0].sq)) return theirs.every(x => x.p === 'b' && x.sq === mine[0].sq);
  return false;                                                          // two knights, N+B, bishops on both colors
}
// What each side gets back from a bet game's pot: the winner both stakes (stakes[winner] + bet: an infinite-Orbs loser
// put nothing in, but the winner still wins the bet), or on a draw or a called-off game exactly what was taken.
function potOut(d, result) {
  const bet = Math.max(0, Math.floor(Number(d.bet) || 0));
  if (!(bet > 0) || d.pot !== 'held') return null;
  const st = { w: Math.max(0, Number(d.stakes && d.stakes.w) || 0), b: Math.max(0, Number(d.stakes && d.stakes.b) || 0) };
  const win = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
  return win ? { w: win === 'w' ? st.w + bet : 0, b: win === 'b' ? st.b + bet : 0 } : st;
}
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
// The side to move ran out of time (or never made its first move)
function timeoutEnd(d, now) {
  if ((d.moves || []).length < 2) return finish(d, null, 'abort', now);
  const loser = toMove(d), winner = loser === 'w' ? 'b' : 'w';
  return cantMate(d.fen, winner) ? finish(d, '1/2-1/2', 'timeout', now) : finish(d, winner === 'w' ? '1-0' : '0-1', 'timeout', now);
}
function startGame(base, now) {
  return { kind: 'game', status: 'active', bet: 0, ...base, moves: [], fen: START_FEN, reps: [START_REP],
    clock: base.tc > 0 ? { w: base.tc * 60000, b: base.tc * 60000 } : null, turnSince: now, moveAt: now, startedAt: now,
    drawOffer: null, drawNext: null, result: null, reason: null, delta: null, payout: null };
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
    }
    return out;
  };
  return { create, set, notice, take, endWrites };
}

export async function chessRoute(env, b, deps) {
  const { caller, mine, fsGetMany, fsCommit, fsQuery, fsQueryArrayContains, fail, slowDown, rankOf, USERNAME, jailCheck, hackPath,
    infinite, bannedNow, walletPath, fmtOrbsNum, brickCheck, brickedNow, jailedNow } = deps;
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
    const live = games.filter(g => g.status === 'active' || (g.status === 'challenge' && now - (Number(g.at) || 0) < CHALLENGE_MS));
    const past = games.filter(g => g.status === 'over').sort((a, c) => (Number(c.endedAt) || 0) - (Number(a.endedAt) || 0)).slice(0, 10);
    return { ok: true, now, games: [...live.map(g => (g.status === 'active' ? { ...g, timeUp: timeState(g, now).up } : g)), ...past] };
  }

  if (action === 'queue' || action === 'unqueue') {
    const qid = queueId(me.name);
    const bet = action === 'queue' ? Number(b.bet) || 0 : 0;
    if (action === 'queue') {
      online();
      if (!QUEUE_BETS.includes(bet)) fail(400, 'Pick a bet.');
    }
    let [prof, q, hk, wDoc] = await fsGetMany(env, [`users/${me.name}`, `chessGames/${qid}`, hackPath(me.name), ...(bet > 0 ? [walletPath(me.name)] : [])]);
    let u = mine(prof, me);
    if (action === 'unqueue') {
      // (a pairing may have beaten the leave: then the game is yours, stake and all, and your place is closed either way
      // so the next queue doesn't hand that game back)
      for (let i = 0; i < 3; i++) {
        if (!q || (q.data.status !== 'queue' && q.data.status !== 'matched')) return { ok: true, now };
        const game = q.data.status === 'matched' && q.data.game ? q.data.game : null;
        if (await fsCommit(env, [set(qid, { status: 'left', at: now }, q.updateTime)])) return game ? { ok: true, now, game } : { ok: true, now };
        [q] = await fsGetMany(env, [`chessGames/${qid}`]);
      }
      fail(409, 'Frixion is busy. Try again.');
    }
    jailCheck(hk, u, me.name, 'play chess');
    const tc = Number(b.tc);
    if (!QUEUE_TCS.includes(tc)) fail(400, 'Pick a clock.');
    if (q && q.data.status === 'matched' && q.data.game) {   // (someone was paired with you since you last asked: before any
      await fsCommit(env, [set(qid, { status: 'left', at: now }, q.updateTime)]);   // money check, your stake is in it)
      return { ok: true, now, game: q.data.game };
    }
    if (bet > 0) {
      try { checkMyBet(u, wDoc, hk, bet); } catch (e) {
        if (q && q.data.status === 'queue') await fsCommit(env, [set(qid, { status: 'left', at: now }, q.updateTime)]).catch(() => {});
        throw e;
      }
    }
    const myElo = chessElo(u);
    const found = await fsQuery(env, 'chessGames', [['status', 'queue'], ['tc', tc], ['bet', bet]], 50);
    // Places nobody has asked about for a while (a closed tab) are cleared out here, so they can't crowd the list.
    const stale = found.filter(x => x.id !== qid && x.data.kind === 'queue' && now - (Number(x.data.at) || 0) >= QUEUE_STALE_MS).slice(0, 10);
    if (stale.length) await fsCommit(env, stale.map(x => set(x.id, { status: 'left', at: now }, x.updateTime))).catch(() => {});
    const waiting = found
      .filter(x => x.id !== qid && x.data.kind === 'queue' && now - (Number(x.data.at) || 0) < QUEUE_STALE_MS && (Number(x.data.bet) || 0) === bet
        && Array.isArray(x.data.players) && typeof x.data.players[0] === 'string' && USERNAME.test(x.data.players[0]) && x.data.players[0] !== me.name)
      .sort((a, c) => Math.abs((Number(a.data.rating) || ELO_BASE) - myElo) - Math.abs((Number(c.data.rating) || ELO_BASE) - myElo) || (Number(a.data.at) || 0) - (Number(c.data.at) || 0));
    if (waiting.length) {
      const [myBlocks] = await fsGetMany(env, [`users/${me.name}/meta/blocks`]);
      const iBlock = blockList(myBlocks);
      for (const w of waiting.slice(0, 4)) {
        const them = w.data.players[0];
        if (iBlock.has(them)) continue;
        const [tp, tb, tw, thk] = await fsGetMany(env, [`users/${them}`, `users/${them}/meta/blocks`, ...(bet > 0 ? [walletPath(them), hackPath(them)] : [])]);
        if (!tp || gone(tp.data) || blockList(tb).has(me.name)) continue;
        if (bet > 0 && !(theyCanBet(tp.data, tw, thk, them) && canPay(tp.data, bet))) continue;   // (their page hears 402 next time)
        const id = newId(), meWhite = crypto.getRandomValues(new Uint8Array(1))[0] < 128;
        const white = meWhite ? me.name : them, black = meWhite ? them : me.name;
        const myStake = bet > 0 && !infinite(u) ? bet : 0, theirStake = bet > 0 && !infinite(tp.data) ? bet : 0;
        const g = startGame({ players: [white, black], white, black, tc, rated: true, via: 'queue', at: now,
          ratings: { w: meWhite ? myElo : chessElo(tp.data), b: meWhite ? chessElo(tp.data) : myElo },
          auth: authOf(meWhite ? u.authUid : tp.data.authUid, meWhite ? tp.data.authUid : u.authUid),
          ...(bet > 0 ? { bet, stakes: { w: meWhite ? myStake : theirStake, b: meWhite ? theirStake : myStake }, pot: 'held' } : {}) }, now);
        const left = { status: 'left', game: id, at: now };
        const writes = [create(id, g), set(w.id, { status: 'matched', game: id, at: now }, w.updateTime),
          // (my own place always, with a precondition, so two requests at once can't start two games)
          q ? set(qid, left, q.updateTime) : create(qid, { kind: 'queue', players: [me.name], tc, bet, rating: myElo, ...left })];
        if (myStake) writes.push(take(me.name, myStake, prof.updateTime));
        if (theirStake) writes.push(take(them, theirStake, tp.updateTime));
        if (await fsCommit(env, writes)) return { ok: true, now, game: id, data: shown(id, g) };
        // (they were just paired with someone else, someone paired with you, or a balance moved: look again)
        [prof, q] = await fsGetMany(env, [`users/${me.name}`, `chessGames/${qid}`]);
        if (q && q.data.status === 'matched' && q.data.game) return { ok: true, now, game: q.data.game };
        u = mine(prof, me);
        if (bet > 0 && !canPay(u, bet)) fail(402, `You don't have ${fmtOrbsNum(bet)} Orbs to bet.`);
      }
    }
    const entry = { kind: 'queue', players: [me.name], status: 'queue', tc, bet, at: now, rating: myElo, game: null };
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
    const tc = Number(b.tc);
    if (!CHESS_TCS.includes(tc)) fail(400, 'Pick a clock.');
    const color = ['white', 'black', 'random'].includes(b.color) ? b.color : 'random';
    const bet = betIn(b.bet, fail);
    const [prof, them, theirBlocks, myBlocks, hk, wDoc] = await fsGetMany(env, [`users/${me.name}`, `users/${to}`, `users/${to}/meta/blocks`,
      `users/${me.name}/meta/blocks`, hackPath(me.name), ...(bet > 0 ? [walletPath(me.name)] : [])]);
    const u = mine(prof, me);
    jailCheck(hk, u, me.name, 'play chess');
    if (!them || gone(them.data)) fail(404, 'No account has that username.');
    if (blockList(myBlocks).has(to)) fail(403, 'You blocked them. Unblock them first.');
    if (blockList(theirBlocks).has(me.name) && rankOf(u) <= rankOf(them.data)) fail(403, 'You can\'t challenge them.');
    if (bet > 0) checkMyBet(u, wDoc, hk, bet);   // (nothing is taken yet: the balance is checked again on accept)
    // (newest first, so a pile of old ones can't hide the live ones)
    const sent = await fsQuery(env, 'chessGames', [['from', me.name], ['status', 'challenge']], OPEN_MAX + 5);
    const open = sent.filter(x => now - (Number(x.data.at) || 0) < CHALLENGE_MS);
    const old = sent.filter(x => !open.includes(x)).slice(0, 10);   // (ran out: marked so they stop being counted)
    if (old.length) await fsCommit(env, old.map(x => set(x.id, { status: 'expired', decidedAt: now }, x.updateTime))).catch(() => {});
    if (open.some(x => x.data.to === to)) fail(409, 'You already challenged them. Wait for an answer.');
    if (open.length >= OPEN_MAX) fail(429, `You have ${OPEN_MAX} challenges waiting already. Cancel one first.`);
    slowDown('chessto:' + me.name + '>' + to, 8);   // (challenge + take back, over and over, would spam their notices)
    const id = newId();
    const d = { kind: 'game', status: 'challenge', players: [me.name, to], from: me.name, to, tc, color, rated: b.rated !== false, bet, at: now };
    if (!await fsCommit(env, [create(id, d), notice(to, { at: now, from: me.name, kind: 'challenge', id, tc, bet })])) fail(409, 'Frixion is busy. Try again.');
    return { ok: true, now, id, data: shown(id, d) };
  }

  const id = String(b.id || '');
  if (!GAME_ID.test(id)) fail(404, 'That game isn\'t there.');
  if (action === 'accept') online();
  for (let i = 0; i < 4; i++) {
    const [g, prof] = await fsGetMany(env, [`chessGames/${id}`, `users/${me.name}`]);
    const u = mine(prof, me);
    const d = g && g.data;
    if (!d || d.kind !== 'game' || !Array.isArray(d.players) || !d.players.includes(me.name)) fail(404, 'That game isn\'t there.');
    let fields = null, extra = [], fin = null, late = false;
    if (action === 'accept' || action === 'decline' || action === 'cancel') {
      if (d.status !== 'challenge') fail(409, d.status === 'cancelled' ? 'They took that challenge back.' : 'That challenge was already answered.');
      if (now - (Number(d.at) || 0) >= CHALLENGE_MS) fail(409, 'That challenge ran out.');
      if (action === 'cancel') {
        if (d.from !== me.name) fail(403, 'Only who sent it can take it back.');
        fields = { status: 'cancelled', decidedAt: now };
      } else {
        if (d.to !== me.name) fail(403, 'Only who was challenged can answer it.');
        if (action === 'decline') {
          fields = { status: 'declined', decidedAt: now };
          const [from] = await fsGetMany(env, [`users/${d.from}`]);
          if (from) extra.push(notice(d.from, { at: now, from: me.name, kind: 'declined', id }));   // (no notice to a deleted account)
        } else {
          const bet = Math.max(0, Math.floor(Number(d.bet) || 0));   // (only ever the challenge's own bet)
          const [from, hk, fromBlocks, myBlocks, wDoc, fromW, fromHk] = await fsGetMany(env, [`users/${d.from}`, hackPath(me.name),
            `users/${d.from}/meta/blocks`, `users/${me.name}/meta/blocks`, ...(bet > 0 ? [walletPath(me.name), walletPath(d.from), hackPath(d.from)] : [])]);
          jailCheck(hk, u, me.name, 'play chess');
          if (!from || gone(from.data)) fail(404, 'They don\'t have an account any more.');
          if (blockList(myBlocks).has(d.from)) fail(403, 'You blocked them. Unblock them first.');
          if (blockList(fromBlocks).has(me.name) && rankOf(u) <= rankOf(from.data)) fail(403, 'You can\'t play them.');
          if (bet > 0) {
            checkMyBet(u, wDoc, hk, bet);
            if (!theyCanBet(from.data, fromW, fromHk, d.from)) fail(409, 'They can\'t bet Orbs right now.');
            if (!canPay(from.data, bet)) fail(409, `They don't have ${fmtOrbsNum(bet)} Orbs to bet right now.`);
          }
          const fromWhite = d.color === 'white' ? true : d.color === 'black' ? false : crypto.getRandomValues(new Uint8Array(1))[0] < 128;
          const white = fromWhite ? d.from : d.to, black = fromWhite ? d.to : d.from;
          const prof2 = name => (name === me.name ? u : from.data);
          const stake = name => (bet > 0 && !infinite(prof2(name)) ? bet : 0);
          fields = { ...startGame({ white, black, tc: d.tc, rated: d.rated !== false, ratings: { w: chessElo(prof2(white)), b: chessElo(prof2(black)) },
            auth: authOf(prof2(white).authUid, prof2(black).authUid),
            ...(bet > 0 ? { bet, stakes: { w: stake(white), b: stake(black) }, pot: 'held' } : {}) }, now), decidedAt: now };
          const note = { at: now, from: me.name, kind: 'accepted', id, ...(bet > 0 ? { bet } : {}) };
          extra.push(stake(d.from) ? take(d.from, stake(d.from), from.updateTime, note) : notice(d.from, note));
          if (stake(me.name)) extra.push(take(me.name, stake(me.name), prof.updateTime));
        }
      }
    } else {
      if (d.status !== 'active') fail(409, 'That game is over.');
      const mySide = sideOf(d, me.name);
      if (!mySide) fail(403, 'You aren\'t playing in that game.');
      const n = (d.moves || []).length, ts = timeState(d, now), other = mySide === 'w' ? 'b' : 'w';
      // (the clock ran out before this came: the game ends on time instead; called off when nobody had moved yet)
      if (ts.up && action !== 'move' && action !== 'flag') { fin = timeoutEnd(d, now); late = fin.reason !== 'abort'; }
      else if (action === 'move') {
        if (Number(b.ply) !== n) fail(409, 'The game moved on. Look again.');
        if (toMove(d) !== mySide) fail(409, 'It isn\'t your turn.');
        const uci = String(b.uci || '');
        if (!UCI.test(uci)) fail(400, 'That move isn\'t legal.');
        if (ts.up) { fin = timeoutEnd(d, now); late = fin.reason !== 'abort'; }   // (too late: the clock ran out first)
        else {
          const s = fromFen(d.fen), m = findMove(s, uci);
          if (m == null) fail(400, 'That move isn\'t legal.');
          make(s, m); s.undo.length = 0;
          const moves = [...d.moves, uci], rep = repKey(s);
          const reps = s.half === 0 ? [rep] : [...(Array.isArray(d.reps) ? d.reps : []), rep];
          const clock = d.tc > 0 ? { ...d.clock, ...(n >= 2 ? { [mySide]: Math.max(0, Math.round(ts.left)) } : {}) } : null;
          // Moving turns down their draw offer (they wait two moves to offer again); your own offer stays up.
          const theirs = d.drawOffer && d.drawOffer !== me.name;
          fields = { moves, fen: toFen(s), reps, clock, turnSince: now, moveAt: now, drawOffer: theirs ? null : d.drawOffer || null,
            ...(theirs ? { drawNext: { ...(d.drawNext || {}), [other]: n + 2 } } : {}) };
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
      if (late) fail(409, 'Time ran out.');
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
        else if (d.kind === 'game' && d.status === 'active') {
          const side = sideOf(d, name);
          if (!side) continue;
          fields = (d.moves || []).length < 2 ? finish(d, null, 'abort', now) : finish(d, side === 'w' ? '0-1' : '1-0', 'gone', now);
          extra = await endWrites(d, fields);
        } else continue;
        await deps.fsCommit(env, [set(r.id, fields, r.updateTime), ...extra]);
      } catch (e) { console.error('chess cleanup', r.id, e && e.message); }
    }
  } catch (e) { console.error('chess cleanup for', name, e && e.message); }
}
