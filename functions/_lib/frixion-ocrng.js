// Overcontrol RNG's Top Players board. A save (rngSaves/<name>) is the player's own page's, so what counts on the board is
// counted here: the server hands out the numbers of the next rolls, and the page rolls with them and its own luck. At
// normal luck (1.25 with a plan that rolls luckier) the same numbers say what counts: how many, and the rarest of them.
//   POST /api/admin/ocrng { token, action, ... }      every answer has { now, top }
//     state                       only the lists
//     rolls { n, after, late }    numbers for the next n rolls. after: the seed from the last time, late: rolls made without
//                                 numbers since then. answers { seed, n, took }: how many it gave, how many late ones counted
//     owner { who, what, n }      the real Owner only. what: rolls (it's n from now on) or wipe
// Kept in referralCodes/, which only the server can read or write: ocrng_user_<name> (what counted) and ocrng_top (the lists).
// Rolls count when the next numbers are asked for. The same request again gets the same answer again, and counts nothing.
// How many can count is a bucket that fills with time.
import { auraKey, numbersOf, rarestOf } from '../../games/ocrng/data.js';

const COLL = 'referralCodes/', TOP = COLL + 'ocrng_top';
export const ocrngPath = name => COLL + 'ocrng_user_' + name;   // (with user_: someone could be called top)
const EACH = 600, HOLDS = 144000, START = 300;   // one roll every so many ms, a day's worth at most, and what a new player starts with
const MOST = 1e15, BATCH = 20000, KEEP = 25, SHOW = 8;

const count = v => (Number.isFinite(v) && v > 0 ? Math.min(MOST, Math.floor(v)) : 0);
const whole = (v, max) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const rarer = (a, b) => (auraKey(b).rarity > auraKey(a).rarity ? b : a);
const newSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
const nowOf = env => Date.now() + (Number(env && env.OCRNG_SHIFT_MS) || 0);   // (the tests move this clock)

// ---------- the lists ----------
const byRolls = x => x.n, byAura = x => { const a = auraKey(x.best); return a.aura.id === 'common' ? 0 : a.rarity; };
const sorted = (l, by) => l.filter(x => by(x) > 0).sort((a, b) => by(b) - by(a)).slice(0, KEEP);   // (the same number: who had it first stays in front)
function place(l, x, by) {
  const old = l.find(y => y.name === x.name);
  if (old && by(old) === by(x)) return l;
  const now = sorted([...l.filter(y => y !== old), x], by);
  return old || now.includes(x) ? now : l;
}
const without = (top, name) => { const t = { ...top }; for (const k of ['first', 'rolls', 'rare', 'old']) t[k] = t[k].filter(x => x.name !== name); return t; };
const had = save => count(count(save.rolls) - count(save.late));   // (the late ones are still to be told, see rolls)
// The first time: the most rolls in the saves until now are where those players start (first; least: the last of them, if
// there are more), and the rarest auras until now stay a list of their own (old).
async function firstLists(dbCall, now) {
  const most = (field, lim) => dbCall('fx_query', { coll: 'rngSaves', filters: [[[field], '>', 0]], orders: [[[field], 'desc']], lim, last: false });
  const [a, b] = await Promise.all([most('rolls', KEEP), most('bestRarity', SHOW + 4)]), names = l => l.filter(x => !x.id.startsWith('sac_'));   // (sac_: another game's)
  const first = sorted(names(a).map(x => ({ name: x.id, n: had(x.data) })), byRolls);
  return { at: now, first, least: a.length < KEEP || !first.length ? 0 : first[first.length - 1].n, rolls: first, rare: [], old: sorted(names(b).map(x => ({ name: x.id, best: auraKey(x.data.best).key })), byAura) };
}

// a deleted account's numbers and its places on the lists
export async function ocrngAccountGone(env, name, { fsGetMany, fsCommit, setDocWrite, docName }) {
  await fsCommit(env, [{ delete: docName(env, ocrngPath(name)) }]);
  for (let t = 0; t < 4; t++) {
    const [top] = await fsGetMany(env, [TOP]);
    if (!top || await fsCommit(env, [setDocWrite(env, TOP, without(top.data, name), { updateTime: top.updateTime })])) return;
  }
}

export async function ocrngRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, setDocWrite, fail, slowDown, activeSubPlanOf, resolveEffectiveUser, assertNotBricked, jailCheck,
    walletPath, hackUserPath, isOwner, USERNAME, dbCall } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'state'), owner = action === 'owner';
  const me = await caller(env, b.token), who = owner ? String(b.who || '').trim() : me.name;
  slowDown('ocrng:' + me.name, 30);
  if (!['state', 'rolls', 'owner'].includes(action)) fail(400, 'Unknown action.');
  if (!USERNAME.test(who)) fail(400, 'Enter a username.');
  const wipe = owner && b.what === 'wipe', n = whole(b.n, owner ? MOST : BATCH), late = whole(b.late, MOST) || 0, after = typeof b.after === 'string' ? b.after.slice(0, 32) : null;
  if (action === 'rolls' ? n === null : owner && !wipe && (b.what !== 'rolls' || n === null)) fail(400, 'Enter a whole number.');
  for (let t = 0; t < 8; t++) {
    if (t) await new Promise(done => setTimeout(done, Math.random() * 50 * t));   // (so requests that met don't meet again)
    const now = nowOf(env), [prof, doc, topDoc, wallet, hack, other] = await fsGetMany(env, [`users/${me.name}`, ocrngPath(who), TOP, walletPath(me.name), hackUserPath(me.name), ...(who === me.name ? [] : [`users/${who}`])]);
    const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), pre = d => (d ? { updateTime: d.updateTime } : { exists: false });
    let top = topDoc ? topDoc.data : await firstLists(dbCall, now), s = null, answer = {};
    if (action === 'rolls') {
      assertNotBricked(u, wallet); await jailCheck(hack, u, env, me.name, 'play Overcontrol RNG');
      const x = await saveOf(me.uid, doc, top, now), plan = activeSubPlanOf(u), luck = plan && plan.rngPerks ? 1.25 : 1;
      if (!x.next || x.next.seed === after) {   // (otherwise the last answer never got there, or another device has it)
        s = x;
        if (s.next) add(s, s.next.n, s.next.best);
        const seed = newSeed(), give = take(s, n), more = take(s, late);
        if (more) add(s, more, rarestOf(more, luck, numbersOf(newSeed())).key);
        s.next = { seed, n: give, best: rarestOf(give, luck, numbersOf(seed)).key, after, late: more };
      }
      answer = { seed: x.next.seed, n: x.next.n, took: x.next.after === after ? x.next.late : 0 };
    } else if (owner) {
      if (!isOwner(u)) fail(403, 'Only the Owner can do that.');
      const them = who === me.name ? prof : other;
      if (!them) fail(404, 'There is no such player.');
      s = { ...await saveOf(them.data.authUid || '', doc, top, now), rolls: wipe ? 0 : n, had: wipe ? 0 : n, next: null };
      if (wipe) { s.best = 'common'; top = without(top, who); }
    }
    if (s) { const rolls = place(top.rolls, { name: who, n: s.rolls }, byRolls), rare = place(top.rare, { name: who, best: s.best }, byAura); if (rolls !== top.rolls || rare !== top.rare) top = { ...top, rolls, rare }; }
    const writes = [];
    if (s) writes.push(setDocWrite(env, ocrngPath(who), s, pre(doc)));
    if (!topDoc || top !== topDoc.data) writes.push(setDocWrite(env, TOP, top, pre(topDoc)));
    if (!writes.length || await fsCommit(env, writes)) return { ok: true, now, ...answer, top: { at: top.at, rolls: top.rolls.slice(0, SHOW), rare: top.rare.slice(0, SHOW), old: top.old.slice(0, SHOW) } };
  }
  fail(409, 'Overcontrol RNG is busy. Try again.');

  // What counted belongs to one sign-in: whoever takes a deleted account's name starts from nothing. Rolls from before the
  // lists began: the number on the first list, or what the save says (no more than the last one on it).
  async function saveOf(uid, doc, top, now) {
    const s = { auth: uid, rolls: 0, best: 'common', room: START, at: now, next: null };
    if (doc) return doc.data.auth === uid ? { ...s, ...doc.data, room: Math.min(HOLDS, doc.data.room + Math.max(0, now - doc.data.at) / EACH), at: now } : s;
    const old = top.first.find(x => x.name === who);
    if (old) return { ...s, rolls: old.n, had: old.n, room: HOLDS };     // (had: not rolled now, so not for a quest: frixion-season.js)
    const [save] = top.least ? await fsGetMany(env, [`rngSaves/${who}`]) : [];
    const was = save ? Math.min(top.least, had(save.data)) : 0;
    return save ? { ...s, rolls: was, had: was } : s;
  }
  function take(s, n) { const k = Math.min(n, BATCH, Math.floor(s.room)); s.room -= k; return k; }
  function add(s, n, best) { s.rolls = Math.min(MOST, s.rolls + n); s.best = rarer(s.best, best); }
}
