// Unusual Events' save: bottlecaps, items, floors survived. The page only says what happened; what a floor pays, what an
// item costs and whether it can be true is decided here, with the same numbers and the same timetable the page uses
// (games/unusual/rules.js).
//   POST /api/admin/unusual { token, action, ... }      every answer has { now, me }
//     state                 your save. The game has just been opened, so nothing from the last ride is left
//     board                 you walked into the elevator
//     floor { n, got, inside }   the doors have shut on stop n and you're still up. got: the bottlecaps you picked up there,
//                           inside: you hardly left the elevator. Answers { paid: { caps } }, and out: true when you
//                           aren't in the elevator here (opened in another window since)
//     die                   back to the lobby: what you bought on a shop floor is gone, and the floors in a row
//     buy { id, n }         n: the stop whose shop you're in, for the items only shop floors have
//     use { id }            eaten, drunk or used up
// Kept in referralCodes/unusual_user_<name>, which only the server can read or write. A save is only written if nobody
// changed it since it was read; otherwise it's read again and checked again, so nothing can be paid or bought twice.
// Every stop pays once, only around the moment its doors shut, and only if you were in before they opened (rules.js, LATE).
import { OPEN, FLOORS, LATE, ITEM, stop, stockOf, payOf } from '../../games/unusual/rules.js';

// (UNUSUAL_SHIFT_MS and UNUSUAL_OPEN are only for the tests: another time, and other players before it's open)
export const unusualPath = name => 'referralCodes/unusual_user_' + name;
const EARLY = 2500, WAITS = 60000, MOST = 1e12;   // how long before and after its doors shut a stop can still be paid (ms)
const list = v => (Array.isArray(v) ? v : []), count = v => (Number.isFinite(v) && v > 0 ? v : 0);
const nowOf = env => Date.now() + (Number(env && env.UNUSUAL_SHIFT_MS) || 0);   // (the tests move this clock)

// A save belongs to one sign-in: whoever takes a deleted account's name starts from nothing.
function saveOf(doc, uid) {
  const d = doc && doc.data && doc.data.auth === uid ? doc.data : {}, has = (v, kind) => [...new Set(list(v))].filter(id => Object.hasOwn(ITEM, id) && ITEM[id].kind === kind), bag = {};
  for (const id in ITEM) if (ITEM[id].kind === 'use') bag[id] = Math.min(ITEM[id].most, Math.floor(count(d.bag && d.bag[id])));
  return { auth: uid, caps: count(d.caps), total: count(d.total), items: has(d.items, 'keep'), temp: has(d.temp, 'ride'), bag, since: count(d.since), last: count(d.last), streak: count(d.streak), best: count(d.best), floors: count(d.floors) };
}
const viewOf = s => ({ caps: s.caps, total: s.total, items: s.items, temp: s.temp, bag: s.bag, streak: s.streak, best: s.best, floors: s.floors });
const off = s => { s.temp = []; s.streak = 0; s.since = 0; };   // (nothing of a ride is left)

export async function unusualAccountGone(env, name, { fsCommit, docName }) { await fsCommit(env, [{ delete: docName(env, unusualPath(name)) }]); }

export async function unusualRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, setDocWrite, fail, slowDown, resolveEffectiveUser, assertNotBricked, jailCheck, walletPath, hackUserPath, isOwner } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'state'), me = await caller(env, b.token), path = unusualPath(me.name); slowDown('unusual:' + me.name, 90);
  const id = typeof b.id === 'string' && Object.hasOwn(ITEM, b.id) ? b.id : null, n = Number.isSafeInteger(b.n) && b.n > 0 ? b.n : null;

  const ACTS = {
    state(s) { off(s); },
    board(s, now) { off(s); s.since = now; },
    die(s) { off(s); },
    floor(s, now) {
      if (!n) fail(400, 'Which floor?'); const st = stop(n), f = FLOORS[st.id]; if (now < st.shut - EARLY || now > st.shut + WAITS) fail(409, 'That floor is over.');
      if (f.shop || !s.since || s.since > st.open + LATE || s.last >= n) return { paid: { caps: 0 }, same: true, ...(s.since ? {} : { out: true }) };
      const inside = b.inside === true, got = Number.isInteger(b.got) ? b.got : 0; s.last = n; if (!inside) { s.streak++; s.floors++; s.best = Math.max(s.best, s.streak); }
      const caps = payOf(st.id, { got, inside, streak: s.streak, lucky: s.temp.includes('lucky') }); s.caps = Math.min(MOST, s.caps + caps); s.total = Math.min(MOST, s.total + caps); return { paid: { caps } };
    },
    buy(s, now) {
      if (!id) fail(400, 'That item doesn\'t exist.'); const it = ITEM[id];
      if (it.kind === 'ride') { const st = n ? stop(n) : null; if (!st || !s.since || !FLOORS[st.id].shop || now < st.open - 1500 || now > st.shut + 3000 || !stockOf(n).some(x => x.id === id)) fail(409, 'This shop is closed.'); }
      if (s.items.includes(id) || s.temp.includes(id)) fail(409, 'You already have this.'); if (it.kind === 'use' && s.bag[id] >= it.most) fail(409, `You can carry ${it.most}.`); if (s.caps < it.price) fail(409, 'You don\'t have enough bottlecaps.');
      s.caps -= it.price; if (it.kind === 'keep') s.items.push(id); else if (it.kind === 'use') s.bag[id]++; else if (!it.now) s.temp.push(id);
    },
    use(s) { if (!id) fail(400, 'That item doesn\'t exist.'); if (ITEM[id].kind === 'use') { if (!s.bag[id]) fail(409, 'You have none left.'); s.bag[id]--; } else if (ITEM[id].kind === 'ride' && s.temp.includes(id)) s.temp = s.temp.filter(x => x !== id); else fail(409, 'You don\'t have this.'); },
  };
  if (!Object.hasOwn(ACTS, action)) fail(400, 'Unknown action.');
  for (let t = 0; t < 10; t++) {
    if (t) await new Promise(done => setTimeout(done, Math.random() * 50 * t));   // (so requests that met don't meet again)
    const [prof, doc, wallet, hack] = await fsGetMany(env, [`users/${me.name}`, path, walletPath(me.name), hackUserPath(me.name)]), u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = nowOf(env);
    if (!OPEN && env.UNUSUAL_OPEN !== '1' && !isOwner(u)) fail(403, 'You can\'t play this.'); assertNotBricked(u, wallet && wallet.data); jailCheck(hack, u, env, me.name, 'play Unusual Events');
    const s = saveOf(doc, me.uid), { same, ...extra } = ACTS[action](s, now) || {};
    if (same || await fsCommit(env, [setDocWrite(env, path, s, doc ? { updateTime: doc.updateTime } : { exists: false })])) return { ok: true, now, me: viewOf(s), ...extra };
  }
  return fail(409, 'Unusual Events is busy. Try again.');
}
