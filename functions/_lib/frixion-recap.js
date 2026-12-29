// Yearly Overviews (2026-12-28, the user: "a plugin called Yearly Overviews which shows your overviews for the past years if
// you type /overview 2026"; before that it was Your 2026, asked 2026-12-23): what someone did on Frixion in a year, for the
// cards recap.js draws.
//   POST /api/admin/recap { token, tz, year }   your own numbers of that year (without one: the newest that's out). A year is
//                                               out from its December 31 on, for good. The real Owner can look at theirs
//                                               before that. tz: your time zone, for the hours and days
//   { token, year, keep: true }                 only counts it. Every page asks this once when a year is over (season-pass.js),
//                                               so what's done after that stays out of it
// Nothing here gives anything, so the numbers a player's own page keeps (stats on the profile, Overcontrol RNG's save) are
// good enough. What was counted is kept in referralCodes/recap_<username>, which only the server can read or write: one entry
// for each year, counted again until that year is over, and the first look after that is the last count. Frixion counts most
// things in total, so from 2027 on a year is what was added to the total of the year before (sum).
// Messages are counted by their date (public.fx_recap, supabase/sql/025), so those can also be counted later. Without that
// function everything else still works.
import { seasonNow, seasonPath, testOf, passLevelOf, OWNED } from './frixion-season.js';
import { slapfallPath } from './frixion-slapfall.js';

const DAY = 86400000, HOUR = 3600000, FRESH = 5 * 60000;
export const FIRST_YEAR = 2026;   // (Frixion's first)
const fromOf = y => Date.UTC(y, 0, 1, 5), endOf = y => fromOf(y + 1), outOf = y => endOf(y) - DAY;   // (midnight Eastern)
const yearAt = now => new Date(now - 5 * HOUR).getUTCFullYear();
export const recapPath = name => `referralCodes/recap_${name}`;
// The newest year that's over (0: none yet), and the newest one this person can open (0: none yet)
export const yearOver = now => (yearAt(now) > FIRST_YEAR ? yearAt(now) - 1 : 0);
export const yearOut = (now, owner) => { const y = yearAt(now); return y >= FIRST_YEAR && (owner || now >= outOf(y)) ? y : yearOver(now); };

const num = v => { const n = Math.floor(Number(v)); return n > 0 ? Math.min(n, Number.MAX_SAFE_INTEGER) : 0; };
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = v => (Array.isArray(v) ? v : []);
const short = (v, n = 60) => (typeof v === 'string' ? v.slice(0, n) : '');
const slots = (o, n, from = 0) => Array.from({ length: n }, (_, i) => num(obj(o)[i + from]));

export async function recapRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, setDocWrite, fail, slowDown, isOwner, resolveEffectiveUser, dbCall, eggTiers } = deps;
  const b = obj(body), me = await caller(env, b.token);
  slowDown('recap:' + me.name, 20);
  const test = await testOf(env, me.name, deps), now = test ? test.now : seasonNow(env);   // (the Owner's test date: counted, but never kept)
  const tz = /^[A-Za-z0-9_+\-/]{1,60}$/.test(String(b.tz || '')) ? String(b.tz) : 'America/New_York';
  const path = recapPath(me.name);
  const [prof, kept, eggDoc, slapDoc, rngDoc, passDoc, dayDoc] = await fsGetMany(env, [`users/${me.name}`, path, `eggs/${me.name}`, slapfallPath(me.name), `rngSaves/${me.name}`, seasonPath(me.name), `orbDays/${me.name}`]);
  const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), newest = yearOut(now, isOwner(u)), year = b.year == null || b.year === '' ? newest || yearAt(now) : Math.floor(Number(b.year)), since = num(u.createdAt);
  if (!(year >= FIRST_YEAR)) fail(404, `Frixion started in ${FIRST_YEAR}.`);
  if (year > newest) fail(404, `Your ${year > 9999 ? '' : year + ' '}overview opens on December 31${year === yearAt(now) || year > 9999 ? '' : `, ${year}`}.`);
  if (since >= endOf(year)) fail(404, `You weren't on Frixion in ${year}.`);
  const from = fromOf(year), over = now >= endOf(year), mineDoc = !test && kept && kept.data.auth === me.uid ? kept.data : {};   // (a name can be someone else's by now)
  const years = mineDoc.years ? obj(mineDoc.years) : mineDoc.year ? { [mineDoc.year]: mineDoc } : {};   // (without years: from before there was more than one)
  const old = years[year] || null, c = old || {}, sameZone = c.tz === tz, keep = b.keep === true;
  let n = obj(c.n), talk = c.talk || null;
  const countNow = !old || (!c.final && (over || now - num(c.at) > FRESH)), talkNow = !keep && (!talk || !sameZone || (!c.talkFinal && (over || now - num(c.at) > FRESH)));
  if (countNow) n = year >= yearAt(now) - 1 ? countOf() : { since, days: daysOf() };   // (a year that nobody counted in time only has its messages)
  if (talkNow) talk = (await talkOf()) || (sameZone ? talk : null);
  if (!test && (countNow || talkNow)) {
    const doc = { auth: me.uid, years: { ...years, [year]: { at: now, tz: talkNow || !old ? tz : c.tz || tz, final: over, talkFinal: over && !!talk, n, talk } } };
    await fsCommit(env, [setDocWrite(env, path, doc, kept ? { updateTime: kept.updateTime } : { exists: false })]).catch(() => false);   // (someone looking twice at once: either one is right)
  }
  if (keep) return { ok: true, now, year };
  const { sum, ...show } = n;
  return { ok: true, now, year, early: now < outOf(year), over, ...show, messages: year === FIRST_YEAR ? Math.max(num(n.messages), num(talk && talk.total)) : num(talk ? talk.total : n.messages), talk };

  function daysOf() { return Math.max(1, Math.ceil((Math.min(now, endOf(year)) - Math.max(since, from)) / DAY)); }
  // everything Frixion counts anyway
  function countOf() {
    const s = obj(u.stats), chess = obj(u.chess), eggs = list(eggDoc && eggDoc.data.found).filter(id => Object.hasOwn(eggTiers, id));
    const slap = slapDoc && slapDoc.data.auth === me.uid ? slapDoc.data : null, rng = rngDoc ? rngDoc.data : null;
    const tierOf = id => String([].concat(eggTiers[id])[0]), rank = 'emhvl';
    const all = { messages: num(s.messagesSent), reactions: num(s.reactionsGiven), slaps: num(slap && slap.total), rolls: num(rng && rng.rolls), minutes: num(s.gameMinutes), chess: num(chess.games), wins: num(chess.wins), gifts: num(obj(u.buffs).gifts) };
    const before = obj(obj(obj(years[year - 1]).n).sum), did = k => Math.max(0, all[k] - num(before[k]));   // (this year's part of it)
    const tiers = {}; for (const id of eggs) tiers[tierOf(id)] = (tiers[tierOf(id)] || 0) + 1;
    return {
      sum: all, since, days: since ? daysOf() : 0,
      messages: did('messages'), reactions: did('reactions'), friends: new Set(list(u.friends)).size,
      eggs: { n: eggs.length, total: Object.keys(eggTiers).length, tiers, top: eggs.reduce((a, id) => (!a || rank.indexOf(tierOf(id)) >= rank.indexOf(tierOf(a)) ? id : a), '') },
      slap: slap && did('slaps') ? { total: did('slaps'), glove: short(slap.glove, 20), gloves: list(slap.gloves).length } : null,
      rng: rng && did('rolls') ? { rolls: did('rolls'), best: short(rng.best), found: Object.keys(obj(rng.found)).length } : null,
      minutes: did('minutes'), chess: did('chess') ? { games: did('chess'), wins: did('wins'), elo: Math.max(100, 1200 + Math.round(Number(chess.pts) || 0)) } : null,
      items: OWNED.reduce((a, f) => a + new Set(list(u[f])).size, 0), gifts: did('gifts'), pass: passLevelOf(passDoc && passDoc.data, dayDoc && dayDoc.data, `${year}-12`),
    };
  }
  // when, where and with whom you talked: only a friend you still have and a server you're still in are named
  async function talkOf() {
    let r = null;
    try { r = obj(await dbCall('fx_recap', { who: me.name, zone: tz, from_ms: from, to_ms: Math.min(now + DAY, endOf(year)) })); } catch (e) { console.warn('recap', e && e.message); return null; }
    const pairs = v => list(v).filter(x => Array.isArray(x) && typeof x[0] === 'string' && !x[0].includes('/')).slice(0, 6);
    const dms = pairs(r.dms), servers = pairs(r.servers), docs = await fsGetMany(env, [...dms.map(x => `dms/${x[0]}`), ...servers.map(x => `servers/${x[0]}`)]);
    const friends = new Set(list(u.friends)), day = list(r.days)[0];
    let dm = null, server = null;
    dms.forEach(([, k], i) => { const other = docs[i] && list(docs[i].data.participants).find(x => x !== me.name); if (!dm && other && friends.has(other)) dm = { name: other, n: num(k) }; });
    servers.forEach(([, k], i) => { const d = docs[dms.length + i]; if (!server && d && list(d.data.members).includes(me.name)) server = { name: short(d.data.name, 100), n: num(k) }; });
    return { total: num(r.total), months: slots(r.months, 12, 1), hours: slots(r.hours, 24), day: Array.isArray(day) ? { d: short(day[0], 10), n: num(day[1]) } : null, dm, server };
  }
}
