// Slapfall's save: slaps, Shards, gloves, slap effects, daily rewards, the shop, coconuts and tournaments. The page only
// says what happened; how much that is worth, what it costs and whether it can be true is decided here, with the same
// numbers the page shows (games/slapfall/rules.js).
//   POST /api/admin/slapfall { token, action, ... }      every answer has { now, me }
//     state                          your save, the most slaps, today's Orb limit, your Gubbycoin
//     owned                          what you own, without playing (User Settings, Inventory)
//     sync { got: { name: n }, area, who: [name], cold: [name] }   who slapped you how often since the last time; without got:
//                                    you're still here. cold: which of them put your OVERKILL out with Frostbite (their badge).
//                                    answers { owns }: the gloves that everyone named in got or who really has,
//                                    and { bots }: the gloves of the Owner's bots (by their number), when the Owner is one of
//                                    them and has any. Nothing counts in the area 'bots' (BOT MODE)
//     wear { glove }   effect { id }   buy { id }   crate   daily   convert { n }   nut { palm }   invite { to }
//     tour { join: slot | here: slot, up | out: slot, up | won: slot }   up: the names of the others you see on the stage
//     owner { who, what, glove, n }   the real Owner only; answers { who } too, that player's numbers. what: 'bots' are the
//                                    Owner's own bots, a glove for each number (null: that one isn't there)
// Kept in referralCodes/, which only the server can read or write: slapfall_user_<name> (the save), slapfall_top,
// slapfall_palms and slapfall_tour (the tournament people are joining or playing; the next one takes its place).
// A save is only written if nobody changed it since it was read. Otherwise it's read again and everything is checked
// again, so two requests at once can't spend, win or collect the same thing twice.
// Slaps from other players: a victim reports them, so what counts is limited by how fast the slapper's glove is and by how
// often anyone can be slapped, both as a bucket that fills with time and holds a minute.
import { GLOVES, GLOVE, isGlove, slapsPerHit, gloveIn, unlockedBy, X2_RANK, ITEM, CRATE, EFFECT, effectFor, BADGES, DAILY, PALMS, ONE_NUT, nut, BOTS, TOUR, startOf, prizeOf } from '../../games/slapfall/rules.js';
import { seasonNow, gameXpFields } from './frixion-season.js';

const COLL = 'referralCodes/', TOP = COLL + 'slapfall_top', PALM_DOC = COLL + 'slapfall_palms', TOUR_DOC = COLL + 'slapfall_tour';
export const slapfallPath = name => COLL + 'slapfall_user_' + name;   // (with user_: someone could be called top or palms)
const HOLDS = 60, START = 5;          // a bucket holds this many seconds, and a new save starts with this many hits
const HURT = 2, HOT = 3;              // hits a second: on one person, and with OVERKILL
const SEEN = 600000, ALIVE = 20000;   // how long someone counts as here, and as still in a tournament
const FIRST_WIN = 12000, LAST_WIN = 30000, WITNESS = 60000;   // WITNESS: how long ago someone else must have seen the winner on the stage at most
const MOST = 1e15, TOP_KEEP = 25, TOP_SHOW = 10, TOUR_FULL = 32, INVITE_AGAIN = 30000;

const list = v => (Array.isArray(v) ? v : []);
const count = v => (Number.isFinite(v) && v > 0 ? v : 0);
const whole = (v, min, max) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);
const fmt = n => Math.floor(n).toLocaleString('en-US');
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const rateOf = glove => (GLOVE[glove].speed === Infinity ? HOT : GLOVE[glove].speed / 10);
const filled = (left, at, rate, now) => Math.min(rate * HOLDS, left + Math.max(0, now - at) / 1000 * rate);
const crewOf = v => { const l = list(v).slice(0, BOTS.own).map(id => (isGlove(id) && GLOVE[id].speed > 0 ? id : null)); return l.some(Boolean) ? l : null; };   // (the Owner's bots)
const nowOf = env => Date.now() + (Number(env && env.SLAPFALL_SHIFT_MS) || 0);   // (the tests move this clock)

// ---------- the save ----------
const unlock = s => { for (const id of [...unlockedBy(s.slaps), ...BADGES.filter(x => s.badges[x.id] && x.glove).map(x => x.glove)]) if (!s.gloves.includes(id) && !s.barred.includes(id)) s.gloves.push(id); };
function addSlaps(s, n) { s.slaps = Math.min(MOST, s.slaps + n); s.total = Math.min(MOST, s.total + n); unlock(s); }
// A save belongs to one sign-in: whoever takes a deleted account's name starts from nothing.
function saveOf(doc, uid, now) {
  const d = doc && doc.data && doc.data.auth === uid ? doc.data : {};
  const s = {
    auth: uid, slaps: count(d.slaps), total: count(d.total), hits: count(d.hits), shards: count(d.shards),
    gloves: list(d.gloves).filter(id => isGlove(id) && (d.v >= 2 || GLOVE[id].kind !== 'badge')), barred: list(d.barred).filter(isGlove), glove: d.glove, x2: d.x2 === true,
    effects: list(d.effects).filter(id => Object.hasOwn(EFFECT, id)), effect: d.effect || null,
    dailyDay: count(d.dailyDay) % DAILY.length, dailyAt: count(d.dailyAt), nutAt: count(d.nutAt), seen: count(d.seen), asked: list(d.asked),
    room: d.auth ? count(d.room) : START, roomAt: count(d.roomAt) || now, hurt: d.auth ? count(d.hurt) : START, hurtAt: count(d.hurtAt) || now,
    v: 2, badges: Object.fromEntries(BADGES.map(x => [x.id, count(d.badges && d.badges[x.id])]).filter(x => x[1])),   // (when you got each. Before 2, UNDERKILL was unlocked with slaps)
  };
  const crew = crewOf(d.bots); if (crew) s.bots = crew;
  unlock(s);
  if (!s.gloves.includes(s.glove)) s.glove = 'default';
  if (!s.effects.includes(s.effect)) s.effect = null;
  return s;
}

// a deleted account's save and its place among the most slaps
export async function slapfallAccountGone(env, name, { fsGetMany, fsCommit, setDocWrite, docName }) {
  await fsCommit(env, [{ delete: docName(env, slapfallPath(name)) }]);
  for (let t = 0; t < 4; t++) {
    const [top] = await fsGetMany(env, [TOP]);
    if (!top || !list(top.data.list).some(x => x.name === name)) return;
    if (await fsCommit(env, [setDocWrite(env, TOP, { ...top.data, list: top.data.list.filter(x => x.name !== name) }, { updateTime: top.updateTime })])) return;
  }
}

export async function slapfallRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, enc, encAny, setDocWrite, fail, slowDown, infinite, bannedNow, activeSubPlanOf, resolveEffectiveUser,
    assertNotBricked, jailCheck, walletPath, hackUserPath, gubbyUserPath, cardPath, loadMainCardAndGubby, parseGubbyUnits, formatGubbyUnits,
    earnCapOf, utcDay, nextUtcDay, isOwner, USERNAME, eggEarned, lateHalf, hallPath } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'state');
  const me = await caller(env, b.token), path = slapfallPath(me.name);
  slowDown('slapfall:' + me.name, 150);

  const pre = doc => (doc ? { updateTime: doc.updateTime } : { exists: false });
  const busy = () => fail(409, 'Slapfall is busy. Try again.');
  const wait = t => (t ? new Promise(done => setTimeout(done, Math.random() * 50 * t)) : null);   // (so requests that met don't meet again)
  const x2Of = (s, u) => { const p = activeSubPlanOf(u); return s.x2 ? 'pass' : p && p.rank >= X2_RANK ? 'plan' : null; };
  const midnight = now => Date.parse(utcDay(now) + 'T00:00:00Z') + 86400000;
  const dailyReady = (s, now) => utcDay(now) > utcDay(s.dailyAt);
  const viewOf = (s, u, now) => ({
    slaps: s.slaps, total: s.total, hits: s.hits, shards: s.shards, gloves: GLOVES.filter(g => s.gloves.includes(g.id)).map(g => g.id), glove: s.glove,
    x2: x2Of(s, u), badges: s.badges, effects: s.effects, effect: s.effect, daily: { day: s.dailyDay, ready: dailyReady(s, now), nextAt: midnight(now) },
  });
  const orbsLeft = (u, day) => {
    const cap = earnCapOf(u), used = day && day.data.day === utcDay(seasonNow(env)) ? count(day.data.got) : 0;
    return { used, left: Math.max(0, cap - used), cap, resetsAt: nextUtcDay() };
  };

  // The board: who's on it, with a total that's at most 20 seconds old. It never stops what someone was doing.
  async function board(totals, exact) {
    try {
      for (let t = 0; t < 4; t++) {
        const [doc] = await fsGetMany(env, [TOP]), old = doc ? list(doc.data.list) : [], now = nowOf(env);
        const next = [...old.filter(x => !totals.some(([n]) => n === x.name)), ...totals.map(([name, slaps]) => ({ name, slaps }))]
          .filter(x => x.slaps > 0).sort((p, q) => q.slaps - p.slaps).slice(0, TOP_KEEP);
        const names = l => l.map(x => x.name).join();
        if (JSON.stringify(next) === JSON.stringify(old) || (!exact && names(next) === names(old) && now - count(doc.data.at) < 20000)) return next;
        if (await fsCommit(env, [setDocWrite(env, TOP, { list: next, at: now }, pre(doc))])) return next;
      }
    } catch (e) { console.error('slapfall board', e); }
    return null;
  }

  // One go at it: reads you, your save and the `more` documents, lets act(c) change them, and saves it all together or, if
  // anything changed in between, starts over. act may add to c.writes, sets c.changed if there's something to save, and
  // returns what to add to the answer.
  async function go(act, more = [], tries = 12) {
    for (let t = 0; t < tries; t++) {
      await wait(t);
      const [prof, doc, wDoc, hkDoc, ...docs] = await fsGetMany(env, [`users/${me.name}`, path, walletPath(me.name), hackUserPath(me.name), ...more]);
      const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = nowOf(env);
      assertNotBricked(u, wDoc && wDoc.data);
      jailCheck(hkDoc, u, env, me.name, 'play Slapfall');
      const s = saveOf(doc, me.uid, now), was = s.total;
      const c = { u, s, now, docs, wallet: wDoc, x2: !!x2Of(s, u), writes: [], totals: [], changed: !doc || doc.data.auth !== me.uid || now - s.seen > 60000 };
      const extra = await act(c);
      if (c.changed) {
        s.seen = now;
        if (!await fsCommit(env, [setDocWrite(env, path, s, pre(doc)), ...c.writes])) continue;
        if (s.total !== was) c.totals.push([me.name, s.total]);
        if (c.totals.length) await board(c.totals);
      }
      return { ok: true, now, me: viewOf(s, u, now), ...(extra || {}) };
    }
    return busy();
  }

  // User Settings > Inventory: what you own here, for somebody who may never have played. Nothing is saved.
  if (action === 'owned') {
    const [prof, doc] = await fsGetMany(env, [`users/${me.name}`, path]), u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = nowOf(env);
    return { ok: true, now, me: doc && doc.data.auth === me.uid ? viewOf(saveOf(doc, me.uid, now), u, now) : null };
  }

  if (action === 'state') {
    return go(async c => {
      const top = c.docs[1] ? list(c.docs[1].data.list) : [], mineThere = top.find(x => x.name === me.name);
      if (mineThere && mineThere.slaps !== c.s.total) mineThere.slaps = c.s.total;
      const gubby = c.wallet ? (await loadMainCardAndGubby(env, me.name, c.u, c.wallet)).totalUnits : 0n;   // (no card yet: nothing on it)
      return { top: top.sort((p, q) => q.slaps - p.slaps).slice(0, TOP_SHOW), orbs: (({ used, ...o }) => o)(orbsLeft(c.u, c.docs[0])), gubby: formatGubbyUnits(gubby), owner: isOwner(c.u) };
    }, [`orbDays/${me.name}`, TOP]);
  }

  if (action === 'sync') {
    const got = [];
    if (b.area !== 'bots') for (const [name, v] of Object.entries(b.got && typeof b.got === 'object' ? b.got : {}).slice(0, 40)) {
      const n = whole(v, 1, 1e6);
      if (n && name !== me.name && USERNAME.test(name)) got.push([name, n]);
    }
    const who = list(b.who).slice(0, 40).filter(name => typeof name === 'string' && name !== me.name && USERNAME.test(name)), names = [...new Set([...got.map(([name]) => name), ...who])];   // (the ones in got come first)
    return go(async c => {
      const { s, now } = c, owns = {}, bots = {}, answer = { owns };
      for (const [i, name] of names.entries()) {
        const prof = c.docs[i * 2], t = prof && prof.data.authUid ? saveOf(c.docs[i * 2 + 1], prof.data.authUid, now) : null; owns[name] = t ? t.gloves : ['default'];
        if (t && t.bots && isOwner(await resolveEffectiveUser(env, name, prof.data))) { bots[name] = t.bots; answer.bots = bots; }
      }
      if (!got.length) return answer;
      s.hurt = filled(s.hurt, s.hurtAt, HURT, now); s.hurtAt = now;
      got.forEach(([name, n], i) => {
        const prof = c.docs[i * 2], doc = c.docs[i * 2 + 1];
        if (!prof || !doc || !prof.data.authUid || doc.data.auth !== prof.data.authUid || bannedNow(prof.data)) return;
        const t = saveOf(doc, prof.data.authUid, now), rate = rateOf(t.glove);
        if (now - t.seen > SEEN) return;
        const room = filled(t.room, t.roomAt, rate, now), hits = Math.min(n, Math.floor(room), Math.floor(s.hurt));
        if (hits < 1) return;
        t.room = room - hits; t.roomAt = now; s.hurt -= hits;
        t.hits += hits;
        if (b.area === 'normal' && s.glove === 'overkill' && t.glove === 'frostbite' && list(b.cold).includes(name) && !t.badges.frost) t.badges.frost = now;
        addSlaps(t, hits * slapsPerHit(gloveIn(b.area, t.glove), !!x2Of(t, prof.data)));
        c.writes.push(setDocWrite(env, slapfallPath(name), t, { updateTime: doc.updateTime }));
        c.totals.push([name, t.total]);
        c.changed = true;
      });
      return answer;
    }, names.flatMap(name => [`users/${name}`, slapfallPath(name)]));
  }

  if (action === 'wear') {
    if (!isGlove(b.glove)) fail(400, 'That isn\'t a glove.');
    return go(c => {
      const { s, now } = c;
      if (!s.gloves.includes(b.glove)) fail(403, `You don't have ${GLOVE[b.glove].name} yet.`);
      if (s.glove === b.glove) return;
      s.room = filled(s.room, s.roomAt, rateOf(s.glove), now); s.roomAt = now;   // (what filled up so far did at the old glove's speed)
      s.glove = b.glove; c.changed = true;
    });
  }

  if (action === 'effect') {
    const id = b.id === null || b.id === undefined ? null : b.id;
    if (id !== null && !(typeof id === 'string' && Object.hasOwn(EFFECT, id))) fail(400, 'That isn\'t a slap effect.');
    return go(c => {
      if (id && !c.s.effects.includes(id)) fail(403, `You don't have ${EFFECT[id].name} yet.`);
      if (c.s.effect !== id) { c.s.effect = id; c.changed = true; }
    });
  }

  // Paid with the Gubbycoin on the Main Card, the way a Frixion subscription is (sub_subscribe).
  if (action === 'buy') {
    if (typeof b.id !== 'string' || !Object.hasOwn(ITEM, b.id)) fail(404, 'The Shop doesn\'t have that.');
    const item = ITEM[b.id], price = parseGubbyUnits(item.gubby);
    return go(async c => {
      const { s, now } = c;
      if (item.glove ? s.gloves.includes(item.glove) : item.x2 && s.x2) fail(409, `You already have ${item.name}.`);
      if (item.glove && s.barred.includes(item.glove)) fail(403, `The Owner took ${item.name} from you, so you can't buy it.`);
      const { mainCardDoc, mainCard, guDoc, guData, totalUnits } = await loadMainCardAndGubby(env, me.name, c.u, c.wallet);
      if (!mainCardDoc || !mainCard || mainCard.owner !== me.name) fail(409, 'Your Main Card isn\'t available right now.');
      if (totalUnits < price) fail(402, `${item.name} costs ${item.gubby} Gubbycoin. Your Main Card has ${formatGubbyUnits(totalUnits)}.`);
      const left = totalUnits - price;
      const entry = { id: 'slap_' + now.toString(36) + Math.floor(random() * 1e6).toString(36), at: now, kind: 'slapfall', title: 'Slapfall: ' + item.name, amountUnits: price.toString(), amount: '-' + item.gubby, ok: true };
      c.writes.push(setDocWrite(env, cardPath(mainCard.id), { ...mainCard, gubbyUnits: left.toString() }, pre(mainCardDoc)),
        setDocWrite(env, gubbyUserPath(me.name), { ...guData, balanceUnits: '0', history: [entry, ...list(guData.history)].slice(0, 30) }, pre(guDoc)));
      if (item.glove) s.gloves.push(item.glove); else if (item.x2) s.x2 = true; else addSlaps(s, item.slaps);
      c.changed = true;
      return { bought: item.id, gubby: formatGubbyUnits(left) };
    }, [], 8);
  }

  if (action === 'crate') {
    return go(c => {
      const { s } = c;
      if (s.shards < CRATE.price) fail(402, `The ${CRATE.name} costs ${CRATE.price} Shards. You have ${fmt(s.shards)}.`);
      const effect = effectFor(random() * 100), again = s.effects.includes(effect);
      s.shards += (again ? CRATE.again : 0) - CRATE.price;
      if (!again) s.effects.push(effect);
      c.changed = true;
      return { effect, again };
    });
  }

  if (action === 'daily') {
    return go(c => {
      const { s, now } = c;
      if (!dailyReady(s, now)) fail(409, 'You already collected today\'s reward.');
      const day = s.dailyDay, gives = DAILY[day];
      if (gives.slaps) addSlaps(s, gives.slaps);
      s.shards += gives.shards || 0;
      s.dailyDay = (day + 1) % DAILY.length; s.dailyAt = now; c.changed = true;
      return { day, got: gives };
    });
  }

  // Slaps into Orbs. They count toward the day's Orbs from games, in the same document earn uses, and are
  // Seasonal Pass XP like those.
  if (action === 'convert') {
    const n = whole(b.n, 1, MOST);
    if (!n) fail(400, 'Enter a whole number of slaps.');
    return go(c => {
      const { u, s } = c, [day, hall] = c.docs, { used, left, cap, resetsAt } = orbsLeft(u, day);
      if (infinite(u)) fail(409, 'You already have infinite Orbs.');
      if (n > s.slaps) fail(402, `You have ${fmt(s.slaps)} ${s.slaps === 1 ? 'slap' : 'slaps'}.`);
      if (n > left) fail(409, left ? `You can turn ${fmt(left)} more slaps into Orbs today.` : 'You reached today\'s limit of Orbs from games. It starts over at midnight UTC.');
      s.slaps -= n; c.changed = true;
      const pass = gameXpFields(day && day.data, { got: used, add: n, plan: activeSubPlanOf(u), now: seasonNow(env) }), more = Object.entries(pass.fields), late = lateHalf(env, hall, me, u, n);   // (a loan from the Main Hall's Bank that is late: half goes to the Bank)
      c.writes.push(
        { update: { name: docName(env, `orbDays/${me.name}`), fields: { day: enc(utcDay(seasonNow(env))), got: enc(used + n), at: enc(new Date()), ...Object.fromEntries(more.map(([k, v]) => [k, encAny(v)])) } }, updateMask: { fieldPaths: ['day', 'got', 'at', ...more.map(([k]) => k)] }, currentDocument: pre(day) },
        { transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(n - late.take) }, ...(late.credit ? [{ fieldPath: 'credit', increment: enc(late.credit) }] : [])] }, currentDocument: { exists: true } }, ...late.writes);
      return { added: n, ...(late.take ? { bank: late.take } : {}), orbs: { left: left - n, cap, resetsAt }, ...(pass.xp ? { xp: pass.xp } : {}) };
    }, [`orbDays/${me.name}`, hallPath(me.name)]);
  }

  if (action === 'nut') {
    const palm = whole(b.palm, 0, PALMS.n - 1);
    if (palm === null) fail(400, 'There\'s no palm there.');
    return go(c => {
      const doc = c.docs[0], at = Array.from({ length: PALMS.n }, (_, i) => count(doc && list(doc.data.at)[i]));
      if (c.now - c.s.nutAt < PALMS.wait) fail(409, ONE_NUT);
      if (c.now - at[palm] < PALMS.again) fail(409, 'Someone was faster.');
      const inside = nut(random()), slaps = inside.slaps * (c.x2 ? 2 : 1);
      at[palm] = c.s.nutAt = c.now;
      addSlaps(c.s, slaps);
      c.writes.push(setDocWrite(env, PALM_DOC, { at }, pre(doc)), ...(inside.golden ? eggEarned(env, me.name, 'goldencoco') : []));   // (noted, so the egg can be claimed)
      c.changed = true;
      return { slaps, golden: inside.golden };
    }, [PALM_DOC]);
  }

  if (action === 'tour') {
    const what = ['join', 'here', 'out', 'won'].find(k => b[k] !== undefined), slot = whole(b[what], 0, 1e9);
    if (slot === null) fail(400, 'There\'s no tournament like that.');
    return go(c => {
      const { s, now } = c, doc = c.docs[0], start = startOf(slot), d = doc && doc.data.slot === slot ? doc.data : { slot, players: [], won: null };
      const players = list(d.players), you = players.find(p => p.n === me.name);
      const save = () => { c.writes.push(setDocWrite(env, TOUR_DOC, d, pre(doc))); c.changed = true; };
      // Who is still standing is what the others see, never what someone says about themselves.
      const vouch = () => { if (now >= start) for (const p of players) if (p !== you && list(b.up).includes(p.n)) p.seen = now; };
      const answer = more => ({ tour: { slot, in: players.map(p => p.n), out: players.filter(p => p.out).map(p => p.n), won: d.won, prize: prizeOf(slot) }, ...more });
      if (what === 'join') {
        if (now >= start) fail(409, 'That tournament already started.');
        if (now < start - TOUR.soon) fail(409, 'You can join in the last minute before it starts.');
        if (you) return answer();
        if (players.length >= TOUR_FULL) fail(409, 'This tournament is full.');
        players.push({ n: me.name, here: now, out: false });
        d.players = players; save();
        return answer();
      }
      if (what === 'out') {
        if (!you || you.out) return answer();
        if (now < start) players.splice(players.indexOf(you), 1); else { you.out = true; vouch(); }   // (before it starts you can still come back)
        d.players = players; save();
        return answer();
      }
      if (!you) fail(403, 'You didn\'t join this tournament.');
      if (what === 'here') {
        if (!you.out && !d.won && now - you.here > 3000 && now < start + TOUR.max + LAST_WIN) { you.here = now; vouch(); save(); }
        return answer();
      }
      if (d.won) { if (d.won === me.name) return answer(); fail(409, `${d.won} won this tournament.`); }
      if (you.out) fail(403, 'You\'re out of this tournament.');
      if (now < start + FIRST_WIN) fail(409, 'The tournament isn\'t over yet.');
      if (now > start + TOUR.max + LAST_WIN) fail(409, 'That tournament is over.');
      if (players.length < TOUR.min) fail(403, 'You were the only one in this tournament.');
      if (players.some(p => p !== you && !p.out && now - Math.max(count(p.seen), start) < ALIVE)) fail(409, 'Someone else is still standing.');
      if (now - count(you.seen) > WITNESS) fail(403, 'You weren\'t in this tournament.');
      const prize = prizeOf(slot);
      d.won = me.name; s.shards += prize.shards; addSlaps(s, prize.slaps); save();
      return answer({ prize });
    }, [TOUR_DOC]);
  }

  // A notice on a friend's profile (slapIn), like a chess challenge's.
  if (action === 'invite') {
    const to = String(b.to || '').trim();
    if (!USERNAME.test(to) || to === me.name) fail(400, 'Pick a friend to invite.');
    return go(c => {
      const { u, s, now } = c, [them, theirBlocks, myBlocks] = c.docs, blocked = (doc, name) => !!doc && list(doc.data.list).includes(name);
      if (!them || them.data.terminated || !list(u.friends).includes(to) || !list(them.data.friends).includes(me.name)) fail(403, 'You can only invite friends.');
      if (blocked(myBlocks, to)) fail(403, 'You blocked them. Unblock them first.');
      if (blocked(theirBlocks, me.name)) fail(403, 'You can\'t invite them.');
      s.asked = s.asked.filter(x => x && now - x.at < INVITE_AGAIN);
      if (s.asked.some(x => x.to === to)) fail(429, 'You just invited them. Wait half a minute.');
      s.asked = [...s.asked, { to, at: now }].slice(-50); c.changed = true;
      c.writes.push({ update: { name: docName(env, `users/${to}`), fields: { slapIn: encAny({ from: me.name, at: now }) } }, updateMask: { fieldPaths: ['slapIn'] }, currentDocument: { exists: true } });
      return { invited: to };
    }, [`users/${to}`, `users/${to}/meta/blocks`, `users/${me.name}/meta/blocks`]);
  }

  if (action === 'owner') {
    const who = String(b.who || '').trim(), real = USERNAME.test(who), what = String(b.what || 'find'), n = whole(b.n, 0, Infinity);   // (any number: a save holds up to MOST)
    for (let t = 0; t < 8; t++) {
      await wait(t);
      const [prof, own, ...found] = await fsGetMany(env, [`users/${me.name}`, path, ...(real ? [`users/${who}`, slapfallPath(who)] : [])]);
      const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = nowOf(env), [them, doc] = found;
      if (!isOwner(u)) fail(403, 'Only the Owner can do that.');
      if (what === 'bots') {
        const s = saveOf(own, me.uid, now), crew = crewOf(b.bots); if (!Array.isArray(b.bots) || b.bots.length > BOTS.own || b.bots.some((id, i) => id !== null && (!crew || crew[i] !== id))) fail(400, 'Pick a glove.');
        if (crew) s.bots = crew; else delete s.bots; s.seen = now; if (!await fsCommit(env, [setDocWrite(env, path, s, pre(own))])) continue;
        return { ok: true, now, me: viewOf(s, u, now), bots: crew || [] };
      }
      if (!real) fail(400, 'Enter a username.');
      if (!them || them.data.terminated === true || !them.data.authUid) fail(404, 'No account has that username.');
      const s = saveOf(doc, them.data.authUid, now), was = s.total;
      if (what === 'giveGlove' || what === 'takeGlove') {
        if (!isGlove(b.glove)) fail(400, 'Pick a glove.');
        if (what === 'takeGlove' && b.glove === 'default') fail(400, 'Everyone keeps Default.');
        s.gloves = s.gloves.filter(g => g !== b.glove); s.barred = s.barred.filter(g => g !== b.glove);
        (what === 'giveGlove' ? s.gloves : s.barred).push(b.glove);
        if (!s.gloves.includes(s.glove)) s.glove = 'default';
      } else if (/^(give|remove|set)Slaps$/.test(what)) {
        if (n === null) fail(400, 'Enter a whole number of slaps.');
        if (what === 'giveSlaps') addSlaps(s, n);
        else if (what === 'removeSlaps') { s.total = Math.max(0, s.total - Math.min(n, s.slaps)); s.slaps = Math.max(0, s.slaps - n); }
        else { s.slaps = s.total = Math.min(MOST, n); unlock(s); }
      } else if (what === 'reset') {   // (what they paid Gubbycoin for stays theirs, and so do the gloves the Owner took)
        Object.assign(s, { slaps: 0, total: 0, hits: 0, shards: 0, gloves: GLOVES.filter(g => (g.kind === 'paid' ? s.gloves.includes(g.id) : g.id === 'default')).map(g => g.id), badges: {}, effects: [], effect: null, dailyDay: 0 });
        if (!s.gloves.includes(s.glove)) s.glove = 'default';
      } else if (what !== 'find') fail(400, 'That isn\'t one of the Owner\'s tools.');
      if (what !== 'find') {
        if (!await fsCommit(env, [setDocWrite(env, slapfallPath(who), s, pre(doc))])) continue;
        if (s.total !== was) await board([[who, s.total]], true);
      }
      return { ok: true, now, me: viewOf(who === me.name ? s : saveOf(own, me.uid, now), u, now), who: { name: who, played: !!doc, barred: s.barred, seen: doc ? s.seen : 0, ...viewOf(s, them.data, now) } };
    }
    return busy();
  }
  return fail(400, 'Unknown Slapfall action.');
}
