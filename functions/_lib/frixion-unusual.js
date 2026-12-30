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
//     news                  what the Owner has turned on. Every answer has that in fx: { shift, on, one }
//     owner { what, ... }   the Owner's panel, only for the real Owner (not Co-Owners):
//                           who + find | caps { n, how: give, take or set } | item { id, n } | reset | do { id }   one player
//                           fx { id, secs }   for everyone, 0 seconds turns it off;   go { id }   the next floor, or that one, now
// Kept in referralCodes/unusual_user_<name>, which only the server can read or write. A save is only written if nobody
// changed it since it was read; otherwise it's read again and checked again, so nothing can be paid or bought twice.
// What the Owner turned on is in referralCodes/unusual_now. shift: how many ms the timetable has been moved on. It only
// grows, and that document must never be deleted: with a timetable that jumps back nobody would be paid for a while.
// Every stop pays once, only around the moment its doors shut, and only if you were in before they opened (rules.js, LATE).
import { OPEN, FLOORS, LATE, ITEM, FX, DO, FOR, isFloor, stop, stopAt, nextStop, stockOf, payOf } from '../../games/unusual/rules.js';

// (UNUSUAL_SHIFT_MS and UNUSUAL_OPEN are only for the tests: another time, and other players before it's open)
export const unusualPath = name => 'referralCodes/unusual_user_' + name, NOW = 'referralCodes/unusual_now';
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
// What's on for everyone. clock: the real time, without the shift
function worldOf(doc, clock) {
  const d = (doc && doc.data) || {}, on = {}; for (const id in FX) { const t = count(d.on && d.on[id]); if (t > clock) on[id] = t; }
  return { shift: Math.floor(count(d.shift)), on, one: list(d.one).filter(x => x && Object.hasOwn(DO, x.id) && typeof x.who === 'string' && x.until > clock).slice(-40), k: count(d.k) };
}
const newsOf = (w, name) => ({ shift: w.shift, on: w.on, one: w.one.filter(x => x.who === name).map(x => ({ k: x.k, id: x.id })) });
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
      const caps = payOf(st.id, { got, inside, streak: s.streak, lucky: s.temp.includes('lucky') }) * (b.w.on.gold ? 2 : 1); s.caps = Math.min(MOST, s.caps + caps); s.total = Math.min(MOST, s.total + caps); return { paid: { caps } };
    },
    buy(s, now) {
      if (!id) fail(400, 'That item doesn\'t exist.'); const it = ITEM[id];
      if (it.kind === 'ride') { const st = n ? stop(n) : null; if (!st || !s.since || !FLOORS[st.id].shop || now < st.open - 1500 || now > st.shut + 3000 || !stockOf(n).some(x => x.id === id)) fail(409, 'This shop is closed.'); }
      if (s.items.includes(id) || s.temp.includes(id)) fail(409, 'You already have this.'); if (it.kind === 'use' && s.bag[id] >= it.most) fail(409, `You can carry ${it.most}.`); if (s.caps < it.price) fail(409, 'You don\'t have enough bottlecaps.');
      s.caps -= it.price; if (it.kind === 'keep') s.items.push(id); else if (it.kind === 'use') s.bag[id]++; else s.temp.push(id);
    },
    use(s) { if (!id) fail(400, 'That item doesn\'t exist.'); if (ITEM[id].kind === 'use') { if (!s.bag[id]) fail(409, 'You have none left.'); s.bag[id]--; } else if (ITEM[id].kind === 'ride' && s.temp.includes(id)) s.temp = s.temp.filter(x => x !== id); else fail(409, 'You don\'t have this.'); },
  };
  if (action === 'owner') return owner(env, b, me, deps);
  if (action !== 'news' && !Object.hasOwn(ACTS, action)) fail(400, 'Unknown action.');
  for (let t = 0; t < 10; t++) {
    if (t) await new Promise(done => setTimeout(done, Math.random() * 50 * t));   // (so requests that met don't meet again)
    const [prof, doc, all, wallet, hack] = await fsGetMany(env, [`users/${me.name}`, path, NOW, walletPath(me.name), hackUserPath(me.name)]), u = await resolveEffectiveUser(env, me.name, mine(prof, me)), w = b.w = worldOf(all, nowOf(env)), now = nowOf(env) + w.shift;
    if (!OPEN && env.UNUSUAL_OPEN !== '1' && !isOwner(u)) fail(403, 'You can\'t play this.'); assertNotBricked(u, wallet && wallet.data); jailCheck(hack, u, env, me.name, 'play Unusual Events');
    const s = saveOf(doc, me.uid), { same, ...extra } = action === 'news' ? { same: true } : ACTS[action](s, now) || {}, news = { fx: newsOf(w, me.name), ...(isOwner(u) ? { owner: true } : {}) };
    if (same || await fsCommit(env, [setDocWrite(env, path, s, doc ? { updateTime: doc.updateTime } : { exists: false })])) return { ok: true, now, me: viewOf(s), ...news, ...extra };
  }
  return fail(409, 'Unusual Events is busy. Try again.');
}

// ---------------- the Owner's panel ----------------
async function owner(env, b, me, deps) {
  const { mine, fsGetMany, fsCommit, setDocWrite, fail, resolveEffectiveUser, isOwner, USERNAME } = deps, what = String(b.what || 'find'), who = String(b.who || '').trim(), pre = d => (d ? { updateTime: d.updateTime } : { exists: false });
  const id = typeof b.id === 'string' ? b.id : '', n = Number.isSafeInteger(b.n) && b.n >= 0 ? b.n : null, person = what !== 'fx' && what !== 'go'; if (person && !USERNAME.test(who)) fail(400, 'Enter a username.');
  for (let t = 0; t < 8; t++) {
    if (t) await new Promise(done => setTimeout(done, Math.random() * 50 * t));
    const [prof, own, all, them, doc] = await fsGetMany(env, [`users/${me.name}`, unusualPath(me.name), NOW, ...(person ? [`users/${who}`, unusualPath(who)] : [])]);
    if (!isOwner(await resolveEffectiveUser(env, me.name, mine(prof, me)))) fail(403, 'Only the Owner can do that.');
    const clock = nowOf(env), w = worldOf(all, clock), answer = x => ({ ok: true, now: clock + w.shift, owner: true, me: viewOf(saveOf(own, me.uid)), fx: newsOf(w, me.name), ...x });
    const keep = () => fsCommit(env, [setDocWrite(env, NOW, { ...w, k: w.k + 1 }, pre(all))]);
    if (what === 'fx') {
      if (!Object.hasOwn(FX, id)) fail(400, 'Unknown effect.'); if (b.secs !== 0 && !FOR.includes(b.secs)) fail(400, 'Pick how long.');
      delete w.on[id]; if (b.secs) { if (id === 'giant') delete w.on.tiny; if (id === 'tiny') delete w.on.giant; w.on[id] = clock + b.secs * 1000; } if (await keep()) return answer(); continue;
    }
    if (what === 'go') {   // (the timetable moves on to the moment this floor's ride begins)
      if (id && !isFloor(id)) fail(400, 'Which floor?'); const at = clock + w.shift, s = stopAt(at); if (at < s.open && (!id || s.id === id)) fail(409, id ? `${FLOORS[id].name} is next already.` : 'The elevator is on its way already.');
      w.shift += Math.max(0, nextStop(at, id || null).from - at); if (await keep()) return answer(); continue;
    }
    if (!them || them.data.terminated === true || !them.data.authUid) fail(404, 'No account has that username.');
    const s = saveOf(doc, them.data.authUid), found = () => answer({ ...(who === me.name ? { me: viewOf(s) } : {}), who: { name: who, played: !!doc, ...viewOf(s) } });
    if (what === 'find') return found();
    if (what === 'do') { if (!Object.hasOwn(DO, id)) fail(400, 'Unknown action.'); w.one = [...w.one, { k: w.k + 1, who, id, until: clock + 20000 }].slice(-40); if (await keep()) return found(); continue; }
    if (what === 'caps') { if (n === null) fail(400, 'Enter a whole number.'); s.caps = Math.min(MOST, b.how === 'set' ? n : b.how === 'take' ? Math.max(0, s.caps - n) : s.caps + n); }   // (what somebody earned by playing stays what it is)
    else if (what === 'item') {   // n: how many of a food or drink, 1 or 0 for everything else
      if (!Object.hasOwn(ITEM, id)) fail(400, 'That item doesn\'t exist.'); if (n === null) fail(400, 'Enter a whole number.'); const it = ITEM[id];
      if (it.kind === 'use') s.bag[id] = Math.min(it.most, n); else { const k = it.kind === 'keep' ? 'items' : 'temp'; s[k] = s[k].filter(x => x !== id); if (n) s[k].push(id); }
    } else if (what === 'reset') Object.assign(s, saveOf(null, s.auth), { since: s.since, last: s.last });   // (a stop that was paid can't be paid again)
    else fail(400, 'Unknown action.');
    if (await fsCommit(env, [setDocWrite(env, unusualPath(who), s, pre(doc))])) return found();
  }
  return fail(409, 'Unusual Events is busy. Try again.');
}
